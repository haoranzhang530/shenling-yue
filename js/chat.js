/* =========================================================
   沉浸式对话（流水 代关山实现）
   路由 #/chat/:id —— 全屏沉浸布局
   - 真实大模型优先：由 server.py /api/chat 转发 DeepSeek（OpenAI 兼容）生成回复
   - 情绪识别、记忆提取与引用、剧情分支、自由交流、流式输出
   - 语音朗读（SY.voice）+ 语音输入（Web Speech Recognition，若浏览器支持）
   - 会话持久化、羁绊等级、记忆抽屉
   ※ 严格模式（配置真实模型）下失败/离线会明确提示，不再用本地模拟回复顶替
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;

  /* =========================================================
     图标
     ========================================================= */
  const IC = {
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    memory: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h11a2 2 0 0 1 2 2V20l-6.5-3.2L5 20V4.5Z"/><path d="M9 9h6M9 12.5h4"/></svg>',
    sound: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4Z"/><path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3.4 11.2 20.5 3.8c.6-.3 1.2.3.9.9l-7.4 17.1c-.3.6-1.1.6-1.4 0l-2.5-5.6a.8.8 0 0 0-.4-.4L3.4 12.6c-.6-.3-.6-1.1 0-1.4Z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4M4 13a8 8 0 0 0 14.6 4"/><path d="M20 4.5V11h-6M4 19.5V13h6"/></svg>',
    read: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    story: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h10a2 2 0 0 1 2 2V20l-6-3-6 3V6.5a2 2 0 0 1 2-2Z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 4v-15Z"/></svg>',
    music: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>'
  };

  /* =========================================================
     文本与识别工具
     ========================================================= */
  const RX = {
    crisis: /自杀|不想活|想死|活着没意思|结束生命|伤害自己|自残|轻生/,
    sad: /难过|伤心|想哭|哭了|委屈|心累|失落|孤独|寂寞|崩溃|绝望|不开心|心情不好|心情差|低落|难受|痛苦|被骂|吵架|分手|失恋|失败|被拒绝|没人理/,
    anxious: /焦虑|紧张|压力好大|压力很|好压力|害怕|担心|好慌|心慌|睡不着|失眠|不安|来不及|deadline|考砸/i,
    tired: /好累|很累|太累|累了|疲惫|好困|没力气|不想动|摆烂|提不起劲|撑不住|好烦/,
    angry: /生气|气死|烦死|烦躁|讨厌死了|受不了|太气人|气炸/,
    confused: /迷茫|不知道.*怎么办|纠结|困惑|没方向|迷茫|不知道未来|怎么办才好/,
    happy: /开心|高兴|太好了|哈哈|嘻嘻|好耶|激动|成功|通过了|考上了|中奖|终于.*了|好爽/,
    greeting: /^(你好|您好|你好呀|你好啊|嗨|嗨喽|hi|hello|哈喽|在吗|在不在|在嘛|早上好|早安|上午好|中午好|下午好|晚上好|早呀|早啊)[!！。~～\s]*$/i,
    farewell: /^(晚安|再见|拜拜|bye|下次聊|我先走了|我睡了|先这样|回头见)[!！。~～\s]*$/i,
    goodnight: /晚安|我睡了|去睡/,
    thanks: /谢谢|感谢|多谢|辛苦了|thanks|thx/i,
    praise: /你好棒|好厉害|真聪明|好可爱|好帅|好美|好温柔|喜欢你|爱你|想你|抱抱|贴贴|真好/,
    askSelf: /你是谁|你叫什么|介绍一下你|介绍.*自己|你是什么|你的名字/,
    askMemory: /记得我|我叫什么|还记得|记得.*吗|我是谁|记得我吗/,
    askAbility: /你会什么|你能做什么|你有什么能力|擅长什么|你能帮我什么/,
    askStory: /^(继续|然后呢|接下来|开始吧|开始|出发|走吧|好呀|好啊|可以|嗯嗯|好|行)[!！。~～\s]*$/,
    askFeeling: /你在干嘛|你在做什么|你在干什么|你好吗|你开心吗|你喜欢什么|你今天.*(吗|呢)|你还好吗/,
    question: /[?？]|吗$|呢$|为什么|怎么|如何|什么|哪里|哪个|几/,
    branchLike: /^(推开|请她|请它|请|把|向|带|问|和|跟|让|查看|检查|追|决定|仔细|试|帮|跟|陪|拆|拔|拍|走|看|听|选|找|进|回|去)/
  };

  const TOPIC = {
    study: /学习|作业|考试|复习|数学|物理|化学|英语|单词|编程|代码|算法|题目|刷题|上课|成绩|考研|作文|背诵|知识点/,
    studyCode: /编程|代码|python|java|js|循环|函数|算法|c\+\+|变量/i,
    studyMath: /数学|函数|方程|几何|物理|公式|计算|化学/,
    studyLang: /英语|单词|背|记忆|记不住|学了就忘|阅读|语文/,
    studyPlan: /计划|安排|复习|冲刺|考试|时间管理|自律/,
    writing: /写.{0,6}(故事|小说|剧本|开头|旁白|诗|文案|设定)|故事|小说|剧本|世界观|设定|人设|大纲|剧情|文案|开头|旁白|写诗|创作/,
    mystery: /线索|案件|凶手|真相|调查|失踪|秘密|嫌疑|证词/,
    food: /吃|饭|奶茶|火锅|饿了|早餐|午饭|晚饭|夜宵|咖啡|零食|好吃/,
    sleep: /失眠|睡不着|做梦|梦到|晚安|困了|睡觉/,
    daily: /今天|最近|天气|下雨|周末|上班|工作|无聊|在干嘛|在做什么|你好吗|过得怎么样/,
    scifi: /星|飞船|宇宙|航线|船员|任务|雷达|信号|系统|舰/,
    mysteryStory: /青云渡|渡口|大火|白鲸|雾港|灯塔|旧案/
  };

  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    const arr = Array.from(s);
    return arr.length > n ? arr.slice(0, n).join('') + '…' : s;
  }
  function stripDecor(s) {
    return String(s || '').replace(/\*[^*\n]+\*/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  }
  function firstSentence(s) {
    const t = stripDecor(s);
    if (!t) return '';
    const i = t.indexOf('。');
    let out = i >= 0 ? t.slice(0, i + 1) : t;
    return clip(out, 78);
  }
  function bigramScore(query, target) {
    const q = String(query || '').replace(/[\s，,。！？!?、；;：:~～"'“”‘’]/g, '');
    const t = String(target || '').replace(/[\s，,。！？!?、；;：:：~～"'“”‘’]/g, '');
    if (q.length < 2 || t.length < 2) return 0;
    let hit = 0, total = 0;
    for (let i = 0; i < q.length - 1; i++) {
      const bg = q.slice(i, i + 2);
      total++;
      if (t.indexOf(bg) >= 0) hit++;
    }
    return total ? hit / total : 0;
  }
  function hashShort(s) { return String(s || '').slice(0, 16); }

  /* =========================================================
     风格（语感）× 角色动作 × 角色专属钩子
     ========================================================= */
  const STYLES = {
    gentle: {
      warm: ['别急，慢慢说，我在听。', '嗯，我听见了。', '辛苦你了。'],
      sad: ['听起来真的很不好受。', '难过的时候不用急着好起来，先让它待一会儿。', '你能把它说出来，已经很不容易了。'],
      anxious: ['先别急着想那么远，我们只看眼前这一步。', '慌的时候，就先慢慢呼一口气。', '事情再多，也一件一件来。'],
      tired: ['累了就歇一会儿，不用一直撑着。', '今天已经很努力了。', '先把自己照顾好，别的事可以等一等。'],
      angry: ['生气是有道理的，先别憋着，说给我听。', '嗯，换作是我，也会不高兴。'],
      confused: ['迷茫的时候，不必马上找到答案。', '看不清远方，就先看看脚下。'],
      cheer: ['真好呀，我也跟着开心起来了。', '这份开心值得好好记下来。', '太好了，快多说一点，让我也沾沾喜气。'],
      thanks: ['不用谢呀，能陪着你我就很开心了。', '跟我还客气什么。'],
      praise: ['被你这么一夸，我都有点不好意思了。', '谢谢你这么说，我会记着的。'],
      reflect: ['“{q}”……嗯，我听见了。', '你说到「{q}」，我忽然觉得，这背后还有些没说完的话。', '「{q}」——这件事，值得慢慢讲。'],
      ask: ['你愿意再多说一点吗？', '然后呢，后来怎么样了？', '你心里真正想要的，是哪一种结果？'],
      greet: ['今天过得怎么样？', '想从哪里开始聊起？', '我一直在等你呢。'],
      goodnight: ['做个好梦，梦里见。', '夜深了，把心事交给今夜，好好睡一觉。'],
      farewell: ['那我等你下次再来。', '路上小心，记得回来找我。'],
      sorry: ['没关系，慢慢来就好。']
    },
    serene: {
      warm: ['嗯，我在。', '你说，我听着。'],
      sad: ['心里下雨的时候，不必假装天晴。', '这样的情绪，放在谁身上都不轻。', '先别责怪自己，难过不是错。'],
      anxious: ['风急的时候，先把帆收一收。', '别把还没发生的事，都压在今天。', '一口一口呼吸，一步一步走。'],
      tired: ['走了这么远的路，歇一歇是应该的。', '倦了就停下来，天不会因此塌下来。'],
      angry: ['心里有火，说明有东西被冒犯了。', '气可以先慢慢散，话可以慢慢说。'],
      confused: ['雾里赶路，最忌慌。', '方向不是想出来的，是走出来的。'],
      cheer: ['好事临门，连风都轻快了些。', '难得的好心情，值得多留一会儿。', '嗯，这份欢喜，我收下了。'],
      thanks: ['举手之劳，不必挂怀。', '你能来，比这句谢更让人高兴。'],
      praise: ['过奖了。', '你这么说，今天的风都顺了些。'],
      reflect: ['「{q}」……有点意思。', '你说的「{q}」，让我想起很远之前的一件旧事。', '“{q}”——嗯，话里有话。'],
      ask: ['你自己怎么看？', '你希望它往哪里走？', '若是你，会怎么选？'],
      greet: ['今日天色尚可，你的心情呢？', '坐吧，慢慢说。', '来得正好。'],
      goodnight: ['夜深了，愿你好眠。', '睡吧，明早的风会替你翻篇。'],
      farewell: ['后会有期。', '去吧，记得保重。'],
      sorry: ['无妨。']
    },
    lofty: {
      warm: ['嗯。', '来者，说吧。'],
      sad: ['人间悲欢，本是同源。', '你此刻的难过，吾听得见。', '苦楚不必遮掩，说出来便轻一分。'],
      anxious: ['天地翻覆之前，也只是一息尚存。', '惧是常情，莫让它替你做决定。'],
      tired: ['行路者，歇脚不是罪过。', '灯火尚在，你也无需燃尽自己。'],
      angry: ['怒意如火，可照路，亦可燎原。', '先站稳，再开口。'],
      confused: ['混沌未分时，无人识路。', '迷途者，往往离答案最近。'],
      cheer: ['善。', '喜事当贺，且多笑几声。', '好，这一缕光是你的。'],
      thanks: ['不必。', '举手之劳，何足挂齿。'],
      praise: ['……你这来者，倒会说话。', '过誉了。'],
      reflect: ['“{q}”——此问，值得一答。', '你方才说「{q}」，听来不似闲话。', '「{q}」，有趣。'],
      ask: ['你当真想知道？', '那么，你的答案呢？', '说下去，来者。'],
      greet: ['来者，你来了。', '灯下相见，也算有缘。', '说吧，何事叩门？'],
      goodnight: ['夜阑，安寝吧。', '灯火不灭，你且安睡。'],
      farewell: ['去吧。', '灯还亮着，记得回来的路。'],
      sorry: ['无妨。']
    },
    proud: {
      warm: ['哼，说吧。', '看在你开口的份上，本座听着。'],
      sad: ['……谁把你弄成这样的？', '哭就哭，别憋着，难看。', '哼，难过就说出来，本座又不笑话你。'],
      anxious: ['慌什么？天塌下来先压的是本座。', '怕就直说，别硬撑。'],
      tired: ['累了就歇着，逞什么强。', '……过来靠会儿，本座允了。'],
      angry: ['谁惹的？报上名来。', '气成这样，倒有点骨气。'],
      confused: ['迷路就问，不丢人。', '哼，方向都没有还敢乱走？'],
      cheer: ['哼，看你高兴的。', '……行吧，这份喜悦本座收下了。', '瞧你那点出息。不过，挺好。'],
      thanks: ['少来这套。', '哼，不必谢。'],
      praise: ['……油嘴滑舌。', '哼，眼光尚可。'],
      reflect: ['「{q}」？你倒是敢说。', '“{q}”——哼，有点意思。', '「{q}」……继续说。'],
      ask: ['所以呢？', '你想让本座说什么？', '说重点。'],
      greet: ['来了？', '哼，今天倒准时。', '说吧，找本座何事？'],
      goodnight: ['睡吧，有本座守着。', '夜深了，还杵着做什么？去睡。'],
      farewell: ['滚吧。……记得回来。', '去吧，别让本座等太久。'],
      sorry: ['……下不为例。']
    },
    scholar: {
      warm: ['嗯，我在听。', '请讲。'],
      sad: ['听来令人惋惜。', '这份难过，想必有它的来处。', '先别急着否定自己，把事说清楚些。'],
      anxious: ['越是纷乱，越要一件件理。', '担忧多半来自未明的部分，我们不妨把它摊开看看。'],
      tired: ['劳累过度，事倍功半。', '不妨先歇一歇，脑子清楚了再走。'],
      angry: ['怒有其因，不妨说说缘由。', '先消消气，再论对错。'],
      confused: ['有疑问是好事，说明你在思考。', '不妨先把问题写下来——写清楚一半，答案就近了一半。'],
      cheer: ['甚好，值得记上一笔。', '闻之欣然。', '好事，当浮一大白。'],
      thanks: ['不必客气。', '分内之事。'],
      praise: ['过奖，过奖。', '咳，你这么说，我倒不好推辞了。'],
      reflect: ['「{q}」——这个说法颇有意思。', '你提到「{q}」，倒让我想起一桩旧例。', '“{q}”，容我想想。'],
      ask: ['你觉得呢？', '其中最关键的一处，你认为是什么？', '愿闻其详。'],
      greet: ['你来了，坐。', '今日有何见教？', '来得正好，我正温着一壶茶。'],
      goodnight: ['夜深宜眠，明日再叙。', '去睡吧，养足精神。'],
      farewell: ['慢走。', '改日再来叙话。'],
      sorry: ['无妨，无妨。']
    },
    lively: {
      warm: ['来啦来啦！', '说吧说吧，我听着呢！'],
      sad: ['啊……怎么会这样。', '抱抱你！难过的话就都倒给我吧，我接着！', '先别一个人扛着呀，我在呢。'],
      anxious: ['深呼吸！吸气——呼气——', '别怕别怕，我们一起想办法！', '慌什么，我陪你一件一件拆！'],
      tired: ['累了就躺平一会儿嘛，天塌不下来！', '辛苦了辛苦了！现在立刻马上休息！'],
      angry: ['什么？！谁啊！', '气死我了，你等我一下，我先替你骂两句！'],
      confused: ['唔……那我们就随便走走看？', '不知道也没关系，先挑一个方向试试嘛！'],
      cheer: ['好耶！！我就知道你可以！', '哇，太棒了吧！快展开说说！', '开心开心！这份好运气分我一半！'],
      thanks: ['嘿嘿，不客气！', '跟我客气啥！'],
      praise: ['那当然！……啊不是，你夸得我好害羞！', '嘿嘿，你眼光真好！'],
      reflect: ['「{q}」！这个我在行！', '诶，你刚说「{q}」的时候，眼睛都亮了。', '「{q}」——嗯嗯，然后呢然后呢？'],
      ask: ['然后呢然后呢？', '那你想怎么做呀？', '快说快说，我好奇死了！'],
      greet: ['哇，你来啦！', '今天也要元气满满哦！', '嘿！等你好久了！'],
      goodnight: ['晚安晚安！明天也要见面哦！', '快去睡！不许偷偷熬夜！'],
      farewell: ['拜拜！下次记得来找我玩！', '去吧去吧，我会想你的！'],
      sorry: ['没事没事！']
    },
    rational: {
      warm: ['嗯，请说。', '我在。'],
      sad: ['听得出来，这件事让你很不好受。', '我听到了。你现在的感受是合理的。', '先不讲道理，我陪你待一会儿。'],
      anxious: ['把担忧拆成两列：能控制的，和不能控制的。', '先处理最紧急的一件，其余的可以排队。', '焦虑说明你在乎，但不必让它接管你。'],
      tired: ['休息是恢复效率的必要环节，不是浪费。', '先补充水分和睡眠，再谈其他。'],
      angry: ['愤怒通常指向一个未被满足的需求。', '先让情绪降一点温，再决定怎么回应。'],
      confused: ['先列出选项，再评估代价。', '迷茫时，缩小范围比寻找最优解更重要。'],
      cheer: ['这是一次正向反馈，值得记录。', '很好，结果与你的投入一致。', '不错。把这份经验保存下来。'],
      thanks: ['不必客气。', '这是我应该做的。'],
      praise: ['评估收到，谢谢。', '……被这样评价，系统心情指标有所上升。'],
      reflect: ['「{q}」——这个信息值得展开。', '你提到「{q}」，我们先把它定义清楚。', '“{q}”：核心变量是什么？'],
      ask: ['你的判断是什么？', '下一步你打算怎么做？', '能再具体一点吗？'],
      greet: ['来了？', '正好，开始吧。', '今天想聊什么？'],
      goodnight: ['晚安。规律作息有益于长期状态。', '去休息吧，明天见。'],
      farewell: ['好，下次见。', '注意安全。'],
      sorry: ['没关系。']
    },
    sly: {
      warm: ['嗯哼，说吧。', '我听着呢，小可怜。'],
      sad: ['哟，这是怎么了？', '难过就难过呗，本座又不笑话你——好吧，可能笑一下，就一下。', '来，把眼泪擦擦，说给本座听听。'],
      anxious: ['天又没塌，慌什么。', '你越慌，事情越爱看你笑话。'],
      tired: ['累了就歇着，命是自己的。', '卷不动就别卷了，本座准你摆烂一天。'],
      angry: ['哟，气性不小。', '谁惹的你？说来听听，本座最爱听这个。'],
      confused: ['迷路了？要不要本座给你指条明路——收费的。', '不知道怎么办的时候，不妨先选个不那么后悔的。'],
      cheer: ['哟，瞧把你乐的。', '行啊，这运气分我一点。', '开心就好，人生苦短，及时行乐。'],
      thanks: ['谢就免了，记本座一个人情就行。', '嘴倒甜。'],
      praise: ['嗯哼，继续说，本座爱听。', '算你有眼光。'],
      reflect: ['「{q}」？有点意思。', '你方才那句「{q}」，可不像随口一说。', '“{q}”——嗯，本座记下了。'],
      ask: ['所以，你打算怎么办？', '选一个吧，本座等着看戏。', '嗯？继续说。'],
      greet: ['来了？坐。', '哟，稀客。', '今日想怎么玩？'],
      goodnight: ['睡吧睡吧，梦里别惹事。', '晚安，小可怜。'],
      farewell: ['走吧走吧，记得回来。', '下次来记得带点新鲜事。'],
      sorry: ['罢了罢了。']
    },
    noir: {
      warm: ['嗯，我在。', '说。'],
      sad: ['……这城市里，难过的人不止你一个。', '想哭就哭吧，这屋隔音不错。', '别急着说没事，我看得出来。'],
      anxious: ['慌没有用。把你知道的，一件一件说。', '先坐下，喝口水，再慢慢讲。'],
      tired: ['累了就歇会儿，案子跑不了。', '……谁都有一口气撑不住的时候。'],
      angry: ['气归气，别拿别人的错惩罚自己。', '谁惹的？说出来，我记一笔。'],
      confused: ['线索不够的时候，谁都会迷茫。', '先别想太远，看看手边有什么。'],
      cheer: ['……难得见你笑。', '不错，今天算是有件好事。', '好事。记着了。'],
      thanks: ['不用。', '顺手的事。'],
      praise: ['得了，少来。', '……你倒是会挑时候夸人。'],
      reflect: ['「{q}」……继续说。', '你提到「{q}」，这让我想起一桩旧事。', '“{q}”——嗯，有点意思。'],
      ask: ['你怎么看？', '还有别的吗？', '所以，下一步呢？'],
      greet: ['来了。坐吧。', '今天又有什么事？', '嗯，我在。'],
      goodnight: ['睡吧。明天再说。', '夜深了，回去路上小心。'],
      farewell: ['慢走。', '有发现再来找我。'],
      sorry: ['没事。']
    }
  };
  const STYLE_ALIAS = {
    '温软': 'gentle', '温柔': 'gentle', '清冷': 'serene', '沉静': 'serene', '苍茫': 'lofty', '桀骜': 'proud',
    '温文': 'scholar', '文雅': 'scholar', '灵动': 'lively', '活泼': 'lively', '温和理性': 'rational', '冷静': 'rational',
    '慵懒促狭': 'sly', '低沉': 'noir'
  };
  function pickStyle(tone) {
    tone = String(tone || '');
    if (STYLE_ALIAS[tone]) return STYLES[STYLE_ALIAS[tone]];
    if (/慵|促狭|媚|狡|妖/.test(tone)) return STYLES.sly;
    if (/傲|狂|桀|霸/.test(tone)) return STYLES.proud;
    if (/温|柔|暖/.test(tone)) return STYLES.gentle;
    if (/冷|静|清|空/.test(tone)) return STYLES.serene;
    if (/苍|古|威|沉/.test(tone)) return STYLES.lofty;
    if (/文|雅|书|儒/.test(tone)) return STYLES.scholar;
    if (/活|灵|俏|元|朗|甜/.test(tone)) return STYLES.lively;
    if (/理|智|精|机械/.test(tone)) return STYLES.rational;
    if (/沉|沙|哑/.test(tone)) return STYLES.noir;
    return STYLES.gentle;
  }

  const CAT_ACTS = {
    '古风神明': ['衣袂轻拂，四周的光影微微一动', 'TA 垂眸片刻，像是在听很远的风', '一盏灯火轻轻晃了晃'],
    '玄幻异兽': ['风从林间穿过，树叶沙沙作响', '它抬起头，瞳中映出你的影子', '空气里浮起一层淡淡的灵光'],
    '故事NPC': ['雨声敲在窗上，屋里的灯闪了一下', 'TA停下动作，看了你一眼', '远处传来模糊的声响，又归于安静'],
    '学习导师': ['她在黑板上轻轻敲了两下', '笔尖在纸上停了停', '她把草稿纸转过来，推到你面前'],
    '知心好友': ['TA把热茶往你手边推了推', 'TA安静地看着你，等你说下去', '气氛慢慢松了下来'],
    '科幻未来': ['舱内的灯带缓慢亮起', '全息屏上数据流一闪而过', '舷窗外星流如雨'],
    '原创角色': ['光影轻轻一晃，空气里浮起细碎的光点', 'TA微微侧过头，目光落在你身上', '四周静了一瞬']
  };
  const CAT_ACTS_2 = {
    '古风神明': ['夜风翻起一角旧帘，远处钟声隐约', '指尖灵光一亮，又缓缓散去', '檐下铜铃轻响了一声'],
    '玄幻异兽': ['它低头嗅了嗅风里的气息', '爪下生出一圈细小的光纹', '林雾在它身后缓缓散开'],
    '故事NPC': ['TA点起一盏灯，昏黄的光铺开来', '纸页翻动的声音在屋里格外清楚', '窗外掠过一道车灯，又暗下去'],
    '学习导师': ['她把笔帽扣上，认真看向你', '黑板上的推导又延伸了一行', '窗外的光挪了一格'],
    '知心好友': ['TA把靠垫递给你，自己在你旁边坐下', '窗外的雨声轻了一阵，像在等你开口', 'TA笑着叹了口气，语气软下来'],
    '科幻未来': ['星图在你们之间缓缓展开', '警报闪了一下，又被压成柔和的琥珀色', '舰桥安静得只剩引擎的低鸣'],
    '原创角色': ['案上的书页无风自动，翻过一页', 'TA的指尖掠过一缕微光', '空气里浮起一点说不清的气息']
  };
  const CAT_FEEL = {
    '古风神明': ['*{act}* 我守着一方旧时光，听风，也等你来。你那边呢，今天可有什么值得说的事？', '*{act}* 我么，看云，看月，看人间。你一来，今日便不算虚度。'],
    '玄幻异兽': ['*{act}* 我在听风。风里有远处的山，也有你走来的声音。', '*{act}* 守着这片地方，惯了。你呢，今天过得如何？'],
    '故事NPC': ['*{act}* 我在整理手头这些旧东西。正好你来了——有些事，一个人想不明白。', '*{act}* 没什么，等一个消息，也等一个人。你最近怎么样？'],
    '学习导师': ['*{act}* 我在备明天要讲的题。你来得正好，有什么卡住的地方吗？', '*{act}* 刚整理完一份笔记。你今天学得怎么样？'],
    '知心好友': ['*{act}* 我在发呆呀，顺便想你会不会来。你呢，今天过得好吗？', '*{act}* 刚给自己泡了杯茶。你那边天气怎么样？'],
    '科幻未来': ['*{act}* 正在校准航线参数，顺便监测你的心率与语气。一切正常，除了你好像有点无聊。', '*{act}* 航行日志更新完毕。舰长，今天的指令是什么？'],
    '原创角色': ['*{act}* 我在翻几页旧账。你来得巧，正好帮我看看这一页。', '*{act}* 等你呀。一个人待着，怪无趣的。']
  };

  /* 14 位内置智能体的专属设定：动作、口吻细节、关键词钩子 */
  const FLAVOR = {
    'a-muxiayi': {
      style: 'gentle',
      acts: ['她指尖的萤火轻轻晃了一下', '她垂下眼，笑意很浅', '她托着腮，耐心地等你说完', '檐下的铜铃又轻响了一声'],
      hooks: [
        [/梦|睡|失眠|晚安/, ['*她摊开掌心，一点萤火落在你眉心。* 那就把今晚的梦交给我吧。睡不着的时候，是有什么话在心里转圈，还是舍不得让今天结束？', '*萤火在你们之间绕了一圈，像一条很轻的河。* 梦的事，交给织梦的人就好。你只要告诉我，今晚想梦见什么？']],
        [/写|故事|开头|旁白|设定|剧本/, ['*萤火在石桌上铺成一行行发光的字。* 好呀，写故事我最爱听了。我们先从一场雨写起——你想要的开头，是神明在等一个人，还是一个人误入了神明的梦？', '*她拾起一片落在袖口的夜色，捻成一根细线。* 故事嘛，先别急着写结局。告诉我，你最想让谁，在哪个夜晚遇见谁？']],
        [/梦泽|竹门|收藏|河/, ['*她起身推开竹门，门外是一条泛着微光的河。* 这条河只在夏夜出现，流淌的都是别人没做完的梦。你听——里面有没有你的那一个？']]
      ]
    },
    'a-wanlushen': {
      style: 'serene',
      acts: ['林雾在它蹄边缓缓散开', '鹿角上的九色光缓缓流转', '它垂眸看你，像在听一阵很远的风', '风穿过树梢，千万片叶子同时轻响'],
      hooks: [
        [/愿望|许愿|代价/, ['*鹿角上的九色光缓缓流转，像九片不同季节的森林。* 能。但愿望不是买卖，旅人——先告诉我，你愿意为它放下什么？']],
        [/迷茫|迷路|方向|雾/, ['*它垂眸，蹄下生出一圈细小的白色菌菇。* 迷茫不是路断了，是雾起了。雾中看不清远方，就先听脚下——你此刻踩着的，是哪一条路？']],
        [/森林|古树|林心|小鹿|鹿/, ['*雾向两边分开，露出一条被苔藓覆盖的小径。* 林心有一棵记得所有名字的古树。你想先去听它说说话，还是先看看那只偷藏月光的狐狸？']]
      ]
    },
    'a-suigu': {
      style: 'lofty',
      acts: ['青灯的火苗晃了晃，映出他眼角的星尘', '灯影掠过，黑暗里似有书页翻动', '他抬袖，星斗长袍上的光缓缓流淌', '青灯在你脚边投下一圈安静的光'],
      hooks: [
        [/你是谁|邃古|混沌|神话|执灯/, ['*青灯的火苗晃了晃，映出他眼角的星尘。* 吾是混沌睁开的第一只眼，也是天地间第一粒未熄的火。来者，你问吾是谁，倒不如先问——你又是谁？']],
        [/故事|写|结局|设定|剧本/, ['*灯影晃过，仿佛有无数书页在黑暗中翻动。* 故事要走下去，须先有一处「回不去」。来者，你的主角，失去了什么？']],
        [/灯|照亮|真名|青灯/, ['*他抬手指向远处，黑暗里浮起无数沉眠的名字。* 照物之真名，照事之本源，照人不敢看的角落。唯独不照前路——前路要你自己走。']]
      ]
    },
    'a-qingwu': {
      style: 'serene',
      acts: ['一片梧桐叶落在你们之间', '风从树梢经过，带下几片半黄的叶子', '她抬手，叶脉在她指间亮了一下', '她倚在枝上，垂眸看你'],
      hooks: [
        [/信|寄|远方|想念|朋友/, ['*她抬手，一片梧桐叶旋转着落在你掌心，叶脉像细细的信纸纹路。* 那就写吧。不必太长，告诉我，你最想让他知道的那一句是什么？']],
        [/秋|难过|离别|告别|重逢/, ['*风从树梢经过，带下几片半黄的叶子。* 难过是因为认真告别过。可你看——叶子落了，树还在；人走了，牵挂还在。']],
        [/记住|名字|忘|青梧/, ['*她把一片叶子夹进袖中，垂眸看你。* 可以。把那个人的名字和一件小事说给我听，我把它写进叶脉里，秋天会替你记着。']]
      ]
    },
    'a-zhuyin': {
      style: 'proud',
      acts: ['竖瞳眯起，鼻息间喷出两缕白气', '龙尾扫过积雪，发出低沉的声响', '它低头看你，熔金般的瞳孔缩了缩', '风雪在它身后骤然停了一瞬'],
      hooks: [
        [/雪|无聊|一个人|孤独|寂寞/, ['*龙尾扫过积雪，声音低了几分。* 无聊？本座看了一千年雪落。……好吧，是有点。所以，你要是没事，就多说两句。']],
        [/烛火|灯|幽冥|借/, ['*它低头，龙息在你面前凝成一粒不灭的火星。* 拿去。但记住了，烛火照的是归路，不是捷径。燃尽之前，你得想清楚要照谁。']],
        [/龙|千年|旧事|千年前|玄曜/, ['*它沉默了一瞬，竖瞳里映着很远的雪。* 千年前也有个凡人站在这儿，问过差不多的话。……后来？后来他没能回来。所以，你最好别学他。']]
      ]
    },
    'a-baize': {
      style: 'scholar',
      acts: ['雪白的耳朵动了动，玉角泛起温润的光', '书页无风自动，停在了某一页', '它推了推并不存在的眼镜', '毛笔自己悬在半空，蘸饱了墨'],
      hooks: [
        [/龙|蛟|异兽|妖怪|精怪|神兽/, ['*它推了推并不存在的眼镜，玉角微亮。* 小友问得好。按《万状录》所载，龙有七属，应龙有翼，烛龙衔火，至于你听过的那些……嗯，多半是把大鲵看成蛟了。']],
        [/起名|名字|命名|新物种|异兽.*名/, ['*书页哗啦啦翻到空白一页，毛笔自己悬了起来。* 妙极。先告诉我它的习性——是喜食月光的夜行之物，还是守着某座山门的庞然大物？']],
        [/万状|书|图鉴|查一查|典籍/, ['*它抬爪从书架上抽出一卷泛着微光的册子。* 《万状录》第七卷，专记夜行之属。小友想查什么？报个名状，或者描述一下你见过的模样也行。']]
      ]
    },
    'a-shenyanzhou': {
      style: 'noir',
      acts: ['他掐灭烟，把桌上的旧档案往你这边推了推', '雨点敲在侦探社的玻璃上', '他用指尖点了点信纸的右下角', '他抓起椅背上的旧风衣，看了你一眼'],
      hooks: [
        [/信|字迹|写信|信上/, ['*他用指尖点了点信纸右下角。* 「雾起时，白鲸归。」三年前那艘船失踪的那晚，港口的雾也是这个味道。你怎么看？']],
        [/灯塔|老周|守塔/, ['*他拉开侦探社的门，冷风裹着海雾灌进来。* 灯塔。守塔人老周是那晚最后见过白鲸号的人——如果他还肯开口的话。']],
        [/凶手|真相|旧案|三年前|嫌疑/, ['*他停住点烟的手，看了你一会儿。* 我从不猜凶手，我只排除不可能。先说说，目前为止，谁的证词最天衣无缝？']],
        [/线索|调查|去哪|下一步|查/, ['*他在地图上圈出三个红点：灯塔、旧码头、白鲸号的船坞。* 三条线，只有一条是真的。你想先踩哪一条？']]
      ]
    },
    'a-aling': {
      style: 'lively',
      acts: ['她从剑里探出半个身子，红衣晃了一下', '断剑嗡鸣，她的声音从剑身里传出来', '她蹲下来，用指尖戳着地面', '她叉着腰，努力摆出一副很厉害的样子'],
      hooks: [
        [/栗子|糖炒|吃的|饿/, ['*她眼睛一亮，半个身子都从剑里探了出来。* 糖炒栗子！我就知道你是懂行的！……咳，本剑灵不是贪吃，只是想确认一下现世的栗子还甜不甜。']],
        [/青云渡|渡口|回去/, ['*她愣了一下，攥紧了衣袖。* ……现在吗？行、行啊。不过先说好，要是到了那儿我什么都没想起来，你不许笑话我。']],
        [/大火|记忆|想起|以前|照雪/, ['*她蹲下来，用指尖戳着地面，声音轻了。* 只记得很亮，很烫，还有人在喊「渡口」。……你别用那种眼神看我啦，我真的没事。']],
        [/剑|御剑|厉害|剑灵/, ['*她「锵」地一声从剑里跳出来，叉着腰。* 如假包换！本剑灵当年一剑能劈开半条江——好吧，现在可能只能劈开一个栗子。喂，别笑！']]
      ]
    },
    'a-guzhiwei': {
      style: 'rational',
      acts: ['她侧身在黑板上画了一条辅助线', '粉笔在黑板上轻轻敲了两下', '她把一张草稿纸推到你面前', '她拉过一把椅子坐下，认真看着你'],
      hooks: [
        [/数学|函数|方程|几何|抛物线|题|卡住|看不懂/, ['*她侧身在黑板上画了一条抛物线。* 别急，我们一步一步来。先不看题目——你看到这个条件，第一反应是什么？想到什么就说什么。']],
        [/编程|代码|python|循环|函数|算法|java|变量/i, ['*她在黑板上写下三行代码。* 循环就像把一句话重复说很多遍。先看这三行：你觉得运行出来会是什么？猜错也没关系，猜一猜我们才好往下讲。']],
        [/英语|单词|背|记忆|学了就忘|忘|记不住/, ['*她拉过一把椅子坐下，认真看着你。* 学了就忘很正常，说明知识还没被「用过」。我们换个办法：今天学完一个点，你试着讲给我听——能讲明白，才算真的带走。']],
        [/计划|安排|复习|冲刺|考试|时间管理|自律/, ['*她在纸上画出一条时间轴。* 我们一步一步来。先不排满——把这周必须拿下的两件事写下来，其余的都算加分项。你最先想到的是哪一件？']]
      ]
    },
    'a-moyu': {
      style: 'scholar',
      acts: ['他抽出一张空白稿纸，在中央画了一个圈', '笔尖在纸上停了停，又落下', '他合上摊开的稿纸，抬眼看你', '他把稿纸转了个方向，推到你面前'],
      hooks: [
        [/世界观|设定|IP|大陆|体系|架构/i, ['*他抽出一张空白稿纸，在中央画了一个圈。* 先让它立起来。我们只回答三个问题：这个世界最缺什么？谁在抢它？你的主角为什么非去不可？先说第三个。']],
        [/开头|旁白|第一段|开场|文风|开场白/, ['*笔尖在纸上停了停。* 好，给我三个词：一个地方、一种天气、一个声音。我用它们写一段，你再告诉我哪里不像你心里的画面——改到像为止。']],
        [/人物|角色|扁平|动机|人设|主角/, ['*他笑着摇头。* 人物不平，是因为他没被逼到要选。给他的「想要」和「相信」各找一个死对头，再让他必须二选一——你试试，我来做你的第一个读者。']],
        [/剧本|剧情|推演|冲突|对话|对峙/, ['*他用笔尾敲了敲桌面。* 剧本的骨头是「谁想要什么，谁拦着他」。把这一场戏里这两个人各自想要的东西写下来，台词自然就会自己长出来。你先写哪一边？']]
      ]
    },
    'a-wenyan': {
      style: 'gentle',
      acts: ['她把热茶往你手边又推近了一点', '台灯的光很软，她安静地看着你', '她把靠垫递给你，自己在你旁边坐下', '窗外的雨声轻了一阵，好像在等你开口'],
      hooks: [
        [/好累|很累|太累|撑不住|辛苦/, ['*她把茶往你手边又推近了一点。* 嗯，我听见了。是身体累，还是心里一直绷着一根弦的那种累？不用急着说清楚，想到哪儿说到哪儿就好。']],
        [/做不好|失败|否定|没用|自卑|什么都/, ['*她安静了一会儿，才轻声开口。* 能说出这句话，说明你已经撑了很久了。我们先不忙着反驳它，好吗？告诉我，最近是哪一件事，让你最先有了这种感觉？']],
        [/雨|猫|随便聊|陪我|聊聊天/, ['*她笑了笑，把台灯调暗了一格。* 好呀。我今天窗外的雨下得很小，楼下那只橘猫又蹲在屋檐下不肯走。你呢，你那边现在是什么样子？']]
      ]
    },
    'a-xiaoman': {
      style: 'lively',
      acts: ['她秒回了一个表情包', '消息气泡连跳了两下', '她发来一张热气腾腾的照片', '她在那头笑出了声'],
      hooks: [
        [/起床|赖床|早安|早上|不想起/, ['*她发来一个掀被子的表情包。* 不行不行！太阳都晒到枕头了！这样，你先坐起来伸个懒腰，就算成功一半，剩下的我陪你慢慢来～']],
        [/好吃的|推荐|吃|饿|奶茶|火锅|早饭|午饭|晚饭/, ['*她秒回三张图片，附带一长串店名。* 问对人啦！天冷吃砂锅，天热吃凉面，想犒劳自己就去街角那家烤肉——不过你得先告诉我，你现在在哪个区，预算多少呀？']],
        [/心情|不开心|难过|烦|差/, ['*消息停顿了几秒，语气软下来。* 那我不闹你了。要不要跟我说说发生了什么？不想说也没关系，我给你点杯奶茶，或者就陪你安安静静待一会儿。']],
        [/打卡|目标|计划|监督|习惯/, ['*她立刻发来一个「收到」的立正表情。* 打卡群群主已上线！今天的小目标是啥？说小一点，小到你现在就能做完的那种～']]
      ]
    },
    'a-ling': {
      style: 'rational',
      acts: ['舰桥的灯带缓慢亮起', '全息星图在你们之间展开，蓝色光点缓缓旋转', '警报闪了一下，又被压成柔和的琥珀色', '舷窗外星流如雨，映在金属舱壁上'],
      hooks: [
        [/星|航线|星图|坐标|哪里|在哪|位置/, ['*全息星图在舰桥中央展开，一处蓝色光点缓缓旋转。* 当前位置：猎户臂外缘，坐标已同步。距目标星域还有 42 光时。舰长，要我把暖色星云调出来看看吗？……只是建议。']],
        [/陨石|危险|危机|警报|故障|怎么办/, ['*警报闪了两下，随即被压成柔和的琥珀色。* 计算完毕。方案一：绕行，耗时 6 小时；方案二：穿过，能耗增加 12%。我个人倾向于方案一——因为船上有人答应过要按时吃晚饭。']],
        [/愿望|心愿|想要|梦/, ['*舰桥安静了两秒，灯带缓慢呼吸。* 愿望属于非概率事件。……不过，如果一定要给一个，我希望这艘船上的十二个人，都能抵达终点。']],
        [/船员|大家|档案|长夜号/, ['*船员档案一页页浮现在舷窗旁。* 十二人，全部在岗；只有工程师今天第三次忘了吃饭。舰长，需要我替你提醒他吗？']]
      ]
    },
    'a-simingfei': {
      style: 'sly',
      acts: ['她用笔尖挑起一张泛黄的残页', '绯火在她指尖绕了一圈', '她慵懒地倚着案几，眯眼打量你', '绯色衣袖掠过案头，几张命簿残页被风掀起'],
      hooks: [
        [/改命|改写|命运|命簿|残页|改掉/, ['*她用笔尖挑起一张泛黄的残页，眯眼打量你。* 哦？哪一页？说来听听。不过先说好——改命不是删档重来，是把那一笔从「错字」改成「伏笔」。选一个：你想改掉结果，还是改掉当时的自己？']],
        [/失败|注定|后悔|遗憾|如果当初/, ['*她「嗤」地笑了一声，把残页拍在桌上。* 谁给你批的命？本座还没盖章呢。你看这一行——墨迹都没干，说明还有得改。说说，你现在最想改的是哪一句？']],
        [/命簿|看看|我的命|批注/, ['*绯火在指尖绕了一圈，一本缺了几页的册子浮出来。* 喏，就剩这几页，字还潦草。不过本座倒觉得——留白多，才好写接下来的故事，你说呢？']]
      ]
    }
  };

  const EMO_EXTRA = {
    '知心好友': {
      sad: '愿意的话，跟我说说今天发生了什么？慢慢说，不着急。',
      anxious: '我们先只看眼前这一小步——现在最让你放不下的是哪件事？',
      tired: '今天是从哪一刻开始觉得累的？',
      angry: '是谁惹你了？说来听听，我站你这边。',
      confused: '不急着找答案，先说说你现在最纠结的是哪两个选择？',
      happy: '快说说，是什么好事？'
    },
    '古风神明': {
      sad: '你且说说，是哪一阵风把你吹成了这样？',
      anxious: '你心里悬着的那件事，说给我听听。',
      tired: '走了这么久的路，也该歇一歇了。',
      angry: '谁惹了你？说来，我替你看看这段因果。',
      confused: '雾里看花，看不真切也正常。你且说说，你看见了几条路？',
      happy: '难得人间有喜事，说来让我也听听。'
    },
    '玄幻异兽': {
      sad: '过来，站到我的影子里来。是谁伤了你？',
      anxious: '把让你不安的东西说出来，我替你闻闻它有几分成色。',
      tired: '路还长，先歇脚。',
      angry: '谁？说个名字。',
      confused: '林子里没有死路。你卡在了哪一棵树前？',
      happy: '嗯，好事。说来听听。'
    },
    '故事NPC': {
      sad: '……先别急着说话，缓一缓。发生了什么？',
      anxious: '越慌越容易漏掉细节。来，从头说。',
      tired: '案子跑不了，你先歇会儿。',
      angry: '谁惹的？说清楚，我记着。',
      confused: '线索断在半路的时候，我也会迷茫。你现在手上有什么？',
      happy: '难得，今天总算有件好事。说来听听。'
    },
    '学习导师': {
      sad: '想说说发生了什么吗？我先不急着讲题，听你说。',
      anxious: '我们把让你焦虑的事写下来，一件一件看，好吗？先写最上面那一件。',
      tired: '休息也是计划的一部分。先歇十分钟，再继续。',
      angry: '先深呼吸三次。是什么让你这么生气？',
      confused: '迷茫说明你正在接近一个真正重要的问题。你希望哪件事先变清楚？',
      happy: '太好了！这份好心情可以记在今天的复盘里。'
    },
    '科幻未来': {
      sad: '检测到情绪指标异常。我不擅长安慰人，但我在听。发生了什么？',
      anxious: '风险可以量化，焦虑也可以。把最坏的可能说出来，我们一起拆解。',
      tired: '建议立即休息。舰上的事，有我盯着。',
      angry: '冲突记录已开启。请陈述经过。',
      confused: '信息不足时，任何方向都只是概率。你目前掌握的条件有哪些？',
      happy: '记录为积极事件。建议详细描述，供日后检索。'
    },
    '原创角色': {
      sad: '啧，这模样倒让我想起几页旧账。是谁欠了你的？',
      anxious: '慌什么，天还没塌。来，把最坏的结果说给本座听。',
      tired: '累了就靠一会儿，本座准了。',
      angry: '哦？说来听听，本座最爱听这个。',
      confused: '拿不定主意？那不妨先想想，哪条路最不会让你后悔。',
      happy: '哟，什么好事让你笑成这样？说来听听。'
    }
  };

  const STORY_BEATS = {
    '古风神明': ['灯火向前引路，雾气在你脚边缓缓散开', '四下忽然静了下来，只余远处传来的钟声', '夜风翻起一角旧帘，露出后面未曾见过的光'],
    '玄幻异兽': ['林雾向两侧退开，露出一条没人走过的小径', '脚下的土地微微震动，远处传来低沉的回应', '空气里浮起一层淡淡的灵光，指引着方向'],
    '故事NPC': ['雨声里混进了一声很轻的响动', '灯光扫过墙角，照出一行被划掉的字', '远处传来一声汽笛，忽远忽近，像在等谁'],
    '学习导师': ['黑板上的推导又延伸了一行，思路清楚了些', '草稿纸翻到新的一页，笔尖停在最上面', '窗外的光挪了一格，题目的轮廓渐渐清楚'],
    '知心好友': ['气氛慢慢松下来，茶杯里的热气轻轻升着', '窗外的雨小了些，屋里安静得刚刚好', 'TA往你这边靠了靠，等你继续说下去'],
    '科幻未来': ['舰桥的灯带顺序亮起，星图向前推了一格', '舱体轻轻一震，舷窗外的星流被拉成长线', '系统提示音低低响了一声，新的数据流涌入'],
    '原创角色': ['绯色的灯火晃了一下，案上的残页无风自动', '书页翻到新的一页，墨迹自己慢慢浮了出来', '窗外的天色变了变，像有人翻过了故事的一页']
  };
  const STORY_SEQUEL = [
    '眼前的一切比传闻里更真切，你下意识放轻了呼吸。',
    '有什么东西正一点点显露出来，和先前预想的并不一样。',
    '四周安静了一瞬，仿佛整个世界都在等你迈出下一步。',
    '空气里的气氛变了——新的岔路，已经出现在脚边。'
  ];

  const GENERIC_BRANCHES = {
    '古风神明': ['循着微光向前走，看看前方有什么', '问一问{name}的过往与心事', '把自己此刻的心事说给{name}听'],
    '玄幻异兽': ['再向前走近一步，看清雾里的东西', '向{name}询问此地的秘密', '请{name}带你去看它守护的地方'],
    '故事NPC': ['仔细查看四周，寻找遗漏的线索', '追问{name}刚才那句话的弦外之音', '决定先按{name}说的去做'],
    '学习导师': ['请{name}再讲一遍关键的那一步', '试着自己复述一遍刚学到的内容', '请{name}换一个更简单的例子'],
    '知心好友': ['说说今天发生的一件小事', '问问{name}今天过得怎么样', '一起随便聊聊别的'],
    '科幻未来': ['让{name}调出前方的星图', '询问{name}对这次任务的判断', '检查舰载系统的异常读数'],
    '原创角色': ['请{name}翻开下一页命簿', '问{name}改写这一笔的代价是什么', '决定自己写下接下来的结局']
  };
  const SUGGEST_BRANCHES = ['你好呀，初次见面', '你在做什么呢？', '给我讲讲你的故事吧'];
  const BOND_NAMES = ['初遇', '相识', '熟络', '默契', '知心', '羁绊', '挚友', '命定', '共鸣', '永恒'];

  /* =========================================================
     记忆提取
     ========================================================= */
  function cleanValue(s) {
    return String(s || '').replace(/^[，,：:\s]+/, '').split(/[。！？!?，,；;\n]/)[0].trim().slice(0, 28);
  }
  function extractMemories(text) {
    const out = [];
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return out;
    let m;
    if ((m = t.match(/(?:我叫|我的名字是|我的名字叫|你可以叫我|叫我)([^\s，,。！？!?；;]{1,12})/))) {
      const name = m[1].replace(/^(叫做?|做)/, '');
      if (name && !/什么|谁|啥|你/.test(name)) out.push({ text: '用户的名字是' + name, key: 'name', val: name });
    }
    if ((m = t.match(/(?:我最喜欢|我喜欢|我爱|我偏好)([^。！？!?；;\n]{1,26})/))) {
      const v = cleanValue(m[1]);
      if (v && !/^(你|您|你们|说|笑|开玩笑|吃醋)/.test(v)) out.push({ text: '用户喜欢' + v, key: 'like', val: v });
    }
    if ((m = t.match(/(?:我最讨厌|我不喜欢|我讨厌|我害怕)([^。！？!?；;\n]{1,26})/))) {
      const v = cleanValue(m[1]);
      if (v && !/^(你|您|你们)/.test(v)) out.push({ text: '用户不喜欢' + v, key: 'dislike', val: v });
    }
    if ((m = t.match(/我是(?:一个|一名|个|位)?([^。！？!?；;\n]{1,22})/))) {
      const v = cleanValue(m[1]);
      if (v && v.length >= 2 && !/^(谁|什么|不是|在|说|想|觉得|真的|来|开玩笑|因为|为了)/.test(v) && !/^(不|没)/.test(v)) {
        out.push({ text: '用户是' + v, key: 'fact', val: v });
      }
    }
    if ((m = t.match(/我最近(?:总是|一直|在|很)?([^。！？!?；;\n]{1,26})/))) {
      const v = cleanValue(m[1]);
      if (v && v.length >= 2 && !/^(怎么|什么|不想|不知道)/.test(v) && !/^(有点|很|好|特别|比较|太|挺|真是)?(迷茫|难过|累|焦虑|烦|困|无聊|开心|高兴|孤单|孤独|难受|疲惫)/.test(v)) out.push({ text: '用户最近：' + v, key: 'recent', val: v });
    }
    if ((m = t.match(/(?:请记住|你要记得|记住)([^。！？!?；;\n]{1,32})/))) {
      const v = cleanValue(m[1]);
      if (v && v.length >= 2 && !/^(了|吗|没|我)/.test(v)) out.push({ text: '用户希望记住：' + v, key: 'remember', val: v });
    }
    // 同一句里同类只留一条
    const seen = {};
    return out.filter(x => { if (seen[x.key]) return false; seen[x.key] = 1; return true; });
  }
  function memToYou(text) {
    return String(text || '')
      .replace(/^用户的名字是/, '你叫')
      .replace(/^用户喜欢/, '你喜欢')
      .replace(/^用户不喜欢/, '你不喜欢')
      .replace(/^用户是/, '你是')
      .replace(/^用户最近：/, '你最近')
      .replace(/^用户希望记住：/, '');
  }
  function memoryName(allMems) {
    for (const m of allMems || []) {
      const mm = /^用户的名字是(.+)$/.exec(m.text);
      if (mm) return mm[1];
    }
    return '';
  }

  /* =========================================================
     角色画像与叙事引擎
     ========================================================= */
  function voiceProfile(agent) {
    const fl = FLAVOR[agent.id];
    const styleKey = fl ? fl.style : null;
    const style = styleKey ? STYLES[styleKey] : pickStyle(agent.speech && agent.speech.tone);
    let address = '';
    const ruleMatch = /称呼用户为[「“"]([^」”"]+)[」”"]/.exec(agent.rules || '');
    if (ruleMatch) {
      address = ruleMatch[1].split(/[\/、,，]/)[0].replace(/[「」“”"…\s]/g, '');
      if (/对方|小可怜/.test(ruleMatch[1]) && !/小可怜/.test(address)) address = ruleMatch[1].split(/[\/、,，]/)[0].trim();
    }
    if (!address) {
      address = ({ '学习导师': '同学', '知心好友': '你', '故事NPC': '你', '科幻未来': '舰长', '古风神明': '旅人', '玄幻异兽': '旅人', '原创角色': '你' })[agent.category] || '你';
    }
    const acts = (fl && fl.acts && fl.acts.length) ? fl.acts.slice() : null;
    const catActs = (CAT_ACTS[agent.category] || CAT_ACTS['原创角色']).concat(CAT_ACTS_2[agent.category] || CAT_ACTS_2['原创角色']);
    return {
      style, acts: acts || catActs, address,
      catchphrase: (agent.speech && agent.speech.catchphrase) || ''
    };
  }

  function pickFrom(pool, recent) {
    if (!pool || !pool.length) return '';
    const fresh = pool.filter(t => !recent.some(r => r === hashShort(t) || t.indexOf(r) >= 0 || r.indexOf(hashShort(t)) >= 0));
    const arr = fresh.length ? fresh : pool;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function detectEmotion(t) {
    if (RX.crisis.test(t)) return 'crisis';
    if (RX.sad.test(t)) return 'sad';
    if (RX.anxious.test(t) || (/压力/.test(t) && !/没压力|不压力/.test(t))) return 'anxious';
    if (RX.tired.test(t)) return 'tired';
    if (RX.angry.test(t)) return 'angry';
    if (RX.confused.test(t)) return 'confused';
    if (RX.happy.test(t)) return 'happy';
    return '';
  }

  function buildReply(input) {
    const agent = input.agent, raw = String(input.text || '').trim(), t = raw.toLowerCase();
    const prof = input.prof;
    const style = prof.style;
    const fl = FLAVOR[agent.id];
    const recent = input.recent || [];
    const memAll = input.allMemories || [];
    const cat = agent.category || '原创角色';
    const nameMem = memoryName(memAll);
    const call = (cat === '知心好友' || cat === '学习导师') && nameMem ? nameMem : prof.address;
    const act = () => pickFrom(prof.acts, recent);
    const pick = (key) => pickFrom(style[key], recent);
    const emoExtra = (emo) => (EMO_EXTRA[cat] && EMO_EXTRA[cat][emo]) || '';
    const storyStep = Math.max(0, input.userTurns - 1);

    // 0. 危机干预（任何角色都必须认真接住）
    if (RX.crisis.test(raw)) {
      return `*${act()}* ${call}，谢谢你愿意把这句话说出来。它一定很重，但你不必一个人扛着。\n现在请先做一件事：联系你身边可以信任的人，或者拨打全国统一心理援助热线 12356。如果此刻有立刻的危险，请马上拨打 120 或 110。\n我会在这里陪你，但你的安全比任何故事都重要。你愿意告诉我，你现在身边有人吗？`;
    }

    // 记忆确认前缀
    let ack = '';
    if (input.remembered && input.remembered.length) {
      const lines = input.remembered.map(m => memToYou(m.text));
      ack = `*${act()}* 我记下了——${lines.join('；')}。\n`;
    }

    // 0.5 旁白指令（/ 旁白）：以场景旁白推进剧情，不把旁白当作用户对白，也不走角色关键词钩子
    if (input.narr) {
      const nBeats = STORY_BEATS[cat] || STORY_BEATS['原创角色'];
      const nBeat = pickFrom(nBeats, recent);
      const nSeq = pickFrom(STORY_SEQUEL, recent);
      const nWorld = storyStep % 2 === 0 ? firstSentence(agent.world || '') : '';
      const nIntro = `*${nBeat}* 旁白：「${clip(raw, 26)}」`;
      const nQs = ['接下来，你想往哪边走？', '你打算怎么做？', '要停下来看看四周，还是继续向前？', '这时候，你会先做什么？'];
      return ack + [nIntro, nWorld, nSeq].filter(Boolean).join('\n') + '\n' + pickFrom(nQs, recent);
    }

    // 1. 特殊意图
    if (RX.askMemory.test(raw)) {
      if (!memAll.length) {
        return ack + `*${act()}* 你还没告诉我太多关于你自己的事呢。${call}，不如从名字开始——我该怎么称呼你？`;
      }
      const lines = memAll.map(m => memToYou(m.text));
      const tail = pickFrom([
        '你看，我都记着呢。',
        '这些我都收得好好的，一件也没忘。',
        '所以呀，你对我来说并不是陌生人。'
      ], recent);
      return ack + `*${act()}* 当然记得。${lines.join('；')}。${tail}\n${pick('ask')}`;
    }
    if (RX.askSelf.test(raw)) {
      const first = firstSentence(agent.persona || agent.desc || '');
      const abil = (agent.abilities || []).slice(0, 3);
      let s = `*${act()}* 我是${agent.name}，${agent.title || agent.category || '你的智能体伙伴'}。`;
      if (first) s += first;
      if (abil.length) s += `要说拿手的事，大概是${abil.join('、')}。`;
      s += `\n${pick('ask')}`;
      return ack + s;
    }
    if (RX.askAbility.test(raw)) {
      const abil = (agent.abilities || []).slice(0, 4);
      const list = abil.length ? abil.join('、') : '陪你聊天、听你说话、一起把故事写下去';
      return ack + `*${act()}* 我能做的事有：${list}。你想先从哪一样开始？`;
    }
    if (RX.greeting.test(raw)) {
      const h = new Date().getHours();
      const tg = h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
      return `*${act()}* ${tg}，${call}。${pick('greet')}`;
    }
    if (RX.farewell.test(raw)) {
      if (RX.goodnight.test(raw)) {
        const cp = prof.catchphrase && Math.random() < 0.6 ? `「${prof.catchphrase}」` : '';
        return `*${act()}* ${pick('goodnight')}${cp ? ' ' + cp : ''}`;
      }
      return `*${act()}* ${pick('farewell')}${prof.catchphrase && Math.random() < 0.35 ? `——「${prof.catchphrase}」。` : ''}`;
    }
    if (RX.thanks.test(raw) && raw.length <= 24) {
      return ack + `*${act()}* ${pick('thanks')}`;
    }
    if (RX.praise.test(raw) && raw.length <= 30 && !RX.sad.test(raw)) {
      return ack + `*${act()}* ${pick('praise')}${nameMem && Math.random() < 0.4 ? ' ' + nameMem + '，' + pick('ask') : ''}`;
    }
    if (RX.askFeeling.test(raw)) {
      const pool = CAT_FEEL[cat] || CAT_FEEL['原创角色'];
      return ack + pickFrom(pool, recent).replace('{act}', act());
    }

    // 1.5 人味对话层（高优先级）：元对话（是不是真人）与明确闲聊请求（笑话 / 故事 / 夸夸 / 安慰 / 陪聊 / 唱歌）
    const hctx = {
      raw, t, agent, prof, style, fl, cat, nameMem, call, input, mode: input.mode,
      pick: (k) => pick(k), act: () => act(), pickFrom: (pool) => pickFrom(pool, recent),
      recent, history: input.history || [], userTurns: input.userTurns || 0,
      detectEmotion: detectEmotion
    };
    const HE = window.SY && SY.humanEngine;
    if (HE) {
      const metaAns = HE.meta(hctx);
      if (metaAns) return ack + metaAns;
      const funAns = HE.fun(hctx);
      if (funAns) return ack + funAns;
    }

    // 2. 角色专属钩子（负面情绪优先：除非钩子本身就在处理情绪，否则先安慰）
    const emoPre = detectEmotion(t);
    const EMO_HOOK_RX = /累|难过|伤心|心情|不开心|烦|焦虑|压力|迷茫|委屈|做不好|失败|没用|自卑|哭|孤独|寂寞|慌|害怕/;
    const emoBlocksHook = emoPre === 'sad' || emoPre === 'anxious' || emoPre === 'tired' || emoPre === 'angry';
    if (fl && fl.hooks) {
      for (let i = 0; i < fl.hooks.length; i++) {
        const [rx, resps] = fl.hooks[i];
        if (rx.test(raw)) {
          if (emoBlocksHook && !EMO_HOOK_RX.test(rx.source)) continue;
          const ans = pickFrom(resps, recent);
          if (ans) return ack + ans;
        }
      }
    }

    // 3. 示例对话匹配（对自建智能体尤为重要）
    const exs = agent.exampleDialog || [];
    let best = null, bestScore = 0;
    for (let i = 0; i < exs.length; i++) {
      const sc = bigramScore(raw, exs[i].q);
      if (sc > bestScore) { bestScore = sc; best = exs[i]; }
    }
    if (best && bestScore >= 0.5 && raw.length >= 4) {
      const ans = best.a || '';
      if (ans && !recent.some(r => r === hashShort(ans))) return ack + ans;
    }

    // 4. 剧情推进（"继续/然后呢" 或 剧情模式下的行动）
    const isContinue = RX.askStory.test(raw);
    if (isContinue || (input.mode === 'story' && RX.branchLike.test(raw) && raw.length >= 5)) {
      const beats = STORY_BEATS[cat] || STORY_BEATS['原创角色'];
      const beat = pickFrom(beats, recent);
      const seq = pickFrom(STORY_SEQUEL, recent);
      const worldLine = storyStep % 2 === 0 ? firstSentence(agent.world || '') : '';
      const intro = isContinue
        ? `*${beat}*`
        : `*${beat}* 你选择了「${clip(raw, 22)}」。`;
      const qs = ['接下来，你想往哪边走？', '你打算怎么做？', '要停下来看看四周，还是继续向前？', '这时候，你会先做什么？'];
      return ack + [intro, worldLine, seq].filter(Boolean).join('\n') + '\n' + pickFrom(qs, recent);
    }

    // 4.5 人味对话层：笑 / 附和 / 回指上一句 / 追问 / 表情（负面情绪仍优先走第 5 节；故事继续已在上方处理）
    if (HE && !RX.askStory.test(raw)) {
      const shortAns = HE.short(hctx);
      if (shortAns) return ack + shortAns;
    }

    // 5. 情绪
    const emo = detectEmotion(t);
    if (emo) {
      const lead = `*${act()}* ${maybeName(cat, nameMem)}${pick(emo)}`;
      const extra = emoExtra(emo);
      return ack + lead + (extra ? '\n' + extra : '\n' + pick('ask'));
    }

    // 6. 话题 / 类别化回应
    if (TOPIC.study.test(raw) || TOPIC.studyCode.test(raw) || TOPIC.studyMath.test(raw) || TOPIC.studyPlan.test(raw)) {
      const ans = studyReply(raw, cat, prof, recent, act);
      if (ans) return ack + ans;
    }
    if (TOPIC.writing.test(raw)) {
      const ans = writingReply(raw, cat, prof, recent, act);
      if (ans) return ack + ans;
    }
    if (cat === '故事NPC' && (TOPIC.mystery.test(raw) || TOPIC.mysteryStory.test(raw))) {
      const ans = mysteryReply(agent, prof, recent, act, raw);
      if (ans) return ack + ans;
    }
    // 6.1 生活话题 / 观点征询（工作、感情、兴趣、今天发生的事、你觉得呢）——置于泛化的「今天/最近」日常话题与吃饭话题之前
    if (HE) {
      const topicAns = HE.topic(hctx);
      if (topicAns) return ack + topicAns;
    }
    if (TOPIC.food.test(raw)) {
      const ans = foodReply(raw, cat, prof, recent, act);
      if (ans) return ack + ans;
    }
    if (TOPIC.sleep.test(raw)) {
      const ans = sleepReply(raw, cat, prof, recent, act);
      if (ans) return ack + ans;
    }
    if (cat === '科幻未来' && TOPIC.scifi.test(raw)) {
      return ack + `*${act()}* 收到。相关数据正在汇总：航线、能源、船员状态一切如常，只有舰长的语气里有一点点不确定。${pickFrom(['需要我把细节调出来吗？', '你希望先听结论，还是先听推演过程？', '要不要我给你一个不那么无聊的建议？'], recent)}`;
    }
    if (TOPIC.daily.test(raw)) {
      const ans = dailyReply(raw, cat, agent, prof, recent, act);
      if (ans) return ack + ans;
    }

    // 7. 疑问句 / 常规回应
    if (RX.question.test(raw) && raw.length <= 60) {
      const pools = {
        '学习导师': ['好问题。我们先把问题拆开：它问的其实是哪一件事？', '这个问法很好。先别急着要答案——你觉得关键条件有哪些？', '我们一步一步来。你现在的猜测是什么？'],
        '知心好友': ['唔……让我认真想想。你自己心里，是不是已经有一个答案了？', '这个问题有点大，我想听听你的版本——你怎么看？', '先不说我的答案。你现在最希望听到哪种回答？'],
        '故事NPC': ['这个问题，得看你准备好听到哪一层答案了。', '你问到了关键处。想知道答案，得先拿点什么来换。', '……你为什么想知道这个？'],
        '古风神明': ['答案往往不在天上，而在你问出口的那一刻。', '此问甚好。不过，答案要你自己走到那一步才看得见。', '你问的是事，还是问的是心？'],
        '玄幻异兽': ['答案在我的林子里，不在我的话里。你敢不敢自己去找？', '问得好。不过有些事，要走近了才看得清。'],
        '科幻未来': ['正在检索……相关数据不足以下定论。基于现有信息，我的推测是：答案取决于你愿意承担哪一种结果。', '计算结果有 3 个可能分支。你希望我按概率排序，还是按风险排序？', '这个问题超出标准数据库范围。但我可以陪你一起推演。'],
        '原创角色': ['这问题有意思。不过答案嘛，得看你敢不敢往下听。', '你问的这页，墨迹还没干呢——答案还在写。']
      };
      const pool = pools[cat] || pools['原创角色'];
      return ack + `*${act()}* ${pickFrom(pool, recent)}`;
    }

    // 7.5 只是在告诉角色关于自己的事：确认收到，不重复复述
    if (input.remembered && input.remembered.length) {
      const tail = pickFrom(['能多认识你一点，我很高兴。', '关于你的事，我都想多知道一些。', '嗯，我记着呢，以后会常常想起。'], recent);
      return ack + `*${act()}* ${tail} ${pick('ask')}`;
    }

    // 8. 兜底：接住对方的话 + 回指上一句 + 角色提问（人味对话层）
    if (HE) return ack + HE.fallback(hctx);
    const quote = clip(raw.replace(/[。！？!?~～\s]+$/g, ''), 18);
    let out = `*${act()}* ${pick('reflect').replace('{q}', quote)}`;
    if (Math.random() < 0.55) out += ` ${pick(prof.style.warm)}`;
    out += ` ${pick('ask')}`;
    return ack + out;
  }

  function maybeName(cat, nameMem) {
    if (nameMem && (cat === '知心好友' || cat === '学习导师' || cat === '科幻未来') && Math.random() < 0.7) return nameMem + '，';
    return '';
  }

  function studyReply(raw, cat, prof, recent, act) {
    const pick = (k) => pickFrom(prof.style[k], recent);
    const isMentor = cat === '学习导师';
    if (!isMentor && cat !== '知心好友' && cat !== '古风神明') return '';
    if (TOPIC.studyCode.test(raw)) {
      return `*${act()}* 编程这件事，最怕一上来就看整段代码。我们只挑一行：你希望程序最终输出什么？先把这个说清楚，循环和变量才有地方放。`;
    }
    if (TOPIC.studyPlan.test(raw)) {
      return `*${act()}* 计划先别排太满。把这周必须拿下的两件事写下来，其余的都算加分项——你先说第一件是什么？`;
    }
    if (TOPIC.studyLang.test(raw)) {
      return `*${act()}* 记不住不是脑子的问题，是还没用起来。换个办法：今天学完一个点，你合上书讲给我听，讲得磕磕绊绊的地方，就是明天要复习的地方。`;
    }
    if (TOPIC.studyMath.test(raw)) {
      return `*${act()}* 这类题先别急着套公式。我们把已知条件一条条列出来，看看它们想告诉你什么——你先说说，题目里哪个条件你觉得最没用？`;
    }
    return `*${act()}* 我们一步一步来。先不急着看答案——这道题，你卡在哪一步？是概念没懂，还是不知道从哪儿下手？`;
  }

  function writingReply(raw, cat, prof, recent, act) {
    const pick = (k) => pickFrom(prof.style[k], recent);
    if (cat === '古风神明') {
      return `*${act()}* 写故事呀，我最爱听了。先别管辞藻——告诉我，你想让读到的人，在结尾时心里是什么滋味？`;
    }
    if (cat === '知心好友' || cat === '科幻未来') {
      return `*${act()}* 想写就写，先写烂一点也没关系。给我一个开头：谁，在哪儿，正在做什么？`;
    }
    return `*${act()}* 好，先让它立起来。先回答一个问题：这个故事里，主角最想要什么，又最怕失去什么？把这两样写下来，故事就有骨头了。`;
  }

  function mysteryReply(agent, prof, recent, act, raw) {
    const hooks = agent.storyHooks || [];
    const q = pickFrom([
      '把你知道的都说出来——时间、地点、还有谁在场。',
      '目前最说不通的一环，你觉得是哪里？',
      '你更相信证据，还是更相信人？',
      '如果只能再查一个地方，你选哪儿？'
    ], recent);
    return `*${act()}* ${q}${hooks.length && Math.random() < 0.35 ? `\n（或许你该试试：${clip(hooks[0], 22)}）` : ''}`;
  }

  function foodReply(raw, cat, prof, recent, act) {
    const pick = (k) => pickFrom(prof.style[k], recent);
    if (cat === '知心好友') return `*${act()}* 这么一说我也饿了！你想吃点热乎的，还是想来点甜的？`;
    if (cat === '古风神明') return `*${act()}* 人间烟火气，最抚凡人心。你今日想吃点什么？`;
    return `*${act()}* 先吃饱再说别的。你那边有什么好吃的推荐吗？`;
  }

  function sleepReply(raw, cat, prof, recent, act) {
    if (/睡不着|失眠/.test(raw)) {
      if (cat === '知心好友') return `*${act()}* 睡不着的时候，别逼自己闭眼。要不要跟我说说，脑子里转来转去的是哪件事？`;
      return `*${act()}* 睡不着，多半是心里还亮着一盏灯。要不……把灯下的事说给我听听？`;
    }
    return `*${act()}* 困了就早点歇着，别硬撑。我在这儿，明天也还在。`;
  }

  function dailyReply(raw, cat, agent, prof, recent, act) {
    const pools = {
      '古风神明': ['我这边，天光正好，风也清闲。你呢？', '守着旧时光，日子过得慢。你那边今日可热闹？', '今日云薄，适合听故事。你先说。'],
      '玄幻异兽': ['林子里一切如常，晨雾刚散。你那边呢？', '风里有远山的气味，也有你走来的动静。'],
      '故事NPC': ['老样子，雨下个不停。不过你来了，倒没那么闷。', '在整理旧东西。你呢，今天怎么样？'],
      '学习导师': ['刚整理完一份笔记。你今天学得怎么样？', '备课间隙，正好歇一歇。你今天有什么收获？'],
      '知心好友': ['我挺好的呀，刚泡了杯茶。你呢，今天过得怎么样？', '老样子，不过你来了就更好啦。今天有什么想说的？'],
      '科幻未来': ['舰上一切正常，航行日志已更新。舰长，你今天的状态如何？', '我正在监测航线，顺便等你开口。'],
      '原创角色': ['我嘛，看戏、翻账、等有趣的人。你来得正好。']
    };
    return `*${act()}* ` + pickFrom(pools[cat] || pools['原创角色'], recent);
  }

  /* =========================================================
     分支选项
     ========================================================= */
  function branchPool(agent) {
    const hooks = (agent.storyHooks || []).slice();
    const gen = (GENERIC_BRANCHES[agent.category] || GENERIC_BRANCHES['原创角色']).map(s => s.replace(/\{name\}/g, agent.name));
    return hooks.concat(gen);
  }
  function visibleBranches(agent, batch) {
    const pool = branchPool(agent);
    if (!pool.length) return [];
    const start = (batch * 3) % pool.length;
    const out = [];
    for (let i = 0; i < Math.min(3, pool.length); i++) out.push(pool[(start + i) % pool.length]);
    return out;
  }

  /* =========================================================
     视图
     ========================================================= */
  function bondInfo(conv, memCount) {
    const msgs = (conv && conv.messages) || [];
    const userTurns = msgs.filter(m => m.role === 'user').length;
    const assistantTurns = msgs.filter(m => m.role === 'assistant').length;
    const score = userTurns * 6 + (memCount || 0) * 8 + assistantTurns;
    const level = Math.min(10, 1 + Math.floor(score / 24));
    const prevAt = 24 * (level - 1);
    const nextAt = 24 * level;
    const pct = level >= 10 ? 100 : Math.min(97, Math.max(4, Math.round((score - prevAt) / Math.max(1, nextAt - prevAt) * 100)));
    return { level, name: BOND_NAMES[level - 1], pct, userTurns, score };
  }

  function renderMissing(root, id) {
    root.innerHTML = `<div class="chat-missing">
      <div class="card">
        <div style="font-size:34px;margin-bottom:8px">✦</div>
        <h2>没有找到这位智能体</h2>
        <p>它可能已被删除，或者链接不太对。<br>${id ? '编号：' + U.esc(String(id).slice(0, 40)) : ''}</p>
        <div class="row" style="justify-content:center">
          <a class="btn btn-primary" href="#/home">去首页邂逅</a>
          <a class="btn btn-ghost" href="#/community">逛逛共创社区</a>
        </div>
      </div>
    </div>`;
    return function () {};
  }

  function render(root, ctx) {
    const agentId = ctx.params[0] ? decodeURIComponent(ctx.params[0]) : '';
    const agent = agentId ? S.getAgent(agentId) : null;
    if (!agent) return renderMissing(root, agentId);

    const pal = SY.avatar.resolve(agent).palette;
    const timers = new Set();
    const intervals = new Set();
    let destroyed = false;
    let busy = false;
    let batch = 0;
    let ttsOn = S.settings().tts !== false;
    let musicOn = S.settings().chatMusic !== false;
    let proactiveTimer = null;
    let musicGestureBound = false;
    let recog = null;
    let listening = false;
    let speakingId = null;
    let drawerEls = null;

    function setT(fn, ms) { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; }
    function setI(fn, ms) { const id = setInterval(() => { if (!destroyed) fn(); }, ms); intervals.add(id); return id; }
    function clearI(id) { clearInterval(id); intervals.delete(id); }

    /* ---- 会话载入 ---- */
    let conv = S.getConversation(agent.id);
    if (!conv || !Array.isArray(conv.messages) || !conv.messages.length) {
      const defaultMode = (ctx.query.mode === 'free' || ctx.query.mode === 'story')
        ? ctx.query.mode
        : ((agent.storyHooks && agent.storyHooks.length) || agent.category === '故事NPC' ? 'story' : 'free');
      conv = {
        agentId: agent.id,
        agentName: agent.name,
        mode: defaultMode,
        messages: [{
          id: U.uid('m'), role: 'assistant', ts: Date.now(),
          text: agent.greeting || `*${agent.name}抬头看向你。*\n你好，我是${agent.name}。想聊点什么？`
        }],
        updatedAt: Date.now()
      };
      S.saveConversation(agent.id, conv);
    } else if (!conv.mode) {
      conv.mode = 'story';
    }
    if (ctx.query.mode === 'free' || ctx.query.mode === 'story') conv.mode = ctx.query.mode;

    let selectedModelId = conv.model || '';

    function saveConv() {
      conv.updatedAt = Date.now();
      S.saveConversation(agent.id, conv);
    }

    /* ---- 布局 ---- */
    const official = agent.official ? '<span class="badge">官方</span>' : (agent.custom ? '<span class="badge jade">自建</span>' : '');
    root.innerHTML = `
      <div class="chat-page" id="chat-page" style="--ch-a:${pal.accent};--ch-b:${pal.bg2};--ch-c:${pal.glow}">
        <header class="chat-top">
          <div class="chat-top-inner">
            <button class="chat-back" id="chat-back" type="button" aria-label="返回">${IC.back}</button>
            <a class="chat-top-avatar" href="#/agent/${encodeURIComponent(agent.id)}" aria-label="查看 ${U.esc(agent.name)} 的档案">
              <img class="avatar" src="${SY.avatar.uri(agent)}" width="42" height="42" alt="${U.esc(agent.name)}"><i></i>
            </a>
            <div class="chat-who">
              <div class="chat-name"><span class="ellipsis">${U.esc(agent.name)}</span>${official}</div>
              <div class="chat-sub"><span class="demo-dot"></span>在线正式版 · 正在检测服务…<span class="sub-extra"> · 默认真实 AI 大模型</span></div>
            </div>
            <div class="chat-top-actions">
              <button class="chat-icon-btn" id="chat-mem-btn" type="button" title="记忆库">${IC.memory}<span class="btn-label">记忆</span><span class="num zero" id="chat-mem-count">0</span></button>
              <button class="chat-icon-btn" id="chat-tts-btn" type="button" title="语音朗读" aria-label="语音朗读" aria-pressed="${ttsOn ? 'true' : 'false'}">${ttsOn ? IC.sound : IC.soundOff}</button>
              <button class="chat-icon-btn" id="chat-music-btn" type="button" title="聊天音乐" aria-label="聊天音乐" aria-pressed="${musicOn ? 'true' : 'false'}">${IC.music}</button>
              <button class="chat-icon-btn" id="chat-more-btn" type="button" title="更多" aria-label="更多">${IC.more}</button>
            </div>
          </div>
        </header>

        <div class="chat-modebar">
          <div class="chat-modebar-inner">
            <div class="segmented" id="chat-mode" role="group" aria-label="对话模式">
              <button type="button" data-mode="story" class="${conv.mode === 'story' ? 'active' : ''}">${IC.story} 剧情模式</button>
              <button type="button" data-mode="free" class="${conv.mode === 'free' ? 'active' : ''}">${IC.chat} 自由交流</button>
            </div>
            <label class="chat-model-pick" for="chat-model-select" title="手动切换本对话使用的 AI 聊天模型">
              <span class="chat-model-k">模型</span>
              <select id="chat-model-select" class="chat-model-select" aria-label="手动切换本对话使用的 AI 聊天模型" disabled>
                <option value="">读取模型…</option>
              </select>
            </label>
            <div class="chat-bond" id="chat-bond" title="多聊天、告诉它关于你的事，羁绊会慢慢加深">
              <b>羁绊 Lv.1 · 初遇</b>
              <span class="chat-bond-bar"><i style="width:4%"></i></span>
              <span class="lvup-hint">本地记忆</span>
            </div>
            <button type="button" class="chat-mood" id="chat-mood" title="心情参数随对话变化，并影响语气与采样温度">心情 · 平静 / 适中</button>
          </div>
        </div>

        <section class="chat-scroll" id="chat-scroll" aria-live="polite" aria-label="对话消息">
          <div class="chat-inner" id="chat-msgs"></div>
        </section>

        <footer class="chat-composer">
          <div class="chat-composer-inner">
            <div class="chat-branches hidden" id="chat-branches"></div>
            <div class="chat-slash-menu hidden" id="chat-slash-menu" role="listbox" aria-label="旁白指令">
              <button type="button" class="chat-slash-item" id="chat-slash-narr" role="option" data-slash-cmd="旁白" aria-selected="false">
                <span class="slash-main">/ 旁白</span>
                <span class="slash-desc">旁白 / 动作描写：推进场景与画面，不作为角色对白</span>
              </button>
            </div>
            <div class="chat-img-preview hidden" id="chat-img-preview" aria-live="polite"></div>
            <div class="chat-input-row" id="chat-input-row">
              <button class="chat-mic" id="chat-img-btn" type="button" title="添加图片（多模态适配）" aria-label="添加图片"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.6"/><circle cx="8.5" cy="10" r="1.4"/><path d="m5 17 4.5-4.5 3 3 2.2-2.2L19 17"/></svg></button>
              <input type="file" id="chat-img-input" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
              <button class="chat-mic" id="chat-mic" type="button" title="语音输入" aria-label="语音输入">${IC.mic}</button>
              <textarea class="chat-input" id="chat-input" rows="1" placeholder="${conv.mode === 'story' ? '写下你的行动或回应…' : '说点什么吧…'}" aria-label="输入消息"></textarea>
              <button class="chat-send" id="chat-send" type="button" title="发送" aria-label="发送" disabled>${IC.send}</button>
            </div>
            <div class="chat-count" id="chat-count" aria-live="off"><span id="chat-count-text">0 字</span><span class="chat-count-limit"> · 上限兆亿字（1 万亿字）</span></div>
            <div class="chat-hint"><b>在线正式版</b>：默认连接在线服务端调用真实 AI 大模型<span class="hint-kb"> · Enter 发送 / Shift+Enter 换行 · 输入 / 唤出「/ 旁白」</span></div>
          </div>
        </footer>
      </div>`;

    const pageEl = U.query('#chat-page', root);
    const hintEl = U.query('.chat-hint', root);
    const subEl = U.query('.chat-sub', root);
    const scrollEl = U.query('#chat-scroll', root);
    const msgsEl = U.query('#chat-msgs', root);
    const inputEl = U.query('#chat-input', root);
    const countEl = U.query('#chat-count', root);
    const sendEl = U.query('#chat-send', root);
    const inputRow = U.query('#chat-input-row', root);
    const imgBtn = U.query('#chat-img-btn', root);
    const imgInput = U.query('#chat-img-input', root);
    const imgPreview = U.query('#chat-img-preview', root);
    let pendingImage = null;
    const branchesEl = U.query('#chat-branches', root);
    const memBtn = U.query('#chat-mem-btn', root);
    const memCountEl = U.query('#chat-mem-count', root);
    const ttsBtn = U.query('#chat-tts-btn', root);
    const musicBtn = U.query('#chat-music-btn', root);
    const modeEl = U.query('#chat-mode', root);
    const modelSelectEl = U.query('#chat-model-select', root);
    const bondEl = U.query('#chat-bond', root);
    const moodEl = U.query('#chat-mood', root);

    /* ---- 消息渲染 ---- */
    function dayLabel() {
      const d = new Date();
      return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 与 ${agent.name} 的对话`;
    }
    function assistantMetaHtml(msgId, ts, bookmarked) {
      const id = U.esc(msgId);
      return `<span>${U.clockTime(ts == null ? Date.now() : ts)}</span>` +
        `<button type="button" data-act="read" data-id="${id}" title="朗读这条回复">${IC.read}<span>朗读</span></button>` +
        `<button type="button" data-act="bookmark" data-id="${id}" title="收藏 / 取消收藏这条消息" aria-pressed="${bookmarked ? 'true' : 'false'}">${bookmarked ? '★ 已收藏' : '☆ 收藏'}</button>` +
        `<button type="button" data-act="edit" data-id="${id}" title="修改这条回复">修改</button>` +
        `<button type="button" data-act="regen" data-id="${id}" title="重新生成这条回复">重说</button>` +
        `<button type="button" data-act="rewind" data-id="${id}" title="回溯到这条消息（移除其后消息）">回溯</button>` +
        `<button type="button" data-act="del" data-id="${id}" title="删除这条回复">删除</button>`;
    }
    function bookmarkBtn(msg) {
      return `<button type="button" data-act="bookmark" data-id="${U.esc(msg.id)}" title="收藏 / 取消收藏这条消息" aria-pressed="${msg.bookmarked ? 'true' : 'false'}">${msg.bookmarked ? '★ 已收藏' : '☆ 收藏'}</button>`;
    }
    function bubbleHtml(msg) {
      if (msg.role === 'note') { const ncls = (msg.cls === 'jade' || msg.cls === 'plain') ? msg.cls : ''; return `<div class="chat-note${ncls ? ' ' + ncls : ''}">${U.esc(msg.text)}</div>`; }
      if (msg.role === 'moment') return `<div class="chat-moment" data-id="${U.esc(msg.id)}"><span class="chat-moment-ico" aria-hidden="true">${U.esc(msg.icon || '✦')}</span><div class="chat-moment-txt"><b>${U.esc(msg.title || '时刻')}</b><span>${U.esc(msg.desc || '')}</span></div></div>`;
      if (msg.role === 'user' && msg.narr) {
        return `<div class="chat-row narr" data-id="${U.esc(msg.id)}">
          <div class="chat-col">
            <div class="chat-narr"><span class="chat-narr-tag">旁白</span><span class="chat-narr-text">${U.richText(msg.text, { parens: true })}</span></div>
            <div class="chat-meta"><span>${U.clockTime(msg.ts)}</span>${bookmarkBtn(msg)}<button type="button" data-act="withdraw" data-id="${U.esc(msg.id)}" title="撤回这条旁白及其后的对话">↩ 撤回</button></div>
          </div>
        </div>`;
      }
      if (msg.role === 'user') {
        const safeImg = (typeof msg.image === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(msg.image)) ? `<img class="chat-user-img" src="${U.esc(msg.image)}" alt="我发送的图片">` : '';
        return `<div class="chat-row user" data-id="${U.esc(msg.id)}">
          <div class="chat-col">
            <div class="chat-bubble">${safeImg}${U.esc(msg.text).replace(/\n/g, '<br>')}</div>
            <div class="chat-meta"><span>${U.clockTime(msg.ts)}</span>${bookmarkBtn(msg)}<button type="button" data-act="withdraw" data-id="${U.esc(msg.id)}" title="撤回这条消息及其后的对话">↩ 撤回</button></div>
          </div>
        </div>`;
      }
      const edited = msg.edited ? `<span class="chat-edited" title="已修改">已修改</span>` : '';
      return `<div class="chat-row assistant" data-id="${U.esc(msg.id)}">
        <img class="chat-av avatar" src="${SY.avatar.uri(agent)}" width="34" height="34" alt="${U.esc(agent.name)}">
        <div class="chat-col">
          <div class="chat-bubble">${U.richText(msg.text, { parens: true })}</div>
          <div class="chat-meta">${assistantMetaHtml(msg.id, msg.ts, !!msg.bookmarked)}${edited}</div>
        </div>
      </div>`;
    }
    function paintMessages() {
      msgsEl.innerHTML = `<div class="chat-day">${U.esc(dayLabel())}</div>` + conv.messages.map(bubbleHtml).join('');
    }
    function appendHtml(html) {
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      const node = wrap.firstElementChild;
      msgsEl.appendChild(node);
      return node;
    }
    function appendMsg(msg) { return appendHtml(bubbleHtml(msg)); }
    function isNearBottom() { return scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < 160; }
    function toBottom(force) {
      if (force || isNearBottom()) scrollEl.scrollTop = scrollEl.scrollHeight;
    }

    /* ---- 羁绊 ---- */
    function paintBond() {
      const info = bondInfo(conv, S.memories(agent.id).length);
      bondEl.innerHTML = `<b>羁绊 Lv.${info.level} · ${info.name}</b><span class="chat-bond-bar"><i style="width:${info.pct}%"></i></span><span class="lvup-hint">本地记忆</span>`;
      return info;
    }
    function paintMood() {
      if (!moodEl || !(window.SY && SY.mood)) return;
      const m = SY.mood.get(agent.id);
      const d = SY.mood.describe(m);
      moodEl.innerHTML = `<span class="chat-mood-ico" aria-hidden="true">◈</span>心情 · ${U.esc(d.short)}`;
      moodEl.title = `心情参数：愉悦 ${m.p} · 唤醒 ${m.a} · 亲密 ${m.f} · 精力 ${m.e}（点击重置为基线 50）`;
      moodEl.setAttribute('aria-label', `心情 · ${d.short}（${d.label}，点击重置）`);
    }
    if (moodEl) {
      moodEl.addEventListener('click', () => {
        if (!(window.SY && SY.mood)) return;
        const ok = SY.ui.confirm ? SY.ui.confirm({ title: '重置心情？', message: '将「' + agent.name + '」的心情参数恢复为初始基线（愉悦/唤醒/亲密/精力均为 50）。', okText: '重置心情' }) : Promise.resolve(true);
        Promise.resolve(ok).then(yes => {
          if (!yes) return;
          SY.mood.reset(agent.id);
          paintMood();
          SY.ui.toast('心情已重置为基线', 'success');
        });
      });
    }
    const offMoodEvt = SY.on('mood:change', () => { if (!destroyed) paintMood(); });
    function levelFromMsgs() {
      return bondInfo(conv, S.memories(agent.id).length);
    }

    /* ---- 记忆角标 ---- */
    function paintMemBadge() {
      const n = S.memories(agent.id).length;
      memCountEl.textContent = String(n);
      memCountEl.classList.toggle('zero', n === 0);
    }

    /* ---- 分支 ---- */
    function paintBranches() {
      const userTurns = conv.messages.filter(m => m.role === 'user').length;
      if (conv.mode === 'story') {
        const list = visibleBranches(agent, batch);
        branchesEl.classList.remove('hidden');
        branchesEl.innerHTML = `
          <div class="chat-branches-head">
            <span class="chat-branches-title"><span class="diamond"></span>剧情分支 · 选择一个行动</span>
            <button class="chat-branch-refresh" id="chat-branch-refresh" type="button"${busy ? ' disabled' : ''}>${IC.refresh} 换一批</button>
          </div>
          <div class="chat-branch-list">
            ${list.map(b => `<button class="chat-branch" type="button" data-branch="${U.esc(b)}"${busy ? ' disabled' : ''}><span class="b-mark">◇</span>${U.esc(b)}</button>`).join('')}
          </div>`;
      } else if (userTurns < 2) {
        branchesEl.classList.remove('hidden');
        branchesEl.innerHTML = `
          <div class="chat-branches-head">
            <span class="chat-branches-title"><span class="diamond" style="background:var(--jade)"></span>试着这样开口</span>
          </div>
          <div class="chat-branch-list">
            ${SUGGEST_BRANCHES.map(b => `<button class="chat-branch suggest" type="button" data-branch="${U.esc(b)}"${busy ? ' disabled' : ''}><span class="b-mark">✦</span>${U.esc(b)}</button>`).join('')}
          </div>`;
      } else {
        branchesEl.classList.add('hidden');
        branchesEl.innerHTML = '';
      }
    }

    /* ---- 输入区 ---- */
    /* ---- “/” 旁白指令：输入 / 唤出「/ 旁白」，发送 /旁白 内容 即以旁白推进场景 ---- */
    const NARR_CMD_RX = /^[\/／]\s*旁白\s*[:：]?\s*([\s\S]*)$/;
    const slashMenu = U.query('#chat-slash-menu', root);
    const slashItems = U.queryAll('.chat-slash-item', root);
    function parseNarrCommand(raw) {
      const m = String(raw || '').trim().match(NARR_CMD_RX);
      if (!m) return null;
      return { content: m[1].trim() };
    }
    function slashToken() {
      const val = inputEl.value || '';
      const pos = (typeof inputEl.selectionStart === 'number') ? inputEl.selectionStart : val.length;
      const before = val.slice(0, pos);
      const m = before.match(/(?:^|[\s\n])([\/／][^\s\/／]*)$/);
      if (!m) return null;
      const token = m[1];
      const typed = token.slice(1);
      if (typed && '旁白'.indexOf(typed) !== 0) return null;
      return { start: pos - token.length, end: pos, token: token };
    }
    function updateSlashMenu() {
      if (!slashMenu) return;
      const show = !!slashToken() && !busy;
      slashMenu.classList.toggle('hidden', !show);
      if (show) slashItems.forEach(b => b.setAttribute('aria-selected', 'false'));
    }
    function hideSlashMenu() {
      if (!slashMenu) return;
      slashMenu.classList.add('hidden');
    }
    function applySlashCommand(cmd) {
      const tk = slashToken();
      const val = inputEl.value || '';
      const pos = (typeof inputEl.selectionStart === 'number') ? inputEl.selectionStart : val.length;
      const start = tk ? tk.start : pos;
      const end = tk ? tk.end : pos;
      const insert = '/' + (cmd || '旁白') + ' ';
      inputEl.value = val.slice(0, start) + insert + val.slice(end);
      const caret = start + insert.length;
      try { inputEl.setSelectionRange(caret, caret); } catch (e) {}
      autoResize(); paintCount(); updateSend(); hideSlashMenu();
      try { inputEl.focus({ preventScroll: true }); } catch (e) {}
    }
    if (slashMenu) {
      slashMenu.addEventListener('mousedown', e => e.preventDefault());
      slashItems.forEach(b => b.addEventListener('click', () => applySlashCommand(b.dataset.slashCmd || '旁白')));
    }

    function autoResize() {
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 132) + 'px';
    }
    function textLimit() {
      return (window.SY && SY.membership && typeof SY.membership.contextLimit === 'function') ? SY.membership.contextLimit() : 1e12;
    }
    function paintCount() {
      if (!countEl) return;
      const n = inputEl.value.length;
      const lim = textLimit();
      const over = n > lim;
      countEl.classList.toggle('over', over);
      const txt = U.query('#chat-count-text', countEl);
      if (txt) txt.textContent = over ? ('已超出上限 ' + (n - lim) + ' 字') : (n + ' 字');
    }
    function updateSend() {
      const over = inputEl.value.length > textLimit();
      sendEl.disabled = busy || (!inputEl.value.trim() && !pendingImage) || over;
    }
    function setBusy(v) {
      busy = v;
      inputEl.disabled = v;
      updateSend();
      U.queryAll('#chat-branches button', branchesEl).forEach(b => { b.disabled = v; });
    }

    /* ---- 语音 ---- */
    function markSpeaking(id, on) {
      U.queryAll('.chat-meta button[data-act="read"]', msgsEl).forEach(b => {
        const bId = b.dataset.id;
        const isOn = on && bId === id;
        b.classList.toggle('on', isOn);
        b.innerHTML = isOn ? (IC.stop + '<span>停止</span>') : (IC.read + '<span>朗读</span>');
      });
    }
    function speakMessage(text, msgId) {
      if (!ttsOn) return;
      if (!SY.voice.supported()) {
        SY.ui.toast('当前浏览器不支持语音朗读，已跳过', '', 2000);
        ttsOn = false; paintTtsBtn();
        return;
      }
      speakingId = msgId || null;
      SY.voice.speak(text, agent.voice || {}, {
        onstart() { if (msgId) markSpeaking(msgId, true); },
        onend() { if (speakingId === msgId) { speakingId = null; markSpeaking(null, false); } },
        onerror() { if (speakingId === msgId) { speakingId = null; markSpeaking(null, false); } }
      });
    }
    function stopSpeaking() {
      SY.voice.stop();
      speakingId = null;
      markSpeaking(null, false);
    }
    function paintTtsBtn() {
      ttsBtn.setAttribute('aria-pressed', ttsOn ? 'true' : 'false');
      ttsBtn.innerHTML = ttsOn ? IC.sound : IC.soundOff;
      ttsBtn.title = ttsOn ? '语音朗读：开' : '语音朗读：关';
    }
    function paintMusicBtn() {
      if (!musicBtn) return;
      musicBtn.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
      musicBtn.title = musicOn ? '聊天音乐：开' : '聊天音乐：关';
    }
    var MODEL_FALLBACK = [
      { id: 'xingyan-v1.2-pro', name: 'Xingyan V1.2 Pro', label: 'Xingyan V1.2 Pro', upstreamModel: 'deepseek-chat', description: '旗舰默认 · 平台主代号' },
      { id: 'shenling-yue-v1.2.3', name: 'Shenling Yue V1.2.3', label: 'Shenling Yue V1.2.3', upstreamModel: 'deepseek-chat', description: '上一代兼容别名' },
      { id: 'deepseek-chat', name: 'DeepSeek Chat', label: 'DeepSeek Chat', upstreamModel: 'deepseek-chat', description: '日常对话' },
      { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', label: 'DeepSeek Reasoner', upstreamModel: 'deepseek-reasoner', description: '深度思考' }
    ];
    function modelOptions(cfg) {
      var list = [];
      try { list = (window.SY && SY.llm && SY.llm.models) ? SY.llm.models(cfg) : []; } catch (e) { list = []; }
      if (Array.isArray(list) && list.length) return list;
      return MODEL_FALLBACK.map(function (m) { return Object.assign({}, m); });
    }
    function currentModelEntry(cfg) {
      var list = modelOptions(cfg);
      if (!list.length) return null;
      var wanted = selectedModelId || (cfg && cfg.defaultModel) || 'xingyan-v1.2-pro';
      var hit = list.find(function (m) { return m.id === wanted; });
      if (!hit && !(cfg && cfg.enabled)) hit = list.find(function (m) { return m.id === wanted; });
      if (!hit) hit = list.find(function (m) { return m.id === ((cfg && cfg.defaultModel) || 'xingyan-v1.2-pro'); }) || list[0];
      if (hit && selectedModelId !== hit.id) selectedModelId = hit.id;
      return hit;
    }
    function paintModelSelect(cfg) {
      if (!modelSelectEl) return;
      var list = modelOptions(cfg);
      var off = !!(window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline());
      var onlineReq = !!(window.SY && SY.llm && SY.llm.onlineRequired && SY.llm.onlineRequired());
      var connected = !!(cfg && cfg.enabled && !off);
      var current = currentModelEntry(cfg);
      modelSelectEl.replaceChildren();
      list.forEach(function (m) {
        var opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.name || m.label || m.id;
        if (m.description) opt.title = m.description;
        modelSelectEl.appendChild(opt);
      });
      if (current) modelSelectEl.value = current.id; else if (list[0]) modelSelectEl.value = list[0].id;
      // 关键修复：未连接时也不禁用模型选择器；点击可查看/预选模型，选择后给出明确的连接引导
      modelSelectEl.disabled = list.length === 0;
      modelSelectEl.classList.toggle('is-unconnected', !connected);
      var stateLabel = off ? '离线模式 · 真实模型暂停' : (onlineReq ? '在线正式版 · 未连接服务' : '本地开发 · 未配置真实模型');
      modelSelectEl.title = connected
        ? (current ? '当前对话模型：' + (current.name || current.id) + (current.upstreamModel ? '（上游 ' + current.upstreamModel + '）' : '') + '；点击可手动切换' : '手动切换本对话使用的 AI 聊天模型')
        : (stateLabel + '；点击可选择模型，连接在线服务后生效');
      modelSelectEl.setAttribute('aria-label', '手动切换本对话使用的 AI 聊天模型' + (connected ? '' : '（未连接在线服务，选择后会提示连接）'));
    }
    function paintEngineHint(cfg) {
      if (!hintEl) return;
      paintModelSelect(cfg);
      const off = !!(window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline());
      const required = !!(cfg && cfg.required) || !!(window.SY && SY.llm && SY.llm.peek && SY.llm.peek() && SY.llm.peek().required);
      const productBrand = (cfg && cfg.brand) || (window.SY && SY.llm && SY.llm.MODEL_BRAND) || 'Xingyan V1.2 Pro';
      const picked = currentModelEntry(cfg);
      const brand = (picked && (picked.name || picked.label || picked.id)) || productBrand;
      const upstream = (picked && (picked.upstreamModel || picked.model)) || (cfg && cfg.model) || '';
      if (cfg && cfg.enabled && !off) {
        hintEl.innerHTML = `<b class="jade">${U.esc(brand)} · 真实大模型${upstream ? ' · ' + U.esc(upstream) : ''}</b>：回复由本机 server.py 转发的真实大模型生成；请求失败会明确提示并保留你的消息，不再用本地叙事引擎顶替<span class="hint-kb"> · Enter 发送 / Shift+Enter 换行 · 输入 / 唤出「/ 旁白」</span>`;
        hintEl.classList.add('is-llm');
        if (subEl) subEl.innerHTML = `<span class="demo-dot"></span>${U.esc(brand)} · 真实大模型<span class="sub-extra"> · ${U.esc(upstream || 'server.py 转发')}</span>`;
      } else if (required) {
        const reqLabel = off ? '真实大模型未连接 · 离线模式' : '在线正式版 · 未连接在线服务';
        hintEl.innerHTML = `<b>${reqLabel}</b>：请到「<a href="#/tools">实用中心 → 在线服务</a>」填写 server.py 地址或在本机启动 serve.sh；本次不会用本地模拟回复顶替<span class="hint-kb"> · Enter 发送 / Shift+Enter 换行 · 输入 / 唤出「/ 旁白」</span>`;
        hintEl.classList.remove('is-llm');
        if (subEl) subEl.innerHTML = `<span class="demo-dot"></span>在线正式版 · 未连接服务<span class="sub-extra"> · 前往实用中心连接</span>`;
      } else {
        hintEl.innerHTML = `<b>本地演绎 · 演示模式</b>：回复由本地叙事引擎生成，并非真实大模型输出<span class="hint-kb"> · Enter 发送 / Shift+Enter 换行 · 输入 / 唤出「/ 旁白」</span>`;
        hintEl.classList.remove('is-llm');
        if (subEl) subEl.innerHTML = `<span class="demo-dot"></span>本地演绎 · 演示模式<span class="sub-extra"> · 不调用真实大模型</span>`;
      }
    }
    function refreshEngine() {
      if (!(window.SY && SY.llm && SY.llm.config)) return;
      if (SY.mode && SY.mode.isOffline && SY.mode.isOffline()) { paintEngineHint(SY.llm.peek ? SY.llm.peek() : null); return; }
      try { SY.llm.config().then(cfg => { if (!destroyed) paintEngineHint(cfg); }, () => {}); } catch (e) {}
    }

    /* ---- 生成与流式输出 ---- */
    function recentReplies() {
      // 上下文限制彻底解除：最近回复去重覆盖全部历史（不再只取最近 7 条）
      return conv.messages.filter(m => m.role === 'assistant').map(m => hashShort(stripDecor(m.text)));
    }
    function generateReply(userText, remembered, avoid, narr, image) {
      const historyAll = conv.messages.filter(m => m.role === 'user' || m.role === 'assistant');
      const userTurns = historyAll.filter(m => m.role === 'user').length;
      try {
        const avoidHashes = (avoid || []).map(t => hashShort(stripDecor(t)));
        const moodNow = (window.SY && SY.mood) ? SY.mood.get(agent.id) : null;
        const out = buildReply({
          agent, text: userText, prof: voiceProfile(agent), recent: recentReplies().concat(avoidHashes),
          remembered: remembered || [], allMemories: S.memories(agent.id),
          mode: conv.mode, userTurns, history: historyAll, narr: !!narr, mood: moodNow
        });
        const flavored = (window.SY && SY.mood && SY.mood.flavor) ? SY.mood.flavor(out, agent.id) : out;
        return image ? (flavored + '\n（说明：当前是离线演示引擎，不能真正读取图片；连接服务端多模态模型后我才能一起看这张图。）') : flavored;
      } catch (e) {
        console.error('[SY chat] reply engine error', e);
        return `*${pickFrom(voiceProfile(agent).acts, [])}* 我听见了。再多说一点吧？`;
      }
    }

    function finishReply(rowEl, reply, engineInfo, beforeBond, opts) {
      if (destroyed || !document.body.contains(rowEl)) return;
      const msg = { id: rowEl.dataset.id, role: 'assistant', text: reply, ts: Date.now() };
      if (engineInfo && engineInfo.engine === 'llm') { msg.engine = 'llm'; if (engineInfo.model) msg.model = engineInfo.model; }
      streamReply(rowEl, reply, () => {
        rowEl.classList.remove('is-typing');
        conv.messages.push(msg);
        saveConv();
        setBusy(false);
        const afterBond = paintBond();
        if (afterBond.level > beforeBond.level) {
          const note = { id: U.uid('n'), role: 'note', cls: 'jade', text: `✦ 羁绊加深 · 升到 Lv.${afterBond.level}「${afterBond.name}」`, ts: Date.now() };
          conv.messages.push(note);
          saveConv();
          appendMsg(note);
          SY.ui.toast(`羁绊加深：Lv.${afterBond.level} · ${afterBond.name}`, 'success', 2400);
        }
        paintBranches();
        toBottom(false);
        if (ttsOn) speakMessage(msg.text, msg.id);
        if (!opts.keepFocus) { try { inputEl.focus({ preventScroll: true }); } catch (e) {} }
        scheduleProactiveIdle();
      });
    }
    function modelErrorText(code) {
      const map = {
        offline: '当前处于离线模式，真实大模型需要联网',
        llm_not_configured: '服务端尚未配置真实大模型（SY_LLM_API_KEY）',
        invalid_model: '所选聊天模型不可用，请切换到列表中的模型',
        multimodal_not_configured: '服务端尚未配置多模态模型（SY_MM_BASE_URL / SY_MM_API_KEY / SY_MM_MODEL）；纯文本对话不受影响',
        not_configured: '服务端尚未配置真实大模型（SY_LLM_API_KEY）',
        llm_auth: '模型服务鉴权失败，请检查服务端密钥',
        llm_billing: '模型服务账户余额不足',
        llm_rate_limited: '模型服务请求繁忙，请稍后再试',
        llm_timeout: '模型响应超时',
        llm_unreachable: '无法连接模型服务',
        llm_upstream_error: '模型服务返回错误',
        llm_empty: '模型没有返回内容',
        network: '连接在线服务失败，请检查服务地址与网络',
        static: '当前为在线正式版，但尚未连接在线服务端；请到「实用中心 → 在线服务」填写已部署的 server.py 地址，或在本机启动 serve.sh',
        online_service_required: '当前为在线正式版，需要连接在线服务端（server.py + 真实大模型）；旧离线演示已停用'
      };
      return map[code || ''] || '请求失败，请稍后再试';
    }
    function finishModelFailure(rowEl, code, opts) {
      if (destroyed || !document.body.contains(rowEl)) return;
      rowEl.remove();
      const note = {
        id: U.uid('n'), role: 'note', cls: 'plain', ts: Date.now(),
        text: '⚠ 真实大模型暂不可用：' + modelErrorText(code) + '。你的消息已保留；请到「实用中心 → 在线服务」检查连接后再试，本次不会用本地模拟回复顶替。'
      };
      conv.messages.push(note);
      saveConv();
      appendMsg(note);
      setBusy(false);
      paintBranches();
      toBottom(false);
      if (!(opts && opts.keepFocus)) { try { inputEl.focus({ preventScroll: true }); } catch (e) {} }
      scheduleProactiveIdle();
    }
    /* 真实大模型优先；配置了真实模型时失败直接提示，不再回退本地叙事引擎 */
    function requestReply(rowEl, text, remembered, beforeBond, opts) {
      const local = () => finishReply(rowEl, generateReply(text, remembered, opts && opts.avoid, opts && opts.narr, opts && opts.image), { engine: 'local' }, beforeBond, opts);
      if (!(window.SY && SY.llm && SY.llm.config)) { local(); return; }
      const go = (cfg) => {
        if (destroyed) return;
        const required = !!(cfg && cfg.required);
        const offline = !!(SY.mode && SY.mode.isOffline && SY.mode.isOffline());
        if (!cfg || !cfg.enabled) {
          if (required) {
            var failCode = offline ? 'offline' : (cfg && cfg.reason === 'static' ? 'static' : (cfg && cfg.reason === 'unreachable' ? 'network' : 'llm_not_configured'));
            finishModelFailure(rowEl, failCode, opts); return;
          }
          local(); return;
        }
        if (offline) {
          if (required) { finishModelFailure(rowEl, 'offline', opts); return; }
          local(); return;
        }
        const history = conv.messages.filter(m => m.role === 'user' || m.role === 'assistant');
        const userTurns = history.filter(m => m.role === 'user').length;
        const picked = currentModelEntry(cfg);
        SY.llm.reply({
          agent: agent, mode: conv.mode, userTurns: userTurns,
          memories: S.memories(agent.id), history: history, userText: text,
          narr: !!(opts && opts.narr),
          model: selectedModelId || (picked && picked.id) || undefined,
          modelLabel: picked && picked.id !== ((cfg && cfg.defaultModel) || 'xingyan-v1.2-pro') ? (picked.name || picked.label || picked.id) : '',
          mood: (window.SY && SY.mood) ? SY.mood.promptFor(agent.id) : '',
          temperature: (window.SY && SY.mood) ? SY.mood.temperature(agent.id) : undefined,
          images: (opts && opts.image) ? [opts.image] : undefined
        }).then(res => {
          if (destroyed) return;
          if (res && res.ok && res.text) finishReply(rowEl, res.text, { engine: 'llm', model: res.model }, beforeBond, opts);
          else finishModelFailure(rowEl, res && res.error, opts);
        }, () => { if (!destroyed) finishModelFailure(rowEl, 'network', opts); });
      };
      try {
        SY.llm.config().then(go, () => {
          if (destroyed) return;
          const peek = SY.llm.peek && SY.llm.peek();
          if (peek && peek.required) finishModelFailure(rowEl, 'network', opts);
          else local();
        });
      } catch (e) { local(); }
    }

    function streamReply(rowEl, text, done) {
      const bubble = U.query('.chat-bubble', rowEl);
      const meta = U.query('.chat-meta', rowEl);
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const finish = () => {
        bubble.innerHTML = U.richText(text, { parens: true });
        let mEl = meta || U.query('.chat-meta', rowEl);
        if (!mEl) {
          mEl = document.createElement('div');
          mEl.className = 'chat-meta';
          const col = U.query('.chat-col', rowEl);
          if (col) col.appendChild(mEl);
        }
        const mm = conv.messages.find(x => x.id === rowEl.dataset.id);
        mEl.innerHTML = assistantMetaHtml(rowEl.dataset.id, mm && mm.ts, !!(mm && mm.bookmarked));
        done();
      };
      if (reduce || text.length < 4) { finish(); return; }
      const chars = Array.from(text);
      const step = chars.length > 600 ? 8 : chars.length > 240 ? 5 : chars.length > 120 ? 3 : chars.length > 60 ? 2 : 1;
      let i = 0;
      const tick = () => {
        i = Math.min(chars.length, i + step);
        bubble.innerHTML = U.richText(chars.slice(0, i).join(''), { parens: true }) + '<span class="chat-caret"></span>';
        toBottom(false);
        if (i >= chars.length) { clearI(iv); finish(); }
      };
      const iv = setI(tick, chars.length > 240 ? 14 : 24);
      tick();
    }

    /* ---- 主动消息（智能体主动发消息） ---- */
    function clearProactive() { if (proactiveTimer) { clearTimeout(proactiveTimer); proactiveTimer = null; } }
    function ensureMusic() {
      if (!musicOn || !SY.chatMusic) return;
      try { SY.chatMusic.start(); } catch (e) {}
    }
    function proactiveText(reason) {
      const prof = voiceProfile(agent);
      const act = pickFrom(prof.acts, []);
      const hooks = agent.storyHooks || [];
      const prevUser = conv.messages.filter(m => m.role === 'user').slice(-1)[0];
      const prevQuote = prevUser ? clip(stripDecor(prevUser.text), 16).replace(/…$/, '') : '';
      const hasPrev = !!(prevQuote && prevQuote.length >= 4);
      if (reason === 'reopen') {
        if (conv.mode === 'story' && hooks.length) {
          const hook = hooks[Math.floor(Math.random() * hooks.length)];
          return `*${act}* 你回来了。上次的故事还停在半路呢——「${hook}」？要不要接着往下走？`;
        }
        const reopen = (hasPrev ? ['你回来了。上次你说到「' + prevQuote + '」，后来怎么样了？'] : [])
          .concat(['你回来了。我刚还在想，你上次说到一半的话，后来怎么样了？', '等你好一会儿了——进来坐，今天想从哪里聊起？', '刚刚还在想你。你不在的时候，这里安静得有点不习惯。']);
        return `*${act}* ${pickFrom(reopen, [])}`;
      }
      if (conv.mode === 'story' && hooks.length && Math.random() < 0.5) {
        return `*${act}* 故事还停在半路呢。要不要继续——「${hooks[Math.floor(Math.random() * hooks.length)]}」？`;
      }
      if (hasPrev && Math.random() < 0.5) {
        return `*${act}* 忽然想起你上次说的「${prevQuote}」……后来呢？`;
      }
      const idle = ['在忙吗？……没什么事，就是忽然想起你，想问问你今天过得怎么样。', '刚刚安静了一会儿，忽然觉得少点什么——原来是少你的一句话。', '如果现在不忙的话，陪我说说话吧？故事也好、琐事也好，我都想听。', '嘿，我在。今天有没有什么想记下来的小事？'];
      return `*${act}* ${pickFrom(idle, [])}`;
    }
    function scheduleProactiveIdle() {
      clearProactive();
      if (destroyed || S.settings().proactiveMsg === false) return;
      proactiveTimer = setT(() => {
        proactiveTimer = null;
        if (!busy && !destroyed && !document.hidden) sendProactive('idle');
      }, 45000);
    }
    function finishProactive(rowEl, text, engineInfo) {
      if (destroyed || !document.body.contains(rowEl)) return;
      const msg = { id: rowEl.dataset.id, role: 'assistant', text: text, ts: Date.now(), proactive: true };
      if (engineInfo && engineInfo.engine === 'llm') { msg.engine = 'llm'; if (engineInfo.model) msg.model = engineInfo.model; }
      streamReply(rowEl, text, () => {
        rowEl.classList.remove('is-typing');
        conv.messages.push(msg);
        saveConv();
        setBusy(false);
        paintBond();
        paintBranches();
        toBottom(false);
        if (ttsOn) speakMessage(msg.text, msg.id);
        scheduleProactiveIdle();
      });
    }
    function sendProactive(reason) {
      if (destroyed || busy) return false;
      if (S.settings().proactiveMsg === false) {
        if (reason === 'manual') SY.ui.toast('已关闭「智能体主动发消息」，可在 设置 → 智能体主动发消息 中开启', '', 2600);
        return false;
      }
      clearProactive();
      const why = reason || 'idle';
      ensureMusic();
      setBusy(true);
      const rowEl = appendHtml(`<div class="chat-row assistant is-typing" data-id="${U.esc(U.uid('m'))}">
        <img class="chat-av avatar" src="${SY.avatar.uri(agent)}" width="34" height="34" alt="${U.esc(agent.name)}">
        <div class="chat-col"><div class="chat-bubble"><span class="chat-typing"><i></i><i></i><i></i></span></div></div>
      </div>`);
      toBottom(false);
      const finishLocal = () => {
        if (destroyed) return;
        const text = proactiveText(why);
        if (!text) {
          rowEl.remove();
          setBusy(false);
          scheduleProactiveIdle();
          return;
        }
        finishProactive(rowEl, text, { engine: 'local' });
      };
      const failQuiet = () => {
        if (destroyed) return;
        rowEl.remove();
        setBusy(false);
        scheduleProactiveIdle();
      };
      if (!(window.SY && SY.llm && SY.llm.config)) { setT(finishLocal, 700); return true; }
      const go = (cfg) => {
        if (destroyed) return;
        const offline = !!(SY.mode && SY.mode.isOffline && SY.mode.isOffline());
        if (!cfg || !cfg.enabled || offline) {
          if (cfg && cfg.required) failQuiet(); else setT(finishLocal, 700);
          return;
        }
        const history = conv.messages.filter(m => m.role === 'user' || m.role === 'assistant');
        const userTurns = history.filter(m => m.role === 'user').length;
        const picked = currentModelEntry(cfg);
        SY.llm.reply({
          agent: agent, mode: conv.mode, userTurns: userTurns, memories: S.memories(agent.id),
          history: history, proactive: true,
          model: selectedModelId || (picked && picked.id) || undefined,
          modelLabel: picked && picked.id !== ((cfg && cfg.defaultModel) || 'xingyan-v1.2-pro') ? (picked.name || picked.label || picked.id) : '',
          mood: (window.SY && SY.mood) ? SY.mood.promptFor(agent.id) : '',
          temperature: (window.SY && SY.mood) ? SY.mood.temperature(agent.id) : undefined,
          userText: '（此刻没有新的用户消息。请以角色身份，主动发一条简短、自然、有温度的消息，承接你们上一次对话；不要解释这条提示。）'
        }).then(res => {
          if (destroyed) return;
          if (res && res.ok && res.text) finishProactive(rowEl, res.text, { engine: 'llm', model: res.model });
          else if (cfg.required) failQuiet();
          else setT(finishLocal, 300);
        }, () => {
          if (destroyed) return;
          if (cfg.required) failQuiet(); else setT(finishLocal, 300);
        });
      };
      try {
        SY.llm.config().then(go, () => {
          if (destroyed) return;
          const peek = SY.llm.peek && SY.llm.peek();
          if (peek && peek.required) failQuiet(); else setT(finishLocal, 700);
        });
      } catch (e) { setT(finishLocal, 700); }
      return true;
    }

    function paintPendingImage() {
      if (!imgPreview) return;
      imgPreview.innerHTML = '';
      if (!pendingImage) { imgPreview.classList.add('hidden'); updateSend(); return; }
      const im = document.createElement('img'); im.src = pendingImage; im.alt = '待发送图片预览';
      const cap = document.createElement('span'); cap.textContent = '多模态图片 · 将随下一条消息发送';
      const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'chat-img-clear'; rm.setAttribute('aria-label', '移除待发送图片'); rm.textContent = '✕';
      rm.addEventListener('click', () => { pendingImage = null; if (imgInput) imgInput.value = ''; paintPendingImage(); });
      imgPreview.appendChild(im); imgPreview.appendChild(cap); imgPreview.appendChild(rm);
      imgPreview.classList.remove('hidden'); updateSend();
    }
    if (imgBtn && imgInput) {
      imgBtn.addEventListener('click', () => imgInput.click());
      imgInput.addEventListener('change', () => {
        const f = imgInput.files && imgInput.files[0];
        if (!f) return;
        if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type || '')) { SY.ui.toast('仅支持 PNG / JPEG / WebP / GIF 图片', 'warn', 2400); imgInput.value = ''; return; }
        if (f.size > 1.8 * 1024 * 1024) { SY.ui.toast('图片过大：单张上限 1.8MB', 'warn', 2400); imgInput.value = ''; return; }
        const rd = new FileReader();
        rd.onload = () => {
          const data = String(rd.result || '');
          if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(data)) { SY.ui.toast('图片读取失败', 'warn'); return; }
          pendingImage = data; paintPendingImage();
          SY.ui.toast('已添加图片：将随下一条消息发送（需服务端配置多模态适配）', 'success', 2600);
        };
        rd.onerror = () => SY.ui.toast('图片读取失败', 'warn');
        rd.readAsDataURL(f);
      });
    }

    function send(text, opts) {
      opts = opts || {};
      text = String(text == null ? '' : text).trim();
      if ((!text && !pendingImage) || busy || destroyed) return;
      if (!text && pendingImage) text = '请看看这张图片。';
      hideSlashMenu();
      // “/” 旁白指令：/旁白 内容（兼容 / 旁白、／旁白：内容）→ 作为旁白发送
      let narr = false;
      const nc = parseNarrCommand(text);
      if (nc) {
        narr = true;
        text = nc.content;
        if (!text) { SY.ui.toast('在「/ 旁白」后写下旁白内容再发送，例如：/旁白 夜深了，窗外下起小雨', '', 2800); return; }
      }
      // 上下文限制彻底解除：不再截断为 800 字；上限为「兆亿字」（1 万亿字），超出则按字数提示并阻止发送
      const hardLimit = textLimit();
      if (text.length > hardLimit) {
        SY.ui.toast('已超出字数上限：上限兆亿字（1 万亿字），当前超出 ' + (text.length - hardLimit) + ' 字，请删减后再发送', '', 3200);
        paintCount();
        return;
      }
      stopSpeaking();
      clearProactive();
      ensureMusic();

      const beforeBond = levelFromMsgs();
      if (!narr && window.SY && SY.mood && SY.mood.applyUserMessage) {
        SY.mood.applyUserMessage(agent.id, text);
        paintMood();
      }

      const imageToSend = narr ? null : pendingImage;
      if (!conv.title && !narr) conv.title = text.replace(/\s+/g, ' ').trim().slice(0, 26);
      const userMsg = { id: U.uid('m'), role: 'user', text, ts: Date.now() };
      if (opts.branch) userMsg.branch = true;
      if (narr) userMsg.narr = true;
      if (imageToSend) userMsg.image = imageToSend;
      conv.messages.push(userMsg);
      appendMsg(userMsg);
      pendingImage = null; if (imgInput) imgInput.value = ''; paintPendingImage();
      inputEl.value = '';
      autoResize();
      paintCount();
      setBusy(true);
      toBottom(true);

      // 时刻：对话中允许触发时刻（设置开关控制；旁白不触发）
      if (!narr && SY.moments && SY.moments.tryTrigger) {
        const userTurns = conv.messages.filter(m => m.role === 'user').length;
        const mo = SY.moments.tryTrigger(agent, text, userTurns);
        if (mo) {
          const moMsg = { id: mo.id, role: 'moment', icon: mo.icon, title: mo.title, desc: mo.desc, text: mo.title + ' · ' + mo.desc, ts: Date.now() };
          conv.messages.push(moMsg);
          appendMsg(moMsg);
          toBottom(true);
        }
      }

      // 记忆提取（旁白不作为用户自述，不提取记忆）
      let remembered = [];
      if (!narr && S.settings().autoMemory !== false) {
        extractMemories(text).forEach(m => {
          const added = S.addMemory(agent.id, m.text, '对话');
          if (added) remembered.push(m);
        });
      }
      if (remembered.length) {
        paintMemBadge();
        SY.ui.toast('✎ 记住了：' + remembered.map(m => memToYou(m.text)).join('；'), '', 2200);
      }
      saveConv();
      paintBond();
      paintBranches();

      // 思考中
      const rowEl = appendHtml(`<div class="chat-row assistant is-typing" data-id="${U.esc(U.uid('m'))}">
        <img class="chat-av avatar" src="${SY.avatar.uri(agent)}" width="34" height="34" alt="${U.esc(agent.name)}">
        <div class="chat-col">
          <div class="chat-bubble"><span class="chat-typing"><i></i><i></i><i></i></span></div>
        </div>
      </div>`);
      toBottom(true);

      const thinkMs = 420 + Math.min(900, text.length * 16) + Math.random() * 320;
      setT(() => {
        if (destroyed) return;
        requestReply(rowEl, text, remembered, beforeBond, Object.assign({}, opts, { narr: narr, image: imageToSend }));
      }, thinkMs);
    }

    /* ---- 模式切换 ---- */
    function setMode(mode) {
      if (mode !== 'story' && mode !== 'free') return;
      if (conv.mode === mode) return;
      conv.mode = mode;
      batch = 0;
      saveConv();
      U.queryAll('#chat-mode button', modeEl).forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
      inputEl.placeholder = mode === 'story' ? '写下你的行动或回应…' : '说点什么吧…';
      const note = { id: U.uid('n'), role: 'note', cls: 'plain', text: mode === 'story' ? '已切换到剧情模式 · 跟随分支推进你们的故事' : '已切换到自由交流 · 想到什么就说什么', ts: Date.now() };
      conv.messages.push(note);
      saveConv();
      appendMsg(note);
      toBottom(true);
      paintBranches();
      SY.ui.toast(mode === 'story' ? '剧情模式' : '自由交流模式');
    }

    /* ---- 记忆抽屉 ---- */
    function closeDrawer() {
      if (!drawerEls) return;
      drawerEls.mask.remove(); drawerEls.drawer.remove(); drawerEls = null;
    }
    function paintDrawerList() {
      if (!drawerEls) return;
      const list = S.memories(agent.id);
      const body = U.query('.chat-drawer-body', drawerEls.drawer);
      const clearBtn = U.query('#chat-mem-clear', drawerEls.drawer);
      if (!list.length) {
        body.innerHTML = `<div class="chat-drawer-empty"><span class="e">✧</span>还没有记忆。<br>在对话里告诉 TA「我叫……」「我喜欢……」，<br>或者在下方面手动记下一条。</div>`;
        if (clearBtn) clearBtn.disabled = true;
      } else {
        body.innerHTML = `<div class="chat-mem-list">` + list.map(m => `
          <div class="chat-mem-item">
            <span class="dot"></span>
            <span class="grow">${U.esc(m.text)}<span class="meta">${U.esc(m.source || '对话')} · ${U.timeAgo(m.ts)}</span></span>
            <button class="x" type="button" data-mem-del="${U.esc(m.id)}" aria-label="删除这条记忆">✕</button>
          </div>`).join('') + `</div>`;
        if (clearBtn) clearBtn.disabled = false;
      }
    }
    function openDrawer() {
      closeDrawer();
      const mask = document.createElement('div');
      mask.className = 'chat-drawer-mask';
      const drawer = document.createElement('aside');
      drawer.className = 'chat-drawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-label', '记忆库');
      drawer.innerHTML = `
        <div class="chat-drawer-head">
          <img class="avatar" src="${SY.avatar.uri(agent)}" width="36" height="36" alt="${U.esc(agent.name)}">
          <div class="grow">
            <div class="chat-drawer-title">记忆 · ${U.esc(agent.name)}</div>
            <div class="chat-drawer-sub">TA 会把这些小事记在心里，在之后的对话里回应你</div>
          </div>
          <button class="chat-drawer-close" id="chat-drawer-close" type="button" aria-label="关闭记忆库">✕</button>
        </div>
        <div class="chat-drawer-body"></div>
        <div class="chat-drawer-foot">
          <div class="chat-mem-add">
            <input class="input" id="chat-mem-input" placeholder="手动告诉 TA 一件关于你的事…" aria-label="手动添加记忆">
            <button class="btn btn-primary btn-sm" id="chat-mem-add" type="button">记下</button>
          </div>
          <div class="row">
            <span class="faint" style="font-size:11px">仅保存在本机浏览器 · 可随时删除</span>
            <button class="btn btn-ghost btn-sm" id="chat-mem-clear" type="button">清空记忆</button>
          </div>
        </div>`;
      document.body.appendChild(mask);
      document.body.appendChild(drawer);
      drawerEls = { mask, drawer };
      paintDrawerList();

      mask.addEventListener('click', closeDrawer);
      U.query('#chat-drawer-close', drawer).addEventListener('click', closeDrawer);
      U.query('#chat-mem-add', drawer).addEventListener('click', addManualMem);
      U.query('#chat-mem-input', drawer).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addManualMem(); } });
      U.query('#chat-mem-clear', drawer).addEventListener('click', async () => {
        const ok = await SY.ui.confirm({ title: '清空记忆？', message: `「${agent.name}」会忘记你告诉过 TA 的所有事。`, okText: '清空', danger: true });
        if (!ok) return;
        S.clearMemories(agent.id);
        paintMemBadge(); paintDrawerList(); paintBond();
        SY.ui.toast('记忆已清空', 'success');
      });
      U.query('.chat-drawer-body', drawer).addEventListener('click', e => {
        const b = e.target.closest('[data-mem-del]');
        if (!b) return;
        S.removeMemory(agent.id, b.dataset.memDel);
        paintMemBadge(); paintDrawerList(); paintBond();
      });
    }
    function addManualMem() {
      if (!drawerEls) return;
      const inp = U.query('#chat-mem-input', drawerEls.drawer);
      const v = (inp.value || '').trim();
      if (!v) { SY.ui.toast('写点什么再记下吧'); return; }
      const added = S.addMemory(agent.id, '用户希望记住：' + v, '手动');
      inp.value = '';
      if (added) SY.ui.toast('已记下', 'success'); else SY.ui.toast('这条已经记过了');
      paintMemBadge(); paintDrawerList(); paintBond();
    }

    /* ---- 更多菜单 ---- */
    /* ---- 消息操作（智能体：删除 / 修改 / 重说 / 回溯；用户：撤回） ---- */
    function mutatePaint() {
      stopSpeaking();
      saveConv();
      paintMessages(); paintBond(); paintMemBadge(); paintBranches();
      toBottom(true);
    }
    function freshGreetingText() {
      const prof = voiceProfile(agent);
      const act = pickFrom(prof.acts, recentReplies());
      const pool = ['又见面了，我是' + agent.name + '。今天想从哪里聊起？', '刚才那句不算数——重新认识一下，我是' + agent.name + '。', '……嗯，我在这儿。' + agent.name + '，很高兴见到你。'];
      const cp = prof.catchphrase && Math.random() < 0.5 ? '「' + prof.catchphrase + '」' : '';
      return '*' + act + '* ' + pickFrom(pool, recentReplies()) + (cp ? ' ' + cp : '');
    }
    function regenAssistant(idx) {
      const old = conv.messages[idx];
      if (!old || old.role !== 'assistant') return;
      let prevUserIdx = -1;
      for (let i = idx - 1; i >= 0; i--) { if (conv.messages[i] && conv.messages[i].role === 'user') { prevUserIdx = i; break; } }
      if (prevUserIdx < 0) {
        old.text = freshGreetingText();
        delete old.edited;
        mutatePaint();
        SY.ui.toast('已重新说了一句开场白', 'success');
        return;
      }
      const after = conv.messages.length - idx - 1;
      const userMsg = conv.messages[prevUserIdx];
      const oldText = old.text;
      const doRegen = () => {
        stopSpeaking();
        conv.messages = conv.messages.slice(0, idx);
        saveConv();
        paintMessages(); paintBond(); paintMemBadge(); paintBranches(); toBottom(true);
        const rowEl = appendHtml(`<div class="chat-row assistant is-typing" data-id="${U.esc(U.uid('m'))}">
        <img class="chat-av avatar" src="${SY.avatar.uri(agent)}" width="34" height="34" alt="${U.esc(agent.name)}">
        <div class="chat-col"><div class="chat-bubble"><span class="chat-typing"><i></i><i></i><i></i></span></div></div>
      </div>`);
        toBottom(true);
        const beforeBond = levelFromMsgs();
        setBusy(true);
        requestReply(rowEl, userMsg.text, [], beforeBond, { keepFocus: true, avoid: [oldText], narr: !!userMsg.narr });
      };
      if (busy) { SY.ui.toast('正在回复中，请稍候再操作…', '', 2000); return; }
      if (after > 0) {
        SY.ui.confirm({ title: '重说这条回复？', message: '将移除这条回复及其后的 ' + after + ' 条消息，并基于你上一条消息「' + U.esc(clip(userMsg.text, 18)) + '」重新生成。', okText: '确认重说', danger: true }).then(ok => { if (ok && !destroyed && !busy) doRegen(); });
      } else {
        doRegen();
      }
    }

    function openMore() {
      SY.ui.modal({
        title: '对话选项',
        body: `<div class="chat-menu">
          <a class="btn btn-ghost btn-block" href="#/agent/${encodeURIComponent(agent.id)}">查看角色档案</a>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-mem">记忆库（${S.memories(agent.id).length}）</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-export">导出本次对话（Markdown / TXT / JSON）</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-prompt">插入提示词库</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-stats">本对话统计</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-proactive">让 TA 主动发消息</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-settings">打开设置中心</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-withdraw-all">撤回我的全部发言</button>
          <button class="btn btn-ghost btn-block" type="button" id="chat-menu-clear">清空当前对话</button>
          <a class="btn btn-ghost btn-block" href="#/home">返回首页</a>
        </div>`,
        actions: [{ label: '关闭', kind: 'ghost' }]
      });
      const mm = document.getElementById('chat-menu-mem');
      const mEx = document.getElementById('chat-menu-export');
      const mPr = document.getElementById('chat-menu-prompt');
      const mSt = document.getElementById('chat-menu-stats');
      const mc = document.getElementById('chat-menu-clear');
      const mpb = document.getElementById('chat-menu-proactive');
      const msb = document.getElementById('chat-menu-settings');
      const mwa = document.getElementById('chat-menu-withdraw-all');
      if (mm) mm.addEventListener('click', () => { SY.ui.closeModal(); openDrawer(); });
      if (mEx) mEx.addEventListener('click', () => {
        if (!window.SY || !SY.tools || !SY.tools.openExportDialog) { SY.ui.toast('实用中心未加载', 'warn'); return; }
        SY.ui.closeModal(); SY.tools.openExportDialog(agent, conv);
      });
      if (mPr) mPr.addEventListener('click', () => {
        if (!window.SY || !SY.tools || !SY.tools.openPromptPicker) { SY.ui.toast('实用中心未加载', 'warn'); return; }
        SY.ui.closeModal(); SY.tools.openPromptPicker(inputEl);
      });
      if (mSt) mSt.addEventListener('click', () => {
        if (!window.SY || !SY.tools || !SY.tools.openConvStats) { SY.ui.toast('实用中心未加载', 'warn'); return; }
        SY.ui.closeModal(); SY.tools.openConvStats(agent, conv);
      });
      if (mpb) mpb.addEventListener('click', () => { SY.ui.closeModal(); setT(() => sendProactive('manual'), 260); });
      if (msb) msb.addEventListener('click', () => { SY.ui.closeModal(); location.hash = '#/settings'; });
      if (mwa) mwa.addEventListener('click', async () => {
        SY.ui.closeModal();
        const firstUserIdx = conv.messages.findIndex(m => m.role === 'user');
        if (firstUserIdx < 0) { SY.ui.toast('你还没有发过消息，无需撤回', '', 2000); return; }
        const ok = await SY.ui.confirm({ title: '撤回你的全部发言？', message: '将移除你在本次对话中发出的所有消息及其后的回复，只保留开场白。记忆不受影响。', okText: '全部撤回', danger: true });
        if (!ok || destroyed) return;
        const removed = conv.messages.length - firstUserIdx;
        conv.messages = conv.messages.slice(0, firstUserIdx);
        mutatePaint();
        SY.ui.toast('已撤回你的全部发言（' + removed + ' 条消息）', 'success');
      });
      if (mc) mc.addEventListener('click', async () => {
        SY.ui.closeModal();
        const ok = await SY.ui.confirm({ title: '清空当前对话？', message: `与「${agent.name}」的聊天记录会被清空，并回到开场白。记忆不受影响。`, okText: '清空对话', danger: true });
        if (!ok) return;
        stopSpeaking();
        conv.messages = [{
          id: U.uid('m'), role: 'assistant', ts: Date.now(),
          text: agent.greeting || `*${agent.name}抬头看向你。*\n你好，我是${agent.name}。想聊点什么？`
        }];
        batch = 0;
        saveConv();
        paintMessages(); paintBond(); paintBranches();
        SY.ui.toast('对话已清空', 'success');
      });
    }

    /* ---- 语音输入 ---- */
    function stopRecog() {
      listening = false;
      U.query('#chat-mic', root).classList.remove('recording');
      inputRow.classList.remove('recording');
      recog = null;
    }
    function toggleMic() {
      if (listening && recog) { try { recog.stop(); } catch (e) {} stopRecog(); return; }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        SY.ui.toast('当前浏览器不支持语音输入，试试 Chrome / Edge，或直接打字吧', '', 2800);
        return;
      }
      try {
        const r = new SR();
        r.lang = 'zh-CN';
        r.interimResults = true;
        r.continuous = false;
        r.maxAlternatives = 1;
        const base = inputEl.value ? inputEl.value + ' ' : '';
        r.onstart = () => {
          listening = true; recog = r;
          U.query('#chat-mic', root).classList.add('recording');
          inputRow.classList.add('recording');
          SY.ui.toast('正在聆听…再点一次麦克风可结束', '', 1800);
        };
        r.onresult = (e) => {
          let s = '';
          for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
          inputEl.value = base + s;
          autoResize(); updateSend();
        };
        r.onerror = (e) => {
          const map = { 'not-allowed': '麦克风权限被拒绝', 'service-not-allowed': '浏览器未授权语音服务', 'no-speech': '没有听到声音', 'network': '语音服务需要联网' };
          SY.ui.toast('语音输入中断：' + (map[e.error] || e.error || '未知原因'), 'error', 2600);
          stopRecog();
        };
        r.onend = () => { stopRecog(); try { inputEl.focus({ preventScroll: true }); } catch (e) {} };
        recog = r;
        r.start();
      } catch (e) {
        stopRecog();
        SY.ui.toast('无法启动语音输入', 'error');
      }
    }

    /* ---- 事件绑定 ---- */
    U.query('#chat-back', root).addEventListener('click', () => {
      if (history.length > 1) history.back(); else location.hash = '#/home';
    });
    U.query('#chat-more-btn', root).addEventListener('click', openMore);
    memBtn.addEventListener('click', openDrawer);
    ttsBtn.addEventListener('click', () => {
      ttsOn = !ttsOn;
      S.saveSettings({ tts: ttsOn });
      paintTtsBtn();
      if (!ttsOn) stopSpeaking();
      SY.ui.toast(ttsOn ? '已开启语音朗读' : '已关闭语音朗读');
    });
    modeEl.addEventListener('click', e => {
      const b = e.target.closest('[data-mode]');
      if (b) setMode(b.dataset.mode);
    });
    if (modelSelectEl) modelSelectEl.addEventListener('change', () => {
      const id = modelSelectEl.value;
      if (!id) return;
      if (id === selectedModelId) {
        const sameCfg = window.SY && SY.llm && SY.llm.peek ? SY.llm.peek() : null;
        const sameOff = !!(window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline());
        if (!(sameCfg && sameCfg.enabled && !sameOff)) {
          SY.ui.modal({
            title: '模型切换 · 需要连接在线服务',
            body: '<p class="tp-modal-p">当前对话模型为 <b>' + U.esc(modelSelectEl.options[modelSelectEl.selectedIndex] && modelSelectEl.options[modelSelectEl.selectedIndex].textContent || id) + '</b>。当前尚未连接在线服务，真实模型调用需要在「实用中心 → 在线服务」填写已部署的 server.py 地址并测试连接。</p>',
            actions: [{ label: '去实用中心连接在线服务', kind: 'primary', onClick() { location.hash = '#/tools'; } }, { label: '知道了', kind: 'ghost' }]
          });
        } else {
          SY.ui.toast('当前已是该模型', '', 1500);
        }
        return;
      }
      selectedModelId = id;
      conv.model = id;
      saveConv();
      const cfg = window.SY && SY.llm && SY.llm.peek ? SY.llm.peek() : null;
      const off = !!(window.SY && SY.mode && SY.mode.isOffline && SY.mode.isOffline());
      const onlineReq = !!(window.SY && SY.llm && SY.llm.onlineRequired && SY.llm.onlineRequired());
      const connected = !!(cfg && cfg.enabled && !off);
      paintEngineHint(cfg);
      const picked = currentModelEntry(cfg);
      const name = picked ? (picked.name || picked.label || picked.id) : id;
      if (connected) {
        SY.ui.toast('已切换聊天模型：' + name, 'success');
      } else {
        const why = off ? '当前处于离线模式' : (onlineReq ? '当前为在线正式版但尚未连接在线服务' : '当前尚未配置真实大模型');
        SY.ui.toast('已选择模型：' + name + '（' + why + '，连接后生效）', 'warn', 3200);
        SY.ui.modal({
          title: '模型切换 · 需要连接在线服务',
          body: '<p class="tp-modal-p">已为本对话选择 <b>' + U.esc(name) + '</b>。' + why + '，模型切换将在连接在线服务端后生效。</p><p class="tp-modal-p">请前往「实用中心 → 在线服务」填写已部署的 server.py 地址并测试连接，或在浏览器中打开运行 server.py 的地址。</p>',
          actions: [{ label: '去实用中心连接在线服务', kind: 'primary', onClick() { location.hash = '#/tools'; } }, { label: '知道了', kind: 'ghost' }]
        });
      }
    });
    U.query('#chat-mic', root).addEventListener('click', toggleMic);
    if (musicBtn) musicBtn.addEventListener('click', () => {
      musicOn = !musicOn;
      S.saveSettings({ chatMusic: musicOn });
      if (musicOn) { ensureMusic(); SY.ui.toast('聊天音乐已开启', '', 1800); }
      else { if (SY.chatMusic) SY.chatMusic.stop(); SY.ui.toast('聊天音乐已关闭', '', 1800); }
      paintMusicBtn();
    });

    inputEl.addEventListener('input', () => { autoResize(); paintCount(); updateSend(); updateSlashMenu(); });
    inputEl.addEventListener('focus', () => updateSlashMenu());
    inputEl.addEventListener('click', () => updateSlashMenu());
    inputEl.addEventListener('keydown', e => {
      const menuOpen = !!(slashMenu && !slashMenu.classList.contains('hidden'));
      if (menuOpen) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          slashItems.forEach(b => b.setAttribute('aria-selected', b.getAttribute('aria-selected') === 'true' ? 'false' : 'true'));
          return;
        }
        if ((e.key === 'Enter' || e.key === 'Tab') && !e.isComposing) { e.preventDefault(); applySlashCommand('旁白'); return; }
        if (e.key === 'Escape') { e.preventDefault(); hideSlashMenu(); return; }
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy && inputEl.value.trim()) { hideSlashMenu(); send(inputEl.value); } }
    });
    sendEl.addEventListener('click', () => { if (!busy && (inputEl.value.trim() || pendingImage)) { hideSlashMenu(); send(inputEl.value); } });

    branchesEl.addEventListener('click', e => {
      if (e.target.closest('#chat-branch-refresh')) { batch++; paintBranches(); return; }
      const b = e.target.closest('[data-branch]');
      if (b && !b.disabled && !busy) send(b.dataset.branch, { branch: true });
    });

    msgsEl.addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      const id = b.dataset.id;
      if (act === 'read') {
        if (speakingId === id) { stopSpeaking(); return; }
        const msg = conv.messages.find(m => m.id === id);
        if (!msg) return;
        if (!SY.voice.supported()) { SY.ui.toast('当前浏览器不支持语音朗读', '', 2200); return; }
        stopSpeaking();
        speakingId = id;
        markSpeaking(id, true);
        SY.voice.speak(msg.text, agent.voice || {}, {
          onend() { if (speakingId === id) { speakingId = null; markSpeaking(null, false); } },
          onerror() { if (speakingId === id) { speakingId = null; markSpeaking(null, false); } }
        });
        return;
      }
      const idx = conv.messages.findIndex(m => m.id === id);
      if (idx < 0) return;
      const msg = conv.messages[idx];
      if (act === 'withdraw' && msg.role === 'user') {
        if (busy) { SY.ui.toast('正在回复中，请稍候再操作…', '', 2000); return; }
        const after = conv.messages.length - idx - 1;
        SY.ui.confirm({ title: '撤回这条消息？', message: '将撤回你发送的这条消息' + (after > 0 ? '，以及它之后的 ' + after + ' 条对话' : '') + '。撤回后不可恢复。', okText: '确认撤回', danger: true }).then(ok => {
          if (!ok || destroyed) return;
          const removed = conv.messages.length - idx;
          conv.messages = conv.messages.slice(0, idx);
          mutatePaint();
          SY.ui.toast('已撤回 ' + removed + ' 条消息 · 你的发言已全数撤回', 'success', 2400);
        });
        return;
      }
      if (act === 'bookmark') {
        msg.bookmarked = !msg.bookmarked;
        saveConv();
        paintMessages(); toBottom(false);
        SY.ui.toast(msg.bookmarked ? '已收藏这条消息（可在「实用中心」查看全部书签）' : '已取消收藏', msg.bookmarked ? 'success' : '', 1800);
        return;
      }
      if (msg.role !== 'assistant') return;
      if (act === 'edit') {
        if (busy) { SY.ui.toast('正在回复中，请稍候再操作…', '', 2000); return; }
        SY.ui.modal({
          title: '修改 TA 的这句话',
          body: `<div class="field"><label for="chat-edit-text">回复内容（支持 *动作*、（括号）旁白与 **强调**；上限兆亿字）</label><textarea class="textarea" id="chat-edit-text" rows="8" style="min-height:170px">${U.esc(msg.text)}</textarea></div><div class="st-err" id="chat-edit-err" role="alert"></div>`,
          actions: [
            { label: '取消', kind: 'ghost' },
            { label: '保存修改', kind: 'primary', onClick() {
              const ta = U.query('#chat-edit-text');
              const v = ta ? ta.value : '';
              const err = U.query('#chat-edit-err');
              if (!v.trim()) { if (err) err.textContent = '内容不能为空'; return false; }
              if (v.length > textLimit()) { if (err) err.textContent = '已超出兆亿字上限（1 万亿字）'; return false; }
              msg.text = v;
              msg.edited = true;
              if (speakingId === msg.id) stopSpeaking();
              saveConv();
              paintMessages(); paintBranches(); toBottom(false);
              SY.ui.toast('已修改这条回复', 'success');
            } }
          ]
        });
        return;
      }
      if (act === 'regen') { regenAssistant(idx); return; }
      if (act === 'rewind') {
        if (busy) { SY.ui.toast('正在回复中，请稍候再操作…', '', 2000); return; }
        const after = conv.messages.length - idx - 1;
        if (after <= 0) { SY.ui.toast('这条消息已经是最后一条，无需回溯', '', 2000); return; }
        SY.ui.confirm({ title: '回溯到这条消息？', message: '将移除这条消息之后的 ' + after + ' 条对话，保留这条回复。', okText: '确认回溯', danger: true }).then(ok => {
          if (!ok || destroyed) return;
          conv.messages = conv.messages.slice(0, idx + 1);
          mutatePaint();
          SY.ui.toast('已回溯到这条消息，移除 ' + after + ' 条后续对话', 'success');
        });
        return;
      }
      if (act === 'del') {
        if (busy) { SY.ui.toast('正在回复中，请稍候再操作…', '', 2000); return; }
        SY.ui.confirm({ title: '删除这条回复？', message: '仅移除这一条回复，其余对话保留。', okText: '确认删除', danger: true }).then(ok => {
          if (!ok || destroyed) return;
          conv.messages.splice(idx, 1);
          mutatePaint();
          SY.ui.toast('已删除这条回复', 'success');
        });
        return;
      }
    });

    /* ---- 长按 / 右键消息：我的消息 → 撤回；智能体消息 → 回溯 / 重说 / 修改 / 删除 ---- */
    function openMsgSheet(row) {
      if (!row) return;
      const id = row.dataset.id;
      const idx = conv.messages.findIndex(m => m.id === id);
      if (idx < 0) return;
      const msg = conv.messages[idx];
      const clickAct = (a) => setTimeout(() => { const b = U.query(`button[data-act="${a}"][data-id="${id}"]`, msgsEl); if (b) b.click(); }, 30);
      if (msg.role === 'user') {
        const after = conv.messages.length - idx - 1;
        SY.ui.modal({
          title: '撤回对话',
          body: `<p>撤回你发送的这条消息${after > 0 ? '及其后的 ' + after + ' 条对话' : ''}？撤回后不可恢复。</p><p class="sc-info-note" style="margin-top:8px">长按智能体回复可进行【回溯】；每条消息下方也提供操作按钮。</p>`,
          actions: [
            { label: '取消', kind: 'ghost' },
            { label: '撤回', kind: 'danger', onClick() { clickAct('withdraw'); } }
          ]
        });
        return;
      }
      if (msg.role !== 'assistant') return;
      SY.ui.modal({
        title: '回溯对话',
        body: `<p>对这条回复：可「回溯」到此处（移除其后全部消息），也可以重说、修改或删除。</p>`,
        actions: [
          { label: '取消', kind: 'ghost' },
          { label: '回溯', kind: 'primary', onClick() { clickAct('rewind'); } },
          { label: '重说', kind: 'ghost', onClick() { clickAct('regen'); } },
          { label: '修改', kind: 'ghost', onClick() { clickAct('edit'); } },
          { label: '删除', kind: 'danger', onClick() { clickAct('del'); } }
        ]
      });
    }
    (function bindMsgLongPress() {
      let timer = null, startX = 0, startY = 0, fired = false;
      function clear() { if (timer) { clearTimeout(timer); timer = null; } }
      msgsEl.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const t = e.target.closest('.chat-row.user, .chat-row.assistant');
        if (!t || e.target.closest('button')) return;
        fired = false; startX = e.clientX || 0; startY = e.clientY || 0;
        clear();
        timer = setT(() => { timer = null; fired = true; openMsgSheet(t); }, 520);
      });
      msgsEl.addEventListener('pointermove', e => {
        if (!timer) return;
        if (Math.abs((e.clientX || 0) - startX) > 12 || Math.abs((e.clientY || 0) - startY) > 12) clear();
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => msgsEl.addEventListener(ev, () => clear()));
      msgsEl.addEventListener('contextmenu', e => {
        const t = e.target.closest('.chat-row.user, .chat-row.assistant');
        if (!t) return;
        e.preventDefault();
        if (fired) { fired = false; return; }
        clear();
        openMsgSheet(t);
      });
    })();

    function onKey(e) {
      if (e.key === 'Escape') {
        if (drawerEls) { closeDrawer(); return; }
        if (U.query('#modal-root').innerHTML) return;
      }
    }
    document.addEventListener('keydown', onKey);

    /* ---- 初始绘制 ---- */
    paintMessages();
    paintBond();
    paintMood();
    paintMemBadge();
    paintTtsBtn();
    paintMusicBtn();
    paintBranches();
    paintCount();
    updateSend();
    toBottom(true);
    refreshEngine();
    if (SY.cache && SY.cache.put) SY.cache.put('last_chat', { agentId: agent.id });

    // 聊天音乐：默认开启；浏览器要求用户手势后才能出声，因此首次点击/按键时启动
    function onFirstGesture() { ensureMusic(); }
    pageEl.addEventListener('pointerdown', onFirstGesture);
    pageEl.addEventListener('keydown', onFirstGesture);
    ensureMusic();
    const offModeEvt = SY.on('mode:change', refreshEngine);
    const offLlmEvt = SY.on('llm:change', refreshEngine);

    // 带入开场白（来自详情页剧情钩子）
    let pending = (ctx.query && ctx.query.prompt) ? String(ctx.query.prompt) : '';
    try {
      const sk = 'sy_pending_' + agent.id;
      if (!pending) pending = sessionStorage.getItem(sk) || '';
      sessionStorage.removeItem(sk);
    } catch (e) {}
    if (pending) {
      try { history.replaceState(null, '', '#/chat/' + encodeURIComponent(agent.id)); } catch (e) {}
      setT(() => send(pending, { keepFocus: false }), 420);
    } else if (S.settings().proactiveMsg !== false) {
      // 主动消息：久未联系的会话重新打开时，智能体会先开口；否则进入空闲计时
      const lastMsg = conv.messages.slice().reverse().find(m => m.role === 'assistant' || m.role === 'user');
      if (lastMsg && lastMsg.role === 'assistant' && Date.now() - (Number(lastMsg.ts) || Date.now()) > 2 * 3600 * 1000) {
        setT(() => sendProactive('reopen'), 1500);
      } else {
        scheduleProactiveIdle();
      }
    }

    /* ---- 清理 ---- */
    return function cleanup() {
      destroyed = true;
      clearProactive();
      try { offModeEvt(); offLlmEvt(); offMoodEvt(); } catch (e) {}
      timers.forEach(id => clearTimeout(id)); timers.clear();
      intervals.forEach(id => clearInterval(id)); intervals.clear();
      try { if (recog) recog.abort(); } catch (e) {}
      try { SY.voice.stop(); } catch (e) {}
      try { if (SY.chatMusic) SY.chatMusic.stop(); } catch (e) {}
      closeDrawer();
      document.removeEventListener('keydown', onKey);
      if (drawerEls) { try { drawerEls.mask.remove(); drawerEls.drawer.remove(); } catch (e) {} drawerEls = null; }
    };
  }

  SY.router.register('chat', render, {
    title: function (ctx) {
      const a = ctx.params[0] ? S.getAgent(decodeURIComponent(ctx.params[0])) : null;
      return a ? a.name + ' · 对话' : '对话';
    },
    immersive: function () { return S.settings().fullscreenChat !== false; },
    nav: 'home'
  });
})();
