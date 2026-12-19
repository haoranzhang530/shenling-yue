/* =========================================================
   Shenling Yue · 全局页面升华
   - 路由切换进度条（所有页面）
   - 当前导航 aria-current 同步（无障碍）
   - 与 css/polish.css 配合的全局视觉细节
   ========================================================= */
(function () {
  'use strict';
  try { document.documentElement.classList.add('sy-polish'); } catch (e) { }

  function ensureProgress() {
    var el = document.getElementById('sy-route-progress');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sy-route-progress';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }
  var progress = ensureProgress();
  var progressTimer = null;
  function pulseRoute() {
    if (!progress) return;
    try { progress.classList.remove('run'); void progress.offsetWidth; progress.classList.add('run'); } catch (e) { }
    if (progressTimer) clearTimeout(progressTimer);
    progressTimer = setTimeout(function () { try { progress.classList.remove('run'); } catch (e) { } }, 760);
  }

  function markCurrentNav() {
    try {
      document.querySelectorAll('[data-nav]').forEach(function (el) {
        var on = el.classList.contains('active') || el.classList.contains('is-active');
        if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
      });
    } catch (e) { }
  }

  if (window.SY && typeof window.SY.on === 'function') {
    SY.on('route:change', function () { pulseRoute(); markCurrentNav(); });
  }
  markCurrentNav();
  setTimeout(markCurrentNav, 80);
})();
