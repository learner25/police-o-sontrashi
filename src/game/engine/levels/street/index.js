import '../slum/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { MAT, boxGeo } from '../../world/textures.js';
import { box, floorPlanes, level, pickR, put, seeded, solid, solids, tplane, wire } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { bricks, busV, car, cng, drums, garbage, handcart, pole, rickshaw, skyline, sym, truck, wireBundle } from '../../world/props.js';
import { STD_SPAWN } from '../yard/map.js';
import { metroBuild, metroTick } from './metro.js';
import { addPane } from '../../physics/glass.js';
import { addCloth } from '../../physics/cloth.js';

/* ---- busy Dhaka street (ঢাকার রাস্তা): a jammed main road, shops, wires, a footbridge, back lanes ---- */
const streetLevel = {
  name: 'ঢাকার রাস্তা', sky: ['#a3b2be', '#ddd3bd'], fog: [0xc6b99f, 19, 100], sun: [0xfff0d2, 2.7], hemi: [0xd4dbe0, 0x6e665a, 1.25],
  spawn: STD_SPAWN,
  routes: [
    [[-6, 26], [-13, 15.5], [-20, 15.5], [-19.5, 4], [-19.5, -8], [-21, -16.5], [-13, -16.5], [-6, -27]],
    [[3, 24], [1.5, 15], [6.6, 8], [6.6, -6], [-1.5, -15], [-3, -27]],
    [[4, 26], [13, 16.5], [21, 16.5], [19.5, 8], [19.5, -4], [20, -15.5], [13, -15.5], [6, -27]],
  ],
  menu: t => [V(5.5 + Math.sin(t) * 1.5, 4.2, 20 + Math.cos(t * .8) * 8), V(0, 3, 0)],
  tick: dt => metroTick(dt), // the metro train crossing the viaduct now and then
  build() {
    const M = dhakaMats(), R = seeded(29);
    floorPlanes(M.asphalt, M.asphalt);
    // the edges: barricades across the road at both ends, invisible walls on the sides behind the back buildings
    solid(-36.5, 0, 1, 74, 12, 0, 'wall'); solid(36.5, 0, 1, 74, 12, 0, 'wall');
    sym(s => {
      box(0, 36.5 * s, 36, .3, 3, M.tins[3], 0, 'c-tin'); box(-27 * s, 36.5 * s, 18, .3, 3, M.tins[0], 0, 'c-tin'); box(27 * s, 36.5 * s, 18, .3, 3, M.tins[0], 0, 'c-tin');
      put(new THREE.PlaneGeometry(9, 2.25), M.ads[5], 0, 1.6, 36.32 * s, 0, s > 0 ? Math.PI : 0, 0);
      // sidewalks and kerb paint
      put(tplane(2, 72), M.walk, -9 * s, .02, 0, -Math.PI / 2);
      put(tplane(.15, 72), M.kerb, -8 * s, .025, 0, -Math.PI / 2);
      put(tplane(9, 72), M.mud, -22.5 * s, .015, 0, -Math.PI / 2);
      // zebra crossing near each spawn
      for (let x = -7; x <= 7; x += 1.4) put(new THREE.PlaneGeometry(.7, 3), M.stripe, x, .02, 26 * s, -Math.PI / 2);
      // road divider
      box(0, 15 * s, .45, 10, .7, MAT.barrier, 0, 'barrier');
      // street-facing building row with shops (faces +x for s = 1)
      for (const [z0, z1] of [[18, 36], [3, 13], [-12, -4], [-36, -21]]) {
        const zc = (z0 + z1) / 2, d = z1 - z0, h = 9 + Math.floor(R() * 3) * 3.2, fac = pickR(R, M.facades);
        const bs = box(-14 * s, zc * s, 8, d, h, fac, 0, 'wall');
        put(boxGeo(8.2, .6, d + .2), M.concrete, -14 * s, h + .3, zc * s);
        if (R() < .7) put(new THREE.CylinderGeometry(.6, .6, 1.1, 12), M.tank, -15 * s, h + 1.15, (zc + rand(-2, 2)) * s);
        const face = -10 * s + .012 * s, ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
        for (let zz = z0 + 1.7; zz < z1 - 1.4; zz += 3.2) {
          const Z = zz * s;
          if (R() < .45) { put(new THREE.PlaneGeometry(2.8, 2.6), M.darkIn, face, 1.3, Z, 0, ry, 0); addPane(level, new THREE.PlaneGeometry(2.7, 2.1), V(face + s * .025, 1.3, Z), new THREE.Euler(0, ry, 0), 1, bs); for (let k = 0; k < 4; k++) put(boxGeo(.4, .3, .5), pickR(R, M.junk), face + s * .3, .3 + k * .45, Z + rand(-1, 1)); }
          else put(tplane(2.8, 2.6), M.shutter, face, 1.3, Z, 0, ry, 0);
          put(new THREE.PlaneGeometry(2.9, .72), pickR(R, M.signs), face + s * .04, 3.15, Z, 0, ry, 0);
          if (R() < .5) put(new THREE.PlaneGeometry(2.9, 1.1).rotateX(Math.PI / 2 + .35), pickR(R, M.tarps), face + s * .52, 2.72, Z, 0, ry, 0);
        }
        for (let f = 1; f * 3.2 < h - 1; f++) if (R() < .5) {
          const bz = (z0 + 2 + R() * (d - 4)) * s, by = f * 3.2 + .05;
          put(boxGeo(.9, .1, 2.6), M.concrete, -9.55 * s, by, bz); put(boxGeo(.05, .8, 2.6), M.chrome, -9.1 * s, by + .45, bz);
          if (R() < .6) for (let k = 0; k < 3; k++) addCloth(pickR(R, M.cloths), V(-9.05 * s, by + .88, bz + (k - 1) * .7), V(0, 0, 1), .5, .7, 2, 3, { gain: .8, plane: [V(s, 0, 0), -9.07] });
        }
      }
      // back buildings
      for (const [z0, z1] of [[-36, -24.2], [-23.8, -10.2], [-9.8, 4.2], [4.6, 18.2], [18.6, 36]]) {
        const h = 8 + R() * 6; box(-31.5 * s, (z0 + z1) / 2 * s, 9, z1 - z0, h, pickR(R, M.plasters), 0, 'wall');
        put(boxGeo(9.2, .5, z1 - z0 + .2), M.concrete, -31.5 * s, h + .25, (z0 + z1) / 2 * s);
      }
      // the jam
      busV(M, R, -4.2 * s, 14.5 * s, s > 0 ? 0 : Math.PI);
      cng(M, -5.6 * s, 1.5 * s, s > 0 ? 0 : Math.PI);
      rickshaw(M, R, -1.2 * s, 21 * s, s > 0 ? .0 : Math.PI);
      cng(M, 7.3 * s, 26 * s, s > 0 ? Math.PI : 0);
      rickshaw(M, R, 5 * s, 8 * s, s > 0 ? Math.PI : 0);
      rickshaw(M, R, 6.4 * s, 19 * s, s > 0 ? Math.PI : 0);
      car(M, 3.6 * s, 13.5 * s, s > 0 ? Math.PI : 0);
      // back lane clutter
      truck(M, R, -22.5 * s, 8 * s, s > 0 ? 0 : Math.PI);
      handcart(M, R, -24.5 * s, 25 * s, s > 0 ? 0 : Math.PI);
      garbage(M, R, -25.2 * s, -1 * s); drums(M, R, -19.2 * s, 22 * s, 3); bricks(M, -25 * s, -9 * s, 2.0, 1.0, 1.1);
      for (let i = 0; i < 3; i++) rickshaw(M, R, (-25.6 + i * 1.3) * s, 30.5 * s, s > 0 ? 0 : Math.PI);
      // tea stall on the sidewalk
      box(-9.1 * s, 25 * s, 1.0, 1.8, 1.0, M.wood, 0, 'wall');
      put(new THREE.CylinderGeometry(.12, .15, .3, 10), M.chrome, -9.1 * s, 1.15, 24.6 * s);
      put(new THREE.PlaneGeometry(1.6, 2.4), M.tarps[1], -9.1 * s, 2.3, 25 * s, -Math.PI / 2 + .2, 0, 0);
      put(new THREE.PlaneGeometry(1.5, .4), M.signs[8], -8.58 * s, 1.75, 25 * s, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      // footbridge stairs
      for (let k = 0; k < 12; k++) put(boxGeo(1.25, (k + 1) * .45, .48), M.concrete, -9.35 * s, (k + 1) * .225, (6.8 - k * .48) * s);
      solid(-9.35 * s, 4.15 * s, 1.3, 5.7, 5.4, 0, 'wall');
      // electric poles along the kerb with the famous wire tangles, and across the street now and then
      const tops = [];
      for (let z = -28; z <= 28; z += 8) tops.push(pole(M, R, -9.7 * s, z * s, R() < .3));
      for (let i = 0; i + 1 < tops.length; i++) wireBundle(tops[i], tops[i + 1], R, 9);
      for (let i = 0; i < tops.length; i += 2) { const a = tops[i]; if (s > 0) wireBundle(a, V(-a.x, a.y - .5, a.z), R, 3); wireBundle(a, V(a.x - 4 * s, a.y - 3, a.z + rand(-2, 2)), R, 3); }
      // bunting across the road
      const b0 = V(-10 * s, 6.6, 22 * s), b1 = V(10 * s, 6.6, 22.5 * s); wire(b0, b1, .5, 12);
      for (let i = 1; i < 26; i++) { const t = i / 26, p = b0.clone().lerp(b1, t); p.y -= .5 * 4 * t * (1 - t); addCloth(M.flags[i % M.flags.length], V(p.x, p.y - .01, p.z), V(1, 0, 0), .28, .32, 2, 2, { gain: 1.8 }); }
      // rooftop billboard
      put(new THREE.BoxGeometry(.15, 3, .15), M.chrome, -12 * s, 13.5, 30 * s); put(new THREE.BoxGeometry(.15, 3, .15), M.chrome, -12 * s, 13.5, 24 * s);
      put(new THREE.PlaneGeometry(7, 2.2), pickR(R, M.ads.slice(1, 5)), -11.9 * s, 15.2, 27 * s, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      // the street carries on past the barricades
      for (let k = 0; k < 4; k++) {
        const z = (44 + k * 14) * s;
        for (const bx of [-14, 14]) { const h = 12 + R() * 12; put(boxGeo(8, h, 12), pickR(R, M.facades), bx, h / 2, z); }
      }
      busV(M, R, -4 * s, 46 * s, s > 0 ? 0 : Math.PI, false); busV(M, R, 4 * s, 58 * s, s > 0 ? Math.PI : 0, false); solids.splice(-2, 2);
    });
    // metro rail construction in the middle of the road: a fenced work zone around a pier, the viaduct overhead
    solid(0, 0, 8, 16, 3, 0, 'c-tin');
    for (const [x, z, w, d] of [[-4, 0, .12, 16], [4, 0, .12, 16], [0, -8, 8, .12], [0, 8, 8, .12]]) put(boxGeo(w, 3, d), M.metroFence, x, 1.5, z);
    for (const s of [1, -1]) {
      put(new THREE.PlaneGeometry(15.4, 1.0), M.metroBan, 4.07 * s, 2.0, 0, 0, s * Math.PI / 2, 0);
      put(new THREE.PlaneGeometry(7.6, 1.0), M.metroBan, 0, 2.0, 8.07 * s, 0, s > 0 ? 0 : Math.PI, 0);
      for (let x = -3.6; x <= 3.6; x += 1.2) put(new THREE.CylinderGeometry(.04, .04, 3.2, 6), M.chrome, x, 1.6, 8.1 * s);
    }
    for (const z of [-96, -72, -48, -24, 0, 24, 48, 72, 96]) {
      put(new THREE.CylinderGeometry(1.1, 1.25, 11, 20), M.concrete, 0, 5.5, z);
      put(boxGeo(6.4, 1.2, 2.6), M.concrete, 0, 10.6, z);
      if (z && Math.abs(z) < 37) solid(0, z, 2.2, 2.2, 11, 0, 'wall');
    }
    put(boxGeo(7.2, 1.3, 200), M.concrete, 0, 11.85, 0); put(boxGeo(7.2, .9, 200), M.metroSide, 0, 12.95, 0);
    solid(0, 0, 7.2, 74, 1.3, 11.2, 'wall');
    // a yellow excavator arm reaching over the fence
    put(boxGeo(.35, .35, 5), M.truckCab, -1.6, 4.2, 3.8, -.5, 0, 0); put(boxGeo(.3, .3, 3), M.truckCab, -1.6, 4.5, 7.2, .7, 0, 0);
    // footbridge across the middle of the road
    box(0, 0, 20.4, 2.6, .35, M.concrete, 5.4, 'wall');
    for (const zz of [-1.25, 1.25]) put(boxGeo(20.4, .9, .08), M.chrome, 0, 6.2, zz);
    for (const x of [-9.3, 9.3]) box(x, 0, .5, .5, 5.4, M.concrete, 0, 'wall');
    put(new THREE.PlaneGeometry(8, 1.1), M.ads[0], 0, 6.3, 1.31, 0, 0, 0); put(new THREE.PlaneGeometry(8, 1.1), M.ads[0], 0, 6.3, -1.31, 0, Math.PI, 0);
    skyline(M, R, 60, 140, 40, (x, z) => Math.abs(x) < 22);
    metroBuild();
  },
};

export { streetLevel };
