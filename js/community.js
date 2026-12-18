/* =========================================================
   Shenling Yue · 共创社区（潇湘）
   - 创作者广场
   - 智能体筛选 / 搜索 / 排序 / 收藏
   - 一键改编：复制完整设定到我的工坊
   ========================================================= */
(function () {
  'use strict';

  var SY = window.SY;
  if (!SY || !SY.router) return;
  var esc = SY.util.esc;
  var formatNum = SY.util.formatNum;
  function avatarHtml(agent, size, cls) {
    return SY.avatar.html(agent, size, cls).replace(' loading="lazy"', '');
  }

  var ICON_HEART = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 5.9a5.4 5.4 0 0 0-7.7 0L12 7l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7L12 22l8.8-8.4a5.4 5.4 0 0 0 0-7.7Z"/></svg>';
  var ICON_CHAT = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-9 8.5 9.5 9.5 0 0 1-3.6-.7L3 21l1.3-4.3A8.1 8.1 0 0 1 3 12a8.5 8.5 0 0 1 9-8.5 8.5 8.5 0 0 1 9 8.5Z"/></svg>';
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';
  var ICON_REMIX = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18"/><path d="M5 5h14v14H5z" opacity=".35"/></svg>';

  function isPublic(agent) {
    if (!agent) return false;
    if (agent.custom) return agent.published === true;
    return true;
  }

  function publicAgents() {
    return SY.store.allAgents().filter(isPublic);
  }

  function likesOf(agent) {
    return SY.store.likeCount(agent) || 0;
  }

  function collectCreators(agents) {
    var map = {};
    agents.forEach(function (a) {
      var name = a.creator || '匿名共创者';
      if (!map[name]) map[name] = { name: name, works: [], likes: 0, chats: 0, categories: {} };
      var c = map[name];
      c.works.push(a);
      c.likes += likesOf(a);
      c.chats += Number(a.chats) || 0;
      if (a.category) c.categories[a.category] = (c.categories[a.category] || 0) + 1;
    });
    return Object.keys(map).map(function (k) {
      var c = map[k];
      c.works.sort(function (x, y) { return likesOf(y) - likesOf(x); });
      c.categories = Object.keys(c.categories).sort(function (x, y) {
        return c.categories[y] - c.categories[x];
      });
      return c;
    }).sort(function (a, b) { return b.likes - a.likes; });
  }

  function creatorAvatar(creator) {
    var name = creator.name || '创';
    var hash = SY.util.hashStr(name);
    return avatarHtml({
      id: 'creator-' + hash,
      name: name,
      avatar: {
        seed: hash,
        palette: hash % SY.avatar.PALETTES.length,
        motif: 'god',
        hair: hash % 4,
        skin: hash % SY.avatar.SKINS.length,
        char: Array.from(name)[0] || '创'
      }
    }, 42);
  }

  function creatorCard(c, active) {
    var category = c.categories[0] || '原创角色';
    var official = c.name === 'Shenling Yue官方';
    return '<button type="button" class="cm-creator-card' + (active ? ' is-active' : '') + '" data-act="creator" data-creator="' + esc(c.name) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
      '<span class="cm-creator-avatar">' + creatorAvatar(c) + '</span>' +
      '<span class="cm-creator-info">' +
        '<span class="cm-creator-name"><strong>' + esc(c.name) + '</strong>' + (official ? '<em class="cm-creator-official">官方</em>' : '') + '</span>' +
        '<small>' + c.works.length + ' 部作品 · ' + esc(category) + '</small>' +
      '</span>' +
      '<span class="cm-creator-like">' + ICON_HEART + ' ' + formatNum(c.likes) + '</span>' +
    '</button>';
  }

  function heartButton(agent) {
    var active = SY.store.isFavorite(agent.id);
    var label = (active ? '取消收藏 ' : '收藏 ') + agent.name;
    return '<button type="button" class="cm-fav' + (active ? ' is-on' : '') + '" data-act="fav" data-id="' + esc(agent.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + ICON_HEART + '</button>';
  }

  function cardHtml(agent) {
    var palette = SY.avatar.resolve(agent).palette;
    var char = Array.from(String(agent.name || '玥'))[0] || '玥';
    var style = '--cm-a:' + palette.accent + ';--cm-b:' + palette.glow + ';--cm-c:' + palette.bg2 + ';--cm-d:' + palette.bg1;
    var tags = (agent.tags || []).slice(0, 2).map(function (t) {
      return '<span class="tag plain">' + esc(t) + '</span>';
    }).join('');
    var href = '#/agent/' + encodeURIComponent(agent.id);
    var badge = agent.official ? '官方首发' : (agent.custom ? '我的共创' : '共创作品');
    return '<article class="cm-card card card-hover" data-id="' + esc(agent.id) + '">' +
      '<div class="cm-card-art" style="' + style + '">' +
        '<span class="cm-art-char" aria-hidden="true">' + esc(char) + '</span>' +
        '<span class="cm-ring cm-ring-a" aria-hidden="true"></span>' +
        '<span class="cm-ring cm-ring-b" aria-hidden="true"></span>' +
        '<a class="cm-art-link" href="' + href + '" aria-label="查看 ' + esc(agent.name) + ' 的档案"></a>' +
        '<span class="cm-art-badge">' + esc(badge) + '</span>' +
        heartButton(agent) +
        '<div class="cm-art-avatar">' + avatarHtml(agent, 112) + '</div>' +
      '</div>' +
      '<div class="cm-card-body">' +
        '<div class="cm-card-top">' +
          '<div class="cm-card-name">' +
            '<h3><a href="' + href + '">' + esc(agent.name) + '</a></h3>' +
            '<p class="ellipsis">' + esc(agent.title || '等待被续写的角色') + '</p>' +
          '</div>' +
          '<span class="cm-card-creator" title="创作者">' + esc(agent.creator || '匿名共创者') + '</span>' +
        '</div>' +
        '<p class="cm-card-desc clamp-2">' + esc(agent.desc || '') + '</p>' +
        '<div class="cm-tagrow"><span class="tag">' + esc(agent.category || '原创角色') + '</span>' + tags + '</div>' +
        '<div class="cm-card-foot">' +
          '<div class="cm-mini-stats">' +
            '<span>' + ICON_HEART + '<b data-like-count>' + formatNum(likesOf(agent)) + '</b></span>' +
            '<span>' + ICON_CHAT + ' ' + formatNum(Number(agent.chats) || 0) + '</span>' +
          '</div>' +
          '<div class="cm-card-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-act="remix" data-id="' + esc(agent.id) + '">' + ICON_REMIX + '改编</button>' +
            '<a class="btn btn-primary btn-sm" href="#/chat/' + encodeURIComponent(agent.id) + '">对话</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function cloneForRemix(agent) {
    var copy = JSON.parse(JSON.stringify(agent));
    var profile = SY.store.profile();
    copy.id = SY.util.uid('a-');
    copy.name = String(agent.name || '新角色').replace(/·改编$/, '') + '·改编';
    copy.creator = profile.name || '云游客';
    copy.custom = true;
    copy.published = false;
    copy.official = false;
    copy.likes = 0;
    copy.chats = 0;
    copy.createdAt = Date.now();
    copy.sourceAgentId = agent.id;
    delete copy.updatedAt;
    return SY.store.saveAgent(copy);
  }

  function openRemix(agent) {
    if (!agent) return;
    var profile = SY.store.profile();
    var body = '<div class="cm-remix-preview">' +
        '<div class="cm-remix-avatar">' + avatarHtml(agent, 56) + '</div>' +
        '<div><strong>' + esc(agent.name) + '</strong><span>' + esc(agent.creator || '匿名共创者') + ' · ' + esc(agent.category || '原创角色') + '</span></div>' +
      '</div>' +
      '<p>会把形象、声线、人设背景、世界观、能力、行为规则与示例对话完整复制到你的工坊，原作品保持不变。</p>' +
      '<ul class="cm-remix-list">' +
        '<li>可自由修改人设、声线与形象</li>' +
        '<li>保存后先进入你的「我的智能体」</li>' +
        '<li>发布后才会出现在共创社区</li>' +
      '</ul>' +
      '<p class="cm-remix-hint">改编版将署名「' + esc(profile.name || '云游客') + '」。原作者的本次羁绊与对话不会受到影响。</p>';

    SY.ui.modal({
      title: '把这份想象带回工坊',
      body: body,
      actions: [
        { label: '再想想', kind: 'ghost' },
        {
          label: '开始改编', kind: 'primary',
          onClick: function () {
            var copy = cloneForRemix(agent);
            SY.ui.toast('已放入你的工坊，可以继续改编了', 'success');
            setTimeout(function () {
              location.hash = '#/workshop/' + encodeURIComponent(copy.id);
            }, 220);
          }
        }
      ]
    });
  }

  function renderCommunity(root, ctx) {
    ctx = ctx || {};
    var query = ctx.query || {};
    var publicList = publicAgents();
    var creators = collectCreators(publicList);
    var totalChats = publicList.reduce(function (sum, a) { return sum + (Number(a.chats) || 0); }, 0);
    var now = new Date();
    var todayNew = publicList.filter(function (a) {
      if (!a.createdAt) return false;
      var d = new Date(a.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    }).length;
    var topThree = publicList.slice().sort(function (a, b) { return likesOf(b) - likesOf(a); }).slice(0, 3);

    var state = {
      q: String(query.q || ''),
      category: String(query.category || ''),
      creator: String(query.creator || ''),
      type: 'all',
      sort: 'recommended'
    };

    var heroArt = topThree.map(function (a, i) {
      return '<div class="cm-feature cm-feature-' + (i + 1) + '">' +
        avatarHtml(a, 108) +
        '<span>' + esc(a.name) + '</span>' +
      '</div>';
    }).join('');

    var creatorCards = '<button type="button" class="cm-creator-card cm-creator-all" data-act="creator" data-creator="" aria-pressed="' + (!state.creator ? 'true' : 'false') + '">' +
        '<span class="cm-creator-allmark" aria-hidden="true">✦</span>' +
        '<span class="cm-creator-info"><strong>全部共创者</strong><small>看见每一种想象</small></span>' +
      '</button>' + creators.map(function (c) { return creatorCard(c, state.creator === c.name); }).join('');

    var categoryChips = '<button type="button" class="chip' + (!state.category ? ' active' : '') + '" data-cat="" aria-pressed="' + (!state.category ? 'true' : 'false') + '">全部</button>' +
      SY.data.categories.map(function (cat) {
        return '<button type="button" class="chip' + (state.category === cat ? ' active' : '') + '" data-cat="' + esc(cat) + '" aria-pressed="' + (state.category === cat ? 'true' : 'false') + '">' + esc(cat) + '</button>';
      }).join('');

    var typeLabels = { all: '全部作品', official: '官方精选', custom: '已发布自建', favorite: '我的收藏' };
    var typeTabs = Object.keys(typeLabels).map(function (key) {
      return '<button type="button" class="cm-tab' + (state.type === key ? ' active' : '') + '" data-type="' + key + '" role="tab" aria-selected="' + (state.type === key ? 'true' : 'false') + '">' + typeLabels[key] + '</button>';
    }).join('');

    root.innerHTML = '<div class="page cm-page">' +
      '<section class="card cm-hero">' +
        '<div class="cm-hero-copy">' +
          '<div class="cm-eyebrow"><span></span>共创社区 · CREATOR COMMONS</div>' +
          '<h1>把心里的角色，<br><em>带到这世间。</em></h1>' +
          '<p>这里没有旁观者。每一位旅人都可以把一段描述、一个念头、一场未完的梦，塑造成有形象、有声线、有性格的智能体；也可以走进别人的世界，读她们的故事，再把那份想象续写成自己的版本。</p>' +
          '<div class="cm-hero-actions">' +
            '<a class="btn btn-primary btn-lg" href="#/workshop">开始创作</a>' +
            '<button type="button" class="btn btn-ghost btn-lg" data-act="random">随机邂逅一位</button>' +
          '</div>' +
          '<div class="cm-hero-metrics">' +
            '<div class="cm-metric"><strong>' + publicList.length + '</strong><span>位智能体</span></div>' +
            '<div class="cm-metric"><strong>' + creators.length + '</strong><span>位共创者</span></div>' +
            '<div class="cm-metric"><strong>' + todayNew + '</strong><span>今日新作</span></div>' +
            '<div class="cm-metric"><strong>' + formatNum(totalChats) + '</strong><span>次相遇与对话</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="cm-hero-art" aria-hidden="true">' +
          '<span class="cm-hero-halo"></span>' +
          '<span class="cm-orbit cm-orbit-a"></span>' +
          '<span class="cm-orbit cm-orbit-b"></span>' +
          '<span class="cm-star cm-star-a">✦</span>' +
          '<span class="cm-star cm-star-b">✧</span>' +
          '<span class="cm-star cm-star-c">·</span>' +
          heroArt +
        '</div>' +
      '</section>' +

      '<section class="cm-creators">' +
        '<div class="section-head cm-creator-head">' +
          '<div><h2><span class="dot"></span>创作者广场</h2><p>从一位创作者的脑海，走进一整个宇宙。</p></div>' +
          '<a class="more" href="#/workshop">也成为共创者 <span aria-hidden="true">→</span></a>' +
        '</div>' +
        '<div class="cm-creator-rail" aria-label="共创者列表">' + creatorCards + '</div>' +
      '</section>' +

      '<section class="card cm-toolbar" id="cm-browse">' +
        '<div class="cm-toolbar-top">' +
          '<label class="cm-search">' +
            '<span class="cm-search-icon">' + ICON_SEARCH + '</span>' +
            '<input class="input" type="search" data-cm-search placeholder="搜索角色、人设、创作者或关键词…" maxlength="60" value="' + esc(state.q) + '" aria-label="搜索智能体">' +
          '</label>' +
          '<label class="cm-sort-wrap"><span>排序</span>' +
            '<select class="select cm-sort" data-cm-sort aria-label="排序方式">' +
              '<option value="recommended">为你推荐</option>' +
              '<option value="likes">最热</option>' +
              '<option value="chats">最多对话</option>' +
              '<option value="newest">最新</option>' +
            '</select>' +
          '</label>' +
        '</div>' +
        '<div class="cm-filter-row">' +
          '<div class="cm-tabs" role="tablist" aria-label="作品类型">' + typeTabs + '</div>' +
          '<div class="cm-chiprow" aria-label="按分类筛选">' + categoryChips + '</div>' +
        '</div>' +
      '</section>' +

      '<div class="cm-results-meta">' +
        '<div class="cm-results-count"><strong data-cm-count></strong><span data-cm-note></span></div>' +
        '<button type="button" class="cm-reset hidden" data-act="clear">清除筛选</button>' +
      '</div>' +

      '<div class="cm-grid" data-cm-grid></div>' +
      '<div class="empty cm-empty hidden" data-cm-empty>' +
        '<div class="e-icon">✦</div>' +
        '<h3>这一页还没有角色落脚</h3>' +
        '<p>换一个关键词或分类，也可以去工坊亲手写下第一位。</p>' +
        '<div class="cm-empty-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="clear">清除筛选</button><a class="btn btn-primary btn-sm" href="#/workshop">去工坊创作</a></div>' +
      '</div>' +

      '<section class="cm-cta">' +
        '<div class="cm-cta-glyph" aria-hidden="true">✦</div>' +
        '<div><h2>下一位让人记住的角色，或许就在你笔下。</h2><p>一段描述就能开始。形象、声线、人设与世界观，都可以在工坊里慢慢长出来。</p></div>' +
        '<a class="btn btn-gold btn-lg" href="#/workshop">发布你的作品</a>' +
      '</section>' +
    '</div>';

    var grid = root.querySelector('[data-cm-grid]');
    var empty = root.querySelector('[data-cm-empty]');
    var countEl = root.querySelector('[data-cm-count]');
    var noteEl = root.querySelector('[data-cm-note]');
    var resetBtn = root.querySelector('.cm-reset');
    var searchInput = root.querySelector('[data-cm-search]');
    var sortSelect = root.querySelector('[data-cm-sort]');
    var disposed = false;
    var searchTimer = null;

    function matches(agent) {
      if (state.creator && (agent.creator || '匿名共创者') !== state.creator) return false;
      if (state.category && agent.category !== state.category) return false;
      if (state.type === 'official' && !agent.official) return false;
      if (state.type === 'custom' && !(agent.custom && agent.published === true)) return false;
      if (state.type === 'favorite' && !SY.store.isFavorite(agent.id)) return false;
      if (state.q) {
        var haystack = [agent.name, agent.title, agent.desc, agent.category, agent.creator, (agent.tags || []).join(' ')].join(' ').toLowerCase();
        if (haystack.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    }

    function scoreRecommended(agent) {
      return likesOf(agent) + (Number(agent.chats) || 0) * 0.35 + (agent.official ? 22000 : 0);
    }

    function filteredAgents() {
      var list = publicList.filter(matches);
      if (state.sort === 'likes') list.sort(function (a, b) { return likesOf(b) - likesOf(a); });
      else if (state.sort === 'chats') list.sort(function (a, b) { return (Number(b.chats) || 0) - (Number(a.chats) || 0); });
      else if (state.sort === 'newest') list.sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });
      else list.sort(function (a, b) { return scoreRecommended(b) - scoreRecommended(a); });
      return list;
    }

    function hasFilters() {
      return !!(state.q || state.category || state.creator || state.type !== 'all');
    }

    function syncControls() {
      SY.util.queryAll('[data-cat]', root).forEach(function (btn) {
        var on = (btn.getAttribute('data-cat') || '') === state.category;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      SY.util.queryAll('[data-type]', root).forEach(function (btn) {
        var on = btn.getAttribute('data-type') === state.type;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      SY.util.queryAll('[data-act="creator"]', root).forEach(function (btn) {
        var on = (btn.getAttribute('data-creator') || '') === state.creator;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      sortSelect.value = state.sort;
      if (searchInput.value !== state.q) searchInput.value = state.q;
    }

    function renderGrid() {
      if (disposed) return;
      var list = filteredAgents();
      grid.innerHTML = list.map(cardHtml).join('');
      empty.classList.toggle('hidden', list.length > 0);
      grid.classList.toggle('hidden', list.length === 0);
      countEl.textContent = '共 ' + list.length + ' 位';
      var pieces = [];
      if (state.q) pieces.push('关键词「' + esc(state.q) + '」');
      if (state.category) pieces.push('分类「' + esc(state.category) + '」');
      if (state.creator) pieces.push('创作者「' + esc(state.creator) + '」');
      if (state.type === 'official') pieces.push('官方精选');
      if (state.type === 'custom') pieces.push('已发布自建');
      if (state.type === 'favorite') pieces.push('我的收藏');
      noteEl.innerHTML = pieces.length ? '<i></i>正在看：' + pieces.join(' / ') : '<i></i>万千世界里，总会遇见你想认识的那一位。';
      resetBtn.classList.toggle('hidden', !hasFilters());
      syncControls();
    }

    function clearFilters() {
      state.q = '';
      state.category = '';
      state.creator = '';
      state.type = 'all';
      if (searchInput) searchInput.value = '';
      renderGrid();
    }

    function updateFavButton(btn) {
      var id = btn.getAttribute('data-id');
      var agent = SY.store.getAgent(id);
      var on = SY.store.isFavorite(id);
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = (on ? '取消收藏 ' : '收藏 ') + (agent ? agent.name : '');
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }

    function maybeRerenderForFavorites() {
      if (state.type === 'favorite') {
        setTimeout(function () { if (!disposed) renderGrid(); }, 160);
      }
    }

    function handleAction(btn) {
      var act = btn.getAttribute('data-act');
      if (act === 'fav') {
        var id = btn.getAttribute('data-id');
        SY.store.toggleFavorite(id);
        updateFavButton(btn);
        var card = btn.closest('.cm-card');
        if (card) {
          var agent = SY.store.getAgent(id);
          var count = card.querySelector('[data-like-count]');
          if (count && agent) count.textContent = formatNum(likesOf(agent));
        }
        maybeRerenderForFavorites();
        return;
      }
      if (act === 'remix') {
        openRemix(SY.store.getAgent(btn.getAttribute('data-id')));
        return;
      }
      if (act === 'creator') {
        state.creator = btn.getAttribute('data-creator') || '';
        renderGrid();
        return;
      }
      if (act === 'clear') {
        clearFilters();
        return;
      }
      if (act === 'random') {
        var pool = filteredAgents();
        if (!pool.length) {
          SY.ui.toast('这一筛选项下暂时没有可邂逅的角色', 'error');
          return;
        }
        var picked = pool[Math.floor(Math.random() * pool.length)];
        SY.ui.toast('邂逅了「' + picked.name + '」', 'success');
        setTimeout(function () {
          if (!disposed) location.hash = '#/agent/' + encodeURIComponent(picked.id);
        }, 220);
      }
    }

    var pageEl = root.querySelector('.cm-page');
    pageEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (btn && pageEl.contains(btn)) {
        handleAction(btn);
        return;
      }
      var chip = e.target.closest('[data-cat]');
      if (chip && pageEl.contains(chip)) {
        state.category = chip.getAttribute('data-cat') || '';
        renderGrid();
        return;
      }
      var tab = e.target.closest('[data-type]');
      if (tab && pageEl.contains(tab)) {
        state.type = tab.getAttribute('data-type') || 'all';
        renderGrid();
      }
    });

    searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        if (disposed) return;
        state.q = searchInput.value.trim();
        renderGrid();
      }, 160);
    });

    sortSelect.addEventListener('change', function () {
      state.sort = sortSelect.value;
      renderGrid();
    });

    renderGrid();

    return function cleanup() {
      disposed = true;
      clearTimeout(searchTimer);
    };
  }

  SY.router.register('community', renderCommunity, {
    title: '共创社区',
    nav: 'community'
  });
})();
