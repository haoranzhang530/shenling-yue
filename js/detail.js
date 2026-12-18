/* =========================================================
   Shenling Yue · 智能体详情（潇湘）
   - 完整人设 / 世界观 / 能力 / 行为规则 / 示例对话 / 剧情钩子
   - 声线试听（TTS）
   - 收藏、一键改编、与 TA 的羁绊
   ========================================================= */
(function () {
  'use strict';

  var SY = window.SY;
  if (!SY || !SY.router) return;
  var esc = SY.util.esc;
  var richText = SY.util.richText;
  var formatNum = SY.util.formatNum;
  function avatarHtml(agent, size, cls) {
    return SY.avatar.html(agent, size, cls).replace(' loading="lazy"', '');
  }

  var ICON_HEART = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 5.9a5.4 5.4 0 0 0-7.7 0L12 7l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7L12 22l8.8-8.4a5.4 5.4 0 0 0 0-7.7Z"/></svg>';
  var ICON_CHAT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-9 8.5 9.5 9.5 0 0 1-3.6-.7L3 21l1.3-4.3A8.1 8.1 0 0 1 3 12a8.5 8.5 0 0 1 9-8.5 8.5 8.5 0 0 1 9 8.5Z"/></svg>';
  var ICON_SOUND = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.4L12 18V6L7.4 9.5Z"/><path d="M15.5 9a4.3 4.3 0 0 1 0 6"/><path d="M18 6.5a8 8 0 0 1 0 11"/></svg>';
  var ICON_EDIT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.1.1l2-2A5 5 0 0 0 12 4l-1 1"/><path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1-1"/></svg>';
  var ICON_ARROW = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m11 18-6-6 6-6"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7 7.5 20h9L17.5 7"/><path d="M10 11v5M14 11v5"/></svg>';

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

  function creatorAvatar(name) {
    var hash = SY.util.hashStr(name || '创');
    return avatarHtml({
      id: 'creator-' + hash,
      name: name || '创',
      avatar: {
        seed: hash,
        palette: hash % SY.avatar.PALETTES.length,
        motif: 'god',
        hair: hash % 4,
        skin: hash % SY.avatar.SKINS.length,
        char: Array.from(name || '创')[0] || '创'
      }
    }, 28);
  }

  function splitRules(str) {
    var raw = String(str || '').trim();
    if (!raw) return [];
    return raw.split(/[；;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function waveBars() {
    var heights = [8, 14, 22, 12, 28, 18, 10, 24, 16, 30, 12, 20, 26, 14, 9, 22, 15, 11, 25, 13];
    return heights.map(function (h, i) {
      return '<span style="--h:' + h + 'px;--d:' + (0.66 + (i % 5) * 0.13).toFixed(2) + 's"></span>';
    }).join('');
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
    var profile = SY.store.profile();
    var body = '<div class="dt-remix-preview">' +
        '<div class="dt-remix-avatar">' + avatarHtml(agent, 56) + '</div>' +
        '<div><strong>' + esc(agent.name) + '</strong><span>' + esc(agent.creator || '匿名共创者') + ' · ' + esc(agent.category || '原创角色') + '</span></div>' +
      '</div>' +
      '<p>将把角色形象、专属声线、完整人设、世界观、能力、行为逻辑、示例对话与剧情线索复制到你的工坊。</p>' +
      '<ul class="dt-remix-list">' +
        '<li>原角色与原作者的作品不会发生改变</li>' +
        '<li>改编版会先保存为未发布作品，可自由修改</li>' +
        '<li>在工坊发布后，才会出现在共创社区</li>' +
      '</ul>' +
      '<p class="dt-remix-hint">改编版将署名「' + esc(profile.name || '云游客') + '」。</p>';
    SY.ui.modal({
      title: '把这份设定带回工坊',
      body: body,
      actions: [
        { label: '再想想', kind: 'ghost' },
        {
          label: '开始改编', kind: 'primary',
          onClick: function () {
            var copy = cloneForRemix(agent);
            SY.ui.toast('已复制到你的工坊，可以继续改编了', 'success');
            setTimeout(function () {
              location.hash = '#/workshop/' + encodeURIComponent(copy.id);
            }, 220);
          }
        }
      ]
    });
  }

  function copyShareLink() {
    var url = location.href;
    function fallback() {
      try {
        var input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        SY.ui.toast('角色链接已复制', 'success');
      } catch (e) {
        SY.ui.toast('复制没有成功，可以直接复制地址栏中的链接', 'error');
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        SY.ui.toast('角色链接已复制', 'success');
      }, fallback);
    } else {
      fallback();
    }
  }

  function confirmDeleteAgent(agent) {
    SY.ui.confirm({
      title: '删除智能体？',
      message: '「' + agent.name + '」及其全部资料将被删除，无法恢复。',
      okText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      SY.store.deleteAgent(agent.id);
      SY.store.deleteConversation(agent.id);
      SY.store.clearMemories(agent.id);
      if (SY.store.isFavorite(agent.id)) SY.store.toggleFavorite(agent.id);
      SY.ui.toast('已删除「' + agent.name + '」', 'success');
      setTimeout(function () {
        location.hash = '#/community';
      }, 240);
    });
  }

  function relatedTo(agent) {
    return publicAgents()
      .filter(function (x) { return x.id !== agent.id; })
      .sort(function (a, b) {
        var scoreA = (a.category === agent.category ? 100 : 0) + (a.creator === agent.creator ? 25 : 0) + likesOf(a) / 100000;
        var scoreB = (b.category === agent.category ? 100 : 0) + (b.creator === agent.creator ? 25 : 0) + likesOf(b) / 100000;
        return scoreB - scoreA;
      })
      .slice(0, 3);
  }

  function relatedCard(agent) {
    var href = '#/agent/' + encodeURIComponent(agent.id);
    return '<a class="card card-hover dt-related-card" href="' + href + '">' +
      '<span class="dt-related-avatar">' + avatarHtml(agent, 64) + '</span>' +
      '<span class="dt-related-info">' +
        '<strong>' + esc(agent.name) + '</strong>' +
        '<small class="ellipsis">' + esc(agent.title || '等待被续写的角色') + '</small>' +
        '<span class="dt-related-tags"><span class="tag plain">' + esc(agent.category || '原创角色') + '</span></span>' +
      '</span>' +
      '<span class="dt-related-go" aria-hidden="true">' + ICON_ARROW + '</span>' +
    '</a>';
  }

  function notFound(agentId) {
    return '<div class="page dt-page"><div class="empty dt-notfound">' +
      '<div class="e-icon">✦</div>' +
      '<h3>这位智能体还没有被写下</h3>' +
      '<p>也许 TA 的故事换了一个地址，或者已经被作者收回了。</p>' +
      '<p class="dt-notfound-id">' + esc(agentId || '未知角色') + '</p>' +
      '<div class="mt-2"><a class="btn btn-primary" href="#/community">回到共创社区</a></div>' +
    '</div></div>';
  }

  function renderDetail(root, ctx) {
    ctx = ctx || {};
    var agent = SY.store.getAgent((ctx.params && ctx.params[0]) || '');
    if (!agent) {
      root.innerHTML = notFound((ctx.params && ctx.params[0]) || '');
      return;
    }

    var palette = SY.avatar.resolve(agent).palette;
    var heroStyle = '--dt-a:' + palette.accent + ';--dt-b:' + palette.glow + ';--dt-c:' + palette.bg2 + ';--dt-d:' + palette.bg1;
    var char = Array.from(String(agent.name || '玥'))[0] || '玥';
    var favorite = SY.store.isFavorite(agent.id);
    var conv = SY.store.getConversation(agent.id);
    var memories = SY.store.memories(agent.id) || [];
    var voice = agent.voice || { pitch: 1, rate: 1, timbre: '温暖' };
    var pitch = Number(voice.pitch) || 1;
    var rate = Number(voice.rate) || 1;
    var voiceSupported = SY.voice.supported();
    var tags = (agent.tags || []).map(function (t) {
      return '<span class="tag ' + (t === (agent.tags || [])[0] ? 'gold' : 'plain') + '">' + esc(t) + '</span>';
    }).join('');
    var abilities = (agent.abilities || []).map(function (ability, i) {
      return '<div class="dt-ability"><span class="dt-ability-num">' + String(i + 1).padStart(2, '0') + '</span><span>' + esc(ability) + '</span></div>';
    }).join('');
    var rules = splitRules(agent.rules).map(function (rule) {
      return '<li><span class="dt-rule-mark" aria-hidden="true">◆</span><span>' + esc(rule) + '</span></li>';
    }).join('');
    var examples = (agent.exampleDialog || []).map(function (d, i) {
      return '<details class="dt-ex"' + (i === 0 ? ' open' : '') + '>' +
        '<summary>' +
          '<span class="dt-ex-q"><span class="dt-ex-qmark">Q</span>' + esc(d.q) + '</span>' +
          '<span class="dt-ex-plus" aria-hidden="true"></span>' +
        '</summary>' +
        '<div class="dt-ex-a">' +
          '<div class="dt-ex-a-head">' + avatarHtml(agent, 28) + '<span>' + esc(agent.name) + '</span></div>' +
          '<div class="dt-ex-a-text">' + richText(d.a, { parens: true }) + '</div>' +
          '<button type="button" class="dt-say" data-act="say" data-index="' + i + '">' + ICON_SOUND + '朗读这段</button>' +
        '</div>' +
      '</details>';
    }).join('');
    var hooks = (agent.storyHooks || []).map(function (hook, i) {
      var href = '#/chat/' + encodeURIComponent(agent.id) + '?prompt=' + encodeURIComponent(hook);
      return '<li><a class="dt-hook" href="' + esc(href) + '">' +
        '<span class="dt-hook-num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span>' + esc(hook) + '</span>' +
        '<span class="dt-hook-go" aria-hidden="true">' + ICON_ARROW + '</span>' +
      '</a></li>';
    }).join('');
    var memoryHtml = memories.slice(0, 3).map(function (m) {
      return '<li class="ellipsis" title="' + esc(m.text) + '">' + esc(m.text) + '</li>';
    }).join('');
    var conversationCount = conv && Array.isArray(conv.messages) ? conv.messages.length : 0;
    var creatorName = agent.creator || '匿名共创者';
    var creatorLink = '#/community?creator=' + encodeURIComponent(creatorName);
    var heroBadge = agent.official ? '<span class="badge">官方首发</span>' :
      (agent.custom ? '<span class="badge jade">' + (agent.published ? '我的共创 · 已发布' : '我的共创 · 未发布') + '</span>' : '<span class="badge jade">共创作品</span>');
    var relatedHtml = relatedTo(agent).map(relatedCard).join('');
    var manageActions;
    if (agent.custom) {
      manageActions = '<a class="btn btn-ghost btn-lg" href="#/workshop/' + encodeURIComponent(agent.id) + '">' + ICON_EDIT + '编辑</a>' +
        '<button type="button" class="btn btn-danger btn-lg" data-act="delete">' + ICON_TRASH + '删除</button>';
    } else {
      manageActions = '<button type="button" class="btn btn-ghost btn-lg" data-act="remix">' + ICON_EDIT + '一键改编</button>';
    }

    root.innerHTML = '<div class="page dt-page">' +
      '<nav class="dt-crumb" aria-label="面包屑">' +
        '<button type="button" class="dt-back-btn" data-act="back">' + ICON_BACK + '返回</button>' +
        '<span aria-hidden="true">/</span>' +
        '<a href="#/community">共创社区</a>' +
        '<span aria-hidden="true">/</span>' +
        '<span class="ellipsis">' + esc(agent.name) + '</span>' +
      '</nav>' +

      '<section class="card dt-hero" style="' + heroStyle + '">' +
        '<div class="dt-hero-art">' +
          '<span class="dt-art-char" aria-hidden="true">' + esc(char) + '</span>' +
          '<span class="dt-aura" aria-hidden="true"></span>' +
          '<span class="dt-orbit dt-orbit-a" aria-hidden="true"></span>' +
          '<span class="dt-orbit dt-orbit-b" aria-hidden="true"></span>' +
          '<span class="dt-spark dt-spark-a" aria-hidden="true">✦</span>' +
          '<span class="dt-spark dt-spark-b" aria-hidden="true">✧</span>' +
          '<div class="dt-portrait">' + avatarHtml(agent, 190) + '</div>' +
          '<span class="dt-art-caption">' + esc(agent.category || '原创角色') + '</span>' +
        '</div>' +
        '<div class="dt-hero-main">' +
          '<div class="dt-kicker">' + heroBadge + '<span class="dt-kicker-cat">' + esc(agent.category || '原创角色') + '</span></div>' +
          '<h1>' + esc(agent.name) + '</h1>' +
          (agent.title ? '<p class="dt-title">「' + esc(agent.title) + '」</p>' : '') +
          '<p class="dt-desc">' + esc(agent.desc || '') + '</p>' +
          '<div class="dt-tags">' + tags + '</div>' +
          '<div class="dt-meta">' +
            '<a class="dt-creator" href="' + creatorLink + '">' + creatorAvatar(creatorName) + '<span><b>' + esc(creatorName) + '</b><small>创作者 · 查看作品</small></span></a>' +
            '<span class="dt-meta-stat">' + ICON_HEART + ' ' + formatNum(likesOf(agent)) + ' 人收藏</span>' +
            '<span class="dt-meta-stat">' + ICON_CHAT + ' ' + formatNum(Number(agent.chats) || 0) + ' 段对话</span>' +
          '</div>' +
          '<div class="dt-actions">' +
            '<a class="btn btn-primary btn-lg dt-cta-main" href="#/chat/' + encodeURIComponent(agent.id) + '">' + ICON_CHAT + (conv ? '继续上次对话' : '开始对话') + '</a>' +
            '<button type="button" class="btn btn-ghost btn-lg dt-fav' + (favorite ? ' is-on' : '') + '" data-act="fav" aria-pressed="' + (favorite ? 'true' : 'false') + '">' + ICON_HEART + '<span>' + (favorite ? '已收藏' : '收藏') + '</span></button>' +
            manageActions +
            '<button type="button" class="btn btn-ghost btn-lg dt-share" data-act="share">' + ICON_LINK + '复制链接</button>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<div class="dt-layout">' +
        '<div class="dt-content">' +
          '<section class="card dt-block dt-greeting-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">01</span><div><h2>初遇</h2><p>TA 说的第一句话</p></div></header>' +
            '<div class="dt-greeting">' + richText(agent.greeting || '……', { parens: true }) + '</div>' +
            '<div class="dt-greeting-foot"><span>—— ' + esc(agent.name) + '</span><a href="#/chat/' + encodeURIComponent(agent.id) + '">把这句话带入对话 ' + ICON_ARROW + '</a></div>' +
          '</section>' +

          (agent.persona ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">02</span><div><h2>角色档案</h2><p>TA 是谁，从何而来</p></div></header>' +
            '<div class="dt-prose">' + richText(agent.persona, { parens: true }) + '</div>' +
            '<div class="dt-keyline"><span>语气</span><b>' + esc((agent.speech && agent.speech.tone) || '自然') + '</b><span>口头禅</span><b>' + esc((agent.speech && agent.speech.catchphrase) || '——') + '</b></div>' +
          '</section>' : '') +

          (agent.world ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">03</span><div><h2>世界观</h2><p>TA 所在的那片天地</p></div></header>' +
            '<div class="dt-world"><span class="dt-world-mark" aria-hidden="true">✦</span>' + richText(agent.world, { parens: true }) + '</div>' +
          '</section>' : '') +

          (abilities ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">04</span><div><h2>专属能力</h2><p>TA 能做到的事</p></div></header>' +
            '<div class="dt-abilities">' + abilities + '</div>' +
          '</section>' : '') +

          (rules ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">05</span><div><h2>行为逻辑</h2><p>TA 如何说话、如何回应你</p></div></header>' +
            '<ul class="dt-rules">' + rules + '</ul>' +
          '</section>' : '') +

          (examples ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">06</span><div><h2>对话示例</h2><p>先听听 TA 会怎样回答</p></div></header>' +
            '<div class="dt-dialogs">' + examples + '</div>' +
          '</section>' : '') +

          (hooks ? '<section class="card dt-block">' +
            '<header class="dt-block-head"><span class="dt-block-num">07</span><div><h2>剧情开场</h2><p>选一条线索，带着这句话进入对话</p></div></header>' +
            '<ul class="dt-hooks">' + hooks + '</ul>' +
          '</section>' : '') +

          '<section class="dt-final">' +
            '<span class="dt-final-star" aria-hidden="true">✦</span>' +
            '<h2>故事还没有写完</h2>' +
            '<p>把第一句话交给 TA，剩下的，由你们一起续写。</p>' +
            '<a class="btn btn-primary btn-lg" href="#/chat/' + encodeURIComponent(agent.id) + '">' + ICON_CHAT + '开始对话</a>' +
          '</section>' +
        '</div>' +

        '<aside class="dt-side" aria-label="智能体侧栏">' +
          '<section class="card dt-panel dt-voice">' +
            '<div class="dt-panel-head"><span class="dt-panel-eyebrow">VOICE</span><h3>TA 的声音</h3></div>' +
            '<div class="dt-timbre"><span></span>' + esc(voice.timbre || '专属声线') + ' · 角色声线</div>' +
            '<div class="dt-wave" data-dt-wave aria-hidden="true">' + waveBars() + '</div>' +
            '<div class="dt-voice-meta">' +
              '<div><span>音高</span><b>' + pitch.toFixed(2) + '×</b><i><em style="width:' + Math.max(8, Math.min(100, Math.round(pitch / 1.6 * 100))) + '%"></em></i></div>' +
              '<div><span>语速</span><b>' + rate.toFixed(2) + '×</b><i><em style="width:' + Math.max(8, Math.min(100, Math.round(rate / 1.4 * 100))) + '%"></em></i></div>' +
            '</div>' +
            '<button type="button" class="btn btn-ghost btn-block" data-act="voice">' + ICON_SOUND + '试听声线</button>' +
            '<p class="dt-voice-note">' + (voiceSupported ? '由浏览器语音合成朗读开场白；不同设备的音色会略有差异。' : '当前环境暂不支持语音合成，仍可以用文字开启故事。') + '</p>' +
          '</section>' +

          '<section class="card dt-panel dt-bond">' +
            '<div class="dt-panel-head"><span class="dt-panel-eyebrow">BOND</span><h3>你与 ' + esc(agent.name) + '</h3></div>' +
            '<div class="dt-bond-metrics">' +
              '<div><strong>' + conversationCount + '</strong><span>条对话</span></div>' +
              '<div><strong>' + memories.length + '</strong><span>条记忆</span></div>' +
            '</div>' +
            '<p class="dt-last">' + (conv ? '上次相见：' + esc(SY.util.timeAgo(conv.updatedAt)) : '你们还没有说过话，故事正等一声招呼。') + '</p>' +
            (memories.length ? '<ul class="dt-memory-list">' + memoryHtml + '</ul>' : '') +
            (memories.length > 3 ? '<p class="dt-more-mem">还有 ' + (memories.length - 3) + ' 条记忆，可在「我的」里查看。</p>' : '') +
            '<a class="btn btn-primary btn-block" href="#/chat/' + encodeURIComponent(agent.id) + '">' + ICON_CHAT + (conv ? '继续上次对话' : '去和 TA 说说话') + '</a>' +
          '</section>' +

          '<section class="dt-notice">' +
            '<span aria-hidden="true">✦</span>' +
            '<p>对话由真实大模型（本机 server.py 配置 DeepSeek 后）或离线演示引擎生成；严格模式失败会明确提示，不用本地引擎顶替。</p>' +
          '</section>' +
        '</aside>' +
      '</div>' +

      (relatedHtml ? '<section class="dt-related">' +
        '<div class="section-head"><h2><span class="dot"></span>你也许还会遇见</h2><a class="more" href="#/community">探索更多 ' + ICON_ARROW + '</a></div>' +
        '<div class="dt-related-grid">' + relatedHtml + '</div>' +
      '</section>' : '') +
    '</div>';

    var wave = root.querySelector('[data-dt-wave]');
    var voiceBtn = root.querySelector('[data-act="voice"]');
    var speakingBtn = null;
    var disposed = false;

    function restoreBtn(btn) {
      if (btn && btn._idleHtml != null) {
        btn.innerHTML = btn._idleHtml;
        delete btn._idleHtml;
      }
      if (btn) btn.classList.remove('is-speaking');
    }

    function endSpeech() {
      var btn = speakingBtn;
      speakingBtn = null;
      restoreBtn(btn);
      if (wave) wave.classList.remove('is-speaking');
      if (SY.voice.supported()) SY.voice.stop();
    }

    function beginSpeech(text, btn) {
      if (!SY.voice.supported()) {
        SY.ui.toast('当前环境不支持语音合成，可以换一个浏览器再试', 'error');
        return;
      }
      if (!text) return;
      if (speakingBtn === btn) {
        endSpeech();
        return;
      }
      if (speakingBtn) endSpeech();
      speakingBtn = btn;
      btn._idleHtml = btn.innerHTML;
      btn.innerHTML = '<span class="dt-sound-bars" aria-hidden="true"><i></i><i></i><i></i></span>停止朗读';
      btn.classList.add('is-speaking');
      if (wave) wave.classList.add('is-speaking');
      SY.voice.speak(text, { pitch: pitch, rate: rate }, {
        onend: function () {
          if (speakingBtn === btn) endSpeech();
        },
        onerror: function () {
          if (speakingBtn === btn) {
            endSpeech();
            SY.ui.toast('朗读没有成功启动，可以换一个浏览器再试', 'error');
          }
        }
      });
    }

    function syncFavorite(btn) {
      var active = SY.store.isFavorite(agent.id);
      btn.classList.toggle('is-on', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.innerHTML = ICON_HEART + '<span>' + (active ? '已收藏' : '收藏') + '</span>';
    }

    var pageEl = root.querySelector('.dt-page');
    pageEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn || !pageEl.contains(btn)) return;
      var act = btn.getAttribute('data-act');
      if (act === 'fav') {
        var active = SY.store.toggleFavorite(agent.id);
        syncFavorite(btn);
        SY.ui.toast(active ? '已收藏，可在「我的」里再见到 TA' : '已取消收藏', active ? 'success' : '');
      } else if (act === 'remix') {
        openRemix(agent);
      } else if (act === 'share') {
        copyShareLink();
      } else if (act === 'back') {
        if (window.history.length > 1) window.history.back();
        else location.hash = '#/community';
      } else if (act === 'delete') {
        confirmDeleteAgent(agent);
      } else if (act === 'voice') {
        beginSpeech(agent.greeting || agent.desc || agent.name, voiceBtn);
      } else if (act === 'say') {
        var idx = Number(btn.getAttribute('data-index'));
        var dialog = (agent.exampleDialog || [])[idx];
        if (dialog) beginSpeech(dialog.a, btn);
      }
    });

    return function cleanup() {
      disposed = true;
      var btn = speakingBtn;
      speakingBtn = null;
      restoreBtn(btn);
      if (wave) wave.classList.remove('is-speaking');
      if (SY.voice.supported()) SY.voice.stop();
    };
  }

  SY.router.register('detail', renderDetail, {
    title: function (ctx) {
      var id = ctx && ctx.params && ctx.params[0];
      var agent = id && SY.store.getAgent(id);
      return agent ? agent.name : '智能体详情';
    },
    nav: 'community'
  });
})();
