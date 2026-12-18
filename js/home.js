/* =========================================================
   首页 · 邂逅（流水）
   路由 #/home —— Hero + 今日邂逅 + 特性条 + 搜索/分类/排序 + 智能体推荐 + 工坊横幅
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const ICON = {
    spark: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2c.8 5.4 4.6 9.2 10 10-5.4.8-9.2 4.6-10 10-.8-5.4-4.6-9.2-10-10 5.4-.8 9.2-4.6 10-10Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.4 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 4v-15Z"/></svg>',
    voice: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
    scroll: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V3Z"/><path d="M8 8h6M8 12h6M8 16h4"/></svg>',
    branch: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="9" r="2.2"/><path d="M6 7.2v9.6M6 12c0-3 4-3 10-3"/></svg>',
    bond: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m13.5 7.5 3 3"/></svg>'
  };
  const CAT_TAG = { '古风神明': 'gold', '玄幻异兽': '', '故事NPC': 'rose', '学习导师': 'violet', '知心好友': 'plain', '科幻未来': '', '原创角色': 'gold' };

  const state = {
    cat: '全部',
    q: '',
    sort: '推荐',
    featuredId: null,
    listSeq: 0
  };

  function discoverable() {
    const bl = (window.SY && SY.blacklist && SY.blacklist.isBlocked) ? SY.blacklist : null;
    return S.allAgents().filter(a => (!a.custom || a.published !== false) && !(bl && bl.isBlocked(a)));
  }
  function prefCats() {
    if (S.settings().personalizedRec === false) return {};
    const score = {};
    try {
      (S.favorites() || []).forEach(id => { const a = S.getAgent(id); if (a && a.category) score[a.category] = (score[a.category] || 0) + 2; });
      const convs = S.conversations() || {};
      Object.keys(convs).forEach(id => { const a = S.getAgent(id); if (a && a.category) score[a.category] = (score[a.category] || 0) + 1; });
    } catch (e) {}
    return score;
  }
  function catClass(cat) { return CAT_TAG[cat] || ''; }

  function featuredPool() {
    const list = discoverable();
    return list.length ? list : SY.data.agents;
  }

  function pickFeatured(excludeId, byDate) {
    const pool = featuredPool().filter(a => a.id !== excludeId);
    if (!pool.length) return featuredPool()[0] || null;
    if (byDate) {
      const d = new Date();
      const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      return pool[U.hashStr(key) % pool.length];
    }
    // 个性化推荐：有明确偏好时，偏好分类的角色在随机邂逅中出现权重更高
    const prefs = prefCats();
    if (Object.keys(prefs).length) {
      const weighted = pool.concat(pool.filter(a => prefs[a.category]));
      return weighted[Math.floor(Math.random() * weighted.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function featuredHtml(a) {
    if (!a) return '';
    const tags = (a.tags || []).slice(0, 4).map(t => `<span class="tag ${catClass(a.category)}">${U.esc(t)}</span>`).join('');
    return `
      <div class="hm-featured-top">
        <span class="tag gold">✦ 今日邂逅</span>
        <button class="btn btn-ghost btn-sm" id="hm-swap" type="button">换一位 ↻</button>
      </div>
      <div class="hm-featured-body">
        <a class="hm-featured-avatar" href="#/agent/${encodeURIComponent(a.id)}" aria-label="查看 ${U.esc(a.name)} 的档案">
          <img src="${SY.avatar.uri(a)}" width="112" height="112" alt="${U.esc(a.name)}">
        </a>
        <div class="grow">
          <div class="hm-featured-name">${U.esc(a.name)}${a.official ? '<span class="badge">官方</span>' : ''}</div>
          <div class="hm-featured-title">${U.esc(a.title || a.category || '')}</div>
          <div class="hm-featured-tags">${tags}</div>
        </div>
      </div>
      <p class="hm-featured-desc">${U.esc(a.desc || '')}</p>
      <div class="row wrap hm-featured-actions">
        <a class="btn btn-primary" href="#/chat/${encodeURIComponent(a.id)}">${ICON.spark} 与 TA 对话</a>
        <a class="btn btn-ghost" href="#/agent/${encodeURIComponent(a.id)}">查看档案 ${ICON.arrow}</a>
      </div>`;
  }

  function cardHtml(a) {
    const tags = (a.tags || []).slice(0, 3).map(t => `<span class="tag ${catClass(a.category)}">${U.esc(t)}</span>`).join('');
    const creator = a.creator || '匿名创作者';
    return `
      <article class="hm-card card card-hover" data-id="${U.esc(a.id)}">
        <div class="hm-card-head">
          <img class="avatar" src="${SY.avatar.uri(a)}" width="58" height="58" alt="${U.esc(a.name)}">
          <div class="grow">
            <div class="hm-card-name"><span class="ellipsis">${U.esc(a.name)}</span>${a.official ? '<span class="badge">官方</span>' : ''}${a.custom ? '<span class="badge jade">自建</span>' : ''}</div>
            <div class="hm-card-title ellipsis">${U.esc(a.title || '')}</div>
          </div>
          <span class="tag ${catClass(a.category)} hm-card-cat">${U.esc(a.category || '智能体')}</span>
        </div>
        <p class="hm-card-desc clamp-2">${U.esc(a.desc || '')}</p>
        <div class="hm-card-tags">${tags}</div>
        <div class="hm-card-foot">
          <div class="stats">
            <span title="收藏">${ICON.heart} ${U.formatNum(S.likeCount(a))}</span>
            <span title="对话">${ICON.chat} ${U.formatNum(a.chats || 0)}</span>
          </div>
          <div class="row">
            <a class="btn btn-ghost btn-sm" href="#/agent/${encodeURIComponent(a.id)}">档案</a>
            <a class="btn btn-primary btn-sm" href="#/chat/${encodeURIComponent(a.id)}">对话</a>
          </div>
        </div>
        <div class="hm-card-creator">创作者 · ${U.esc(creator)}</div>
      </article>`;
  }

  function filteredAgents() {
    let list = discoverable();
    if (state.cat !== '全部') list = list.filter(a => a.category === state.cat);
    const q = state.q.trim().toLowerCase();
    if (q) {
      list = list.filter(a => {
        const hay = [a.name, a.title, a.desc, a.category, a.creator, (a.tags || []).join(' '), (a.abilities || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    if (state.sort === '最热') list = list.slice().sort((a, b) => (b.likes || 0) - (a.likes || 0));
    else if (state.sort === '最新') list = list.slice().sort((a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0));
    else if (!q) {
      const prefs = prefCats();
      if (Object.keys(prefs).length) list = list.slice().sort((a, b) => (prefs[b.category] || 0) - (prefs[a.category] || 0));
    }
    return list;
  }
  function discoverSubText() {
    if (S.settings().personalizedRec === false) return '已关闭个性化推荐，按默认顺序展示——万千智能体，总有一款契合你的喜好与想象。';
    const prefs = prefCats();
    if (Object.keys(prefs).length) return '已根据你的收藏与对话偏好排序：先看看这些可能合你心意的智能体。';
    return '海量创作者共建的智能体库，总有一款契合你的喜好与想象。';
  }

  function render(root, ctx) {
    if (!state.featuredId) {
      const f = pickFeatured(null, true);
      state.featuredId = f && f.id;
    }
    const app = SY.data.app;
    const cats = ['全部'].concat(SY.data.categories);
    const counts = {};
    discoverable().forEach(a => { counts[a.category] = (counts[a.category] || 0) + 1; });
    counts['全部'] = discoverable().length;

    root.innerHTML = `
      <div class="hm-page">
        <section class="hm-hero">
          <div class="hm-hero-copy">
            <span class="hm-eyebrow"><i></i>AIGC 共创社区 · 万千世界</span>
            <h1>万千神灵，<br><span class="hm-grad">一玥相逢</span></h1>
            <p class="hm-lead">在这里，与万千鲜活的智能体缔结伙伴羁绊——它们可以是<b>古风神明</b>、<b>玄幻异兽</b>、<b>故事 NPC</b>、<b>学习导师</b>或<b>知心好友</b>，也可以是你亲手塑造、只属于你的那一位。在一次次对话里，一同成长，一同续写无限故事。</p>
            <div class="row wrap hm-hero-actions">
              <button class="btn btn-primary btn-lg" id="hm-roll" type="button">${ICON.spark} 随机邂逅一位</button>
              <a class="btn btn-ghost btn-lg" href="#/workshop">${ICON.edit} 塑造我的智能体</a>
            </div>
            <div class="hm-stats">
              <div class="hm-stat"><b>${U.formatNum(SY.data.agents.length + 55986)}+</b><span>鲜活智能体</span></div>
              <div class="hm-stat"><b>${U.formatNum(app.creators)}+</b><span>共创者</span></div>
              <div class="hm-stat"><b>${U.formatNum(app.chatsTotal)}+</b><span>累计对话</span></div>
            </div>
          </div>
          <div class="hm-featured-wrap">
            <div class="hm-orb" aria-hidden="true"></div>
            <article class="hm-featured card" id="hm-featured" aria-live="polite"></article>
          </div>
        </section>

        <section class="hm-features" aria-label="核心体验">
          <a class="hm-feature" href="#/about"><span class="fi">${ICON.voice}</span><span><b>语音畅聊</b><span class="fd">专属声线，开口即入戏</span></span></a>
          <a class="hm-feature" href="#/about"><span class="fi">${ICON.scroll}</span><span><b>长文本剧情</b><span class="fd">细腻人设，长篇不 OOC</span></span></a>
          <a class="hm-feature" href="#/about"><span class="fi">${ICON.branch}</span><span><b>分支故事</b><span class="fd">每个选择，都是新篇章</span></span></a>
          <a class="hm-feature" href="#/about"><span class="fi">${ICON.bond}</span><span><b>记忆羁绊</b><span class="fd">越聊越懂你的习惯与心事</span></span></a>
        </section>

        <section class="hm-discover" id="hm-discover">
          <div class="hm-discover-head">
            <div>
              <h2><span class="dot"></span>邂逅你的智能体</h2>
              <p id="hm-discover-sub">${U.esc(discoverSubText())}</p>
            </div>
            <div class="hm-search" id="hm-search-wrap">
              ${ICON.search}
              <input class="input" id="hm-search" type="search" placeholder="搜索名字、设定、标签或创作者…" autocomplete="off" aria-label="搜索智能体">
              <button class="clear" id="hm-search-clear" type="button" aria-label="清空搜索">✕</button>
            </div>
          </div>
          <div class="hm-filters">
            <div class="hm-cats" id="hm-cats" role="group" aria-label="分类筛选">
              ${cats.map(c => `<button class="chip ${state.cat === c ? 'active' : ''}" type="button" data-cat="${U.esc(c)}">${U.esc(c)}<span class="cnt">${counts[c] || 0}</span></button>`).join('')}
            </div>
            <div class="hm-sort">
              <div class="segmented" id="hm-sort" role="group" aria-label="排序">
                ${['推荐', '最热', '最新'].map(s => `<button type="button" data-sort="${s}" class="${state.sort === s ? 'active' : ''}">${s}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="hm-grid" id="hm-grid"></div>
        </section>

        <section class="hm-promo">
          <div class="hm-promo-copy">
            <div class="eyebrow">智能体创作工坊 · 向所有人开放</div>
            <h3>一段描述，造一个世界</h3>
            <p>只需写下你心中的构想，就能定义 TA 的形象样貌、专属声线、完整人设背景、特殊能力与行为逻辑。你笔下的沐夏呓、万鹿神、邃古神话角色，都可以在这里落地成型。</p>
          </div>
          <div class="hm-promo-actions">
            <a class="btn btn-gold btn-lg" href="#/workshop">${ICON.edit} 开始创作</a>
            <a class="btn btn-ghost btn-lg" href="#/community">逛逛共创社区</a>
          </div>
        </section>
      </div>`;

    const featuredEl = U.query('#hm-featured', root);
    const gridEl = U.query('#hm-grid', root);
    const countEl = U.query('#hm-discover p', root);
    const searchWrap = U.query('#hm-search-wrap', root);
    const searchInput = U.query('#hm-search', root);

    function paintFeatured(agent, animate) {
      if (!agent) return;
      state.featuredId = agent.id;
      featuredEl.innerHTML = featuredHtml(agent);
      if (animate) { featuredEl.classList.remove('flip'); void featuredEl.offsetWidth; featuredEl.classList.add('flip'); }
      const swap = U.query('#hm-swap', featuredEl);
      if (swap) swap.addEventListener('click', () => {
        const next = pickFeatured(state.featuredId, false);
        paintFeatured(next, true);
      });
    }

    function paintList() {
      const subEl = U.query('#hm-discover-sub', root);
      if (subEl) subEl.textContent = discoverSubText();
      if (SY.cache && SY.cache.put) SY.cache.put('home', { cat: state.cat, sort: state.sort, ts: Date.now() });
      const list = filteredAgents();
      gridEl.innerHTML = list.length
        ? list.map(cardHtml).join('')
        : `<div class="empty hm-empty"><div class="e-icon">✦</div><h3>没有找到相符的智能体</h3><p>换个关键词，或清除筛选再看看——万千世界里总有一位在等你。</p><div class="mt-2"><button class="btn btn-ghost btn-sm" id="hm-reset-filter" type="button">清除筛选</button></div></div>`;
      const reset = U.query('#hm-reset-filter', gridEl);
      if (reset) reset.addEventListener('click', () => {
        state.cat = '全部'; state.q = ''; searchInput.value = '';
        searchWrap.classList.remove('has-val');
        U.queryAll('#hm-cats .chip', root).forEach(c => c.classList.toggle('active', c.dataset.cat === '全部'));
        paintList();
      });
    }

    // 初始绘制
    const initAgent = discoverable().find(a => a.id === state.featuredId) || pickFeatured(null, true);
    paintFeatured(initAgent, false);
    paintList();

    // 随机邂逅：滚动到卡片并换一位
    U.query('#hm-roll', root).addEventListener('click', () => {
      const next = pickFeatured(state.featuredId, false);
      paintFeatured(next, true);
      U.query('.hm-featured-wrap', root).scrollIntoView({ behavior: 'smooth', block: 'center' });
      SY.ui.toast('✨ 为你邂逅了「' + next.name + '」');
    });

    // 分类
    U.query('#hm-cats', root).addEventListener('click', e => {
      const chip = e.target.closest('[data-cat]');
      if (!chip) return;
      state.cat = chip.dataset.cat;
      U.queryAll('#hm-cats .chip', root).forEach(c => c.classList.toggle('active', c === chip));
      paintList();
    });

    // 排序
    U.query('#hm-sort', root).addEventListener('click', e => {
      const btn = e.target.closest('[data-sort]');
      if (!btn) return;
      state.sort = btn.dataset.sort;
      U.queryAll('#hm-sort button', root).forEach(b => b.classList.toggle('active', b === btn));
      paintList();
    });

    // 搜索（300ms 防抖）
    const doSearch = U.debounce(() => { paintList(); }, 260);
    searchInput.addEventListener('input', () => {
      state.q = searchInput.value;
      searchWrap.classList.toggle('has-val', !!searchInput.value);
      doSearch();
    });
    searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); paintList(); } });
    U.query('#hm-search-clear', root).addEventListener('click', () => {
      searchInput.value = ''; state.q = ''; searchWrap.classList.remove('has-val'); paintList(); searchInput.focus();
    });

    // 卡片点击（空白处）进详情
    gridEl.addEventListener('click', e => {
      if (e.target.closest('a, button')) return;
      const card = e.target.closest('.hm-card[data-id]');
      if (card) location.hash = '#/agent/' + encodeURIComponent(card.dataset.id);
    });

    // 数据变化时刷新
    const off1 = SY.on('agents:change', () => {
      if (!document.body.contains(gridEl)) return;
      paintList();
      const cur = discoverable().find(a => a.id === state.featuredId) || pickFeatured(null, true);
      paintFeatured(cur, false);
    });
    const off2 = SY.on('favorites:change', () => { if (document.body.contains(gridEl)) paintList(); });
    const off3 = SY.on('settings:change', () => { if (document.body.contains(gridEl)) paintList(); });
    const off4 = SY.on('blacklist:change', () => {
      if (!document.body.contains(gridEl)) return;
      paintList();
      const cur = discoverable().find(a => a.id === state.featuredId) || pickFeatured(null, true);
      paintFeatured(cur, false);
    });

    return function cleanup() { off1(); off2(); off3(); off4(); };
  }

  SY.router.register('home', render, { title: '首页 · 邂逅', nav: 'home' });
})();
