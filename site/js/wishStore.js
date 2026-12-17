// 星河圣诞树 · 心愿/星语本地存储（只存本机浏览器 localStorage，不上传）
const KEY = 'xinghe_wishes_v1';
const MAX_COUNT = 30;
export const MAX_WISH_LEN = 40;

export function loadWishes() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((w) => w && typeof w.text === 'string') : [];
  } catch {
    return [];
  }
}

function saveAll(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_COUNT))); } catch {}
  return list.slice(0, MAX_COUNT);
}

export function addWish(text) {
  const clean = String(text || '').trim().slice(0, MAX_WISH_LEN);
  if (!clean) return loadWishes();
  const list = loadWishes();
  list.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: clean,
    at: new Date().toLocaleDateString('zh-CN'),
  });
  return saveAll(list);
}

export function removeWish(id) {
  return saveAll(loadWishes().filter((w) => w.id !== id));
}
