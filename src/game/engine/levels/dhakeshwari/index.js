import '../pagoda/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gulshanMats } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosChair, hosChandelier, hosChips, hosDoveRM, hosDovesReset, hosGal, hosHallDoves, hosMats, hosPew, hosTick, hosVase, hosYardDoves } from '../hostage/kit.js';
import { HOS_GAL_TEMPLE, ancDust, ancElephant, ancGrime, ancMats, ancPillar, ancRockFace, ancShrine, ancStambha, ancVimana, dhkCusp, dhkDevi, dhkDhak, dhkFrame, dhkGrilleArch, dhkLampStand, dhkMats, dhkPlanter, hosDesk, hosLantern, hosUpper, tmpBell, tmpDurga, tmpFrontWall, tmpGarland, tmpLamps, tmpMats, tmpSideWalls } from '../temples/kit.js';
import { PXK, pxpMats } from '../physx/kit.js';

/* ---- ঢাকেশ্বরী, level ১৫, as an ancient temple (2026-12-29, Saimon's three photos, dev/temples/ref_dhak_ancient: "Replace ঢাকেশ্বরী").
   A court cut down into dark basalt, sheer rock walls all round with dry scrub on top and two storeys of carved pillared galleries cut
   into them; a tall square carved pillar either side of the path, stone elephants, little stone shrines, a stepped stone tank with the
   old banyan; the bell gate and the gate house in carved sandstone. The nat mandir is a sandstone hall with a porch of carved pillars;
   inside, densely carved pillars with figure brackets, lotus rosettes on the ceiling, a stone-slab floor, galleries round three sides,
   and at the far end the shrine front with stone screens, Ma Durga in the sanctum behind the open middle bay; over the back of the hall
   rises the great pyramidal tower ringed with little pavilions, a domed cap and a gold finial. The Durga mandapa stands on the east
   side. Stages: the court, the hall, then the boss, হায়েনা. Holy parts never take a mark; no writing; the gang belongs to no faith.
   The real-photo version built earlier the same day is kept in dev/temples/dhakeshwari_real_version.js ---- */
