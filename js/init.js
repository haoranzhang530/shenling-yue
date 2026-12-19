/* =========================================================
   启动（流水）
   侧栏用户信息 + 路由启动 + 全局小细节
   ========================================================= */
(function () {
  'use strict';

  function renderSideUser() {
    const el = document.getElementById('side-user');
    if (!el) return;
    const p = SY.store.profile();
    const mem = (window.SY.membership && SY.membership.isActive()) ? SY.membership : null;
    const cur = mem ? SY.membership.currentPlan() : 'free';
    const ring = cur === 'divine' ? 'av-ring-divine' : (cur === 'star' ? 'av-ring-star' : '');
    const badge = cur === 'divine' ? '<span class="mb-badge divine">♛ 星辰卡</span>' : (cur === 'star' ? '<span class="mb-badge star">✦ 星月卡</span>' : '');
    el.innerHTML = SY.avatar.html(SY.userAvatar(p), 36, ring) +
      '<div class="grow"><div class="su-name ellipsis">' + SY.util.esc(p.name) + '</div>' +
      '<div class="su-sub">' + (badge || 'AIGC 共创旅人') + '</div></div>';
    el.onclick = function () { location.hash = '#/profile'; };
    el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = '#/profile'; } };
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('title', '前往我的主页');
  }

  function renderSideAiStatus(cfg) {
    const el = document.getElementById('side-ai-status');
    if (!el) return;
    const c = (cfg && typeof cfg === 'object' && 'enabled' in cfg) ? cfg : ((window.SY && SY.llm && SY.llm.peek) ? SY.llm.peek() : null);
    const off = !!(window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline());
    const real = !!(c && c.enabled && !off);
    el.className = 'side-ai-status ' + (real ? 'real' : 'local');
    el.replaceChildren();
    const dot = document.createElement('span'); dot.className = 'sa-dot';
    const copy = document.createElement('span'); copy.className = 'sa-copy';
    const b = document.createElement('b'); const small = document.createElement('small');
    if (real) {
      b.textContent = '真实大模型 · 默认';
      small.textContent = (c.brand || 'Xingyan V1.2 Pro') + (c.model ? ' · ' + c.model : '');
      el.title = '在线模式默认调用真实 AI 大模型；进入对话可手动切换模型';
    } else if (off) {
      b.textContent = '离线模式 · 本地演绎';
      small.textContent = '联网并连接 server.py 后启用真实大模型';
      el.title = '当前为离线模式，真实大模型调用已暂停';
    } else if (c && !c.enabled) {
      const onlineReq = !!(window.SY && SY.llm && SY.llm.onlineRequired && SY.llm.onlineRequired());
      if (onlineReq) {
        b.textContent = '在线正式版 · 未连接服务';
        small.textContent = '前往「实用中心 → 在线服务」连接 server.py';
        el.title = '在线正式版需要连接在线服务端（server.py + 真实大模型）；离线演示已停用';
      } else {
        b.textContent = '本地开发 · 自动测试模式';
        small.textContent = '仅本地开发/测试保留；正式发行版必须连接在线服务';
        el.title = '当前为本地开发/测试环境且未配置真实大模型；正式发行版不会使用本地演示';
      }
    } else {
      b.textContent = '正在检测真实模型…';
      small.textContent = 'server.py · /api/chat/config';
      el.title = '正在检测真实大模型连接状态';
    }
    copy.appendChild(b); copy.appendChild(small); el.appendChild(dot); el.appendChild(copy);
  }

  function boot() {
    renderSideUser();
    renderSideAiStatus();
    if (window.SY && SY.llm && SY.llm.config && !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || ''))) {
      try { SY.llm.config().then(renderSideAiStatus, function () { renderSideAiStatus(); }); } catch (e) { renderSideAiStatus(); }
    }
    SY.on('llm:change', renderSideAiStatus);
    SY.on('mode:change', function () { renderSideAiStatus(); });
    SY.on('profile:change', renderSideUser);
    SY.on('membership:change', renderSideUser);
    SY.on('session:change', function () { if (SY.account && SY.account.ensureGate) SY.account.ensureGate(); });
    SY.router.start();
    if (SY.account && SY.account.ensureGate) SY.account.ensureGate();
    if (SY.updater && SY.updater.initAuto) SY.updater.initAuto();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
