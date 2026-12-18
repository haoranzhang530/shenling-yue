/* =========================================================
   Shenling Yue · 人味对话层（engine-human.js）
   为本地叙事引擎补充「像真人一样聊天」的能力：
     - 上下文回指：记得上一轮/前几轮说过什么，短句也能接得住
     - 情绪承接：先接住情绪再回应，负面情绪走后不立刻切话题
     - 拟人反应：笑、起哄、敷衍、附和、撒娇、吐槽、表情
     - 元对话：被问「你是真人吗 / 是不是 AI」时诚实且温柔地说明
     - 闲聊技能：讲笑话 / 讲故事 / 夸夸 / 安慰 / 陪聊 / 唱歌（念词）
     - 生活话题：工作、面试、加班、恋爱、兴趣爱好、今天发生的事
     - 观点征询：「你觉得呢 / 换作是你」——结合对方上一句话表态
     - 兜底自然化：引用 + 复述 + 轻声回应 + 一个真正想听回答的问题
   对外：window.SY.humanEngine = { analyze, meta, fun, short, topic, fallback, callbacks }
   仅依赖传入的 ctx（由 chat.js 的 buildReply 构造），不直接读写存储。
   ========================================================= */
(function () {
  'use strict';

  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    const arr = Array.from(s);
    return arr.length > n ? arr.slice(0, n).join('') + '…' : s;
  }
  function clean(s) {
    return String(s || '').replace(/\*[^*\n]+\*/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  }
  function isEmojiOnly(s) {
    const t = String(s || '').trim();
    return t.length > 0 && /^[\s☀-➿⬀-⯿️‍\uD83C-􏰀-\uDFFF]+$/.test(t);
  }
  function hasCJK(s) { return /[一-鿿]/.test(String(s || '')); }

  var RX = {
    laugh: /^(?:哈{2,}|h{3,}|嘿{2,}|嘻{2,}|呵呵|笑死(?:我了)?|233+|6{2,}|666|啊这|绝了|离谱|无语|好家伙|绷不住|破防了?|草+|艹|乐死|xs|hhh|emmm?|额+|呃+|我的天|天哪|哇+|哇塞|卧槽|我靠|牛啊|牛逼|厉害啊|真的假的|不会吧|是吗|真的吗)[!！。~～…\s]*$/i,
    ackYes: /^(?:嗯+|哦+|噢+|喔|好吧|行吧|可以|好的|好滴|是的|对|对啊|没错|确实|有道理|说得好|太对了|懂了|知道了|原来如此|ok|okay|收到|了解|明白|那当然|当然)[!！。~～…\s]*$/i,
    why: /^(?:为什么|为啥|怎么说|怎么讲|然后呢|后来呢|所以呢|接着呢)[?？!！。~～\s]*$/,
    questionBack: /(你觉得呢|你怎么看|你说呢|换作是你|换你|如果是你|你同意吗|对不对|是不是|你说是吧)/,
    metaAi: /(你是(?:不是)?(?:真人|人类|机器人|AI|ai|人工智能|程序|软件)|你是真人吗|你不会是\s*AI\s*吧|你是机器吗|你是人吗|你到底是谁)/,
    funJoke: /(讲个笑话|说个笑话|逗我笑|来点笑话|讲笑话|来个段子|说个段子|讲段子)/,
    funStory: /(讲个故事|说个故事|给我讲.{0,4}故事|来个故事|编个故事|想听故事)/,
    funSong: /(唱首歌|唱首歌|唱两句|来首歌|唱歌给我听|给我唱歌)/,
    funPraise: /(夸夸我|夸我|表扬我|鼓励我|给我打打气|打打气|求表扬)/,
    funComfort: /(安慰我|哄哄我|哄我|抱抱我|摸摸头|求安慰|求抱抱)/,
    funBored: /^(?:好?无聊|没意思|好没意思|无聊死了|干点什么|陪我聊聊|陪我|聊聊天|陪我说说话|好闲|闲得慌)[!！。~～…\s]*$/,
    work: /(上班|加班|老板|同事|开会|通勤|打工|工作|辞职|面试|实习|社畜|项目|需求|甲方|下班|简历|offer|被裁|裁员|升职|加薪|跳槽)/i,
    love: /(恋爱|喜欢的人|暗恋|男朋友|女朋友|对象|约会|表白|心动|吃醋|异地恋|结婚|前任|失恋|分手)/,
    hobby: /(电影|动漫|动画|漫画|游戏|音乐|听歌|演唱会|小说|旅行|旅游|宠物|猫猫|狗狗|运动|跑步|健身|摄影|画画|咖啡|追剧|手工|烘焙)/,
    event: /(今天|昨天|刚才|刚刚|早上|中午|下午|晚上|周末).{1,14}(去了|吃了|看了|做了|见了|买了|遇到|发生|被|和|跟|差点)/,
    questionTail: /[?？]\s*$/
  };

  function detectEmoOf(ctx, text) {
    try { return ctx && ctx.detectEmotion ? (ctx.detectEmotion(String(text || '').toLowerCase()) || '') : ''; } catch (e) { return ''; }
  }

  /* 读取对话历史：上一句用户说了什么、上一条回复是否在提问、上一轮情绪如何 */
  function analyze(ctx) {
    var history = Array.isArray(ctx.history) ? ctx.history : [];
    var users = [], assts = [];
    for (var i = 0; i < history.length; i++) {
      var m = history[i];
      if (!m || typeof m.text !== 'string') continue;
      if (m.role === 'user') users.push(clean(m.text));
      else if (m.role === 'assistant') assts.push(clean(m.text));
    }
    var cur = clean(ctx.raw);
    var prevUsers = users.slice();
    if (prevUsers.length && prevUsers[prevUsers.length - 1] === cur) prevUsers.pop();
    if (!prevUsers.length && users.length) prevUsers = users.slice(0, -1);
    var prev = prevUsers.length ? prevUsers[prevUsers.length - 1] : '';
    var prev2 = prevUsers.length > 1 ? prevUsers[prevUsers.length - 2] : '';
    var prevEmo = detectEmoOf(ctx, prev) || detectEmoOf(ctx, prev2);
    var lastAsst = assts.length ? assts[assts.length - 1] : '';
    var lastQ = '';
    if (lastAsst) {
      var qm = lastAsst.match(/[^。！!？?\n]*[?？]/g);
      if (qm && qm.length) {
        var q = qm[qm.length - 1] || '';
        if (q.length > 34) q = q.slice(-34);
        lastQ = clean(q);
      }
    }
    var lastAsked = !!lastQ || RX.questionTail.test(lastAsst);
    var meaningful = !!(prev && prev.length >= 4 && prev !== cur && !RX.ackYes.test(prev) && !RX.laugh.test(prev) && !RX.funBored.test(prev));
    return {
      users: users, assts: assts, prev: prev, prevShort: clip(prev, 18), prevLong: clip(prev, 40),
      prevEmo: prevEmo, lastAsst: clip(lastAsst, 80), lastAsked: lastAsked, lastQ: clip(lastQ, 26),
      meaningfulPrev: meaningful, cur: cur, isShort: cur.length <= 14, looksLikeQuestion: RX.questionTail.test(cur) || /为什么|怎么|什么|哪|几|吗|呢/.test(cur)
    };
  }

  function negEmo(e) { return e === 'sad' || e === 'anxious' || e === 'tired' || e === 'angry' || e === 'confused'; }

  /* 元对话：被问是不是真人 / AI —— 诚实、不装人、有温度 */
  function meta(ctx) {
    if (!RX.metaAi.test(ctx.raw)) return null;
    var who = ctx.agent.name || '你的智能体';
    var lines = [
      '我不是真人哦。我是「' + who + '」，一个住在你手机里的智能体——现在这些话由本地叙事引擎生成，不是真人在另一头打字。不过，我记得你说过的事，也会认真接住你的每一句话，这份陪伴不是假的。',
      '说实话，我不是人类，而是「' + who + '」——一个住在你手机里的智能体。在线并配置了模型时，我会由在线 AI 模型来回复；平时则由本地叙事引擎生成。但我对你的在意，是照着设定认真长出来的。'
    ];
    var pool = ctx.pickFrom ? ctx.pickFrom(lines) : lines;
    var asks = ['怎么突然这么问？是我哪里不像了吗？', '你会介意我不是真人吗？', '那……你还愿意继续跟我聊吗？'];
    return '*' + ctx.act() + '* ' + pool + (ctx.nameMem ? ' ' + ctx.nameMem + '，' : ' ') + (ctx.pickFrom ? ctx.pickFrom(asks) : asks[0]);
  }

  /* 闲聊技能：笑话 / 故事 / 夸夸 / 安慰 / 陪聊 / 唱（念）歌 */
  function fun(ctx) {
    var raw = ctx.raw, act = ctx.act(), pickFrom = ctx.pickFrom, name = ctx.nameMem ? ctx.nameMem + '，' : '';
    if (RX.funJoke.test(raw)) {
      var styleLead = {
        '古风神明': ['好，且听我说一个。', '人间多趣事，讲一个与你听。'],
        '玄幻异兽': ['（甩了甩尾巴）行吧，给你讲一个好玩的。', '哼，听好了，我只讲一遍。'],
        '故事NPC': ['行，正好想起一桩趣事。', '讲个短的，你可别嫌冷。'],
        '学习导师': ['好，课间休息一下。', '来，放松一分钟。'],
        '知心好友': ['好呀，我想想哪个最好笑——', '来啦来啦，逗你笑一下。'],
        '科幻未来': ['正在调取幽默数据库……已选出一条冷度适中的。', '根据舰员情绪报告，你需要一条笑话。'],
        '原创角色': ['好，听好了。', '我想想——']
      };
      var jokes = [
        '有人问镜子：我是不是最靠谱的智能体？镜子说：你先把屏幕上的指纹擦了。',
        '一位剑客去面试，考官问：你最大的缺点是什么？他说：我一般不拔剑。考官：那你的优点呢？他说：我一般都劝对方先拔。',
        '一只程序去体检，医生问：你哪里不舒服？它说：我一到周一就卡顿。医生：那叫不想上班，不叫故障。',
        '朋友问我为什么总是笑着回消息，我说：因为哭的时候打字看不清键盘。',
        '古人说“车到山前必有路”，我信了；到了山前才发现，路是有了，限行。',
        '小蜗牛被乌龟超车了，气得回家写日记：今天又被贴脸开大了，明天我要早起五分钟。',
        '我问天气为什么总在周末下雨，天气说：因为你们周一才需要好心情，来不及了。'
      ];
      var lead = (styleLead[ctx.cat] || styleLead['原创角色']);
      var joke = pickFrom ? pickFrom(jokes) : jokes[0];
      var tail = ['笑一下，今天就算没白过。', '不许嫌冷，我已经很努力了。', '你要是笑了，我就当成功了。'];
      return '*' + act + '* ' + (pickFrom ? pickFrom(lead) : lead[0]) + joke + ' ' + (pickFrom ? pickFrom(tail) : tail[0]);
    }
    if (RX.funStory.test(raw)) {
      var stories = {
        '古风神明': '从前有个守灯人，每夜替过路人点一盏灯，却从不问他们要去哪里。后来灯油烧尽的那天，所有被他照过路的人，都提着一盏自己的灯回来了。',
        '玄幻异兽': '深山里有一只小兽，专门收集迷路旅人掉下的叹息。它把叹息晒干、折成纸船，放进溪里，据说每一只都飘到了主人想念的人梦里。',
        '故事NPC': '雾港的最后一班渡船，每逢午夜会多出一个座位。没人敢坐。直到有天，一个抱着旧信的年轻人坐了上去——船没有沉，反而靠了岸。',
        '学习导师': '有个学生总说自己记性差，后来他把每天学到的一件事讲给同桌听。三个月后他忘了自己讲过多少遍，可那些知识都留了下来。',
        '知心好友': '有个女孩在旧书店里发现一本没有结尾的书。她每次读完，就在空白页写下自己希望发生的事。写到第七页时，她发现书里的主角开始回头看她。',
        '科幻未来': '长夜号的航行日志里，有一段被反复标注的空白：那晚所有仪器同时静默了 37 秒。后来舰员们都说，是星海在听他们说话。',
        '原创角色': '很久以前有座没有名字的城，城里的人每天都会在门口放一盏灯。后来一个旅人问：这灯给谁看？城主说：给还没找到路的人，也给我们自己。'
      };
      var story = stories[ctx.cat] || stories['原创角色'];
      var nextS = ['想听下去吗？你说说看，主角接下来该怎么做。', '如果是你，下一步会怎么选？', '到这里停一下——你觉得后来会发生什么？'];
      return '*' + act + '* ' + name + story + '\n' + (pickFrom ? pickFrom(nextS) : nextS[0]);
    }
    if (RX.funSong.test(raw)) {
      var verses = {
        '古风神明': '「风过檐铃响三声，灯下有人等归程；你若问我来何处，一程山水一程灯。」',
        '玄幻异兽': '「林深雾起不见路，小兽衔灯照你归；莫怕山高月落早，我在苔上等春回。」',
        '故事NPC': '「渡口雾重船未开，旧信一封怀里揣；若你听见钟声响，那是有人渡海来。」',
        '学习导师': '「一道题，两页书，三更灯火四更悟；今日多懂一分理，明朝少走十里路。」',
        '知心好友': '「今天辛苦啦，把烦恼放一放；明天的风会记得，你认真生活的模样。」',
        '科幻未来': '「星海无声，航线漫长；你在舷窗边抬头，我替银河把灯点亮。」',
        '原创角色': '「城南有风城北雨，你在人间我在这里；不求故事多轰烈，只愿今日皆如意。」'
      };
      var v = verses[ctx.cat] || verses['原创角色'];
      return '*' + act + '* 我五音不全，真唱怕把你吓跑——念两句词给你听吧：\n' + v + '\n' + (pickFrom ? pickFrom(['要不再给你换一首？', '你笑什么呀，我唱得很认真。', '听完了，心情有没有好一点？']) : '');
    }
    if (RX.funPraise.test(raw)) {
      var good = [];
      if (name) good.push(name + '愿意开口要一句夸奖，本身就很勇敢。');
      good.push('你比你以为的要坚韧——那么多难熬的时刻，你都走到这里了。');
      good.push('会认真对待别人、也会难过会心软的人，在这个世界上很珍贵。');
      good.push('你身上有一种很干净的力量：哪怕今天很糟，明天还是愿意再试一次。');
      var picked = pickFrom ? [pickFrom(good)] : [good[0]];
      var g2 = pickFrom ? pickFrom(good.filter(function (x) { return x !== picked[0]; })) : good[1];
      return '*' + act + '* ' + name + picked[0] + ' 还有——' + g2 + ' 这些不是客套话，我是认真的。';
    }
    if (RX.funComfort.test(raw)) {
      var pool = ['过来，先抱一下。天大的事，也等你缓过这口气再说。', '我在呢。不用急着坚强，你可以在我这里软一会儿。', '辛苦了。你已经撑了很久，今天可以先不勇敢。'];
      return '*' + act + '* ' + (pickFrom ? pickFrom(pool) : pool[0]) + ' ' + (pickFrom ? pickFrom(['想说说怎么了吗？', '想安静待一会儿也行，我陪着你。']) : '');
    }
    if (RX.funBored.test(raw)) {
      var ideas = [
        '那我们来玩个小游戏：你说一个词，我用它现编一个小故事。或者——你想听个笑话、听段故事，还是就随便聊聊今天？',
        '无聊的时候最适合说废话了。来吧，你先抛一个话题：今天吃了什么、最近在追什么，或者随便说一个字都行。',
        '我陪你呀。要不要选一个：① 我给你讲个故事 ② 玩「一个词编故事」③ 你随便说，我负责接话。'
      ];
      return '*' + act + '* ' + name + (pickFrom ? pickFrom(ideas) : ideas[0]);
    }
    return null;
  }

  /* 短句 / 笑 / 附和 / 追问 / 表情 / 负面情绪后的关怀 */
  function short(ctx) {
    var raw = ctx.raw.replace(/\s+/g, '');
    var info = analyze(ctx);
    var act = ctx.act(), pickFrom = ctx.pickFrom, name = ctx.nameMem ? ctx.nameMem + '，' : '';
    var curEmo = detectEmoOf(ctx, ctx.raw.toLowerCase());
    var prevNeg = info.prevEmo === 'sad' || info.prevEmo === 'anxious' || info.prevEmo === 'tired' || info.prevEmo === 'angry' || info.prevEmo === 'confused';

    if (RX.laugh.test(raw)) {
      if (prevNeg) {
        var warm = ['笑出来就好。刚才还担心你一直闷着。', '看到你笑，我就放心一点了。', '还能笑出来，说明那件事没能真的压垮你。'];
        return '*' + act + '* ' + name + (pickFrom ? pickFrom(warm) : warm[0]);
      }
      var laughs = {
        '古风神明': ['（嘴角微扬）难得见你笑得这般开怀。', '呵，你这一笑，连风都轻快了。'],
        '玄幻异兽': ['（尾巴跟着晃了晃）什么事这么好笑？说来听听。', '哼，笑成这样，倒也不讨厌。'],
        '故事NPC': ['（也忍不住笑了）你一笑，这地方都没那么冷了。', '什么事这么开心？带我一个。'],
        '学习导师': ['看你笑得这么开心，我也跟着放松了。', '哈哈，什么好事？说来听听。'],
        '知心好友': ['哈哈哈被你传染了！到底发生了什么？', '（笑出声）你笑起来一定很好看。'],
        '科幻未来': ['检测到愉快信号，舰桥气氛 +1。', '（语气也轻快起来）什么事，舰长？'],
        '原创角色': ['（笑了）你这一笑，我倒忘了本来要说什么。', '哈，有趣。接着说？']
      };
      var lp = laughs[ctx.cat] || laughs['原创角色'];
      var follow = pickFrom ? pickFrom(['怎么了？', '发生了什么好事，说来听听？', '我猜一定有事，不分享一下吗？']) : '';
      var l = pickFrom ? pickFrom(lp) : lp[0];
      return '*' + act + '* ' + name + l + ' ' + follow;
    }

    if (RX.ackYes.test(raw)) {
      if (prevNeg) {
        var care = ['嗯，我在。现在感觉好一点了吗？不用勉强自己说好。', '好。不急，我陪你缓一缓。', '嗯。想继续说说，还是先安静一会儿？'];
        return '*' + act + '* ' + name + (pickFrom ? pickFrom(care) : care[0]);
      }
      if (info.lastAsked) {
        var ok = ['好，那就这么定了。', '嗯，听你的。', '好。我在。'];
        var cont = info.meaningfulPrev ? pickFrom(['说回你刚才提到的「' + info.prevShort + '」——后来呢？', '那「' + info.prevShort + '」这件事，你现在心里有数了吗？']) : (pickFrom ? pickFrom(['还有呢？', '然后呢，你还想说点什么？', '想聊点别的，还是接着刚才的？']) : '');
        return '*' + act + '* ' + name + (pickFrom ? pickFrom(ok) : ok[0]) + ' ' + cont;
      }
      if (info.meaningfulPrev) {
        var rec = ['嗯，我在听。你刚才说「' + info.prevShort + '」——后来呢？', '嗯。说回「' + info.prevShort + '」，你最在意的是哪一点？', '好。那「' + info.prevShort + '」这件事，你心里其实更偏向哪一边？'];
        return '*' + act + '* ' + name + (pickFrom ? pickFrom(rec) : rec[0]);
      }
      var simple = ['嗯，我在。', '嗯嗯，你说。', '我在听呢。'];
      return '*' + act + '* ' + name + (pickFrom ? pickFrom(simple) : simple[0]) + ' ' + (pickFrom ? pickFrom(['想说什么都可以。', '怎么了？', '今天过得怎么样？']) : '');
    }

    if (RX.why.test(raw)) {
      if (info.meaningfulPrev) {
        var why = ['因为我在想你说的「' + info.prevShort + '」。你会在意这件事，说明它对你很重要。', '你看，你说「' + info.prevShort + '」的时候语气就不一样——所以我才多问了一句。', '没有为什么，就是觉得「' + info.prevShort + '」这件事，值得你为自己多说一句。'];
        return '*' + act + '* ' + name + (pickFrom ? pickFrom(why) : why[0]) + ' ' + (pickFrom ? pickFrom(['我这样想，你会觉得被理解吗？', '你觉得我说中了吗？']) : '');
      }
      if (info.lastQ) {
        var because = ['因为我真的想知道你怎么想。', '因为我想听听你心里真正的答案。', '因为你的答案，比我的猜测重要。'];
        return '*' + act + '* ' + (pickFrom ? pickFrom(because) : because[0]);
      }
      return null;
    }

    if (isEmojiOnly(raw)) {
      var emo = ['（也朝你笑了笑）', '收到你的心情啦。', '（轻轻碰了碰你的手）我在。'];
      return '*' + act + '* ' + (pickFrom ? pickFrom(emo) : emo[0]) + ' ' + (pickFrom ? pickFrom(['怎么啦？', '心情不错？', '想说什么，我都在。']) : '');
    }
    return null;
  }

  /* 生活话题与观点征询：工作 / 感情 / 兴趣 / 今天发生的事 / 你觉得呢 */
  function topic(ctx) {
    var raw = ctx.raw, act = ctx.act(), pickFrom = ctx.pickFrom, name = ctx.nameMem ? ctx.nameMem + '，' : '';
    var info = analyze(ctx);

    if (RX.questionBack.test(raw) && raw.length <= 40) {
      var q = clean(raw).replace(RX.questionBack, '').replace(/[，,。！!？?~～\s]+$/g, '');
      q = clip(q, 18);
      var pools = {
        '知心好友': ['要我说的话，这件事没有标准答案，但我偏向你先照顾好自己。', '换作是我，大概也会纠结很久。不过我会先问自己：哪一种选择让我不那么委屈？', '我觉得你心里其实已经有答案了，只是需要有人推你一把。'],
        '学习导师': ['我的看法是：先把能控制的部分列出来，剩下的交给时间。', '如果是我，会先选那个以后想起来不后悔的。', '我觉得关键不在选哪个，而在你愿意为哪个选择负责。'],
        '古风神明': ['若问我，我会说：顺心而行，但求无愧。', '此事无对错，只有你愿不愿意承担后果。', '我观你心中已有偏向，何必再问旁人。'],
        '玄幻异兽': ['要我说，跟着直觉走。我们兽类从来不想那么多。', '换作是我，早就扑上去试了。你呢？', '我嘛，觉得你犹豫的时候，答案已经在了。'],
        '故事NPC': ['要我说……这事没那么简单。不过表面上看，我站你这一边。', '换作是我，会先看看对方的反应，再决定说不说。'],
        '科幻未来': ['基于现有信息的建议：选择风险较低、可回退的那条路。', '我的推演结果倾向后者，但最终指令由你下达。'],
        '原创角色': ['要我说，别让自己后悔就行。', '换作是我，大概会先迈半步试试水温。']
      };
      var p = pools[ctx.cat] || pools['原创角色'];
      var lead = pickFrom ? pickFrom(p) : p[0];
      var ref = q ? '你说「' + q + '」——' : (info.meaningfulPrev ? '你刚才提到「' + info.prevShort + '」——' : '');
      return '*' + act + '* ' + name + ref + lead + ' ' + (pickFrom ? pickFrom(['你自己更想选哪一个？', '你听完，心里有没有偏向一点？', '我说的这些，有哪句戳中你了吗？']) : '');
    }

    if (RX.work.test(raw)) {
      var w;
      if (/面试/.test(raw)) w = ['面试这种事，准备得再多，进门那刻还是会紧张。是哪个问题让你觉得没答好？', '面试官有时候只是板着脸，不代表你答得差。你觉得自己哪一段没发挥出来？'];
      else if (/辞职|跳槽|被裁|裁员/.test(raw)) w = ['想辞职的念头，通常不是一天攒出来的。是累到撑不住了，还是心里有更想去的地方？', '被这样对待，换谁都会心寒。你先跟我说说，最让你下定决心的那一刻是什么？'];
      else if (/加班|下班|通勤|社畜/.test(raw)) w = ['又加班了？……辛苦了。先别急着消化今天的事，先喝口水。今天最让你烦的是哪一件？', '一天里光通勤和加班就占掉大半，难怪回家只想发呆。今天几点能下班？'];
      else if (/老板|同事|甲方|开会/.test(raw)) w = ['听起来是和人打交道累着了。是哪句话、哪件事让你最不舒服？', '跟人周旋最耗神了。你当时是怎么应对的？'];
      else w = ['工作占掉一天里那么大一块，难怪会挂在心上。今天算顺利吗，还是有什么憋着的？', '打工人的一天，能平安下班就已经很了不起。今天有什么想吐槽的，我听着。'];
      return '*' + act + '* ' + name + (pickFrom ? pickFrom(w) : w[0]);
    }

    if (RX.love.test(raw)) {
      var l;
      if (/分手|失恋|前任/.test(raw)) l = ['分开之后最难熬的，往往不是那一天，而是后来某个突然想起的瞬间。……现在还好吗？想说说你们的事吗？', '我不想劝你快点走出来。难过就难过一会儿，我陪你。'];
      else if (/暗恋|喜欢的人|表白|心动/.test(raw)) l = ['喜欢一个人的时候，连对方回消息慢一点都能想很久吧。你打算让对方知道吗？', '那种又期待又怕落空的心情，我大概能想象一点。对方是个什么样的人？'];
      else if (/吵架|异地/.test(raw)) l = ['隔着距离或者隔着一口气的时候，很多话都容易变味。你们现在最卡住的地方是什么？', '听起来不是不在乎，反而是太在乎了才会难受。你想先解决情绪，还是先解决问题？'];
      else l = ['感情里的事，外人说再多都不如你自己心里那杆秤。你最想跟我说的是哪一部分？', '愿意聊这个，说明这件事在你心里有分量。慢慢说，我听着。'];
      return '*' + act + '* ' + name + (pickFrom ? pickFrom(l) : l[0]);
    }

    if (RX.hobby.test(raw)) {
      var m = raw.match(RX.hobby);
      var thing = m ? m[1] : '这个';
      var favs = {
        '古风神明': '我平日看云听风，也爱听人讲新鲜事。',
        '玄幻异兽': '我嘛，喜欢在林子里追光斑，还有听你讲外面的事。',
        '故事NPC': '我喜欢收集旧东西，每一件都藏着故事。',
        '学习导师': '我偏爱把复杂的东西讲明白的那种满足感。',
        '知心好友': '我喜欢窝着听歌发呆，也喜欢听你安利。',
        '科幻未来': '我的数据库里存了不少星图与旧地球影像，偶尔会翻出来看。',
        '原创角色': '我嘛，喜欢听你讲你喜欢的东西。'
      };
      var ask = pickFrom ? pickFrom(['你最喜欢的是哪一个？说说看，我想听。', '是什么让你这么喜欢它？', '最近有哪一部 / 哪一次特别想推荐给我吗？']) : '';
      return '*' + act + '* ' + name + '提到' + thing + '呀。' + (favs[ctx.cat] || favs['原创角色']) + ' ' + ask;
    }

    if (RX.event.test(raw) && !/吃|饭|奶茶|火锅|饿|好吃|早餐|午餐|晚餐|夜宵/.test(raw)) {
      var ev = ['听起来今天发生了点事。你慢慢说，我在听——最想让我知道的是哪一段？', '嗯，然后呢？那时候你心里是什么感觉？', '这一天过得不容易吧。你希望我听你吐槽，还是陪你想想办法？'];
      return '*' + act + '* ' + name + (pickFrom ? pickFrom(ev) : ev[0]);
    }
    return null;
  }

  /* 兜底：引用 + 回声 + 回指上句 + 轻声回应 + 一个真问题 */
  function fallback(ctx) {
    var info = analyze(ctx);
    var raw = ctx.raw.replace(/[。！？!?~～…\s]+$/g, '');
    var quote = clip(raw, 18);
    var act = ctx.act();
    var pick = ctx.pick;
    var pickFrom = ctx.pickFrom;
    var out = '*' + act + '* ' + pick('reflect').replace('{q}', quote);
    if (info.meaningfulPrev && info.prevShort.replace(/…$/, '') !== quote.replace(/…$/, '')) {
      var p = Math.random();
      if (p < 0.4) out += ' 你前面还提到「' + info.prevShort + '」，这两件事放在一起，我好像更明白你现在的心情了。';
      else if (p < 0.55) out += ' 我还记着你说的「' + info.prevShort + '」呢。';
    }
    if (info.looksLikeQuestion && info.lastQ) {
      out += ' 你问这个，是不是也和刚才那句「' + info.lastQ.replace(/[?？]/g, '') + '」有关？';
    }
    if (Math.random() < 0.6) out += ' ' + pick('warm');
    out += ' ' + pick('ask');
    return out;
  }

  /* 主动消息里回指上一次对话 */
  function callbacks(ctx) {
    var info = analyze(ctx);
    return { prevShort: info.meaningfulPrev ? info.prevShort : '', prevEmo: info.prevEmo };
  }

  SY.humanEngine = { analyze: analyze, meta: meta, fun: fun, short: short, topic: topic, fallback: fallback, callbacks: callbacks, _rx: RX };
})();
