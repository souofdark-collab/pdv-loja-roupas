const { app, BrowserWindow, ipcMain, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { isFrameTrusted, isAllowedDanfceUrl } = require('./api/ipc-validators');
const { buildBackupPayload } = require('./api/backup-data');

let mainWindow;
let apiServer;
const API_PORT = 3001;

// Log de erros em arquivo: no app instalado ninguém vê o console.
const LOG_FILE = path.join(process.env.APPDATA || process.env.HOME || '.', 'pdv-loja-roupas', 'pdv-erros.log');
function logErro(contexto, err) {
  const msg = `[${new Date().toISOString()}] ${contexto}: ${(err && (err.stack || err.message)) || err}\n`;
  console.error(msg.trim());
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    // Não deixa o arquivo crescer para sempre.
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 2 * 1024 * 1024) fs.renameSync(LOG_FILE, LOG_FILE + '.antigo');
    fs.appendFileSync(LOG_FILE, msg);
  } catch {}
}
process.on('uncaughtException', (err) => logErro('uncaughtException', err));
process.on('unhandledRejection', (err) => logErro('unhandledRejection', err));

// Erro que impede o sistema de funcionar: mostra na tela em vez de abrir uma
// janela em branco, e encerra.
function erroFatal(titulo, err) {
  logErro(titulo, err);
  try {
    dialog.showErrorBox('TS Concept PDV — ' + titulo,
      `${(err && err.message) || err}\n\nDetalhes gravados em:\n${LOG_FILE}`);
  } catch {}
  app.quit();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    title: 'TS Concept PDV',
    // Ícone da janela (taskbar e título). PNG 1024×1024 — Electron faz
    // downscale automático pros tamanhos do Windows. Funciona em dev e no
    // app empacotado porque `build/icon.png` está incluído no `files` do
    // electron-builder. Mesmo PNG é usado como `win.icon` no package.json,
    // que electron-builder converte em ICO multi-resolução pro instalador.
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Em dev (vite :5173) carregamos do HMR. Em preview (`electron:preview` com
  // env PDV_PREVIEW=1) ou no build empacotado, servimos o dist/ pelo próprio
  // Express :3001.
  const usePreviewBundle = app.isPackaged || process.env.PDV_PREVIEW === '1';
  if (usePreviewBundle) {
    mainWindow.loadURL(`http://localhost:${API_PORT}`);
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }
}

function startApiServer() {
  const apiApp = express();
  // Headers de segurança (X-Content-Type-Options, X-Frame-Options, etc.).
  // contentSecurityPolicy é desabilitada porque o app ainda não declara CSP
  // explícita (ver "Recomendações pendentes" → CSP no CLAUDE.md). COEP/CORP
  // ficam off para não bloquear assets locais e a janela de impressão.
  apiApp.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false
  }));
  // CORS restrito a origens conhecidas: Vite dev (5173) e Express preview/build (3001).
  apiApp.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:3001']
  }));
  // Default body limit é conservador (1MB cobre qualquer payload da app, exceto
  // restore de backup). /api/backup/restore é pulado aqui e processado pelo seu
  // próprio body parser local com limit maior — ver routes/backup.js.
  const jsonSmall = express.json({ limit: '1mb' });
  apiApp.use((req, res, next) => {
    if (req.path === '/api/backup/restore') return next();
    return jsonSmall(req, res, next);
  });

  // Initialize database
  const db = require('./api/db');

  // Auth middleware (Fase 2A) — exige token de sessão em todas as rotas /api,
  // exceto exempt list (login/logout).
  const { makeAuthMiddleware } = require('./api/auth-middleware');
  const { requireAuth } = makeAuthMiddleware(db);

  // Rotas que NÃO exigem token: login (emite token), logout (idempotente),
  // verify-admin (gate de elevação chamado por usuário ainda não logado como
  // admin — não cria sessão, só valida senha).
  //
  // ATENÇÃO: dentro de `app.use('/api', ...)`, o Express remove o prefix do
  // mount point — então `req.path` aqui é "/login" (não "/api/login"). A
  // exempt list precisa usar os paths internos, sem o "/api". Bug real:
  // antes a lista tinha "/api/login" e nada batia → 401 em tudo.
  const AUTH_EXEMPT = new Set([
    '/login',
    '/logout',
    '/auth/verify-admin'
  ]);

  apiApp.use('/api', (req, res, next) => {
    if (AUTH_EXEMPT.has(req.path)) return next();
    return requireAuth(req, res, next);
  });

  // Load routes
  const routesDir = path.join(__dirname, 'api', 'routes');
  const routeFiles = fs.readdirSync(routesDir).filter(f => f.endsWith('.js'));
  for (const file of routeFiles) {
    // Sem try/catch: um arquivo de rota quebrado deixaria telas vazias sem
    // explicação. Melhor falhar na inicialização com mensagem clara.
    const route = require(path.join(routesDir, file));
    apiApp.use('/api', route(db));
    console.log('[route] OK:', file);
  }

  // Rota de API inexistente responde 404 em JSON — sem isto cairia no fallback
  // da SPA (HTML 200) e a tela receberia "sucesso" vazio.
  apiApp.use('/api', (req, res) => {
    res.status(404).json({ error: `Rota não encontrada: ${req.method} /api${req.path}` });
  });

  // Error middleware — normaliza exceções de route handlers em JSON consistente.
  // Só aplica a /api/* (SPA fallback abaixo ignora esse path).
  apiApp.use('/api', (err, req, res, next) => {
    // Zod validation error — não deveria chegar aqui (middleware valida antes),
    // mas cobre casos de parse manual.
    if (err && err.name === 'ZodError') {
      const first = err.issues?.[0];
      const field = first?.path?.join('.') || '';
      return res.status(400).json({
        error: field ? `${field}: ${first.message}` : (first?.message || 'Dados inválidos'),
        issues: err.issues
      });
    }
    // better-sqlite3 errors (constraint, type mismatch, etc.) → 400 pra constraint,
    // 500 pra resto. Código em err.code (ex: SQLITE_CONSTRAINT_FOREIGNKEY).
    // `code` e `detail` só vão na resposta em dev — em prod o detalhe pode vazar
    // estrutura do schema (nome de coluna FK, etc.) e dar info-leak gratuito.
    if (err && typeof err.code === 'string' && err.code.startsWith('SQLITE_')) {
      const constraint = /CONSTRAINT/i.test(err.code);
      console.error('[api] SQLite error:', err.code, err.message);
      const isDev = process.env.NODE_ENV === 'development';
      return res.status(constraint ? 400 : 500).json({
        error: constraint ? 'Violação de integridade do banco.' : 'Erro interno do banco.',
        ...(isDev ? { code: err.code, detail: err.message } : {})
      });
    }
    // Fallback: 500 com mensagem do erro
    if (!Number.isInteger(err?.status) || err.status >= 500) logErro(`API ${req.method} ${req.path}`, err);
    const status = Number.isInteger(err?.status) ? err.status : 500;
    const isDev = process.env.NODE_ENV === 'development';
    res.status(status).json({
      error: err?.message || 'Erro interno do servidor.',
      ...(isDev ? { stack: err?.stack } : {})
    });
  });

  // Serve static frontend files if they exist
  const distPath = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(path.join(distPath, 'index.html'))) {
    apiApp.use(express.static(distPath));
    // SPA fallback
    apiApp.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Bind explícito em 127.0.0.1: o Electron + preload acessam via localhost
  // (que resolve para 127.0.0.1 no Windows). Sem o bind explícito o Node
  // escuta em 0.0.0.0 e expõe a API a qualquer máquina na mesma LAN — vetor
  // crítico já que as rotas não exigem autenticação além do /api/login.
  apiServer = apiApp.listen(API_PORT, '127.0.0.1', () => {
    console.log(`API server running on http://127.0.0.1:${API_PORT}`);
  });

  apiServer.on('error', (err) => {
    erroFatal('Não foi possível iniciar o servidor interno',
      err.code === 'EADDRINUSE'
        ? new Error(`A porta ${API_PORT} já está em uso. Feche outra cópia do sistema que esteja aberta e tente de novo.`)
        : err);
  });
}


