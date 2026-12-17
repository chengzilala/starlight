// 星河圣诞树 · 交互控制：旋转缩放、主题形态、心愿星、分享海报与音乐律动
// 二次开发自 Caleb-Freya/diamond-starlight-tree（MIT License, Copyright (c) 2026 Mian & ShenYan）
import { createStarlightScene } from './scene.js';
import { THEMES } from './config.js';
import { MBTI_TYPES, MBTI_GROUPS, MBTI_BY_CODE } from './mbti.js';
import { loadWishes, addWish, removeWish } from './wishStore.js';
import { loadHearts, addHeart, removeHeart, PRESET_HEART_BLESSING, pickPresetBlessings } from './heartStore.js';
import { ABOUT } from './about.js';
import { downloadPoster, ensurePosterFonts, POSTER_FORMATS } from './poster.js';
import { buildStarChart } from './starchart.js';
import { initA11y } from './a11y.js';
import { createAutoPlay } from './autoplay.js';
import { createMusicEngine, SONGS, DEFAULT_SONG } from './music.js';
import { createVideoRecorder, VIDEO_TOTAL } from './video.js';

const $ = (id) => document.getElementById(id);
const container = $('canvas-container');
const toastEl = $('toast');
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

const app = createStarlightScene(container, () => openWishModal());

// 1. 鼠标/触控拖拽旋转与滚轮缩放
let dragging = false, moved = false, lastX = 0, lastY = 0;
container.addEventListener('pointerdown', (e) => {
  dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
  app.ctrl.targetRotY += dx * 0.0065;
  app.ctrl.targetRotX = Math.max(-0.42, Math.min(0.55, app.ctrl.targetRotX + dy * 0.0045));
  lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointerup', (e) => {
  if (dragging && !moved) app.hitTestWish(e.clientX, e.clientY);
  dragging = false;
});
container.addEventListener('wheel', (e) => {
  e.preventDefault();
  app.ctrl.targetZoom = Math.max(15, Math.min(40, app.ctrl.targetZoom + e.deltaY * 0.016));
}, { passive: false });

// 2. 四大主题、四大形态、重播点亮与钻石银河雨
function selectShape(shapeKey, label) {
  document.querySelectorAll('#shapeGroup .pill').forEach((b) => b.classList.toggle('active', b.dataset.shape === shapeKey));
  document.querySelectorAll('[data-shape-quick]').forEach((b) => b.classList.toggle('active', b.dataset.shapeQuick === shapeKey));
  app.setShape(shapeKey);
  if (label) showToast(`形态变换：${label}`);
}

function setDockOpen(open) {
  $('controlDock').classList.toggle('ui-hidden', !open);
  $('toggleUiBtn').classList.toggle('hidden-tab', open);
  // 收起时键盘/读屏不再能进入不可见控件
  $('controlDock').inert = !open;
  $('toggleUiBtn').inert = open;
}
$('toggleUiBtn').addEventListener('click', () => setDockOpen(true));
$('closeDockBtn').addEventListener('click', () => setDockOpen(false));
function toggleUi() {
  const isClosed = $('controlDock').classList.contains('ui-hidden');
  setDockOpen(isClosed);
}

let currentTypeCode = 'INTJ';
let currentThemeKey = 'mbti_INTJ';

$('themeGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-theme]');
  if (!btn) return;
  document.querySelectorAll('#themeGroup .pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  currentThemeKey = btn.dataset.theme;
  app.setTheme(currentThemeKey);
  showToast(`已切换星海主题：${btn.textContent}`);
});

// ── MBTI 十六型星图：切换配色、题字、档案卡、文案与海报 ──
// 「不选人格」时的通用档案（无 MBTI 类型，标题、海报用）
const NONE_TYPE = {
  code: '', name: '', en: '', arc: '满目星河', tagline: 'A GALAXY IN EVERY GAZE',
  to: '', motto: '愿你的眼里，永远有整片星河。',
  star: 'MILKY WAY · RA 00h00m00s · DEC ±0°',
};

function markSelected(code) {
  document.querySelectorAll('.mbti-option').forEach((b) => {
    const on = b.dataset.type === code;
    b.setAttribute('aria-current', on ? 'true' : 'false');
    b.classList.toggle('active', on);
  });
  const none = $('mbtiNoneBtn');
  if (none) {
    const on = code === '';
    none.setAttribute('aria-current', on ? 'true' : 'false');
    none.classList.toggle('active', on);
  }
}

function applyNone({ silent = false, updateUrl = true } = {}) {
  currentTypeCode = '';
  currentThemeKey = 'intj';
  document.querySelectorAll('#themeGroup .pill').forEach((b) => b.classList.remove('active'));
  app.setTheme(currentThemeKey);

  document.title = '满目星河 · 星河圣诞树';
  $('arcTitlePath').textContent = NONE_TYPE.arc;
  $('arcTitleSvg').setAttribute('aria-label', NONE_TYPE.arc);
  $('typeTag').hidden = true;
  $('typeMeta').textContent = '星海成树';
  $('typeTagline').textContent = NONE_TYPE.tagline;
  $('bpCoordTl').textContent = NONE_TYPE.star;
  $('bpCoordTr').textContent = NONE_TYPE.tagline;

  // 不选人格时收起 MBTI 星图档案卡
  $('typePanel').hidden = true;
  $('typePanel').setAttribute('aria-label', '星图档案');
  $('panelChart').innerHTML = '';

  $('wishTip').textContent = '写下一句话，它会化成一颗星挂在树上；只保存在这台设备的浏览器里，不上传。';
  $('wishInput').placeholder = '写下此刻的一句星语…（最多 40 字）';
  $('heartTip').textContent = '也可以写下一段关于心雨与点亮的祝福——自己写，或替别人写；只保存在这台设备的浏览器里，不上传。';
  $('brandMode').textContent = '· 星海成树';

  markSelected('');

  if (updateUrl) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('type', 'none');
      history.replaceState(null, '', url);
    } catch { /* file:// 等环境忽略地址同步 */ }
  }
  if (!silent) showToast('先不选人格 · 只看满目星河 ✦');
}

