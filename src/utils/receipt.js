import qrcode from 'qrcode-generator';
import { escapeHtml } from './escapeHtml';
import { buildPixPayload } from './pix';
const formatBRL = (valor) => `R$ ${Number(valor).toFixed(2)}`;
function qrImgTag(conteudo, tamanhoCelula = 3, margem = 2, escala = 1) {
  if (!conteudo) return '';
  try {
    const qrGerador = qrcode(0, 'M');
    qrGerador.addData(String(conteudo));
    qrGerador.make();
    let imgTag = qrGerador.createImgTag(tamanhoCelula, margem);
    if (escala !== 1) {
      imgTag = imgTag
        .replace(
          /width="(\d+)"/,
          (correspondencia, largura) => `width="${Math.round(Number(largura) * escala)}"`,
        )
        .replace(
          /height="(\d+)"/,
          (correspondencia, altura) => `height="${Math.round(Number(altura) * escala)}"`,
        );
    }
    return imgTag;
  } catch {
    return '';
  }
}
export function buildReceiptHTML({
  sale,
  config = {},
  cliente = null,
  vendedor = null,
  caixa = null,
  payInfo = null,
  reprint = false,
}) {
  const nomeEmpresa = config.empresa_nome || 'TS Concept PDV';
  const formaPagamento = (payInfo && payInfo.paymentMethod) || sale.forma_pagamento || '';
  const parcelas = Number(sale.parcelas) || 0;
  const pagamentoLabel =
    /crédito|credito/i.test(formaPagamento) && parcelas > 1
      ? `${formaPagamento} (${parcelas}x)`
      : formaPagamento;
  const pixPayload =
    /pix/i.test(formaPagamento) && config.pix_chave
      ? buildPixPayload({
          chave: config.pix_chave,
          nome: config.pix_nome || nomeEmpresa,
          cidade: config.pix_cidade || 'BRASIL',
          valor: sale.total,
          txid: `VENDA${sale.id}`,
        })
      : '';
  const pixHtml = pixPayload
    ? `
    <div class="line"></div>
    <p class="center bold">PIX — Pagamento</p>
    <div class="center" style="margin:6px 0;display:flex;justify-content:center">${qrImgTag(pixPayload, 3, 2, 0.75)}</div>
    <p class="center" style="font-size:10px;word-break:break-all">${escapeHtml(pixPayload)}</p>
  `
    : '';
  const clienteHtml = cliente
    ? `<p><b>Cliente:</b> ${escapeHtml(cliente.nome)}${cliente.cpf ? ` | CPF: ${escapeHtml(cliente.cpf)}` : ''}</p>`
    : sale.cliente_nome
      ? `<p><b>Cliente:</b> ${escapeHtml(sale.cliente_nome)}</p>`
      : '';
  const vendedorNome =
    ((vendedor ? vendedor.nome : sale.vendedor_nome || sale.usuario_nome || '') || '')
      .trim()
      .split(/\s+/)[0] || '';
  const vendedorHtml = vendedorNome ? `<p><b>Vendedor:</b> ${escapeHtml(vendedorNome)}</p>` : '';
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Cupom - Venda #${escapeHtml(sale.id)}</title>
      <style>
        @page { size: 80mm auto; margin: 0; }
        html, body { margin: 0; padding: 0; }
        body {
          font-family: 'Courier New', 'Consolas', monospace;
          width: 72mm;
          margin: 0 auto;
          padding: 4mm;
          font-size: 12px;
          font-weight: 700;
          color: #000;
          box-sizing: border-box;
          -webkit-font-smoothing: none;
          -moz-osx-font-smoothing: grayscale;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          text-rendering: geometricPrecision;
        }
        p { margin: 3px 0; color: #000; }
        .center { text-align: center; }
        .bold { font-weight: 900; }
        .line { border-top: 2px solid #000; margin: 8px 0; }
        .total { font-size: 18px; font-weight: 900; }
        .item { margin: 4px 0; }
        .fiscal-note { font-size: 10px; margin-top: 6px; font-weight: 700; }
        @media print {
          html, body { width: 80mm; }
          body { width: 72mm; margin: 0 auto; padding: 4mm; font-weight: 700; color: #000; }
          * { color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <p class="center bold" style="font-size:14px">${escapeHtml(nomeEmpresa)}</p>
      ${config.empresa_endereco ? `<p class="center">${escapeHtml(config.empresa_endereco)}</p>` : ''}
      ${config.empresa_cnpj ? `<p class="center">CNPJ: ${escapeHtml(config.empresa_cnpj)}</p>` : ''}
      ${config.empresa_contato ? `<p class="center">Tel: ${escapeHtml(config.empresa_contato)}</p>` : ''}
      <div class="line"></div>
      <p class="center bold">Venda #${escapeHtml(sale.id)}</p>
      <p>Data: ${escapeHtml(new Date(sale.data).toLocaleString('pt-BR'))}</p>
      <div class="line"></div>
      ${clienteHtml}
      ${vendedorHtml}
      
      <div class="line"></div>
      ${(sale.itens || [])
        .map(
          (item) => `
        <div class="item">
          ${escapeHtml(item.produto_nome)}${item.tamanho || item.cor ? ` (${escapeHtml(item.tamanho || '-')}/${escapeHtml(item.cor || '-')})` : ''}<br/>
          ${escapeHtml(item.quantidade)} x ${formatBRL(item.preco_unitario)} = ${formatBRL(item.quantidade * item.preco_unitario)}
        </div>
      `,
        )
        .join('')}
      <div class="line"></div>
      <p>Subtotal: ${formatBRL(sale.subtotal || sale.total)}</p>
      ${Number(sale.desconto) > 0 ? `<p>Desconto: -${formatBRL(sale.desconto)}</p>` : ''}
      ${Number(sale.frete) > 0 ? `<p>Frete: +${formatBRL(sale.frete)}</p>` : ''}
      <p class="total">TOTAL: ${formatBRL(sale.total)}</p>
      <p>Pagamento: ${escapeHtml(pagamentoLabel)}</p>
      ${payInfo && payInfo.cashGiven != null ? `<p>Recebido: ${formatBRL(payInfo.cashGiven)}</p><p>Troco: ${formatBRL(payInfo.troco)}</p>` : ''}
      ${pixHtml}
      <div class="line"></div>
      <p class="center">Obrigado pela preferência!</p>
      <p class="center fiscal-note">*** Este cupom não é um comprovante fiscal ***</p>
      ${reprint ? '<p class="center" style="font-size:10px">2ª VIA</p>' : ''}
    </body>
    </html>
  `;
}
