// Street props drawn with instancing: parked and moving rickshaws, CNGs, fruit carts, crates,
// market stalls and tea benches. Each prop is a light 2D rigid body that cars can shove,
// spin and toss; tossed props tumble, bounce and settle upright or on their side.
import * as THREE from 'three-r187/webgpu';
import { obbHit, resolve } from './physics.js';
import { clamp, R, wrapAngle } from './util.js';
import { PX, pxBox, pxDrop } from './pxworld.js';

const TRAFFIC = { rickshaw: 22, cng: 7 };
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ'), tmpV = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0);
const TINTS = ['#1f5fa8', '#2d8a4e', '#e0752b', '#c0392b', '#e6c229', '#5a3d8a', '#178f8f', '#d9d9d9'];

export class Props {
  constructor(scene, geos, city, graph, world) {
    this.city = city; this.graph = graph; this.world = world; this.items = []; this.types = {};
    const counts = {};
    for (const s of city.propSpawns) counts[s.type] = (counts[s.type] || 0) + 1;
    for (const k in TRAFFIC) counts[k] = (counts[k] || 0) + TRAFFIC[k];
    for (const [type, n] of Object.entries(counts)) {
      const g = geos[type]; if (!g) continue;
      const meshes = g.parts.map((bk, k) => {
        const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, map: g.tex[k] || null, side: g.tex[k] ? THREE.DoubleSide : THREE.FrontSide });
        const m = new THREE.InstancedMesh(bk.geometry(), mat, n); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
      });
      let rider = null;
      if (g.rider) { rider = new THREE.InstancedMesh(g.rider.geometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 }), n); rider.castShadow = true; rider.frustumCulled = false; scene.add(rider); }
      this.types[type] = { g, meshes, rider, n: 0 };
    }
    for (const s of city.propSpawns) this.spawn(s.type, s.x, s.z, s.h, null);
    for (const [type, n] of Object.entries(TRAFFIC)) for (let k = 0; k < n; k++) this.spawn(type, 0, 0, 0, {});
    this.onHit = null; this.bellT = 0;
  }
  spawn(type, x, z, h, drive) {
    const T = this.types[type]; if (!T) return;
    const g = T.g, idx = T.n++;
    const p = {
      type, idx, x, z, h, y: 0, vx: 0, vz: 0, w: 0, vy: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0,
      hw: g.hw, hl: g.hl, hh: g.hh, mass: g.mass, invM: 1 / g.mass, invI: 1 / (g.mass * (4 * g.hl * g.hl + 4 * g.hw * g.hw) / 12),
      awake: false, rider: !!g.rider, drive: drive ? {} : null, wrecked: false, damageTaka: 0,
    };
    if (T.g.tint) { const c = new THREE.Color(TINTS[Math.floor(Math.random() * TINTS.length)]); T.meshes.forEach(m => m.setColorAt(idx, c)); }
    this.items.push(p); this.write(p);
    if (drive) this.placeTraffic(p, null);
    return p;
  }
  // put a traffic vehicle on a random lane 70–150 m from the focus point (or anywhere)
  placeTraffic(p, focus) {
    const g = this.graph;
    for (let tries = 0; tries < 40; tries++) {
      const a = g.nodes[Math.floor(Math.random() * g.nodes.length)], bId = a.nb[Math.floor(Math.random() * a.nb.length)], b = g.nodes[bId];
      const t = R(0.15, 0.85), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (focus) { const d = Math.hypot(x - focus.x, z - focus.z); if (d < 70 || d > 160) continue; }
      Object.assign(p.drive, { a: a.id, b: bId, t, speed: p.type === 'cng' ? R(6, 9) : R(2.6, 4) }); p.awake = false;
      this.unphys(p); p.x = x; p.z = z; p.vx = p.vz = p.w = p.vy = p.y = p.roll = p.pitch = p.rollV = p.pitchV = 0; p.rider = true; p.wrecked = false; p.shotHits = 0; p.fractured = false;
      this.driveTo(p, 0); return;
    }
  }
  driveTo(p, dt) {
    const g = this.graph, d = p.drive, A = g.nodes[d.a], Bn = g.nodes[d.b];
    const len = Math.hypot(Bn.x - A.x, Bn.z - A.z);
    d.t += (d.speed * dt) / len;
    if (d.t >= 1) { // pick the next street, never a U-turn unless it is a dead end
      const opts = Bn.nb.filter(n => n !== d.a); const nx = opts.length ? opts[Math.floor(Math.random() * opts.length)] : d.a;
      d.a = d.b; d.b = nx; d.t = 0; return this.driveTo(p, 0);
    }
    const dx = (Bn.x - A.x) / len, dz = (Bn.z - A.z) / len, w = g.width(A, Bn);
    const off = w / 2 - (p.type === 'cng' ? 1.9 : 1.4); // keep left (left-hand traffic)
    const tx = A.x + (Bn.x - A.x) * d.t + dz * off, tz = A.z + (Bn.z - A.z) * d.t - dx * off;
    const th = Math.atan2(dx, dz);
    // ease onto the lane line rather than teleporting after a shove
    const k = dt ? Math.min(1, dt * 3) : 1;
    p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; p.h += wrapAngle(th - p.h) * k;
  }
  // hand a prop to PhysX (NVIDIA PhysX 5): its 2D velocity, a toss and a spin; an impulse at the point a bullet struck
  take(p, imp, at) {
    if (!PX.ready) return false;
    if (!p.px) {
      tmpE.set(p.pitch, p.h, p.roll); const q = p.q ? p.q.clone() : new THREE.Quaternion().setFromEuler(tmpE);
      const c = new THREE.Vector3(0, p.hh / 2, 0).applyQuaternion(q).add(tmpV.set(p.x, p.y, p.z));
      const ch = Math.cos(p.h), sh = Math.sin(p.h); // spin: pitch about its own sideways axis, roll about its length, turn about up
      p.px = pxBox(p.hw, p.hh / 2, p.hl, p.mass, c, q, { x: p.vx, y: Math.max(p.vy, 0), z: p.vz }, { x: ch * p.pitchV + sh * p.rollV, y: p.w, z: -sh * p.pitchV + ch * p.rollV });
      if (!p.px) return false;
      p.q = q; p.awake = true;
    }
    if (imp) p.px.push(imp.x * p.mass, imp.y * p.mass, imp.z * p.mass, at);
    return true;
  }
  unphys(p) { if (p.px) pxDrop(p.px); p.px = null; p.q = null; }
  // PhysX moved it: read the pose back; once it lies still it leaves PhysX and stays as it fell
  fromPx(p) {
    const b = p.px; b.pose(tmpV, p.q);
    const r = new THREE.Vector3(0, -p.hh / 2, 0).applyQuaternion(p.q).add(tmpV);
    p.x = r.x; p.y = Math.max(0, r.y); p.z = r.z; p.vx = p.vz = p.vy = 0;
    tmpE.setFromQuaternion(p.q, 'YXZ'); p.h = tmpE.y;
    if ((b.t > 1.2 && (b.sleeping() || (b.t > 2.5 && b.speed() < 0.08))) || b.t > 10) {
      pxDrop(b); p.px = null; p.awake = false;
      if (tmpV.set(0, 1, 0).applyQuaternion(p.q).y > 0.96) { p.q = null; p.pitch = p.roll = 0; p.y = 0; } // landed on its wheels: the 2D world (and its rider's lane) takes it back
    }
  }
  write(p) {
    const T = this.types[p.type];
    if (p.q) { // posed by PhysX
      tmpM.compose(tmpV.set(p.x, p.y, p.z), p.q, ONE);
      for (const m of T.meshes) { m.setMatrixAt(p.idx, tmpM); m.instanceMatrix.needsUpdate = true; }
      if (T.rider) { if (!p.rider) tmpM.compose(tmpV.set(0, -50, 0), p.q, ZERO); T.rider.setMatrixAt(p.idx, tmpM); T.rider.instanceMatrix.needsUpdate = true; }
      return;
    }
    tmpE.set(p.pitch, p.h, p.roll); tmpQ.setFromEuler(tmpE);
    // lift by the tipped half-width so a prop lying on its side rests on the ground
    const lift = Math.abs(Math.sin(p.roll)) * p.hw * 0.9 + Math.abs(Math.sin(p.pitch)) * p.hl * 0.5;
    tmpM.compose(tmpV.set(p.x, p.y + lift, p.z), tmpQ, ONE);
    for (const m of T.meshes) { m.setMatrixAt(p.idx, tmpM); m.instanceMatrix.needsUpdate = true; }
    if (T.rider) { if (!p.rider) tmpM.compose(tmpV.set(0, -50, 0), tmpQ, ZERO); T.rider.setMatrixAt(p.idx, tmpM); T.rider.instanceMatrix.needsUpdate = true; }
  }
  // cars: list of Car bodies. Returns nothing; reports hits through this.onHit
  update(dt, cars, focus) {
    this.bellT -= dt;
    for (const p of this.items) {
      const fd = p.drive ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0;
      if (p.drive && fd > 170 && (!p.wrecked || !p.awake || p.px)) { this.placeTraffic(p, focus); this.write(p); continue; }
      if (p.px) { this.fromPx(p); this.write(p); continue; }
      if (p.drive && !p.wrecked) {
        // rickshaws ring their bells near the action
        if (p.type === 'rickshaw' && fd < 30 && this.bellT < 0 && Math.random() < dt * 0.6) { this.bellT = 1.5; this.onBell?.(p); }
        if (!p.awake) { this.driveTo(p, dt); this.collideCars(p, cars); this.write(p); continue; }
      }
      // parked: only check for cars nearby
      let near = false;
      for (const c of cars) if (Math.abs(c.x - p.x) < 7 && Math.abs(c.z - p.z) < 7) near = true;
      if (near) this.collideCars(p, cars);
      if (!p.awake) continue;
      if (p.q && this.take(p)) { this.write(p); continue; } // lying as PhysX left it: back into PhysX
      this.simulate(p, dt);
      this.write(p);
    }
  }
  collideCars(p, cars) {
    if (p.y > 1.2 || p.px) return; // in PhysX the cars push it themselves
    for (const c of cars) {
      if (Math.abs(c.x - p.x) > 6 || Math.abs(c.z - p.z) > 6) continue;
      if ((c.y || 0) > p.hh * 1.05 + p.y) continue; // the motorbike sails over it
      const hit = obbHit(c, p); if (!hit) continue;
      const before = Math.hypot(c.vx, c.vz);
      const j = resolve(c, p, hit, 0.3, 0.45);
      if (j > 50) {
        const wasDriving = p.drive && !p.wrecked;
        p.awake = true;
        const dv = j * p.invM;
        if (dv > 3) {
          p.vy = Math.min(7.5, dv * 0.32); p.rollV += R(-1, 1) * dv * 0.6; p.pitchV += R(-1, 1) * dv * 0.3;
          p.w += R(-1, 1) * dv * 0.4;
        }
        if (wasDriving) p.wrecked = true;
        if (dv > 2 || p.q) this.take(p);
        const riderOff = p.rider && dv > 2.5;
        if (riderOff) p.rider = false;
        // a hard hit slows the car a little more (the prop crumples)
        const k = clamp(1 - p.mass / (c.mass * 6), 0.85, 1); c.vx *= k; c.vz *= k;
        this.onHit?.(p, c, dv, hit, riderOff, before);
      }
    }
  }
  simulate(p, dt) {
    p.vy -= 9.81 * dt; p.y += p.vy * dt;
    const onGround = p.y <= 0;
    if (onGround) {
      p.y = 0; if (p.vy < -2.5) { p.vy *= -0.3; p.rollV *= 0.6; p.pitchV *= 0.6; } else p.vy = 0;
      const sp = Math.hypot(p.vx, p.vz), dec = 7 * dt;
      if (sp > dec) { p.vx -= p.vx / sp * dec; p.vz -= p.vz / sp * dec; } else { p.vx = 0; p.vz = 0; }
      p.w *= Math.exp(-4 * dt);
      // settle upright or on the side
      const tr = Math.abs(p.roll) > 0.9 ? Math.sign(p.roll) * Math.PI / 2 : 0;
      p.rollV += ((tr - p.roll) * 30 - p.rollV * 5) * dt; p.pitchV += ((0 - p.pitch) * 30 - p.pitchV * 5) * dt;
    }
    p.x += p.vx * dt; p.z += p.vz * dt; p.h += p.w * dt; p.roll += p.rollV * dt; p.pitch += p.pitchV * dt;
    if (p.roll > Math.PI) p.roll -= Math.PI * 2; if (p.roll < -Math.PI) p.roll += Math.PI * 2;
    // walls
    for (const b of this.world.query(p.x, p.z, 4, this._q || (this._q = []))) { const hit = obbHit(p, b); if (hit) resolve(p, b, hit, 0.2, 0.5); }
    if (onGround && Math.hypot(p.vx, p.vz) < 0.05 && Math.abs(p.rollV) + Math.abs(p.pitchV) + Math.abs(p.w) < 0.05) p.awake = false;
  }
  // nearest props for pedestrians and the camera's near-miss checks
  nearby(x, z, r, out = []) { out.length = 0; for (const p of this.items) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) out.push(p); return out; }
}
