import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toon, mesh, rng } from './toon.js';
import { buildPerson, animatePerson } from './person.js';

const GREET = { pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };
const TALK_R = 4.2;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const turn = (cur, want, k) => {
  const d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
  return cur + d * k;
};

// ---------- places (match the layout in world.js) ----------
/** House door + gate. East houses face -X, west houses face +X; the gate gap sits ~1.6 m from the house centre line. */
const eastHome = (z) => ({ door: v3(9.2, 0, z - 1.6), gate: v3(5.4, 0, z - 1.6) });
const westHome = (z) => ({ door: v3(-9.2, 0, z + 1.6), gate: v3(-5.4, 0, z + 1.6) });

const SEAT = {
  rondaA: { pos: v3(6.7, 0.725, 35.6), heading: -Math.PI / 2, access: [v3(5.2, 0, 36.6)] },
  rondaB: { pos: v3(6.7, 0.725, 34.4), heading: -Math.PI / 2, access: [v3(5.2, 0, 33.6)] },
  benchA: { pos: v3(-4.75, 0.5, 2.8), heading: Math.PI / 2, access: [v3(-3.6, 0, 2.8)] },
  benchB: { pos: v3(-4.75, 0.5, 1.2), heading: Math.PI / 2, access: [v3(-3.6, 0, 1.2)] },
};
const FIELD_ACCESS = [v3(12, 0, -22), v3(1.5, 0, -22)];
const SAWAH_ACCESS = [v3(-14.6, 0, -10), v3(-1.5, 0, -10)];

const sit = (seat, lines) => ({ mode: 'sit', ...seat, lines });
const ROAD_WEST = [v3(-1.5, 0, 30), v3(-1.5, 0, -48)];
const ROAD_EAST = [v3(1.5, 0, -62), v3(1.5, 0, -22), v3(10, 0, -22), v3(1.5, 0, -22), v3(1.5, 0, 22)];

/**
 * Villagers with a daily schedule. plans[time] = what they do then, or null = at home.
 * When the time changes they walk home (or out of the house) to the new spot.
 */
