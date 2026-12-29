import '../temples/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, gauss, rand } from '../../core/util.js';
import { scene } from '../../core/renderer.js';
import { boxGeo } from '../../world/textures.js';
import { DECK, LIMPACT, Mesh, ROOF_DROP, SPAWN, baseY, buckets, level, levelId, seeded, solids } from '../builder.js';
import { BNF, ctex, stdc } from '../../world/dhakaTextures.js';
import { TR, TRN } from '../train/coach.js';
import { TRAIN_ID } from '../train/mission.js';
import { BRK, HOS, RAP, brkBreak, brkClear, brkDyn, brkFrags, brkImpact, brkKick, brkProp, brkTick, hosChair, hosClock, hosFan, hosMats, hosRagdoll, hosSpeaker, hosStandFan, hosTube } from '../hostage/kit.js';
import { LEVELS } from '../index.js';
import { N, OFF, freeAt, grid, rebuildGrid } from '../../ai/navgrid.js';
import { SFX } from '../street/metro.js';
import { burst, decals } from '../../fx/effects.js';
import { _tc, chunks, shotPower, spawnBit, surfCol } from '../../physics/debris.js';
import { spawnDust } from '../../fx/wind.js';
import { vehicles } from '../../physics/vehicles.js';
import { ENV_SRC, OIL, explodeOil } from '../depot/oil.js';
import { inSolid } from '../../world/grime.js';
import { kickFlyers } from '../../world/litter.js';
import { KC } from '../../cams/bulletCam.js';
import { G, P, bots } from '../../game/state.js';
import { civs, scareCivs } from '../../actors/civilians.js';
import { damage } from '../../game/combat.js';
import { SM } from '../../game/slowmo.js';

/* ==== NVIDIA PhysX on every map ====
   The hostage maps brought PhysX in (RAP / BRK above). This kit runs the same engine on every other map:
   - a dead fighter or bystander goes down as a rigid body, thrown away from whoever shot him (a blast throws him away from it);
   - each map is dressed with loose things that fit it (tea glasses and kettles on counters, clay pots and buckets against the
     walls, hanging bulbs and shop signs, ceiling fans in the train coaches, flower buckets at Shahbag ...). Bullets break them or
     knock them off, people walking into them kick them over, an oil blast throws them about, and the pieces tumble under PhysX;
   - shots landing near loose pieces knock them about.
   The props sit in their own list (PXS): bullets hit them, but they never change the nav grid, line of sight or anybody's
   movement, so every older map plays exactly as before. If neither PhysX nor Rapier can load, the built-in fallback runs. ---- */
