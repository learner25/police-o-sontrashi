import '../gulshan/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, irand, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { box, floorPlanes, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { busV, car, cng, rickshaw, sym } from '../../world/props.js';
import { STD_SPAWN } from '../yard/map.js';
import { gLamp, gSignal, gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { PROT, protAdd, protFill, protFright, protTick, shahbagMats } from './kit.js';
import { metroBuild } from '../street/metro.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- Shahbag (শাহবাগ চত্বর), level ১১: the junction is taken over by a sit-in. A stage in the middle, tents and banners, the
   metro station overhead, the hospital and the museum on two corners, the flower stalls and the parks on the others; the police
   have closed every road mouth with barriers and the crowd presses up behind them. The fight happens among the protesters ---- */
const shahbagLevel = {
  name: 'শাহবাগ চত্বর', sky: ['#7fa2c9', '#f0d2a4'], fog: [0xd8c3a0, 28, 140], sun: [0xffd49a, 2.8], hemi: [0xd0d8e2, 0x6c5c4a, 1.25],
  sunPos: [-44, 40, 26], sunDisc: 0xffdca0,
  endWin: 'পুলিশের জয়! শাহবাগ চত্বর সন্ত্রাসীমুক্ত', endLose: 'সন্ত্রাসীরা শাহবাগ চত্বরে তাণ্ডব চালিয়েছে',
  tip: 'শাহবাগ চত্বরে অবস্থান কর্মসূচি · বিক্ষোভকারীদের মাঝে লড়াই, নিরীহ মানুষের গায়ে গুলি নয়',
  civNames: ['বিক্ষোভকারী', 'ছাত্র', 'ছাত্রী', 'বিক্ষোভকারী', 'শ্রমিক', 'সাংবাদিক', 'শিক্ষক', 'বিক্ষোভকারী', 'চা-ওয়ালা', 'ফুল বিক্রেতা', 'ছাত্র', 'বিক্ষোভকারী'],
  protest: true,
  // where the protesters in the square stand when nobody is shooting (they come back here after they run)
  civSpots: (() => {
    const l = [];
    for (const s of [1, -1]) for (const [x, z] of [[-6.5, 2.8], [-2.2, 3.6], [2.6, 3.4], [6.6, 2.4], [-7.6, -1.2], [-4.4, 5.8], [3.8, 6.2], [-5.6, 11.5], [6.4, 13.6], [-2.8, 17.5], [4.4, 20.6], [-16.5, 4.4], [-21, -2.6], [-28.5, 1.6], [16.2, 5.6], [27.5, 6.4]])
      l.push([x * s, z * s]);
    return l;
  })(),
  spawn: STD_SPAWN,
  routes: [
    [[-6, 30], [-11.6, 22], [-11.6, 12.5], [-11, 4], [-11, -4], [-11.6, -12.5], [-11.6, -22], [-6, -30]],
    [[2, 29], [3, 19], [5.5, 9], [6, 3.2], [5.5, -4], [2.5, -10], [-2, -19], [-2, -29]],
    [[5, 30], [11.6, 22], [11.6, 12.5], [11, 4], [11, -4], [11.6, -12.5], [11.6, -22], [5, -30]],
    [[-6, 31], [-11.6, 24], [-15.9, 24], [-15.9, 13.9], [-26, 13.9], [-26, 9.8], [-32, 6.4], [-32, -6.4], [-16, -9.6], [-11.6, -14], [-6, -30]],
  ],
  menu: t => [V(-14 + Math.sin(t * .5) * 3, 9, 24 + Math.cos(t * .4) * 3), V(0, 2, 2)],
  tick: dt => protTick(dt),
  shot: () => protFright(),
  round: () => { PROT.calm = 0; PROT.cyc = 1.5; }, // each round starts with the square chanting again
  build() {
    const M = dhakaMats(), G = gulshanMats(), S = shahbagMats(), R = seeded(113);
    floorPlanes(M.asphalt, M.asphalt);
    Object.assign(PROT, { spots: [], made: false, inst: [], fig: [], calm: 0, cyc: 1.5, bubT: 3 });
    const ROT = (s, ry) => s > 0 ? ry : ry + Math.PI;
    // the edge of the map: invisible walls all round
    for (const b of [solid(-36.9, 0, .6, 74, 14, 0, 'wall'), solid(36.9, 0, .6, 74, 14, 0, 'wall'), solid(0, -36.9, 74, .6, 14, 0, 'wall'), solid(0, 36.9, 74, .6, 14, 0, 'wall')]) b.ghost = true; // no posters on these (they would hang in the air over the crowd)
    const flowerGeo = S.flowers.map(() => []);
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

    const parkTrees = Array.from({ length: 14 }, () => [18 + R() * 17.5, 13.5 + R() * 22, 6.5 + R() * 3.5]); // the same trees in both parks, so the map stays point-symmetric
    sym(s => {
      // ---- pavements and kerbs on both roads; the junction itself is asphalt ----
      for (const sx of [-1, 1]) {
        put(tplane(3.6, 25.5), M.walk, sx * 11.8 * s, .02, 24.6 * s, -Math.PI / 2);
        put(tplane(.18, 25.5), M.kerb, sx * 10 * s, .026, 24.6 * s, -Math.PI / 2);
      }
      put(tplane(23.4, 3.8), M.walk, -25.3 * s, .021, 9.9 * s, -Math.PI / 2); put(tplane(23.4, 3.8), M.walk, 25.3 * s, .021, 9.9 * s, -Math.PI / 2);
      put(tplane(23.4, .18), M.kerb, -25.3 * s, .027, 8 * s, -Math.PI / 2); put(tplane(23.4, .18), M.kerb, 25.3 * s, .027, 8 * s, -Math.PI / 2);
      for (const lx of [-6.6, -3.3, 3.3, 6.6]) for (let z = 10; z < 36; z += 5) put(tplane(.13, 2.2), M.stripe, lx * s, .022, (z + 1.1) * s, -Math.PI / 2);
      for (let x = -9.4; x <= 9.5; x += 1.1) put(tplane(.55, 2.6), M.stripe, x * s, .021, 9.4 * s, -Math.PI / 2);
      for (let z = -6.8; z <= 6.9; z += 1.1) put(tplane(2.6, .55), M.stripe, -11.6 * s, .021, z * s, -Math.PI / 2);
      // the sit-in: mats spread on the road
      for (const [x, z, w, d] of [[-4.5, 14, 4, 5], [4.8, 24, 3.6, 4], [-20, 3, 5, 3.4], [-29, -3, 4, 3]]) put(tplane(w, d), S.mat, x * s, .012, z * s, -Math.PI / 2, rand(-.1, .1));

      // ---- the metro: piers in the middle of the avenue carrying the viaduct, the station over the north side ----
      for (const z of [12.5, 24, 48, 72, 96]) {
        put(new THREE.CylinderGeometry(1.0, 1.15, 11, 20), M.concrete, 0, 5.5, z * s);
        put(boxGeo(z < 30 ? 15 : 6.4, 1.2, 2.6), M.concrete, 0, 10.6, z * s);
        if (z < 37) solid(0, z * s, 2.0, 2.0, 11, 0, 'wall');
      }
      // the barrier at the avenue's mouth, the crowd pressing behind it
      for (let x = -9.4, k = 0; x < 9.6; x += 2.35, k++) {
        box(x * s, 35.8 * s, 2.2, .12, 1.1, M.chrome, 0, 'barrier');
        put(boxGeo(2.2, .5, .02), G.jersey[k % 2], x * s, .75, (35.8 - .07) * s);
      }
      protFill(-9.6, 9.6, 37 * s, 58 * s, 72, s > 0 ? Math.PI : 0, 'z');
      // the cross road's mouth on this side (west for s = 1)
      for (let z = -7.2, k = 0; z < 7.4; z += 2.4, k++) box(-35.8 * s, z * s, .12, 2.25, 1.1, M.chrome, 0, 'barrier');
      protFill(-56 * s, -37 * s, -7.6, 7.6, 56, s > 0 ? Math.PI / 2 : -Math.PI / 2, 'x');
      for (const x of [-4, 4]) flagPole(x * s, 40 * s, 5, false);
      flagPole(-40 * s, 3 * s, 5, false);
      put(new THREE.PlaneGeometry(16, 1.4), S.banners[s > 0 ? 0 : 1], 0, 2.8, 38.6 * s, 0, s > 0 ? Math.PI : 0, 0);
      for (const x of [-8, 8]) put(new THREE.CylinderGeometry(.05, .05, 3.6, 6), S.bamboo, x, 1.8, 38.6 * s);

      // ---- in the road: tents on the avenue, banners on poles, an abandoned bus, rickshaws and a CNG left where they stopped ----
      tent(-9.4 * s, -5.6 * s, 15.5 * s, 21.5 * s, S.canopy[s > 0 ? 0 : 1]);
      banner(-9.2 * s, 9.4 * s, -3.6 * s, 9.4 * s, S.banners[2 + (s > 0 ? 0 : 1)]);
      banner(3.8 * s, 27.6 * s, 9.2 * s, 27.6 * s, S.banners[4 + (s > 0 ? 0 : 1)]);
      banner(-28 * s, 7.4 * s, -22 * s, 7.4 * s, S.banners[s > 0 ? 3 : 5], 3, .9);
      busV(M, R, -24 * s, 4.5 * s, ROT(s, Math.PI / 2));
      rickshaw(M, R, -6.4 * s, 25.6 * s, ROT(s, .3)); rickshaw(M, R, 8.2 * s, 17.2 * s, ROT(s, 2.6)); rickshaw(M, R, -18.2 * s, -4.6 * s, ROT(s, -1.2));
      cng(M, 9.2 * s, 5.4 * s, ROT(s, Math.PI / 2 + .3));
      microbus(M, 15.4 * s, -1.8 * s, ROT(s, -Math.PI / 2 + .15)); // a TV crew's van
      flagPole(-7.6 * s, 4.6 * s); flagPole(6.2 * s, 11.2 * s); flagPole(-27 * s, -1 * s);
      // a traffic police box on the corner and a lamp
      box(-11.2 * s, 9.4 * s, 1.2, 1.2, 2.3, G.white, 0, 'c-tin'); put(new THREE.PlaneGeometry(1.1, .3), G.copBox, -10.58 * s, 2.0, 9.4 * s, 0, ROT(s, Math.PI / 2), 0);
      gLamp(G, 10.6 * s, 20 * s, [-s]); gLamp(G, -10.6 * s, 31 * s, [s]);
      gSignal(G, 10.5 * s, 8.6 * s, ROT(s, Math.PI / 2));

      // ---- corner x < 0 (s = 1): the hospital; the same footprint at the opposite corner is the National Museum ----
      {
        const hosp = s > 0, wallM = hosp ? M.plasters[3] : S.museum;
        // a low boundary wall with a railing, gates into the forecourt
        for (const [z0, z1] of [[11.8, 22], [26, 36.6]]) { box(-13.8 * s, (z0 + z1) / 2 * s, .3, z1 - z0, 1.1, wallM, 0, 'wall'); put(boxGeo(.06, .8, z1 - z0), M.chrome, -13.8 * s, 1.5, (z0 + z1) / 2 * s); }
        for (const [x0, x1] of [[-36.6, -28], [-24, -13.8]]) { box((x0 + x1) / 2 * s, 11.8 * s, x1 - x0, .3, 1.1, wallM, 0, 'wall'); put(boxGeo(x1 - x0, .8, .06), M.chrome, (x0 + x1) / 2 * s, 1.5, 11.8 * s); }
        // the building: white wards with rows of windows / the museum's red stone with a colonnade
        const h = hosp ? 18 : 12;
        box(-27.5 * s, 26.5 * s, 19, 21, h, hosp ? S.hospital : S.museum, 0, 'wall');
        put(boxGeo(19.6, .6, 21.6), M.concrete, -27.5 * s, h + .3, 26.5 * s);
        if (hosp) put(new THREE.PlaneGeometry(8, 1.25), S.signs.hosp, -17.97 * s, 7.5, 26.5 * s, 0, ROT(s, Math.PI / 2), 0);
        else { for (let k = 0; k < 8; k++) put(new THREE.CylinderGeometry(.32, .36, 6, 12), S.mColumn, -18.3 * s, 3, (17.5 + k * 2.6) * s); put(boxGeo(1.0, .7, 21), S.mColumn, -18.3 * s, 6.3, 26.5 * s); put(new THREE.PlaneGeometry(8, 1.25), S.signs.museum, -17.78 * s, 7.4, 26.5 * s, 0, ROT(s, Math.PI / 2), 0); }
        // in the forecourt: a parked car, benches, a tree, an ambulance on the hospital side
        car(M, -15.9 * s, 33.4 * s, ROT(s, .02), false);
        microbus(M, -31 * s, 13.8 * s, ROT(s, Math.PI / 2), hosp, false); // an ambulance at the hospital, a museum van at the other
        box(-17.4 * s, 18.5 * s, .5, 1.8, .45, M.concrete, 0, 'wall');
        gTree(G, R, -16 * s, 29.4 * s, 7);
      }

      // ---- corner x > 0 (s = 1): flower stalls along the pavement, a park behind its railing; opposite, food stalls and the other park ----
      {
        const flowers = s > 0;
        for (const [z0, z1] of [[13.4, 17.2], [18.8, 22.6], [25.4, 29.2], [30.8, 34.6]]) {
          const zc = (z0 + z1) / 2, d = z1 - z0;
          box(14.3 * s, zc * s, 1.6, d, .95, S.counter, 0, 'c-tin');
          put(boxGeo(1.9, .06, d + .2), M.tarps[irand(0, 3)], 14.1 * s, 2.55, zc * s, 0, 0, .18 * s);
          for (const dz of [-d / 2 + .1, d / 2 - .1]) { put(new THREE.CylinderGeometry(.035, .035, 2.55, 6), S.bamboo, 13.35 * s, 1.27, (zc + dz) * s); }
          put(new THREE.PlaneGeometry(d - .3, .5), S.stalls[(flowers ? 0 : 4) + irand(0, 3)], 13.32 * s, 2.25, zc * s, 0, ROT(s, -Math.PI / 2), 0);
          if (flowers) for (let k = 0; k < 7; k++) { // buckets of marigolds, roses and tuberose on the counter
            const bz = (z0 + .4 + k * (d - .8) / 6) * s, bx = rand(13.9, 14.7) * s; put(new THREE.CylinderGeometry(.16, .12, .3, 8), S.bucket, bx, 1.1, bz);
            const fi = irand(0, S.flowers.length - 1); for (let q = 0; q < 6; q++) flowerGeo[fi].push(new THREE.IcosahedronGeometry(rand(.06, .09), 0).translate(bx + rand(-.12, .12), 1.32 + rand(0, .14), bz + rand(-.12, .12)));
          } else for (let k = 0; k < 3; k++) put(new THREE.CylinderGeometry(.12, .1, .26, 8), M.chrome, rand(13.9, 14.7) * s, 1.08, (z0 + .6 + k * 1.2) * s);
        }
        // the park: an iron railing, trees behind it, a sign at the gate
        box(16.2 * s, 24.2 * s, .2, 24.8, 1.9, M.chrome, 0, 'wall'); put(boxGeo(.04, 1.9, 24.8), M.cage, 16.2 * s, .95, 24.2 * s);
        box(26.6 * s, 11.8 * s, 20.6, .2, 1.9, M.chrome, 0, 'wall'); put(boxGeo(20.6, 1.9, .04), M.cage, 26.6 * s, .95, 11.8 * s);
        put(new THREE.PlaneGeometry(4.5, 1), flowers ? S.signs.park1 : S.signs.park2, 20 * s, 2.5, 11.68 * s, 0, s > 0 ? Math.PI : 0, 0);
        put(tplane(20.6, 24.8), G.hedge, 26.6 * s, .01, 24.2 * s, -Math.PI / 2);
        for (const [x, z, h] of parkTrees) gTree(G, R, x * s, z * s, h);
      }

      // ---- the station over the avenue's north half (only on one side: the other half has the plain viaduct) ----
      if (s > 0) {
        put(boxGeo(17, 3.2, 22), S.station, 0, 8.4 + 1.6, 24); // the concourse
        put(boxGeo(17.1, 1.2, 22.1), S.stationDark, 0, 9.6, 24); // its window band
        for (const sx of [-1, 1]) { put(boxGeo(.4, 5.2, 22), S.station, sx * 8.3, 15.8, 24); put(boxGeo(.45, .3, 22), S.stationRed, sx * 8.32, 14.2, 24); }
        put(boxGeo(18.4, .5, 23.4), S.station, 0, 18.6, 24); put(boxGeo(16.6, .3, 22), S.stationDark, 0, 18.25, 24);
        for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(7.5, 1.2), S.signs.metro, sx * 8.56, 16.6, 24, 0, sx * Math.PI / 2, 0);
        put(new THREE.PlaneGeometry(7.5, 1.2), S.signs.metro, 0, 9.6, 12.94, 0, Math.PI, 0);
      }
      for (const [x, z] of [[-6, 14.5], [6, 14.5], [-6, 33.5], [6, 33.5]]) { put(new THREE.CylinderGeometry(.35, .35, 8.4, 12), M.concrete, x * s, 4.2, z * s); solid(x * s, z * s, .7, .7, 8.4, 0, 'wall'); }
    });

    // the viaduct along the avenue (the metro train crosses it now and then, as on the street level)
    put(boxGeo(7.2, 1.3, 200), M.concrete, 0, 11.85, 0); put(boxGeo(7.2, .9, 200), M.metroSide, 0, 12.95, 0);
    solid(0, 0, 7.2, 74, 1.3, 11.2, 'wall');
    metroBuild();

    // ---- the stage in the middle of the junction: a platform with speaker stacks, a banner overhead, the speakers on it ----
    box(0, 0, 7.2, 3.2, 1.2, S.stageTop, 0, 'wall');
    for (const s of [1, -1]) {
      put(new THREE.PlaneGeometry(7.2, 1.15), S.stageCloth, 0, .6, 1.62 * s, 0, s > 0 ? 0 : Math.PI, 0);
      box(4.25 * s, 0, 1.0, 1.0, 2.5, S.black, 0, 'c-tin');
      for (const y of [.6, 1.4, 2.1]) put(new THREE.CircleGeometry(.3, 14), S.grille, 4.25 * s, y, .51, 0, 0, 0), put(new THREE.CircleGeometry(.3, 14), S.grille, 4.25 * s, y, -.51, 0, Math.PI, 0);
      put(new THREE.CylinderGeometry(.06, .06, 5.6, 8), S.bamboo, 3.5 * s, 2.8, 0); solid(3.5 * s, 0, .12, .12, 5.6, 0, 'c-pole');
      put(new THREE.PlaneGeometry(7, 1.05), S.stageBan, 0, 4.7, .03 * s, 0, s > 0 ? 0 : Math.PI, 0);
    }
    put(boxGeo(7.6, .06, 3.6), S.canopy[2], 0, 5.3, 0);
    for (const [x, z, ry, mega] of [[0, .3, 0, true], [-1.6, -.4, Math.PI, false], [1.4, .5, .2, false], [-2.6, .4, -.3, false], [2.6, -.5, Math.PI + .3, false]]) protAdd(x, z, ry, { y: 1.2, pose: mega ? 'idle' : 'fist', mega });
    flagPole(-3.2, -1.2, 3.4, false);

    // ---- the junction's name sign, and the city round about ----
    for (const s of [1, -1]) { for (const f of [0, Math.PI]) put(new THREE.PlaneGeometry(3.2, .8), S.signs.chattar, 11.6 * s, 3.4, (9.1 + (f ? .02 : -.02)) * s, 0, (s > 0 ? Math.PI : 0) + f, 0); // readable from both sides
      put(new THREE.CylinderGeometry(.05, .05, 3.4, 6), G.steel, 11.6 * s, 1.7, 9.2 * s); }
    const fl = flowerGeo.map((l, i) => l.length ? put(mergeGeometries(l), S.flowers[i], 0, 0, 0) : null);
    for (let i = 0; i < 40; i++) {
      const a = R() * Math.PI * 2, r = 55 + R() * 90, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 14 || Math.abs(z) < 12) continue;
      const w = 9 + R() * 14, d = 9 + R() * 14, h = 14 + R() * 34;
      put(boxGeo(w, h, d), pickR(R, M.facades), x, h / 2, z);
    }
  },
};

export { shahbagLevel };
