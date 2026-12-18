// 星河圣诞树 · 输出端抖动（Dither，新增模块）
// 在最终 sRGB 画面加极细微的颗粒抖动（±0.5/255），消除深黑夜空暗部的色带（banding）
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = `
  uniform sampler2D tDiffuse;
  uniform float uAmount;
  varying vec2 vUv;
  // 交错梯度噪声（Interleaved Gradient Noise）：比白噪声更细腻，肉眼几乎不可见
  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float n = (ign(gl_FragCoord.xy) - 0.5) * uAmount;
    gl_FragColor = vec4(c.rgb + n, c.a);
  }
`;

export class DitherPass extends Pass {
  constructor(amount = 1 / 255) {
    super();
    this.uniforms = { tDiffuse: { value: null }, uAmount: { value: amount } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.fsQuad.dispose();
  }
}
