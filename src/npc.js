import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toon, mesh, rng, C } from './toon.js';
import { buildPerson, animatePerson } from './person.js';

const GREET = { pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };
const TALK_R = 4.2;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const turn = (cur, want, k) => {
  const d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
  return cur + d * k;
};

// Villagers. Positions match the layout in world.js.
const VILLAGERS = [
  {
    name: 'Bu Sri',
    look: { head: 'hijab', hat: '#c0487a', shirt: '#f3a6b8', longSleeve: true, bottom: { type: 'sarung', color: '#6b4a8a' }, scale: 1.22 },
    mode: 'stand',
    pos: v3(-7.3, 0.2, 2),
    heading: Math.PI / 2,
    lines: ['{g}, Mas! Mampir dulu, ada kopi sama gorengan.', 'Daftar proyek Mas Raif ada di warung ini lho.', 'Mau es teh? Dingin banget.'],
  },
  {
    name: 'Pak RT',
    look: { head: 'peci', shirt: '#4f7a5a', longSleeve: true, bottom: { type: 'sarung', color: '#3d4f7a' }, skin: '#b98058', scale: 1.28 },
    mode: 'sit',
    pos: v3(6.7, 0.725, 35.3),
    heading: -Math.PI / 2,
    lines: ['{g}, Mas. Ronda dulu, kampung aman!', 'Mau kenal Mas Raif? Baca di pos ronda ini.', 'Lulusan UNIKOM itu, anak Bandung.'],
  },
  {
    name: 'Bu Ani',
    look: { head: 'hijab', hat: '#3f8f8a', shirt: '#e8d27a', longSleeve: true, bottom: { type: 'sarung', color: '#8a5a3c' }, scale: 1.2 },
    mode: 'patrol',
    path: [v3(-1.5, 0, 30), v3(-1.5, 0, -48)],
    lines: ['{g}, Mas! Mau ke mana?', 'Hati-hati, banyak ayam lepas.', 'Lomba tujuh belasan nanti ikut ya!'],
  },
  {
    name: 'Pak Darto',
    look: { head: 'peci', shirt: '#f4f1e8', bottom: { type: 'sarung', color: '#5b3f74' }, skin: '#a8714b', scale: 1.3 },
    mode: 'patrol',
    path: [v3(1.5, 0, -62), v3(1.5, 0, -22), v3(10, 0, -22), v3(1.5, 0, -22), v3(1.5, 0, 22)],
    speed: 1.1,
    lines: ['{g}! Sudah lihat lapangan belum?', 'Mau kirim surat? Kotak posnya di ujung jalan, dekat beringin.', 'Wah, rajin jalan-jalan ya.'],
  },
  {
    name: 'Ujang',
    look: { head: 'hair', shirt: '#f08a24', bottom: { type: 'shorts', color: '#2f5fa8' }, shoes: '#d8d8d8', scale: 0.95 },
    mode: 'circle',
    center: v3(29, 0, -24),
    radius: 5.5,
    speed: 3.2,
    lines: ['Ayo main bola, Kak!', 'Keahlian Kak Raif ditulis di papan tulis tuh!', 'Kejar aku kalau bisa!'],
  },
  {
    name: 'Siti',
    look: { head: 'hair', hair: '#2a1d14', shirt: '#ffd84a', bottom: { type: 'shorts', color: '#d7372f' }, scale: 0.92 },
    mode: 'kite',
    pos: v3(35, 0, -31),
    heading: -2.4,
    lines: ['Lihat, layanganku tinggi!', 'Anginnya pas banget hari ini.', 'Jangan injak benangnya ya, Kak!'],
  },
  {
    name: 'Pak Tani',
    look: { head: 'caping', shirt: '#6f8fb0', longSleeve: true, bottom: { type: 'pants', color: '#4a4a4a' }, skin: '#9c6640', scale: 1.25 },
    mode: 'farm',
    pos: v3(-17.2, 0.12, -10),
    heading: Math.PI / 2,
    lines: ['{g}, Mas. Padinya sebentar lagi panen.', 'Sawahnya jangan diinjak ya, hehe.', 'Kalau capek, istirahat di gubuk sana.'],
  },
];

class Villager {
  constructor(scene, cfg, world, seed) {
    this.cfg = cfg;
    this.p = buildPerson(cfg.look);
    scene.add(this.p.root);
    this.anim = { seed };
    this.speed = 0;
    this.walkSpeed = cfg.speed ?? 1.3;
    this.pos = (cfg.pos ?? cfg.path?.[0] ?? cfg.center.clone().add(v3(cfg.radius, 0, 0))).clone();
    this.heading = cfg.heading ?? 0;
    this.target = 1;
    this.wait = 0;
    this.circleAng = 0;
    this.talking = false;
    this.lineIdx = Math.floor(seed * 10) % cfg.lines.length;
    this.waveT = 0;
    this.collider = { x: this.pos.x, z: this.pos.z, r: cfg.mode === 'sit' || cfg.mode === 'stand' ? 0 : 0.3 };
    if (this.collider.r) world.circles.push(this.collider);

    const el = document.createElement('div');
    el.className = 'npc-bubble';
    el.innerHTML = `<b>${cfg.name}</b><span></span>`;
    this.el = el;
    this.textEl = el.querySelector('span');
    this.bubble = new CSS2DObject(el);
    this.bubble.position.set(0, 2.05, 0);
    this.p.root.add(this.bubble);

    if (cfg.mode === 'kite') this.kite = makeKite(scene);
  }

