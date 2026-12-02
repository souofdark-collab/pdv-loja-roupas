// Helpers de hardening para handlers IPC. Mantidos em arquivo separado para
// poderem ser testados sem subir o Electron (main.js só importa de cá).
//
// `isFrameTrusted(frame)` — confere se o frame que disparou a chamada IPC é
// o próprio app (Vite dev em :5173 ou Express servindo dist em :3001). Bloqueia
// frames externos eventualmente carregados via open-danfce/print-danfce, ou
// chamadas IPC vindas de iframes maliciosos.
//
// `isAllowedDanfceUrl(url)` — allowlist de origens onde o DANFCE pode ser
// carregado. Aceita HTTPS para Focus NFe e HTTP/HTTPS para os portais SEFAZ
// (alguns portais legados ainda usam HTTP). Bloqueia file:, javascript:, data:
// e qualquer host fora da lista.

const TRUSTED_FRAME_PREFIXES = [
  'http://localhost:5173/',
  'http://localhost:3001/',
  'http://127.0.0.1:5173/',
  'http://127.0.0.1:3001/'
];

function isFrameTrusted(frame) {
  if (!frame || typeof frame.url !== 'string') return false;
  return TRUSTED_FRAME_PREFIXES.some(p => frame.url.startsWith(p));
}

const DANFCE_ALLOWED_HOSTS = new Set([
  // Focus NFe — onde os DANFCE são gerados.
  'api.focusnfe.com.br',
  'homologacao.focusnfe.com.br',
  // Portais SEFAZ (UFs cobertas em src/utils/danfce.js — ampliar conforme
  // outros estados forem adicionados).
  'www.nfe.se.gov.br', 'hom.nfe.se.gov.br',
  'www.nfce.fazenda.sp.gov.br', 'homologacao.nfce.fazenda.sp.gov.br',
  'www.nfce.fazenda.rj.gov.br', 'www4.fazenda.rj.gov.br',
  'portalsped.fazenda.mg.gov.br', 'hportalsped.fazenda.mg.gov.br',
  'nfe.sefaz.ba.gov.br', 'hnfe.sefaz.ba.gov.br',
  'nfce.sefaz.pe.gov.br', 'nfcehomolog.sefaz.pe.gov.br',
  'nfce.sefaz.ce.gov.br', 'nfceh.sefaz.ce.gov.br',
  'www.nfce.fazenda.gov.br'
]);

function isAllowedDanfceUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  let parsed;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  return DANFCE_ALLOWED_HOSTS.has(parsed.hostname);
}

module.exports = {
  isFrameTrusted,
  isAllowedDanfceUrl,
  TRUSTED_FRAME_PREFIXES,
  DANFCE_ALLOWED_HOSTS
};
