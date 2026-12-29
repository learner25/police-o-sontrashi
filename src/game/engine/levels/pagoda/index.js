import '../mosque/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosMats, hosPew, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosVase, hosYardDoves } from '../hostage/kit.js';
import { HOS_GAL_PAGODA, TMP_ON, hosDesk, hosLantern, hosUpper, tmpBuddha, tmpCenser, tmpCnMats, tmpCompound, tmpDonBox, tmpFlags, tmpFrontWall, tmpLamps, tmpLion, tmpMats, tmpOffer, tmpOnTick, tmpQuad, tmpRedLanternB, tmpRoundWin, tmpSideWalls, tmpStoneLantern, tmpUpRoof, tmpUvPlane } from '../temples/kit.js';
import { PXK, pxpMats } from '../physx/kit.js';

/* ---- প্যাগোডা, level ১৪: a hostage crisis in a Buddhist vihara in Dhaka. The gang has taken the compound; monks, novices and
   visitors are held in the prayer hall. Stage one is the courtyard round the white stupa and the bodhi tree, stage two the hall
   (the doors go in, the world slows, the doves burst out), stage three the boss, কালনাগ, with a hostage held in front of him beside
   the altar. The hall has two floors like রথ's: galleries over both aisles and a loft over the door. The stupa, the altar dais and
   the golden Buddha on it never take a mark and cannot be broken; there is no writing on them. Original design ---- */
