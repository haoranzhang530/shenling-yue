/* =========================================================
   充值与会员 · 星玥会馆（流水 实现）
   路由 #/vip
   - 三档方案：凡尘旅人（免费）/ 星月卡 / 星辰卡
   - 月石充值（1 月石 ≈ ¥0.1，可用于开通/续费会员）
   - 权益：所有方案上下文限制彻底解除（单条消息上限兆亿字 = 1 万亿字；对话历史完整保留；记忆与自建智能体席位不设上限）；
           专属声线「月华 / 神谕」、徽章与头像光环为会员权益
   - 订单明细；状态写入 localStorage（sy_membership），并随「双端互联」同步
   ※ 演示模式：所有支付均为本地模拟，不接入任何真实支付渠道，不会产生真实扣费
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const KEY = 'membership';
  const DAY = 86400000;
  // 上下文限制彻底解除：单条消息 / 上下文上限为「兆亿字」（1 万亿字 = 10^12 字），超出会提示并阻止发送
  const CONTEXT_LIMIT = 1000000000000;
  const NO_LIMITS = { agents: Infinity, memories: Infinity, contextChars: CONTEXT_LIMIT };

  const PLANS = {
    free: {
      id: 'free', name: '凡尘旅人', icon: '✦', badge: '', ring: '', sub: '免费版',
      desc: '邂逅内置智能体、自由对话、浏览社区与阅读应用介绍。上下文与创作限制已彻底解除：对话与记忆不设上限、自建智能体不设席位、单条消息上限兆亿字。',
      limits: NO_LIMITS
    },
    star: {
      id: 'star', name: '星月卡', icon: '✦', badge: '星月卡', ring: 'star', sub: '¥25/月起',
      desc: '专属声线「月华」「神谕」、星环头像光环与星月卡徽章；上下文与创作自由度同样拉满，支持用月石开通 / 续费。',
      limits: NO_LIMITS,
      prices: {
        month: { price: 25, days: 30, label: '月付', months: 1 },
        quarter: { price: 68, days: 90, label: '季付', months: 3 },
        year: { price: 238, days: 365, label: '年付', months: 12 }
      }
    },
    divine: {
      id: 'divine', name: '星辰卡', icon: '♛', badge: '星辰卡', ring: 'divine', sub: '¥35/月起',
      desc: '全部专属声线开放，享神域头像光环与尊享徽章；上下文与创作自由度拉满，自建作品与记忆均不设上限。',
      limits: NO_LIMITS,
      prices: {
        month: { price: 35, days: 30, label: '月付', months: 1 },
        quarter: { price: 90, days: 90, label: '季付', months: 3 },
        year: { price: 268, days: 365, label: '年付', months: 12 }
      }
    }
  };

  const RECHARGE = [
    { id: 'p6', pay: 6, stones: 60, bonus: 0 },
    { id: 'p30', pay: 30, stones: 300, bonus: 30 },
    { id: 'p68', pay: 68, stones: 680, bonus: 80 },
    { id: 'p128', pay: 128, stones: 1280, bonus: 200 },
    { id: 'p328', pay: 328, stones: 3280, bonus: 680 }
  ];
  const PREMIUM_VOICES = ['月华', '神谕'];
  const PERK_TABLE = [
    ['上下文窗口 / 单条消息字数', '彻底解除 · 上限兆亿字', '彻底解除 · 上限兆亿字', '彻底解除 · 上限兆亿字'],
    ['每个智能体的记忆条数', '不限', '不限', '不限'],
    ['自建智能体席位', '不限', '不限', '不限'],
    ['专属声线「月华」「神谕」', false, true, true],
    ['头像光环 / 会员徽章', false, true, true],
    ['月石开通会员', false, true, true],
    ['双端互联同步会员状态', true, true, true]
  ];
  const METHOD_NAME = { wechat: '模拟微信支付', alipay: '模拟支付宝', stones: '月石余额' };

  /* ---------------- 状态与 API ---------------- */
  function normalize(m) {
    m = m && typeof m === 'object' ? m : {};
    return {
      plan: (m.plan === 'star' || m.plan === 'divine') ? m.plan : 'free',
      expireAt: Number(m.expireAt) || 0,
      stones: Math.max(0, Math.floor(Number(m.stones) || 0)),
      orders: Array.isArray(m.orders) ? m.orders.slice(0, 50) : [],
      updatedAt: Number(m.updatedAt) || 0
    };
  }
  function get() { return normalize(S.get(KEY, null)); }
  function save(patch) {
    const next = Object.assign({}, get(), patch, { updatedAt: Date.now() });
    S.set(KEY, next);
    SY.emit('membership:change', next);
    return next;
  }
  function currentPlan() {
    const m = get();
    return (m.plan !== 'free' && m.expireAt > Date.now()) ? m.plan : 'free';
  }
  function isActive() { return currentPlan() !== 'free'; }
  function daysLeft() {
    const m = get();
    if (m.plan === 'free' || m.expireAt <= Date.now()) return 0;
    return Math.max(1, Math.ceil((m.expireAt - Date.now()) / DAY));
  }
  function limits() { return PLANS[currentPlan()].limits; }
  function contextLimit() { return CONTEXT_LIMIT; }
  // 消息漫游天数随星卡等级：默认 60 天 / 星月卡 120 天 / 星辰卡 180 天（星野同款权益）
  const ROAMING_DAYS = { free: 60, star: 120, divine: 180 };
  function roamingDays(planId) { return ROAMING_DAYS[planId || currentPlan()] || 60; }
  function voiceAllowed(timbre) {
    if (PREMIUM_VOICES.indexOf(timbre) < 0) return true;
    return isActive();
  }
  function planMeta(planId) { return PLANS[planId] || PLANS.free; }

  function purchasePlan(planId, periodKey, method) {
    const p = PLANS[planId];
    if (!p || !p.prices) return { ok: false, error: 'bad_plan' };
    const term = p.prices[periodKey];
    if (!term) return { ok: false, error: 'bad_period' };
    const m = get();
    const cur = currentPlan();
    const cost = term.price * 10;
    if (method === 'stones') {
      if (m.stones < cost) return { ok: false, error: 'insufficient_stones' };
    } else {
      method = method === 'alipay' ? 'alipay' : 'wechat';
    }
    const base = (cur === planId) ? Math.max(Date.now(), m.expireAt) : Date.now();
    const expireAt = base + term.days * DAY;
    const suffix = cur === planId ? '（续费）' : ((cur === 'free') ? '' : '（升级）');
    const order = {
      id: U.uid('ord'), kind: 'plan',
      title: p.name + ' · ' + term.label + suffix,
      amount: method === 'stones' ? 0 : term.price,
      stonesCost: method === 'stones' ? cost : 0,
      stonesGain: 0, method: method, ts: Date.now(), status: '已完成'
    };
    const next = save({
      plan: planId, expireAt: expireAt,
      stones: method === 'stones' ? m.stones - cost : m.stones,
      orders: [order].concat(m.orders).slice(0, 50)
    });
    return { ok: true, order: order, state: next, upgraded: cur !== planId && cur !== 'free' };
  }

  function recharge(pkgId, method) {
    const pkg = RECHARGE.find(x => x.id === pkgId);
    if (!pkg) return { ok: false, error: 'bad_pkg' };
    method = method === 'alipay' ? 'alipay' : 'wechat';
    const m = get();
    const total = pkg.stones + pkg.bonus;
    const order = {
      id: U.uid('ord'), kind: 'recharge',
      title: '月石充值 · ' + total + ' 月石' + (pkg.bonus ? '（含加赠 ' + pkg.bonus + '）' : ''),
      amount: pkg.pay, stonesCost: 0, stonesGain: total, method: method, ts: Date.now(), status: '已完成'
    };
    const next = save({ stones: m.stones + total, orders: [order].concat(m.orders).slice(0, 50) });
    return { ok: true, order: order, state: next };
  }

  function promptUpgrade(opts) {
    opts = opts || {};
    SY.ui.modal({
      title: opts.title || '升级会员',
      body: `<p style="margin-bottom:4px">${opts.message || ''}</p>
        <div class="mb-pay-note" style="margin-top:10px">演示模式：充值与开通均为本地模拟，不会产生真实扣费。</div>`,
      actions: [
        { label: opts.cancelText || '先不了', kind: 'ghost' },
        { label: '去充值与会员', kind: 'gold', onClick: function () { location.hash = '#/vip'; } }
      ]
    });
  }

  SY.membership = {
    PLANS: PLANS, RECHARGE: RECHARGE, PREMIUM_VOICES: PREMIUM_VOICES, METHOD_NAME: METHOD_NAME,
    get: get, save: save, currentPlan: currentPlan, isActive: isActive, daysLeft: daysLeft,
    limits: limits, contextLimit: contextLimit, CONTEXT_LIMIT: CONTEXT_LIMIT, roamingDays: roamingDays, ROAMING_DAYS: ROAMING_DAYS, voiceAllowed: voiceAllowed, planMeta: planMeta,
    purchasePlan: purchasePlan, recharge: recharge, promptUpgrade: promptUpgrade
  };

  /* ---------------- 视图 ---------------- */
  const IC = {
    info: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 10.8V17"/><circle cx="12" cy="7.7" r=".9" fill="currentColor"/></svg>'
  };
  const cycles = { star: 'month', divine: 'month' };

  function fmtDate(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDateTime(ts) {
    const d = new Date(ts);
    return fmtDate(ts) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function cycleNote(planId, periodKey) {
    const p = PLANS[planId], term = p.prices[periodKey], base = p.prices.month.price;
    const full = base * term.months;
    const save = full - term.price;
    if (term.months === 1) return '按月续费，随时可停';
    return '折合 ¥' + (term.price / term.months).toFixed(1) + '/月' + (save > 0 ? ' · 省 ¥' + save : '');
  }

  function nowHtml() {
    const m = get();
    const cur = currentPlan();
    const p = PLANS[cur];
    const expired = m.plan !== 'free' && m.expireAt <= Date.now();
    const stateClass = 'mb-now plan-' + cur;
    const sub = cur === 'free'
      ? (expired ? '会员已于 ' + fmtDate(m.expireAt) + ' 过期' : '免费版 · 永久可用')
      : '有效期至 ' + fmtDate(m.expireAt) + ' · 剩余 ' + daysLeft() + ' 天';
    const perks = cur === 'divine'
      ? ['上下文限制已彻底解除 · 上限兆亿字', '记忆与席位不限', '专属声线 月华 · 神谕', '神域光环 · 尊享徽章']
      : cur === 'star'
        ? ['上下文限制已彻底解除 · 上限兆亿字', '记忆与席位不限', '专属声线 月华 · 神谕', '星环光环 · 星玥徽章']
        : ['上下文限制已彻底解除 · 上限兆亿字', '记忆与席位不限', '基础声线 6 种', '全部内置智能体'];
    return `
      <div class="${stateClass}">
        <div class="mb-now-main">
          <div class="mb-now-kicker">当前方案</div>
          <div class="mb-now-plan">
            <span class="crown">${p.icon}</span>
            <div>
              <h2>${U.esc(p.name)}</h2>
              <div class="sub">${U.esc(sub)}</div>
            </div>
          </div>
          <p class="mb-now-desc">${U.esc(p.desc)}</p>
          <div class="mb-now-perks">${perks.map(t => `<span class="tag ${cur === 'divine' ? 'violet' : (cur === 'star' ? 'gold' : 'plain')}">${U.esc(t)}</span>`).join('')}</div>
        </div>
        <div class="mb-now-side">
          <div class="mb-stones">
            <div><div class="lbl">月石余额</div><b>${m.stones}<small>月石 · 1 月石 ≈ ¥0.1</small></b></div>
            <span class="ico" aria-hidden="true">✦</span>
          </div>
          <a class="btn ${cur === 'free' ? 'btn-gold' : 'btn-primary'}" href="#mb-plans" id="mb-go-plans">${cur === 'free' ? '选择方案，开通会员' : '续费或升级方案'}</a>
        </div>
      </div>`;
  }

  function plansHtml() {
    const cur = currentPlan();
    function card(id) {
      const p = PLANS[id];
      const isCur = cur === id;
      const isPaid = id !== 'free';
      const cyc = isPaid ? (cycles[id] || 'month') : '';
      const term = isPaid ? p.prices[cyc] : null;
      const priceHtml = isPaid
        ? `<div class="mb-plan-price"><span class="cur">¥</span><b>${term.price}</b><span class="per">/ ${term.label.replace('付', '')}</span>${term.months > 1 ? `<span class="old">¥${p.prices.month.price * term.months}</span>` : ''}</div>`
        : `<div class="mb-plan-price"><span class="cur">¥</span><b>0</b><span class="per">/ 永久</span></div>`;
      const cyclesHtml = isPaid ? `
        <div class="mb-cycles" role="group" aria-label="${U.esc(p.name)} 时长">
          ${Object.keys(p.prices).map(k => `<button type="button" data-cycle="${k}" data-plan="${id}" class="${cyc === k ? 'active' : ''}">${p.prices[k].label}</button>`).join('')}
        </div>
        <div class="mb-cycle-note">${cycleNote(id, cyc)}</div>` : `<div class="mb-cycle-note">无需付费，注册即享</div>`;
      const perks = id === 'free'
        ? ['上下文限制<b>彻底解除</b> · 单条上限<b>兆亿字</b>', '对话上下文完整保留 · 记忆<b>不限条数</b>', '自建智能体<b>不设席位上限</b>', '基础声线 6 种（清泠 / 温润 / 低沉 / 清甜 / 磁性 / 电子）', '全部内置智能体、社区、工坊与对话']
        : id === 'star'
          ? ['上下文与创作限制<b>彻底解除</b> · 上限<b>兆亿字</b>', '记忆与自建智能体<b>不限</b>', '专属声线「<b>月华</b>」「<b>神谕</b>」', '<b>星环</b>头像光环 + <b>星月卡</b>徽章', '支持用月石开通 / 续费', '基础声线 6 种与其余全部功能']
          : ['上下文与创作限制<b>彻底解除</b> · 上限<b>兆亿字</b>', '记忆与自建智能体<b>不限</b>', '全部专属声线（月华 / 神谕）', '<b>神域</b>头像光环 + <b>星辰卡</b>徽章', '支持用月石开通 / 续费', '基础声线 6 种与其余全部功能'];
      let btn;
      if (id === 'free') {
        btn = `<button class="btn btn-ghost" type="button" disabled>${cur === 'free' ? '当前方案' : '基础方案'}</button>`;
      } else if (isCur) {
        btn = `<button class="btn ${id === 'star' ? 'btn-gold' : 'btn-primary'}" type="button" data-buy-plan="${id}" data-buy-period="${cyc}">续费${U.esc(p.name)}</button>`;
      } else if (cur === 'star' && id === 'divine') {
        btn = `<button class="btn btn-gold" type="button" data-buy-plan="${id}" data-buy-period="${cyc}">升级到星辰卡</button>`;
      } else if (cur === 'divine' && id === 'star') {
        btn = `<button class="btn btn-ghost" type="button" disabled>已是更高等级</button>`;
      } else {
        btn = `<button class="btn ${id === 'star' ? 'btn-gold' : 'btn-primary'}" type="button" data-buy-plan="${id}" data-buy-period="${cyc}">开通${U.esc(p.name)}</button>`;
      }
      const stonesPrice = isPaid ? `<div class="mb-stones-price">或 ${term.price * 10} 月石开通</div>` : '';
      return `<article class="mb-plan ${id} ${isCur ? 'current' : ''}" data-plan-card="${id}">
        ${isCur ? '<span class="mb-plan-flag badge jade">当前方案</span>' : (id === 'star' ? '<span class="mb-plan-flag badge">最受欢迎</span>' : '')}
        <div class="mb-plan-top"><span class="ic" aria-hidden="true">${p.icon}</span><div><h3>${U.esc(p.name)}</h3><div class="for">${U.esc(p.sub)}</div></div></div>
        ${priceHtml}
        ${cyclesHtml}
        <ul class="mb-perks">${perks.map(t => `<li><span class="ck">✓</span><span>${t}</span></li>`).join('')}</ul>
        ${btn}
        ${stonesPrice}
      </article>`;
    }
    return card('free') + card('star') + card('divine');
  }

  function pkgsHtml() {
    return RECHARGE.map(pkg => `
      <div class="mb-pkg">
        ${pkg.bonus ? `<span class="tag gold">加赠 ${Math.round(pkg.bonus / pkg.stones * 100)}%</span>` : ''}
        <span class="gem" aria-hidden="true">✦</span>
        <div class="amt">${pkg.stones + pkg.bonus}<small>月石</small></div>
        <div class="bonus ${pkg.bonus ? '' : 'none'}">${pkg.bonus ? '含加赠 ' + pkg.bonus : '基础档'}</div>
        <div class="price">¥${pkg.pay}</div>
        <button class="btn btn-ghost btn-sm" type="button" data-buy-pkg="${pkg.id}">充值</button>
      </div>`).join('');
  }

  function ordersHtml() {
    const m = get();
    if (!m.orders.length) return `<div class="mb-orders-empty">还没有订单。开通会员或充值月石后，记录会出现在这里（仅本机演示记录）。</div>`;
    return `<div class="mb-orders">` + m.orders.map(o => {
      const amount = o.kind === 'recharge'
        ? '¥' + o.amount
        : (o.stonesCost ? '-' + o.stonesCost + ' 月石' : '¥' + o.amount);
      return `<div class="mb-order">
        <span class="oi ${o.kind === 'recharge' ? 'recharge' : ''}">${o.kind === 'recharge' ? '✦' : '♛'}</span>
        <div class="grow" style="min-width:0">
          <div class="ot ellipsis">${U.esc(o.title)}</div>
          <div class="om">${fmtDateTime(o.ts)} · ${U.esc(METHOD_NAME[o.method] || o.method || '模拟支付')}</div>
        </div>
        <div class="oa"><b>${U.esc(amount)}</b><span>${U.esc(o.status || '已完成')}</span></div>
      </div>`;
    }).join('') + `</div>`;
  }

  function tableHtml() {
    return `<div class="mb-table-wrap" tabindex="0" role="region" aria-label="会员权益对比表"><table class="mb-table">
      <thead><tr><th>权益</th><th>凡尘旅人</th><th class="star">星月卡</th><th class="divine">星辰卡</th></tr></thead>
      <tbody>${PERK_TABLE.map(row => `<tr><td>${U.esc(row[0])}</td>${row.slice(1).map(v => v === true ? '<td class="yes">✓</td>' : (v === false ? '<td class="no">—</td>' : `<td>${U.esc(v)}</td>`)).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }

  /* ---------------- 收银台（模拟） ---------------- */
  function openCashier(req) {
    // req: { kind:'plan', plan, period } 或 { kind:'recharge', pkgId }
    let title, desc, price = 0, stonesCost = 0, payLabel;
    if (req.kind === 'plan') {
      const p = PLANS[req.plan], term = p && p.prices && p.prices[req.period];
      if (!p || !term) return;
      const cur = currentPlan();
      title = p.name + ' · ' + term.label + (cur === req.plan ? '（续费）' : (cur === 'free' ? '' : '（升级）'));
      desc = cur === 'free' || cur === req.plan
        ? (cur === req.plan ? '在现有有效期基础上顺延 ' + term.days + ' 天' : '开通后立即生效，有效期 ' + term.days + ' 天')
        : (cur === 'divine' ? '当前已是更高等级' : '升级立即生效，新方案时长从今日起算，原方案剩余时长不折抵');
      price = term.price; stonesCost = term.price * 10;
    } else if (req.kind === 'recharge') {
      const pkg = RECHARGE.find(x => x.id === req.pkgId);
      if (!pkg) return;
      title = '月石充值 · ' + (pkg.stones + pkg.bonus) + ' 月石';
      desc = pkg.bonus ? '含基础 ' + pkg.stones + ' + 加赠 ' + pkg.bonus + ' 月石' : '基础档月石包';
      price = pkg.pay; stonesCost = 0;
    } else return;

    const m = get();
    const orderId = U.uid('demo');
    let method = 'wechat';
    if (req.kind === 'plan' && m.stones >= stonesCost && stonesCost > 0) method = 'wechat';

    function payBody() {
      const qrText = 'shenling-yue-demo://pay?order=' + orderId + '&item=' + encodeURIComponent(title) + '&amount=' + price;
      const svg = typeof SY.qrSvg === 'function' ? SY.qrSvg(qrText) : '';
      return `
        <div class="mb-pay-item"><div><b>${U.esc(title)}</b><span>${U.esc(desc)} · 订单号 ${U.esc(orderId.slice(-6).toUpperCase())}</span></div><div class="price">¥${price}</div></div>
        <div class="mb-pay-methods" role="radiogroup" aria-label="支付方式">
          <button type="button" class="mb-pay-method ${method === 'wechat' ? 'active' : ''}" data-pay-method="wechat"><span class="radio"></span>模拟微信支付<span class="pm-tag">演示</span></button>
          <button type="button" class="mb-pay-method ${method === 'alipay' ? 'active' : ''}" data-pay-method="alipay"><span class="radio"></span>模拟支付宝<span class="pm-tag">演示</span></button>
          ${req.kind === 'plan' ? `<button type="button" class="mb-pay-method ${method === 'stones' ? 'active' : ''}" data-pay-method="stones" ${m.stones >= stonesCost ? '' : 'disabled'}><span class="radio"></span>月石余额支付<span class="pm-tag">${stonesCost} 月石 · 余额 ${m.stones}</span></button>` : ''}
        </div>
        <div class="mb-pay-qr" id="mb-pay-qrwrap" ${method === 'stones' ? 'hidden' : ''}>
          <div class="mb-pay-qrbox">${svg || '<span style="font-size:12px;color:#5b6680;padding:12px;text-align:center">演示二维码</span>'}</div>
          <div class="mb-pay-qr-hint">演示二维码 · 仅供展示，不会发起真实支付请求</div>
        </div>
        <div class="mb-pay-note">这是离线演示版：点击「确认支付（模拟）」即视为支付成功，<b>不会产生任何真实扣费</b>，也不会跳转任何支付平台。</div>
        <div class="row" style="justify-content:flex-end;margin-top:14px;gap:8px">
          <button class="btn btn-ghost" type="button" id="mb-pay-cancel">取消</button>
          <button class="btn btn-gold" type="button" id="mb-pay-confirm">${method === 'stones' ? '用 ' + stonesCost + ' 月石支付（模拟）' : '确认支付 ¥' + price + '（模拟）'}</button>
        </div>`;
    }

    SY.ui.modal({ title: '确认订单 · 演示支付', body: `<div id="mb-pay-root">${payBody()}</div>`, actions: [] });
    const rootEl = document.getElementById('mb-pay-root');
    if (!rootEl) return;

    function bindPay() {
      U.queryAll('[data-pay-method]', rootEl).forEach(b => {
        b.addEventListener('click', () => {
          if (b.disabled) return;
          method = b.dataset.payMethod;
          rootEl.innerHTML = payBody();
          bindPay();
        });
      });
      const cancel = U.query('#mb-pay-cancel', rootEl);
      if (cancel) cancel.addEventListener('click', () => SY.ui.closeModal());
      const ok = U.query('#mb-pay-confirm', rootEl);
      if (ok) ok.addEventListener('click', doPay);
    }
    function doPay() {
      let res;
      if (req.kind === 'plan') res = purchasePlan(req.plan, req.period, method);
      else res = recharge(req.pkgId, method);
      if (!res.ok) {
        const msg = res.error === 'insufficient_stones' ? '月石余额不足，请先充值或改用模拟在线支付' : '订单处理失败，请重试';
        SY.ui.toast(msg, 'error');
        return;
      }
      // 成功页
      const st = res.state;
      const cur = currentPlan();
      const detail = req.kind === 'plan'
        ? `${PLANS[cur].name} 已生效，有效期至 <b>${fmtDate(st.expireAt)}</b>（剩余 ${daysLeft()} 天）`
        : `月石已到账：<b>+${res.order.stonesGain}</b>，当前余额 <b>${st.stones}</b> 月石`;
      rootEl.innerHTML = `
        <div class="mb-pay-success">
          <div class="ok">✓</div>
          <h4>支付成功（模拟）</h4>
          <p>${U.esc(title)}<br>${detail}</p>
          <p style="color:var(--faint);font-size:12px;margin-top:8px">演示订单 ${U.esc(res.order.id.slice(-6).toUpperCase())} · ${U.esc(METHOD_NAME[res.order.method] || '模拟支付')} · 未产生真实扣费</p>
          <div class="row" style="justify-content:center;margin-top:16px">
            <button class="btn btn-primary" type="button" id="mb-pay-done">完成</button>
          </div>
        </div>`;
      const done = U.query('#mb-pay-done', rootEl);
      if (done) done.addEventListener('click', () => SY.ui.closeModal());
      SY.ui.toast(req.kind === 'plan' ? '已开通：' + PLANS[cur].name : '月石已到账', 'success', 2400);
      SY.emit('membership:change', st);
    }
    bindPay();
  }

  /* ---------------- 渲染入口 ---------------- */
  function render(root, ctx) {
    root.innerHTML = `
      <div class="mb-page" id="mb-page">
        <div class="mb-head">
          <div>
            <div class="eyebrow">MEMBERSHIP · 星玥会馆</div>
            <h1>充值与会员</h1>
            <p>自由度直接拉满：所有方案（含免费版）的上下文限制已彻底解除——单条消息上限兆亿字（1 万亿字）、对话历史完整保留、记忆与自建智能体席位均不设上限。开通星月卡或星辰卡，解锁专属声线「月华」「神谕」、头像光环与会员徽章；充值月石，可用于开通或续费会员。</p>
            <div style="margin-top:10px"><a class="btn btn-gold btn-sm" href="#/starcards" id="mb-starcards-link">✦ 星卡中心 · 星月卡 / 星辰卡（26 项特权）</a></div>
          </div>
          <div class="sy-status" id="mb-status"><i></i><span></span></div>
        </div>
        <div class="mb-honest"><span class="i">${IC.info}</span><span><b>演示模式说明：</b>本页所有充值、开通与支付流程均为本地模拟，不接入微信 / 支付宝等任何真实支付渠道，<b>不会产生真实扣费</b>；会员状态只保存在本机浏览器（并可在「双端互联」中同步到你的另一台设备）。</span></div>
        <div class="mb-freedom" id="mb-freedom">
          <span class="mb-freedom-ico" aria-hidden="true">∞</span>
          <div class="grow"><b>自由度拉满 · 所有上下文限制已彻底解除</b><span>单条消息上限兆亿字（1 万亿字 = 1,000,000,000,000 字）· 对话上下文完整保留不截断 · 记忆与自建智能体席位不设上限 · 超出字数会即时提示超出数量并阻止发送</span></div>
        </div>
        <div id="mb-now"></div>
        <h2 class="mb-sec-title" id="mb-plans"><span class="dot"></span>选择方案<small>可随时切换时长；升级立即生效，续费顺延有效期</small></h2>
        <div class="mb-plans" id="mb-plans-grid"></div>
        <h2 class="mb-sec-title"><span class="dot"></span>月石充值<small>1 月石 ≈ ¥0.1，可在结算时抵扣会员费用</small></h2>
        <div class="mb-pkgs" id="mb-pkgs"></div>
        <h2 class="mb-sec-title"><span class="dot"></span>权益对比</h2>
        <div id="mb-table"></div>
        <h2 class="mb-sec-title"><span class="dot"></span>我的订单<small>仅记录本机演示订单</small></h2>
        <div id="mb-orders"></div>
        <div class="mb-note"><b>补充说明：</b>所有方案（含免费版）均已彻底解除上下文限制：单条消息最多可输入兆亿字（1 万亿字，1,000,000,000,000 字），达到上限后输入框会实时显示已超出的字数并阻止发送；对话生成使用完整历史上下文（不再截断为最近几条），记忆条数与自建智能体席位均不设上限（数据仍受本机浏览器存储空间与 60 天消息漫游策略约束）。已创建的作品不会因方案变化被删除。专属声线「月华」「神谕」在工坊声线选择中向会员开放。本页为演示实现，正式上线需接入真实支付与订单系统。</div>
      </div>`;

    const pageEl = U.query('#mb-page', root);
    const nowEl = U.query('#mb-now', pageEl);
    const gridEl = U.query('#mb-plans-grid', pageEl);
    const pkgsEl = U.query('#mb-pkgs', pageEl);
    const tableEl = U.query('#mb-table', pageEl);
    const ordersEl = U.query('#mb-orders', pageEl);
    const statusEl = U.query('#mb-status', pageEl);

    function paintStatus() {
      const cur = currentPlan();
      const p = PLANS[cur];
      statusEl.classList.remove('online', 'offline');
      if (cur === 'free') { statusEl.classList.remove('online'); U.query('span', statusEl).textContent = '当前：凡尘旅人（免费版）'; }
      else { statusEl.classList.add('online'); U.query('span', statusEl).textContent = '当前：' + p.name + ' · 剩余 ' + daysLeft() + ' 天'; }
    }
    function paintAll() {
      nowEl.innerHTML = nowHtml();
      gridEl.innerHTML = plansHtml();
      pkgsEl.innerHTML = pkgsHtml();
      tableEl.innerHTML = tableHtml();
      ordersEl.innerHTML = ordersHtml();
      paintStatus();
    }
    function paintPlans() { gridEl.innerHTML = plansHtml(); }

    function onClick(e) {
      const t = e.target;
      if (!t || !t.closest) return;
      const cyc = t.closest('[data-cycle]');
      if (cyc) {
        cycles[cyc.dataset.plan] = cyc.dataset.cycle;
        paintPlans();
        return;
      }
      const bp = t.closest('[data-buy-plan]');
      if (bp) {
        const plan = bp.dataset.buyPlan;
        if (currentPlan() === 'divine' && plan === 'star') return;
        openCashier({ kind: 'plan', plan: plan, period: bp.dataset.buyPeriod || cycles[plan] || 'month' });
        return;
      }
      const bk = t.closest('[data-buy-pkg]');
      if (bk) { openCashier({ kind: 'recharge', pkgId: bk.dataset.buyPkg }); return; }
      if (t.closest('#mb-go-plans')) {
        const el = U.query('#mb-plans', pageEl);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    let destroyed = false;
    pageEl.addEventListener('click', onClick);
    const offMem = SY.on('membership:change', () => { if (!destroyed) paintAll(); });

    paintAll();

    return function cleanup() {
      destroyed = true;
      pageEl.removeEventListener('click', onClick);
      offMem();
    };
  }

  SY.router.register('vip', render, { title: '充值与会员', nav: 'profile' });
})();
