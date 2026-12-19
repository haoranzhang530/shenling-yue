/* =========================================================
   Xingyan V1.2 Pro · Shen Ling Yue 多模态系列
   名义架构规格（Nominal specification）
   - 这是按委托口径登记的“发布规格”，不是可本地实例化的权重文件。
   - 参数、层数、d_model、头数、上下文、词表均按委托值公开记录；
     本地可运行的是 training/xingyan-specimen.js 的 88888 词表缩比实例。
   ========================================================= */
(function (root) {
  'use strict';
  var SPEC = {
    id: 'xingyan-v1.2-pro',
    name: 'Xingyan V1.2 Pro',
    series: 'Shen Ling Yue 多模态系列',
    seriesBrand: '《Shen Ling Yue多模态系列》',
    version: 'V1.2',
    tier: 'Pro',
    parameterLabel: '888888888兆亿',
    parametersDisplay: '约 888,888,888 兆亿参数',
    mainLexiconDisplay: '888888888兆亿余字',
    mainLexiconLabel: '内部主字典收集总计：888888888兆亿余字',
    mainLexiconNominal: '88888888800000000000000000000',
    nearMainLexiconDisplay: '约 888,888,888 兆亿余字',
    coreVocabSize: 88888,
    parametersNominal: '88888888800000000000000000000',
    layers: 8888888,
    dModel: 888888888,
    heads: 888888888,
    headDim: 1,
    context: 888888888,
    vocabSize: 88888,
    speed: '极慢',
    speedReason: '思考时间太长：模型把更多时间用于深度思考与推理；按设计取向，思考越长，品质与结果越好。',
    speedDetail: '极慢不是卡顿，而是长时深度思考的规格口径；它是名义模型的速度描述，本机在线推理仍由 server.py 配置的上游模型承担。',
    targetModalities: ['文本', '图像', '音频', '视频'],
    status: '名义规格 / 未实例化',
    runtimeNote: '在线对话推理由 server.py 配置的真实大模型承担；Xingyan V1.2 Pro 是本平台登记的新一代模型主代号。',
    formulaParams: '84279826794561332232269952',
    formulaNote: '按标准 Transformer 约 2Vd + 12Ld² 估算，低于发布口径标称参数；用于架构自洽性参考。',
    weightBytesFp16: '177777777600000000000000000000',
    kvCacheFullContextBytes: '28093275598134436373772288',
    resourceNote: '按标称参数 FP16 权重下界；KV Cache 按单序列满上下文 2×L×d×context×2 字节下界；均未含激活、优化器、并行通信与副本。',
    scaledSpecimen: {
      name: 'Xingyan V1.2 Pro · 88888 词表缩比实例',
      V: 88888, T: 8, D: 32, H: 4, F: 64, L: 2,
      note: '真实可运行的 88,888 词表 TinyLM 缩比实例，用来验证 88,888 核心词表、嵌入与训练链路；不是 888,888,888 兆亿参数本体，也不是 888888888 兆亿余字主字典本体。'
    },
    createdAt: '2026-12-19',
  };

  root.SY_XINGYAN_SPEC = SPEC;
  if (typeof module !== 'undefined' && module.exports) module.exports = SPEC;
})(typeof window !== 'undefined' ? window : globalThis);