  update(dt, t, player, timeName) {
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const near = d < TALK_R;
    if (near && !this.talking) {
      this.talking = true;
      this.waveT = 1.6;
      this.lineIdx = (this.lineIdx + 1) % this.cfg.lines.length;
      this.textEl.textContent = this.cfg.lines[this.lineIdx].replace('{g}', GREET[timeName] ?? 'Halo');
      this.el.classList.add('show');
    } else if (!near && d > TALK_R + 1 && this.talking) {
      this.talking = false;
      this.el.classList.remove('show');
    }

    let moving = false;
    const m = this.cfg.mode;
    if (!this.talking && (m === 'patrol' || m === 'circle')) {
      if (m === 'patrol') moving = this.patrol(dt);
      else moving = this.circle(dt, t);
    }
    if (this.talking && m !== 'sit' && m !== 'kite') {
      this.heading = turn(this.heading, angleTo(this.pos, player.pos), 1 - Math.exp(-6 * dt));
    }
    this.speed = THREE.MathUtils.lerp(this.speed, moving ? this.walkSpeed : 0, 1 - Math.exp(-8 * dt));

    animatePerson(this.p, dt, this.speed, this.anim);
    this.pose(dt, t);

    this.p.root.position.copy(this.pos);
    this.p.root.rotation.y = this.heading;
    this.collider.x = this.pos.x;
    this.collider.z = this.pos.z;
    if (this.kite) this.updateKite(t);
  }

  patrol(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      return false;
    }
    const path = this.cfg.path;
    const goal = path[this.target];
    const dx = goal.x - this.pos.x;
    const dz = goal.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.15) {
      this.target = (this.target + 1) % path.length;
      if (this.target === 0 || this.target === path.length - 1 || Math.random() < 0.3) this.wait = 1.5 + Math.random() * 2.5;
      return false;
    }
    this.heading = turn(this.heading, Math.atan2(dx, dz), 0.15);
    const step = Math.min(dist, this.speed * dt + 0.0001);
    this.pos.x += (dx / dist) * step;
    this.pos.z += (dz / dist) * step;
    return true;
  }

  circle(dt) {
    const { center, radius } = this.cfg;
    this.circleAng += (this.speed / radius) * dt;
    const r = radius + Math.sin(this.circleAng * 3) * 1.2;
    const nx = center.x + Math.cos(this.circleAng) * r;
    const nz = center.z + Math.sin(this.circleAng) * r;
    this.heading = turn(this.heading, Math.atan2(nx - this.pos.x, nz - this.pos.z), 0.3);
    this.pos.set(nx, 0, nz);
    return true;
  }

  pose(dt, t) {
    const { legs, arms, body } = this.p;
    const m = this.cfg.mode;
    if (m === 'sit') {
      const k = this.p.scale;
      legs[0].rotation.x = legs[1].rotation.x = -1.45;
      body.rotation.x = 0;
      body.position.y = 0;
      this.pos.y = this.cfg.pos.y - 0.55 * k;
      arms[0].rotation.x = arms[1].rotation.x = -0.5;
    }
    if (m === 'farm' && !this.talking) {
      const bend = 0.55 + Math.sin(t * 0.7) * 0.25;
      body.rotation.x = Math.max(0, bend);
      arms[0].rotation.x = arms[1].rotation.x = -0.9 - Math.sin(t * 2.2) * 0.25;
    }
    if (m === 'kite') {
      arms[0].rotation.x = -2.2 + Math.sin(t * 1.7) * 0.15;
      arms[0].rotation.z = -0.3;
    }
    if (this.waveT > 0) {
      this.waveT -= dt;
      arms[0].rotation.x = 0;
      arms[0].rotation.z = -2.6 + Math.sin(t * 12) * 0.3;
    }
  }

  updateKite(t) {
    const hand = new THREE.Vector3(-0.3, 1.9, 0.25).applyEuler(new THREE.Euler(0, this.heading, 0)).add(this.pos);
    const fwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const kp = this.pos.clone().addScaledVector(fwd, 13).add(v3(Math.sin(t * 0.6) * 1.8, 15 + Math.sin(t * 0.9) * 1.2, 0));
    this.kite.kite.position.copy(kp);
    this.kite.kite.lookAt(hand);
    this.kite.kite.rotateZ(Math.sin(t * 1.3) * 0.25);
    const pos = this.kite.line.geometry.attributes.position;
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const p = hand.clone().lerp(kp, s);
      p.y -= Math.sin(s * Math.PI) * 1.6;
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
  }
}

