/* Xingyan V1.2 Pro model page · reads SY_XINGYAN_SPEC / VOCAB / SPECIMEN */
(function () {
  'use strict';
  var S = window.SY_XINGYAN_SPEC || {};
  var V = window.SY_XINGYAN_VOCAB || { tokens: [], special: [], stats: {} };
  var EXT = window.SY_XINGYAN_HANZI_EXT || null;
  var UEXT = window.SY_XINGYAN_UNICODE_EXT || null;
  var ALL_TOKENS = (V.tokens || []).concat((EXT && EXT.tokens) || [], (UEXT && UEXT.tokens) || []);
  var D = window.SY_XINGYAN_SPECIMEN || {};
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function text(sel, val) { var n = $(sel); if (n) n.textContent = val == null ? '—' : String(val); }
  function textAll(sel, val) { $$(sel).forEach(function (n) { n.textContent = val == null ? '—' : String(val); }); }
  function fmt(n) { try { return Number(n || 0).toLocaleString('zh-CN'); } catch (e) { return String(n || 0); } }
  function bigStr(s) { try { return BigInt(String(s)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); } catch (e) { return String(s || '—'); } }
  function sciStr(s) {
    var z = String(s || '').replace(/^0+/, '');
    if (!z) return '0';
    var exp = z.length - 1;
    var mant = (Number(z.slice(0, 4)) / Math.pow(10, Math.min(3, z.length - 1))).toFixed(2);
    return mant + ' × 10^' + exp;
  }
  function stat(name) { return (V.stats && V.stats[name]) != null ? V.stats[name] : '—'; }

  function fillStatic() {
    textAll('[data-main-lexicon]', S.mainLexiconDisplay);
    textAll('[data-resource="weightFp16"]', sciStr(S.weightBytesFp16) + ' 字节');
    textAll('[data-resource="kvCache"]', sciStr(S.kvCacheFullContextBytes) + ' 字节');
    textAll('[data-resource="weightFp16Exact"]', bigStr(S.weightBytesFp16));
    textAll('[data-resource="kvCacheExact"]', bigStr(S.kvCacheFullContextBytes));
    textAll('[data-resource="formulaParams"]', bigStr(S.formulaParams) + '（≈ ' + sciStr(S.formulaParams) + '）');
    ['special', 'regular', 'cjkSingleChars', 'asciiSingleChars', 'multiCharTokens', 'retainedBaseTokens'].forEach(function (k) {
      textAll('[data-vocab-stat="' + k + '"]', fmt(stat(k)));
    });
    if (EXT) {
      textAll('[data-vocab-stat="extensionAdded"]', fmt(EXT.extensionSize));
      textAll('[data-vocab-stat="unicodeAdded"]', UEXT ? fmt(UEXT.extensionSize) : '—');
      textAll('[data-vocab-stat="fullVocabSize"]', fmt(UEXT ? UEXT.fullVocabSize : EXT.fullVocabSize));
      textAll('[data-vocab-stat="coverage"]', UEXT ? ('100% · ' + fmt(UEXT.printableUnicodeTotal) + ' 可打印字符') : ((EXT.coverage || '100%') + ' · ' + fmt(EXT.fullHanSingle || EXT.unicodeHanUnifiedTotal)));
    } else {
      textAll('[data-vocab-stat="extensionAdded"]', '—');
      textAll('[data-vocab-stat="unicodeAdded"]', '—');
      textAll('[data-vocab-stat="fullVocabSize"]', '—');
      textAll('[data-vocab-stat="coverage"]', '—');
    }
    var loss = D.losses || {};
    textAll('[data-specimen="params"]', fmt(D.params));
    textAll('[data-specimen="steps"]', fmt(D.config && D.config.steps));
    textAll('[data-specimen="trainTokens"]', fmt(D.trainCorpus && D.trainCorpus.tokens) + ' tokens / ' + fmt(D.trainCorpus && D.trainCorpus.lines) + ' 行');
    textAll('[data-specimen="evalTokens"]', fmt(D.evalCorpus && D.evalCorpus.tokens) + ' tokens / ' + fmt(D.evalCorpus && D.evalCorpus.lines) + ' 行');
    textAll('[data-specimen="trainLoss"]', loss.initialTrain != null ? Number(loss.initialTrain).toFixed(4) + ' → ' + Number(loss.finalTrain).toFixed(4) : '—');
    textAll('[data-specimen="evalLoss"]', loss.initialEval != null ? Number(loss.initialEval).toFixed(4) + ' → ' + Number(loss.finalEval).toFixed(4) : '—');
  }

  function renderSamples() {
    var box = $('#lex-samples');
    if (!box) return;
    box.replaceChildren();
    var toks = V.tokens || [];
    toks.slice(0, 40).forEach(function (t, i) {
      var pill = document.createElement('span'); pill.className = 'x-token';
      var small = document.createElement('small'); small.textContent = '#' + (i + 3);
      var val = document.createElement('span'); val.textContent = t;
      pill.appendChild(small); pill.appendChild(val); box.appendChild(pill);
    });
  }

  var sorted = null;
  function getSorted() {
    if (sorted) return sorted;
    sorted = ALL_TOKENS.map(function (t, i) { return { t: t, id: i + 3 }; }).sort(function (a, b) { return b.t.length - a.t.length; });
    return sorted;
  }
  var dynIds = {};
  function encode(text) {
    var s = String(text || ''), out = [], i = 0, all = getSorted();
    while (i < s.length) {
      var ch = s[i];
      if (/\s/.test(ch)) { i += 1; continue; }
      var hit = null;
      for (var k = 0; k < all.length; k++) {
        if (s.substr(i, all[k].t.length) === all[k].t) { hit = all[k]; break; }
      }
      if (hit) { out.push({ id: hit.id, token: hit.t }); i += hit.t.length; continue; }
      // 双字节/代理对字符作为一个字符级动态词元（全字符词表已覆盖所有可打印字符；这里兜底未分配/私有区）
      var cp = s.codePointAt(i), tok = String.fromCodePoint(cp);
      if (!(tok in dynIds)) dynIds[tok] = 3 + ALL_TOKENS.length + Object.keys(dynIds).length;
      out.push({ id: dynIds[tok], token: tok, dynamic: true });
      i += tok.length;
    }
    return out;
  }

  function renderResult(node, content) {
    if (!node) return;
    node.replaceChildren();
    content.forEach(function (part) {
      if (part && part.nodeType) node.appendChild(part);
      else node.appendChild(document.createTextNode(String(part == null ? '' : part)));
    });
  }
  function lexQuery() {
    var input = $('#lex-input'); var node = $('#lex-result');
    if (!input || !node) return;
    var raw = input.value.trim();
    if (!raw) { node.textContent = '请输入词元编号（0–159644）或文本。'; return; }
    if (/^\d+$/.test(raw)) {
      var id = parseInt(raw, 10);
      var baseSize = (S.vocabSize || 88888);
      var hanSize = (EXT && EXT.fullVocabSize) || baseSize;
      var fullSize = (UEXT && UEXT.fullVocabSize) || hanSize;
      if (id < 0 || id >= fullSize) { node.textContent = '编号需在 0–' + (fullSize - 1) + ' 之间。'; return; }
      var tok;
      if (id < 3) tok = (V.special || ['<pad>', '<bos>', '<unk>'])[id];
      else if (id < baseSize) tok = (V.tokens || [])[id - 3];
      else if (id < hanSize) tok = (EXT && EXT.tokens || [])[id - baseSize];
      else tok = (UEXT && UEXT.tokens || [])[id - hanSize];
      var b = document.createElement('b'); b.textContent = '#' + id + '  ';
      var code = document.createElement('code'); code.textContent = tok == null ? '<未找到>' : String(tok);
      var p = document.createElement('p'); p.textContent = (id < baseSize ? '字海词元槽位：第 ' : (id < hanSize ? '全汉字扩展词元：第 ' : '全字符扩展词元：第 ')) + (id + 1) + ' / ' + fullSize + ' 位' + (id < 3 ? '（控制 token）' : '');
      renderResult(node, [b, code, p]);
      return;
    }
    var exact = ALL_TOKENS.indexOf(raw);
    if (exact >= 0) {
      var b2 = document.createElement('b'); b2.textContent = '精确命中  ';
      var c2 = document.createElement('code'); c2.textContent = '#' + (exact + 3) + ' · ' + raw;
      renderResult(node, [b2, c2]);
      return;
    }
    var parts = encode(raw);
    var head = document.createElement('b'); head.textContent = '文本切词：';
    var wrap = document.createElement('p'); wrap.textContent = parts.map(function (x) { return '#' + x.id + ':' + x.token; }).join('  ');
    renderResult(node, [head, wrap]);
  }

  function init() {
    fillStatic();
    renderSamples();
    var btn = $('#lex-go'), input = $('#lex-input');
    if (btn) btn.addEventListener('click', lexQuery);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); lexQuery(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
