/* =========================================================
   Shenling Yue · 主应用版本自动更新（updater.js）
   - 启动后自动检查版本清单 version.json（APK / file:// 下检查官网远程清单）
   - 比较 versionCode / 语义化版本；发现新版本时显示非侵入式更新条
   - 网页版：清理站点缓存后带 ?v=版本号 刷新到新版本
   - 安卓 APK：调用 AndroidBridge.openExternal 打开新版 APK 下载地址
   - 离线模式 / 无网络时不发请求；检查失败明确提示，不伪造“已是最新”
   - 清单来自网络：严格校验字段与 URL（仅 https / 本机 http / 同源相对路径），
     所有展示文本一律转义，不执行清单中的任何 HTML。
   ========================================================= */
(function () {
  'use strict';
  var SY = window.SY;
  if (!SY) return;
  var U = SY.util, S = SY.store;

  var APP = { version: '1.1.1', build: '2026.12.19', versionCode: 3, name: 'Shenling Yue', model: 'Shenling Yue V1.2.3', modelKind: '超大型多模态智能聊天模型' };
  SY.versionInfo = APP;
  SY.modelInfo = { name: APP.model, kind: APP.modelKind };

  var REMOTE_MANIFEST = 'https://haoranzhang530.github.io/shenling-yue/version.json';
  var CHECK_INTERVAL = 6 * 60 * 60 * 1000;   // 自动检查节流：6 小时
  var DISMISS_KEY = 'update_dismissed';
  var META_KEY = 'update_meta';

  var state = { status: 'idle', remote: null, checkedAt: 0, error: '', checking: null };
  var bannerEl = null;
  var lastManual = false;

  function esc(s) { return U.esc(s == null ? '' : s); }

  function parseVer(v) {
    var m = String(v || '').trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }
  function compareVersions(a, b) {
    var pa = parseVer(a), pb = parseVer(b);
    if (!pa || !pb) return 0;
    for (var i = 0; i < 3; i++) {
      if (pa[i] > pb[i]) return 1;
      if (pa[i] < pb[i]) return -1;
    }
    return 0;
  }
  function isNewer(remote) {
    if (!remote || !parseVer(remote.version)) return false;
    if (remote.versionCode != null && APP.versionCode != null) {
      if (Number(remote.versionCode) > Number(APP.versionCode)) return true;
      if (Number(remote.versionCode) < Number(APP.versionCode)) return false;
    }
    return compareVersions(remote.version, APP.version) > 0;
  }

  function manifestUrl() {
    if (location.protocol === 'file:') return REMOTE_MANIFEST;
    try { return new URL('version.json', location.href).href; } catch (e) { return 'version.json'; }
  }

  // 只允许：清单所在站点的 https 子路径、官方 GitHub Pages 站点子路径，或本机 http 同源
  function safeUrl(raw, base) {
    if (!raw || typeof raw !== 'string') return '';
    try {
      var baseUrl = new URL(base || manifestUrl());
      var u = new URL(raw, baseUrl);
      var baseDir = baseUrl.pathname.replace(/[^/]*$/, '') || '/';
      var sameOrigin = u.origin === baseUrl.origin;
      var official = u.protocol === 'https:' && u.hostname === 'haoranzhang530.github.io';
      var localHttp = u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
      if (official) {
        // 官方站点：路径必须留在 /shenling-yue/ 部署目录内（如果清单本身就在该目录）
        if (baseUrl.hostname === 'haoranzhang530.github.io' && u.pathname.indexOf(baseDir) !== 0) return '';
        return u.href;
      }
      if (u.protocol === 'https:' && sameOrigin) return u.href;
      if (localHttp && (sameOrigin || baseUrl.protocol === 'https:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(baseUrl.hostname))) {
        return u.href;
      }
      return '';
    } catch (e) { return ''; }
  }

  function normalizeManifest(j, baseUrl) {
    if (!j || typeof j !== 'object') return null;
    var version = String(j.version || '').trim();
    if (!parseVer(version)) return null;
    if (j.name && String(j.name).slice(0, 40) !== 'Shenling Yue') return null;
    var apk = (j.apk && typeof j.apk === 'object') ? j.apk : {};
    var web = (j.web && typeof j.web === 'object') ? j.web : {};
    var size = Number(apk.size);
    var sha = typeof apk.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(apk.sha256) ? apk.sha256 : '';
    var notes = Array.isArray(j.notes) ? j.notes.filter(function (n) { return typeof n === 'string' && n.trim(); }).slice(0, 12).map(function (n) { return n.slice(0, 180); }) : [];
    return {
      name: 'Shenling Yue',
      version: version,
      build: String(j.build || '').slice(0, 40),
      versionCode: Number.isFinite(Number(j.versionCode)) ? Number(j.versionCode) : null,
      releasedAt: String(j.releasedAt || '').slice(0, 20),
      notes: notes,
      apk: {
        url: safeUrl(apk.url, baseUrl),
        name: String(apk.name || '').replace(/[^\w.\-]/g, '').slice(0, 80),
        size: Number.isFinite(size) && size > 0 ? Math.round(size) : 0,
        sha256: sha
      },
      web: { url: safeUrl(web.url, baseUrl) },
      raw: null
    };
  }

  function statusText() {
    if (state.status === 'checking') return '正在检查更新…';
    if (state.status === 'available' && state.remote) {
      return '发现新版本 v' + state.remote.version + (state.remote.build ? '（Build ' + state.remote.build + '）' : '') + ' · 当前 v' + APP.version;
    }
    if (state.status === 'latest') return '已是最新版本 v' + APP.version + '（Build ' + APP.build + '）';
    if (state.status === 'offline') return '当前离线或未联网，无法检查更新；本地功能可正常使用';
    if (state.status === 'error') return '检查更新失败：' + (state.error || '网络或版本清单暂不可用') + '，请稍后重试';
    return '尚未检查更新';
  }

  function persistMeta() {
    try {
      S.set(META_KEY, { checkedAt: state.checkedAt, status: state.status, version: state.remote ? state.remote.version : '' });
    } catch (e) { }
  }
  function dismissedVersion() {
    try { var d = S.get(DISMISS_KEY, null); return d && d.version ? String(d.version) : ''; } catch (e) { return ''; }
  }
  function dismiss() {
    if (!state.remote) return;
    try { S.set(DISMISS_KEY, { version: state.remote.version, at: Date.now() }); } catch (e) { }
    hideBanner();
  }

  function emitChange() {
    try { SY.emit('update:change', publicState()); } catch (e) { }
    renderBanner();
  }

  function publicState() {
    return {
      status: state.status, remote: state.remote, checkedAt: state.checkedAt, error: state.error,
      available: state.status === 'available', local: APP, text: statusText()
    };
  }

  function check(opts) {
    opts = opts || {};
    lastManual = !!opts.manual;
    if (state.status === 'checking' && state.checking) return state.checking;
    var offline = (SY.mode && SY.mode.isOffline && SY.mode.isOffline()) || (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (offline) {
      state.status = 'offline'; state.checkedAt = Date.now(); state.error = '';
      emitChange();
      return Promise.resolve(publicState());
    }
    state.status = 'checking'; state.error = '';
    emitChange();
    var url = manifestUrl();
    var sep = url.indexOf('?') >= 0 ? '&' : '?';
    var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = setTimeout(function () { try { if (ctrl) ctrl.abort(); } catch (e) { } }, 7000);
    var p = fetch(url + sep + '_=' + Date.now(), {
      method: 'GET', cache: 'no-store', credentials: 'omit',
      headers: { 'Accept': 'application/json' }, signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '?'));
      return res.json();
    }).then(function (j) {
      var m = normalizeManifest(j, url);
      if (!m) throw new Error('版本清单格式无效');
      state.remote = m;
      state.checkedAt = Date.now();
      state.status = isNewer(m) ? 'available' : 'latest';
      state.error = '';
      persistMeta();
      var d = null;
      try { d = S.get(DISMISS_KEY, null); } catch (e) { }
      if (state.status === 'latest' && d && d.version && d.version !== m.version) {
        try { S.set(DISMISS_KEY, null); } catch (e2) { }
      }
      emitChange();
      if (lastManual) {
        if (state.status === 'available') SY.ui.toast('发现新版本 v' + m.version + '，可在更新条或关于应用里更新', 'success', 2600);
        else SY.ui.toast('当前已是最新版本 v' + APP.version + '（Build ' + APP.build + '）', 'success');
      }
      return publicState();
    }).catch(function (err) {
      state.status = 'error';
      state.checkedAt = Date.now();
      state.error = /abort|timeout/i.test(String(err && (err.name || err.message) || '')) ? '请求超时' : '网络或版本清单暂不可用';
      emitChange();
      if (lastManual) SY.ui.toast(statusText(), 'warn', 2800);
      return publicState();
    }).then(function (r) { clearTimeout(timer); state.checking = null; return r; });
    state.checking = p;
    return p;
  }

  function autoCheck() {
    // 本次会话已检查过且仍在节流窗口内 → 不重复请求
    if (state.status === 'latest' && state.checkedAt && Date.now() - state.checkedAt < CHECK_INTERVAL) return Promise.resolve(publicState());
    if (state.status === 'available' && state.remote) return Promise.resolve(publicState());
    // 纯 file:// 且不在安卓 APK 外壳里（例如离线打开本地文件）时不发起远程检查
    if (location.protocol === 'file:' && !(window.AndroidBridge && typeof window.AndroidBridge.isAndroidApp === 'function' && window.AndroidBridge.isAndroidApp())) {
      return Promise.resolve(publicState());
    }
    return check({ manual: false });
  }

  function applyUpdate() {
    var r = state.remote;
    if (!r || state.status !== 'available') return false;
    var bridge = window.AndroidBridge;
    // 安卓 APK：交给原生打开外部浏览器下载新版 APK（应用内不静默安装）
    if (bridge && typeof bridge.isAndroidApp === 'function' && r.apk.url) {
      try {
        if (typeof bridge.openExternal === 'function') bridge.openExternal(r.apk.url);
        else window.location.href = r.apk.url;
        SY.ui.toast('已打开新版 APK 下载页，下载安装后即可完成更新', 'success', 2800);
        return true;
      } catch (e) { }
    }
    if (location.protocol === 'file:') {
      if (r.apk.url) {
        try { window.open(r.apk.url, '_blank', 'noopener'); } catch (e) { location.href = r.apk.url; }
        SY.ui.toast('已打开新版 APK 下载页', 'success');
        return true;
      }
      return false;
    }
    // 网页版：清理本站缓存后带版本参数刷新，保留当前 hash 路由
    var target = location.pathname + '?v=' + encodeURIComponent(r.version) + (location.hash || '');
    var go = function () { try { location.replace(target); } catch (e) { location.href = target; } };
    try {
      if (window.caches && typeof window.caches.keys === 'function') {
        window.caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return window.caches.delete(k); }));
        }).then(go, go);
        setTimeout(go, 900);
        return true;
      }
    } catch (e) { }
    go();
    return true;
  }

  function applyError() {
    if (state.status !== 'available') { SY.ui.toast('当前没有可用更新', 'info'); return; }
    var r = state.remote;
    if (r && r.apk.url) {
      try { window.open(r.apk.url, '_blank', 'noopener'); } catch (e) { location.href = r.apk.url; }
    } else {
      SY.ui.toast('版本清单未提供下载地址，请前往官网查看', 'warn', 2600);
    }
  }

  /* ---------------- 全局更新条 ---------------- */
  function hideBanner() {
    if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
    bannerEl = null;
  }
  function renderBanner() {
    var show = state.status === 'available' && state.remote && dismissedVersion() !== state.remote.version;
    if (!show) { hideBanner(); return; }
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.id = 'sy-update-banner';
      bannerEl.className = 'up-bar';
      bannerEl.setAttribute('role', 'status');
      bannerEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(bannerEl);
    }
    var r = state.remote;
    bannerEl.innerHTML =
      '<span class="up-dot" aria-hidden="true">↑</span>' +
      '<div class="up-txt"><b>发现新版本 v' + esc(r.version) + '</b>' +
      '<span>当前 v' + esc(APP.version) + ' · ' + (r.apk.size ? (Math.round(r.apk.size / 1024) + ' KB') : '立即更新') + '</span></div>' +
      '<button type="button" class="btn btn-primary btn-sm" id="up-apply">立即更新</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="up-later" aria-label="稍后提醒">稍后</button>';
    var apply = bannerEl.querySelector('#up-apply');
    var later = bannerEl.querySelector('#up-later');
    if (apply) apply.addEventListener('click', function () { applyUpdate(); });
    if (later) later.addEventListener('click', function () { dismiss(); });
  }

  // 设置中心「关于应用」里的检查状态与更新按钮
  function bindAbout(root) {
    var statusEl = root.querySelector('#about-update-status');
    var checkBtn = root.querySelector('#about-check');
    var applyBtn = root.querySelector('#about-update-apply');
    var refresh = function () {
      if (statusEl && document.body.contains(statusEl)) {
        statusEl.textContent = statusText();
        statusEl.className = 'st-hint up-status ' + state.status;
      }
      if (applyBtn && document.body.contains(applyBtn)) {
        applyBtn.hidden = state.status !== 'available';
        if (state.remote) applyBtn.textContent = '立即更新到 v' + state.remote.version;
      }
      if (checkBtn && document.body.contains(checkBtn)) {
        checkBtn.disabled = state.status === 'checking';
        checkBtn.textContent = state.status === 'checking' ? '检查中…' : '检查更新';
      }
    };
    refresh();
    var off = SY.on('update:change', refresh);
    if (checkBtn) checkBtn.addEventListener('click', function () { check({ manual: true }); });
    if (applyBtn) applyBtn.addEventListener('click', function () { applyUpdate(); });
    return function () { if (typeof off === 'function') off(); };
  }

  function initAuto() {
    // 上次会话记录：近期已确认最新则先按“最新”展示，避免重复请求
    try {
      var meta = S.get(META_KEY, null);
      if (meta && meta.status === 'latest' && Date.now() - Number(meta.checkedAt || 0) < CHECK_INTERVAL) {
        state.status = 'latest'; state.checkedAt = Number(meta.checkedAt) || Date.now();
      }
    } catch (e) { }
    // 启动后延迟 1.4 秒自动检查；离线模式 / 无网络时静默跳过
    setTimeout(function () { try { autoCheck(); } catch (e) { } }, 1400);
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('online', function () {
        if (state.status === 'offline' || state.status === 'error') check({ manual: false });
      });
    }
  }

  SY.updater = {
    APP: APP,
    manifestUrl: manifestUrl,
    compareVersions: compareVersions,
    isNewer: isNewer,
    normalizeManifest: normalizeManifest,
    check: check,
    autoCheck: autoCheck,
    applyUpdate: applyUpdate,
    applyError: applyError,
    dismiss: dismiss,
    statusText: statusText,
    state: publicState,
    bindAbout: bindAbout,
    initAuto: initAuto,
    _safeUrl: safeUrl
  };
})();