const VILLAGERS = [
  {
    name: 'Bu Sri',
    look: { head: 'hijab', hat: '#c0487a', shirt: '#f3a6b8', longSleeve: true, bottom: { type: 'sarung', color: '#6b4a8a' }, scale: 1.22 },
    home: null, // the warung never really closes
    plans: {
      pagi: { mode: 'stand', pos: v3(-7.3, 0.2, 2), heading: Math.PI / 2, lines: ['{g}, Mas! Nasi uduk masih anget nih.', 'Daftar proyek Mas Raif ada di warung ini lho.', 'Gorengan baru mateng, mau?'] },
      siang: { mode: 'stand', pos: v3(-7.3, 0.2, 2), heading: Math.PI / 2, lines: ['{g}, Mas! Panas ya, es teh dulu?', 'Daftar proyek Mas Raif ada di warung ini lho.', 'Mau es teh? Dingin banget.'] },
      sore: { mode: 'stand', pos: v3(-7.3, 0.2, 2), heading: Math.PI / 2, lines: ['{g}, Mas! Mampir dulu, ada kopi sama gorengan.', 'Daftar proyek Mas Raif ada di warung ini lho.', 'Bakwannya tinggal sedikit, Mas.'] },
      malam: { mode: 'stand', pos: v3(-7.3, 0.2, 2), heading: Math.PI / 2, lines: ['{g}, Mas. Kopi buat begadang?', 'Mi rebus pakai telur? Enak buat malam-malam.', 'Proyek Mas Raif ada di sini, lihat aja.'] },
    },
  },
  {
    name: 'Pak RT',
    look: { head: 'peci', shirt: '#4f7a5a', longSleeve: true, bottom: { type: 'sarung', color: '#3d4f7a' }, skin: '#b98058', scale: 1.28 },
    home: eastHome(24),
    plans: {
      pagi: { mode: 'patrol', path: ROAD_WEST, lines: ['{g}, Mas! Jalan pagi biar sehat.', 'Mau kenal Mas Raif? Mampir ke pos ronda.', 'Udaranya seger ya pagi-pagi.'] },
      siang: sit(SEAT.benchA, ['{g}, Mas. Ngopi dulu di warung.', 'Mas Raif itu lulusan UNIKOM, anak Bandung.', 'Panas-panas begini enaknya ngaso.']),
      sore: { mode: 'patrol', path: ROAD_WEST, lines: ['{g}, Mas! Nanti malam saya ronda.', 'Mau kenal Mas Raif? Baca di pos ronda.', 'Sore-sore enak jalan santai.'] },
      malam: sit(SEAT.rondaA, ['{g}, Mas. Ronda dulu, kampung aman!', 'Mau kenal Mas Raif? Baca di pos ronda ini.', 'Kalau ada apa-apa, pukul kentongan ya.']),
    },
  },
  {
    name: 'Bu Ani',
    look: { head: 'hijab', hat: '#3f8f8a', shirt: '#e8d27a', longSleeve: true, bottom: { type: 'sarung', color: '#8a5a3c' }, scale: 1.2 },
    home: westHome(16),
    plans: {
      pagi: { mode: 'patrol', path: ROAD_WEST, lines: ['{g}, Mas! Mau ke pasar dulu.', 'Hati-hati, banyak ayam lepas.', 'Sayurnya lagi murah, lho.'] },
      siang: null,
      sore: { mode: 'patrol', path: ROAD_WEST, lines: ['{g}, Mas! Mau ke mana?', 'Hati-hati, banyak ayam lepas.', 'Lomba tujuh belasan nanti ikut ya!'] },
      malam: null,
    },
  },
  {
    name: 'Pak Darto',
    look: { head: 'peci', shirt: '#f4f1e8', bottom: { type: 'sarung', color: '#5b3f74' }, skin: '#a8714b', scale: 1.3 },
    home: eastHome(-42),
    speed: 1.1,
    plans: {
      pagi: { mode: 'patrol', path: ROAD_EAST, lines: ['{g}! Mau kirim surat? Kotak posnya dekat beringin.', 'Wah, pagi-pagi sudah jalan-jalan.', 'Sudah sarapan belum, Mas?'] },
      siang: null,
      sore: { mode: 'patrol', path: ROAD_EAST, lines: ['{g}! Sudah lihat lapangan belum?', 'Mau kirim surat? Kotak posnya di ujung jalan, dekat beringin.', 'Wah, rajin jalan-jalan ya.'] },
      malam: sit(SEAT.rondaB, ['{g}, Mas. Giliran saya ronda.', 'Mau kopi? Tadi dibawain dari warung.', 'Kalau mau kirim pesan ke Mas Raif, lewat kotak pos ujung jalan.']),
    },
  },
  {
    name: 'Ujang',
    look: { head: 'hair', shirt: '#f08a24', bottom: { type: 'shorts', color: '#2f5fa8' }, shoes: '#d8d8d8', scale: 0.95 },
    home: eastHome(-6),
    speed: 3.2,
    plans: {
      pagi: null, // at school
      siang: { mode: 'circle', center: v3(29, 0, -24), radius: 5.5, access: FIELD_ACCESS, lines: ['Baru pulang sekolah, Kak! Main yuk!', 'Keahlian Kak Raif ditulis di papan tulis tuh!', 'Kejar aku kalau bisa!'] },
      sore: { mode: 'circle', center: v3(29, 0, -24), radius: 5.5, access: FIELD_ACCESS, lines: ['Ayo main bola, Kak!', 'Keahlian Kak Raif ditulis di papan tulis tuh!', 'Bentar lagi magrib, harus pulang.'] },
      malam: null,
    },
  },
  {
    name: 'Siti',
    look: { head: 'hair', hair: '#2a1d14', shirt: '#ffd84a', bottom: { type: 'shorts', color: '#d7372f' }, scale: 0.92 },
    home: westHome(-48),
    speed: 2.6,
    plans: {
      pagi: null,
      siang: null,
      sore: { mode: 'kite', pos: v3(35, 0, -31), heading: -2.4, access: FIELD_ACCESS, lines: ['Lihat, layanganku tinggi!', 'Anginnya pas banget sore ini.', 'Jangan injak benangnya ya, Kak!'] },
      malam: null,
    },
  },
  {
    name: 'Pak Tani',
    look: { head: 'caping', shirt: '#6f8fb0', longSleeve: true, bottom: { type: 'pants', color: '#4a4a4a' }, skin: '#9c6640', scale: 1.25 },
    home: westHome(31),
    plans: {
      pagi: { mode: 'farm', pos: v3(-17.2, 0.12, -10), heading: Math.PI / 2, access: SAWAH_ACCESS, lines: ['{g}, Mas. Mumpung belum panas, nanam dulu.', 'Sawahnya jangan diinjak ya, hehe.', 'Padinya sebentar lagi panen.'] },
      siang: { mode: 'farm', pos: v3(-17.2, 0.12, -10), heading: Math.PI / 2, access: SAWAH_ACCESS, lines: ['{g}, Mas. Panas, tapi padi harus dirawat.', 'Kalau capek, istirahat di gubuk sana.', 'Sawahnya jangan diinjak ya, hehe.'] },
      sore: { mode: 'farm', pos: v3(-17.2, 0.12, -10), heading: Math.PI / 2, access: SAWAH_ACCESS, lines: ['{g}, Mas. Sebentar lagi pulang.', 'Padinya sebentar lagi panen.', 'Sawahnya jangan diinjak ya, hehe.'] },
      malam: null,
    },
  },
  {
    name: 'Mas Bayu',
    look: { head: 'hair', shirt: '#7a3b3b', bottom: { type: 'sarung', color: '#2f4a6b' }, skin: '#b07a52', scale: 1.27 },
    home: eastHome(8),
    plans: {
      pagi: null,
      siang: null,
      sore: null,
      malam: sit(SEAT.benchB, ['{g}, Mas! Nongkrong sini, ngopi bareng.', 'Katanya Mas Raif bikin web 3D ya? Keren!', 'Warung Bu Sri paling enak buat begadang.']),
    },
  },
];

