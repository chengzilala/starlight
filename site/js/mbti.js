// MBTI 十六型星图数据：每型独立配色、弧形题字、星图档案、认知功能与亮星坐标
// 数据为编辑手写，纯前端离线，无任何网络请求。
// palette 字段与 config.js / scene.js 的主题结构保持一致。

const p = (sceneBg, bgTop, bgMid, bgBot, accent, titleGlow, treeColors, seaCrest, seaMid, seaDeep, ribbonColor, starTint) => ({
  sceneBg, bgTop, bgMid, bgBot, accent, titleGlow, treeColors, seaCrest, seaMid, seaDeep, ribbonColor, starTint,
});

// 四象彩蛋（2026-12-17 自动匹配，待人工核对）：四群 ↔ 青龙 / 朱雀 / 白虎 / 玄武
export const MBTI_GROUPS = [
  { key: 'analyst', name: '分析家', en: 'Analysts', code: 'NT', tag: '理性的远见者', accent: '#b9a2ff', siXiang: '青龙', siXiangEn: 'Azure Dragon', dir: '东', element: '木' },
  { key: 'diplomat', name: '外交家', en: 'Diplomats', code: 'NF', tag: '共情的理想者', accent: '#8ee8cf', siXiang: '朱雀', siXiangEn: 'Vermilion Bird', dir: '南', element: '火' },
  { key: 'sentinel', name: '守护者', en: 'Sentinels', code: 'SJ', tag: '可靠的秩序者', accent: '#9cc4e8', siXiang: '白虎', siXiangEn: 'White Tiger', dir: '西', element: '金' },
  { key: 'explorer', name: '探索家', en: 'Explorers', code: 'SP', tag: '当下的体验者', accent: '#ffd27a', siXiang: '玄武', siXiangEn: 'Black Tortoise', dir: '北', element: '水' },
];

