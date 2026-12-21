import '../yard/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, irand, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { box, floorPlanes, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { bricks, clothesLine, drums, garbage, handcart, rickshaw, skyline, sym, wireBundle } from '../../world/props.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- Dhaka slum (বস্তি): tin shacks, alleys, a yard with a tube well, high-rises behind ---- */
const slumLevel = {
  name: 'ঢাকার বস্তি', sky: ['#7f93a6', '#e6c9a0'], fog: [0xc8b08a, 17, 100], sun: [0xffc98f, 2.8], hemi: [0xc2ccd6, 0x6b5236, 1.15],
  spawn: { p: [0, 31], a: [[-4, 31.5], [4, 31.5], [0, 34]], b: [[0, -31], [-4, -31.5], [4, -31.5], [0, -34]] },
  routes: [
    [[-8, 30], [-27.75, 26], [-27.75, 14], [-27.75, 0], [-27.75, -14], [-27.75, -26], [-10, -31]],
    [[0, 26], [0, 14], [-5, 0], [0, -14], [0, -26], [2, -31]],
    [[8, 30], [14, 26], [14, 12], [14, 0], [14, -12], [14, -26], [7, -31]],
  ],
  menu: t => [V(Math.sin(t) * 14, 13, 16 + Math.cos(t) * 10), V(0, 1, 0)],
  build() {
    const M = dhakaMats(), R = seeded(11);
    floorPlanes(M.mud, M.mud);
    // tin fence around the edge
    for (const [x, z, w, d] of [[0, -36.5, 75, 1], [0, 36.5, 75, 1], [-36.5, 0, 1, 72], [36.5, 0, 1, 72]]) box(x, z, w, d, 3.4, M.tins[1], 0, 'c-tin');
    // columns of shacks between the alleys, for the x < 0 half; the other half is the point mirror
    const COLS = [
      { x0: -36, x1: -29.2, gaps: [] },
      { x0: -26.3, x1: -15.7, gaps: [[17, 19.2], [3, 5.2], [-11.2, -9], [-23.2, -21]] },
      { x0: -12.3, x1: -2, gaps: [[19, 21.5], [-6.2, 6.2], [-18.2, -15.8]] },
    ];
    const shack = (s, x, z, w, d, h, door) => {
      const X = x * s, Z = z * s, wallM = R() < .14 ? M.brick : R() < .2 ? M.chatai : pickR(R, M.tins);
      box(X, Z, w, d, h, wallM, 0, wallM === M.brick ? 'wall' : 'c-tin');
      const tilt = (R() - .5) * .14;
      put(boxGeo(w + .55, .05, d + .55), R() < .8 ? M.roofTin : pickR(R, M.tins), X, h + .05, Z, tilt, 0, 0);
      if (R() < .35) put(new THREE.PlaneGeometry(w * .7, d * .6), pickR(R, M.tarps), X + rand(-.3, .3), h + .12, Z, -Math.PI / 2 + tilt, 0, rand(-.3, .3));
      for (let i = 0; i < 2 + irand(0, 3); i++) put(boxGeo(.22, .07, .11), M.brick, X + rand(-w / 3, w / 3), h + .12, Z + rand(-d / 3, d / 3), 0, rand(0, 3), 0);
      if (h > 4) { // second floor: bamboo rail and a hanging sheet
        const fx = X + (door * s) * (w / 2 + .35);
        put(new THREE.BoxGeometry(.06, .06, d * .9), M.bamboo, fx, 3.5, Z); put(new THREE.BoxGeometry(.06, .06, d * .9), M.bamboo, fx, 3.0, Z);
        put(new THREE.BoxGeometry(.7, .08, d * .9), M.bamboo, X + (door * s) * (w / 2 + .3), 2.75, Z);
      }
      // doorway with a cloth curtain on the alley side
      const dz = Z + rand(-d / 4, d / 4), fx = X + (door * s) * (w / 2 + .012);
      put(new THREE.PlaneGeometry(.95, 1.9), M.darkIn, fx, .95, dz, 0, door * s > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      { const nx = door * s; addCloth(pickR(R, M.cloths), V(fx + nx * .03, 1.9, dz - .1), V(0, 0, 1), .75, 1.5, 3, 5, { gain: .35, plane: [V(nx, 0, 0), (fx + nx * .015) * nx] }); }
    };
    for (const C of COLS) {
      const segs = []; let z = -27;
      const gaps = [...C.gaps].sort((a, b) => a[0] - b[0]);
      for (const [g0, g1] of gaps) { if (g0 > z) segs.push([z, g0]); z = g1; }
      if (z < 27) segs.push([z, 27]);
      for (const [z0, z1] of segs) {
        let zz = z0;
        while (zz < z1 - 1.6) {
          const len = Math.min(z1 - zz, 3 + R() * 2.6), gap = .25 + R() * .45;
          const zc = zz + len / 2, wcol = C.x1 - C.x0;
          const parts = wcol > 8 ? [[C.x0, C.x0 + wcol * (.42 + R() * .16) - .25], [null, C.x1]] : [[C.x0, C.x1]];
          if (parts.length === 2) parts[1][0] = parts[0][1] + .5;
          for (const [a, b] of parts) {
            const w = b - a - R() * .4, cx = (a + b) / 2, h = R() < .2 ? 5 + R() * .6 : 2.4 + R() * .8;
            const door = (cx - C.x0) < (C.x1 - cx) ? (C.x0 < -30 ? 1 : -1) : 1;
            const ld = len - gap;
            sym(s => shack(s, cx, zc, w, ld, h, door));
          }
          zz += len + gap;
        }
      }
    }
    // the yard: tube wells, water drums, brick stacks, a rickshaw van
    sym(s => {
      put(boxGeo(1.8, .12, 1.8), M.concrete, -6 * s, .06, 2.5 * s);
      put(new THREE.CylinderGeometry(.09, .12, 1.0, 10), M.pump, -6 * s, .6, 2.5 * s); put(new THREE.BoxGeometry(.06, .06, .7), M.pump, -6 * s, 1.05, 2.5 * s + .3 * s, .4 * s, 0, 0);
      solid(-6 * s, 2.5 * s, .5, .5, 1.1, 0, 'c-pump');
      drums(M, R, -3.5 * s, 4.2 * s, 3); bricks(M, -9.5 * s, -2.8 * s, 2.2, 1.0, 1.1); bricks(M, -9.5 * s, -1.4 * s, 1.0, .8, .6);
      rickshaw(M, R, -8.5 * s, 3.8 * s, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      // spawn zone cover
      drums(M, R, -6 * s, 28.5 * s, 4); bricks(M, 6 * s, 29 * s, 2.4, 1, 1.1); garbage(M, R, -19 * s, 30.5 * s); garbage(M, R, 21 * s, 31.5 * s);
      box(12 * s, 28.8 * s, 4, .5, 1.15, M.brick); box(-13 * s, 32.5 * s, .5, 3, 1.15, M.brick);
      handcart(M, R, 24 * s, 29.5 * s, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    });
    // the community water tank in the middle of the yard: brick base, black tank, a painted notice
    box(0, 0, 4.4, 4.4, 2.4, M.brick, 0, 'wall');
    put(boxGeo(4.6, .15, 4.6), M.concrete, 0, 2.47, 0);
    put(new THREE.CylinderGeometry(1.3, 1.3, 1.9, 18), M.tank, 0, 3.5, 0); put(new THREE.CylinderGeometry(.35, .35, .2, 12), M.tank, 0, 4.55, 0);
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) put(new THREE.PlaneGeometry(3.6, .9), M.tankNote, Math.sin(r) * 2.215, 1.35, Math.cos(r) * 2.215, 0, r, 0);
    put(new THREE.CylinderGeometry(.05, .05, 2.6, 6), M.chrome, 2.25, 1.3, 1.6);
    // open drain with planks along the centre alley
    put(tplane(.7, 54), M.drain, 1.15, .012, 0, -Math.PI / 2);
    for (let z = -25; z < 26; z += 5) put(boxGeo(1.0, .04, .3), M.wood, 1.15, .03, z + rand(-1, 1));
    // clotheslines and electric tangles over the alleys
    for (let i = 0; i < 26; i++) {
      const lx = pickR(R, [-27.75, -14, 0, 14, 27.75]), z = -26 + R() * 52, half = lx === 0 ? 2.2 : 1.6;
      clothesLine(M, R, V(lx - half, 2.65 + R() * .3, z), V(lx + half, 2.65 + R() * .3, z + rand(-1.5, 1.5)));
    }
    for (let z = -27; z < 27; z += 9) for (const lx of [-14, 0, 14]) {
      sym(s => { if (s < 0 && lx === 0) return; put(new THREE.CylinderGeometry(.07, .09, 6.5, 6), M.bamboo, (lx + 1.4) * s, 3.25, z * s); solid((lx + 1.4) * s, z * s, .2, .2, 6.5, 0, 'wall'); });
      wireBundle(V(lx + 1.4, 6.2, z), V(lx + 1.4, 6.2, z + 9), R, 4); wireBundle(V(-lx - 1.4, 6.2, -z), V(-lx - 1.4, 6.2, -z - 9), R, 4);
    }
    // the city towering behind, and a lake on one side
    skyline(M, R, 55, 130, 46, (x, z) => x < -60 && Math.abs(z) < 50);
    put(tplane(120, 140), M.water, -105, .05, 0, -Math.PI / 2);
  },
};

export { slumLevel };
