/* =========================================================
   Shenling Yue · 星卡中心（星月卡 / 星辰卡）
   路由 #/starcards
   参考《星野》会员页的信息结构，以原创代码与样式实现：
     - 顶部 星月卡 / 星辰卡 切换
     - 月卡 / 季卡 / 年卡 三档一次性购买费用（星辰卡：35 / 90 / 268，年卡原价 340）
     - 权益说明：记忆特权 / 对话特权 / 外观与体验 / 更多特权，共 26 项
     - 底部固定「¥N元 立即开通」+ 付费服务协议
     - 演示支付（模拟微信 / 模拟支付宝 / 月石余额），复用 SY.membership.purchasePlan
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;
  const ICO = {
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>'
  };

  const TIERS = {
    moon: {
      key: 'moon', name: '星月卡', planId: 'star', subtitle: '解锁 26 项高级会员特权',
      prices: {
        month: { label: '月卡', price: 25, orig: 0, days: 30, per: '¥0.8/天', ribbon: '' },
        quarter: { label: '季卡', price: 68, orig: 0, days: 90, per: '¥22.7/月', ribbon: '' },
        year: { label: '年卡', price: 238, orig: 0, days: 365, per: '¥19.8/月', ribbon: '' }
      }
    },
    star: {
      key: 'star', name: '星辰卡', planId: 'divine', subtitle: '解锁 26 项高级会员特权',
      prices: {
        month: { label: '月卡', price: 35, orig: 0, days: 30, per: '¥1.2/天', ribbon: '' },
        quarter: { label: '季卡', price: 90, orig: 0, days: 90, per: '¥30.0/月', ribbon: '' },
        year: { label: '年卡', price: 268, orig: 340, days: 365, per: '¥22.3/月', ribbon: '秋季优惠季' }
      }
    }
  };

  /* 26 项高级会员特权（按截图分组与数值）*/
  const PERK_GROUPS = [
    {
      title: '记忆特权', rows: [
        ['记忆保留时长', 'NEW', '更多', '永久'],
        ['编辑与锁定记忆', 'NEW', '部分支持', '全部支持'],
        ['固定重要事件', 'NEW', '5', '10'],
        ['记忆自动更新', 'NEW', '中等', '最快']
      ]
    },
    {
      title: '对话特权', rows: [
        ['更多消息漫游天数', 'NEW', '120', '180'],
        ['每日常规对话无限畅聊', '', '✓', '✓'],
        ['角色记忆增强', '', '—', '✓'],
        ['每日免费思考模型次数', '', '—', '✓'],
        ['角色回复速度提升', '', '✓', '✓'],
        ['自定义聊天气泡', '', '✓', '✓'],
        ['更多回复灵感', '', '✓', '✓'],
        ['更多重说换一换次数', '', '—', '6'],
        ['更多灵感回复换一换次数', '', '—', '✓'],
        ['更多改写次数', '', '10', '20']
      ]
    },
    {
      title: '外观与体验', rows: [
        ['专属声线「月华」「神谕」', '', '✓', '✓'],
        ['星环 / 神域头像光环', '', '✓', '✓'],
        ['星月卡 / 星辰卡徽章', '', '✓', '✓'],
        ['专属头像框', '', '—', '✓'],
        ['气泡装饰样式', '', '✓', '✓'],
        ['个人主页装扮', '', '✓', '✓'],
        ['专属入场动效', '', '—', '✓']
      ]
    },
    {
      title: '更多特权', rows: [
        ['记忆导出与备份', '', '✓', '✓'],
        ['聊天记录漫游同步', '', '✓', '✓'],
        ['抢先体验新功能', '', '—', '✓'],
        ['专属客服通道', '', '✓', '✓'],
        ['年度纪念徽章', '', '—', '✓']
      ]
    }
  ];
  function perkCount() { return PERK_GROUPS.reduce((n, g) => n + g.rows.length, 0); }

  function render(root, ctx) {
    const state = { tier: (ctx && ctx.query && ctx.query.tier === 'moon') ? 'moon' : 'star', period: 'year' };
    const mem = SY.membership;
    const page = document.createElement('div');
    page.className = 'sc-page';
    root.innerHTML = '';
    root.appendChild(page);

    function priceOf(tk, pk) { return TIERS[tk].prices[pk]; }
    function curPlan() { return mem.currentPlan(); }
    function btnLabel(tk, pk) {
      const t = TIERS[tk], cur = curPlan();
      if (cur === 'divine' && tk === 'moon') return '已是更高等级';
      const p = priceOf(tk, pk);
      if (cur === t.planId) return p.price + '元 续费' + t.name;
      if (cur === 'star' && tk === 'star') return p.price + '元 立即升级';
      return p.price + '元 立即开通';
    }

    function paint() {
      const t = TIERS[state.tier];
      const p = priceOf(state.tier, state.period);
      const cur = curPlan();
      const curMeta = mem.planMeta(cur);
      const curDays = mem.daysLeft();
      const activeTier = cur === 'star' ? 'moon' : cur === 'divine' ? 'star' : '';
      const disabled = cur === 'divine' && state.tier === 'moon';

      page.innerHTML = `
        <div class="sc-bg" aria-hidden="true"></div>
        <header class="sc-top">
          <button class="sc-back" id="sc-back" type="button" aria-label="返回">${ICO.back}</button>
          <div class="sc-tabs" role="tablist" aria-label="星卡类型">
            <button type="button" role="tab" data-sc-tier="moon" aria-selected="${state.tier === 'moon'}" class="${state.tier === 'moon' ? 'active' : ''}">星月卡</button>
            <button type="button" role="tab" data-sc-tier="star" aria-selected="${state.tier === 'star'}" class="${state.tier === 'star' ? 'active' : ''}">星辰卡</button>
          </div>
          <span class="sc-top-sp"></span>
        </header>

        <section class="sc-hero">
          <div class="sc-hero-title">
            <h1>开通${U.esc(t.name)}</h1>
            <span class="sc-cur">${cur === 'free' ? '当前：凡尘旅人' : '当前：' + U.esc(curMeta.name) + (curDays ? ' · 剩余 ' + curDays + ' 天' : '')}</span>
          </div>
          <p class="sc-sub">${U.esc(t.subtitle)}</p>
          <div class="sc-price-grid" role="group" aria-label="选择时长">
            ${['month', 'quarter', 'year'].map(pk => {
              const pr = priceOf(state.tier, pk);
              const on = state.period === pk;
              return `<button type="button" class="sc-price ${on ? 'active' : ''}" data-sc-period="${pk}" aria-pressed="${on}">
                ${pr.ribbon ? `<span class="sc-ribbon">${U.esc(pr.ribbon)}</span>` : ''}
                <span class="sc-price-inner">
                  <span class="sc-p-label">${U.esc(pr.label)}</span>
                  <span class="sc-p-amount"><b>${pr.price}</b>元</span>
                  ${pr.orig ? `<span class="sc-p-orig">${pr.orig}元</span>` : ''}
                </span>
                <span class="sc-p-per">${U.esc(pr.per)}</span>
              </button>`;
            }).join('')}
          </div>
          <p class="sc-once">此选项为一次性购买费用</p>
        </section>

        <section class="sc-perks" aria-label="权益说明">
          <div class="sc-perks-head">
            <button type="button" class="sc-perks-title" id="sc-perks-info">权益说明 <span aria-hidden="true">${ICO.chev}</span></button>
            <span class="sc-col-moon ${state.tier === 'moon' ? 'on' : ''}">星月卡</span>
            <span class="sc-col-star ${state.tier === 'star' ? 'on' : ''}">星辰卡</span>
            <span class="sc-col-moon-bg ${state.tier === 'moon' ? 'on' : ''}" aria-hidden="true"></span>
            <span class="sc-col-star-bg ${state.tier === 'star' ? 'on' : ''}" aria-hidden="true"></span>
          </div>
          <div class="sc-perks-body" tabindex="0" role="region" aria-label="权益明细">
            ${PERK_GROUPS.map(g => `
              <div class="sc-group">
                <div class="sc-group-title">${U.esc(g.title)}</div>
                ${g.rows.map(r => `<div class="sc-row">
                  <div class="sc-cell-name"><span>${U.esc(r[0])}</span>${r[1] ? `<span class="sc-new">${U.esc(r[1])}</span>` : ''}</div>
                  ${cell(r[2], state.tier === 'moon')}
                  ${cell(r[3], state.tier === 'star')}
                </div>`).join('')}
              </div>`).join('')}
            <div class="sc-foot-note">共 ${perkCount()} 项高级会员特权 · 星月卡 / 星辰卡为一次性购买费用，到期后自动回退为默认权益。部分特权（如思考模型次数、改写/重说次数）为本页演示说明，实际可用能力以应用内为准。</div>
          </div>
        </section>

        <div class="sc-bottom-sp"></div>
        <div class="sc-bottom">
          <button type="button" class="sc-cta ${disabled ? 'disabled' : ''}" id="sc-cta" ${disabled ? 'disabled' : ''}>${U.esc(btnLabel(state.tier, state.period))}</button>
          <div class="sc-agree" id="sc-agree">支付代表同意<button type="button" class="sc-agree-link" id="sc-agree-link">付费服务协议</button></div>
        </div>`;

      // events
      const back = U.query('#sc-back', page);
      if (back) back.addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = '#/vip'; });
      U.queryAll('[data-sc-tier]', page).forEach(b => b.addEventListener('click', () => {
        state.tier = b.dataset.scTier;
        if (state.tier === 'star' && cur !== 'divine') state.period = 'year';
        paint();
      }));
      U.queryAll('[data-sc-period]', page).forEach(b => b.addEventListener('click', () => { state.period = b.dataset.scPeriod; paint(); }));
      const info = U.query('#sc-perks-info', page);
      if (info) info.addEventListener('click', openPerkInfo);
      const cta = U.query('#sc-cta', page);
      if (cta) cta.addEventListener('click', () => {
        if (disabled) { SY.ui.toast('当前已是更高等级的星辰卡，无需开通星月卡', '', 2200); return; }
        openCheckout(state.tier, state.period);
      });
      const agree = U.query('#sc-agree-link', page);
      if (agree) agree.addEventListener('click', openAgreement);
    }

    function cell(v, activeCol) {
      const cls = v === '✓' ? 'yes' : (v === '—' ? 'no' : '');
      return `<div class="sc-cell ${cls} ${activeCol ? 'on' : ''}">${U.esc(v)}</div>`;
    }

    function openPerkInfo() {
      SY.ui.modal({
        title: '权益说明',
        body: `<div class="sc-info-list">
          <p><b>记忆特权</b>：星月卡记忆保留时长「更多」、编辑与锁定记忆「部分支持」、固定重要事件 5 条、记忆自动更新「中等」；星辰卡升级为永久保留、编辑与锁定全部支持、固定重要事件 10 条、自动更新最快。</p>
          <p><b>对话特权</b>：消息漫游由默认 60 天提升至星月卡 120 天 / 星辰卡 180 天；星辰卡额外解锁角色记忆增强、每日免费思考模型次数、更多重说换一换次数（6 次）与灵感回复换一换；两卡均享每日常规对话无限畅聊、回复速度提升、自定义聊天气泡、更多回复灵感，改写次数 10 / 20 次。</p>
          <p><b>外观与体验</b>：专属声线「月华」「神谕」、头像光环、会员徽章、气泡装饰与主页装扮；星辰卡加享专属头像框与入场动效。</p>
          <p><b>更多特权</b>：记忆导出与备份、聊天记录漫游同步、专属客服通道、年度纪念徽章；星辰卡加享抢先体验新功能。</p>
          <p class="sc-info-note">本页为星卡权益说明（演示）；星月卡对应「星月卡」方案，星辰卡对应「星辰卡」方案，均可用月石余额开通。</p>
        </div>`,
        actions: [{ label: '知道了', kind: 'primary' }]
      });
    }
    function openAgreement() {
      SY.ui.modal({
        title: '付费服务协议',
        body: `<div class="sc-info-list">
          <p>1. 本应用为离线优先的演示应用，星月卡 / 星辰卡的模拟支付不接入真实支付渠道、不会产生真实扣费；配置 Stripe 后由服务端完成真实收款与权益发放。</p>
          <p>2. 星月卡 / 星辰卡为一次性购买费用，自开通或升级当日起算有效期；续费在原有效期基础上顺延。</p>
          <p>3. 会员到期后自动回退为凡尘旅人（免费版），已创建的智能体、对话与记忆不会被删除；消息漫游超过当前方案漫游天数的旧消息会按规则清理。</p>
          <p>4. 虚拟权益一经开通即时生效，除法律另有规定外不支持退款（演示版无真实交易）。</p>
          <p>5. 部分权益标注为演示 / 规划说明，具体可用能力以应用内实际为准。</p>
        </div>`,
        actions: [{ label: '我已阅读', kind: 'primary' }]
      });
    }

    function openCheckout(tierKey, periodKey) {
      const t = TIERS[tierKey], p = t.prices[periodKey];
      const m = mem.get();
      const cost = p.price * 10;
      let method = 'wechat';
      const rootEl = document.createElement('div');
      rootEl.className = 'sc-checkout';
      function paintCo() {
        const cur = curPlan();
        const isRenew = cur === t.planId;
        const isUpgrade = cur === 'star' && t.planId === 'divine';
        rootEl.innerHTML = `
          <div class="sc-co-item">
            <div class="sc-co-main"><b>${U.esc(t.name)} · ${U.esc(p.label)}</b><span>${isRenew ? '续费：有效期顺延 ' + p.days + ' 天' : (isUpgrade ? '升级：立即生效，有效期 ' + p.days + ' 天' : '开通：立即生效，有效期 ' + p.days + ' 天')}</span></div>
            <div class="sc-co-price">¥${p.price}</div>
          </div>
          <div class="sc-co-methods" role="radiogroup" aria-label="支付方式">
            <button type="button" class="sc-method ${method === 'wechat' ? 'active' : ''}" data-sc-method="wechat" role="radio" aria-checked="${method === 'wechat'}"><span class="dot"></span>模拟微信支付</button>
            <button type="button" class="sc-method ${method === 'alipay' ? 'active' : ''}" data-sc-method="alipay" role="radio" aria-checked="${method === 'alipay'}"><span class="dot"></span>模拟支付宝</button>
            <button type="button" class="sc-method ${method === 'stones' ? 'active' : ''}" data-sc-method="stones" role="radio" aria-checked="${method === 'stones'}" ${m.stones >= cost ? '' : 'disabled'}><span class="dot"></span>月石余额支付<span class="pm-tag">${cost} 月石 · 余额 ${m.stones}</span></button>
          </div>
          <div class="sc-co-note">演示模式：本次支付为本地模拟，<b>不会产生真实扣费</b>；权益立即写入本机并在「双端互联」中同步。</div>
          <div class="st-err" id="sc-err" role="alert"></div>`;
        U.queryAll('[data-sc-method]', rootEl).forEach(b => b.addEventListener('click', () => {
          if (b.disabled) return; method = b.dataset.scMethod; paintCo();
        }));
      }
      paintCo();
      SY.ui.modal({
        title: '开通' + t.name + ' · ' + p.label,
        body: rootEl,
        actions: [
          { label: '取消', kind: 'ghost' },
          { label: '确认支付 ¥' + p.price + '（模拟）', kind: 'gold', onClick() {
            const res = mem.purchasePlan(t.planId, periodKey, method);
            if (!res || !res.ok) {
              const err = U.query('#sc-err', rootEl);
              const msg = res && res.error === 'insufficient_stones' ? '月石余额不足，请改用模拟在线支付或先到星玥会馆充值月石' : '开通失败，请稍后重试';
              if (err) err.textContent = msg;
              SY.ui.toast(msg, 'error', 2400);
              return false;
            }
            const cur = mem.get();
            setTimeout(() => {
              SY.ui.modal({
                title: '支付成功（模拟）',
                body: `<div class="sc-co-ok"><div class="e">✓</div><b>已开通 ${U.esc(t.name)} · ${U.esc(p.label)}</b><p>有效期至 ${U.formatDate(cur.expireAt)} · 剩余 ${mem.daysLeft()} 天</p><p class="sc-co-note">${t.planId === 'divine' ? '已解锁 26 项星辰卡特权；消息漫游 180 天。' : '已解锁星月卡特权；消息漫游 120 天。'}</p></div>`,
                actions: [{ label: '完成', kind: 'primary', onClick() { paint(); } }]
              });
            }, 60);
          } }
        ]
      });
    }

    paint();
    return function cleanup() {};
  }

  SY.router.register('starcards', render, { title: '星卡中心', nav: 'profile' });
  SY.starcards = { TIERS: TIERS, PERK_GROUPS: PERK_GROUPS, perkCount: perkCount };
})();
