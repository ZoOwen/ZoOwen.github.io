import * as THREE from 'three';
import { toon, mesh, textTexture, C, LAMP } from './toon.js';

const DS = THREE.DoubleSide;

// ---------- small geometry helpers ----------
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 8) {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), toon(color));
  m.position.set(x, y, z);
  return m;
}

/** Gable roof of two slabs: ridge along X, slopes toward ±Z. */
function gableRoof(w, d, h, color) {
  const g = new THREE.Group();
  const L = Math.hypot(d / 2, h) + 0.1;
  const a = Math.atan2(h, d / 2);
  for (const s of [-1, 1]) {
    const slab = box(w, 0.14, L, color, 0, h / 2, (s * d) / 4);
    slab.rotation.x = s * a;
    g.add(slab);
  }
  g.add(box(w + 0.05, 0.16, 0.22, color, 0, h + 0.02, 0)); // ridge cap
  return g;
}

/** Blobby canopy made of jittered spheres. */
function blob(r, color, rand) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (rand() - 0.5) * 0.12;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.9, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return mesh(g, toon(color));
}

/** Curved ribbon leaf along +X. */
function ribbon(length, width, droop, lift, color, segs = 8) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const y = Math.sin(t * Math.PI * 0.7) * lift - t * t * droop;
    const hw = width * Math.sin(Math.min(1, t * 1.15) * Math.PI) * (1 - 0.25 * t) + 0.01;
    pos.push(x, y, -hw, x, y + hw * 0.18, 0, x, y, hw);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = a + 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g, toon(color, { side: DS }));
}

// ---------- vegetation ----------
export function palm(rand) {
  const g = new THREE.Group();
  const h = 5 + rand() * 3;
  const lean = new THREE.Vector3((rand() - 0.5) * 1.6, 0, (rand() - 0.5) * 1.6);
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(new THREE.Vector3(lean.x * t * t, t * h, lean.z * t * t));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(mesh(new THREE.TubeGeometry(curve, 10, 0.15, 6), toon(C.palmTrunk)));
  const top = pts[6];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const f = ribbon(2.4 + rand() * 0.6, 0.38, 1.4, 0.5, i % 2 ? C.palm : C.leaf, 8);
    f.position.copy(top);
    f.rotation.y = (i / n) * Math.PI * 2 + rand() * 0.3;
    f.rotation.z = 0.15 + rand() * 0.2;
    g.add(f);
  }
  for (let i = 0; i < 3; i++) {
    const c = mesh(new THREE.IcosahedronGeometry(0.15, 1), toon('#6b7a2e'));
    c.position.set(top.x + Math.cos(i * 2.1) * 0.2, top.y - 0.2, top.z + Math.sin(i * 2.1) * 0.2);
    g.add(c);
  }
  return g;
}

export function banana(rand) {
  const g = new THREE.Group();
  const h = 1.4 + rand() * 0.6;
  g.add(cyl(0.12, 0.16, h, '#8f9a55', 0, h / 2, 0, 7));
  const n = 6;
  for (let i = 0; i < n; i++) {
    const f = ribbon(1.7 + rand() * 0.4, 0.42, 0.9, 0.7, i % 2 ? C.banana : C.leafLight, 7);
    f.position.set(0, h - 0.1, 0);
    f.rotation.y = (i / n) * Math.PI * 2 + rand();
    f.rotation.z = 0.5 + rand() * 0.3;
    g.add(f);
  }
  return g;
}

export function tree(rand, scale = 1) {
  const g = new THREE.Group();
  const h = (2.2 + rand()) * scale;
  g.add(cyl(0.16 * scale, 0.24 * scale, h, C.trunk, 0, h / 2, 0, 7));
  const n = 4 + Math.floor(rand() * 3);
  const cols = [C.leaf, C.leafDark, C.leafLight];
  for (let i = 0; i < n; i++) {
    const r = (1.1 + rand() * 0.7) * scale;
    const b = blob(r, cols[Math.floor(rand() * 3)], rand);
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : (0.8 + rand() * 0.6) * scale;
    b.position.set(Math.cos(a) * d, h + 0.6 * scale + rand() * 1.0 * scale, Math.sin(a) * d);
    g.add(b);
  }
  return g;
}

export function bush(rand, scale = 1) {
  const g = new THREE.Group();
  const n = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const r = (0.5 + rand() * 0.35) * scale;
    const b = blob(r, rand() < 0.5 ? C.leaf : C.leafDark, rand);
    b.position.set((rand() - 0.5) * scale, r * 0.7, (rand() - 0.5) * scale);
    g.add(b);
  }
  return g;
}

