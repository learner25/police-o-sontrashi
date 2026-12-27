// NVIDIA PhysX 5 (its WebAssembly build, physx-js-webidl) for ধাওয়া, as on every other map of the game.
// The chase keeps its own 2D car physics; PhysX takes over whatever gets thrown into the air: rickshaws, CNGs, carts,
// stalls, crates and tea benches a car smashes or bullets break, the planks and panels they burst into, pedestrians
// knocked flying, and মোচওয়ালা রাজু's body when he is shot and slumps out of the microbus. The two cars ride in it as
// kinematic boxes, so they shove what lies in the road. If PhysX cannot load, the old 2D tumbling stays in charge.
import * as THREE from 'three-r187/webgpu';

// collision groups (word0 = what I am, word1 = what I touch)
const G_STATIC = 1, G_PROP = 2, G_CAR = 4, G_PED = 8, G_RAJU = 16;
const TOUCH = { [G_STATIC]: 0xff, [G_PROP]: 0xff, [G_CAR]: G_PROP | G_PED, [G_PED]: G_STATIC | G_PROP | G_CAR | G_PED, [G_RAJU]: G_STATIC | G_PROP };
export const PX = { ready: false, failed: false, X: null, scene: null, cars: [], bodies: new Set(), acc: 0 };
let S = null;

