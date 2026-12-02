// Constrói o JSON de uma NFC-e para a Focus NFe a partir das entidades já
// existentes no banco (venda, itens, produtos, cliente, configs). Centraliza a
// lógica de coerção de tipos, distribuição de desconto e mapeamento de campos.
//
// Não chama a SEFAZ — só prepara o payload. A rota é responsável por validar
// previamente (validators.js) e enviar (focus-client.js).

const { buildFormaPagamento } = require('./forma-pagamento-map');

// Remove tudo que não é dígito. Usado para CNPJ, IE, CEP e CPF — a SEFAZ aceita
// apenas dígitos. Aceita null/undefined sem quebrar.
function onlyDigits(s) {
  return s == null ? '' : String(s).replace(/\D/g, '');
}

function round2(n) {
  return Number(Number(n).toFixed(2));
}

// Distribui o desconto total da venda entre os itens proporcionalmente ao
// valor bruto de cada um. Retorna um Map (item.id → valor_desconto) já somando
// `desconto_item` se já houver. Ajusta diferença de centavos no último item.
function distribuirDescontos(itens, descontoVendaBruto) {
  const totalBruto = itens.reduce((acc, it) => acc + Number(it.quantidade) * Number(it.preco_unitario), 0);
  const result = new Map();
  let acumulado = 0;
  itens.forEach((it, idx) => {
    const bruto = Number(it.quantidade) * Number(it.preco_unitario);
    const descItem = Number(it.desconto_item || 0);
    let parcela = 0;
    if (descontoVendaBruto > 0 && totalBruto > 0) {
      const isLast = idx === itens.length - 1;
      parcela = isLast
        ? round2(descontoVendaBruto - acumulado)
        : round2(descontoVendaBruto * (bruto / totalBruto));
      acumulado += parcela;
    }
    result.set(it.id, round2(descItem + parcela));
  });
  return result;
}

function buildItem({ item, produto, descontoItem, numero }) {
  const quantidade = Number(item.quantidade);
  const valor_unitario = round2(item.preco_unitario);
  const valor_bruto = round2(quantidade * valor_unitario);
  const out = {
    numero_item: numero,
    codigo_produto: String(produto.codigo_barras || produto.id),
    descricao: produto.nome,
    cfop: produto.cfop || '5102',
    quantidade_comercial: quantidade,
    valor_unitario_comercial: valor_unitario,
    valor_bruto,
    unidade_comercial: produto.unidade_comercial || 'UN',
    codigo_ncm: produto.ncm,
    icms_origem: Number(produto.origem_mercadoria ?? 0),
    icms_situacao_tributaria: produto.csosn,
    pis_situacao_tributaria: produto.pis_cst || '01',
    cofins_situacao_tributaria: produto.cofins_cst || '01',
    inclui_no_total: 1
  };
  if (descontoItem > 0) {
    out.valor_desconto = descontoItem;
  }
  return out;
}

function buildDestinatario(cliente) {
  // NFC-e: destinatário é opcional. Só inclui se houver CPF/CNPJ — sem
  // documento o consumidor entra como anônimo (limite R$ 10k por venda, ok
  // para o varejo médio).
  if (!cliente) return null;
  const doc = onlyDigits(cliente.cpf);
  if (!doc) return null;
  const out = doc.length === 14
    ? { cnpj_destinatario: doc }
    : { cpf_destinatario: doc };
  if (cliente.nome) out.nome_destinatario = cliente.nome;
  return out;
}

