import '../train/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { MAT, boxGeo } from '../../world/textures.js';
import { box, floorPlanes, level, pickR, put, seeded, solid, solids, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { busV, car, cng, sym, truck } from '../../world/props.js';
import { stationBeam } from '../station/kit.js';
import { STD_SPAWN } from '../yard/map.js';
import { GUL, decker, gLamp, gSignal, gTree, gulTick, gulshanMats, microbus, suv } from './kit.js';
import { addPane } from '../../physics/glass.js';

/* ---- Gulshan Avenue at rush hour (গুলশানের যানজট), level ১০: six lanes stuck solid at the Gulshan-2 circle, glass towers on
   both sides, a side road just as jammed, service lanes and parking behind the towers. Point-symmetric like the others: the
   avenue runs along z, the side road along x; the lanes leave a gap of one nav cell between them to walk the jam ---- */
const gulshanLevel = {
  name: 'গুলশানের যানজট', sky: ['#6f93c2', '#f3c08a'], fog: [0xd6b892, 26, 140], sun: [0xffc27a, 2.75], hemi: [0xcad4e0, 0x6a5a48, 1.2],
  sunPos: [-16, 34, 60], sunDisc: 0xffcf8a,
  endWin: 'পুলিশের জয়! গুলশান এভিনিউ এখন নিরাপদ', endLose: 'সন্ত্রাসীরা গুলশান এভিনিউ দখল করেছে',
  tip: 'গুলশান এভিনিউতে ভয়াবহ যানজট · আটকে থাকা গাড়ির ফাঁকে ফাঁকে লড়াই',
  civNames: ['অফিসযাত্রী', 'গাড়িচালক', 'ফুল বিক্রেতা', 'পত্রিকা হকার', 'দারোয়ান', 'পথচারী', 'অফিসযাত্রী', 'বাদাম বিক্রেতা'],
  tailGlow: 6, // brake lights on all round the jam
  jumpV: 7.8, airK: 5, // a higher jump here (1.7 m against 0.8 m elsewhere) and more steering in the air, enough to get up on a car, an SUV or a microbus; buses stay out of reach
  spawn: STD_SPAWN,
  routes: [
    [[-6, 30], [-11.8, 28.5], [-11.8, 20.5], [-24.5, 20.5], [-24.5, 10], [-24.5, 0], [-24.5, -10], [-24.5, -20.5], [-11.8, -20.5], [-11.8, -28.5], [-5, -31]],
    [[2, 29], [1.5, 22], [1.5, 12], [1.5, 7.6], [4.5, 5.5], [4.5, 0], [3.5, -3.5], [1.5, -7.6], [1.5, -14], [1.5, -22], [-2, -28.5]],
    [[5, 30], [11.8, 28.5], [11.8, 16], [11.8, 6.5], [11.8, -6.5], [11.8, -16], [11.8, -28.5], [5, -31]],
  ],
  menu: t => [V(5 + Math.sin(t * .6) * 4, 10, 21 + Math.cos(t * .5) * 3), V(-1, 1.5, 2)],
  tick: dt => gulTick(dt),
  build() {
    const M = dhakaMats(), G = gulshanMats(), R = seeded(101);
    floorPlanes(M.asphalt, M.asphalt);
    GUL.horn = 3;
    const ROT = (s, ry) => s > 0 ? ry : ry + Math.PI;
    const LEN = { car: 4.5, suv: 4.9, micro: 4.75, amb: 4.75, cng: 2.95, bus: 9.7, decker: 10.2, truck: 7.3 };
    // one vehicle of kind k at (x, z) facing ry (0 = towards -z); dyn = rocks on its springs when shot
    const veh = (k, x, z, ry, dyn = true) => {
      if (k === 'car') car(M, x, z, ry, dyn); else if (k === 'suv') suv(M, x, z, ry, dyn); else if (k === 'micro') microbus(M, x, z, ry, false, dyn);
      else if (k === 'amb') microbus(M, x, z, ry, true, dyn); else if (k === 'cng') cng(M, x, z, ry, dyn); else if (k === 'bus') busV(M, R, x, z, ry, dyn);
      else if (k === 'decker') decker(M, R, x, z, ry, dyn); else if (k === 'truck') truck(M, R, x, z, ry);
    };
    // a queue of vehicles nose to tail from a along the axis in direction dir; list = [kind, gap to the next]
    const queueZ = (s, x, ry, z0, list, dyn = () => true) => { let z = z0; for (const [k, gap = 0] of list) { z += LEN[k] / 2; veh(k, x * s, z * s, ROT(s, ry), dyn(x, z)); z += LEN[k] / 2 + gap; } };
    const queueX = (s, z, ry, x0, list, dyn) => { let x = x0; for (const [k, gap = 0] of list) { x -= LEN[k] / 2; veh(k, x * s, z * s, ROT(s, ry), dyn(x, z)); x -= LEN[k] / 2 + gap; } };
    // the edge of the map: invisible walls all round
    solid(-36.9, 0, .6, 74, 14, 0, 'wall'); solid(36.9, 0, .6, 74, 14, 0, 'wall'); solid(0, -36.9, 74, .6, 14, 0, 'wall'); solid(0, 36.9, 74, .6, 14, 0, 'wall');

    // ---- the avenue's half with z > 0 (both sides of the road); s = -1 builds the other half ----
    sym(s => {
      // pavements, kerbs, paving behind the towers
      for (const sx of [-1, 1]) {
        put(tplane(3.5, 31), M.walk, sx * 12.25 * s, .02, 21.5 * s, -Math.PI / 2);
        put(tplane(.18, 31), M.kerb, sx * 10.5 * s, .026, 21.5 * s, -Math.PI / 2);
        put(tplane(9, 29.5), G.paver, sx * 26.5 * s, .016, 22.25 * s, -Math.PI / 2);
        put(tplane(8, 4), G.paver, sx * 18 * s, .016, 20.5 * s, -Math.PI / 2);
      }
      put(tplane(26.5, 1.5), M.walk, -23.75 * s, .021, 6.75 * s, -Math.PI / 2); put(tplane(26.5, 1.5), M.walk, 23.75 * s, .021, 6.75 * s, -Math.PI / 2);
      put(tplane(26.5, .18), M.kerb, -23.75 * s, .027, 6 * s, -Math.PI / 2); put(tplane(26.5, .18), M.kerb, 23.75 * s, .027, 6 * s, -Math.PI / 2);
      // lane markings: dashes between lanes, edge lines, the double yellow along the median, a stop line and zebras
      for (const lx of [-7.5, -4.5, 4.5, 7.5]) for (let z = 7.5; z < 36; z += 5) put(tplane(.13, 2.2), M.stripe, lx * s, .022, (z + 1.1) * s, -Math.PI / 2);
      for (const lx of [-10.2, 10.2]) put(tplane(.13, 30), M.stripe, lx * s, .022, 21.5 * s, -Math.PI / 2);
      for (const lx of [-.72, .72]) put(tplane(.12, 21), G.yellow, lx * s, .022, 17 * s, -Math.PI / 2);
      put(tplane(9.6, .35), M.stripe, -5.5 * s, .022, 6.65 * s, -Math.PI / 2);
      for (let x = -9.75; x <= 9.8; x += 1.1) { put(tplane(.55, 2.6), M.stripe, x * s, .021, 8.3 * s, -Math.PI / 2); put(tplane(.55, 2.6), M.stripe, x * s, .021, 31.2 * s, -Math.PI / 2); }

      // the median: a kerbed planter with a clipped hedge, trees and tall lamps, broken for a U-turn
      for (const [z0, z1] of [[7, 20], [24, 27.5]]) {
        const zc = (z0 + z1) / 2, d = z1 - z0;
        put(boxGeo(1.2, .5, d), M.kerb, 0, .25, zc * s); put(boxGeo(1.0, .44, d - .2), G.hedge, 0, .72, zc * s);
        solid(0, zc * s, 1.2, d, .92, 0, 'wall').mat = G.hedge;
      }
      gTree(G, R, 0, 10 * s, 8); gTree(G, R, 0, 17 * s, 7.5); gTree(G, R, 0, 26 * s, 7);
      gLamp(G, 0, 13.5 * s, [-1, 1]); gLamp(G, 0, 24.6 * s, [-1, 1]);

      // ---- the jam on the avenue: three lanes each way, nose to tail; x < 0 heads for the circle (-z), x > 0 away from it ----
      queueZ(s, -3, 0, 7, [['suv', 1.2], ['car', 2.6], ['car']]);
      queueZ(s, -6, 0, 7, [['decker', 2.4], ['suv']]);
      queueZ(s, -9, 0, 7, [['cng', .8], ['car', 2.5], ['micro', 1.1], ['cng']]);
      queueZ(s, 3, Math.PI, 7, [['car', 1.0], ['amb', 2.4], ['suv']]);
      queueZ(s, 6, Math.PI, 7, [['bus', 2.2], ['car', .9], ['cng']]);
      queueZ(s, 9, Math.PI, 7, [['car', 2.4], ['truck', 1.2], ['cng']]);
      // in the box: a car and a CNG that tried to cross on the side road and got stuck
      veh('car', -6.5 * s, 4 * s, ROT(s, Math.PI / 2)); veh('cng', 7.2 * s, 1 * s, ROT(s, Math.PI / 2));
      // the closed end of the avenue: water-filled barriers, a car pulled over, police fencing on the pavements
      for (let x = -9.9, k = 0; x < 10; x += 2.2, k++) box(x * s, 35.7 * s, 1.9, .55, .9, G.jersey[k % 2], 0, 'barrier');
      veh('suv', 7.8 * s, 32.4 * s, ROT(s, Math.PI + .05));
      for (const sx of [-1, 1]) for (let x = 10.8; x < 14; x += 1.05) put(boxGeo(1.0, 1.0, .05), MAT.barrier, sx * x * s, .5, 36.2 * s);
      // an overhead sign on a gantry for the traffic heading to the circle
      for (const gx of [-10.85, 10.85]) { put(new THREE.CylinderGeometry(.13, .15, 6.4, 8), G.steel, gx * s, 3.2, 29.5 * s); solid(gx * s, 29.5 * s, .3, .3, 6.4, 0, 'c-pole'); }
      put(boxGeo(21.8, .25, .25), G.steel, 0, 6.3, 29.5 * s);
      put(new THREE.PlaneGeometry(9.6, 1.8), G.roadSign, -5.3 * s, 5.3, 29.62 * s, 0, ROT(s, 0), 0);
      // corner signals, all on red
      gSignal(G, -10.75 * s, 6.75 * s, ROT(s, 0)); gSignal(G, 10.75 * s, 6.75 * s, ROT(s, Math.PI / 2));

      // ---- each side of the avenue: a tower row with shops, a pavement with trees, a service lane and older blocks behind ----
      for (const sx of [-1, 1]) {
        const fx = sx * 14, ry = sx < 0 ? Math.PI / 2 : -Math.PI / 2; // the shop fronts face the road
        for (const [z0, z1, h0, h1] of [[7.5, 18.5, 42, 66], [22.5, 36.6, 30, 50]]) {
          const zc = (z0 + z1) / 2, d = z1 - z0, H = h0 + R() * (h1 - h0), tm = pickR(R, G.towers);
          const pod = box(sx * 18 * s, zc * s, 8, d, 5.6, G.granite, 0, 'wall');
          box(sx * 18.3 * s, zc * s, 7.4, d - .6, H - 5.6, tm, 5.6, 'c-glass').mat = tm;
          put(boxGeo(8.4, .5, d + .4), M.concrete, sx * 18 * s, 5.85, zc * s);
          put(boxGeo(7.6, .9, d - .4), M.concrete, sx * 18.3 * s, H + .45, zc * s);
          if (R() < .6) { put(new THREE.CylinderGeometry(.05, .08, 8, 6), G.steel, sx * 19 * s, H + 4.9, (zc + 2) * s); put(new THREE.SphereGeometry(.18, 8, 6), G.redLamp, sx * 19 * s, H + 9, (zc + 2) * s); }
          else put(new THREE.CylinderGeometry(2.6, 2.6, .12, 24), G.yellow, sx * 18.3 * s, H + .96, zc * s);
          // the shop fronts: a dark interior behind a pane of glass, aluminium frames, a lit sign above, an awning now and then
          for (let zz = z0 + 2; zz + 1.6 < z1; zz += 3.6) {
            const Z = (zz + .8) * s, X = (fx + sx * -.012) * s;
            put(new THREE.PlaneGeometry(3.1, 3.2), M.darkIn, X, 1.7, Z, 0, ROT(s, ry), 0);
            addPane(level, new THREE.PlaneGeometry(3.0, 3.0), V(X + -sx * s * .03, 1.7, Z), new THREE.Euler(0, ROT(s, ry), 0), 1, pod);
            for (const dz of [-1.58, 1.58]) put(boxGeo(.1, 3.3, .1), G.steel, X + -sx * s * .05, 1.7, Z + dz * s);
            put(new THREE.PlaneGeometry(3.3, .7), pickR(R, G.shopSigns), X + -sx * s * .05, 3.85, Z, 0, ROT(s, ry), 0);
            if (R() < .35) put(new THREE.PlaneGeometry(3.3, 1.1).rotateX(Math.PI / 2 + .35), pickR(R, M.tarps), X + -sx * s * .55, 3.3, Z, 0, ROT(s, ry), 0);
          }
        }
        // a big screen on the second tower and the name of the place on the first
        put(new THREE.PlaneGeometry(7, 3.6), G.boards[sx < 0 ? 0 : 1], (fx - sx * .32) * s, 11, 29 * s, 0, ROT(s, ry), 0);
        put(new THREE.PlaneGeometry(5, 1.1), pickR(R, G.shopSigns), (fx - sx * .32) * s, 8, 12 * s, 0, ROT(s, ry), 0);
        // pavement trees and lamps (kept 1.5 m from the kerb so the pavement stays walkable), a bus shelter on one side, a kiosk on the other
        for (const z of [10.5, 16, 25.5, 32]) gTree(G, R, sx * 13.4 * s, z * s, 6 + R() * 1.5);
        for (const z of [13.2, 28.8]) gLamp(G, sx * 13.6 * s, z * s, [-sx * s]);
        if (sx < 0) {
          put(boxGeo(2.1, .06, 3.4), G.steel, -12.9 * s, 2.5, 22.6 * s);
          box(-13.85 * s, 22.6 * s, .08, 3.2, 2.4, G.steel, 0, 'c-pole');
          box(-13.4 * s, 22.6 * s, .45, 2.4, .45, G.steel, 0, 'c-pole');
          put(new THREE.PlaneGeometry(3.0, 1.5), G.boards[2], -13.8 * s, 1.5, 22.6 * s, 0, ROT(s, Math.PI / 2), 0);
        } else {
          box(13.6 * s, 23.8 * s, .9, 1.4, 2.1, G.green, 0, 'wall');
          put(boxGeo(1.4, .08, 2.0), M.tarps[3], 13.5 * s, 2.25, 23.8 * s);
          for (let k = 0; k < 6; k++) put(boxGeo(.3, .02, .42), M.junk[4], 13.12 * s, 1.1 + k * .14, (23.3 + (k % 3) * .35) * s, 0, 0, .5 * s);
        }
        // service lane behind the towers: cars parked nose-in against the back blocks, a guard's booth, a generator
        for (const z of [9.3, 11.9, 14.5, 25.2, 27.8, 33.4]) car(M, sx * 28.7 * s, z * s, ROT(s, sx < 0 ? Math.PI / 2 : -Math.PI / 2), false);
        box(sx * 29.6 * s, 20.5 * s, 1.8, 2.8, 2.0, M.concrete, 0, 'c-tin');
        box(sx * 29.8 * s, 30.6 * s, 1.4, 1.6, 2.3, M.plasters[3], 0, 'wall');
        put(new THREE.PlaneGeometry(.8, .5), M.glass, (sx * 29.8 - sx * .71) * s, 1.6, 30.6 * s, 0, ROT(s, -ry), 0);
        for (const [z0, z1] of [[7.5, 17.2], [17.6, 26.2], [26.6, 36.6]]) {
          const h = 14 + R() * 16, zc = (z0 + z1) / 2;
          box(sx * 33.8 * s, zc * s, 5.6, z1 - z0, h, pickR(R, M.facades), 0, 'wall');
          put(boxGeo(5.8, .5, z1 - z0 + .2), M.concrete, sx * 33.8 * s, h + .25, zc * s);
          if (R() < .7) put(new THREE.CylinderGeometry(.7, .7, 1.2, 12), M.tank, sx * 34.5 * s, h + 1.1, (zc + rand(-2, 2)) * s);
        }
      }

      // ---- the side road (x < 0 here; s = -1 gives x > 0): two lanes each way, as stuck as the avenue ----
      const deep = x => Math.abs(x) < 24; // vehicles near the middle rock when shot, the far ones are part of the scenery
      queueX(s, 4, Math.PI / 2, -14.6, [['suv', 1.0], ['cng', 2.2], ['car', 1.0], ['micro']], deep);
      queueX(s, 1, Math.PI / 2, -14.6, [['car', 1.0], ['cng', 2.6], ['car', 1.0], ['suv']], deep);
      queueX(s, -1, -Math.PI / 2, -14.6, [['micro', 1.0], ['cng', 2.4], ['car', 1.0], ['car']], deep);
      queueX(s, -4, -Math.PI / 2, -14.6, [['cng', 1.0], ['car', 2.6], ['truck']], deep);
      for (const [z, a] of [[4, 0], [1, 0], [-1, 0], [-4, 0]]) for (let x = -36; x < -14.2; x += 5) put(tplane(2.2, .13), M.stripe, (x + 1.1) * s, .022, (z > 0 ? 2.5 : -2.5) * s, -Math.PI / 2 + a);
      put(tplane(22, .13), M.stripe, -25.3 * s, .022, 0, -Math.PI / 2);
      for (let z = -5.5; z <= 5.6; z += 1.1) put(tplane(2.6, .55), M.stripe, -12.3 * s, .021, z * s, -Math.PI / 2);
      put(tplane(.35, 5.6), M.stripe, -14.4 * s, .022, 3 * s, -Math.PI / 2);

      // ---- beyond the barriers: the avenue goes on, still jammed, more towers (scenery, nothing to bump into) ----
      const n0 = solids.length;
      for (const [x, ry] of [[-3, 0], [-6, 0], [-9, 0], [3, Math.PI], [6, Math.PI], [9, Math.PI]]) {
        let z = 39 + R() * 2;
        while (z < 78) { const k = pickR(R, ['car', 'car', 'suv', 'micro', 'cng', 'car', 'bus']); if (k === 'bus') { busV(M, R, x * s, (z + 4.85) * s, ROT(s, ry), false); z += 9.7; } else { veh(k, x * s, (z + LEN[k] / 2) * s, ROT(s, ry), false); z += LEN[k]; } z += .8 + R() * 1.6; }
      }
      solids.splice(n0);
      for (let k = 0; k < 4; k++) {
        const z = (44 + k * 15) * s;
        for (const bx of [-18, 18]) { const h = 30 + R() * 45; put(boxGeo(8, h, 13), pickR(R, G.towers), bx * s, h / 2, z); put(boxGeo(8.4, 5.6, 13.4), G.granite, bx * s, 2.8, z); }
        put(boxGeo(1.2, .9, 13), G.hedge, 0, .45, z);
      }
    });

    // ---- the Gulshan-2 circle: a round planter with a steel spire, the name on two signs ----
    put(new THREE.CylinderGeometry(2.8, 2.9, .45, 32), M.kerb, 0, .225, 0); put(new THREE.CylinderGeometry(2.6, 2.6, .12, 32), G.hedge, 0, .5, 0);
    solid(0, 0, 5.4, 2.4, .5, 0, 'wall').mat = M.concrete; solid(0, 0, 2.4, 5.4, .5, 0, 'wall').mat = M.concrete;
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; stationBeam(V(Math.cos(a) * 1.0, .5, Math.sin(a) * 1.0), V(Math.cos(a + 1.2) * .15, 8.5, Math.sin(a + 1.2) * .15), .16, .05, G.steel); }
    put(new THREE.CylinderGeometry(.5, .6, 1.2, 12), M.concrete, 0, 1.1, 0); solid(0, 0, 1.3, 1.3, 8, 0, 'c-pole');
    for (const s of [1, -1]) {
      put(new THREE.PlaneGeometry(2.2, .55), G.circleSign, 0, 1.05, 2.2 * s, -.1 * s, s > 0 ? 0 : Math.PI, 0);
      for (const px of [-.9, .9]) put(new THREE.CylinderGeometry(.03, .03, .9, 6), G.steel, px, .7, 2.18 * s);
    }
    // the city round about: more glass towers between the older blocks
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, r = 50 + R() * 100, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 26) continue;
      const w = 9 + R() * 14, d = 9 + R() * 14, glass = R() < .6, h = glass ? 34 + R() * 70 : 14 + R() * 30;
      put(boxGeo(w, h, d), glass ? pickR(R, G.towers) : pickR(R, M.facades), x, h / 2, z);
    }
  },
};

export { gulshanLevel };
