import '../church/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, solids, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { cng, rickshaw } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats } from '../gulshan/kit.js';
import { HOS_GAL_MOSQUE, brkClear, brkHitDecal, brkReset, hosAC, hosAim, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosJug, hosMats, hosRail, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';

/* ---- চেতনা, level ১৩: a hostage crisis in a neighbourhood mosque in Dhaka. The gang holds the people who were inside on their knees
   on the carpet. Stage one is the courtyard with the ablution area, stage two the prayer hall (the doors go in, the world slows, the
   doves burst out), stage three the boss, শকুন, with a hostage held in front of him by the side door. The mihrab, the pulpit and the
   qibla wall round them take no damage; there is no writing on the walls. The hall has two floors: a mezzanine round the back
   and both sides, reached by stairs beside the door, where the gang posts gunmen behind breakable railings ---- */
const mosqueLevel = {
  name: 'চেতনা', sky: ['#6f98c6', '#f4d2a0'], fog: [0xd8c4a2, 30, 150], sun: [0xffd49a, 3.0], hemi: [0xe2e6e0, 0x6a5c48, 1.6],
  sunPos: [-42, 22, -10], sunDisc: 0xffdca8,
  tip: 'মসজিদে জিম্মি সংকট · F চাপলে ঝাঁপ (স্লো মোশন)',
  civNames: ['মুসল্লি', 'খাদেম', 'মুসল্লি', 'ছাত্র', 'দোকানদার', 'বৃদ্ধ মুসল্লি', 'মুসল্লি', 'রিকশাওয়ালা', 'মুসল্লি'],
  spawn: { p: [0, 33], a: [[-2, 33], [2, 33], [0, 34.5]], b: [[0, 13], [-4, 14], [4, 14], [0, 16], [-6, 18], [6, 18]] },
  routes: [[[0, 30], [0, 14]], [[-6, 28], [-6, 12]], [[6, 28], [6, 12]]],
  menu: t => [V(8 + Math.sin(t * .5) * 2.5, 2.8, -4 + Math.cos(t * .4) * 3), V(-2, 2.2, -20)],
  hostage: {
    intro: 'মসজিদে জিম্মি সংকট · উঠান, দোতলা নামাজঘর, তারপর শকুন · F চাপলে ঝাঁপ',
    boss: 'mosque', bossHP: 260, exit: [0, 33.5], door: [0, 7.6],
    thanks: ['ধন্যবাদ!', 'আল্লাহ্‌ আপনার ভালো করুক!', 'বাঁচালেন ভাই!', 'বাঁচলাম!', 'ধন্যবাদ, পুলিশ ভাই!'],
    taunts: ['কাছে আসবি না! এর জান আমার হাতে!', 'বন্দুক নামা! নইলে প্রথম গুলিটা এর গায়ে!', 'শকুনের থাবা থেকে কেউ ছাড়া পায় না!', 'আর এক কদম, তারপর দেখিস কী হয়!'],
    bossHurt: ['আহ্‌! যা, ভাগ এখান থেকে!', 'ঠিক আছে! এবার শুধু তুই আর আমি!', 'পুলিশের বাচ্চা, এবার দেখ!'],
    winSub: 'মসজিদের সবাই নিরাপদে বেরিয়ে এসেছেন', winLine: 'চমৎকার! শকুনের দল শেষ, জিম্মিরা সবাই নিরাপদ। অ্যাম্বুলেন্স গেটে আছে।',
    endTxt: 'মসজিদের জিম্মিরা মুক্ত! শকুনের দল শেষ',
    stages: [
      { id: 'court', title: 'মসজিদের উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'অজুখানা, সিএনজি আর মিনারের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
        allies: [[-2.2, 32, [-7, 27, 7, 33]], [2.2, 32, [-7, 27, 7, 33]]],
        foes: [[-14, 15.5, [-22, 12, -8, 17]], [7.5, 18, [5, 16, 14, 26]], [-3, 13, [-6, 11.5, 6, 16]], [12.5, 13, [9, 11.5, 14.5, 16], 'shotgun']],
        lines: [['কন্ট্রোল রুম', 'সন্ত্রাসীরা মসজিদ দখল করেছে, ভেতরে মুসল্লিরা জিম্মি! নুসরাত আর রফিক আপনার সঙ্গে। আগে উঠান খালি করুন।', 5]],
        door: true, doorObj: ['নামাজঘরের দরজায় যান', 'বারান্দা পেরিয়ে দরজার কাছে গিয়ে E চাপুন · ভেতরে জিম্মি'],
        doorLine: ['কন্ট্রোল রুম', 'উঠান পরিষ্কার। ভেতরে ছয়জন জিম্মি, সবাই মেঝেতে বসা। দরজা ভেঙে ঢুকুন, জিম্মিদের গায়ে যেন গুলি না লাগে!', 5] },
      { id: 'hall', title: 'নামাজঘর', player: [0, 8.4, 0], doorOpen: true, obj: ['নামাজঘরের সন্ত্রাসীদের থামান', 'জিম্মিরা মেঝেতে বসা · দোতলাতেও বন্দুকধারী · F চাপলে ঝাঁপ'],
        allies: [[-1, 4.2, [-1.4, 2.8, 1.4, 5.2]], [1, 4.2, [-1.4, 2.8, 1.4, 5.2]]],
        foes: [[0, -12, [-1.5, -14, 1.5, -8]], [-7, -10, [-8.5, -12, -6, -8]], [7, -10, [6, -12, 8.5, -8]], [-11.5, -18, [-13, -23, -10.5, -13]], [11.5, -22, [10.5, -26, 13, -16], 'shotgun'],
          hosGal(-10.3, -13, 'carbine', HOS_GAL_MOSQUE), hosGal(10.3, -7, 'smg', HOS_GAL_MOSQUE), hosGal(-3, .6, 'carbine', HOS_GAL_MOSQUE)],
        civ0: 0, hostages: [[-6.5, -16.5, 0, 'kneel'], [-2.2, -16.5, 0, 'kneel'], [2.2, -16.5, 0, 'kneel'], [6.5, -16.5, 0, 'kneel'], [-3.4, -19.2, 0, 'kneel'], [3.4, -19.2, 0, 'kneel']],
        lines: [['রফিক', 'আমরা দরজায় আছি, পেছন সামলাচ্ছি। আপনি এগোন!', 3.4], ['কন্ট্রোল রুম', 'সাবধান! দোতলাতেও লোক আছে, দুই পাশে আর দরজার ওপরে।', 4]],
        clearLine: 'নামাজঘর পরিষ্কার! জিম্মিদের মুক্ত করুন, ওরা দরজা দিয়ে বেরিয়ে যাবে।' },
      { id: 'boss', title: 'শকুন', player: [0, -4, 0], doorOpen: true, obj: ['শকুনকে থামান', 'ও একজন জিম্মিকে সামনে ধরে আছে · মাথায় নিখুঁত গুলি · F চাপলে ঝাঁপ'],
        allies: [[-1, 1.5, [-1.4, -1, 1.4, 4]], [1, 1.5, [-1.4, -1, 1.4, 4]]],
        leader: [-11.2, -25.5, [-11.8, -26.2, -10.6, -24.8], 'smg'], leaderZone2: [-12.5, -28, 12.5, -22],
        foes: [[-6, -25.5, [-8, -27.5, -3.5, -23]], [6.5, -24, [5.5, -27.5, 9, -22]], hosGal(-10.3, -20, 'kestrel', HOS_GAL_MOSQUE), hosGal(10.3, -18, 'carbine', HOS_GAL_MOSQUE)],
        civ0: 6, hostages: [[-11.2, -25, 0, 'up'], [-12.8, -28.3, Math.PI / 2, 'kneel'], [12.6, -28.3, -Math.PI / 2, 'kneel']], shield: 0,
        lines: [['শকুন', 'খবরদার! আর এক পা এগোলেই এর লাশ পড়বে!', 3.6], ['কন্ট্রোল রুম', 'ওর মাথাটা জিম্মির মাথার ওপরে দেখা যাচ্ছে। নিখুঁত গুলি চাই!', 4]],
        clearLine: 'শকুন শেষ! বাকি জিম্মিদের মুক্ত করুন।' },
    ],
  },
  impact: (hit, dir, w, src) => { brkHitDecal(hit, dir, w, src); hosChips(hit, dir, w); },
  tick: dt => { hosTick(dt); hosYardDoves(dt, 0, 22, 6, 11, 9, 15); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  build() {
    const M = dhakaMats(), H = hosMats(), Gm = gulshanMats(), R = seeded(131);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    // ---- the compound wall, the gate, town houses beyond ----
    for (const [x, z, w, d] of [[-19.75, 36.5, 33.5, .5], [19.75, 36.5, 33.5, .5], [0, -36.5, 73.5, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) box(x, z, w, d, 2.8, H.whiteWash);
    for (const [x, z, w, d] of [[-19.75, 36.5, 33.5, .55], [19.75, 36.5, 33.5, .55], [0, -36.5, 73.5, .55], [-36.5, 0, .55, 73.5], [36.5, 0, .55, 73.5]]) put(boxGeo(w, .12, d), H.green, x, 2.86, z);
    for (const x of [-3, 3]) { box(x, 36.5, .8, .8, 3.6, H.whiteWash); put(new THREE.SphereGeometry(.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), H.green, x, 3.6, 36.5); }
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), H.green, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), H.green, sx * 1.3, 2.3, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .2, r = 48 + R() * 6, h = 8 + R() * 14, w = 8 + R() * 8; put(boxGeo(w, h, w), pickR(R, M.facades), Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, -a, 0); }
    for (let x = -34; x <= 34; x += 4) PIGEON.perches.push({ p: V(x + R(), 2.93, 36.5), used: null });
    // ---- the courtyard ----
    put(tplane(73, 26), H.courtTile, 0, .011, 23.4, -Math.PI / 2);
    put(tplane(5, 26), H.marble, 0, .014, 23.4, -Math.PI / 2);
    put(tplane(14, 14), H.grass, 22, .016, 26, -Math.PI / 2);
    for (const [x, z, h] of [[20, 30, 7], [27, 22, 7.5], [-30, 29, 6.5], [30, 31, 6], [-30, 10, 7]]) gTree(Gm, R, x, z, h);
    { // the ablution area (অজুখানা): a tiled wall of taps, a channel, a stone ledge to sit on, a tin roof over all
      box(-17, 20.3, 14.5, .4, 1.3, H.marble); put(boxGeo(14.5, .22, .5), H.marble, -17, .11, 19.6);
      put(boxGeo(14.5, .03, .32), M.water, -17, .225, 19.6);
      box(-17, 18.6, 14.5, .55, .45, H.marble);
      for (let x = -23.6; x <= -10.4; x += .9) { put(new THREE.CylinderGeometry(.018, .018, .16, 6), H.steel, x, .95, 20.04, Math.PI / 2); put(new THREE.SphereGeometry(.03, 6, 5), H.steel, x, .95, 19.95); }
      for (const x of [-24.4, -17, -9.6]) for (const z of [17.6, 20.9]) { put(new THREE.CylinderGeometry(.05, .05, 2.6, 6), H.steel, x, 1.3, z); solid(x, z, .14, .14, 2.6, 0, 'c-pole'); }
      put(boxGeo(15.6, .06, 4.2), M.roofTin, -17, 2.62, 19.25);
      for (let k = 0; k < 8; k++) PIGEON.perches.push({ p: V(-23.5 + k * 1.9, 2.66, 17.4), used: null });
      for (let k = 0; k < 10; k++) hosJug(H, -23 + k * 1.35 + R() * .3, 17.9 - R() * .3, k);
    }
    { // a water tank on its stand, a parked CNG and rickshaws on the east side
      put(new THREE.CylinderGeometry(1.1, 1.1, 2, 18), H.blackP, 22, 3.4, 17.5); for (const [x, z] of [[21, 16.5], [23, 16.5], [21, 18.5], [23, 18.5]]) put(boxGeo(.12, 2.4, .12), H.iron, x, 1.2, z);
      solid(22, 17.5, 2.2, 2.2, 4.4, 0, 'c-pole');
      cng(M, 10.5, 22.5, .5); rickshaw(M, R, 5.5, 26, -.3); rickshaw(M, R, 14, 27.5, .9);
    }
    for (const [x, z] of [[-4.5, 30], [4.5, 30], [-4.5, 13], [4.5, 13]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    // the minaret at the front corner of the hall
    put(new THREE.CylinderGeometry(1.0, 1.15, 20, 16), H.whiteWash, 17.5, 10, 8.5); solid(17.5, 8.5, 2.1, 2.1, 20, 0, 'wall').mat = H.whiteWash;
    for (const y of [8, 14]) { put(new THREE.CylinderGeometry(1.5, 1.5, .25, 16), H.whiteWash, 17.5, y, 8.5); put(new THREE.CylinderGeometry(1.5, 1.5, .5, 16, 1, true), H.green, 17.5, y + .4, 8.5); }
    put(new THREE.SphereGeometry(1.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), H.green, 17.5, 20, 8.5); put(new THREE.ConeGeometry(.08, 1.2, 6), H.gold, 17.5, 21.6, 8.5);
    // ---- the verandah in front of the hall: an arcade of columns under a flat roof, shoe racks along it ----
    put(tplane(29, 4.2), H.marble, 0, .015, 8.2, -Math.PI / 2);
    for (const x of [-12, -7.5, -3, 3, 7.5, 12]) { put(new THREE.CylinderGeometry(.26, .3, 4.2, 14), H.whiteWash, x, 2.1, 9.9); solid(x, 9.9, .55, .55, 4.2, 0, 'wall').mat = H.whiteWash; }
    for (const [a, b] of [[-12, -7.5], [-7.5, -3], [-3, 3], [3, 7.5], [7.5, 12]]) put(new THREE.TorusGeometry((b - a) / 2, .12, 6, 18, Math.PI), H.whiteWash, (a + b) / 2, 3.0, 9.9);
    put(boxGeo(29.2, .35, 4.4), H.whiteWash, 0, 4.38, 8.2); solid(0, 8.2, 29.2, 4.4, .35, 4.2, 'roof');
    put(boxGeo(29.4, .12, .12), H.green, 0, 4.6, 10.36);
    for (let k = 0; k < 12; k++) PIGEON.perches.push({ p: V(-13 + k * 2.4, 4.6, 10.3), used: null });
    for (const [x, ry] of [[-5.4, 0], [5.4, 0], [-10, 0], [10, 0]]) hosShoeRack(H, x, 6.65, ry);
    // ---- the prayer hall: x -14..14, z -30..6, 9 m high on two floors (a mezzanine round the back and both sides, open at the
    // qibla end); two rows of windows with coloured grilles in the side walls ----
    const WX = 14.25, ZF = 6, ZB = -30.25, HT = 9, WINZ = [-3.5, -10.5, -17.5, -24.5];
    put(tplane(28, 36), H.carpet, 0, .013, -12, -Math.PI / 2);
    box(-7.9, ZF, 12.7, .5, HT, H.plasterGreen); box(7.9, ZF, 12.7, .5, HT, H.plasterGreen); box(0, ZF, 3.2, .5, HT - 3.2, H.plasterGreen, 3.2);
    put(new THREE.TorusGeometry(1.6, .1, 6, 18, Math.PI), H.green, 0, 3.2, ZF + .26);
    for (const sx of [-1, 1]) {
      box(sx * WX, -12.1, .5, 36.8, 1.0, H.plasterGreen); box(sx * WX, -12.1, .5, 36.8, 1.8, H.plasterGreen, 3.2); box(sx * WX, -12.1, .5, 36.8, HT - 7.2, H.plasterGreen, 7.2);
      const edges = [ZB - .25]; for (const wz of WINZ) edges.push(wz - .65, wz + .65); edges.push(ZF + .25);
      for (let k = 0; k < edges.length; k += 2) { const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 > .05) for (const y0 of [1.0, 5.0]) box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, 2.2, H.plasterGreen, y0); }
      for (const wz of WINZ) for (const yc of [2.1, 6.1]) {
        const pn = addPane(level, new THREE.PlaneGeometry(1.3, 2.2), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.jali[Math.abs(Math.round(wz + yc)) % 2];
        put(new THREE.TorusGeometry(.65, .05, 6, 14, Math.PI), H.green, sx * (WX - .27), yc + 1.1, wz, 0, Math.PI / 2, 0);
      }
      for (const wz of WINZ) {
        for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), 1.03, wz + ss * .3), used: null });
      }
    }
    // the qibla wall: the mihrab in its middle and the pulpit beside it are never touched (no collision of their own, no marks on the wall behind)
    box(-8.4, ZB, 11.7, .5, HT, H.plasterGreen); box(8.4, ZB, 11.7, .5, HT, H.plasterGreen); box(0, ZB, 5.1, .5, HT, H.plasterGreen).nomark = true;
    { const g = new THREE.Group();
      g.add(Mesh(boxGeo(2.6, 3.6, .12), H.geomBand, 0, 1.8, .06)); g.add(Mesh(boxGeo(1.7, 2.6, .14), H.green, 0, 1.3, .08));
      g.add(Mesh(new THREE.CylinderGeometry(.85, .85, .14, 18, 1, false, 0, Math.PI), H.green, 0, 2.6, .08, Math.PI / 2, 0, Math.PI / 2));
      g.add(Mesh(new THREE.TorusGeometry(1.0, .08, 6, 20, Math.PI), H.gold, 0, 2.6, .16));
      for (const sx of [-1, 1]) g.add(Mesh(new THREE.CylinderGeometry(.08, .08, 2.6, 10), H.gold, sx * 1.0, 1.3, .16));
      g.position.set(0, 0, ZB + .25); bake(g); }
    { const g = new THREE.Group(); // the pulpit: a few steps of carved wood with a little canopy
      for (let k = 0; k < 4; k++) g.add(Mesh(boxGeo(.9, .3 + k * .3, .45), H.woodDark, 0, (.3 + k * .3) / 2, -k * .45));
      for (const sx of [-1, 1]) g.add(Mesh(boxGeo(.06, 1.8, 1.9), H.wood, sx * .47, 1.3, -.7));
      g.add(Mesh(boxGeo(1.0, .1, .7), H.woodDark, 0, 2.55, -1.3)); g.position.set(3.4, 0, ZB + 1.95); bake(g);
      solid(3.4, ZB + 1.25, 1.0, 1.9, 2.6, 0, 'wall').nomark = true; }
    put(new THREE.PlaneGeometry(27.4, .5), H.geomBand, 0, 4.9, ZB + .27);
    for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(.5, 36), H.geomBand, sx * (WX - .27), 7.7, -12, 0, -sx * Math.PI / 2, 0);
    // the caretaker's room behind the side door in the west wall
    { const e = solids.find(b => b.max.x < -13.9 && b.min.y === 0 && b.max.y === 1.0); if (e) { const zs = [e.min.z, e.max.z]; solids.splice(solids.indexOf(e), 1); solid(-WX, (zs[0] + -26.1) / 2, .5, -26.1 - zs[0], 1.0, 0, 'wall').mat = H.plasterGreen; solid(-WX, (zs[1] + -23.9) / 2, .5, zs[1] + 23.9, 1.0, 0, 'wall').mat = H.plasterGreen; }
      put(boxGeo(.52, 2.4, 2.2), H.door, -WX - .02, 1.2, -25); }
    // the roof, ceiling and the dome over the middle of the hall
    solid(0, -12.1, 29, 36.8, .4, HT, 'roof');
    put(tplane(28, 36), H.whiteWash, 0, HT - .02, -12, Math.PI / 2);
    for (const z of [0, -7, -14, -21]) put(boxGeo(28, .4, .5), H.whiteWash, 0, HT - .2, z);
    put(new THREE.CylinderGeometry(6.4, 6.4, 1.6, 24), H.whiteWash, 0, HT + .8, -13); put(new THREE.SphereGeometry(6.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), H.whiteWash, 0, HT + 1.6, -13);
    put(new THREE.SphereGeometry(.4, 10, 8), H.gold, 0, HT + 8.1, -13); put(new THREE.ConeGeometry(.1, 1.4, 6), H.gold, 0, HT + 9, -13);
    put(boxGeo(29, .5, 37), H.whiteWash, 0, HT + .25, -12.1);
    // columns
    const COLX = [-9.5, -4.5, 4.5, 9.5], COLZ = [0, -7, -14, -21];
    for (const x of COLX) for (const z of COLZ) { put(new THREE.CylinderGeometry(.3, .3, HT, 12), H.whiteWash, x, HT / 2, z); put(boxGeo(.66, .5, .66), H.green, x, .25, z); solid(x, z, .6, .6, HT, 0, 'wall').mat = H.whiteWash; }
    // ---- the upper floor (dotola): a mezzanine at 4 m over both side aisles and the back of the hall, stairs up from beside the
    // door on both sides; the gang posts men up here behind railings that splinter and break. The qibla end stays open ----
    const GY = 3.7, GT = 4.0, GZ0 = -24, GZ1 = .3, GE = 9.8;
    for (const sx of [-1, 1]) {
      put(boxGeo(WX - .25 - GE, .3, GZ1 - GZ0), H.whiteWash, sx * (GE + WX - .25) / 2, GY + .15, (GZ0 + GZ1) / 2); solid(sx * (GE + WX - .25) / 2, (GZ0 + GZ1) / 2, WX - .25 - GE, GZ1 - GZ0, .3, GY, 'roof').mat = H.whiteWash;
      put(tplane(WX - .25 - GE, GZ1 - GZ0), H.carpet, sx * (GE + WX - .25) / 2, GT + .004, (GZ0 + GZ1) / 2, -Math.PI / 2);
      put(boxGeo(.3, .5, GZ1 - GZ0), H.green, sx * (GE - .1), GY - .1, (GZ0 + GZ1) / 2);
    }
    for (const [x, z, w, d] of [[0, 2.4, 28, 4.2], [0, 5.125, 6.6, 1.25], [-11.05, 5.125, 5.9, 1.25], [11.05, 5.125, 5.9, 1.25]]) {
      put(boxGeo(w, .3, d), H.whiteWash, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = H.whiteWash; put(tplane(w, d), H.carpet, x, GT + .004, z, -Math.PI / 2);
    }
    put(boxGeo(19.6, .5, .3), H.green, 0, GY - .1, GZ1);
    const NS = 14, RISE = GT / NS, RUN = .33;
    for (const sx of [-1, 1]) {
      for (let k = 0; k < NS; k++) box(sx * (3.4 + RUN * (k + .5)), 5.175, RUN, 1.15, RISE * (k + 1), k % 2 ? H.marble : H.whiteWash, 0, 'crate');
      solid(sx * 5.7, 4.5, 4.8, .1, .9, GT, 'wall').mat = H.green; put(boxGeo(4.8, .06, .08), H.green, sx * 5.7, GT + .86, 4.5);
      for (let k = 0; k < 13; k++) put(new THREE.CylinderGeometry(.018, .018, .86, 6), H.green, sx * (3.5 + k * .36), GT + .43, 4.5);
      const hr = new THREE.Group(), L = Math.hypot(NS * RUN, GT); hr.add(Mesh(boxGeo(L, .06, .06), H.green, 0, 0, 0)); hr.position.set(sx * (3.4 + NS * RUN / 2), GT / 2 + .9, 4.62); hr.rotation.z = sx * Math.atan2(GT, NS * RUN); bake(hr);
      for (let k = 0; k < NS; k += 2) put(new THREE.CylinderGeometry(.018, .018, .9, 6), H.green, sx * (3.4 + RUN * (k + .5)), RISE * (k + 1) + .45, 4.62);
    }
    for (const sx of [-1, 1]) {
      const n = 11, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) hosRail(H, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT);
      for (let k = 0; k < 2; k++) hosRail(H, sx * (GE + .1 + (WX - .35 - GE) / 2 * (k + .5)), GZ0 + .07, (WX - .35 - GE) / 2, 0, GT);
    }
    for (let k = 0; k < 8; k++) hosRail(H, -GE + 2.45 * (k + .5), GZ1 - .07, 2.45, 0, GT);
    for (const sx of [-1, 1]) {
      for (const z of [-19, -12, -5]) for (let k = 0; k < 3; k++) hosChair(H, sx * (11.4 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), GT);
      hosStandFan(H, sx * 13.4, -9, sx > 0 ? -Math.PI / 2 : Math.PI / 2, GT);
      for (const z of [-3.5, -10.5, -17.5]) hosFan(H, sx * 12, GY - .3, z, 10 + R() * 3, .26);
      hosFan(H, sx * 7, GY - .3, 2.4, 10 + R() * 3, .26);
    }
    // ---- the doors ----
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.add(Mesh(boxGeo(1.6, 3.2, .1), H.door, -sx * .8, 1.6, 0)); for (let k = 0; k < 4; k++) g.add(Mesh(boxGeo(1.3, .05, .12), H.brass, -sx * .8, .6 + k * .7, 0));
      g.position.set(sx * 1.6, 0, ZF); level.add(g); this.hostage.doors.push({ g, closed: 0, open: sx * -1.45 });
    }
    this.hostage.doorSolids.push(solid(0, ZF, 3.2, .5, 3.2, 0, 'crate'));
    // ---- the fittings that break ----
    for (const z of [-10, -20]) hosChandelier(H, 0, 7.0, z, 1.0, 14, 1.6);
    for (const z of [-3.5, -10.5, -17.5, -24.5]) for (const x of [-7, -2.4, 2.4, 7]) hosFan(H, x, 7.6, z, 9 + R() * 5, 1.1);
    for (const z of [-7, -21]) for (const x of [-12, 12]) hosFan(H, x, 7.6, z, 9 + R() * 5, 1.1);
    let lit = 0;
    for (const x of COLX) for (const z of COLZ) { const f = z < -3 ? 1 : -1; hosTube(H, x, Math.abs(x) > 9 ? 2.95 : 3.4, z + f * .33, f > 0 ? 0 : Math.PI, (x === -4.5 || x === 4.5) && (z === 0 || z === -14) ? 7 + 0 * lit++ : 0); }
    for (const sx of [-1, 1]) for (const z of [-7, -14, -21]) hosTube(H, sx * (WX - .3), 2.9, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) hosClock(H, sx * 8, 3.8, ZB + .3, 0);
    hosClock(H, -6, 6.4, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) for (const z of [-7, -21]) hosAC(H, sx * (WX - .38), 7.6, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const x of [-4.5, 4.5]) hosSpeaker(H, x, 4.6, -21.33, 0);
    for (const x of [-9.5, 9.5]) hosSpeaker(H, x, 6.2, .33, Math.PI);
    for (const [x, z] of [[-13, 4.8], [13, 4.8], [-13, -29], [13, -29]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 + .5 : Math.PI / 2 - .5);
    for (let k = 0; k < 5; k++) { hosChair(H, -12.6 + k * .58, 4.2, Math.PI, k); hosChair(H, 10.3 + k * .58, 4.2, Math.PI, k + 2); }
    // ---- doves ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -26, 8, -1, 7.2, 8.4], [0, ZF]);
  },
};

export { mosqueLevel };
