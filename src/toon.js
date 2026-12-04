import * as THREE from 'three';

// 3-step toon ramp shared by every material.
const tones = new Uint8Array([105, 185, 255]);
export const gradientMap = new THREE.DataTexture(tones, tones.length, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

const cache = new Map();

/** Cached toon material, so identical colours share one material (and merge into one draw call). */
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshToonMaterial({ color, gradientMap, ...opts }));
  }
  return cache.get(key);
}

export function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function textTexture(lines, { w = 512, h = 128, bg = '#ffffff', fg = '#222222', font = 'bold 56px system-ui, sans-serif', border = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
  }
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((l, i) => g.fillText(l, w / 2, (h / (arr.length + 1)) * (i + 1)));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const C = {
  grass: '#8cbc55',
  grassDark: '#5f9a45',
  leaf: '#4f9447',
  leafDark: '#3c7a3e',
  leafLight: '#7dbb4f',
  palm: '#5aa34a',
  banana: '#8cc456',
  trunk: '#8a6748',
  palmTrunk: '#a08463',
  asphalt: '#8e9196',
  asphaltPatch: '#7c7f85',
  dirt: '#d6c39a',
  field: '#cdb487',
  wood: '#9b6b45',
  woodDark: '#6e4a30',
  bamboo: '#cdb46a',
  roof: '#c8603f',
  roofDark: '#a84f35',
  zinc: '#8ea1ad',
  thatch: '#c9a35a',
  trim: '#f3ede2',
  plinth: '#c9c1b3',
  window: '#3e4c5e',
  red: '#d7372f',
  white: '#f7f4ee',
  pole: '#b9b6ae',
  wire: '#3b3b3b',
  brick: '#b8613f',
  stone: '#8f8a80',
  orange: '#ef7d22',
  water: '#87c4b2',
  mud: '#8c7650',
  bund: '#7f8f49',
  skin: '#c88d63',
  hair: '#1f1a17',
};

/** Shared lamp-bulb material args; the time-of-day system turns its emissive up at night. */
export const LAMP = ['#fff4d6', { emissive: '#ffcf73', emissiveIntensity: 0 }];