function applyType(code, { silent = false, updateUrl = true } = {}) {
  const type = MBTI_BY_CODE[code];
  if (!type) return;
  const idx = MBTI_TYPES.findIndex((t) => t.code === code);
  currentTypeCode = code;
  currentThemeKey = `mbti_${code}`;

  // 主题（配色）
  document.querySelectorAll('#themeGroup .pill').forEach((b) => b.classList.remove('active'));
  app.setTheme(currentThemeKey);

  // 顶部弧形题字与类型标识
  document.title = `${type.arc} · ${code} 的星河圣诞树`;
  $('arcTitlePath').textContent = type.arc;
  $('arcTitleSvg').setAttribute('aria-label', type.arc);
  $('typeTag').hidden = false;
  $('typeTag').textContent = code;
  // 类型贴纸切换时轻弹一下（减少动效时由全局规则压成瞬时）
  const tag = $('typeTag');
  tag.classList.remove('pop');
  void tag.offsetWidth;
  tag.classList.add('pop');
  $('typeMeta').textContent = `${type.name}星图`;
  $('bpCoordTl').textContent = type.star;
  $('bpCoordTr').textContent = `${type.funcs.map((f) => f[0]).join(' · ')} — THE ${type.en.toUpperCase()}`;

  // 左侧星图档案卡
  $('typePanel').hidden = false;
  $('typePanel').setAttribute('aria-label', `${code} 星图档案：${type.arc}`);
  $('panelFile').textContent = `STAR FILE / ${String(idx + 1).padStart(2, '0')}`;
  $('panelType').textContent = code;
  $('panelName').textContent = type.arc;
  $('panelRole').textContent = `${type.name} · The ${type.en}`;
  $('panelMotto').textContent = type.motto;
  // 迷你亮星定位星图：把该型亮星的真实 RA/DEC 画到网格上
  const accent = (THEMES[`mbti_${code}`] || THEMES.intj).accent;
  $('panelChart').innerHTML = buildStarChart(type.star, accent);
  $('panelChart').setAttribute('aria-label', `${code} 亮星定位星图：${type.star}`);
  $('panelFuncs').innerHTML = type.funcs.map(([k, d]) => `<li><b>${k}</b><span>${d}</span></li>`).join('');
  $('panelLetters').innerHTML = type.letters.map(([k, d]) => `<span>${k} ${d}</span>`).join('');

  // 星语弹窗与品牌署名
  const to = type.to ? `，送给${type.to}` : '';
  $('wishTip').textContent = `写下一句话，它会化成一颗星挂在树上${to}；只保存在这台设备的浏览器里，不上传。`;
  $('wishInput').placeholder = type.to ? `写一句想对${type.to}说的话…（最多 40 字）` : '写下此刻的一句星语…（最多 40 字）';
  $('heartTip').textContent = `也可以写下一段关于心雨与点亮的祝福——自己写，或替${type.to || '别人'}写；只保存在这台设备的浏览器里，不上传。`;
  $('brandMode').textContent = type.to ? `· 星海成树 · for ${type.to}` : '· 星海成树 · 16 型星图';

  // 入口按钮与弹层选中态
  $('mbtiBtn').textContent = '❖ MBTI 十六型星图';
  markSelected(code);

  if (updateUrl) {
    try {
      const url = new URL(location.href);
      if (code === 'INTJ') url.searchParams.delete('type');
      else url.searchParams.set('type', code);
      history.replaceState(null, '', url);
    } catch { /* file:// 等环境忽略地址同步 */ }
  }
  if (!silent) showToast(`${code} ${type.name} · ${type.arc} ✦`);
}

// 星图档案卡收起 / 展开（与右侧菜单同样的滑出 + 拉手胶囊）
function setPanelOpen(open) {
  $('typePanel').classList.toggle('ui-hidden', !open);
  $('typePanel').inert = !open;
  $('panelTabBtn').classList.toggle('hidden-tab', open);
  $('panelTabBtn').inert = open;
  $('panelTabBtn').setAttribute('aria-expanded', String(open));
}
$('panelTabBtn').addEventListener('click', () => setPanelOpen(true));
$('panelCloseBtn').addEventListener('click', () => setPanelOpen(false));
setPanelOpen(true);

function buildMbtiPicker() {
  const wrap = $('mbtiGroups');
  wrap.innerHTML = '';
  MBTI_GROUPS.forEach((g) => {
    const col = document.createElement('section');
    col.className = 'mbti-group';
    col.style.setProperty('--group-accent', g.accent);
    const head = document.createElement('div');
    head.className = 'mbti-group-head';
    head.innerHTML = `<span class="mbti-group-dot"></span><span class="mbti-group-name">${g.name}</span><span class="mbti-group-code">${g.code}</span>`;
    const tag = document.createElement('p');
    tag.className = 'mbti-group-tag';
    tag.textContent = g.tag;
    col.append(head, tag);
    MBTI_TYPES.filter((t) => t.group === g.key).forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mbti-option';
      b.dataset.type = t.code;
      b.setAttribute('aria-current', 'false');
      b.innerHTML = `<span class="mbti-option-code">${t.code}</span><span class="mbti-option-name">${t.name}</span>`;
      b.addEventListener('click', () => {
        applyType(t.code);
        closeMbtiModal();
      });
      col.appendChild(b);
    });
    wrap.appendChild(col);
  });
}

