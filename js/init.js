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
    el.innerHTML = SY.avatar.html(SY.userAvatar(p), 36) +
      '<div class="grow"><div class="su-name ellipsis">' + SY.util.esc(p.name) + '</div>' +
      '<div class="su-sub">AIGC 共创旅人</div></div>';
    el.onclick = function () { location.hash = '#/profile'; };
    el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = '#/profile'; } };
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', '前往我的主页');
  }

  function boot() {
    renderSideUser();
    SY.on('profile:change', renderSideUser);
    SY.router.start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
