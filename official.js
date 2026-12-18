/* =========================================================
   神灵玥 Shenling Yue · 官方网站交互
   - 星空画布 / 滚动出现 / 数字动画 / 移动导航
   - 角色图鉴（来自 agents.js，由 js/data.js 生成）
   - 下载专区：APK 二维码（qrcode-generator）、复制链接 / SHA-256、下载提示
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const APK_URL = 'download/shenling-yue-v1.0.0.apk';
  const APK_NAME = 'shenling-yue-v1.0.0.apk';
  const APK_SHA = 'ed369aabb1c7d99a1cbbff38728e7e43ffc4b47956c3efb0a42971937cfb96c0';

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#lp-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------------- 星空画布 ---------------- */
  (function stars() {
    const cv = $('#stars');
    if (!cv || reduce) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let w = 0, h = 0, dpr = 1, list = [], raf = null;
    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(150, Math.floor(w * h / 9000));
      list = [];
      for (let i = 0; i < n; i++) {
        list.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 1.3 + 0.3,
          a: Math.random() * 0.55 + 0.2,
          vx: (Math.random() - 0.5) * 0.06, vy: (Math.random() - 0.5) * 0.06,
          tw: Math.random() * Math.PI * 2, ts: Math.random() * 0.015 + 0.004
        });
      }
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        s.x += s.vx; s.y += s.vy; s.tw += s.ts;
        if (s.x < -4) s.x = w + 4; if (s.x > w + 4) s.x = -4;
        if (s.y < -4) s.y = h + 4; if (s.y > h + 4) s.y = -4;
        const alpha = s.a * (0.65 + 0.35 * Math.sin(s.tw));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(210, 232, 255, ' + alpha.toFixed(3) + ')';
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    }
    function start() { build(); if (!raf) tick(); }
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(start, 180); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
      else if (!raf) tick();
    });
    start();
  })();

  /* ---------------- 导航 ---------------- */
  (function nav() {
    const navEl = $('#nav');
    const toggle = $('#nav-toggle');
    const links = $('#nav-links');
    function onScroll() { navEl.classList.toggle('scrolled', window.scrollY > 24); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    function setOpen(v) {
      links.classList.toggle('open', v);
      toggle.setAttribute('aria-expanded', v ? 'true' : 'false');
      toggle.setAttribute('aria-label', v ? '关闭导航菜单' : '打开导航菜单');
    }
    if (toggle) toggle.addEventListener('click', () => setOpen(!links.classList.contains('open')));
    links.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setOpen(false); toggle.focus(); } });
    document.addEventListener('click', e => { if (links.classList.contains('open') && !e.target.closest('#nav')) setOpen(false); });
  })();

  /* ---------------- 滚动出现 ---------------- */
  const io = ('IntersectionObserver' in window)
    ? new IntersectionObserver((entries) => {
        entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
    : null;
  function watchReveal(root) {
    $$('.reveal', root || document).forEach(el => {
      if (el.classList.contains('in')) return;
      if (io) io.observe(el); else el.classList.add('in');
    });
  }

  /* ---------------- 数字动画 ---------------- */
  function animateCount(el) {
    if (reduce) return;
    const target = Number(el.getAttribute('data-count')) || 0;
    const suffix = el.getAttribute('data-suffix') || '';
    const dur = 900, t0 = performance.now();
    function step(t) {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + (p >= 1 ? suffix : '');
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduce) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach(en => { if (en.isIntersecting) { animateCount(en.target); cio.unobserve(en.target); } });
    }, { threshold: 0.5 });
    $$('[data-count]').forEach(el => cio.observe(el));
  }

  /* ---------------- 角色图鉴 ---------------- */
  (function roster() {
    const agents = window.SY_OFFICIAL_AGENTS || [];
    const grid = $('#roster-grid');
    const bar = $('#roster-filter');
    if (!grid || !bar) return;
    const cats = ['全部'];
    agents.forEach(a => { if (cats.indexOf(a.cat) < 0) cats.push(a.cat); });
    let current = '全部';

    function fmt(n) {
      n = Number(n) || 0;
      if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
      return String(n);
    }
    function esc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function card(a) {
      const tags = (a.tags || []).map(t => `<span>${esc(t)}</span>`).join('');
      return `<article class="rcard reveal" data-cat="${esc(a.cat)}">
        <div class="rcard-top">
          <img class="rcard-av" src="avatars/${esc(a.id)}.svg" alt="" width="68" height="68" loading="lazy">
          <div>
            <div class="rcard-name"><span>${esc(a.name)}</span>${a.official ? '<span class="off">官方</span>' : ''}</div>
            <div class="rcard-title">${esc(a.title)}</div>
          </div>
        </div>
        <p class="rcard-desc">${esc(a.desc)}</p>
        <div class="rcard-tags"><span class="rcard-cat">${esc(a.cat)}</span>${tags}</div>
        <p class="rcard-quote">“${esc(a.quote)}”</p>
        <div class="rcard-foot">
          <span class="rcard-stats">♥ ${fmt(a.likes)} · ${fmt(a.chats)} 对话</span>
          <span class="rcard-links"><a class="rlink" href="app.html#/agent/a-${encodeURIComponent(a.id)}">档案</a><a class="rlink pri" href="app.html#/chat/a-${encodeURIComponent(a.id)}">对话</a></span>
        </div>
      </article>`;
    }
    function paint() {
      const list = current === '全部' ? agents : agents.filter(a => a.cat === current);
      grid.innerHTML = list.length ? list.map(card).join('') : '<div class="roster-empty">这个分类下暂时没有角色，去看看全部吧。</div>';
      $$('.fchip', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === current ? 'true' : 'false'));
      watchReveal(grid);
      // 动态卡片直接显示（避免在视口外被隐藏）
      requestAnimationFrame(() => $$('.rcard.reveal', grid).forEach(el => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight + 80) el.classList.add('in'); }));
    }
    bar.innerHTML = cats.map(c => `<button type="button" class="fchip" data-cat="${esc(c)}" aria-pressed="${c === '全部' ? 'true' : 'false'}">${esc(c)}<span style="opacity:.6;font-size:11px;margin-left:4px">${c === '全部' ? agents.length : agents.filter(a => a.cat === c).length}</span></button>`).join('');
    bar.addEventListener('click', e => {
      const b = e.target.closest('.fchip');
      if (!b) return;
      current = b.dataset.cat || '全部';
      paint();
    });
    paint();
  })();

  /* ---------------- 下载专区 ---------------- */
  (function download() {
    const absUrl = (rel) => { try { return new URL(rel, location.href.split('#')[0]).href; } catch (e) { return rel; } };
    const apkAbs = absUrl(APK_URL);

    // 二维码（本地内置 qrcode-generator，无外部请求）
    function qrSvg(text) {
      try {
        if (typeof qrcode !== 'function') return '';
        const qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        const n = qr.getModuleCount(), quiet = 2, total = n + quiet * 2;
        let path = '';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" aria-hidden="true"><rect width="' + total + '" height="' + total + '" fill="#ffffff"/><path d="' + path + '" fill="#05070f"/></svg>';
      } catch (e) { return ''; }
    }
    const qrBox = $('#dl-qr');
    const cap = $('#dl-qr-cap');
    if (qrBox) {
      const svg = qrSvg(apkAbs);
      if (svg) {
        qrBox.innerHTML = svg;
        if (cap) cap.innerHTML = '扫码下载：<b>' + absUrl(APK_URL).replace(/^https?:\/\//, '').replace(/</g, '&lt;') + '</b><br>在手机浏览器中确认下载并安装';
      } else {
        qrBox.className = 'qr-box empty';
        qrBox.textContent = '二维码组件不可用，请直接点击下载按钮或复制链接';
        if (cap) cap.textContent = apkAbs;
      }
    }

    // 复制
    function copy(text, okMsg) {
      function fallback() {
        try {
          const ta = document.createElement('textarea');
          ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          const ok = document.execCommand('copy');
          ta.remove();
          toast(ok ? okMsg : '复制失败，请手动选择文本复制');
        } catch (e) { toast('复制失败，请手动选择文本复制'); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => toast(okMsg), fallback);
      } else fallback();
    }
    const copyUrl = $('#copy-dl-url');
    if (copyUrl) copyUrl.addEventListener('click', () => copy(apkAbs, 'APK 下载链接已复制'));
    const copySha = $('#copy-sha');
    if (copySha) copySha.addEventListener('click', () => copy(APK_SHA, 'APK SHA-256 已复制'));

    // 点击下载按钮后给一个轻量提示（不阻止浏览器默认下载）
    $$('a[download]').forEach(a => {
      a.addEventListener('click', () => {
        const name = a.getAttribute('download') || '文件';
        setTimeout(() => toast('已开始下载 ' + name + ' …'), 80);
      });
    });
  })();

  /* ---------------- 启动 ---------------- */
  watchReveal(document);
  // 首屏立即可见
  $$('.hero .reveal').forEach(el => el.classList.add('in'));
})();
