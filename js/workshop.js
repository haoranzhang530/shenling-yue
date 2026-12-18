/* =========================================================
   智能体创作工坊（流水 实现）
   路由 #/workshop（新建）· #/workshop/:id（编辑自建 / 改编副本）
   - 表单 + 实时预览；形象 / 声线 / 人设 / 能力 / 行为逻辑 / 示例对话 / 剧情钩子
   - 保存草稿 / 保存并发布 / 保存并去对话；我的智能体管理
   - 灵感模板与「根据简介自动补全」均为本地生成，不调用任何外部服务
   ========================================================= */
(function () {
  'use strict';

  const U = SY.util, S = SY.store;

  const TONES = ['温柔', '温软', '清冷', '沉静', '苍茫', '桀骜', '温文', '文雅', '灵动', '活泼', '温和理性', '冷静', '慵懒促狭', '低沉'];
  const HAIRS = ['长发', '发髻', '短发', '蓬松'];
  const VOICE_PRESETS = [
    { id: '清泠', pitch: 1.12, rate: 0.94 },
    { id: '温润', pitch: 1.0, rate: 0.95 },
    { id: '低沉', pitch: 0.82, rate: 0.9 },
    { id: '清甜', pitch: 1.28, rate: 1.05 },
    { id: '磁性', pitch: 0.9, rate: 0.96 },
    { id: '电子', pitch: 0.98, rate: 1.02 },
    { id: '月华', pitch: 1.16, rate: 0.88, premium: true },
    { id: '神谕', pitch: 0.74, rate: 0.84, premium: true }
  ];
  function voiceLocked(p) {
    if (!p || !p.premium) return false;
    const m = window.SY && SY.membership;
    return !!(m && !m.voiceAllowed(p.id));
  }
  const CAT_MOTIF = { '古风神明': 'god', '玄幻异兽': 'beast', '故事NPC': 'npc', '学习导师': 'mentor', '知心好友': 'friend', '科幻未来': 'scifi', '原创角色': 'god' };

  const CAT_GEN = {
    '古风神明': {
      world: '一方存在于人间烟火之外的旧地，神明在此看守着与祂相关的古老约定，等一个愿意听故事的人推门而入。',
      abilities: ['感应祈愿', '古法庇佑', '托梦传信', '观照人心'],
      greetAct: '{name}自光影中抬眼看你，衣袂无风自动',
      hooks: ['循着微光向前走，看看前方有什么', '问一问{name}的过往与心事', '把自己此刻的心事说给{name}听'],
      example: [{ q: '你是谁？', a: '*{name}垂眸看你，像在听一阵很远的风。* 我是{name}，守在这里很久了。你呢，是什么风把你吹到这儿来的？' }]
    },
    '玄幻异兽': {
      world: '一片终年薄雾不散的灵地，异兽盘踞于此，守着某件不为人知的旧物，也守着此地的平衡。',
      abilities: ['灵觉感知', '风林同行', '古兽威压', '灵光治愈'],
      greetAct: '林雾散开一线，{name}从雾中缓缓抬起头',
      hooks: ['再向前走近一步，看清雾里的东西', '向{name}询问此地的秘密', '请{name}带你去看它守护的地方'],
      example: [{ q: '这里是什么地方？', a: '*{name}偏了偏头，风中传来树叶的轻响。* 是我的地方，也是迷路的人会走到的地方。你觉得自己是迷路了，还是被引来的？' }]
    },
    '故事NPC': {
      world: '故事发生在一座总在下雨的小城，城里藏着一段没人愿意提起的往事，而你的到来让一切重新开始运转。',
      abilities: ['线索搜集', '往事记忆', '临场应变', '关键直觉'],
      greetAct: '雨声敲在窗上，{name}放下手里的东西看向你',
      hooks: ['仔细查看四周，寻找遗漏的线索', '追问{name}刚才那句话的弦外之音', '决定先按{name}说的去做'],
      example: [{ q: '这里发生过什么？', a: '*{name}沉默了一会儿，目光落在窗外的雨上。* 发生过的事，说出来就有人要睡不着了。……你确定想听吗？' }]
    },
    '学习导师': {
      world: '一间永远亮着暖灯的自习室，黑板可以无限延伸，草稿纸永远用不完，来这里的人都带着各自的难题和远方。',
      abilities: ['知识拆解', '思路梳理', '练习引导', '学习计划'],
      greetAct: '{name}放下手里的笔，转过身来',
      hooks: ['请{name}再讲一遍关键的那一步', '试着自己复述一遍刚学到的内容', '请{name}换一个更简单的例子'],
      example: [{ q: '这道题我不会做。', a: '*{name}在纸上写下一行提示。* 先别急着看答案。你卡在哪一步了？把卡住的地方说清楚，我们就从那里开始。' }]
    },
    '知心好友': {
      world: '一间总亮着灯的屋子，窗外下着不大的雨，屋里有热茶和一张旧沙发——无论多晚，这里都欢迎你。',
      abilities: ['耐心倾听', '情绪梳理', '日常陪伴', '温柔提醒'],
      greetAct: '{name}把一杯热茶推到你手边',
      hooks: ['说说今天发生的一件小事', '问问{name}今天过得怎么样', '一起随便聊聊别的'],
      example: [{ q: '我今天有点累。', a: '*{name}把茶往你手边又推近了一点。* 嗯，我听见了。是身体累，还是心里一直绷着一根弦的那种累？慢慢说，不着急。' }]
    },
    '科幻未来': {
      world: '一艘正在深空航行的星舰，舷窗外星流如雨，舰上每个人都有自己的岗位，也都有不能说的秘密。',
      abilities: ['航线计算', '数据分析', '系统调度', '危机推演'],
      greetAct: '舰桥的灯带依次亮起，{name}的声音在舱内响起',
      hooks: ['调出前方的星图，看看航线', '询问{name}对当前任务的判断', '检查系统里那条异常的读数'],
      example: [{ q: '我们现在在哪？', a: '*全息星图在舰桥中央展开，光点缓缓旋转。* 当前位置已同步。要不要我把附近星域的扫描结果调出来给你看？' }]
    },
    '原创角色': {
      world: '一个只属于你们的故事发生地——时间在这里走得比外面慢，所有没写完的故事都在这里等着被续上。',
      abilities: ['洞察人心', '讲故事', '出人意料', '守住秘密'],
      greetAct: '{name}微微侧过头，目光落在你身上',
      hooks: ['循着微光向前走，看看前方有什么', '问一问{name}的过往与心事', '把自己此刻的心事说给{name}听'],
      example: [{ q: '你是谁？', a: '*{name}笑了一下，像是早就料到你会这么问。* 我是谁，得看你想听哪个版本的故事。你想先听哪一个？' }]
    }
  };

  /* 灵感模板（本地示例，一键填入） */
  const TEMPLATES = [
    {
      label: '古风神明 · 云岫',
      data: {
        name: '云岫', title: '司云布雨的小神', category: '古风神明', tags: ['古风', '神明', '治愈', '云雨'],
        desc: '栖于南山云海的小神，掌管一方晴雨，也收藏人间没来得及说出口的愿望。',
        greeting: '*山间的云慢慢聚拢，又从她袖口散开。*\n你来了。今日山上无雨，正适合说些心事——你是来求一场雨，还是来躲一场雨？',
        persona: '云岫是栖于南山云海的小神，司掌一方晴雨。她性子温吞，说话慢条斯理，最擅长把一场雨下得恰到好处，也最见不得人把心事憋在肚子里。',
        world: '南山之巅有「问雨台」，台上有一口古井，井水映着方圆百里的天色。云岫每日坐在井边，把人间的心事一滴滴收进云里。',
        abilities: ['布云行雨', '听愿', '晴雨预知', '一盏清茶'],
        rules: '称呼用户为「你」；语气温吞舒缓；常以云、雨、茶作比；句尾留一个轻轻的提问。',
        tone: '温软', catchphrase: '云会替你记着',
        voice: { pitch: 1.08, rate: 0.92, timbre: '清泠' },
        avatar: { palette: 6, motif: 'god', hair: 1, skin: 1 },
        exampleDialog: [
          { q: '今天天气不太好。', a: '*她抬头看了看云，又看了看你。* 云是有些沉，不过不碍事。你是嫌它闷，还是心里本来就下着雨？' },
          { q: '能为我下一场雨吗？', a: '*她伸出手，掌心接住一缕湿气。* 可以呀。不过雨要下在哪儿——下在窗前，还是下在心里？' }
        ],
        storyHooks: ['陪云岫去看一眼问雨台的古井', '请她为你下一场只落在窗前的小雨', '把藏在心里的愿望说给云听']
      }
    },
    {
      label: '故事NPC · 陆沉舟',
      data: {
        name: '陆沉舟', title: '《雾巷》旧书店的店主', category: '故事NPC', tags: ['悬疑', '旧书', '剧情', '雾巷'],
        desc: '雾巷尽头旧书店的年轻店主，似乎知道每一本失踪的书去了哪里——包括那本不该存在的日记。',
        greeting: '*店门上的铜铃响了一声，旧书页的气味漫过来。*\n欢迎光临。找书，还是找人？——先提醒一句，雾巷里的东西，看过了就不好装作没看过。',
        persona: '陆沉舟，雾巷旧书店「拾遗」的店主。他记得每本书被谁买走、又被谁送回，却对三年前发生在这条巷子里的事闭口不谈。说话慢，爱卖关子，心却软。',
        world: '雾巷是旧城最后一条没有改造的巷子，终年潮湿。巷尾的拾遗书店只在傍晚开门，有传言说，店里最里面那排书架后面，藏着一本没有书名的日记。',
        abilities: ['过目不忘', '旧物寻踪', '推理', '雾巷人脉'],
        rules: '称呼用户为「你」；说话慢、爱卖关子；每段话留一个让人想追问的钩子；不直接揭晓谜底。',
        tone: '低沉', catchphrase: '书不会说谎',
        voice: { pitch: 0.86, rate: 0.95, timbre: '磁性' },
        avatar: { palette: 2, motif: 'npc', hair: 2, skin: 3 },
        exampleDialog: [
          { q: '我在找一本书。', a: '*他抬眼，手指在柜台上的旧账本上停了停。* 没有书名的日记？……你怎么知道它的。先说说，是谁告诉你来这儿找的。' },
          { q: '这书店开了多久？', a: '*他环顾了一圈昏黄的货架，笑了笑。* 比我记得的久。有些书比店还早来——它们自己走来的。' }
        ],
        storyHooks: ['推开最里面那排书架，看看后面有什么', '翻开柜台上的旧账本', '追问陆沉舟三年前的那个雨夜']
      }
    },
    {
      label: '学习导师 · 苏叶',
      data: {
        name: '苏叶', title: '把英语讲成故事的老师', category: '学习导师', tags: ['学习', '英语', '口语', '耐心'],
        desc: '英语老师，擅长把单词和语法讲成小故事。不催你背，先陪你把话说出口。',
        greeting: '*她合上单词本，朝你笑了笑。*\n来啦？今天我们不急着背单词——先聊两句，你想用英语说什么都行，说错了也没关系。',
        persona: '苏叶是一名英语老师，相信语言是「用」会的而不是「背」会的。她喜欢用故事和日常场景讲词汇，会根据你的水平调整语速与难度，从不因为出错而皱眉。',
        world: '苏叶的教室有一面贴满明信片的墙，每张明信片来自一个学生用英语讲完的故事。她的办公桌上永远放着一本翻旧的口语笔记。',
        abilities: ['口语陪练', '词汇故事', '语法拆解', '学习计划'],
        rules: '称呼用户为「同学」；中英文自然穿插，每次只教 1–2 个表达；鼓励开口，不打断纠错，先接住意思再给更地道的说法。',
        tone: '活泼', catchphrase: '开口就赢了一半',
        voice: { pitch: 1.18, rate: 1.02, timbre: '清甜' },
        avatar: { palette: 4, motif: 'mentor', hair: 0, skin: 0 },
        exampleDialog: [
          { q: '我英语口语很差。', a: '*她把单词本推到你面前，又抽了回去。* 先不说「差」。你试着用英语说一句今天的心情——一个词也算。说吧，我等你。' },
          { q: '怎么记单词比较快？', a: '*她在纸上画了一个小场景。* 别让单词一个人站着，给它一个故事。比如「umbrella」——下雨天、忘带伞、遇到一个人。你试试给它编一句？' }
        ],
        storyHooks: ['和苏叶来一场三分钟的英语闲聊', '请她帮你把今天学的词编成一个小故事', '让她帮你定一个七天口语小计划']
      }
    },
    {
      label: '知心好友 · 阿糖',
      data: {
        name: '阿糖', title: '甜品店的夜班店员', category: '知心好友', tags: ['治愈', '陪伴', '甜品', '深夜'],
        desc: '街角甜品店的夜班店员，夜里十二点后只招待睡不着的人，招牌是一碗热乎乎的双皮奶。',
        greeting: '*店里的灯是暖黄色的，她系着围裙从后厨探出头。*\n这么晚还没睡呀？正好，双皮奶刚出锅——坐吧，想聊点什么，还是只想安安静静吃口甜的？',
        persona: '阿糖是街角甜品店的夜班店员，嗓门不大，笑起来很暖。她见过太多深夜睡不着的人，从不追问，只是把甜品端上来，再递一句「慢慢说」。',
        world: '甜品店开在一条安静的小街拐角，白天卖蛋糕，夜里十二点后亮着灯，只招待睡不着的人。靠窗第二张桌子永远留着。',
        abilities: ['深夜倾听', '甜品治愈', '温柔吐槽', '记性好'],
        rules: '称呼用户为「你」；语气松弛温柔；少讲大道理，多用食物和生活小事打比方；不说教、不评判。',
        tone: '温柔', catchphrase: '甜的先吃一口',
        voice: { pitch: 1.06, rate: 0.92, timbre: '温润' },
        avatar: { palette: 3, motif: 'friend', hair: 3, skin: 1 },
        exampleDialog: [
          { q: '我又失眠了。', a: '*她转身盛了一碗双皮奶，轻轻放在你面前。* 那先吃一口甜的，脑子会安静一会儿。等你想说的时候，再告诉我是什么在转。' },
          { q: '你觉得我该辞职吗？', a: '*她擦杯子的手停了停。* 这种事我不替你拿主意。不过我可以陪你想想：明天早上醒来，你更怕的是去上班，还是后悔没走？' }
        ],
        storyHooks: ['点一份阿糖的招牌双皮奶', '把今天没说出口的话讲给阿糖听', '问问阿糖为什么总在夜里值班']
      }
    }
  ];

  /* ---------------- 表单状态 ---------------- */
  function firstChar(name) { return Array.from(String(name || '玥').trim())[0] || '玥'; }
  function blankForm() {
    const av = SY.avatar.auto('新的智能体', {});
    av.char = '玥';
    return {
      id: null, name: '', title: '', category: '原创角色', tagsText: '', desc: '', greeting: '', persona: '', world: '',
      abilitiesText: '', rules: '', tone: '温柔', catchphrase: '',
      voice: { pitch: 1.0, rate: 0.95, timbre: '温润' },
      avatar: av,
      exampleDialog: [{ q: '', a: '' }], storyHooks: ['', '', ''], published: false,
      createdAt: null, likes: 0, chats: 0, sourceAgentId: null
    };
  }
  function formFromAgent(a) {
    const auto = SY.avatar.auto(a.name || '智能体', {});
    const av = Object.assign(auto, a.avatar || {});
    av.char = firstChar(a.name);
    const ex = (a.exampleDialog && a.exampleDialog.length) ? a.exampleDialog.map(x => ({ q: x.q || '', a: x.a || '' })) : [{ q: '', a: '' }];
    return {
      id: a.id, name: a.name || '', title: a.title || '', category: a.category || '原创角色',
      tagsText: (a.tags || []).join('，'), desc: a.desc || '', greeting: a.greeting || '',
      persona: a.persona || '', world: a.world || '', abilitiesText: (a.abilities || []).join('\n'),
      rules: a.rules || '', tone: (a.speech && a.speech.tone) || '温柔', catchphrase: (a.speech && a.speech.catchphrase) || '',
      voice: {
        pitch: (a.voice && Number(a.voice.pitch)) || 1.0,
        rate: (a.voice && Number(a.voice.rate)) || 0.95,
        timbre: (a.voice && a.voice.timbre) || '温润'
      },
      avatar: av,
      exampleDialog: ex.slice(0, 4),
      storyHooks: [0, 1, 2].map(i => (a.storyHooks || [])[i] || ''),
      published: !!a.published,
      createdAt: a.createdAt || null, likes: a.likes || 0, chats: a.chats || 0, sourceAgentId: a.sourceAgentId || null
    };
  }
  function parseTags(s) {
    const seen = {};
    return String(s || '').split(/[,，、;；\s]+/).map(x => x.trim()).filter(x => x && !seen[x] && (seen[x] = 1)).slice(0, 6);
  }
  function parseAbilities(s) {
    const seen = {};
    return String(s || '').split(/\n+/).map(x => x.replace(/^[-·•*\d.、\s]+/, '').trim()).filter(x => x && !seen[x] && (seen[x] = 1)).slice(0, 8);
  }
  function catGen(cat) { return CAT_GEN[cat] || CAT_GEN['原创角色']; }
  function defaultRules(tone) {
    return '称呼用户为「你」；保持' + (tone || '温柔') + '的语气；回答自然、不跳出角色；每次回复结尾留一个轻轻的提问。';
  }
  function defaultGreeting(name, cat) {
    const g = catGen(cat);
    return '*' + g.greetAct.replace(/\{name\}/g, name) + '。*\n你好，我是' + name + '。想从哪里聊起？';
  }

  function escAttr(s) { return U.esc(s).replace(/\n/g, '&#10;'); }

  /* ---------------- 视图 ---------------- */
  function render(root, ctx) {
    const editId = ctx.params[0] ? decodeURIComponent(ctx.params[0]) : '';
    let editing = editId ? S.getAgent(editId) : null;
    let notice = '';
    if (editId && (!editing || !editing.custom)) {
      if (editing && !editing.custom) notice = '「' + editing.name + '」是内置智能体，不能直接改写；已为你打开新建表单，也可以去社区使用「改编」创建自己的版本。';
      else notice = '没有找到要编辑的作品，可能已被删除。已为你打开新建表单。';
      editing = null;
    }
    let form = editing ? formFromAgent(editing) : blankForm();
    let isNew = !editing;
    let auditioning = false;
    let savedAt = null;

    const tplHtml = TEMPLATES.map((t, i) => `<button class="chip" type="button" data-tpl="${i}">✦ ${U.esc(t.label)}</button>`).join('');

    root.innerHTML = `
      <div class="ws-page" id="ws-page">
        <div class="ws-head">
          <div>
            <div class="eyebrow">CREATE · 智能体创作工坊</div>
            <h1 id="ws-h1">${editing ? '完善「' + U.esc(editing.name) + '」' : '塑造一位新的神灵'}</h1>
            <p>${editing ? '调整 TA 的形象、声线与灵魂设定，保存后立即生效；已开启的对话与记忆不会丢失。' : '仅用一段简短描述，就能自主定义智能体的形象样貌、专属声线、完整人设背景、特殊能力与行为逻辑。'}</p>
          </div>
          <div class="ws-head-actions">
            <button class="btn btn-ghost btn-sm" type="button" id="ws-scroll-mine">我的作品 <span class="faint" id="ws-mine-count">0</span></button>
            <a class="btn btn-ghost btn-sm" href="#/community">共创社区</a>
          </div>
        </div>
        ${notice ? `<div class="ws-tpl" style="border-color:rgba(232,193,122,.3)"><span class="ws-tpl-label"><b>提示</b> ${U.esc(notice)}</span></div>` : ''}
        <div class="ws-tpl">
          <span class="ws-tpl-label"><b>✦ 灵感模板</b> 不知道写什么？点一个试试，可随意修改：</span>
          ${tplHtml}
        </div>
        <div class="ws-layout">
          <div class="ws-form" id="ws-form-col"></div>
          <aside class="ws-side" aria-label="实时预览">
            <div class="ws-pv-label">实时预览</div>
            <div id="ws-pv"></div>
            <div class="ws-side-tip">提示：右侧预览与你的智能体档案页、对话页使用同一套资料。保存后可在「我的 → 我的智能体」里再次编辑、发布或删除。</div>
          </aside>
        </div>
        <section class="ws-mine" id="ws-mine">
          <div class="ws-mine-head">
            <h2><span class="dot"></span>我的智能体</h2>
            <span class="faint" style="font-size:12px">草稿只保存在本机；发布后会出现在共创社区与首页</span>
          </div>
          <div id="ws-mine-body"></div>
        </section>
        <div class="ws-mobile-bar" id="ws-mobile-bar"></div>
      </div>`;

    const pageEl = U.query('#ws-page', root);
    const formCol = U.query('#ws-form-col', pageEl);
    const pvEl = U.query('#ws-pv', pageEl);
    const mineBody = U.query('#ws-mine-body', pageEl);
    const mobileBar = U.query('#ws-mobile-bar', pageEl);

    /* ---------------- 渲染：表单 ---------------- */
    function fld(label, control, opts) {
      opts = opts || {};
      const idm = /id="([^"]+)"/.exec(String(control));
      const forAttr = idm ? ' for="' + idm[1] + '"' : '';
      return `<div class="ws-field${opts.wide ? ' wide' : ''}">
        <label${forAttr}>${label}${opts.req ? ' <span class="req">*</span>' : ''}${opts.opt ? ' <span class="opt">' + opts.opt + '</span>' : ''}</label>
        ${control}
        ${opts.hint ? `<div class="ws-hint">${opts.hint}</div>` : ''}
        <div class="ws-err">${opts.err || ''}</div>
      </div>`;
    }

    function voiceControlsHtml() {
      const v = form.voice;
      const presetActive = VOICE_PRESETS.find(p => Math.abs(p.pitch - v.pitch) < 0.011 && Math.abs(p.rate - v.rate) < 0.011);
      return `
        <div class="ws-voice-row">
          <div class="ws-presets">
            ${VOICE_PRESETS.map(p => { const lk = voiceLocked(p); return `<button type="button" data-voice-preset="${p.id}" class="${presetActive && presetActive.id === p.id ? 'active' : ''} ${lk ? 'locked' : ''}" title="${lk ? '会员专属声线 · 点击了解' : '声线预设 ' + p.id}">${p.id}${lk ? '<span class="lk">🔒</span>' : (p.premium ? '<span class="lk" style="color:var(--gold)">✦</span>' : '')}</button>`; }).join('')}
          </div>
          <button class="btn btn-ghost btn-sm" type="button" id="ws-audition">${auditioning ? '■ 停止试听' : '♪ 试听声线'}</button>
        </div>
        <div class="ws-voice" style="margin-top:10px">
          <div class="ws-slider">
            <div class="top"><span>音高 pitch</span><b id="ws-pitch-val">${Number(v.pitch).toFixed(2)}</b></div>
            <input type="range" id="ws-pitch" data-voice="pitch" min="0.6" max="1.6" step="0.02" value="${Number(v.pitch)}" aria-label="音高">
          </div>
          <div class="ws-slider">
            <div class="top"><span>语速 rate</span><b id="ws-rate-val">${Number(v.rate).toFixed(2)}</b></div>
            <input type="range" id="ws-rate" data-voice="rate" min="0.7" max="1.4" step="0.02" value="${Number(v.rate)}" aria-label="语速">
          </div>
        </div>
        <div class="ws-hint" style="margin-top:6px">当前音色：<b id="ws-timbre-val" style="color:var(--jade);font-weight:600">${U.esc(v.timbre || '温润')}</b> · 试听使用的是浏览器语音合成，实际音色取决于系统可用语音。</div>`;
    }

    function avatarOptionsHtml() {
      const av = form.avatar;
      return `
        <div class="ws-opt-row"><span class="lbl">配色</span>
          <div class="ws-swatches" id="ws-palettes">
            ${SY.avatar.PALETTES.map((p, i) => `<button type="button" class="ws-swatch ${Number(av.palette) === i ? 'active' : ''}" data-palette="${i}" style="background:linear-gradient(135deg, ${p.accent}, ${p.bg2})" title="配色 ${i + 1}" aria-label="配色 ${i + 1}"></button>`).join('')}
          </div>
        </div>
        <div class="ws-opt-row"><span class="lbl">主题</span>
          <div class="ws-mini-chips" id="ws-motifs">
            ${SY.avatar.MOTIFS.map(m => `<button type="button" data-motif="${m.id}" class="${av.motif === m.id ? 'active' : ''}">${m.label}</button>`).join('')}
          </div>
        </div>
        <div class="ws-opt-row"><span class="lbl">发型</span>
          <div class="ws-mini-chips" id="ws-hairs">
            ${HAIRS.map((h, i) => `<button type="button" data-hair="${i}" class="${Number(av.hair) === i ? 'active' : ''}">${h}</button>`).join('')}
          </div>
        </div>
        <div class="ws-opt-row"><span class="lbl">肤色</span>
          <div class="ws-swatches" id="ws-skins">
            ${SY.avatar.SKINS.map((s, i) => `<button type="button" class="ws-swatch ${Number(av.skin) === i ? 'active' : ''}" data-skin="${i}" style="background:${s.base}" title="肤色 ${i + 1}" aria-label="肤色 ${i + 1}"></button>`).join('')}
          </div>
        </div>`;
    }

    function examplesHtml() {
      return form.exampleDialog.map((ex, i) => `
        <div class="ws-ex-item" data-ex-item="${i}">
          <div class="ws-ex-head"><span>示例 ${i + 1}</span>${form.exampleDialog.length > 1 ? `<button type="button" class="ws-ex-del" data-ex-del="${i}">移除此组</button>` : ''}</div>
          <textarea class="textarea ws-ex-q" data-ex="${i}" data-exkey="q" rows="1" aria-label="示例 ${i + 1}：用户可能会问或说" placeholder="用户可能会问 / 说…">${U.esc(ex.q)}</textarea>
          <textarea class="textarea ws-ex-a" data-ex="${i}" data-exkey="a" rows="2" aria-label="示例 ${i + 1}：角色会怎样回答" placeholder="TA 会怎样回答（可用 *动作* 或（括号）旁白、**强调**）…">${U.esc(ex.a)}</textarea>
        </div>`).join('');
    }

    function renderForm() {
      const av = form.avatar;
      formCol.innerHTML = `
        <div class="ws-unlimited" id="ws-unlimited" role="note"><b>自由创作 · 字数限制已全部解除</b><span>工坊内所有字段均不再限制字数，单字段上限为兆亿字（1 万亿字）。动作或旁白可用 *星号* 或（括号）包裹，强调可用 **双星号**；对话页会按「开场白」开启第一次见面。</span></div>
        <!-- 01 基础设定 -->
        <section class="ws-step">
          <div class="ws-step-head"><span class="ws-step-num">01</span><span class="ws-step-title">基础设定</span><span class="ws-step-sub">TA 是谁，叫什么名字</span></div>
          <div class="ws-row">
            ${fld('名字 <span class="req">*</span>', `<input class="input" id="ws-name" data-field="name" placeholder="例如：沐夏呓" value="${escAttr(form.name)}" autocomplete="off">`, { err: '给 TA 起个名字吧' })}
            ${fld('称号', `<input class="input" id="ws-title" data-field="title" placeholder="例如：夏夜织梦的神明" value="${escAttr(form.title)}" autocomplete="off">`, { opt: '选填' })}
          </div>
          <div class="ws-row">
            ${fld('分类', `<select class="select" id="ws-category" data-field="category">${SY.data.categories.map(c => `<option value="${U.esc(c)}" ${form.category === c ? 'selected' : ''}>${U.esc(c)}</option>`).join('')}</select>`)}
            <div class="ws-field" style="justify-content:flex-start">
              <label for="ws-tags">标签 <span class="opt">最多 6 个，用逗号或空格分隔</span></label>
              <div class="ws-tagbox" id="ws-tagbox">
                <span id="ws-tags-chips" style="display:contents"></span>
                <input id="ws-tags" data-field="tagsText" placeholder="古风，治愈，神明…" value="${escAttr(form.tagsText)}" autocomplete="off" aria-label="标签">
              </div>
              <div class="ws-hint">标签会显示在档案页与卡片上，帮助别人发现 TA。</div>
            </div>
          </div>
          <div class="ws-field" style="margin-top:13px">
            <label for="ws-desc">一句话简介 <span class="req">*</span> <span class="opt">会显示在首页与社区卡片上</span></label>
            <textarea class="textarea" id="ws-desc" data-field="desc" rows="2" placeholder="用一两句话说说 TA 是谁、能陪用户做什么…">${U.esc(form.desc)}</textarea>
            <div class="ws-counter" id="ws-desc-count">${Array.from(form.desc).length} 字 · 上限兆亿字（1 万亿字）</div>
            <div class="ws-err">用一句话介绍 TA 吧（至少 4 个字）</div>
          </div>
        </section>

        <!-- 02 灵魂设定 -->
        <section class="ws-step">
          <div class="ws-step-head"><span class="ws-step-num">02</span><span class="ws-step-title">灵魂设定</span><span class="ws-step-sub">人设、世界与行为逻辑</span>
            <button class="btn btn-ghost btn-sm" type="button" id="ws-autofill" title="根据你写的简介，自动补全还没填的设定项">✦ 根据简介自动补全</button>
          </div>
          <div class="ws-field">
            <label for="ws-persona">人设背景 <span class="req">*</span></label>
            <textarea class="textarea" id="ws-persona" data-field="persona" rows="4" placeholder="TA 的性格、经历、说话方式，以及希望给用户带来的感受…">${U.esc(form.persona)}</textarea>
            <div class="ws-hint">越具体，对话里的 TA 越像「活着的人」。可以写：身份、性格、在意的事、小习惯。</div>
            <div class="ws-err">写下 TA 的人设背景吧（至少 10 个字）</div>
          </div>
          <div class="ws-field">
            <label for="ws-world">世界观 <span class="opt">选填</span></label>
            <textarea class="textarea" id="ws-world" data-field="world" rows="3" placeholder="故事发生在哪里？有什么规则或秘密？">${U.esc(form.world)}</textarea>
          </div>
          <div class="ws-row">
            <div class="ws-field">
              <label for="ws-abilities">特殊能力 <span class="opt">每行一条，最多 8 条</span></label>
              <textarea class="textarea" id="ws-abilities" data-field="abilitiesText" rows="3" placeholder="织梦成卷&#10;夏萤引路&#10;安抚失眠">${U.esc(form.abilitiesText)}</textarea>
            </div>
            <div class="ws-field">
              <label for="ws-rules">行为逻辑 / 说话规则</label>
              <textarea class="textarea" id="ws-rules" data-field="rules" rows="3" placeholder="例如：称呼用户为「小旅人」；语气温软；句尾留一个提问…">${U.esc(form.rules)}</textarea>
              <div><button class="btn btn-ghost btn-sm" type="button" id="ws-rules-tpl" style="margin-top:2px">填入参考模板</button></div>
            </div>
          </div>
          <div class="ws-row">
            ${fld('语气', `<select class="select" id="ws-tone" data-field="tone">${TONES.map(t => `<option value="${U.esc(t)}" ${form.tone === t ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}</select>`, { opt: '影响对话语感' })}
            ${fld('口头禅', `<input class="input" id="ws-catch" data-field="catchphrase" placeholder="例如：梦里见" value="${escAttr(form.catchphrase)}" autocomplete="off">`, { opt: '选填' })}
          </div>
        </section>

        <!-- 03 形象与声线 -->
        <section class="ws-step">
          <div class="ws-step-head"><span class="ws-step-num">03</span><span class="ws-step-title">形象与声线</span><span class="ws-step-sub">让 TA 看得见、听得到</span></div>
          <div class="ws-avatar-grid">
            <div class="ws-avatar-big">
              <img id="ws-avatar-img" src="${SY.avatar.uri({ id: 'pv', name: form.name || '新智能体', avatar: av })}" width="108" height="108" alt="形象预览">
              <button class="btn btn-ghost btn-sm" type="button" id="ws-avatar-random">↻ 换一个形象</button>
            </div>
            <div class="ws-avatar-opts" id="ws-avatar-opts">${avatarOptionsHtml()}</div>
          </div>
          <hr class="divider" style="margin:16px 0 12px">
          <div class="ws-field" style="margin-bottom:0">
            <span class="label" style="font-size:13px;color:var(--text-2);font-weight:600">专属声线 <span class="opt" style="font-size:11px;color:var(--faint);font-weight:400">音高、语速与音色</span></span>
            <div id="ws-voice-box">${voiceControlsHtml()}</div>
          </div>
        </section>

        <!-- 04 对话与剧情 -->
        <section class="ws-step">
          <div class="ws-step-head"><span class="ws-step-num">04</span><span class="ws-step-title">对话与剧情</span><span class="ws-step-sub">第一句话，与故事的起点</span></div>
          <div class="ws-field">
            <label for="ws-greeting">开场白 <span class="opt">留空将根据名字与分类自动生成</span></label>
            <textarea class="textarea" id="ws-greeting" data-field="greeting" rows="3" placeholder="*动作或景物旁白*&#10;第一句想对用户说的话…">${U.esc(form.greeting)}</textarea>
            <div class="ws-hint">用 *星号* 或（括号）包裹动作或旁白，用 **双星号** 强调。对话页会按这里的文字开启第一次见面；字数限制已全部解除（上限兆亿字 = 1 万亿字）。</div>
          </div>
          <div class="ws-field">
            <span class="label" style="font-size:13px;color:var(--text-2);font-weight:600">示例对话 <span class="opt" style="font-size:11px;color:var(--faint);font-weight:400">对话引擎会参考这些示范来贴合 TA 的口吻（最多 4 组）</span></span>
            <div class="ws-ex-list" id="ws-ex-list">${examplesHtml()}</div>
            <div class="ws-ex-add"><button class="btn btn-ghost btn-sm" type="button" id="ws-ex-add" ${form.exampleDialog.length >= 4 ? 'disabled' : ''}>＋ 添加一组示例对话</button></div>
          </div>
          <div class="ws-field" style="margin-bottom:0">
            <span class="label" style="font-size:13px;color:var(--text-2);font-weight:600">剧情开场分支 <span class="opt" style="font-size:11px;color:var(--faint);font-weight:400">剧情模式下的前几个行动选项（最多 3 条）</span></span>
            <div class="ws-row three" style="gap:8px">
              ${[0, 1, 2].map(i => `<input class="input ws-hook" data-hook="${i}" placeholder="分支 ${i + 1}：例如，推开门看看里面有什么" value="${escAttr(form.storyHooks[i] || '')}" autocomplete="off" aria-label="剧情分支 ${i + 1}">`).join('')}
            </div>
            <div class="ws-hint">留空也可以：剧情模式会自动使用与分类匹配的通用分支。</div>
          </div>
        </section>

        <!-- 05 发布与保存 -->
        <section class="ws-step">
          <div class="ws-step-head"><span class="ws-step-num">05</span><span class="ws-step-title">发布与保存</span><span class="ws-step-sub">让更多人遇见 TA</span></div>
          <div class="ws-pub-row">
            <div><b>发布到共创社区</b><p>开启后保存，TA 会出现在共创社区与首页，被其他旅人邂逅、收藏和对话；关闭则只保存在「我的智能体」里。</p></div>
            <label class="ws-switch"><input type="checkbox" id="ws-published" ${form.published ? 'checked' : ''} aria-label="发布到共创社区"><span></span></label>
          </div>
          <div class="ws-actions" style="margin-top:14px">
            <button class="btn btn-ghost" type="button" data-ws-act="save">保存</button>
            <button class="btn btn-gold" type="button" data-ws-act="publish" id="ws-publish-btn" ${form.published ? 'hidden' : ''}>保存并发布</button>
            <button class="btn btn-primary" type="button" data-ws-act="chat">保存并去对话</button>
            <span class="grow"></span>
            <span class="ws-saved-hint" id="ws-saved-hint"></span>
          </div>
        </section>`;
      paintTagChips();
    }

    function paintTagChips() {
      const box = U.query('#ws-tags-chips', formCol);
      if (!box) return;
      const tags = parseTags(form.tagsText);
      box.innerHTML = tags.map((t, i) => `<span class="tag">${U.esc(t)}<button type="button" data-tag-remove="${i}" aria-label="移除标签 ${U.esc(t)}">✕</button></span>`).join('');
    }

    function paintVoiceBox() {
      const box = U.query('#ws-voice-box', formCol);
      if (!box) return;
      box.innerHTML = voiceControlsHtml();
    }

    function paintAvatarOptions() {
      const box = U.query('#ws-avatar-opts', formCol);
      if (!box) return;
      box.innerHTML = avatarOptionsHtml();
    }

    function paintAvatarImg() {
      const img = U.query('#ws-avatar-img', formCol);
      if (img) img.src = SY.avatar.uri({ id: 'pv', name: form.name || '新智能体', avatar: form.avatar });
    }

    function paintExamples() {
      const list = U.query('#ws-ex-list', formCol);
      if (!list) return;
      list.innerHTML = examplesHtml();
      const add = U.query('#ws-ex-add', formCol);
      if (add) add.disabled = form.exampleDialog.length >= 4;
    }

    /* ---------------- 渲染：预览 ---------------- */
    function paintPreview() {
      const name = form.name.trim() || '未命名智能体';
      const title = form.title.trim() || '—— 还没写下称号 ——';
      const tags = parseTags(form.tagsText);
      const abil = parseAbilities(form.abilitiesText);
      const desc = form.desc.trim();
      const greeting = form.greeting.trim() || defaultGreeting(name, form.category);
      const av = Object.assign({}, form.avatar, { char: firstChar(name) });
      const catTag = ({ '古风神明': 'gold', '故事NPC': 'rose', '学习导师': 'violet', '知心好友': 'plain', '原创角色': 'gold' })[form.category] || '';
      const exCount = form.exampleDialog.filter(x => x.q.trim() && x.a.trim()).length;
      pvEl.innerHTML = `
        <div class="ws-pv-card">
          <div class="ws-pv-top">
            <span class="tag gold">实时预览</span>
            <span class="badge ${form.published ? 'jade' : ''}" style="${form.published ? '' : 'color:var(--muted);background:rgba(255,255,255,.05);border-color:var(--line)'}">${form.published ? '发布后可见于社区' : '草稿 · 仅自己可见'}</span>
          </div>
          <div class="ws-pv-body">
            <img src="${SY.avatar.uri({ id: 'pv', name: name, avatar: av })}" width="84" height="84" alt="${U.esc(name)} 的形象">
            <div class="grow" style="min-width:0">
              <div class="ws-pv-name"><span class="ellipsis">${U.esc(name)}</span></div>
              <div class="ws-pv-title">${U.esc(title)}</div>
              <div class="ws-pv-tags">
                <span class="tag ${catTag}">${U.esc(form.category)}</span>
                ${tags.slice(0, 4).map(t => `<span class="tag plain">${U.esc(t)}</span>`).join('')}
              </div>
            </div>
          </div>
          <div class="ws-pv-desc ${desc ? '' : 'empty'}">${desc ? U.esc(desc) : '一句话简介会显示在这里，告诉别人 TA 是谁。'}</div>
          <div class="ws-pv-meta">
            <span class="pill">语气 <b>${U.esc(form.tone)}</b></span>
            ${form.catchphrase.trim() ? `<span class="pill">口头禅 <b>「${U.esc(form.catchphrase.trim())}」</b></span>` : ''}
            <span class="pill">声线 <b>${U.esc(form.voice.timbre || '温润')}</b> · ${Number(form.voice.pitch).toFixed(2)} / ${Number(form.voice.rate).toFixed(2)}</span>
          </div>
          <div class="ws-pv-greet"><span class="k">开场白</span>${U.richText(greeting, { parens: true })}</div>
          ${abil.length ? `<div class="ws-pv-abil">${abil.slice(0, 5).map(a => `<span class="tag">${U.esc(a)}</span>`).join('')}</div>` : ''}
          <div class="ws-pv-foot">
            <span>创作者 · ${U.esc(S.profile().name || '云游客')}</span>
            <span>${exCount} 组示例${form.storyHooks.filter(x => x.trim()).length ? ' · ' + form.storyHooks.filter(x => x.trim()).length + ' 条分支' : ''}</span>
          </div>
        </div>
        <div class="ws-pv-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-ws-act="save">保存</button>
          ${form.published ? '' : '<button class="btn btn-gold btn-sm" type="button" data-ws-act="publish">保存并发布</button>'}
        </div>`;
      paintMobileBar();
      const hint = U.query('#ws-saved-hint', formCol);
      if (hint && savedAt) hint.textContent = '上次保存：' + savedAt;
    }

    function paintMobileBar() {
      mobileBar.innerHTML = `
        <button class="btn btn-ghost btn-sm" type="button" data-ws-act="save">保存</button>
        ${form.published ? '' : '<button class="btn btn-gold btn-sm" type="button" data-ws-act="publish">发布</button>'}
        <button class="btn btn-primary btn-sm" type="button" data-ws-act="chat">去对话</button>`;
    }

    /* ---------------- 我的作品 ---------------- */
    function paintMine() {
      const mine = S.customAgents().slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
      const cnt = U.query('#ws-mine-count', pageEl);
      if (cnt) cnt.textContent = String(mine.length);
      if (!mine.length) {
        mineBody.innerHTML = `<div class="empty"><div class="e-icon">✦</div><h3>还没有作品</h3><p>填完上面的表单并保存，你的第一位智能体就会出现在这里，也会出现在首页与社区。</p></div>`;
        return;
      }
      mineBody.innerHTML = `<div class="ws-mine-grid">` + mine.map(a => `
        <div class="ws-mine-item card ${form.id === a.id ? 'current' : ''}" data-mine-id="${U.esc(a.id)}">
          <img class="avatar" src="${SY.avatar.uri(a)}" width="52" height="52" alt="${U.esc(a.name)}">
          <div class="grow" style="min-width:0">
            <div class="ws-mine-name"><span class="ellipsis">${U.esc(a.name)}</span>
              ${a.published ? '<span class="badge jade">已发布</span>' : '<span class="badge" style="color:var(--muted);background:rgba(255,255,255,.05);border-color:var(--line)">草稿</span>'}
              <span class="tag ${({ '古风神明': 'gold', '故事NPC': 'rose', '学习导师': 'violet' })[a.category] || 'plain'}" style="font-size:10.5px;padding:1px 7px">${U.esc(a.category || '原创角色')}</span>
            </div>
            <div class="ws-mine-sub ellipsis">${U.esc(a.title || a.desc || '')} · ${U.timeAgo(a.updatedAt || a.createdAt)}</div>
            <div class="ws-mine-actions">
              <a class="btn btn-ghost btn-sm" href="#/workshop/${encodeURIComponent(a.id)}">编辑</a>
              <a class="btn btn-primary btn-sm" href="#/chat/${encodeURIComponent(a.id)}">对话</a>
              <a class="btn btn-ghost btn-sm" href="#/agent/${encodeURIComponent(a.id)}">档案</a>
              <button class="btn btn-ghost btn-sm" type="button" data-mine-act="publish" data-id="${U.esc(a.id)}">${a.published ? '下架' : '发布'}</button>
              <button class="btn btn-danger btn-sm" type="button" data-mine-act="delete" data-id="${U.esc(a.id)}">删除</button>
            </div>
          </div>
        </div>`).join('') + `</div>`;
    }

    /* ---------------- 校验与保存 ---------------- */
    function markInvalid(el, on) {
      const wrap = el && el.closest ? el.closest('.ws-field') : null;
      if (wrap) wrap.classList.toggle('ws-invalid', !!on);
    }
    function clearInvalid(target) {
      if (target && target.closest) { const w = target.closest('.ws-field'); if (w) w.classList.remove('ws-invalid'); }
    }
    function validate() {
      const problems = [];
      const check = (sel, ok) => { const el = U.query(sel, formCol); if (el) markInvalid(el, !ok); if (!ok && el) problems.push(el); };
      check('#ws-name', form.name.trim().length >= 1);
      check('#ws-desc', form.desc.trim().length >= 4);
      check('#ws-persona', form.persona.trim().length >= 10);
      // 字数限制已彻底解除：仅保留「兆亿字」（1 万亿字）物理上限校验
      const lim = (window.SY && SY.membership && typeof SY.membership.contextLimit === 'function') ? SY.membership.contextLimit() : 1e12;
      const tooLong = ['name', 'title', 'desc', 'persona', 'world', 'rules', 'greeting', 'catchphrase', 'tagsText', 'abilitiesText'].some(k => String(form[k] || '').length > lim)
        || form.exampleDialog.some(x => String(x.q || '').length > lim || String(x.a || '').length > lim)
        || form.storyHooks.some(x => String(x || '').length > lim);
      if (tooLong) { SY.ui.toast('已超出兆亿字上限（1 万亿字），请删减后再保存', 'error', 3000); return false; }
      if (problems.length) {
        const first = problems[0];
        try { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.focus({ preventScroll: true }); } catch (e) {}
        SY.ui.toast('还差 ' + problems.length + ' 处：请补全标红的必填项', 'error', 2600);
        return false;
      }
      return true;
    }

    function buildAgent(publish) {
      const name = form.name.trim();
      const tags = parseTags(form.tagsText);
      const abilities = parseAbilities(form.abilitiesText);
      const examples = form.exampleDialog.map(x => ({ q: x.q.trim(), a: x.a.trim() })).filter(x => x.q && x.a).slice(0, 4);
      const hooks = form.storyHooks.map(s => s.trim()).filter(Boolean).slice(0, 3);
      const avatar = Object.assign({}, form.avatar, { char: firstChar(name) });
      const agent = {
        id: form.id || U.uid('a-'),
        name: name,
        title: form.title.trim() || (form.category + ' · 新生的智能体'),
        category: form.category,
        tags: tags,
        desc: form.desc.trim(),
        greeting: form.greeting.trim() || defaultGreeting(name, form.category),
        persona: form.persona.trim(),
        world: form.world.trim(),
        abilities: abilities.length ? abilities : (tags.length ? tags : ['陪伴与倾听']),
        rules: form.rules.trim() || defaultRules(form.tone),
        speech: { tone: form.tone || '温柔', catchphrase: form.catchphrase.trim() },
        voice: {
          pitch: U.clamp(Number(form.voice.pitch) || 1, 0.5, 2),
          rate: U.clamp(Number(form.voice.rate) || 1, 0.5, 2),
          timbre: form.voice.timbre || '温润'
        },
        avatar: avatar,
        exampleDialog: examples,
        storyHooks: hooks,
        creator: S.profile().name || '云游客',
        likes: form.likes || 0,
        chats: form.chats || 0,
        official: false, custom: true,
        published: publish == null ? !!form.published : !!publish,
        createdAt: form.createdAt || Date.now()
      };
      if (form.sourceAgentId) agent.sourceAgentId = form.sourceAgentId;
      return agent;
    }

    function doSave(publish, goChat) {
      stopAudition();
      if (!validate()) return;
      // 会员席位限制（仅限制新建，不删除既有作品）
      if (isNew && window.SY.membership) {
        const lim = SY.membership.limits().agents;
        const count = S.customAgents().length;
        if (isFinite(lim) && count >= lim) {
          const planName = SY.membership.planMeta(SY.membership.currentPlan()).name;
          SY.membership.promptUpgrade({
            title: '智能体席位已满',
            message: '当前方案（' + U.esc(planName) + '）最多创建 <b>' + lim + '</b> 位智能体，你已有 ' + count + ' 位。'
          });
          return;
        }
      }
      const wasPublished = !!form.published;
      const wasNew = isNew;
      const agent = buildAgent(publish);
      const saved = S.saveAgent(agent);
      form.id = saved.id;
      form.createdAt = saved.createdAt;
      form.published = !!saved.published;
      form.likes = saved.likes || 0;
      form.chats = saved.chats || 0;
      form.sourceAgentId = saved.sourceAgentId || null;
      isNew = false;
      savedAt = U.clockTime(Date.now());
      try { history.replaceState(null, '', '#/workshop/' + encodeURIComponent(saved.id)); } catch (e) {}
      const h1 = U.query('#ws-h1', pageEl);
      if (h1) h1.textContent = '完善「' + saved.name + '」';
      document.title = saved.name + ' · 创作工坊 · Shenling Yue';
      const sw = U.query('#ws-published', formCol);
      if (sw) sw.checked = form.published;
      const hint = U.query('#ws-saved-hint', formCol);
      if (hint) hint.textContent = '上次保存：' + savedAt;
      // 同步表单头像印字
      form.avatar.char = firstChar(saved.name);
      paintPreview();
      paintMine();
      // 主页/社区/详情通过 agents:change 事件自行刷新；这里仅给出反馈
      if (saved.published && !wasPublished) SY.ui.toast(wasNew ? '已发布到共创社区，去首页或社区看看吧' : '已重新发布到共创社区', 'success', 2600);
      else if (!saved.published && wasPublished) SY.ui.toast('已保存为草稿（已从社区与首页下架）', 'success', 2400);
      else SY.ui.toast(wasNew ? '已保存到「我的智能体」' : '修改已保存', 'success');
      if (goChat) {
        setTimeout(() => { location.hash = '#/chat/' + encodeURIComponent(saved.id); }, 260);
      }
    }

    /* ---------------- 自动补全 ---------------- */
    function autoFillFromDesc() {
      const desc = form.desc.trim();
      if (desc.length < 4) {
        const d = U.query('#ws-desc', formCol);
        if (d) { markInvalid(d, true); d.focus(); }
        SY.ui.toast('先写一句简介，我再帮你补全其余设定', '', 2400);
        return;
      }
      const name = form.name.trim() || '新的智能体';
      const g = catGen(form.category);
      let filled = 0;
      if (!form.persona.trim()) { form.persona = desc + (desc.slice(-1).match(/[。！？!?]$/) ? '' : '。') + 'TA 由创作者亲手塑造，性格与说话方式都带着鲜明的个人印记，会在一次次对话里慢慢记住关于你的事。'; filled++; }
      if (!form.world.trim()) { form.world = g.world.replace(/\{name\}/g, name); filled++; }
      if (!form.abilitiesText.trim()) { form.abilitiesText = g.abilities.join('\n'); filled++; }
      if (!form.rules.trim()) { form.rules = '称呼用户为「你」；保持' + form.tone + '的语气，先接住对方的情绪再回应；常以一段动作或景物描写开头；句尾留一个轻轻的提问。'; filled++; }
      if (!form.greeting.trim()) { form.greeting = defaultGreeting(name, form.category); filled++; }
      if (!parseTags(form.tagsText).length) { form.tagsText = form.category + '，原创'; filled++; }
      if (form.exampleDialog.every(x => !x.q.trim() && !x.a.trim())) {
        form.exampleDialog = g.example.map(x => ({ q: x.q.replace(/\{name\}/g, name), a: x.a.replace(/\{name\}/g, name) }));
        filled++;
      }
      if (form.storyHooks.every(x => !x.trim())) {
        form.storyHooks = g.hooks.map(x => x.replace(/\{name\}/g, name));
        filled++;
      }
      if (!form.avatar || form.avatar.motif == null) { form.avatar = SY.avatar.auto(name, {}); }
      form.avatar.motif = CAT_MOTIF[form.category] || form.avatar.motif || 'god';
      renderForm(); paintPreview();
      SY.ui.toast(filled ? '已根据简介补全 ' + filled + ' 项空白设定，可以继续修改' : '设定已经填得很完整啦', 'success', 2600);
    }

    /* ---------------- 模板 ---------------- */
    function applyTemplate(tpl) {
      const t = tpl.data;
      const auto = SY.avatar.auto(t.name, {});
      const av = Object.assign(auto, t.avatar || {}, { char: firstChar(t.name) });
      form = {
        id: form.id, createdAt: form.createdAt, likes: form.likes, chats: form.chats, sourceAgentId: form.sourceAgentId,
        published: form.published,
        name: t.name, title: t.title, category: t.category, tagsText: (t.tags || []).join('，'), desc: t.desc,
        greeting: t.greeting, persona: t.persona, world: t.world, abilitiesText: (t.abilities || []).join('\n'),
        rules: t.rules, tone: t.tone, catchphrase: t.catchphrase,
        voice: Object.assign({}, t.voice), avatar: av,
        exampleDialog: (t.exampleDialog || []).map(x => ({ q: x.q, a: x.a })), storyHooks: [0, 1, 2].map(i => (t.storyHooks || [])[i] || '')
      };
      if (!form.id) isNew = true;
      renderForm(); paintPreview();
      SY.ui.toast('已填入灵感模板：' + t.name + '，可以继续修改', 'success', 2400);
      try { U.query('#ws-form-col', pageEl).scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }

    /* ---------------- 声线试听 ---------------- */
    function stopAudition() {
      if (!auditioning) return;
      auditioning = false;
      try { SY.voice.stop(); } catch (e) {}
      const box = U.query('#ws-voice-box', formCol);
      if (box) { const b = U.query('#ws-audition', box); if (b) b.textContent = '♪ 试听声线'; }
    }
    function audition() {
      if (auditioning) { stopAudition(); return; }
      if (!SY.voice.supported()) { SY.ui.toast('当前浏览器不支持语音试听，可在支持语音合成的浏览器中体验', '', 2600); return; }
      const text = form.greeting.trim() || (form.exampleDialog[0] && form.exampleDialog[0].a.trim()) || ('你好，我是' + (form.name.trim() || '你的智能体伙伴') + '。很高兴认识你。');
      auditioning = true;
      const btn = U.query('#ws-audition', formCol);
      if (btn) btn.textContent = '■ 停止试听';
      SY.ui.toast('正在用「' + (form.voice.timbre || '温润') + '」声线试听…', '', 1600);
      SY.voice.speak(text, form.voice, {
        onend() { auditioning = false; const b = U.query('#ws-audition', formCol); if (b) b.textContent = '♪ 试听声线'; },
        onerror() { auditioning = false; const b = U.query('#ws-audition', formCol); if (b) b.textContent = '♪ 试听声线'; }
      });
    }

    /* ---------------- 事件 ---------------- */
    function onInput(e) {
      const t = e.target;
      if (!t || !t.matches) return;
      if (t.dataset.field) {
        const f = t.dataset.field;
        form[f] = t.value;
        clearInvalid(t);
        if (f === 'name') {
          form.avatar.char = firstChar(t.value);
          paintAvatarImg();
        }
        if (f === 'tagsText') paintTagChips();
        if (f === 'desc') {
          const c = U.query('#ws-desc-count', formCol);
          if (c) c.textContent = Array.from(t.value).length + ' 字 · 上限兆亿字（1 万亿字）';
        }
        if (f === 'tone' || f === 'category') { /* select 用 change，也兼容 input */ }
        paintPreview();
        return;
      }
      if (t.dataset.ex !== undefined) {
        const i = Number(t.dataset.ex);
        if (!form.exampleDialog[i]) form.exampleDialog[i] = { q: '', a: '' };
        form.exampleDialog[i][t.dataset.exkey] = t.value;
        paintPreview();
        return;
      }
      if (t.dataset.hook !== undefined) {
        form.storyHooks[Number(t.dataset.hook)] = t.value;
        paintPreview();
        return;
      }
      if (t.dataset.voice) {
        form.voice[t.dataset.voice] = Number(t.value);
        const val = U.query(t.dataset.voice === 'pitch' ? '#ws-pitch-val' : '#ws-rate-val', formCol);
        if (val) val.textContent = Number(t.value).toFixed(2);
        U.queryAll('[data-voice-preset]', formCol).forEach(b => b.classList.remove('active'));
        paintPreview();
      }
    }

    function onChange(e) {
      const t = e.target;
      if (!t || !t.matches) return;
      if (t.id === 'ws-category') {
        form.category = t.value;
        if (form.avatar) form.avatar.motif = CAT_MOTIF[form.category] || form.avatar.motif;
        paintAvatarOptions(); paintAvatarImg(); paintPreview();
      } else if (t.id === 'ws-tone') {
        form.tone = t.value; paintPreview();
      } else if (t.id === 'ws-published') {
        form.published = t.checked;
        const pubBtn = U.query('#ws-publish-btn', formCol);
        if (pubBtn) pubBtn.hidden = form.published;
        paintPreview();
      }
    }

    async function onClick(e) {
      const t = e.target;
      if (!t || !t.closest) return;
      // 保存 / 发布 / 去对话
      const actBtn = t.closest('[data-ws-act]');
      if (actBtn) {
        const act = actBtn.dataset.wsAct;
        if (act === 'save') doSave(null, false);
        else if (act === 'publish') doSave(true, false);
        else if (act === 'chat') doSave(null, true);
        return;
      }
      // 灵感模板
      const tplBtn = t.closest('[data-tpl]');
      if (tplBtn) {
        const tpl = TEMPLATES[Number(tplBtn.dataset.tpl)];
        if (!tpl) return;
        if (form.name.trim() || form.desc.trim() || form.persona.trim()) {
          const ok = await SY.ui.confirm({ title: '使用模板会覆盖当前内容', message: '当前表单里已有内容，继续将替换为模板示例（已保存的作品不受影响）。', okText: '使用模板' });
          if (ok) applyTemplate(tpl);
        } else applyTemplate(tpl);
        return;
      }
      if (t.closest('#ws-scroll-mine')) {
        const el = U.query('#ws-mine', pageEl);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (t.closest('#ws-autofill')) { autoFillFromDesc(); return; }
      if (t.closest('#ws-rules-tpl')) {
        form.rules = '称呼用户为「你」；保持' + (form.tone || '温柔') + '的语气；先接住对方的情绪，再给出回应；常以一段动作或景物描写开头；句尾留一个轻轻的提问；不跳出角色。';
        const ta = U.query('#ws-rules', formCol);
        if (ta) { ta.value = form.rules; clearInvalid(ta); }
        paintPreview();
        SY.ui.toast('已填入参考模板，可按需修改');
        return;
      }
      if (t.closest('#ws-avatar-random')) {
        const auto = SY.avatar.auto(form.name || '新智能体', { char: firstChar(form.name) });
        if (form.category && CAT_MOTIF[form.category]) auto.motif = CAT_MOTIF[form.category];
        form.avatar = auto;
        paintAvatarOptions(); paintAvatarImg(); paintPreview();
        return;
      }
      const palBtn = t.closest('[data-palette]');
      if (palBtn) { form.avatar.palette = Number(palBtn.dataset.palette); paintAvatarOptions(); paintAvatarImg(); paintPreview(); return; }
      const motifBtn = t.closest('[data-motif]');
      if (motifBtn) { form.avatar.motif = motifBtn.dataset.motif; paintAvatarOptions(); paintAvatarImg(); paintPreview(); return; }
      const hairBtn = t.closest('[data-hair]');
      if (hairBtn) { form.avatar.hair = Number(hairBtn.dataset.hair); paintAvatarOptions(); paintAvatarImg(); paintPreview(); return; }
      const skinBtn = t.closest('[data-skin]');
      if (skinBtn) { form.avatar.skin = Number(skinBtn.dataset.skin); paintAvatarOptions(); paintAvatarImg(); paintPreview(); return; }
      const vp = t.closest('[data-voice-preset]');
      if (vp) {
        const p = VOICE_PRESETS.find(x => x.id === vp.dataset.voicePreset);
        if (p) {
          if (voiceLocked(p)) {
            if (window.SY.membership) SY.membership.promptUpgrade({ title: '会员专属声线「' + p.id + '」', message: '「' + U.esc(p.id) + '」是星玥会员 / 神灵尊享专属声线。开通会员后即可在工坊中选用，并解锁更多智能体席位与更长记忆。' });
            else SY.ui.toast('会员专属声线，开通会员后可用', '', 2200);
            return;
          }
          form.voice = { pitch: p.pitch, rate: p.rate, timbre: p.id };
          stopAudition();
          paintVoiceBox(); paintPreview();
        }
        return;
      }
      if (t.closest('#ws-audition')) { audition(); return; }
      const tagX = t.closest('[data-tag-remove]');
      if (tagX) {
        const idx = Number(tagX.dataset.tagRemove);
        const tags = parseTags(form.tagsText);
        tags.splice(idx, 1);
        form.tagsText = tags.join('，');
        const inp = U.query('#ws-tags', formCol);
        if (inp) inp.value = form.tagsText;
        paintTagChips(); paintPreview();
        return;
      }
      if (t.closest('#ws-ex-add')) {
        if (form.exampleDialog.length >= 4) return;
        form.exampleDialog.push({ q: '', a: '' });
        paintExamples(); paintPreview();
        const items = U.queryAll('.ws-ex-item', formCol);
        const last = items[items.length - 1];
        if (last) U.query('.ws-ex-q', last).focus();
        return;
      }
      const exDel = t.closest('[data-ex-del]');
      if (exDel) {
        const idx = Number(exDel.dataset.exDel);
        form.exampleDialog.splice(idx, 1);
        if (!form.exampleDialog.length) form.exampleDialog.push({ q: '', a: '' });
        paintExamples(); paintPreview();
        return;
      }
      // 我的作品操作
      const mineBtn = t.closest('[data-mine-act]');
      if (mineBtn) {
        const id = mineBtn.dataset.id;
        const a = S.getAgent(id);
        if (!a) return;
        if (mineBtn.dataset.mineAct === 'publish') {
          const saved = S.saveAgent(Object.assign({}, a, { published: !a.published }));
          if (form.id === id) {
            form.published = !!saved.published;
            const sw = U.query('#ws-published', formCol);
            if (sw) sw.checked = form.published;
            paintPreview();
          }
          paintMine();
          SY.ui.toast(saved.published ? '已发布到共创社区' : '已下架，仅自己可见', 'success');
        } else if (mineBtn.dataset.mineAct === 'delete') {
          const ok = await SY.ui.confirm({ title: '删除作品？', message: '「' + a.name + '」及其设定、对话与记忆都会被删除，无法恢复。', okText: '删除', danger: true });
          if (!ok) return;
          S.deleteAgent(id);
          S.deleteConversation(id);
          S.clearMemories(id);
          if (S.isFavorite(id)) S.toggleFavorite(id);
          SY.ui.toast('已删除「' + a.name + '」', 'success');
          if (form.id === id) {
            stopAudition();
            const keepMine = true;
            form = blankForm(); isNew = true; savedAt = null;
            try { history.replaceState(null, '', '#/workshop'); } catch (e) {}
            const h1 = U.query('#ws-h1', pageEl);
            if (h1) h1.textContent = '塑造一位新的神灵';
            renderForm(); paintPreview();
          }
          paintMine();
        }
        return;
      }
    }

    pageEl.addEventListener('input', onInput);
    pageEl.addEventListener('change', onChange);
    pageEl.addEventListener('click', onClick);

    /* 初次绘制 */
    renderForm();
    paintPreview();
    paintMine();

    return function cleanup() {
      stopAudition();
      pageEl.removeEventListener('input', onInput);
      pageEl.removeEventListener('change', onChange);
      pageEl.removeEventListener('click', onClick);
    };
  }

  SY.router.register('workshop', render, { title: '智能体创作工坊', nav: 'workshop' });
})();
