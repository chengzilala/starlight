// 星河圣诞树 · 十四款新形态高保真渲染层（新增模块）
// 把 demo/shapes.html 里选款的 14 款形态正式接入站点：
// Canvas 2D 逐帧绘制 → CanvasTexture → 相机前全屏平面（能进后期泛光 / 抗锯齿，也能被海报与短视频录进去）。
// 方向来源：plan/形态参考_T-009.md；选款示意：demo/shapes.html。
import * as THREE from 'three';

// 形态元数据：名称 / 分类 / 一句说明；opaque=true 的形态自带不透明底（素笺 / 墨蓝）
export const FORM_SHAPES = {
  a1: { name: '星轨年轮树', cat: 'starry', desc: '一圈圈略微倾斜的星轨叠成锥形，像行星轨道也像年轮——一圈一年、一圈一段记忆。' },
  a2: { name: '星座连线树', cat: 'starry', desc: '亮星作节点、细金线连成树形星图，树顶是北极星；点一颗星就是点亮一份心愿。' },
  a3: { name: '流星光轨树', cat: 'starry', desc: '上百条流星沿锥面弧线掠过，拖尾光迹勾勒出树的轮廓——静态像树，动起来是流星雨。' },
  a5: { name: '烟花定格树', cat: 'starry', desc: '一朵朵烟花在夜空绽开、恰好拼成一棵树，火花缓缓闪烁。' },
  a6: { name: '极光丝绸树', cat: 'starry', desc: '几条极光渐变飘带一圈圈缠成锥形，青绿过渡到淡金与紫，缓缓呼吸起伏。' },
  b1: { name: '书长出星河', cat: 'paper', desc: '一本摊开的书上，粒子星河从书页中央升起聚成一棵树——「书中自有星河」。' },
  b2: { name: '纸雕树', cat: 'paper', desc: '6 层镂空纸片叠成锥形，纸纹 + 旧金细边，素笺白底配朱红落款。', opaque: true, bg: ['#f7f2e7', '#e6dcc8'] },
  b3: { name: '文字树', cat: 'paper', desc: '把心愿短句、祝福语按锥形排成一棵树，字句随呼吸点亮。' },
  c1: { name: '朱砂印章树', cat: 'oriental', desc: '一枚枚朱砂小印（星 / 愿 / 安 / 福 / 乐…）层层堆成树，素笺底 + 朱红落款「i雅俗共赏」。', opaque: true, bg: ['#f8f3e8', '#e7dcc7'] },
  c2: { name: '纸鸢线稿树', cat: 'oriental', desc: '细金线从树下牵起一只只线稿纸鸢，层叠成树锥，线上缀星点，右下朱砂印。' },
  c3: { name: '书法字树', cat: 'oriental', desc: '「平安喜乐 / 星河长明 / 所愿皆成 / 圣诞快乐」由上而下写成一棵锥形树，墨蓝底米金字 + 朱砂印。', opaque: true, bg: ['#0a1226', '#03050c'] },
  c4: { name: '水墨留白树', cat: 'oriental', desc: '素笺底、水墨飞白写出锥形树，墨点散作星尘，远山淡墨一枚朱砂印。', opaque: true, bg: ['#fafaf7', '#efeae0'] },
  d1: { name: '旧金细线树', cat: 'minimal', desc: '墨蓝底 + 旧金细线一圈圈盘成树，点缀米金亮星，像长曝光的光绘轨迹。' },
  d2: { name: '钻石线框树', cat: 'minimal', desc: '整棵树是钻石切面线框，层层八面体自下而上收窄，折射微光。' },
};

// 菜单分类规划：5 组 19 款（经典 4 + 星海 5 + 书卷 4 + 中式 4 + 光影 2）
export const SHAPE_MENU = [
  { key: 'core', name: '经典', tip: '星海主形态', shapes: ['tree', 'ring', 'galaxy', 'nebula'] },
  { key: 'starry', name: '星海', tip: '星轨 / 星座 / 流星 / 烟花 / 极光', shapes: ['a1', 'a2', 'a3', 'a5', 'a6'] },
  { key: 'paper', name: '书卷', tip: '书籍与纸感', shapes: ['book', 'b1', 'b2', 'b3'] },
  { key: 'oriental', name: '中式', tip: 'i雅俗共赏 东方雅趣', shapes: ['c1', 'c2', 'c3', 'c4'] },
  { key: 'minimal', name: '光影', tip: '极简线条与线框', shapes: ['d1', 'd2'] },
];

