/* Specimen — involucro per PC (Electron).
   Carica l'interfaccia comune da www/ e inoltra le chiamate di rete
   ai soli due servizi previsti. */
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const ALLOWED_HOSTS = new Set(['my-api.plantnet.org', 'generativelanguage.googleapis.com']);
const EXTERNAL_HOSTS = new Set(['my.plantnet.org', 'aistudio.google.com', 'www.openstreetmap.org', 'www.gbif.org', 'powo.science.kew.org']);
const isExternal = (host) => EXTERNAL_HOSTS.has(host) || /^[a-z]{2,3}\.wikipedia\.org$/.test(host);

const WINDOW_BACKGROUND = '#f4f0e4';

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 840,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: WINDOW_BACKGROUND,
    title: 'Specimen',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'www', 'index.html'));

  /* I collegamenti esterni si aprono nel browser di sistema, e solo quelli previsti. */
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' && isExternal(u.hostname)) shell.openExternal(u.href);
    } catch (e) {
      /* indirizzo non valido: ignorato */
    }
    return { action: 'deny' };
  });

  /* La finestra non lascia mai l'interfaccia locale. */
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
}

ipcMain.handle('net:request', async (_event, req) => {
  let url;
  try {
    url = new URL(String(req && req.url));
  } catch (e) {
    return { networkError: true };
  }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) return { networkError: true };

  const method = req.method === 'POST' ? 'POST' : 'GET';
  const headers = {};
  for (const [k, v] of Object.entries(req.headers || {})) headers[String(k)] = String(v);

  const init = { method, headers };
  if (method === 'POST') {
    if (Array.isArray(req.multipart)) {
      const form = new FormData();
      for (const part of req.multipart) {
        if (part.data) form.append(String(part.name), new Blob([part.data], { type: part.type || 'image/jpeg' }), String(part.filename || 'photo.jpg'));
        else form.append(String(part.name), String(part.value));
      }
      init.body = form;
    } else if (req.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(req.json);
    }
  }

  try {
    const res = await fetch(url, init);
    return { status: res.status, ok: res.ok, text: await res.text() };
  } catch (e) {
    const cause = e && e.cause && (e.cause.code || e.cause.message);
    return { networkError: true, message: String(cause || (e && e.message) || '').slice(0, 120) };
  }
});

/* Esportazione PDF: la pagina corrente, con formato e margini presi dal suo CSS (@page). */
ipcMain.handle('pdf:save', async (event, req) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return { saved: false, error: 'window' };
  const name = String((req && req.name) || 'Specimen.pdf').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120);
  try {
    /* Lo sfondo della finestra riempie anche i margini del foglio: durante la stampa deve essere bianco. */
    let data;
    win.setBackgroundColor('#ffffff');
    try {
      data = await event.sender.printToPDF({ printBackground: true, preferCSSPageSize: true });
    } finally {
      if (!win.isDestroyed()) win.setBackgroundColor(WINDOW_BACKGROUND);
    }
    const target = pdfTarget
      ? { canceled: false, filePath: pdfTarget }
      : await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (target.canceled || !target.filePath) return { saved: false };
    await fs.promises.writeFile(target.filePath, data);
    return { saved: true };
  } catch (e) {
    return { saved: false, error: String((e && e.message) || e).slice(0, 120) };
  }
});

/* ---------- Sincronizzazione via Wi-Fi ----------
   Servizio sulla rete locale, attivo solo quando l'utente lo avvia e per dieci minuti al massimo.
   Ogni richiesta deve portare il codice a sei cifre mostrato sullo schermo; cinque codici sbagliati
   lo spengono. Le richieste valide vengono inoltrate all'interfaccia, che possiede l'archivio. */
const SYNC_PORT = 47800;
const SYNC_MAX_BODY = 400 * 1024 * 1024;
let sync = null;

function lanAddresses() {
  const list = [];
  for (const items of Object.values(os.networkInterfaces())) {
    for (const item of items || []) {
      if (item.family === 'IPv4' && !item.internal) list.push(item.address);
    }
  }
  return list;
}

function stopSync(reason) {
  if (!sync) return;
  clearTimeout(sync.timer);
  if (typeof reason === 'string' && !sync.win.isDestroyed()) sync.win.webContents.send('sync:stopped', reason);
  for (const p of sync.pending.values()) p({ ok: false, error: 'stopped' });
  try {
    sync.server.close();
  } catch (e) {
    /* già chiuso */
  }
  sync = null;
}

function sameCode(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function syncHandler(req, res) {
  const send = (status, data) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Specimen-Code',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    });
    res.end(JSON.stringify(data));
  };
  if (!sync) return send(503, { error: 'stopped' });
  if (req.method === 'OPTIONS') return send(204, {});
  const match = /^\/sync\/(hello|manifest|push)$/.exec(req.url || '');
  if (req.method !== 'POST' || !match) return send(404, { error: 'not found' });

  if (!sameCode(req.headers['x-specimen-code'], sync.code)) {
    sync.fails += 1;
    send(403, { error: 'code' });
    if (sync.fails >= 5) stopSync('locked');
    return;
  }

  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > SYNC_MAX_BODY) {
      send(413, { error: 'too large' });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', async () => {
    if (!sync || res.writableEnded) return;
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    } catch (e) {
      return send(400, { error: 'json' });
    }
    if (match[1] === 'hello') return send(200, { app: 'specimen', version: app.getVersion() });

    const id = crypto.randomUUID();
    const current = sync;
    const answer = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        current.pending.delete(id);
        resolve({ ok: false, error: 'timeout' });
      }, 240000);
      current.pending.set(id, (result) => {
        clearTimeout(timer);
        current.pending.delete(id);
        resolve(result);
      });
      if (current.win.isDestroyed()) resolve({ ok: false, error: 'window' });
      else current.win.webContents.send('sync:request', { id, action: match[1], body });
    });
    if (answer && answer.ok) send(200, answer.data);
    else send(500, { error: (answer && answer.error) || 'error' });
  });
}

ipcMain.handle('sync:start', async (event) => {
  stopSync();
  await new Promise((r) => setTimeout(r, 50));
  const win = BrowserWindow.fromWebContents(event.sender);
  const server = http.createServer(syncHandler);
  const listen = (port) =>
    new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '0.0.0.0', () => {
        server.removeListener('error', reject);
        resolve(server.address().port);
      });
    });
  let port;
  try {
    port = await listen(SYNC_PORT);
  } catch (e) {
    return { error: e && e.code === 'EADDRINUSE' ? 'busy' : 'listen' };
  }
  sync = {
    server,
    win,
    code: String(crypto.randomInt(0, 1000000)).padStart(6, '0'),
    fails: 0,
    pending: new Map(),
    timer: setTimeout(() => stopSync('expired'), 10 * 60 * 1000),
  };
  return { port, code: sync.code, addresses: lanAddresses(), minutes: 10 };
});

ipcMain.handle('sync:stop', () => {
  stopSync();
  return { stopped: true };
});

ipcMain.on('sync:reply', (_event, msg) => {
  const resolve = sync && msg && sync.pending.get(msg.id);
  if (resolve) resolve(msg.result);
});

app.on('before-quit', () => stopSync());

/* Solo per le prove automatiche: percorso fisso al posto della finestra di salvataggio. */
const pdfTarget = process.env.SPECIMEN_PDF_TARGET || '';

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
