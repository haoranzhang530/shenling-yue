'use strict';
/* Shenling Yue · Electron 桌面端主进程
 * - 优先启动随包 server.py（本机装有 Python 3 时）：完整双端互联 / API 平台 / 大模型网关
 * - 没有 Python 时退回内置 Node 静态服务器：页面可完整离线打开，可在「实用中心 → 在线服务」连接远程 server.py
 * - 应用窗口加载 http://127.0.0.1:<port>/index.html；外链用系统浏览器打开
 */
const { app, BrowserWindow, shell, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const { spawn } = require('child_process');

const APP_ROOT = __dirname;
const PREFERRED_PORT = 8080;
let mainWindow = null;
let child = null;
let localServer = null;
let activePort = 0;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json'
};
const ALLOW_FILES = new Set(['index.html', 'platform.html', 'xingyan.html', 'version.json', 'manifest.webmanifest', 'sw.js', 'README.md']);

function ping(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/ping', timeout: 900 }, (res) => {
      let b = '';
      res.on('data', (c) => { b += c; });
      res.on('end', () => {
        try { const j = JSON.parse(b); resolve(res.statusCode === 200 && j && j.ok === true && j.name === 'shenling-yue-sync'); }
        catch (e) { resolve(false); }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function portBusy(port) {
  return new Promise((resolve) => {
    const s = net.createConnection({ host: '127.0.0.1', port });
    let done = false;
    const fin = (v) => { if (!done) { done = true; try { s.destroy(); } catch (e) {} resolve(v); } };
    s.setTimeout(400, () => fin(false));
    s.on('connect', () => fin(true));
    s.on('error', () => fin(false));
  });
}

function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', () => resolve(0));
  });
}

function pythonCandidates() {
  if (process.platform === 'win32') return ['py', 'python', 'python3'];
  return ['python3', 'python'];
}

function startPythonServer(port, dataDir) {
  return new Promise((resolve) => {
    const script = path.join(APP_ROOT, 'server.py');
    if (!fs.existsSync(script)) return resolve(false);
    const env = Object.assign({}, process.env, {
      SY_SYNC_DIR: path.join(dataDir, 'data', 'sync'),
      SY_BILLING_DIR: path.join(dataDir, 'data', 'billing'),
      SY_API_KEY_DIR: path.join(dataDir, 'data', 'api_keys'),
      PYTHONUNBUFFERED: '1'
    });
    // 可选 env 文件（不打进安装包，用户自行放置）
    try {
      const envPath = path.join(APP_ROOT, 'deploy', 'llm.env');
      if (fs.existsSync(envPath)) {
        for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
          const line = raw.trim();
          if (!line || line.startsWith('#') || line.indexOf('=') < 0) continue;
          const i = line.indexOf('=');
          const k = line.slice(0, i).trim().replace(/^export\s+/, '');
          let v = line.slice(i + 1).trim();
          if (v.length >= 2 && v[0] === v[v.length - 1] && (v[0] === '"' || v[0] === "'")) v = v.slice(1, -1);
          if (k && env[k] === undefined) env[k] = v;
        }
      }
    } catch (e) { /* ignore */ }
    for (const py of pythonCandidates()) {
      try {
        const p = spawn(py, [script, String(port), '--host', '127.0.0.1'], { cwd: APP_ROOT, env, stdio: 'ignore', windowsHide: true });
        let failed = false;
        p.on('error', () => { failed = true; });
        p.on('exit', () => { if (child === p) child = null; });
        // 给 Python 最多 8 秒启动
        const t0 = Date.now();
        const timer = setInterval(async () => {
          if (failed) { clearInterval(timer); resolve(false); return; }
          if (await ping(port)) { clearInterval(timer); child = p; resolve(true); return; }
          if (Date.now() - t0 > 8000) { clearInterval(timer); try { p.kill(); } catch (e) {} resolve(false); }
        }, 250);
        return;
      } catch (e) { /* try next */ }
    }
    resolve(false);
  });
}

function startStaticServer(port) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p;
      try { p = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { res.writeHead(400); return res.end('bad request'); }
      if (p === '/' || p === '/app.html') p = '/index.html';
      if (p.indexOf('..') >= 0 || p.indexOf('\0') >= 0) { res.writeHead(403); return res.end('forbidden'); }
      const rel = p.replace(/^\/+/, '');
      let ok = ALLOW_FILES.has(rel) || rel.startsWith('css/') || rel.startsWith('js/') || rel === 'css' || rel === 'js';
      if (!ok || rel.split('/').some((seg) => seg.startsWith('.'))) { res.writeHead(404); return res.end('not found'); }
      const fp = path.join(APP_ROOT, rel);
      if (!fp.startsWith(APP_ROOT) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); return res.end('not found'); }
      const type = MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.on('error', () => resolve(false));
    srv.listen(port, '127.0.0.1', () => { localServer = srv; resolve(true); });
  });
}

async function ensureServer() {
  const dataDir = app.getPath('userData');
  let port = PREFERRED_PORT;
  if (await ping(port)) return { port, mode: 'reuse' };
  if (await portBusy(port)) { port = await freePort(); }
  if (await startPythonServer(port, dataDir)) return { port, mode: 'python' };
  if (await startStaticServer(port)) return { port, mode: 'static' };
  // 静态端口也可能被占用：换空闲端口再试
  const p2 = await freePort();
  if (await startStaticServer(p2)) return { port: p2, mode: 'static' };
  return { port: 0, mode: 'failed' };
}

function stopServers() {
  if (child) { try { child.kill(); } catch (e) {} child = null; }
  if (localServer) { try { localServer.close(); } catch (e) {} localServer = null; }
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1360, height: 900, minWidth: 960, minHeight: 640,
    title: 'Shenling Yue',
    backgroundColor: '#080b14',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.loadURL(url);
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target) && !target.startsWith(url.replace(/index\.html.*$/, ''))) shell.openExternal(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, target) => {
    const base = url.replace(/index\.html.*$/, '');
    if (!target.startsWith(base)) { e.preventDefault(); if (/^https?:\/\//i.test(target)) shell.openExternal(target); }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  const info = await ensureServer();
  if (!info.port) {
    dialog.showErrorBox('Shenling Yue 启动失败', '无法启动本地服务（Python server.py 与内置静态服务器都未就绪）。');
    app.quit();
    return;
  }
  activePort = info.port;
  createWindow('http://127.0.0.1:' + info.port + '/index.html');
  if (info.mode === 'static') {
    // 静态回退模式：无需弹窗打扰，界面右上角/实用中心可连接远程 server.py
    console.log('[ShenlingYue] static fallback mode on port ' + info.port);
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow('http://127.0.0.1:' + activePort + '/index.html'); });
});

app.on('window-all-closed', () => { stopServers(); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { stopServers(); });
process.on('exit', () => { stopServers(); });
