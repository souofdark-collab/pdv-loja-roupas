// Rotas NFC-e (Fase 2: emissão e consulta).
// Cancelamento e reimpressão ficam na Fase 3.

const express = require('express');
const crypto = require('crypto');
const { validate, EmitirNFCeSchema } = require('../validation');
const { makeClient, FocusHttpError } = require('../nfce/focus-client');
const { buildPayload } = require('../nfce/build-payload');
const { validarEmpresaFiscal, validarItens } = require('../nfce/validators');

// Mapping do `status` que a Focus devolve para o `status` que persistimos em
// notas_fiscais. Tudo que não bate em nada conhecido cai em 'erro' para o
// usuário ver e tomar ação manual.
function mapStatusFocus(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'autorizado') return 'autorizada';
  if (v === 'rejeitado') return 'rejeitada';
  if (v === 'denegado') return 'denegada';
  if (v === 'processando_autorizacao') return 'processando';
  if (v === 'cancelado') return 'cancelada';
  return 'erro';
}

// Lê todas as configurações como objeto chave→valor (desugar do formato
// configuracoes(chave, valor)).
function loadConfigsObject(db) {
  const all = db.select('configuracoes');
  const obj = {};
  for (const c of all) obj[c.chave] = c.valor;
  return obj;
}

// Carrega cliente Focus a partir das configurações atuais. Throw se faltar
// token — chamadores devem ter rodado validarEmpresaFiscal antes.
function buildClient(configs) {
  const ambiente = String(configs.nfce_ambiente || '2');
  const token = ambiente === '1'
    ? configs.nfce_focus_token_prod
    : configs.nfce_focus_token_homolog;
  return { client: makeClient({ ambiente, token }), ambiente };
}

module.exports = (db) => {
  const router = express.Router();

  // ───────────────────────────────────────────────────────────────────────────
  // POST /api/nfce/emitir { venda_id, usuario_id }
  // ───────────────────────────────────────────────────────────────────────────
  router.post('/nfce/emitir', validate(EmitirNFCeSchema), async (req, res, next) => {
    try {
      const { venda_id, usuario_id } = req.body;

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
      const payload = buildPayload({ venda, itens, produtos, cliente, configs });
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
          throw err;
        }
      }

      // Atualiza nota com resultado.
      const update = {
        status: novoStatus,
        resposta_focus: JSON.stringify(resposta || {}),
        motivo_rejeicao: motivo
      };
      if (resposta && resposta.chave_nfe) update.chave = resposta.chave_nfe;
      if (resposta && resposta.numero != null) update.numero = Number(resposta.numero) || null;
      if (resposta && resposta.serie != null) update.serie = Number(resposta.serie) || null;
      if (resposta && resposta.protocolo_autorizacao) update.protocolo = resposta.protocolo_autorizacao;
      if (resposta && resposta.qrcode_url) update.qrcode_url = resposta.qrcode_url;
      if (resposta && resposta.caminho_danfe) update.url_danfce = client.absoluteUrl(resposta.caminho_danfe);
      if (resposta && resposta.caminho_xml_nota_fiscal) update.url_xml = client.absoluteUrl(resposta.caminho_xml_nota_fiscal);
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
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // GET /api/nfce/venda/:venda_id — última nota da venda
  // ───────────────────────────────────────────────────────────────────────────
  router.get('/nfce/venda/:venda_id', (req, res) => {
    const venda_id = Number(req.params.venda_id);
    const notas = db.select('notas_fiscais', { venda_id })
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
    if (notas.length === 0) return res.status(404).json({ error: 'Sem nota emitida para esta venda' });
    res.json(notas[0]);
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

      const configs = loadConfigsObject(db);
      const { client } = buildClient(configs);
      const resposta = await client.consultar(nota.ref_externa);
      const novoStatus = mapStatusFocus(resposta.status);

      const update = { status: novoStatus, resposta_focus: JSON.stringify(resposta) };
      if (resposta.chave_nfe) update.chave = resposta.chave_nfe;
      if (resposta.numero != null) update.numero = Number(resposta.numero) || null;
      if (resposta.serie != null) update.serie = Number(resposta.serie) || null;
      if (resposta.protocolo_autorizacao) update.protocolo = resposta.protocolo_autorizacao;
      if (resposta.qrcode_url) update.qrcode_url = resposta.qrcode_url;
      if (resposta.caminho_danfe) update.url_danfce = client.absoluteUrl(resposta.caminho_danfe);
      if (resposta.caminho_xml_nota_fiscal) update.url_xml = client.absoluteUrl(resposta.caminho_xml_nota_fiscal);
      if (novoStatus === 'autorizada' && !nota.data_autorizacao) {
        update.data_autorizacao = new Date().toISOString();
      }
      db.update('notas_fiscais', id, update);

      res.json(db.findOne('notas_fiscais', { id }));
    } catch (err) {
      if (err instanceof FocusHttpError) {
        return res.status(502).json({ error: err.message, body: err.body });
      }
      next(err);
    }
  });

  return router;
};