function scheduleAutoBackup() {
  const DATA_DIR = path.join(process.env.APPDATA || process.env.HOME, 'pdv-loja-roupas');
  const BACKUP_DIR = path.join(DATA_DIR, 'backups-auto');
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const db = require('./api/db');

  const setConfig = (chave, valor) => {
    const atual = db.findOne('configuracoes', { chave });
    if (atual) db.update('configuracoes', atual.id, { valor: String(valor) });
    else db.insert('configuracoes', { chave, valor: String(valor) });
  };

  // Retenção: o backup mais recente de cada um dos últimos 14 dias com backup,
  // mais os 3 últimos. Antes eram "os últimos 7" — abrir o sistema 7 vezes no
  // mesmo dia apagava todos os dias anteriores. `nomes` têm a data logo após
  // o prefixo (…-AAAA-MM-DDTHH-MM-SS).
  const escolherParaApagar = (nomes, prefixo) => {
    const ordenados = [...nomes].sort();
    const manter = new Set(ordenados.slice(-3));
    const ultimoDoDia = new Map();
    for (const n of ordenados) ultimoDoDia.set(n.slice(prefixo.length, prefixo.length + 10), n);
    [...ultimoDoDia.values()].slice(-14).forEach(n => manter.add(n));
    return ordenados.filter(n => !manter.has(n));
  };

  const doBackup = async () => {
    const avisos = [];
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const dest = path.join(BACKUP_DIR, `backup-auto-${stamp}`);
      fs.mkdirSync(dest, { recursive: true });

      // Primary: online SQLite backup (safe even while the DB is in use).
      await db.backupTo(path.join(dest, 'pdv.sqlite'));

      // Secondary: JSON snapshot of every table, for debug and manual inspection.
      // Sem `sessoes` (tokens de login não têm por que ir para o backup).
      const snapshot = {};
      for (const table of Object.keys(db._data)) {
        if (table === 'sessoes') continue;
        snapshot[table] = db._data[table];
      }
      fs.writeFileSync(path.join(dest, 'snapshot.json'), JSON.stringify(snapshot, null, 2));

      // Só mexe nas pastas backup-auto-* (a pasta também guarda cópias
      // pre-migration e antes-de-restaurar, que têm retenção própria).
      const existing = fs.readdirSync(BACKUP_DIR).filter(d => d.startsWith('backup-auto-'));
      escolherParaApagar(existing, 'backup-auto-').forEach(d => {
        try { fs.rmSync(path.join(BACKUP_DIR, d), { recursive: true, force: true }); } catch {}
      });

      // Cópia automática pra pasta do Google Drive, se configurada na tela de
      // Backup (chave backup_pasta_drive). Grava o mesmo JSON com integrity do
      // export manual — restaurável pela UI. O Google Drive Desktop sincroniza
      // o arquivo pra nuvem sozinho. Falha aqui não afeta o backup local, mas
      // vira aviso no Dashboard: sem ela não existe cópia fora deste computador.
      const cfg = db.findOne('configuracoes', { chave: 'backup_pasta_drive' });
      const driveDir = cfg && cfg.valor;
      if (driveDir) {
        try {
          if (!fs.existsSync(driveDir) || !fs.statSync(driveDir).isDirectory()) {
            throw new Error(`pasta não encontrada: ${driveDir}`);
          }
          const payload = buildBackupPayload(db);
          fs.writeFileSync(path.join(driveDir, `pdv-backup-auto-${stamp}.json`), JSON.stringify(payload, null, 2), 'utf8');
          // Prefixo próprio — não toca nos backups manuais
          // "pdv-backup-AAAA-MM-DD_HH-MM.json".
          const autos = fs.readdirSync(driveDir).filter(f => f.startsWith('pdv-backup-auto-') && f.endsWith('.json'));
          escolherParaApagar(autos, 'pdv-backup-auto-').forEach(f => {
            try { fs.rmSync(path.join(driveDir, f), { force: true }); } catch {}
          });
          setConfig('backup_drive_ultimo_ok', new Date().toISOString());
        } catch (e) {
          logErro('Backup automático no Drive', e);
          avisos.push(`Cópia para a pasta do Drive falhou (${e.message})`);
        }
      }
      setConfig('backup_ultimo_ok', new Date().toISOString());
      setConfig('backup_ultimo_erro', avisos.join(' | '));
    } catch (e) {
      logErro('Backup automático', e);
      try { setConfig('backup_ultimo_erro', `Backup automático falhou: ${e.message}`); } catch {}
    }
  };

  doBackup(); // backup ao iniciar
  setInterval(doBackup, 24 * 60 * 60 * 1000); // a cada 24h
}