export function beringin(rand) {
  const g = new THREE.Group();
  g.add(cyl(0.55, 0.9, 4.5, '#7d6a55', 0, 2.25, 0, 10));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const root = cyl(0.12, 0.25, 1.4, '#7d6a55', Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8, 6);
    root.rotation.z = Math.cos(a) * 0.5;
    root.rotation.x = -Math.sin(a) * 0.5;
    g.add(root);
  }
  for (let i = 0; i < 11; i++) {
    const r = 2 + rand() * 1.2;
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : 1.5 + rand() * 2.6;
    const b = blob(r, i % 3 === 0 ? C.leafDark : C.leaf, rand);
    b.position.set(Math.cos(a) * d, 5.6 + rand() * 1.6, Math.sin(a) * d);
    b.scale.y = 0.8;
    g.add(b);
  }
  // hanging aerial roots
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const d = 1.2 + rand() * 3.4;
    const len = 1.5 + rand() * 2.5;
    g.add(cyl(0.025, 0.025, len, '#6f5e49', Math.cos(a) * d, 5 - len / 2, Math.sin(a) * d, 4));
  }
  return g;
}

// ---------- buildings ----------
/** House facing +Z. Returns group with userData.solids (for colliders) and userData.flagAt. */
export function house({ w = 6.5, d = 6.5, h = 3, wall = '#f0d58c', roof = C.roof, trim = C.trim, door = C.woodDark, fence = '#f3f0e8' } = {}) {
  const g = new THREE.Group();
  const solid = new THREE.Group();
  g.add(solid);
  const base = 0.35;
  solid.add(box(w + 0.3, base, d + 0.3, C.plinth, 0, base / 2, 0));
  solid.add(box(w, h, d, wall, 0, base + h / 2, 0));
  // trim band
  g.add(box(w + 0.06, 0.18, d + 0.06, trim, 0, base + h - 0.09, 0));
  const r = gableRoof(w + 0.9, d + 1.2, 1.7, roof);
  r.position.y = base + h;
  g.add(r);
  // gable wall triangles
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0);
  tri.lineTo(d / 2, 0);
  tri.lineTo(0, 1.55);
  tri.closePath();
  for (const s of [-1, 1]) {
    const tm = mesh(new THREE.ShapeGeometry(tri), toon(wall, { side: DS }));
    tm.rotation.y = Math.PI / 2;
    tm.position.set((s * w) / 2, base + h, 0);
    g.add(tm);
  }
  // terrace
  const td = 2.2;
  solid.add(box(w, 0.25, td, C.plinth, 0, 0.125, d / 2 + td / 2));
  g.add(box(w + 0.4, 0.12, td + 0.4, roof, 0, base + h - 0.15, d / 2 + td / 2));
  for (const sx of [-1, 1]) g.add(box(0.18, h - 0.1, 0.18, trim, sx * (w / 2 - 0.2), base + (h - 0.1) / 2 - 0.1, d / 2 + td - 0.2));
  // door + windows
  g.add(box(1.0, 2.1, 0.08, door, -w / 4, base + 1.05, d / 2 + 0.04));
  g.add(box(1.2, 2.25, 0.05, trim, -w / 4, base + 1.1, d / 2 + 0.02));
  for (const wx of [w / 4 - 0.2, w / 4 + 0.95]) {
    g.add(box(0.85, 1.15, 0.06, C.window, wx - 0.4, base + 1.55, d / 2 + 0.04));
    g.add(box(1.0, 1.3, 0.04, trim, wx - 0.4, base + 1.55, d / 2 + 0.02));
  }
  for (const s of [-1, 1]) {
    for (const wz of [-d / 4, d / 4]) {
      const wnd = box(0.06, 1.1, 0.9, C.window, (s * (w + 0.06)) / 2, base + 1.6, wz);
      g.add(wnd);
    }
  }
  // fence with gate gap
  const fz = d / 2 + td + 2.4;
  const fenceL = new THREE.Group();
  const fenceR = new THREE.Group();
  const half = (w + 2) / 2;
  const addFence = (grp, x0, x1) => {
    for (let x = x0; x <= x1 + 0.01; x += 0.6) grp.add(box(0.1, 0.9, 0.1, fence, x, 0.45, fz));
    grp.add(box(x1 - x0 + 0.1, 0.08, 0.06, fence, (x0 + x1) / 2, 0.7, fz));
    grp.add(box(x1 - x0 + 0.1, 0.08, 0.06, fence, (x0 + x1) / 2, 0.3, fz));
  };
  addFence(fenceL, -half, -w / 4 - 0.9);
  addFence(fenceR, -w / 4 + 0.9, half);
  g.add(fenceL, fenceR);
  g.userData.solids = [solid, fenceL, fenceR];
  g.userData.flagAt = new THREE.Vector3(half - 0.6, 0, fz - 0.8);
  return g;
}

