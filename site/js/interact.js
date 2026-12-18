// 星河圣诞树 · 交互控制：旋转缩放、主题形态、心愿星、分享海报与音乐律动
// 二次开发自 Caleb-Freya/diamond-starlight-tree（MIT License, Copyright (c) 2026 Mian & ShenYan）
import { createStarlightScene } from './scene.js';
import { THEMES } from './config.js';
import { MBTI_TYPES, MBTI_GROUPS, MBTI_BY_CODE } from './mbti.js';
import { loadWishes, addWish, removeWish } from './wishStore.js';
import { loadHearts, addHeart, removeHeart, PRESET_HEART_BLESSING, pickPresetBlessings } from './heartStore.js';
import { WISH_PHRASES, HEART_PHRASES } from './blessings.js';
import { ABOUT } from './about.js';
import { downloadPoster, ensurePosterFonts, POSTER_FORMATS } from './poster.js';
import { buildStarChart } from './starchart.js';
import { getXingguan } from './constellations.js';
import { initA11y } from './a11y.js';
import { createAutoPlay } from './autoplay.js';
import { createMusicEngine, SONGS, DEFAULT_SONG } from './music.js';
import { createVideoRecorder, VIDEO_TOTAL } from './video.js';
import { createSfx } from './sfx.js';
import { BOOKS } from './booksData.js';
import { FORM_SHAPES, SHAPE_MENU, CORE_SHAPE_NAMES } from './formShapes.js';

// 19 款形态：中文名 / 所属分类（与 formShapes.js 的 SHAPE_MENU 同源）
const SHAPE_LABELS = { ...CORE_SHAPE_NAMES };
const SHAPE_CAT = {};
SHAPE_MENU.forEach((g) => g.shapes.forEach((k) => { SHAPE_CAT[k] = g.key; }));
Object.entries(FORM_SHAPES).forEach(([k, v]) => { SHAPE_LABELS[k] = v.name; });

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

// 轻音效（流星 / 点亮 / 心雨）：复用音乐同一套 AudioContext，默认关闭
const sfx = createSfx({ ensure: () => ensureAudioCtx(), get: () => audioCtx });

const app = createStarlightScene(container, () => openWishModal(), {
  onWishArrive: () => sfx.play('lit'),
});
window.__app = app;

// 1. 鼠标/触控拖拽旋转、滚轮缩放与手机双指捏合放大缩小
const clampZoom = (z) => Math.max(app.zoomMin, Math.min(app.zoomMax, z));
let dragging = false, moved = false, lastX = 0, lastY = 0;
let currentShape = 'tree';
let lastHoverPick = 0;
const pointers = new Map(); // 当前按下的触点（支持双指捏合）
let pinchBaseDist = 0, pinchBaseZoom = 30.2;
const twoFingerDist = () => {
  const [a, b] = [...pointers.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};
container.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY;
  } else if (pointers.size === 2) {
    // 第二根手指落下 → 进入捏合缩放，不再旋转、也不算点击
    dragging = false; moved = true;
    pinchBaseDist = twoFingerDist() || 1;
    pinchBaseZoom = app.ctrl.targetZoom;
  }
});
window.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2) {
    const dist = twoFingerDist();
    if (dist > 0 && pinchBaseDist > 0) {
      // 双指张开 → 放大（镜头拉近），双指收拢 → 缩小（镜头拉远）
      app.ctrl.targetZoom = clampZoom(pinchBaseZoom * (pinchBaseDist / dist));
    }
    return;
  }
  if (!dragging) {
    // 书堆形态：悬停到书上时鼠标变成小手，提示可以点开
    if (currentShape === 'book' && e.pointerType !== 'touch' && performance.now() - lastHoverPick > 70) {
      lastHoverPick = performance.now();
      const recipe = app.pickBook(e.clientX, e.clientY);
      container.style.cursor = recipe >= 0 ? 'pointer' : '';
    }
    return;
  }
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
  app.ctrl.targetRotY += dx * 0.0065;
  app.ctrl.targetRotX = Math.max(-0.42, Math.min(0.55, app.ctrl.targetRotX + dy * 0.0045));
  lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointerup', (e) => {
  pointers.delete(e.pointerId);
  if (dragging && !moved) {
    if (currentShape === 'book') {
      // 点中哪本书，就翻开哪本书
      const recipe = app.pickBook(e.clientX, e.clientY);
      if (recipe >= 0) openBookModal(recipe);
    } else {
      app.hitTestWish(e.clientX, e.clientY);
    }
  }
  if (pointers.size === 0) dragging = false;
});
window.addEventListener('pointercancel', (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) dragging = false;
});
container.addEventListener('wheel', (e) => {
  e.preventDefault();
  app.ctrl.targetZoom = clampZoom(app.ctrl.targetZoom + e.deltaY * 0.016);
}, { passive: false });