// Prevent multiple Electron instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  console.log('[Electron] Outra instância já está rodando. Encerrando.');
  app.quit();
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  if (!gotTheLock) return;
  // Remove menu nativo (File/Edit/View/Window/Help) — PDV não usa o template
  // padrão do Electron e isso poluía a barra superior com atalhos do dev
  // (Reload/DevTools). Mantém barra de título nativa do Windows com nome do
  // app e botões minimizar/maximizar/fechar.
  Menu.setApplicationMenu(null);
  try {
    startApiServer();
  } catch (e) {
    // Banco corrompido, migration com erro, módulo nativo incompatível...
    erroFatal('Falha ao iniciar o sistema', e);
    return;
  }
  try {
    scheduleAutoBackup();
  } catch (e) {
    logErro('scheduleAutoBackup', e);
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (apiServer) apiServer.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('get-printers', async (event) => {
  if (!isFrameTrusted(event.senderFrame)) return [];
  try {
    return await mainWindow.webContents.getPrintersAsync();
  } catch {
    return [];
  }
});

// Abre o seletor nativo de pasta. Usado pelo backup para Google Drive: o admin
// aponta para uma pasta sincronizada pelo Google Drive Desktop (ex:
// "G:\Meu Drive\Backups PDV") e o app grava o JSON ali — o Drive sincroniza
// pra nuvem sozinho. Retorna { canceled, path }.
ipcMain.handle('dialog:pick-folder', async (event) => {
  if (!isFrameTrusted(event.senderFrame)) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Escolha a pasta de backup (ex: pasta do Google Drive)',
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || !result.filePaths.length) return { canceled: true };
  return { canceled: false, path: result.filePaths[0] };
});

