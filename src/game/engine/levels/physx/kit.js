import '../temples/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { DECK, LIMPACT, Mesh, ROOF_DROP, SPAWN, baseY, levelId, seeded, solids } from '../builder.js';
import { BNF, ctex, stdc } from '../../world/dhakaTextures.js';
import { TR, TRN } from '../train/coach.js';
import { TRAIN_ID } from '../train/mission.js';
import { BRK, HOS, brkBreak, brkClear, brkImpact, brkKick, brkProp, brkTick, hosChair, hosClock, hosFan, hosMats, hosRagdoll, hosSpeaker, hosStandFan, hosTube } from '../hostage/kit.js';
import { LEVELS } from '../index.js';
import { N, OFF, freeAt, grid } from '../../ai/navgrid.js';
import { burst } from '../../fx/effects.js';
import { _tc, chunks, shotPower, spawnBit } from '../../physics/debris.js';
import { inSolid } from '../../world/grime.js';
import { kickFlyers } from '../../world/litter.js';
import { KC } from '../../cams/bulletCam.js';
import { G, P, bots } from '../../game/state.js';
import { civs, scareCivs } from '../../actors/civilians.js';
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
// dress the map just built: on counters and crates, against the walls on the ground, and up on the walls
function pxpDress(id) {
  const C = PXP_CFG[id]; if (!C || LEVELS[id].hostage) return;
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
      if (!wm.includes(b.m) || b.veh || b.ghost || b.brk || b.min.y > .1 || b.max.y < 2.7) continue;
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
    const k = pw * (1 - dd / r) * d.mass, dir = d.o.position.clone().sub(at).normalize();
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
  if (dt > 0) pxpKick(dt);
}
// the ground PhysX stands on: the floor, or on the roofs and the trains only the decks (with the street far below)
function pxpGround(fix) {
  const L = LEVELS[levelId];
  if (!DECK) { fix(90, .5, 90, 0, -.5, 0, .85); return; }
  for (const [x0, z0, x1, z1] of L.deckRects || []) fix((x1 - x0) / 2, .5, (z1 - z0) / 2, (x0 + x1) / 2, -.5, (z0 + z1) / 2, .85);
  fix(90, .5, 90, 0, ROOF_DROP - .5, 0, .85);
}

export { PXP, PXS, pxBlast, pxSlow, pxpClear, pxpDress, pxpGround, pxpImpact, pxpTick };
