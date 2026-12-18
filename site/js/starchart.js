// 星河圣诞树 · 迷你亮星星图（纯 SVG，离线）
// 数据来源：mbti.js 每型的 star 字段（RA/DEC）+ constellations.js 星座连线数据
// 取景：以目标星 + 所属星座为范围，画 RA/DEC 网格、星座连线与目标星十字准星

import { getConstellation } from './constellations.js';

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

// 处理赤经跨 0h（如小熊座）：把最小弧段外的点 +24，返回与输入同序的展开赤经
function unwrapRA(list) {
  const order = list.map((ra, i) => ({ ra, i })).sort((a, b) => a.ra - b.ra);
  let gap = -1, startIdx = 0;
  for (let k = 0; k < order.length; k++) {
    const cur = order[k].ra;
    const nxt = k + 1 < order.length ? order[k + 1].ra : order[0].ra + 24;
    if (nxt - cur > gap) { gap = nxt - cur; startIdx = (k + 1) % order.length; }
  }
  const startRa = order[startIdx].ra;
  const out = new Array(list.length);
  list.forEach((ra, i) => { out[i] = ra < startRa ? ra + 24 : ra; });
  return out;
}

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MONO = 'ui-monospace, Menlo, monospace';

export function buildStarChart(starText, accent = '#b9a2ff') {
  const c = parseStarCoord(starText);
  if (!c) return '';
  const con = getConstellation(c.catalog);
  if (!con) return '';

  // 星座亮星 + 目标星一起展开赤经、求取景包围盒
  const decs = con.stars.map(([, dec]) => dec).concat([c.dec]);
  const raU = unwrapRA(con.stars.map(([ra]) => ra).concat([c.ra]));
  const tRa = raU[raU.length - 1];
  let minRa = Math.min(...raU), maxRa = Math.max(...raU);
  let minDec = Math.min(...decs), maxDec = Math.max(...decs);
  const padRa = Math.max(0.35, (maxRa - minRa) * 0.15);
  const padDec = Math.max(3, (maxDec - minDec) * 0.15);
  minRa -= padRa; maxRa += padRa; minDec -= padDec; maxDec += padDec;
  if (maxRa - minRa < 1.6) { const m = (minRa + maxRa) / 2; minRa = m - 0.8; maxRa = m + 0.8; }
  if (maxDec - minDec < 10) { const m = (minDec + maxDec) / 2; minDec = m - 5; maxDec = m + 5; }
  minDec = Math.max(-90, minDec); maxDec = Math.min(90, maxDec);

  // 星图内框（viewBox 180 × 88）
  const X0 = 12, X1 = 158, Y0 = 15, Y1 = 66;
  const sx = (ra) => X0 + ((ra - minRa) / (maxRa - minRa)) * (X1 - X0);
  const sy = (dec) => Y0 + ((maxDec - dec) / (maxDec - minDec)) * (Y1 - Y0);

  // 赤经整点格线（跨度大时降密度）
  const raSpan = maxRa - minRa;
  const raStep = raSpan > 10 ? 4 : (raSpan > 5 ? 2 : 1);
  let grid = '';
  for (let h = Math.ceil(minRa / raStep) * raStep; h <= maxRa + 0.001; h += raStep) {
    const x = sx(h);
    const label = `${((Math.round(h) % 24) + 24) % 24}h`;
    grid += `<line x1="${x.toFixed(1)}" y1="${Y0}" x2="${x.toFixed(1)}" y2="${Y1}" stroke="#ffffff" stroke-opacity="0.1" stroke-width="0.5"/>`;
    grid += `<text x="${x.toFixed(1)}" y="${Y1 + 8.4}" text-anchor="middle" font-size="5.2" fill="#cfc4ff" fill-opacity="0.6" font-family="${MONO}">${label}</text>`;
  }
  const decSpan = maxDec - minDec;
  const decStep = decSpan > 45 ? 15 : (decSpan > 24 ? 10 : 5);
  for (let d = Math.ceil(minDec / decStep) * decStep; d <= maxDec + 0.001; d += decStep) {
    const y = sy(d);
    const label = `${d > 0 ? '+' : (d < 0 ? '−' : '')}${Math.abs(d)}°`;
    grid += `<line x1="${X0}" y1="${y.toFixed(1)}" x2="${X1}" y2="${y.toFixed(1)}" stroke="#ffffff" stroke-opacity="${d === 0 ? 0.16 : 0.09}" stroke-width="0.5"/>`;
    grid += `<text x="${X1 + 3}" y="${(y + 1.8).toFixed(1)}" font-size="5.2" fill="#cfc4ff" fill-opacity="0.6" font-family="${MONO}">${label}</text>`;
  }

  // 星座连线与亮星
  const pts = con.stars.map(([, dec], i) => ({ x: sx(raU[i]), y: sy(dec) }));
  let conLines = '';
  con.lines.forEach(([a, b]) => {
    if (!pts[a] || !pts[b]) return;
    conLines += `<line x1="${pts[a].x.toFixed(1)}" y1="${pts[a].y.toFixed(1)}" x2="${pts[b].x.toFixed(1)}" y2="${pts[b].y.toFixed(1)}" stroke="${esc(accent)}" stroke-opacity="0.4" stroke-width="0.65" stroke-linecap="round"/>`;
  });
  const conStars = pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.15" fill="#ffffff" fill-opacity="0.86"/>`).join('');

  // 目标亮星：十字准星 + 光点 + 编目名 / 区域名
  const px = clamp(sx(tRa), X0 + 2, X1 - 2);
  const py = clamp(sy(c.dec), Y0 + 2, Y1 - 2);
  const anchorEnd = px > 100;
  const lx = anchorEnd ? px - 6 : px + 6;
  const ly = clamp(py > (Y0 + Y1) / 2 ? py - 5 : py + 10, Y0 + 7, Y1 - 4);
  const reticle = `
    <g class="star-target">
      <line x1="${px.toFixed(1)}" y1="${(py - 4).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + 4).toFixed(1)}" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.85"/>
      <line x1="${(px - 4).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 4).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.85"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="none" stroke="${esc(accent)}" stroke-width="0.6" stroke-opacity="0.55" stroke-dasharray="1.4 1.6"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2" fill="${esc(accent)}"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="${esc(accent)}" fill-opacity="0.22"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchorEnd ? 'end' : 'start'}" font-size="7" font-weight="600" letter-spacing="0.5" fill="#ffffff" font-family="${MONO}">${esc(c.catalog)}</text>
      <text x="${lx.toFixed(1)}" y="${(ly + 7).toFixed(1)}" text-anchor="${anchorEnd ? 'end' : 'start'}" font-size="5.2" letter-spacing="0.6" fill="${esc(accent)}" font-family="${MONO}">${esc(c.region)}</text>
    </g>`;

  return `<svg viewBox="0 0 180 88" aria-hidden="true" focusable="false">
    <rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="rgba(255,255,255,0.025)" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.6"/>
    ${grid}${conLines}${conStars}${reticle}
    <text x="${X0}" y="9" font-size="5.2" letter-spacing="0.9" fill="#cfc4ff" fill-opacity="0.55" font-family="${MONO}">RA · J2000</text>
    <text x="${X1}" y="9" text-anchor="end" font-size="6.2" letter-spacing="0.8" fill="${esc(accent)}" fill-opacity="0.85" font-family="${MONO}">${esc(con.cn)} · ${esc(con.name)}</text>
  </svg>`;
}
