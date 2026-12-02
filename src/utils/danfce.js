import qrcode from 'qrcode-generator';
import { escapeHtml } from './escapeHtml';

const formatDecimalBR = (i) => Number(i).toFixed(2).replace('.', ',');

function qrCodeImgTag(i, l = 2, f = 1) {
  if (!i) return '';
  try {
    const h = qrcode(0, 'M');
    h.addData(String(i));
    h.make();
    return h.createImgTag(l, f);
  } catch {
    return '';
  }
}

function formatChaveAcesso(i) {
  if (!i) return '';
  const l = String(i).replace(/\D/g, '').slice(-44);
  return l.match(/.{1,4}/g)?.join(' ') || l;
}

function formatCNPJ(i) {
  const l = String(i || '').replace(/\D/g, '');
  return l.length !== 14 ? i || '' : l.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

function formatCPF(i) {
  const l = String(i || '').replace(/\D/g, '');
  return l.length !== 11 ? i || '' : l.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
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

function urlConsultaNfce(i, l) {
  const f = String(l) === '1' ? 'prod' : 'homolog';
  return URLS_CONSULTA_NFCE[f][i] || 'https://www.nfce.fazenda.gov.br/portal/consultarNFCe.aspx';
}

function labelFormaPagamento(i) {
  const l = String(i || '').toLowerCase();
  return l.includes('dinheiro')
    ? 'Dinheiro'
    : l.includes('pix')
      ? 'PIX'
      : l.includes('credito') || l.includes('crédito')
        ? 'Cartão de Crédito'
        : l.includes('debito') || l.includes('débito')
          ? 'Cartão de Débito'
          : l.includes('fiado') || l.includes('crediario')
            ? 'Crediário Loja'
            : i || 'Outros';
}

export function buildDanfceHTML({ sale, items, cliente, nota, config }) {
  const p = config.empresa_nome || '';
  const j = formatCNPJ(config.empresa_cnpj);
  const g = config.empresa_ie || '';
  const m = [config.empresa_logradouro, config.empresa_numero, config.empresa_complemento]
    .filter(Boolean)
    .join(', ');
  const a = [config.empresa_bairro, config.empresa_municipio_nome, config.empresa_uf]
    .filter(Boolean)
    .join(', ');
  const s = String(nota.ambiente || config.nfce_ambiente || '2');
  const d = s === '2';
  const u = urlConsultaNfce(config.empresa_uf || 'SE', s);
  const v = formatChaveAcesso(nota.chave);
  const w = nota.numero || '?';
  const _ = nota.serie || config.nfce_serie || '1';
  const P = nota.protocolo || '';
  const k = nota.data_emissao
    ? new Date(nota.data_emissao).toLocaleString('pt-BR')
    : new Date(sale.data).toLocaleString('pt-BR');
  const A = nota.data_autorizacao ? new Date(nota.data_autorizacao).toLocaleString('pt-BR') : '';
  const $ =
    cliente && cliente.cpf
      ? String(cliente.cpf).replace(/\D/g, '').length === 14
        ? `CNPJ ${formatCNPJ(cliente.cpf)}`
        : `CPF ${formatCPF(cliente.cpf)}`
      : 'CONSUMIDOR NÃO IDENTIFICADO';
  const ee = (items || []).reduce((G, te) => G + Number(te.quantidade || 0), 0);
  const J = (items || []).reduce(
    (G, te) => G + Number(te.quantidade || 0) * Number(te.preco_unitario || 0),
    0,
  );
  const z = Number(sale.desconto || 0);
  const T = Number(sale.total || 0);
  const q = labelFormaPagamento(sale.forma_pagamento);
  const S = 0;
  const E = (items || [])
    .map((G, te) => {
      const oe = String(G.codigo_barras || G.produto_id || te + 1).slice(-6);
      const X = G.produto_nome || G.descricao || `Item ${te + 1}`;
      const fe = G.tamanho || G.cor ? ` (${G.tamanho || '-'}/${G.cor || '-'})` : '';
      const ie = Number(G.quantidade || 0);
      const K = G.unidade_comercial || 'UN';
      const V = Number(G.preco_unitario || 0);
      const ce = Number((ie * V).toFixed(2));
      return `
      <div class="item-row">
        <span class="col-cod">${escapeHtml(oe)}</span>
        <span class="col-desc">${escapeHtml(X)}${escapeHtml(fe)}</span>
        <span class="col-qtd">${ie}</span>
        <span class="col-un">${escapeHtml(K)}</span>
        <span class="col-vunit">${formatDecimalBR(V)}</span>
        <span class="col-vtot">${formatDecimalBR(ce)}</span>
      </div>`;
    })
    .join('');
  const I = nota.qrcode_url || '';
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>DANFCE - NFC-e #${escapeHtml(w)}</title>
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
      <p class="center bold" style="font-size:11px">${escapeHtml(p)}</p>
      ${j ? `<p class="center small">CNPJ: ${escapeHtml(j)}${g ? ` &nbsp;&nbsp; IE: ${escapeHtml(g)}` : ''}</p>` : ''}
      ${m ? `<p class="center small">${escapeHtml(m)}</p>` : ''}
      ${a ? `<p class="center small">${escapeHtml(a)}</p>` : ''}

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

      ${E}

      <div class="line"></div>
      <div class="totais">
        <div class="row"><span>QTD. TOTAL DE ITENS</span><span>${ee}</span></div>
        <div class="row"><span>VALOR TOTAL R$</span><span>${formatDecimalBR(J)}</span></div>
        ${z > 0 ? `<div class="row"><span>DESCONTO R$</span><span>${formatDecimalBR(z)}</span></div>` : ''}
        <div class="row total-final"><span>VALOR A PAGAR R$</span><span>${formatDecimalBR(T)}</span></div>
      </div>

      <div class="line"></div>
      <div class="row bold xs upper"><span>FORMA DE PAGAMENTO</span><span>VALOR PAGO</span></div>
      <div class="row"><span>${escapeHtml(q)}</span><span>R$ ${formatDecimalBR(T)}</span></div>

      <div class="line"></div>
      <p class="center xs">INFORMAÇÃO DOS TRIBUTOS TOTAIS INCIDENTES<br/>(Lei Federal 12.741/2012)</p>
      <p class="center xs">Valor aproximado dos tributos: R$ ${formatDecimalBR(S)}</p>

      <div class="line"></div>
      <p class="center small">Consulte pela Chave de Acesso em</p>
      <p class="center xs">${escapeHtml(u)}</p>

      <div class="line"></div>
      <p class="bold small">CONSUMIDOR</p>
      <p class="small">${escapeHtml($)}</p>

      <div class="line"></div>
      <p class="center small bold">NFC-e nº ${escapeHtml(w)} Série ${escapeHtml(_)} ${escapeHtml(k)}</p>
      ${P ? `<p class="center xs">Protocolo de autorização: ${escapeHtml(P)}</p>` : ''}
      ${A ? `<p class="center xs">${escapeHtml(A)}</p>` : ''}

      <div class="line"></div>
      <p class="center xs bold">CHAVE DE ACESSO</p>
      <p class="chave">${escapeHtml(v)}</p>

      <div class="center" style="margin:8px 0;display:flex;justify-content:center">${qrCodeImgTag(I, 2, 1)}</div>

      ${d ? '<div class="line"></div><p class="homolog upper">Emitida em Ambiente de Homologação - SEM VALOR FISCAL</p>' : ''}
    </body>
    </html>
  `;
}
