// Visual effects: sprite particles (tyre smoke, dust, sparks, muzzle flash), tumbling debris,
// tyre skid marks on the road, bullet tracers, bullet ripples (the air bending round a bullet in
// slow motion), bullet holes with cracks, and cracked glass.
import * as THREE from 'three-r187/webgpu';
import { instancedDynamicBufferAttribute, texture, vec4, float } from 'three-r187/tsl';
import { R } from './util.js';

const S = 22;
export class Particles {
  constructor(max, map, additive) {
    this.max = max; this.n = 0; this.d = new Float32Array(max * S); this.additive = additive; this.lastN = 0;
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aSR = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.positionNode = instancedDynamicBufferAttribute(this.aPos);
    const sr = instancedDynamicBufferAttribute(this.aSR);
    m.scaleNode = sr.x; m.rotationNode = sr.y;
    const c = instancedDynamicBufferAttribute(this.aCol), t = texture(map);
    m.colorNode = vec4(c.rgb.mul(t.rgb), float(1));
    m.opacityNode = c.a.mul(t.a);
    this.mesh = new THREE.Sprite(m); this.mesh.count = max; this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2;
  }
  // pos, vel, life, size start/end, colour start/end, alpha, fade-in fraction, drag, buoyancy, spin
  emit(px, py, pz, vx, vy, vz, life, s0, s1, r0, g0, b0, r1, g1, b1, a0, fi, drag, buoy, spin) {
    if (this.n >= this.max) return;
    const o = this.n++ * S, d = this.d;
    d[o] = px; d[o + 1] = py; d[o + 2] = pz; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = 0; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = R(0, 6.28); d[o + 11] = spin;
    d[o + 12] = r0; d[o + 13] = g0; d[o + 14] = b0; d[o + 15] = r1; d[o + 16] = g1; d[o + 17] = b1;
    d[o + 18] = a0; d[o + 19] = fi; d[o + 20] = drag; d[o + 21] = buoy;
  }
  update(dt) {
    const d = this.d;
    for (let i = 0; i < this.n;) {
      const o = i * S; d[o + 6] += dt;
      if (d[o + 6] >= d[o + 7]) { this.n--; if (i !== this.n) d.copyWithin(o, this.n * S, this.n * S + S); continue; }
      const k = Math.exp(-d[o + 20] * dt);
      d[o + 3] *= k; d[o + 4] = d[o + 4] * k + d[o + 21] * dt; d[o + 5] *= k;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (d[o + 1] < 0.03 && d[o + 21] < 0) { d[o + 1] = 0.03; d[o + 4] *= -0.35; d[o + 3] *= 0.6; d[o + 5] *= 0.6; }
      d[o + 10] += d[o + 11] * dt; i++;
    }
    const P = this.aPos.array, SR = this.aSR.array, C = this.aCol.array, n = this.n;
    for (let i = 0; i < n; i++) {
      const o = i * S, t = d[o + 6] / d[o + 7], fi = d[o + 19];
      const a = (t < fi ? t / fi : (1 - t) / (1 - fi)) * d[o + 18], e = 1 - (1 - t) * (1 - t);
      P[i * 3] = d[o]; P[i * 3 + 1] = d[o + 1]; P[i * 3 + 2] = d[o + 2];
      SR[i * 2] = d[o + 8] + (d[o + 9] - d[o + 8]) * e; SR[i * 2 + 1] = d[o + 10];
      C[i * 4] = d[o + 12] + (d[o + 15] - d[o + 12]) * t; C[i * 4 + 1] = d[o + 13] + (d[o + 16] - d[o + 13]) * t;
      C[i * 4 + 2] = d[o + 14] + (d[o + 17] - d[o + 14]) * t; C[i * 4 + 3] = a;
    }
    for (let i = n; i < this.lastN; i++) { SR[i * 2] = 0; C[i * 4 + 3] = 0; }
    this.lastN = n;
    this.aPos.needsUpdate = this.aSR.needsUpdate = this.aCol.needsUpdate = true;
  }
  clear() { this.n = 0; }
}

