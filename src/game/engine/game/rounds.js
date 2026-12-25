import './player.js'; // keeps the original order: the part before this one runs first
import { $, OPT, bn, irand } from '../core/util.js';
import { TGT, tgtClear } from './targets.js';
import { SPAWN, levelId } from '../levels/builder.js';
import { TRN } from '../levels/train/coach.js';
import { MIS, misHide } from '../levels/train/mission.js';
import { HOS, hosCheck, hosStart } from '../levels/hostage/kit.js';
import { LEVELS } from '../levels/index.js';
import { SFX } from '../levels/street/metro.js';
import { decals } from '../fx/effects.js';
import { resetPhysics } from '../physics/hooks.js';
import { clearShells } from '../cams/bulletCam.js';
import { TK_MAX, clearThrown } from '../weapons/knife.js';
import { TEAM } from '../actors/characters.js';
import { G, P, W, actors, applyRoster, bots, setOptic } from './state.js';
import { TUT } from './tutorial.js';
import { placeCivs } from '../actors/civilians.js';
import { PM } from '../actors/playerBody.js';
import { __set_specI, fillAmmo, specI } from './player.js';

/* ---------------- rounds ---------------- */
function showBanner(t, sub = '', dur = 2.5) {
  const b = $('banner'); b.textContent = t;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
  b.style.opacity = 1; clearTimeout(showBanner.t); showBanner.t = setTimeout(() => b.style.opacity = 0, dur * 1000);
}
function setupRound() {
  PM.deathT = 0; PM.runW = 0; PM.inner.rotation.set(0, 0, 0); PM.inner.position.set(0, 0, 0);
  P.pos.set(SPAWN.p[0], 0, SPAWN.p[1]); P.vel.set(0, 0, 0); P.yaw = 0; P.pitch = 0; P.hp = 100; P.armor = 100; P.alive = true; P.crouch = 0;
  applyRoster(levelId);
  if (TUT.on) { W.primary = 'carbine'; W.secondary = 'pistol'; setOptic('carbine', false); }
  W.ammo = {}; W.res = {}; fillAmmo(W.primary); fillAmmo(W.secondary);
  Object.assign(W, { slot: 'primary', last: 'secondary', reloadT: 0, drawT: .45, ads: false, zoom: 0, rezoom: 0, cycleT: 0, knifeA: 0, cd: 0, knives: TK_MAX, twirl: -1, twirlWait: 1 });
  clearThrown();
  const pool = { 0: ['carbine', 'carbine', 'kestrel', 'smg', 'shotgun', 'sniper', 'lmg'], 1: ['carbine', 'carbine', 'kestrel', 'smg', 'shotgun', 'sniper', 'lmg'] };
  const pick = t => { const l = pool[t]; const i = irand(0, l.length - 1); const id = l[i]; if (id === 'sniper' || id === 'shotgun' || id === 'lmg') l.splice(i, 1); return id; };
  const s0 = SPAWN.a, s1 = SPAWN.b;
  let i0 = 0, i1 = 0;
  for (const b of bots) {
    if (b.benched) continue;
    const [x, z] = b.team === 0 ? s0[i0++] : s1[i1++];
    b.reset(x, z, b.team === 0 ? Math.PI : 0, pick(b.team)); b.home = [x, z]; b.downT = 0;
  }
  placeCivs();
  for (const d of decals) d.visible = false;
  clearShells(); resetPhysics();
  G.phase = 'freeze'; G.phaseT = 3; G.clock = 115; __set_specI(0);
  if (OPT.explore) TGT.want = true; else tgtClear(); // exploring: targets go up on the next tick
}
function startMatch() {
  TUT.on = !OPT.explore && !!LEVELS[levelId].tutorial; TUT.i = 0; TUT.f = {}; TUT.done = false; TUT.okT = 0; $('tut').hidden = !TUT.on;
  TGT.hits = TGT.heads = TGT.shots = TGT.hitShots = 0; TGT.lastShot = -1;
  G.score = [0, 0]; G.round = 0; G.knifeWound = G.knifeKill = false; for (const a of actors) { a.kills = 0; a.deaths = 0; }
  MIS.on = !OPT.explore && !!LEVELS[levelId].mission; TRN.live = MIS.on; // exploring skips the train's mission too
  if (MIS.ui) MIS.ui.boss.firstChild.textContent = 'মটকু বাকের';
  HOS.on = !OPT.explore && !!LEVELS[levelId].hostage; if (!HOS.on && HOS.prevSec) { W.secondary = HOS.prevSec; HOS.prevSec = null; }
  if (HOS.on) { hosStart(); return; }
  if (MIS.on) { MIS.start(); return; }
  misHide();
  nextRound();
}
function nextRound() {
  G.round++; setupRound();
  if (TUT.on) { TUT.start = P.pos.clone(); showBanner('প্রশিক্ষণ', 'নিশানাগুলো গুলি ছোড়ে না · ধাপে ধাপে নির্দেশ মানুন', 3); }
  else if (OPT.explore) showBanner('ঘুরে দেখা', 'কোনো শত্রু নেই · হলুদ চিহ্নে লক্ষ্যবস্তু: স্টিলের নিশানা, বোতল, ঘণ্টা · গুলি করে দেখুন', 3.5);
  else showBanner(`রাউন্ড ${bn(G.round)}`, LEVELS[levelId].tip || 'প্রস্তুত হোন · অস্ত্র বদলাতে B চাপুন', 2.8);
  SFX.beep(660, 3);
}
function alive(t) { return actors.filter(a => a.team === t && a.alive).length; }
function checkRound() {
  if (HOS.on) return hosCheck();
  if (MIS.on) return MIS.check();
  if (G.phase !== 'live' || TUT.on || OPT.explore) return; // exploring: no rounds to win or lose
  const a = alive(0), b = alive(1);
  if (a && b) return;
  endRound(a ? 0 : b ? 1 : -1);
}
function endRound(win, head) {
  G.phase = 'end'; G.phaseT = 4.5;
  if (win >= 0) G.score[win]++;
  const mine = win === 0;
  showBanner(head || (win < 0 ? 'রাউন্ড ড্র' : TEAM[win].winTxt), bn(`${G.score[0]} – ${G.score[1]}`), 4);
  if (win >= 0) SFX.chord(mine);
}

export { alive, checkRound, endRound, nextRound, setupRound, showBanner, startMatch };
