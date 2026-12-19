/* =========================================================
   Shenling Yue · 星玥微光 Tiny LM（从零自研微型语言模型）
   - 纯 JavaScript、零依赖：Token Embedding + 位置编码 + 因果多头自注意力 +
     LayerNorm + FFN + 权重共享 LM Head，手写前向 / 反向传播 / Adam 更新
   - 词表大小 V = 90（87 个分词 + <pad>/<bos>/<unk>），随机初始化时
     交叉熵损失 ≈ ln(90) ≈ 4.50，对应「从零训练大模型」里的初始损失
   - 既可在浏览器 #/lab 里实时训练，也可被 training/*.js 在 Node 中调用
   ※ 这是教学级的小型 Transformer（数万～三十余万参数），不是 0.1B 级
     Omni 大模型；所有数值训练均为真实计算，不使用伪造曲线。
   ========================================================= */
(function (root) {
  'use strict';
  var SY = root.SY = root.SY || {};

  var PAD = 0, BOS = 1, UNK = 2;
  var EPS = 1e-5;

  var CONFIGS = {
    nano: {
      key: 'nano', name: '微光', V: 90, T: 24, D: 64, H: 4, F: 192, L: 2,
      desc: '2 层 · d_model 64 · 4 头 · 上下文 24 词元',
      detail: '轻量配置，浏览器里几秒就能看到损失下降'
    },
    full: {
      key: 'full', name: '星玥', V: 90, T: 32, D: 128, H: 4, F: 384, L: 2,
      desc: '2 层 · d_model 128 · 4 头 · 上下文 32 词元',
      detail: '约 35 万参数，对应参考片中的笔记本小模型量级'
    },
    xl: {
      key: 'xl', name: '星曜', V: 90, T: 48, D: 192, H: 6, F: 512, L: 4,
      desc: '4 层 · d_model 192 · 6 头 · 上下文 48 词元',
      detail: '约 141 万参数，CPU 训练较慢，用于演示参数规模扩展'
    }
  };

  /* ---------------- 随机数 ---------------- */
  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rng) {
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------------- 词表与分词（最长匹配） ---------------- */
  function createTokenizer(vocab) {
    var toks = (vocab || []).slice();
    var idOf = {};
    for (var i = 0; i < toks.length; i++) idOf[toks[i]] = i + 3;
    var sorted = toks.map(function (t, i) { return { t: t, id: i + 3 }; })
      .sort(function (a, b) { return b.t.length - a.t.length; });
    function encode(text) {
      var s = String(text == null ? '' : text);
      var out = [];
      var i = 0;
      while (i < s.length) {
        if (s[i] === '\n') { out.push(BOS); i++; continue; }
        if (s[i] === ' ' || s[i] === '\t' || s[i] === '\r') { i++; continue; }
        var hit = null;
        for (var k = 0; k < sorted.length; k++) {
          if (s.substr(i, sorted[k].t.length) === sorted[k].t) { hit = sorted[k]; break; }
        }
        if (hit) { out.push(hit.id); i += hit.t.length; }
        else { out.push(UNK); i += 1; }
      }
      return out;
    }
    function decode(ids, opts) {
      var out = [];
      for (var i = 0; i < (ids || []).length; i++) {
        var id = ids[i];
        if (id === BOS) { out.push(opts && opts.skipSpecial ? '' : '\n'); continue; }
        if (id === PAD || id === UNK) continue;
        var t = toks[id - 3];
        if (t != null) out.push(t);
      }
      return out.join('');
    }
    function tokenText(id) {
      if (id === PAD) return '<pad>'; if (id === BOS) return '<bos>'; if (id === UNK) return '<unk>';
      return toks[id - 3] != null ? toks[id - 3] : '<unk>';
    }
    return { vocab: toks, size: toks.length + 3, encode: encode, decode: decode, tokenText: tokenText, idOf: idOf };
  }

  /* ---------------- 低层张量运算 ---------------- */
  function zero(a) { for (var i = 0; i < a.length; i++) a[i] = 0; }

  // Y[N,out] = X[N,in] * W[out,in]^T + b[out]
  function linearFwd(X, N, Din, W, b, Dout) {
    var Y = new Float64Array(N * Dout);
    for (var n = 0; n < N; n++) {
      var xn = n * Din, yn = n * Dout;
      for (var o = 0; o < Dout; o++) {
        var wo = o * Din, s = b ? b[o] : 0;
        for (var i = 0; i < Din; i++) s += X[xn + i] * W[wo + i];
        Y[yn + o] = s;
      }
    }
    return Y;
  }
  // dX += dY * W ; dW += dY^T * X ; db += sum dY
  function linearBwd(dY, X, W, dX, dW, db, N, Din, Dout, addToDX) {
    for (var n = 0; n < N; n++) {
      var xn = n * Din, yn = n * Dout;
      for (var o = 0; o < Dout; o++) {
        var g = dY[yn + o];
        if (g === 0) continue;
        var wo = o * Din;
        if (db) db[o] += g;
        if (dW) for (var i = 0; i < Din; i++) dW[wo + i] += g * X[xn + i];
        if (dX) for (var j = 0; j < Din; j++) dX[xn + j] += g * W[wo + j];
      }
    }
    return dX;
  }
  function linearFwdNoB(X, N, Din, W, Dout) { return linearFwd(X, N, Din, W, null, Dout); }

  // LayerNorm 前向：输入 X[N,D]，输出 Y，同时缓存 xhat 与 invStd
  function lnFwd(X, N, D, g, b, Y, xhat, inv) {
    for (var n = 0; n < N; n++) {
      var off = n * D, mean = 0, i;
      for (i = 0; i < D; i++) mean += X[off + i];
      mean /= D;
      var v = 0;
      for (i = 0; i < D; i++) { var d = X[off + i] - mean; v += d * d; }
      v /= D;
      var is = 1 / Math.sqrt(v + EPS);
      inv[n] = is;
      for (i = 0; i < D; i++) {
        var h = (X[off + i] - mean) * is;
        xhat[off + i] = h;
        Y[off + i] = h * g[i] + b[i];
      }
    }
  }
  // LayerNorm 反向：dX = lnBwd(dY)；dX 可累加到已有梯度（addToDX）
  function lnBwd(dY, xhat, inv, g, dX, dg, db, N, D, addToDX) {
    for (var n = 0; n < N; n++) {
      var off = n * D, i;
      var m1 = 0, m2 = 0;
      for (i = 0; i < D; i++) {
        var dxh = dY[off + i] * g[i];
        m1 += dxh;
        m2 += dxh * xhat[off + i];
      }
      m1 /= D; m2 /= D;
      for (i = 0; i < D; i++) {
        var dy = dY[off + i];
        if (dg) dg[i] += dy * xhat[off + i];
        if (db) db[i] += dy;
        var gx = inv[n] * (dy * g[i] - m1 - xhat[off + i] * m2);
        if (addToDX) dX[off + i] += gx; else dX[off + i] = gx;
      }
    }
  }

  // 因果多头注意力前向；Q/K/V/Cat 形状 [B,T,D]，P 形状 [B,H,T,T]
  function attnFwd(Q, K, V, Cat, P, B, T, H, DH, D) {
    var scale = 1 / Math.sqrt(DH);
    var scores = new Float64Array(T);
    for (var b = 0; b < B; b++) {
      for (var h = 0; h < H; h++) {
        var pBase = (b * H + h) * T * T;
        for (var t = 0; t < T; t++) {
          var qt = (b * T + t) * D + h * DH;
          var max = -Infinity, s;
          for (s = 0; s <= t; s++) {
            var ks = (b * T + s) * D + h * DH, dot = 0;
            for (var d = 0; d < DH; d++) dot += Q[qt + d] * K[ks + d];
            dot *= scale;
            scores[s] = dot;
            if (dot > max) max = dot;
          }
          var sum = 0;
          for (s = 0; s <= t; s++) { var e = Math.exp(scores[s] - max); P[pBase + t * T + s] = e; sum += e; }
          var invSum = 1 / sum;
          for (s = 0; s <= t; s++) P[pBase + t * T + s] *= invSum;
          for (var dd = 0; dd < DH; dd++) {
            var acc = 0;
            for (s = 0; s <= t; s++) acc += P[pBase + t * T + s] * V[(b * T + s) * D + h * DH + dd];
            Cat[(b * T + t) * D + h * DH + dd] = acc;
          }
        }
      }
    }
  }
  // 反向：dCat -> dQ/dK/dV（累加进传入数组）
  function attnBwd(dCat, Q, K, V, P, dQ, dK, dV, B, T, H, DH, D) {
    var scale = 1 / Math.sqrt(DH);
    var dS = new Float64Array(T * T);
    for (var b = 0; b < B; b++) {
      for (var h = 0; h < H; h++) {
        var pBase = (b * H + h) * T * T;
        var t, s, d;
        for (t = 0; t < T; t++) {
          for (s = 0; s <= t; s++) dS[t * T + s] = 0;
        }
        // dP[t,s] = dCat[t] · V[s]; 同时累加 dV
        for (t = 0; t < T; t++) {
          var ct = (b * T + t) * D + h * DH;
          for (s = 0; s <= t; s++) {
            var vs = (b * T + s) * D + h * DH;
            var dp = 0;
            for (d = 0; d < DH; d++) dp += dCat[ct + d] * V[vs + d];
            dS[t * T + s] = dp;
          }
        }
        // dV[s,d] += sum_t P[t,s]*dCat[t,d]
        for (s = 0; s < T; s++) {
          var vs2 = (b * T + s) * D + h * DH;
          for (t = s; t < T; t++) {
            var pr = P[pBase + t * T + s];
            if (pr === 0) continue;
            var ct2 = (b * T + t) * D + h * DH;
            for (d = 0; d < DH; d++) dV[vs2 + d] += pr * dCat[ct2 + d];
          }
        }
        // softmax 反向（每行只处理 s<=t）
        for (t = 0; t < T; t++) {
          var dot = 0;
          for (s = 0; s <= t; s++) dot += P[pBase + t * T + s] * dS[t * T + s];
          for (s = 0; s <= t; s++) {
            var pv = P[pBase + t * T + s];
            dS[t * T + s] = pv * (dS[t * T + s] - dot);
          }
        }
        // dQ[t,d] = scale * sum_s dS[t,s] K[s,d]
        for (t = 0; t < T; t++) {
          var qt = (b * T + t) * D + h * DH;
          for (s = 0; s <= t; s++) {
            var ds = dS[t * T + s];
            if (ds === 0) continue;
            var ks = (b * T + s) * D + h * DH;
            for (d = 0; d < DH; d++) dQ[qt + d] += scale * ds * K[ks + d];
          }
        }
        // dK[s,d] += scale * sum_t dS[t,s] Q[t,d]
        for (t = 0; t < T; t++) {
          var qt2 = (b * T + t) * D + h * DH;
          for (s = 0; s <= t; s++) {
            var ds2 = dS[t * T + s];
            if (ds2 === 0) continue;
            var ks2 = (b * T + s) * D + h * DH;
            for (d = 0; d < DH; d++) dK[ks2 + d] += scale * ds2 * Q[qt2 + d];
          }
        }
      }
    }
  }

  /* ---------------- 模型 ---------------- */
  function paramCount(cfg) {
    var V = cfg.V, T = cfg.T, D = cfg.D, F = cfg.F, L = cfg.L;
    var emb = V * D + T * D;                    // wte (与 LM Head 共享) + wpe
    var perLayer = 2 * D          // ln1 g,b
      + (3 * D * D + 3 * D)       // Wq,Wk,Wv + b
      + (D * D + D)               // Wo + b
      + 2 * D                     // ln2 g,b
      + (D * F + F)               // W1 + b1
      + (F * D + D);              // W2 + b2
    return emb + L * perLayer + 2 * D; // final ln g,b
  }

  function createModel(userCfg, opts) {
    opts = opts || {};
    var base = CONFIGS[userCfg && userCfg.key] || userCfg || CONFIGS.nano;
    var cfg = Object.assign({}, base, userCfg || {});
    if (cfg.V !== 90) cfg.V = cfg.V || 90;
    var V = cfg.V, Tmax = cfg.T, D = cfg.D, H = cfg.H, F = cfg.F, L = cfg.L;
    if (D % H !== 0) throw new Error('D 必须能被 H 整除');
    var DH = D / H;
    var rng = mulberry32(opts.seed != null ? opts.seed : 20261219);
    var scale = 0.02;
    var resScale = scale / Math.sqrt(2 * L);

    // 参数表：用统一命名便于调试与导出
    var params = {}, grads = {}, shapes = {};
    function reg(name, len, initFn) {
      var a = new Float64Array(len);
      for (var i = 0; i < len; i++) a[i] = initFn(i);
      params[name] = a;
      grads[name] = new Float64Array(len);
      shapes[name] = len;
      return a;
    }
    reg('wte', V * D, function () { return gauss(rng) * scale; });
    reg('wpe', Tmax * D, function () { return gauss(rng) * 0.01; });
    for (var l = 0; l < L; l++) {
      var p = 'l' + l + '.';
      reg(p + 'ln1g', D, function () { return 1; });
      reg(p + 'ln1b', D, function () { return 0; });
      reg(p + 'Wq', D * D, function () { return gauss(rng) * scale; });
      reg(p + 'bq', D, function () { return 0; });
      reg(p + 'Wk', D * D, function () { return gauss(rng) * scale; });
      reg(p + 'bk', D, function () { return 0; });
      reg(p + 'Wv', D * D, function () { return gauss(rng) * scale; });
      reg(p + 'bv', D, function () { return 0; });
      reg(p + 'Wo', D * D, function () { return gauss(rng) * resScale; });
      reg(p + 'bo', D, function () { return 0; });
      reg(p + 'ln2g', D, function () { return 1; });
      reg(p + 'ln2b', D, function () { return 0; });
      reg(p + 'W1', F * D, function () { return gauss(rng) * scale; });
      reg(p + 'b1', F, function () { return 0; });
      reg(p + 'W2', D * F, function () { return gauss(rng) * resScale; });
      reg(p + 'b2', D, function () { return 0; });
    }
    reg('lng', D, function () { return 1; });
    reg('lnb', D, function () { return 0; });

    // LoRA（SFT 微调）：冻结全部基础权重，只训练低秩矩阵 A/B
    var lora = null;
    if (opts.lora && Number(opts.lora.rank) > 0) {
      var lr0 = Math.max(1, Math.floor(Number(opts.lora.rank)));
      var alpha = opts.lora.alpha != null ? Number(opts.lora.alpha) : lr0 * 2;
      var targets = Array.isArray(opts.lora.targets) && opts.lora.targets.length ? opts.lora.targets.slice() : ['Wq', 'Wk', 'Wv', 'Wo', 'W1', 'W2'];
      lora = { rank: lr0, alpha: alpha, targets: targets, scale: alpha / lr0 };
      var LDIMS = { Wq: [D, D], Wk: [D, D], Wv: [D, D], Wo: [D, D], W1: [D, F], W2: [F, D] };
      for (var li0 = 0; li0 < L; li0++) {
        var lp = 'l' + li0 + '.';
        for (var ti = 0; ti < targets.length; ti++) {
          var tn = targets[ti]; if (!LDIMS[tn]) continue;
          var din0 = LDIMS[tn][0], dout0 = LDIMS[tn][1];
          reg(lp + 'loraA_' + tn, lr0 * din0, function () { return gauss(rng) * 0.02; });
          reg(lp + 'loraB_' + tn, dout0 * lr0, function () { return 0; });
        }
      }
    }

    var names = Object.keys(params);
    var totalParams = 0, trainableParams = 0;
    names.forEach(function (n) { totalParams += params[n].length; if (!lora || n.indexOf('.loraA_') >= 0 || n.indexOf('.loraB_') >= 0) trainableParams += params[n].length; });
    function isLoraOn(key) { return !!(lora && lora.targets.indexOf(key) >= 0); }
    function loraScale() { return lora ? lora.scale : 1; }

    // 带 LoRA 的线性层前向（无 LoRA 时与 linearFwd 完全一致）
    function linFwdL(c, key, X, N, Din, W, b, Dout) {
      var Y = linearFwd(X, N, Din, W, b, Dout);
      if (!isLoraOn(key)) return Y;
      var A = params[c.pfx + 'loraA_' + key], B = params[c.pfx + 'loraB_' + key];
      var r = lora.rank, sc = lora.scale, mid = new Float64Array(N * r);
      var n, k, i, o;
      for (n = 0; n < N; n++) {
        for (k = 0; k < r; k++) { var s0 = 0, ak = k * Din, xn = n * Din; for (i = 0; i < Din; i++) s0 += X[xn + i] * A[ak + i]; mid[n * r + k] = s0; }
      }
      for (n = 0; n < N; n++) {
        for (o = 0; o < Dout; o++) { var s1 = 0, bo = o * r, yn = n * Dout + o; for (k = 0; k < r; k++) s1 += mid[n * r + k] * B[bo + k]; Y[yn] += s1 * sc; }
      }
      c.lp[key] = { mid: mid };
      return Y;
    }
    // 带 LoRA 的线性层反向：基础权重冻结（不累加 dW/db），只更新 A/B；dX 始终累积
    function linBwdL(c, key, dY, X, N, Din, W, dX, dW, db, Dout, addToDX) {
      if (!isLoraOn(key)) { linearBwd(dY, X, W, dX, dW, db, N, Din, Dout, addToDX); return; }
      var A = params[c.pfx + 'loraA_' + key], B = params[c.pfx + 'loraB_' + key];
      var gA = grads[c.pfx + 'loraA_' + key], gB = grads[c.pfx + 'loraB_' + key];
      var r = lora.rank, sc = lora.scale, mid = c.lp[key].mid;
      var n, k, i, o;
      for (n = 0; n < N; n++) {
        var xn = n * Din, yn = n * Dout;
        for (o = 0; o < Dout; o++) {
          var g = dY[yn + o]; if (g === 0) continue;
          var wo = o * Din;
          for (i = 0; i < Din; i++) dX[xn + i] += g * W[wo + i];
          var bo = o * r;
          for (k = 0; k < r; k++) gB[bo + k] += g * mid[n * r + k] * sc;
        }
      }
      var dMid = new Float64Array(N * r);
      for (n = 0; n < N; n++) {
        var yn2 = n * Dout;
        for (k = 0; k < r; k++) {
          var s = 0;
          for (o = 0; o < Dout; o++) s += dY[yn2 + o] * B[o * r + k];
          dMid[n * r + k] = s * sc;
        }
      }
      for (n = 0; n < N; n++) {
        var xn2 = n * Din;
        for (k = 0; k < r; k++) {
          var dm = dMid[n * r + k]; if (dm === 0) continue;
          var ak = k * Din;
          for (i = 0; i < Din; i++) { gA[ak + i] += dm * X[xn2 + i]; dX[xn2 + i] += dm * A[ak + i]; }
        }
      }
    }

    // Adam 状态
    var opt = { t: 0, beta1: 0.9, beta2: 0.999, eps: 1e-8, m: {}, v: {} };
    names.forEach(function (n) { opt.m[n] = new Float64Array(params[n].length); opt.v[n] = new Float64Array(params[n].length); });

    var cache = null;

    function forward(ids, B, Tn) {
      // ids: Int32Array(B*Tn)
      var N = B * Tn;
      if (Tn > Tmax) throw new Error('序列长度超过上下文窗口 ' + Tmax);
      var x = new Float64Array(N * D);
      var b, t, d, n;
      for (b = 0; b < B; b++) {
        for (t = 0; t < Tn; t++) {
          n = b * Tn + t;
          var tok = ids[n];
          var eo = tok * D, po = t * D, xo = n * D;
          for (d = 0; d < D; d++) x[xo + d] = params.wte[eo + d] + params.wpe[po + d];
        }
      }
      var layers = [];
      for (var li = 0; li < L; li++) {
        var p = 'l' + li + '.';
        var c = { pfx: p, lp: {} };
        c.x = x;
        c.a = new Float64Array(N * D); c.aHat = new Float64Array(N * D); c.aInv = new Float64Array(N);
        lnFwd(x, N, D, params[p + 'ln1g'], params[p + 'ln1b'], c.a, c.aHat, c.aInv);
        c.q = linFwdL(c, 'Wq', c.a, N, D, params[p + 'Wq'], params[p + 'bq'], D);
        c.k = linFwdL(c, 'Wk', c.a, N, D, params[p + 'Wk'], params[p + 'bk'], D);
        c.v = linFwdL(c, 'Wv', c.a, N, D, params[p + 'Wv'], params[p + 'bv'], D);
        c.cat = new Float64Array(N * D);
        c.p = new Float64Array(B * H * Tn * Tn);
        attnFwd(c.q, c.k, c.v, c.cat, c.p, B, Tn, H, DH, D);
        c.o = linFwdL(c, 'Wo', c.cat, N, D, params[p + 'Wo'], params[p + 'bo'], D);
        c.x1 = new Float64Array(N * D);
        for (n = 0; n < N * D; n++) c.x1[n] = x[n] + c.o[n];
        c.m = new Float64Array(N * D); c.mHat = new Float64Array(N * D); c.mInv = new Float64Array(N);
        lnFwd(c.x1, N, D, params[p + 'ln2g'], params[p + 'ln2b'], c.m, c.mHat, c.mInv);
        c.pre = linFwdL(c, 'W1', c.m, N, D, params[p + 'W1'], params[p + 'b1'], F);
        c.act = new Float64Array(N * F);
        for (n = 0; n < N * F; n++) c.act[n] = c.pre[n] > 0 ? c.pre[n] : 0;
        c.ff = linFwdL(c, 'W2', c.act, N, F, params[p + 'W2'], params[p + 'b2'], D);
        x = new Float64Array(N * D);
        for (n = 0; n < N * D; n++) x[n] = c.x1[n] + c.ff[n];
        layers.push(c);
      }
      var out = { xHat: new Float64Array(N * D), inv: new Float64Array(N), xn: new Float64Array(N * D), logits: new Float64Array(N * V) };
      lnFwd(x, N, D, params.lng, params.lnb, out.xn, out.xHat, out.inv);
      // LM Head（与 wte 共享权重）：logits[n,v] = xn[n] · wte[v]
      for (n = 0; n < N; n++) {
        var xo2 = n * D, lo = n * V;
        for (var v = 0; v < V; v++) {
          var wo = v * D, s = 0;
          for (d = 0; d < D; d++) s += out.xn[xo2 + d] * params.wte[wo + d];
          out.logits[lo + v] = s;
        }
      }
      out.ids = ids; out.B = B; out.T = Tn; out.N = N; out.layers = layers; out.lastX = x;
      cache = out;
      return out;
    }

    function lossAndGrad(ids, targets, B, Tn, needGrad) {
      var f = forward(ids, B, Tn);
      var N = f.N, Vv = V;
      var loss = 0;
      var dLogits = needGrad ? new Float64Array(N * Vv) : null;
      for (var n = 0; n < N; n++) {
        var lo = n * Vv, mx = -Infinity, v;
        for (v = 0; v < Vv; v++) { if (f.logits[lo + v] > mx) mx = f.logits[lo + v]; }
        var sum = 0;
        var probs = new Float64Array(Vv);
        for (v = 0; v < Vv; v++) { var e = Math.exp(f.logits[lo + v] - mx); probs[v] = e; sum += e; }
        var invSum = 1 / sum;
        var tgt = targets[n];
        for (v = 0; v < Vv; v++) probs[v] *= invSum;
        var p = probs[tgt] || 1e-12;
        loss += -Math.log(Math.max(p, 1e-12));
        if (needGrad) {
          for (v = 0; v < Vv; v++) dLogits[lo + v] = (probs[v] - (v === tgt ? 1 : 0)) / N;
        }
      }
      loss /= N;
      if (!needGrad) return { loss: loss, gradNorm: 0 };

      for (var k = 0; k < names.length; k++) zero(grads[names[k]]);

      // 1) LM Head 反向（共享 wte） + final LN
      var dXn = new Float64Array(N * D);
      var dwte = grads.wte;
      var b, t, d, i, v;
      for (n = 0; n < N; n++) {
        var lo2 = n * Vv, xo3 = n * D;
        for (v = 0; v < Vv; v++) {
          var g = dLogits[lo2 + v];
          if (g === 0) continue;
          var wo2 = v * D;
          for (d = 0; d < D; d++) {
            if (!lora) dwte[wo2 + d] += g * f.xn[xo3 + d];
            dXn[xo3 + d] += g * params.wte[wo2 + d];
          }
        }
      }
      var dX = new Float64Array(N * D);
      lnBwd(dXn, f.xHat, f.inv, params.lng, dX, lora ? null : grads.lng, lora ? null : grads.lnb, N, D, false);

      // 2) 逐层反向
      var dQ = new Float64Array(N * D), dK = new Float64Array(N * D), dV = new Float64Array(N * D);
      for (var li = L - 1; li >= 0; li--) {
        var p = 'l' + li + '.';
        var c = f.layers[li];
        // FFN 分支（残差）
        var dX1 = new Float64Array(dX);
        var dAct = new Float64Array(N * F);
        linBwdL(c, 'W2', dX, c.act, N, F, params[p + 'W2'], dAct, grads[p + 'W2'], grads[p + 'b2'], D);
        var dPre = new Float64Array(N * F);
        for (i = 0; i < N * F; i++) dPre[i] = c.pre[i] > 0 ? dAct[i] : 0;
        var dM = new Float64Array(N * D);
        linBwdL(c, 'W1', dPre, c.m, N, D, params[p + 'W1'], dM, grads[p + 'W1'], grads[p + 'b1'], F);
        lnBwd(dM, c.mHat, c.mInv, params[p + 'ln2g'], dX1, lora ? null : grads[p + 'ln2g'], lora ? null : grads[p + 'ln2b'], N, D, true);

        // Attention 分支（残差）
        var dCat = new Float64Array(N * D);
        linBwdL(c, 'Wo', dX1, c.cat, N, D, params[p + 'Wo'], dCat, grads[p + 'Wo'], grads[p + 'bo'], D);
        zero(dQ); zero(dK); zero(dV);
        attnBwd(dCat, c.q, c.k, c.v, c.p, dQ, dK, dV, B, Tn, H, DH, D);
        var dA = new Float64Array(N * D);
        linBwdL(c, 'Wq', dQ, c.a, N, D, params[p + 'Wq'], dA, grads[p + 'Wq'], grads[p + 'bq'], D);
        linBwdL(c, 'Wk', dK, c.a, N, D, params[p + 'Wk'], dA, grads[p + 'Wk'], grads[p + 'bk'], D);
        linBwdL(c, 'Wv', dV, c.a, N, D, params[p + 'Wv'], dA, grads[p + 'Wv'], grads[p + 'bv'], D);
        var dX0 = new Float64Array(dX1);
        lnBwd(dA, c.aHat, c.aInv, params[p + 'ln1g'], dX0, lora ? null : grads[p + 'ln1g'], lora ? null : grads[p + 'ln1b'], N, D, true);
        dX = dX0;
      }

      // 3) Embedding 反向（LoRA 模式下基础词嵌入 / 位置编码冻结）
      var dwpe = grads.wpe;
      if (!lora) {
        for (b = 0; b < B; b++) {
          for (t = 0; t < Tn; t++) {
            n = b * Tn + t;
            var tok = ids[n], eo2 = tok * D, po2 = t * D, xo4 = n * D;
            for (d = 0; d < D; d++) {
              dwte[eo2 + d] += dX[xo4 + d];
              dwpe[po2 + d] += dX[xo4 + d];
            }
          }
        }
      }
      // 4) 梯度范数
      var gn = 0;
      for (k = 0; k < names.length; k++) {
        var ga = grads[names[k]];
        for (i = 0; i < ga.length; i++) gn += ga[i] * ga[i];
      }
      return { loss: loss, gradNorm: Math.sqrt(gn) };
    }

    function adamStep(lr, clipNorm) {
      opt.t += 1;
      var t = opt.t;
      var bc1 = 1 - Math.pow(opt.beta1, t), bc2 = 1 - Math.pow(opt.beta2, t);
      var gn = 0, i, k, n;
      for (k = 0; k < names.length; k++) { var ga0 = grads[names[k]]; for (i = 0; i < ga0.length; i++) gn += ga0[i] * ga0[i]; }
      gn = Math.sqrt(gn);
      var clip = clipNorm > 0 && gn > clipNorm ? clipNorm / gn : 1;
      for (k = 0; k < names.length; k++) {
        var name = names[k], arr = params[name], g = grads[name], m = opt.m[name], v = opt.v[name];
        for (i = 0; i < arr.length; i++) {
          var gi = g[i] * clip;
          if (gi === 0 && m[i] === 0) continue;
          m[i] = opt.beta1 * m[i] + (1 - opt.beta1) * gi;
          v[i] = opt.beta2 * v[i] + (1 - opt.beta2) * gi * gi;
          var mh = m[i] / bc1, vh = v[i] / bc2;
          arr[i] -= lr * mh / (Math.sqrt(vh) + opt.eps);
        }
      }
      return gn;
    }

    function resetOptimizer() {
      opt.t = 0;
      for (var k = 0; k < names.length; k++) { zero(opt.m[names[k]]); zero(opt.v[names[k]]); }
    }

    function step(ids, targets, B, Tn, lr, clipNorm) {
      var r = lossAndGrad(ids, targets, B, Tn, true);
      var rawGn = r.gradNorm;
      adamStep(lr, clipNorm == null ? 0 : clipNorm);
      return { loss: r.loss, gradNorm: rawGn };
    }

    function evalLoss(ids, targets, B, Tn) {
      return lossAndGrad(ids, targets, B, Tn, false).loss;
    }

    // 严格评估：验证损失、困惑度、Top-1 / Top-5 下一词元准确率（不更新参数）
    function evalMetrics(ids, targets, B, Tn) {
      var f = forward(ids, B, Tn);
      var N = f.N, Vv = V, loss = 0, top1 = 0, top5 = 0;
      for (var n = 0; n < N; n++) {
        var lo = n * Vv, tgt = targets[n], mx = -Infinity, best = -1, bestV = -Infinity, v;
        for (v = 0; v < Vv; v++) if (f.logits[lo + v] > mx) mx = f.logits[lo + v];
        var sum = 0;
        for (v = 0; v < Vv; v++) sum += Math.exp(f.logits[lo + v] - mx);
        var prob = Math.exp(f.logits[lo + tgt] - mx) / sum;
        loss += -Math.log(Math.max(prob, 1e-12));
        var tgtLogit = f.logits[lo + tgt], above = 0;
        for (v = 0; v < Vv; v++) {
          if (v !== tgt && f.logits[lo + v] > tgtLogit) above++;
        }
        if (above === 0) top1++;
        if (above < 5) top5++;
      }
      loss /= N;
      return { loss: loss, ppl: Math.exp(loss), acc: top1 / N, top5: top5 / N, tokens: N };
    }

    // 自回归生成：返回新 token id 数组，并在每个 token 后回调 onToken(id, text)
    function generate(promptIds, opts2) {
      opts2 = opts2 || {};
      var temp = Math.max(0.05, Number(opts2.temperature == null ? 0.8 : opts2.temperature));
      var topK = Math.max(1, Math.min(V, Number(opts2.topK || 12)));
      var maxNew = Math.max(1, Math.min(200, Number(opts2.maxNew || 24)));
      var blockStart = opts2.blockBos == null ? 2 : Math.max(0, Number(opts2.blockBos) || 0);
      var context = promptIds && promptIds.length ? promptIds.slice(-Tmax) : [BOS];
      var out = [];
      var rnd = opts2.rng || (opts2.seed != null ? mulberry32(opts2.seed) : Math.random);
      for (var stepI = 0; stepI < maxNew; stepI++) {
        var x = new Int32Array(context.length);
        for (var i = 0; i < context.length; i++) x[i] = context[i];
        var f = forward(x, 1, context.length);
        var lo = (context.length - 1) * V;
        // 取最后一个位置的 logits；开头若干步屏蔽 <pad>/<bos>/<unk>，避免还没接话就断行
        var cand = [];
        for (var v = 0; v < V; v++) {
          if (v === PAD || v === UNK) continue;
          if (v === BOS && stepI < blockStart) continue;
          cand.push({ id: v, logit: f.logits[lo + v] });
        }
        cand.sort(function (a, b) { return b.logit - a.logit; });
        cand = cand.slice(0, topK);
        var mx = cand[0].logit;
        var sum = 0;
        for (var j = 0; j < cand.length; j++) { cand[j].p = Math.exp((cand[j].logit - mx) / temp); sum += cand[j].p; }
        var r = rnd() * sum, acc = 0, pick = cand[0].id;
        for (var k = 0; k < cand.length; k++) { acc += cand[k].p; if (r <= acc) { pick = cand[k].id; break; } }
        out.push(pick);
        context.push(pick);
        if (context.length > Tmax) context.shift();
        if (opts2.onToken) opts2.onToken(pick, stepI);
        if (pick === BOS) break;
      }
      return out;
    }

    function exportStats() {
      var layers = [];
      for (var i = 0; i < L; i++) {
        var p = 'l' + i + '.';
        layers.push({ Wq: params[p + 'Wq'].length, Wk: params[p + 'Wk'].length, Wv: params[p + 'Wv'].length, Wo: params[p + 'Wo'].length, W1: params[p + 'W1'].length, W2: params[p + 'W2'].length });
      }
      return { config: cfg, params: totalParams, trainableParams: trainableParams, lora: lora ? { rank: lora.rank, alpha: lora.alpha, targets: lora.targets.slice(), scale: lora.scale } : null, paramNames: names.slice(), layers: layers };
    }
    function getLoraParams() {
      var out = {};
      for (var k = 0; k < names.length; k++) { var n = names[k]; if (n.indexOf('.loraA_') >= 0 || n.indexOf('.loraB_') >= 0) out[n] = params[n].slice(); }
      return out;
    }
    function setLoraParams(obj) {
      if (!obj) return;
      for (var n in obj) {
        if (params[n] && (n.indexOf('.loraA_') >= 0 || n.indexOf('.loraB_') >= 0) && obj[n].length === params[n].length) params[n].set(obj[n]);
      }
    }
    function resetLora(seed) {
      if (!lora) return;
      var rr = mulberry32(seed != null ? seed : 777);
      for (var k = 0; k < names.length; k++) {
        var n = names[k];
        if (n.indexOf('.loraA_') >= 0) { var a = params[n]; for (var i = 0; i < a.length; i++) a[i] = gauss(rr) * 0.02; }
        else if (n.indexOf('.loraB_') >= 0) { zero(params[n]); }
      }
    }

    // 导出 / 载入（Float32 数组 → base64 可选；供训练脚本保存权重）
    function getParams() { return params; }
    function setParams(obj) {
      for (var k in obj) {
        if (!params[k] || !obj[k] || obj[k].length !== params[k].length) continue;
        params[k].set(obj[k]);
      }
    }

    return {
      cfg: cfg, config: cfg, V: V, T: Tmax, D: D, H: H, F: F, L: L,
      paramCount: totalParams, params: params, grads: grads, paramNames: names,
      forward: forward, lossAndGrad: lossAndGrad, step: step, evalLoss: evalLoss, evalMetrics: evalMetrics,
      adamStep: adamStep, resetOptimizer: resetOptimizer, generate: generate,
      exportStats: exportStats, getParams: getParams, setParams: setParams,
      lora: lora, trainableParamCount: trainableParams,
      getLoraParams: getLoraParams, setLoraParams: setLoraParams, resetLora: resetLora,
      state: function () { return { t: opt.t }; }
    };
  }

  /* ---------------- 语料与批处理 ---------------- */
  function encodeCorpus(lines, tokenizer) {
    var ids = [];
    for (var i = 0; i < lines.length; i++) {
      ids.push(BOS);
      var e = tokenizer.encode(lines[i]);
      for (var j = 0; j < e.length; j++) ids.push(e[j]);
    }
    return Int32Array.from(ids);
  }
  function makeBatch(stream, B, T, rng) {
    var r = rng || Math.random;
    var maxStart = stream.length - T - 1;
    if (maxStart < 1) throw new Error('语料太短，无法构造训练批次');
    var x = new Int32Array(B * T), y = new Int32Array(B * T);
    for (var b = 0; b < B; b++) {
      var start = Math.floor(r() * maxStart);
      for (var t = 0; t < T; t++) {
        x[b * T + t] = stream[start + t];
        y[b * T + t] = stream[start + t + 1];
      }
    }
    return { x: x, y: y };
  }
  function fixedBatch(stream, B, T) {
    // 取语料中段作为固定评估集，避免随机波动
    var maxStart = stream.length - T - 1;
    var base = Math.floor(maxStart * 0.5);
    var x = new Int32Array(B * T), y = new Int32Array(B * T);
    for (var b = 0; b < B; b++) {
      var start = Math.min(maxStart, base + b * (T + 3));
      for (var t = 0; t < T; t++) {
        x[b * T + t] = stream[start + t];
        y[b * T + t] = stream[start + t + 1];
      }
    }
    return { x: x, y: y };
  }

  SY.tinyLM = {
    PAD: PAD, BOS: BOS, UNK: UNK,
    CONFIGS: CONFIGS,
    createTokenizer: createTokenizer,
    createModel: createModel,
    paramCount: paramCount,
    encodeCorpus: encodeCorpus,
    makeBatch: makeBatch,
    fixedBatch: fixedBatch,
    mulberry32: mulberry32,
    initialLoss: function (V) { return Math.log(V || 90); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SY.tinyLM;
})(typeof window !== 'undefined' ? window : globalThis);
