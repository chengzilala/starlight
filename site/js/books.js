// 书堆圣诞树 · 用一本本布面精装书堆成的圣诞树（书脊朝外、烫金书名、丝带、彩球与星顶）
// 纯 Three.js 实例化网格；放在星河场景里作为第五种「形态样式」，配色随机但布局固定（每次打开都同一棵）。
import * as THREE from 'three';
import { TREE_BASE_Y } from './config.js';
import { BOOKS } from './booksData.js';

const BASE_R = 4.9;
const LAYERS = 34;
const BOOK_GAP = 0.016;
// 16 本真实书籍（封皮配色、书名、作者、简介与圣诞金句统一在 booksData.js 维护）
const RECIPES = BOOKS;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SERIF = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';

function fitFont(ctx, text, maxWidth, startSize, weight = 600) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${SERIF}`;
  while (ctx.measureText(text).width > maxWidth && size > 20) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${SERIF}`;
  }
  return size;
}

function drawSpineTile(ctx, x, y, w, h, r) {
  ctx.fillStyle = r.bg;
  ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.02)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = r.ink;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 16, y + 10, w - 32, h - 20);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = r.ink;
  ctx.fillRect(x + 42, y + 20, 3, h - 40);
  ctx.fillRect(x + w - 45, y + 20, 3, h - 40);
  ctx.globalAlpha = 0.85;
  ctx.font = `22px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', x + 78, y + h / 2 + 1);
  ctx.fillText('✦', x + w - 78, y + h / 2 + 1);
  ctx.globalAlpha = 1;

  const label = r.spine || r.title;
  const size = fitFont(ctx, label, w - 230, 48);
  ctx.fillStyle = r.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + size * 0.03);
}

function drawCoverTile(ctx, x, y, w, h, r) {
  ctx.fillStyle = r.bg;
  ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.01)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = r.ink;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 18, y + 18, w - 36, h - 36);
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(x + 27, y + 27, w - 54, h - 54);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = r.ink;
  ctx.font = `20px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', x + w / 2, y + 52);
  ctx.fillText('✦', x + w / 2, y + h - 52);
  ctx.globalAlpha = 1;

  const label = r.spine || r.title;
  const size = fitFont(ctx, label, w - 86, 44);
  ctx.fillStyle = r.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 - 10);
  // 作者小字，让顶封更像一本真书
  ctx.globalAlpha = 0.82;
  ctx.font = `20px ${SERIF}`;
  ctx.fillText(r.author, x + w / 2, y + h / 2 + 40);
  ctx.globalAlpha = 1;
}

function buildLabelAtlases() {
  const spine = document.createElement('canvas');
  spine.width = 2048; spine.height = 384;
  const sctx = spine.getContext('2d');
  const cover = document.createElement('canvas');
  cover.width = 1024; cover.height = 1024;
  const cctx = cover.getContext('2d');
  RECIPES.forEach((r, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    drawSpineTile(sctx, col * 512, row * 96, 512, 96, r);
    drawCoverTile(cctx, col * 256, row * 256, 256, 256, r);
  });
  const spineTex = new THREE.CanvasTexture(spine);
  const coverTex = new THREE.CanvasTexture(cover);
  [spineTex, coverTex].forEach((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
  });
  return { spineTex, coverTex };
}

function ringRadius(t) {
  return 0.55 + (BASE_R - 0.55) * Math.pow(Math.max(0, 1 - t), 1.05);
}

