/* =========================================================
   Shenling Yue · 心情参数与人格框架（mood.js）
   - 为每个智能体维护四维心情：愉悦 pleasure / 唤醒 arousal / 亲密 affection / 精力 energy（0–100）
   - 用户消息触发心情变化并向基线自然回落；持久化在本机 sy_moods
   - 接入方式：
     * 真实大模型：SY.llm.buildSystem 注入【当前心情参数】，并按唤醒/愉悦调整 temperature
     * 本地引擎：generateReply 后按心情附加轻量动作旁白
     * 对话页：显示当前心情标签，可手动重置
   ※ 这是应用层人格/心情框架；不修改 DeepSeek 等第三方模型的内部权重。
   ========================================================= */
(function () {
  'use strict';
  var SY = window.SY; if (!SY) return;
  var S = SY.store;
  var KEY = 'moods';
  var BASE = { p: 50, a: 50, f: 50, e: 50 };

  function clamp(n) { return Math.max(5, Math.min(95, Math.round(n))); }
  function all() {
    var raw = S.get(KEY, null);
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }
  function saveAll(obj) { S.set(KEY, obj); }
  function get(agentId) {
    var m = all()[agentId];
    if (!m || typeof m !== 'object') return { p: BASE.p, a: BASE.a, f: BASE.f, e: BASE.e, updatedAt: 0 };
    return { p: clamp(m.p), a: clamp(m.a), f: clamp(m.f), e: clamp(m.e), updatedAt: Number(m.updatedAt) || 0 };
  }
  function set(agentId, patch) {
    var cur = get(agentId), next = {
      p: patch && patch.p != null ? clamp(patch.p) : cur.p,
      a: patch && patch.a != null ? clamp(patch.a) : cur.a,
      f: patch && patch.f != null ? clamp(patch.f) : cur.f,
      e: patch && patch.e != null ? clamp(patch.e) : cur.e,
      updatedAt: Date.now()
    };
    var obj = all(); obj[agentId] = next; saveAll(obj);
    try { SY.emit('mood:change', { agentId: agentId, mood: next }); } catch (e) {}
    return next;
  }
  function reset(agentId) {
    var obj = all();
    if (agentId) delete obj[agentId]; else obj = {};
    saveAll(obj);
    try { SY.emit('mood:change', { agentId: agentId, mood: get(agentId) }); } catch (e) {}
    return get(agentId);
  }

  var RX = {
    pos: /开心|高兴|喜欢|爱你|想你|抱抱|谢谢|辛苦|厉害|好棒|真棒|可爱|温柔|好美|太好了|幸福|晚安|早安|加油|陪你|一起/,
    neg: /讨厌|烦|滚|笨|丑|生气|难过|伤心|哭|累|别烦|闭嘴|走开|不理|失望|孤独|害怕|压力|崩溃/,
    intimacy: /喜欢|爱你|想你|抱抱|亲亲|亲|陪|一起|晚安|宝贝|乖|在吗|梦见/,
    excite: /哈哈|太好了|真的吗|哇|去玩|激动|兴奋|！|!|一起|出发/,
    calm: /嗯|好的|晚安|休息|睡吧|安静|慢慢/,
    question: /[?？]|吗|呢|为什么|怎么|什么/
  };
  function analyze(text) {
    var t = String(text || '');
    return {
      pos: RX.pos.test(t), neg: RX.neg.test(t), intimacy: RX.intimacy.test(t),
      excite: RX.excite.test(t), calm: RX.calm.test(t), question: RX.question.test(t),
      len: t.length
    };
  }
  // 用户发言 → 更新心情（先向基线回落 8%，再叠加本轮刺激，限制在 5–95）
  function applyUserMessage(agentId, text) {
    var cur = get(agentId), a = analyze(text);
    var p = cur.p + (BASE.p - cur.p) * 0.08;
    var ar = cur.a + (BASE.a - cur.a) * 0.08;
    var f = cur.f + (BASE.f - cur.f) * 0.06;
    var e = cur.e + (BASE.e - cur.e) * 0.10;
    if (a.pos) { p += 9; f += 4; }
    if (a.neg) { p -= 11; ar += 9; f -= 6; e -= 6; }
    if (a.intimacy) { f += 11; p += 4; }
    if (a.excite) { ar += 9; p += 3; }
    if (a.calm) { ar -= 5; e += 3; }
    if (a.question) { ar += 4; }
    if (a.len >= 24) { f += 3; ar += 2; }
    e -= 2; // 对话消耗一点精力，随后自然回落
    return set(agentId, { p: p, a: ar, f: f, e: e });
  }

  function describe(m) {
    m = m || { p: 50, a: 50, f: 50, e: 50 };
    var p = m.p >= 66 ? '愉悦' : (m.p <= 34 ? '低落' : '平静');
    var a = m.a >= 66 ? '兴奋' : (m.a <= 34 ? '安静' : '平和');
    var f = m.f >= 66 ? '亲近' : (m.f <= 34 ? '疏离' : '自然');
    var e = m.e >= 66 ? '元气' : (m.e <= 34 ? '疲惫' : '适中');
    return { pleasure: p, arousal: a, affection: f, energy: e, label: p + ' · ' + a + ' · ' + f, short: p + ' / ' + e };
  }
  function promptFor(agentId) {
    var m = get(agentId), d = describe(m);
    return '当前心情参数：愉悦 ' + m.p + '/100，唤醒 ' + m.a + '/100，亲密 ' + m.f + '/100，精力 ' + m.e + '/100（' + d.label + '）。' +
      '请让语气、用词和动作自然体现这份心情（例如愉悦低落、兴奋安静、亲近疏离、元气疲惫的差别），但不要直接报出分数、参数名或这段说明。';
  }
  // 由心情微调采样温度：唤醒高/愉悦高更活泼，低落/安静更克制
  function temperature(agentId) {
    var m = get(agentId);
    var t = 0.82 + (m.a - 50) / 260 + (m.p - 50) / 360;
    return Math.max(0.55, Math.min(1.08, Math.round(t * 100) / 100));
  }
  // 本地引擎的轻量心情动作旁白（仅当明显偏离基线时追加，避免影响普通回复）
  function flavor(reply, agentId) {
    if (!reply || typeof reply !== 'string') return reply;
    if (reply.indexOf('12356') >= 0 || reply.indexOf('120') >= 0 || reply.indexOf('110') >= 0) return reply;
    var m = get(agentId);
    var extra = '';
    if (m.a >= 70) extra = '（眼睛亮了起来，语速也快了一点）';
    else if (m.p <= 32) extra = '（垂下眼，声音轻了一些）';
    else if (m.f >= 72) extra = '（不自觉地靠近了一点）';
    else if (m.e <= 30) extra = '（轻轻打了个哈欠，声音有些软）';
    else if (m.f <= 28) extra = '（安静了一拍，语气保持了一点距离）';
    if (!extra) return reply;
    return reply + '\n' + extra;
  }

  SY.mood = {
    BASE: BASE, get: get, set: set, reset: reset, describe: describe,
    applyUserMessage: applyUserMessage, analyze: analyze,
    promptFor: promptFor, temperature: temperature, flavor: flavor
  };
})();
