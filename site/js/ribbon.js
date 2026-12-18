// 星河圣诞树 · 屏幕空间抗锯齿胖线银丝（新增模块）
// 原版用 LineBasicMaterial：在 Retina / 高分屏上只有 1 物理像素且边缘有锯齿。
// 这里把折线展开成屏幕空间三角带，用片元距离场做 1px 羽化，线宽按 CSS 像素锁定、不随分辨率变细。
import * as THREE from 'three';
import { buildSpiralRibbonGeometry } from './shaders.js';

const VERT = `
  attribute vec3 aOther;
  attribute float aSide;
  uniform float uWidth;      // 线芯宽度（CSS 像素）
  uniform float uPixelRatio; // 设备像素比
  uniform vec2 uResolution;  // 画布物理像素尺寸
  varying float vDist;       // 到线芯中心的距离（物理像素，带符号）
  varying float vHalfCore;   // 线芯半宽（物理像素）
  varying float vFeather;    // 抗锯齿羽化宽度（物理像素）

  void main() {
    vec4 mvA = modelViewMatrix * vec4(position, 1.0);
    vec4 mvB = modelViewMatrix * vec4(aOther, 1.0);
    vec4 clipA = projectionMatrix * mvA;
    vec4 clipB = projectionMatrix * mvB;

    vec2 ndcA = clipA.xy / max(1e-5, clipA.w);
    vec2 ndcB = clipB.xy / max(1e-5, clipB.w);
    vec2 scrA = ndcA * uResolution * 0.5;
    vec2 scrB = ndcB * uResolution * 0.5;
    vec2 dir = scrB - scrA;
    float len = length(dir);
    dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);

    float halfCore = max(0.5 * uWidth * uPixelRatio, 0.5);
    float feather = max(1.25 * uPixelRatio, 1.0);
    float halfW = halfCore + feather * 3.0;
    float offsetPx = aSide * halfW;

    vec4 clip = clipA;
    clip.xy += (nrm * offsetPx * 2.0 / uResolution) * clipA.w;
    gl_Position = clip;

    vDist = offsetPx;
    vHalfCore = halfCore;
    vFeather = feather;
  }
`;

const FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vDist;
  varying float vHalfCore;
  varying float vFeather;

  void main() {
    float d = abs(vDist);
    // 锐利线芯：1px 羽化抗锯齿
    float core = 1.0 - smoothstep(vHalfCore - vFeather, vHalfCore + vFeather, d);
    // 极淡外晕，保留一点星丝发光感但不糊
    float halo = (1.0 - smoothstep(vHalfCore, vHalfCore + vFeather * 3.0, d)) * 0.28;
    float a = max(core, halo) * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

export function createGlowRibbon({ turns, phaseOffset, radiusScale, steps = 420, color, opacity, width = 1.15, dpr = 1 }) {
  const base = buildSpiralRibbonGeometry(turns, phaseOffset, radiusScale, steps);
  const src = base.attributes.position.array;
  const segCount = steps;
  const vertCount = segCount * 6;
  const position = new Float32Array(vertCount * 3);
  const aOther = new Float32Array(vertCount * 3);
  const aSide = new Float32Array(vertCount);

  const writeVert = (vi, p, o, side) => {
    position[vi * 3] = p[0]; position[vi * 3 + 1] = p[1]; position[vi * 3 + 2] = p[2];
    aOther[vi * 3] = o[0]; aOther[vi * 3 + 1] = o[1]; aOther[vi * 3 + 2] = o[2];
    aSide[vi] = side;
  };
  for (let i = 0; i < segCount; i++) {
    const a = [src[i * 3], src[i * 3 + 1], src[i * 3 + 2]];
    const b = [src[(i + 1) * 3], src[(i + 1) * 3 + 1], src[(i + 1) * 3 + 2]];
    const vi = i * 6;
    writeVert(vi, a, b, -1);
    writeVert(vi + 1, a, b, 1);
    writeVert(vi + 2, b, a, 1);
    writeVert(vi + 3, a, b, -1);
    writeVert(vi + 4, b, a, 1);
    writeVert(vi + 5, b, a, -1);
  }
  base.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('aOther', new THREE.BufferAttribute(aOther, 3));
  geo.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
  geo.setDrawRange(0, 0);

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uWidth: { value: width },
      uPixelRatio: { value: dpr },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    material: mat,
    // 生长进度 0~1（替代原 Line 的 setDrawRange）
    setProgress(p) {
      const seg = Math.max(0, Math.min(1, p)) * segCount;
      geo.setDrawRange(0, Math.floor(seg) * 6);
    },
    setColor(hex) { mat.uniforms.uColor.value.set(hex); },
    setOpacity(v) { mat.uniforms.uOpacity.value = v; },
    setResolution(w, h) { mat.uniforms.uResolution.value.set(Math.max(1, w), Math.max(1, h)); },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