export function warung() {
  const g = new THREE.Group();
  const solid = new THREE.Group();
  g.add(solid);
  const w = 4.2;
  const d = 3;
  const h = 2.6;
  solid.add(box(w, 0.2, d, C.plinth, 0, 0.1, 0));
  solid.add(box(w, h, 0.15, '#7cc3c9', 0, h / 2, -d / 2)); // back wall
  solid.add(box(0.15, h, d, '#7cc3c9', -w / 2, h / 2, 0));
  solid.add(box(0.15, h, d, '#7cc3c9', w / 2, h / 2, 0));
  solid.add(box(w, 1.0, 0.5, C.wood, 0, 0.6, d / 2 - 0.25)); // counter
  g.add(box(w + 0.1, 0.08, 0.7, '#e3d2b0', 0, 1.14, d / 2 - 0.25));
  // shelves with goods
  const goods = ['#e94f37', '#f6c445', '#3c91e6', '#57a773', '#ffffff', '#f08a4b'];
  for (let s = 0; s < 3; s++) {
    g.add(box(w - 0.4, 0.06, 0.45, C.woodDark, 0, 1.0 + s * 0.5, -d / 2 + 0.35));
    for (let i = 0; i < 9; i++) {
      g.add(box(0.25, 0.3, 0.25, goods[(i + s) % goods.length], -w / 2 + 0.5 + i * 0.4, 1.18 + s * 0.5, -d / 2 + 0.35));
    }
  }
  // hanging sachet strips (renceng)
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 4; k++) {
      g.add(box(0.2, 0.22, 0.02, goods[(i + k) % goods.length], -w / 2 + 0.5 + i * 0.52, 2.35 - k * 0.24, d / 2 + 0.05));
    }
  }
  // slanted zinc roof
  const roof = box(w + 1.2, 0.08, d + 1.8, C.zinc, 0, h + 0.25, 0.3);
  roof.rotation.x = 0.16;
  g.add(roof);
  for (const sx of [-1, 1]) g.add(box(0.12, h - 0.1, 0.12, C.woodDark, sx * (w / 2 + 0.3), (h - 0.1) / 2, d / 2 + 0.9));
  // hanging bulb
  g.add(cyl(0.01, 0.01, 0.4, '#333', 0, h - 0.05, d / 2 + 0.5, 4));
  const wb = mesh(new THREE.SphereGeometry(0.1, 10, 8), toon(...LAMP), { cast: false });
  wb.position.set(0, h - 0.3, d / 2 + 0.5);
  g.add(wb);
  // sign
  const sign = mesh(new THREE.PlaneGeometry(3.6, 0.7), toon('#ffffff', { map: textTexture('WARUNG BU SRI', { bg: '#f6c445', fg: '#7a2e12', border: '#7a2e12' }) }));
  sign.position.set(0, h + 0.75, d / 2 + 1.05);
  sign.rotation.x = -0.12;
  g.add(sign);
  // bench
  solid.add(box(3, 0.1, 0.45, C.wood, 0, 0.45, d / 2 + 1.4));
  for (const sx of [-1.3, 1.3]) g.add(box(0.1, 0.45, 0.4, C.woodDark, sx, 0.22, d / 2 + 1.4));
  g.userData.solids = [solid];
  return g;
}

