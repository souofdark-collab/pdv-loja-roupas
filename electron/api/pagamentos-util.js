// Formas de pagamento de uma venda. Venda de forma única não tem linhas em
// venda_pagamentos — vale vendas.forma_pagamento com o total. Relatórios e a
// NFC-e usam este helper para tratar os dois casos do mesmo jeito.
const isFiadoForma = (fp) => /fiado|credi[aá]rio/i.test(String(fp || ''));
const isDinheiro = (fp) => /dinheiro/i.test(String(fp || ''));

// `porVenda`: Map opcional venda_id → linhas, para não consultar venda a venda.
function pagamentosDaVenda(db, venda, porVenda = null) {
  const linhas = porVenda ? (porVenda.get(venda.id) || []) : db.select('venda_pagamentos', { venda_id: venda.id });
  if (linhas.length > 0) {
    return linhas.map(l => ({ forma_pagamento: l.forma_pagamento, valor: Number(l.valor) || 0, parcelas: l.parcelas }));
  }
  return [{ forma_pagamento: venda.forma_pagamento, valor: Number(venda.total) || 0, parcelas: venda.parcelas }];
}

function indexarPagamentos(db) {
  const mapa = new Map();
  for (const l of db.select('venda_pagamentos')) {
    if (!mapa.has(l.venda_id)) mapa.set(l.venda_id, []);
    mapa.get(l.venda_id).push(l);
  }
  return mapa;
}

module.exports = { isFiadoForma, isDinheiro, pagamentosDaVenda, indexarPagamentos };
