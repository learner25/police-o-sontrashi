import '../street/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { MAT, boxGeo } from '../../world/textures.js';
import { box, floorPlanes, level, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car, clothesLine, cng, drums, garbage, handcart, rickshaw, skyline, sym } from '../../world/props.js';
import { KS, stationBeam, stationBench, stationCoach, stationFlat, stationKiosk, stationLoco, stationMats, stationRib, stationSacks, stationShell, stationTea, stationTrunks } from './kit.js';
import { STD_SPAWN } from '../yard/map.js';
import { addPane } from '../../physics/glass.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- Kamalapur railway station (কমলাপুর রেলস্টেশন): the concourse under its famous roof of concrete shells on branching columns,
   a parked intercity train on each side, open platforms with canopies, freight wagons along the outer tracks ---- */
const stationLevel = {
  name: 'কমলাপুর রেলস্টেশন', sky: ['#93a9bb', '#e6d6b8'], fog: [0xcdbfa4, 24, 125], sun: [0xffe4bf, 2.9], hemi: [0xd6dde2, 0x6f6352, 1.35],
  endWin: 'পুলিশের জয়! কমলাপুর স্টেশন এখন নিরাপদ', endLose: 'সন্ত্রাসীরা কমলাপুর স্টেশন দখল করেছে',
  spawn: STD_SPAWN,
  routes: [
    [[-8, 28], [-20, 27.2], [-24.5, 20], [-24.5, 4], [-24.5, -12], [-24.5, -20], [-20, -27.2], [-5, -31]],
    [[1, 26], [0, 21], [3, 9], [-3, -9], [0, -21], [-1, -27]],
    [[8, 28], [20, 27.2], [24.5, 20], [24.5, 4], [24.5, -12], [24.5, -20], [20, -27.2], [5, -31]],
  ],
  menu: t => [V(Math.sin(t) * 12, 5.2, 33 + Math.cos(t) * 2), V(0, 5.4, 8)],
  build() {
    const M = dhakaMats(), S = stationMats(), R = seeded(41);
    floorPlanes(M.walk, M.asphalt);
    // the concourse floor, platforms with their yellow edge lines, and ballast under every track
    put(tplane(26, 38), S.terrazzo, 0, .016, 0, -Math.PI / 2);
    sym(s => {
      put(tplane(9, 58), S.plat, -24.5 * s, .02, 0, -Math.PI / 2);
      for (const ex of [-20.25, -28.75]) put(tplane(.28, 58), S.edge, ex * s, .024, 0, -Math.PI / 2);
      for (const tx of [-16.75, -32.5]) {
        put(tplane(5.6, 60), S.gravel, tx * s, .014, 0, -Math.PI / 2);
        for (const rx of [-.5, .5]) put(boxGeo(.08, .13, 59), S.rail, (tx + rx) * s, .125, 0);
        for (let z = -29.5; z <= 29.5; z += .75) put(boxGeo(1.9, .07, .24), S.sleeper, tx * s, .05, z);
        // buffer stops at both ends: steel frame, striped beam
        for (const bz of [29.6, -29.6]) {
          box(tx * s, bz * s, 2.6, .9, 1.15, MAT.barrier, 0, 'barrier');
          put(boxGeo(.25, .25, 1.6), S.rail, (tx - .9) * s, .6, (bz - Math.sign(bz) * 1.1) * s, Math.sign(bz) * .5 * s, 0, 0);
          put(boxGeo(.25, .25, 1.6), S.rail, (tx + .9) * s, .6, (bz - Math.sign(bz) * 1.1) * s, Math.sign(bz) * .5 * s, 0, 0);
        }
      }
    });

    // ---- the roof: 4 by 6 bays, each a gently arched concrete shell; every column branches into arms that hold the shells ----
    const XS = [-12, -6, 0, 6, 12], ZS = [-18, -12, -6, 0, 6, 12, 18];
    const sg = stationShell();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      const cx = XS[i] + 3, cz = ZS[j] + 3;
      put(sg, S.shell, cx, 0, cz);
      put(boxGeo(1.3, .07, .14), S.tube, cx, 6.05, cz); put(boxGeo(1.3, .07, .14), S.tube, cx, 6.05, cz + .6); // tube lights on rods
      for (const dz of [0, .6]) put(new THREE.CylinderGeometry(.012, .012, KS.top(0, 0) - 6.1, 4), S.rail, cx, (KS.top(0, 0) + 6.1) / 2, cz + dz);
    }
    for (const z of ZS) for (let i = 0; i < 4; i++) put(stationRib(6), S.shell, XS[i] + 3, 0, z);
    for (const x of XS) for (let j = 0; j < 6; j++) put(stationRib(6).rotateY(Math.PI / 2), S.shell, x, 0, ZS[j] + 3);
    for (const x of XS) for (const z of ZS) {
      put(KS.colGeo, S.col, x, 0, z);
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
        if (x + dx * 3 < -12 || x + dx * 3 > 12 || z + dz * 3 < -18 || z + dz * 3 > 18) continue; // no bay out there
        stationBeam(V(x + dx * .25, 5.1, z + dz * .25), V(x + dx * 1.3, KS.top(1 - 1.3 / 3, 1 - 1.3 / 3) - .1, z + dz * 1.3), .22, .14, S.col);
      }
      solid(x, z, .9, .9, 7.2, 0, 'wall').mat = S.col;
    }

    // ---- the concourse ----
    // the station's name over each open end, and the departure boards
    sym(s => {
      const z = 18.32 * s, ry = s > 0 ? 0 : Math.PI;
      put(new THREE.PlaneGeometry(11, 1.5), S.nameSign, 0, 5.55, z, 0, ry, 0); put(new THREE.PlaneGeometry(11, 1.5), S.nameSign, 0, 5.55, z - .03 * s, 0, ry + Math.PI, 0);
      for (const x of [-4.5, 4.5]) put(new THREE.CylinderGeometry(.03, .03, 1.5, 5), S.rail, x, 7.05, z);
      const bz = 17.2 * s, bry = s > 0 ? Math.PI : 0;
      put(boxGeo(5.2, 2.7, .16), M.darkIn, 3 * s, 4.55, bz); put(new THREE.PlaneGeometry(5, 2.5), S.board, 3 * s, 4.55, bz - .09 * s, 0, bry, 0);
      for (const x of [1, 5]) put(new THREE.CylinderGeometry(.03, .03, 2.4, 5), S.rail, x * s, 7.1, bz);
    });
    sym(s => {
      const ry = s > 0 ? 0 : Math.PI;
      // the ticket office: a long booth with counter windows facing the hall, its sign on top
      const tb = box(-6 * s, 15 * s, 9, 3, 3.1, S.booth, 0, 'wall');
      put(boxGeo(9.4, .25, 3.4), M.concrete, -6 * s, 3.22, 15 * s);
      put(new THREE.PlaneGeometry(8.4, 1.05), S.ticketSign, -6 * s, 3.85, 13.5 * s - .02 * s, 0, ry + Math.PI, 0);
      put(boxGeo(8.4, 1.05, .1), M.darkIn, -6 * s, 3.85, 13.55 * s);
      for (let k = 0; k < 5; k++) {
        const x = (-9.6 + k * 1.8) * s, fz = 13.5 * s - .012 * s;
        put(new THREE.PlaneGeometry(1.2, 1.1), M.darkIn, x, 1.75, fz, 0, ry + Math.PI, 0);
        addPane(level, new THREE.PlaneGeometry(1.14, 1.04), V(x, 1.75, 13.5 * s - .04 * s), new THREE.Euler(0, ry + Math.PI, 0), 1, tb);
        put(boxGeo(1.4, .08, .45), M.wood, x, 1.12, 13.3 * s);
        put(new THREE.PlaneGeometry(.9, .22), S.counterNo[k], x, 2.47, fz - .005 * s, 0, ry + Math.PI, 0);
      }
      // rows of steel waiting benches
      for (const bz of [3, 9]) stationBench(S, M, 9 * s, bz * s, 4.2, true);
      // a sack pile and a porter's trolley beside it, a tea stall, a newspaper kiosk, a stack of tin trunks
      stationSacks(S, -9.2 * s, 3.2 * s, 2.2, 1.6, R);
      handcart(M, R, -9 * s, 0.6 * s, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      stationTea(S, M, -9 * s, 9.2 * s, ry);
      stationKiosk(S, M, 9 * s, 15 * s, ry);
      stationTrunks(S, 3.6 * s, -3.4 * s, R);
      drums(M, R, -4 * s, -15 * s, 2);
      // a cloth banner hung between two columns, which bullets tear at
      addCloth(S.banner, V(3 * s, 6.2, 6 * s), V(1, 0, 0), 4.6, .9, 8, 3, { gain: .5 });
    });
    // the information desk wrapped round the middle column
    box(0, 0, 2.6, 2.6, 1.1, S.booth, 0, 'wall');
    put(boxGeo(2.9, .1, 2.9), M.wood, 0, 1.15, 0);
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) put(new THREE.PlaneGeometry(2.2, .5), S.infoSign, Math.sin(r) * 1.315, .72, Math.cos(r) * 1.315, 0, r, 0);

    // ---- platforms, trains and the outer tracks ----
    sym(s => {
      const ry = s > 0 ? 0 : Math.PI;
      // canopy over the platform: a row of steel columns down the middle, a shallow butterfly roof
      for (let z = -24; z <= 24; z += 8) {
        put(new THREE.CylinderGeometry(.16, .2, 4.4, 10), S.steel, -24.5 * s, 2.2, z * s); solid(-24.5 * s, z * s, .4, .4, 4.4, 0, 'c-pole');
        put(boxGeo(7.6, .18, .18), S.steel, -24.5 * s, 4.38, z * s);
      }
      for (const sd of [-1, 1]) put(boxGeo(4.3, .1, 57), S.canopy, (-24.5 + sd * 2.05) * s, 4.58 + .1, 0, 0, 0, sd * s * .07);
      for (let z = -22; z <= 22; z += 11) { put(boxGeo(1.2, .06, .12), S.tube, -24.5 * s, 4.2, z * s); }
      for (const z of [-12, 12]) {
        put(new THREE.PlaneGeometry(2.6, .62), S.platSign[s > 0 ? 0 : 1], -24.5 * s, 3.6, z * s + .02, 0, 0, 0);
        put(new THREE.PlaneGeometry(2.6, .62), S.platSign[s > 0 ? 0 : 1], -24.5 * s, 3.6, z * s - .02, 0, Math.PI, 0);
        for (const dx of [-1.1, 1.1]) put(new THREE.CylinderGeometry(.015, .015, .6, 4), S.rail, (-24.5 + dx) * s, 4.1, z * s);
      }
      // what stands on the platform: a tea stall, benches, sacks, a trolley, crates, water drums, trunks
      stationTea(S, M, -21.5 * s, 22 * s, ry + Math.PI / 2);
      stationBench(S, M, -27.6 * s, 12 * s, 3.5, false);
      stationBench(S, M, -21.4 * s, -15 * s, 3.5, false);
      stationSacks(S, -21.6 * s, 6 * s, 1.6, 2.4, R);
      handcart(M, R, -27.3 * s, -1 * s, ry);
      for (const [dx, dz, y] of [[0, 0, 0], [0, 0, 1.2], [0, 1.25, 0], [.1, -1.25, 0]]) box((-21.6 + dx) * s, (-9 + dz) * s, 1.2, 1.2, 1.2, MAT.crate, y, 'crate');
      drums(M, R, -27.3 * s, -16 * s, 3);
      stationTrunks(S, -21.6 * s, -22 * s, R);
      // the intercity train on the inner track: locomotive at the town end, then two coaches, a gap between each to slip through
      const tx = -16.75 * s, livery = s > 0 ? S.liv[0] : S.liv[1];
      stationLoco(S, M, tx, 13.1 * s, 25.5 * s, s, s > 0 ? '৬৫১১' : '৬৫২৪');
      stationCoach(S, tx, -3.6 * s, 10.8 * s, livery);
      stationCoach(S, tx, -20.2 * s, -5.8 * s, livery);
      // freight on the outer track: containers on flat wagons
      stationFlat(S, -32.5 * s, -14 * s, -1.5 * s, [MAT.c1, MAT.c2]);
      stationFlat(S, -32.5 * s, 8 * s, 14.5 * s, [MAT.c3]);
      // the boundary: a brick wall along the far side, a wall and railing across each end
      box(-36.5 * s, 0, 1, 74, 3.2, M.brick, 0, 'wall');
      box(0, 36.5 * s, 74, .6, 1.3, M.brick, 0, 'wall'); solid(0, 36.5 * s, 74, .6, 3.2, 1.3, 'c-rail');
      put(new THREE.PlaneGeometry(74, 1.9), S.fence, 0, 2.25, 36.5 * s, 0, ry, 0);
      for (let x = -36; x <= 36; x += 4) put(boxGeo(.3, 3.4, .3), M.brick, x, 1.7, 36.5 * s);
      // homeless families' washing strung up along the far wall
      for (const z of [-24, -6, 18]) {
        const a = V(-35.6 * s, 2.3, z * s), b = V(-35.6 * s, 2.4, (z + 5) * s);
        for (const p of [a, b]) put(new THREE.CylinderGeometry(.05, .06, 2.5, 6), M.bamboo, p.x, 1.25, p.z);
        clothesLine(M, R, a, b);
      }
      // the forecourt where the teams come in: a parked car, a CNG, rickshaws waiting for fares
      car(M, 10 * s, 30.3 * s, Math.PI / 2 * s);
      cng(M, -10.5 * s, 31.5 * s, ry);
      for (let i = 0; i < 3; i++) rickshaw(M, R, (-15 + i * 1.35) * s, 33.4 * s, ry);
      garbage(M, R, 22 * s, 34.5 * s);
      // more of the station beyond the wall: other trains standing in the yard, and the city behind
      for (const [x, z0, z1, li] of [[-40.5, -30, -15.6], [-40.5, -13.4, 1], [-40.5, 3.2, 17.6], [-44.5, -20, -5.6], [-44.5, -3.4, 11]]) stationCoach(S, x * s, Math.min(z0, z1) * s, Math.max(z0, z1) * s, S.liv[(li || 0) + (x < -42 ? 1 : 0)], { collide: false });
    });
    skyline(M, R, 62, 140, 38);
  },
};

export { stationLevel };
