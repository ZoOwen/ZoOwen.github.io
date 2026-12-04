import * as THREE from 'three';
import { rng } from './toon.js';

export const grassUniforms = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3(0, -100, 0) },
};

/** One tuft = several bent blades. Vertex colour goes dark at the root and light at the tip. */
function tuftGeometry(blades = 6) {
  const rand = rng(3);
  const pos = [];
  const col = [];
  const nrm = [];
  const root = new THREE.Color('#4f8a3a');
  const tip = new THREE.Color('#c8dc7a');
  for (let b = 0; b < blades; b++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.18;
    const ox = Math.cos(a) * r;
    const oz = Math.sin(a) * r;
    const h = 0.35 + rand() * 0.35;
    const w = 0.05 + rand() * 0.03;
    const lean = 0.08 + rand() * 0.18;
    const ca = Math.cos(a + 1.3);
    const sa = Math.sin(a + 1.3);
    const lx = Math.cos(a) * lean;
    const lz = Math.sin(a) * lean;
    // 2 segments per blade
    const v = [
      [ox - ca * w, 0, oz - sa * w, 0],
      [ox + ca * w, 0, oz + sa * w, 0],
      [ox - ca * w * 0.6 + lx * 0.4, h * 0.55, oz - sa * w * 0.6 + lz * 0.4, 0.55],
      [ox + ca * w * 0.6 + lx * 0.4, h * 0.55, oz + sa * w * 0.6 + lz * 0.4, 0.55],
      [ox + lx, h, oz + lz, 1],
    ];
    const tris = [0, 1, 2, 1, 3, 2, 2, 3, 4];
    for (const i of tris) {
      pos.push(v[i][0], v[i][1], v[i][2]);
      const c = root.clone().lerp(tip, v[i][3]);
      col.push(c.r, c.g, c.b);
      nrm.push(0, 1, 0); // up-facing normals: soft, even lighting
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

function windMaterial(extra = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...extra });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uPlayer = grassUniforms.uPlayer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uPlayer;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float hgt = position.y;
        float gust = sin(uTime * 1.3 + root.x * 0.22 + root.z * 0.15) * 0.5 + 0.5;
        float sway = sin(uTime * 2.6 + root.x * 0.9 + root.z * 0.7) * (0.12 + gust * 0.22);
        transformed.x += sway * hgt;
        transformed.z += sway * 0.5 * hgt;
        vec2 away = root.xz - uPlayer.xz;
        float d = length(away);
        float push = (1.0 - smoothstep(0.2, 1.1, d)) * hgt * 0.9;
        vec3 la = transpose(mat3(instanceMatrix)) * vec3(away.x, 0.0, away.y);
        transformed.xz += normalize(la.xz + 0.0001) * push;
        transformed.y -= push * 0.35;`
      );
  };
  return mat;
}

/**
 * Instanced grass tufts over the area, skipping spots where allowed(x, z) is false.
 */
export function createGrass({ count = 20000, minX, maxX, minZ, maxZ, allowed, seed = 9 }) {
  const rand = rng(seed);
  const geo = tuftGeometry(6);
  const mat = windMaterial();
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  let n = 0;
  let tries = 0;
  while (n < count && tries < count * 4) {
    tries++;
    const x = minX + rand() * (maxX - minX);
    const z = minZ + rand() * (maxZ - minZ);
    if (!allowed(x, z)) continue;
    // clumpier: thin out using a cheap noise field
    const field = Math.sin(x * 0.21) * Math.cos(z * 0.17) + Math.sin(x * 0.07 + z * 0.09);
    if (field < -0.9 && rand() < 0.7) continue;
    p.set(x, 0, z);
    e.set(0, rand() * Math.PI * 2, 0);
    q.setFromEuler(e);
    const k = 0.55 + rand() * 0.45 + Math.max(0, field) * 0.2;
    s.set(k * 1.2, k * (0.55 + rand() * 0.4), k * 1.2);
    m.compose(p, q, s);
    inst.setMatrixAt(n, m);
    col.setHSL(0.18 + rand() * 0.1, 0.35, 0.78 + rand() * 0.2);
    inst.setColorAt(n, col);
    n++;
  }
  inst.count = n;
  inst.frustumCulled = false;
  inst.receiveShadow = true;
  return inst;
}

/** Small instanced flowers sprinkled in the grass. */
export function createFlowers({ count = 1500, minX, maxX, minZ, maxZ, allowed, seed = 21 }) {
  const rand = rng(seed);
  const g = new THREE.IcosahedronGeometry(0.06, 0);
  g.translate(0, 0.42, 0);
  const stem = new THREE.CylinderGeometry(0.008, 0.008, 0.4, 3);
  stem.translate(0, 0.2, 0);
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const flowers = new THREE.InstancedMesh(g, mat, count);
  const m = new THREE.Matrix4();
  const colors = ['#ffffff', '#ffd84a', '#ff8fb1', '#f7f0a0', '#e46a4a'];
  const c = new THREE.Color();
  let n = 0;
  while (n < count) {
    const x = minX + rand() * (maxX - minX);
    const z = minZ + rand() * (maxZ - minZ);
    if (!allowed(x, z)) continue;
    const k = 0.8 + rand() * 0.6;
    m.makeScale(k, k, k).setPosition(x, 0, z);
    flowers.setMatrixAt(n, m);
    flowers.setColorAt(n, c.set(colors[Math.floor(rand() * colors.length)]));
    n++;
  }
  flowers.frustumCulled = false;
  return flowers;
}

/** Rice clumps in rows on a terrace. */
export function createRice(terraces) {
  const rand = rng(14);
  const blades = [];
  const geo = tuftGeometry(5);
  geo.scale(0.9, 1.1, 0.9);
  const col = geo.attributes.color;
  const c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i).lerp(new THREE.Color('#9fd05a'), 0.4);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  const total = terraces.reduce((s, t) => s + Math.floor((t.x1 - t.x0) / 0.7) * Math.floor((t.z1 - t.z0) / 0.7), 0);
  const inst = new THREE.InstancedMesh(geo, windMaterial(), total);
  const m = new THREE.Matrix4();
  let n = 0;
  for (const t of terraces) {
    for (let x = t.x0 + 0.5; x < t.x1 - 0.3; x += 0.7) {
      for (let z = t.z0 + 0.5; z < t.z1 - 0.3; z += 0.7) {
        const k = 0.8 + rand() * 0.3;
        m.makeRotationY(rand() * 6.28);
        m.scale(new THREE.Vector3(k, k, k));
        m.setPosition(x + (rand() - 0.5) * 0.12, t.y, z + (rand() - 0.5) * 0.12);
        inst.setMatrixAt(n++, m);
      }
    }
  }
  inst.count = n;
  inst.frustumCulled = false;
  blades.push(inst);
  return inst;
}
