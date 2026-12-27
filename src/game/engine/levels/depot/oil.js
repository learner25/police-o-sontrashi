import '../../physics/hooks.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../../core/util.js';
import { camera, scene } from '../../core/renderer.js';
import { envUsers } from '../../world/sky.js';
import { LSHOT } from '../builder.js';
import { pxBlast, pxdWave } from '../physx/kit.js';
import { los } from '../../physics/rays.js';
import { SFX } from '../street/metro.js';
import { fxAdd } from '../../fx/effects.js';
import { FALLBACK, _tc, _zeroM, floorMat, makePool, matCol, spawnBit, updatePool } from '../../physics/debris.js';
import { clearPool } from '../../fx/feathers.js';
import { SNX, dustTexes, fbm3, spawnDust, windT } from '../../fx/wind.js';
import { hitPane, panes, screenUV, vec3, viewportSharedTexture } from '../../physics/glass.js';
import { kickVehicle, vehicles } from '../../physics/vehicles.js';
import { gustCol } from '../../world/dust.js';
import { flyers, liftFlyer } from '../../world/litter.js';
import { KC } from '../../cams/bulletCam.js';
import { G, P, actors, bots } from '../../game/state.js';
import { civs, scareCivs } from '../../actors/civilians.js';
import { damage } from '../../game/combat.js';
import { __set_hurtA, hurtA } from '../../game/player.js';
import { SM } from '../../game/slowmo.js';

/* ---------------- the container depot's oil: drums that leak when shot, spills that burn, and slow-motion explosions ---------------- */
// A round through a drum opens a leak; oil runs out of the hole and pools on the ground. Sparks, fire and blasts light the
// pools, fire cooks the drums next to it, and a drum that goes up throws the world into bullet time: a fireball, burning oil
// flung out, debris tumbling in slow motion and a shock wave that ripples out through the air, bending what is behind it.
const OIL = { drums: [], spills: [], waves: [], light: null, lightK: 0, live: false, drumIM: null, stumpIM: null, crackT: 0 };
const ENV_SRC = { name: 'বিস্ফোরণ', team: -2, isPlayer: false, kills: 0, pos: V(), alive: true };
const _ob = V(), _oc = V(), _od = V(), _oq = new THREE.Quaternion(), _om = new THREE.Matrix4(), _os = V(), _oe = new THREE.Euler();
// the slick: a dark, glossy, ragged-edged pool with a faint rainbow sheen
const oilTex = (() => {
  const S = 192, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S - .5, v = y / S - .5, r = Math.sqrt(u * u + v * v) * 2, a = Math.atan2(v, u);
    const n = fbm3(Math.cos(a) * 1.3 + 4.1, Math.sin(a) * 1.3, 2.7, 3) * .5 + .5, edge = clamp((1 - r) * 3.2 + (n - .5) * 1.6, 0, 1);
    const sheen = Math.max(0, SNX(u * 5, v * 5, 9.1)) * .5, i = (y * S + x) * 4;
    d[i] = 18 + sheen * 70; d[i + 1] = 14 + sheen * 50 * (1 + SNX(u * 3, v * 3, 2)); d[i + 2] = 12 + sheen * 90; d[i + 3] = 255 * Math.pow(edge, .7) * (.82 + .18 * n);
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(.5, 'rgba(255,120,40,.45)'); r.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const spillGeo = new THREE.CircleGeometry(1, 30); spillGeo.rotateX(-Math.PI / 2);
const spills = [];
for (let i = 0; i < 44; i++) {
  const mat = new THREE.MeshStandardMaterial({ map: oilTex, transparent: true, depthWrite: false, roughness: .06, metalness: .65, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -3 - (i % 4) });
  envUsers.push(mat);
  const m = new THREE.Mesh(spillGeo, mat); m.visible = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  const glow = new THREE.Mesh(spillGeo, new THREE.MeshBasicMaterial({ map: glowTex, ...fxAdd, opacity: 0 })); glow.visible = false; scene.add(glow);
  spills.push({ m, glow, on: false, x: 0, z: 0, r: 0, rT: 0, rMax: 2, burn: 0, burnt: false, src: null, flameAcc: 0, i });
}
// drops of oil: from the holes in a drum to the ground, or burning blobs thrown out by a blast
const dropIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 6, 4), new THREE.MeshStandardMaterial({ color: 0x17100a, roughness: .12, metalness: .55 }), 520);
dropIM.frustumCulled = false; dropIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(dropIM);
const drops = []; for (let i = 0; i < 520; i++) { dropIM.setMatrixAt(i, _zeroM); drops.push({ p: V(), v: V(), on: false, fire: false, drum: null, acc: 0 }); }
let dropI = 0, dropsLive = false;
// flames: additive wisps of the dust textures, white-hot to orange to a dull red as they rise
const flames = [];
for (let i = 0; i < 260; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexes[i % 3], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; s.v = V(); s.life = 0; s.max = 1; s.s0 = 0; s.s1 = 1; s.heat = 1; scene.add(s); flames.push(s); }
let flameI = 0;
function spawnFlame(p, v, s0, s1, life, heat = 1) {
  const s = flames[flameI++ % flames.length];
  s.position.copy(p); s.v.copy(v); s.life = s.max = life; s.s0 = s0; s.s1 = s1; s.heat = heat; s.material.rotation = rand(0, 6.28); s.visible = true; s.scale.setScalar(s0);
}
// blast debris: torn drum skin, chunks of concrete and glowing scraps, tumbling in bullet time
const blastBits = makePool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .55, metalness: .45 }), 700); blastBits.slow = .5;
// the shock wave: thin rings of disturbed air, and a shell that bends the picture behind it like a lens
const waveRingGeo = new THREE.RingGeometry(.955, 1, 96);
const waveRings = [];
for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(waveRingGeo, new THREE.MeshBasicMaterial({ color: 0xe6f2ff, ...fxAdd, opacity: 0 })); m.visible = false; scene.add(m); waveRings.push({ m, life: 0, max: 1, r0: 0, r1: 1, op: 0, face: false }); }
let waveRingI = 0;
function warpMat() {
  const { uniform, normalView } = THREE.TSL;
  const k = uniform(0), m = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: .1, metalness: 0, envMapIntensity: .25, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const rim = normalView.z.abs().oneMinus();
  m.emissiveNode = viewportSharedTexture(screenUV.add(normalView.xy.mul(rim).mul(k))).rgb.add(vec3(.05, .07, .09).mul(rim));
  m.warpK = k; return m;
}
const warps = [];
for (let i = 0; i < 4; i++) {
  let mat; try { mat = warpMat(); } catch { mat = new THREE.MeshBasicMaterial({ color: 0xcfe4ff, ...fxAdd, opacity: 0 }); }
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat); m.visible = false; m.renderOrder = 3; scene.add(m); warps.push({ m, on: false });
}

