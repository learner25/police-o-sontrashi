import '../mosque/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosChair, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosMats, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosVase, hosYardDoves } from '../hostage/kit.js';
import { HOS_GAL_PAGODA, hosDesk, hosLantern, hosUpper, tmpCompound, tmpFlags, tmpFrontWall, tmpLamps, tmpMats, tmpSideWalls, tmpTiers } from '../temples/kit.js';

/* ---- প্যাগোডা, level ১৪: a hostage crisis in a Buddhist vihara in Dhaka. The gang has taken the compound; monks, novices and
   visitors are held in the prayer hall. Stage one is the courtyard round the white stupa and the bodhi tree, stage two the hall
   (the doors go in, the world slows, the doves burst out), stage three the boss, কালনাগ, with a hostage held in front of him beside
   the altar. The hall has two floors like রথ's: galleries over both aisles and a loft over the door. The stupa, the altar dais and
   the gold chaitya on it never take a mark and cannot be broken; there is no figure and no writing on them. Original design ---- */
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
  tick: dt => { hosTick(dt); hosYardDoves(dt, -2, 22, 6, 11, 11, 17); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  build() {
    const M = dhakaMats(), H = hosMats(), T = tmpMats(), Gm = gulshanMats(), R = seeded(141);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    // ---- the compound: a white wall with a saffron coping, the gate in the south wall between two gold-capped pillars ----
    tmpCompound(M, R, T.white, T.saffron, 3, .4);
    for (const x of [-3, 3]) { box(x, 36.5, .8, .8, 3.6, T.white); tmpTiers(T, x, 3.6, 36.5, .55, 3, .14, .3, T.roofGold); put(new THREE.ConeGeometry(.08, .6, 6), T.gold, x, 4.9, 36.5); }
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), T.gold, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), T.gold, sx * 1.3, 2.3, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), T.gold, sx * 1.3, .2, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    // ---- the courtyard: a paved path to the porch, lawns, the stupa, the bodhi tree, the bell pavilion, the monks' quarters ----
    put(tplane(5, 28), H.marble, 0, .014, 21.5, -Math.PI / 2);
    put(tplane(73, 30), H.courtTile, 0, .011, 21.5, -Math.PI / 2);
    for (const sx of [-1, 1]) put(tplane(14, 20), H.grass, sx * 11, .016, 22, -Math.PI / 2);
    for (const [x, z, h] of [[-25, 10, 6], [27, 32, 6.5], [-28, 33, 6], [29, 9, 6]]) gTree(Gm, R, x, z, h);
    { // the stupa: three square terraces, a drum, a white bell-shaped dome with gold bands, the gold spire with its rings
      const X = 17, Z = 20;
      for (const [w, y] of [[8, 0], [6.6, .9], [5.2, 1.8]]) { put(boxGeo(w, .9, w), T.white, X, y + .45, Z); put(boxGeo(w + .04, .1, w + .04), T.gold, X, y + .9, Z); }
      for (let k = 0; k < 4; k++) put(boxGeo(1.6, .9, .5), T.white, X + [0, 0, 4.25, -4.25][k], .45, Z + [4.25, -4.25, 0, 0][k], 0, k > 1 ? Math.PI / 2 : 0, 0);
      put(new THREE.CylinderGeometry(2.2, 2.3, 1.1, 28), T.white, X, 3.25, Z); put(new THREE.TorusGeometry(2.25, .08, 6, 28), T.gold, X, 3.8, Z, Math.PI / 2);
      const bell = new THREE.SphereGeometry(2.25, 28, 14, 0, 6.283, 0, Math.PI / 2); bell.scale(1, 1.45, 1); put(bell, T.white, X, 3.8, Z);
      for (const y of [4.6, 5.6]) put(new THREE.TorusGeometry(2.05 - (y - 4.6) * .55, .06, 6, 28), T.gold, X, y, Z, Math.PI / 2);
      put(boxGeo(1.3, .7, 1.3), T.gold, X, 7.35, Z); put(boxGeo(1.6, .12, 1.6), T.gold, X, 7.75, Z);
      put(new THREE.ConeGeometry(.75, 4.6, 16), T.gold, X, 10.1, Z);
      for (let k = 0; k < 7; k++) put(new THREE.TorusGeometry(.66 - k * .085, .05, 6, 18), T.gold, X, 8.2 + k * .55, Z, Math.PI / 2);
      put(new THREE.SphereGeometry(.18, 10, 8), T.gold, X, 12.5, Z); put(new THREE.ConeGeometry(.05, .6, 6), T.gold, X, 12.9, Z);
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
      put(boxGeo(3.2, .2, 3.2), T.gold, X, 3.45, Z); tmpTiers(T, X, 3.5, Z, 1.8, 3, .45, .7, T.roofRed);
      put(boxGeo(2.8, .14, .14), T.maroonP, X, 3.1, Z);
      const b = new THREE.CylinderGeometry(.35, .62, 1.1, 18, 1, true); put(b, T.bronze, X, 2.35, Z); put(new THREE.SphereGeometry(.36, 14, 8, 0, 6.283, 0, Math.PI / 2), T.bronze, X, 2.88, Z);
      put(new THREE.TorusGeometry(.6, .03, 6, 18), T.bronze, X, 1.84, Z, Math.PI / 2);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(X - 1.2 + k * .8, 3.6, Z + 1.55), used: null });
    }
    { // the monks' quarters along the west wall: a long whitewashed block, a veranda of red posts, tin roof
      box(-32.5, 21, 7, 22, 3.3, T.white); put(boxGeo(8, .1, 23), M.roofTin, -32.2, 3.4, 21);
      for (let z = 11; z <= 31; z += 2.5) { put(new THREE.CylinderGeometry(.09, .1, 3.2, 8), T.maroonP, -28.6, 1.6, z); solid(-28.6, z, .22, .22, 3.2, 0, 'wall').mat = T.maroonP; }
      for (let z = 12.2; z <= 30; z += 5) { put(boxGeo(.04, 2.1, 1.1), H.door, -28.98, 1.05, z); put(boxGeo(.04, .9, .9), T.lattice[0], -28.98, 1.9, z + 2.4); }
      for (let k = 0; k < 9; k++) PIGEON.perches.push({ p: V(-29, 3.5, 11 + k * 2.4), used: null });
    }
    microbus(M, 5.5, 20.5, .35); car(M, -10, 31.5, -.4);
    for (const [x, z] of [[-4, 30], [4, 30], [-4, 9.5], [4, 9.5]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    // ---- the prayer hall: x -12..12, z -32..6, walls 10 m high on two floors; white walls, gold trim, arched windows of amber glass ----
    const WX = 12.25, ZF = 6, ZB = -32, HT = 10, WINZ = [-1, -7, -13, -19, -25.5];
    put(tplane(24, 38), T.floorRed, 0, .013, -13, -Math.PI / 2);
    tmpFrontWall(this, { WX, ZF, HT, mat: T.white, door: T.maroonP, iron: T.gold });
    put(boxGeo(4.1, .3, .2), T.gold, 0, 4.35, ZF + .3);
    tmpSideWalls({ WX, ZF, ZB, HT, WINZ, LOW: 1.2, W1: 3.6, B2: 5.6, W2: 7.8, mat: T.white, panes: T.lattice, trim: T.gold });
    // outside: a maroon plinth band and gold bands round the hall, a gold frame and a pointed arch over the doorway, two blind windows on the front
    for (const [w, x, z, ry] of [[24.8, 0, ZF + .27, 0], [38.5, -WX - .27, -13, -Math.PI / 2], [38.5, WX + .27, -13, Math.PI / 2]]) {
      put(new THREE.PlaneGeometry(w, 1.2), T.maroonP, x, .6, z, 0, ry, 0); put(new THREE.PlaneGeometry(w, .16), T.gold, x, 1.25, z, 0, ry, 0); put(new THREE.PlaneGeometry(w, .2), T.gold, x, HT - .5, z, 0, ry, 0); put(new THREE.PlaneGeometry(w, .5), T.maroonP, x, HT - .2, z, 0, ry, 0);
    }
    for (const sx of [-1, 1]) { put(boxGeo(.22, 4.6, .14), T.gold, sx * 1.95, 2.3, ZF + .32); for (const x of [sx * 6.5, sx * 10]) { put(new THREE.PlaneGeometry(1.4, 2.4), T.lattice[1], x, 5.6, ZF + .28); put(new THREE.TorusGeometry(.7, .07, 6, 16, Math.PI), T.gold, x, 6.8, ZF + .3); } }
    { const sh = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 1.6)]); put(new THREE.ShapeGeometry(sh), T.gold, 0, 4.45, ZF + .33); put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-1.7, .15), new THREE.Vector2(1.7, .15), new THREE.Vector2(0, 1.3)])), T.maroonP, 0, 4.45, ZF + .34); }
    // the back wall: behind the altar the whole middle never takes a mark; a gold sunburst painted on it
    box(-8.4, ZB, 7.7, .5, HT, T.white); box(8.4, ZB, 7.7, .5, HT, T.white); box(0, ZB, 9.1, .5, HT, T.white).nomark = true;
    put(new THREE.PlaneGeometry(8, 7), T.rays, 0, 4.6, ZB + .27);
    for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(.3, 8.6), T.gold, sx * 4.2, 4.3, ZB + .28);
    // gold bands round the walls inside
    for (const sx of [-1, 1]) for (const y of [1.15, 8.5]) put(new THREE.PlaneGeometry(38, .14), T.gold, sx * (WX - .26), y, -13, 0, -sx * Math.PI / 2, 0);
    // the ceiling: gold-painted beams on red boards
    solid(0, -13, 25, 38.5, .4, HT, 'roof');
    put(tplane(24, 38), T.maroonP, 0, HT - .02, -13, Math.PI / 2);
    for (let z = 5; z > ZB; z -= 3) put(boxGeo(24, .26, .24), T.gold, 0, HT - .16, z);
    // ---- outside: a two-tier roof of red tin with gold edges, the five-tier spire over the middle, a porch with its own little roof ----
    for (const sx of [-1, 1]) { put(boxGeo(13.6, .22, 40), T.roofRed, sx * 6.4, HT + 2.35, -13, 0, 0, -sx * .34); put(boxGeo(.2, .2, 40.2), T.gold, sx * 12.7, HT + .05, -13); }
    { const sh = new THREE.Shape([new THREE.Vector2(-12.6, HT), new THREE.Vector2(12.6, HT), new THREE.Vector2(0, HT + 4.4)]); put(new THREE.ShapeGeometry(sh), T.white, 0, 0, ZF + .27); put(new THREE.ShapeGeometry(sh), T.white, 0, 0, ZB - .27, 0, Math.PI, 0); }
    put(boxGeo(9, 2.6, 24), T.white, 0, HT + 4.6, -13); for (const sx of [-1, 1]) for (let z = -23; z <= -3; z += 4) put(boxGeo(.04, 1.2, 1.4), T.lattice[1], sx * 4.52, HT + 4.6, z);
    for (const sx of [-1, 1]) { put(boxGeo(5.6, .2, 26), T.roofRed, sx * 2.5, HT + 6.7, -13, 0, 0, -sx * .42); put(boxGeo(.16, .16, 26.2), T.gold, sx * 5.0, HT + 5.9, -13); }
    { const SZ = -6; // the spire stands over the front of the hall, on a square tower, so it shows over the gable from the courtyard
      put(boxGeo(4.6, 3.6, 4.6), T.white, 0, HT + 7.4, SZ); put(boxGeo(4.8, .2, 4.8), T.gold, 0, HT + 9.2, SZ); put(boxGeo(4.8, .2, 4.8), T.gold, 0, HT + 5.7, SZ);
      for (let k = -1; k <= 1; k++) for (const [dx, dz, ry] of [[0, 2.32, 0], [0, -2.32, Math.PI], [2.32, 0, Math.PI / 2], [-2.32, 0, -Math.PI / 2]]) put(new THREE.PlaneGeometry(.8, 1.4), T.lattice[1], dx + (dz ? k * 1.3 : 0), HT + 7.4, SZ + dz + (dx ? k * 1.3 : 0), 0, ry, 0);
      const top = tmpTiers(T, 0, HT + 9.3, SZ, 3.6, 7, .45, 1.1, T.roofRed);
      put(new THREE.ConeGeometry(.55, 3.6, 12), T.gold, 0, top + 1.8, SZ);
      for (let k = 0; k < 5; k++) put(new THREE.TorusGeometry(.5 - k * .08, .04, 6, 16), T.gold, 0, top + .3 + k * .5, SZ, Math.PI / 2);
      put(new THREE.SphereGeometry(.16, 10, 8), T.gold, 0, top + 3.7, SZ); }
    for (const z of [ZF + .3, ZB - .3]) for (const sx of [-1, 1]) put(new THREE.ConeGeometry(.12, 1.2, 6), T.gold, sx * 12.5, HT + .6, z);
    put(boxGeo(25.4, .3, .3), T.gold, 0, HT + .15, ZF + .32);
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), T.maroonP, sx * 2.6, 2.2, 8.8); put(new THREE.CylinderGeometry(.3, .3, .3, 14), T.gold, sx * 2.6, 4.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = T.maroonP; }
    put(boxGeo(6.6, .35, 3.6), T.white, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    tmpTiers(T, 0, 4.76, 7.9, 2.6, 2, .7, .9, T.roofRed);
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.6), used: null });
    for (const [x, ry] of [[-6.3, 0], [6.3, 0]]) hosShoeRack(H, x, 6.7, ry);
    tmpFlags(T, V(-3.3, 4.7, 9.6), V(-11, 2.9, 36.3), .9, 20); tmpFlags(T, V(3.3, 4.7, 9.6), V(11, 2.9, 36.3), .9, 20);
    // ---- inside, the north end: a marble dais, the altar on three stepped plinths, the gold chaitya on a lotus; none of it is ever touched ----
    put(boxGeo(23.8, .35, 6.3), H.marble, 0, .175, -29); solid(0, -29, 23.8, 6.3, .35, 0, 'wall').nomark = true;
    { const g = new THREE.Group();
      g.add(Mesh(boxGeo(5, .5, 2.2), T.maroonP, 0, .25, 0)); g.add(Mesh(boxGeo(5.04, .06, 2.24), T.gold, 0, .5, 0));
      g.add(Mesh(boxGeo(3.8, .5, 1.7), T.maroonP, 0, .75, -.15)); g.add(Mesh(boxGeo(3.84, .06, 1.74), T.gold, 0, 1.0, -.15));
      g.add(Mesh(boxGeo(2.6, .5, 1.3), T.gold, 0, 1.25, -.3));
      // the lotus: two rings of petals
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const p = new THREE.SphereGeometry(.26, 8, 6); p.scale(.55, 1, .3); g.add(Mesh(p, T.lotus, Math.cos(a) * .62, 1.72, -.3 + Math.sin(a) * .62, Math.sin(a) * .5, -a, -Math.cos(a) * .5)); }
      g.add(Mesh(new THREE.CylinderGeometry(.66, .55, .3, 20), T.gold, 0, 1.65, -.3));
      // the chaitya: a small gold stupa, bell dome, square top, rings, finial
      g.add(Mesh(new THREE.CylinderGeometry(.55, .6, .4, 20), T.gold, 0, 2.0, -.3));
      const d = new THREE.SphereGeometry(.56, 20, 10, 0, 6.283, 0, Math.PI / 2); d.scale(1, 1.4, 1); g.add(Mesh(d, T.gold, 0, 2.2, -.3));
      g.add(Mesh(boxGeo(.34, .2, .34), T.gold, 0, 3.08, -.3)); g.add(Mesh(new THREE.ConeGeometry(.2, 1.3, 14), T.gold, 0, 3.82, -.3));
      for (let k = 0; k < 5; k++) g.add(Mesh(new THREE.TorusGeometry(.17 - k * .025, .02, 6, 14), T.gold, 0, 3.35 + k * .2, -.3, Math.PI / 2));
      g.add(Mesh(new THREE.SphereGeometry(.06, 8, 6), T.gold, 0, 4.5, -.3));
      g.position.set(0, .35, -29.4); bake(g);
      solid(0, -29.4, 5, 2.2, 4.6, .35, 'wall').nomark = true;
    }
    tmpLamps(T, -2.3, 2.3, .86, -28.15, 14); tmpLamps(T, -1.7, 1.7, 1.36, -28.6, 10);
    for (const sx of [-1, 1]) { // flower vases and tall candle stands beside the altar: part of the shrine, not targets
      const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.14, .2, .6, 12), T.gold, 0, .3, 0));
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.07, 6, 5), i % 2 ? T.marigold : T.lotus, Math.cos(a) * .14, .7 + Math.sin(i * 3) * .05, Math.sin(a) * .14)); }
      g.position.set(sx * 3.2, .35, -28.6); bake(g);
      put(new THREE.CylinderGeometry(.03, .05, 1.5, 8), T.gold, sx * 4.6, 1.1, -28.8); put(new THREE.CylinderGeometry(.04, .04, .26, 8), H.candle, sx * 4.6, 1.98, -28.8); put(new THREE.SphereGeometry(.025, 6, 5), T.flame, sx * 4.6, 2.14, -28.8);
      solid(sx * 4.2, -28.7, 1.6, .5, 1.9, .35, 'wall').nomark = true;
    }
    // prayer mats in rows on the floor
    for (const z of [-2, -6, -10, -18, -22]) for (const x of [-3.2, 3.2, -9.2, 9.2]) put(tplane(3, 1.1), T.mat, x, .016, z, -Math.PI / 2);
    // columns down the hall: red with gold bands
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { box(sx * 6.1, z, .6, .6, HT, T.maroonP); for (const y of [.3, 1.4, HT - 1.2, HT - .4]) put(boxGeo(.72, .14, .72), T.gold, sx * 6.1, y, z); }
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
    for (const z of [.5, -3.5, -12, -16]) for (const sx of [-1, 1]) { hosDesk(T, sx * 3.2, z, 3.4, 0); hosDesk(T, sx * 9.2, z, 4.2, 0); }
    // ---- the fittings that break: big lanterns with their own light, small ones, fans, tubes, clocks, speakers, vases ----
    for (const z of [-1, -10, -19]) hosLantern(T, 0, 7.6, z, 0, .6, 12, 1.5);
    for (const z of [-4, -7, -13, -16]) for (const sx of [-1, 1]) hosLantern(T, sx * 3.3, 7.9, z, (z + sx * 3) & 1 ? 1 : 2, .3, 0, 1.6);
    for (const z of [-2.5, -15]) for (const x of [-9.2, 9.2]) hosFan(H, x, 8.6, z, 9 + R() * 4, 1.3);
    for (const z of [-6, -13]) hosFan(H, 0, 8.6, z, 9 + R() * 4, 1.3);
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
