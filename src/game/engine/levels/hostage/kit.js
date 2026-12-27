import '../shahbag/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, V, angDiff, bn, clamp, gauss, irand, rand } from '../../core/util.js';
import { camera, scene } from '../../core/renderer.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, level, levelId, pickR, seeded, solid, solids } from '../builder.js';
import { BNF, ctex, stdc } from '../../world/dhakaTextures.js';
import { PIGEON, _pgT, pigeonFlap, pigeonGeo, pigeonSteer, scarePigeons, updatePigeons } from '../roof/kit.js';
import { MIS, misHide, misUI } from '../train/mission.js';
import { PXS, pxSlow, pxpGround } from '../physx/kit.js';
import { LEVELS } from '../index.js';
import { OFF, findPath, freeAt, nearestFree, rebuildGrid } from '../../ai/navgrid.js';
import { SFX } from '../street/metro.js';
import pxWasmUrl from 'physx-js-webidl/physx-js-webidl.wasm?url'; // PhysX's WebAssembly file, served from the build
import { burst, decalI, decals } from '../../fx/effects.js';
import { _tc, chunks, shards, shotPower, spawnBit } from '../../physics/debris.js';
import { spawnDust } from '../../fx/wind.js';
import { ENV_SRC } from '../depot/oil.js';
import { WEAPONS } from '../../weapons/models.js';
import { after } from '../../weapons/shells.js';
import { KC, _up } from '../../cams/bulletCam.js';
import { TK_MAX } from '../../weapons/knife.js';
import { DIFF, G, P, W, bots, diff, toast } from '../../game/state.js';
import { CIV_NAMES, _cw, aimBone, civs, shout } from '../../actors/civilians.js';
import { PM } from '../../actors/playerBody.js';
import { damage } from '../../game/combat.js';
import { fillAmmo, flashHit, keys } from '../../game/player.js';
import { setupRound, showBanner } from '../../game/rounds.js';
import { SM, startSlowmo } from '../../game/slowmo.js';

/* ==== Hostage levels kit (১২ রথ in a church, ১৩ চেতনা in a mosque) ====
   A hostage rescue in three stages on each map, shot like a John Woo film: dual pistols in hand, a dive (F) that drops the world
   into slow motion, doves bursting up when the shooting starts, and the hall's fittings (chandeliers, fans, lamps, pews, clocks,
   speakers, windows, gallery railings) breaking apart and tumbling under NVIDIA PhysX (Rapier if PhysX cannot load). Holy books, the altar and its cross, the mihrab and the
   pulpit are never damaged: they carry no collision of their own and the walls behind them take no marks. The gunmen are the
   game's usual gang; they belong to no faith. */

/* ---- physics for broken fittings and bodies: NVIDIA PhysX 5 (its WebAssembly build, physx-js-webidl), loaded the first time a
   hostage map is built. If PhysX cannot load, Rapier takes over; if neither can, a small built-in fallback runs. Both engines sit
   behind the same few calls (a world of fixed boxes, dynamic boxes, step, remove), so the rest of the kit does not care which ---- */
