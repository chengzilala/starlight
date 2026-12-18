// 星河圣诞树 · 分享海报（纯前端 canvas 合成，导出 PNG，不依赖后端）
// 支持 3 种版式：4:5（1080×1350，默认）/ 3:4（1080×1440）/ 9:16（1080×1920）
import { getXingguan } from './constellations.js';
const W = 1080;
export const POSTER_FORMATS = {
  '4:5': { h: 1350, suffix: '' },
  '3:4': { h: 1440, suffix: '-3x4' },
  '9:16': { h: 1920, suffix: '-9x16' },
};
const DEFAULT_FORMAT = '4:5';

function drawCoverImage(ctx, img, x, y, w, h) {
  const iw = img.width || 1, ih = img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale, sh = h / scale;
  const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function fitText(ctx, text, maxWidth) {
  let s = String(text || '');
  if (ctx.measureText(s).width <= maxWidth) return s;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

// 固定种子的小星点，让海报空处有细碎星光
function drawStars(ctx, count, color, w, h) {
  let seed = 20261217;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const x = rand() * w, y = rand() * h, r = 0.6 + rand() * 1.6;
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function hexToRgba(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return `rgba(255, 255, 255, ${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const DEFAULT_THEME = {
  bgTop: '#050318', bgMid: '#1b1046', bgBot: '#03020c', seaCrest: '#f1e8ff', accent: '#b9a2ff',
};
const DEFAULT_TYPE = { code: 'INTJ', name: '建筑师', en: 'Architect', arc: '满目星河', to: '满目星河', motto: '愿你的眼里，永远有整片星河。' };

export function buildPoster({ canvas, wishes, accent = '#b9a2ff', theme, type, format = DEFAULT_FORMAT, dearName = '' }) {
  const th = theme || DEFAULT_THEME;
  const tp = type || DEFAULT_TYPE;
  const fmt = POSTER_FORMATS[format] || POSTER_FORMATS[DEFAULT_FORMAT];
  const H = fmt.h;
  const dear = String(dearName || '').trim().slice(0, 12);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // 1. 夜空底色（跟随当前 MBTI 主题）
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, th.bgTop || DEFAULT_THEME.bgTop);
  bg.addColorStop(0.55, th.bgMid || DEFAULT_THEME.bgMid);
  bg.addColorStop(1, th.bgBot || DEFAULT_THEME.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawStars(ctx, Math.round(140 * (H / 1350)), th.seaCrest || '#ece3ff', W, H);

  // 2. 顶部标题（写了名字显示「Dear，名字」，否则显示当前人格题字；过长时自动缩字号）
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbf8ff';
  const titleFont = '"Xinghe Latin", "Xinghe Display", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';
  const titleText = dear ? `Dear，${dear}` : tp.arc;
  let titleSize = 76;
  ctx.font = `400 ${titleSize}px ${titleFont}`;
  while (titleSize > 40 && ctx.measureText(titleText).width > W - 160) {
    titleSize -= 4;
    ctx.font = `400 ${titleSize}px ${titleFont}`;
  }
  ctx.shadowColor = accent;
  ctx.shadowBlur = 28;
  ctx.fillText(titleText, W / 2, 132);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
  ctx.font = '500 26px "Xinghe Latin", "Xinghe Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const metaLine = tp.code
    ? `${tp.code} ${tp.name} · ${tp.en} · 每颗星是一份星语`
    : (dear ? '星河成树 · 每颗星是一份星语' : `${tp.arc} · 星河成树 · 每颗星是一份星语`);
  ctx.fillText(metaLine, W / 2, 186);
  // 古星官一行（如「奎宿 · 西方白虎」；不选人格时无对应星座则跳过）
  const xg = tp.code ? getXingguan(String(tp.star || '').split(/\s+/)[0]) : '';
  if (xg) {
    ctx.fillStyle = hexToRgba(accent, 0.82);
    ctx.font = '500 21px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.fillText(`星官 · ${xg}`, W / 2, 214);
  }

  // 3. 中间画面：当前星河树截图（高度随版式按比例伸缩）
  const imgX = 64, imgY = 230, imgW = W - 128, imgH = Math.round(H * 0.52);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(imgX, imgY, imgW, imgH, 32);
  ctx.clip();
  ctx.fillStyle = th.bgTop || DEFAULT_THEME.bgTop;
  ctx.fillRect(imgX, imgY, imgW, imgH);
  try {
    drawCoverImage(ctx, canvas, imgX, imgY, imgW, imgH);
  } catch {
    // 画面读取失败时保留纯色底，不影响出图
  }
  ctx.restore();
  ctx.strokeStyle = hexToRgba(accent, 0.45);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(imgX, imgY, imgW, imgH, 32);
  ctx.stroke();

  // 4. 心愿列表（最多 5 条）
  const list = Array.isArray(wishes) ? wishes.slice(0, 5) : [];
  ctx.textAlign = 'left';
  ctx.font = '400 30px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const startY = imgY + imgH + 76;
  if (list.length) {
    list.forEach((w, i) => {
      const y = startY + i * 54;
      ctx.fillStyle = accent;
      ctx.fillText('★', 96, y);
      ctx.fillStyle = 'rgba(250, 248, 255, 0.92)';
      ctx.fillText(fitText(ctx, w.text, W - 220), 146, y);
    });
  } else {
    ctx.fillStyle = 'rgba(250, 248, 255, 0.74)';
    ctx.fillText(tp.motto || DEFAULT_TYPE.motto, 96, startY);
  }

  // 5. 底部日期与署名
  const date = new Date().toLocaleDateString('zh-CN');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.font = '400 24px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.fillText(date, 96, H - 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(252, 250, 255, 0.88)';
  ctx.font = '500 26px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const target = dear || tp.to;
  ctx.fillText(target ? `i雅俗共赏 · 为 ${target} 而作` : (tp.code ? `i雅俗共赏 · ${tp.code} 星图` : 'i雅俗共赏 · 星河成树'), W - 96, H - 58);

  return cv;
}

// 导出前先让 canvas 用到的本地字体就绪，避免首图仍画成系统回退字体
export async function ensurePosterFonts() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.all([
      document.fonts.load('400 76px "Xinghe Latin"'),
      document.fonts.load('400 76px "Xinghe Display"', '满目星河圣诞快乐'),
    ]);
  } catch {
    // 字体加载失败时保留系统字体回退，不阻断海报导出
  }
}

export function downloadPoster(opts) {
  const cv = buildPoster(opts);
  const url = cv.toDataURL('image/png');
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  a.href = url;
  const tp = opts?.type || DEFAULT_TYPE;
  const dear = String(opts?.dearName || '').trim().slice(0, 12);
  const fmt = POSTER_FORMATS[opts?.format] || POSTER_FORMATS[DEFAULT_FORMAT];
  const base = dear ? `Dear-${dear}` : tp.arc;
  a.download = `${base}-${tp.code || '星河成树'}-星图-${stamp}${fmt.suffix}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return cv;
}