// 2. 四大主题、19 款形态（5 组分类）、重播点亮与钻石银河雨
function setShapeCat(catKey) {
  if (!SHAPE_MENU.some((g) => g.key === catKey)) return;
  document.querySelectorAll('#shapeCatGroup [data-shape-cat]').forEach((b) => {
    const on = b.dataset.shapeCat === catKey;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('#shapeGroup .pill').forEach((b) => { b.hidden = b.dataset.cat !== catKey; });
}
function selectShape(shapeKey, label) {
  const cat = SHAPE_CAT[shapeKey];
  if (cat) setShapeCat(cat);
  document.querySelectorAll('#shapeGroup .pill').forEach((b) => {
    const on = b.dataset.shape === shapeKey;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('[data-shape-quick]').forEach((b) => b.classList.toggle('active', b.dataset.shapeQuick === shapeKey));
  app.setShape(shapeKey);
  currentShape = shapeKey;
  container.style.cursor = '';
  if (shapeKey !== 'book') closeBookModal();
  if (shapeKey === 'book' && label) showToast('形态变换：书堆圣诞树 · 点任意一本书翻开它 📖');
  else if (label || SHAPE_LABELS[shapeKey]) showToast(`形态变换：${SHAPE_LABELS[shapeKey] || label}`);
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
  showToast(`已切换圣诞树主题：${btn.textContent}`);
});

// ── MBTI 十六型星图：切换配色、题字、档案卡、文案与海报 ──
// 「不选人格」时的通用档案（无 MBTI 类型，标题、海报用）
const NONE_TYPE = {
  code: '', name: '', en: '', arc: '满目星河', tagline: 'A GALAXY IN EVERY GAZE',
  to: '', motto: '愿你的眼里，永远有整片星河。',
  star: 'MILKY WAY · RA 00h00m00s · DEC ±0°',
};

// ── 写上名字：顶部整块替换为「Dear，你的名字」（只存本机浏览器，不上传） ──
const DEAR_KEY = 'xinghe_dear_name';
const DEAR_MAX_LEN = 12;
let dearName = '';
try { dearName = (localStorage.getItem(DEAR_KEY) || '').trim().slice(0, DEAR_MAX_LEN); } catch { /* 无法读 localStorage 时按未设置处理 */ }

// 名字生效时隐藏原题字 / 节庆小字 / 类型标签，只显示 Dear 抬头；清除后恢复
// （SVG 元素不支持 hidden 属性，统一用 .top-header.dear-on 的 CSS 控制显隐）
function syncDearHeader() {
  const on = !!dearName;
  $('topHeader').classList.toggle('dear-on', on);
  $('dearTitle').hidden = !on;
  if (on) $('dearName').textContent = dearName;
  const label = $('nameBtnLabel');
  if (label) label.textContent = on ? dearName : '写上名字';
  $('nameBtn').setAttribute('aria-label', on ? `修改名字（当前：${dearName}）` : '写上你的名字');

  // 心愿 / 祝福弹窗与品牌署名：写了名字就用名字，否则回落到当前人格的默认对象
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || null) : NONE_TYPE;
  const target = dearName || (type?.to || '');
  const to = target ? `，送给${target}` : '';
  $('wishTip').textContent = `写下一句话，它会化成一颗星挂在树上${to}；只保存在这台设备的浏览器里，不上传。`;
  $('wishInput').placeholder = target ? `写一句想对${target}说的话…（最多 40 字）` : '写下此刻的一句星语…（最多 40 字）';
  $('heartTip').textContent = `也可以写下一段关于心雨与点亮的祝福——自己写，或替${target || '别人'}写；只保存在这台设备的浏览器里，不上传。`;
  $('brandMode').textContent = target
    ? `· 星河成树 · for ${target}`
    : (currentTypeCode ? '· 星河成树 · 16 型星图' : '· 星河成树');
}

const nameModal = $('nameModal');
function openNameModal() {
  setDockOpen(false);
  $('nameInput').value = dearName;
  $('nameClearBtn').hidden = !dearName;
  nameModal.hidden = false;
  setTimeout(() => $('nameInput').focus(), 30);
}
function closeNameModal() { nameModal.hidden = true; }
function saveDearName() {
  const v = $('nameInput').value.trim().slice(0, DEAR_MAX_LEN);
  if (!v) { showToast('先写下你的姓名或昵称呀'); return; }
  dearName = v;
  try { localStorage.setItem(DEAR_KEY, dearName); } catch { /* 隐私模式等无法写入时仅本次生效 */ }
  syncDearHeader();
  closeNameModal();
  showToast(`抬头已写好：Dear，${dearName} ✦`);
}
function clearDearName() {
  dearName = '';
  try { localStorage.removeItem(DEAR_KEY); } catch { /* 忽略 */ }
  syncDearHeader();
  closeNameModal();
  showToast('已恢复默认抬头');
}
$('nameBtn').addEventListener('click', openNameModal);
$('nameCancelBtn').addEventListener('click', closeNameModal);
$('nameClearBtn').addEventListener('click', clearDearName);
$('nameSaveBtn').addEventListener('click', saveDearName);
nameModal.addEventListener('click', (e) => { if (e.target === nameModal) closeNameModal(); });
$('nameInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); saveDearName(); }
});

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

  document.title = '星河圣诞树 · 星河成树';
  $('arcTitlePath').textContent = NONE_TYPE.arc;
  $('titlePlain').textContent = NONE_TYPE.arc;
  $('arcTitleSvg').setAttribute('aria-label', NONE_TYPE.arc);
  $('typeTag').hidden = true;
  $('typeMeta').textContent = '星河成树';
  $('bpCoordTl').textContent = NONE_TYPE.star;
  $('bpCoordTr').textContent = NONE_TYPE.tagline;

  // 不选人格时收起 MBTI 星图档案卡与左侧拉手
  $('typePanel').hidden = true;
  $('panelTabBtn').hidden = true;
  $('typePanel').setAttribute('aria-label', '星图档案');
  $('panelChart').innerHTML = '';
  $('panelXingguan').textContent = '';

  syncDearHeader();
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
  document.title = `星河圣诞树 · ${type.arc} · ${code} 星图`;
  $('arcTitlePath').textContent = type.arc;
  $('titlePlain').textContent = type.arc;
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
  $('panelTabBtn').hidden = false;
  $('typePanel').setAttribute('aria-label', `${code} 星图档案：${type.arc}`);
  $('panelFile').textContent = `STAR FILE / ${String(idx + 1).padStart(2, '0')}`;
  $('panelType').textContent = code;
  $('panelName').textContent = type.arc;
  $('panelRole').textContent = `${type.name} · The ${type.en}`;
  $('panelMotto').textContent = type.motto;
  // 古星官 / 四象（自动匹配，待人工核对）
  const group = MBTI_GROUPS.find((g) => g.key === type.group);
  const xg = getXingguan(String(type.star || '').split(/\s+/)[0]);
  $('panelXingguan').textContent = xg && group
    ? `星官 · ${xg}　｜　四象 · ${group.siXiang}（${group.dir}方${group.element}）`
    : '';
  // 迷你亮星星图：该型亮星真实 RA/DEC + 所属星座连线
  const accent = (THEMES[`mbti_${code}`] || THEMES.intj).accent;
  $('panelChart').innerHTML = buildStarChart(type.star, accent);
  $('panelChart').setAttribute('aria-label', `${code} 亮星星图${xg ? `（${xg}）` : ''}：${type.star}`);
  $('panelFuncs').innerHTML = type.funcs.map(([k, d]) => `<li><b>${k}</b><span>${d}</span></li>`).join('');
  $('panelLetters').innerHTML = type.letters.map(([k, d]) => `<span>${k} ${d}</span>`).join('');

  // 入口按钮与弹层选中态（星语弹窗与品牌署名统一由 syncDearHeader 更新）
  $('mbtiBtn').textContent = '❖ MBTI 十六型星图';
  syncDearHeader();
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
// 默认进入时收起，与右侧菜单一致，只留左侧「✦ 星图」拉手
setPanelOpen(false);

function buildMbtiPicker() {
  const wrap = $('mbtiGroups');
  wrap.innerHTML = '';
  MBTI_GROUPS.forEach((g) => {
    const col = document.createElement('section');
    col.className = 'mbti-group';
    col.style.setProperty('--group-accent', g.accent);
    const head = document.createElement('div');
    head.className = 'mbti-group-head';
    head.innerHTML = `<span class="mbti-group-dot"></span><span class="mbti-group-name">${g.name}</span><span class="mbti-group-sx" title="四象彩蛋：${g.name} ↔ ${g.siXiang}（${g.dir}方 · ${g.element}）">${g.siXiang}</span><span class="mbti-group-code">${g.code}</span>`;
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
$('shapeCatGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shape-cat]');
  if (btn) setShapeCat(btn.dataset.shapeCat);
});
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
  heartLit = false;
  syncHeartUI();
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

// 祝福语点选器：混合随机抽一批（带原文出处）+ 换一批 + 点一条先填入输入框（可改后再发）
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setupPhrasePicker({ listEl, refreshBtn, targetEl, phrases, count }) {
  let selected = '';
  let batch = [];

  function renderList() {
    listEl.innerHTML = '';
    batch.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phrase-item' + (p.text === selected ? ' selected' : '');
      btn.title = '点一下填入输入框';
      const txt = document.createElement('span');
      txt.className = 'phrase-item-text';
      txt.textContent = p.text;
      const src = document.createElement('span');
      src.className = 'phrase-item-source';
      src.textContent = `— ${p.source}`;
      btn.append(txt, src);
      btn.addEventListener('click', () => {
        selected = p.text;
        targetEl.value = p.text;
        targetEl.focus();
        try { targetEl.setSelectionRange(p.text.length, p.text.length); } catch {}
        listEl.querySelectorAll('.phrase-item').forEach((b) => b.classList.toggle('selected', b === btn));
      });
      listEl.appendChild(btn);
    });
  }

  function reroll() {
    selected = '';
    batch = shuffle(phrases).slice(0, count);
    renderList();
  }

  refreshBtn.addEventListener('click', reroll);

  // 用户手动改写输入框后，取消列表里的选中高亮
  targetEl.addEventListener('input', () => {
    if (selected && targetEl.value !== selected) {
      selected = '';
      listEl.querySelectorAll('.phrase-item.selected').forEach((b) => b.classList.remove('selected'));
    }
  });

  reroll();

  return {
    reroll,
    clear() {
      selected = '';
      listEl.querySelectorAll('.phrase-item.selected').forEach((b) => b.classList.remove('selected'));
    },
  };
}