const RAP = { mod: null, kind: '', loading: false, failed: false, world: null, gen: -1, pxs: null };
// (the single-page version loads PhysX and Rapier from a CDN; here they are npm packages, each in its own chunk, fetched on first use)
function rapLoad() {
  if (RAP.mod || RAP.loading || RAP.failed) return;
  RAP.loading = true;
  const rapier = () => (globalThis.__RAPIER ? Promise.resolve(globalThis.__RAPIER) : import('@dimforge/rapier3d-compat'))
    .then(async m => { const R = m.init ? m : m.default; await R.init(); RAP.mod = R; RAP.kind = 'rapier'; RAP.loading = false; });
  const physx = globalThis.__PHYSX ? Promise.resolve(globalThis.__PHYSX)
    : import('physx-js-webidl').then(m => m.default({ locateFile: () => pxWasmUrl }));
  physx.then(X => { if (!X || !X.PxTopLevelFunctions) throw new Error('no PhysX'); RAP.mod = X; RAP.kind = 'physx'; RAP.loading = false; })
    .catch(e => { console.warn('physx', e); return rapier(); })
    .catch(e => { console.warn('rapier', e); RAP.failed = true; RAP.loading = false; });
}
// PhysX behind Rapier's names: a body answers translation(), rotation(), linvel(), setTranslation(), applyImpulse()
class PxBody {
  constructor(a, S) { this.a = a; this.S = S; }
  translation() { const p = this.a.getGlobalPose().get_p(); return { x: p.get_x(), y: p.get_y(), z: p.get_z() }; }
  rotation() { const q = this.a.getGlobalPose().get_q(); return { x: q.get_x(), y: q.get_y(), z: q.get_z(), w: q.get_w() }; }
  linvel() { const v = this.a.getLinearVelocity(); return { x: v.get_x(), y: v.get_y(), z: v.get_z() }; }
  setTranslation(t) { const S = this.S, q = this.a.getGlobalPose().get_q(), tr = S.tr(t.x, t.y, t.z, { x: q.get_x(), y: q.get_y(), z: q.get_z(), w: q.get_w() }); this.a.setGlobalPose(tr, true); S.X.destroy(tr); }
  applyImpulse(i) { const v = this.S.vec(i.x, i.y, i.z); this.a.addForce(v, this.S.X.PxForceModeEnum.eIMPULSE, true); }
}
function pxSDK() {
  if (RAP.pxs) return RAP.pxs;
  const X = RAP.mod, T = X.PxTopLevelFunctions.prototype, tol = new X.PxTolerancesScale();
  const fnd = T.CreateFoundation(X.PHYSICS_VERSION, new X.PxDefaultAllocator(), new X.PxDefaultErrorCallback());
  const S = RAP.pxs = { X, T, tol, phys: T.CreatePhysics(X.PHYSICS_VERSION, fnd, tol), disp: T.DefaultCpuDispatcherCreate(0), mats: {},
    flags: new X.PxShapeFlags(X.PxShapeFlagEnum.eSCENE_QUERY_SHAPE | X.PxShapeFlagEnum.eSIMULATION_SHAPE), fd: new X.PxFilterData(1, 1, 0, 0), v: new X.PxVec3(), q: new X.PxQuat(0, 0, 0, 1) };
  S.vec = (x, y, z) => { S.v.set_x(x); S.v.set_y(y); S.v.set_z(z); return S.v; };
  S.tr = (x, y, z, q) => { const v = new X.PxVec3(x, y, z); if (q) { S.q.set_x(q.x); S.q.set_y(q.y); S.q.set_z(q.z); S.q.set_w(q.w); } else { S.q.set_x(0); S.q.set_y(0); S.q.set_z(0); S.q.set_w(1); } const t = new X.PxTransform(v, S.q); X.destroy(v); return t; };
  S.mat = (fr, bo) => { const k = fr + ',' + bo; return S.mats[k] || (S.mats[k] = S.phys.createMaterial(fr, fr * .85, bo)); };
  S.shape = (hx, hy, hz, fr, bo) => { const g = new X.PxBoxGeometry(hx, hy, hz), sh = S.phys.createShape(g, S.mat(fr, bo), true, S.flags); sh.setSimulationFilterData(S.fd); X.destroy(g); return sh; };
  return S;
}
function pxWorld() {
  const S = pxSDK(), X = S.X, sd = new X.PxSceneDesc(S.tol);
  sd.set_gravity(S.vec(0, -9.81, 0)); sd.set_cpuDispatcher(S.disp); sd.set_filterShader(S.T.DefaultFilterShader()); sd.get_flags().raise(X.PxSceneFlagEnum.eENABLE_CCD);
  const scene = S.phys.createScene(sd), actors = new Set(); X.destroy(sd);
  const add = a => { scene.addActor(a); actors.add(a); return a; }, drop = a => { if (actors.delete(a)) { scene.removeActor(a); a.release(); } };
  return {
    kind: 'physx', timestep: 1 / 60,
    fixed(hx, hy, hz, x, y, z, fr = .7) { const t = S.tr(x, y, z), a = S.phys.createRigidStatic(t), sh = S.shape(hx, hy, hz, fr, 0); a.attachShape(sh); sh.release(); X.destroy(t); return add(a); },
    body(d) {
      const o = d.o, q = o.quaternion, t = S.tr(o.position.x, o.position.y, o.position.z, q), a = S.phys.createRigidDynamic(t), sh = S.shape(d.hx, d.hy, d.hz, .65, d.bounce);
      a.attachShape(sh); sh.release(); X.destroy(t);
      X.PxRigidBodyExt.prototype.setMassAndUpdateInertia(a, d.mass);
      a.setLinearDamping(.05); a.setAngularDamping(.25); if (d.small) a.setRigidBodyFlag(X.PxRigidBodyFlagEnum.eENABLE_CCD, true);
      add(a); a.setLinearVelocity(S.vec(d.v.x, d.v.y, d.v.z), true); a.setAngularVelocity(S.vec(d.w.x, d.w.y, d.w.z), true);
      return new PxBody(a, S);
    },
    step() { scene.simulate(this.timestep); scene.fetchResults(true); },
    removeRigidBody(b) { drop(b.a); },
    removeCollider(a) { drop(a); },
    free() { for (const a of actors) { scene.removeActor(a); a.release(); } actors.clear(); scene.release(); },
  };
}
// the world for this build of the map: the floor, and every wall, column, gallery and pew as a fixed box
function rapWorld() {
  if (!RAP.mod) return null;
  if (RAP.world && RAP.gen === BRK.gen) return RAP.world;
  if (RAP.world) { try { RAP.world.free(); } catch { } RAP.world = null; }
  const px = RAP.kind === 'physx', R = RAP.mod, w = px ? pxWorld() : new R.World({ x: 0, y: -9.81, z: 0 });
  const fix = (hx, hy, hz, x, y, z, fr) => px ? w.fixed(hx, hy, hz, x, y, z, fr) : w.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(fr));
  pxpGround(fix);
  for (const b of solids) {
    if (b.ghost || b.wreck || (b.brk && !b.brk.keep)) continue;
    const hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, hz = (b.max.z - b.min.z) / 2;
    if (hx < .03 || hy < .03 || hz < .03) continue;
    const c = fix(hx, hy, hz, b.min.x + hx, b.min.y + hy, b.min.z + hz, .7);
    if (b.brk) b.brk.col = c;
    b.pxc = c;
  }
  RAP.world = w; RAP.gen = BRK.gen;
  for (const d of BRK.dyn) { d.body = null; rapBody(d); }
  return w;
}
function rapBody(d) {
  const R = RAP.mod, w = RAP.world; if (!R || !w || d.body) return;
  if (RAP.kind === 'physx') { d.body = w.body(d); return; }
  const o = d.o, q = o.quaternion;
  const bd = R.RigidBodyDesc.dynamic().setTranslation(o.position.x, o.position.y, o.position.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    .setLinvel(d.v.x, d.v.y, d.v.z).setAngvel({ x: d.w.x, y: d.w.y, z: d.w.z }).setLinearDamping(.05).setAngularDamping(.25);
  if (d.small) bd.setCcdEnabled(true);
  d.body = w.createRigidBody(bd);
  const vol = 8 * d.hx * d.hy * d.hz;
  w.createCollider(R.ColliderDesc.cuboid(d.hx, d.hy, d.hz).setDensity(d.mass / vol).setRestitution(d.bounce).setFriction(.65), d.body);
}

/* ---- breakable fittings ---- */
const BRK = { list: [], dyn: [], gen: 0, lights: [] };
const _bq = new THREE.Quaternion(), _bv = V(), _bw = V();
function brkClear() {
  for (const d of BRK.dyn) if (d.own && d.o.parent) d.o.parent.remove(d.o);
  BRK.dyn.length = 0; BRK.list.length = 0; BRK.lights.length = 0; BRK.gen++;
  if (RAP.world) { try { RAP.world.free(); } catch { } RAP.world = null; }
  rapLoad();
}
// g: a group built round its own centre (the centre of its box). o: where it stands and how it breaks
function brkProp(g, o) {
  g.position.set(o.x, o.y, o.z); g.rotation.y = o.ry || 0; level.add(g); g.updateMatrixWorld(true);
  g.traverse(c => { if (c.isMesh) { c.castShadow = o.shadow !== false; c.receiveShadow = true; } });
  const [w, h, d] = o.size, q = Math.abs(Math.round((o.ry || 0) / (Math.PI / 2))) % 2 === 1;
  const p = { g, kind: o.kind, hp: o.hp || 3, hp0: o.hp || 3, hang: !!o.hang, mass: o.mass || 4, size: o.size, frag: o.frag || null, light: o.light || null, bulbs: o.bulbs || null,
    spin: o.spin || 0, blades: o.blades || null, pos0: g.position.clone(), q0: g.quaternion.clone(), state: 0, sw: V(), sa: V(), keep: !!o.keep, crush: !!o.crush, src: null,
    back: o.back || null, sol: null, s0: null, col: null, flick: 0, glass: !!o.glass, metal: !!o.metal, name: o.name || '' };
  if (o.solid !== false) {
    const b = solid(o.x, o.z, q ? d : w, q ? w : d, h, o.y - h / 2, o.m || (o.metal ? 'c-fit' : 'crate'));
    b.brk = p; b.mat = o.mat || null; p.sol = b; p.s0 = [b.min.clone(), b.max.clone()];
    if (o.nomark) b.nomark = true;
  }
  if (p.light) { p.li0 = p.light.intensity; BRK.lights.push(p); }
  BRK.list.push(p); return p;
}
// something loose in the world: o is a mesh or group already in the level, half sizes hx hy hz
function brkDyn(o, hx, hy, hz, mass, v, w, opt = {}) {
  if (BRK.dyn.length > 140) { // the oldest piece goes
    const k = BRK.dyn.findIndex(d => !d.heavy && !d.rd); const d = BRK.dyn.splice(k < 0 ? 0 : k, 1)[0];
    if (d.body && RAP.world) try { RAP.world.removeRigidBody(d.body); } catch { }
    if (d.own && d.o.parent) d.o.parent.remove(d.o); else d.o.visible = false;
  }
  const d = { o, hx, hy, hz, mass, v: v.clone(), w: w.clone(), body: null, life: 0, own: !!opt.own, heavy: !!opt.heavy, small: !!opt.small, bounce: opt.bounce ?? .2, p: opt.p || null, rd: opt.rd || null, hit: new Set(), snd: 0, rest: 0, fade: opt.fade || 0 };
  BRK.dyn.push(d);
  if (RAP.mod && rapWorld()) rapBody(d);
  return d;
}
// a world copy of a child mesh, so it can fly off on its own
function brkDetach(m) {
  m.updateMatrixWorld(true);
  const c = new THREE.Mesh(m.geometry, m.material); m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
  c.castShadow = true; level.add(c); m.visible = false; return c;
}
function brkFrags(at, n, mats, s, dir, pw, spread = 1) {
  for (let i = 0; i < n; i++) {
    const a = rand(.4, 1) * s, b = rand(.15, .6) * s, c = rand(.3, 1) * s;
    const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mats[i % mats.length]);
    m.position.set(at.x + gauss() * .1 * spread, at.y + gauss() * .08, at.z + gauss() * .1 * spread); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); m.castShadow = true; level.add(m);
    _bv.copy(dir).multiplyScalar(rand(.5, 2.4) * pw).add(V(gauss() * 1.6, rand(.5, 3), gauss() * 1.6));
    brkDyn(m, a / 2, b / 2, c / 2, .08 + a * b * c * 400, _bv, _bw.set(gauss() * 9, gauss() * 9, gauss() * 9), { own: true, small: true, bounce: .3, fade: 1 });
  }
}
// a bullet hole in a fitting rides along with it when it falls
function brkHitDecal(hit, dir, w, src) {
  const p = hit.box && hit.box !== 'floor' && hit.box.brk;
  if (p) for (let k = 1; k <= 2; k++) { const d = decals[(decalI - k + decals.length * 4) % decals.length]; if (d && d.visible && d.parent === scene && d.position.distanceTo(hit.p) < .12) { p.g.updateMatrixWorld(true); p.g.attach(d); } }
  brkImpact(hit, dir, w, src);
}
function brkImpact(hit, dir, w, src) {
  const p = hit.box && hit.box !== 'floor' && hit.box.brk; if (!p || p.state === 2) return;
  const pw = shotPower(w); p.hp -= pw; p.src = src && src.team !== undefined ? src : p.src;
  dir = dir || hit.n.clone().negate();
  if (p.hang) { p.sa.x += dir.z * pw * 1.6 / Math.sqrt(p.mass); p.sa.z -= dir.x * pw * 1.6 / Math.sqrt(p.mass); }
  if (p.metal) burst(hit.p, 8, 'spark', hit.n, 4.5);
  if (p.glass && Math.random() < .7) { SFX.crack(hit.p); for (let i = 0; i < 6; i++) { const s = rand(.012, .03); spawnBit(shards, hit.p, V(dir.x * rand(.5, 2) + gauss(), rand(.2, 1.4), dir.z * rand(.5, 2) + gauss()), s, s, 1, _tc.set(0xfff4dc), rand(5, 8)); } }
  if (p.kind === 'pew') return pewHit(p, hit, dir, pw);
  if (p.kind === 'rail') { if (p.hp <= 0) brkScatter(p, hit.p, dir, pw); else { SFX.thump(hit.p, .25); for (let i = 0; i < 4; i++) spawnBit(chunks, hit.p, V(gauss() + dir.x * 2, rand(.5, 2), gauss() + dir.z * 2), .03, .02, .12, _tc.setHex(0x5a3820), rand(8, 12), null); } return; }
  if (p.hp <= 0) brkBreak(p, hit.p, dir, pw);
}
function brkRemoveSolid(p) {
  if (!p.sol) return; const i = solids.indexOf(p.sol); if (i >= 0) solids.splice(i, 1); const j = PXS.indexOf(p.sol); if (j >= 0) PXS.splice(j, 1);
  if (p.col && RAP.world) { try { RAP.world.removeCollider(p.col, false); } catch { } p.col = null; }
}
function brkBreak(p, at, dir, pw) {
  p.state = 2; brkRemoveSolid(p); pxSlow(p, at || p.g.position.clone());
  if (p.light) p.flick = .45;
  const g = p.g; g.updateMatrixWorld(true);
  const [w, h, d] = p.size;
  if (p.frag) { // shatters: the fitting is gone, its pieces fly
    g.visible = false;
    brkFrags(at || g.position, p.frag.n, p.frag.mats, p.frag.s, dir, pw, p.frag.spread || 1);
    if (p.glass) SFX.glass(g.position); else SFX.thump(g.position, .5);
    if (p.frag.keep) { const c = brkDetach(p.frag.keep); brkDyn(c, p.frag.half[0], p.frag.half[1], p.frag.half[2], p.mass * .5, dir.clone().multiplyScalar(pw), V(gauss() * 4, gauss() * 4, gauss() * 4), { own: true }); }
    return;
  }
  if (p.hang) { // the chain or the bracket goes: it drops, still swinging
    burst(V(g.position.x, g.position.y + h / 2, g.position.z), 10, 'spark', V(0, -1, 0), 3);
    SFX.ping(g.position); if (p.glass) setTimeout(() => SFX.glass(g.position), 120);
    const v = dir.clone().multiplyScalar(pw * .6 / Math.sqrt(p.mass)); v.y = -.4;
    const dd = brkDyn(g, w / 2, h / 2, d / 2, p.mass, v, V(p.sa.z * 2 + gauss() * .5, p.spin ? p.spin * .6 : gauss() * .6, -p.sa.x * 2 + gauss() * .5), { heavy: p.crush, p, bounce: .15 });
    dd.glassy = p.glass; return;
  }
  // knocked over and sent flying
  const v = dir.clone().multiplyScalar(pw * 2.2 / Math.sqrt(p.mass)); v.y += rand(.6, 1.8);
  brkDyn(g, w / 2, h / 2, d / 2, p.mass, v, V(gauss() * 3, gauss() * 2, gauss() * 3), { p });
  SFX.thump(g.position, .45);
}
// pews: the backrest is shot off first (the pew stays as low cover), then the seat splits in two
function pewHit(p, hit, dir, pw) {
  const L = p.size[0];
  if (p.back && p.back.visible && p.hp <= p.hp0 * .55) {
    const c = brkDetach(p.back);
    brkDyn(c, L / 2 - .02, .2, .03, 9, dir.clone().multiplyScalar(pw * 1.3).add(V(0, 1.6, 0)), V(gauss() * 2, gauss() * 1, gauss() * 2), { own: true, bounce: .25 });
    for (let i = 0; i < 8; i++) spawnBit(chunks, hit.p, V(gauss() * 1.5 + dir.x * 2, rand(1, 3), gauss() * 1.5 + dir.z * 2), .04, .03, .16, _tc.setHex(0x6b4426), rand(8, 12), null);
    SFX.thump(hit.p, .6);
    if (p.sol) { p.sol.max.y = p.sol.min.y + .52; if (p.col && RAP.world) { try { RAP.world.removeCollider(p.col, false); } catch { } p.col = null; BRK.gen++; } }
  }
  if (p.hp > 0) return;
  p.state = 2; brkRemoveSolid(p); BRK.gen++; pxSlow(p, hit.p);
  const g = p.g; g.updateMatrixWorld(true);
  const kids = g.children.filter(c => c.isMesh && c.visible && c !== p.back);
  for (const k of kids) {
    const c = brkDetach(k); const bb = new THREE.Box3().setFromBufferAttribute(k.geometry.attributes.position); const sz = bb.getSize(V());
    brkDyn(c, Math.max(.03, sz.x / 2), Math.max(.03, sz.y / 2), Math.max(.03, sz.z / 2), 5, dir.clone().multiplyScalar(pw * 1.5).add(V(gauss(), rand(1.5, 3), gauss())), V(gauss() * 3, gauss() * 3, gauss() * 3), { own: true, bounce: .25 });
  }
  for (let i = 0; i < 14; i++) spawnBit(chunks, hit.p, V(gauss() * 2 + dir.x * 2, rand(1, 3.5), gauss() * 2 + dir.z * 2), .05, .03, .2, _tc.setHex(0x6b4426), rand(8, 12), null);
  SFX.thump(hit.p, .9);
}
function brkReset() {
  for (const d of BRK.dyn) { if (d.own) { if (d.o.parent) d.o.parent.remove(d.o); } }
  BRK.dyn.length = 0;
  for (const p of BRK.list) {
    p.g.visible = true; p.g.position.copy(p.pos0); p.g.quaternion.copy(p.q0); if (p.g.parent !== level) level.add(p.g);
    p.g.traverse(c => { c.visible = true; }); p.hp = p.hp0; p.state = 0; p.sw.set(0, 0, 0); p.sa.set(0, 0, 0); p.src = null; p.flick = 0;
    if (p.sol) { p.sol.min.copy(p.s0[0]); p.sol.max.copy(p.s0[1]); const into = p.sol.soft ? PXS : solids; if (!into.includes(p.sol)) into.push(p.sol); }
    if (p.light) p.light.intensity = p.li0;
    if (p.bulbs) p.bulbs.emissiveIntensity = p.bulbs.ei0 ?? p.bulbs.emissiveIntensity;
  }
  BRK.gen++;
}
const _bm = new THREE.Matrix4();
function brkTick(dt) {
  // fans turn, hanging things swing back to rest, broken lights flicker out
  for (const p of BRK.list) {
    if (p.state === 2) {
      if (p.flick > 0) { p.flick -= dt; const on = p.flick > 0 && Math.random() < .45; if (p.light) p.light.intensity = on ? p.li0 * rand(.3, 1.2) : 0; if (p.bulbs) p.bulbs.emissiveIntensity = on ? 2 : 0; }
      continue;
    }
    if (p.blades) p.blades.rotation.y += dt * p.spin;
    if (p.hang && (p.sa.lengthSq() > 1e-6 || p.sw.lengthSq() > 1e-6)) {
      p.sa.x += -p.sw.x * 14 * dt - p.sa.x * 1.4 * dt; p.sa.z += -p.sw.z * 14 * dt - p.sa.z * 1.4 * dt;
      p.sw.x = clamp(p.sw.x + p.sa.x * dt, -.5, .5); p.sw.z = clamp(p.sw.z + p.sa.z * dt, -.5, .5);
      p.g.rotation.set(p.sw.x, (p.q0 && p.g.rotation.y) || 0, p.sw.z);
    }
  }
  if (!BRK.dyn.length || !dt) return;
  const h = Math.min(dt, 1 / 20);
  if (RAP.mod && rapWorld()) {
    const w = RAP.world, n = h > 1 / 45 ? 2 : 1; w.timestep = h / n;
    for (let i = 0; i < n; i++) w.step();
    for (const d of BRK.dyn) { if (!d.body) rapBody(d); const t = d.body.translation(), r = d.body.rotation(), lv = d.body.linvel(); d.o.position.set(t.x, t.y, t.z); d.o.quaternion.set(r.x, r.y, r.z, r.w); d.v.set(lv.x, lv.y, lv.z); }
  } else { // fallback: falling boxes that bounce on the floor and slide to a stop
    for (const d of BRK.dyn) {
      d.v.y -= 9.81 * h; d.o.position.addScaledVector(d.v, h);
      const r = Math.min(d.hx, d.hy, d.hz) * .6 + Math.max(d.hx, d.hy, d.hz) * .4;
      if (d.o.position.y < r) { d.o.position.y = r; if (d.v.y < 0) d.v.y *= -d.bounce; d.v.x *= .82; d.v.z *= .82; d.w.multiplyScalar(.8); }
      if (d.w.lengthSq() > 1e-4) { _bq.setFromAxisAngle(_bw.copy(d.w).normalize(), d.w.length() * h); d.o.quaternion.premultiply(_bq); }
    }
  }
  for (let k = BRK.dyn.length - 1; k >= 0; k--) {
    const d = BRK.dyn[k]; d.life += dt;
    // a heavy thing coming down on a gunman flattens him; the one who shot it down gets the kill
    if (d.heavy && d.v.y < -2.5 && d.o.position.y < 2.2) for (const b of bots) {
      if (!b.alive || b.team !== 1 || d.hit.has(b)) continue;
      if (Math.hypot(b.pos.x - d.o.position.x, b.pos.z - d.o.position.z) < Math.max(d.hx, d.hz) + .45) { d.hit.add(b); damage(b, 400, (d.p && d.p.src) || ENV_SRC, 'head', d.p && d.p.name || 'ভেঙে পড়ল'); }
    }
    // landing sounds
    if (d.v.y < -3) d.snd = 1;
    else if (d.snd && Math.abs(d.v.y) < 1) { d.snd = 0; if (d.heavy || d.rd) brkSmashNear(d.o.position, d.rd ? 1 : 1.4, d.rd ? 8 : 14); if (d.glassy) { SFX.glass(d.o.position); d.glassy = false; brkFrags(d.o.position, 10, [hosMats().crystal], .1, V(0, 1, 0), 1.2, 2); } else if (d.heavy || d.mass > 3) { SFX.thump(d.o.position, clamp(d.mass / 30, .3, 1)); burst(d.o.position.clone().setY(.05), 5, 'dust', V(0, 1, 0), 1.4); } }
    if (d.fade && d.life > 9) { // small pieces sink away after a while
      d.o.position.y -= dt * .05; if (d.body) d.body.setTranslation({ x: d.o.position.x, y: d.o.position.y, z: d.o.position.z }, false);
      if (d.life > 12) { if (d.body && RAP.world) try { RAP.world.removeRigidBody(d.body); } catch { } if (d.own && d.o.parent) d.o.parent.remove(d.o); BRK.dyn.splice(k, 1); }
    }
    if (d.rd) { const b = d.rd; if (b.alive || b.rdD !== d) continue; b.root.quaternion.copy(d.o.quaternion); b.root.position.copy(_bw.set(0, -.92, 0).applyQuaternion(d.o.quaternion).add(d.o.position)); }
  }
}
// a breakable that comes apart into all its pieces (a gallery railing: the balusters and rails fly)
function brkScatter(p, at, dir, pw) {
  if (p.state === 2) return; p.state = 2; brkRemoveSolid(p); pxSlow(p, at);
  const g = p.g; g.updateMatrixWorld(true);
  for (const k of g.children.filter(c => c.isMesh && c.visible)) {
    const c = brkDetach(k), bb = new THREE.Box3().setFromBufferAttribute(k.geometry.attributes.position), sz = bb.getSize(V());
    brkDyn(c, Math.max(.025, sz.x / 2), Math.max(.025, sz.y / 2), Math.max(.025, sz.z / 2), Math.max(.4, sz.x * sz.y * sz.z * 600), dir.clone().multiplyScalar(pw * rand(.8, 1.8)).add(V(gauss() * .8, rand(.6, 2.2), gauss() * .8)), V(gauss() * 5, gauss() * 5, gauss() * 5), { own: true, bounce: .3 });
  }
  for (let i = 0; i < 12; i++) spawnBit(chunks, at, V(gauss() * 1.5 + dir.x * 2.5, rand(.8, 3), gauss() * 1.5 + dir.z * 2.5), .04, .025, .16, _tc.setHex(0x5a3820), rand(8, 12), null);
  SFX.thump(at, .8);
}
// something heavy lands: pews under it split, chairs and stands go over
function brkSmashNear(at, r, pw) {
  const dir = V(gauss(), 0, gauss()).normalize();
  for (const p of BRK.list) {
    if (p.state === 2 || !p.sol || p.sol.max.y < at.y - 1.6 || p.sol.min.y > at.y + .6) continue;
    const cx = clamp(at.x, p.sol.min.x, p.sol.max.x), cz = clamp(at.z, p.sol.min.z, p.sol.max.z);
    if ((at.x - cx) ** 2 + (at.z - cz) ** 2 > r * r) continue;
    if (p.kind === 'pew') { p.hp -= pw; pewHit(p, { p: at.clone() }, dir, 2); }
    else if (p.kind === 'rail') brkScatter(p, at.clone(), dir, 2);
    else if (!p.hang) { p.hp = 0; brkBreak(p, at.clone(), dir, 2); }
  }
}
// a bullet that lands next to a loose piece knocks it about (the round itself only hits walls and fittings)
function brkKick(at, dir, pw) {
  for (const d of BRK.dyn) {
    if (d.rd) continue;
    const r = Math.max(d.hx, d.hy, d.hz) + .3; if (d.o.position.distanceToSquared(at) > r * r) continue;
    const k = Math.min(pw * 1.4, 5);
    if (d.body) d.body.applyImpulse({ x: dir.x * k * d.mass, y: (.6 + Math.random()) * d.mass, z: dir.z * k * d.mass }, true);
    else { d.v.addScaledVector(dir, k); d.v.y += 1.2; }
  }
}
// chips off a wall or a column that bounce on the floor (PhysX), and loose pieces kicked by the shot
function hosChips(hit, dir, w) {
  if (!hit || !hit.p) return;
  if (dir) brkKick(hit.p, dir, shotPower(w));
  const b = hit.box; if (!b || b === 'floor' || b.brk || b.nomark || b.ghost) return;
  if (Math.random() > .4 || BRK.dyn.length > 105) return;
  const at = hit.p.clone().addScaledVector(hit.n, .04);
  brkFrags(at, Math.random() < .5 ? 1 : 2, [b.mat && b.mat.isMaterial ? b.mat : hosMats().plaster], .05, hit.n, .7, .5);
}
// a dead gunman goes down as a rigid body, thrown away from whoever shot him; off a gallery he goes over the rail
function hosRagdoll(b) {
  const src = b.hitBy && b.hitBy.pos ? b.hitBy.pos : P.pos;
  const dir = V(b.pos.x - src.x, 0, b.pos.z - src.z); if (dir.lengthSq() < 1e-4) dir.set(Math.sin(b.yaw), 0, Math.cos(b.yaw)).negate(); dir.normalize();
  let over = false;
  if (b.post) { // up on the gallery: most of them go over the rail, smashing it
    const out = V(b.post.out[0], 0, b.post.out[1]);
    over = Math.random() < .7 || b.post.dist < .35;
    if (over) {
      dir.copy(out);
      const front = b.pos.clone().addScaledVector(out, .7); let best = null, bd = 1.4;
      for (const p of BRK.list) if (p.kind === 'rail' && p.state !== 2 && p.sol) { const cx = clamp(front.x, p.sol.min.x, p.sol.max.x), cz = clamp(front.z, p.sol.min.z, p.sol.max.z), dd = Math.hypot(front.x - cx, front.z - cz); if (dd < bd) { bd = dd; best = p; } }
      if (best) brkScatter(best, V(front.x, b.pos.y + .8, front.z), out, 3);
      if (SM.t <= 0) { SM.dur = 1.5; SM.lo = .3; SM.t = SM.dur; } // his fall plays out slowly
    } else dir.copy(out).negate();
  }
  if (!RAP.mod) { if (over) b.fall = { vy: 1.5, out: dir.clone() }; return; } // no physics engine: the usual fall (and a plain drop off the gallery)
  b.deathT = 1; b.inner.rotation.set(0, 0, 0); b.inner.position.set(0, 0, 0);
  const o = new THREE.Object3D(); o.position.set(b.pos.x, b.pos.y + .95, b.pos.z); o.rotation.set(0, b.yaw, 0); o.updateMatrix();
  const v = over ? dir.clone().multiplyScalar(2).add(V(0, 2.2, 0)) : dir.clone().multiplyScalar(b.post ? 1.2 : rand(1.6, 3.2)).add(V(0, b.post ? .4 : rand(.5, 1.5), 0));
  const k = over ? 3.2 : rand(2.4, 4), w = V(dir.z * k, gauss() * .6, -dir.x * k);
  const d = brkDyn(o, .23, .9, .15, 70, v, w, { rd: b, bounce: .05 });
  b.rdD = d;
}
function hosUnrag(b) {
  b.fall = null;
  for (let k = BRK.dyn.length - 1; k >= 0; k--) if (BRK.dyn[k].rd === b) { const d = BRK.dyn[k]; if (d.body && RAP.world) try { RAP.world.removeRigidBody(d.body); } catch { } BRK.dyn.splice(k, 1); }
  b.rdD = null; b.root.rotation.set(0, 0, 0);
}
// without a physics engine, a gunman shot off the gallery still drops to the floor
function hosFallTick(b, dt) {
  const f = b.fall; f.vy -= 18 * dt; b.pos.x += f.out.x * 1.6 * dt; b.pos.z += f.out.z * 1.6 * dt; b.pos.y += f.vy * dt;
  if (b.pos.y <= 0) { b.pos.y = 0; b.fall = null; SFX.thud(b.pos.clone()); burst(b.pos.clone().setY(.05), 6, 'dust', V(0, 1, 0), 1.5); brkSmashNear(b.pos, 1, 8); }
  b.root.position.copy(b.pos);
}
// a stage's spot for a gunman up on a gallery: g gives the gallery's floor height, its inner edge on the sides (x = ±ex, from z0 to z1)
// and the edge of the stretch over the door (z = rz, out to x = ±rx). Defaults: রথ's galleries
const HOS_GAL_CHURCH = { y: 4.7, ex: 5.5, z0: -23.4, z1: 2.1, rz: 2.6, rx: 5 }, HOS_GAL_MOSQUE = { y: 4.0, ex: 9.85, z0: -23.4, z1: -.4, rz: .25, rx: 9.2 };
function hosGal(x, z, wid, g = HOS_GAL_CHURCH) {
  const sx = Math.sign(x) || 1;
  return [x, z, null, wid, z > g.rz - .2 ? { y: g.y, box: [-g.rx, g.rz + .3, g.rx, g.rz + .8], yaw: Math.PI, ax: [1, 0], out: [0, -1], edge: g.rz }
    : { y: g.y, box: [sx > 0 ? g.ex + .35 : -g.ex - 1.1, g.z0, sx > 0 ? g.ex + 1.1 : -g.ex - .35, g.z1], yaw: -sx * Math.PI / 2, ax: [0, 1], out: [-sx, 0], edge: sx * g.ex }];
}
// a gunman posted up on a gallery: he holds his stretch of it, steps along it and shoots down into the hall
function hosPostTick(b, dt) {
  const po = b.post, live = G.phase === 'live' && G.mode === 'play';
  let want = b.yaw, sp = 0;
  if (live) {
    b.percT -= dt; if (b.percT <= 0) { b.percT = .12; b.perceive(); }
    if (b.reloadT > 0) { b.reloadT -= dt; if (b.reloadT <= 0) b.mag = b.wep.mag; }
    const t = b.target, w = b.wep;
    if (t && t.alive) {
      want = Math.atan2(t.pos.x - b.pos.x, t.pos.z - b.pos.z); b.reactT -= dt; b.trackT += dt;
      b.strafeT -= dt; if (b.strafeT <= 0) { b.strafeT = rand(.7, 1.6); b.strafe = [-1, 0, 0, 1][irand(0, 3)]; }
      if (b.strafe) sp = 1.9 * b.strafe;
      if (b.reloadT <= 0 && b.reactT <= 0 && Math.abs(angDiff(b.yaw, want)) < .2) {
        b.fireCD -= dt;
        if (b.fireCD <= 0) {
          if (b.mag <= 0) { b.reloadT = w.reload; SFX.reload(w.slot === 'secondary' ? 'pistol' : 'rifle', w.reload, b.pos.clone().setY(b.pos.y + 1.2)); }
          else {
            b.shoot(); b.mag--; if (w.pump) SFX.pump(.35);
            if (--b.burstN <= 0) { b.burstN = irand(...w.bot.burst); b.fireCD = Math.max(w.bot.rate, rand(.3, .7) * DIFF[diff].pause); } else b.fireCD = w.bot.rate;
          }
        }
      }
    } else {
      if (t) b.target = null;
      want = b.lastKnown && G.time - b.lastSeen < 7 ? Math.atan2(b.lastKnown.x - b.pos.x, b.lastKnown.z - b.pos.z) : po.yaw;
      if (b.mag < w.mag * .4 && b.reloadT <= 0) b.reloadT = w.reload;
    }
  }
  if (sp) {
    const [x0, z0, x1, z1] = po.box, nx = b.pos.x + po.ax[0] * sp * dt, nz = b.pos.z + po.ax[1] * sp * dt;
    if (nx < x0 || nx > x1 || nz < z0 || nz > z1) b.strafe = -b.strafe; else { b.pos.x = nx; b.pos.z = nz; }
  }
  po.dist = Math.abs(po.out[0] ? b.pos.x - po.edge : b.pos.z - po.edge);
  b.yaw += clamp(angDiff(b.yaw, want), -9 * dt, 9 * dt);
  b.runW += ((sp ? .55 : 0) - b.runW) * Math.min(1, dt * 8);
  b.idle.setEffectiveWeight(1 - b.runW); b.run.setEffectiveWeight(b.runW); b.run.timeScale = .7; b.mixer.update(dt);
  b.root.position.copy(b.pos); b.root.rotation.y = b.yaw;
}
// a stretch of gallery railing: newels, rails and turned balusters; low cover that splinters, then breaks apart
function hosRail(M, x, z, L, ry, y0) {
  const g = new THREE.Group(), H2 = .425;
  g.add(Mesh(boxGeo(L, .09, .14), M.woodDark, 0, H2 - .045, 0));
  g.add(Mesh(boxGeo(L, .07, .1), M.woodDark, 0, -H2 + .1, 0));
  const n = Math.max(3, Math.round(L / .34));
  for (let i = 0; i < n; i++) g.add(Mesh(new THREE.CylinderGeometry(.03, .04, .66, 7), M.woodLight || M.wood, -L / 2 + (i + .5) * L / n, -.02, 0));
  g.add(Mesh(boxGeo(.1, .85, .1), M.woodDark, -L / 2 + .05, 0, 0));
  return brkProp(g, { x, y: y0 + H2, z, ry, kind: 'rail', hp: 5, mass: 14, size: [L, .85, .14], keep: true, m: 'crate', mat: M.wood, name: 'রেলিং' });
}
// an organ pipe standing on its case: rings with sparks and topples when shot
function hosPipe(M, x, z, h, y0) {
  const g = new THREE.Group();
  g.add(Mesh(new THREE.CylinderGeometry(.065, .065, h, 12), M.brass, 0, 0, 0));
  g.add(Mesh(new THREE.BoxGeometry(.09, .05, .02), M.blackP, 0, -h / 2 + .22, .06));
  return brkProp(g, { x, y: y0 + h / 2, z, kind: 'pipe', hp: 1, mass: 3, size: [.14, h, .14], metal: true, m: 'c-fit', name: 'অর্গানের পাইপ' });
}

