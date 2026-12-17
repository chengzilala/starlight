// 星河圣诞树 · 点亮一颗心：预置祝福语 + 访客祝福本地存储（只存本机浏览器，不上传）
const KEY = 'xinghe_hearts_v1';
const MAX_COUNT = 20;
export const MAX_HEART_LEN = 60;
export const MAX_AUTHOR_LEN = 12;

// 预置祝福语（关于心雨与点亮；页面始终展示，不占本地存储）
export const PRESET_HEART_BLESSING = {
  text: '心雨落下的那一刻，星星都在替夜空许愿。点亮一颗心，就是让一束光住进夜里——愿你被这满天心雨温柔点亮，也愿你的心永远有光，能照亮自己，也能照亮别人。',
  author: '星海寄语',
};

// 祝福墙预置素材池：每次打开页面随机抽 4–5 条默认展示（不写入本地存储，不可删除）
export const PRESET_WALL_POOL = [
  { text: '愿你所念皆如愿，所行皆坦途，圣诞快乐。', author: '星海旅人' },
  { text: '把心愿交给星星，它会替你在夜里慢慢实现。', author: '赴星者' },
  { text: '愿今夜的星光照亮你回家的路，也照亮你心里的梦。', author: '夜航船' },
  { text: '愿你所爱之人平安喜乐，岁岁常相见。', author: '拾光人' },
  { text: '慢慢来，好的人和好的事都在路上。', author: '看星星的猫' },
  { text: '愿你熬过的夜，都变成照亮别人的光。', author: '银河邮差' },
  { text: '愿新的一年，吃得好、睡得香、心里不慌。', author: '北纬三十度' },
  { text: '愿你被世界温柔以待，也有力气温柔待人。', author: '星屑收藏家' },
  { text: '愿你的努力都有回音，愿你的等待都有归期。', author: '小满' },
  { text: '愿明天醒来，有热汤、有好消息、有你喜欢的人。', author: '晴天收集者' },
  { text: '愿每一个许下的愿望，都被认真记住。', author: '守星人' },
  { text: '愿你眼里有光，心中有爱，脚下有路。', author: '未眠星' },
  { text: '愿远行的人都能平安归来，牵挂的人常伴左右。', author: '归舟' },
  { text: '愿你所有的深夜，都能换来清晨的好天气。', author: '半盏星灯' },
  { text: '愿岁岁平安，年年有今日，天天有笑颜。', author: '流年' },
];

// 随机抽 count 条预置祝福（默认 5 条；洗牌后取前 count 条）
export function pickPresetBlessings(count = 5) {
  const pool = PRESET_WALL_POOL.map((b, i) => ({ ...b, isPreset: true, id: `preset-${i}` }));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function loadHearts() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((h) => h && typeof h.text === 'string') : [];
  } catch {
    return [];
  }
}

function saveAll(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_COUNT))); } catch {}
  return list.slice(0, MAX_COUNT);
}

export function addHeart(text, author) {
  const clean = String(text || '').trim().slice(0, MAX_HEART_LEN);
  if (!clean) return loadHearts();
  const who = String(author || '').trim().slice(0, MAX_AUTHOR_LEN) || '匿名星客';
  const list = loadHearts();
  list.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: clean,
    author: who,
    at: new Date().toLocaleDateString('zh-CN'),
  });
  return saveAll(list);
}

export function removeHeart(id) {
  return saveAll(loadHearts().filter((h) => h.id !== id));
}