// 核心形态名称（与 scene.js 内置 5 形态一致）
export const CORE_SHAPE_NAMES = {
  tree: '星钻圣诞树',
  ring: '璀璨星环',
  galaxy: '银河漩涡',
  nebula: '散落星云',
  book: '书堆圣诞树',
};

/* ---------- 通用工具 ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TAU = Math.PI * 2;
const radAt = (y) => ((0.85 - y) / 1.7) * 0.74;
const SERIF = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';

function stars(n, seed, alpha) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    out.push({ x: (r() - 0.5) * 2.2, y: (r() - 0.5) * 2.0, z: (r() - 0.5) * 1.4, s: 0.6 + r() * 1.6, c: '210,225,255', a: (alpha || 0.5) * (0.25 + r() * 0.75) });
  }
  return out;
}

function bgFill(ctx, W, H, c1, c2) {
  if (!c2) { ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H); return; }
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// 通用 3D 点云投影绘制（y 向上，ang 为绕 Y 轴角度）
function draw3(ctx, W, H, pts, ang, opt) {
  opt = opt || {};
  ctx.globalCompositeOperation = 'lighter';
  const cx = W / 2, cy = H * 0.52, S = Math.min(W, H) * 0.40;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (const p of pts) {
    const xr = p.x * ca - p.z * sa, zr = p.x * sa + p.z * ca;
    const d = 2.6 / (2.6 + zr);
    const px = cx + xr * S * d, py = cy - (p.y + (opt.lift || 0)) * S * d;
    const r = Math.max(0.5, p.s * S * d * 0.012), a = Math.min(1, (p.a == null ? 1 : p.a) * d * 0.9);
    ctx.fillStyle = `rgba(${p.c},${a})`;
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function proj(W, H, x, y, z, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang), xr = x * ca - z * sa, zr = x * sa + z * ca;
  const d = 2.6 / (2.6 + zr), S = Math.min(W, H) * 0.40;
  return [W / 2 + xr * S * d, H * 0.52 - y * S * d, d];
}

function seal(ctx, cx, cy, s, ch, rot) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0);
  ctx.fillStyle = '#c8452b';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.14);
  else ctx.rect(-s / 2, -s / 2, s, s);
  ctx.fill();
  ctx.fillStyle = '#fbf3e4'; ctx.font = `600 ${s * 0.62}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, 0, s * 0.04);
  ctx.restore();
}

/* ---------- 各形态的静态数据（只算一次，逐帧只画） ---------- */
const DATA = {};

// A1 星轨年轮树
DATA.a1 = (() => {
  const r = rng(11), pts = stars(170, 12, 0.5);
  for (let i = 0; i < 20; i++) {
    const y = -0.82 + i * 0.086, rad = radAt(y) * 0.95, n = 80 + i * 4, tilt = (r() - 0.5) * 0.5;
    for (let k = 0; k < n; k++) {
      if (r() < 0.3) continue;
      const th = r() * TAU;
      pts.push({ x: Math.cos(th) * rad, y: y + Math.sin(th) * rad * tilt * 0.5, z: Math.sin(th) * rad, c: r() < 0.16 ? '255,242,206' : '230,194,120', s: r() < 0.12 ? 2.3 : 0.8 + r() * 0.8, a: 0.45 + r() * 0.5 });
    }
  }
  pts.push({ x: 0, y: 0.93, z: 0, c: '255,245,220', s: 3.4, a: 1 }, { x: 0, y: 0.93, z: 0, c: '255,220,150', s: 7, a: 0.28 });
  return { pts };
})();

// A2 星座连线树
DATA.a2 = (() => {
  const r = rng(21);
  const ys = [-0.74, -0.52, -0.30, -0.08, 0.14, 0.36, 0.58], ns = [5, 5, 4, 4, 3, 2, 1], rows = [];
  ys.forEach((y, i) => {
    const rad = radAt(y) * 0.92, row = [];
    for (let k = 0; k < ns[i]; k++) {
      const x = ns[i] === 1 ? 0 : -rad + (k / (ns[i] - 1)) * rad * 2;
      row.push({ x, y: y + Math.sin(k * 2.1 + i) * 0.035, ph: r() * TAU, big: (i + k) % 3 === 0 });
    }
    rows.push(row);
  });
  return { rows, top: { x: 0, y: 0.86 } };
})();