function openMbtiModal() {
  $('mbtiModal').hidden = false;
  setTimeout(() => {
    const cur = document.querySelector('.mbti-option[aria-current="true"], .mbti-none-btn[aria-current="true"]') || $('mbtiCloseBtn');
    cur.focus();
  }, 30);
}
function closeMbtiModal() {
  $('mbtiModal').hidden = true;
}
$('mbtiBtn').addEventListener('click', openMbtiModal);
$('quickMbtiBtn').addEventListener('click', openMbtiModal);
$('mbtiCloseBtn').addEventListener('click', closeMbtiModal);
$('mbtiNoneBtn').addEventListener('click', () => { applyNone(); closeMbtiModal(); });
$('mbtiModal').addEventListener('click', (e) => { if (e.target === $('mbtiModal')) closeMbtiModal(); });
$('shapeGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shape]');
  if (btn) selectShape(btn.dataset.shape, btn.textContent);
});
$('bottomBar').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shape-quick]');
  if (btn) selectShape(btn.dataset.shapeQuick, btn.title);
});

// ── 关于弹层：说明 + GitHub 链接（文案与链接都在 about.js 里改） ──
const aboutModal = $('aboutModal');
function renderAbout() {
  $('aboutTitle').textContent = ABOUT.title;
  $('aboutSub').textContent = ABOUT.sub || '';
  $('aboutLinksTitle').textContent = ABOUT.linksTitle || '';

  const body = $('aboutBody');
  body.innerHTML = '';
  ABOUT.sections.forEach((sec) => {
    const section = document.createElement('section');
    section.className = 'about-section';
    const h = document.createElement('h4');
    h.textContent = sec.heading;
    section.appendChild(h);
    sec.paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      section.appendChild(p);
    });
    body.appendChild(section);
  });

  const links = $('aboutLinks');
  links.innerHTML = '';
  ABOUT.links.forEach((item) => {
    const a = document.createElement('a');
    a.className = 'about-link';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const main = document.createElement('span');
    main.className = 'about-link-main';
    const label = document.createElement('span');
    label.className = 'about-link-label';
    label.textContent = item.label;
    main.appendChild(label);
    if (item.note) {
      const note = document.createElement('span');
      note.className = 'about-link-note';
      note.textContent = item.note;
      main.appendChild(note);
    }
    const arrow = document.createElement('span');
    arrow.className = 'about-link-arrow';
    arrow.textContent = '↗';
    arrow.setAttribute('aria-hidden', 'true');
    a.append(main, arrow);
    links.appendChild(a);
  });
}

function openAboutModal() {
  setDockOpen(false);
  aboutModal.hidden = false;
  setTimeout(() => $('aboutCloseBtn').focus(), 30);
}
function closeAboutModal() { aboutModal.hidden = true; }
renderAbout();
$('aboutBtn').addEventListener('click', openAboutModal);
$('aboutFooterBtn').addEventListener('click', openAboutModal);
$('aboutCloseBtn').addEventListener('click', closeAboutModal);
aboutModal.addEventListener('click', (e) => { if (e.target === aboutModal) closeAboutModal(); });

function triggerReplay() {
  selectShape('tree');
  app.replayIntro();
  const arc = MBTI_BY_CODE[currentTypeCode]?.arc || '满目星河';
  showToast(`星河缓缓绽开，领航星盘旋点亮${arc} ✦`);
}
$('replayBtn').addEventListener('click', triggerReplay);
$('replayDockBtn').addEventListener('click', triggerReplay);

function triggerRain() {
  app.triggerDiamondRain();
  showToast('天降钻石银河雨 ☄');
}
$('rainBtn').addEventListener('click', triggerRain);
$('quickRainBtn').addEventListener('click', triggerRain);

$('fireworkBtn').addEventListener('click', () => {
  app.spawnFirework();
  setTimeout(() => app.spawnFirework(), 260);
  setTimeout(() => app.spawnFirework(), 560);
  showToast('两侧多色碎钻烟花绽放 ✺');
});

// 3. 心愿 / 星语：写在树上，只存本机
const wishLayer = $('wishLayer');
const wishModal = $('wishModal');
let wishes = loadWishes();
let wishLabels = [];

function buildWishLabels() {
  wishLayer.innerHTML = '';
  wishLabels = wishes.map((w, idx) => {
    const el = document.createElement('button');
    el.className = 'wish-label';
    el.type = 'button';
    el.title = w.text;
    el.innerHTML = `<span class="wish-label-star">★</span><span class="wish-label-text"></span>`;
    el.querySelector('.wish-label-text').textContent = w.text;
    el.addEventListener('click', () => openWishModal());
    wishLayer.appendChild(el);
    return { el, index: idx };
  });
}

function syncWishes(animateNew = false) {
  app.setWishes(wishes, animateNew);
  buildWishLabels();
  renderWishes();
}

