window.SY_DUAL_FT = {
  "generatedAt": "2026-12-19T05:35:36.799Z",
  "steps": 120,
  "lr": 0.003,
  "batch": 4,
  "seq": 24,
  "seed": 20261219,
  "models": {
    "xingyan-v1.2-pro": {
      "id": "xingyan-v1.2-pro",
      "name": "Xingyan V1.2 Pro",
      "baseCheckpoint": "tinylm-xl",
      "baseParams": 1412096,
      "method": "full-parameter SFT fine-tune (all weights updated)",
      "params": 1412096,
      "trainPairs": 66,
      "evalPairs": 16,
      "steps": 120,
      "lr": 0.003,
      "batch": 4,
      "seq": 24,
      "seed": 20261219,
      "elapsedMs": 89316,
      "baseEvalLoss": 4.801792140929666,
      "tunedEvalLoss": 3.090089988795509,
      "evalDelta": 1.711702152134157,
      "baseEvalTokens": 576,
      "tunedEvalTokens": 576,
      "history": [
        {
          "step": 1,
          "trainLoss": 5.737154737740663,
          "gradNorm": 3.8594992085048383
        },
        {
          "step": 15,
          "trainLoss": 3.069945061284368,
          "gradNorm": 2.2887680770919445
        },
        {
          "step": 30,
          "trainLoss": 3.0857397535808437,
          "gradNorm": 1.7714956117176233
        },
        {
          "step": 45,
          "trainLoss": 3.0135482847985817,
          "gradNorm": 2.3004400109339613
        },
        {
          "step": 60,
          "trainLoss": 2.66084198955691,
          "gradNorm": 2.20918595463924
        },
        {
          "step": 75,
          "trainLoss": 2.532204162391549,
          "gradNorm": 1.9237286716714168
        },
        {
          "step": 90,
          "trainLoss": 2.1670241689097978,
          "gradNorm": 1.628921562818752
        },
        {
          "step": 105,
          "trainLoss": 2.37788204101753,
          "gradNorm": 1.953242155856648
        },
        {
          "step": 120,
          "trainLoss": 2.3780290821791947,
          "gradNorm": 5.36225520449343
        }
      ],
      "baseSamples": [
        {
          "prompt": "今天 的 风 很 好",
          "output": "今天 的 风 很 好我好我的你"
        },
        {
          "prompt": "你 在 梦 里 看 见 我 吗",
          "output": "你 在 梦 里 看 见 我 吗来的梦里"
        },
        {
          "prompt": "你 的 声音 很 好",
          "output": "你 的 声音 很 好模型的声音的图像"
        }
      ],
      "tunedSamples": [
        {
          "prompt": "今天 的 风 很 好",
          "output": "今天 的 风 很 好吧很好你要看星星你不是我不知道我在看星星"
        },
        {
          "prompt": "你 在 梦 里 看 见 我 吗",
          "output": "你 在 梦 里 看 见 我 吗我在看星星你不里只能能只能能只看星星和星星"
        },
        {
          "prompt": "你 的 声音 很 好",
          "output": "你 的 声音 很 好你要走我在看星星你不是我在看星星你在画猫"
        }
      ],
      "weights": "training/out/finetune-xingyan-v1.2-pro.weights.bin",
      "meta": "training/out/finetune-xingyan-v1.2-pro.weights.meta.json",
      "honesty": "本地教学级 TinyLM 缩比微调的实测结果；不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
    },
    "shenling-yue-v1.2.3": {
      "id": "shenling-yue-v1.2.3",
      "name": "Shenling Yue V1.2.3",
      "baseCheckpoint": "tinylm-full",
      "baseParams": 346624,
      "method": "full-parameter SFT fine-tune (all weights updated)",
      "params": 346624,
      "trainPairs": 66,
      "evalPairs": 16,
      "steps": 120,
      "lr": 0.003,
      "batch": 4,
      "seq": 24,
      "seed": 20261219,
      "elapsedMs": 22587,
      "baseEvalLoss": 4.807141424234931,
      "tunedEvalLoss": 2.8048641347754897,
      "evalDelta": 2.0022772894594416,
      "baseEvalTokens": 552,
      "tunedEvalTokens": 552,
      "history": [
        {
          "step": 1,
          "trainLoss": 5.641838836954808,
          "gradNorm": 4.210501542235431
        },
        {
          "step": 15,
          "trainLoss": 3.3574451992880188,
          "gradNorm": 2.0729039063499726
        },
        {
          "step": 30,
          "trainLoss": 3.055908190759636,
          "gradNorm": 1.6300699095308266
        },
        {
          "step": 45,
          "trainLoss": 2.761697626638583,
          "gradNorm": 3.120870082273373
        },
        {
          "step": 60,
          "trainLoss": 2.278979532384687,
          "gradNorm": 1.4303860870640577
        },
        {
          "step": 75,
          "trainLoss": 2.311199602959199,
          "gradNorm": 1.8366381519138022
        },
        {
          "step": 90,
          "trainLoss": 1.8785920603280621,
          "gradNorm": 4.120405428644857
        },
        {
          "step": 105,
          "trainLoss": 2.3858380369827223,
          "gradNorm": 1.8924779413053845
        },
        {
          "step": 120,
          "trainLoss": 2.230779415956582,
          "gradNorm": 3.5602777296270003
        }
      ],
      "baseSamples": [
        {
          "prompt": "今天 的 风 很 好",
          "output": "今天 的 风 很 好一步的梦很美"
        },
        {
          "prompt": "你 在 梦 里 看 见 我 吗",
          "output": "你 在 梦 里 看 见 我 吗到我画的梦里"
        },
        {
          "prompt": "你 的 声音 很 好",
          "output": "你 的 声音 很 好一猫在一起看见星星在夜里看见的声音"
        }
      ],
      "tunedSamples": [
        {
          "prompt": "今天 的 风 很 好",
          "output": "今天 的 风 很 好风很美我不要走我很亮吗我想吧"
        },
        {
          "prompt": "你 在 梦 里 看 见 我 吗",
          "output": "你 在 梦 里 看 见 我 吗我的猫吗吗不要走我不知道你不很小的风很"
        },
        {
          "prompt": "你 的 声音 很 好",
          "output": "你 的 声音 很 好我很美我知道我不要走"
        }
      ],
      "weights": "training/out/finetune-shenling-yue-v1.2.3.weights.bin",
      "meta": "training/out/finetune-shenling-yue-v1.2.3.weights.meta.json",
      "honesty": "本地教学级 TinyLM 缩比微调的实测结果；不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
    }
  }
};
