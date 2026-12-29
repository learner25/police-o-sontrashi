import '../pagoda/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { cng, rickshaw } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosMats, hosPew, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosVase, hosYardDoves } from '../hostage/kit.js';
import { HOS_GAL_TEMPLE, dhkCusp, dhkDevi, dhkDhak, dhkDome, dhkFinial, dhkFrame, dhkGrilleArch, dhkLampStand, dhkMats, dhkPlanter, dhkShivaRow, hosDesk, hosLantern, hosUpper, tmpBell, tmpCompound, tmpDurga, tmpFrontWall, tmpGarland, tmpLamps, tmpMats, tmpSideWalls } from '../temples/kit.js';
import { PXK, pxpMats } from '../physx/kit.js';

/* ---- ঢাকেশ্বরী, level ১৫: a hostage crisis at Dhakeshwari temple in old Dhaka, rebuilt on 2026-12-29 after photos of the real temple
   (dev/temples/ref_dhak; Saimon: "this is not the same"). Peach walls with bright red trim everywhere: the gate house with its arched
   music room and a small shrine beside it, a court of red tiles with white joints, the deep bell gate, the long pond on the west with the
   old banyan at its south-east corner, the four Shiva temples joined in a row on one plinth by the pond's north-east corner (striped
   bell-shaped sikharas, big scalloped arches), a yajna pavilion, the Durga stage on the east side, the nat mandir with its open veranda
   of orange columns, and the main temple facing south: an arcade of scalloped arches with iron grilles, Ma Durga in the sanctum behind
   the open middle bay, three domed sikharas striped with red arcs, the middle one in four tiers. Stage one is the court, stage two the
   nat mandir (a closed hall with a gallery round three sides, so the gang can hold it), stage three the boss, হায়েনা, with a hostage held
   in front of him by the sanctum steps. The holy parts (the sanctum and its grille, the main temple's front, the Shiva temples, the
   Durga stage, the fire pit and the tulsi) never take a mark and cannot be broken; there is no writing anywhere. The gang belongs to no
   faith ---- */