function renderWishes() {
  const wall = $('wishWall');
  if (!wishes.length) {
    wall.innerHTML = '<div class="wish-item" style="opacity:.55">还没有星语，写下第一颗星语吧</div>';
    return;
  }
  wall.innerHTML = '';
  wishes.forEach((w, idx) => {
    const row = document.createElement('div');
    row.className = 'wish-item';
    const star = document.createElement('span');
    star.className = 'wish-star';
    star.textContent = '★';
    const txt = document.createElement('span');
    txt.className = 'wish-text';
    txt.textContent = w.text;
    const meta = document.createElement('span');
    meta.className = 'wish-meta';
    meta.textContent = w.at;
    const del = document.createElement('button');
    del.className = 'wish-del';
    del.title = '删除这条星语';
    del.setAttribute('aria-label', '删除这条星语');
    del.textContent = '✕';
    del.addEventListener('click', () => {
      wishes = removeWish(w.id);
      syncWishes();
      showToast('已删除这条星语');
    });
    row.append(star, txt, meta, del);
    wall.appendChild(row);
    if (idx === 0) row.classList.add('newest');
  });
}

function openWishModal() {
  renderWishes();
  wishModal.hidden = false;
  setTimeout(() => $('wishInput').focus(), 30);
}
$('wishBtn').addEventListener('click', openWishModal);
$('wishCancelBtn').addEventListener('click', () => { wishModal.hidden = true; });
wishModal.addEventListener('click', (e) => { if (e.target === wishModal) wishModal.hidden = true; });

$('wishSendBtn').addEventListener('click', () => {
  const txt = $('wishInput').value.trim();
  if (!txt) { showToast('先写一句星语呀'); return; }
  wishes = addWish(txt);
  $('wishInput').value = '';
  wishModal.hidden = true;
  syncWishes(true);
  app.launchWishStar();
  showToast('星语已点亮，流星正划过树梢 ★');
});

$('wishInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('wishSendBtn').click();
});

