/* =========================================================
   神灵玥 Shenling Yue · 真实支付（Stripe Checkout / 后端口收款）
   - 默认行为不变：服务端未配置 STRIPE_SECRET_KEY 时，会员页继续使用演示收银台。
   - 一旦 /api/billing/config 返回 enabled:true：
       会员页的“开通/续费/充值”按钮会改为真实支付流程；
       价格由后端商品表计算，Stripe 托管收银台收款；
       Webhook 验签 / 回跳后的 /verify 核验通过后才发放权益。
   - 后端账户凭证保存在本机 localStorage；支付成功页显示恢复码，方便清数据前备份。
   ========================================================= */
(function () {
  'use strict';

  var SY = window.SY;
  if (!SY || !SY.router || !SY.membership) return;
  var U = SY.util, S = SY.store;
  var TOKEN_KEY = 'billing_token';
  var TS_KEY = 'billing_ts';

  var state = {
    config: null,
    configLoading: null,
    unavailable: false,
    account: null,
    accountLoading: null,
    pollTimer: null,
    applied: false,
    replaying: false
  };

  function enabled() { return !!(state.config && state.config.enabled); }
  function token() { return String(S.get(TOKEN_KEY, '') || ''); }
  function setToken(t) { if (t) S.set(TOKEN_KEY, t); else S.remove(TOKEN_KEY); }
  function modeAllowsNetwork() {
    return !(window.SY && SY.mode && !SY.mode.networkAllowed());
  }

  function api(method, path, body, opts) {
    opts = opts || {};
    if (!modeAllowsNetwork()) return Promise.resolve({ ok: false, status: 0, json: null, error: 'offline_mode' });
    var headers = {};
    if (body != null) headers['Content-Type'] = 'application/json';
    if (!opts.noAuth) {
      var t = opts.token || token();
      if (t) headers['X-Billing-Token'] = t;
    }
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 14000) : null;
    return fetch(path, {
      method: method,
      headers: headers,
      body: body != null ? JSON.stringify(body) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
      cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (json) {
        return { ok: r.ok, status: r.status, json: json };
      });
    }).catch(function () {
      return { ok: false, status: 0, json: null, error: 'network' };
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r;
    });
  }

  function loadConfig(force) {
    if (!force && state.config && !state.unavailable) return Promise.resolve(state.config);
    if (state.configLoading && !force) return state.configLoading;
    if (!modeAllowsNetwork() || typeof fetch !== 'function' || location.protocol === 'file:' || (document.querySelector && document.querySelector('meta[name="sy-billing-disabled"]'))) {
      state.unavailable = true;
      state.config = { enabled: false, unavailable: true };
      return Promise.resolve(state.config);
    }
    var p = api('GET', '/api/billing/config', null, { noAuth: true }).then(function (r) {
      if (r.ok && r.json && Object.prototype.hasOwnProperty.call(r.json, 'enabled')) {
        state.config = r.json;
        state.unavailable = false;
        if (r.json.enabled) {
          SY.membership.METHOD_NAME.stripe = 'Stripe 安全支付';
        }
      } else {
        state.unavailable = true;
        state.config = { enabled: false, unavailable: true };
      }
      return state.config;
    });
    state.configLoading = p;
    p.then(function () { state.configLoading = null; }, function () { state.configLoading = null; });
    return p;
  }

  function rememberServerMembership(m, force) {
    if (!m) return false;
    var ts = Number(m.updatedAt) || 0;
    var prevTs = Number(S.get(TS_KEY, 0)) || 0;
    if (!force && ts <= prevTs) return false;
    SY.membership.save({
      plan: m.plan,
      expireAt: m.expireAt,
      stones: m.stones,
      orders: Array.isArray(m.orders) ? m.orders : []
    });
    S.set(TS_KEY, ts || Date.now());
    return true;
  }

  function ensureAccount() {
    if (state.account) return Promise.resolve(state.account);
    if (state.accountLoading) return state.accountLoading;
    var t = token();
    var first = t
      ? api('GET', '/api/billing/account', null).then(function (r) {
          if (r.ok && r.json) return r;
          if (r.status === 401) { setToken(''); return null; }
          return r;
        })
      : Promise.resolve(null);
    var p = first.then(function (r) {
      if (r && r.ok && r.json) {
        state.account = r.json;
        rememberServerMembership(r.json.membership, false);
        return r.json;
      }
      if (r && r.status && r.status !== 401 && r.status !== 404) return null;
      return api('POST', '/api/billing/account', {}, { noAuth: true }).then(function (r2) {
        if (r2.ok && r2.json && r2.json.token) {
          setToken(r2.json.token);
          S.set(TS_KEY, Number(r2.json.membership && r2.json.membership.updatedAt) || Date.now());
          state.account = r2.json;
          return r2.json;
        }
        return null;
      });
    }).then(function (acc) {
      state.accountLoading = null;
      return acc;
    }, function () { state.accountLoading = null; return null; });
    state.accountLoading = p;
    return p;
  }

  function applyMembership(m, force) {
    if (!m) return;
    if (state.account) state.account.membership = m;
    rememberServerMembership(m, force !== false);
  }

  function stopPoll() {
    if (state.pollTimer) { clearTimeout(state.pollTimer); state.pollTimer = null; }
  }

  function syncAccount(force) {
    return ensureAccount().then(function (acc) {
      if (!acc) return null;
      return api('GET', '/api/billing/account', null).then(function (r) {
        if (r.ok && r.json && r.json.membership) {
          state.account = r.json;
          if (rememberServerMembership(r.json.membership, !!force)) {
            /* applied */
          }
          return r.json;
        }
        return acc;
      });
    });
  }

  function pollOrder(orderId, tries) {
    if (state.pollTimer) { clearTimeout(state.pollTimer); state.pollTimer = null; }
    if (tries <= 0) {
      SY.ui.toast('支付结果暂时还没确认，请稍后刷新会员页查看', '', 3600);
      return;
    }
    state.pollTimer = setTimeout(function () {
      state.pollTimer = null;
      api('POST', '/api/billing/orders/' + encodeURIComponent(orderId) + '/verify', {}).then(function (r) {
        if (r.ok && r.json) {
          var st = r.json.order && r.json.order.status;
          if (st === 'paid') {
            applyMembership(r.json.membership, true);
            SY.ui.toast('支付成功，会员 / 月石权益已由后端发放', 'success', 3200);
            return;
          }
          if (st === 'failed' || st === 'expired') {
            SY.ui.toast('支付未完成或已取消，没有产生权益扣款', '', 3200);
            return;
          }
        }
        pollOrder(orderId, tries - 1);
      });
    }, 2000);
  }

  function verifyAndPoll(orderId) {
    SY.ui.toast('正在确认支付结果…', '', 2200);
    api('POST', '/api/billing/orders/' + encodeURIComponent(orderId) + '/verify', {}).then(function (r) {
      if (r.ok && r.json && r.json.order && r.json.order.status === 'paid') {
        applyMembership(r.json.membership, true);
        SY.ui.toast('支付成功，会员 / 月石权益已由后端发放', 'success', 3200);
        return;
      }
      if (r.status === 401 || r.status === 404) {
        SY.ui.toast('找不到对应的支付订单或支付账户凭证', 'error', 3200);
        return;
      }
      pollOrder(orderId, 30);
    });
  }

  function cleanVipQuery() {
    try { history.replaceState(null, '', '#/vip'); } catch (e) {}
  }

  function decorateVipPage() {
    if (!enabled()) return;
    var page = U.query('.mb-page');
    if (!page) return;
    page.classList.add('real-billing');
    var honest = U.query('.mb-honest', page);
    if (honest) {
      honest.classList.add('bill-real-banner');
      honest.innerHTML = '<span class="i">✓</span><span><b>真实支付已启用：</b>开通会员与月石充值将前往 <b>Stripe 托管收银台</b>，商品价格由后端计算。支付成功后由后端验签 / 核验并发放权益，未完成支付不会到账。 <button type="button" class="bill-restore-link" id="bill-restore">恢复支付账号</button></span>';
      var restore = U.query('#bill-restore', honest);
      if (restore) restore.addEventListener('click', openRestorePrompt);
    }
    var h1 = U.query('.mb-head h1', page);
    if (h1 && !U.query('.bill-real-flag', h1)) {
      h1.insertAdjacentHTML('beforeend', ' <span class="bill-real-flag">真实支付</span>');
    }
    var note = U.query('.mb-note', page);
    if (note) {
      note.innerHTML = '<b>补充说明：</b>真实支付由后端创建订单并验证；当前免登录账户的支付凭证保存在本机浏览器，清除数据或更换设备前，请先在支付弹层保存恢复码。权益与原有双端同步兼容。';
    }
    U.queryAll('.mb-sec-title small', page).forEach(function (s) {
      if (s.textContent.indexOf('演示订单') >= 0) s.textContent = '由后端支付核验后记录';
    });
    var empty = U.query('.mb-orders-empty', page);
    if (empty) empty.textContent = '还没有订单。真实支付成功的订单会在后端核验后出现在这里。';
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { SY.ui.toast('恢复码已复制', 'success'); }, function () {});
        return;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      SY.ui.toast('恢复码已复制', 'success');
    } catch (e) { SY.ui.toast('复制失败，请手动选中恢复码复制', 'error'); }
  }

  function recoveryHtml(tok) {
    return '<details class="bill-recovery"><summary>支付账号恢复码（清除浏览器数据前建议保存）</summary>' +
      '<code>' + U.esc(tok || '') + '</code>' +
      '<button class="btn btn-ghost btn-sm bill-copy" type="button" id="bill-copy">复制恢复码</button>' +
      '<p>权益与订单绑定这个凭证；清除浏览器数据前请自行保存。当前设备无需每次输入。</p></details>';
  }

  function setError(msg) {
    var el = document.getElementById('bill-err');
    if (el) { el.classList.remove('is-muted'); el.textContent = msg || ''; }
  }
  function setBusy(on, label) {
    var stripe = document.getElementById('bill-stripe');
    var stones = document.getElementById('bill-stones');
    if (stripe) { stripe.disabled = !!on; if (on && label) stripe.textContent = label; }
    if (stones) stones.disabled = !!on;
  }

  function messageOf(r) {
    if (!r) return '网络异常，请稍后重试';
    if (r.json && (r.json.message || r.json.error)) return r.json.message || r.json.error;
    if (r.status === 0) return '网络异常，请确认服务端可访问后重试';
    return '请求失败（HTTP ' + r.status + '）';
  }

  function modalShell(title, bodyHtml) {
    SY.ui.modal({ title: title, body: bodyHtml, actions: [] });
  }

  function bindRecovery() {
    var tx = token();
    var btn = document.getElementById('bill-copy');
    if (btn) btn.addEventListener('click', function () { copyText(tx); });
  }

  function openPlanPay(planId, period) {
    var p = SY.membership.PLANS[planId];
    if (!p || !p.prices || !p.prices[period]) { SY.ui.toast('方案不存在', 'error'); return; }
    var term = p.prices[period];
    var title = p.name + ' · ' + term.label;
    ensureAccount().then(function (acc) {
      if (!acc) { SY.ui.toast('无法连接真实支付服务，请检查后端是否运行', 'error', 3000); return; }
      var stonesCost = Number(term.price) * 10;
      var stones = Number(acc.membership && acc.membership.stones) || 0;
      var body = '<div class="bill-pay">' +
        '<div class="mb-pay-item"><div><b>' + U.esc(title) + '</b><span>服务端计价 · Stripe 托管收银台</span></div><span class="price">¥' + U.esc(String(term.price)) + '</span></div>' +
        '<div class="mb-pay-note">真实支付：点击后将跳转到 Stripe 安全收银台；支付成功后由后端验签 / 核验支付结果，再发放会员权益。</div>' +
        '<div class="bill-pay-actions">' +
          '<button class="btn btn-primary" id="bill-stripe" type="button">Stripe 安全支付</button>' +
          (stones >= stonesCost ? '<button class="btn btn-gold" id="bill-stones" type="button">月石余额支付（' + stonesCost + ' 月石）</button>' : '') +
          '<button class="btn btn-ghost" id="bill-cancel" type="button">取消</button>' +
        '</div>' +
        '<div class="bill-pay-err" id="bill-err" role="status" aria-live="polite"></div>' +
        recoveryHtml(token()) +
      '</div>';
      modalShell('真实支付 · ' + title, body);
      bindRecovery();
      var cancel = document.getElementById('bill-cancel');
      if (cancel) cancel.addEventListener('click', function () { SY.ui.closeModal(); });
      var stripe = document.getElementById('bill-stripe');
      if (stripe) stripe.addEventListener('click', function () {
        if (!stripe.isConnected) return;
        setError('');
        setBusy(true, '正在创建订单…');
        api('POST', '/api/billing/orders', { kind: 'plan', planId: planId, period: period }).then(function (r) {
          if (r.ok && r.json && r.json.paymentUrl) {
            if (document.getElementById('bill-stripe')) location.href = r.json.paymentUrl;
            return;
          }
          setBusy(false);
          if (stripe) stripe.textContent = 'Stripe 安全支付';
          setError(messageOf(r));
        });
      });
      var sb = document.getElementById('bill-stones');
      if (sb) sb.addEventListener('click', function () {
        setError('');
        setBusy(true, '正在创建订单…');
        api('POST', '/api/billing/spend', { planId: planId, period: period }).then(function (r) {
          if (r.ok && r.json && r.json.ok) {
            applyMembership(r.json.membership, true);
            SY.ui.closeModal();
            SY.ui.toast('月石支付成功，会员权益已由后端发放', 'success', 3000);
            return;
          }
          setBusy(false);
          var s = document.getElementById('bill-stripe');
          if (s) s.textContent = 'Stripe 安全支付';
          setError(messageOf(r));
        });
      });
    });
  }

  function openRechargePay(packId) {
    var pkg = null;
    (SY.membership.RECHARGE || []).forEach(function (x) { if (x.id === packId) pkg = x; });
    if (!pkg) { SY.ui.toast('充值档位不存在', 'error'); return; }
    var total = Number(pkg.stones) + Number(pkg.bonus || 0);
    var title = '月石充值 · ' + total + ' 月石';
    ensureAccount().then(function (acc) {
      if (!acc) { SY.ui.toast('无法连接真实支付服务，请检查后端是否运行', 'error', 3000); return; }
      var body = '<div class="bill-pay">' +
        '<div class="mb-pay-item"><div><b>' + U.esc(title) + '</b><span>服务端计价 · Stripe 托管收银台</span></div><span class="price">¥' + U.esc(String(pkg.pay)) + '</span></div>' +
        '<div class="mb-pay-note">真实支付：支付成功后由后端发放月石（含加赠），并同步到当前会员账户。</div>' +
        '<div class="bill-pay-actions">' +
          '<button class="btn btn-primary" id="bill-stripe" type="button">Stripe 安全支付</button>' +
          '<button class="btn btn-ghost" id="bill-cancel" type="button">取消</button>' +
        '</div>' +
        '<div class="bill-pay-err" id="bill-err" role="status" aria-live="polite"></div>' +
        recoveryHtml(token()) +
      '</div>';
      modalShell('真实支付 · ' + title, body);
      bindRecovery();
      var cancel = document.getElementById('bill-cancel');
      if (cancel) cancel.addEventListener('click', function () { SY.ui.closeModal(); });
      var stripe = document.getElementById('bill-stripe');
      if (stripe) stripe.addEventListener('click', function () {
        if (!stripe.isConnected) return;
        setError('');
        setBusy(true, '正在创建订单…');
        api('POST', '/api/billing/orders', { kind: 'recharge', packId: packId }).then(function (r) {
          if (r.ok && r.json && r.json.paymentUrl) {
            if (document.getElementById('bill-stripe')) location.href = r.json.paymentUrl;
            return;
          }
          setBusy(false);
          if (stripe) stripe.textContent = 'Stripe 安全支付';
          setError(messageOf(r));
        });
      });
    });
  }

  function openRestorePrompt() {
    SY.ui.modal({
      title: '恢复支付账号',
      body: '<p style="margin-bottom:4px">把此前保存的支付账号恢复码粘贴到下面，会从服务端取回对应的会员与月石权益。</p>' +
        '<div class="field"><label for="bill-restore-code">支付账号恢复码</label>' +
        '<textarea class="textarea" id="bill-restore-code" rows="3" autocomplete="off" spellcheck="false" placeholder="粘贴恢复码…"></textarea></div>' +
        '<div class="bill-pay-err" id="bill-err" role="status" aria-live="polite"></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '验证并恢复', kind: 'primary', onClick: function () {
            var el = document.getElementById('bill-restore-code');
            var err = document.getElementById('bill-err');
            var val = el ? el.value.trim() : '';
            if (val.length < 24) { if (err) err.textContent = '恢复码格式不正确'; return false; }
            if (err) { err.textContent = '正在验证恢复码…'; err.classList.add('is-muted'); }
            api('GET', '/api/billing/account', null, { token: val }).then(function (r) {
              if (!r.ok || !r.json || !r.json.membership) {
                if (err) { err.classList.remove('is-muted'); err.textContent = messageOf(r); }
                return;
              }
              setToken(val);
              state.account = r.json;
              S.set(TS_KEY, Number(r.json.membership.updatedAt) || Date.now());
              applyMembership(r.json.membership, true);
              SY.ui.closeModal();
              SY.ui.toast('支付账号已恢复，当前权益已同步', 'success', 3000);
              decorateVipPage();
            });
            return false;
          }
        }
      ]
    });
  }

  /* ---- 接管会员页上的购买按钮：仅在真实支付启用时生效 ---- */
  document.addEventListener('click', function (e) {
    if (String(location.hash || '').indexOf('#/vip') !== 0) return;
    var t = e.target;
    if (!t || !t.closest || !t.closest('.mb-page')) return;
    var planBtn = t.closest('[data-buy-plan]');
    var pkgBtn = t.closest('[data-buy-pkg]');
    if (!planBtn && !pkgBtn) return;
    if (state.replaying) return;
    if (!enabled()) {
      if (!state.config && state.configLoading) {
        e.preventDefault();
        e.stopImmediatePropagation();
        state.configLoading.then(function (cfg) {
          if (cfg && cfg.enabled) {
            if (planBtn) openPlanPay(planBtn.dataset.buyPlan, planBtn.dataset.buyPeriod || 'month');
            else if (pkgBtn) openRechargePay(pkgBtn.dataset.buyPkg);
          } else {
            state.replaying = true;
            try { (planBtn || pkgBtn).click(); } finally { state.replaying = false; }
          }
        });
      }
      return;
    }
    if (planBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openPlanPay(planBtn.dataset.buyPlan, planBtn.dataset.buyPeriod || 'month');
      return;
    }
    if (pkgBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openRechargePay(pkgBtn.dataset.buyPkg);
    }
  }, true);

  /* ---- 会员页轻量装饰：只在真实支付开启时运行 ---- */
  function onRoute(ctx) {
    stopPoll();
    if (!ctx || ctx.name !== 'vip') return;
    loadConfig(true).then(function (cfg) {
      if (!cfg || !cfg.enabled) return;
      decorateVipPage();
      return syncAccount().then(function (acc) {
        if (!acc) return;
        decorateVipPage();
        var q = ctx.query || {};
        if (q.billing === 'return' && q.order) {
          cleanVipQuery();
          verifyAndPoll(q.order);
        } else if (q.billing === 'cancel') {
          cleanVipQuery();
          SY.ui.toast('已取消支付，没有产生扣款', '', 2800);
        }
      });
    });
  }

  SY.on('route:change', onRoute);
  SY.on('membership:change', function () {
    if (!enabled()) return;
    if (String(location.hash || '').indexOf('#/vip') === 0) {
      setTimeout(function () { decorateVipPage(); }, 0);
    }
  });

  /* 只有落在会员页时才探测配置；静态官网不会在普通页面产生一次 404。 */
  if (String(location.hash || '').indexOf('#/vip') === 0) loadConfig(true);

  var origPrompt = SY.membership.promptUpgrade;
  SY.membership.promptUpgrade = function (opts) {
    if (!enabled()) return origPrompt.apply(SY.membership, arguments);
    opts = opts || {};
    SY.ui.modal({
      title: opts.title || '升级会员',
      body: '<p style="margin-bottom:4px">' + (opts.message || '') + '</p>' +
        '<div class="mb-pay-note" style="margin-top:10px">真实支付模式：前往会员页由后端创建 Stripe 订单，支付确认后发放权益。</div>',
      actions: [
        { label: opts.cancelText || '先不了', kind: 'ghost' },
        { label: '去充值与会员', kind: 'gold', onClick: function () { location.hash = '#/vip'; } }
      ]
    });
  };

  SY.billing = {
    config: function () { return state.config; },
    enabled: enabled,
    ensureAccount: ensureAccount,
    syncAccount: syncAccount,
    openPlanPay: openPlanPay,
    openRechargePay: openRechargePay,
    state: state
  };
})();
