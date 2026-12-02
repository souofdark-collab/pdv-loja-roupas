// Rotas NFC-e: emissão, consulta, sincronização e cancelamento.

const express = require('express');
const crypto = require('crypto');
const { validate, EmitirNFCeSchema } = require('../validation');
const { FocusHttpError } = require('../nfce/focus-client');
const {
  mapStatusFocus, loadConfigsObject, buildClient, camposDaResposta, sincronizarNota, cancelarNota
} = require('../nfce/service');
const { makeAuthMiddleware } = require('../auth-middleware');
const { buildPayload } = require('../nfce/build-payload');
const { validarEmpresaFiscal, validarItens } = require('../nfce/validators');

// Vendas com emissão em andamento neste processo. Evita duas requisições
// simultâneas (duplo clique) gerarem duas notas para a mesma venda.
const emissoesEmAndamento = new Set();

module.exports = (db) => {
  const router = express.Router();
  const { requireManager } = makeAuthMiddleware(db);

  // ───────────────────────────────────────────────────────────────────────────
  // POST /api/nfce/emitir { venda_id } — o autor é sempre o usuário da sessão.
  // ───────────────────────────────────────────────────────────────────────────
  router.post('/nfce/emitir', validate(EmitirNFCeSchema), async (req, res, next) => {
    const { venda_id } = req.body;
    // Autor vem da sessão; o body só vale em testes sem login.
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id || null;
    if (emissoesEmAndamento.has(venda_id)) {
      return res.status(409).json({ error: 'Já existe uma emissão em andamento para esta venda. Aguarde.' });
    }
    emissoesEmAndamento.add(venda_id);
    try {
      const venda = db.findOne('vendas', { id: venda_id });
      if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });
      if (venda.status === 'cancelada') {
        return res.status(400).json({ error: 'Não é possível emitir NFC-e para venda cancelada' });
      }

      // Idempotência: se já existe nota autorizada, devolve sem chamar Focus.
      const existentes = db.select('notas_fiscais', { venda_id });
      const autorizada = existentes.find(n => n.status === 'autorizada');
      if (autorizada) {
        return res.json({ ...autorizada, alreadyAuthorized: true });
      }

      const configs = loadConfigsObject(db);

      // Tentativas anteriores com resultado desconhecido (queda de rede depois
      // do envio): a SEFAZ pode ter autorizado. Consulta a Focus antes de
      // gerar outra nota para a mesma venda.
      const pendentes = existentes.filter(n => n.ref_externa && (
        n.status === 'processando' || (n.status === 'erro' && (!n.resposta_focus || n.resposta_focus === '{}'))
      ));
      for (const pendente of pendentes) {
        try {
          const atual = await sincronizarNota(db, pendente, configs);
          if (atual.status === 'autorizada') {
            return res.json({ ...atual, alreadyAuthorized: true });
          }
          if (atual.status === 'processando') {
            return res.status(409).json({ error: 'A tentativa anterior ainda está em processamento na SEFAZ. Aguarde alguns segundos e tente de novo.' });
          }
        } catch (err) {
          if (err instanceof FocusHttpError && err.status === 404) {
            // A Focus nunca recebeu essa referência — seguro emitir de novo.
            db.update('notas_fiscais', pendente.id, {
              status: 'erro',
              resposta_focus: JSON.stringify({ erro: 'nao_encontrada_na_focus' }),
              motivo_rejeicao: pendente.motivo_rejeicao || 'Envio não chegou à Focus NFe'
            });
            continue;
          }
          return res.status(502).json({
            error: 'Não foi possível confirmar a tentativa anterior de emissão (sem comunicação com a Focus NFe). Para não duplicar a nota, tente novamente quando a internet voltar.'
          });
        }
      }

      const camposFaltando = validarEmpresaFiscal(configs);
      if (camposFaltando.length > 0) {
        return res.status(400).json({
          error: 'Configuração fiscal incompleta',
          campos_faltando: camposFaltando
        });
      }

      const itens = db.select('venda_itens', { venda_id });
      if (itens.length === 0) {
        return res.status(400).json({ error: 'Venda sem itens' });
      }
      const produtoIds = [...new Set(itens.map(i => i.produto_id))];
      const produtos = produtoIds.map(id => db.findOne('produtos', { id })).filter(Boolean);
      const problemasItens = validarItens(itens, produtos);
      if (problemasItens.length > 0) {
        return res.status(400).json({
          error: 'Itens com dados fiscais incompletos',
          problemas: problemasItens
        });
      }

      const cliente = venda.cliente_id ? db.findOne('clientes', { id: venda.cliente_id }) : null;

      // Monta payload e cria registro 'processando' antes de chamar a rede.
      const pagamentos = db.select('venda_pagamentos', { venda_id });
      const payload = buildPayload({ venda, itens, produtos, cliente, configs, pagamentos });
      const ref = `pdv-${venda_id}-${crypto.randomUUID().slice(0, 8)}`;
      const ambiente = String(configs.nfce_ambiente || '2');
      const insertResult = db.insert('notas_fiscais', {
        venda_id,
        tipo: 'NFCe',
        ambiente: Number(ambiente),
        status: 'processando',
        ref_externa: ref,
        payload_enviado: JSON.stringify(payload),
        usuario_id: usuario_id || null,
        criado_em: new Date().toISOString()
      });
      const notaId = insertResult.lastInsertRowid;

      // Chama Focus fora de transação (network bound).
      const { client } = buildClient(configs);
      let resposta = null;
      let novoStatus = 'erro';
      let motivo = null;
      try {
        resposta = await client.emitir(ref, payload);
        novoStatus = mapStatusFocus(resposta.status);
        if (novoStatus === 'rejeitada' || novoStatus === 'denegada' || novoStatus === 'erro') {
          motivo = resposta.mensagem_sefaz || resposta.mensagem || null;
        }
      } catch (err) {
        if (err instanceof FocusHttpError) {
          // Erro HTTP: 4xx tipicamente significa payload inválido; 5xx, SEFAZ
          // indisponível. Em ambos os casos a nota fica em 'erro' com a
          // mensagem do Focus para o usuário entender.
          resposta = err.body || { erro: err.message };
          motivo = (err.body && (err.body.mensagem || err.body.erro)) || err.message;
        } else {
          // Falha de rede: não sabemos se a Focus recebeu. Fica como 'erro'
          // com resposta vazia — a próxima tentativa consulta antes de reemitir.
          resposta = null;
          motivo = `Falha de comunicação com a Focus NFe: ${err.message}`;
        }
      }

      // Atualiza nota com resultado.
      const update = {
        status: novoStatus,
        resposta_focus: JSON.stringify(resposta || {}),
        motivo_rejeicao: motivo,
        ...camposDaResposta(resposta, client)
      };
      if (novoStatus === 'autorizada') {
        update.data_emissao = update.data_emissao || new Date().toISOString();
        update.data_autorizacao = new Date().toISOString();
      }
      db.update('notas_fiscais', notaId, update);

      // Log de auditoria.
      const acao = novoStatus === 'autorizada' ? 'NFC-e Autorizada'
        : novoStatus === 'processando' ? 'NFC-e Processando'
        : novoStatus === 'rejeitada' ? 'NFC-e Rejeitada'
        : novoStatus === 'denegada' ? 'NFC-e Denegada'
        : 'NFC-e Erro';
      db.insert('log_acoes', {
        usuario_id: usuario_id || null,
        usuario_nome: usuario_id
          ? (db.findOne('usuarios', { id: usuario_id }) || {}).nome || ''
          : 'Sistema',
        acao,
        detalhes: `Venda #${venda_id} | ref=${ref} | status=${novoStatus}${motivo ? ' | ' + motivo : ''}`,
        criado_em: new Date().toISOString()
      });

      // Sempre 200 quando a nota foi registrada — o status da emissão (autorizada,
      // rejeitada, erro) vem no campo `status` do registro. Reservar 4xx para
      // erros pré-validação (config/NCM faltando) que rodam antes da chamada
      // ao Focus. Assim o frontend lê motivo_rejeicao e exibe a mensagem da SEFAZ.
      const final = db.findOne('notas_fiscais', { id: notaId });
      res.status(200).json(final);
    } catch (err) {
      next(err);
    } finally {
      emissoesEmAndamento.delete(venda_id);
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /api/nfce/venda/:venda_id — nota da venda (a autorizada, se houver;
  // senão a tentativa mais recente)
  // ───────────────────────────────────────────────────────────────────────────
  router.get('/nfce/venda/:venda_id', (req, res) => {
    const venda_id = Number(req.params.venda_id);
    const notas = db.select('notas_fiscais', { venda_id })
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
    if (notas.length === 0) return res.status(404).json({ error: 'Sem nota emitida para esta venda' });
    res.json(notas.find(n => n.status === 'autorizada') || notas[0]);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /api/nfce/:id/sincronizar — re-consulta Focus para nota em
  // 'processando' (caso raro em NFC-e, mas suportado).
  // ───────────────────────────────────────────────────────────────────────────
  router.post('/nfce/:id/sincronizar', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const nota = db.findOne('notas_fiscais', { id });
      if (!nota) return res.status(404).json({ error: 'Nota não encontrada' });
      if (nota.status !== 'processando' && nota.status !== 'erro') {
        return res.status(400).json({ error: `Nota em status ${nota.status} não precisa sincronizar` });
      }

      res.json(await sincronizarNota(db, nota, loadConfigsObject(db)));
    } catch (err) {
      if (err instanceof FocusHttpError) {
        return res.status(502).json({ error: err.message, body: err.body });
      }
      next(err);
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // POST /api/nfce/:id/cancelar { justificativa } — cancela a nota na SEFAZ
  // (prazo legal: 30 minutos após a autorização). Só gerente/admin.
  // ───────────────────────────────────────────────────────────────────────────
  router.post('/nfce/:id/cancelar', requireManager, async (req, res, next) => {
    try {
      const nota = db.findOne('notas_fiscais', { id: Number(req.params.id) });
      if (!nota) return res.status(404).json({ error: 'Nota não encontrada' });
      if (nota.status !== 'autorizada') {
        return res.status(400).json({ error: `Nota em status ${nota.status} não pode ser cancelada` });
      }
      const justificativa = String((req.body && req.body.justificativa) || '').trim();
      if (justificativa.length < 15) {
        return res.status(400).json({ error: 'Informe uma justificativa com pelo menos 15 caracteres (exigência da SEFAZ)' });
      }
      const r = await cancelarNota(db, nota, justificativa, req.user);
      if (!r.ok) return res.status(502).json({ error: `A SEFAZ não cancelou a nota: ${r.error}` });
      res.json(r.nota);
    } catch (err) {
      next(err);
    }
  });

  return router;
};
