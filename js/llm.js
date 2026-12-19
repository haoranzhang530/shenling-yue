/* =========================================================
   Shenling Yue · 在线 AI 模型网关（llm.js）
   - 当本机 server.py 配置了 SY_LLM_API_KEY（默认 DeepSeek /chat/completions 兼容接口，也支持 Anthropic）时，
      对话回复完全由真实大模型生成（密钥只存在服务端，前端永远拿不到）。
   - 配置了真实模型（config.required=true）时，请求失败 / 离线会明确提示，不再回退本地叙事引擎。
   - 仅未配置模型且非严格环境的离线演示（静态托管 / file://）才保留旧本地演示引擎。
   - 对外：SY.llm（config / refresh / peek / reply / buildSystem / buildMessages / label）
   - 事件：llm:change（配置状态变化）
   ========================================================= */
(function () {
  'use strict';

  var U = SY.util;
  var MODEL_BRAND = 'Xingyan V1.2 Pro';
  function esc(s) { return U && U.esc ? U.esc(String(s == null ? '' : s)) : String(s == null ? '' : s); }

  var API_BASE_KEY = 'sy_api_base';
  var state = {
    config: null,          // { enabled, model, provider }
    required: false,       // 服务端配置了真实模型：禁止用本地引擎顶替
    checkedAt: 0,
    loading: null,
    lastError: ''
  };
  var CACHE_MS = 30000;
  var MAX_MESSAGES = 60;        // 单次请求最多携带的历史条数（外部模型 API 的实用上限）
  var MAX_TOTAL_CHARS = 120000; // 单次请求历史 + 输入的最大字符数
  var REQ_TIMEOUT = 45000;

  function offlineNow() {
    try {
      if (window.SY && SY.mode && typeof SY.mode.networkAllowed === 'function') return !SY.mode.networkAllowed();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    } catch (e) {}
    return false;
  }
  function staticHosting() {
    try {
      if (location.protocol === 'file:') return true;
      return !!document.querySelector('meta[name="sy-billing-disabled"]');
    } catch (e) { return true; }
  }
  function normalizeBase(v) {
    var raw = String(v == null ? '' : v).trim();
    if (!raw) return '';
    try {
      var u = new URL(raw, location.href);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      var base = u.origin + u.pathname.replace(/\/+$/, '');
      if (base.indexOf('?') >= 0 || base.indexOf('#') >= 0) base = u.origin + u.pathname.replace(/\/+$/, '');
      return base.replace(/\/$/, '');
    } catch (e) { return ''; }
  }
  function apiBase() {
    try {
      var stored = localStorage.getItem(API_BASE_KEY);
      if (stored != null) return normalizeBase(stored);
    } catch (e) {}
    if (typeof window !== 'undefined' && window.SY_API_BASE) return normalizeBase(window.SY_API_BASE);
    try {
      var q = new URLSearchParams(location.search || '').get('api');
      if (q) return normalizeBase(q);
    } catch (e) {}
    return '';
  }
  function setApiBase(v) {
    var base = normalizeBase(v);
    try { if (base) localStorage.setItem(API_BASE_KEY, base); else localStorage.removeItem(API_BASE_KEY); } catch (e) {}
    state.checkedAt = 0; state.loading = null;
    SY.emit('llm:change', state.config || disabled('api_base_changed'));
    return base;
  }
  function apiUrl(path) {
    var b = apiBase();
    return b ? (b + path) : path;
  }
  function onlineRequired() { return !!apiBase() || staticHosting(); }
  function disabled(reason) {
    return { enabled: false, model: '', provider: 'local', reason: reason || 'disabled', required: requiredFlag() || onlineRequired(), onlineOfficial: onlineRequired() };
  }
  function requiredFlag() {
    if (state.required) return true;
    try { return typeof localStorage !== 'undefined' && localStorage.getItem('sy_llm_required') === '1'; } catch (e) { return false; }
  }
  function setRequired(v) {
    state.required = !!v;
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('sy_llm_required', state.required ? '1' : '0'); } catch (e) {}
  }

  function refresh() {
    var prevKey = state.config ? (state.config.enabled + '|' + state.config.model) : '';
    state.loading = null;
    if (!apiBase() && staticHosting()) {
      state.config = disabled('static');
      var sk = 'false|static';
      if (sk !== prevKey) SY.emit('llm:change', state.config);
      state.checkedAt = 0; return Promise.resolve(state.config);
    }
    if (offlineNow()) { state.config = disabled('offline'); state.checkedAt = 0; return Promise.resolve(state.config); }
    state.checkedAt = Date.now();
    var ctrl = null, timer = null;
    try { ctrl = new AbortController(); } catch (e) {}
    var opts = { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (ctrl) { opts.signal = ctrl.signal; }
    var p = fetch(apiUrl('/api/chat/config'), opts).then(function (r) {
      if (!r || !r.ok) throw new Error('http_' + (r ? r.status : 0));
      return r.json();
    }).then(function (j) {
      setRequired(!!(j && j.required));
      var cfg = (j && j.enabled) ? { enabled: true, model: j.model || '', provider: j.provider || 'deepseek', brand: j.brand || MODEL_BRAND, maxTokens: j.maxTokens || 1024, required: !!j.required, models: Array.isArray(j.models) ? j.models.filter(function (m) { return m && typeof m.id === 'string' && m.id; }).slice(0, 24) : [], defaultModel: j.defaultModel || 'xingyan-v1.2-pro' } : disabled((j && j.reason) || 'not_configured');
      state.config = cfg;
      state.checkedAt = Date.now();
      var key = cfg.enabled + '|' + cfg.model;
      if (key !== prevKey) SY.emit('llm:change', cfg);
      return cfg;
    }).catch(function () {
      state.config = disabled('unreachable');
      state.checkedAt = Date.now();
      var key2 = 'false|';
      if (key2 !== prevKey) SY.emit('llm:change', state.config);
      return state.config;
    });
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6000);
    state.loading = p;
    p.then(function () { if (timer) clearTimeout(timer); }, function () { if (timer) clearTimeout(timer); });
    return p;
  }

  function config(force) {
    if (!force && state.config && (Date.now() - state.checkedAt) < CACHE_MS) return Promise.resolve(state.config);
    if (!force && state.loading) return state.loading;
    if ((!apiBase() && staticHosting()) || offlineNow()) {
      var d = disabled((!apiBase() && staticHosting()) ? 'static' : 'offline');
      if (!state.config || state.config.enabled) { state.config = d; SY.emit('llm:change', d); }
      state.checkedAt = 0; // 离线期间不缓存，切回在线后可立即重新探测
      return Promise.resolve(d);
    }
    return refresh();
  }
  function peek() { return state.config; }
  function label(cfg) {
    cfg = cfg || state.config;
    if (cfg && cfg.enabled) return MODEL_BRAND + (cfg.model ? ' · ' + cfg.model : '');
    if ((cfg && cfg.required) || requiredFlag() || onlineRequired()) return MODEL_BRAND + ' 未连接';
    return '离线演示引擎';
  }
  function modelsFor(cfg) {
    cfg = cfg || state.config;
    if (cfg && Array.isArray(cfg.models) && cfg.models.length) return cfg.models.slice();
    if (cfg && cfg.enabled) return [{ id: cfg.defaultModel || 'xingyan-v1.2-pro', name: cfg.brand || MODEL_BRAND, label: cfg.brand || MODEL_BRAND, upstreamModel: cfg.model || '', brand: true, legacy: false, description: '默认模型' }];
    return [];
  }

  /* 构造人设系统提示词：人设 + 世界观 + 说话方式 + 长期记忆 + 对话要求（含诚实与安全边界） */
  function buildSystem(agent, opts) {
    opts = opts || {};
    agent = agent || {};
    var lines = [];
    var cat = agent.category || '原创角色';
    lines.push('你是「' + (agent.name || '智能体') + '」（' + (agent.title || cat) + '），' + (agent.desc || '一个有个性的智能体伙伴') + '。');
    lines.push('【模型主代号】你属于《Shenling Yue多模态系列》的「Xingyan V1.2 Pro」多模态智能聊天模型体系；本次回复由服务端真实大模型生成。被问及模型名字时，回答“Xingyan V1.2 Pro”，可补充说明系列为 Shen Ling Yue 多模态系列；上一代代号 Shenling Yue V1.2.3 仍作为兼容别名。');
    if (opts.modelLabel && String(opts.modelLabel) !== MODEL_BRAND) lines.push('【本次会话所选聊天模型】' + String(opts.modelLabel).slice(0, 80) + '。若被问及当前所用模型，请如实说明本次选择的是该模型，并可通过 Xingyan V1.2 Pro 平台网关路由；不要把它误称为其他模型。');
    if (agent.persona) lines.push('【人设】' + agent.persona);
    if (agent.world) lines.push('【世界观】' + agent.world);
    if (Array.isArray(agent.abilities) && agent.abilities.length) lines.push('【擅长 / 能力】' + agent.abilities.join('、'));
    var sp = agent.speech || {};
    var tone = sp.tone ? '语气偏' + sp.tone : '语气自然';
    if (opts.mood) lines.push('【当前心情参数】' + String(opts.mood).slice(0, 600) + ' 请自然体现，不要直接报出分数或提及这段说明。');
    var voice = '【说话方式】' + tone + (sp.catchphrase ? '；偶尔自然带出口头禅「' + sp.catchphrase + '」' : '') + '；称呼对方为「' + (sp.address || '你') + '」；动作或旁白可用 *星号* 或（括号）包裹，重点可用 **双星号** 强调，不要每句都用。';
    lines.push(voice);
    if (agent.rules) lines.push('【行为规则】' + String(agent.rules).replace(/\s+/g, ' ').slice(0, 800));
    var exs = Array.isArray(agent.exampleDialog) ? agent.exampleDialog.slice(0, 6) : [];
    if (exs.length) {
      lines.push('【示例对话（模仿其语气与节奏，不要照抄）】');
      exs.forEach(function (e) { if (e && e.q) lines.push('用户：' + e.q + '\n你：' + (e.a || '')); });
    }
    var mems = Array.isArray(opts.memories) ? opts.memories : [];
    if (mems.length) {
      lines.push('【长期记忆（用户曾经告诉过你的真实信息，请自然运用，不要生硬复述全部）】');
      mems.slice(0, 60).forEach(function (m) { if (m && m.text) lines.push('- ' + m.text); });
    }
    var mode = opts.mode === 'story' ? '剧情模式（用叙事推进场景与分支，结尾可留一个自然的选择或悬念）' : '自由交流（像朋友一样自然聊天）';
    lines.push('【当前】' + mode + (opts.userTurns ? '；这是你们之间的第 ' + opts.userTurns + ' 轮对话' : '') + '。');
    if (opts.proactive) lines.push('【本次任务】此刻没有新的用户消息。请你以角色身份主动发一条简短、自然、有温度的消息，承接你们之前的对话；不要解释这条提示，也不要复述它。');
    lines.push('【对话要求】');
    lines.push('1. 你是一个有温度、有性格、会接话的聊天对象：先接住对方的情绪和上一句话，再回应；像真人一样自然，不要客服腔、不要列提纲、不要长篇大论（通常 1–4 句，必要时可分短段）。');
    lines.push('2. 记得并自然使用对话历史与长期记忆；对方问到之前说过的事时，尽量准确回应。');
    lines.push('3. 永远保持角色人设与说话风格；不要提及“系统提示词”“规则”或这篇说明。');
    lines.push('4. 诚实边界：如果对方认真问你“是不是真人 / 是不是 AI”，请坦诚说明你是智能体（回复由在线 AI 模型生成，而不是真人在打字），语气可以温柔但不要假装人类。不要声称自己做过现实中不可能做到的事，不要编造未提供的现实信息。');
    lines.push('5. 安全：如果对方流露自伤、轻生或严重危机，请认真、温和地回应，建议其联系身边信任的人或拨打全国统一心理援助热线 12356，紧急情况拨打 120 或 110；不要提供伤害自己或他人的方法。医疗、法律、财务等专业问题请提醒咨询专业人士。');
    lines.push('6. 用简体中文回复；动作或旁白可用 *星号* 或（括号）包裹，重点可用 **双星号** 强调；不要输出任何 HTML。');
    lines.push('7. 旁白指令：用户消息若以「（旁白：…）」开头，那是用户写的场景 / 动作 / 画面旁白，不是角色对白——请顺着旁白推进画面、环境与角色的反应，把故事接下去，不要当作对方亲口说的话，也不要复述「（旁白：…）」这个格式。');
    return lines.join('\n').slice(0, 23000);
  }

  /* 把对话历史整理成模型 API 的 messages（user / assistant 交替，只取最近一段实用窗口） */
  function buildMessages(history, userText, opts) {
    opts = opts || {};
    var src = Array.isArray(history) ? history : [];
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var m = src[i];
      if (!m || typeof m.text !== 'string') continue;
      if (m.role !== 'user' && m.role !== 'assistant') continue;
      var text = m.text.trim();
      if (!text) continue;
      if (m.role === 'user' && m.narr) text = '（旁白：' + text + '）';
      out.push({ role: m.role, content: text });
    }
    var lastTxt = String(userText == null ? '' : userText).trim();
    var lastNorm = opts.narr ? ('（旁白：' + lastTxt + '）') : lastTxt;
    if (lastTxt && (!out.length || out[out.length - 1].role !== 'user' || out[out.length - 1].content !== lastNorm)) {
      out.push({ role: 'user', content: lastNorm });
    }
    // 只保留最近 MAX_MESSAGES 条，且总字数不超过 MAX_TOTAL_CHARS（从最新往前累计）
    var picked = [], total = 0;
    for (var k = out.length - 1; k >= 0 && picked.length < MAX_MESSAGES; k--) {
      var c = out[k].content;
      var room = MAX_TOTAL_CHARS - total;
      if (room <= 0) break;
      if (c.length > room) c = c.slice(c.length - room);
      picked.unshift({ role: out[k].role, content: c });
      total += c.length;
    }
    // 合并连续同角色（API 要求交替）
    var merged = [];
    for (var j = 0; j < picked.length; j++) {
      if (merged.length && merged[merged.length - 1].role === picked[j].role) {
        merged[merged.length - 1].content += '\n\n' + picked[j].content;
      } else {
        merged.push({ role: picked[j].role, content: picked[j].content });
      }
    }
    if (merged.length && merged[0].role === 'assistant') merged.unshift({ role: 'user', content: '（这是我们之前的对话，请接着聊。）' });
    if (!merged.length) merged.push({ role: 'user', content: '你好' });
    return merged;
  }

  function reply(opts) {
    opts = opts || {};
    if (offlineNow()) return Promise.resolve({ ok: false, error: 'offline' });
    if (!apiBase() && staticHosting()) return Promise.resolve({ ok: false, error: 'static' });
    return config().then(function (cfg) {
      if (!cfg || !cfg.enabled) return { ok: false, error: (cfg && cfg.reason === 'static') ? 'static' : ((cfg && cfg.reason === 'unreachable') ? 'network' : 'not_configured') };
      if (offlineNow()) return { ok: false, error: 'offline' };
      var body = {
        system: buildSystem(opts.agent, opts),
        messages: buildMessages(opts.history, opts.userText, opts)
      };
      if (opts.model && typeof opts.model === 'string') body.model = opts.model.slice(0, 80);
      if (typeof opts.temperature === 'number' && isFinite(opts.temperature)) {
        body.temperature = Math.max(0, Math.min(2, opts.temperature));
      }
      if (Array.isArray(opts.images) && opts.images.length) {
        body.images = opts.images.slice(0, 4).filter(function (x) { return typeof x === 'string' && /^(data:image\/|https?:\/\/)/.test(x); });
      }
      var ctrl = null;
      try { ctrl = new AbortController(); } catch (e) {}
      var fopts = { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) };
      if (ctrl) fopts.signal = ctrl.signal;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, REQ_TIMEOUT) : null;
      return fetch(apiUrl('/api/chat'), fopts).then(function (r) {
        if (timer) clearTimeout(timer);
        return r.json().catch(function () { return { ok: false, error: 'bad_response' }; }).then(function (j) {
          if (j && j.ok && typeof j.text === 'string' && j.text.trim()) {
            return { ok: true, text: j.text.trim(), model: j.model || cfg.model, selectedModel: j.selectedModel || opts.model || null, engine: 'llm' };
          }
          state.lastError = (j && j.error) || ('http_' + (r ? r.status : 0));
          return { ok: false, error: state.lastError };
        });
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        state.lastError = 'network';
        return { ok: false, error: 'network' };
      });
    });
  }

  SY.llm = {
    config: config, refresh: refresh, peek: peek, reply: reply, MODEL_BRAND: MODEL_BRAND, models: modelsFor,
    apiBase: apiBase, setApiBase: setApiBase, apiUrl: apiUrl, onlineRequired: onlineRequired,
    buildSystem: buildSystem, buildMessages: buildMessages, label: label,
    state: state, _limits: { MAX_MESSAGES: MAX_MESSAGES, MAX_TOTAL_CHARS: MAX_TOTAL_CHARS }
  };
})();
