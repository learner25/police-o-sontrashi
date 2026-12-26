import './tick.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, V, bn, clamp, gauss, rand } from '../../core/util.js';
import { camera, renderer, scene } from '../../core/renderer.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, level, levelId, pickR } from '../builder.js';
import { ctex } from '../../world/dhakaTextures.js';
import { TR, trainMats, trBake, trCoach, trDeck, trLoco, TRN, trRowZ } from './coach.js';
import { TR_ROUTE_LEN, trHorn, trScroll } from './scenery.js';
import { LEVELS, buildLevel } from '../index.js';
import { los, rayWorld } from '../../physics/rays.js';
import { OFF, nearestFree } from '../../ai/navgrid.js';
import { ac, bus, nz, tone } from '../../audio/sfx.js';
import { SFX } from '../street/metro.js';
import { burst, decals, fxAdd, parts } from '../../fx/effects.js';
import { chunks, spawnBit, _tc } from '../../physics/debris.js';
import { spawnDust } from '../../fx/wind.js';
import { resetPhysics, updatePhysics } from '../../physics/hooks.js';
import { ENV_SRC, OIL, _ob, _od, blastBits, spawnFlame, startBlastSlowmo, warps } from '../depot/oil.js';
import { after } from '../../weapons/shells.js';
import { clearShells, endKillCam, KC, startFlightCam, _up } from '../../cams/bulletCam.js';
import { clearThrown, sstep, TK_MAX } from '../../weapons/knife.js';
import { BAKER, G, P, W, bots, toast } from '../../game/state.js';
import { PM } from '../../actors/playerBody.js';
import { damage } from '../../game/combat.js';
import { fillAmmo, keys, __set_mdx, __set_mdy } from '../../game/player.js';
import { showBanner } from '../../game/rounds.js';
import { SM, startSlowmo } from '../../game/slowmo.js';
import { setKcLabel } from '../../cams/knifeCam.js';
import { ring, updateBullets } from '../../weapons/bullets.js';

