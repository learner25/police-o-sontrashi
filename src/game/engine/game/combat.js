import '../actors/playerBody.js'; // keeps the original order: the part before this one runs first
import { $, V } from '../core/util.js';
import { LSHOT, ROOF_DROP, levelId } from '../levels/builder.js';
import { MIS, misBossDown } from '../levels/train/mission.js';
import { LEVELS } from '../levels/index.js';
import { rayBox, raySphere, rayWorld } from '../physics/rays.js';
import { SFX } from '../levels/street/metro.js';
import { burst } from '../fx/effects.js';
import { G, actors, bots } from './state.js';
import { TUT } from './tutorial.js';
import { civs, hurtCiv, scareCivs } from '../actors/civilians.js';
import { __set_hurtA, __set_specI, flashHit, hurtA, playerHurt, specI } from './player.js';
import { checkRound, showBanner } from './rounds.js';
import { startSlowmo } from './slowmo.js';

/* ---------------- combat ---------------- */
function hitActor(a, o, d, maxT) {
  let best = maxT, part = null;
  const th = raySphere(o, d, a.head(), .15); if (th > 0 && th < best) { best = th; part = 'head'; }
  const box = { min: V(a.pos.x - .26, a.pos.y, a.pos.z - .26), max: V(a.pos.x + .26, a.pos.y + a.topY(), a.pos.z + .26) };
  const tb = rayBox(o, d, box, best);
  if (tb > 0 && tb < best) { best = tb; part = (o.y + d.y * tb) - a.pos.y < .8 ? 'legs' : 'body'; }
  return part ? { t: best, part } : null;
}
function trace(shooter, o, d, range) {
  const w = rayWorld(o, d, range, true); let best = w ? w.t : range, actor = null, part = null;
  for (const a of actors) {
    if (!a.alive || a.team === shooter.team) continue;
    const h = hitActor(a, o, d, best); if (h) { best = h.t; actor = a; part = h.part; }
  }
  for (const a of civs) {
    if (!a.alive || !a.root.visible || (a.hostage && !shooter.isPlayer)) continue;
    const h = hitActor(a, o, d, best); if (h) { best = h.t; actor = a; part = h.part; }
  }
  return { t: best, actor, part, wall: actor ? null : w };
}
function hearShot(src) {
  if (LSHOT) LSHOT(src.pos, 24);
  scareCivs(src.pos, 30);
  for (const b of bots) if (b.alive && b.team !== src.team && !b.target && b.pos.distanceTo(src.pos) < 28 && Math.random() < .6) { b.lastKnown = src.pos.clone(); b.lastSeen = G.time - 2; b.alertT = G.time; }
}
function damage(v, dmg, src, part, wname, absorb = .45) {
  if (!v.alive) return;
  v.hitBy = src; // who hit last (the hostage maps throw a body away from him)
  if (v.isCiv) return hurtCiv(v, dmg, src, part);
  if (src.isPlayer) { TUT.f.hit = true; }
  if (v.armor > 0 && part !== 'legs') { const ab = dmg * absorb; v.armor = Math.max(0, v.armor - ab * .8); dmg -= ab; }
  v.hp -= dmg;
  const hp = (v.isPlayer ? v.head() : v.chest());
  burst(hp, 6, 'blood', V(0, 0, 0), 1.4);
  if (v.isPlayer) playerHurt(src);
  else { v.alertT = G.time; if (!v.target) { v.lastKnown = src.pos.clone(); v.lastSeen = G.time - 1; } }
  if (src.isPlayer) { if (part === 'head') SFX.head(); else SFX.hit(); flashHit(part === 'head'); }
  if (v.hp <= 0) { if (v.boss && MIS.on) return misBossDown(v, src); kill(v, src, part === 'head', wname); }
}
function kill(v, src, hs, wname) {
  v.alive = false; v.hp = 0; v.deaths++; src.kills++;
  if (!v.isPlayer) { v.deathT = 0; v.flash.visible = false; SFX.thud(v.pos.clone()); }
  const row = document.createElement('div');
  if (src.isPlayer || v.isPlayer) row.className = 'me';
  const a = document.createElement('span'); a.className = src.team ? 'r' : 'a'; a.textContent = src.name;
  const w = document.createElement('small'); w.textContent = wname;
  const b = document.createElement('span'); b.className = v.team ? 'r' : 'a'; b.textContent = v.name;
  row.append(a, w); if (hs) { const e = document.createElement('em'); e.textContent = 'হেডশট'; row.append(e); } row.append(b);
  $('feed').prepend(row); setTimeout(() => row.remove(), 6000);
  while ($('feed').children.length > 5) $('feed').lastChild.remove();
  if (src.isPlayer && !v.isPlayer) startSlowmo(); // the bullet and knife cams cancel this when they start
  if (v.isPlayer) { showBanner(`${src.name} আপনাকে মেরে ফেলেছে`, 'আপনার দলকে দেখছেন · বদলাতে ক্লিক করুন', 2.5); __set_specI(0); }
  checkRound();
}

// off the edge of the roof: a death that nobody gets the kill for
function fellOff(v) {
  if (!v.alive) return;
  v.alive = false; v.hp = 0; v.deaths++;
  const row = document.createElement('div'); if (v.isPlayer) row.className = 'me';
  const b = document.createElement('span'); b.className = v.team ? 'r' : 'a'; b.textContent = v.name;
  const w = document.createElement('small'); w.textContent = LEVELS[levelId].fallTxt || 'ছাদ থেকে পড়ে গেছে';
  row.append(b, w); $('feed').prepend(row); setTimeout(() => row.remove(), 6000);
  while ($('feed').children.length > 5) $('feed').lastChild.remove();
  if (v.isPlayer) { SFX.hurt(); v.pos.y = ROOF_DROP; v.vel.set(0, 0, 0); __set_hurtA(1); showBanner(MIS.on ? 'চলন্ত ট্রেন থেকে পড়ে গেছেন' : 'ছাদ থেকে পড়ে গেছেন', 'আপনার দলকে দেখছেন · বদলাতে ক্লিক করুন', 2.5); __set_specI(0); }
  else { v.deathT = 0; v.flash.visible = false; }
  checkRound();
}

export { damage, fellOff, hearShot, trace };
