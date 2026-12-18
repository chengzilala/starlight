// 星河圣诞树 · 轻量三级泛光（新增模块）
// 原版 UnrealBloomPass 固定 5 级 mip 全量模糊（约 16 次全屏绘制），高 DPR 下开销大。
// 这里只保留最亮的钻核（阈值预筛）→ 半分辨率三级递降模糊 → 加回原画面，视觉接近且省一半以上开销。
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PREFILTER_FRAG = `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    float br = max(c.r, max(c.g, c.b));
    float w = smoothstep(uThreshold - 0.08, uThreshold + 0.08, br);
    gl_FragColor = vec4(c * w, 1.0);
  }
`;

const BLUR_FRAG = `
  uniform sampler2D tDiffuse;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
    sum += (texture2D(tDiffuse, vUv + uDir * 1.3846153846).rgb + texture2D(tDiffuse, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
    sum += (texture2D(tDiffuse, vUv + uDir * 3.2307692308).rgb + texture2D(tDiffuse, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const COPY_FRAG = `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0);
  }
`;

const COMPOSITE_FRAG = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tMip0;
  uniform sampler2D tMip1;
  uniform sampler2D tMip2;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec3 base = texture2D(tDiffuse, vUv).rgb;
    vec3 bloom = texture2D(tMip0, vUv).rgb
      + texture2D(tMip1, vUv).rgb * 0.72
      + texture2D(tMip2, vUv).rgb * 0.5;
    gl_FragColor = vec4(base + bloom * uStrength * 1.25, 1.0);
  }
`;

const MIP_COUNT = 3;

export class LightBloomPass extends Pass {
  constructor(strength = 0.2, threshold = 0.9) {
    super();
    this.strength = strength;
    this.threshold = threshold;
    this.mips = [];
    this._fsQuad = new FullScreenQuad();

    const mkMat = (frag, uniforms) => new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false,
    });

    this.prefilterMat = mkMat(PREFILTER_FRAG, {
      tDiffuse: { value: null }, uThreshold: { value: threshold },
    });
    this.blurMat = mkMat(BLUR_FRAG, {
      tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() },
    });
    this.copyMat = mkMat(COPY_FRAG, { tDiffuse: { value: null } });
    this.compositeMat = mkMat(COMPOSITE_FRAG, {
      tDiffuse: { value: null }, tMip0: { value: null }, tMip1: { value: null }, tMip2: { value: null },
      uStrength: { value: strength },
    });

    for (let i = 0; i < MIP_COUNT; i++) {
      const rtOpts = {
        type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: false, stencilBuffer: false,
      };
      this.mips.push({
        a: new THREE.WebGLRenderTarget(1, 1, rtOpts),
        b: new THREE.WebGLRenderTarget(1, 1, rtOpts),
      });
    }
    this.setSize(2, 2);
  }

  setSize(width, height) {
    for (let i = 0; i < MIP_COUNT; i++) {
      const d = 2 << i; // 2, 4, 8 逐级减半
      const w = Math.max(1, Math.round(width / d));
      const h = Math.max(1, Math.round(height / d));
      this.mips[i].a.setSize(w, h);
      this.mips[i].b.setSize(w, h);
    }
  }

  render(renderer, writeBuffer, readBuffer) {
    const quad = this._fsQuad;
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    // 1. 亮度阈值预筛 → mip0.a
    this.prefilterMat.uniforms.tDiffuse.value = readBuffer.texture;
    this.prefilterMat.uniforms.uThreshold.value = this.threshold;
    quad.material = this.prefilterMat;
    renderer.setRenderTarget(this.mips[0].a);
    quad.render(renderer);

    // 2. 三级：降采样（mip>0）→ 横向模糊 → 纵向模糊
    for (let i = 0; i < MIP_COUNT; i++) {
      const m = this.mips[i];
      if (i > 0) {
        this.copyMat.uniforms.tDiffuse.value = this.mips[i - 1].a.texture;
        quad.material = this.copyMat;
        renderer.setRenderTarget(m.a);
        quad.render(renderer);
      }
      const w = m.a.width, h = m.a.height;
      const radius = 1.35;
      this.blurMat.uniforms.tDiffuse.value = m.a.texture;
      this.blurMat.uniforms.uDir.value.set(radius / w, 0);
      quad.material = this.blurMat;
      renderer.setRenderTarget(m.b);
      quad.render(renderer);

      this.blurMat.uniforms.tDiffuse.value = m.b.texture;
      this.blurMat.uniforms.uDir.value.set(0, radius / h);
      renderer.setRenderTarget(m.a);
      quad.render(renderer);
    }

    // 3. 叠加回原画面
    this.compositeMat.uniforms.tDiffuse.value = readBuffer.texture;
    this.compositeMat.uniforms.tMip0.value = this.mips[0].a.texture;
    this.compositeMat.uniforms.tMip1.value = this.mips[1].a.texture;
    this.compositeMat.uniforms.tMip2.value = this.mips[2].a.texture;
    this.compositeMat.uniforms.uStrength.value = this.strength;
    quad.material = this.compositeMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    quad.render(renderer);

    renderer.autoClear = oldAutoClear;
  }

  dispose() {
    this.mips.forEach((m) => { m.a.dispose(); m.b.dispose(); });
    [this.prefilterMat, this.blurMat, this.copyMat, this.compositeMat].forEach((m) => m.dispose());
    this._fsQuad.dispose();
  }
}
