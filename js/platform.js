/* =========================================================
   Shenling Yue 开放平台 · 简约版前端（DeepSeek 开放平台风格 1:1 布局参考）
   - 视图：用量信息 / API keys / 项目 / 充值 / 账单 / 接口文档 / 帮助与反馈 / 产品定价
   - 纯原生 JS，无外部依赖；不存储明文 API Key 到 localStorage
   - 所有服务返回文本通过 textContent 写入，避免 XSS
   ========================================================= */
(function () {
  'use strict';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var BASE_KEY = 'sy_api_platform_base';
  var statusHost = /github\.io$/i.test(location.hostname || '');
  var VIEWS = ['usage', 'keys', 'projects', 'recharge', 'billing', 'docs', 'help', 'pricing'];
  var state = {
    base: '', config: null, keys: [], stats: null, chatModels: [], connected: false,
    lastKey: '', loading: false, version: '', activeUsageId: '', view: 'usage',
    usage: null, usageDays: 30, filterKey: '', filterTag: '', chartMode: 'type',
    rechargeAmount: 10, rechargeMethod: 'alipay', usageLoading: false
  };
  var MODEL_NAMES = { 'xingyan-v1.2-pro': 'Xingyan V1.2 Pro', 'shenling-yue-v1.2.3': 'Shenling Yue V1.2.3', 'deepseek-chat': 'DeepSeek Chat', 'deepseek-reasoner': 'DeepSeek Reasoner' };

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
  function text(node, value) { if (node) node.textContent = value == null ? '' : String(value); return node; }
  function el(tag, cls, value) { var n = document.createElement(tag); if (cls) n.className = cls; if (value != null) n.textContent = String(value); return n; }
  function fmtNum(n) { try { return Number(n || 0).toLocaleString('zh-CN'); } catch (e) { return String(n || 0); } }
  function fmtMoney(n) { var v = Number(n || 0); try { return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } catch (e) { return (Math.round(v * 100) / 100).toFixed(2); } }
  function fmtTime(ms) {
    if (!ms) return '尚未使用';
    try { var d = new Date(Number(ms)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return '—'; }
  }
  function shortDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? (+m[2]) + '/' + (+m[3]) : String(s || ''); }
  var toastTimer = null;
  function toast(message, kind) {
    var node = $('#toast');
    if (!node) return;
    node.textContent = message;
    node.className = 'p-toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.className = 'p-toast'; }, 3000);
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
  function closeModal() {
    var root = $('#ds-modal-root');
    if (root) root.replaceChildren();
  }
  function openModal(title, bodyText, actions) {
    var root = $('#ds-modal-root');
    if (!root) return;
    root.replaceChildren();
    var wrap = el('div', 'ds-modal-backdrop');
    var modal = el('div', 'ds-modal'); modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', title);
    modal.appendChild(el('h3', '', title));
    var p = el('p', '', bodyText); modal.appendChild(p);
    var acts = el('div', 'ds-modal-actions');
    (actions || [{ label: '知道了', primary: true }]).forEach(function (a) {
      var b = el('button', a.primary ? 'ds-pill-black' : 'ds-btn-ghost', a.label); b.type = 'button';
      b.addEventListener('click', function () { if (a.onClick) a.onClick(); closeModal(); });
      acts.appendChild(b);
    });
    modal.appendChild(acts); wrap.appendChild(modal); root.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeModal(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { closeModal(); document.removeEventListener('keydown', esc); } });
    setTimeout(function () { var f = $('button', acts); if (f) try { f.focus(); } catch (e) { } }, 0);
  }

  /* ---------------- 视图切换 / 抽屉 ---------------- */
  function openDrawer() {
    var d = $('#nav-drawer'), s = $('#nav-scrim'), t = $('#nav-toggle');
    if (!d) return;
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); d.inert = false;
    if (s) s.hidden = false;
    if (t) t.setAttribute('aria-expanded', 'true');
    var act = $('.ds-nav-item.active', d) || $('.ds-nav-item', d); if (act) try { act.focus(); } catch (e) { }
  }
  function closeDrawer() {
    var d = $('#nav-drawer'), s = $('#nav-scrim'), t = $('#nav-toggle');
    if (!d) return;
    d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); d.inert = true;
    if (s) s.hidden = true;
    if (t) { t.setAttribute('aria-expanded', 'false'); try { t.focus(); } catch (e) { } }
  }
  function showView(name, opts) {
    if (VIEWS.indexOf(name) < 0) name = 'usage';
    state.view = name;
    $$('[data-view-panel]').forEach(function (panel) { panel.hidden = panel.getAttribute('data-view-panel') !== name; });
    $$('.ds-nav-item[data-view]').forEach(function (item) {
      var on = item.getAttribute('data-view') === name;
      item.classList.toggle('active', on);
      if (on) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    });
    var d = $('#nav-drawer'); if (d && d.classList.contains('open')) { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); d.inert = true; var s = $('#nav-scrim'); if (s) s.hidden = true; var t = $('#nav-toggle'); if (t) t.setAttribute('aria-expanded', 'false'); }
    if (!(opts && opts.keepHash)) { try { history.replaceState(null, '', '#' + name); } catch (e) { } }
    if (name === 'usage') loadUsage();
    if (name === 'projects') renderProjects();
    if (name === 'billing') renderBilling();
    if (name === 'keys' && !state.connected && !staticOnly()) connect();
    try { window.scrollTo(0, 0); } catch (e) { }
  }

  /* ---------------- 基础请求 ---------------- */
  function getJson(path, options) {
    options = options || {}; options.cache = 'no-store';
    return fetch(apiUrl(path), options).then(function (res) {
      return res.text().then(function (raw) {
        var data = null; try { data = JSON.parse(raw || '{}'); } catch (e) { data = null; }
        if (!res.ok) {
          var msg = (data && data.error && data.error.message) || (data && data.message) || ('HTTP ' + res.status);
          var err = new Error(msg); err.status = res.status; err.data = data; throw err;
        }
        if (!data || typeof data !== 'object') throw new Error('响应不是合法 JSON');
        return data;
      });
    });
  }

  /* ---------------- 用量信息 ---------------- */
  function zerosUsage(days) {
    var daily = [], today = new Date();
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      daily.push({ date: key, requests: 0, tokens: 0, promptTokens: 0, completionTokens: 0, estCost: 0, models: {} });
    }
    return { days: days, from: daily[0].date, to: daily[daily.length - 1].date, pricePerMillion: 2, totals: { requests: 0, tokens: 0, promptTokens: 0, completionTokens: 0, estCost: 0 }, daily: daily, models: [], logs: [] };
  }
  function setConnectStrip(show, msg) {
    var strip = $('#ds-connect-strip'); if (!strip) return;
    strip.hidden = !show;
    if (show && msg) { var sp = strip.querySelector('span'); if (sp) sp.textContent = msg; }
  }
  function loadUsage() {
    if (state.usageLoading) return Promise.resolve(state.usage);
    var days = Number(state.usageDays) || 30;
    if (staticOnly()) {
      state.usage = zerosUsage(days);
      setConnectStrip(true, '尚未连接 API 服务，用量与图表当前为空。');
      renderUsage();
      return Promise.resolve(state.usage);
    }
    state.usageLoading = true;
    var qs = '?days=' + encodeURIComponent(days);
    if (state.filterKey) qs += '&key=' + encodeURIComponent(state.filterKey);
    if (state.filterTag) qs += '&tag=' + encodeURIComponent(state.filterTag);
    return getJson('/api/platform/usage' + qs).then(function (data) {
      state.usageLoading = false;
      state.usage = data || zerosUsage(days);
      state.connected = true;
      setConnectStrip(false);
      renderUsage();
      return state.usage;
    }).catch(function (err) {
      state.usageLoading = false;
      state.connected = false;
      state.usage = zerosUsage(days);
      setConnectStrip(true, '暂时无法读取用量（' + (err.message || '网络错误') + '）。请到「API keys」检查服务连接。');
      renderUsage();
      return state.usage;
    });
  }
  function modelDisplayName(id) {
    var list = state.chatModels || [];
    for (var i = 0; i < list.length; i++) { if ((list[i].id || list[i]) === id) return list[i].name || list[i].label || id; }
    return MODEL_NAMES[id] || id || '未知模型';
  }
  function orderedModels(usage) {
    var ids = []; var list = (usage && usage.models) || [];
    list.forEach(function (m) { if (m && m.id && ids.indexOf(m.id) < 0) ids.push(m.id); });
    ['xingyan-v1.2-pro', 'shenling-yue-v1.2.3'].forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    return ids.slice(0, 4).map(function (id) {
      var hit = list.filter(function (m) { return m && m.id === id; })[0] || { id: id, requests: 0, tokens: 0, promptTokens: 0, completionTokens: 0, estCost: 0 };
      return { id: id, name: hit.name || modelDisplayName(id), requests: Number(hit.requests || 0), tokens: Number(hit.tokens || 0), promptTokens: Number(hit.promptTokens || 0), completionTokens: Number(hit.completionTokens || 0), estCost: Number(hit.estCost || 0) };
    });
  }
  function renderUsage() {
    var usage = state.usage || zerosUsage(state.usageDays || 30);
    var totals = usage.totals || {};
    text($('#ds-total-spend'), fmtMoney(totals.estCost || 0));
    text($('#ds-spend'), fmtMoney(totals.estCost || 0));
    text($('#ds-spend-total'), '¥' + fmtMoney(totals.estCost || 0));
    text($('#ds-requests'), fmtNum(totals.requests || 0));
    text($('#ds-tokens-big'), fmtNum(totals.tokens || 0));
    text($('#ds-tokens-split'), 'prompt ' + fmtNum(totals.promptTokens || 0) + ' · completion ' + fmtNum(totals.completionTokens || 0));
    text($('#ds-tokens-total'), fmtNum(totals.tokens || 0));
    var priceNote = $('#ds-price-note'); if (priceNote) priceNote.textContent = '¥' + Number(usage.pricePerMillion || 2).toFixed(2) + ' / 百万 tokens';
    var bal = 0; try { bal = Number(localStorage.getItem('sy_platform_demo_balance') || 0) || 0; } catch (e) { }
    text($('#ds-balance'), fmtMoney(bal));
    // filters
    var rangeSel = $('#ds-range'); if (rangeSel) rangeSel.value = String(state.usageDays || 30);
    var projSel = $('#ds-project'), keySel = $('#ds-key-filter');
    if (projSel) {
      var tags = []; (state.keys || []).forEach(function (k) { (k.tags || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
      projSel.replaceChildren(); var o0 = el('option', '', '全部'); o0.value = ''; projSel.appendChild(o0);
      tags.forEach(function (t) { var o = el('option', '', t); o.value = t; projSel.appendChild(o); });
      projSel.value = state.filterTag || '';
    }
    if (keySel) {
      keySel.replaceChildren(); var k0 = el('option', '', '全部'); k0.value = ''; keySel.appendChild(k0);
      (state.keys || []).forEach(function (k) { var o = el('option', '', (k.name || '未命名 Key') + ' · ' + (k.prefix || '')); o.value = k.id || ''; keySel.appendChild(o); });
      keySel.value = state.filterKey || '';
    }
    renderSpendChart(usage);
    renderModelCharts(usage);
    renderTokensChart(usage);
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function niceMax(v) {
    if (!(v > 0)) return 4;
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nf = f <= 1 ? 1 : (f <= 2 ? 2 : (f <= 4 ? 4 : (f <= 5 ? 5 : 10)));
    return nf * exp;
  }
  function makeBarChart(container, daily, opts) {
    if (!container) return;
    container.replaceChildren();
    var W = 640, H = opts.height || 190, padL = 38, padR = 10, padT = 14, padB = 26;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var values = daily.map(function (d) { return Number(opts.value(d) || 0); });
    var maxV = Math.max.apply(null, values.concat([0]));
    var yMax = opts.minMax ? Math.max(opts.minMax, niceMax(maxV)) : niceMax(maxV);
    if (opts.money) yMax = niceMax(maxV || 4);
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.ariaLabel || '图表' });
    [0, 0.5, 1].forEach(function (frac) {
      var y = padT + plotH * (1 - frac);
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, stroke: '#e8eaee', 'stroke-width': 1 }));
      var t = svgEl('text', { x: padL - 7, y: y + 4, 'text-anchor': 'end', fill: '#6b7280', 'font-size': 11 });
      t.textContent = opts.fmtY ? opts.fmtY(yMax * frac) : String(Math.round(yMax * frac));
      svg.appendChild(t);
    });
    var n = daily.length || 1;
    var slot = plotW / n, bw = Math.max(4, Math.min(opts.barWidth || 18, slot * 0.5));
    daily.forEach(function (row, i) {
      var v = values[i];
      var h = yMax > 0 ? (v / yMax) * plotH : 0;
      var x = padL + slot * i + (slot - bw) / 2, y = padT + plotH - h;
      var rect = svgEl('rect', { x: x.toFixed(2), y: y.toFixed(2), width: bw.toFixed(2), height: Math.max(v > 0 ? 2 : 0, h).toFixed(2), rx: Math.min(5, bw / 2), fill: opts.color || '#4d7cff', tabindex: 0, role: 'img', 'aria-label': shortDate(row.date) + ' ' + (opts.fmtTip ? opts.fmtTip(v) : fmtNum(v)) });
      if (v > 0) {
        rect.style.cursor = 'pointer';
        rect.addEventListener('mouseenter', function () { showBarTip(container, row, i, rect); });
        rect.addEventListener('mousemove', function () { showBarTip(container, row, i, rect); });
        rect.addEventListener('mouseleave', function () { var card = container.closest('.ds-card'); var tip = card && card.querySelector('.ds-chart-tip'); if (tip) tip.hidden = true; });
      }
      svg.appendChild(rect);
    });
    var labelEvery = Math.max(1, Math.ceil(n / 5));
    daily.forEach(function (row, i) {
      if (i % labelEvery !== 0 && i !== n - 1) return;
      if (i !== n - 1 && n - 1 - i < labelEvery * 0.5) return;
      var t = svgEl('text', { x: (padL + slot * i + slot / 2).toFixed(1), y: H - 7, 'text-anchor': 'middle', fill: '#6b7280', 'font-size': 11 });
      t.textContent = shortDate(row.date);
      svg.appendChild(t);
    });
    container.appendChild(svg);
  }
  function showBarTip(container, row, idx, rect) {
    var card = container.closest('.ds-card'); if (!card) return;
    var tip = card.querySelector('.ds-chart-tip');
    if (!tip) { tip = el('div', 'ds-chart-tip'); card.appendChild(tip); }
    tip.replaceChildren();
    tip.appendChild(el('b', '', row.date + '　¥' + fmtMoney(row.estCost || 0)));
    var models = row.models || {};
    var keys = Object.keys(models);
    if (state.chartMode === 'key') {
      var byKey = {};
      (state.usage && state.usage.logs || []).forEach(function (l) { if (l.date === row.date) { var n = l.keyName || '未知 Key'; byKey[n] = (byKey[n] || 0) + Number(l.tokens || 0) / 1000000 * Number((state.usage && state.usage.pricePerMillion) || 2); } });
      keys = Object.keys(byKey); if (!keys.length) { tip.appendChild(el('div', 'tip-row', '暂无 API Key 明细')); }
      keys.forEach(function (k) { var r = el('div', 'tip-row'); r.appendChild(el('span', '', k)); r.appendChild(el('span', '', '¥' + fmtMoney(byKey[k]))); tip.appendChild(r); });
    } else {
      if (!keys.length) { var rr = el('div', 'tip-row'); rr.appendChild(el('span', '', '暂无调用')); rr.appendChild(el('span', '', '¥0.00')); tip.appendChild(rr); }
      keys.slice(0, 4).forEach(function (m) { var mm = models[m] || {}; var r = el('div', 'tip-row'); r.appendChild(el('span', '', modelDisplayName(m))); r.appendChild(el('span', '', '¥' + fmtMoney(Number(mm.tokens || 0) / 1000000 * Number((state.usage && state.usage.pricePerMillion) || 2)))); tip.appendChild(r); });
    }
    tip.hidden = false;
    var cr = card.getBoundingClientRect(), br = rect.getBoundingClientRect();
    var left = br.left - cr.left + br.width / 2 - 80;
    left = Math.max(8, Math.min(cr.width - 190, left));
    var top = br.top - cr.top - tip.offsetHeight - 8; if (top < 4) top = br.bottom - cr.top + 8;
    tip.style.left = left + 'px'; tip.style.top = Math.max(4, top) + 'px';
  }
  function renderSpendChart(usage) {
    var box = $('#ds-chart-spend'); if (!box) return;
    makeBarChart(box, usage.daily || [], { value: function (d) { return d.estCost || 0; }, color: '#4d7cff', money: true, ariaLabel: '每日消费金额柱状图', fmtY: function (v) { return '¥' + (v >= 10 ? Math.round(v) : v.toFixed(1)); }, fmtTip: function (v) { return '¥' + fmtMoney(v); }, minMax: 4 });
  }
  function renderTokensChart(usage) {
    var box = $('#ds-chart-tokens'); if (!box) return;
    makeBarChart(box, usage.daily || [], { value: function (d) { return d.tokens || 0; }, color: '#7ec8ff', height: 170, barWidth: 16, ariaLabel: '每日 tokens 柱状图', fmtY: function (v) { return v >= 1000000 ? (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + 'M' : (v >= 1000 ? Math.round(v / 1000) + 'K' : String(Math.round(v))); } });
  }
  function makeAreaChart(container, dates, values, opts) {
    if (!container) return;
    container.replaceChildren();
    var W = 640, H = opts.height || 150, padL = 38, padR = 10, padT = 12, padB = 24;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var maxV = Math.max.apply(null, values.concat([0]));
    var yMax = niceMax(maxV || 4);
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.ariaLabel || '趋势图' });
    [0, 0.5, 1].forEach(function (frac) {
      var y = padT + plotH * (1 - frac);
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, stroke: '#e8eaee', 'stroke-width': 1 }));
      var t = svgEl('text', { x: padL - 7, y: y + 4, 'text-anchor': 'end', fill: '#6b7280', 'font-size': 11 });
      t.textContent = opts.fmtY ? opts.fmtY(yMax * frac) : String(Math.round(yMax * frac));
      svg.appendChild(t);
    });
    var n = values.length;
    if (!n) { container.appendChild(el('div', 'ds-chart-empty', '暂无数据')); return; }
    function px(i) { return padL + (n === 1 ? plotW / 2 : plotW * i / (n - 1)); }
    function py(v) { return padT + plotH - (yMax > 0 ? (Number(v || 0) / yMax) * plotH : 0); }
    if (maxV <= 0) {
      var flat = 'M ' + px(0) + ' ' + py(0) + ' L ' + px(n - 1) + ' ' + py(0);
      svg.appendChild(svgEl('path', { d: flat, fill: 'none', stroke: 'rgba(77,107,254,0.35)', 'stroke-width': 2 }));
    } else {
      var pts = values.map(function (v, i) { return [px(i), py(v)]; });
      var line = 'M ' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L ');
      var area = line + ' L ' + px(n - 1) + ' ' + (padT + plotH) + ' L ' + px(0) + ' ' + (padT + plotH) + ' Z';
      var gid = 'g' + Math.random().toString(36).slice(2, 8);
      var defs = svgEl('defs'); var grad = svgEl('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
      grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': opts.color || '#4d7cff', 'stop-opacity': 0.22 }));
      grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': opts.color || '#4d7cff', 'stop-opacity': 0.02 }));
      defs.appendChild(grad); svg.appendChild(defs);
      svg.appendChild(svgEl('path', { d: area, fill: 'url(#' + gid + ')' }));
      svg.appendChild(svgEl('path', { d: line, fill: 'none', stroke: opts.color || '#3b6cff', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      pts.forEach(function (p, i) {
        if (n > 20 && i !== n - 1) return;
        var c = svgEl('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: i === n - 1 ? 3.4 : 2.2, fill: '#fff', stroke: opts.color || '#3b6cff', 'stroke-width': 2 });
        svg.appendChild(c);
      });
    }
    var labelEvery = Math.max(1, Math.ceil(n / 5));
    dates.forEach(function (d, i) { if (i % labelEvery !== 0 && i !== n - 1) return; if (i !== n - 1 && n - 1 - i < labelEvery * 0.5) return; var t = svgEl('text', { x: px(i).toFixed(1), y: H - 7, 'text-anchor': 'middle', fill: '#6b7280', 'font-size': 11 }); t.textContent = shortDate(d); svg.appendChild(t); });
    container.appendChild(svg);
  }
  function seriesForModel(usage, modelId, key) {
    return (usage.daily || []).map(function (d) { var m = (d.models && d.models[modelId]) || {}; return Number(m[key] || 0); });
  }
  function renderModelCharts(usage) {
    var box = $('#ds-model-usage'), boxT = $('#ds-model-tokens');
    if (!box) return;
    var models = orderedModels(usage);
    var dates = (usage.daily || []).map(function (d) { return d.date; });
    box.replaceChildren();
    if (boxT) boxT.replaceChildren();
    models.forEach(function (m) {
      var reqSeries = seriesForModel(usage, m.id, 'requests');
      var tokSeries = seriesForModel(usage, m.id, 'tokens');
      var block = el('div', 'ds-model-block');
      block.appendChild(el('h2', 'ds-model-title', m.name));
      var card = el('article', 'ds-card ds-chart-card');
      var head = el('div', 'ds-chart-head');
      var title = el('div', 'ds-chart-title'); title.appendChild(el('b', '', 'API 请求次数')); title.appendChild(el('span', '', fmtNum(m.requests)));
      head.appendChild(title); card.appendChild(head);
      var wrap = el('div', 'ds-chart-wrap'); card.appendChild(wrap);
      block.appendChild(card); box.appendChild(block);
      makeAreaChart(wrap, dates, reqSeries, { color: '#3b6cff', height: 150, ariaLabel: m.name + ' API 请求次数趋势', fmtY: function (v) { return String(Math.round(v)); } });
      if (boxT) {
        var blockT = el('div', 'ds-model-block');
        blockT.appendChild(el('h2', 'ds-model-title', m.name));
        var cardT = el('article', 'ds-card ds-chart-card');
        var headT = el('div', 'ds-chart-head');
        var titleT = el('div', 'ds-chart-title'); titleT.appendChild(el('b', '', 'Tokens')); titleT.appendChild(el('span', '', fmtNum(m.tokens)));
        headT.appendChild(titleT); cardT.appendChild(headT);
        var wrapT = el('div', 'ds-chart-wrap'); cardT.appendChild(wrapT);
        blockT.appendChild(cardT); boxT.appendChild(blockT);
        makeAreaChart(wrapT, dates, tokSeries, { color: '#4d7cff', height: 150, ariaLabel: m.name + ' Tokens 趋势', fmtY: function (v) { return v >= 1000000 ? (v / 1000000).toFixed(1) + 'M' : (v >= 1000 ? Math.round(v / 1000) + 'K' : String(Math.round(v))); } });
      }
    });
  }
  function downloadFile(name, content, mime) {
    try {
      var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 2500);
      return true;
    } catch (e) { toast('导出失败：' + (e.message || '浏览器不支持'), 'err'); return false; }
  }
  function usageCsv() {
    var u = state.usage || zerosUsage(state.usageDays || 30);
    var lines = ['date,requests,tokens,prompt_tokens,completion_tokens,estimated_cny'];
    (u.daily || []).forEach(function (d) { lines.push([d.date, d.requests || 0, d.tokens || 0, d.promptTokens || 0, d.completionTokens || 0, Number(d.estCost || 0).toFixed(4)].join(',')); });
    lines.push('', 'model,requests,tokens,prompt_tokens,completion_tokens,estimated_cny');
    (u.models || []).forEach(function (m) { lines.push([m.id, m.requests || 0, m.tokens || 0, m.promptTokens || 0, m.completionTokens || 0, Number(m.estCost || 0).toFixed(4)].join(',')); });
    return lines.join('\n') + '\n';
  }
  function exportUsage(kind) {
    var u = state.usage || zerosUsage(state.usageDays || 30);
    var stamp = new Date().toISOString().slice(0, 10);
    if (kind === 'json') { if (downloadFile('shenling-yue-usage-' + stamp + '.json', JSON.stringify(u, null, 2), 'application/json')) toast('用量 JSON 已导出', 'ok'); }
    else { if (downloadFile('shenling-yue-usage-' + stamp + '.csv', usageCsv(), 'text/csv')) toast('用量 CSV 已导出', 'ok'); }
  }

  /* ---------------- 项目 / 账单 ---------------- */
  function renderProjects() {
    var box = $('#projects-list'); if (!box) return;
    box.replaceChildren();
    var keys = state.keys || [];
    if (!keys.length) {
      var empty = el('div', 'ds-card ds-card-pad'); empty.appendChild(el('p', 'ds-empty', '还没有项目。创建 API Key 时填写标签（例如 production、content），即可按项目归集用量。'));
      box.appendChild(empty); return;
    }
    var map = {};
    keys.forEach(function (k) {
      var tags = (k.tags && k.tags.length) ? k.tags : ['默认项目'];
      tags.forEach(function (t) {
        if (!map[t]) map[t] = { name: t, keys: 0, requests: 0, tokens: 0 };
        map[t].keys++; map[t].requests += Number(k.requests || 0); map[t].tokens += Number(k.tokensUsed || 0);
      });
    });
    Object.keys(map).forEach(function (t) {
      var p = map[t];
      var card = el('button', 'ds-project-card'); card.type = 'button'; card.setAttribute('data-project', t);
      card.appendChild(el('b', '', p.name));
      card.appendChild(el('span', '', p.keys + ' 把 Key · ' + fmtNum(p.requests) + ' 次请求 · ' + fmtNum(p.tokens) + ' tokens'));
      card.appendChild(el('span', 'ds-fine', '点击查看该项目用量 →'));
      card.addEventListener('click', function () { state.filterTag = t; state.filterKey = ''; showView('usage'); });
      box.appendChild(card);
    });
  }
  function renderBilling() {
    var body = $('#bill-body'), summary = $('#bill-summary');
    if (!body) return;
    var u = state.usage;
    if (!u || state.view === 'billing' && !u) { body.replaceChildren(el('p', 'ds-empty', '正在读取账单…')); return; }
    var logs = (u && u.logs) || [];
    if (summary) summary.textContent = logs.length ? ('最近 ' + logs.length + ' 条请求 · 估算 ¥' + fmtMoney((u.totals || {}).estCost || 0)) : '暂无账单记录';
    body.replaceChildren();
    if (!logs.length) { body.appendChild(el('p', 'ds-empty', '暂无请求记录。完成一次 API 调用后，这里会出现账单明细。')); return; }
    var wrap = el('div', 'ds-table-wrap');
    var table = el('table', 'ds-table');
    var thead = el('thead'), trh = el('tr'); ['时间', 'Key', '模型', 'prompt', 'completion', '合计 tokens', '估算金额', '状态'].forEach(function (h) { trh.appendChild(el('th', '', h)); }); thead.appendChild(trh); table.appendChild(thead);
    var tb = el('tbody');
    logs.slice(0, 200).forEach(function (l) {
      var tr = el('tr');
      var cost = Number(l.tokens || 0) / 1000000 * Number((u && u.pricePerMillion) || 2);
      [fmtTime(l.at), l.keyName || '—', modelDisplayName(l.model), fmtNum(l.promptTokens), fmtNum(l.completionTokens), fmtNum(l.tokens), '¥' + fmtMoney(cost), l.status || 'ok'].forEach(function (v) { tr.appendChild(el('td', '', v)); });
      tb.appendChild(tr);
    });
    table.appendChild(tb); wrap.appendChild(table); body.appendChild(wrap);
  }
  function exportBillCsv() {
    var logs = (state.usage && state.usage.logs) || [];
    var lines = ['time,key,model,prompt_tokens,completion_tokens,total_tokens,status,duration_ms'];
    logs.forEach(function (l) { lines.push([fmtTime(l.at), '"' + String(l.keyName || '').replace(/"/g, '""') + '"', l.model || '', l.promptTokens || 0, l.completionTokens || 0, l.tokens || 0, l.status || 'ok', l.durationMs || 0].join(',')); });
    if (downloadFile('shenling-yue-billing-' + new Date().toISOString().slice(0, 10) + '.csv', lines.join('\n') + '\n', 'text/csv')) toast('账单 CSV 已导出', 'ok');
  }

  /* ---------------- Key 统计 / 列表 / 操作 ---------------- */
  function keyState(k) {
    if (!k || !k.active) return { label: '已吊销', cls: 'revoked' };
    if (k.expired) return { label: '已过期', cls: 'expired' };
    if (k.enabled === false) return { label: '已停用', cls: 'disabled' };
    return { label: '启用中', cls: '' };
  }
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
    list.forEach(function (m) { var o = document.createElement('option'); o.value = m.id || m; o.textContent = (m.id || m) + (m.name && m.name !== m.id ? ' · ' + m.name : ''); sel.appendChild(o); });
    if (list.some(function (m) { return (m.id || m) === current; })) sel.value = current; else sel.value = list[0].id || list[0];
  }
  function renderModels() {
    var grid = $('#model-grid'); if (!grid) return;
    var list = state.chatModels && state.chatModels.length ? state.chatModels : ((state.config && state.config.models) || []);
    if (!list.length) return;
    grid.replaceChildren();
    list.forEach(function (m) {
      var card = el('button', 'p-model-card'); card.type = 'button'; card.setAttribute('data-model-id', m.id || '');
      card.appendChild(el('b', '', m.name || m.id || ''));
      card.appendChild(el('span', '', (m.legacy ? '上一代兼容' : (m.brand ? '旗舰默认' : (m.thinking ? '深度思考' : '真实上游'))) + ' · ' + (m.id || '')));
      card.appendChild(el('small', '', (m.description || '') + (m.upstreamModel ? ' · 上游 ' + m.upstreamModel : '')));
      card.addEventListener('click', function () { var sel = $('#pg-model'); if (sel) sel.value = m.id || ''; showView('docs'); toast('已选择模型：' + (m.name || m.id || ''), 'ok'); });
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
  function syncBaseUi() {
    $$('[data-api-base-label]').forEach(function (n) { n.textContent = state.base ? baseLabel() + '/v1' : (statusHost ? 'http://127.0.0.1:8080/v1' : location.origin + '/v1'); });
    var input = $('#api-base'); if (input) input.value = state.base;
    renderCodeExamples();
  }
  function renderCodeExamples() {
    var base = apiBase();
    var curl = 'curl ' + base + '/chat/completions \\\n  -H "Authorization: Bearer $SHENLING_YUE_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d \'{\n    "model": "xingyan-v1.2-pro",\n    "messages": [{"role": "user", "content": "你好，Shenling Yue。"}],\n    "temperature": 0.9,\n    "stream": false\n  }\'';
    var py = 'import os\nimport requests\n\nresp = requests.post(\n    "' + base + '/chat/completions",\n    headers={"Authorization": "Bearer " + os.environ["SHENLING_YUE_API_KEY"], "Content-Type": "application/json"},\n    json={"model": "xingyan-v1.2-pro", "messages": [{"role": "user", "content": "你好，Shenling Yue。"}], "temperature": 0.9, "stream": False},\n    timeout=60,\n)\nprint(resp.json()["choices"][0]["message"]["content"])';
    var js = 'const res = await fetch("' + base + '/chat/completions", {\n  method: "POST",\n  headers: {"Authorization": `Bearer ${process.env.SHENLING_YUE_API_KEY}`, "Content-Type": "application/json"},\n  body: JSON.stringify({model: "xingyan-v1.2-pro", messages: [{role: "user", content: "你好，Shenling Yue。"}], temperature: 0.9, stream: false})\n});\nconst data = await res.json();\nconsole.log(data.choices[0].message.content);';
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
    var isLocal = c.backend ? c.backend === 'local' : !!(c.localEngine && c.localEngine.enabled);
    var detail = el('div');
    detail.appendChild(el('b', '', (c.enabled ? '服务在线' : (isLocal ? '本地引擎未就绪' : '服务在线 · 上游未配置')) + ' · '));
    var le = c.localEngine || {};
    var nativeLocal = le.engineType === 'native-open-generation' || c.upstreamModel === 'native-qwen2.5-0.5b-open';
    if (isLocal) {
      detail.appendChild(document.createTextNode('模型 ' + brand + ' / Shenling Yue V1.2.3 · ' + (nativeLocal ? '本地原生开放生成 ' + (le.baseModel || 'Qwen2.5-0.5B-Instruct') + '（无预设候选 · 实时逐 token 续写）' : '本地自研引擎 ' + (c.upstreamModel || 'local-tinyml-sft3') + '（第 3 次连续微调 · 候选重排）') + ' · 零外部 API 费用 · ' + (c.limits ? (c.limits.rpm + ' RPM · 默认 ' + fmtNum(c.limits.defaultQuota) + ' tokens/Key') : '') + ' · API Platform ' + (c.platformVersion || '2.0.0')));
    } else {
      detail.appendChild(document.createTextNode('模型 ' + brand + '（' + model + '） · 上游 ' + (c.provider || '—') + ' / ' + (c.upstreamModel || '—') + ' · ' + (c.limits ? (c.limits.rpm + ' RPM · 默认 ' + fmtNum(c.limits.defaultQuota) + ' tokens/Key') : '') + ' · API Platform ' + (c.platformVersion || '2.0.0')));
    }
    populateModelSelect(); renderModels();
    if (c.enabled) setService('on', isLocal ? '本地引擎在线' : '服务在线'); else setService('off', isLocal ? '本地引擎未就绪' : '上游未配置');
    showServiceDetail(detail, '', false);
    var note = $('#status-note');
    if (note) note.textContent = c.enabled
      ? (isLocal
        ? (nativeLocal
          ? '本地原生开放生成引擎已启用：Qwen2.5-0.5B-Instruct（GGUF Q4_K_M）真实预训练模型，无预设候选、逐 token 实时续写；不消耗 DeepSeek / DSH API Key，不产生外部 API 费用；不是 888,888,888 兆亿参数本体。'
          : '本地自研引擎已启用：自创 API Key 调用第 3 次连续微调的本地模型（受约束似然重排），不消耗 DeepSeek / DSH API Key，不产生外部 API 费用；输出为教学级短句，非通用超大模型。')
        : 'API 服务已连接。创建 Key 后可直接调用 /v1/chat/completions；也可先在「接口文档 → 在线调试」体验。')
      : (isLocal ? '本地自研引擎未就绪：请确认服务端存在 training/local_infer.js 与第 3 轮微调权重，并已安装 Node。' : 'API 服务已连接，但服务端尚未配置上游大模型（SY_LLM_API_KEY）。请在服务端配置后重启。');
  }
  function renderKeys() {
    var list = $('#keys-list'); if (!list) return;
    list.replaceChildren();
    var summary = $('#keys-summary'); var keys = state.keys || [];
    var active = keys.filter(function (k) { return keyState(k).label === '启用中'; }).length;
    var totalReq = keys.reduce(function (a, k) { return a + (Number(k.requests) || 0); }, 0);
    var totalTok = keys.reduce(function (a, k) { return a + (Number(k.tokensUsed) || 0); }, 0);
    if (summary) summary.textContent = keys.length ? (keys.length + ' 把 Key · ' + active + ' 启用 · 累计 ' + fmtNum(totalReq) + ' 次请求 / ' + fmtNum(totalTok) + ' tokens') : '尚无 Key';
    if (!keys.length) {
      var empty = el('div', 'empty-keys', state.connected ? '还没有 API Key。在上方输入名称并点击「创建 Key」，即可开始调用 Xingyan V1.2 Pro / Shenling Yue V1.2.3。' : (staticOnly() ? '当前是静态页面，尚未连接 API 服务。请在「服务连接」填写可访问的 server.py 地址，或在电脑上运行 ./serve.sh 后打开 http://127.0.0.1:8080/platform.html。' : '尚未连接 API 服务。请确认 server.py 已启动或填写正确的 API 服务地址。'));
      list.appendChild(empty); return;
    }
    keys.forEach(function (k) {
      var row = el('div', 'key-row'); row.setAttribute('data-key-id', k.id || '');
      var st = keyState(k);
      var name = el('div', 'k-name'); name.appendChild(el('b', '', k.name || '未命名 Key'));
      var meta = el('div', 'k-meta'); meta.appendChild(el('code', '', (k.prefix || '') + '…')); meta.appendChild(el('span', 'k-state' + (st.cls ? ' ' + st.cls : ''), st.label));
      if (k.description) meta.appendChild(el('span', 'k-desc', k.description)); name.appendChild(meta);
      var stats = el('div', 'k-stats');
      stats.appendChild(document.createTextNode('请求 ')); stats.appendChild(el('b', '', fmtNum(k.requests))); stats.appendChild(document.createTextNode(' 次 · '));
      stats.appendChild(el('b', '', fmtNum(k.tokensUsed))); stats.appendChild(document.createTextNode(' / ' + fmtNum(k.quota) + ' tokens')); stats.appendChild(el('br'));
      stats.appendChild(document.createTextNode('prompt ' + fmtNum(k.promptTokens) + ' · completion ' + fmtNum(k.completionTokens)));
      var time = el('div', 'k-time'); time.appendChild(document.createTextNode('创建 ' + fmtTime(k.createdAt) + ' · 最近 ' + fmtTime(k.lastUsedAt))); time.appendChild(el('br')); time.appendChild(document.createTextNode(k.expiresAt ? ('有效期至 ' + fmtTime(k.expiresAt)) : '永不过期'));
      var actions = el('div', 'k-actions');
      function act(nameKey, label, cls, disabled) {
        var b = el('button', 'k-btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.disabled = !!disabled;
        b.setAttribute('data-key-action', nameKey); b.setAttribute('data-key-id', k.id || ''); b.setAttribute('aria-label', label + ' ' + (k.name || 'API Key')); actions.appendChild(b); return b;
      }
      act('edit', '编辑', '', !k.active); act('toggle', k.enabled === false ? '启用' : '停用', '', !k.active); act('rotate', '轮换', '', !k.active); act('usage', '用量', '', false); act('reset', '重置', '', !k.active);
      var revoke = act('revoke', k.active ? '吊销' : '已吊销', 'k-revoke', !k.active); revoke.setAttribute('data-revoke', k.id || '');
      row.appendChild(name); row.appendChild(stats); row.appendChild(time); row.appendChild(actions);
      list.appendChild(row);
    });
  }
  function loadKeys() {
    if (staticOnly()) { state.keys = []; state.connected = false; renderKeys(); return Promise.resolve(); }
    return getJson('/api/keys').then(function (data) {
      state.keys = Array.isArray(data.keys) ? data.keys : [];
      state.connected = true; renderKeys(); loadStats();
      if (state.view === 'usage') loadUsage();
      if (state.view === 'projects') renderProjects();
    }).catch(function (err) {
      state.keys = []; renderKeys();
      var node = $('#keys-list'); if (node && state.connected) node.replaceChildren(el('div', 'empty-keys', '读取 Key 列表失败：' + (err.message || '网络错误')));
    });
  }
  function connect() {
    if (staticOnly()) {
      state.connected = false; state.config = null; setService('static', '静态文档模式');
      var n = $('#service-detail'); if (n) { n.className = 'svc-detail'; n.textContent = '当前是静态页面，尚未连接 API 服务。请在「服务连接」填写可访问的 API 服务地址（例如你的 server.py 地址），或在本机运行 ./serve.sh 后打开 http://127.0.0.1:8080/platform.html。'; }
      var note = $('#status-note'); if (note) note.textContent = '接口文档与页面可离线浏览；创建 Key、在线调试与用量图表需要连接 server.py。';
      renderKeys(); if (state.view === 'usage') loadUsage(); return Promise.resolve();
    }
    setService('checking', '正在检测服务');
    return getJson('/api/platform/config').then(function (data) {
      state.config = data; state.connected = true; paintConfig(); return loadKeys();
    }).catch(function (err) {
      state.connected = false; state.config = null; setService('error', '服务未连接');
      showServiceDetail(null, '无法连接 API 服务：' + (err.message || '网络错误'), true);
      var note = $('#status-note'); if (note) note.textContent = '请确认 server.py 已启动且 API 服务地址正确；静态 GitHub Pages 页面需要填写可访问的服务端地址。';
      renderKeys(); if (state.view === 'usage') loadUsage();
    });
  }
  function saveBase() {
    var input = $('#api-base'); var value = (input && input.value || '').trim().replace(/\/+$/, '');
    if (value) { try { var u = new URL(value); if (!/^https?:$/.test(u.protocol)) throw new Error('protocol'); } catch (e) { toast('API 服务地址必须是 http:// 或 https:// 开头', 'err'); return; } }
    state.base = value; try { if (value) localStorage.setItem(BASE_KEY, value); else localStorage.removeItem(BASE_KEY); } catch (e) { }
    syncBaseUi(); connect();
  }
  function createKey(evt) {
    if (evt) evt.preventDefault();
    if (staticOnly()) { toast('请先运行 ./serve.sh 并打开 http://127.0.0.1:8080/platform.html', 'err'); return; }
    var input = $('#key-name'), btn = $('#key-create');
    var name = input ? input.value.trim() : '';
    var quotaInput = $('#key-quota'); var quota = quotaInput && quotaInput.value ? Number(quotaInput.value) : null;
    var expiry = $('#key-expiry') ? $('#key-expiry').value : '';
    var desc = $('#key-desc') ? $('#key-desc').value.trim() : '';
    var tags = $('#key-tags') ? $('#key-tags').value : '';
    var body = { name: name, description: desc, tags: tags };
    if (quota) body.quota = quota; if (expiry) body.expiresInDays = Number(expiry);
    if (btn) btn.disabled = true;
    getJson('/api/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (data) {
      if (!data || !data.key) throw new Error('服务端没有返回 API Key');
      state.lastKey = data.key;
      var box = $('#key-reveal'), val = $('#key-reveal-value'), pg = $('#pg-key');
      if (val) text(val, data.key); if (box) box.hidden = false; if (pg) pg.value = data.key;
      if (input) input.value = ''; ['#key-quota', '#key-desc', '#key-tags'].forEach(function (q) { var n = $(q); if (n) n.value = ''; });
      var ex = $('#key-expiry'); if (ex) ex.value = '';
      toast('API Key 已创建，明文只显示这一次', 'ok'); return loadKeys();
    }).catch(function (err) { toast('创建失败：' + (err.message || '未知错误'), 'err'); }).then(function () { if (btn) btn.disabled = false; });
  }
  function handleKeyAction(evt) {
    var btn = evt.target && evt.target.closest ? evt.target.closest('[data-key-action]') : null; if (!btn) return;
    var action = btn.getAttribute('data-key-action'); var id = btn.getAttribute('data-key-id'); if (!id) return;
    var k = (state.keys || []).filter(function (x) { return x.id === id; })[0] || {};
    function finish(msg) { toast(msg, 'ok'); return loadKeys(); }
    function fail(err) { btn.disabled = false; toast('操作失败：' + (err.message || '未知错误'), 'err'); }
    if (action === 'usage') { showUsage(id); return; }
    if (action === 'edit') {
      var newName = window.prompt('重命名 API Key', k.name || ''); if (newName === null) return;
      var newDesc = window.prompt('描述（可留空）', k.description || ''); if (newDesc === null) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newName, description: newDesc }) }).then(function () { return finish('API Key 已更新'); }).catch(fail); return;
    }
    if (action === 'toggle') {
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !(k.enabled !== false) }) }).then(function () { return finish(k.enabled === false ? 'API Key 已启用' : 'API Key 已停用'); }).catch(fail); return;
    }
    if (action === 'rotate') {
      if (!window.confirm('确认轮换这把 API Key？旧 secret 会立即失效。')) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id) + '/rotate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (data) {
        if (!data || !data.key) throw new Error('服务端没有返回新 Key');
        state.lastKey = data.key; var val = $('#key-reveal-value'), box = $('#key-reveal'), pg = $('#pg-key');
        if (val) text(val, data.key); if (box) box.hidden = false; if (pg) pg.value = data.key;
        toast('API Key 已轮换，新明文只显示这一次', 'ok'); return loadKeys();
      }).catch(fail); return;
    }
    if (action === 'reset') {
      if (!window.confirm('确认重置这把 API Key 的请求数、token 用量与日志？')) return;
      btn.disabled = true;
      getJson('/api/keys/' + encodeURIComponent(id) + '/reset-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function () { return finish('用量已重置'); }).catch(fail); return;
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
      try { var ta = document.createElement('textarea'); ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); if (ok) resolve(); else reject(new Error('copy_failed')); } catch (e) { reject(e); }
    });
  }
  function showKeyValue() { var n = $('#key-reveal-value'); return n ? n.textContent : ''; }

  /* ---------------- Playground ---------------- */
  function bindPlayground() {
    var temp = $('#pg-temperature'), tempOut = $('#pg-temp-val');
    if (temp && tempOut) temp.addEventListener('input', function () { tempOut.textContent = Number(temp.value).toFixed(2); });
    var btn = $('#playground-send');
    if (btn) btn.addEventListener('click', function () {
      var key = ($('#pg-key') && $('#pg-key').value || '').trim();
      var prompt = ($('#pg-prompt') && $('#pg-prompt').value || '').trim();
      var stream = !!($('#pg-stream') && $('#pg-stream').checked);
      var output = $('#playground-output'), meta = $('#pg-meta');
      if (!key) { toast('请先创建或填入 API Key', 'err'); return; }
      if (!prompt) { toast('请输入消息内容', 'err'); return; }
      if (staticOnly()) { toast('静态页面无法直接连接；请填写 API 服务地址或使用本机 serve.sh', 'err'); return; }
      var payload = { model: ($('#pg-model') && $('#pg-model').value) || 'xingyan-v1.2-pro', messages: [{ role: 'user', content: prompt }], temperature: Number(temp && temp.value || 0.9), max_tokens: 1024, stream: stream };
      btn.disabled = true; if (meta) meta.textContent = '请求中…'; if (output) output.textContent = '正在等待 Shenling Yue 的回复…';
      fetch(apiUrl('/v1/chat/completions'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify(payload) }).then(function (res) {
        if (!res.ok) return res.text().then(function (raw) { var msg = 'HTTP ' + res.status; try { var j = JSON.parse(raw); msg = (j.error && j.error.message) || j.message || msg; } catch (e) { } throw new Error(msg); });
        if (!stream) return res.json().then(function (j) {
          var tv = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '';
          if (output) output.textContent = tv || JSON.stringify(j, null, 2);
          if (meta) meta.textContent = '完成 · 模型 ' + (j.model || 'xingyan-v1.2-pro') + (j.usage ? ' · ' + fmtNum(j.usage.total_tokens) + ' tokens' : '');
          loadKeys(); return loadUsage();
        });
        if (!res.body || !res.body.getReader) return res.text().then(function (raw) { if (output) output.textContent = raw; });
        var reader = res.body.getReader(), decoder = new TextDecoder('utf-8'), buf = '', full = '';
        function appendDelta(str) { full += str; if (output) output.textContent = full; }
        function pump() {
          return reader.read().then(function (part) {
            if (part.done) { if (meta) meta.textContent = '完成 · SSE 流式 · ' + fmtNum(full.length) + ' 字符'; loadKeys(); loadUsage(); return; }
            buf += decoder.decode(part.value, { stream: true });
            var blocks = buf.split('\n\n'); buf = blocks.pop() || '';
            blocks.forEach(function (block) {
              block.split('\n').forEach(function (line) {
                if (line.indexOf('data:') !== 0) return; var data = line.slice(5).trim(); if (!data || data === '[DONE]') return;
                try { var obj = JSON.parse(data); var delta = obj.choices && obj.choices[0] && obj.choices[0].delta && obj.choices[0].delta.content; if (delta) appendDelta(delta); if (obj.usage && meta) meta.textContent = '流式完成 · ' + fmtNum(obj.usage.total_tokens) + ' tokens'; } catch (e) { }
              });
            });
            return pump();
          });
        }
        return pump();
      }).catch(function (err) { if (output) output.textContent = '请求失败：' + (err.message || '网络错误'); if (meta) meta.textContent = '请求失败'; toast('请求失败：' + (err.message || '网络错误'), 'err'); }).then(function () { btn.disabled = false; });
    });
  }
  function refreshVersion() {
    if (location.protocol === 'file:') return;
    fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) { if (!v) return; state.version = v.version || ''; $$('[data-app-version]').forEach(function (n) { n.textContent = 'v' + (v.version || ''); }); }).catch(function () { });
  }

  /* ---------------- 充值 / 其他交互 ---------------- */
  function bindRecharge() {
    $$('.ds-amount[data-amount]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.ds-amount').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active');
        state.rechargeAmount = Number(b.getAttribute('data-amount')); var wrap = $('#rc-custom-wrap'); if (wrap) wrap.hidden = true;
      });
    });
    var customBtn = $('#rc-custom-btn');
    if (customBtn) customBtn.addEventListener('click', function () { var wrap = $('#rc-custom-wrap'); if (wrap) { wrap.hidden = false; var inp = $('#rc-custom'); if (inp) try { inp.focus(); } catch (e) { } } });
    var customOk = $('#rc-custom-ok');
    if (customOk) customOk.addEventListener('click', function () {
      var inp = $('#rc-custom'); var v = Number(inp && inp.value); if (!(v > 0) || v > 10000) { toast('请输入 1–10000 之间的金额', 'err'); return; }
      state.rechargeAmount = v; $$('.ds-amount').forEach(function (x) { x.classList.remove('active'); }); if (customBtn) customBtn.classList.add('active');
      toast('已选择自定义金额 ¥' + fmtMoney(v), 'ok');
    });
    $$('.ds-pay-method').forEach(function (b) {
      b.addEventListener('click', function () { $$('.ds-pay-method').forEach(function (x) { x.classList.remove('active'); x.setAttribute('aria-checked', 'false'); }); b.classList.add('active'); b.setAttribute('aria-checked', 'true'); state.rechargeMethod = b.getAttribute('data-method') || 'alipay'; });
    });
    var tOnline = $('#rc-tab-online'), tCorp = $('#rc-tab-corp');
    if (tOnline && tCorp) {
      tOnline.addEventListener('click', function () { tOnline.classList.add('active'); tCorp.classList.remove('active'); tOnline.setAttribute('aria-selected', 'true'); tCorp.setAttribute('aria-selected', 'false'); $('#rc-online').hidden = false; $('#rc-corp').hidden = true; });
      tCorp.addEventListener('click', function () { tCorp.classList.add('active'); tOnline.classList.remove('active'); tCorp.setAttribute('aria-selected', 'true'); tOnline.setAttribute('aria-selected', 'false'); $('#rc-online').hidden = true; $('#rc-corp').hidden = false; });
    }
    var pay = $('#rc-pay');
    if (pay) pay.addEventListener('click', function () {
      var method = state.rechargeMethod === 'wechat' ? '微信支付' : '支付宝';
      openModal('演示充值 · 不产生真实扣费', '已选择支付金额 ¥' + fmtMoney(state.rechargeAmount) + '，支付方式：' + method + '。本平台充值页为 1:1 简约界面演示，不接入真实支付渠道、不会扣款，也不会更改真实余额。如需真实购买 API 额度或会员，请前往主应用「充值与会员」或联系管理员。', [
        { label: '前往主应用充值与会员', primary: true, onClick: function () { location.href = 'index.html#/vip'; } },
        { label: '知道了' }
      ]);
    });
  }
  function bindStaticInteractions() {
    var t = $('#nav-toggle'); if (t) t.addEventListener('click', function () { var d = $('#nav-drawer'); if (d && d.classList.contains('open')) closeDrawer(); else openDrawer(); });
    var n = $('#nav-close'); if (n) n.addEventListener('click', closeDrawer);
    var s = $('#nav-scrim'); if (s) s.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var d = $('#nav-drawer'); if (d && d.classList.contains('open')) closeDrawer(); var mm = $('#ds-more-menu'); if (mm) mm.hidden = true; } });
    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-view]') : null;
      if (target) { e.preventDefault(); showView(target.getAttribute('data-view')); return; }
      var more = $('#ds-more-menu');
      if (more && !more.hidden && !(e.target.closest && (e.target.closest('#ds-more') || e.target.closest('#ds-more-menu')))) more.hidden = true;
    });
    var ax = $('#ds-announce-x'); if (ax) ax.addEventListener('click', function () { var b = $('#ds-announce'); if (b) b.hidden = true; try { localStorage.setItem('sy_platform_announce', 'closed'); } catch (e) { } });
    try { if (localStorage.getItem('sy_platform_announce') === 'closed') { var ab = $('#ds-announce'); if (ab) ab.hidden = true; } } catch (e) { }
    var helpBtn = $('#ds-delay-help'); if (helpBtn) helpBtn.addEventListener('click', function () { openModal('关于用量数据', '用量信息由本机 server.py 的 API Key 请求日志聚合，按 GMT+8 日期统计；页面展示通常实时更新，数据可能存在最多 5 分钟延迟。消费金额为按示例单价的估算值，不是真实账单。'); });
    var balHelp = $('#ds-balance-help'); if (balHelp) balHelp.addEventListener('click', function () { openModal('关于充值余额', '充值余额为本地演示账户余额（默认 ¥0.00）。本平台充值页不接入真实支付渠道，不产生真实扣费；真实购买请前往主应用「充值与会员」或联系管理员。'); });
    var alertSet = $('#ds-alert-set'); if (alertSet) alertSet.addEventListener('click', function () { openModal('余额预警设置', '余额预警已在界面中显示为开启状态；演示账户不会产生真实扣费，因此这里只做界面演示，不发送真实通知。'); });
    var range = $('#ds-range'); if (range) range.addEventListener('change', function () { state.usageDays = Number(range.value) || 30; loadUsage(); });
    var proj = $('#ds-project'); if (proj) proj.addEventListener('change', function () { state.filterTag = proj.value || ''; loadUsage(); });
    var keyF = $('#ds-key-filter'); if (keyF) keyF.addEventListener('change', function () { state.filterKey = keyF.value || ''; loadUsage(); });
    var exp = $('#ds-export'); if (exp) exp.addEventListener('click', function () { exportUsage('csv'); });
    var expJson = $('#ds-export-json'); if (expJson) expJson.addEventListener('click', function () { exportUsage('json'); var mm = $('#ds-more-menu'); if (mm) mm.hidden = true; });
    var more = $('#ds-more'); var moreMenu = $('#ds-more-menu');
    if (more && moreMenu) more.addEventListener('click', function () { var open = moreMenu.hidden; moreMenu.hidden = !open; more.setAttribute('aria-expanded', open ? 'true' : 'false'); });
    var ref = $('#ds-refresh-usage'); if (ref) ref.addEventListener('click', function () { var mm = $('#ds-more-menu'); if (mm) mm.hidden = true; loadUsage().then(function () { toast('用量数据已刷新', 'ok'); }); });
    var rf = $('#ds-reset-filters'); if (rf) rf.addEventListener('click', function () { state.filterTag = ''; state.filterKey = ''; state.usageDays = 30; var mm = $('#ds-more-menu'); if (mm) mm.hidden = true; loadUsage(); });
    var go = $('#ds-go-recharge'); if (go) go.addEventListener('click', function () { showView('recharge'); });
    $$('[data-chart-mode]').forEach(function (b) { b.addEventListener('click', function () { $$('[data-chart-mode]').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); state.chartMode = b.getAttribute('data-chart-mode') || 'type'; }); });
    var br = $('#bill-refresh'); if (br) br.addEventListener('click', function () { loadUsage().then(function () { renderBilling(); toast('账单已刷新', 'ok'); }); });
    var be = $('#bill-export'); if (be) be.addEventListener('click', exportBillCsv);
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    if (statusHost && !state.base) { setService('static', '静态文档模式'); showServiceDetail(null, '当前是静态页面，尚未连接 API 服务。请在「API keys → 服务连接」填写可访问的 API 服务地址，或在本机运行 ./serve.sh 后打开 http://127.0.0.1:8080/platform.html。', false); }
    syncBaseUi(); refreshVersion(); bindPlayground(); bindRecharge(); bindStaticInteractions();
    var apiInput = $('#api-base'); if (apiInput) apiInput.value = state.base;
    var form = $('#key-create-form'); if (form) form.addEventListener('submit', createKey);
    var revealCopy = $('#key-reveal-copy'); if (revealCopy) revealCopy.addEventListener('click', function () { var v = showKeyValue(); if (!v) return; copyText(v).then(function () { toast('API Key 已复制', 'ok'); }).catch(function () { toast('复制失败，请手动选择 Key', 'err'); }); });
    var revealUse = $('#key-reveal-use'); if (revealUse) revealUse.addEventListener('click', function () { var input = $('#pg-key'); if (input) input.value = showKeyValue(); showView('docs'); setTimeout(function () { var pg = $('#playground'); if (pg) try { pg.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { } }, 80); });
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
    $$('.copy-code').forEach(function (btn) { btn.addEventListener('click', function () { var target = document.getElementById(btn.getAttribute('data-copy') || ''); if (!target) return; copyText(target.textContent || '').then(function () { toast('示例已复制', 'ok'); }).catch(function () { toast('复制失败，请手动选择文本', 'err'); }); }); });
    var initial = (location.hash || '').replace(/^#/, '').split('?')[0];
    if (VIEWS.indexOf(initial) < 0) initial = 'usage';
    showView(initial, { keepHash: true });
    if (initial === 'usage') { state.usage = zerosUsage(30); renderUsage(); }
    connect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
