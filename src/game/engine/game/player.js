import './combat.js'; // keeps the original order: the part before this one runs first
import { $, V, angDiff, clamp, gauss, rand } from '../core/util.js';
import { camera } from '../core/renderer.js';
import { flashLight } from '../world/sky.js';
import { TGT } from './targets.js';
import { DECK, SLICK, baseY, levelId, solids } from '../levels/builder.js';
import { misFlightRoll } from '../levels/train/mission.js';
import { LEVELS } from '../levels/index.js';
import { ac, bus, nz } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { impact, tracer } from '../fx/effects.js';
import { _tc } from '../physics/debris.js';
import { spawnDust } from '../fx/wind.js';
import { bulletPath } from '../physics/hooks.js';
import { gustCol } from '../world/dust.js';
import { VM, WEAPONS } from '../weapons/models.js';
import { after, ejectPlayer } from '../weapons/shells.js';
import { flyBullet } from '../weapons/bullets.js';
import { _up, startKillCam } from '../cams/bulletCam.js';
import { throwKnife } from '../weapons/knife.js';
import { G, P, W, curId, kit, save, scP, scY, toast } from './state.js';
import { TUT } from './tutorial.js';
import { PM, TP, gun3, side3, tpOn } from '../actors/playerBody.js';
import { damage, fellOff, hearShot, trace } from './combat.js';
import { showBanner } from './rounds.js';
import { lock } from './input.js';
import { __set_vmFlashT, __set_vmKick, vmFlashT, vmKick } from './loop.js';

