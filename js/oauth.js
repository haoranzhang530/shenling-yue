/* =========================================================
   第三方账号登录（微信 / QQ / 抖音）— 流水 实现
   - 本应用为零依赖离线静态应用，未接入任何开放平台：
     授权流程为「本机演示授权」，不生成本机以外的任何请求，也不读取真实平台账号。
   - 对外 API：SY.oauth
       providers() / provider(id) / list() / boundList() / isBound(id) / accounts()
       authorize(id, {purpose:'login'|'bind'}) -> Promise<{ok, provider, account} | {ok:false}>
       unbind(id)
   - 存储：sy_oauth = { wechat:{uid,nick,provider,boundAt,lastLoginAt,demo}, qq:{...}, douyin:{...} }
   - 事件：oauth:change
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const STORE_KEY = 'oauth';

  const PROVIDERS = [
    {
      id: 'wechat', name: '微信', nick: '微信旅人', accent: '#4ade80', platform: '微信开放平台',
      icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M9.2 4C5.2 4 2 6.7 2 10c0 1.9 1.1 3.6 2.8 4.7l-.7 2.2 2.5-1.3c.8.2 1.7.4 2.6.4.3 0 .6 0 .9-.1-.2-.6-.4-1.2-.4-1.9 0-3 2.9-5.4 6.5-5.4h.5C15.8 6 12.8 4 9.2 4Zm-2.4 3.4a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Zm4.8 0a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z"/><path d="M22 14c0-2.7-2.7-4.9-6-4.9s-6 2.2-6 4.9 2.7 4.9 6 4.9c.7 0 1.4-.1 2-.3l2 1.1-.6-1.8C20.9 17 22 15.6 22 14Zm-7.9-1.6a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6Zm3.8 0a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6Z"/></svg>'
    },
    {
      id: 'qq', name: 'QQ', nick: 'QQ旅人', accent: '#7dd3fc', platform: 'QQ 互联',
      icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2.5c3 0 5.2 2.4 5.2 5.6 0 .6-.1 1.2-.2 1.7 1 1.2 1.9 2.9 1.9 4.2 0 .6-.3 1-.8 1 .3.8-.1 1.5-.9 1.5-.4 0-.8-.2-1.1-.5-.5 1.7-2.3 2.8-4.1 2.8s-3.6-1.1-4.1-2.8c-.3.3-.7.5-1.1.5-.8 0-1.2-.7-.9-1.5-.5 0-.8-.4-.8-1 0-1.3.9-3 1.9-4.2-.1-.5-.2-1.1-.2-1.7 0-3.2 2.2-5.6 5.2-5.6Zm-1.8 5.3a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm3.6 0a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm-1.8 2.4c-.7 0-1.2.4-1.2.8 0 .5.5.9 1.2.9s1.2-.4 1.2-.9c0-.4-.5-.8-1.2-.8Z"/></svg>'
    },
    {
      id: 'douyin', name: '抖音', nick: '抖音旅人', accent: '#f9a8d4', platform: '抖音开放平台',
      icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M16.5 2.8c.4 2.2 1.8 3.7 4 4v2.8c-1.5 0-2.8-.4-4-1.2v6.4c0 3.7-2.7 6.2-6.2 6.2-3.3 0-5.8-2.4-5.8-5.6 0-3.3 2.8-5.7 6.4-5.5v2.9c-1.9-.3-3.5.9-3.5 2.6 0 1.5 1.2 2.6 2.8 2.6 1.7 0 3.3-1.2 3.3-3.5V2.8h3Z"/></svg>'
    },
    {
      id: 'apple', name: '苹果', nick: '苹果旅人', accent: '#e5e7eb', platform: 'Apple 登录（Sign in with Apple）',
      icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M16.4 12.7c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.3-.1-2.5.7-3.1.7-.6 0-1.6-.7-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.2 1 8.2.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.9-2.2-3.4ZM14.3 6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2Z"/></svg>'
    }
  ];

  function esc(s) { return U.esc(s == null ? '' : String(s)); }
  function providerById(id) { return PROVIDERS.find(p => p.id === id) || null; }

  function accounts() {
    const raw = S.get(STORE_KEY, null);
    const v = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const out = {};
    PROVIDERS.forEach(p => {
      const a = v[p.id];
      if (a && typeof a === 'object' && a.uid) out[p.id] = a;
    });
    return out;
  }
  function saveAccounts(acc) { S.set(STORE_KEY, acc); }
  function list() {
    const acc = accounts();
    return PROVIDERS.map(p => Object.assign({}, p, { bound: !!acc[p.id], account: acc[p.id] || null }));
  }
  function boundList() { return list().filter(x => x.bound); }
  function isBound(id) { return !!accounts()[id]; }
  function providersPublic() { return PROVIDERS.map(p => ({ id: p.id, name: p.name, accent: p.accent, icon: p.icon })); }

  function defaultNick(prov) {
    const p = S.profile();
    if (p && p.name && p.name !== '云游客') return p.name;
    return prov.nick;
  }
  function avatarUri(nick) {
    try {
      if (SY.avatar && SY.userAvatar) return SY.avatar.uri(SY.userAvatar(Object.assign({}, S.profile(), { name: nick })));
      if (SY.avatar && SY.avatar.auto) return SY.avatar.auto(nick);
    } catch (e) {}
    return '';
  }

  /* ---- 演示授权弹层 ---- */
  function authorize(id, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      const prov = providerById(id);
      if (!prov) { resolve({ ok: false, error: 'unknown_provider' }); return; }
      const acc = accounts();
      const existing = acc[id] || null;
      const uid = existing ? existing.uid : (id.slice(0, 2) + '_' + U.uid('u').replace(/^u_?/, '').slice(-8));
      const nick = existing ? existing.nick : defaultNick(prov);
      const purpose = opts.purpose === 'bind' ? 'bind' : 'login';
      const av = avatarUri(nick);
      const body = `<div class="oauth-sheet oauth-sheet-${prov.id}" style="--oauth:${prov.accent}">
        <div class="oauth-head">
          <span class="oauth-badge"><span class="oauth-ico">${prov.icon}</span></span>
          <div class="grow"><b>用${esc(prov.name)}账号继续</b><small>${purpose === 'bind' ? '绑定到当前账号 · 本机演示授权' : '本机演示授权 · 不会连接真实服务器'}</small></div>
        </div>
        <div class="oauth-scope">
          <span class="oauth-scope-title">神灵玥 申请获取：</span>
          <ul><li>你的昵称与头像（用于显示账号身份）</li><li>在本机记录${purpose === 'bind' ? '绑定' : '登录'}关系</li></ul>
        </div>
        <div class="oauth-account">
          ${av ? `<img class="avatar" src="${av}" width="38" height="38" alt="">` : ''}
          <div class="grow"><b>${esc(nick)}</b><small>${esc(prov.name)}演示账号 · ${esc(uid)}</small></div>
          <span class="st-status ok">已选中</span>
        </div>
        <label class="st-check"><input type="checkbox" id="oauth-agree" checked><span>同意授权神灵玥使用上述信息完成演示${purpose === 'bind' ? '绑定' : '登录'}</span></label>
        <div class="st-err" id="oauth-err" role="alert"></div>
        <div class="oauth-demo-note">演示说明：本应用未接入${esc(prov.platform || (prov.name + '开放平台'))}，不会访问${esc(prov.name)}服务器，也不会读取你的真实${esc(prov.name)}账号信息；授权仅在本机生成演示账号标识。</div>
      </div>`;
      let settled = false, offClose = null;
      function settle(res) {
        if (settled) return;
        settled = true;
        if (offClose) { try { offClose(); } catch (e) {} offClose = null; }
        resolve(res);
      }
      offClose = SY.on('modal:close', function () { settle({ ok: false, cancelled: true, provider: { id: prov.id, name: prov.name } }); });
      SY.ui.modal({
        title: prov.name + '授权' + (purpose === 'bind' ? '绑定' : '登录') + '（演示）',
        body: body,
        actions: [
          { label: '取消', kind: 'ghost', onClick() { settle({ ok: false, cancelled: true, provider: { id: prov.id, name: prov.name } }); } },
          { label: '同意授权', kind: 'primary', onClick() {
            const chk = U.query('#oauth-agree');
            const err = U.query('#oauth-err');
            if (chk && !chk.checked) { if (err) err.textContent = '请先勾选同意授权'; return false; }
            const now = accounts();
            const prev = now[prov.id];
            const account = prev
              ? Object.assign({}, prev, { nick: nick, lastLoginAt: Date.now() })
              : { uid: uid, nick: nick, provider: prov.id, boundAt: Date.now(), lastLoginAt: Date.now(), demo: true };
            now[prov.id] = account;
            saveAccounts(now);
            SY.emit('oauth:change', { provider: prov.id, account: account });
            settle({ ok: true, provider: { id: prov.id, name: prov.name }, account: account });
          } }
        ]
      });
    });
  }

  function unbind(id) {
    const prov = providerById(id);
    if (!prov) return false;
    const acc = accounts();
    if (!acc[id]) return false;
    delete acc[id];
    saveAccounts(acc);
    SY.emit('oauth:change', { provider: id, removed: true });
    return true;
  }

  SY.oauth = {
    providers: providersPublic,
    provider: providerById,
    list: list,
    boundList: boundList,
    isBound: isBound,
    accounts: accounts,
    authorize: authorize,
    bind: authorize,
    unbind: unbind
  };
})();
