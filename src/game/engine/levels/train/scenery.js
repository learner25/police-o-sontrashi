import './coach.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, irand, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { _m4, level, levelId, pickR, put, seeded, tplane } from '../builder.js';
import { vx } from '../../world/props.js';
import { stationMats } from '../station/kit.js';
import { TR, TRN, trBake, trCoach, trLoco } from './coach.js';
import { TRAIN_ID } from './mission.js';
import { SND, ac, bus, master, noiseBuf, nz, tone } from '../../audio/sfx.js';
import { _tc, _zeroM } from '../../physics/debris.js';
import { stdc } from '../../world/dhakaTextures.js';

/* ---- the country going by: route zones, laid out in 20 m slots of instanced pieces that are refilled as they come round ---- */
const TR_ROUTE = [['jungle', 380], ['river', 180], ['jungle', 220], ['village', 260], ['metro', 480], ['river', 140], ['village', 220], ['jungle', 300], ['metro', 360]];
const TR_ROUTE_LEN = TR_ROUTE.reduce((a, r) => a + r[1], 0);
const TR_SL = 20, TR_NS = 24, TR_AHEAD = 360, TR_BEHIND = 110;
function trZone(u) { u = ((u % TR_ROUTE_LEN) + TR_ROUTE_LEN) % TR_ROUTE_LEN; for (const [z, l] of TR_ROUTE) { if (u < l) return z; u -= l; } return 'jungle'; }
const TR_KINDS = { box: 70, steel: 64, bldg: 10, leaf: 120, trunk: 90, water: 2, tin: 12, ad0: 1, ad1: 1, ad2: 1 };
function trScenery(TM) {
  const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, .5, 0);
  const crown = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(.5, .6, 1, 6); trunk.translate(0, .5, 0);
  const water = new THREE.PlaneGeometry(1, 1); water.rotateX(-Math.PI / 2);
  const ad = new THREE.PlaneGeometry(1, 1); ad.translate(0, .5, 0);
  const spec = { box: [unit, TM.box], steel: [unit, TM.steelI, true], bldg: [unit, TM.bldg], leaf: [crown, TM.leaf], trunk: [trunk, TM.trunk], water: [water, TM.water], tin: [unit, TM.tin], ad0: [ad, TM.ads[0]], ad1: [ad, TM.ads[1]], ad2: [ad, TM.ads[2]] };
  const root = new THREE.Group(); root.position.y = TRN.y0; level.add(root);
  const kinds = {};
  for (const k in TR_KINDS) {
    const [geo, mat, shadow] = spec[k], n = TR_KINDS[k] * TR_NS, im = new THREE.InstancedMesh(geo, mat, n);
    im.frustumCulled = false; im.castShadow = !!shadow; im.receiveShadow = k !== 'water'; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, _zeroM); im.setColorAt(i, _tc.set(0xffffff)); }
    root.add(im); kinds[k] = { im, per: TR_KINDS[k] };
  }
  TRN.kinds = kinds; TRN.scen = root; TRN.slots = new Array(TR_NS).fill(null).map(() => ({ k: null }));
  TRN.base = TRN.s; root.position.z = 0;
  trScroll(0, true);
}
const _tq = new THREE.Quaternion(), _te = new THREE.Euler(), _tp = V(), _ts = V();
// fill slot si with the pieces of route slot k (u from k*TR_SL), seeded by k so a stretch looks the same every time round
function trFillSlot(si, k) {
  const R = seeded(k * 7919 + 31), u0 = k * TR_SL, zone = trZone(u0 + TR_SL / 2), next = trZone(u0 + TR_SL * 1.5), prev = trZone(u0 - TR_SL / 2);
  const used = {}; for (const n in TRN.kinds) used[n] = 0;
  const add = (kind, x, y, du, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => {
    const K = TRN.kinds[kind]; if (used[kind] >= K.per) return;
    const i = si * K.per + used[kind]++;
    _tp.set(x, y, TRN.base - (u0 + du)); _tq.setFromEuler(_te.set(rx, ry, rz)); _ts.set(sx, sy, sz);
    _m4.compose(_tp, _tq, _ts); K.im.setMatrixAt(i, _m4); K.im.setColorAt(i, _tc.setHex(col));
  };
  const r = (a, b) => a + R() * (b - a), mid = TR_SL / 2, sides = [-1, 1];
  const tree = (x, gy, du, s) => { const h = s * r(1.6, 2.6); add('trunk', x, gy, du, .32 * s, h, .32 * s, 0x5b4330); add('leaf', x, gy + h + s * .5, du, s * r(1.1, 1.5), s * r(.9, 1.3), s * r(1.1, 1.5), pickR(R, [0x2f5a24, 0x3b6b2a, 0x254d1f, 0x4a7a30, 0x36622a]), r(0, 6)); };
  const palm = (x, gy, du) => {
    const h = r(7, 11), c = pickR(R, [0x3e7a2e, 0x4f8a34, 0x356b28]); add('trunk', x, gy, du, .2, h, .2, 0x6b5a44, 0, r(-.06, .06), r(-.06, .06));
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + r(-.3, .3), L = r(1.6, 2.2); add('leaf', x + Math.cos(a) * L * .55, gy + h - .25, du + Math.sin(a) * L * .55, L, .1, .38, c, -a, 0, -.5); }
  };
  const embank = col => add('box', 0, -2.6, mid, 30, 1.28, TR_SL + .05, col);
  const poles = () => { if (k % 2 === 0) for (const s of sides) add('steel', s * 15.6, -2.2, mid, .18, 8.2, .18, 0x55504a); };
  if (zone === 'jungle' || zone === 'village') {
    embank(0x6b6050);
    for (const s of sides) add('box', s * 90, -4.2, mid, 150, 2, TR_SL + .05, zone === 'jungle' ? 0x3d4a26 : 0x6d8a32);
    poles();
    if (zone === 'jungle') {
      for (const s of sides) {
        for (let i = 0; i < 12; i++) { const x = s * (16.8 + Math.pow(R(), 1.6) * 70); tree(x, -2.2, r(0, TR_SL), r(1.6, 3.6) * (Math.abs(x) > 40 ? 1.4 : 1)); }
        for (let i = 0; i < 4; i++) add('leaf', s * r(15.8, 18), -1.8, r(0, TR_SL), r(.9, 1.7), r(.7, 1.2), r(.9, 1.7), pickR(R, [0x355f26, 0x44702c]));
        if (R() < .5) { const x = s * r(18, 30), du = r(2, 18); for (let i = 0; i < 6; i++) { const h = r(7, 11); add('trunk', x + r(-1, 1), -2.2, du + r(-1, 1), .1, h, .1, 0x8a9a3a, 0, r(-.12, .12), r(-.12, .12)); } add('leaf', x, 5, du, 2.4, 2.2, 2.4, 0x6f8f2c); }
      }
    } else {
      for (const s of sides) {
        for (let i = 0; i < 3; i++) add('box', s * r(22, 120), -2.21, r(2, 18), r(14, 30), .02, r(6, 12), pickR(R, [0x7fa33a, 0x8db446, 0x6f9a30, 0xa3b84e]));
        if (R() < .6) { const x = s * r(24, 60), du = r(4, 16), w = r(3.5, 5.5);
          add('box', x, -2.2, du, w, 2.4, 3.2, pickR(R, [0x8a6a48, 0x9a7c58, 0xb59a74]));
          for (const rs of [-1, 1]) add('tin', x, .1, du + rs * .9, w + .5, .06, 2.1, 0xffffff, 0, rs * .32, 0);
        }
        if (R() < .35) add('water', s * r(30, 70), -2.15, r(5, 15), r(10, 22), 1, r(8, 14), 0xffffff);
        for (let i = 0; i < 3; i++) palm(s * r(17.5, 80), -2.2, r(0, TR_SL));
        if (R() < .5) tree(s * r(30, 90), -2.2, r(0, TR_SL), r(2, 3.4));
      }
    }
  } else if (zone === 'river') {
    // the bridge: a deck across all four tracks, through-trusses either side, girders overhead, piers down into the water
    add('box', 0, -2.9, mid, 35, 1.58, TR_SL + .05, 0x8e8a80);
    add('water', 0, -12, mid, 900, 1, TR_SL + .05, 0xffffff);
    for (const s of sides) {
      const x = s * 17.3;
      add('steel', x, -1.9, mid, .5, .6, TR_SL + .05, 0x4f5a55); add('steel', x, 6.2, mid, .55, .6, TR_SL + .05, 0x4f5a55);
      for (const dz of [0, 10]) add('steel', x, -1.6, dz, .42, 8.0, .42, 0x4f5a55);
      for (const dz of [5, 15]) add('steel', x, 2.4, dz, .3, 12.0, .3, 0x5a655f, 0, (k + dz) % 20 === 5 ? .9 : -.9, 0);
      if (R() < .55) { const bx = s * r(28, 160), du = r(2, 18); add('box', bx, -12.1, du, 1.6, .7, r(5, 8), 0x5a3a22, r(-.3, .3)); add('box', bx, -11.4, du, 1.3, .8, 2.2, 0x9a7a40, r(-.3, .3)); }
    }
    for (const dz of [0, 10]) { add('steel', 0, 6.4, dz, 35, .5, .4, 0x4f5a55); add('steel', 0, 6.5, dz + 5, 34, .25, .25, 0x5a655f, .55); }
    if (k % 2 === 0) for (const px of [-8, 8]) add('box', px, -14, 2, 3.4, 11.2, 4, 0x7a776e);
    // where the river meets land: a bank
    for (const [z, du] of [[prev, 0], [next, TR_SL]]) if (z !== 'river') for (const s of sides) add('box', s * 90, -4.2, du, 160, 2, 6, 0x6a6040);
  } else {
    // the raised line through the city: a viaduct on piers over streets, buildings close on both sides, an elevated metro beyond
    add('box', 0, -3.1, mid, 35, 1.78, TR_SL + .05, 0x9c988e);
    for (const s of sides) { add('box', s * 17.2, -1.32, mid, .3, 1.0, TR_SL + .05, 0xa8a49a); if (k % 2 === 0) { add('steel', s * 16.9, -1.32, 4, .14, 6.5, .14, 0x3a3c3e); add('steel', s * 16.2, 5, 4, 1.6, .12, .25, 0x3a3c3e); } }
    add('box', 0, -16, mid, 420, 2, TR_SL + .05, 0x3b3a38);
    for (const px of [-8, 8]) { add('box', px, -14, 10, 2.2, 10.9, 2.2, 0x8f8b82); add('box', px, -4.1, 10, 4.6, 1.0, 2.6, 0x8f8b82); }
    for (const s of sides) {
      for (let i = 0; i < 2; i++) add('box', s * r(11, 20), -14, r(2, 18), 2.4, 2.6, r(5, 9), pickR(R, [0xa8231c, 0x1f6b3a, 0x1b4f9c, 0xe0a417, 0xe8e8e4]));
      let x0 = 22 + r(0, 4);
      if (s < 0) { add('box', -34, 4.6, mid, 9, 1.4, TR_SL + .05, 0xc9c5bb); if (k % 2 === 0) add('box', -34, -14, 10, 2.4, 18.6, 2.4, 0xb9b5ab); x0 = 40 + r(0, 4); }
      for (let i = 0; i < 2; i++) {
        const w = r(10, 18), h = r(14, 50), x = s * (x0 + w / 2), du = r(4, 16);
        add('bldg', x, -14, du, w, h, r(10, 16), pickR(R, [0xffffff, 0xe8d8c0, 0xd0d8e0, 0xf0e0d0, 0xc8c0b0]));
        if (R() < .6) add('box', x + r(-2, 2), -14 + h, du, 2.2, 1.6, 2.2, 0x2b4f7e);
        if (R() < .35) add('ad' + irand(0, 2), x - s * w * .3, -14 + h, du, 9, 3, 1, 0xffffff, -s * Math.PI / 2);
        x0 += w + r(3, 9);
      }
    }
  }
  for (const n in TRN.kinds) { const K = TRN.kinds[n]; for (let i = used[n]; i < K.per; i++) K.im.setMatrixAt(si * K.per + i, _zeroM); }
}
// move the country past: the root slides +z with the distance run, and slots that drop off behind are refilled ahead
function trScroll(dt, force) {
  if (!TRN.kinds) return;
  TRN.s += TRN.v * TRN.vk * dt;
  if (TRN.s - TRN.base > 6000) { TRN.base = TRN.s; force = true; }
  TRN.scen.position.z = TRN.s - TRN.base;
  const kMin = Math.floor((TRN.s - TR_BEHIND) / TR_SL), kMax = kMin + TR_NS - 1;
  let dirty = false;
  for (let k = kMin; k <= kMax; k++) {
    const si = ((k % TR_NS) + TR_NS) % TR_NS, sl = TRN.slots[si];
    if (sl.k !== k || force) { sl.k = k; trFillSlot(si, k); dirty = true; }
  }
  if (dirty) for (const n in TRN.kinds) { const im = TRN.kinds[n].im; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  { const st = Math.min(TRN.v * TRN.vk * dt, .23); TRN.sph = ((TRN.sph || 0) + st) % .7; if (TRN.bedTex) TRN.bedTex.offset.y = (TRN.bedTex.offset.y + st / 5.6) % 1; for (const b of TRN.beds) if (b.userData.sl) b.userData.sl.position.z = TRN.sph; } // at the train's real speed sleepers 0.7 m apart would strobe and seem to stand still or run backwards, so the bed and its sleepers slide past at most a third of a sleeper a frame
}
function trSleepers(TM) { const n = 672, im = new THREE.InstancedMesh(boxGeo(2.5, .14, .24), TM.sleeper || (TM.sleeper = stdc(0x9d978c, { roughness: .95 })), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, m.makeTranslation(0, TR.RAIL - .21, -350 + i * .7)); im.receiveShadow = true; im.frustumCulled = false; return im; } // the tracks: a scrolling bed, concrete sleepers every 0.7 m and rails for each, the outer two for passing trains
function trTracks(TM) {
  TRN.bedTex = TM.bedTex; TM.bedTex.repeat.set(1, 470 / 5.6); TRN.beds = [];
  for (const x of [-12, TRN.xa, TRN.xb, 12]) {
    const g = new THREE.Group(); g.position.set(x, TRN.y0, 0);
    const bed = new THREE.Mesh(tplane(3.2, 470), TM.bed); bed.rotation.x = -Math.PI / 2; bed.position.set(0, -1.27, -115); bed.receiveShadow = true; g.add(bed);
    for (const rx of [-.72, .72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, .14, 470), TM.railM); r.position.set(rx, TR.RAIL - .07, -115); r.receiveShadow = true; g.add(r); }
    g.userData.sl = trSleepers(TM); g.add(g.userData.sl); level.add(g); TRN.beds.push(g);
  }
}
// trains on the outer tracks: a passenger train and a freight, sent past now and then from ahead or overtaking from behind
function trOthers(TM) {
  const S = stationMats(), X = vx();
  const pass = trBake(() => {
    trLoco(TM, 0, -TR.L / 2 - 1.2, '৬৬১২');
    for (let i = 0; i < 7; i++) trCoach(TM, 0, i * (TR.L + 1.2), i % 2 ? TM.C : TM.D, { inside: false, front: i === 0, rear: i === 6 });
  });
  const freight = trBake(() => {
    trLoco(TM, 0, -7.5, '৬৪৩১');
    for (let i = 0; i < 9; i++) {
      const zc = i * 15.5, z0 = zc - 7.4;
      put(boxGeo(2.7, .32, 14.8), X.trim, 0, TR.RAIL + 1.0, zc); put(boxGeo(2.0, .45, 13.8), X.under, 0, TR.RAIL + .62, zc);
      for (const bz of [z0 + 1.6, z0 + 13.2]) for (const wz of [bz - .8, bz + .8]) for (const wx of [-.56, .56]) put(new THREE.CylinderGeometry(.4, .4, .12, 14), S.wheel, wx, TR.RAIL + .4, wz, 0, 0, Math.PI / 2);
      for (const cz of [-3.1, 3.1]) if ((i + (cz > 0 ? 1 : 0)) % 5 !== 3) put(boxGeo(2.44, 2.6, 6.05), TM.cont[(i * 2 + (cz > 0 ? 1 : 0)) % TM.cont.length], 0, TR.RAIL + 2.48, zc + cz);
    }
  });
  TRN.others = [{ g: pass, len: 7 * 23.6 + 18, on: false }, { g: freight, len: 9 * 15.5 + 16, on: false }];
  for (const o of TRN.others) { o.g.visible = false; o.g.position.y = TRN.y0; level.add(o.g); }
}
function trHorn(pos, k = 1) {
  if (!ac) return; const t = ac.currentTime, d = bus(pos);
  for (const [f, g] of [[311, .14], [370, .11], [466, .06]]) { tone(d, t, 1.6 * k, 'sawtooth', f, f * .985, g); tone(d, t + 1.75 * k, .7 * k, 'sawtooth', f, f * .99, g * .8); }
}
function trUpdateOthers(dt) {
  TRN.nextOther -= dt;
  if (TRN.nextOther <= 0 && TRN.others.length) {
    const free = TRN.others.filter(o => !o.on);
    if (free.length) {
      const o = pickR(Math.random, free), side = Math.random() < .5 ? -1 : 1, oncoming = Math.random() < .72;
      o.on = true; o.honk = false; o.v = oncoming ? TRN.v + rand(14, 22) : -rand(8, 13);
      o.z = oncoming ? -TR_AHEAD - 40 : TR_BEHIND + 30; o.x = side * 12;
      o.g.rotation.y = oncoming ? Math.PI : 0; // its loco leads into the direction it runs
      o.g.visible = true;
    }
    TRN.nextOther = rand(14, 30);
  }
  for (const o of TRN.others) {
    if (!o.on) continue;
    o.z += o.v * dt;
    o.g.position.set(o.x, TRN.y0, o.z);
    const near = o.v > 0 ? o.z > -170 : o.z < 60;
    if (!o.honk && near) { o.honk = true; trHorn(V(o.x, 3 + TRN.y0, clamp(o.z, -60, 60)), o.v > 0 ? .8 : 1.1); if (ac && o.v > 0) { const t = ac.currentTime; nz(bus(V(o.x, 1, -30)), t + 2.2, Math.max(2, o.len / o.v), 'lowpass', 700, .7, .9, .4); } }
    if ((o.v > 0 && o.z - o.len > TR_BEHIND + 60) || (o.v < 0 && o.z + o.len < -TR_AHEAD - 60)) { o.on = false; o.g.visible = false; }
  }
}
// the run of the wheels: a rumble under everything, the clack of the rail joints, wind on the roof
function trSound(dt) {
  if (!ac || !master) return;
  if (!TRN.snd) {
    const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return g; };
    TRN.snd = { rumble: mk('lowpass', 150, .8), wind: mk('bandpass', 900, .5) };
  }
  const on = !!TRAIN_ID[levelId];
  const t = ac.currentTime, roof = TRN.mode === 'roof';
  TRN.snd.rumble.gain.setTargetAtTime(on ? (roof ? .5 : .75) * SND.k : 0, t, .3);
  TRN.snd.wind.gain.setTargetAtTime(on ? (roof ? .28 : .05) * SND.k : 0, t, .3);
  TRN.clack -= dt;
  if (on && TRN.clack <= 0) {
    TRN.clack = Math.max(.09, 22.4 / TRN.v); const d = bus(); // flat out the joints come so fast they run into a rattle
    for (const dtc of 22.4 / TRN.v > .2 ? [0, .11] : [0]) nz(d, t + dtc, .07, 'bandpass', 420, 1.5, roof ? .18 : .28);
  }
}
function trStopSound() { if (TRN.snd && ac) { const t = ac.currentTime; TRN.snd.rumble.gain.setTargetAtTime(0, t, .2); TRN.snd.wind.gain.setTargetAtTime(0, t, .2); } }
// move train B sideways (the tracks close in): its group, its collision and the bots standing on it
function trShiftB(dx) {
  TRN.xb += dx; if (TRN.bGroup) TRN.bGroup.position.x += dx;
  for (const b of TRN.bSolids) { b.min.x += dx; b.max.x += dx; }
  if (TRN.beds[2]) TRN.beds[2].position.x = TRN.xb;
}

export { TR_ROUTE_LEN, trHorn, trOthers, trScenery, trScroll, trShiftB, trSound, trStopSound, trTracks, trUpdateOthers };