/* ---- materials for both maps ---- */
function hosMats() {
  if (hosMats.m) return hosMats.m;
  const glow = (c, e = 1.6) => { const m = stdc(c, { emissive: c, emissiveIntensity: e, roughness: .4 }); m.ei0 = e; return m; };
  const plain = (base, spots, tile = 3) => tex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); stains(g, s, 22, spots, .03, .09, 8, 50); grain(g, s, 14); }, tile);
  const tiles = (a, b, tile = 2) => tex(256, (g, s) => { const n = 4, c = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * c, j * c, c, c); } g.strokeStyle = 'rgba(40,30,20,.25)'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * c, 0); g.lineTo(i * c, s); g.moveTo(0, i * c); g.lineTo(s, i * c); g.stroke(); } stains(g, s, 12, '90,70,50', .03, .07, 6, 30); grain(g, s, 10); }, tile);
  const woodT = (col, dark) => tex(256, (g, s) => { g.fillStyle = col; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 3) { g.fillStyle = `rgba(${dark},${rand(.05, .2)})`; g.fillRect(0, y + Math.sin(y * .3) * 2, s, rand(1, 2.5)); } grain(g, s, 16); }, 1);
  // stained glass: leaded panes in a geometric pattern of jewel colours (no figures)
  const stained = k => ctex(128, 256, (g, w, h) => {
    const cols = ['#b3261e', '#1f4fa8', '#e0a91c', '#2d8a4e', '#7b2fa0', '#d9601c', '#3aa0c8'];
    g.fillStyle = '#2b2622'; g.fillRect(0, 0, w, h);
    const cell = 32;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      g.fillStyle = cols[(x / cell + y / cell * 3 + k) % cols.length]; g.beginPath(); g.moveTo(x + 3, y + cell / 2); g.lineTo(x + cell / 2, y + 3); g.lineTo(x + cell - 3, y + cell / 2); g.lineTo(x + cell / 2, y + cell - 3); g.fill();
      g.fillStyle = cols[(x / cell + y / cell + k * 2 + 3) % cols.length]; for (const [cx, cy] of [[x, y], [x + cell, y], [x, y + cell], [x + cell, y + cell]]) { g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); }
    }
    g.fillStyle = 'rgba(255,240,200,.18)'; g.fillRect(0, 0, w, h * .1);
  });
  // a mosque's window grille: a star-and-cross pattern in pale coloured glass
  const jali = k => ctex(128, 256, (g, w, h) => {
    g.fillStyle = '#e8e2cf'; g.fillRect(0, 0, w, h); const cols = ['#5fa7b8', '#7fbf7a', '#e6c35c', '#9ec7e6'];
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = cols[(x / 32 + y / 32 + k) % cols.length]; g.save(); g.translate(x + 16, y + 16); for (let r = 0; r < 2; r++) { g.rotate(Math.PI / 4); g.fillRect(-10, -10, 20, 20); } g.restore(); }
    g.strokeStyle = '#4a4338'; g.lineWidth = 3; for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
  // prayer carpet: rows of plain arches in green and red, no writing
  const carpet = tex(256, (g, s) => {
    g.fillStyle = '#1f5e3c'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 64) { g.fillStyle = '#7d1f24'; g.fillRect(x + 4, 6, 56, s - 12); g.fillStyle = '#1f5e3c'; g.beginPath(); g.moveTo(x + 10, s - 14); g.lineTo(x + 10, 70); g.quadraticCurveTo(x + 32, 18, x + 54, 70); g.lineTo(x + 54, s - 14); g.fill();
      g.strokeStyle = '#d8b65a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, s - 20); g.lineTo(x + 14, 74); g.quadraticCurveTo(x + 32, 28, x + 50, 74); g.lineTo(x + 50, s - 20); g.stroke(); }
    g.fillStyle = '#d8b65a'; g.fillRect(0, 0, s, 4); grain(g, s, 18);
  }, 2.4);
  const geomBand = ctex(512, 64, (g, w, h) => { g.fillStyle = '#1d4f5e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2c46c'; for (let x = 0; x < w; x += 32) { g.save(); g.translate(x + 16, h / 2); g.rotate(Math.PI / 4); g.fillRect(-10, -10, 20, 20); g.restore(); g.fillStyle = '#f4f0e4'; g.beginPath(); g.arc(x + 16, h / 2, 4, 0, 7); g.fill(); g.fillStyle = '#e2c46c'; } });
  geomBand.wrapS = THREE.RepeatWrapping;
  const m = hosMats.m = {
    plaster: std(plain('#ece4d2', '150,130,100', 4)), plasterBlue: std(plain('#cfe0e6', '90,110,120', 4)), plasterGreen: std(plain('#d9e6d2', '90,120,90', 4)), grass: std(tex(256, (g, s) => { g.fillStyle = '#5d7f3a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${irand(40, 110)},${irand(90, 150)},${irand(30, 60)},${rand(.3, .8)})`; g.fillRect(rand(0, s), rand(0, s), 1.5, rand(3, 8)); } }, 2), { roughness: 1 }),
    yellowWash: std(plain('#e8c98a', '140,100,50', 4)), whiteWash: std(plain('#f3f0e6', '140,140,120', 4)),
    floorChk: std(tiles('#e9e1cf', '#7f2f2a', 1.2), { roughness: .5 }), marble: std(tiles('#ece8de', '#dcd6c8', 1.6), { roughness: .35 }), courtTile: std(tiles('#c7b08a', '#b39a72', 1.4)),
    redFloor: std(plain('#9b3b2e', '60,20,10', 2), { roughness: .55 }), carpet: std(carpet, { roughness: .95 }),
    wood: std(woodT('#6b4426', '40,22,10')), woodDark: std(woodT('#4a2c18', '20,10,5')), woodLight: std(woodT('#a87a4a', '80,50,25')),
    beam: std(woodT('#3f2716', '15,8,3')), door: std(woodT('#5a3420', '25,12,5')),
    brass: stdc(0xc9a24a, { roughness: .3, metalness: .85 }), iron: stdc(0x2a2a2c, { roughness: .5, metalness: .7 }), steel: stdc(0xb9bcc0, { roughness: .35, metalness: .8 }),
    white: stdc(0xf2f0ea, { roughness: .6 }), cream: stdc(0xe6dcc4, { roughness: .7 }), plastic: stdc(0xf0ede4, { roughness: .45 }), red: stdc(0xb4232a, { roughness: .6 }), blackP: stdc(0x1a1a1c, { roughness: .5 }),
    blue: stdc(0x2b5fa8, { roughness: .5 }), greenP: stdc(0x2e7d4a, { roughness: .5 }), clay: stdc(0xa65a32, { roughness: .9 }), leaf: stdc(0x3c7a35, { roughness: .9 }), petal: stdc(0xf2f2ee, { roughness: .8 }), rose: stdc(0xd6344e, { roughness: .8 }),
    candle: glow(0xfff1c8, .6), flame: glow(0xffb347, 3), bulb: glow(0xfff0d0, 2.2), tube: glow(0xf4fbff, 2.4), led: glow(0xff3a2a, 2.2),
    crystal: new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: .05, metalness: .2, transparent: true, opacity: .75, emissive: 0xffe2a8, emissiveIntensity: .35 }),
    clockFace: new THREE.MeshStandardMaterial({ map: ctex(128, 128, (g, w) => { g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#222'; g.font = `700 20px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.283; g.fillText(bn(i), 64 + Math.sin(a) * 47, 64 - Math.cos(a) * 47); } g.lineWidth = 5; g.strokeStyle = '#222'; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 30); g.moveTo(64, 64); g.lineTo(88, 72); g.stroke(); }), roughness: .5 }),
    hymn: new THREE.MeshStandardMaterial({ map: ctex(128, 256, (g, w, h) => { g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2ead6'; g.font = `700 40px ${BNF}`; g.textAlign = 'center'; ['১২৪', '৩৮', '২১৭', '৬৫'].forEach((t, i) => g.fillText(t, 64, 52 + i * 56)); }), roughness: .7 }),
    stained: [0, 1, 2, 3].map(k => new THREE.MeshStandardMaterial({ map: stained(k), emissiveMap: null, roughness: .2, transparent: true, opacity: .92, side: THREE.DoubleSide, emissive: 0x332a20, emissiveIntensity: .4 })),
    jali: [0, 1].map(k => new THREE.MeshStandardMaterial({ map: jali(k), roughness: .3, transparent: true, opacity: .9, side: THREE.DoubleSide, emissive: 0x2a2a22, emissiveIntensity: .35 })),
    geomBand: std(geomBand, { roughness: .6 }), green: stdc(0x1f6b45, { roughness: .6 }), gold: stdc(0xd4b04c, { roughness: .35, metalness: .8 }),
    dove: [stdc(0xfbfbf7, { roughness: .9 }), stdc(0xf1efe8, { roughness: .9 }), stdc(0xe4e2dc, { roughness: .9 })], doveHead: stdc(0xfafaf6, { roughness: .9 }), beak: stdc(0xe0a2a0, { roughness: .6 }),
    chairs: [0xc62828, 0x1565c0, 0x2e7d32, 0xf2f2ee].map(c => stdc(c, { roughness: .45 })),
    jug: [0x2a9d8f, 0xe76f51, 0xe9c46a, 0x457b9d].map(c => stdc(c, { roughness: .4 })),
    shoes: [0x2b2b2b, 0x6b4a2e, 0x8a1c1c, 0x1b3d6e, 0xcfc8b8].map(c => stdc(c, { roughness: .8 })),
    acBody: stdc(0xf4f4f0, { roughness: .4 }), speaker: stdc(0x222226, { roughness: .6 }), cloth: stdc(0xf3efe3, { roughness: .9, side: THREE.DoubleSide }), carved: stdc(0xd9c29c, { roughness: .72 }),
  };
  m.bulb.ei0 = 2.2;
  return m;
}

/* ---- the fittings themselves; each returns its prop ---- */
// a brass chandelier on a chain: a ring of candle bulbs and crystal drops, its own warm light. Shoot the chain and it falls
function hosChandelier(M, x, y, z, r = 1.1, light = 10, chain = 1.2) {
  const g = new THREE.Group(), bul = M.bulb.clone(); bul.ei0 = M.bulb.emissiveIntensity;
  g.add(Mesh(new THREE.TorusGeometry(r, .035, 8, 28), M.brass, 0, -.25, 0, Math.PI / 2));
  g.add(Mesh(new THREE.TorusGeometry(r * .55, .03, 8, 20), M.brass, 0, .05, 0, Math.PI / 2));
  g.add(Mesh(new THREE.CylinderGeometry(.06, .14, .7, 10), M.brass, 0, -.1, 0));
  g.add(Mesh(new THREE.SphereGeometry(.16, 10, 8), M.brass, 0, -.5, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.012, .012, chain, 4), M.iron, 0, .25 + chain / 2, 0));
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.283, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    g.add(Mesh(new THREE.CylinderGeometry(.03, .03, .16, 6), M.white, cx, -.13, cz));
    g.add(Mesh(new THREE.SphereGeometry(.05, 8, 6), bul, cx, .0, cz));
    g.add(Mesh(new THREE.OctahedronGeometry(.045), M.crystal, cx, -.38, cz));
    g.add(Mesh(new THREE.CylinderGeometry(.01, .01, Math.hypot(cx, cz) * .9, 4), M.brass, cx / 2, -.25, cz / 2, 0, -a, Math.PI / 2));
  }
  const L = new THREE.PointLight(0xffd7a0, light, 16, 1.6); L.position.y = -.3; g.add(L);
  return brkProp(g, { x, y, z, kind: 'chandelier', hp: 2.5, hang: true, mass: 38, size: [r * 2.1, .9, r * 2.1], light: L, bulbs: bul, glass: true, metal: true, crush: true, name: 'ঝাড়বাতি', m: 'c-fit', shadow: false });
}
// a ceiling fan on its rod: shoot it and it wobbles, then tears off its mount still spinning
function hosFan(M, x, y, z, spin = 11, rod = .7) {
  const g = new THREE.Group(), bl = new THREE.Group();
  g.add(Mesh(new THREE.CylinderGeometry(.018, .018, rod, 6), M.iron, 0, rod / 2, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.16, .14, .14, 14), M.white, 0, 0, 0));
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; bl.add(Mesh(boxGeo(.62, .012, .13), M.white, Math.cos(a) * .45, -.03, Math.sin(a) * .45, 0, -a, 0)); }
  g.add(bl);
  return brkProp(g, { x, y, z, kind: 'fan', hp: 2, hang: true, mass: 8, size: [1.4, .3, 1.4], spin, blades: bl, metal: true, crush: true, name: 'সিলিং ফ্যান', m: 'c-fit' });
}
// a tall brass candle stand on three feet; topples when hit
function hosCandleStand(M, x, z, h = 1.5, y0 = 0) {
  const g = new THREE.Group(), H2 = (h + .35) / 2, top = h - H2;
  g.add(Mesh(new THREE.CylinderGeometry(.025, .035, h, 8), M.brass, 0, top - h / 2, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.18, .22, .05, 12), M.brass, 0, -H2 + .03, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.11, .06, .06, 12), M.brass, 0, top, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.035, .035, .26, 8), M.candle, 0, top + .16, 0));
  g.add(Mesh(new THREE.SphereGeometry(.022, 6, 5), M.flame, 0, top + .31, 0));
  return brkProp(g, { x, y: y0 + H2, z, kind: 'stand', hp: 1.5, mass: 6, size: [.4, h + .35, .4], metal: true, m: 'c-fit' });
}
// a flower vase on a wooden plinth: the vase shatters, the flowers scatter
function hosVase(M, x, z, ry = 0, y0 = 0) {
  const g = new THREE.Group();
  g.add(Mesh(boxGeo(.4, .9, .4), M.woodDark, 0, -.25, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.11, .15, .36, 12), M.white, 0, .38, 0));
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.06, 6, 5), i % 2 ? M.rose : M.petal, Math.cos(a) * .1, .66 + Math.sin(i * 2) * .04, Math.sin(a) * .1)); g.add(Mesh(new THREE.SphereGeometry(.05, 5, 4), M.leaf, Math.cos(a + .4) * .14, .58, Math.sin(a + .4) * .14)); }
  const p = brkProp(g, { x, y: y0 + .7, z, ry, kind: 'vase', hp: 1, mass: 3, size: [.42, 1.4, .42], frag: { n: 12, mats: [M.white, M.white, M.rose, M.petal, M.leaf], s: .12 }, glass: false, m: 'crate' });
  return p;
}
// a wall clock: bursts into pieces
function hosClock(M, x, y, z, ry) {
  const g = new THREE.Group();
  g.add(Mesh(new THREE.CylinderGeometry(.3, .3, .06, 24), M.woodDark, 0, 0, 0, Math.PI / 2));
  g.add(Mesh(new THREE.CircleGeometry(.27, 24), M.clockFace, 0, 0, .032));
  return brkProp(g, { x, y, z, ry, kind: 'clock', hp: .8, mass: 1.5, size: [.62, .62, .1], frag: { n: 10, mats: [M.woodDark, M.white, M.blackP], s: .1 }, glass: true, m: 'crate' });
}
// a horn loudspeaker on a bracket
function hosSpeaker(M, x, y, z, ry) {
  const g = new THREE.Group();
  const horn = new THREE.CylinderGeometry(.2, .06, .38, 14, 1, true); horn.rotateX(Math.PI / 2); g.add(Mesh(horn, M.white, 0, 0, .08));
  g.add(Mesh(new THREE.CylinderGeometry(.09, .09, .16, 12), M.speaker, 0, 0, -.16, Math.PI / 2));
  return brkProp(g, { x, y, z, ry, kind: 'speaker', hp: 1.2, hang: true, mass: 3, size: [.44, .44, .5], metal: true, m: 'c-fit' });
}
// a fluorescent tube in its holder
function hosTube(M, x, y, z, ry, light = 0) {
  const g = new THREE.Group(), t = M.tube.clone(); t.ei0 = M.tube.emissiveIntensity;
  g.add(Mesh(boxGeo(1.25, .05, .08), M.white, 0, .03, 0)); g.add(Mesh(new THREE.CylinderGeometry(.018, .018, 1.2, 8), t, 0, -.02, .02, 0, 0, Math.PI / 2));
  let L = null; if (light) { L = new THREE.PointLight(0xeef6ff, light, 9, 1.8); L.position.set(0, -.2, .3); g.add(L); }
  return brkProp(g, { x, y, z, ry, kind: 'tube', hp: .6, hang: true, mass: .8, size: [1.3, .12, .14], glass: true, light: L, bulbs: t, m: 'c-fit', shadow: false });
}
// a wall lamp in a glass shade
function hosSconce(M, x, y, z, ry) {
  const g = new THREE.Group(), b = M.bulb.clone(); b.ei0 = M.bulb.emissiveIntensity;
  g.add(Mesh(boxGeo(.12, .2, .04), M.brass, 0, 0, -.08)); g.add(Mesh(new THREE.CylinderGeometry(.012, .012, .22, 5), M.brass, 0, .02, .02, Math.PI / 2));
  g.add(Mesh(new THREE.SphereGeometry(.09, 10, 8), b, 0, .06, .12));
  return brkProp(g, { x, y, z, ry, kind: 'sconce', hp: .6, mass: .6, size: [.22, .3, .3], frag: { n: 7, mats: [M.crystal, b], s: .07 }, glass: true, bulbs: b, m: 'c-fit' });
}
// a plastic chair (knocked about, never broken)
function hosChair(M, x, z, ry, k = 0, y0 = 0) {
  const g = new THREE.Group(), c = M.chairs[k % M.chairs.length];
  g.add(Mesh(boxGeo(.44, .04, .42), c, 0, -.02, 0)); g.add(Mesh(boxGeo(.44, .42, .04), c, 0, .2, -.2, -.12));
  for (const [lx, lz] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) g.add(Mesh(new THREE.CylinderGeometry(.018, .022, .44, 6), c, lx, -.25, lz));
  return brkProp(g, { x, y: y0 + .46, z, ry, kind: 'chair', hp: 1, mass: 2.5, size: [.46, .9, .46], m: 'crate' });
}
// a standing fan on a pole
function hosStandFan(M, x, z, ry, y0 = 0) {
  const g = new THREE.Group(), bl = new THREE.Group();
  g.add(Mesh(new THREE.CylinderGeometry(.2, .24, .05, 14), M.blackP, 0, -.66, 0)); g.add(Mesh(new THREE.CylinderGeometry(.025, .025, 1.1, 8), M.steel, 0, -.1, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.08, .08, .16, 10), M.blackP, 0, .5, -.02, Math.PI / 2));
  g.add(Mesh(new THREE.TorusGeometry(.26, .008, 4, 24), M.steel, 0, .5, .08));
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; bl.add(Mesh(boxGeo(.2, .1, .01), M.blue, Math.cos(a) * .13, Math.sin(a) * .13, 0, 0, 0, a)); }
  bl.position.set(0, .5, .07); bl.rotation.x = Math.PI / 2; g.add(bl);
  return brkProp(g, { x, y: y0 + .68, z, ry, kind: 'standfan', hp: 1.2, mass: 4, size: [.5, 1.36, .4], spin: 22, blades: bl, metal: true, m: 'c-fit' });
}
// a hymn-number board on the wall (church)
function hosHymnBoard(M, x, y, z, ry) {
  const g = new THREE.Group(); g.add(Mesh(boxGeo(.5, .95, .05), M.woodDark, 0, 0, 0)); g.add(Mesh(new THREE.PlaneGeometry(.44, .88), M.hymn, 0, 0, .027));
  return brkProp(g, { x, y, z, ry, kind: 'board', hp: 1.2, mass: 4, size: [.5, .95, .08], frag: { n: 9, mats: [M.woodDark, M.woodDark, M.cream], s: .16 }, m: 'crate' });
}
// a split air conditioner on the wall (mosque): sparks and its cover flies off
function hosAC(M, x, y, z, ry) {
  const g = new THREE.Group(); g.add(Mesh(boxGeo(1.0, .3, .22), M.acBody, 0, 0, 0)); g.add(Mesh(boxGeo(.9, .03, .02), M.blackP, 0, -.1, .11)); g.add(Mesh(boxGeo(.06, .02, .01), M.led, .4, .08, .112));
  return brkProp(g, { x, y, z, ry, kind: 'ac', hp: 2.5, hang: true, mass: 9, size: [1.0, .3, .24], metal: true, m: 'c-fit' });
}
// a plastic water jug (badna) for ablutions
function hosJug(M, x, z, k = 0) {
  const g = new THREE.Group(), c = M.jug[k % M.jug.length];
  g.add(Mesh(new THREE.SphereGeometry(.12, 10, 8), c, 0, -.03, 0)); g.add(Mesh(new THREE.CylinderGeometry(.05, .07, .1, 8), c, 0, .1, 0));
  const sp = new THREE.CylinderGeometry(.012, .02, .18, 6); sp.rotateZ(1); g.add(Mesh(sp, c, .12, .04, 0));
  return brkProp(g, { x, y: .15, z, kind: 'jug', hp: .5, mass: .6, size: [.26, .3, .26], m: 'crate' });
}
// a wooden shoe rack, shoes on its shelves: the shoes go flying
function hosShoeRack(M, x, z, ry) {
  const g = new THREE.Group(), R = seeded(Math.round(x * 13 + z * 7));
  g.add(Mesh(boxGeo(1.6, .04, .36), M.woodLight, 0, -.33, 0)); g.add(Mesh(boxGeo(1.6, .04, .36), M.woodLight, 0, 0, 0)); g.add(Mesh(boxGeo(1.6, .04, .36), M.woodLight, 0, .33, 0));
  for (const sx of [-.78, .78]) g.add(Mesh(boxGeo(.04, .74, .36), M.woodLight, sx, 0, 0));
  for (const sy of [-.29, .04, .37]) for (let i = 0; i < 5; i++) if (R() < .8) g.add(Mesh(boxGeo(.11, .07, .26), M.shoes[Math.floor(R() * M.shoes.length)], -.6 + i * .3 + (R() - .5) * .05, sy, (R() - .5) * .04, 0, (R() - .5) * .3, 0));
  return brkProp(g, { x, y: .37, z, ry, kind: 'rack', hp: 3, mass: 12, size: [1.6, .74, .36], frag: { n: 14, mats: M.shoes.concat([M.woodLight, M.woodLight]), s: .2, spread: 4 }, m: 'crate' });
}
// a church pew: seat, back and end panels; the back is its own mesh so it can be shot off
function hosPew(M, x, z, L, ry = 0) {
  const g = new THREE.Group();
  g.add(Mesh(boxGeo(L, .06, .42), M.wood, 0, -.03, .04));
  for (const sx of [-L / 2 + .03, L / 2 - .03]) g.add(Mesh(boxGeo(.06, .95, .56), M.woodDark, sx, -.0, 0));
  g.add(Mesh(boxGeo(L - .1, .05, .3), M.woodDark, 0, -.36, .02));
  const back = Mesh(boxGeo(L - .08, .42, .05), M.wood, 0, .27, -.22, -.08); g.add(back);
  g.add(Mesh(boxGeo(L - .08, .08, .14), M.woodDark, 0, .44, -.26));
  return brkProp(g, { x, y: .48, z, ry, kind: 'pew', hp: 9, mass: 40, size: [L, .96, .6], keep: true, back, m: 'crate', mat: M.wood });
}

