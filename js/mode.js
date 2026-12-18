/* =========================================================
   Shenling Yue · 离线 / 在线模式
   - 手动切换：离线模式拦截 API 网络请求，在线模式启用联网服务
   - 模式保存在本机 sy_net_mode，不改变任何聊天/记忆/作品数据
   - 入口：侧栏模式开关、手机悬浮按钮、设置中心注入行、#/mode 模式页
   ========================================================= */
(function () {
  'use strict';

  var SY = window.SY;
  if (!SY || !SY.store) return;
  var U = SY.util, S = SY.store;
  var KEY = 'net_mode';
  var nativeFetch = (typeof window.fetch === 'function') ? window.fetch.bind(window) : null;
  var activePagePaint = null;
  var state = {
    mode: S.get(KEY, 'online') === 'offline' ? 'offline' : 'online',
    auto: S.get('net_mode_auto', false) === true,
    browserOnline: (typeof navigator === 'undefined') ? true : navigator.onLine !== false,
    service: 'unknown',
    serviceDetail: '',
    checkedAt: 0,
    checking: null,
    lastBrowserOnline: (typeof navigator === 'undefined') ? true : navigator.onLine !== false
  };

  function isOffline() { return state.mode === 'offline'; }
  function isOnline() { return state.mode === 'online'; }
  function networkAllowed() { return state.mode === 'online' && state.browserOnline; }
  function esc(v) { return U.esc ? U.esc(v == null ? '' : v) : String(v == null ? '' : v); }

  /* ---- 网络闸门：离线模式 / 设备断网时，不发出任何 fetch ---- */
  if (nativeFetch) {
    window.fetch = function (input, init) {
      if (!networkAllowed()) {
        var body = JSON.stringify({ ok: false, error: 'offline_mode', message: '离线模式已开启，联网请求已暂停' });
        try {
          if (typeof Response === 'function') {
            return Promise.resolve(new Response(body, { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
          }
        } catch (e) {}
        return Promise.reject(new Error('offline_mode'));
      }
      return nativeFetch(input, init);
    };
  }

  function setStored(mode) {
    try { S.set(KEY, mode); } catch (e) {}
  }
  function setAuto(v) {
    try { S.set('net_mode_auto', !!v); } catch (e) {}
  }

  function serviceTitle() {
    if (isOffline()) return '离线模式 · 网络请求已暂停';
    if (!state.browserOnline) return '在线模式 · 设备网络不可用';
    return serviceStatusText();
  }

  function serviceStatusText() {
    if (state.service === 'checking') return '正在检测在线服务…';
    if (state.service === 'connected') return '在线服务已连接';
    if (state.service === 'local') return '本地应用运行';
    if (state.service === 'unavailable') return '在线服务未连接 · 本地功能可用';
    if (state.service === 'offline') return '网络不可用 · 本地功能可用';
    if (state.service === 'paused') return '离线模式下暂停联网';
    return '在线服务未检测';
  }

  function serviceDetail() {
    if (isOffline()) return '离线模式已开启，不发起任何网络请求';
    if (!state.browserOnline) return '当前设备没有网络，已自动使用本地功能';
    if (state.service === 'connected') return 'server.py 在线服务可用';
    if (state.service === 'local') return '本地 APK / 文件模式，无需在线服务';
    if (state.service === 'unavailable') return '未连接 server.py，双端互联与真实支付暂不可用';
    if (state.service === 'checking') return '正在探测 /api/ping…';
    if (state.service === 'offline') return '网络不可用，恢复后会自动重试';
    if (state.service === 'paused') return '切换到在线模式后再启用';
    return '尚未检测，可手动重试';
  }

  /* ---- 在线服务探测 ---- */
  function refreshService(opts) {
    opts = opts || {};
    if (isOffline()) {
      state.service = 'paused'; state.serviceDetail = '离线模式已开启';
      updateAll();
      return Promise.resolve(serviceInfo());
    }
    if (!state.browserOnline) {
      state.service = 'offline'; state.serviceDetail = '设备当前没有网络';
      updateAll();
      return Promise.resolve(serviceInfo());
    }
    if (location.protocol === 'file:') {
      state.service = 'local'; state.serviceDetail = '本地 APK / 文件模式';
      updateAll();
      return Promise.resolve(serviceInfo());
    }
    var staticSite = document.querySelector && document.querySelector('meta[name="sy-billing-disabled"]');
    if (staticSite) {
      state.service = 'unavailable'; state.serviceDetail = '静态托管，未提供在线服务';
      updateAll();
      return Promise.resolve(serviceInfo());
    }
    if (state.checking) return state.checking;
    if (!opts.force && state.service === 'connected' && (Date.now() - state.checkedAt) < 30000) {
      return Promise.resolve(serviceInfo());
    }
    state.service = 'checking';
    state.serviceDetail = '正在探测 /api/ping…';
    updateAll();
    var p = fetch('/api/ping', { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } })
      .then(function (r) {
        if (!r || !r.ok) throw new Error('http_error');
        return r.json();
      })
      .then(function (j) {
        if (j && j.sync) {
          state.service = 'connected';
          state.serviceDetail = 'server.py 在线服务可用' + (j.wired && j.wired.length ? ' · 有线优先' : '');
        } else {
          state.service = 'unavailable';
          state.serviceDetail = '在线服务响应异常，使用本地功能';
        }
      })
      .catch(function () {
        state.service = 'unavailable';
        state.serviceDetail = '未连接到 server.py，使用本地功能';
      })
      .then(function () {
        state.checking = null;
        state.checkedAt = Date.now();
        updateAll();
        return serviceInfo();
      });
    state.checking = p;
    return p;
  }

  function serviceInfo() {
    return { mode: state.mode, browserOnline: state.browserOnline, service: state.service, detail: serviceStatusText(), checkedAt: state.checkedAt };
  }

  /* ---- 切换 ---- */
  function setMode(mode, opts) {
    opts = opts || {};
    if (mode !== 'online' && mode !== 'offline') return false;
    var prev = state.mode;
    var auto = !!opts.auto;
    if (prev === mode) {
      if (!auto) { state.auto = false; setAuto(false); }
      if (mode === 'online') refreshService({ force: true });
      updateAll();
      return true;
    }
    state.mode = mode;
    state.auto = auto;
    setStored(mode);
    setAuto(auto);
    if (mode === 'offline') {
      state.service = 'paused';
      state.serviceDetail = '离线模式已开启';
    } else if (!state.browserOnline) {
      state.service = 'offline';
      state.serviceDetail = '设备当前没有网络';
    } else {
      state.service = 'unknown';
      state.serviceDetail = '尚未检测';
    }
    updateAll();
    SY.emit('mode:change', { mode: mode, from: prev, offline: mode === 'offline', networkAllowed: networkAllowed(), auto: auto, reason: opts.reason || (auto ? 'auto' : 'manual') });
    if (opts.toast !== false) {
      if (auto) {
        SY.ui.toast(opts.toastText || (mode === 'offline' ? '网络已断开，已自动切入离线模式 · 本地功能照常' : '网络已恢复，已自动切入在线模式'), mode === 'online' ? 'success' : '', 2600);
      } else if (mode === 'offline') SY.ui.toast('已切换到离线模式 · 网络服务已暂停', 'success', 2400);
      else SY.ui.toast('已切换到在线模式 · 联网服务已启用', 'success', 2400);
    }
    if (mode === 'online') refreshService({ force: true });
    // 互联网相关页面立即重绘：同步页/会员页会在离线时切回本地状态
    var cur = SY.router && SY.router.current ? SY.router.current() : null;
    if (cur && (cur.name === 'sync' || cur.name === 'vip')) {
      setTimeout(function () { if (SY.router && SY.router.refresh) SY.router.refresh(); }, 50);
    }
    return true;
  }

  function toggle() { return setMode(isOffline() ? 'online' : 'offline'); }

  /* ---- 全局 UI 注入 ---- */
  function injectGlobal() {
    // 侧栏模式卡：位于底部「塑造新智能体」之前
    var cta = document.querySelector('.side-cta');
    if (cta && !document.getElementById('mode-side')) {
      var side = document.createElement('div');
      side.className = 'mode-side';
      side.id = 'mode-side';
      side.innerHTML =
        '<a class="mode-side-main" href="#/mode" title="查看离线与在线模式说明">' +
          '<span class="mode-side-ico" id="mode-side-ico" aria-hidden="true">◉</span>' +
          '<span class="mode-side-text"><b id="mode-side-title">在线模式</b><small id="mode-side-sub">联网服务已启用</small></span>' +
        '</a>' +
        '<button class="mode-side-toggle" id="mode-side-toggle" type="button" role="switch" aria-checked="false" aria-label="离线模式"><span></span></button>';
      cta.insertBefore(side, cta.firstChild);
    }
    // 手机悬浮按钮（桌面由侧栏开关负责）
    if (!document.getElementById('mode-fab')) {
      var fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'mode-fab';
      fab.className = 'mode-fab';
      fab.setAttribute('aria-label', '在线模式，切换到离线模式');
      document.body.appendChild(fab);
    }
  }

  function ensureSettingsGroup() {
    var ctx = (SY.router && SY.router.current) ? SY.router.current() : null;
    if (!ctx || ctx.name !== 'settings' || (ctx.params && ctx.params.length)) return;
    var body = document.getElementById('st-body');
    if (!body || document.getElementById('mode-st-group')) return;
    var group = document.createElement('div');
    group.className = 'st-group mode-st-group';
    group.id = 'mode-st-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '网络模式');
    group.innerHTML =
      '<div class="st-row">' +
        '<label class="st-main st-label" for="mode-st-switch" style="cursor:pointer">离线模式</label>' +
        '<label class="st-switch"><input id="mode-st-switch" type="checkbox" role="switch" aria-label="离线模式"><span class="track"></span></label>' +
      '</div>' +
      '<a class="st-row" href="#/mode"><span class="st-main"><span class="st-label">网络与离线模式</span><span class="st-subtxt" id="mode-st-sub">在线模式 · 联网服务已启用</span></span><span class="st-chev">›</span></a>';
    body.insertBefore(group, body.firstChild);
    paintSettingsGroup();
  }

  function paintSettingsGroup() {
    var input = document.getElementById('mode-st-switch');
    if (input) {
      input.checked = isOffline();
      input.setAttribute('aria-checked', isOffline() ? 'true' : 'false');
    }
    var sub = document.getElementById('mode-st-sub');
    if (sub) sub.textContent = modeSummary();
  }

  function ensureVipNotice() {
    var page = document.querySelector('.mb-page');
    if (!page) return;
    var note = page.querySelector('.mode-inline-note');
    if (!isOffline()) {
      if (note) note.remove();
      return;
    }
    if (note) return;
    note = document.createElement('div');
    note.className = 'mode-inline-note';
    note.setAttribute('role', 'status');
    note.innerHTML = '<span><b>离线模式</b> · 双端互联与真实支付已暂停，会员演示收银台仍可用。</span><a href="#/mode">切换在线</a>';
    var anchor = page.querySelector('.mb-honest') || page.firstChild;
    page.insertBefore(note, anchor);
  }

  function modeSummary() {
    if (isOffline()) return '离线模式 · 零联网，本机功能照常';
    if (!state.browserOnline) return '在线模式 · 设备网络不可用，自动使用本地功能';
    if (state.service === 'checking') return '在线模式 · 正在检测在线服务';
    if (state.service === 'connected') return '在线模式 · 在线服务已连接';
    if (state.service === 'local') return '在线模式 · 本地应用运行';
    if (state.service === 'unavailable') return '在线模式 · 在线服务未连接，本地功能可用';
    return '在线模式 · 联网服务已启用';
  }

  function updateAll() {
    document.documentElement.classList.toggle('mode-offline', isOffline());
    if (document.body) {
      document.body.classList.toggle('mode-offline', isOffline());
      document.body.classList.toggle('mode-browser-offline', !state.browserOnline);
    }
    var title = document.getElementById('mode-side-title');
    var sub = document.getElementById('mode-side-sub');
    var ico = document.getElementById('mode-side-ico');
    var toggleBtn = document.getElementById('mode-side-toggle');
    if (title) title.textContent = isOffline() ? '离线模式' : '在线模式';
    if (sub) sub.textContent = modeSummary().replace(/^在线模式 · /, '').replace(/^离线模式 · /, '');
    if (ico) ico.textContent = isOffline() ? '◌' : '◉';
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-checked', isOffline() ? 'true' : 'false');
      toggleBtn.setAttribute('aria-label', isOffline() ? '切换到在线模式' : '切换到离线模式');
    }
    var fab = document.getElementById('mode-fab');
    if (fab) {
      fab.textContent = isOffline() ? '离线' : (state.browserOnline ? '在线' : '本地');
      fab.className = 'mode-fab' + (isOffline() ? ' offline' : '') + (!state.browserOnline && !isOffline() ? ' local' : '');
      fab.setAttribute('aria-label', isOffline() ? '离线模式，切换到在线模式' : (!state.browserOnline ? '本地模式，切换到离线模式' : '在线模式，切换到离线模式'));
      fab.setAttribute('aria-pressed', isOffline() ? 'true' : 'false');
      fab.title = modeSummary();
    }
    paintSettingsGroup();
    ensureVipNotice();
    if (activePagePaint) activePagePaint();
  }

  /* ---- #/mode 页面 ---- */
  function modePageHtml() {
    var version = (SY.data && SY.data.app && SY.data.app.version) || SY.version || '';
    return `<div class="mode-page" id="mode-page">
      <div class="mode-hero">
        <div class="mode-topline">
          <button class="mode-back" id="mode-back" type="button" aria-label="返回设置"><span aria-hidden="true">‹</span></button>
          <span>NETWORK MODE · 连接方式</span>
        </div>
        <h1>在线，或离线。</h1>
        <p class="mode-lead">在联网服务与本机体验之间自由切换。切换不会删除任何数据；聊天、创作、社区与记忆始终由本机承载。</p>
        <div class="mode-options" role="group" aria-label="选择网络模式">
          <button class="mode-opt" type="button" data-mode="online" aria-pressed="false">
            <span class="mode-opt-ico" aria-hidden="true">◎</span>
            <span><b>在线模式</b><small>启用双端互联、真实支付与在线服务探测</small></span>
          </button>
          <button class="mode-opt" type="button" data-mode="offline" aria-pressed="false">
            <span class="mode-opt-ico" aria-hidden="true">◌</span>
            <span><b>离线模式</b><small>暂停联网请求，本机功能全部照常</small></span>
          </button>
        </div>
        <div class="mode-now" id="mode-now">
          <span class="mode-now-dot" id="mode-now-dot" aria-hidden="true"></span>
          <span class="mode-now-text"><b id="mode-now-title">在线模式</b><small id="mode-now-sub">初始化中…</small></span>
          <a class="mode-now-link" href="#/settings">设置中心</a>
        </div>
      </div>
      <div class="mode-grid">
        <section class="mode-card">
          <h2>当前状态</h2>
          <dl class="mode-kv">
            <div><dt>设备网络</dt><dd id="mode-kv-device">—</dd></div>
            <div><dt>在线服务</dt><dd id="mode-kv-service">—</dd></div>
            <div><dt>双端互联</dt><dd id="mode-kv-sync">—</dd></div>
            <div><dt>真实支付</dt><dd id="mode-kv-pay">—</dd></div>
            <div><dt>自动切换</dt><dd id="mode-kv-auto">—</dd></div>
          </dl>
          <div class="mode-card-actions">
            <button class="btn btn-ghost btn-sm" id="mode-probe" type="button">重新检测在线服务</button>
            <a class="btn btn-ghost btn-sm" href="#/sync">打开双端互联</a>
          </div>
        </section>
        <section class="mode-card">
          <h2>切换后会怎样</h2>
          <ul class="mode-list">
            <li><b>在线模式</b>：双端互联、真实支付（需后端配置）与在线服务检测可用。</li>
            <li><b>离线模式</b>：拦截 API 网络请求；聊天、创作、社区、收藏、设置与本地数据照常。</li>
            <li><b>自动切换</b>：在线模式时设备断网会自动切入离线模式；离线模式下设备网络恢复会自动切回在线模式；随时可以手动切换。</li>
            <li><b>你的数据</b>：两种模式共用同一份本机数据，切换不会丢失或清空。</li>
          </ul>
          <div class="mode-note">真实大模型需要在线模式与本机 server.py 的 DeepSeek 配置；配置了真实模型的严格模式下，断网/失败会明确提示，不用本地引擎顶替。真实支付需配置 Stripe 后端。</div>
        </section>
      </div>
      <div class="mode-foot">Shenling Yue v${esc(version)} · 模式选择只在当前设备生效</div>
    </div>`;
  }

  function paintModePage() {
    var page = document.getElementById('mode-page');
    if (!page) return;
    var offline = isOffline();
    page.classList.toggle('is-offline', offline);
    document.querySelectorAll('#mode-page [data-mode]').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var dot = document.getElementById('mode-now-dot');
    if (dot) {
      dot.className = 'mode-now-dot' + (offline ? ' offline' : (state.browserOnline ? ' online' : ' local'));
    }
    var t = document.getElementById('mode-now-title'), s = document.getElementById('mode-now-sub');
    if (t) t.textContent = offline ? '离线模式' : '在线模式';
    if (s) s.textContent = modeSummary().replace(/^(在线模式|离线模式) · /, '');
    var dev = document.getElementById('mode-kv-device');
    if (dev) dev.textContent = state.browserOnline ? (offline ? '设备在线 · 应用离线' : '在线') : '离线（设备无网络）';
    var svc = document.getElementById('mode-kv-service');
    if (svc) svc.textContent = offline ? '已暂停（离线模式）' : (!state.browserOnline ? '不可用（设备无网络）' : serviceStatusText().replace('在线服务', '').replace(' · 本地功能可用', ''));
    var syn = document.getElementById('mode-kv-sync');
    if (syn) syn.textContent = offline ? '暂停（离线模式）' : (state.service === 'connected' ? '可用' : '仅在在线服务连接时可用');
    var pay = document.getElementById('mode-kv-pay');
    if (pay) pay.textContent = offline ? '暂停（离线模式）' : '在线模式可用 · 配置后端后启用';
    var au = document.getElementById('mode-kv-auto');
    if (au) au.textContent = offline ? (state.auto ? '自动离线（设备断网），联网后自动切回在线' : '手动离线；设备网络恢复时自动切回在线') : '在线模式 · 断网时自动切入离线模式';
    var probe = document.getElementById('mode-probe');
    if (probe) {
      probe.disabled = !!state.checking;
      probe.textContent = state.checking ? '正在检测…' : '重新检测在线服务';
    }
  }

  function renderMode(root) {
    root.innerHTML = modePageHtml();
    var page = U.query('#mode-page', root);
    activePagePaint = paintModePage;
    function onBack() { location.hash = '#/settings'; }
    function onClick(e) {
      var b = e.target.closest && e.target.closest('[data-mode]');
      if (b) { setMode(b.getAttribute('data-mode')); return; }
      if (e.target.closest && e.target.closest('#mode-probe')) { refreshService({ force: true }); return; }
      if (e.target.closest && e.target.closest('#mode-back')) { onBack(); }
    }
    page.addEventListener('click', onClick);
    paintModePage();
    if (isOnline() && state.browserOnline) refreshService();
    return function cleanup() {
      page.removeEventListener('click', onClick);
      if (activePagePaint === paintModePage) activePagePaint = null;
    };
  }

  /* ---- 对外 API ---- */
  SY.mode = {
    get: function () { return state.mode; },
    set: setMode,
    toggle: toggle,
    auto: function () { return !!state.auto; },
    isOffline: isOffline,
    isOnline: isOnline,
    networkAllowed: networkAllowed,
    refreshService: refreshService,
    serviceInfo: serviceInfo,
    summary: modeSummary,
    _state: state
  };

  SY.router.register('mode', renderMode, { title: '离线与在线', nav: 'profile' });

  /* ---- 全局事件 ---- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#mode-side-toggle') || t.closest('#mode-fab')) {
      e.preventDefault();
      toggle();
    }
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'mode-st-switch') {
      setMode(e.target.checked ? 'offline' : 'online');
    }
  });
  window.addEventListener('online', function () {
    state.lastBrowserOnline = false;
    state.browserOnline = true;
    if (isOffline()) {
      // 离线模式下设备网络恢复 → 自动切入在线模式并探测服务
      setMode('online', { auto: true, reason: 'network-online', toastText: '网络已恢复，已自动切入在线模式' });
      updateAll();
      return;
    }
    updateAll();
    SY.ui.toast('网络已恢复，在线服务已启用', 'success', 2400);
    refreshService({ force: true });
  });
  window.addEventListener('offline', function () {
    state.lastBrowserOnline = true;
    state.browserOnline = false;
    if (isOnline()) {
      // 在线模式下设备断网 → 自动切入离线模式（并记住这是自动切换，联网恢复后自动切回）
      setMode('offline', { auto: true, reason: 'network-offline', toastText: '网络已断开，已自动切入离线模式 · 本地功能照常' });
      state.service = 'paused';
      state.serviceDetail = '网络已断开（自动离线）';
      updateAll();
      return;
    }
    updateAll();
  });
  SY.on('route:change', function (ctx) {
    if (!document.getElementById('mode-side')) injectGlobal();
    ensureSettingsGroup();
    updateAll();
    ensureVipNotice();
    if (ctx && ctx.name === 'mode' && isOnline() && state.browserOnline) refreshService();
  });
  SY.on('settings:change', function () {
    // 设置页重绘时，重新注入模式入口（仅主列表）
    setTimeout(function () { ensureSettingsGroup(); updateAll(); }, 0);
  });

  function init() {
    // 启动时按真实网络状态自动校正：在线断网 → 离线；自动离线且网络已恢复 → 在线
    if (isOnline() && !state.browserOnline) {
      state.mode = 'offline'; state.auto = true;
      setStored('offline'); setAuto(true);
      state.service = 'paused'; state.serviceDetail = '设备当前没有网络';
      SY.emit('mode:change', { mode: 'offline', from: 'online', offline: true, networkAllowed: false, auto: true, reason: 'network-offline-boot' });
    } else if (isOffline() && state.auto && state.browserOnline) {
      state.mode = 'online'; state.auto = false;
      setStored('online'); setAuto(false);
      state.service = 'unknown'; state.serviceDetail = '尚未检测';
      SY.emit('mode:change', { mode: 'online', from: 'offline', offline: false, networkAllowed: networkAllowed(), auto: true, reason: 'network-online-boot' });
      setTimeout(function () { try { SY.ui.toast('网络已恢复，已自动切入在线模式', 'success', 2400); } catch (e) {} }, 500);
    }
    injectGlobal();
    updateAll();
    if (location.hash.indexOf('#/mode') === 0 && isOnline() && state.browserOnline) refreshService();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
