import * as THREE from 'three';
import { toon, C, LAMP } from './toon.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

/** Look of each time of day. Colours are sRGB hex; light "dir" points from the scene toward the sun/moon. */
export const PRESETS = {
  pagi: {
    label: 'Pagi',
    icon: '🌅',
    dir: v(0.7, 0.38, 0.25),
    light: '#ffd6a8', lightI: 2.2,
    hemiSky: '#cfe2ff', hemiGround: '#7d955c', hemiI: 1.15,
    zenith: '#6aaee8', horizon: '#f4e2d0', glow: '#ffc08a',
    disc: '#fff0d0', discSize: 400,
    fog: '#e9e3d8', fogNear: 60, fogFar: 220,
    cloud: '#fff6ec', cloudEm: '#f6d2b6', cloudEmI: 0.45,
    mountain: 1.0, mountainTint: '#f3e2d2',
    night: 0, lamps: 0, windows: 0,
  },
  siang: {
    label: 'Siang',
    icon: '☀️',
    dir: v(0.25, 0.95, 0.2),
    light: '#fff6e8', lightI: 3.0,
    hemiSky: '#e0f0ff', hemiGround: '#86a35f', hemiI: 1.35,
    zenith: '#3b8de0', horizon: '#cfe7f4', glow: '#ffffff',
    disc: '#fffbe8', discSize: 500,
    fog: '#d6eaf2', fogNear: 80, fogFar: 260,
    cloud: '#ffffff', cloudEm: '#e9eef5', cloudEmI: 0.4,
    mountain: 1.0, mountainTint: '#ffffff',
    night: 0, lamps: 0, windows: 0,
  },
  sore: {
    label: 'Sore',
    icon: '🌇',
    dir: v(-0.66, 0.36, 0.3),
    light: '#ffc58a', lightI: 2.6,
    hemiSky: '#d9e4f5', hemiGround: '#7f8f55', hemiI: 1.15,
    zenith: '#5a92d6', horizon: '#f6d3ad', glow: '#ffae6b',
    disc: '#ffe0b0', discSize: 350,
    fog: '#eed8c2', fogNear: 60, fogFar: 220,
    cloud: '#fff1e2', cloudEm: '#ffbf8f', cloudEmI: 0.5,
    mountain: 0.92, mountainTint: '#f4cdb4',
    night: 0, lamps: 0.15, windows: 0,
  },
  malam: {
    label: 'Malam',
    icon: '🌙',
    dir: v(0.35, 0.72, -0.45),
    light: '#9db4ff', lightI: 0.7,
    hemiSky: '#3e5288', hemiGround: '#1f2b2c', hemiI: 0.75,
    zenith: '#07112a', horizon: '#22355f', glow: '#3a5088',
    disc: '#e6ecff', discSize: 900,
    fog: '#1b2746', fogNear: 35, fogFar: 170,
    cloud: '#56658a', cloudEm: '#1d2847', cloudEmI: 0.35,
    mountain: 0.32, mountainTint: '#6f86c0',
    night: 1, lamps: 1, windows: 1,
  },
};

export function presetForHour(h) {
  if (h >= 5 && h < 10) return 'pagi';
  if (h >= 10 && h < 15) return 'siang';
  if (h >= 15 && h < 18.5) return 'sore';
  return 'malam';
}

/** Flattens a preset into lerp-able values. */
function toState(p) {
  const c = (x) => new THREE.Color(x);
  return {
    dir: p.dir.clone(),
    light: c(p.light), lightI: p.lightI,
    hemiSky: c(p.hemiSky), hemiGround: c(p.hemiGround), hemiI: p.hemiI,
    zenith: c(p.zenith), horizon: c(p.horizon), glow: c(p.glow),
    disc: c(p.disc), discSize: p.discSize,
    fog: c(p.fog), fogNear: p.fogNear, fogFar: p.fogFar,
    cloud: c(p.cloud), cloudEm: c(p.cloudEm), cloudEmI: p.cloudEmI,
    mountain: p.mountain, mountainTint: c(p.mountainTint),
    night: p.night, lamps: p.lamps, windows: p.windows,
  };
}

function lerpState(out, a, b, t) {
  for (const k of Object.keys(out)) {
    if (out[k].isColor) out[k].copy(a[k]).lerp(b[k], t);
    else if (out[k].isVector3) out[k].copy(a[k]).lerp(b[k], t).normalize();
    else out[k] = a[k] + (b[k] - a[k]) * t;
  }
}

export function createTimeOfDay({ scene, sky, clouds, mountains, sun, hemi, lamps }) {
  const skyU = sky.material.uniforms;
  const cloudMats = new Set();
  clouds.traverse((o) => o.isMesh && cloudMats.add(o.material));
  const mountainMats = [];
  mountains.traverse((o) => o.isMesh && mountainMats.push({ mat: o.material, base: o.material.color.clone() }));
  const lampMat = toon(...LAMP);
  const windowMat = toon(C.window);
  windowMat.emissive.set('#ffbf5e');

  let from = toState(PRESETS.sore);
  let to = from;
  const cur = toState(PRESETS.sore);
  let t = 1;
  let name = 'sore';
  const listeners = [];

  function apply() {
    sun.color.copy(cur.light);
    sun.intensity = cur.lightI;
    hemi.color.copy(cur.hemiSky);
    hemi.groundColor.copy(cur.hemiGround);
    hemi.intensity = cur.hemiI;
    skyU.zenith.value.copy(cur.zenith);
    skyU.horizon.value.copy(cur.horizon);
    skyU.glow.value.copy(cur.glow);
    skyU.disc.value.copy(cur.disc);
    skyU.discSize.value = cur.discSize;
    skyU.sunDir.value.copy(cur.dir);
    skyU.night.value = cur.night;
    scene.fog.color.copy(cur.fog);
    scene.fog.near = cur.fogNear;
    scene.fog.far = cur.fogFar;
    for (const m of cloudMats) {
      m.color.copy(cur.cloud);
      m.emissive.copy(cur.cloudEm);
      m.emissiveIntensity = cur.cloudEmI;
    }
    for (const { mat, base } of mountainMats) {
      mat.color.copy(base).multiply(cur.mountainTint).multiplyScalar(cur.mountain);
    }
    lampMat.emissiveIntensity = cur.lamps * 2.2;
    windowMat.emissiveIntensity = cur.windows * 0.9;
    for (const l of lamps) l.intensity = cur.lamps * 28;
  }

  return {
    get name() {
      return name;
    },
    get sunDir() {
      return cur.dir;
    },
    set(next, instant = false) {
      if (!PRESETS[next]) return;
      name = next;
      from = { ...cur, dir: cur.dir.clone() };
      for (const k of Object.keys(from)) if (from[k].isColor) from[k] = from[k].clone();
      to = toState(PRESETS[next]);
      t = instant ? 1 : 0;
      if (instant) lerpState(cur, to, to, 1);
      apply();
      listeners.forEach((f) => f(name));
    },
    onChange(f) {
      listeners.push(f);
    },
    update(dt, time) {
      skyU.uTime.value = time;
      if (t >= 1) return;
      t = Math.min(1, t + dt / 1.8);
      const e = t * t * (3 - 2 * t);
      lerpState(cur, from, to, e);
      apply();
    },
  };
}