const planStart = (p) => (p.pos ?? p.path?.[0] ?? p.center.clone().add(v3(p.radius, 0, 0))).clone().setY(0);

/** Points leading from a spot out to the road (nearest first). */
function accessOf(spot, explicit) {
  const pts = explicit ? explicit.map((p) => p.clone()) : [];
  const last = pts.length ? pts[pts.length - 1] : spot;
  if (Math.abs(last.x) > 2.5) {
    if (last.x > 17 && last.z < -8) pts.push(...FIELD_ACCESS.map((p) => p.clone()));
    else pts.push(v3(Math.sign(last.x) * 1.5, 0, last.z));
  }
  return pts;
}

function buildRoute(from, fromAccess, to, toAccess) {
  const out = [...accessOf(from, fromAccess), ...accessOf(to, toAccess).reverse(), to.clone().setY(0)];
  // drop consecutive near-duplicates
  return out.filter((p, i) => i === 0 || p.distanceTo(out[i - 1]) > 0.05);
}

class Villager {
  constructor(scene, cfg, world, seed) {
    this.cfg = cfg;
    this.p = buildPerson(cfg.look);
    scene.add(this.p.root);
    this.anim = { seed };
    this.speed = 0;
    this.walkSpeed = cfg.speed ?? 1.3;
    this.pos = v3(0, 0, 0);
    this.heading = 0;
    this.plan = null;
    this.nextPlan = null;
    this.state = 'hidden'; // hidden | active | travel
    this.route = [];
    this.target = 1;
    this.wait = 0;
    this.circleAng = 0;
    this.talking = false;
    this.lineIdx = Math.floor(seed * 10) % 3;
    this.waveT = 0;
    this.collider = { x: 0, z: 0, r: 0 };
    world.circles.push(this.collider);

    const el = document.createElement('div');
    el.className = 'npc-bubble';
    el.innerHTML = `<b>${cfg.name}</b><span></span>`;
    this.el = el;
    this.textEl = el.querySelector('span');
    this.bubble = new CSS2DObject(el);
    this.bubble.position.set(0, 2.05, 0);
    this.p.root.add(this.bubble);

    if (Object.values(cfg.plans).some((p) => p?.mode === 'kite')) {
      this.kite = makeKite(scene);
      this.kite.kite.visible = this.kite.line.visible = false;
    }
    this.setVisible(false);
  }

