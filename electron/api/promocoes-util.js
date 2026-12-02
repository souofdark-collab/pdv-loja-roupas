// Regras de promoção compartilhadas entre GET /promocoes/ativas e a validação
// de desconto do POST /vendas. O PDV (src/pages/PDV.jsx) replica a mesma conta
// na tela — se mudar aqui, mude lá.
const { localDateString } = require('./date-utils');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// `inicio`/`fim` vêm de <input type="date"> ('YYYY-MM-DD'), mas bancos antigos
// podem ter ISO completo. Compara só a parte da data, no fuso local do caixa:
// a promoção vale do primeiro ao último dia, inclusive.
function promocaoVigente(p, hoje = localDateString()) {
  if (p.ativa !== 1) return false;
  const ini = p.inicio ? String(p.inicio).slice(0, 10) : '';
  const fim = p.fim ? String(p.fim).slice(0, 10) : '';
  return (!ini || ini <= hoje) && (!fim || fim >= hoje);
}

function promocoesAtivas(db) {
  const regras = db.select('promocoes_regras');
  return db.select('promocoes')
    .filter(p => promocaoVigente(p))
    .map(p => ({ ...p, regras: regras.filter(r => r.promocao_id === p.id) }));
}

// Redução de preço unitário permitida por promoção "por produto" (a tela já
// manda o preço com a promoção embutida).
function reducaoPromocaoProduto(promos, produto) {
  const tabela = Number(produto.preco_venda) || 0;
  let melhor = 0;
  for (const p of promos) {
    if (p.aplicavel_a !== 'produto') continue;
    if (!(p.regras || []).some(r => Number(r.produto_id) === produto.id)) continue;
    const red = p.tipo === 'percentual' ? tabela * (Number(p.valor) || 0) / 100 : Math.min(Number(p.valor) || 0, tabela);
    if (red > melhor) melhor = red;
  }
  return melhor;
}

// Desconto de promoção "geral" (tudo ou por categoria). Vale a maior entre as
// vigentes — não acumulam. `itens`: [{ categoria_id, preco_unitario, quantidade }].
function descontoPromocaoGeral(promos, itens) {
  const subtotal = itens.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0);
  let melhor = 0;
  for (const p of promos) {
    if (p.aplicavel_a === 'produto') continue;
    let base = subtotal;
    if (p.aplicavel_a === 'categoria') {
      const cats = new Set((p.regras || []).map(r => Number(r.categoria_id)).filter(Boolean));
      base = itens
        .filter(i => cats.has(Number(i.categoria_id)))
        .reduce((s, i) => s + i.preco_unitario * i.quantidade, 0);
    }
    const val = p.tipo === 'percentual' ? base * (Number(p.valor) || 0) / 100 : Math.min(Number(p.valor) || 0, base);
    if (val > melhor) melhor = val;
  }
  return round2(melhor);
}

module.exports = { round2, promocaoVigente, promocoesAtivas, reducaoPromocaoProduto, descontoPromocaoGeral };