const dhakeshwariLevel = {
  name: 'ঢাকেশ্বরী', sky: ['#7fa2cc', '#f7d4a2'], fog: [0xdbc4a0, 30, 150], sun: [0xffd49c, 3.0], hemi: [0xe6e0d6, 0x6d5a44, 1.6],
  sunPos: [-38, 22, 14], sunDisc: 0xffdcaa,
  tip: 'ঢাকেশ্বরী মন্দিরে জিম্মি সংকট · F চাপলে ঝাঁপ (স্লো মোশন)',
  civNames: ['ভক্ত', 'পুরোহিত', 'দর্শনার্থী', 'ফুলওয়ালি', 'ছাত্রী', 'মন্দিরের কর্মচারী', 'ভক্ত', 'বৃদ্ধা', 'দোকানদার'],
  jumpV: 5.4,
  spawn: { p: [0, 33], a: [[-2, 33], [2, 33], [0, 34.5]], b: [[0, 13], [-4, 14], [4, 14], [0, 16], [-6, 18], [6, 18]] },
  routes: [[[0, 30], [0, 14]], [[-6, 28], [-6, 12]], [[6, 28], [6, 12]]],
  menu: t => [V(4 + Math.sin(t * .4) * 3, 3.2 + Math.sin(t * .3) * .5, 33 + Math.cos(t * .35) * 1.5), V(-6, 9, -10)],
  hostage: {
    intro: 'ঢাকেশ্বরী মন্দিরে জিম্মি সংকট · উঠান, দোতলা নাটমন্দির, তারপর হায়েনা · F চাপলে ঝাঁপ',
    boss: 'dhakeshwari', bossHP: 280, exit: [0, 33.5], door: [0, 7.4],
    thanks: ['ধন্যবাদ!', 'ভগবান আপনার মঙ্গল করুন!', 'বাঁচালেন বাবা!', 'বাঁচলাম!', 'ধন্যবাদ, পুলিশ ভাই!'],
    taunts: ['কাছে আসবি না! এর জান আমার হাতে!', 'হায়েনার হাত থেকে কেউ ছাড়া পায় না!', 'বন্দুক নামা! নইলে প্রথম গুলিটা এর গায়ে!', 'আর এক কদম, তারপর দেখিস কী হয়!'],
    bossHurt: ['আহ্‌! যা, ভাগ এখান থেকে!', 'ঠিক আছে! এবার শুধু তুই আর আমি!', 'পুলিশের বাচ্চা, এবার দেখ!'],
    winSub: 'মন্দিরের সবাই নিরাপদে বেরিয়ে এসেছেন', winLine: 'চমৎকার! হায়েনার দল শেষ, জিম্মিরা সবাই নিরাপদ। অ্যাম্বুলেন্স গেটে আছে।',
    endTxt: 'ঢাকেশ্বরীর জিম্মিরা মুক্ত! হায়েনার দল শেষ',
    stages: [
      { id: 'court', title: 'মন্দিরের উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'যজ্ঞমণ্ডপ, ঘণ্টা-তোরণ আর মাইক্রোবাসের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
        allies: [[-2.2, 32, [-7, 27, 7, 33]], [2.2, 32, [-7, 27, 7, 33]]],
        foes: [[-10.5, 15, [-13, 11, -6, 20]], [8.5, 13, [6, 11, 13, 16]], [-2, 12.5, [-5, 11, 5, 15]], [13, 26, [8, 24, 17, 30], 'shotgun']],
        lines: [['কন্ট্রোল রুম', 'সন্ত্রাসীরা ঢাকেশ্বরী মন্দির দখল করেছে, নাটমন্দিরে ভক্তরা জিম্মি! নুসরাত আর রফিক আপনার সঙ্গে। আগে উঠান খালি করুন।', 5]],
        door: true, doorObj: ['নাটমন্দিরের দরজায় যান', 'বারান্দা পেরিয়ে দরজার কাছে গিয়ে E চাপুন · ভেতরে জিম্মি'],
        doorLine: ['কন্ট্রোল রুম', 'উঠান পরিষ্কার। ভেতরে ছয়জন জিম্মি, সবাই মেঝেতে বসা। দরজা ভেঙে ঢুকুন, জিম্মিদের গায়ে যেন গুলি না লাগে!', 5] },
      { id: 'hall', title: 'নাটমন্দির', player: [0, 8.4, 0], doorOpen: true, obj: ['নাটমন্দিরের সন্ত্রাসীদের থামান', 'জিম্মিরা মেঝেতে বসা · দোতলার বারান্দাতেও বন্দুকধারী · F চাপলে ঝাঁপ'],
        allies: [[-1, 4.2, [-1.4, 2.8, 1.4, 5.2]], [1, 4.2, [-1.4, 2.8, 1.4, 5.2]]],
        foes: [[0, -11, [-1.5, -13.5, 1.5, -8]], [-6.5, -10, [-7.5, -12, -5, -8]], [6.5, -10, [5, -12, 7.5, -8]], [-10.6, -20.2, [-12, -23, -9.5, -19.2]], [10.8, -21, [9.5, -23, 12, -15], 'shotgun'],
          hosGal(-9.2, -13, 'carbine', HOS_GAL_TEMPLE), hosGal(9.2, -7, 'smg', HOS_GAL_TEMPLE), hosGal(-3, 2.95, 'carbine', HOS_GAL_TEMPLE)],
        civ0: 0, hostages: [[-5.5, -16.5, Math.PI, 'kneel'], [-2, -16.5, Math.PI, 'kneel'], [2, -16.5, Math.PI, 'kneel'], [5.5, -16.5, Math.PI, 'kneel'], [-3.4, -19.4, Math.PI, 'kneel'], [3.4, -19.4, Math.PI, 'kneel']],
        lines: [['নুসরাত', 'আমরা দরজায় আছি, পেছন সামলাচ্ছি। আপনি এগোন!', 3.4], ['কন্ট্রোল রুম', 'সাবধান! দোতলার বারান্দাতেও লোক আছে, দুই পাশে আর দরজার ওপরে।', 4]],
        clearLine: 'নাটমন্দির পরিষ্কার! জিম্মিদের মুক্ত করুন, ওরা দরজা দিয়ে বেরিয়ে যাবে।' },
      { id: 'boss', title: 'হায়েনা', player: [0, -4, 0], doorOpen: true, obj: ['হায়েনাকে থামান', 'ও একজন জিম্মিকে সামনে ধরে আছে · মাথায় নিখুঁত গুলি · F চাপলে ঝাঁপ'],
        allies: [[-1, 1.5, [-1.4, -1, 1.4, 4]], [1, 1.5, [-1.4, -1, 1.4, 4]]],
        leader: [10.6, -24.6, [10, -25.2, 11.2, -24], 'smg'], leaderZone2: [-12, -25.2, 12, -20],
        foes: [[-6, -24, [-9, -25, -3.5, -21.5]], [5, -23.5, [3.5, -25, 8, -21.5]], hosGal(-9.2, -20, 'kestrel', HOS_GAL_TEMPLE), hosGal(9.2, -18, 'carbine', HOS_GAL_TEMPLE)],
        civ0: 6, hostages: [[10.6, -24.1, Math.PI, 'up'], [-11.8, -24.6, Math.PI / 2, 'kneel'], [-11.6, -22.8, Math.PI / 2, 'kneel']], shield: 0,
        lines: [['হায়েনা', 'খবরদার! আর এক পা এগোলেই এর লাশ পড়বে!', 3.6], ['কন্ট্রোল রুম', 'ওর মাথাটা জিম্মির মাথার ওপরে দেখা যাচ্ছে। নিখুঁত গুলি চাই!', 4]],
        clearLine: 'হায়েনা শেষ! বাকি জিম্মিদের মুক্ত করুন।' },
    ],
  },
  impact: (hit, dir, w, src) => { brkHitDecal(hit, dir, w, src); hosChips(hit, dir, w); },
  tick: dt => { hosTick(dt); hosYardDoves(dt, 2, 22, 6, 11, 9, 15); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  build() {
    const M = dhakaMats(), H = hosMats(), T = tmpMats(), D = dhkMats(), PM = pxpMats(), Gm = gulshanMats(), R = seeded(151);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    const NM = o => { o.nomark = true; return o; };
    // spandrels: a wall face (wide w, from y0 to y1) with a round arch of radius r cut out of it, springing at ys
    const spandrel = (mat, x, z, w, y0, y1, r, ys, ry = 0) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, y0); sh.lineTo(w / 2, y0); sh.lineTo(w / 2, y1); sh.lineTo(-w / 2, y1); sh.closePath(); const hp = new THREE.Path(); hp.moveTo(r, ys); hp.absarc(0, ys, r, 0, Math.PI, false); hp.lineTo(r, ys); sh.holes.push(hp); put(new THREE.ShapeGeometry(sh, 16), mat, x, 0, z, 0, ry, 0); };
    // ---- the boundary wall, peach with a red coping; town houses of old Dhaka beyond ----
    tmpCompound(M, R, D.peach, D.red, 6.4, .9);
    // ---- the gate house (nahabatkhana) after the photo: peach, red pilasters and bands, a tall round arch outlined in red, and the
    // music room upstairs, an arcade of round arches under a red cornice ----
    for (const sx of [-1, 1]) { box(sx * 4.2, 36.5, 4.4, 3, 7, D.peach); put(boxGeo(4.44, .3, 3.04), D.red, sx * 4.2, .15, 36.5); put(boxGeo(4.44, .16, 3.04), D.red, sx * 4.2, 3.2, 36.5);
      for (const px of [2.05, 6.35]) put(boxGeo(.3, 6.8, 3.06), D.red, sx * px, 3.5, 36.5);
      for (const fz of [34.99, 38.01]) { dhkGrilleArch(D, null, sx * 4.2, .8, 2.2, fz, 1.0, fz < 36 ? Math.PI : 0, D.win); dhkCusp(D, null, sx * 4.2, 2.2, fz + (fz < 36 ? -.02 : .02), .55, fz < 36 ? Math.PI : 0, 5, .06); } }
    box(0, 36.5, 4, 3, 2.4, D.peach, 4.6);
    for (const fz of [34.99, 38.01]) { spandrel(D.peach, 0, fz, 4, 2.6, 4.6, 2, 2.6, fz < 36 ? Math.PI : 0); put(new THREE.TorusGeometry(2.0, .18, 6, 24, Math.PI), D.red, 0, 2.6, fz + (fz < 36 ? -.03 : .03)); }
    put(boxGeo(12.8, 3.2, 3.4), D.peach, 0, 8.6, 36.5); put(boxGeo(13, .3, 3.6), D.red, 0, 7.05, 36.5); put(boxGeo(13.2, .4, 3.8), D.red, 0, 10.4, 36.5);
    for (let k = -2; k <= 2; k++) { put(boxGeo(1.4, 2.0, .04), D.win, k * 2.4, 8.3, 34.77); put(new THREE.CircleGeometry(.7, 14, 0, Math.PI), D.win, k * 2.4, 9.3, 34.775, 0, Math.PI, 0);
      put(new THREE.TorusGeometry(.75, .12, 6, 14, Math.PI), D.red, k * 2.4, 9.3, 34.74); for (const dx of [-.8, .8]) put(boxGeo(.22, 2.1, .1), D.red, k * 2.4 + dx, 8.25, 34.74); }
    for (let x = -6; x <= 6; x += .8) put(boxGeo(.3, .35, .3), D.red, x, 10.78, 34.8);
    for (let k = 0; k < 8; k++) PIGEON.perches.push({ p: V(-5.6 + k * 1.6, 10.65, 34.7), used: null });
    // the little shrine beside the gate (photo): grilled arches on a teal-panelled base, a red-ribbed pyramid spire
    { const X = -9, Z = 33.2;
      put(boxGeo(3.2, .7, 3.2), D.redD, X, .35, Z); for (const [fx, fz, ry] of [[0, 1.61, 0], [1.61, 0, Math.PI / 2], [0, -1.61, Math.PI], [-1.61, 0, -Math.PI / 2]]) for (const o of [-.75, .75]) put(new THREE.PlaneGeometry(1.2, .42), D.teal, X + fx + (ry % Math.PI ? 0 : o), .36, Z + fz + (ry % Math.PI ? o : 0), 0, ry, 0);
      put(boxGeo(3.0, 2.4, 3.0), D.peach, X, 1.9, Z);
      for (const [fx, fz, ry] of [[0, 1.51, 0], [1.51, 0, Math.PI / 2], [0, -1.51, Math.PI], [-1.51, 0, -Math.PI / 2]]) for (const o of [-.75, .75]) { const ox = ry % Math.PI ? 0 : o, oz = ry % Math.PI ? o : 0; dhkGrilleArch(D, null, X + fx + ox, .75, 2.3, Z + fz + oz, .62, ry, D.win); dhkCusp(D, null, X + fx * 1.004 + ox, 2.3, Z + fz * 1.004 + oz, .34, ry, 5, .05); }
      for (const [cx, cz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { put(boxGeo(.22, 2.4, .22), D.red, X + cx, 1.9, Z + cz); put(new THREE.CylinderGeometry(.1, .14, .6, 8), D.red, X + cx, 3.5, Z + cz); put(new THREE.ConeGeometry(.12, .4, 8), D.red, X + cx, 4.0, Z + cz); }
      put(boxGeo(3.3, .25, 3.3), D.red, X, 3.2, Z);
      put(new THREE.ConeGeometry(2.0, 3.4, 4, 1), D.peach, X, 5.0, Z, 0, Math.PI / 4, 0);
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const rib = new THREE.CylinderGeometry(.06, .06, 3.75, 5); put(rib, D.red, X + cx * .7, 5.0, Z + cz * .7, cz * .38, 0, -cx * .38); }
      for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(.3 - k * .05, .34 - k * .05, .22, 8), k % 2 ? D.peach : D.red, X, 6.8 + k * .22, Z);
      put(new THREE.ConeGeometry(.14, .7, 8), D.red, X, 8.0, Z); put(new THREE.SphereGeometry(.08, 8, 6), T.gold, X, 8.4, Z);
      NM(solid(X, Z, 3.2, 3.2, 3.3, 0, 'wall')).mat = D.peach; }
    // ---- the court: red tiles with white joints ----
    put(tplane(73, 30), D.court, 0, .011, 21.5, -Math.PI / 2);
    // ---- the pond on the west side: a parapet round it, steps (a ghat) on its east side, lotus leaves on the water ----
    { const X0 = -34.5, X1 = -20, Z0 = 10, Z1 = 33.5, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
      put(tplane(X1 - X0, Z1 - Z0), M.water, cx, .32, cz, -Math.PI / 2);
      for (const [x, z, w, d] of [[cx, Z0, X1 - X0 + .5, .5], [cx, Z1, X1 - X0 + .5, .5], [X0, cz, .5, Z1 - Z0], [X1, cz, .5, Z1 - Z0]]) put(boxGeo(w, .8, d), D.peach, x, .4, z);
      for (const [x, z, w, d] of [[cx, Z0, X1 - X0 + .5, .5], [cx, Z1, X1 - X0 + .5, .5], [X0, cz, .5, Z1 - Z0], [X1, cz, .5, Z1 - Z0]]) put(boxGeo(w + .04, .08, d + .04), D.red, x, .82, z);
      const p = solid(cx, cz, X1 - X0 + .5, Z1 - Z0 + .5, .8, 0, 'wall'); p.mat = D.peach;
      for (let k = 0; k < 5; k++) put(boxGeo(.5, .16 * (k + 1), 2.4), D.white, X1 + 2.7 - k * .5, .08 * (k + 1), 27.7, 0, 0, 0);
      for (let i = 0; i < 26; i++) put(new THREE.CircleGeometry(.3 + R() * .25, 10), T.leaf, X0 + 1 + R() * (X1 - X0 - 2), .34, Z0 + 1 + R() * (Z1 - Z0 - 2), -Math.PI / 2);
      for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(.12, 8, 6), T.lotus, X0 + 2 + R() * 10, .4, Z0 + 2 + R() * 20);
      for (let k = 0; k < 10; k++) PIGEON.perches.push({ p: V(X1, .86, Z0 + 2 + k * 2.3), used: null });
      // a grey iron fence along the pond's north side, in front of the Shiva temples
      for (let x = X0; x <= X1; x += 1.5) put(new THREE.CylinderGeometry(.03, .03, 1.1, 5), D.steel, x, 1.35, Z0);
      for (const y of [1.2, 1.85]) put(boxGeo(X1 - X0, .04, .04), D.steel, cx, y, Z0);
      for (let k = 0; k < 6; k++) { const z = 25 + k * .55; k % 3 === 2 ? PXK.bucket(PM, X1 + 3.6, 0, z, k, k) : PXK.kolshi(PM, X1 + 3.6, 0, z, k); }
    }
    { // the old banyan at the pond's south-east corner on its round brick platform, aerial roots hanging down
      const X = -17, Z = 31.5;
      put(new THREE.CylinderGeometry(2.6, 2.7, .55, 24), T.brick, X, .28, Z); put(new THREE.CylinderGeometry(2.65, 2.65, .06, 24), D.red, X, .58, Z);
      put(new THREE.CylinderGeometry(.6, 1.0, 5.5, 10), Gm.bark, X, 3.2, Z);
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = 3 + R() * 2.4; put(new THREE.IcosahedronGeometry(2.3 + R() * 1, 1), pickR(R, Gm.leaf), X + Math.cos(a) * r, 6.2 + R() * 2, Z + Math.sin(a) * r * .8, R() * 3, R() * 3, 0); }
      for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = 1.5 + R() * 3.5, h = 2 + R() * 3; put(new THREE.CylinderGeometry(.03, .05, h, 5), Gm.bark, X + Math.cos(a) * r, 6 - h / 2, Z + Math.sin(a) * r * .7); }
      solid(X, Z, 4.6, 4.6, .58, 0, 'wall').mat = T.brick; solid(X, Z, 1.6, 1.6, 5.8, .55, 'wall').mat = Gm.bark;
      tmpGarland(T, V(X - .9, 2.4, Z + .6), V(X + .9, 2.4, Z + .6), .35, 16);
    }
    // ---- the four Shiva temples, joined in a row east to west by the pond's north-east corner, facing south (photos): one high
    // plinth, white steps, brick planters, peach cells with red pilasters and bands, a big scalloped arch on each face, the striped
    // bell-shaped sikharas. Holy: no marks, no breaking ----
    dhkShivaRow(D, T, -32, 3.6, 4, 4.0);
    for (const x of [-30, -26, -22]) dhkPlanter(D, T, x, 6.38, 2.3);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) PIGEON.perches.push({ p: V(-32 + k * 4 - .9 + j * .9, 4.1, 5.65), used: null });
    { // the yajna pavilion in the court: four red and peach columns, scalloped arches, a small striped dome; the fire pit inside
      const X = -16, Z = 17;
      put(boxGeo(3.6, .3, 3.6), D.marbleG, X, .15, Z);
      for (const [cx, cz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) { box(X + cx, Z + cz, .4, .4, 3.2, D.peach); put(boxGeo(.46, .3, .46), D.red, X + cx, .15, Z + cz); put(boxGeo(.46, .25, .46), D.red, X + cx, 3.05, Z + cz); put(boxGeo(.44, .12, .44), D.green, X + cx, 2.75, Z + cz); }
      for (const [fx, fz, ry] of [[0, 1.4, 0], [1.4, 0, Math.PI / 2], [0, -1.4, Math.PI], [-1.4, 0, -Math.PI / 2]]) { dhkCusp(D, null, X + fx, 2.0, Z + fz, 1.2, ry, 7, .08); spandrel(D.peach, X + fx * 1.01, Z + fz * 1.01, 2.4, 2.0, 3.2, 1.2, 2.0, ry); }
      put(boxGeo(3.8, .35, 3.8), D.red, X, 3.37, Z); put(boxGeo(3.4, .5, 3.4), D.peach, X, 3.79, Z);
      for (const [cx, cz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) put(new THREE.ConeGeometry(.12, .45, 6), D.red, X + cx, 4.25, Z + cz);
      const t = dhkDome(D, X, 4.04, Z, 1.5, 2.4, 4, 4, 0, .08, .14); dhkFinial(D, T, X, t - .05, Z, .7);
      put(boxGeo(1.0, .35, 1.0), T.brick, X, .47, Z); put(boxGeo(.7, .05, .7), T.basalt, X, .66, Z); NM(solid(X, Z, 1.0, 1.0, .65, 0, 'wall'));
      for (let i = 0; i < 4; i++) put(new THREE.SphereGeometry(.03, 6, 5), T.flame, X - .2 + i * .13, .7, Z);
      solid(X, Z, 3.4, 3.4, .5, 3.2, 'roof');
      dhkLampStand(D, T, X + 2.2, 0, Z - 1.2); dhkLampStand(D, T, X + 2.2, 0, Z + 1.2);
      dhkPlanter(D, T, X - .1, Z - 3.2, 2.2); dhkPlanter(D, T, X - .1, Z + 3.2, 2.2);
    }
    { // a tulsi on its little red pedestal
      const X = -11.5, Z = 24; put(boxGeo(.9, .9, .9), D.red, X, .45, Z); put(boxGeo(1.0, .08, 1.0), D.peach, X, .92, Z); NM(solid(X, Z, .9, .9, .95, 0, 'wall'));
      for (let i = 0; i < 9; i++) put(new THREE.IcosahedronGeometry(.16, 0), T.leaf, X + gauss() * .12, 1.15 + R() * .4, Z + gauss() * .12, R(), R(), 0); }
    { // the bell gate across the path (photo): a deep round-arched passage, stepped corbels, the bell hanging in the crown, steel
      // lattice leaves folded back; a red-ribbed spire on top
      const Z = 28.5, DZ = 1.8;
      for (const sx of [-1, 1]) { box(sx * 2.75, Z, 1.5, DZ, 5.0, D.peach); put(boxGeo(1.54, .25, DZ + .04), D.red, sx * 2.75, .12, Z); for (const px of [2.08, 3.42]) put(boxGeo(.16, 5.0, DZ + .06), D.red, sx * px, 2.5, Z);
        for (let k = 0; k < 3; k++) put(boxGeo(.18 + k * .14, .22, DZ - .1), D.corbel, sx * (2.0 - (.09 + k * .07)), 2.65 + k * .22, Z);
        const lf = new THREE.Group(); lf.add(Mesh(boxGeo(.05, 2.7, .05), D.steel, 0, 1.35, -.8)); lf.add(Mesh(boxGeo(.05, 2.7, .05), D.steel, 0, 1.35, .8)); for (let y = .15; y < 2.7; y += .5) lf.add(Mesh(boxGeo(.04, .04, 1.6), D.steel, 0, y, 0)); for (let z = -.6; z <= .6; z += .4) lf.add(Mesh(boxGeo(.03, 2.6, .03), D.steel, 0, 1.35, z));
        lf.position.set(sx * 1.9, 0, Z); bake(lf); }
      box(0, Z, 7.0, DZ, 2.4, D.peach, 5.0); put(boxGeo(7.1, .2, DZ + .1), D.red, 0, 5.0, Z); put(boxGeo(7.2, .3, DZ + .2), D.red, 0, 7.4, Z);
      for (const fz of [Z + DZ / 2 + .005, Z - DZ / 2 - .005]) { const ry = fz > Z ? 0 : Math.PI; spandrel(D.peach, 0, fz, 4, 3.0, 5.0, 2, 3.0, ry); put(new THREE.TorusGeometry(2.0, .14, 6, 24, Math.PI), D.red, 0, 3.0, fz + (fz > Z ? .02 : -.02)); dhkCusp(D, null, 0, 6.2, fz + (fz > Z ? .02 : -.02), .55, ry, 5, .06); }
      const vault = new THREE.CylinderGeometry(2.0, 2.0, DZ, 18, 1, true, -Math.PI / 2, Math.PI); put(vault, D.peachDS, 0, 3.0, Z, -Math.PI / 2, 0, 0);
      const bell = new THREE.LatheGeometry([[0, .5], [.12, .48], [.17, .3], [.22, .05], [.33, -.02], [.34, -.05], [0, -.05]].map(([a, b]) => new THREE.Vector2(a, b)), 16); put(bell, T.brass, 0, 3.75, Z); put(new THREE.CylinderGeometry(.015, .015, .75, 4), D.iron, 0, 4.62, Z); put(new THREE.SphereGeometry(.05, 6, 5), D.iron, 0, 3.67, Z);
      put(new THREE.ConeGeometry(1.4, 2.0, 4), D.peach, 0, 8.55, Z, 0, Math.PI / 4, 0); for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(new THREE.CylinderGeometry(.05, .05, 2.25, 5), D.red, cx * .5, 8.55, Z + cz * .5, cz * .46, 0, -cx * .46);
      put(new THREE.ConeGeometry(.12, .6, 8), D.red, 0, 9.85, Z);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(-3 + k * 2, 7.58, Z), used: null });
      tmpGarland(T, V(-2, 4.6, Z + DZ / 2 + .05), V(2, 4.6, Z + DZ / 2 + .05), .4, 26);
    }
    { // flower and puja stalls along the south wall: tin roofs, heaps of marigolds, baskets of flowers that spill
      for (const x of [14, 18.5, 23, 27.5]) {
        box(x, 33.9, 4, 3, 1.0, H.woodLight, 0, 'crate'); put(boxGeo(4.4, .06, 3.4), M.roofTin, x, 2.7, 34.1, -.12, 0, 0);
        for (const dx of [-1.9, 1.9]) put(new THREE.CylinderGeometry(.04, .04, 2.6, 5), H.iron, x + dx, 1.3, 32.5);
        for (let i = 0; i < 5; i++) put(new THREE.SphereGeometry(.22 + R() * .1, 8, 6), R() < .6 ? T.marigold : T.marigoldR, x - 1.5 + R() * 1.2, 1.12, 33.4 + R() * 1.2);
        for (let i = 0; i < 3; i++) PXK.flowers(PM, x + .1 + i * .6, 1.0, 33.2, i, i + (x | 0));
        tmpGarland(T, V(x - 1.9, 2.3, 32.4), V(x + 1.9, 2.3, 32.4), .4, 18);
      }
    }
    // ---- the Durga stage on the east side (photo): an open hall facing west, a maroon stage front with gold flowers, painted gold
    // hills behind, five gilded arches with Ganesh, Lakshmi, Ma Durga, Saraswati and Kartik. Holy: no marks ----
    { const X0 = 30.2, XB = 36.0, Z0 = 13, Z1 = 27, ZC = 20, SH = 1.0, RH = 6.4;
      box((XB + X0) / 2 + .7, Z0, XB - X0 - 1.0, .4, RH, D.peach, 0); box((XB + X0) / 2 + .7, Z1, XB - X0 - 1.0, .4, RH, D.peach, 0);
      NM(box(XB, ZC, .4, Z1 - Z0 + .4, RH, D.peach)); put(boxGeo(XB - X0 + .6, .4, Z1 - Z0 + 1.0), D.roofBr, (XB + X0) / 2, RH + .2, ZC); put(boxGeo(.1, .5, Z1 - Z0 + 1.0), D.red, X0 - .32, RH + .15, ZC); solid((XB + X0) / 2, ZC, XB - X0 + .6, Z1 - Z0 + 1, .4, RH, 'roof');
      put(new THREE.PlaneGeometry(Z1 - Z0 - .4, RH - SH), D.hills, XB - .21, SH + (RH - SH) / 2, ZC, 0, -Math.PI / 2, 0);
      put(boxGeo(XB - X0 - .8, SH, Z1 - Z0 - .4), D.redD, (XB + X0) / 2 + .4, SH / 2, ZC); put(new THREE.PlaneGeometry(Z1 - Z0 - .4, SH - .1), D.flowers, X0 + .79, SH / 2, ZC, 0, -Math.PI / 2, 0);
      put(boxGeo(XB - X0 - .7, .06, Z1 - Z0 - .3), D.marbleG, (XB + X0) / 2 + .4, SH + .03, ZC);
      NM(solid((XB + X0) / 2 + .4, ZC, XB - X0 - .8, Z1 - Z0 - .4, SH, 0, 'wall')).mat = D.redD;
      for (const z of [Z0 + .5, 17.4, 22.6, Z1 - .5]) { put(new THREE.CylinderGeometry(.3, .32, RH, 14), D.orange, X0, RH / 2, z); put(boxGeo(.7, .3, .7), D.red, X0, .15, z); put(boxGeo(.7, .3, .7), D.red, X0, RH - .15, z); solid(X0, z, .6, .6, RH, 0, 'wall').mat = D.orange; }
      for (const [a, b] of [[Z0 + .5, 17.4], [17.4, 22.6], [22.6, Z1 - .5]]) dhkCusp(D, null, X0, RH - .4 - (b - a) / 2, (a + b) / 2, (b - a) / 2 - .1, -Math.PI / 2, 9, .1);
      const FX = 34.9, zs = [15.2, 17.6, 20, 22.4, 24.8], who = ['ganesh', 'lakshmi', 'durga', 'saraswati', 'kartik'];
      zs.forEach((z, i) => { const big = i === 2; dhkFrame(D, T, FX + .25, SH, z, big ? 2.3 : 1.9, big ? 2.6 : 2.2, -Math.PI / 2);
        if (big) tmpDurga(T, FX - .2, SH + .02, z, 1.25, -Math.PI / 2); else dhkDevi(D, T, FX - .1, SH + .02, z, 1.05, who[i], -Math.PI / 2); });
      tmpLamps(T, FX - 1.3, FX - 1.3, SH + .04, ZC, 1); for (const z of zs) tmpLamps(T, FX - 1.0, FX - 1.0, SH + .04, z, 1);
      NM(solid(FX - .1, ZC, 1.4, 11.6, 3.4, SH, 'c-fit'));
      tmpGarland(T, V(X0 + .05, RH - .3, Z0 + .6), V(X0 + .05, RH - .3, Z1 - .6), .8, 40);
      const li = new THREE.PointLight(0xffc27a, 14, 12, 1.6); li.position.set(32.5, 4.6, ZC); level.add(li);
      for (let k = 0; k < 5; k++) PXK.flowers(PM, X0 - .3, 0, 15 + k * 2.5, k, k);
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) PXK.chair(PM, 25.6 - r * 1.3, 0, 16.4 + k * 1.2, -Math.PI / 2, k + r);
      for (const z of [14.2, 25.8]) dhkDhak(D, X0 - 1.4, 0, z, .3);
    }
    microbus(M, 11.5, 20.5, -.4); cng(M, -8.5, 25.5, .6); rickshaw(M, R, 9, 31, -.3); rickshaw(M, R, 21.5, 29.2, 1.2);
    for (const [x, z] of [[-4.5, 31], [4.5, 31], [-4.5, 13], [4.5, 13]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    // ---- the open veranda in front of the nat mandir (photo of the inner court): round orange columns under a flat brown roof ----
    put(tplane(29, 4.2), D.marbleG, 0, .015, 8.2, -Math.PI / 2);
    for (const x of [-12, -7.5, -3, 3, 7.5, 12]) { put(new THREE.CylinderGeometry(.3, .33, 4.2, 14), D.orange, x, 2.1, 9.9); put(boxGeo(.72, .3, .72), D.red, x, .15, 9.9); put(boxGeo(.8, .22, .8), D.peach, x, 4.0, 9.9); put(new THREE.TorusGeometry(.32, .04, 5, 14), D.red, x, 3.6, 9.9, Math.PI / 2); solid(x, 9.9, .6, .6, 4.2, 0, 'wall').mat = D.orange; }
    put(boxGeo(29.2, .35, 4.4), D.roofBr, 0, 4.38, 8.2); put(boxGeo(29.3, .32, .1), D.peach, 0, 4.36, 10.42); put(boxGeo(29.3, .06, .11), D.red, 0, 4.26, 10.43); solid(0, 8.2, 29.2, 4.4, .35, 4.2, 'roof');
    for (let k = 0; k < 12; k++) PIGEON.perches.push({ p: V(-13 + k * 2.4, 4.6, 10.3), used: null });
    for (const [x, ry] of [[-5.4, 0], [5.4, 0], [-10, 0], [10, 0]]) hosShoeRack(H, x, 6.65, ry);
    for (const x of [-9.75, -5.25, 5.25, 9.75]) hosLantern(T, x, 3.3, 8.6, x > 0 ? 1 : 0, .28, 0, .6);
    for (const x of [-6.6, 6.6, -11, 11]) dhkPlanter(D, T, x, 10.95, 1.4);
    for (const sx of [-1, 1]) { PXK.plant(PM, sx * 2.6, 0, 10.9, 0); dhkDhak(D, sx * 13.6, 0, 7.2, sx * .4); }
    // ---- the nat mandir: x -13..13, z -32..6, 9.5 m high on two floors; a gallery round three sides, reached by stairs beside the door ----
    const WX = 13.25, ZF = 6, ZB = -32, HT = 9.5, WINZ = [-1, -7, -13, -19];
    put(tplane(26, 38), D.marbleG, 0, .013, -13, -Math.PI / 2);
    tmpFrontWall(this, { WX, ZF, HT, mat: D.peach, door: H.door, iron: H.brass });
    for (const fz of [ZF + .27, ZF - .27]) { dhkCusp(D, null, 0, 4.2, fz, 1.75, fz > ZF ? 0 : Math.PI, 9, .13); for (const sx of [-1, 1]) put(boxGeo(.3, 4.2, .08), D.red, sx * 1.9, 2.1, fz); }
    for (const y of [4.8, HT - .5]) put(boxGeo(2 * WX, .2, .08), D.red, 0, y, ZF + .28);
    for (const x of [-11.6, -8.4, -5.2, 5.2, 8.4, 11.6]) { dhkGrilleArch(D, null, x, 5.5, 7.3, ZF + .27, 1.3, 0, D.win); dhkCusp(D, null, x, 7.3, ZF + .29, .7, 0, 5, .07); }
    tmpGarland(T, V(-1.75, 4.1, ZF + .32), V(1.75, 4.1, ZF + .32), .5, 26);
    tmpSideWalls({ WX, ZF, ZB, HT, WINZ, LOW: 1.0, W1: 3.4, B2: 5.4, W2: 7.6, mat: D.peach, panes: D.pane, trim: D.red });
    for (const sx of [-1, 1]) { for (const y of [8.4, 4.6]) put(new THREE.PlaneGeometry(38, .2), D.red, sx * (WX - .26), y, -13, 0, -sx * Math.PI / 2, 0); put(new THREE.PlaneGeometry(38, .12), D.red, sx * (WX - .26), .9, -13, 0, -sx * Math.PI / 2, 0); for (const y of [8.4, 4.6, .3]) put(new THREE.PlaneGeometry(38.5, .2), D.red, sx * (WX + .26), y, -13, 0, sx * Math.PI / 2, 0); }
    // the ceiling, beams, the roof outside: flat, with a red parapet
    solid(0, -13, 27, 38.5, .4, HT, 'roof');
    put(tplane(26, 38), D.peach, 0, HT - .02, -13, Math.PI / 2);
    for (let z = 4; z > ZB; z -= 4) put(boxGeo(26, .35, .4), D.red, 0, HT - .2, z);
    put(boxGeo(27, .5, 38.6), D.peach, 0, HT + .25, -13);
    for (const [x, z, w, d] of [[0, 6.1, 27, .3], [-13.35, -13, .3, 38.4], [13.35, -13, .3, 38.4]]) { put(boxGeo(w, .9, d), D.peach, x, HT + .95, z); put(boxGeo(w + .06, .16, d + .06), D.red, x, HT + 1.42, z); put(boxGeo(w + .06, .12, d + .06), D.red, x, HT + .5, z); }
    for (let x = -12; x <= 12; x += 1.5) { put(new THREE.CylinderGeometry(.09, .12, .3, 6), D.red, x, HT + 1.65, 6.1); put(new THREE.ConeGeometry(.1, .35, 6), D.red, x, HT + 1.97, 6.1); }
    // ---- the main temple behind (photos): a peach block with red bands and a row of little red pinnacles, three domed sikharas
    // striped with red arcs, the middle one much the tallest in four receding tiers ----
    for (const sx of [-1, 1]) box(sx * 6.45, -34.4, 9.1, 4.2, 16.0, D.peach);
    box(0, -34.4, 3.8, 4.2, 11.8, D.peach, 4.2); box(0, -36.3, 3.8, .4, 4.2, D.peach);
    for (const y of [15.9, 15.0, 11.9, 9.6]) put(boxGeo(22.3, .2, 4.5), D.red, 0, y, -34.4);
    for (let x = -10.6; x <= 10.6; x += 1.06) for (const fz of [-32.2, -36.6]) { put(new THREE.CylinderGeometry(.08, .11, .3, 6), D.red, x, 16.15, fz); put(new THREE.ConeGeometry(.09, .32, 6), D.red, x, 16.45, fz); }
    for (const x of [-9, -6, -3, 0, 3, 6, 9]) for (const [fz, ry] of [[-36.62, Math.PI], [-32.18, 0]]) { const y = 13.2; put(boxGeo(1.2, 1.0, .02), D.peachD, x, y - .5, fz); put(new THREE.CircleGeometry(.6, 14, 0, Math.PI), D.peachD, x, y, fz, 0, ry, 0); dhkCusp(D, null, x, y, fz + (ry ? -.02 : .02), .62, ry, 5, .06); for (const dx of [-.7, .7]) put(boxGeo(.16, 2.2, .06), D.red, x + dx, 13.0, fz); }
    const ring = (x, y, z, r, n) => { for (let k = 0; k < n; k++) { const a = k / n * 6.283 + Math.PI / n; put(new THREE.CylinderGeometry(.08, .1, .28, 6), D.red, x + Math.cos(a) * r, y + .14, z + Math.sin(a) * r); put(new THREE.ConeGeometry(.08, .3, 6), D.red, x + Math.cos(a) * r, y + .43, z + Math.sin(a) * r); } };
    const tiers = (x, z, list, fs) => { let y = 16.25; list.forEach(([R, H, rows, close], i) => { const yy = dhkDome(D, x, y, z, R, H, rows, 4, 0, .04, close); if (i < list.length - 1) { const r2 = R * close; put(new THREE.CylinderGeometry(r2 * 1.05, r2 * 1.05, .18, 16), D.red, x, yy + .09, z); ring(x, yy + .18, z, r2 * 1.08, 8); y = yy + .18; } else y = yy; }); return dhkFinial(D, T, x, y - .05, z, fs); };
    const top = tiers(0, -34.4, [[3.7, 5.6, 5, .68], [2.7, 5.0, 5, .66], [1.9, 4.6, 5, .62], [1.3, 5.8, 6, .14]], 2.0);
    for (const sx of [-1, 1]) tiers(sx * 7, -34.4, [[2.4, 3.8, 4, .64], [1.6, 4.6, 5, .14]], 1.2);
    put(new THREE.CylinderGeometry(.03, .03, 3, 5), T.basalt, 0, top + 1.2, -34.4); put(new THREE.PlaneGeometry(1.2, .6), T.pennant, .62, top + 2.3, -34.4);
    // ---- inside, the north end: the main temple's front as the hall's back wall (photo): a raised marble veranda behind an arcade of
    // red pillars and five scalloped arches, black iron grilles in the four side bays, the middle bay open on the sanctum; three carved
    // doors, bells and garlands behind. None of it takes a mark ----
    NM(box(-7.325, ZB, 11.85, .5, HT, D.peach)); NM(box(7.325, ZB, 11.85, .5, HT, D.peach)); NM(box(0, ZB, 2.8, .5, HT - 4.0, D.peach, 4.0));
    for (const y of [6.6, 9.0]) put(boxGeo(23.6, .2, .1), D.red, 0, y, ZB + .3);
    { // the sanctum (Saimon asked for Ma Durga, 2026-12-26): seen through a brass grille across the open middle door, which nobody passes
      // and no round goes through. Inside: red walls, a marble floor, her pedestal, Ma Durga with her lion and the painted arch, lamps, garlands
      const g = new THREE.Group();
      for (let i = 0; i <= 14; i++) g.add(Mesh(new THREE.CylinderGeometry(.018, .018, 3.95, 6), H.brass, -1.4 + i * .2, 2.0, 0));
      for (const y of [.42, 1.4, 2.6, 3.92]) g.add(Mesh(boxGeo(2.8, .05, .05), H.brass, 0, y, 0));
      g.position.set(0, 0, ZB - .05); bake(g);
      const gr = NM(solid(0, ZB, 2.8, .5, 4.0, 0, 'c-fit')); gr.mat = H.brass;
      put(tplane(3.8, 3.85), H.marble, 0, .36, -34.17, -Math.PI / 2);
      for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(3.85, 4.2), T.vermilion, sx * 1.89, 2.1, -34.17, 0, -sx * Math.PI / 2, 0);
      put(new THREE.PlaneGeometry(3.8, 4.2), T.vermilion, 0, 2.1, -36.09); put(new THREE.PlaneGeometry(3.8, 3.85), T.cream, 0, 4.19, -34.17, Math.PI / 2);
      put(boxGeo(1.7, .6, 1.2), T.vermilion, 0, .65, -34.6); put(boxGeo(1.74, .06, 1.24), T.gold, 0, .96, -34.6);
      tmpDurga(T, 0, .99, -34.45, 1.1);
      tmpLamps(T, -.8, .8, .99, -33.95, 8);
      tmpGarland(T, V(-1.8, 3.9, -35.9), V(1.8, 3.9, -35.9), .6, 24); tmpGarland(T, V(-1.85, 3.6, -33.2), V(-1.85, 3.6, -35.6), .5, 18); tmpGarland(T, V(1.85, 3.6, -33.2), V(1.85, 3.6, -35.6), .5, 18);
      for (const sx of [-1, 1]) put(boxGeo(.1, 3.6, 1.15), H.door, sx * 1.8, 2.15, ZB - .85); // the carved leaves, swung open against the sanctum's sides
      const li = new THREE.PointLight(0xffc27a, 9, 7, 1.6); li.position.set(0, 3.2, -33.4); level.add(li);
    }
    put(boxGeo(25.8, .35, 5.6), D.marbleG, 0, .175, -29.2); NM(solid(0, -29.2, 25.8, 5.6, .35, 0, 'wall'));
    put(new THREE.PlaneGeometry(25.8, .12), D.red, 0, .36, -26.38);
    { const PX = [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5], AZ = -27, YS = 2.6, YT = 4.9;
      for (const x of PX) { put(boxGeo(.46, YT - .35, .46), D.red, x, .35 + (YT - .35) / 2, AZ); put(boxGeo(.56, .14, .56), D.green, x, YS - .1, AZ); put(boxGeo(.56, .1, .56), D.peach, x, YS + .05, AZ); put(boxGeo(.56, .2, .56), D.red, x, .45, AZ); NM(solid(x, AZ, .46, .46, YT - .35, .35, 'wall')).mat = D.red; }
      for (let i = 0; i < 5; i++) { const x0 = PX[i] + .23, x1 = PX[i + 1] - .23, xc = (x0 + x1) / 2, r = (x1 - x0) / 2;
        for (const fz of [AZ + .24, AZ - .24]) { const ry = fz > AZ ? 0 : Math.PI; spandrel(D.peach, xc, fz, x1 - x0, YS, YT, r, YS, ry); dhkCusp(D, null, xc, YS, fz + (fz > AZ ? .02 : -.02), r - .05, ry, 11, .1); }
        put(boxGeo(x1 - x0, .48, .02), D.peach, xc, YT - .24, AZ);
        if (i !== 2) { dhkGrilleArch(D, null, xc, .35, YS, AZ, x1 - x0 - .05, 0, D.pane[0]); NM(solid(xc, AZ, x1 - x0, .2, YS + r - .35, .35, 'c-fit')).mat = D.iron; } }
      put(boxGeo(22.0, .35, .7), D.red, 0, YT + .17, AZ); put(boxGeo(22.0, .9, .5), D.peach, 0, YT + .8, AZ); put(boxGeo(22.1, .14, .56), D.red, 0, YT + 1.3, AZ);
      for (let x = -10.5; x <= 10.5; x += .75) { put(new THREE.ConeGeometry(.1, .32, 4), D.red, x, YT + .5, AZ + .3, 0, Math.PI / 4, 0); put(new THREE.ConeGeometry(.08, .28, 5), D.red, x, YT + 1.5, AZ); }
      for (let x = -9.75; x <= 9.75; x += 1.5) { put(new THREE.CircleGeometry(.28, 10, 0, Math.PI), D.peachD, x, YT + .55, AZ + .26); dhkCusp(D, null, x, YT + .55, AZ + .27, .3, 0, 5, .04); put(new THREE.ConeGeometry(.06, .18, 5), D.green, x + .37, YT + .6, AZ + .28); }
      put(boxGeo(22.0, .3, 5.0), D.peach, 0, YT + 1.5, -29.5); solid(0, -29.5, 22, 5, .3, YT + 1.35, 'roof');
    }
    { const g = new THREE.Group(); // the three doors: carved wooden leaves in red-and-gold frames, brass studs
      for (const [x, w, h] of [[-6.8, 1.6, 2.8], [0, 2.8, 3.65], [6.8, 1.6, 2.8]]) {
        if (x === 0) { for (const sx of [-1, 1]) g.add(Mesh(boxGeo(.25, h + .25, .14), D.red, sx * (w / 2 + .12), .35 + (h + .25) / 2 - .175, .07)); g.add(Mesh(boxGeo(w + .5, .25, .14), D.red, 0, 4.12, .07)); }
        else {
        g.add(Mesh(boxGeo(w + .5, h + .5, .12), D.red, x, .35 + (h + .5) / 2, .06));
        g.add(Mesh(boxGeo(w, h, .1), H.door, x, .35 + h / 2, .14));
        g.add(Mesh(boxGeo(.04, h, .02), T.gold, x, .35 + h / 2, .2));
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(Mesh(new THREE.SphereGeometry(.035, 6, 5), H.brass, x + s * w * .25, .35 + h * (.2 + i * .2), .2));
        }
        g.add(Mesh(new THREE.TorusGeometry(w / 2 + .25, .08, 6, 16, Math.PI), T.gold, x, .35 + h + .25, .1));
      }
      g.position.set(0, 0, ZB + .25); bake(g);
    }
    for (let i = 0; i < 7; i++) tmpBell(T, -.9 + i * .3, 4.42, ZB + .7, .8);
    put(boxGeo(2.4, .05, .05), H.brass, 0, 4.59, ZB + .7);
    for (const [x, w] of [[-6.8, 1.6], [0, 2.8], [6.8, 1.6]]) tmpGarland(T, V(x - w / 2 - .2, x ? 3.75 : 4.3, ZB + .45), V(x + w / 2 + .2, x ? 3.75 : 4.3, ZB + .45), .35, 20);
    for (const sx of [-1, 1]) { // brass lamp stands at the middle door: part of the shrine
      put(new THREE.CylinderGeometry(.22, .28, .06, 12), H.brass, sx * 1.9, .38, -29.6); put(new THREE.CylinderGeometry(.03, .04, 1.3, 8), H.brass, sx * 1.9, 1.0, -29.6);
      put(new THREE.CylinderGeometry(.2, .08, .1, 12), H.brass, sx * 1.9, 1.7, -29.6); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; put(new THREE.SphereGeometry(.022, 6, 5), T.flame, sx * 1.9 + Math.cos(a) * .15, 1.8, -29.6 + Math.sin(a) * .15); }
      NM(solid(sx * 1.9, -29.6, .5, .5, 1.5, .35, 'wall'));
    }
    tmpLamps(T, -3, 3, .36, -27.6, 18);
    // columns: round and orange with red bands, under the gallery edges
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { put(new THREE.CylinderGeometry(.32, .34, HT, 14), D.orange, sx * 8.1, HT / 2, z); solid(sx * 8.1, z, .6, .6, HT, 0, 'wall').mat = D.orange; for (const y of [.25, 1.2, HT - 1.2, HT - .35]) put(new THREE.CylinderGeometry(.37, .37, .16, 14), D.red, sx * 8.1, y, z); }
    // ---- the upper floor: a gallery round three sides at 4.6 m, painted red, garlands along its rail ----
    const UP = hosUpper({ WX, ZF, GY: 4.3, GT: 4.6, GZ0: -24, GZ1: 2.5, GE: 8.45, deck: D.red, top: D.marbleG, edge: D.peach, step: [D.marbleG, D.white], rail: { wood: D.red, woodDark: D.redD, woodLight: D.peach } });
    for (const sx of [-1, 1]) {
      for (const z of [-19, -12, -5]) for (let k = 0; k < 3; k++) hosChair(H, sx * (10.4 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), UP.GT);
      hosStandFan(H, sx * 12.4, -9, sx > 0 ? -Math.PI / 2 : Math.PI / 2, UP.GT);
      for (const z of [-3.5, -10.5, -17.5]) hosFan(H, sx * 10.7, UP.GY - .3, z, 10 + R() * 3, .26);
      for (let z = -22; z < 2; z += 4) tmpGarland(T, V(sx * 8.5, UP.GT + .82, z), V(sx * 8.5, UP.GT + .82, z + 4), .3, 14);
    }
    // ---- cover on the floor: low wooden chowkis in the middle, benches under the galleries ----
    for (const z of [-2, -6.5]) for (const sx of [-1, 1]) hosDesk(T, sx * 3.6, z, 4.4, 0, H.woodDark);
    for (const z of [-13.5, -21.5]) for (const sx of [-1, 1]) hosDesk(T, sx * 3.8, z, 3.6, 0, H.woodDark);
    for (const z of [1, -5, -11, -17]) for (const sx of [-1, 1]) hosPew(H, sx * 11, z, 3.2, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    // ---- the fittings that break: glass chandeliers, fans, tubes, clocks, speakers, stand fans, flower vases ----
    for (const z of [-7, -18]) hosChandelier(H, 0, 7.2, z, 1.1, 14, 1.4);
    for (const z of [-3.5, -10.5, -17.5]) for (const x of [-4.8, 4.8]) hosFan(H, x, 8.2, z, 9 + R() * 5, 1.1);
    for (const sx of [-1, 1]) for (const z of COLZ) { const f = z < -3 ? 1 : -1; hosTube(H, sx * 7.78, 3.3, z + f * .0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, z === -9 ? 7 : 0); }
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16]) hosTube(H, sx * (WX - .3), 2.9, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, -6, 6.6, ZF - .3, Math.PI); hosClock(H, 6, 6.6, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 7.76, 6.0, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 7.76, 6.0, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-12.2, 4.8], [12.2, 4.8]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 + .5 : Math.PI / 2 - .5);
    for (const sx of [-1, 1]) { hosVase(H, sx * 12.4, -20.4); hosVase(H, sx * 6, -25.4); }
    // ---- more that breaks and tumbles (NVIDIA PhysX): festival drums, hanging lanterns, two more chandeliers, water pots and flowers ----
    for (const sx of [-1, 1]) { dhkDhak(D, sx * 11.25, 0, -14, sx * 1.4); dhkDhak(D, sx * 11.2, UP.GT, .6, 0); dhkDhak(D, sx * 12.3, 0, 2.6, sx);
      for (const z of [-3, -11, -19]) hosLantern(T, sx * 6.4, 6.4, z, (z & 1) + (sx > 0 ? 1 : 0), .3, 0, 2.6);
      for (const z of [-2.6, -9.6, -16]) { PXK.flowers(PM, sx * 11.65, 0, z + .3, 0, z & 3); }
      for (const z of [-5.6, -12.6, -19.6]) PXK.kolshi(PM, sx * 11.9, UP.GT, z, z); for (const z of [-8.4, -15.4]) PXK.flowers(PM, sx * 11.9, UP.GT, z, 0, (z + 9) & 3); }
    hosChandelier(H, 0, 7.4, 1.5, .8, 8, 1.3); hosChandelier(H, 0, 7.4, -12.5, .8, 8, 1.3);
    // ---- pigeons and doves: a flock in the courtyard, more in the beams that burst out when the doors go in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.6], [0, ZF]);
  },
};

export { dhakeshwariLevel };
