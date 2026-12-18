/* =========================================================
   双端互联（手机 ⇄ 电脑）· 流水 实现
   路由 #/sync
   - 扫码在手机上打开（二维码在本机生成，不依赖外部服务）
   - 创建 / 加入 6 位互联码，经 server.py 的 /api/sync 接口同步：
     自建智能体、对话、记忆、收藏、个人资料（按修改时间合并，删除用墓碑同步）
   - 自动同步：本机改动防抖推送 + 每 15 秒拉取 + 窗口聚焦拉取
   - 离线降级：无同步服务时仍可扫码访问，并提供 JSON 备份导出 / 导入
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const LS_SYNC = 'sync';
  const LS_DEVICE = 'device';
  const LS_TOMB = 'tombstones';
  const POLL_MS = 15000;
  const ONLINE_WINDOW = 120000;
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const CODE_RE = /^[A-Z0-9_-]{4,16}$/;

  function modeBlocked() {
    return !!(window.SY && SY.mode && !SY.mode.networkAllowed());
  }

  /* ---------------- 本地设置与设备 ---------------- */
  let syncEpoch = 0;   // 重置数据 / 退出互联 / 切换互联码时递增，使在途同步请求作废
  function getSyncState() {
    const raw = S.get(LS_SYNC, {});
    return Object.assign({ code: '', auto: true, lastSyncAt: 0, lastRev: 0, accessUrl: '' }, (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {});
  }
  function setSyncState(patch) {
    const prev = getSyncState();
    const s = Object.assign({}, prev, patch);
    S.set(LS_SYNC, s);
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'code') && patch.code !== prev.code) syncEpoch++;
    return s;
  }
  function device() {
    let d = S.get(LS_DEVICE, null);
    if (!d || !d.id) {
      const ua = navigator.userAgent || '';
      const isMob = /Mobi|Android|iPhone|iPad|iPod|HarmonyOS/i.test(ua);
      d = { id: U.uid('dev'), name: isMob ? '手机端' : '电脑端', type: isMob ? 'mobile' : 'desktop' };
      S.set(LS_DEVICE, d);
    }
    return d;
  }
  function getTomb() {
    const t = S.get(LS_TOMB, {});
    return { agents: Object.assign({}, t.agents || {}), conversations: Object.assign({}, t.conversations || {}) };
  }
  function addTomb(kind, id) {
    if (!id) return;
    const t = getTomb();
    t[kind][id] = Date.now();
    S.set(LS_TOMB, t);
  }
  function normalizeCode(c) { return String(c == null ? '' : c).trim().toUpperCase(); }
  function genCode() {
    let s = '';
    for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }
  function qsDevice() {
    const d = device();
    return '?device=' + encodeURIComponent(d.id) + '&dname=' + encodeURIComponent(d.name) + '&dtype=' + encodeURIComponent(d.type);
  }

  /* ---------------- 网络 ---------------- */
  async function api(method, path, body) {
    if (modeBlocked()) return { ok: false, status: 0, json: null, error: 'offline_mode' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 8000) : null;
    try {
      const res = await fetch(path, {
        method: method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl ? ctrl.signal : undefined,
        cache: 'no-store'
      });
      let json = null;
      try { json = await res.json(); } catch (e) {}
      return { ok: res.ok, status: res.status, json: json };
    } catch (e) {
      return { ok: false, status: 0, json: null, error: (e && e.name === 'AbortError') ? 'timeout' : 'network' };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* ---------------- 快照与合并 ---------------- */
  function snapshot() {
    return {
      agents: S.get('custom_agents', []) || [],
      conversations: S.get('conversations', {}) || {},
      memories: S.get('memories', {}) || {},
      favorites: S.get('favorites', []) || [],
      profile: S.profile(),
      membership: (window.SY && SY.membership && SY.membership.get) ? SY.membership.get() : S.get('membership', null),
      tombstones: getTomb()
    };
  }
  function hashSnap(o) { return U.hashStr(JSON.stringify(o)); }

  function mergeSnap(local, remote) {
    local = local || {}; remote = remote || {};
    const tl = local.tombstones || {}, tr = remote.tombstones || {};
    function mergeTomb(a, b) {
      const out = {};
      [a || {}, b || {}].forEach(m => Object.keys(m).forEach(k => { out[k] = Math.max(Number(out[k]) || 0, Number(m[k]) || 0); }));
      return out;
    }
    const tombstones = { agents: mergeTomb(tl.agents, tr.agents), conversations: mergeTomb(tl.conversations, tr.conversations) };

    // 自建智能体：按 id 取更新时间较新者；被删除（墓碑 >= 更新时间）的剔除
    const amap = {};
    (Array.isArray(remote.agents) ? remote.agents : []).forEach(a => { if (a && a.id) amap[a.id] = a; });
    (Array.isArray(local.agents) ? local.agents : []).forEach(a => {
      if (!a || !a.id) return;
      const r = amap[a.id];
      if (!r) { amap[a.id] = a; return; }
      const lt = a.updatedAt || a.createdAt || 0, rt = r.updatedAt || r.createdAt || 0;
      if (lt >= rt) amap[a.id] = a;
    });
    const agents = Object.keys(amap).map(id => amap[id])
      .filter(a => !(tombstones.agents[a.id] && tombstones.agents[a.id] >= (a.updatedAt || a.createdAt || 0)))
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    // 对话：按 agentId 取 updatedAt 较新者
    const cmap = {};
    const lc = local.conversations || {}, rc = remote.conversations || {};
    Object.keys(rc).forEach(k => { if (rc[k] && typeof rc[k] === 'object') cmap[k] = rc[k]; });
    Object.keys(lc).forEach(k => {
      const l = lc[k]; if (!l || typeof l !== 'object') return;
      const r = cmap[k];
      if (!r || (l.updatedAt || 0) >= (r.updatedAt || 0)) cmap[k] = l;
    });
    Object.keys(cmap).forEach(k => {
      const c = cmap[k];
      if (!c || !Array.isArray(c.messages)) { delete cmap[k]; return; }
      if (tombstones.conversations[k] && tombstones.conversations[k] >= (c.updatedAt || 0)) delete cmap[k];
    });

    // 记忆：按 agentId 取并集（按 id 去重、时间倒序）；被删除智能体的记忆一并剔除
    const mmap = {};
    const lm = local.memories || {}, rm = remote.memories || {};
    Object.keys(lm).concat(Object.keys(rm)).forEach(k => {
      if (mmap[k]) return;
      const seen = {}; const arr = [];
      (Array.isArray(lm[k]) ? lm[k] : []).concat(Array.isArray(rm[k]) ? rm[k] : []).forEach(m => {
        if (m && m.id && !seen[m.id]) { seen[m.id] = 1; arr.push(m); }
      });
      arr.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      mmap[k] = arr.slice(0, 80);
    });
    Object.keys(tombstones.agents).forEach(id => {
      const exists = agents.some(a => a.id === id);
      if (!exists) delete mmap[id];
    });

    // 收藏：并集（本机顺序在前）
    const favs = [];
    (Array.isArray(local.favorites) ? local.favorites : []).concat(Array.isArray(remote.favorites) ? remote.favorites : []).forEach(id => {
      if (typeof id === 'string' && favs.indexOf(id) < 0) favs.push(id);
    });

    // 个人资料：按最近一次编辑时间取新（未编辑过的一侧 updatedAt 为 0，让位于编辑过的一侧）
    const lp = local.profile || {}, rp = remote.profile || {};
    const profile = ((rp.updatedAt || 0) > (lp.updatedAt || 0)) ? rp : lp;

    // 会员 / 月石 / 订单：整份状态按 updatedAt 取新（不做叠加，避免重复记账）
    const lmem = local.membership || null, rmem = remote.membership || null;
    let membership = lmem || rmem;
    if (lmem && rmem) membership = ((Number(rmem.updatedAt) || 0) > (Number(lmem.updatedAt) || 0)) ? rmem : lmem;

    return { agents: agents, conversations: cmap, memories: mmap, favorites: favs, profile: profile, membership: membership, tombstones: tombstones };
  }

  let applying = false;
  function applySnapshot(snap) {
    applying = true;
    try {
      S.set('custom_agents', snap.agents || []);
      S.set('conversations', snap.conversations || {});
      S.set('memories', snap.memories || {});
      S.set('favorites', snap.favorites || []);
      if (snap.profile && snap.profile.name) S.set('profile', Object.assign(S.profile(), snap.profile));
      if (snap.membership && typeof snap.membership === 'object') S.set('membership', snap.membership);
      S.set(LS_TOMB, snap.tombstones || { agents: {}, conversations: {} });
      SY.emit('agents:change', { source: 'sync' });
      SY.emit('conversations:change', { source: 'sync' });
      SY.emit('memories:change', { source: 'sync' });
      SY.emit('favorites:change', { source: 'sync' });
      SY.emit('profile:change', S.profile());
      SY.emit('membership:change', S.get('membership', null));
    } finally {
      applying = false;
    }
  }

  /* ---------------- 同步引擎 ---------------- */
  let syncing = false, queued = false, autoTimer = null;
  let lastResult = null;

  async function syncNow(opts) {
    opts = opts || {};
    if (modeBlocked()) return { ok: false, error: 'offline_mode' };
    const st = getSyncState();
    if (!st.code) return { ok: false, error: 'not_bound' };
    if (syncing) { queued = true; return { ok: false, queued: true }; }
    const epoch = syncEpoch;
    const codeStr = st.code;
    // 每个 await 之后都要校验：期间若清空了数据、退出互联或更换了互联码，就直接放弃本次结果
    const stale = () => epoch !== syncEpoch || getSyncState().code !== codeStr;
    const cancelled = { ok: false, error: 'cancelled' };
    syncing = true;
    if (opts.manual) SY.emit('sync:busy', { busy: true });
    try {
      const d = device();
      const code = encodeURIComponent(codeStr);
      const r = await api('GET', '/api/sync/' + code + qsDevice());
      if (stale()) return cancelled;
      if (r.status === 404) {
        // 云端还没有这组数据（例如刚创建）：把本机数据作为第 1 版上传
        const snap = snapshot();
        const created = await api('POST', '/api/sync/' + code, { rev: 0, device: d.id, dname: d.name, dtype: d.type, data: snap });
        if (stale()) return cancelled;
        if (created.ok && created.json && created.json.ok) {
          setSyncState({ lastSyncAt: Date.now(), lastRev: created.json.rev, serverRev: created.json.rev });
          lastResult = { ok: true, mode: 'created', rev: created.json.rev, devices: created.json.devices || {}, updatedAt: created.json.updatedAt };
        } else {
          lastResult = { ok: false, error: (created.json && created.json.error) || created.error || ('http_' + created.status) };
        }
        return lastResult;
      }
      if (!r.ok || !r.json) {
        lastResult = { ok: false, error: r.error || ('http_' + r.status) };
        return lastResult;
      }
      const remote = r.json;
      const localSnap = snapshot();
      const merged = mergeSnap(localSnap, remote.data || {});
      const localChanged = hashSnap(localSnap) !== hashSnap(merged);
      if (localChanged) applySnapshot(merged);
      const remoteSnap = Object.assign({ tombstones: { agents: {}, conversations: {} } }, remote.data || {});
      const needPush = hashSnap(merged) !== hashSnap(remoteSnap);
      let rev = remote.rev, devices = remote.devices || {}, updatedAt = remote.updatedAt || 0;
      if (needPush) {
        const p = await api('POST', '/api/sync/' + code, { rev: remote.rev, device: d.id, dname: d.name, dtype: d.type, data: merged });
        if (stale()) return cancelled;
        if (p.ok && p.json && p.json.ok) {
          rev = p.json.rev; devices = p.json.devices || devices; updatedAt = p.json.updatedAt || Date.now();
        } else if (p.status === 409 && p.json && p.json.data) {
          // 另一台设备刚刚更新：以云端最新为底再合并一次并重试
          const merged2 = mergeSnap(snapshot(), p.json.data);
          if (hashSnap(merged2) !== hashSnap(snapshot())) applySnapshot(merged2);
          const p2 = await api('POST', '/api/sync/' + code, { rev: p.json.rev, device: d.id, dname: d.name, dtype: d.type, data: merged2 });
          if (stale()) return cancelled;
          if (p2.ok && p2.json && p2.json.ok) {
            rev = p2.json.rev; devices = p2.json.devices || devices; updatedAt = p2.json.updatedAt || Date.now();
          } else {
            lastResult = { ok: false, error: (p2.json && p2.json.error) || 'push_failed' };
            return lastResult;
          }
        } else {
          lastResult = { ok: false, error: (p.json && p.json.error) || p.error || ('http_' + p.status) };
          return lastResult;
        }
      }
      setSyncState({ lastSyncAt: Date.now(), lastRev: rev, serverRev: rev });
      lastResult = {
        ok: true, mode: needPush ? 'pushed' : (localChanged ? 'pulled' : 'idle'),
        rev: rev, updatedAt: updatedAt, devices: devices, localChanged: localChanged, needPush: needPush
      };
      return lastResult;
    } finally {
      syncing = false;
      if (opts.manual) SY.emit('sync:busy', { busy: false });
      if (queued) {
        queued = false;
        if (!stale()) setTimeout(() => { quietSync(); }, 500);
      }
    }
  }

  // 清空本机数据时：作废所有在途同步与排队任务，避免旧响应把数据「回填」回来
  SY.on('store:reset', () => {
    syncEpoch++;
    queued = false;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  });

  function quietSync() {
    const st = getSyncState();
    if (!st.code || !st.auto || syncing || modeBlocked()) return;
    syncNow({}).then(res => {
      if (res && res.error === 'cancelled') return;
      lastResult = res || lastResult;
      SY.emit('sync:change', res || {});
    });
  }
  function scheduleSync(delay) {
    const st = getSyncState();
    if (!st.code || !st.auto || modeBlocked()) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(quietSync, delay == null ? 1400 : delay);
  }

  /* 全局监听：任一端数据变化 → 防抖同步 */
  SY.on('agents:change', e => {
    if (applying) return;
    if (e && e.deleted && e.id) addTomb('agents', e.id);
    scheduleSync();
  });
  SY.on('conversations:change', e => {
    if (applying) return;
    if (e && e.deleted && e.agentId) addTomb('conversations', e.agentId);
    scheduleSync();
  });
  SY.on('memories:change', () => { if (!applying) scheduleSync(); });
  SY.on('favorites:change', () => { if (!applying) scheduleSync(); });
  SY.on('profile:change', () => { if (!applying) scheduleSync(); });
  SY.on('membership:change', () => { if (!applying) scheduleSync(); });

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => { if (document.visibilityState === 'visible') quietSync(); });
    window.addEventListener('online', () => quietSync());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') quietSync(); });
    setInterval(() => {
      if (document.visibilityState === 'visible') quietSync();
    }, POLL_MS);
    document.addEventListener('DOMContentLoaded', () => {
      const st = getSyncState();
      if (st.code && st.auto) setTimeout(quietSync, 900);
    });
  }

  /* ---------------- 二维码 ---------------- */
  function qrSvg(text) {
    try {
      if (typeof qrcode !== 'function' || !text) return '';
      const qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount(), quiet = 2, total = n + quiet * 2;
      let path = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (qr.isDark(r, c)) path += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
        }
      }
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" role="img" aria-label="手机扫码打开Shenling Yue">' +
        '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/><path d="' + path + '" fill="#0a0e19"/></svg>';
    } catch (e) {
      return '';
    }
  }
  function isLoopbackUrl(u) {
    try {
      const h = new URL(u).hostname;
      return /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|::1)$/i.test(h);
    } catch (e) { return false; }
  }
  function normalizeBaseUrl(u) {
    u = String(u || '').trim().split('#')[0];
    if (!/^https?:\/\//i.test(u)) return '';
    if (u.endsWith('/')) return u;
    // 目录地址补斜杠；带文件名的页面地址（如 app.html / index.html）保持原样
    const last = u.split('/').pop();
    return last.indexOf('.') >= 0 ? u : (u + '/');
  }
  function selfPageUrl() {
    try {
      const u = new URL(location.href);
      u.hash = ''; u.search = '';
      return u.href;
    } catch (e) { return ''; }
  }
  function pageBaseUrl() {
    return selfPageUrl().replace(/[^/]*$/, '');
  }
  function wiredUrls(info) {
    return ((info && info.wired) || []).map(normalizeBaseUrl).filter(Boolean);
  }
  function candidateUrls(info) {
    const out = [];
    const add = u => { u = normalizeBaseUrl(u); if (u && out.indexOf(u) < 0) out.push(u); };
    wiredUrls(info).forEach(add);
    const isLocalOrigin = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|::1)$/i.test(location.hostname || '');
    // 子路径部署（如 GitHub Pages 的 /shenling-yue/app.html）必须保留路径，不能用裸 origin
    if (!isLocalOrigin) add(selfPageUrl() || pageBaseUrl());
    ((info && info.lan) || []).forEach(add);
    add(selfPageUrl() || pageBaseUrl());
    return out;
  }

  /* ---------------- 导出 / 导入 ---------------- */
  function exportBackup() {
    const snap = snapshot();
    const payload = { app: 'shenling-yue', kind: 'backup', version: SY.data.app.version, exportedAt: new Date().toISOString(), data: snap };
    const d = new Date();
    const name = 'shenling-yue-backup-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
    // 安卓 APK：交给原生桥保存到「下载/ShenlingYue」目录
    const bridge = (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveBackup === 'function') ? window.AndroidBridge : null;
    if (bridge) {
      try {
        const ok = bridge.saveBackup(name, JSON.stringify(payload, null, 2));
        if (ok) {
          SY.ui.toast('备份已保存到「下载/ShenlingYue/' + name + '」：自建智能体 ' + (snap.agents || []).length + ' 位 · 对话 ' + Object.keys(snap.conversations || {}).length + ' 段', 'success', 3200);
          return;
        }
      } catch (e) { /* 回退到浏览器下载 */ }
    }
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 2500);
      SY.ui.toast('备份已导出：自建智能体 ' + (snap.agents || []).length + ' 位 · 对话 ' + Object.keys(snap.conversations || {}).length + ' 段', 'success', 2800);
    } catch (e) {
      SY.ui.toast('导出失败：' + (e && e.message || '浏览器不支持'), 'error');
    }
  }
  async function importBackupFile(file) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { SY.ui.toast('文件太大（超过 3MB），无法导入', 'error'); return; }
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch (e) { SY.ui.toast('文件不是有效的 JSON 备份', 'error'); return; }
    const data = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;
    if (!data || typeof data !== 'object' || (!Array.isArray(data.agents) && !data.conversations && !data.favorites)) {
      SY.ui.toast('文件内容不像Shenling Yue的备份', 'error'); return;
    }
    const remoteSnap = {
      agents: Array.isArray(data.agents) ? data.agents : [],
      conversations: (data.conversations && typeof data.conversations === 'object') ? data.conversations : {},
      memories: (data.memories && typeof data.memories === 'object') ? data.memories : {},
      favorites: Array.isArray(data.favorites) ? data.favorites : [],
      profile: (data.profile && typeof data.profile === 'object') ? data.profile : {},
      tombstones: data.tombstones || { agents: {}, conversations: {} }
    };
    const merged = mergeSnap(snapshot(), remoteSnap);
    applySnapshot(merged);
    SY.ui.toast('已导入并合并备份：自建 ' + merged.agents.length + ' 位 · 收藏 ' + merged.favorites.length + ' 个', 'success', 3000);
    if (getSyncState().code && getSyncState().auto) scheduleSync(700);
    SY.emit('sync:change', { ok: true, imported: true });
  }

  async function copyText(text, okMsg) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); SY.ui.toast(okMsg || '已复制', 'success'); return; }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      SY.ui.toast(ok ? (okMsg || '已复制') : '复制失败，请手动选择文本复制', ok ? 'success' : 'error');
    } catch (e) { SY.ui.toast('复制失败，请手动选择文本复制', 'error'); }
  }

  /* ---------------- 视图 ---------------- */
  const IC = {
    sync: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 0 1 13.6-4.2L20 7"/><path d="M20 3.5V7h-3.5"/><path d="M20 15a8 8 0 0 1-13.6 4.2L4 17"/><path d="M4 20.5V17h3.5"/></svg>',
    qr: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h3v3h-3zM20.5 14v.01M14 20.5h6.5V17"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 10.8V17"/><circle cx="12" cy="7.7" r=".9" fill="currentColor"/></svg>'
  };

  function render(root, ctx) {
    let serverOnline = null;   // null 检测中 / true / false
    let serverInfo = null;
    let busy = false;
    let destroyed = false;
    const st0 = getSyncState();

    root.innerHTML = `
      <div class="sy-page" id="sy-page">
        <div class="sy-head">
          <div>
            <div class="eyebrow">SYNC · 双端互联</div>
            <h1>让手机与电脑，连上同一段故事</h1>
            <p>用手机扫码打开Shenling Yue；创建一个互联码，两台设备上的自建智能体、对话、记忆与收藏会自动保持同步。优先走 USB 有线直连，其次才是 Wi-Fi / 公网。</p>
          </div>
          <div class="sy-status" id="sy-status"><i></i><span>正在检测互联服务…</span></div>
        </div>
        <div class="sy-layout">
          <div class="sy-col">
            <section class="sy-card">
              <div class="sy-card-head"><span class="ico">${IC.sync}</span><h2>数据互联</h2><span class="sy-tag tag" id="sy-bound-tag">未互联</span></div>
              <div id="sy-bind-body"></div>
            </section>
            <section class="sy-card">
              <div class="sy-card-head"><span class="ico">${IC.down}</span><h2>离线备份与迁移</h2></div>
              <p class="sy-desc">不联网也能把数据带走：导出一个 JSON 备份文件，在另一台设备上导入，即可合并自建智能体、对话、记忆、收藏与资料。</p>
              <div class="sy-actions">
                <button class="btn btn-ghost btn-sm" id="sy-export" type="button">导出备份文件</button>
                <button class="btn btn-ghost btn-sm" id="sy-import-btn" type="button">导入备份文件</button>
                <input type="file" id="sy-import-file" accept="application/json,.json" class="hidden">
              </div>
            </section>
            <section class="sy-card">
              <div class="sy-card-head"><span class="ico">${IC.info}</span><h2>它是怎么工作的</h2></div>
              <div class="sy-note">
                <p><b>访问地址：</b>电脑与手机需打开<b>同一个网址</b>——优先用 <b>USB 有线直连</b>（手机「USB 网络共享」后显示的地址；或电脑执行 <code>adb reverse tcp:8080 tcp:8080</code> 后打开 <code>http://127.0.0.1:8080/</code>）；也兼容同一 Wi-Fi 的局域网地址与已开放的公网地址。</p>
                <p><b>互联码：</b>6 位随机码，只用于把数据归到同一组。任何拿到互联码的人都能读取这组数据，请只分享给信任的设备。</p>
                <p><b>存储位置：</b>同步数据保存在本机服务器的 <code>sync_data/</code> 目录，不上传任何第三方；每台设备的浏览器里也各自保有一份完整数据。</p>
                <p><b>合并规则：</b>按修改时间取新——同一智能体或对话以较新的版本为准；收藏与记忆取并集；删除会通过删除标记同步到另一端。</p>
              </div>
            </section>
          </div>
          <div class="sy-col right">
            <section class="sy-card">
              <div class="sy-card-head"><span class="ico">${IC.qr}</span><h2>扫码在手机上打开</h2></div>
              <p class="sy-desc">用手机相机或微信扫一扫；检测到 USB / 有线网卡时默认使用有线地址，否则回落 Wi-Fi / 公网地址。</p>
              <div class="sy-net" id="sy-net" hidden></div>
              <div class="sy-url-row">
                <input class="input" id="sy-url-input" placeholder="https://…" autocomplete="off" spellcheck="false" aria-label="手机访问地址">
                <button class="btn btn-ghost btn-sm" id="sy-url-reset" type="button" title="恢复默认地址">默认</button>
              </div>
              <div class="sy-qr-wrap">
                <div class="sy-qr" id="sy-qr"></div>
                <div class="sy-qr-caption" id="sy-qr-caption"></div>
              </div>
              <div id="sy-url-warn"></div>
            </section>
          </div>
        </div>
      </div>`;

    const pageEl = U.query('#sy-page', root);
    const statusEl = U.query('#sy-status', pageEl);
    const bindBody = U.query('#sy-bind-body', pageEl);
    const boundTag = U.query('#sy-bound-tag', pageEl);
    const urlInput = U.query('#sy-url-input', pageEl);
    const qrEl = U.query('#sy-qr', pageEl);
    const qrCap = U.query('#sy-qr-caption', pageEl);
    const urlWarn = U.query('#sy-url-warn', pageEl);
    const netEl = U.query('#sy-net', pageEl);

    /* ---- 状态徽标 ---- */
    function paintStatus() {
      statusEl.classList.remove('online', 'offline', 'busy');
      const span = U.query('span', statusEl);
      if (busy) { statusEl.classList.add('busy'); span.textContent = '正在同步…'; return; }
      if (window.SY && SY.mode && SY.mode.isOffline()) {
        statusEl.classList.add('offline'); span.textContent = '离线模式 · 双端互联已暂停'; return;
      }
      if (window.SY && SY.mode && !SY.mode.networkAllowed()) {
        statusEl.classList.add('offline'); span.textContent = '设备网络不可用 · 双端互联待恢复'; return;
      }
      if (serverOnline === null) { span.textContent = '正在检测互联服务…'; return; }
      if (serverOnline) { statusEl.classList.add('online'); span.textContent = '互联服务已连接 · 可双端同步'; }
      else { statusEl.classList.add('offline'); span.textContent = '未检测到互联服务 · 可扫码访问 / 离线备份'; }
    }

    /* ---- 有线 / 无线网络状态 ---- */
    function paintNetwork() {
      if (!netEl) return;
      if (!serverOnline || !serverInfo) { netEl.hidden = true; netEl.innerHTML = ''; return; }
      const wired = wiredUrls(serverInfo);
      const port = (serverInfo && serverInfo.port) || location.port || '8080';
      netEl.hidden = false;
      if (wired.length) {
        const onWired = wired.indexOf(normalizeBaseUrl(urlInput.value)) >= 0;
        netEl.className = 'sy-net is-wired';
        netEl.innerHTML = '<div class="sy-net-head"><span class="sy-net-badge">有线直连</span><b>已检测到 USB / 有线网络</b></div>' +
          '<div class="sy-net-list">' + wired.map(u => '<code>' + U.esc(u) + '</code>').join('') + '</div>' +
          '<div class="sy-net-hint">' + (onWired ? '当前地址与二维码已使用有线地址。' : '当前地址框仍是其他网络；可点上方「默认」或把有线地址填入地址框，二维码就会优先用有线。') +
          '手机与电脑用数据线连接并开启「USB 网络共享」后，流量不再经过 Wi-Fi。</div>';
      } else {
        netEl.className = 'sy-net';
        netEl.innerHTML = '<div class="sy-net-head"><span class="sy-net-badge wifi">无线</span><b>未检测到有线网卡</b></div>' +
          '<div class="sy-net-hint">想切到有线：用 USB 数据线连接电脑，手机开启「USB 网络共享」后重试。或电脑执行 <code>adb reverse tcp:' + U.esc(port) + ' tcp:' + U.esc(port) + '</code>，再用 <code>http://127.0.0.1:' + U.esc(port) + '/</code> 打开完整版。</div>';
      }
    }

    /* ---- 二维码 ---- */
    function currentBaseUrl() {
      return String(urlInput.value || '').trim().split('#')[0];
    }
    function pairingUrl() {
      const base = currentBaseUrl();
      if (!base) return '';
      const code = getSyncState().code;
      return base + '#/sync' + (code ? '?code=' + encodeURIComponent(code) : '');
    }
    function refreshQr() {
      const base = currentBaseUrl();
      const code = getSyncState().code;
      urlWarn.innerHTML = '';
      if (!base) {
        qrEl.className = 'sy-qr empty';
        qrEl.innerHTML = '还没有可用的访问地址';
        qrCap.innerHTML = '';
        return;
      }
      const text = pairingUrl();
      const svg = qrSvg(text);
      if (!svg) {
        qrEl.className = 'sy-qr empty';
        qrEl.innerHTML = '地址太长或二维码组件不可用<br>请直接复制地址在手机浏览器打开';
      } else {
        qrEl.className = 'sy-qr';
        qrEl.innerHTML = svg;
      }
      const isWired = wiredUrls(serverInfo).indexOf(normalizeBaseUrl(base)) >= 0;
      qrCap.innerHTML = (isWired ? '<span class="sy-net-badge inline">有线直连</span> ' : '') + '扫码打开：<b>' + U.esc(base.replace(/^https?:\/\//, '')) + '</b>' +
        (code ? '<br>已绑定互联码 <b>' + U.esc(code) + '</b> · 手机扫码后自动加入并同步' : '<br>绑定互联码后，手机扫码会自动加入同一组数据');
      if (isLoopbackUrl(base)) {
        urlWarn.innerHTML = '<div class="sy-warn">这个地址只在本机有效（localhost / 127.0.0.1）；只有通过 <b>USB 调试 + adb reverse</b> 做有线直连时才适合两端使用，否则请改用上方的有线 / 局域网地址。</div>';
      }
    }
    function setDefaultUrl() {
      const st = getSyncState();
      if (st.accessUrl) { urlInput.value = st.accessUrl; return; }
      if (location.protocol === 'file:') { urlInput.value = 'https://haoranzhang530.github.io/shenling-yue/app.html'; return; }
      const wired = wiredUrls(serverInfo);
      const list = candidateUrls(serverInfo);
      const base = pageBaseUrl();
      const isLocalOrigin = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|::1)$/i.test(location.hostname || '');
      let pick = '';
      if (wired.length) pick = wired[0];
      else if (!isLocalOrigin) pick = selfPageUrl() || base;   // 例如 https://…/shenling-yue/app.html#/sync
      else if (list.length) pick = list[0];
      else pick = base;
      urlInput.value = pick || '';
    }

    /* ---- 数据互联区域 ---- */
    function deviceChips(devices) {
      const d = device();
      const now = Date.now();
      const list = devices && typeof devices === 'object' ? devices : {};
      if (!list[d.id]) list[d.id] = { name: d.name, type: d.type, lastSeen: now };
      return Object.keys(list).map(id => {
        const x = list[id] || {};
        const online = now - (x.lastSeen || 0) < ONLINE_WINDOW;
        const isMe = id === d.id;
        return `<span class="sy-device ${online ? 'online' : ''} ${isMe ? 'me' : ''}"><i></i>${x.type === 'mobile' ? '📱' : '💻'} ${U.esc(x.name || '设备')}${isMe ? ' <em>本机</em>' : ''}${online ? '' : ' <em>离线</em>'}</span>`;
      }).join('');
    }

    function paintBind() {
      const st = getSyncState();
      if (st.code) {
        boundTag.textContent = '已互联 · ' + st.code;
        boundTag.className = 'sy-tag tag jade';
      } else {
        boundTag.textContent = '未互联';
        boundTag.className = 'sy-tag tag';
      }
      if (!st.code) {
        bindBody.innerHTML = `
          ${serverOnline === false ? (location.protocol === 'file:'
            ? `<div class="sy-offline-note">当前在本地应用内运行（安卓 APK / 本地文件）：离线功能全部可用，但无法连接双端同步服务；右侧二维码默认指向官网线上版，可手动改成任意可访问地址。如需自动同步，请在电脑上运行 <code>./serve.sh</code> 并把可访问地址填入右侧「手机访问地址」。也可先用下方「离线备份」在两台设备间迁移数据。</div>`
            : `<div class="sy-offline-note">当前页面没有连接到互联服务（可能是在纯静态服务器上打开）。请用项目内的 <code>./serve.sh</code>（即 <code>python3 server.py</code>）启动，或使用已开放的公网地址访问；也可先用下方「离线备份」在两台设备间手动迁移。</div>`) : ''}
          <div class="sy-steps">
            <div class="sy-step"><span class="n">1</span><span><b>在这台设备上创建互联码</b>，本机数据会立即上传到互联服务。</span></div>
            <div class="sy-step"><span class="n">2</span><span>用手机扫描右侧二维码（或打开同一网址后，在手机上输入互联码）。</span></div>
            <div class="sy-step"><span class="n">3</span><span>之后任一端聊天、创作、收藏，另一端几秒内自动同步。</span></div>
          </div>
          <div class="sy-bind-new">
            <button class="btn btn-primary btn-lg btn-block" id="sy-create" type="button"${serverOnline === false ? ' disabled' : ''}>✦ 创建互联码，开启双端互联</button>
            <div class="sy-or">或加入已有互联码</div>
            <div class="sy-join-row">
              <input class="input" id="sy-code-input" maxlength="12" placeholder="输入 6 位互联码" autocomplete="off" spellcheck="false" aria-label="互联码">
              <button class="btn btn-gold" id="sy-join" type="button"${serverOnline === false ? ' disabled' : ''}>加入互联</button>
            </div>
          </div>`;
        return;
      }
      const res = lastResult || {};
      const devices = res.devices || {};
      const lastSync = st.lastSyncAt ? U.timeAgo(st.lastSyncAt) + '（' + U.clockTime(st.lastSyncAt) + '）' : '尚未同步';
      bindBody.innerHTML = `
        <div class="sy-code-box">
          <div>
            <div class="lbl">互联码 · 在另一台设备上输入或直接扫码</div>
            <div class="sy-code" id="sy-code-text">${U.esc(st.code)}</div>
          </div>
          <div class="sy-code-actions">
            <button class="btn btn-ghost btn-sm" id="sy-copy-code" type="button">复制互联码</button>
            <button class="btn btn-ghost btn-sm" id="sy-copy-link" type="button">复制配对链接</button>
          </div>
        </div>
        <div class="sy-switch-row">
          <div><b>自动同步</b><p>任一端有改动时自动合并并推送到另一台设备；每 15 秒也会检查一次云端更新。</p></div>
          <label class="sy-switch"><input type="checkbox" id="sy-auto" ${st.auto ? 'checked' : ''} aria-label="自动同步"><span></span></label>
        </div>
        <div class="sy-status-row">
          <span>最近同步：<b>${U.esc(lastSync)}</b></span>
          <span>云端版本：<b>${st.lastRev ? 'v' + st.lastRev : '—'}</b></span>
          <span>本机名称：<b>${U.esc(device().name)}</b></span>
        </div>
        <div class="sy-devices" id="sy-devices">${deviceChips(devices)}</div>
        <div class="sy-actions">
          <button class="btn btn-primary" id="sy-sync-now" type="button"${busy ? ' disabled' : ''}>${busy ? '同步中…' : '立即同步'}</button>
          <button class="btn btn-ghost" id="sy-leave" type="button">退出互联</button>
        </div>
        ${res && res.ok === false ? `<div class="sy-offline-note" style="margin:10px 0 0">上次同步没有成功（${U.esc(String(res.error || '网络异常'))}）。请确认页面连接的是带 <code>server.py</code> 的服务地址，稍后会自动重试。</div>` : ''}`;
    }

    /* ---- 服务探测 ---- */
    async function probe(force) {
      if (serverOnline !== null && !force) return;
      if (window.SY && SY.mode && !SY.mode.networkAllowed()) {
        serverOnline = false; serverInfo = null;
        paintStatus(); paintNetwork();
        if (!getSyncState().accessUrl) { setDefaultUrl(); refreshQr(); }
        paintBind();
        return;
      }
      // 本地应用内（安卓 APK / file://）：没有同源服务，直接进入离线模式，不发请求
      if (location.protocol === 'file:') {
        serverOnline = false; serverInfo = null;
        paintStatus();
        paintNetwork();
        if (!getSyncState().accessUrl) { setDefaultUrl(); refreshQr(); }
        paintBind();
        return;
      }
      serverOnline = null; paintStatus();
      const r = await api('GET', '/api/ping');
      if (destroyed) return;
      if (r.ok && r.json && r.json.sync) { serverOnline = true; serverInfo = r.json; }
      else { serverOnline = false; serverInfo = null; }
      paintStatus();
      if (!getSyncState().accessUrl) { setDefaultUrl(); refreshQr(); }
      paintNetwork();
      paintBind();
    }

    /* ---- 动作 ---- */
    async function createCode() {
      const d = device();
      let code = genCode();
      for (let tries = 0; tries < 4; tries++) {
        const snap = snapshot();
        const r = await api('POST', '/api/sync/' + code, { rev: 0, device: d.id, dname: d.name, dtype: d.type, data: snap });
        if (r.ok && r.json && r.json.ok) {
          setSyncState({ code: code, serverRev: r.json.rev, lastRev: r.json.rev, lastSyncAt: Date.now() });
          lastResult = { ok: true, rev: r.json.rev, devices: r.json.devices || {}, updatedAt: r.json.updatedAt || Date.now(), mode: 'created' };
          SY.ui.toast('互联码已创建：' + code, 'success', 2600);
          paintBind(); refreshQr();
          return;
        }
        if (r.status === 409) { code = genCode(); continue; }
        SY.ui.toast('创建失败：' + ((r.json && r.json.error) || r.error || ('http_' + r.status)), 'error');
        return;
      }
      SY.ui.toast('创建失败，请稍后再试', 'error');
    }

    async function joinCode(raw, opts) {
      opts = opts || {};
      const code = normalizeCode(raw);
      if (!CODE_RE.test(code)) { SY.ui.toast('互联码格式不对：应为 4–16 位字母或数字', 'error'); return false; }
      const d = device();
      const r = await api('GET', '/api/sync/' + encodeURIComponent(code) + qsDevice());
      if (r.status === 404) { SY.ui.toast('没有找到这个互联码，请确认另一台设备已创建且尚未退出', 'error', 2800); return false; }
      if (!r.ok || !r.json) { SY.ui.toast('连接互联服务失败，请稍后再试', 'error'); return false; }
      const merged = mergeSnap(snapshot(), r.json.data || {});
      const localChanged = hashSnap(snapshot()) !== hashSnap(merged);
      if (localChanged) applySnapshot(merged);
      setSyncState({ code: code, serverRev: r.json.rev, lastRev: r.json.rev, lastSyncAt: Date.now() });
      // 把合并结果推回去（若合并后与云端不同）
      const res = await syncNow({});
      lastResult = res || lastResult;
      if (!res || !res.ok) {
        // 绑定仍然保留；显示错误信息
        SY.ui.toast('已加入互联，但首次同步失败，稍后会自动重试', '', 2800);
      } else {
        SY.ui.toast(opts.silentJoin ? ('已加入互联并同步：' + code) : ('已加入互联：' + code + (localChanged ? '，已合并云端数据' : '')), 'success', 2600);
      }
      paintBind(); refreshQr();
      return true;
    }

    async function manualSync() {
      if (busy) return;
      if (syncing) { SY.ui.toast('正在同步中，请稍候…', '', 1600); return; }
      busy = true; paintStatus(); paintBind();
      const res = await syncNow({ manual: true });
      busy = false;
      lastResult = res || lastResult;
      paintStatus(); paintBind();
      if (res && res.ok) {
        const map = { pushed: '已把本机改动同步到云端', pulled: '已拉取并合并另一台设备的更新', idle: '两端数据已是最新', created: '已上传本机数据' };
        SY.ui.toast(map[res.mode] || '同步完成', 'success');
      } else if (res && res.error === 'not_bound') {
        SY.ui.toast('尚未绑定互联码', 'error');
      } else if (res && (res.queued || res.error === 'cancelled')) {
        // 同步中 / 已被重置或退出互联取消：不误报失败
      } else {
        SY.ui.toast('同步失败：' + ((res && res.error) || '网络异常'), 'error', 2600);
      }
    }

    /* ---- 事件 ---- */
    function onClick(e) {
      const t = e.target;
      if (!t || !t.closest) return;
      const btn = t.closest('button, .sy-qr');
      if (!btn) return;
      if (btn.id === 'sy-create') { createCode(); return; }
      if (btn.id === 'sy-join') {
        const inp = U.query('#sy-code-input', pageEl);
        joinCode(inp ? inp.value : '');
        return;
      }
      if (btn.id === 'sy-copy-code') { copyText(getSyncState().code, '互联码已复制'); return; }
      if (btn.id === 'sy-copy-link') {
        if (!currentBaseUrl()) { SY.ui.toast('先在右侧填写/确认手机访问地址', 'error'); return; }
        copyText(pairingUrl(), '配对链接已复制，发给手机打开即可');
        return;
      }
      if (btn.id === 'sy-sync-now') { manualSync(); return; }
      if (btn.id === 'sy-leave') {
        SY.ui.confirm({ title: '退出互联？', message: '本机数据会完整保留，只是不再与互联码 ' + getSyncState().code + ' 对应的其他设备同步。云端那份数据不会被删除。', okText: '退出互联' }).then(ok => {
          if (!ok) return;
          setSyncState({ code: '', serverRev: 0, lastRev: 0 });
          lastResult = null;
          SY.ui.toast('已退出互联，本机数据保留', 'success');
          paintBind(); refreshQr();
        });
        return;
      }
      if (btn.id === 'sy-export') { exportBackup(); return; }
      if (btn.id === 'sy-import-btn') { const f = U.query('#sy-import-file', pageEl); if (f) { f.value = ''; f.click(); } return; }
      if (btn.id === 'sy-url-reset') { setSyncState({ accessUrl: '' }); setDefaultUrl(); refreshQr(); paintNetwork(); return; }
      if (btn.classList && btn.classList.contains('sy-qr')) {
        const url = pairingUrl();
        if (url) copyText(url, '配对链接已复制');
      }
    }
    function onChange(e) {
      const t = e.target;
      if (!t || !t.matches) return;
      if (t.id === 'sy-auto') {
        setSyncState({ auto: t.checked });
        SY.ui.toast(t.checked ? '已开启自动同步' : '已暂停自动同步');
        if (t.checked) quietSync();
      } else if (t.id === 'sy-import-file') {
        const f = t.files && t.files[0];
        if (f) importBackupFile(f);
      }
    }
    const onUrlInput = U.debounce(() => {
      if (destroyed) return;
      setSyncState({ accessUrl: urlInput.value.trim() });
      refreshQr();
      paintNetwork();
    }, 250);
    function onInput(e) {
      if (e.target && e.target.id === 'sy-url-input') onUrlInput();
    }
    function onKeydown(e) {
      if (e.target && e.target.id === 'sy-code-input' && e.key === 'Enter') { e.preventDefault(); joinCode(e.target.value); }
    }
    function onSyncChange(res) {
      if (destroyed) return;
      lastResult = res || lastResult;
      if (getSyncState().code) paintBind();
    }
    function onBusy(ev) {
      if (destroyed) return;
      busy = !!(ev && ev.busy);
      paintStatus();
      if (getSyncState().code) paintBind();
    }

    pageEl.addEventListener('click', onClick);
    pageEl.addEventListener('change', onChange);
    pageEl.addEventListener('input', onInput);
    pageEl.addEventListener('keydown', onKeydown);
    const offSync = SY.on('sync:change', onSyncChange);
    const offBusy = SY.on('sync:busy', onBusy);

    /* ---- 初次绘制 ---- */
    paintStatus();
    setDefaultUrl();
    refreshQr();
    paintNetwork();
    paintBind();
    const initialProbe = probe(true);

    // 扫码带入的互联码：自动加入
    const queryCode = normalizeCode(ctx.query && ctx.query.code);
    if (queryCode) {
      try { history.replaceState(null, '', '#/sync'); } catch (e) {}
      if (queryCode === getSyncState().code) {
        quietSync(); paintBind();
      } else {
        initialProbe.then(() => {
          if (destroyed) return;
          if (serverOnline) joinCode(queryCode, { silentJoin: true });
          else {
            const inp = U.query('#sy-code-input', pageEl);
            if (inp) inp.value = queryCode;
            SY.ui.toast('已收到互联码 ' + queryCode + '，但当前未连接互联服务，无法自动加入', '', 3000);
          }
        });
      }
    }

    return function cleanup() {
      destroyed = true;
      pageEl.removeEventListener('click', onClick);
      pageEl.removeEventListener('change', onChange);
      pageEl.removeEventListener('input', onInput);
      pageEl.removeEventListener('keydown', onKeydown);
      offSync(); offBusy();
    };
  }

  SY.router.register('sync', render, { title: '双端互联', nav: 'profile' });

  SY.qrSvg = qrSvg;

  // 供其他模块调用
  SY.sync = {
    state: getSyncState,
    syncNow: syncNow,
    exported: { mergeSnap: mergeSnap, snapshot: snapshot, applySnapshot: applySnapshot }
  };
  if (SY.mode) {
    SY.on('mode:change', function (ev) {
      const cur = SY.router && SY.router.current ? SY.router.current() : null;
      if (ev && ev.mode === 'online' && (!cur || cur.name !== 'sync')) setTimeout(quietSync, 260);
    });
  }
})();
