// Pedestrians: instanced low-poly people (head, hair, torso, arms, legs) animated on the CPU.
// They stroll until a speeding car comes near, then panic: run with arms flailing, change
// their mind and dash back across the lane, dive out of the way, or crouch with hands on heads.
import * as THREE from 'three-r187/webgpu';
import { R, pick, clamp, wrapAngle } from './util.js';

const SKIN = ['#8d5524', '#a0673f', '#7a4a2a', '#b07a52', '#6b4226', '#c08a5e'];
const SHIRT = ['#f2efe6', '#e8e2d0', '#d9e4ea', '#3b5b8c', '#8c3b3b', '#4f7a4a', '#c9b27c', '#6d6d6d', '#e0b040', '#2f2f2f'];
const LUNGI = ['#2e5e8c', '#6b3b2a', '#3e6b3a', '#4a3f6b', '#1f1f1f', '#7a6a4a', '#30404f'];
const SARI = ['#c2185b', '#e53935', '#fb8c00', '#2e7d32', '#6a1b9a', '#00838f', '#f9a825', '#ad1457'];
import { PX, pxBox, pxDrop } from './pxworld.js';
const _pq = new THREE.Quaternion(), _pc = new THREE.Vector3(), _pe = new THREE.Euler(0, 0, 0, 'YXZ');
const tmp = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();

