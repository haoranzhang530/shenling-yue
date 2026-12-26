/* =========================================================
   Shenling Yue · 实用中心扩展工具（64 项，与既有 24 项合计 88 项）
   - 纯前端、零依赖、全部本机计算；不发送任何网络请求
   - 所有输出文本通过 value/textContent 写入，不执行用户输入 HTML
   ========================================================= */
(function () {
  'use strict';
  var SY = window.SY;
  if (!SY) return;

  var DEFS = [];
  function reg(group, id, title, desc, build) { DEFS.push({ group: group, id: id, title: title, desc: desc, build: build }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function el(tag, attrs, html) { var e = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (html != null) e.innerHTML = html; return e; }
  function field(label, inputHtml) { return '<label class="tx-field"><span>' + esc(label) + '</span>' + inputHtml + '</label>'; }
  function ta(id, val, rows) { return '<textarea class="textarea tx-input" id="' + id + '" rows="' + (rows || 3) + '" spellcheck="false">' + esc(val || '') + '</textarea>'; }
  function inp(id, val, ph, type) { return '<input class="input tx-input" id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '" autocomplete="off" spellcheck="false">'; }
  function outBox(id) { return '<pre class="tx-out" id="' + id + '" aria-live="polite"></pre>'; }
  function btn(id, text, cls) { return '<button type="button" class="btn ' + (cls || 'btn-ghost') + ' btn-sm" id="' + id + '">' + esc(text) + '</button>'; }
  function $(root, sel) { return root.querySelector(sel); }
  function val(root, id) { var e = root.querySelector('#' + id); return e ? e.value : ''; }
  function setOut(root, id, txt) { var e = root.querySelector('#' + id); if (e) e.textContent = txt == null ? '' : String(txt); }
  function bind(root, id, fn) { var e = root.querySelector('#' + id); if (e) e.addEventListener('click', function () { try { fn(); } catch (err) { setOut(root, id.replace(/^[a-z]+-/, 'out-') || 'out-x', '错误：' + err.message); } }); }
  function bytesUtf8(s) { try { return new TextEncoder().encode(s).length; } catch (e) { return unescape(encodeURIComponent(s)).length; } }
  function cjkCount(s) { return (String(s).match(/[㐀-鿿豈-﫿]/g) || []).length; }
  function hex2rgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(function (x) { return x + x; }).join(''); if (!/^[0-9a-fA-F]{6}$/.test(h)) return null; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgb2hex(r, g, b) { function f(x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); } return '#' + f(r) + f(g) + f(b); }
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2; if (mx !== mn) { var d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h /= 6; } return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)]; }
  function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360 / 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100; if (s === 0) { var v = l * 255; return [v, v, v]; } function hue(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; } var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255]; }
  function crc32(str) { var c, crc = 0xFFFFFFFF; for (var i = 0; i < str.length; i++) { c = (crc ^ str.charCodeAt(i)) & 0xFF; for (var k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return ('00000000' + ((crc ^ 0xFFFFFFFF) >>> 0).toString(16)).slice(-8); }

  /* ========== 文本工具（16） ========== */
  reg('文本工具', 'char-count', '字数与词元统计', '统计字符、非空白、行数、字节、汉字数、词与估算词元。', function (box) {
    box.innerHTML = field('文本', ta('tx-cc-in', '星玥在夜里看星星，Hello 2026！', 4)) + btn('tx-cc-go', '统计', 'btn-primary') + outBox('tx-cc-out');
    bind(box, 'tx-cc-go', function () {
      var s = val(box, 'tx-cc-in'), lines = s ? s.split(/\r?\n/).length : 0;
      var words = (s.match(/[A-Za-z0-9_]+/g) || []).length, cjk = cjkCount(s);
      setOut(box, 'tx-cc-out', '字符 ' + s.length + ' · 非空白 ' + s.replace(/\s/g, '').length + ' · 行 ' + lines + ' · 汉字 ' + cjk + ' · 英文/数字词 ' + words + ' · UTF-8 字节 ' + bytesUtf8(s) + ' · 估算词元 ' + Math.max(1, Math.ceil((cjk + words * 1.3) / 1.5)));
    });
  });
  reg('文本工具', 'case-convert', '大小写转换', '大写 / 小写 / 首字母大写 / 句子首字母。', function (box) {
    box.innerHTML = field('文本', ta('tx-case-in', 'Hello shenling yue', 3)) + btn('tx-case-up', '大写') + btn('tx-case-low', '小写') + btn('tx-case-title', 'Title Case') + btn('tx-case-sent', '句首大写') + outBox('tx-case-out');
    bind(box, 'tx-case-up', function () { setOut(box, 'tx-case-out', val(box, 'tx-case-in').toUpperCase()); });
    bind(box, 'tx-case-low', function () { setOut(box, 'tx-case-out', val(box, 'tx-case-in').toLowerCase()); });
    bind(box, 'tx-case-title', function () { setOut(box, 'tx-case-out', val(box, 'tx-case-in').replace(/\b\w/g, function (c) { return c.toUpperCase(); })); });
    bind(box, 'tx-case-sent', function () { setOut(box, 'tx-case-out', val(box, 'tx-case-in').replace(/(^\s*\w|[.!?。！？]\s*\w)/g, function (c) { return c.toUpperCase(); })); });
  });
  reg('文本工具', 'reverse-text', '文本反转', '按字符反转文本。', function (box) {
    box.innerHTML = field('文本', ta('tx-rev-in', 'Shenling Yue', 2)) + btn('tx-rev-go', '反转', 'btn-primary') + outBox('tx-rev-out');
    bind(box, 'tx-rev-go', function () { setOut(box, 'tx-rev-out', Array.from(val(box, 'tx-rev-in')).reverse().join('')); });
  });
  reg('文本工具', 'trim-clean', '空白清理', '去除每行首尾空白并合并多余空行。', function (box) {
    box.innerHTML = field('文本', ta('tx-trim-in', '  hello  \n\n\n  world  ', 4)) + btn('tx-trim-go', '清理', 'btn-primary') + outBox('tx-trim-out');
    bind(box, 'tx-trim-go', function () { setOut(box, 'tx-trim-out', val(box, 'tx-trim-in').split(/\r?\n/).map(function (l) { return l.trim(); }).join('\n').replace(/\n{3,}/g, '\n\n')); });
  });
  reg('文本工具', 'dedupe-lines', '行去重', '按行去重并保留首次出现的顺序。', function (box) {
    box.innerHTML = field('文本', ta('tx-dedup-in', 'a\nb\na\nc\nb', 4)) + btn('tx-dedup-go', '去重', 'btn-primary') + outBox('tx-dedup-out');
    bind(box, 'tx-dedup-go', function () { var seen = {}; setOut(box, 'tx-dedup-out', val(box, 'tx-dedup-in').split(/\r?\n/).filter(function (l) { if (seen[l]) return false; seen[l] = 1; return true; }).join('\n')); });
  });
  reg('文本工具', 'sort-lines', '行排序', '按字典序或数值升/降序排列。', function (box) {
    box.innerHTML = field('文本', ta('tx-sort-in', 'banana\napple\n10\n2', 4)) + btn('tx-sort-asc', '字典升序', 'btn-primary') + btn('tx-sort-desc', '字典降序') + btn('tx-sort-num', '数值升序') + outBox('tx-sort-out');
    function run(fn) { setOut(box, 'tx-sort-out', val(box, 'tx-sort-in').split(/\r?\n/).sort(fn).join('\n')); }
    bind(box, 'tx-sort-asc', function () { run(function (a, b) { return a.localeCompare(b); }); });
    bind(box, 'tx-sort-desc', function () { run(function (a, b) { return b.localeCompare(a); }); });
    bind(box, 'tx-sort-num', function () { run(function (a, b) { return (parseFloat(a) || 0) - (parseFloat(b) || 0); }); });
  });
  reg('文本工具', 'affix-lines', '行前后缀', '为每行批量添加前缀与后缀。', function (box) {
    box.innerHTML = field('每行文本', ta('tx-affix-in', '一\n二\n三', 3)) + field('前缀', inp('tx-affix-pre', '- ')) + field('后缀', inp('tx-affix-suf', '')) + btn('tx-affix-go', '应用', 'btn-primary') + outBox('tx-affix-out');
    bind(box, 'tx-affix-go', function () { var p = val(box, 'tx-affix-pre'), s = val(box, 'tx-affix-suf'); setOut(box, 'tx-affix-out', val(box, 'tx-affix-in').split(/\r?\n/).map(function (l) { return p + l + s; }).join('\n')); });
  });
  reg('文本工具', 'replace-text', '查找替换', '普通文本查找与全部替换。', function (box) {
    box.innerHTML = field('文本', ta('tx-rep-in', '星玥陪伴你，星玥在这里。', 3)) + field('查找', inp('tx-rep-find', '星玥')) + field('替换为', inp('tx-rep-to', 'Shenling Yue')) + btn('tx-rep-go', '全部替换', 'btn-primary') + outBox('tx-rep-out');
    bind(box, 'tx-rep-go', function () { var f = val(box, 'tx-rep-find'); setOut(box, 'tx-rep-out', f ? val(box, 'tx-rep-in').split(f).join(val(box, 'tx-rep-to')) : '查找内容为空'); });
  });
  reg('文本工具', 'diff-lines', '文本差异对比', '逐行对比两段文本，列出新增与删除行。', function (box) {
    box.innerHTML = field('原文', ta('tx-diff-a', 'a\nb\nc', 4)) + field('新文', ta('tx-diff-b', 'a\nc\nd', 4)) + btn('tx-diff-go', '对比', 'btn-primary') + outBox('tx-diff-out');
    bind(box, 'tx-diff-go', function () {
      var a = val(box, 'tx-diff-a').split(/\r?\n/), b = val(box, 'tx-diff-b').split(/\r?\n/), setA = {}, setB = {};
      a.forEach(function (x) { setA[x] = 1; }); b.forEach(function (x) { setB[x] = 1; });
      var del = a.filter(function (x) { return !setB[x]; }), add = b.filter(function (x) { return !setA[x]; });
      setOut(box, 'tx-diff-out', '- 仅原文 ' + del.length + ' 行\n' + del.map(function (x) { return '- ' + x; }).join('\n') + '\n+ 仅新文 ' + add.length + ' 行\n' + add.map(function (x) { return '+ ' + x; }).join('\n'));
    });
  });
  reg('文本工具', 'base64-codec', 'Base64 编解码', 'UTF-8 安全的 Base64 编码与解码。', function (box) {
    box.innerHTML = field('文本', ta('tx-b64-in', 'Shenling Yue 神灵玥', 3)) + btn('tx-b64-enc', '编码', 'btn-primary') + btn('tx-b64-dec', '解码') + outBox('tx-b64-out');
    function b64e(s) { var b = new TextEncoder().encode(s), bin = ''; b.forEach(function (x) { bin += String.fromCharCode(x); }); return btoa(bin); }
    function b64d(s) { var bin = atob(s.replace(/\s+/g, '')), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); }
    bind(box, 'tx-b64-enc', function () { setOut(box, 'tx-b64-out', b64e(val(box, 'tx-b64-in'))); });
    bind(box, 'tx-b64-dec', function () { try { setOut(box, 'tx-b64-out', b64d(val(box, 'tx-b64-in'))); } catch (e) { setOut(box, 'tx-b64-out', '解码失败：不是合法 Base64'); } });
  });
  reg('文本工具', 'url-codec', 'URL 编解码', 'encodeURIComponent / decodeURIComponent。', function (box) {
    box.innerHTML = field('文本', ta('tx-url-in', 'https://example.com/搜索?q=星玥&lang=zh', 2)) + btn('tx-url-enc', '编码', 'btn-primary') + btn('tx-url-dec', '解码') + outBox('tx-url-out');
    bind(box, 'tx-url-enc', function () { setOut(box, 'tx-url-out', encodeURIComponent(val(box, 'tx-url-in'))); });
    bind(box, 'tx-url-dec', function () { try { setOut(box, 'tx-url-out', decodeURIComponent(val(box, 'tx-url-in'))); } catch (e) { setOut(box, 'tx-url-out', '解码失败：包含非法 % 序列'); } });
  });
  reg('文本工具', 'html-escape', 'HTML 转义', '转义 / 还原 HTML 特殊字符，便于安全展示。', function (box) {
    box.innerHTML = field('文本', ta('tx-html-in', '<b>星玥</b> & "你好"', 2)) + btn('tx-html-enc', '转义', 'btn-primary') + btn('tx-html-dec', '还原') + outBox('tx-html-out');
    bind(box, 'tx-html-enc', function () { setOut(box, 'tx-html-out', val(box, 'tx-html-in').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')); });
    bind(box, 'tx-html-dec', function () { var d = document.createElement('textarea'); d.innerHTML = val(box, 'tx-html-in'); setOut(box, 'tx-html-out', d.value); });
  });
  reg('文本工具', 'unicode-escape', 'Unicode 转义', '把字符转为 \\uXXXX 并支持还原。', function (box) {
    box.innerHTML = field('文本', ta('tx-uni-in', '星玥 😀', 2)) + btn('tx-uni-enc', '转义', 'btn-primary') + btn('tx-uni-dec', '还原') + outBox('tx-uni-out');
    bind(box, 'tx-uni-enc', function () { setOut(box, 'tx-uni-out', Array.from(val(box, 'tx-uni-in')).map(function (c) { var cp = c.codePointAt(0); if (cp > 0xFFFF) { cp -= 0x10000; return '\\u' + (0xD800 + (cp >> 10)).toString(16).padStart(4, '0') + '\\u' + (0xDC00 + (cp & 1023)).toString(16).padStart(4, '0'); } return '\\u' + cp.toString(16).padStart(4, '0'); }).join('')); });
    bind(box, 'tx-uni-dec', function () { try { setOut(box, 'tx-uni-out', val(box, 'tx-uni-in').replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, function (_, a, b) { return String.fromCodePoint(parseInt(a || b, 16)); })); } catch (e) { setOut(box, 'tx-uni-out', '还原失败：检查 \\uXXXX 格式'); } });
  });
  reg('文本工具', 'markdown-preview', 'Markdown 简易预览', '安全转义的标题 / 粗体 / 行内代码 / 换行预览。', function (box) {
    box.innerHTML = field('Markdown', ta('tx-md-in', '# 标题\n\n这是 **粗体** 与 `code`。\n\n- 第一项', 4)) + btn('tx-md-go', '预览', 'btn-primary') + '<div class="tx-md" id="tx-md-out"></div>';
    bind(box, 'tx-md-go', function () {
      var s = esc(val(box, 'tx-md-in'));
      s = s.replace(/^### (.*)$/gm, '<h4>$1</h4>').replace(/^## (.*)$/gm, '<h3>$1</h3>').replace(/^# (.*)$/gm, '<h3>$1</h3>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/^- (.*)$/gm, '• $1').replace(/\n/g, '<br>');
      $(box, '#tx-md-out').innerHTML = s;
    });
  });
  reg('文本工具', 'json-tools', 'JSON 格式化 / 压缩', '校验 JSON 并格式化或压缩输出。', function (box) {
    box.innerHTML = field('JSON', ta('tx-json-in', '{"name":"Shenling Yue","version":"1.4.2","items":[1,2,3]}', 4)) + btn('tx-json-fmt', '格式化', 'btn-primary') + btn('tx-json-min', '压缩') + outBox('tx-json-out');
    function parse() { return JSON.parse(val(box, 'tx-json-in')); }
    bind(box, 'tx-json-fmt', function () { try { setOut(box, 'tx-json-out', JSON.stringify(parse(), null, 2)); } catch (e) { setOut(box, 'tx-json-out', 'JSON 无效：' + e.message); } });
    bind(box, 'tx-json-min', function () { try { setOut(box, 'tx-json-out', JSON.stringify(parse())); } catch (e) { setOut(box, 'tx-json-out', 'JSON 无效：' + e.message); } });
  });
  reg('文本工具', 'json-csv', 'JSON ↔ CSV', '对象数组与 CSV 双向转换（简化版，不含嵌套与引号转义）。', function (box) {
    box.innerHTML = field('JSON 数组', ta('tx-jc-in', '[{"name":"星玥","score":98},{"name":"小明","score":88}]', 3)) + btn('tx-jc-to-csv', 'JSON → CSV', 'btn-primary') + btn('tx-jc-to-json', 'CSV → JSON') + outBox('tx-jc-out');
    bind(box, 'tx-jc-to-csv', function () { try { var a = JSON.parse(val(box, 'tx-jc-in')); if (!Array.isArray(a) || !a.length) throw new Error('需要非空数组'); var keys = Object.keys(a[0]); setOut(box, 'tx-jc-out', [keys.join(',')].concat(a.map(function (o) { return keys.map(function (k) { return String(o[k] == null ? '' : o[k]); }).join(','); })).join('\n')); } catch (e) { setOut(box, 'tx-jc-out', '转换失败：' + e.message); } });
    bind(box, 'tx-jc-to-json', function () { try { var lines = val(box, 'tx-jc-in').split(/\r?\n/).filter(Boolean); if (lines.length < 2) throw new Error('至少需要表头与一行数据'); var keys = lines[0].split(',').map(function (x) { return x.trim(); }); var arr = lines.slice(1).map(function (l) { var c = l.split(','); var o = {}; keys.forEach(function (k, i) { var v = (c[i] || '').trim(); o[k] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v; }); return o; }); setOut(box, 'tx-jc-out', JSON.stringify(arr, null, 2)); } catch (e) { setOut(box, 'tx-jc-out', '转换失败：' + e.message); } });
  });

  /* ========== 随机与生成（10） ========== */
  function rnd(n) { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0] % n; }
  reg('随机生成', 'password-gen', '随机密码生成', '使用 crypto 随机源生成强密码。', function (box) {
    box.innerHTML = field('长度', inp('tx-pw-len', '16', '', 'number')) + '<label class="tx-check"><input type="checkbox" id="tx-pw-upper" checked> 大写</label><label class="tx-check"><input type="checkbox" id="tx-pw-num" checked> 数字</label><label class="tx-check"><input type="checkbox" id="tx-pw-sym" checked> 符号</label>' + btn('tx-pw-go', '生成', 'btn-primary') + outBox('tx-pw-out');
    bind(box, 'tx-pw-go', function () { var len = Math.max(4, Math.min(128, parseInt(val(box, 'tx-pw-len'), 10) || 16)); var cs = 'abcdefghijklmnopqrstuvwxyz'; if (box.querySelector('#tx-pw-upper').checked) cs += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; if (box.querySelector('#tx-pw-num').checked) cs += '0123456789'; if (box.querySelector('#tx-pw-sym').checked) cs += '!@#$%^&*()-_=+[]{};:,.?'; var s = ''; for (var i = 0; i < len; i++) s += cs[rnd(cs.length)]; setOut(box, 'tx-pw-out', s); });
  });
  reg('随机生成', 'random-number', '随机数生成', '生成指定范围与数量的整数。', function (box) {
    box.innerHTML = field('最小', inp('tx-rn-min', '1', '', 'number')) + field('最大', inp('tx-rn-max', '100', '', 'number')) + field('数量', inp('tx-rn-count', '5', '', 'number')) + btn('tx-rn-go', '生成', 'btn-primary') + outBox('tx-rn-out');
    bind(box, 'tx-rn-go', function () { var a = parseInt(val(box, 'tx-rn-min'), 10) || 0, b = parseInt(val(box, 'tx-rn-max'), 10) || 0, n = Math.max(1, Math.min(100, parseInt(val(box, 'tx-rn-count'), 10) || 1)); if (a > b) { var t = a; a = b; b = t; } var r = []; for (var i = 0; i < n; i++) r.push(a + rnd(b - a + 1)); setOut(box, 'tx-rn-out', r.join(', ')); });
  });
  reg('随机生成', 'uuid-gen', 'UUID v4 生成', '生成 1–10 个标准 UUID v4。', function (box) {
    box.innerHTML = field('数量', inp('tx-uuid-n', '1', '', 'number')) + btn('tx-uuid-go', '生成', 'btn-primary') + outBox('tx-uuid-out');
    function uuid() { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); var s = ''; for (var i = 0; i < 36; i++) s += i === 8 || i === 13 || i === 18 || i === 23 ? '-' : (i === 14 ? '4' : (i === 19 ? '89ab'[rnd(4)] : '0123456789abcdef'[rnd(16)])); return s; }
    bind(box, 'tx-uuid-go', function () { var n = Math.max(1, Math.min(10, parseInt(val(box, 'tx-uuid-n'), 10) || 1)), a = []; for (var i = 0; i < n; i++) a.push(uuid()); setOut(box, 'tx-uuid-out', a.join('\n')); });
  });
  reg('随机生成', 'random-pick', '随机抽签', '从列表随机抽取不重复的 N 项。', function (box) {
    box.innerHTML = field('候选项（每行一个）', ta('tx-pick-in', '星玥\n小明\n小红\n小刚', 4)) + field('抽取数量', inp('tx-pick-n', '1', '', 'number')) + btn('tx-pick-go', '抽取', 'btn-primary') + outBox('tx-pick-out');
    bind(box, 'tx-pick-go', function () { var a = val(box, 'tx-pick-in').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean), n = Math.max(1, Math.min(a.length, parseInt(val(box, 'tx-pick-n'), 10) || 1)), picked = []; while (picked.length < n && a.length) picked.push(a.splice(rnd(a.length), 1)[0]); setOut(box, 'tx-pick-out', picked.join('\n') || '没有候选项'); });
  });
  reg('随机生成', 'dice-roll', '掷骰子', '掷 1–10 枚 N 面骰并统计总和。', function (box) {
    box.innerHTML = field('骰子数', inp('tx-dice-n', '2', '', 'number')) + field('面数', inp('tx-dice-s', '6', '', 'number')) + btn('tx-dice-go', '掷骰子', 'btn-primary') + outBox('tx-dice-out');
    bind(box, 'tx-dice-go', function () { var n = Math.max(1, Math.min(10, parseInt(val(box, 'tx-dice-n'), 10) || 1)), s = Math.max(2, Math.min(100, parseInt(val(box, 'tx-dice-s'), 10) || 6)), r = [], sum = 0; for (var i = 0; i < n; i++) { var x = 1 + rnd(s); r.push(x); sum += x; } setOut(box, 'tx-dice-out', '点数：' + r.join(' + ') + ' = ' + sum); });
  });
  reg('随机生成', 'coin-flip', '抛硬币', '抛 1–20 次硬币并统计正反。', function (box) {
    box.innerHTML = field('次数', inp('tx-coin-n', '5', '', 'number')) + btn('tx-coin-go', '抛硬币', 'btn-primary') + outBox('tx-coin-out');
    bind(box, 'tx-coin-go', function () { var n = Math.max(1, Math.min(20, parseInt(val(box, 'tx-coin-n'), 10) || 1)), h = 0, r = []; for (var i = 0; i < n; i++) { var x = rnd(2); if (x) h++; r.push(x ? '正面' : '反面'); } setOut(box, 'tx-coin-out', r.join('，') + '\n正面 ' + h + ' 次 / 反面 ' + (n - h) + ' 次'); });
  });
  reg('随机生成', 'captcha-gen', '随机验证码', '生成字母数字验证码（仅本地演示用）。', function (box) {
    box.innerHTML = field('位数', inp('tx-cap-n', '6', '', 'number')) + btn('tx-cap-go', '生成', 'btn-primary') + outBox('tx-cap-out');
    bind(box, 'tx-cap-go', function () { var n = Math.max(4, Math.min(16, parseInt(val(box, 'tx-cap-n'), 10) || 6)), cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < n; i++) s += cs[rnd(cs.length)]; setOut(box, 'tx-cap-out', s); });
  });
  reg('随机生成', 'random-color', '随机颜色', '随机 HEX / RGB 色值与预览色块。', function (box) {
    box.innerHTML = btn('tx-rc-go', '生成颜色', 'btn-primary') + '<div class="tx-swatch" id="tx-rc-swatch"></div>' + outBox('tx-rc-out');
    bind(box, 'tx-rc-go', function () { var r = rnd(256), g = rnd(256), b = rnd(256), h = rgb2hex(r, g, b); setOut(box, 'tx-rc-out', h + ' · rgb(' + r + ', ' + g + ', ' + b + ')'); var sw = $(box, '#tx-rc-swatch'); if (sw) sw.style.background = h; });
  });
  reg('随机生成', 'shuffle-text', '文字打乱', '随机打乱字符顺序。', function (box) {
    box.innerHTML = field('文本', ta('tx-shuf-in', 'Shenling Yue 星玥', 2)) + btn('tx-shuf-go', '打乱', 'btn-primary') + outBox('tx-shuf-out');
    bind(box, 'tx-shuf-go', function () { var a = Array.from(val(box, 'tx-shuf-in')); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } setOut(box, 'tx-shuf-out', a.join('')); });
  });
    reg('计算转换', 'bmi-calc', 'BMI 计算', '按身高（cm）与体重（kg）计算 BMI 与区间。', function (box) {
    box.innerHTML = field('身高 cm', inp('tx-bmi-h', '170', '', 'number')) + field('体重 kg', inp('tx-bmi-w', '60', '', 'number')) + btn('tx-bmi-go', '计算', 'btn-primary') + outBox('tx-bmi-out');
    bind(box, 'tx-bmi-go', function () { var h = parseFloat(val(box, 'tx-bmi-h')) / 100, w = parseFloat(val(box, 'tx-bmi-w')); if (!(h > 0 && w > 0)) return setOut(box, 'tx-bmi-out', '请输入有效身高与体重'); var b = w / (h * h); var t = b < 18.5 ? '偏瘦' : b < 24 ? '正常' : b < 28 ? '偏胖' : '肥胖（中国成人参考）'; setOut(box, 'tx-bmi-out', 'BMI = ' + b.toFixed(1) + ' · ' + t); });
  });
  reg('计算转换', 'length-convert', '长度换算', 'm / km / cm / mm / mile / ft / inch。', function (box) {
    box.innerHTML = field('数值', inp('tx-len-v', '1', '', 'number')) + field('从', '<select class="select tx-input" id="tx-len-from"><option>m</option><option>km</option><option>cm</option><option>mm</option><option>mile</option><option>ft</option><option>inch</option></select>') + field('到', '<select class="select tx-input" id="tx-len-to"><option>km</option><option>m</option><option>cm</option><option>mile</option><option>ft</option><option>inch</option><option>mm</option></select>') + btn('tx-len-go', '换算', 'btn-primary') + outBox('tx-len-out');
    var f = { m: 1, km: 1000, cm: 0.01, mm: 0.001, mile: 1609.344, ft: 0.3048, inch: 0.0254 };
    bind(box, 'tx-len-go', function () { var v = parseFloat(val(box, 'tx-len-v')) || 0, a = val(box, 'tx-len-from'), b = val(box, 'tx-len-to'); setOut(box, 'tx-len-out', v + ' ' + a + ' = ' + (v * f[a] / f[b]).toPrecision(8).replace(/\.?0+$/, '') + ' ' + b); });
  });
  reg('计算转换', 'weight-convert', '重量换算', 'kg / g / mg / lb / oz / ton。', function (box) {
    box.innerHTML = field('数值', inp('tx-wt-v', '1', '', 'number')) + field('从', '<select class="select tx-input" id="tx-wt-from"><option>kg</option><option>g</option><option>mg</option><option>lb</option><option>oz</option><option>ton</option></select>') + field('到', '<select class="select tx-input" id="tx-wt-to"><option>lb</option><option>kg</option><option>g</option><option>oz</option><option>ton</option><option>mg</option></select>') + btn('tx-wt-go', '换算', 'btn-primary') + outBox('tx-wt-out');
    var f = { kg: 1000, g: 1, mg: 0.001, lb: 453.59237, oz: 28.349523125, ton: 1000000 };
    bind(box, 'tx-wt-go', function () { var v = parseFloat(val(box, 'tx-wt-v')) || 0, a = val(box, 'tx-wt-from'), b = val(box, 'tx-wt-to'); setOut(box, 'tx-wt-out', v + ' ' + a + ' = ' + (v * f[a] / f[b]).toPrecision(8).replace(/\.?0+$/, '') + ' ' + b); });
  });
  reg('计算转换', 'temp-convert', '温度换算', '摄氏度 / 华氏度 / 开尔文互转。', function (box) {
    box.innerHTML = field('数值', inp('tx-tp-v', '25', '', 'number')) + field('单位', '<select class="select tx-input" id="tx-tp-u"><option>C</option><option>F</option><option>K</option></select>') + btn('tx-tp-go', '换算', 'btn-primary') + outBox('tx-tp-out');
    bind(box, 'tx-tp-go', function () { var v = parseFloat(val(box, 'tx-tp-v')); if (isNaN(v)) return setOut(box, 'tx-tp-out', '请输入数字'); var u = val(box, 'tx-tp-u'), c = u === 'C' ? v : u === 'F' ? (v - 32) * 5 / 9 : v - 273.15; setOut(box, 'tx-tp-out', c.toFixed(2) + ' °C = ' + (c * 9 / 5 + 32).toFixed(2) + ' °F = ' + (c + 273.15).toFixed(2) + ' K'); });
  });
  reg('计算转换', 'percent-calc', '百分比计算', '计算 A 是 B 的百分之几，以及 B 的 P%。', function (box) {
    box.innerHTML = field('A', inp('tx-pc-a', '25', '', 'number')) + field('B', inp('tx-pc-b', '200', '', 'number')) + field('百分比 %', inp('tx-pc-p', '15', '', 'number')) + btn('tx-pc-go', '计算', 'btn-primary') + outBox('tx-pc-out');
    bind(box, 'tx-pc-go', function () { var a = parseFloat(val(box, 'tx-pc-a')) || 0, b = parseFloat(val(box, 'tx-pc-b')) || 0, p = parseFloat(val(box, 'tx-pc-p')) || 0; setOut(box, 'tx-pc-out', b ? a + ' 是 ' + b + ' 的 ' + (a / b * 100).toFixed(2) + '%\n' + b + ' 的 ' + p + '% = ' + (b * p / 100).toFixed(2) : 'B 不能为 0\n' + b + ' 的 ' + p + '% = ' + (b * p / 100).toFixed(2)); });
  });
  reg('计算转换', 'discount-calc', '折扣与优惠计算', '原价 × 折扣（几折）→ 实付与节省。', function (box) {
    box.innerHTML = field('原价', inp('tx-dc-p', '199', '', 'number')) + field('折扣（几折）', inp('tx-dc-d', '8.5', '', 'number')) + btn('tx-dc-go', '计算', 'btn-primary') + outBox('tx-dc-out');
    bind(box, 'tx-dc-go', function () { var p = parseFloat(val(box, 'tx-dc-p')) || 0, d = parseFloat(val(box, 'tx-dc-d')) || 0; if (d <= 0 || d > 10) return setOut(box, 'tx-dc-out', '折扣请输入 0–10（如 8.5 表示 8.5 折）'); var pay = p * d / 10; setOut(box, 'tx-dc-out', '原价 ¥' + p.toFixed(2) + ' · ' + d + ' 折 → 实付 ¥' + pay.toFixed(2) + ' · 节省 ¥' + (p - pay).toFixed(2)); });
  });
  reg('计算转换', 'interest-calc', '利息计算', '单利与按年复利（可设年数）。', function (box) {
    box.innerHTML = field('本金', inp('tx-in-p', '10000', '', 'number')) + field('年利率 %', inp('tx-in-r', '3', '', 'number')) + field('年数', inp('tx-in-y', '5', '', 'number')) + btn('tx-in-go', '计算', 'btn-primary') + outBox('tx-in-out');
    bind(box, 'tx-in-go', function () { var p = parseFloat(val(box, 'tx-in-p')) || 0, r = (parseFloat(val(box, 'tx-in-r')) || 0) / 100, y = parseFloat(val(box, 'tx-in-y')) || 0; var simple = p * r * y, comp = p * Math.pow(1 + r, y) - p; setOut(box, 'tx-in-out', '单利利息 ¥' + simple.toFixed(2) + '（本息 ¥' + (p + simple).toFixed(2) + '）\n按年复利利息 ¥' + comp.toFixed(2) + '（本息 ¥' + (p + comp).toFixed(2) + '）'); });
  });
  reg('计算转换', 'date-diff', '日期差计算', '两个日期相差天数（含正负方向）。', function (box) {
    var today = new Date().toISOString().slice(0, 10);
    box.innerHTML = field('开始日期', inp('tx-dd-a', today, '', 'date')) + field('结束日期', inp('tx-dd-b', today, '', 'date')) + btn('tx-dd-go', '计算', 'btn-primary') + outBox('tx-dd-out');
    bind(box, 'tx-dd-go', function () { var a = new Date(val(box, 'tx-dd-a') + 'T00:00:00'), b = new Date(val(box, 'tx-dd-b') + 'T00:00:00'); if (isNaN(a) || isNaN(b)) return setOut(box, 'tx-dd-out', '请选择两个日期'); var d = Math.round((b - a) / 86400000); setOut(box, 'tx-dd-out', (d >= 0 ? '相差 ' + d + ' 天' : '结束日期早于开始日期，相差 ' + Math.abs(d) + ' 天') + '（含首尾共 ' + (Math.abs(d) + 1) + ' 天）'); });
  });
  reg('计算转换', 'age-calc', '年龄计算', '按出生日期计算周岁与总天数。', function (box) {
    box.innerHTML = field('出生日期', inp('tx-age-b', '2000-01-01', '', 'date')) + btn('tx-age-go', '计算', 'btn-primary') + outBox('tx-age-out');
    bind(box, 'tx-age-go', function () { var b = new Date(val(box, 'tx-age-b') + 'T00:00:00'); if (isNaN(b)) return setOut(box, 'tx-age-out', '请选择出生日期'); var now = new Date(), y = now.getFullYear() - b.getFullYear(), m = now.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && now.getDate() < b.getDate())) y--; var days = Math.floor((now - b) / 86400000); setOut(box, 'tx-age-out', '约 ' + y + ' 周岁 · 已出生 ' + days + ' 天'); });
  });
  reg('计算转换', 'timestamp-convert', '时间戳转换', 'Unix 秒/毫秒时间戳与本地时间互转。', function (box) {
    box.innerHTML = field('时间戳（秒或毫秒）', inp('tx-ts-in', String(Math.floor(Date.now() / 1000)))) + btn('tx-ts-to-date', '→ 日期', 'btn-primary') + '<div class="tx-gap"></div>' + field('日期时间', inp('tx-ts-date', new Date().toISOString().slice(0, 19), '', 'datetime-local')) + btn('tx-ts-to-ts', '→ 时间戳') + outBox('tx-ts-out');
    bind(box, 'tx-ts-to-date', function () { var n = Number(val(box, 'tx-ts-in')); if (!isFinite(n)) return setOut(box, 'tx-ts-out', '请输入数字时间戳'); var ms = Math.abs(n) < 1e12 ? n * 1000 : n, d = new Date(ms); setOut(box, 'tx-ts-out', '本地：' + d.toLocaleString('zh-CN') + '\nISO：' + d.toISOString() + '\n秒：' + Math.floor(ms / 1000)); });
    bind(box, 'tx-ts-to-ts', function () { var s = val(box, 'tx-ts-date'); if (!s) return setOut(box, 'tx-ts-out', '请选择日期时间'); var d = new Date(s); setOut(box, 'tx-ts-out', '毫秒：' + d.getTime() + '\n秒：' + Math.floor(d.getTime() / 1000)); });
  });
  reg('计算转换', 'base-convert', '进制转换', '2 / 8 / 10 / 16 进制整数互转。', function (box) {
    box.innerHTML = field('数值', inp('tx-bc-v', '255')) + field('原进制', '<select class="select tx-input" id="tx-bc-from"><option>10</option><option>2</option><option>8</option><option>16</option></select>') + btn('tx-bc-go', '转换', 'btn-primary') + outBox('tx-bc-out');
    bind(box, 'tx-bc-go', function () { var n = parseInt(val(box, 'tx-bc-v').trim(), parseInt(val(box, 'tx-bc-from'), 10)); if (isNaN(n)) return setOut(box, 'tx-bc-out', '输入不是该进制的合法整数'); setOut(box, 'tx-bc-out', '二进制：' + n.toString(2) + '\n八进制：' + n.toString(8) + '\n十进制：' + n.toString(10) + '\n十六进制：' + n.toString(16).toUpperCase()); });
  });
  reg('计算转换', 'loan-calc', '贷款月供估算', '等额本息月供估算（本金、年利率、月数）。', function (box) {
    box.innerHTML = field('本金', inp('tx-loan-p', '100000', '', 'number')) + field('年利率 %', inp('tx-loan-r', '4.2', '', 'number')) + field('月数', inp('tx-loan-m', '36', '', 'number')) + btn('tx-loan-go', '计算', 'btn-primary') + outBox('tx-loan-out');
    bind(box, 'tx-loan-go', function () { var p = parseFloat(val(box, 'tx-loan-p')) || 0, r = (parseFloat(val(box, 'tx-loan-r')) || 0) / 1200, m = parseInt(val(box, 'tx-loan-m'), 10) || 0; if (!(p > 0 && m > 0)) return setOut(box, 'tx-loan-out', '请输入有效本金与月数'); var pay = r === 0 ? p / m : p * r * Math.pow(1 + r, m) / (Math.pow(1 + r, m) - 1); setOut(box, 'tx-loan-out', '月供约 ¥' + pay.toFixed(2) + ' · 总还款 ¥' + (pay * m).toFixed(2) + ' · 总利息 ¥' + (pay * m - p).toFixed(2) + '（估算，实际以银行为准）'); });
  });
  reg('计算转换', 'pace-convert', '配速与速度换算', '距离（km）与用时（分钟）→ 配速与时速。', function (box) {
    box.innerHTML = field('距离 km', inp('tx-pace-d', '5', '', 'number')) + field('用时 分钟', inp('tx-pace-t', '30', '', 'number')) + btn('tx-pace-go', '换算', 'btn-primary') + outBox('tx-pace-out');
    bind(box, 'tx-pace-go', function () { var d = parseFloat(val(box, 'tx-pace-d')) || 0, t = parseFloat(val(box, 'tx-pace-t')) || 0; if (!(d > 0 && t > 0)) return setOut(box, 'tx-pace-out', '请输入有效距离与用时'); var pace = t / d, sec = Math.round((pace % 1) * 60); setOut(box, 'tx-pace-out', '配速 ' + Math.floor(pace) + "'" + String(sec).padStart(2, '0') + '"/km · 时速 ' + (d / (t / 60)).toFixed(2) + ' km/h'); });
  });
  reg('计算转换', 'storage-convert', '存储单位换算', 'B / KB / MB / GB / TB（1024 进制）。', function (box) {
    box.innerHTML = field('数值', inp('tx-st-v', '1', '', 'number')) + field('单位', '<select class="select tx-input" id="tx-st-u"><option>GB</option><option>MB</option><option>KB</option><option>B</option><option>TB</option></select>') + btn('tx-st-go', '换算', 'btn-primary') + outBox('tx-st-out');
    var u = { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 };
    bind(box, 'tx-st-go', function () { var v = parseFloat(val(box, 'tx-st-v')) || 0, b = v * u[val(box, 'tx-st-u')]; setOut(box, 'tx-st-out', ['B', 'KB', 'MB', 'GB', 'TB'].map(function (k) { return k + '：' + (b / u[k]).toLocaleString('en-US', { maximumFractionDigits: 4 }); }).join('\n')); });
  });
  reg('计算转换', 'reading-time', '阅读时间估算', '按中文 300 字/分钟与英文 200 词/分钟估算。', function (box) {
    box.innerHTML = field('文本', ta('tx-rt-in', '星玥在夜里看星星。', 4)) + btn('tx-rt-go', '估算', 'btn-primary') + outBox('tx-rt-out');
    bind(box, 'tx-rt-go', function () { var s = val(box, 'tx-rt-in'), cjk = cjkCount(s), words = (s.match(/[A-Za-z0-9_]+/g) || []).length, mins = cjk / 300 + words / 200; setOut(box, 'tx-rt-out', '汉字 ' + cjk + ' · 英文/数字词 ' + words + ' → 约 ' + Math.max(0.1, mins).toFixed(1) + ' 分钟（' + Math.ceil(Math.max(1, mins * 60)) + ' 秒）'); });
  });
  reg('计算转换', 'aspect-ratio', '比例与尺寸换算', '按比例缩放宽高，并给出最简比。', function (box) {
    box.innerHTML = field('原宽', inp('tx-ar-w', '1920', '', 'number')) + field('原高', inp('tx-ar-h', '1080', '', 'number')) + field('新宽', inp('tx-ar-nw', '1280', '', 'number')) + btn('tx-ar-go', '计算', 'btn-primary') + outBox('tx-ar-out');
    function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a || 1; }
    bind(box, 'tx-ar-go', function () { var w = parseFloat(val(box, 'tx-ar-w')) || 0, h = parseFloat(val(box, 'tx-ar-h')) || 0, nw = parseFloat(val(box, 'tx-ar-nw')) || 0; if (!(w > 0 && h > 0)) return setOut(box, 'tx-ar-out', '请输入有效宽高'); var g = gcd(Math.round(w), Math.round(h)); setOut(box, 'tx-ar-out', '最简比 ' + (Math.round(w) / g) + ':' + (Math.round(h) / g) + (nw > 0 ? '\n新宽 ' + nw + ' → 新高 ' + (nw * h / w).toFixed(2) : '')); });
  });
    reg('计算转换', 'safe-calc', '安全计算器', '支持 + - * / % ^ 与括号的表达式计算（不使用 eval）。', function (box) {
    box.innerHTML = field('表达式', inp('tx-calc-in', '(12 + 8) * 3 / 4', '例如 (12+8)*3/4')) + btn('tx-calc-go', '计算', 'btn-primary') + outBox('tx-calc-out');
    function evalExpr(expr) {
      var toks = String(expr).match(/\d+(\.\d+)?|[+\-*/%^()]/g); if (!toks) throw new Error('空表达式');
      var out = [], ops = [], prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3, 'u': 4 };
      function apply() { var op = ops.pop(); if (op === 'u') { var a = out.pop(); if (a == null) throw new Error('表达式不完整'); out.push(-a); return; } var b = out.pop(), a = out.pop(); if (a == null || b == null) throw new Error('表达式不完整'); if (op === '+') out.push(a + b); else if (op === '-') out.push(a - b); else if (op === '*') out.push(a * b); else if (op === '/') out.push(a / b); else if (op === '%') out.push(a % b); else out.push(Math.pow(a, b)); }
      var prev = null;
      toks.forEach(function (t) {
        if (/^\d/.test(t)) out.push(Number(t));
        else if (t === '(') ops.push(t);
        else if (t === ')') { while (ops.length && ops[ops.length - 1] !== '(') apply(); if (ops.pop() !== '(') throw new Error('括号不匹配'); }
        else if (t === '-' && (prev == null || prev === '(' || /[+\-*/%^]/.test(prev))) { ops.push('u'); }
        else { while (ops.length && ops[ops.length - 1] !== '(' && prec[ops[ops.length - 1]] >= prec[t] && t !== '^') apply(); ops.push(t); }
        prev = t;
      });
      while (ops.length) { if (ops[ops.length - 1] === '(') throw new Error('括号不匹配'); apply(); }
      if (out.length !== 1 || !isFinite(out[0])) throw new Error('表达式无效'); return out[0];
    }
    bind(box, 'tx-calc-go', function () { try { setOut(box, 'tx-calc-out', String(evalExpr(val(box, 'tx-calc-in')))); } catch (e) { setOut(box, 'tx-calc-out', '计算失败：' + e.message); } });
  });

  /* ========== 颜色与设计（8） ========== */
  reg('颜色设计', 'color-convert', 'HEX / RGB / HSL 互转', '输入 #hex、rgb(r,g,b) 或 hsl(h,s,l) 互转。', function (box) {
    box.innerHTML = field('颜色（#RRGGBB / rgb(...) / hsl(...)）', inp('tx-col-in', '#46e3c6')) + btn('tx-col-go', '转换', 'btn-primary') + '<div class="tx-swatch" id="tx-col-sw"></div>' + outBox('tx-col-out');
    bind(box, 'tx-col-go', function () {
      var s = val(box, 'tx-col-in').trim(), r, g, b, m;
      if ((m = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i))) { r = +m[1]; g = +m[2]; b = +m[3]; }
      else if ((m = s.match(/^hsl\(\s*(-?\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%\s*\)$/i))) { var x = hsl2rgb(+m[1], +m[2], +m[3]); r = x[0]; g = x[1]; b = x[2]; }
      else { var rgb = hex2rgb(s); if (!rgb) return setOut(box, 'tx-col-out', '无法识别颜色格式'); r = rgb[0]; g = rgb[1]; b = rgb[2]; }
      r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
      var hx = rgb2hex(r, g, b), hs = rgb2hsl(r, g, b);
      setOut(box, 'tx-col-out', 'HEX：' + hx + '\nRGB：rgb(' + Math.round(r) + ', ' + Math.round(g) + ', ' + Math.round(b) + ')\nHSL：hsl(' + hs[0] + ', ' + hs[1] + '%, ' + hs[2] + '%)');
      var sw = $(box, '#tx-col-sw'); if (sw) sw.style.background = hx;
    });
  });
  reg('颜色设计', 'contrast-check', 'WCAG 对比度检测', '计算两色对比度并判断 AA / AAA。', function (box) {
    box.innerHTML = field('前景色', inp('tx-ct-fg', '#eef2fb')) + field('背景色', inp('tx-ct-bg', '#0d1425')) + btn('tx-ct-go', '检测', 'btn-primary') + outBox('tx-ct-out');
    function lum(rgb) { var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
    bind(box, 'tx-ct-go', function () { var a = hex2rgb(val(box, 'tx-ct-fg')), b = hex2rgb(val(box, 'tx-ct-bg')); if (!a || !b) return setOut(box, 'tx-ct-out', '请输入 #RRGGBB 格式的两种颜色'); var l1 = lum(a), l2 = lum(b), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); setOut(box, 'tx-ct-out', '对比度 ' + ratio.toFixed(2) + ':1\n普通文字 AA(≥4.5)：' + (ratio >= 4.5 ? '通过' : '不通过') + ' · AAA(≥7)：' + (ratio >= 7 ? '通过' : '不通过') + '\n大号文字 AA(≥3)：' + (ratio >= 3 ? '通过' : '不通过')); });
  });
  reg('颜色设计', 'palette-shades', '明暗色阶生成', '从基色生成 5 档变亮与 5 档变暗色阶。', function (box) {
    box.innerHTML = field('基色', inp('tx-pal-in', '#46e3c6')) + btn('tx-pal-go', '生成', 'btn-primary') + '<div class="tx-palette" id="tx-pal-out"></div>';
    bind(box, 'tx-pal-go', function () { var rgb = hex2rgb(val(box, 'tx-pal-in')); if (!rgb) return; var hs = rgb2hsl(rgb[0], rgb[1], rgb[2]), list = []; [0.75, 0.6, 0.45, 0.3, 0.15, 0, -0.15, -0.3, -0.45, -0.6].forEach(function (d) { list.push(rgb2hex.apply(null, hsl2rgb(hs[0], hs[1], Math.max(0, Math.min(100, hs[2] + d * 100))))); }); var boxEl = $(box, '#tx-pal-out'); boxEl.innerHTML = list.map(function (c) { return '<button type="button" class="tx-chip" data-copy="' + c + '" style="background:' + c + '" title="' + c + '">' + c + '</button>'; }).join(''); boxEl.querySelectorAll('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { try { navigator.clipboard && navigator.clipboard.writeText(b.dataset.copy); SY.ui && SY.ui.toast('已复制 ' + b.dataset.copy); } catch (e) {} }); }); });
  });
  reg('颜色设计', 'gradient-css', 'CSS 渐变生成器', '生成 linear-gradient CSS 代码。', function (box) {
    box.innerHTML = field('起始色', inp('tx-gr-a', '#46e3c6')) + field('结束色', inp('tx-gr-b', '#9b8cff')) + field('角度', inp('tx-gr-d', '135', '', 'number')) + btn('tx-gr-go', '生成', 'btn-primary') + '<div class="tx-swatch" id="tx-gr-sw"></div>' + outBox('tx-gr-out');
    bind(box, 'tx-gr-go', function () { var a = val(box, 'tx-gr-a'), b = val(box, 'tx-gr-b'), d = parseInt(val(box, 'tx-gr-d'), 10) || 0, css = 'linear-gradient(' + d + 'deg, ' + a + ', ' + b + ')'; setOut(box, 'tx-gr-out', 'background: ' + css + ';'); var sw = $(box, '#tx-gr-sw'); if (sw) sw.style.background = css; });
  });
  reg('颜色设计', 'shadow-css', 'CSS 阴影生成器', '生成 box-shadow 代码。', function (box) {
    box.innerHTML = field('X', inp('tx-sh-x', '0', '', 'number')) + field('Y', inp('tx-sh-y', '12', '', 'number')) + field('模糊', inp('tx-sh-b', '30', '', 'number')) + field('扩散', inp('tx-sh-s', '0', '', 'number')) + field('颜色', inp('tx-sh-c', 'rgba(0,0,0,.35)')) + btn('tx-sh-go', '生成', 'btn-primary') + outBox('tx-sh-out');
    bind(box, 'tx-sh-go', function () { setOut(box, 'tx-sh-out', 'box-shadow: ' + [val(box, 'tx-sh-x'), val(box, 'tx-sh-y'), val(box, 'tx-sh-b'), val(box, 'tx-sh-s')].map(function (x) { return (parseFloat(x) || 0) + 'px'; }).join(' ') + ' ' + val(box, 'tx-sh-c') + ';'); });
  });
  reg('颜色设计', 'radius-css', 'CSS 圆角生成器', '四角圆角 CSS 简写。', function (box) {
    box.innerHTML = field('左上', inp('tx-rad-tl', '16', '', 'number')) + field('右上', inp('tx-rad-tr', '16', '', 'number')) + field('右下', inp('tx-rad-br', '16', '', 'number')) + field('左下', inp('tx-rad-bl', '16', '', 'number')) + btn('tx-rad-go', '生成', 'btn-primary') + outBox('tx-rad-out');
    bind(box, 'tx-rad-go', function () { var a = [val(box, 'tx-rad-tl'), val(box, 'tx-rad-tr'), val(box, 'tx-rad-br'), val(box, 'tx-rad-bl')].map(function (x) { return (parseFloat(x) || 0) + 'px'; }); setOut(box, 'tx-rad-out', 'border-radius: ' + (a[0] === a[1] && a[1] === a[2] && a[2] === a[3] ? a[0] : a.join(' ')) + ';'); });
  });
  reg('颜色设计', 'clamp-css', '响应式字号 clamp()', '生成 clamp(min, preferred vw, max) CSS。', function (box) {
    box.innerHTML = field('最小值 px', inp('tx-cl-min', '20', '', 'number')) + field('首选 vw', inp('tx-cl-vw', '4', '', 'number')) + field('最大值 px', inp('tx-cl-max', '48', '', 'number')) + btn('tx-cl-go', '生成', 'btn-primary') + outBox('tx-cl-out');
    bind(box, 'tx-cl-go', function () { var a = parseFloat(val(box, 'tx-cl-min')) || 0, v = parseFloat(val(box, 'tx-cl-vw')) || 0, b = parseFloat(val(box, 'tx-cl-max')) || 0; setOut(box, 'tx-cl-out', 'font-size: clamp(' + a + 'px, ' + v + 'vw, ' + b + 'px);'); });
  });
  reg('颜色设计', 'symbols-copy', '常用符号复制', '点击复制常用标点、符号与表情字符。', function (box) {
    var syms = '★☆✦✧♥♡→←↑↓↔✓✗✔✘☀☁☂☃♫♪♬∞≈≠≤≥±×÷√∑∏∫∴∵℃°№§¶©®™•…—–「」『』【】〔〕《》〈〉“”‘’（）：；、。，！？·～';
    box.innerHTML = '<div class="tx-sym-grid" id="tx-sym-grid"></div>' + outBox('tx-sym-out');
    var g = $(box, '#tx-sym-grid');
    g.innerHTML = Array.from(syms).map(function (c) { return '<button type="button" class="tx-chip tx-sym" data-ch="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    g.querySelectorAll('[data-ch]').forEach(function (b) { b.addEventListener('click', function () { var c = b.dataset.ch; try { navigator.clipboard && navigator.clipboard.writeText(c); } catch (e) {} setOut(box, 'tx-sym-out', '已选择：' + c + '（已尝试复制到剪贴板）'); }); });
  });

  /* ========== 开发编码（8） ========== */
  reg('开发编码', 'fnv1a', 'FNV-1a 哈希', '计算 32 位 FNV-1a 哈希（与备份校验和同算法）。', function (box) {
    box.innerHTML = field('文本', ta('tx-fnv-in', 'Shenling Yue', 2)) + btn('tx-fnv-go', '计算', 'btn-primary') + outBox('tx-fnv-out');
    bind(box, 'tx-fnv-go', function () { var s = val(box, 'tx-fnv-in'), h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; } setOut(box, 'tx-fnv-out', ('00000000' + h.toString(16)).slice(-8)); });
  });
  reg('开发编码', 'sha256', 'SHA-256 哈希', '通过 WebCrypto 计算文本 SHA-256（需要安全上下文）。', function (box) {
    box.innerHTML = field('文本', ta('tx-sha-in', 'Shenling Yue', 2)) + btn('tx-sha-go', '计算', 'btn-primary') + outBox('tx-sha-out');
    bind(box, 'tx-sha-go', function () {
      if (!(window.crypto && crypto.subtle)) return setOut(box, 'tx-sha-out', '当前环境不支持 WebCrypto（需要 HTTPS 或 localhost）');
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(val(box, 'tx-sha-in'))).then(function (buf) { setOut(box, 'tx-sha-out', Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('')); }).catch(function (e) { setOut(box, 'tx-sha-out', '计算失败：' + e.message); });
    });
  });
  reg('开发编码', 'crc32', 'CRC32 校验', '计算字符串 CRC32 十六进制值。', function (box) {
    box.innerHTML = field('文本', ta('tx-crc-in', 'Shenling Yue', 2)) + btn('tx-crc-go', '计算', 'btn-primary') + outBox('tx-crc-out');
    bind(box, 'tx-crc-go', function () { setOut(box, 'tx-crc-out', crc32(val(box, 'tx-crc-in'))); });
  });
  reg('开发编码', 'query-parse', 'URL 参数解析', '解析查询串为有序键值列表与 JSON。', function (box) {
    box.innerHTML = field('URL 或查询串', ta('tx-qp-in', 'https://example.com/?q=星玥&lang=zh&page=2', 2)) + btn('tx-qp-go', '解析', 'btn-primary') + outBox('tx-qp-out');
    bind(box, 'tx-qp-go', function () { var s = val(box, 'tx-qp-in').trim(), q = s.indexOf('?') >= 0 ? s.slice(s.indexOf('?') + 1) : s; var out = {}; new URLSearchParams(q).forEach(function (v, k) { if (out[k] === undefined) out[k] = v; else if (Array.isArray(out[k])) out[k].push(v); else out[k] = [out[k], v]; }); setOut(box, 'tx-qp-out', JSON.stringify(out, null, 2)); });
  });
  reg('开发编码', 'regex-test', '正则表达式测试', '输入 pattern、flags、文本，显示是否匹配与捕获组。', function (box) {
    box.innerHTML = field('正则 (pattern)', inp('tx-re-in', '星(玥)')) + field('flags', inp('tx-re-flags', 'g')) + field('测试文本', ta('tx-re-str', '星玥和星玥一起看星星', 3)) + btn('tx-re-go', '测试', 'btn-primary') + outBox('tx-re-out');
    bind(box, 'tx-re-go', function () { try { var re = new RegExp(val(box, 'tx-re-in'), val(box, 'tx-re-flags')), s = val(box, 'tx-re-str'), list = [], m; if (re.global) { while ((m = re.exec(s)) && list.length < 50) { list.push('[' + m.index + '] ' + m[0] + (m[1] != null ? ' (组1=' + m[1] + ')' : '')); if (m[0] === '') re.lastIndex++; } } else { m = re.exec(s); if (m) list.push('[' + m.index + '] ' + m[0] + (m[1] != null ? ' (组1=' + m[1] + ')' : '')); } setOut(box, 'tx-re-out', list.length ? '匹配 ' + list.length + ' 处：\n' + list.join('\n') : '无匹配'); } catch (e) { setOut(box, 'tx-re-out', '正则语法错误：' + e.message); } });
  });
  reg('开发编码', 'cron-explain', 'Cron 表达式简释', '简述 5 段 cron 字段（分 时 日 月 周）含义。', function (box) {
    box.innerHTML = field('5 段 Cron', inp('tx-cron-in', '30 8 * * 1-5')) + btn('tx-cron-go', '解释', 'btn-primary') + outBox('tx-cron-out');
    bind(box, 'tx-cron-go', function () {
      var a = val(box, 'tx-cron-in').trim().split(/\s+/); if (a.length !== 5) return setOut(box, 'tx-cron-out', '需要 5 段：分 时 日 月 周');
      var names = ['分钟', '小时', '日', '月', '星期'], out = [];
      a.forEach(function (f, i) { if (f === '*') out.push(names[i] + '：每个'); else if (/^\*\/\d+$/.test(f)) out.push(names[i] + '：每 ' + f.split('/')[1] + ' ' + names[i]); else if (/^[\d,\-]+$/.test(f)) out.push(names[i] + '：' + f); else return out.push(names[i] + '：' + f + '（未解析）'); });
      setOut(box, 'tx-cron-out', '表达式：' + a.join(' ') + '\n' + out.join('\n') + '\n（简释，不含 @ 宏/时区/秒级字段）');
    });
  });
  reg('开发编码', 'template-replace', '模板变量替换', '用 key=value 行替换模板中的 {{key}}。', function (box) {
    box.innerHTML = field('模板', ta('tx-tpl-in', '你好 {{name}}，今天是 {{date}}，版本 {{ver}}。', 3)) + field('变量（每行 key=value）', ta('tx-tpl-vars', 'name=星玥\ndate=今天\nver=1.4.2', 3)) + btn('tx-tpl-go', '替换', 'btn-primary') + outBox('tx-tpl-out');
    bind(box, 'tx-tpl-go', function () { var vars = {}; val(box, 'tx-tpl-vars').split(/\r?\n/).forEach(function (l) { var i = l.indexOf('='); if (i > 0) vars[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }); setOut(box, 'tx-tpl-out', val(box, 'tx-tpl-in').replace(/\{\{\s*([\w.-]+)\s*\}\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m; })); });
  });
  reg('开发编码', 'js-escape', 'JS 字符串转义', '把文本转为可放入 JS 字符串字面量的转义文本。', function (box) {
    box.innerHTML = field('文本', ta('tx-jse-in', '第一行\n"引号" \\ 反斜杠', 3)) + btn('tx-jse-go', '转义', 'btn-primary') + outBox('tx-jse-out');
    bind(box, 'tx-jse-go', function () { setOut(box, 'tx-jse-out', JSON.stringify(val(box, 'tx-jse-in')).slice(1, -1)); });
  });

  /* ========== 生活效率（6） ========== */
  reg('生活效率', 'todo-list', '待办清单', '本机待办：添加、勾选完成、删除；保存在 sy_tools_todo。', function (box) {
    box.innerHTML = '<div class="tx-row">' + inp('tx-todo-in', '', '添加一项待办…') + btn('tx-todo-add', '添加', 'btn-primary') + '</div><div id="tx-todo-list" class="tx-list"></div>';
    function load() { try { return JSON.parse(localStorage.getItem('sy_tools_todo') || '[]'); } catch (e) { return []; } }
    function save(a) { localStorage.setItem('sy_tools_todo', JSON.stringify(a)); }
    function paint() { var a = load(), list = $(box, '#tx-todo-list'); list.innerHTML = a.length ? a.map(function (t, i) { return '<label class="tx-todo' + (t.done ? ' done' : '') + '"><input type="checkbox" data-todo-done="' + i + '"' + (t.done ? ' checked' : '') + '><span>' + esc(t.text) + '</span><button type="button" class="tx-mini" data-todo-del="' + i + '" aria-label="删除">×</button></label>'; }).join('') : '<p class="tp-empty">暂无待办</p>'; }
    function add() { var v = val(box, 'tx-todo-in').trim(); if (!v) return; var a = load(); a.push({ text: v.slice(0, 200), done: false, at: Date.now() }); save(a); var i = $(box, '#tx-todo-in'); if (i) i.value = ''; paint(); }
    bind(box, 'tx-todo-add', add);
    var inputEl = $(box, '#tx-todo-in'); if (inputEl) inputEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    box.addEventListener('change', function (e) { var t = e.target.closest('[data-todo-done]'); if (!t) return; var a = load(); a[+t.dataset.todoDone].done = t.checked; save(a); paint(); });
    box.addEventListener('click', function (e) { var t = e.target.closest('[data-todo-del]'); if (!t) return; var a = load(); a.splice(+t.dataset.todoDel, 1); save(a); paint(); });
    paint();
  });
  reg('生活效率', 'quick-notes', '本机便签', '自动保存的纯文本便签（保存在 sy_tools_note）。', function (box) {
    box.innerHTML = ta('tx-note-in', localStorage.getItem('sy_tools_note') || '', 5) + '<div class="tp-inline-msg" id="tx-note-msg">本机自动保存</div>';
    var t = $(box, '#tx-note-in'); t.addEventListener('input', function () { try { localStorage.setItem('sy_tools_note', t.value.slice(0, 20000)); var m = $(box, '#tx-note-msg'); if (m) m.textContent = '已自动保存（' + t.value.length + ' 字）'; } catch (e) {} });
  });
  reg('生活效率', 'pomodoro', '番茄钟倒计时', '设置分钟数并开始 / 暂停 / 重置；本地计时，不响铃推送。', function (box) {
    box.innerHTML = field('分钟', inp('tx-pomo-min', '25', '', 'number')) + btn('tx-pomo-start', '开始', 'btn-primary') + btn('tx-pomo-pause', '暂停') + btn('tx-pomo-reset', '重置') + outBox('tx-pomo-out');
    var left = 25 * 60, timer = null, running = false;
    function show() { var m = Math.floor(Math.max(0, left) / 60), s = Math.max(0, left) % 60; setOut(box, 'tx-pomo-out', String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + (running ? ' · 计时中' : ' · 已暂停')); if (left <= 0 && timer) { clearInterval(timer); timer = null; running = false; setOut(box, 'tx-pomo-out', '00:00 · 完成！'); } }
    function start() { if (running) return; var mins = parseInt(val(box, 'tx-pomo-min'), 10); if (left <= 0 || !timer) left = Math.max(1, Math.min(180, mins || 25)) * 60; running = true; timer = setInterval(function () { left--; show(); }, 1000); show(); }
    bind(box, 'tx-pomo-start', start);
    bind(box, 'tx-pomo-pause', function () { running = false; if (timer) { clearInterval(timer); timer = null; } show(); });
    bind(box, 'tx-pomo-reset', function () { if (timer) { clearInterval(timer); timer = null; } running = false; left = Math.max(1, Math.min(180, parseInt(val(box, 'tx-pomo-min'), 10) || 25)) * 60; show(); });
    show();
  });
  reg('生活效率', 'stopwatch', '秒表', '开始 / 停止 / 重置，精确到 0.1 秒。', function (box) {
    box.innerHTML = btn('tx-sw-start', '开始', 'btn-primary') + btn('tx-sw-stop', '停止') + btn('tx-sw-reset', '重置') + outBox('tx-sw-out');
    var startAt = 0, elapsed = 0, timer = null;
    function fmt(ms) { var s = ms / 1000; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); }
    function show() { setOut(box, 'tx-sw-out', fmt(elapsed + (startAt ? Date.now() - startAt : 0))); }
    bind(box, 'tx-sw-start', function () { if (startAt) return; startAt = Date.now(); timer = setInterval(show, 100); show(); });
    bind(box, 'tx-sw-stop', function () { if (!startAt) return; elapsed += Date.now() - startAt; startAt = 0; clearInterval(timer); timer = null; show(); });
    bind(box, 'tx-sw-reset', function () { startAt = 0; elapsed = 0; clearInterval(timer); timer = null; show(); });
    show();
  });
  reg('生活效率', 'time-format', '当前时间与多格式', '显示本地时间、UTC、ISO 与时间戳。', function (box) {
    box.innerHTML = btn('tx-tf-go', '刷新时间', 'btn-primary') + outBox('tx-tf-out');
    bind(box, 'tx-tf-go', function () { var d = new Date(); setOut(box, 'tx-tf-out', '本地：' + d.toLocaleString('zh-CN') + '\nUTC：' + d.toUTCString() + '\nISO：' + d.toISOString() + '\n毫秒：' + d.getTime() + ' · 秒：' + Math.floor(d.getTime() / 1000)); });
  });
  reg('生活效率', 'counter-tap', '计数打卡器', '点击 +1 / -1 / 归零，并保存到 sy_tools_counter。', function (box) {
    box.innerHTML = '<div class="tx-row">' + btn('tx-cnt-plus', '+1', 'btn-primary') + btn('tx-cnt-minus', '-1') + btn('tx-cnt-zero', '归零') + '<b class="tx-big" id="tx-cnt-val">0</b></div>';
    var n = 0; try { n = parseInt(localStorage.getItem('sy_tools_counter') || '0', 10) || 0; } catch (e) {}
    function paint() { var e = $(box, '#tx-cnt-val'); if (e) e.textContent = String(n); try { localStorage.setItem('sy_tools_counter', String(n)); } catch (err) {} }
    bind(box, 'tx-cnt-plus', function () { n++; paint(); });
    bind(box, 'tx-cnt-minus', function () { n--; paint(); });
    bind(box, 'tx-cnt-zero', function () { n = 0; paint(); });
    paint();
  });

  function mount(root) {
    if (!root) return;
    var groups = [];
    DEFS.forEach(function (d) { if (groups.indexOf(d.group) < 0) groups.push(d.group); });
    root.innerHTML = groups.map(function (g, gi) {
      var items = DEFS.filter(function (d) { return d.group === g; });
      return '<details class="tx-group"' + (gi === 0 ? ' open' : '') + '><summary><b>' + esc(g) + '</b><span>' + items.length + ' 项</span></summary><div class="tx-grid">' +
        items.map(function (d) { return '<div class="tx-tool" data-tool="' + esc(d.id) + '"><h3>' + esc(d.title) + '</h3><p>' + esc(d.desc) + '</p><div class="tx-body" data-body="' + esc(d.id) + '"></div></div>'; }).join('') +
        '</div></details>';
    }).join('');
    DEFS.forEach(function (d) {
      var body = root.querySelector('[data-body="' + d.id + '"]');
      if (body) { try { d.build(body); } catch (e) { body.textContent = '工具初始化失败：' + e.message; } }
    });
  }

  SY.toolsExtra = { count: DEFS.length, list: DEFS.map(function (d) { return { id: d.id, group: d.group, title: d.title }; }), mount: mount };
})();
