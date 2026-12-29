import '../hud/hud.js'; // keeps the original order: the part before this one runs first
import { $, LEVEL_EN, MENU_EN, OPT, enNum, numL, tr } from '../core/util.js';
import { renderer } from '../core/renderer.js';
import { levelId } from '../levels/builder.js';
import { TRN } from '../levels/train/coach.js';
import { trStopSound } from '../levels/train/scenery.js';
import { MIS, misHide } from '../levels/train/mission.js';
import { HOS, hosDive } from '../levels/hostage/kit.js';
import { LEVELS, buildLevel } from '../levels/index.js';
import { ac, initAudio, master } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { PRIMARIES, SECONDARIES, WEAPONS } from '../weapons/models.js';
import { later, spinAudio } from '../weapons/shells.js';
import { KC, endKillCam } from '../cams/bulletCam.js';
import { G, P, W, __set_diff, __set_sens, curId, diff, save, sens, toast, toggleOptic } from './state.js';
import { TUT } from './tutorial.js';
import { TP, __set_TP } from '../actors/playerBody.js';
import { __set_mdx, __set_mdy, __set_runOn, __set_specI, closeBuy, equip, keys, mdx, mdy, openBuy, playerShoot, runOn, specI, startReload, switchTo } from './player.js';
import { setupRound, showBanner, startMatch } from './rounds.js';
import { BUYKEYS } from '../hud/hud.js';
import { SM } from './slowmo.js';

/* ---------------- input ---------------- */
const cv = renderer.domElement;
// Pointer lock: capture the mouse for aiming. A refusal (for example the browser's short wait after Esc)
// keeps the game paused with a message; after repeated refusals it falls back to uncaptured mouse look.
let locked = false, viaPromise = false, lockFails = 0, fallback = !('requestPointerLock' in Element.prototype), lockBusy = false;
function lockRefused() {
  lockBusy = false; lockFails++;
  if (G.mode !== 'play') return;
  if (lockFails >= 3) { fallback = true; G.paused = false; $('pause').hidden = true; cv.style.cursor = 'crosshair'; showBanner('মাউস আটকানো যাচ্ছে না', 'এর বদলে দেখা যায় এমন কার্সর দিয়ে নিশানা হবে। পুরোপুরি মাউস আটকাতে পেজটি আলাদা ট্যাবে খুলুন।', 4); return; }
  G.paused = true; $('pause').hidden = false;
  $('lockmsg').hidden = false;
  $('lockmsg').textContent = tr('ব্রাউজার মাউস আটকাতে দেয়নি। Esc চাপার পর ব্রাউজার প্রায় এক সেকেন্ড অপেক্ষা করে: আবার ক্লিক করুন।', 'The browser would not lock the mouse. After Esc it waits about a second: click again.');
}
// Ctrl+W closes a tab before the page hears it. Only a page in fullscreen that holds the keyboard (Keyboard Lock,
// Chrome and Edge) gets those keys, so play goes fullscreen when the setting is on. Elsewhere a leave-page prompt is the fallback.
function goFull() {
  if (!OPT.full) return;
  const kb = () => { try { const p = navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(); if (p && p.catch) p.catch(() => { }); } catch { } };
  if (document.fullscreenElement) { kb(); return; }
  try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(kb, () => { }); } catch { }
}
addEventListener('beforeunload', e => { if (G.mode === 'play' && !leaving) { e.preventDefault(); e.returnValue = ''; } });
let leaving = false;
async function lock() {
  goFull();
  if (fallback) { G.paused = false; $('pause').hidden = true; return; }
  if (locked || lockBusy) return;
  lockBusy = true;
  try {
    let p;
    try { p = cv.requestPointerLock({ unadjustedMovement: true }); } catch { p = cv.requestPointerLock(); }
    viaPromise = !!(p && p.then);
    if (p && p.then) await p.catch(err => { if (err && err.name === 'NotSupportedError') return cv.requestPointerLock(); throw err; });
  } catch { lockRefused(); }
  lockBusy = false;
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === cv;
  if (locked) {
    lockFails = 0; lockBusy = false; G.paused = false; $('pause').hidden = true; $('lockmsg').hidden = true; cv.style.cursor = '';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // a focused menu button would take Space
    toast('মাউস আটকানো হয়েছে · Esc চাপলে ছেড়ে দেবে', 2500);
  } else if (G.mode === 'play' && !fallback && !G.buying) { G.paused = true; $('pause').hidden = false; keys.Tab = false; W.trigger = false; W.ads = false; }
});
document.addEventListener('pointerlockerror', () => { if (!viaPromise) lockRefused(); });
addEventListener('mousemove', e => {
  if (G.mode !== 'play' || G.paused || G.buying) return;
  if (!locked && !fallback) return;
  __set_mdx(mdx + (e.movementX || 0)); __set_mdy(mdy + (e.movementY || 0));
});
cv.addEventListener('mousedown', e => {
  if (G.mode !== 'play' || G.buying) return;
  if (!locked && !fallback) { lock(); return; }
  if (!P.alive) { if (e.button === 0) (__set_specI(specI + 1) - 1); return; }
  const w = WEAPONS[curId()];
  if (e.button === 0) { W.trigger = true; W.fired = false; }
  if (e.button === 2) {
    if (w.melee) { if (G.phase !== 'freeze') playerShoot(true); }
    else if (w.scope) { if (W.reloadT <= 0 && W.cycleT <= 0 && W.drawT <= 0) { W.zoom = (W.zoom + 1) % (w.scope.length + 1); W.rezoom = 0; SFX.zoom(); } }
    else W.ads = W.reloadT <= 0;
  }
});
addEventListener('mouseup', e => { if (e.button === 0) W.trigger = false; if (e.button === 2) W.ads = false; });
addEventListener('wheel', e => {
  if (G.mode !== 'play' || G.paused || G.buying || !P.alive) return;
  const order = ['primary', 'secondary', 'melee'], i = order.indexOf(W.slot);
  switchTo(order[(i + (e.deltaY > 0 ? 1 : 2)) % 3]);
}, { passive: true });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (G.mode !== 'play') return;
  if (G.buying) {
    const n = BUYKEYS.indexOf(e.code) + 1;
    if (n >= 1 && n <= PRIMARIES.length + SECONDARIES.length) { equip([...PRIMARIES, ...SECONDARIES][n - 1]); closeBuy(true); }
    else if (e.code === 'KeyB' || e.code === 'Escape') closeBuy(true);
    return;
  }
  if (['Tab', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'ControlRight'].includes(e.code)) e.preventDefault();
  if ((e.ctrlKey || e.metaKey) && !G.paused) e.preventDefault(); // Ctrl+D, Ctrl+S, Ctrl+A... (Ctrl+W only gives way in fullscreen, see goFull)
  if (e.code === 'Escape' && locked && document.fullscreenElement) { document.exitPointerLock(); return; } // with the keyboard held, Esc reaches the page: pause
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { __set_runOn(!runOn); toast(runOn ? 'দৌড় · Shift চাপলে হাঁটা' : 'হাঁটা, পায়ের শব্দ নেই · Shift চাপলে দৌড়', 1600); }
  if (e.code === 'KeyR') { startReload(); TUT.f.reload = true; }
  if (e.code === 'Digit1') switchTo('primary');
  if (e.code === 'Digit2') switchTo('secondary');
  if (e.code === 'Digit3') switchTo('melee');
  if (e.code === 'KeyQ') { const id = curId(); if (WEAPONS[id].optic) toggleOptic(id); else switchTo(W.last); }
  if (e.code === 'KeyB') openBuy();
  if (e.code === 'KeyF' && LEVELS[levelId] && LEVELS[levelId].hostage) hosDive(); // the John Woo dive (hostage maps)
  if (e.code === 'KeyV') { __set_TP(!TP); if (TP) TUT.f.tp1 = true; else if (TUT.f.tp1) TUT.f.tp2 = true; toast(TP ? 'তৃতীয় ব্যক্তির দৃশ্য · V চাপলে ফিরে যাবেন' : 'প্রথম ব্যক্তির দৃশ্য'); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; W.trigger = false; });