// 3. 心愿 / 星语：写在树上，只存本机
const wishLayer = $('wishLayer');
const wishModal = $('wishModal');
let wishes = loadWishes();
let wishLabels = [];
const wishPicker = setupPhrasePicker({
  listEl: $('wishPhraseList'),
  refreshBtn: $('wishPhraseRefresh'),
  targetEl: $('wishInput'),
  phrases: WISH_PHRASES,
  count: 5,
});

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
  wishPicker.reroll();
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
  wishPicker.clear();
  wishModal.hidden = true;
  syncWishes(true);
  app.launchWishStar();
  sfx.play('meteor');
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
const heartPicker = setupPhrasePicker({
  listEl: $('heartPhraseList'),
  refreshBtn: $('heartPhraseRefresh'),
  targetEl: $('heartInput'),
  phrases: HEART_PHRASES,
  count: 4,
});
let heartLit = false;
function syncHeartUI() {
  const off = $('heartOffBtn');
  if (off) off.hidden = !heartLit;
}
function extinguishHeart({ silent = false } = {}) {
  if (!heartLit) return;
  heartLit = false;
  app.resetHeart();
  syncHeartUI();
  if (!silent) showToast('已熄灭这颗心');
}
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
  heartPicker.reroll();
  renderHearts();
  heartModal.hidden = false;
  heartLit = true;
  app.triggerHeart();
  sfx.play('heart');
  syncHeartUI();
  showToast('心雨落下，一颗心被点亮了 ♥');
  setTimeout(() => $('heartInput').focus(), 30);
}
function closeHeartModal() {
  heartModal.hidden = true;
  extinguishHeart({ silent: true });
}