// 逐层摆书：书脊朝外（本地 +Z）、逐层错位、层高递减；另加树顶压顶小书与树脚一摞闲书
function buildBookLayout() {
  const rng = mulberry32(20261218);
  const books = [];
  const layers = [];
  let yCursor = 0;
  let lastRecipe = 0;

  const pickRecipe = () => {
    let idx = Math.floor(rng() * RECIPES.length);
    if (idx === lastRecipe) idx = (idx + 1 + Math.floor(rng() * 5)) % RECIPES.length;
    lastRecipe = idx;
    return idx;
  };

  for (let li = 0; li < LAYERS; li++) {
    const t = li / (LAYERS - 1);
    const r = ringRadius(t);
    const scale = 0.7 + 0.3 * Math.min(1, r / BASE_R);
    const nominalW = 1.92 * scale;
    const n = Math.max(3, Math.round((2 * Math.PI * r) / (nominalW * 0.96)));
    const layerThick = 0.38 + rng() * 0.06;
    const offset = (li % 2 ? Math.PI / n : 0) + (rng() - 0.5) * 0.16;
    const ringW = Math.max(nominalW * 0.88, ((2 * Math.PI * r) / n) * 1.02);

    for (let i = 0; i < n; i++) {
      const w = Math.min(2.15, ringW * (0.95 + rng() * 0.1));
      const d = 1.18 * scale * (0.93 + rng() * 0.12);
      const h = layerThick * (0.93 + rng() * 0.12);
      const yaw = offset + (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.04;
      const centerR = Math.max(0.05, r + (rng() - 0.5) * 0.05 - d / 2);
      books.push({
        x: Math.sin(yaw) * centerR,
        y: yCursor + h / 2 + (rng() - 0.5) * 0.018,
        z: Math.cos(yaw) * centerR,
        yaw,
        roll: (rng() - 0.5) * 0.035,
        pitch: (rng() - 0.5) * 0.03,
        w, h, d,
        recipe: pickRecipe(),
      });
    }
    layers.push({ t, r, y: yCursor, thick: layerThick });
    yCursor += layerThick + BOOK_GAP;
  }

  // 树顶压顶小书与树脚一摞闲书
  const capH = 0.28;
  books.push({
    x: 0, y: yCursor + capH / 2 + 0.012, z: 0, yaw: 0.35, roll: 0.012, pitch: 0,
    w: 1.25, h: capH, d: 0.88, recipe: pickRecipe(),
  });
  yCursor += capH + 0.02;
  const topY = yCursor;

  const groundTheta = -0.62;
  let sy = 0;
  for (let k = 0; k < 3; k++) {
    const h = 0.33 + rng() * 0.04;
    const rStack = BASE_R + 0.6 - k * 0.06;
    books.push({
      x: Math.sin(groundTheta) * rStack,
      y: sy + h / 2,
      z: Math.cos(groundTheta) * rStack,
      yaw: groundTheta + 0.42 + (k - 1) * 0.16 + (rng() - 0.5) * 0.1,
      roll: (rng() - 0.5) * 0.02,
      pitch: 0,
      w: 1.58 - k * 0.12,
      h,
      d: 1.06,
      recipe: pickRecipe(),
    });
    sy += h + 0.014;
  }

  return { books, layers, topY };
}

function buildRibbonGeometry(topY) {
  const SEG = 260;
  const turns = 2.15;
  const a0 = 0.55;
  const centers = [];
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG;
    const t = 0.06 + 0.86 * u;
    const a = a0 + u * turns * Math.PI * 2;
    const r = ringRadius(t) + 0.3 + 0.05 * Math.sin(u * Math.PI * 7);
    centers.push(new THREE.Vector3(Math.sin(a) * r, t * topY * 0.97, Math.cos(a) * r));
  }
  const pos = new Float32Array((SEG + 1) * 2 * 3);
  const idx = [];
  const T = new THREE.Vector3(), R = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const c = centers[i];
    const prev = centers[Math.max(0, i - 1)];
    const next = centers[Math.min(SEG, i + 1)];
    T.subVectors(next, prev).normalize();
    R.set(c.x, 0, c.z).normalize();
    B.crossVectors(T, R).normalize();
    const half = 0.18 + 0.035 * Math.sin((i / SEG) * Math.PI * 9);
    const o = i * 6;
    pos[o] = c.x + B.x * half; pos[o + 1] = c.y + B.y * half; pos[o + 2] = c.z + B.z * half;
    pos[o + 3] = c.x - B.x * half; pos[o + 4] = c.y - B.y * half; pos[o + 5] = c.z - B.z * half;
    if (i < SEG) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeStarGeometry(outer = 1.02, inner = 0.46, depth = 0.2) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? inner : outer;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 2, bevelEnabled: true,
    bevelSegments: 2, bevelSize: 0.055, bevelThickness: 0.045,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function appendLabelQuad(arrays, M, q, corners, normal, uv) {
  const base = arrays.pos.length / 3;
  const n = normal.clone().applyQuaternion(q).normalize();
  corners.forEach((c, k) => {
    const v = c.clone().applyMatrix4(M);
    arrays.pos.push(v.x, v.y, v.z);
    arrays.nor.push(n.x, n.y, n.z);
    arrays.uv.push(uv[k][0], uv[k][1]);
  });
  arrays.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function makeLabelMesh(arrays, texture) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arrays.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(arrays.uv, 2));
  geo.setIndex(arrays.idx);
  const mat = new THREE.MeshStandardMaterial({
    map: texture, roughness: 0.58, metalness: 0.12,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createBookTree(root, scene, starTex, camera) {
  const group = new THREE.Group();
  group.position.y = TREE_BASE_Y;
  group.visible = false;
  root.add(group);

  const { books, layers, topY } = buildBookLayout();
  const N = books.length;
  const { spineTex, coverTex } = buildLabelAtlases();

  // 1. 封面 / 封底 / 书脊（每本书 3 个盒实例，逐实例上色）
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, metalness: 0.04 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  const covers = new THREE.InstancedMesh(boxGeo, coverMat, N * 3);
  const pages = new THREE.InstancedMesh(boxGeo, pageMat, N);
  covers.frustumCulled = false;
  pages.frustumCulled = false;
  // 供点选使用：用户数据里挂上网格类型，射线命中后换算成书序号
  covers.userData.bookMesh = true;
  pages.userData.bookMesh = true;

  const spineArrs = { pos: [], nor: [], uv: [], idx: [] };
  const topArrs = { pos: [], nor: [], uv: [], idx: [] };
  const IDQ = new THREE.Quaternion();
  const ONE = new THREE.Vector3(1, 1, 1);
  const coverT = 0.038;
  const pageColor = new THREE.Color();

  books.forEach((b, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.pitch, b.yaw, b.roll, 'YXZ'));
    const M = new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), q, ONE);
    const color = new THREE.Color(RECIPES[b.recipe].bg);
    const setCover = (slot, px, py, pz, sx, sy, sz) => {
      const local = new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), IDQ, new THREE.Vector3(sx, sy, sz));
      covers.setMatrixAt(slot, new THREE.Matrix4().multiplyMatrices(M, local));
      covers.setColorAt(slot, color);
    };
    setCover(i * 3, 0, b.h / 2 - coverT / 2, 0, b.w, coverT, b.d);       // 上封
    setCover(i * 3 + 1, 0, -b.h / 2 + coverT / 2, 0, b.w, coverT, b.d);  // 下封
    setCover(i * 3 + 2, 0, 0, b.d / 2 - coverT / 2, b.w, b.h, coverT);   // 书脊

    const localPage = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0, -0.02), IDQ,
      new THREE.Vector3(b.w - 0.08, b.h - 0.085, b.d - 0.075)
    );
    pages.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(M, localPage));
    pageColor.set('#efe3c8').offsetHSL(0, ((i * 37) % 11 - 5) * 0.004, ((i * 53) % 13 - 6) * 0.007);
    pages.setColorAt(i, pageColor);

    // 图集 UV（4×4 格）：书脊书名 + 顶封书名
    const col = b.recipe % 4, row = Math.floor(b.recipe / 4);
    const u0 = col / 4, u1 = (col + 1) / 4;
    const v1 = 1 - row / 4, v0 = 1 - (row + 1) / 4;
    const zOff = b.d / 2 + 0.006;
    const lw = b.w * 0.82, lh = b.h * 0.72;
    appendLabelQuad(spineArrs, M, q, [
      new THREE.Vector3(-lw / 2, -lh / 2, zOff), new THREE.Vector3(lw / 2, -lh / 2, zOff),
      new THREE.Vector3(lw / 2, lh / 2, zOff), new THREE.Vector3(-lw / 2, lh / 2, zOff),
    ], new THREE.Vector3(0, 0, 1), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);

    const yOff = b.h / 2 + 0.006;
    const ts = Math.min(b.w * 0.56, b.d * 0.72);
    appendLabelQuad(topArrs, M, q, [
      new THREE.Vector3(-ts / 2, yOff, ts / 2), new THREE.Vector3(ts / 2, yOff, ts / 2),
      new THREE.Vector3(ts / 2, yOff, -ts / 2), new THREE.Vector3(-ts / 2, yOff, -ts / 2),
    ], new THREE.Vector3(0, 1, 0), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  });

  covers.instanceMatrix.needsUpdate = true;
  if (covers.instanceColor) covers.instanceColor.needsUpdate = true;
  pages.instanceMatrix.needsUpdate = true;
  if (pages.instanceColor) pages.instanceColor.needsUpdate = true;
  group.add(covers, pages, makeLabelMesh(spineArrs, spineTex), makeLabelMesh(topArrs, coverTex));

  // 2. 绕树彩球（金 / 红 / 米白 / 墨绿）
  const ornRng = mulberry32(77123);
  const ORN_COUNT = 44;
  const ornMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.24, metalness: 0.3,
    emissive: 0x2a1c0a, emissiveIntensity: 0.45,
  });
  const ornaments = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), ornMat, ORN_COUNT);
  ornaments.frustumCulled = false;
  const ornPalette = ['#e7bd64', '#e7bd64', '#b3323b', '#b3323b', '#f3e7cf', '#2f6a52'];
  const ornColor = new THREE.Color();
  for (let i = 0; i < ORN_COUNT; i++) {
    const li = 2 + Math.floor(ornRng() * (LAYERS - 4));
    const layer = layers[li];
    const a = ornRng() * Math.PI * 2;
    const rad = 0.16 + ornRng() * 0.1;
    const r = layer.r + 0.09;
    const y = layer.y + layer.thick * 0.55 + (ornRng() - 0.5) * 0.16;
    const m = new THREE.Matrix4().makeScale(rad, rad, rad);
    m.setPosition(Math.sin(a) * r, y, Math.cos(a) * r);
    ornaments.setMatrixAt(i, m);
    ornColor.set(ornPalette[Math.floor(ornRng() * ornPalette.length)]);
    ornaments.setColorAt(i, ornColor);
  }
  ornaments.instanceMatrix.needsUpdate = true;
  if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true;
  group.add(ornaments);

  // 3. 米白丝带：绕树 2.15 圈，宽窄随风轻摆
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: '#f8edd6', roughness: 0.5, metalness: 0.06,
    emissive: '#6a4e2a', emissiveIntensity: 0.18,
    side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false,
  });
  const ribbon = new THREE.Mesh(buildRibbonGeometry(topY), ribbonMat);
  ribbon.renderOrder = 2;
  group.add(ribbon);

  // 4. 树顶星：金色五角星 + 红宝石 + 星芒光晕
  const starGroup = new THREE.Group();
  starGroup.position.set(0, topY + 0.95, 0);
  group.add(starGroup);
  const starMat = new THREE.MeshStandardMaterial({
    color: '#f5c451', roughness: 0.25, metalness: 0.35,
    emissive: '#d9911e', emissiveIntensity: 0.75,
  });
  const star = new THREE.Mesh(makeStarGeometry(), starMat);
  starGroup.add(star);
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#b62f39', roughness: 0.22, metalness: 0.2,
    emissive: '#6e1016', emissiveIntensity: 0.55,
  });
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), gemMat);
  gem.position.z = 0.19;
  const gemBack = new THREE.Mesh(gem.geometry, gemMat);
  gemBack.position.z = -0.19;
  starGroup.add(gem, gemBack);

  // 5. 书堆周围的星尘光点（星芒贴图 Sprite）
  const sparkRng = mulberry32(9917);
  const sparkles = [];
  for (let i = 0; i < 18; i++) {
    const t = 0.08 + sparkRng() * 0.84;
    const a = sparkRng() * Math.PI * 2;
    const r = ringRadius(t) + 0.35 + sparkRng() * 0.9;
    const mat = new THREE.SpriteMaterial({
      map: starTex, color: '#ffe2a0', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(Math.sin(a) * r, t * topY + (sparkRng() - 0.5) * 0.9, Math.cos(a) * r);
    group.add(sp);
    sparkles.push({
      sprite: sp, baseScale: 0.34 + sparkRng() * 0.42,
      phase: sparkRng() * Math.PI * 2, speed: 0.7 + sparkRng() * 1.1,
      tinted: i % 2 === 0,
    });
  }

  const glowMat = new THREE.SpriteMaterial({
    map: starTex, color: '#ffd98a', transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.copy(starGroup.position);
  glow.scale.setScalar(3.2);
  group.add(glow);

  // 6. 只给书堆用的暖光书房灯组（挂在 scene 上，不随拖拽旋转，转到哪面都有明暗）
  const lights = new THREE.Group();
  lights.visible = false;
  scene.add(lights);
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x24160f, 0.8);
  const key = new THREE.DirectionalLight(0xfff0d6, 2.15);
  key.position.set(7, 15, 14);
  const fill = new THREE.DirectionalLight(0xdbe7ff, 0.85);
  fill.position.set(-11, 7, 9);
  const rim = new THREE.DirectionalLight('#b9a2ff', 2.0);
  rim.position.set(-8, 11, -13);
  lights.add(hemi, key, fill, rim);

  let targetActive = 0, active = 0;
  const accentColor = new THREE.Color('#b9a2ff');
  const camQ = new THREE.Quaternion();
  const rootQ = new THREE.Quaternion();

  function setActive(on) {
    targetActive = on ? 1 : 0;
    if (on) { group.visible = true; lights.visible = true; }
  }

  // 点击拾取：命中封皮 / 书页实例后返回对应书目序号（booksData.js 的索引），没命中返回 -1
  function pick(raycaster) {
    if (active < 0.5 || !group.visible) return -1;
    const hits = raycaster.intersectObjects([covers, pages], false);
    if (!hits.length) return -1;
    const h = hits[0];
    const idx = h.object === covers ? Math.floor(h.instanceId / 3) : h.instanceId;
    return books[idx] ? books[idx].recipe : -1;
  }

  function setTheme(th) {
    if (!th) return;
    accentColor.set(th.accent);
    rim.color.copy(accentColor);
    glowMat.color.set('#ffd98a').lerp(accentColor, 0.35);
    sparkles.forEach((s) => { if (s.tinted) s.sprite.material.color.copy(accentColor); });
  }

  function update(dt, elapsed, rhythm, pulse) {
    const k = Math.min(1, dt * (targetActive ? 7.5 : 10));
    active += (targetActive - active) * k;
    if (targetActive === 0 && active < 0.004) {
      active = 0;
      group.visible = false;
      lights.visible = false;
      return;
    }
    group.visible = true;
    lights.visible = true;
    const e = 1 - Math.pow(1 - Math.min(1, active), 3);
    // 从树脚向上「垒起来」的轻微弹出感
    group.scale.set(0.76 + 0.24 * e, 0.8 + 0.2 * e, 0.76 + 0.24 * e);

    // 顶星始终面向镜头（像真正的树顶星饰），避免随树自转到侧边变成一条薄片
    if (camera) {
      camera.getWorldQuaternion(camQ);
      root.getWorldQuaternion(rootQ).invert().multiply(camQ);
      starGroup.quaternion.copy(rootQ);
    }
    const starS = 1 + 0.045 * Math.sin(elapsed * 2.2) + rhythm * 0.13 + pulse * 0.1;
    starGroup.scale.setScalar(starS);
    starMat.emissiveIntensity = 0.55 + rhythm * 0.5 + pulse * 0.3;
    glowMat.opacity = Math.min(1, (0.5 + 0.16 * Math.sin(elapsed * 2.0) + rhythm * 0.26 + pulse * 0.18) * e);
    glow.scale.setScalar(3.0 * (0.95 + 0.07 * Math.sin(elapsed * 2.1) + rhythm * 0.16 + pulse * 0.2));
    ornMat.emissiveIntensity = 0.42 + rhythm * 0.35;
    ribbonMat.emissiveIntensity = 0.16 + rhythm * 0.24;

    sparkles.forEach((s) => {
      const tw = Math.max(0, Math.sin(elapsed * s.speed + s.phase));
      s.sprite.material.opacity = Math.min(1, (0.25 + 0.75 * tw * tw) * e * (0.55 + 0.35 * rhythm + 0.25 * pulse));
      s.sprite.scale.setScalar(s.baseScale * (0.7 + 0.55 * tw + 0.25 * rhythm));
    });
  }

  return { group, lights, setActive, setTheme, update, pick, bookCount: N };
}
