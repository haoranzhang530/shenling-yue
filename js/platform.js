/* =========================================================
   Shenling Yue · API 开放服务平台前端
   - 纯原生 JS，无外部依赖；所有 API 均在用户选择的同源/本地服务上调用
   - 不存储明文 API Key 到 localStorage；只在当前页面内存中用于调试
   - 所有服务返回文本都通过 textContent 写入，避免 XSS
   ========================================================= */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var BASE_KEY = 'sy_api_platform_base';
  var statusHost = /github\.io$/i.test(location.hostname || '');
  var state = { base: '', config: null, keys: [], stats: null, chatModels: [], connected: false, lastKey: '', loading: false, version: '', activeUsageId: '' };

  try { state.base = localStorage.getItem(BASE_KEY) || ''; } catch (e) { }
  if (location.protocol === 'file:' && !state.base) state.base = 'http://127.0.0.1:8080';

  function baseLabel() {
    if (state.base) return state.base.replace(/\/+$/, '');
    if (statusHost || location.protocol === 'file:') return 'http://127.0.0.1:8080';
    return location.origin.replace(/\/+$/, '');
  }
  function apiBase() { return baseLabel() + '/v1'; }
  function apiUrl(path) { return state.base ? state.base.replace(/\/+$/, '') + path : path; }
  function staticOnly() { return statusHost && !state.base; }
  function text(node, value) { node.textContent = value == null ? '' : String(value); return node; }
  function el(tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = String(value);
    return n;
  }
  function fmtNum(n) { try { return Number(n || 0).toLocaleString('zh-CN'); } catch (e) { return String(n || 0); } }
  function fmtTime(ms) {
    if (!ms) return '尚未使用';
    try {
      var d = new Date(Number(ms));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') +
        ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    } catch (e) { return '—'; }
  }
  var toastTimer = null;
  function toast(message, kind) {
    var node = $('#toast');
    if (!node) return;
    node.textContent = message;
    node.className = 'p-toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.className = 'p-toast'; }, 3200);
  }
  function setService(kind, label) {
    var pill = $('#svc-pill');
    if (!pill) return;
    pill.className = 'svc-pill ' + kind;
    var labelNode = $('span', pill) || pill;
    labelNode.textContent = label;
  }
  function showServiceDetail(htmlNode, message, isError) {
    var node = $('#service-detail');
    if (!node) return;
    node.className = 'svc-detail' + (isError ? ' error' : '');
    node.replaceChildren();
    if (htmlNode) node.appendChild(htmlNode); else node.textContent = message || '';
  }

  function keyState(k) {
    if (!k || !k.active) return { label: '已吊销', cls: 'revoked' };
    if (k.expired) return { label: '已过期', cls: 'expired' };
    if (k.enabled === false) return { label: '已停用', cls: 'disabled' };
    return { label: '启用中', cls: '' };
  }
  function fmtTokens(n) { return fmtNum(n) + ' tokens'; }
  function renderStats() {
    var st = state.stats || {};
    var set = function (id, value) { var n = document.getElementById(id); if (n) text(n, value); };
    set('stat-keys', (st.activeKeys == null ? '—' : fmtNum(st.activeKeys) + ' / ' + fmtNum(st.keys)));
    set('stat-keys-sub', st.activeKeys == null ? '等待统计' : ('启用 / 总数 · 停用 ' + fmtNum(st.disabledKeys) + ' · 过期 ' + fmtNum(st.expiredKeys) + ' · 吊销 ' + fmtNum(st.revokedKeys)));
    set('stat-requests', st.requests == null ? '—' : fmtNum(st.requests));
    set('stat-requests-sub', '累计请求');
    set('stat-tokens', st.tokensUsed == null ? '—' : fmtNum(st.tokensUsed));
    set('stat-tokens-sub', st.models && st.models.length ? ('模型：' + st.models.join(' / ')) : '用量按 Key 持久化');
    set('stat-today', (st.requestsToday == null ? '—' : fmtNum(st.requestsToday) + ' / ' + fmtNum(st.tokensToday)));
  }
  function loadStats() {
    if (staticOnly()) return Promise.resolve();
    return getJson('/api/platform/stats').then(function (data) { state.stats = (data && data.stats) || {}; renderStats(); }).catch(function () { });
  }
  function populateModelSelect() {
    var sel = $('#pg-model'); if (!sel) return;
    var list = state.chatModels && state.chatModels.length ? state.chatModels : ((state.config && state.config.models) || []);
    if (!list.length) return;
    var current = sel.value || ((state.config && state.config.defaultModel) || '');
    sel.replaceChildren();
    list.forEach(function (m) {
      var o = document.createElement('option');
      o.value = m.id || m;
      o.textContent = (m.id || m) + (m.name && m.name !== m.id ? ' · ' + m.name : '');
      sel.appendChild(o);
    });
    if (list.some(function (m) { return (m.id || m) === current; })) sel.value = current;
    else sel.value = list[0].id || list[0];
  }
  function renderModels() {
    var grid = $('#model-grid'); if (!grid) return;
    var list = state.chatModels && state.chatModels.length ? state.chatModels : ((state.config && state.config.models) || []);
    if (!list.length) return;
    grid.replaceChildren();
    list.forEach(function (m) {
      var card = el('button', 'p-model-card'); card.type = 'button';
      card.setAttribute('data-model-id', m.id || '');
      card.appendChild(el('b', '', m.name || m.id || ''));
      card.appendChild(el('span', '', (m.legacy ? '上一代兼容' : (m.brand ? '旗舰默认' : (m.thinking ? '深度思考' : '真实上游'))) + ' · ' + (m.id || '')));
      card.appendChild(el('small', '', (m.description || '') + (m.upstreamModel ? ' · 上游 ' + m.upstreamModel : '')));
      card.addEventListener('click', function () {
        var sel = $('#pg-model'); if (sel) sel.value = m.id || '';
        if ($('#playground')) $('#playground').scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast('已选择模型：' + (m.name || m.id || ''), 'ok');
      });
      grid.appendChild(card);
    });
  }
  function showUsage(kid) {
    if (!kid) return;
    var panel = $('#key-usage-panel'), body = $('#key-usage-body'), title = $('#key-usage-title');
    if (!panel || !body) return;
    panel.hidden = false; state.activeUsageId = kid;
    if (title) title.textContent = '最近请求日志 · ' + kid;
    body.textContent = '读取中…';
    getJson('/api/keys/' + encodeURIComponent(kid) + '/usage?limit=50').then(function (data) {
      var logs = (data && data.logs) || [];
      if (title) title.textContent = '最近请求日志 · ' + ((data.key && data.key.name) || kid) + '（' + logs.length + ' 条）';
      body.replaceChildren();
      if (!logs.length) { body.textContent = '还没有请求日志。发起一次对话后，这里会显示模型、token 与耗时。'; return; }
      var table = el('table'); var thead = el('thead'); var trh = el('tr');
      ['时间', '模型', 'prompt', 'completion', '合计', '耗时', '状态'].forEach(function (h) { trh.appendChild(el('th', '', h)); });
      thead.appendChild(trh); table.appendChild(thead);
      var tb = el('tbody');
      logs.forEach(function (l) {
        var tr = el('tr');
        [fmtTime(l.at), l.model || '—', fmtNum(l.promptTokens), fmtNum(l.completionTokens), fmtNum(l.tokens), String(l.durationMs || 0) + ' ms', l.status || 'ok'].forEach(function (v) { tr.appendChild(el('td', '', v)); });
        tb.appendChild(tr);
      });
      table.appendChild(tb); body.appendChild(table);
    }).catch(function (err) { body.textContent = '读取失败：' + (err.message || '网络错误'); });
  }

  function getJson(path, options) {
    options = options || {};
    options.cache = 'no-store';
    return fetch(apiUrl(path), options).then(function (res) {
      return res.text().then(function (raw) {
        var data = null;
        try { data = JSON.parse(raw || '{}'); } catch (e) { data = null; }
        if (!res.ok) {
          var msg = (data && data.error && data.error.message) || (data && data.message) || ('HTTP ' + res.status);
          var err = new Error(msg);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        if (!data || typeof data !== 'object') throw new Error('响应不是合法 JSON');
        return data;
      });
    });
  }

  function syncBaseUi() {
    $$('[data-api-base-label]').forEach(function (n) { n.textContent = state.base ? baseLabel() + '/v1' : (statusHost ? 'http://127.0.0.1:8080/v1' : location.origin + '/v1'); });
    var input = $('#api-base');
    if (input) input.value = state.base;
    renderCodeExamples();
  }

  function renderCodeExamples() {
    var base = apiBase();
    var curl = 'curl ' + base + '/chat/completions \\\n' +
      '  -H "Authorization: Bearer $SHENLING_YUE_API_KEY" \\\n' +
      '  -H "Content-Type: application/json" \\\n' +
      '  -d \'{\n' +
      '    "model": "xingyan-v1.2-pro",\n' +
      '    "messages": [\n' +
      '      {"role": "user", "content": "你好，Shenling Yue。"}\n' +
      '    ],\n' +
      '    "temperature": 0.9,\n' +
      '    "stream": false\n' +
      '  }\'';
    var py = 'import os\nimport requests\n\n' +
      'resp = requests.post(\n' +
      '    "' + base + '/chat/completions",\n' +
      '    headers={\n' +
      '        "Authorization": "Bearer " + os.environ["SHENLING_YUE_API_KEY"],\n' +
      '        "Content-Type": "application/json",\n' +
      '    },\n' +
      '    json={\n' +
      '        "model": "xingyan-v1.2-pro",\n' +
      '        "messages": [{"role": "user", "content": "你好，Shenling Yue。"}],\n' +
      '        "temperature": 0.9,\n' +
      '        "stream": False,\n' +
      '    },\n' +
      '    timeout=60,\n' +
      ')\n' +
      'print(resp.json()["choices"][0]["message"]["content"])';
    var js = 'const res = await fetch("' + base + '/chat/completions", {\n' +
      '  method: "POST",\n' +
      '  headers: {\n' +
      '    "Authorization": `Bearer ${process.env.SHENLING_YUE_API_KEY}`,\n' +
      '    "Content-Type": "application/json"\n' +
      '  },\n' +
      '  body: JSON.stringify({\n' +
      '    model: "xingyan-v1.2-pro",\n' +
      '    messages: [{ role: "user", content: "你好，Shenling Yue。" }],\n' +
      '    temperature: 0.9,\n' +
      '    stream: false\n' +
      '  })\n' +
      '});\n' +
      'const data = await res.json();\n' +
      'console.log(data.choices[0].message.content);';
    var c = $('#code-curl'); if (c) c.textContent = curl;
    var a = $('#quick-curl'); if (a) a.textContent = curl;
    var b = $('#quick-python'); if (b) b.textContent = py;
    var d = $('#quick-js'); if (d) d.textContent = js;
  }

  function paintConfig() {
    var c = state.config || {};
    var model = c.model || 'xingyan-v1.2-pro';
    var brand = c.brand || 'Xingyan V1.2 Pro';
    state.chatModels = (c.chatModels && c.chatModels.length) ? c.chatModels : (c.models || []);
    var detail = el('div');
    detail.appendChild(text(el('b'), '平台状态：'));
    detail.appendChild(document.createTextNode('API Platform ' + (c.platformVersion || '2.0.0') + ' · ' + (c.enabled ? '已连接 · 上游已启用' : '已连接 · 上游未配置') + ' · ' + (c.upgradePoints || 36) + ' 项升级'));
    detail.appendChild(el('br'));
    detail.appendChild(document.createTextNode('模型：' + brand + '（API 别名 ' + model + '） · 默认真实模型：' + (c.realByDefault ? '是' : '否')));
    detail.appendChild(el('br'));
    detail.appendChild(document.createTextNode('上游：' + (c.provider || '—') + ' / ' + (c.upstreamModel || '—') + ' · ' + (c.limits ? (c.limits.rpm + ' RPM · 默认 ' + fmtNum(c.limits.defaultQuota) + ' tokens/Key') : '')));
    populateModelSelect();
    renderModels();
    if (c.enabled) setService('on', '服务在线'); else setService('off', '上游未配置');
    showServiceDetail(detail, '', false);
    var note = $('#status-note');
    if (note) {
      note.textContent = c.enabled
        ? 'API 服务已连接。创建 Key 后可直接调用 /v1/chat/completions；也可先到在线调试体验。'
        : 'API 服务已连接，但服务端尚未配置上游大模型（SY_LLM_API_KEY）。请在本机 deploy/llm.env 配置后重启 serve.sh。';
    }
    var createNote = $('#create-note');
    if (createNote) createNote.textContent = '创建后可在下方控制台查看请求数、token 用量与最近使用时间；明文 Key 只显示一次。';
  }

  function renderKeys() {
    var list = $('#keys-list');
    if (!list) return;
    list.replaceChildren();
    var summary = $('#keys-summary');
    var keys = state.keys || [];
    var active = keys.filter(function (k) { var st = keyState(k); return st.label === '启用中'; }).length;
    var totalReq = keys.reduce(function (a, k) { return a + (Number(k.requests) || 0); }, 0);
    var totalTok = keys.reduce(function (a, k) { return a + (Number(k.tokensUsed) || 0); }, 0);
    if (summary) summary.textContent = keys.length ? (keys.length + ' 把 Key · ' + active + ' 启用 · 累计 ' + fmtNum(totalReq) + ' 次请求 / ' + fmtNum(totalTok) + ' tokens') : '尚无 Key';
    if (!keys.length) {
      var empty = el('div', 'empty-keys');
      empty.textContent = state.connected
        ? '还没有 API Key。在上方输入名称并点击「创建 Key」，即可开始调用 Xingyan V1.2 Pro / Shenling Yue V1.2.3。'
        : (staticOnly() ? '当前是静态文档页面，还没有连接本地 API 服务。请在电脑上运行 ./serve.sh 并打开 http://127.0.0.1:8080/platform.html。' : '尚未连接本地 API 服务。请确认 server.py 已启动或填写正确的 API 服务地址。');
      list.appendChild(empty);
      return;
    }
    keys.forEach(function (k) {
      var row = el('div', 'key-row');
      row.setAttribute('data-key-id', k.id || '');
      var st = keyState(k);
      var name = el('div', 'k-name');
      name.appendChild(el('b', '', k.name || '未命名 Key'));
      var meta = el('div', 'k-meta');
      meta.appendChild(el('code', '', (k.prefix || '') + '…'));
      meta.appendChild(el('span', 'k-state' + (st.cls ? ' ' + st.cls : ''), st.label));
      if (k.description) meta.appendChild(el('span', 'k-desc', k.description));
      name.appendChild(meta);
      var stats = el('div', 'k-stats');
      stats.appendChild(document.createTextNode('请求 '));
      stats.appendChild(el('b', '', fmtNum(k.requests)));
      stats.appendChild(document.createTextNode(' 次 · '));
      stats.appendChild(el('b', '', fmtNum(k.tokensUsed)));
      stats.appendChild(document.createTextNode(' / ' + fmtNum(k.quota) + ' tokens'));
      stats.appendChild(el('br'));
      stats.appendChild(document.createTextNode('prompt ' + fmtNum(k.promptTokens) + ' · completion ' + fmtNum(k.completionTokens)));
      var time = el('div', 'k-time');
      time.appendChild(document.createTextNode('创建 ' + fmtTime(k.createdAt) + ' · 最近 ' + fmtTime(k.lastUsedAt)));
      time.appendChild(el('br'));
      time.appendChild(document.createTextNode(k.expiresAt ? ('有效期至 ' + fmtTime(k.expiresAt)) : '永不过期'));
      var actions = el('div', 'k-actions');
      function act(name, label, cls, disabled) {
        var b = el('button', 'k-btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.disabled = !!disabled;
        b.setAttribute('data-key-action', name); b.setAttribute('data-key-id', k.id || '');
        b.setAttribute('aria-label', label + ' ' + (k.name || 'API Key'));
        actions.appendChild(b); return b;
      }
      act('edit', '编辑', '', !k.active);
      act('toggle', k.enabled === false ? '启用' : '停用', '', !k.active);
      act('rotate', '轮换', '', !k.active);
      act('usage', '用量', '', false);
      act('reset', '重置', '', !k.active);
      var revoke = act('revoke', k.active ? '吊销' : '已吊销', 'k-revoke', !k.active);
      revoke.setAttribute('data-revoke', k.id || '');
      row.appendChild(name); row.appendChild(stats); row.appendChild(time); row.appendChild(actions);
      list.appendChild(row);
    });
  }

  function loadKeys() {
    if (staticOnly()) { state.keys = []; state.connected = false; renderKeys(); return Promise.resolve(); }
    return getJson('/api/keys').then(function (data) {
      state.keys = Array.isArray(data.keys) ? data.keys : [];
      state.connected = true;
      renderKeys();
      loadStats();
    }).catch(function (err) {
      state.keys = [];
      renderKeys();
      var node = $('#keys-list');
      if (node && state.connected) {
        node.replaceChildren(el('div', 'empty-keys', '读取 Key 列表失败：' + (err.message || '网络错误')));
      }
    });
  }

  function connect() {
    if (staticOnly()) {
      state.connected = false;
      state.config = null;
      setService('static', '静态文档模式');
      var n = $('#service-detail');
      if (n) { n.className = 'svc-detail'; n.textContent = '当前是静态文档页面，没有连接到本地 API 服务。请在电脑上运行 ./serve.sh，然后打开 http://127.0.0.1:8080/platform.html；或在上方填写可访问的 API 服务地址。'; }
      var note = $('#status-note');
      if (note) note.textContent = '接口文档、示例与页面可以离线浏览；创建 Key 与 Playground 需要连接 server.py。';
      renderKeys();
      return Promise.resolve();
    }
    setService('checking', '正在检测服务');
    return getJson('/api/platform/config').then(function (data) {
      state.config = data;
      state.connected = true;
      paintConfig();
      return loadKeys();
    }).catch(function (err) {
      state.connected = false;
      state.config = null;
      setService('error', '服务未连接');
      showServiceDetail(null, '无法连接 API 服务：' + (err.message || '网络错误'), true);
      var note = $('#status-note');
      if (note) note.textContent = '请确认本机 server.py 已启动（./serve.sh），并且 API 服务地址正确；静态 GitHub Pages 页面不包含后端服务。';
      renderKeys();
    });
  }

  function saveBase() {
    var input = $('#api-base');
    var value = (input && input.value || '').trim().replace(/\/+$/, '');
    if (value) {
      try {
        var u = new URL(value);
        if (!/^https?:$/.test(u.protocol)) throw new Error('protocol');
      } catch (e) {
        toast('API 服务地址必须是 http:// 或 https:// 开头的地址', 'err');
        return;
      }
    }
    state.base = value;
    try {
      if (value) localStorage.setItem(BASE_KEY, value); else localStorage.removeItem(BASE_KEY);
    } catch (e) { }
    syncBaseUi();
    connect();
  }

  function createKey(evt) {
    if (evt) evt.preventDefault();
    if (staticOnly()) { toast('请先运行 ./serve.sh 并打开 http://127.0.0.1:8080/platform.html', 'err'); return; }
    var input = $('#key-name');
    var btn = $('#key-create');
    var name = input ? input.value.trim() : '';
    var quotaInput = $('#key-quota'); var quota = quotaInput && quotaInput.value ? Number(quotaInput.value) : null;
    var expiry = $('#key-expiry') ? $('#key-expiry').value : '';
    var desc = $('#key-desc') ? $('#key-desc').value.trim() : '';
    var tags = $('#key-tags') ? $('#key-tags').value : '';
    var body = { name: name, description: desc, tags: tags };
    if (quota) body.quota = quota;
    if (expiry) body.expiresInDays = Number(expiry);
    if (btn) btn.disabled = true;
    getJson('/api/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (data) {
        if (!data || !data.key) throw new Error('服务端没有返回 API Key');
        state.lastKey = data.key;
        var box = $('#key-reveal');
        var val = $('#key-reveal-value');
        var pg = $('#pg-key');
        if (val) text(val, data.key);
        if (box) box.hidden = false;
        if (pg) pg.value = data.key;
        if (input) input.value = '';
        ['#key-quota', '#key-desc', '#key-tags'].forEach(function (q) { var n = $(q); if (n) n.value = ''; });
        var ex = $('#key-expiry'); if (ex) ex.value = '';
        toast('API Key 已创建，明文只显示这一次', 'ok');
        return loadKeys();
      })
      .catch(function (err) { toast('创建失败：' + (err.message || '未知错误'), 'err'); })
      .then(function () { if (btn) btn.disabled = false; });
  }

  function handleKeyAction(evt) {
    var btn = evt.target && evt.target.closest ? evt.target.closest('[data-key-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-key-action');
    var id = btn.getAttribute('data-key-id');
    if (!id) return;
    var k = (state.keys || []).filter(function (x) { return x.id === id; })[0] || {};
    function finish(msg) { toast(msg, 'ok'); return loadKeys(); }
    function fail(err) { btn.disabled = false; toast('操作失败：' + (err.message || '未知错误'), 'err'); }
    if (action === 'usage') { showUsage(id); return; }
    if (action === 'edit') {
      var newName = window.prompt('重命名 API Key', k.name || '');
      if (newName === null) return;
      var newDesc = window.prompt('描述（可留空）', k.description || '');
      if (newDesc === null) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newName, description: newDesc }) }).then(function () { return finish('API Key 已更新'); }).catch(fail);
      return;
    }
    if (action === 'toggle') {
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !(k.enabled !== false) }) })
        .then(function () { return finish(k.enabled === false ? 'API Key 已启用' : 'API Key 已停用'); }).catch(fail);
      return;
    }
    if (action === 'rotate') {
      if (!window.confirm('确认轮换这把 API Key？旧 secret 会立即失效。')) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id) + '/rotate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (data) {
          if (!data || !data.key) throw new Error('服务端没有返回新 Key');
          state.lastKey = data.key;
          var val = $('#key-reveal-value'); var box = $('#key-reveal'); var pg = $('#pg-key');
          if (val) text(val, data.key); if (box) box.hidden = false; if (pg) pg.value = data.key;
          toast('API Key 已轮换，新明文只显示这一次', 'ok');
          return loadKeys();
        }).catch(fail);
      return;
    }
    if (action === 'reset') {
      if (!window.confirm('确认重置这把 API Key 的请求数、token 用量与日志？')) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id) + '/reset-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function () { return finish('用量已重置'); }).catch(fail);
      return;
    }
    if (action === 'revoke') {
      if (!window.confirm('确认吊销这把 API Key？吊销后立即失效，且不可恢复。')) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () { return finish('API Key 已吊销'); }).catch(fail);
    }
  }

  function copyText(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy'); ta.remove();
        if (ok) resolve(); else reject(new Error('copy_failed'));
      } catch (e) { reject(e); }
    });
  }

  function showKeyValue() { var n = $('#key-reveal-value'); return n ? n.textContent : ''; }

  function bindPlayground() {
    var temp = $('#pg-temperature');
    var tempOut = $('#pg-temperature-val');
    if (temp && tempOut) temp.addEventListener('input', function () { tempOut.textContent = Number(temp.value).toFixed(2); });
    var btn = $('#playground-send');
    if (btn) btn.addEventListener('click', function () {
      var key = ($('#pg-key') && $('#pg-key').value || '').trim();
      var prompt = ($('#pg-prompt') && $('#pg-prompt').value || '').trim();
      var stream = !!($('#pg-stream') && $('#pg-stream').checked);
      var output = $('#playground-output');
      var meta = $('#pg-meta');
      if (!key) { toast('请先创建或填入 API Key', 'err'); return; }
      if (!prompt) { toast('请输入消息内容', 'err'); return; }
      if (staticOnly()) { toast('静态页面无法直接连接；请使用本机 serve.sh 地址', 'err'); return; }
      var payload = { model: ($('#pg-model') && $('#pg-model').value) || 'xingyan-v1.2-pro', messages: [{ role: 'user', content: prompt }], temperature: Number(temp && temp.value || 0.9), max_tokens: 1024, stream: stream };
      btn.disabled = true;
      if (meta) meta.textContent = '请求中…';
      if (output) output.textContent = '正在等待 Shenling Yue 的回复…';
      fetch(apiUrl('/v1/chat/completions'), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) {
          return res.text().then(function (raw) {
            var msg = 'HTTP ' + res.status;
            try { var j = JSON.parse(raw); msg = (j.error && j.error.message) || j.message || msg; } catch (e) { }
            throw new Error(msg);
          });
        }
        if (!stream) return res.json().then(function (j) {
          var textValue = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '';
          if (output) output.textContent = textValue || JSON.stringify(j, null, 2);
          if (meta) meta.textContent = '完成 · 模型 ' + (j.model || 'xingyan-v1.2-pro') + (j.usage ? ' · ' + fmtNum(j.usage.total_tokens) + ' tokens' : '');
        });
        if (!res.body || !res.body.getReader) return res.text().then(function (raw) { if (output) output.textContent = raw; });
        var reader = res.body.getReader();
        var decoder = new TextDecoder('utf-8');
        var buf = '', full = '';
        function appendDelta(str) {
          full += str;
          if (output) output.textContent = full;
        }
        function pump() {
          return reader.read().then(function (part) {
            if (part.done) {
              if (meta) meta.textContent = '完成 · SSE 流式 · ' + fmtNum(full.length) + ' 字符';
              return;
            }
            buf += decoder.decode(part.value, { stream: true });
            var blocks = buf.split('\n\n');
            buf = blocks.pop() || '';
            blocks.forEach(function (block) {
              block.split('\n').forEach(function (line) {
                if (line.indexOf('data:') !== 0) return;
                var data = line.slice(5).trim();
                if (!data || data === '[DONE]') return;
                try {
                  var obj = JSON.parse(data);
                  var delta = obj.choices && obj.choices[0] && obj.choices[0].delta && obj.choices[0].delta.content;
                  if (delta) appendDelta(delta);
                  if (obj.usage && meta) meta.textContent = '流式完成 · ' + fmtNum(obj.usage.total_tokens) + ' tokens';
                } catch (e) { }
              });
            });
            return pump();
          });
        }
        return pump();
      }).catch(function (err) {
        if (output) output.textContent = '请求失败：' + (err.message || '网络错误');
        if (meta) meta.textContent = '请求失败';
        toast('请求失败：' + (err.message || '网络错误'), 'err');
      }).then(function () { btn.disabled = false; });
    });
  }

  function refreshVersion() {
    if (location.protocol === 'file:') return;
    fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (!v) return;
      state.version = v.version || '';
      $$('[data-app-version]').forEach(function (n) { n.textContent = 'v' + (v.version || ''); });
    }).catch(function () { });
  }

  function init() {
    if (statusHost && !state.base) {
      setService('static', '静态文档模式');
      showServiceDetail(null, '当前是静态文档页面，没有连接到本地 API 服务。请在电脑上运行 ./serve.sh，然后打开 http://127.0.0.1:8080/platform.html。', false);
    }
    syncBaseUi();
    var apiInput = $('#api-base');
    if (apiInput) apiInput.value = state.base;
    refreshVersion();
    bindPlayground();
    var form = $('#key-create-form'); if (form) form.addEventListener('submit', createKey);
    var revealCopy = $('#key-reveal-copy'); if (revealCopy) revealCopy.addEventListener('click', function () {
      var v = showKeyValue(); if (!v) return;
      copyText(v).then(function () { toast('API Key 已复制', 'ok'); }).catch(function () { toast('复制失败，请手动选择 Key', 'err'); });
    });
    var revealUse = $('#key-reveal-use'); if (revealUse) revealUse.addEventListener('click', function () {
      var input = $('#pg-key'); if (input) input.value = showKeyValue();
      if ($('#playground')) $('#playground').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    var save = $('#api-base-save'); if (save) save.addEventListener('click', saveBase);
    var r1 = $('#refresh-keys'); if (r1) r1.addEventListener('click', loadKeys);
    var r2 = $('#refresh-keys-2'); if (r2) r2.addEventListener('click', loadKeys);
    var keysList = $('#keys-list'); if (keysList) keysList.addEventListener('click', handleKeyAction);
    var usageClose = $('#key-usage-close'); if (usageClose) usageClose.addEventListener('click', function () { var p = $('#key-usage-panel'); if (p) p.hidden = true; });
    $$('.p-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var lang = tab.getAttribute('data-code-tab');
        $$('.p-tab').forEach(function (t) { var on = t === tab; t.classList.toggle('active', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
        $$('[data-code-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-code-pane') !== lang; });
      });
    });
    var copyButtons = $$('.copy-code');
    copyButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-copy') || '');
        if (!target) return;
        copyText(target.textContent || '').then(function () { toast('示例已复制', 'ok'); }).catch(function () { toast('复制失败，请手动选择文本', 'err'); });
      });
    });
    connect();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
