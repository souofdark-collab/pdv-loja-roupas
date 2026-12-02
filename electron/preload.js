const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  printReceipt: (html, printerName) => ipcRenderer.invoke('print-receipt', html, printerName),
  printEtiquetas: (html, printerName, pageSize) => ipcRenderer.invoke('print-etiquetas', html, printerName, pageSize),
  openDanfce: (url) => ipcRenderer.invoke('open-danfce', url),
  printDanfce: (url, printerName) => ipcRenderer.invoke('print-danfce', url, printerName),
  pickFolder: () => ipcRenderer.invoke('dialog:pick-folder'),
  saveBackupToFolder: (folder, filename, content) => ipcRenderer.invoke('backup:save-to-folder', folder, filename, content)
});

async function handleResponse(res) {
  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) {
    // contextBridge serializa Error objects entre worlds e custom properties
    // (`err.status`) podem não atravessar a ponte de forma confiável.
    // Para garantir que o renderer sempre tenha acesso ao status:
    //  1. defineProperty com enumerable:true (melhora chances no clone)
    //  2. duplicamos como prefixo na message: "[404] Sem nota..."
    //  3. setamos e.code também como segunda fonte
    // Os callers podem usar err.status, err.code, ou parsing do err.message.
    const baseMsg = data.error || `Erro ${res.status}`;
    const err = new Error(`[${res.status}] ${baseMsg}`);
    Object.defineProperty(err, 'status', { value: res.status, enumerable: true });
    Object.defineProperty(err, 'code', { value: res.status, enumerable: true });
    Object.defineProperty(err, 'data', { value: data, enumerable: true });
    throw err;
  }
  return data;
}

// Lê o token de sessão guardado pelo frontend (App.jsx → handleLogin). Se não
// houver, retorna null e a requisição vai sem header — o backend responderá
// 401 nas rotas protegidas, e o App.jsx redireciona para tela de login.
function getAuthHeader() {
  try {
    const token = window.localStorage.getItem('pdv_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch { return {}; }
}

contextBridge.exposeInMainWorld('api', {
  get: async (url) => {
    const res = await fetch(`http://localhost:3001${url}`, {
      headers: { ...getAuthHeader() }
    });
    return handleResponse(res);
  },
  post: async (url, body) => {
    const res = await fetch(`http://localhost:3001${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(body)
    });
    return handleResponse(res);
  },
  put: async (url, body) => {
    const res = await fetch(`http://localhost:3001${url}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(body)
    });
    return handleResponse(res);
  },
  delete: async (url, body) => {
    const headers = { ...getAuthHeader() };
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(`http://localhost:3001${url}`, {
      method: 'DELETE',
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    return handleResponse(res);
  }
});
