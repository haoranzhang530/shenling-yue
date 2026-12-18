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
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function svgIcon(body) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' + body + '</svg>';
  }
  function glyph(ch, size) {
    return svgIcon('<text x="12" y="17" text-anchor="middle" font-size="' + (size || 13) + '" font-weight="700" font-family="system-ui,-apple-system,Segoe UI,sans-serif" fill="currentColor">' + ch + '</text>');
  }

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
    },
    {
      id: 'email', name: '邮箱', nick: '邮箱旅人', accent: '#38bdf8', platform: '真实邮箱服务',
      note: '本应用未接入真实邮箱服务；输入邮箱只会在本机生成演示账号标识，不会发送邮件或联网验证。',
      icon: svgIcon('<rect x="3" y="5.5" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
    },
    {
      id: 'guest', name: '访客', nick: '访客', accent: '#cbd5e1', platform: '访客登录（本机）',
      note: '访客是仅存于本机的演示身份，不注册、不连接任何平台、不上传数据。若需长期保留身份，请在设置中绑定邮箱或其他账号。',
      icon: svgIcon('<circle cx="12" cy="8.2" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.2 20c.8-3.9 3.5-6 6.8-6s6 2.1 6.8 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')
    },
    {
      id: 'dingtalk', name: '钉钉', nick: '钉钉旅人', accent: '#3296fa', platform: '钉钉开放平台',
      note: '本应用未接入钉钉开放平台，不会访问钉钉服务器，也不会读取你的真实钉钉账号信息；授权仅在本机生成演示账号标识。',
      icon: glyph('钉', 12)
    },
    {
      id: 'alipay', name: '支付宝', nick: '支付宝旅人', accent: '#1677ff', platform: '支付宝开放平台',
      note: '本应用未接入支付宝开放平台，不会访问支付宝服务器，也不会读取你的真实支付宝账号信息；授权仅在本机生成演示账号标识。',
      icon: glyph('支', 12)
    },
    {
      id: 'weibo', name: '微博', nick: '微博旅人', accent: '#f97316', platform: '微博开放平台',
      note: '本应用未接入微博开放平台，不会访问微博服务器，也不会读取你的真实微博账号信息；授权仅在本机生成演示账号标识。',
      icon: glyph('微', 12)
    },
    {
      id: 'zhihu', name: '知乎', nick: '知乎旅人', accent: '#38bdf8', platform: '知乎开放平台',
      note: '本应用未接入知乎开放平台，不会访问知乎服务器，也不会读取你的真实知乎账号信息；授权仅在本机生成演示账号标识。',
      icon: glyph('知', 12)
    },
    {
      id: 'google', name: 'Google 谷歌', nick: 'Google 旅人', accent: '#4285f4', platform: 'Google 身份服务',
      note: '本应用未接入 Google 身份登录，不会访问 Google 服务器，也不会读取你的真实 Google 账号信息；授权仅在本机生成演示账号标识。',
      icon: glyph('G', 14)
    },
    {
      id: 'github', name: 'GitHub', nick: 'GitHub 旅人', accent: '#e5e7eb', platform: 'GitHub OAuth',
      note: '本应用未接入 GitHub OAuth，不会访问 GitHub 服务器，也不会读取你的真实 GitHub 账号信息；授权仅在本机生成演示账号标识。',
      icon: svgIcon('<path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.22-3.37-1.22-.45-1.18-1.11-1.49-1.11-1.49-.91-.63.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.35 9.35 0 0 1 12 6.78c.85 0 1.7.12 2.5.34 1.9-1.32 2.74-1.05 2.74-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" fill="currentColor"/>')
    },
    {
      id: 'ctid', name: '国家网络身份认证', nick: '网络身份旅人', accent: '#e6b868', platform: '国家网络身份认证公共服务',
      note: '本应用未接入国家网络身份认证公共服务；本演示仅在本机生成标识，不读取、不核验、不上传任何真实身份信息。',
      icon: svgIcon('<path d="M12 2.5 20 6v5.6c0 4.7-3 7.9-8 9.9-5-2-8-5.2-8-9.9V6l8-3.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m8.4 12.1 2.4 2.4 4.8-5.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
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
      const emailMode = prov.id === 'email';
      const emailValue = existing && existing.email ? existing.email : '';
      const demoNote = prov.note || ('本应用未接入' + (prov.platform || (prov.name + '开放平台')) + '，不会访问' + prov.name + '服务器，也不会读取你的真实' + prov.name + '账号信息；授权仅在本机生成演示账号标识。');
      const body = `<div class="oauth-sheet oauth-sheet-${prov.id}" style="--oauth:${prov.accent}">
        <div class="oauth-head">
          <span class="oauth-badge"><span class="oauth-ico">${prov.icon}</span></span>
          <div class="grow"><b>用${esc(prov.name)}账号继续</b><small>${purpose === 'bind' ? '绑定到当前账号 · 本机演示授权' : '本机演示授权 · 不会连接真实服务器'}</small></div>
        </div>
        <div class="oauth-scope">
          <span class="oauth-scope-title">Shenling Yue 申请获取：</span>
          <ul><li>你的昵称与头像（用于显示账号身份）</li><li>在本机记录${purpose === 'bind' ? '绑定' : '登录'}关系</li></ul>
        </div>
        ${emailMode ? `<div class="field"><label for="oauth-email">邮箱地址</label><input class="input" id="oauth-email" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" value="${esc(emailValue)}"></div>` : ''}
        <div class="oauth-account">
          ${emailMode
            ? `<div class="grow"><b>邮箱演示账号</b><small>${existing && existing.email ? esc(existing.email) : '输入邮箱后在本机创建 / 进入对应演示账号'}</small></div>`
            : `${av ? `<img class="avatar" src="${av}" width="38" height="38" alt="">` : ''}<div class="grow"><b>${esc(nick)}</b><small>${esc(prov.name)}演示账号 · ${esc(uid)}</small></div>`}
          <span class="st-status ok">已选中</span>
        </div>
        <label class="st-check"><input type="checkbox" id="oauth-agree" checked><span>同意授权Shenling Yue使用上述信息完成演示${purpose === 'bind' ? '绑定' : '登录'}</span></label>
        <div class="st-err" id="oauth-err" role="alert"></div>
        <div class="oauth-demo-note">演示说明：${esc(demoNote)}</div>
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
            let account;
            if (emailMode) {
              const input = U.query('#oauth-email');
              const email = input ? String(input.value || '').trim().toLowerCase() : '';
              if (!EMAIL_RE.test(email)) {
                if (err) err.textContent = '请输入有效的邮箱地址';
                return false;
              }
              const same = !!(prev && prev.email && String(prev.email).toLowerCase() === email);
              const emUid = same ? prev.uid : ('em_' + String(U.hashStr(email)).slice(0, 12));
              const emNick = (same && prev.nick) ? prev.nick : (email.split('@')[0].slice(0, 16) || prov.nick);
              account = Object.assign({}, same ? prev : { boundAt: Date.now() }, {
                uid: emUid, nick: emNick, provider: 'email', email: email, lastLoginAt: Date.now(), demo: true
              });
            } else {
              account = prev
                ? Object.assign({}, prev, { nick: nick, lastLoginAt: Date.now() })
                : { uid: uid, nick: nick, provider: prov.id, boundAt: Date.now(), lastLoginAt: Date.now(), demo: true };
            }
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