// small solid chunks that tumble, bounce and fade (fruit, wood, glass, plaster)
class Debris {
  constructor(scene, max = 900) {
    this.max = max; this.list = [];
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardNodeMaterial({ roughness: 0.7 }), max);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, this.c);
  }
  emit(x, y, z, vx, vy, vz, size, color, life = 4) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, rx: R(0, 6), ry: R(0, 6), rz: R(0, 6), wx: R(-12, 12), wy: R(-12, 12), wz: R(-12, 12), size, color, t: 0, life });
  }
  update(dt) {
    let i = 0;
    for (const p of this.list) {
      p.t += dt; p.vy -= 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.size * 0.5) { p.y = p.size * 0.5; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; p.wx *= 0.6; p.wy *= 0.6; p.wz *= 0.6; }
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
    }
    this.list = this.list.filter(p => p.t < p.life);
    for (const p of this.list) {
      const k = p.t > p.life - 0.6 ? (p.life - p.t) / 0.6 : 1;
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(p.rx, p.ry, p.rz)), this.s.setScalar(p.size * k));
      this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.set(p.color)); i++;
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// dark rubber marks laid on the road while tyres slide
class Skids {
  constructor(scene, max = 900) {
    this.max = max; this.i = 0; this.n = 0;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardNodeMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.55, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.last = new Map();
  }
  mark(key, x, z, w, strength) {
    const prev = this.last.get(key);
    this.last.set(key, { x, z });
    if (!prev) return;
    const dx = x - prev.x, dz = z - prev.z, len = Math.hypot(dx, dz);
    if (len < 0.05 || len > 3) return;
    this.q.setFromAxisAngle(this.up, Math.atan2(dx, dz));
    this.m.compose(this.v.set((x + prev.x) / 2, 0.025, (z + prev.z) / 2), this.q, this.s.set(w * strength, 1, len + 0.05));
    this.mesh.setMatrixAt(this.i, this.m); this.i = (this.i + 1) % this.max; this.n = Math.min(this.max, this.n + 1);
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  lift(key) { this.last.delete(key); }
  clear() { this.n = 0; this.i = 0; this.mesh.count = 0; this.last.clear(); }
}

// bright streaks for gunfire
class Tracers {
  constructor(scene, max = 16) {
    const g = new THREE.CylinderGeometry(0.02, 0.02, 1, 4); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(4, 3.2, 1.6), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), max);
    this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh); this.list = []; this.max = max;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(0, 0, 1);
  }
  add(from, to) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ from: from.clone(), to: to.clone(), t: 0 }); }
  update(dt) {
    this.list = this.list.filter(t => (t.t += dt) < 0.07);
    let i = 0;
    for (const t of this.list) {
      const d = t.to.clone().sub(t.from), len = d.length();
      this.q.setFromUnitVectors(this.f, d.normalize());
      this.m.compose(t.from, this.q, this.s.set(1, 1, len)); this.mesh.setMatrixAt(i++, this.m);
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ───────── bullet ripples ─────────
// A visible slug flies from the gun to where the shot lands; the air behind it rings outward in
// rings, there is a shock ring at the muzzle and another where it lands. Speeds are in game time,
// so in slow motion the bullet crawls and its wake hangs in the air.
class Ripples {
  constructor(scene, max = 320) {
    const rg = new THREE.RingGeometry(0.8, 1, 28);
    this.ringMesh = new THREE.InstancedMesh(rg, new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), max);
    this.ringMesh.frustumCulled = false; this.ringMesh.count = 0; this.ringMesh.renderOrder = 3;
    const sg = new THREE.CylinderGeometry(0.018, 0.012, 1, 6); sg.rotateX(Math.PI / 2);
    this.slugMesh = new THREE.InstancedMesh(sg, new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(5, 3.6, 1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 32);
    this.slugMesh.frustumCulled = false; this.slugMesh.count = 0;
    scene.add(this.ringMesh, this.slugMesh);
    this.c = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(0, 0, 1); this.d = new THREE.Vector3();
    for (let i = 0; i < max; i++) this.ringMesh.setColorAt(i, this.c.setRGB(0, 0, 0));
    this.rings = []; this.shots = []; this.max = max;
  }
  ring(x, y, z, dx, dy, dz, r0, r1, life, str) {
    if (this.gate && !this.gate()) return; // effects off: no ripples outside the cams and slow motion
    if (this.rings.length >= this.max) this.rings.shift();
    this.rings.push({ x, y, z, dx, dy, dz, r0, r1, life, str, t: 0 });
  }
  // a shot from a to b; onArrive runs when the slug gets there
  shot(a, b, speed = 140, onArrive = null, warm = false) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz) || 1;
    const u = [dx / len, dy / len, dz / len];
    if (this.shots.length > 30) { const o = this.shots.shift(); o.onArrive?.(); }
    this.shots.push({ ax: a.x, ay: a.y, az: a.z, u, len, t: 0, speed, next: 0.7, onArrive, warm });
    this.ring(a.x + u[0] * 0.25, a.y + u[1] * 0.25, a.z + u[2] * 0.25, u[0], u[1], u[2], 0.05, 0.75, 0.4, 0.9);
  }
  update(dt) {
    let si = 0;
    for (const s of this.shots) {
      s.t += dt; const d = Math.min(s.len, s.t * s.speed);
      while (s.next < d) { // the wake: rings left behind along the path, a little wobble so it reads as air
        const k = s.next, w = Math.sin(k * 3.1) * 0.015;
        this.ring(s.ax + s.u[0] * k, s.ay + s.u[1] * k + w, s.az + s.u[2] * k, s.u[0], s.u[1], s.u[2], 0.03, 0.42 + Math.random() * 0.1, 0.7, 0.55);
        s.next += 0.85;
      }
      if (d >= s.len) {
        s.done = true;
        const ex = s.ax + s.u[0] * s.len, ey = s.ay + s.u[1] * s.len, ez = s.az + s.u[2] * s.len;
        this.ring(ex - s.u[0] * 0.05, ey - s.u[1] * 0.05, ez - s.u[2] * 0.05, s.u[0], s.u[1], s.u[2], 0.05, 1.3, 0.55, 1.1);
        this.ring(ex - s.u[0] * 0.05, ey - s.u[1] * 0.05, ez - s.u[2] * 0.05, s.u[0], s.u[1], s.u[2], 0.02, 0.6, 0.35, 0.8);
        s.onArrive?.();
        continue;
      }
      if (si < 32) {
        this.v.set(s.ax + s.u[0] * d, s.ay + s.u[1] * d, s.az + s.u[2] * d);
        this.q.setFromUnitVectors(this.f, this.d.set(s.u[0], s.u[1], s.u[2]));
        this.m.compose(this.v, this.q, this.s.set(1, 1, 0.55)); this.slugMesh.setMatrixAt(si++, this.m);
      }
    }
    this.shots = this.shots.filter(s => !s.done);
    this.slugMesh.count = si; this.slugMesh.instanceMatrix.needsUpdate = true;
    let i = 0;
    for (const r of this.rings) {
      r.t += dt; const k = Math.min(1, r.t / r.life);
      const e = 1 - Math.pow(1 - k, 3), rad = r.r0 + (r.r1 - r.r0) * e;
      this.q.setFromUnitVectors(this.f, this.d.set(r.dx, r.dy, r.dz));
      this.m.compose(this.v.set(r.x, r.y, r.z), this.q, this.s.set(rad, rad, rad));
      const a = r.str * Math.pow(1 - k, 1.6) * 0.5;
      this.ringMesh.setMatrixAt(i, this.m); this.ringMesh.setColorAt(i, this.c.setRGB(a * 0.85, a * 0.92, a)); i++;
    }
    this.rings = this.rings.filter(r => r.t < r.life);
    this.ringMesh.count = i; this.ringMesh.instanceMatrix.needsUpdate = true; if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
  }
  clear() { this.rings.length = 0; this.shots.length = 0; this.ringMesh.count = 0; this.slugMesh.count = 0; }
}

