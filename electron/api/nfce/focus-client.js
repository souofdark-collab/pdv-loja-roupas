// Cliente HTTP para a Focus NFe (https://focusnfe.com.br/doc/).
// Usa fetch global (Node 18+ / Electron). Auth = HTTP Basic com `token:` —
// token vai como username, senha em branco.
//
// Erros de rede ou HTTP 4xx/5xx viram FocusHttpError com .status e .body para
// que a rota chamadora possa diferenciar erro de validação (400) de
// indisponibilidade SEFAZ (503/504/Etc).

const URL_HOMOLOG = 'https://homologacao.focusnfe.com.br';
const URL_PROD = 'https://api.focusnfe.com.br';

class FocusHttpError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'FocusHttpError';
    this.status = status;
    this.body = body;
  }
}

function baseUrl(ambiente) {
  return String(ambiente) === '1' ? URL_PROD : URL_HOMOLOG;
}

function authHeader(token) {
  // btoa não está disponível em Node por padrão; usar Buffer.
  const encoded = Buffer.from(`${token}:`).toString('base64');
  return `Basic ${encoded}`;
}

async function readJsonSafe(res) {
  // Focus geralmente devolve JSON, mas em erros de proxy/timeout pode vir HTML.
  // Tenta JSON; se falhar, devolve texto bruto para debug.
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); }
  catch { return { raw: text }; }
}

function makeClient({ ambiente, token, fetchImpl }) {
  if (!token) throw new Error('Token Focus NFe não configurado para o ambiente selecionado');
  const url = baseUrl(ambiente);
  const fetcher = fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    throw new Error('fetch não disponível no runtime atual');
  }

  async function request(method, path, { body, query } = {}) {
    const qs = query ? '?' + new URLSearchParams(query).toString() : '';
    const res = await fetcher(`${url}${path}${qs}`, {
      method,
      headers: {
        Authorization: authHeader(token),
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      throw new FocusHttpError(
        `Focus ${method} ${path} → ${res.status}`,
        res.status,
        data
      );
    }
    return data;
  }

  return {
    // POST /v2/nfce?ref=REF — emite NFC-e. NFC-e é síncrona: resposta já vem
    // com status final (autorizado/rejeitado) na maioria dos casos.
    emitir(ref, payload) {
      return request('POST', '/v2/nfce', { body: payload, query: { ref } });
    },
    // GET /v2/nfce/REF — consulta status. Útil quando a primeira resposta foi
    // processando_autorizacao.
    consultar(ref) {
      return request('GET', `/v2/nfce/${encodeURIComponent(ref)}`);
    },
    // DELETE /v2/nfce/REF?justificativa=... — cancela NFC-e autorizada (até
    // 30min após autorização, regra SEFAZ).
    cancelar(ref, justificativa) {
      // A documentação da Focus manda a justificativa no corpo JSON; mantemos
      // também na query por compatibilidade.
      return request('DELETE', `/v2/nfce/${encodeURIComponent(ref)}`, {
        body: { justificativa },
        query: { justificativa }
      });
    },
    // Combina o caminho retornado pela Focus (caminho_danfe / caminho_xml)
    // com a base URL para formar o link absoluto que o app vai persistir/abrir.
    absoluteUrl(caminho) {
      if (!caminho) return null;
      if (/^https?:\/\//i.test(caminho)) return caminho;
      return `${url}${caminho.startsWith('/') ? '' : '/'}${caminho}`;
    }
  };
}

module.exports = { makeClient, FocusHttpError, URL_HOMOLOG, URL_PROD };