$('resume').onclick = e => { e.stopPropagation(); lock(); };
$('pause').onclick = e => { if (e.target === $('pause')) lock(); };
// back to the main menu from the pause or end screen: the round stops, the mouse and fullscreen are let go, and the map is
// built fresh behind the menu, as when the page first opens
function goMenu() {
  if (KC.on) endKillCam();
  G.mode = 'menu'; G.paused = false; G.buying = false; // set first, so letting go of the mouse below doesn't pause
  for (const id of ['pause', 'end', 'buy', 'hud', 'tut', 'board', 'scopeov', 'lockmsg', 'spec']) { const el = $(id); if (el) el.hidden = true; }
  $('hud').style.opacity = '';
  misHide(); MIS.lines.length = 0; HOS.lines.length = 0;
  TUT.on = false; MIS.on = false; HOS.on = false; TRN.live = false;
  if (HOS.prevSec) { W.secondary = HOS.prevSec; HOS.prevSec = null; }
  later.length = 0; SM.t = 0; SM.f = ''; renderer.domElement.style.filter = '';
  for (const k in keys) keys[k] = false; W.trigger = false; W.ads = false; W.zoom = 0; __set_mdx(__set_mdy(0));
  spinAudio(0); trStopSound();
  document.exitPointerLock?.();
  try { navigator.keyboard?.unlock?.(); } catch { }
  if (document.fullscreenElement) { try { const q = document.exitFullscreen(); if (q && q.catch) q.catch(() => { }); } catch { } }
  buildLevel(levelId); setupRound(); G.phase = 'freeze'; G.phaseT = 999;
  mapUI(); $('menu').hidden = false;
}
for (const b of document.querySelectorAll('.tomenu')) b.onclick = e => { e.stopPropagation(); goMenu(); };
$('again').onclick = () => { $('end').hidden = true; closeBuy(false); G.mode = 'play'; G.paused = false; startMatch(); lock(); };
$('diff').onclick = e => { const d = e.target.dataset.d; if (!d) return; __set_diff(d); for (const b of $('diff').children) b.setAttribute('aria-pressed', b.dataset.d === d); save(); };
for (const b of $('diff').children) b.setAttribute('aria-pressed', b.dataset.d === diff);
const LEVEL_ORDER = [['tutorial', ''], ['yard', '১'], ['slum', '২'], ['street', '৩'], ['dhawa', '৪'], ['station', '৫'], ['roof', '৬'], ['depot', '৭'], ['train', '৮'], ['bomb', '৯'], ['gulshan', '১০'], ['shahbag', '১১'], ['church', '১২'], ['mosque', '১৩'], ['pagoda', '১৪'], ['dhakeshwari', '১৫']];
function mapUI() {
  for (const id of ['map', 'map2']) $(id).innerHTML = LEVEL_ORDER.map(([k, n]) => `<button data-m="${k}" aria-pressed="${k === levelId}">${n ? (OPT.lang === 'en' ? enNum(n) : n) + '. ' : ''}${OPT.lang === 'en' && LEVEL_EN[k] ? LEVEL_EN[k] : k === 'dhawa' ? 'বস লড়াই: ধাওয়া' : LEVELS[k].name}</button>`).join('');
}
// Dhawa is a driving chase with its own engine, so it lives on its own page next to this one
for (const id of ['map', 'map2']) $(id).onclick = e => { const m = e.target.dataset.m; if (m === 'dhawa') { leaving = true; location.href = 'dhawa/index.html'; return; } if (!m || m === levelId) return; buildLevel(m); mapUI(); save(); };
mapUI();

