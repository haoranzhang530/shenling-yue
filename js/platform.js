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
  var state = { base: '', config: null, keys: [], connected: false, lastKey: '', loading: false, version: '' };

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
      '    "model": "shenling-yue-v1.2.3",\n' +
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
      '        "model": "shenling-yue-v1.2.3",\n' +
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
      '    model: "shenling-yue-v1.2.3",\n' +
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
    var model = c.model || 'shenling-yue-v1.2.3';
    var brand = c.brand || 'Shenling Yue V1.2.3';
    var detail = el('div');
    detail.appendChild(text(el('b'), '服务状态：'));
    detail.appendChild(document.createTextNode(c.enabled ? '已连接 · 上游已启用' : '已连接 · 上游未配置'));
    detail.appendChild(el('br'));
    detail.appendChild(document.createTextNode('模型：' + brand + '（API 别名 ' + model + '）'));
    detail.appendChild(el('br'));
    detail.appendChild(document.createTextNode('上游：' + (c.provider || '—') + ' / ' + (c.upstreamModel || '—') + ' · ' + (c.limits ? (c.limits.rpm + ' RPM · 默认 ' + fmtNum(c.limits.defaultQuota) + ' tokens/Key') : '')));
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
    var active = keys.filter(function (k) { return k.active; }).length;
    var totalReq = keys.reduce(function (a, k) { return a + (Number(k.requests) || 0); }, 0);
    var totalTok = keys.reduce(function (a, k) { return a + (Number(k.tokensUsed) || 0); }, 0);
    if (summary) summary.textContent = keys.length ? (keys.length + ' 把 Key · ' + active + ' 启用 · 累计 ' + fmtNum(totalReq) + ' 次请求 / ' + fmtNum(totalTok) + ' tokens') : '尚无 Key';
    if (!keys.length) {
      var empty = el('div', 'empty-keys');
      empty.textContent = state.connected
        ? '还没有 API Key。在上方输入名称并点击「创建 Key」，即可开始调用 Shenling Yue V1.2.3。'
        : (staticOnly() ? '当前是静态文档页面，还没有连接本地 API 服务。请在电脑上运行 ./serve.sh 并打开 http://127.0.0.1:8080/platform.html。' : '尚未连接本地 API 服务。请确认 server.py 已启动或填写正确的 API 服务地址。');
      list.appendChild(empty);
      return;
    }
    keys.forEach(function (k) {
      var row = el('div', 'key-row');
      row.setAttribute('data-key-id', k.id || '');
      var name = el('div', 'k-name');
      name.appendChild(el('b', '', k.name || '未命名 Key'));
      var meta = el('div', 'k-meta');
      meta.appendChild(el('code', '', (k.prefix || '') + '…'));
      meta.appendChild(el('span', 'k-state' + (k.active ? '' : ' revoked'), k.active ? '启用中' : '已吊销'));
      name.appendChild(meta);
      var stats = el('div', 'k-stats');
      stats.appendChild(document.createTextNode('请求 '));
      stats.appendChild(el('b', '', fmtNum(k.requests)));
      stats.appendChild(document.createTextNode(' 次 · '));
      stats.appendChild(el('b', '', fmtNum(k.tokensUsed)));
      stats.appendChild(document.createTextNode(' / ' + fmtNum(k.quota) + ' tokens'));
      var time = el('div', 'k-time');
      time.appendChild(document.createTextNode('创建 ' + fmtTime(k.createdAt) + ' · 最近 ' + fmtTime(k.lastUsedAt)));
      var btn = el('button', 'k-revoke', k.active ? '吊销' : '已吊销');
      btn.type = 'button';
      btn.disabled = !k.active;
      btn.setAttribute('data-revoke', k.id || '');
      btn.setAttribute('aria-label', (k.active ? '吊销 ' : '已吊销 ') + (k.name || 'API Key'));
      row.appendChild(name); row.appendChild(stats); row.appendChild(time); row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function loadKeys() {
    if (staticOnly()) { state.keys = []; state.connected = false; renderKeys(); return Promise.resolve(); }
    return getJson('/api/keys').then(function (data) {
      state.keys = Array.isArray(data.keys) ? data.keys : [];
      state.connected = true;
      renderKeys();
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
    if (btn) btn.disabled = true;
    getJson('/api/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name }) })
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
        toast('API Key 已创建，明文只显示这一次', 'ok');
        return loadKeys();
      })
      .catch(function (err) { toast('创建失败：' + (err.message || '未知错误'), 'err'); })
      .then(function () { if (btn) btn.disabled = false; });
  }

  function revokeKey(evt) {
    var btn = evt.target && evt.target.closest ? evt.target.closest('[data-revoke]') : null;
    if (!btn) return;
    var id = btn.getAttribute('data-revoke');
    if (!id) return;
    if (!window.confirm('确认吊销这把 API Key？吊销后立即失效，且不可恢复。')) return;
    btn.disabled = true;
    getJson('/api/keys/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
      toast('API Key 已吊销', 'ok');
      return loadKeys();
    }).catch(function (err) {
      btn.disabled = false;
      toast('吊销失败：' + (err.message || '未知错误'), 'err');
    });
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
      var payload = { model: ($('#pg-model') && $('#pg-model').value) || 'shenling-yue-v1.2.3', messages: [{ role: 'user', content: prompt }], temperature: Number(temp && temp.value || 0.9), max_tokens: 1024, stream: stream };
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
          if (meta) meta.textContent = '完成 · 模型 ' + (j.model || 'shenling-yue-v1.2.3') + (j.usage ? ' · ' + fmtNum(j.usage.total_tokens) + ' tokens' : '');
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
    var keysList = $('#keys-list'); if (keysList) keysList.addEventListener('click', revokeKey);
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
