// 星河圣诞树 · 树顶切面钻石（新增模块）
// 原版树顶只有点精灵 + 贴图，近看是“光点”。这里补一颗真正的八面体切面几何钻石：
// 每个三角面有独立法线，靠虚拟光照 / 菲涅尔 / 高光在旋转时产生真实的刻面明暗与火彩。
import * as THREE from 'three';

const VERT = `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBeat;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    if (uOpacity < 0.01) discard;
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.6);

    vec3 l1 = normalize(vec3(0.4, 0.82, 0.45));
    vec3 l2 = normalize(vec3(-0.62, 0.18, 0.76));
    float d1 = max(dot(n, l1), 0.0);
    float d2 = max(dot(n, l2), 0.0);
    float spec = pow(max(dot(n, normalize(l1 + v)), 0.0), 26.0);

    float sweep = 0.5 + 0.5 * sin(uTime * 0.9 + n.x * 2.2 + n.y * 1.4);
    float facet = 0.3 + 0.7 * (d1 * 0.62 + d2 * 0.38);

    vec3 col = mix(uColor, vec3(1.0), clamp(fresnel * 0.72 + spec * 0.9, 0.0, 1.0));
    col += vec3(1.0) * spec * 0.55;
    col *= 0.72 + 0.55 * facet * (0.72 + 0.28 * sweep) + uBeat * 0.35;
    float alpha = clamp(0.62 + fresnel * 0.46 + spec * 0.55 + facet * 0.22, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha * uOpacity);
  }
`;

export function createApexDiamond(root, position, color = '#dff4ff') {
  const geo = new THREE.OctahedronGeometry(0.44, 0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBeat: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(position);
  mesh.scale.setScalar(0.001);
  mesh.visible = false;
  root.add(mesh);

  return {
    mesh,
    setTheme(th) {
      if (th) mat.uniforms.uColor.value.set(th.ribbonColor || '#dff4ff');
    },
    update(elapsed, opacity, scale, beat = 0) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uOpacity.value = opacity;
      mat.uniforms.uBeat.value = beat;
      mesh.visible = opacity > 0.01 && scale > 0.005;
      if (!mesh.visible) return;
      const s = Math.max(0.001, scale);
      mesh.scale.set(s * 1.05, s * 1.32, s * 1.05);
      mesh.rotation.y = elapsed * 0.75;
      mesh.rotation.x = 0.16 * Math.sin(elapsed * 0.6);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
