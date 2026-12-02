export function normalize(i) {
  return String(i || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function levenshtein(i, l) {
  if (i === l) return 0;
  if (!i.length) return l.length;
  if (!l.length) return i.length;
  const f = new Array(l.length + 1);
  const h = new Array(l.length + 1);
  for (let y = 0; y <= l.length; y++) f[y] = y;
  for (let y = 1; y <= i.length; y++) {
    h[0] = y;
    for (let p = 1; p <= l.length; p++) {
      const j = i[y - 1] === l[p - 1] ? 0 : 1;
      h[p] = Math.min(f[p] + 1, h[p - 1] + 1, f[p - 1] + j);
    }
    for (let p = 0; p <= l.length; p++) f[p] = h[p];
  }
  return f[l.length];
}

export function fuzzyMatch(i, l, f = null) {
  if (!l) return true;
  const h = normalize(i);
  const y = normalize(l);
  if (h.includes(y)) return true;
  const p = h.split(/\s+/);
  const j = f ?? (y.length <= 4 ? 1 : y.length <= 7 ? 2 : 3);
  for (const g of p)
    if (levenshtein(g, y) <= j || (g.length >= y.length && levenshtein(g.slice(0, y.length), y) <= j))
      return true;
  return false;
}