/* ---- doves: the courtyard flock uses the roof map's pigeons, painted white; inside, a burst of doves flies out of the hall
   through the door when the police come in ---- */
function hosDoveRM() { const M = hosMats(); return { pigeon: M.dove, pigeonHead: M.doveHead, beak: M.beak }; }
const DOVE = { list: [], exit: null, t: 0 };
function hosHallDoves(n, box, exit) {
  const G = pigeonGeo(), M = hosMats(); DOVE.list.length = 0; DOVE.exit = exit;
  for (let i = 0; i < n; i++) {
    const col = M.dove[i % 3], g = new THREE.Group();
    const body = new THREE.Mesh(G.body, col); body.scale.set(1, .82, 1.65); g.add(body);
    const head = new THREE.Mesh(G.head, M.doveHead); head.position.set(0, .085, .13); g.add(head);
    const tail = new THREE.Mesh(G.tail, col); tail.position.set(0, .015, -.17); g.add(tail);
    const wings = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * .05, .045, 0); const w = new THREE.Mesh(G.wing, col); w.scale.x = sd; p.add(w); g.add(p); return p; });
    g.visible = false; level.add(g);
    DOVE.list.push({ m: g, wings, p: V(rand(box[0], box[2]), rand(box[4], box[5]), rand(box[1], box[3])), home: null, v: V(), st: 0, t: 0, a: rand(0, 6.283), seed: rand(0, 50), box });
  }
  for (const d of DOVE.list) d.home = d.p.clone();
}
function hosDovesGo() { for (const d of DOVE.list) { d.st = 1; d.t = -rand(0, .5); d.p.copy(d.home); d.m.visible = true; d.v.set(gauss(), rand(1, 3), gauss()); } if (DOVE.list.length) pigeonFlap(DOVE.list[0].p); }
function hosDovesReset() { for (const d of DOVE.list) { d.st = 0; d.m.visible = false; } }
function hosDovesTick(dt) {
  for (const d of DOVE.list) {
    if (d.st === 0 || d.st === 3) continue;
    d.t += dt; if (d.t < 0) { d.m.position.copy(d.p); continue; }
    const b = d.box;
    // a turn round the hall, then out through the door and up into the sky
    if (d.st === 1) { d.a += dt * 1.4; _pgT.set((b[0] + b[2]) / 2 + Math.cos(d.a + d.seed) * (b[2] - b[0]) * .35, (b[4] + b[5]) / 2 + Math.sin(d.t * 2 + d.seed) * .6, (b[1] + b[3]) / 2 + Math.sin(d.a + d.seed) * (b[3] - b[1]) * .35); if (d.t > 2.4 + (d.seed % 1.5)) d.st = 2; }
    else _pgT.set(DOVE.exit[0] + Math.sin(d.seed) * .6, d.p.z > DOVE.exit[1] + 1 ? 14 : 2.6, d.p.z > DOVE.exit[1] - .5 ? DOVE.exit[1] + 30 : DOVE.exit[1]);
    pigeonSteer(d, _pgT, 1.6, 9, dt);
    if (d.st === 2 && d.p.y > 12) { d.st = 3; d.m.visible = false; }
    if (d.v.lengthSq() > .04) d.m.rotation.set(-clamp(d.v.y * .08, -.5, .5), Math.atan2(d.v.x, d.v.z), 0);
    d.m.position.copy(d.p);
    const ang = Math.sin(G.time * 26 + d.seed) * .9 + .2; d.wings[0].rotation.z = -ang; d.wings[1].rotation.z = ang;
  }
}
// the courtyard flock flies its circles over the yard (not over the roof of the hall)
function hosYardDoves(dt, cx, cz, r0, r1, h0, h1) {
  updatePigeons(dt);
  for (const g of PIGEON.list) {
    if (g.st === 2 && !g.hosSet) { g.cx = cx + rand(-3, 3); g.cz = cz + rand(-3, 3); g.r = rand(r0, r1); g.h = rand(h0, h1); g.a = Math.atan2(g.p.z - g.cz, g.p.x - g.cx); g.hosSet = true; }
    if (g.st === 0) g.hosSet = false;
  }
}