const PXS = []; // the props' boxes: bullets hit them, nothing else sees them
const PXP = { blasts: [], deckKey: '', last: new WeakMap(), kick: false, slowT: -99 };
function pxpClear() { brkClear(); PXS.length = 0; PXP.blasts.length = 0; PXP.deckKey = ''; }
// a fitting built by brkProp, moved out of the solids into the props' list
function pxpSoft(p) {
  if (!p || !p.sol) return p;
  const i = solids.indexOf(p.sol); if (i >= 0) solids.splice(i, 1);
  p.sol.soft = true; PXS.push(p.sol); return p;
}
function pxpMats() {
  if (pxpMats.m) return pxpMats.m;
  const H = hosMats(), glow = (c, e) => { const m = stdc(c, { emissive: c, emissiveIntensity: e, roughness: .35 }); m.ei0 = e; return m; };
  const glass = (c, o = .55) => new THREE.MeshStandardMaterial({ color: c, roughness: .06, metalness: .1, transparent: true, opacity: o });
  const sign = (bg, fg, t) => new THREE.MeshStandardMaterial({ roughness: .55, map: ctex(256, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = `700 46px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 3);
    g.fillStyle = 'rgba(90,50,20,.25)'; for (let i = 0; i < 14; i++) g.fillRect(rand(0, w), rand(0, h), rand(2, 6), rand(8, 30));
  }) });
  const M = pxpMats.m = {
    H, alu: stdc(0xc4c7c9, { roughness: .32, metalness: .85 }), aluDark: stdc(0x8d9194, { roughness: .4, metalness: .8 }), clay: stdc(0xa4562e, { roughness: .9 }), clayDark: stdc(0x7d3e22, { roughness: .9 }),
    glass: glass(0xeaf4f0, .5), tea: glass(0xa8561c, .85), bottle: [glass(0x2f7a3a, .75), glass(0x6b3a12, .8), glass(0xdfe9ec, .5)], sweets: [0xe63a26, 0xf2c21c, 0x2c9b46, 0xf07c1c].map(c => stdc(c, { roughness: .5 })),
    pail: [0x1565c0, 0xc62828, 0x2e7d32, 0xf2b705, 0x6a1b9a].map(c => stdc(c, { roughness: .45 })), cone: stdc(0xf05a1a, { roughness: .55 }), coneBand: stdc(0xf4f4f0, { roughness: .4, emissive: 0x333333 }),
    gasRed: stdc(0xb3241f, { roughness: .45, metalness: .3 }), gasGreen: stdc(0x2f6b3b, { roughness: .45, metalness: .3 }), crateRed: stdc(0xc0302a, { roughness: .6 }), crateBlue: stdc(0x1d4fa0, { roughness: .6 }),
    bulb: glow(0xfff1c8, 2.4), wire: stdc(0x1a1a1a, { roughness: .7 }), banana: stdc(0xe8c43a, { roughness: .7 }), bananaG: stdc(0x9fb83a, { roughness: .7 }),
    marigold: stdc(0xf29a12, { roughness: .85 }), marigoldY: stdc(0xf5c518, { roughness: .85 }), rose: H.rose, leaf: H.leaf, white: H.white,
    bag: [0x3a3f46, 0x6b2b2b, 0x2a4a6e, 0x5b4a2e, 0x2f5b3a].map(c => stdc(c, { roughness: .8 })), jer: [0xf2c21c, 0x2f63c8, 0xd23a2a].map(c => stdc(c, { roughness: .5 })),
    tin: stdc(0x9aa3a8, { roughness: .4, metalness: .7 }), soil: stdc(0x4a3420, { roughness: 1 }),
    signs: [['#c62828', '#fff4d6', 'চা স্টল'], ['#1d4fa0', '#ffffff', 'টেলিকম'], ['#2e7d32', '#ffffff', 'ফার্মেসি'], ['#f2b705', '#2a1a0a', 'মিষ্টি ঘর'], ['#ffffff', '#c62828', 'হোটেল'],
      ['#6a1b9a', '#ffffff', 'স্টোর'], ['#e8602c', '#ffffff', 'ফ্লেক্সিলোড'], ['#0f6e6e', '#ffffff', 'টেইলার্স']].map(([b, f, t]) => sign(b, f, t)),
  };
  return M;
}
/* ---- the props: each built round its own centre, front toward +z, standing on y (the surface under it) ---- */
const PXK = {
  // a tray of tea glasses on a counter: they shatter
  glasses(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(boxGeo(.34, .015, .24), M.alu, 0, -.065, 0));
    for (let i = 0; i < 5; i++) { const gx = -.11 + (i % 3) * .11, gz = i < 3 ? -.05 : .06; g.add(Mesh(new THREE.CylinderGeometry(.03, .025, .1, 8, 1, true), M.glass, gx, -.005, gz)); g.add(Mesh(new THREE.CylinderGeometry(.027, .024, .06, 8), M.tea, gx, -.025, gz)); }
    return brkProp(g, { x, y: y + .075, z, ry, kind: 'glass', hp: .3, mass: .8, size: [.34, .15, .24], frag: { n: 9, mats: [M.glass, M.glass, M.tea, M.alu], s: .05, spread: 1.5 }, glass: true, m: 'c-fit', shadow: false });
  },
  // an aluminium kettle: knocked off, it clangs
  kettle(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(new THREE.SphereGeometry(.12, 12, 8, 0, 6.283, .5, 2.2), M.alu, 0, -.02, 0)); g.add(Mesh(new THREE.CylinderGeometry(.08, .11, .05, 12), M.aluDark, 0, .08, 0));
    const sp = new THREE.CylinderGeometry(.012, .025, .16, 6); sp.rotateZ(-.9); g.add(Mesh(sp, M.alu, .14, .02, 0)); g.add(Mesh(new THREE.TorusGeometry(.08, .01, 4, 12, Math.PI), M.aluDark, 0, .1, 0));
    return brkProp(g, { x, y: y + .12, z, ry, kind: 'kettle', hp: .5, mass: 1.2, size: [.3, .24, .24], metal: true, m: 'c-fit', shadow: false });
  },
  // soft drink bottles: they burst
  bottles(M, x, y, z, ry) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const b = M.bottle[i % 3], bx = -.07 + i * .07; g.add(Mesh(new THREE.CylinderGeometry(.03, .03, .17, 8), b, bx, -.03, 0)); g.add(Mesh(new THREE.CylinderGeometry(.011, .026, .08, 8), b, bx, .095, 0)); }
    return brkProp(g, { x, y: y + .14, z, ry, kind: 'bottle', hp: .3, mass: 1, size: [.22, .28, .08], frag: { n: 9, mats: M.bottle, s: .05, spread: 1.4 }, glass: true, m: 'c-fit', shadow: false });
  },
  // a glass jar of sweets
  jar(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.1, .1, .24, 12, 1, true), M.glass, 0, 0, 0)); g.add(Mesh(new THREE.CylinderGeometry(.08, .08, .04, 12), M.H.red, 0, .14, 0));
    for (let i = 0; i < 9; i++) g.add(Mesh(new THREE.SphereGeometry(.025, 6, 4), M.sweets[i % 4], gauss() * .04, -.08 + (i / 9) * .12, gauss() * .04));
    return brkProp(g, { x, y: y + .13, z, ry, kind: 'jar', hp: .3, mass: 1.4, size: [.2, .26, .2], frag: { n: 12, mats: [M.glass, M.glass].concat(M.sweets), s: .05, spread: 1.6 }, glass: true, m: 'c-fit', shadow: false });
  },
  // a clay water pot (kolshi) on the ground: it bursts into shards
  kolshi(M, x, y, z, ry) {
    const g = new THREE.Group(), pts = [[.02, -.24], [.12, -.22], [.2, -.12], [.22, 0], [.18, .1], [.09, .16], [.07, .21], [.1, .25]].map(([a, b]) => new THREE.Vector2(a, b));
    g.add(Mesh(new THREE.LatheGeometry(pts, 14), M.clay, 0, 0, 0)); g.add(Mesh(new THREE.TorusGeometry(.2, .012, 4, 18), M.clayDark, 0, .02, 0, Math.PI / 2));
    return brkProp(g, { x, y: y + .25, z, ry, kind: 'pot', hp: .5, mass: 6, size: [.44, .5, .44], frag: { n: 12, mats: [M.clay, M.clay, M.clayDark], s: .12, spread: 1.8 }, m: 'crate' });
  },
  // a plastic bucket (balti) with a handle
  bucket(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = M.pail[k % M.pail.length];
    g.add(Mesh(new THREE.CylinderGeometry(.16, .12, .3, 12, 1, true), c, 0, 0, 0)); g.add(Mesh(new THREE.CircleGeometry(.12, 12), c, 0, -.149, 0, -Math.PI / 2)); g.add(Mesh(new THREE.TorusGeometry(.16, .008, 4, 16, Math.PI), M.H.iron, 0, .15, 0));
    return brkProp(g, { x, y: y + .15, z, ry, kind: 'bucket', hp: .8, mass: 1.5, size: [.32, .3, .32], m: 'crate' });
  },
  // an aluminium cooking pot (handi) on its side or upright
  handi(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(new THREE.SphereGeometry(.17, 12, 8, 0, 6.283, .9, 2.24), M.alu, 0, .04, 0)); g.add(Mesh(new THREE.TorusGeometry(.13, .012, 4, 16), M.aluDark, 0, .12, 0, Math.PI / 2));
    return brkProp(g, { x, y: y + .12, z, ry, kind: 'handi', hp: .6, mass: 1.6, size: [.34, .24, .34], metal: true, m: 'c-fit' });
  },
  chair(M, x, y, z, ry, k = 0) { return hosChair(M.H, x, z, ry, k, y); },
  // a traffic cone
  cone(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(boxGeo(.36, .03, .36), M.cone, 0, -.3, 0)); g.add(Mesh(new THREE.CylinderGeometry(.03, .15, .56, 12), M.cone, 0, -.01, 0)); g.add(Mesh(new THREE.CylinderGeometry(.075, .1, .1, 12, 1, true), M.coneBand, 0, .06, 0));
    return brkProp(g, { x, y: y + .31, z, ry, kind: 'cone', hp: .6, mass: 1.2, size: [.36, .62, .36], m: 'crate' });
  },
  // a gas cylinder: heavy, rings when hit, rolls when knocked down
  gas(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = k % 2 ? M.gasGreen : M.gasRed;
    g.add(Mesh(new THREE.CylinderGeometry(.15, .15, .62, 14), c, 0, -.04, 0)); g.add(Mesh(new THREE.SphereGeometry(.15, 14, 6, 0, 6.283, 0, 1.4), c, 0, .27, 0)); g.add(Mesh(new THREE.CylinderGeometry(.04, .05, .1, 8), M.alu, 0, .43, 0));
    return brkProp(g, { x, y: y + .4, z, ry, kind: 'gas', hp: 2.2, mass: 16, size: [.3, .8, .3], metal: true, m: 'c-fit' });
  },
  // a plastic crate of bottles: the bottles burst out of it
  crateBottles(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = k % 2 ? M.crateBlue : M.crateRed;
    g.add(Mesh(boxGeo(.46, .26, .34), c, 0, -.04, 0));
    for (let i = 0; i < 6; i++) g.add(Mesh(new THREE.CylinderGeometry(.03, .03, .2, 8), M.bottle[i % 2], -.15 + (i % 3) * .15, .14, i < 3 ? -.08 : .08));
    return brkProp(g, { x, y: y + .17, z, ry, kind: 'crate', hp: .8, mass: 5, size: [.46, .34, .34], frag: { n: 12, mats: [c, c].concat(M.bottle), s: .1, spread: 1.6 }, glass: true, m: 'crate' });
  },
  // a jerrycan
  jerry(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = M.jer[k % M.jer.length]; g.add(Mesh(boxGeo(.3, .38, .14), c, 0, -.02, 0)); g.add(Mesh(new THREE.CylinderGeometry(.03, .03, .07, 8), c, .1, .2, 0)); g.add(Mesh(boxGeo(.12, .03, .04), c, -.05, .19, 0));
    return brkProp(g, { x, y: y + .2, z, ry, kind: 'jerry', hp: 1, mass: 3, size: [.3, .4, .14], m: 'crate' });
  },
  // a clay pot with a plant (rooftops)
  plant(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.2, .14, .3, 12), M.clay, 0, -.15, 0)); g.add(Mesh(new THREE.CylinderGeometry(.18, .18, .02, 12), M.soil, 0, .0, 0));
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.11, 6, 5), M.leaf, Math.cos(a) * .1, .14 + (i % 3) * .07, Math.sin(a) * .1)); }
    return brkProp(g, { x, y: y + .3, z, ry, kind: 'plant', hp: .6, mass: 5, size: [.4, .6, .4], frag: { n: 12, mats: [M.clay, M.clay, M.soil, M.leaf, M.leaf], s: .1, spread: 1.8 }, m: 'crate' });
  },
  // a bucket of marigolds and roses (Shahbag's flower stalls)
  flowers(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = M.pail[k % M.pail.length]; g.add(Mesh(new THREE.CylinderGeometry(.17, .13, .3, 12), c, 0, -.15, 0));
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .04 + (i % 4) * .035; g.add(Mesh(new THREE.SphereGeometry(.05, 6, 5), i % 3 === 0 ? M.rose : i % 2 ? M.marigold : M.marigoldY, Math.cos(a) * r, .05 + (i % 3) * .05, Math.sin(a) * r)); }
    g.add(Mesh(new THREE.SphereGeometry(.07, 5, 4), M.leaf, .1, .0, .05)); g.add(Mesh(new THREE.SphereGeometry(.07, 5, 4), M.leaf, -.08, .0, -.08));
    return brkProp(g, { x, y: y + .3, z, ry, kind: 'flowers', hp: .6, mass: 3, size: [.36, .6, .36], frag: { n: 14, mats: [c, M.marigold, M.marigoldY, M.rose, M.leaf], s: .08, spread: 2.4 }, m: 'crate' });
  },
  // a suitcase or a travel bag
  bag(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(), c = M.bag[k % M.bag.length], big = k % 2;
    if (big) { g.add(Mesh(boxGeo(.46, .32, .18), c, 0, 0, 0)); g.add(Mesh(boxGeo(.14, .03, .03), M.H.blackP, 0, .18, 0)); }
    else { g.add(Mesh(new THREE.CylinderGeometry(.13, .13, .42, 10), c, 0, 0, 0, 0, 0, Math.PI / 2)); g.add(Mesh(new THREE.TorusGeometry(.08, .012, 4, 10, Math.PI), M.H.blackP, 0, .12, 0)); }
    return brkProp(g, { x, y: y + (big ? .16 : .13), z, ry, kind: 'bag', hp: 1.2, mass: big ? 7 : 4, size: [.46, big ? .32 : .26, big ? .18 : .26], m: 'crate' });
  },
  // a shop sign on the wall: shot loose it hangs, then drops
  sign(M, x, y, z, ry, k = 0) {
    const g = new THREE.Group(); g.add(Mesh(boxGeo(1.3, .5, .04), M.tin, 0, 0, 0)); g.add(Mesh(new THREE.PlaneGeometry(1.24, .44), M.signs[k % M.signs.length], 0, 0, .021));
    return brkProp(g, { x, y, z, ry, kind: 'sign', hp: 1.6, hang: true, mass: 4, size: [1.3, .5, .06], metal: true, m: 'c-fit', shadow: false, name: 'সাইনবোর্ড' });
  },
  // a bare bulb on a bracket: shot down, it pops when it lands
  bulb(M, x, y, z, ry) {
    const g = new THREE.Group(), b = M.bulb.clone(); b.ei0 = M.bulb.ei0;
    g.add(Mesh(boxGeo(.03, .03, .32), M.wire, 0, .12, -.04)); g.add(Mesh(new THREE.CylinderGeometry(.006, .006, .14, 4), M.wire, 0, .05, .1));
    g.add(Mesh(new THREE.CylinderGeometry(.022, .022, .04, 8), M.H.iron, 0, -.03, .1)); g.add(Mesh(new THREE.SphereGeometry(.05, 10, 8), b, 0, -.08, .1));
    return brkProp(g, { x, y, z, ry, kind: 'bulb', hp: .3, hang: true, mass: .4, size: [.12, .3, .34], glass: true, bulbs: b, m: 'c-fit', shadow: false });
  },
  // a bunch of bananas hung outside a tea stall
  banana(M, x, y, z, ry) {
    const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.006, .006, .3, 4), M.wire, 0, .2, 0)); g.add(Mesh(new THREE.CylinderGeometry(.025, .025, .5, 6), M.bananaG, 0, -.15, 0));
    for (let i = 0; i < 16; i++) { const a = i * 1.7, h = -.05 - (i % 5) * .08, s = new THREE.CylinderGeometry(.02, .028, .2, 6); s.rotateZ(-.6); const m = Mesh(s, i % 4 ? M.banana : M.bananaG, Math.cos(a) * .08, h, Math.sin(a) * .08); m.rotation.y = -a; g.add(m); }
    return brkProp(g, { x, y, z, ry, kind: 'banana', hp: .8, hang: true, mass: 3, size: [.3, .8, .3], m: 'crate', shadow: false });
  },
  tube(M, x, y, z, ry) { return hosTube(M.H, x, y, z, ry, 0); },
  clock(M, x, y, z, ry) { return hosClock(M.H, x, y, z, ry); },
  speaker(M, x, y, z, ry) { return hosSpeaker(M.H, x, y, z, ry); },
  fan(M, x, y, z, ry) { return hosFan(M.H, x, y, z, 11, .25); },
  standfan(M, x, y, z, ry) { return hosStandFan(M.H, x, z, ry, y); },
};
// thing: [kind, sub-index]; picks round-robin from a level's list
const PXP_CFG = {
  tutorial: { seed: 5, tops: ['crate', 'barrier'], nTop: 5, top: ['bottles', 'bottles', 'jar', 'kettle'], nGround: 6, ground: ['bucket', 'chair', 'crateBottles', 'cone'], nWall: 4, wall: ['bulb', 'tube'] },
  yard: { seed: 11, tops: ['crate', 'barrier'], nTop: 10, top: ['bottles', 'glasses', 'kettle', 'bottles', 'jar'], nGround: 16, ground: ['gas', 'bucket', 'chair', 'crateBottles', 'cone', 'jerry', 'kolshi'], nWall: 12, wall: ['bulb', 'tube', 'sign', 'bulb', 'clock'] },
  slum: { seed: 23, tops: ['c-drum', 'c-pump', 'wall'], nTop: 10, top: ['glasses', 'kettle', 'jar', 'handi', 'bottles'], nGround: 20, ground: ['kolshi', 'bucket', 'handi', 'kolshi', 'chair', 'gas', 'jerry'], nWall: 16, wall: ['bulb', 'banana', 'sign', 'bulb', 'bulb'] },
  street: { seed: 37, tops: ['wall', 'barrier', 'c-drum'], nTop: 10, top: ['glasses', 'kettle', 'jar', 'bottles'], nGround: 18, ground: ['chair', 'crateBottles', 'bucket', 'kolshi', 'cone', 'chair', 'gas'], nWall: 16, wall: ['sign', 'bulb', 'banana', 'tube', 'sign'] },
  station: { seed: 43, tops: ['crate', 'sack', 'c-trunk', 'barrier', 'c-drum', 'wall'], nTop: 12, top: ['bag', 'glasses', 'kettle', 'bag', 'bottles', 'jar'], nGround: 18, ground: ['bag', 'chair', 'bucket', 'kolshi', 'crateBottles', 'bag', 'standfan'], nWall: 16, wall: ['tube', 'clock', 'speaker', 'sign', 'tube'] },
  roof: { seed: 59, tops: ['sack', 'c-ac', 'wall'], nTop: 8, top: ['bottles', 'kettle', 'glasses', 'handi'], nGround: 18, ground: ['plant', 'bucket', 'chair', 'kolshi', 'plant', 'jerry'], nWall: 4, wall: ['bulb'] },
  depot: { seed: 67, tops: ['crate', 'c-drum', 'barrier', 'tyre'], nTop: 12, top: ['bottles', 'kettle', 'jar', 'glasses'], nGround: 18, ground: ['gas', 'jerry', 'cone', 'bucket', 'crateBottles', 'chair', 'gas'], nWall: 12, wallM: ['wall', 'c-cont'], wall: ['bulb', 'tube', 'bulb', 'sign'] },
  gulshan: { seed: 103, tops: ['barrier', 'wall'], nTop: 10, top: ['bottles', 'glasses', 'jar', 'kettle'], nGround: 16, ground: ['cone', 'crateBottles', 'chair', 'bucket', 'cone', 'flowers'], nWall: 14, wall: ['sign', 'tube', 'clock', 'sign'] },
  shahbag: { seed: 113, tops: ['barrier', 'wall', 'c-tin'], nTop: 12, top: ['glasses', 'kettle', 'bottles', 'jar'], nGround: 22, ground: ['flowers', 'flowers', 'bucket', 'chair', 'kolshi', 'flowers', 'crateBottles'], nWall: 12, wall: ['speaker', 'bulb', 'sign', 'tube'] },
  train: { seed: 89, tops: ['seat'], nTop: 22, top: ['bag', 'bag', 'bottles', 'kettle', 'bag'], nGround: 0, nWall: 0, fans: true },
};
PXP_CFG.bomb = PXP_CFG.train;
// the pagoda yard and hall: offerings, lamps' oil pots, tea things; nothing hung on holy walls
PXP_CFG.pagoda = { seed: 131, tops: ['crate', 'wall'], nTop: 6, top: ['kettle', 'glasses', 'jar'], nGround: 16, ground: ['flowers', 'kolshi', 'plant', 'bucket', 'flowers', 'handi', 'chair'], nWall: 6, wall: ['bulb'] };
// the mosque yard and hall: flower pots, water pots, buckets and chairs; nothing hung on the qibla wall (nomark)
PXP_CFG.mosque = { seed: 137, tops: ['crate'], nTop: 4, top: ['kettle', 'glasses'], nGround: 18, ground: ['flowers', 'kolshi', 'plant', 'bucket', 'flowers', 'chair', 'kolshi'], nWall: 6, wall: ['bulb'] };
// the church yard and hall: flower pots, water pots, buckets, chairs and bulbs; nothing on the altar's walls (nomark)
PXP_CFG.church = { seed: 127, tops: ['crate', 'c-bench'], nTop: 4, top: ['kettle', 'glasses'], nGround: 16, ground: ['flowers', 'plant', 'bucket', 'chair', 'kolshi', 'flowers'], nWall: 6, wall: ['bulb'] };
// the Dhakeshwari court and hall: flower pots, water pots, buckets, chairs, kettles and tea glasses at the stalls; nothing on holy walls (nomark)
PXP_CFG.dhakeshwari = { seed: 151, tops: ['crate'], nTop: 8, top: ['kettle', 'glasses', 'jar', 'bottles'], nGround: 20, ground: ['flowers', 'kolshi', 'plant', 'bucket', 'flowers', 'chair', 'kolshi', 'handi'], nWall: 8, wall: ['bulb', 'tube'] };
// dress the map just built: on counters and crates, against the walls on the ground, and up on the walls
function pxpDress(id) {
  const C = PXP_CFG[id]; if (!C || (LEVELS[id].hostage && !PXD_HOST[id])) return;
  if (TRAIN_ID[id] && TRN.mode === 'roof') return; // on the roofs the wind has had everything
  const M = pxpMats(), R = seeded(C.seed * 7919 + 13), pick = (a, i) => a[i % a.length];
  const used = [], room = (x, z, r) => used.every(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 > (r + q) ** 2);
  const spots = [SPAWN.p].concat(SPAWN.a || [], SPAWN.b || []), clearOfSpawn = (x, z) => spots.every(s => s && (s[0] - x) ** 2 + (s[1] - z) ** 2 > 6.25);
  const inMap = (x, z) => Math.abs(x) < 35.5 && Math.abs(z) < 35.5 && (!DECK || DECK(x, z));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const trainA = TRAIN_ID[id] ? (x => Math.abs(x - TRN.xa) < TR.HW + .1) : () => true;
  let k = 0;
  // on counters, crates, drums and seats
  const tops = shuffle(solids.filter(b => C.tops.includes(b.m) && !b.veh && !b.ghost && !b.brk && !b.tgt && b.min.y < .1 && b.max.y > .5 && b.max.y < 1.35
    && b.max.x - b.min.x > .42 && b.max.z - b.min.z > .42 && inMap((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2) && trainA((b.min.x + b.max.x) / 2)));
  for (const b of tops) {
    if (k >= C.nTop) break;
    const x = b.min.x + .2 + R() * Math.max(0, b.max.x - b.min.x - .4), z = b.min.z + .2 + R() * Math.max(0, b.max.z - b.min.z - .4);
    if (!room(x, z, .5) || !clearOfSpawn(x, z)) continue;
    const kind = pick(C.top, k); pxpSoft(PXK[kind](M, x, b.max.y, z, R() * 6.283, k)); used.push([x, z, .3]); k++;
  }
  // on the ground, tucked against walls (free cells next to a blocked one)
  if (C.nGround) {
    const cells = [];
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      if (grid[j * N + i]) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[(j + dj) * N + i + di]) { cells.push([i - OFF + .5 + di * .32, j - OFF + .5 + dj * .32, Math.atan2(-di, -dj)]); break; }
    }
    shuffle(cells); let n = 0;
    for (const [x, z, ry] of cells) {
      if (n >= C.nGround) break;
      if (!inMap(x, z) || inSolid(x, z, .3) || baseY(x, z) > .02 || !room(x, z, 1.6) || !clearOfSpawn(x, z)) continue;
      const kind = pick(C.ground, n); pxpSoft(PXK[kind](M, x, 0, z, ry + (R() - .5) * .8, n)); used.push([x, z, .4]); n++;
    }
  }
  // up on the walls, facing open floor
  if (C.nWall) {
    const wm = C.wallM || ['wall', 'c-tin'], faces = [];
    for (const b of solids) {
      if (!wm.includes(b.m) || b.veh || b.ghost || b.brk || b.nomark || b.min.y > .1 || b.max.y < 2.7) continue;
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      for (const [nx, nz, L] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
        if (L < 1.6) continue;
        for (let s = .8; s < L - .7; s += 2.2) {
          const x = nx ? (nx > 0 ? b.max.x : b.min.x) : b.min.x + s, z = nz ? (nz > 0 ? b.max.z : b.min.z) : b.min.z + s;
          faces.push([x, z, nx, nz, Math.min(2.8, b.max.y - .35)]);
        }
      }
    }
    shuffle(faces); let n = 0;
    for (const [x, z, nx, nz, top] of faces) {
      if (n >= C.nWall) break;
      const ox = x + nx * 1, oz = z + nz * 1;
      if (!inMap(ox, oz) || !freeAt(ox, oz) || inSolid(x + nx * .25, z + nz * .25, .02) || !room(x, z, 2.4)) continue;
      const kind = pick(C.wall, n), ry = Math.atan2(nx, nz), y = kind === 'sign' ? top : kind === 'banana' ? top - .5 : top - .15, off = kind === 'sign' ? .035 : kind === 'clock' ? .06 : kind === 'speaker' ? .3 : kind === 'bulb' ? .17 : kind === 'banana' ? .3 : .08;
      pxpSoft(PXK[kind](M, x + nx * off, y, z + nz * off, ry, n)); used.push([x, z, .6]); n++;
    }
  }
  // the train's coaches: ceiling fans down the aisle of train A
  if (C.fans) for (const b of solids) {
    if (b.m !== 'c-veh' || b.min.y < 2.2 || b.min.y > 3.2 || b.max.z - b.min.z < 6 || !trainA((b.min.x + b.max.x) / 2) || b.max.x - b.min.x < 1.5) continue;
    for (let zz = b.min.z + 2.4; zz < b.max.z - 2; zz += 4.6) pxpSoft(PXK.fan(M, (b.min.x + b.max.x) / 2, b.min.y - .3, zz, 0));
  }
}
// people walk into the things on the floor and kick them over
const _pk = V();
function pxpKick(dt) {
  if (!PXS.length) return;
  const walkers = [P]; for (const b of bots) if (b.alive && !b.benched) walkers.push(b); for (const c of civs) if (c.alive && c.root.visible) walkers.push(c);
  for (let i = PXS.length - 1; i >= 0; i--) {
    const s = PXS[i], p = s.brk; if (!p || p.state === 2 || p.hang || s.min.y > .6) continue;
    const cx = (s.min.x + s.max.x) / 2, cz = (s.min.z + s.max.z) / 2, r = Math.max(s.max.x - s.min.x, s.max.z - s.min.z) / 2 + .3;
    for (const a of walkers) {
      if (a.alive === false || Math.abs(a.pos.y - s.min.y) > .7) continue;
      const dx = cx - a.pos.x, dz = cz - a.pos.z; if (dx * dx + dz * dz > r * r) continue;
      const lp = PXP.last.get(a), mv = a.isPlayer ? Math.hypot(a.vel.x, a.vel.z) : lp && dt > 0 ? Math.hypot(a.pos.x - lp.x, a.pos.z - lp.z) / dt : 0;
      if (mv < .5) continue;
      _pk.set(dx, 0, dz).normalize(); if (a.isPlayer) _pk.addScaledVector(V(a.vel.x, 0, a.vel.z).normalize(), .8).normalize();
      p.hp = 0; PXP.kick = true; brkBreak(p, V(cx, s.min.y + .2, cz), _pk.clone(), clamp(mv * .35, .6, 1.6)); PXP.kick = false; break;
    }
  }
  for (const a of walkers) { const lp = PXP.last.get(a); if (lp) lp.copy(a.pos); else PXP.last.set(a, a.pos.clone()); }
}
// a round that hits a prop: dust or sparks, then the prop takes it
function pxpImpact(hit, dir, w, src) {
  const pw = shotPower(w), p = hit.box.brk;
  burst(hit.p, 3, p && p.metal ? 'spark' : 'dust', hit.n, 2);
  brkImpact(hit, dir, w, src); brkKick(hit.p, dir || hit.n.clone().negate(), pw); kickFlyers(hit.p, pw); scareCivs(hit.p, 7);
  if (LIMPACT) LIMPACT(hit, dir, w, src);
}
// Saimon: when something is destroyed it bursts apart in slow motion. A shot or a blast that breaks a fitting, on any map
// (the hostage halls too), drops the world into a short slow motion while it flies apart; at most once every 2.5 s so a
// firefight doesn't crawl, never over a deeper slow motion (a blast, a breach, a dive) and never for a prop kicked by walking
function pxSlow(p, at) {
  if (!at) return;
  const g = p && p.g; let col = null; if (g) g.traverse(c => { if (!col && c.isMesh && c.material && c.material.color) col = c.material.color; });
  if (!p.frag && !p.hang) { // a whole thing knocked flying throws a few splinters too
    for (let i = 0; i < 7; i++) spawnBit(chunks, at, V(gauss() * 1.8, rand(1, 3.2), gauss() * 1.8), rand(.025, .06), rand(.015, .03), rand(.03, .08), _tc.copy(col || _tc.setHex(0x8a8a8a)).multiplyScalar(rand(.7, 1)), rand(6, 10), null);
    burst(at, 5, 'dust', V(0, 1, 0), 1.6);
  }
  if (PXP.kick || G.mode !== 'play' || KC.on || SM.t > 0 || G.time - PXP.slowT < 2.5) return;
  PXP.slowT = G.time; SM.dur = 1.1; SM.lo = .3; SM.t = SM.dur;
}
// a blast (an oil drum going up): standing props go over, loose pieces and bodies are thrown away from it
function pxBlast(at, r, pw) {
  pxdBlast(at, r, pw);
  PXP.blasts.push({ at: at.clone(), r, pw, t: G.time });
  for (const s of PXS.slice()) {
    const p = s.brk; if (!p || p.state === 2) continue;
    const c = V((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2), d = c.distanceTo(at); if (d > r) continue;
    p.hp = 0; brkBreak(p, c, c.clone().sub(at).normalize(), pw * (1 - d / r) + .5);
  }
  for (const p of BRK.list) {
    if (p.state === 2 || !p.sol || p.kind === 'pew' || p.kind === 'rail') continue;
    const c = p.g.position, d = c.distanceTo(at); if (d > r * .7) continue;
    p.hp = 0; brkBreak(p, c.clone(), c.clone().sub(at).normalize(), pw * (1 - d / r) + .5);
  }
  for (const d of BRK.dyn) {
    const dd = d.o.position.distanceTo(at); if (dd > r || !d.body) continue;
    const k = Math.min(pw * (1 - dd / r), d.heavy ? 2.5 : 1e9) * d.mass, dir = d.o.position.clone().sub(at).normalize();
    d.body.applyImpulse({ x: dir.x * k, y: (Math.abs(dir.y) + .6) * k, z: dir.z * k }, true);
  }
}
// a fresh body caught by a blast flies away from it
function pxBlastBody(b) {
  const d = b.rdD; if (!d || !d.body) return;
  for (const B of PXP.blasts) {
    if (G.time - B.t > .4) continue;
    const dd = Math.hypot(b.pos.x - B.at.x, b.pos.z - B.at.z); if (dd > B.r) continue;
    const dir = V(b.pos.x - B.at.x, 0, b.pos.z - B.at.z).normalize(), k = B.pw * (1 - dd / B.r) * d.mass * .8;
    d.body.applyImpulse({ x: dir.x * k, y: k * .7, z: dir.z * k }, true);
  }
}
function pxpRagdoll(b) { hosRagdoll(b); if (b.rdD) pxBlastBody(b); }
// once a frame, every map: the bodies, the props, PhysX itself
function pxpTick(dt) {
  const L = LEVELS[levelId]; if (!L) return;
  if (PXP.blasts.length && G.time - PXP.blasts[0].t > 1) PXP.blasts.shift();
  // the deck moves on the train (train B slides in) and roofs have no ground: rebuild PhysX's fixed world when it changes
  if (DECK) { const DR = L.deckRects || [], key = DR.map(r => r.map(v => v.toFixed(1)).join(',')).join('|') + (TRAIN_ID[levelId] ? '/' + TRN.mode + (+TRN.xb).toFixed(1) : ''); if (key !== PXP.deckKey) { PXP.deckKey = key; BRK.gen++; } }
  else if (TRAIN_ID[levelId]) { const key = TRN.mode + (+TRN.xb).toFixed(1); if (key !== PXP.deckKey) { PXP.deckKey = key; BRK.gen++; } }
  const hos = L.hostage && HOS.on;
  if (!hos) {
    for (const b of bots) { if (b.wasAlive && !b.alive && !b.benched && b.root.visible && !b.caught) pxpRagdoll(b); b.wasAlive = b.alive; }
    if (!L.hostage) for (const c of civs) { if (c.wasAlive && !c.alive && c.root.visible) pxpRagdoll(c); c.wasAlive = c.alive; }
  }
  if (!L.hostage) brkTick(dt); // the hostage maps step it in their own tick
  pxdTick(dt);
  if (dt > 0) pxpKick(dt);
}
// the ground PhysX stands on: the floor, or on the roofs and the trains only the decks (with the street far below)
function pxpGround(fix) {
  const L = LEVELS[levelId];
  if (!DECK) { fix(90, .5, 90, 0, -.5, 0, .85); return; }
  for (const [x0, z0, x1, z1] of L.deckRects || []) fix((x1 - x0) / 2, .5, (z1 - z0) / 2, (x0 + x1) / 2, -.5, (z0 + z1) / 2, .85);
  fix(90, .5, 90, 0, ROOF_DROP - .5, 0, .85);
}

/* ---- everything physical (Saimon, 2026-12-27: "Yes, everything"). Beyond the props above, the map's own cover goes to PhysX:
   crates, sandbags, road barriers, benches, short low walls and small tin sheets burst into pieces once shot enough; barrels,
   trunks, tyres and AC units tumble away at the first hit; parked cars, CNGs, buses and trucks blow up after heavy fire (the oil
   blast's fire and shock wave, so the cars beside them can go too) and flip as rigid bodies, then lie as burnt wrecks that are
   cover again. Rickshaws are knocked flying without a fire. When cover goes, the nav grid is rebuilt, so the bots route through
   the gap and see through it. Kept fixed, because the maps and the bots need them: floors, buildings and tall walls, tin shacks,
   shipping containers, the train coaches, the map's edges, the hostage halls' structure and every holy part. Each round puts
   everything back. ---- */
const PXD = { id: '', list: [], wrecks: [], gridT: 0 };
// hostage maps that join in (Saimon, 2026-12-27: "add it in pagoda level"); their holy parts stay fixed (nomark)
const PXD_HOST = { pagoda: 1, mosque: 1, church: 1, dhakeshwari: 1 }; // চেতনা joined 2026-12-29 (Saimon: "add nvidia physx")
function pxdOn(id) { const L = LEVELS[id]; return !!L && !TRAIN_ID[id] && (!L.hostage || !!PXD_HOST[id]); }
const PXD_RULES = [
  // [material, kind, max height, max length, hp]
  ['crate', 'break', 1.7, 2.6, 5], ['sack', 'break', 1.6, 4, 7], ['barrier', 'break', 1.6, 6.5, 9], ['c-bench', 'break', 1.2, 4.4, 6],
  ['wall', 'break', 1.6, 6.5, 11], ['c-tin', 'break', 1.6, 2.4, 4],
  ['c-drum', 'roll', 1.6, 1.6, 0, 70], ['c-trunk', 'roll', 1.2, 1.8, 0, 30], ['tyre', 'roll', 1.2, 1.2, 0, 25], ['c-ac', 'roll', 1.2, 1.2, 0, 45],
];
function pxdRule(b) {
  if (b.veh || b.ghost || b.brk || b.tgt || b.nomark || b.oil || b.soft || b.min.y > .1) return null;
  const h = b.max.y - b.min.y, L = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), T = Math.min(b.max.x - b.min.x, b.max.z - b.min.z);
  if (b.m === 'crate' && T < .45) return null; // stair treads and thin trim, not crates
  if (b.m === 'wall' && T > 1.1 && LEVELS[PXD.id].hostage) return null; // in the temple yards a thick low block is a plinth or a platform
  for (const r of PXD_RULES) if (b.m === r[0] && h <= r[2] && L <= r[3]) return r;
  return null;
}
// called by flushLevel before it merges the map's meshes: the meshes inside a dynamic box stay their own group
function pxdSplit() {
  PXD.list.length = 0; PXD.wrecks.length = 0;
  if (!pxdOn(PXD.id)) return;
  const cand = [];
  for (const b of solids) { const r = pxdRule(b); if (r) cand.push([b, r]); }
  if (!cand.length) return;
  const geos = [];
  for (const [mat, list] of buckets) for (const g of list) { if (!g.boundingBox) g.computeBoundingBox(); geos.push([mat, list, g]); }
  for (const [b, r] of cand) {
    const p = .16, lo = b.min, hi = b.max, mine = [];
    for (const e of geos) {
      const bb = e[2].boundingBox;
      if (e[3] || bb.min.x < lo.x - p || bb.max.x > hi.x + p || bb.min.z < lo.z - p || bb.max.z > hi.z + p || bb.min.y < lo.y - p || bb.max.y > hi.y + .35) continue;
      mine.push(e);
    }
    if (!mine.length) continue;
    const c = V((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2), g = new THREE.Group(); g.position.copy(c);
    const byMat = new Map(); // one mesh per material, to keep draw calls down
    for (const e of mine) {
      e[3] = true; const k = e[1].indexOf(e[2]); if (k >= 0) e[1].splice(k, 1);
      const geo = e[2].index ? e[2].toNonIndexed() : e[2]; geo.translate(-c.x, -c.y, -c.z);
      if (!byMat.has(e[0])) byMat.set(e[0], []); byMat.get(e[0]).push(geo);
    }
    for (const [mat, gs] of byMat) { const geo = gs.length > 1 ? (mergeGeometries(gs) || gs[0]) : gs[0]; const m = new THREE.Mesh(geo, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; g.add(m); }
    level.add(g);
    const d = { b, kind: r[1], hp: r[4], hp0: r[4], mass: r[5] || 0, g, c0: c.clone(), s0: [b.min.clone(), b.max.clone()], state: 0, body: null };
    b.dyn = d; PXD.list.push(d);
  }
  for (const [m, l] of [...buckets]) if (!l.length) buckets.delete(m); // a material whose every mesh went dynamic
}
function pxdGone(b) { // a box leaves the world: solids, PhysX, the nav grid
  const i = solids.indexOf(b); if (i >= 0) solids.splice(i, 1);
  if (b.pxc && RAP.world && RAP.gen === BRK.gen) { try { RAP.world.removeCollider(b.pxc, false); } catch { } }
  b.pxc = null; PXD.gridT = .05;
  // decals on it: gone with it
  for (const d of decals) if (d.visible && d.parent === scene && d.position.x > b.min.x - .1 && d.position.x < b.max.x + .1 && d.position.z > b.min.z - .1 && d.position.z < b.max.z + .1 && d.position.y < b.max.y + .1) d.visible = false;
  // whatever stood on it falls
  for (const s of PXS) { const p = s.brk; if (p && p.state !== 2 && !p.hang && Math.abs(s.min.y - b.max.y) < .12 && s.max.x > b.min.x && s.min.x < b.max.x && s.max.z > b.min.z && s.min.z < b.max.z) { p.hp = 0; brkBreak(p, V((s.min.x + s.max.x) / 2, s.min.y, (s.min.z + s.max.z) / 2), V(gauss(), 0, gauss()).normalize(), .6); } }
  brkKick(V((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2), V(0, 1, 0), .5);
}
function pxdHit(b, hit, dir, pw) {
  const d = b.dyn; if (!d || d.state) return;
  d.hp -= pw;
  if (d.kind === 'roll') return pxdLoose(d, hit.p, dir, pw);
  if (d.hp <= 0) pxdBreak(d, hit.p, dir, pw);
}
// a barrel, a trunk, a tyre or an AC unit: off it goes, the round's push and a spin
function pxdLoose(d, at, dir, pw) {
  d.state = 1; pxdGone(d.b);
  const b = d.b, hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, hz = (b.max.z - b.min.z) / 2;
  const v = dir.clone().setY(0).normalize().multiplyScalar(clamp(pw * 9 / Math.sqrt(d.mass), 1.2, 6)); v.y = rand(.8, 2.4);
  const w = V(dir.z * rand(2, 5), gauss() * 2, -dir.x * rand(2, 5));
  d.body = brkDyn(d.g, hx, hy, hz, d.mass, v, w, { heavy: d.mass > 40, bounce: .25 });
  SFX.thump(at, .55); burst(at, 5, 'dust', V(0, 1, 0), 1.6);
}
// cover that bursts: the group goes, its pieces fly in its own colours
function pxdBreak(d, at, dir, pw) {
  d.state = 2; pxdGone(d.b);
  const b = d.b, g = d.g, mats = [];
  g.traverse(o => { if (o.isMesh && !mats.includes(o.material)) mats.push(o.material); });
  g.visible = false;
  const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z, vol = sx * sy * sz;
  const n = clamp(Math.round(6 + vol * 5), 8, 22), s = clamp(Math.cbrt(vol) * .38, .12, .5);
  const c = V((b.min.x + b.max.x) / 2, b.min.y + sy * .55, (b.min.z + b.max.z) / 2);
  brkFrags(c, n, mats.length ? mats : [hosMats().plaster], s, dir, Math.max(1.2, pw), clamp(Math.max(sx, sz), 1, 4));
  for (let i = 0; i < 10 + n; i++) spawnDust(c.clone().add(V(gauss() * sx * .4, gauss() * sy * .3, gauss() * sz * .4)), V(0, 1, 0), surfCol({ box: b, p: c }), 1.6);
  if (b.m === 'sack') for (let i = 0; i < 24; i++) spawnBit(chunks, c, V(gauss() * 2 + dir.x * 2, rand(1, 4), gauss() * 2 + dir.z * 2), .03, .03, .03, _tc.setHex(0xc9b48a), rand(4, 8), null);
  SFX.thump(c, .9); if (b.m[0] === 'c') SFX.ping(c);
  pxSlow({ g, frag: true }, c);
}
// a vehicle that has taken too much: the oil blast's fire and shock wave, then it flips as a rigid body
// the Hollywood blast lives with the oil (depot/oil.js), which fills these in when it loads
const BLXH = { car: null, burn: null }, _bxp = V();
function pxdBoom(v, sol, dir) {
  if (v.dead || !pxdOn(levelId)) return;
  v.dead = true; v.smoke = true;
  const fire = v.kind !== 'rickshaw';
  const kg = v.mass * 1000; // vehicles keep their mass in tonnes
  if (fire) explodeOil({ kind: 'veh', K: { R: kg > 3000 ? 10 : 8, big: kg > 3000 ? 1.6 : 1.25, chain: 0, rMax: 2.4 }, x: v.x, z: v.z, box: sol, leaks: [], state: 0, src: v.src || null, spill: null, mat: null, mesh: null, col: new THREE.Color(0x3a3532), top: v.h, inst: -1 });
  if (fire) { const wv = OIL.waves[OIL.waves.length - 1]; if (wv) wv.depth = v.depth || 0; } // how far down a chain this blast is
  else { SFX.thump(V(v.x, .6, v.z), 1); burst(V(v.x, .6, v.z), 14, 'dust', V(0, 1, 0), 3); pxSlow({ g: v.g, frag: false }, V(v.x, .6, v.z)); }
  if (sol) pxdGone(sol);
  // panels and wheels torn off and thrown by the blast, as PhysX bodies, in the car's own paint
  if (fire && BLXH.car) { let pm = null, pv = 0; v.g.traverse(o => { if (o.isMesh && o.material && o.material.color && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, s = o.scale, vol = (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y) * (bb.max.z - bb.min.z) * Math.abs(s.x * s.y * s.z); if (vol > pv) { pv = vol; pm = o.userData.mat0 || o.material; } } }); BLXH.car(v, V(v.x, v.h * .55, v.z), pm); }
  // the wreck: blackened (its own copy of the materials), on a pivot at its centre so PhysX can turn it
  if (fire) v.g.traverse(o => { if (o.isMesh && o.material && !o.userData.mat0) { o.userData.mat0 = o.material; o.material = o.material.clone(); if (o.material.color) o.material.color.multiplyScalar(.18); if (o.material.emissive) o.material.emissive.setHex(0); } });
  const piv = new THREE.Object3D(); piv.position.set(v.g.position.x, v.h / 2, v.g.position.z); level.add(piv); piv.updateMatrixWorld(true); piv.attach(v.g);
  const up = clamp(9000 / Math.sqrt(kg) / 14, 1.2, fire ? 6 : 4.5), side = (dir || V(gauss(), 0, gauss())).clone().setY(0).normalize();
  const body = brkDyn(piv, v.w / 2, v.h / 2, v.d / 2, kg, side.multiplyScalar(up * .35).add(V(0, up, 0)), V(side.z * rand(1.5, 3.5), gauss() * 1.2, -side.x * rand(1.5, 3.5)), { heavy: true, bounce: .1 });
  PXD.wrecks.push({ v, piv, body, t: 0, sol });
  for (const b of bots) if (b.alive && Math.hypot(b.pos.x - v.x, b.pos.z - v.z) < 2.6) damage(b, 400, v.src || ENV_SRC, 'body', 'বিস্ফোরণ');
}
// a blast wave reaching a car: damage, and a car hit hard enough goes up a moment later
function pxdWave(v, w, d) {
  if (v.dead || !pxdOn(levelId)) return;
  v.dmg = (v.dmg || 0) + 32 * w.big * (1 - d / (w.R * 1.6)); if (!v.src) v.src = w.src;
  // one hop only: a car set off by another car's blast does not set off a third (a whole jam going up kills the frame rate)
  if (v.dmg >= 34 && !(v.cook > 0) && !((w.depth ?? -1) >= 1)) { v.cook = .15 + d * .05; v.depth = (w.depth ?? -1) + 1; }
}
// once a frame: cars cooking off, a settled wreck is cover again, the nav grid follows the gaps
function pxdTick(dt) {
  for (const v of vehicles) if (v.cook > 0 && (v.cook -= dt) <= 0) { v.cook = 0; const sol = solids.find(b => b.veh === v); pxdBoom(v, sol, null); }
  for (const W of PXD.wrecks) {
    if (BLXH.burn && W.v.kind !== 'rickshaw' && W.tb !== -1 && (W.tb = (W.tb || 0) + dt) < 14) BLXH.burn(_bxp.copy(W.piv.position).setY(W.piv.position.y + W.v.h * .35), 1 - W.tb / 14, dt); // the wreck burns for a while
    if (W.done) continue; W.t += dt;
    const sp = W.body && W.body.body ? (() => { const l = W.body.body.linvel(); return Math.hypot(l.x, l.y, l.z); })() : 0;
    if ((W.t > 2.5 && sp < .25) || W.t > 9) {
      W.done = true; const bb = new THREE.Box3().setFromObject(W.v.g);
      const b = { min: V(bb.min.x + .15, Math.max(0, bb.min.y), bb.min.z + .15), max: V(bb.max.x - .15, Math.min(bb.max.y, 2.4), bb.max.z - .15), m: 'c-veh', wreck: W }; // the wreck's own PhysX body is its collider, so this box stays out of the physics world
      if (b.max.x > b.min.x && b.max.z > b.min.z && b.max.y > b.min.y + .4) { solids.push(b); W.sol2 = b; PXD.gridT = .05; }
    }
  }
  if (PXD.gridT > 0 && (PXD.gridT -= dt) <= 0) rebuildGrid();
}
// a blast breaks what is near it
function pxdBlast(at, r, pw) {
  for (const d of PXD.list) {
    if (d.state) continue; const dd = d.c0.distanceTo(at); if (dd > r) continue;
    const dir = d.c0.clone().sub(at).normalize(), k = pw * (1 - dd / r) * 2.2;
    d.hp -= k; if (d.kind === 'roll') pxdLoose(d, d.c0.clone(), dir, k); else if (d.hp <= 0) pxdBreak(d, d.c0.clone(), dir, k);
  }
}
// a new round: everything back where it stood
function pxdReset() {
  let any = false;
  for (const d of PXD.list) {
    if (!d.state) continue; any = true; d.state = 0; d.hp = d.hp0; d.body = null;
    if (d.g.parent !== level) level.add(d.g);
    d.g.visible = true; d.g.position.copy(d.c0); d.g.quaternion.identity();
    d.b.min.copy(d.s0[0]); d.b.max.copy(d.s0[1]); if (!solids.includes(d.b)) solids.push(d.b);
  }
  for (const W of PXD.wrecks) {
    any = true; const v = W.v;
    level.attach(v.g); v.g.position.set(v.x, 0, v.z); v.g.rotation.set(0, v.ry, 0); if (W.piv.parent) W.piv.parent.remove(W.piv);
    v.g.traverse(o => { if (o.isMesh && o.userData.mat0) { o.material = o.userData.mat0; o.userData.mat0 = null; } });
    v.dead = false;
    if (W.sol2) { const i = solids.indexOf(W.sol2); if (i >= 0) solids.splice(i, 1); }
    if (W.sol && !solids.includes(W.sol)) solids.push(W.sol);
  }
  PXD.wrecks.length = 0;
  for (const v of vehicles) { v.cook = 0; v.depth = 0; }
  if (any) { rebuildGrid(); BRK.gen++; }
}

export { BLXH, PXD, PXK, PXP, PXS, pxBlast, pxSlow, pxdBoom, pxdHit, pxdReset, pxdSplit, pxdWave, pxpClear, pxpDress, pxpGround, pxpImpact, pxpMats, pxpTick };
