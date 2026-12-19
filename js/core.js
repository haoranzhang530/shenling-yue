/* =========================================================
   Shenling Yue · 核心运行时
   - SY.util    工具函数
   - SY.avatar  SVG 角色头像生成
   - SY.store   localStorage 数据层
   - SY.ui      toast / modal / confirm
   - SY.voice   浏览器语音朗读封装
   - SY.router  hash 路由 + 视图注册
   模块约定：每个页面模块调用 SY.router.register(name, renderFn, opts)
   ========================================================= */
(function () {
  'use strict';

  const SY = (window.SY = window.SY || {});
  const PREFIX = 'sy_';

  /* ---------------------------------------------------------
     util
     --------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function debounce(fn, ms) {
    let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms || 200); };
  }
  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function seededRandom(seed) {
    let a = (typeof seed === 'number' ? seed : hashStr(seed)) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    const a = arr.slice(); const r = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function sample(arr, n, rnd) { return shuffle(arr, rnd).slice(0, n); }
  function pick(arr, rnd) { return arr[Math.floor((rnd || Math.random)() * arr.length)]; }
  function formatNum(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }
  function timeAgo(ts) {
    if (!ts) return '';
    const d = Date.now() - ts;
    if (d < 60000) return '刚刚';
    if (d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if (d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if (d < 86400000 * 30) return Math.floor(d / 86400000) + ' 天前';
    const dt = new Date(ts);
    return (dt.getMonth() + 1) + '月' + dt.getDate() + '日';
  }
  function clockTime(ts) {
    const d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function formatDate(ts) {
    const d = new Date(ts || Date.now());
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  /* 轻量文本渲染：转义后支持 **粗体**、*旁白/动作*、换行 */
  function styleParens(s) {
    // 把（括号）与 (半角括号) 包裹的动作 / 旁白渲染成旁白样式；已经位于 *星号* 旁白里的不再重复包裹
    const parts = s.split(/(<[^>]+>)/);
    for (let i = 0; i < parts.length; i++) {
      let seg = parts[i];
      if (!seg || seg.charAt(0) === '<') continue;
      if (i > 0 && parts[i - 1] === '<em class="narr">' && i + 1 < parts.length && parts[i + 1] === '</em>') continue;
      seg = seg.replace(/（([^（）\n]+)）/g, '<em class="narr">（$1）</em>');
      seg = seg.replace(/\(([^()\n]+)\)/g, '<em class="narr">($1)</em>');
      parts[i] = seg;
    }
    return parts.join('');
  }
  function richText(str, opts) {
    let s = esc(str);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em class="narr">$2</em>');
    if (opts && opts.parens) s = styleParens(s);
    s = s.replace(/\n/g, '<br>');
    return s;
  }
  function query(sel, root) { return (root || document).querySelector(sel); }
  function queryAll(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function on(root, evt, sel, fn) {
    root.addEventListener(evt, function (e) {
      const t = e.target.closest(sel);
      if (t && root.contains(t)) fn(e, t);
    });
  }

  SY.util = {
    esc, uid, clamp, debounce, hashStr, seededRandom, shuffle, sample, pick,
    formatNum, timeAgo, clockTime, formatDate, richText, query, queryAll, on
  };

  /* ---------------------------------------------------------
     事件总线
     --------------------------------------------------------- */
  const listeners = {};
  SY.on = function (evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return () => SY.off(evt, fn); };
  SY.off = function (evt, fn) { listeners[evt] = (listeners[evt] || []).filter(f => f !== fn); };
  SY.emit = function (evt, payload) {
    (listeners[evt] || []).slice().forEach(fn => { try { fn(payload); } catch (e) { console.error('[SY] listener error', evt, e); } });
  };

  /* ---------------------------------------------------------
     头像生成（SVG）
     --------------------------------------------------------- */
  const PALETTES = [
    { bg1: '#16264a', bg2: '#3b2c66', accent: '#78f0de', halo: '#f0cd8a', hair: '#141a30', robe: '#233864', robe2: '#3a5a96', glow: '#46e3c6' },
    { bg1: '#2a1c3f', bg2: '#4b2748', accent: '#f3c77e', halo: '#ffd9a0', hair: '#1d1526', robe: '#4a2a4e', robe2: '#7a4468', glow: '#e8c17a' },
    { bg1: '#0f2f38', bg2: '#1c4a52', accent: '#8ef2d6', halo: '#b9ffe9', hair: '#0e1e26', robe: '#16414a', robe2: '#2a6f78', glow: '#5fe8cf' },
    { bg1: '#2c1d2e', bg2: '#51283a', accent: '#ff9bb4', halo: '#ffc4d2', hair: '#22141f', robe: '#472b4b', robe2: '#7c4a6c', glow: '#ff7e9d' },
    { bg1: '#14234a', bg2: '#243a7a', accent: '#a7b8ff', halo: '#cfd8ff', hair: '#101830', robe: '#22346b', robe2: '#3f58a8', glow: '#9b8cff' },
    { bg1: '#262038', bg2: '#3f3358', accent: '#c8b4ff', halo: '#e6d9ff', hair: '#191527', robe: '#342c55', robe2: '#5a4a8f', glow: '#b49cff' },
    { bg1: '#1b2c2a', bg2: '#33442e', accent: '#d3e98e', halo: '#f1e7a8', hair: '#141f1a', robe: '#2a3f38', robe2: '#4a6a52', glow: '#b8e07a' },
    { bg1: '#301f1c', bg2: '#57322a', accent: '#ffb27d', halo: '#ffd4a8', hair: '#201411', robe: '#4d2e29', robe2: '#83503f', glow: '#ff9a62' },
    { bg1: '#101d2e', bg2: '#1b3148', accent: '#8fd8ff', halo: '#c4ecff', hair: '#0d1724', robe: '#1b334d', robe2: '#31618a', glow: '#6fc9ff' }
  ];
  const SKINS = [
    { base: '#f8e6d6', shade: '#e6c9b4' },
    { base: '#f3dcc8', shade: '#dfc0a8' },
    { base: '#fbeadf', shade: '#ebcfbf' },
    { base: '#ecd2bd', shade: '#d3b199' },
    { base: '#f6dfd2', shade: '#e0c0b0' }
  ];
  const CATEGORY_MOTIF = {
    '古风神明': 'god', '玄幻异兽': 'beast', '故事NPC': 'npc',
    '学习导师': 'mentor', '知心好友': 'friend', '科幻未来': 'scifi', '原创角色': 'god'
  };
  let avatarSeq = 0;

  function resolveAvatar(agent) {
    const a = (agent && agent.avatar) || {};
    const seed = (a.seed != null && isFinite(a.seed)) ? a.seed : hashStr((agent && (agent.id || agent.name)) || 'shenling');
    const rnd = seededRandom(seed);
    let paletteIdx = a.palette != null ? Number(a.palette) : Math.floor(rnd() * PALETTES.length);
    if (!isFinite(paletteIdx)) paletteIdx = Math.floor(rnd() * PALETTES.length);
    const palette = PALETTES[((Math.floor(paletteIdx) % PALETTES.length) + PALETTES.length) % PALETTES.length];
    const motif = a.motif || CATEGORY_MOTIF[agent && agent.category] || 'god';
    let hair = a.hair != null ? Number(a.hair) : Math.floor(rnd() * 4);
    if (!isFinite(hair)) hair = Math.floor(rnd() * 4);
    let skinIdx = a.skin != null ? Number(a.skin) : Math.floor(rnd() * SKINS.length);
    if (!isFinite(skinIdx)) skinIdx = Math.floor(rnd() * SKINS.length);
    const skin = SKINS[((Math.floor(skinIdx) % SKINS.length) + SKINS.length) % SKINS.length];
    const starRnd = seededRandom(seed + 7);
    const stars = [];
    for (let i = 0; i < 7; i++) stars.push([8 + starRnd() * 104, 8 + starRnd() * 104, 0.5 + starRnd() * 0.9, 0.25 + starRnd() * 0.55]);
    const char = a.char || Array.from(String((agent && agent.name) || '玥'))[0] || '玥';
    return { seed, palette, motif, hair, skin, stars, char };
  }

  function hairSvg(hair, motif, c) {
    // 发色略深于背景，带主色高光
    const hc = c.hair || c.palette.hair;
    const hl = c.palette.robe2;
    if (motif === 'npc') {
      // 兜帽
      return `<path d="M35 62 C33 34 45 24 60 24 C75 24 87 34 85 62 C82 50 76 43 60 43 C44 43 38 50 35 62 Z" fill="${hc}"/>
        <path d="M38 58 C40 36 49 27 60 27 C71 27 80 36 82 58" fill="none" stroke="${hl}" stroke-width="1.4" opacity=".55"/>`;
    }
    if (hair === 0) {
      // 长发垂肩
      return `<path d="M40 56 C38 34 48 27 60 27 C72 27 82 34 80 56 L86 92 C80 98 74 92 72 80 L70 52 C66 44 54 44 50 52 L48 80 C46 92 40 98 34 92 Z" fill="${hc}"/>
        <path d="M45 40 C50 32 70 32 75 40" fill="none" stroke="${hl}" stroke-width="2" opacity=".55" stroke-linecap="round"/>`;
    }
    if (hair === 1) {
      // 发髻
      return `<circle cx="60" cy="22" r="9" fill="${hc}"/><circle cx="60" cy="22" r="4.5" fill="none" stroke="${hl}" stroke-width="1.2" opacity=".7"/>
        <path d="M40 56 C38 34 48 28 60 28 C72 28 82 34 80 56 C78 46 70 42 60 42 C50 42 42 46 40 56 Z" fill="${hc}"/>
        <path d="M42 50 C36 62 38 72 34 80 M78 50 C84 62 82 72 86 80" stroke="${hc}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    if (hair === 2) {
      // 短发
      return `<path d="M39 58 C36 34 47 26 60 26 C73 26 84 34 81 58 C79 48 75 44 70 45 C64 40 52 40 46 47 C43 50 41 54 39 58 Z" fill="${hc}"/>
        <path d="M48 37 C55 32 68 33 73 39" fill="none" stroke="${hl}" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>`;
    }
    // 蓬松长发
    return `<path d="M38 60 C34 34 46 25 60 25 C74 25 86 34 82 60 C86 72 84 84 78 90 C76 78 74 70 72 62 C70 48 64 44 60 44 C56 44 50 48 48 62 C46 70 44 78 42 90 C36 84 34 72 38 60 Z" fill="${hc}"/>
      <path d="M46 38 C52 31 68 31 74 38" fill="none" stroke="${hl}" stroke-width="1.8" opacity=".55" stroke-linecap="round"/>`;
  }

  function motifSvg(motif, c) {
    const p = c.palette;
    if (motif === 'god') {
      return `<path d="M48 30 L52 20 L56 27 L60 16 L64 27 L68 20 L72 30 Z" fill="${p.halo}" opacity=".92"/>
        <circle cx="60" cy="12" r="1.8" fill="${p.accent}"/>
        <path d="M60 39 l2.2 3.2 -2.2 3.2 -2.2 -3.2 Z" fill="${p.halo}" opacity=".95"/>
        <circle cx="27" cy="34" r="2.2" fill="${p.accent}" opacity=".8"/>
        <circle cx="93" cy="42" r="1.6" fill="${p.halo}" opacity=".8"/>`;
    }
    if (motif === 'beast') {
      return `<path d="M44 34 C36 26 34 16 38 10 C44 18 48 24 48 30 Z" fill="${p.robe2}"/>
        <path d="M76 34 C84 26 86 16 82 10 C76 18 72 24 72 30 Z" fill="${p.robe2}"/>
        <path d="M44 34 C37 27 35 18 38 13" fill="none" stroke="${p.halo}" stroke-width="1.2" opacity=".8"/>
        <path d="M76 34 C83 27 85 18 82 13" fill="none" stroke="${p.halo}" stroke-width="1.2" opacity=".8"/>
        <path d="M60 38 l2 3 -2 3 -2 -3 Z" fill="${p.halo}" opacity=".9"/>`;
    }
    if (motif === 'mentor') {
      return `<circle cx="50" cy="58" r="7.5" fill="none" stroke="${p.halo}" stroke-width="1.5" opacity=".95"/>
        <circle cx="70" cy="58" r="7.5" fill="none" stroke="${p.halo}" stroke-width="1.5" opacity=".95"/>
        <path d="M57.5 58 Q60 55.5 62.5 58" fill="none" stroke="${p.halo}" stroke-width="1.5"/>
        <path d="M88 94 h16 M88 98 h11" stroke="${p.accent}" stroke-width="1.4" opacity=".65" stroke-linecap="round"/>`;
    }
    if (motif === 'friend') {
      return `<path d="M89 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" fill="${p.halo}" opacity=".9"/>
        <circle cx="26" cy="30" r="1.8" fill="${p.accent}" opacity=".8"/>
        <circle cx="94" cy="70" r="1.4" fill="${p.accent}" opacity=".7"/>`;
    }
    if (motif === 'scifi') {
      return `<path d="M42 48 H78" stroke="${p.accent}" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>
        <path d="M42 48 H78" stroke="#0b1220" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
        <path d="M84 22 C92 28 95 38 94 48" fill="none" stroke="${p.halo}" stroke-width="1.4" opacity=".8"/>
        <circle cx="94" cy="49" r="2" fill="${p.halo}"/>
        <circle cx="24" cy="72" r="1.5" fill="${p.accent}" opacity=".8"/>`;
    }
    // npc：披风扣 / 微光
    return `<circle cx="60" cy="88" r="3.4" fill="${p.halo}" opacity=".9"/>
      <circle cx="26" cy="40" r="1.5" fill="${p.accent}" opacity=".7"/>
      <circle cx="94" cy="34" r="1.2" fill="${p.halo}" opacity=".7"/>`;
  }

  function avatarSvg(agent) {
    const c = resolveAvatar(agent);
    const p = c.palette; const id = 'av' + (++avatarSeq);
    let eyes;
    if (c.motif === 'scifi') {
      eyes = `<path d="M52 56 q3 -2.2 6 0 M67 56 q3 -2.2 6 0" fill="none" stroke="${p.accent}" stroke-width="2" stroke-linecap="round"/>
        <rect x="49" y="53.2" width="27" height="6.6" rx="3.3" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".5"/>`;
    } else if (c.motif === 'mentor' || c.motif === 'friend') {
      eyes = `<path d="M51.5 56 q3.5 -3.4 7 0 M66 56 q3.5 -3.4 7 0" fill="none" stroke="#1c2233" stroke-width="2" stroke-linecap="round"/>`;
    } else {
      eyes = `<ellipse cx="54.5" cy="56" rx="2.1" ry="2.6" fill="#161b2c"/><ellipse cx="70.5" cy="56" rx="2.1" ry="2.6" fill="#161b2c"/>
        <circle cx="55.2" cy="55" r=".7" fill="#fff" opacity=".85"/><circle cx="71.2" cy="55" r=".7" fill="#fff" opacity=".85"/>`;
    }
    let extras = '';
    if (c.motif === 'friend') {
      extras = `<ellipse cx="46" cy="62" rx="3.6" ry="2" fill="${p.accent}" opacity=".25"/><ellipse cx="79" cy="62" rx="3.6" ry="2" fill="${p.accent}" opacity=".25"/>`;
    }
    if (c.motif === 'npc') {
      extras += `<path d="M29 120 C31 98 42 86 60 86 C78 86 89 98 91 120 Z" fill="${p.hair}" opacity=".55"/>`;
    }
    if (c.motif === 'beast') {
      extras += `<path d="M45 74 q4 3 8 0 M71 74 q4 3 8 0" stroke="${p.accent}" stroke-width="1" fill="none" opacity=".7"/>`;
    }
    const stars = c.stars.map(s => `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="${s[2].toFixed(2)}" fill="#fff" opacity="${s[3].toFixed(2)}"/>`).join('');
    const halo = c.motif === 'npc' ? '' :
      `<circle cx="60" cy="50" r="42" fill="none" stroke="${p.accent}" stroke-width=".7" stroke-dasharray="1.6 6" opacity=".55"/>
       <circle cx="60" cy="50" r="47" fill="none" stroke="${p.halo}" stroke-width=".5" opacity=".22"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${esc((agent && agent.name) || '角色')}的头像">
  <defs>
    <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>
    <radialGradient id="${id}gl" cx="50%" cy="36%" r="62%"><stop offset="0" stop-color="${p.glow}" stop-opacity=".42"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.robe2}"/><stop offset="1" stop-color="${p.robe}"/></linearGradient>
    <clipPath id="${id}cp"><circle cx="60" cy="60" r="60"/></clipPath>
  </defs>
  <g clip-path="url(#${id}cp)">
    <rect width="120" height="120" fill="url(#${id}bg)"/>
    <circle cx="60" cy="44" r="52" fill="url(#${id}gl)"/>
    ${stars}
    ${halo}
    ${motifSvg(c.motif, c)}
    <path d="M12 120 C16 97 35 88 60 88 C85 88 104 97 108 120 Z" fill="url(#${id}rb)"/>
    <path d="M46 89 L60 105 L74 89 L68 87 L60 96 L52 87 Z" fill="${p.bg1}" opacity=".85"/>
    <path d="M46 89 L60 105 L74 89" fill="none" stroke="${p.halo}" stroke-width="1" opacity=".55"/>
    <rect x="52" y="78" width="16" height="16" rx="7" fill="${c.skin.shade}"/>
    <ellipse cx="39.5" cy="58" rx="3" ry="4.6" fill="${c.skin.shade}"/>
    <ellipse cx="80.5" cy="58" rx="3" ry="4.6" fill="${c.skin.shade}"/>
    <ellipse cx="60" cy="56" rx="19.5" ry="22.5" fill="${c.skin.base}"/>
    ${hairSvg(c.hair, c.motif, c)}
    ${eyes}
    <path d="M57 66 q3 1.8 6 0" fill="none" stroke="#b4766b" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
    <circle cx="46.5" cy="62" r="2.6" fill="${p.glow}" opacity=".22"/><circle cx="73.5" cy="62" r="2.6" fill="${p.glow}" opacity=".22"/>
    ${extras}
    <rect x="90" y="91" width="21" height="21" rx="6" fill="rgba(7,11,20,.62)" stroke="${p.accent}" stroke-width=".8"/>
    <text x="100.5" y="105.5" text-anchor="middle" font-size="12.5" font-family="Songti SC, Noto Serif SC, serif" fill="${p.accent}">${esc(c.char)}</text>
  </g>
  <circle cx="60" cy="60" r="59" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.4"/>
</svg>`;
  }

  const avatarCache = {};
  function avatarUri(agent) {
    const key = JSON.stringify([agent && agent.id, agent && agent.name, agent && agent.avatar]);
    if (!avatarCache[key]) avatarCache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(agent));
    return avatarCache[key];
  }
  function avatarAuto(name, extra) {
    const seed = hashStr((name || '') + '|' + Math.random().toString(36).slice(2, 6));
    const rnd = seededRandom(seed);
    const motifs = ['god', 'beast', 'npc', 'mentor', 'friend', 'scifi'];
    return Object.assign({
      seed,
      palette: Math.floor(rnd() * PALETTES.length),
      motif: motifs[Math.floor(rnd() * motifs.length)],
      hair: Math.floor(rnd() * 4),
      skin: Math.floor(rnd() * SKINS.length),
      char: Array.from(String(name || '玥'))[0] || '玥'
    }, extra || {});
  }
  function avatarHtml(agent, size, cls) {
    const s = size || 48;
    return `<img class="avatar ${cls || ''}" src="${avatarUri(agent)}" width="${s}" height="${s}" alt="${esc((agent && agent.name) || '头像')}" loading="lazy">`;
  }

  SY.avatar = {
    PALETTES, SKINS, MOTIFS: [
      { id: 'god', label: '神明' }, { id: 'beast', label: '异兽' }, { id: 'npc', label: '故事 NPC' },
      { id: 'mentor', label: '导师' }, { id: 'friend', label: '好友' }, { id: 'scifi', label: '未来' }
    ],
    svg: avatarSvg, uri: avatarUri, html: avatarHtml, auto: avatarAuto, resolve: resolveAvatar
  };

  /* ---------------------------------------------------------
     store（localStorage 持久化）
     --------------------------------------------------------- */
  const mem = {};
  function read(key, fallback) {
    if (key in mem) return mem[key];
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw == null) return fallback;
      const val = JSON.parse(raw);
      mem[key] = val;
      return val;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    mem[key] = val;
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) { /* 隐私模式等场景忽略 */ }
    return val;
  }
  function get(key, fallback) {
    const v = read(key, undefined);
    return v === undefined ? fallback : v;
  }
  function set(key, val) { return write(key, val); }
  function remove(key) {
    delete mem[key];
    try { localStorage.removeItem(PREFIX + key); } catch (e) {}
  }

  function seedAgents() { return (SY.data && SY.data.agents) || []; }
  function customAgents() { const v = get('custom_agents', []); return Array.isArray(v) ? v.filter(a => a && typeof a === 'object' && a.id) : []; }
  function allAgents() {
    // 自建（含已发布与未发布）排在前面，便于管理
    return customAgents().concat(seedAgents());
  }
  function getAgent(id) {
    return allAgents().find(a => a.id === id) || null;
  }
  function saveAgent(agent) {
    const list = customAgents().slice();
    const i = list.findIndex(a => a.id === agent.id);
    const copy = Object.assign({}, agent, { custom: true, updatedAt: Date.now() });
    if (i >= 0) list[i] = copy; else list.unshift(copy);
    write('custom_agents', list);
    SY.emit('agents:change', { agent: copy });
    return copy;
  }
  function deleteAgent(id) {
    write('custom_agents', customAgents().filter(a => a.id !== id));
    SY.emit('agents:change', { id, deleted: true });
  }
  function favorites() { const v = get('favorites', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; }
  function isFavorite(id) { return favorites().indexOf(id) >= 0; }
  function toggleFavorite(id) {
    const list = favorites().slice();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.unshift(id);
    write('favorites', list);
    SY.emit('favorites:change', { id, active: i < 0 });
    return i < 0;
  }
  function likeCount(agent) {
    if (!agent) return 0;
    const base = Number(agent.likes) || 0;
    return base + (isFavorite(agent.id) && agent.custom ? 1 : 0);
  }

  function conversations() { const v = get('conversations', {}); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function getConversation(agentId) { return conversations()[agentId] || null; }
  function saveConversation(agentId, conv) {
    const all = Object.assign({}, conversations());
    // 消息漫游：仅在 60 天漫游期内保留对话消息（全部过期时保留最后一条，避免会话变空）
    let messages = Array.isArray(conv.messages) ? conv.messages : [];
    try {
      const days = (window.SY && SY.membership && typeof SY.membership.roamingDays === 'function') ? SY.membership.roamingDays() : (Number(settings().roamingDays) || 60);
      const cutoff = Date.now() - days * 86400000;
      const kept = messages.filter(m => !(m && Number(m.ts) && Number(m.ts) < cutoff && (m.role === 'user' || m.role === 'assistant' || m.role === 'moment')));
      if (kept.length && kept.length !== messages.length) messages = kept;
    } catch (e) {}
    all[agentId] = Object.assign({}, conv, { agentId, messages: messages, updatedAt: Date.now() });
    write('conversations', all);
    SY.emit('conversations:change', { agentId });
    return all[agentId];
  }
  function deleteConversation(agentId) {
    const all = Object.assign({}, conversations());
    delete all[agentId];
    write('conversations', all);
    SY.emit('conversations:change', { agentId, deleted: true });
  }

  function memoriesMap() { const v = get('memories', {}); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function memories(agentId) { const list = memoriesMap()[agentId]; return Array.isArray(list) ? list.filter(m => m && typeof m === 'object') : []; }
  function addMemory(agentId, text, source) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const all = Object.assign({}, memoriesMap());
    const list = (Array.isArray(all[agentId]) ? all[agentId] : []).slice();
    if (list.some(m => m.text === clean)) return null;
    const item = { id: uid('m'), text: clean, source: source || '对话', ts: Date.now() };
    list.unshift(item);
    const maxMem = (window.SY && SY.membership && SY.membership.limits) ? SY.membership.limits().memories : Infinity;
    // 上下文 / 记忆限制已彻底解除：maxMem 为 Infinity 时不截断，全部保留
    all[agentId] = isFinite(maxMem) ? list.slice(0, maxMem) : list;
    write('memories', all);
    SY.emit('memories:change', { agentId, item });
    return item;
  }
  function removeMemory(agentId, memId) {
    const all = Object.assign({}, memoriesMap());
    all[agentId] = (Array.isArray(all[agentId]) ? all[agentId] : []).filter(m => m.id !== memId);
    write('memories', all);
    SY.emit('memories:change', { agentId });
  }
  function clearMemories(agentId) {
    const all = Object.assign({}, memoriesMap());
    all[agentId] = [];
    write('memories', all);
  }

  function defaultProfile() {
    return {
      name: '云游客', bio: '在万千世界里，寻找一段值得续写的故事。', seed: 20260601, createdAt: Date.now()
    };
  }
  function profile() {
    const stored = get('profile', null);
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) return Object.assign(defaultProfile(), stored);
    // 首次访问即落盘，避免每次读取生成新的 createdAt（双端同步时按 updatedAt 判断新旧）
    const def = defaultProfile();
    write('profile', def);
    return def;
  }
  function saveProfile(patch) {
    const p = Object.assign(profile(), patch, { updatedAt: Date.now() });
    write('profile', p);
    SY.emit('profile:change', p);
    return p;
  }

  function settings() {
    const raw = get('settings', {});
    const stored = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    return Object.assign({
      tts: true, autoMemory: true,
      fullscreenChat: true, proactiveMsg: true, chatMusic: true, triggerMoments: true, personalizedRec: true,
      storyCoCreate: 'all', roamingDays: 60
    }, stored);
  }
  function saveSettings(patch) { const s = Object.assign(settings(), patch); write('settings', s); SY.emit('settings:change', s); return s; }

  SY.store = {
    get, set, remove,
    seedAgents, customAgents, allAgents, getAgent, saveAgent, deleteAgent,
    favorites, isFavorite, toggleFavorite, likeCount,
    conversations, getConversation, saveConversation, deleteConversation,
    memories, addMemory, removeMemory, clearMemories,
    profile, saveProfile, settings, saveSettings,
    resetAll() {
      ['custom_agents', 'favorites', 'conversations', 'memories', 'profile', 'settings', 'posts', 'liked_posts', 'chat_ui'].forEach(remove);
      // 清掉其他模块自建键
      try {
        Object.keys(localStorage).filter(k => k.indexOf(PREFIX) === 0).forEach(k => localStorage.removeItem(k));
      } catch (e) {}
      Object.keys(mem).forEach(k => delete mem[k]);
      SY.emit('store:reset');
      SY.emit('profile:change', profile());
    }
  };

  /* ---------------------------------------------------------
     ui：toast / modal / confirm
     --------------------------------------------------------- */
  function toast(msg, type, ms) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, ms || 2200);
  }

  let modalEsc = null;
  let modalPrevFocus = null;
  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    if (modalEsc) { try { modalEsc(); } catch (e) {} modalEsc = null; }
    const prev = modalPrevFocus;
    modalPrevFocus = null;
    if (prev && document.contains(prev) && typeof prev.focus === 'function') {
      try { prev.focus({ preventScroll: true }); } catch (e) {}
    }
    SY.emit('modal:close');
  }
  function modal(opts) {
    opts = opts || {};
    const root = document.getElementById('modal-root');
    if (!root) return closeModal;
    // 若已有弹窗，先卸载旧监听（不恢复焦点，避免打断新弹窗）
    if (modalEsc) { try { modalEsc(); } catch (e) {} modalEsc = null; }
    const opener = (document.activeElement && document.activeElement !== document.body) ? document.activeElement : null;
    modalPrevFocus = opener;
    const actions = (opts.actions || []).map((a, i) =>
      `<button class="btn ${a.kind === 'primary' ? 'btn-primary' : a.kind === 'gold' ? 'btn-gold' : a.kind === 'danger' ? 'btn-danger' : 'btn-ghost'}" data-act="${i}">${esc(a.label)}</button>`
    ).join('');
    root.innerHTML = `<div class="modal-backdrop" data-backdrop>
      <div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.title || '对话框')}" tabindex="-1">
        ${opts.title ? `<h3>${esc(opts.title)}</h3>` : ''}
        <div class="modal-body">${typeof opts.body === 'string' ? opts.body : ''}</div>
        ${actions ? `<div class="modal-actions">${actions}</div>` : ''}
      </div>
    </div>`;
    if (opts.body && typeof opts.body !== 'string' && opts.body.nodeType) {
      root.querySelector('.modal-body').appendChild(opts.body);
    }
    const modalEl = root.querySelector('.modal');
    const backdrop = root.querySelector('[data-backdrop]');
    backdrop.addEventListener('click', e => { if (e.target === backdrop && opts.dismissable !== false) closeModal(); });
    SY.util.queryAll('[data-act]', root).forEach(btn => {
      btn.addEventListener('click', () => {
        const a = opts.actions[Number(btn.dataset.act)];
        if (!a) return;
        const keep = a.onClick && a.onClick({ close: closeModal, root }) === false;
        if (a.close !== false && !keep) closeModal();
      });
    });
    function focusables() {
      if (!modalEl) return [];
      const sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
      return Array.prototype.slice.call(modalEl.querySelectorAll(sel)).filter(el => !el.hidden && el.getAttribute('aria-hidden') !== 'true' && !el.closest('[hidden]'));
    }
    // 初始焦点：优先表单控件，其次首个可操作元素，再退回对话框容器
    setTimeout(() => {
      if (document.getElementById('modal-root') !== root || !document.body.contains(modalEl)) return;
      const inputs = Array.prototype.slice.call(modalEl.querySelectorAll('input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled])')).filter(el => !el.hidden && !el.closest('[hidden]'));
      const target = inputs[0] || focusables()[0] || modalEl;
      try { target.focus({ preventScroll: true }); } catch (e) {}
    }, 0);
    function onKey(e) {
      if (e.key === 'Escape' && opts.dismissable !== false) { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab' && modalEl) {
        const items = focusables();
        if (!items.length) { e.preventDefault(); try { modalEl.focus(); } catch (err) {} return; }
        const first = items[0], last = items[items.length - 1];
        const active = document.activeElement;
        if (!modalEl.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
        if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey);
    modalEsc = () => { document.removeEventListener('keydown', onKey); };
    return closeModal;
  }
  function confirm(opts) {
    opts = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise(resolve => {
      let done = false;
      const offClose = SY.on('modal:close', () => { offClose(); finish(false); });
      const finish = v => {
        if (done) return;
        done = true;
        try { offClose(); } catch (e) {}
        resolve(v);
      };
      modal({
        title: opts.title || '请确认',
        body: `<p>${esc(opts.message || '')}</p>`,
        actions: [
          { label: opts.cancelText || '取消', kind: 'ghost', onClick: () => finish(false) },
          { label: opts.okText || '确定', kind: opts.danger ? 'danger' : 'primary', onClick: () => finish(true) }
        ]
      });
    });
  }

  SY.ui = { toast, modal, confirm, closeModal };

  /* ---------------------------------------------------------
     voice：浏览器 TTS 封装（可供聊天、详情页、工坊试听共用）
     --------------------------------------------------------- */
  const voice = {
    // 安卓 APK 内通过 JS Bridge 调用系统 TTS（window.AndroidBridge）；普通浏览器回退到 speechSynthesis
    _bridge() {
      return (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.speak === 'function') ? window.AndroidBridge : null;
    },
    supported() {
      if (this._bridge()) return true;
      return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    },
    _voices: null,
    voices() {
      if (this._bridge()) return [];
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
      const list = window.speechSynthesis.getVoices() || [];
      return list.filter(v => /zh|cmn|yue/i.test(v.lang || ''));
    },
    stop() {
      const br = this._bridge();
      if (br) { try { if (typeof br.stopSpeak === 'function') br.stopSpeak(); } catch (e) {} }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    },
    speak(text, cfg, handlers) {
      const clean = String(text || '').replace(/\*[^*\n]+\*/g, '').replace(/[*#>`]/g, '').trim();
      const br = this._bridge();
      if (br) {
        window.__syTTS = function (status) {
          if (!handlers) return;
          if (status === 'end' && handlers.onend) handlers.onend();
          else if (status === 'error' && handlers.onerror) handlers.onerror('error');
        };
        if (!clean) { window.__syTTS('end'); return null; }
        try {
          if (typeof br.stopSpeak === 'function') br.stopSpeak();
          br.speak(clean, clamp(Number(cfg && cfg.pitch) || 1, 0.5, 2), clamp(Number(cfg && cfg.rate) || 1, 0.5, 2));
          if (handlers && handlers.onstart) handlers.onstart();
          return { android: true };
        } catch (e) {
          if (handlers && handlers.onerror) handlers.onerror('error');
          return null;
        }
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        if (handlers && handlers.onerror) handlers.onerror('unsupported');
        return null;
      }
      try { window.speechSynthesis.cancel(); } catch (e) {}
      if (!clean) { if (handlers && handlers.onend) handlers.onend(); return null; }
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'zh-CN';
      const vs = this.voices();
      if (vs.length) {
        const zhCN = vs.filter(v => /zh[-_]CN|cmn/i.test(v.lang || ''))[0] || vs[0];
        u.voice = zhCN;
      }
      u.pitch = clamp(Number(cfg && cfg.pitch) || 1, 0.5, 2);
      u.rate = clamp(Number(cfg && cfg.rate) || 1, 0.5, 2);
      u.volume = 1;
      if (handlers && handlers.onstart) u.onstart = handlers.onstart;
      u.onend = () => { if (handlers && handlers.onend) handlers.onend(); };
      u.onerror = () => { if (handlers && handlers.onerror) handlers.onerror('error'); };
      window.speechSynthesis.speak(u);
      return u;
    }
  };
  SY.voice = voice;

  /* ---------------------------------------------------------
     router（hash 路由）
     --------------------------------------------------------- */
  const routes = {};      // viewName -> { render, title, immersive, nav }
  const routeAlias = { agent: 'detail', chat: 'chat' };
  let currentCleanup = null;
  let currentCtx = null;
  let immersiveCtx = false;
  let started = false;

  function parseHash() {
    let raw = (location.hash || '').replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    let qs = '';
    if (qi >= 0) { qs = raw.slice(qi + 1); raw = raw.slice(0, qi); }
    const segs = raw.split('/').filter(Boolean).map(s => decodeURIComponent(s));
    const query = {};
    (qs ? qs.split('&') : []).forEach(kv => {
      if (!kv) return;
      const i = kv.indexOf('=');
      const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      const v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      query[k] = v;
    });
    return { page: segs[0] || 'home', params: segs.slice(1), query, path: raw };
  }

  function setImmersive(on) {
    immersiveCtx = !!on;
    document.body.classList.toggle('immersive', !!on);
  }

  function updateNav(viewName, opts) {
    const navKey = (opts && opts.nav) || (routes[viewName] && routes[viewName].nav) || viewName;
    SY.util.queryAll('[data-nav]').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-nav') === navKey);
    });
  }

  function renderRoute() {
    const parsed = parseHash();
    const viewName = routeAlias[parsed.page] || parsed.page;
    const entry = routes[viewName];
    const root = document.getElementById('view');
    if (!root) return;
    if (typeof currentCleanup === 'function') {
      try { currentCleanup(); } catch (e) { console.error('[SY] cleanup error', e); }
    }
    currentCleanup = null;
    SY.voice && SY.voice.stop && SY.voice.stop();
    closeModal();

    if (!entry) {
      // 未知路由回首页
      if (parsed.page !== 'home') { location.replace('#/home'); return; }
      root.innerHTML = '<div class="boot-loading">页面走丢了…</div>';
      return;
    }
    const ctx = { name: viewName, page: parsed.page, params: parsed.params, query: parsed.query };
    currentCtx = ctx;
    const imm = typeof entry.immersive === 'function' ? entry.immersive(ctx) : !!entry.immersive;
    setImmersive(imm);
    updateNav(viewName, entry);
    document.title = (typeof entry.title === 'function' ? entry.title(ctx) : entry.title || 'Shenling Yue') + ' · Shenling Yue';
    root.innerHTML = '';
    try {
      const res = entry.render(root, ctx);
      if (typeof res === 'function') currentCleanup = res;
      else if (res && typeof res.then === 'function') res.then(fn => { if (typeof fn === 'function') currentCleanup = fn; });
    } catch (e) {
      console.error('[SY] render error', viewName, e);
      root.innerHTML = `<div class="page"><div class="empty"><div class="e-icon">✦</div><h3>页面加载出了点小问题</h3><p>${esc(e && e.message || '未知错误')}</p><div class="mt-2"><a class="btn btn-primary" href="#/home">回到首页</a></div></div></div>`;
    }
    SY.emit('route:change', ctx);
    window.scrollTo(0, 0);
  }

  function navigate(path, opts) {
    const clean = String(path || '').replace(/^#\/?/, '');
    const target = '#/' + clean;
    if (location.hash === target) { renderRoute(); return; }
    if (opts && opts.replace) location.replace(target); else location.hash = target;
  }

  SY.router = {
    register(name, renderFn, opts) {
      routes[name] = Object.assign({ render: renderFn }, opts || {});
      return SY;
    },
    navigate,
    refresh: renderRoute,
    current() { return currentCtx; },
    parse: parseHash,
    setImmersive,
    start() {
      if (started) return; started = true;
      window.addEventListener('hashchange', renderRoute);
      if (!location.hash) location.replace('#/home');
      renderRoute();
    },
    routes
  };

  /* 当前用户头像对象（侧栏、我的页共用） */
  SY.userAvatar = function (p) {
    p = p || SY.store.profile();
    const name = p.name || '我';
    return { id: 'me', name: name, avatar: { seed: p.seed != null ? p.seed : 20260601, motif: 'god', char: Array.from(name)[0] || '玥' } };
  };

  SY.version = '1.3.1';
})();