/* ---- the dive (F): a John Woo leap, sideways or ahead, guns blazing, the world in slow motion; you land low and get up ---- */
const DIVE = { t: -1, cd: 0, v: V(), roll: 0, low: 0, prone: 0, air: false };
function hosDive() {
  if (G.mode !== 'play' || G.paused || !P.alive || !P.onGround || DIVE.cd > 0 || G.phase === 'freeze' || KC.on) return;
  const f = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), d = V();
  if (keys.KeyW) d.add(f); if (keys.KeyS) d.sub(f); if (keys.KeyD) d.add(r); if (keys.KeyA) d.sub(r);
  if (!d.lengthSq()) d.copy(r).multiplyScalar(Math.random() < .5 ? 1 : -1); d.normalize();
  DIVE.v.copy(d).multiplyScalar(8.4); P.vel.set(DIVE.v.x, 3.6, DIVE.v.z); P.onGround = false; P.pos.y += .03;
  DIVE.t = 0; DIVE.cd = 1.8; DIVE.air = true; DIVE.roll = -clamp(d.dot(r), -1, 1) * .42 + (d.dot(f) > .5 ? 0 : 0);
  SM.dur = 1.9; SM.lo = .3; SM.t = SM.dur;
  SFX.whoosh(.5);
}
function hosDiveTick(dt) {
  if (DIVE.cd > 0) DIVE.cd -= dt;
  if (DIVE.t >= 0) {
    DIVE.t += dt;
    if (!P.alive) { DIVE.t = -1; DIVE.air = false; DIVE.prone = 0; }
    else if (DIVE.air) {
      if (!P.onGround) { P.vel.x = DIVE.v.x; P.vel.z = DIVE.v.z; }
      else { DIVE.air = false; DIVE.prone = .5; SFX.thud(P.pos.clone()); spawnDust(P.pos.clone().setY(.05), _up, _tc.setHex(0xcfc3a8), .8); P.vel.multiplyScalar(.2); }
      if (DIVE.t > 2) DIVE.air = false;
    } else if ((DIVE.prone -= dt) <= 0) DIVE.t = -1;
  }
  const want = DIVE.t >= 0 ? 1 : 0; DIVE.low += clamp(want - DIVE.low, -dt * 4, dt * 9);
  if (DIVE.low > .001 && P.alive && G.mode === 'play') { camera.position.y -= .78 * DIVE.low; camera.rotation.z += DIVE.roll * DIVE.low; }
}
// a man shooting at you mid-dive mostly misses
function hosAim(bot, t, eye) {
  if (t === P && DIVE.t >= 0 && DIVE.air) { const c = t.chest(); return c.add(V(gauss(), gauss() * .5, gauss()).normalize().multiplyScalar(rand(.7, 1.5))); }
  return null;
}

