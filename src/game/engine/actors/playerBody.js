import './civilians.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { rayWorld } from '../physics/rays.js';
import { makeFlash } from '../fx/vehicleDamage.js';
import { MODELS, SECONDARIES } from '../weapons/models.js';
import { makeSoldier } from './characters.js';
import { G, P, W, curId, scP, scY } from '../game/state.js';

/* ---------------- player body for third person (V) ---------------- */
let TP = false;
const tpOn = () => TP && P.alive && !W.zoom && G.mode === 'play';
const PM = makeSoldier('man', 0);
PM.root = new THREE.Group(); PM.inner = new THREE.Group(); PM.root.add(PM.inner); PM.inner.add(PM.model); scene.add(PM.root);
PM.root.visible = false; PM.deathT = 0; PM.runW = 0; PM.flashT = 0;
for (const id of SECONDARIES) {
  const g = MODELS[id](false); g.scale.setScalar(1.05); g.visible = false;
  g.position.set(id === 'dual' ? 0 : -.05, 1.3, .44); g.rotation.y = Math.PI;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  if (g.sides) for (const sd of g.sides) { sd.flash = makeFlash(.25); sd.muzzle.add(sd.flash); }
  else { g.flash = makeFlash(.25); g.muzzle.add(g.flash); }
  PM.model.add(g); PM.guns[id] = g;
}
const gun3 = id => PM.guns[id] || null;
const side3 = (g, key) => g.sides && g.sides[W.side || 0] && g.sides[W.side || 0][key] || g[key];
function updatePlayerModel(dt, hs) {
  const show = G.mode === 'play' && (!P.alive || tpOn());
  PM.root.visible = show;
  if (!show) return;
  const id = curId();
  for (const k in PM.guns) PM.guns[k].visible = P.alive && k === id;
  PM.root.position.copy(P.pos); PM.root.rotation.y = P.yaw + Math.PI;
  if (!P.alive) {
    if (PM.deathT < 1) { PM.deathT = Math.min(1, PM.deathT + dt * 2.4); const e = PM.deathT * PM.deathT; PM.inner.rotation.x = -Math.PI / 2 * e; PM.inner.position.y = .08 * e; }
    return;
  }
  PM.inner.rotation.x = 0; PM.inner.position.y = 0; PM.inner.scale.y = 1 - .3 * P.crouch;
  const rw = P.onGround ? clamp((hs - .6) / 3.5, 0, 1) : PM.runW;
  PM.runW += (rw - PM.runW) * Math.min(1, dt * 8);
  PM.idle.setEffectiveWeight(1 - PM.runW); PM.run.setEffectiveWeight(PM.runW);
  PM.mixer.update(dt);
  const pg = gun3(id);
  if (pg) { pg.rotation.x = -P.pitch * .8; if (pg.barrels) pg.barrels.rotation.z += dt * (W.spin || 0) * 45; }
  if (PM.flashT > 0) { PM.flashT -= dt; if (PM.flashT <= 0) for (const k in PM.guns) { const g = PM.guns[k]; if (g.flash) g.flash.visible = false; if (g.sides) for (const sd of g.sides) if (sd.flash) sd.flash.visible = false; } }
}
// over-the-right-shoulder camera, pulled in when a wall is behind the player
const _tpE = V(), _tpF = V(), _tpR = V(), _tpW = V(), _tpD = V();
function placeTPCam() {
  const yaw = P.yaw + P.punchY + scY, pitch = P.pitch + P.punchP + scP;
  _tpE.set(P.pos.x, P.pos.y + P.eye() + .1, P.pos.z);
  _tpF.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  _tpR.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const dist = W.ads ? 1.4 : 2.6, side = W.ads ? .5 : .62;
  _tpW.copy(_tpE).addScaledVector(_tpR, side).addScaledVector(_tpF, -dist); _tpW.y += .15;
  _tpD.subVectors(_tpW, _tpE); const L = _tpD.length(); _tpD.divideScalar(L);
  const hit = rayWorld(_tpE, _tpD, L + .25);
  if (hit) _tpW.copy(_tpE).addScaledVector(_tpD, Math.max(.15, hit.t - .25));
  if (_tpW.y < .15) _tpW.y = .15;
  camera.position.copy(_tpW);
}

function __set_TP(v) { return (TP = v); } // lets other modules assign this module's TP
export { PM, TP, __set_TP, gun3, placeTPCam, side3, tpOn, updatePlayerModel };
