import '../levels/street/metro.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { tgtHit } from '../game/targets.js';
import { LIMPACT, levelId } from '../levels/builder.js';
import { ctex } from '../world/dhakaTextures.js';
import { brkKick } from '../levels/hostage/kit.js';
import { pxdHit, pxpImpact } from '../levels/physx/kit.js';
import { LEVELS } from '../levels/index.js';
import { SFX } from '../levels/street/metro.js';
import { wearDown } from './fracture.js';
import { wreck } from './vehicleDamage.js';
import { shotPower } from '../physics/debris.js';
import { featherHit } from './feathers.js';
import { debris } from './hangingDebris.js';
import { kickVehicle } from '../physics/vehicles.js';
import { kickFlyers } from '../world/litter.js';
import { posterHit } from '../world/posters.js';
import { TUT } from '../game/tutorial.js';
import { scareCivs } from '../actors/civilians.js';

/* ---------------- effects ---------------- */
const fxAdd = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false };
const tracers = [];
for (let i = 0; i < 32; i++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, 1), new THREE.MeshBasicMaterial({ color: 0xffd58a, ...fxAdd, opacity: 0 }));
  m.visible = false; m.life = 0; scene.add(m); tracers.push(m);
}
let tracerI = 0;
function tracer(a, b) {
  const m = tracers[tracerI++ % tracers.length]; const L = a.distanceTo(b); if (L < .5) return;
  const s = a.clone().lerp(b, rand(0, .25)); m.position.copy(s).lerp(b, .5); m.lookAt(b); m.scale.set(1, 1, s.distanceTo(b)); m.visible = true; m.life = .07; m.material.opacity = .9;
}
// bullet holes: in brick, plaster, concrete and road a crater with cracks running out of it; in metal a punched hole
// ringed with bare steel where the paint flaked off; in wood a hole torn open along the grain
const holeMats = (() => {
  const make = kind => ctex(256, 256, (g, W) => {
    const cx = W / 2, cy = W / 2;
    const blob = (r0, r1, n, style) => { g.fillStyle = style; g.beginPath(); for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, r = rand(r0, r1); k ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); };
    const crack = (x, y, a, L, w, depth, col = '22,17,12') => {
      const seg = Math.max(2, Math.round(L / 9)), l = L / seg; g.lineCap = 'round';
      for (let s = 0; s < seg; s++) {
        a += rand(-.45, .45); const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l, lw = Math.max(.5, w * (1 - s / seg));
        g.strokeStyle = 'rgba(255,248,232,.3)'; g.lineWidth = lw * .7; g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(nx + 2, ny + 2); g.stroke(); // lit lip: depth
        g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        if (depth > 0 && Math.random() < .32) crack(nx, ny, a + (Math.random() < .5 ? -1 : 1) * rand(.4, 1.1), L * rand(.25, .5), lw * .7, depth - 1, col);
        x = nx; y = ny;
      }
    };
    const shade = (r, a) => { const sh = g.createRadialGradient(cx, cy, 4, cx, cy, r); sh.addColorStop(0, `rgba(36,30,24,${a})`); sh.addColorStop(1, 'rgba(36,30,24,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, W); };
    if (kind === 'rock') {
      shade(64, .5);
      blob(18, 34, 15, 'rgba(236,226,206,.5)'); blob(11, 21, 12, 'rgba(118,106,90,.65)');
      const n = Math.round(rand(5, 9));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rand(-.3, .3); crack(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, a, rand(48, 118), rand(3.6, 6), 2); }
      blob(7, 12, 10, 'rgba(10,8,6,1)');
    } else if (kind === 'metal') {
      shade(54, .45);
      blob(20, 34, 16, 'rgba(198,202,208,.92)');
      for (let i = 0; i < 9; i++) { const a = rand(0, 6.3), d = rand(30, 52); g.fillStyle = 'rgba(192,196,202,.85)'; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rand(1.5, 4.5), 0, 7); g.fill(); }
      for (let i = 0; i < 6; i++) { const a = rand(0, 6.3); crack(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, a, rand(20, 56), 2.4, 1, '40,40,44'); }
      g.strokeStyle = 'rgba(60,62,68,.9)'; g.lineWidth = 2.2; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + rand(-.2, .2); g.beginPath(); g.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8); g.lineTo(cx + Math.cos(a) * rand(14, 19), cy + Math.sin(a) * rand(14, 19)); g.stroke(); }
      blob(7, 10, 12, 'rgba(6,6,6,1)');
    } else {
      shade(50, .4);
      for (let i = 0; i < 16; i++) {
        const x = cx + rand(-16, 16), y = cy + rand(-8, 8), L = rand(18, 70) * (Math.random() < .5 ? -1 : 1), x2 = x + rand(-5, 5);
        g.lineCap = 'round'; g.strokeStyle = 'rgba(234,208,160,.85)'; g.lineWidth = rand(1.5, 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y + L); g.stroke();
        g.strokeStyle = 'rgba(40,26,14,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x2 + 2, y + L * .8); g.stroke();
      }
      blob(8, 12, 10, 'rgba(12,8,4,1)');
    }
  });
  const mk = t => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const out = {}; for (const k of ['rock', 'metal', 'wood']) out[k] = [0, 1, 2, 3].map(() => mk(make(k))); return out;
})();
const decals = [], decalGeo = new THREE.PlaneGeometry(1, 1);
for (let i = 0; i < 150; i++) { const m = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: holeMats.rock[0].map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; m.age = 0; scene.add(m); decals.push(m); }
const HOLE_KEEP = 40, HOLE_FADE = 12;
function decayDecals(dt) { for (const d of decals) { if (!d.visible) continue; d.age += dt; if (d.age > HOLE_KEEP) { const o = 1 - (d.age - HOLE_KEEP) / HOLE_FADE; if (o <= 0) d.visible = false; else d.material.opacity = o * o; } } }
let decalI = 0;
const parts = [], pmat = { dust: new THREE.MeshBasicMaterial({ color: 0xcbb999 }), blood: new THREE.MeshBasicMaterial({ color: 0x7a0f0c }), spark: new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }) };
const pgeo = new THREE.BoxGeometry(1, 1, 1);
for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(pgeo, pmat.dust); m.castShadow = true; m.visible = false; m.vel = V(); m.life = 0; scene.add(m); parts.push(m); }
let partI = 0;
function burst(p, n, kind, dir, spd = 2.5) {
  for (let i = 0; i < n; i++) {
    const m = parts[partI++ % parts.length]; m.material = pmat[kind]; m.position.copy(p); m.visible = true;
    m.life = m.max = rand(.25, .55); m.s = kind === 'spark' ? .025 : rand(.03, .07); m.scale.setScalar(m.s);
    m.vel.set(gauss(), gauss() + .6, gauss()).multiplyScalar(spd).addScaledVector(dir, spd * .8);
  }
}
function impact(hit, dir, w, src) {
  if (hit.box && hit.box.tgt) return tgtHit(hit, dir, w, src); // explore mode's targets
  if (hit.box && hit.box.nomark) return; // hostage maps: the altar wall, the mihrab, the pulpit
  if (hit.box && hit.box.soft) return pxpImpact(hit, dir, w, src); // a PhysX prop
  const d = decals[decalI++ % decals.length]; if (d.parent !== scene) scene.add(d); d.visible = true;
  d.position.copy(hit.p).addScaledVector(hit.n, .012); d.lookAt(d.position.clone().add(hit.n)); d.rotateZ(rand(0, 6));
  const soft = hit.box && hit.box.m === 'seat'; // the train's chair cushions
  { const fl = hit.box === 'floor', hm = fl ? 'floor' : hit.box.m || 'wall', kind = !fl && hm[0] === 'c' ? 'metal' : hm === 'crate' || soft ? 'wood' : 'rock';
    d.material.map = holeMats[kind][Math.floor(Math.random() * 4)].map; d.material.opacity = 1; d.material.color.setScalar(1); d.age = 0;
    d.scale.setScalar((kind === 'metal' ? .17 : kind === 'wood' ? .2 : .34) * clamp(.75 + shotPower(w) * .25, .8, 1.5) * (!fl && posterHit(hit, dir, shotPower(w)) ? .6 : 1)); }
  const veh = hit.box && hit.box.veh;
  if (veh) { if (veh.kind === 'rickshaw' || veh.kind === 'cng') d.visible = false; else { d.updateMatrixWorld(true); veh.g.updateMatrixWorld(true); veh.g.attach(d); } }
  const metal = hit.box && hit.box.m && hit.box.m[0] === 'c';
  if (soft) { featherHit(hit, dir, shotPower(w)); kickFlyers(hit.p, shotPower(w)); scareCivs(hit.p, 7); if (LIMPACT) LIMPACT(hit, dir, w, src); return; }
  burst(hit.p, metal ? 6 : 3, metal ? 'spark' : 'dust', hit.n, metal ? 3.5 : 1.8);
  if (metal && Math.random() < .5) SFX.ping(hit.p);
  const pw = shotPower(w);
  debris(hit, dir, pw); kickFlyers(hit.p, pw);
  if (veh) { if (src && src.team !== undefined) veh.src = src; kickVehicle(veh, hit.p, dir || hit.n.clone().negate(), pw); wreck(veh, hit, dir || hit.n.clone().negate(), pw); if (TUT.on) TUT.f.car = true; }
  else wearDown(hit, dir, pw);
  if (hit.box && hit.box.dyn) pxdHit(hit.box, hit, dir || hit.n.clone().negate(), pw); // cover that breaks or tumbles
  scareCivs(hit.p, 7);
  if (!LEVELS[levelId].hostage) brkKick(hit.p, dir || hit.n.clone().negate(), pw); // loose pieces near the hit get knocked about
  if (LIMPACT) LIMPACT(hit, dir, w, src);
}

function __set_decalI(v) { return (decalI = v); } // lets other modules assign this module's decalI
export { __set_decalI, burst, decalI, decals, decayDecals, fxAdd, holeMats, impact, parts, tracer, tracers };
