window.SY_DUAL_FT_R45 = {
  "roundRange": [
    4,
    5
  ],
  "generatedAt": "2026-12-19T07:04:54.763Z",
  "steps": 80,
  "lr": 0.0015,
  "batch": 4,
  "seq": 24,
  "seed": 20261221,
  "models": {
    "xingyan-v1.2-pro": {
      "id": "xingyan-v1.2-pro",
      "name": "Xingyan V1.2 Pro",
      "baseCheckpoint": "training/out/finetune-r3-xingyan-v1.2-pro",
      "rounds": [
        {
          "id": "xingyan-v1.2-pro",
          "name": "Xingyan V1.2 Pro",
          "round": 4,
          "baseCheckpoint": "training/out/finetune-r3-xingyan-v1.2-pro",
          "method": "round 4 full-parameter continued SFT (all weights updated)",
          "params": 1412096,
          "trainPairs": 90,
          "evalPairs": 24,
          "steps": 80,
          "lr": 0.0015,
          "batch": 4,
          "seq": 24,
          "seed": 20261225,
          "elapsedMs": 48937,
          "baseEvalLoss": 3.1044477804303416,
          "tunedEvalLoss": 2.9808390542419083,
          "evalDelta": 0.12360872618843333,
          "evalTokens": 840,
          "history": [
            {
              "step": 1,
              "trainLoss": 2.1788698085464167,
              "gradNorm": 4.368462276661604
            },
            {
              "step": 10,
              "trainLoss": 2.5291924160403667,
              "gradNorm": 2.551922582780988
            },
            {
              "step": 20,
              "trainLoss": 2.6208767103397883,
              "gradNorm": 2.3277556715804093
            },
            {
              "step": 30,
              "trainLoss": 2.3984082145734846,
              "gradNorm": 2.9973528120619615
            },
            {
              "step": 40,
              "trainLoss": 2.4014029347446075,
              "gradNorm": 2.3319697428866943
            },
            {
              "step": 50,
              "trainLoss": 2.2607412793327124,
              "gradNorm": 2.133456184568251
            },
            {
              "step": 60,
              "trainLoss": 2.5385095742186317,
              "gradNorm": 3.063098867122204
            },
            {
              "step": 70,
              "trainLoss": 2.296652652742621,
              "gradNorm": 2.166692639212322
            },
            {
              "step": 80,
              "trainLoss": 1.8426769320753174,
              "gradNorm": 2.3145570819119095
            }
          ],
          "samples": [
            {
              "prompt": "你 会 变 吗",
              "expected": "我 会 学习 和 训练 变得 更 清楚 更 好",
              "output": ""
            },
            {
              "prompt": "你 会 忘 吗",
              "expected": "不 会 我 会 记 你 在 心 里",
              "output": ""
            },
            {
              "prompt": "你 能 陪 我 多久",
              "expected": "我 会 在 这里 陪 你 看 星星 到 明天",
              "output": ""
            },
            {
              "prompt": "你 是 谁 做 的",
              "expected": "我 是 星玥 模型 从 数据 语言 文字 训练 变得 清楚",
              "output": ""
            }
          ],
          "weights": "training/out/finetune-r4-xingyan-v1.2-pro.weights.bin",
          "meta": "training/out/finetune-r4-xingyan-v1.2-pro.weights.meta.json",
          "honesty": "第 4 次连续微调的真实本地实测结果：教学级 TinyLM 缩比模型（全参数 SFT），不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
        },
        {
          "id": "xingyan-v1.2-pro",
          "name": "Xingyan V1.2 Pro",
          "round": 5,
          "baseCheckpoint": "training/out/finetune-r4-xingyan-v1.2-pro",
          "method": "round 5 full-parameter continued SFT (all weights updated)",
          "params": 1412096,
          "trainPairs": 90,
          "evalPairs": 24,
          "steps": 80,
          "lr": 0.0015,
          "batch": 4,
          "seq": 24,
          "seed": 20261226,
          "elapsedMs": 47087,
          "baseEvalLoss": 2.9793467248272996,
          "tunedEvalLoss": 2.9206726772370777,
          "evalDelta": 0.05867404759022188,
          "evalTokens": 840,
          "history": [
            {
              "step": 1,
              "trainLoss": 2.3626138822012104,
              "gradNorm": 4.351058641624342
            },
            {
              "step": 10,
              "trainLoss": 2.224130431530792,
              "gradNorm": 2.8173308944037077
            },
            {
              "step": 20,
              "trainLoss": 2.6267417442219547,
              "gradNorm": 2.059204979935317
            },
            {
              "step": 30,
              "trainLoss": 2.27163105481994,
              "gradNorm": 2.6300128187690093
            },
            {
              "step": 40,
              "trainLoss": 2.4014502525757133,
              "gradNorm": 3.2649520256964366
            },
            {
              "step": 50,
              "trainLoss": 2.056882027833637,
              "gradNorm": 5.3383782644765745
            },
            {
              "step": 60,
              "trainLoss": 2.2297847757237235,
              "gradNorm": 1.9128870688744615
            },
            {
              "step": 70,
              "trainLoss": 1.8989004142153927,
              "gradNorm": 3.587921627159876
            },
            {
              "step": 80,
              "trainLoss": 2.0807876451455507,
              "gradNorm": 2.310588993510068
            }
          ],
          "samples": [
            {
              "prompt": "你 会 变 吗",
              "expected": "我 会 学习 和 训练 变得 更 清楚 更 好",
              "output": ""
            },
            {
              "prompt": "你 会 忘 吗",
              "expected": "不 会 我 会 记 你 在 心 里",
              "output": ""
            },
            {
              "prompt": "你 能 陪 我 多久",
              "expected": "我 会 在 这里 陪 你 看 星星 到 明天",
              "output": ""
            },
            {
              "prompt": "你 是 谁 做 的",
              "expected": "我 是 星玥 模型 从 数据 语言 文字 训练 变得 清楚",
              "output": ""
            }
          ],
          "weights": "training/out/finetune-r5-xingyan-v1.2-pro.weights.bin",
          "meta": "training/out/finetune-r5-xingyan-v1.2-pro.weights.meta.json",
          "honesty": "第 5 次连续微调的真实本地实测结果：教学级 TinyLM 缩比模型（全参数 SFT），不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
        }
      ]
    },
    "shenling-yue-v1.2.3": {
      "id": "shenling-yue-v1.2.3",
      "name": "Shenling Yue V1.2.3",
      "baseCheckpoint": "training/out/finetune-r3-shenling-yue-v1.2.3",
      "rounds": [
        {
          "id": "shenling-yue-v1.2.3",
          "name": "Shenling Yue V1.2.3",
          "round": 4,
          "baseCheckpoint": "training/out/finetune-r3-shenling-yue-v1.2.3",
          "method": "round 4 full-parameter continued SFT (all weights updated)",
          "params": 346624,
          "trainPairs": 90,
          "evalPairs": 24,
          "steps": 80,
          "lr": 0.0015,
          "batch": 4,
          "seq": 24,
          "seed": 20261225,
          "elapsedMs": 13467,
          "baseEvalLoss": 2.7536948514962636,
          "tunedEvalLoss": 2.6573469718168505,
          "evalDelta": 0.09634787967941305,
          "evalTokens": 792,
          "history": [
            {
              "step": 1,
              "trainLoss": 1.9383613321752187,
              "gradNorm": 1.4929867225803828
            },
            {
              "step": 10,
              "trainLoss": 2.2476345501824304,
              "gradNorm": 1.655980827743972
            },
            {
              "step": 20,
              "trainLoss": 2.5379221733892665,
              "gradNorm": 2.0916582491962257
            },
            {
              "step": 30,
              "trainLoss": 2.3617915849589637,
              "gradNorm": 1.3928787926838777
            },
            {
              "step": 40,
              "trainLoss": 2.335692728381042,
              "gradNorm": 1.4144580234673363
            },
            {
              "step": 50,
              "trainLoss": 2.1591767774234896,
              "gradNorm": 2.485817789352699
            },
            {
              "step": 60,
              "trainLoss": 1.9370487679280242,
              "gradNorm": 1.3666898865011439
            },
            {
              "step": 70,
              "trainLoss": 2.131113638297459,
              "gradNorm": 2.010745054225402
            },
            {
              "step": 80,
              "trainLoss": 1.8271323248361855,
              "gradNorm": 1.7731255280995257
            }
          ],
          "samples": [
            {
              "prompt": "你 会 变 吗",
              "expected": "我 会 学习 训练 变得 更 清楚 更 好",
              "output": ""
            },
            {
              "prompt": "你 会 忘 吗",
              "expected": "不 会 我 会 记 你 在 心 里",
              "output": ""
            },
            {
              "prompt": "你 能 陪 我 多久",
              "expected": "我 会 在 这里 陪 你 看 星星 到 明天",
              "output": ""
            },
            {
              "prompt": "你 是 谁 做 的",
              "expected": "我 是 星玥 模型 从 数据 语言 文字 学习 来",
              "output": ""
            }
          ],
          "weights": "training/out/finetune-r4-shenling-yue-v1.2.3.weights.bin",
          "meta": "training/out/finetune-r4-shenling-yue-v1.2.3.weights.meta.json",
          "honesty": "第 4 次连续微调的真实本地实测结果：教学级 TinyLM 缩比模型（全参数 SFT），不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
        },
        {
          "id": "shenling-yue-v1.2.3",
          "name": "Shenling Yue V1.2.3",
          "round": 5,
          "baseCheckpoint": "training/out/finetune-r4-shenling-yue-v1.2.3",
          "method": "round 5 full-parameter continued SFT (all weights updated)",
          "params": 346624,
          "trainPairs": 90,
          "evalPairs": 24,
          "steps": 80,
          "lr": 0.0015,
          "batch": 4,
          "seq": 24,
          "seed": 20261226,
          "elapsedMs": 15324,
          "baseEvalLoss": 2.6578176499982926,
          "tunedEvalLoss": 2.668022874452367,
          "evalDelta": -0.010205224454074457,
          "evalTokens": 792,
          "history": [
            {
              "step": 1,
              "trainLoss": 1.9161774878663638,
              "gradNorm": 1.3520975721773596
            },
            {
              "step": 10,
              "trainLoss": 1.9891872046943526,
              "gradNorm": 1.8422696612887044
            },
            {
              "step": 20,
              "trainLoss": 2.37740595852712,
              "gradNorm": 2.735866529095061
            },
            {
              "step": 30,
              "trainLoss": 2.4495906088716173,
              "gradNorm": 1.7744635752359896
            },
            {
              "step": 40,
              "trainLoss": 2.049509267812856,
              "gradNorm": 1.5859615281377166
            },
            {
              "step": 50,
              "trainLoss": 1.8497493590861043,
              "gradNorm": 3.6488320359450785
            },
            {
              "step": 60,
              "trainLoss": 1.9775762213396304,
              "gradNorm": 1.4195812037859368
            },
            {
              "step": 70,
              "trainLoss": 1.6285326528110515,
              "gradNorm": 1.341187651864911
            },
            {
              "step": 80,
              "trainLoss": 1.999363596468512,
              "gradNorm": 1.7581854033212851
            }
          ],
          "samples": [
            {
              "prompt": "你 会 变 吗",
              "expected": "我 会 学习 训练 变得 更 清楚 更 好",
              "output": ""
            },
            {
              "prompt": "你 会 忘 吗",
              "expected": "不 会 我 会 记 你 在 心 里",
              "output": ""
            },
            {
              "prompt": "你 能 陪 我 多久",
              "expected": "我 会 在 这里 陪 你 看 星星 到 明天",
              "output": ""
            },
            {
              "prompt": "你 是 谁 做 的",
              "expected": "我 是 星玥 模型 从 数据 语言 文字 学习 来",
              "output": ""
            }
          ],
          "weights": "training/out/finetune-r5-shenling-yue-v1.2.3.weights.bin",
          "meta": "training/out/finetune-r5-shenling-yue-v1.2.3.weights.meta.json",
          "honesty": "第 5 次连续微调的真实本地实测结果：教学级 TinyLM 缩比模型（全参数 SFT），不是 DeepSeek 上游巨型模型权重，也不代表 888,888,888 兆亿参数本体。"
        }
      ]
    }
  }
};
