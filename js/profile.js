/* =========================================================
   我的（流水）
   路由 #/profile —— 个人资料 / 我的智能体 / 我的对话 / 我的收藏 / 记忆库 / 设置
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const CAT_TAG = { '古风神明': 'gold', '玄幻异兽': '', '故事NPC': 'rose', '学习导师': 'violet', '知心好友': 'plain', '科幻未来': '', '原创角色': 'gold' };
  const state = { tab: 'agents' };
  let offFavChange = null;
  let offMemChange = null;

  function catClass(cat) { return CAT_TAG[cat] || ''; }
  function plainText(s) {
    return String(s || '').replace(/\*[^*\n]+\*/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  }

  /* ---------------- 各标签页 ---------------- */
  function agentsTab() {
    const mine = S.customAgents();
    if (!mine.length) {
      return `<div class="empty"><div class="e-icon">✦</div><h2>还没有亲手塑造的智能体</h2>
        <p>只需一段简短描述，就能定义 TA 的形象、声线、人设与能力。</p>
        <div class="mt-2"><a class="btn btn-primary" href="#/workshop">去创作工坊，创造第一位伙伴</a></div></div>`;
    }
    return `<div class="pf-list">` + mine.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).map(a => `
      <div class="pf-item card" data-id="${U.esc(a.id)}">
        <img class="avatar" src="${SY.avatar.uri(a)}" width="52" height="52" alt="${U.esc(a.name)}">
        <div class="grow">
          <div class="pf-item-title">${U.esc(a.name)}
            <span class="tag ${catClass(a.category)}">${U.esc(a.category || '原创角色')}</span>
            ${a.published ? '<span class="badge jade">已发布</span>' : '<span class="badge" style="color:var(--muted);background:rgba(255,255,255,.05);border-color:var(--line)">草稿</span>'}
          </div>
          <div class="pf-item-sub ellipsis">${U.esc(a.title || a.desc || '')} · 更新于 ${U.timeAgo(a.updatedAt || a.createdAt)}</div>
        </div>
        <div class="pf-item-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-act="publish">${a.published ? '下架' : '发布'}</button>
          <a class="btn btn-ghost btn-sm" href="#/workshop/${encodeURIComponent(a.id)}">编辑</a>
          <a class="btn btn-primary btn-sm" href="#/chat/${encodeURIComponent(a.id)}">对话</a>
          <button class="btn btn-danger btn-sm" type="button" data-act="delete">删除</button>
        </div>
      </div>`).join('') + `</div>
      <div class="mt-2"><a class="btn btn-ghost btn-sm" href="#/workshop">＋ 再塑造一位</a></div>`;
  }

  function convTab() {
    const convs = Object.values(S.conversations())
      .filter(c => c && c.agentId && S.getAgent(c.agentId))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!convs.length) {
      return `<div class="empty"><div class="e-icon">✉</div><h2>还没有开始的对话</h2>
        <p>去首页邂逅一位智能体，开启只属于你们的故事篇章。</p>
        <div class="mt-2"><a class="btn btn-primary" href="#/home">去首页邂逅</a></div></div>`;
    }
    return `<div class="pf-list">` + convs.map(c => {
      const a = S.getAgent(c.agentId);
      const msgs = c.messages || [];
      let last = msgs[msgs.length - 1];
      const preview = last ? plainText(last.text).slice(0, 70) : '还没有消息';
      const count = msgs.filter(m => m.role === 'user' || m.role === 'assistant').length;
      return `<div class="pf-item card clickable" data-go="chat" data-id="${U.esc(a.id)}" role="button" tabindex="0">
        <img class="avatar" src="${SY.avatar.uri(a)}" width="52" height="52" alt="${U.esc(a.name)}">
        <div class="grow">
          <div class="pf-item-title">${U.esc(a.name)} <span class="tag plain" style="font-size:10.5px">${c.mode === 'story' ? '剧情模式' : '自由交流'}</span></div>
          <div class="pf-item-sub ellipsis">${U.esc(preview || '还没有消息')}</div>
        </div>
        <div class="pf-item-actions">
          <span class="pf-item-time">${U.timeAgo(c.updatedAt)} · ${count} 条</span>
          <button class="btn btn-ghost btn-sm" type="button" data-act="del-conv" data-id="${U.esc(a.id)}">删除</button>
        </div>
      </div>`;
    }).join('') + `</div>`;
  }

  function favTab() {
    const favs = S.favorites().map(id => S.getAgent(id)).filter(Boolean);
    if (!favs.length) {
      return `<div class="empty"><div class="e-icon">♡</div><h2>收藏夹还是空的</h2>
        <p>遇到心仪的智能体，点一下「收藏」，它就会住进这里。</p>
        <div class="mt-2"><a class="btn btn-primary" href="#/home">去发现智能体</a></div></div>`;
    }
    return `<div class="pf-fav-grid">` + favs.map(a => `
      <div class="pf-fav card" data-id="${U.esc(a.id)}">
        <img class="avatar" src="${SY.avatar.uri(a)}" width="48" height="48" alt="${U.esc(a.name)}">
        <div class="grow">
          <div class="pf-fav-name">${U.esc(a.name)}${a.official ? ' <span class="badge" style="vertical-align:1px">官方</span>' : ''}</div>
          <div class="pf-fav-title ellipsis">${U.esc(a.title || a.category || '')}</div>
          <div class="pf-fav-actions">
            <a class="btn btn-primary btn-sm" href="#/chat/${encodeURIComponent(a.id)}">对话</a>
            <a class="btn btn-ghost btn-sm" href="#/agent/${encodeURIComponent(a.id)}">档案</a>
            <button class="btn btn-ghost btn-sm" type="button" data-act="unfav" data-id="${U.esc(a.id)}">取消收藏</button>
          </div>
        </div>
      </div>`).join('') + `</div>`;
  }

  function memTab() {
    const allRaw = S.get('memories', {});
    const all = (allRaw && typeof allRaw === 'object' && !Array.isArray(allRaw)) ? allRaw : {};
    const groups = Object.keys(all)
      .map(id => ({ agent: S.getAgent(id), list: (Array.isArray(all[id]) ? all[id] : []).slice() }))
      .filter(g => g.agent && g.list.length)
      .sort((a, b) => ((b.list[0] && b.list[0].ts) || 0) - ((a.list[0] && a.list[0].ts) || 0));
    const intro = `<div class="pf-note mb-2"><b>记忆是什么？</b> 当你在对话里告诉智能体「我叫……」「我喜欢……」「我最近……」时，它会记在心里，之后的回应会越来越懂你。记忆只保存在本机浏览器，你可以随时删除任意一条。</div>`;
    if (!groups.length) {
      return intro + `<div class="empty"><div class="e-icon">✧</div><h2>还没有留下记忆</h2>
        <p>去和智能体聊聊自己吧——告诉它你的名字、喜好或最近的心事，它就会悄悄记下来。</p>
        <div class="mt-2"><a class="btn btn-primary" href="#/home">去邂逅一位伙伴</a></div></div>`;
    }
    return intro + groups.map(g => `
      <div class="pf-mem card" data-agent="${U.esc(g.agent.id)}">
        <div class="pf-mem-head">
          <img class="avatar" src="${SY.avatar.uri(g.agent)}" width="36" height="36" alt="${U.esc(g.agent.name)}">
          <div class="grow">
            <div class="pf-mem-name">${U.esc(g.agent.name)}</div>
            <div class="pf-mem-cnt">记得 ${g.list.length} 件事</div>
          </div>
          <a class="btn btn-ghost btn-sm" href="#/chat/${encodeURIComponent(g.agent.id)}">去对话</a>
          <button class="btn btn-ghost btn-sm" type="button" data-act="clear-mem" data-id="${U.esc(g.agent.id)}">清空</button>
        </div>
        <div class="pf-mem-list">
          ${g.list.map(m => `<div class="pf-mem-item">
            <span class="dot"></span>
            <span class="grow">${U.esc(m.text)}<span class="meta">${U.esc(m.source || '对话')} · ${U.timeAgo(m.ts)}</span></span>
            <button class="x" type="button" data-act="del-mem" data-id="${U.esc(g.agent.id)}" data-mem="${U.esc(m.id)}" aria-label="删除这条记忆">✕</button>
          </div>`).join('')}
        </div>
      </div>`).join('');
  }

  function setTab() {
    const st = S.settings();
    return `
      <div class="pf-set-row card">
        <div><b>星玥训练场 · 从零训练大模型与多模态</b><p>在浏览器里真实训练约 35 万参数的 Tiny LM：五站走完分词、结构、训练循环、学习率与逐字生成；再体验 Omni-Lite 的看图 / 听声 / 画图混练。</p></div>
        <a class="btn btn-gold btn-sm" href="#/lab">进入训练场</a>
      </div>
      <div class="pf-set-row card">
        <div><b>完整设置中心</b><p>全屏对话、主动消息、自动语音、聊天音乐、时刻、个性化推荐、故事共创权限、创作者权益、黑名单、消息漫游（60 天）、账号安全、缓存与反馈。</p></div>
        <a class="btn btn-primary btn-sm" href="#/settings">打开设置中心</a>
      </div>
      <div class="pf-set-row card">
        <div><b>双端互联（手机 ⇄ 电脑）</b><p>扫码在手机上打开，或用互联码在两台设备间自动同步自建智能体、对话、记忆与收藏。</p></div>
        <a class="btn btn-gold btn-sm" href="#/sync">打开双端互联</a>
      </div>
      <div class="pf-set-row card">
        <div><b>语音朗读</b><p>智能体回复时自动用专属声线朗读（依赖浏览器语音合成，可在对话页单独关闭）。</p></div>
        <label class="pf-switch"><input type="checkbox" id="pf-set-tts" ${st.tts ? 'checked' : ''} aria-label="语音朗读"><span></span></label>
      </div>
      <div class="pf-set-row card">
        <div><b>自动记忆</b><p>从对话中自动记住你的名字、偏好与心事，让智能体越聊越懂你。</p></div>
        <label class="pf-switch"><input type="checkbox" id="pf-set-mem" ${st.autoMemory ? 'checked' : ''} aria-label="自动记忆"><span></span></label>
      </div>
      <div class="pf-note">
        <b>关于这个版本</b>
        <ul>
          <li>当前版本（v${U.esc(SY.data.app.version)}）：<strong>本机 server.py 配置 DeepSeek 后，对话由真实大模型生成</strong>；未配置的静态/离线演示环境才使用本地演示引擎。</li>
          <li>默认情况下，你的资料、自建智能体、对话与记忆只保存在本机浏览器 localStorage，不会上传到任何服务器；仅当你主动开启「双端互联」时，数据才会同步到你指定的互联服务（server.py 或同一互联码的设备），不经过任何第三方。</li>
          <li>真实模型密钥只存在服务端；静态官网/APK 不会携带密钥。语音与视觉生成可继续扩展接入云端 API。</li>
        </ul>
      </div>
      <div class="mt-2 row wrap">
        <a class="btn btn-ghost" href="#/about">了解《Shenling Yue》完整介绍</a>
        <button class="btn btn-danger" id="pf-reset" type="button">清除本机所有数据</button>
      </div>`;
  }

  /* ---------------- 编辑资料 ---------------- */
  function openEdit(root, ctx) {
    const p = S.profile();
    let seed = p.seed;
    const draft = { name: p.name, bio: p.bio };
    const previewObj = () => SY.userAvatar({ name: draft.name || '我', seed });
    SY.ui.modal({
      title: '编辑资料',
      body: `
        <div class="pf-edit-grid">
          <img class="avatar" id="pf-edit-avatar" src="${SY.avatar.uri(previewObj())}" width="68" height="68" alt="头像预览">
          <div class="grow">
            <button class="btn btn-ghost btn-sm" id="pf-reroll" type="button">↻ 换一个形象</button>
            <div class="hint">形象由你的名字与「灵韵种子」生成，独一无二。</div>
          </div>
        </div>
        <div class="field">
          <label for="pf-in-name">称呼</label>
          <input class="input" id="pf-in-name" maxlength="16" placeholder="智能体会这样称呼你" value="${U.esc(p.name)}">
        </div>
        <div class="field" style="margin-bottom:0">
          <label for="pf-in-bio">签名</label>
          <textarea class="textarea" id="pf-in-bio" maxlength="80" placeholder="写一句此刻的心境…">${U.esc(p.bio)}</textarea>
        </div>`,
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary', onClick() {
            const name = (document.getElementById('pf-in-name').value || '').trim();
            const bio = (document.getElementById('pf-in-bio').value || '').trim();
            if (!name) { SY.ui.toast('给自己起个称呼吧', 'error'); return false; }
            S.saveProfile({ name, bio: bio || '在万千世界里，寻找一段值得续写的故事。', seed });
            SY.ui.toast('资料已更新', 'success');
            setTimeout(() => { if (location.hash.indexOf('#/profile') === 0) render(root, ctx); }, 0);
          }
        }
      ]
    });
    const nameEl = document.getElementById('pf-in-name');
    const bioEl = document.getElementById('pf-in-bio');
    const imgEl = document.getElementById('pf-edit-avatar');
    function refreshImg() {
      draft.name = nameEl.value || '我';
      imgEl.src = SY.avatar.uri(previewObj());
    }
    nameEl.addEventListener('input', refreshImg);
    U.query('#pf-reroll').addEventListener('click', () => {
      seed = Math.floor(Math.random() * 1e9);
      refreshImg();
    });
  }

  /* ---------------- 主渲染 ---------------- */
  function render(root, ctx) {
    if (offFavChange) { offFavChange(); offFavChange = null; }
    if (offMemChange) { offMemChange(); offMemChange = null; }
    const p = S.profile();
    const memApi = window.SY.membership || null;
    const plan = memApi ? memApi.currentPlan() : 'free';
    const planMeta = memApi ? memApi.planMeta(plan) : { badge: '', icon: '✦', name: '凡尘旅人' };
    const memState = memApi ? memApi.get() : { stones: 0, expireAt: 0 };
    const ringCls = plan === 'divine' ? 'av-ring-divine' : (plan === 'star' ? 'av-ring-star' : '');
    const mine = S.customAgents();
    const convCount = Object.values(S.conversations()).filter(c => c && c.agentId && S.getAgent(c.agentId)).length;
    const favCount = S.favorites().filter(id => S.getAgent(id)).length;
    const memAllRaw = S.get('memories', {});
    const memAll = (memAllRaw && typeof memAllRaw === 'object' && !Array.isArray(memAllRaw)) ? memAllRaw : {};
    const memCount = Object.keys(memAll).reduce((n, k) => n + (Array.isArray(memAll[k]) ? memAll[k].length : 0), 0);

    const tabs = [
      { id: 'agents', label: '我的智能体', count: mine.length },
      { id: 'chats', label: '我的对话', count: convCount },
      { id: 'favs', label: '我的收藏', count: favCount },
      { id: 'mem', label: '记忆库', count: memCount },
      { id: 'settings', label: '设置', count: null }
    ];
    if (!tabs.some(t => t.id === state.tab)) state.tab = 'agents';

    root.innerHTML = `
      <div class="pf-page">
        <div class="pf-head card">
          <div class="pf-head-main">
            <img class="avatar ${ringCls}" src="${SY.avatar.uri(SY.userAvatar(p))}" width="84" height="84" alt="${U.esc(p.name)}的头像">
            <div class="grow">
              <h1 class="pf-name">${U.esc(p.name)}${plan !== 'free' ? `<span class="mb-badge ${plan}">${planMeta.icon} ${U.esc(planMeta.badge)}</span>` : ''}<span class="tag plain">旅人 · SY-${String(U.hashStr(p.name + p.seed) % 1000000).padStart(6, '0')}</span></h1>
              <div class="pf-bio">${U.esc(p.bio)}</div>
              <div class="pf-joined">加入Shenling Yue · ${U.formatDate(p.createdAt)}</div>
            </div>
            <div class="pf-head-actions">
              <a class="btn btn-gold btn-sm" href="#/vip">${plan === 'free' ? '充值与会员' : '会员中心'}</a>
              <a class="btn btn-ghost btn-sm" href="#/lab">✦ 星玥训练场</a>
              <a class="btn btn-ghost btn-sm" href="#/sync">⇄ 双端互联</a>
              <a class="btn btn-ghost btn-sm" href="#/settings">⚙ 设置</a>
              <button class="btn btn-ghost btn-sm" id="pf-edit" type="button">编辑资料</button>
            </div>
          </div>
          <div class="pf-stats">
            <div class="pf-stat"><b>${mine.length}</b><span>自建智能体</span></div>
            <div class="pf-stat"><b>${convCount}</b><span>进行中的对话</span></div>
            <div class="pf-stat"><b>${favCount}</b><span>收藏的伙伴</span></div>
            <div class="pf-stat"><b>${memCount}</b><span>被记住的小事</span></div>
          </div>
        </div>

        <div class="pf-member-strip">
          <span class="mb-badge ${plan}">${plan === 'free' ? '✦ 凡尘旅人 · 免费版' : planMeta.icon + ' ' + U.esc(planMeta.badge)}</span>
          <span class="pm-txt">${plan === 'free' ? '上下文限制已解除 · 单条上限兆亿字' : '有效期至 ' + U.formatDate(memState.expireAt) + ' · 剩余 ' + memApi.daysLeft() + ' 天'}</span>
          <span class="pm-txt">月石 <b>${memState.stones}</b></span>
          <a class="btn btn-gold btn-sm" href="#/vip">${plan === 'free' ? '开通会员' : '会员中心'}</a>
        </div>

        <div class="pf-tabs">
          <div class="segmented" role="tablist" aria-label="我的">
            ${tabs.map(t => `<button type="button" role="tab" data-tab="${t.id}" class="${state.tab === t.id ? 'active' : ''}" aria-selected="${state.tab === t.id}">${t.label}${t.count != null ? `<span class="cnt">${t.count}</span>` : ''}</button>`).join('')}
          </div>
        </div>

        <div class="pf-body" id="pf-body"></div>
      </div>`;

    const bodyEl = U.query('#pf-body', root);

    function paintBody() {
      const tab = state.tab;
      bodyEl.innerHTML = tab === 'agents' ? agentsTab() : tab === 'chats' ? convTab() : tab === 'favs' ? favTab() : tab === 'mem' ? memTab() : setTab();
      bindBody();
    }

    function bindBody() {
      const tab = state.tab;
      if (tab === 'settings') {
        const tts = U.query('#pf-set-tts', bodyEl);
        const mem = U.query('#pf-set-mem', bodyEl);
        if (tts) tts.addEventListener('change', () => { S.saveSettings({ tts: tts.checked }); SY.ui.toast(tts.checked ? '已开启语音朗读' : '已关闭语音朗读'); });
        if (mem) mem.addEventListener('change', () => { S.saveSettings({ autoMemory: mem.checked }); SY.ui.toast(mem.checked ? '已开启自动记忆' : '已关闭自动记忆'); });
        const reset = U.query('#pf-reset', bodyEl);
        if (reset) reset.addEventListener('click', async () => {
          const ok = await SY.ui.confirm({ title: '清除本机所有数据？', message: '你的自建智能体、对话、记忆、收藏与个人资料都会被删除，且无法恢复。', okText: '确认清除', danger: true });
          if (!ok) return;
          S.resetAll();
          SY.ui.toast('已清除所有本机数据', 'success');
          state.tab = 'agents';
          location.hash = '#/home';
        });
      }
    }

    // 标签切换
    U.query('.pf-tabs', root).addEventListener('click', e => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      state.tab = btn.dataset.tab;
      U.queryAll('.pf-tabs [data-tab]', root).forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', b === btn ? 'true' : 'false'); });
      paintBody();
    });

    // 编辑资料
    U.query('#pf-edit', root).addEventListener('click', () => openEdit(root, ctx));

    // 列表交互（事件委托）
    bodyEl.addEventListener('click', async e => {
      const actBtn = e.target.closest('[data-act]');
      if (actBtn) {
        e.stopPropagation();
        const act = actBtn.dataset.act;
        const id = actBtn.dataset.id;
        if (act === 'publish') {
          const a = S.getAgent(id);
          if (!a) return;
          S.saveAgent(Object.assign({}, a, { published: !a.published }));
          SY.ui.toast(a.published ? '已下架，不再出现在社区与首页' : '已发布到共创社区', 'success');
          render(root, ctx);
        } else if (act === 'delete') {
          const a = S.getAgent(id);
          if (!a) return;
          const ok = await SY.ui.confirm({ title: '删除智能体？', message: `「${a.name}」及其全部资料将被删除，无法恢复。`, okText: '删除', danger: true });
          if (!ok) return;
          S.deleteAgent(id);
          S.deleteConversation(id);
          S.clearMemories(id);
          if (S.isFavorite(id)) S.toggleFavorite(id);
          SY.ui.toast('已删除「' + a.name + '」', 'success');
          render(root, ctx);
        } else if (act === 'del-conv') {
          const a = S.getAgent(id);
          const ok = await SY.ui.confirm({ title: '删除这段对话？', message: `与「${a ? a.name : '智能体'}」的聊天记录将被清空（记忆不受影响）。`, okText: '删除', danger: true });
          if (!ok) return;
          S.deleteConversation(id);
          SY.ui.toast('对话已删除', 'success');
          render(root, ctx);
        } else if (act === 'unfav') {
          S.toggleFavorite(id);
          SY.ui.toast('已取消收藏');
          render(root, ctx);
        } else if (act === 'del-mem') {
          S.removeMemory(id, actBtn.dataset.mem);
          render(root, ctx);
        } else if (act === 'clear-mem') {
          const a = S.getAgent(id);
          const ok = await SY.ui.confirm({ title: '清空记忆？', message: `「${a ? a.name : '智能体'}」会忘记你告诉过它的所有事。`, okText: '清空', danger: true });
          if (!ok) return;
          S.clearMemories(id);
          SY.ui.toast('记忆已清空', 'success');
          render(root, ctx);
        }
        return;
      }
      const row = e.target.closest('[data-go="chat"]');
      if (row && !e.target.closest('a, button')) {
        location.hash = '#/chat/' + encodeURIComponent(row.dataset.id);
      }
    });
    bodyEl.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const row = e.target.closest('[data-go="chat"]');
      if (row && !e.target.closest('a, button')) location.hash = '#/chat/' + encodeURIComponent(row.dataset.id);
    });

    paintBody();

    // 外部数据变更（收藏、会员等）时轻量刷新；仅保留最新一次渲染的监听
    offFavChange = SY.on('favorites:change', () => {
      if (document.body.contains(root) && location.hash.indexOf('#/profile') === 0) render(root, ctx);
    });
    offMemChange = SY.on('membership:change', () => {
      if (document.body.contains(root) && location.hash.indexOf('#/profile') === 0) render(root, ctx);
    });
    return function cleanup() {
      if (offFavChange) { offFavChange(); offFavChange = null; }
      if (offMemChange) { offMemChange(); offMemChange = null; }
    };
  }

  SY.router.register('profile', render, { title: '我的', nav: 'profile' });
})();