export const MBTI_TYPES = [
  // ───────────── 分析家 NT ─────────────
  {
    code: 'INTJ', group: 'analyst', name: '建筑师', en: 'Architect',
    arc: '满目星河', motto: '眼里有星河，心里有坐标', tagline: 'A GALAXY IN EVERY GAZE',
    star: 'M31 ANDROMEDA · RA 00h42m44s · DEC +41°16′', to: '满目星河',
    palette: p('#07041c', '#050318', '#1b1046', '#03020c', '#b9a2ff', 'rgba(164, 132, 255, 0.62)',
      ['#f3edff', '#cfbcff', '#a98cff', '#8a6bf5', '#ffffff', '#dccfff', '#9c7dff'],
      '#f1e8ff', '#8f72f2', '#2c1b6b', '#ece3ff', '#e4d8ff'),
    funcs: [
      ['Ni', '内倾直觉 · 先看见形状，再走进夜里'],
      ['Te', '外倾思考 · 把星河拆成落地的坐标'],
      ['Fi', '内倾情感 · 不声张，却自有引力'],
      ['Se', '外倾感觉 · 偶尔抬头，接住此刻的光'],
    ],
    letters: [['I', '独立'], ['N', '远见'], ['T', '理性'], ['J', '笃定']],
  },
  {
    code: 'INTP', group: 'analyst', name: '逻辑学家', en: 'Logician',
    arc: '星轨推演', motto: '把宇宙拆开看，再装回心里', tagline: 'EVERY STAR IS A WHY',
    star: 'M42 ORION · RA 05h35m17s · DEC −05°23′', to: '',
    palette: p('#05081c', '#04071a', '#131c4a', '#02030c', '#9fb6ff', 'rgba(140, 170, 255, 0.60)',
      ['#f0f4ff', '#c3d2ff', '#9fb6ff', '#7d99f5', '#ffffff', '#d6e1ff', '#8ea9ff'],
      '#e6eeff', '#7d99f0', '#1f2f72', '#dfe8ff', '#dbe5ff'),
    funcs: [
      ['Ti', '内倾思考 · 追着“为什么”一路拆解'],
      ['Ne', '外倾直觉 · 在岔路口同时点亮多条星轨'],
      ['Si', '内倾感觉 · 记得每颗星最初的位置'],
      ['Fe', '外倾情感 · 笨拙地，把温柔说给懂的人'],
    ],
    letters: [['I', '独处'], ['N', '想象'], ['T', '求真'], ['P', '开放']],
  },
  {
    code: 'ENTJ', group: 'analyst', name: '指挥官', en: 'Commander',
    arc: '星河领航', motto: '看见终点，就把路铺到脚下', tagline: 'COMMAND THE CONSTELLATIONS',
    star: 'SIRIUS · RA 06h45m09s · DEC −16°43′', to: '',
    palette: p('#0b0520', '#080418', '#2a1052', '#04020b', '#d3a5ff', 'rgba(200, 140, 255, 0.60)',
      ['#f7efff', '#e0c2ff', '#c996ff', '#ae74ff', '#ffe8c4', '#e8cfff', '#bd8cff'],
      '#f3e6ff', '#a678f5', '#3a1d78', '#ecd8ff', '#f0dcff'),
    funcs: [
      ['Te', '外倾思考 · 先搭骨架，再让群星就位'],
      ['Ni', '内倾直觉 · 一眼看穿远方的格局'],
      ['Se', '外倾感觉 · 说走就走，把判断落成行动'],
      ['Fi', '内倾情感 · 锋芒之下，有自己的笃信'],
    ],
    letters: [['E', '号召'], ['N', '远见'], ['T', '理性'], ['J', '决断']],
  },
  {
    code: 'ENTP', group: 'analyst', name: '辩论家', en: 'Debater',
    arc: '星火思辨', motto: '一个念头，点亮一片新星系', tagline: 'WHAT IF THE STARS COULD TALK',
    star: 'M13 HERCULES · RA 16h41m41s · DEC +36°28′', to: '',
    palette: p('#060520', '#05041a', '#1a0f4f', '#02020c', '#b7a0ff', 'rgba(160, 130, 255, 0.60)',
      ['#eef4ff', '#c9d4ff', '#c2a3ff', '#8fb8ff', '#ffffff', '#d9ccff', '#7fe6ff'],
      '#e9f2ff', '#8f8ff5', '#2a1b70', '#d8e2ff', '#cfe6ff'),
    funcs: [
      ['Ne', '外倾直觉 · 脑内同时炸开十朵星云'],
      ['Ti', '内倾思考 · 拆逻辑漏洞，比拆礼物还快'],
      ['Fe', '外倾情感 · 擅长把气氛点亮成星空'],
      ['Si', '内倾感觉 · 细节偶尔掉线，却记得旧星光'],
    ],
    letters: [['E', '机敏'], ['N', '脑洞'], ['T', '思辨'], ['P', '变通']],
  },
  // ───────────── 外交家 NF ─────────────
  {
    code: 'INFJ', group: 'diplomat', name: '提倡者', en: 'Advocate',
    arc: '静海明灯', motto: '看得见暗处，也愿意点一盏灯', tagline: 'A LIGHT BEYOND THE TIDE',
    star: 'VEGA · RA 18h36m56s · DEC +38°47′', to: '',
    palette: p('#041410', '#03120e', '#0c2f2b', '#020806', '#8ee8cf', 'rgba(110, 230, 196, 0.58)',
      ['#effffa', '#b8f5e4', '#8ee8cf', '#63d6b8', '#ffffff', '#d4fff2', '#7fe6c0'],
      '#d9fff5', '#5fd3b5', '#124f45', '#c9f7e9', '#c9fff0'),
    funcs: [
      ['Ni', '内倾直觉 · 静水深流里，先看见答案'],
      ['Fe', '外倾情感 · 把别人的情绪放进心里'],
      ['Ti', '内倾思考 · 用内在逻辑校准方向'],
      ['Se', '外倾感觉 · 偶尔走进人间烟火，补满电量'],
    ],
    letters: [['I', '内省'], ['N', '洞察'], ['F', '共情'], ['J', '坚定']],
  },
  {
    code: 'INFP', group: 'diplomat', name: '调停者', en: 'Mediator',
    arc: '星夜诗行', motto: '心里藏着一片不熄的星河', tagline: 'A POEM WRITTEN IN STARLIGHT',
    star: 'M45 PLEIADES · RA 03h47m24s · DEC +24°07′', to: '',
    palette: p('#06100f', '#06100e', '#12322c', '#030807', '#a9f0cf', 'rgba(150, 235, 200, 0.55)',
      ['#f4fff9', '#c8f7de', '#a9f0cf', '#86dfb6', '#ffe0ee', '#e0fff0', '#9ae8c4'],
      '#e6fff4', '#7ad3b0', '#1c5145', '#d2f7e4', '#ffdceb'),
    funcs: [
      ['Fi', '内倾情感 · 心里有一杆只属于自己的秤'],
      ['Ne', '外倾直觉 · 在星野里收集一万种可能'],
      ['Si', '内倾感觉 · 把温柔细节折进记忆'],
      ['Te', '外倾思考 · 关键时刻，也能把梦落地'],
    ],
    letters: [['I', '内敛'], ['N', '理想'], ['F', '真诚'], ['P', '自在']],
  },
  {
    code: 'ENFJ', group: 'diplomat', name: '主人公', en: 'Protagonist',
    arc: '星河晨曦', motto: '你往前走，身后就是一片光', tagline: 'LEAD THE DAWN OF STARS',
    star: 'ARCTURUS · RA 14h15m40s · DEC +19°11′', to: '',
    palette: p('#07140c', '#06110a', '#143a22', '#030805', '#b6f0a8', 'rgba(160, 235, 150, 0.55)',
      ['#f5fff0', '#d3f8c4', '#b6f0a8', '#90e285', '#ffe9b8', '#e3ffd6', '#f7e0a3'],
      '#e9ffdf', '#86d98a', '#245c35', '#d9fbcd', '#fff0c4'),
    funcs: [
      ['Fe', '外倾情感 · 天生读得懂星河里的情绪'],
      ['Ni', '内倾直觉 · 看见每个人要走的方向'],
      ['Se', '外倾感觉 · 把鼓励变成看得见的行动'],
      ['Ti', '内倾思考 · 偶尔退后一步，安静校准'],
    ],
    letters: [['E', '热忱'], ['N', '远见'], ['F', '共情'], ['J', '笃定']],
  },
  {
    code: 'ENFP', group: 'diplomat', name: '竞选者', en: 'Campaigner',
    arc: '星野烟火', motto: '每一秒都要活成一颗流星', tagline: 'SET THE SKY ON FIRE',
    star: 'CANOPUS · RA 06h23m57s · DEC −52°42′', to: '',
    palette: p('#0a1410', '#08120d', '#16382a', '#040806', '#a5f5b8', 'rgba(140, 240, 170, 0.55)',
      ['#f2fff6', '#c6fae0', '#a5f5b8', '#ffe394', '#ffd1e0', '#d8fff0', '#8eeaa8'],
      '#e6fff0', '#76dca6', '#1f5a44', '#d3fbe4', '#ffe5ee'),
    funcs: [
      ['Ne', '外倾直觉 · 世界是一盒没拆完的星图'],
      ['Fi', '内倾情感 · 热烈，但认真对待每份感受'],
      ['Te', '外倾思考 · 兴起时，也能把点子排成队'],
      ['Si', '内倾感觉 · 记得那些微小的好时刻'],
    ],
    letters: [['E', '热络'], ['N', '灵感'], ['F', '热情'], ['P', '自由']],
  },
  // ───────────── 守护者 SJ ─────────────
  {
    code: 'ISTJ', group: 'sentinel', name: '物流师', en: 'Logistician',
    arc: '星图刻度', motto: '把每一天，校准到最准的位置', tagline: 'PRECISION IN EVERY ORBIT',
    star: 'POLARIS · RA 02h31m49s · DEC +89°16′', to: '',
    palette: p('#040a16', '#030814', '#0c2036', '#02050c', '#9cc4e8', 'rgba(140, 190, 235, 0.55)',
      ['#eef6ff', '#c4dcf2', '#9cc4e8', '#74a9d8', '#ffffff', '#d6e8f8', '#86b6e2'],
      '#e4f0ff', '#7faed8', '#1d3f66', '#d6e8f8', '#eaf4ff'),
    funcs: [
      ['Si', '内倾感觉 · 稳，是把每件小事做到准确'],
      ['Te', '外倾思考 · 先列清单，再让星河运转'],
      ['Fi', '内倾情感 · 不常说，但承诺分量很重'],
      ['Ne', '外倾直觉 · 偶尔抬头，也给意外留扇窗'],
    ],
    letters: [['I', '沉稳'], ['S', '务实'], ['T', '严谨'], ['J', '守序']],
  },
  {
    code: 'ISFJ', group: 'sentinel', name: '守卫者', en: 'Defender',
    arc: '星火长明', motto: '温柔不是软，是替你留的那盏灯', tagline: 'A QUIET LIGHT THAT STAYS',
    star: 'M44 BEEHIVE · RA 08h40m24s · DEC +19°41′', to: '',
    palette: p('#07101a', '#060e18', '#132a40', '#03060c', '#a9d6f0', 'rgba(150, 205, 240, 0.55)',
      ['#f1f8ff', '#d2e8f6', '#a9d6f0', '#86bde2', '#ffead6', '#e6f2fb', '#ffe0c8'],
      '#e8f4ff', '#82b9dc', '#1f4566', '#dceef8', '#fff0e0'),
    funcs: [
      ['Si', '内倾感觉 · 记得你随口提过的每一件小事'],
      ['Fe', '外倾情感 · 先照顾别人的那阵风'],
      ['Ti', '内倾思考 · 心里有自己的秤和分寸'],
      ['Ne', '外倾直觉 · 偶尔也想象一场小小奇迹'],
    ],
    letters: [['I', '温和'], ['S', '细腻'], ['F', '体贴'], ['J', '可靠']],
  },
  {
    code: 'ESTJ', group: 'sentinel', name: '总经理', en: 'Executive',
    arc: '经纬星河', motto: '方向定了，星河自会排成队', tagline: 'ORDER AMONG THE STARS',
    star: 'ALTAIR · RA 19h50m47s · DEC +08°52′', to: '',
    palette: p('#050b18', '#040916', '#0e2444', '#02050c', '#a8c8ff', 'rgba(150, 190, 255, 0.55)',
      ['#f0f5ff', '#cadcff', '#a8c8ff', '#84acf0', '#ffe4ad', '#dbe8ff', '#98baff'],
      '#e6efff', '#7fa4ec', '#1d3a70', '#d8e4ff', '#ffecc8'),
    funcs: [
      ['Te', '外倾思考 · 把混沌排成清晰的经纬'],
      ['Si', '内倾感觉 · 相信被验证过的星图'],
      ['Ne', '外倾直觉 · 敢在稳妥里添一笔新意'],
      ['Fi', '内倾情感 · 把在意的人护在规则里'],
    ],
    letters: [['E', '干练'], ['S', '务实'], ['T', '果断'], ['J', '秩序']],
  },
  {
    code: 'ESFJ', group: 'sentinel', name: '执政官', en: 'Consul',
    arc: '星河相拥', motto: '把认识的人，都照进同一片星河', tagline: 'EVERYONE BELONGS TO THE SKY',
    star: 'CAPELLA · RA 05h16m41s · DEC +45°59′', to: '',
    palette: p('#07101c', '#060e18', '#122a44', '#03060c', '#a8dcff', 'rgba(150, 215, 255, 0.55)',
      ['#f2f9ff', '#d0ecff', '#a8dcff', '#ffe0d2', '#ffd0e0', '#e2f4ff', '#86c8f5'],
      '#e8f6ff', '#7fc2ea', '#1d456e', '#daf0ff', '#ffe6dc'),
    funcs: [
      ['Fe', '外倾情感 · 记得每个人的喜好与温度'],
      ['Si', '内倾感觉 · 把关系照顾进每个细节'],
      ['Ne', '外倾直觉 · 擅长点亮聚会里的小惊喜'],
      ['Ti', '内倾思考 · 安静时，也会把是非想清楚'],
    ],
    letters: [['E', '亲切'], ['S', '周到'], ['F', '热忱'], ['J', '尽责']],
  },
  // ───────────── 探索家 SP ─────────────
  {
    code: 'ISTP', group: 'explorer', name: '鉴赏家', en: 'Virtuoso',
    arc: '星野寻踪', motto: '话不多，动手就把星星拆明白', tagline: 'HANDS ON, HEAD CLEAR',
    star: 'RIGEL · RA 05h14m32s · DEC −08°12′', to: '',
    palette: p('#100d06', '#0e0b05', '#2a2210', '#060403', '#ffd27a', 'rgba(255, 210, 120, 0.55)',
      ['#fff8e8', '#ffe4b0', '#ffd27a', '#f0b85a', '#e8e4dc', '#fff0cc', '#d6c9a8'],
      '#fff0cc', '#d9a862', '#5a421c', '#ffebc2', '#ffe8b8'),
    funcs: [
      ['Ti', '内倾思考 · 先拆开看看，它到底怎么转'],
      ['Se', '外倾感觉 · 眼下这一秒，才是真的星图'],
      ['Ni', '内倾直觉 · 安静里，总有一下看穿'],
      ['Fe', '外倾情感 · 嘴上淡，行动里却在意'],
    ],
    letters: [['I', '冷静'], ['S', '敏锐'], ['T', '理性'], ['P', '随性']],
  },
  {
    code: 'ISFP', group: 'explorer', name: '探险家', en: 'Adventurer',
    arc: '星野绘梦', motto: '把日子过成自己的审美', tagline: 'LIVE IN COLOUR, QUIETLY',
    star: 'ANTARES · RA 16h29m24s · DEC −26°26′', to: '',
    palette: p('#120c08', '#100a06', '#2e1d12', '#060403', '#ffcf9a', 'rgba(255, 200, 150, 0.55)',
      ['#fff5ec', '#ffe0c4', '#ffcf9a', '#ffb885', '#ffd6e2', '#ffe9d2', '#f5a9b8'],
      '#fff0e0', '#e0a878', '#5c3520', '#ffe4cc', '#ffd9e0'),
    funcs: [
      ['Fi', '内倾情感 · 喜欢与不喜欢，心里分得清'],
      ['Se', '外倾感觉 · 用眼睛收藏此刻的光'],
      ['Ni', '内倾直觉 · 偶尔预见一片没画完的远方'],
      ['Te', '外倾思考 · 需要时，也能把画收进框里'],
    ],
    letters: [['I', '安静'], ['S', '审美'], ['F', '温柔'], ['P', '随性']],
  },
  {
    code: 'ESTP', group: 'explorer', name: '企业家', en: 'Entrepreneur',
    arc: '星野逐光', motto: '先上场，星光会跟着你跑', tagline: 'SEIZE THE SPARK',
    star: 'BETELGEUSE · RA 05h55m10s · DEC +07°24′', to: '',
    palette: p('#120902', '#100802', '#33180a', '#060302', '#ffb066', 'rgba(255, 170, 100, 0.58)',
      ['#fff4e6', '#ffd2a3', '#ffb066', '#f5904a', '#ffe8c8', '#ffc48a', '#ff9a5c'],
      '#ffe8cc', '#e08f52', '#5e2b12', '#ffd8b0', '#ffd0a8'),
    funcs: [
      ['Se', '外倾感觉 · 机会出现的那一下，立刻伸手'],
      ['Ti', '内倾思考 · 现场拆局，简单直接最有效'],
      ['Fe', '外倾情感 · 三句话把陌生人变队友'],
      ['Ni', '内倾直觉 · 玩得野，但心里有方向'],
    ],
    letters: [['E', '行动'], ['S', '敏锐'], ['T', '务实'], ['P', '灵活']],
  },
  {
    code: 'ESFP', group: 'explorer', name: '表演者', en: 'Entertainer',
    arc: '星河舞台', motto: '此刻开心，就是今晚最亮的星', tagline: 'THE STARS ARE HERE TO DANCE',
    star: 'DENEB · RA 20h41m26s · DEC +45°17′', to: '',
    palette: p('#120d05', '#100b04', '#32200e', '#060402', '#ffe08a', 'rgba(255, 218, 130, 0.58)',
      ['#fff9e8', '#ffeab0', '#ffe08a', '#ffc46b', '#ffc2dc', '#fff0c4', '#ffd1a8'],
      '#fff4d6', '#e0b060', '#5a3a16', '#ffedc4', '#ffe2b8'),
    funcs: [
      ['Se', '外倾感觉 · 活着，就是尽情接住这一刻'],
      ['Fi', '内倾情感 · 热闹里，也有很真的心'],
      ['Te', '外倾思考 · 玩起来，顺手也能把事办妥'],
      ['Ni', '内倾直觉 · 偶尔安静，忽然懂了什么'],
    ],
    letters: [['E', '闪耀'], ['S', '尽兴'], ['F', '深情'], ['P', '即兴']],
  },
];

export const MBTI_BY_CODE = Object.fromEntries(MBTI_TYPES.map((t) => [t.code, t]));
export const GROUP_BY_KEY = Object.fromEntries(MBTI_GROUPS.map((g) => [g.key, g]));