$('heartBtn').addEventListener('click', openHeartModal);
$('heartOffBtn').addEventListener('click', () => {
  heartModal.hidden = true;
  extinguishHeart();
});
$('heartCloseBtn').addEventListener('click', closeHeartModal);
$('heartCancelBtn').addEventListener('click', closeHeartModal);
heartModal.addEventListener('click', (e) => { if (e.target === heartModal) closeHeartModal(); });

$('heartSendBtn').addEventListener('click', () => {
  const txt = $('heartInput').value.trim();
  if (!txt) { showToast('先写下一段祝福呀'); return; }
  hearts = addHeart(txt, $('heartAuthor').value);
  $('heartInput').value = '';
  $('heartAuthor').value = '';
  heartPicker.clear();
  heartModal.hidden = true;
  renderHearts();
  heartLit = true;
  app.triggerHeart();
  sfx.play('heart');
  syncHeartUI();
  showToast('祝福已留下，心雨正缓缓落下 ♥');
});
$('heartInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('heartSendBtn').click();
});
$('heartAuthor').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('heartSendBtn').click();
});
syncHeartUI();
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

// 画质档：标准（原生像素）/ 超清（1.35× 超采样）；卡顿会自动降分辨率保帧率
function syncQualityUI() {
  const mode = app.quality?.mode || 'ultra';
  document.querySelectorAll('#qualityGroup .pill').forEach((b) => {
    const on = b.dataset.quality === mode;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
syncQualityUI();
$('qualityGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-quality]');
  if (!btn || !app.quality) return;
  app.quality.setMode(btn.dataset.quality);
  syncQualityUI();
  showToast(btn.dataset.quality === 'ultra' ? '画质：超清（1.35× 超采样）' : '画质：标准（原生像素）');
});

async function makePoster() {
  const theme = THEMES[currentThemeKey] || THEMES.mbti_INTJ;
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || MBTI_BY_CODE.INTJ) : NONE_TYPE;
  try {
    await ensurePosterFonts();
    // 画布关闭了 preserveDrawingBuffer：导出前同步渲染一帧，保证读回的是当前完整画面
    app.renderSync?.();
    downloadPoster({ canvas: app.getCanvas(), wishes, accent: theme.accent, theme, type, format: posterFormat, dearName });
    showToast(`海报已生成（${posterFormat}），正在下载 ⎙`);
  } catch (err) {
    console.error('[星河圣诞树] 海报生成失败', err);
    showToast('海报生成失败，请刷新后再试');
  }
}
$('posterBtn').addEventListener('click', makePoster);
$('quickPosterBtn').addEventListener('click', makePoster);