/* ---------------- player ---------------- */
const keys = {};
let mdx = 0, mdy = 0, specI = 0;
function playerHurt(src) {
  SFX.hurt(); hurtA = Math.min(1, hurtA + .55); P.punchP += .02;
  const dx = src.pos.x - P.pos.x, dz = src.pos.z - P.pos.z;
  const ang = Math.atan2(dx, -dz) - (-P.yaw);
  const el = $('dmg').firstChild; el.style.transform = `rotate(${(Math.atan2(dx, -dz) + P.yaw) * 180 / Math.PI}deg)`; dmgA = 1;
}
let hurtA = 0, dmgA = 0, hitA = 0;
function flashHit(hs) { hitA = 1; $('hitm').classList.toggle('hs', hs); }
function solidHit(x, z, feet, h, r) {
  for (const b of solids) {
    if (b.max.y <= feet + .45 || b.min.y >= feet + h) continue;
    const cx = clamp(x, b.min.x, b.max.x), cz = clamp(z, b.min.z, b.max.z);
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  }
  return false;
}
function groundAt(x, z, feet, r) {
  let g = baseY(x, z);
  for (const b of solids) {
    if (b.max.y > feet + .46) continue;
    const cx = clamp(x, b.min.x, b.max.x), cz = clamp(z, b.min.z, b.max.z);
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r * .5 && b.max.y > g) g = b.max.y;
  }
  return g;
}
let stepAcc = 0, runOn = false; // walking is the default; Shift switches to running and back
function updatePlayer(dt) {
  const canMove = G.phase !== 'freeze' && P.alive;
  const wantC = keys.ControlLeft || keys.ControlRight || keys.KeyC ? 1 : 0;
  P.crouch += clamp(wantC - P.crouch, -dt * 6, dt * 6);
  const walk = !runOn;
  const sp = 5.1 * WEAPONS[curId()].speed * (P.crouch > .5 ? .3 : walk ? .5 : 1) * (W.zoom ? (WEAPONS[curId()].bolt ? .6 : .8) : W.ads ? .75 : 1);
  const f = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const wish = V();
  if (canMove) {
    if (keys.KeyW) wish.add(f); if (keys.KeyS) wish.sub(f); if (keys.KeyD) wish.add(r); if (keys.KeyA) wish.sub(r);
    if (wish.lengthSq()) wish.normalize().multiplyScalar(sp);
  }
  const k = Math.min(1, (P.onGround ? (SLICK && SLICK(P.pos.x, P.pos.z) ? 2.4 : 11) : LEVELS[levelId].airK || 1.8) * dt); // airK: more steering in the air (Gulshan, to land on a car roof)
  P.vel.x += (wish.x - P.vel.x) * k; P.vel.z += (wish.z - P.vel.z) * k;
  if (canMove && keys.Space && P.onGround) { P.vel.y = LEVELS[levelId].jumpV || 5.4; P.onGround = false; } // a level may jump higher (Gulshan: onto the cars)
  P.vel.y -= 18 * dt;
  const h = 1.8 - .5 * P.crouch, R = .32;
  const nx = P.pos.x + P.vel.x * dt; if (!solidHit(nx, P.pos.z, P.pos.y, h, R)) P.pos.x = nx; else P.vel.x = 0;
  const nz2 = P.pos.z + P.vel.z * dt; if (!solidHit(P.pos.x, nz2, P.pos.y, h, R)) P.pos.z = nz2; else P.vel.z = 0;
  let ny = P.pos.y + P.vel.y * dt;
  for (const b of solids) { // head bump
    if (b.min.y <= P.pos.y + .45 || P.vel.y <= 0) continue;
    const cx = clamp(P.pos.x, b.min.x, b.max.x), cz = clamp(P.pos.z, b.min.z, b.max.z);
    if ((P.pos.x - cx) ** 2 + (P.pos.z - cz) ** 2 < R * R && ny + h > b.min.y) { ny = b.min.y - h; P.vel.y = 0; }
  }
  const g = groundAt(P.pos.x, P.pos.z, P.pos.y, R);
  if (ny <= g) { if (!P.onGround && P.vel.y < -6) SFX.step(null, .5); ny = g; P.vel.y = 0; P.onGround = true; } else P.onGround = ny - g < .02 && P.vel.y <= 0;
  P.pos.y = ny;
  if (DECK && ny < -2.4) { fellOff(P); return 0; }
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround && hs > 3.2) { stepAcc += hs * dt; if (stepAcc > 2.3) { stepAcc = 0; SFX.step(null, .28); if (TP) spawnDust(P.pos.clone().setY(.05), _up, _tc.setHex(gustCol), .45); } }
  return hs;
}
function playerShoot(alt) {
  const id = curId(), w = WEAPONS[id];
  if (W.reloadT > 0 || W.drawT > 0 || W.cd > 0) return;
  if (w.melee) return knifeAttack(alt);
  if (w.spinup && (W.spin || 0) < 1) return;
  if (!w.auto && W.fired) return;
  W.fired = true;
  if (W.ammo[id] <= 0) { SFX.empty(); W.cd = .25; if (W.res[id] > 0) startReload(); return; }
  W.ammo[id]--; W.cd = w.rate; TGT.shots++;
  if (W.sinceShot > .35) W.spray = 0;
  const [pp, py] = w.pattern(W.spray); W.spray++; W.sinceShot = 0;
  const hsp = Math.hypot(P.vel.x, P.vel.z);
  let spread = (w.scope && W.zoom ? w.scoped : w.spread) + w.move * clamp(hsp / 5, 0, 1) + (P.onGround ? 0 : .09);
  spread *= (P.crouch > .5 ? .6 : 1) * (W.ads && !w.scope && !w.spinup ? .55 : 1);
  if (w.auto) spread += Math.min(W.spray, 12) * .0009;
  const vgun = VM[id];
  if (vgun.sides) { W.side = ((W.side || 0) + 1) % vgun.sides.length; const sd = vgun.sides[W.side]; vgun.muzzle = sd.muzzle; vgun.flash = sd.flash; if (sd.port) vgun.port = sd.port; }
  const o = camera.position.clone(), n = w.pellets || 1, hits = new Map(); let first = null;
  let mzWorld = VM[id].muzzle.getWorldPosition(V()).applyMatrix4(camera.matrixWorld);
  const tp3 = tpOn(), pg3 = tp3 ? gun3(id) : null;
  if (pg3) mzWorld = side3(pg3, 'muzzle').getWorldPosition(V());
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), rr = (spread + (w.cone || 0)) * Math.sqrt(Math.random());
    const pitch = P.pitch + scP + pp + rr * Math.sin(a), yaw = P.yaw + scY + py + rr * Math.cos(a) / Math.max(.3, Math.cos(pitch));
    const d = V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    let so = o, sd = d;
    if (tp3) {
      const t0 = trace(P, o, d, 220), ap = o.clone().addScaledVector(d, t0.t);
      so = V(P.pos.x, P.pos.y + P.eye(), P.pos.z); const v = ap.sub(so); if (v.dot(d) > .3) sd = v.normalize();
    }
    const res = trace(P, so, sd, 220);
    const end = so.clone().addScaledVector(sd, res.t);
    bulletPath(so, sd, res, w, k);
    if (k === 0) { flyBullet(mzWorld, end, tp3 ? 1.2 : 3.5); first = { end, actor: res.actor }; } else if (k < 3) tracer(mzWorld, end);
    if (res.actor) {
      const fall = w.falloff ? clamp(1 - (res.t - w.falloff[0]) / (w.falloff[1] - w.falloff[0]), .2, 1) : 1;
      const h = hits.get(res.actor) || { dmg: 0, part: res.part };
      h.dmg += w.dmg * fall * (res.part === 'head' ? w.head : res.part === 'legs' ? .75 : 1); if (res.part === 'head') { h.part = 'head'; h.pt = end; }
      hits.set(res.actor, h);
    } else if (res.wall && k < 5) impact(res.wall, sd, w, P);
  }
  P.punchP = pp * .55 + (w.kick || 0); P.punchY = py * .55;
  __set_vmKick(w.heavy ? 1 + w.heavy * 1.7 : w.kick ? 1.8 : 1);
  const fl = VM[id].flash; fl.visible = true; fl.rotation.z = rand(0, 6); __set_vmFlashT(.045);
  if (pg3) { const pf = side3(pg3, 'flash'); if (pf) { pf.visible = true; pf.rotation.z = rand(0, 6); PM.flashT = .05; } }
  flashLight.position.copy(mzWorld); flashLight.intensity = w.pellets || w.scope ? 60 : 35;
  SFX[w.sound](); hearShot(P);
  if (w.heavy) { P.punchP += .006 * w.heavy; P.punchY += gauss() * .005 * w.heavy; }
  const sl = vgun.slides && vgun.slides[vgun.sides ? Math.min(W.side, vgun.slides.length - 1) : 0]; if (sl) sl.blow = 1;
  if (w.shell && !w.breakEject && !(w.spinup && W.spray % 2)) { if (w.eject) after(w.eject, () => { if (curId() === id) ejectPlayer(id); }); else ejectPlayer(id); }
  for (const [a, h] of hits) {
    const was = a.alive; damage(a, h.dmg, P, h.part, w.short, w.absorb);
    if (was && !a.alive && h.part === 'head' && h.pt && !a.isCiv) { TUT.f.hs = true; startKillCam(a, mzWorld, h.pt); }
  }
  if (first) { P.shotRec = { t: G.time, mz: mzWorld.clone(), end: first.end.clone(), actor: first.actor }; misFlightRoll(P, mzWorld, first.end, first.actor); }
  if (w.pump) { W.cycleT = w.rate; SFX.pump(.3); }
  if (w.bolt) { W.cycleT = w.rate; SFX.bolt(.35); if (W.zoom) { W.rezoom = W.zoom; W.zoom = 0; } }
  if (W.ammo[id] === 0 && W.res[id] > 0) setTimeout(() => { if (curId() === id && W.ammo[id] === 0) startReload(); }, w.bolt ? 600 : 250);
}
function knifeAttack(alt) {
  if (alt) return throwKnife();
  if (W.knives <= 0) return;
  W.twirl = -1; W.twirlWait = 1.6;
  W.cd = alt ? 1.0 : .45; W.knifeA = 1; W.knifeAlt = alt; SFX.swish();
  const o = camera.position.clone(); let hit = null, wall = null;
  for (const off of [0, -.14, .14, -.28, .28]) {
    const yaw = P.yaw + off, d = V(-Math.sin(yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(yaw) * Math.cos(P.pitch));
    const res = trace(P, o, d, alt ? 1.6 : 1.9);
    if (res.actor) { hit = res; break; }
    if (!wall && res.wall && res.t < 1.6) wall = res.wall;
  }
  if (hit) {
    const v = hit.actor, toMe = Math.atan2(P.pos.x - v.pos.x, P.pos.z - v.pos.z);
    const back = !v.isPlayer && Math.abs(angDiff(v.yaw, toMe)) > 2.1;
    SFX.stab();
    damage(v, back ? (alt ? 200 : 120) : (alt ? 65 : 35), P, 'body', back ? 'knife, from behind' : 'knife', .15);
  } else if (wall) { SFX.clink(wall.p); impact(wall, null, { dmg: 40 }, P); }
}
function startReload() {
  const id = curId(), w = WEAPONS[id];
  if (w.melee || W.reloadT > 0 || W.ammo[id] >= w.mag || W.res[id] <= 0 || !P.alive) return;
  if (w.breakEject) { const spent = w.mag - W.ammo[id]; after(.35, () => { if (curId() === id) for (let i = 0; i < spent; i++) ejectPlayer(id, true); }); }
  W.reloadT = w.reload; W.ads = false; W.zoom = 0; W.rezoom = 0; W.cycleT = 0; SFX.reload(w.slot === 'secondary' ? 'pistol' : 'rifle', w.reload);
}
function switchTo(s) {
  if (s === W.slot || !P.alive) return;
  if (s === 'melee' && W.knives <= 0) { toast('সব প্রজাপতি ছুরি ছোড়া হয়ে গেছে · পড়ে থাকা ছুরির কাছে গেলে তুলে নেবেন'); return; }
  if (s === 'melee') { W.twirl = 0; W.twirlT0 = 0; }
  W.last = W.slot; W.slot = s; W.reloadT = 0; W.spin = 0; W.drawT = s === 'melee' ? .3 : .45; W.ads = false; W.zoom = 0; W.rezoom = 0; W.cycleT = 0; W.spray = 0;
  if (ac) { const t = ac.currentTime; nz(bus(), t, .06, 'bandpass', 1500, 3, .35); }
}
function fillAmmo(id) { W.ammo[id] = WEAPONS[id].mag; W.res[id] = WEAPONS[id].reserve; }
function equip(id) {
  const w = WEAPONS[id];
  W[w.slot] = id; if (!TUT.on) { kit[w.slot] = id; save(); } fillAmmo(id); TUT.f.buy = true;
  W.slot = 'primary'; switchTo(w.slot); W.drawT = .45;
  for (const b of document.querySelectorAll('#buy .card')) b.setAttribute('aria-pressed', b.dataset.w === W.primary || b.dataset.w === W.secondary);
}
const canBuy = () => G.mode === 'play' && P.alive && (G.phase === 'freeze' || (G.phase === 'live' && G.clock > 100));
function openBuy() {
  if (!canBuy()) { showBanner('অস্ত্র বাছাই বন্ধ', 'রাউন্ডের শুরুতে অস্ত্র বাছুন', 1.4); return; }
  G.buying = true; W.trigger = false; W.ads = false; W.zoom = 0; $('buy').hidden = false;
  for (const b of document.querySelectorAll('#buy .card')) b.setAttribute('aria-pressed', b.dataset.w === W.primary || b.dataset.w === W.secondary);
  document.exitPointerLock?.();
}
function closeBuy(relock) { G.buying = false; $('buy').hidden = true; if (relock) lock(); }

function __set_mdx(v) { return (mdx = v); } // lets other modules assign this module's mdx
function __set_mdy(v) { return (mdy = v); } // lets other modules assign this module's mdy
function __set_specI(v) { return (specI = v); } // lets other modules assign this module's specI
function __set_hurtA(v) { return (hurtA = v); } // lets other modules assign this module's hurtA
function __set_dmgA(v) { return (dmgA = v); } // lets other modules assign this module's dmgA
function __set_hitA(v) { return (hitA = v); } // lets other modules assign this module's hitA
function __set_runOn(v) { return (runOn = v); } // lets other modules assign this module's runOn
export { __set_dmgA, __set_hitA, __set_hurtA, __set_mdx, __set_mdy, __set_runOn, __set_specI, canBuy, closeBuy, dmgA, equip, fillAmmo, flashHit, hitA, hurtA, keys, mdx, mdy, openBuy, playerHurt, playerShoot, runOn, specI, startReload, switchTo, updatePlayer };
