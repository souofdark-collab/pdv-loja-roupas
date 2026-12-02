// Pré-validação antes de chamar o gateway Focus NFe. Bloqueia chamadas com
// dados claramente incompletos para evitar custo (em produção cada emissão é
// paga) e devolver erros claros pro usuário antes de sair pra rede.

// Campos obrigatórios na configuração da empresa para emitir NFC-e. CSC e
// token são checados separadamente porque dependem do ambiente selecionado.
const CAMPOS_EMPRESA_OBRIGATORIOS = [
  ['empresa_nome', 'Razão social'],
  ['empresa_cnpj', 'CNPJ'],
  ['empresa_ie', 'Inscrição Estadual'],
  ['empresa_uf', 'UF'],
  ['empresa_cep', 'CEP'],
  ['empresa_municipio_nome', 'Município'],
  ['empresa_municipio_ibge', 'Código IBGE do município'],
  ['empresa_logradouro', 'Logradouro'],
  ['empresa_numero', 'Número'],
  ['empresa_bairro', 'Bairro'],
  ['empresa_regime_tributario', 'Regime tributário'],
  ['nfce_csc_id', 'CSC ID'],
  ['nfce_csc_token', 'CSC Token'],
  ['nfce_serie', 'Série da NFC-e']
];

function validarEmpresaFiscal(configs) {
  const faltando = [];
  for (const [chave, label] of CAMPOS_EMPRESA_OBRIGATORIOS) {
    const v = configs[chave];
    if (v == null || String(v).trim() === '') faltando.push(label);
  }
  // Token correspondente ao ambiente selecionado.
  const ambiente = String(configs.nfce_ambiente || '2');
  const tokenChave = ambiente === '1' ? 'nfce_focus_token_prod' : 'nfce_focus_token_homolog';
  if (!configs[tokenChave] || String(configs[tokenChave]).trim() === '') {
    faltando.push(ambiente === '1' ? 'Token Focus de Produção' : 'Token Focus de Homologação');
  }
  return faltando;
}

// Cada item da venda precisa ter NCM/CSOSN/CFOP/PIS/COFINS preenchidos no
// produto correspondente. Devolve lista de problemas { produto_id, nome, motivo }.
function validarItens(itens, produtos) {
  const problemas = [];
  for (const item of itens) {
    const p = produtos.find(x => x.id === item.produto_id);
    if (!p) {
      problemas.push({ produto_id: item.produto_id, nome: '?', motivo: 'Produto não encontrado' });
      continue;
    }
    if (!p.ncm || !/^\d{8}$/.test(p.ncm)) {
      problemas.push({ produto_id: p.id, nome: p.nome, motivo: 'NCM ausente ou inválido (precisa 8 dígitos)' });
    }
    if (!p.cfop || !/^\d{4}$/.test(p.cfop)) {
      problemas.push({ produto_id: p.id, nome: p.nome, motivo: 'CFOP ausente ou inválido' });
    }
    if (!p.csosn) {
      problemas.push({ produto_id: p.id, nome: p.nome, motivo: 'CSOSN ausente' });
    }
    if (!p.pis_cst) {
      problemas.push({ produto_id: p.id, nome: p.nome, motivo: 'PIS CST ausente' });
    }
    if (!p.cofins_cst) {
      problemas.push({ produto_id: p.id, nome: p.nome, motivo: 'COFINS CST ausente' });
    }
  }
  return problemas;
}

module.exports = { validarEmpresaFiscal, validarItens };
