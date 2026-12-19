/* =========================================================
   Shenling Yue · Omni-Lite 多模态小模型（原创教学实现）
   - 设计参考「编解码零件 → 共享主干 → 两个出口 → 混合训练」的思路：
     冻结的图像 / 声音 / 文字特征编码器（固定特征函数，不训练）
     + 可训练的薄接口（适配器）+ 共享主干 + 文本分类头 / 图像生成头
   - 七种题混练（真实前向、反向传播与 Adam 更新，全部在本机计算）：
     ① 看图识物 ② 听声识物 ③ 看图说色 ④ 听声说色
     ⑤ 图文/图声融合识物 ⑥ 看文画图 ⑦ 听声画图
   ※ 教学级小型多模态模型：不是 MiniMind-O 0.1B，也不含预训练
     ViT / Mimi codec；用固定特征提取器代替冻结编码器来展示原理。
   ========================================================= */
(function (root) {
  'use strict';
  var SY = root.SY = root.SY || {};

  /* ---------------- 7 个原创像素概念（8×8） ---------------- */
  var PALETTE = {
    '.': null,
    R: [255, 92, 104], r: [176, 48, 72], W: [246, 248, 255],
    B: [92, 158, 255], b: [32, 58, 132], Y: [255, 226, 130],
    G: [255, 206, 84], g: [196, 138, 38], E: [92, 224, 148], e: [30, 122, 88],
    P: [196, 146, 255], p: [112, 66, 178], O: [255, 158, 82], o: [190, 92, 44],
    C: [210, 232, 255], c: [132, 170, 214]
  };
  var ART = [
    { key: 'cat', name: '红小猫', color: '红', colorIds: [0, 0, 1], icon: '🐱', audio: { f: 520, type: 'meow' },
      rows: ['........', '.R....R.', '.RR..RR.', '.RRRRRR.', '.RWRRWR.', '.RRRRRR.', '..R..R..', '........'] },
    { key: 'moon', name: '蓝月亮', color: '蓝', colorIds: [0, 0, 2], icon: '🌙', audio: { f: 294, type: 'swell' },
      rows: ['...BB...', '..BBBB..', '.BBBB...', '.BBB....', '.BBB....', '.BBBB...', '..BBBB..', '...BB...'] },
    { key: 'star', name: '金星', color: '金', colorIds: [0, 0, 3], icon: '⭐', audio: { f: 784, type: 'bell' },
      rows: ['...GG...', '...GG...', '.GGGGGG.', '..GGGG..', '...GG...', '..GGGG..', '.GG..GG.', '........'] },
    { key: 'sprout', name: '绿芽', color: '绿', colorIds: [0, 0, 4], icon: '🌱', audio: { f: 440, type: 'chirp' },
      rows: ['........', '..EEE...', '.EEEEE..', '..EEE...', '...E....', '...E....', '..EEE...', '.eeeee..'] },
    { key: 'flower', name: '紫花', color: '紫', colorIds: [0, 0, 5], icon: '🌸', audio: { f: 659, type: 'pulse' },
      rows: ['...PP...', '.PPYYPP.', '..PYYP..', '.PPYYPP.', '...PP...', '...E....', '..EEE...', '.eeeee..'] },
    { key: 'cloud', name: '白云', color: '白', colorIds: [0, 0, 6], icon: '☁️', audio: { f: 196, type: 'hush' },
      rows: ['........', '..WWW...', '.WWWWWW.', 'WWWWWWWW', 'WWWWWWWW', '.CCCCCC.', '..CCCC..', '........'] },
    { key: 'sea', name: '橙海', color: '橙', colorIds: [0, 0, 7], icon: '🌊', audio: { f: 130, type: 'wave' },
      rows: ['........', '........', 'O..O..O.', 'OO.OO.OO', '.OOOOOO.', '..OOOO..', 'bbbbbbbb', 'bbbbbbbb'] }
  ];
  var BG = [11, 18, 44];
  var LABELS = ART.map(function (a) { return a.name; });
  var COLORS = ['红色', '蓝色', '金色', '绿色', '紫色', '白色', '橙色'];
  var TASKS = ['看图识物', '听声识物', '看图说色', '听声说色', '图声融合', '看文画图', '听声画图'];

  function conceptPixels(i) {
    var rows = ART[i].rows, px = new Float32Array(8 * 8 * 3);
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 8; x++) {
        var ch = rows[y][x];
        var c = PALETTE[ch];
        if (!c) c = BG;
        var o = (y * 8 + x) * 3;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
      }
    }
    return px;
  }
  var PIXELS = ART.map(function (_, i) { return conceptPixels(i); });

  // 冻结「视觉编码器」：把 8×8 RGB 图像变成 16 维特征（全局 RGB 3 + 四象限 RGB 12 + 中心亮度 1）
  function encodeImage(px) {
    var f = new Float32Array(16);
    var sums = [0, 0, 0], qs = [0, 0, 0, 0], qi = 0, x, y, c;
    for (y = 0; y < 8; y++) {
      for (x = 0; x < 8; x++) {
        var o = (y * 8 + x) * 3;
        for (c = 0; c < 3; c++) sums[c] += px[o + c];
        var q = (y < 4 ? 0 : 2) + (x < 4 ? 0 : 1);
        qs[q] += px[o] + px[o + 1] + px[o + 2];
      }
    }
    for (c = 0; c < 3; c++) f[c] = sums[c] / 64 / 255;
    // 四象限平均亮度与中心区域颜色
    for (y = 0; y < 8; y++) {
      for (x = 0; x < 8; x++) {
        var o2 = (y * 8 + x) * 3;
        var q2 = (y < 4 ? 0 : 2) + (x < 4 ? 0 : 1);
        // 把象限信息摊到 4×3 特征里
        var off = 3 + q2 * 3;
        for (c = 0; c < 3; c++) f[off + c] += px[o2 + c] / 16 / 255;
      }
    }
    var center = 0, cnt = 0;
    for (y = 2; y < 6; y++) for (x = 2; x < 6; x++) { var o3 = (y * 8 + x) * 3; center += (px[o3] + px[o3 + 1] + px[o3 + 2]) / 3; cnt++; }
    f[15] = center / cnt / 255;
    return f;
  }
  // 冻结「声音编码器」：16 维包络 / 频谱特征（由各概念的声音包络函数生成）
  function conceptAudio(i) {
    var type = ART[i].audio.type, f = new Float32Array(16);
    for (var k = 0; k < 16; k++) {
      var t = k / 15;
      var v = 0.2;
      if (type === 'meow') v = 0.25 + 0.75 * Math.exp(-Math.pow((t - 0.22) / 0.12, 2)) + 0.6 * Math.exp(-Math.pow((t - 0.62) / 0.16, 2));
      else if (type === 'swell') v = 0.2 + 0.7 * Math.sin(Math.PI * t);
      else if (type === 'bell') v = 0.95 * Math.exp(-3.2 * t) + 0.08;
      else if (type === 'chirp') v = 0.15 + 0.8 * t;
      else if (type === 'pulse') v = 0.25 + 0.65 * Math.abs(Math.sin(t * Math.PI * 3));
      else if (type === 'hush') v = 0.3 + 0.25 * Math.sin(t * Math.PI * 5) + 0.15 * Math.sin(t * Math.PI * 11);
      else if (type === 'wave') v = 0.2 + 0.7 * Math.abs(Math.sin(t * Math.PI * 4));
      f[k] = Math.max(0, Math.min(1, v));
    }
    return f;
  }
  var AUDIO = ART.map(function (_, i) { return conceptAudio(i); });
  function oneHot(i, n) { var a = new Float32Array(n); a[i] = 1; return a; }

  /* ---------------- 可训练网络 ---------------- */
  var RNG = function (seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  function gauss(rng) { var u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  var D_IN = 16, D_AD = 24, D_H = 32, N_CLS = 14, D_IMG = 192;

  function createOmni(opts) {
    opts = opts || {};
    var rng = RNG(opts.seed != null ? opts.seed : 20261220);
    var P = {}, G = {};
    function reg(name, len, scale) {
      var a = new Float64Array(len), g = new Float64Array(len);
      for (var i = 0; i < len; i++) a[i] = len > 64 ? gauss(rng) * scale : 0;
      P[name] = a; G[name] = g;
    }
    var sc = 0.25;
    reg('Wi', D_AD * D_IN, sc); reg('bi', D_AD, 0);
    reg('Wa', D_AD * D_IN, sc); reg('ba', D_AD, 0);
    reg('Wl', D_AD * 7, sc); reg('bl', D_AD, 0);
    reg('Wt1', D_H * D_AD, sc); reg('bt1', D_H, 0);
    reg('Wt2', D_AD * D_H, sc); reg('bt2', D_AD, 0);
    reg('Wh', N_CLS * D_AD, sc); reg('bh', N_CLS, 0);
    reg('Wo', D_IMG * D_AD, sc); reg('bo', D_IMG, 0);
    var names = Object.keys(P), total = 0;
    names.forEach(function (n) { total += P[n].length; });
    var opt = { t: 0, m: {}, v: {} };
    names.forEach(function (n) { opt.m[n] = new Float64Array(P[n].length); opt.v[n] = new Float64Array(P[n].length); });

    function zeroGrads() { names.forEach(function (n) { var g = G[n]; for (var i = 0; i < g.length; i++) g[i] = 0; }); }

    // 通用全连接：Y[n,out] = tanh 或 sigmoid 或 linear；这里拆成小工具
    function linFwd(X, N, Din, W, b, Dout, act) {
      var Y = new Float64Array(N * Dout);
      for (var n = 0; n < N; n++) {
        for (var o = 0; o < Dout; o++) {
          var s = b[o], wo = o * Din, xo = n * Din;
          for (var i = 0; i < Din; i++) s += X[xo + i] * W[wo + i];
          if (act === 'tanh') s = Math.tanh(s);
          else if (act === 'sigmoid') s = 1 / (1 + Math.exp(-s));
          Y[n * Dout + o] = s;
        }
      }
      return Y;
    }
    function linBwd(dY, X, N, Din, W, dX, dW, db, Dout, act, Y) {
      for (var n = 0; n < N; n++) {
        for (var o = 0; o < Dout; o++) {
          var g = dY[n * Dout + o];
          if (act === 'sigmoid' && Y) g = g * Y[n * Dout + o] * (1 - Y[n * Dout + o]);
          else if (act === 'tanh' && Y) g = g * (1 - Y[n * Dout + o] * Y[n * Dout + o]);
          if (g === 0) continue;
          var wo = o * Din, xo = n * Din;
          db[o] += g;
          for (var i = 0; i < Din; i++) {
            dW[wo + i] += g * X[xo + i];
            if (dX) dX[xo + i] += g * W[wo + i];
          }
        }
      }
    }

    // 单次前向：返回中间缓存，供反向使用
    function forward(kind, X, N) {
      // kind: 'img' | 'audio' | 'label' | 'fusion'
      var pi, pa;
      if (kind === 'img') pi = linFwd(X, N, D_IN, P.Wi, P.bi, D_AD, 'tanh');
      else if (kind === 'audio') pa = linFwd(X, N, D_IN, P.Wa, P.ba, D_AD, 'tanh');
      else if (kind === 'label') pi = linFwd(X, N, 7, P.Wl, P.bl, D_AD, 'tanh');
      else if (kind === 'fusion') {
        // X 前 16 维是图，后 16 维是声
        var xi = new Float32Array(N * D_IN), xa = new Float32Array(N * D_IN);
        for (var n = 0; n < N; n++) {
          for (var j = 0; j < D_IN; j++) { xi[n * D_IN + j] = X[n * 32 + j]; xa[n * D_IN + j] = X[n * 32 + 16 + j]; }
        }
        pi = linFwd(xi, N, D_IN, P.Wi, P.bi, D_AD, 'tanh');
        pa = linFwd(xa, N, D_IN, P.Wa, P.ba, D_AD, 'tanh');
      }
      var proj = new Float64Array(N * D_AD);
      for (var i = 0; i < N * D_AD; i++) proj[i] = (pi && pa) ? 0.5 * (pi[i] + pa[i]) : (pa ? pa[i] : pi[i]);
      var h1 = linFwd(proj, N, D_AD, P.Wt1, P.bt1, D_H, 'tanh');
      var h2 = linFwd(h1, N, D_H, P.Wt2, P.bt2, D_AD, 'tanh');
      return { kind: kind, X: X, N: N, pi: pi, pa: pa, proj: proj, h1: h1, h2: h2 };
    }

    function backpropTrunk(c, dH2) {
      var N = c.N;
      var dH1 = new Float64Array(N * D_H);
      linBwd(dH2, c.h1, N, D_H, P.Wt2, dH1, G.Wt2, G.bt2, D_AD, 'tanh', c.h2);
      var dProj = new Float64Array(N * D_AD);
      linBwd(dH1, c.proj, N, D_AD, P.Wt1, dProj, G.Wt1, G.bt1, D_H, 'tanh', c.h1);
      var dPi = new Float64Array(N * D_AD), dPa = new Float64Array(N * D_AD);
      if (c.kind === 'fusion') {
        for (var i = 0; i < N * D_AD; i++) { dPi[i] = 0.5 * dProj[i]; dPa[i] = 0.5 * dProj[i]; }
      } else if (c.kind === 'audio') dPa.set(dProj);
      else dPi.set(dProj);
      if (c.kind === 'img') {
        linBwd(dPi, c.X, N, D_IN, P.Wi, null, G.Wi, G.bi, D_AD, 'tanh', c.pi);
      } else if (c.kind === 'audio') {
        linBwd(dPa, c.X, N, D_IN, P.Wa, null, G.Wa, G.ba, D_AD, 'tanh', c.pa);
      } else if (c.kind === 'label') {
        linBwd(dPi, c.X, N, 7, P.Wl, null, G.Wl, G.bl, D_AD, 'tanh', c.pi);
      } else if (c.kind === 'fusion') {
        var xi = new Float32Array(N * D_IN), xa = new Float32Array(N * D_IN);
        for (var n = 0; n < N; n++) {
          for (var j = 0; j < D_IN; j++) { xi[n * D_IN + j] = c.X[n * 32 + j]; xa[n * D_IN + j] = c.X[n * 32 + 16 + j]; }
        }
        linBwd(dPi, xi, N, D_IN, P.Wi, null, G.Wi, G.bi, D_AD, 'tanh', c.pi);
        linBwd(dPa, xa, N, D_IN, P.Wa, null, G.Wa, G.ba, D_AD, 'tanh', c.pa);
      }
    }

    // 分类任务：物体头使用 logits 0..6，颜色头使用 logits 7..13（偏移 offset）
    function classTask(kind, X, N, targets, offset) {
      offset = offset || 0;
      var c = forward(kind, X, N);
      var logits = linFwd(c.h2, N, D_AD, P.Wh, P.bh, N_CLS, 'linear');
      var dLogits = new Float64Array(N * N_CLS), loss = 0, correct = 0;
      for (var n = 0; n < N; n++) {
        var lo = n * N_CLS + offset, mx = -Infinity, v;
        for (v = 0; v < 7; v++) if (logits[lo + v] > mx) mx = logits[lo + v];
        var sum = 0, sm = new Float64Array(7);
        for (v = 0; v < 7; v++) { sm[v] = Math.exp(logits[lo + v] - mx); sum += sm[v]; }
        for (v = 0; v < 7; v++) sm[v] /= sum;
        var tgt = targets[n] - offset;
        loss += -Math.log(Math.max(sm[tgt], 1e-12));
        var best = 0; for (v = 1; v < 7; v++) if (sm[v] > sm[best]) best = v;
        if (best === tgt) correct++;
        for (v = 0; v < 7; v++) dLogits[lo + v] = (sm[v] - (v === tgt ? 1 : 0)) / N;
      }
      var dH2 = new Float64Array(N * D_AD);
      linBwd(dLogits, c.h2, N, D_AD, P.Wh, dH2, G.Wh, G.bh, N_CLS, 'linear', null);
      backpropTrunk(c, dH2);
      return { loss: loss / N, acc: correct / N, probs: logits };
    }

    function imageTask(kind, X, N, targets) {
      var c = forward(kind, X, N);
      var out = linFwd(c.h2, N, D_AD, P.Wo, P.bo, D_IMG, 'sigmoid');
      var dOut = new Float64Array(N * D_IMG), loss = 0;
      for (var n = 0; n < N; n++) {
        for (var i = 0; i < D_IMG; i++) {
          var idx = n * D_IMG + i;
          var diff = out[idx] - targets[idx];
          loss += diff * diff;
          dOut[idx] = 2 * diff / (N * D_IMG);
        }
      }
      var dH2 = new Float64Array(N * D_AD);
      linBwd(dOut, c.h2, N, D_AD, P.Wo, dH2, G.Wo, G.bo, D_IMG, 'sigmoid', out);
      backpropTrunk(c, dH2);
      return { loss: loss / (N * D_IMG), out: out };
    }

    function adamStep(lr) {
      opt.t++;
      var t = opt.t, b1 = 0.9, b2 = 0.999, eps = 1e-8;
      var bc1 = 1 - Math.pow(b1, t), bc2 = 1 - Math.pow(b2, t);
      // 全局梯度范数裁剪，保证混合任务训练稳定
      var gn = 0, k, i;
      for (k = 0; k < names.length; k++) { var gg = G[names[k]]; for (i = 0; i < gg.length; i++) gn += gg[i] * gg[i]; }
      gn = Math.sqrt(gn);
      var clip = gn > 2 ? 2 / gn : 1;
      for (k = 0; k < names.length; k++) {
        var name = names[k], arr = P[name], g = G[name], m = opt.m[name], v = opt.v[name];
        for (i = 0; i < arr.length; i++) {
          var gi = g[i] * clip;
          m[i] = b1 * m[i] + (1 - b1) * gi;
          v[i] = b2 * v[i] + (1 - b2) * gi * gi;
          arr[i] -= lr * (m[i] / bc1) / (Math.sqrt(v[i] / bc2) + eps);
        }
      }
      return gn;
    }

    // 一步混合训练：按 task 执行（0..6）
    function trainOne(task, lr) {
      zeroGrads();
      var N = 7, X, targets, r;
      if (task === 0) { // 看图识物
        X = new Float32Array(N * D_IN);
        for (var i = 0; i < N; i++) X.set(encodeImage(PIXELS[i]), i * D_IN);
        targets = [0, 1, 2, 3, 4, 5, 6]; r = classTask('img', X, N, targets, 0);
      } else if (task === 1) { // 听声识物
        X = new Float32Array(N * D_IN);
        for (var i2 = 0; i2 < N; i2++) X.set(AUDIO[i2], i2 * D_IN);
        targets = [0, 1, 2, 3, 4, 5, 6]; r = classTask('audio', X, N, targets, 0);
      } else if (task === 2) { // 看图说色（7..13 为颜色类）
        X = new Float32Array(N * D_IN);
        for (var i3 = 0; i3 < N; i3++) X.set(encodeImage(PIXELS[i3]), i3 * D_IN);
        targets = [7, 8, 9, 10, 11, 12, 13]; r = classTask('img', X, N, targets, 7);
      } else if (task === 3) { // 听声说色
        X = new Float32Array(N * D_IN);
        for (var i4 = 0; i4 < N; i4++) X.set(AUDIO[i4], i4 * D_IN);
        targets = [7, 8, 9, 10, 11, 12, 13]; r = classTask('audio', X, N, targets, 7);
      } else if (task === 4) { // 图声融合识物
        X = new Float32Array(N * 32);
        var feats = IMG_FEATS;
        for (var i5 = 0; i5 < N; i5++) { X.set(feats[i5], i5 * 32); X.set(AUDIO[i5], i5 * 32 + 16); }
        targets = [0, 1, 2, 3, 4, 5, 6]; r = classTask('fusion', X, N, targets, 0);
      } else if (task === 5) { // 看文画图
        X = new Float32Array(N * 7);
        for (var i6 = 0; i6 < N; i6++) X.set(oneHot(i6, 7), i6 * 7);
        var tgt = new Float32Array(N * D_IMG);
        for (var i7 = 0; i7 < N; i7++) for (var j = 0; j < D_IMG; j++) tgt[i7 * D_IMG + j] = PIXELS_T[i7][j];
        r = imageTask('label', X, N, tgt);
      } else { // 听声画图
        X = new Float32Array(N * D_IN);
        for (var i8 = 0; i8 < N; i8++) X.set(AUDIO[i8], i8 * D_IN);
        var tgt2 = new Float32Array(N * D_IMG);
        for (var i9 = 0; i9 < N; i9++) for (var j2 = 0; j2 < D_IMG; j2++) tgt2[i9 * D_IMG + j2] = PIXELS_T[i9][j2];
        r = imageTask('audio', X, N, tgt2);
      }
      if (lr > 0) adamStep(lr);
      return r;
    }

    var IMG_FEATS = PIXELS.map(encodeImage);
    var PIXELS_T = PIXELS.map(function (px) {
      var a = new Float32Array(D_IMG);
      for (var i = 0; i < D_IMG; i++) a[i] = px[i] / 255;
      return a;
    });

    // 评估七种题
    function evaluate() {
      var res = { tasks: [], loss: 0, acc: 0, imgLoss: 0 };
      var X, targets;
      // 分类 0..4
      var clsTasks = [];
      X = new Float32Array(7 * D_IN); for (var i = 0; i < 7; i++) X.set(IMG_FEATS[i], i * D_IN);
      clsTasks.push({ name: TASKS[0], kind: 'img', X: X, t: [0, 1, 2, 3, 4, 5, 6] });
      X = new Float32Array(7 * D_IN); for (var i2 = 0; i2 < 7; i2++) X.set(AUDIO[i2], i2 * D_IN);
      clsTasks.push({ name: TASKS[1], kind: 'audio', X: X, t: [0, 1, 2, 3, 4, 5, 6] });
      X = new Float32Array(7 * D_IN); for (var i3 = 0; i3 < 7; i3++) X.set(IMG_FEATS[i3], i3 * D_IN);
      clsTasks.push({ name: TASKS[2], kind: 'img', X: X, t: [7, 8, 9, 10, 11, 12, 13] });
      X = new Float32Array(7 * D_IN); for (var i4 = 0; i4 < 7; i4++) X.set(AUDIO[i4], i4 * D_IN);
      clsTasks.push({ name: TASKS[3], kind: 'audio', X: X, t: [7, 8, 9, 10, 11, 12, 13] });
      X = new Float32Array(7 * 32); for (var i5 = 0; i5 < 7; i5++) { X.set(IMG_FEATS[i5], i5 * 32); X.set(AUDIO[i5], i5 * 32 + 16); }
      clsTasks.push({ name: TASKS[4], kind: 'fusion', X: X, t: [0, 1, 2, 3, 4, 5, 6] });
      var accSum = 0, lossSum = 0, clsCount = 0;
      clsTasks.forEach(function (tk) {
        // 不更新参数，只前向评估；offset 决定使用物体头还是颜色头
        var offset = tk.t[0] >= 7 ? 7 : 0;
        var c = forward(tk.kind, tk.X, 7);
        var logits = linFwd(c.h2, 7, D_AD, P.Wh, P.bh, N_CLS, 'linear');
        var correct = 0, loss = 0;
        for (var n = 0; n < 7; n++) {
          var lo = n * N_CLS + offset, mx = -Infinity;
          for (var v = 0; v < 7; v++) if (logits[lo + v] > mx) mx = logits[lo + v];
          var sum = 0, sm = new Float64Array(7);
          for (var v2 = 0; v2 < 7; v2++) { sm[v2] = Math.exp(logits[lo + v2] - mx); sum += sm[v2]; }
          for (var v3 = 0; v3 < 7; v3++) sm[v3] /= sum;
          var tgt = tk.t[n] - offset; loss += -Math.log(Math.max(sm[tgt], 1e-12));
          var best = 0; for (var v4 = 1; v4 < 7; v4++) if (sm[v4] > sm[best]) best = v4;
          if (best === tgt) correct++;
        }
        res.tasks.push({ name: tk.name, acc: correct / 7, loss: loss / 7 });
        accSum += correct / 7; lossSum += loss / 7; clsCount++;
      });
      res.acc = accSum / clsCount; res.loss = lossSum / clsCount;
      // 生成 5/6
      var genLosses = [];
      ['label', 'audio'].forEach(function (kind, gi) {
        var gx;
        if (kind === 'label') { gx = new Float32Array(7 * 7); for (var i = 0; i < 7; i++) gx.set(oneHot(i, 7), i * 7); }
        else { gx = new Float32Array(7 * D_IN); for (var j = 0; j < 7; j++) gx.set(AUDIO[j], j * D_IN); }
        var c = forward(kind, gx, 7);
        var out = linFwd(c.h2, 7, D_AD, P.Wo, P.bo, D_IMG, 'sigmoid');
        var l = 0; for (var k = 0; k < 7 * D_IMG; k++) { var d = out[k] - PIXELS_T[Math.floor(k / D_IMG)][k % D_IMG]; l += d * d; }
        l /= 7 * D_IMG;
        genLosses.push(l);
        res.tasks.push({ name: TASKS[5 + gi], acc: 1, loss: l });
      });
      res.imgLoss = (genLosses[0] + genLosses[1]) / 2;
      return res;
    }

    // 推理：给定概念索引，返回预测
    function predictImageConcept(idx) {
      var x = new Float32Array(D_IN); x.set(IMG_FEATS[idx]);
      var c = forward('img', x, 1);
      var logits = linFwd(c.h2, 1, D_AD, P.Wh, P.bh, N_CLS, 'linear');
      return softmaxInfo(logits, 0, 0);
    }
    function predictAudioConcept(idx) {
      var x = new Float32Array(D_IN); x.set(AUDIO[idx]);
      var c = forward('audio', x, 1);
      var logits = linFwd(c.h2, 1, D_AD, P.Wh, P.bh, N_CLS, 'linear');
      return softmaxInfo(logits, 0, 0);
    }
    function softmaxInfo(logits, n) {
      var lo = n * N_CLS, v, mx, sum, probs = [];
      // 物体头与颜色头分组归一化（两个 7 分类出口）
      var objP = [], colP = [];
      mx = -Infinity; for (v = 0; v < 7; v++) if (logits[lo + v] > mx) mx = logits[lo + v];
      sum = 0; for (v = 0; v < 7; v++) { objP[v] = Math.exp(logits[lo + v] - mx); sum += objP[v]; }
      for (v = 0; v < 7; v++) objP[v] /= sum;
      mx = -Infinity; for (v = 0; v < 7; v++) if (logits[lo + 7 + v] > mx) mx = logits[lo + 7 + v];
      sum = 0; for (v = 0; v < 7; v++) { colP[v] = Math.exp(logits[lo + 7 + v] - mx); sum += colP[v]; }
      for (v = 0; v < 7; v++) colP[v] /= sum;
      for (v = 0; v < 7; v++) { probs[v] = objP[v]; probs[7 + v] = colP[v]; }
      var bestObj = 0, bestCol = 0;
      for (v = 1; v < 7; v++) if (objP[v] > objP[bestObj]) bestObj = v;
      for (v = 1; v < 7; v++) if (colP[v] > colP[bestCol]) bestCol = v;
      return { obj: bestObj, objP: objP[bestObj], color: bestCol, colorP: colP[bestCol], probs: probs };
    }
    function generateFromLabel(idx) {
      var x = new Float32Array(7); x.set(oneHot(idx, 7));
      var c = forward('label', x, 1);
      var out = linFwd(c.h2, 1, D_AD, P.Wo, P.bo, D_IMG, 'sigmoid');
      return out;
    }
    function generateFromAudio(idx) {
      var x = new Float32Array(D_IN); x.set(AUDIO[idx]);
      var c = forward('audio', x, 1);
      var out = linFwd(c.h2, 1, D_AD, P.Wo, P.bo, D_IMG, 'sigmoid');
      return out;
    }
    // 严格评估：给冻结编码器输出加高斯噪声，检验分类出口的鲁棒性（不更新参数）
    function evalNoisy(sigma, seed) {
      var rng = RNG(seed != null ? seed : 12345);
      function gauss() { var u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
      function noisy(arr) { var o = new Float32Array(arr.length); for (var i = 0; i < arr.length; i++) { var v = arr[i] + gauss() * sigma; o[i] = Math.max(0, Math.min(1, v)); } return o; }
      var img = IMG_FEATS.map(noisy), aud = AUDIO.map(noisy);
      var tasks = [];
      function accBatch(kind, X, offset) {
        var c = forward(kind, X, 7);
        var logits = linFwd(c.h2, 7, D_AD, P.Wh, P.bh, N_CLS, 'linear');
        var correct = 0;
        for (var n = 0; n < 7; n++) {
          var lo = n * N_CLS + offset, mx = -Infinity, v;
          for (v = 0; v < 7; v++) if (logits[lo + v] > mx) mx = logits[lo + v];
          var best = 0, bestV = -Infinity;
          for (v = 0; v < 7; v++) { var p = Math.exp(logits[lo + v] - mx); if (p > bestV) { bestV = p; best = v; } }
          if (best === n) correct++;
        }
        return correct / 7;
      }
      var X = new Float32Array(7 * D_IN), i;
      for (i = 0; i < 7; i++) X.set(img[i], i * D_IN);
      tasks.push({ name: '看图识物（加噪）', acc: accBatch('img', X, 0) });
      tasks.push({ name: '看图说色（加噪）', acc: accBatch('img', X, 7) });
      X = new Float32Array(7 * D_IN);
      for (i = 0; i < 7; i++) X.set(aud[i], i * D_IN);
      tasks.push({ name: '听声识物（加噪）', acc: accBatch('audio', X, 0) });
      tasks.push({ name: '听声说色（加噪）', acc: accBatch('audio', X, 7) });
      X = new Float32Array(7 * 32);
      for (i = 0; i < 7; i++) { X.set(img[i], i * 32); X.set(aud[i], i * 32 + 16); }
      tasks.push({ name: '图声融合（加噪）', acc: accBatch('fusion', X, 0) });
      var acc = tasks.reduce(function (all, t) { return all + t.acc; }, 0) / tasks.length;
      return { sigma: sigma, acc: acc, tasks: tasks };
    }

    function train(steps, lr, onStep) {
      var last = null, losses = [];
      for (var i = 0; i < steps; i++) {
        var task = (opt.t) % 7;
        var r = trainOne(task, lr);
        last = r;
        losses.push(r.loss);
        if (onStep && (i % 10 === 9 || i === steps - 1)) onStep(i + 1, r, opt.t);
      }
      return { loss: last ? last.loss : 0, step: opt.t, losses: losses };
    }

    return {
      labels: LABELS, colors: COLORS, tasks: TASKS, art: ART,
      pixels: PIXELS, imgFeats: IMG_FEATS, audioFeats: AUDIO,
      paramCount: total, trainable: total,
      train: train, evaluate: evaluate, evalNoisy: evalNoisy,
      predictImageConcept: predictImageConcept,
      predictAudioConcept: predictAudioConcept,
      generateFromLabel: generateFromLabel,
      generateFromAudio: generateFromAudio,
      stepCount: function () { return opt.t; },
      params: P
    };
  }

  SY.omniLite = {
    create: createOmni,
    ART: ART, LABELS: LABELS, COLORS: COLORS, TASKS: TASKS,
    PIXELS: PIXELS, AUDIO: AUDIO,
    encodeImage: encodeImage,
    conceptPixels: conceptPixels,
    rgbToCss: function (out, i) {
      var r = Math.max(0, Math.min(255, Math.round(out[i * 3] * 255)));
      var g = Math.max(0, Math.min(255, Math.round(out[i * 3 + 1] * 255)));
      var b = Math.max(0, Math.min(255, Math.round(out[i * 3 + 2] * 255)));
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SY.omniLite;
})(typeof window !== 'undefined' ? window : globalThis);
