// 星河圣诞树 · 慢节奏星海绽开 + 外圈薄纱 + 碎钻北极星 + 心愿星定位主引擎
// 二次开发自 Caleb-Freya/diamond-starlight-tree（MIT License, Copyright (c) 2026 Mian & ShenYan）
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { LightBloomPass } from './bloom.js';
import { DitherPass } from './dither.js';
import { createQuality } from './quality.js';
import { createGlowRibbon } from './ribbon.js';
import { createApexDiamond } from './diamond.js';
import {
  THEMES, TREE_BASE_Y, TREE_HEIGHT, TREE_BASE_R,
  buildTreeSandPositions, buildGalaxySea,
} from './config.js';
import {
  TREE_SAND_VERT, TREE_SAND_FRAG, SEA_VERT, SEA_FRAG,
  createNeedleStarTexture,
} from './shaders.js';
import {
  createGossamerVeil, createDiamondPolaris, createFallingDiamonds,
} from './veil.js';
import { createStarEffects } from './effects.js';
import { createHeartFeature } from './heart.js';
import { createBookTree } from './books.js';
import { createFormStage, FORM_SHAPES } from './formShapes.js';

// 设备粒子档位（2026-12-17）：按核心数 / 设备内存 / 触屏综合判断，低端机减星点、关泛光
function detectTier() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 0; // GB，仅部分浏览器提供
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const minSide = Math.min(window.screen?.width || 999, window.screen?.height || 999);
  if (cores <= 4 || (mem && mem <= 2) || (coarse && minSide <= 500)) return 'low';
  if (cores <= 6 || coarse || (mem && mem <= 4)) return 'mid';
  return 'high';
}
const TIER_NAME = detectTier();
// dpr 为「设备像素比上限」：高分屏（Retina 2x / 手机 3x）按原生密度渲染，不再被压到 2 倍以下
const TIER = {
  high: { tree: 36000, sea: 38000, dpr: 3, bloom: true },
  mid: { tree: 22000, sea: 24000, dpr: 2, bloom: true },
  low: { tree: 12000, sea: 12000, dpr: 1, bloom: false },
}[TIER_NAME];
const TREE_COUNT = TIER.tree;
const SEA_COUNT = TIER.sea;

// 泛光（清晰度收敛）：只看最亮的钻核、半径收窄，避免整棵树被大范围光晕糊掉
const BLOOM_STRENGTH = 0.2;
const BLOOM_RADIUS = 0.05;
const BLOOM_THRESHOLD = 0.9;

// 开场三幕舒缓节奏参数（总计约 11 秒）
const SEA_DUR = 3.8;      // 银河从漩涡中心慢慢绽开耗时
const LEAD_START = 1.6;   // 银河绽开近半时，领航星从容起飞
const LEAD_DUR = 7.8;     // 领航星优雅缓慢盘旋上升耗时
const LEAD_END = LEAD_START + LEAD_DUR; // 9.4s 落定树顶

