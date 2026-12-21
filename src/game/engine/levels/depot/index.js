import '../roof/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { envUsers } from '../../world/sky.js';
import { MAT, boxGeo } from '../../world/textures.js';
import { Mesh, box, floorPlanes, level, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { skyline, sym, truck, vx } from '../../world/props.js';
import { stationCoach, stationMats } from '../station/kit.js';
import { STD_SPAWN } from '../yard/map.js';
import { depotBox, depotCabin, depotGunContainer, depotMast, depotMats, depotStack, depotTrack, depotTyres, depotWagon } from './map.js';
import { OIL, addOilDrum, drumMatrix, oilAim, oilHit, oilRound, oilSlick } from './oil.js';

/* ---- Kamalapur container depot (কমলাপুর কন্টেইনার ডিপো), level ৭: the inland container yard beside the station, at dusk under
   floodlights. Stacks of boxes and two gantry cranes, freight wagons parked across the middle, and oil everywhere: drums
   that leak when shot, a tank wagon and a fuel bowser. Burning oil cooks the drums beside it, and every blast throws the
   world into slow motion while its shock wave ripples out through the air ---- */
const depotLevel = {
  name: 'কমলাপুর কন্টেইনার ডিপো', sky: ['#24304c', '#e0894f'], fog: [0x8a7064, 30, 150], sun: [0xffa468, 1.7], hemi: [0xa3aed0, 0x40342a, 1.05],
  sunPos: [62, 11, -24], sunDisc: 0xffa45e,
  endWin: 'পুলিশের জয়! কন্টেইনার ডিপো এখন নিরাপদ', endLose: 'সন্ত্রাসীরা কন্টেইনার ডিপো দখল করেছে',
  tip: 'তেলের ড্রামে গুলি করলে তেল গড়ায় · আগুন লাগলে বিস্ফোরণ · অস্ত্র বদলাতে B চাপুন',
  civNames: ['কুলি', 'শ্রমিক', 'ক্রেন চালক', 'পাহারাদার', 'কুলি', 'শ্রমিক'],
  spawn: STD_SPAWN,
  routes: [
    [[-6, 28], [-13, 25], [-28, 24], [-34.2, 19], [-34.2, 8], [-34.5, 0], [-33.8, -9], [-33.8, -17], [-28, -25], [-18, -26.5], [-6, -28], [-5, -31]],
    [[2, 27], [5.5, 22], [5, 13], [1.5, 7], [0, 0], [-1.5, -7], [-5, -13], [-5.5, -22], [-2, -27]],
    [[6, 28], [17, 25], [30, 22], [33.5, 15], [33.5, 7], [34.5, 0], [34.5, -6], [34.2, -16], [28, -24], [13, -24.5], [6, -31]],
  ],
  menu: t => [V(Math.sin(t) * 31, 13, Math.cos(t) * 31), V(0, 3, 0)],
  build() {
    const M = dhakaMats(), S = stationMats(), D = depotMats(), R = seeded(71);
    floorPlanes(M.asphalt, M.asphalt);
    const drums = [];
    sym(s => {
      // painted lines: the lanes the straddle carriers drive, and the bay edges
      for (const lz of [7.4, 23.2]) put(tplane(70, .16), D.yellow, 0, .02, lz * s, -Math.PI / 2);
      for (const lx of [-33.2, -19.6, 8.8, 26.6]) put(tplane(.16, 15), D.yellow, lx * s, .02, 15 * s, -Math.PI / 2);
      // ---- the middle: a siding across the yard with freight on it ----
      depotTrack(S, 3 * s);
      // a tank wagon of furnace oil on the far left, a flat with two boxes, an empty flat to duck behind
      { const x0 = -33 * s, x1 = -21 * s, xc = (x0 + x1) / 2, z = 3 * s;
        depotWagon(S, Math.min(x0, x1), Math.max(x0, x1), z);
        const tm = D.tank.clone(); tm.userData.r0 = tm.roughness; envUsers.push(tm);
        const g = new THREE.Group(), cyl = new THREE.CylinderGeometry(1.32, 1.32, 10.6, 24); cyl.rotateZ(Math.PI / 2);
        g.add(Mesh(cyl, tm, 0, 2.55, 0));
        for (const ex of [-5.3, 5.3]) g.add(Mesh(new THREE.SphereGeometry(1.32, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), tm, ex, 2.55, 0, 0, 0, ex > 0 ? -Math.PI / 2 : Math.PI / 2));
        g.add(Mesh(new THREE.CylinderGeometry(.45, .5, .55, 14), tm, 0, 4.0, 0), Mesh(boxGeo(10, .06, .6), S.steel, 0, 3.92, 0));
        for (const bx of [-3.2, 3.2]) g.add(Mesh(new THREE.CylinderGeometry(1.36, 1.36, .25, 24), D.tankBand, bx, 2.55, 0, 0, 0, Math.PI / 2));
        g.add(Mesh(new THREE.PlaneGeometry(3, .5), D.warn, 0, 2.55, 1.335), Mesh(new THREE.PlaneGeometry(3, .5), D.warn, 0, 2.55, -1.335, 0, Math.PI, 0));
        g.position.set(xc, 0, z); g.userData = { x: xc, z, ry: 0 }; level.add(g); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        const b = solid(xc, z, 12, 2.7, 3.9, 0, 'c-tank'); b.mat = tm;
        addOilDrum('tank', xc, z, b, { mesh: g, mat: tm, col: new THREE.Color(0x222222), top: 3.9 }); }
      { const xa = -15.5 * s, xb = -3 * s; depotWagon(S, Math.min(xa, xb), Math.max(xa, xb), 3 * s);
        depotBox(D, -12.2 * s, 3 * s, true, .454, 1, -s); depotBox(D, -6.1 * s, 3 * s, true, .454, 6, s); }
      { const xa = 9 * s, xb = 20 * s; depotWagon(S, Math.min(xa, xb), Math.max(xa, xb), 3 * s); }
      // ---- the stacks ----
      // west bay: boxes end on to the lane, two to five high
      depotStack(D, -29.45 * s, 10.3 * s, true, [0, 4], -s); depotStack(D, -23.35 * s, 10.3 * s, true, [1], s);
      depotStack(D, -29.45 * s, 12.8 * s, true, [2, 6, 3], -s); depotStack(D, -23.35 * s, 12.8 * s, true, [5, 0], s);
      depotStack(D, -29.45 * s, 15.3 * s, true, [7, 1], -s); depotStack(D, -23.35 * s, 15.3 * s, true, [3, 2, 4], s);
      // east bay: boxes along the yard
      depotStack(D, 12 * s, 12 * s, false, [0, 3], -s); depotStack(D, 14.5 * s, 12 * s, false, [6], -s);
      depotStack(D, 12 * s, 18.15 * s, false, [2], s); depotStack(D, 14.5 * s, 18.15 * s, false, [5, 7, 1], s);
      depotStack(D, 21.5 * s, 13.5 * s, false, [4, 0], -s); depotStack(D, 24 * s, 13.5 * s, false, [3], s);
      // a single box across the middle lane, and a pair by the spawn's flank
      depotStack(D, 0, 17.5 * s, true, [1], s);
      // the gang's container under the crane: on their side its doors stand open on crates of rifles
      depotGunContainer(D, M, -13 * s, 16.8 * s, s, s < 0);
      // ---- a gantry crane straddling the lane by the gang's container, its box hanging on the cables ----
      { const X0 = -18 * s, X1 = -7 * s, Z0 = 8.4 * s, Z1 = 20.6 * s;
        for (const lx of [X0, X1]) for (const lz of [Z0, Z1]) {
          put(boxGeo(.7, 15, .7), D.crane, lx, 7.5, lz); solid(lx, lz, .7, .7, 15, 0, 'c-pole');
          put(boxGeo(1.0, .9, 2.2), D.steel, lx, .45, lz); solid(lx, lz, 1.0, 2.2, .9, 0, 'c-veh');
          for (const wz of [-.7, .7]) put(new THREE.CylinderGeometry(.42, .42, .3, 14), M.tyre, lx, .42, lz + wz, 0, 0, Math.PI / 2);
        }
        for (const lz of [Z0, Z1]) { put(boxGeo(12.7, 1.0, .9), D.crane, (X0 + X1) / 2, 15.2, lz); put(boxGeo(12, .4, .5), D.crane, (X0 + X1) / 2, 4.2, lz); }
        for (const lx of [X0, X1]) put(boxGeo(.9, 1.1, 13.1), D.crane, lx, 15.8, (Z0 + Z1) / 2);
        const tx = -12.5 * s, tz = 14.5 * s;
        put(boxGeo(3.4, 1.3, 13), D.crane, tx, 14.4, tz); put(boxGeo(2.2, 1.9, 1.8), D.crane, tx + 2.4 * s, 13.1, Z1 - .6 * s);
        put(new THREE.PlaneGeometry(1.6, .9), M.glass, tx + 2.4 * s, 13.3, Z1 - 1.51 * s, 0, s > 0 ? Math.PI : 0, 0);
        // the box on the spreader, swinging under the trolley
        const g = new THREE.Group(); g.position.set(tx, 13.75, tz); level.add(g);
        const ci = s > 0 ? 3 : 4, cont = Mesh(boxGeo(6.05, 2.59, 2.44), D.body[ci], 0, -5.6, 0); g.add(cont);
        g.add(Mesh(boxGeo(6.3, .25, 2.5), D.crane, 0, -4.2, 0));
        for (const cx of [-2.6, 2.6]) for (const cz of [-.9, .9]) g.add(Mesh(new THREE.CylinderGeometry(.03, .03, 4.1, 5), D.rope, cx * .5, -2.05, cz * .5));
        for (const sd of [-1, 1]) g.add(Mesh(new THREE.PlaneGeometry(2.4, 2.55), D.door[ci], sd * 3.037, -5.6, 0, 0, sd * Math.PI / 2, 0));
        g.traverse(o => { if (o.isMesh) o.castShadow = true; });
        OIL.cranes.push({ g, x: tx, z: tz, L: 5.6, ax: 0, az: 0, wx: 0, wz: 0, ry: 0 }); }
      // ---- the spawn end: a fuel bowser at the pump, the office cabin, a truck waiting to load ----
      { const xc = -21 * s, z = 28.2 * s, tm = D.tankRed.clone(); tm.userData.r0 = tm.roughness; envUsers.push(tm);
        const g = new THREE.Group(), cyl = new THREE.CylinderGeometry(1.1, 1.1, 7.4, 22); cyl.rotateZ(Math.PI / 2);
        g.add(Mesh(cyl, tm, -1, 2.15, 0));
        for (const ex of [-4.7, 2.7]) g.add(Mesh(new THREE.SphereGeometry(1.1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), tm, ex, 2.15, 0, 0, 0, ex > 0 ? -Math.PI / 2 : Math.PI / 2));
        g.add(Mesh(boxGeo(9.6, .35, 2.3), vx().trim, -.4, .95, 0), Mesh(new THREE.PlaneGeometry(3.4, .55), D.warn, -1, 2.15, 1.105), Mesh(new THREE.PlaneGeometry(3.4, .55), D.warn, -1, 2.15, -1.105, 0, Math.PI, 0));
        g.add(Mesh(boxGeo(2.1, 2.3, 2.3), M.truckCab, 4.2, 1.85, 0), Mesh(new THREE.PlaneGeometry(1.9, .8), M.glass, 5.26, 2.3, 0, 0, Math.PI / 2, 0));
        for (const wx of [-4, -2.8, 3.9]) for (const wz of [-1.05, 1.05]) g.add(Mesh(new THREE.CylinderGeometry(.48, .48, .3, 16), M.tyre, wx, .48, wz, Math.PI / 2, 0, 0));
        const ry = s > 0 ? 0 : Math.PI; g.position.set(xc, 0, z); g.rotation.y = ry; g.userData = { x: xc, z, ry }; level.add(g); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        const b = solid(xc, z, 10.6, 2.5, 3.3, 0, 'c-tank'); b.mat = tm;
        addOilDrum('bowser', xc, z, b, { mesh: g, mat: tm, col: new THREE.Color(0xa8231c), top: 3.3 });
        box(-14 * s, 26.8 * s, 1.0, .7, 1.5, M.pump, 0, 'c-pump'); put(new THREE.PlaneGeometry(3.2, .45), D.warn, -14 * s, 2.1, 26.8 * s + .36 * s, 0, s > 0 ? 0 : Math.PI, 0); }
      depotCabin(D, M, 22.5 * s, 30 * s, s);
      truck(M, R, 12.5 * s, 30 * s, Math.PI / 2 * s);
      for (const [x, z] of [[-4.5, 24.5], [6.5, 23.6]]) depotTyres(D, x * s, z * s);
      for (const [x, z, y] of [[4.6, 9.6, 0], [4.6, 9.6, 1.2], [-27, 32.5, 0]]) box(x * s, z * s, 1.2, 1.2, 1.2, MAT.crate, y, 'crate');
      box(-3.5 * s, 9.4 * s, 3, .8, 1.05, MAT.barrier, 0, 'barrier'); box(31 * s, 28.5 * s, 3, .8, 1.05, MAT.barrier, 0, 'barrier');
      // ---- the drums: by the pump, the gang's crates, the middle lane, the east lane, the west bay and the cabin ----
      for (const [x, z] of [[-12.6, 30.2], [-11.9, 30.8], [-12.6, 31.4], [-9, 18.4], [-7.6, 18.6], [5.2, 7.4], [5.9, 8.0],
        [30.5, 12], [31.2, 12.6], [30.4, 13.3], [-28.5, 19.6], [-27.8, 20.2], [18.6, 28.4]]) {
        const b = solid(x * s, z * s, .64, .64, .92, 0, 'c-drum');
        drums.push(addOilDrum('drum', x * s, z * s, b, { inst: drums.length, col: new THREE.Color([0xb3261e, 0x1f5fb0, 0xc99a1c, 0x2f6d3a, 0x9b2a1a][Math.floor(R() * 5)]) }));
      }
      // ---- lights ----
      depotMast(D, -31 * s, 25.5 * s); depotMast(D, 27.5 * s, 6.8 * s);
      // ---- the boundary: block walls down the sides, a wall and railing at each end with the depot's name over it ----
      box(-36.5 * s, 0, 1, 74, 3.2, M.brick, 0, 'wall');
      box(0, 36.5 * s, 74, .6, 1.3, M.brick, 0, 'wall'); solid(0, 36.5 * s, 74, .6, 3.2, 1.3, 'c-rail');
      { const ry = s > 0 ? 0 : Math.PI; put(new THREE.PlaneGeometry(74, 1.9), S.fence, 0, 2.25, 36.5 * s, 0, ry, 0);
        for (let x = -36; x <= 36; x += 4) put(boxGeo(.3, 3.4, .3), M.brick, x, 1.7, 36.5 * s);
        put(new THREE.PlaneGeometry(9, 1.1), D.sign, 0, 4.6, 36.2 * s, 0, ry + Math.PI, 0); for (const x of [-4, 4]) put(new THREE.CylinderGeometry(.06, .06, 4.6, 6), D.steel, x, 2.3, 36.25 * s); }
      // over the side wall: the station's yard, coaches standing on its tracks
      for (const [z0, z1, li] of [[-30, -15.6, 0], [-13.4, 1, 1], [3.2, 17.6, 0], [20, 34.4, 2]]) stationCoach(S, -41.5 * s, Math.min(z0, z1) * s, Math.max(z0, z1) * s, S.liv[li % S.liv.length], { collide: false });
    });
    skyline(M, R, 62, 140, 38);
    // the drums as one instanced mesh, so a drum that goes up can vanish and leave a burnt stump
    const n = drums.length, dg = new THREE.CylinderGeometry(.3, .3, .92, 18), sg = new THREE.CylinderGeometry(.34, .3, .42, 10, 1, true);
    OIL.drumIM = new THREE.InstancedMesh(dg, D.drum, n); OIL.stumpIM = new THREE.InstancedMesh(sg, D.stump, n);
    for (const im of [OIL.drumIM, OIL.stumpIM]) { im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); level.add(im); }
    for (const d of drums) { OIL.drumIM.setColorAt(d.inst, d.col); drumMatrix(d, true); }
    OIL.drumIM.instanceColor.needsUpdate = true;
    OIL.light = new THREE.PointLight(0xffa050, 0, 46, 2); OIL.light.position.set(0, -50, 0); level.add(OIL.light);
  },
  impact: (hit, dir, w, src) => oilHit(hit, dir, w, src),
  round: () => oilRound(),
  slick: (x, z) => oilSlick(x, z),
  aim: (bot, t, eye) => oilAim(bot, t, eye),
};

export { depotLevel };
