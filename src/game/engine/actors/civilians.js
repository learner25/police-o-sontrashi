import '../game/tutorial.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { $, V, angDiff, clamp, irand, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { ROAM, SPAWN, levelId } from '../levels/builder.js';
import { BNF } from '../world/dhakaTextures.js';
import { PROT, PROT_SLOGANS, shahbagMats } from '../levels/shahbag/kit.js';
import { HOS, hosCivTick, hosHurt, hosUnrag } from '../levels/hostage/kit.js';
import { LEVELS } from '../levels/index.js';
import { findPath, freeAt } from '../ai/navgrid.js';
import { listenerPos } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { burst } from '../fx/effects.js';
import { SRC, clip } from './characters.js';
import { G, actors, toast } from '../game/state.js';
import { flashHit } from '../game/player.js';
import { SM } from '../game/slowmo.js';

/* ---------------- frightened people: civilians who run to and fro, and flee from gunfire (not in training or the salt yard) ---------------- */
const CIV_N = { slum: 9, street: 10, station: 10, depot: 6, gulshan: 8, shahbag: 24, church: 8, mosque: 9, pagoda: 8, dhakeshwari: 9 }; // Shahbag: the protesters in the square
const civMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .95 });
const CIV_TOP = [0xf1ede2, 0x8fb7d9, 0xc94f3d, 0x5d8a4f, 0xe0b24a, 0x6c4f86, 0xd77fa1, 0x3f6f8f, 0xe7d3b0, 0x2f7a6a].map(civMat);
const CIV_LOW = [0x2f4a3a, 0x3a3f5c, 0x5b3b2a, 0x262626, 0x6a5a3a, 0x7a2236, 0x46506a].map(civMat);
const CIV_NAMES = ['পথচারী', 'রিকশাওয়ালা', 'দোকানদার', 'পথচারী', 'ফেরিওয়ালা', 'পথচারী', 'চা-ওয়ালা', 'পথচারী', 'ছাত্র', 'পথচারী'];
class Civ {
  constructor(i) {
    const kind = i % 3 === 1 ? 'woman' : 'man', m = SkeletonUtils.clone(SRC[kind]);
    m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const n = o.material.name || ''; if (n.startsWith('HB_Top')) o.material = CIV_TOP[i % CIV_TOP.length]; else if (n.startsWith('HB_Bottom')) o.material = CIV_LOW[(i * 3 + 1) % CIV_LOW.length]; });
    this.model = m; this.mixer = new THREE.AnimationMixer(m); const pre = kind === 'man' ? 'Man_' : 'Woman_';
    this.idle = this.mixer.clipAction(clip(pre + 'Idle')); this.run = this.mixer.clipAction(clip(pre + 'Run')); this.idle.play(); this.run.play(); this.run.setEffectiveWeight(0);
    this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner); this.inner.add(m); scene.add(this.root); this.root.visible = false;
    Object.assign(this, { isCiv: true, team: -1, name: CIV_NAMES[i % CIV_NAMES.length], kind, pos: V(), yaw: 0, alive: false, hp: 40, armor: 0, path: [], pathI: 0, wait: 0, fear: 0, speed: 0, runW: 0, deathT: 0, stuckT: 0, lastPos: V(), screamT: 0 });
    this.headY = kind === 'man' ? 1.57 : 1.52;
    // the soldiers' clips hold a rifle; civilians get their arms posed by hand on top of them
    const bone = n => { let f = null; m.traverse(o => { if (!f && o.isBone && (o.name === n || o.name.replace(/_\d+$/, '') === n)) f = o; }); return f; }; // the woman's bones carry a _1 suffix
    this.arms = ['L', 'R'].map(sd => ({ up: bone('UpperArm' + sd), lo: bone('LowerArm' + sd), hand: bone('Hand' + sd), side: 0, du: V(0, -1, 0), dl: V(0, -1, 0) }));
    this.panic = i % 2; // half wave their arms over their heads as they run, half run with their hands on their heads
    // on a protest level (Shahbag): a spot in the crowd to come back to, a placard for every third, a fist for the rest
    this.idx = i; this.role = i % 3 === 0 ? 0 : 1; this.fistSide = i % 2 ? 1 : -1; this.home = null; this.sign = null;
  }
  chest() { return V(this.pos.x, 1.2 - (this.drop || 0), this.pos.z); } // drop: how far down a kneeling or seated hostage sits
  head() { return V(this.pos.x + Math.sin(this.yaw) * .05, this.headY - (this.drop || 0), this.pos.z + Math.cos(this.yaw) * .05); }
  topY() { return 1.42 - (this.drop || 0); }
  spawn() {
    const L = LEVELS[levelId], hs = L.protest && L.civSpots; let x, z;
    if (hs) { const h = hs[this.idx % hs.length]; [x, z] = freeAt(h[0], h[1]) ? h : civSpot(); this.home = [x, z]; } else { [x, z] = civSpot(); this.home = null; }
    civSign(this);
    Object.assign(this, { alive: true, hp: 40, path: [], pathI: 0, wait: rand(0, 2), fear: 0, speed: 0, runW: 0, deathT: 0, stuckT: 0, hostage: 0, pose: null, drop: 0 });
    this.pos.set(x, 0, z); this.lastPos.copy(this.pos); this.yaw = rand(0, 6.28); this.root.visible = true; this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0); this.inner.scale.set(1, 1, 1); if (this.rdD) hosUnrag(this); else this.root.rotation.set(0, 0, 0); this.wasAlive = true;
  }
  // somewhere else to run to; when scared, the farthest of a few spots away from the danger
  pickGoal(from) {
    if (!from && this.home) { const [hx, hz] = this.home; this.path = findPath(this.pos.x, this.pos.z, hx + rand(-1.8, 1.8), hz + rand(-1.8, 1.8)); this.pathI = 0; return; } // back to the crowd
    let best = null, bd = -1;
    for (let k = 0; k < (from ? 7 : 1); k++) {
      const [x, z] = Math.random() < .6 && ROAM.length ? ROAM[irand(0, ROAM.length - 1)].map(v => v + rand(-2, 2)) : civSpot();
      const d = from ? Math.hypot(x - from.x, z - from.z) - .4 * Math.hypot(x - this.pos.x, z - this.pos.z) : 0;
      if (d > bd) { bd = d; best = [x, z]; }
    }
    this.path = findPath(this.pos.x, this.pos.z, best[0], best[1]); this.pathI = 0;
  }
  scare(src) {
    if (!this.alive || (this.hostage === 1 && HOS.on)) return;
    const fresh = this.fear <= 0; this.fear = rand(4, 7); this.wait = 0;
    if (fresh || Math.random() < .3) this.pickGoal(src);
    if (G.time - this.screamT > 3 && Math.random() < .5) { this.screamT = G.time; SFX.scream(this.pos.clone().setY(1.5), this.kind === 'woman'); shout(this); }
    else if (G.time - (this.shoutT || -9) > 4.5 && Math.random() < .35) shout(this);
  }
  update(dt) {
    if (!this.root.visible) return;
    if (this.hostage && hosCivTick(this, dt)) return; // hostage maps: held, sat or running out
    if (this.sign) this.sign.visible = this.alive && this.fear <= 0 && !!this.home && this.role === 0; // a placard is dropped when they run
    if (!this.alive) {
      if (this.deathT < 1) { this.deathT = Math.min(1, this.deathT + dt * 2.4); const e = this.deathT * this.deathT; this.inner.rotation.x = -Math.PI / 2 * e; this.inner.position.y = .08 * e; }
      return;
    }
    if (this.fear > 0) this.fear -= dt;
    let speed = 0, want = this.yaw;
    if (this.wait > 0) { // stands and looks round nervously, ducking when the shooting is close
      this.wait -= dt; want = this.home && this.fear <= 0 ? Math.atan2(-this.pos.x, -this.pos.z) + Math.sin(G.time * .7 + this.pos.x) * .3 : this.yaw + Math.sin(G.time * 3 + this.pos.x) * .6; // protesters face the stage
    } else {
      let p = this.path[this.pathI];
      while (p && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < .4) p = this.path[++this.pathI];
      if (!p) { if (this.fear > 0) this.pickGoal(null); else { this.wait = this.home ? rand(5, 12) : rand(1, 3.5); this.pickGoal(null); } }
      else { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz); speed = this.fear > 0 ? 5.4 : this.home ? 2.2 : 3.4; want = Math.atan2(dx, dz); this.mx = dx / d; this.mz = dz / d; }
    }
    if (speed > 0) {
      const nx = this.pos.x + this.mx * speed * dt, nz2 = this.pos.z + this.mz * speed * dt;
      if (freeAt(nx, nz2)) { this.pos.x = nx; this.pos.z = nz2; } else if (freeAt(nx, this.pos.z)) this.pos.x = nx; else if (freeAt(this.pos.x, nz2)) this.pos.z = nz2;
      this.stuckT += dt; if (this.stuckT > 1.5) { if (this.pos.distanceTo(this.lastPos) < .4) this.pickGoal(null); this.lastPos.copy(this.pos); this.stuckT = 0; }
    }
    for (const o of actors) if (o.alive && !o.benched) { // step out of the way of soldiers and the player
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < .65 && d > 1e-3) { const px = this.pos.x + dx / d * (.65 - d), pz = this.pos.z + dz / d * (.65 - d); if (freeAt(px, pz)) { this.pos.x = px; this.pos.z = pz; } }
    }
    this.yaw += clamp(angDiff(this.yaw, want), -8 * dt, 8 * dt);
    const cower = this.wait > 0 && this.fear > 0 ? .78 : 1; this.inner.scale.y += (cower - this.inner.scale.y) * Math.min(1, dt * 6);
    const rw = speed > .5 ? 1 : 0; this.runW += (rw - this.runW) * Math.min(1, dt * 8);
    this.idle.setEffectiveWeight(1 - this.runW); this.run.setEffectiveWeight(this.runW); this.run.timeScale = Math.max(.7, speed / 4.4);
    this.mixer.update(dt);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    this.poseArms(dt, speed);
  }
  // where each arm should point, in the body's own frame (x to the side, y up, z forward), then turn the bones to it
  poseArms(dt, speed) {
    if (!this.arms[0].up || !this.arms[0].lo) return;
    this.root.updateMatrixWorld(true);
    const t = G.time * (speed > .5 ? 9 : 3) + this.pos.x, scared = this.fear > 0, k = Math.min(1, dt * 10);
    for (let a = 0; a < 2; a++) {
      const A = this.arms[a];
      if (!A.side) { A.up.getWorldPosition(_ca); this.root.worldToLocal(_ca); A.side = _ca.x >= 0 ? 1 : -1; }
      const sd = A.side, ph = Math.sin(t + a * Math.PI);
      if (this.pose === 'kneel' || this.pose === 'seat') { // a hostage: hands on the head
        _cu.set(sd * .7, .7, .05); _cl.set(-sd * .85, .4, -.05);
      } else if (this.pose === 'up') { // held up as a shield: hands raised
        _cu.set(sd * .95, .25 + .05 * ph, .1); _cl.set(sd * .12, 1, .08);
      } else if (scared && speed > .5 && this.panic) { // running helplessly, arms flung up and flailing
        _cu.set(sd * .45, .85, .15 + ph * .35); _cl.set(sd * (.25 + .2 * ph), .9, .3 - ph * .3);
      } else if (scared && speed > .5) { // running with both hands clamped over the head
        _cu.set(sd * .7, .7, .05); _cl.set(-sd * .85, .4, -.05);
      } else if (!scared && this.home && this.role === 0) { // holds a placard up on its stick with both hands
        _cu.set(sd * .28, .62, .72); _cl.set(-sd * .32, .86, .3);
      } else if (!scared && this.home && speed < .5) { // chanting: one fist punches the air on each beat of the answer
        const b = PROT.pump;
        if (sd === this.fistSide) { _cu.set(sd * .32, .15 + .8 * b, .5 - .3 * b); _cl.set(sd * .05, .35 + .65 * b, .55 - .45 * b); }
        else { _cu.set(sd * .14, -1, .05); _cl.set(sd * .06, -1, .25); }
      } else if (scared) { // frozen to the spot, hands up
        _cu.set(sd * .95, .25 + .05 * ph, .1); _cl.set(sd * .12, 1, .08);
      } else { // calm: arms hang loose and swing a little with the stride
        const sw = speed > .5 ? ph * .35 : ph * .03;
        _cu.set(sd * .14, -1, sw); _cl.set(sd * .06, -1, sw + .22);
      }
      A.du.lerp(_cu.normalize(), k).normalize(); A.dl.lerp(_cl.normalize(), k).normalize();
      aimBone(A.up, A.lo, _cw.copy(A.du).applyQuaternion(this.root.quaternion));
      if (A.hand) aimBone(A.lo, A.hand, _cw.copy(A.dl).applyQuaternion(this.root.quaternion));
    }
  }
}
// turn a bone so the line from it to its child points along a world direction
const _ca = V(), _cu = V(), _cl = V(), _cw = V(), _cb = V(), _cc = V(), _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _cq3 = new THREE.Quaternion();
function aimBone(b, child, dirW) {
  b.getWorldPosition(_cb); child.getWorldPosition(_cc); _cc.sub(_cb); if (_cc.lengthSq() < 1e-10) return;
  _cq.setFromUnitVectors(_cc.normalize(), dirW);
  b.getWorldQuaternion(_cq2); _cq2.premultiply(_cq);
  b.parent.getWorldQuaternion(_cq3); b.quaternion.copy(_cq3.invert().multiply(_cq2));
  b.updateMatrixWorld(true);
}
var civs = [];
for (let i = 0; i < 10; i++) civs.push(new Civ(i));
function civSpot() {
  for (let k = 0; k < 60; k++) {
    const x = rand(-33, 33), z = rand(-30, 30);
    if (!freeAt(x, z) || (SPAWN && (Math.hypot(x - SPAWN.p[0], z - SPAWN.p[1]) < 9 || Math.hypot(x + SPAWN.p[0], z + SPAWN.p[1]) < 9))) continue;
    return [x, z];
  }
  return [0, 0];
}
// a protester's placard on a stick, held over the head (Shahbag)
function civSign(c) {
  const on = !!(c.home && c.role === 0);
  if (on && !c.sign) {
    const S_ = shahbagMats(), g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.78, .48, .02), S_.placards[0]), st = new THREE.Mesh(new THREE.BoxGeometry(.035, .8, .035), S_.stick);
    b.position.set(0, 2.3, .36); st.position.set(0, 1.82, .37); b.castShadow = st.castShadow = true; g.add(b, st); c.root.add(g); c.sign = g; c.board = b;
  }
  if (c.sign) { c.sign.visible = on; if (on) { c.board.material = shahbagMats().placards[c.idx % PROT_SLOGANS.length]; c.sign.children[1].material = shahbagMats().stick; } }
}
function placeCivs() { for (const sp of shouts) sp.visible = false; const n = CIV_N[levelId] || 0; while (civs.length < n) civs.push(new Civ(civs.length)); const nm = LEVELS[levelId].civNames || CIV_NAMES; civs.forEach((c, i) => { c.name = nm[i % nm.length]; if (i < n) c.spawn(); else { c.alive = false; c.root.visible = false; } }); }
function updateCivs(dt) { for (const c of civs) c.update(dt); updateShouts(dt); }
/* ---- frightened people cry for help: a Bangla shout over their head, and the voice too where the browser has a Bangla voice ---- */
const HELP = ['বাঁচাও!', 'কেউ বাঁচাও!', 'বাঁচান! বাঁচান!', 'গুলি! পালাও!', 'আল্লাহ গো, বাঁচাও!', 'পুলিশ! সাহায্য করেন!', 'মা গো!', 'ভাই, বাঁচান!', 'কেউ আছেন? সাহায্য!', 'মাথা নিচু করো!'];
const shouts = [];
for (let i = 0; i < 6; i++) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sp.scale.set(2.2, .55, 1); sp.renderOrder = 9; sp.visible = false; sp.cv = c; sp.life = 0; scene.add(sp); shouts.push(sp);
}
let shoutI = 0, voiceT = 0, bnVoice = null;
try { const pick = () => { bnVoice = speechSynthesis.getVoices().find(v => /^bn/i.test(v.lang)) || null; }; pick(); speechSynthesis.onvoiceschanged = pick; } catch {}
function shout(c, line0, col = '#b3120c') { // line0: a chant (Shahbag) instead of a cry for help
  if (!c.alive || G.mode !== 'play') return;
  c.shoutT = G.time;
  const line = line0 || HELP[Math.floor(Math.random() * HELP.length)], sp = shouts[shoutI++ % shouts.length], g = sp.cv.getContext('2d');
  g.clearRect(0, 0, 512, 128); g.font = `700 56px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(line).width + 44);
  g.fillStyle = 'rgba(255,250,240,.92)'; g.beginPath(); g.roundRect(256 - w / 2, 14, w, 92, 30); g.fill();
  g.beginPath(); g.moveTo(236, 104); g.lineTo(256, 126); g.lineTo(270, 104); g.fill();
  g.fillStyle = col; g.fillText(line, 256, 62); sp.material.map.needsUpdate = true;
  sp.who = c; sp.life = 1.9; sp.visible = true;
  const d = c.pos.distanceTo(listenerPos);
  if (bnVoice && d < 22 && G.time - voiceT > (line0 ? 7 : 1.6)) {
    try { voiceT = G.time; const u = new SpeechSynthesisUtterance(line); u.voice = bnVoice; u.lang = bnVoice.lang; u.rate = 1.35; u.pitch = c.kind === 'woman' ? 1.7 : 1.2; u.volume = clamp(1 - d / 24, .15, 1) * (SM.t > 0 ? .5 : 1); speechSynthesis.speak(u); } catch {}
  }
}
function updateShouts(dt) {
  for (const sp of shouts) {
    if (!sp.visible) continue;
    if ((sp.life -= dt) <= 0 || !sp.who.root.visible) { sp.visible = false; continue; }
    sp.position.copy(sp.who.pos); sp.position.y += 2.25 + (1.9 - sp.life) * .12;
    sp.material.opacity = Math.min(1, sp.life * 3, (1.9 - sp.life) * 8);
  }
}
function scareCivs(p, r) { for (const c of civs) if (c.alive && c.root.visible && c.pos.distanceTo(p) < r) c.scare(p); }
function hurtCiv(v, dmg, src, part) {
  if (v.hostage && HOS.on) return hosHurt(v, dmg, src, part);
  v.hp -= dmg * (part === 'head' ? 3 : 1);
  burst(v.chest(), 6, 'blood', V(0, 0, 0), 1.4); v.scare(src.pos);
  if (v.hp > 0) return;
  v.alive = false; v.deathT = 0; SFX.thud(v.pos.clone()); scareCivs(v.pos, 14);
  if (src.isPlayer) { toast('একজন নিরীহ মানুষ মারা গেছেন! সাবধানে গুলি করুন', 3000); flashHit(false); }
  const row = document.createElement('div'); if (src.isPlayer) row.className = 'me';
  const a = document.createElement('span'); a.className = src.team ? 'r' : 'a'; a.textContent = src.name;
  const b = document.createElement('span'); b.textContent = v.name; row.append(a, b); $('feed').prepend(row); setTimeout(() => row.remove(), 6000);
}
placeCivs();

export { CIV_NAMES, _cw, aimBone, civs, hurtCiv, placeCivs, scareCivs, shout, shouts, updateCivs };
