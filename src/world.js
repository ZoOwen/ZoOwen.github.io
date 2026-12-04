import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, mesh, rng, C } from './toon.js';
import * as P from './props.js';
import { createGrass, createFlowers, createRice } from './grass.js';

// Village layout (metres). Road runs north (-Z) toward the volcano.
export const BOUNDS = { minX: -40, maxX: 42, minZ: -73, maxZ: 54 };
const ROAD = { halfW: 3, z0: -72, z1: 58 };
const ROAD_END = 340; // the road keeps going both ways past the invisible wall into the fog
const LANE = { x0: 3, x1: 18, z0: -24, z1: -20 };
const FIELD = { x0: 18, x1: 40, z0: -36, z1: -10 };
const SAWAH = { x0: -58, x1: -15.5, z0: -40, z1: -6 };

export function buildWorld(scene) {
  const rand = rng(2024);
  const staticRoot = new THREE.Group();
  const dynamic = new THREE.Group();
  scene.add(staticRoot, dynamic);

  const boxes = []; // AABB colliders {minX,maxX,minZ,maxZ}
  const circles = []; // {x,z,r}
  const cloths = [];
  const stations = {};
  const lamps = []; // PointLights switched on at night
  const addLamp = (x, y, z, dist = 16) => {
    const l = new THREE.PointLight('#ffc874', 0, dist, 1.6);
    l.position.set(x, y, z);
    dynamic.add(l);
    lamps.push(l);
  };

  const addSolids = (obj) => {
    obj.updateMatrixWorld(true);
    for (const s of obj.userData.solids ?? []) {
      const b = new THREE.Box3().setFromObject(s);
      boxes.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
    }
  };
  const place = (obj, x, z, rotY = 0, root = staticRoot) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    root.add(obj);
    addSolids(obj);
    return obj;
  };
  const blocked = (x, z, pad = 0) =>
    boxes.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) ||
    circles.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + pad) ** 2);
  const onRoad = (x, z, pad = 0) =>
    (Math.abs(x) < ROAD.halfW + pad && Math.abs(z) < ROAD_END) ||
    (x > LANE.x0 - pad && x < LANE.x1 + pad && z > LANE.z0 - pad && z < LANE.z1 + pad);
  const inField = (x, z, pad = 0) => x > FIELD.x0 - pad && x < FIELD.x1 + pad && z > FIELD.z0 - pad && z < FIELD.z1 + pad;
  const inSawah = (x, z, pad = 0) => x > SAWAH.x0 - pad && x < SAWAH.x1 + pad && z > SAWAH.z0 - pad && z < SAWAH.z1 + pad;

  // ---------- ground ----------
  const groundGeo = new THREE.PlaneGeometry(700, 700, 140, 140);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i);
    const z = gp.getZ(i);
    const dx = Math.max(0, x - BOUNDS.maxX - 6, BOUNDS.minX - 6 - x);
    const dz = Math.max(0, z - BOUNDS.maxZ - 6, BOUNDS.minZ - 6 - z);
    const d = Math.hypot(dx, dz);
    const hill = (Math.sin(x * 0.045) + Math.cos(z * 0.05) + Math.sin((x + z) * 0.02) * 1.5 + 1.5) * 2.2;
    // keep a flat valley along the road where it runs out of the village
    const valley = THREE.MathUtils.smoothstep(Math.abs(x), 30, 48);
    gp.setY(i, THREE.MathUtils.smoothstep(d, 0, 40) * hill * valley);
  }
  groundGeo.computeVertexNormals();
  const ground = mesh(groundGeo, toon(C.grass), { cast: false });
  scene.add(ground);

  const flat = (w, d, color, x, z, y = 0.02) => {
    const m = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), toon(color), { cast: false });
    m.position.set(x, y, z);
    staticRoot.add(m);
    return m;
  };
  // road + shoulders + patches
  // the road keeps going both ways past the invisible wall and fades into the fog
  const roadLen = ROAD.z1 - ROAD.z0;
  flat(ROAD.halfW * 2 + 1.6, ROAD_END * 2, C.dirt, 0, 0, 0.015);
  flat(ROAD.halfW * 2, ROAD_END * 2, C.asphalt, 0, 0, 0.03);
  const rp = rng(55); // own stream so the village layout below stays the same
  for (let i = 0; i < 14; i++) {
    flat(0.8 + rp() * 1.6, 0.6 + rp() * 1.8, C.asphaltPatch, (rp() - 0.5) * 4, ROAD.z1 + rp() * (ROAD_END - ROAD.z1), 0.035);
    flat(0.8 + rp() * 1.6, 0.6 + rp() * 1.8, C.asphaltPatch, (rp() - 0.5) * 4, ROAD.z0 - rp() * (ROAD_END + ROAD.z0), 0.035);
  }
  for (let i = 0; i < 18; i++) {
    flat(0.8 + rand() * 1.6, 0.6 + rand() * 1.8, C.asphaltPatch, (rand() - 0.5) * 4, ROAD.z0 + rand() * roadLen, 0.035);
  }
  flat(LANE.x1 - LANE.x0, LANE.z1 - LANE.z0, '#c7beae', (LANE.x0 + LANE.x1) / 2, (LANE.z0 + LANE.z1) / 2, 0.025);
  flat(FIELD.x1 - FIELD.x0, FIELD.z1 - FIELD.z0, C.field, (FIELD.x0 + FIELD.x1) / 2, (FIELD.z0 + FIELD.z1) / 2, 0.02);
  // field lines
  flat(0.12, FIELD.z1 - FIELD.z0 - 2, '#f3ecd9', (FIELD.x0 + FIELD.x1) / 2, (FIELD.z0 + FIELD.z1) / 2, 0.03);

  // ---------- gateway + welcome ----------
  place(P.candiBentar(), 0, 44);
  staticRoot.add(P.bunting(new THREE.Vector3(-3.2, 5.2, 44), new THREE.Vector3(3.2, 5.2, 44), 0.5));

  // ---------- houses ----------
  const walls = ['#f2d58f', '#bfe0c2', '#f4c7b8', '#bcd7ec', '#f6efe0', '#e7d1ef', '#cfe3a1'];
  const roofs = [C.roof, C.roofDark, '#b94a3a', '#cf6f47'];
  const houseSpots = [
    // [x, z, rotY]  east side faces -X, west side faces +X
    [12.5, 24, -Math.PI / 2],
    [12.5, 8, -Math.PI / 2],
    [12.5, -6, -Math.PI / 2],
    [12.5, -42, -Math.PI / 2],
    [12.5, -57, -Math.PI / 2],
    [-12.5, 31, Math.PI / 2],
    [-12.5, 16, Math.PI / 2],
    [-12.5, -48, Math.PI / 2],
    [-12.5, -62, Math.PI / 2],
    [-12.5, -76, Math.PI / 2],
  ];
  houseSpots.forEach(([x, z, r], i) => {
    const h = P.house({ wall: walls[i % walls.length], roof: roofs[i % roofs.length], w: 6 + rand() * 1.5, d: 6 + rand(), h: 2.8 + rand() * 0.5 });
    place(h, x, z, r);
    const f = P.flag(4.2);
    const fp = h.userData.flagAt.clone().applyEuler(new THREE.Euler(0, r, 0)).add(new THREE.Vector3(x, 0, z));
    f.group.position.copy(fp);
    f.group.rotation.y = rand() * Math.PI;
    dynamic.add(f.group);
    cloths.push(f.cloth);
    circles.push({ x: fp.x, z: fp.z, r: 0.15 });
  });

  // ---------- stations ----------
  place(P.posRonda(), 7.5, 35, -Math.PI / 2);
  stations.about = { at: new THREE.Vector3(4.6, 0, 35), marker: new THREE.Vector3(7.5, 4.6, 35) };
  const bigFlag = P.flag(6.5, 1.6, 1.05);
  bigFlag.group.position.set(9.5, 0, 38);
  dynamic.add(bigFlag.group);
  cloths.push(bigFlag.cloth);
  circles.push({ x: 9.5, z: 38, r: 0.15 });

  place(P.warung(), -7.8, 2, Math.PI / 2);
  addLamp(-5.4, 2.2, 2, 9);
  stations.projects = { at: new THREE.Vector3(-3.6, 0, 2), marker: new THREE.Vector3(-7.8, 4.8, 2) };

  place(P.blackboard(), 29, -12.5, Math.PI);
  stations.skills = { at: new THREE.Vector3(29, 0, -15.2), marker: new THREE.Vector3(29, 3.6, -12.5) };
  place(P.goal(), FIELD.x0 + 1.2, (FIELD.z0 + FIELD.z1) / 2);
  place(P.goal(), FIELD.x1 - 1.2, (FIELD.z0 + FIELD.z1) / 2, Math.PI);

  place(P.mailbox(), 4.4, -66, -Math.PI / 2);
  circles.push({ x: 4.4, z: -66, r: 0.45 });
  stations.contact = { at: new THREE.Vector3(3.0, 0, -66), marker: new THREE.Vector3(4.4, 3.2, -66) };
  place(P.beringin(rng(8)), 11, -69);
  circles.push({ x: 11, z: -69, r: 1.1 });

  // ---------- sawah (rice terraces climbing west) ----------
  const terraces = [];
  for (let i = 0; i < 4; i++) {
    const x1 = SAWAH.x1 - i * 10.6;
    const x0 = x1 - 10.6;
    const y = 0.12 + i * 0.7;
    const w = x1 - x0;
    const d = SAWAH.z1 - SAWAH.z0;
    const body = mesh(new THREE.BoxGeometry(w, y + 1, d), toon(C.mud));
    body.position.set((x0 + x1) / 2, (y - 1) / 2, (SAWAH.z0 + SAWAH.z1) / 2);
    staticRoot.add(body);
    const water = mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4).rotateX(-Math.PI / 2), toon(C.water), { cast: false });
    water.position.set((x0 + x1) / 2, y + 0.02, (SAWAH.z0 + SAWAH.z1) / 2);
    staticRoot.add(water);
    // bunds (pematang)
    const bund = (bw, bd, bx, bz) => {
      const m = mesh(new THREE.BoxGeometry(bw, 0.22, bd), toon(C.bund));
      m.position.set(bx, y + 0.1, bz);
      staticRoot.add(m);
    };
    bund(w, 0.35, (x0 + x1) / 2, SAWAH.z0 + 0.17);
    bund(w, 0.35, (x0 + x1) / 2, SAWAH.z1 - 0.17);
    bund(w, 0.3, (x0 + x1) / 2, (SAWAH.z0 + SAWAH.z1) / 2);
    bund(0.35, d, x1 - 0.17, (SAWAH.z0 + SAWAH.z1) / 2);
    terraces.push({ x0: x0 + 0.4, x1: x1 - 0.4, z0: SAWAH.z0 + 0.4, z1: (SAWAH.z0 + SAWAH.z1) / 2 - 0.2, y });
    terraces.push({ x0: x0 + 0.4, x1: x1 - 0.4, z0: (SAWAH.z0 + SAWAH.z1) / 2 + 0.2, z1: SAWAH.z1 - 0.4, y });
  }
  dynamic.add(createRice(terraces));
  const gb = P.gubuk();
  gb.position.set(-31, 0.82 + 0.7, -23);
  staticRoot.add(gb);
  const sc = P.scarecrow();
  sc.position.set(-21, 0.12, -15);
  sc.rotation.y = 0.6;
  staticRoot.add(sc);
  boxes.push({ minX: SAWAH.x0, maxX: SAWAH.x1, minZ: SAWAH.z0, maxZ: SAWAH.z1 });

  // ---------- utility poles + wires ----------
  let prevZ = null;
  const PX = 4.3;
  // poles past the village edge carry on along the road (bulbs glow, but no extra lights)
  for (let z = 48 + 15 * 12; z >= -72 - 15 * 12; z -= 15) {
    const pole = P.utilityPole();
    pole.position.set(PX, 0, z);
    staticRoot.add(pole);
    if (z <= 48 && z >= -72) addLamp(PX - 1.15, 5.6, z);
    circles.push({ x: PX, z, r: 0.25 });
    if (prevZ !== null) {
      [-0.8, 0, 0.8].forEach((off, k) => {
        staticRoot.add(P.wire(new THREE.Vector3(PX + off, 7.8, prevZ), new THREE.Vector3(PX + off, 7.8, z), 0.6 + k * 0.08));
      });
    }
    prevZ = z;
  }

  // ---------- 17-an decorations ----------
  const umbulColors = ['#d7372f', '#f2c230', '#2f7dd7', '#2fa35a', '#e0662c'];
  let ui = 0;
  for (let z = 40; z >= 12; z -= 7) {
    for (const s of [-1, 1]) {
      const u = P.umbul(umbulColors[ui++ % umbulColors.length]);
      u.group.position.set(s * 3.6, 0, z);
      u.group.rotation.y = s > 0 ? Math.PI : 0;
      dynamic.add(u.group);
      cloths.push(u.cloth);
      circles.push({ x: s * 3.6, z, r: 0.12 });
    }
  }
  for (const z of [23, 6, -14, -34, -50]) {
    staticRoot.add(P.bunting(new THREE.Vector3(-3.7, 5.4, z), new THREE.Vector3(3.7, 5.4, z), 0.7));
    for (const x of [-3.7, 3.7]) {
      const p = mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.6, 5), toon(C.bamboo));
      p.position.set(x, 2.8, z);
      staticRoot.add(p);
      circles.push({ x, z, r: 0.1 });
    }
  }

  // ---------- vegetation ----------
  const tryPlant = (fn, n, area, pad, colR, extraOk = () => true) => {
    let placed = 0;
    let t = 0;
    while (placed < n && t < n * 40) {
      t++;
      const x = area.minX + rand() * (area.maxX - area.minX);
      const z = area.minZ + rand() * (area.maxZ - area.minZ);
      if (onRoad(x, z, 1.2) || inField(x, z, 1) || inSawah(x, z, 1) || blocked(x, z, pad) || !extraOk(x, z)) continue;
      if (Math.hypot(x - 0, z - 47) < 5) continue; // keep the start clear
      const o = fn();
      o.position.set(x, 0, z);
      o.rotation.y = rand() * Math.PI * 2;
      staticRoot.add(o);
      if (colR) circles.push({ x, z, r: colR });
      placed++;
    }
  };
  const village = { minX: BOUNDS.minX, maxX: BOUNDS.maxX, minZ: BOUNDS.minZ, maxZ: BOUNDS.maxZ };
  tryPlant(() => P.palm(rand), 26, village, 1.4, 0.3);
  tryPlant(() => P.banana(rand), 22, village, 1.0, 0.25);
  tryPlant(() => P.tree(rand, 1 + rand() * 0.4), 20, { minX: -40, maxX: 42, minZ: -75, maxZ: 56 }, 3, 0.4, (x) => Math.abs(x) > 17);
  tryPlant(() => P.bush(rand, 1 + rand()), 40, village, 0.6, 0.5);
  // tree belt just outside the walkable area
  const belt = (x, z) => {
    const o = rand() < 0.35 ? P.palm(rand) : P.tree(rand, 1.3 + rand() * 0.6);
    o.position.set(x, 0, z);
    o.rotation.y = rand() * 6.28;
    staticRoot.add(o);
  };
  for (let z = BOUNDS.minZ - 6; z <= BOUNDS.maxZ + 6; z += 5) {
    belt(BOUNDS.maxX + 5 + rand() * 6, z);
    if (!inSawah(BOUNDS.minX - 5, z, 2)) belt(BOUNDS.minX - 5 - rand() * 6, z);
  }
  for (let x = BOUNDS.minX - 6; x <= BOUNDS.maxX + 6; x += 5) {
    if (Math.abs(x) > 6) belt(x, BOUNDS.maxZ + 6 + rand() * 6);
    if (Math.abs(x) > 8) { const bz = BOUNDS.minZ - 12 - rand() * 6; if (Math.abs(x) > 20) belt(x, bz); }
  }
  for (let z = SAWAH.z0 - 4; z <= SAWAH.z1 + 4; z += 6) belt(SAWAH.x0 - 4 - rand() * 4, z);

  // ---------- beyond the wall: the road keeps passing houses, trees and sawah ----------
  // Built for the south stretch; the north stretch is the same recipe with another seed, turned 180°.
  const outskirts = (seed, sRoot, dRoot) => {
    const r2 = rng(seed);
    const SOUTH = { z0: BOUNDS.maxZ + 12, z1: 260 };
    const outHouses = [
      [12.5, 78, -Math.PI / 2], [13, 104, -Math.PI / 2], [12.5, 150, -Math.PI / 2], [13.5, 196, -Math.PI / 2],
      [-12.5, 70, Math.PI / 2], [-13, 172, Math.PI / 2], [-12.5, 214, Math.PI / 2],
    ];
    outHouses.forEach(([x, z, r], i) => {
      const h = P.house({ wall: walls[(i + 3) % walls.length], roof: roofs[(i + 1) % roofs.length], w: 6 + r2() * 1.5, d: 6 + r2(), h: 2.8 + r2() * 0.5 });
      h.position.set(x, 0, z);
      h.rotation.y = r;
      sRoot.add(h);
    });

    // a paddy on the west side, split into plots by pematang
    const PAD = { x0: -30, x1: -7, z0: 86, z1: 156 };
    const plots = [];
    const padW = PAD.x1 - PAD.x0;
    const mud = mesh(new THREE.BoxGeometry(padW, 0.6, PAD.z1 - PAD.z0), toon(C.mud));
    mud.position.set((PAD.x0 + PAD.x1) / 2, -0.18, (PAD.z0 + PAD.z1) / 2);
    sRoot.add(mud);
    const pw = mesh(new THREE.PlaneGeometry(padW - 0.4, PAD.z1 - PAD.z0 - 0.4).rotateX(-Math.PI / 2), toon(C.water), { cast: false });
    pw.position.set((PAD.x0 + PAD.x1) / 2, 0.13, (PAD.z0 + PAD.z1) / 2);
    sRoot.add(pw);
    const pBund = (bw, bd, bx, bz) => {
      const m = mesh(new THREE.BoxGeometry(bw, 0.22, bd), toon(C.bund));
      m.position.set(bx, 0.2, bz);
      sRoot.add(m);
    };
    const midX = (PAD.x0 + PAD.x1) / 2;
    pBund(0.35, PAD.z1 - PAD.z0, PAD.x0 + 0.17, (PAD.z0 + PAD.z1) / 2);
    pBund(0.35, PAD.z1 - PAD.z0, PAD.x1 - 0.17, (PAD.z0 + PAD.z1) / 2);
    pBund(0.3, PAD.z1 - PAD.z0, midX, (PAD.z0 + PAD.z1) / 2);
    for (let z = PAD.z0; z < PAD.z1 - 1; z += 14) {
      pBund(padW, 0.3, midX, z + 0.15);
      for (const [a, b] of [[PAD.x0, midX], [midX, PAD.x1]]) plots.push({ x0: a + 0.4, x1: b - 0.4, z0: z + 0.5, z1: Math.min(z + 14, PAD.z1) - 0.4, y: 0.12 });
    }
    pBund(padW, 0.3, midX, PAD.z1 - 0.15);
    dRoot.add(createRice(plots));
    const gb2 = P.gubuk();
    gb2.position.set(-32.5, 0, 120);
    gb2.rotation.y = Math.PI / 2;
    sRoot.add(gb2);
    const sc2 = P.scarecrow();
    sc2.position.set(-18, 0.12, 132);
    sRoot.add(sc2);

    // trees and banana clumps along both verges
    const nearHouse = (x, z) => outHouses.some(([hx, hz]) => Math.abs(x - hx) < 6 && Math.abs(z - hz) < 6);
    const inPad = (x, z) => x > PAD.x0 - 2.5 && x < PAD.x1 + 1.5 && z > PAD.z0 - 2.5 && z < PAD.z1 + 2.5;
    let n = 0;
    for (let tries = 0; n < 70 && tries < 900; tries++) {
      const side = r2() < 0.5 ? -1 : 1;
      const x = side * (6.5 + r2() * 26);
      const z = SOUTH.z0 + r2() * (SOUTH.z1 - SOUTH.z0);
      if (nearHouse(x, z) || inPad(x, z) || (x > 3 && x < 6)) continue;
      const k = r2();
      const o = k < 0.35 ? P.palm(r2) : k < 0.6 ? P.banana(r2) : k < 0.85 ? P.tree(r2, 1.1 + r2() * 0.6) : P.bush(r2, 1 + r2());
      o.position.set(x, 0, z);
      o.rotation.y = r2() * 6.28;
      sRoot.add(o);
      n++;
    }
  };
  outskirts(77, staticRoot, dynamic);
  {
    const sNorth = new THREE.Group();
    const dNorth = new THREE.Group();
    outskirts(91, sNorth, dNorth);
    for (const g of [sNorth, dNorth]) {
      g.rotation.y = Math.PI;
      g.position.z = -12;
    }
    staticRoot.add(sNorth);
    dynamic.add(dNorth);
  }

  // ---------- grass ----------
  const grassOK = (x, z) => !onRoad(x, z, 0.4) && !inSawah(x, z, 0.3) && !blocked(x, z, 0.1) && !(inField(x, z, -1) && rand() < 0.85);
  const isTouch = matchMedia('(pointer: coarse)').matches;
  dynamic.add(
    createGrass({ count: isTouch ? 14000 : 32000, minX: BOUNDS.minX - 8, maxX: BOUNDS.maxX + 8, minZ: BOUNDS.minZ - 8, maxZ: BOUNDS.maxZ + 8, allowed: grassOK })
  );
  dynamic.add(createFlowers({ count: 1200, minX: BOUNDS.minX, maxX: BOUNDS.maxX, minZ: BOUNDS.minZ, maxZ: BOUNDS.maxZ, allowed: grassOK }));

  bakeStatic(staticRoot);

  return {
    lamps,
    boxes,
    circles,
    stations,
    update(t) {
      cloths.forEach((c, i) => P.waveCloth(c, t, i * 0.9));
    },
  };
}

/** Merge every plain static mesh by material to keep draw calls low. */
function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  const remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.material.map) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const key = o.material.uuid + (o.castShadow ? 'c' : 'n');
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, geos: [] });
    groups.get(key).geos.push(g);
    remove.push(o);
  });
  remove.forEach((o) => o.removeFromParent());
  for (const { mat, cast, geos } of groups.values()) {
    const merged = mergeGeometries(geos);
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    root.add(m);
  }
  // keep matrices of remaining (textured / instanced) children valid
  root.updateMatrixWorld(true);
}