// 书堆形态：点开一本书的弹层（左侧简介、右侧书中金句与圣诞祝语）
const bookModal = $('bookModal');
function openBookModal(recipe) {
  const b = BOOKS[recipe];
  if (!b) return;
  $('bookTitle').textContent = `《${b.title}》`;
  $('bookAuthor').textContent = `${b.author} 著`;
  $('bookIntro').textContent = b.intro;
  $('bookQuote').textContent = b.quote;
  $('bookQuoteFrom').textContent = `—— ${b.quoteFrom || b.author}`;
  $('bookBlessing').textContent = b.blessing;
  const dot = $('bookDot');
  dot.style.background = b.bg;
  dot.style.color = b.ink;
  bookModal.hidden = false;
  $('bookCloseBtn').focus();
}
function closeBookModal() { $('bookModal').hidden = true; }
$('bookCloseBtn').addEventListener('click', closeBookModal);
bookModal.addEventListener('click', (e) => { if (e.target === bookModal) closeBookModal(); });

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
    bookModal.hidden = true;
    closeVideoModal();
  }
});

// URL 参数 ?shape= 指定的初始形态（指定时不再自动巡演，直接展示该形态）
const URL_SHAPE = (new URLSearchParams(location.search).get('shape') || '').toLowerCase();
const HAS_URL_SHAPE = Object.keys(SHAPE_CAT).includes(URL_SHAPE);

// 初始化 16 型星图：支持 ?type=INFP 直接分享某一型、?type=none 不选人格，默认 INTJ
buildMbtiPicker();
{
  const code = (new URLSearchParams(location.search).get('type') || '').toUpperCase();
  if (code === 'NONE') applyNone({ silent: true, updateUrl: false });
  else applyType(MBTI_BY_CODE[code] ? code : 'INTJ', { silent: true, updateUrl: false });
  // 支持 ?shape=book / ring / galaxy / nebula 直接进入某一形态（默认星钻圣诞树）
  if (HAS_URL_SHAPE) selectShape(URL_SHAPE);
}