// Grava o conteúdo do backup (string JSON) num arquivo dentro da pasta
// escolhida. Valida que a pasta é um caminho absoluto existente e que o nome
// do arquivo não escapa do diretório (sem separadores nem "..") — defesa contra
// path traversal vindo do renderer.
ipcMain.handle('backup:save-to-folder', async (event, folderPath, filename, content) => {
  if (!isFrameTrusted(event.senderFrame)) return { success: false, error: 'frame não autorizado' };
  try {
    if (!folderPath || !path.isAbsolute(folderPath)) {
      return { success: false, error: 'Pasta inválida.' };
    }
    if (!fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
      return { success: false, error: 'Pasta não encontrada. Escolha a pasta novamente.' };
    }
    const safeName = String(filename || '').trim();
    if (!safeName || safeName !== path.basename(safeName) || safeName.includes('..')) {
      return { success: false, error: 'Nome de arquivo inválido.' };
    }
    // Este canal só existe para salvar backups: nada de .bat/.exe em pasta arbitrária.
    if (!/\.json$/i.test(safeName)) {
      return { success: false, error: 'O backup deve ser um arquivo .json.' };
    }
    if (typeof content !== 'string') {
      return { success: false, error: 'Conteúdo do backup inválido.' };
    }
    const dest = path.join(folderPath, safeName);
    fs.writeFileSync(dest, content, 'utf8');
    return { success: true, path: dest };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Opções compartilhadas pelo cupom (HTML) e pelo DANFCE (PDF). Mantém os dois
// fluxos com mesma área e parâmetros de impressão. `margins: none` força zero
// borda — térmica imprime edge-to-edge, e o default do Electron de 1cm sobra
// como espaço em branco em cima/baixo do conteúdo.
const THERMAL_PRINT_OPTIONS = {
  silent: true,
  printBackground: true,
  color: false,
  margins: { marginType: 'none' }
};

// Abre o DANFCE (PDF) em uma BrowserWindow dedicada para visualização e
// impressão manual (Ctrl+P). Usado como fallback quando a impressão silent
// falha ou quando o usuário clica "Ver DANFCE" para reimprimir.
//
// Trust boundary: só aceita URL da allowlist (Focus NFe + portais SEFAZ). Sem
// isso, atacante com XSS no renderer poderia carregar file:// (exfiltração)
// ou HTTP arbitrário (phishing dentro do contexto do app).
ipcMain.handle('open-danfce', async (event, url) => {
  if (!isFrameTrusted(event.senderFrame)) {
    return { success: false, error: 'frame não autorizado' };
  }
  if (!url) return { success: false, error: 'URL vazia' };
  if (!isAllowedDanfceUrl(url)) {
    console.warn('[ipc] open-danfce: URL bloqueada', url);
    return { success: false, error: 'URL não permitida' };
  }
  const win = new BrowserWindow({
    width: 480,
    height: 720,
    title: 'DANFCE - NFC-e',
    webPreferences: { plugins: true, contextIsolation: true, nodeIntegration: false }
  });
  win.setMenuBarVisibility(false);
  win.loadURL(url);
  return { success: true };
});

// Imprime o DANFCE silenciosamente na impressora padrão configurada. PDFium
// (habilitado via plugins:true) renderiza o PDF dentro da BrowserWindow; o
// delay após did-finish-load dá tempo da renderização concluir antes do
// print() — sem ele, parte do conteúdo pode sair em branco.
ipcMain.handle('print-danfce', async (event, url, printerName) => {
  if (!isFrameTrusted(event.senderFrame)) {
    return { success: false, reason: 'frame não autorizado' };
  }
  if (!url) return { success: false, reason: 'URL vazia' };
  if (!isAllowedDanfceUrl(url)) {
    console.warn('[ipc] print-danfce: URL bloqueada', url);
    return { success: false, reason: 'URL não permitida' };
  }
  return new Promise((resolve) => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { plugins: true, contextIsolation: true, nodeIntegration: false }
    });
    let resolved = false;
    const finish = (result) => {
      if (resolved) return;
      resolved = true;
      try { win.close(); } catch {}
      resolve(result);
    };
    // Timeout defensivo: se PDFium travar carregando, não bloqueia o app.
    const timeout = setTimeout(() => finish({ success: false, reason: 'timeout' }), 15000);
    win.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        win.webContents.print(
          {
            ...THERMAL_PRINT_OPTIONS,
            deviceName: printerName || '',
            // Força canvas 80mm × 297mm (em microns: 1mm = 1000μ). Sem isso,
            // PDFium renderiza no tamanho do PDF (frequentemente A4) e o
            // driver da térmica corta o que sai dos 80mm físicos.
            pageSize: { width: 80000, height: 297000 },
            // Térmica de 80mm tem área imprimível de ~72-76mm (driver reserva
            // margem hardware nas bordas). 0.9 dá ~10% de folga, evitando
            // corte da coluna de valores no lado direito do DANFCE.
            scaleFactor: 0.9
          },
          (success, reason) => {
            clearTimeout(timeout);
            finish({ success, reason });
          }
        );
      }, 800);
    });
    win.webContents.once('did-fail-load', (_e, _code, desc) => {
      clearTimeout(timeout);
      finish({ success: false, reason: desc || 'did-fail-load' });
    });
    win.loadURL(url);
  });
});

