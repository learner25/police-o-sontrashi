import '../station/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, PUT_Y, ROOF_DROP, __set_PUT_Y, box, level, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { clothesLine, skyline, sym } from '../../world/props.js';
import { KS, stationCoach, stationMats, stationRib, stationShell } from '../station/kit.js';
import { PIGEON, makePigeons, roofAC, roofGazi, roofLoft, roofMast, roofMats, roofSandbags, roofStairs, scarePigeons, updatePigeons } from './kit.js';
import { STD_SPAWN } from '../yard/map.js';
import { __set_floorMat, floorMat } from '../../physics/debris.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- Kamalapur station roof (কমলাপুর স্টেশনের ছাদ), level ৬: the shells seen from above at sunset. The gutters between them
   are the ground and the shells are cover; past the eaves it is a nine-metre drop to the platforms, and a fall is a death ---- */
const roofLevel = {
  name: 'কমলাপুর স্টেশনের ছাদ', sky: ['#3e5384', '#f29a58'], fog: [0xe0a27a, 40, 190], sun: [0xffa860, 2.7], hemi: [0xf3c4a4, 0x4e4358, 1.2],
  sunPos: [-58, 17, 26], sunDisc: 0xffb469,
  endWin: 'পুলিশের জয়! কমলাপুরের ছাদ এখন নিরাপদ', endLose: 'সন্ত্রাসীরা কমলাপুরের ছাদ দখল করেছে',
  tip: 'ছাদের কিনারা থেকে পড়লেই মৃত্যু · অস্ত্র বদলাতে B চাপুন',
  spawn: STD_SPAWN,
  // where there is roof underfoot: the main roof of shells, and the flat roof over the entrance block at each end
  deck: (x, z) => (Math.abs(x) < 26 && Math.abs(z) < 25.5) || (Math.abs(x) < 15 && Math.abs(z) < 36.2),
  deckRects: [[-26, -25.5, 26, 25.5], [-15, 25.5, 15, 36.2], [-15, -36.2, 15, -25.5]],
  routes: [
    [[-5, 28], [-5, 22], [-15, 15], [-15, 0], [-15, -15], [-5, -22], [-4, -29]],
    [[1, 27], [5, 22], [5, 10], [5, 5], [3.6, 0], [-5, -5], [-5, -10], [-5, -22], [-1, -27]],
    [[8, 29], [15, 24.3], [24, 15], [24, 5], [24, -5], [15, -15], [15, -24.3], [5, -28]],
  ],
  menu: t => [V(Math.sin(t) * 34, 15, Math.cos(t) * 34), V(0, 1.5, 0)],
  build() {
    const M = dhakaMats(), S = stationMats(), RM = roofMats(), R = seeded(53), D = ROOF_DROP;
    __set_floorMat(RM.deck);
    // ---- the deck ----
    put(tplane(52, 51), RM.deck, 0, 0, 0, -Math.PI / 2);
    sym(s => put(tplane(30, 10.7), RM.deck, 0, 0, 30.85 * s, -Math.PI / 2));
    // the slab's edge and a low curb along every open edge, down to a colonnade and the station front far below
    for (const sx of [-1, 1]) {
      put(boxGeo(.5, .8, 51), RM.edge, 25.75 * sx, -.4, 0); put(boxGeo(.22, .1, 51), RM.edge, 25.89 * sx, .05, 0);
      put(boxGeo(.3, 8.2, 51), M.darkIn, 22 * sx, D + 4.1, 0);
      for (let z = -25; z <= 25; z += 5) put(new THREE.CylinderGeometry(.38, .44, -.8 - D, 12), RM.edge, 25.2 * sx, (D - .8) / 2, z);
    }
    sym(s => {
      for (const sx of [-1, 1]) {
        put(boxGeo(11, .8, .5), RM.edge, 20.5 * sx, -.4, 25.25 * s); put(boxGeo(11, .1, .22), RM.edge, 20.5 * sx, .05, 25.39 * s);
        for (let x = 16; x <= 25; x += 4.5) put(new THREE.CylinderGeometry(.38, .44, -.8 - D, 12), RM.edge, x * sx, (D - .8) / 2, 24.8 * s);
        put(boxGeo(10.5, 8.2, .3), M.darkIn, 20.5 * sx, D + 4.1, 22 * s);
        // the entrance block's side wall, and a low lip along the terrace's open side
        put(boxGeo(.4, -D, 10.7), RM.front, 14.8 * sx, D / 2, 30.85 * s);
        box(14.8 * sx, 30.85 * s, .4, 10.7, .55, RM.edge, 0, 'wall');
      }
      // the station front: its facade under the terrace, a parapet along the top, the station's name over it
      put(boxGeo(30, -D, .5), RM.front, 0, D / 2, 36.45 * s);
      box(0, 35.95 * s, 30, .5, 1.3, RM.edge, 0, 'wall');
      put(boxGeo(30.2, .08, .62), M.concrete, 0, 1.34, 35.95 * s);
      const ry = s > 0 ? Math.PI : 0;
      for (const x of [-5.6, 5.6]) put(boxGeo(.14, 2.1, .14), RM.steel, x, 2.35, 35.95 * s);
      put(boxGeo(11.2, 1.6, .12), RM.steel, 0, 2.65, 35.95 * s);
      put(new THREE.PlaneGeometry(11, 1.5), S.nameSign, 0, 2.65, 35.88 * s, 0, ry, 0); put(new THREE.PlaneGeometry(11, 1.5), S.nameSign, 0, 2.65, 36.02 * s, 0, ry + Math.PI, 0);
      solid(0, 35.95 * s, 11.2, .2, 1.6, 1.85, 'c-sign');
      // warnings at the corners where the roof just stops
      for (const sx of [-1, 1]) {
        put(new THREE.CylinderGeometry(.04, .04, 1.5, 6), RM.steel, 17 * sx, .75, 24.6 * s); solid(17 * sx, 24.6 * s, .12, .12, 1.5, 0, 'c-pole');
        put(new THREE.PlaneGeometry(1.4, .36), RM.warn, 17 * sx, 1.35, 24.6 * s - .03 * s, 0, ry, 0);
      }
    });

    // ---- the shells: the same arched concrete bays as the concourse ceiling, seen from on top, with clerestory slits in their arched edges ----
    const sg = stationShell(), rib = stationRib(), XS = [-20, -10, 0, 10, 20], ZS = [-20, -10, 0, 10, 20];
    const gap = new Set(['0,0', '20,-10', '-20,10', '10,20', '-10,-20']);
    const archGeo = (t0, lift, foot) => { const sh = new THREE.Shape(); sh.moveTo(t0 * 3, foot); for (let i = 0; i <= 16; i++) { const t = t0 * (1 - i / 8); sh.lineTo(t * 3, Math.max(foot, KS.top(t, 1) - KS.H0 - lift)); } sh.lineTo(-t0 * 3, foot); return new THREE.ShapeGeometry(sh); };
    const curtain = archGeo(-1, 0, 0), slit = archGeo(-.72, .22, .28);
    PIGEON.perches = [];
    for (const cx of XS) for (const cz of ZS) {
      if (gap.has(cx + ',' + cz)) continue;
      put(sg, RM.shell, cx, -KS.H0, cz);
      for (const [dx, dz, ry] of [[0, 3, 0], [0, -3, Math.PI], [3, 0, Math.PI / 2], [-3, 0, -Math.PI / 2]]) {
        put(curtain, RM.shell, cx + dx, 0, cz + dz, 0, ry, 0);
        put(slit, M.glass, cx + dx * 1.007, 0, cz + dz * 1.007, 0, ry, 0);
        put(rib, RM.shell, cx + dx, -KS.H0, cz + dz, 0, dx ? Math.PI / 2 : 0, 0);
      }
      // stepped boxes that follow the shell closely enough to hide behind and to stop bullets; too tall to climb
      for (const [w, d, h] of [[5.6, 3.6, 1.35], [3.6, 5.6, 1.35], [4.4, 4.4, 1.9], [2.8, 2.8, 2.8], [1.4, 1.4, 3.5]]) solid(cx, cz, w, d, h, 0, 'shell').mat = RM.shell;
      for (const [ox, oz] of [[.22, .1], [-.2, -.15]]) PIGEON.perches.push({ p: V(cx + ox, KS.top(ox / 3, oz / 3) - KS.H0, cz + oz), used: null });
    }
    // a few drains and pipes along the gutters
    for (const x of [-15, -5, 5, 15]) put(tplane(.3, 50), M.drain, x, .006, 0, -Math.PI / 2);
    for (const z of [-15, -5, 5, 15]) put(tplane(50, .3), M.drain, 0, .007, z, -Math.PI / 2);
    for (const sx of [-1, 1]) put(new THREE.CylinderGeometry(.06, .06, 50, 8), M.chrome, 25.2 * sx, .07, 0, Math.PI / 2, 0, 0);

    // ---- the middle: the phone mast where a shell is missing ----
    roofMast(RM, M);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; PIGEON.perches.push({ p: V(Math.cos(a) * .8, 16.04, Math.sin(a) * .8), used: null }); }
    // the beacon blinks and two roof ventilators spin, so they are their own meshes
    PIGEON.beacon = RM.beacon; PIGEON.spin = [];

    sym(s => {
      const ry = s > 0 ? 0 : Math.PI;
      // ---- the end terrace: stair head, water tanks, a sniper's nest of sandbags, washing, a flag ----
      roofStairs(RM, M, -9 * s, 31 * s, s);
      const vent = new THREE.Group();
      vent.add(Mesh(new THREE.SphereGeometry(.32, 12, 8, 0, 6.283, 0, Math.PI / 2), RM.panel, 0, .12, 0), Mesh(new THREE.CylinderGeometry(.33, .33, .14, 12), RM.fan, 0, .07, 0));
      for (let k = 0; k < 8; k++) vent.add(Mesh(boxGeo(.02, .3, .16), RM.steel, Math.cos(k * .785) * .3, .22, Math.sin(k * .785) * .3, 0, -k * .785, 0));
      vent.position.set(-8 * s, 3.25, 31.6 * s); level.add(vent); PIGEON.spin.push(vent);
      put(new THREE.CylinderGeometry(.15, .15, .2, 10), RM.steel, -8 * s, 3.15, 31.6 * s);
      roofGazi(RM, 10 * s, 33.6 * s, true);
      roofSandbags(RM, 11 * s, 26.4 * s, 3.6, true, R);
      roofSandbags(RM, 9.5 * s, 27.4 * s, 1.4, false, R); roofSandbags(RM, 12.5 * s, 27.4 * s, 1.4, false, R);
      roofAC(RM, -3.6 * s, 35.2 * s, ry + Math.PI); roofAC(RM, 3.6 * s, 35.2 * s, ry + Math.PI);
      for (const p of [[-13.4, 27.2], [-13.4, 33.6]]) { put(new THREE.CylinderGeometry(.05, .06, 2.4, 6), M.bamboo, p[0] * s, 1.2, p[1] * s); solid(p[0] * s, p[1] * s, .14, .14, 2.4, 0, 'c-pole'); }
      clothesLine(M, R, V(-13.4 * s, 2.25, 27.2 * s), V(-13.4 * s, 2.3, 33.6 * s));
      const fx = 13.9 * s, fz = 35.2 * s;
      put(new THREE.CylinderGeometry(.05, .07, 6.5, 8), M.chrome, fx, 3.25, fz); solid(fx, fz, .2, .2, 6.5, 0, 'c-pole');
      addCloth(M.teamFlags[s > 0 ? 0 : 1], V(fx - .85 * s, 6.3, fz), V(-s, 0, 0), 1.7, 1.05, 8, 5, { pin: 'left', gain: 2.2 });
      for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V((-11 + k * 4.2) * s, 1.38, 35.95 * s), used: null });
      for (const x of [-4, 0, 4]) PIGEON.perches.push({ p: V(x * s, 3.46, 35.95 * s), used: null });

      // ---- the tank yard where a shell is missing: an overhead concrete tank, more black tanks, a dish ----
      box(20 * s, -11 * s, 4.2, 3.0, 2.6, M.concrete, 0, 'wall');
      put(new THREE.PlaneGeometry(3.2, .8), M.tankNote, 20 * s, 1.5, (-11 + 1.52) * s, 0, s > 0 ? 0 : Math.PI, 0);
      for (let k = 0; k < 8; k++) put(boxGeo(.5, .04, .04), RM.rust, 18.4 * s, .3 + k * .3, (-9.45) * s);
      for (const dx of [-.25, .25]) put(boxGeo(.04, 2.6, .04), RM.rust, (18.4 + dx) * s, 1.3, -9.45 * s);
      put(boxGeo(1.0, .5, 1.0), M.concrete, 21 * s, 2.85, -11.6 * s);
      roofGazi(RM, 20.5 * s, -7.7 * s, true);
      put(new THREE.CylinderGeometry(.04, .05, 1.7, 6), RM.steel, 23.2 * s, .85, -12.6 * s); solid(23.2 * s, -12.6 * s, .12, .12, 1.7, 0, 'c-pole');
      put(new THREE.SphereGeometry(.55, 16, 8, 0, 6.283, 0, 1.1), RM.dish, 23.2 * s + .25 * s, 1.85, -12.6 * s, 0, 0, s * 1.2);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V((18.6 + k * 1.0) * s, 2.62, -11 * s), used: null });

      // ---- the loft yard: a fancier's pigeon loft and the bamboo pole he waves his flag from ----
      roofLoft(RM, M, 10 * s, 20.6 * s, ry);
      put(new THREE.CylinderGeometry(.04, .06, 7, 6), M.bamboo, 12.3 * s, 3.5, 18.2 * s); solid(12.3 * s, 18.2 * s, .14, .14, 7, 0, 'c-pole');
      addCloth(M.cloths[3], V(12.9 * s, 6.9, 18.2 * s), V(s, 0, 0), 1.2, .8, 6, 4, { pin: 'left', gain: 2 });
      for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V((8.9 + k * .45) * s, 2.78, 20.6 * s), used: null });

      // ---- cover round the mast: a sandbag wall, a tarp over a stack of old signboards ----
      roofSandbags(RM, 3.5 * s, -3.3 * s, 2.6, true, R);
      box(-4 * s, -3.2 * s, 1.8, 1.2, 1.45, M.wood, 0, 'crate');
      put(boxGeo(2.0, .05, 1.4), M.tarps[s > 0 ? 0 : 1], -4 * s, 1.5, -3.2 * s);
      for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(1.4, .65), M.tarps[s > 0 ? 0 : 1], -4 * s + sx * 1.0, 1.15, -3.2 * s, 0, Math.PI / 2, 0);

      // ---- things in the gutters that block a long look down them: tall stacks of AC units and exhaust housings ----
      roofAC(RM, 15 * s, -5.6 * s, Math.PI / 2, 2); roofAC(RM, 15 * s, -4.6 * s, Math.PI / 2, 2);
      box(5 * s, 15 * s, 1.0, 1.0, 2.2, M.concrete, 0, 'wall'); put(boxGeo(1.2, .1, 1.2), RM.steel, 5 * s, 2.25, 15 * s);
      for (const sd of [-1, 1]) put(new THREE.PlaneGeometry(.7, .5), RM.fan, 5 * s + sd * .501, 1.7, 15 * s, 0, sd * Math.PI / 2, 0);
      // a rusty railing along the middle of each long eave; the rest is open
      for (const y of [1.07, .55]) put(boxGeo(.06, .06, 20), RM.rust, 25.85 * s, y, 0);
      for (let z = -10; z <= 10; z += 2.5) put(boxGeo(.07, 1.1, .07), RM.rust, 25.85 * s, .55, z);
      solid(25.85 * s, 0, .14, 20, 1.1, 0, 'c-rail');
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(25.85 * s, 1.13, (-7 + k * 4.5) * s), used: null });
    });

    // ---- far below: platforms, trains and the forecourt, built at street level ----
    __set_PUT_Y(D);
    { const o = new THREE.Mesh(tplane(900, 900), M.asphalt); o.rotation.x = -Math.PI / 2; o.position.y = D - .02; o.receiveShadow = true; level.add(o); }
    sym(s => {
      // platform under the eave with its tin canopy, a second island platform, two tracks with trains standing
      put(boxGeo(6.8, .9, 84), S.plat, 29.9 * s, .45, 0); put(tplane(.28, 84), S.edge, 33.1 * s, .91, 0, -Math.PI / 2);
      put(boxGeo(5.8, .9, 84), S.plat, 41.4 * s, .45, 0); for (const ex of [38.7, 44.1]) put(tplane(.28, 84), S.edge, ex * s, .91, 0, -Math.PI / 2);
      for (const tx of [35.9, 46.9]) {
        put(tplane(5, 86), S.gravel, tx * s, .014, 0, -Math.PI / 2);
        for (const rx of [-.5, .5]) put(boxGeo(.08, .13, 86), S.rail, (tx + rx) * s, .125, 0);
        for (let z = -42; z <= 42; z += 1.5) put(boxGeo(1.9, .07, .24), S.sleeper, tx * s, .05, z);
      }
      for (const [px, w] of [[29.9, 6.4], [41.4, 5.4]]) {
        for (let z = -36; z <= 36; z += 9) put(new THREE.CylinderGeometry(.14, .18, 3.6, 8), S.steel, px * s, 2.7, z);
        for (const sd of [-1, 1]) put(boxGeo(w / 2 + .3, .08, 78), S.canopy, (px + sd * w / 4) * s, 4.55, 0, 0, 0, sd * s * .08);
        for (let z = -33; z <= 33; z += 11) put(boxGeo(1.2, .06, .12), S.tube, px * s, 4.3, z);
      }
      const lv = s > 0 ? [S.liv[0], S.liv[2]] : [S.liv[1], S.liv[0]];
      for (const [z0, z1] of [[-34, -19.6], [-17.4, -3], [8, 22.4]]) stationCoach(S, 35.9 * s, z0 * s, z1 * s, lv[0], { collide: false });
      for (const [z0, z1] of [[-28, -13.6], [-11.4, 3], [5.2, 19.6], [21.8, 36.2]]) stationCoach(S, 46.9 * s, z0 * s, z1 * s, lv[1], { collide: false });
      put(boxGeo(1, 3.2, 100), M.brick, 53 * s, 1.6, 0);
      // the forecourt in front of each entrance: a road with buses, and trees
      put(tplane(110, 9), M.walk, 0, .01, 41 * s, -Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const x = (-22 + i * 19) * s, z = 48 * s, k = i % M.busBody.length;
        put(boxGeo(2.5, 2.7, 10.5), M.busBody[k], x, 1.75, z, 0, Math.PI / 2, 0);
        for (const sd of [-1, 1]) put(new THREE.PlaneGeometry(10.5, 2.4), M.busSide[k], x, 1.8, z + sd * 1.26, 0, sd > 0 ? 0 : Math.PI, 0);
      }
      for (let i = 0; i < 7; i++) {
        const x = (-30 + i * 10 + (R() - .5) * 3) * s, z = (55 + R() * 3) * s;
        put(new THREE.CylinderGeometry(.18, .26, 4, 7), M.wood, x, 2, z); put(new THREE.IcosahedronGeometry(2.4 + R(), 1), RM.leaf, x, 5.2, z);
      }
    });
    skyline(M, R, 70, 165, 48);
    __set_PUT_Y(0);

    // ---- pigeons ----
    const root = new THREE.Group(); level.add(root);
    makePigeons(RM, root, 26, R);
  },
  tick: dt => updatePigeons(dt),
  shot: (p, r) => scarePigeons(p, r),
};

export { roofLevel };
