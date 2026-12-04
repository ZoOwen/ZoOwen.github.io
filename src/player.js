import * as THREE from 'three';
import { buildPerson, animatePerson } from './person.js';

const RADIUS = 0.32;

export class Player {
  constructor(scene, start = new THREE.Vector3(0, 0, 50)) {
    // Young adult in a casual outfit: navy tee, jeans, white sneakers, laptop backpack.
    this.char = buildPerson({ head: 'hair', shirt: '#2f3e56', bottom: { type: 'pants', color: '#3d5f8f' }, shoes: '#f1f1ee', backpack: '#3a3d42', scale: 1.28 });
    scene.add(this.char.root);
    this.anim = {};
    this.pos = start.clone();
    this.vel = new THREE.Vector3();
    this.heading = Math.PI; // facing -Z (north)
    this.phase = 0;
    this.speed = 0;

  }

  /**
   * @param input {x, y, run} — y forward, x right, in camera space
   * @param yaw camera yaw
   */
  update(dt, input, yaw, world, bounds) {
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const wish = fwd.multiplyScalar(input.y).add(right.multiplyScalar(input.x));
    const mag = Math.min(1, wish.length());
    if (mag > 0.01) wish.normalize();
    const maxSpeed = input.run ? 7.5 : 4.2;
    const target = wish.multiplyScalar(maxSpeed * mag);
    const accel = mag > 0.01 ? 10 : 12;
    this.vel.lerp(target, 1 - Math.exp(-accel * dt));
    this.speed = this.vel.length();

    // move + collide
    const next = this.pos.clone().addScaledVector(this.vel, dt);
    this.resolve(next, world);
    next.x = THREE.MathUtils.clamp(next.x, bounds.minX, bounds.maxX);
    next.z = THREE.MathUtils.clamp(next.z, bounds.minZ, bounds.maxZ);
    this.pos.copy(next);

    // face movement direction
    if (this.speed > 0.2) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      let d = want - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * (1 - Math.exp(-12 * dt));
    }

    this.animate(dt);
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.heading;
  }

  resolve(p, world) {
    for (let iter = 0; iter < 2; iter++) {
      for (const b of world.boxes) {
        const cx = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < RADIUS * RADIUS) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            p.x = cx + (dx / d) * RADIUS;
            p.z = cz + (dz / d) * RADIUS;
          } else {
            // centre is inside the box: push out along the shallowest axis
            const pushes = [
              [b.minX - RADIUS - p.x, 0],
              [b.maxX + RADIUS - p.x, 0],
              [0, b.minZ - RADIUS - p.z],
              [0, b.maxZ + RADIUS - p.z],
            ].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
            p.x += pushes[0][0];
            p.z += pushes[0][1];
          }
        }
      }
      for (const c of world.circles) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const r = c.r + RADIUS;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x = c.x + (dx / d) * r;
          p.z = c.z + (dz / d) * r;
        }
      }
    }
  }

  animate(dt) {
    animatePerson(this.char, dt, this.speed, this.anim);
  }
}
