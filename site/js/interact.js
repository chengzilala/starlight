// 星河圣诞树 · 交互控制：旋转缩放、主题形态、心愿星、分享海报与音乐律动
// 二次开发自 Caleb-Freya/diamond-starlight-tree（MIT License, Copyright (c) 2026 Mian & ShenYan）
import { createStarlightScene } from './scene.js';
import { THEMES } from './config.js';
import { MBTI_TYPES, MBTI_GROUPS, MBTI_BY_CODE } from './mbti.js';
import { loadWishes, addWish, removeWish } from './wishStore.js';
import { loadHearts, addHeart, removeHeart, PRESET_HEART_BLESSING } from './heartStore.js';
import { ABOUT } from './about.js';
import { downloadPoster, POSTER_FORMATS } from './poster.js';
import { buildStarChart } from './starchart.js';
import { initA11y } from './a11y.js';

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
$('heartPreset').textContent = PRESET_HEART_BLESSING.text;
$('heartPresetAuthor').textContent = `— ${PRESET_HEART_BLESSING.author}`;

function renderHearts() {
  const wall = $('heartWall');
  if (!hearts.length) {
    wall.innerHTML = '<div class="heart-item heart-empty">还没有访客祝福，写下第一段吧</div>';
    return;
  }
  wall.innerHTML = '';
  // 按署名分组：同一位星客的祝福归到一组（组内按时间倒序）
  const groups = new Map();
  hearts.forEach((h) => {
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
      body.append(txt, meta);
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
      row.append(body, del);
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

function makePoster() {
  const theme = THEMES[currentThemeKey] || THEMES.mbti_INTJ;
  const type = currentTypeCode ? (MBTI_BY_CODE[currentTypeCode] || MBTI_BY_CODE.INTJ) : NONE_TYPE;
  try {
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
  }
});

// 初始化 16 型星图：支持 ?type=INFP 直接分享某一型、?type=none 不选人格，默认 INTJ
buildMbtiPicker();
{
  const code = (new URLSearchParams(location.search).get('type') || '').toUpperCase();
  if (code === 'NONE') applyNone({ silent: true, updateUrl: false });
  else applyType(MBTI_BY_CODE[code] ? code : 'INTJ', { silent: true, updateUrl: false });
}

// 5. 音乐律动（八音盒 / 本地音乐，全程离线）
let audioCtx = null, analyser = null, audioEl = null;
let audioMode = 'off'; // 'off' | 'box' | 'file'
let boxTimer = null;

const BOX_NOTES = [
  [523.25, 261.63], [659.25, 0], [783.99, 329.63], [659.25, 0],
  [880.0, 349.23], [783.99, 0], [659.25, 329.63], [587.33, 293.66],
  [523.25, 261.63], [587.33, 0], [659.25, 329.63], [783.99, 0],
  [1046.5, 392.0], [880.0, 0], [783.99, 329.63], [659.25, 261.63],
];
let noteIdx = 0;
const simEnergy = { bass: 0, mid: 0, treble: 0 };

async function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
}

function stopAllAudio() {
  clearInterval(boxTimer);
  if (audioEl) audioEl.pause();
  audioMode = 'off';
  simEnergy.bass = simEnergy.mid = simEnergy.treble = 0;
  $('musicBtn').textContent = '♪ 八音盒律动：关';
  $('musicBtn').classList.remove('active');
}

function strikeTone(freq, vol, dur, type = 'sine') {
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0008, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(vol, audioCtx.currentTime + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0005, audioCtx.currentTime + dur);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + dur + 0.03);
}

function playBoxNote() {
  if (audioMode !== 'box' || !audioCtx) return;
  const [mel, bass] = BOX_NOTES[noteIdx++ % BOX_NOTES.length];
  strikeTone(mel, 0.08, 1.05, 'sine');
  strikeTone(mel * 2, 0.018, 0.55, 'triangle');
  if (bass > 0) { strikeTone(bass, 0.065, 1.2, 'sine'); simEnergy.bass = 1.0; }
  else simEnergy.bass = Math.max(simEnergy.bass, 0.45);
  simEnergy.mid = 0.88; simEnergy.treble = 0.95;
}

$('musicBtn').addEventListener('click', async () => {
  if (audioMode === 'box' || audioMode === 'file') { stopAllAudio(); return; }
  await ensureAudioCtx();
  stopAllAudio();
  if (audioEl) {
    audioMode = 'file';
    await audioEl.play();
    $('musicBtn').textContent = '♪ 本地音乐律动：开';
    $('musicBtn').classList.add('active');
    showToast('星海海浪正随本地音乐律动 ♪');
  } else {
    audioMode = 'box';
    playBoxNote();
    boxTimer = setInterval(playBoxNote, 560);
    $('musicBtn').textContent = '♪ 八音盒律动：开';
    $('musicBtn').classList.add('active');
    showToast('八音盒已开启，看星海轻轻律动 ♪');
  }
});

$('musicFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await ensureAudioCtx();
  stopAllAudio();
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
  $('musicBtn').textContent = '♪ 本地音乐律动：开';
  $('musicBtn').classList.add('active');
  showToast(`已载入：${file.name} ♪`);
});

const freqData = new Uint8Array(128);
(function tickBeat() {
  requestAnimationFrame(tickBeat);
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
  } else if (audioMode === 'box') {
    simEnergy.bass *= 0.945;
    simEnergy.mid *= 0.955;
    simEnergy.treble *= 0.93;
    tBass = simEnergy.bass;
    tMid = simEnergy.mid;
    tTreble = simEnergy.treble;
  }
  app.ctrl.bass += (tBass - app.ctrl.bass) * 0.22;
  app.ctrl.mid += (tMid - app.ctrl.mid) * 0.2;
  app.ctrl.treble += (tTreble - app.ctrl.treble) * 0.24;
  app.ctrl.beat = Math.min(1.1, app.ctrl.bass * 0.65 + app.ctrl.treble * 0.35);
})();

initA11y();