// 5. 音乐律动（欢乐颂默认 / 八音盒 / 圣诞快乐 / 本地音乐，全程离线）
let audioCtx = null, analyser = null, audioEl = null;
let audioMode = 'off'; // 'off' | 'ode' | 'box' | 'merry' | 'file'
let currentSong = DEFAULT_SONG;
let lastSource = DEFAULT_SONG; // 'ode' | 'box' | 'merry' | 'file'
const simEnergy = { bass: 0, mid: 0, treble: 0 };

async function ensureAudioCtx(waitMs = 0) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // 浏览器的自动播放解锁是异步的：一旦 AudioContext 变为运行态，巡演中音乐立刻补上
    audioCtx.addEventListener('statechange', () => {
      if (audioCtx.state === 'running' && autoPlay?.isActive() && audioMode === 'off') startMusic();
    });
  }
  if (audioCtx.state === 'suspended') {
    const resumed = audioCtx.resume().catch(() => {});
    if (waitMs > 0) await Promise.race([resumed, new Promise((r) => setTimeout(r, waitMs))]);
    else await resumed;
  }
  return audioCtx.state === 'running';
}

function syncMusicUI() {
  const on = audioMode !== 'off';
  const label = lastSource === 'file' ? '本地音乐' : SONGS[currentSong].name;
  $('musicNowName').textContent = label;
  const btn = $('musicBtn');
  btn.textContent = on ? '⏸ 暂停' : '▶ 播放';
  btn.classList.toggle('active', on);
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? '暂停当前音乐' : '播放当前音乐');
  btn.title = on ? `暂停：${label}` : `播放：${label}`;
  document.querySelectorAll('#songGroup .pill').forEach((b) => {
    const active = lastSource !== 'file' && b.dataset.song === currentSong;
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

let playSeq = 0; // 每次切歌 / 停播递增：快速连点时只有最后一次请求能生效

function stopAllAudio() {
  playSeq++;
  musicEngine.stop();
  if (audioEl) audioEl.pause();
  audioMode = 'off';
  simEnergy.bass = simEnergy.mid = simEnergy.treble = 0;
  syncMusicUI();
}

// 切到某一首内置曲目：返回 'ok' | 'stale'（被更新的一次点击取代）| 'fail'（音频没能启动）
async function startSynthSong(songId, { waitMs = 0, toast = false } = {}) {
  const seq = ++playSeq;
  currentSong = songId;
  lastSource = songId;
  if (audioEl) audioEl.pause();
  const ok = await musicEngine.start(songId, { waitMs });
  if (seq !== playSeq) return 'stale';
  if (!ok) {
    audioMode = 'off';
    syncMusicUI();
    return 'fail';
  }
  audioMode = songId;
  syncMusicUI();
  if (toast) showToast(MUSIC_TOAST[songId]);
  return 'ok';
}

const MUSIC_TOAST = {
  ode: '贝多芬《欢乐颂》已响起，看整片星河随节拍起舞 ♪',
  box: '八音盒已开启，看圣诞树轻轻律动 ♪',
  merry: '坂本龙一《圣诞快乐，劳伦斯先生》已响起，看圣诞树随琴声起舞 ♪',
};

async function startMusic({ waitMs = 0 } = {}) {
  if (audioMode !== 'off') return true;
  if (lastSource === 'file' && audioEl) {
    const running = await ensureAudioCtx(waitMs);
    if (!running) return false;
    playSeq++;
    musicEngine.stop();
    audioMode = 'file';
    await audioEl.play();
    syncMusicUI();
    showToast('圣诞树正随本地音乐律动 ♪');
    return true;
  }
  const songId = SONGS[lastSource] ? lastSource : currentSong;
  return (await startSynthSong(songId, { waitMs, toast: true })) === 'ok';
}

// 自动巡演进场先尝试开音乐；若浏览器策略拦截，则在其后首次点击 / 按键时自动补开（无提示）
function tryAutoStartMusic() {
  if (audioMode !== 'off') return Promise.resolve(true);
  return startMusic({ waitMs: 180 });
}

$('musicBtn').addEventListener('click', async () => {
  if (audioMode !== 'off') { stopAllAudio(); return; }
  await startMusic();
});

// 点曲目 = 「点哪首就只放哪首」：正在放别的歌就立刻切过去；音乐原本关着也顺手打开
$('songGroup').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-song]');
  if (!btn || !SONGS[btn.dataset.song]) return;
  const songId = btn.dataset.song;
  if (audioMode === songId && musicEngine.isPlaying()) return; // 正在放的就是这首，不打断
  const res = await startSynthSong(songId, { toast: true });
  if (res === 'fail') showToast(`已选择：${SONGS[songId].name}（${SONGS[songId].sub}）`);
});