/* ---- the boss fight's script. Six stages; dying sends you back to the start of the stage you were on ---- */
// level ৯ (বোমা) is the bomb stage of গতি played on its own: the same train, starting straight at the defuse
const TRAIN_ID = { train: 1, bomb: 1 };
const MIS_ST = [
  { id: 'carriage', mode: 'in', b: false, xb: 4.5, title: 'সুবর্ণ এক্সপ্রেস হাইজ্যাক' },
  { id: 'cross', mode: 'in', b: true, xb: 4.5, title: 'ট্রেন থেকে ট্রেনে গোলাগুলি' },
  { id: 'roofA', mode: 'roof', b: true, xb: 4.5, title: 'চলন্ত ট্রেনের ছাদে' },
  { id: 'jump', mode: 'roof', b: true, xb: .5, title: 'পাশের ট্রেনে লাফ' },
  { id: 'baker', mode: 'roof', b: true, xb: .5, title: 'মটকু বাকের' },
  { id: 'bomb', mode: 'in', b: true, xb: .5, title: 'বোমা নিষ্ক্রিয় করুন' },
];
const MIS = {
  on: false, i: 0, sub: '', t: 0, deadT: 0, busy: false, ui: null, lines: [], lineT: 0, need: 0, got: 0, spawned: 0, maxAlive: 0, spots: [], spawnT: 0,
  timer: false, bombT: 180, bombT0: 180, bombAt: null, defuse: 0, defused: false, ambush: false, mark: null, done: false, boomed: false, tauntT: 0, startT: 0, hintT: 0, beepT: 0, boss: null,
  start() { misStart(); }, check() { misCheck(); }, tick(dt) { misTick(dt); },
};
const MIS_TAUNT = ['আয় পুলিশ, আয়! মটকু বাকেরকে কেউ ধরতে পারেনি!', 'এই ট্রেন আমার! নেমে যা, নইলে ফেলে দেব!', 'আমার ভীম মেশিনগানের সামনে দাঁড়াতে পারবি না!', 'হা হা! চলন্ত ট্রেন থেকে পড়লে হাড়গোড় খুঁজে পাবে না!', 'গুলি কর, দেখি তোর হাতে কত জোর!'];
function misUI() {
  if (MIS.ui) return MIS.ui;
  const mk = (css, parent) => { const e = document.createElement('div'); Object.assign(e.style, css); (parent || $('hud')).appendChild(e); return e; };
  const sub = mk({ position: 'absolute', left: '50%', bottom: '160px', transform: 'translateX(-50%)', maxWidth: 'min(780px,90vw)', padding: '8px 18px', background: 'rgba(10,9,7,.7)', borderRadius: '6px', fontSize: '19px', lineHeight: '1.4', color: '#f1ece0', textAlign: 'center', opacity: '0', transition: 'opacity .25s', pointerEvents: 'none' });
  const who = document.createElement('b'); who.style.color = '#e9b949'; who.style.marginRight = '8px'; const say = document.createElement('span'); sub.append(who, say);
  const boss = mk({ position: 'absolute', left: '50%', top: '66px', transform: 'translateX(-50%)', width: 'min(440px,70vw)', textAlign: 'center', display: 'none', pointerEvents: 'none', fontSize: '16px', color: '#f6d9c8', textShadow: '0 1px 3px #000' });
  const bossName = document.createElement('div'); bossName.textContent = 'মটকু বাকের';
  const bossBar = document.createElement('div'); Object.assign(bossBar.style, { height: '10px', marginTop: '4px', background: 'rgba(0,0,0,.55)', border: '1px solid rgba(255,255,255,.35)', borderRadius: '3px', overflow: 'hidden' });
  const bossFill = document.createElement('div'); Object.assign(bossFill.style, { height: '100%', width: '100%', background: 'linear-gradient(90deg,#c62828,#ff7043)' });
  bossBar.append(bossFill); boss.append(bossName, bossBar);
  const prog = mk({ position: 'absolute', left: '50%', top: '60%', transform: 'translateX(-50%)', width: '280px', textAlign: 'center', display: 'none', pointerEvents: 'none', fontSize: '16px', color: '#fff', textShadow: '0 1px 3px #000' });
  const progT = document.createElement('div'); progT.textContent = 'বোমা নিষ্ক্রিয় করা হচ্ছে… E চেপে ধরে রাখুন';
  const progBar = document.createElement('div'); Object.assign(progBar.style, { height: '8px', marginTop: '6px', background: 'rgba(0,0,0,.6)', borderRadius: '4px', overflow: 'hidden' });
  const progFill = document.createElement('div'); Object.assign(progFill.style, { height: '100%', width: '0%', background: '#7fd17f' });
  progBar.append(progFill); prog.append(progT, progBar);
  const fade = document.createElement('div'); Object.assign(fade.style, { position: 'fixed', inset: '0', background: '#000', opacity: '0', transition: 'opacity .45s', pointerEvents: 'none', zIndex: '40' }); document.body.appendChild(fade);
  // a beam of light over whatever you have to reach next
  const beam = new THREE.Group();
  beam.add(new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 7, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd24a, ...fxAdd, opacity: .32 })));
  beam.children[0].position.y = 3.5;
  const ringM = new THREE.Mesh(new THREE.RingGeometry(.45, .6, 32), new THREE.MeshBasicMaterial({ color: 0xffd24a, ...fxAdd, opacity: .7 })); ringM.rotation.x = -Math.PI / 2; ringM.position.y = .03; beam.add(ringM);
  beam.visible = false; scene.add(beam);
  return MIS.ui = { sub, who, say, boss, bossFill, prog, progFill, fade, beam };
}
function misHide() {
  if (!MIS.ui) return;
  const u = MIS.ui; u.sub.style.opacity = 0; u.boss.style.display = 'none'; u.prog.style.display = 'none'; u.beam.visible = false; u.fade.style.opacity = 0;
  $('clock').style.color = '';
}
function misSay(lines) { for (const l of lines) MIS.lines.push(l); }
function misObj(head, text) {
  $('tut').hidden = false; $('tut').classList.remove('ok');
  $('tutn').textContent = levelId === 'bomb' ? `বস লড়াই: বোমা · ${MIS_ST[MIS.i].title}` : `বস লড়াই: গতি · ধাপ ${bn(MIS.i + 1)} / ${bn(MIS_ST.length)} · ${MIS_ST[MIS.i].title}`; $('tutt').textContent = head; $('tutp').textContent = text;
}
const misFoes = () => bots.filter(b => b.team === 1 && !b.boss);
// two police teammates ride with you inside train A (the carriage fight and the shootout with train B); they hit softer so you
// stay the one who does the job, and they stay behind when you climb onto the roof
function misAllies(spots) {
  bots.filter(b => b.team === 0).slice(0, 2).forEach((b, k) => {
    const [x, z, zone] = spots[k]; misSpawn(b, x, z, zone, k ? 'kestrel' : 'carbine');
    b.yaw = Math.PI; b.dmgK = .6; b.errK = TRN.mode === 'roof' ? 1.8 : 1.2; b.onB = false; b.hp = 160;
  });
}
// everyone off the field: the gang until their stage calls them, and the police bots for good (this is a one-man job). The police
// bots can still be standing in from the map chosen before this one, so they are benched here and not only by applyRoster.
function misHideFoes() { for (const b of bots) { b.benched = true; b.alive = false; b.caught = false; b.root.visible = false; b.onB = false; if (b.flash) b.flash.visible = false; } }
// a spot for a bot: snapped to the nearest cell it can walk from, with a stretch of coach to roam
function misCell(x, z) { const [i, j] = nearestFree(x, z); return [i - OFF + .5, j - OFF + .5]; }
function misZone(cx, z0, z1, cols = [0]) { const l = []; for (let z = z0; z <= z1; z += 2.5) for (const c of cols) { const [x, zz] = misCell(cx + c, z); if (Math.abs(x - (cx + c)) < 1.2) l.push([x, zz]); } return l; }
function misSpawn(b, x, z, zone, wid) {
  if (Math.hypot(x - P.pos.x, z - P.pos.z) < 5) z = clamp(z + (z >= P.pos.z ? 7 : -7), -33, 33); // never right on top of you
  const [cx, cz] = misCell(x, z);
  b.benched = false; b.reset(cx, cz, Math.atan2(P.pos.x - cx, P.pos.z - cz), wid || pickR(Math.random, ['carbine', 'kestrel', 'smg', 'carbine', 'shotgun', 'kestrel']));
  b.errK = TRN.mode === 'roof' ? 2.4 : 1.3; b.dmgK = 1; // in the open on a swaying roof they shoot wider
  b.home = [cx, cz]; b.route = []; b.zone = zone && zone.length ? zone : null; b.roam = null; b.onB = cx > (TRN.xa + TRN.xb) / 2; b.counted = false; b.downT = 0; b.alertT = G.time;
  b.root.visible = true;
}
// a wave: need kills in all, at most maxAlive at once; spots are [x, z, zone]
function misWave(need, maxAlive, first, spots, delay = 3.5) {
  MIS.need = need; MIS.got = 0; MIS.maxAlive = maxAlive; MIS.spots = spots; MIS.spawned = 0; MIS.spawnT = delay; MIS.delay = delay;
  const foes = misFoes();
  first.forEach((s, k) => { if (foes[k]) { misSpawn(foes[k], s[0], s[1], s[2], s[3]); MIS.spawned++; } });
}
function misWaveTick(dt) {
  if (MIS.spawned >= MIS.need) return;
  const live = misFoes().filter(b => b.alive).length;
  if (live >= MIS.maxAlive) return;
  MIS.spawnT -= dt; if (MIS.spawnT > 0) return;
  // reuse a bot that has been down a while, at the spot farthest from you
  const b = misFoes().find(f => !f.alive && (f.benched || f.deathT >= 1)); if (!b) return;
  const sp = [...MIS.spots].sort((a, c) => Math.hypot(c[0] - P.pos.x, c[1] - P.pos.z) - Math.hypot(a[0] - P.pos.x, a[1] - P.pos.z))[0];
  misSpawn(b, sp[0], sp[1], sp[2], sp[3]); MIS.spawned++; MIS.spawnT = MIS.delay;
}
function misPlayer(x, z, yaw) {
  PM.deathT = 0; PM.runW = 0; PM.inner.rotation.set(0, 0, 0); PM.inner.position.set(0, 0, 0);
  P.pos.set(x, 0, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; P.hp = 100; P.armor = 100; P.alive = true; P.crouch = 0; P.onGround = true;
  W.ammo = {}; W.res = {}; fillAmmo(W.primary); fillAmmo(W.secondary); W.res[W.primary] *= 2; W.res[W.secondary] *= 2;
  Object.assign(W, { slot: 'primary', last: 'secondary', reloadT: 0, drawT: .45, ads: false, zoom: 0, rezoom: 0, cycleT: 0, knifeA: 0, cd: 0, knives: TK_MAX, twirl: -1, twirlWait: 1 });
  clearThrown(); clearShells(); resetPhysics(); for (const d of decals) d.visible = false;
}
function misStart() {
  misUI(); misHide();
  Object.assign(MIS, { on: true, done: false, startT: G.time, timer: false, bombT0: 180, boomed: false, defused: false });
  TRN.live = true; G.clock = 115; P.kills = 0; P.deaths = 0;
  const s0 = LEVELS[levelId].startStage || 0;
  if (s0) showBanner('বস লড়াই: বোমা', 'মটকু বাকেরের ট্রেনে বোমা · সময় তিন মিনিট', 3.2);
  else showBanner('বস লড়াই: মটকু বাকের', 'দুটো হাইজ্যাক হওয়া চলন্ত ট্রেন', 3.2);
  misEnter(s0, true);
}
// go to stage i. fresh: rebuild the map for the stage and put you at its start (a checkpoint); otherwise carry straight on
function misEnter(i, fresh) {
  const st = MIS_ST[i];
  Object.assign(MIS, { i, sub: 'go', t: 0, deadT: 0, busy: false, mark: null, need: 0, got: 0, spawned: 0, spots: [], spawnT: 0, ambush: false, boomed: false, tauntT: 6 });
  MIS.lines.length = 0; MIS.lineT = 0; MIS.ui.sub.style.opacity = 0; MIS.ui.prog.style.display = 'none'; MIS.ui.boss.style.display = 'none';
  G.phase = 'live'; G.phaseT = 0; FC.next = G.time + 6; // no bullet cam in the first seconds of a stage
  if (fresh) {
    TRN.mode = st.mode; TRN.xb = st.xb; TRN.bHere = st.b;
    misHideFoes(); BAKER.boss = true;
    buildLevel(TRAIN_ID[levelId] ? levelId : 'train');
    misHideFoes();
  }
  const xa = TRN.xa, xb = TRN.xb;
  if (fresh) MIS.timer = false;
  if (st.id === 'carriage') {
    if (fresh) misPlayer(xa, 31, 0);
    misAllies([[xa - .5, 24.5, misZone(xa, 2, 32)], [xa + .5, 23.5, misZone(xa, 2, 32)]]); // they hold the back two coaches and cover you
    misObj('ট্রেনের সন্ত্রাসীদের থামান', 'সামনের দুই বগিতে তিনজন সন্ত্রাসী · সিটের আড়াল নিন · সঙ্গে দুজন সহকর্মী');
    misWave(3, 3, [[xa - .5, -4, misZone(xa, -9, 9)], [xa + .5, -18, misZone(xa, -32, -14)], [xa - .5, -30, misZone(xa, -32, -14)]], []);
    misSay([['কন্ট্রোল রুম', 'মটকু বাকেরের দল সুবর্ণ এক্সপ্রেস হাইজ্যাক করেছে! নুসরাত আর রফিক আপনার সঙ্গে আছে। সামনের বগিগুলো খালি করুন।', 5]]);
  } else if (st.id === 'cross') {
    if (fresh) { misPlayer(xa, 22, -Math.PI / 2); misAllies([[xa, 14, misZone(xa, -32, 32)], [xa, -6, misZone(xa, -32, 32)]]); }
    else for (const b of bots) if (b.team === 0 && b.alive) { b.zone = misZone(xa, -32, 32); b.roam = null; } // spread along the coaches facing train B
    misObj('পাশের ট্রেনের সন্ত্রাসীদের গুলি করুন', 'জানালার কাচ ভেঙে গুলি চলবে · বসে পড়লে (Ctrl) জানালার নিচে আড়াল');
    const win = (z0, z1) => misZone(xb, z0, z1);
    const c1 = win(-32, -14), c2 = win(-9, 9), c3 = win(14, 32);
    misWave(4, 4, [[xb - .5, -26, c1], [xb - .5, -4, c2], [xb - .5, 6, c2], [xb - .5, 24, c3]], []); // four gunmen, and nobody comes to replace them
    if (fresh) misSay([['কন্ট্রোল রুম', 'মহানগর গোধূলির জানালা থেকে ওরা গুলি করছে! পাল্টা জবাব দিন!', 4]]);
  } else if (st.id === 'roofA') {
    if (fresh) misPlayer(xa - .93, 12.4, 0);
    misObj('ছাদের চার সন্ত্রাসীকে থামান', 'কিনারা থেকে পড়লেই মৃত্যু · বগির মাঝের ফাঁক লাফিয়ে পার হোন');
    const za = misZone(xa, -32, -14), zb1 = misZone(xb, -9, 9), zb3 = misZone(xb, 14, 32), zb2 = misZone(xb, -32, -14);
    misWave(4, 4, [[xa, -26, za], [xa, -17, za], [xb, -5, zb1], [xb, 20, zb3]], []); // a fixed four: two on this roof, two across on B's
    misAllies([[xa, 6, misZone(xa, -14, 32)], [xa, 2, misZone(xa, -14, 32)]]); // Nusrat and Rafiq come up the ladder behind you
    void zb2;
    misSay([['কন্ট্রোল রুম', 'ছাদেও ওরা আছে! নুসরাত আর রফিক আপনার পেছনে উঠে আসছে। নিচু হয়ে লড়ুন, লাগেজ আর এসি বক্সের আড়াল নিন।', 5]]);
  } else if (st.id === 'jump') {
    if (fresh) { misPlayer(xa + .6, -2, -Math.PI / 2); MIS.sub = 'jump'; misJumpObj(); misAllies([[xa, -12, misZone(xa, -14, 32)], [xa, 10, misZone(xa, -14, 32)]]); }
    else {
      MIS.sub = 'slide';
      misObj('শক্ত করে দাঁড়ান', 'মটকু বাকেরের ট্রেন পাশে চলে আসছে…');
      misSay([['চালক (ওয়্যারলেস)', 'সামনে লাইন দুটো মিলছে! মটকু বাকেরের ট্রেন একদম গা ঘেঁষে চলে আসবে!', 4]]);
      after(2.5, () => {
        if (!MIS.on || MIS.i !== 3) return;
        TRN.slide = { t: 0, dur: 7, x0: TRN.xb, x1: .5 }; trHorn(V(TRN.xb, 2, -30), 1.2);
        for (const d of decals) if (d.position.x > TRN.xa + 2.2) d.visible = false;
        if (ac) { const t = ac.currentTime; nz(bus(V(TRN.xb, 0, 0)), t, 6.5, 'bandpass', 3200, 6, .35, 1.2); nz(bus(V(TRN.xb, 0, -20)), t + .5, 6, 'bandpass', 4100, 8, .25, 1.5); }
      });
    }
  } else if (st.id === 'baker') {
    if (fresh) { misPlayer(xb - .5, 24, 0); misAllies([[xa, 14, misZone(xa, -14, 32)], [xa, 26, misZone(xa, -14, 32)]]); } // they cover you from train A's roof
    misObj('মটকু বাকেরকে ধরুন', 'ওর গায়ে বর্ম, মাথায় গুলি বেশি কাজের · সাথের লোকদেরও সামলান');
    const z1 = misZone(xb, -32, -14), z2 = misZone(xb, -9, 9), z3 = misZone(xb, 14, 32);
    misSpawn(BAKER, xb, -27, z1.concat(misZone(xb, -9, -2)), 'lmg'); BAKER.hp = 650; BAKER.armor = 160; BAKER.errK = 2.6; BAKER.dmgK = .45; MIS.boss = { hp0: 650 };
    misWave(3, 3, [[xb, -8, z2], [xb, 4, z2], [xb, -15, z1]], []); void z3; // Baker and his three men, nobody else
    misSay([['মটকু বাকের', 'কে রে তুই? মটকু বাকেরের ট্রেনে উঠে এসেছিস! আজ তোর শেষ দিন!', 4]]);
  } else if (st.id === 'bomb') {
    if (fresh) misPlayer(xb, -2.6, 0);
    if (fresh) { MIS.bombT = Math.max(MIS.bombT0, 90); MIS.timer = true; }
    misAllies([[xb, 1.4, misZone(xb, -9, 9)], [xb, 3.2, misZone(xb, -9, 9)]]); // Nusrat and Rafiq come down the hatch after you and keep your back
    const spots = [[xb - 1.0, trRowZ(TR.ZC[0], 3) - .35], [xb + 1.0, trRowZ(TR.ZC[2], 6) - .35], [xb - 1.0, trRowZ(TR.ZC[0], 7) - .35]]; // on the floor in the legroom of a row, all well away from where you come down (16 m or more)
    const at = pickR(Math.random, spots); MIS.bombAt = V(at[0], 0, at[1]); MIS.defuse = 0; MIS.defused = false;
    misMakeBomb(at[0], at[1]);
    misObj('বোমাটা খুঁজে নিষ্ক্রিয় করুন', 'বিপ বিপ শব্দ শুনে খুঁজুন · কাছে গিয়ে E চেপে ধরে রাখুন · সঙ্গে দুজন সহকর্মী');
    misSay([['কন্ট্রোল রুম', 'বোমাটা এই ট্রেনেরই কোনো বগিতে! শব্দ শুনে খুঁজুন! নুসরাত আর রফিক আপনার পেছন সামলাবে।', 4]]);
  }
}
function misJumpObj() {
  misObj('লাফ দিয়ে পাশের ট্রেনে উঠুন', 'দৌড়ে এসে Space · দুই ট্রেনের ফাঁক প্রায় দুই মিটার');
  MIS.mark = V(TRN.xb, 0, 0);
}
// Baker falls: on the roof he is caught and gives up the bomb; in the coach it is the end of him
function misBossDown(v) {
  v.caught = true; v.alive = false; v.hp = 0; v.flash.visible = false; SFX.thud(v.pos.clone()); startSlowmo();
  const row = document.createElement('div'); row.className = 'me';
  const a = document.createElement('span'); a.className = 'a'; a.textContent = P.name; const w = document.createElement('small'); w.textContent = 'ধরে ফেলেছে';
  const b = document.createElement('span'); b.className = 'r'; b.textContent = v.name; row.append(a, w, b); $('feed').prepend(row); setTimeout(() => row.remove(), 6000);
  MIS.ui.boss.style.display = 'none';
  if (MIS_ST[MIS.i].id === 'baker') {
    for (const f of misFoes()) if (f.alive) { f.caught = true; f.alive = false; f.flash.visible = false; }
    MIS.spawned = MIS.need; MIS.sub = 'caught'; MIS.t = 0;
    showBanner('মটকু বাকের ধরা পড়েছে!', 'কিন্তু খেলা এখনো শেষ হয়নি…', 3);
    misSay([['মটকু বাকের', 'হা হা হা! ধরেছিস? লাভ নেই! বোমার টাইমার চালু করে দিয়েছি!', 3.6], ['মটকু বাকের', 'আড়াই মিনিটে পুরো ট্রেন উড়ে যাবে, সাথে তুইও!', 3.4],
      ['কন্ট্রোল রুম', 'বোমাটা ট্রেনের ভেতরেই কোথাও! মাঝের বগির হ্যাচ দিয়ে নেমে যান, জলদি!', 4]]);
    after(3.6, () => { if (MIS.on && MIS.i === 4) { MIS.timer = true; MIS.bombT = 180; MIS.bombT0 = 180; SFX.beep(1400, 2); } });
  } else {
    showBanner('মটকু বাকের শেষমেশ ধরা পড়েছে!', MIS.defused ? '' : 'এবার বোমাটা!', 2.5);
    if (!MIS.defused) misSay([['কন্ট্রোল রুম', 'সাবাশ! এবার বোমাটা নিষ্ক্রিয় করুন, সময় নেই!', 3]]);
  }
}
function misCheck() {
  if (!MIS.on || MIS.done) return;
  for (const f of misFoes()) if (!f.alive && !f.benched && !f.counted && !f.caught) { f.counted = true; MIS.got++; }
  if (!P.alive && MIS.deadT <= 0) {
    MIS.deadT = MIS.boomed ? 4 : 3.6;
    if (!MIS.boomed) showBanner('আপনি মারা গেছেন', 'এই ধাপের শুরু থেকে আবার', 3.2);
  }
}
function misWin() {
  MIS.done = true; MIS.timer = false; SFX.chord(true); startSlowmo();
  showBanner('মিশন সফল!', 'মটকু বাকের ধরা পড়েছে · দুটো ট্রেনই নিরাপদ', 4);
  misSay([['কন্ট্রোল রুম', 'অসাধারণ কাজ! পরের স্টেশনে পুলিশ অপেক্ষা করছে। মটকু বাকেরের খেলা শেষ!', 4]]);
  after(4.5, () => {
    if (G.mode !== 'play' || !MIS.on) return;
    G.mode = 'over'; document.exitPointerLock?.(); misHide(); $('tut').hidden = true;
    const s = Math.round(G.time - MIS.startT);
    $('endt').textContent = 'মটকু বাকের ধরা পড়েছে! দুটো ট্রেনই এখন নিরাপদ';
    $('endp').textContent = bn(`${levelId === 'bomb' ? 'বোমা' : 'গতি'} · সময় ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · আপনার কিল ${P.kills} · মৃত্যু ${P.deaths}`);
    $('end').hidden = false;
  });
}
// the bomb goes off: the coach is torn open in a fireball and slow motion, and you are thrown back to the bomb's stage
function misBoom() {
  MIS.timer = false; MIS.boomed = true;
  const c = MIS.bombAt ? MIS.bombAt.clone().setY(.6) : V(TRN.xb, .6, 0);
  if (OIL.light) { OIL.light.position.set(c.x, c.y + 1.5, c.z); OIL.lightK = 1; OIL.lightBig = 3; }
  for (let i = 0; i < 90; i++) { _od.set(gauss(), Math.abs(gauss()) * .7 + .1, gauss()).normalize(); spawnFlame(_ob.copy(c).addScaledVector(_od, rand(0, 1.5)), _od.clone().multiplyScalar(rand(4, 14)), rand(1, 1.8), rand(3, 6), rand(.8, 1.6), 1); }
  for (let i = 0; i < 30; i++) spawnDust(_ob.set(c.x + gauss() * 3, c.y + rand(.5, 3), c.z + gauss() * 6), _od.set(gauss() * .4, 1, gauss() * .4), _tc.setRGB(.15, .13, .12), 4);
  for (let i = 0; i < 160; i++) { _od.set(gauss(), Math.abs(gauss()) + .3, gauss()).normalize().multiplyScalar(rand(5, 22)); const s = rand(.06, .3); spawnBit(blastBits, c, _od, s * rand(1, 2.5), s * .15, s * rand(.8, 1.6), Math.random() < .5 ? _tc.setHex(0x8b2a22).multiplyScalar(rand(.3, 1)) : _tc.setRGB(5, 2.2, .6), rand(6, 12), null); }
  const wv = { c: c.clone(), R: 34, big: 3, t: 0, speed: 26, src: ENV_SRC, from: c.clone().setY(1.5), hit: new Set(), rk: 0, dacc: 0, warp: warps.find(w => !w.on) || null, panes: new Set(), cars: new Set() };
  if (wv.warp) { wv.warp.on = true; wv.warp.m.visible = true; wv.warp.m.position.copy(c); wv.warp.m.scale.setScalar(.3); }
  OIL.waves.push(wv); OIL.live = true;
  SFX.blast(c, 2.4);
  if (TRN.live && trBoomStart(c, wv)) { if (MIS.ui) MIS.ui.fade.style.opacity = 0; return; } // the train goes over the bridge, see below
  startBlastSlowmo(c);
  if (MIS.ui) { MIS.ui.fade.style.transition = 'none'; MIS.ui.fade.style.background = '#fff4d8'; MIS.ui.fade.style.opacity = .85; setTimeout(() => { MIS.ui.fade.style.transition = 'opacity 1.4s'; MIS.ui.fade.style.opacity = 0; setTimeout(() => { MIS.ui.fade.style.background = '#000'; MIS.ui.fade.style.transition = 'opacity .45s'; }, 1500); }, 60); }
  if (TRN.bomb) TRN.bomb.visible = false;
  after(.35, () => { if (P.alive) { ENV_SRC.pos.copy(c); damage(P, 999, ENV_SRC, 'body', 'বিস্ফোরণ', 0); } });
  showBanner('ট্রেন উড়ে গেছে!', 'মিশন ব্যর্থ · বোমার ধাপ থেকে আবার', 4.5);
}
/* ---- the bomb goes off on the bridge (Saimon, 2026-12-26): time all but stops while the lens circles the blast, then the train
   breaks apart at its couplings and the back half goes over the side of the bridge into the river, the front keeping to the rails.
   An original bullet-time sequence, done with a simple rigid-body step of our own so it plays the same with or without PhysX. ---- */
const BOOM = { on: false, T: 0, sim: 0, pieces: [], c: V(), END: 8.4 };
function trBoomStart(c, wv) {
  if (!TRN.bGroup || KC.on || G.mode !== 'play') return false;
  const lap = Math.floor(TRN.s / TR_ROUTE_LEN) * TR_ROUTE_LEN; TRN.s = TRN.base = lap + 470; trScroll(0, true); // the line is on the long river bridge
  TRN.vk = .02; // and the country all but stops going by
  const TM = trainMats(), xb = TRN.xb, parts = [];
  const bake = fn => { // B's loco and coaches baked one by one, each about its own centre so it can tumble
    const g = trBake(fn), ctr = new THREE.Box3().setFromObject(g).getCenter(V());
    for (const m of g.children) m.geometry.translate(-ctr.x, -ctr.y, -ctr.z);
    g.position.set(xb + ctr.x, TRN.y0 + ctr.y, ctr.z); level.add(g); return g;
  };
  parts.push(bake(() => trLoco(TM, 0, -TR.END - 1.25, '৬৫৫৮')));
  TR.ZC.forEach((zc, i) => parts.push(bake(() => trCoach(TM, 0, zc, TM.B, { inside: false, glass: -1, panes: null, front: i === 0, rear: i === 2 }))));
  TRN.bGroup.visible = false; if (TRN.beds[2]) TRN.beds[2].visible = true;
  const bz = c.z, split = Math.min(bz - 11, 0); // the bomb's coach and everything behind it go over: never less than the back half
  BOOM.pieces = parts.map(g => ({ g, p: g.position.clone(), v: V(), w: V(), y0: g.position.y, fall: g.position.z > split, t0: Math.abs(g.position.z - bz) / 120,
    on: false, over: false, wet: false, bomb: Math.abs(g.position.z - bz) < TR.L / 2 + .5 }));
  Object.assign(BOOM, { on: true, T: 0, sim: 0 }); BOOM.c.copy(c);
  for (let i = 0; i < 70; i++) { _od.set(gauss(), gauss() * .7, gauss() * 1.4).normalize(); spawnFlame(_ob.copy(c).addScaledVector(_od, rand(0, 2.2)), _od.clone().multiplyScalar(rand(3, 9)), rand(1.2, 2), rand(4, 6.5), rand(1.6, 2.4), 1); } // the fireball, hanging in the air while time stands still
  wv.hit.add(P); // (its wave would throw you too: the stage restarts at the end of this instead)
  for (const b of bots) { if (b.flash) b.flash.visible = false; if (b.alive) b.root.visible = false; } // the people in the coaches go with them, out of sight
  SM.t = 0; KC.on = true; KC.mode = 'boom'; KC.t = 0;
  W.trigger = false; W.zoom = 0; W.ads = false; $('hud').style.opacity = 0; $('kc').hidden = false;
  setKcLabel('ট্রেন উড়ে গেছে!', 'মিশন ব্যর্থ · বোমার ধাপ থেকে আবার');
  renderer.domElement.style.filter = 'contrast(1.12) saturate(.82)';
  return true;
}
const _bmq = new THREE.Quaternion(), _bmv = V(), _bml = V(), _bme = new THREE.Euler();
function boomFrame(dt) {
  const B = BOOM; B.T += dt; __set_mdx(__set_mdy(0));
  const T = B.T, k = T < 2.6 ? .04 : T < 4 ? .04 + (T - 2.6) / 1.4 * .7 : .74, sdt = dt * k; B.sim += sdt; // nearly still, then slow motion
  const WATER = TRN.y0 - 11, EDGE = 17.1;
  for (const q of B.pieces) {
    if (!q.on && B.sim >= q.t0) { // the shock reaches it: the back half is flung off the bridge, the front only jolts
      q.on = true; const d = q.fall ? 1 : .12;
      q.v.set(d * rand(10, 12) * (q.bomb ? 1.15 : 1), (q.bomb ? rand(4, 6) : rand(1, 2.4)) * d, (q.p.z - B.c.z) * (q.bomb ? .22 : .04) * d);
      q.w.set(rand(-.25, .25) * d, rand(-.35, .35) * d, -rand(.5, 1.1) * d);
      if (q.bomb) for (let i = 0; i < 40; i++) { _od.set(gauss(), Math.abs(gauss()) * .6, gauss()).normalize(); spawnFlame(_ob.copy(q.p).addScaledVector(_od, rand(0, 3)), _od.clone().multiplyScalar(rand(2, 7)), rand(1, 1.6), rand(3, 5), rand(1, 1.8), 1); }
    }
    if (!q.on || q.gone) continue;
    q.p.addScaledVector(q.v, sdt);
    if (!q.over && Math.abs(q.p.x) < EDGE) { // on the deck: it slides and tips, and the front settles back on its wheels
      if (q.p.y <= q.y0 && q.v.y <= 0) { q.p.y = q.y0; q.v.y = 0; q.v.x *= Math.pow(q.fall ? .8 : .02, sdt); q.v.z *= Math.pow(.3, sdt); }
      else q.v.y -= 9.8 * sdt;
      if (!q.fall) q.w.multiplyScalar(Math.pow(.01, sdt));
    } else {
      if (!q.over) { // through the side of the bridge: the truss tears, sparks and steel fly
        q.over = true; const at = _bmv.set(Math.sign(q.p.x) * EDGE, TRN.y0 + .5, q.p.z);
        burst(at, 26, 'spark', V(1, .4, 0), 7); for (let i = 0; i < 14; i++) spawnBit(chunks, at, _od.set(rand(2, 8), rand(1, 6), gauss() * 3), rand(.1, .3), rand(.05, .1), rand(.6, 1.6), _tc.setHex(0x4f5a55), 10, null);
        SFX.ping(at); SFX.thump(at, 1);
      }
      q.v.y -= 9.8 * sdt; q.p.z += 6 * sdt; // falling free, and the bridge running on past it
      if (!q.wet && q.p.y < WATER + 1.2) { // into the river
        q.wet = true; const at = _bmv.set(q.p.x, WATER + .3, q.p.z);
        for (let i = 0; i < 26; i++) spawnDust(_bml.set(at.x + gauss() * 3, at.y + rand(0, 2), at.z + gauss() * 9), _od.set(gauss() * .3, 1, gauss() * .3), _tc.setRGB(.86, .9, .92), 3.4);
        for (let i = 0; i < 40; i++) spawnBit(chunks, at, _od.set(gauss() * 4, rand(6, 14), gauss() * 5), rand(.08, .22), rand(.08, .22), rand(.08, .22), _tc.setRGB(.7, .82, .88), 2, null);
        for (const r of [3, 6, 9]) ring(at.clone().setY(WATER + .05), V(0, 1, 0), .5, r, 2.4, .7, 0xe8f2f6);
        SFX.blast(at, .9);
      }
      if (q.wet) { q.v.multiplyScalar(Math.pow(.03, sdt)); q.v.y = -.9; q.w.multiplyScalar(Math.pow(.2, sdt)); if (q.p.y < WATER - 5) { q.gone = true; q.g.visible = false; } }
    }
    _bmq.setFromEuler(_bme.set(q.w.x * sdt, q.w.y * sdt, q.w.z * sdt, 'XYZ')); q.g.quaternion.premultiply(_bmq);
    if (!q.over) { const e = _bme.setFromQuaternion(q.g.quaternion, 'YXZ'); e.z = clamp(e.z, q.fall ? -.4 : -.08, .08); e.x = clamp(e.x, -.12, .12); q.g.quaternion.setFromEuler(e); }
    q.g.position.copy(q.p);
    if (q.bomb && !q.wet && Math.random() < .7) spawnFlame(_ob.copy(q.p).add(_od.set(gauss() * 1.2, rand(-.5, 1.5), gauss() * 8)), _od.set(gauss(), rand(.5, 2), gauss()), rand(.5, .9), rand(2, 3.5), rand(.8, 1.5), 1);
  }
  for (const m of parts) if (m.visible) { m.life -= sdt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * sdt; m.position.addScaledVector(m.vel, sdt); m.scale.setScalar(m.s * (m.life / m.max)); }
  // the lens: round the blast on the open side while time stands still, then up and out over the river to watch the train go down
  const c = B.c, o = sstep(T, 0, 2.6), wide = sstep(T, 2.3, 4.4), a = -1.2 + 2.4 * o, r = 11 + 3 * o;
  _bmv.set(c.x + Math.cos(a) * r, c.y + 1.6 + 2.6 * o, c.z + Math.sin(a) * r).lerp(_bml.set(50, TRN.y0 + 7, c.z + 30 + 6 * B.sim), wide);
  camera.position.copy(_bmv);
  camera.lookAt(_bml.set(c.x, c.y + .8, c.z).lerp(_bmv.set(20, TRN.y0 - 5, c.z + 8 + 6 * B.sim), wide));
  camera.fov = 52 + 6 * wide; camera.updateProjectionMatrix();
  updateBullets(sdt); updatePhysics(sdt);
  if (T > B.END) { // the stage again, as after any death
    B.on = false; endKillCam(); P.deaths++;
    showBanner('ট্রেন উড়ে গেছে!', 'মিশন ব্যর্থ · বোমার ধাপ থেকে আবার', 3);
    misFadeTo(() => misEnter(MIS.i, true));
  }
}
// the bomb: a case of dynamite under a bench, a clock counting down and a red light blinking
function misMakeBomb(x, z) {
  const TM = trainMats(), g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(Mesh(boxGeo(.46, .2, .32), TM.case, 0, .1, 0));
  for (let i = 0; i < 6; i++) { const m = Mesh(new THREE.CylinderGeometry(.035, .035, .3, 10), TM.dyn, -.16 + i * .064, .25, 0, Math.PI / 2, 0, 0); g.add(m); }
  for (const tz of [-.09, .09]) g.add(Mesh(boxGeo(.42, .09, .025), TM.tape, 0, .25, tz));
  for (let i = 0; i < 4; i++) g.add(Mesh(new THREE.CylinderGeometry(.006, .006, .3, 5), TM.wire[i], -.1 + i * .06, .33, 0, 0, 0, Math.PI / 2 * .6));
  const t = ctex(128, 64, () => { }); const scr = new THREE.MeshBasicMaterial({ map: t });
  const face = Mesh(new THREE.PlaneGeometry(.2, .1), scr, 0, .32, 0, -Math.PI / 2 + .5, 0, 0); g.add(face);
  const led = Mesh(new THREE.SphereGeometry(.02, 8, 6), TM.led, .16, .33, .08); g.add(led);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.rotation.y = x < TRN.xb ? Math.PI / 2 : -Math.PI / 2;
  level.add(g); TRN.bomb = g; g.userData = { tex: t, led, shown: -1 };
  misBombFace();
}
function misBombFace() {
  const g = TRN.bomb; if (!g) return;
  const s = Math.max(0, Math.ceil(MIS.bombT)); if (s === g.userData.shown && !MIS.defused) return; g.userData.shown = s;
  const c = g.userData.tex.image, x = c.getContext('2d');
  x.fillStyle = '#070807'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = MIS.defused ? '#58e070' : '#ff3326'; x.font = '700 40px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(MIS.defused ? '--:--' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 64, 34);
  g.userData.tex.needsUpdate = true;
}
function misFadeTo(fn) {
  if (MIS.busy) return; MIS.busy = true;
  MIS.ui.fade.style.opacity = 1;
  setTimeout(() => { if (MIS.on) fn(); MIS.busy = false; MIS.ui.fade.style.opacity = 0; }, 480);
}
const misNear = (x, z, r) => P.alive && Math.hypot(P.pos.x - x, P.pos.z - z) < r;
// when a bullet cam may roll: only on the train, at most once every 14 to 24 s, about 1 in 20 of your shots (1 in 13 when the
// enemy you fire at is shooting at you) and 1 in 30 of the shots fired at you once that wait is over, now and then a team-mate's;
// never while you hold E on the bomb, die, change stage or the trains close in.
// Most of them are duels, as in Bandidas: you and the enemy you are trading shots with fire, the world all but stops and both rounds
// fly at each other while the camera swings from behind you round to behind him. The rest follow one shot from another angle.
const FC = { next: 0 };
// the enemy a shot of yours went at: the one it hit, else the one nearest its line
function fcFoeOnLine(a, b) {
  const d = V().subVectors(b, a), L = d.length(); if (L < 1e-3) return null; d.divideScalar(L);
  let best = null, bd = 1.4; const c = V();
  for (const o of bots) {
    if (!o.alive || o.benched || o.team !== 1) continue;
    c.set(o.pos.x, (o.pos.y || 0) + 1.2, o.pos.z).sub(a); const t = clamp(c.dot(d), 0, L + 6), dist = c.addScaledVector(d, -t).length();
    if (dist < bd) { bd = dist; best = o; }
  }
  return best;
}
// his answering round when he had not just fired: it cracks past your head, close enough to feel, and strikes behind you
function fcFoeShot(foe, pa, pb) {
  if (!foe.gun) return null;
  const hp = P.head(), tries = [foe.gun.muzzle.getWorldPosition(V()), foe.head(), foe.chest()];
  if (pa && pb && pb.distanceTo(V(foe.pos.x, pb.y, foe.pos.z)) < 1.2) tries.push(pb.clone().lerp(pa, .3 / Math.max(.3, pa.distanceTo(pb)))); // where your round found him: that line is open
  const ea = tries.find(t => los(t, hp)); if (!ea) return null;
  const d = V().subVectors(hp, ea).normalize(), off = V().crossVectors(d, _up).normalize().multiplyScalar(rand(.22, .38) * (Math.random() < .5 ? -1 : 1));
  off.y += rand(-.04, .14); if (!los(ea, V().copy(hp).add(off))) off.multiplyScalar(.5);
  d.copy(hp).add(off).sub(ea).normalize();
  const h = rayWorld(ea, d, 70);
  return { ea, eb: h ? h.p.clone() : ea.clone().addScaledVector(d, 70), eActor: null, synth: true, synthHit: h };
}
function misFlightRoll(src, a, b, target) {
  if (!MIS.on || KC.on || MIS.done || MIS.deadT > 0 || MIS.busy || G.time < FC.next || TRN.slide || !P.alive) return;
  if (MIS.ui && MIS.ui.prog.style.display === 'block') return;
  if (MIS.i === 5 && MIS.bombAt && !MIS.defused && misNear(MIS.bombAt.x, MIS.bombAt.z, 3)) return; // not while you are at the bomb
  if (a.distanceTo(b) < 6) return;
  let duel = null;
  if (src.isPlayer) {
    const foe = target && target.team === 1 && !target.isCiv ? target : fcFoeOnLine(a, b);
    // (a foe your round has just dropped still counts: he fired back as he fell)
    const facing = !!(foe && (foe.alive || foe === target) && !foe.caught && foe.pos.distanceTo(P.pos) < (foe.target === P ? 50 : 35));
    if (Math.random() > (facing ? .09 : .05)) return;
    if (facing && Math.random() < .85) {
      const r = foe.shotRec;
      const e = r && G.time - r.t < 1 && r.target === P ? { ea: r.mz.clone(), eb: r.end.clone(), eActor: r.actor, synth: false } : fcFoeShot(foe, a, b);
      if (e) duel = Object.assign({ foe, pa: a.clone(), pb: b.clone(), pActor: target || null }, e);
    }
  } else if (src.team === 1) {
    if (!(src.target === P || target === P) || a.distanceTo(camera.position) > 45 || Math.random() > .033) return;
    const r = P.shotRec;
    if (r && G.time - r.t < 1 && (r.actor === src || fcFoeOnLine(r.mz, r.end) === src) && Math.random() < .85)
      duel = { foe: src, pa: r.mz.clone(), pb: r.end.clone(), pActor: r.actor, ea: a.clone(), eb: b.clone(), eActor: target || null, synth: false };
  } else { // a team-mate firing at an enemy
    if (!src.target || src.target === P || a.distanceTo(camera.position) > 40 || Math.random() > .012) return;
  }
  FC.next = G.time + rand(14, 24);
  startFlightCam(src, a, b, target, duel);
}
function misHint(t) { if (MIS.hintT <= 0) { toast(t, 1300); MIS.hintT = 1.1; } }
function misTick(dt) {
  if (!MIS.on || G.mode !== 'play') return;
  const u = MIS.ui; MIS.t += dt; MIS.hintT -= dt;
  // the radio and the people talking, one line at a time
  if (MIS.lineT > 0) { MIS.lineT -= dt; if (MIS.lineT <= 0) u.sub.style.opacity = 0; }
  else if (MIS.lines.length) { const [w, s, d] = MIS.lines.shift(); u.who.textContent = w; u.say.textContent = s; u.sub.style.opacity = 1; MIS.lineT = d; SFX.beep(w === 'কন্ট্রোল রুম' || w.startsWith('চালক') ? 1180 : 520, 1); }
  // the beam over what you have to reach, and the bomb's clock
  u.beam.visible = !!MIS.mark && !MIS.done;
  if (MIS.mark) { u.beam.position.set(MIS.mark.x, MIS.mark.y, MIS.mark.z); u.beam.children[0].material.opacity = .22 + .14 * Math.sin(G.time * 5); }
  if (MIS.done) return;
  if (MIS.deadT > 0) { MIS.deadT -= dt; if (MIS.deadT <= 0) misFadeTo(() => misEnter(MIS.i, true)); return; }
  if (MIS.timer && !MIS.defused) {
    MIS.bombT -= dt;
    if (TRN.bomb) {
      misBombFace();
      MIS.beepT -= dt; const per = clamp(MIS.bombT / 70, .16, 1.1);
      TRN.bomb.userData.led.material.emissiveIntensity = (G.time % per) < per * .4 ? 3 : .2;
      if (MIS.beepT <= 0) { MIS.beepT = per; if (ac) { const p = TRN.bomb.position.clone().setY(.4); tone(bus(p), ac.currentTime, .07, 'square', 2300, 2300, .22); } }
    }
    if (MIS.bombT <= 0) { MIS.bombT = 0; misBoom(); return; }
  }
  const st = MIS_ST[MIS.i].id;
  if (st === 'carriage') {
    if (MIS.sub === 'go' && MIS.got >= MIS.need) {
      MIS.sub = 'reveal'; MIS.t = 0;
      misObj('অপেক্ষা করুন', 'ওয়্যারলেসে খবর আসছে…');
      misSay([['সন্ত্রাসী', 'হা হা… বোকা পুলিশ! বস তো এই ট্রেনে নেই!', 3.2], ['কন্ট্রোল রুম', 'খবর এসেছে, দুটো ট্রেনই হাইজ্যাক! মটকু বাকের পাশের লাইনের মহানগর গোধূলিতে!', 4.6], ['কন্ট্রোল রুম', 'ওই ট্রেনটা পেছন থেকে ধেয়ে আসছে। জানালার কাছে সাবধান!', 3.5]]);
    }
    if (MIS.sub === 'reveal' && MIS.t > 7.5 && !TRN.bArrive && !TRN.bHere) {
      MIS.sub = 'arrive'; TRN.bArrive = { t: 0, dur: 8, z0: 190 }; TRN.bGroup.visible = true; TRN.bGroup.position.z = 190; trHorn(V(TRN.xb, 2, 60), 1.3);
      misObj('পাশের ট্রেন আসছে', 'জানালার পাশে অবস্থান নিন');
    }
    if (MIS.sub === 'arrive' && TRN.bHere) misEnter(1, false);
  } else if (st === 'cross') {
    misWaveTick(dt);
    if (MIS.sub === 'go' && MIS.got >= MIS.need) {
      MIS.sub = 'ladder'; MIS.mark = V(TRN.xa - 1.1, 0, 13.8);
      misObj('মই বেয়ে ছাদে উঠুন', 'তৃতীয় বগির সামনের দিকে মই · কাছে গিয়ে E চাপুন');
      misSay([['কন্ট্রোল রুম', 'দারুণ! এবার ছাদে উঠুন, ওপর দিয়ে মটকু বাকেরের ট্রেনের দিকে এগোন!', 4]]);
    }
    if (MIS.sub === 'ladder' && misNear(TRN.xa - 1.1, 13.8, 1.5)) { misHint('E চাপুন: মই বেয়ে ছাদে উঠুন'); if (keys.KeyE) misFadeTo(() => misEnter(2, true)); }
  } else if (st === 'roofA') {
    misWaveTick(dt);
    if (MIS.got >= MIS.need) misEnter(3, false);
  } else if (st === 'jump') {
    if (MIS.sub === 'slide' && !TRN.slide && TRN.xb <= .501) { MIS.sub = 'jump'; misJumpObj(); }
    if (MIS.mark) MIS.mark.z = clamp(P.pos.z, -30, 30);
    if (MIS.sub === 'jump' && P.alive && P.onGround && P.pos.y > -.1 && trDeck(TRN.xb, P.pos.x, P.pos.z)) { MIS.mark = null; showBanner('সাবাশ!', 'এবার মটকু বাকের', 2); misEnter(4, false); }
  } else if (st === 'baker') {
    if (MIS.sub === 'go') {
      misWaveTick(dt);
      u.boss.style.display = BAKER.alive ? 'block' : 'none'; u.bossFill.style.width = clamp(BAKER.hp / MIS.boss.hp0 * 100, 0, 100) + '%';
      MIS.tauntT -= dt; if (MIS.tauntT <= 0 && BAKER.alive) { MIS.tauntT = rand(9, 14); misSay([['মটকু বাকের', pickR(Math.random, MIS_TAUNT), 3]]); }
    }
    if (MIS.sub === 'caught' && MIS.timer) { MIS.sub = 'hatch'; MIS.mark = V(TRN.xb + .93, 0, -1.2); misObj('হ্যাচ দিয়ে ট্রেনের ভেতরে নামুন', 'মাঝের বগির ছাদের হ্যাচ · কাছে গিয়ে E চাপুন'); }
    if (MIS.sub === 'hatch' && misNear(TRN.xb + .93, -1.2, 1.4)) { misHint('E চাপুন: হ্যাচ দিয়ে নিচে নামুন'); if (keys.KeyE) misFadeTo(() => misEnter(5, true)); }
  } else if (st === 'bomb') {
    misWaveTick(dt);
    const b = MIS.bombAt, d = Math.hypot(P.pos.x - b.x, P.pos.z - b.z);
    if (!MIS.ambush && (d < 9 || MIS.t > 26 || MIS.bombT < 70)) {
      MIS.ambush = true;
      // they all come from in front of you, never from behind, and keep to that end of the train; if the coach ends right in front
      // of you, they come from the bomb's side instead
      const xb = TRN.xb, tb = b.z - P.pos.z; let sg = -Math.cos(P.yaw) >= 0 ? 1 : -1; // the way you face
      if ((sg > 0 ? 33 - P.pos.z : P.pos.z + 33) < 10) sg = Math.abs(tb) > 2 ? Math.sign(tb) : -sg;
      const zAt = k => clamp(P.pos.z + sg * k, -33, 33), ahead = misZone(xb, Math.min(zAt(7), zAt(40)), Math.max(zAt(7), zAt(40)));
      misSpawn(BAKER, xb, zAt(26), ahead, 'lmg'); BAKER.hp = 300; BAKER.armor = 80; BAKER.errK = 2.8; BAKER.dmgK = .4; MIS.boss = { hp0: 300 };
      misWave(3, 3, [[xb, zAt(13), ahead], [xb, zAt(17), ahead], [xb, zAt(21), ahead]], []); // three men with him, all at once
      for (const f of misFoes()) if (f.alive) { f.errK = 1.6; f.dmgK = .8; } // and they shoot wider than the gang upstairs did
      MIS.front = sg;
      misSay([['মটকু বাকের', 'হাতকড়া খুলে ফেলেছি! বোমার কাছে কাউকে যেতে দেব না!', 3.4], ['নুসরাত', 'ওরা সামনের দিক থেকে আসছে! পেছনটা আমরা দেখছি।', 3]]);
    }
    if (MIS.ambush) { u.boss.style.display = BAKER.alive ? 'block' : 'none'; u.bossFill.style.width = clamp(BAKER.hp / MIS.boss.hp0 * 100, 0, 100) + '%'; }
    MIS.mark = d < 11 && !MIS.defused ? V(b.x, 0, b.z) : null;
    const hold = !MIS.defused && misNear(b.x, b.z, 1.7) && keys.KeyE;
    if (!MIS.defused && misNear(b.x, b.z, 1.7)) { u.prog.style.display = 'block'; if (!hold) misHint('E চেপে ধরে রাখুন: বোমা নিষ্ক্রিয় করুন'); }
    else u.prog.style.display = 'none';
    if (hold) { MIS.defuse = Math.min(1, MIS.defuse + dt / 5); if (Math.random() < dt * 6) SFX.click(); }
    u.progFill.style.width = (MIS.defuse * 100) + '%';
    if (!MIS.defused && MIS.defuse >= 1) {
      MIS.defused = true; MIS.timer = false; u.prog.style.display = 'none'; misBombFace(); SFX.chord(true); if (TRN.bomb) TRN.bomb.userData.led.material.emissiveIntensity = 0;
      showBanner('বোমা নিষ্ক্রিয়!', BAKER.alive || !BAKER.caught ? 'এবার মটকু বাকের!' : '', 2.4);
      if (BAKER.alive) misSay([['কন্ট্রোল রুম', 'বোমা নিষ্ক্রিয়! এবার মটকু বাকেরকে ধরুন!', 3]]);
    }
    if (MIS.defused && MIS.ambush && BAKER.caught) misWin();
  }
}
// the mission's numbers in the top bar: kills against what is left, and the bomb's clock when it is ticking
function misHud() {
  const bossUp = MIS.on && MIS.ui && MIS.ui.boss.style.display === 'block';
  $('tut').style.top = bossUp ? '112px' : ''; // Baker's health bar sits at the top; the objective panel moves down below it
  if (!MIS.on) return;
  $('sw').textContent = bn(MIS.got); $('sr').textContent = bn(Math.max(0, MIS.need - MIS.got));
  if (MIS.timer && !MIS.defused) { const s = Math.max(0, Math.ceil(MIS.bombT)); $('clock').textContent = bn(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); $('clock').style.color = s < 30 ? '#ff5a4a' : '#ffb36a'; }
  else { $('clock').textContent = `${bn(MIS.i + 1)}/${bn(MIS_ST.length)}`; $('clock').style.color = ''; }
}

export { BOOM, boomFrame, FC, fcFoeShot, MIS, misBossDown, misEnter, misFlightRoll, misHide, misHud, misUI, TRAIN_ID };