export class Crowd {
  constructor(scene, city, count = 150) {
    this.city = city; this.n = count; this.p = [];
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
    const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; scene.add(m); return m; };
    const torso = new THREE.CylinderGeometry(0.17, 0.2, 0.62, 8); torso.translate(0, 0.31, 0);
    const head = new THREE.SphereGeometry(0.115, 10, 8);
    const hair = new THREE.SphereGeometry(0.122, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const arm = new THREE.CylinderGeometry(0.048, 0.04, 0.66, 6); arm.translate(0, -0.33, 0);
    const leg = new THREE.CylinderGeometry(0.075, 0.06, 0.9, 6); leg.translate(0, -0.45, 0);
    this.m = { torso: mk(torso, count), head: mk(head, count), hair: mk(hair, count), arm: mk(arm, count * 2), leg: mk(leg, count * 2) };
    for (let i = 0; i < count; i++) {
      const p = { i, x: 0, z: 0, h: 0, vx: 0, vz: 0, state: 'walk', t: 0, phase: R(0, 6), speed: 0, tx: 0, tz: 0, tilt: 0, tiltV: 0, y: 0, vy: 0, crouch: 0, flail: 0, scale: 1, woman: Math.random() < 0.38, kid: Math.random() < 0.12, scared: 0, hitBy: null, cool: 0 };
      p.scale = p.kid ? R(0.6, 0.72) : R(0.92, 1.06);
      const skin = pick(SKIN);
      const top = p.woman ? pick(SARI) : pick(SHIRT), low = p.woman ? top : pick(LUNGI);
      this.m.head.setColorAt(i, col.set(skin));
      this.m.hair.setColorAt(i, col.set(p.woman && Math.random() < 0.5 ? top : (Math.random() < 0.85 ? '#141110' : '#e9e5da')));
      this.m.torso.setColorAt(i, col.set(top));
      const sleeve = p.woman || Math.random() < 0.5 ? skin : top;
      this.m.arm.setColorAt(i * 2, col.set(sleeve)); this.m.arm.setColorAt(i * 2 + 1, col.set(sleeve));
      this.m.leg.setColorAt(i * 2, col.set(low)); this.m.leg.setColorAt(i * 2 + 1, col.set(low));
      this.p.push(p);
    }
    for (const k in this.m) this.m[k].instanceColor.needsUpdate = true;
    this.panicCount = 0; this.screamQueue = 0;
  }
  // scatter everyone near a point
  reset(focus) { for (const p of this.p) this.respawn(p, focus, 8, 110, true); }
  respawn(p, focus, dMin, dMax, anywhere) {
    const c = this.city;
    if (p.px) { pxDrop(p.px); p.px = null; p.pxq = null; }
    for (let k = 0; k < 60; k++) {
      let x, z;
      if (k < 40 && Math.random() < 0.35 && c.peds.length) { const s = pick(c.peds); x = s.x + R(-3, 3); z = s.z + R(-3, 3); }
      else { const s = pick(c.segments); const t = R(0.05, 0.95), side = Math.random() < 0.5 ? 1 : -1, lat = side * R(s.w / 2 - 1.6, s.w / 2 - 0.5); x = s.ax + s.dx * s.len * t + s.dz * lat; z = s.az + s.dz * s.len * t - s.dx * lat; }
      const d = Math.hypot(x - focus.x, z - focus.z);
      if (!anywhere && (d < dMin || d > dMax)) continue;
      if (anywhere && d > dMax) continue;
      if (!c.walkable(x, z)) continue;
      Object.assign(p, { x, z, h: R(-3.14, 3.14), vx: 0, vz: 0, state: 'walk', t: R(0, 4), tilt: 0, tiltV: 0, y: 0, vy: 0, crouch: 0, scared: 0, cool: 0 });
      this.pickStroll(p); return;
    }
  }
  pickStroll(p) {
    for (let k = 0; k < 8; k++) { const a = R(-3.14, 3.14), d = R(4, 14), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (this.city.walkable(x, z)) { p.tx = x; p.tz = z; return; } }
    p.tx = p.x; p.tz = p.z;
  }
  // cars: [{ car, isPlayer }] ; sirenOn boosts the panic radius
  update(dt, cars, focus, onKnock) {
    let panic = 0; const c = this.city;
    for (const p of this.p) {
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > 125 && p.state !== 'down') { this.respawn(p, focus, 55, 115, false); continue; }
      // biggest threat
      let th = null, tScore = 0, ttc = 9, missD = 9;
      for (const o of cars) {
        const car = o.car, dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz), sp = car.speed;
        if (d > 48 || sp < 2.5) continue;
        // time and distance of closest approach along the car's velocity
        const vx = car.vx, vz = car.vz, vv = vx * vx + vz * vz || 1;
        const t = clamp((dx * vx + dz * vz) / vv, 0, 3), cx = dx - vx * t, cz = dz - vz * t, md = Math.hypot(cx, cz);
        const sc = (sp / (d + 4)) * (md < 4 ? 2 : 1);
        if (sc > tScore) { tScore = sc; th = { car, isPlayer: o.isPlayer, d, dx, dz }; ttc = t; missD = md; }
        // the police car never runs anyone down: anyone in its path throws themselves clear in time
        if (o.isPlayer && sp > 3 && md < 3.4 && t > 0 && t < 1.1 && p.state !== 'dive' && p.state !== 'fly' && p.state !== 'down') {
          this.diveClear(p, car, dx, dz);
          if (p.state === 'walk' || p.state === 'cower' || p.state === 'getup') this.screamQueue += d < 20 ? 1 : 0;
        }
        // body contact
        if (d < 2.8 && p.state !== 'down' && p.state !== 'fly') {
          const s2 = Math.sin(car.h), c2 = Math.cos(car.h), lf = dx * s2 + dz * c2, ll = dx * c2 - dz * s2;
          if (Math.abs(lf) < car.hl + 0.25 && Math.abs(ll) < car.hw + 0.25) {
            if (o.isPlayer) { // never under the police car: put them just outside its side and keep them diving clear
              const side = Math.sign(ll) || 1, push = car.hw + 0.35 - Math.abs(ll);
              p.x += Math.cos(car.h) * side * push; p.z -= Math.sin(car.h) * side * push;
              if (p.state !== 'dive') this.diveClear(p, car, dx, dz);
            } else if (sp > 3.5) { // knocked over (they get back up)
              p.state = 'fly'; p.t = 0; p.vx = vx * 0.55 + (dx / (d || 1)) * 2.5; p.vz = vz * 0.55 + (dz / (d || 1)) * 2.5; p.vy = 2.2 + sp * 0.08; p.tiltV = R(5, 9);
              this.toPx(p);
              onKnock?.(p, o, sp);
            } else { // shoved
              const push = (car.hw + 0.3 - Math.abs(ll)); p.x += Math.cos(car.h) * Math.sign(ll) * push; p.z -= Math.sin(car.h) * Math.sign(ll) * push;
            }
          }
        }
      }
      p.cool -= dt;
      switch (p.state) {
        case 'walk': case 'cower': {
          if (th && (th.d < 38 || tScore > 0.25)) { p.state = 'flee'; p.t = 0; p.scared = 1; p.cool = 0; this.screamQueue += th.d < 20 ? 1 : 0; this.pickFlee(p, th); break; }
          if (p.state === 'cower') { p.t -= dt; p.crouch = Math.min(1, p.crouch + dt * 4); p.speed = 0; if (p.t < 0) { p.state = 'walk'; this.pickStroll(p); } break; }
          p.crouch = Math.max(0, p.crouch - dt * 3);
          const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
          p.t -= dt;
          if (d < 0.6 || p.t < -12) { p.speed = 0; if (p.t < -2 - Math.random() * 6) { p.t = 0; this.pickStroll(p); } }
          else { p.speed = 1.15 * p.scale; p.h += wrapAngle(Math.atan2(dx, dz) - p.h) * Math.min(1, dt * 4); }
          break;
        }
        case 'flee': {
          p.t += dt; panic++;
          p.crouch = Math.max(0, p.crouch - dt * 4);
          // dive if a car is about to pass right through them
          if (th && missD < 2.6 && ttc < 0.75 && th.car.speed > 6) {
            p.state = 'dive'; p.t = 0;
            const lx = Math.cos(th.car.h), lz = -Math.sin(th.car.h), side = Math.sign(th.dx * lx + th.dz * lz) || 1;
            p.vx = lx * side * 6.5 + th.car.vx * 0.1; p.vz = lz * side * 6.5 + th.car.vz * 0.1; p.h = Math.atan2(p.vx, p.vz); p.vy = 2.2; p.tiltV = 6;
            break;
          }
          if (p.cool <= 0) this.pickFlee(p, th);
          p.speed = (th ? 5.4 : 4.2) * p.scale;
          p.h += wrapAngle(p.fh - p.h) * Math.min(1, dt * 9);
          if (!th && p.t > 3) { p.state = Math.random() < 0.45 ? 'cower' : 'walk'; p.t = R(2, 5); if (p.state === 'walk') this.pickStroll(p); }
          break;
        }
        case 'dive': {
          p.t += dt; p.speed = 0;
          if (p.t > 1.6) { p.state = 'getup'; p.t = 0; }
          break;
        }
        case 'fly': {
          p.t += dt; p.speed = 0;
          if (p.px) { this.fromPx(p); if (p.t > 0.5 && p.px.speed() < 0.7) { p.state = 'down'; p.t = 0; } }
          else if (p.y <= 0 && p.t > 0.3) { p.state = 'down'; p.t = 0; }
          break;
        }
        case 'down': { p.t += dt; if (p.px) this.fromPx(p); if (p.t > 2.6) { this.offPx(p); p.state = 'getup'; p.t = 0; } break; }
        case 'getup': {
          p.t += dt; p.tilt = Math.max(0, p.tilt - dt * 2.2); p.tiltV = 0;
          if (p.tilt <= 0) { p.state = 'flee'; p.t = 0; p.cool = 0; this.pickFlee(p, th); }
          break;
        }
      }
      // integrate
      const moving = p.state === 'walk' || p.state === 'flee';
      if (p.px) { p.vx = p.vz = 0; continue; } // PhysX has the body
      if (moving) { p.vx = Math.sin(p.h) * p.speed; p.vz = Math.cos(p.h) * p.speed; }
      else if (p.state === 'dive' || p.state === 'fly' || p.state === 'down') {
        p.vy -= 9.81 * dt; p.y += p.vy * dt;
        if (p.y < 0) { p.y = 0; p.vy = 0; const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k; }
        p.tilt = Math.min(Math.PI / 2, p.tilt + p.tiltV * dt);
      } else { p.vx *= 0.8; p.vz *= 0.8; }
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      if (c.walkable(nx, nz)) { p.x = nx; p.z = nz; }
      else if (c.walkable(nx, p.z)) { p.x = nx; if (moving) p.h = p.fh = Math.atan2(p.vx, -p.vz); }
      else if (c.walkable(p.x, nz)) { p.z = nz; if (moving) p.h = p.fh = Math.atan2(-p.vx, p.vz); }
      else { p.vx *= -0.3; p.vz *= -0.3; if (moving) { p.h += Math.PI * 0.6; p.fh = p.h; p.cool = 0.4; } }
      if (moving) p.phase += dt * (p.speed * 2.6 + 0.4);
      p.flail += dt * 14;
    }
    this.separate();
    this.panicCount = panic;
    this.draw();
  }
  // a sideways dive out of a car's path
  // NVIDIA PhysX: the knocked-over pedestrian becomes a body that tumbles, hits walls and stalls and comes to rest
  toPx(p) {
    if (!PX.ready || p.px) return;
    const sc = p.scale; _pe.set(p.tilt, p.h, 0); _pq.setFromEuler(_pe);
    _pc.set(0, 0.85 * sc, 0).applyQuaternion(_pq); _pc.x += p.x; _pc.y += p.y; _pc.z += p.z;
    const ax = Math.cos(p.h), az = -Math.sin(p.h);
    p.px = pxBox(0.22 * sc, 0.82 * sc, 0.14 * sc, 65 * sc, _pc, _pq, { x: p.vx, y: p.vy, z: p.vz }, { x: ax * p.tiltV, y: (Math.random() - 0.5) * 3, z: az * p.tiltV }, 'ped');
    if (p.px) { p.pxq = new THREE.Quaternion().copy(_pq); p.pxc = _pc.clone(); }
  }
  fromPx(p) {
    p.px.pose(_pc, p.pxq); const sc = p.scale;
    p.pxc = (p.pxc || new THREE.Vector3()).copy(_pc);
    const r = new THREE.Vector3(0, -0.85 * sc, 0).applyQuaternion(p.pxq).add(_pc);
    p.x = r.x; p.z = r.z; p.y = 0; p.vx = p.vz = p.vy = 0;
  }
  offPx(p) { // back to the old animation to get up: face down, facing the way PhysX left them
    if (!p.px) return;
    _pe.setFromQuaternion(p.pxq, 'YXZ'); p.h = _pe.y; p.tilt = Math.PI / 2; p.tiltV = 0; p.y = 0;
    pxDrop(p.px); p.px = null; p.pxq = null;
  }
  diveClear(p, car, dx, dz) {
    const lx = Math.cos(car.h), lz = -Math.sin(car.h), side = Math.sign(dx * lx + dz * lz) || (Math.random() < 0.5 ? -1 : 1);
    p.state = 'dive'; p.t = 0; p.scared = 1; p.crouch = 0;
    p.vx = lx * side * 7 + car.vx * 0.12; p.vz = lz * side * 7 + car.vz * 0.12; p.h = Math.atan2(p.vx, p.vz); p.vy = 2.4; p.tiltV = 6;
  }
  pickFlee(p, th) {
    p.cool = R(0.7, 1.9);
    if (!th) { p.fh = p.h + R(-1.2, 1.2); return; }
    const car = th.car, sp = car.speed || 1;
    const lx = Math.cos(car.h), lz = -Math.sin(car.h);
    const side = Math.sign(th.dx * lx + th.dz * lz) || 1;
    // away from the car's path, plus some panicked randomness; sometimes the wrong way
    let ax = lx * side * 1.2 + th.dx / (th.d || 1) * 0.6 + (car.vx / sp) * 0.3, az = lz * side * 1.2 + th.dz / (th.d || 1) * 0.6 + (car.vz / sp) * 0.3;
    if (th.d > 14 && Math.random() < 0.3) { ax = -ax + R(-0.5, 0.5); az = -az + R(-0.5, 0.5); } // "to and fro"
    p.fh = Math.atan2(ax, az) + R(-0.5, 0.5);
  }
  separate() {
    const P = this.p, n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i]; if (a.state === 'down' || a.state === 'fly') continue;
      for (let j = i + 1; j < n; j++) {
        const b = P[j], dx = b.x - a.x, dz = b.z - a.z;
        if (dx > 0.7 || dx < -0.7 || dz > 0.7 || dz < -0.7) continue;
        const d = Math.hypot(dx, dz); if (d < 0.6 && d > 1e-4) { const k = (0.6 - d) / d * 0.5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
      }
    }
  }
  draw() {
    const m = this.m;
    for (const p of this.p) {
      const sc = p.scale, run = p.state === 'flee', walk = p.state === 'walk' && p.speed > 0.1;
      const sw = Math.sin(p.phase), amp = run ? 0.95 : walk ? 0.45 : 0;
      const crouch = p.crouch;
      const lean = run ? 0.22 : 0;
      // root: position, facing, forward tilt (falls onto the face)
      const lie = Math.sin(p.tilt) * 0.12 * sc;
      e.set(p.tilt + lean, p.h, 0); q.setFromEuler(e);
      const bob = run ? Math.abs(Math.cos(p.phase)) * 0.06 : walk ? Math.abs(Math.cos(p.phase)) * 0.025 : 0;
      if (p.pxq) base.compose(v.set(0, -0.85 * sc, 0).applyQuaternion(p.pxq).add(p.pxc), p.pxq, s.set(sc, sc, sc)); // PhysX's pose
      else base.compose(v.set(p.x, p.y + lie + bob - crouch * 0.42 * sc, p.z), q, s.set(sc, sc, sc));
      const hip = 0.9;
      // torso (bent forward when crouching)
      part.makeRotationX(crouch * 0.7).setPosition(0, hip, 0); tmp.multiplyMatrices(base, part); m.torso.setMatrixAt(p.i, tmp);
      const hy = hip + Math.cos(crouch * 0.7) * 0.75, hz = Math.sin(crouch * 0.7) * 0.75;
      part.makeTranslation(0, hy, hz); tmp.multiplyMatrices(base, part); m.head.setMatrixAt(p.i, tmp);
      part.makeTranslation(0, hy + 0.02, hz - 0.01); tmp.multiplyMatrices(base, part); m.hair.setMatrixAt(p.i, tmp);
      // legs
      for (const k of [0, 1]) {
        const sgn = k ? 1 : -1;
        const ang = crouch > 0.01 ? -1.5 * crouch : sw * amp * sgn;
        part.makeRotationX(ang).setPosition(sgn * 0.1, hip, 0); tmp.multiplyMatrices(base, part); m.leg.setMatrixAt(p.i * 2 + k, tmp);
      }
      // arms: swing when walking, flail above the head when panicking, cover the head when cowering
      const sy = hip + Math.cos(crouch * 0.7) * 0.56, sz = Math.sin(crouch * 0.7) * 0.56;
      for (const k of [0, 1]) {
        const sgn = k ? 1 : -1;
        let ax, az;
        if (run && p.scared) { ax = Math.PI * 0.85 + Math.sin(p.flail + k * 2.1) * 0.5; az = sgn * (0.35 + Math.sin(p.flail * 0.7 + k) * 0.25); }
        else if (crouch > 0.3) { ax = Math.PI * 0.8; az = sgn * 0.9; }
        else if (p.state === 'dive' || p.state === 'down' || p.state === 'fly') { ax = Math.PI * 0.9; az = sgn * 0.3; }
        else { ax = -sw * amp * sgn * 0.8; az = sgn * 0.08; }
        e.set(-ax, 0, -az, 'XYZ'); q.setFromEuler(e); e.order = 'YXZ';
        part.compose(v.set(sgn * 0.23, sy, sz), q, s.set(1, 1, 1)); tmp.multiplyMatrices(base, part); m.arm.setMatrixAt(p.i * 2 + k, tmp);
      }
    }
    for (const k in m) m[k].instanceMatrix.needsUpdate = true;
  }
  // closest pedestrian distance to a ray segment (for the gun's safety check)
  nearRay(ox, oz, dx, dz, maxT, r = 1.1) {
    for (const p of this.p) {
      const px = p.x - ox, pz = p.z - oz, t = px * dx + pz * dz;
      if (t < 0 || t > maxT) continue;
      if (Math.hypot(px - dx * t, pz - dz * t) < r) return p;
    }
    return null;
  }
}
