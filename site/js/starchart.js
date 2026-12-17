// 星河圣诞树 · 迷你亮星定位星图（纯 SVG，离线；数据来自 mbti.js 每型的 star 字段）
// 例：'M31 ANDROMEDA · RA 00h42m44s · DEC +41°16′' → 把真实赤经赤纬画到 RA/DEC 网格上

const RA_RE = /RA\s+(\d+)h(\d+)m([\d.]+)s/i;
const DEC_RE = /DEC\s+([+−\-±])(\d+)[°º](?:\s*(\d+)[′'’])?/i;

export function parseStarCoord(text) {
  const raw = String(text || '');
  const raM = RA_RE.exec(raw);
  const decM = DEC_RE.exec(raw);
  if (!raM || !decM) return null;
  const ra = Number(raM[1]) + Number(raM[2]) / 60 + Number(raM[3]) / 3600; // 0–24h
  const sign = decM[1] === '+' ? 1 : (decM[1] === '±' ? 0 : -1);
  const dec = sign * (Number(decM[2]) + Number(decM[3] || 0) / 60); // -90–+90°
  const catalog = raw.split('·')[0].trim().split(/\s+/)[0] || '';
  const region = raw.split('·')[0].trim().split(/\s+/).slice(1).join(' ');
  return { ra, dec, catalog, region };
}

function seededRand(seedText) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function buildStarChart(starText, accent = '#b9a2ff') {
  const c = parseStarCoord(starText);
  if (!c) return '';

  // 星图内框（viewBox 180 × 88）
  const X0 = 14, X1 = 156, Y0 = 8, Y1 = 64;
  const px = X0 + (c.ra / 24) * (X1 - X0);
  const py = Y0 + ((90 - c.dec) / 180) * (Y1 - Y0);

  // 固定种子的背景微星（纯装饰，不参与定位）
  const rand = seededRand(`${c.catalog}-${c.ra.toFixed(3)}-${c.dec.toFixed(2)}`);
  let bgStars = '';
  for (let i = 0; i < 30; i++) {
    const x = X0 + rand() * (X1 - X0);
    const y = Y0 + rand() * (Y1 - Y0);
    if (Math.hypot(x - px, y - py) < 9) continue;
    const r = 0.35 + rand() * 0.55;
    const o = (0.16 + rand() * 0.34).toFixed(2);
    bgStars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#ffffff" opacity="${o}"/>`;
  }

  let grid = '';
  for (let h = 0; h <= 24; h += 6) {
    const x = X0 + (h / 24) * (X1 - X0);
    grid += `<line x1="${x.toFixed(1)}" y1="${Y0}" x2="${x.toFixed(1)}" y2="${Y1}" stroke="#ffffff" stroke-opacity="0.1" stroke-width="0.5"/>`;
    grid += `<text x="${x.toFixed(1)}" y="${Y1 + 9}" text-anchor="middle" font-size="5.6" fill="#cfc4ff" fill-opacity="0.6" font-family="ui-monospace, Menlo, monospace">${h}h</text>`;
  }
  [[60, '+60°'], [0, '0°'], [-60, '−60°']].forEach(([d, label]) => {
    const y = Y0 + ((90 - d) / 180) * (Y1 - Y0);
    grid += `<line x1="${X0}" y1="${y.toFixed(1)}" x2="${X1}" y2="${y.toFixed(1)}" stroke="#ffffff" stroke-opacity="${d === 0 ? 0.16 : 0.09}" stroke-width="0.5"/>`;
    grid += `<text x="${X1 + 3}" y="${(y + 2).toFixed(1)}" font-size="5.6" fill="#cfc4ff" fill-opacity="0.6" font-family="ui-monospace, Menlo, monospace">${label}</text>`;
  });

  // 目标亮星：十字准星 + 光点 + 编目名
  const anchorEnd = px > 104;
  const lx = anchorEnd ? px - 8 : px + 8;
  const ly = py > 30 ? py - 6 : py + 12;
  const anchor = anchorEnd ? 'end' : 'start';
  const reticle = `
    <g class="star-target">
      <line x1="${px.toFixed(1)}" y1="${(py - 4.5).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + 4.5).toFixed(1)}" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.85"/>
      <line x1="${(px - 4.5).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 4.5).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.85"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.2" fill="none" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.55" stroke-dasharray="1.4 1.6"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.2" fill="${esc(accent)}"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="${esc(accent)}" fill-opacity="0.22"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="7.2" font-weight="600" letter-spacing="0.6" fill="#ffffff" font-family="ui-monospace, Menlo, monospace">${esc(c.catalog)}</text>
      <text x="${lx.toFixed(1)}" y="${(ly + 7.4).toFixed(1)}" text-anchor="${anchor}" font-size="5.4" letter-spacing="0.7" fill="${esc(accent)}" font-family="ui-monospace, Menlo, monospace">${esc(c.region)}</text>
    </g>`;

  return `<svg viewBox="0 0 180 86" aria-hidden="true" focusable="false">
    <rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="rgba(255,255,255,0.025)" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.6"/>
    ${grid}${bgStars}${reticle}
    <text x="${X0}" y="4" font-size="5" letter-spacing="1.2" fill="#cfc4ff" fill-opacity="0.5" font-family="ui-monospace, Menlo, monospace">RA</text>
  </svg>`;
}