  setVisible(v) {
    this.p.root.visible = v;
    this.el.style.display = v ? '' : 'none';
    if (!v) this.stopTalking();
  }

  stopTalking() {
    this.talking = false;
    this.el.classList.remove('show');
  }

  /** Switch to the plan for this time of day; walk there unless instant. */
  setTime(name, instant) {
    const plan = this.cfg.plans[name] ?? null;
    if (instant || !this.cfg.home) {
      this.place(plan);
      return;
    }
    if (this.state !== 'travel' && plan === this.plan) return;
    this.nextPlan = plan;
    if (this.state === 'hidden') {
      if (!plan) return;
      // leave the house: door -> gate -> road -> destination
      this.pos.copy(this.cfg.home.door);
      this.route = buildRoute(this.pos, [this.cfg.home.gate], planStart(plan), plan.access);
      this.setVisible(true);
    } else {
      const fromAccess = this.state === 'active' ? this.plan?.access : null;
      this.pos.y = 0;
      const dest = plan ? planStart(plan) : this.cfg.home.door;
      const destAccess = plan ? plan.access : [this.cfg.home.gate];
      this.route = buildRoute(this.pos, fromAccess, dest, destAccess);
    }
    this.state = 'travel';
    this.plan = null;
    this.routeIdx = 0;
    this.wait = Math.random() * 1.2; // don't all leave on the same frame
  }

  place(plan) {
    this.plan = plan;
    this.nextPlan = null;
    if (!plan) {
      this.state = 'hidden';
      this.setVisible(false);
      return;
    }
    this.state = 'active';
    this.pos.copy(planStart(plan));
    this.pos.y = plan.pos?.y ?? 0; // e.g. behind the warung counter or standing in the paddy
    if (plan.mode === 'sit') this.pos.y = plan.pos.y - 0.55 * this.p.scale;
    this.heading = plan.heading ?? this.heading;
    this.target = 1;
    if (plan.center) this.circleAng = Math.atan2(this.pos.z - plan.center.z, this.pos.x - plan.center.x);
    this.setVisible(true);
  }

  update(dt, t, player, timeName) {
    if (this.state === 'hidden') {
      if (this.kite) this.kite.kite.visible = this.kite.line.visible = false;
      this.collider.r = 0;
      return;
    }

    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const lines = (this.plan ?? this.nextPlan)?.lines ?? ['{g}, Mas!', 'Permisi, Mas, mau lewat.', 'Mari, Mas.'];
    if (d < TALK_R && !this.talking) {
      this.talking = true;
      this.waveT = 1.6;
      this.lineIdx = (this.lineIdx + 1) % lines.length;
      this.textEl.textContent = lines[this.lineIdx].replace('{g}', GREET[timeName] ?? 'Halo');
      this.el.classList.add('show');
    } else if (d > TALK_R + 1 && this.talking) {
      this.stopTalking();
    }

    const mode = this.state === 'travel' ? 'walk' : this.plan.mode;
    // Walkers greet in passing and keep going; they only wait if the player is right in their way.
    let moving = false;
    const walker = this.state === 'travel' || mode === 'patrol' || mode === 'circle';
    this.avoid = d < 2 ? player.pos : null;
    if (walker) {
      if (this.state === 'travel') moving = this.travel(dt);
      else if (mode === 'patrol') moving = this.patrol(dt);
      else moving = this.circle(dt);
    }
    if (this.talking && !moving && mode !== 'sit' && mode !== 'kite') {
      this.heading = turn(this.heading, angleTo(this.pos, player.pos), 1 - Math.exp(-6 * dt));
    }
    const pace = this.state === 'travel' ? Math.max(this.walkSpeed, 1.7) : this.walkSpeed; // hurry when changing place
    this.speed = THREE.MathUtils.lerp(this.speed, moving ? pace : 0, 1 - Math.exp(-8 * dt));

    animatePerson(this.p, dt, this.speed, this.anim);
    this.pose(dt, t, mode);

    this.p.root.position.copy(this.pos);
    this.p.root.rotation.y = this.heading;
    this.collider.x = this.pos.x;
    this.collider.z = this.pos.z;
    this.collider.r = mode === 'sit' || mode === 'stand' ? 0 : 0.3;

    if (this.kite) {
      const flying = this.state === 'active' && mode === 'kite';
      this.kite.kite.visible = this.kite.line.visible = flying;
      if (flying) this.updateKite(t);
    }
  }

