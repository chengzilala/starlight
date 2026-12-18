// 星河圣诞树 · 点亮一颗心：心形星群 + 心形星雨（新模块）
import * as THREE from 'three';

const HEART_POINT_COUNT = 1500;
const RAIN_COUNT = 160;
const HEART_POS = new THREE.Vector3(0, 6.6, 4.2);
const HEART_SCALE = 0.165;

const HEART_VERT = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBirth;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReveal;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = color;
    float appear = smoothstep(aBirth, aBirth + 0.28, uReveal);
    float twinkle = 0.68 + 0.32 * sin(uTime * 3.1 + aPhase);
    vAlpha = appear * (0.55 + 0.45 * twinkle);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = appear > 0.001 ? clamp(aSize * (0.72 + 0.42 * twinkle) * uPixelRatio * (26.0 / max(1.0, -mv.z)), 1.2, 20.0) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const HEART_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.01) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 40.0);
    float cH = exp(-abs(uv.y) * 42.0) * exp(-abs(uv.x) * 6.0);
    float cV = exp(-abs(uv.x) * 42.0) * exp(-abs(uv.y) * 6.0);
    float shape = clamp(core + (cH + cV) * 0.5, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(1.0), clamp(core * 0.62, 0.0, 0.9));
    gl_FragColor = vec4(col, shape * vAlpha);
  }
`;

const RAIN_VERT = `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute float aSpin;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;
  void main() {
    vColor = color;
    vAlpha = aAlpha;
    vRot = aPhase + uTime * aSpin;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aAlpha > 0.001 ? aSize * uPixelRatio * (30.0 / max(1.0, -mv.z)) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const RAIN_FRAG = `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;
  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vRot), s = sin(vRot);
    p = mat2(c, -s, s, c) * p + 0.5;
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) discard;
    vec4 tex = texture2D(uMap, p);
    if (tex.a < 0.02) discard;
    gl_FragColor = vec4(mix(vColor, vec3(1.0), tex.r * 0.32), tex.a * vAlpha);
  }
`;

// 心形参数方程（y 平移到以 0 为中心）
function heartCoord(t) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 6;
  return [x, y];
}