$('musicFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await ensureAudioCtx();
  playSeq++;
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

// 轻音效开关（音乐与律动组内，默认关闭，记在本机）
function syncSfxUI() {
  const on = sfx.isEnabled();
  const btn = $('sfxBtn');
  btn.textContent = `✦ 轻音效：${on ? '开' : '关'}`;
  btn.classList.toggle('active', on);
  btn.setAttribute('aria-pressed', String(on));
}
$('sfxBtn').addEventListener('click', async () => {
  const next = !sfx.isEnabled();
  sfx.setEnabled(next);
  if (next) {
    await ensureAudioCtx();
    sfx.play('lit'); // 开启时当场试听一声
  }
  syncSfxUI();
  showToast(next ? '轻音效已开启：流星 / 点亮 / 心雨会有轻声 ✦' : '轻音效已关闭');
});
syncSfxUI();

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
  } else if (audioMode === 'ode' || audioMode === 'box' || audioMode === 'merry') {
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
  shape: 4.5,     // 形态展示停留（形态切换无内置时长，取 4.5s 够看清变化）
  rain: 8,        // 钻石银河雨：scene.js triggerDiamondRain(8.0)
  aurora: 7.5,    // 极光星潮：effects.js triggerAuroraRise(7.5)
  firework: 3.6,  // 一朵五彩烟花：粒子寿命约 2.6s + 扩散
  wish: 5.6,      // 许愿流星：螺旋 1/0.48≈2.1s + 终点烟花约 3.5s
};

function buildAutoSteps() {
  const steps = [];
  let t = SHOW_DUR.intro;
  const add = (dur, run) => {
    steps.push({ at: t, dur, run });
    t += dur;
  };

  // 巡演只切形态、不改配色：一个人格 / 已选主题对应固定颜色，颜色始终归位
  add(SHOW_DUR.shape, () => { restoreShowLook(); selectShape('ring'); showToast('自动巡演 · 璀璨星环 ◎'); });
  add(SHOW_DUR.shape, () => { selectShape('galaxy'); showToast('自动巡演 · 银河漩涡'); });
  add(SHOW_DUR.shape, () => { selectShape('nebula'); showToast('自动巡演 · 散落星云 ✧'); });
  add(SHOW_DUR.shape, () => { selectShape('book'); showToast('自动巡演 · 书堆圣诞树 ▤'); });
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
  // 点亮一颗心由用户主动触发，不放进巡演，避免首页默认出现爱心且长期不散
  add(SHOW_DUR.wish, () => { app.launchWishStar(); showToast('自动巡演 · 流星划过树梢，点亮心愿星 ★'); });
  add(SHOW_DUR.rain, () => {
    restoreShowLook();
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
      return ok;
    },
    stop: () => { stopAllAudio(); },
  },
  onState: (state) => {
    if (state === 'start') {
      syncAutoUI(true);
      return;
    }
    syncAutoUI(false);
    restoreShowLook();
    extinguishHeart({ silent: true });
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
  heartLit = false;
  syncHeartUI();
  showToast('自动巡演开始，星河为你开场 ✦');
  autoPlay.start();
}
autoQuickBtn.addEventListener('click', toggleAutoShow);
autoDockBtn.addEventListener('click', toggleAutoShow);

// 进页自动开始；系统开启「减少动态效果」时不自动播放（仍可手动点按钮开启）
const PREFERS_REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
if (!PREFERS_REDUCED && !HAS_URL_SHAPE) toggleAutoShow();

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
        const res = await startSynthSong(songId);
        if (res !== 'ok') return [];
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
  // 已在页面顶部写了名字时，短视频的名字默认带上它（仍可改或清空）
  if (dearName && !$('videoName').value.trim()) $('videoName').value = dearName;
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
  // 录制脚本里的心雨只属于短片，结束后把实时画面恢复干净
  app.resetHeart();
  heartLit = false;
  syncHeartUI();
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