// Monta o payload final. `data_emissao` deve ser o instante REAL de envio
// à SEFAZ (não a `venda.data`, que é do momento da venda no PDV). A SEFAZ
// rejeita NFC-e cuja `dhEmi` está atrasada além de uma janela curta (~5 min).
// Cenário do bug: venda criada às 10:00, lojista emite nota 10:10 → SEFAZ
// rejeita "Data-Hora de emissao atrasada".
function buildPayload({ venda, itens, produtos, cliente, configs, pagamentos = [] }) {
  const descontoTotal = round2(Number(venda.desconto || 0));
  const descontosPorItem = distribuirDescontos(itens, descontoTotal);

  const items = itens.map((it, idx) => {
    const produto = produtos.find(p => p.id === it.produto_id);
    return buildItem({
      item: it,
      produto,
      descontoItem: descontosPorItem.get(it.id) || 0,
      numero: idx + 1
    });
  });

  const valor_produtos = round2(items.reduce((acc, i) => acc + i.valor_bruto, 0));
  const valor_desconto = round2(items.reduce((acc, i) => acc + (i.valor_desconto || 0), 0));
  const valor_total = round2(valor_produtos - valor_desconto);

  // Pagamento misto: uma entrada por forma. Os valores são ajustados para
  // somar exatamente o total da NOTA (que não inclui frete); o último absorve
  // a diferença de centavos.
  let formasDaNota;
  if (pagamentos.length > 1) {
    const soma = pagamentos.reduce((acc, p) => acc + Number(p.valor || 0), 0);
    let acumulado = 0;
    formasDaNota = pagamentos.map((p, idx) => {
      const valor = idx === pagamentos.length - 1
        ? round2(valor_total - acumulado)
        : round2(soma > 0 ? Number(p.valor) * valor_total / soma : 0);
      acumulado = round2(acumulado + valor);
      return buildFormaPagamento({ forma_pagamento: p.forma_pagamento, valor_total: valor, parcelas: p.parcelas });
    });
  } else {
    formasDaNota = [
      buildFormaPagamento({ forma_pagamento: venda.forma_pagamento, valor_total, parcelas: venda.parcelas })
    ];
  }

  const payload = {
    natureza_operacao: 'Venda',
    data_emissao: new Date().toISOString(),
    tipo_documento: 1,                  // saída
    finalidade_emissao: 1,              // normal
    consumidor_final: 1,
    presenca_comprador: 1,              // operação presencial (PDV)
    modalidade_frete: 9,                // sem frete

    cnpj_emitente: onlyDigits(configs.empresa_cnpj),
    nome_emitente: configs.empresa_nome,
    inscricao_estadual_emitente: onlyDigits(configs.empresa_ie),
    regime_tributario_emitente: Number(configs.empresa_regime_tributario || 1),
    logradouro_emitente: configs.empresa_logradouro,
    numero_emitente: configs.empresa_numero,
    bairro_emitente: configs.empresa_bairro,
    municipio_emitente: configs.empresa_municipio_nome,
    codigo_municipio_emitente: configs.empresa_municipio_ibge,
    uf_emitente: configs.empresa_uf,
    cep_emitente: onlyDigits(configs.empresa_cep),

    serie: Number(configs.nfce_serie || 1),

    items,
    formas_pagamento: formasDaNota,

    valor_produtos,
    valor_desconto,
    valor_total
  };

  if (configs.empresa_complemento) payload.complemento_emitente = configs.empresa_complemento;
  // Regra de validação SEFAZ (BV01-30): CNAE só é aceito quando IM também está
  // preenchida. Sem IM, mandar CNAE quebra o XSD com "CNAE not expected".
  if (configs.empresa_im) {
    payload.inscricao_municipal_emitente = onlyDigits(configs.empresa_im);
    if (configs.empresa_cnae) payload.cnae_fiscal_emitente = onlyDigits(configs.empresa_cnae);
  }

  const destinatario = buildDestinatario(cliente);
  if (destinatario) {
    Object.assign(payload, destinatario);
  } else {
    // Sem CPF/CNPJ: SEFAZ aceita como "consumidor não identificado" (limite
    // R$ 10k por venda, ok varejo médio). Declaramos explicitamente nas
    // informações adicionais — fica visível no DANFCE e no XML pra o lojista
    // e pra eventual auditoria.
    payload.informacoes_adicionais_contribuinte = 'Consumidor não identificado';
  }

  return payload;
}

module.exports = { buildPayload, distribuirDescontos, onlyDigits, round2 };
