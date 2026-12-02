const express = require('express');
const {
  validate,
  ConfiguracoesPutSchema,
  FormaPagamentoCreateSchema,
  FormaPagamentoUpdateSchema
} = require('../validation');
const { loadTaxas, computeTaxaCartao, computeValorTaxa } = require('../taxa-cartao');
const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireAdmin } = makeAuthMiddleware(db);
  const normalizeAtiva = (value, fallback = 1) => {
    if (value === undefined || value === null || value === '') return fallback;
    return value === true ? 1 : value === false ? 0 : Number(value);
  };

  // Default payment methods. Ordens alinhadas com migration 013 (LINK/ELO entre
  // Crédito e PIX). Detecção de taxa pelo nome (taxa-cartao.js): /link/i,
  // /elo/i, /cr[éé]dito/i, /d[éé]bito/i.
  const defaultPagamentos = [
    { id: 1, nome: 'Dinheiro', ativa: 1, ordem: 1 },
    { id: 2, nome: 'Cartão Débito', ativa: 1, ordem: 2 },
    { id: 3, nome: 'Cartão Crédito', ativa: 1, ordem: 3 },
    { id: 4, nome: 'Crédito/LINK', ativa: 1, ordem: 4 },
    { id: 5, nome: 'Crédito/ELO', ativa: 1, ordem: 5 },
    { id: 6, nome: 'PIX', ativa: 1, ordem: 6 },
    { id: 7, nome: 'Fiado', ativa: 1, ordem: 7 }
  ];

  // Lista de chaves consideradas "secretas" — só voltam em GET /configuracoes
  // se o caller for admin. Hoje cobre tokens fiscais (Focus NFe). Adicionar
  // aqui qualquer credencial nova (SMTP futuro, gateway de cartão, etc.).
  const CHAVES_SECRETAS = new Set([
    'nfce_focus_token_prod',
    'nfce_focus_token_homolog',
    'nfce_csc_token'
  ]);

  // Init default configs. Caixa/vendedor recebem só configs públicas (cores,
  // logo, nome empresa); admin recebe tudo, incluindo tokens fiscais. Antes da
  // Fase 3 a rota era pública e devolvia tokens junto — info-leak grave.
  router.get('/configuracoes', (req, res) => {
    let configs = db.select('configuracoes');
    if (configs.length === 0) {
      db.insert('configuracoes', { chave: 'empresa_nome', valor: 'TS Concept PDV' });
      db.insert('configuracoes', { chave: 'empresa_cnpj', valor: '' });
      db.insert('configuracoes', { chave: 'empresa_contato', valor: '' });
      db.insert('configuracoes', { chave: 'empresa_email', valor: '' });
      db.insert('configuracoes', { chave: 'empresa_endereco', valor: '' });
      db.insert('configuracoes', { chave: 'empresa_logo', valor: '' });
      db.insert('configuracoes', { chave: 'tema', valor: 'dark' });
      db.insert('configuracoes', { chave: 'cor_accent', valor: '#E94560' });
      db.insert('configuracoes', { chave: 'cor_bg', valor: '#0F0F1A' });
      db.insert('configuracoes', { chave: 'cor_bg_secondary', valor: '#1A1A2E' });
      db.insert('configuracoes', { chave: 'cor_card', valor: '#16213E' });
      db.insert('configuracoes', { chave: 'cor_text', valor: '#EAEAEA' });
      db.insert('configuracoes', { chave: 'cor_btn', valor: '#E94560' });
      db.insert('configuracoes', { chave: 'cor_sombra', valor: '#E94560' });
      configs = db.select('configuracoes');
    }
    const result = {};
    const isAdmin = req.user && req.user.cargo === 'admin';
    configs.forEach(c => {
      if (!isAdmin && CHAVES_SECRETAS.has(c.chave)) return;
      result[c.chave] = c.valor;
    });
    res.json(result);
  });

  router.put('/configuracoes', requireAdmin, validate(ConfiguracoesPutSchema), (req, res) => {
    const data = req.body;
    for (const [chave, valor] of Object.entries(data)) {
      // Status do backup é gravado pelo processo principal; a tela devolve o
      // objeto inteiro de configs e sobrescreveria com valor antigo.
      if (/^backup_(ultimo|drive_ultimo)_/.test(chave)) continue;
      const existing = db.findOne('configuracoes', { chave });
      if (existing) {
        db.update('configuracoes', existing.id, { valor: String(valor) });
      } else {
        db.insert('configuracoes', { chave, valor: String(valor) });
      }
    }
    res.json({ success: true });
  });

  // Payment methods
  router.get('/formas-pagamento', (req, res) => {
    let pagamentos = db.select('formas_pagamento');
    if (pagamentos.length === 0) {
      for (const p of defaultPagamentos) {
        db.insert('formas_pagamento', p);
      }
      pagamentos = db.select('formas_pagamento');
    }
    pagamentos.sort((a, b) => a.ordem - b.ordem);
    res.json(pagamentos);
  });

  router.post('/formas-pagamento', requireAdmin, validate(FormaPagamentoCreateSchema), (req, res) => {
    const data = { ...req.body, ativa: normalizeAtiva(req.body.ativa, 1) };
    const maxOrdem = db.select('formas_pagamento').reduce((max, p) => Math.max(max, p.ordem || 0), 0);
    if (data.ordem === undefined) data.ordem = maxOrdem + 1;
    const result = db.insert('formas_pagamento', data);
    res.json({ id: result.lastInsertRowid, ...data });
  });

  router.put('/formas-pagamento/:id', requireAdmin, validate(FormaPagamentoUpdateSchema), (req, res) => {
    const atual = db.findOne('formas_pagamento', { id: Number(req.params.id) });
    if (!atual) return res.status(404).json({ error: 'Forma de pagamento não encontrada' });
    db.update('formas_pagamento', req.params.id, {
      ...req.body,
      ativa: normalizeAtiva(req.body.ativa, atual.ativa)
    });
    res.json({ success: true });
  });

  router.delete('/formas-pagamento/:id', requireAdmin, (req, res) => {
    db.delete('formas_pagamento', req.params.id);
    res.json({ success: true });
  });

  // Recalcular taxas de cartão em TODAS as vendas existentes usando as taxas
  // atualmente configuradas. Operação one-shot sob demanda — vendas futuras
  // continuam usando a taxa vigente no momento da venda.
  router.post('/configuracoes/recalc-taxas-vendas', requireAdmin, (req, res) => {
    const taxas = loadTaxas(db);
    if (!taxas || (!taxas.cartao && !taxas.link && !taxas.elo)) {
      return res.status(400).json({ error: 'Nenhuma configuração de taxa de cartão (`taxas_cartao`, `taxas_link`, `taxas_elo`) encontrada.' });
    }

    const vendas = db.select('vendas');
    let alteradas = 0;
    let inalteradas = 0;
    const exemplos = [];

    const commit = db.transaction(() => {
      // Pagamento misto tem a taxa calculada por parte na hora da venda; nao recalcula aqui.
      const mistas = new Set(db.select('venda_pagamentos').map(p => p.venda_id));
      for (const v of vendas) {
        if (mistas.has(v.id)) { inalteradas++; continue; }
        const { pct, isCartao } = computeTaxaCartao({
          forma_pagamento: v.forma_pagamento,
          parcelas: v.parcelas,
          taxas
        });
        const novoValor = isCartao ? computeValorTaxa(v.total, pct) : 0;
        const novoLiquido = Number((Number(v.total) - novoValor).toFixed(2));
        const novoPct = isCartao ? pct : 0;

        const pctAtual = Number(v.taxa_cartao_pct || 0);
        const valorAtual = Number(v.valor_taxa_cartao || 0);
        const liquidoAtual = Number(v.valor_liquido != null ? v.valor_liquido : v.total);

        if (pctAtual === novoPct && valorAtual === novoValor && liquidoAtual === novoLiquido) {
          inalteradas++;
          continue;
        }
        if (exemplos.length < 5) {
          exemplos.push({
            id: v.id,
            forma: v.forma_pagamento,
            parcelas: v.parcelas || 1,
            total: v.total,
            pct_antes: pctAtual,
            pct_depois: novoPct,
            taxa_antes: valorAtual,
            taxa_depois: novoValor
          });
        }
        db.update('vendas', v.id, {
          taxa_cartao_pct: novoPct,
          valor_taxa_cartao: novoValor,
          valor_liquido: novoLiquido
        });
        alteradas++;
      }

      db.insert('log_acoes', {
        usuario_id: req.user ? req.user.id : (Number(req.body?.usuario_id) || null),
        usuario_nome: req.user ? req.user.nome : (req.body?.usuario_nome || 'Sistema'),
        acao: 'Recálculo de Taxas de Cartão',
        detalhes: `Alteradas: ${alteradas} | Inalteradas: ${inalteradas} | Taxas usadas: ${JSON.stringify(taxas)}`,
        criado_em: new Date().toISOString()
      });
    });
    commit();

    res.json({ alteradas, inalteradas, total: vendas.length, taxas_aplicadas: taxas, exemplos });
  });

  return router;
};
