import '../gulshan/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, box, floorPlanes, pickR, place, put, seeded, solid, tplane } from '../builder.js';
import { BNF, ctex, dhakaMats, stdc } from '../../world/dhakaTextures.js';
import { busV, cng, rickshaw, sym, truck, wheel } from '../../world/props.js';
import { STD_SPAWN } from '../yard/map.js';
import { gLamp, gSignal, gTree, glowSign, gulshanMats, microbus } from '../gulshan/kit.js';
import { PROT, protAdd, protFill, protFright, protTick, shahbagMats } from './kit.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- Shahbag (শাহবাগ চত্বর), level ১১: the junction is taken over by a sit-in. Laid out after Saimon's photos of Kazi Nazrul
   Islam Avenue: no median, the metro works along one side (piers with flared tops, the deck and its launching girder, plastic
   water barriers, a hoarding wall), a wide pavement with brick planters, blue tarp shacks and big old trees on the other, the
   park railing and the museum's pink stone behind. A stage in the middle; the police have closed every road mouth and the crowd
   presses up behind the barriers. The fight happens among the protesters ---- */
const shahbagLevel = {
  name: 'হাদি চত্বর, শাহবাগ', sky: ['#6fa6d8', '#d6e3ec'], fog: [0xd3dde4, 45, 200], sun: [0xfff0d4, 2.9], hemi: [0xdbe6ef, 0x6e6650, 1.45],
  sunPos: [-34, 50, -24], sunDisc: 0xfff7e6, // a clear, bright afternoon with a little haze, as in Saimon's photo of the square
  endWin: 'পুলিশের জয়! হাদি চত্বর সন্ত্রাসীমুক্ত', endLose: 'সন্ত্রাসীরা হাদি চত্বরে তাণ্ডব চালিয়েছে',
  tip: 'হাদি চত্বর, শাহবাগ · অবস্থান কর্মসূচি · বিক্ষোভকারীদের মাঝে লড়াই, নিরীহ মানুষের গায়ে গুলি নয়',
  civNames: ['বিক্ষোভকারী', 'ছাত্র', 'ছাত্রী', 'বিক্ষোভকারী', 'শ্রমিক', 'সাংবাদিক', 'শিক্ষক', 'বিক্ষোভকারী', 'চা-ওয়ালা', 'ফুল বিক্রেতা', 'ছাত্র', 'বিক্ষোভকারী'],
  protest: true,
  // where the protesters in the square stand when nobody is shooting (they come back here after they run)
  civSpots: (() => {
    const l = [];
    // the ring round the column first, so the protesters gather there (Saimon: inside the circle), then the square round it
    for (const [x, z] of [...[25, 62, 100, 138, 168].map(d => [Math.cos(d * Math.PI / 180) * 4.4, Math.sin(d * Math.PI / 180) * 4.4]), [-6.5, 2.8], [-2.2, 3.6], [2.6, 3.4], [6.6, 2.4], [-7.6, -1.2], [-4.4, 5.8], [3.8, 6.2], [-5.6, 11.5], [6.4, 13.6], [-2.8, 17.5], [4.4, 20.6], [-16.5, 4.4], [-21, -2.6], [-25.5, -4], [14.6, 6.4], [27.5, 6.4]]) for (const s of [1, -1])
      l.push([x * s, z * s]);
    return l;
  })(),
  spawn: STD_SPAWN,
  routes: [
    [[-6, 30], [-8.6, 26.8], [-8.6, 13], [-9.2, 8.4], [-11.6, -3], [-10.6, -12.5], [-10.6, -22], [-6, -30]],
    [[2, 29], [3, 19], [5.5, 9], [6, 3.2], [5.5, -4], [3.5, -11], [-2, -19], [-2, -29]],
    [[5, 30], [10.6, 22], [10.6, 12.5], [11.6, 3], [9.2, -8.4], [8.6, -13], [8.6, -26.8], [6, -30]],
    [[-6, 31], [-8.6, 26.8], [-12.5, 26.8], [-12.5, 14.4], [-12.5, 10], [-14, 9.8], [-26, 9.8], [-32, 6.4], [-32, -6.4], [-16, -9.6], [-10.6, -14], [-6, -30]],
  ],
  menu: t => [V(6 + Math.sin(t * .5) * 2.5, 4.5, 30 + Math.cos(t * .4) * 2), V(-3, 4, 8)],
  tick: dt => protTick(dt),
  shot: () => protFright(),
  round: () => { PROT.calm = 0; PROT.cyc = 1.5; }, // each round starts with the square chanting again
  build() {
    const M = dhakaMats(), G = gulshanMats(), S = shahbagMats(), R = seeded(113);
    floorPlanes(M.asphalt, M.asphalt);
    Object.assign(PROT, { spots: [], made: false, inst: [], fig: [], calm: 0, cyc: 1.5, bubT: 3 });
    const ROT = (s, ry) => s > 0 ? ry : ry + Math.PI;
    const birdemSign = glowSign('বারডেম হাসপাতাল', '#ffffff', '#1d4f9a', 1024, 160, 96, .4), museumSign = glowSign('বাংলাদেশ জাতীয় জাদুঘর', '#5a2a18', '#f3d9a8', 1280, 190, 104, .3);
    // the edge of the map: invisible walls all round
    for (const b of [solid(-36.9, 0, .6, 74, 14, 0, 'wall'), solid(36.9, 0, .6, 74, 14, 0, 'wall'), solid(0, -36.9, 74, .6, 14, 0, 'wall'), solid(0, 36.9, 74, .6, 14, 0, 'wall')]) b.ghost = true; // no posters on these (they would hang in the air over the crowd)
    // a bamboo pole with the national flag waving from it
    const flagPole = (x, z, h = 4.6, solidPole = true) => {
      put(new THREE.CylinderGeometry(.035, .045, h, 6), S.bamboo, x, h / 2, z);
      addCloth(S.flag, V(x + .62, h - .05, z), V(1, 0, 0), 1.25, .75, 8, 5, { pin: 'left', gain: 1.8 });
      if (solidPole) solid(x, z, .12, .12, h, 0, 'c-pole');
    };
    // a cloth banner tied between two bamboo poles
    const banner = (x0, z0, x1, z1, mat, y = 3.1, hgt = .95, solidPoles = true) => {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      for (const [x, z] of [[x0, z0], [x1, z1]]) { put(new THREE.CylinderGeometry(.04, .05, y + .3, 6), S.bamboo, x, (y + .3) / 2, z); if (solidPoles) solid(x, z, .12, .12, y + .3, 0, 'c-pole'); }
      addCloth(mat, V((x0 + x1) / 2, y, (z0 + z1) / 2), V(dx / len, 0, dz / len), len - .1, hgt, 12, 3, { gain: .5 });
    };
    // a tent (shamiana) on four poles, with mats, water jugs and spare placards under it
    const tent = (x0, x1, z0, z1, mat) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { put(new THREE.CylinderGeometry(.05, .05, 2.7, 6), S.bamboo, x, 1.35, z); solid(x, z, .12, .12, 2.7, 0, 'c-pole'); }
      put(boxGeo(w + .3, .05, d + .3), mat, cx, 2.72, cz);
      const roof = new THREE.ConeGeometry(Math.hypot(w, d) / 2 + .2, .9, 4, 1, true); roof.rotateY(Math.PI / 4); roof.scale(w / Math.hypot(w, d) * 1.41, 1, d / Math.hypot(w, d) * 1.41);
      put(roof, mat, cx, 3.2, cz);
      put(tplane(w - .4, d - .4), S.mat, cx, .015, cz, -Math.PI / 2);
      for (let k = 0; k < 3; k++) put(new THREE.CylinderGeometry(.13, .13, .4, 10), M.drum, x0 + .4 + k * .32, .2, z0 + .35);
      for (let k = 0; k < 4; k++) put(boxGeo(.7, .44, .02), S.placards[(k * 3) % S.placards.length], cx + (k - 1.5) * .5, .25, z1 - .25, -.3, 0, 0);
    };

    const parkTrees = Array.from({ length: 10 }, () => [18 + R() * 5.5, 13.5 + R() * 22, 9 + R() * 4]); // the same trees in both parks, so the map stays point-symmetric
    sym(s => {
      // ---- the avenue as in the photos: no median, a wide pavement with brick planters on the east side (x > 0 here),
      //      the metro works along the west side: a dirt strip behind plastic barriers, the piers, the hoarding wall ----
      put(tplane(5.2, 25.5), M.walk, 12.6 * s, .02, 24.6 * s, -Math.PI / 2);
      box(10.06 * s, 24.6 * s, .14, 25.5, .2, S.kerb, 0, 'wall', false);
      put(tplane(6.2, 25.4), S.dirt, -10.7 * s, .015, 24.2 * s, -Math.PI / 2);
      put(tplane(23.4, 3.8), M.walk, -25.3 * s, .021, 9.9 * s, -Math.PI / 2); put(tplane(23.4, 3.8), M.walk, 25.3 * s, .021, 9.9 * s, -Math.PI / 2);
      put(tplane(23.4, .18), M.kerb, -25.3 * s, .027, 8 * s, -Math.PI / 2); box(25.3 * s, 8.03 * s, 23.4, .14, .2, S.kerb, 0, 'wall', false);
      for (const lx of [-3.3, 1.2, 5.6]) for (let z = 10; z < 36; z += 5) put(tplane(.13, 2.2), M.stripe, lx * s, .022, (z + 1.1) * s, -Math.PI / 2);
      for (let x = -7.2; x <= 9.5; x += 1.1) put(tplane(.55, 2.6), M.stripe, x * s, .021, 9.4 * s, -Math.PI / 2);
      for (let z = -6.8; z <= 6.9; z += 1.1) put(tplane(2.6, .55), M.stripe, -11.6 * s, .021, z * s, -Math.PI / 2);
      // the sit-in: mats spread on the road
      for (const [x, z, w, d] of [[-3.6, 13, 3.6, 5], [4.8, 24, 3.6, 4], [-20, 3, 5, 3.4], [-29, -3, 4, 3]]) put(tplane(w, d), S.mat, x * s, .012, z * s, -Math.PI / 2, rand(-.1, .1));

      // ---- the metro works (west side): orange and red water barriers along the road, gaps to slip through ----
      for (let z = 11.2, k = 0; z < 35.4; z += 1.25, k++) {
        if ((z > 15.8 && z < 17.6) || (z > 25.8 && z < 27.6)) continue;
        box(-7.6 * s, z * s, .5, 1.15, .82, S.plastic[k % 2], 0, 'barrier');
        put(new THREE.CylinderGeometry(.11, .11, .52, 10), M.darkIn, -7.6 * s, .45, z * s, 0, 0, Math.PI / 2);
      }
      // the hoarding wall at the back of the strip: a concrete barrier base, white sheets above, posters and spray paint
      for (let z = 11.5, k = 0; z < 36.9; z += 3.2, k++) {
        const len = Math.min(3.2, 36.9 - z), zc = z + len / 2;
        if (k % 4 === 2) box(-13.75 * s, zc * s, .7, len, 2.6, S.rust, 0, 'wall'); // as in the photos: here and there a rusty container side stands in for the wall
        else { box(-13.8 * s, zc * s, .55, len, .9, S.jersey, 0, 'wall'); box(-13.85 * s, zc * s, .12, len - .06, 1.8, S.hoard[k % 3], .9, 'wall'); }
        put(new THREE.CylinderGeometry(.04, .04, 3.4, 6), M.chrome, -13.92 * s, 1.7, z * s);
      }
      for (const y of [2.85, 3.05, 3.25]) put(boxGeo(.025, .025, 25.4), M.chrome, -13.92 * s, y, 24.2 * s); // barbed wire along the top
      for (let x = -36.9, k = 0; x < -14; x += 3.2, k++) { const len = Math.min(3.2, -14 - x), xc = x + len / 2; box(xc * s, 11.8 * s, len, .55, .9, S.jersey, 0, 'wall'); box(xc * s, 11.85 * s, len - .06, .12, 1.8, S.hoard[(k + 1) % 3], .9, 'wall'); }
      // the piers: tall shafts with a flared top; the deck reaches the north ones, the one nearest the junction stands bare,
      // the launching girder rests over it, ready to set the next span
      for (const z of [12.4, 21.6, 30.8, 40, 49.2, 58.4, 67.6, 76.8, 86, 95.2]) {
        put(boxGeo(2.0, 9.2, 1.6), S.pier, -10.4 * s, 4.6, z * s);
        const fl = new THREE.CylinderGeometry(2.5, 1.35, 1.4, 4, 1); fl.rotateY(Math.PI / 4); fl.scale(1.15, 1, .62); put(fl, S.pier, -10.4 * s, 9.9, z * s);
        put(boxGeo(6.6, .9, 2.2), S.pier, -10.4 * s, 11.05, z * s);
        if (z < 37) solid(-10.4 * s, z * s, 2.0, 1.6, 11.5, 0, 'wall');
      }
      put(boxGeo(8.2, 1.6, 180), S.pier, -10.4 * s, 12.3, 110 * s); put(boxGeo(8.4, .9, 180), M.metroSide, -10.4 * s, 13.55, 110 * s); // the finished deck, from the second pier on
      put(boxGeo(8.2, 1.6, 8), S.pier, -10.4 * s, 12.3, 25 * s);
      for (const gx of [-1.7, 1.7]) {
        put(boxGeo(.7, 1.5, 34), S.truss, (-10.4 + gx) * s, 15.4, 21 * s); // the girder's two red trusses
        for (let z = 5; z < 38; z += 1.6) put(boxGeo(.08, 1.6, .08), S.truss, (-10.4 + gx) * s, 15.4, z * s, .55, 0, 0);
      }
      for (const z of [8, 12.4, 25, 34]) { put(boxGeo(4.6, .6, 1.1), S.blueSteel, -10.4 * s, 16.4, z * s); for (const gx of [-2.1, 2.1]) put(boxGeo(.4, 2.4, .4), S.blueSteel, (-10.4 + gx) * s, 13.6, z * s); }
      put(boxGeo(4.8, .3, 3), S.blueSteel, -10.4 * s, 12.0, 12.4 * s);
      // on the strip: a rusty container against the hoarding, a stack of rebar, a generator
      box(-12.4 * s, 34 * s, 2.3, 5.6, 2.55, S.rust, 0, 'c-tin');
      box(-8.6 * s, 19.4 * s, .9, 2.2, .45, M.chrome, 0, 'c-tin');
      box(-8.7 * s, 33.4 * s, 1.0, 1.4, 1.1, G.green, 0, 'c-tin');
      // behind the hoarding: a tall old tree line and, further back, the hospital
      for (const [x, z, h] of [[-15.5, 15, 12], [-16, 22, 13], [-15, 29, 11.5], [-16.5, 35, 12.5], [-20, 18.5, 11], [-21, 26, 12], [-24, 14, 10], [-19, 32, 11]]) gTree(G, R, x * s, z * s, h);
      box(-31 * s, 25 * s, 12, 24, 16, S.hospital, 0, 'wall');
      if (s > 0) { // north-west: BIRDEM hospital, a taller white block with its name on the face and on the roof
        put(boxGeo(12, 12, 24), S.hospital, -31 * s, 22, 25 * s);
        put(new THREE.PlaneGeometry(9, 1.4), birdemSign, -24.97 * s, 14.5, 25 * s, 0, ROT(s, Math.PI / 2), 0);
        put(new THREE.PlaneGeometry(10, 1.8), birdemSign, -25.5 * s, 29.2, 25 * s, 0, ROT(s, Math.PI / 2), 0);
        for (const z of [21, 29]) put(boxGeo(.12, 1.6, .12), G.steel, -25.6 * s, 28.4, z * s);
      } else put(new THREE.PlaneGeometry(7, 1.1), S.signs.hosp, -24.97 * s, 13.5, 25 * s, 0, ROT(s, Math.PI / 2), 0);

      // ---- the static crowd at the road mouths ----
      for (let x = -7.4, k = 0; x < 9.6; x += 2.35, k++) {
        box(x * s, 35.8 * s, 2.2, .12, 1.1, M.chrome, 0, 'barrier');
        put(boxGeo(2.2, .5, .02), G.jersey[k % 2], x * s, .75, (35.8 - .07) * s);
      }
      protFill(-7.2, 9.6, 37 * s, 58 * s, 66, s > 0 ? Math.PI : 0, 'z');
      for (let z = -7.2, k = 0; z < 7.4; z += 2.4, k++) box(-35.8 * s, z * s, .12, 2.25, 1.1, M.chrome, 0, 'barrier');
      protFill(-56 * s, -37 * s, -7.6, 7.6, 56, s > 0 ? Math.PI / 2 : -Math.PI / 2, 'x');
      for (const x of [-3, 5]) flagPole(x * s, 40 * s, 5, false);
      flagPole(-40 * s, 3 * s, 5, false);
      put(new THREE.PlaneGeometry(14, 1.4), S.banners[s > 0 ? 0 : 1], 1.2 * s, 2.8, 38.6 * s, 0, s > 0 ? Math.PI : 0, 0);
      for (const x of [-5.8, 8.2]) put(new THREE.CylinderGeometry(.05, .05, 3.6, 6), S.bamboo, x * s, 1.8, 38.6 * s);

      // ---- in the road: a tent, banners on poles, an abandoned bus, rickshaws, CNGs, a yellow pickup ----
      tent(-6.4 * s, -2.6 * s, 15 * s, 21 * s, S.canopy[s > 0 ? 0 : 1]);
      banner(-7 * s, 9.4 * s, -2.4 * s, 9.4 * s, S.banners[2 + (s > 0 ? 0 : 1)]);
      banner(3.8 * s, 27.6 * s, 9.2 * s, 27.6 * s, S.banners[4 + (s > 0 ? 0 : 1)]);
      banner(-28 * s, 7.4 * s, -22 * s, 7.4 * s, S.banners[s > 0 ? 3 : 5], 3, .9);
      busV(M, R, -24 * s, 4.5 * s, ROT(s, Math.PI / 2));
      rickshaw(M, R, -5.2 * s, 25.6 * s, ROT(s, .3)); rickshaw(M, R, 8.2 * s, 17.2 * s, ROT(s, 2.6)); rickshaw(M, R, -18.2 * s, -4.6 * s, ROT(s, -1.2));
      cng(M, 9.2 * s, 5.4 * s, ROT(s, Math.PI / 2 + .3)); cng(M, -5.2 * s, 23.4 * s, ROT(s, .1)); cng(M, 2.2 * s, 22.6 * s, ROT(s, Math.PI + .25));
      microbus(M, 15.4 * s, -1.8 * s, ROT(s, -Math.PI / 2 + .15)); // a TV crew's van
      truck(M, R, 8.4 * s, 32.6 * s, ROT(s, Math.PI)); // a yellow pickup pulled up by the pavement
      flagPole(-6.4 * s, 4.6 * s); flagPole(6.2 * s, 11.2 * s); flagPole(-26.4 * s, -2.8 * s);
      // a traffic police box on the corner, a signal
      box(-11.2 * s, 9.4 * s, 1.2, 1.2, 2.3, G.white, 0, 'c-tin'); put(new THREE.PlaneGeometry(1.1, .3), G.copBox, -10.58 * s, 2.0, 9.4 * s, 0, ROT(s, Math.PI / 2), 0);
      gSignal(G, 10.5 * s, 8.6 * s, ROT(s, Math.PI / 2));

      // ---- the east pavement (s = 1): raised brick planters with big trees, kerbs in black and white, people sit on the edges;
      //      blue tarp shacks and van-garis against the park railing; the National Museum's pink stone behind the trees ----
      for (const [z0, z1] of [[13.6, 17.8], [20.6, 25], [28.2, 32.6]]) {
        const zc = (z0 + z1) / 2, d = z1 - z0;
        box(12.6 * s, zc * s, 1.6, d, .5, M.brick, 0, 'wall');
        put(boxGeo(1.66, .18, d + .06), S.kerb, 12.6 * s, .09, zc * s); put(tplane(1.3, d - .3), M.mud, 12.6 * s, .51, zc * s, -Math.PI / 2);
        gTree(G, R, 12.6 * s, (zc - d * .2) * s, 9 + R() * 3);
      }
      gLamp(G, 10.7 * s, 19.2 * s, [-s]);
      for (const [z0, z1] of [[18.2, 21.2], [30.2, 33.6]]) { // the shacks: a frame under a blue tarp, a bench in front
        const zc = (z0 + z1) / 2, d = z1 - z0;
        box(15.4 * s, zc * s, 1.4, d, 1.9, S.tarpBlue, 0, 'c-tin');
        put(boxGeo(1.7, .06, d + .3), S.tarpBlue, 15.25 * s, 2.0, zc * s, 0, 0, -.12 * s);
        box(14.4 * s, zc * s, .4, d * .7, .45, M.wood, 0, 'wall');
      }
      for (const z of [26.4, 35]) { // van-garis: a flat bed on a tricycle, a bundle of cloth on it
        const g = new THREE.Group();
        g.add(Mesh(boxGeo(1.0, .06, 1.6), M.wood, 0, .62, .2), Mesh(boxGeo(.8, .3, .9), M.tarps[1], 0, .8, .25));
        wheel(g, M, .32, .05, -.5, .32, .5); wheel(g, M, .32, .05, .5, .32, .5); wheel(g, M, .32, .05, 0, .32, -.85);
        place(g, 14.6 * s, z * s, ROT(s, .1), 1.1, 2.0, 1.0, 'c-veh', .3, 'rickshaw', M.tarps[1]);
      }
      // the park railing: a red brick base, black iron bars
      box(16.4 * s, 24.2 * s, .35, 24.8, .55, S.brickRed, 0, 'wall', false); put(boxGeo(.04, 1.35, 24.8), M.cage, 16.4 * s, 1.22, 24.2 * s);
      solid(16.4 * s, 24.2 * s, .35, 24.8, 1.9, 0, 'wall').mat = S.brickRed;
      box(26.65 * s, 11.8 * s, 20.5, .35, .55, S.brickRed, 0, 'wall', false); put(boxGeo(20.5, 1.35, .04), M.cage, 26.65 * s, 1.22, 11.8 * s);
      solid(26.65 * s, 11.8 * s, 20.5, .35, 1.9, 0, 'wall').mat = S.brickRed;
      put(new THREE.PlaneGeometry(4.5, 1), s > 0 ? S.signs.park1 : S.signs.park2, 20 * s, 2.5, 11.6 * s, 0, s > 0 ? Math.PI : 0, 0);
      put(tplane(20.5, 24.8), G.hedge, 26.6 * s, .01, 24.2 * s, -Math.PI / 2);
      for (const [x, z, h] of parkTrees) gTree(G, R, x * s, z * s, h);
      // the museum: pink stone with a row of arches, seen through the trees
      box(30.5 * s, 26 * s, 12, 20, 11, S.pinkStone, 0, 'wall');
      for (let k = 0; k < 6; k++) { const z = (17.8 + k * 3.3) * s; put(new THREE.PlaneGeometry(1.6, 3.2), S.archDark, 24.47 * s, 2.2, z, 0, ROT(s, -Math.PI / 2), 0); put(new THREE.CircleGeometry(.8, 12, 0, Math.PI), S.archDark, 24.47 * s, 3.8, z, 0, ROT(s, -Math.PI / 2), 0); }
      put(boxGeo(12.6, .8, 20.6), S.pinkStone, 30.5 * s, 11.4, 26 * s);
      if (s < 0) { // south-west of the junction, as on the map in Saimon's photos: the National Museum, its name large on the face and on a gate
        put(new THREE.PlaneGeometry(11, 1.6), museumSign, 24.45 * s, 8.6, 26 * s, 0, ROT(s, -Math.PI / 2), 0);
        put(boxGeo(1.2, 3.4, 9), S.pinkStone, 23.9 * s, 1.7, 26 * s); put(boxGeo(2.6, .4, 10), S.pinkStone, 23.6 * s, 3.6, 26 * s); // the entrance porch
        for (const z of [23, 29]) { put(boxGeo(.6, 3.2, .6), S.pinkStone, 17.2 * s, 1.6, z * s); }
        put(new THREE.PlaneGeometry(6.4, .9), museumSign, 17.2 * s, 3.5, 26 * s, 0, ROT(s, -Math.PI / 2), 0); put(boxGeo(.3, .3, 6.6), S.pinkStone, 17.2 * s, 3.1, 26 * s);
      }
    });

    // ---- two sculptures of this game's own, on stepped plinths at the far ends of the cross road (Saimon asked for sculptures in
    //      these spots; these are original abstract pieces, not copies of any real monument): west, an open book of bronze under a
    //      rising sun (শিক্ষা, learning); east, three bronze ribbons twisting up into one ring (ঐক্য, unity) ----
    for (const s of [1, -1]) {
      const x = -29 * s;
      box(x, 0, 2.8, 2.8, .5, S.marble, 0, 'wall'); put(boxGeo(2.2, .9, 2.2), S.marble, x, .95, 0); solid(x, 0, 2.2, 2.2, 1.4, 0, 'wall').mat = S.marble;
      put(boxGeo(2.22, .12, 2.22), S.bronze, x, 1.43, 0);
      for (const f of [0, Math.PI]) put(new THREE.PlaneGeometry(1.2, .34), S.plaque[s > 0 ? 0 : 1], x, .95, 1.111 * (f ? -1 : 1), 0, f, 0);
      if (s > 0) { // the book: two leaves opening upward, a disc rising behind them
        // facing the junction (+x): the spine points at you, the leaves open to either side, the sun stands behind them
        for (const side of [-1, 1]) put(boxGeo(1.5, .08, 1.0), S.bronze, x, 1.95, side * .48, -side * .55, 0, 0);
        put(new THREE.CylinderGeometry(.05, .05, 1.6, 8), S.bronze, x - .35, 2.3, 0);
        put(new THREE.CylinderGeometry(.55, .55, .08, 24), S.bronze, x - .35, 3.25, 0, 0, 0, Math.PI / 2);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; put(boxGeo(.05, .34, .06), S.bronze, x - .35, 3.25 + Math.sin(a) * .8, Math.cos(a) * .8, -(a - Math.PI / 2), 0, 0); }
      } else { // three ribbons spiralling up, meeting in a ring
        for (let r = 0; r < 3; r++) for (let k = 0; k < 14; k++) {
          const t = k / 13, a = r * Math.PI * 2 / 3 + t * Math.PI * 1.4, rad = .55 * (1 - t * .7);
          put(boxGeo(.22, .26, .05), S.bronze, x + Math.cos(a) * rad, 1.6 + t * 2.6, Math.sin(a) * rad, 0, -a, 0);
        }
        put(new THREE.TorusGeometry(.38, .05, 8, 24), S.bronze, x, 4.45, 0, 0, Math.PI / 2, 0);
      }
    }
    // ---- হাদি চত্বর (Hadi Chattar): in Saimon's photo the square is open, dusty asphalt with the crowd standing loose on it, so no paving,
    //      no arches and no pillars here (it keeps the game's own landmark in the middle); the square's name hangs on the footbridge (below) and on the corner signs ----
    // ---- from Saimon's photo of the square: clusters of horn loudspeakers on poles round the plaza, a footbridge over the cross road
    //      on a red steel frame with a tin roof, and many more national flags in the crowd ----
    const horns = (x, z, ry, h = 6.2) => {
      put(new THREE.CylinderGeometry(.07, .09, h, 8), G.steel, x, h / 2, z); solid(x, z, .25, .25, h, 0, 'c-pole');
      put(boxGeo(1.4, .08, .08), G.steel, x, h - .4, z, 0, ry, 0);
      for (const [o, tilt] of [[-.55, .25], [0, 0], [.55, -.25]]) { const hx = x + Math.cos(ry) * o, hz = z - Math.sin(ry) * o; put(new THREE.CylinderGeometry(.24, .07, .55, 12, 1, true), S.megaphone, hx, h - .55, hz, Math.PI / 2 - .25, ry + tilt, 0); }
      put(boxGeo(.3, .4, .2), S.black, x, h - 1.4, z);
    };
    for (const s of [1, -1]) {
      horns(-8.6 * s, -6.8 * s, s > 0 ? .4 : Math.PI + .4); horns(8.8 * s, 2.2 * s, s > 0 ? -1.2 : Math.PI - 1.2); horns(-2.6 * s, 9.4 * s, 0, 5.4);
      // the footbridge: two red steel frames on the pavements, a grey deck with railings, a tin roof on posts
      const fx = -18.5 * s;
      for (const z of [-9.6, 9.6]) for (const dx of [-.9, .9]) { put(boxGeo(.3, 5.2, .3), S.truss, fx + dx, 2.6, z); solid(fx + dx, z, .3, .3, 5.2, 0, 'c-pole'); }
      put(boxGeo(2.4, .35, 20.4), M.concrete, fx, 5.35, 0);
      for (const dx of [-1.1, 1.1]) { put(boxGeo(.06, 1.0, 20.2), M.chrome, fx + dx, 6.0, 0); for (let z = -9.6; z <= 9.7; z += 2.4) put(boxGeo(.06, 2.4, .06), M.chrome, fx + dx, 6.7, z); }
      put(boxGeo(2.8, .06, 20.6), M.roofTin, fx, 7.9, 0);
      for (const z of [-9.6, 9.6]) put(boxGeo(2.4, .5, .35), S.truss, fx, 4.95, z);
      put(new THREE.PlaneGeometry(8, 1.02), S.signs.hadiArch, fx + 1.24 * s, 4.7, 0, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0); // the square's name, facing the square
      put(new THREE.PlaneGeometry(6, .7), S.banners[s > 0 ? 4 : 2], fx - 1.24 * s, 4.75, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
      // flags held up all through the crowds at the road mouths
      for (const [x, z] of [[-5.5, 38], [-1, 39.5], [2.5, 38.2], [6.8, 39.2], [8.8, 41.5], [-3.5, 43], [3.8, 44.5]]) flagPole(x * s, z * s, rand(4.2, 5.4), false);
      for (const [x, z] of [[-38.5, -5.5], [-39.5, -1.5], [-38.2, 5.2], [-42, 2.6], [-44, -4]]) flagPole(x * s, z * s, rand(4.2, 5.4), false);
    }

    // ---- the monument of হাদি চত্বর (after Saimon's photos of the square; it replaced blades of this game's own design):
    //      the protest leaders stand on the plinth with a megaphone ----
    // its setting as in Saimon's photos of the square: a paved round island with a kerb, a low dark slate plinth in two steps,
    // small potted plants all round the lower step, flower wreaths laid against it, yellow and black tape on short posts round the island
    const slate = stdc(0x3c4a58, { roughness: .6 }), slate2 = stdc(0x56636f, { roughness: .55 }), tape = stdc(0xf0c419, { roughness: .6 });
    put(new THREE.CircleGeometry(5.2, 48), G.paver, 0, .013, 0, -Math.PI / 2);
    put(new THREE.RingGeometry(5.2, 5.45, 48), S.kerbRing, 0, .016, 0, -Math.PI / 2);
    put(new THREE.CylinderGeometry(3.1, 3.2, .4, 48), slate, 0, .2, 0); put(new THREE.CylinderGeometry(2.35, 2.45, .3, 48), slate2, 0, .55, 0);
    solid(0, 0, 4.6, 4.6, .7, 0, 'wall').mat = slate;
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2 + .1, x = Math.cos(a) * 2.8, z = Math.sin(a) * 2.8;
      put(new THREE.CylinderGeometry(.16, .12, .26, 8), S.brickRed, x, .53, z); put(new THREE.IcosahedronGeometry(.22, 0), pickR(R, G.leaf), x, .78, z, rand(0, 3), rand(0, 3), 0); }
    const wreathCols = [stdc(0xc0182f), stdc(0xe9e4da), stdc(0x8a2aa8), stdc(0xf08a1c), stdc(0xd8325a)], white = stdc(0xf2efe8);
    for (const f of [0, Math.PI]) for (let k = -2; k <= 2; k++) { // wreaths on easels on two sides of the plinth (plain flowers, no cards with writing)
      const a = f + k * .32, x = Math.sin(a) * 3.55, z = Math.cos(a) * 3.55, ry = a;
      put(new THREE.TorusGeometry(.3, .08, 8, 20), wreathCols[(k + 2 + (f ? 2 : 0)) % 5], x, .66, z, -.2, ry, 0);
      put(new THREE.CircleGeometry(.22, 16), white, x - Math.sin(a) * .02, .66, z - Math.cos(a) * .02, -.2, ry, 0);
      put(boxGeo(.03, 1.0, .03), G.bark, x + Math.sin(a) * .12, .48, z + Math.cos(a) * .15, .25, ry, 0);
    }
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, b = (k + 1) / 16 * Math.PI * 2, r = 5.7, x = Math.cos(a) * r, z = Math.sin(a) * r;
      put(new THREE.CylinderGeometry(.03, .03, .95, 5), M.chrome, x, .47, z);
      const mx = (x + Math.cos(b) * r) / 2, mz = (z + Math.sin(b) * r) / 2, len = Math.hypot(Math.cos(b) * r - x, Math.sin(b) * r - z);
      put(boxGeo(len, .07, .01), tape, mx, .85, mz, 0, -Math.atan2(Math.sin(b) * r - z, Math.cos(b) * r - x), 0); }
    // the monument itself, after Saimon's photos: a tall round column of weathered terracotta steel on the plinth. The real one is
    // cut through with a poem; that text is left out here, and the column carries a plain abstract pattern of perforations instead
    const colTex = ctex(1024, 1024, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#dc7d5c'); gr.addColorStop(1, '#cf6f4e'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + rand(0, 60) | 0},${40 + rand(0, 30) | 0},${25 + rand(0, 20) | 0},${rand(.03, .09)})`; g.fillRect(rand(0, W), rand(0, H), rand(4, 40), rand(2, 14)); }
      // cut-out lettering, dark where the steel is cut through: the square's own name and place, in rows round the column
      // (the real column carries a poem; that is not copied here)
      g.fillStyle = '#1c1512'; g.textBaseline = 'middle';
      const lines = ['হাদি চত্বর', 'শাহবাগ · ঢাকা', 'হাদি চত্বর', 'জনতার চত্বর', 'শাহবাগ', 'হাদি চত্বর · শাহবাগ', 'ঢাকা'];
      for (let row = 0, y = 52; y < H - 30; row++, y += 96) {
        const t = lines[row % lines.length], fs = row % 3 === 0 ? 84 : 62; g.font = `700 ${fs}px ${BNF}`;
        const w = g.measureText(t).width + 70;
        for (let x = (row % 2) * 120 - w; x < W + w; x += w) g.fillText(t, x, y);
      }
    });
    colTex.wrapS = colTex.wrapT = THREE.RepeatWrapping; colTex.repeat.set(2, 2.5);
    const colMat = new THREE.MeshStandardMaterial({ map: colTex, roughness: .75, metalness: .1 }), colTop = stdc(0xc0654a, { roughness: .8, metalness: .2 });
    put(new THREE.CylinderGeometry(1.75, 1.75, 13, 48, 1, true), colMat, 0, .7 + 6.5, 0);
    put(new THREE.CircleGeometry(1.75, 48), colTop, 0, 13.7, 0, -Math.PI / 2);
    put(new THREE.TorusGeometry(1.76, .05, 6, 48), colTop, 0, .75, 0, Math.PI / 2, 0, 0);
    solid(0, 0, 3.5, 3.5, 13.7, 0, 'wall').mat = colMat;
    for (const [x, z, ry, mega] of [[0, 2.15, 0, true], [-1.5, 1.55, -.6, false], [1.5, 1.55, .6, false], [0, -2.15, Math.PI, false], [-1.6, -1.45, Math.PI + .7, false]]) protAdd(x, z, ry, { y: .7, pose: mega ? 'idle' : 'fist', mega });
    flagPole(-3.3, -3.1, 4, false); flagPole(3.3, 3.1, 4, false);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + .2, r = k % 2 ? 4.9 : 5.25; if (Math.abs(Math.sin(a)) > .93) continue; // leave the wreaths in view
      protAdd(Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)), {}); }

    // ---- the junction's name sign, and the city round about ----
    for (const s of [1, -1]) { put(new THREE.BoxGeometry(3.2, .8, .05), S.signs.chattar, 11.6 * s, 3.4, 9.1 * s); // a thin board: the name reads right from both sides
      put(new THREE.CylinderGeometry(.05, .05, 3.4, 6), G.steel, 11.6 * s, 1.7, 9.2 * s); }
    // the city beyond, as the photos show it: Shahbag is low and green, so a deep belt of big old trees all round, low buildings
    // between them, a long building with a row of shallow domes over the trees and the tall lattice radio mast with its guy wires
    const farTree = (x, z, h) => {
      put(new THREE.CylinderGeometry(.3, .5, h * .5, 6), G.bark, x, h * .25, z);
      for (let i = 0; i < 4; i++) { const r = h * rand(.2, .28); put(new THREE.IcosahedronGeometry(r, 1), pickR(R, G.leaf), x + rand(-1, 1) * h * .16, h * rand(.6, .78), z + rand(-1, 1) * h * .16, rand(0, 3), rand(0, 3), 0); }
    };
    for (let i = 0; i < 150; i++) {
      const a = R() * Math.PI * 2, r = 40 + R() * 46, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 12 || Math.abs(z) < 11) continue; // keep the roads' far ends open
      farTree(x, z, 11 + R() * 9);
    }
    for (let i = 0; i < 40; i++) {
      const a = R() * Math.PI * 2, r = 70 + R() * 80, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 14 || Math.abs(z) < 12) continue;
      const w = 10 + R() * 16, d = 10 + R() * 16, h = 8 + R() * 12;
      put(boxGeo(w, h, d), pickR(R, M.facades), x, h / 2, z);
    }
    { // the long building with its row of shallow domes, west of the square past the trees
      const bx = -78, bz = 30;
      put(boxGeo(16, 9, 46), M.concrete, bx, 4.5, bz); put(boxGeo(16.6, .6, 46.6), M.concrete, bx, 9.3, bz);
      for (let k = 0; k < 6; k++) {
        const dz = bz - 19 + k * 7.6;
        put(new THREE.CylinderGeometry(3.4, 3.4, 1.0, 24), M.concrete, bx, 10.1, dz);
        put(new THREE.SphereGeometry(3.5, 24, 8, 0, Math.PI * 2, 0, Math.PI * .32), S.marble, bx, 9.7, dz);
      }
    }
    { // the radio mast: a three-legged lattice tower tapering to a thin top, guy wires to three anchors
      const mx = -70, mz = 2, H = 82;
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2, rb = 1.6, rt = .25;
        const leg = new THREE.CylinderGeometry(.06, .12, H, 5); const tilt = Math.atan((rb - rt) / H);
        put(leg, G.steel, mx + Math.cos(a) * (rb + rt) / 2, H / 2, mz + Math.sin(a) * (rb + rt) / 2, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      }
      for (let y = 3; y < H; y += 3.2) { const r = 1.6 - (1.6 - .25) * y / H; put(new THREE.TorusGeometry(r, .04, 4, 3), G.steel, mx, y, mz, Math.PI / 2, 0, 0); }
      put(new THREE.CylinderGeometry(.05, .05, 8, 5), G.steel, mx, H + 4, mz); put(new THREE.SphereGeometry(.25, 8, 6), G.red, mx, H + 8, mz);
      for (let k = 0; k < 3; k++) for (const hf of [.45, .8]) {
        const a = k / 3 * Math.PI * 2 + .5, ax = mx + Math.cos(a) * 46, az = mz + Math.sin(a) * 46, ty = H * hf;
        const dx = ax - mx, dz = az - mz, len = Math.hypot(dx, dz, ty);
        const g = new THREE.CylinderGeometry(.025, .025, len, 3); g.translate(0, len / 2, 0);
        const m = new THREE.Mesh(g); m.position.set(ax, 0, az); m.lookAt(mx, ty, mz); m.rotateX(Math.PI / 2); m.updateMatrixWorld(true);
        put(g.clone().applyMatrix4(m.matrixWorld), G.steel, 0, 0, 0);
      }
    }
  },
};

export { shahbagLevel };
