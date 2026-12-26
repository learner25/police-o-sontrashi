import '../pagoda/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { cng, rickshaw } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosMats, hosPew, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosVase, hosYardDoves } from '../hostage/kit.js';
import { HOS_GAL_TEMPLE, hosDesk, hosUpper, tmpBell, tmpCompound, tmpDurga, tmpFrontWall, tmpGarland, tmpLamps, tmpMats, tmpSideWalls } from '../temples/kit.js';

/* ---- ঢাকেশ্বরী, level ১৫: a hostage crisis at Dhakeshwari temple in old Dhaka. Laid out after the real compound: the nahabatkhana
   gate in the south wall, the long pond on the west side with the old banyan at its south-east corner, the four small Shiva temples in
   a row by the pond, a second gate with a bell, the nat mandir in front of the main temple, which faces south with three carved doors
   and its tall sikhara over the middle; Ma Durga stands in the sanctum behind the open middle door (Saimon asked for her). Stage one is the courtyard, stage two the nat mandir (built here as a closed hall with a
   gallery round three sides, so the gang can hold it), stage three the boss, হায়েনা, with a hostage held in front of him by the
   sanctum steps. A brass grille across the open middle door keeps everyone and every round out of the sanctum. The main temple's front, its doors, the veranda and the four Shiva
   temples never take a mark and cannot be broken; there is no writing anywhere. The gang belongs to no faith ---- */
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
      { id: 'court', title: 'মন্দিরের উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'শিবমন্দির, ঘণ্টা-তোরণ আর মাইক্রোবাসের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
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
    const M = dhakaMats(), H = hosMats(), T = tmpMats(), Gm = gulshanMats(), R = seeded(151);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    const NM = o => { o.nomark = true; return o; };
    // ---- the boundary wall, cream with a red coping; town houses of old Dhaka beyond ----
    tmpCompound(M, R, T.cream, T.vermilion, 6.4, .9);
    // ---- the nahabatkhana gate: a tall two-storey gateway over the entrance, yellow with red trim, a music room on top ----
    for (const sx of [-1, 1]) { box(sx * 4.2, 36.5, 4.4, 3, 7, T.templeYellow); put(boxGeo(4.44, .3, 3.04), T.vermilion, sx * 4.2, 1.1, 36.5); }
    box(0, 36.5, 4, 3, 2.4, T.templeYellow, 4.6);
    put(new THREE.TorusGeometry(2, .25, 6, 20, Math.PI), T.vermilion, 0, 4.6, 35.0); put(new THREE.TorusGeometry(2, .25, 6, 20, Math.PI), T.vermilion, 0, 4.6, 38.0);
    put(boxGeo(12.8, 3.2, 3.4), T.templeYellow, 0, 8.6, 36.5); put(boxGeo(13, .3, 3.6), T.vermilion, 0, 7.05, 36.5); put(boxGeo(13.2, .35, 3.8), T.vermilion, 0, 10.35, 36.5);
    for (let k = -2; k <= 2; k++) { put(new THREE.PlaneGeometry(1.1, 1.8), T.grille[k & 1], k * 2.4, 8.5, 34.78, 0, Math.PI, 0); put(new THREE.TorusGeometry(.55, .07, 6, 14, Math.PI), T.vermilion, k * 2.4, 9.4, 34.76); }
    put(new THREE.PlaneGeometry(12.8, .45), T.frieze, 0, 9.95, 34.78, 0, Math.PI, 0);
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.9, .9, .3, 12), T.templeYellow, sx * 5.6, 10.7, 36.5); for (const [dx, dz] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) put(new THREE.CylinderGeometry(.07, .07, 1.2, 6), T.vermilion, sx * 5.6 + dx, 11.4, 36.5 + dz); put(new THREE.SphereGeometry(.95, 12, 8, 0, 6.283, 0, Math.PI / 2), T.templeYellow, sx * 5.6, 12.0, 36.5); put(new THREE.ConeGeometry(.08, .7, 6), T.gold, sx * 5.6, 13.2, 36.5); }
    for (let k = 0; k < 8; k++) PIGEON.perches.push({ p: V(-5.6 + k * 1.6, 10.6, 34.7), used: null });
    // ---- the courtyard: brick paving, a marble path to the nat mandir ----
    put(tplane(73, 30), H.courtTile, 0, .011, 21.5, -Math.PI / 2);
    put(tplane(4.4, 26), H.marble, 0, .014, 22.5, -Math.PI / 2);
    // ---- the pond on the west side: a parapet round it, steps (a ghat) on its east side, lotus leaves on the water ----
    { const X0 = -34.5, X1 = -20, Z0 = 8.5, Z1 = 33.5, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
      put(tplane(X1 - X0, Z1 - Z0), M.water, cx, .32, cz, -Math.PI / 2);
      for (const [x, z, w, d] of [[cx, Z0, X1 - X0 + .5, .5], [cx, Z1, X1 - X0 + .5, .5], [X0, cz, .5, Z1 - Z0], [X1, cz, .5, Z1 - Z0]]) put(boxGeo(w, .8, d), T.cream, x, .4, z);
      for (const [x, z, w, d] of [[cx, Z0, X1 - X0 + .5, .5], [cx, Z1, X1 - X0 + .5, .5], [X0, cz, .5, Z1 - Z0], [X1, cz, .5, Z1 - Z0]]) put(boxGeo(w + .04, .08, d + .04), T.vermilion, x, .82, z);
      const p = solid(cx, cz, X1 - X0 + .5, Z1 - Z0 + .5, .8, 0, 'wall'); p.mat = T.cream;
      for (let k = 0; k < 5; k++) put(boxGeo(.5, .16 * (k + 1), 2.4), T.cream, X1 + 2.7 - k * .5, .08 * (k + 1), 27.7, 0, 0, 0);
      for (let i = 0; i < 26; i++) put(new THREE.CircleGeometry(.3 + R() * .25, 10), T.leaf, X0 + 1 + R() * (X1 - X0 - 2), .34, Z0 + 1 + R() * (Z1 - Z0 - 2), -Math.PI / 2);
      for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(.12, 8, 6), T.lotus, X0 + 2 + R() * 10, .4, Z0 + 2 + R() * 20);
      for (let k = 0; k < 10; k++) PIGEON.perches.push({ p: V(X1, .86, Z0 + 2 + k * 2.4), used: null });
    }
    { // the old banyan at the pond's south-east corner on its round brick platform, aerial roots hanging down
      const X = -17, Z = 31.5;
      put(new THREE.CylinderGeometry(2.6, 2.7, .55, 24), T.brick, X, .28, Z); put(new THREE.CylinderGeometry(2.65, 2.65, .06, 24), T.vermilion, X, .58, Z);
      put(new THREE.CylinderGeometry(.6, 1.0, 5.5, 10), Gm.bark, X, 3.2, Z);
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = 3 + R() * 2.4; put(new THREE.IcosahedronGeometry(2.3 + R() * 1, 1), pickR(R, Gm.leaf), X + Math.cos(a) * r, 6.2 + R() * 2, Z + Math.sin(a) * r * .8, R() * 3, R() * 3, 0); }
      for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = 1.5 + R() * 3.5, h = 2 + R() * 3; put(new THREE.CylinderGeometry(.03, .05, h, 5), Gm.bark, X + Math.cos(a) * r, 6 - h / 2, Z + Math.sin(a) * r * .7); }
      solid(X, Z, 4.6, 4.6, .58, 0, 'wall').mat = T.brick; solid(X, Z, 1.6, 1.6, 5.8, .55, 'wall').mat = Gm.bark;
      tmpGarland(T, V(X - .9, 2.4, Z + .6), V(X + .9, 2.4, Z + .6), .35, 16);
    }
    // ---- the four Shiva temples in a row by the pond's north-east corner: each on a high plinth with steps, a square cella with a
    // shut door, a roof of six receding tiers, a lotus and a kalasa on top. Holy: no marks, no breaking ----
    for (const z of [11, 15.5, 20, 24.5]) {
      const X = -16.5;
      put(boxGeo(3.4, 1.2, 3.4), T.ochre, X, .6, z); put(boxGeo(3.46, .1, 3.46), T.cream, X, 1.2, z);
      for (let k = 0; k < 4; k++) put(boxGeo(.35, .3 * (k + 1), 1.4), z === 24.5 ? H.marble : T.ochre, X + 1.7 + (3 - k) * .35 + .17, .15 * (k + 1), z);
      put(boxGeo(2.4, 2.4, 2.4), T.ochre, X, 2.4, z); put(boxGeo(.04, 1.5, .8), H.door, X + 1.21, 2.0, z); put(new THREE.TorusGeometry(.42, .06, 6, 12, Math.PI), T.cream, X + 1.22, 2.75, z, 0, Math.PI / 2, 0);
      let y = 3.6; for (let k = 0; k < 6; k++) { const w = 2.7 - k * .36; put(boxGeo(w, .42, w), T.ochre, X, y + .21, z); put(boxGeo(w + .06, .06, w + .06), T.cream, X, y + .42, z); y += .48; }
      const lo = new THREE.SphereGeometry(.42, 12, 6); lo.scale(1, .5, 1); put(lo, T.ochre, X, y + .1, z);
      put(new THREE.SphereGeometry(.2, 10, 8), T.gold, X, y + .42, z); put(new THREE.ConeGeometry(.06, .5, 6), T.gold, X, y + .82, z);
      NM(solid(X, z, 3.4, 3.4, 1.2, 0, 'wall')).mat = T.ochre; NM(solid(X, z, 2.4, 2.4, 5.6, 1.2, 'wall')).mat = T.ochre;
      NM(solid(X + 2.4, z, 1.4, 1.4, .6, 0, 'wall')).mat = T.ochre;
      for (let k = 0; k < 3; k++) PIGEON.perches.push({ p: V(X - .9 + k * .9, y + .02, z + .9), used: null });
    }
    { // the second gate with its bell, across the marble path
      for (const sx of [-1, 1]) { box(sx * 2.4, 28.5, .8, .8, 4.4, T.templeYellow); put(boxGeo(.9, .25, .9), T.vermilion, sx * 2.4, .12, 28.5); put(boxGeo(.9, .25, .9), T.vermilion, sx * 2.4, 4.3, 28.5); }
      put(new THREE.TorusGeometry(2, .22, 6, 20, Math.PI), T.vermilion, 0, 4.4, 28.5); put(boxGeo(5.6, .5, .9), T.templeYellow, 0, 4.7, 28.5);
      put(boxGeo(1.8, 1.4, .7), T.templeYellow, 0, 5.65, 28.5); put(new THREE.ConeGeometry(1.2, .8, 4), T.vermilion, 0, 6.75, 28.5, 0, Math.PI / 4, 0);
      const b = new THREE.CylinderGeometry(.12, .3, .5, 14, 1, true); put(b, T.brass, 0, 5.55, 28.5); put(boxGeo(.6, .06, .06), T.basalt, 0, 5.86, 28.5);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(-2.4 + k * 1.6, 4.98, 28.5), used: null });
      tmpGarland(T, V(-2, 3.9, 28.08), V(2, 3.9, 28.08), .5, 26);
    }
    { // flower and puja stalls along the east wall: tin roofs, heaps of marigolds, incense and sweets boxes
      for (const z of [12, 17, 22, 27]) {
        box(33, z, 3, 4, 1.0, H.woodLight, 0, 'crate'); put(boxGeo(3.4, .06, 4.4), M.roofTin, 33.2, 2.7, z, 0, 0, .12);
        for (const [dx, dz] of [[-1.4, -1.9], [-1.4, 1.9]]) put(new THREE.CylinderGeometry(.04, .04, 2.6, 5), H.iron, 33 + dx, 1.3, z + dz);
        for (let i = 0; i < 7; i++) put(new THREE.SphereGeometry(.22 + R() * .1, 8, 6), R() < .6 ? T.marigold : T.marigoldR, 32.2 + R() * 1.6, 1.12, z - 1.5 + R() * 3);
        tmpGarland(T, V(31.6, 2.3, z - 1.9), V(31.6, 2.3, z + 1.9), .4, 18);
      }
    }
    microbus(M, 11.5, 20.5, -.4); cng(M, -8.5, 25.5, .6); rickshaw(M, R, 9, 31, -.3); rickshaw(M, R, 24, 33.5, 1.2);
    for (const [x, z] of [[-4.5, 31], [4.5, 31], [-4.5, 13], [4.5, 13]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    // ---- the veranda in front of the nat mandir: an arcade of yellow columns and red scalloped arches under a flat roof ----
    put(tplane(29, 4.2), H.marble, 0, .015, 8.2, -Math.PI / 2);
    for (const x of [-12, -7.5, -3, 3, 7.5, 12]) { put(new THREE.CylinderGeometry(.28, .32, 4.2, 14), T.templeYellow, x, 2.1, 9.9); put(boxGeo(.72, .3, .72), T.vermilion, x, .15, 9.9); put(boxGeo(.72, .3, .72), T.vermilion, x, 3.95, 9.9); solid(x, 9.9, .6, .6, 4.2, 0, 'wall').mat = T.templeYellow; }
    for (const [a, b] of [[-12, -7.5], [-7.5, -3], [-3, 3], [3, 7.5], [7.5, 12]]) { put(new THREE.TorusGeometry((b - a) / 2, .14, 6, 18, Math.PI), T.vermilion, (a + b) / 2, 3.0, 9.9); for (let k = 1; k < 6; k++) put(new THREE.SphereGeometry(.12, 6, 5), T.vermilion, (a + b) / 2 + Math.cos(k / 6 * Math.PI) * (b - a) / 2, 3.0 + Math.sin(k / 6 * Math.PI) * (b - a) / 2 - .15, 9.9); }
    put(boxGeo(29.2, .35, 4.4), T.templeYellow, 0, 4.38, 8.2); solid(0, 8.2, 29.2, 4.4, .35, 4.2, 'roof');
    put(new THREE.PlaneGeometry(29.2, .4), T.frieze, 0, 4.2, 10.41);
    for (let x = -14; x <= 14; x += 1) put(boxGeo(.5, .5, .2), T.vermilion, x, 4.8, 10.3);
    for (let k = 0; k < 12; k++) PIGEON.perches.push({ p: V(-13 + k * 2.4, 5.08, 10.3), used: null });
    for (const [x, ry] of [[-5.4, 0], [5.4, 0], [-10, 0], [10, 0]]) hosShoeRack(H, x, 6.65, ry);
    // ---- the nat mandir: x -13..13, z -32..6, 9.5 m high on two floors; a gallery round three sides, reached by stairs beside the door ----
    const WX = 13.25, ZF = 6, ZB = -32, HT = 9.5, WINZ = [-1, -7, -13, -19];
    put(tplane(26, 38), T.floorChk, 0, .013, -13, -Math.PI / 2);
    tmpFrontWall(this, { WX, ZF, HT, mat: T.templeYellow, door: H.door, iron: H.brass });
    put(new THREE.TorusGeometry(1.75, .14, 6, 18, Math.PI), T.vermilion, 0, 4.2, ZF + .28); put(new THREE.TorusGeometry(1.75, .14, 6, 18, Math.PI), T.vermilion, 0, 4.2, ZF - .28);
    tmpGarland(T, V(-1.75, 4.1, ZF + .32), V(1.75, 4.1, ZF + .32), .5, 26);
    tmpSideWalls({ WX, ZF, ZB, HT, WINZ, LOW: 1.0, W1: 3.4, B2: 5.4, W2: 7.6, mat: T.templeYellow, panes: T.grille, trim: T.vermilion });
    for (const sx of [-1, 1]) { put(new THREE.PlaneGeometry(38, .45), T.frieze, sx * (WX - .26), 8.4, -13, 0, -sx * Math.PI / 2, 0); put(new THREE.PlaneGeometry(38, .12), T.vermilion, sx * (WX - .26), .9, -13, 0, -sx * Math.PI / 2, 0); }
    // the ceiling, beams, the roof outside: flat, with a red parapet
    solid(0, -13, 27, 38.5, .4, HT, 'roof');
    put(tplane(26, 38), T.cream, 0, HT - .02, -13, Math.PI / 2);
    for (let z = 4; z > ZB; z -= 4) put(boxGeo(26, .35, .4), T.vermilion, 0, HT - .2, z);
    put(boxGeo(27, .5, 38.6), T.templeYellow, 0, HT + .25, -13);
    for (const [x, z, w, d] of [[0, 6.1, 27, .3], [-13.35, -13, .3, 38.4], [13.35, -13, .3, 38.4]]) { put(boxGeo(w, .9, d), T.vermilion, x, HT + .95, z); }
    for (let x = -12; x <= 12; x += 2) put(new THREE.ConeGeometry(.14, .5, 4), T.templeYellow, x, HT + 1.65, 6.1);
    // ---- the main temple behind: a yellow block with red bands, three sikharas, the tall one over the middle room, a red pennant ----
    // the main temple's block, hollow in the middle for the sanctum (x ±1.9, from the hall's back wall to z -36.1, 4.2 m high)
    for (const sx of [-1, 1]) box(sx * 6.45, -34.4, 9.1, 4.2, 10.6, T.templeYellow);
    box(0, -34.4, 3.8, 4.2, 6.4, T.templeYellow, 4.2); box(0, -36.3, 3.8, .4, 4.2, T.templeYellow);
    put(boxGeo(22.2, .4, 4.4), T.vermilion, 0, 10.7, -34.4); put(new THREE.PlaneGeometry(22, .45), T.frieze, 0, 10.0, -36.52, 0, Math.PI, 0); put(new THREE.PlaneGeometry(22, .45), T.frieze, 0, 10.0, -32.28);
    const sikhara = (x, z, w0, n, dw, th) => {
      let y = 10.9; for (let k = 0; k < n; k++) { const w = w0 - k * dw, gg = new THREE.CylinderGeometry(w * .52, w * .62, th, 8, 1); put(gg, k % 2 ? T.vermilion : T.templeYellow, x, y + th / 2, z, 0, Math.PI / 8, 0); y += th; }
      const am = new THREE.SphereGeometry(w0 * .22, 16, 8); am.scale(1, .45, 1); put(am, T.templeYellow, x, y + .1, z);
      put(new THREE.SphereGeometry(w0 * .09, 10, 8), T.gold, x, y + .4, z); put(new THREE.ConeGeometry(w0 * .03, w0 * .25, 6), T.gold, x, y + .75, z);
      return y;
    };
    const top = sikhara(0, -34.4, 6.6, 14, .38, 1.45); sikhara(-7, -34.4, 3.4, 6, .4, 1.0); sikhara(7, -34.4, 3.4, 6, .4, 1.0);
    put(new THREE.CylinderGeometry(.03, .03, 3, 5), T.basalt, 0, top + 2.2, -34.4); put(new THREE.PlaneGeometry(1.2, .6), T.pennant, .62, top + 3.3, -34.4);
    // ---- inside, the north end: the main temple's front as the hall's back wall: a raised veranda, small columns, three carved doors
    // (the middle one taller, open on the sanctum), bells and garlands. None of it takes a mark ----
    NM(box(-7.325, ZB, 11.85, .5, HT, T.templeYellow)); NM(box(7.325, ZB, 11.85, .5, HT, T.templeYellow)); NM(box(0, ZB, 2.8, .5, HT - 4.0, T.templeYellow, 4.0));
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
    put(boxGeo(25.8, .35, 5.6), H.marble, 0, .175, -29.2); NM(solid(0, -29.2, 25.8, 5.6, .35, 0, 'wall'));
    put(new THREE.PlaneGeometry(25.8, .12), T.vermilion, 0, .36, -26.38);
    for (const x of [-9.8, -4, 4, 9.8]) { put(new THREE.CylinderGeometry(.2, .22, 3.6, 12), T.templeYellow, x, 2.15, -27); put(boxGeo(.5, .25, .5), T.vermilion, x, .48, -27); put(boxGeo(.5, .25, .5), T.vermilion, x, 3.85, -27); NM(solid(x, -27, .42, .42, 3.6, .35, 'wall')).mat = T.templeYellow; }
    put(boxGeo(21, .35, .5), T.vermilion, 0, 4.15, -27); put(new THREE.PlaneGeometry(21, .4), T.frieze, 0, 4.55, -26.74);
    for (const [x0, x1] of [[-9.8, -4], [-4, 4], [4, 9.8]]) put(new THREE.TorusGeometry((x1 - x0) / 2, .1, 6, 16, Math.PI), T.vermilion, (x0 + x1) / 2, 3.0, -27);
    { const g = new THREE.Group(); // the three doors: carved wooden leaves in red-and-gold frames, brass studs
      for (const [x, w, h] of [[-6.8, 1.6, 2.8], [0, 2.8, 3.65], [6.8, 1.6, 2.8]]) {
        if (x === 0) { for (const sx of [-1, 1]) g.add(Mesh(boxGeo(.25, h + .25, .14), T.vermilion, sx * (w / 2 + .12), .35 + (h + .25) / 2 - .175, .07)); g.add(Mesh(boxGeo(w + .5, .25, .14), T.vermilion, 0, 4.12, .07)); }
        else {
        g.add(Mesh(boxGeo(w + .5, h + .5, .12), T.vermilion, x, .35 + (h + .5) / 2, .06));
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
    // columns: yellow with red bands, under the gallery edges
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { box(sx * 8.1, z, .6, .6, HT, T.templeYellow); for (const y of [.25, 1.2, HT - 1.2, HT - .35]) put(boxGeo(.74, .16, .74), T.vermilion, sx * 8.1, y, z); }
    // ---- the upper floor: a gallery round three sides at 4.6 m, painted red, garlands along its rail ----
    const UP = hosUpper({ WX, ZF, GY: 4.3, GT: 4.6, GZ0: -24, GZ1: 2.5, GE: 8.45, deck: T.vermilion, top: H.marble, edge: T.templeYellow, step: [H.marble, T.cream], rail: { wood: T.vermilion, woodDark: T.vermilion, woodLight: T.templeYellow } });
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
    // ---- pigeons and doves: a flock in the courtyard, more in the beams that burst out when the doors go in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.6], [0, ZF]);
  },
};

export { dhakeshwariLevel };
