import '../depot/map.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { PUT_Y, buckets, level, pickR, put, solid, tplane } from '../builder.js';
import { ctex, dhakaMats, facadeTex, hsl, signTex, stdc, tinTex } from '../../world/dhakaTextures.js';
import { vx } from '../../world/props.js';
import { stationMats, stationNum } from '../station/kit.js';
import { addPane } from '../../physics/glass.js';

/* ================= level ৮: গতি (Goti, 'speed'): Motku Baker's train, a boss fight on two hijacked trains =================
   The world here is fixed to the trains: the coaches stand still round the origin and the country rushes past them, jungle,
   river bridges and a raised line through the city, with other trains thundering by on the outer tracks. Inside the coaches
   the floor is at y 0; up on the roofs (TRN.mode 'roof') the roof is at y 0 and everything else is built TR.ROOF lower, so the
   bots, who only ever walk at y 0, can fight in either place. Train A (Subarna Express) is the one the police board; train B
   (Mohanagar Godhuli), with Motku Baker on it, rolls up alongside and later closes in near enough to jump across. */
const TR = { AISLE: .58, HW: 1.6, IW: 1.48, L: 22.4, ZC: [-23.6, 0, 23.6], END: 34.8, ROOF: 3.05, RAIL: -1.0, SILL: 1.15, LINT: 1.95, CEIL: 2.62, WN: 9 };
const TRN = {
  live: false, mode: 'in', xa: -4.5, xb: 4.5, bHere: true, s: 0, base: 0, v: 288, t: 0, y0: 0,
  kinds: null, slots: [], scen: null, bGroup: null, bSolids: [], beds: [], bedTex: null, others: [], fans: [], snd: null, clack: 0, bomb: null,
  nextOther: 6, slide: null, shake: 0,
};
// chair rows in every coach: TR_ROWS rows, the front of row i at trRowZ(zc, i), 2 m apart: 1.4 m of floor between rows, room to
// step in from the aisle and crouch behind the row in front
const TR_ROWS = 9, trRowZ = (zc, i) => zc - TR.L / 2 + 2.0 + i * 2.0;
const trCoachAt = z => { for (const c of TR.ZC) if (Math.abs(z - c) < TR.L / 2) return c; return null; };
// where there is floor (inside) or roof (on top) underfoot: the coaches, and on the roof the plates riders step across between them
function trDeck(cx, x, z) {
  const dx = Math.abs(x - cx); if (dx >= TR.HW || Math.abs(z) >= TR.END) return false;
  return TRN.mode === 'in' || trCoachAt(z) !== null || dx < 1.0;
}
function trainMats() {
  const M = dhakaMats(), S = stationMats();
  if (trainMats.m && trainMats.base === M) return trainMats.m;
  trainMats.base = M;
  const sign = (t, bg, fg, w, h, s) => new THREE.MeshStandardMaterial({ map: signTex(t, bg, fg, w, h, s), roughness: .6 });
  const liv = (skin, band, door, seat, name, nbg, nfg) => ({ skin: stdc(skin, { roughness: .5, metalness: .25 }), band: stdc(band, { roughness: .5 }), door: stdc(new THREE.Color(skin).multiplyScalar(.78).getHex(), { roughness: .5, metalness: .25 }), seat: stdc(seat, { roughness: .55 }), name: sign(name, nbg, nfg, 1024, 128, 84) });
  const m = trainMats.m = {
    A: liv(0x1f5a3d, 0xe3c23a, 0, 0x2d5f8f, 'সুবর্ণ এক্সপ্রেস', '#f3efe4', '#0d5c2e'),
    B: liv(0x8b2a22, 0xefe2bf, 0, 0x7a3a2a, 'মহানগর গোধূলি', '#f3efe4', '#7a1a14'),
    C: liv(0x2b4f7e, 0xf2f2ea, 0, 0x555555, 'তূর্ণা নিশীথা', '#f3efe4', '#1a3354'),
    D: liv(0x5d5f2a, 0xd9c48a, 0, 0x555555, 'একতা এক্সপ্রেস', '#f3efe4', '#3d3f12'),
    lining: std(tex(256, (g, S2) => {
      g.fillStyle = '#d9d0b8'; g.fillRect(0, 0, S2, S2); stains(g, S2, 10, '120,100,70', .03, .08, 10, 50);
      g.fillStyle = 'rgba(60,50,40,.18)'; for (let k = 0; k < S2; k += 64) g.fillRect(k, 0, 2, S2); grain(g, S2, 10);
    }, 2), { roughness: .75, emissive: 0x1e1b15 }),
    floor: std(tex(256, (g, S2) => {
      g.fillStyle = '#6f6656'; g.fillRect(0, 0, S2, S2);
      for (let i = 0; i < 1800; i++) { g.fillStyle = pickR(Math.random, ['rgba(40,36,30,.35)', 'rgba(170,160,140,.3)', 'rgba(90,70,50,.3)']); g.fillRect(rand(0, S2), rand(0, S2), rand(1, 3), rand(1, 3)); }
      stains(g, S2, 26, '40,32,22', .06, .18, 8, 50);
      g.strokeStyle = 'rgba(30,28,24,.5)'; g.lineWidth = 2; for (let k = 0; k <= S2; k += S2 / 2) { g.beginPath(); g.moveTo(0, k); g.lineTo(S2, k); g.stroke(); }
      grain(g, S2, 18);
    }, 1.6), { roughness: .7 }),
    ceil: stdc(0xe6e0d0, { roughness: .8, side: THREE.DoubleSide, emissive: 0x4a463c }), tube: S.tube, chrome: M.chrome, wheel: S.wheel, steel: S.steel,
    roof: stdc(0x5c6062, { roughness: .55, metalness: .45 }), rubber: stdc(0x1b1b1b, { roughness: .9 }), plate: stdc(0x4a4d4f, { roughness: .5, metalness: .6 }),
    dark: stdc(0x111518, { roughness: .2, metalness: .5 }), darkGlass: stdc(0x1a252b, { roughness: .15, metalness: .6 }),
    rail: new THREE.MeshStandardMaterial({ map: signTex('বাংলাদেশ রেলওয়ে', 'rgba(0,0,0,0)', '#f1ead6', 1024, 104, 72), transparent: true, roughness: .6 }),
    smoke: sign('ধূমপান নিষেধ', '#f4f1e8', '#c62828', 512, 128, 64), ticket: sign('বিনা টিকিটে ভ্রমণ দণ্ডনীয় অপরাধ', '#f4f1e8', '#0d3b66', 1024, 128, 58),
    coachNo: ['ক', 'খ', 'গ'].map(t => sign('বগি ' + t, '#f4f1e8', '#1a2a44', 256, 96, 56)),
    fan: stdc(0x3a4a42, { roughness: .5, metalness: .5 }), chairBase: stdc(0x2b2e30, { roughness: .5, metalness: .6 }), towel: stdc(0xf2efe6, { roughness: .95 }),
    sack: std(S.burlap.map, { roughness: 1 }), bundles: [0x1f63b0, 0xd9532c, 0x2f8f4e, 0xe0b416, 0x7b3f9e].map(c => stdc(c, { roughness: .9 })),
    ac: stdc(0x9aa0a2, { roughness: .45, metalness: .55 }), hatch: stdc(0x2f3436, { roughness: .5, metalness: .6 }), ladder: stdc(0xb7b9ba, { roughness: .35, metalness: .8 }),
    locoBody: S.locoBody, locoBand: S.locoBand, locoRoof: S.locoRoof, locoNose: S.locoNose, grille: S.grille, edge: S.edge,
    // the bomb
    dyn: stdc(0xb3261e, { roughness: .6 }), tape: stdc(0x262626, { roughness: .8 }), case: stdc(0x3b3f2e, { roughness: .7 }),
    wire: [0xd32f2f, 0x1565c0, 0xfbc02d, 0x2e7d32].map(c => stdc(c, { roughness: .5 })),
    led: new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: 2, roughness: .3 }),
  };
  // gravel and sleepers, scrolled under the trains to make them run
  // at the train's speed (about 1000 km/h) sharp sleepers would strobe and seem to stand still, so the bed is drawn as the eye sees
  // it going past: the sleepers smeared into a band, the gravel into streaks
  m.bedTex = ctex(128, 512, (g, W, H) => {
    g.fillStyle = '#5c564d'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(74,58,44,.55)'; g.fillRect(10, 0, W - 20, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = hsl(rand(20, 40), rand(4, 14), rand(26, 60)); const x = rand(0, W), y = rand(-60, H); g.globalAlpha = rand(.25, .7); g.fillRect(x, y, rand(1, 3), rand(40, 220)); }
    g.globalAlpha = 1;
    for (const x of [8, W - 10]) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 2, H); }
  });
  m.bedTex.wrapS = m.bedTex.wrapT = THREE.RepeatWrapping;
  m.bed = new THREE.MeshStandardMaterial({ map: m.bedTex, roughness: 1 });
  m.cont = [0xb3261e, 0x1f5fb0, 0xc99a1c, 0x2f6d3a, 0x9b2a1a, 0x6d6d6d].map(c => stdc(c, { roughness: .7, metalness: .2 }));
  m.railM = stdc(0x8a847a, { roughness: .3, metalness: .8 });
  // the country: instanced boxes, crowns and trunks tinted per instance
  m.box = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92 });
  m.steelI = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: .5 });
  m.leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, flatShading: true });
  m.trunk = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: .95 });
  m.bldg = new THREE.MeshStandardMaterial({ map: facadeTex(40, 12, 78), roughness: .85 });
  m.bldg.map.repeat.set(1, 1);
  m.water = new THREE.MeshStandardMaterial({ color: 0x5f7a6e, roughness: .12, metalness: .35 });
  m.tin = std(tinTex(22, 32, 40, 1.2), { roughness: .6, metalness: .35, side: THREE.DoubleSide });
  m.ads = [['মোবাইল ব্যাংকিং · এখনই খুলুন', '#e2136e', '#ffffff'], ['ঢাকা মেট্রো রেল · আধুনিক যাতায়াত', '#0d6b3a', '#ffffff'], ['সেরা চা · এক কাপে সতেজ', '#b71c1c', '#ffe082']]
    .map(([t, b, f]) => new THREE.MeshStandardMaterial({ map: signTex(t, b, f, 1024, 256, 96), roughness: .6, side: THREE.DoubleSide }));
  return m;
}

