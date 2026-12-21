import './models.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss, rand } from '../core/util.js';
import { camera, scene, vmScene } from '../core/renderer.js';
import { baseY, solids } from '../levels/builder.js';
import { ac, listenerPos, master } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { VM, WEAPONS } from './models.js';
import { P, W } from '../game/state.js';
import { gun3, side3, tpOn } from '../actors/playerBody.js';

/* ---------------- shell casings ---------------- */
// Player casings start in the viewmodel scene (camera space) so they leave the drawn ejection port,
// then move into the world after a moment and bounce on the floor, crates and containers.
const brassM = new THREE.MeshStandardMaterial({ color: 0xc9a043, roughness: .35, metalness: .7 });
const hullM = new THREE.MeshStandardMaterial({ color: 0xa3241c, roughness: .55 });
const SHELL = { rifle: [.0042, .046, brassM], pistol: [.0045, .022, brassM], magnum: [.0062, .066, brassM], shell: [.0095, .062, hullM] };
const shellGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const shells = [];
const SHELL_SLOW = .3; // casings tumble out in bullet-time while the gun keeps firing at full speed
for (let i = 0; i < 160; i++) {
  const m = new THREE.Mesh(shellGeo, brassM); m.visible = false; m.castShadow = true; scene.add(m);
  shells.push({ m, vel: V(), ang: V(), life: 0, inVM: false, kind: 'rifle', bounces: 0, rest: false });
}
let shellI = 0;
const later = [];
const after = (t, fn) => later.push({ t, fn });
function newShell(kind) {
  const sh = shells[shellI++ % shells.length], [r, L, mat] = SHELL[kind];
  sh.m.material = mat; sh.m.scale.set(r, L, r); sh.m.visible = true;
  Object.assign(sh, { kind, life: 0, bounces: 0, rest: false });
  sh.ang.set(rand(-25, 25), rand(-25, 25), rand(-25, 25));
  return sh;
}
// twin pistols throw their brass outward, each to its own side: the left gun to the left, the right gun to the right
const ejSide = g => g && g.sides && g.sides.length > 1 && g.sides[0].port && (W.side || 0) === 0 ? -1 : 1;
function ejectPlayer(id, back) {
  const w = WEAPONS[id], g = VM[id];
  if (!w.shell || !g.port || !P.alive) return;
  if (tpOn()) { // casings leave the body's gun in third person
    const pg = gun3(id), port = pg && side3(pg, 'port');
    if (port) ejectWorld(port.getWorldPosition(V()), back ? V(0, 0, 0) : V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)).multiplyScalar(ejSide(g)), w.shell);
    return;
  }
  const sh = newShell(w.shell);
  g.port.getWorldPosition(sh.m.position); // vmCam sits at the origin, so this is camera space
  sh.m.rotation.set(0, 0, Math.PI / 2);
  if (back) sh.vel.set(rand(-.4, .4), rand(1.4, 2), rand(.9, 1.5)); else sh.vel.set(rand(1.7, 2.5) * ejSide(g), rand(1.1, 1.7), rand(-.1, .5));
  sh.inVM = true; vmScene.add(sh.m);
}
function ejectWorld(pos, right, kind) {
  if (!kind || pos.distanceTo(listenerPos) > 30) return;
  const sh = newShell(kind);
  sh.m.position.copy(pos); sh.m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
  sh.vel.copy(right).multiplyScalar(rand(1.6, 2.4)).add(V(gauss() * .3, rand(1.2, 1.8), gauss() * .3));
  sh.inVM = false; scene.add(sh.m);
}
function floorUnder(x, z, y) {
  let g = baseY(x, z);
  for (const b of solids) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= y + .05 && b.max.y > g) g = b.max.y;
  return g;
}
const _gq = new THREE.Quaternion(), _gv = V();
function updateShells(dt) {
  _gq.copy(camera.quaternion).invert(); _gv.set(0, -9.8, 0).applyQuaternion(_gq);
  for (const sh of shells) {
    if (!sh.m.visible) continue;
    sh.life += dt; const vd = dt * .5, sd = dt * SHELL_SLOW;
    if (sh.inVM) {
      sh.vel.addScaledVector(_gv, vd); sh.m.position.addScaledVector(sh.vel, vd);
      sh.m.rotation.x += sh.ang.x * vd; sh.m.rotation.y += sh.ang.y * vd; sh.m.rotation.z += sh.ang.z * vd;
      if (sh.life > .2) { // hand over to the world
        sh.m.position.applyMatrix4(camera.matrixWorld);
        sh.vel.applyQuaternion(camera.quaternion).add(P.vel);
        sh.m.quaternion.premultiply(camera.quaternion);
        sh.inVM = false; scene.add(sh.m);
      }
      continue;
    }
    if (sh.life > 14) { sh.m.visible = false; continue; }
    if (sh.rest) continue;
    sh.vel.y -= 9.8 * sd; sh.m.position.addScaledVector(sh.vel, sd);
    sh.m.rotation.x += sh.ang.x * sd; sh.m.rotation.y += sh.ang.y * sd; sh.m.rotation.z += sh.ang.z * sd;
    const f = floorUnder(sh.m.position.x, sh.m.position.z, sh.m.position.y) + SHELL[sh.kind][0];
    if (sh.m.position.y < f && sh.vel.y < 0) {
      sh.m.position.y = f;
      if (sh.bounces < 3 && Math.abs(sh.vel.y) > .6 && sh.m.position.distanceTo(listenerPos) < 14) SFX.shell(sh.m.position.clone(), sh.kind);
      sh.vel.y *= -.35; sh.vel.x *= .55; sh.vel.z *= .55; sh.ang.multiplyScalar(.5); sh.bounces++;
      if (Math.abs(sh.vel.y) < .4) { // settle lying on its side
        sh.rest = true; sh.m.rotation.set(Math.PI / 2, 0, rand(0, 6)); sh.m.rotation.order = 'YXZ'; sh.m.rotation.y = rand(0, 6);
      }
    }
  }
}
// chaingun turbine whine: one oscillator whose pitch and level follow the barrel speed
let spinOsc = null, spinGain = null;
function spinAudio(v) {
  if (!ac) return;
  if (v > .01 && !spinOsc) {
    spinOsc = ac.createOscillator(); spinOsc.type = 'sawtooth';
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100;
    spinGain = ac.createGain(); spinGain.gain.value = 0; spinOsc.connect(f).connect(spinGain).connect(master); spinOsc.start();
  }
  if (!spinOsc) return;
  const t = ac.currentTime;
  spinOsc.frequency.setTargetAtTime(45 + 340 * v, t, .05); spinGain.gain.setTargetAtTime(.07 * v, t, .05);
  if (v <= .01) { spinOsc.stop(t + .3); spinOsc = null; }
}

export { after, ejectPlayer, ejectWorld, floorUnder, later, shells, spinAudio, updateShells };
