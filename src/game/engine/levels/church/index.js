import '../shahbag/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, irand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { ctex, dhakaMats, stdc } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkHitDecal, brkReset, hosAim, hosCandleStand, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosHymnBoard, hosMats, hosPew, hosPipe, hosRail, hosSconce, hosSpeaker, hosStandFan, hosTick, hosVase, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';

/* ---- রথ, level ১২: a hostage crisis in an old church in Dhaka. The gang has taken the compound; worshippers and staff are held
   in the pews. Stage one is the courtyard, stage two the nave (the doors go in, the world slows, the doves burst out), stage three
   the boss, বিচ্ছু, with a hostage held in front of him by the vestry door. Rebuilt 2026-12-27 after Saimon's photo as a tall Gothic
   nave: clustered columns, pointed arches, a clerestory and a ribbed vault, the rood on the chancel arch and a mural above it. The church has two floors: galleries over both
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
        civ0: 6, hostages: [[8.3, -22, Math.PI, 'up'], [10.3, -23.3, -Math.PI / 2, 'kneel']], shield: 0,
        lines: [['বিচ্ছু', 'থাম! আর এক পা এগোলেই এর খুলি উড়িয়ে দেব!', 3.6], ['কন্ট্রোল রুম', 'ওর মাথা দেখা যাচ্ছে। নিখুঁত গুলি চাই, জিম্মির গায়ে যেন না লাগে!', 4]],
        clearLine: 'বিচ্ছু শেষ! বাকি জিম্মিদের মুক্ত করুন।' },
    ],
  },
  impact: (hit, dir, w, src) => { brkHitDecal(hit, dir, w, src); hosChips(hit, dir, w); },
  tick: dt => { hosTick(dt); hosYardDoves(dt, 0, 21, 6, 11, 11, 17); },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  // ---- helpers for the Gothic hall (Saimon's photo, 2026-12-27) ----
  // points of a pointed (two-centred) arch from (-hw, y0) up to the apex (0, y0 + h) and down to (hw, y0)
  archPts(hw, y0, h, n = 12) {
    const R = (h * h + hw * hw) / (2 * hw), cx = R - hw, aEnd = Math.atan2(h, -cx), out = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI + (aEnd - Math.PI) * i / n; out.push([cx + R * Math.cos(a), y0 + R * Math.sin(a)]); }
    for (let i = n - 1; i >= 0; i--) out.push([-out[i][0], out[i][1]]);
    return out;
  },
  // height of that arch at x (|x| <= hw)
  archY(hw, y0, h, x) { const R = (h * h + hw * hw) / (2 * hw), cx = R - hw, ax = Math.abs(x); return y0 + Math.sqrt(Math.max(0, R * R - (-ax - cx) ** 2)); },
  // a flat wall with its outline (and any window holes) cut out, extruded to its thickness, centred on z = 0
  wallGeo(pts, holes, depth = .5) {
    const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    for (const hp of holes || []) sh.holes.push(new THREE.Path(hp.map(p => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2); return g;
  },
  // the stone webbing of the vault: one curved sheet of the pointed arch's section from z0 to z1 (UVs in metres)
  vaultGeo(hw, y0, h, z0, z1) {
    const P = this.archPts(hw, y0, h, 16), pos = [], uv = [], idx = [], sv = [0];
    for (let i = 1; i < P.length; i++) sv.push(sv[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    for (let i = 0; i < P.length; i++) for (const z of [z0, z1]) { pos.push(P[i][0], P[i][1], z); uv.push(sv[i], z); }
    for (let i = 0; i < P.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  },
  // the rebuilt church's own materials: sandstone blocks, stone flags, herringbone oak, dark marble shafts, the mural, red and gold
  rothaMats() {
    const ashlar = (base, lo, hi) => tex(256, (g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s); const rows = 4, rh = s / rows;
      for (let r = 0; r < rows; r++) { const off = r % 2 ? s / 4 : 0; for (let k = -1; k < 2; k++) { const v = irand(lo, hi); g.fillStyle = `rgb(${v},${v - 16},${v - 46})`; g.fillRect(off + k * s / 2 + 2, r * rh + 2, s / 2 - 4, rh - 4); } }
      stains(g, s, 16, '110,90,60', .03, .08, 8, 40); grain(g, s, 10);
    }, 2.4);
    const flags = tex(256, (g, s) => { g.fillStyle = '#6f6656'; g.fillRect(0, 0, s, s); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = irand(150, 178); g.fillStyle = `rgb(${v},${v - 6},${v - 20})`; g.fillRect(i * 64 + 2 + (j % 2) * 16, j * 64 + 2, 60, 60); } stains(g, s, 12, '80,70,55', .03, .07, 6, 30); grain(g, s, 8); }, 2.2);
    const herring = tex(256, (g, s) => {
      g.fillStyle = '#3e2615'; g.fillRect(0, 0, s, s); const cw = 64, st = 18;
      for (let c = 0; c < s / cw; c++) for (let y = -cw; y < s + cw; y += st) {
        const up = c % 2 === 0, x0 = c * cw, ya = y + (up ? 0 : cw), yb = y + (up ? cw : 0);
        g.fillStyle = `rgb(${irand(150, 180)},${irand(98, 122)},${irand(56, 74)})`; g.beginPath(); g.moveTo(x0 + 1, ya); g.lineTo(x0 + cw - 1, yb); g.lineTo(x0 + cw - 1, yb + st - 3); g.lineTo(x0 + 1, ya + st - 3); g.fill();
      }
      grain(g, s, 12);
    }, 1.4);
    // the mural over the chancel arch: a painted sky, a robed figure with a halo in a golden almond of light, two angels and saints
    const mural = ctex(512, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a3566'); gr.addColorStop(.55, '#34689a'); gr.addColorStop(1, '#bfa060'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,224,140,.9)'; for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(irand(10, w - 10), irand(10, h * .45), irand(1, 3), 0, 7); g.fill(); }
      const robed = (x, y, s, robe, mantle, kneel) => {
        g.fillStyle = 'rgba(240,200,90,.95)'; g.beginPath(); g.arc(x, y - 58 * s, 17 * s, 0, 7); g.fill();
        g.fillStyle = robe; g.beginPath(); g.moveTo(x - 14 * s, y - 40 * s); g.lineTo(x + 14 * s, y - 40 * s); g.lineTo(x + 26 * s, y + (kneel ? 10 : 40) * s); g.lineTo(x - 26 * s, y + (kneel ? 10 : 40) * s); g.fill();
        g.fillStyle = mantle; g.beginPath(); g.moveTo(x - 15 * s, y - 40 * s); g.lineTo(x - 2 * s, y - 40 * s); g.lineTo(x + 8 * s, y + (kneel ? 6 : 36) * s); g.lineTo(x - 24 * s, y + (kneel ? 8 : 38) * s); g.fill();
        g.fillStyle = '#e2c29a'; g.beginPath(); g.arc(x, y - 55 * s, 10 * s, 0, 7); g.fill();
      };
      g.fillStyle = 'rgba(255,214,120,.5)'; g.beginPath(); g.ellipse(w / 2, h * .52, 78, 150, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,230,160,.9)'; g.lineWidth = 4; g.stroke();
      robed(w / 2, h * .55, 2.1, '#f1e6cf', '#b3302a');
      g.strokeStyle = '#e2c29a'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2 - 28, h * .55 - 70); g.lineTo(w / 2 - 66, h * .55 - 100); g.moveTo(w / 2 + 28, h * .55 - 70); g.lineTo(w / 2 + 66, h * .55 - 100); g.stroke();
      for (const sx of [-1, 1]) {
        robed(w / 2 + sx * 150, h * .5, 1.2, '#f4efe6', '#d9c27a', true); // angels, with wings
        g.fillStyle = 'rgba(250,246,236,.85)'; g.beginPath(); g.ellipse(w / 2 + sx * 172, h * .44, 18, 46, sx * .5, 0, 7); g.fill();
        robed(w / 2 + sx * 205, h * .78, 1.3, sx > 0 ? '#2f6b3b' : '#2a4f9c', sx > 0 ? '#a3262a' : '#e9e3d4');
        robed(w / 2 + sx * 95, h * .84, 1.1, sx > 0 ? '#7a3f8c' : '#9b5a22', '#e9e3d4');
      }
      g.strokeStyle = '#d6b45c'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); g.strokeStyle = '#7a1c1c'; g.lineWidth = 4; g.strokeRect(18, 18, w - 36, h - 36);
    });
    mural.wrapS = mural.wrapT = THREE.ClampToEdgeWrapping;
    // a painted panel for the gilded niche of the altar backdrop: a halo of gold rays on deep blue
    const icon = ctex(128, 256, (g, w, h) => { g.fillStyle = '#16305e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(240,200,90,.8)'; g.lineWidth = 2; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 110 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * 58, 110 + Math.sin(a) * 58); g.stroke(); } g.fillStyle = '#e9c45a'; g.beginPath(); g.arc(64, 110, 13, 0, 7); g.fill(); g.strokeStyle = '#d6b45c'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
    return {
      stone: std(ashlar('#ad9a76', 196, 216), { roughness: .85 }), stoneD: std(ashlar('#9c8a68', 182, 200), { roughness: .85 }),
      vault: std(ashlar('#b5a27e', 204, 222), { roughness: .9, side: THREE.DoubleSide }), flags: std(flags, { roughness: .6 }), herring: std(herring, { roughness: .55 }),
      shaft: stdc(0x4a3a35, { roughness: .22, metalness: .1 }), mural: new THREE.MeshStandardMaterial({ map: mural, roughness: .85, side: THREE.DoubleSide }),
      icon: new THREE.MeshStandardMaterial({ map: icon, roughness: .6 }), velvet: stdc(0x8e1a20, { roughness: .95 }),
      robeBlue: stdc(0x2a4f9c, { roughness: .8 }), robeRed: stdc(0xa3262a, { roughness: .8 }), robeGreen: stdc(0x2f6b3b, { roughness: .8 }), veil: stdc(0xf1ece0, { roughness: .85 }),
    };
  },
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
    // ---- the church, rebuilt after Saimon's photo: a tall Gothic nave. The outer walls (x ±11.25) close the aisles, 9 m high, with the
    // galleries over them; between the arcades (x ±5.1) the nave rises on pointed arches and clustered columns to a clerestory of
    // stained glass and a ribbed stone vault 18.5 m up. The chancel arch (z -25.7) carries a carved beam with the gilded rood and a
    // painted mural above it; the altar stands beyond, before a red-and-gold backdrop ----
    const WX = 11.25, ZF = 6, ZB = -32, HT = 9, WINZ = [-1, -7, -13, -19, -25.5];
    const AX = 5.1, CW = 13, RT = 14.6, VH = 5.5, VAP = CW + VH, ZC = -25.7, ZBI = ZB + .25, RM = this._rm || (this._rm = this.rothaMats());
    const COLZ = [3.2, -3, -9, -15, -21];
    // floors: stone flags, oak boards under the pews, the herringbone aisle down the middle
    put(tplane(22, 38), RM.flags, 0, .013, -13, -Math.PI / 2);
    for (const sx of [-1, 1]) put(tplane(3.55, ZF - ZC), H.woodLight, sx * 3.325, .015, (ZF + ZC) / 2, -Math.PI / 2);
    put(tplane(3.1, ZF - ZC), RM.herring, 0, .016, (ZF + ZC) / 2, -Math.PI / 2);
    // front wall with the doorway; above the aisles' height it carries on across the nave and up into the gable
    box(-6.375, ZF, 9.25, .5, HT, RM.stone); box(6.375, ZF, 9.25, .5, HT, RM.stone); box(0, ZF, 3.5, .5, HT - 4.2, RM.stone, 4.2);
    box(0, ZF, 10.7, .5, CW - HT, RM.stone, HT);
    // the outer walls of the aisles: two rows of arched windows, one under the galleries and one above them; the vestry doorway in the east wall
    const LOW = 1.2, W1 = 3.6, B2 = 5.6, W2 = 7.8, VZ0 = -23.6, VZ1 = -21.4;
    for (const sx of [-1, 1]) {
      if (sx < 0) box(-WX, -13, .5, 38.5, LOW, RM.stone);
      else { box(WX, (ZB - .25 + VZ0) / 2, .5, VZ0 - ZB + .25, LOW, RM.stone); box(WX, (VZ1 + ZF + .25) / 2, .5, ZF + .25 - VZ1, LOW, RM.stone); }
      box(sx * WX, -13, .5, 38.5, B2 - W1, RM.stone, W1); box(sx * WX, -13, .5, 38.5, HT - W2, RM.stone, W2);
      const edges = [ZB - .25]; for (const wz of WINZ) edges.push(wz - .7, wz + .7); edges.push(ZF + .25);
      for (let k = 0; k < edges.length; k += 2) {
        const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 < .05) continue;
        for (const [y0, y1] of [[LOW, W1], [B2, W2]]) {
          if (sx > 0 && y0 === LOW && z0 < VZ0 && z1 > VZ1) { box(WX, (z0 + VZ0) / 2, .5, VZ0 - z0, y1 - y0, RM.stone, y0); box(WX, (VZ1 + z1) / 2, .5, z1 - VZ1, y1 - y0, RM.stone, y0); box(WX, -22.5, .5, VZ1 - VZ0, y1 - 2.4, RM.stone, 2.4); }
          else box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, y1 - y0, RM.stone, y0);
        }
      }
      for (const wz of WINZ) for (const [yc, hh, top] of [[(LOW + W1) / 2, W1 - LOW, W1], [(B2 + W2) / 2, W2 - B2, W2]]) {
        const pn = addPane(level, new THREE.PlaneGeometry(1.4, hh), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.stained[Math.abs(Math.round(wz * 7 + sx * 3 + top)) % 4];
        const ar = new THREE.Group(); for (const s2 of [-1, 1]) { const b = Mesh(boxGeo(.08, .9, .1), RM.stoneD, s2 * .36, .3, 0); b.rotation.z = -s2 * .9; ar.add(b); }
        ar.position.set(sx * (WX - .27), top, wz); ar.rotation.y = Math.PI / 2; bake(ar); // a pointed hood over each window
      }
      for (const wz of WINZ) for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), LOW + .04, wz + ss * .3), used: null });
    }
    // the back wall: behind the altar (|x| < 4.85) it never takes a mark, and it rises with the nave into the gable
    for (const sx of [-1, 1]) box(sx * 8.05, ZB, 6.4, .5, HT, RM.stone);
    box(0, ZB, 9.7, .5, CW, RM.stone).nomark = true;
    // the vestry door in the east wall near the front, a small room behind it
    {
      put(boxGeo(.52, 2.4, 2.2), H.door, WX + .02, 1.2, -22.5); // the doorway itself, drawn dark beyond
      box(14.25, -27.75, 6, .4, 3.2, H.plasterBlue); box(14.25, -17.25, 6, .4, 3.2, H.plasterBlue); box(17.25, -22.5, .4, 10.9, 3.2, H.plasterBlue); put(boxGeo(6.4, .2, 11), M.roofTin, 14.3, 3.3, -22.5); }
    // the aisles' ceiling at 9 m over the galleries, its beams; the nave goes on up
    for (const sx of [-1, 1]) {
      solid(sx * 8.3, -13, 5.9, 38.5, .4, HT, 'roof'); put(tplane(5.9, 38), H.woodLight, sx * 8.3, HT - .02, -13, Math.PI / 2);
      for (let z = 5; z > ZB; z -= 3) put(boxGeo(5.9, .3, .26), H.beam, sx * 8.3, HT - .18, z);
    }
    // ---- the arcades: clustered columns with carved capitals, pointed arches springing from them, the clerestory wall above with one
    // tall lancet of stained glass in each bay; the vaulting shafts run on up to the vault ----
    const column = (x, z, sx) => {
      put(boxGeo(.95, .4, .95), RM.stoneD, x, .2, z); put(new THREE.CylinderGeometry(.46, .5, .3, 8), RM.stone, x, .55, z);
      put(new THREE.CylinderGeometry(.27, .27, 4.3, 12), RM.stone, x, 2.85, z);
      for (const [dx, dz] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) put(new THREE.CylinderGeometry(.085, .085, 4.3, 8), RM.shaft, x + dx, 2.85, z + dz);
      put(new THREE.TorusGeometry(.34, .05, 6, 16), RM.stone, x, 4.98, z, Math.PI / 2);
      put(new THREE.CylinderGeometry(.52, .34, .36, 12), RM.stone, x, 5.2, z); put(boxGeo(1.02, .12, 1.02), RM.stoneD, x, 5.44, z);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; put(new THREE.SphereGeometry(.09, 6, 5), RM.stone, x + Math.cos(a) * .42, 5.18, z + Math.sin(a) * .42); } // carved leaves
      put(new THREE.CylinderGeometry(.1, .1, CW - 5.5, 8), RM.shaft, x - sx * .32, 5.5 + (CW - 5.5) / 2, z);
      put(new THREE.CylinderGeometry(.24, .12, .3, 10), RM.stone, x - sx * .32, CW - .1, z);
      solid(x, z, .6, .6, CW, 0, 'wall').mat = RM.stone;
    };
    const SPR = 5.5, APX = 8.7;
    for (const sx of [-1, 1]) {
      for (const z of COLZ.concat([ZC])) column(sx * AX, z, sx);
      // the arcade wall, bay by bay: the arch, the wall above it and the clerestory lancet cut through it (local x runs along z)
      const bays = [[ZF - .25, 3.2, false]].concat(COLZ.map((z, i) => [z, COLZ[i + 1] ?? ZC, true]));
      for (const [zA, zB, arch] of bays) {
        const zc = (zA + zB) / 2, hw = (zA - zB - .7) / 2;
        let pts;
        if (arch) { pts = [[zB, SPR]]; for (const [x, y] of this.archPts(hw, SPR, APX - SPR)) pts.push([zc + x, y]); pts.push([zA, SPR], [zA, CW], [zB, CW]); }
        else pts = [[zB, APX], [zA, APX], [zA, CW], [zB, CW]];
        const wh = Math.min(.8, hw * .4), hole = [[zc - wh, 10.1]].concat(this.archPts(wh, 11.9, .75, 6).map(([x, y]) => [zc + x, y])).concat([[zc + wh, 10.1]]);
        const m = new THREE.Mesh(this.wallGeo(pts, [hole]), RM.stone); m.position.set(sx * AX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        const pn = addPane(level, new THREE.PlaneGeometry(wh * 2, 2.6), V(sx * AX, 11.3, zc), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.stained[Math.abs(Math.round(zc * 3 + sx)) % 4];
      }
      solid(sx * AX, (ZF + ZC) / 2, .5, ZF - ZC, CW - APX, APX, 'wall').mat = RM.stone; // the wall over the arches (the arch stones themselves take no bullets)
      // the chancel's side walls: one arch through to the side chapel, solid above it up to the vault
      { const zA = ZC - .25, zB = ZBI, zc = -28.85, hw = 2.55; const pts = [[zB, 0], [zc - hw, 0], [zc - hw, 2.6]];
        for (const [x, y] of this.archPts(hw, 2.6, 3.2)) pts.push([zc + x, y]); pts.push([zc + hw, 2.6], [zc + hw, 0], [zA, 0], [zA, CW], [zB, CW]);
        const m = new THREE.Mesh(this.wallGeo(pts), RM.stone); m.position.set(sx * AX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        solid(sx * AX, (zA + zc + hw) / 2, .5, zA - zc - hw, CW, 0, 'wall').mat = RM.stone; solid(sx * AX, (zB + zc - hw) / 2, .5, zc - hw - zB, CW, 0, 'wall').mat = RM.stone;
        solid(sx * AX, zc, .5, hw * 2, CW - 5.8, 5.8, 'wall').mat = RM.stone; }
    }
    // ---- the chancel arch: a tall pointed arch over the chancel, smaller arches into the side chapels; the mural fills the wall above ----
    { const pts = [[-4.85, 0], [-4.2, 0], [-4.2, 5.0]]; for (const [x, y] of this.archPts(4.2, 5.0, 5.3, 16)) pts.push([x, y]); pts.push([4.2, 5.0], [4.2, 0], [4.85, 0], [4.85, CW]);
      for (const [x, y] of this.archPts(4.85, CW, VH, 16).reverse().slice(1, -1)) pts.push([x, y]);
      const m = new THREE.Mesh(this.wallGeo(pts), RM.stone); m.position.set(0, 0, ZC); bake(m);
      for (const sx of [-1, 1]) solid(sx * 4.525, ZC, .65, .5, CW, 0, 'wall').mat = RM.stone;
      solid(0, ZC, 8.4, .5, VAP - 10.3, 10.3, 'wall').nomark = true; // behind the mural: never marked
      // the mural: painted on the wall over the arch, up into the point of the vault
      const mp = [[-4.6, 10.9], [4.6, 10.9]]; for (const [x, y] of this.archPts(4.6, CW, VH - .35, 16).reverse()) mp.push([x, y]);
      const mg = new THREE.ShapeGeometry(new THREE.Shape(mp.map(p => new THREE.Vector2(p[0], p[1])))), uv = mg.attributes.uv, top = VAP - .35;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 4.6) / 9.2, (uv.getY(i) - 10.9) / (top - 10.9));
      const mm = new THREE.Mesh(mg, RM.mural); mm.position.set(0, 0, ZC + .26); bake(mm);
      for (const sx of [-1, 1]) {
        const sp = [[5.35, 0], [6.5, 0], [6.5, 2.4]]; for (const [x, y] of this.archPts(1.8, 2.4, 3.0)) sp.push([8.3 + x, y]); sp.push([10.1, 2.4], [10.1, 0], [11.25, 0], [11.25, HT], [5.35, HT]);
        const g2 = this.wallGeo(sp.map(([x, y]) => [x * sx, y])); const m2 = new THREE.Mesh(g2, RM.stone); m2.position.set(0, 0, ZC); bake(m2);
        solid(sx * 5.925, ZC, 1.15, .5, HT, 0, 'wall').mat = RM.stone; solid(sx * 10.675, ZC, 1.15, .5, HT, 0, 'wall').mat = RM.stone; solid(sx * 8.3, ZC, 3.6, .5, HT - 5.4, 5.4, 'wall').mat = RM.stone;
      }
    }
    // ---- the vault: stone webbing, transverse and diagonal ribs, a ridge rib and gilded bosses where they meet ----
    { put(this.vaultGeo(4.85, CW, VH, ZF - .26, ZBI), RM.vault, 0, 0, 0);
      const rib = pts => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 2), .11, 6), RM.stoneD, 0, 0, 0);
      const bounds = [ZF - .26, 3.2, -3, -9, -15, -21, ZC, ZBI];
      for (const z of bounds.slice(1, -1)) rib(this.archPts(4.85, CW, VH, 14).map(([x, y]) => V(x, y - .06, z)));
      for (let i = 0; i < bounds.length - 1; i++) {
        const zA = bounds[i], zB = bounds[i + 1];
        for (const s of [-1, 1]) { const P = []; for (let k = 0; k <= 16; k++) { const t = k / 16, x = s * (-4.85 + 9.7 * t); P.push(V(x, this.archY(4.85, CW, VH, x) - .08, zA + (zB - zA) * t)); } rib(P); }
        put(new THREE.SphereGeometry(.24, 12, 10), H.gold, 0, VAP - .2, (zA + zB) / 2);
      }
      rib([V(0, VAP - .1, ZF - .26), V(0, VAP - .1, (ZF + ZBI) / 2), V(0, VAP - .1, ZBI)]);
      // the vault's end walls inside, front and back, and the roof over it all (the solid stops bullets fired up into the vault)
      const cap = this.archPts(4.85, CW, VH, 16), cg = new THREE.ShapeGeometry(new THREE.Shape(cap.map(p => new THREE.Vector2(p[0], p[1]))));
      put(cg, RM.vault, 0, 0, ZF - .27); put(cg.clone(), RM.vault, 0, 0, ZBI + .01);
      solid(0, -13, 10.7, 38.5, .4, VAP, 'roof');
      for (const [z, L] of [[-3, 26], [-17, 24]]) { const l = new THREE.PointLight(0xffe2b8, L, 24, 1.4); l.position.set(0, 13.5, z); level.add(l); } // lamps hidden high in the nave
    }
    // ---- outside: lean-to roofs over the aisles, a steep pitched roof over the nave with stone gables, the bell tower over the porch ----
    for (const sx of [-1, 1]) {
      put(boxGeo(6.4, .22, 39.2), H.redFloor, sx * 8.45, 9.62, -13, 0, 0, -sx * .128);
      const ls = new THREE.Shape([new THREE.Vector2(5.35 * sx, HT), new THREE.Vector2(11.5 * sx, HT), new THREE.Vector2(5.35 * sx, 10.05)]);
      put(new THREE.ShapeGeometry(ls), RM.stone, 0, 0, ZF + .26); put(new THREE.ShapeGeometry(ls), RM.stone, 0, 0, ZB - .26, 0, Math.PI, 0);
      put(boxGeo(9.1, .26, 39.4), H.redFloor, sx * 2.825, 18.1, -13, 0, 0, -sx * Math.atan2(7, 5.65));
      box(sx * AX, -13, .5, 38.5, RT - CW, RM.stone, CW); // the clerestory walls carry on up to the roof, clear of the vault
    }
    box(0, ZF, 10.7, .5, RT - CW, RM.stone, CW); box(0, ZB, 10.7, .5, RT - CW, RM.stone, CW);
    { const sh = new THREE.Shape([new THREE.Vector2(-5.6, RT), new THREE.Vector2(5.6, RT), new THREE.Vector2(0, RT + 7)]); put(new THREE.ShapeGeometry(sh), RM.stone, 0, 0, ZF + .26); put(new THREE.ShapeGeometry(sh), RM.stone, 0, 0, ZB - .26, 0, Math.PI, 0); }
    for (const sx of [-1, 1]) put(boxGeo(.5, 1.6, .5), RM.stoneD, sx * 5.4, RT + .8, ZF + .3);
    // the porch and the bell tower standing over it, its spire and the cross at the top (out of reach of the fight)
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), RM.stone, sx * 2.6, 2.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = RM.stone; }
    put(boxGeo(6.6, .35, 3.6), RM.stoneD, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.5), used: null });
    { const TY = 4.75, TH = 18; put(boxGeo(4.4, TH, 3.4), RM.stone, 0, TY + TH / 2, 7.9);
      for (const z of [9.62]) { put(boxGeo(1.1, 2.6, .1), H.blackP, 0, TY + TH - 3.2, z); const a = new THREE.Group(); for (const s2 of [-1, 1]) { const b = Mesh(boxGeo(.1, .9, .12), RM.stoneD, s2 * .36, .25, 0); b.rotation.z = -s2 * .9; a.add(b); } a.position.set(0, TY + TH - 1.9, z); bake(a); }
      put(new THREE.TorusGeometry(.6, .1, 8, 20), H.blackP, 0, TY + 9, 9.62); put(new THREE.CircleGeometry(.55, 20), H.white, 0, TY + 9, 9.61);
      put(new THREE.ConeGeometry(2.6, 6.5, 8), H.redFloor, 0, TY + TH + 3.25, 7.9, 0, Math.PI / 8, 0);
      for (const [dx, dz] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) put(new THREE.ConeGeometry(.25, 1.6, 6), RM.stoneD, dx, TY + TH + .8, 7.9 + dz);
      put(boxGeo(.14, 1.3, .14), H.whiteWash, 0, TY + TH + 7.1, 7.9); put(boxGeo(.7, .14, .14), H.whiteWash, 0, TY + TH + 7.3, 7.9);
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) PIGEON.perches.push({ p: V(sx * (1.2 + k * .35), TY + TH + .02, 9.62), used: null }); }
    // ---- inside: the sanctuary at the north end, a rail in front of it; the altar and the rood are never touched ----
    put(boxGeo(21.8, .35, 6.3), H.marble, 0, .175, -29); solid(0, -29, 21.8, 6.3, .35, 0, 'wall').nomark = true;
    { const g = new THREE.Group(); g.add(Mesh(boxGeo(3.2, 1.0, 1.1), H.marble, 0, .5, 0)); g.add(Mesh(boxGeo(3.4, .04, 1.3), H.cloth, 0, 1.02, 0)); g.add(Mesh(boxGeo(3.42, .5, .02), H.cloth, 0, .78, .66)); g.position.set(0, .35, -29.6); bake(g); solid(0, -29.6, 3.4, 1.3, 1.37, 0, 'wall').nomark = true; }
    // ---- the rood on the chancel arch: a carved oak beam on a shallow arc, the gilded crucifix rising from its middle with a carved
    // figure of Jesus, and Mary and John standing on the beam either side. Like the altar, none of it has collision, and the walls
    // behind it (the back wall, the mural) take no marks, so it is never damaged ----
    { const g = new THREE.Group(), G = H.gold, C = H.carved;
      const beam = new THREE.CatmullRomCurve3([V(-4.2, 5.05, 0), V(-2.4, 5.85, 0), V(0, 6.12, 0), V(2.4, 5.85, 0), V(4.2, 5.05, 0)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(beam, 40, .17, 8), H.woodDark));
      for (let k = 1; k < 8; k++) { const p = beam.getPoint(k / 8); g.add(Mesh(new THREE.TorusGeometry(.13, .028, 6, 14), G, p.x, p.y - .32, 0)); g.add(Mesh(boxGeo(.04, .2, .04), G, p.x, p.y - .12, 0)); }
      g.add(Mesh(boxGeo(.55, .3, .34), G, 0, 6.35, 0));
      g.add(Mesh(boxGeo(.2, 3.1, .12), G, 0, 8.0, 0)); g.add(Mesh(boxGeo(1.95, .2, .12), G, 0, 8.75, 0));
      g.add(Mesh(new THREE.TorusGeometry(.36, .04, 6, 20), G, 0, 8.75, -.02));
      for (const [x, y] of [[0, 9.66], [-.11, 9.53], [.11, 9.53], [-1.08, 8.75], [-.96, 8.86], [-.96, 8.64], [1.08, 8.75], [.96, 8.86], [.96, 8.64]]) g.add(Mesh(new THREE.SphereGeometry(.1, 10, 8), G, x, y, 0)); // trefoil ends
      // the figure: arms along the crossbar, the head bowed to one side, in pale carved wood
      const f = new THREE.Group(); g.add(f); f.position.set(0, 8.75, .08); f.scale.setScalar(1.35);
      const limb = (a, b, r0, r1, m) => { const d = b.clone().sub(a), L = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 10), m); c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); f.add(c); };
      const z = .05;
      for (const sx of [-1, 1]) { limb(V(sx * .1, -.3, z), V(sx * .6, -.03, z), .042, .03, C); f.add(Mesh(new THREE.SphereGeometry(.034, 8, 6), C, sx * .61, -.02, z)); }
      { const t = new THREE.Mesh(new THREE.CylinderGeometry(.115, .085, .44, 12), C); t.position.set(0, -.5, z); f.add(t); }
      f.add(Mesh(new THREE.SphereGeometry(.1, 12, 10), C, 0, -.3, z - .005));
      const hd = new THREE.Group(); hd.position.set(.015, -.16, z + .02); hd.rotation.set(.35, 0, -.22); f.add(hd);
      hd.add(Mesh(new THREE.SphereGeometry(.082, 14, 12), C, 0, 0, 0)); hd.add(Mesh(new THREE.TorusGeometry(.083, .013, 6, 18), H.woodDark, 0, .045, 0, Math.PI / 2 - .2));
      hd.add(Mesh(new THREE.ConeGeometry(.06, .09, 10), C, 0, -.075, .01, Math.PI)); hd.add(Mesh(new THREE.TorusGeometry(.15, .018, 6, 24), G, 0, .02, -.08));
      { const lc = new THREE.Mesh(new THREE.CylinderGeometry(.1, .125, .17, 12), H.cloth); lc.position.set(0, -.78, z); f.add(lc); }
      for (const sx of [-1, 1]) limb(V(sx * .05, -.84, z), V(sx * .012, -1.42, z + .01), .045, .03, C);
      f.add(Mesh(boxGeo(.09, .05, .07), C, 0, -1.46, z + .03));
      // Mary (blue mantle, white veil) and John (red robe, green mantle), hands together, standing on the beam
      for (const [x, robe, mantle, veil] of [[-1.75, RM.veil, RM.robeBlue, true], [1.75, RM.robeRed, RM.robeGreen, false]]) {
        const y0 = beam.getPoint(.5 + x / 8.4).y + .15, p = new THREE.Group(); p.position.set(x, y0, 0); p.rotation.y = -Math.sign(x) * .35; g.add(p);
        p.add(Mesh(new THREE.CylinderGeometry(.13, .27, 1.22, 14), robe, 0, .61, 0));
        p.add(Mesh(new THREE.CylinderGeometry(.16, .3, 1.0, 14, 1, true, Math.PI * .15, Math.PI * 1.7), mantle, 0, .62, -.02));
        p.add(Mesh(new THREE.SphereGeometry(.12, 12, 10), C, 0, 1.36, 0));
        p.add(Mesh(new THREE.SphereGeometry(.135, 12, 10, 0, Math.PI * 2, 0, Math.PI * .62), veil ? RM.veil : mantle, 0, 1.38, -.02));
        p.add(Mesh(new THREE.SphereGeometry(.05, 8, 6), C, 0, 1.0, .19)); p.add(Mesh(new THREE.TorusGeometry(.2, .02, 6, 24), G, 0, 1.42, -.1));
      }
      g.position.set(0, 0, ZC + .5); bake(g); }
    // ---- the altar backdrop: red hangings in a gilded frame of posts and pinnacles, a painted panel in a pointed niche in the middle ----
    { const g = new THREE.Group(), G = H.gold, zf = .06;
      g.add(Mesh(boxGeo(6.2, 4.5, .06), RM.velvet, 0, 3.8, zf));
      for (const y of [1.52, 6.08]) g.add(Mesh(boxGeo(6.5, .16, .12), G, 0, y, zf + .03));
      for (const x of [-3.18, -1.1, 1.1, 3.18]) { g.add(Mesh(boxGeo(.16, 4.7, .14), G, x, 3.8, zf + .04)); g.add(Mesh(new THREE.ConeGeometry(.11, .6, 6), G, x, 6.5, zf + .04)); }
      g.add(Mesh(boxGeo(1.6, 2.6, .05), RM.icon, 0, 3.6, zf + .05));
      for (const s2 of [-1, 1]) { const b = Mesh(boxGeo(.12, 1.25, .1), G, s2 * .45, 5.25, zf + .08); b.rotation.z = -s2 * .78; g.add(b); g.add(Mesh(boxGeo(.12, 2.6, .1), G, s2 * .86, 3.6, zf + .08)); }
      g.add(Mesh(new THREE.ConeGeometry(.12, .7, 6), G, 0, 6.05, zf + .08));
      for (const s2 of [-1, 1]) g.add(Mesh(boxGeo(1.3, 5.6, .05), RM.velvet, s2 * 4.05, 3.4, zf));
      g.position.set(0, 0, ZBI); bake(g); }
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
    for (const z of [-1, -10, -19]) hosChandelier(H, 0, 7.4, z, 1.1, 14, VAP - 7.4 - .45); // hung on long chains from the vault
    for (const z of [-2.5, -15]) for (const x of [-7.8, 7.8]) hosFan(H, x, 7.6, z, 9 + R() * 4, 1.2);
    for (const sx of [-1, 1]) for (const z of COLZ) hosSconce(H, sx * 4.6, 3.3, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16, 1.8]) hosSconce(H, sx * 10.83, 3.0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) { hosCandleStand(H, sx * 2.4, -27.2, 1.55, .35); hosCandleStand(H, sx * 4.2, -27.2, 1.4, .35); hosCandleStand(H, sx * 10.3, -24.9, 1.6); hosVase(H, sx * 6.5, -27.4, 0, .35); hosVase(H, sx * 9.6, -30.6, 0, .35); }
    for (const sx of [-1, 1]) hosHymnBoard(H, sx * 10.95, 2.4, -26.5, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, 0, 10.4, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 4.55, 4.3, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 4.55, 4.3, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-10.2, 4.6], [10.2, 4.6], [-10.2, -9], [10.2, -9]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (let k = 0; k < 4; k++) hosChair(H, -9.8 + k * .55, -22.6, 0, k);
    // ---- doves: a flock in the courtyard, more in the rafters that burst out of the door when the police come in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.2], [0, ZF]);
  },
};

export { churchLevel };
