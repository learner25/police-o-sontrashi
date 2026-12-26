import '../actors/characters.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, OPT, V, angDiff, bn, clamp, gauss, irand, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { boxGeo } from '../world/textures.js';
import { LAIM, ROAM, ROUTES0, levelId } from '../levels/builder.js';
import { stdc } from '../world/dhakaTextures.js';
import { MIS, TRAIN_ID, misFlightRoll } from '../levels/train/mission.js';
import { HOS_BOSS, HOS_GANG, hosPostTick, hosUnrag } from '../levels/hostage/kit.js';
import { LEVELS } from '../levels/index.js';
import { los } from '../physics/rays.js';
import { findPath, freeAt } from '../ai/navgrid.js';
import { listenerPos } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { impact, tracer } from '../fx/effects.js';
import { _tc } from '../physics/debris.js';
import { spawnDust } from '../fx/wind.js';
import { bulletPath } from '../physics/hooks.js';
import { gustCol } from '../world/dust.js';
import { PRIMARIES, SECONDARIES, VM, WEAPONS, beltM } from '../weapons/models.js';
import { after, ejectWorld } from '../weapons/shells.js';
import { flyBullet, ring } from '../weapons/bullets.js';
import { _up } from '../cams/bulletCam.js';
import { TEAM, attachRest, findBone, makeSoldier } from '../actors/characters.js';
import { TUT } from './tutorial.js';
import { damage, hearShot, trace } from './combat.js';

/* ---------------- game state ---------------- */
const DIFF = { easy: { react: .75, err: .07, pause: 1.4 }, normal: { react: .45, err: .045, pause: 1 }, hard: { react: .28, err: .028, pause: .75 } };
let diff = 'normal', sens = 1, kit = { primary: 'carbine', secondary: 'pistol' };
const kcam = true; // the headshot and knife cams always play
try { const s = JSON.parse(localStorage.getItem('saltworks') || '{}'); if (s.diff in DIFF) diff = s.diff; if (s.sens) sens = +s.sens; if (PRIMARIES.includes(s.primary)) kit.primary = s.primary; if (SECONDARIES.includes(s.secondary)) kit.secondary = s.secondary; } catch { }
const save = () => { try { let o = {}; try { o = JSON.parse(localStorage.getItem('saltworks') || '{}') || {}; } catch { } localStorage.setItem('saltworks', JSON.stringify({ ...o, diff, sens, map: levelId, ...kit, vol: OPT.vol, fx: OPT.fx, full: OPT.full, explore: OPT.explore, lang: OPT.lang })); } catch { } };
const G = { mode: 'menu', paused: false, round: 0, score: [0, 0], phase: 'freeze', phaseT: 0, clock: 115, time: 0 };
const actors = [];

const P = {
  isPlayer: true, team: 0, name: 'আপনি', kills: 0, deaths: 0, pos: V(0, 0, 30), vel: V(), yaw: 0, pitch: 0, punchP: 0, punchY: 0,
  onGround: true, crouch: 0, hp: 100, armor: 100, alive: true, spotT: -9,
  eye() { return 1.62 - .48 * this.crouch; },
  chest() { return V(this.pos.x, this.pos.y + this.eye() - .4, this.pos.z); },
  head() { return V(this.pos.x, this.pos.y + this.eye() - .04, this.pos.z); },
  topY() { return this.eye() - .17; },
};
actors.push(P);
const W = { primary: kit.primary, secondary: kit.secondary, slot: 'primary', last: 'secondary', ammo: {}, res: {}, cd: 0, reloadT: 0, drawT: 0, spray: 0, sinceShot: 9, ads: false, zoom: 0, rezoom: 0, cycleT: 0, knifeA: 0, knifeAlt: false, trigger: false, fired: false, knives: 3, twirl: -1, twirlWait: 1, twirlT0: 0 };
const curId = () => W.slot === 'melee' ? 'knife' : W[W.slot];
// Carbine and assault rifle: iron sights by default (right click = close view), Q mounts the scope.
W.optic = {};
function setOptic(id, on) {
  const w = WEAPONS[id]; W.optic[id] = on; w.scope = on ? w.scopeFov : null;
  VM[id].scopeParts.visible = on; VM[id].irons.visible = !on;
}
for (const id in WEAPONS) if (WEAPONS[id].optic) setOptic(id, false);
function toggleOptic(id) {
  if (W.reloadT > 0) return;
  setOptic(id, !W.optic[id]); W.zoom = 0; W.rezoom = 0; W.ads = false; W.drawT = Math.max(W.drawT, .32); SFX.zoom();
  toast(W.optic[id] ? 'স্কোপ লাগানো হয়েছে · ডান ক্লিকে জুম' : 'স্কোপ খোলা হয়েছে · ডান ক্লিকে কাছ থেকে নিশানা');
}
function toast(t, dur = 2200) { const h = $('lockhint'); h.textContent = t; h.style.opacity = 1; clearTimeout(h.t); h.t = setTimeout(() => h.style.opacity = 0, dur); }
let scP = 0, scY = 0;

