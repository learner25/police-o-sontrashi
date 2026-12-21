import './state.js'; // keeps the original order: the part before this one runs first
import { $, bn } from '../core/util.js';
import { buildLevel } from '../levels/index.js';
import { SFX } from '../levels/street/metro.js';
import { WEAPONS } from '../weapons/models.js';
import { after } from '../weapons/shells.js';
import { G, P, W, bots, curId, save } from './state.js';
import { showBanner } from './rounds.js';
import { mapUI } from './input.js';

/* ---------------- tutorial: one step at a time, each ticks off when the player has done it ---------------- */
var TUT = { on: false, i: 0, f: {}, done: false, okT: 0, start: null };
const TUT_STEPS = [
  ['চলাফেরা', 'W A S D চেপে একটু হেঁটে দেখুন। Shift চাপলে দৌড়, আবার চাপলে হাঁটা। মাউস নাড়িয়ে চারদিকে তাকান।', () => TUT.start && P.pos.distanceTo(TUT.start) > 3],
  ['লাফ আর বসা', 'Space চেপে লাফ দিন, তারপর Ctrl বা C চেপে বসুন।', () => TUT.f.jump && TUT.f.crouch],
  ['গুলি', 'সামনের নিশানাগুলোর যেকোনো একটিতে বাঁ ক্লিকে গুলি করুন।', () => TUT.f.hit],
  ['কাছ থেকে নিশানা', 'ডান ক্লিক চেপে ধরুন: অস্ত্রের সাইট দিয়ে নিশানা করা যায়।', () => TUT.f.ads],
  ['হেডশট', 'একটি নিশানার মাথায় গুলি করে ফেলে দিন। বুলেট-ক্যাম চলবে।', () => TUT.f.hs],
  ['রিলোড', 'R চেপে রিলোড করুন।', () => TUT.f.reload],
  ['স্কোপ', 'Q চেপে কারবাইনে স্কোপ লাগান, তারপর ডান ক্লিকে জুম করুন।', () => TUT.f.zoom],
  ['প্রজাপতি ছুরি', '3 চেপে ছুরি হাতে নিন, ডান ক্লিকে ছুড়ে মারুন। ছুরি-ক্যাম চলবে।', () => TUT.f.knife],
  ['তৃতীয় ব্যক্তির দৃশ্য', 'V চেপে নিজেকে বাইরে থেকে দেখুন, আবার V চেপে ফিরে আসুন।', () => TUT.f.tp2],
  ['অস্ত্র বাছাই', 'B চেপে অস্ত্র বাছাই মেনু খুলুন আর একটি অস্ত্র নিন।', () => TUT.f.buy],
  ['গাড়ি আর কাচ', 'ডান দিকের গাড়িতে গুলি করুন: গাড়ি দুলবে, কাচ ভাঙবে, বেশি গুলিতে গাড়ি ভেঙে পড়বে।', () => TUT.f.car],
  ['শেষ পরীক্ষা', 'চারটি নিশানাই ফেলে দিন। ফেলে দেওয়া নিশানা চার সেকেন্ড পরে আবার দাঁড়ায়।', () => bots.every(b => b.benched || !b.dummy || !b.alive)],
];
function tutStep(dt) {
  if (!TUT.on || TUT.done || G.mode !== 'play') return;
  if (!P.onGround) TUT.f.jump = true; if (P.crouch > .6) TUT.f.crouch = true;
  if (W.ads && !WEAPONS[curId()].melee) TUT.f.ads = true; if (W.zoom) TUT.f.zoom = true;
  const st = TUT_STEPS[TUT.i];
  if (TUT.okT > 0) { TUT.okT -= dt; if (TUT.okT <= 0) { TUT.i++; if (TUT.i >= TUT_STEPS.length) return tutDone(); } }
  else if (st[2]()) { TUT.okT = .9; SFX.beep(880, 1); $('tut').classList.add('ok'); $('tutp').textContent = 'হয়েছে!'; return; }
  const cur = TUT_STEPS[TUT.i]; $('tut').classList.remove('ok');
  $('tutn').textContent = `প্রশিক্ষণ · ধাপ ${bn(TUT.i + 1)} / ${bn(TUT_STEPS.length)}`; $('tutt').textContent = cur[0]; $('tutp').textContent = cur[1];
}
function tutDone() {
  TUT.done = true; $('tut').hidden = true; SFX.chord(true);
  showBanner('প্রশিক্ষণ শেষ!', 'এবার আসল লড়াই: লবণ কারখানা', 3.5);
  after(3.5, () => {
    if (G.mode !== 'play' || !TUT.on) return;
    G.mode = 'over'; document.exitPointerLock?.();
    buildLevel('yard'); mapUI(); save();
    $('endt').textContent = 'প্রশিক্ষণ শেষ, আপনি তৈরি'; $('endp').textContent = 'পরের লেভেল: ১. লবণ কারখানা। নিচে অন্য ম্যাপও বেছে নিতে পারেন।';
    $('end').hidden = false;
  });
}

export { TUT, TUT_STEPS, tutStep };
