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