/* ---- the gang for these maps: two more of the usual men, and the two hostage-takers (created further down, with the bots) ---- */
const HOS_GANG = [];
const HOS_BOSS = {};

/* ---- the hostage mission ---- */
const HOS = { on: false, i: 0, sub: '', t: 0, deadT: 0, failT: 0, lines: [], lineT: 0, done: false, foes: [], hos: [], leader: null, shield: null, prevSec: null,
  startT: 0, mark: null, hintT: 0, got: 0, need: 0, freed: 0, lost: 0, hit: 0, busy: false, doorOpen: 0, boss: null, tauntT: 0 };
const hosL = () => LEVELS[levelId] && LEVELS[levelId].hostage;
function hosObj(head, text) {
  const H = hosL(), st = H.stages[HOS.i];
  $('tut').hidden = false; $('tut').classList.remove('ok');
  $('tutn').textContent = `${LEVELS[levelId].name} · ধাপ ${bn(HOS.i + 1)} / ${bn(H.stages.length)} · ${st.title}`; $('tutt').textContent = head; $('tutp').textContent = text;
}
function hosSay(lines) { for (const l of lines) HOS.lines.push(l); }
function hosHint(t) { if (HOS.hintT <= 0) { toast(t, 1300); HOS.hintT = 1.1; } }
function hosNear(x, z, r) { return P.alive && Math.hypot(P.pos.x - x, P.pos.z - z) < r; }
function hosFade(fn) {
  if (HOS.busy) return; HOS.busy = true; MIS.ui.fade.style.opacity = 1;
  setTimeout(() => { if (HOS.on) fn(); HOS.busy = false; MIS.ui.fade.style.opacity = 0; }, 480);
}
function hosZone(x0, z0, x1, z1) { const l = []; for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 1.5) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1.5) if (freeAt(x, z)) l.push([x, z]); return l.length ? l : null; }
function hosHideAll() { for (const b of bots) { hosUnrag(b); b.post = null; b.wasAlive = false; b.benched = true; b.alive = false; b.caught = false; b.root.visible = false; if (b.flash) b.flash.visible = false; } }
function hosSpawn(b, s, team) {
  const [x, z, rect, wid, post] = s; hosUnrag(b);
  let cx = x, cz = z; if (!post) { const [i, j] = nearestFree(x, z); cx = i - OFF + .5; cz = j - OFF + .5; }
  b.benched = false; b.reset(cx, cz, post ? post.yaw : Math.atan2(P.pos.x - cx, P.pos.z - cz), wid || pickR(Math.random, ['carbine', 'kestrel', 'smg', 'shotgun', 'carbine', 'smg']));
  b.post = post ? Object.assign({}, post) : null; b.wasAlive = true; b.hitBy = null;
  if (post) { b.pos.y = post.y; b.root.position.copy(b.pos); }
  b.home = [cx, cz]; b.route = []; b.zone = rect ? hosZone(...rect) : null; b.roam = null; b.counted = false; b.downT = 0; b.alertT = -9; b.errK = team ? 1.7 : 1.2; b.dmgK = team ? .5 : .6; // the gang shoots wide here: it is a film shoot-out, you against five
  if (post) { b.errK = 2.4; b.dmgK = .36; } // from up on a gallery they shoot down, wider still
  b.root.visible = true; return b;
}
function hosPlayer(x, z, yaw, keep) {
  PM.deathT = 0; PM.runW = 0; PM.inner.rotation.set(0, 0, 0); PM.inner.position.set(0, 0, 0);
  P.pos.set(x, 0, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; P.alive = true; P.crouch = 0; P.onGround = true;
  if (!keep) { P.hp = 100; P.armor = 100; }
  W.ammo = {}; W.res = {}; fillAmmo(W.primary); fillAmmo(W.secondary); W.res[W.primary] *= 2; W.res[W.secondary] *= 2;
  Object.assign(W, { slot: 'secondary', last: 'primary', reloadT: 0, drawT: .45, ads: false, zoom: 0, rezoom: 0, cycleT: 0, knifeA: 0, cd: 0, knives: TK_MAX, twirl: -1, twirlWait: 1 });
  DIVE.t = -1; DIVE.low = 0; DIVE.air = false; DIVE.cd = 0;
}
// hostages: civilians on their knees (or sat in a pew) with their hands on their heads
function hosHostage(c, s) {
  const [x, z, yaw, pose] = s;
  Object.assign(c, { hostage: 1, saved: false, pose: pose || 'kneel', drop: pose === 'seat' ? .4 : .46, alive: true, hp: 70, fear: 0, wait: 0, path: [], pathI: 0, deathT: 0, runW: 0 });
  c.pos.set(x, 0, z); c.yaw = yaw; c.root.visible = true; c.inner.rotation.set(0, 0, 0); c.inner.scale.set(1, 1, 1); c.inner.position.set(0, -c.drop, 0);
  if (c.sign) c.sign.visible = false;
}
function hosEnter(i, fresh) {
  const L = LEVELS[levelId], H = L.hostage, st = H.stages[i];
  Object.assign(HOS, { i, sub: 'fight', t: 0, deadT: 0, failT: 0, mark: null, got: 0, need: 0, leader: null, shield: null, boss: null, tauntT: 6 });
  HOS.lines.length = 0; HOS.lineT = 0; MIS.ui.sub.style.opacity = 0; MIS.ui.boss.style.display = 'none'; MIS.ui.prog.style.display = 'none';
  if (fresh) {
    setupRound(); hosHideAll();
    for (const c of civs) { c.alive = false; c.root.visible = false; c.hostage = 3; }
    hosPlayer(...st.player, false); hosDovesReset(); hosDoorSet(!!st.doorOpen);
    G.phase = 'freeze'; G.phaseT = 1.2;
  } else { G.phase = 'live'; P.hp = Math.min(100, P.hp + 35); P.armor = Math.max(P.armor, 60); for (const id of [W.primary, W.secondary]) W.res[id] = Math.max(W.res[id] || 0, WEAPONS[id].reserve); }
  // police team-mates
  const al = bots.filter(b => b.team === 0).slice(0, 2);
  (st.allies || []).forEach((s, k) => { if (al[k] && (fresh || !al[k].alive)) hosSpawn(al[k], s, 0); else if (al[k] && al[k].alive) { al[k].zone = hosZone(...s[2]); al[k].roam = null; al[k].lastKnown = null; } });
  // the gang for this stage
  const pool = bots.filter(b => b.team === 1 && !b.boss && !b.hosBoss).concat(HOS_GANG.filter(b => !bots.includes(b)));
  HOS.foes = [];
  (st.foes || []).forEach((s, k) => { const b = pool[k]; if (b) { hosSpawn(b, s, 1); HOS.foes.push(b); } });
  if (st.leader) {
    const b = HOS_BOSS[H.boss]; hosSpawn(b, st.leader, 1); b.hp = H.bossHP; b.armor = 120; b.errK = 1.6; b.dmgK = .55; HOS.leader = b; HOS.foes.push(b); HOS.boss = { hp0: H.bossHP, shoved: false };
    MIS.ui.boss.firstChild.textContent = b.name;
  }
  HOS.need = HOS.foes.length;
  // the hostages held in this stage
  HOS.hos = [];
  (st.hostages || []).forEach((s, k) => { const c = civs[(st.civ0 || 0) + k]; if (c) { hosHostage(c, s); c.name = (L.civNames || CIV_NAMES)[((st.civ0 || 0) + k) % (L.civNames || CIV_NAMES).length]; HOS.hos.push(c); } });
  if (st.shield != null && HOS.leader) { HOS.shield = HOS.hos[st.shield]; Object.assign(HOS.shield, { pose: 'up', drop: .19 }); HOS.shield.inner.position.y = 0; }
  hosObj(...st.obj);
  if (st.lines) hosSay(st.lines);
  if (st.onEnter) st.onEnter(fresh);
}
function hosStart() {
  misUI(); misHide();
  Object.assign(HOS, { on: true, done: false, startT: G.time, freed: 0, lost: 0, hit: 0 });
  if (W.secondary !== 'dual') { HOS.prevSec = HOS.prevSec || W.secondary; W.secondary = 'dual'; } // John Woo's two pistols
  P.kills = 0; P.deaths = 0;
  const L = LEVELS[levelId];
  showBanner(L.name, L.hostage.intro, 3.4);
  hosEnter(0, true);
}
// a hostage is hit: the gang's rounds and your team-mates' never touch them (see trace); yours do
function hosHurt(v, dmg, src, part) {
  if (!src.isPlayer || v.hostage !== 1 && v.hostage !== 2) return;
  v.hp -= dmg * (part === 'head' ? 3 : 1); HOS.hit++;
  burst(v.chest(), 6, 'blood', V(0, 0, 0), 1.4); flashHit(false);
  if (v.hp > 0) { toast('সাবধান! জিম্মির গায়ে গুলি লেগেছে', 2200); SFX.scream(v.pos.clone().setY(1.2), v.kind === 'woman'); return; }
  v.alive = false; v.deathT = 0; v.inner.position.y = 0; v.drop = 0; SFX.thud(v.pos.clone()); HOS.lost++;
  if (HOS.shield === v) HOS.shield = null;
  const row = document.createElement('div'); row.className = 'me';
  const a = document.createElement('span'); a.className = 'a'; a.textContent = src.name; const b = document.createElement('span'); b.textContent = v.name; row.append(a, b); $('feed').prepend(row); setTimeout(() => row.remove(), 6000);
  if (!HOS.done && HOS.failT <= 0 && HOS.deadT <= 0) { HOS.failT = 3.4; showBanner('একজন জিম্মি মারা গেছেন!', 'এই ধাপের শুরু থেকে আবার', 3.2); SFX.chord(false); }
}
function hosCheck() {
  if (!HOS.on || HOS.done) return;
  for (const f of HOS.foes) if (!f.alive && !f.counted) { f.counted = true; HOS.got++; }
  if (!P.alive && HOS.deadT <= 0 && HOS.failT <= 0) { HOS.deadT = 3.6; showBanner('আপনি মারা গেছেন', 'এই ধাপের শুরু থেকে আবার', 3.2); }
}
function hosFree(c) {
  c.hostage = 2; c.pose = null; c.drop = 0; c.inner.position.y = 0; c.inner.scale.set(1, 1, 1); c.fear = 3;
  const ex = hosL().exit; c.path = findPath(c.pos.x, c.pos.z, ex[0], ex[1]); c.pathI = 0;
  shout(c, pickR(Math.random, hosL().thanks || ['ধন্যবাদ!', 'বাঁচালেন ভাই!', 'ধন্যবাদ, পুলিশ ভাই!', 'বাঁচলাম!']), '#1f6b3a');
}
function hosWin() {
  HOS.done = true; SFX.chord(true); startSlowmo(); MIS.ui.boss.style.display = 'none'; HOS.mark = null;
  const L = LEVELS[levelId], H = L.hostage;
  showBanner('জিম্মিরা মুক্ত!', H.winSub, 4);
  hosSay([['কন্ট্রোল রুম', H.winLine, 4]]);
  after(4.5, () => {
    if (G.mode !== 'play' || !HOS.on) return;
    G.mode = 'over'; document.exitPointerLock?.(); misHide(); $('tut').hidden = true;
    const s = Math.round(G.time - HOS.startT);
    $('endt').textContent = H.endTxt;
    $('endp').textContent = bn(`${L.name} · সময় ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · মুক্ত জিম্মি ${HOS.freed} · আপনার কিল ${P.kills} · মৃত্যু ${P.deaths}`);
    $('end').hidden = false;
  });
}
// the hostage on her knees, sat in her pew, or held up in front of the gang's boss as a shield; then running for the door
function hosCivTick(c, dt) {
  if (!c.alive || !HOS.on) return false;
  if (c.hostage === 3) { c.root.visible = false; return true; }
  if (c.hostage === 1) {
    if (HOS.shield === c && HOS.leader && HOS.leader.alive) { const b = HOS.leader; c.pos.set(b.pos.x + Math.sin(b.yaw) * .46, 0, b.pos.z + Math.cos(b.yaw) * .46); c.yaw = b.yaw; }
    c.idle.setEffectiveWeight(1); c.run.setEffectiveWeight(0); c.mixer.update(dt);
    const sh = c.pose === 'up';
    c.inner.position.y = sh ? 0 : -c.drop; c.inner.scale.y = sh ? .88 : 1; c.inner.rotation.z = Math.sin(G.time * 23 + c.idx) * (HOS.sub === 'fight' ? .012 : .004);
    c.root.position.copy(c.pos); c.root.rotation.y = c.yaw;
    c.poseArms(dt, 0); if (!sh) hosLegs(c);
    if (HOS.sub === 'fight' && Math.random() < dt * .08) shout(c);
    return true;
  }
  // running out
  const ex = hosL().exit;
  let p = c.path[c.pathI]; while (p && Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < .45) p = c.path[++c.pathI];
  let speed = 0;
  if (!c.saved && c.pos.z > hosL().door[1] + 2.5) { c.saved = true; HOS.freed++; } // out of the hall: safe
  if (p) { const dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz); speed = 5.4; c.pos.x += dx / d * speed * dt; c.pos.z += dz / d * speed * dt; c.yaw += clamp(angDiff(c.yaw, Math.atan2(dx, dz)), -8 * dt, 8 * dt); }
  if (!p || Math.hypot(c.pos.x - ex[0], c.pos.z - ex[1]) < 1.4) { c.hostage = 3; c.root.visible = false; c.alive = false; if (!c.saved) { c.saved = true; HOS.freed++; } return true; }
  c.fear = 2; c.runW += (1 - c.runW) * Math.min(1, dt * 8); c.idle.setEffectiveWeight(1 - c.runW); c.run.setEffectiveWeight(c.runW); c.run.timeScale = 1.1; c.mixer.update(dt);
  c.root.position.copy(c.pos); c.root.rotation.y = c.yaw; c.poseArms(dt, speed);
  return true;
}
// legs for kneeling (thighs straight down, shins flat behind) or sitting (thighs ahead, shins down)
const _lu = V(), _ll = V();
function hosLegs(c) {
  if (!c.legs) {
    const m = c.model, find = n => { let f = null; m.traverse(o => { if (!f && o.isBone && (o.name === n || o.name.replace(/_\d+$/, '') === n)) f = o; }); return f; };
    c.legs = ['L', 'R'].map(sd => ({ up: find('UpperLeg' + sd), lo: find('LowerLeg' + sd), ft: find('Foot' + sd), sd: sd === 'L' ? 1 : -1 }));
  }
  for (const L of c.legs) {
    if (!L.up || !L.lo) continue;
    if (c.pose === 'seat') { _lu.set(L.sd * .12, -.1, 1); _ll.set(L.sd * .05, -1, .12); }
    else { _lu.set(L.sd * .1, -1, .12); _ll.set(L.sd * .04, -.12, -1); }
    aimBone(L.up, L.lo, _cw.copy(_lu.normalize()).applyQuaternion(c.root.quaternion));
    if (L.ft) aimBone(L.lo, L.ft, _cw.copy(_ll.normalize()).applyQuaternion(c.root.quaternion));
  }
}
// the doors of the hall: shut until the police go in
function hosDoorPose() { const L = LEVELS[levelId]; if (L && L.hostage && L.hostage.doors) for (const d of L.hostage.doors) d.g.rotation.y = d.closed + (d.open - d.closed) * HOS.doorOpen; }
function hosDoorSet(open) {
  const H = hosL(); HOS.doorOpen = open ? 1 : 0; hosDoorPose();
  if (H.doorSolids) for (const b of H.doorSolids) { const k = solids.indexOf(b); if (open && k >= 0) solids.splice(k, 1); if (!open && k < 0) solids.push(b); }
  rebuildGrid(); BRK.gen++;
}
function hosBreach() {
  const L = LEVELS[levelId], H = L.hostage;
  hosDoorSet(1);
  SFX.thump(V(H.door[0], 1.5, H.door[1]), 1); SFX.whoosh(.8); burst(V(H.door[0], 1.6, H.door[1]), 16, 'dust', V(0, 0, -1), 3);
  SM.dur = 3.4; SM.lo = .2; SM.t = SM.dur; // the police go in and the world slows right down
  hosDovesGo(); scarePigeons(P.pos, 80);
  showBanner('ভেতরে!', 'জিম্মিদের গায়ে যেন গুলি না লাগে', 2.4);
  hosEnter(HOS.i + 1, false);
  for (const f of HOS.foes) { f.alertT = G.time + .8; }
}
function hosTick(dt) {
  hosDiveTick(dt); brkTick(dt); hosDovesTick(dt);
  { const H0 = hosL(); if (H0 && !HOS.on && H0.doorSolids && H0.doorSolids.some(b => solids.includes(b))) hosDoorSet(1); } // exploring: the doors stand open
  if (!HOS.on || G.mode !== 'play' || !MIS.ui) return;
  const u = MIS.ui, H = hosL(); if (!H) return;
  const st = H.stages[HOS.i];
  for (const b of bots) { if (b.wasAlive && !b.alive && !b.benched && b.root.visible) hosRagdoll(b); b.wasAlive = b.alive; if (b.fall) hosFallTick(b, dt); }
  HOS.t += dt; HOS.hintT -= dt;
  if (HOS.lineT > 0) { HOS.lineT -= dt; if (HOS.lineT <= 0) u.sub.style.opacity = 0; }
  else if (HOS.lines.length) { const [w, s, d] = HOS.lines.shift(); u.who.textContent = w; u.say.textContent = s; u.sub.style.opacity = 1; HOS.lineT = d; SFX.beep(w === 'কন্ট্রোল রুম' ? 1180 : 520, 1); }
  u.beam.visible = !!HOS.mark && !HOS.done;
  if (HOS.mark) { u.beam.position.set(HOS.mark.x, 0, HOS.mark.z); u.beam.children[0].material.opacity = .22 + .14 * Math.sin(G.time * 5); }
  // the top bar: gang members down and left, and the stage
  $('sw').textContent = bn(HOS.got); $('sr').textContent = bn(Math.max(0, HOS.need - HOS.got)); $('clock').textContent = `${bn(HOS.i + 1)}/${bn(H.stages.length)}`; $('clock').style.color = '';
  const bossUp = !!(HOS.leader && HOS.leader.alive);
  u.boss.style.display = bossUp && !HOS.done ? 'block' : 'none'; $('tut').style.top = bossUp ? '112px' : '';
  if (bossUp) u.bossFill.style.width = clamp(HOS.leader.hp / HOS.boss.hp0 * 100, 0, 100) + '%';
  if (HOS.done) return;
  if (HOS.deadT > 0) { HOS.deadT -= dt; if (HOS.deadT <= 0) hosFade(() => hosEnter(HOS.i, true)); return; }
  if (HOS.failT > 0) { HOS.failT -= dt; if (HOS.failT <= 0) hosFade(() => hosEnter(HOS.i, true)); return; }
  // the boss with a hostage in front of him: hurt him badly and he throws her aside and fights
  if (HOS.leader && HOS.leader.alive) {
    const b = HOS.leader;
    if (HOS.shield && !HOS.boss.shoved && b.hp < HOS.boss.hp0 * .5) {
      HOS.boss.shoved = true; const c = HOS.shield; HOS.shield = null; hosFree(c); HOS.hos = HOS.hos.filter(x => x !== c);
      b.zone = st.leaderZone2 ? hosZone(...st.leaderZone2) : null; b.roam = null; hosSay([[b.name, pickR(Math.random, H.bossHurt), 3]]);
    }
    HOS.tauntT -= dt; if (HOS.tauntT <= 0) { HOS.tauntT = rand(9, 14); hosSay([[b.name, pickR(Math.random, H.taunts), 3]]); }
  }
  const held = HOS.hos.filter(c => c.alive && c.hostage === 1);
  if (HOS.sub === 'fight' && HOS.got >= HOS.need) {
    if (held.length) { HOS.sub = 'free'; hosObj('জিম্মিদের মুক্ত করুন', `কাছে গিয়ে E চাপুন · ${bn(held.length)} জন`); hosSay([['কন্ট্রোল রুম', st.clearLine || 'এলাকা পরিষ্কার! এবার জিম্মিদের বের করে আনুন।', 3.4]]); }
    else HOS.sub = 'next';
  }
  if (HOS.sub === 'free') {
    if (!held.length) HOS.sub = 'next';
    else {
      let best = null, bd = 1e9; for (const c of held) { const d = Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z); if (d < bd) { bd = d; best = c; } }
      HOS.mark = best.pos;
      $('tutp').textContent = `কাছে গিয়ে E চাপুন · বাকি ${bn(held.length)} জন`;
      if (bd < 1.8) { hosHint(`E চাপুন: ${best.name}কে মুক্ত করুন`); if (keys.KeyE) hosFree(best); }
    }
  }
  if (HOS.sub === 'next') {
    HOS.mark = null;
    if (st.door) { HOS.sub = 'door'; hosObj(st.doorObj[0], st.doorObj[1]); if (st.doorLine) hosSay([st.doorLine]); }
    else if (HOS.i + 1 < H.stages.length) { HOS.sub = 'wait'; HOS.t = 0; }
    else { if (HOS.hos.every(c => c.saved || !c.alive)) hosWin(); else { HOS.sub = 'leave'; hosObj('জিম্মিরা বেরিয়ে যাচ্ছেন', 'ওদের নিরাপদে বেরোতে দিন'); } }
  }
  if (HOS.sub === 'leave' && HOS.hos.every(c => c.saved || !c.alive)) hosWin();
  if (HOS.sub === 'wait' && HOS.t > 2.2) hosEnter(HOS.i + 1, false);
  if (HOS.sub === 'door') {
    HOS.mark = V(H.door[0], 0, H.door[1]);
    if (hosNear(H.door[0], H.door[1], 2.4)) { hosHint(st.doorHint || 'E চাপুন: দরজা ভেঙে ভেতরে ঢুকুন'); if (keys.KeyE) { HOS.mark = null; hosBreach(); } }
  }
  if (st.tick) st.tick(dt);
}

export { BRK, DIVE, HOS, HOS_BOSS, HOS_GAL_MOSQUE, HOS_GANG, RAP, brkBreak, brkClear, brkDyn, brkFrags, brkHitDecal, brkImpact, brkKick, brkProp, brkReset, brkTick, hosAC, hosAim, hosBreach, hosCandleStand, hosChair, hosChandelier, hosCheck, hosChips, hosCivTick, hosClock, hosDive, hosDoveRM, hosDovesReset, hosEnter, hosFan, hosGal, hosHallDoves, hosHurt, hosHymnBoard, hosJug, hosMats, hosPew, hosPipe, hosPostTick, hosRagdoll, hosRail, hosSconce, hosShoeRack, hosSpeaker, hosStandFan, hosStart, hosTick, hosTube, hosUnrag, hosVase, hosYardDoves };
