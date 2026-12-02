// Helper compartilhado: calcula taxa de cartão a partir das configs
// `taxas_cartao`, `taxas_link` e `taxas_elo`. Usado no POST /vendas (gravação)
// e no GET /relatorios/fechamento + /configuracoes/recalc-taxas-vendas (recálculo).
// Retornar pct=0 quando não é cartão ou config ausente mantém o comportamento
// do caller (valor_taxa_cartao = 0).
//
// 3 namespaces independentes (migration 013 + UI Configurações):
//   - taxas_cartao: cartão "padrão" (qualquer crédito que NÃO seja LINK/ELO + débito)
//   - taxas_link:   forma "Crédito/LINK"
//   - taxas_elo:    forma "Crédito/ELO"
// Detecção pelo NOME da forma_pagamento (regex). Ordem importa: LINK e ELO
// são testados ANTES do match genérico de crédito (ambos têm "crédito" no nome).

function loadTaxas(db) {
  const out = { cartao: null, link: null, elo: null };
  try {
    const c = db.findOne('configuracoes', { chave: 'taxas_cartao' });
    if (c && c.valor) out.cartao = JSON.parse(c.valor);
  } catch {}
  try {
    const l = db.findOne('configuracoes', { chave: 'taxas_link' });
    if (l && l.valor) out.link = JSON.parse(l.valor);
  } catch {}
  try {
    const e = db.findOne('configuracoes', { chave: 'taxas_elo' });
    if (e && e.valor) out.elo = JSON.parse(e.valor);
  } catch {}
  return out;
}

// Aceita `taxas` em dois formatos:
//   - { cartao, link, elo } (novo, vindo de loadTaxas)
//   - { debito, credito_N, ... } (legado plano, tratado como `cartao`)
function pickNamespace(taxas, { isLink, isElo }) {
  if (!taxas) return null;
  // Legado plano: tem chaves de taxa no top-level
  if (taxas.debito !== undefined || Object.keys(taxas).some(k => /^credito_\d+$/.test(k))) {
    return taxas;
  }
  if (isLink) return taxas.link || null;
  if (isElo) return taxas.elo || null;
  return taxas.cartao || null;
}

function computeTaxaCartao({ forma_pagamento, parcelas, taxas }) {
  const fpLower = String(forma_pagamento || '').toLowerCase();
  const isDebito = /d[ée]bito/.test(fpLower);
  const isLink = /link/.test(fpLower);
  const isElo = /elo/.test(fpLower);
  const isCredito = /cr[ée]dito/.test(fpLower);
  if (!isDebito && !isCredito) {
    return { pct: 0, isCartao: false, isDebito, isCredito };
  }
  // Débito sempre cai no namespace "cartao" — LINK/ELO são variantes de
  // crédito; débito puro continua usando a config de cartão padrão.
  const ns = isDebito ? (taxas && (taxas.cartao || (taxas.debito !== undefined ? taxas : null))) : pickNamespace(taxas, { isLink, isElo });
  if (!ns) return { pct: 0, isCartao: true, isDebito, isCredito };

  let pct = 0;
  if (isDebito) {
    pct = Number(ns.debito) || 0;
  } else {
    const p = Math.max(1, Number(parcelas) || 1);
    pct = Number(ns[`credito_${p}`]) || Number(ns.credito_1) || 0;
  }
  return { pct, isCartao: true, isDebito, isCredito };
}

function computeValorTaxa(total, pct) {
  return Number((Number(total || 0) * Number(pct || 0) / 100).toFixed(2));
}

module.exports = { loadTaxas, computeTaxaCartao, computeValorTaxa };