const pagodaLevel = {
  name: 'প্যাগোডা', sky: ['#86a9d0', '#f6dcae'], fog: [0xdcc9a8, 30, 150], sun: [0xffdcaa, 3.0], hemi: [0xe8e4d8, 0x6d5c48, 1.55],
  sunPos: [42, 24, -8], sunDisc: 0xffe2b4,
  tip: 'প্যাগোডায় জিম্মি সংকট · F চাপলে ঝাঁপ (স্লো মোশন)',
  civNames: ['ভিক্ষু', 'শ্রমণ', 'দর্শনার্থী', 'উপাসিকা', 'ছাত্র', 'বৃদ্ধ ভিক্ষু', 'শ্রমণ', 'মালি'],
  jumpV: 5.4,
  spawn: { p: [0, 33], a: [[-2, 33], [2, 33], [0, 34.5]], b: [[0, 12], [-4, 14], [4, 14], [0, 16], [-6, 18], [6, 18]] },
  routes: [[[0, 30], [0, 14]], [[-6, 28], [-6, 12]], [[6, 28], [6, 12]]],
  menu: t => [V(-12 + Math.sin(t * .4) * 3, 4.2 + Math.sin(t * .3) * .6, 28 + Math.cos(t * .35) * 2), V(6, 6, 6)],
  hostage: {
    intro: 'প্যাগোডায় জিম্মি সংকট · উঠান, দোতলা প্রার্থনাঘর, তারপর কালনাগ · F চাপলে ঝাঁপ',
    boss: 'pagoda', bossHP: 270, exit: [0, 33.5], door: [0, 7.4],
    thanks: ['ধন্যবাদ!', 'আপনার মঙ্গল হোক!', 'বাঁচালেন!', 'বাঁচলাম!', 'ধন্যবাদ, পুলিশ ভাই!', 'সবার মঙ্গল হোক!'],
    taunts: ['আর এক পা এগোলে এর মাথা উড়িয়ে দেব!', 'কালনাগের ছোবল একবারই লাগে!', 'বন্দুক ফেল, নইলে কেউ বেরোবে না!', 'গুলি করবি? আগে এর গায়ে লাগবে!'],
    bossHurt: ['আহ! যা, সর এখান থেকে!', 'ঠিক আছে! এবার শুধু তুই আর আমি!', 'এইবার তোকে দেখাচ্ছি!'],
    winSub: 'প্যাগোডার সবাই নিরাপদে বেরিয়ে এসেছেন', winLine: 'চমৎকার! কালনাগের দল শেষ, জিম্মিরা সবাই নিরাপদ। অ্যাম্বুলেন্স গেটে আছে।',
    endTxt: 'প্যাগোডার জিম্মিরা মুক্ত! কালনাগের দল শেষ',
    stages: [
      { id: 'yard', title: 'প্যাগোডার উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'স্তূপ, বোধিবৃক্ষ আর মাইক্রোবাসের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
        allies: [[-2.2, 32, [-7, 27, 7, 33]], [2.2, 32, [-7, 27, 7, 33]]],
        foes: [[-10.5, 14, [-13, 11, -4, 17]], [10, 12.5, [8, 11, 12.5, 15.5]], [-1.5, 11.5, [-5, 10.5, 5, 14]], [12.5, 28, [8, 26, 16, 31], 'shotgun']],
        lines: [['কন্ট্রোল রুম', 'সন্ত্রাসীরা প্যাগোডা দখল করেছে, ভেতরে ভিক্ষু আর দর্শনার্থীরা জিম্মি! নুসরাত আর রফিক আপনার সঙ্গে। আগে উঠান খালি করুন।', 5]],
        door: true, doorObj: ['প্রার্থনাঘরের দরজায় যান', 'দরজার কাছে গিয়ে E চাপুন · ভেতরে জিম্মি, সাবধানে গুলি'],
        doorLine: ['কন্ট্রোল রুম', 'উঠান পরিষ্কার। ভেতরে ছয়জন জিম্মি, সবাই মেঝেতে বসা। দরজা ভেঙে ঢুকুন, জিম্মিদের গায়ে যেন গুলি না লাগে!', 5] },
      { id: 'hall', title: 'প্রার্থনাঘর', player: [0, 8.6, 0], doorOpen: true, obj: ['প্রার্থনাঘরের সন্ত্রাসীদের থামান', 'জিম্মিরা মেঝেতে বসা · ওপরের গ্যালারিতেও বন্দুকধারী · F চাপলে ঝাঁপ'],
        allies: [[-1, 4.2, [-1.4, 2.6, 1.4, 5.4]], [1, 4.2, [-1.4, 2.6, 1.4, 5.4]]],
        foes: [[0.5, -5.5, [-1, -8, 1, -2]], [-8.5, -9, [-11, -10, -7, -8]], [8.5, -9, [7, -10, 11, -8]], [-4, -22, [-9, -23, -1, -20.5]], [3.5, -22.5, [1, -23, 9, -20.5], 'shotgun'],
          hosGal(-7.2, -13, 'carbine', HOS_GAL_PAGODA), hosGal(7.2, -5, 'smg', HOS_GAL_PAGODA), hosGal(2.6, 2.95, 'carbine', HOS_GAL_PAGODA)],
        civ0: 0, hostages: [[-3.2, -7.6, Math.PI, 'kneel'], [3.2, -7.8, Math.PI, 'kneel'], [-9.2, -6.2, Math.PI, 'kneel'], [9.2, -14, Math.PI, 'kneel'], [-2.8, -18.6, Math.PI, 'kneel'], [2.8, -14, Math.PI, 'kneel']],
        lines: [['রফিক', 'আমরা দরজায় আছি, পেছন সামলাচ্ছি। আপনি এগোন!', 3.4], ['কন্ট্রোল রুম', 'সাবধান! ওপরের গ্যালারিতেও লোক আছে, দুই পাশে আর দরজার ওপরে।', 4]],
        clearLine: 'প্রার্থনাঘর পরিষ্কার! জিম্মিদের মুক্ত করুন, ওরা দরজা দিয়ে বেরিয়ে যাবে।' },
      { id: 'boss', title: 'কালনাগ', player: [0, -6, 0], doorOpen: true, obj: ['কালনাগকে থামান', 'ও একজন জিম্মিকে সামনে ধরে আছে · মাথায় নিখুঁত গুলি · F চাপলে ঝাঁপ'],
        allies: [[-.5, 1, [-1.4, -2, 1.4, 4]], [.5, 2.6, [-1.4, -2, 1.4, 4]]],
        leader: [-9, -23, [-9.6, -23.6, -8.4, -22.4], 'smg'], leaderZone2: [-11, -25, 11, -20],
        foes: [[6.5, -22.5, [4, -23.5, 10, -20.5]], [2.5, -23, [1, -24, 4, -20.5]], hosGal(-7.2, -19, 'kestrel', HOS_GAL_PAGODA), hosGal(7.2, -17.5, 'carbine', HOS_GAL_PAGODA)],
        civ0: 6, hostages: [[-9, -22.5, Math.PI, 'up'], [10.6, -25, -Math.PI / 2, 'kneel']], shield: 0,
        lines: [['কালনাগ', 'থাম! আর এক পা এগোলেই এর খুলি উড়িয়ে দেব!', 3.6], ['কন্ট্রোল রুম', 'ওর মাথা দেখা যাচ্ছে। নিখুঁত গুলি চাই, জিম্মির গায়ে যেন না লাগে!', 4]],
        clearLine: 'কালনাগ শেষ! বাকি জিম্মিকে মুক্ত করুন।' },
    ],
  },
  impact: (hit, dir, w, src) => { brkHitDecal(hit, dir, w, src); hosChips(hit, dir, w); },
  tick: dt => { hosTick(dt); hosYardDoves(dt, -2, 22, 6, 11, 11, 17); tmpOnTick(); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  build() {
    const M = dhakaMats(), H = hosMats(), T = tmpMats(), C = tmpCnMats(), PM = pxpMats(), Gm = gulshanMats(), R = seeded(141);
    TMP_ON.length = 0;
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    // ---- the compound (after Saimon's photo, 2026-12-27): a red wall capped with gold glazed tiles, a gate in the south wall under its own upturned roof ----
    tmpCompound(M, R, C.red, C.ridge, 3, .4);
    for (const [x, z, ww, d] of [[-19.875, 36.5, 33.75, .5], [19.875, 36.5, 33.75, .5], [0, -36.5, 73.5, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) {
      const along = ww > d, L = along ? ww : d; // a gold three-sided cap along the top
      put(new THREE.CylinderGeometry(.48, .48, L, 3, 1, false, along ? Math.PI / 2 : Math.PI), C.ridge, x, 3.02, z, along ? 0 : Math.PI / 2, 0, along ? Math.PI / 2 : 0);
      put(boxGeo(along ? ww : .58, .5, along ? .58 : d), C.stone, x, .25, z);
    }
    for (const x of [-3, 3]) { box(x, 36.5, .9, .9, 3.7, C.red); put(boxGeo(1.0, .6, 1.0), C.stone, x, .3, 36.5); }
    put(boxGeo(6.9, .5, .45), C.beam, 0, 3.5, 36.5); put(new THREE.PlaneGeometry(2.2, .75), C.plaque, 0, 3.5, 36.75); put(new THREE.PlaneGeometry(2.2, .75), C.plaque, 0, 3.5, 36.25, 0, Math.PI, 0);
    tmpUpRoof(C, { x: 0, z: 36.5, y0: 3.85, W: 8.8, D: 2.6, H: 1.3, tw: 6.2, td: .02, lift: .5, rings: 6, per: 8, under: .9 });
    for (const sx of [-1, 1]) { tmpRedLanternB(T, C, sx * 2.2, 2.75, 37.0, .32, .3); PXK.plant(PM, sx * 4.4, 0, 35.5, 0); }
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), T.gold, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), T.gold, sx * 1.3, 2.3, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), T.gold, sx * 1.3, .2, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    // ---- the courtyard: a paved path to the porch, lawns, the stupa, the bodhi tree, the bell pavilion, the monks' quarters ----
    put(tplane(5, 28), H.marble, 0, .014, 21.5, -Math.PI / 2);
    put(tplane(73, 30), C.flag, 0, .011, 21.5, -Math.PI / 2); // big grey flagstones, as in Saimon's photo
    for (const [x, z, h] of [[-25, 10, 6], [27, 32, 6.5], [-28, 33, 6], [29, 9, 6]]) gTree(Gm, R, x, z, h);
    { // the stupa: three square terraces, a drum, a white bell-shaped dome with gold bands, the gold spire with its rings
      const X = 17, Z = 20;
      for (const [w, y] of [[8, 0], [6.6, .9], [5.2, 1.8]]) { put(boxGeo(w, .9, w), T.white, X, y + .45, Z); put(boxGeo(w + .04, .1, w + .04), T.gold, X, y + .9, Z); }
      for (let k = 0; k < 4; k++) put(boxGeo(1.6, .9, .5), T.white, X + [0, 0, 4.25, -4.25][k], .45, Z + [4.25, -4.25, 0, 0][k], 0, k > 1 ? Math.PI / 2 : 0, 0);
      put(new THREE.CylinderGeometry(2.2, 2.3, 1.1, 28), T.white, X, 3.25, Z); put(new THREE.TorusGeometry(2.25, .08, 6, 28), T.gold, X, 3.8, Z, Math.PI / 2);
      const bell = new THREE.SphereGeometry(2.25, 28, 14, 0, 6.283, 0, Math.PI / 2); bell.scale(1, 1.45, 1); put(bell, T.white, X, 3.8, Z);
      for (const y of [4.6, 5.6]) put(new THREE.TorusGeometry(2.05 - (y - 4.6) * .55, .06, 6, 28), T.gold, X, y, Z, Math.PI / 2);
      // four niches round the dome like the white stupa in Saimon's photo: a red frame, a blue arched inset, a gold edge (empty, no figures)
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a);
        put(boxGeo(1.25, 1.8, .45), C.fascia, X + dx * 2.15, 4.45, Z + dz * 2.15, 0, a, 0);
        put(new THREE.CircleGeometry(.62, 18, 0, Math.PI), C.fascia, X + dx * 2.15, 5.35, Z + dz * 2.15, 0, a, 0);
        put(new THREE.PlaneGeometry(.8, 1.2), C.niche, X + dx * 2.385, 4.35, Z + dz * 2.385, 0, a, 0); put(new THREE.CircleGeometry(.4, 16, 0, Math.PI), C.niche, X + dx * 2.385, 4.95, Z + dz * 2.385, 0, a, 0);
        put(new THREE.TorusGeometry(.5, .05, 6, 16, Math.PI), T.gold, X + dx * 2.4, 4.95, Z + dz * 2.4, 0, a, 0); }
      put(boxGeo(1.3, .7, 1.3), T.gold, X, 7.35, Z); put(boxGeo(1.6, .12, 1.6), T.gold, X, 7.75, Z);
      // the spire: thirteen gold rings tapering up, an umbrella and a crescent with a ball on top
      put(new THREE.ConeGeometry(.8, 4.4, 16), T.gold, X, 10.0, Z);
      for (let k = 0; k < 13; k++) put(new THREE.TorusGeometry(.8 - k * .05, .07, 6, 18), T.gold, X, 8.0 + k * .31, Z, Math.PI / 2);
      put(new THREE.CylinderGeometry(.75, .75, .08, 18), T.gold, X, 12.2, Z); put(new THREE.ConeGeometry(.78, .4, 18), T.gold, X, 12.45, Z);
      put(new THREE.TorusGeometry(.18, .045, 6, 12, Math.PI * 1.3), T.gold, X, 12.95, Z, 0, 0, -Math.PI * .15); put(new THREE.SphereGeometry(.14, 10, 8), T.gold, X, 12.98, Z); put(new THREE.ConeGeometry(.05, .4, 6), T.gold, X, 13.3, Z);
      solid(X, Z, 8, 8, .9, 0, 'wall').nomark = true; solid(X, Z, 6.6, 6.6, .9, .9, 'wall').nomark = true; solid(X, Z, 5.2, 5.2, 1.9, 1.8, 'wall').nomark = true; solid(X, Z, 3.6, 3.6, 9, 3.7, 'wall').nomark = true;
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; PIGEON.perches.push({ p: V(X + Math.cos(a) * 3.2, 2.72, Z + Math.sin(a) * 3.2), used: null }); }
      // flag strings from the spire to the ground
      for (const [dx, dz] of [[-12, 12], [12, 14], [-10, -12], [12, -10]]) tmpFlags(T, V(X, 9, Z), V(Math.max(-35, Math.min(35, X + dx)), 2.6, Math.max(7, Math.min(35, Z + dz))), .9, 20);
    }
    { // the bodhi tree on its round brick platform, a few clay lamps on the ledge
      const X = -14.5, Z = 21.5;
      put(new THREE.CylinderGeometry(2.4, 2.5, .6, 24), T.brick, X, .3, Z); put(new THREE.CylinderGeometry(2.45, 2.45, .06, 24), T.white, X, .62, Z);
      put(new THREE.CylinderGeometry(.42, .7, 6, 9), Gm.bark, X, 3.4, Z);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 2.6 + R() * 1.6; put(new THREE.IcosahedronGeometry(2.1 + R() * .9, 1), pickR(R, Gm.leaf), X + Math.cos(a) * r * .8, 6.6 + R() * 2.2, Z + Math.sin(a) * r * .8, R() * 3, R() * 3, 0); }
      put(new THREE.IcosahedronGeometry(3, 1), pickR(R, Gm.leaf), X, 9, Z);
      for (let i = 0; i < 5; i++) { const a = i * 1.3; put(new THREE.CylinderGeometry(.07, .12, 3.5, 6), Gm.bark, X + Math.cos(a) * .7, 5.2, Z + Math.sin(a) * .7, Math.sin(a) * .5, 0, Math.cos(a) * .5); }
      solid(X, Z, 4.4, 4.4, .62, 0, 'wall').mat = T.brick; solid(X, Z, 1.2, 1.2, 6.4, .6, 'wall').mat = Gm.bark;
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; put(new THREE.CylinderGeometry(.05, .035, .04, 8), T.brick, X + Math.cos(a) * 2.2, .64, Z + Math.sin(a) * 2.2); put(new THREE.SphereGeometry(.018, 6, 5), T.flame, X + Math.cos(a) * 2.2, .69, Z + Math.sin(a) * 2.2); }
      tmpFlags(T, V(X + 1.5, 5.5, Z + 1), V(-3, 3.4, 36.3), 1.0, 18);
    }
    { // the bell pavilion: four red posts, a tiered gold roof, the great bronze bell (not a target, just hanging there)
      const X = -7.5, Z = 27.5;
      for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) { put(new THREE.CylinderGeometry(.12, .14, 3.4, 10), T.maroonP, X + dx, 1.7, Z + dz); solid(X + dx, Z + dz, .3, .3, 3.4, 0, 'wall').mat = T.maroonP; }
      put(boxGeo(3.2, .3, 3.2), C.beam, X, 3.45, Z); tmpUpRoof(C, { x: X, z: Z, y0: 3.62, W: 4.4, D: 4.4, H: 1.7, tw: .02, td: .02, lift: .5, rings: 7, per: 6, ridge: false, under: .6 }); put(new THREE.SphereGeometry(.22, 10, 8), C.ridge, X, 5.45, Z); put(new THREE.ConeGeometry(.07, .6, 6), C.ridge, X, 5.85, Z);
      put(boxGeo(2.8, .14, .14), T.maroonP, X, 3.1, Z);
      const b = new THREE.CylinderGeometry(.35, .62, 1.1, 18, 1, true); put(b, T.bronze, X, 2.35, Z); put(new THREE.SphereGeometry(.36, 14, 8, 0, 6.283, 0, Math.PI / 2), T.bronze, X, 2.88, Z);
      put(new THREE.TorusGeometry(.6, .03, 6, 18), T.bronze, X, 1.84, Z, Math.PI / 2);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(X - 1.2 + k * .8, 3.6, Z + 1.55), used: null });
    }
    { // the monks' quarters along the west wall: a long whitewashed block, a veranda of red posts, tin roof
      box(-32.5, 21, 7, 22, 3.3, C.red); put(boxGeo(7.05, .5, 22.05), C.stone, -32.5, .25, 21); tmpUpRoof(C, { x: -32.4, z: 21, y0: 3.35, W: 8, D: 23.4, H: 1.8, tw: .02, td: 17, lift: .4, rings: 6, per: 8, under: .7 });
      for (let z = 11; z <= 31; z += 2.5) { put(new THREE.CylinderGeometry(.09, .1, 3.2, 8), T.maroonP, -28.6, 1.6, z); solid(-28.6, z, .22, .22, 3.2, 0, 'wall').mat = T.maroonP; }
      for (let z = 12.2; z <= 30; z += 5) { put(boxGeo(.04, 2.1, 1.1), H.door, -28.98, 1.05, z); put(boxGeo(.04, .9, .9), T.lattice[0], -28.98, 1.9, z + 2.4); }
      for (let k = 0; k < 9; k++) PIGEON.perches.push({ p: V(-29, 3.5, 11 + k * 2.4), used: null });
    }
    // things that break in the courtyard: water pots and buckets along the monks' veranda, flower buckets on the bodhi tree's ledge and
    // at the stupa's corners, red lanterns hanging from the bell pavilion and the monks' veranda
    for (let k = 0; k < 7; k++) { const z = 12.5 + k * 2.8; if (k % 3 === 2) PXK.bucket(PM, -29.4, 0, z, k * .7, k); else PXK.kolshi(PM, -29.4, 0, z, k); }
    for (let k = 0; k < 5; k++) { const a = .6 + k * 1.25; PXK.flowers(PM, -14.5 + Math.cos(a) * 1.85, .62, 21.5 + Math.sin(a) * 1.85, a, k); }
    for (const [dx, dz] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) PXK.flowers(PM, 17 + dx, .9, 20 + dz, dx, dx > 0 ? 1 : 3);
    for (const [dx, dz] of [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]]) tmpRedLanternB(T, C, -7.5 + dx, 2.75, 27.5 + dz, .26, .2);
    for (let z = 13.5; z <= 29; z += 5) tmpRedLanternB(T, C, -28.6, 2.6, z + 1.25, .28, .3);
    for (let k = 0; k < 6; k++) { const a = 3.8 + k * .5; tmpOffer(T, PM, -14.5 + Math.cos(a) * 2.05, .62, 21.5 + Math.sin(a) * 2.05, k); }
    for (let x = -30; x <= 30; x += 7.5) if (Math.abs(x) > 5) tmpRedLanternB(T, C, x, 2.35, 35.9, .26, .2);
    // stone lanterns down both sides of the path and a bronze incense burner in front of the hall
    for (const sx of [-1, 1]) for (const z of [19.5, 26]) tmpStoneLantern(C, sx * 3.4, z, .95);
    tmpCenser(C, T, 0, 21.5);
    microbus(M, 5.5, 20.5, .35); car(M, -10, 31.5, -.4);
    for (const [x, z] of [[-4, 30], [4, 30], [-4, 9.5], [4, 9.5]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    // ---- the prayer hall: x -12..12, z -32..6, walls 10 m high on two floors; red walls, gold trim, arched windows of amber glass ----
    const WX = 12.25, ZF = 6, ZB = -32, HT = 10, WINZ = [-1, -7, -13, -19, -25.5];
    put(tplane(24, 38), H.marble, 0, .013, -13, -Math.PI / 2);
    tmpFrontWall(this, { WX, ZF, HT, mat: C.red, door: C.leaf, iron: T.gold, noIron: true });
    put(boxGeo(4.4, .32, .24), C.darkWood, 0, 4.36, ZF + .33); put(boxGeo(4.8, .18, .3), C.darkWood, 0, 4.78, ZF + .36); put(boxGeo(4.1, .06, .26), C.darkWood, 0, .03, ZF + .34); // lintel, the beam above it, the threshold
    // a short split curtain (noren) over the doorway: three panels of indigo cloth with a pale round crest, on a wooden rod
    put(new THREE.CylinderGeometry(.03, .03, 3.8, 6), C.darkWood, 0, 4.12, ZF + .48, 0, 0, Math.PI / 2); for (let k = -1; k <= 1; k++) put(new THREE.PlaneGeometry(1.14, .95), C.noren, k * 1.17, 3.62, ZF + .5);
    tmpSideWalls({ WX, ZF, ZB, HT, WINZ, LOW: 1.2, W1: 3.6, B2: 5.6, W2: 7.8, mat: C.red, panes: T.lattice, trim: T.gold });
    // outside, after Saimon's photo: a grey stone base, a painted bracket band under the eaves, couplet boards beside the door,
    // round carved windows, lattice windows above, the name board (just the name, প্যাগোডা) and red lanterns
    for (const [w, x, z, ry] of [[24.8, 0, ZF + .27, 0], [38.5, -WX - .27, -13, -Math.PI / 2], [38.5, WX + .27, -13, Math.PI / 2], [24.8, 0, ZB - .27, Math.PI]]) {
      put(tplane(w, 1.0), C.stone, x, .5, z, 0, ry, 0); put(new THREE.PlaneGeometry(w, .08), T.gold, x, 1.03, z, 0, ry, 0);
      put(tmpUvPlane(w, .9, w / 4, 1), C.bracket, x, HT - .45, z, 0, ry, 0); put(new THREE.PlaneGeometry(w, .07), T.gold, x, HT - .93, z, 0, ry, 0);
    }
    for (const sx of [-1, 1]) {
      put(boxGeo(.3, 4.5, .2), C.darkWood, sx * 1.92, 2.25, ZF + .33); // the Japanese-style door's dark wooden frame
      put(new THREE.PlaneGeometry(.55, 2.8), sx > 0 ? C.couplet : C.couplet2, sx * 2.5, 2.3, ZF + .29);
      tmpRoundWin(T, C, sx * 8.6, 2.9, ZF + .29, 1.25, 0);
      for (const x of [sx * 5.2, sx * 9.4]) { put(new THREE.PlaneGeometry(1.8, 2.2), T.lattice[1], x, 7.2, ZF + .28); put(boxGeo(2.0, .12, .1), T.gold, x, 8.35, ZF + .3); put(boxGeo(2.0, .12, .1), T.gold, x, 6.05, ZF + .3); }
      for (const x of [sx * 5.6, sx * 10]) tmpRedLanternB(T, C, x, HT - 1.6, ZF + 1.4, .58, .6);
      PXK.plant(PM, sx * 4.6, .45, 6.9, 0); PXK.plant(PM, sx * 4.3, 0, 10.6, 0);
    }
    put(boxGeo(3.7, 1.4, .1), T.gold, 0, 7.15, ZF + .3); put(new THREE.PlaneGeometry(3.4, 1.15), C.plaque, 0, 7.15, ZF + .36);
    // the back wall: behind the altar the whole middle never takes a mark; a gold sunburst painted on it
    box(-8.4, ZB, 7.7, .5, HT, C.red); box(8.4, ZB, 7.7, .5, HT, C.red); box(0, ZB, 9.1, .5, HT, C.red).nomark = true;
    put(new THREE.PlaneGeometry(9, 8.8), C.backdrop, 0, 4.6, ZB + .27);
    { const sh = new THREE.Shape([new THREE.Vector2(-4.6, .35), new THREE.Vector2(4.6, .35), new THREE.Vector2(4.6, 6.6), new THREE.Vector2(0, 9.4), new THREE.Vector2(-4.6, 6.6)]);
      sh.holes.push(new THREE.Path([new THREE.Vector2(-3.7, .35), new THREE.Vector2(-3.7, 6.1), new THREE.Vector2(0, 8.3), new THREE.Vector2(3.7, 6.1), new THREE.Vector2(3.7, .35)]));
      put(new THREE.ShapeGeometry(sh), T.gold, 0, 0, ZB + .3);
      for (let k = 0; k <= 10; k++) { const t = k / 10, x = -4.6 + 4.6 * t, y = 6.6 + 2.8 * t; for (const s2 of [-1, 1]) put(new THREE.ConeGeometry(.12, .55, 5), T.gold, s2 * x, y + .3, ZB + .32, 0, 0, s2 * (.55 - t * .4)); }
      put(new THREE.ConeGeometry(.16, .9, 6), T.gold, 0, 9.85, ZB + .32);
      for (const sx of [-1, 1]) { put(boxGeo(.5, 6.3, .2), T.gold, sx * 4.15, 3.5, ZB + .35); put(new THREE.SphereGeometry(.28, 10, 8), T.gold, sx * 4.15, 6.85, ZB + .4); } }
    // gold bands round the walls inside
    for (const sx of [-1, 1]) for (const y of [1.15, 9.85]) put(new THREE.PlaneGeometry(38, .14), T.gold, sx * (WX - .26), y, -13, 0, -sx * Math.PI / 2, 0);
    // murals on the walls between the windows, as in Saimon's photo: hills, trees, little stupas and people in a golden light (no writing)
    { const SEG = [[-32, -26.2], [-24.8, -19.7], [-18.3, -13.7], [-12.3, -7.7], [-6.3, -1.7], [-.3, 5.9]], MP = (w, h) => tmpUvPlane(w, h, 1, Math.max(1, Math.round(h / (w / 2))));
      for (const sx of [-1, 1]) { const x = sx * (WX - .26), ry = -sx * Math.PI / 2;
        for (const [z0, z1] of SEG) put(MP(z1 - z0 - .1, 8.4), C.mural, x, 5.45, (z0 + z1) / 2, 0, ry, 0); // floor-to-roof murals between the windows
        for (const wz of [-1, -7, -13, -19, -25.5]) for (const [y0, y1] of [[3.65, 5.55], [7.85, 9.65]]) put(MP(1.4, y1 - y0), C.mural, x, (y0 + y1) / 2, wz, 0, ry, 0);
        put(MP(9.4, 8.4), C.mural, sx * 7.3, 5.45, ZF - .26, 0, Math.PI, 0); } }
    // the roof inside, after Saimon's photo: open red rafters rising from the side walls, red tie beams with gold stencils across the hall.
    // Between z Z1 and Z0 the roof goes up to a ridge 4 m over the walls; the bay over the door and the bay round the altar keep a flat ceiling at HT
    { const Z0 = 0, Z1 = -26, XC = 6.5, YC = HT + 2, YR = HT + 2.6, zl = Z0 - Z1, zc = (Z0 + Z1) / 2;
      solid(0, (ZF + .25 + Z0) / 2, 25, ZF + .25 - Z0, .4, HT, 'roof'); solid(0, (Z1 + ZB - .25) / 2, 25, Z1 - ZB + .25, .4, HT, 'roof');
      put(tplane(24.5, ZF + .25 - Z0), C.rafters, 0, HT - .01, (ZF + .25 + Z0) / 2, Math.PI / 2); put(tplane(24.5, Z1 - ZB + .25), C.rafters, 0, HT - .01, (Z1 + ZB - .25) / 2, Math.PI / 2);
      const yAt = ax => ax > XC ? HT + 2 * (WX - ax) / (WX - XC) : YC + (YR - YC) * (XC - ax) / XC;
      for (const sx of [-1, 1]) {
        // the slopes: outer from the wall top to XC, inner from XC to the ridge (rafters run up the slope)
        for (const [xa, xb] of [[WX, XC], [XC, 0]]) { const ya = yAt(xa), yb = yAt(xb), L = Math.hypot(xa - xb, ya - yb);
          const p = [[sx * xa, ya, Z0], [sx * xa, ya, Z1], [sx * xb, yb, Z1], [sx * xb, yb, Z0]]; if (sx > 0) p.reverse();
          const uv = [[Z0 / 2, 0], [Z1 / 2, 0], [Z1 / 2, L / 2], [Z0 / 2, L / 2]]; if (sx > 0) uv.reverse();
          tmpQuad(C.rafters, p, uv); }
        for (const [xa, xb] of [[12.25, 10.8], [10.8, 9.4], [9.4, 7.9], [7.9, 6.5], [6.5, 3.3], [3.3, 0]]) solid(sx * (xa + xb) / 2, zc, xa - xb, zl, .4, yAt((xa + xb) / 2) + .05, 'roof');
        for (const ax of [WX - .1, 9.4, XC]) put(boxGeo(.3, .34, zl), C.beam, sx * ax, yAt(ax) - .2, zc); // purlins
      }
      put(boxGeo(.4, .44, zl), C.beam, 0, YR - .2, zc); // the ridge beam
      // the end walls of the high part, red with a gold band
      for (const [z, ry] of [[Z0, Math.PI], [Z1, 0]]) { const sh = new THREE.Shape([new THREE.Vector2(-WX, HT), new THREE.Vector2(WX, HT), new THREE.Vector2(XC, YC), new THREE.Vector2(0, YR), new THREE.Vector2(-XC, YC)]);
        put(new THREE.ShapeGeometry(sh), C.fascia, 0, 0, z, 0, ry, 0); solid(0, z, 25, .3, 2.7, HT, 'wall');
        put(boxGeo(24.5, .45, .36), C.beam, 0, HT - .1, z); }
      // tie beams across the hall at each column row, short king posts up to the ridge
      for (const z of [-3, -9, -15, -21]) { put(boxGeo(24.5, .45, .36), C.beam, 0, HT - .1, z); put(boxGeo(.3, YR - HT - .2, .3), C.beam, 0, (HT + YR) / 2, z);
        for (const sx of [-1, 1]) put(boxGeo(.26, yAt(9.4) - HT - .2, .26), C.beam, sx * 9.4, (HT + yAt(9.4)) / 2, z); }
    }
    // ---- outside, after Saimon's photo: a lower roof of gold glazed tiles with upturned corners all round the hall, a red upper storey
    // with lattice windows and a painted bracket band, then the upper roof with ridge ornaments and a gold finial ----
    // the lower roof over the whole hall: a hip of gold tiles with deep upturned eaves
    tmpUpRoof(C, { x: 0, z: -13, y0: HT, W: 2 * WX + 4, D: ZF - ZB + .5 + 4, H: 6.5, tw: .02, td: 14, lift: 1.5, curve: 1.4, under: 2, rings: 10, per: 12, dragons: true, dragon: 1.5 });
    // brackets under its eave along the front (blue, green and red blocks), as in the photo
    for (let x = -12.6, k = 0; x <= 12.6; x += .7, k++) { put(boxGeo(.26, .36, .9), C.bracketBlk[k % 3], x, HT - .2, ZF + .7); put(boxGeo(.3, .14, 1.1), C.bracketBlk[(k + 1) % 3], x, HT + .02, ZF + .8); }
    // the same bracket blocks under the eave all round, as in the photo
    for (const sx of [-1, 1]) for (let z = ZB + .3, k = 0; z <= ZF; z += .7, k++) { put(boxGeo(.9, .36, .26), C.bracketBlk[k % 3], sx * (WX + .7), HT - .2, z); put(boxGeo(1.1, .14, .3), C.bracketBlk[(k + 1) % 3], sx * (WX + .8), HT + .02, z); }
    for (let x = -12.6, k = 0; x <= 12.6; x += .7, k++) { put(boxGeo(.26, .36, .9), C.bracketBlk[k % 3], x, HT - .2, ZB - .7); put(boxGeo(.3, .14, 1.1), C.bracketBlk[(k + 1) % 3], x, HT + .02, ZB - .8); }
    // the upper storey over the front of the hall, as in Saimon's photo: red lattice walls between red posts, a painted bracket band and
    // a row of bracket blocks, the name board under its eave, and its own roof whose ridge runs across the front with a curl at each end
    { const UX = 7.5, UZ0 = .3, UZ1 = -11.7, UT = HT + 10.6, ME = HT + 6.9, UZ = (UZ0 + UZ1) / 2, UD = UZ0 - UZ1; // three tiers of roofs, as in Saimon's second photo: a second eave halfway up the upper storey
      put(boxGeo(2 * UX, UT - HT - 1.8, .3), C.red, 0, (UT + HT + 1.8) / 2, UZ0); put(boxGeo(2 * UX, UT - HT - 2.8, .3), C.red, 0, (UT + HT + 2.8) / 2, UZ1);
      for (const sx of [-1, 1]) put(boxGeo(.3, UT - HT - 1.8, UD), C.red, sx * UX, (UT + HT + 1.8) / 2, UZ);
      for (const [w, x, z, ry] of [[2 * UX, 0, UZ0 + .16, 0], [2 * UX, 0, UZ1 - .16, Math.PI], [UD, UX + .16, UZ, Math.PI / 2], [UD, -UX - .16, UZ, -Math.PI / 2]]) {
        put(tmpUvPlane(w, .8, w / 4, 1), C.bracket, x, UT - .45, z, 0, ry, 0);
        const n = Math.round(w / 2.5), lw = w / n;
        for (let k = 0; k < n; k++) { const o = (k + .5) * lw - w / 2, px = x + Math.cos(ry) * o, pz = z - Math.sin(ry) * o;
          put(tmpUvPlane(lw - .5, 2.6, (lw - .5) / 1.2, 2.6 / 1.2), C.lattice, px, HT + 4.6, pz, 0, ry, 0); put(tmpUvPlane(lw - .7, .95, (lw - .7) / 1.2, .95 / 1.2), C.lattice, px, HT + 9.15, pz, 0, ry, 0); }
        put(tmpUvPlane(w, .8, w / 4, 1), C.bracket, x, ME - .45, z, 0, ry, 0);
        for (let k = 0; k <= n; k++) { const o = k * lw - w / 2; put(new THREE.CylinderGeometry(.17, .17, UT - HT - 2.6, 10), C.fascia, x + Math.cos(ry) * o + Math.sin(ry) * .08, (UT + HT + 2.6) / 2, z - Math.sin(ry) * o + Math.cos(ry) * .08); }
      }
      for (let x = -UX, k = 0; x <= UX; x += .6, k++) put(boxGeo(.24, .3, .8), C.bracketBlk[k % 3], x, UT - .15, UZ0 + .55);
      for (let x = -UX, k = 0; x <= UX; x += .6, k++) put(boxGeo(.24, .3, .8), C.bracketBlk[(k + 1) % 3], x, ME - .15, UZ0 + .55);
      put(boxGeo(4.0, 1.4, .12), T.gold, 0, HT + 5.55, UZ0 + .3); put(new THREE.PlaneGeometry(3.7, 1.15), C.plaque, 0, HT + 5.55, UZ0 + .37);
      tmpUpRoof(C, { x: 0, z: UZ, y0: ME, W: 2 * UX + 3.6, D: UD + 3.6, H: 1.6, tw: 2 * UX - .6, td: UD - .6, lift: 1.1, curve: 1.5, under: 1.8, rings: 6 });
      tmpUpRoof(C, { x: 0, z: UZ, y0: UT, W: 2 * UX + 4.4, D: UD + 4.4, H: 4.2, tw: 4, td: .02, lift: 1.5, curve: 1.6, under: 2.2, dragons: true, dragon: 1.5 });
      for (const sx of [-1, 1]) { tmpRedLanternB(T, C, sx * 5.5, ME - 1.25, UZ0 + 1.4, .5, .5); tmpRedLanternB(T, C, sx * 5.5, UT - 1.3, UZ0 + 1.5, .45, .5); }
    }
    // the raised stone base round the hall (low enough to see over, too high to walk on), with steps at the porch
    for (const sx of [-1, 1]) { box(sx * 8.95, 6.85, 9.5, 1.2, .45, C.stone); box(sx * 13.1, -13.15, 1.2, 40.6, .45, C.stone); put(boxGeo(9.6, .06, 1.3), C.stoneLight, sx * 8.95, .48, 6.85); put(boxGeo(1.3, .06, 40.7), C.stoneLight, sx * 13.1, .48, -13.15); }
    box(0, -33.05, 27.4, 1.2, .45, C.stone); put(boxGeo(27.5, .06, 1.3), C.stoneLight, 0, .48, -33.05);
    // the porch: two red columns, the stone steps, a little upturned roof, red lanterns hanging from it; stone lions and red donation boxes beside the steps
    for (const sx of [-1, 1]) { tmpLion(C, sx * 5.0, 11.6, -sx * .25, .9); tmpDonBox(T, C, PM, sx * 3.7, 11.9, 0); }
    for (const [w, z, h] of [[8.2, 11.1, .02], [7.6, 10.6, .04], [7.0, 10.1, .06]]) put(boxGeo(w, h, .6), C.stoneLight, 0, h / 2, z);
    put(boxGeo(7.4, .03, 3.9), C.stoneLight, 0, .015, 7.95);
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), T.maroonP, sx * 2.6, 2.2, 8.8); put(new THREE.CylinderGeometry(.3, .3, .3, 14), T.gold, sx * 2.6, 4.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = T.maroonP; }
    put(boxGeo(6.6, .35, 3.6), C.beam, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    tmpUpRoof(C, { x: 0, z: 8.0, y0: 4.75, W: 7.8, D: 4.6, H: 1.5, tw: 5, td: .02, lift: .6, rings: 6, per: 8, under: .6 });
    for (const sx of [-1, 1]) tmpRedLanternB(T, C, sx * 3.4, 3.6, 10.0, .36, .5);
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.6), used: null });
    for (const [x, ry] of [[-6.3, 0], [6.3, 0]]) hosShoeRack(H, x, 8.3, ry);
    tmpFlags(T, V(-3.3, 4.7, 9.6), V(-11, 2.9, 36.3), .9, 20); tmpFlags(T, V(3.3, 4.7, 9.6), V(11, 2.9, 36.3), .9, 20);
    // ---- inside, the north end: a marble dais, the altar on three stepped plinths, the golden Buddha seated on a lotus (Saimon asked for him, 2026-12-26), two small chaityas; none of it is ever touched ----
    put(boxGeo(23.8, .35, 6.3), H.marble, 0, .175, -29); solid(0, -29, 23.8, 6.3, .35, 0, 'wall').nomark = true;
    { const g = new THREE.Group();
      g.add(Mesh(boxGeo(5, .5, 2.2), T.maroonP, 0, .25, 0)); g.add(Mesh(boxGeo(5.04, .06, 2.24), T.gold, 0, .5, 0));
      g.add(Mesh(boxGeo(3.8, .5, 1.7), T.maroonP, 0, .75, -.15)); g.add(Mesh(boxGeo(3.84, .06, 1.74), T.gold, 0, 1.0, -.15));
      g.add(Mesh(boxGeo(2.6, .5, 1.3), T.gold, 0, 1.25, -.3));
      // the lotus: two rings of petals
      for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; const p = new THREE.SphereGeometry(.4, 8, 6); p.scale(.55, 1, .3); g.add(Mesh(p, T.gold, Math.cos(a) * 1.45, 1.72, -.3 + Math.sin(a) * .85, Math.sin(a) * .5, -a, -Math.cos(a) * .5)); }
      g.add(Mesh(new THREE.CylinderGeometry(1.5, 1.3, .3, 28), T.gold, 0, 1.65, -.3));
      g.position.set(0, .35, -29.4); bake(g);
      tmpBuddha(T, 0, 2.15, -30.1, 3.2); // the Buddha on the lotus; two smaller seated figures on gold pedestals beside him, as in Saimon's photo
      for (const sx of [-1, 1]) { put(boxGeo(1.2, 1.0, 1.0), T.gold, sx * 3.05, .85, -28.95); put(boxGeo(1.3, .08, 1.1), T.maroonP, sx * 3.05, 1.37, -28.95); tmpBuddha(T, sx * 3.05, 1.41, -29.0, .85); }
      solid(0, -29.4, 7.6, 2.2, 7.2, .35, 'wall').nomark = true;
    }
    tmpLamps(T, -2.3, 2.3, .86, -28.15, 14); tmpLamps(T, -1.7, 1.7, 1.36, -28.6, 10);
    for (const sx of [-1, 1]) { // flower vases and tall candle stands beside the altar: part of the shrine, not targets
      const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.14, .2, .6, 12), T.gold, 0, .3, 0));
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.07, 6, 5), i % 2 ? T.marigold : T.lotus, Math.cos(a) * .14, .7 + Math.sin(i * 3) * .05, Math.sin(a) * .14)); }
      g.position.set(sx * 4.0, .35, -27.9); bake(g);
      put(new THREE.CylinderGeometry(.03, .05, 1.5, 8), T.gold, sx * 4.6, 1.1, -28.8); put(new THREE.CylinderGeometry(.04, .04, .26, 8), H.candle, sx * 4.6, 1.98, -28.8); put(new THREE.SphereGeometry(.025, 6, 5), T.flame, sx * 4.6, 2.14, -28.8);
      solid(sx * 4.2, -28.7, 1.6, .5, 1.9, .35, 'wall').nomark = true;
    }
    // the floor: polished marble with dark red inlaid bands along the walls, round the columns and either side of the carpet, a star at each crossing
    for (const sx of [-1, 1]) { put(new THREE.PlaneGeometry(.18, 31.6), C.inlay, sx * 1.95, .017, -10.15, -Math.PI / 2); put(new THREE.PlaneGeometry(.25, 38), C.inlay, sx * 11.6, .017, -13, -Math.PI / 2); put(new THREE.PlaneGeometry(.12, 31.6), C.inlay, sx * 4.9, .017, -10.15, -Math.PI / 2); }
    for (const z of [3.2, -3, -9, -15, -21]) { put(new THREE.PlaneGeometry(23.2, .12), C.inlay, 0, .017, z, -Math.PI / 2); for (const sx of [-1, 1]) { put(new THREE.RingGeometry(.6, .72, 24), C.inlay, sx * 6.1, .018, z, -Math.PI / 2); put(new THREE.CircleGeometry(.22, 8), T.gold, sx * 4.9, .018, z, -Math.PI / 2); } }
    put(new THREE.PlaneGeometry(23.2, .25), C.inlay, 0, .017, 5.6, -Math.PI / 2); put(new THREE.PlaneGeometry(23.2, .25), C.inlay, 0, .017, -25.6, -Math.PI / 2);
    // a red carpet down the middle from the door to the dais
    put(tmpUvPlane(3.2, 31.4, 1, 31.4 / 4), C.carpet, 0, .022, -10.15, -Math.PI / 2);
    put(tplane(22.8, 31.0), C.carpetRed, 0, .019, -10.15, -Math.PI / 2); // red carpet over the whole floor, as in Saimon's photo
    for (const [z, i] of [[2, 10], [-10, 12], [-22, 12]]) { const li = new THREE.PointLight(0xffd08a, i, 22, 1.4); li.position.set(0, 7.5, z); level.add(li); }
    { const li = new THREE.SpotLight(0xffe2a0, 40, 18, .5, .6, 1.2); li.position.set(0, 9.5, -22); li.target.position.set(0, 4, -30); level.add(li); level.add(li.target); }
    // prayer mats in rows on the floor
    for (const z of [-2, -6, -10, -18, -22]) for (const x of [-3.2, 3.2, -9.2, 9.2]) put(tplane(3, 1.1), T.mat, x, .016, z, -Math.PI / 2);
    // columns down the hall, after Saimon's photo: red, stencilled with gold diamonds, a gold base and a gold lotus capital; under the high roof they reach the purlin
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { const ch = z > 0 ? HT : HT + 2;
      put(boxGeo(.7, ch, .7), C.column, sx * 6.1, ch / 2, z); solid(sx * 6.1, z, .7, .7, ch, 0, 'wall').mat = C.red;
      put(boxGeo(.86, .55, .86), T.gold, sx * 6.1, .275, z); put(boxGeo(.8, .12, .8), C.fascia, sx * 6.1, .61, z);
      put(new THREE.CylinderGeometry(.66, .42, .9, 4, 1), T.gold, sx * 6.1, ch - .55, z, 0, Math.PI / 4, 0); put(boxGeo(.95, .14, .95), T.gold, sx * 6.1, ch - .05, z); }
    // ---- the upper floor: galleries over both aisles and the loft over the door at 4.6 m ----
    const UP = hosUpper({ WX, ZF, GY: 4.3, GT: 4.6, GZ0: -24, GZ1: 2.5, GE: 6.45, deck: T.maroonP, top: H.woodLight, edge: T.gold, step: [T.maroonP, H.woodLight], rail: { wood: T.maroonP, woodDark: T.maroonP, woodLight: T.gold } });
    for (const sx of [-1, 1]) {
      for (const z of [-20, -14, -8, -2]) for (let k = 0; k < 3; k++) hosChair(H, sx * (8.6 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), UP.GT);
      hosStandFan(H, sx * 11.2, -11, sx > 0 ? -Math.PI / 2 : Math.PI / 2, UP.GT);
      for (const z of [-1.5, -7.5, -13.5, -19.5]) hosFan(H, sx * 9.2, UP.GY - .32, z, 10 + R() * 3, .28);
      for (const z of [-4.5, -10.5, -16.5]) tmpFlags(T, V(sx * 6.5, UP.GT + 1.05, z - 3), V(sx * 6.5, UP.GT + 1.05, z + 3), .25, 10);
    }
    // ---- the doors ----
    // ---- low reading desks in rows: cover that breaks and flies ----
    // wooden benches facing the altar in the side aisles, as in Saimon's photo (the back can be shot off, the bench knocked about)
    for (const z of [.5, -3.5, -12, -16]) for (const sx of [-1, 1]) hosPew(H, sx * 9.2, z, 4.2, Math.PI);
    for (const z of [.5, -3.5, -12, -16]) for (const sx of [-1, 1]) for (const [x, L] of [[sx * 3.2, 3.4]]) {
      const d = hosDesk(T, x, z, L, 0, C.wood), n = 2;
      for (let i = 0; i < n; i++) { const it = tmpOffer(T, PM, x - L / 2 + (i + .5) * L / n, .42, z + (i % 2 ? .06 : -.06), Math.abs(Math.round(x * 3 + z * 5 + i))); TMP_ON.push([it, d]); }
    }
    // red lanterns under the galleries, offering flowers and water pots along the walls under them
    for (const sx of [-1, 1]) { for (const z of [-4.5, -10.5, -16.5, -22.5]) tmpRedLanternB(T, C, sx * 9.2, 3.55, z, .3, .3);
      for (const z of [-2.6, -9.6, -16, -22]) { PXK.flowers(PM, sx * 11.65, 0, z, 0, z & 3); PXK.kolshi(PM, sx * 11.65, 0, z - 1.1, z); } }
    // up on the galleries: water pots and flower buckets along the walls
    for (const sx of [-1, 1]) for (const z of [-5, -11, -17, -23]) { PXK.kolshi(PM, sx * 11.6, 4.6, z, z); PXK.flowers(PM, sx * 11.6, 4.6, z + .9, 0, (z + 9) & 3); }
    // ---- the fittings that break: big lanterns with their own light, small ones, fans, tubes, clocks, speakers, vases ----
    for (const z of [-1, -10, -19]) hosLantern(T, 0, 7.6, z, 0, .6, 12, 4.15);
    for (const z of [-4, -7, -13, -16]) for (const sx of [-1, 1]) hosLantern(T, sx * 3.3, 7.9, z, (z + sx * 3) & 1 ? 1 : 2, .3, 0, 3.95);
    for (const z of [-2.5, -15]) for (const x of [-9.2, 9.2]) hosFan(H, x, 8.6, z, 9 + R() * 4, 2.45);
    for (const z of [-6, -14]) hosChandelier(H, 0, 8.2, z, 1.1, 10, 4.1); // crystal chandeliers down the middle, as in the photo
    for (const sx of [-1, 1]) for (const z of [-3, -15]) hosTube(H, sx * 5.78, 3.2, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, z === -3 ? 6 : 0);
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16, 1.8]) hosTube(H, sx * (WX - .3), 3.0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, -5, 7, ZF - .3, Math.PI); hosClock(H, 9.6, 2.6, ZB + .3, 0);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 5.75, 6.2, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 5.75, 6.2, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-11.2, 4.6], [11.2, 4.6], [-11.2, -9], [11.2, -9]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) hosVase(H, sx * 10.8, -24.8);
    // ---- doves: a flock in the courtyard, more in the rafters that burst out of the door when the police come in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 7.6, 9.2], [0, ZF]);
  },
};

export { pagodaLevel };