// ───────── bullet holes ─────────
// a dark hole with radial cracks and a chipped ring, on walls and the road (and on the cars, as children)
export function holeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 44);
  rg.addColorStop(0, 'rgba(40,36,32,0.85)'); rg.addColorStop(0.45, 'rgba(120,110,98,0.45)'); rg.addColorStop(1, 'rgba(120,110,98,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(25,22,20,0.9)'; g.lineCap = 'round';
  for (let k = 0; k < 9; k++) { // cracks that branch as they run out
    let a = (k / 9) * Math.PI * 2 + Math.random() * 0.5, x = 64, y = 64, r = 0;
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y);
    while (r < 34 + Math.random() * 24) {
      const st = 5 + Math.random() * 6; a += (Math.random() - 0.5) * 0.6; x += Math.cos(a) * st; y += Math.sin(a) * st; r += st;
      g.lineTo(x, y);
      if (Math.random() < 0.25) { g.stroke(); g.lineWidth = Math.max(0.6, g.lineWidth - 0.5); g.beginPath(); g.moveTo(x, y); const b = a + (Math.random() < 0.5 ? -0.9 : 0.9); g.lineTo(x + Math.cos(b) * 9, y + Math.sin(b) * 9); g.moveTo(x, y); }
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(8,7,6,1)'; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(70,64,58,0.9)'; g.beginPath(); g.arc(64, 64, 9, 0, Math.PI * 2); g.arc(64, 64, 6, 0, Math.PI * 2, true); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
class Holes {
  constructor(scene, max = 180) {
    this.tex = holeTexture();
    this.mat = new THREE.MeshStandardNodeMaterial({ map: this.tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mat, max);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.max = max; this.i = 0; this.n = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(0, 0, 1); this.d = new THREE.Vector3();
  }
  // a hole at x,y,z facing along the normal (nx,ny,nz)
  add(x, y, z, nx, ny, nz, size = 0.3) {
    this.q.setFromUnitVectors(this.f, this.d.set(nx, ny, nz).normalize());
    this.q.multiply(new THREE.Quaternion().setFromAxisAngle(this.f, Math.random() * 6.28));
    this.m.compose(this.v.set(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02), this.q, this.s.set(size, size, size));
    this.mesh.setMatrixAt(this.i, this.m); this.i = (this.i + 1) % this.max; this.n = Math.min(this.max, this.n + 1);
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.i = 0; this.n = 0; this.mesh.count = 0; }
}

export class FX {
  constructor(scene, T) {
    this.smoke = new Particles(2600, T.smoke, false);
    this.add = new Particles(700, T.spark, true);
    scene.add(this.smoke.mesh, this.add.mesh);
    this.debris = new Debris(scene); this.skids = new Skids(scene); this.tracers = new Tracers(scene);
    this.ripples = new Ripples(scene); this.holes = new Holes(scene);
    // pooled lights for muzzle flashes and impacts (fixed count avoids shader rebuilds)
    this.lights = [];
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffb060, 0, 18, 2); l.userData.t = 0; scene.add(l); this.lights.push(l); }
  }
  flash(x, y, z, power = 40, color = 0xffb060) {
    const l = this.lights.reduce((a, b) => (a.userData.t < b.userData.t ? a : b));
    l.position.set(x, y, z); l.color.set(color); l.userData.t = 0.08; l.userData.p = power; l.intensity = power;
  }
  tyreSmoke(x, z, vx, vz, k) {
    const g = 0.62 + R(-0.05, 0.05);
    this.smoke.emit(x + R(-0.2, 0.2), 0.25, z + R(-0.2, 0.2), vx * 0.15 + R(-0.6, 0.6), R(0.4, 1.0), vz * 0.15 + R(-0.6, 0.6), R(1.4, 2.4), 0.6, 3.2 + k, g, g, g * 0.98, g, g, g, 0.35 * k + 0.1, 0.15, 1.2, 0.25, R(-0.6, 0.6));
  }
  dust(x, y, z, n = 6, spread = 2) {
    for (let i = 0; i < n; i++) this.smoke.emit(x + R(-0.4, 0.4), y, z + R(-0.4, 0.4), R(-spread, spread), R(0.5, 2), R(-spread, spread), R(1, 2.2), 0.5, 2.6, 0.55, 0.48, 0.4, 0.5, 0.45, 0.4, 0.45, 0.1, 1.6, 0.2, R(-1, 1));
  }
  sparks(x, y, z, nx, nz, n = 14) {
    for (let i = 0; i < n; i++) this.add.emit(x, y, z, nx * R(1, 6) + R(-3, 3), R(0.5, 4), nz * R(1, 6) + R(-3, 3), R(0.2, 0.5), 0.08, 0.02, 3, 2.2, 1.2, 2, 0.5, 0.1, 1, 0.02, 1.5, -9.8, 0);
  }
  muzzle(p, dir) {
    for (let i = 0; i < 5; i++) this.add.emit(p.x + dir.x * i * 0.08, p.y + dir.y * i * 0.08, p.z + dir.z * i * 0.08, dir.x * 3, dir.y * 3, dir.z * 3, 0.05, 0.25, 0.05, 4, 2.8, 1.4, 2, 1, 0.3, 1, 0.01, 2, 0, 0);
    this.smoke.emit(p.x, p.y, p.z, dir.x * 1.5, 0.3, dir.z * 1.5, 0.8, 0.1, 0.6, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.3, 0.1, 2, 0.3, 0);
    this.flash(p.x, p.y, p.z, 25);
  }
  // a smash: chunks, glass and sparks thrown outward (slow motion makes them hang in the air)
  burst(x, y, z, vx, vz, cols, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = R(0, Math.PI * 2), sp = R(2, 7) * (0.6 + power * 0.8);
      this.debris.emit(x + R(-0.4, 0.4), y + R(-0.2, 0.6), z + R(-0.4, 0.4), vx * 0.5 + Math.sin(a) * sp, R(2.5, 7.5) * (0.7 + power * 0.5), vz * 0.5 + Math.cos(a) * sp, R(0.07, 0.26), cols[i % cols.length], R(3.5, 6));
    }
    for (let i = 0; i < Math.round(n * 0.6); i++) { // glass
      const a = R(0, Math.PI * 2), sp = R(3, 9) * (0.6 + power * 0.6);
      this.debris.emit(x + R(-0.3, 0.3), y + R(0.3, 0.9), z + R(-0.3, 0.3), vx * 0.4 + Math.sin(a) * sp, R(3, 8), vz * 0.4 + Math.cos(a) * sp, R(0.03, 0.09), i % 2 ? '#d8f0ff' : '#a9d3ea', R(2.5, 4.5));
    }
    for (let i = 0; i < Math.round(n * 0.8); i++) this.add.emit(x, y + 0.5, z, vx * 0.3 + R(-7, 7), R(1, 7), vz * 0.3 + R(-7, 7), R(0.25, 0.6), 0.09, 0.02, 3, 2.2, 1.2, 2, 0.5, 0.1, 1, 0.02, 1.2, -9.8, 0);
    this.dust(x, 0.4, z, 8, 2.8);
    this.flash(x, y + 0.6, z, 25 * power, 0xffc080);
  }
  // a bullet strike: chips of plaster, brick or metal kicked back out of the surface, with a puff of dust
  chips(x, y, z, nx, nz, cols, n = 9, glass = 0) {
    for (let i = 0; i < n; i++) {
      const sp = R(2, 6.5);
      this.debris.emit(x, y, z, nx * sp + R(-2.2, 2.2), R(0.5, 4.5), nz * sp + R(-2.2, 2.2), R(0.03, 0.11), cols[i % cols.length], R(2.5, 4.5));
    }
    for (let i = 0; i < glass; i++) this.debris.emit(x, y, z, nx * R(2, 6) + R(-3, 3), R(1, 5), nz * R(2, 6) + R(-3, 3), R(0.02, 0.06), i % 2 ? '#d8f0ff' : '#a9d3ea', R(2, 3.5));
    for (let i = 0; i < 4; i++) this.smoke.emit(x, y, z, nx * R(0.6, 2) + R(-0.4, 0.4), R(0.1, 0.8), nz * R(0.6, 2) + R(-0.4, 0.4), R(0.7, 1.4), 0.12, 1.1, 0.7, 0.64, 0.56, 0.62, 0.58, 0.52, 0.55, 0.05, 2.2, 0.15, R(-1, 1));
    this.sparks(x, y, z, nx, nz, 4);
  }
  // a heavy strike on stone, plaster or road: a cone of grit and chunks blasted out of the surface,
  // a jet of powder that blooms into a cloud and hangs in the air, and fine powder raining down
  strike(x, y, z, nx, ny, nz, cols, heavy = 1, glass = 0) {
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    // two directions across the surface
    let ax = -nz, ay = 0, az = nx; if (Math.abs(ny) > 0.9) { ax = 1; ay = 0; az = 0; }
    const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
    const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
    const cone = (spread) => { const u = R(-spread, spread), v = R(-spread, spread); return [nx + ax * u + bx * v, ny + ay * u + by * v, nz + az * u + bz * v]; };
    const pc = this._pc || (this._pc = new THREE.Color()); pc.set(cols[0]);
    const pr = Math.min(1, pc.r * 0.5 + 0.42), pg = Math.min(1, pc.g * 0.5 + 0.4), pb = Math.min(1, pc.b * 0.5 + 0.37);
    // grit: many tiny pieces, fast, in a tight cone
    for (let i = 0; i < Math.round(20 * heavy); i++) {
      const [dx, dy, dz] = cone(0.55), sp = R(4, 11);
      this.debris.emit(x, y, z, dx * sp, dy * sp + R(0.5, 2.5), dz * sp, R(0.015, 0.045), cols[i % cols.length], R(3.5, 5.5));
    }
    // chunks: fewer, bigger, slower, tumbling down
    for (let i = 0; i < Math.round(6 * heavy); i++) {
      const [dx, dy, dz] = cone(0.9), sp = R(2, 6);
      this.debris.emit(x, y, z, dx * sp, dy * sp + R(1, 3.5), dz * sp, R(0.06, 0.15), cols[(i + 1) % cols.length], R(4.5, 6.5));
    }
    for (let i = 0; i < glass; i++) { const [dx, dy, dz] = cone(0.8), sp = R(3, 8); this.debris.emit(x, y, z, dx * sp, dy * sp + R(1, 4), dz * sp, R(0.02, 0.06), i % 2 ? '#d8f0ff' : '#a9d3ea', R(2.5, 4)); }
    // powder jet: shoots out of the hole, slows quickly and blooms
    for (let i = 0; i < Math.round(12 * heavy); i++) {
      const [dx, dy, dz] = cone(0.35), sp = R(3, 9);
      this.smoke.emit(x, y, z, dx * sp, dy * sp + R(0, 0.6), dz * sp, R(2.5, 4.2), R(0.1, 0.25), R(1.1, 2.3), pr, pg, pb, pr * 0.95, pg * 0.95, pb * 0.95, 0.55, 0.04, 3.6, 0.06, R(-0.8, 0.8));
    }
    // a billow at the wall that grows and lingers
    for (let i = 0; i < Math.round(4 * heavy); i++) this.smoke.emit(x + R(-0.15, 0.15), y + R(-0.15, 0.15), z + R(-0.15, 0.15), nx * R(0.4, 1.4) + R(-0.3, 0.3), ny * R(0.4, 1.4) + R(0, 0.4), nz * R(0.4, 1.4) + R(-0.3, 0.3), R(4, 6), 0.4, R(2.2, 3.2), pr, pg, pb, pr * 0.92, pg * 0.92, pb * 0.92, 0.32, 0.08, 1.2, 0.08, R(-0.4, 0.4));
    // fine powder pouring down out of the cloud
    for (let i = 0; i < Math.round(9 * heavy); i++) { const [dx, dy, dz] = cone(0.7), sp = R(0.6, 2.4); this.smoke.emit(x, y, z, dx * sp, dy * sp + R(0, 0.8), dz * sp, R(2, 3.2), 0.07, R(0.18, 0.32), pr, pg, pb, pr, pg, pb, 0.65, 0.05, 1.4, -3, 0); }
    // a faint haze that stays after everything settles
    for (let i = 0; i < 2; i++) this.smoke.emit(x + nx * 0.6, y + ny * 0.6 + 0.2, z + nz * 0.6, R(-0.25, 0.25), R(0.05, 0.25), R(-0.25, 0.25), R(6, 8), 1.2, R(3.5, 4.5), pr, pg, pb, pr, pg, pb, 0.14, 0.15, 0.8, 0.03, R(-0.2, 0.2));
    this.sparks(x, y, z, nx, nz, 3);
    this.flash(x + nx * 0.2, y + ny * 0.2, z + nz * 0.2, 8, 0xffd9a0);
  }
  // a spent brass case flicked out of the pistol (it hangs and tumbles in slow motion, and casts a shadow)
  shell(x, y, z, rx, rz, fx, fz) {
    this.debris.emit(x, y, z, rx * R(1.8, 2.8) - fx * R(0.2, 0.6), R(1.6, 2.6), rz * R(1.8, 2.8) - fz * R(0.2, 0.6), R(0.028, 0.036), '#c89b3c', R(3, 4.5));
  }
  engineSmoke(x, y, z) { this.smoke.emit(x + R(-0.3, 0.3), y, z + R(-0.3, 0.3), R(-0.3, 0.3), R(1.2, 2.2), R(-0.3, 0.3), R(1.5, 2.5), 0.5, 3, 0.12, 0.12, 0.12, 0.3, 0.3, 0.3, 0.55, 0.1, 0.8, 0.4, R(-0.5, 0.5)); }
  update(dt) {
    this.smoke.update(dt); this.add.update(dt); this.debris.update(dt); this.tracers.update(dt); this.ripples.update(dt);
    for (const l of this.lights) if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = Math.max(0, l.userData.t / 0.08) * l.userData.p; } else l.intensity = 0;
  }
  clear() { this.smoke.clear(); this.add.clear(); this.debris.list.length = 0; this.skids.clear(); this.ripples.clear(); this.holes.clear(); }
}