ipcMain.handle('print-receipt', async (event, html, printerName) => {
  if (!isFrameTrusted(event.senderFrame)) {
    return { success: false, reason: 'frame não autorizado' };
  }
  if (typeof html !== 'string' || !html) {
    return { success: false, reason: 'HTML vazio' };
  }
  return new Promise((resolve) => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    win.webContents.once('did-finish-load', () => {
      win.webContents.print(
        { ...THERMAL_PRINT_OPTIONS, deviceName: printerName || '' },
        (success, reason) => {
          win.close();
          resolve({ success, reason });
        }
      );
    });
  });
});

// Impressão silenciosa para etiquetas. Recebe pageSize em microns (1mm = 1000μ).
// Sem pageSize explícito, o driver da impressora térmica de etiqueta (ex: WKDY-80D)
// usa paper size default (frequentemente 80×297mm ou A4) e gera espaço em branco
// gigante entre cada etiqueta — bug que motivou esse handler separado.
ipcMain.handle('print-etiquetas', async (event, html, printerName, pageSize) => {
  if (!isFrameTrusted(event.senderFrame)) {
    return { success: false, reason: 'frame não autorizado' };
  }
  if (typeof html !== 'string' || !html) {
    return { success: false, reason: 'HTML vazio' };
  }
  const sizeOk = pageSize
    && Number.isFinite(pageSize.width) && Number.isFinite(pageSize.height)
    && pageSize.width > 0 && pageSize.height > 0;
  return new Promise((resolve) => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    win.webContents.once('did-finish-load', () => {
      const opts = {
        ...THERMAL_PRINT_OPTIONS,
        deviceName: printerName || ''
      };
      if (sizeOk) opts.pageSize = { width: pageSize.width, height: pageSize.height };
      win.webContents.print(opts, (success, reason) => {
        try { win.close(); } catch {}
        resolve({ success, reason });
      });
    });
  });
});
