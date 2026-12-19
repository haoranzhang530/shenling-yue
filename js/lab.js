/* =========================================================
   Shenling Yue · 星玥训练场 #/lab
   - 从零训练：语料分词 → 模型结构 → 前向/损失/反向/更新 → 学习率 → 逐字生成（五站）
   - 真实计算：SY.tinyLM（手写 Transformer 前向 / 反向 / Adam）与
     SY.omniLite（冻结特征编码器 + 薄接口 + 共享主干 + 文本/图像出口，七种题混练）
   - 数据与离线实测记录来自 js/lab-data.js（training/ 脚本生成）
   ※ 教学级小型模型，不是 0.1B 级 Omni；不调用云端模型。
   ========================================================= */
(function () {
  'use strict';
  var SY = window.SY;
  if (!SY) return;
  var U = SY.util;

  function fmt(n, d) {
    n = Number(n);
    if (!isFinite(n)) return '—';
    return n.toFixed(d == null ? 3 : d);
  }
  function pct(x) { return Math.round((Number(x) || 0) * 100) + '%'; }
  function esc(s) { return U.esc(s == null ? '' : s); }

  function render(root) {
    var D = SY.labData, LM = SY.tinyLM, OM = SY.omniLite;
    if (!D || !LM || !OM) {
      root.innerHTML = '<div class="page"><div class="empty"><div class="e-icon">✦</div><h3>训练场资源未加载</h3><p>缺少 lab-data.js / tinylm.js / omni-lite.js。</p><div class="mt-2"><a class="btn btn-primary" href="#/home">回到首页</a></div></div></div>';
      return;
    }
    var tokenizer = LM.createTokenizer(D.vocab);
    var corpusStream = LM.encodeCorpus(D.corpus, tokenizer);
    var evalStream = LM.encodeCorpus((D.evalCorpus && D.evalCorpus.length) ? D.evalCorpus : D.corpus, tokenizer);

    var refCards = D.references.map(function (r, i) {
      return '<article class="lab-ref-card">' +
        '<div class="lab-ref-no">0' + (i + 1) + '</div>' +
        '<h3>' + esc(r.title) + '</h3>' +
        '<div class="lab-ref-by">' + esc(r.by) + '</div>' +
        '<ul>' + r.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<a class="lab-ref-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">查看参考视频 ↗</a>' +
        '</article>';
    }).join('');

    var offline = D.offline;
    var xl = D.offlineXL;
    var evalRep = D.evalReport;
    function metricLine(m) {
      if (!m) return '';
      return '<div><span>留出集 Top-1 / Top-5</span><b>' + pct(m.acc) + ' / ' + pct(m.top5) + '（PPL ' + fmt(m.ppl, 1) + '）</b></div>';
    }
    var offlineHtml = offline ? (
      '<div class="lab-offline-grid">' +
        '<div class="lab-offline-card">' +
          '<h3>离线脚本实测 · 星玥 Tiny LM（留出验证集严格评估）</h3>' +
          '<div class="lab-kvs">' +
            '<div><span>参数量</span><b>' + offline.params.toLocaleString('en-US') + '</b></div>' +
            '<div><span>配置</span><b>V=90 · T=32 · D=128 · 4 头 · 2 层</b></div>' +
            '<div><span>训练集</span><b>' + offline.corpusLines + ' 行 / ' + offline.corpusTokens + ' 词元</b></div>' +
            '<div><span>留出验证集</span><b>' + (offline.evalLines || 0) + ' 行 / ' + (offline.evalTokens || 0) + ' 词元（不参与训练）</b></div>' +
            '<div><span>训练</span><b>' + offline.steps + ' 步 · lr ' + offline.lr + ' · 种子 ' + offline.seed + '</b></div>' +
            '<div><span>留出集损失 / 困惑度</span><b>' + fmt(offline.initialEvalLoss, 3) + ' → ' + fmt(offline.finalEvalLoss, 3) + '（PPL ' + (offline.initialMetrics ? fmt(offline.initialMetrics.ppl, 1) + ' → ' : '') + (offline.finalMetrics ? fmt(offline.finalMetrics.ppl, 1) : '—') + '）</b></div>' +
            metricLine(offline.finalMetrics) +
            '<div><span>耗时</span><b>' + (offline.elapsedMs / 1000).toFixed(1) + ' 秒（笔记本 CPU / Node）</b></div>' +
          '</div>' +
          '<div class="lab-sample-compare">' +
            '<div><b>训练前（随机权重）</b>' + offline.samplesBefore.slice(0, 5).map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' +
            '<div><b>训练后（留出集外推续写）</b>' + offline.samplesAfter.slice(0, 5).map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' +
          '</div>' +
          (xl ? '<div class="lab-scale-block">' +
            '<h4>规模扩展实测 · 星曜 XL（' + xl.params.toLocaleString('en-US') + ' 参数）</h4>' +
            '<div class="lab-kvs">' +
              '<div><span>配置</span><b>V=90 · T=48 · D=192 · 6 头 · FFN 512 · 4 层</b></div>' +
              '<div><span>训练</span><b>' + xl.steps + ' 步 · lr ' + xl.lr + ' · 留出集 ' + (xl.evalLines || 0) + ' 行</b></div>' +
              '<div><span>留出集损失</span><b>' + fmt(xl.initialEvalLoss, 3) + ' → ' + fmt(xl.finalEvalLoss, 3) + '</b></div>' +
              metricLine(xl.finalMetrics) +
              '<div><span>耗时</span><b>' + (xl.elapsedMs / 1000).toFixed(1) + ' 秒（CPU / Node）</b></div>' +
            '</div>' +
            '<div class="lab-scale-samples">' + xl.samplesAfter.slice(0, 4).map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' +
            '<div class="lab-footnote">同一引擎、同一词表与留出验证集；参数量约为星玥的 4 倍。仍远小于 0.1B，不是本机从零训练的超大型模型。</div>' +
          '</div>' : '') +
          '<div class="lab-footnote">由 <code>node training/train-tinylm.js --save-weights</code> 与 <code>node training/eval-suite.js</code> 真实运行生成；日志、评估报告与量化权重保存在 <code>training/out/</code>。</div>' +
        '</div>' +
        (D.omniOffline ? '<div class="lab-offline-card">' +
          '<h3>离线脚本实测 · Omni-Lite（七题混练 + 加噪鲁棒性）</h3>' +
          '<div class="lab-kvs">' +
            '<div><span>可训练参数</span><b>' + D.omniOffline.params.toLocaleString('en-US') + '</b></div>' +
            '<div><span>混合训练</span><b>' + D.omniOffline.steps.toLocaleString('en-US') + ' 步 · lr ' + D.omniOffline.lr + '</b></div>' +
            '<div><span>七种题平均准确率</span><b>' + pct(D.omniOffline.before.acc) + ' → ' + pct(D.omniOffline.after.acc) + '</b></div>' +
            '<div><span>分类损失</span><b>' + fmt(D.omniOffline.before.clsLoss, 3) + ' → ' + fmt(D.omniOffline.after.clsLoss, 4) + '</b></div>' +
            '<div><span>图像重建 MSE</span><b>' + fmt(D.omniOffline.before.imgMSE, 4) + ' → ' + fmt(D.omniOffline.after.imgMSE, 5) + '</b></div>' +
            (evalRep && evalRep.omniLite && evalRep.omniLite.noise ? '<div><span>加噪鲁棒性（σ=0.08 / 0.2）</span><b>' + pct(evalRep.omniLite.noise.sigma008.acc) + ' / ' + pct(evalRep.omniLite.noise.sigma02.acc) + '</b></div>' : '') +
            (evalRep && evalRep.omniLite ? '<div><span>严格评估步数</span><b>' + evalRep.omniLite.steps.toLocaleString('en-US') + ' 步 · 准确率 ' + pct(evalRep.omniLite.after.acc) + '</b></div>' : '') +
            '<div><span>耗时</span><b>' + (D.omniOffline.elapsedMs / 1000).toFixed(2) + ' 秒</b></div>' +
          '</div>' +
          '<div class="lab-footnote">由 <code>node training/train-omni.js</code> 与 <code>node training/eval-suite.js</code> 运行生成。Omni-Lite 用固定特征函数代替预训练编码器，只训练薄接口 / 主干 / 出口。</div>' +
        '</div>' : '') +
      '</div>'
    ) : '';

    var loraRep = D.loraReport;
    var dualFt = (typeof window !== 'undefined' && window.SY_DUAL_FT) || null;
    var dualR45 = (typeof window !== 'undefined' && window.SY_DUAL_FT_R45) || null;
    var dualFtHtml = '';
    if (dualFt && dualFt.models) {
      var dkeys = Object.keys(dualFt.models);
      dualFtHtml = '\n      <section class="lab-sec" id="lab-dual-ft">'+
        '<div class="lab-sec-head"><span class="lab-sec-num">04B</span><h2>双旗舰本地缩比全参数微调：Xingyan V1.2 Pro × Shenling Yue V1.2.3</h2><p>两个品牌模型分别以星曜 XL（1,412,096 参数）与星玥 full（346,624 参数）为本地缩比基座加载权重，进行 120 步全参数 SFT 继续训练、16 条留出评估并保存新 int8 权重；这是本地实测，不是上游巨型模型权重。</p></div>'+
        '<article class="lab-card lab-lora-card">'+
        '<div class="lab-table lab-dual-ft-table" aria-label="双模型全参数 SFT 微调实测">'+
        '<div class="lab-dual-tr head"><span>模型 / 基座</span><span>参数量</span><span>训练 / 留出</span><span>基座损失 → 微调损失</span><span>下降</span></div>'+
        dkeys.map(function(k){var x=dualFt.models[k];return '<div class="lab-dual-tr"><span><b>'+esc(x.name)+'</b><small>'+esc(x.baseCheckpoint)+' · '+esc(x.method)+'</small></span><span>'+Number(x.params).toLocaleString('en-US')+'</span><span>'+x.trainPairs+' / '+x.evalPairs+'</span><span>'+fmt(x.baseEvalLoss,3)+' → '+fmt(x.tunedEvalLoss,3)+'</span><span class="'+(x.evalDelta>0?'good':'bad')+'">'+(x.evalDelta>0?'−':'+')+fmt(Math.abs(x.evalDelta),3)+'</span></div>';}).join('')+
        '</div><p class="lab-note"><b>诚实边界：</b>两个模型均为教学级 TinyLM 的真实本地全参数微调（FULL SFT，120 步，训练 66 对 / 留出 16 对），不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。训练脚本 <code>training/finetune_dual_models.js</code>、数据 <code>training/data/model_finetune.json</code>、权重与报告 <code>training/out/dual-model-finetune.json</code> 可复现。</p></article></section>';
    }
    var dualR45Html = '';
    if (dualR45 && dualR45.models) {
      var r45keys = Object.keys(dualR45.models);
      dualR45Html = '\n      <section class="lab-sec" id="lab-dual-r45">'+
        '<div class="lab-sec-head"><span class="lab-sec-num">04C</span><h2>第 4~5 次连续深度微调：从 r3 权重重启的连续全参数 SFT</h2><p>每个模型从第 3 轮检查点继续：第 4 轮训练 80 步，再从第 4 轮检查点训练第 5 轮 80 步（lr 0.0015、90 训练对 / 24 留出对）。每轮都记录固定评估集的基座→微调损失、样本与真实权重。</p></div>'+
        '<article class="lab-card lab-lora-card">'+
        '<div class="lab-table lab-dual-ft-table" aria-label="第4~5次连续微调实测">'+
        '<div class="lab-dual-tr head"><span>模型 / 检查点</span><span>轮次</span><span>训练 / 留出</span><span>基座 → 微调</span><span>Δ</span></div>'+
        r45keys.map(function(k){var m=dualR45.models[k];return (m.rounds||[]).map(function(x){return '<div class="lab-dual-tr"><span><b>'+esc(m.name)+'</b><small>'+esc(x.baseCheckpoint||'')+'</small></span><span>R'+x.round+' · '+x.steps+' 步</span><span>'+x.trainPairs+' / '+x.evalPairs+'</span><span>'+fmt(x.baseEvalLoss,3)+' → '+fmt(x.tunedEvalLoss,3)+'</span><span class="'+(x.evalDelta>0?'good':'bad')+'">'+(x.evalDelta>0?'−':'+')+fmt(Math.abs(x.evalDelta),3)+'</span></div>';}).join('');}).join('')+
        '</div><p class="lab-note"><b>诚实边界：</b>第 4~5 轮是本地教学级 TinyLM 缩比模型的真实全参数连续微调，不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体；第 5 轮个别模型出现小幅留出波动，已如实展示。</p></article></section>';
    }
    var loraReportHtml = '';
    if (loraRep && loraRep.personas && Object.keys(loraRep.personas).length) {
      var lkeys = Object.keys(loraRep.personas);
      var firstKey = lkeys[0];

      loraReportHtml = `
      <section class="lab-sec" id="lab-sft">
        <div class="lab-sec-head"><span class="lab-sec-num">04</span><h2>SFT + LoRA 人格微调：傲娇 / 病娇 / 元气 / 笨蛋娇</h2><p>完整复刻「加载基座 → 准备对话数据 → 配置 LoRA → 实际训练 → 效果测试」流程：星玥 full 基座（346,624 参数）全部冻结，只在注意力 Q/K/V/O 与 FFN W1/W2 上训练低秩适配器（rank ${loraRep.rank} · alpha ${loraRep.alpha}），每组人格一个独立 LoRA。</p></div>
        <article class="lab-card lab-lora-card">
          <div class="lab-lora-meta">
            <div><b>${(loraRep.personas[firstKey].loraTrainable || 32768).toLocaleString('en-US')}</b><span>LoRA 可训练参数 / 人（基座 ${((loraRep.personas[firstKey].baseParams) || 346624).toLocaleString('en-US')} 冻结）</span></div>
            <div><b>${loraRep.rank} / ${loraRep.alpha}</b><span>rank / alpha（缩放 ${(loraRep.alpha / loraRep.rank).toFixed(1)}）</span></div>
            <div><b>${esc((loraRep.targets || []).join(' · '))}</b><span>LoRA 注入的线性层</span></div>
            <div><b>${loraRep.steps} 步</b><span>lr ${loraRep.lr} · 每组留出 3 条对话严格评估</span></div>
          </div>
          <div class="lab-table lab-lora-table" aria-label="SFT + LoRA 人格微调留出集实测">
            <div class="lab-lora-tr head"><span>人格（原创对话）</span><span>基座损失</span><span>LoRA 损失</span><span>下降</span><span>LoRA 续写（你 好 吗）</span></div>
            ${lkeys.map(function (k) {
              var p = loraRep.personas[k];
              var out = (p.loraSamples && p.loraSamples[0] && p.loraSamples[0].output) || '';
              return '<div class="lab-lora-tr"><span><b>' + esc(p.name) + '</b><small>' + esc(p.tag || '') + ' · 训练 ' + p.trainPairs + ' / 验证 ' + p.evalPairs + '</small></span><span>' + fmt(p.baseEvalLoss, 3) + '</span><span>' + fmt(p.loraEvalLoss, 3) + '</span><span class="' + (p.evalDelta > 0 ? 'good' : 'bad') + '">' + (p.evalDelta > 0 ? '−' : '+') + fmt(Math.abs(p.evalDelta), 3) + '</span><span class="lab-lora-sample">' + esc(out) + '</span></div>';
            }).join('')}
          </div>
          <div class="lab-lora-live">
            <div class="lab-lora-live-head"><b>动手测试：切换人格适配器，实机对比冻结基座与 LoRA 续写</b><span id="lora-status" aria-live="polite">选择人格后点击「用 LoRA 生成」；首次会懒加载基座量化权重与 4 个适配器（约 0.6 MB）</span></div>
            <div class="lab-omni-chips" id="lora-personas" role="group" aria-label="选择 LoRA 人格适配器">
              ${lkeys.map(function (k, i) { var p = loraRep.personas[k]; return '<button type="button" class="lab-omni-chip' + (i === 0 ? ' active' : '') + '" data-lora-persona="' + esc(k) + '" aria-pressed="' + (i === 0) + '">' + esc(p.name) + ' · ' + esc(p.tag || '') + '</button>'; }).join('')}
            </div>
            <div class="lab-lora-controls">
              <div class="field grow"><label for="lora-prompt">给模型的同一句提示</label><input class="input" id="lora-prompt" maxlength="40" value="你 好 吗" autocomplete="off"></div>
              <button type="button" class="btn btn-gold" id="lora-gen">✦ 用 LoRA 生成并对比</button>
            </div>
            <div class="lab-lora-quick">
              ${['你 好 吗', '今天 我们 一起 学习 吧', '你 在 看 星星 吗', '你 会 陪伴 我 吗', '你 要 走 吗'].map(function (q) { return '<button type="button" class="chip" data-lora-prompt="' + esc(q) + '">' + esc(q.replace(/ /g, '')) + '</button>'; }).join('')}
            </div>
            <div class="lab-gen-box">
              <div class="lab-gen-row"><span class="lab-gen-tag">冻结基座（无 LoRA）</span><div class="lab-gen-out before" id="lora-base-out">（点击生成查看基座输出）</div></div>
              <div class="lab-gen-row"><span class="lab-gen-tag jade">基座 + LoRA 人格适配器</span><div class="lab-gen-out" id="lora-out" aria-live="polite">（切换人格后点击生成）</div></div>
            </div>
          </div>
          <p class="lab-note"><b>诚实边界：</b>这是 34.7 万参数教学级 Tiny LM 的真实 LoRA 微调（rank ${loraRep.rank}、alpha ${loraRep.alpha}，冻结基座仅训练 ${(loraRep.personas[firstKey].loraTrainable || 32768).toLocaleString('en-US')} 个低秩参数），不是对 7B 开源大模型的微调，也没有修改 DeepSeek 等第三方模型的内部权重；线上 DeepSeek 对话通过心情参数（system 提示 + 采样温度）实现人格化。四人格对话为原创数据（不包含任何受版权保护的动漫角色台词），训练脚本、留出集损失与适配器权重保存在 <code>training/</code>。</p>
        </article>
      </section>`;
    }

    var lrRows = '';
    if (D.lrExperiment && Array.isArray(D.lrExperiment.result)) {
      lrRows = D.lrExperiment.result.map(function (r) {
        var cls = r.diverged ? 'bad' : (r.label === '合适' ? 'good' : (r.label === '太小' ? 'slow' : 'bad'));
        var note = r.diverged ? '发散 / 失败' : ({ '太小': '学得太慢，80 步只降到 ' + fmt(r.finalEvalLoss, 2), '合适': '稳定下降，80 步降到 ' + fmt(r.finalEvalLoss, 2), '偏大': '来回震荡、几乎停滞（' + fmt(r.finalEvalLoss, 2) + '）', '过大': '更新过猛，损失居高不下（' + fmt(r.finalEvalLoss, 2) + '）' }[r.label] || '');
        return '<div class="lab-lr-row ' + cls + '"><span class="lab-lr-val">' + r.lr + '</span><span class="lab-lr-tag">' + esc(r.label) + '</span><span class="lab-lr-note">' + esc(note) + '</span></div>';
      }).join('');
    }

    root.innerHTML = `
    <div class="lab-page">
      <section class="lab-hero">
        <div class="lab-hero-copy">
          <div class="lab-eyebrow"><i></i> Xingyan V1.2 Pro · FROM SCRATCH · TINY LM × OMNI-LITE</div>
          <h1>星玥<span class="lab-grad">训练场</span></h1>
          <p class="lab-lead">在浏览器里<b>从零训练</b>一个手写的小型 Transformer 与一个多模态小模型：走完语料分词、模型结构、前向 / 损失 / 反向 / 更新、学习率调参与逐字生成五站；再用冻结编码器 + 薄接口 + 共享主干 + 双出口体验「看、听、说、画」的混合训练；还可切换到 <b>88,945 词元 / 120,047 字扩展语料</b>、体验 <b>SFT + LoRA 四人称</b>与 <b>88,888 核心字海</b>分词。<b>所有曲线与文字都是本机实时算出来的。</b></p>
          <div class="lab-hero-badges">
            <span>纯 JavaScript · 零依赖</span><span>约 35 万参数（教学级）</span><span>88,945 词元扩展语料</span><span>88,888 核心字海</span><span>真实反向传播 + Adam</span><span>不调用云端模型</span>
          </div>
          <div class="lab-hero-actions">
            <a class="btn btn-primary btn-lg" href="#lab-train">开始训练</a>
            <a class="btn btn-ghost btn-lg" href="#lab-omni">多模态 Omni-Lite</a>
            <a class="btn btn-ghost btn-lg" href="#lab-sft">SFT + LoRA 人格</a>
            <a class="btn btn-ghost btn-lg" href="#lab-wordsea">88,888 字海</a>
            <a class="btn btn-ghost btn-lg" href="#lab-ref">参考与边界</a>
          </div>
          <div class="lab-honest"><b>诚实说明：</b>这里是 35 万参数级（可扩展 141 万参数星曜配置）的教学小模型，不是 0.1B 级 MiniMind-O，也不是本机从零训练的千亿参数超大型模型，没有实时打断 / 音色克隆 / 流式语音；Omni-Lite 用固定特征函数代替预训练 ViT / audio codec。它们用于把原理跑通、把数字摆出来；Xingyan V1.2 Pro 的内部主字典按发布口径为 888888888兆亿余字，本机可运行核心词表为 <b>88,888</b> 槽位，88,888 词表 / 2,861,824 参数缩比实例见 <code>training/xingyan-specimen.js</code>（本页不宣称实例化 888,888,888 兆亿参数本体或 888888888兆亿余字完整主字典）；扩展语料是 330 行原创种子 + 确定性模板组合，共 14,433 行 / 88,945 词元 / 120,047 字，不是 8.88 亿字外部语料，也不是 AI 生成；在线对话仍由 server.py 配置的真实大模型承担。</div>
        </div>
        <div class="lab-hero-vis" aria-hidden="true">
          <div class="lab-node n1"><b>文字</b><span>87 分词 + 3 特殊符</span></div>
          <div class="lab-node n2"><b>图像</b><span>8×8 RGB → 16 维特征</span></div>
          <div class="lab-node n3"><b>声音</b><span>16 维包络特征</span></div>
          <div class="lab-node core"><b>共享主干</b><span>Tiny LM / Omni-Lite</span></div>
          <div class="lab-node out1"><b>LM Head</b><span>逐词元预测</span></div>
          <div class="lab-node out2"><b>双出口</b><span>文本分类 · 图像生成</span></div>
          <svg viewBox="0 0 360 300" class="lab-lines" aria-hidden="true">
            <path d="M72 52 C 130 60, 140 125, 168 142" /><path d="M72 150 C 120 150, 140 150, 168 150" /><path d="M72 248 C 130 240, 140 176, 168 158" />
            <path d="M232 142 C 270 120, 280 80, 292 56" /><path d="M232 158 C 270 180, 280 220, 292 246" />
          </svg>
        </div>
      </section>

      <section class="lab-sec" id="lab-arch">
        <div class="lab-sec-head"><span class="lab-sec-num">01</span><h2>全能模型拆成四块</h2><p>对照公开的全能模型思路（编解码零件 / 主干 / 两个出口 / 融合练法），本站把每一块做成可运行的小实现。</p></div>
        <div class="lab-arch-grid">
          <article class="lab-arch-card"><span class="lab-arch-k">A · 编解码零件</span><h3>把图、声、文变成数字</h3><p><b>Tiny LM：</b>文字先切成词元，再查嵌入表；<b>Omni-Lite：</b>8×8 RGB 图像 → 16 维颜色 / 象限特征，声音包络 → 16 维特征，文字标签 → 7 维 one-hot。这些编码器在本实验里是<b>冻结</b>的固定特征函数，不参与训练。</p></article>
          <article class="lab-arch-card"><span class="lab-arch-k">B · 共享主干</span><h3>读进一串数字，算出一串新的</h3><p><b>Tiny LM：</b>2 层因果 Transformer（d_model 128、4 头注意力、FFN 384、上下文 32 词元、约 34.7 万参数）；可切换到 4 层 / d_model 192 / 6 头 / 上下文 48 的星曜配置（约 141.2 万参数）。<b>Omni-Lite：</b>24→32→24 的共享 MLP 主干，接收来自图 / 声 / 文的适配器投影。</p></article>
          <article class="lab-arch-card"><span class="lab-arch-k">C · 两个出口</span><h3>猜文字，也走出图像</h3><p><b>LM Head：</b>与词嵌入共享权重，对 90 个词元打分并 softmax。<b>Omni-Lite：</b>文本头分物体 7 类 / 颜色 7 类；图像头输出 192 个像素值（sigmoid）重建 8×8 彩色图。</p></article>
          <article class="lab-arch-card"><span class="lab-arch-k">D · 融合练法</span><h3>各种题混在一起练</h3><p>Tiny LM 在 330 行原创训练语料上做下一词元预测，并用独立 42 行留出验证集做严格评估；Omni-Lite 把<b>七种题混练</b>：看图识物 / 听声识物 / 看图说色 / 听声说色 / 图声融合 / 看文画图 / 听声画图，共用同一条主干。</p></article>
        </div>
      </section>

      <section class="lab-sec" id="lab-stations">
        <div class="lab-sec-head"><span class="lab-sec-num">02</span><h2>训练一个模型，要经过哪五站</h2><p>下面的每一步都能亲手操作。模型权重是本机随机初始化的，训练也是真实梯度更新。</p></div>

        <div class="lab-grid-2">
          <article class="lab-card">
            <div class="lab-card-head"><span class="lab-station">第 1 站</span><h3>语料与分词</h3></div>
            <div class="lab-stats">
              <div><b>${tokenizer.size}</b><span>词表大小 V（87 分词 + 3 特殊符）</span></div>
              <div><b id="lab-corpus-lines">${D.corpus.length}</b><span>训练语料行数</span></div>
              <div><b id="lab-corpus-tokens">${corpusStream.length}</b><span>训练词元数（含 &lt;bos&gt;）</span></div>
              <div><b id="lab-corpus-chars">—</b><span>语料汉字数（不含空格）</span></div>
              <div><b>${D.evalCorpus ? D.evalCorpus.length : 0}</b><span>留出验证行（不参与训练）</span></div>
              <div><b>${evalStream.length}</b><span>留出验证词元数</span></div>
              <div><b>${fmt(Math.log(tokenizer.size), 2)}</b><span>随机初始损失 ≈ ln(V)</span></div>
              <div><b>${D.evalReport && D.evalReport.tinyLM && D.evalReport.tinyLM.full ? pct((D.evalReport.tinyLM.full.heldOut || {}).acc || 0) : '—'}</b><span>离线实测留出集 Top-1</span></div>
            </div>
            <div class="field" style="margin-top:14px;margin-bottom:10px">
              <label for="lab-corpus-mode">训练语料（切换后重置模型，真实参与训练）</label>
              <select class="select" id="lab-corpus-mode">
                <option value="standard">标准语料 · 330 行 / 2,302 词元（原创手写种子）</option>
                <option value="ext">扩展语料 · ${D.corpusExt ? D.corpusExt.length.toLocaleString('en-US') : 0} 行 / ${D.corpusExtStats ? D.corpusExtStats.tokens.toLocaleString('en-US') : '—'} 词元 / ${D.corpusExtStats ? D.corpusExtStats.chars.toLocaleString('en-US') : '—'} 字（确定性组合，非 AI）</option>
              </select>
            </div>
            <div class="field" style="margin-top:14px;margin-bottom:8px">
              <label for="lab-tok-input">试着切一段文字（最长匹配分词）</label>
              <input class="input" id="lab-tok-input" maxlength="60" value="星玥在夜里看星星" autocomplete="off">
            </div>
            <div class="lab-tok-out" id="lab-tok-out" aria-live="polite"></div>
            <p class="lab-note">语言模型做的事只有一件：<b>根据前面的词元，猜下一个词元</b>。一开始每个词元概率差不多（1/90），交叉熵损失就是 −ln(1/90) = ln 90 ≈ <b>4.50</b>；训练就是不断把正确词元的概率推高。为了避免「背答案」，严格评估使用<b>从未参与训练的 42 行留出验证集</b>，同时报告损失、困惑度与 Top-1 / Top-5 准确率。扩展语料把训练词元从 2,302 补到 <b>88,945</b>（14,433 行、120,047 字），由 330 行原创种子加确定性模板组合生成，与留出集 0 重叠；它是真实的 88,945 词元 / 12 万字级本机语料，不是「88888 万（8.88 亿）字」——我们没有为凑数字伪造海量语料。</p>
          </article>

          <article class="lab-card">
            <div class="lab-card-head"><span class="lab-station">第 2 站</span><h3>搭建模型</h3></div>
            <div class="lab-row-between">
              <div class="field grow" style="margin-bottom:10px">
                <label for="lab-config">模型配置</label>
                <select class="select" id="lab-config">
                  <option value="full">星玥 · 约 35 万参数（2 层 · d_model 128 · FFN 384 · 上下文 32）</option>
                  <option value="xl">星曜 · 约 141 万参数（4 层 · d_model 192 · 6 头 · 上下文 48，较慢）</option>
                  <option value="nano">微光 · 约 9 万参数（2 层 · d_model 64 · FFN 192 · 上下文 24，更快）</option>
                </select>
              </div>
            </div>
            <div class="lab-param-big"><b id="lab-params">—</b><span>个参数（权重共享：词嵌入表同时作为 LM Head）</span></div>
            <div class="lab-table" id="lab-param-table"></div>
            <p class="lab-note">结构：词元嵌入 + 位置编码 → L 层「LayerNorm → 因果多头自注意力 → 残差 → LayerNorm → FFN → 残差」→ LayerNorm → 与词嵌入共享的 LM Head。位置编码让模型知道词序，因果掩码保证只能看前面的词。星曜 XL 配置把层数、宽度与上下文一起放大到约 141 万参数，用于观察同一套训练代码在更大规模上的表现。</p>
          </article>
        </div>

        <article class="lab-card lab-train-card" id="lab-train">
          <div class="lab-card-head"><span class="lab-station">第 3 站</span><h3>训练循环</h3><span class="lab-tip">每一圈只做四件事</span></div>
          <div class="lab-four" id="lab-four" data-step="0">
            <div class="lab-four-item" data-four="0"><i>1</i><b>前向传播</b><span>算出每个位置的词元概率</span></div>
            <div class="lab-four-item" data-four="1"><i>2</i><b>计算损失</b><span>交叉熵：−ln(正确词元的概率)</span></div>
            <div class="lab-four-item" data-four="2"><i>3</i><b>反向传播</b><span>链式法则求每个权重的梯度</span></div>
            <div class="lab-four-item" data-four="3"><i>4</i><b>更新参数</b><span>Adam：w ← w − lr · 修正后的梯度</span></div>
          </div>
          <div class="lab-train-grid">
            <div class="lab-train-left">
              <div class="lab-metrics">
                <div class="lab-metric main"><span>当前损失 Loss</span><b id="lab-loss">—</b><small id="lab-loss-note">随机初始化 ≈ 4.5</small></div>
                <div class="lab-metric"><span>留出集损失</span><b id="lab-eval">—</b></div>
                <div class="lab-metric"><span>留出集 Top-1</span><b id="lab-acc">—</b></div>
                <div class="lab-metric"><span>留出集困惑度 PPL</span><b id="lab-ppl">—</b></div>
                <div class="lab-metric"><span>已训练步数</span><b id="lab-step">0</b></div>
                <div class="lab-metric"><span>梯度范数</span><b id="lab-grad">—</b></div>
                <div class="lab-metric"><span>用时</span><b id="lab-time">0.0s</b></div>
              </div>
              <div class="lab-controls">
                <div class="field"><label for="lab-lr">学习率 lr</label>
                  <select class="select" id="lab-lr">
                    <option value="0.0003">0.0003 · 太小（学得慢）</option>
                    <option value="0.001">0.001 · 保守</option>
                    <option value="0.0035" selected>0.0035 · 推荐</option>
                    <option value="0.05">0.05 · 偏大（易震荡）</option>
                    <option value="0.3">0.3 · 过大（可能发散）</option>
                  </select>
                </div>
                <div class="field"><label for="lab-steps">本次训练步数</label>
                  <select class="select" id="lab-steps">
                    <option value="40">40 步 · 快速看趋势</option>
                    <option value="120" selected>120 步 · 推荐</option>
                    <option value="240">240 步 · 更通顺（较慢）</option>
                  </select>
                </div>
              </div>
              <div class="lab-actions">
                <button type="button" class="btn btn-primary" id="lab-start" data-train-state="idle">开始训练</button>
                <button type="button" class="btn btn-ghost" id="lab-pause" disabled>暂停</button>
                <button type="button" class="btn btn-ghost" id="lab-step-btn">单步训练</button>
                <button type="button" class="btn btn-ghost" id="lab-reset">重置模型</button>
              </div>
              <div class="lab-progress" id="lab-progress" role="progressbar" aria-label="训练进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
              <div class="lab-status" id="lab-status" aria-live="polite">模型已随机初始化：Loss ≈ ${fmt(Math.log(tokenizer.size), 2)}。点击「开始训练」，观察损失曲线下降。</div>
            </div>
            <div class="lab-train-right">
              <div class="lab-chart-wrap">
                <div class="lab-chart-title"><b>损失曲线</b><span><i class="dot loss"></i>训练损失<i class="dot base"></i>随机基线 ln(90) ≈ 4.50</span></div>
                <canvas id="lab-loss-chart" class="lab-chart" height="230" role="img" aria-label="训练损失曲线，初始约为 4.5"></canvas>
              </div>
              <p class="lab-note">损失从约 <b>4.5</b> 一路降到 <b>2.x</b>，说明模型从「在 90 个词元里乱猜」变成学会了语料里的搭配；留出验证集上的损失 / PPL / Top-1 每 8 步同步刷新。曲线偶尔抖动是正常的：每步只随机抽一小批语料。</p>
            </div>
          </div>
        </article>

        <div class="lab-grid-2">
          <article class="lab-card">
            <div class="lab-card-head"><span class="lab-station">第 4 站</span><h3>学习率与调参</h3></div>
            <canvas id="lab-lr-chart" class="lab-chart lab-chart-sm" height="190" role="img" aria-label="四种学习率的评估损失对比曲线"></canvas>
            <div class="lab-lr-rows">${lrRows}</div>
            <p class="lab-note"><b>学习率太大：</b>每一步跨得太远，损失来回震荡甚至发散；<b>太小：</b>方向对但挪得慢，同样步数下几乎没学会。上面是同一初始化（微光配置）训练 80 步的真实对照，由 <code>training/run-lr-experiment.js</code> 生成——你也可以在上一站把学习率改成 0.3 亲自试。</p>
          </article>

          <article class="lab-card">
            <div class="lab-card-head"><span class="lab-station">第 5 站</span><h3>生成推理：一个字一个字说</h3></div>
            <div class="field" style="margin-bottom:10px">
              <label for="lab-prompt">给模型一个开头</label>
              <input class="input" id="lab-prompt" maxlength="30" value="星玥在夜里" autocomplete="off">
            </div>
            <div class="lab-quick" id="lab-prompts" aria-label="快捷提示词">
              ${D.prompts.map(function (p) { return '<button type="button" class="chip" data-prompt="' + esc(p) + '">' + esc(p) + '</button>'; }).join('')}
            </div>
            <div class="lab-gen-opts">
              <div class="field"><label for="lab-temp">温度 <span id="lab-temp-val">0.5</span></label><input type="range" id="lab-temp" min="0.1" max="1.2" step="0.05" value="0.5"></div>
              <div class="field"><label for="lab-topk">Top-k</label>
                <select class="select" id="lab-topk"><option value="3">3 · 更保守</option><option value="5" selected>5</option><option value="10">10 · 更发散</option></select>
              </div>
            </div>
            <button type="button" class="btn btn-gold" id="lab-gen">✦ 逐字生成</button>
            <div class="lab-gen-box">
              <div class="lab-gen-row"><span class="lab-gen-tag">训练前 · 随机权重</span><div class="lab-gen-out before" id="lab-before-out">（点「逐字生成」查看未经训练的输出）</div></div>
              <div class="lab-gen-row"><span class="lab-gen-tag jade">当前模型 · 采样输出</span><div class="lab-gen-out" id="lab-after-out" aria-live="polite">（训练几步后，再来看看它学会了什么）</div></div>
            </div>
            <div class="lab-status small" id="lab-gen-status">模型是「下一词元预测」基座：它会顺着开头续写，不是指令微调后的问答助手；语料很小，输出可能稚拙，这正是一步步训练的意义。</div>
          </article>
        </div>
      </section>

      <section class="lab-sec" id="lab-omni">
        <div class="lab-sec-head"><span class="lab-sec-num">03</span><h2>多模态 Omni-Lite：能看、能听、能画</h2><p>冻结的图像 / 声音 / 文字特征编码器 → 可训练的薄接口 → 共享主干 → 文本分类头与图像生成头。七种题混在一个循环里练，全部在浏览器实时反向传播。</p></div>
        <article class="lab-card lab-omni-card">
          <div class="lab-omni-top">
            <div class="lab-omni-strip" aria-label="Omni-Lite 数据流">
              <span>冻结编码器<small>图像 16 维 · 声音 16 维 · 文字 7 维</small></span><i>→</i>
              <span>薄接口<small>线性 + tanh 投影到 24 维</small></span><i>→</i>
              <span>共享主干<small>24 → 32 → 24</small></span><i>→</i>
              <span>两个出口<small>文本头 14 类 · 图像头 192 像素</small></span>
            </div>
            <div class="lab-omni-meta">
              <div><b id="omni-param-count">7,750</b><span>可训练参数（薄接口 + 主干 + 出口）</span></div>
              <div><b>7</b><span>混合任务类型</span></div>
              <div><b>7</b><span>原创 8×8 像素概念</span></div>
            </div>
          </div>
          <div class="lab-omni-chips" id="omni-concepts" role="group" aria-label="选择一个多模态概念">
            ${OM.ART.map(function (a, i) { return '<button type="button" class="lab-omni-chip' + (i === 0 ? ' active' : '') + '" data-concept="' + i + '" aria-pressed="' + (i === 0) + '"><span aria-hidden="true">' + a.icon + '</span>' + esc(a.name) + '</button>'; }).join('')}
          </div>
          <div class="lab-omni-grid">
            <div class="lab-omni-tile">
              <div class="lab-omni-tile-head"><span class="lab-omni-k">LOOK · 看</span><b>输入图像（8×8 像素）</b></div>
              <canvas id="omni-in-img" class="lab-pixel-canvas" width="64" height="64" role="img" aria-label="输入的概念像素图"></canvas>
              <div class="lab-omni-out"><span>看图识物</span><b id="omni-img-pred">—</b><em id="omni-img-color">—</em></div>
            </div>
            <div class="lab-omni-tile">
              <div class="lab-omni-tile-head"><span class="lab-omni-k">LISTEN · 听</span><b>输入声音包络</b></div>
              <div class="lab-wave" id="omni-wave" aria-hidden="true"></div>
              <button type="button" class="btn btn-ghost btn-sm lab-play" id="omni-play">▶ 试听合成音</button>
              <div class="lab-omni-out"><span>听声识物</span><b id="omni-audio-pred">—</b><em id="omni-audio-color">—</em></div>
            </div>
            <div class="lab-omni-tile">
              <div class="lab-omni-tile-head"><span class="lab-omni-k">DRAW · 画</span><b>看文画图（文字 → 图像）</b></div>
              <canvas id="omni-gen-text" class="lab-pixel-canvas" width="64" height="64" role="img" aria-label="由文字生成的像素图"></canvas>
              <div class="lab-omni-out"><span>生成出口</span><b id="omni-gen-text-note">—</b></div>
            </div>
            <div class="lab-omni-tile">
              <div class="lab-omni-tile-head"><span class="lab-omni-k">DRAW · 画</span><b>听声画图（声音 → 图像）</b></div>
              <canvas id="omni-gen-audio" class="lab-pixel-canvas" width="64" height="64" role="img" aria-label="由声音生成的像素图"></canvas>
              <div class="lab-omni-out"><span>生成出口</span><b id="omni-gen-audio-note">—</b></div>
            </div>
          </div>
          <div class="lab-omni-train">
            <div class="lab-omni-train-head">
              <div><b>七种题混练</b><span id="omni-step">第 0 步</span></div>
              <div class="lab-actions">
                <button type="button" class="btn btn-primary" id="omni-train">开始混合训练（700 步）</button>
                <button type="button" class="btn btn-ghost" id="omni-reset">重置 Omni-Lite</button>
              </div>
            </div>
            <div class="lab-progress" id="omni-progress" role="progressbar" aria-label="Omni-Lite 训练进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
            <div class="lab-omni-metrics">
              <div><span>七种题平均准确率</span><b id="omni-acc">—</b></div>
              <div><span>分类损失</span><b id="omni-loss">—</b></div>
              <div><span>图像重建 MSE</span><b id="omni-mse">—</b></div>
              <div><span>状态</span><b id="omni-status" class="lab-omni-status">未训练</b></div>
            </div>
            <div class="lab-tasks" id="omni-tasks"></div>
          </div>
          <p class="lab-note"><b>诚实边界：</b>Omni-Lite 是用于演示「冻结编码器 + 薄接口 + 共享主干 + 混合任务」的教学级模型，不是 MiniMind-O 那样的 0.1B 原生 Omni：它没有预训练 ViT / Mimi codec，不做流式语音、实时打断、近似双工、音色克隆或电话模式。它证明的是原理链路——图 / 声特征经可训练投影进入共享主干后，文本和图像两个出口可以一起学会。</p>
        </article>
      </section>

      ${loraReportHtml}
      ${dualFtHtml}
      ${dualR45Html}

      <section class="lab-sec" id="lab-wordsea">
        <div class="lab-sec-head"><span class="lab-sec-num">05</span><h2>星海词表 · 88,888 核心 + 13,695 全汉字扩展词元</h2><p>把 Xingyan V1.2 Pro 的真实核心词表与全汉字扩展接入训练场：88,888 核心（3 控制 + 88,885 常规）+ 13,695 个核心之外的 Unified_Ideograph 汉字 = 102,583 词元，覆盖 Unicode 17 全部 101,996 个 Unified_Ideograph 汉字。最大匹配分词器与 2,861,824 参数缩比实例同源。主字典 888888888 兆亿余字是名义发布口径、本机未收集；本页不实例化 888,888,888 兆亿参数本体。</p></div>
        <article class="lab-card" id="lab-wordsea-card">
          <div class="lab-lora-meta">
            <div><b>88,888</b><span>核心词元槽位（3 特殊 + 88,885 常规）</span></div>
            <div><b>88,761</b><span>CJK 单字（含扩展 A–H 区已分配 Han）</span></div>
            <div><b>94 / 30</b><span>ASCII 单字符 / 多字符词元</span></div>
            <div><b>2,861,824</b><span>88,888 词表缩比实例参数（真实 40 步训练）</span></div>
          </div>
          <div class="lab-lora-controls">
            <div class="field grow" style="margin-bottom:0">
              <label for="xy-vocab-input">88,888 字海分词试用（按需懒加载真实词表，约 594 KB）</label>
              <input class="input" id="xy-vocab-input" maxlength="60" value="星玥在夜里看星星 一起 训练 模型" autocomplete="off">
            </div>
            <button type="button" class="btn btn-primary" id="xy-vocab-run">加载 88,888 字海并分词</button>
            <a class="btn btn-ghost" href="xingyan.html">打开 Xingyan 模型页 ↗</a>
          </div>
          <div class="lab-tok-out" id="xy-vocab-out" aria-live="polite"><span class="lab-tok-empty">点击「加载全汉字字海并分词」，在本机真实切词并显示词元编号。词表来源：<code>js/xingyan-vocab.js</code>。</span></div>
          <p class="lab-note" id="xy-vocab-status">88,888 是真实可运行的核心词表；留出损失 11.4118 → 5.5351 的 2,861,824 参数缩比实例见 <code>training/xingyan-specimen.js</code> 与 <a href="xingyan.html">xingyan.html</a>。它不等于 888,888,888 兆亿参数本体，也不等于 888888888 兆亿余字主字典。</p>
        </article>
      </section>

      <section class="lab-sec" id="lab-ref">
        <div class="lab-sec-head"><span class="lab-sec-num">06</span><h2>参考、实测记录与诚实边界</h2><p>下面的参考视频 / 项目只作为学习资料；本站所有代码、语料与像素素材均为原创实现，未复制它们的代码、权重或素材。</p></div>
        <div class="lab-ref-grid">${refCards}</div>
        <div class="lab-why-grid">
          <div class="lab-card">
            <h3>为什么说个人几乎没法从零训练一个前沿大模型？</h3>
            <ul class="lab-ul">
              <li><b>算力：</b>GPT-3（2020）有 1750 亿参数、约 3000 亿训练词元，公开论文估算训练算力约 3.14×10²³ FLOPs，需要成百上千块加速卡连续跑很久。</li>
              <li><b>数据与成本：</b>前沿模型要吃进万亿级词元，还要付出清洗、标注、去重、实验失败与集群电费；个人即使有 GPU，也很难承担长时间试错。</li>
              <li><b>但小模型可以真训：</b>参考片里 35 万参数的笔记本小模型、MiniMind 系列的 0.1B 小模型、以及本站的 35 万参数 Tiny LM 都说明：把规模缩到教学级别，完整链路可以在一台电脑甚至浏览器里跑通。</li>
              <li><b>本环境的边界：</b>这里没有 GPU、没有 PyTorch，也没有下载 MiniMind-O 权重；所以本站自研并真实训练的是 35 万参数级语言模型与 7,750 可训练参数的 Omni-Lite，而不是 0.1B 原生 Omni。</li>
            </ul>
          </div>
          <div class="lab-card">
            <h3>我们做了 / 没做什么</h3>
            <div class="lab-did">
              <div><b class="ok">✓ 真实实现</b><ul class="lab-ul"><li>手写 Transformer：嵌入、因果多头注意力、LayerNorm、FFN、共享 LM Head、交叉熵、反向传播、Adam、温度 / Top-k 采样（<code>js/tinylm.js</code>）。</li><li>236 行 / 1528 词元原创语料与 87 分词词表（<code>training/data/</code>）。</li><li>离线训练脚本、梯度数值校验、学习率实测、量化权重与日志（<code>training/out/</code>）。</li><li>Omni-Lite 多模态混练（<code>js/omni-lite.js</code>）。</li></ul></div>
              <div><b class="no">✕ 没有做</b><ul class="lab-ul"><li>没有训练或搬运 0.1B 级 Omni / MiniMind-O，没有其权重、数据或代码。</li><li>没有预训练 ViT / audio codec、Thinker–Talker、MTP、流式语音、实时打断、音色克隆、电话模式。</li><li>不把教学小模型伪装成线上对话模型——聊天页仍由 server.py 配置的真实大模型（或离线演示引擎）负责。</li></ul></div>
            </div>
          </div>
        </div>
        ${offlineHtml}
        <div class="lab-cite">参考：Brown et al., 2020, Language Models are Few-Shot Learners（GPT-3）；MiniMind-O 公开项目 github.com/jingyaogong/minimind-o；以及页面所列哔哩哔哩视频。教学小模型结构与超参为原创简化实现，不能等同于上述任何项目。</div>
      </section>
    </div>`;

    /* ================= 状态与工具 ================= */
    var cleanups = [];
    var timers = [];
    function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
    function every(fn, ms) { var id = setInterval(fn, ms); timers.push(id); return id; }
    function on(el, evt, fn) { if (!el) return; el.addEventListener(evt, fn); }
    function q(sel) { return root.querySelector(sel); }
    function qa(sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

    /* ================= 第 1 站：分词 ================= */
    var tokOut = q('#lab-tok-out'), tokInput = q('#lab-tok-input');
    var displaySorted = (tokenizer.vocab || []).map(function (t, i) { return { t: t, id: i + 3 }; }).sort(function (a, b) { return b.t.length - a.t.length; });
    function encodeDisplay(text) {
      var s = String(text || ''), out = [], i = 0;
      while (i < s.length) {
        var ch = s[i];
        if (/\s/.test(ch)) { i++; continue; }
        var hit = null;
        for (var k = 0; k < displaySorted.length; k++) {
          if (s.substr(i, displaySorted[k].t.length) === displaySorted[k].t) { hit = displaySorted[k]; break; }
        }
        if (hit) { out.push({ id: hit.id, text: hit.t, char: false }); i += hit.t.length; }
        else {
          var cp = s.codePointAt(i), c = String.fromCodePoint(cp);
          out.push({ id: null, text: c, char: true, cp: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0') });
          i += c.length;
        }
      }
      return out;
    }
    function renderTokens() {
      var text = tokInput.value || '';
      var parts = encodeDisplay(text);
      if (!parts.length) { tokOut.innerHTML = '<span class="lab-tok-empty">输入一些文字（已使用全字符显示：任意字符都有词元，无未知词元）</span>'; return; }
      tokOut.innerHTML = parts.map(function (p) {
        if (p.char) return '<span class="lab-tok char"><b>' + esc(p.text) + '</b><i>字符 ' + esc(p.cp) + '</i></span>';
        var cls = p.id === 0 || p.id === 1 ? 'sp' : '';
        return '<span class="lab-tok ' + cls + '"><b>' + esc(p.text) + '</b><i>#' + p.id + '</i></span>';
      }).join('') + '<span class="lab-tok-count">共 ' + parts.length + ' 个词元（模型 90 词表 + 字符级回退，无未知词元）</span>';
    }
    on(tokInput, 'input', renderTokens);
    renderTokens();

    /* ================= 语料模式 ================= */
    var extLines = (D.corpusExt && D.corpusExt.length) ? D.corpusExt : D.corpus;
    var extStream = extLines === D.corpus ? corpusStream : LM.encodeCorpus(extLines, tokenizer);
    var extStats = D.corpusExtStats || null;
    var corpusModeSel = q('#lab-corpus-mode');
    function corpusMeta(mode) {
      if (mode === 'ext' && extStats) return { lines: extStats.lines, tokens: extStream.length, chars: extStats.chars, stream: extStream };
      var chars = (D.corpus || []).reduce(function (n, l) { return n + String(l).replace(/\s+/g, '').length; }, 0);
      return { lines: (D.corpus || []).length, tokens: corpusStream.length, chars: chars, stream: corpusStream };
    }
    function applyCorpusMode() {
      var mode = (corpusModeSel && corpusModeSel.value === 'ext') ? 'ext' : 'standard';
      var m = corpusMeta(mode);
      stream = m.stream;
      if (q('#lab-corpus-lines')) q('#lab-corpus-lines').textContent = m.lines.toLocaleString('en-US');
      if (q('#lab-corpus-tokens')) q('#lab-corpus-tokens').textContent = m.tokens.toLocaleString('en-US');
      if (q('#lab-corpus-chars')) q('#lab-corpus-chars').textContent = m.chars.toLocaleString('en-US');
      return m;
    }

    /* ================= Tiny LM 状态 ================= */
    var model = null, beforeModel = null, fixed = null, batchSize = 2, evalBatch = 8, seqLen = 16;
    var stream = corpusStream, rng = null;
    var stepCount = 0, history = [], runStartStep = 0, runTargetStep = 0;
    var training = false, trainTimer = null, trainLr = 0.0035, trainStartTs = 0, elapsedMs = 0;
    var tokGenTimer = null;

    var elLoss = q('#lab-loss'), elLossNote = q('#lab-loss-note'), elEval = q('#lab-eval'), elAcc = q('#lab-acc'), elPpl = q('#lab-ppl'), elStep = q('#lab-step'),
      elGrad = q('#lab-grad'), elTime = q('#lab-time'), elStatus = q('#lab-status'), elFour = q('#lab-four'),
      elStart = q('#lab-start'), elPause = q('#lab-pause'), elProgress = q('#lab-progress'),
      chart = q('#lab-loss-chart'), lrChart = q('#lab-lr-chart'), cfgSel = q('#lab-config'), lrSel = q('#lab-lr'), stepsSel = q('#lab-steps');

    function setupCanvas(cv, cssH) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = cv.clientWidth || 560;
      var h = cssH || cv.clientHeight || 220;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      var ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx: ctx, w: w, h: h };
    }

    function drawChart() {
      if (!chart) return;
      var s = setupCanvas(chart, 230), ctx = s.ctx, w = s.w, h = s.h;
      var padL = 34, padR = 12, padT = 12, padB = 26;
      ctx.clearRect(0, 0, w, h);
      // 背景网格
      var yMin = 0, yMax = 6;
      ctx.font = '10px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (var gy = 0; gy <= 6; gy++) {
        var yy = padT + (h - padT - padB) * (1 - gy / 6);
        ctx.strokeStyle = 'rgba(150,175,220,.12)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(w - padR, yy); ctx.stroke();
        ctx.fillStyle = '#8a97b4';
        ctx.fillText(String(gy), 8, yy);
      }
      // 基线 ln(90)
      var base = Math.log(90);
      var by = padT + (h - padT - padB) * (1 - base / yMax);
      ctx.strokeStyle = 'rgba(232,193,122,.65)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(padL, by); ctx.lineTo(w - padR, by); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232,193,122,.9)';
      ctx.fillText('ln(90)≈4.50', w - padR - 68, by - 9);
      if (!history.length) return;
      var maxStep = Math.max(1, stepCount, history[history.length - 1].step);
      function px(st) { return padL + (w - padL - padR) * (st / maxStep); }
      function py(v) { var vv = Math.max(0, Math.min(yMax, v)); return padT + (h - padT - padB) * (1 - vv / yMax); }
      // 训练损失原始点（低透明度）
      ctx.strokeStyle = 'rgba(70,227,198,.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      var started = false;
      for (var i = 0; i < history.length; i++) {
        var p = history[i];
        if (p.loss == null || !isFinite(p.loss)) continue;
        var x = px(p.step), y = py(p.loss);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // 滑动平均
      ctx.strokeStyle = '#46e3c6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      started = false;
      var win = 6;
      for (var j = 0; j < history.length; j++) {
        if (history[j].loss == null || !isFinite(history[j].loss)) continue;
        var sum = 0, cnt = 0;
        for (var k = Math.max(0, j - win + 1); k <= j; k++) { var v = history[k].loss; if (v != null && isFinite(v)) { sum += v; cnt++; } }
        if (!cnt) continue;
        var x2 = px(history[j].step), y2 = py(sum / cnt);
        if (!started) { ctx.moveTo(x2, y2); started = true; } else ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      // 终点
      var last = null;
      for (var m = history.length - 1; m >= 0; m--) { if (history[m].loss != null && isFinite(history[m].loss)) { last = history[m]; break; } }
      if (last) {
        ctx.fillStyle = '#46e3c6';
        ctx.beginPath(); ctx.arc(px(last.step), py(last.loss), 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c4cde2';
        ctx.textAlign = 'right';
        ctx.fillText('step ' + last.step + ' · loss ' + last.loss.toFixed(2), w - padR, padT + 6);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = '#8a97b4';
      ctx.fillText('0', padL, h - 10);
      ctx.textAlign = 'right'; ctx.fillText(maxStep + ' 步', w - padR, h - 10); ctx.textAlign = 'left';
      chart.setAttribute('aria-label', '训练损失曲线：第 ' + stepCount + ' 步，当前损失 ' + (last ? last.loss.toFixed(2) : '—') + '，随机基线 4.5');
    }

    function drawLrChart() {
      if (!lrChart || !D.lrExperiment) return;
      var s = setupCanvas(lrChart, 190), ctx = s.ctx, w = s.w, h = s.h;
      var padL = 34, padR = 12, padT = 12, padB = 26;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '10px system-ui, sans-serif'; ctx.textBaseline = 'middle';
      for (var g = 0; g <= 4; g++) {
        var yy = padT + (h - padT - padB) * (1 - g / 5);
        ctx.strokeStyle = 'rgba(150,175,220,.12)'; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(w - padR, yy); ctx.stroke();
        ctx.fillStyle = '#8a97b4'; ctx.fillText(String(g), 8, yy);
      }
      var colors = { '太小': '#9b8cff', '合适': '#46e3c6', '偏大': '#ffb86b', '过大': '#ff6b6b' };
      var steps = 80;
      function px(st) { return padL + (w - padL - padR) * (st / steps); }
      function py(v) { var vv = Math.max(0, Math.min(5.5, v)); return padT + (h - padT - padB) * (1 - vv / 5.5); }
      D.lrExperiment.result.forEach(function (r) {
        ctx.strokeStyle = colors[r.label] || '#fff'; ctx.lineWidth = r.label === '合适' ? 2.6 : 1.8;
        ctx.beginPath(); var started = false;
        r.history.forEach(function (p) {
          if (p.evalLoss == null) return;
          var x = px(p.step), y = py(p.evalLoss);
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        });
        ctx.stroke();
        if (r.diverged) { var lastP = r.history[r.history.length - 1]; ctx.fillStyle = colors[r.label]; ctx.fillText('发散', px(lastP.step) - 28, py(4.8)); }
      });
      // 图例
      var lx = padL + 4, ly = padT + 4;
      D.lrExperiment.result.forEach(function (r) {
        ctx.fillStyle = colors[r.label] || '#fff'; ctx.fillRect(lx, ly - 3, 10, 6);
        ctx.fillStyle = '#c4cde2'; ctx.fillText('lr ' + r.lr + '（' + r.label + '）', lx + 14, ly);
        lx += 108; if (lx > w - 120) { lx = padL + 4; ly += 15; }
      });
      ctx.fillStyle = '#8a97b4'; ctx.fillText('0', padL, h - 10); ctx.textAlign = 'right'; ctx.fillText('80 步', w - padR, h - 10); ctx.textAlign = 'left';
    }

    function paramBreakdown(m) {
      var c = m.config, V = c.V, T = c.T, Dm = c.D, F = c.F, L = c.L;
      var rows = [
        ['词嵌入 wte（共享 LM Head）', V * Dm],
        ['位置编码 wpe', T * Dm],
        ['每层 Q/K/V/O 投影（×' + L + '）', L * (4 * Dm * Dm + 4 * Dm)],
        ['每层 FFN 两层（×' + L + '）', L * (2 * Dm * F + F + Dm)],
        ['LayerNorm 参数', (2 * L + 1) * 2 * Dm]
      ];
      return rows.map(function (r) {
        return '<div class="lab-tr"><span>' + esc(r[0]) + '</span><b>' + r[1].toLocaleString('en-US') + '</b></div>';
      }).join('') + '<div class="lab-tr total"><span>合计</span><b>' + m.paramCount.toLocaleString('en-US') + '</b></div>';
    }

    function setFour(active, done) {
      if (!elFour) return;
      elFour.dataset.step = String(active);
      qa('#lab-four .lab-four-item').forEach(function (el, i) {
        el.classList.toggle('is-on', !!done);
        el.classList.toggle('is-cur', i === active && !!done);
      });
    }

    function paintProgress() {
      if (!elProgress) return;
      var total = Math.max(1, runTargetStep - runStartStep);
      var done = Math.max(0, Math.min(total, stepCount - runStartStep));
      var p = runTargetStep > runStartStep ? Math.round(done / total * 100) : 0;
      elProgress.setAttribute('aria-valuenow', String(p));
      elProgress.firstElementChild.style.width = p + '%';
    }

    function updateLrUi() { trainLr = Number(lrSel.value) || 0.0035; }

    function initTiny() {
      stopTraining();
      applyCorpusMode();
      var key = cfgSel.value === 'xl' ? 'xl' : (cfgSel.value === 'nano' ? 'nano' : 'full');
      model = LM.createModel({ key: key }, { seed: 20261219 });
      beforeModel = LM.createModel({ key: key }, { seed: 20261219 });
      batchSize = key === 'full' ? 2 : (key === 'xl' ? 1 : 4);
      seqLen = 16;
      fixed = LM.fixedBatch(evalStream, evalBatch, seqLen);
      rng = LM.mulberry32(20261219 ^ 0x5bd1e995);
      stepCount = 0; history = []; runStartStep = 0; runTargetStep = 0; elapsedMs = 0;
      var initM = model.evalMetrics(fixed.x, fixed.y, evalBatch, seqLen);
      var initLoss = initM.loss;
      history.push({ step: 0, loss: initLoss });
      if (elLoss) elLoss.textContent = fmt(initLoss, 2);
      if (elLossNote) elLossNote.textContent = '随机初始化 ≈ ln(90) = ' + fmt(Math.log(90), 2);
      if (elEval) elEval.textContent = fmt(initLoss, 3);
      if (elAcc) elAcc.textContent = pct(initM.acc);
      if (elPpl) elPpl.textContent = fmt(initM.ppl, 1);
      if (elStep) elStep.textContent = '0';
      if (elGrad) elGrad.textContent = '—';
      if (elTime) elTime.textContent = '0.0s';
      if (q('#lab-params')) q('#lab-params').textContent = model.paramCount.toLocaleString('en-US');
      if (q('#lab-param-table')) q('#lab-param-table').innerHTML = paramBreakdown(model);
      if (elStatus) elStatus.textContent = '模型已随机初始化（' + model.paramCount.toLocaleString('en-US') + ' 参数）：留出集 Loss ≈ ' + fmt(initLoss, 2) + '、PPL ' + fmt(initM.ppl, 1) + '。点击「开始训练」，观察损失曲线下降。';
      setFour(0, false);
      paintProgress();
      updateStartBtn();
      if (elPause) elPause.disabled = true;
      if (elStatus) elStatus.classList.remove('warn');
      if (q('#lab-before-out')) q('#lab-before-out').textContent = '（点「逐字生成」查看未经训练的输出）';
      if (q('#lab-after-out')) q('#lab-after-out').textContent = '（训练几步后，再来看看它学会了什么）';
      if (q('#lab-gen-status')) q('#lab-gen-status').textContent = '模型是「下一词元预测」基座：它会顺着开头续写，不是指令微调后的问答助手；语料很小，输出可能稚拙，这正是一步步训练的意义。';
      drawChart();
    }

    function updateStartBtn() {
      if (!elStart) return;
      elStart.dataset.trainState = training ? 'running' : (stepCount > 0 ? 'paused' : 'idle');
      elStart.textContent = training ? '训练中…' : (stepCount > 0 ? '继续训练' : '开始训练');
    }

    function stopTraining(keepStatus) {
      training = false;
      if (trainTimer) { clearTimeout(trainTimer); trainTimer = null; }
      if (elPause) elPause.disabled = true;
      updateStartBtn();
      if (!keepStatus && elStatus && stepCount > 0) elStatus.textContent = '已暂停在第 ' + stepCount + ' 步（Loss ' + fmt(lastLoss(), 2) + '）。点击「继续训练」接着练。';
    }

    function lastLoss() {
      for (var i = history.length - 1; i >= 0; i--) if (history[i].loss != null && isFinite(history[i].loss)) return history[i].loss;
      return NaN;
    }

    function runOneStep() {
      if (!model) return false;
      var b = LM.makeBatch(stream, batchSize, seqLen, rng);
      var r = model.step(b.x, b.y, batchSize, seqLen, trainLr, 5);
      stepCount++;
      var bad = !isFinite(r.loss) || !isFinite(r.gradNorm);
      history.push({ step: stepCount, loss: bad ? null : r.loss });
      if (bad) {
        stopTraining(true);
        if (elLoss) elLoss.textContent = 'NaN';
        if (elGrad) elGrad.textContent = '∞';
        if (elStatus) { elStatus.textContent = '学习率过大：损失发散了。请点「重置模型」，换较小的学习率（推荐 0.0035）。'; elStatus.classList.add('warn'); }
        SY.ui.toast('学习率过大，训练已停止，请重置后换较小学习率', 'warn', 2800);
        drawChart();
        return false;
      }
      if (elStatus) elStatus.classList.remove('warn');
      if (elLoss) elLoss.textContent = fmt(r.loss, 2);
      if (elLossNote) elLossNote.textContent = '第 ' + stepCount + ' 步 · 交叉熵';
      if (elStep) elStep.textContent = String(stepCount);
      if (elGrad) elGrad.textContent = fmt(r.gradNorm, 2);
      if (elTime) elTime.textContent = ((Date.now() - trainStartTs) / 1000).toFixed(1) + 's';
      setFour((stepCount - 1) % 4, true);
      if (stepCount % 8 === 0 || stepCount === runTargetStep) {
        var evM = model.evalMetrics(fixed.x, fixed.y, evalBatch, seqLen);
        if (elEval) elEval.textContent = fmt(evM.loss, 3);
        if (elAcc) elAcc.textContent = pct(evM.acc);
        if (elPpl) elPpl.textContent = fmt(evM.ppl, 1);
      }
      paintProgress();
      drawChart();
      return true;
    }

    function tick() {
      if (!training) return;
      var ok = runOneStep();
      if (!ok) return;
      if (stepCount >= runTargetStep) {
        training = false; trainTimer = null;
        elapsedMs = Date.now() - trainStartTs;
        if (elPause) elPause.disabled = true;
        if (elStatus) elStatus.textContent = '训练完成：共 ' + stepCount + ' 步，Loss ' + fmt(history[0].loss, 2) + ' → ' + fmt(lastLoss(), 2) + '。现在去第 5 站「逐字生成」看看它学会了什么。';
        updateStartBtn();
        SY.ui.toast('训练完成：Loss ' + fmt(history[0].loss, 2) + ' → ' + fmt(lastLoss(), 2), 'success', 2400);
        return;
      }
      trainTimer = setTimeout(tick, 0);
    }

    function startTraining() {
      if (!model) initTiny();
      if (training) return;
      var n = Number(stepsSel.value) || 120;
      runStartStep = stepCount;
      runTargetStep = stepCount + n;
      trainStartTs = Date.now() - elapsedMs;
      training = true;
      if (elPause) elPause.disabled = false;
      if (elStatus) { elStatus.classList.remove('warn'); elStatus.textContent = '训练中… 每圈依次执行：前向 → 损失 → 反向传播 → 更新参数（lr ' + trainLr + '）。'; }
      updateStartBtn();
      trainTimer = setTimeout(tick, 0);
    }

    on(cfgSel, 'change', function () {
      if (cfgSel.value === 'xl' && stepsSel && Number(stepsSel.value) > 40) stepsSel.value = '40';
      initTiny();
    });
    on(lrSel, 'change', updateLrUi);
    on(stepsSel, 'change', function () { if (!training && stepCount === 0) paintProgress(); });
    on(elStart, 'click', startTraining);
    on(elPause, 'click', function () { elapsedMs = Date.now() - trainStartTs; stopTraining(); });
    on(q('#lab-step-btn'), 'click', function () {
      if (!model) initTiny();
      if (training) return;
      runStartStep = stepCount; runTargetStep = stepCount + 1; trainStartTs = Date.now() - elapsedMs;
      var ok = runOneStep();
      if (ok && elStatus) elStatus.textContent = '单步完成：第 ' + stepCount + ' 步，Loss ' + fmt(lastLoss(), 2) + '。';
      paintProgress();
      updateStartBtn();
    });
    on(q('#lab-reset'), 'click', function () {
      elapsedMs = 0; initTiny(); SY.ui.toast('模型已重置为随机初始化', 'success');
    });

    /* ================= 第 5 站：生成 ================= */
    var genPrompt = q('#lab-prompt'), tempRange = q('#lab-temp'), topkSel = q('#lab-topk');
    var beforeOut = q('#lab-before-out'), afterOut = q('#lab-after-out'), genStatus = q('#lab-gen-status');
    on(tempRange, 'input', function () { q('#lab-temp-val').textContent = Number(tempRange.value).toFixed(2); });
    on(q('#lab-prompts'), 'click', function (e) {
      var b = e.target.closest('[data-prompt]');
      if (!b) return;
      genPrompt.value = b.dataset.prompt;
      generateText();
    });
    function revealTokens(el, pieces, done) {
      if (tokGenTimer) { clearInterval(tokGenTimer); tokGenTimer = null; }
      el.textContent = '';
      el.classList.add('typing');
      var i = 0;
      tokGenTimer = setInterval(function () {
        if (!document.body.contains(el)) { clearInterval(tokGenTimer); tokGenTimer = null; return; }
        if (i >= pieces.length) {
          clearInterval(tokGenTimer); tokGenTimer = null;
          el.classList.remove('typing'); el.dataset.done = '1';
          if (done) done();
          return;
        }
        el.textContent += pieces[i++];
      }, 80);
    }
    function generateText() {
      if (!model) initTiny();
      var prompt = String(genPrompt.value || '').trim();
      if (!prompt) { SY.ui.toast('先写一个开头吧', 'warn'); return; }
      var pids = tokenizer.encode(prompt);
      if (!pids.length) pids = [LM.BOS];
      var temperature = Number(tempRange.value) || 0.5;
      var topK = Number(topkSel.value) || 5;
      var seedBase = 20261219 + prompt.length;
      function run(m) {
        var ids = m.generate(pids, { temperature: temperature, topK: topK, maxNew: 18, blockBos: 4, seed: seedBase });
        var pieces = [prompt];
        for (var i = 0; i < ids.length; i++) {
          var t = tokenizer.decode([ids[i]], { skipSpecial: true });
          if (t) pieces.push(t);
          if (ids[i] === LM.BOS) break;
        }
        return { ids: ids, pieces: pieces, text: prompt + tokenizer.decode(ids, { skipSpecial: true }).replace(/\n/g, ' ') };
      }
      if (afterOut) { afterOut.dataset.done = '0'; }
      var after = run(model);
      // 训练前的对照：只在当前模型真正训练过时展示；否则显示同一开头的随机模型输出
      if (beforeOut) {
        beforeOut.dataset.done = '0';
        try {
          var b = run(beforeModel);
          beforeOut.textContent = b.text;
          beforeOut.dataset.done = '1';
        } catch (e) { beforeOut.textContent = '（无法生成）'; beforeOut.dataset.done = '1'; }
      }
      if (genStatus) genStatus.textContent = '正在逐字生成：温度 ' + temperature + '，Top-k ' + topK + '，最多 18 个词元（真实前向推理）。';
      revealTokens(afterOut, after.pieces, function () {
        if (genStatus) genStatus.textContent = stepCount > 0
          ? '生成完成（第 ' + stepCount + ' 步权重）：这是下一词元预测基座，只学过 87 个分词与 236 行小语料，续写是统计接龙，不是聊天机器人。'
          : '生成完成（尚未训练）：这是下一词元预测基座在随机权重下的接龙，去第 3 站训练后再对比。';
        afterOut.setAttribute('aria-label', '当前模型输出：' + after.text);
      });
    }
    on(q('#lab-gen'), 'click', generateText);

    /* ================= Omni-Lite ================= */
    var omni = OM.create({ seed: 20261220 });
    var omniSelected = 0, omniStepN = 0, omniBusy = false, audioCtx = null;
    var omniEls = {
      img: q('#omni-in-img'), wave: q('#omni-wave'), genText: q('#omni-gen-text'), genAudio: q('#omni-gen-audio'),
      imgPred: q('#omni-img-pred'), imgColor: q('#omni-img-color'), audioPred: q('#omni-audio-pred'), audioColor: q('#omni-audio-color'),
      genTextNote: q('#omni-gen-text-note'), genAudioNote: q('#omni-gen-audio-note'),
      acc: q('#omni-acc'), loss: q('#omni-loss'), mse: q('#omni-mse'), status: q('#omni-status'), step: q('#omni-step'),
      progress: q('#omni-progress'), tasks: q('#omni-tasks'), trainBtn: q('#omni-train'), resetBtn: q('#omni-reset'), playBtn: q('#omni-play')
    };

    function drawPixels(cv, px, normalized) {
      if (!cv) return;
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 64, 64);
      for (var y = 0; y < 8; y++) {
        for (var x = 0; x < 8; x++) {
          var o = (y * 8 + x) * 3;
          var r, g, b;
          if (normalized) {
            r = Math.round(px[o] * 255); g = Math.round(px[o + 1] * 255); b = Math.round(px[o + 2] * 255);
          } else { r = px[o]; g = px[o + 1]; b = px[o + 2]; }
          ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
          ctx.fillRect(x * 8, y * 8, 8, 8);
        }
      }
    }
    function renderWave() {
      if (!omniEls.wave) return;
      var f = OM.AUDIO[omniSelected];
      omniEls.wave.innerHTML = Array.prototype.map.call(f, function (v, i) {
        return '<i style="height:' + Math.round(8 + v * 90) + '%" title="帧 ' + (i + 1) + '"></i>';
      }).join('');
    }
    function paintOmniEval(ev) {
      if (omniEls.acc) omniEls.acc.textContent = pct(ev.acc);
      if (omniEls.loss) omniEls.loss.textContent = fmt(ev.loss, 4);
      if (omniEls.mse) omniEls.mse.textContent = fmt(ev.imgLoss, 5);
      if (omniEls.tasks) {
        omniEls.tasks.innerHTML = ev.tasks.map(function (t) {
          var isImg = /画图/.test(t.name);
          var v = isImg ? Math.max(0, Math.min(1, 1 - t.loss * 20)) : t.acc;
          return '<div class="lab-task-row"><span class="lab-task-name">' + esc(t.name) + '</span><span class="lab-task-bar"><i style="width:' + Math.round(v * 100) + '%"></i></span><b>' + (isImg ? 'MSE ' + fmt(t.loss, 4) : pct(t.acc)) + '</b></div>';
        }).join('');
      }
    }
    function paintOmniPredictions() {
      var pi = omni.predictImageConcept(omniSelected);
      var pa = omni.predictAudioConcept(omniSelected);
      if (omniEls.imgPred) omniEls.imgPred.textContent = omni.labels[pi.obj] + ' · ' + pct(pi.objP);
      if (omniEls.imgColor) omniEls.imgColor.textContent = '颜色：' + omni.colors[pi.color] + ' · ' + pct(pi.colorP);
      if (omniEls.audioPred) omniEls.audioPred.textContent = omni.labels[pa.obj] + ' · ' + pct(pa.objP);
      if (omniEls.audioColor) omniEls.audioColor.textContent = '颜色：' + omni.colors[pa.color] + ' · ' + pct(pa.colorP);
      var gt = omni.generateFromLabel(omniSelected);
      drawPixels(omniEls.genText, gt, true);
      var ga = omni.generateFromAudio(omniSelected);
      drawPixels(omniEls.genAudio, ga, true);
      // 与目标像素的 MSE
      var tgt = omni.pixels[omniSelected], mseT = 0, mseA = 0;
      for (var i = 0; i < 192; i++) {
        var t = tgt[i] / 255;
        mseT += Math.pow(gt[i] - t, 2);
        mseA += Math.pow(ga[i] - t, 2);
      }
      if (omniEls.genTextNote) omniEls.genTextNote.textContent = '文字「' + omni.labels[omniSelected] + '」→ 图像 · MSE ' + fmt(mseT / 192, 5);
      if (omniEls.genAudioNote) omniEls.genAudioNote.textContent = '声音「' + omni.labels[omniSelected] + '」→ 图像 · MSE ' + fmt(mseA / 192, 5);
    }
    function paintOmniSelection() {
      qa('#omni-concepts .lab-omni-chip').forEach(function (b) {
        var on = Number(b.dataset.concept) === omniSelected;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      drawPixels(omniEls.img, omni.pixels[omniSelected], false);
      if (omniEls.img) omniEls.img.setAttribute('aria-label', '输入图像：' + omni.labels[omniSelected] + ' 的 8×8 像素图');
      renderWave();
      paintOmniPredictions();
    }
    function resetOmni() {
      omniBusy = false;
      omni = OM.create({ seed: 20261220 });
      omniStepN = 0;
      var ev = omni.evaluate();
      paintOmniEval(ev);
      paintOmniSelection();
      if (omniEls.step) omniEls.step.textContent = '第 0 步';
      if (omniEls.status) { omniEls.status.textContent = '未训练（初始准确率 ' + pct(ev.acc) + '）'; omniEls.status.className = 'lab-omni-status'; }
      if (omniEls.progress) { omniEls.progress.setAttribute('aria-valuenow', '0'); omniEls.progress.firstElementChild.style.width = '0%'; }
      if (omniEls.trainBtn) { omniEls.trainBtn.disabled = false; omniEls.trainBtn.textContent = '开始混合训练（700 步）'; }
      if (omniEls.resetBtn) omniEls.resetBtn.disabled = false;
      var pc = q('#omni-param-count'); if (pc) pc.textContent = omni.paramCount.toLocaleString('en-US');
    }
    function trainOmni() {
      if (omniBusy) return;
      if (omniStepN >= 700) {
        // 已训练过仍可继续混练：再来 700 步
        omniStepN = 0;
      }
      omniBusy = true;
      if (omniEls.trainBtn) { omniEls.trainBtn.disabled = true; omniEls.trainBtn.textContent = '训练中…'; }
      if (omniEls.status) { omniEls.status.textContent = '混合训练中…'; omniEls.status.className = 'lab-omni-status run'; }
      var chunk = 10;
      function runChunk() {
        if (!document.body.contains(omniEls.trainBtn)) { omniBusy = false; return; }
        omni.train(chunk, 0.02);
        omniStepN += chunk;
        var p = Math.round(omniStepN / 700 * 100);
        if (omniEls.progress) { omniEls.progress.setAttribute('aria-valuenow', String(p)); omniEls.progress.firstElementChild.style.width = p + '%'; }
        if (omniEls.step) omniEls.step.textContent = '第 ' + omniStepN + ' / 700 步';
        if (omniStepN % 70 === 0) {
          var ev = omni.evaluate();
          paintOmniEval(ev);
          paintOmniPredictions();
          if (omniEls.status) omniEls.status.textContent = '混合训练中 · 准确率 ' + pct(ev.acc);
        }
        if (omniStepN < 700) { later(runChunk, 0); return; }
        var fin = omni.evaluate();
        paintOmniEval(fin);
        paintOmniPredictions();
        omniBusy = false;
        if (omniEls.trainBtn) { omniEls.trainBtn.disabled = false; omniEls.trainBtn.textContent = '再混合训练 700 步'; }
        if (omniEls.status) { omniEls.status.textContent = '训练完成 · 七种题平均准确率 ' + pct(fin.acc) + '，图像 MSE ' + fmt(fin.imgLoss, 5); omniEls.status.className = 'lab-omni-status done'; }
        SY.ui.toast('Omni-Lite 混合训练完成：准确率 ' + pct(fin.acc), 'success', 2400);
      }
      later(runChunk, 0);
    }
    function playOmniAudio() {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) { SY.ui.toast('当前环境不支持音频播放', 'warn'); return; }
      try {
        if (!audioCtx) audioCtx = new Ctor();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        var a = omni.art[omniSelected];
        var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = a.audio.f;
        var t0 = audioCtx.currentTime;
        var f = OM.AUDIO[omniSelected];
        gain.gain.setValueAtTime(0.0001, t0);
        for (var k = 0; k < f.length; k++) gain.gain.linearRampToValueAtTime(0.09 * f[k] + 0.001, t0 + k * 0.045);
        gain.gain.linearRampToValueAtTime(0.0001, t0 + f.length * 0.045 + 0.05);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(t0); osc.stop(t0 + f.length * 0.045 + 0.08);
        SY.ui.toast('正在播放合成音：' + a.name + '（教学用正弦波包络，不是真实录音）', 'info', 2000);
      } catch (e) { SY.ui.toast('音频播放不可用：' + (e && e.message || '未知原因'), 'warn'); }
    }
    on(q('#omni-concepts'), 'click', function (e) {
      var b = e.target.closest('[data-concept]');
      if (!b) return;
      omniSelected = Number(b.dataset.concept) || 0;
      paintOmniSelection();
    });
    on(omniEls.trainBtn, 'click', trainOmni);
    on(omniEls.resetBtn, 'click', function () { if (omniBusy) return; resetOmni(); SY.ui.toast('Omni-Lite 已重置为随机初始化', 'success'); });
    on(omniEls.playBtn, 'click', playOmniAudio);

    /* ================= SFT + LoRA 人格适配器（懒加载基座 + 4 个适配器） ================= */
    var loraBaseModel = null, loraModels = {}, loraSelected = (loraRep && loraRep.personas) ? Object.keys(loraRep.personas)[0] : 'tsundere', loraLoading = null, loraBusy = false;
    var loraStatus = q('#lora-status'), loraOut = q('#lora-out'), loraBaseOut = q('#lora-base-out'), loraPrompt = q('#lora-prompt');
    function decodeInt8Tensor(b64, len, scale) {
      var raw = atob(b64 || '');
      var arr = new Float64Array(len);
      for (var i = 0; i < len; i++) {
        var b = raw.charCodeAt(i); if (b > 127) b -= 256;
        arr[i] = b * scale;
      }
      return arr;
    }
    function buildLoraModels(data) {
      if (loraBaseModel) return;
      var baseParams = {};
      // base64 整段解码一次再按张量切片
      var rawAll = atob(data.base.data);
      var off = 0;
      for (var bi = 0; bi < data.base.names.length; bi++) {
        var nm = data.base.names[bi], len = data.base.lengths[bi], sc = data.base.scales[bi];
        var arr = new Float64Array(len);
        for (var j = 0; j < len; j++) { var v = rawAll.charCodeAt(off + j); if (v > 127) v -= 256; arr[j] = v * sc; }
        off += len; baseParams[nm] = arr;
      }
      loraBaseModel = LM.createModel({ key: 'full' }, { seed: 20261219 });
      loraBaseModel.setParams(baseParams);
      var pkeys = Object.keys(data.personas);
      for (var pi = 0; pi < pkeys.length; pi++) {
        var pk = pkeys[pi], p = data.personas[pk];
        var m = LM.createModel({ key: 'full' }, { seed: 20261219, lora: { rank: p.rank, alpha: p.alpha, targets: p.targets } });
        m.setParams(baseParams);
        var rawP = atob(p.data), o2 = 0, lp = {};
        for (var k = 0; k < p.names.length; k++) {
          var ln = p.lengths[k], scale = p.scales[k], a = new Float64Array(ln);
          for (var z = 0; z < ln; z++) { var vv = rawP.charCodeAt(o2 + z); if (vv > 127) vv -= 256; a[z] = vv * scale; }
          o2 += ln; lp[p.names[k]] = a;
        }
        m.setLoraParams(lp);
        loraModels[pk] = m;
      }
    }
    function ensureLoraData() {
      if (window.SY && SY.loraData) { buildLoraModels(SY.loraData); return Promise.resolve(SY.loraData); }
      if (loraLoading) return loraLoading;
      loraLoading = new Promise(function (resolve, reject) {
        var sc = document.createElement('script');
        try { sc.src = new URL('js/lora-data.js', location.href).href; } catch (e) { sc.src = 'js/lora-data.js'; }
        sc.onload = function () {
          try {
            if (!(window.SY && SY.loraData)) throw new Error('适配器数据缺失');
            buildLoraModels(SY.loraData); resolve(SY.loraData);
          } catch (e) { loraLoading = null; reject(e); }
        };
        sc.onerror = function () { loraLoading = null; reject(new Error('加载 js/lora-data.js 失败')); };
        document.head.appendChild(sc);
      });
      return loraLoading;
    }
    function loraGen(model, prompt) {
      var pids = tokenizer.encode(prompt);
      var ids = model.generate(pids, { temperature: 0.5, topK: 5, maxNew: 16, blockBos: 4, seed: 20261219 + prompt.length });
      return prompt + tokenizer.decode(ids, { skipSpecial: true }).replace(/\n/g, ' ');
    }
    function paintLoraPersona() {
      qa('#lora-personas [data-lora-persona]').forEach(function (b) {
        var on = b.dataset.loraPersona === loraSelected;
        b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function generateLora() {
      if (loraBusy) return; loraBusy = true;
      var prompt = String((loraPrompt && loraPrompt.value) || '').trim();
      if (!prompt) { loraBusy = false; SY.ui.toast('先写一句提示词吧', 'warn'); return; }
      if (loraStatus) loraStatus.textContent = '正在加载星玥基座权重与「' + (loraRep.personas[loraSelected] ? loraRep.personas[loraSelected].name : loraSelected) + '」LoRA 适配器并推理…';
      ensureLoraData().then(function () {
        var baseTxt = '', loraTxt = '';
        try { baseTxt = loraGen(loraBaseModel, prompt); } catch (e) { baseTxt = '（基座生成失败：' + e.message + '）'; }
        try { loraTxt = loraGen(loraModels[loraSelected], prompt); } catch (e2) { loraTxt = '（LoRA 生成失败：' + e2.message + '）'; }
        if (loraBaseOut) { loraBaseOut.textContent = baseTxt; loraBaseOut.dataset.done = '1'; }
        if (loraOut) { loraOut.textContent = loraTxt; loraOut.dataset.done = '1'; }
        var rp = loraRep.personas[loraSelected] || {};
        if (loraStatus) loraStatus.textContent = '完成：' + (rp.name || loraSelected) + ' LoRA 留出损失 ' + fmt(rp.baseEvalLoss, 3) + ' → ' + fmt(rp.loraEvalLoss, 3) + '（Δ ' + fmt(rp.evalDelta, 3) + '）；对照同一提示词下冻结基座与 LoRA 续写。';
        loraBusy = false;
      }, function (err) {
        loraBusy = false;
        if (loraStatus) loraStatus.textContent = '加载失败：' + (err && err.message || '未知错误') + '。请确认 js/lora-data.js 随应用一起发布。';
        SY.ui.toast('LoRA 数据加载失败', 'warn', 2400);
      });
    }
    on(q('#lora-personas'), 'click', function (e) {
      var b = e.target.closest('[data-lora-persona]'); if (!b) return;
      loraSelected = b.dataset.loraPersona || 'tsundere'; paintLoraPersona();
      if (loraOut) { loraOut.textContent = '（已切换为「' + ((loraRep.personas[loraSelected] && loraRep.personas[loraSelected].name) || loraSelected) + '」，点击生成）'; loraOut.dataset.done = '0'; }
      if (loraBaseOut) { loraBaseOut.textContent = '（点击生成查看基座输出）'; loraBaseOut.dataset.done = '0'; }
      if (loraStatus) loraStatus.textContent = '已选择人格：' + ((loraRep.personas[loraSelected] && loraRep.personas[loraSelected].name) || loraSelected) + '；点击「用 LoRA 生成并对比」。';
    });
    on(q('#lora-gen'), 'click', generateLora);
    on(q('#lora-prompt'), 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); generateLora(); } });
    on(q('.lab-lora-quick'), 'click', function (e) {
      var b = e.target.closest('[data-lora-prompt]'); if (!b) return;
      if (loraPrompt) loraPrompt.value = b.dataset.loraPrompt;
      generateLora();
    });

    on(corpusModeSel, 'change', function () {
      applyCorpusMode();
      initTiny();
      var m = corpusMeta(corpusModeSel.value);
      if (elStatus) elStatus.textContent = '已切换到 ' + (corpusModeSel.value === 'ext' ? '扩展语料（' + m.lines.toLocaleString('en-US') + ' 行 / ' + m.tokens.toLocaleString('en-US') + ' 词元）' : '标准语料（330 行 / 2,302 词元）') + '并重置模型；点击「开始训练」用该语料真实更新权重。';
    });

    /* ================= 88,888 核心字海（懒加载） ================= */
    var xyVocabLoading = null, xyTokenizer = null;
    function ensureXingyanVocab() {
      function loadOne(src, globalName, label) {
        return new Promise(function (resolve, reject) {
          if (window[globalName]) { resolve(window[globalName]); return; }
          var sc = document.createElement('script');
          sc.src = src;
          sc.onload = function () { window[globalName] ? resolve(window[globalName]) : reject(new Error('词表文件未定义 ' + globalName)); };
          sc.onerror = function () { reject(new Error('加载 ' + src + ' 失败')); };
          document.head.appendChild(sc);
        });
      }
      if (window.SY_XINGYAN_VOCAB && window.SY_XINGYAN_VOCAB.tokens && window.SY_XINGYAN_HANZI_EXT && window.SY_XINGYAN_UNICODE_EXT) return Promise.resolve(window.SY_XINGYAN_VOCAB);
      if (xyVocabLoading) return xyVocabLoading;
      xyVocabLoading = Promise.all([
        loadOne('js/xingyan-vocab.js', 'SY_XINGYAN_VOCAB', '核心词表'),
        loadOne('js/xingyan-hanzi-extension.js', 'SY_XINGYAN_HANZI_EXT', '全汉字扩展'),
        loadOne('js/xingyan-unicode-extension.js', 'SY_XINGYAN_UNICODE_EXT', '全字符扩展')
      ]).then(function () { return window.SY_XINGYAN_VOCAB; }, function (err) { xyVocabLoading = null; throw err; });
      return xyVocabLoading;
    }
    function renderXingyanTokens() {
      var input = q('#xy-vocab-input'), out = q('#xy-vocab-out'), st = q('#xy-vocab-status');
      if (!input || !out || !xyTokenizer) return;
      var text = String(input.value || '');
      var ids = xyTokenizer.encode(text);
      if (!ids.length) { out.innerHTML = '<span class="lab-tok-empty">输入一些文字（全字符词表已覆盖所有可打印字符，不再出现 &lt;unk&gt;）</span>'; return; }
      out.innerHTML = ids.map(function (id) {
        var t = xyTokenizer.tokenText(id);
        var cls = id === 0 || id === 1 ? 'sp' : (id === 2 ? 'unk' : '');
        return '<span class="lab-tok ' + cls + '"><b>' + esc(t) + '</b><i>#' + id + '</i></span>';
      }).join('') + '<span class="lab-tok-count">共 ' + ids.length + ' 个词元 · 词表大小 ' + xyTokenizer.size.toLocaleString('en-US') + '</span>';
      if (st) st.textContent = '已用全字符词表在本机完成最长匹配分词：88,888 核心 + 13,695 全汉字扩展 + 57,062 全字符扩展 = 159,645 词元；覆盖 Unicode 17 全部 101,996 个 Unified_Ideograph 汉字与 159,612 个可打印字符（含标点、拉丁、假名、谚文、符号、emoji），任意常字符都有词元编号。与 2,861,824 参数缩比实例同源；主字典 888888888 兆亿余字为名义口径、本机未收集；不实例化 888,888,888 兆亿参数本体。';
    }
    function runXingyanVocab() {
      var out = q('#xy-vocab-out'), btn = q('#xy-vocab-run');
      if (btn) { btn.disabled = true; btn.textContent = '加载全汉字词表…'; }
      if (out) out.innerHTML = '<span class="lab-tok-empty">正在加载核心词表、全汉字扩展与全字符扩展（约 1.0 MB）…</span>';
      ensureXingyanVocab().then(function (V) {
        var ext = window.SY_XINGYAN_HANZI_EXT || null;
        var uext = window.SY_XINGYAN_UNICODE_EXT || null;
        xyTokenizer = LM.createTokenizer((V.tokens || []).concat((ext && ext.tokens) || [], (uext && uext.tokens) || []));
        if (btn) { btn.disabled = false; btn.textContent = '159,645 全字符分词'; }
        renderXingyanTokens();
      }, function (err) {
        if (btn) { btn.disabled = false; btn.textContent = '重试加载全汉字字海'; }
        if (out) out.innerHTML = '<span class="lab-tok-empty">加载失败：' + esc(err && err.message || '未知错误') + '</span>';
      });
    }
    on(q('#xy-vocab-run'), 'click', runXingyanVocab);
    on(q('#xy-vocab-input'), 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); xyTokenizer ? renderXingyanTokens() : runXingyanVocab(); } });
    on(q('#xy-vocab-input'), 'input', function () { if (xyTokenizer) renderXingyanTokens(); });

    /* ================= 尺寸变化重绘 ================= */
    var resizeTimer = null;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { drawChart(); drawLrChart(); }, 150);
      timers.push(resizeTimer);
    }
    window.addEventListener('resize', onResize);
    cleanups.push(function () { window.removeEventListener('resize', onResize); });

    /* ================= 启动 ================= */
    updateLrUi();
    initTiny();
    drawLrChart();
    resetOmni();
    // 初始评估已由 resetOmni 完成；把 Omni 的离线记录保持一致

    return function cleanupLab() {
      training = false;
      if (trainTimer) clearTimeout(trainTimer);
      if (tokGenTimer) clearInterval(tokGenTimer);
      timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
      cleanups.forEach(function (fn) { try { fn(); } catch (e) { } });
      try { if (audioCtx && audioCtx.close) audioCtx.close(); } catch (e) { }
    };
  }

  SY.router.register('lab', render, { title: 'Xingyan V1.2 Pro · 星玥训练场', nav: 'lab' });
})();
