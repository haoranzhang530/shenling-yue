/* =========================================================
   设置中心（流水 实现）
   路由 #/settings 与 #/settings/:panel
   - 开关：始终全屏展示对话 / 智能体主动发消息 / 自动播放对话语音 / 播放聊天音乐 /
           对话中允许触发时刻 / 个性化推荐服务
   - 子面板：智能体故事共创权限管理 / 创作者权益 / 黑名单管理 / 消息漫游（60 天）/
             系统权限 / 密码绑定 / 绑定手机号 / 实名认证 / 缓存空间 /
             反馈与帮助 / 反馈邮箱 / 关于应用 / 注销账号 / 退出登录（登录门）
   - 对外提供：SY.account / SY.blacklist / SY.moments / SY.chatMusic / SY.cache
   ※ 账号安全（密码 / 手机号 / 实名）均为本机演示实现，不连接任何真实账号或核验服务
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const FEEDBACK_EMAIL = 'haoran.zhang530@gmail.com';
  const APP_VERSION = (window.SY && SY.versionInfo && SY.versionInfo.version) || '1.4.0';
  const APP_BUILD = (window.SY && SY.versionInfo && SY.versionInfo.build) || '2026.12.19';
  const ROAMING_DAYS = 60;
  const DAY = 86400000;

  /* =========================================================
     通用小工具
     ========================================================= */
  const IC = {
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>',
    brand: '<img src="css/brand-icon.svg" width="62" height="62" alt="">'
  };
  function esc(s) { return U.esc(s); }
  function fmtDate(ts) { const d = new Date(ts); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); }
  function fmtBytes(n) { n = Number(n) || 0; if (n < 1024) return n + ' B'; if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'; return (n / 1024 / 1024).toFixed(2) + ' MB'; }
  function fmtTime(ts) { const d = new Date(ts); return fmtDate(ts) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  /* =========================================================
     账号安全（本机演示）
     ========================================================= */
  function hashPwd(pwd, salt) {
    let out = '';
    let seed = String(salt) + '|' + String(pwd);
    for (let i = 0; i < 6; i++) {
      seed = 'sy|' + i + '|' + seed + '|' + salt + '|' + String(pwd).length;
      out += U.hashStr(seed).toString(16).padStart(8, '0');
    }
    return out;
  }
  function getSec() {
    const raw = S.get('security', null);
    const v = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    return {
      password: (v.password && v.password.hash) ? v.password : null,
      phone: (v.phone && v.phone.number) ? v.phone : null,
      realname: (v.realname && v.realname.verifiedAt) ? v.realname : null
    };
  }
  function saveSec(next) {
    S.set('security', next);
    SY.emit('security:change', next);
    return next;
  }
  function maskPhone(p) { p = String(p || ''); return p.length >= 7 ? (p.slice(0, 3) + '****' + p.slice(-4)) : p; }
  function maskName(n) { const a = Array.from(String(n || '')); return a.length <= 1 ? (a[0] || '') + '*' : a[0] + '*'.repeat(a.length - 1); }
  function maskId(id) { id = String(id || ''); return id.length >= 8 ? id.slice(0, 3) + '*'.repeat(id.length - 7) + id.slice(-4) : id; }
  function validPhone(p) { return /^1[3-9]\d{9}$/.test(String(p || '').trim()); }
  function validIdCard(id) {
    id = String(id || '').trim().toUpperCase();
    if (!/^\d{17}[\dX]$/.test(id)) return false;
    const y = Number(id.slice(6, 10)), m = Number(id.slice(10, 12)), d = Number(id.slice(12, 14));
    if (y < 1900 || y > new Date().getFullYear() || m < 1 || m > 12 || d < 1 || d > 31) return false;
    const w = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const map = '10X98765432';
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += Number(id[i]) * w[i];
    return map[sum % 11] === id[17];
  }
  function validPassword(p) { return typeof p === 'string' && p.length >= 6 && p.length <= 40; }

  function isLoggedIn() {
    const s = S.get('session', null);
    return !s || s.loggedIn !== false;
  }
  function setSession(loggedIn) {
    S.set('session', { loggedIn: !!loggedIn, at: Date.now() });
    SY.emit('session:change', { loggedIn: !!loggedIn });
  }

  /* =========================================================
     黑名单
     ========================================================= */
  function blList() {
    const raw = S.get('blacklist', []);
    return Array.isArray(raw) ? raw.filter(x => x && typeof x === 'object' && x.name) : [];
  }
  function blIsBlocked(agent) {
    if (!agent) return false;
    const list = blList();
    if (!list.length) return false;
    const creator = String(agent.creator || '').trim();
    const name = String(agent.name || '').trim();
    return list.some(b => {
      const n = String(b.name || '').trim();
      return n && (n === creator || n === name || n === agent.id);
    });
  }
  function blAdd(name, reason) {
    const n = String(name || '').trim().slice(0, 30);
    if (!n) return { ok: false, error: '请填写要拉黑的创作者名或智能体名' };
    if (n === S.profile().name) return { ok: false, error: '不能拉黑自己' };
    const list = blList();
    if (list.some(b => b.name === n)) return { ok: false, error: '该名称已在黑名单中' };
    const item = { id: U.uid('bl'), name: n, reason: String(reason || '').trim().slice(0, 40) || '未填写原因', ts: Date.now() };
    list.unshift(item);
    S.set('blacklist', list.slice(0, 100));
    SY.emit('blacklist:change', item);
    return { ok: true, item };
  }
  function blRemove(id) {
    S.set('blacklist', blList().filter(b => b.id !== id));
    SY.emit('blacklist:change', { id, removed: true });
  }

  /* =========================================================
     时刻（Moments）
     ========================================================= */
  function momentList() {
    const raw = S.get('moments', []);
    return Array.isArray(raw) ? raw.filter(x => x && typeof x === 'object' && x.title) : [];
  }
  const MOMENT_RULES = [
    { key: 'birthday', rx: /生日快乐|生日/, title: '生辰时刻', desc: '烛火与愿望都已备好——愿这一岁，万事胜意。', icon: '🎂' },
    { key: 'goodnight', rx: /晚安|好梦/, title: '入梦时刻', desc: '夜色替你合上书页，今天的疲惫到此为止。', icon: '🌙' },
    { key: 'heartbeat', rx: /喜欢你|爱你|想你/, title: '心动时刻', desc: '有一句话被认真接住了，它会在记忆里亮很久。', icon: '💗' },
    { key: 'thanks', rx: /谢谢|感谢/, title: '谢意时刻', desc: '一句谢谢，被轻轻收进了今天的故事里。', icon: '💫' },
    { key: 'farewell', rx: /再见|拜拜|下次见/, title: '暂别时刻', desc: '每一次告别，都是下一次重逢的伏笔。', icon: '🍃' }
  ];
  function momentsTryTrigger(agent, text, userTurns) {
    if (!agent || S.settings().triggerMoments === false) return null;
    const all = momentList();
    const t = String(text || '');
    let hit = null;
    for (let i = 0; i < MOMENT_RULES.length; i++) {
      const r = MOMENT_RULES[i];
      if (r.rx.test(t) && !all.some(m => m.agentId === agent.id && m.key === r.key)) { hit = r; break; }
    }
    if (!hit && userTurns > 0 && userTurns % 5 === 0) {
      const key = 'bond-' + userTurns;
      if (!all.some(m => m.agentId === agent.id && m.key === key)) {
        hit = { key: key, title: '羁绊时刻', desc: '这是你们的第 ' + userTurns + ' 次对话，故事正在变厚。', icon: '🪢' };
      }
    }
    if (!hit) return null;
    const mo = { id: U.uid('mo'), agentId: agent.id, agentName: agent.name, key: hit.key, title: hit.title, desc: hit.desc, icon: hit.icon, ts: Date.now() };
    all.unshift(mo);
    S.set('moments', all.slice(0, 100));
    SY.emit('moments:change', mo);
    return mo;
  }

  /* =========================================================
     聊天音乐（WebAudio 柔和氛围垫，无外部音频资源）
     ========================================================= */
  let actx = null, master = null, musicNodes = [], musicOn = false;
  function musicSupported() { return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext); }
  function musicStart() {
    if (S.settings().chatMusic === false) return false;
    if (musicOn) return true;
    if (!musicSupported()) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') { try { const p = actx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
      master = actx.createGain();
      master.gain.setValueAtTime(0.0001, actx.currentTime);
      master.connect(actx.destination);
      try { master.gain.linearRampToValueAtTime(0.032, actx.currentTime + 2.4); } catch (e) { master.gain.value = 0.03; }
      const freqs = [146.83, 220.0, 293.66, 369.99];
      musicNodes = freqs.map((f, i) => {
        const o = actx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f;
        const g = actx.createGain(); g.gain.value = 0.22 / (i + 1);
        const lfo = actx.createOscillator(); lfo.frequency.value = 0.06 + i * 0.03;
        const lg = actx.createGain(); lg.gain.value = 0.07;
        try { lfo.connect(lg); lg.connect(g.gain); lfo.start(); } catch (e) {}
        o.connect(g); g.connect(master); o.start();
        return { o: o, g: g, lfo: lfo };
      });
      musicOn = true;
    } catch (e) { musicOn = false; }
    return musicOn;
  }
  function musicStop() {
    if (!musicOn && !musicNodes.length) return;
    musicOn = false;
    try {
      if (actx && master) {
        master.gain.cancelScheduledValues(actx.currentTime);
        master.gain.setTargetAtTime(0.0001, actx.currentTime, 0.18);
      }
    } catch (e) {}
    musicNodes.forEach(n => { try { n.o.stop(actx.currentTime + 0.6); n.lfo.stop(actx.currentTime + 0.6); } catch (e) {} });
    musicNodes = [];
  }

  /* =========================================================
     缓存（清理缓存保留聊天记录）
     ========================================================= */
  function cacheKeys() {
    try { return Object.keys(localStorage).filter(k => k.indexOf('sy_cache_') === 0); } catch (e) { return []; }
  }
  function cacheSize() {
    let n = 0;
    try { cacheKeys().forEach(k => { n += (k.length + (localStorage.getItem(k) || '').length) * 2; }); } catch (e) {}
    return n;
  }
  function cachePut(key, val) {
    try { localStorage.setItem('sy_cache_' + key, JSON.stringify(Object.assign({ ts: Date.now() }, val || {}))); } catch (e) {}
  }
  function convStats() {
    const all = S.conversations();
    const ids = Object.keys(all);
    let msgs = 0;
    ids.forEach(id => { const c = all[id]; if (c && Array.isArray(c.messages)) msgs += c.messages.length; });
    return { conversations: ids.length, messages: msgs };
  }
  function cacheClear() {
    const before = JSON.stringify(S.get('conversations', {}));
    const freed = cacheSize();
    cacheKeys().forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    try { if (window.caches && typeof window.caches.keys === 'function') { window.caches.keys().then(ks => ks.forEach(k => window.caches.delete(k))).catch(() => {}); } } catch (e) {}
    const after = JSON.stringify(S.get('conversations', {}));
    const st = convStats();
    return { freed: freed, intact: before === after, conversations: st.conversations, messages: st.messages };
  }

  /* =========================================================
     消息漫游（60 天）
     ========================================================= */
  function roamDays() {
    return (window.SY && SY.membership && typeof SY.membership.roamingDays === 'function') ? SY.membership.roamingDays() : ROAMING_DAYS;
  }
  function roamCutoff() { return Date.now() - roamDays() * DAY; }
  function roamStats() {
    const all = S.conversations();
    const cutoff = roamCutoff();
    let total = 0, inside = 0, old = 0;
    const rows = [];
    Object.keys(all).forEach(id => {
      const c = all[id]; if (!c || !Array.isArray(c.messages)) return;
      let t = 0, i = 0, o = 0, oldest = Infinity;
      c.messages.forEach(m => {
        const ts = Number(m && m.ts) || 0;
        if (msgRoleCountable(m)) { t++; if (ts >= cutoff) i++; else o++; if (ts && ts < oldest) oldest = ts; }
      });
      total += t; inside += i; old += o;
      rows.push({ id: id, agent: S.getAgent(id) || { id: id, name: (c && c.agentName) || '未知智能体', category: '原创角色' }, total: t, inside: i, old: o, oldest: oldest === Infinity ? 0 : oldest });
    });
    rows.sort((a, b) => (b.inside - a.inside) || (b.total - a.total));
    return { total: total, inside: inside, old: old, rows: rows };
  }
  function msgRoleCountable(m) { return m && (m.role === 'user' || m.role === 'assistant' || m.role === 'moment'); }
  function roamPrune() {
    const all = Object.assign({}, S.conversations());
    const cutoff = roamCutoff();
    let removed = 0;
    Object.keys(all).forEach(id => {
      const c = all[id]; if (!c || !Array.isArray(c.messages)) return;
      const kept = c.messages.filter(m => !(msgRoleCountable(m) && (Number(m.ts) || 0) < cutoff));
      if (kept.length !== c.messages.length) {
        removed += c.messages.length - kept.length;
        all[id] = Object.assign({}, c, { messages: kept.length ? kept : c.messages.slice(-1), updatedAt: Date.now() });
      }
    });
    if (removed > 0) { S.set('conversations', all); SY.emit('conversations:change', { source: 'roaming' }); }
    return removed;
  }

  /* =========================================================
     URL 小工具（反馈邮件 mailto 与复制）
     ========================================================= */
  function copyText(text, okMsg) {
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove();
        SY.ui.toast(ok ? (okMsg || '已复制') : '复制失败，请手动复制', ok ? 'success' : 'error');
      } catch (e) { SY.ui.toast('复制失败，请手动复制', 'error'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => SY.ui.toast(okMsg || '已复制', 'success'), fallback);
    else fallback();
  }
  function feedbackMailto(type, content, contact) {
    const subject = '[Shenling Yue反馈] ' + (type || '其他');
    let body = String(content || '') + '\n\n——\n来自：《Shenling Yue》v' + APP_VERSION + '（Build ' + APP_BUILD + '）';
    if (contact) body += '\n联系方式：' + contact;
    return 'mailto:' + FEEDBACK_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  /* =========================================================
     登录门（退出登录 / 注销后）
     ========================================================= */
  let gateEl = null;
  function gateOpen(message) {
    gateClose();
    if (!document.body) return;
    const sec = getSec();
    const p = S.profile();
    const modes = [];
    if (sec.password) modes.push('password');
    if (sec.phone) modes.push('code');
    if (!modes.length) modes.push('nickname');
    let mode = modes[0];
    let sentCode = '';
    let sentPhone = '';
    const el = document.createElement('div');
    el.className = 'gate'; el.id = 'sy-gate';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '登录');
    document.body.appendChild(el);
    gateEl = el;

    function paint() {
      const hasTabs = modes.length > 1;
      let hint = message || (sec.password || sec.phone ? '为保护你的账号，请完成验证后继续。' : '输入一个昵称，即可开始新的旅程。');
      let form = '';
      if (mode === 'password') {
        form = `<div class="field"><label for="gate-pwd">登录密码</label><input class="input" id="gate-pwd" type="password" autocomplete="current-password" maxlength="40" placeholder="请输入已绑定的密码"></div>
          <div class="st-err" id="gate-err" role="alert"></div>
          <button class="btn btn-primary btn-block btn-lg" id="gate-submit" type="button">验证并进入</button>
          <div class="gate-alt"><button type="button" id="gate-forgot">忘记密码？</button></div>`;
      } else if (mode === 'code') {
        form = `<div class="field"><label for="gate-phone">已绑定手机号</label><input class="input" id="gate-phone" type="text" value="${esc(maskPhone(sec.phone.number))}" readonly aria-label="已绑定手机号"></div>
          <div class="field"><label for="gate-code">短信验证码</label><div class="st-inline"><input class="input" id="gate-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code"><button class="btn btn-ghost" id="gate-send" type="button">获取验证码</button></div></div>
          <div class="st-code-hint ${sentCode ? '' : 'hidden'}" id="gate-code-hint"></div>
          <div class="st-err" id="gate-err" role="alert"></div>
          <button class="btn btn-primary btn-block btn-lg" id="gate-submit" type="button">验证并进入</button>
          <div class="gate-alt">验证码仅用于本机演示，不会发送真实短信</div>`;
      } else if (mode === 'phonebind') {
        form = `<div class="field"><label for="gate-newphone">手机号</label><input class="input" id="gate-newphone" type="tel" inputmode="numeric" maxlength="11" placeholder="11 位手机号" autocomplete="tel"></div>
          <div class="field"><label for="gate-code">短信验证码</label><div class="st-inline"><input class="input" id="gate-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code"><button class="btn btn-ghost" id="gate-send" type="button">获取验证码</button></div></div>
          <div class="st-code-hint hidden" id="gate-code-hint"></div>
          <div class="st-err" id="gate-err" role="alert"></div>
          <button class="btn btn-primary btn-block btn-lg" id="gate-submit" type="button">验证并登录</button>
          <div class="gate-alt"><button type="button" id="gate-back">返回其他登录方式</button> · 演示验证码，不会发送真实短信</div>`;
      } else {
        form = `<div class="field"><label for="gate-nick">旅人昵称</label><input class="input" id="gate-nick" type="text" maxlength="16" value="${esc(p.name || '云游客')}" placeholder="给自己起个名字"></div>
          <div class="st-err" id="gate-err" role="alert"></div>
          <button class="btn btn-primary btn-block btn-lg" id="gate-submit" type="button">进入Shenling Yue</button>
          <div class="gate-alt">数据只保存在本机浏览器；绑定密码 / 手机号后可开启账号安全验证</div>`;
      }
      const oauthBlock = (window.SY && SY.oauth) ? `<div class="gate-oauth">
        <div class="gate-oauth-title"><span>其他登录方式</span></div>
        <div class="gate-oauth-row">${SY.oauth.providers().map(pr => `<button type="button" class="oauth-btn oauth-${pr.id}" style="--oauth:${esc(pr.accent)}" data-oauth-login="${pr.id}" aria-label="使用${esc(pr.name)}授权登录（演示）"><span class="oauth-ico">${pr.icon}</span><b>${esc(pr.name)}</b></button>`).join('')}<button type="button" class="oauth-btn oauth-phone" data-phone-login="1" aria-label="使用手机号登录（演示验证码）"><span class="oauth-ico">${IC.phone}</span><b>手机号</b></button></div>
        <div class="gate-oauth-note">第三方登录均为本机演示授权，不连接真实平台；手机号为演示验证码，不发送短信</div>
      </div>` : '';
      el.innerHTML = `<div class="gate-card">
        <div class="gate-brand"><span class="logo">${IC.brand}</span><h2>Shenling Yue</h2><p>${esc(hint)}</p></div>
        ${hasTabs ? `<div class="gate-tabs" role="tablist" aria-label="登录方式">${modes.map(m => `<button type="button" data-mode="${m}" class="${m === mode ? 'active' : ''}" role="tab" aria-selected="${m === mode}">${m === 'password' ? '密码登录' : '手机号验证码'}</button>`).join('')}</div>` : ''}
        ${form}
        ${oauthBlock}
      </div>`;
      bind();
    }
    function bind() {
      const err = U.query('#gate-err', el);
      const showErr = m => { if (err) err.textContent = m; };
      U.queryAll('[data-mode]', el).forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; paint(); focusFirst(); }));
      const forgot = U.query('#gate-forgot', el);
      if (forgot) forgot.addEventListener('click', () => {
        if (sec.phone) { mode = 'code'; paint(); focusFirst(); return; }
        SY.ui.confirm({ title: '重置本机密码？', message: '当前没有绑定手机号，无法接收验证码。重置将清除本机密码（演示），聊天记录与资料不受影响。', okText: '重置密码' }).then(ok => {
          if (!ok) return;
          const s = getSec(); s.password = null; saveSec(s);
          mode = sec.phone ? 'code' : 'nickname'; paint(); focusFirst();
          SY.ui.toast('已重置本机密码，请重新进入', 'success');
        });
      });
      const phoneLoginBtn = U.query('[data-phone-login]', el);
      if (phoneLoginBtn) phoneLoginBtn.addEventListener('click', () => {
        if (sec.phone) { mode = 'code'; }
        else { sentCode = ''; sentPhone = ''; mode = 'phonebind'; }
        paint(); focusFirst();
      });
      const gateBack = U.query('#gate-back', el);
      if (gateBack) gateBack.addEventListener('click', () => { sentCode = ''; sentPhone = ''; mode = modes[0]; paint(); focusFirst(); });
      const send = U.query('#gate-send', el);
      if (send) send.addEventListener('click', () => {
        let targetPhone = sec.phone ? sec.phone.number : '';
        if (mode === 'phonebind') {
          const ph = ((U.query('#gate-newphone', el) || {}).value || '').trim();
          const e0 = U.query('#gate-err', el);
          if (!validPhone(ph)) { if (e0) e0.textContent = '请输入正确的 11 位手机号'; return; }
          if (e0) e0.textContent = '';
          targetPhone = ph;
        }
        sentPhone = targetPhone;
        sentCode = String(Math.floor(100000 + Math.random() * 900000));
        const hint = U.query('#gate-code-hint', el);
        if (hint) { hint.classList.remove('hidden'); hint.innerHTML = '演示验证码：<b>' + sentCode + '</b>（仅本机演示，不会发送真实短信）'; }
        SY.ui.toast('验证码已生成（演示）', 'success');
        const inp = U.query('#gate-code', el); if (inp) inp.focus();
      });
      const submit = U.query('#gate-submit', el);
      if (submit) submit.addEventListener('click', doSubmit);
      U.queryAll('[data-oauth-login]', el).forEach(b => b.addEventListener('click', () => {
        if (!SY.oauth) return;
        SY.oauth.authorize(b.dataset.oauthLogin, { purpose: 'login' }).then(r => {
          if (!r || !r.ok) return;
          completeOauthLogin(r.provider, r.account);
        });
      }));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' && !(e.target && e.target.closest && e.target.closest('[data-oauth-login],[data-phone-login],#gate-back,[data-mode]'))) { e.preventDefault(); doSubmit(); } });
    }
    function doSubmit() {
      const err = U.query('#gate-err', el);
      const showErr = m => { if (err) err.textContent = m; };
      if (mode === 'password') {
        const v = (U.query('#gate-pwd', el) || {}).value || '';
        const cur = getSec();
        if (!cur.password || hashPwd(v, cur.password.salt) !== cur.password.hash) { showErr('密码不正确，请重试'); return; }
      } else if (mode === 'code') {
        const v = ((U.query('#gate-code', el) || {}).value || '').trim();
        if (!sentCode) { showErr('请先点击「获取验证码」'); return; }
        if (v !== sentCode) { showErr('验证码不正确，请核对演示验证码'); return; }
      } else if (mode === 'phonebind') {
        const ph = ((U.query('#gate-newphone', el) || {}).value || '').trim();
        const v = ((U.query('#gate-code', el) || {}).value || '').trim();
        if (!validPhone(ph)) { showErr('请输入正确的 11 位手机号'); return; }
        if (!sentCode || sentPhone !== ph) { showErr('请先为这个手机号获取验证码'); return; }
        if (v !== sentCode) { showErr('验证码不正确，请核对演示验证码'); return; }
        const s = getSec(); s.phone = { number: ph, at: Date.now() }; saveSec(s);
        setSession(true);
        gateClose();
        SY.ui.toast('手机号已绑定并登录（演示）· 欢迎，' + S.profile().name, 'success', 2600);
        try { if (SY.router && SY.router.refresh) SY.router.refresh(); } catch (e) {}
        SY.emit('route:change', SY.router.current());
        return;
      } else {
        const nick = ((U.query('#gate-nick', el) || {}).value || '').trim();
        if (!nick) { showErr('请填写一个昵称'); return; }
        S.saveProfile({ name: nick });
      }
      setSession(true);
      gateClose();
      SY.ui.toast('欢迎回来，' + S.profile().name, 'success');
      try { if (SY.router && SY.router.refresh) SY.router.refresh(); } catch (e) {}
      SY.emit('route:change', SY.router.current());
    }
    function focusFirst() {
      const target = U.query('input:not([readonly])', el) || U.query('button', el);
      if (target) { try { target.focus({ preventScroll: true }); } catch (e) {} }
    }
    paint();
    focusFirst();
  }
  function gateClose() { if (gateEl) { gateEl.remove(); gateEl = null; } }
  function ensureGate() {
    if (isLoggedIn()) { gateClose(); return; }
    if (!gateEl) gateOpen();
  }
  function completeOauthLogin(provider, account) {
    const prov = provider || { id: '', name: '第三方' };
    const p = S.profile();
    if (!p.name || p.name === '云游客') S.saveProfile({ name: account.nick });
    S.set('last_login', { method: 'oauth', provider: prov.id, at: Date.now() });
    setSession(true);
    gateClose();
    SY.ui.toast('已通过' + prov.name + '授权登录（演示）· 欢迎，' + S.profile().name, 'success', 2600);
    try { if (SY.router && SY.router.refresh) SY.router.refresh(); } catch (e) {}
    SY.emit('route:change', SY.router.current());
  }

  /* =========================================================
     设置页渲染
     ========================================================= */
  const SWITCHES = [
    { key: 'fullscreenChat', label: '始终全屏展示对话', on: '已开启：进入对话页时全屏沉浸展示', off: '已关闭：对话页将保留侧栏 / 底栏布局' },
    { key: 'proactiveMsg', label: '智能体主动发消息', on: '已开启：智能体会在久未联系或空闲时主动发来消息', off: '已关闭：仅在你发言后回复' },
    { key: 'tts', label: '自动播放对话语音', on: '已开启：收到回复后自动朗读', off: '已关闭：不自动朗读，可手动点「朗读」' },
    { key: 'chatMusic', label: '播放聊天音乐', on: '已开启：进入对话后播放轻柔氛围音乐', off: '已关闭：对话页保持安静' },
    { key: 'triggerMoments', label: '对话中允许触发时刻', on: '已开启：特定话语或里程碑会触发专属「时刻」', off: '已关闭：对话中不再触发时刻' },
    { key: 'personalizedRec', label: '个性化推荐服务', on: '已开启：首页将根据你的收藏与对话偏好排序和推荐', off: '已关闭：首页按默认顺序展示' }
  ];

  function switchRow(sw, st) {
    const on = sw.key === 'tts' ? (st.tts !== false) : (st[sw.key] !== false);
    return `<div class="st-row">
      <label class="st-main st-label" for="sw-${sw.key}" style="cursor:pointer">${esc(sw.label)}</label>
      <label class="st-switch"><input id="sw-${sw.key}" type="checkbox" role="switch" data-setting="${sw.key}" ${on ? 'checked' : ''} aria-label="${esc(sw.label)}"><span class="track"></span></label>
    </div>`;
  }

  function mainListHtml() {
    const st = S.settings();
    const sec = getSec();
    const oauthBound = (window.SY && SY.oauth && SY.oauth.boundList) ? SY.oauth.boundList().length : 0;
    const pwdVal = sec.password ? '<span class="st-val ok">已绑定</span>' : '<span class="st-val">未绑定</span>';
    const phoneVal = sec.phone ? `<span class="st-val ok">${esc(maskPhone(sec.phone.number))}</span>` : '<span class="st-val">未绑定</span>';
    const rnVal = sec.realname ? '<span class="st-val ok">已认证</span>' : '<span class="st-val">未认证</span>';
    return `
      <div class="st-group" role="group" aria-label="对话与互动">
        ${SWITCHES.slice(0, 5).map(sw => switchRow(sw, st)).join('')}
      </div>
      <div class="st-group" role="group" aria-label="推荐与共创">
        ${switchRow(SWITCHES[5], st)}
        <a class="st-row" href="#/settings/co-create"><span class="st-main st-label">智能体故事共创权限管理</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/creator"><span class="st-main st-label">创作者权益</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/blacklist"><span class="st-main st-label">黑名单管理</span>${blList().length ? `<span class="st-val">${blList().length} 人</span>` : ''}<span class="st-chev">${IC.chev}</span></a>
      </div>
      <div class="st-group" role="group" aria-label="消息漫游">
        <a class="st-row" href="#/settings/roaming"><span class="st-main st-label">消息漫游</span><span class="st-val"><span class="st-badge-new">New</span>${roamDays()}天</span><span class="st-chev">${IC.chev}</span></a>
      </div>
      <div class="st-group" role="group" aria-label="账号与存储">
        <a class="st-row" href="#/settings/permissions"><span class="st-main st-label">系统权限</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/password"><span class="st-main st-label">密码绑定</span>${pwdVal}<span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/phone"><span class="st-main st-label">绑定手机号</span>${phoneVal}<span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/realname"><span class="st-main st-label">实名认证</span>${rnVal}<span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/oauth"><span class="st-main st-label">第三方账号</span><span class="st-val${oauthBound ? ' ok' : ''}">${oauthBound ? '已绑定 ' + oauthBound + ' 个' : '未绑定'}</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/cache"><span class="st-main"><span class="st-label">缓存空间</span><span class="st-subtxt">清理应用缓存，不会清理聊天记录</span></span><span class="st-val">${esc(fmtBytes(cacheSize()))}</span><span class="st-chev">${IC.chev}</span></a>
      </div>
      <div class="st-group" role="group" aria-label="帮助与关于">
        <a class="st-row" href="#/settings/help"><span class="st-main st-label">反馈与帮助</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/email"><span class="st-main st-label">反馈邮箱</span><span class="st-val">${esc(FEEDBACK_EMAIL)}</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/about"><span class="st-main st-label">关于应用</span><span class="st-val">v${APP_VERSION}</span><span class="st-chev">${IC.chev}</span></a>
        <a class="st-row" href="#/settings/close"><span class="st-main st-label">注销账号</span><span class="st-chev">${IC.chev}</span></a>
      </div>
      <button class="st-logout" type="button" id="st-logout">退出登录</button>
      <div class="st-ver">v${APP_VERSION} · Build ${APP_BUILD} · 设置中心更新</div>`;
  }

  /* ---------- 子面板：故事共创权限 ---------- */
  function panelCoCreate() {
    const st = S.settings();
    const policy = st.storyCoCreate || 'all';
    const mine = S.customAgents();
    const reqs = Array.isArray(S.get('coCreateRequests', [])) ? S.get('coCreateRequests', []) : [];
    const radios = [
      ['all', '所有旅人可申请', '任何旅人都可以申请为你的公开智能体续写故事或发起共创。'],
      ['fav', '仅收藏过我作品的旅人', '只有收藏过你任意公开作品的旅人，才能发起故事共创申请。'],
      ['self', '仅自己（不对外开放）', '关闭他人对你公开智能体的故事共创与续写申请，仅自己可编辑。']
    ];
    return `
      <div class="st-card">
        <h2>谁可以申请与你的智能体共创故事</h2>
        <p class="st-hint">控制其他旅人能否为你公开发布的智能体续写剧情、发起故事共创申请。被拉黑的创作者不在可申请范围内；申请需经你同意后才会生效。</p>
        <div class="st-radio-list" role="radiogroup" aria-label="故事共创权限">
          ${radios.map(r => `<label class="st-radio"><input type="radio" name="cocreate-policy" value="${r[0]}" ${policy === r[0] ? 'checked' : ''}><span class="dot"></span><span class="st-radio-txt"><b>${r[1]}</b><span>${r[2]}</span></span></label>`).join('')}
        </div>
      </div>
      <div class="st-card">
        <h2>我的智能体（逐个开放 / 关闭）</h2>
        ${mine.length ? `<div class="st-list">${mine.map(a => {
          const allow = a.allowCoCreate !== false;
          return `<div class="st-item" data-agent="${esc(a.id)}">
            <img class="st-ico-av" src="${SY.avatar.uri(a)}" width="40" height="40" alt="">
            <div class="grow"><div class="t">${esc(a.name)} <span class="st-status ${a.published ? 'ok' : 'off'}">${a.published ? '已发布' : '草稿'}</span></div><div class="d">${allow ? '已开放故事共创' : '未开放故事共创'}${policy === 'self' ? '（全局为「仅自己」时不生效）' : ''}</div></div>
            <div class="st-item-right"><label class="st-switch"><input type="checkbox" data-cocreate-agent="${esc(a.id)}" ${allow ? 'checked' : ''} aria-label="开放「${esc(a.name)}」的故事共创"><span class="track"></span></label></div>
          </div>`;
        }).join('')}</div>` : `<div class="st-empty">你还没有自建智能体。前往工坊创建并发布后，可以在这里逐个设置故事共创权限。</div>`}
      </div>
      <div class="st-card">
        <h2>故事共创申请</h2>
        <p class="st-hint">收到申请后由你决定是否同意；同意后对方可在授权范围内续写，不会改动你的原始设定。</p>
        <div class="st-list" id="st-cocreate-reqs">
          ${reqs.length ? reqs.map(r => `<div class="st-item" data-req="${esc(r.id)}">
            <div class="grow"><div class="t">${esc(r.from || '一位旅人')} 申请共创《${esc(r.agentName || '智能体')}》</div><div class="d">${esc(r.note || '想接着你的故事继续写下去。')} · ${U.timeAgo(r.ts)}</div></div>
            <div class="st-item-right"><button class="btn btn-primary btn-sm" type="button" data-req-act="approve" data-id="${esc(r.id)}">同意</button><button class="btn btn-ghost btn-sm" type="button" data-req-act="reject" data-id="${esc(r.id)}">拒绝</button></div>
          </div>`).join('') : '<div class="st-empty">暂无新的共创申请。</div>'}
        </div>
        <div class="st-actions"><button class="btn btn-ghost btn-sm" type="button" id="st-mock-req">模拟收到一条申请（演示）</button></div>
      </div>`;
  }

  /* ---------- 子面板：创作者权益 ---------- */
  function creatorData() {
    const mine = S.customAgents();
    const pub = mine.filter(a => a.published);
    const all = S.allAgents();
    const mineIds = {};
    mine.forEach(a => { mineIds[a.id] = 1; });
    const remixes = all.filter(a => a.sourceAgentId && mineIds[a.sourceAgentId]).length;
    const likes = pub.reduce((n, a) => n + (Number(a.likes) || 0), 0);
    const chats = pub.reduce((n, a) => n + (Number(a.chats) || 0), 0);
    const score = pub.length * 15 + remixes * 10 + Math.floor(likes / 20) + Math.floor(chats / 100);
    const tiers = [
      { name: '初露锋芒', ico: '✦', cls: 'g1', min: 0, next: 15, desc: '刚刚启程的创作者' },
      { name: '新锐共创者', ico: '✧', cls: '', min: 15, next: 45, desc: '已有作品获得关注' },
      { name: '人气创作者', ico: '✦', cls: '', min: 45, next: 100, desc: '作品被反复邂逅与改编' },
      { name: '共创大师', ico: '♛', cls: 'g3', min: 100, next: null, desc: '社区里熠熠生辉的名字' }
    ];
    let idx = 0;
    for (let i = 0; i < tiers.length; i++) if (score >= tiers[i].min) idx = i;
    const cur = tiers[idx];
    const pct = cur.next == null ? 100 : Math.min(96, Math.max(6, Math.round((score - cur.min) / (cur.next - cur.min) * 100)));
    return { mine: mine, pub: pub, remixes: remixes, likes: likes, chats: chats, score: score, tier: cur, next: tiers[idx + 1] || null, pct: pct, tiers: tiers, idx: idx };
  }
  function panelCreator() {
    const d = creatorData();
    const perks = [
      ['创作者徽章', '作品与个人主页展示创作者身份标识', 0],
      ['作品优先展示', '新发布作品获得更高的首页邂逅权重', 1],
      ['月石分成（演示）', '作品被改编 / 收到赞赏时按比例发放月石（演示数据）', 2],
      ['新功能优先体验', '优先体验工坊与对话的新能力', 2],
      ['年度共创纪念', '受邀参与年度共创企划与纪念册', 3]
    ];
    const payouts = Array.isArray(S.get('creatorPayouts', [])) ? S.get('creatorPayouts', []) : [];
    return `
      <div class="st-card">
        <div class="st-creator-hero">
          <span class="st-creator-grade ${d.tier.cls}" aria-hidden="true">${d.tier.ico}</span>
          <div class="grow">
            <div class="st-creator-name">${esc(d.tier.name)}</div>
            <div class="st-creator-sub">${esc(d.tier.desc)} · 创作力 ${d.score}</div>
          </div>
          <span class="st-status ${d.idx >= 2 ? 'ok' : 'warn'}">Lv.${d.idx + 1}</span>
        </div>
        <div class="st-progress" role="progressbar" aria-label="升级进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.pct}"><i style="width:${d.pct}%"></i></div>
        <div class="st-hint">${d.next ? '距离「' + esc(d.next.name) + '」还需 ' + Math.max(0, (d.next.min - d.score)) + ' 创作力（发布作品、获得收藏 / 对话 / 改编均可增长）' : '已达最高等级，感谢你为社区带来的故事。'}</div>
        <div class="st-stats-grid">
          <div class="st-stat"><b>${d.pub.length}</b><span>已发布作品</span></div>
          <div class="st-stat"><b>${U.formatNum(d.likes)}</b><span>作品获赞</span></div>
          <div class="st-stat"><b>${U.formatNum(d.chats)}</b><span>作品对话</span></div>
          <div class="st-stat"><b>${d.remixes}</b><span>被改编次数</span></div>
        </div>
      </div>
      <div class="st-card">
        <h2>创作者权益</h2>
        <div class="st-perk-list">
          ${perks.map(p => { const ok = d.idx >= p[2]; return `<div class="st-perk ${ok ? '' : 'locked'}"><span class="ck">${ok ? '✓' : '·'}</span><span><b>${esc(p[0])}</b> · ${esc(p[1])}${ok ? '' : '（' + esc(d.tiers[Math.min(p[2], d.tiers.length - 1)].name) + '解锁）'}</span></div>`; }).join('')}
        </div>
        <div class="st-hint" style="margin-top:10px">说明：创作者权益为本机演示数据，不涉及真实资金结算；发布更多原创智能体即可提升等级。</div>
      </div>
      <div class="st-card">
        <h2>权益分发记录</h2>
        ${payouts.length ? `<div class="st-list">${payouts.map(x => `<div class="st-item"><div class="grow"><div class="t">${esc(x.title || '权益发放')}</div><div class="d">${esc(fmtTime(x.ts))} · ${esc(x.note || '')}</div></div><div class="st-item-right"><span class="st-status ok">已发放</span></div></div>`).join('')}</div>` : '<div class="st-empty">暂无权益分发记录。发布作品并达到相应等级后，权益会自动记录在这里。</div>'}
      </div>`;
  }

  /* ---------- 子面板：黑名单 ---------- */
  function panelBlacklist() {
    const list = blList();
    const reasons = ['不友善 / 骚扰', '抄袭 / 盗用设定', '恶意刷屏', '其他'];
    return `
      <div class="st-card">
        <h2>拉黑创作者或智能体</h2>
        <p class="st-hint">被拉黑的创作者 / 智能体不会出现在你的首页与「随机邂逅」推荐中，也无法向你发起故事共创申请。拉黑仅在本机生效。</p>
        <div class="st-form" style="margin-top:10px">
          <div class="field"><label for="bl-name">创作者名或智能体名</label><input class="input" id="bl-name" maxlength="30" placeholder="例如：青梧观主 / 青梧" autocomplete="off"></div>
          <div class="field"><label for="bl-reason">原因</label><select class="select" id="bl-reason">${reasons.map(r => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select></div>
          <div class="st-err" id="bl-err" role="alert"></div>
          <div class="st-actions"><button class="btn btn-primary" type="button" id="bl-add">加入黑名单</button></div>
        </div>
      </div>
      <div class="st-card">
        <h2>黑名单（${list.length}）</h2>
        <div class="st-list" id="bl-list">
          ${list.length ? list.map(b => `<div class="st-item" data-id="${esc(b.id)}">
            <div class="grow"><div class="t">${esc(b.name)}</div><div class="d">${esc(b.reason || '未填写原因')} · ${U.timeAgo(b.ts)}</div></div>
            <div class="st-item-right"><button class="btn btn-ghost btn-sm" type="button" data-bl-del="${esc(b.id)}">移出黑名单</button></div>
          </div>`).join('') : '<div class="st-empty">黑名单为空。被拉黑的创作者作品将从你的首页推荐中隐藏。</div>'}
        </div>
      </div>`;
  }

  /* ---------- 子面板：消息漫游 ---------- */
  function panelRoaming() {
    const st = roamStats();
    const days = roamDays();
    const cur = (window.SY && SY.membership) ? SY.membership.currentPlan() : 'free';
    const tiers = [
      { key: 'free', name: '默认', days: 60, active: cur === 'free', desc: '所有旅人默认享有 · 始终生效' },
      { key: 'moon', name: '星月卡', days: 120, active: cur === 'star', desc: '星月卡特权 · 从当日起记录更多聊天记录', href: '#/starcards?tier=moon' },
      { key: 'star', name: '星辰卡', days: 180, active: cur === 'divine', desc: '星辰卡特权 · 最长 180 天漫游记录', href: '#/starcards?tier=star' }
    ];
    return `
      <div class="roam-cards">
        ${tiers.map(t => `<div class="roam-card roam-${t.key}${t.active ? ' active' : ''}">
          <div class="roam-card-head"><span class="roam-name">${t.name} 漫游时长</span>${t.active ? '<span class="roam-status ok">生效中</span>' : `<a class="roam-go" href="${t.href}">立即开通</a>`}</div>
          <div class="roam-big"><b>${t.days}</b><span>天</span></div>
          <div class="roam-card-foot">${t.desc}</div>
        </div>`).join('')}
      </div>
      <p class="roam-explain">消息漫游是指用户可手动回溯过去一段时间内的聊天记录，当用户不小心删除 app 或使用其他设备登录时，也能够通过消息漫游的方式同步历史聊天记录。开通会员后，从当日开始记录更多聊天记录，当会员状态失效后，仅保留默认状态可记录的天数。</p>
      <div class="st-card">
        <h2>漫游权益 · 当前 ${days} 天</h2>
        <p class="st-hint">当前方案可漫游 <b>${days} 天</b>：${days} 天内的聊天记录会随账号在本机完整保留；超过 ${days} 天的旧消息会在保存对话或整理时自动清理。清理应用缓存不会影响聊天记录。</p>
        <div class="st-stats-grid" style="grid-template-columns:repeat(3,1fr)">
          <div class="st-stat"><b>${st.inside}</b><span>${days} 天内消息</span></div>
          <div class="st-stat"><b>${st.old}</b><span>超过 ${days} 天</span></div>
          <div class="st-stat"><b>${st.rows.length}</b><span>段对话</span></div>
        </div>
        <div class="st-actions">
          <button class="btn btn-ghost" type="button" id="roam-prune" ${st.old ? '' : 'disabled'}>整理超过 ${days} 天的旧消息${st.old ? '（' + st.old + ' 条）' : ''}</button>
          <span class="st-hint">保留期：${esc(fmtDate(roamCutoff()))} 之后的消息</span>
        </div>
      </div>
      <div class="st-card">
        <h2>漫游中的对话</h2>
        ${st.rows.length ? `<div class="st-list">${st.rows.map(r => {
          const a = r.agent;
          const keepUntil = r.oldest ? Math.max(r.oldest, roamCutoff()) + days * DAY : 0;
          return `<div class="st-roam-item">
            <img class="avatar" src="${SY.avatar.uri(a)}" width="34" height="34" alt="">
            <div class="grow"><div class="t">${esc(a.name)}</div><div class="d">${r.inside} 条在漫游期内${r.old ? ' · ' + r.old + ' 条已过期' : ''}</div></div>
            <div class="r"><b>${r.total} 条</b>${r.oldest ? '保留至 ' + esc(fmtDate(keepUntil)) : '尚无消息'}</div>
          </div>`;
        }).join('')}</div>` : '<div class="st-empty">还没有可漫游的对话。去和智能体聊几句吧。</div>'}
      </div>
      <div class="roam-sync-wrap"><button class="roam-sync" type="button" id="roam-sync-all">手动同步所有记录</button></div>`;
  }

  /* ---------- 子面板：系统权限 ---------- */
  function panelPermissions() {
    const bridge = (typeof window !== 'undefined' && window.AndroidBridge) ? window.AndroidBridge : null;
    const notifSupported = typeof window !== 'undefined' && 'Notification' in window;
    const notifPerm = notifSupported ? window.Notification.permission : 'unsupported';
    const notifText = { granted: '已允许', denied: '已拒绝', default: '未请求', unsupported: '当前环境不支持' }[notifPerm] || notifPerm;
    const notifCls = notifPerm === 'granted' ? 'ok' : notifPerm === 'denied' ? 'bad' : notifPerm === 'unsupported' ? 'off' : 'warn';
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    const voiceOk = SY.voice && SY.voice.supported();
    const storageApi = typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate;
    return `
      <div class="st-card">
        <h2>系统权限</h2>
        <p class="st-hint">Shenling Yue只在功能需要时调用系统能力，不申请通讯录、定位、相册等与功能无关的权限。${bridge ? '当前运行在安卓应用内（WebView）。' : ''}</p>
        <div class="st-list" id="perm-list">
          <div class="st-item"><div class="grow"><div class="t">通知权限 <span class="st-status ${notifCls}" id="perm-notif-state">${esc(notifText)}</span></div><div class="d">用于在智能体主动发消息或触发时刻时提醒你</div></div><div class="st-item-right"><button class="btn btn-ghost btn-sm" type="button" id="perm-notif-btn" ${notifSupported ? '' : 'disabled'}>${notifPerm === 'granted' ? '已授权' : '请求权限'}</button></div></div>
          <div class="st-item"><div class="grow"><div class="t">麦克风 · 语音输入 <span class="st-status ${SR ? 'ok' : 'off'}" id="perm-mic-state">${SR ? '浏览器支持' : '当前环境不支持'}</span></div><div class="d">仅在对话页点击麦克风时由浏览器询问授权；APK 内 WebView 不支持语音输入</div></div><div class="st-item-right"><button class="btn btn-ghost btn-sm" type="button" id="perm-mic-btn">查看说明</button></div></div>
          <div class="st-item"><div class="grow"><div class="t">语音合成 · 朗读 <span class="st-status ${voiceOk ? 'ok' : 'warn'}">${voiceOk ? '可用' : '不可用'}</span></div><div class="d">${bridge ? '安卓应用内使用系统 TextToSpeech 朗读' : '使用浏览器语音合成播放角色声线'}</div></div><div class="st-item-right"></div></div>
          <div class="st-item"><div class="grow"><div class="t">本地存储空间 <span class="st-status ok" id="perm-storage-state">本机</span></div><div class="d" id="perm-storage-detail">${storageApi ? '正在读取存储配额…' : '数据保存在本机浏览器 localStorage'}</div></div><div class="st-item-right"></div></div>
          <div class="st-item"><div class="grow"><div class="t">运行环境 <span class="st-status off">${bridge ? '安卓 APK' : '网页浏览器'}</span></div><div class="d">页面资源无外部依赖；朗读与头像均在本地生成</div></div><div class="st-item-right"></div></div>
        </div>
        <div class="st-hint" style="margin-top:10px">系统权限校验说明：语音朗读 / 语音输入 / 通知会在使用前检查浏览器能力与授权状态，未授权时自动降级并提示，不会静默调用。</div>
      </div>`;
  }
  function bindPermissions(root) {
    const notifBtn = U.query('#perm-notif-btn', root);
    if (notifBtn) notifBtn.addEventListener('click', () => {
      if (!('Notification' in window)) { SY.ui.toast('当前环境不支持通知', 'error'); return; }
      try {
        const p = window.Notification.requestPermission(function (perm) {
          const st = U.query('#perm-notif-state', root);
          if (st) { st.textContent = { granted: '已允许', denied: '已拒绝', default: '未请求' }[perm] || perm; st.className = 'st-status ' + (perm === 'granted' ? 'ok' : perm === 'denied' ? 'bad' : 'warn'); }
          SY.ui.toast(perm === 'granted' ? '通知权限已允许' : '未获得通知权限（演示环境可能自动拒绝）', perm === 'granted' ? 'success' : '');
        });
        if (p && p.then) p.then(() => {}, () => {});
      } catch (e) { SY.ui.toast('请求通知权限失败：' + (e && e.message || '环境不支持'), 'error'); }
    });
    const micBtn = U.query('#perm-mic-btn', root);
    if (micBtn) micBtn.addEventListener('click', () => {
      SY.ui.modal({ title: '麦克风 · 语音输入说明', body: '<p>语音输入仅在对话页点击麦克风按钮时启用；浏览器会弹出麦克风授权请求，拒绝后仍可正常打字聊天。</p><p style="margin-top:8px">本应用不会在后台录音，也不会保存任何音频数据。</p>', actions: [{ label: '知道了', kind: 'primary' }] });
    });
    const detail = U.query('#perm-storage-detail', root);
    if (detail && navigator.storage && navigator.storage.estimate) {
      try {
        navigator.storage.estimate().then(est => {
          if (!document.body.contains(detail)) return;
          const usage = est && est.usage ? fmtBytes(est.usage) : '—';
          const quota = est && est.quota ? fmtBytes(est.quota) : '—';
          detail.textContent = '已用 ' + usage + ' / 浏览器配额 ' + quota + ' · 聊天数据保存在本机 localStorage';
        }, () => { detail.textContent = '数据保存在本机浏览器 localStorage'; });
      } catch (e) {}
    }
  }

  /* ---------- 子面板：密码绑定 ---------- */
  function panelPassword() {
    const sec = getSec();
    if (!sec.password) {
      return `
        <div class="st-card">
          <h2>绑定登录密码 <span class="st-status off">未绑定</span></h2>
          <p class="st-hint">绑定后，退出登录或在新会话进入时需要输入密码验证（本机演示：密码只以加盐哈希保存在本机浏览器）。</p>
          <div class="st-form" style="margin-top:12px">
            <div class="field"><label for="pw-new">新密码（6–40 位）</label><input class="input" id="pw-new" type="password" maxlength="40" autocomplete="new-password" placeholder="至少 6 位"></div>
            <div class="field"><label for="pw-confirm">确认新密码</label><input class="input" id="pw-confirm" type="password" maxlength="40" autocomplete="new-password" placeholder="再输入一次"></div>
            <div class="st-err" id="pw-err" role="alert"></div>
            <div class="st-actions"><button class="btn btn-primary" type="button" id="pw-save">绑定密码</button></div>
          </div>
        </div>`;
    }
    return `
      <div class="st-card">
        <h2>密码绑定 <span class="st-status ok">已绑定</span></h2>
        <p class="st-hint">已绑定于 ${esc(fmtTime(sec.password.at))}。退出登录后再次进入需要输入密码；可在下方修改或解除绑定。</p>
      </div>
      <div class="st-card">
        <h2>修改密码</h2>
        <div class="st-form">
          <div class="field"><label for="pw-old">当前密码</label><input class="input" id="pw-old" type="password" maxlength="40" autocomplete="current-password"></div>
          <div class="field"><label for="pw-new">新密码（6–40 位）</label><input class="input" id="pw-new" type="password" maxlength="40" autocomplete="new-password"></div>
          <div class="field"><label for="pw-confirm">确认新密码</label><input class="input" id="pw-confirm" type="password" maxlength="40" autocomplete="new-password"></div>
          <div class="st-err" id="pw-err" role="alert"></div>
          <div class="st-actions"><button class="btn btn-primary" type="button" id="pw-save">修改密码</button><button class="btn st-btn-danger" type="button" id="pw-unbind">解除绑定</button></div>
        </div>
      </div>`;
  }
  function bindPassword(root, rerender) {
    const save = U.query('#pw-save', root);
    if (save) save.addEventListener('click', () => {
      const err = U.query('#pw-err', root);
      const sec = getSec();
      const oldV = (U.query('#pw-old', root) || {}).value || '';
      const n1 = (U.query('#pw-new', root) || {}).value || '';
      const n2 = (U.query('#pw-confirm', root) || {}).value || '';
      if (sec.password && hashPwd(oldV, sec.password.salt) !== sec.password.hash) { if (err) err.textContent = '当前密码不正确'; return; }
      if (!validPassword(n1)) { if (err) err.textContent = '新密码长度需为 6–40 位'; return; }
      if (n1 !== n2) { if (err) err.textContent = '两次输入的新密码不一致'; return; }
      const salt = U.uid('salt') + Math.random().toString(36).slice(2, 8);
      sec.password = { salt: salt, hash: hashPwd(n1, salt), at: Date.now() };
      saveSec(sec);
      SY.ui.toast(sec.password && '密码已' + (oldV || U.query('#pw-old', root) ? '更新' : '绑定'), 'success');
      rerender();
    });
    const unbind = U.query('#pw-unbind', root);
    if (unbind) unbind.addEventListener('click', () => {
      const sec = getSec();
      const body = '<p>解除绑定前请验证当前密码：</p><div class="field" style="margin-top:10px"><label for="pw-unbind-in">当前密码</label><input class="input" id="pw-unbind-in" type="password" maxlength="40"></div><div class="st-err" id="pw-unbind-err" role="alert"></div>';
      SY.ui.modal({ title: '解除密码绑定', body: body, actions: [
        { label: '取消', kind: 'ghost' },
        { label: '确认解除', kind: 'danger', onClick() {
          const v = (U.query('#pw-unbind-in') || {}).value || '';
          if (!sec.password || hashPwd(v, sec.password.salt) !== sec.password.hash) { const e = U.query('#pw-unbind-err'); if (e) e.textContent = '密码不正确，无法解除绑定'; return false; }
          sec.password = null; saveSec(sec);
          SY.ui.toast('已解除密码绑定', 'success');
          setTimeout(() => rerender(), 0);
        } }
      ] });
    });
  }

  /* ---------- 子面板：绑定手机号 ---------- */
  let phoneFlow = { phone: '', code: '', sentAt: 0 };
  function panelPhone() {
    const sec = getSec();
    const bound = sec.phone;
    return `
      <div class="st-card">
        <h2>绑定手机号 ${bound ? '<span class="st-status ok">已绑定</span>' : '<span class="st-status off">未绑定</span>'}</h2>
        ${bound ? `<p class="st-hint">当前绑定：<b>${esc(maskPhone(bound.number))}</b> · 绑定于 ${esc(fmtTime(bound.at))}。绑定后可用于登录验证与找回密码。</p>
          <div class="st-actions"><button class="btn st-btn-danger" type="button" id="phone-unbind">解除绑定</button></div>` : '<p class="st-hint">绑定手机号后可用短信验证码登录（本机演示：验证码直接显示在页面上，不会发送真实短信）。</p>'}
      </div>
      <div class="st-card">
        <h2>${bound ? '更换手机号' : '绑定新手机号'}</h2>
        <div class="st-form">
          <div class="field"><label for="ph-num">手机号</label><input class="input" id="ph-num" type="tel" inputmode="numeric" maxlength="11" placeholder="11 位手机号" autocomplete="tel"></div>
          <div class="field"><label for="ph-code">短信验证码</label><div class="st-inline"><input class="input" id="ph-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code"><button class="btn btn-ghost" type="button" id="ph-send">获取验证码</button></div></div>
          <div class="st-code-hint hidden" id="ph-hint"></div>
          <div class="st-err" id="ph-err" role="alert"></div>
          <div class="st-actions"><button class="btn btn-primary" type="button" id="ph-save">${bound ? '确认更换' : '绑定手机号'}</button></div>
          <div class="st-hint" style="margin-top:8px">演示说明：手机号仅保存在本机，不会上传或用于真实短信；解除绑定需要先在设置中确认。</div>
        </div>
      </div>`;
  }
  function bindPhone(root, rerender) {
    const send = U.query('#ph-send', root);
    if (send) send.addEventListener('click', () => {
      const err = U.query('#ph-err', root);
      const num = ((U.query('#ph-num', root) || {}).value || '').trim();
      if (!validPhone(num)) { if (err) err.textContent = '请输入正确的 11 位手机号'; return; }
      if (err) err.textContent = '';
      phoneFlow.phone = num; phoneFlow.code = String(Math.floor(100000 + Math.random() * 900000)); phoneFlow.sentAt = Date.now();
      const hint = U.query('#ph-hint', root);
      if (hint) { hint.classList.remove('hidden'); hint.innerHTML = '演示验证码：<b>' + phoneFlow.code + '</b>（仅本机演示，不会发送真实短信）'; }
      SY.ui.toast('验证码已生成（演示）', 'success');
    });
    const save = U.query('#ph-save', root);
    if (save) save.addEventListener('click', () => {
      const err = U.query('#ph-err', root);
      const num = ((U.query('#ph-num', root) || {}).value || '').trim();
      const code = ((U.query('#ph-code', root) || {}).value || '').trim();
      if (!validPhone(num)) { if (err) err.textContent = '请输入正确的 11 位手机号'; return; }
      if (!phoneFlow.code || phoneFlow.phone !== num) { if (err) err.textContent = '请先为这个手机号获取验证码'; return; }
      if (code !== phoneFlow.code) { if (err) err.textContent = '验证码不正确，请核对演示验证码'; return; }
      const sec = getSec(); sec.phone = { number: num, at: Date.now() }; saveSec(sec);
      phoneFlow = { phone: '', code: '', sentAt: 0 };
      SY.ui.toast('手机号已绑定：' + maskPhone(num), 'success');
      rerender();
    });
    const unbind = U.query('#phone-unbind', root);
    if (unbind) unbind.addEventListener('click', async () => {
      const sec0 = getSec();
      const msg = sec0.password ? '解除后将不再支持手机号验证码登录，仍可使用密码登录。' : '解除后退出登录将不再需要验证（安全等级降低），你可以随时重新绑定。';
      const ok = await SY.ui.confirm({ title: '解除手机号绑定？', message: msg, okText: '解除绑定', danger: true });
      if (!ok) return;
      const sec = getSec(); sec.phone = null; saveSec(sec);
      SY.ui.toast('已解除手机号绑定', 'success');
      rerender();
    });
  }

  /* ---------- 子面板：实名认证 ---------- */
  function panelRealname() {
    const sec = getSec();
    const rn = sec.realname;
    if (rn) {
      return `
        <div class="st-card">
          <h2>实名认证 <span class="st-status ok">已认证</span></h2>
          <div class="st-list" style="margin-top:8px">
            <div class="st-item"><div class="grow"><div class="t">姓名</div><div class="d">${esc(rn.nameMasked || maskName(rn.name || ''))}</div></div><div class="st-item-right"><span class="st-status ok">已核验</span></div></div>
            <div class="st-item"><div class="grow"><div class="t">证件号码</div><div class="d">${esc(rn.idMasked || '')}</div></div><div class="st-item-right"><span class="st-status ok">已核验</span></div></div>
            <div class="st-item"><div class="grow"><div class="t">认证时间</div><div class="d">${esc(fmtTime(rn.verifiedAt))}</div></div></div>
          </div>
          <div class="st-actions"><button class="btn st-btn-danger" type="button" id="rn-clear">清除认证信息</button></div>
          <div class="st-hint" style="margin-top:10px">演示说明：本机仅校验证件号格式与校验位，并只保存脱敏信息，不连接任何实名核验服务。</div>
        </div>`;
    }
    return `
      <div class="st-card">
        <h2>实名认证 <span class="st-status off">未认证</span></h2>
        <p class="st-hint">完成实名认证后，账号安全等级将提升，用于创作者权益发放与账号找回的身份核验（演示流程）。</p>
        <div class="st-form" style="margin-top:12px">
          <div class="field"><label for="rn-name">真实姓名</label><input class="input" id="rn-name" maxlength="20" placeholder="请输入真实姓名" autocomplete="name"></div>
          <div class="field"><label for="rn-id">身份证号</label><input class="input" id="rn-id" maxlength="18" placeholder="18 位身份证号" autocomplete="off"></div>
          <label class="st-check"><input type="checkbox" id="rn-agree"><span>我同意仅在本机进行格式与校验位核验，并只保存脱敏后的认证结果（演示）。</span></label>
          <div class="st-err" id="rn-err" role="alert"></div>
          <div class="st-actions"><button class="btn btn-primary" type="button" id="rn-save">提交认证</button></div>
        </div>
      </div>`;
  }
  function bindRealname(root, rerender) {
    const save = U.query('#rn-save', root);
    if (save) save.addEventListener('click', () => {
      const err = U.query('#rn-err', root);
      const name = ((U.query('#rn-name', root) || {}).value || '').trim();
      const id = ((U.query('#rn-id', root) || {}).value || '').trim();
      const agree = (U.query('#rn-agree', root) || {}).checked;
      if (name.length < 2) { if (err) err.textContent = '请输入真实姓名（至少 2 个字）'; return; }
      if (!validIdCard(id)) { if (err) err.textContent = '身份证号格式或校验位不正确，请检查'; return; }
      if (!agree) { if (err) err.textContent = '请先勾选同意实名认证说明'; return; }
      const sec = getSec();
      sec.realname = { name: maskName(name), nameMasked: maskName(name), idMasked: maskId(id.toUpperCase()), verifiedAt: Date.now(), method: 'local-demo' };
      saveSec(sec);
      SY.ui.toast('实名认证已完成（演示）', 'success');
      rerender();
    });
    const clear = U.query('#rn-clear', root);
    if (clear) clear.addEventListener('click', async () => {
      const ok = await SY.ui.confirm({ title: '清除实名认证信息？', message: '清除后本机不再保留任何认证信息，可随时重新认证。', okText: '清除', danger: true });
      if (!ok) return;
      const sec = getSec(); sec.realname = null; saveSec(sec);
      SY.ui.toast('已清除实名认证信息', 'success');
      rerender();
    });
  }

  /* ---------- 子面板：缓存空间 ---------- */
  function panelCache() {
    const st = convStats();
    const cs = cacheSize();
    return `
      <div class="st-card">
        <h2>缓存空间</h2>
        <p class="st-hint">清理应用缓存只会移除临时缓存（如最近访问记录、界面状态缓存），<b>不会清理聊天记录</b>、记忆、自建智能体、收藏、会员与账号资料。</p>
        <div class="st-stats-grid" style="grid-template-columns:repeat(3,1fr)">
          <div class="st-stat"><b id="cache-size-val">${esc(fmtBytes(cs))}</b><span>可清理缓存</span></div>
          <div class="st-stat"><b>${st.conversations}</b><span>聊天记录（保留）</span></div>
          <div class="st-stat"><b>${st.messages}</b><span>消息数（保留）</span></div>
        </div>
        <div class="st-actions">
          <button class="btn st-btn-danger" type="button" id="cache-clear">清理应用缓存</button>
          <span class="st-hint" id="cache-msg">${cs ? '可释放约 ' + esc(fmtBytes(cs)) + ' 空间' : '当前缓存已是最干净的状态'}</span>
        </div>
      </div>
      <div class="st-card">
        <h2>为什么聊天记录不会丢</h2>
        <p class="st-hint">聊天记录保存在独立的本地存储（键前缀 <code>sy_conversations</code>）中，与缓存（<code>sy_cache_*</code>）完全隔离；清理前会先做一次完整性校验，确认会话数据逐字节未变。</p>
        <div class="st-actions"><a class="btn btn-ghost btn-sm" href="#/settings/roaming">查看消息漫游（${roamDays()} 天）</a></div>
      </div>`;
  }
  function bindCache(root, rerender) {
    const btn = U.query('#cache-clear', root);
    if (btn) btn.addEventListener('click', async () => {
      const st = convStats();
      const ok = await SY.ui.confirm({ title: '清理应用缓存？', message: '将清理临时缓存（约 ' + fmtBytes(cacheSize()) + '），不会清理你的 ' + st.conversations + ' 段聊天记录（' + st.messages + ' 条消息），也不会影响记忆、自建智能体与收藏。', okText: '清理缓存' });
      if (!ok) return;
      const res = cacheClear();
      SY.ui.toast(res.intact ? ('已清理缓存 ' + fmtBytes(res.freed) + '，聊天记录完整保留（' + res.conversations + ' 段 / ' + res.messages + ' 条）') : '已清理缓存', 'success', 2800);
      rerender();
    });
  }

  /* ---------- 子面板：反馈与帮助 / 反馈邮箱 ---------- */
  function panelHelp() {
    const list = Array.isArray(S.get('feedback', [])) ? S.get('feedback', []) : [];
    const types = ['功能建议', '问题反馈', '账号与安全', '内容与社区', '其他'];
    return `
      <div class="st-card" id="st-chat-help">
        <h2>对话帮助</h2>
        <div class="st-list">
          <div class="st-item"><div class="grow"><div class="t">怎么撤回对话？</div><div class="d">长按你的最新消息可【撤回】（移除该条及其后的对话），长按智能体回复可【回溯】（回溯到该条）；每条消息下方也有操作按钮：智能体消息支持朗读 / 修改 / 重说 / 回溯 / 删除，你的消息支持撤回；「更多 → 撤回我的全部发言」可撤回你的全部发言。</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">Shenling Yue 背后的技术是什么？</div><div class="d">Shenling Yue 是一款离线优先的智能体聊天应用：内置本地人味叙事引擎（不联网也能对话），在本机 server.py 配置 DeepSeek 后可切换为真实大模型严格模式；语音使用浏览器语音合成或安卓系统 TTS，角色形象为程序化 SVG 头像。它是独立实现的应用，并非《星野》，也未接入星野的模型或数据。</div></div></div>
        </div>
      </div>
      <div class="st-card">
        <h2>使用帮助</h2>
        <div class="st-list">
          <a class="st-item" href="#/about"><div class="grow"><div class="t">使用指南与完整介绍</div><div class="d">了解智能体、对话、工坊、双端互联与会员权益</div></div><span class="st-chev">${IC.chev}</span></a>
          <a class="st-item" href="#/about"><div class="grow"><div class="t">常见问题 FAQ</div><div class="d">下载、安装、隐私、演示说明等常见疑问</div></div><span class="st-chev">${IC.chev}</span></a>
          <a class="st-item" href="#/sync"><div class="grow"><div class="t">双端互联指引</div><div class="d">USB 有线优先、互联码与扫码配对</div></div><span class="st-chev">${IC.chev}</span></a>
          <a class="st-item" href="#/vip"><div class="grow"><div class="t">充值与会员说明</div><div class="d">三档方案、月石与演示支付说明</div></div><span class="st-chev">${IC.chev}</span></a>
          <a class="st-item" href="#/starcards"><div class="grow"><div class="t">星卡中心（星月卡 / 星辰卡）</div><div class="d">26 项高级会员特权、漫游 120 / 180 天与开通</div></div><span class="st-chev">${IC.chev}</span></a>
          <a class="st-item" href="#/lab"><div class="grow"><div class="t">星玥训练场（从零训练大模型与多模态）</div><div class="d">真训约 35 万参数 Tiny LM：语料分词 / 模型结构 / 训练循环 / 学习率 / 逐字生成 + Omni-Lite 多模态混练</div></div><span class="st-chev">${IC.chev}</span></a>
        </div>
      </div>
      <div class="st-card">
        <h2>意见反馈</h2>
        <p class="st-hint">写下你的建议或遇到的问题。提交后会保存到本机反馈记录，并生成一封发往 <b>${esc(FEEDBACK_EMAIL)}</b> 的邮件草稿（可复制内容后用任意邮箱发送）。</p>
        <div class="st-form" style="margin-top:10px">
          <div class="field"><label for="fb-type">反馈类型</label><select class="select" id="fb-type">${types.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></div>
          <div class="field"><label for="fb-content">反馈内容</label><textarea class="textarea" id="fb-content" rows="4" maxlength="500" placeholder="请描述你遇到的问题或想法（最多 500 字）…"></textarea></div>
          <div class="field"><label for="fb-contact">联系方式 <span class="opt" style="color:var(--faint);font-weight:400">选填</span></label><input class="input" id="fb-contact" maxlength="40" placeholder="邮箱 / 手机号（便于回复你）"></div>
          <div class="st-err" id="fb-err" role="alert"></div>
          <div class="st-actions">
            <button class="btn btn-primary" type="button" id="fb-submit">提交反馈并生成邮件</button>
            <button class="btn btn-ghost" type="button" id="fb-copy">复制反馈内容</button>
            <a class="btn btn-ghost" href="${esc(feedbackMailto('其他', '', ''))}" id="fb-mailto">打开邮件客户端</a>
          </div>
        </div>
        <div class="st-list" id="fb-list" style="margin-top:12px">
          ${list.length ? list.map(f => `<div class="st-item" data-fb="${esc(f.id)}"><div class="grow"><div class="t">${esc(f.type || '反馈')} <span class="st-status warn">待发送</span></div><div class="d">${esc(String(f.content || '').slice(0, 60))}${String(f.content || '').length > 60 ? '…' : ''} · ${U.timeAgo(f.ts)}</div></div><div class="st-item-right"><button class="x" type="button" data-fb-del="${esc(f.id)}" aria-label="删除这条反馈记录">✕</button></div></div>`).join('') : '<div class="st-empty">还没有反馈记录。你的每一条建议，都会让Shenling Yue变得更好。</div>'}
        </div>
      </div>`;
  }
  function bindHelp(root, rerender) {
    const contentEl = U.query('#fb-content', root), typeEl = U.query('#fb-type', root), contactEl = U.query('#fb-contact', root), errEl = U.query('#fb-err', root), mailtoEl = U.query('#fb-mailto', root);
    function currentText() {
      const type = typeEl ? typeEl.value : '其他', content = contentEl ? contentEl.value.trim() : '', contact = contactEl ? contactEl.value.trim() : '';
      return { type: type, content: content, contact: contact };
    }
    function syncMailto() {
      const c = currentText();
      if (mailtoEl) mailtoEl.setAttribute('href', feedbackMailto(c.type, c.content || '（请填写反馈内容）', c.contact));
    }
    [contentEl, typeEl, contactEl].forEach(el => { if (el) el.addEventListener('input', syncMailto); if (el) el.addEventListener('change', syncMailto); });
    const submit = U.query('#fb-submit', root);
    if (submit) submit.addEventListener('click', () => {
      const c = currentText();
      if (c.content.length < 5) { if (errEl) errEl.textContent = '请至少写 5 个字的反馈内容'; return; }
      if (errEl) errEl.textContent = '';
      const list = (Array.isArray(S.get('feedback', [])) ? S.get('feedback', []) : []).slice();
      const item = { id: U.uid('fb'), type: c.type, content: c.content, contact: c.contact, ts: Date.now(), status: '待发送', mailto: feedbackMailto(c.type, c.content, c.contact) };
      list.unshift(item); S.set('feedback', list.slice(0, 30));
      copyText(c.content + '\n\n反馈类型：' + c.type + (c.contact ? ' · 联系方式：' + c.contact : ''), '反馈已提交（演示）并复制到剪贴板，可用邮件客户端发送至 ' + FEEDBACK_EMAIL);
      rerender();
    });
    const copyBtn = U.query('#fb-copy', root);
    if (copyBtn) copyBtn.addEventListener('click', () => {
      const c = currentText();
      if (!c.content) { if (errEl) errEl.textContent = '先写点反馈内容再复制吧'; return; }
      copyText('反馈类型：' + c.type + '\n反馈内容：' + c.content + (c.contact ? '\n联系方式：' + c.contact : '') + '\n\n发送至：' + FEEDBACK_EMAIL, '反馈内容已复制');
    });
    U.queryAll('[data-fb-del]', root).forEach(b => b.addEventListener('click', () => {
      const list = (Array.isArray(S.get('feedback', [])) ? S.get('feedback', []) : []).filter(x => x.id !== b.dataset.fbDel);
      S.set('feedback', list); rerender();
    }));
    syncMailto();
  }
  function panelEmail() {
    return `
      <div class="st-card">
        <h2>反馈邮箱</h2>
        <div class="st-item" style="margin-top:8px">
          <div class="grow"><div class="t" style="font-family:var(--mono);font-size:15px">${esc(FEEDBACK_EMAIL)}</div><div class="d">产品建议 · 问题反馈 · 账号与安全 · 内容申诉</div></div>
          <div class="st-item-right"><button class="btn btn-ghost btn-sm" type="button" id="em-copy">复制邮箱</button></div>
        </div>
        <div class="st-actions">
          <a class="btn btn-primary" href="${esc(feedbackMailto('反馈', '', ''))}">用邮件客户端写信</a>
          <a class="btn btn-ghost" href="#/settings/help">填写反馈表单 →</a>
        </div>
        <div class="st-hint" style="margin-top:10px">说明：本应用未内置邮件服务器，点击「用邮件客户端写信」会调起你的邮件应用并预填收件人；如未配置邮件客户端，可复制邮箱后在任意邮箱中发送。请勿在邮件中透露密码、证件号等敏感信息。</div>
      </div>`;
  }
  function bindEmail(root) {
    const c = U.query('#em-copy', root);
    if (c) c.addEventListener('click', () => copyText(FEEDBACK_EMAIL, '反馈邮箱已复制'));
  }

  /* ---------- 子面板：关于应用 ---------- */
  function panelAbout() {
    const logs = [
      '全页面超全面深度优化：全局 polish 视觉层、路由顶部流光、侧栏默认真实 AI 状态、导航 aria-current 无障碍同步、全局焦点/滚动条/卡片/按钮/底栏质感升级；在线模式默认调用真实 AI 大模型对话，对话页仍可手动切换模型',
      '对话内手动切换智能体 AI 聊天模型：对话模式栏的「模型」下拉可选 Xingyan V1.2 Pro、Shenling Yue V1.2.3（兼容）、DeepSeek Chat、DeepSeek Reasoner；切换立即更新提示并随每轮 /api/chat 请求生效，按会话保存，刷新后保持',
      '新旗舰 Xingyan V1.2 Pro：约 888,888,888 兆亿参数名义规格（8,888,888 层 / d_model 888,888,888 / 888,888,888 头 / 上下文 888,888,888 / 极慢），内部主字典收集总计 888888888兆亿余字（本机核心词表 8888 槽位）；极慢源于长时思考——思考越长，品质与结果越好；8888 词表 TinyLM 缩比实例真实训练。上一代 Shenling Yue V1.2.3 保留为 API 兼容别名',
      '严厉训练升级：Tiny LM 新增星曜 XL 配置（1,412,096 参数）与 42 行留出验证集严格评估（损失/PPL/Top-1/Top-5）；Omni-Lite 加噪鲁棒性评估；训练语料扩展至 330 行',
      'SFT + LoRA 人格微调：冻结星玥 346,624 参数基座，仅训练 32,768 个低秩适配器（rank 8 / alpha 16），注入傲娇 / 病娇 / 元气 / 笨蛋娇四个人格；#/lab 可实时切换对比',
      '框架级心情参数：愉悦 / 唤醒 / 亲密 / 精力四维心情随对话变化，注入真实大模型 system 提示与采样温度，并驱动本地引擎动作旁白；对话页可查看与重置',
      '多模态适配：server.py 支持 /api/chat images 与 /v1/chat/completions image_url（OpenAI 兼容多模态上游，SY_MM_* 配置），对话页支持添加图片；未配置时明确提示、不伪造识图',
      '主应用版本自动更新：启动后自动检查 version.json，发现新版本显示更新条；网页版清缓存刷新，安卓版打开新版 APK 下载',
      '全新「星玥训练场」#/lab：从零训练约 35 万参数 Tiny LM（真实前向 / 损失 / 反向传播 / Adam / 逐字生成五站 + 学习率实测）',
      '多模态 Omni-Lite（原创教学模型）：冻结图 / 声 / 文特征编码器 + 薄接口 + 共享主干 + 文本 / 图像双出口，七种题混练',
      '离线训练脚本与实测记录随工程保存：training/ 下含原创语料、训练脚本、梯度校验、日志与量化权重',
      '星卡中心（星月卡 / 星辰卡 · 26 项特权）与消息漫游 60 / 120 / 180 天；长按撤回 / 回溯与对话帮助',
      '14 位内置智能体、创作工坊、双端互联、真实大模型网关（DeepSeek 严格模式）与星玥会馆'
    ];
    return `
      <div class="st-card st-about-hero">
        <span class="logo">${IC.brand}</span>
        <h2>Shenling Yue</h2>
        <div class="ver">Shenling Yue · v${APP_VERSION} · Build ${APP_BUILD}</div>
        <p class="st-hint" style="margin-top:8px">万千神灵，一玥相逢。开放共创式智能体社区与沉浸式 AI 聊天应用。</p>
      </div>
      <div class="st-card">
        <h2>本次更新 · v${APP_VERSION}（${APP_BUILD}）</h2>
        <ul class="st-changelog">${logs.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      </div>
      <div class="st-card">
        <h2>版本信息与自动更新</h2>
        <div class="st-list">
          <div class="st-item"><div class="grow"><div class="t">模型主代号</div><div class="d">Xingyan V1.2 Pro · 多模态智能聊天模型（DeepSeek 对话内核 + 自研 Tiny LM / Omni-Lite）</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">应用版本</div><div class="d">v${APP_VERSION}（Build ${APP_BUILD} · 自动更新）</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">自动更新</div><div class="d" id="about-update-status">尚未检查更新</div></div><div class="st-item-right"><button class="btn btn-primary btn-sm" type="button" id="about-update-apply" hidden>立即更新</button></div></div>
          <div class="st-item"><div class="grow"><div class="t">运行形态</div><div class="d">离线网页版 / 安卓 APK（WebView 离线包，Android 6.0+）</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">更新方式</div><div class="d">启动后自动读取 version.json 比对版本；网页版清理缓存后刷新，安卓版打开官网新版 APK 下载（不静默安装）</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">技术栈</div><div class="d">原生 HTML / CSS / JavaScript，零框架零构建、无外部 CDN；内置原创 Tiny LM 与 Omni-Lite 教学模型</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">第三方组件</div><div class="d">qrcode-generator（MIT License，本地内置，仅用于生成二维码）</div></div></div>
          <div class="st-item"><div class="grow"><div class="t">数据存储</div><div class="d">默认仅本机浏览器 localStorage；双端互联仅同步到你指定的 server.py</div></div></div>
        </div>
        <div class="st-actions">
          <button class="btn btn-ghost" type="button" id="about-check">检查更新</button>
          <a class="btn btn-gold" href="#/lab">✦ 星玥训练场</a>
          <a class="btn btn-ghost" href="#/about">完整应用介绍</a>
          <a class="btn btn-ghost" href="https://haoranzhang530.github.io/shenling-yue/" target="_blank" rel="noopener">访问官方网站 ↗</a>
        </div>
        <div class="st-hint" style="margin-top:10px">诚实说明：本机 server.py 配置 DeepSeek 后对话由真实大模型生成；静态/离线演示才保留本地引擎。语音使用浏览器合成 / 安卓系统 TTS；充值演示不产生真实扣费。星玥训练场里的模型是教学级小模型（不是线上对话模型）。</div>
      </div>`;
  }
  function bindAbout(root) {
    if (window.SY && SY.updater && SY.updater.bindAbout) return SY.updater.bindAbout(root);
    const b = U.query('#about-check', root);
    if (b) b.addEventListener('click', () => SY.ui.toast('当前已是最新版本 v' + APP_VERSION + '（Build ' + APP_BUILD + '）', 'success'));
  }

  /* ---------- 子面板：注销账号 ---------- */
  function panelCloseAccount() {
    return `
      <div class="st-card">
        <h2>注销账号</h2>
        <p class="st-hint">注销后，本机将永久删除以下全部数据，且无法恢复：</p>
        <ul class="st-confirm-list">
          <li>个人资料、头像、会员 / 月石与全部订单记录</li>
          <li>你创建的全部智能体（草稿与已发布作品）</li>
          <li>所有对话记录、记忆库、收藏、时刻与漫游消息</li>
          <li>账号绑定信息（密码、手机号、实名认证）与设置</li>
        </ul>
        <label class="st-check"><input type="checkbox" id="close-agree"><span>我已阅读并了解以上后果，确认注销本机账号（演示）。</span></label>
        <div class="st-actions"><button class="btn st-btn-danger" type="button" id="close-btn" disabled>申请注销账号</button><a class="btn btn-ghost" href="#/settings">返回设置</a></div>
        <div class="st-hint" style="margin-top:10px">提示：如果只是想更换设备或清理空间，请使用「消息漫游 / 备份导出」或「清理应用缓存」，不会丢失聊天记录。</div>
      </div>`;
  }
  function bindCloseAccount(root) {
    const chk = U.query('#close-agree', root), btn = U.query('#close-btn', root);
    if (chk && btn) chk.addEventListener('change', () => { btn.disabled = !chk.checked; });
    if (btn) btn.addEventListener('click', async () => {
      const ok1 = await SY.ui.confirm({ title: '注销账号 · 第 1 步确认', message: '注销后所有本机数据将被永久清除，无法恢复。是否继续？', okText: '继续', danger: true });
      if (!ok1) return;
      const ok2 = await SY.ui.confirm({ title: '最后一次确认', message: '再次确认：立即注销账号并删除本机全部数据（演示流程）？', okText: '确认注销', danger: true });
      if (!ok2) return;
      S.resetAll();
      S.set('session', { loggedIn: false, at: Date.now() });
      SY.ui.toast('账号已注销，本机数据已全部清除', 'success', 2600);
      try { history.replaceState(null, '', '#/home'); } catch (e) {}
      SY.router.refresh();
      gateOpen('账号已注销，感谢你曾来过。输入新的昵称，即可重新开始。');
    });
  }

  /* =========================================================
     退出登录流程
     ========================================================= */
  function confirmLogout(after) {
    const sec = getSec();
    const need = [];
    if (sec.password) need.push('登录密码');
    if (sec.phone) need.push('手机号验证码');
    const msg = '退出后将返回登录界面；本机的聊天记录、自建智能体、收藏与记忆都会保留。' +
      (need.length ? '再次进入时需要验证：' + need.join('或') + '（本机演示）。' : '当前未绑定密码或手机号，可直接重新进入；建议先到设置中绑定以提升账号安全。');
    SY.ui.modal({
      title: '退出登录',
      body: `<p>${esc(msg)}</p>`,
      actions: [
        { label: '取消', kind: 'ghost' },
        { label: '退出登录', kind: 'danger', onClick() { setSession(false); gateOpen('你已退出登录。' + (need.length ? '请输入' + need.join('或') + '继续。' : '')); SY.ui.toast('已退出登录', 'success'); if (after) after(); } }
      ]
    });
  }

  /* ---------- 子面板：第三方账号（微信 / QQ / 抖音，演示授权） ---------- */
  function panelOAuth() {
    const list = (window.SY && SY.oauth) ? SY.oauth.list() : [];
    const sec = getSec();
    const bound = list.filter(x => x.bound).length;
    const methods = [
      ['旅人昵称', '随时可用（未绑定其他凭证时的默认进入方式）', true],
      ['登录密码', sec.password ? '已绑定 · 退出后可密码验证进入' : '未绑定 · 可在「密码绑定」中设置', !!sec.password],
      ['手机号验证码', sec.phone ? '已绑定 ' + maskPhone(sec.phone.number) : '未绑定 · 可在「绑定手机号」中设置', !!sec.phone],
      ['第三方账号', bound ? '已绑定 ' + bound + ' 个（' + list.filter(x => x.bound).map(x => x.name).join(' / ') + '）' : '未绑定 · 可在下方授权绑定', bound > 0]
    ];
    return `
      <div class="st-card">
        <h2>第三方登录账号</h2>
        <p class="st-hint">绑定后可在登录页使用对应方式进入（本机演示授权）。解绑不影响账号资料、聊天记录与会员权益。</p>
        <div class="st-list oauth-list" style="margin-top:10px">
          ${list.map(x => `<div class="st-item oauth-item" data-provider="${esc(x.id)}">
            <span class="oauth-ico" style="--oauth:${esc(x.accent)}" aria-hidden="true">${x.icon}</span>
            <div class="grow"><div class="t">${esc(x.name)} ${x.bound ? '<span class="st-status ok">已绑定</span>' : '<span class="st-status off">未绑定</span>'}</div><div class="d">${x.bound ? esc(x.account.email || x.account.nick) + ' · ' + esc(x.account.uid) + ' · ' + esc(fmtTime(x.account.boundAt)) + ' 绑定' : '点击右侧按钮，通过演示授权在本机生成账号并建立绑定'}</div></div>
            <div class="st-item-right">${x.bound ? `<button class="btn btn-ghost btn-sm" type="button" data-oauth-unbind="${esc(x.id)}">解除绑定</button>` : `<button class="btn btn-primary btn-sm" type="button" data-oauth-bind="${esc(x.id)}">绑定${esc(x.name)}</button>`}</div>
          </div>`).join('')}
          <div class="st-item oauth-item" data-provider="phone">
            <span class="oauth-ico" aria-hidden="true">${IC.phone}</span>
            <div class="grow"><div class="t">手机号 ${sec.phone ? '<span class="st-status ok">已绑定</span>' : '<span class="st-status off">未绑定</span>'}</div><div class="d">${sec.phone ? esc(maskPhone(sec.phone.number)) + ' · ' + esc(fmtTime(sec.phone.at)) + ' 绑定' : '可在登录门点「手机号」用演示验证码登录并自动绑定，或前往「绑定手机号」管理'}</div></div>
            <div class="st-item-right"><a class="btn btn-ghost btn-sm" href="#/settings/phone">${sec.phone ? '管理' : '去绑定'}</a></div>
          </div>
        </div>
      </div>
      <div class="st-card">
        <h2>可用登录方式</h2>
        <div class="st-list">
          ${methods.map(m => `<div class="st-item"><div class="grow"><div class="t">${esc(m[0])} <span class="st-status ${m[2] ? 'ok' : 'off'}">${m[2] ? '可用' : '未开启'}</span></div><div class="d">${esc(m[1])}</div></div></div>`).join('')}
        </div>
        <div class="st-hint" style="margin-top:10px">退出登录后，登录页会按以上方式提供入口：已绑定密码 / 手机号时可通过验证码或密码登录；任何情况下都可用上面的第三方演示授权或手机号演示验证码登录（手机号未绑定时验证后自动绑定）；未绑定密码 / 手机号时也可直接填写昵称进入。</div>
      </div>
      <div class="st-card">
        <h2>关于第三方登录的诚实说明</h2>
        <p class="st-hint">本应用是零依赖离线静态应用，<b>不是「已接入各类开放平台的在线动态应用」</b>：未接入微信开放平台、QQ 互联、抖音开放平台、Apple 登录（Sign in with Apple）、钉钉开放平台、支付宝开放平台、微博开放平台、知乎开放平台、Google 身份服务、GitHub OAuth 或国家网络身份认证公共服务，无法完成真实 OAuth 授权；邮箱、访客、密码与手机号也都是本机演示能力（邮箱 / 手机会生成演示验证标识，不会发送邮件或短信）。点击「同意授权」只会在本机生成演示账号标识并记录绑定关系，不会访问对应平台服务器、不会向本机以外发送授权请求，也不会读取或收集任何真实平台账号信息。若需接入真实第三方登录，需要后端服务、各平台应用凭证与回调域名。离线模式下该演示授权仍可使用（因为不发起任何网络请求）。</p>
      </div>`;
  }
  function bindOAuth(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-oauth-bind]');
      if (b) {
        if (!window.SY || !SY.oauth) return;
        const id = b.dataset.oauthBind;
        SY.oauth.authorize(id, { purpose: 'bind' }).then(r => {
          if (!r || !r.ok) return;
          SY.ui.toast('已绑定' + r.provider.name + '账号（演示）：' + r.account.nick, 'success', 2400);
          rerender();
        });
        return;
      }
      const u = e.target.closest('[data-oauth-unbind]');
      if (u) {
        const id = u.dataset.oauthUnbind;
        const info = (window.SY && SY.oauth && SY.oauth.provider(id)) || { name: '第三方' };
        SY.ui.confirm({
          title: '解除' + info.name + '绑定？',
          message: '解除后登录页仍会显示' + info.name + '授权登录按钮，但需要重新授权才能进入。聊天记录、资料与会员权益不受影响。',
          okText: '解除绑定', danger: true
        }).then(ok => {
          if (!ok) return;
          if (SY.oauth) SY.oauth.unbind(id);
          SY.ui.toast('已解除' + info.name + '绑定', 'success');
          rerender();
        });
      }
    });
  }

  /* =========================================================
     视图
     ========================================================= */
  const PANELS = {
    'co-create': { title: '智能体故事共创权限管理', html: panelCoCreate },
    'creator': { title: '创作者权益', html: panelCreator },
    'blacklist': { title: '黑名单管理', html: panelBlacklist },
    'roaming': { title: '消息漫游', html: panelRoaming },
    'permissions': { title: '系统权限', html: panelPermissions, bind: bindPermissions },
    'password': { title: '密码绑定', html: panelPassword, bind: bindPassword },
    'phone': { title: '绑定手机号', html: panelPhone, bind: bindPhone },
    'realname': { title: '实名认证', html: panelRealname, bind: bindRealname },
    'cache': { title: '缓存空间', html: panelCache, bind: bindCache },
    'help': { title: '反馈与帮助', html: panelHelp, bind: bindHelp },
    'email': { title: '反馈邮箱', html: panelEmail, bind: bindEmail },
    'about': { title: '关于应用', html: panelAbout, bind: bindAbout },
    'oauth': { title: '第三方账号', html: panelOAuth, bind: bindOAuth },
    'close': { title: '注销账号', html: panelCloseAccount, bind: bindCloseAccount }
  };

  function render(root, ctx) {
    const panelKey = ctx.params[0] ? decodeURIComponent(ctx.params[0]) : '';
    const panel = panelKey ? PANELS[panelKey] : null;
    const isPanel = !!panel;

    root.innerHTML = `
      <div class="st-page" id="st-page">
        <div class="st-top">
          <button class="st-back" id="st-back" type="button" aria-label="${isPanel ? '返回设置' : '返回'}">${IC.back}</button>
          <h1 class="st-title">${esc(isPanel ? panel.title : '设置')}</h1>
          <span class="st-top-right">${isPanel ? '' : 'Shenling Yue · 个性化与账号安全'}</span>
        </div>
        <div id="st-body"></div>
      </div>`;
    const pageEl = U.query('#st-page', root);
    const bodyEl = U.query('#st-body', root);

    function back() {
      if (isPanel) { location.hash = '#/settings'; return; }
      if (history.length > 1) history.back(); else location.hash = '#/profile';
    }
    U.query('#st-back', root).addEventListener('click', back);

    function rerender() {
      if (!document.body.contains(pageEl)) return;
      render(root, ctx);
      try { SY.emit('settings:change', S.settings()); } catch (e) {}
    }

    if (!isPanel) {
      bodyEl.innerHTML = mainListHtml();
      // 开关：持久化 + 即时生效 + 提示
      bodyEl.addEventListener('change', e => {
        const cb = e.target.closest('input[data-setting]');
        if (!cb) return;
        const key = cb.dataset.setting;
        const sw = SWITCHES.find(s => s.key === key);
        const val = cb.checked;
        S.saveSettings({ [key]: val });
        if (key === 'chatMusic' && !val && SY.chatMusic) SY.chatMusic.stop();
        if (sw) SY.ui.toast(val ? sw.on : sw.off, '', 2000);
      });
      U.query('#st-logout', bodyEl).addEventListener('click', () => confirmLogout());
    } else {
      bodyEl.innerHTML = panel.html();
      const doRerender = () => rerender();
      var panelCleanup = null;
      if (panel.bind) { const maybe = panel.bind(bodyEl, doRerender); if (typeof maybe === 'function') panelCleanup = maybe; }
      // 各子面板事件
      if (panelKey === 'co-create') {
        bodyEl.addEventListener('change', e => {
          const pol = e.target.closest('input[name="cocreate-policy"]');
          if (pol) {
            S.saveSettings({ storyCoCreate: pol.value });
            SY.ui.toast('故事共创范围已更新：' + ({ all: '所有旅人可申请', fav: '仅收藏过你作品的旅人', self: '仅自己' })[pol.value], 'success');
            return;
          }
          const ca = e.target.closest('input[data-cocreate-agent]');
          if (ca) {
            const a = S.getAgent(ca.dataset.cocreateAgent);
            if (a) { S.saveAgent(Object.assign({}, a, { allowCoCreate: ca.checked })); SY.ui.toast(ca.checked ? '已开放「' + a.name + '」的故事共创' : '已关闭「' + a.name + '」的故事共创', 'success'); rerender(); }
          }
        });
        bodyEl.addEventListener('click', e => {
          const mock = e.target.closest('#st-mock-req');
          if (mock) {
            const mine = S.customAgents();
            const target = mine[0] || S.data.agents[0];
            const list = (Array.isArray(S.get('coCreateRequests', [])) ? S.get('coCreateRequests', []) : []).slice();
            list.unshift({ id: U.uid('cr'), from: '云游客·旅人', agentId: target.id, agentName: target.name, note: '读完你的设定后被结局留住了，想接着写一段番外，可以吗？', ts: Date.now() });
            S.set('coCreateRequests', list);
            SY.ui.toast('已模拟收到一条共创申请', 'success');
            rerender();
            return;
          }
          const act = e.target.closest('[data-req-act]');
          if (act) {
            const list = (Array.isArray(S.get('coCreateRequests', [])) ? S.get('coCreateRequests', []) : []).filter(r => r.id !== act.dataset.id);
            S.set('coCreateRequests', list);
            SY.ui.toast(act.dataset.reqAct === 'approve' ? '已同意共创申请，对方可在授权范围内续写' : '已拒绝该共创申请', act.dataset.reqAct === 'approve' ? 'success' : '');
            rerender();
          }
        });
      }
      if (panelKey === 'blacklist') {
        const add = () => {
          const nameEl = U.query('#bl-name', bodyEl), reasonEl = U.query('#bl-reason', bodyEl), errEl = U.query('#bl-err', bodyEl);
          const res = blAdd(nameEl ? nameEl.value : '', reasonEl ? reasonEl.value : '');
          if (!res.ok) { if (errEl) errEl.textContent = res.error; return; }
          SY.ui.toast('已将「' + res.item.name + '」加入黑名单，相关作品不再出现在首页推荐', 'success', 2400);
          rerender();
        };
        const btn = U.query('#bl-add', bodyEl); if (btn) btn.addEventListener('click', add);
        const inp = U.query('#bl-name', bodyEl); if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        U.queryAll('[data-bl-del]', bodyEl).forEach(b => b.addEventListener('click', () => {
          const item = blList().find(x => x.id === b.dataset.blDel);
          blRemove(b.dataset.blDel);
          SY.ui.toast(item ? '已将「' + item.name + '」移出黑名单' : '已移出黑名单', 'success');
          rerender();
        }));
      }
      if (panelKey === 'roaming') {
        const prune = U.query('#roam-prune', bodyEl);
        if (prune) prune.addEventListener('click', async () => {
          const st = roamStats();
          if (!st.old) return;
          const d = roamDays();
          const ok = await SY.ui.confirm({ title: '整理过期消息？', message: '将清理 ' + st.old + ' 条超过 ' + d + ' 天的旧消息，' + d + ' 天内的聊天记录（' + st.inside + ' 条）完整保留。', okText: '整理旧消息' });
          if (!ok) return;
          const removed = roamPrune();
          SY.ui.toast('已整理 ' + removed + ' 条过期消息，漫游期内消息不受影响', 'success');
          rerender();
        });
        const syncBtn = U.query('#roam-sync-all', bodyEl);
        if (syncBtn) syncBtn.addEventListener('click', () => {
          if (window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline()) { SY.ui.toast('离线模式下无法同步，请先切回在线模式', '', 2400); return; }
          if (!(window.SY && SY.sync && SY.sync.syncNow)) { SY.ui.toast('当前环境未启用双端互联，无法手动同步', '', 2400); return; }
          const st = SY.sync.state ? SY.sync.state() : {};
          if (!st || !st.code) { SY.ui.toast('尚未绑定互联码：请先到「双端互联」创建或加入，再手动同步聊天记录', '', 2800); return; }
          SY.ui.toast('正在手动同步所有聊天记录…', '', 1600);
          Promise.resolve(SY.sync.syncNow({ manual: true })).then(r => {
            if (r && r.ok) SY.ui.toast('已手动同步所有聊天记录', 'success', 2400);
            else if (r && r.queued) SY.ui.toast('同步进行中，已排队', '', 1800);
            else if (r && r.error === 'offline_mode') SY.ui.toast('离线模式下无法同步', '', 2200);
            else if (r && r.error === 'not_bound') SY.ui.toast('尚未绑定互联码', '', 2200);
            else SY.ui.toast('同步未完成，请稍后重试', '', 2400);
          }).catch(() => SY.ui.toast('同步未完成，请稍后重试', '', 2400));
        });
      }
      if (panelKey === 'about') {
        // 定时展示当前版本
      }
    }
    return function cleanup() { if (typeof panelCleanup === 'function') { try { panelCleanup(); } catch (e) {} } };
  }

  SY.router.register('settings', render, { title: '设置', nav: 'profile' });

  /* =========================================================
     对外 API
     ========================================================= */
  SY.account = {
    isLoggedIn: isLoggedIn,
    setSession: setSession,
    ensureGate: ensureGate,
    openGate: gateOpen,
    closeGate: gateClose,
    security: getSec,
    logout: function () { confirmLogout(); }
  };
  SY.blacklist = { list: blList, isBlocked: blIsBlocked, add: blAdd, remove: blRemove };
  SY.moments = { list: momentList, tryTrigger: momentsTryTrigger };
  SY.chatMusic = { start: musicStart, stop: musicStop, playing: function () { return musicOn; }, supported: musicSupported };
  SY.cache = { put: cachePut, size: cacheSize, clear: cacheClear, keys: cacheKeys };
  SY.settingsCenter = { FEEDBACK_EMAIL: FEEDBACK_EMAIL, APP_VERSION: APP_VERSION, APP_BUILD: APP_BUILD, ROAMING_DAYS: ROAMING_DAYS, roamPrune: roamPrune, roamStats: roamStats, validIdCard: validIdCard };
})();