// A3 流星光轨树
DATA.a3 = (() => {
  const r = rng(33), ms = [], base = stars(130, 34, 0.4);
  for (let i = 0; i < 150; i++) ms.push({ a0: r() * TAU, off: r(), sp: 0.16 + r() * 0.2, len: 0.05 + r() * 0.07, c: r() < 0.3 ? '255,238,200' : '170,208,255' });
  return { ms, base };
})();

// A5 烟花定格树
DATA.a5 = (() => {
  const r = rng(55), pts = stars(140, 56, 0.45), cols = ['255,214,130', '255,168,196', '150,220,255', '255,246,220'];
  for (let i = 0; i < 52; i++) {
    const y = -0.76 + r() * 1.5, rad = radAt(y) * (0.35 + r() * 0.7), th = r() * TAU;
    const cx = Math.cos(th) * rad, cz = Math.sin(th) * rad, col = cols[(r() * cols.length) | 0], n = 12 + ((r() * 14) | 0), sc = 0.06 + r() * 0.08;
    for (let k = 0; k < n; k++) {
      const a1 = r() * TAU, a2 = Math.acos(2 * r() - 1), d = sc * (0.45 + r() * 0.75);
      pts.push({ x: cx + Math.sin(a2) * Math.cos(a1) * d, y: y + Math.cos(a2) * d, z: cz + Math.sin(a2) * Math.sin(a1) * d, c: col, s: 0.9 + r() * 1.3, a: 0.55 + r() * 0.45, ph: r() * TAU });
    }
  }
  return { pts };
})();

// A6 极光丝绸树
DATA.a6 = (() => {
  const r = rng(77), pts = stars(120, 78, 0.4), cols = ['110,235,205', '150,250,190', '225,215,140', '170,150,255'];
  for (let b = 0; b < 4; b++) {
    for (let i = 0; i < 300; i++) {
      const u = i / 300, y = -0.84 + u * 1.62, th = u * TAU * (1.9 + b * 0.22) + b * 1.7, w = Math.sin(u * 9 + b) * 0.05;
      const rad = radAt(y) * (0.92 + w);
      pts.push({ x: Math.cos(th) * rad, y: y + Math.sin(u * 11 + b * 2) * 0.025, z: Math.sin(th) * rad, c: cols[(u * 3.99) | 0], s: 3.6 + r() * 2.6, a: 0.10 + r() * 0.10 });
    }
  }
  return { pts };
})();

// B1 翻开的书长出星河
DATA.b1 = (() => {
  const r = rng(101), pts = stars(120, 102, 0.4);
  for (let i = 0; i < 1300; i++) {
    const y = -0.15 + r() * 1.05, rad = ((0.78 - y) / 0.93) * 0.48 * Math.sqrt(r()), th = r() * TAU;
    pts.push({ x: Math.cos(th) * rad, y, z: Math.sin(th) * rad * 0.55, c: r() < 0.25 ? '170,215,255' : '240,210,150', s: 0.7 + r() * 1.1, a: 0.4 + r() * 0.5 });
  }
  const motes = Array.from({ length: 30 }, () => ({ o: r(), sp: 0.08 + r() * 0.1, a: (r() - 0.5) * 0.5 }));
  return { pts, motes };
})();

// B3 文字树
DATA.b3 = { rows: ['愿你所念皆星河', '所行皆坦途', '平安喜乐', '万事胜意', '岁岁欢愉', '星河长明'] };

// C1 朱砂印章树
DATA.c1 = (() => {
  const r = rng(301);
  const rows = [['星', '愿', '安', '福', '乐', '宁'], ['喜', '悦', '明', '长', '暖'], ['瑞', '吉', '心', '光'], ['如', '意', '平'], ['岁', '欢'], ['愉'], ['星']];
  return { rows: rows.map((row) => row.map((ch) => ({ ch, rot: (r() - 0.5) * 0.16 }))) };
})();

