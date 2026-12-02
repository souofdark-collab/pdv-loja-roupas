import qrcode from 'qrcode-generator';
import { escapeHtml } from './escapeHtml';
const formatDecimalBR = (valor) => Number(valor).toFixed(2).replace('.', ',');
function qrCodeImgTag(conteudo, tamanhoCelula = 2, margem = 1) {
  if (!conteudo) return '';
  try {
    const qrGerador = qrcode(0, 'M');
    qrGerador.addData(String(conteudo));
    qrGerador.make();
    return qrGerador.createImgTag(tamanhoCelula, margem);
  } catch {
    return '';
  }
}
function formatChaveAcesso(chave) {
  if (!chave) return '';
  const digitos = String(chave).replace(/\D/g, '').slice(-44);
  return digitos.match(/.{1,4}/g)?.join(' ') || digitos;
}
function formatCNPJ(valor) {
  const digitos = String(valor || '').replace(/\D/g, '');
  return digitos.length !== 14
    ? valor || ''
    : digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}
function formatCPF(valor) {
  const digitos = String(valor || '').replace(/\D/g, '');
  return digitos.length !== 11
    ? valor || ''
    : digitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}
const URLS_CONSULTA_NFCE = {
  prod: {
    SE: 'https://www.nfe.se.gov.br/portal/consultaNFCe.aspx',
    SP: 'https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx',
    RJ: 'http://www.nfce.fazenda.rj.gov.br/consulta',
    MG: 'https://portalsped.fazenda.mg.gov.br/portalnfce',
    BA: 'http://nfe.sefaz.ba.gov.br/servicos/nfce/default.aspx',
    PE: 'http://nfce.sefaz.pe.gov.br/nfce/consulta',
    CE: 'http://nfce.sefaz.ce.gov.br/pages/ShowNFCe.html',
  },
  homolog: {
    SE: 'http://hom.nfe.se.gov.br/portal/consultaNFCe.aspx',
    SP: 'https://homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx',
    RJ: 'http://www4.fazenda.rj.gov.br/consultaNFCe/QRCode',
    MG: 'https://hportalsped.fazenda.mg.gov.br/portalnfce',
    BA: 'http://hnfe.sefaz.ba.gov.br/servicos/nfce/default.aspx',
    PE: 'http://nfcehomolog.sefaz.pe.gov.br/nfce/consulta',
    CE: 'http://nfceh.sefaz.ce.gov.br/pages/ShowNFCe.html',
  },
};
function urlConsultaNfce(siglaUf, ambiente) {
  const tipoAmbiente = String(ambiente) === '1' ? 'prod' : 'homolog';
  return (
    URLS_CONSULTA_NFCE[tipoAmbiente][siglaUf] || 'https://www.nfce.fazenda.gov.br/portal/consultarNFCe.aspx'
  );
}
function labelFormaPagamento(forma) {
  const formaNormalizada = String(forma || '').toLowerCase();
  return formaNormalizada.includes('dinheiro')
    ? 'Dinheiro'
    : formaNormalizada.includes('pix')
      ? 'PIX'
      : formaNormalizada.includes('credito') || formaNormalizada.includes('crédito')
        ? 'Cartão de Crédito'
        : formaNormalizada.includes('debito') || formaNormalizada.includes('débito')
          ? 'Cartão de Débito'
          : formaNormalizada.includes('fiado') || formaNormalizada.includes('crediario')
            ? 'Crediário Loja'
            : forma || 'Outros';
}
export function buildDanfceHTML({ sale, items, cliente, nota, config }) {
  const nomeEmpresa = config.empresa_nome || '';
  const cnpjEmpresa = formatCNPJ(config.empresa_cnpj);
  const ieEmpresa = config.empresa_ie || '';
  const enderecoLinha = [config.empresa_logradouro, config.empresa_numero, config.empresa_complemento]
    .filter(Boolean)
    .join(', ');
  const bairroCidadeUf = [config.empresa_bairro, config.empresa_municipio_nome, config.empresa_uf]
    .filter(Boolean)
    .join(', ');
  const ambiente = String(nota.ambiente || config.nfce_ambiente || '2');
  const ehHomologacao = ambiente === '2';
  const urlConsulta = urlConsultaNfce(config.empresa_uf || 'SE', ambiente);
  const chaveFormatada = formatChaveAcesso(nota.chave);
  const numeroNota = nota.numero || '?';
  const serie = nota.serie || config.nfce_serie || '1';
  const protocolo = nota.protocolo || '';
  const dataEmissao = nota.data_emissao
    ? new Date(nota.data_emissao).toLocaleString('pt-BR')
    : new Date(sale.data).toLocaleString('pt-BR');
  const dataAutorizacao = nota.data_autorizacao
    ? new Date(nota.data_autorizacao).toLocaleString('pt-BR')
    : '';
  const consumidorTexto =
    cliente && cliente.cpf
      ? String(cliente.cpf).replace(/\D/g, '').length === 14
        ? `CNPJ ${formatCNPJ(cliente.cpf)}`
        : `CPF ${formatCPF(cliente.cpf)}`
      : 'CONSUMIDOR NÃO IDENTIFICADO';
  const qtdTotalItens = (items || []).reduce((acc, item) => acc + Number(item.quantidade || 0), 0);
  const valorTotalItens = (items || []).reduce(
    (acc, item) => acc + Number(item.quantidade || 0) * Number(item.preco_unitario || 0),
    0,
  );
  const desconto = Number(sale.desconto || 0);
  const totalAPagar = Number(sale.total || 0);
  const formaPagamento = labelFormaPagamento(sale.forma_pagamento);
  const tributosAprox = 0;
  const itensHtml = (items || [])
    .map((item, idx) => {
      const codigo = String(item.codigo_barras || item.produto_id || idx + 1).slice(-6);
      const descricao = item.produto_nome || item.descricao || `Item ${idx + 1}`;
      const tamanhoCor = item.tamanho || item.cor ? ` (${item.tamanho || '-'}/${item.cor || '-'})` : '';
      const quantidade = Number(item.quantidade || 0);
      const unidade = item.unidade_comercial || 'UN';
      const precoUnitario = Number(item.preco_unitario || 0);
      const totalItem = Number((quantidade * precoUnitario).toFixed(2));
      return `
      <div class="item-row">
        <span class="col-cod">${escapeHtml(codigo)}</span>
        <span class="col-desc">${escapeHtml(descricao)}${escapeHtml(tamanhoCor)}</span>
        <span class="col-qtd">${quantidade}</span>
        <span class="col-un">${escapeHtml(unidade)}</span>
        <span class="col-vunit">${formatDecimalBR(precoUnitario)}</span>
        <span class="col-vtot">${formatDecimalBR(totalItem)}</span>
      </div>`;
    })
    .join('');
  const qrCodeUrl = nota.qrcode_url || '';
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>DANFCE - NFC-e #${escapeHtml(numeroNota)}</title>
      <style>
        @page { size: 80mm auto; margin: 0; }
        html, body { margin: 0; padding: 0; }
        body {
          font-family: 'Courier New', 'Consolas', monospace;
          width: 72mm;
          margin: 0 auto;
          padding: 4mm;
          font-size: 9px;
          font-weight: 700;
          color: #000;
          box-sizing: border-box;
          -webkit-font-smoothing: none;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          text-rendering: geometricPrecision;
        }
        p { margin: 2px 0; color: #000; }
        .center { text-align: center; }
        .right { text-align: right; }
        .bold { font-weight: 900; }
        .upper { text-transform: uppercase; }
        .small { font-size: 8px; }
        .xs { font-size: 7px; }
        .line { border-top: 1px dashed #000; margin: 5px 0; }
        .row { display: flex; justify-content: space-between; gap: 4px; }
        /* Tabela de itens — layout 6 colunas em linha única.
           Colunas de valor têm largura fixa (text-align: right) e não encolhem;
           a coluna DESCRIÇÃO pega o resto via flex:1 e quebra o texto se passar. */
        .item-row { display: flex; gap: 3px; align-items: flex-start; margin: 2px 0; font-size: 8px; }
        .item-row.item-header { font-weight: 700; text-transform: uppercase; }
        .col-cod { width: 32px; flex-shrink: 0; word-break: break-all; }
        .col-desc { flex: 1; min-width: 0; word-break: break-word; }
        .col-qtd { width: 18px; text-align: right; flex-shrink: 0; }
        .col-un { width: 14px; text-align: center; flex-shrink: 0; }
        .col-vunit { width: 36px; text-align: right; flex-shrink: 0; }
        .col-vtot { width: 38px; text-align: right; flex-shrink: 0; font-weight: 900; }
        .totais p { margin: 1px 0; }
        .total-final { font-size: 11px; font-weight: 900; }
        .chave { word-break: break-all; font-size: 8px; letter-spacing: 0.3px; text-align: center; }
        .homolog { font-size: 9px; font-weight: 900; text-align: center; padding: 4px 0; }
        @media print {
          html, body { width: 80mm; }
          body { width: 72mm; margin: 0 auto; padding: 4mm; }
          * { color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <p class="center bold" style="font-size:11px">${escapeHtml(nomeEmpresa)}</p>
      ${cnpjEmpresa ? `<p class="center small">CNPJ: ${escapeHtml(cnpjEmpresa)}${ieEmpresa ? ` &nbsp;&nbsp; IE: ${escapeHtml(ieEmpresa)}` : ''}</p>` : ''}
      ${enderecoLinha ? `<p class="center small">${escapeHtml(enderecoLinha)}</p>` : ''}
      ${bairroCidadeUf ? `<p class="center small">${escapeHtml(bairroCidadeUf)}</p>` : ''}

      <div class="line"></div>
      <p class="center bold small">DANFE NFC-e - Documento Auxiliar da Nota<br/>Fiscal de Consumidor Eletrônica</p>
      <div class="line"></div>

      <div class="item-row item-header">
        <span class="col-cod">COD</span>
        <span class="col-desc">DESCRIÇÃO</span>
        <span class="col-qtd">QTD</span>
        <span class="col-un">UN</span>
        <span class="col-vunit">VL.UNIT</span>
        <span class="col-vtot">VL.TOTAL</span>
      </div>

      ${itensHtml}

      <div class="line"></div>
      <div class="totais">
        <div class="row"><span>QTD. TOTAL DE ITENS</span><span>${qtdTotalItens}</span></div>
        <div class="row"><span>VALOR TOTAL R$</span><span>${formatDecimalBR(valorTotalItens)}</span></div>
        ${desconto > 0 ? `<div class="row"><span>DESCONTO R$</span><span>${formatDecimalBR(desconto)}</span></div>` : ''}
        <div class="row total-final"><span>VALOR A PAGAR R$</span><span>${formatDecimalBR(totalAPagar)}</span></div>
      </div>

      <div class="line"></div>
      <div class="row bold xs upper"><span>FORMA DE PAGAMENTO</span><span>VALOR PAGO</span></div>
      <div class="row"><span>${escapeHtml(formaPagamento)}</span><span>R$ ${formatDecimalBR(totalAPagar)}</span></div>

      <div class="line"></div>
      <p class="center xs">INFORMAÇÃO DOS TRIBUTOS TOTAIS INCIDENTES<br/>(Lei Federal 12.741/2012)</p>
      <p class="center xs">Valor aproximado dos tributos: R$ ${formatDecimalBR(tributosAprox)}</p>

      <div class="line"></div>
      <p class="center small">Consulte pela Chave de Acesso em</p>
      <p class="center xs">${escapeHtml(urlConsulta)}</p>

      <div class="line"></div>
      <p class="bold small">CONSUMIDOR</p>
      <p class="small">${escapeHtml(consumidorTexto)}</p>

      <div class="line"></div>
      <p class="center small bold">NFC-e nº ${escapeHtml(numeroNota)} Série ${escapeHtml(serie)} ${escapeHtml(dataEmissao)}</p>
      ${protocolo ? `<p class="center xs">Protocolo de autorização: ${escapeHtml(protocolo)}</p>` : ''}
      ${dataAutorizacao ? `<p class="center xs">${escapeHtml(dataAutorizacao)}</p>` : ''}

      <div class="line"></div>
      <p class="center xs bold">CHAVE DE ACESSO</p>
      <p class="chave">${escapeHtml(chaveFormatada)}</p>

      <div class="center" style="margin:8px 0;display:flex;justify-content:center">${qrCodeImgTag(qrCodeUrl, 2, 1)}</div>

      ${ehHomologacao ? '<div class="line"></div><p class="homolog upper">Emitida em Ambiente de Homologação - SEM VALOR FISCAL</p>' : ''}
    </body>
    </html>
  `;
}
