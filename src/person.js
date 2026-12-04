import * as THREE from 'three';
import { toon, mesh, C } from './toon.js';

/**
 * Builds a stylised person from primitives. Model faces +Z, feet at y = 0.
 * opts: skin, shirt, longSleeve, bottom {type: 'shorts'|'pants'|'sarung', color}, shoes,
 *       head: 'hair'|'cap'|'peci'|'hijab'|'caping', hair, hat, tie, backpack, scale
 */
export function buildPerson(opts = {}) {
  const o = {
    skin: C.skin,
    shirt: '#fbfaf6',
    longSleeve: false,
    bottom: { type: 'shorts', color: C.red },
    shoes: '#2b2b2b',
    head: 'hair',
    hair: C.hair,
    hat: C.red,
    tie: null,
    backpack: null,
    scale: 1,
    ...opts,
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(o.scale);

  const part = (geo, color, x, y, z, parent = body) => {
    const m = mesh(geo, toon(color), { cast: true, receive: false });
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const legColor = o.bottom.type === 'pants' ? o.bottom.color : o.skin;
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.1, 0.62, 0);
    body.add(hip);
    part(new THREE.CapsuleGeometry(0.068, 0.42, 4, 8), legColor, 0, -0.3, 0, hip);
    part(new THREE.BoxGeometry(0.15, 0.09, 0.24), o.shoes, 0, -0.6, 0.04, hip);
    if (o.bottom.type === 'shorts') part(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 10), o.bottom.color, 0, -0.05, 0, hip);
    legs.push(hip);
  }
  part(new THREE.CylinderGeometry(0.2, 0.21, 0.12, 12), o.bottom.color, 0, 0.66, 0);
  // sarung hangs from a pivot at hip height so it can fold forward over the lap when sitting
  let skirt = null;
  if (o.bottom.type === 'sarung') {
    skirt = new THREE.Group();
    skirt.position.y = 0.62;
    body.add(skirt);
    part(new THREE.CylinderGeometry(0.22, 0.27, 0.56, 12), o.bottom.color, 0, -0.26, 0, skirt);
    part(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 12), '#f2e6c8', 0, -0.07, 0, skirt); // pattern band
  }

  part(new THREE.CylinderGeometry(0.19, 0.21, 0.42, 12), o.shirt, 0, 0.92, 0);
  if (o.tie) part(new THREE.BoxGeometry(0.06, 0.18, 0.02), o.tie, 0, 1.0, 0.195);
  if (o.head !== 'hijab') part(new THREE.BoxGeometry(0.22, 0.05, 0.12), o.shirt, 0, 1.13, 0.06);
  if (o.backpack) {
    part(new THREE.BoxGeometry(0.3, 0.34, 0.14), o.backpack, 0, 0.94, -0.26);
    part(new THREE.BoxGeometry(0.26, 0.1, 0.06), o.backpack, 0, 0.85, -0.35);
  }

  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.25, 1.08, 0);
    body.add(sh);
    part(new THREE.CylinderGeometry(0.075, 0.07, o.longSleeve ? 0.42 : 0.16, 8), o.shirt, 0, o.longSleeve ? -0.19 : -0.06, 0, sh);
    if (o.longSleeve) part(new THREE.SphereGeometry(0.055, 8, 6), o.skin, 0, -0.43, 0, sh);
    else part(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), o.skin, 0, -0.27, 0, sh);
    arms.push(sh);
  }

  const head = new THREE.Group();
  head.position.y = 1.36;
  body.add(head);
  part(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8), o.skin, 0, -0.17, 0, head);
  part(new THREE.SphereGeometry(0.2, 18, 14), o.skin, 0, 0, 0, head);
  for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.025, 8, 6), '#1a1a1a', s * 0.075, 0.0, 0.185, head);

  switch (o.head) {
    case 'hijab': {
      // wraps the head, open at the face (+Z)
      const gap = 1.0;
      part(new THREE.SphereGeometry(0.225, 18, 14, Math.PI / 2 + gap, Math.PI * 2 - gap * 2), o.hat, 0, 0.01, -0.005, head);
      part(new THREE.CylinderGeometry(0.2, 0.34, 0.36, 14), o.hat, 0, -0.27, 0, head);
      break;
    }
    case 'peci':
      part(new THREE.SphereGeometry(0.212, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, 0, 0.015, -0.015, head).rotation.x = -0.25;
      part(new THREE.CylinderGeometry(0.175, 0.185, 0.13, 16), '#1d1d1d', 0, 0.17, -0.01, head);
      break;
    case 'caping':
      part(new THREE.SphereGeometry(0.212, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, 0, 0.015, -0.015, head);
      part(new THREE.ConeGeometry(0.5, 0.26, 16), C.thatch, 0, 0.26, 0, head);
      break;
    case 'cap': {
      part(new THREE.SphereGeometry(0.212, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, 0, 0.015, -0.015, head).rotation.x = -0.25;
      part(new THREE.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), o.hat, 0, 0.04, 0, head).rotation.x = -0.1;
      part(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 14, 1, false, -Math.PI / 2, Math.PI), o.hat, 0, 0.06, 0.15, head).rotation.x = 0.12;
      break;
    }
    default: {
      // short hair swept back so the forehead shows, with a little quiff
      part(new THREE.SphereGeometry(0.214, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, 0, 0.02, -0.02, head).rotation.x = -0.55;
      const quiff = part(new THREE.SphereGeometry(0.1, 10, 8), o.hair, 0, 0.17, 0.07, head);
      quiff.scale.set(1.6, 0.6, 1);
    }
  }
  if (o.head !== 'hijab') for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.045, 8, 6), o.skin, s * 0.2, -0.01, 0, head);

  // soft blob shadow
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false })
  );
  blob.position.y = 0.045 / o.scale;
  root.add(blob);

  return { root, body, legs, arms, head, blob, skirt, scale: o.scale };
}

/** Walk / idle animation shared by the player and NPCs. */
export function animatePerson(p, dt, speed, state) {
  const { body, legs, arms, head } = p;
  const k = Math.min(1, speed / 4.2);
  state.phase = (state.phase ?? 0) + dt * (4 + speed * 1.9);
  const s = Math.sin(state.phase);
  legs[0].rotation.x = s * 0.75 * k;
  legs[1].rotation.x = -s * 0.75 * k;
  arms[0].rotation.x = -s * 0.65 * k;
  arms[1].rotation.x = s * 0.65 * k;
  arms[0].rotation.z = -0.08;
  arms[1].rotation.z = 0.08;
  body.position.y = Math.abs(Math.cos(state.phase)) * 0.06 * k;
  body.rotation.x = 0.08 * k;
  const t = performance.now() / 1000 + (state.seed ?? 0);
  head.rotation.z = Math.sin(t * 1.3) * 0.03 * (1 - k);
  body.scale.y = 1 + Math.sin(t * 2.2) * 0.008 * (1 - k);
}