function createHeartRainTexture() {
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.translate(size / 2, size / 2 + 2);
  ctx.scale(1.06, 1.06);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-21, 0, -17, -16, -8, -16);
  ctx.bezierCurveTo(-3, -16, 0, -12, 0, -8);
  ctx.bezierCurveTo(0, -12, 3, -16, 8, -16);
  ctx.bezierCurveTo(17, -16, 21, 0, 0, 14);
  ctx.closePath();
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 7;
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeartFeature(scene, quality = null) {
  const dpr = quality?.dpr ?? Math.min(window.devicePixelRatio || 1, 2);
  const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const tmpColor = new THREE.Color();

  // 1. 心形星群（由 1500 颗碎钻星点组成，正面朝向镜头）
  const heartGroup = new THREE.Group();
  heartGroup.position.copy(HEART_POS);
  heartGroup.rotation.z = -0.05;
  scene.add(heartGroup);

  const pos = new Float32Array(HEART_POINT_COUNT * 3);
  const col = new Float32Array(HEART_POINT_COUNT * 3);
  const sizes = new Float32Array(HEART_POINT_COUNT);
  const phases = new Float32Array(HEART_POINT_COUNT);
  const births = new Float32Array(HEART_POINT_COUNT);
  for (let i = 0; i < HEART_POINT_COUNT; i++) {
    const outline = i < HEART_POINT_COUNT * 0.62;
    const t = Math.random() * Math.PI * 2;
    let [hx, hy] = heartCoord(t);
    if (outline) {
      const j = 1 + (Math.random() - 0.5) * 0.04;
      hx *= j; hy *= j;
    } else {
      const r = Math.pow(Math.random(), 0.6);
      hx *= r; hy *= r;
    }
    const i3 = i * 3;
    pos[i3] = hx * HEART_SCALE;
    pos[i3 + 1] = hy * HEART_SCALE;
    pos[i3 + 2] = (Math.random() - 0.5) * 0.5;
    const ny = (hy + 11) / 22; // 0 底部 → 1 顶部
    births[i] = THREE.MathUtils.clamp((1 - ny) * 0.55 + Math.random() * 0.38, 0, 0.95);
    sizes[i] = outline ? 2.4 + Math.random() * 4.0 : 1.2 + Math.random() * 2.4;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const heartGeo = new THREE.BufferGeometry();
  heartGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  heartGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  heartGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  heartGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  heartGeo.setAttribute('aBirth', new THREE.BufferAttribute(births, 1));

  const heartMat = new THREE.ShaderMaterial({
    vertexShader: HEART_VERT,
    fragmentShader: HEART_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uReveal: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  });
  quality?.register(heartMat.uniforms.uPixelRatio);
  const heartPoints = new THREE.Points(heartGeo, heartMat);
  heartPoints.visible = false;
  heartPoints.frustumCulled = false;
  heartGroup.add(heartPoints);

  // 2. 心形星雨（心雨：从夜空缓缓飘落的心形光点）
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainCol = new Float32Array(RAIN_COUNT * 3);
  const rainSize = new Float32Array(RAIN_COUNT);
  const rainAlpha = new Float32Array(RAIN_COUNT);
  const rainPhase = new Float32Array(RAIN_COUNT);
  const rainSpin = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPhase[i] = Math.random() * Math.PI * 2;
    rainSpin[i] = (Math.random() - 0.5) * 1.6;
    rainPos[i * 3 + 1] = -999;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainGeo.setAttribute('color', new THREE.BufferAttribute(rainCol, 3));
  rainGeo.setAttribute('aSize', new THREE.BufferAttribute(rainSize, 1));
  rainGeo.setAttribute('aAlpha', new THREE.BufferAttribute(rainAlpha, 1));
  rainGeo.setAttribute('aPhase', new THREE.BufferAttribute(rainPhase, 1));
  rainGeo.setAttribute('aSpin', new THREE.BufferAttribute(rainSpin, 1));

  const rainMat = new THREE.ShaderMaterial({
    vertexShader: RAIN_VERT,
    fragmentShader: RAIN_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uMap: { value: createHeartRainTexture() },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  });
  quality?.register(rainMat.uniforms.uPixelRatio);
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);
  const rainParticles = Array.from({ length: RAIN_COUNT }, () => ({
    active: false, x: 0, y: 0, z: 0, vy: 0, sway: 0, phase: 0, size: 0, alpha: 0, fade: 0, color: '#ffffff',
  }));
  let rainRemaining = 0, rainAcc = 0, rainDirty = false;

  let palette = ['#ffb8dc', '#ffffff', '#b9a2ff'];
  let lit = false, reveal = 0;

  function setTheme(th) {
    if (!th) return;
    palette = [th.accent, th.accent, '#ffffff', th.starTint || '#ffffff', '#ffb8dc'];
    for (let i = 0; i < HEART_POINT_COUNT; i++) {
      tmpColor.set(palette[Math.floor(Math.random() * palette.length)]);
      col[i * 3] = tmpColor.r; col[i * 3 + 1] = tmpColor.g; col[i * 3 + 2] = tmpColor.b;
    }
    heartGeo.attributes.color.needsUpdate = true;
    rainParticles.forEach((p) => { if (p.active) { tmpColor.set(palette[Math.floor(Math.random() * palette.length)]); p.color = `#${tmpColor.getHexString()}`; } });
    rainDirty = true;
  }

  function spawnRainHeart() {
    const p = rainParticles.find((q) => !q.active);
    if (!p) return;
    p.active = true;
    p.x = -13 + Math.random() * 26;
    p.y = 12.5 + Math.random() * 4.5;
    p.z = -5 + Math.random() * 14;
    p.vy = 1.35 + Math.random() * 1.85;
    p.sway = 0.35 + Math.random() * 0.8;
    p.phase = Math.random() * Math.PI * 2;
    p.size = 12 + Math.random() * 18;
    p.alpha = 0.5 + Math.random() * 0.42;
    p.fade = 0;
    p.color = palette[Math.floor(Math.random() * palette.length)];
  }

  function updateRain(dt, elapsed) {
    if (rainRemaining > 0) {
      rainRemaining = Math.max(0, rainRemaining - dt);
      rainAcc += dt * 24;
      while (rainAcc >= 1) { rainAcc -= 1; spawnRainHeart(); }
    } else {
      rainAcc = 0;
    }
    let anyActive = false;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const p = rainParticles[i];
      if (!p.active) continue;
      anyActive = true;
      p.fade = Math.min(1, p.fade + dt * 2.2);
      p.y -= p.vy * dt;
      p.x += Math.sin(elapsed * 1.15 + p.phase) * p.sway * dt;
      const i3 = i * 3;
      if (p.y < -7) {
        p.active = false;
        rainAlpha[i] = 0;
        rainPos[i3 + 1] = -999;
        rainDirty = true;
        continue;
      }
      const fadeOut = THREE.MathUtils.clamp((p.y + 7) / 2.5, 0, 1);
      rainPos[i3] = p.x; rainPos[i3 + 1] = p.y; rainPos[i3 + 2] = p.z;
      tmpColor.set(p.color);
      rainCol[i3] = tmpColor.r; rainCol[i3 + 1] = tmpColor.g; rainCol[i3 + 2] = tmpColor.b;
      rainSize[i] = p.size;
      rainAlpha[i] = p.alpha * p.fade * fadeOut;
      rainDirty = true;
    }
    if (anyActive || rainDirty) {
      rainGeo.attributes.position.needsUpdate = true;
      rainGeo.attributes.color.needsUpdate = true;
      rainGeo.attributes.aSize.needsUpdate = true;
      rainGeo.attributes.aAlpha.needsUpdate = true;
      rainDirty = anyActive;
    }
  }

  function trigger() {
    lit = true;
    reveal = REDUCED ? 1.8 : 0;
    heartPoints.visible = true;
    heartMat.uniforms.uReveal.value = reveal;
    rainRemaining = Math.max(rainRemaining, 6.5);
    rainAcc = 1; // 先落下一颗心雨
  }

  function reset() {
    lit = false;
    reveal = 0;
    heartPoints.visible = false;
    rainRemaining = 0;
    rainAcc = 0;
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainParticles[i].active = false;
      rainAlpha[i] = 0;
      rainPos[i * 3 + 1] = -999;
    }
    rainGeo.attributes.position.needsUpdate = true;
    rainGeo.attributes.aAlpha.needsUpdate = true;
  }

  function update(dt, elapsed, beat = 0) {
    heartMat.uniforms.uTime.value = elapsed;
    rainMat.uniforms.uTime.value = elapsed;
    if (lit) {
      reveal = Math.min(1.8, reveal + dt * 1.2);
      heartMat.uniforms.uReveal.value = reveal;
      if (!REDUCED) {
        heartGroup.position.y = HEART_POS.y + Math.sin(elapsed * 0.9) * 0.08;
        heartGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.1;
        heartGroup.scale.setScalar(1 + 0.03 * Math.sin(elapsed * 2.1) + beat * 0.04);
      }
    }
    updateRain(dt, elapsed);
  }

  return { setTheme, trigger, reset, update, isLit: () => lit };
}