export function posRonda() {
  const g = new THREE.Group();
  const solid = new THREE.Group();
  g.add(solid);
  const s = 2.6;
  solid.add(box(s, 0.15, s, C.bamboo, 0, 0.65, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) solid.add(cyl(0.07, 0.07, 2.9, C.bamboo, (x * s) / 2.2, 1.45, (z * s) / 2.2, 6));
  const r = gableRoof(s + 0.8, s + 0.9, 1.2, C.thatch);
  r.position.y = 2.9;
  g.add(r);
  // kentongan
  const k = cyl(0.12, 0.12, 0.7, C.bamboo, s / 2.2, 2.2, s / 2.2 + 0.12, 8);
  g.add(k);
  g.add(box(0.12, 0.05, 0.05, C.woodDark, s / 2.2, 2.62, s / 2.2 + 0.12));
  const sign = mesh(new THREE.PlaneGeometry(1.8, 0.45), toon('#ffffff', { map: textTexture('POS RONDA', { bg: '#f7f4ee', fg: '#a32020', border: '#a32020' }) }));
  sign.position.set(0, 2.55, s / 2 + 0.25);
  g.add(sign);
  g.userData.solids = [solid];
  return g;
}

/** Split gateway (candi bentar), opening along X. */
export function candiBentar() {
  const g = new THREE.Group();
  const solids = [];
  for (const s of [-1, 1]) {
    const t = new THREE.Group();
    const tiers = [
      [2.2, 1.0, 2.2],
      [1.9, 1.6, 1.9],
      [1.6, 1.0, 1.6],
      [1.3, 0.9, 1.3],
      [1.0, 0.8, 1.0],
      [0.7, 0.7, 0.7],
      [0.4, 0.6, 0.4],
    ];
    let y = 0;
    tiers.forEach(([w, h, d], i) => {
      t.add(box(w, h, d, i % 2 ? C.brick : '#a9553a', 0, y + h / 2, 0));
      t.add(box(w + 0.12, 0.12, d + 0.12, C.stone, 0, y + h, 0));
      y += h;
    });
    // inner face is cut straight (the "split")
    t.position.x = s * 3.9;
    g.add(t);
    solids.push(t);
  }
  g.userData.solids = solids;
  return g;
}

export function utilityPole() {
  const g = new THREE.Group();
  g.add(cyl(0.11, 0.16, 8, C.pole, 0, 4, 0, 8));
  g.add(box(1.8, 0.12, 0.12, '#8d8a84', 0, 7.6, 0));
  for (const x of [-0.8, 0, 0.8]) g.add(cyl(0.05, 0.05, 0.18, '#ececec', x, 7.75, 0, 6));
  g.add(cyl(0.3, 0.3, 0.7, '#9aa0a6', 0.25, 6.7, 0, 10)); // transformer can
  // street lamp arm over the road (-X)
  g.add(box(1.15, 0.07, 0.07, '#6f6f6f', -0.58, 6.05, 0));
  g.add(box(0.5, 0.12, 0.24, '#5d6166', -1.15, 6.0, 0));
  const bulb = mesh(new THREE.SphereGeometry(0.11, 10, 8), toon(...LAMP), { cast: false });
  bulb.position.set(-1.15, 5.9, 0);
  g.add(bulb);
  return g;
}

/** Sagging wire between two points as a thin tube. */
export function wire(a, b, sag = 0.7, color = C.wire) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.022, 4), toon(color), { cast: false });
}

export function mailbox() {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.06, 1.1, '#5b5b5b', 0, 0.55, 0, 6));
  g.add(box(0.6, 0.75, 0.45, C.orange, 0, 1.45, 0));
  const top = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 12, 1, false, 0, Math.PI), toon(C.orange));
  top.rotation.z = Math.PI / 2;
  top.rotation.y = Math.PI / 2;
  top.position.set(0, 1.82, 0);
  g.add(top);
  g.add(box(0.36, 0.05, 0.02, '#3b2a1a', 0, 1.65, 0.23));
  return g;
}

export function goal() {
  const g = new THREE.Group();
  for (const z of [-1.8, 1.8]) g.add(cyl(0.07, 0.07, 2, C.bamboo, 0, 1, z, 6));
  const bar = cyl(0.07, 0.07, 3.7, C.bamboo, 0, 2, 0, 6);
  bar.rotation.x = Math.PI / 2;
  g.add(bar);
  return g;
}

export function blackboard(title = 'KEAHLIAN') {
  const g = new THREE.Group();
  const solid = new THREE.Group();
  g.add(solid);
  for (const x of [-1.1, 1.1]) solid.add(box(0.1, 2.2, 0.1, C.woodDark, x, 1.1, 0));
  g.add(box(2.4, 1.4, 0.08, C.woodDark, 0, 1.55, 0));
  const face = mesh(
    new THREE.PlaneGeometry(2.2, 1.2),
    toon('#ffffff', { map: textTexture([title, 'BACKEND · FRONTEND · DATA'], { w: 512, h: 280, bg: '#2f4a3a', fg: '#f4f1e6', font: 'bold 40px "Comic Sans MS", system-ui' }) })
  );
  face.position.set(0, 1.55, 0.05);
  g.add(face);
  g.userData.solids = [solid];
  return g;
}

export function gubuk() {
  const g = new THREE.Group();
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(0.07, 0.07, 2.6, C.bamboo, x, 1.3, z, 6));
  g.add(box(2.3, 0.12, 2.3, C.bamboo, 0, 0.8, 0));
  const r = gableRoof(2.9, 3.0, 1.3, C.thatch);
  r.position.y = 2.6;
  g.add(r);
  return g;
}

