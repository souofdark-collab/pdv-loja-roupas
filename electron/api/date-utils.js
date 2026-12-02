// Helpers de data compartilhados entre rotas de relatórios e dashboards.
// Todos trabalham com strings ISO (YYYY-MM-DD ou YYYY-MM-DDTHH:MM:SS.sssZ).
// Datas "de calendário" usam timezone local do caixa, não UTC, para evitar
// virar o dia antes da meia-noite local.

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Timestamp ISO-like no fuso local do caixa (sem sufixo Z).
// `new Date().toISOString()` retorna UTC e quebra isToday/isThisMonth depois
// das 21h em America/Fortaleza (vira o dia seguinte em UTC).
function localNowISO(date = new Date()) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${mo}-${d}T${h}:${mi}:${s}`;
}

function localMonthString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function isToday(iso) {
  return iso && iso.startsWith(localDateString());
}

function isThisWeek(iso) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  return d >= weekAgo;
}

function isThisMonth(iso) {
  if (!iso) return false;
  const now = new Date();
  return iso.startsWith(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
}

// Date range por strings YYYY-MM-DD inclusivo nos dois extremos.
function dateBetween(iso, inicio, fim) {
  if (!iso) return false;
  return iso >= inicio && iso <= fim + 'T23:59:59';
}

// Equivalente a dateBetween, mas tratando inicio/fim opcionais e comparando
// apenas a parte YYYY-MM-DD. Usado em relatórios com filtros opcionais.
function inDateRange(iso, inicio, fim) {
  if (!iso) return false;
  const d = iso.split('T')[0];
  return (!inicio || d >= inicio) && (!fim || d <= fim);
}

module.exports = { localDateString, localMonthString, localNowISO, isToday, isThisWeek, isThisMonth, dateBetween, inDateRange };
