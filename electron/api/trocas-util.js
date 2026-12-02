// Contas de troca/devolução usadas por routes/trocas.js e pelo cancelamento de
// venda (routes/vendas.js), para o estoque não voltar duas vezes.

// Uma troca/devolução se refere a um item da venda: pelo estoque_id quando
// informado, senão pelo produto.
function mesmaLinha(troca, item) {
  if (troca.estoque_id) return troca.estoque_id === item.estoque_id;
  return troca.produto_id === item.produto_id;
}

function itemDaVenda(db, troca) {
  if (!troca.venda_id) return null;
  const itens = db.select('venda_itens', { venda_id: troca.venda_id });
  return (troca.estoque_id && itens.find(vi => vi.estoque_id === troca.estoque_id))
    || itens.find(vi => vi.produto_id === troca.produto_id)
    || null;
}

// Quantidade do item que já voltou ao estoque por DEVOLUÇÃO concluída. (Troca
// concluída reescreve venda_itens, então não entra nesta conta.)
function quantidadeDevolvida(db, item) {
  return db.select('trocas', { venda_id: item.venda_id })
    .filter(t => t.tipo === 'devolucao' && t.status === 'concluida' && mesmaLinha(t, item))
    .reduce((s, t) => s + (Number(t.quantidade) || 0), 0);
}

// Quanto do item ainda pode ser trocado/devolvido: o que foi vendido, menos o
// que já foi devolvido, menos o que está reservado em pedidos pendentes.
function quantidadeDisponivel(db, item, ignorarTrocaId = null) {
  const pendentes = db.select('trocas', { venda_id: item.venda_id })
    .filter(t => t.status === 'pendente' && t.id !== ignorarTrocaId && mesmaLinha(t, item))
    .reduce((s, t) => s + (Number(t.quantidade) || 0), 0);
  return (Number(item.quantidade) || 0) - quantidadeDevolvida(db, item) - pendentes;
}

module.exports = { itemDaVenda, quantidadeDevolvida, quantidadeDisponivel };