export function scarecrow() {
  const g = new THREE.Group();
  g.add(cyl(0.05, 0.05, 2, C.bamboo, 0, 1, 0, 5));
  const arms = cyl(0.04, 0.04, 1.6, C.bamboo, 0, 1.5, 0, 5);
  arms.rotation.z = Math.PI / 2;
  g.add(arms);
  g.add(box(0.7, 0.8, 0.3, '#3c6fb4', 0, 1.35, 0));
  g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), toon('#e8d9b5')).translateY(1.95));
  const caping = mesh(new THREE.ConeGeometry(0.55, 0.3, 14), toon(C.thatch));
  caping.position.y = 2.2;
  g.add(caping);
  return g;
}

// ---------- animated cloth (flags & banners) ----------
function stripeTexture(colors) {
  const data = new Uint8Array(colors.length * 4);
  colors.forEach((c, i) => {
    const col = new THREE.Color(c);
    data.set([col.r * 255, col.g * 255, col.b * 255, 255], i * 4);
  });
  const t = new THREE.DataTexture(data, 1, colors.length);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
const merahPutih = stripeTexture([C.white, C.red]); // row 0 = bottom

/** Flag on a pole. Returns {group, cloth} — animate cloth via waveCloth. */
export function flag(poleH = 4, w = 1.2, h = 0.8) {
  const g = new THREE.Group();
  g.add(cyl(0.035, 0.045, poleH, C.white, 0, poleH / 2, 0, 6));
  const geo = new THREE.PlaneGeometry(w, h, 10, 4);
  geo.translate(w / 2, 0, 0);
  const cloth = mesh(geo, toon('#ffffff', { map: merahPutih, side: DS }), { cast: false });
  cloth.position.set(0.04, poleH - h / 2 - 0.05, 0);
  cloth.userData.base = Float32Array.from(geo.attributes.position.array);
  cloth.userData.len = w;
  cloth.userData.axis = 'x';
  g.add(cloth);
  return { group: g, cloth };
}

/** Umbul-umbul: tall bamboo with a long vertical banner. */
export function umbul(color, h = 7) {
  const g = new THREE.Group();
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.7, 0), new THREE.Vector3(0.25, h * 0.95, 0), new THREE.Vector3(0.8, h, 0)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.05, 5), toon(C.bamboo)));
  const len = 3.6;
  const geo = new THREE.PlaneGeometry(0.45, len, 3, 14);
  geo.translate(0.225, -len / 2, 0);
  const tex = stripeTexture([color, C.white, color, color, color, C.white, color]);
  const cloth = mesh(geo, toon('#ffffff', { map: tex, side: DS }), { cast: false });
  cloth.position.set(0.06, h * 0.93, 0);
  cloth.userData.base = Float32Array.from(geo.attributes.position.array);
  cloth.userData.len = 0.45;
  cloth.userData.axis = 'y';
  g.add(cloth);
  return { group: g, cloth };
}

export function waveCloth(cloth, t, phase = 0) {
  const pos = cloth.geometry.attributes.position;
  const b = cloth.userData.base;
  const L = cloth.userData.len;
  for (let i = 0; i < pos.count; i++) {
    const x = b[i * 3];
    const y = b[i * 3 + 1];
    if (cloth.userData.axis === 'x') {
      const k = x / L;
      pos.setZ(i, Math.sin(x * 4 - t * 5 + phase) * 0.12 * k + Math.sin(y * 3 + t * 2) * 0.03 * k);
    } else {
      const k = x / L;
      pos.setZ(i, Math.sin(y * 1.6 + t * 3 + phase) * 0.12 * (0.3 + k) - y * 0.03);
    }
  }
  pos.needsUpdate = true;
  cloth.geometry.computeVertexNormals();
}

/** Triangle bunting along a sagging line between a and b (two InstancedMeshes). */
export function bunting(a, b, sag = 0.6) {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0, 0, 0.16, 0, 0, 0, -0.34, 0], 3));
  tri.computeVertexNormals();
  const n = Math.floor(a.distanceTo(b) / 0.45);
  const red = new THREE.InstancedMesh(tri, toon(C.red, { side: DS }), Math.ceil(n / 2));
  const white = new THREE.InstancedMesh(tri, toon(C.white, { side: DS }), Math.ceil(n / 2));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const dir = b.clone().sub(a).setY(0).normalize();
  q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  let ri = 0;
  let wi = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    if (i % 2) white.setMatrixAt(wi++, m);
    else red.setMatrixAt(ri++, m);
  }
  red.count = ri;
  white.count = wi;
  const g = new THREE.Group();
  g.add(red, white, wire(a, b, sag, '#555'));
  return g;
}
