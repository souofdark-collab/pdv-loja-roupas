// Mapeia o nome interno da forma de pagamento (como gravado em vendas) para o
// código `tipo_pagamento` esperado pela SEFAZ no payload da NFC-e.
// Tabela completa em http://www.nfe.fazenda.gov.br (T55 — Tabela A — Tipos de pagamento).

const codigos = {
  dinheiro: '01',
  cheque: '02',
  cartao_credito: '03',
  cartao_debito: '04',
  credito_loja: '05',
  fiado: '05',
  vale_alimentacao: '10',
  vale_refeicao: '11',
  vale_presente: '12',
  vale_combustivel: '13',
  boleto: '15',
  pix: '17',
  transferencia: '18',
  outros: '99'
};

// Normaliza string vinda do banco: lowercase, sem acentos, sem caracteres não alfanuméricos.
// "Cartão de Crédito" → "cartaodecredito"; basta para identificar via includes().
function normalizar(forma) {
  if (!forma) return '';
  return String(forma)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Devolve o código SEFAZ para a forma de pagamento. Defensivo: testa variações
// comuns ("Cartão Crédito" vs "Cartão de Crédito" vs "credito"), e cai para 99
// quando não reconhece (NFC-e aceita 99 com `descricao_pagamento`).
function codigoSefaz(formaPagamento) {
  const n = normalizar(formaPagamento);
  if (!n) return '99';
  if (n.includes('dinheiro')) return codigos.dinheiro;
  if (n.includes('pix')) return codigos.pix;
  if (n.includes('cheque')) return codigos.cheque;
  // Crediário da loja vem ANTES do teste genérico de "credito".
  if (n.includes('fiado') || n.includes('crediario') || n.includes('creditoloja')) return codigos.fiado;
  // "Cartão Crédito", "Crédito/LINK", "Crédito/ELO", "credito"... tudo cartão de crédito.
  if (n.includes('credito')) return codigos.cartao_credito;
  if (n.includes('debito')) return codigos.cartao_debito;
  if (n.includes('boleto')) return codigos.boleto;
  if (n.includes('transferencia')) return codigos.transferencia;
  if (n.includes('valealimenta')) return codigos.vale_alimentacao;
  if (n.includes('valerefei')) return codigos.vale_refeicao;
  return codigos.outros;
}

// Constrói o objeto único de `formas_pagamento[]` para a venda. O PDV atual só
// suporta uma forma por venda (sem split tender), então sempre 1 entrada.
// Field names alinhados com o que a Focus mapeia para detPag/tPag/vPag do XSD
// NF-e 4.00: `forma_pagamento` (string 2 dígitos) e `valor_pagamento` (número).
// Para crédito com parcelas inclui `parcelas`; demais formas omite.
function buildFormaPagamento({ forma_pagamento, valor_total, parcelas }) {
  const codigo = codigoSefaz(forma_pagamento);
  const out = {
    forma_pagamento: codigo,
    valor_pagamento: Number(Number(valor_total).toFixed(2))
  };
  if (codigo === '03' && parcelas && Number(parcelas) > 1) {
    out.parcelas = Number(parcelas);
  }
  // Forma 99 (Outros) exige descrição na NFC-e.
  if (codigo === '99') {
    out.descricao_pagamento = String(forma_pagamento || 'Outros').slice(0, 60);
  }
  return out;
}

module.exports = { codigoSefaz, buildFormaPagamento, normalizar };