$('sens').value = sens; $('sensv').textContent = numL(sens.toFixed(2));
function optUI() {
  for (const el of document.querySelectorAll('.vol')) { el.value = OPT.vol; el.nextElementSibling.textContent = numL(Math.round(OPT.vol * 100)) + '%'; }
  for (const g of document.querySelectorAll('.fxseg')) for (const b of g.children) b.setAttribute('aria-pressed', (b.dataset.f === '1') === OPT.fx);
  for (const g of document.querySelectorAll('.fullseg')) for (const b of g.children) b.setAttribute('aria-pressed', (b.dataset.f === '1') === OPT.full);
  for (const g of document.querySelectorAll('.modeseg')) for (const b of g.children) b.setAttribute('aria-pressed', (b.dataset.x === '1') === OPT.explore);
}
function setVol(v) { OPT.vol = v; if (ac && master) master.gain.setTargetAtTime(.75 * v, ac.currentTime, .03); optUI(); save(); }
for (const el of document.querySelectorAll('.vol')) el.oninput = e => setVol(+e.target.value);
for (const g of document.querySelectorAll('.fxseg')) g.onclick = e => { e.stopPropagation(); const f = e.target.dataset.f; if (!f) return; OPT.fx = f === '1'; optUI(); save(); };
for (const g of document.querySelectorAll('.fullseg')) g.onclick = e => { const f = e.target.dataset.f; if (!f) return; OPT.full = f === '1'; optUI(); save(); };
for (const g of document.querySelectorAll('.modeseg')) g.onclick = e => { const x = e.target.dataset.x; if (!x) return; OPT.explore = x === '1'; optUI(); save(); }; // fight, or explore with no enemies
for (const g of document.querySelectorAll('.langseg')) g.onclick = e => { const l = e.target.dataset.l; if (!l) return; OPT.lang = l; langUI(); save(); };
// the menus in Bangla or English: every element marked data-en keeps its Bangla and swaps in the English; the intro and the key list come from MENU_EN
function langUI() {
  const en = OPT.lang === 'en'; document.documentElement.lang = en ? 'en' : 'bn';
  for (const el of document.querySelectorAll('[data-en]')) { if (el.dataset.bn == null) el.dataset.bn = el.innerHTML; el.innerHTML = en ? el.dataset.en : el.dataset.bn; }
  for (const [id, k] of [['intro', 'intro'], ['keys', 'keys']]) { const el = $(id); if (!el) continue; if (el.dataset.bn == null) el.dataset.bn = el.innerHTML; el.innerHTML = en ? MENU_EN[k] : el.dataset.bn; }
  for (const g of document.querySelectorAll('.langseg')) for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.l === OPT.lang);
  if (!$('go').disabled) $('go').textContent = tr('লড়াইয়ে নামুন', 'Fight');
  if ($('sensv')) $('sensv').textContent = numL(sens.toFixed(2)); optUI();
  mapUI();
}
langUI(); // a saved choice shows from the first frame
for (const el of document.querySelectorAll('.opts')) el.onclick = e => e.stopPropagation(); // the pause screen resumes on a click outside its box
optUI();
$('sens').oninput = e => { __set_sens(+e.target.value); $('sensv').textContent = numL(sens.toFixed(2)); save(); };
$('go').disabled = false; langUI();
$('go').onclick = () => {
  initAudio(); $('menu').hidden = true; $('hud').hidden = false; G.mode = 'play'; G.paused = false; startMatch(); lock();
};

export { lock, mapUI };