/* ---- one coach. o.inside: build the inside and its collision; o.glass: the side (+1 or -1) whose windows hold breakable glass;
   o.front / o.rear: the coach ends the train ends at (closed); o.panes: the group the glass goes in ---- */
function trCoach(TM, cx, zc, lv, o) {
  const { HW, IW, L, SILL, LINT, CEIL } = TR, z0 = zc - L / 2, z1 = zc + L / 2, X = vx(), inside = o.inside, TOP = 2.86;
  // running gear down to the rails
  put(boxGeo(2.5, .32, L - 1.2), X.under, cx, -.36, zc);
  for (const bz of [z0 + 2.7, z1 - 2.7]) {
    put(boxGeo(2.1, .3, 2.7), X.hub, cx, -.62, bz);
    for (const wz of [bz - .9, bz + .9]) for (const wx of [-.62, .62]) put(new THREE.CylinderGeometry(.4, .4, .12, 14), TM.wheel, cx + wx, TR.RAIL + .4, wz, 0, 0, Math.PI / 2);
  }
  put(boxGeo(2 * HW, .26, L), lv.skin, cx, -.13, zc);
  const wz = i => z0 + 2.6 + i * (L - 5.2) / (TR.WN - 1), WW = 1.24;
  const solidW = (x, z, w, d, h, y) => { if (inside) solid(x, z, w, d, h, y, 'c-veh').mat = lv.skin; };
  for (const sd of [-1, 1]) {
    const xo = cx + sd * (HW - .02), xi = cx + sd * (IW + .04), xs = cx + sd * (IW + .06);
    put(boxGeo(.04, SILL + .45, L), lv.skin, xo, (SILL - .45) / 2, zc); put(boxGeo(.04, TOP - LINT, L), lv.skin, xo, (LINT + TOP) / 2, zc);
    if (inside) { put(boxGeo(.08, SILL, L), TM.lining, xi, SILL / 2, zc); put(boxGeo(.08, CEIL - LINT, L), TM.lining, xi, (LINT + CEIL) / 2, zc); }
    solidW(xs, zc, .12, L, SILL, 0); solidW(xs, zc, .12, L, CEIL - LINT, LINT);
    const edges = [z0]; for (let i = 0; i < TR.WN; i++) edges.push(wz(i) - WW / 2, wz(i) + WW / 2); edges.push(z1);
    for (let k = 0; k < edges.length; k += 2) {
      const a = edges[k], b = edges[k + 1], mz = (a + b) / 2, d = b - a;
      put(boxGeo(.04, LINT - SILL, d), lv.skin, xo, (SILL + LINT) / 2, mz);
      if (inside) put(boxGeo(.08, LINT - SILL, d), TM.lining, xi, (SILL + LINT) / 2, mz);
      solidW(xs, mz, .12, d, LINT - SILL, SILL);
    }
    // livery: bands under and over the windows, the railway's name and the train's, the doors at each end
    put(boxGeo(.02, .12, L), lv.band, cx + sd * (HW + .005), SILL - .14, zc);
    put(boxGeo(.02, .06, L), lv.band, cx + sd * (HW + .005), LINT + .12, zc);
    put(new THREE.PlaneGeometry(4.4, .45), TM.rail, cx + sd * (HW + .02), .42, zc - 4, 0, sd * Math.PI / 2, 0);
    put(new THREE.PlaneGeometry(3.2, .4), lv.name, cx + sd * (HW + .02), .42, zc + 4, 0, sd * Math.PI / 2, 0);
    for (const dz of [z0 + 1.0, z1 - 1.0]) {
      put(boxGeo(.03, 2.0, 1.05), lv.door, cx + sd * (HW + .012), 1.0, dz);
      put(new THREE.PlaneGeometry(.45, .6), TM.dark, cx + sd * (HW + .032), 1.5, dz, 0, sd * Math.PI / 2, 0);
      for (const hy of [.7, 1.35]) put(boxGeo(.05, .04, .3), TM.chrome, cx + sd * (HW + .04), hy, dz + .35);
    }
    for (let i = 0; i < TR.WN; i++) {
      const z = wz(i);
      if (inside && sd === o.glass) { if (o.panes) addPane(o.panes, new THREE.PlaneGeometry(WW, LINT - SILL), V(cx + sd * (HW - .03), (SILL + LINT) / 2, z), new THREE.Euler(0, sd * Math.PI / 2, 0), 2, null); }
      else if (inside) for (const by of [1.3, 1.6]) put(boxGeo(.03, .03, WW), TM.chrome, cx + sd * (HW - .05), by, z);
      else put(new THREE.PlaneGeometry(WW, LINT - SILL), TM.darkGlass, cx + sd * (HW + .008), (SILL + LINT) / 2, z, 0, sd * Math.PI / 2, 0);
    }
  }
  // the roof, a flat barrel; inside, a ceiling with tube lights
  const Rr = 6, ph = Math.asin(HW / Rr);
  put(new THREE.CylinderGeometry(Rr, Rr, L, 20, 1, true, Math.PI - ph, 2 * ph), TM.roof, cx, TR.ROOF - Rr, zc, Math.PI / 2, 0, 0); // open ends: closed ones fill the gangway with a wedge
  if (inside) {
    put(tplane(2 * IW, L), TM.ceil, cx, CEIL, zc, Math.PI / 2);
    solid(cx, zc, 2 * HW, L, .3, CEIL, 'c-veh').mat = TM.ceil;
    for (let z = z0 + 1.6; z < z1 - 1; z += 3.2) for (const sx of [-.62, .62]) put(boxGeo(.09, .05, 1.2), TM.tube, cx + sx, CEIL - .03, z);
  }
  // the ends: open for the gangway between coaches, closed where the train ends
  for (const [ez, f] of [[z0, -1], [z1, 1]]) {
    const closed = (f < 0 && o.front) || (f > 0 && o.rear), zw = ez - f * .06;
    if (closed || !inside) {
      put(boxGeo(2 * HW, TOP + .45, .12), lv.skin, cx, (TOP - .45) / 2, zw); solidW(cx, zw, 2 * HW, .12, CEIL, 0);
      if (closed && inside) { put(boxGeo(1.0, 2.0, .03), lv.door, cx, 1.0, zw - f * .075); put(new THREE.PlaneGeometry(.5, .5), TM.dark, cx, 1.45, zw - f * .095, 0, f > 0 ? Math.PI : 0, 0); put(new THREE.PlaneGeometry(.9, .22), TM.smoke, cx, 2.25, zw - f * .07, 0, f > 0 ? Math.PI : 0, 0); }
      if (closed) for (const sx of [-.8, .8]) put(new THREE.CylinderGeometry(.14, .14, .4, 10), TM.chrome, cx + sx, -.1, ez + f * .2, Math.PI / 2, 0, 0);
    } else {
      for (const sx of [-1, 1]) { const w = HW - 1.1, x = cx + sx * (1.1 + w / 2); put(boxGeo(w, TOP + .45, .12), lv.skin, x, (TOP - .45) / 2, zw); solidW(x, zw, w, .12, CEIL, 0); }
      put(boxGeo(2.2, TOP - 2.1, .12), lv.skin, cx, (2.1 + TOP) / 2, zw); solidW(cx, zw, 2.2, .12, CEIL - 2.1, 2.1);
      put(boxGeo(2.2, .45, .12), lv.skin, cx, -.225, zw);
      if (inside) put(new THREE.PlaneGeometry(.9, .34), TM.coachNo[TR.ZC.indexOf(zc)] || TM.coachNo[0], cx, 2.36, zw - f * .07, 0, f > 0 ? Math.PI : 0, 0);
    }
  }
}
// the bellows between two coaches, and the plate riders step across on the roof
function trGangway(TM, cx, za, zb, inside) {
  const L = zb - za, zc = (za + zb) / 2;
  put(boxGeo(2.2, .26, L + .1), TM.plate, cx, -.13, zc);
  for (const sx of [-1, 1]) { put(boxGeo(.12, 2.3, L + .1), TM.rubber, cx + sx * 1.18, 1.15, zc); if (inside) solid(cx + sx * 1.18, zc, .12, L + .1, 2.3, 0, 'c-veh').mat = TM.rubber; }
  put(boxGeo(2.48, .12, L + .1), TM.rubber, cx, 2.36, zc);
  put(boxGeo(2.0, .06, L + .3), TM.plate, cx, TR.ROOF - .03, zc);
}
// a diesel hood unit leading the train, nose towards -z; its cab stands high over the coach roofs and stops anyone walking on
function trLoco(TM, cx, zEnd, num) {
  const X = vx(), L = 17, z1 = zEnd, z0 = zEnd - L, zc = (z0 + z1) / 2, B = TR.RAIL - .2;
  put(boxGeo(2.9, .3, L), X.trim, cx, B + 1.25, zc); put(boxGeo(2.3, .55, L - 1.4), X.under, cx, B + .82, zc);
  for (const bz of [z0 + 2.6, z1 - 2.6]) {
    put(boxGeo(2.1, .45, 3.2), X.hub, cx, B + .62, bz);
    for (const wz of [bz - 1.1, bz, bz + 1.1]) for (const wx of [-.56, .56]) put(new THREE.CylinderGeometry(.46, .46, .12, 16), TM.wheel, cx + wx, B + .46, wz, 0, 0, Math.PI / 2);
  }
  put(boxGeo(2.95, .3, .3), TM.edge, cx, B + 1.05, z0 - .1);
  put(boxGeo(2.4, 1.8, 2.3), TM.locoBody, cx, B + 2.3, z0 + 1.15); put(new THREE.PlaneGeometry(2.4, 1.8), TM.locoNose, cx, B + 2.3, z0 - .005, 0, Math.PI, 0);
  put(boxGeo(3.0, 3.6, 3.2), TM.locoBody, cx, B + 3.2, z0 + 3.9); put(boxGeo(3.1, .16, 3.4), TM.locoRoof, cx, B + 5.05, z0 + 3.9);
  put(boxGeo(2.6, 3.1, L - 5.6), TM.locoBody, cx, B + 2.95, z0 + 5.5 + (L - 5.6) / 2); put(boxGeo(2.4, .12, L - 5.6), TM.locoRoof, cx, B + 4.55, z0 + 5.5 + (L - 5.6) / 2);
  put(boxGeo(3.0, 2.2, 1.0), TM.locoBody, cx, B + 5.6, z1 - .7); // the high back: radiator housing over the coupling
  put(new THREE.CylinderGeometry(.22, .26, .6, 10), X.trim, cx, B + 4.85, zc);
  for (const sd of [-1, 1]) {
    put(new THREE.PlaneGeometry(L - 6, 1.2), TM.grille, cx + sd * 1.31, B + 3.1, z0 + 5.5 + (L - 5.6) / 2, 0, sd * Math.PI / 2, 0);
    put(new THREE.PlaneGeometry(1.2, .9), TM.darkGlass, cx + sd * 1.51, B + 4.1, z0 + 3.9, 0, sd * Math.PI / 2, 0);
    put(boxGeo(.02, .28, 3.2), TM.locoBand, cx + sd * 1.51, B + 3.0, z0 + 3.9);
    put(new THREE.PlaneGeometry(.8, .3), stationNum(num), cx + sd * 1.52, B + 2.5, z0 + 4.8, 0, sd * Math.PI / 2, 0);
  }
  for (const sx of [-.66, .66]) put(new THREE.PlaneGeometry(1.0, .8), TM.darkGlass, cx + sx, B + 4.1, z0 + 2.29, 0, Math.PI, 0);
  for (const sx of [-.75, .75]) put(new THREE.CylinderGeometry(.11, .11, .08, 12), vx().lamp, cx + sx, B + 1.9, z0 - .02, Math.PI / 2, 0, 0);
}
// a whole train on track x = cx: the loco and three coaches. side: where the other train runs (its windows get the glass)
function trTrain(TM, lv, cx, side, inside, panes, num) {
  trLoco(TM, cx, -TR.END - 1.25, num);
  TR.ZC.forEach((zc, i) => trCoach(TM, cx, zc, lv, { inside, glass: side, panes, front: i === 0, rear: i === 2 }));
  trGangway(TM, cx, -TR.END - 1.25, -TR.END, inside);
  for (let i = 0; i < 2; i++) trGangway(TM, cx, TR.ZC[i] + TR.L / 2, TR.ZC[i + 1] - TR.L / 2, inside);
  if (inside) {
    // the loco's back stops bullets, and the train's end
    solid(cx, -TR.END - 9, 3.2, 16, 4.5, 0, 'c-veh').mat = lv.skin;
  }
}
// what is inside a coach: benches along the walls (bodies can stand on them), racks, poles, fans, notices, luggage
function trInside(TM, cx, zc, lv, o, R) {
  const z0 = zc - TR.L / 2, z1 = zc + TR.L / 2, IW = TR.IW;
  put(tplane(2 * IW, TR.L), TM.floor, cx, .004, zc, -Math.PI / 2);
  // a chair coach (শোভন চেয়ার): rows of chairs, two a side, all facing the way the train runs, with the aisle down the middle.
  // Crouch in the legroom behind a row and its high back hides you from the front of the coach.
  for (let i = 0; i < TR_ROWS; i++) {
    const zr = trRowZ(zc, i);
    for (const sd of [-1, 1]) {
      if (o.ladder != null && sd === o.ladderSide && Math.abs(zr + .3 - o.ladder) < 1.1) continue;
      const xm = cx + sd * (TR.AISLE + IW) / 2;
      solid(xm, zr + .3, IW - TR.AISLE, .6, 1.12, 0, 'seat').mat = lv.seat; // one box for the pair: cushions and backs
      for (const k of [0, 1]) {
        const x = cx + sd * (TR.AISLE + .225 + k * .45);
        put(boxGeo(.38, .36, .34), TM.chairBase, x, .2, zr + .26);
        put(boxGeo(.42, .12, .48), lv.seat, x, .44, zr + .24);
        put(boxGeo(.42, .66, .09), lv.seat, x, .84, zr + .53, .1, 0, 0);
        put(boxGeo(.3, .16, .1), TM.towel, x, 1.06, zr + .56, .1, 0, 0);
      }
      for (const ax of [TR.AISLE + .01, TR.AISLE + .45]) put(boxGeo(.05, .05, .42), TM.chrome, cx + sd * ax, .62, zr + .26);
    }
  }
  for (const sd of [-1, 1]) {
    put(boxGeo(.36, .03, TR.L - 3.6), TM.chrome, cx + sd * (IW - .2), 1.98, zc);    // luggage racks along both walls
    put(new THREE.PlaneGeometry(1.4, .2), TM.ticket, cx + sd * (IW - .005), 2.25, zc + 3, 0, -sd * Math.PI / 2, 0);
  }
  for (const sx of [-.7, .7]) put(new THREE.CylinderGeometry(.02, .02, TR.L - 1, 6), TM.chrome, cx + sx, 2.25, zc, Math.PI / 2, 0, 0);
  // luggage on the racks and the floor: bags, a sack of rice, a tin trunk
  for (let i = 0; i < 7; i++) {
    const sd = R() < .5 ? -1 : 1, z = z0 + 2 + R() * (TR.L - 4), w = .3 + R() * .35;
    put(boxGeo(.3, .22 + R() * .15, w), pickR(R, TM.bundles), cx + sd * (IW - .2), 2.1, z);
  }
  for (let i = 1; i < TR_ROWS; i += 3) if (R() < .5) put(boxGeo(.4, .35, .4), R() < .5 ? TM.sack : pickR(R, TM.bundles), cx + (R() < .5 ? -1 : 1) * (IW - .3), .18, trRowZ(zc, i) - .35);
  // ceiling fans, each one mesh so it can spin
  if (!TM.fanGeo) {
    const parts = [new THREE.CylinderGeometry(.02, .02, .3, 6).translate(0, .16, 0), new THREE.CylinderGeometry(.09, .09, .08, 10)];
    for (let k = 0; k < 3; k++) { const a = k * 2.094, b = boxGeo(.5, .012, .1); b.rotateY(a); b.translate(Math.cos(a) * .28, -.02, -Math.sin(a) * .28); parts.push(b); }
    TM.fanGeo = mergeGeometries(parts.map(x => x.index ? x.toNonIndexed() : x));
  }
  for (const fz of [zc - 5.6, zc + 5.6]) {
    const g = new THREE.Mesh(TM.fanGeo, TM.fan); g.position.set(cx, TR.CEIL - .32 + PUT_Y, fz); g.rotation.y = R() * 6; g.castShadow = false;
    level.add(g); TRN.fans.push(g);
  }
  // the ladder up to the roof hatch
  if (o.ladder != null) {
    const lx = cx + o.ladderSide * (IW - .12);
    for (const sz of [-.24, .24]) put(boxGeo(.05, TR.CEIL, .05), TM.ladder, lx, TR.CEIL / 2, o.ladder + sz);
    for (let y = .3; y < TR.CEIL; y += .32) put(boxGeo(.04, .04, .5), TM.ladder, lx, y, o.ladder);
    put(boxGeo(.9, .04, .9), TM.hatch, cx + o.ladderSide * (IW - .55), TR.CEIL - .02, o.ladder);
    put(new THREE.PlaneGeometry(.7, .7), TM.dark, cx + o.ladderSide * (IW - .55), TR.CEIL - .045, o.ladder, Math.PI / 2, 0, 0);
  }
}
// on the roof: ventilators, riders' luggage tied down, the hatch. Every piece stands on one side so the bots can pass on the other
function trRoofTop(TM, cx, zc, R, hatchZ, bin, hs) {
  const z0 = zc - TR.L / 2, z1 = zc + TR.L / 2;
  const prop = (x, z, w, d, h, mat, m) => { put(boxGeo(w, h, d), mat, x, h / 2, z); const b = solid(x, z, w, d, h, 0, m); b.mat = mat; if (bin) bin.push(b); };
  let sd = R() < .5 ? -1 : 1;
  for (let z = z0 + 2.4; z < z1 - 2.2; z += 3.6 + R() * 2.2) {
    if (hatchZ != null && Math.abs(z - hatchZ) < 1.8) continue;
    const k = R(), x = cx + sd * .95;
    if (k < .34) { prop(x, z, .7, 1.5, .52, TM.ac, 'c-ac'); put(boxGeo(.5, .05, 1.1), TM.rubber, x, .55, z); }
    else if (k < .62) { prop(x, z, .72, .9, .62, TM.sack, 'sack'); put(boxGeo(.5, .3, .5), pickR(R, TM.bundles), x, .77, z + .1); }
    else if (k < .82) { const c = pickR(R, TM.bundles); prop(x, z, .7, 1.2, .82, c, 'sack'); for (const rz of [-.35, .35]) put(boxGeo(.74, .03, .04), TM.rubber, x, .6, z + rz); }
    else { prop(x, z, .62, .62, .95, TM.ac, 'c-tank'); put(new THREE.CylinderGeometry(.08, .08, .3, 8), TM.chrome, x, 1.1, z); }
    sd = -sd;
  }
  if (hatchZ != null) {
    const hx = cx + hs * (TR.IW - .55);
    put(boxGeo(.95, .08, .95), TM.hatch, hx, .04, hatchZ); put(new THREE.PlaneGeometry(.75, .75), TM.dark, hx, .085, hatchZ, -Math.PI / 2, 0, 0);
    put(boxGeo(.9, .9, .05), TM.hatch, hx, .5, hatchZ - .55, -.35, 0, 0);
  }
}
// bake whatever the build function puts into one group of merged meshes, apart from the level's own buckets
function trBake(fn) {
  const saved = [...buckets]; buckets.clear();
  fn();
  const g = new THREE.Group();
  for (const [mat, geos] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x)), mat);
    mesh.castShadow = !mat.transparent; mesh.receiveShadow = true; g.add(mesh); for (const x of geos) x.dispose();
  }
  buckets.clear(); for (const [k, v] of saved) buckets.set(k, v);
  return g;
}

export { TR, TRN, trBake, trCoach, trDeck, trInside, trLoco, trRoofTop, trRowZ, trTrain, trainMats };
