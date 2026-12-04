import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gradientMap, rng } from './toon.js';

export const SUN_DIR = new THREE.Vector3(-0.62, 0.5, 0.32).normalize(); // late afternoon, from the west

export function createSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenith: { value: new THREE.Color('#4f9fe6') },
        horizon: { value: new THREE.Color('#d6ecf3') },
        glow: { value: new THREE.Color('#ffd7a3') },
        sunDir: { value: SUN_DIR.clone() },
        disc: { value: new THREE.Color('#fff0d0') },
        discSize: { value: 400 },
        night: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir;
        uniform vec3 disc; uniform float discSize; uniform float night; uniform float uTime;
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(horizon, zenith, pow(smoothstep(0.0, 0.6, h), 0.8));
          float s = max(dot(d, sunDir), 0.0);
          c = mix(c, glow, pow(s, 6.0) * 0.6 * (1.0 - h));
          c += disc * smoothstep(0.5, 0.9, pow(s, discSize)) * 1.4;
          c += disc * pow(s, discSize * 0.08) * 0.25;
          // stars
          vec3 cell = floor(d * 240.0);
          float r = hash(cell);
          float star = step(0.9972, r) * smoothstep(0.04, 0.35, h);
          float tw = 0.55 + 0.45 * sin(uTime * 2.5 + r * 400.0);
          c += vec3(0.95, 0.97, 1.0) * star * tw * night * 1.2;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  sky.renderOrder = -1;
  return sky;
}

export function createClouds() {
  const rand = rng(77);
  const group = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    color: '#fffaf2',
    emissive: '#f2dcc4',
    emissiveIntensity: 0.45,
    gradientMap,
    fog: false,
  });
  for (let c = 0; c < 22; c++) {
    const parts = [];
    const n = 6 + Math.floor(rand() * 6);
    for (let i = 0; i < n; i++) {
      const r = 1 + rand() * 1.2;
      const g = new THREE.SphereGeometry(r, 16, 10);
      const t = i / (n - 1) - 0.5;
      g.translate(t * 6 + (rand() - 0.5), r * 0.55 + (1 - Math.abs(t) * 1.6) * 1.2 * rand(), (rand() - 0.5) * 2);
      parts.push(g);
    }
    const geo = mergeGeometries(parts);
    // flatten the bottom
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.2) p.setY(i, 0.2 + (p.getY(i) - 0.2) * 0.15);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    const a = rand() * Math.PI * 2;
    const d = 260 + rand() * 260;
    const s = 9 + rand() * 9;
    m.position.set(Math.cos(a) * d, 60 + rand() * 90, Math.sin(a) * d);
    m.scale.set(s, s * 0.8, s);
    m.rotation.y = rand() * Math.PI;
    group.add(m);
  }
  return group;
}

export function createMountains() {
  const group = new THREE.Group();
  const rand = rng(5);
  const peak = (x, z, r, h, color, crater = 0) => {
    const g = new THREE.ConeGeometry(r, h, 48, 8, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (y + h / 2) / h; // 0 bottom .. 1 top
      const ang = Math.atan2(p.getZ(i), p.getX(i));
      const ridge = 1 + Math.sin(ang * 7 + x) * 0.05 * (1 - t) + Math.sin(ang * 13) * 0.03;
      // concave volcano profile
      const prof = Math.pow(1 - t, 1.7) + crater * t;
      const len = Math.hypot(p.getX(i), p.getZ(i)) || 1;
      const rr = r * prof * ridge;
      p.setXYZ(i, (p.getX(i) / len) * rr, y, (p.getZ(i) / len) * rr);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color, gradientMap, fog: false }));
    m.position.set(x, h / 2 - 2, z);
    group.add(m);
  };
  peak(-90, -520, 260, 190, '#7d9bb0', 0.06);
  peak(170, -600, 230, 150, '#8aa6b8', 0.05);
  peak(-380, -430, 200, 90, '#93afbf', 0);
  peak(420, -420, 220, 80, '#93afbf', 0);
  // nearer rolling hills
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.8;
    const d = 190 + rand() * 90;
    const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: rand() < 0.5 ? '#79a26a' : '#6c9764', gradientMap, fog: false }));
    m.position.set(Math.cos(a) * d, -2, Math.sin(a) * d);
    m.scale.set(40 + rand() * 40, 14 + rand() * 18, 30 + rand() * 30);
    group.add(m);
  }
  return group;
}