// 每帧把心愿短句贴到 3D 星点的屏幕投影位置
(function syncWishLabels() {
  requestAnimationFrame(syncWishLabels);
  if (!wishLabels.length) return;
  const positions = app.getWishScreenPositions();
  positions.forEach((p) => {
    const item = wishLabels[p.index];
    if (!item) return;
    const on = p.visible && wishModal.hidden;
    item.el.classList.toggle('show', on);
    if (on) item.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -135%)`;
  });
})();
syncWishes();

// 3.5 点亮一颗心：心形星群 + 心雨 + 预置/访客祝福（只存本机）
const heartModal = $('heartModal');
let hearts = loadHearts();
// 祝福墙默认随机加载 4–5 条预置祝福（页面每次打开随机抽，不占本地存储）
const presetHearts = pickPresetBlessings(4 + Math.floor(Math.random() * 2));
$('heartPreset').textContent = PRESET_HEART_BLESSING.text;
$('heartPresetAuthor').textContent = `— ${PRESET_HEART_BLESSING.author}`;

function renderHearts() {
  const wall = $('heartWall');
  const items = [...hearts, ...presetHearts];
  if (!items.length) {
    wall.innerHTML = '<div class="heart-item heart-empty">还没有访客祝福，写下第一段吧</div>';
    return;
  }
  wall.innerHTML = '';
  // 按署名分组：同一位星客的祝福归到一组（组内按时间倒序）
  const groups = new Map();
  items.forEach((h) => {
    const key = h.author || '匿名星客';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(h);
  });
  groups.forEach((list, author) => {
    const group = document.createElement('section');
    group.className = 'heart-group';
    const head = document.createElement('div');
    head.className = 'heart-group-head';
    const name = document.createElement('span');
    name.className = 'heart-group-name';
    name.textContent = author;
    const count = document.createElement('span');
    count.className = 'heart-group-count';
    count.textContent = `${list.length} 条祝福`;
    head.append(name, count);
    group.appendChild(head);
    list.forEach((h) => {
      const row = document.createElement('div');
      row.className = 'heart-item';
      const body = document.createElement('div');
      body.className = 'heart-item-body';
      const txt = document.createElement('p');
      txt.className = 'heart-item-text';
      txt.textContent = h.text;
      const meta = document.createElement('span');
      meta.className = 'heart-item-meta';
      meta.textContent = h.at;
      body.append(txt);
      if (h.at) body.append(meta);
      row.append(body);
      if (!h.isPreset) {
        const del = document.createElement('button');
        del.className = 'wish-del';
        del.title = '删除这条祝福';
        del.setAttribute('aria-label', '删除这条祝福');
        del.textContent = '✕';
        del.addEventListener('click', () => {
          hearts = removeHeart(h.id);
          renderHearts();
          showToast('已删除这条祝福');
        });
        row.append(del);
      }
      group.appendChild(row);
    });
    wall.appendChild(group);
  });
}

function openHeartModal() {
  setDockOpen(false);
  renderHearts();
  heartModal.hidden = false;
  app.triggerHeart();
  showToast('心雨落下，一颗心被点亮了 ♥');
  setTimeout(() => $('heartInput').focus(), 30);
}
function closeHeartModal() { heartModal.hidden = true; }

$('heartBtn').addEventListener('click', openHeartModal);
$('heartCloseBtn').addEventListener('click', closeHeartModal);
$('heartCancelBtn').addEventListener('click', closeHeartModal);
heartModal.addEventListener('click', (e) => { if (e.target === heartModal) closeHeartModal(); });

$('heartSendBtn').addEventListener('click', () => {
  const txt = $('heartInput').value.trim();
  if (!txt) { showToast('先写下一段祝福呀'); return; }
  hearts = addHeart(txt, $('heartAuthor').value);
  $('heartInput').value = '';
  $('heartAuthor').value = '';
  heartModal.hidden = true;
  renderHearts();
  app.triggerHeart();
  showToast('祝福已留下，心雨正缓缓落下 ♥');
});
$('heartInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('heartSendBtn').click();
});
$('heartAuthor').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('heartSendBtn').click();
});
renderHearts();

// 4. 分享海报（纯前端 canvas 合成 PNG）
// 版式：4:5（默认）/ 3:4 / 9:16，选择记在本机浏览器
let posterFormat = '4:5';
try {
  const saved = localStorage.getItem('xinghe_poster_format');
  if (saved && POSTER_FORMATS[saved]) posterFormat = saved;
} catch { /* 隐私模式等无法读 localStorage 时用默认版式 */ }

function syncPosterFormatUI() {
  document.querySelectorAll('#posterFormatGroup .pill').forEach((b) => {
    const on = b.dataset.format === posterFormat;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
syncPosterFormatUI();
$('posterFormatGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-format]');
  if (!btn || !POSTER_FORMATS[btn.dataset.format]) return;
  posterFormat = btn.dataset.format;
  try { localStorage.setItem('xinghe_poster_format', posterFormat); } catch { /* 忽略写入失败 */ }
  syncPosterFormatUI();
  showToast(`海报版式：${btn.textContent.trim()}`);
});

async function makePoster() {
  const theme = THEMES[currentThemeKey] || THEMES.mbti_INTJ;
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || MBTI_BY_CODE.INTJ) : NONE_TYPE;
  try {
    await ensurePosterFonts();
    downloadPoster({ canvas: app.getCanvas(), wishes, accent: theme.accent, theme, type, format: posterFormat });
    showToast(`海报已生成（${posterFormat}），正在下载 ⎙`);
  } catch (err) {
    console.error('[星河圣诞树] 海报生成失败', err);
    showToast('海报生成失败，请刷新后再试');
  }
}
$('posterBtn').addEventListener('click', makePoster);
$('quickPosterBtn').addEventListener('click', makePoster);

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h') toggleUi();
  if (k === 'r') triggerReplay();
  if (e.key === 'Escape') {
    wishModal.hidden = true;
    heartModal.hidden = true;
    $('mbtiModal').hidden = true;
    aboutModal.hidden = true;
    closeVideoModal();
  }
});

// 初始化 16 型星图：支持 ?type=INFP 直接分享某一型、?type=none 不选人格，默认 INTJ
buildMbtiPicker();
{
  const code = (new URLSearchParams(location.search).get('type') || '').toUpperCase();
  if (code === 'NONE') applyNone({ silent: true, updateUrl: false });
  else applyType(MBTI_BY_CODE[code] ? code : 'INTJ', { silent: true, updateUrl: false });
}

// 5. 音乐律动（欢乐颂默认 / 八音盒 / 本地音乐，全程离线）
let audioCtx = null, analyser = null, audioEl = null;
let audioMode = 'off'; // 'off' | 'ode' | 'box' | 'file'
let currentSong = DEFAULT_SONG;
let lastSource = DEFAULT_SONG; // 'ode' | 'box' | 'file'
const simEnergy = { bass: 0, mid: 0, treble: 0 };

async function ensureAudioCtx(waitMs = 0) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') {
    const resumed = audioCtx.resume().catch(() => {});
    if (waitMs > 0) await Promise.race([resumed, new Promise((r) => setTimeout(r, waitMs))]);
    else await resumed;
  }
  return audioCtx.state === 'running';
}

const musicHintBtn = $('musicHint');
function setMusicHint(show) {
  if (musicHintBtn) musicHintBtn.hidden = !show;
}

function syncMusicUI() {
  const on = audioMode !== 'off';
  if (on) setMusicHint(false);
  const label = audioMode === 'file' ? '本地音乐' : SONGS[currentSong].name;
  $('musicBtn').textContent = `♪ ${label}律动：${on ? '开' : '关'}`;
  $('musicBtn').classList.toggle('active', on);
  $('musicBtn').setAttribute('aria-pressed', String(on));
  document.querySelectorAll('#songGroup .pill').forEach((b) => {
    const active = b.dataset.song === currentSong;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

const musicEngine = createMusicEngine({
  ensureContext: ensureAudioCtx,
  getContext: () => audioCtx,
  onBeat: (ev) => {
    simEnergy.bass = Math.max(simEnergy.bass, ev.energy?.bass ?? 0);
    simEnergy.mid = Math.max(simEnergy.mid, ev.energy?.mid ?? 0);
    simEnergy.treble = Math.max(simEnergy.treble, ev.energy?.treble ?? 0);
    app.onBeat(ev);
  },
});

function stopAllAudio() {
  musicEngine.stop();
  if (audioEl) audioEl.pause();
  audioMode = 'off';
  simEnergy.bass = simEnergy.mid = simEnergy.treble = 0;
  syncMusicUI();
}

async function startSynthSong(songId, { waitMs = 0 } = {}) {
  currentSong = songId;
  lastSource = songId;
  if (audioEl) audioEl.pause();
  const ok = await musicEngine.start(songId, { waitMs });
  if (!ok) { syncMusicUI(); return false; }
  audioMode = songId;
  syncMusicUI();
  return true;
}

const MUSIC_TOAST = {
  ode: '贝多芬《欢乐颂》已响起，看整片星河随节拍起舞 ♪',
  box: '八音盒已开启，看星海轻轻律动 ♪',
};

async function startMusic({ waitMs = 0 } = {}) {
  if (audioMode !== 'off') return true;
  const running = await ensureAudioCtx(waitMs);
  if (!running) return false;
  if (lastSource === 'file' && audioEl) {
    musicEngine.stop();
    audioMode = 'file';
    await audioEl.play();
    syncMusicUI();
    showToast('星海海浪正随本地音乐律动 ♪');
    return true;
  }
  const songId = SONGS[lastSource] ? lastSource : currentSong;
  const ok = await startSynthSong(songId);
  if (!ok) return false;
  showToast(MUSIC_TOAST[songId]);
  return true;
}

// 自动巡演进场先尝试开音乐；被浏览器拦截（无手势）则返回 false，等首次点击 / 按键补开
function tryAutoStartMusic() {
  if (audioMode !== 'off') return Promise.resolve(true);
  return startMusic({ waitMs: 180 });
}

$('musicBtn').addEventListener('click', async () => {
  if (audioMode !== 'off') { stopAllAudio(); return; }
  await startMusic();
});

// 音乐轻提示：点它（或画面任意处）即解锁声音
musicHintBtn?.addEventListener('click', async () => {
  if (audioMode !== 'off') { setMusicHint(false); return; }
  await startMusic();
  if (audioMode === 'off') setMusicHint(true);
});

$('songGroup').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-song]');
  if (!btn || !SONGS[btn.dataset.song]) return;
  const songId = btn.dataset.song;
  currentSong = songId;
  lastSource = songId;
  if (audioMode !== 'off') {
    const running = await ensureAudioCtx();
    if (running) {
      if (audioEl) audioEl.pause();
      const ok = await startSynthSong(songId);
      if (ok) { showToast(MUSIC_TOAST[songId]); return; }
    }
  }
  syncMusicUI();
  showToast(`已选择：${SONGS[songId].name}（${SONGS[songId].sub}）`);
});

$('musicFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await ensureAudioCtx();
  musicEngine.stop();
  if (audioEl) { audioEl.pause(); URL.revokeObjectURL(audioEl.src); }
  audioEl = new Audio(URL.createObjectURL(file));
  audioEl.loop = true;
  const src = audioCtx.createMediaElementSource(audioEl);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  src.connect(analyser); analyser.connect(audioCtx.destination);
  await audioEl.play();
  audioMode = 'file';
  lastSource = 'file';
  syncMusicUI();
  showToast(`已载入：${file.name} ♪`);
});

syncMusicUI();

let beatGlow = 0, lastBeatGlowWritten = -1;
const freqData = new Uint8Array(128);
(function tickBeat() {
  requestAnimationFrame(tickBeat);
  musicEngine.update();
  let tBass = 0, tMid = 0, tTreble = 0;
  if (audioMode === 'file' && analyser) {
    analyser.getByteFrequencyData(freqData);
    let bSum = 0, mSum = 0, hSum = 0;
    for (let i = 0; i < 7; i++) bSum += freqData[i];
    for (let i = 7; i < 28; i++) mSum += freqData[i];
    for (let i = 28; i < 68; i++) hSum += freqData[i];
    tBass = Math.min(1.25, Math.pow(bSum / (7 * 255), 1.1) * 1.7);
    tMid = Math.min(1.15, (mSum / (21 * 255)) * 1.6);
    tTreble = Math.min(1.15, (hSum / (40 * 255)) * 1.8);
  } else if (audioMode === 'ode' || audioMode === 'box') {
    simEnergy.bass *= 0.94;
    simEnergy.mid *= 0.95;
    simEnergy.treble *= 0.925;
    tBass = simEnergy.bass;
    tMid = simEnergy.mid;
    tTreble = simEnergy.treble;
  }
  app.ctrl.bass += (tBass - app.ctrl.bass) * 0.22;
  app.ctrl.mid += (tMid - app.ctrl.mid) * 0.2;
  app.ctrl.treble += (tTreble - app.ctrl.treble) * 0.24;
  app.ctrl.beat = Math.min(1.1, app.ctrl.bass * 0.65 + app.ctrl.treble * 0.35);

  // 标题光晕跟随节拍呼吸
  const glowTarget = audioMode === 'off' ? 0 : Math.min(1, (app.ctrl.pulse || 0) * 0.85 + app.ctrl.beat * 0.2);
  beatGlow += (glowTarget - beatGlow) * 0.28;
  if (Math.abs(beatGlow - lastBeatGlowWritten) > 0.04) {
    lastBeatGlowWritten = beatGlow;
    document.documentElement.style.setProperty('--beat-glow', beatGlow.toFixed(2));
  }
})();

// 6. 自动巡演（娱乐开场）：进入页面自动开音乐、按幕单逐幕演出；点按钮随时停止
const autoQuickBtn = $('autoBtn');
const autoDockBtn = $('autoDockBtn');

function syncAutoUI(on) {
  autoQuickBtn.classList.toggle('active', on);
  autoDockBtn.classList.toggle('active', on);
  autoQuickBtn.setAttribute('aria-pressed', String(on));
  autoQuickBtn.setAttribute('aria-label', on ? '停止自动巡演' : '开始自动巡演');
  autoQuickBtn.title = on ? '停止自动巡演' : '自动巡演';
  autoQuickBtn.querySelector('.auto-btn-icon').textContent = on ? '⏸' : '▶';
  autoQuickBtn.querySelector('.auto-btn-label').textContent = on ? '停止巡演' : '自动巡演';
  autoDockBtn.textContent = on ? '⏸ 自动巡演：开' : '▶ 自动巡演：关';
  autoDockBtn.title = on ? '点击停止自动巡演' : '自动播放';
}

let autoPlay = null;
// 幕内延迟（如烟花三连）：巡演停止后不再补放
const afterShow = (ms, fn) => setTimeout(() => { if (autoPlay?.isActive()) fn(); }, ms);

function restoreShowLook() {
  app.setTheme(currentThemeKey);
  selectShape('tree');
}

// 每幕时长都取自现有功能自身参数：总时长 = 开场 + 各幕累加，不写死
const SHOW_DUR = {
  intro: 11,      // 开场点亮：scene.js LEAD_END 9.4s 落定 + 余韵约 1.6s
  theme: 4.5,     // 主题 / 形态展示停留（状态切换无内置时长，取 4.5s 够看清变化）
  rain: 8,        // 钻石银河雨：scene.js triggerDiamondRain(8.0)
  aurora: 7.5,    // 极光星潮：effects.js triggerAuroraRise(7.5)
  firework: 3.6,  // 一朵五彩烟花：粒子寿命约 2.6s + 扩散
  heart: 6.5,     // 点亮一颗心 · 心雨：heart.js rainRemaining 6.5s
  wish: 5.6,      // 许愿流星：螺旋 1/0.48≈2.1s + 终点烟花约 3.5s
};

function buildAutoSteps() {
  const steps = [];
  let t = SHOW_DUR.intro;
  const add = (dur, run) => {
    steps.push({ at: t, dur, run });
    t += dur;
  };

  add(SHOW_DUR.theme, () => { app.setTheme('champagne'); selectShape('ring'); showToast('自动巡演 · 香槟金钻 · 璀璨星环 ◎'); });
  add(SHOW_DUR.theme, () => { app.setTheme('rose'); selectShape('galaxy'); showToast('自动巡演 · 玫瑰粉钻 · 银河漩涡'); });
  add(SHOW_DUR.theme, () => { app.setTheme('emerald'); selectShape('nebula'); showToast('自动巡演 · 祖母绿夜 · 散落星云 ✧'); });
  add(SHOW_DUR.rain, () => {
    restoreShowLook();
    app.triggerDiamondRain();
    showToast('自动巡演 · 星河归位，钻石银河雨 ☄');
  });
  add(SHOW_DUR.aurora, () => {
    app.triggerAuroraRise();
    showToast('自动巡演 · 极光星潮升空 ✦');
  });
  add(SHOW_DUR.firework, () => {
    app.spawnFirework();
    afterShow(260, () => app.spawnFirework());
    afterShow(560, () => app.spawnFirework());
    showToast('自动巡演 · 盛大五彩烟花 ✺');
  });
  add(SHOW_DUR.heart, () => { app.triggerHeart(); showToast('自动巡演 · 点亮一颗心，心雨落下 ♥'); });
  add(SHOW_DUR.wish, () => { app.launchWishStar(); showToast('自动巡演 · 流星划过树梢，点亮心愿星 ★'); });
  add(SHOW_DUR.rain, () => {
    app.setTheme('champagne');
    selectShape('ring');
    app.triggerDiamondRain();
    app.spawnFirework();
    afterShow(300, () => app.spawnFirework());
    showToast('自动巡演 · 星河连台，银河雨与烟花收尾 ✺');
  });
  return steps;
}

const AUTO_STEPS = buildAutoSteps();

autoPlay = createAutoPlay({
  steps: AUTO_STEPS,
  music: {
    isOn: () => audioMode !== 'off',
    tryStart: async () => {
      const ok = await tryAutoStartMusic();
      // 被浏览器自动播放策略拦截：显示轻提示，点画面任意处即开音乐
      setMusicHint(!ok);
      return ok;
    },
    stop: () => { stopAllAudio(); setMusicHint(false); },
  },
  onState: (state) => {
    if (state === 'start') {
      syncAutoUI(true);
      return;
    }
    syncAutoUI(false);
    setMusicHint(false);
    restoreShowLook();
    showToast(state === 'finish' ? '自动巡演结束，星河交还给你 ✦' : '自动巡演已停止，星河交还给你 ✦');
  },
});

function toggleAutoShow() {
  if (autoPlay.isActive()) {
    autoPlay.stop();
    return;
  }
  restoreShowLook();
  app.replayIntro();
  showToast('自动巡演开始 · 轻点画面，音乐随星海响起 ♪');
  autoPlay.start();
}
autoQuickBtn.addEventListener('click', toggleAutoShow);
autoDockBtn.addEventListener('click', toggleAutoShow);

// 进页自动开始；系统开启「减少动态效果」时不自动播放（仍可手动点按钮开启）
const PREFERS_REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
if (!PREFERS_REDUCED) toggleAutoShow();

// 7. 分享短视频：默认关闭，进弹层输入名字后才开始播放并录制（纯本机合成，不上传）
const videoModal = $('videoModal');
let lastVideoResult = null;
let lastPreviewUrl = '';
let lastHudSec = -1;

const videoRecorder = createVideoRecorder({
  app,
  hooks: {
    prepareAudio: async () => {
      const running = await ensureAudioCtx(0);
      if (!running) {
        console.warn('[星河圣诞树] 短视频：音频上下文未运行，将录制无声视频');
        return [];
      }
      if (audioEl) audioEl.pause();
      // 录制统一用内置曲目（欢乐颂 / 八音盒）的音轨，保证配乐能一并录进视频
      const songId = SONGS[lastSource] ? lastSource : (SONGS[currentSong] ? currentSong : DEFAULT_SONG);
      if (audioMode === 'off' || audioMode !== songId) {
        const ok = await startSynthSong(songId);
        if (!ok) return [];
      }
      return musicEngine.attachRecorder();
    },
    finishAudio: () => { musicEngine.detachRecorder(); },
    onProgress: (t, total) => {
      const sec = Math.min(total, Math.ceil(t));
      if (sec !== lastHudSec) {
        lastHudSec = sec;
        $('videoHudText').textContent = `正在录制 ${sec} / ${total} 秒`;
      }
      $('videoHudFill').style.width = `${Math.min(100, (t / total) * 100).toFixed(1)}%`;
    },
  },
});

function setVideoUi(state) {
  $('videoSetup').hidden = state !== 'setup';
  $('videoResult').hidden = state !== 'result';
  videoModal.classList.toggle('recording', state === 'recording');
  $('videoHud').hidden = state !== 'recording';
}

function revokeVideoPreview() {
  const pv = $('videoPreview');
  pv.pause?.();
  pv.removeAttribute('src');
  pv.load?.();
  if (lastPreviewUrl) {
    try { URL.revokeObjectURL(lastPreviewUrl); } catch { /* 忽略 */ }
    lastPreviewUrl = '';
  }
}

function openVideoModal() {
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || MBTI_BY_CODE.INTJ) : NONE_TYPE;
  $('videoBlessing').placeholder = `一句祝福（可留空，默认：${type.motto}）`;
  videoModal.hidden = false;
  if (lastVideoResult && lastPreviewUrl) setVideoUi('result');
  else setVideoUi('setup');
  setTimeout(() => { if (!videoModal.classList.contains('recording')) $('videoName').focus(); }, 40);
}

function closeVideoModal() {
  if (videoModal.hidden) return;
  if (videoRecorder.isRecording()) videoRecorder.cancel();
  $('videoPreview').pause?.();
  videoModal.hidden = true;
  setVideoUi(lastVideoResult && lastPreviewUrl ? 'result' : 'setup');
}

async function startVideo() {
  if (videoRecorder.isRecording()) return;
  const name = $('videoName').value.trim().slice(0, 12);
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || MBTI_BY_CODE.INTJ) : NONE_TYPE;
  const blessing = $('videoBlessing').value.trim().slice(0, 40) || type.motto || '愿你的眼里，永远有整片星河。';
  const theme = THEMES[currentThemeKey] || THEMES.mbti_INTJ;

  // 停掉自动巡演，回到当前主题与圣诞树形态，按脚本自动播放并录制
  if (autoPlay?.isActive()) autoPlay.stop();
  restoreShowLook();
  revokeVideoPreview();
  lastVideoResult = null;
  lastHudSec = -1;
  $('videoHudFill').style.width = '0%';
  $('videoHudText').textContent = `正在录制 0 / ${VIDEO_TOTAL} 秒`;
  setVideoUi('recording');
  console.info('[星河圣诞树] 分享短视频开始', name ? `送给 ${name}` : '未填名字', type.code || 'NONE');

  try {
    const res = await videoRecorder.start({ theme, type, name, blessing });
    if (!res) {
      setVideoUi('setup');
      showToast('已停止录制，短视频未保存');
      return;
    }
    lastVideoResult = res;
    lastPreviewUrl = URL.createObjectURL(res.blob);
    $('videoPreview').src = lastPreviewUrl;
    $('videoDoneTip').textContent = `短片已生成：${res.ext.toUpperCase()} · ${(res.size / 1048576).toFixed(1)} MB · 9:16 竖屏 · ${res.duration} 秒。下载后可发朋友圈 / 小红书 / 抖音（发布由你手动完成）。`;
    setVideoUi('result');
    showToast(`短视频已生成（${res.ext.toUpperCase()}），可预览下载 🎬`);
  } catch (err) {
    console.error('[星河圣诞树] 短视频生成失败', err);
    setVideoUi('setup');
    showToast(err?.message || '短视频生成失败，请刷新后再试');
  }
}

function downloadVideo() {
  if (!lastVideoResult) return;
  const name = $('videoName').value.trim().slice(0, 12) || '星河圣诞树';
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const filename = `${name}-星河圣诞树-${date}.${lastVideoResult.ext}`;
  const url = URL.createObjectURL(lastVideoResult.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  console.info('[星河圣诞树] 短视频下载', filename, `${(lastVideoResult.size / 1048576).toFixed(1)} MB`);
  showToast(`正在下载：${filename} ⤓`);
}

$('quickVideoBtn').addEventListener('click', openVideoModal);
$('videoBtn').addEventListener('click', openVideoModal);
$('videoCloseBtn').addEventListener('click', closeVideoModal);
$('videoCancelBtn').addEventListener('click', closeVideoModal);
$('videoStartBtn').addEventListener('click', startVideo);
$('videoStopBtn').addEventListener('click', () => { if (videoRecorder.isRecording()) videoRecorder.cancel(); });
$('videoDownloadBtn').addEventListener('click', downloadVideo);
$('videoAgainBtn').addEventListener('click', () => {
  revokeVideoPreview();
  lastVideoResult = null;
  setVideoUi('setup');
  $('videoName').focus();
});
['videoName', 'videoBlessing'].forEach((id) => {
  $(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); startVideo(); }
  });
});
videoModal.addEventListener('click', (e) => {
  if (e.target === videoModal && !videoModal.classList.contains('recording')) closeVideoModal();
});

initA11y();