function oilClear() {
  for (const s of spills) { s.on = false; s.m.visible = false; s.glow.visible = false; }
  for (let i = 0; i < drops.length; i++) { drops[i].on = false; dropIM.setMatrixAt(i, _zeroM); } dropIM.instanceMatrix.needsUpdate = true; dropsLive = false;
  for (const f of flames) f.visible = false;
  for (const r of waveRings) r.m.visible = false;
  for (const w of warps) { w.on = false; w.m.visible = false; }
  clearPool(blastBits); OIL.waves.length = 0; OIL.live = false; OIL.lightK = 0;
  if (OIL.light) OIL.light.intensity = 0;
}
// a new level: forget the last one's drums (their meshes went with the level)
function oilForget() { oilClear(); OIL.drums.length = 0; OIL.light = null; OIL.drumIM = OIL.stumpIM = null; OIL.cranes = []; }

/* ---- drums, tank wagons and the fuel bowser: what can burn, and how hard it goes up ---- */
const OIL_KIND = {
  drum: { hp: 120, oil: 1, leaks: 4, R: 6.5, big: 1, chain: 3.6, rMax: 2.2, spark: .1 },
  tank: { hp: 420, oil: 4, leaks: 7, R: 11, big: 1.8, chain: 7, rMax: 4.6, spark: .04 },
  bowser: { hp: 330, oil: 3, leaks: 6, R: 10, big: 1.6, chain: 6.5, rMax: 4, spark: .05 },
};
function addOilDrum(kind, x, z, box, o = {}) {
  const K = OIL_KIND[kind];
  const d = { kind, K, x, z, box, h0: box.max.y, hp: K.hp, oil: K.oil, leaks: [], state: 0, cook: 0, fireT: 0, src: null, spill: null, col: o.col || new THREE.Color(0xb3261e), inst: o.inst ?? -1, mesh: o.mesh || null, mat: o.mat || null, mat0: o.mat ? o.mat.color.clone() : null, top: o.top || box.max.y };
  box.oil = d; OIL.drums.push(d); return d;
}
function drumMatrix(d, on) {
  if (d.inst < 0 || !OIL.drumIM) return;
  if (on) { _om.compose(_ob.set(d.x, .46, d.z), _oq.setFromEuler(_oe.set(0, d.inst * 1.7, 0)), _os.set(1, 1, 1)); OIL.drumIM.setMatrixAt(d.inst, _om); OIL.stumpIM.setMatrixAt(d.inst, _zeroM); }
  else { OIL.drumIM.setMatrixAt(d.inst, _zeroM); _om.compose(_ob.set(d.x, .2, d.z), _oq.setFromEuler(_oe.set(rand(-.2, .2), rand(0, 6), rand(-.2, .2))), _os.set(1.1, 1, 1.1)); OIL.stumpIM.setMatrixAt(d.inst, _om); }
  OIL.drumIM.instanceMatrix.needsUpdate = true; OIL.stumpIM.instanceMatrix.needsUpdate = true;
}
// a new round: every drum full and whole again, the yard clean
function oilRound() {
  oilClear();
  for (const d of OIL.drums) {
    Object.assign(d, { hp: d.K.hp, oil: d.K.oil, state: 0, cook: 0, fireT: 0, src: null, spill: null }); d.leaks.length = 0; d.box.max.y = d.h0;
    drumMatrix(d, true);
    if (d.mesh) { d.mesh.position.set(d.mesh.userData.x, 0, d.mesh.userData.z); d.mesh.rotation.set(0, d.mesh.userData.ry, 0); }
    if (d.mat) { d.mat.color.copy(d.mat0); d.mat.roughness = d.mat.userData.r0; }
  }
  for (const c of OIL.cranes || []) { c.ax = c.az = c.wx = c.wz = 0; }
}
const srcOk = s => s && (s.isPlayer || s.team === 0 || s.team === 1) ? s : null;
function oilHit(hit, dir, w, src) {
  const d = hit.box !== 'floor' && hit.box && hit.box.oil;
  if (!d) {
    if (hit.box === 'floor') for (const s of spills) if (s.on && !s.burnt && Math.hypot(hit.p.x - s.x, hit.p.z - s.z) < s.r * .9) { oilSplash(hit.p, _od.set(0, 1, 0), 10, s.burn > 0); if (s.burn <= 0 && Math.random() < .05) igniteSpill(s, src); break; }
    return;
  }
  if (d.state === 2) return;
  if (d.kind !== 'drum' && hit.p.y < 1.2) return; // the wagon's frame and wheels, not the tank
  d.hp -= (w && w.dmg) || 20; if (srcOk(src)) d.src = src;
  if (d.oil > 0 && d.leaks.length < d.K.leaks) d.leaks.push({ p: hit.p.clone().addScaledVector(hit.n, .02), n: hit.n.clone(), acc: 0 });
  oilSplash(hit.p, hit.n, 7, false);
  if (d.state === 0 && d.hp <= 0) cookOff(d, .05);
  else if (d.state === 0 && Math.random() < d.K.spark) cookOff(d, d.kind === 'drum' ? 2.4 : 3.2); // a spark lit the oil at the hole
  else if (d.state === 1 && d.hp <= 0) d.cook = Math.min(d.cook, .05);
  OIL.live = true;
}
function cookOff(d, t) { if (d.state !== 0) return; d.state = 1; d.cook = t; OIL.live = true; }
function oilSplash(p, n, k, fire) {
  for (let i = 0; i < k; i++) {
    const o = drops[dropI++ % drops.length];
    o.p.copy(p); o.v.copy(n).multiplyScalar(rand(.8, 2.4)).add(_od.set(gauss() * 1.2, rand(.6, 2.4), gauss() * 1.2));
    o.on = true; o.fire = fire && i < 2; o.drum = null; o.acc = 0;
  }
  dropsLive = true; OIL.live = true;
}
function newSpill(x, z, rMax) {
  let s = spills.find(q => !q.on); if (!s) s = spills.reduce((a, b) => (a.burn > 0 ? b : a.r < b.r ? a : b));
  Object.assign(s, { on: true, x, z, r: .05, rT: .05, rMax, burn: 0, burnt: false, src: null, flameAcc: 0 });
  s.m.position.set(x, .022 + s.i * .0006, z); s.m.rotation.y = rand(0, 6.28); s.m.scale.setScalar(.05); s.m.visible = true; s.m.material.color.setHex(0xffffff);
  s.glow.position.set(x, .05 + s.i * .0006, z); s.glow.visible = false; s.glow.material.opacity = 0;
  return s;
}
function igniteSpill(s, src) { if (!s.on || s.burnt || s.burn > 0) return; s.burn = 7 + s.r * 2.2; s.src = srcOk(src); s.glow.visible = true; OIL.live = true; }

