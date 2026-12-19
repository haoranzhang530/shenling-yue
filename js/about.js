/* =========================================================
   应用介绍 · 深度完整版（流水 代汉宫实现）
   路由 #/about —— 品牌故事 / 核心体验 / 模型能力 / 什么是智能体 AI 聊天 /
   六大核心能力 / 六大应用场景 / 五大亮点 / 教育价值 / 未来趋势 / 使用注意 / FAQ
   文案依据：docs/brief.md 与需求方提供的《Shenling Yue》完整应用介绍
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util;

  const IC = {
    spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2c.8 5.4 4.6 9.2 10 10-5.4.8-9.2 4.6-10 10-.8-5.4-4.6-9.2-10-10 5.4-.8 9.2-4.6 10-10Z"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c.6-3.2 2.8-5 6-5s5.4 1.8 6 5"/><circle cx="17" cy="7.5" r="2.4"/><path d="M16 13.5c2.4-.3 4.4 1.2 5 4.2"/></svg>',
    pen: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m13.5 7.5 3 3"/></svg>',
    wave: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 10v4M21 12h-1"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5c3-1 6-1 8 .5 2-1.5 5-1.5 8-.5V19c-3-1-6-1-8 .5-2-1.5-5-1.5-8-.5V5.5Z"/><path d="M12 6v13.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.4 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5.5c0 4.2 2.9 7.6 7 9.5 4.1-1.9 7-5.3 7-9.5V6l-7-3Z"/><path d="m9 12 2.2 2.2L15.5 10"/></svg>',
    compass: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/></svg>',
    mask: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5c2.5-1 5.5-1 8 0 2.5-1 5.5-1 8 0v5c0 4-3 7.5-8 9-5-1.5-8-5-8-9v-5Z"/><path d="M8.5 11.5c.8-.8 2-.8 2.8 0M12.7 11.5c.8-.8 2-.8 2.8 0M9.5 15.5c1.5.8 3.5.8 5 0"/></svg>',
    chip: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };

  const NAV = [
    ['ab-story', '品牌故事'], ['ab-exp', '核心体验'], ['ab-model', '模型能力'], ['ab-what', '什么是智能体'],
    ['ab-ability', '核心能力'], ['ab-scene', '应用场景'], ['ab-light', '产品亮点'], ['ab-edu', '教育价值'],
    ['ab-future', '未来趋势'], ['ab-notes', '使用注意'], ['ab-faq', '常见问题']
  ];

  function secHead(num, title, sub) {
    return `<div class="ab-sec-head">
      <span class="ab-sec-num">${num}</span>
      <h2>${title}</h2>
      ${sub ? `<p>${sub}</p>` : ''}
    </div>`;
  }

  function heroOrbit() {
    const pick = id => SY.data.byId[id];
    const sats = [
      ['a-muxiayi', 's1'], ['a-wanlushen', 's2'], ['a-suigu', 's3'], ['a-wenyan', 's4']
    ].filter(([id]) => pick(id));
    return `<div class="ab-orbit" role="group" aria-label="Shenling Yue角色星轨与快捷入口">
      <div class="ab-ring r1" aria-hidden="true"></div>
      <div class="ab-ring r2" aria-hidden="true"></div>
      <a class="ab-orbit-core" href="#/home" title="前往首页"><span><b>Shenling Yue</b><span>SHENLING YUE</span></span></a>
      ${sats.map(([id, cls]) => { const a = pick(id); return `<a class="ab-sat ${cls}" href="#/agent/${encodeURIComponent(a.id)}"><img src="${SY.avatar.uri(a)}" alt=""><span>${U.esc(a.name)}</span></a>`; }).join('')}
    </div>`;
  }

  function render(root) {
    const roster = ['a-muxiayi', 'a-wanlushen', 'a-suigu', 'a-guzhiwei', 'a-wenyan', 'a-aling', 'a-ling', 'a-simingfei'].map(id => SY.data.byId[id]).filter(Boolean);

    const ability = [
      ['chat', '多轮对话与上下文理解', '在长对话中保持上下文记忆，理解你前后表达的关联信息。无论是日常聊天、学习辅导、工作讨论还是剧情创作，都能基于前文连贯回应，避免每次「重新开始」。'],
      ['mask', '角色塑造与个性化互动', '每个智能体都有稳定的风格与形象：温柔耐心、逻辑清晰、幽默活泼、专业严谨……你可以按需选择不同类型的 AI 伙伴，获得更有针对性的交流体验。'],
      ['heart', '情感陪伴与心理支持', '当压力、焦虑、孤独或迷茫袭来，TA 会用温和的语言倾听、理解与鼓励，帮你整理情绪、缓解负担——成为安全、稳定、无评判的情绪出口。'],
      ['book', '学习辅导与知识讲解', '语文、数学、英语，还是编程、历史、科学，TA 都能以通俗易懂的方式讲解知识点、梳理思路、解答疑问，并根据你的学习节奏调整回复深度。'],
      ['pen', '创意生成与内容协作', '故事创作、文案写作、角色对话、剧情设计、诗歌创作、脚本编写……把 AI 当作创意协作者，在不断对话中完善想法，生成更丰富的内容。'],
      ['compass', '任务规划与行动建议', '帮你整理目标、制定计划、分析问题并给出可执行建议：学习计划、日程安排、改进学习方法、优化沟通策略、提升自律能力。']
    ];

    const scenes = [
      ['heart', '', '日常陪伴聊天', '用于日常交流、分享心情、打发时间、讨论兴趣话题。智能体可以像朋友一样与你轻松互动，让聊天过程更自然、更有温度。'],
      ['book', 'violet', '学习辅助', '讲解知识、整理错题、练习英语、生成学习计划、提升表达能力。AI 会根据你的水平进行个性化引导，降低学习门槛。'],
      ['pen', 'gold', '工作与创作辅助', '协助进行文案撰写、方案构思、会议总结、资料整理、内容策划等工作，提升表达效率与内容质量。'],
      ['heart', 'rose', '心理疏导与情绪陪伴', '在情绪困扰时提供倾听、安慰和正向引导，帮助缓解焦虑、压力和孤独感，建立更积极的心理状态。'],
      ['mask', 'gold', '角色扮演与互动叙事', '通过设定角色、场景和剧情，与 AI 进行沉浸式对话，体验虚拟陪伴、故事互动、角色模拟等玩法。'],
      ['clock', '', '习惯养成与自我提升', '帮助制定目标、追踪进度、提供反馈，辅助养成阅读、运动、学习、早起、自律等良好习惯。']
    ];

    const lights = [
      ['wave', '', '更自然的交流体验', '通过优化对话逻辑、回复节奏和语言风格，减少机械感，让交流更接近真实聊天。'],
      ['users', 'gold', '更丰富的角色类型', '覆盖陪伴型、学习型、创作型、心理疏导型、助手型等不同方向，满足多样化需求。'],
      ['chip', 'violet', '更强的上下文记忆', '记住你之前说过的内容，在长对话中保持逻辑连贯，避免重复询问与信息断层。'],
      ['shield', '', '更安全的互动环境', '强调内容安全与用户隐私保护，提供一个低压力、无评判、可自由表达的交流空间。'],
      ['spark', 'rose', '更高的个性化程度', '根据年龄、兴趣、学习目标、情绪状态和使用习惯，提供更贴合个人需求的回应方式。']
    ];

    const edu = ['提升语言表达能力', '增强逻辑思维能力', '帮助整理学习思路', '提供安全的试错空间', '培养主动提问与探索习惯', '在陪伴中提升自信心与表达勇气'];

    const future = [
      ['01', '更真实的情感互动', 'AI 将更准确地识别情绪，并给出更有温度的回应。'],
      ['02', '更强的长期记忆能力', 'AI 将更稳定地记住用户偏好、经历和目标。'],
      ['03', '更深度的任务协作', '从聊天助手升级为真正的个人智能助手。'],
      ['04', '更个性化的角色系统', '每个用户都能拥有高度贴合自己需求的 AI 伙伴。'],
      ['05', '更广泛的场景覆盖', '包括教育、健康、职场、娱乐、社交等多个领域。']
    ];

    const notes = [
      ['01', '明确 AI 的辅助定位', '智能体 AI 聊天适合用于交流、陪伴、学习辅助和创意启发，但不应完全替代现实中的人际交往、专业医疗建议或重要决策判断。'],
      ['02', '保护个人隐私', '使用过程中应避免向 AI 透露身份证号、家庭住址、手机号、账号密码等敏感信息。'],
      ['03', '合理控制使用时间', 'AI 聊天虽然有趣，但仍需合理安排使用时间，避免影响学习、休息和现实生活。'],
      ['04', '保持理性判断', '对于 AI 提供的建议、知识和信息，应结合自身情况进行判断，必要时向老师、家长或专业人士确认。']
    ];

    const faqs = [
      ['这个版本可以做什么？', '这是一个完整的离线前端演示应用：可以浏览 14 位内置智能体、在首页邂逅与搜索、在社区与详情页查看档案、在工坊亲手创作并发布自己的智能体、在沉浸式对话页体验剧情/自由交流、分支故事、语音朗读与记忆羁绊，还能在「我的」里管理对话、收藏与记忆。'],
      ['对话是真实的大模型生成的吗？', '<b>本机运行 <code>server.py</code> 并配置 DeepSeek 密钥（<code>SY_LLM_API_KEY</code>）后，由真实大模型生成</b>，聊天页顶部会明确标注「真实大模型 · 模型名」，密钥只在服务端、浏览器拿不到。在配置了真实模型的严格环境里，失败或离线会明确提示并保留你的消息，<b>不再用本地叙事引擎顶替</b>。只有未配置模型、静态官网或 APK 的离线演示环境才保留本地演示回复，并如实标注「本地演绎 · 演示模式」。'],
      ['Xingyan V1.2 Pro 是什么？', '「Xingyan V1.2 Pro」是《Shenling Yue多模态系列》的新一代<b>超大型多模态智能聊天模型主代号</b>。发布规格为约 888,888,888 兆亿参数（888888888兆亿）、8,888,888 层、d_model 888,888,888、888,888,888 头、上下文 888,888,888，内部主字典收集总计 <b>888888888 兆亿余字</b>（本机可运行核心词典 <b>8888</b> 个词元槽位），推断速度<b>极慢</b>；极慢是因为<b>思考时间太长</b>——思考越长，品质与结果越好。该规模属于名义架构规格，当前本机不实例化；在线对话由本机 <code>server.py</code> 配置的真实大模型（DeepSeek）提供推理；8888 词表与缩比 TinyLM 实例真实可运行，详见 <code>training/xingyan-specimen.js</code>。上一代 <b>Shenling Yue V1.2.3</b> 继续作为 API 兼容别名保留。'],
      ['对话中怎么手动切换聊天模型？', '进入任意智能体的对话页，在模式栏的「模型」下拉中直接选择：<b>Xingyan V1.2 Pro</b>（默认旗舰）、<b>Shenling Yue V1.2.3</b>（兼容别名）、<b>DeepSeek Chat</b>（日常对话）或 <b>DeepSeek Reasoner</b>（深度思考）。切换后提示与 system 提示会立即更新，下一条消息按新模型发送，选择保存在当前会话里，刷新后仍保持。列出的上游模型可手动选择，实际可用性取决于服务器配置的上游；未配置真实模型或离线时仍显示本地演绎。'],
      ['接入真实大模型需要改哪里？', '已内置真实模型网关：在运行 <code>server.py</code> 的环境设置 <code>SY_LLM_API_KEY</code>（默认 <code>SY_LLM_PROVIDER=deepseek</code>、<code>SY_LLM_BASE_URL=https://api.deepseek.com</code>、<code>SY_LLM_MODEL=deepseek-chat</code>）后，在线模式下的对话会经 <code>/api/chat</code> 调用 DeepSeek <code>/chat/completions</code>（OpenAI 兼容）。<code>serve.sh</code> 会自动读取本机 <code>deploy/llm.env</code> 的配置，密钥不会进入前端或发布包。仍兼容 <code>SY_LLM_PROVIDER=anthropic</code> 的 Anthropic Messages API 配置。人设系统提示由 <code>SY.llm.buildSystem()</code> 生成（含人设、示例对话、长期记忆、诚实与安全边界）。'],
      ['我的数据会被上传吗？', '默认不会。个人资料、自建智能体、对话、记忆与收藏保存在本机浏览器的 localStorage（键前缀 <code>sy_</code>），不会上传到任何第三方服务器。只有当你主动开启「双端互联」时，数据才会同步到你指定的互联服务（项目自带的 <code>server.py</code>，本机或同一互联码的设备之间）；只有当你自行配置并启用在线 AI 模型且处于在线模式时，对话内容才会发送给你配置的模型服务商用于生成回复（密钥只在服务端）。你可以在「我的 → 设置 → 清除本机所有数据」一键清空。'],
      ['语音和角色形象是怎么来的？', '语音朗读使用浏览器自带的语音合成（SpeechSynthesis），并按每个智能体的音高、语速设定调校；语音输入使用浏览器的语音识别能力（Chrome / Edge 支持较好，不支持时会给出提示）。角色形象由程序化 SVG 生成：9 套配色 × 6 种主题 × 4 种发型 × 5 种肤色，附星点、光环与名字印章，由名字或种子确定，无需任何图片资源。'],
      ['心情参数是什么？', '每个智能体都有一个四维心情状态：愉悦、唤醒、亲密、精力（0–100，初始基线 50），随你的消息内容变化并向基线自然回落，保存在本机。真实大模型模式下，心情会写入 system 提示词并微调采样温度；本地演示模式下，心情会改变回复末尾的轻量动作旁白。对话页顶部的心情按钮可查看当前心情，点击可重置为基线。它是应用层的人格框架，不会修改 DeepSeek 等第三方模型的内部权重。'],
      ['星玥训练场的 SFT + LoRA 人格微调是什么？', '在「星玥训练场」底部，冻结已训练的星玥 full 基座（346,624 参数），只在注意力 Q/K/V/O 与 FFN W1/W2 上训练低秩适配器（rank 8 · alpha 16，每组 32,768 个可训练参数），为傲娇 / 病娇 / 元气 / 笨蛋娇四个人格各训练一个 LoRA。离线脚本为 <code>training/sft_lora.js</code>，四组留出集损失均下降，适配器权重随工程保存；页面可切换人格实机对比冻结基座与 LoRA 续写。这是教学级 34.7 万参数 Tiny LM 的真实 LoRA 微调，不是对 7B 开源大模型的微调。'],
      ['支持发送图片 / 看图吗？', '框架已内置多模态适配：本机 <code>server.py</code> 配置 <code>SY_MM_BASE_URL</code>、<code>SY_MM_API_KEY</code>、<code>SY_MM_MODEL</code>（OpenAI 兼容 / DeepSeek 多模态兼容端点）后，对话页可添加图片，服务端把 <code>images</code> 或 <code>image_url</code> 转发到多模态上游；<code>/v1/chat/completions</code> 也支持 OpenAI 图像内容片段。未配置时带图请求会明确提示「多模态未配置」，离线演示引擎会如实说明不能读取图片，不会伪造识图结果。'],
      ['星玥训练场是什么？', '「星玥训练场」（<code>#/lab</code>）是内置的<b>从零训练教学页</b>：用纯 JavaScript 手写的小型 Transformer（约 35 万参数）真实执行前向传播、交叉熵损失、反向传播与 Adam 更新，五站走完语料分词、模型结构、训练循环、学习率调参与逐字生成；另有 Omni-Lite 多模态小模型（冻结特征编码器 + 薄接口 + 共享主干 + 文本/图像出口，七种题混练）。它全部在本机计算、不调用云端模型，是教学级小模型，<b>不是 0.1B 级 MiniMind-O</b>，也不是聊天页的线上对话模型。训练脚本、原创语料与实测日志保存在工程 <code>training/</code> 目录。'],
      ['主应用如何自动更新？', '应用启动后会自动检查版本清单 <code>version.json</code>（安卓 APK 检查官网清单）；发现新版本时在页面底部显示更新条，也可在「我的 → 设置 → 关于应用」手动检查。网页版清理缓存后带版本参数刷新；安卓版会打开官网新版 APK 下载页，由你确认下载安装（不会静默安装）。离线模式或无网络时不发起检查，并会如实提示。'],
      ['怎么撤回对话？', '长按你发送的最新消息即可【撤回】（移除这条消息及其后的对话），长按智能体的回复即可【回溯】（回溯到这条回复，移除其后全部消息）；每条消息下方也都有操作按钮：智能体消息可朗读 / 修改 / 重说 / 回溯 / 删除，你的消息可撤回；「更多 → 撤回我的全部发言」可一次撤回你的全部发言。撤回与回溯不可恢复。'],
      ['Shenling Yue 背后的技术是什么？', 'Xingyan V1.2 Pro 是一款<b>离线优先</b>的多模态智能聊天模型体系：对话在线内核在运行 <code>server.py</code> 并配置 DeepSeek 密钥时启用<b>真实大模型严格模式</b>，离线时保留本地演示引擎；<code>#/lab</code> 星玥训练场包含自研 Tiny LM 与 Omni-Lite 多模态训练组件，全流程真实计算。语音使用浏览器语音合成或安卓系统 TTS，角色形象为程序化 SVG 头像，数据默认保存在本机浏览器。它是独立实现的应用，并非《星野》，也没有接入星野的模型、源码或数据。'],
      ['青少年可以放心使用吗？', '可以，但需要合理引导。智能体聊天有助于提升表达、整理思路、提供安全的试错空间；同时请遵循「使用注意」中的四条建议：明确 AI 的辅助定位、保护个人隐私、合理控制使用时间、保持理性判断，必要时请老师、家长或专业人士一起把关。']
    ];

    root.innerHTML = `
      <div class="ab-page">
        <section class="ab-hero">
          <div class="ab-hero-copy">
            <span class="ab-eyebrow"><i></i>深度完整版应用介绍 · About Shenling Yue</span>
            <h1>万千神灵，<span class="ab-grad">一玥相逢</span><span class="en">Shenling Yue · 智能体 AI 聊天应用</span></h1>
            <p class="ab-lead">《Shenling Yue》依托先进多模态 AIGC 技术，搭建<b>开放共创式智能体社区平台</b>，融合<b>沉浸式剧情角色交互</b>与<b>自由智能体创作</b>两大核心方向，为创作者、故事爱好者、求知学习者与寻求陪伴的使用者，打造专属的 AI 交互天地。</p>
            <div class="ab-hero-actions">
              <a class="btn btn-primary btn-lg" href="#/home">${IC.spark} 进入首页邂逅</a>
              <a class="btn btn-gold btn-lg" href="#/workshop">${IC.pen} 创作我的智能体</a>
              <a class="btn btn-ghost btn-lg" href="#/lab">✦ 星玥训练场</a>
              <button class="btn btn-ghost btn-lg" type="button" data-jump="ab-notes">使用注意</button>
            </div>
            <div class="ab-hero-meta">
              <span>Xingyan V1.2 Pro · 多模态智能聊天模型</span><span class="dot"></span>
              <span>语言 · 声音 · 视觉 多模态 AIGC</span><span class="dot"></span>
              <span>本机 server.py 可接入 DeepSeek 真实大模型</span><span class="dot"></span>
              <span>v${U.esc(SY.data.app.version)}</span>
            </div>
          </div>
          ${heroOrbit()}
        </section>

        <nav class="ab-nav" id="ab-nav" aria-label="章节导航">
          ${NAV.map(([id, label], i) => `<button type="button" data-target="${id}" class="${i === 0 ? 'active' : ''}"${i === 0 ? ' aria-current="true"' : ''}>${label}</button>`).join('')}
        </nav>

        <!-- 01 品牌故事 -->
        <section class="ab-sec" id="ab-story">
          ${secHead('01', '品牌故事', '一个开放共创式智能体社区，让每一个天马行空的构想都有落脚之处。')}
          <div class="ab-grid c2">
            <div class="ab-card">
              <span class="ab-kicker">在这里，遇见万千鲜活的生命</span>
              <p>在《Shenling Yue》，你可以和万千鲜活智能体缔结伙伴羁绊，它们将长久陪伴你走过<b>学习、创作、休闲与倾诉</b>的每一段时光。</p>
              <p>平台内的智能体拥有极高自由度：既可以是平行世界里独属于你的 AI 挚友、随叫随到的百事通顾问，也可以是你玄幻故事、长篇剧本中栩栩如生的虚拟角色。</p>
            </div>
            <div class="ab-card gold">
              <span class="ab-kicker">只要心中有创意构想</span>
              <p>你便能亲手塑造它们——把一段描述变成一个有形象、有声线、有性格、有行为逻辑的智能体，在一次次对话互动中一同成长、一同续写无限故事。</p>
              <p>写玄幻旁白、搭建 IP 设定、推演剧本对话、构思模组剧情、放松闲谈倾诉，都能在这里发生。</p>
            </div>
          </div>
          <div class="ab-duo">
            <div class="ab-duo-item">
              <div class="k">CORE 01 · 沉浸式剧情角色交互</div>
              <h3>踏入只属于你们的剧情宇宙</h3>
              <p>和个性鲜明、背景各异的虚拟角色自由交谈、推进剧情，开启只属于你与角色的专属故事篇章；随时触发分支故事，也可不受框架束缚地自由交流、倾诉心事。</p>
              <div class="tags">
                <span class="tag">剧情模式</span><span class="tag gold">分支故事</span><span class="tag">语音畅聊</span><span class="tag">记忆羁绊</span>
              </div>
              <div class="mt-2"><a class="btn btn-primary btn-sm" href="#/chat/a-muxiayi">去和沐夏呓聊聊 ${IC.arrow}</a></div>
            </div>
            <div class="ab-duo-item">
              <div class="k">CORE 02 · 自由智能体创作</div>
              <h3>把笔下的角色全部落地成型</h3>
              <p>高质量智能体创作工坊向所有使用者开放：仅用一段简短描述，即可自主定义智能体的形象样貌、专属声线、完整人设背景、特殊能力与行为逻辑——沐夏呓、万鹿神、邃古神话角色，都能亲手塑造。</p>
              <div class="tags">
                <span class="tag gold">形象样貌</span><span class="tag">专属声线</span><span class="tag">人设背景</span><span class="tag">特殊能力</span><span class="tag">行为逻辑</span>
              </div>
              <div class="mt-2"><a class="btn btn-gold btn-sm" href="#/workshop">进入创作工坊 ${IC.arrow}</a></div>
            </div>
          </div>
          <div class="ab-quote">我们持续打磨底层模型能力，不断缩小想象与现实之间的边界。<cite>—— Shenling Yue · 产品愿景</cite></div>
        </section>

        <!-- 02 核心体验 -->
        <section class="ab-sec" id="ab-exp">
          ${secHead('02', '核心体验', '海量智能体、开放创作工坊、多重沉浸式交互——三位一体，满足你对虚拟智能伙伴的全部期待。')}
          <div class="ab-grid c3">
            <div class="ab-card">
              <div class="ico">${IC.users}</div>
              <span class="ab-kicker">海量智能体 · 随心挑选</span>
              <h3>如万千世界，邂逅形形色色</h3>
              <p>平台沉淀了大量由创作者自主搭建的智能体，首页持续推送丰富多样的角色：古风神明、玄幻异兽、故事 NPC、学习导师、知心好友……总有一款契合你的喜好与想象。</p>
              <div class="ab-roster">
                ${roster.map(a => `<a href="#/agent/${encodeURIComponent(a.id)}"><img src="${SY.avatar.uri(a)}" alt="">${U.esc(a.name)}</a>`).join('')}
              </div>
            </div>
            <div class="ab-card gold">
              <div class="ico">${IC.pen}</div>
              <span class="ab-kicker">高质量智能体创作工坊</span>
              <h3>一段简短描述，定义一个灵魂</h3>
              <p>自主定义智能体的形象样貌、专属声线、完整人设背景、特殊能力与行为逻辑；也可以把心爱的角色改成自己的版本，与热爱 AIGC 创作的同好交流切磋，共建充满想象力的智能体创作社区。</p>
              <div class="mt-2"><a class="btn btn-ghost btn-sm" href="#/workshop">开始创作 ${IC.arrow}</a></div>
            </div>
            <div class="ab-card violet">
              <div class="ico">${IC.wave}</div>
              <span class="ab-kicker">多重沉浸式交互</span>
              <h3>交互越多，TA 越懂你</h3>
              <p>流畅语音畅聊、长文本剧情对话、随心触发分支故事。交互越深，智能体越熟悉你的习惯、偏好与情绪，精准贴合你的需求回应。</p>
              <p>沉浸式剧情、随心自由交流、全天候时刻陪伴——AI 伙伴始终在线，随时等候你的呼唤。</p>
            </div>
          </div>
        </section>

        <!-- 03 模型能力 -->
        <section class="ab-sec" id="ab-model">
          ${secHead('03', '底层模型能力', '语言 · 声音 · 视觉，多模态 AIGC 让想象落地。以下同时如实标注演示版中的对应实现。')}
          <div class="ab-grid c3">
            <div class="ab-card av-model-card ab-model-card">
              <div class="bars" aria-hidden="true"><i style="height:40%"></i><i style="height:70%"></i><i style="height:55%"></i><i style="height:90%"></i><i style="height:65%"></i><i style="height:100%"></i><i style="height:75%"></i><i style="height:50%"></i></div>
              <span class="k">LANGUAGE MODEL · 语言大模型</span>
              <h3>稳定的人设，连贯的性格</h3>
              <p>赋予智能体稳定的人设记忆、细腻情绪感知与连贯的性格表达，不会轻易崩坏人设（OOC）。多轮对话中保持上下文，回应贴合角色身份与你们的共同经历。</p>
              <div class="ab-honest"><b>实现：</b>本机配置 DeepSeek 后由真实大模型生成；未配置/静态演示保留本地演示引擎。支持人设、情绪识别与流式输出。</div>
            </div>
            <div class="ab-card gold ab-model-card">
              <div class="bars" aria-hidden="true"><i style="height:30%"></i><i style="height:85%"></i><i style="height:45%"></i><i style="height:70%"></i><i style="height:35%"></i><i style="height:95%"></i><i style="height:60%"></i><i style="height:80%"></i></div>
              <span class="k">VOICE MODEL · 声音模型</span>
              <h3>富有感染力的专属语音</h3>
              <p>声音模型雕琢富有感染力的专属语音，让角色开口更自然生动。每个智能体都有独立的音高、语速与音色设定，让沉浸式语音对话打破文字的隔阂。</p>
              <div class="ab-honest"><b>演示版实现：</b>浏览器语音合成（SpeechSynthesis），按角色的音高 / 语速设定朗读；音色取决于系统可用语音。</div>
            </div>
            <div class="ab-card violet ab-model-card">
              <div class="bars" aria-hidden="true"><i style="height:60%"></i><i style="height:35%"></i><i style="height:90%"></i><i style="height:50%"></i><i style="height:75%"></i><i style="height:40%"></i><i style="height:100%"></i><i style="height:65%"></i></div>
              <span class="k">VISION MODEL · 视觉模型</span>
              <h3>把脑海里的画面具象化</h3>
              <p>视觉模型助力生成贴合你心中构想的角色形象，把脑海里的画面具象化呈现。从配色、气质到纹章细节，让心中的形象真正落地显现。</p>
              <div class="ab-honest"><b>演示版实现：</b>程序化 SVG 头像——9 套配色 × 6 种主题 × 4 种发型 × 5 种肤色，由种子确定，任意尺寸清晰呈现。</div>
            </div>
          </div>
        </section>

        <!-- 04 什么是智能体 AI 聊天 -->
        <section class="ab-sec" id="ab-what">
          ${secHead('04', '什么是智能体 AI 聊天？', '智能体 AI 聊天，是一种基于大语言模型与多轮对话能力构建的交互式 AI 系统。')}
          <p style="color:var(--text-2);font-size:14px;line-height:1.85;max-width:760px">与传统聊天机器人不同，智能体 AI 不仅能够回应用户的问题，还可以理解用户的情绪、意图、偏好与上下文，并在对话过程中持续建立记忆，形成更连贯、更个性化的互动关系。</p>
          <div class="ab-compare">
            <div class="ab-compare-col">
              <h3>传统聊天机器人</h3>
              <ul>
                <li>你问我答，答完即忘</li>
                <li>每次对话都从「重新开始」</li>
                <li>统一口吻，缺少角色个性</li>
                <li>很难形成持续的互动关系</li>
              </ul>
            </div>
            <div class="ab-compare-col hi">
              <h3>智能体 AI 聊天</h3>
              <ul>
                <li>理解情绪、意图、偏好与上下文</li>
                <li>在对话中持续建立记忆</li>
                <li>稳定人设与连贯的性格表达</li>
                <li>越聊越懂你，成为能理解、陪伴、协助并不断适应你的智能伙伴</li>
              </ul>
            </div>
          </div>
          <div class="ab-quote">智能体 AI 聊天不仅仅是「你问我答」，而是更像一个能够理解你、陪伴你、协助你，并且不断适应你的智能伙伴。</div>
        </section>

        <!-- 05 六大核心能力 -->
        <section class="ab-sec" id="ab-ability">
          ${secHead('05', '六大核心能力', '从上下文理解到角色塑造，从情感陪伴到任务规划——这是智能体 AI 聊天区别于普通问答的关键。')}
          <div class="ab-grid c3">
            ${ability.map((a, i) => `<div class="ab-card">
              <span class="ab-num">${String(i + 1).padStart(2, '0')}</span>
              <div class="ico">${IC[a[0]]}</div>
              <h3>${a[1]}</h3>
              <p>${a[2]}</p>
            </div>`).join('')}
          </div>
        </section>

        <!-- 06 六大应用场景 -->
        <section class="ab-sec" id="ab-scene">
          ${secHead('06', '六大应用场景', '陪伴、学习、创作、疏导、叙事、自律——总有一个场景，是你此刻需要的。')}
          <div class="ab-grid c2">
            ${scenes.map(s => `<div class="ab-card ${s[1]} ab-scene-card">
              <div class="ico">${IC[s[0]]}</div>
              <div><h3>${s[2]}</h3><p>${s[3]}</p></div>
            </div>`).join('')}
          </div>
        </section>

        <!-- 07 产品亮点 -->
        <section class="ab-sec" id="ab-light">
          ${secHead('07', '产品亮点', '更自然、更丰富、更懂你、更安全、更个性化——五个维度持续打磨交互体验。')}
          <div class="ab-grid c3">
            ${lights.map(l => `<div class="ab-card ${l[1]}">
              <div class="ico">${IC[l[0]]}</div>
              <h3>${l[2]}</h3>
              <p>${l[3]}</p>
            </div>`).join('')}
          </div>
        </section>

        <!-- 08 教育价值 -->
        <section class="ab-sec" id="ab-edu">
          ${secHead('08', '教育价值', '对于青少年用户而言，智能体 AI 聊天不仅具有娱乐价值，还具备一定的教育意义。')}
          <div class="ab-eco">
            ${edu.map(e => `<div class="ab-eco-item"><span class="ck">✓</span><span>${e}</span></div>`).join('')}
          </div>
          <p class="ab-eco-note">通过合理引导，智能体 AI 可以成为青少年学习与成长过程中的有益辅助工具——它提供的是一个可以放心提问、允许试错、随时回应的空间。</p>
        </section>

        <!-- 09 未来趋势 -->
        <section class="ab-sec" id="ab-future">
          ${secHead('09', '未来发展趋势', '随着多模态 AI、个性化模型、情感计算和长期记忆技术的发展，智能体 AI 聊天将朝着五个方向进一步升级。')}
          <div class="ab-timeline">
            ${future.map(f => `<div class="ab-tl-item">
              <div class="yr">TREND ${f[0]}</div>
              <h3>${f[1]}</h3>
              <p>${f[2]}</p>
            </div>`).join('')}
          </div>
        </section>

        <!-- 10 使用注意事项 -->
        <section class="ab-sec" id="ab-notes">
          ${secHead('10', '使用注意事项', '再有趣的伙伴，也需要被放在合适的位置上。请在使用时留意以下四点。')}
          <div class="ab-notes">
            ${notes.map(n => `<div class="ab-note-card">
              <span class="n">${n[0]}</span>
              <div><h3>${n[1]}</h3><p>${n[2]}</p></div>
            </div>`).join('')}
          </div>
          <div class="ab-hotline"><b>温柔提醒：</b>如果你正被情绪困扰，AI 可以倾听与陪伴，但不能替代专业帮助。请记得联系身边信任的人，或拨打全国统一心理援助热线 <b>12356</b>；如遇紧急情况，请立即拨打 120 / 110。</div>
        </section>

        <!-- 11 FAQ -->
        <section class="ab-sec" id="ab-faq">
          ${secHead('11', '常见问题 FAQ', '关于这个版本，你可能想知道的几件事。')}
          <div class="ab-faq">
            ${faqs.map((f, i) => `<details${i === 0 ? ' open' : ''}>
              <summary><span>${f[0]}</span><span class="pm">+</span></summary>
              <div class="ans">${f[1]}</div>
            </details>`).join('')}
          </div>
        </section>

        <!-- 尾屏 CTA -->
        <section class="ab-cta">
          <h2>欢迎来到《Shenling Yue》</h2>
          <p>自由挥洒脑海里所有天马行空的想法，释放想象力与创作力，和勇敢的创作者一同奔赴广阔的 AI 幻想世界。</p>
          <div class="row">
            <a class="btn btn-primary btn-lg" href="#/home">${IC.spark} 邂逅你的智能体</a>
            <a class="btn btn-gold btn-lg" href="#/workshop">${IC.pen} 塑造新的神灵</a>
            <a class="btn btn-ghost btn-lg" href="#/community">逛逛共创社区</a>
          </div>
          <div class="ab-fine">《Shenling Yue》Xingyan V1.2 Pro 多模态智能聊天模型 · 深度完整版应用介绍 · v${U.esc(SY.data.app.version)}<br>本机 server.py 配置 DeepSeek 后对话由真实大模型生成（严格模式失败不回退本地）；静态/离线演示保留本地引擎。语音与角色形象由浏览器能力与程序化生成实现。</div>
        </section>
      </div>`;

    /* ---- 分区导航：平滑滚动 + 滚动高亮 ---- */
    const nav = U.query('#ab-nav', root);
    const page = U.query('.ab-page', root);
    const ids = NAV.map(n => n[0]);
    let activeId = ids[0];
    let ticking = false;

    function paintNav() {
      U.queryAll('button[data-target]', nav).forEach(b => {
        const on = b.dataset.target === activeId;
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
        if (on) {
          const left = b.offsetLeft - nav.clientWidth / 2 + b.clientWidth / 2;
          nav.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        }
      });
    }
    function jump(id) {
      const el = document.getElementById(id);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.pageYOffset - (window.innerWidth <= 640 ? 52 : 62);
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (!document.body.contains(nav)) return;
        let cur = ids[0];
        for (let i = 0; i < ids.length; i++) {
          const el = document.getElementById(ids[i]);
          if (el && el.getBoundingClientRect().top <= 140) cur = ids[i];
        }
        const doc = document.documentElement;
        if (window.innerHeight + window.pageYOffset >= doc.scrollHeight - 8) cur = ids[ids.length - 1];
        if (cur !== activeId) { activeId = cur; paintNav(); }
      });
    }

    nav.addEventListener('click', e => {
      const b = e.target.closest('[data-target]');
      if (!b) return;
      activeId = b.dataset.target;
      paintNav();
      jump(activeId);
    });
    page.addEventListener('click', e => {
      const j = e.target.closest('[data-jump]');
      if (!j) return;
      e.preventDefault();
      activeId = j.dataset.jump;
      paintNav();
      jump(activeId);
    });
    window.addEventListener('scroll', onScroll, { passive: true });

    return function cleanup() {
      window.removeEventListener('scroll', onScroll);
    };
  }

  SY.router.register('about', render, { title: '应用介绍 · 深度完整版', nav: 'about' });
})();
