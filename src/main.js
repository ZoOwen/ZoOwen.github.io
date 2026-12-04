import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildWorld, BOUNDS } from './world.js';
import { createSky, createClouds, createMountains } from './sky.js';
import { createTimeOfDay, PRESETS, presetForHour } from './time.js';
import { grassUniforms } from './grass.js';
import { Player } from './player.js';
import { createVillagers } from './npc.js';
import { createUI, ORDER } from './ui.js';
import { sections } from './content.js';
import { toon } from './toon.js';

const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------- renderer ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const labelRenderer = new CSS2DRenderer({ element: document.getElementById('labels') });
labelRenderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#dcebec', 70, 230);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);

// ---------- light ----------
const hemi = new THREE.HemisphereLight('#d8eeff', '#7f9a5a', 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe3bd', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
const S = 28;
Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- world ----------
const sky = createSky();
scene.add(sky);
const clouds = createClouds();
scene.add(clouds);
const mountains = createMountains();
scene.add(mountains);
const world = buildWorld(scene);

// ---------- time of day ----------
const tod = createTimeOfDay({ scene, sky, clouds, mountains, sun, hemi, lamps: world.lamps });
const picker = document.getElementById('time-picker');
const pickerBtns = {};
for (const [key, p] of Object.entries(PRESETS)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<span aria-hidden="true">${p.icon}</span> ${p.label}`;
  b.addEventListener('click', () => tod.set(key));
  picker.appendChild(b);
  pickerBtns[key] = b;
}
tod.onChange((key) => {
  for (const [k, b] of Object.entries(pickerBtns)) b.setAttribute('aria-pressed', String(k === key));
});
tod.set(presetForHour(new Date().getHours() + new Date().getMinutes() / 60), true);
const player = new Player(scene, new THREE.Vector3(0, 0, 50));
const villagers = createVillagers(scene, world, BOUNDS);
if (import.meta.env.DEV) window.__game = { player, cam: null, villagers };

// station markers + labels
const markerMat = toon('#f2b33d', { emissive: '#7a4a00', emissiveIntensity: 0.4 });
const markers = [];
for (const key of ORDER) {
  const st = world.stations[key];
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), markerMat);
  m.position.copy(st.marker);
  m.castShadow = true;
  scene.add(m);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'station-label';
  el.textContent = sections[key].title;
  el.addEventListener('click', () => ui.open(key));
  const label = new CSS2DObject(el);
  label.position.copy(st.marker).add(new THREE.Vector3(0, 0.85, 0));
  scene.add(label);
  markers.push({ key, mesh: m, label, el, base: st.marker.y });
}

// ---------- UI ----------
let started = false;
let yawReset = false;
const ui = createUI({
  onStart: () => {
    started = true;
    // ease back to looking down the road (shortest way round)
    cam.yaw = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw));
    yawReset = true;
  },
  onPanelChange: () => keys.clear(),
});

// ---------- input ----------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (ui.isOpen || !started) return;
  keys.add(e.code);
  if ((e.code === 'KeyE' || e.code === 'Enter') && ui.promptKey) ui.open(ui.promptKey);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

const cam = { yaw: 0, pitch: 0.32, dist: 7.5, target: new THREE.Vector3() };
if (import.meta.env.DEV) window.__game.cam = cam;
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  cam.yaw -= (e.clientX - drag.x) * 0.006;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - drag.y) * 0.004, 0.08, 1.05);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const endDrag = (e) => drag && drag.id === e.pointerId && (drag = null);
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  cam.dist = THREE.MathUtils.clamp(cam.dist + e.deltaY * 0.006, 4, 14);
}, { passive: true });

// touch joystick
const joy = { x: 0, y: 0, id: null };
const joyEl = document.getElementById('joystick');
const knob = joyEl.querySelector('.knob');
if (isTouch) {
  joyEl.hidden = false;
  const R = 46;
  const move = (e) => {
    const r = joyEl.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / R;
    joy.y = -dy / R;
  };
  joyEl.addEventListener('pointerdown', (e) => {
    joy.id = e.pointerId;
    joyEl.setPointerCapture(e.pointerId);
    move(e);
  });
  joyEl.addEventListener('pointermove', (e) => e.pointerId === joy.id && move(e));
  const end = (e) => {
    if (e.pointerId !== joy.id) return;
    joy.id = null;
    joy.x = joy.y = 0;
    knob.style.transform = '';
  };
  joyEl.addEventListener('pointerup', end);
  joyEl.addEventListener('pointercancel', end);
}

function readInput() {
  if (!started || ui.isOpen) return { x: 0, y: 0, run: false };
  let x = 0;
  let y = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  x += joy.x;
  y += joy.y;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.x, joy.y) > 0.95;
  return { x, y, run };
}

// ---------- loop ----------
let last = performance.now();
const tmp = new THREE.Vector3();
cam.target.copy(player.pos).add(new THREE.Vector3(0, 1.6, 0));

renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (!started) cam.yaw += dt * 0.08;
  else if (yawReset) {
    if (drag) yawReset = false;
    cam.yaw *= 1 - Math.min(1, dt * 3);
    if (Math.abs(cam.yaw) < 0.002) yawReset = false;
  }
  player.update(dt, readInput(), cam.yaw, world, BOUNDS);

  // camera follow
  tmp.copy(player.pos).add(new THREE.Vector3(0, 1.6, 0));
  cam.target.lerp(tmp, 1 - Math.exp(-8 * dt));
  const cp = Math.cos(cam.pitch);
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * cp * cam.dist,
    Math.max(0.6, cam.target.y + Math.sin(cam.pitch) * cam.dist),
    cam.target.z + Math.cos(cam.yaw) * cp * cam.dist
  );
  camera.lookAt(cam.target);

  // shadows follow the player
  sun.target.position.copy(player.pos);
  sun.position.copy(player.pos).addScaledVector(tod.sunDir, 70);

  // world animation
  tod.update(dt, t);
  grassUniforms.uTime.value = t;
  grassUniforms.uPlayer.value.copy(player.pos);
  world.update(t);
  villagers.update(dt, t, player, tod.name);
  clouds.rotation.y = t * 0.002;

  // stations
  let near = null;
  let nearD = Infinity;
  for (const m of markers) {
    m.mesh.rotation.y = t * 1.5;
    m.mesh.position.y = m.base + Math.sin(t * 2 + m.base) * 0.15;
    const st = world.stations[m.key];
    const d = Math.hypot(player.pos.x - st.at.x, player.pos.z - st.at.z);
    m.el.style.opacity = d < 45 ? 1 : 0;
    m.el.style.pointerEvents = d < 45 ? 'auto' : 'none';
    if (d < 3 && d < nearD) {
      near = m.key;
      nearD = d;
    }
  }
  ui.setPrompt(started && !ui.isOpen ? near : null);

  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});

ui.ready();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