// C2 纸鸢线稿树
DATA.c2 = (() => {
  const r = rng(321), ks = [];
  for (let i = 0; i < 34; i++) {
    const y = -0.5 + r() * 1.28, rad = radAt(y) * 0.88, side = r() < 0.5 ? -1 : 1, x = side * rad * (0.35 + r() * 0.65);
    ks.push({ x, y, s: 0.045 + r() * 0.022, ph: r() * TAU, red: i === 6 });
  }
  return { ks, st: stars(110, 322, 0.35) };
})();

// C3 书法字树
DATA.c3 = { rows: ['平安喜乐', '星河长明', '所愿皆成', '岁岁欢愉', '圣诞快乐'] };

// C4 水墨留白树
DATA.c4 = (() => {
  const r = rng(441), dabs = [];
  for (let i = 0; i < 900; i++) {
    const u = Math.pow(r(), 0.75), y = -0.7 + u * 1.35, rad = ((0.78 - y) / 1.48) * 0.62 * Math.pow(r(), 0.45), th = r() * TAU;
    dabs.push({ x: Math.cos(th) * rad, y, z: Math.sin(th) * rad, s: 1 + r() * 5, a: 0.06 + r() * 0.2 });
  }
  return { dabs };
})();

// D1 旧金细线树
DATA.d1 = (() => {
  const pts = stars(160, 501, 0.5), r = rng(502);
  for (let h = 0; h < 7; h++) {
    for (let i = 0; i < 260; i++) {
      const u = i / 259, y = -0.82 + u * 1.66, th = u * TAU * 2.4 + h * (TAU / 7), rad = radAt(y) * 0.96 + (r() - 0.5) * 0.01;
      pts.push({ x: Math.cos(th) * rad, y: y + (r() - 0.5) * 0.012, z: Math.sin(th) * rad, c: r() < 0.22 ? '255,238,200' : '217,178,95', s: 0.9 + r() * 0.9, a: r() < 0.1 ? 0.95 : 0.42 + r() * 0.3 });
    }
  }
  pts.push({ x: 0, y: 0.95, z: 0, c: '255,244,214', s: 3.6, a: 1 }, { x: 0, y: 0.95, z: 0, c: '255,220,150', s: 8, a: 0.25 });
  return { pts };
})();

// D2 钻石线框树
DATA.d2 = { st: stars(140, 551, 0.45) };

/* ---------- 逐帧绘制（t 为进入该形态后的秒数，env.rot 为站点当前自转角） ---------- */
const DRAW = {};

DRAW.a1 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.pts, env.rot || 0);
};