function makeKite(scene) {
  const kite = new THREE.Group();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0, -0.6, 0, 0, 0, -0.9, 0, 0.6, 0, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  const halfA = mesh(g, toon('#e8402f', { side: THREE.DoubleSide }), { cast: false });
  kite.add(halfA);
  const stripe = mesh(new THREE.PlaneGeometry(1.2, 0.18), toon('#ffd84a', { side: THREE.DoubleSide }), { cast: false });
  stripe.position.z = 0.01;
  kite.add(stripe);
  for (let i = 0; i < 4; i++) {
    const bow = mesh(new THREE.PlaneGeometry(0.22, 0.14), toon(i % 2 ? '#ffffff' : '#2f7dd7', { side: THREE.DoubleSide }), { cast: false });
    bow.position.set(0, -1.1 - i * 0.35, 0);
    kite.add(bow);
  }
  scene.add(kite);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(13 * 3), 3));
  const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#f7f2e6' }));
  line.frustumCulled = false;
  scene.add(line);
  return { kite, line };
}

// ---------- chickens ----------
function buildChicken(color) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const b = mesh(new THREE.SphereGeometry(0.16, 12, 10), toon(color));
  b.scale.set(0.85, 0.85, 1.15);
  b.position.y = 0.26;
  body.add(b);
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.2, 6), toon(color === '#f6f1e6' ? '#e9e1cf' : '#3c2a1e'));
  tail.position.set(0, 0.36, -0.17);
  tail.rotation.x = -0.6;
  body.add(tail);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.13);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), toon(color)));
  const comb = mesh(new THREE.BoxGeometry(0.025, 0.07, 0.09), toon('#d7372f'));
  comb.position.set(0, 0.08, 0);
  head.add(comb);
  const beak = mesh(new THREE.ConeGeometry(0.025, 0.07, 5), toon('#f0a030'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.01, 0.09);
  head.add(beak);
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), toon('#e7a23a'));
    leg.position.set(s * 0.05, 0.08, 0);
    g.add(leg);
  }
  return { root: g, body, head };
}

class Chicken {
  constructor(scene, home, color, rand) {
    this.c = buildChicken(color);
    scene.add(this.c.root);
    this.home = home;
    this.rand = rand;
    this.pos = home.clone();
    this.heading = rand() * 6.28;
    this.goal = null;
    this.timer = rand() * 2;
    this.speed = 0;
    this.hop = rand() * 10;
  }

  update(dt, t, player, bounds) {
    const dx = this.pos.x - player.pos.x;
    const dz = this.pos.z - player.pos.z;
    const pd = Math.hypot(dx, dz);
    let want = 0;
    if (pd < 2.4) {
      // flee
      this.heading = turn(this.heading, Math.atan2(dx, dz) + Math.sin(t * 5) * 0.4, 0.25);
      want = 3.6;
      this.goal = null;
    } else if (this.goal) {
      const gx = this.goal.x - this.pos.x;
      const gz = this.goal.z - this.pos.z;
      if (Math.hypot(gx, gz) < 0.2) {
        this.goal = null;
        this.timer = 1 + this.rand() * 3;
      } else {
        this.heading = turn(this.heading, Math.atan2(gx, gz), 0.2);
        want = 1.0;
      }
    } else {
      this.timer -= dt;
      if (this.timer <= 0) {
        const a = this.rand() * 6.28;
        const r = 1 + this.rand() * 4;
        this.goal = this.home.clone().add(v3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
    }
    this.speed = THREE.MathUtils.lerp(this.speed, want, 1 - Math.exp(-10 * dt));
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, bounds.minX, bounds.maxX);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, bounds.minZ, bounds.maxZ);

    const { root, body, head } = this.c;
    this.hop += dt * (6 + this.speed * 5);
    body.position.y = this.speed > 0.2 ? Math.abs(Math.sin(this.hop)) * 0.06 : 0;
    // peck while idle
    const peck = this.speed < 0.2 ? Math.max(0, Math.sin(t * 3 + this.home.x)) : 0;
    head.position.set(0, 0.42 - peck * 0.2, 0.13 + peck * 0.1);
    body.rotation.x = peck * 0.5;
    root.position.copy(this.pos);
    root.rotation.y = this.heading;
  }
}

export function createVillagers(scene, world, bounds) {
  const rand = rng(31);
  const villagers = VILLAGERS.map((cfg, i) => new Villager(scene, cfg, world, rand() + i));
  const chickenHomes = [v3(12, 0, 16), v3(12, 0, 0.5), v3(-12, 0, 23.5), v3(-10, 0, 9), v3(21, 0, -6), v3(-8, 0, -55), v3(9, 0, -49)];
  const colors = ['#f6f1e6', '#b5652f', '#f6f1e6', '#8a4a24', '#e8c48a', '#f6f1e6', '#b5652f'];
  const chickens = chickenHomes.map((h, i) => new Chicken(scene, h, colors[i], rand));
  return {
    update(dt, t, player, timeName) {
      villagers.forEach((v) => v.update(dt, t, player, timeName));
      chickens.forEach((c) => c.update(dt, t, player, bounds));
    },
  };
}
