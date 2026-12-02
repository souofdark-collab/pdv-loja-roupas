export function parseApiError(i) {
  const l = String(i?.message || '');
  const f = l.match(/^\[(\d{3})\]\s*(.*)$/);
  return f
    ? {
        status: Number(f[1]),
        cleanMsg: f[2] || l,
      }
    : {
        status: typeof i?.status == 'number' ? i.status : typeof i?.code == 'number' ? i.code : null,
        cleanMsg: l || 'Erro desconhecido',
      };
}

export function getErrorMessage(i, l = 'Erro desconhecido') {
  const f = String(i?.message || '');
  const h = f.match(/^\[(\d{3})\]\s*(.*)$/);
  return h ? h[2] || f : f || l;
}
