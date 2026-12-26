import '../shahbag/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosCandleStand, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosHymnBoard, hosMats, hosPew, hosPipe, hosRail, hosSconce, hosSpeaker, hosStandFan, hosTick, hosVase, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';

/* ---- রথ, level ১২: a hostage crisis in an old church in Dhaka. The gang has taken the compound; worshippers and staff are held
   in the pews. Stage one is the courtyard, stage two the nave (the doors go in, the world slows, the doves burst out), stage three
   the boss, বিচ্ছু, with a hostage held in front of him by the vestry door. The church has two floors: galleries over both
   aisles and a loft over the door, reached by stairs beside the door, where the gang posts gunmen behind breakable railings. Not point-symmetric: it is a mission, not a 4v4 map ---- */
const churchLevel = {
  name: 'রথ', sky: ['#7a9fc8', '#f2d5a8'], fog: [0xd9c7a6, 30, 150], sun: [0xffd8a6, 3.0], hemi: [0xe6e0d6, 0x6d5c48, 1.55],
  sunPos: [-40, 24, -6], sunDisc: 0xffe0b0,
  tip: 'গির্জায় জিম্মি সংকট · F চাপলে ঝাঁপ (স্লো মোশন)',
  civNames: ['দর্শনার্থী', 'গায়কদলের সদস্য', 'গির্জার কর্মচারী', 'শিক্ষিকা', 'মালি', 'ছাত্রী', 'গির্জার কর্মচারী', 'দর্শনার্থী'],
  jumpV: 5.4,
  spawn: { p: [0, 33], a: [[-2, 33], [2, 33], [0, 34.5]], b: [[0, 12], [-4, 14], [4, 14], [0, 16], [-6, 18], [6, 18]] },
  routes: [[[0, 30], [0, 14]], [[-6, 28], [-6, 12]], [[6, 28], [6, 12]]],
  menu: t => [V(-9 + Math.sin(t * .5) * 2.5, 3.4, -24 + Math.cos(t * .4) * 3), V(1, 2.2, -2)],
  hostage: {
    intro: 'গির্জায় জিম্মি সংকট · উঠান, দোতলা প্রার্থনাঘর, তারপর বিচ্ছু · F চাপলে ঝাঁপ',
    boss: 'church', bossHP: 260, exit: [0, 33.5], door: [0, 7.4],
    thanks: ['ধন্যবাদ!', 'ঈশ্বর আপনার মঙ্গল করুন!', 'বাঁচালেন!', 'বাঁচলাম!', 'ধন্যবাদ, পুলিশ ভাই!'],
    taunts: ['আর এক পা এগোলে এর মাথা উড়িয়ে দেব!', 'বন্দুক ফেল! নইলে একজনকেও জ্যান্ত বেরোতে দেব না!', 'পুলিশ ডেকে লাভ নেই, এই গির্জা এখন বিচ্ছুর!', 'গুলি করবি? কর! আগে এর গায়ে লাগবে!'],
    bossHurt: ['আহ! ঠিক আছে, ঠিক আছে… সর এখান থেকে!', 'যা! পালা! এখন তোর সাথে আমার হিসাব!', 'এইবার তোকে দেখাচ্ছি!'],
    winSub: 'গির্জার সবাই নিরাপদে বেরিয়ে এসেছেন', winLine: 'অসাধারণ! বিচ্ছুর দল শেষ, জিম্মিরা সবাই নিরাপদ। অ্যাম্বুলেন্স গেটে আছে।',
    endTxt: 'গির্জার জিম্মিরা মুক্ত! বিচ্ছুর দল শেষ',
    stages: [
      { id: 'yard', title: 'গির্জার উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'গাছ, মাইক্রোবাস আর দেয়ালের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
        allies: [[-2.2, 32, [-7, 27, 7, 33]], [2.2, 32, [-7, 27, 7, 33]]],
        foes: [[-11.5, 15, [-14, 11, -4, 22]], [5.5, 16, [3, 10, 13, 20]], [-1.5, 11, [-5, 9, 5, 14]], [13, 23.5, [7, 18, 15, 26], 'shotgun']],
        lines: [['কন্ট্রোল রুম', 'সন্ত্রাসীরা গির্জা দখল করেছে, ভেতরে জিম্মি! নুসরাত আর রফিক আপনার সঙ্গে। আগে উঠান খালি করুন।', 5]],
        door: true, doorObj: ['প্রার্থনাঘরের দরজায় যান', 'দরজার কাছে গিয়ে E চাপুন · ভেতরে জিম্মি, সাবধানে গুলি'],
        doorLine: ['কন্ট্রোল রুম', 'উঠান পরিষ্কার। ভেতরে পাঁচ-ছয়জন জিম্মি আছেন। দরজা ভেঙে ঢুকুন, জিম্মিদের গায়ে যেন গুলি না লাগে!', 5] },
      { id: 'nave', title: 'প্রার্থনাঘর', player: [0, 8.6, 0], doorOpen: true, obj: ['প্রার্থনাঘরের সন্ত্রাসীদের থামান', 'জিম্মিরা বেঞ্চে বসে · ওপরের গ্যালারিতেও বন্দুকধারী · F চাপলে ঝাঁপ'],
        allies: [[-1, 4.2, [-1.4, 2.6, 1.4, 5.4]], [1, 4.2, [-1.4, 2.6, 1.4, 5.4]]],
        foes: [[0.5, -5, [-1, -7.5, 1, -2]], [-7, -9, [-10, -9.5, -2, -8.5]], [7, -9, [2, -9.5, 10, -8.5]], [-4, -22, [-9, -23, -1, -21]], [3.2, -22.5, [1, -23, 9, -21], 'shotgun'],
          hosGal(-6, -13, 'carbine'), hosGal(6, -5, 'smg'), hosGal(2.6, 2.95, 'carbine')],
        civ0: 0, hostages: [[-2.6, -11.04, Math.PI, 'seat'], [3.5, -11.04, Math.PI, 'seat'], [-7.6, -13.04, Math.PI, 'seat'], [6.9, -15.04, Math.PI, 'seat'], [-3.4, -17.04, Math.PI, 'seat'], [0.6, -9.2, 0, 'kneel']],
        lines: [['নুসরাত', 'আমরা দরজায় আছি, পেছন সামলাচ্ছি। আপনি এগোন!', 3.4], ['কন্ট্রোল রুম', 'সাবধান! ওপরের গ্যালারিতেও লোক আছে, দুই পাশে আর দরজার ওপরে।', 4]],
        clearLine: 'প্রার্থনাঘর পরিষ্কার! জিম্মিদের বাঁধন খুলে দিন, ওরা নিজেরাই দরজা দিয়ে বেরিয়ে যাবে।' },
      { id: 'boss', title: 'বিচ্ছু', player: [0, -6, Math.PI * 0], doorOpen: true, obj: ['বিচ্ছুকে থামান', 'ও একজন জিম্মিকে সামনে ধরে আছে · মাথায় নিখুঁত গুলি · F চাপলে ঝাঁপ'],
        allies: [[-.5, 1, [-1.4, -2, 1.4, 4]], [.5, 2.6, [-1.4, -2, 1.4, 4]]],
        leader: [8.3, -22.5, [7.8, -23.2, 9.2, -21.8], 'smg'], leaderZone2: [-9, -25, 9, -20],
        foes: [[-6.5, -22.5, [-9, -23.4, -3, -20.5]], [-3, -22.8, [-4.5, -23.4, -1.5, -20.5]], hosGal(-6, -19, 'kestrel'), hosGal(6, -17.5, 'carbine')],
        civ0: 6, hostages: [[8.3, -22, Math.PI, 'up'], [10.2, -25.8, -Math.PI / 2, 'kneel']], shield: 0,
        lines: [['বিচ্ছু', 'থাম! আর এক পা এগোলেই এর খুলি উড়িয়ে দেব!', 3.6], ['কন্ট্রোল রুম', 'ওর মাথা দেখা যাচ্ছে। নিখুঁত গুলি চাই, জিম্মির গায়ে যেন না লাগে!', 4]],
        clearLine: 'বিচ্ছু শেষ! বাকি জিম্মিদের মুক্ত করুন।' },
    ],
  },
  impact: (hit, dir, w, src) => { brkHitDecal(hit, dir, w, src); hosChips(hit, dir, w); },
  tick: dt => { hosTick(dt); hosYardDoves(dt, 0, 21, 6, 11, 11, 17); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  build() {
    const M = dhakaMats(), H = hosMats(), Gm = gulshanMats(), R = seeded(121);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    // ---- the compound: a yellow-washed wall all round, the gate in the south wall; town houses beyond ----
    for (const [x, z, w, d] of [[-19.75, 36.5, 33.5, .5], [19.75, 36.5, 33.5, .5], [0, -36.5, 73.5, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) box(x, z, w, d, 2.8, H.yellowWash);
    for (const x of [-3, 3]) box(x, 36.5, .7, .7, 3.4, H.whiteWash);
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), H.iron, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), H.iron, sx * 1.3, 2.3, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), H.iron, sx * 1.3, .2, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 48 + R() * 6, h = 8 + R() * 14, w = 8 + R() * 8; put(boxGeo(w, h, w), pickR(R, M.facades), Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, -a, 0); }
    for (let x = -34; x <= 34; x += 4) PIGEON.perches.push({ p: V(x + R(), 2.82, 36.5), used: null });
    // ---- the courtyard: a paved path to the porch, lawns, trees, a covered well, benches, the gang's microbus ----
    put(tplane(5, 28), H.courtTile, 0, .014, 21.5, -Math.PI / 2);
    put(tplane(73, 30), H.courtTile, 0, .011, 21.5, -Math.PI / 2);
    for (const sx of [-1, 1]) put(tplane(14, 20), H.grass, sx * 11, .016, 22, -Math.PI / 2);
    for (const [x, z, h] of [[-13, 28, 7], [13, 27, 6.5], [-18, 14, 7.5], [18, 15, 7], [-25, 24, 6], [26, 25, 6.5], [-28, 8, 7], [29, 10, 6]]) gTree(Gm, R, x, z, h);
    { // the well under its little tin roof
      put(new THREE.CylinderGeometry(.9, .95, .8, 18), H.whiteWash, 8, .4, 13.5); put(new THREE.CylinderGeometry(.75, .75, .05, 18), M.water, 8, .74, 13.5);
      for (const sx of [-1, 1]) put(boxGeo(.1, 2.2, .1), H.woodDark, 8 + sx * .95, 1.1, 13.5);
      put(new THREE.ConeGeometry(1.4, .7, 4), M.roofTin, 8, 2.55, 13.5, 0, Math.PI / 4, 0);
      solid(8, 13.5, 1.8, 1.8, .8, 0, 'wall').mat = H.whiteWash;
    }
    for (const [x, z, ry] of [[-6, 25, 0], [6, 25, 0], [-11, 9.5, Math.PI / 2], [11, 9.5, -Math.PI / 2]]) { const g = new THREE.Group(); g.add(Mesh(boxGeo(1.8, .08, .45), H.concrete || M.concrete, 0, .45, 0)); for (const sx of [-.7, .7]) g.add(Mesh(boxGeo(.12, .45, .4), M.concrete, sx, .22, 0)); g.position.set(x, 0, z); g.rotation.y = ry; bake(g); const q = Math.abs(ry) > .1; solid(x, z, q ? .45 : 1.8, q ? 1.8 : .45, .5, 0, 'wall').mat = M.concrete; }
    microbus(M, -8.5, 17.5, .35); car(M, 10.5, 20.5, -.5);
    for (const [x, z] of [[-4, 30], [4, 30], [-4, 9], [4, 9]]) { put(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z); put(new THREE.SphereGeometry(.18, 10, 8), H.bulb, x, 3.7, z); solid(x, z, .2, .2, 3.6, 0, 'c-pole'); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); }
    { // a guard hut by the gate
      box(7.5, 32.2, 3, 2.4, 2.5, H.whiteWash); put(boxGeo(3.4, .1, 2.8), M.roofTin, 7.5, 2.58, 32.2);
      for (let k = 0; k < 3; k++) PIGEON.perches.push({ p: V(6.4 + k * 1.1, 2.66, 32.2), used: null });
    }
    // ---- the church: nave x -11..11, z -32..6, walls 9 m high; arched windows in the side walls, the bell tower over the porch ----
    const WX = 11.25, ZF = 6, ZB = -32, HT = 9, WINZ = [-1, -7, -13, -19, -25.5];
    put(tplane(22, 38), H.floorChk, 0, .013, -13, -Math.PI / 2);
    // front wall with the doorway
    box(-6.375, ZF, 9.25, .5, HT, H.plaster); box(6.375, ZF, 9.25, .5, HT, H.plaster); box(0, ZF, 3.5, .5, HT - 4.2, H.plaster, 4.2);
    // the side walls: two rows of arched windows, one under the galleries and one above them; the vestry doorway in the east wall
    const LOW = 1.2, W1 = 3.6, B2 = 5.6, W2 = 7.8, VZ0 = -23.6, VZ1 = -21.4;
    for (const sx of [-1, 1]) {
      if (sx < 0) box(-WX, -13, .5, 38.5, LOW, H.plaster);
      else { box(WX, (ZB - .25 + VZ0) / 2, .5, VZ0 - ZB + .25, LOW, H.plaster); box(WX, (VZ1 + ZF + .25) / 2, .5, ZF + .25 - VZ1, LOW, H.plaster); }
      box(sx * WX, -13, .5, 38.5, B2 - W1, H.plaster, W1); box(sx * WX, -13, .5, 38.5, HT - W2, H.plaster, W2);
      const edges = [ZB - .25]; for (const wz of WINZ) edges.push(wz - .7, wz + .7); edges.push(ZF + .25);
      for (let k = 0; k < edges.length; k += 2) {
        const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 < .05) continue;
        for (const [y0, y1] of [[LOW, W1], [B2, W2]]) {
          if (sx > 0 && y0 === LOW && z0 < VZ0 && z1 > VZ1) { box(WX, (z0 + VZ0) / 2, .5, VZ0 - z0, y1 - y0, H.plaster, y0); box(WX, (VZ1 + z1) / 2, .5, z1 - VZ1, y1 - y0, H.plaster, y0); box(WX, -22.5, .5, VZ1 - VZ0, y1 - 2.4, H.plaster, 2.4); }
          else box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, y1 - y0, H.plaster, y0);
        }
      }
      for (const wz of WINZ) for (const [yc, hh, top] of [[(LOW + W1) / 2, W1 - LOW, W1], [(B2 + W2) / 2, W2 - B2, W2]]) {
        const pn = addPane(level, new THREE.PlaneGeometry(1.4, hh), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.stained[Math.abs(Math.round(wz * 7 + sx * 3 + top)) % 4];
        put(new THREE.TorusGeometry(.7, .06, 6, 16, Math.PI), H.whiteWash, sx * (WX - .27), top, wz, 0, Math.PI / 2, 0);
      }
      for (const wz of WINZ) for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), LOW + .04, wz + ss * .3), used: null });
    }
    // the back wall, its middle (behind the altar and the cross) never takes a mark
    box(-6.6, ZB, 9.3, .5, HT, H.plaster); box(6.6, ZB, 9.3, .5, HT, H.plaster); box(0, ZB, 3.9, .5, HT, H.plaster).nomark = true;
    // the vestry door in the east wall near the front, a small room behind it
    {
      put(boxGeo(.52, 2.4, 2.2), H.door, WX + .02, 1.2, -22.5); // the doorway itself, drawn dark beyond
      box(14.25, -27.75, 6, .4, 3.2, H.plasterBlue); box(14.25, -17.25, 6, .4, 3.2, H.plasterBlue); box(17.25, -22.5, .4, 10.9, 3.2, H.plasterBlue); put(boxGeo(6.4, .2, 11), M.roofTin, 14.3, 3.3, -22.5); }
    // the roof: ceiling boards and beams inside, a pitched tiled roof outside
    solid(0, -13, 23, 38.5, .4, HT, 'roof');
    put(tplane(22, 38), H.woodLight, 0, HT - .02, -13, Math.PI / 2);
    for (let z = 5; z > ZB; z -= 3) put(boxGeo(22, .3, .26), H.beam, 0, HT - .18, z);
    for (const sx of [-1, 1]) put(boxGeo(12.5, .25, 39.4), H.redFloor, sx * 5.8, HT + 2.39, -13, 0, 0, -sx * .36);
    { const sh = new THREE.Shape([new THREE.Vector2(-11.5, HT), new THREE.Vector2(11.5, HT), new THREE.Vector2(0, HT + 4.3)]); put(new THREE.ShapeGeometry(sh), H.plaster, 0, 0, ZF + .26); put(new THREE.ShapeGeometry(sh), H.plaster, 0, 0, ZB - .26, 0, Math.PI, 0); }
    put(boxGeo(23.2, .3, .3), H.whiteWash, 0, HT + .15, ZF + .3);
    // the porch and the bell tower over it, the cross high on its top (out of reach of the fight)
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), H.whiteWash, sx * 2.6, 2.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = H.whiteWash; }
    put(boxGeo(6.6, .35, 3.6), H.whiteWash, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.5), used: null });
    put(boxGeo(4, 8, 4), H.whiteWash, 0, HT + 4, 4.2); put(new THREE.ConeGeometry(2.9, 3.6, 4), H.redFloor, 0, HT + 9.8, 4.2, 0, Math.PI / 4, 0);
    put(new THREE.TorusGeometry(.6, .1, 8, 20), H.blackP, 0, HT + 4.5, 6.22); put(boxGeo(.14, 1.3, .14), H.whiteWash, 0, HT + 12.2, 4.2); put(boxGeo(.7, .14, .14), H.whiteWash, 0, HT + 12.4, 4.2);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) PIGEON.perches.push({ p: V(sx * (1.2 + k * .35), HT + 8.03, 6.25), used: null });
    // ---- inside: the sanctuary at the north end, a rail in front of it; the altar and the cross are never touched ----
    put(boxGeo(21.8, .35, 6.3), H.marble, 0, .175, -29); solid(0, -29, 21.8, 6.3, .35, 0, 'wall').nomark = true;
    { const g = new THREE.Group(); g.add(Mesh(boxGeo(3.2, 1.0, 1.1), H.marble, 0, .5, 0)); g.add(Mesh(boxGeo(3.4, .04, 1.3), H.cloth, 0, 1.02, 0)); g.add(Mesh(boxGeo(3.42, .5, .02), H.cloth, 0, .78, .66)); g.position.set(0, .35, -29.6); bake(g); solid(0, -29.6, 3.4, 1.3, 1.37, 0, 'wall').nomark = true; }
    // the crucifix on the back wall over the altar: a dark wooden cross and a simple carved figure of Jesus on it, in pale wood.
    // Like the altar it carries no collision and the wall behind it takes no marks, so it is never damaged
    { const g = new THREE.Group(), C = H.carved;
      g.add(Mesh(boxGeo(.24, 2.6, .12), H.woodDark, 0, -.4, 0)); g.add(Mesh(boxGeo(1.42, .24, .12), H.woodDark, 0, 0, 0));
      const limb = (a, b, r0, r1, m) => { const d = b.clone().sub(a), L = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 10), m);
        c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(c); };
      const z = .09;
      for (const sx of [-1, 1]) { limb(V(sx * .1, -.3, z), V(sx * .6, -.03, z), .042, .03, C); g.add(Mesh(new THREE.SphereGeometry(.034, 8, 6), C, sx * .61, -.02, z)); }
      { const t = new THREE.Mesh(new THREE.CylinderGeometry(.115, .085, .44, 12), C); t.position.set(0, -.5, z); g.add(t); }
      g.add(Mesh(new THREE.SphereGeometry(.1, 12, 10), C, 0, -.3, z - .005)); // shoulders and chest rounded off
      const hd = new THREE.Group(); hd.position.set(.015, -.16, z + .02); hd.rotation.set(.35, 0, -.22); g.add(hd); // the head bowed to one side
      hd.add(Mesh(new THREE.SphereGeometry(.082, 14, 12), C, 0, 0, 0)); hd.add(Mesh(new THREE.TorusGeometry(.083, .013, 6, 18), H.woodDark, 0, .045, 0, Math.PI / 2 - .2));
      hd.add(Mesh(new THREE.ConeGeometry(.06, .09, 10), C, 0, -.075, .01, Math.PI));
      { const lc = new THREE.Mesh(new THREE.CylinderGeometry(.1, .125, .17, 12), H.cloth); lc.position.set(0, -.78, z); g.add(lc); } // the loincloth
      for (const sx of [-1, 1]) limb(V(sx * .05, -.84, z), V(sx * .012, -1.42, z + .01), .045, .03, C);
      g.add(Mesh(boxGeo(.09, .05, .07), C, 0, -1.46, z + .03));
      g.scale.setScalar(1.4); g.position.set(0, 6.5, ZB + .34); bake(g); }
    for (const sx of [-1, 1]) { box(sx * 5.3, -24.3, 8, .3, .95, H.woodDark, 0, 'crate'); for (let k = 0; k < 10; k++) put(new THREE.CylinderGeometry(.03, .03, .8, 6), H.brass, sx * (1.5 + k * .85), .45, -24.3); }
    // ---- the upper floor: galleries over both side aisles and the choir loft over the door, all one U at 4.7 m, stairs up from
    // beside the door on both sides. The gang posts men up here; the railings are cover that splinters and breaks ----
    const GY = 4.4, GT = 4.7, GZ0 = -24, GZ1 = 2.5, GE = 5.45;
    for (const sx of [-1, 1]) { // the side galleries, their edge beam resting on the columns
      put(boxGeo(5.6, .3, GZ1 - GZ0), H.woodDark, sx * 8.2, GY + .15, (GZ0 + GZ1) / 2); solid(sx * 8.2, (GZ0 + GZ1) / 2, 5.6, GZ1 - GZ0, .3, GY, 'roof').mat = H.woodDark;
      put(tplane(5.6, GZ1 - GZ0), H.woodLight, sx * 8.2, GT + .004, (GZ0 + GZ1) / 2, -Math.PI / 2);
      put(boxGeo(.32, .55, GZ1 - GZ0 + .3), H.whiteWash, sx * GE, GY - .1, (GZ0 + GZ1) / 2);
    }
    // the loft: a strip across the front, the middle and both corners run back to the front wall; the stairwells between
    for (const [x, z, w, d] of [[0, 3.5, 21.8, 2], [0, 5.125, 7.2, 1.25], [-9.95, 5.125, 1.9, 1.25], [9.95, 5.125, 1.9, 1.25]]) {
      put(boxGeo(w, .3, d), H.woodDark, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = H.woodDark; put(tplane(w, d), H.woodLight, x, GT + .004, z, -Math.PI / 2);
    }
    put(boxGeo(21.8, .55, .32), H.whiteWash, 0, GY - .1, GZ1 + .1);
    // two flights of stairs along the front wall, from beside the door up to the loft's corners
    const NS = 16, RISE = GT / NS, RUN = .33;
    for (const sx of [-1, 1]) {
      for (let k = 0; k < NS; k++) box(sx * (3.7 + RUN * (k + .5)), 5.175, RUN, 1.15, RISE * (k + 1), k % 2 ? H.woodDark : H.wood, 0, 'crate');
      // the stairwell's rail on the loft, and a handrail down the open side of the flight
      solid(sx * 6.3, 4.5, 5.4, .1, .9, GT, 'wall').mat = H.woodDark; put(boxGeo(5.4, .08, .1), H.woodDark, sx * 6.3, GT + .86, 4.5);
      for (let k = 0; k < 15; k++) put(new THREE.CylinderGeometry(.025, .03, .9, 6), H.woodLight, sx * (3.8 + k * .36), GT + .45, 4.5);
      const hr = new THREE.Group(), L = Math.hypot(NS * RUN, GT); hr.add(Mesh(boxGeo(L, .07, .07), H.woodDark, 0, 0, 0)); hr.position.set(sx * (3.7 + NS * RUN / 2), GT / 2 + .9, 4.62); hr.rotation.z = sx * Math.atan2(GT, NS * RUN); bake(hr);
      for (let k = 0; k < NS; k += 2) put(new THREE.CylinderGeometry(.022, .022, .9, 6), H.woodLight, sx * (3.7 + RUN * (k + .5)), RISE * (k + 1) + .45, 4.62);
    }
    // the railings along the gallery edges (breakable cover), panel by panel
    for (const sx of [-1, 1]) {
      const n = 12, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) hosRail(H, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT);
      for (let k = 0; k < 2; k++) hosRail(H, sx * (GE + .1 + 2.75 * (k + .5)), GZ0 + .07, 2.75, 0, GT);
    }
    for (let k = 0; k < 5; k++) hosRail(H, -GE + 2.18 * (k + .5), GZ1 + .1, 2.18, 0, GT);
    // the organ on the loft: a wooden case, its pipes standing on top
    put(boxGeo(6.4, 1.0, .62), H.woodDark, 0, GT + .5, 5.4); solid(0, 5.4, 6.4, .62, 1.0, GT, 'crate').mat = H.woodDark;
    put(boxGeo(1.8, .06, .4), H.white || H.whiteWash, 0, GT + .82, 5.0); put(boxGeo(1.9, .5, .3), H.woodDark, 0, GT + .55, 4.95);
    for (let k = 0; k < 13; k++) hosPipe(H, -3 + k * .5, 5.5, 1.1 + (6 - Math.abs(k - 6)) * .25, GT + 1.0);
    // up on the galleries: plastic chairs in rows, a standing fan; under them, small fans in the low ceiling
    for (const sx of [-1, 1]) {
      for (const z of [-20, -14, -8, -2]) for (let k = 0; k < 3; k++) hosChair(H, sx * (8.4 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), GT);
      hosStandFan(H, sx * 10.4, -11, sx > 0 ? -Math.PI / 2 : Math.PI / 2, GT);
      for (const z of [-1.5, -7.5, -13.5, -19.5]) hosFan(H, sx * 8.2, GY - .32, z, 10 + R() * 3, .28);
    }
    // columns down the nave
    const COLZ = [3.2, -3, -9, -15, -21];
    for (const sx of [-1, 1]) for (const z of COLZ) { box(sx * 5.1, z, .6, .6, HT, H.whiteWash); put(boxGeo(.8, .3, .8), H.whiteWash, sx * 5.1, .15, z); put(boxGeo(.8, .3, .8), H.whiteWash, sx * 5.1, HT - .4, z); }
    // ---- the doors: two heavy leaves that swing in when the police go in ----
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.add(Mesh(boxGeo(1.75, 4.2, .12), H.door, -sx * .875, 2.1, 0)); for (let k = 0; k < 3; k++) g.add(Mesh(boxGeo(1.4, .08, .14), H.iron, -sx * .875, .9 + k * 1.3, 0));
      g.position.set(sx * 1.75, 0, ZF); level.add(g); this.hostage.doors.push({ g, closed: 0, open: sx * -1.45 });
    }
    this.hostage.doorSolids.push(solid(0, ZF, 3.5, .5, 4.2, 0, 'crate'));
    // ---- pews: ten rows on each side of the aisle, a cross aisle in the middle ----
    for (const z of [1.5, -.5, -2.5, -4.5, -6.5, -11, -13, -15, -17, -19]) for (const sx of [-1, 1]) {
      hosPew(H, sx * 3.05, z, 2.9, Math.PI); hosPew(H, sx * 7.8, z, 4.2, Math.PI);
    }
    // ---- the fittings that break ----
    for (const z of [-1, -10, -19]) hosChandelier(H, 0, 6.9, z, 1.1, 14, 1.55);
    for (const z of [-2.5, -15]) for (const x of [-7.8, -3.05, 3.05, 7.8]) hosFan(H, x, 7.6, z, 9 + R() * 4, 1.2);
    for (const sx of [-1, 1]) for (const z of COLZ) hosSconce(H, sx * 4.72, 3.3, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16, 1.8]) hosSconce(H, sx * 10.83, 3.0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) { hosCandleStand(H, sx * 2.4, -27.2, 1.55, .35); hosCandleStand(H, sx * 4.2, -27.2, 1.4, .35); hosCandleStand(H, sx * 10.3, -24.9, 1.6); hosVase(H, sx * 6.5, -27.4, 0, .35); hosVase(H, sx * 9.6, -30.6, 0, .35); }
    for (const sx of [-1, 1]) hosHymnBoard(H, sx * 10.95, 2.4, -26.5, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, 0, 6.6, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 4.7, 5.4, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 4.7, 5.4, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-10.2, 4.6], [10.2, 4.6], [-10.2, -9], [10.2, -9]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (let k = 0; k < 4; k++) hosChair(H, -9.8 + k * .55, -22.6, 0, k);
    // ---- doves: a flock in the courtyard, more in the rafters that burst out of the door when the police come in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.2], [0, ZF]);
  },
};

export { churchLevel };
