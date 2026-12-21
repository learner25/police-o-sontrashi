import '../cams/bulletCam.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, bn, clamp } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { SFX } from '../levels/street/metro.js';
import { burst, impact } from '../fx/effects.js';
import { debris } from '../fx/hangingDebris.js';
import { glassHit, hitPane, panes } from '../physics/glass.js';
import { kickVehicle } from '../physics/vehicles.js';
import { clothShot, cloths } from '../physics/cloth.js';
import { MODELS } from './models.js';
import { KC } from '../cams/bulletCam.js';
import { startKnifeCam } from '../cams/knifeCam.js';
import { G, P, W, kcam, toast } from '../game/state.js';
import { TUT } from '../game/tutorial.js';
import { tpOn } from '../actors/playerBody.js';
import { damage, trace } from '../game/combat.js';

/* ---------------- butterfly knife: twirls in the hand, right click throws it ---------------- */
// The pose of a balisong flip, s from 0 to 1: handle B swings over the blade, the blade folds back (closed),
// the closed knife rolls in the fingers, then it all swings open again. Returns [blade swing, handle B swing, roll].
// One run of the routine, s from 0 to 1: the hand lifts the knife, the wrist snaps and the bite handle swings
// out, the blade swings shut, the closed knife spins twice round the index finger as the hand brings it in
// towards the middle, then two more snaps flip it open and it settles back. Flips overshoot and bounce back.
const sstep = (s, a, b) => { const x = clamp((s - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const sback = (s, a, b) => { const x = clamp((s - a) / (b - a), 0, 1), c = 2.1; return x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const bump = (s, a, b, c, d) => sstep(s, a, b) - sstep(s, c, d);
const BAL = { th: 0, ps: 0, sp: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
function balAnim(s) {
  const B = BAL, up = bump(s, 0, .12, .86, 1), mid = bump(s, .3, .42, .6, .72);
  B.ps = Math.PI * (sback(s, .06, .2) + sback(s, .76, .9));
  B.th = Math.PI * (sback(s, .18, .34) + sback(s, .62, .78));
  B.sp = -Math.PI * 4 * sstep(s, .36, .6);
  B.x = -.05 * mid - .012 * up; B.y = .03 * up + .016 * bump(s, .34, .44, .56, .66); B.z = -.03 * mid;
  B.rz = .4 * bump(s, 0, .08, .1, .16) - .52 * bump(s, .1, .16, .2, .28) + .36 * bump(s, .22, .3, .36, .44) + .42 * bump(s, .58, .64, .68, .74) - .44 * bump(s, .7, .76, .82, .9);
  B.rx = .2 * up - .14 * bump(s, .12, .18, .2, .26) - .14 * bump(s, .66, .72, .74, .8) + .22 * bump(s, .36, .44, .54, .62);
  B.ry = -.3 * mid;
  return B;
}
const BAL_CLICKS = [.17, .31, .75, .87], TWIRL_T = 2.0;
const TK_SPEED = 32, TK_G = 4.5, TK_STEP = 1 / 240, TK_TRAIL = .055, TK_MAX = 3;
const TK_DMG = { head: 200, body: 80, legs: 55 };
const trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const thrown = [];
for (let i = 0; i < 6; i++) {
  const m = MODELS.knife(false); m.scale.setScalar(1.15); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); m.visible = false; scene.add(m);
  const N = 40, g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
  for (let k = 0; k < N - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  g.setIndex(idx);
  const trail = new THREE.Mesh(g, trailMat); trail.frustumCulled = false; trail.visible = false; scene.add(trail);
  thrown.push({ m, trail, N, pos: V(), cpos: V(), vel: V(), acc: 0, age: 0, roll: 0, state: 'off', hist: [], victim: null, wide: .035 });
}
// afterimages for the knife cam
const ghosts = [];
for (let i = 0; i < 5; i++) {
  const m = MODELS.knife(false); m.scale.setScalar(1.15); m.visible = false;
  const gm = new THREE.MeshBasicMaterial({ color: 0xd9dde6, transparent: true, opacity: .34 - i * .06, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.traverse(o => { if (o.isMesh) o.material = gm; }); scene.add(m); ghosts.push(m);
}
const _kd = V(), _kq = new THREE.Quaternion(), _kt = V(), _cs = V();
// point along the flight, then the tumble: end over end, the point dipping first, in the vertical plane of the throw
function orientKnife(k) { k.m.position.copy(k.pos); k.m.lookAt(_kt.copy(k.pos).sub(k.vel)); k.m.rotateX(k.spin); }
const TIP = V(0, .004, -.128);
function spawnThrown(p, v, w) {
  const k = thrown.find(t => t.state === 'off') || thrown.reduce((a, b) => (a.age > b.age ? a : b));
  if (k.m.parent !== scene) scene.add(k.m);
  Object.assign(k, { state: 'fly', acc: 0, age: 0, spin: 0, w, g: TK_G, victim: null, wide: .016, trailT: TK_TRAIL }); k.hist.length = 0;
  k.pos.copy(p); k.cpos.copy(p); k.vel.copy(v); k.m.visible = true; orientKnife(k); return k;
}
// one fixed step, the same in flight and in the prediction, so the knife cam knows where the knife will land
function stepKnife(p, v, dir, grav = TK_G) {
  v.y -= grav * TK_STEP; const len = v.length() * TK_STEP; dir.copy(v).normalize();
  return { len, res: trace(P, p, dir, len + .02) };
}
function predictThrow(start, vel) {
  const p = start.clone(), v = vel.clone(), dir = V();
  for (let t = 0; t < 4; t += TK_STEP) {
    const { len, res } = stepKnife(p, v, dir);
    if (res.actor) return { actor: res.actor, part: res.part, t };
    if (res.wall && res.t <= len + .02) return { wall: res.wall, t };
    p.addScaledVector(dir, len);
  }
  return null;
}
// glass and cloth are swept in back-to-back segments, so a pane or a sheet is struck once as the knife passes
// (glassHit looks .25 past the end of what it is given, hence the shift)
const _ks = V();
function sweepKnife(k, d, extra) {
  const L = k.cpos.distanceTo(k.pos) + extra;
  if (panes.length) glassHit(_ks.copy(k.cpos).addScaledVector(d, -.25), d, extra ? L : L - .25, null, .9);
  if (cloths.length) clothShot(k.cpos, d, L, .6);
  k.cpos.copy(k.pos);
}
function flyKnife(k, dt) {
  if (k.state !== 'fly') return;
  k.acc += dt;
  while (k.acc >= TK_STEP && k.state === 'fly') {
    k.acc -= TK_STEP;
    const { len, res } = stepKnife(k.pos, k.vel, _kd, k.g);
    if (res.actor) { sweepKnife(k, _kd, res.t); knifeHitsActor(k, res, _kd); break; }
    if (res.wall && res.t <= len + .02) { sweepKnife(k, _kd, res.t); knifeHitsWall(k, res.wall, _kd); break; }
    k.pos.addScaledVector(_kd, len); k.age += TK_STEP; k.spin = k.w * k.age;
    if (k.pos.distanceToSquared(k.cpos) > .36) sweepKnife(k, _kd, 0);
    orientKnife(k); k.m.updateMatrixWorld();
    k.hist.push({ p: k.pos.clone(), tip: k.m.localToWorld(TIP.clone()), q: k.m.quaternion.clone(), t: k.age });
    while (k.hist.length > k.N || k.hist[0].t < k.age - k.trailT) k.hist.shift();
    if (k.age > 4) { k.state = 'off'; k.m.visible = false; } // lost over the wall
  }
}
function knifeHitsActor(k, res, dir) {
  const a = res.actor, part = res.part || 'body';
  k.pos.addScaledVector(dir, Math.max(0, res.t - .1)); k.spin = Math.round(k.spin / (Math.PI * 2)) * Math.PI * 2; orientKnife(k);
  k.state = 'stuck'; k.victim = a; k.m.updateMatrixWorld(true); (a.inner || a.root).updateMatrixWorld(true); (a.inner || a.root).attach(k.m);
  SFX.stab(); burst(k.pos.clone().addScaledVector(dir, .1), 14, 'blood', dir, 2);
  damage(a, TK_DMG[part] || TK_DMG.body, P, part, 'প্রজাপতি ছুরি', .15);
  G.knifeWound = true; if (!a.alive) G.knifeKill = true;
}
function knifeHitsWall(k, hit, dir) {
  const box = hit.box !== 'floor' ? hit.box : null;
  if (box && box.veh) return knifeHitsVehicle(k, hit, dir, box.veh);
  impact(hit, dir.clone(), { dmg: 26 }, P);
  if (box && box.m && box.m[0] === 'c' && k.vel.length() > 6) return ricochet(k, hit.p, hit.n); // steel won't take it
  stickKnife(k, hit.p, dir); SFX.thunk(hit.p);
}
function ricochet(k, p, n) { k.vel.reflect(n).multiplyScalar(.22); k.pos.copy(p).addScaledVector(n, .03); k.cpos.copy(k.pos); k.g = 11; k.w *= .5; SFX.ping(p); }
function stickKnife(k, p, dir, parent) {
  k.pos.copy(p).addScaledVector(dir, -.1); k.spin = Math.round(k.spin / (Math.PI * 2)) * Math.PI * 2; orientKnife(k); k.state = 'stuck'; k.hist.length = 0;
  if (parent) { k.m.updateMatrixWorld(true); parent.updateMatrixWorld(true); parent.attach(k.m); }
}
// a vehicle's collision box is only a box: find what the blade really meets inside it. Glass cracks or shatters
// (and the knife carries on into the cab), canvas and seats take the blade, painted steel throws it off
const _rc = new THREE.Raycaster();
function knifeHitsVehicle(k, hit, dir, veh) {
  veh.g.updateMatrixWorld(true); _rc.set(_ks.copy(hit.p).addScaledVector(dir, -.3), dir); _rc.far = 5.5;
  for (const h of _rc.intersectObjects(veh.hitList || veh.g.children, false)) {
    if (!h.object.visible) continue;
    const pane = panes.find(p => p.m === h.object);
    kickVehicle(veh, h.point, dir, .8);
    if (pane) { if (pane.hp <= 0) continue; hitPane(pane, h.point, dir, .9); if (pane.hp > 0) { stickKnife(k, h.point, dir, veh.g); SFX.thunk(h.point); return; } continue; }
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : hit.n.clone(); if (n.dot(dir) > 0) n.negate();
    debris({ p: h.point, n, box: hit.box }, dir, .8);
    if (veh.kind === 'rickshaw' || veh.kind === 'cng' || k.vel.length() < 6) { stickKnife(k, h.point, dir, veh.g); SFX.thunk(h.point); }
    else ricochet(k, h.point, n);
    return;
  }
  ricochet(k, hit.p, hit.n);
}
function drawTrail(k) {
  const H = k.hist, n = Math.min(H.length, k.N);
  if (k.state !== 'fly' || n < 2) { k.trail.visible = false; return; }
  const pos = k.trail.geometry.attributes.position.array, col = k.trail.geometry.attributes.color.array, cam = camera.position;
  for (let i = 0; i < k.N; i++) {
    const h = H[Math.max(0, n - 1 - i)], hn = H[Math.max(0, n - 2 - i)], f = i < n ? 1 - i / (n - 1) : 0;
    _kd.subVectors(h.tip, hn.tip); if (_kd.lengthSq() < 1e-8) _kd.copy(k.vel); _kd.normalize();
    _kt.copy(h.tip); // the streak is drawn by the point of the blade, so it curls as the knife tumbles
    _cs.subVectors(cam, _kt).cross(_kd).normalize().multiplyScalar(k.wide * (.2 + .8 * f));
    pos[i * 6] = _kt.x + _cs.x; pos[i * 6 + 1] = _kt.y + _cs.y; pos[i * 6 + 2] = _kt.z + _cs.z;
    pos[i * 6 + 3] = _kt.x - _cs.x; pos[i * 6 + 4] = _kt.y - _cs.y; pos[i * 6 + 5] = _kt.z - _cs.z;
    const c = Math.min(1, i / 4) * f * f; col[i * 6] = col[i * 6 + 3] = c; col[i * 6 + 1] = col[i * 6 + 4] = c * .93; col[i * 6 + 2] = col[i * 6 + 5] = c * .85;
  }
  k.trail.geometry.attributes.position.needsUpdate = true; k.trail.geometry.attributes.color.needsUpdate = true; k.trail.visible = true;
}
function updateThrownAll(dt) { for (const k of thrown) { flyKnife(k, dt); drawTrail(k); } }
function clearThrown() { for (const k of thrown) { k.state = 'off'; k.m.visible = false; k.trail.visible = false; if (k.m.parent !== scene) scene.add(k.m); } for (const g of ghosts) g.visible = false; }
function pickupKnives() {
  if (W.knives >= TK_MAX) return;
  for (const k of thrown) {
    if (k.state !== 'stuck' || (k.victim && k.victim.alive)) continue;
    k.m.getWorldPosition(_kt);
    if (Math.hypot(_kt.x - P.pos.x, _kt.z - P.pos.z) < 1.4 && Math.abs(_kt.y - P.pos.y - .9) < 1.6) {
      k.state = 'off'; k.m.visible = false; if (k.m.parent !== scene) scene.add(k.m);
      W.knives++; SFX.pickup(); toast(`প্রজাপতি ছুরি তুলে নিলেন · এখন ${bn(W.knives)}টি`, 1400);
      if (W.knives >= TK_MAX) return;
    }
  }
}
function throwKnife() {
  if (W.knives <= 0 || KC.on) return;
  TUT.f.knife = true;
  W.knives--; W.cd = .5; W.knifeA = 1; W.knifeAlt = true; W.twirl = -1; W.twirlWait = 1.4; SFX.swish();
  const eye = tpOn() ? V(P.pos.x, P.pos.y + P.eye(), P.pos.z) : camera.position.clone(), d = camera.getWorldDirection(V());
  const r = trace(P, camera.position, d, 60), aim = camera.position.clone().addScaledVector(d, r.t);
  const right = V(1, 0, 0).applyQuaternion(camera.quaternion);
  const start = eye.addScaledVector(right, .12).addScaledVector(d, .35); start.y -= .06;
  const dist = Math.max(1, start.distanceTo(aim)), tf = dist / TK_SPEED;
  const dir = aim.sub(start).normalize(); dir.y += .5 * TK_G * tf * tf / dist; dir.normalize();
  const vel = dir.multiplyScalar(TK_SPEED).add(V(P.vel.x * .5, 0, P.vel.z * .5));
  // spin it so it makes whole turns by the time it lands: point first, the way a thrower judges it
  const pr = predictThrow(start, vel), T = pr ? Math.max(.06, pr.t) : .7, turns = Math.max(1, Math.round(T * 3.2));
  const k = spawnThrown(start, vel, -Math.PI * 2 * turns / T);
  // every throw is filmed: the camera rides the knife until it lands, wherever that is
  if (kcam && !KC.on) {
    const a = pr && pr.actor, dmg = a ? TK_DMG[pr.part] || TK_DMG.body : 0, eff = a && a.armor > 0 && pr.part !== 'legs' ? dmg * .85 : dmg, lethal = !!a && a.hp - eff <= 0;
    startKnifeCam(k, a || null, lethal, pr ? pr.t : .9);
  }
}

export { BAL_CLICKS, TK_MAX, TK_TRAIL, TWIRL_T, _cs, _kd, _kt, balAnim, clearThrown, drawTrail, flyKnife, ghosts, pickupKnives, sstep, throwKnife, thrown, updateThrownAll };
