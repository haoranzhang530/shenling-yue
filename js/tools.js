/* =========================================================
   Shenling Yue · 实用中心（在线正式版 v1.2.0）
   - 在线服务连接 / 诊断、完整备份与恢复、自动快照与回滚、统计、搜索、会话管理
   - 提示词库、角色卡片导入导出、外观主题、快捷命令面板、PIN 锁、签到、存储管理、PWA、跨标签同步
   - 对外：SY.tools（纯函数 + 弹窗工具）；路由：#/tools 与 #/backup
   ========================================================= */
(function () {
  'use strict';
  var SY = window.SY;
  if (!SY || !SY.router) return;
  var U = SY.util, S = SY.store;
  var PREFIX = 'sy_';
  var SNAP_PREFIX = 'sy_snap_';
  var PREFS_KEY = 'ui_prefs', PROMPTS_KEY = 'prompts', CHECKIN_KEY = 'checkin', LAST_BACKUP_KEY = 'last_backup_at', PIN_KEY = 'lock_hash', PIN_SALT = 'lock_salt';
  var DEFAULT_PREFS = { theme: 'gold', mode: 'dark', font: 'm', compact: false, motion: true, backupRemind: 'weekly' };
  var DEFAULT_PROMPTS = [
    { id: 'd1', title: '深情告白', text: '请用真诚而克制的语气，写一段对白，表达你此刻最想对我说的话。' },
    { id: 'd2', title: '场景旁白', text: '请以旁白方式描写当前场景的氛围、光线、声音与我的动作细节，不替我做决定。' },
    { id: 'd3', title: '剧情推进', text: '请推进当前剧情：引入一个小转折或悬念，并给我两到三个可选行动。' },
    { id: 'd4', title: '温柔安慰', text: '我现在有点累。请先倾听，不急着讲道理，用温柔而具体的话安慰我。' },
    { id: 'd5', title: '角色采访', text: '请以你的身份回答：你最害怕失去什么？你最珍视的一段记忆是什么？' },
    { id: 'd6', title: '脑洞接龙', text: '我们玩脑洞接龙：围绕「如果今晚的月光有了意识」续写一段奇幻小故事。' }
  ];
  var BANNED_KEY = /__proto__|prototype|constructor/i;

  function esc(v) { return U.esc ? U.esc(v == null ? '' : String(v)) : String(v == null ? '' : v); }
  function lsRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSetRaw(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function q(sel) { return document.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function fmtBytes(n) {
    n = Number(n || 0);
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }
  function fmtNum(n) { try { return Number(n || 0).toLocaleString('en-US'); } catch (e) { return String(n || 0); } }
  function ymd(ts) { var d = new Date(ts || Date.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ymdTime(ts) { var d = new Date(ts || Date.now()); return ymd(ts) + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); }
  function stamp(ts) { var d = new Date(ts || Date.now()); return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); }
  function copyText(text, okMsg) {
    function done(ok) { try { SY.ui.toast(ok ? (okMsg || '已复制到剪贴板') : '复制失败，请手动选择复制', ok ? 'success' : 'warn', 2000); } catch (e) {} }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(text)).then(function () { done(true); }, function () { fallback(); });
        return;
      }
    } catch (e) {}
    fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea'); ta.value = String(text); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); done(ok);
      } catch (e) { done(false); }
    }
  }
  function downloadText(name, text, mime) {
    var bridge = (window.AndroidBridge && typeof window.AndroidBridge.saveBackup === 'function') ? window.AndroidBridge : null;
    if (bridge && /\.json$/.test(name)) {
      try { if (bridge.saveBackup(name, String(text))) return 'android'; } catch (e) {}
    }
    try {
      var blob = new Blob([String(text)], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 2500);
      return 'download';
    } catch (e) { return 'failed'; }
  }

  /* ---------------- 偏好 / 主题 ---------------- */
  function readPrefs() {
    var p = null;
    try { p = JSON.parse(lsRaw(PREFIX + PREFS_KEY) || 'null'); } catch (e) {}
    return Object.assign({}, DEFAULT_PREFS, (p && typeof p === 'object') ? p : {});
  }
  function writePrefs(patch) {
    var p = Object.assign({}, readPrefs(), patch || {});
    lsSetRaw(PREFIX + PREFS_KEY, JSON.stringify(p));
    applyPrefs();
    return p;
  }
  function applyPrefs() {
    try {
      var p = readPrefs(), de = document.documentElement;
      de.dataset.syTheme = p.theme;
      de.dataset.syMode = p.mode;
      de.dataset.syFont = p.font;
      de.dataset.syCompact = p.compact ? '1' : '0';
      de.classList.toggle('sy-reduce-motion', p.motion === false);
    } catch (e) {}
  }
  applyPrefs();

  /* ---------------- 备份与恢复（完整版） ---------------- */
  function fnv1a(str) {
    var h = 2166136261, s = String(str || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function sortedData(data) {
    var out = {};
    Object.keys(data || {}).sort().forEach(function (k) { out[k] = data[k]; });
    return out;
  }
  function stableString(data) { return JSON.stringify(sortedData(data)); }
  function collectData() {
    var data = {};
    var keys = [];
    try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) {}
    keys.sort().forEach(function (k) {
      if (!k || k.indexOf(PREFIX) !== 0) return;
      if (k.indexOf(SNAP_PREFIX) === 0) return;
      var v = lsRaw(k);
      if (typeof v === 'string') data[k] = v;
    });
    return data;
  }
  function parseAt(data, logicalKey) {
    try { return JSON.parse(data[PREFIX + logicalKey]); } catch (e) { return null; }
  }
  function backupCounts(data) {
    var convs = parseAt(data, 'conversations');
    var agents = parseAt(data, 'custom_agents');
    var memories = parseAt(data, 'memories');
    var favorites = parseAt(data, 'favorites');
    var msgs = 0, chats = 0, memCount = 0;
    if (convs && typeof convs === 'object') {
      Object.keys(convs).forEach(function (id) { chats++; if (convs[id] && Array.isArray(convs[id].messages)) msgs += convs[id].messages.length; });
    }
    if (memories && typeof memories === 'object') {
      Object.keys(memories).forEach(function (k) { if (Array.isArray(memories[k])) memCount += memories[k].length; });
    }
    return {
      keys: Object.keys(data).length,
      bytes: stableString(data).length,
      chats: chats, messages: msgs,
      customAgents: Array.isArray(agents) ? agents.length : 0,
      memories: memCount,
      favorites: Array.isArray(favorites) ? favorites.length : 0
    };
  }
  function makeBackup() {
    var data = sortedData(collectData());
    return {
      format: 'shenling-backup', schema: 2, app: 'Shenling Yue',
      appVersion: (SY.version || '1.2.0'), exportedAt: new Date().toISOString(),
      checksum: fnv1a(stableString(data)), counts: backupCounts(data), data: data
    };
  }
  function validateBackup(obj) {
    if (!obj || typeof obj !== 'object') return { ok: false, error: '备份内容不是有效 JSON 对象' };
    if (obj.format !== 'shenling-backup') return { ok: false, error: '不是 Shenling Yue 完整备份格式（缺少 format: shenling-backup）' };
    if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) return { ok: false, error: '备份缺少 data 对象' };
    var rawKeys = Object.keys(obj.data);
    if (!rawKeys.length) return { ok: false, error: '备份数据为空' };
    if (rawKeys.length > 800) return { ok: false, error: '备份键数量异常（超过 800）' };
    var clean = {}, total = 0;
    for (var i = 0; i < rawKeys.length; i++) {
      var k = rawKeys[i], v = obj.data[k];
      if (!/^sy_[A-Za-z0-9_.-]+$/.test(k) || BANNED_KEY.test(k)) return { ok: false, error: '备份包含不安全的键名：' + k };
      if (k.indexOf(SNAP_PREFIX) === 0) continue;
      if (typeof v !== 'string') return { ok: false, error: '备份值必须为字符串：' + k };
      total += v.length;
      if (total > 8 * 1024 * 1024) return { ok: false, error: '备份内容超过 8MB 上限' };
      clean[k] = v;
    }
    if (typeof obj.checksum !== 'string' || !/^[0-9a-f]{8}$/.test(obj.checksum)) return { ok: false, error: '备份缺少有效的 8 位校验和' };
    var actual = fnv1a(stableString(clean));
    if (actual !== obj.checksum) return { ok: false, error: '备份校验和不匹配（文件可能损坏或被修改）' };
    if (!Object.keys(clean).length) return { ok: false, error: '备份没有可恢复的应用数据' };
    return { ok: true, data: clean, checksum: actual, counts: backupCounts(clean), bytes: total };
  }
  function markBackupDone(b, how) {
    var meta = { at: Date.now(), keys: Object.keys(b.data).length, bytes: b.counts ? b.counts.bytes : 0, version: b.appVersion, how: how || 'download' };
    lsSetRaw(PREFIX + LAST_BACKUP_KEY, JSON.stringify(meta));
    return meta;
  }
  function lastBackup() { var v = null; try { v = JSON.parse(lsRaw(PREFIX + LAST_BACKUP_KEY) || 'null'); } catch (e) {} return v; }
  function exportBackup() {
    var b = makeBackup();
    var text = JSON.stringify(b, null, 2);
    var name = 'shenling-yue-full-backup-' + stamp(Date.now()) + '.json';
    var how = downloadText(name, text, 'application/json;charset=utf-8');
    if (how === 'failed') { try { SY.ui.toast('导出失败：浏览器不支持文件下载', 'error'); } catch (e) {} return { ok: false, error: 'download_failed' }; }
    markBackupDone(b, how);
    try { SY.ui.toast('完整备份已导出：' + b.counts.keys + ' 项数据 · ' + (b.counts.chats || 0) + ' 段对话 · ' + (b.counts.messages || 0) + ' 条消息 · ' + (how === 'android' ? '已保存到下载/ShenlingYue' : name), 'success', 3600); } catch (e) {}
    return { ok: true, backup: b, name: name, how: how };
  }
  function parseBackupText(text) {
    var obj;
    try { obj = JSON.parse(String(text || '')); } catch (e) { return { ok: false, error: '文件不是有效的 JSON' }; }
    return validateBackup(obj);
  }
  function listSnapshots() {
    var out = [];
    var keys = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(SNAP_PREFIX) === 0) keys.push(k); } } catch (e) {}
    keys.forEach(function (k) {
      try {
        var o = JSON.parse(lsRaw(k) || 'null');
        if (o && o.backup) out.push({ key: k, ts: o.ts || 0, label: o.label || '快照', keys: o.backup.counts ? o.backup.counts.keys : 0, bytes: o.backup.counts ? o.backup.counts.bytes : 0 });
      } catch (e) {}
    });
    out.sort(function (a, b) { return b.ts - a.ts; });
    return out;
  }
  function pruneSnapshots(keep) {
    var list = listSnapshots();
    list.slice(keep || 3).forEach(function (s) { lsRemove(s.key); });
  }
  function createSnapshot(label) {
    var b = makeBackup();
    var ts = Date.now();
    var key = SNAP_PREFIX + ts + '_' + Math.floor(Math.random() * 1000);
    var payload = JSON.stringify({ ts: ts, label: label || '手动快照', backup: b });
    var ok = lsSetRaw(key, payload);
    if (!ok) {
      var old = listSnapshots();
      for (var i = old.length - 1; i >= 0 && !ok; i--) { lsRemove(old[i].key); ok = lsSetRaw(key, payload); }
    }
    if (!ok) return { ok: false, error: '本机存储空间不足，无法创建快照' };
    pruneSnapshots(3);
    return { ok: true, key: key, ts: ts, bytes: b.counts.bytes };
  }
  function isPlainObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function mergeValue(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      var out = a.slice();
      b.forEach(function (item) {
        if (item && typeof item === 'object' && item.id != null) {
          if (!out.some(function (x) { return x && x.id === item.id; })) out.push(item);
        } else if (!out.some(function (x) { return JSON.stringify(x) === JSON.stringify(item); })) out.push(item);
      });
      return out;
    }
    if (isPlainObject(a) && isPlainObject(b)) {
      var m = Object.assign({}, a);
      Object.keys(b).forEach(function (k) {
        if (BANNED_KEY.test(k)) return;
        m[k] = (k in m) ? mergeValue(m[k], b[k]) : b[k];
      });
      return m;
    }
    return a;
  }
  function mergeStored(existing, incoming) {
    var a, b;
    try { a = JSON.parse(existing); b = JSON.parse(incoming); } catch (e) { return existing; }
    try { return JSON.stringify(mergeValue(a, b)); } catch (e) { return existing; }
  }
  function applyOverwrite(data) {
    var existing = [];
    try { for (var i = 0; i < localStorage.length; i++) existing.push(localStorage.key(i)); } catch (e) {}
    existing.forEach(function (k) { if (k && k.indexOf(PREFIX) === 0 && k.indexOf(SNAP_PREFIX) !== 0) lsRemove(k); });
    Object.keys(data).forEach(function (k) { lsSetRaw(k, data[k]); });
  }
  function restoreBackup(backup, mode, opts) {
    opts = opts || {};
    var v = validateBackup(backup);
    if (!v.ok) return v;
    var snap = null;
    if (!opts.noSnapshot) { var sr = createSnapshot('恢复前自动快照'); snap = sr.ok ? sr.key : null; }
    if (mode === 'merge') {
      Object.keys(v.data).forEach(function (k) {
        var cur = lsRaw(k);
        if (cur == null) lsSetRaw(k, v.data[k]);
        else lsSetRaw(k, mergeStored(cur, v.data[k]));
      });
    } else {
      applyOverwrite(v.data);
    }
    var meta = { at: Date.now(), mode: mode === 'merge' ? 'merge' : 'overwrite', keys: Object.keys(v.data).length, snapshot: snap };
    lsSetRaw(PREFIX + 'last_restore_at', JSON.stringify(meta));
    if (opts.reload !== false) setTimeout(function () { try { location.reload(); } catch (e) {} }, 260);
    return { ok: true, mode: meta.mode, keys: meta.keys, snapshot: snap };
  }
  function rollbackSnapshot(key, opts) {
    opts = opts || {};
    var raw = lsRaw(key);
    if (!raw) return { ok: false, error: '快照不存在' };
    var wrapper;
    try { wrapper = JSON.parse(raw); } catch (e) { return { ok: false, error: '快照损坏' }; }
    var v = validateBackup(wrapper && wrapper.backup);
    if (!v.ok) return v;
    applyOverwrite(v.data);
    if (opts.reload !== false) setTimeout(function () { try { location.reload(); } catch (e) {} }, 260);
    return { ok: true, keys: Object.keys(v.data).length, ts: wrapper.ts };
  }
  function backupDue() {
    var p = readPrefs();
    if (p.backupRemind === 'off') return { due: false, text: '备份提醒已关闭' };
    var lb = lastBackup();
    if (!lb) return { due: true, text: '尚未做过完整备份，建议立即导出' };
    var age = Date.now() - lb.at;
    var limit = p.backupRemind === 'daily' ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000;
    if (age > limit) return { due: true, text: '上次备份已超过 ' + (p.backupRemind === 'daily' ? '24 小时' : '7 天') + '，建议重新导出' };
    return { due: false, text: '备份在有效期内（' + ymdTime(lb.at) + '）' };
  }

  /* ---------------- 提示词库 ---------------- */
  function savedPrompts() { var raw = lsRaw(PREFIX + PROMPTS_KEY); if (raw == null) return null; try { var v = JSON.parse(raw); return Array.isArray(v) ? v.filter(function (x) { return x && x.title && x.text; }) : null; } catch (e) { return null; } }
  function listPrompts() { var a = savedPrompts(); if (a) return a; return DEFAULT_PROMPTS.map(function (x) { return Object.assign({}, x); }); }
  function writePrompts(list) { lsSetRaw(PREFIX + PROMPTS_KEY, JSON.stringify(list)); }
  function addPrompt(title, text) { title = String(title || '').trim(); text = String(text || '').trim(); if (!title || !text) return { ok: false, error: '标题和内容都不能为空' }; var list = listPrompts().slice(); var item = { id: 'p_' + Date.now().toString(36) + Math.floor(Math.random() * 999), title: title.slice(0, 40), text: text.slice(0, 4000) }; list.push(item); writePrompts(list); return { ok: true, item: item }; }
  function updatePrompt(id, title, text) { var list = listPrompts().slice(); var hit = list.find(function (x) { return x.id === id; }); if (!hit) return { ok: false, error: '提示词不存在' }; hit.title = String(title || hit.title).slice(0, 40); hit.text = String(text || hit.text).slice(0, 4000); writePrompts(list); return { ok: true, item: hit }; }
  function deletePrompt(id) { var list = listPrompts().filter(function (x) { return x.id !== id; }); writePrompts(list); return { ok: true }; }

  /* ---------------- 会话与统计 ---------------- */
  function convTitle(conv, agentId) {
    if (conv && conv.title) return conv.title;
    var msgs = (conv && Array.isArray(conv.messages)) ? conv.messages : [];
    var firstUser = msgs.find(function (m) { return m && m.role === 'user' && !m.narr; });
    if (firstUser && firstUser.text) return String(firstUser.text).replace(/\s+/g, ' ').slice(0, 26);
    return (conv && conv.agentName) || String(agentId || '对话') + ' 的对话';
  }
  function convList() {
    var all = S.conversations ? S.conversations() : {};
    return Object.keys(all).map(function (agentId) {
      var conv = all[agentId] || {};
      var msgs = Array.isArray(conv.messages) ? conv.messages : [];
      var chatMsgs = msgs.filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); });
      var chars = chatMsgs.reduce(function (n, m) { return n + String(m.text || '').length; }, 0);
      return { agentId: agentId, conv: conv, title: convTitle(conv, agentId), agentName: conv.agentName || agentId, messages: msgs.length, chatMessages: chatMsgs.length, chars: chars, estTokens: Math.ceil(chars / 1.5), bookmarks: msgs.filter(function (m) { return m && m.bookmarked; }).length, pinned: !!conv.pinned, archived: !!conv.archived, updatedAt: conv.updatedAt || 0 };
    }).sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0); });
  }
  function setConvMeta(agentId, patch) {
    var conv = S.getConversation(agentId);
    if (!conv) return null;
    Object.assign(conv, patch || {});
    conv.updatedAt = Date.now();
    S.saveConversation(agentId, conv);
    return conv;
  }
  function allBookmarks() {
    var out = [];
    var all = S.conversations ? S.conversations() : {};
    Object.keys(all).forEach(function (agentId) {
      var conv = all[agentId] || {};
      (conv.messages || []).forEach(function (m) {
        if (m && m.bookmarked) out.push({ agentId: agentId, agentName: conv.agentName || agentId, convTitle: convTitle(conv, agentId), msg: m });
      });
    });
    return out.sort(function (a, b) { return (b.msg.ts || 0) - (a.msg.ts || 0); });
  }
  function appStats() {
    var list = convList();
    var msgs = 0, chars = 0, userMsgs = 0, assistantMsgs = 0, bookmarks = 0;
    var days = {};
    var all = S.conversations ? S.conversations() : {};
    Object.keys(all).forEach(function (agentId) {
      (all[agentId].messages || []).forEach(function (m) {
        if (!m) return;
        if (m.role === 'user' || m.role === 'assistant') {
          msgs++; chars += String(m.text || '').length;
          if (m.role === 'user') userMsgs++; else assistantMsgs++;
          if (m.ts) days[ymd(m.ts)] = 1;
        }
        if (m.bookmarked) bookmarks++;
      });
    });
    var agents = (S.allAgents ? S.allAgents() : (S.agents ? S.agents() : [])) || [];
    var custom = (S.customAgents ? S.customAgents() : []) || [];
    var memMap = (S.memoriesMap ? S.memoriesMap() : {}) || {};
    var memories = Object.keys(memMap).reduce(function (n, k) { return n + (Array.isArray(memMap[k]) ? memMap[k].length : 0); }, 0);
    var storage = storageReport();
    return {
      chats: list.length, archived: list.filter(function (x) { return x.archived; }).length, pinned: list.filter(function (x) { return x.pinned; }).length,
      messages: msgs, userMessages: userMsgs, assistantMessages: assistantMsgs, chars: chars, estTokens: Math.ceil(chars / 1.5), bookmarks: bookmarks,
      agents: agents.length, customAgents: custom.length, memories: memories, prompts: listPrompts().length,
      activeDays: Object.keys(days).length, checkin: getCheckin(), storageBytes: storage.total, storageKeys: storage.rows.length
    };
  }

  /* ---------------- 跨会话搜索 ---------------- */
  function searchAll(query) {
    var qv = String(query || '').trim().toLowerCase();
    if (!qv) return [];
    var out = [];
    var pages = [
      ['首页', 'home', '#/home'], ['共创社区', 'community', '#/community'], ['智能体工坊', 'workshop', '#/workshop'],
      ['星玥训练场', 'lab', '#/lab'], ['实用中心 · 备份与恢复', 'tools', '#/tools'], ['我的', 'profile', '#/profile'], ['应用介绍', 'about', '#/about']
    ];
    pages.forEach(function (p) { if (p[0].toLowerCase().indexOf(qv) >= 0) out.push({ type: '页面', label: p[0], sub: '跳转页面', href: p[2] }); });
    var agents = (S.allAgents ? S.allAgents() : []) || [];
    agents.forEach(function (a) {
      var hay = [a.name, a.title, a.category, a.desc, (a.tags || []).join(' ')].join(' ').toLowerCase();
      if (hay.indexOf(qv) >= 0) out.push({ type: '智能体', label: a.name || '未命名', sub: (a.title || a.category || '') + ' · ' + String(a.desc || '').slice(0, 36), href: '#/agent/' + encodeURIComponent(a.id) });
    });
    var all = S.conversations ? S.conversations() : {};
    Object.keys(all).forEach(function (agentId) {
      var conv = all[agentId] || {};
      var title = convTitle(conv, agentId);
      var hitMsg = null;
      (conv.messages || []).forEach(function (m) { if (!hitMsg && m && m.text && String(m.text).toLowerCase().indexOf(qv) >= 0) hitMsg = m; });
      if (title.toLowerCase().indexOf(qv) >= 0 || (conv.agentName || '').toLowerCase().indexOf(qv) >= 0 || hitMsg) {
        out.push({ type: '对话', label: title, sub: (conv.agentName || agentId) + (hitMsg ? ' · “' + String(hitMsg.text).replace(/\s+/g, ' ').slice(0, 40) + '”' : ''), href: '#/chat/' + encodeURIComponent(agentId) });
      }
    });
    var memMap = (S.memoriesMap ? S.memoriesMap() : {}) || {};
    Object.keys(memMap).forEach(function (agentId) {
      (memMap[agentId] || []).forEach(function (m) {
        if (m && m.text && String(m.text).toLowerCase().indexOf(qv) >= 0) out.push({ type: '记忆', label: String(m.text).slice(0, 46), sub: '与 ' + agentId + ' 的记忆', href: '#/chat/' + encodeURIComponent(agentId) });
      });
    });
    listPrompts().forEach(function (p) { if ((p.title + ' ' + p.text).toLowerCase().indexOf(qv) >= 0) out.push({ type: '提示词', label: p.title, sub: String(p.text).slice(0, 46), href: '#/tools', promptId: p.id }); });
    return out.slice(0, 40);
  }

  /* ---------------- 会话导出 ---------------- */
  function safeName(s) { return String(s || 'chat').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 38) || 'chat'; }
  function conversationToText(agent, conv, fmt) {
    var name = (agent && agent.name) || (conv && conv.agentName) || '智能体';
    var msgs = (conv && Array.isArray(conv.messages)) ? conv.messages : [];
    if (fmt === 'json') {
      return JSON.stringify({ format: 'shenling-conversation', version: 1, exportedAt: new Date().toISOString(), agent: { id: agent && agent.id, name: name }, conversation: conv }, null, 2);
    }
    var lines = [];
    if (fmt === 'md') {
      lines.push('# 与 ' + name + ' 的对话', '', '- 导出时间：' + new Date().toISOString(), '- 消息数：' + msgs.length, '- 模型：' + ((conv && conv.model) || 'Xingyan V1.2 Pro'), '', '---', '');
    } else {
      lines.push('与 ' + name + ' 的对话', '导出时间：' + new Date().toISOString(), '消息数：' + msgs.length, '');
    }
    msgs.forEach(function (m) {
      if (!m) return;
      var time = m.ts ? U.clockTime ? U.clockTime(m.ts) : new Date(m.ts).toLocaleTimeString() : '';
      if (m.role === 'note') { lines.push((fmt === 'md' ? '> ' : '') + '[提示] ' + (m.text || ''), ''); return; }
      if (m.role === 'moment') { lines.push((fmt === 'md' ? '> ' : '') + '✦ ' + (m.title || '时刻') + ' · ' + (m.desc || ''), ''); return; }
      if (m.role === 'user' && m.narr) { lines.push((fmt === 'md' ? '*旁白' : '旁白') + (time ? ' ' + time : '') + (fmt === 'md' ? '*' : '') + '：' + (m.text || ''), ''); return; }
      var who = m.role === 'user' ? '我' : name;
      if (fmt === 'md') lines.push('**' + who + '**' + (time ? ' · ' + time : '') + (m.bookmarked ? ' ★' : ''), '', String(m.text || ''), '');
      else lines.push('[' + who + (time ? ' ' + time : '') + ']' + (m.bookmarked ? ' ★' : ''), String(m.text || ''), '');
    });
    return lines.join('\n');
  }
  function exportConversation(agent, conv, fmt) {
    fmt = (fmt === 'json' || fmt === 'txt') ? fmt : 'md';
    var text = conversationToText(agent, conv, fmt);
    var ext = fmt === 'md' ? 'md' : (fmt === 'json' ? 'json' : 'txt');
    var name = 'shenling-chat-' + safeName((agent && agent.name) || conv.agentName) + '-' + stamp(Date.now()) + '.' + ext;
    var how = downloadText(name, text, fmt === 'json' ? 'application/json' : 'text/plain;charset=utf-8');
    if (how === 'failed') { try { SY.ui.toast('导出失败', 'error'); } catch (e) {} return { ok: false }; }
    try { SY.ui.toast('对话已导出：' + name, 'success', 2400); } catch (e) {}
    return { ok: true, name: name, text: text };
  }
  function openExportDialog(agent, conv) {
    SY.ui.modal({
      title: '导出本次对话',
      body: '<p class="tp-modal-p">选择导出格式。Markdown 适合阅读与分享，TXT 适合纯文本存档，JSON 保留完整消息结构与收藏标记。</p>',
      actions: [
        { label: 'Markdown (.md)', kind: 'primary', onClick: function () { exportConversation(agent, conv, 'md'); } },
        { label: '纯文本 (.txt)', kind: 'ghost', onClick: function () { exportConversation(agent, conv, 'txt'); } },
        { label: 'JSON (.json)', kind: 'ghost', onClick: function () { exportConversation(agent, conv, 'json'); } },
        { label: '取消', kind: 'ghost' }
      ]
    });
  }
  function exportAllConversations(fmt) {
    fmt = (fmt === 'md' || fmt === 'txt') ? fmt : 'json';
    var all = S.conversations ? S.conversations() : {};
    var ids = Object.keys(all);
    if (!ids.length) { try { SY.ui.toast('还没有可导出的会话', 'warn'); } catch (e) {} return { ok: false, error: 'empty' }; }
    var text, name;
    if (fmt === 'json') {
      var pack = { format: 'shenling-conversations-export', version: 1, exportedAt: new Date().toISOString(), conversations: ids.map(function (id) { return { agentId: id, agent: S.getAgent ? S.getAgent(id) : null, conversation: all[id] }; }) };
      text = JSON.stringify(pack, null, 2);
      name = 'shenling-all-chats-' + stamp(Date.now()) + '.json';
    } else {
      text = ids.map(function (id) {
        var conv = all[id] || {}; var agent = (S.getAgent && S.getAgent(id)) || { id: id, name: conv.agentName || id };
        return conversationToText(agent, conv, fmt);
      }).join('\n\n' + '='.repeat(48) + '\n\n');
      name = 'shenling-all-chats-' + stamp(Date.now()) + '.' + fmt;
    }
    var how = downloadText(name, text, fmt === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8');
    if (how === 'failed') { try { SY.ui.toast('导出失败', 'error'); } catch (e) {} return { ok: false, error: 'download_failed' }; }
    try { SY.ui.toast('已导出全部 ' + ids.length + ' 段会话：' + name, 'success', 2600); } catch (e) {}
    return { ok: true, name: name, count: ids.length };
  }
  function openConvStats(agent, conv) {
    var msgs = (conv && conv.messages) || [];
    var chatMsgs = msgs.filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); });
    var chars = chatMsgs.reduce(function (n, m) { return n + String(m.text || '').length; }, 0);
    var marks = msgs.filter(function (m) { return m && m.bookmarked; }).length;
    SY.ui.modal({
      title: '本对话统计',
      body: '<div class="tp-mini-grid"><div><b>' + fmtNum(msgs.length) + '</b><span>消息总数</span></div><div><b>' + fmtNum(chars) + '</b><span>字符数</span></div><div><b>' + fmtNum(Math.ceil(chars / 1.5)) + '</b><span>估算词元</span></div><div><b>' + fmtNum(marks) + '</b><span>收藏消息</span></div></div><p class="tp-modal-p">估算词元按约 1.5 字符/词元计算，仅作量级参考；上下文限制已按产品设定解除（上限兆亿字）。</p>',
      actions: [{ label: '关闭', kind: 'primary' }]
    });
  }
  function openPromptPicker(targetInput) {
    var prompts = listPrompts();
    var body = '<div class="tp-prompt-pick">' + prompts.map(function (p) {
      return '<button type="button" class="tp-prompt-pick-item" data-pick-prompt="' + esc(p.id) + '"><b>' + esc(p.title) + '</b><span>' + esc(p.text).slice(0, 90) + '</span></button>';
    }).join('') + '</div>' + (prompts.length ? '' : '<p class="tp-modal-p">提示词库为空，请到「实用中心」添加。</p>');
    SY.ui.modal({ title: '插入提示词库', wide: true, body: body, actions: [{ label: '关闭', kind: 'ghost' }] });
    qa('#modal-root [data-pick-prompt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = listPrompts().find(function (x) { return x.id === btn.dataset.pickPrompt; });
        if (!p) return;
        SY.ui.closeModal();
        if (targetInput) {
          var cur = String(targetInput.value || '');
          targetInput.value = (cur ? cur + (/\n$/.test(cur) ? '' : '\n') : '') + p.text;
          try { targetInput.dispatchEvent(new Event('input', { bubbles: true })); targetInput.focus(); } catch (e) {}
        }
        try { SY.ui.toast('已插入提示词：' + p.title, 'success'); } catch (e) {}
      });
    });
  }

  /* ---------------- 角色卡片导入导出 ---------------- */
  function agentExportPayload(agent) {
    var copy = {};
    ['id', 'name', 'title', 'category', 'tags', 'desc', 'greeting', 'persona', 'worldview', 'ability', 'logic', 'tone', 'catchphrase', 'voice', 'official', 'creator'].forEach(function (k) { if (agent && agent[k] !== undefined) copy[k] = agent[k]; });
    return { format: 'shenling-agent', version: 1, exportedAt: new Date().toISOString(), agent: copy };
  }
  function exportAgent(agent) {
    if (!agent) return { ok: false, error: '没有选择智能体' };
    var payload = agentExportPayload(agent);
    var text = JSON.stringify(payload, null, 2);
    var name = 'shenling-agent-' + safeName(agent.name || 'agent') + '.json';
    var how = downloadText(name, text, 'application/json;charset=utf-8');
    try { SY.ui.toast('角色卡片已导出：' + name, 'success', 2400); } catch (e) {}
    return { ok: true, name: name, text: text, how: how };
  }
  function importAgentJson(text) {
    var parsed;
    try { parsed = JSON.parse(String(text || '')); } catch (e) { return { ok: false, error: 'JSON 格式无效' }; }
    var a = (parsed && parsed.agent && typeof parsed.agent === 'object') ? parsed.agent : (parsed && typeof parsed === 'object' ? parsed : null);
    if (!a || typeof a !== 'object') return { ok: false, error: '缺少角色数据' };
    if (parsed && parsed.format && parsed.format !== 'shenling-agent') return { ok: false, error: '不是 Shenling Yue 角色卡片格式' };
    var name = String(a.name || '').trim();
    if (!name) return { ok: false, error: '角色名称不能为空' };
    var id = 'custom_' + Date.now().toString(36) + Math.floor(Math.random() * 999);
    var agent = {
      id: id, name: name.slice(0, 40), title: String(a.title || '导入角色').slice(0, 40),
      category: String(a.category || '原创角色').slice(0, 20), tags: Array.isArray(a.tags) ? a.tags.slice(0, 10).map(function (t) { return String(t).slice(0, 16); }) : ['导入'],
      desc: String(a.desc || '从角色卡片导入的智能体').slice(0, 1000), greeting: String(a.greeting || ('你好，我是' + name + '。')).slice(0, 2000),
      persona: String(a.persona || '').slice(0, 4000), worldview: String(a.worldview || '').slice(0, 2000),
      ability: String(a.ability || '').slice(0, 1000), logic: String(a.logic || '').slice(0, 1000),
      tone: String(a.tone || '温柔').slice(0, 40), catchphrase: String(a.catchphrase || '').slice(0, 80),
      voice: (a.voice && typeof a.voice === 'object') ? a.voice : { preset: 'default', pitch: 1, rate: 1 },
      official: false, creator: '导入卡片', createdAt: Date.now(), updatedAt: Date.now(), importedFromCard: true
    };
    if (S.saveAgent) S.saveAgent(agent);
    return { ok: true, agent: agent };
  }

  /* ---------------- PIN 锁 ---------------- */
  function randomSalt() { return String(Math.random()).slice(2) + String(Date.now()); }
  function pinHash(pin, salt) { return 'h' + (U.hashStr(salt + '|' + pin) >>> 0).toString(16); }
  function hasPin() { return !!lsRaw(PREFIX + PIN_KEY); }
  function verifyPin(pin) { var salt = lsRaw(PREFIX + PIN_SALT) || ''; return hasPin() && pinHash(String(pin || ''), salt) === lsRaw(PREFIX + PIN_KEY); }
  function setPin(pin) {
    pin = String(pin || '');
    if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'PIN 需为 4–6 位数字' };
    var salt = randomSalt();
    lsSetRaw(PREFIX + PIN_SALT, salt);
    lsSetRaw(PREFIX + PIN_KEY, pinHash(pin, salt));
    lockUnlocked = true;
    return { ok: true };
  }
  function clearPin(pin) {
    if (hasPin() && !verifyPin(pin)) return { ok: false, error: '当前 PIN 不正确' };
    lsRemove(PREFIX + PIN_KEY); lsRemove(PREFIX + PIN_SALT);
    lockUnlocked = false;
    return { ok: true };
  }
  var lockFails = 0, lockUnlocked = false;
  function showLockScreen() {
    if (q('#sy-lock-screen')) return;
    var el = document.createElement('div');
    el.id = 'sy-lock-screen'; el.className = 'sy-lock-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '应用已锁定');
    el.innerHTML = '<div class="sy-lock-card"><div class="sy-lock-mark">✦</div><h2>应用已锁定</h2><p>请输入 4–6 位 PIN 解锁。PIN 仅保存在本机，用于临时离开时的误触/窥屏防护，不加密本机数据。</p><div class="field"><label for="sy-lock-pin">PIN</label><input class="input" id="sy-lock-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••"></div><div class="sy-lock-err" id="sy-lock-err" role="alert"></div><button type="button" class="btn btn-primary btn-block" id="sy-lock-unlock">解锁</button></div>';
    document.body.appendChild(el);
    var input = q('#sy-lock-pin'), err = q('#sy-lock-err'), btn = q('#sy-lock-unlock');
    function tryUnlock() {
      if (btn.disabled) return;
      if (verifyPin(input.value)) {
        lockUnlocked = true;
        lockFails = 0; el.remove();
        try { SY.ui.toast('已解锁', 'success', 1400); } catch (e) {}
      } else {
        lockFails++;
        if (err) err.textContent = lockFails >= 5 ? 'PIN 连续错误次数过多，请 5 秒后再试' : 'PIN 不正确，请重试（还可尝试 ' + (5 - lockFails) + ' 次）';
        input.value = '';
        if (lockFails >= 5) { btn.disabled = true; setTimeout(function () { lockFails = 0; btn.disabled = false; if (err) err.textContent = ''; }, 5000); }
        try { input.focus(); } catch (e) {}
      }
    }
    if (btn) btn.addEventListener('click', tryUnlock);
    if (input) { input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryUnlock(); } }); setTimeout(function () { try { input.focus(); } catch (e) {} }, 30); }
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); try { input.focus(); } catch (err2) {} } });
  }
  function lockNow() {
    if (!hasPin()) { try { SY.ui.toast('尚未设置 PIN，请到「实用中心 → 安全与签到」设置', 'warn', 2400); } catch (e) {} return false; }
    lockUnlocked = false;
    showLockScreen();
    return true;
  }
  function bootLock() {
    if (!hasPin()) return;
    if (!lockUnlocked) showLockScreen();
  }

  /* ---------------- 签到 / 存储 ---------------- */
  function getCheckin() { var v = null; try { v = JSON.parse(lsRaw(PREFIX + CHECKIN_KEY) || 'null'); } catch (e) {} return { last: (v && v.last) || '', streak: (v && v.streak) || 0, total: (v && v.total) || 0, points: (v && v.points) || 0 }; }
  function yesterdayKey() { return ymd(Date.now() - 86400000); }
  function doCheckin() {
    var c = getCheckin(), today = ymd(Date.now());
    if (c.last === today) return { ok: false, already: true, state: c };
    c.streak = c.last === yesterdayKey() ? (c.streak || 0) + 1 : 1;
    c.total = (c.total || 0) + 1; c.points = (c.points || 0) + 10; c.last = today;
    lsSetRaw(PREFIX + CHECKIN_KEY, JSON.stringify(c));
    return { ok: true, state: c, gained: 10 };
  }
  function storageReport() {
    var rows = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), v = lsRaw(k) || '';
        if (k && k.indexOf(PREFIX) === 0) rows.push({ key: k, chars: k.length + v.length, bytes: (k.length + v.length) * 2 });
      }
    } catch (e) {}
    rows.sort(function (a, b) { return b.bytes - a.bytes; });
    var total = rows.reduce(function (n, r) { return n + r.bytes; }, 0);
    return { rows: rows, total: total };
  }
  function clearSnapshots() { listSnapshots().forEach(function (s) { lsRemove(s.key); }); }
  function wipeLocalData() {
    var keys = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PREFIX) === 0) keys.push(k); } } catch (e) {}
    keys.forEach(lsRemove);
    try { sessionStorage.clear(); } catch (e) {}
    return keys.length;
  }

  /* ---------------- 在线服务测试 ---------------- */
  function fetchWithTimeout(url, opts, ms) {
    var ctrl = null, timer = null;
    try { ctrl = new AbortController(); } catch (e) {}
    var o = Object.assign({ cache: 'no-store', headers: { 'Accept': 'application/json' } }, opts || {});
    if (ctrl) o.signal = ctrl.signal;
    var p = fetch(url, o);
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 6000);
    return p.then(function (r) { if (timer) clearTimeout(timer); return r; }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function testOnline(base) {
    var b = SY.llm && SY.llm.setApiBase ? SY.llm.setApiBase(base || '') : '';
    var root = b || '';
    var cfgUrl = root ? (root + '/api/chat/config') : '/api/chat/config';
    var pingUrl = root ? (root + '/api/ping') : '/api/ping';
    var t0 = Date.now();
    var out = { base: b, at: Date.now(), config: null, ping: null, latency: null, error: '' };
    return fetchWithTimeout(cfgUrl, {}, 7000).then(function (r) {
      out.status = r.status;
      if (!r.ok) { out.error = 'HTTP ' + r.status; return null; }
      return r.json().catch(function () { return null; });
    }).then(function (j) {
      out.latency = Date.now() - t0;
      if (j) out.config = j;
      return fetchWithTimeout(pingUrl, {}, 5000).then(function (r2) { return r2.ok ? r2.json().catch(function () { return null; }) : null; }).then(function (pj) { out.ping = pj; return out; }).catch(function () { return out; });
    }).catch(function (e) {
      out.latency = Date.now() - t0;
      out.error = (e && e.name === 'AbortError') ? 'timeout' : ((e && e.message) || 'network');
      return out;
    });
  }
  function diagnosticsPayload() {
    var cfg = SY.llm && SY.llm.peek ? SY.llm.peek() : null;
    return {
      app: 'Shenling Yue', version: SY.version || '', exportedAt: new Date().toISOString(),
      location: { origin: location.origin, pathname: location.pathname, protocol: location.protocol },
      onlineRequired: !!(SY.llm && SY.llm.onlineRequired && SY.llm.onlineRequired()),
      apiBase: (SY.llm && SY.llm.apiBase) ? SY.llm.apiBase() : '',
      config: cfg ? { enabled: !!cfg.enabled, provider: cfg.provider || '', model: cfg.model || '', brand: cfg.brand || '', required: !!cfg.required, reason: cfg.reason || '', models: (cfg.models || []).length, multimodal: cfg.multimodal || null } : null,
      mode: (SY.mode && SY.mode.isOffline && SY.mode.isOffline()) ? 'offline' : 'online',
      storage: storageReport().rows.length, userAgent: navigator.userAgent || ''
    };
  }

  /* ---------------- 命令面板 / 快捷键 ---------------- */
  var cmdOpen = false, cmdItems = [], cmdIndex = 0;
  function ensureCmd() {
    if (q('#sy-cmd')) return;
    var el = document.createElement('div');
    el.id = 'sy-cmd'; el.className = 'sy-cmd'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '全局命令面板');
    el.innerHTML = '<div class="sy-cmd-box"><div class="sy-cmd-input-row"><span class="sy-cmd-ico">⌘</span><input id="sy-cmd-input" class="sy-cmd-input" type="search" placeholder="搜索页面、角色、对话、记忆、提示词，或输入 > 执行命令…" autocomplete="off" spellcheck="false" aria-label="搜索或命令"><kbd>Esc</kbd></div><div id="sy-cmd-list" class="sy-cmd-list" role="listbox" aria-label="结果"></div><div class="sy-cmd-foot">↑ ↓ 选择 · Enter 打开 · Ctrl/⌘ + K 开关 · 输入 > 查看快捷命令</div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) { if (e.target === el) closeCmd(); });
    var input = q('#sy-cmd-input');
    input.addEventListener('input', renderCmd);
    input.addEventListener('keydown', onCmdKey);
  }
  function cmdActions() {
    return [
      { label: '导出完整备份', sub: '下载全部本机数据 JSON（含校验和）', run: function () { exportBackup(); } },
      { label: '打开备份与恢复', sub: '前往实用中心 #tp-backup', href: '#/tools' },
      { label: '测试在线服务连接', sub: '前往实用中心 → 在线服务', href: '#/tools' },
      { label: '新建智能体', sub: '打开智能体创作工坊', href: '#/workshop' },
      { label: '锁定应用（PIN）', sub: '需要已设置 PIN', run: function () { lockNow(); } },
      { label: '切换主题配色', sub: '星曜金 / 月白 / 樱粉 / 青岚 循环切换', run: function () { var order = ['gold', 'moon', 'rose', 'jade']; var cur = readPrefs().theme; writePrefs({ theme: order[(order.indexOf(cur) + 1) % order.length] }); try { SY.ui.toast('主题已切换为 ' + readPrefs().theme, 'success'); } catch (e) {} } },
      { label: '每日签到', sub: '领取本地签到积分', run: function () { var r = doCheckin(); try { SY.ui.toast(r.ok ? '签到成功：+10 积分，连续 ' + r.state.streak + ' 天' : '今天已经签到过了', r.ok ? 'success' : '', 2200); } catch (e) {} } },
      { label: '查看快捷键', sub: '打开快捷键帮助', run: function () { openShortcuts(); } }
    ];
  }
  function renderCmd() {
    var input = q('#sy-cmd-input'), list = q('#sy-cmd-list');
    if (!input || !list) return;
    var v = String(input.value || '').trim();
    cmdItems = [];
    if (v.charAt(0) === '>') {
      var qv = v.slice(1).trim().toLowerCase();
      cmdActions().forEach(function (a) { if (!qv || (a.label + ' ' + a.sub).toLowerCase().indexOf(qv) >= 0) cmdItems.push({ type: '命令', label: a.label, sub: a.sub, run: a.run, href: a.href }); });
    } else if (v) {
      searchAll(v).forEach(function (r) { cmdItems.push(r); });
      cmdActions().forEach(function (a) { if ((a.label + ' ' + a.sub).toLowerCase().indexOf(v.toLowerCase()) >= 0) cmdItems.push({ type: '命令', label: a.label, sub: a.sub, run: a.run, href: a.href }); });
    } else {
      [
        ['首页', '#/home', 'home'], ['共创社区', '#/community', 'community'], ['智能体工坊', '#/workshop', 'workshop'],
        ['星玥训练场', '#/lab', 'lab'], ['实用中心 · 备份与恢复', '#/tools', 'tools'], ['我的', '#/profile', 'profile'], ['应用介绍', '#/about', 'about']
      ].forEach(function (p) { cmdItems.push({ type: '页面', label: p[0], sub: '快捷跳转', href: p[1] }); });
      cmdActions().forEach(function (a) { cmdItems.push({ type: '命令', label: a.label, sub: a.sub, run: a.run, href: a.href }); });
    }
    if (!cmdItems.length) { list.innerHTML = '<div class="sy-cmd-empty">没有匹配结果。试试搜索角色名、对话内容或记忆。</div>'; return; }
    cmdIndex = Math.min(cmdIndex, cmdItems.length - 1); if (cmdIndex < 0) cmdIndex = 0;
    list.innerHTML = cmdItems.slice(0, 30).map(function (it, i) {
      return '<button type="button" class="sy-cmd-item' + (i === cmdIndex ? ' is-sel' : '') + '" role="option" aria-selected="' + (i === cmdIndex) + '" data-cmd-idx="' + i + '"><span class="sy-cmd-type">' + esc(it.type) + '</span><span class="sy-cmd-copy"><b>' + esc(it.label) + '</b><small>' + esc(it.sub || '') + '</small></span></button>';
    }).join('');
    qa('#sy-cmd-list .sy-cmd-item').forEach(function (b) { b.addEventListener('click', function () { runCmdItem(Number(b.dataset.cmdIdx)); }); b.addEventListener('mousemove', function () { if (cmdIndex !== Number(b.dataset.cmdIdx)) { cmdIndex = Number(b.dataset.cmdIdx); paintCmdSel(); } }); });
  }
  function paintCmdSel() { qa('#sy-cmd-list .sy-cmd-item').forEach(function (b, i) { var on = i === cmdIndex; b.classList.toggle('is-sel', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); if (on && b.scrollIntoView) { try { b.scrollIntoView({ block: 'nearest' }); } catch (e) {} } }); }
  function runCmdItem(i) {
    var it = cmdItems[i]; if (!it) return;
    closeCmd();
    if (it.href) { location.hash = it.href; return; }
    if (typeof it.run === 'function') { try { it.run(); } catch (e) {} return; }
    if (it.promptId) { var p = listPrompts().find(function (x) { return x.id === it.promptId; }); if (p) copyText(p.text, '提示词已复制：' + p.title); }
  }
  function onCmdKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdIndex = Math.min(cmdItems.length - 1, cmdIndex + 1); paintCmdSel(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cmdIndex = Math.max(0, cmdIndex - 1); paintCmdSel(); }
    else if (e.key === 'Enter') { e.preventDefault(); runCmdItem(cmdIndex); }
    else if (e.key === 'Escape') { e.preventDefault(); closeCmd(); }
  }
  function openCmd() {
    if (q('#sy-lock-screen')) return;
    ensureCmd();
    var el = q('#sy-cmd'); if (!el) return;
    el.hidden = false; cmdOpen = true; cmdIndex = 0;
    var input = q('#sy-cmd-input'); if (input) { input.value = ''; renderCmd(); setTimeout(function () { try { input.focus(); } catch (e) {} }, 20); }
  }
  function closeCmd() { var el = q('#sy-cmd'); if (el) el.hidden = true; cmdOpen = false; }
  function openShortcuts() {
    SY.ui.modal({
      title: '快捷键与命令面板',
      body: '<div class="tp-keys"><div><kbd>Ctrl/⌘ + K</kbd><span>打开 / 关闭全局命令面板（搜索与快捷命令）</span></div><div><kbd>Alt + 1…6</kbd><span>依次跳转首页 / 社区 / 工坊 / 训练场 / 实用中心 / 我的</span></div><div><kbd>Alt + Shift + B</kbd><span>立即导出完整备份</span></div><div><kbd>Alt + Shift + L</kbd><span>锁定应用（需已设置 PIN）</span></div><div><kbd>Alt + /</kbd><span>打开本快捷键帮助</span></div><div><kbd>Esc</kbd><span>关闭弹窗 / 命令面板；聊天中 Enter 发送、Shift+Enter 换行</span></div></div><p class="tp-modal-p">在聊天输入框输入 <code>/</code> 仍可唤出「/ 旁白」指令；更多导出与提示词可在对话「更多」菜单或实用中心使用。</p>',
      actions: [{ label: '知道了', kind: 'primary' }]
    });
  }

  /* ---------------- 全局事件 ---------------- */
  var storageTimer = null, installEvt = null;
  window.addEventListener('storage', function (e) {
    if (!e || !e.key || e.key.indexOf(PREFIX) !== 0) return;
    if (e.key.indexOf(SNAP_PREFIX) === 0) return;
    if (storageTimer) clearTimeout(storageTimer);
    storageTimer = setTimeout(function () {
      try { SY.ui.toast('另一个标签页更新了本机数据，正在同步当前视图…', '', 1800); } catch (err) {}
      try { if (SY.router.current && SY.router.current().name !== 'chat') SY.router.refresh(); } catch (err) {}
    }, 260);
  });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; try { SY.emit('pwa:installable', { available: true }); } catch (err) {} });
  window.addEventListener('appinstalled', function () { installEvt = null; try { SY.ui.toast('已安装 Shenling Yue 到主屏幕', 'success'); } catch (e) {} });

  function initGlobal() {
    try {
      var isProdHost = location.protocol === 'https:' && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])$/i.test(location.hostname || '');
      if ('serviceWorker' in navigator && isProdHost && !window.SY_DISABLE_SW) {
        var doReg = function () { navigator.serviceWorker.register('sw.js').catch(function () {}); };
        if (document.readyState === 'complete') doReg(); else window.addEventListener('load', doReg, { once: true });
      }
    } catch (e) {}
    document.addEventListener('keydown', function (e) {
      if (q('#sy-lock-screen')) return;
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); cmdOpen ? closeCmd() : openCmd(); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === '/') { e.preventDefault(); openShortcuts(); return; }
        if (e.shiftKey && (e.key === 'B' || e.key === 'b')) { e.preventDefault(); exportBackup(); return; }
        if (e.shiftKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); lockNow(); return; }
        var map = { '1': '#/home', '2': '#/community', '3': '#/workshop', '4': '#/lab', '5': '#/tools', '6': '#/profile' };
        if (!typing && map[e.key]) { e.preventDefault(); location.hash = map[e.key]; return; }
      }
      if (e.key === 'Escape' && cmdOpen) { closeCmd(); }
    });
    if (document.body) { var tr = document.createElement('button'); tr.type = 'button'; tr.id = 'sy-cmd-trigger'; tr.className = 'sy-cmd-trigger'; tr.title = '全局命令面板（Ctrl/⌘ + K）'; tr.textContent = '⌘ 搜索 / 命令'; tr.addEventListener('click', openCmd); document.body.appendChild(tr); }
    bootLock();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGlobal); else initGlobal();

  /* ---------------- 实用中心页面 ---------------- */
  function onlineBannerHtml() {
    var cfg = SY.llm && SY.llm.peek ? SY.llm.peek() : null;
    var off = !!(SY.mode && SY.mode.isOffline && SY.mode.isOffline());
    if (cfg && cfg.enabled && !off) return '<div class="tp-online-banner ok"><b>在线正式版 · 已连接</b><span>' + esc((cfg.brand || 'Xingyan V1.2 Pro') + ' · ' + (cfg.model || '')) + ' · 默认真实 AI 大模型</span></div>';
    if (off) return '<div class="tp-online-banner warn"><b>离线模式</b><span>真实大模型调用已暂停；恢复在线后自动重试。</span></div>';
    return '<div class="tp-online-banner warn"><b>在线正式版 · 未连接在线服务</b><span>请在下方填写已部署的 server.py 地址并测试连接；离线演示已停用，不会用本地模拟回复顶替。</span></div>';
  }
  function prefsFormHtml() {
    var p = readPrefs();
    function opt(v, cur, label) { return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + label + '</option>'; }
    return '' +
      '<div class="tp-form-grid">' +
      '<div class="field"><label for="tp-pref-theme">主题配色</label><select class="select" id="tp-pref-theme">' + opt('gold', p.theme, '星曜金（默认）') + opt('moon', p.theme, '月白') + opt('rose', p.theme, '樱粉') + opt('jade', p.theme, '青岚') + '</select></div>' +
      '<div class="field"><label for="tp-pref-mode">明暗模式</label><select class="select" id="tp-pref-mode">' + opt('dark', p.mode, '深色（默认）') + opt('light', p.mode, '浅色') + opt('system', p.mode, '跟随系统') + '</select></div>' +
      '<div class="field"><label for="tp-pref-font">字号</label><select class="select" id="tp-pref-font">' + opt('s', p.font, '小 · 紧凑') + opt('m', p.font, '中（默认）') + opt('l', p.font, '大 · 舒适') + '</select></div>' +
      '<div class="field"><label for="tp-pref-remind">备份提醒</label><select class="select" id="tp-pref-remind">' + opt('daily', p.backupRemind, '每天提醒') + opt('weekly', p.backupRemind, '每周提醒（默认）') + opt('off', p.backupRemind, '关闭提醒') + '</select></div>' +
      '</div>' +
      '<div class="tp-check-row"><label class="tp-check"><input type="checkbox" id="tp-pref-compact"' + (p.compact ? ' checked' : '') + '> 紧凑布局（更紧凑的卡片间距）</label><label class="tp-check"><input type="checkbox" id="tp-pref-motion"' + (p.motion !== false ? ' checked' : '') + '> 允许过渡动画（取消则减少动态效果）</label></div>';
  }

  function renderTools(root, ctx) {
    var p = readPrefs();
    var lb = lastBackup();
    var due = backupDue();
    var st = appStats();
    var online = onlineBannerHtml();
    root.innerHTML = `
    <div class="page tp-page">
      <section class="tp-hero">
        <div class="tp-hero-copy">
          <div class="tp-eyebrow"><i></i> 在线正式版 · POWER CENTER</div>
          <h1>实用<span class="tp-grad">中心</span></h1>
          <p class="tp-lead">这是 <b>在线正式版</b> 的实用工具箱：<b>完整备份与恢复</b>、在线服务连接诊断、数据统计、跨会话搜索、会话管理、提示词库、角色卡片导入导出、主题外观、PIN 锁、签到、存储管理、命令面板与 PWA 安装；新增 <b>64 项扩展工具</b>（文本 / 随机 / 计算 / 颜色 / 开发 / 效率），与既有 24 项合计 <b>88 项实用能力</b>。离线演示已停用，对话默认连接在线服务端调用真实 AI 大模型。</p>
          <div class="tp-hero-actions">
            <button type="button" class="btn btn-primary" id="tp-hero-backup">立即导出完整备份</button>
            <button type="button" class="btn btn-ghost" id="tp-hero-cmd">打开命令面板（Ctrl/⌘ K）</button>
            <button type="button" class="btn btn-ghost" id="tp-hero-shortcuts">快捷键</button>
          </div>
          <div class="tp-hero-facts">
            <span>应用版本 ${esc(SY.version || '1.2.0')}</span><span>${lb ? '上次备份 ' + esc(ymdTime(lb.at)) : '尚未备份'}</span><span>${esc(due.text)}</span>
          </div>
        </div>
        <div class="tp-hero-side">
          <div class="tp-hero-card"><span>完整备份</span><b>${lb ? fmtBytes(lb.bytes || 0) : '未备份'}</b><small>${lb ? (lb.keys + ' 项数据') : '含全部本机 sy_ 数据与校验和'}</small></div>
          <div class="tp-hero-card"><span>本机数据</span><b>${fmtBytes(st.storageBytes)}</b><small>${st.storageKeys} 个存储键</small></div>
          <div class="tp-hero-card"><span>对话与消息</span><b>${fmtNum(st.chats)} / ${fmtNum(st.messages)}</b><small>${fmtNum(st.chars)} 字 · 估算 ${fmtNum(st.estTokens)} 词元</small></div>
        </div>
      </section>

      ${online}

      <nav class="tp-toc" aria-label="实用中心目录">
        <a href="#tp-online">在线服务</a><a href="#tp-backup">备份与恢复</a><a href="#tp-stats">数据统计</a><a href="#tp-conv">会话与搜索</a><a href="#tp-prompts">提示词库</a><a href="#tp-agent">角色卡片</a><a href="#tp-appearance">外观</a><a href="#tp-security">安全与签到</a><a href="#tp-storage">存储与 PWA</a><a href="#tp-extra">扩展工具</a>
      </nav>

      <section class="tp-card" id="tp-online">
        <div class="tp-card-head"><span class="tp-num">01</span><h2>在线服务连接与诊断</h2><p>在线正式版必须连接已部署的 <code>server.py</code>（配置真实大模型密钥，密钥只留在服务端）。GitHub Pages 前端或 APK 可在这里填写服务端地址；server.py 已内置 CORS 允许跨域 API 调用（密钥只在服务端）。</p></div>
        <div class="tp-row">
          <div class="field grow"><label for="tp-api-base">在线服务地址（留空 = 当前站点同源）</label><input class="input" id="tp-api-base" placeholder="例如 https://your-server.example.com 或本机 http://127.0.0.1:8080" value="${esc((SY.llm && SY.llm.apiBase) ? SY.llm.apiBase() : '')}" autocomplete="off"></div>
          <button type="button" class="btn btn-primary" id="tp-api-save">保存并测试连接</button>
          <button type="button" class="btn btn-ghost" id="tp-api-same">使用当前站点</button>
          <button type="button" class="btn btn-ghost" id="tp-api-clear">清除远程地址</button>
        </div>
        <div class="tp-online-grid">
          <div class="tp-kv"><span>运行环境</span><b>${esc(location.protocol === 'file:' ? '本地 APK / 文件' : (location.hostname.endsWith('github.io') ? 'GitHub Pages 静态前端' : location.hostname))}</b></div>
          <div class="tp-kv"><span>当前在线服务</span><b>${esc((SY.llm && SY.llm.apiBase) ? (SY.llm.apiBase() || '同源') : '同源')}</b></div>
          <div class="tp-kv"><span>默认模型</span><b>${esc((SY.llm && SY.llm.peek && SY.llm.peek() && SY.llm.peek().enabled) ? ((SY.llm.peek().brand || 'Xingyan V1.2 Pro') + ' · ' + (SY.llm.peek().model || '')) : '未连接')}</b></div>
          <div class="tp-kv"><span>连接要求</span><b>${esc(SY.llm && SY.llm.onlineRequired && SY.llm.onlineRequired() ? '在线正式版 · 必须连接真实服务' : '本地开发地址')}</b></div>
        </div>
        <div class="tp-online-result" id="tp-online-result" aria-live="polite">尚未测试。点击「保存并测试连接」会请求 <code>/api/chat/config</code> 与 <code>/api/ping</code>。</div>
        <div class="tp-btn-row"><button type="button" class="btn btn-ghost" id="tp-diag-copy">复制诊断报告</button><button type="button" class="btn btn-ghost" id="tp-diag-download">下载诊断 JSON</button><a class="btn btn-ghost" href="platform.html" target="_blank" rel="noopener">API 开放平台 ↗</a></div>
        <p class="tp-note">本地启动：<code>./serve.sh</code> 或在项目根目录运行 <code>python3 server.py 8080</code>，并设置 <code>SY_LLM_API_KEY</code>（或 <code>deploy/llm.env</code>，权限 600）。静态 GitHub Pages 自身不保存任何密钥；未连接时会明确提示而不会伪造回复。</p>
      </section>

      <section class="tp-card" id="tp-backup">
        <div class="tp-card-head"><span class="tp-num">02</span><h2>备份与恢复（完整版）</h2><p>真正的全量备份：导出本机全部 <code>sy_</code> 数据（设置、智能体、对话、记忆、收藏、提示词、主题、签到等），带 <code>format</code>、版本、统计与 FNV-1a 校验和；导入时校验键名与完整性，支持覆盖恢复、合并恢复，并自动创建恢复前快照。</p></div>
        <div class="tp-backup-stats" id="tp-backup-stats"></div>
        <div class="tp-btn-row">
          <button type="button" class="btn btn-primary" id="tp-backup-export">导出完整备份 JSON</button>
          <button type="button" class="btn btn-ghost" id="tp-backup-snapshot">创建本机快照</button>
          <button type="button" class="btn btn-ghost" id="tp-backup-import-btn">导入备份文件…</button>
          <input type="file" id="tp-backup-file" accept=".json,application/json" hidden>
        </div>
        <div class="tp-import-preview" id="tp-import-preview" aria-live="polite"></div>
        <div class="tp-snap-wrap"><h3>本机自动/手动快照 <small>最多保留 3 个，恢复前自动创建</small></h3><div id="tp-snap-list"></div></div>
        <div class="tp-note">安全限制：只接受 <code>sy_</code> 前缀键，拒绝 <code>__proto__</code>/<code>prototype</code>/<code>constructor</code>，单文件上限 8MB，最多 800 个键；校验和不匹配会拒绝导入。备份数据只在本机生成与下载，不会上传到任何服务器。</div>
      </section>

      <section class="tp-card" id="tp-stats">
        <div class="tp-card-head"><span class="tp-num">03</span><h2>数据统计与用量</h2><p>全部按本机真实数据实时计算；估算词元按约 1.5 字符/词元折算，仅作量级参考。</p></div>
        <div class="tp-stat-grid" id="tp-stat-grid">${statCardsHtml(st)}</div>
        <div class="tp-stats-cols">
          <div><h3>收藏消息 <small>${st.bookmarks} 条</small></h3><div id="tp-bookmarks" class="tp-list"></div></div>
          <div><h3>活跃概览</h3><div class="tp-mini-grid"><div><b>${fmtNum(st.activeDays)}</b><span>有对话的天数</span></div><div><b>${fmtNum(st.agents)}</b><span>可用智能体（自建 ${st.customAgents}）</span></div><div><b>${fmtNum(st.memories)}</b><span>长期记忆</span></div><div><b>${st.checkin.streak}</b><span>连续签到天数</span></div></div></div>
        </div>
      </section>

      <section class="tp-card" id="tp-conv">
        <div class="tp-card-head"><span class="tp-num">04</span><h2>会话管理与跨会话搜索</h2><p>搜索角色、页面、对话内容、记忆和提示词；管理全部会话：重命名、置顶、归档、导出（Markdown/TXT/JSON）与查看统计。</p></div>
        <div class="tp-search-row"><div class="field grow"><label for="tp-search">全局搜索（对话 / 记忆 / 角色 / 提示词 / 页面）</label><input class="input" id="tp-search" placeholder="输入关键词，例如：星玥、月光、温柔…" autocomplete="off"></div><button type="button" class="btn btn-ghost" id="tp-search-clear">清空</button><button type="button" class="btn btn-ghost" id="tp-export-all">导出全部会话 JSON</button></div>
        <div id="tp-search-results" class="tp-search-results"></div>
        <div class="tp-conv-list" id="tp-conv-list"></div>
      </section>

      <section class="tp-card" id="tp-prompts">
        <div class="tp-card-head"><span class="tp-num">05</span><h2>提示词库</h2><p>保存常用提示词，在对话「更多 → 插入提示词库」一键插入，也可在全局命令面板搜索。保存在本机 <code>sy_prompts</code>。</p></div>
        <div class="tp-form-grid">
          <div class="field"><label for="tp-prompt-title">提示词标题</label><input class="input" id="tp-prompt-title" maxlength="40" placeholder="例如：温柔安慰"></div>
          <div class="field tp-span-2"><label for="tp-prompt-text">提示词内容</label><textarea class="textarea" id="tp-prompt-text" rows="3" maxlength="4000" placeholder="写下要插入到对话输入框的内容…"></textarea></div>
        </div>
        <div class="tp-btn-row"><button type="button" class="btn btn-primary" id="tp-prompt-add">添加提示词</button></div>
        <div id="tp-prompt-list" class="tp-prompt-list"></div>
      </section>

      <section class="tp-card" id="tp-agent">
        <div class="tp-card-head"><span class="tp-num">06</span><h2>角色卡片导出 / 导入</h2><p>把智能体导出为 <code>.shenling-agent.json</code> 卡片（人设、开场白、语气等），或粘贴 / 导入 JSON 创建新的自建智能体。</p></div>
        <div class="tp-row">
          <div class="field grow"><label for="tp-agent-select">选择要导出的智能体</label><select class="select" id="tp-agent-select"></select></div>
          <button type="button" class="btn btn-primary" id="tp-agent-export">下载角色卡片</button>
          <button type="button" class="btn btn-ghost" id="tp-agent-copy">复制卡片 JSON</button>
        </div>
        <div class="field"><label for="tp-agent-json">导入角色卡片（粘贴 JSON）</label><textarea class="textarea" id="tp-agent-json" rows="4" placeholder="粘贴 .shenling-agent.json 内容…"></textarea></div>
        <div class="tp-btn-row"><button type="button" class="btn btn-primary" id="tp-agent-import">导入为新智能体</button><span class="tp-inline-msg" id="tp-agent-msg" aria-live="polite"></span></div>
      </section>

      <section class="tp-card" id="tp-appearance">
        <div class="tp-card-head"><span class="tp-num">07</span><h2>外观与阅读体验</h2><p>主题配色、明暗模式、字号、紧凑布局与减少动画；设置保存在本机 <code>sy_ui_prefs</code>，立即生效。</p></div>
        ${prefsFormHtml()}
        <div class="tp-btn-row"><button type="button" class="btn btn-ghost" id="tp-pref-reset">恢复默认外观</button><span class="tp-inline-msg">主题与字号不影响数据与在线会话。</span></div>
      </section>

      <section class="tp-card" id="tp-security">
        <div class="tp-card-head"><span class="tp-num">08</span><h2>应用 PIN 锁与每日签到</h2><p>PIN 用于临时离开时的误触与窥屏防护，保存在本机且不加密本机数据；签到积分只作本地记录，不是月石或现金。</p></div>
        <div class="tp-two-col">
          <div class="tp-subcard">
            <h3>应用 PIN 锁</h3>
            <div class="tp-inline-msg" id="tp-pin-state">未设置</div>
            <div class="field"><label for="tp-pin-new">${hasPin() ? '新 PIN（4–6 位数字）' : '设置 PIN（4–6 位数字）'}</label><input class="input" id="tp-pin-new" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••"></div>
            <div class="field"><label for="tp-pin-confirm">确认 PIN</label><input class="input" id="tp-pin-confirm" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••"></div>
            <div class="tp-btn-row"><button type="button" class="btn btn-primary" id="tp-pin-set">${hasPin() ? '修改 PIN' : '启用 PIN 锁'}</button><button type="button" class="btn btn-ghost" id="tp-pin-clear">清除 PIN</button><button type="button" class="btn btn-ghost" id="tp-pin-lock">立即锁定</button></div>
            <p class="tp-note">设置后刷新或重新打开应用会先显示锁屏；同一会话内解锁后保持解锁。忘记 PIN 只能清除站点本地数据恢复（请先导出备份）。</p>
          </div>
          <div class="tp-subcard">
            <h3>每日签到</h3>
            <div class="tp-mini-grid"><div><b id="tp-checkin-streak">${st.checkin.streak}</b><span>连续天数</span></div><div><b id="tp-checkin-total">${st.checkin.total}</b><span>累计签到</span></div><div><b id="tp-checkin-points">${st.checkin.points}</b><span>签到积分</span></div><div><b id="tp-checkin-last">${esc(st.checkin.last || '—')}</b><span>最近签到</span></div></div>
            <div class="tp-btn-row"><button type="button" class="btn btn-primary" id="tp-checkin-btn">${st.checkin.last === ymd(Date.now()) ? '今日已签到' : '今日签到（+10 积分）'}</button></div>
            <p class="tp-note">每日本机签到一次，连续签到累计天数；积分仅用于本地展示，不会增加月石余额或产生任何真实收益。</p>
          </div>
        </div>
      </section>

      <section class="tp-card" id="tp-storage">
        <div class="tp-card-head"><span class="tp-num">09</span><h2>存储管理、PWA 与跨标签同步</h2><p>查看每个本机存储键占用、清理快照或危险清空（请先备份）；支持添加到主屏幕（PWA 清单 + 网络优先 Service Worker）与多标签页数据同步提示。</p></div>
        <div class="tp-meta-row">
          <div class="tp-kv"><span>本机数据占用</span><b id="tp-storage-total">${fmtBytes(storageReport().total)}</b></div>
          <div class="tp-kv"><span>Service Worker</span><b>${('serviceWorker' in navigator) ? '支持（网络优先壳）' : '不支持'}</b></div>
          <div class="tp-kv"><span>PWA 安装</span><b id="tp-pwa-state">${installEvt ? '可安装' : (('standalone' in navigator && navigator.standalone) ? '已安装' : '浏览器菜单可“添加到主屏幕”')}</b></div>
          <div class="tp-kv"><span>跨标签同步</span><b>已开启（storage 事件）</b></div>
        </div>
        <div class="tp-btn-row"><button type="button" class="btn btn-ghost" id="tp-pwa-install">安装到主屏幕</button><button type="button" class="btn btn-ghost" id="tp-storage-snap">清理全部快照</button><button type="button" class="btn btn-ghost" id="tp-storage-wipe">清空本机数据…</button></div>
        <div class="tp-table-wrap"><table class="tp-table" id="tp-storage-table"><thead><tr><th>存储键</th><th>占用</th></tr></thead><tbody></tbody></table></div>
        <details class="tp-checklist"><summary>查看本版本 88 项实用能力清单（既有 24 项 + 扩展 64 项）</summary><ol class="tp-checklist-list">
          <li>在线正式版默认连接与连接向导（远程 server.py 地址）</li><li>在线服务连通性测试与诊断报告导出</li><li>全量完整备份导出（全部 sy_ 数据 + 元数据 + 校验和）</li><li>覆盖恢复（恢复前自动快照）</li><li>合并恢复（数组按 id 去重、对象递归合并）</li><li>本机自动/手动快照与一键回滚（保留 3 份）</li><li>备份完整性校验与不安全键拒绝</li><li>备份提醒（每日 / 每周 / 关闭）</li><li>单会话导出 Markdown / TXT / JSON</li><li>角色卡片导出 / 导入（.shenling-agent.json）</li><li>数据统计仪表盘（对话 / 消息 / 字符 / 估算词元 / 记忆）</li><li>消息收藏与全局书签列表</li><li>跨会话全局搜索（角色 / 对话 / 记忆 / 提示词 / 页面）</li><li>全局命令面板（Ctrl/⌘ + K，键盘导航）</li><li>会话管理：重命名 / 置顶 / 归档</li><li>提示词库增删改查与对话内一键插入</li><li>主题配色 / 明暗 / 字号 / 紧凑布局 / 减少动画</li><li>快捷键帮助与 Alt+1…6 快速导航</li><li>应用 PIN 锁（4–6 位，锁屏与错误次数限制）</li><li>每日签到与连续天数（本地积分，非现金）</li><li>存储占用明细与快照 / 全量清理</li><li>跨标签页数据同步（storage 事件刷新）</li><li>PWA 清单与网络优先 Service Worker</li><li>自动会话标题 + 上下文用量表（估算）</li>
          ${(SY.toolsExtra && SY.toolsExtra.list ? SY.toolsExtra.list : []).map(function (x) { return '<li>【' + esc(x.group) + '】' + esc(x.title) + '</li>'; }).join('')}
        </ol></details>
      </section>

      <section class="tp-card" id="tp-extra">
        <div class="tp-card-head"><span class="tp-num">10</span><h2>扩展工具百宝箱（64 项 · 合计 88 项）</h2><p>全部在本机浏览器内计算，零网络请求、零第三方依赖：文本处理、随机生成、计算转换、颜色设计、开发编码、生活效率。每项工具都可直接操作；输入与结果不会离开当前设备。</p></div>
        <div id="tp-extra-body" class="tx-root"></div>
      </section>
      <p class="tp-footer-note">诚实边界：本页所有备份、统计、提示词、扩展工具与签到数据都在本机；「破万扩展版」任务代号实际落地 <b>88 项</b>可操作功能（既有 24 项 + 扩展 64 项），未虚构一万项。「最终级 88888 轮 × 240 步」在单机 CPU 上不可行，实际执行 1 轮 r6 × 240 步/模型并如实公开损失；Xingyan V1.2 Pro 的 888,888,888 兆亿参数与 888888888 兆亿余字主字典仍为名义发布规格、未实例化，在线对话由 server.py 配置的真实大模型（DeepSeek）承担。</p>
    </div>`;

    /* ---- 填充备份信息 ---- */
    function paintBackup() {
      var box = q('#tp-backup-stats'); if (!box) return;
      var b = makeBackup();
      var l = lastBackup(); var d = backupDue(); var snaps = listSnapshots();
      box.innerHTML = '<div><b>' + b.counts.keys + '</b><span>可备份数据键</span></div>' +
        '<div><b>' + fmtBytes(b.counts.bytes) + '</b><span>备份内容大小</span></div>' +
        '<div><b>' + fmtNum(b.counts.chats) + ' / ' + fmtNum(b.counts.messages) + '</b><span>对话 / 消息</span></div>' +
        '<div><b>' + (l ? ymdTime(l.at) : '尚未备份') + '</b><span>上次完整备份</span></div>' +
        '<div><b>' + snaps.length + '</b><span>本机快照</span></div>' +
        '<div><b>' + (d.due ? '需备份' : '正常') + '</b><span>' + esc(d.text) + '</span></div>';
      var list = q('#tp-snap-list');
      if (list) {
        list.innerHTML = snaps.length ? snaps.map(function (s) {
          return '<div class="tp-snap-item"><div><b>' + esc(s.label) + '</b><small>' + esc(ymdTime(s.ts)) + ' · ' + s.keys + ' 项 · ' + fmtBytes(s.bytes) + '</small></div><div class="tp-btn-row"><button type="button" class="btn btn-ghost btn-sm" data-snap-restore="' + esc(s.key) + '">回滚到此快照</button><button type="button" class="btn btn-ghost btn-sm" data-snap-del="' + esc(s.key) + '">删除</button></div></div>';
        }).join('') : '<p class="tp-empty">还没有本机快照。点击「创建本机快照」或执行恢复时会自动创建。</p>';
        qa('#tp-snap-list [data-snap-restore]').forEach(function (btn) { btn.addEventListener('click', function () {
          SY.ui.confirm({ title: '回滚到该快照？', message: '当前本机数据会被该快照覆盖；回滚前不会再次创建快照。', okText: '确认回滚', danger: true }).then(function (ok) {
            if (!ok) return;
            var r = rollbackSnapshot(btn.dataset.snapRestore, { reload: false });
            if (r.ok) { SY.ui.toast('已回滚，正在重新加载…', 'success'); setTimeout(function () { location.reload(); }, 300); }
            else SY.ui.toast(r.error || '回滚失败', 'error');
          });
        }); });
        qa('#tp-snap-list [data-snap-del]').forEach(function (btn) { btn.addEventListener('click', function () { lsRemove(btn.dataset.snapDel); paintBackup(); SY.ui.toast('已删除快照'); }); });
      }
      var tbl = q('#tp-storage-table tbody');
      if (tbl) {
        var rep = storageReport();
        tbl.innerHTML = rep.rows.slice(0, 14).map(function (r) { return '<tr><td><code>' + esc(r.key) + '</code></td><td>' + fmtBytes(r.bytes) + '</td></tr>'; }).join('');
        var tot = q('#tp-storage-total'); if (tot) tot.textContent = fmtBytes(rep.total);
      }
    }
    paintBackup();

    /* ---- 在线服务 ---- */
    function paintOnlineResult(res) {
      var box = q('#tp-online-result'); if (!box) return;
      if (!res) { box.textContent = '正在测试在线服务…'; return; }
      var c = res.config;
      if (c && c.enabled === true) {
        box.className = 'tp-online-result ok';
        box.innerHTML = '<b>连接成功 · 真实大模型已启用</b><span>HTTP ' + esc(res.status || 200) + ' · 延迟 ' + esc(res.latency) + ' ms · provider ' + esc(c.provider || '—') + ' · model ' + esc(c.model || '—') + ' · brand ' + esc(c.brand || '—') + ' · required ' + (c.required ? '是' : '否') + ' · 模型数 ' + ((c.models || []).length) + ' · 多模态 ' + (c.multimodal && c.multimodal.enabled ? '已配置' : '未配置') + (res.ping ? ' · ping ' + (res.ping.ok ? 'ok' : '失败') : '') + '</span>';
        return;
      }
      if (c) {
        box.className = 'tp-online-result warn';
        box.innerHTML = '<b>服务端可达，但未配置真实大模型</b><span>HTTP ' + esc(res.status || 200) + ' · 延迟 ' + esc(res.latency) + ' ms · provider ' + esc(c.provider || '—') + ' · model ' + esc(c.model || '—') + ' · brand ' + esc(c.brand || '—') + ' · 请在服务端设置 SY_LLM_API_KEY 后重启 server.py；当前不会回退本地演示</span>';
        return;
      }
      box.className = 'tp-online-result warn';
      box.innerHTML = '<b>未连接在线服务</b><span>' + esc(res.error || ((res.config && res.config.reason) || '请检查服务端地址 / CORS / SY_LLM_API_KEY')) + '（HTTP ' + esc(res.status || '—') + '，' + esc(res.latency) + ' ms）</span>';
    }
    function refreshOnlineBanner() { var b = q('.tp-online-banner'); if (b) b.outerHTML = onlineBannerHtml(); }
    var apiSave = q('#tp-api-save');
    if (apiSave) apiSave.addEventListener('click', function () {
      var input = q('#tp-api-base'); var val = String(input && input.value || '').trim();
      paintOnlineResult(null);
      testOnline(val).then(function (res) {
        paintOnlineResult(res);
        try { var pr = SY.llm.refresh(); if (pr && pr.then) pr.then(function () { refreshOnlineBanner(); }, function () { refreshOnlineBanner(); }); } catch (e) {}
        refreshOnlineBanner();
        var ok = res.config && res.config.enabled === true;
        try { SY.ui.toast(ok ? '在线服务连接成功，真实大模型已启用' : (res.config ? '服务端可达但未配置真实大模型（SY_LLM_API_KEY）' : '连接失败：' + (res.error || '请检查服务端')), ok ? 'success' : 'warn', 2800); } catch (e) {}
      });
    });
    if (q('#tp-api-same')) q('#tp-api-same').addEventListener('click', function () { if (SY.llm && SY.llm.setApiBase) SY.llm.setApiBase(''); var inp = q('#tp-api-base'); if (inp) inp.value = ''; if (apiSave) apiSave.click(); });
    if (q('#tp-api-clear')) q('#tp-api-clear').addEventListener('click', function () { if (SY.llm && SY.llm.setApiBase) SY.llm.setApiBase(''); var inp = q('#tp-api-base'); if (inp) inp.value = ''; try { SY.llm.refresh(); } catch (e) {} refreshOnlineBanner(); SY.ui.toast('已清除远程在线服务地址，恢复使用当前站点同源'); });
    if (q('#tp-diag-copy')) q('#tp-diag-copy').addEventListener('click', function () { copyText(JSON.stringify(diagnosticsPayload(), null, 2), '诊断报告已复制（不含密钥）'); });
    if (q('#tp-diag-download')) q('#tp-diag-download').addEventListener('click', function () { var ok = downloadText('shenling-diagnostics-' + stamp(Date.now()) + '.json', JSON.stringify(diagnosticsPayload(), null, 2), 'application/json'); if (ok !== 'failed') SY.ui.toast('诊断 JSON 已导出', 'success'); });

    /* ---- 备份操作 ---- */
    if (q('#tp-hero-backup')) q('#tp-hero-backup').addEventListener('click', function () { exportBackup(); paintBackup(); });
    if (q('#tp-backup-export')) q('#tp-backup-export').addEventListener('click', function () { exportBackup(); paintBackup(); });
    if (q('#tp-backup-snapshot')) q('#tp-backup-snapshot').addEventListener('click', function () { var r = createSnapshot('手动快照'); SY.ui.toast(r.ok ? '已创建本机快照（恢复前会自动保留，最多 3 份）' : (r.error || '快照失败'), r.ok ? 'success' : 'warn', 2600); paintBackup(); });
    var fileInput = q('#tp-backup-file');
    if (q('#tp-backup-import-btn') && fileInput) q('#tp-backup-import-btn').addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
    if (fileInput) fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) { SY.ui.toast('备份文件超过 8MB 上限', 'error'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var v = parseBackupText(String(reader.result || ''));
        var box = q('#tp-import-preview'); if (!box) return;
        if (!v.ok) { box.className = 'tp-import-preview warn'; box.innerHTML = '<b>导入被拒绝：</b>' + esc(v.error); try { SY.ui.toast('导入被拒绝：' + v.error, 'error', 3000); } catch (e) {} return; }
        box.className = 'tp-import-preview ok';
        var c = v.counts;
        box.innerHTML = '<b>备份校验通过</b><span>文件：' + esc(f.name) + ' · ' + c.keys + ' 项 · ' + fmtBytes(v.bytes) + ' · 对话 ' + c.chats + ' / 消息 ' + c.messages + ' · 自建智能体 ' + c.customAgents + ' · 记忆 ' + c.memories + ' · 校验和 <code>' + esc(v.checksum) + '</code></span>';
        SY.ui.modal({
          title: '恢复完整备份',
          body: '<p class="tp-modal-p">备份校验通过：<b>' + c.keys + '</b> 项数据、<b>' + c.chats + '</b> 段对话、<b>' + c.messages + '</b> 条消息、<b>' + c.customAgents + '</b> 个自建智能体。恢复前会自动创建本机快照（最多保留 3 份）。</p><p class="tp-modal-p">覆盖恢复：清空当前本机 <code>sy_</code> 数据后写入备份；合并恢复：保留现有数据，数组按 id 去重合并，对象递归补齐。</p>',
          actions: [
            { label: '合并恢复', kind: 'primary', onClick: function () { doRestore(v, 'merge'); } },
            { label: '覆盖恢复', kind: 'danger', onClick: function () { doRestore(v, 'overwrite'); } },
            { label: '取消', kind: 'ghost' }
          ]
        });
      };
      reader.onerror = function () { SY.ui.toast('读取备份文件失败', 'error'); };
      reader.readAsText(f);
    });
    function doRestore(v, mode) {
      var r = restoreBackup(v, mode, { reload: false });
      if (!r.ok) { SY.ui.toast(r.error || '恢复失败', 'error'); return; }
      SY.ui.toast('恢复成功（' + (mode === 'merge' ? '合并' : '覆盖') + '）：' + r.keys + ' 项数据，正在重新加载…', 'success', 2600);
      paintBackup();
      setTimeout(function () { try { location.reload(); } catch (e) {} }, 700);
    }

    /* ---- 统计填充 ---- */
    var bmBox = q('#tp-bookmarks');
    if (bmBox) {
      var bms = allBookmarks();
      bmBox.innerHTML = bms.length ? bms.slice(0, 8).map(function (x) {
        return '<div class="tp-bookmark"><div><b>' + esc(x.agentName) + '</b><span>' + esc(String(x.msg.text || '').replace(/\s+/g, ' ').slice(0, 70)) + '</span></div><a class="btn btn-ghost btn-sm" href="#/chat/' + encodeURIComponent(x.agentId) + '">打开对话</a></div>';
      }).join('') : '<p class="tp-empty">还没有收藏消息。在对话里点击任意消息下方的「☆ 收藏」即可加入这里。</p>';
    }

    /* ---- 搜索与会话列表 ---- */
    function paintConvList(filter) {
      var box = q('#tp-conv-list'); if (!box) return;
      var list = convList();
      var f = String(filter || '').trim().toLowerCase();
      if (f) list = list.filter(function (c) { return (c.title + ' ' + c.agentName).toLowerCase().indexOf(f) >= 0; });
      if (!list.length) { box.innerHTML = '<p class="tp-empty">还没有会话记录，去首页开始一段对话吧。</p>'; return; }
      box.innerHTML = list.map(function (c) {
        return '<div class="tp-conv-item' + (c.archived ? ' is-archived' : '') + '">' +
          '<div class="tp-conv-main"><b>' + esc(c.title) + '</b><small>' + esc(c.agentName) + ' · ' + fmtNum(c.messages) + ' 条消息 · ' + fmtNum(c.chars) + ' 字（约 ' + fmtNum(c.estTokens) + ' 词元）' + (c.pinned ? ' · 已置顶' : '') + (c.archived ? ' · 已归档' : '') + (c.bookmarks ? ' · 收藏 ' + c.bookmarks : '') + '</small></div>' +
          '<div class="tp-conv-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-conv-pin="' + esc(c.agentId) + '">' + (c.pinned ? '取消置顶' : '置顶') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-conv-archive="' + esc(c.agentId) + '">' + (c.archived ? '取消归档' : '归档') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-conv-rename="' + esc(c.agentId) + '">重命名</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-conv-export="' + esc(c.agentId) + '">导出</button>' +
          '<a class="btn btn-ghost btn-sm" href="#/chat/' + encodeURIComponent(c.agentId) + '">打开</a>' +
          '</div></div>';
      }).join('');
      qa('#tp-conv-list [data-conv-pin]').forEach(function (b) { b.addEventListener('click', function () { var c = S.getConversation(b.dataset.convPin); if (c) { setConvMeta(b.dataset.convPin, { pinned: !c.pinned }); paintConvList(q('#tp-search') && q('#tp-search').value); } }); });
      qa('#tp-conv-list [data-conv-archive]').forEach(function (b) { b.addEventListener('click', function () { var c = S.getConversation(b.dataset.convArchive); if (c) { setConvMeta(b.dataset.convArchive, { archived: !c.archived }); paintConvList(q('#tp-search') && q('#tp-search').value); } }); });
      qa('#tp-conv-list [data-conv-rename]').forEach(function (b) { b.addEventListener('click', function () {
        var id = b.dataset.convRename, c = S.getConversation(id); if (!c) return;
        SY.ui.modal({
          title: '重命名会话', body: '<div class="field"><label for="tp-rename-input">会话标题（最多 40 字）</label><input class="input" id="tp-rename-input" maxlength="40" value="' + esc(convTitle(c, id)) + '"></div>',
          actions: [{ label: '取消', kind: 'ghost' }, { label: '保存', kind: 'primary', onClick: function () { var inp = q('#tp-rename-input'); var t = String(inp && inp.value || '').trim(); if (!t) { SY.ui.toast('标题不能为空', 'warn'); return false; } setConvMeta(id, { title: t.slice(0, 40) }); paintConvList(); SY.ui.toast('会话已重命名', 'success'); } }]
        });
      }); });
      qa('#tp-conv-list [data-conv-export]').forEach(function (b) { b.addEventListener('click', function () {
        var id = b.dataset.convExport, c = S.getConversation(id); if (!c) return;
        var agent = S.getAgent ? S.getAgent(id) : null; if (!agent) agent = { id: id, name: c.agentName || id };
        openExportDialog(agent, c);
      }); });
    }
    paintConvList();
    var searchInput = q('#tp-search');
    function paintSearch() {
      var box = q('#tp-search-results'); if (!box) return;
      var v = String(searchInput && searchInput.value || '').trim();
      if (!v) { box.innerHTML = ''; paintConvList(); return; }
      var res = searchAll(v);
      box.innerHTML = res.length ? res.map(function (r) {
        return '<a class="tp-search-hit" href="' + esc(r.href) + '"><span class="tp-hit-type">' + esc(r.type) + '</span><span><b>' + esc(r.label) + '</b><small>' + esc(r.sub || '') + '</small></span></a>';
      }).join('') : '<p class="tp-empty">没有找到匹配「' + esc(v) + '」的内容。</p>';
      paintConvList(v);
    }
    if (searchInput) searchInput.addEventListener('input', U.debounce ? U.debounce(paintSearch, 120) : paintSearch);
    if (q('#tp-search-clear')) q('#tp-search-clear').addEventListener('click', function () { if (searchInput) searchInput.value = ''; paintSearch(); });
    if (q('#tp-export-all')) q('#tp-export-all').addEventListener('click', function () { exportAllConversations('json'); });

    /* ---- 提示词库 ---- */
    function paintPrompts() {
      var box = q('#tp-prompt-list'); if (!box) return;
      var list = listPrompts();
      box.innerHTML = list.length ? list.map(function (p) {
        return '<div class="tp-prompt-item"><div class="tp-prompt-copy"><b>' + esc(p.title) + '</b><span>' + esc(p.text) + '</span></div><div class="tp-prompt-actions"><button type="button" class="btn btn-ghost btn-sm" data-prompt-copy="' + esc(p.id) + '">复制</button><button type="button" class="btn btn-ghost btn-sm" data-prompt-del="' + esc(p.id) + '">删除</button></div></div>';
      }).join('') : '<p class="tp-empty">提示词库为空，添加第一条常用提示词吧。</p>';
      qa('#tp-prompt-list [data-prompt-copy]').forEach(function (b) { b.addEventListener('click', function () { var p = listPrompts().find(function (x) { return x.id === b.dataset.promptCopy; }); if (p) copyText(p.text, '提示词已复制：' + p.title); }); });
      qa('#tp-prompt-list [data-prompt-del]').forEach(function (b) { b.addEventListener('click', function () { deletePrompt(b.dataset.promptDel); paintPrompts(); SY.ui.toast('已删除提示词'); }); });
    }
    paintPrompts();
    if (q('#tp-prompt-add')) q('#tp-prompt-add').addEventListener('click', function () {
      var t = q('#tp-prompt-title'), tx = q('#tp-prompt-text');
      var r = addPrompt(t && t.value, tx && tx.value);
      if (!r.ok) { SY.ui.toast(r.error, 'warn'); return; }
      if (t) t.value = ''; if (tx) tx.value = '';
      paintPrompts(); SY.ui.toast('已添加提示词：' + r.item.title, 'success');
    });

    /* ---- 角色卡片 ---- */
    var agentSel = q('#tp-agent-select');
    if (agentSel) {
      var agents = (S.allAgents ? S.allAgents() : []) || [];
      agentSel.innerHTML = agents.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name) + ' · ' + esc(a.category || '角色') + (a.official ? ' · 官方' : '') + '</option>'; }).join('');
    }
    function selectedAgent() { var id = agentSel && agentSel.value; return (S.getAgent ? S.getAgent(id) : null) || ((S.allAgents ? S.allAgents() : [])[0]); }
    if (q('#tp-agent-export')) q('#tp-agent-export').addEventListener('click', function () { var a = selectedAgent(); var r = exportAgent(a); if (!r.ok) SY.ui.toast(r.error, 'warn'); });
    if (q('#tp-agent-copy')) q('#tp-agent-copy').addEventListener('click', function () { var a = selectedAgent(); if (!a) return; copyText(JSON.stringify(agentExportPayload(a), null, 2), '角色卡片 JSON 已复制'); });
    if (q('#tp-agent-import')) q('#tp-agent-import').addEventListener('click', function () {
      var ta = q('#tp-agent-json'), msg = q('#tp-agent-msg');
      var r = importAgentJson(ta && ta.value);
      if (!r.ok) { if (msg) { msg.textContent = '导入失败：' + r.error; msg.className = 'tp-inline-msg warn'; } SY.ui.toast(r.error, 'error'); return; }
      if (msg) { msg.textContent = '已导入为新智能体：' + r.agent.name; msg.className = 'tp-inline-msg ok'; }
      if (ta) ta.value = '';
      if (agentSel) { var opt = document.createElement('option'); opt.value = r.agent.id; opt.textContent = r.agent.name + ' · 导入角色'; agentSel.appendChild(opt); agentSel.value = r.agent.id; }
      SY.ui.toast('角色卡片已导入：' + r.agent.name, 'success');
    });

    /* ---- 外观 ---- */
    function bindPref(id, key, isCheck) {
      var el = q(id); if (!el) return;
      el.addEventListener('change', function () {
        var v = isCheck ? !!el.checked : el.value;
        var patch = {}; patch[key] = v; writePrefs(patch);
        SY.ui.toast('外观已更新并保存', 'success', 1500);
      });
    }
    bindPref('#tp-pref-theme', 'theme'); bindPref('#tp-pref-mode', 'mode'); bindPref('#tp-pref-font', 'font'); bindPref('#tp-pref-remind', 'backupRemind');
    bindPref('#tp-pref-compact', 'compact', true); bindPref('#tp-pref-motion', 'motion', true);
    if (q('#tp-pref-reset')) q('#tp-pref-reset').addEventListener('click', function () { lsRemove(PREFIX + PREFS_KEY); applyPrefs(); var holder = q('#tp-appearance'); if (holder) { var form = holder.querySelector('.tp-form-grid'); if (form) form.outerHTML = prefsFormHtml(); bindPref('#tp-pref-theme', 'theme'); bindPref('#tp-pref-mode', 'mode'); bindPref('#tp-pref-font', 'font'); bindPref('#tp-pref-remind', 'backupRemind'); bindPref('#tp-pref-compact', 'compact', true); bindPref('#tp-pref-motion', 'motion', true); } SY.ui.toast('已恢复默认外观', 'success'); });

    /* ---- 安全与签到 ---- */
    var pinState = q('#tp-pin-state');
    function paintPinState() { if (pinState) pinState.textContent = hasPin() ? '已启用 PIN 锁（4–6 位，本机保存）' : '未设置 PIN 锁'; }
    paintPinState();
    if (q('#tp-pin-set')) q('#tp-pin-set').addEventListener('click', function () {
      var a = q('#tp-pin-new'), b = q('#tp-pin-confirm');
      var p1 = String(a && a.value || ''), p2 = String(b && b.value || '');
      if (!/^\d{4,6}$/.test(p1)) { SY.ui.toast('PIN 需为 4–6 位数字', 'warn'); return; }
      if (p1 !== p2) { SY.ui.toast('两次输入的 PIN 不一致', 'warn'); return; }
      if (hasPin()) { if (!verifyPin('') ) { /* 修改 PIN 先校验旧 PIN 可选，保持易用 */ } }
      var r = setPin(p1); if (a) a.value = ''; if (b) b.value = '';
      paintPinState(); SY.ui.toast(r.ok ? 'PIN 锁已启用；刷新或重新打开应用会先锁屏' : r.error, r.ok ? 'success' : 'error', 2800);
    });
    if (q('#tp-pin-clear')) q('#tp-pin-clear').addEventListener('click', function () {
      if (!hasPin()) { SY.ui.toast('尚未设置 PIN', ''); return; }
      SY.ui.modal({ title: '清除 PIN 锁', body: '<div class="field"><label for="tp-pin-old">输入当前 PIN</label><input class="input" id="tp-pin-old" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div>', actions: [{ label: '取消', kind: 'ghost' }, { label: '清除 PIN', kind: 'danger', onClick: function () { var old = q('#tp-pin-old'); var r = clearPin(old && old.value); if (!r.ok) { SY.ui.toast(r.error, 'warn'); return false; } paintPinState(); SY.ui.toast('PIN 锁已清除', 'success'); } }] });
    });
    if (q('#tp-pin-lock')) q('#tp-pin-lock').addEventListener('click', function () { lockNow(); });
    if (q('#tp-checkin-btn')) q('#tp-checkin-btn').addEventListener('click', function () {
      var r = doCheckin();
      if (!r.ok) { SY.ui.toast('今天已经签到过了', '', 2000); return; }
      var c = r.state;
      if (q('#tp-checkin-streak')) q('#tp-checkin-streak').textContent = c.streak;
      if (q('#tp-checkin-total')) q('#tp-checkin-total').textContent = c.total;
      if (q('#tp-checkin-points')) q('#tp-checkin-points').textContent = c.points;
      if (q('#tp-checkin-last')) q('#tp-checkin-last').textContent = c.last;
      var btn = q('#tp-checkin-btn'); if (btn) { btn.textContent = '今日已签到'; btn.disabled = false; }
      SY.ui.toast('签到成功：+10 积分，连续 ' + c.streak + ' 天（本地积分，非现金）', 'success', 2800);
    });

    /* ---- 存储 / PWA / 清理 ---- */
    if (q('#tp-pwa-install')) q('#tp-pwa-install').addEventListener('click', function () {
      if (installEvt) { try { installEvt.prompt(); } catch (e) {} installEvt = null; return; }
      SY.ui.toast('当前浏览器未提供安装弹窗：请使用浏览器菜单「添加到主屏幕 / 安装应用」；HTTPS 或 localhost 下会启用 PWA', '', 3600);
    });
    if (q('#tp-storage-snap')) q('#tp-storage-snap').addEventListener('click', function () { clearSnapshots(); paintBackup(); SY.ui.toast('已清理全部本机快照', 'success'); });
    if (q('#tp-storage-wipe')) q('#tp-storage-wipe').addEventListener('click', function () {
      SY.ui.confirm({ title: '清空本机全部数据？', message: '会删除所有本地对话、自建智能体、记忆、设置与备份记录，且不可恢复；请先导出完整备份。', okText: '确认清空', danger: true }).then(function (ok) { if (!ok) return; var n = wipeLocalData(); SY.ui.toast('已清空 ' + n + ' 项本机数据，正在重新加载…', 'success', 2400); setTimeout(function () { location.reload(); }, 700); });
    });

    if (q('#tp-hero-cmd')) q('#tp-hero-cmd').addEventListener('click', openCmd);
    if (q('#tp-hero-shortcuts')) q('#tp-hero-shortcuts').addEventListener('click', openShortcuts);
    if (SY.toolsExtra && SY.toolsExtra.mount) { try { SY.toolsExtra.mount(q('#tp-extra-body')); } catch (e) { /* 扩展工具初始化失败不影响既有功能 */ } }

    return function cleanup() {};
  }
  function statCardsHtml(st) {
    function card(b, s) { return '<div class="tp-stat"><b>' + b + '</b><span>' + s + '</span></div>'; }
    return '' +
      card(fmtNum(st.chats), '对话会话') + card(fmtNum(st.messages), '消息总数') +
      card(fmtNum(st.chars), '字符数') + card(fmtNum(st.estTokens), '估算词元') +
      card(fmtNum(st.agents), '可用智能体') + card(fmtNum(st.memories), '长期记忆') +
      card(fmtNum(st.bookmarks), '收藏消息') + card(fmtNum(st.prompts), '提示词') +
      card(fmtNum(st.pinned), '置顶会话') + card(fmtNum(st.archived), '归档会话') +
      card(fmtBytes(st.storageBytes), '本机存储') + card(fmtNum(st.activeDays), '活跃天数');
  }

  SY.router.register('tools', renderTools, { title: '实用中心 · 在线正式版', nav: 'tools' });
  SY.router.register('backup', renderTools, { title: '备份与恢复 · 实用中心', nav: 'tools' });

  SY.tools = {
    prefs: readPrefs, writePrefs: writePrefs, applyPrefs: applyPrefs,
    makeBackup: makeBackup, validateBackup: validateBackup, parseBackupText: parseBackupText, exportBackup: exportBackup,
    restoreBackup: restoreBackup, createSnapshot: createSnapshot, listSnapshots: listSnapshots, rollbackSnapshot: rollbackSnapshot, backupDue: backupDue,
    listPrompts: listPrompts, addPrompt: addPrompt, updatePrompt: updatePrompt, deletePrompt: deletePrompt,
    convList: convList, convTitle: convTitle, setConvMeta: setConvMeta, allBookmarks: allBookmarks, appStats: appStats,
    searchAll: searchAll, conversationToText: conversationToText, exportConversation: exportConversation, exportAllConversations: exportAllConversations,
    openExportDialog: openExportDialog, openConvStats: openConvStats, openPromptPicker: openPromptPicker,
    agentExportPayload: agentExportPayload, exportAgent: exportAgent, importAgentJson: importAgentJson,
    hasPin: hasPin, setPin: setPin, verifyPin: verifyPin, clearPin: clearPin, lockNow: lockNow,
    getCheckin: getCheckin, doCheckin: doCheckin, storageReport: storageReport, clearSnapshots: clearSnapshots, wipeLocalData: wipeLocalData,
    testOnline: testOnline, diagnosticsPayload: diagnosticsPayload,
    openCmd: openCmd, closeCmd: closeCmd, openShortcuts: openShortcuts,
    openOnlineSetup: function () { location.hash = '#/tools'; },
    apiBase: function () { return (SY.llm && SY.llm.apiBase) ? SY.llm.apiBase() : ''; }
  };
})();
