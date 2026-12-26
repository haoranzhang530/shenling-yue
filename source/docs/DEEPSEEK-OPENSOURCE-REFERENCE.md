# DeepSeek 开源仓库参考与「本地原生 V2 · 第二弹」对照说明

> 数据快照：2026-12-26，来自 GitHub API `orgs/deepseek-ai/repos`（星标数为当时快照，实时数据以 GitHub 为准）。  
> 本文档只做**公开资料研究与架构参考**，不复制、不打包 DeepSeek 的代码或模型权重；Shenling Yue 的本地引擎是独立实现的开源基座 Qwen2.5-0.5B-Instruct GGUF + llama.cpp 推理。

## 1. DeepSeek 开源仓库全览（按星标排序，共 47 个）

| 仓库 | 星标 | 许可证 | 最近推送 | 简介 |
|---|---:|---|---|---|
| [deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | 300384 | MIT | 2026-12-23 | DeepSeek Harness: Everything is a Plugin. |
| [DeepSeek-V3](https://github.com/deepseek-ai/DeepSeek-V3) | 105064 | MIT | 2025-08-28 | — |
| [DeepSeek-R1](https://github.com/deepseek-ai/DeepSeek-R1) | 92116 | MIT | 2025-06-27 | — |
| [awesome-deepseek-integration](https://github.com/deepseek-ai/awesome-deepseek-integration) | 40272 | CC0-1.0 | 2026-11-13 | Integrate the DeepSeek API into popular software |
| [DeepInfer](https://github.com/deepseek-ai/DeepInfer) | 28240 | Apache-2.0 | 2026-12-16 | DeepInfer: High-performance, large-scale inference framework for DeepSeek models |
| [dsh-superagent-prototype](https://github.com/deepseek-ai/dsh-superagent-prototype) | 25772 | MIT | 2026-11-03 | Towards a More Autonomous Agent System |
| [DeepSeek-Coder](https://github.com/deepseek-ai/DeepSeek-Coder) | 24439 | MIT | 2025-11-11 | DeepSeek Coder: Let the Code Write Itself |
| [DeepSeek-OCR](https://github.com/deepseek-ai/DeepSeek-OCR) | 24278 | MIT | 2026-01-27 | Contexts Optical Compression |
| [Janus](https://github.com/deepseek-ai/Janus) | 17772 | MIT | 2025-02-01 | Janus-Series: Unified Multimodal Understanding and Generation Models |
| [FlashMLA](https://github.com/deepseek-ai/FlashMLA) | 13384 | MIT | 2026-12-02 | FlashMLA: Efficient Multi-head Latent Attention Kernels |
| [3FS](https://github.com/deepseek-ai/3FS) | 12815 | MIT | 2026-12-25 | A high-performance distributed file system designed to address the challenges of AI training and inference workloads. |
| [DeepEP](https://github.com/deepseek-ai/DeepEP) | 10555 | MIT | 2026-12-14 | DeepEP: an efficient expert-parallel communication library |
| [DeepGEMM](https://github.com/deepseek-ai/DeepGEMM) | 9299 | MIT | 2026-11-26 | DeepGEMM: clean and efficient BLAS kernel library on GPU |
| [open-infra-index](https://github.com/deepseek-ai/open-infra-index) | 8150 | CC0-1.0 | 2025-05-15 | Production-tested AI infrastructure tools for efficient AGI development and community-driven innovation |
| [DeepSpec](https://github.com/deepseek-ai/DeepSpec) | 7374 | MIT | 2026-07-09 | DeepSpec: a full-stack codebase for training and evaluating speculative decoding algorithms |
| [DeepSeek-LLM](https://github.com/deepseek-ai/DeepSeek-LLM) | 7277 | MIT | 2024-02-04 | DeepSeek LLM: Let there be answers |
| [DeepSeek-Coder-V2](https://github.com/deepseek-ai/DeepSeek-Coder-V2) | 7040 | MIT | 2025-11-11 | DeepSeek-Coder-V2: Breaking the Barrier of Closed-Source Models in Code Intelligence |
| [awesome-deepseek-agent](https://github.com/deepseek-ai/awesome-deepseek-agent) | 6566 | — | 2026-09-17 | — |
| [chat-demo](https://github.com/deepseek-ai/chat-demo) | 5873 | MIT | 2026-11-24 | Chat Demo |
| [DeepSeek-VL2](https://github.com/deepseek-ai/DeepSeek-VL2) | 5425 | MIT | 2025-02-26 | DeepSeek-VL2: Mixture-of-Experts Vision-Language Models for Advanced Multimodal Understanding |
| [DeepSeek-V2](https://github.com/deepseek-ai/DeepSeek-V2) | 5055 | MIT | 2024-09-25 | DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model |
| [smallpond](https://github.com/deepseek-ai/smallpond) | 5050 | MIT | 2025-03-05 | A lightweight data processing framework built on DuckDB and 3FS. |
| [Engram](https://github.com/deepseek-ai/Engram) | 4904 | Apache-2.0 | 2026-01-14 | Conditional Memory via Scalable Lookup: A New Axis of Sparsity for Large Language Models |
| [DeepSeek-VL](https://github.com/deepseek-ai/DeepSeek-VL) | 4193 | MIT | 2024-04-24 | DeepSeek-VL: Towards Real-World Vision-Language Understanding |
| [DeepSeek-OCR-2](https://github.com/deepseek-ai/DeepSeek-OCR-2) | 3768 | Apache-2.0 | 2026-02-03 | Visual Causal Flow |
| [DeepSeek-Math](https://github.com/deepseek-ai/DeepSeek-Math) | 3530 | MIT | 2024-04-15 | DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models |
| [deepseek-recipe](https://github.com/deepseek-ai/deepseek-recipe) | 3069 | MIT | 2026-10-19 | — |
| [DualPipe](https://github.com/deepseek-ai/DualPipe) | 3051 | MIT | 2026-01-14 | A bidirectional pipeline parallelism algorithm for computation-communication overlap in DeepSeek V3/R1 training. |
| [DreamCraft3D](https://github.com/deepseek-ai/DreamCraft3D) | 3047 | MIT | 2025-04-22 | [ICLR 2024] Official implementation of DreamCraft3D: Hierarchical 3D Generation with Bootstrapped Diffusion Prior |
| [TileKernels](https://github.com/deepseek-ai/TileKernels) | 2134 | MIT | 2026-11-27 | A kernel library written in tilelang |
| [DeepSeek-MoE](https://github.com/deepseek-ai/DeepSeek-MoE) | 2011 | MIT | 2024-01-16 | DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models |
| [DeepSeek-V3.2-Exp](https://github.com/deepseek-ai/DeepSeek-V3.2-Exp) | 1689 | MIT | 2025-11-18 | — |
| [DeepSeek-Math-V2](https://github.com/deepseek-ai/DeepSeek-Math-V2) | 1632 | Apache-2.0 | 2025-12-01 | — |
| [EPLB](https://github.com/deepseek-ai/EPLB) | 1500 | MIT | 2025-03-24 | Expert Parallelism Load Balancer |
| [DeepSeek-Prover-V2](https://github.com/deepseek-ai/DeepSeek-Prover-V2) | 1344 | NOASSERTION | 2025-07-18 | — |
| [profile-data](https://github.com/deepseek-ai/profile-data) | 1216 | — | 2025-03-21 | Analyze computation-communication overlap in V3/R1. |
| [awesome-deepseek-coder](https://github.com/deepseek-ai/awesome-deepseek-coder) | 848 | — | 2025-11-11 | A curated list of open-source projects related to DeepSeek Coder |
| [ESFT](https://github.com/deepseek-ai/ESFT) | 762 | MIT | 2025-05-22 | Expert Specialized Fine-Tuning |
| [DeepGEMM-Ascend](https://github.com/deepseek-ai/DeepGEMM-Ascend) | 697 | MIT | 2026-11-26 | DeepGEMM-Ascend: clean and efficient matrix multiplication kernel library for Huawei Ascend NPUs |
| [DeepSeek-Prover-V1.5](https://github.com/deepseek-ai/DeepSeek-Prover-V1.5) | 600 | MIT | 2024-08-16 | — |
| [DeepSelect](https://github.com/deepseek-ai/DeepSelect) | 579 | MIT | 2026-11-26 | DeepSelect: TopK kernels for DeepSeek Sparse Attention (DSA) and Samplers |
| [LPLB](https://github.com/deepseek-ai/LPLB) | 557 | MIT | 2025-11-19 | An early research stage expert-parallel load balancer for MoE models based on linear programming. |
| [DeepJIT](https://github.com/deepseek-ai/DeepJIT) | 507 | MIT | 2026-12-22 | A lightweight library for xPU kernel JIT compilation |
| [DeepEP-Ascend](https://github.com/deepseek-ai/DeepEP-Ascend) | 392 | — | 2026-12-23 | A high-performance communication library for machine learning training and inference on Huawei Ascend NPUs. |
| [dsh-libreoffice-kit](https://github.com/deepseek-ai/dsh-libreoffice-kit) | 256 | MPL-2.0 | 2026-12-01 | An internal component used by DeepSeek Harness |
| [clangd-ascend](https://github.com/deepseek-ai/clangd-ascend) | 45 | NOASSERTION | 2026-09-29 | Clangd for Ascend for Code Lint & Code Completion |
| [dsh-node-addon-require-builtin](https://github.com/deepseek-ai/dsh-node-addon-require-builtin) | 31 | MIT | 2026-10-12 | An internal component used by DeepSeek Harness |

## 2. 核心项目能力拆解

| 方向 | 代表仓库 | 公开要点 | 本项目的参考方式 | 如实边界 |
|---|---|---|---|---|
| 旗舰语言模型 | DeepSeek-V3 / V3.2-Exp / R1 / V2 | MoE 稀疏激活、MLA 多头潜在注意力、FP8 混合精度、多 token 预测、无辅助损失负载均衡、RL 推理（R1）；MIT 代码/部分权重开放 | 借鉴“稀疏激活 / 多头潜在注意力 / 训练通信重叠 / 推理吞吐优先”的工程思想写进架构对照文档与训练场讲解 | 本机没有训练/运行 671B 级权重；本地引擎是 0.5B 开源 Qwen 基座；888,888,888 兆亿参数为名义规格未实例化 |
| 推理内核 | DeepInfer / FlashMLA / DeepGEMM / DeepSelect / TileKernels / DeepJIT | 高性能推理框架、MLA 解码内核、GPU BLAS、TopK/Sampler 内核、TileLang 内核与 JIT | 学习其“算子/调度/KV cache/预填充-解码分离”的分层思路，整理成本地引擎 V2 的延迟与上下文策略设计 | 无 NVIDIA GPU、无 CUDA/ROCm 编译环境；本地使用 llama.cpp CPU 推理，不宣称有 MLA/FP8 内核 |
| 通信与并行 | DeepEP / DeepEP-Ascend / DualPipe / EPLB / LPLB | 专家并行通信库、双向流水并行、专家负载均衡 | 参考其“计算-通信重叠、负载均衡、批处理”的工程拆解，写入文档与长期路线 | 单机 CPU 环境无多卡/RDMA；不实现也不伪造分布式训练 |
| 存储与数据 | 3FS / smallpond | 面向 AI 训练推理的高性能分布式文件系统；基于 DuckDB + 3FS 的轻量数据处理 | 参考“数据与计算分离、校验与备份”的思想；本项目提供 `maintenance/` 本地备份/恢复/校验与 `sync_data` 单机存储 | 没有部署 3FS；不把它说成已接入 |
| 多模态 | Janus / DeepSeek-VL / VL2 / DeepSeek-OCR / OCR-2 | 统一多模态理解与生成、MoE 视觉语言、光学压缩 OCR | 在模型页/训练场保留图文声多模态教学（Omni-Lite 7,750 可训练参数）与诚实说明 | 本地原生引擎只支持文字；图像输入明确返回 `local_vision_unsupported`，不偷偷上云 |
| 代码与数学 | DeepSeek-Coder / Coder-V2 / Math / Math-V2 / Prover-V2 / ESFT | 代码智能、数学推理、专家特化微调 | 学习“专项数据 + 严格留出评估 + 可复现报告”的方法，用于本项目 `training/` 的 r3/r4/r5 连续微调与评估 | 教学级 TinyLM 缩比模型，非 7B/671B 级代码/数学大模型 |
| 推理加速与研究 | DeepSpec / Engram / profile-data | 投机解码训练评估、条件记忆稀疏、计算通信重叠分析 | 在 `training/native_v2_bench.py` 中建立真实延迟/上下文策略基准，不虚构加速数字 | 未实现投机解码/Engram；V2 只做真实可测的上下文策略与流式生成 |
| 智能体与生态 | deepseek-harness / dsh-superagent-prototype / chat-demo / awesome-deepseek-* | 插件化 Agent Harness、自治 Agent 原型、聊天示例与集成清单 | 参考“插件化、工具调用、外部系统集成”的边界设计；本项目 `server.py` 提供 OpenAI 兼容 `/v1` 与 API 开放平台，本地 V2 只做文本生成 | 本项目的 Agent 房间/任务系统由宿主环境提供，不冒充 DeepSeek Harness 实现 |


## 3. 本地原生 V2（第二弹）实况

- **基座**：`Qwen2.5-0.5B-Instruct` GGUF Q4_K_M（494,032,768 参数，约 469 MB），由本机 `llama.cpp` 的 `llama-simple` 执行真实自回归生成；不是 DeepSeek 权重。
- **V2 引擎改动**（`training/local_native_infer.py`，`engine_version: v2`）：
  1. **短 system 多轮上下文**：普通聊天保留最近至多 4 条 user/assistant 消息（每条 ≤800 字，历史总量 ≤1600 字），不再只记最后一句；
  2. **超长 system 隔离**：>1,200 字的 agent 系统提示（DSH 等框架常见 3 万字级）整段忽略，只带最后一条 user，避免 0.5B 模型被淹没后逐字复读身份说明；
  3. **可观测字段**：返回 `engine_version`、`context_policy`（multi-turn / single-turn / long-system-last-user）、`history_messages`、`long_system_ignored`、`elapsed_ms`；
  4. **流式兼容**：SSE 逐 token 输出与非流式响应字段一致，HTTP / SSH 代理与隧道协议保持兼容。
- **实况数据**：`training/out/native-v2-report.json` 与官网/本机模型实况页 `model-status.html` 展示本机真实测得的延迟、上下文策略与输出样本；数据由 `training/native_v2_bench.py` 现场跑出，可复现。
- **如实边界**：V2 仍是 0.5B 开源模型的教学级本地部署，不是 DeepSeek-V3/R1，也不是 888,888,888 兆亿参数自研模型；不支持图像/语音；真实通用对话质量有限，需要更强的本地模型或按量计费的上游大模型。