/* ---- the explosion ---- */
function explodeOil(d) {
  if (d.state === 2) return;
  d.state = 2; d.leaks.length = 0;
  const K = d.K, big = K.big, c = V(d.x, d.kind === 'drum' ? .6 : 2.3, d.z), from = V(d.x, d.box.max.y + .3, d.z);
  const src = d.src || ENV_SRC;
  pxBlast(c, 6.5 * big, 7 * big);
  if (d.kind === 'drum') { drumMatrix(d, false); d.box.max.y = d.box.min.y + .42; }
  if (d.mat) { d.mat.color.setHex(0x17120e); d.mat.roughness = 1; d.fireT = 14; }
  if (d.mesh) { d.mesh.position.y = .12; d.mesh.rotation.z = rand(-.06, .06); d.mesh.rotation.x = rand(-.04, .04); }
  // flash, fireball, smoke
  if (OIL.light) { OIL.light.position.set(d.x, c.y + 1.2, d.z); OIL.lightK = 1; OIL.lightBig = big; }
  for (let i = 0; i < 30 * big; i++) {
    _od.set(gauss(), Math.abs(gauss()) * .9 + .2, gauss()).normalize();
    spawnFlame(_ob.copy(c).addScaledVector(_od, rand(0, .5) * big), _od.clone().multiplyScalar(rand(2.5, 8) * big), rand(.5, .9) * big, rand(1.8, 3.4) * big, rand(.6, 1.25), 1);
  }
  for (let i = 0; i < 10 * big; i++) spawnDust(_ob.set(d.x + gauss() * big, c.y + rand(.4, 2) * big, d.z + gauss() * big), _od.set(gauss() * .4, 1, gauss() * .4), _tc.setRGB(.16, .14, .13), 2.6 * big);
  // debris: torn skin, scraps that glow, bits of the slab under it
  const skin = d.col, fcol = matCol(floorMat) || FALLBACK.wall;
  for (let i = 0; i < 46 * big; i++) {
    _od.set(gauss(), Math.abs(gauss()) + .35, gauss()).normalize().multiplyScalar(rand(4, 15) * Math.sqrt(big));
    const k = Math.random(), s = rand(.05, .2) * (k < .5 ? 1 : .6);
    if (k < .5) spawnBit(blastBits, c, _od, s * rand(1, 2.2), s * .1, s * rand(.8, 1.6), _tc.copy(skin).multiplyScalar(Math.random() < .4 ? .25 : rand(.6, 1)), rand(8, 14), null);
    else if (k < .75) spawnBit(blastBits, c, _od, s * .35, s * .35, s * rand(.5, 1.2), _tc.setRGB(5, 2.2, .6), rand(.3, 1.2), null);
    else spawnBit(blastBits, _ob.set(c.x, .1, c.z), _od, s, s * .7, s * .9, _tc.copy(fcol).multiplyScalar(rand(.6, 1)), rand(8, 14), null);
  }
  // the shock wave
  const wv = { c: c.clone(), R: K.R, big, t: 0, speed: 24, src, from, hit: new Set(), rk: 0, dacc: 0, warp: warps.find(w => !w.on) || null, panes: new Set(), cars: new Set() };
  if (wv.warp) { wv.warp.on = true; wv.warp.m.visible = true; wv.warp.m.position.copy(c); wv.warp.m.scale.setScalar(.3); }
  OIL.waves.push(wv);
  // burning oil flung out, and what is left of it pooled and burning where it stood
  for (let i = 0; i < 5 * big; i++) {
    const o = drops[dropI++ % drops.length]; o.p.copy(c); o.v.set(gauss() * 5, rand(3, 7), gauss() * 5).multiplyScalar(Math.sqrt(big)); o.on = true; o.fire = true; o.drum = null; o.acc = 0;
  }
  dropsLive = true;
  const left = d.spill && d.spill.on ? d.spill : newSpill(d.x + gauss() * .3, d.z + gauss() * .3, K.rMax);
  left.rT = Math.max(left.rT, K.rMax * .8); left.rMax = Math.max(left.rMax, K.rMax); left.burn = 0; left.burnt = false; igniteSpill(left, src);
  for (const s of spills) if (s.on && Math.hypot(s.x - d.x, s.z - d.z) < K.R * .7 + s.r) igniteSpill(s, src);
  // drums nearby go up a moment later, one after another
  for (const e of OIL.drums) if (e !== d && e.state < 2) { const r = Math.hypot(e.x - d.x, e.z - d.z); if (r < K.chain) { if (e.state === 0) { e.state = 1; e.cook = .2 + r * .09; } else e.cook = Math.min(e.cook, .2 + r * .09); if (!e.src) e.src = d.src; } }
  SFX.blast(c, big);
  startBlastSlowmo(c);
  scareCivs(c, 34);
  for (const b of bots) if (b.alive && b.pos.distanceTo(c) < 30 && !b.target) { b.lastKnown = c.clone(); b.lastSeen = G.time - 2; b.alertT = G.time; }
  if (LSHOT) LSHOT(c, 30);
  OIL.live = true;
}
function startBlastSlowmo(c) {
  if (G.mode !== 'play' || KC.on || c.distanceTo(camera.position) > 60) return;
  const was = SM.t > 0; SM.lo = .2; SM.dur = 3.4; SM.t = was ? SM.dur * .93 : SM.dur;
}
function waveRing(c, y, r1, life, op, face) {
  const r = waveRings[waveRingI++ % waveRings.length];
  r.m.position.set(c.x, y, c.z); if (face) r.m.lookAt(camera.position); else r.m.rotation.set(-Math.PI / 2, 0, 0);
  Object.assign(r, { life, max: life, r0: .4, r1, op, face }); r.m.scale.setScalar(.4); r.m.material.opacity = op; r.m.visible = true;
}
// the front of the wave reaches someone: knocked about, hurt if nothing stood in the way
function waveHits(w, a, d) {
  const k = 1 - d / w.R, chest = a.isPlayer ? a.head() : a.chest();
  const open = los(w.from, chest) || los(w.c, chest);
  if (a.isPlayer) {
    const sh = clamp(1.6 - d / w.R, 0, 1.3) * w.big;
    P.punchP += .07 * sh; P.punchY += gauss() * .06 * sh; __set_hurtA(Math.min(1, hurtA + .25 * sh));
    if (open && d < w.R * 1.2) { _od.subVectors(P.pos, w.c).setY(0).normalize(); P.vel.addScaledVector(_od, 9 * clamp(k + .2, 0, 1) * w.big); P.vel.y = Math.max(P.vel.y, 3.5 * clamp(k + .3, 0, 1)); P.onGround = false; }
  }
  if (d >= w.R || !open) return;
  let src = w.src;
  if (a === src) src = ENV_SRC; else if (src !== ENV_SRC && !a.isCiv && a.team === src.team) return; // no friendly fire
  ENV_SRC.pos.copy(w.c);
  damage(a, (25 + 160 * Math.pow(k, 1.2)) * w.big, src, 'body', 'বিস্ফোরণ', .25);
}