DRAW.a2 = (ctx, W, H, t, env, d) => {
  const w = W / 2, h = H * 0.52, S = Math.min(W, H) * 0.40, sway = Math.sin(t * 0.35) * 0.03;
  const P = (p) => [w + (p.x + sway * (p.y + 1)) * S, h - p.y * S];
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(217,178,95,.42)';
  for (let i = 0; i < d.rows.length; i++) {
    const row = d.rows[i];
    ctx.beginPath();
    row.forEach((p, k) => { const q = P(p); if (k) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    ctx.stroke();
    if (i < d.rows.length - 1) {
      const nx = d.rows[i + 1];
      row.forEach((p, k) => {
        const q = P(p), r2 = P(nx[Math.min(nx.length - 1, k)]);
        ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke();
      });
    } else {
      const q = P(row[0]), s = P(d.top);
      ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(s[0], s[1]); ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  d.rows.flat().forEach((p) => {
    const q = P(p), al = 0.55 + 0.45 * Math.sin(t * 1.4 + p.ph), r = p.big ? 3.2 : 1.9;
    ctx.fillStyle = `rgba(255,236,190,${0.15 + 0.2 * al})`; ctx.beginPath(); ctx.arc(q[0], q[1], r * 3, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,246,224,${al})`; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.fill();
  });
  const s = P(d.top);
  ctx.strokeStyle = 'rgba(255,236,190,.75)'; ctx.lineWidth = 1.2;
  const L = 16 + Math.sin(t * 2) * 3;
  ctx.beginPath(); ctx.moveTo(s[0] - L, s[1]); ctx.lineTo(s[0] + L, s[1]); ctx.moveTo(s[0], s[1] - L); ctx.lineTo(s[0], s[1] + L); ctx.stroke();
  ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.arc(s[0], s[1], 4, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
};

DRAW.a3 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.base, (env.rot || 0) * 0.25, { lift: 0 });
  const ang = (env.rot || 0) * 1.25 + t * 0.04;
  ctx.globalCompositeOperation = 'lighter';
  for (const m of d.ms) {
    const u = (t * m.sp + m.off) % 1, y1 = 0.82 - u * 1.58, y0 = 0.82 - Math.max(0, u - m.len) * 1.58;
    const th = m.a0 + u * 0.7, rad1 = radAt(y1) * 0.96, rad0 = radAt(y0) * 0.96;
    const p1 = proj(W, H, Math.cos(th) * rad1, y1, Math.sin(th) * rad1, ang);
    const p0 = proj(W, H, Math.cos(th - 0.05) * rad0, y0, Math.sin(th - 0.05) * rad0, ang);
    const al = Math.sin(u * Math.PI) * 0.85;
    const g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, `rgba(${m.c},0)`); g.addColorStop(1, `rgba(${m.c},${al})`);
    ctx.strokeStyle = g; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    ctx.fillStyle = `rgba(255,250,235,${al})`; ctx.beginPath(); ctx.arc(p1[0], p1[1], 1.6, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
};

DRAW.a5 = (ctx, W, H, t, env, d) => {
  const ang = (env.rot || 0) * 0.88;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of d.pts) {
    const q = proj(W, H, p.x, p.y, p.z, ang);
    const tw = p.ph == null ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + p.ph));
    ctx.fillStyle = `rgba(${p.c},${(p.a == null ? 1 : p.a) * tw * 0.9})`;
    ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(0.5, p.s * q[2] * 1.6), 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
};

DRAW.a6 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.pts, (env.rot || 0) * 0.75);
};

DRAW.b1 = (ctx, W, H, t, env, d) => {
  const cx = W / 2, cy = H * 0.5, S = Math.min(W, H) * 0.62, by = cy + S * 0.42;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of d.pts) {
    const q = proj(W, H, p.x, p.y - 0.05, p.z * 1.6, 0);
    ctx.fillStyle = `rgba(${p.c},${p.a})`;
    ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(0.5, p.s * 1.3), 0, TAU); ctx.fill();
  }
  for (const m of d.motes) {
    const u = (t * m.sp + m.o) % 1, yy = -0.15 + u * 1.0, xx = m.a * (1 - u * 0.6) + Math.sin(u * 7 + m.o * 9) * 0.05;
    const q = proj(W, H, xx, yy, 0, 0);
    ctx.fillStyle = `rgba(255,240,200,${Math.sin(u * Math.PI) * 0.85})`;
    ctx.beginPath(); ctx.arc(q[0], q[1], 1.8, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(cx, by, 0, cx, by, S * 0.34);
  g.addColorStop(0, 'rgba(255,225,170,.32)'); g.addColorStop(1, 'rgba(255,225,170,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - S * 0.4, by - S * 0.36, S * 0.8, S * 0.72);
  ctx.strokeStyle = 'rgba(226,196,140,.85)'; ctx.lineWidth = 1.4; ctx.fillStyle = 'rgba(16,22,40,.92)';
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx, by + S * 0.03);
    ctx.quadraticCurveTo(cx + dir * S * 0.1, by - S * 0.06, cx + dir * S * 0.24, by - S * 0.03);
    ctx.lineTo(cx + dir * S * 0.24, by + S * 0.07); ctx.quadraticCurveTo(cx + dir * S * 0.1, by + S * 0.12, cx, by + S * 0.11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(226,196,140,.25)';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * S * (0.04 + k * 0.055), by + S * (0.005 + k * 0.002));
      ctx.lineTo(cx + dir * S * (0.14 + k * 0.045), by - S * (0.018 - k * 0.004));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226,196,140,.85)';
  }
};

DRAW.b2 = (ctx, W, H, t) => {
  const cx = W / 2, cy = H * 0.52, S = Math.min(W, H) * 0.72;
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#c8452b';
  ctx.beginPath(); ctx.ellipse(cx, cy - S * 0.62, S * 0.16, S * 0.16, 0, 0, TAU); ctx.fill(); ctx.restore();
  for (let i = 5; i >= 0; i--) {
    const yB = -0.62 + i * 0.235, w = radAt(yB) * S * 1.12, y = cy - yB * S, h = S * 0.27;
    ctx.save(); ctx.shadowColor = 'rgba(70,52,26,.28)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = i % 2 ? '#fbf7ee' : '#f1e9d8';
    ctx.beginPath(); ctx.moveTo(cx, y - h); ctx.quadraticCurveTo(cx + w * 0.55, y - h * 0.1, cx + w, y);
    ctx.quadraticCurveTo(cx + w * 0.5, y + h * 0.22, cx, y + h * 0.3); ctx.quadraticCurveTo(cx - w * 0.5, y + h * 0.22, cx - w, y);
    ctx.quadraticCurveTo(cx - w * 0.55, y - h * 0.1, cx, y - h); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(196,155,84,.75)'; ctx.lineWidth = 1.2; ctx.stroke();
    const r = rng(200 + i);
    for (let k = 0; k < 7; k++) {
      const qx = cx + (r() - 0.5) * w * 1.2, qy = y - h * 0.05 + r() * h * 0.18;
      ctx.fillStyle = i % 2 ? 'rgba(200,165,100,.55)' : 'rgba(200,165,100,.4)';
      ctx.beginPath(); ctx.arc(qx, qy, 1.6 + r() * 1.4, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = '#c8452b';
  const ss = Math.min(W, H) * 0.045;
  ctx.fillRect(cx + S * 0.3, cy + S * 0.28, ss, ss);
  ctx.fillStyle = '#fff'; ctx.font = `600 ${ss * 0.62}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('雅', cx + S * 0.3 + ss / 2, cy + S * 0.28 + ss * 0.53);
  ctx.fillStyle = 'rgba(60,48,30,.55)'; ctx.font = `${ss * 0.3}px ${SERIF}`; ctx.textAlign = 'left';
  ctx.fillText('i雅俗共赏', cx - S * 0.42, cy + S * 0.32);
};

DRAW.b3 = (ctx, W, H, t, env, d) => {
  const cx = W / 2, S = Math.min(W, H) * 0.7, baseY = H * 0.5 + S * 0.42, gap = S * 0.145;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  d.rows.forEach((s, i) => {
    const k = i / (d.rows.length - 1), fs = S * (0.088 - k * 0.026), y = baseY - i * gap;
    const pulse = 0.62 + 0.38 * Math.sin(t * 1.2 - i * 0.7);
    ctx.font = `600 ${fs}px ${SERIF}`;
    ctx.shadowColor = 'rgba(217,178,95,.55)'; ctx.shadowBlur = 14;
    ctx.fillStyle = i === d.rows.length - 1 ? `rgba(244,214,148,${pulse})` : `rgba(232,224,204,${0.55 + 0.35 * pulse})`;
    ctx.fillText(s, cx, y);
  });
  ctx.shadowBlur = 0;
  for (let i = 0; i < 24; i++) {
    const a = t * 0.2 + i * 0.9, rr = S * (0.24 + (i % 4) * 0.12);
    ctx.fillStyle = `rgba(255,236,190,${0.2 + 0.3 * Math.abs(Math.sin(t + i))})`;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, baseY - gap * 2.5 - Math.abs(Math.sin(a)) * S * 0.1 + (i % 3) * 20, 1.4, 0, TAU); ctx.fill();
  }
  const ss = Math.min(W, H) * 0.04;
  ctx.fillStyle = '#c8452b'; ctx.fillRect(cx + S * 0.28, baseY + S * 0.02, ss, ss);
  ctx.fillStyle = '#fff'; ctx.font = `600 ${ss * 0.62}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('雅', cx + S * 0.28 + ss / 2, baseY + S * 0.02 + ss * 0.53);
};

DRAW.c1 = (ctx, W, H, t, env, d) => {
  const cx = W / 2, cy = H * 0.52, S = Math.min(W, H) * 0.72, sz = S * 0.076, gap = 0.115;
  for (let i = 0; i < d.rows.length; i++) {
    const row = d.rows[i], y = cy + S * 0.34 - i * S * gap, n = row.length;
    row.forEach((p, k) => {
      const x = cx + (k - (n - 1) / 2) * sz * 1.22, bob = Math.sin(t * 1.1 + i * 0.6 + k * 0.4) * 2.5;
      seal(ctx, x, y + bob, i === d.rows.length - 1 ? sz * 1.15 : sz, p.ch, p.rot);
    });
  }
  ctx.fillStyle = 'rgba(70,54,34,.55)'; ctx.font = `${S * 0.026}px ${SERIF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('i雅俗共赏', cx - S * 0.43, cy + S * 0.37);
  for (let i = 0; i < 40; i++) {
    const r = rng(400 + i), x = cx + (r() - 0.5) * S * 0.95, y = cy - S * (0.45 - r() * 0.85);
    ctx.beginPath(); ctx.arc(x, y, 1.2 + r() * 1.2, 0, TAU);
    ctx.fillStyle = 'rgba(196,155,84,.4)'; ctx.fill();
  }
};

DRAW.c2 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.st, (env.rot || 0) * 0.25);
  const cx = W / 2, S = Math.min(W, H) * 0.66, ay = H * 0.52 + S * 0.44, by = H * 0.52;
  ctx.globalCompositeOperation = 'lighter';
  for (const k of d.ks) {
    const sw = Math.sin(t * 0.9 + k.ph) * 5, kx = cx + k.x * S + sw, ky = by - k.y * S, ks = k.s * S;
    ctx.strokeStyle = 'rgba(217,178,95,.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + k.x * S * 0.12, ay);
    ctx.quadraticCurveTo(cx + k.x * S * 0.55 + sw * 0.4, (ay + ky) / 2 + ks, kx, ky); ctx.stroke();
    ctx.strokeStyle = k.red ? 'rgba(232,120,96,.95)' : 'rgba(240,226,196,.82)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(kx, ky - ks); ctx.lineTo(kx + ks * 0.72, ky); ctx.lineTo(kx, ky + ks * 1.15); ctx.lineTo(kx - ks * 0.72, ky); ctx.closePath();
    ctx.moveTo(kx, ky - ks); ctx.lineTo(kx, ky + ks * 1.15);
    ctx.moveTo(kx - ks * 0.72, ky); ctx.lineTo(kx + ks * 0.72, ky); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(kx, ky + ks * 1.15);
    ctx.quadraticCurveTo(kx + sw * 1.6, ky + ks * 2.3, kx - sw * 1.2, ky + ks * 3.1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,238,200,.9)'; ctx.beginPath(); ctx.arc(kx, ky, 1.6, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  seal(ctx, cx + S * 0.34, by + S * 0.38, S * 0.05, '雅', 0.04);
  ctx.fillStyle = 'rgba(217,196,150,.6)'; ctx.font = `${S * 0.026}px ${SERIF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('i雅俗共赏', cx - S * 0.43, by + S * 0.38);
};

DRAW.c3 = (ctx, W, H, t, env, d) => {
  const cx = W / 2, by = H * 0.52, S = Math.min(W, H) * 0.7;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  d.rows.forEach((s, i) => {
    const fs = S * (0.088 - i * 0.012), y = by + S * (0.03 + (2 - i) * 0.135), arr = s.split('');
    const total = arr.length * fs * 1.14;
    arr.forEach((ch, k) => {
      const a = 0.72 + 0.28 * Math.sin(t * 1.1 + i * 0.8 + k * 0.5);
      ctx.font = `600 ${fs}px ${SERIF}`;
      ctx.shadowColor = 'rgba(217,178,95,.5)'; ctx.shadowBlur = 12;
      ctx.fillStyle = `rgba(228,204,152,${a})`;
      ctx.fillText(ch, cx - total / 2 + fs * 1.14 * (k + 0.5), y);
    });
  });
  ctx.shadowBlur = 0;
  seal(ctx, cx + S * 0.33, by + S * 0.42, S * 0.045, '雅', 0.03);
  ctx.fillStyle = 'rgba(217,196,150,.5)'; ctx.font = `${S * 0.024}px ${SERIF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('i雅俗共赏', cx - S * 0.42, by + S * 0.42);
};

DRAW.c4 = (ctx, W, H, t, env, d) => {
  const cx = W / 2, by = H * 0.52, S = Math.min(W, H) * 0.7;
  ctx.save(); ctx.fillStyle = 'rgba(200,69,43,.72)';
  ctx.beginPath(); ctx.arc(cx + S * 0.27, by - S * 0.4, S * 0.062, 0, TAU); ctx.fill(); ctx.restore();
  const ang = 0.25 + Math.sin(t * 0.1) * 0.08 + (env.rot || 0) * 0.3;
  for (const p of d.dabs) {
    const q = proj(W, H, p.x, p.y, p.z, ang), a = p.a * (0.75 + 0.25 * Math.sin(t * 0.8 + p.x * 4));
    ctx.fillStyle = `rgba(26,28,34,${a})`;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], p.s * 1.5, p.s, p.x * 2, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,32,38,.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, by + S * 0.3); ctx.quadraticCurveTo(cx + 4, by + S * 0.37, cx - 2, by + S * 0.43); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,32,38,.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx - S * 0.38, by + S * 0.44); ctx.quadraticCurveTo(cx, by + S * 0.46, cx + S * 0.38, by + S * 0.43); ctx.stroke();
  seal(ctx, cx + S * 0.33, by + S * 0.42, S * 0.045, '雅', 0.02);
};

DRAW.d1 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.pts, (env.rot || 0) * 1.25);
};

DRAW.d2 = (ctx, W, H, t, env, d) => {
  draw3(ctx, W, H, d.st, (env.rot || 0) * 0.25);
  const cx = W / 2, cy = H * 0.52, S = Math.min(W, H) * 0.66, n = 9;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
  for (let i = n - 1; i >= 0; i--) {
    const k = i / (n - 1), y = -0.72 + k * 1.48, w = (0.62 - k * 0.52) * S, h = (0.16 - k * 0.1) * S, yy = cy - y * S;
    const rot = Math.sin(t * 0.8 + i) * 0.06 * w;
    const P = { t: [cx, yy - h], r: [cx + w, yy + rot], b: [cx, yy + h], l: [cx - w, yy + rot] };
    const al = 0.55 + 0.35 * Math.abs(Math.sin(t * 1.2 + i * 0.7));
    for (const [a, b] of [['t', 'r'], ['r', 'b'], ['b', 'l'], ['l', 't'], ['t', 'b'], ['l', 'r']]) {
      const cool = (a === 't' && b === 'b') || (a === 'l' && b === 'r');
      ctx.strokeStyle = `rgba(${cool ? '200,228,255' : '255,238,205'},${al * 0.55})`;
      ctx.lineWidth = cool ? 1.1 : 1.4;
      ctx.beginPath(); ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,244,214,.9)'; ctx.lineWidth = 1.4;
  const sy = cy - 0.92 * S, L = S * 0.07 + Math.sin(t * 2) * 4;
  for (let a = 0; a < 4; a++) {
    const an = a * Math.PI / 4 + t * 0.3;
    ctx.beginPath(); ctx.moveTo(cx, sy); ctx.lineTo(cx + Math.cos(an) * L, sy + Math.sin(an) * L); ctx.stroke();
  }
  ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.arc(cx, sy, 3.5, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
};

/* ---------- 舞台：CanvasTexture 贴到相机前全屏平面 ---------- */
export function createFormStage(camera) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false,
  });
  mat.color.setScalar(1.04);

  const DIST = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.position.set(0, 0, -DIST);
  mesh.renderOrder = 999;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);

  let W = 1, H = 1, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    // 平面按相机视锥铺满视口（略放大 0.3% 防边缘漏缝）
    const fov = (camera.fov * Math.PI) / 180;
    const h = 2 * DIST * Math.tan(fov / 2);
    const w = h * camera.aspect;
    mesh.scale.set(w * 1.003, h * 1.003, 1);
  }

  let activeKey = null, t = 0;
  function setActive(key) {
    if (key === activeKey) return;
    activeKey = key || null;
    t = 0;
    mesh.visible = !!activeKey;
    if (activeKey) resize();
  }

  // 兼容 old 名字：draw(dt, ctrl)
  function draw(dt, ctrl) {
    if (!activeKey) return;
    t += Math.min(dt, 0.05);
    const s = FORM_SHAPES[activeKey];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (s.opaque) bgFill(ctx, W, H, s.bg[0], s.bg[1]);
    DRAW[activeKey](ctx, W, H, t, { rot: ctrl?.rotY || 0 }, DATA[activeKey]);
    ctx.restore();
    tex.needsUpdate = true;
  }

  return {
    setActive,
    draw,
    resize,
    debugCanvas: () => canvas,
    debugMesh: () => mesh,
    get active() { return activeKey; },
    dispose() {
      camera.remove(mesh);
      mesh.geometry.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