// 心愿星发光贴图（径向渐变光晕）
function createWishGlowTexture() {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarlightScene(container, onWishClick, hooks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040b1e');
  scene.fog = new THREE.FogExp2('#040b1e', 0.011);
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 7.2, 30.2);
  camera.lookAt(0, 2.45, 0);

  // 手机比例自适应：桌面保持原构图；手机（竖屏 / 横屏）按安全区重算基准距离与视线高度，
  // 让整棵树（树顶钻石到树脚）落在顶部标题与底部圆钮 / 页脚之间，不被裁切
  const BASE_ZOOM = 30.2;
  const BASE_LOOK_Y = 2.45;
  const CAM_Y_RATIO = 7.2 / 30.2;
  const fitCamera = new THREE.PerspectiveCamera(44, 1, 0.1, 220);
  const fitVec = new THREE.Vector3();
  const FIT_POINTS = [];
  for (const h of [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84]) {
    const r = (1 - h) * TREE_BASE_R + 0.45;
    const y = TREE_BASE_Y + h * TREE_HEIGHT;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) FIT_POINTS.push(new THREE.Vector3(dx * r, y, dz * r));
  }
  FIT_POINTS.push(new THREE.Vector3(0, TREE_BASE_Y + TREE_HEIGHT + 0.85, 0)); // 树顶钻石
  FIT_POINTS.push(new THREE.Vector3(0, TREE_BASE_Y - 0.35, 0)); // 树脚

  function fitBounds(z, lookY, W, H) {
    fitCamera.aspect = W / H;
    fitCamera.position.set(0, CAM_Y_RATIO * z, z);
    fitCamera.lookAt(0, lookY, 0);
    fitCamera.updateProjectionMatrix();
    fitCamera.updateMatrixWorld();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of FIT_POINTS) {
      fitVec.copy(p).project(fitCamera);
      const x = (fitVec.x * 0.5 + 0.5) * W;
      const y = (-fitVec.y * 0.5 + 0.5) * H;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { minX, maxX, minY, maxY };
  }

  function computeFraming() {
    const W = window.innerWidth, H = window.innerHeight;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const compact = W <= 720 || H <= 500 || (coarse && Math.min(W, H) <= 500);
    if (!compact) return { baseZoom: BASE_ZOOM, lookY: BASE_LOOK_Y, compact: false };
    const landscape = W > H;
    const padX = Math.max(14, W * 0.08);
    const topSafe = Math.min(H * 0.26, 104); // 顶部标题 / 右上按钮
    const bottomSafe = landscape ? 64 : Math.min(H * 0.34, 142); // 底部圆钮 + 页脚
    const availW = W - padX * 2;
    const availH = H - topSafe - bottomSafe;
    const targetCenterY = topSafe + availH / 2;
    let lookY = BASE_LOOK_Y;
    let baseZoom = BASE_ZOOM;
    for (let iter = 0; iter < 3; iter++) {
      // 二分求缩放：投影包围盒同时放进可用宽高
      let lo = 12, hi = 90;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        const b = fitBounds(mid, lookY, W, H);
        const fits = (b.maxY - b.minY) <= availH && (b.maxX - b.minX) <= availW;
        if (fits) hi = mid; else lo = mid;
      }
      baseZoom = hi;
      // 垂直居中到安全区：lookY 越大，画面整体越往下移
      const b = fitBounds(baseZoom, lookY, W, H);
      const centerY = (b.minY + b.maxY) / 2;
      const dy = targetCenterY - centerY;
      const dist = Math.sqrt(1 + CAM_Y_RATIO * CAM_Y_RATIO) * baseZoom;
      const worldPerPx = (2 * dist * Math.tan((44 * Math.PI) / 360)) / H;
      lookY += dy * worldPerPx;
    }
    return { baseZoom, lookY, compact: true };
  }

  let framing = { baseZoom: BASE_ZOOM, lookY: BASE_LOOK_Y, compact: false };
  let zoomMin = 15, zoomMax = 40;
  function applyFraming(initial = false) {
    const prev = framing;
    const rel = initial ? 1 : ctrl.targetZoom / prev.baseZoom;
    framing = computeFraming();
    zoomMin = 15;
    zoomMax = framing.compact ? Math.max(40, Math.round(framing.baseZoom * 1.6)) : 40;
    // 保持用户当前缩放相对基准的比例（首次进入为 1）
    const target = Math.max(zoomMin, Math.min(zoomMax, framing.baseZoom * rel));
    ctrl.targetZoom = target;
    ctrl.zoom = target;
    console.info('[星河圣诞树] 构图', framing.compact ? `手机 ${window.innerWidth}×${window.innerHeight}` : '桌面', `基准距离 ${framing.baseZoom.toFixed(1)}`, `视线高度 ${framing.lookY.toFixed(2)}`);
  }

  // 画质控制器：统一管理原生 DPR 上限、标准 / 超清档、动态分辨率
  const quality = createQuality({ tier: TIER_NAME, cap: TIER.dpr });
  const renderer = new THREE.WebGLRenderer({
    // 后期合成走的是非 MSAA 离屏缓冲，默认缓冲的 antialias 不起作用，抗锯齿交给 SMAA
    antialias: false, alpha: false, powerPreference: 'high-performance',
    // 不再常驻 preserveDrawingBuffer：导出海报 / 录制视频前调用 renderSync() 同步渲染一帧再读回
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(quality.dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloomPass = null;
  if (TIER.bloom) {
    // 三级轻量泛光：阈值预筛最亮钻核 + 半分辨率逐级模糊，替代固定 5 级 mip 的 UnrealBloomPass
    bloomPass = new LightBloomPass(BLOOM_STRENGTH, BLOOM_THRESHOLD);
    composer.addPass(bloomPass);
  }
  // 统一在最后做 ACES 色调映射 + sRGB 输出（场景先以线性 HDR 进合成器，泛光在线性空间叠加，避免泛光发白、画面发灰）
  composer.addPass(new OutputPass());
  // 输出后再做 SMAA 边缘抗锯齿 + 极细抖动（消除深黑天空暗部的 8bit 色带）
  composer.addPass(new SMAAPass(window.innerWidth, window.innerHeight));
  composer.addPass(new DitherPass(1 / 255));
  console.info('[星河圣诞树] 粒子档位', TIER_NAME, `树 ${TREE_COUNT} / 海 ${SEA_COUNT}`, `像素比 ${quality.dpr}`, `画质 ${quality.mode === 'ultra' ? '超清' : '标准'}`);

  const root = new THREE.Group();
  scene.add(root);

  const starTex = createNeedleStarTexture();
  const effects = createStarEffects(root, scene, starTex, quality);
  const veil = createGossamerVeil(root, quality);
  const polaris = createDiamondPolaris(root, starTex, quality);
  const diamondSnow = createFallingDiamonds(scene, quality);
  const heart = createHeartFeature(scene, quality);
  const bookTree = createBookTree(root, scene, starTex, camera);
  // 14 款纸感 / 星海 / 中式 / 光影形态：Canvas 2D 逐帧画到贴图上，挂在相机前的全屏平面
  // （相机必须进入场景图，其子节点才会参与渲染）
  scene.add(camera);
  const formStage = createFormStage(camera);
  const dpr = quality.dpr;

  // 1. 脚下浩瀚螺旋银河涟漪星海（38000 颗细沙，慢慢旋转绽开）
  const seaData = buildGalaxySea(SEA_COUNT);
  const seaGeo = new THREE.BufferGeometry();
  seaGeo.setAttribute('position', new THREE.BufferAttribute(seaData.positions, 3));
  seaGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SEA_COUNT * 3), 3));
  seaGeo.setAttribute('aRadius', new THREE.BufferAttribute(seaData.radii, 1));
  seaGeo.setAttribute('aCrest', new THREE.BufferAttribute(seaData.crestWeights, 1));
  seaGeo.setAttribute('aPhase', new THREE.BufferAttribute(seaData.phases, 1));
  const seaMat = new THREE.ShaderMaterial({
    vertexShader: SEA_VERT, fragmentShader: SEA_FRAG,
    uniforms: {
      uTime: { value: 0 }, uPixelRatio: { value: dpr },
      uSeaReveal: { value: 0 }, uPulseR: { value: 0 },
      uRingR: { value: 0 }, uRingA: { value: 0 },
      uBass: { value: 0 }, uMid: { value: 0 }, uTreble: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, vertexColors: true,
  });
  quality.register(seaMat.uniforms.uPixelRatio);
  const seaPoints = new THREE.Points(seaGeo, seaMat);
  root.add(seaPoints);

  // 2. 36000 颗极细碎钻树身
  const shapes = buildTreeSandPositions(TREE_COUNT);
  const curPos = new Float32Array(shapes.tree);
  let targetPos = shapes.tree;
  const treeGeo = new THREE.BufferGeometry();
  treeGeo.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
  treeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TREE_COUNT * 3), 3));
  const treeSizes = Float32Array.from({ length: TREE_COUNT }, (_, i) =>
    shapes.isAccent[i] > 0.7 ? (4.6 + Math.random() * 4.2) : (1.55 + Math.random() * 1.95)
  );
  const treePhases = Float32Array.from({ length: TREE_COUNT }, () => Math.random() * Math.PI * 2);
  treeGeo.setAttribute('aSize', new THREE.BufferAttribute(treeSizes, 1));
  treeGeo.setAttribute('aPhase', new THREE.BufferAttribute(treePhases, 1));
  treeGeo.setAttribute('aBirth', new THREE.BufferAttribute(shapes.births, 1));
  treeGeo.setAttribute('aHeight', new THREE.BufferAttribute(shapes.heights, 1));
  treeGeo.setAttribute('aAccent', new THREE.BufferAttribute(shapes.isAccent, 1));

  const treeMat = new THREE.ShaderMaterial({
    vertexShader: TREE_SAND_VERT, fragmentShader: TREE_SAND_FRAG,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr }, uGrow: { value: 0 }, uSweep: { value: 0 }, uBeat: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, vertexColors: true,
  });
  quality.register(treeMat.uniforms.uPixelRatio);
  const treePoints = new THREE.Points(treeGeo, treeMat);
  root.add(treePoints);

  // 3. 两条极纤细流光银丝（屏幕空间抗锯齿胖线：任意 DPR 下都保持锐利线芯与 1px 羽化）
  const ribbon1 = createGlowRibbon({ turns: 5.5, phaseOffset: 0, radiusScale: 1.035, steps: 420, color: 0xe6f5ff, opacity: 0.3, width: 1.15, dpr });
  const ribbon2 = createGlowRibbon({ turns: 3.8, phaseOffset: Math.PI, radiusScale: 1.07, steps: 420, color: 0xb7e4ff, opacity: 0.16, width: 1.0, dpr });
  root.add(ribbon1.mesh, ribbon2.mesh);
  quality.register(ribbon1.material.uniforms.uPixelRatio);
  quality.register(ribbon2.material.uniforms.uPixelRatio);
  const bufSize = new THREE.Vector2();
  function syncRibbonResolution() {
    renderer.getDrawingBufferSize(bufSize);
    ribbon1.setResolution(bufSize.x, bufSize.y);
    ribbon2.setResolution(bufSize.x, bufSize.y);
  }
  syncRibbonResolution();

  // 树顶切面钻石（八面体几何，随北极星一起绽放）
  const apexDiamond = createApexDiamond(root, new THREE.Vector3(0, TREE_BASE_Y + TREE_HEIGHT + 0.52, 0));
  let apexEnabled = true;

  // 4. 心愿星：每一句心愿是一颗挂在树上的发光星点（短句由 DOM 浮层跟随投影）
  const wishGroup = new THREE.Group();
  root.add(wishGroup);
  const wishGlowTex = createWishGlowTexture();
  let wishAnchors = [];
  let wishSprites = [];

  // 从某种形态的星点里按黄金分割确定性取一点（心愿星优先落在这套形态自己的星上）
  function sampleShapePoint(arr, idx) {
    const frac = (idx * 0.6180339887 + 0.31) % 1;
    const i = Math.min(TREE_COUNT - 1, Math.floor(frac * TREE_COUNT));
    return new THREE.Vector3(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]);
  }

  // 确定性地把第 idx 颗心愿星落到当前形态上（每种形态都有自己的落点，切换时重算并平滑移动）
  function wishAnchor(shapeKey, idx) {
    const t = 0.14 + ((idx * 0.6180339) % 1) * 0.72;
    if (shapeKey === 'book') {
      // 书堆圣诞树：按书堆外轮廓的圆锥面落点（比星沙锥略矮、略外扩）
      const bt = 0.2 + ((idx * 0.6180339) % 1) * 0.62;
      const angle = idx * 2.39996 + 0.9;
      const r = 0.55 + 4.35 * Math.pow(1 - bt, 1.05) + 0.55;
      return {
        t: 0.06,
        pos: new THREE.Vector3(Math.cos(angle) * r, TREE_BASE_Y + bt * 14.2, Math.sin(angle) * r),
      };
    }
    if (shapeKey !== 'tree' && shapes[shapeKey]) {
      return { t: 0.06, pos: sampleShapePoint(shapes[shapeKey], idx) };
    }
    const angle = idx * 2.39996 + 0.6;
    const r = (1 - t) * TREE_BASE_R + 0.52;
    return {
      t,
      pos: new THREE.Vector3(Math.cos(angle) * r, TREE_BASE_Y + t * TREE_HEIGHT, Math.sin(angle) * r),
    };
  }

  let prevWishCount = 0;
  function setWishes(list, animateNew = false) {
    const items = Array.isArray(list) ? list : [];
    // 新点亮的星语排在最前面，重建前记录旧数量即可判断哪几颗要走「流星划过 → 点亮」
    const newCount = animateNew ? Math.max(0, items.length - prevWishCount) : 0;
    while (wishGroup.children.length) {
      const sp = wishGroup.children[0];
      sp.material.dispose();
      wishGroup.remove(sp);
    }
    wishAnchors = [];
    wishSprites = [];
    items.forEach((_, idx) => {
      const { t, pos } = wishAnchor(activeShape, idx);
      const mat = new THREE.SpriteMaterial({
        map: wishGlowTex, color: 0xb0e2ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.scale.setScalar(0.001);
      sp.userData.wishIndex = idx;
      wishGroup.add(sp);
      wishSprites.push(sp);
      const isNew = idx < newCount && !REDUCED_MOTION;
      const from = isNew
        ? pos.clone().add(new THREE.Vector3(7.6 + idx * 0.8, 8.8 + idx * 0.5, 3.6))
        : null;
      wishAnchors.push({
        t, pos, target: pos.clone(), sprite: sp, wishIndex: idx, arrived: !isNew, flyT: 0, flash: 0, from,
      });
    });
    prevWishCount = items.length;
  }

  // 主题、形态与开场导演状态机
  // 系统开启「减少动态效果」时：跳过 11 秒开场、不自动旋转（2026-12-17 审计补齐）
  const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let activeTheme = 'intj', activeShape = 'tree', introTime = 0, introLandedBurst = false;

  function replayIntro() {
    introTime = 0;
    introLandedBurst = false;
    treeMat.uniforms.uGrow.value = 0;
    treeMat.uniforms.uSweep.value = 0;
    seaMat.uniforms.uSeaReveal.value = 0;
    seaMat.uniforms.uPulseR.value = 0;
    ribbon1.setProgress(0);
    ribbon2.setProgress(0);
    veil.update(0, 0);
    effects.resetTrail();
    heart.reset();
    wishSprites.forEach((sp) => sp.scale.setScalar(0.001));
    wishAnchors.forEach((a) => { a.arrived = true; a.flash = 0; });
    if (activeShape !== 'tree') setShape('tree');
    if (REDUCED_MOTION) {
      introTime = LEAD_END + 2;
      introLandedBurst = true;
      treeMat.uniforms.uGrow.value = 1;
      treeMat.uniforms.uSweep.value = 1.2;
      seaMat.uniforms.uSeaReveal.value = 1;
      seaMat.uniforms.uPulseR.value = 28;
      ribbon1.setProgress(1);
      ribbon2.setProgress(1);
      veil.update(1, 1);
      effects.updateLeadStar(1, false, 0, false);
    }
  }

  function setTheme(key) {
    if (!THEMES[key]) return;
    activeTheme = key;
    const th = THEMES[key];
    document.documentElement.style.setProperty('--bg-top', th.bgTop);
    document.documentElement.style.setProperty('--bg-mid', th.bgMid);
    document.documentElement.style.setProperty('--bg-bot', th.bgBot);
    document.documentElement.style.setProperty('--accent', th.accent);
    document.documentElement.style.setProperty('--title-glow', th.titleGlow);
    const arcStop = document.getElementById('arcStopMid');
    if (arcStop) arcStop.setAttribute('stop-color', th.accent);
    scene.background.set(th.sceneBg);
    scene.fog.color.set(th.sceneBg);

    ribbon1.setColor(th.ribbonColor);
    ribbon2.setColor(th.accent);
    veil.setTheme(th);
    polaris.setTheme(th);
    apexDiamond.setTheme(th);
    diamondSnow.setTheme(th);
    effects.setEffectTheme(key, th);
    heart.setTheme(th);
    bookTree.setTheme(th);
    wishSprites.forEach((sp) => sp.material.color.set(th.accent));

    const tc = new THREE.Color();
    const colAttr = treeGeo.attributes.color;
    for (let i = 0; i < TREE_COUNT; i++) {
      tc.set(th.treeColors[i % th.treeColors.length]);
      colAttr.setXYZ(i, tc.r, tc.g, tc.b);
    }
    colAttr.needsUpdate = true;

    const cDeep = new THREE.Color(th.seaDeep), cMid = new THREE.Color(th.seaMid), cCrest = new THREE.Color(th.seaCrest);
    const seaCol = seaGeo.attributes.color;
    for (let i = 0; i < SEA_COUNT; i++) {
      const w = seaData.crestWeights[i];
      if (w < 0.55) tc.copy(cDeep).lerp(cMid, w / 0.55);
      else tc.copy(cMid).lerp(cCrest, (w - 0.55) / 0.45);
      seaCol.setXYZ(i, tc.r, tc.g, tc.b);
    }
    seaCol.needsUpdate = true;
  }

  function setShape(key) {
    const isBook = key === 'book';
    const isForm = !!FORM_SHAPES[key];
    if (!isBook && !isForm && !shapes[key]) return;
    activeShape = key;
    bookTree.setActive(isBook);
    formStage.setActive(isForm ? key : null);
    treePoints.visible = !isBook && !isForm;
    if (!isBook && !isForm) targetPos = shapes[key];
    const isTree = key === 'tree';
    ribbon1.mesh.visible = isTree;
    ribbon2.mesh.visible = isTree;
    veil.group.visible = isTree;
    polaris.group.visible = isTree;
    apexEnabled = isTree;
    // 心愿星在所有形态都保留：切换后重算每颗星的目标落点，由 animate 平滑移过去
    wishGroup.visible = true;
    wishAnchors.forEach((a) => {
      const next = wishAnchor(key, a.wishIndex);
      a.target.copy(next.pos);
      a.t = next.t;
    });
    if (!isTree && introTime < LEAD_END) {
      introTime = LEAD_END + 1.5;
      treeMat.uniforms.uGrow.value = 1;
      seaMat.uniforms.uSeaReveal.value = 1;
      effects.updateLeadStar(1, false, 0, false);
    }
  }

  setTheme('intj');
  replayIntro();

  const ctrl = {
    rotY: 0, rotX: 0.02, targetRotY: 0, targetRotX: 0.02,
    zoom: 30.2, targetZoom: 30.2, autoSpin: !REDUCED_MOTION,
    beat: 0, bass: 0, mid: 0, treble: 0,
    pulse: 0, // 音乐拍点冲击（0~1.3，按帧指数衰减），驱动全画面韵律互动
  };
  applyFraming(true); // 手机竖屏 / 横屏按安全区自适应构图，桌面保持 30.2

  // 音乐韵律事件：强弱拍冲击、星海涟漪、乐句烟花（由音乐引擎在拍点调用）
  let rippleT = 9;
  function onBeat(ev) {
    if (!ev || !ev.kind || ev.kind === 'stop') { ctrl.pulse = 0; return; }
    if (REDUCED_MOTION) return;
    const s = ev.strength ?? 1;
    ctrl.pulse = Math.max(ctrl.pulse, s);
    if (ev.kind === 'bar' || ev.kind === 'phrase') {
      rippleT = 0;
      effects.emitSparkBurst(0, TREE_BASE_Y + TREE_HEIGHT + 0.52, 0, Math.round(10 + 8 * s), 0.8, 0.22);
    }
    if (ev.kind === 'phrase') {
      effects.spawnFirework();
      effects.emitSparkBurst(0, TREE_BASE_Y + TREE_HEIGHT * 0.45, 0, 80, 1.15, 0.25);
    }
  }

  // 像素比变化（浏览器缩放 / 拖到另一块缩放屏 / 超清档切换）时同步渲染器、合成器与所有点精灵材质
  quality.onChange((d) => {
    renderer.setPixelRatio(d);
    composer.setPixelRatio(d);
    syncRibbonResolution();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    quality.sync();
    syncRibbonResolution();
    applyFraming();
    if (formStage.active) formStage.resize();
  });

  // 心愿星投影到屏幕坐标（供 DOM 标签跟随 / 点击命中）
  const projVec = new THREE.Vector3();
  function getWishScreenPositions() {
    root.updateMatrixWorld();
    return wishAnchors.map((a) => {
      projVec.copy(a.pos);
      root.localToWorld(projVec);
      projVec.project(camera);
      return {
        index: a.wishIndex,
        x: (projVec.x * 0.5 + 0.5) * window.innerWidth,
        y: (-projVec.y * 0.5 + 0.5) * window.innerHeight,
        visible: a.arrived && a.sprite.scale.x > 0.25 && projVec.z < 1,
      };
    });
  }

  // 点击命中判定：屏幕距离 ≤ 36px 视为点到某颗心愿星
  function hitTestWish(clientX, clientY) {
    let best = -1, bestDist = 36 * 36;
    getWishScreenPositions().forEach((p) => {
      if (!p.visible) return;
      const dx = p.x - clientX, dy = p.y - clientY;
      const d = dx * dx + dy * dy;
      if (d < bestDist) { bestDist = d; best = p.index; }
    });
    if (best >= 0) { onWishClick?.(best); return true; }
    return false;
  }

  const invRootQuat = new THREE.Quaternion();
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    introTime += dt;

    treeMat.uniforms.uTime.value = elapsed;
    seaMat.uniforms.uTime.value = elapsed;

    // 律动驱动：平滑三频 + 拍点冲击，驱动树 / 星海 / 轻纱 / 星雪 / 北极星 / 泛光 / 镜头
    ctrl.pulse = ctrl.pulse < 0.002 ? 0 : ctrl.pulse * Math.exp(-dt * 3.4);
    const rhythm = Math.min(1.5, ctrl.beat + ctrl.pulse * 0.55);
    treeMat.uniforms.uBeat.value = rhythm;
    seaMat.uniforms.uBass.value = ctrl.bass;
    seaMat.uniforms.uMid.value = ctrl.mid;
    seaMat.uniforms.uTreble.value = ctrl.treble;
    if (rippleT < 1.15) {
      rippleT += dt;
      const p = Math.min(1, rippleT / 1.15);
      seaMat.uniforms.uRingR.value = 2 + p * 26;
      seaMat.uniforms.uRingA.value = (1 - p) * (1 - p) * 0.95;
    } else {
      seaMat.uniforms.uRingA.value = 0;
    }
    if (bloomPass) bloomPass.strength = BLOOM_STRENGTH + ctrl.pulse * 0.3;
    ribbon1.setOpacity(0.3 + ctrl.pulse * 0.38);
    ribbon2.setOpacity(0.16 + ctrl.pulse * 0.3);

    // 1. 银河星海从容旋转绽开（0 ~ 3.8s）
    const seaRaw = Math.min(1, introTime / SEA_DUR);
    seaMat.uniforms.uSeaReveal.value = seaRaw * seaRaw * (3 - 2 * seaRaw);

    // 2. 领航星优雅缓慢螺旋上升（1.6s ~ 9.4s）→ 落定树顶碎钻北极星绽放
    let grow = 0, starOpacity = 0, starScale = 0.001;
    if (introTime < LEAD_START) {
      const pre = Math.max(0, (introTime - 0.8) / (LEAD_START - 0.8));
      effects.updateLeadStar(0, pre > 0.01, pre, pre > 0.5 && Math.random() < 0.35);
    } else if (introTime < LEAD_END) {
      const p = (introTime - LEAD_START) / LEAD_DUR;
      grow = 0.25 * p + 0.75 * (0.5 - 0.5 * Math.cos(p * Math.PI));
      treeMat.uniforms.uGrow.value = grow;
      ribbon1.setProgress(grow);
      ribbon2.setProgress(Math.max(0, grow - 0.06) / 0.94);
      effects.updateLeadStar(grow, true, 1.0, true);
    } else {
      grow = 1.0;
      treeMat.uniforms.uGrow.value = 1.0;
      ribbon1.setProgress(1);
      ribbon2.setProgress(1);
      const after = introTime - LEAD_END;
      if (!introLandedBurst && activeShape === 'tree') {
        introLandedBurst = true;
        effects.emitSparkBurst(0, TREE_BASE_Y + TREE_HEIGHT + 0.52, 0, 95, 1.65, 0.3);
      }
      const leadFade = Math.max(0, 1 - after / 0.65);
      effects.updateLeadStar(1.0, leadFade > 0.01, leadFade, false);
      const pop = Math.min(1, after / 0.85);
      const easeOut = 1 - Math.pow(1 - pop, 3);
      starOpacity = easeOut;
      starScale = easeOut * (1.0 + 0.06 * Math.sin(elapsed * 2.5) + rhythm * 0.2);
      treeMat.uniforms.uSweep.value = Math.min(1.2, after * 0.75);
      seaMat.uniforms.uPulseR.value = Math.min(28, after * 14.0);
    }

    veil.update(elapsed, grow, rhythm);

    // 缓缓优雅自转（强拍时轻微加速律动）
    if (ctrl.autoSpin) ctrl.targetRotY += dt * (introTime < LEAD_END ? 0.12 : 0.16 + ctrl.pulse * 0.12);
    ctrl.rotY += (ctrl.targetRotY - ctrl.rotY) * 0.08;
    ctrl.rotX += (ctrl.targetRotX - ctrl.rotX) * 0.08;
    ctrl.zoom += (ctrl.targetZoom - ctrl.zoom) * 0.08;
    root.rotation.set(ctrl.rotX, ctrl.rotY, 0);
    seaPoints.rotation.y = elapsed * 0.045;
    camera.position.z = ctrl.zoom - ctrl.pulse * 0.28;
    camera.position.y = CAM_Y_RATIO * ctrl.zoom;
    camera.lookAt(0, framing.lookY, 0);

    invRootQuat.copy(root.quaternion).invert();
    polaris.update(elapsed, starOpacity, starScale, invRootQuat, camera.quaternion, rhythm);
    apexDiamond.update(elapsed, starOpacity * (apexEnabled ? 1 : 0), starScale, rhythm);

    const posArr = treeGeo.attributes.position.array;
    const speed = Math.min(1, dt * 3.6);
    for (let i = 0; i < posArr.length; i++) posArr[i] += (targetPos[i] - posArr[i]) * speed;
    treeGeo.attributes.position.needsUpdate = true;

    // 心愿星：树身长到对应高度后亮起，带轻微呼吸闪烁
    // 新点亮的星语先由侧上方划一道流星弧线落到星位，再闪一下点亮（减少动态效果时直接出现）
    wishAnchors.forEach((a, idx) => {
      const sp = a.sprite;
      a.pos.lerp(a.target, Math.min(1, dt * 3.6)); // 与星沙同速平滑切到新形态的落点
      const shouldShow = grow >= a.t;
      const pulse = 1.0 + 0.12 * Math.sin(elapsed * 2.2 + idx * 1.7) + rhythm * 0.18 + ctrl.pulse * 0.12;
      let goal = shouldShow ? 1.05 * pulse : 0.001;
      let px = a.pos.x, pz = a.pos.z;
      let py = a.pos.y + Math.sin(elapsed * 1.3 + idx) * 0.05;
      if (!a.arrived) {
        if (!shouldShow) {
          px = a.from.x; py = a.from.y; pz = a.from.z;
        } else {
          a.flyT = Math.min(1, a.flyT + dt / 1.05);
          const e = 1 - Math.pow(1 - a.flyT, 3);
          px = a.from.x + (a.pos.x - a.from.x) * e;
          pz = a.from.z + (a.pos.z - a.from.z) * e;
          py = a.from.y + (a.pos.y - a.from.y) * e + Math.sin(a.flyT * Math.PI) * 1.1;
          goal = 0.35 + 0.55 * e;
          if (Math.random() < 0.7) effects.emitSparkBurst(px, py, pz, 2, 0.45, 0.02);
          if (a.flyT >= 1) {
            a.arrived = true;
            a.flash = 1;
            effects.emitSparkBurst(a.pos.x, a.pos.y, a.pos.z, 18, 0.85, 0.12);
            hooks.onWishArrive?.(); // 心愿星到位（供轻音效 / 外部事件挂接）
          }
        }
      }
      if (a.flash > 0) {
        a.flash = Math.max(0, a.flash - dt * 2.4);
        goal *= 1 + 0.55 * a.flash;
      }
      sp.position.set(px, py, pz);
      sp.scale.setScalar(THREE.MathUtils.lerp(sp.scale.x, goal, Math.min(1, dt * (a.arrived ? 5.0 : 12))));
      sp.material.opacity = 0.82 + 0.18 * Math.sin(elapsed * 1.8 + idx);
    });

    diamondSnow.update(dt, elapsed, rhythm);
    effects.updateTransients(dt, elapsed);
    heart.update(dt, elapsed, rhythm);
    bookTree.update(dt, elapsed, rhythm, ctrl.pulse);
    formStage.draw(dt, ctrl);
    composer.render();
    // 帧时监控：卡顿自动降分辨率、稳定后慢慢回升（跳过开场着色器编译抖动）
    if (elapsed > 2) quality.reportFrame(dt * 1000);
  }
  animate();

  // 书堆形态：把屏幕点击换算成射线，拾取具体某一本书（返回 booksData.js 索引，-1 为未命中）
  const bookRaycaster = new THREE.Raycaster();
  const bookNdc = new THREE.Vector2();
  function pickBook(clientX, clientY) {
    if (activeShape !== 'book') return -1;
    const rect = container.getBoundingClientRect();
    bookNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    bookNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    bookRaycaster.setFromCamera(bookNdc, camera);
    return bookTree.pick(bookRaycaster);
  }

  return {
    __debug: () => ({ activeShape, treeVisible: treePoints.visible, form: formStage.active, stage: formStage, scene, camera, root }),
    setTheme, setShape, replayIntro, setWishes, onBeat,
    getWishScreenPositions, hitTestWish,
    pickBook,
    getCanvas: () => renderer.domElement,
    quality,
    // 关闭 preserveDrawingBuffer 后，导出海报 / 录制视频前先同步渲染一帧再读回画布
    renderSync: () => composer.render(),
    triggerDiamondRain: () => effects.triggerDiamondRain(8.0),
    triggerAuroraRise: () => effects.triggerAuroraRise(7.5),
    spawnFirework: () => effects.spawnFirework(),
    launchWishStar: () => effects.launchWishStar(activeTheme),
    triggerHeart: () => {
      heart.trigger();
      effects.emitSparkBurst(0, 6.6, 4.2, 110, 1.25, 0.25);
      setTimeout(() => effects.emitSparkBurst(0, 6.6, 4.2, 70, 0.9, 0.2), 320);
    },
    resetHeart: () => { heart.reset(); },
    ctrl,
    get zoomMin() { return zoomMin; },
    get zoomMax() { return zoomMax; },
  };
}
