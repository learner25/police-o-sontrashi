import '../game/rounds.js'; // keeps the original order: the part before this one runs first
import { $, OPT, bn, clamp } from '../core/util.js';
import { TGT, tgtRadar } from '../game/targets.js';
import { DECK, levelId, solids } from '../levels/builder.js';
import { MIS, misHud } from '../levels/train/mission.js';
import { LEVELS } from '../levels/index.js';
import { PRIMARIES, SECONDARIES, WEAPONS } from '../weapons/models.js';
import { TEAM } from '../actors/characters.js';
import { G, P, W, actors, bots, curId, inPlay } from '../game/state.js';
import { TUT } from '../game/tutorial.js';
import { closeBuy, equip, keys, specI } from '../game/player.js';

/* ---------------- HUD ---------------- */
const radar = $('radar'), rc = radar.getContext('2d');
function drawRadar() {
  const S = 340, c = S / 2, sc = 4.2;
  rc.clearRect(0, 0, S, S); rc.save(); rc.beginPath(); rc.arc(c, c, c - 2, 0, 7); rc.clip();
  const ref = P.alive ? P : (specTarget() || P);
  const yaw = ref === P ? P.yaw : ref.yaw + Math.PI;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const tp = (x, z) => { const dx = x - ref.pos.x, dz = z - ref.pos.z; return [c + (dx * rx + dz * rz) * sc, c - (dx * fx + dz * fz) * sc]; };
  const DR = DECK && LEVELS[levelId].deckRects;
  if (DR) { rc.fillStyle = 'rgba(150,180,175,.3)'; for (const [x0, z0, x1, z1] of DR) { rc.beginPath(); [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], i) => { const [u, v] = tp(x, z); i ? rc.lineTo(u, v) : rc.moveTo(u, v); }); rc.fill(); } }
  rc.fillStyle = 'rgba(220,210,190,.35)';
  for (const b of solids) {
    if (b.min.y > 1 || b.tgt) continue;
    rc.beginPath(); [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]].forEach(([x, z], i) => { const [u, v] = tp(x, z); i ? rc.lineTo(u, v) : rc.moveTo(u, v); }); rc.fill();
  }
  for (const a of actors) {
    if (a === ref || !inPlay(a)) continue;
    if (a.team === 1 && G.time - a.spotT > 1.5 && a.alive) continue;
    const [u, v] = tp(a.pos.x, a.pos.z);
    rc.fillStyle = a.team ? '#f08a5d' : '#7fb2e5';
    if (!a.alive) { rc.strokeStyle = rc.fillStyle; rc.lineWidth = 3; rc.beginPath(); rc.moveTo(u - 6, v - 6); rc.lineTo(u + 6, v + 6); rc.moveTo(u + 6, v - 6); rc.lineTo(u - 6, v + 6); rc.stroke(); continue; }
    rc.beginPath(); rc.arc(u, v, 8, 0, 7); rc.fill();
  }
  if (TGT.on) tgtRadar(rc, tp);
  if (MIS.on && MIS.mark) { const [u, v] = tp(MIS.mark.x, MIS.mark.z); rc.fillStyle = '#ffd24a'; rc.beginPath(); rc.moveTo(u, v - 11); rc.lineTo(u + 9, v); rc.lineTo(u, v + 11); rc.lineTo(u - 9, v); rc.fill(); }
  rc.restore();
  rc.fillStyle = '#fff'; rc.beginPath(); rc.moveTo(c, c - 12); rc.lineTo(c + 8, c + 9); rc.lineTo(c, c + 4); rc.lineTo(c - 8, c + 9); rc.fill();
}
function dots(el, team) {
  const list = actors.filter(a => a.team === team && inPlay(a));
  if (el.children.length !== list.length) el.innerHTML = list.map(() => '<i></i>').join('');
  list.forEach((a, i) => el.children[i].classList.toggle('dead', !a.alive));
}
function updateHUD(hs) {
  $('sw').textContent = bn(G.score[0]); $('sr').textContent = bn(G.score[1]);
  dots($('dw'), 0); dots($('dr'), 1);
  const t = G.phase === 'freeze' ? G.phaseT : Math.max(0, G.clock);
  $('clock').textContent = OPT.explore && !MIS.on && !TUT.on ? 'ঘুরে দেখা' : bn(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
  $('hpb').textContent = bn(Math.max(0, Math.ceil(P.hp))); $('hpb').classList.toggle('low', P.hp < 30);
  $('arb').textContent = bn(Math.ceil(P.armor));
  const id = curId(), w = WEAPONS[id];
  $('wname').textContent = W.reloadT > 0 ? 'রিলোড হচ্ছে…' : w.name; $('wname').classList.toggle('rl', W.reloadT > 0);
  $('mag').textContent = w.melee ? bn(W.knives) : bn(W.ammo[id]); $('res').textContent = w.melee ? 'ডান ক্লিকে ছুড়ুন' : '/ ' + bn(W.res[id]);
  const sk = W.primary + W.secondary + W.slot + !!W.optic[W.primary] + W.knives;
  if (sk !== slotKey) {
    slotKey = sk;
    $('slots').innerHTML = [['primary', 1, WEAPONS[W.primary].short + (W.optic[W.primary] ? ' + স্কোপ' : '')], ['secondary', 2, WEAPONS[W.secondary].short], ['melee', 3, `প্রজাপতি ছুরি ×${bn(W.knives)}`]]
      .map(([s, n, t]) => `<div class="${s === W.slot ? 'on' : ''}"><kbd>${n}</kbd>${t}</div>`).join('');
  }
  const spread = w.melee ? .01 : (w.scope && W.zoom ? w.scoped : w.spread) + (w.cone || 0) + w.move * clamp(hs / 5, 0, 1) + (P.onGround ? 0 : .09) + (W.sinceShot < .3 ? .01 + W.spray * .001 : 0);
  const gap = 5 + spread * 420 * (P.crouch > .5 ? .6 : 1);
  const ci = $('cross').children;
  ci[0].style.top = (-gap - 9) + 'px'; ci[1].style.top = gap + 'px'; ci[2].style.left = (-gap - 9) + 'px'; ci[3].style.left = gap + 'px';
  $('cross').style.opacity = !P.alive || W.zoom || w.bolt || (W.ads && w.optic) ? 0 : 1;
  $('scopeov').hidden = !(W.zoom && P.alive); $('scopeov').className = w.reticle || '';
  $('vitals').style.visibility = $('ammo').style.visibility = P.alive ? 'visible' : 'hidden';
  const sp = $('spec'); sp.hidden = P.alive; if (!P.alive) { const s = specTarget(); sp.textContent = s ? `দেখছেন: ${s.name}` : ''; }
  if (keys.Tab) {
    const b = $('board'); b.hidden = false;
    const rows = [0, 1].flatMap(t => actors.filter(a => a.team === t && inPlay(a)).sort((x, y) => y.kills - x.kills)
      .map(a => `<tr class="${t ? 'r' : 'a'} ${a.alive ? '' : 'x'}"><td>${a.name}</td><td>${bn(a.kills)}</td><td>${bn(a.deaths)}</td><td>${a.alive ? bn(Math.ceil(a.hp)) : '–'}</td></tr>`));
    b.innerHTML = `<table><tr><th>${TEAM[0].name} / ${TEAM[1].name}</th><th>কিল</th><th>মৃত্যু</th><th>স্বাস্থ্য</th></tr>${rows.join('')}</table>`;
  } else $('board').hidden = true;
  radarT -= 1; if (radarT <= 0) { radarT = 2; drawRadar(); }
  misHud();
}
let radarT = 0, slotKey = '';
const BUYKEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const BUYLBL = ['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '০', '-', '='];
const STAT = ['ক্ষতি', 'গুলির গতি', 'নির্ভুলতা', 'চলাচল'];
const card = (id, n) => { const w = WEAPONS[id]; return `<button class="card" data-w="${id}"><b>${w.name}<kbd>${BUYLBL[n - 1]}</kbd></b><p>${w.desc}</p><div class="bars">${w.stats.map((v, i) => `${STAT[i]}<span><i style="width:${v * 100}%"></i></span>`).join('')}</div></button>`; };
$('bp').innerHTML = PRIMARIES.map((id, i) => card(id, i + 1)).join('');
$('bs').innerHTML = SECONDARIES.map((id, i) => card(id, i + PRIMARIES.length + 1)).join('');
$('buy').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { equip(b.dataset.w); closeBuy(true); } else if (e.target === $('buy')) closeBuy(true); };
function specTarget() { const l = bots.filter(b => b.team === 0 && b.alive); return l.length ? l[specI % l.length] : null; }

export { BUYKEYS, specTarget, updateHUD };