const dhakeshwariLevel = {
  name: 'ঢাকেশ্বরী', sky: ['#8fb2d6', '#efdcbc'], fog: [0xd8c8ac, 45, 190], sun: [0xffe2b8, 3.8], hemi: [0xd6e0ea, 0x5e4a36, 1.05],
  sunPos: [-30, 40, 22], sunDisc: 0xffdcaa,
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
      { id: 'court', title: 'মন্দিরের উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'পাথরের হাতি, স্তম্ভ আর ঘণ্টা-তোরণের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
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
    const M = dhakaMats(), H = hosMats(), T = tmpMats(), D = dhkMats(), A = ancMats(), PM = pxpMats(), Gm = gulshanMats(), R = seeded(151);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    const NM = o => { o.nomark = true; return o; };
    const spandrel = (mat, x, z, w, y0, y1, r, ys, ry = 0) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, y0); sh.lineTo(w / 2, y0); sh.lineTo(w / 2, y1); sh.lineTo(-w / 2, y1); sh.closePath(); const hp = new THREE.Path(); hp.moveTo(r, ys); hp.absarc(0, ys, r, 0, Math.PI, false); hp.lineTo(r, ys); sh.holes.push(hp); put(new THREE.ShapeGeometry(sh, 16), mat, x, 0, z, 0, ry, 0); };
    put(tplane(73, 73), A.slab, 0, .009, 0, -Math.PI / 2);
    // ---- the rock walls of the pit: dark basalt cliffs, uneven tops with boulders and dry scrub ----
    { const seg = (x0, x1, fixed, alongX, sgn) => { for (let a = x0; a < x1 - .01; a += 6) { const b = Math.min(x1, a + 6), h = 13 + R() * 5, c = (a + b) / 2, L = b - a;
          const [x, z, w, d] = alongX ? [c, fixed + sgn * 3, L, 6] : [fixed + sgn * 3, c, 6, L]; solid(x, z, w, d, h, 0, 'wall').mat = A.basalt; put(boxGeo(w, h + .4, d), A.basaltD, x + (alongX ? 0 : sgn * .6), (h + .4) / 2, z + (alongX ? sgn * .6 : 0));
          put(ancRockFace(L + 1.2, h + 1, (a * 7 + fixed) | 0, 1.0), A.basalt, alongX ? c : fixed + sgn * .35, (h + 1) / 2, alongX ? fixed + sgn * .35 : c, 0, alongX ? (sgn > 0 ? Math.PI : 0) : (sgn > 0 ? -Math.PI / 2 : Math.PI / 2), 0);
          for (let i = 0; i < 3; i++) { const rx = alongX ? a + R() * L : fixed + sgn * (1 + R() * 4), rz = alongX ? fixed + sgn * (1 + R() * 4) : a + R() * L; put(new THREE.IcosahedronGeometry(1 + R() * 1.6, 0), A.basaltD, rx, h + .3, rz, R() * 3, R() * 3, 0);
            const sc = new THREE.SphereGeometry(1, 7, 5); sc.scale(1.4 + R(), .5, 1.2 + R()); put(sc, R() < .5 ? A.scrub : A.shrub, rx + 1.5, h + .2, rz - 1); } } };
      seg(-36.5, 36.5, -36.5, true, -1); seg(-36.5, -6.4, 36.5, true, 1); seg(6.4, 36.5, 36.5, true, 1); seg(-36.5, 36.5, -36.5, false, -1); seg(-36.5, 36.5, 36.5, false, 1);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = 52 + R() * 8; put(new THREE.IcosahedronGeometry(6 + R() * 4, 0), A.basaltD, Math.cos(a) * r, 13 + R() * 3, Math.sin(a) * r, R(), R(), 0); }
      // two storeys of pillared galleries cut into the rock on the east, west and south sides (photo of the surroundings)
      const gallery = (fx, z0, z1, ax) => { const n = Math.floor((z1 - z0) / 3.2);
        for (let i = 0; i <= n; i++) { const t = z0 + i * (z1 - z0) / n, [x, z] = ax === 'x' ? [fx, t] : [t, fx]; ancPillar(A, x, z, 4.2, .5, 0, A.basaltC); ancPillar(A, x, z, 4.0, .45, 4.75, A.basaltC); }
        const L = z1 - z0 + 1.2, c = (z0 + z1) / 2, inw = Math.sign(fx);
        for (const [y, h] of [[4.2, .55], [8.75, .7]]) { if (ax === 'x') put(boxGeo(1.4, h, L), A.basaltC, fx + inw * .1, y + h / 2, c); else put(boxGeo(L, h, 1.4), A.basaltC, c, y + h / 2, fx + inw * .1); }
        if (ax === 'x') { put(new THREE.PlaneGeometry(L, 8.8), A.dark, fx + inw * 1.08, 4.4, c, 0, -inw * Math.PI / 2, 0); NM(solid(fx + inw * .65, c, 1.7, L, 9.5, 0, 'wall')).mat = A.basaltC; }
        else { put(new THREE.PlaneGeometry(L, 8.8), A.dark, c, 4.4, fx + inw * 1.08, 0, inw > 0 ? Math.PI : 0, 0); NM(solid(c, fx + inw * .65, L, 1.7, 9.5, 0, 'wall')).mat = A.basaltC; }
        for (let k = 0; k < Math.floor(L / 2.5); k++) PIGEON.perches.push({ p: ax === 'x' ? V(fx, 9.5, z0 + k * 2.5) : V(z0 + k * 2.5, 9.5, fx), used: null }); };
      for (let x = -33, k = 0; x <= -13; x += 2.5, k++) k % 2 ? PXK.flowers(PM, x, 0, 34.2, k, k) : PXK.kolshi(PM, x, 0, 34.2, k);
      for (let z = -6, k = 0; z <= 10; z += 2.5, k++) k % 3 === 1 ? dhkLampStand(D, T, 34.1, 0, z) : PXK.kolshi(PM, 34.2, 0, z, k);
      for (let z = 29, k = 0; z <= 33.5; z += 2.2, k++) PXK.flowers(PM, 34.2, 0, z, k, k + 2);
      for (const x of [-34, -18]) dhkLampStand(D, T, x, 0, 6.6);
      gallery(-35.4, -30, 35, 'x'); gallery(35.4, -30, 12, 'x'); gallery(35.4, 28, 34.5, 'x'); gallery(35.4, -34, -9, 'z'); gallery(35.4, 9, 34, 'z');
    }
    { // drifted dust and sand on the paving, pebbles and broken stone along the foot of the rock walls and pillars
      for (let i = 0; i < 34; i++) { const x = -34 + R() * 68, z = -2 + R() * 37, r = 1.5 + R() * 3.5; put(new THREE.PlaneGeometry(r * 2, r * 1.4), ancDust(), x, .02 + i * .0004, z, -Math.PI / 2, 0, R() * 3); }
      for (let i = 0; i < 120; i++) { const side = i % 4, t = -34 + R() * 68, o = 34.6 - R() * 1.2; const [x, z] = side === 0 ? [-o, t * .5 + 2] : side === 1 ? [o, t * .5 + 2] : side === 2 ? [t, o] : [t * .3 + (t > 0 ? 11 : -11), 6.8 + R() * .8];
        if (Math.abs(x) < 7 && z > 30) continue; put(new THREE.IcosahedronGeometry(.06 + R() * .16, 0), R() < .5 ? A.basaltD : A.sandD, x, .05, z, R() * 3, R() * 3, R() * 3); }
    }
    // ---- the gate house (gopuram) in carved sandstone: a passage with a carved lintel, a storey of niches over it, a barrel-vaulted top
    // with a row of pot finials ----
    for (const sx of [-1, 1]) { box(sx * 4.2, 36.5, 4.4, 3, 7, A.sand); put(boxGeo(4.6, .5, 3.2), A.sandD, sx * 4.2, .25, 36.5); put(boxGeo(4.6, .3, 3.2), A.sandD, sx * 4.2, 3.4, 36.5); put(boxGeo(4.6, .35, 3.2), A.sandD, sx * 4.2, 6.9, 36.5);
      for (const px of [2.05, 6.35]) put(boxGeo(.35, 6.6, 3.1), A.sandP, sx * px, 3.5, 36.5); }
    box(0, 36.5, 4, 3, 2.4, A.sand, 4.6); put(boxGeo(4.4, .45, 3.3), A.sandD, 0, 4.7, 36.5);
    put(boxGeo(12.8, 3.2, 3.4), A.sand, 0, 8.6, 36.5); put(boxGeo(13.2, .4, 3.7), A.sandD, 0, 7.1, 36.5); put(boxGeo(13.4, .5, 3.9), A.sandD, 0, 10.4, 36.5);
    { const bv = new THREE.CylinderGeometry(1.7, 1.7, 11.6, 16, 1, false, 0, Math.PI); bv.rotateZ(Math.PI / 2); put(bv, A.sandP, 0, 10.65, 36.5, 0, 0, 0); for (const sx of [-1, 1]) { const e = new THREE.SphereGeometry(1.7, 12, 8, 0, Math.PI); put(e, A.sandP, sx * 5.8, 10.65, 36.5, 0, sx * Math.PI / 2, 0); }
      for (let k = -2; k <= 2; k++) { put(new THREE.SphereGeometry(.3, 8, 6), T.gold, k * 2.4, 12.6, 36.5); put(new THREE.ConeGeometry(.1, .5, 6), T.gold, k * 2.4, 13.1, 36.5); }
      for (let k = -2; k <= 2; k++) { put(boxGeo(1.3, 2.0, .06), A.dark, k * 2.4, 8.5, 34.77); put(boxGeo(1.6, .2, .2), A.sandD, k * 2.4, 9.6, 34.75); for (const dx of [-.8, .8]) put(boxGeo(.22, 2.2, .14), A.sandP, k * 2.4 + dx, 8.5, 34.74); } }
    for (let k = 0; k < 8; k++) PIGEON.perches.push({ p: V(-5.6 + k * 1.6, 10.65, 34.7), used: null });
    ancShrine(A, T, -9, 33.2, 3.0);
    // ---- the stepped stone tank on the west side, its banyan at the south-east corner ----
    { const X0 = -34.5, X1 = -20, Z0 = 10, Z1 = 33.5, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
      put(tplane(X1 - X0, Z1 - Z0), M.water, cx, .32, cz, -Math.PI / 2);
      for (const [x, z, w, d] of [[cx, Z0, X1 - X0 + .5, .5], [cx, Z1, X1 - X0 + .5, .5], [X0, cz, .5, Z1 - Z0], [X1, cz, .5, Z1 - Z0]]) { put(boxGeo(w, .8, d), A.basaltC, x, .4, z); put(boxGeo(w + .1, .1, d + .1), A.basaltD, x, .82, z); }
      for (let k = 1; k <= 3; k++) for (const [x, z, w, d] of [[cx, Z0 + .25 + k * .35, X1 - X0 - k * .7, .35], [cx, Z1 - .25 - k * .35, X1 - X0 - k * .7, .35], [X0 + .25 + k * .35, cz, .35, Z1 - Z0 - k * .7], [X1 - .25 - k * .35, cz, .35, Z1 - Z0 - k * .7]]) put(boxGeo(w, .12, d), A.sandP, x, .38 - k * .02, z);
      const p = solid(cx, cz, X1 - X0 + .5, Z1 - Z0 + .5, .8, 0, 'wall'); p.mat = A.basalt;
      for (let k = 0; k < 5; k++) put(boxGeo(.5, .16 * (k + 1), 2.4), A.sandP, X1 + 2.7 - k * .5, .08 * (k + 1), 27.7);
      for (let i = 0; i < 26; i++) put(new THREE.CircleGeometry(.3 + R() * .25, 10), T.leaf, X0 + 1.5 + R() * (X1 - X0 - 3), .34, Z0 + 1.5 + R() * (Z1 - Z0 - 3), -Math.PI / 2);
      for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(.12, 8, 6), T.lotus, X0 + 2 + R() * 10, .4, Z0 + 2 + R() * 20);
      for (let k = 0; k < 10; k++) PIGEON.perches.push({ p: V(X1, .86, Z0 + 2 + k * 2.3), used: null });
      for (let k = 0; k < 6; k++) { const z = 25 + k * .55; k % 3 === 2 ? PXK.bucket(PM, X1 + 3.6, 0, z, k, k) : PXK.kolshi(PM, X1 + 3.6, 0, z, k); }
    }
    { const X = -17, Z = 31.5;
      put(new THREE.CylinderGeometry(2.6, 2.7, .55, 24), A.basaltC, X, .28, Z);
      put(new THREE.CylinderGeometry(.6, 1.0, 5.5, 10), Gm.bark, X, 3.2, Z);
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = 3 + R() * 2.4; put(new THREE.IcosahedronGeometry(2.3 + R() * 1, 1), pickR(R, Gm.leaf), X + Math.cos(a) * r, 6.2 + R() * 2, Z + Math.sin(a) * r * .8, R() * 3, R() * 3, 0); }
      for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = 1.5 + R() * 3.5, h = 2 + R() * 3; put(new THREE.CylinderGeometry(.03, .05, h, 5), Gm.bark, X + Math.cos(a) * r, 6 - h / 2, Z + Math.sin(a) * r * .7); }
      solid(X, Z, 4.6, 4.6, .58, 0, 'wall').mat = A.basalt; solid(X, Z, 1.6, 1.6, 5.8, .55, 'wall').mat = Gm.bark;
      tmpGarland(T, V(X - .9, 2.4, Z + .6), V(X + .9, 2.4, Z + .6), .35, 16);
    }
    // ---- four little rock-cut shrines in a row north of the tank (where the Shiva temples stand); holy, no marks ----
    put(boxGeo(16.6, .3, 4.6), A.basaltD, -26, .15, 3.6);
    for (const x of [-32, -28, -24, -20]) ancShrine(A, T, x, 3.6, 3.3, 0, A.basaltC);
    for (const x of [-30, -26, -22]) dhkPlanter(D, T, x, 6.4, 2.0);
    for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(-32 + k * 4, 4.2, 5.4), used: null });
    // ---- the tall carved pillars either side of the path, stone elephants, little lamp pillars ----
    for (const sx of [-1, 1]) ancStambha(A, sx * 9.5, 24, 13, 1.4);
    ancElephant(A, 11.5, 20.5, -.4); ancElephant(A, -10, 29.8, Math.PI);
    for (const [x, z] of [[-4.5, 31], [4.5, 31], [-4.5, 13], [4.5, 13], [9, 31.5], [21.5, 29.2]]) { ancStambha(A, x, z, 2.6, .4); put(new THREE.SphereGeometry(.05, 6, 5), T.flame, x, 4.95, z); PIGEON.perches.push({ p: V(x, 5.0, z), used: null }); }
    { // the stone mandapa in the court (where the fire pit is): four carved pillars, a slab roof, a little domed top
      const X = -16, Z = 17;
      put(boxGeo(3.6, .3, 3.6), A.slab, X, .15, Z);
      for (const [cx, cz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) { ancPillar(A, X + cx, Z + cz, 3.2, .42); solid(X + cx, Z + cz, .4, .4, 3.2, 0, 'wall').mat = A.sand; }
      put(boxGeo(4.0, .4, 4.0), A.sandD, X, 3.4, Z); put(boxGeo(3.5, .5, 3.5), A.sand, X, 3.85, Z);
      const dm = new THREE.SphereGeometry(1.3, 12, 8, 0, 6.283, 0, Math.PI / 2); put(dm, A.sandP, X, 4.1, Z); put(new THREE.SphereGeometry(.2, 8, 6), T.gold, X, 5.5, Z);
      put(boxGeo(1.0, .35, 1.0), A.basaltD, X, .47, Z); put(boxGeo(.7, .05, .7), T.basalt, X, .66, Z); NM(solid(X, Z, 1.0, 1.0, .65, 0, 'wall'));
      for (let i = 0; i < 4; i++) put(new THREE.SphereGeometry(.03, 6, 5), T.flame, X - .2 + i * .13, .7, Z);
      solid(X, Z, 3.4, 3.4, .5, 3.2, 'roof');
      dhkLampStand(D, T, X + 2.2, 0, Z - 1.2); dhkLampStand(D, T, X + 2.2, 0, Z + 1.2);
      dhkPlanter(D, T, X - .1, Z - 3.2, 2.2); dhkPlanter(D, T, X - .1, Z + 3.2, 2.2);
    }
    { const X = -11.5, Z = 24; put(boxGeo(.9, .9, .9), A.sand, X, .45, Z); put(boxGeo(1.0, .08, 1.0), A.sandD, X, .92, Z); NM(solid(X, Z, .9, .9, .95, 0, 'wall'));
      for (let i = 0; i < 9; i++) put(new THREE.IcosahedronGeometry(.16, 0), T.leaf, X + gauss() * .12, 1.15 + R() * .4, Z + gauss() * .12, R(), R(), 0); }
    { // the bell gate across the path, in carved sandstone: a deep round-arched passage, stepped corbels, the bell in the crown
      const Z = 28.5, DZ = 1.8;
      for (const sx of [-1, 1]) { box(sx * 2.75, Z, 1.5, DZ, 5.0, A.sand); put(boxGeo(1.6, .3, DZ + .1), A.sandD, sx * 2.75, .15, Z);
        for (let k = 0; k < 3; k++) put(boxGeo(.18 + k * .14, .22, DZ - .1), A.sandD, sx * (2.0 - (.09 + k * .07)), 2.65 + k * .22, Z);
        const lf = new THREE.Group(); lf.add(Mesh(boxGeo(.08, 2.7, 1.6), A.wood, 0, 1.35, 0)); for (let y = .3; y < 2.7; y += .45) for (let z = -.6; z <= .6; z += .4) lf.add(Mesh(new THREE.SphereGeometry(.04, 6, 4), T.brass, sx * -.05, y, z));
        lf.position.set(sx * 1.9, 0, Z); bake(lf); }
      box(0, Z, 7.0, DZ, 2.4, A.sand, 5.0); put(boxGeo(7.3, .3, DZ + .2), A.sandD, 0, 5.0, Z); put(boxGeo(7.4, .4, DZ + .3), A.sandD, 0, 7.4, Z);
      for (const fz of [Z + DZ / 2 + .005, Z - DZ / 2 - .005]) { const ry = fz > Z ? 0 : Math.PI; spandrel(A.sand, 0, fz, 4, 3.0, 5.0, 2, 3.0, ry); put(new THREE.TorusGeometry(2.0, .16, 6, 24, Math.PI), A.sandD, 0, 3.0, fz + (fz > Z ? .02 : -.02)); }
      const vault = new THREE.CylinderGeometry(2.0, 2.0, DZ, 18, 1, true, -Math.PI / 2, Math.PI); put(vault, A.sandDS, 0, 3.0, Z, -Math.PI / 2, 0, 0);
      const bell = new THREE.LatheGeometry([[0, .5], [.12, .48], [.17, .3], [.22, .05], [.33, -.02], [.34, -.05], [0, -.05]].map(([a, b]) => new THREE.Vector2(a, b)), 16); put(bell, T.brass, 0, 3.75, Z); put(new THREE.CylinderGeometry(.015, .015, .75, 4), D.iron, 0, 4.62, Z); put(new THREE.SphereGeometry(.05, 6, 5), D.iron, 0, 3.67, Z);
      for (let k = 0; k < 3; k++) { const w = 3.0 - k * .8; put(boxGeo(w, .6, w * .5 + .3), k % 2 ? A.sandP : A.sand, 0, 7.9 + k * .6, Z); }
      const dm = new THREE.SphereGeometry(.7, 10, 8, 0, 6.283, 0, Math.PI / 2); dm.scale(1.2, 1, .8); put(dm, A.sandP, 0, 9.5, Z); put(new THREE.SphereGeometry(.15, 8, 6), T.gold, 0, 10.3, Z);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(-3 + k * 2, 7.65, Z), used: null });
      tmpGarland(T, V(-2, 4.6, Z + DZ / 2 + .05), V(2, 4.6, Z + DZ / 2 + .05), .4, 26);
    }
    { // stone offering platforms along the south wall: heaps of marigolds, baskets of flowers, water pots
      for (const x of [14, 18.5, 23, 27.5]) {
        box(x, 33.9, 4, 3, .9, A.sandP, 0); put(boxGeo(4.2, .12, 3.2), A.sandD, x, .9, 33.9);
        for (let i = 0; i < 5; i++) put(new THREE.SphereGeometry(.22 + R() * .1, 8, 6), R() < .6 ? T.marigold : T.marigoldR, x - 1.5 + R() * 1.2, 1.02, 33.4 + R() * 1.2);
        for (let i = 0; i < 3; i++) PXK.flowers(PM, x + .1 + i * .6, .96, 33.2, i, i + (x | 0));
        PXK.kolshi(PM, x - 1.6, 0, 32.1, x);
      }
    }
    // ---- the Durga mandapa on the east side: carved pillars, a stone roof, a carved relief behind the five figures. Holy: no marks ----
    { const X0 = 30.2, XB = 34.4, Z0 = 13, Z1 = 27, ZC = 20, SH = 1.0, RH = 6.4;
      box((XB + X0) / 2 + .7, Z0, XB - X0 - 1.0, .4, RH, A.sand, 0); box((XB + X0) / 2 + .7, Z1, XB - X0 - 1.0, .4, RH, A.sand, 0);
      NM(box(XB, ZC, .4, Z1 - Z0 + .4, RH, A.sand)); put(boxGeo(XB - X0 + .8, .5, Z1 - Z0 + 1.2), A.sandD, (XB + X0) / 2, RH + .25, ZC); put(boxGeo(XB - X0 + .4, .5, Z1 - Z0 + .8), A.sand, (XB + X0) / 2, RH + .75, ZC); solid((XB + X0) / 2, ZC, XB - X0 + .6, Z1 - Z0 + 1, .4, RH, 'roof');
      for (let z = Z0; z <= Z1; z += 1.4) { put(boxGeo(.5, .5, .5), A.sandP, X0 - .1, RH + 1.25, z); const c = new THREE.SphereGeometry(.28, 8, 6, 0, 6.283, 0, Math.PI / 2); put(c, A.sandP, X0 - .1, RH + 1.5, z); }
      put(new THREE.PlaneGeometry(Z1 - Z0 - .4, RH - SH), A.relief, XB - .21, SH + (RH - SH) / 2, ZC, 0, -Math.PI / 2, 0);
      put(boxGeo(XB - X0 - .8, SH, Z1 - Z0 - .4), A.sandD, (XB + X0) / 2 + .4, SH / 2, ZC); put(new THREE.PlaneGeometry(Z1 - Z0 - .4, SH - .1), D.flowers, X0 + .79, SH / 2, ZC, 0, -Math.PI / 2, 0);
      put(boxGeo(XB - X0 - .7, .06, Z1 - Z0 - .3), A.slab, (XB + X0) / 2 + .4, SH + .03, ZC);
      NM(solid((XB + X0) / 2 + .4, ZC, XB - X0 - .8, Z1 - Z0 - .4, SH, 0, 'wall')).mat = A.sandD;
      for (const z of [Z0 + .5, 17.4, 22.6, Z1 - .5]) { ancPillar(A, X0, z, RH, .6); solid(X0, z, .6, .6, RH, 0, 'wall').mat = A.sand; }
      const FX = 33.3, zs = [15.2, 17.6, 20, 22.4, 24.8], who = ['ganesh', 'lakshmi', 'durga', 'saraswati', 'kartik'];
      zs.forEach((z, i) => { const big = i === 2; dhkFrame(D, T, FX + .25, SH, z, big ? 2.3 : 1.9, big ? 2.6 : 2.2, -Math.PI / 2);
        if (big) tmpDurga(T, FX - .2, SH + .02, z, 1.25, -Math.PI / 2); else dhkDevi(D, T, FX - .1, SH + .02, z, 1.05, who[i], -Math.PI / 2); });
      for (const z of zs) tmpLamps(T, FX - 1.0, FX - 1.0, SH + .04, z, 1);
      NM(solid(FX - .1, ZC, 1.4, 11.6, 3.4, SH, 'c-fit'));
      tmpGarland(T, V(X0 + .05, RH - .3, Z0 + .6), V(X0 + .05, RH - .3, Z1 - .6), .8, 40);
      const li = new THREE.PointLight(0xffc27a, 12, 12, 1.6); li.position.set(31.8, 4.6, ZC); level.add(li);
      for (let k = 0; k < 5; k++) PXK.flowers(PM, X0 - .5, 0, 15 + k * 2.5, k, k);
      for (let k = 0; k < 6; k++) PXK.kolshi(PM, 26.2, 0, 15.5 + k * 1.6, k);
      dhkLampStand(D, T, 27.6, 0, 14.6); dhkLampStand(D, T, 27.6, 0, 25.4);
      for (const z of [14.2, 25.8]) dhkDhak(D, X0 - 1.4, 0, z, .3);
    }
    // ---- the porch in front of the hall: six carved pillars under a slab roof with a row of little pavilions on its edge ----
    put(tplane(29, 4.2), A.slab, 0, .015, 8.2, -Math.PI / 2);
    for (const x of [-12, -7.5, -3, 3, 7.5, 12]) { ancPillar(A, x, 9.9, 4.2, .6); solid(x, 9.9, .6, .6, 4.2, 0, 'wall').mat = A.sand; }
    put(boxGeo(29.4, .4, 4.6), A.sandD, 0, 4.4, 8.2); put(boxGeo(29.6, .35, .5), A.sand, 0, 4.2, 10.45); solid(0, 8.2, 29.2, 4.4, .35, 4.2, 'roof');
    for (let x = -14; x <= 14; x += 1.4) { put(boxGeo(.55, .5, .55), A.sandP, x, 4.85, 10.2); const c = new THREE.SphereGeometry(.3, 8, 6, 0, 6.283, 0, Math.PI / 2); put(c, A.sandP, x, 5.1, 10.2); }
    for (let k = 0; k < 12; k++) PIGEON.perches.push({ p: V(-13 + k * 2.4, 5.3, 10.2), used: null });
    for (const x of [-9.75, -5.25, 5.25, 9.75]) hosLantern(T, x, 3.3, 8.6, 1, .28, 0, .6);
    for (const x of [-6.6, 6.6, -11, 11]) dhkPlanter(D, T, x, 10.95, 1.4);
    for (const sx of [-1, 1]) { PXK.plant(PM, sx * 2.6, 0, 10.9, 0); dhkDhak(D, sx * 13.6, 0, 7.2, sx * .4); dhkLampStand(D, T, sx * 5.4, 0, 6.8); }
    // ---- the nat mandir: x -13..13, z -32..6, 9.5 m high on two floors, carved sandstone; a gallery round three sides ----
    const WX = 13.25, ZF = 6, ZB = -32, HT = 9.5, WINZ = [-1, -7, -13, -19];
    put(tplane(26, 38), A.slab, 0, .013, -13, -Math.PI / 2);
    for (const [z, i] of [[1, 14], [-9, 16], [-20, 14]]) { const li = new THREE.PointLight(0xffd9a0, i, 24, 1.3); li.position.set(0, 7.6, z); level.add(li); } // warm light, as in the photo of the hall
    tmpFrontWall(this, { WX, ZF, HT, mat: A.sand, door: H.door, iron: H.brass });
    for (const fz of [ZF + .27, ZF - .27]) { for (const sx of [-1, 1]) put(boxGeo(.4, 4.4, .12), A.sandD, sx * 1.95, 2.2, fz); put(boxGeo(4.4, .45, .14), A.sandD, 0, 4.4, fz); }
    for (const y of [.4, 4.8, HT - .5]) put(boxGeo(2 * WX + .1, .3, .14), A.sandD, 0, y, ZF + .3);
    tmpSideWalls({ WX, ZF, ZB, HT, WINZ, LOW: 1.0, W1: 3.4, B2: 5.4, W2: 7.6, mat: A.sand, panes: A.jali, trim: A.sandD });
    for (const sx of [-1, 1]) { const ox = sx * (WX + .25);
      put(boxGeo(.7, .4, 38.9), A.sandD, ox + sx * .35, .2, -13); const tor = new THREE.CylinderGeometry(.22, .22, 38.7, 10, 1, false, 0, Math.PI); tor.rotateX(Math.PI / 2); put(tor, A.sandP, ox + sx * .25, .62, -13, 0, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2); put(boxGeo(.4, .3, 38.7), A.sandD, ox + sx * .2, 1.0, -13);
      for (const z of [3.2, -4, -10, -16, -22, -27, -31.2]) { put(boxGeo(.22, HT - 1.2, .6), A.sandP, ox + sx * .11, 1.15 + (HT - 1.2) / 2, z); put(boxGeo(.36, .3, .8), A.sandD, ox + sx * .18, HT - .2, z); }
      put(new THREE.PlaneGeometry(38.6, 1.8), ancGrime(), ox + sx * .72, .9, -13, 0, sx * Math.PI / 2, 0); }
    put(boxGeo(2 * WX + 1.4, .4, .7), A.sandD, 0, .2, ZF + .55); put(new THREE.PlaneGeometry(2 * WX - 4, 1.6), ancGrime(), 0, .8, ZF + .92);
    for (const x of [-12.6, -9.8, -7, -4.2, 4.2, 7, 9.8, 12.6]) put(boxGeo(.6, HT - 1, .22), A.sandP, x, .5 + (HT - 1) / 2, ZF + .36);
    for (const sx of [-1, 1]) for (const y of [.4, 4.6, 8.4]) { put(new THREE.PlaneGeometry(38.5, .3), A.sandD, sx * (WX + .26), y, -13, 0, sx * Math.PI / 2, 0); put(new THREE.PlaneGeometry(38, .2), A.sandD, sx * (WX - .26), y, -13, 0, -sx * Math.PI / 2, 0); }
    solid(0, -13, 27, 38.5, .4, HT, 'roof');
    put(tplane(26, 38), A.sandP, 0, HT - .02, -13, Math.PI / 2);
    for (let z = 4; z > ZB; z -= 4) put(boxGeo(26, .4, .45), A.sandD, 0, HT - .2, z);
    for (const z of [-7, -18]) { put(new THREE.CircleGeometry(3.4, 32), A.rosette, 0, HT - .03, z, Math.PI / 2); for (const [r, y] of [[3.6, .18], [2.7, .34], [1.8, .5]]) put(new THREE.TorusGeometry(r, .1, 5, 28), A.sandD, 0, HT - y, z, Math.PI / 2); }
    put(boxGeo(27, .5, 38.6), A.sandD, 0, HT + .25, -13);
    for (const [x, z, w, d] of [[0, 6.1, 27, .3], [-13.35, -13, .3, 38.4], [13.35, -13, .3, 38.4]]) { put(boxGeo(w, .9, d), A.sand, x, HT + .95, z); put(boxGeo(w + .1, .2, d + .1), A.sandD, x, HT + 1.45, z); }
    for (let x = -12; x <= 12; x += 1.5) { put(boxGeo(.5, .45, .5), A.sandP, x, HT + 1.8, 6.1); const c = new THREE.SphereGeometry(.28, 8, 6, 0, 6.283, 0, Math.PI / 2); put(c, A.sandP, x, HT + 2.0, 6.1); }
    // ---- the great tower over the back of the hall (photo of the outside): two storeys of carved walls, then the pyramid ----
    for (const sx of [-1, 1]) box(sx * 6.45, -34.4, 9.1, 4.2, HT + .3, A.sand);
    box(0, -34.4, 3.8, 4.2, HT + .3 - 4.2, A.sand, 4.2); box(0, -36.3, 3.8, .4, 4.2, A.sand);
    { const VZ = -24.2, VW = 25.6, VD = 24.4; let y = HT + .5;
      for (let k = 0; k < 2; k++) { const w = VW - k * 1.0, d = VD - k * 1.0; put(boxGeo(w, 4.2, d), A.sand, 0, y + 2.1, VZ); put(boxGeo(w + .7, .5, d + .7), A.sandD, 0, y + 4.45, VZ); put(boxGeo(w + .3, .3, d + .3), A.sandP, 0, y + .15, VZ); y += 4.7; }
      const top = ancVimana(A, T, 0, VZ, y, VW - 2.4, VD - 2.4, 11, 2.4);
      for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-10 + k * 4, HT + 5.25, VZ + 12.4), used: null });
    }
    // ---- inside, the north end: the shrine front (photo of the hall: carved pillars, little arches between them, stone screens), the
    // open middle bay on the sanctum; three carved doors, bells and garlands behind. None of it takes a mark ----
    NM(box(-7.325, ZB, 11.85, .5, HT, A.sand)); NM(box(7.325, ZB, 11.85, .5, HT, A.sand)); NM(box(0, ZB, 2.8, .5, HT - 4.0, A.sand, 4.0));
    for (const y of [6.6, 9.0]) put(boxGeo(23.6, .25, .12), A.sandD, 0, y, ZB + .3);
    { const g = new THREE.Group();
      for (let i = 0; i <= 14; i++) g.add(Mesh(new THREE.CylinderGeometry(.018, .018, 3.95, 6), H.brass, -1.4 + i * .2, 2.0, 0));
      for (const y of [.42, 1.4, 2.6, 3.92]) g.add(Mesh(boxGeo(2.8, .05, .05), H.brass, 0, y, 0));
      g.position.set(0, 0, ZB - .05); bake(g);
      const gr = NM(solid(0, ZB, 2.8, .5, 4.0, 0, 'c-fit')); gr.mat = H.brass;
      put(tplane(3.8, 3.85), A.slab, 0, .36, -34.17, -Math.PI / 2);
      for (const sx of [-1, 1]) put(new THREE.PlaneGeometry(3.85, 4.2), A.basaltC, sx * 1.89, 2.1, -34.17, 0, -sx * Math.PI / 2, 0);
      put(new THREE.PlaneGeometry(3.8, 4.2), A.basaltC, 0, 2.1, -36.09); put(new THREE.PlaneGeometry(3.8, 3.85), A.basaltD, 0, 4.19, -34.17, Math.PI / 2);
      put(boxGeo(1.7, .6, 1.2), A.basaltD, 0, .65, -34.6); put(boxGeo(1.74, .06, 1.24), T.gold, 0, .96, -34.6);
      tmpDurga(T, 0, .99, -34.45, 1.1);
      tmpLamps(T, -.8, .8, .99, -33.95, 8);
      tmpGarland(T, V(-1.8, 3.9, -35.9), V(1.8, 3.9, -35.9), .6, 24); tmpGarland(T, V(-1.85, 3.6, -33.2), V(-1.85, 3.6, -35.6), .5, 18); tmpGarland(T, V(1.85, 3.6, -33.2), V(1.85, 3.6, -35.6), .5, 18);
      for (const sx of [-1, 1]) put(boxGeo(.1, 3.6, 1.15), H.door, sx * 1.8, 2.15, ZB - .85);
      const li = new THREE.PointLight(0xffc27a, 9, 7, 1.6); li.position.set(0, 3.2, -33.4); level.add(li);
    }
    put(boxGeo(25.8, .35, 5.6), A.slab, 0, .175, -29.2); NM(solid(0, -29.2, 25.8, 5.6, .35, 0, 'wall'));
    { const PX = [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5], AZ = -27, YS = 2.6, YT = 4.9;
      for (const x of PX) { ancPillar(A, x, AZ, YT - .35, .5, .35); NM(solid(x, AZ, .46, .46, YT - .35, .35, 'wall')).mat = A.sand; }
      for (let i = 0; i < 5; i++) { const x0 = PX[i] + .3, x1 = PX[i + 1] - .3, xc = (x0 + x1) / 2, r = (x1 - x0) / 2;
        for (const fz of [AZ + .24, AZ - .24]) { const ry = fz > AZ ? 0 : Math.PI; spandrel(A.sand, xc, fz, x1 - x0, YS, YT, r, YS, ry); dhkCusp(D, null, xc, YS, fz + (fz > AZ ? .02 : -.02), r - .05, ry, 11, .1, A.sandD); }
        if (i !== 2) { dhkGrilleArch(D, null, xc, .35, YS, AZ, x1 - x0 - .05, 0, A.jali[0]); NM(solid(xc, AZ, x1 - x0, .2, YS + r - .35, .35, 'c-fit')).mat = A.sand; } }
      put(boxGeo(22.0, .4, .8), A.sandD, 0, YT + .2, AZ); put(boxGeo(22.0, 1.0, .5), A.sand, 0, YT + .9, AZ); put(boxGeo(22.2, .25, .7), A.sandD, 0, YT + 1.5, AZ);
      for (let x = -10.5; x <= 10.5; x += 1.05) { put(boxGeo(.4, .4, .4), A.sandP, x, YT + 1.82, AZ); const c = new THREE.SphereGeometry(.22, 8, 6, 0, 6.283, 0, Math.PI / 2); put(c, A.sandP, x, YT + 2.02, AZ); }
      put(boxGeo(22.0, .3, 5.0), A.sandP, 0, YT + 1.5, -29.5); solid(0, -29.5, 22, 5, .3, YT + 1.35, 'roof');
    }
    { const g = new THREE.Group(); // the three doors: carved wooden leaves in red-and-gold frames, brass studs
      for (const [x, w, h] of [[-6.8, 1.6, 2.8], [0, 2.8, 3.65], [6.8, 1.6, 2.8]]) {
        if (x === 0) { for (const sx of [-1, 1]) g.add(Mesh(boxGeo(.25, h + .25, .14), A.sandD, sx * (w / 2 + .12), .35 + (h + .25) / 2 - .175, .07)); g.add(Mesh(boxGeo(w + .5, .25, .14), A.sandD, 0, 4.12, .07)); }
        else {
        g.add(Mesh(boxGeo(w + .5, h + .5, .12), A.sandD, x, .35 + (h + .5) / 2, .06));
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
    // densely carved pillars down the hall (photo of the inside), and more under the galleries
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { ancPillar(A, sx * 8.1, z, HT, .62); solid(sx * 8.1, z, .6, .6, HT, 0, 'wall').mat = A.sand; }
    for (const sx of [-1, 1]) for (const z of [-3, -9, -15]) { ancPillar(A, sx * 10.8, z, 4.3, .48); solid(sx * 10.8, z, .5, .5, 4.3, 0, 'wall').mat = A.sand; }
    // ---- the upper floor: a gallery round three sides at 4.6 m, painted red, garlands along its rail ----
    const UP = hosUpper({ WX, ZF, GY: 4.3, GT: 4.6, GZ0: -24, GZ1: 2.5, GE: 8.45, deck: A.sandD, top: A.slab, edge: A.sand, step: [A.slab, A.sandP], rail: { wood: A.wood, woodDark: A.wood, woodLight: A.sandP } });
    for (const sx of [-1, 1]) {
      for (const z of [-19, -12, -5]) for (let k = 0; k < 3; k++) hosChair(H, sx * (10.4 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), UP.GT);
      for (let z = -22; z < 2; z += 4) tmpGarland(T, V(sx * 8.5, UP.GT + .82, z), V(sx * 8.5, UP.GT + .82, z + 4), .3, 14);
    }
    // ---- cover on the floor: low wooden chowkis in the middle, benches under the galleries ----
    for (const z of [-2, -6.5]) for (const sx of [-1, 1]) hosDesk(T, sx * 3.6, z, 4.4, 0, H.woodDark);
    for (const z of [-13.5, -21.5]) for (const sx of [-1, 1]) hosDesk(T, sx * 3.8, z, 3.6, 0, H.woodDark);
    for (const z of [1, -5, -11, -17]) for (const sx of [-1, 1]) hosPew(H, sx * 11, z, 3.2, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    // ---- the fittings that break: glass chandeliers, hanging oil lamps, brass lamp stands, flower vases ----
    for (const sx of [-1, 1]) for (const z of [-6, -12, -18]) hosLantern(T, sx * 10.8, 3.1, z, 1, .24, 0, 1.0);
    for (const sx of [-1, 1]) for (const z of [-1.5, -12.5, -23.5]) dhkLampStand(D, T, sx * 9.3, 0, z);
    for (const z of [-7, -18]) hosChandelier(H, 0, 7.2, z, 1.1, 14, 1.4);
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
