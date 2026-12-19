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

  function boot() {
    renderSideUser();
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