  /** Walk along this.route; on arrival start the next plan (or go inside). */
  travel(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      return false;
    }
    const goal = this.route[this.routeIdx];
    if (!goal) {
      this.place(this.nextPlan);
      return false;
    }
    if (this.stepTo(goal, dt)) this.routeIdx++;
    return true;
  }

  stepTo(goal, dt) {
    const dx = goal.x - this.pos.x;
    const dz = goal.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.15) return true;
    let ux = dx / dist;
    let uz = dz / dist;
    if (this.avoid) {
      // steer around the player instead of walking into them
      const ax = this.pos.x - this.avoid.x;
      const az = this.pos.z - this.avoid.z;
      const ad = Math.hypot(ax, az) || 1;
      const side = ux * az - uz * ax >= 0 ? 1 : -1; // perpendicular that points away from the player
      const k = (2 - ad) * 1.6;
      const nx = ux - uz * side * k + (ax / ad) * k * 0.5;
      const nz = uz + ux * side * k + (az / ad) * k * 0.5;
      ux = nx;
      uz = nz;
      const l = Math.hypot(ux, uz) || 1;
      ux /= l;
      uz /= l;
    }
    this.heading = turn(this.heading, Math.atan2(ux, uz), 0.15);
    const step = Math.min(dist, this.speed * dt + 0.0001);
    this.pos.x += ux * step;
    this.pos.z += uz * step;
    return false;
  }

  patrol(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      return false;
    }
    const path = this.plan.path;
    if (this.stepTo(path[this.target], dt)) {
      this.target = (this.target + 1) % path.length;
      if (this.target === 0 || this.target === path.length - 1 || Math.random() < 0.3) this.wait = 1.5 + Math.random() * 2.5;
      return false;
    }
    return true;
  }

  circle(dt) {
    const { center, radius } = this.plan;
    this.circleAng += (this.speed / radius) * dt;
    const r = radius + Math.sin(this.circleAng * 3) * 1.2;
    const nx = center.x + Math.cos(this.circleAng) * r;
    const nz = center.z + Math.sin(this.circleAng) * r;
    this.heading = turn(this.heading, Math.atan2(nx - this.pos.x, nz - this.pos.z), 0.3);
    this.pos.set(nx, 0, nz);
    return true;
  }

  pose(dt, t, mode) {
    const { legs, arms, body, skirt } = this.p;
    if (skirt) {
      // sitting: the sarung folds forward with the thighs (slightly flattened so it reads as a lap)
      const sitting = mode === 'sit';
      skirt.rotation.x = sitting ? -1.45 : 0;
      skirt.scale.set(1, 1, sitting ? 0.8 : 1);
    }
    if (mode === 'sit') {
      legs[0].rotation.x = legs[1].rotation.x = -1.45;
      body.rotation.x = 0;
      body.position.y = 0;
      arms[0].rotation.x = arms[1].rotation.x = -0.5;
    }
    if (mode === 'farm' && !this.talking) {
      const bend = 0.55 + Math.sin(t * 0.7) * 0.25;
      body.rotation.x = Math.max(0, bend);
      arms[0].rotation.x = arms[1].rotation.x = -0.9 - Math.sin(t * 2.2) * 0.25;
    }
    if (mode === 'kite') {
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
  kite.add(mesh(g, toon('#e8402f', { side: THREE.DoubleSide }), { cast: false }));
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

/** Simple coop (kandang) a chicken goes into at night. */
function buildCoop() {
  const g = new THREE.Group();
  const wood = toon('#8a6040');
  const box = (w, h, d, x, y, z, m = wood) => {
    const b = mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
  };
  for (const x of [-0.45, 0.45]) for (const z of [-0.35, 0.35]) box(0.06, 0.35, 0.06, x, 0.17, z);
  box(1.0, 0.06, 0.8, 0, 0.35, 0);
  box(1.0, 0.5, 0.06, 0, 0.6, -0.37);
  box(0.06, 0.5, 0.8, -0.47, 0.6, 0);
  box(0.06, 0.5, 0.8, 0.47, 0.6, 0);
  for (let i = -3; i <= 3; i++) box(0.03, 0.5, 0.03, i * 0.13, 0.6, 0.38, toon('#b88a5c'));
  const roof = mesh(new THREE.BoxGeometry(1.2, 0.06, 1.0), toon('#a84f35'));
  roof.position.set(0, 0.9, 0);
  roof.rotation.x = 0.2;
  g.add(roof);
  const ramp = mesh(new THREE.BoxGeometry(0.22, 0.03, 0.6), wood);
  ramp.position.set(0, 0.17, 0.62);
  ramp.rotation.x = -0.55;
  g.add(ramp);
  return g;
}

class Chicken {
  constructor(scene, home, coop, color, rand) {
    this.c = buildChicken(color);
    scene.add(this.c.root);
    this.home = home;
    this.coop = coop; // entrance in front of the coop ramp
    this.rand = rand;
    this.pos = home.clone();
    this.heading = rand() * 6.28;
    this.goal = null;
    this.timer = rand() * 2;
    this.speed = 0;
    this.hop = rand() * 10;
    this.sleep = false;
    this.inside = false;
  }

  setTime(name, instant) {
    this.sleep = name === 'malam';
    if (instant) {
      this.inside = this.sleep;
      this.pos.copy(this.sleep ? this.coop : this.home);
    } else if (!this.sleep && this.inside) {
      // come out of the coop
      this.inside = false;
      this.pos.copy(this.coop);
      this.goal = this.home.clone();
    } else if (this.sleep) {
      this.goal = this.coop.clone();
    }
    this.c.root.visible = !this.inside;
  }

  update(dt, t, player, bounds) {
    if (this.inside) return;
    const dx = this.pos.x - player.pos.x;
    const dz = this.pos.z - player.pos.z;
    const pd = Math.hypot(dx, dz);
    let want = 0;
    if (pd < 2.4) {
      this.heading = turn(this.heading, Math.atan2(dx, dz) + Math.sin(t * 5) * 0.4, 0.25);
      want = 3.6;
      if (!this.sleep) this.goal = null;
    } else if (this.goal) {
      const gx = this.goal.x - this.pos.x;
      const gz = this.goal.z - this.pos.z;
      if (Math.hypot(gx, gz) < 0.25) {
        this.goal = null;
        if (this.sleep) {
          this.inside = true;
          this.c.root.visible = false;
          return;
        }
        this.timer = 1 + this.rand() * 3;
      } else {
        this.heading = turn(this.heading, Math.atan2(gx, gz), 0.2);
        want = this.sleep ? 1.6 : 1.0;
      }
    } else if (this.sleep) {
      this.goal = this.coop.clone();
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

  // chickens live in pairs around a few coops
  const coops = [v3(14, 0, 15.5), v3(-14.5, 0, 23.5), v3(19.5, 0, -4), v3(-10, 0, -55)];
  const chickens = [];
  const colors = ['#f6f1e6', '#b5652f', '#8a4a24', '#e8c48a'];
  coops.forEach((c, i) => {
    const coop = buildCoop();
    coop.position.copy(c);
    coop.rotation.y = Math.atan2(-c.x, 0); // face the road
    scene.add(coop);
    world.circles.push({ x: c.x, z: c.z, r: 0.6 });
    const front = new THREE.Vector3(0, 0, 0.95).applyEuler(coop.rotation).add(c);
    for (let k = 0; k < 2; k++) {
      const home = front.clone().add(v3((rand() - 0.5) * 3, 0, (rand() - 0.5) * 3));
      chickens.push(new Chicken(scene, home, front, colors[(i + k) % colors.length], rand));
    }
  });

  let last = null;
  return {
    villagers,
    chickens,
    update(dt, t, player, timeName) {
      if (timeName !== last) {
        const instant = last === null;
        villagers.forEach((v) => v.setTime(timeName, instant));
        chickens.forEach((c) => c.setTime(timeName, instant));
        last = timeName;
      }
      villagers.forEach((v) => v.update(dt, t, player, timeName));
      chickens.forEach((c) => c.update(dt, t, player, bounds));
    },
  };
}