const routeFor = (team, k) => (team === 0 ? ROUTES0[k] : ROUTES0[k].map(([x, z]) => [-x, -z]));

class Bot {
  constructor(team, name, kind, lane) {
    Object.assign(this, { team, name, kind, lane, isPlayer: false, kills: 0, deaths: 0, spotT: -9 });
    const s = makeSoldier(kind, team); Object.assign(this, s);
    this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner); this.inner.add(this.model); scene.add(this.root);
    this.pos = V(); this.headY = kind === 'man' ? 1.57 : 1.52;
  }
  chest() { return V(this.pos.x, this.pos.y + 1.25, this.pos.z); }
  head() { return V(this.pos.x + Math.sin(this.yaw) * .05, this.pos.y + this.headY, this.pos.z + Math.cos(this.yaw) * .05); }
  topY() { return 1.42; }
  reset(x, z, yaw, wid = 'carbine') {
    Object.assign(this, { yaw, hp: 100, armor: 100, alive: true, path: [], pathI: 0, routeI: 0, target: null, lastKnown: null, lastSeen: -9, alertT: -9, mag: 30, reloadT: 0, fireCD: 0,
      burstN: irand(3, 6), percT: rand(0, .12), stepT: rand(0, .3), deathT: 0, strafe: 0, strafeT: 0, runW: 0, trackT: 0, reactT: 0, stuckT: 0, flashT: 0, goalKey: '', caught: false });
    this.pos.set(x, 0, z); this.route = routeFor(this.team, this.lane);
    this.wid = wid; this.wep = WEAPONS[wid]; this.mag = this.wep.mag;
    for (const id in this.guns) this.guns[id].visible = id === wid;
    this.gun = this.guns[wid]; this.flash = this.gun.flash; this.flash.visible = false;
    this.root.visible = true; this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0);
    if (this.rdD || this.fall) hosUnrag(this); else this.root.rotation.set(0, 0, 0); this.wasAlive = true;
    this.lastPos = this.pos.clone();
  }
  goTo(x, z) { this.path = findPath(this.pos.x, this.pos.z, x, z); this.pathI = 0; }
  perceive() {
    const eye = V(this.pos.x, this.pos.y + this.headY - .05, this.pos.z); let best = null, bd = 1e9;
    for (const a of actors) {
      if (!a.alive || a.team === this.team) continue;
      const c = a.chest(), dx = c.x - eye.x, dz = c.z - eye.z, d = Math.hypot(dx, dz);
      if (d > 75) continue;
      const fov = Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) < 1.25 || d < 5 || G.time - this.alertT < 2.5;
      if (!fov) continue;
      if (!los(eye, c) && !los(eye, a.head())) continue;
      if (this.team === 0) a.spotT = G.time;
      if (d < bd) { bd = d; best = a; }
    }
    if (best) {
      if (this.target !== best) { this.target = best; this.reactT = DIFF[diff].react * rand(.8, 1.4) * (this.wep.bolt ? 1.25 : 1); this.trackT = 0; }
      this.lastKnown = best.pos.clone(); this.lastSeen = G.time;
    } else this.target = null;
  }
  shoot() {
    const t = this.target, w = this.wep, B = w.bot, eye = V(this.pos.x, this.pos.y + this.headY - .05, this.pos.z);
    const aimAt = (LAIM && LAIM(this, t, eye)) || (Math.random() < (w.bolt ? .22 : w.scope ? .16 : .12) ? t.head() : t.chest());
    const base = aimAt.sub(eye).normalize();
    const err = DIFF[diff].err * B.err * (this.trackT < .6 ? 1.7 : 1) * (this.strafe ? 1.25 : 1) * (this.errK || 1);
    const mz = this.gun.muzzle.getWorldPosition(V());
    this.flash.visible = true; this.flash.rotation.z = rand(0, 6); this.flashT = .05;
    SFX[w.sound](mz); hearShot(this);
    if (w.shell) {
      const gun = this.gun, two = gun.sides && gun.sides.length > 1 && gun.sides[0].port; if (two) this.ejS = 1 - (this.ejS || 0);
      const right = V(-Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(two && this.ejS === 0 ? -1 : 1), port = two ? gun.sides[this.ejS].port : gun.port;
      after(w.eject || 0, () => { if (this.alive && port) ejectWorld(port.getWorldPosition(V()), right, w.shell); });
    }
    const hits = new Map(), n = B.pellets || 1;
    for (let k = 0; k < n; k++) {
      const d = base.clone(); d.x += gauss() * err; d.y += gauss() * err * .6; d.z += gauss() * err;
      if (B.cone) { d.x += gauss() * B.cone * .6; d.y += gauss() * B.cone * .45; d.z += gauss() * B.cone * .6; }
      d.normalize();
      const res = trace(this, eye, d, 160);
      const end = eye.clone().addScaledVector(d, res.t);
      bulletPath(eye, d, res, w, k);
      if (k < 3) tracer(mz, end);
      // enemy rounds ripple orange, team-mates' blue-white
      if (k === 0 && mz.distanceTo(camera.position) < 90) flyBullet(mz, end, 1.2, this.team ? 0xff9a5c : 0xbfe0ff, this.team ? .55 : .38);
      if (k === 0) this.lastShot = { end, actor: res.actor };
      if (k === 0 && res.actor === P) ring(end, d, .05, .55, .5, .7, 0xff7a4a);
      if (res.actor) {
        const fall = w.falloff ? clamp(1 - (res.t - w.falloff[0]) / (w.falloff[1] - w.falloff[0]), .2, 1) : 1;
        const h = hits.get(res.actor) || { dmg: 0, part: res.part };
        h.dmg += B.dmg * fall * (res.part === 'head' ? w.head : res.part === 'legs' ? .75 : 1) * (this.dmgK || 1); if (res.part === 'head') h.part = 'head';
        hits.set(res.actor, h);
      } else {
        if (res.wall && k < 4) impact(res.wall, d, w, this);
        if (k === 0 && t === P && P.alive) { // near-miss whiz
          const hp = P.head(), wv = hp.clone().sub(eye), along = wv.dot(d);
          if (along > 0 && along < res.t && wv.addScaledVector(d, -along).length() < 1.3) {
            const np = eye.clone().addScaledVector(d, along); SFX.whiz(np);
            ring(np, d, .06, .7, .55, .6, 0xff9a5c); // the shock wave of a near miss rolls past your head
          }
        }
      }
    }
    for (const [a, h] of hits) damage(a, h.dmg, this, h.part, w.short, w.absorb);
    if (this.lastShot) this.shotRec = { t: G.time, mz: mz.clone(), end: this.lastShot.end.clone(), actor: this.lastShot.actor, target: t };
    if (this.lastShot && (this.team === 1 || MIS.on)) misFlightRoll(this, mz, this.lastShot.end, this.lastShot.actor);
  }
  update(dt) {
    if (this.benched) return;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
    if (this.caught) { // caught by the police (Motku Baker's train): down on his knees, hands up
      this.idle.setEffectiveWeight(1); this.run.setEffectiveWeight(0); this.mixer.update(dt);
      this.inner.position.y += (-.5 - this.inner.position.y) * Math.min(1, dt * 6); this.inner.rotation.x = .18;
      this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; return;
    }
    if (!this.alive) {
      if (this.deathT < 1) { this.deathT = Math.min(1, this.deathT + dt * 2.4); const e = this.deathT * this.deathT; this.inner.rotation.x = -Math.PI / 2 * e; this.inner.position.y = .08 * e; }
      else if (this.dummy && G.mode === 'play' && !TUT.done && (this.downT = (this.downT || 0) + dt) > 4) { this.downT = 0; this.reset(this.home[0], this.home[1], 0, 'carbine'); SFX.beep(520, 1); }
      return;
    }
    if (this.dummy) { // practice target: stands, sways a little, never shoots
      this.yaw = Math.sin(G.time * .7 + this.lane * 2) * .5;
      this.idle.setEffectiveWeight(1); this.run.setEffectiveWeight(0); this.mixer.update(dt);
      this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; return;
    }
    if (this.post) return hosPostTick(this, dt); // a gunman posted up on a gallery (রথ)
    const live = G.phase === 'live' && G.mode === 'play';
    let mx = 0, mz = 0, speed = 0, want = this.yaw;
    if (live) {
      this.percT -= dt; if (this.percT <= 0) { this.percT = .12; this.perceive(); }
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.mag = this.wep.mag; }
      if (this.target && this.target.alive) {
        const tp = this.target.pos; want = Math.atan2(tp.x - this.pos.x, tp.z - this.pos.z);
        this.reactT -= dt; this.trackT += dt;
        const w = this.wep, dist = Math.hypot(tp.x - this.pos.x, tp.z - this.pos.z), far = w.pellets && dist > 16;
        this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(.45, 1.1); this.strafe = w.bolt ? 0 : [-1, 0, 1][irand(0, 2)]; }
        if (far && freeAt(this.pos.x + Math.sin(want) * .6, this.pos.z + Math.cos(want) * .6)) { mx = Math.sin(want); mz = Math.cos(want); speed = 3.6; }
        else if (this.strafe) { mx = Math.cos(want) * this.strafe; mz = -Math.sin(want) * this.strafe; speed = 2.1; }
        if (!far && this.reloadT <= 0 && this.reactT <= 0 && Math.abs(angDiff(this.yaw, want)) < .2) {
          this.fireCD -= dt;
          if (this.fireCD <= 0) {
            if (this.mag <= 0) { this.reloadT = w.reload; SFX.reload(w.slot === 'secondary' ? 'pistol' : 'rifle', w.reload, this.pos.clone().setY(1.2)); }
            else {
              this.shoot(); this.mag--;
              if (w.pump) SFX.pump(.35); if (w.bolt) SFX.bolt(.4);
              if (--this.burstN <= 0) { this.burstN = irand(...w.bot.burst); this.fireCD = Math.max(w.bot.rate, rand(.3, .7) * DIFF[diff].pause); } else this.fireCD = w.bot.rate;
            }
          }
        }
      } else {
        if (this.target) this.target = null;
        if (this.mag < this.wep.mag * .4 && this.reloadT <= 0) { this.reloadT = this.wep.reload; SFX.reload('rifle', this.wep.reload, this.pos.clone().setY(1.2)); }
        let gx, gz;
        if (this.lastKnown && G.time - this.lastSeen < 7) { gx = this.lastKnown.x; gz = this.lastKnown.z; }
        else if (this.routeI < this.route.length) { [gx, gz] = this.route[this.routeI]; }
        else { const rl = this.zone || ROAM; if (!this.roam) this.roam = rl[irand(0, rl.length - 1)]; [gx, gz] = this.roam; }
        const key = Math.round(gx) + ',' + Math.round(gz);
        if (key !== this.goalKey) { this.goalKey = key; this.goTo(gx, gz); }
        let p = this.path[this.pathI];
        while (p && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < .4) p = this.path[++this.pathI];
        if (!p) {
          if (this.lastKnown && G.time - this.lastSeen < 7) { this.lastKnown = null; this.alertT = G.time; this.yaw += Math.PI * rand(.5, 1.5); }
          else if (this.routeI < this.route.length) this.routeI++;
          else this.roam = null;
          this.goalKey = '';
        } else {
          const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
          mx = dx / d; mz = dz / d; speed = 4.1 * this.wep.speed; want = Math.atan2(dx, dz);
        }
      }
    }
    if (speed > 0) {
      const nx = this.pos.x + mx * speed * dt, nz2 = this.pos.z + mz * speed * dt;
      if (freeAt(nx, nz2)) { this.pos.x = nx; this.pos.z = nz2; }
      else if (freeAt(nx, this.pos.z)) this.pos.x = nx; else if (freeAt(this.pos.x, nz2)) this.pos.z = nz2;
      else if (this.target) this.strafe = -this.strafe;
      this.stepT -= dt * speed / 4.1;
      if (this.stepT <= 0 && speed > 3) { this.stepT = .33; if (this.pos.distanceTo(listenerPos) < 30) { SFX.step(this.pos.clone(), .5); if (Math.random() < .5) spawnDust(this.pos.clone().setY(.05), _up, _tc.setHex(gustCol), .4); } }
      this.stuckT += dt;
      if (this.stuckT > 1.5) { if (this.pos.distanceTo(this.lastPos) < .4) this.goalKey = ''; this.lastPos.copy(this.pos); this.stuckT = 0; }
    }
    for (const o of actors) if (o !== this && o.alive && !o.isPlayer && Math.abs((o.pos.y || 0) - this.pos.y) < 1) {
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < .6 && d > 1e-3) { const px = this.pos.x + dx / d * (.6 - d) * .5, pz = this.pos.z + dz / d * (.6 - d) * .5; if (freeAt(px, pz)) { this.pos.x = px; this.pos.z = pz; } }
    }
    this.yaw += clamp(angDiff(this.yaw, want), -9 * dt, 9 * dt);
    const rw = speed > .5 ? (this.target ? .55 : 1) : 0;
    this.runW += (rw - this.runW) * Math.min(1, dt * 8);
    this.idle.setEffectiveWeight(1 - this.runW); this.run.setEffectiveWeight(this.runW);
    this.run.timeScale = speed > 0 ? Math.max(.6, speed / 4.1) : 1;
    this.mixer.update(dt);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
  }
}
const bots = [
  new Bot(0, 'নুসরাত', 'woman', 0), new Bot(0, 'রফিক', 'man', 1), new Bot(0, 'সাকিব', 'man', 2),
  new Bot(1, 'কালু', 'man', 0), new Bot(1, 'শাহানা', 'woman', 1), new Bot(1, 'বাবলু', 'man', 2), new Bot(1, 'মৌসুমী', 'woman', 1),
];
// Motku Baker (মটকু বাকের), the boss of level ৮: big and broad, red shirt, red bandana, dark glasses, a gold chain
const BAKER = new Bot(1, 'মটকু বাকের', 'man', 0);
{
  const B = BAKER, m = B.model, top = stdc(0x9e1b1b, { roughness: .85 }), pants = stdc(0x1d1d1f, { roughness: .9 });
  m.traverse(o => { if (!o.isMesh) return; if (o.material === TEAM[1].top) o.material = top; else if (o.material === TEAM[1].pants) o.material = pants; });
  B.helmet.material = stdc(0xc62828, { roughness: .9 }); B.vest.material = stdc(0x2a2421, { roughness: .6 });
  attachRest(findBone(m, 'Head'), new THREE.Mesh(boxGeo(.21, .05, .03), stdc(0x0c0c0c, { roughness: .1, metalness: .6 })), V(0, 1.585, .125));
  const chain = new THREE.Mesh(new THREE.TorusGeometry(.12, .012, 6, 18), beltM); chain.rotation.x = 1.25; attachRest(findBone(m, 'Chest'), chain, V(0, 1.33, .07));
  m.scale.set(1.3, 1.06, 1.34); B.headY = 1.66; B.boss = true;
  bots.push(B);
}
// the hostage maps (১২ রথ, ১৩ চেতনা): five more of the gang, and the two hostage-takers; benched everywhere else
for (const [nm, lane] of [['গাট্টু', 0], ['লালু', 2], ['বল্টু', 1], ['পটলা', 0], ['ছক্কু', 2]]) { const b = new Bot(1, nm, 'man', lane); b.hosOnly = true; bots.push(b); HOS_GANG.push(b); }
{
  const mk = (key, nm, shirt, cap) => {
    const B = new Bot(1, nm, 'man', 1), m = B.model, top = stdc(shirt, { roughness: .85 });
    m.traverse(o => { if (o.isMesh && o.material === TEAM[1].top) o.material = top; });
    B.helmet.material = stdc(cap, { roughness: .9 }); m.scale.set(1.12, 1.04, 1.12); B.headY = 1.63; B.hosOnly = true; B.hosBoss = key; bots.push(B); HOS_BOSS[key] = B;
  };
  mk('church', 'বিচ্ছু', 0x1c1c1e, 0x101010); mk('mosque', 'শকুন', 0x4a5a2a, 0x7a1b14);
  mk('pagoda', 'কালনাগ', 0x2a2f3a, 0x141414); mk('dhakeshwari', 'হায়েনা', 0x5a4632, 0x2a3b1c);
}
for (const b of bots) b.name0 = b.name;
const inPlay = a => !a.benched;
// who takes the field on each map
function applyRoster(id) {
  let k = 0;
  for (const b of bots) {
    b.zone = null; b.errK = b.dmgK = 1; b.caught = false;
    b.benched = (OPT.explore && G.mode === 'play') || (id === 'tutorial' && b.team === 0) || (!!LEVELS[id].mission && b.team === 0) || (b.boss && !TRAIN_ID[id]) || !!b.hosOnly || !!LEVELS[id].hostage; // hostage maps call their men themselves
    b.dummy = id === 'tutorial' && b.team === 1 && !b.benched;
    b.name = b.dummy ? `নিশানা ${bn(++k)}` : b.name0;
    if (b.benched) { b.alive = false; b.root.visible = false; }
  }
}
actors.push(...bots);

function __set_diff(v) { return (diff = v); } // lets other modules assign this module's diff
function __set_sens(v) { return (sens = v); } // lets other modules assign this module's sens
function __set_scP(v) { return (scP = v); } // lets other modules assign this module's scP
function __set_scY(v) { return (scY = v); } // lets other modules assign this module's scY
export { BAKER, DIFF, G, P, W, __set_diff, __set_scP, __set_scY, __set_sens, actors, applyRoster, bots, curId, diff, inPlay, kcam, kit, save, scP, scY, sens, setOptic, toast, toggleOptic };