export function pxStart(world, load) {
  if (PX.ready || PX.loading) return;
  PX.loading = true;
  load().then(X => {
    if (!X || !X.PxTopLevelFunctions) throw new Error('no PhysX');
    PX.X = X; build(world); PX.ready = true; PX.loading = false;
  }).catch(e => { console.warn('physx', e); PX.failed = true; PX.loading = false; });
}
function build(world) {
  const X = PX.X, T = X.PxTopLevelFunctions.prototype, tol = new X.PxTolerancesScale();
  const fnd = T.CreateFoundation(X.PHYSICS_VERSION, new X.PxDefaultAllocator(), new X.PxDefaultErrorCallback());
  const phys = T.CreatePhysics(X.PHYSICS_VERSION, fnd, tol);
  S = { X, T, phys, mats: {}, v: new X.PxVec3(), q: new X.PxQuat(0, 0, 0, 1),
    flags: new X.PxShapeFlags(X.PxShapeFlagEnum.eSCENE_QUERY_SHAPE | X.PxShapeFlagEnum.eSIMULATION_SHAPE) };
  const sd = new X.PxSceneDesc(tol);
  sd.set_gravity(vec(0, -9.81, 0)); sd.set_cpuDispatcher(T.DefaultCpuDispatcherCreate(0)); sd.set_filterShader(T.DefaultFilterShader());
  sd.get_flags().raise(X.PxSceneFlagEnum.eENABLE_CCD);
  PX.scene = phys.createScene(sd); X.destroy(sd);
  // the road, and every building, wall and pole as a fixed box
  fixed(1500, 0.5, 1500, 0, -0.5, 0, 0);
  for (const b of world.list) {
    const H = b.kind === 'pole' ? 4 : Math.min(b.hw, b.hl) <= 0.3 ? 1.2 : 9;
    fixed(b.hw, H / 2, b.hl, b.x, H / 2, b.z, b.h || 0);
  }
}
function vec(x, y, z) { S.v.set_x(x); S.v.set_y(y); S.v.set_z(z); return S.v; }
function tr(x, y, z, q) {
  const X = S.X, v = new X.PxVec3(x, y, z);
  S.q.set_x(q ? q.x : 0); S.q.set_y(q ? q.y : 0); S.q.set_z(q ? q.z : 0); S.q.set_w(q ? q.w : 1);
  const t = new X.PxTransform(v, S.q); X.destroy(v); return t;
}
const _yq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
function shape(hx, hy, hz, group, fr = 0.7, bo = 0.15) {
  const X = S.X, k = fr + ',' + bo, m = S.mats[k] || (S.mats[k] = S.phys.createMaterial(fr, fr * 0.85, bo));
  const g = new X.PxBoxGeometry(hx, hy, hz), sh = S.phys.createShape(g, m, true, S.flags), fd = new X.PxFilterData(group, TOUCH[group], 0, 0);
  sh.setSimulationFilterData(fd); X.destroy(g); X.destroy(fd); return sh;
}
function fixed(hx, hy, hz, x, y, z, h) {
  _yq.setFromAxisAngle(_up, h); const t = tr(x, y, z, _yq), a = S.phys.createRigidStatic(t), sh = shape(hx, hy, hz, G_STATIC, 0.8, 0);
  a.attachShape(sh); sh.release(); S.X.destroy(t); PX.scene.addActor(a);
}
// a dynamic box: centre p, rotation q (THREE.Quaternion), velocity v, spin w (plain {x,y,z})
export function pxBox(hx, hy, hz, mass, p, q, v, w, kind = 'prop') {
  if (!PX.ready) return null;
  const X = S.X, group = kind === 'ped' ? G_PED : kind === 'raju' ? G_RAJU : G_PROP;
  const t = tr(p.x, p.y, p.z, q), a = S.phys.createRigidDynamic(t), sh = shape(hx, hy, hz, group, kind === 'ped' || kind === 'raju' ? 0.9 : 0.6, kind === 'chip' ? 0.3 : 0.12);
  a.attachShape(sh); sh.release(); X.destroy(t);
  X.PxRigidBodyExt.prototype.setMassAndUpdateInertia(a, mass);
  a.setLinearDamping(0.05); a.setAngularDamping(kind === 'ped' || kind === 'raju' ? 0.6 : 0.2);
  if (kind === 'chip') a.setRigidBodyFlag(X.PxRigidBodyFlagEnum.eENABLE_CCD, true);
  PX.scene.addActor(a); a.setLinearVelocity(vec(v.x, v.y, v.z), true); a.setAngularVelocity(vec(w.x, w.y, w.z), true);
  const b = { a, t: 0, hy,
    pose(P, Q) { const g = a.getGlobalPose(), pp = g.get_p(), qq = g.get_q(); P.set(pp.get_x(), pp.get_y(), pp.get_z()); Q.set(qq.get_x(), qq.get_y(), qq.get_z(), qq.get_w()); },
    speed() { const l = a.getLinearVelocity(), r = a.getAngularVelocity(); return Math.hypot(l.get_x(), l.get_y(), l.get_z()) + Math.hypot(r.get_x(), r.get_y(), r.get_z()) * 0.3; },
    sleeping() { return a.isSleeping(); },
    push(ix, iy, iz, at) { if (at) { const w = new X.PxVec3(at.x, at.y, at.z); X.PxRigidBodyExt.prototype.addForceAtPos(a, vec(ix, iy, iz), w, X.PxForceModeEnum.eIMPULSE, true); X.destroy(w); } else a.addForce(vec(ix, iy, iz), X.PxForceModeEnum.eIMPULSE, true); },
  };
  PX.bodies.add(b); return b;
}
export function pxDrop(b) { if (!b || !PX.bodies.has(b)) return; PX.bodies.delete(b); PX.scene.removeActor(b.a); b.a.release(); }
// the two cars as kinematic boxes, moved to where the 2D physics put them
function carBox(c) {
  const t = tr(c.x, 0.8, c.z), a = S.phys.createRigidDynamic(t), sh = shape(c.hw, 0.8, c.hl, G_CAR, 0.6, 0.1);
  a.attachShape(sh); sh.release(); S.X.destroy(t);
  a.setRigidBodyFlag(S.X.PxRigidBodyFlagEnum.eKINEMATIC, true); PX.scene.addActor(a);
  return { a, c, hw: c.hw, hl: c.hl };
}
export function pxCars(cars) {
  if (!PX.ready) return;
  for (const c of cars) {
    let k = PX.cars.find(k => k.c === c);
    if (k && (k.hw !== c.hw || k.hl !== c.hl)) { PX.scene.removeActor(k.a); k.a.release(); PX.cars.splice(PX.cars.indexOf(k), 1); k = null; } // car swapped for the bike
    if (!k) PX.cars.push(k = carBox(c));
    _yq.setFromAxisAngle(_up, c.h || 0); const t = tr(c.x, (c.y || 0) + 0.8, c.z, _yq); k.a.setKinematicTarget(t); S.X.destroy(t);
  }
}
// step with the game's (slow-motion scaled) time, in fixed 1/60 s steps
export function pxStep(dt) {
  if (!PX.ready || !(dt > 0)) return;
  PX.acc = Math.min(PX.acc + dt, 0.1);
  let n = 0;
  while (PX.acc >= 1 / 240 && n < 4) { const h = Math.min(PX.acc, 1 / 60); PX.scene.simulate(h); PX.scene.fetchResults(true); PX.acc -= h; n++; }
  for (const b of PX.bodies) b.t += dt;
}
export function pxClear() { for (const b of [...PX.bodies]) pxDrop(b); }