/* ---- every frame ---- */
function updateOil(dt) {
  if (OIL.light && OIL.lightK > 0) { OIL.lightK = Math.max(0, OIL.lightK - dt * 2.2); OIL.light.intensity = 320 * OIL.lightBig * OIL.lightK * OIL.lightK; }
  updateCranes(dt);
  if (!OIL.live) return;
  let any = false;
  // drums: leaking, cooking, going up
  for (const d of OIL.drums) {
    if (d.state === 2) { if (d.fireT > 0) { d.fireT -= dt; any = true; if (Math.random() < dt * 18) spawnFlame(_ob.set(d.x + gauss() * 2.5, d.top + .2, d.z + gauss() * .6), _od.set(gauss() * .3, rand(1, 2.2), gauss() * .3), rand(.4, .7), rand(1.2, 2), rand(.6, 1.1), .8); } continue; }
    if (d.leaks.length && d.oil > 0) {
      any = true;
      for (const l of d.leaks) {
        l.acc += dt * 30;
        while (l.acc > 1 && d.oil > 0) {
          l.acc--; d.oil -= .0045 * (d.kind === 'drum' ? 1 : .8);
          const o = drops[dropI++ % drops.length]; o.p.copy(l.p); o.v.copy(l.n).multiplyScalar(rand(.7, 1.5)).add(_od.set(gauss() * .12, rand(-.1, .15), gauss() * .12)); o.on = true; o.fire = d.state === 1; o.drum = d; o.acc = 0; dropsLive = true;
        }
      }
    }
    if (d.state === 1) {
      any = true; d.cook -= dt;
      // the fire takes hold at the holes and on top
      if (Math.random() < dt * 40) { const l = d.leaks.length ? d.leaks[Math.floor(Math.random() * d.leaks.length)].p : _oc.set(d.x, d.top, d.z); spawnFlame(_ob.copy(l).add(_od.set(gauss() * .1, .1, gauss() * .1)), _od.set(gauss() * .3, rand(.8, 1.8), gauss() * .3), rand(.18, .3), rand(.6, 1.1), rand(.4, .8), .9); }
      if (d.cook <= 0) explodeOil(d);
    }
  }
  // oil in the air
  if (dropsLive) {
    let live = false;
    for (let i = 0; i < drops.length; i++) {
      const o = drops[i]; if (!o.on) continue; live = true;
      o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt);
      if (o.fire) { o.acc += dt; if (o.acc > .03) { o.acc = 0; spawnFlame(o.p, _od.set(0, .4, 0), .25, .6, .35, 1); } }
      if (o.p.y <= .02) {
        o.on = false; dropIM.setMatrixAt(i, _zeroM);
        if (o.drum) { // feed the pool under the drum it came from
          const d = o.drum; if (!d.spill || !d.spill.on) d.spill = newSpill(o.p.x * .6 + d.x * .4, o.p.z * .6 + d.z * .4, d.K.rMax);
          const s = d.spill; s.vol = (s.vol || 0) + .0045; s.rT = Math.min(s.rMax, Math.max(s.rT, .35 + 2.1 * Math.sqrt(s.vol)));
          if (o.fire) igniteSpill(s, d.src);
        } else if (o.fire) { const s = newSpill(o.p.x, o.p.z, rand(.6, 1.2)); s.rT = s.rMax; igniteSpill(s, null); }
        continue;
      }
      _om.compose(o.p, _oq.identity(), _os.set(1, 1 + Math.min(2.5, Math.abs(o.v.y) * .4), 1)); dropIM.setMatrixAt(i, _om);
    }
    dropIM.instanceMatrix.needsUpdate = true; dropsLive = live; any = any || live;
  }
  // pools: spread, burn, burn out
  let burning = 0;
  for (const s of spills) {
    if (!s.on) continue;
    if (s.r < s.rT) { s.r = Math.min(s.rT, s.r + dt * (s.burn > 0 ? 2.4 : .9)); s.m.scale.setScalar(s.r); s.glow.scale.setScalar(s.r * 1.25); any = true; }
    if (s.burn <= 0) continue;
    any = true; burning++; s.burn -= dt;
    const life = clamp(s.burn / 3, 0, 1);
    s.glow.material.opacity = (.55 + .25 * SNX(windT * 3, s.i, 0)) * life;
    s.flameAcc += dt * (8 + s.r * s.r * 9) * life;
    while (s.flameAcc > 1) { s.flameAcc--; const a = rand(0, 6.28), rr = Math.sqrt(Math.random()) * s.r * .9; spawnFlame(_ob.set(s.x + Math.cos(a) * rr, .1, s.z + Math.sin(a) * rr), _od.set(gauss() * .3, rand(1.2, 2.6), gauss() * .3), rand(.25, .5), rand(.9, 1.8) * (.7 + .3 * life), rand(.5, 1.1), 1); }
    if (Math.random() < dt * 2 * life) spawnDust(_ob.set(s.x + gauss() * s.r * .4, 1.6, s.z + gauss() * s.r * .4), _od.set(0, 1, 0), _tc.setRGB(.13, .12, .11), 1.4 + s.r * .4);
    // the fire burns whoever stands in it, cooks the drums at its edge and runs into pools it touches
    for (const a of actors) if (a.alive && Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < s.r * .85 && a.pos.y < .6) fireHurt(a, s, dt);
    for (const a of civs) if (a.alive && a.root.visible && Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < s.r * .85) fireHurt(a, s, dt);
    for (const d of OIL.drums) if (d.state === 0 && Math.hypot(d.x - s.x, d.z - s.z) < s.r + (d.kind === 'drum' ? .45 : 1.5)) { cookOff(d, d.kind === 'drum' ? 1.6 : 2.6); if (!d.src) d.src = s.src; }
    for (const q of spills) if (q !== s && q.on && !q.burnt && q.burn <= 0 && Math.hypot(q.x - s.x, q.z - s.z) < q.r + s.r * .9) igniteSpill(q, s.src);
    if (s.burn <= 0) { s.burnt = true; s.glow.visible = false; s.m.material.color.setHex(0x8a8a8a); } // a scorched, dull stain
  }
  if (burning && G.mode === 'play' && (OIL.crackT -= dt) <= 0) { OIL.crackT = rand(.05, .2); const s = spills.find(q => q.on && q.burn > 0); if (s) SFX.crackle(_ob.set(s.x, .5, s.z)); }
  // shock waves
  for (let i = OIL.waves.length - 1; i >= 0; i--) {
    const w = OIL.waves[i]; w.t += dt; const r = w.t * w.speed; any = true;
    while (w.rk < 7 && w.t >= w.rk * .045) { // rings rolling out one behind another, along the ground and through the air around the blast
      const k = w.rk++, face = k === 2 || k === 5;
      waveRing(w.c, face ? w.c.y + .4 : [.12, 1.1, 0, .5, 1.8, 0, .25][k], w.R * (face ? 1.25 : 1.9 - k * .08) * (k > 4 ? .8 : 1), 1.15 + k * .08, face ? .22 : .42 - k * .03, face);
    }
    if (w.warp) {
      const u = clamp(r / (w.R * 1.7), 0, 1);
      w.warp.m.scale.setScalar(Math.max(.3, r)); w.warp.m.material.opacity = .9 * (1 - u);
      if (w.warp.m.material.warpK) w.warp.m.material.warpK.value = .07 * w.big * Math.pow(1 - u, 1.4);
      if (u >= 1) { w.warp.on = false; w.warp.m.visible = false; w.warp = null; }
    }
    if (r < w.R * 1.5 && w.c.distanceTo(camera.position) < 70) { // dust kicked up along the front
      w.dacc += dt * 70 * w.big;
      while (w.dacc > 1) { w.dacc--; const a = rand(0, 6.28); spawnDust(_ob.set(w.c.x + Math.cos(a) * r, .12, w.c.z + Math.sin(a) * r), _od.set(Math.cos(a), .3, Math.sin(a)), _tc.setHex(gustCol), .9 + w.big * .3); }
    }
    for (const a of actors) if (a.alive && !w.hit.has(a)) { const d = Math.hypot(a.pos.x - w.c.x, a.pos.z - w.c.z); if (d <= r && d < w.R * 1.8) { w.hit.add(a); waveHits(w, a, d); } }
    for (const a of civs) if (a.alive && a.root.visible && !w.hit.has(a)) { const d = Math.hypot(a.pos.x - w.c.x, a.pos.z - w.c.z); if (d <= r && d < w.R * 1.8) { w.hit.add(a); waveHits(w, a, d); } }
    for (const v of vehicles) if (!w.cars.has(v)) { const d = Math.hypot(v.x - w.c.x, v.z - w.c.z); if (d <= r && d < w.R * 1.6) { w.cars.add(v); _od.set(v.x - w.c.x, .4, v.z - w.c.z).normalize(); kickVehicle(v, _ob.set(v.x, v.h * .3, v.z), _od, 14 * w.big * (1 - d / (w.R * 1.6))); pxdWave(v, w, d); } }
    for (const g of panes) if (g.hp > 0 && !w.panes.has(g)) { const d = g.m.position.distanceTo(w.c); if (d <= r && d < w.R * 1.3) { w.panes.add(g); _od.subVectors(g.m.position, w.c).normalize(); for (let k = 0; k < 3 && g.hp > 0; k++) hitPane(g, g.m.position, _od, 3); } }
    if (r > 1 && !w.flown) { w.flown = true; for (const t in flyers) for (const f of flyers[t].list) { if (!f.on) continue; const d = f.p.distanceTo(w.c); if (d > w.R * 1.4) continue; const k = 1 - d / (w.R * 1.4); liftFlyer(f, rand(3, 7) * k); _od.subVectors(f.p, w.c).setY(0).normalize(); f.v.addScaledVector(_od, rand(5, 11) * k); } }
    for (const cr of OIL.cranes || []) if (!w.hit.has(cr)) { const d = Math.hypot(cr.x - w.c.x, cr.z - w.c.z); if (d <= r) { w.hit.add(cr); const k = clamp(1 - d / (w.R * 2.5), 0, 1) * w.big; cr.wx += (cr.z - w.c.z) / Math.max(d, 1) * .9 * k; cr.wz -= (cr.x - w.c.x) / Math.max(d, 1) * .9 * k; } }
    if (r > w.R * 2.2 && !w.warp) OIL.waves.splice(i, 1);
  }
  for (const r of waveRings) {
    if (!r.m.visible) continue; any = true;
    r.life -= dt; if (r.life <= 0) { r.m.visible = false; continue; }
    const k = 1 - r.life / r.max; r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2.2))); r.m.material.opacity = r.op * (1 - k) * (k < .05 ? k / .05 : 1);
    if (r.face) r.m.lookAt(camera.position);
  }
  // flames
  for (const s of flames) {
    if (!s.visible) continue; any = true;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max;
    s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 3)); s.v.y += dt * 2.2;
    s.scale.setScalar(s.s0 + (s.s1 - s.s0) * Math.sqrt(u));
    const h = s.heat * (1 - u); s.material.color.setRGB(1, .35 + .6 * h, .08 + .5 * h * h);
    s.material.opacity = (u < .1 ? u / .1 : 1) * Math.pow(1 - u, 1.3) * .9;
    s.material.rotation += dt * .8;
  }
  updatePool(blastBits, dt); if (blastBits.live) any = true;
  OIL.live = any;
}
function fireHurt(a, s, dt) {
  a.burnAcc = (a.burnAcc || 0) + dt * 34; if (a.burnAcc < 8) return;
  const dmg = a.burnAcc; a.burnAcc = 0;
  let src = s.src || ENV_SRC; if (a === src) src = ENV_SRC; else if (src !== ENV_SRC && !a.isCiv && a.team === src.team) return;
  ENV_SRC.pos.set(s.x, .5, s.z);
  damage(a, dmg, src, 'legs', 'আগুন', 0);
}
// oil on the ground is slippery underfoot
function oilSlick(x, z) { for (const s of spills) if (s.on && !s.burnt && Math.hypot(x - s.x, z - s.z) < s.r * .8) return true; return false; }
// the crane's hanging container swings on its cables when a blast rolls past
function updateCranes(dt) {
  for (const c of OIL.cranes || []) {
    if (!c.g.parent) continue;
    const w2 = 9.8 / c.L;
    c.wx += (-w2 * Math.sin(c.ax) - c.wx * .25) * dt; c.wz += (-w2 * Math.sin(c.az) - c.wz * .25) * dt;
    c.ax += c.wx * dt; c.az += c.wz * dt;
    c.g.rotation.set(c.ax, c.ry, c.az, 'YXZ');
  }
}
// a bot with a clear shot at a drum next to its target sometimes shoots the drum instead (but never one beside a team-mate)
function oilAim(bot, t, eye) {
  if (Math.random() > .3) return null;
  let best = null, bd = 1e9;
  for (const d of OIL.drums) {
    if (d.state === 2) continue;
    const near = d.kind === 'drum' ? 3.2 : 5.5, dt = Math.hypot(d.x - t.pos.x, d.z - t.pos.z), db = Math.hypot(d.x - bot.pos.x, d.z - bot.pos.z);
    if (dt > near || db < d.K.R + 2 || db > 45 || dt > bd) continue;
    if (actors.some(a => a.alive && a.team === bot.team && Math.hypot(a.pos.x - d.x, a.pos.z - d.z) < d.K.R)) continue;
    const c = V(d.x, d.kind === 'drum' ? .55 : 2.4, d.z); if (!los(eye, c)) continue;
    best = c; bd = dt;
  }
  return best;
}

export { ENV_SRC, OIL, _ob, _od, addOilDrum, blastBits, drumMatrix, explodeOil, oilAim, oilForget, oilHit, oilRound, oilSlick, spawnFlame, startBlastSlowmo, updateOil, warps };
