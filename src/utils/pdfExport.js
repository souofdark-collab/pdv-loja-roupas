function buildPrintHTML({ title, filename, headers, data, footer }) {
  const p = headers.map((m) => `<th>${m}</th>`).join('');
  const j = data.map((m) => `<tr>${m.map((a) => `<td>${a ?? ''}</td>`).join('')}</tr>`).join('');
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8"/>
      <title>${filename ? filename.replace(/\.pdf$/i, '') : title}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #1a1a2e; }
        .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 3px solid #e94560; }
        .header h1 { font-size: 20px; color: #e94560; }
        .header span { font-size: 11px; color: #999; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
        th { background: #e94560; color: #fff; font-weight: 600; }
        tr:nth-child(even) { background: #f8f8f8; }
        .footer { margin-top: 12px; font-size: 12px; color: #e94560; font-weight: 600; }
        @media print {
          body { padding: 10px; }
          @page { margin: 1cm; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>TS Concept PDV — ${title}</h1>
        <span>Gerado em: ${new Date().toLocaleString('pt-BR')}</span>
      </div>
      <table>
        <thead><tr>${p}</tr></thead>
        <tbody>${j}</tbody>
      </table>
      ${footer ? `<div class="footer">${footer}</div>` : ''}
    </body>
    </html>
  `;
}

export function exportPDF({ title, headers, data, filename, footer }) {
  const p = buildPrintHTML({
    title,
    filename,
    headers,
    data,
    footer,
  });
  const j = document.createElement('iframe');
  j.style.cssText = 'position:fixed;width:0;height:0;border:none;';
  document.body.appendChild(j);
  const g = j.contentWindow.document;
  g.open();
  g.write(p);
  g.close();
  j.contentWindow.onload = () => {
    j.contentWindow.focus();
    const m = document.title;
    const a = filename ? filename.replace(/\.pdf$/i, '') : title;
    document.title = a;
    j.contentWindow.print();
    setTimeout(() => {
      document.title = m;
      if (j.parentNode) {
        j.parentNode.removeChild(j);
      }
    }, 5e3);
  };
}