// ── planks and panels: real boxes that burst out of what breaks, bounce on the road and fade after a while ──
const CHIP_N = 48;
export class PxChips {
  constructor(scene) {
    const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8 });
    this.m = new THREE.InstancedMesh(g, m, CHIP_N); this.m.castShadow = true; this.m.frustumCulled = false; scene.add(this.m);
    this.list = []; this.i = 0; this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.M = new THREE.Matrix4(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    for (let k = 0; k < CHIP_N; k++) { this.list.push({ b: null, s: new THREE.Vector3(), life: 0 }); this.m.setMatrixAt(k, this.M.makeScale(0, 0, 0)); this.m.setColorAt(k, this.c.set('#888')); }
  }
  // n boxes from (x,y,z), thrown along (vx,vz) and up
  burst(x, y, z, vx, vz, cols, n, power = 1) {
    if (!PX.ready) return;
    for (let k = 0; k < n; k++) {
      const o = this.list[this.i], idx = this.i; this.i = (this.i + 1) % CHIP_N;
      if (o.b) pxDrop(o.b);
      const big = Math.random() < 0.35, sx = big ? 0.5 + Math.random() * 0.5 : 0.12 + Math.random() * 0.25, sy = 0.03 + Math.random() * 0.06, sz = big ? 0.12 + Math.random() * 0.15 : 0.1 + Math.random() * 0.2;
      o.s.set(sx, sy, sz); o.life = 7 + Math.random() * 3;
      this.Q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      const sp = (2 + Math.random() * 5) * power;
      o.b = pxBox(sx / 2, sy / 2, sz / 2, 0.6 + sx * sz * 20, { x: x + (Math.random() - 0.5) * 0.8, y: y + Math.random() * 0.5, z: z + (Math.random() - 0.5) * 0.8 }, this.Q,
        { x: vx * 0.35 + (Math.random() - 0.5) * sp, y: 2 + Math.random() * 4 * power, z: vz * 0.35 + (Math.random() - 0.5) * sp }, { x: (Math.random() - 0.5) * 20, y: (Math.random() - 0.5) * 20, z: (Math.random() - 0.5) * 20 }, 'chip');
      this.m.setColorAt(idx, this.c.set(cols[k % cols.length]).multiplyScalar(0.8 + Math.random() * 0.3));
    }
    this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let any = false;
    for (let k = 0; k < CHIP_N; k++) {
      const o = this.list[k]; if (!o.b) continue; any = true;
      o.life -= dt;
      if (o.life <= 0) { pxDrop(o.b); o.b = null; this.m.setMatrixAt(k, this.M.makeScale(0, 0, 0)); continue; }
      o.b.pose(this.P, this.Q); const f = Math.min(1, o.life / 1.2);
      this.m.setMatrixAt(k, this.M.compose(this.P, this.Q, this.s.copy(o.s).multiplyScalar(f)));
    }
    if (any) this.m.instanceMatrix.needsUpdate = true;
  }
  clear() { for (let k = 0; k < CHIP_N; k++) { const o = this.list[k]; if (o.b) pxDrop(o.b); o.b = null; this.m.setMatrixAt(k, this.M.makeScale(0, 0, 0)); } this.m.instanceMatrix.needsUpdate = true; }
}
