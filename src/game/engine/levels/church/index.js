import '../shahbag/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, irand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { bake, box, buckets, floorPlanes, level, Mesh, pickR, put, seeded, solid, solids, tplane } from '../builder.js';
import { ctex, dhakaMats, stdc } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkProp, brkHitDecal, brkReset, hosAim, hosCandleStand, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosHymnBoard, hosMats, hosPew, hosPipe, hosRail, hosSconce, hosSpeaker, hosStandFan, hosTick, hosVase, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';







/* ---- রথ, level ১২: a hostage crisis in an old church in Dhaka. The gang has taken the compound; worshippers and staff are held
   in the pews. Stage one is the courtyard, stage two the nave (the doors go in, the world slows, the doves burst out), stage three
   the boss, বিচ্ছু, with a hostage held in front of him by the vestry door. Inside, a tall Gothic nave of warm stone after Saimon's
   photo of 2026-12-27 (clustered columns, pointed arches, clerestory, ribbed vault, the rood and a mural); outside, after his
   photo of 2026-12-28, dark weathered stone with two openwork spires at the west front (he chose this pairing that day). The
   church has two floors: galleries over both aisles and a loft over the door, reached by stairs beside the door, where the gang
   posts gunmen behind breakable stone railings. Not point-symmetric: it is a mission, not a 4v4 map ---- */
const churchLevel = {
  name: 'রথ', sky: ['#454c56', '#a3a5a6'], fog: [0x9b9da0, 40, 190], sun: [0xe8e9ee, 2.3], hemi: [0xd6dae0, 0x564c40, 1.15], // a heavy grey sky, as in Saimon's photo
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
    const ashlar = (base, lo, hi, tg = 16, tb = 46) => tex(256, (g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s); const rows = 4, rh = s / rows;
      for (let r = 0; r < rows; r++) { const off = r % 2 ? s / 4 : 0; for (let k = -1; k < 2; k++) { const v = irand(lo, hi); g.fillStyle = `rgb(${v},${v - tg},${v - tb})`; g.fillRect(off + k * s / 2 + 2, r * rh + 2, s / 2 - 4, rh - 4); } }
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
    const mural = ctex(512, 640, (g, w, h) => {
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
      g.strokeStyle = '#7a1c1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(8, h - 8); g.lineTo(w - 8, h - 8); g.stroke(); // a painted red border along the foot of the mural
    });
    mural.wrapS = mural.wrapT = THREE.ClampToEdgeWrapping;
    // a painted panel for the gilded niche of the altar backdrop: a halo of gold rays on deep blue
    const icon = ctex(128, 256, (g, w, h) => { g.fillStyle = '#16305e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(240,200,90,.8)'; g.lineWidth = 2; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 110 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * 58, 110 + Math.sin(a) * 58); g.stroke(); } g.fillStyle = '#e9c45a'; g.beginPath(); g.arc(64, 110, 13, 0, 7); g.fill(); g.strokeStyle = '#d6b45c'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
    return {
      stone: std(ashlar('#8f8670', 168, 186, 10, 34), { roughness: .85 }), stoneD: std(ashlar('#7e7560', 150, 166, 10, 34), { roughness: .85 }),
      vault: std(ashlar('#b0905e', 200, 218, 34, 84), { roughness: .9, side: THREE.DoubleSide }), flags: std(flags, { roughness: .6 }), herring: std(herring, { roughness: .55 }),
      rib: new THREE.MeshStandardMaterial({ color: 0x5b4530, roughness: .72 }), // darker ribs that stand out against the webbing, as in Saimon's photo
      shaft: stdc(0x4a3a35, { roughness: .22, metalness: .1 }), mural: new THREE.MeshStandardMaterial({ map: mural, color: 0xc9b9a2, roughness: .85, side: THREE.DoubleSide }),
      icon: new THREE.MeshStandardMaterial({ map: icon, roughness: .6 }), velvet: stdc(0x8e1a20, { roughness: .95 }),
      slate: std(tex(256, (g, s) => { g.fillStyle = '#2f3338'; g.fillRect(0, 0, s, s); const rh = s / 8; for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const v = irand(62, 92); g.fillStyle = `rgb(${v - 6},${v},${v + 8})`; g.fillRect(k * s / 4 + (r % 2) * s / 8 + 2, r * rh + 2, s / 4 - 3, rh - 3); } grain(g, s, 10); }, 2), { roughness: .7 }),
      robeBlue: stdc(0x2a4f9c, { roughness: .8 }), robeRed: stdc(0xa3262a, { roughness: .8 }), robeGreen: stdc(0x2f6b3b, { roughness: .8 }), veil: stdc(0xf1ece0, { roughness: .85 }),
    };
  },
  // materials for the chapel of glass (Saimon's interior photo, 2026-12-28) and the dark stone front with its spires (his exterior photo)
  rothaMats3() {
    const ashlar = (base, lo, hi, tg, tb, tile = 2.4) => tex(256, (g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s); const rows = 4, rh = s / rows;
      for (let r = 0; r < rows; r++) { const off = r % 2 ? s / 4 : 0; for (let k = -1; k < 2; k++) { const v = irand(lo, hi); g.fillStyle = `rgb(${v},${v - tg},${v - tb})`; g.fillRect(off + k * s / 2 + 2, r * rh + 2, s / 2 - 4, rh - 4); } }
      stains(g, s, 26, '30,26,22', .04, .12, 8, 60); grain(g, s, 12);
    }, tile);
    // the stained glass: deep blue grounds, red borders, a column of medallions (circles and quatrefoils) in red, green, gold and
    // violet, all cut by black leading (no figures)
    const glassTex = k => ctex(128, 512, (g, w, h) => {
      const blues = ['#1b2f8f', '#16268a', '#22349b', '#1a2c7e'], reds = ['#b3261e', '#c0392b', '#a51f2d'], jew = ['#2d8a4e', '#e0a91c', '#7b2fa0', '#d9601c', '#3aa0c8', '#b3261e'];
      g.fillStyle = blues[k % 4]; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if ((x * 7 + y * 3 + k) % 5 === 0) { g.fillStyle = 'rgba(120,150,255,.25)'; g.fillRect(x, y, 8, 8); }
      g.fillStyle = reds[k % 3]; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
      for (let y = 0; y < h; y += 16) { g.fillStyle = jew[(y / 16 + k) % jew.length]; g.fillRect(2, y + 3, 6, 10); g.fillRect(w - 8, y + 3, 6, 10); }
      for (let i = 0; i < 5; i++) {
        const cy = 52 + i * 102, r = 40, quat = (i + k) % 2;
        g.fillStyle = reds[(i + k) % 3]; g.beginPath();
        if (quat) for (const [dx, dy] of [[0, -18], [18, 0], [0, 18], [-18, 0]]) { g.moveTo(64 + dx + 24, cy + dy); g.arc(64 + dx, cy + dy, 24, 0, 7); }
        else g.arc(64, cy, r, 0, 7);
        g.fill();
        for (let j = 0; j < 7; j++) { g.fillStyle = jew[(i * 3 + j + k) % jew.length]; g.beginPath(); g.arc(64 + Math.cos(j) * 16 * (j % 3), cy + Math.sin(j * 1.7) * 16 * (j % 2 + .4), 7 + (j % 3) * 2, 0, 7); g.fill(); }
        g.strokeStyle = '#e8c45a'; g.lineWidth = 3; g.beginPath(); g.arc(64, cy, r + 3, 0, 7); g.stroke();
      }
      g.strokeStyle = 'rgba(10,8,8,.85)'; g.lineWidth = 2;
      for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (const x of [10, w - 10]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    });
    const glassMat = k => { const t = glassTex(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.1, 1 / 4.4); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .8, roughness: .3, side: THREE.DoubleSide }); };
    // the rose window: rings of red and blue petals round a gold centre
    const roseT = ctex(512, 512, (g, w, h) => {
      const c = w / 2; g.fillStyle = '#16268a'; g.fillRect(0, 0, w, h);
      for (let ring = 0; ring < 4; ring++) { const n = 12 * (ring + 1), r0 = 40 + ring * 52, r1 = r0 + 50;
        for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283; g.fillStyle = ['#b3261e', '#1f4fa8', '#e0a91c', '#2d8a4e', '#7b2fa0'][(i + ring) % 5];
          g.beginPath(); g.arc(c, c, r1 - 4, a0 + .02, a1 - .02); g.arc(c, c, r0 + 4, a1 - .02, a0 + .02, true); g.fill(); } }
      g.fillStyle = '#e8c45a'; g.beginPath(); g.arc(c, c, 34, 0, 7); g.fill();
      g.strokeStyle = 'rgba(10,8,8,.9)'; g.lineWidth = 3; for (let r = 40; r < 256; r += 52) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
    });
    // the vault: deep blue, sown with gold stars
    const starT = tex(256, (g, s) => {
      g.fillStyle = '#18276e'; g.fillRect(0, 0, s, s); grain(g, s, 8);
      const star = (x, y, r) => { g.save(); g.translate(x, y); g.fillStyle = '#e4b850'; for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-r * .35, -r * .35, r * .7, r * .7); } g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.strokeStyle = '#e4b850'; g.lineWidth = 2; g.stroke(); g.restore(); };
      for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) star(x, y, (x + y) % 128 ? 16 : 20);
    }, 1.4);
    // the floor: cream stone with a diaper of grey lines and small red lozenges, the middle runner in red with cream diamonds
    const marbleT = tex(256, (g, s) => {
      g.fillStyle = '#cfc3a5'; g.fillRect(0, 0, s, s); stains(g, s, 10, '120,100,80', .03, .07, 6, 40);
      g.strokeStyle = 'rgba(90,80,70,.55)'; g.lineWidth = 3; for (let k = -s; k < s * 2; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + s, s); g.moveTo(k + s, 0); g.lineTo(k, s); g.stroke(); }
      g.fillStyle = '#8e3a2e'; for (let y = 0; y <= s; y += 64) for (let x = 0; x <= s; x += 64) { g.save(); g.translate(x + 32, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }
      grain(g, s, 8);
    }, 1.6);
    const runnerT = tex(256, (g, s) => { g.fillStyle = '#7d2a26'; g.fillRect(0, 0, s, s); g.fillStyle = '#d8c9a4'; for (let y = 0; y < s; y += 64) { g.save(); g.translate(s / 2, y + 32); g.rotate(Math.PI / 4); g.fillRect(-20, -20, 40, 40); g.restore(); } g.strokeStyle = '#d8c9a4'; g.lineWidth = 6; g.strokeRect(12, -10, s - 24, s + 20); grain(g, s, 10); }, 3.1);
    // the painted dado under the windows: a blind arcade of trefoil arches, red above, blue with gold stars inside, gold shafts
    const dadoT = ctex(256, 512, (g, w, h) => {
      g.fillStyle = '#8e1f1f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c2a6a'; g.beginPath(); g.moveTo(30, h); g.lineTo(30, 190); g.arc(78, 190, 48, Math.PI, Math.PI * 1.5); g.arc(128, 150, 50, Math.PI * 1.25, Math.PI * 1.75); g.arc(178, 190, 48, Math.PI * 1.5, 0); g.lineTo(226, h); g.fill();
      g.fillStyle = '#e4b850'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(50 + (i * 53) % 160, 230 + (i * 71) % 230, 4, 0, 7); g.fill(); }
      g.strokeStyle = '#e4b850'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, h); g.lineTo(30, 190); g.arc(78, 190, 48, Math.PI, Math.PI * 1.5); g.arc(128, 150, 50, Math.PI * 1.25, Math.PI * 1.75); g.arc(178, 190, 48, Math.PI * 1.5, 0); g.lineTo(226, h); g.stroke();
      g.fillStyle = '#c9a046'; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); g.fillRect(0, 0, w, 18);
      g.fillStyle = '#e4b850'; g.beginPath(); g.arc(128, 70, 26, 0, 7); g.fill(); g.fillStyle = '#1c2a6a'; g.beginPath(); g.arc(128, 70, 18, 0, 7); g.fill();
    });
    dadoT.wrapS = dadoT.wrapT = THREE.RepeatWrapping; dadoT.repeat.set(1 / 1.6, 1 / 4.4);
    const pierT = (base, dot) => tex(64, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); g.fillStyle = dot; for (const [x, y] of [[16, 16], [48, 48]]) { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.fill(); } }, .45);
    // openwork tracery for the spires: dark stone bars round see-through holes
    const latT = ctex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(4, 4, w - 8, h - 8);
      g.lineWidth = 4; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, h); g.moveTo(0, 64); g.lineTo(w, 64); g.stroke();
      for (const [x, y] of [[32, 32], [96, 32], [32, 96], [96, 96]]) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); }
    });
    latT.wrapS = latT.wrapT = THREE.RepeatWrapping; latT.repeat.set(8, 14); latT.generateMipmaps = false; latT.minFilter = THREE.LinearFilter;
    const leadT = tex(256, (g, s) => { g.fillStyle = '#545b62'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 32) { g.fillStyle = 'rgba(30,34,38,.6)'; g.fillRect(x, 0, 4, s); } stains(g, s, 14, '30,40,40', .03, .08, 6, 40); grain(g, s, 10); }, 2.2);
    return {
      glass: [0, 1, 2, 3].map(glassMat), rose: new THREE.MeshStandardMaterial({ map: roseT, emissiveMap: roseT, emissive: 0xffffff, emissiveIntensity: 1.05, roughness: .3, side: THREE.DoubleSide }),
      stars: std(starT, { roughness: .75, side: THREE.DoubleSide }), marble: std(marbleT, { roughness: .35 }), runner: std(runnerT, { roughness: .8 }),
      dado: new THREE.MeshStandardMaterial({ map: dadoT, roughness: .7 }), pierBlue: std(pierT('#1f3592', '#e4b850'), { roughness: .5 }), pierRed: std(pierT('#9a2222', '#e4b850'), { roughness: .5 }),
      dark: std(ashlar('#3e3e40', 96, 112, 5, 12), { roughness: .9 }), darkD: std(ashlar('#302f31', 76, 92, 4, 10), { roughness: .9 }), darkL: std(ashlar('#5c5c5f', 124, 140, 6, 14), { roughness: .85 }), // Saimon's photo: near-black, cool grey stone
      lattice: new THREE.MeshStandardMaterial({ map: latT, color: 0x46464a, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }), lead: std(leadT, { roughness: .55, metalness: .2 }),
    };
  },
  // a stone gallery front for the church: a pierced parapet of little pointed arches between a coping and a plinth (breakable cover)
  stoneRail(RM, x, z, L, ry, y0, m1 = RM.stone, m2 = RM.stoneD) {
    const g = new THREE.Group(), H2 = .425, n = Math.max(2, Math.round(L / .5)), holes = [];
    for (let i = 0; i < n; i++) { const c = -L / 2 + (i + .5) * L / n, hw = L / n / 2 - .07; holes.push([[c - hw, -.22]].concat(this.archPts(hw, .06, .2, 4).map(([a, b]) => [c + a, b])).concat([[c + hw, -.22]])); }
    g.add(new THREE.Mesh(this.wallGeo([[-L / 2, -H2 + .1], [L / 2, -H2 + .1], [L / 2, H2 - .1], [-L / 2, H2 - .1]], holes, .12), m1));
    g.add(Mesh(boxGeo(L, .12, .26), m2, 0, H2 - .06, 0)); g.add(Mesh(boxGeo(L, .12, .22), m2, 0, -H2 + .06, 0));
    return brkProp(g, { x, y: y0 + H2, z, ry, kind: 'rail', hp: 7, mass: 30, size: [L, .85, .2], keep: true, m: 'wall', mat: RM.stone, name: 'রেলিং' });
  },
  build() {
    const M = dhakaMats(), H = hosMats(), Gm = gulshanMats(), R = seeded(121);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(M.walk, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    // fittings that go to PhysX (Saimon 2026-12-29, "Add PhysX to রথ too"): parts placed in the world, merged per material round the fitting's centre
    const kit = (parts, x, y, z) => { const g = new THREE.Group(), by = new Map(); for (const [geo, mat] of parts) { geo.translate(-x, -y, -z); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(geo.index ? geo.toNonIndexed() : geo); } for (const [mat, gs] of by) g.add(new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat)); return g; };
    const part = (geo, mat, x, y, z) => { geo.translate(x, y, z); return [geo, mat]; };
    // a tree that falls when shot enough: built the usual way, then lifted out of the merged scenery into a fitting of its own
    const treeB = (x, z, h) => {
      const n0 = new Map([...buckets].map(([m, l]) => [m, l.length])), s0 = solids.length; gTree(Gm, R, x, z, h); solids.splice(s0);
      const P = []; for (const [m, l] of buckets) P.push(...l.splice(n0.get(m) || 0).map(g => [g, m]));
      return brkProp(kit(P, x, h * .275, z), { x, y: h * .275, z, kind: 'tree', hp: 10, mass: 300, size: [.45, h * .55, .45], m: 'wall', mat: Gm.bark, name: 'গাছ' });
    };
    // a brass lantern hung from the gallery's underside: shoot it and it drops
    const pendant = (x, y, z) => {
      const bul = H.bulb.clone(); bul.ei0 = H.bulb.emissiveIntensity; const P = [part(new THREE.CylinderGeometry(.012, .012, .7, 4), H.iron, x, y + .55, z), part(new THREE.CylinderGeometry(.08, .16, .1, 6), H.brass, x, y + .2, z), part(new THREE.CylinderGeometry(.14, .14, .3, 6, 1, true), H.crystal, x, y, z), part(new THREE.SphereGeometry(.07, 8, 6), bul, x, y, z), part(new THREE.CylinderGeometry(.16, .12, .05, 6), H.brass, x, y - .17, z)];
      return brkProp(kit(P, x, y + .2, z), { x, y: y + .2, z, kind: 'lantern', hp: .8, hang: true, mass: 2.5, size: [.34, 1.0, .34], bulbs: bul, glass: true, metal: true, frag: { n: 9, mats: [H.crystal, H.brass, bul], s: .06, spread: 1.4 }, m: 'c-fit', shadow: false, name: 'লণ্ঠন' });
    };
    // a lamp post by the path: it topples
    const lampB = (x, z) => { const bul = H.bulb.clone(); bul.ei0 = H.bulb.emissiveIntensity; brkProp(kit([part(new THREE.CylinderGeometry(.06, .08, 3.6, 8), H.iron, x, 1.8, z), part(new THREE.SphereGeometry(.18, 10, 8), bul, x, 3.7, z)], x, 1.8, z), { x, y: 1.8, z, kind: 'lamppost', hp: 3, mass: 40, size: [.2, 3.6, .2], bulbs: bul, glass: true, metal: true, m: 'c-pole', name: 'বাতির খুঁটি' }); PIGEON.perches.push({ p: V(x, 3.9, z), used: null }); };
    // ---- the compound: a yellow-washed wall all round, the gate in the south wall; town houses beyond ----
    for (const [x, z, w, d] of [[-19.75, 36.5, 33.5, .5], [19.75, 36.5, 33.5, .5], [-21.3, -36.5, 30.9, .5], [21.3, -36.5, 30.9, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) box(x, z, w, d, 2.8, H.yellowWash);
    for (const x of [-3, 3]) box(x, 36.5, .7, .7, 3.4, H.whiteWash);
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), H.iron, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), H.iron, sx * 1.3, 2.3, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), H.iron, sx * 1.3, .2, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 48 + R() * 6, h = 8 + R() * 14, w = 8 + R() * 8, fm = pickR(R, M.facades); if (Math.abs(Math.cos(a) * r) < 16 + w * .75 && Math.sin(a) * r < -30) continue; put(boxGeo(w, h, w), fm, Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, -a, 0); } // (none where the chapel of glass stands)
    for (let x = -34; x <= 34; x += 4) PIGEON.perches.push({ p: V(x + R(), 2.82, 36.5), used: null });
    // ---- the courtyard: a paved path to the porch, lawns, trees, a covered well, benches, the gang's microbus ----
    put(tplane(5, 28), H.courtTile, 0, .014, 21.5, -Math.PI / 2);
    put(tplane(73, 30), H.courtTile, 0, .011, 21.5, -Math.PI / 2);
    for (const sx of [-1, 1]) put(tplane(14, 20), H.grass, sx * 11, .016, 22, -Math.PI / 2);
    for (const [x, z, h] of [[-13, 28, 7], [13, 27, 6.5], [-18, 14, 7.5], [18, 15, 7], [-25, 24, 6], [26, 25, 6.5], [-28, 8, 7], [29, 10, 6]]) treeB(x, z, h);
    { // the well under its little tin roof
      put(new THREE.CylinderGeometry(.9, .95, .8, 18), H.whiteWash, 8, .4, 13.5); put(new THREE.CylinderGeometry(.75, .75, .05, 18), M.water, 8, .74, 13.5);
      for (const sx of [-1, 1]) put(boxGeo(.1, 2.2, .1), H.woodDark, 8 + sx * .95, 1.1, 13.5);
      put(new THREE.ConeGeometry(1.4, .7, 4), M.roofTin, 8, 2.55, 13.5, 0, Math.PI / 4, 0);
      solid(8, 13.5, 1.8, 1.8, .8, 0, 'wall').mat = H.whiteWash;
    }
    for (const [x, z, ry] of [[-6, 25, 0], [6, 25, 0], [-11, 9.5, Math.PI / 2], [11, 9.5, -Math.PI / 2]]) { const g = new THREE.Group(); g.add(Mesh(boxGeo(1.8, .08, .45), H.concrete || M.concrete, 0, .45, 0)); for (const sx of [-.7, .7]) g.add(Mesh(boxGeo(.12, .45, .4), M.concrete, sx, .22, 0)); g.position.set(x, 0, z); g.rotation.y = ry; bake(g); const q = Math.abs(ry) > .1; solid(x, z, q ? .45 : 1.8, q ? 1.8 : .45, .5, 0, 'wall').mat = M.concrete; }
    microbus(M, -8.5, 17.5, .35); car(M, 10.5, 20.5, -.5);
    for (const [x, z] of [[-4, 30], [4, 30], [-4, 9], [4, 9]]) lampB(x, z);
    { // a guard hut by the gate
      box(7.5, 32.2, 3, 2.4, 2.5, H.whiteWash); put(boxGeo(3.4, .1, 2.8), M.roofTin, 7.5, 2.58, 32.2);
      for (let k = 0; k < 3; k++) PIGEON.perches.push({ p: V(6.4 + k * 1.1, 2.66, 32.2), used: null });
    }
    // ---- the church, rebuilt after Saimon's photo (2026-12-27, second pass): a tall, narrow Gothic nave of pale stone. The outer
    // walls (x ±11.25) close the aisles, 11.6 m high, with the galleries over them; between the arcades (x ±5.1) the nave rises on
    // clustered columns with foliage capitals at 6.6 m and pointed arches to 10.9 m, then a blind triforium, a clerestory of paired
    // stained-glass lancets and a ribbed stone vault with tiercerons and gilded bosses, 26 m up. The chancel arch (z -25.7) carries a
    // carved beam with the gilded rood and the painted mural above it; beyond, the chancel has its own vault, three tall lancets and
    // a red-and-gold backdrop behind the altar. Outside: buttresses and flying buttresses, a steep slate roof, a rose window over the
    // porch and a corner bell tower with a stone spire ----
    const WX = 11.25, ZF = 6, ZB = -32, HT = 11.6, WINZ = [-1, -7, -13, -19, -25.5];
    const AX = 5.1, CAP = 6.6, APX = 10.9, CW = 19.6, VH = 6.4, VAP = CW + VH, RT = CW + 1.2, RH = 8.6, ZC = -25.7, ZBI = ZB + .25;
    const CV0 = 9.0, CVH = 5.4, CIH = 7.0, RM = this._rm || (this._rm = { ...this.rothaMats(), ...this.rothaMats3() });
    const COLZ = [3.2, -3, -9, -15, -21];
    const tube = (pts, r, m, segs) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs || Math.max(8, pts.length * 2), r, 6), m, 0, 0, 0);
    // floors: stone flags, oak boards under the pews, the herringbone aisle down the middle
    put(tplane(22, 38), RM.flags, 0, .013, -13, -Math.PI / 2);
    for (const sx of [-1, 1]) put(tplane(3.55, ZF - ZC), H.woodLight, sx * 3.325, .015, (ZF + ZC) / 2, -Math.PI / 2);
    put(tplane(3.1, ZF - ZC), RM.herring, 0, .016, (ZF + ZC) / 2, -Math.PI / 2);
    // front wall with the doorway; across the nave it rises to the roof with the rose window in it
    box(-6.375, ZF, 9.25, .5, HT, RM.dark); box(6.375, ZF, 9.25, .5, HT, RM.dark); box(0, ZF, 3.5, .5, HT - 4.2, RM.dark, 4.2);
    { const RY = 15.6, RR = 2.5, hole = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; hole.push([Math.cos(a) * RR, RY + Math.sin(a) * RR]); }
      const m = new THREE.Mesh(this.wallGeo([[-5.35, HT], [5.35, HT], [5.35, RT], [-5.35, RT]], [hole]), RM.dark); m.position.set(0, 0, ZF); bake(m);
      solid(0, ZF, 10.7, .5, RY - RR - HT, HT, 'wall').mat = RM.stone; solid(0, ZF, 10.7, .5, RT - RY - RR, RY + RR, 'wall').mat = RM.stone;
      for (const sx of [-1, 1]) solid(sx * 4.05, ZF, 2.6, .5, RR * 2, RY - RR, 'wall').mat = RM.stone;
      put(new THREE.CircleGeometry(RR + .05, 28), H.stained[2], 0, RY, ZF);
      // its tracery, inside and out: a ring, a hub, eight spokes and eight foils
      for (const zz of [ZF + .3, ZF - .3]) {
        put(new THREE.TorusGeometry(RR, .16, 6, 32), RM.stoneD, 0, RY, zz); put(new THREE.TorusGeometry(.48, .1, 6, 16), RM.stoneD, 0, RY, zz);
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = Mesh(boxGeo(.12, RR - .5, .14), RM.stoneD, Math.cos(a) * (RR + .5) / 2, RY + Math.sin(a) * (RR + .5) / 2, zz); b.rotation.z = a - Math.PI / 2; bake(b);
          const a2 = a + Math.PI / 8; put(new THREE.TorusGeometry(.42, .06, 5, 14), RM.stoneD, Math.cos(a2) * 1.62, RY + Math.sin(a2) * 1.62, zz); }
      }
      tube(this.archPts(2.9, RY - .2, 3.5, 10).map(([x, y]) => V(x, y, ZF + .32)), .14, RM.stoneD); // a pointed hood over it outside
    }
    // the outer walls of the aisles: two rows of lancets, one under the galleries and one above them; the vestry doorway in the east wall
    const LOW = 1.2, W1 = 3.6, B2 = 5.6, W2 = 10.2, VZ0 = -23.6, VZ1 = -21.4;
    for (const sx of [-1, 1]) {
      if (sx < 0) box(-WX, -13, .5, 38.5, LOW, RM.dark);
      else { box(WX, (ZB - .25 + VZ0) / 2, .5, VZ0 - ZB + .25, LOW, RM.dark); box(WX, (VZ1 + ZF + .25) / 2, .5, ZF + .25 - VZ1, LOW, RM.dark); }
      box(sx * WX, -13, .5, 38.5, B2 - W1, RM.dark, W1); box(sx * WX, -13, .5, 38.5, HT - W2, RM.dark, W2);
      const edges = [ZB - .25]; for (const wz of [...WINZ].sort((a, b) => a - b)) edges.push(wz - .7, wz + .7); edges.push(ZF + .25);
      for (let k = 0; k < edges.length; k += 2) {
        const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 < .05) continue;
        for (const [y0, y1] of [[LOW, W1], [B2, W2]]) {
          if (sx > 0 && y0 === LOW && z0 < VZ0 && z1 > VZ1) { box(WX, (z0 + VZ0) / 2, .5, VZ0 - z0, y1 - y0, RM.dark, y0); box(WX, (VZ1 + z1) / 2, .5, z1 - VZ1, y1 - y0, RM.dark, y0); box(WX, -22.5, .5, VZ1 - VZ0, y1 - 2.4, RM.dark, 2.4); }
          else box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, y1 - y0, RM.dark, y0);
        }
      }
      for (const wz of WINZ) for (const [yc, hh, top] of [[(LOW + W1) / 2, W1 - LOW, W1], [(B2 + W2) / 2, W2 - B2, W2]]) {
        const pn = addPane(level, new THREE.PlaneGeometry(1.4, hh), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.stained[Math.abs(Math.round(wz * 7 + sx * 3 + top)) % 4];
        for (const off of [-.27, .27]) tube(this.archPts(.82, top - .1, .75, 6).map(([a, b]) => V(sx * (WX + off), b, wz + a)), .07, RM.stoneD); // pointed hoods
      }
      for (const wz of WINZ) for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), LOW + .04, wz + ss * .3), used: null });
      put(boxGeo(.34, .22, 38.9), RM.stoneD, sx * (WX + .2), B2 - .3, -13); // a string course outside at the gallery floor
    }
    // the back wall: the chancel's end (|x| < 5.35) never takes a mark; three tall lancets light the altar from above the backdrop
    // (the side chapels' back walls, with their doorways through to the chapel of glass, are built with that chapel below)
    { const L3 = [[-1.95, .46, 11.4, 1.1], [0, .56, 12.0, 1.35], [1.95, .46, 11.4, 1.1]], holes = [];
      for (const [cx, hw, sp, ah] of L3) holes.push([[cx - hw, 7.1]].concat(this.archPts(hw, sp, ah, 6).map(([x, y]) => [cx + x, y])).concat([[cx + hw, 7.1]]));
      const m = new THREE.Mesh(this.wallGeo([[-5.35, 0], [5.35, 0], [5.35, RT], [-5.35, RT]], holes), RM.stone); m.position.set(0, 0, ZB); bake(m);
      solid(0, ZB, 10.7, .5, RT, 0, 'wall').nomark = true;
      L3.forEach(([cx, hw, sp, ah], i) => { put(new THREE.PlaneGeometry(hw * 2, sp + ah - 7.1), H.stained[(i + 1) % 4], cx, (7.1 + sp + ah) / 2, ZB);
        tube(this.archPts(hw + .12, sp, ah + .1, 6).map(([x, y]) => V(cx + x, y, ZBI + .02)), .06, RM.stoneD); }); }
    // the vestry door in the east wall near the front, a small room behind it
    {
      put(boxGeo(.52, 2.4, 2.2), H.door, WX + .02, 1.2, -22.5); // the doorway itself, drawn dark beyond
      box(14.25, -27.75, 6, .4, 3.2, H.plasterBlue); box(14.25, -17.25, 6, .4, 3.2, H.plasterBlue); box(17.25, -22.5, .4, 10.9, 3.2, H.plasterBlue); put(boxGeo(6.4, .2, 11), M.roofTin, 14.3, 3.3, -22.5); }
    // the aisles' ceiling over the galleries: stone, with a rib across each bay
    for (const sx of [-1, 1]) {
      solid(sx * 8.3, -13, 5.9, 38.5, .4, HT, 'roof'); put(tplane(5.9, 38), RM.vault, sx * 8.3, HT - .02, -13, Math.PI / 2);
      for (const z of COLZ.concat([ZC])) put(boxGeo(5.9, .3, .3), RM.stoneD, sx * 8.3, HT - .17, z);
    }
    // ---- the arcades: clustered columns, dark marble shafts round a pale core, ringed halfway, with deep capitals of carved leaves;
    // pointed arches spring from them; above, a blind triforium and the clerestory with two lancets of stained glass in each bay,
    // and the vaulting shafts running on up to the vault ----
    const column = (x, z, sx) => {
      put(boxGeo(1.0, .45, 1.0), RM.stoneD, x, .225, z); put(new THREE.CylinderGeometry(.5, .56, .35, 8), RM.stone, x, .62, z);
      const s0 = .8, sh = CAP - .6 - s0;
      put(new THREE.CylinderGeometry(.3, .3, sh, 14), RM.stone, x, s0 + sh / 2, z);
      for (const [dx, dz] of [[.36, 0], [-.36, 0], [0, .36], [0, -.36]]) {
        put(new THREE.CylinderGeometry(.1, .1, sh, 10), RM.shaft, x + dx, s0 + sh / 2, z + dz);
        put(new THREE.TorusGeometry(.11, .035, 6, 12), RM.stone, x + dx, s0 + sh * .5, z + dz, Math.PI / 2);
      }
      put(new THREE.TorusGeometry(.42, .06, 6, 18), RM.stone, x, CAP - .6, z, Math.PI / 2);
      put(new THREE.CylinderGeometry(.66, .42, .56, 14), RM.stone, x, CAP - .32, z); put(boxGeo(1.32, .14, 1.32), RM.stoneD, x, CAP - .03, z);
      for (let t = 0; t < 2; t++) for (let i = 0; i < 10; i++) { const a = (i + t * .5) / 10 * 6.283, r = .46 + t * .13; put(new THREE.SphereGeometry(.11 - t * .02, 6, 5), RM.stone, x + Math.cos(a) * r, CAP - .46 + t * .24, z + Math.sin(a) * r); }
      put(new THREE.CylinderGeometry(.13, .13, CW - CAP, 8), RM.stoneD, x - sx * .38, CAP + (CW - CAP) / 2, z);
      for (const y of [APX + .55, 13.25]) put(new THREE.TorusGeometry(.14, .04, 6, 12), RM.stone, x - sx * .38, y, z, Math.PI / 2);
      put(new THREE.CylinderGeometry(.3, .13, .36, 10), RM.stone, x - sx * .38, CW - .14, z);
      solid(x, z, .6, .6, CW, 0, 'wall').mat = RM.stone;
    };
    const SPR = CAP;
    for (const sx of [-1, 1]) {
      for (const z of COLZ.concat([ZC])) column(sx * AX, z, sx);
      // the arcade wall, bay by bay: the arch, the wall above it and the clerestory lancets cut through it (local x runs along z)
      const bays = [[ZF - .25, 3.2, false]].concat(COLZ.map((z, i) => [z, COLZ[i + 1] ?? ZC, true]));
      for (const [zA, zB, arch] of bays) {
        const zc = (zA + zB) / 2, hw = (zA - zB - .7) / 2;
        let pts;
        if (arch) { pts = [[zB, SPR]]; for (const [x, y] of this.archPts(hw, SPR, APX - SPR)) pts.push([zc + x, y]); pts.push([zA, SPR], [zA, CW], [zB, CW]); }
        else pts = [[zB, APX], [zA, APX], [zA, CW], [zB, CW]];
        const lw = arch ? Math.min(.46, hw * .18) : .3, cs = arch ? [zc - lw - .22, zc + lw + .22] : [zc], holes = [];
        for (const c of cs) holes.push([[c - lw, 13.6]].concat(this.archPts(lw, 17.8, 1.05, 6).map(([x, y]) => [c + x, y])).concat([[c + lw, 13.6]]));
        const m = new THREE.Mesh(this.wallGeo(pts, holes), RM.stone); m.position.set(sx * AX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        cs.forEach((c, i) => {
          const pn = addPane(level, new THREE.PlaneGeometry(lw * 2, 18.85 - 13.6), V(sx * AX, (13.6 + 18.85) / 2, c), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
          pn.m.material = pn.mat0 = H.stained[Math.abs(Math.round(zc * 3 + sx + i)) % 4];
        });
        if (arch) { // the arch's moulding, the blind triforium's little arcade, a lamp on the clerestory sill shining up at the vault
          tube(this.archPts(hw + .12, SPR, APX - SPR + .12, 10).map(([x, y]) => V(sx * (AX - .28), y, zc + x)), .1, RM.stoneD);
          const nb = Math.max(3, Math.round(hw * 2 / .62));
          for (let k = 0; k < nb; k++) { const c = zc - hw + (k + .5) * hw * 2 / nb, w2 = hw / nb - .05;
            tube(this.archPts(w2, 12.3, .45, 4).map(([x, y]) => V(sx * (AX - .27), y, c + x)), .035, RM.stoneD);
            put(boxGeo(.08, .95, .08), RM.stoneD, sx * (AX - .27), 11.8, c - w2); }
          put(new THREE.SphereGeometry(.08, 8, 6), H.bulb, sx * (AX - .38), 13.45, zc);
        }
      }
      solid(sx * AX, (ZF + ZC) / 2, .5, ZF - ZC, CW - APX, APX, 'wall').mat = RM.stone; // the wall over the arches (the arch stones themselves take no bullets)
      for (const y of [APX + .55, 13.25]) put(boxGeo(.22, .2, ZF - ZC - .3), RM.stoneD, sx * (AX - .33), y, (ZF + ZC) / 2); // string courses
      // the chancel's side walls: one arch through to the side chapel, solid above it up to the vault
      { const zA = ZC - .25, zB = ZBI, zc = -28.85, hw = 2.55; const pts = [[zB, 0], [zc - hw, 0], [zc - hw, 2.6]];
        for (const [x, y] of this.archPts(hw, 2.6, 3.2)) pts.push([zc + x, y]); pts.push([zc + hw, 2.6], [zc + hw, 0], [zA, 0], [zA, CW], [zB, CW]);
        const m = new THREE.Mesh(this.wallGeo(pts), RM.stone); m.position.set(sx * AX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        solid(sx * AX, (zA + zc + hw) / 2, .5, zA - zc - hw, CW, 0, 'wall').mat = RM.stone; solid(sx * AX, (zB + zc - hw) / 2, .5, zc - hw - zB, CW, 0, 'wall').mat = RM.stone;
        solid(sx * AX, zc, .5, hw * 2, CW - 5.8, 5.8, 'wall').mat = RM.stone; }
    }
    // ---- the chancel arch: a tall pointed arch over the chancel, smaller arches into the side chapels; the mural fills the wall above ----
    { const pts = [[-4.85, 0], [-4.2, 0], [-4.2, CAP]]; for (const [x, y] of this.archPts(4.2, CAP, CIH, 16)) pts.push([x, y]); pts.push([4.2, CAP], [4.2, 0], [4.85, 0], [4.85, CW]);
      for (const [x, y] of this.archPts(4.85, CW, VH, 16).reverse().slice(1, -1)) pts.push([x, y]);
      const m = new THREE.Mesh(this.wallGeo(pts), RM.stone); m.position.set(0, 0, ZC); bake(m);
      for (const sx of [-1, 1]) solid(sx * 4.525, ZC, .65, .5, CW, 0, 'wall').mat = RM.stone;
      solid(0, ZC, 8.4, .5, VAP - CAP - CIH, CAP + CIH, 'wall').nomark = true; // behind the mural: never marked
      for (const r of [0, .22]) tube(this.archPts(4.2 + r, CAP, CIH + r, 16).map(([x, y]) => V(x, y, ZC + .3 + r * .4)), .12, RM.stoneD, 40); // the arch's mouldings
      // the mural: painted on the wall over the arch, up into the point of the vault
      const MB = CAP + CIH + .55, mp = [[-4.6, MB], [4.6, MB]]; for (const [x, y] of this.archPts(4.6, CW, VH - .35, 16).reverse()) mp.push([x, y]);
      const mg = new THREE.ShapeGeometry(new THREE.Shape(mp.map(p => new THREE.Vector2(p[0], p[1])))), uv = mg.attributes.uv, top = VAP - .35;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 4.6) / 9.2, (uv.getY(i) - MB) / (top - MB));
      const mm = new THREE.Mesh(mg, RM.mural); mm.position.set(0, 0, ZC + .26); bake(mm);
      for (const sx of [-1, 1]) {
        const sp = [[5.35, 0], [6.5, 0], [6.5, 2.4]]; for (const [x, y] of this.archPts(1.8, 2.4, 3.0)) sp.push([8.3 + x, y]); sp.push([10.1, 2.4], [10.1, 0], [11.25, 0], [11.25, HT], [5.35, HT]);
        const g2 = this.wallGeo(sp.map(([x, y]) => [x * sx, y])); const m2 = new THREE.Mesh(g2, RM.stone); m2.position.set(0, 0, ZC); bake(m2);
        solid(sx * 5.925, ZC, 1.15, .5, HT, 0, 'wall').mat = RM.stone; solid(sx * 10.675, ZC, 1.15, .5, HT, 0, 'wall').mat = RM.stone; solid(sx * 8.3, ZC, 3.6, .5, HT - 5.4, 5.4, 'wall').mat = RM.stone;
      }
    }
    // ---- the vaults: stone webbing; transverse, diagonal and ridge ribs with tiercerons between them, gilded bosses where they meet ----
    const vaultRibs = (hw, y0, h, bounds, ends) => {
      const sy = x => this.archY(hw, y0, h, x) - .08;
      const sRib = (x0, z0, x1, z1, n = 14, r = .13) => { const P = []; for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t; P.push(V(x, sy(x), z0 + (z1 - z0) * t)); } tube(P, r, RM.rib); };
      const boss = (x, z, r = .19) => put(new THREE.SphereGeometry(r, 10, 8), H.gold, x, sy(x) - .08, z);
      for (const z of (ends ? bounds : bounds.slice(1, -1))) tube(this.archPts(hw, y0, h, 16).map(([x, y]) => V(x, y - .06, z)), .2, RM.rib);
      tube([V(0, y0 + h - .1, bounds[0]), V(0, y0 + h - .1, (bounds[0] + bounds[bounds.length - 1]) / 2), V(0, y0 + h - .1, bounds[bounds.length - 1])], .12, RM.rib);
      for (let i = 0; i < bounds.length - 1; i++) {
        const zA = bounds[i], zB = bounds[i + 1], zm = (zA + zB) / 2, xt = hw * .45;
        for (const s of [-1, 1]) sRib(s * hw, zA, -s * hw, zB, 20, .16);
        tube(this.archPts(hw, y0, h, 16).map(([x, y]) => V(x, y - .07, zm)), .09, RM.rib); // the ridge across the bay
        for (const s of [-1, 1]) for (const zE of [zA, zB]) { sRib(s * hw, zE, 0, zE + (zm - zE) * .5, 12); sRib(s * hw, zE, s * xt, zm, 12); }
        boss(0, zm, .26); boss(0, zA + (zm - zA) * .5); boss(0, zB + (zm - zB) * .5); for (const s of [-1, 1]) boss(s * xt, zm, .15);
        // liernes (Saimon's photo, 2026-12-29): short ribs that knit the tiercerons into a star net, a gilded boss at every crossing
        const xl = hw * .72, z1 = zA + (zm - zA) * .5, z2 = zB + (zm - zB) * .5;
        for (const s of [-1, 1]) { sRib(s * xt, zm, 0, z1, 8, .1); sRib(s * xt, zm, 0, z2, 8, .1); sRib(s * xl, zA + (zm - zA) * .22, s * xt, zm, 8, .1); sRib(s * xl, zB + (zm - zB) * .22, s * xt, zm, 8, .1);
          for (const zE of [zA, zB]) { sRib(s * hw, zE, s * xl, zE + (zm - zE) * .22, 6, .08); boss(s * xl, zE + (zm - zE) * .22, .12); } boss(s * xt * .5, (zm + z1) / 2, .1); boss(s * xt * .5, (zm + z2) / 2, .1); }
      }
    };
    { put(this.vaultGeo(4.85, CW, VH, ZF - .26, ZC), RM.vault, 0, 0, 0);
      vaultRibs(4.85, CW, VH, [ZF - .26, 3.2, -3, -9, -15, -21, ZC], false);
      const cap = this.archPts(4.85, CW, VH, 16), cg = new THREE.ShapeGeometry(new THREE.Shape(cap.map(p => new THREE.Vector2(p[0], p[1]))));
      put(cg, RM.vault, 0, 0, ZF - .27);
      solid(0, (ZF + ZC) / 2, 10.7, ZF - ZC, .4, VAP, 'roof'); // stops bullets fired up into the vault
      // the chancel's lower vault, behind the arch
      put(this.vaultGeo(4.85, CV0, CVH, ZC - .25, ZBI), RM.vault, 0, 0, 0); vaultRibs(4.85, CV0, CVH, [ZC - .25, ZBI], false);
      solid(0, (ZC + ZBI) / 2, 9.7, ZC - ZBI, .4, CV0 + CVH, 'roof');
      for (const [z, L, y, d] of [[-1, 36, 15.5, 30], [-15, 36, 15.5, 30], [-29.5, 16, 8.6, 14]]) { const l = new THREE.PointLight(0xffc884, L, d, 1.3); l.position.set(0, y, z); level.add(l); } // warm lamps hidden high in the nave and the chancel
    }
    const pinnacle = (x, y, z, r, h, m = RM.darkD) => { put(new THREE.ConeGeometry(r, h, 4), m, x, y + h / 2, z, 0, Math.PI / 4, 0); for (let k = 1; k < 4; k++) { const t = k / 4; put(new THREE.ConeGeometry(r * .32, r * .9, 4), RM.darkL, x + (1 - t) * r * .8, y + h * t, z); put(new THREE.ConeGeometry(r * .32, r * .9, 4), RM.darkL, x - (1 - t) * r * .8, y + h * t, z); } put(new THREE.SphereGeometry(r * .35, 6, 5), m, x, y + h + r * .2, z); };
    const gable = (cx, cz, ry, w, y0, h, ox, oz) => {
      put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, h)])), RM.dark, cx, y0, cz, 0, ry, 0);
      const ex = Math.cos(ry), ez = -Math.sin(ry);
      for (let k = 1; k < 7; k++) { const t = k / 7; for (const s of [-1, 1]) put(new THREE.ConeGeometry(.12, .45, 4), RM.darkL, cx + ex * s * w * (1 - t) + ox, y0 + h * t + .2, cz + ez * s * w * (1 - t) + oz); }
      put(new THREE.SphereGeometry(.22, 6, 5), RM.darkD, cx + ox, y0 + h + .25, cz + oz); put(new THREE.ConeGeometry(.16, .9, 4), RM.darkD, cx + ox, y0 + h + .75, cz + oz);
      put(new THREE.TorusGeometry(.6, .07, 5, 14), RM.darkL, cx + ox * .5, y0 + h * .38, cz + oz * .5, 0, ry, 0);
    };
    // ---- outside: buttresses down the aisles with flying buttresses to the clerestory, lean-to roofs over the aisles, a steep slate
    // roof over the nave between stone gables, a gabled porch over the door ----
    for (const sx of [-1, 1]) {
      put(boxGeo(6.4, .22, 39.2), RM.lead, sx * 8.45, HT + .62, -13, 0, 0, -sx * .128);
      const ls = new THREE.Shape([new THREE.Vector2(5.35 * sx, HT), new THREE.Vector2(11.5 * sx, HT), new THREE.Vector2(5.35 * sx, HT + 1.05)]);
      put(new THREE.ShapeGeometry(ls), RM.dark, 0, 0, ZF + .26); put(new THREE.ShapeGeometry(ls), RM.dark, 0, 0, ZB - .26, 0, Math.PI, 0);
      put(boxGeo(Math.hypot(5.65, RH) + .2, .26, 39.4), RM.lead, sx * 2.825, RT + RH / 2, -13, 0, 0, -sx * Math.atan2(RH, 5.65));
      box(sx * AX, -13, .5, 38.5, RT - CW, RM.dark, CW); // the clerestory walls carry on up to the roof, clear of the vault
      put(boxGeo(.7, .35, 38.9), RM.darkD, sx * (AX + .1), RT - .1, -13); // the eaves' cornice
      for (const z of [ZF - .6, 3.2, -3, -9, -15, -21, ZC, ZB + .6]) {
        if ((sx > 0 && z < -16.5 && z > -29) || z > -1.5) continue; // the vestry stands there; the towers stand at the front
        const x = sx * (WX + .72), top = HT + 2.2;
        put(boxGeo(.95, 7.6, 1.1), RM.darkD, x, 3.8, z); put(boxGeo(1.05, .35, 1.2), RM.darkD, x, 7.65, z, 0, 0, sx * .35);
        put(boxGeo(.74, top - 7.6, .9), RM.dark, x - sx * .1, (7.6 + top) / 2, z);
        pinnacle(x - sx * .1, top, z, .38, 3.0);
        solid(x, z, .95, 1.1, 7.6, 0, 'wall').mat = RM.dark;
        if (z > ZB + 1 && z < ZF - 1) { // the flying buttress: a strut on a half-arch from the buttress up to the clerestory wall
          const x0 = sx * (WX + .3), y0 = HT + 1.3, x1 = sx * (AX + .3), y1 = CW - 1.4;
          put(boxGeo(Math.hypot(x1 - x0, y1 - y0) + .3, .42, .46), RM.dark, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(y1 - y0, x1 - x0));
          tube([V(x0, y0 - 1.5, z), V(x0 + (x1 - x0) * .4, y0 + (y1 - y0) * .25 - .7, z), V(x0 + (x1 - x0) * .8, y0 + (y1 - y0) * .72 - .5, z), V(x1, y1 - .9, z)], .2, RM.dark, 16);
        }
      }
    }
    { const sh = new THREE.Shape([new THREE.Vector2(-5.6, RT), new THREE.Vector2(5.6, RT), new THREE.Vector2(0, RT + RH)]); put(new THREE.ShapeGeometry(sh), RM.dark, 0, 0, ZF + .26); put(new THREE.ShapeGeometry(sh), RM.dark, 0, 0, ZB - .26, 0, Math.PI, 0);
      for (const z of [ZF + .3, ZB - .3]) for (const s of [-1, 1]) put(boxGeo(Math.hypot(5.8, RH), .32, .55), RM.darkD, s * 2.85, RT + RH / 2 + .15, z, 0, 0, -s * Math.atan2(RH, 5.6)); // the gables' copings
      put(boxGeo(.16, 1.5, .16), RM.darkD, 0, RT + RH + .75, ZF + .3); put(boxGeo(.8, .16, .16), RM.darkD, 0, RT + RH + 1.0, ZF + .3); }
    for (const z of [ZF + .3, ZB - .3]) for (const sx of [-1, 1]) { put(boxGeo(.55, 1.8, .55), RM.darkD, sx * 5.45, RT + .9, z); put(new THREE.ConeGeometry(.3, 1.6, 4), RM.darkD, sx * 5.45, RT + 2.6, z, 0, Math.PI / 4, 0); }
    // the west front: a pointed doorway, blind lancets over the aisles' ends
    for (const r of [0, .24]) tube(this.archPts(1.95 + r, 4.2, 1.7 + r, 10).map(([x, y]) => V(x, y, ZF + .32 + r * .3)), .12, RM.darkD);
    { const tp = this.archPts(1.75, 4.2, 1.5, 10); put(new THREE.ShapeGeometry(new THREE.Shape(tp.map(p => new THREE.Vector2(p[0], p[1])))), RM.darkD, 0, 0, ZF + .27); }
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.11, .11, 4.2, 8), RM.darkD, sx * 2.0, 2.1, ZF + .36);
      put(new THREE.PlaneGeometry(1.3, 4.6), H.stained[sx > 0 ? 1 : 3], sx * 8.3, 6.6, ZF + .27); tube(this.archPts(.82, 8.85, .8, 6).map(([x, y]) => V(sx * 8.3 + x, y, ZF + .32)), .08, RM.darkD); }
    // the porch: two columns, a gable with a pointed arch in front and a slate roof
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), RM.dark, sx * 2.6, 2.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = RM.dark; }
    put(boxGeo(6.6, .35, 3.6), RM.darkD, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-3.35, 4.75), new THREE.Vector2(3.35, 4.75), new THREE.Vector2(0, 7.35)])), RM.dark, 0, 0, 9.71);
    for (const s of [-1, 1]) put(boxGeo(Math.hypot(3.45, 2.6) + .1, .2, 3.9), RM.lead, s * 1.68, 6.1, 7.9, 0, 0, -s * Math.atan2(2.6, 3.35));
    tube(this.archPts(2.35, 2.5, 1.85, 10).map(([x, y]) => V(x, y, 9.62)), .13, RM.darkD);
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.6), used: null });
    // the clerestory's outer face in the dark stone (a thin skin with the lancets' openings), and gables over the aisles' upper windows
    for (const sx of [-1, 1]) {
      const bays = [[ZF - .25, 3.2, false]].concat(COLZ.map((z, i) => [z, COLZ[i + 1] ?? ZC, true]));
      for (const [zA, zB, arch] of bays) {
        const zc = (zA + zB) / 2, hw = (zA - zB - .7) / 2, lw = arch ? Math.min(.46, hw * .18) : .3, cs = arch ? [zc - lw - .22, zc + lw + .22] : [zc], holes = [];
        for (const c of cs) holes.push([[c - lw, 13.6]].concat(this.archPts(lw, 17.8, 1.05, 6).map(([x, y]) => [c + x, y])).concat([[c + lw, 13.6]]));
        const m = new THREE.Mesh(this.wallGeo([[zB - .35, HT + .9], [zA + .35, HT + .9], [zA + .35, CW], [zB - .35, CW]], holes, .02), RM.dark); m.position.set(sx * (AX + .27), 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        for (const c of cs) tube(this.archPts(lw + .1, 17.8, 1.15, 6).map(([x, y]) => V(sx * (AX + .32), y, c + x)), .06, RM.darkL);
      }
      put(boxGeo(.02, CW - HT - .9, ZC - .25 - ZB), RM.dark, sx * (AX + .27), (CW + HT + .9) / 2, (ZC - .25 + ZB) / 2);
      for (const wz of WINZ) gable(sx * (WX + .3), wz, sx * Math.PI / 2, .95, W2 + .25, 2.4, sx * .05, 0);
    }
    // the west front (Saimon, 2026-12-29: the low gable with the round window read as a small church of its own): one tall screen of
    // dark stone joins the two towers, 34 m high under a steep crocketed gable, with a great pointed window over the porch, tall blind
    // windows to either side, dense upright tracery and bands across; it stands just in front of the old front wall
    { const FZ = ZF + .42, FT = 34, FH = 12, FW = 11.25;
      const m = new THREE.Mesh(this.wallGeo([[-FW, 0], [-1.75, 0], [-1.75, 4.2], [1.75, 4.2], [1.75, 0], [FW, 0], [FW, FT], [0, FT + FH], [-FW, FT]], [], .3), RM.dark); m.position.set(0, 0, FZ); bake(m);
      for (const sx of [-1, 1]) solid(sx * 6.5, FZ, 9.5, .3, FT, 0, 'wall').mat = RM.dark;
      solid(0, FZ, 3.5, .3, FT - 4.2, 4.2, 'wall').mat = RM.dark;
      const fz = FZ + .17, WW = 4.4, WS0 = 10.5, WSP = 24.5, WHH = 5.5;
      // the great window: dark glass, six lights, tracery of three circles in its head, two hoods, and a tall gable over it
      const win = [[-WW, WS0]].concat(this.archPts(WW, WSP, WHH, 14)).concat([[WW, WS0]]);
      put(new THREE.ShapeGeometry(new THREE.Shape(win.map(([x, y]) => new THREE.Vector2(x, y)))), H.blackP, 0, 0, fz);
      for (let i = 1; i < 6; i++) put(boxGeo(.16, WSP - WS0 - .9, .2), RM.darkL, -WW + i * WW / 3, (WS0 + WSP - .9) / 2, fz + .05);
      for (let i = 0; i < 6; i++) tube(this.archPts(WW / 6 - .08, WSP - 1.7, .9, 4).map(([x, y]) => V(-WW + (i + .5) * WW / 3 + x, y, fz + .05)), .07, RM.darkL);
      put(boxGeo(WW * 2, .18, .2), RM.darkL, 0, WSP - .8, fz + .05);
      for (const [x, y, r] of [[-2.2, WSP + 1.0, 1.3], [2.2, WSP + 1.0, 1.3], [0, WSP + 3.3, 1.4]]) put(new THREE.TorusGeometry(r, .09, 6, 22), RM.darkL, x, y, fz + .05);
      for (const r of [.15, .45]) tube(this.archPts(WW + r, WSP, WHH + r, 14).map(([x, y]) => V(x, y, fz + .08 + r * .2)), .15, RM.darkL);
      gable(0, fz + .1, 0, WW + .8, WSP + WHH - 1.8, 9.5, 0, .05);
      // the blind windows beside it, each under its own gable
      for (const sx of [-1, 1]) { const cx = sx * 8.2, bw = 1.5, b0 = 7.5, bsp = 20.0, bh = 2.8;
        put(new THREE.ShapeGeometry(new THREE.Shape([[cx - bw, b0]].concat(this.archPts(bw, bsp, bh, 8).map(([x, y]) => [cx + x, y])).concat([[cx + bw, b0]]).map(([x, y]) => new THREE.Vector2(x, y)))), H.blackP, 0, 0, fz);
        put(boxGeo(.14, bsp - b0, .2), RM.darkL, cx, (b0 + bsp) / 2, fz + .05);
        tube(this.archPts(bw + .15, bsp, bh + .15, 8).map(([x, y]) => V(cx + x, y, fz + .1)), .12, RM.darkL);
        gable(cx, fz + .1, 0, bw + .5, bsp + bh - 1.0, 5.5, 0, .05);
        pinnacle(sx * 10.7, FT, fz, .45, 5.5); }
      // upright tracery over the rest of the screen, clear of the windows and the doorway; bands across; crockets up the gable
      for (let x = -FW + .35; x <= FW - .35; x += .45) {
        const ax = Math.abs(x), top = FT + FH * (1 - ax / FW) - .5, spans = [];
        let lo = ax < 3.6 ? 9.6 : 1.2;
        if (ax < WW + .6) { spans.push([lo, WS0 - .6]); lo = this.archY(WW + .6, WSP, WHH + .6, Math.min(ax, WW + .59)) + .4; }
        else if (Math.abs(ax - 8.2) < 1.8) { spans.push([lo, 7.0]); lo = this.archY(1.8, 20.0, 3.1, Math.min(Math.abs(ax - 8.2), 1.79)) + .4; }
        spans.push([lo, top]);
        for (const [y0, y1] of spans) if (y1 - y0 > .25) put(boxGeo(.12, y1 - y0, .18), RM.darkL, x, (y0 + y1) / 2, fz + .1);
      }
      for (const y of [5.2, 9.6, 27.0, FT - .3]) put(boxGeo(FW * 2, .24, .32), RM.darkL, 0, y, fz + .12);
      for (let x = -FW + .5; x < FW; x += .9) for (const y of [5.2, 27.0]) if (Math.abs(x) > 2.2 || y > 10) tube(this.archPts(.38, y - .95, .65, 4).map(([p, q]) => V(x + .45 + p, q, fz + .14)), .045, RM.darkL);
      for (let k = 1; k < 14; k++) { const t = k / 14; for (const s of [-1, 1]) put(new THREE.ConeGeometry(.18, .6, 4), RM.darkL, s * FW * (1 - t), FT + FH * t + .35, fz + .1); }
      put(boxGeo(.26, 2.4, .26), RM.darkD, 0, FT + FH + 1.2, fz); put(boxGeo(1.2, .26, .26), RM.darkD, 0, FT + FH + 1.6, fz);
      gable(0, 9.75, 0, 3.4, 4.75, 5.2, 0, .05); // a tall gable over the porch
      // two great buttress piers up the screen either side of the window, as on his photo, pinnacles stacked up their fronts
      for (const sx of [-1, 1]) { const x = sx * 5.55;
        put(boxGeo(1.1, FT + 2, 1.0), RM.dark, x, (FT + 2) / 2, fz + .45); put(boxGeo(.8, FT + 6, .7), RM.darkD, x, (FT + 6) / 2, fz + .55);
        for (let u = .5; u < FT; u += 3.6) put(boxGeo(.95, .2, 1.15), RM.darkL, x, u, fz + .45);
        for (const y of [7, 13, 19, 25, 31]) pinnacle(x, y, fz + 1.05, .26, 2.6);
        pinnacle(x, FT + 6, fz + .55, .5, 7); }
    }
    // ---- the two west towers: square stages with buttressed corners, tall pointed openings under gables and upright tracery, an
    // octagonal lantern, and an openwork spire with crockets up every edge and a finial at the top (all out of reach of the fight) ----
    for (const sx of [-1, 1]) {
      const TX = sx * 15.6, TZ = 2.6, TW = 9.0, t2 = TW / 2, TS = 50; // Saimon 2026-12-29: the towers should be the front, as in his photo: wider, taller, the spires far bigger
      put(boxGeo(TW, TS, TW), RM.dark, TX, TS / 2, TZ); solid(TX, TZ, TW, TW, TS, 0, 'wall').mat = RM.dark;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        for (const [ox, oz] of [[1, 0], [0, 1]]) { // two buttresses at each corner, stepping back as they rise
          if (dx === -sx) continue; // not inside the church
          const bx = TX + dx * (t2 - .6) + ox * dx * .9, bz = TZ + dz * (t2 - .6) + oz * dz * .9;
          put(boxGeo(ox ? 1.8 : 1.2, 16, oz ? 1.8 : 1.2), RM.dark, bx, 8, bz); put(boxGeo(ox ? 1.3 : 1.0, 18, oz ? 1.3 : 1.0), RM.dark, bx - ox * dx * .2, 25, bz - oz * dz * .2);
          pinnacle(bx, 16, bz, .35, 3.0); pinnacle(bx - ox * dx * .2, 34, bz - oz * dz * .2, .4, 4.0);
        }
        pinnacle(TX + dx * (t2 - .5), TS, TZ + dz * (t2 - .5), .8, 11);
        for (const y of [10, 17, 24, 31, 38, 44]) pinnacle(TX + dx * (t2 + .25), y, TZ + dz * (t2 + .25), .3, 3.2 + y * .03); // pinnacles stacked up every corner
      }
      for (const y of [8, 21, 34, 44, TS - .2]) put(boxGeo(TW + .3, .35, TW + .3), RM.darkD, TX, y, TZ);
      for (let f = 0; f < 4; f++) { // each face: a tall blind window low, a pair of tall openings above, each under a gable; upright ribs
        const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a), px = TX + nx * (t2 + .02), pz = TZ + nz * (t2 + .02), ex = Math.cos(a), ez = -Math.sin(a);
        const at = (u, o = 0) => [px + ex * u + nx * o, pz + ez * u + nz * o];
        { const [x, z] = at(0); put(new THREE.ShapeGeometry(new THREE.Shape([[-1.5, 9.2]].concat(this.archPts(1.5, 17.0, 2.4, 8)).concat([[1.5, 9.2]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
          gable(x, z, a, 2.0, 18.6, 4.0, nx * .06, nz * .06); }
        for (const s of [-1, 1]) { const [x, z] = at(s * 1.3); put(new THREE.ShapeGeometry(new THREE.Shape([[-.85, 22.5]].concat(this.archPts(.85, 30.0, 1.8, 6)).concat([[.85, 22.5]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
          gable(x, z, a, 1.1, 31.3, 3.0, nx * .06, nz * .06); }
        for (let u = -t2 + .5; u <= t2 - .5; u += .4) { const [x, z] = at(u, .08); const skipLow = Math.abs(u) < 1.6, skipHigh = Math.abs(Math.abs(u) - 1.3) < .95;
          put(boxGeo(.12, skipLow ? 8.4 : 20.5, .16), RM.darkL, x, skipLow ? 4.6 : 10.65, z, 0, a, 0); if (!skipHigh) put(boxGeo(.12, 12, .16), RM.darkL, x, 27.5, z, 0, a, 0); put(boxGeo(.12, TS - 34.6, .16), RM.darkL, x, (TS + 34.6) / 2, z, 0, a, 0); }
        for (let u = -t2 + .7; u < t2 - .5; u += .8) { const pts = this.archPts(.32, 6.4, .7, 4).map(([p, q]) => { const [x, z] = at(u + p, .12); return V(x, q, z); }); tube(pts, .05, RM.darkL); }
        { const [x, z] = at(0); gable(x, z, a, 2.6, 36.0, 4.4, nx * .06, nz * .06); for (const s of [-1, 1]) { const [x2, z2] = at(s * 1.3); put(new THREE.ShapeGeometry(new THREE.Shape([[-.7, 35.0]].concat(this.archPts(.7, 39.0, 1.4, 5)).concat([[.7, 35.0]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x2, 0, z2, 0, a, 0); } }
      }
      // the octagonal lantern and the openwork spire
      const LY = TS, LH = 15, LR = 4.0;
      put(new THREE.CylinderGeometry(LR, LR + .2, LH, 8, 1, true), RM.lattice, TX, LY + LH / 2, TZ, 0, Math.PI / 8, 0); put(new THREE.CylinderGeometry(LR - .7, LR - .6, LH, 8), RM.darkD, TX, LY + LH / 2, TZ, 0, Math.PI / 8, 0); // an open lantern of tracery round a dark core
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + Math.PI / 8; put(boxGeo(.45, LH, .45), RM.dark, TX + Math.sin(a) * (LR + .05), LY + LH / 2, TZ + Math.cos(a) * (LR + .05), 0, a, 0); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = TX + Math.sin(a) * (LR * Math.cos(Math.PI / 8) + .02), z = TZ + Math.cos(a) * (LR * Math.cos(Math.PI / 8) + .02);
        put(new THREE.ShapeGeometry(new THREE.Shape([[-.45, LY + 1.5]].concat(this.archPts(.45, LY + 7.5, 1.2, 5)).concat([[.45, LY + 1.5]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
        gable(x, z, a, .9, LY + LH - 1.6, 2.6, Math.sin(a) * .06, Math.cos(a) * .06);
        const ca = a + Math.PI / 8; pinnacle(TX + Math.sin(ca) * (LR + .3), LY + LH - 1, TZ + Math.cos(ca) * (LR + .3), .3, 4.2); }
      put(new THREE.CylinderGeometry(LR + .35, LR + .35, .4, 8), RM.darkD, TX, LY + LH, TZ, 0, Math.PI / 8, 0);
      const SY = LY + LH, SH = 58;
      put(new THREE.ConeGeometry(LR - .1, SH, 8, 1, true), RM.lattice, TX, SY + SH / 2, TZ, 0, Math.PI / 8, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + Math.PI / 8, cx = Math.sin(a), cz = Math.cos(a), R0 = LR - .1, th = Math.atan2(R0, SH);
        put(boxGeo(.22, Math.hypot(SH, R0) + .2, .22), RM.darkD, TX + cx * R0 / 2, SY + SH / 2, TZ + cz * R0 / 2, -th * cz, 0, th * cx);
        for (let k = 1; k < 26; k++) { const t = k / 26; put(new THREE.ConeGeometry(.2, .7, 4), RM.darkD, TX + cx * (R0 * (1 - t) + .14), SY + SH * t, TZ + cz * (R0 * (1 - t) + .14)); } }
      for (const t of [.12, .26, .42, .58, .74]) put(new THREE.CylinderGeometry((LR - .1) * (1 - t) + .1, (LR - .1) * (1 - t) + .1, .3, 8), RM.darkD, TX, SY + SH * t, TZ, 0, Math.PI / 8, 0);
      // the finial: a stone flower of four leaves and a bud, the spire's top at about 79 m
      const FY = SY + SH; put(boxGeo(.3, 2.6, .3), RM.darkD, TX, FY + 1.3, TZ); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; put(new THREE.ConeGeometry(.22, 1.1, 4), RM.darkD, TX + Math.sin(a) * .55, FY + 1.6, TZ + Math.cos(a) * .55, Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2); }
      put(new THREE.SphereGeometry(.35, 8, 6), RM.darkD, TX, FY + 2.8, TZ);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(TX - 2.4 + k * 1.6, 8.2, TZ + t2 + .2), used: null });
    }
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
      const n0 = g.children.length;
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
      { const cg = new THREE.Group(); cg.position.set(0, 6.12, 0); cg.scale.setScalar(1.3); for (const c of g.children.slice(n0)) { c.position.y -= 6.12; cg.add(c); } g.add(cg); } // the cross stands larger on the beam
      // Mary (blue mantle, white veil) and John (red robe, green mantle), hands together, standing on the beam
      for (const [x, robe, mantle, veil] of [[-1.75, RM.veil, RM.robeBlue, true], [1.75, RM.robeRed, RM.robeGreen, false]]) {
        const y0 = beam.getPoint(.5 + x / 8.4).y + .15, p = new THREE.Group(); p.position.set(x * 1.1, y0, 0); p.scale.setScalar(1.25); p.rotation.y = -Math.sign(x) * .35; g.add(p);
        p.add(Mesh(new THREE.CylinderGeometry(.13, .27, 1.22, 14), robe, 0, .61, 0));
        p.add(Mesh(new THREE.CylinderGeometry(.16, .3, 1.0, 14, 1, true, Math.PI * .15, Math.PI * 1.7), mantle, 0, .62, -.02));
        p.add(Mesh(new THREE.SphereGeometry(.12, 12, 10), C, 0, 1.36, 0));
        p.add(Mesh(new THREE.SphereGeometry(.135, 12, 10, 0, Math.PI * 2, 0, Math.PI * .62), veil ? RM.veil : mantle, 0, 1.38, -.02));
        p.add(Mesh(new THREE.SphereGeometry(.05, 8, 6), C, 0, 1.0, .19)); p.add(Mesh(new THREE.TorusGeometry(.2, .02, 6, 24), G, 0, 1.42, -.1));
      }
      g.position.set(0, CAP - 5.05, ZC + .5); bake(g); }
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
      put(boxGeo(5.6, .3, GZ1 - GZ0), RM.vault, sx * 8.2, GY + .15, (GZ0 + GZ1) / 2); solid(sx * 8.2, (GZ0 + GZ1) / 2, 5.6, GZ1 - GZ0, .3, GY, 'roof').mat = RM.stone;
      put(tplane(5.6, GZ1 - GZ0), H.woodLight, sx * 8.2, GT + .004, (GZ0 + GZ1) / 2, -Math.PI / 2);
      put(boxGeo(.36, .6, GZ1 - GZ0 + .3), RM.stoneD, sx * GE, GY - .1, (GZ0 + GZ1) / 2);
    }
    // the loft: a strip across the front, the middle and both corners run back to the front wall; the stairwells between
    for (const [x, z, w, d] of [[0, 3.5, 21.8, 2], [0, 5.125, 7.2, 1.25], [-9.95, 5.125, 1.9, 1.25], [9.95, 5.125, 1.9, 1.25]]) {
      put(boxGeo(w, .3, d), H.woodDark, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = H.woodDark; put(tplane(w, d), H.woodLight, x, GT + .004, z, -Math.PI / 2);
    }
    put(boxGeo(21.8, .6, .36), RM.stoneD, 0, GY - .1, GZ1 + .1);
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
      const n = 12, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) this.stoneRail(RM, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT);
      for (let k = 0; k < 2; k++) this.stoneRail(RM, sx * (GE + .1 + 2.75 * (k + .5)), GZ0 + .07, 2.75, 0, GT);
    }
    for (let k = 0; k < 5; k++) this.stoneRail(RM, -GE + 2.18 * (k + .5), GZ1 + .1, 2.18, 0, GT);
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
    for (const sx of [-1, 1]) for (const z of [0.1, -6, -12, -18]) pendant(sx * 4.25, 6.0, z); // small lamps hung off the arcade, as in Saimon's photo (no hoop chandeliers in the nave)
    for (const z of [-2.5, -15]) for (const x of [-7.8, 7.8]) hosFan(H, x, 10.0, z, 9 + R() * 4, 1.5);
    for (const sx of [-1, 1]) for (const z of COLZ) hosSconce(H, sx * 4.6, 3.3, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const z of [-21, -15, -9, -3]) pendant(sx * 8.2, 3.45, z); // lanterns under the galleries
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16, 1.8]) hosSconce(H, sx * 10.83, 3.0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) { hosCandleStand(H, sx * 2.4, -27.2, 1.55, .35); hosCandleStand(H, sx * 4.2, -27.2, 1.4, .35); hosCandleStand(H, sx * 10.3, -24.9, 1.6); hosVase(H, sx * 6.5, -27.4, 0, .35); hosVase(H, sx * 9.6, -30.6, 0, .35); }
    for (const sx of [-1, 1]) hosHymnBoard(H, sx * 10.95, 2.4, -26.5, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, 0, 10.4, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 4.55, 4.3, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 4.55, 4.3, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-10.2, 4.6], [10.2, 4.6], [-10.2, -9], [10.2, -9]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (let k = 0; k < 4; k++) hosChair(H, -9.8 + k * .55, -22.6, 0, k);
    // ---- the chapel of glass behind the altar (Saimon, 2026-12-31: "add sacred hall", he chose the glass chapel): the stained-glass
    // hall of the 2026-12-28 version, now a second, smaller hall of its own past the chancel. A doorway in the back wall of each side
    // chapel opens into a short passage, and both passages open into the chapel: tall windows of four colours down both sides, a
    // seven-sided apse of glass, a deep blue vault sown with gold stars and ribbed in gold, slender painted columns, the painted
    // arcade under the windows, a patterned floor with a red runner, and a gilded shrine with a plain gilded cross at the far end.
    // The shrine, the altar and the apse never take a mark; the cross has no collision ----
    {
      const CX = 5.85, CI = 5.6, CZ0 = -35.75, CZA = -42.45, CPZ = [-35.75, -39.1, -42.45], CS = 2.5, CWSP = 9.4, CWH = 2.1;
      const CVS = 11.4, CVH = 5.6, CVAP = CVS + CVH, CRT = 13.8, CRH = 7.2, CNF = 7, AZ0 = ZB - .25, AH = 6.2;
      const mUV = (g, s = 1) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * s, p.getY(i) * s); return g; };
      const AV = []; for (let k = 0; k <= CNF; k++) { const a = k * Math.PI / CNF; AV.push({ a, x: CX * Math.cos(a), z: CZA - CX * Math.sin(a), ux: Math.cos(a), uz: -Math.sin(a) }); }
      // the doorways: each side chapel's back wall opens in a pointed doorway, its foot at the sanctuary's floor
      for (const sx of [-1, 1]) {
        box(sx * 6.375, ZB, 2.05, .5, HT, RM.dark); box(sx * 10.3, ZB, 1.9, .5, HT, RM.dark);
        box(sx * 8.375, ZB, 1.95, .5, HT - 4.35, RM.dark, 4.35);
        put(new THREE.ShapeGeometry(new THREE.Shape([[-.975, 3.6], ...this.archPts(.975, 3.6, .75, 6), [.975, 3.6], [.975, 4.35], [-.975, 4.35]].map(([a, b]) => new THREE.Vector2(a, b)))), RM.dark, sx * 8.375, 0, ZB + .26);
        for (const off of [.3, -.3]) tube([V(sx * 8.375 - .98, 0, ZB + off), V(sx * 8.375 - .98, 3.6, ZB + off)].concat(this.archPts(.98, 3.6, .75, 6).map(([a, b]) => V(sx * 8.375 + a, b, ZB + off))).concat([V(sx * 8.375 + .98, 3.6, ZB + off), V(sx * 8.375 + .98, 0, ZB + off)]), .07, RM.stoneD, 40);
      }
      // the passages: from each doorway round to the chapel, a low room with a starred ceiling and a lamp
      for (const sx of [-1, 1]) {
        box(sx * 8.55, CZ0, 5.9, .5, AH + .4, RM.dark); box(sx * 11.25, (AZ0 + CZ0) / 2, .5, AZ0 - CZ0, AH + .4, RM.dark);
        put(tplane(5.65, AZ0 - CZ0), RM.stars, sx * 8.42, AH, (AZ0 + CZ0) / 2, Math.PI / 2);
        put(tplane(5.65, AZ0 - CZ0), RM.marble, sx * 8.42, .012, (AZ0 + CZ0) / 2, -Math.PI / 2);
        solid(sx * 8.42, (AZ0 + CZ0) / 2, 5.65, AZ0 - CZ0, .4, AH, 'roof');
        box(sx * CX, (AZ0 + CZ0) / 2, .5, AZ0 - CZ0, CRT - AH, RM.dark, AH); // the chapel's wall carries on over the passage
        const l = new THREE.PointLight(0xffd29a, 6, 9, 1.4); l.position.set(sx * 8.4, AH - .6, (AZ0 + CZ0) / 2); level.add(l);
        put(tplane(AZ0 - CZ0 - .2, 3.2), RM.dado, sx * 11.0, 1.6, (AZ0 + CZ0) / 2, 0, -sx * Math.PI / 2, 0);
      }
      // the floor: patterned stone, a red runner up to the shrine, the apse's half-round floor
      put(tplane(CI * 2, AZ0 - CZA), RM.marble, 0, .013, (AZ0 + CZA) / 2, -Math.PI / 2);
      put(mUV(new THREE.CircleGeometry(CX, CNF * 2, 0, Math.PI)), RM.marble, 0, .013, CZA, -Math.PI / 2);
      put(tplane(1.9, AZ0 - CZA + 1.2), RM.runner, 0, .016, (AZ0 + CZA - 1.2) / 2, -Math.PI / 2);
      // the side walls: a tall window of glass in each bay (two lancets that shatter, a quatrefoil eye in the head), the painted arcade below
      const bays = []; for (let i = 0; i < CPZ.length - 1; i++) bays.push({ zc: (CPZ[i] + CPZ[i + 1]) / 2, hw: (CPZ[i] - CPZ[i + 1] - 1.2) / 2 });
      for (const sx of [-1, 1]) {
        const holes = bays.map(({ zc, hw }) => [[zc - hw, CS]].concat(this.archPts(hw, CWSP, CWH, 10).map(([x, y]) => [zc + x, y])).concat([[zc + hw, CS]]));
        const m = new THREE.Mesh(this.wallGeo([[CZA, 0], [CZ0, 0], [CZ0, CRT], [CZA, CRT]], holes), RM.dark); m.position.set(sx * CX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
        solid(sx * CX, (CZ0 + CZA) / 2, .5, CZ0 - CZA, CS, 0, 'wall').mat = RM.dark;
        for (const p of CPZ) solid(sx * CX, p, .5, 1.2, CRT - CS, CS, 'wall').mat = RM.dark;
        solid(sx * CX, (CZ0 + CZA) / 2, .5, CZ0 - CZA, CRT - CWSP - CWH, CWSP + CWH, 'wall').mat = RM.dark;
        bays.forEach(({ zc, hw }, bi) => {
          const n = 2, mw = .14, lw = (hw * 2 - mw) / n, top = CWSP - .9;
          for (let i = 0; i < n; i++) {
            const c = zc - hw + lw / 2 + i * (lw + mw);
            const pn = addPane(level, tplane(lw, top - CS), V(sx * CX, (CS + top) / 2, c), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
            pn.m.material = pn.mat0 = RM.glass[(bi * 2 + i + (sx > 0 ? 1 : 0)) % 4];
            tube(this.archPts(lw / 2, top - .3, .45, 4).map(([x, y]) => V(sx * CX, y, c + x)), .05, RM.darkD);
          }
          put(boxGeo(.22, top - CS + .3, mw), RM.darkD, sx * CX, (CS + top) / 2 + .15, zc);
          const hs = [[zc - hw, top]].concat(this.archPts(hw, CWSP, CWH, 10).map(([x, y]) => [zc + x, y])).concat([[zc + hw, top]]);
          put(new THREE.ShapeGeometry(new THREE.Shape(hs.map(([a, b]) => new THREE.Vector2(a, b)))), RM.glass[(bi + 2) % 4], sx * CX, 0, 0, 0, -Math.PI / 2, 0);
          put(boxGeo(.22, .14, hw * 2), RM.darkD, sx * CX, top + .05, zc);
          put(new THREE.TorusGeometry(.5, .06, 6, 18), RM.darkD, sx * CX, top + 1.35, zc, 0, Math.PI / 2, 0);
          for (const off of [-.3, .3]) tube(this.archPts(hw + .12, CWSP, CWH + .12, 10).map(([x, y]) => V(sx * (CX + off), y, zc + x)), .09, RM.darkD);
        });
        put(tplane(CZ0 - CZA, CS - .1), RM.dado, sx * (CI - .02), (CS - .1) / 2, (CZ0 + CZA) / 2, 0, -sx * Math.PI / 2, 0);
        put(boxGeo(.42, .42, CZ0 - CZA), RM.darkD, sx * (CI - .2), .21, (CZ0 + CZA) / 2); // the stone bench along the wall
      }
      // the apse: seven tall facets of glass on the painted arcade, never marked
      for (let k = 0; k < CNF; k++) {
        const A = AV[k], B = AV[k + 1], L = Math.hypot(B.x - A.x, B.z - A.z), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L;
        const ry = Math.atan2(-dz, dx), nx = dz, nz = -dx, hw2 = L / 2 - .42, top = 8.7, sp = 9.2, ah = 1.7;
        const m = new THREE.Mesh(this.wallGeo([[-L / 2 - .05, 0], [L / 2 + .05, 0], [L / 2 + .05, CRT], [-L / 2 - .05, CRT]], [[[-hw2, CS]].concat(this.archPts(hw2, sp, ah, 8)).concat([[hw2, CS]])]), RM.dark);
        m.position.set(mx, 0, mz); m.rotation.y = ry; bake(m);
        const at = (u, y, o = 0) => V(mx + dx * u + nx * o, y, mz + dz * u + nz * o);
        for (let t = .25; t < 1; t += .5) { const p = at((t - .5) * L, 0); solid(p.x, p.z, 1.3, 1.3, CRT, 0, 'wall').nomark = true; }
        const gs = [[-hw2, CS]].concat(this.archPts(hw2, sp, ah, 8)).concat([[hw2, CS]]);
        put(new THREE.ShapeGeometry(new THREE.Shape(gs.map(([a, b]) => new THREE.Vector2(a, b)))), RM.glass[k % 4], mx, 0, mz, 0, ry, 0);
        put(boxGeo(.12, top - CS, .2), RM.darkD, mx, (CS + top) / 2, mz, 0, ry, 0);
        for (const off of [-.3, .3]) tube(this.archPts(hw2 + .1, sp, ah + .1, 8).map(([x, y]) => at(x, y, off)), .08, RM.darkD);
        const dp = new THREE.Mesh(tplane(L - .1, CS - .1), RM.dado); dp.position.copy(at(0, (CS - .1) / 2, .27)); dp.rotation.y = ry + Math.PI; bake(dp);
      }
      // the columns: clusters of slender painted shafts at each pier, gold capitals
      const shafts = (x, z, nx, nz, i) => {
        const tx = -nz, tz = nx;
        for (const [o, t, r, mt] of [[.18, 0, .14, i % 2 ? RM.pierRed : RM.pierBlue], [.1, .28, .08, i % 2 ? RM.pierBlue : RM.pierRed], [.1, -.28, .08, i % 2 ? RM.pierBlue : RM.pierRed]]) {
          const px = x + nx * o + tx * t, pz = z + nz * o + tz * t;
          put(new THREE.CylinderGeometry(r, r, CVS - .4, 8), mt, px, .4 + (CVS - .4) / 2, pz);
          put(new THREE.CylinderGeometry(r + .12, r, .3, 8), H.gold, px, CVS - .15, pz); put(new THREE.CylinderGeometry(r + .05, r + .08, .4, 8), RM.darkD, px, .2, pz);
          for (const y of [CS - .2, 7.4]) put(new THREE.TorusGeometry(r + .02, .03, 5, 10), H.gold, px, y, pz, Math.PI / 2);
        }
      };
      [AZ0 - .4, CZ0, -39.1, CZA].forEach((p, i) => { for (const sx of [-1, 1]) shafts(sx * CI, p, -sx, 0, i); });
      for (let k = 1; k < CNF; k++) { const A = AV[k]; shafts(A.x - A.ux * .25, A.z - A.uz * .25, -A.ux, -A.uz, k); }
      // the vault: deep blue sown with gold stars, gold ribs and bosses, the apse's half-dome
      put(this.vaultGeo(CI, CVS, CVH, AZ0, CZA), RM.stars, 0, 0, 0);
      { const sy = x => this.archY(CI, CVS, CVH, x) - .1;
        const sRib = (x0, z0, x1, z1, n = 20, r = .1) => { const P = []; for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t; P.push(V(x, sy(x), z0 + (z1 - z0) * t)); } tube(P, r, H.gold); };
        const VZ = [AZ0, CZ0, -39.1, CZA];
        for (const z of VZ.slice(1)) tube(this.archPts(CI, CVS, CVH, 18).map(([x, y]) => V(x, y - .07, z)), .15, H.gold, 36);
        for (let i = 0; i < VZ.length - 1; i++) { for (const s of [-1, 1]) sRib(s * CI, VZ[i], -s * CI, VZ[i + 1]); put(new THREE.SphereGeometry(.3, 12, 10), H.gold, 0, CVAP - .28, (VZ[i] + VZ[i + 1]) / 2); }
        tube([V(0, CVAP - .1, AZ0), V(0, CVAP - .1, (AZ0 + CZA) / 2), V(0, CVAP - .1, CZA)], .11, H.gold);
        const prof = this.archPts(CI, CVS, CVH, 18).slice(0, 19).map(([x, y]) => new THREE.Vector2(-x, y));
        const lg = new THREE.LatheGeometry(prof, CNF * 2, Math.PI / 2, Math.PI), lp = lg.attributes.position, luv = lg.attributes.uv;
        for (let i = 0; i < luv.count; i++) luv.setXY(i, Math.atan2(lp.getX(i), lp.getZ(i)) * CI, lp.getY(i));
        put(lg, RM.stars, 0, 0, CZA);
        for (let k = 1; k < CNF; k++) { const A = AV[k]; tube(prof.map(v => V(A.ux * v.x * .985, v.y - .07, CZA + A.uz * v.x * .985)), .1, H.gold, 26); }
        put(new THREE.SphereGeometry(.36, 12, 10), H.gold, 0, CVAP - .3, CZA);
        solid(0, (AZ0 + CZA) / 2, CI * 2, AZ0 - CZA, .4, CVAP, 'roof'); solid(0, CZA - CX / 2, CI * 2, CX, .4, CVAP, 'roof');
        for (const [z, Lm, y, d] of [[-36, 16, 8, 15], [-43.5, 12, 6.5, 11]]) { const l = new THREE.PointLight(0xffd29a, Lm, d, 1.3); l.position.set(0, y, z); level.add(l); }
      }
      // the sanctuary: a marble step and a rail, the altar, and the gilded shrine before the apse (never marked); the cross on its
      // gable is plain gold with no figure (the crucifix stays on the great hall's altar) and has no collision
      { const sp = [[4.8, CZA - .6]]; for (let k = 1; k < CNF; k++) { const A = AV[k]; sp.push([A.x * .93, A.z + (CZA - A.z) * .07]); } sp.push([-4.8, CZA - .6]);
        const eg = new THREE.ExtrudeGeometry(new THREE.Shape(sp.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: .3, bevelEnabled: false }); eg.rotateX(-Math.PI / 2);
        put(eg, H.marble, 0, 0, 0);
        for (const [x, z, w, d] of [[0, CZA - 2.1, 9.6, 3.0], [0, CZA - 4.6, 5.6, 2.0]]) solid(x, z, w, d, .3, 0, 'wall').nomark = true;
        for (const s of [-1, 1]) { put(boxGeo(3.2, .08, .1), H.gold, s * 2.9, .95, CZA - .45); for (let k = 0; k < 9; k++) put(new THREE.CylinderGeometry(.025, .025, .9, 6), H.gold, s * (1.5 + k * .35), .5, CZA - .45); }
        const g = new THREE.Group(); g.add(Mesh(boxGeo(2.2, .9, .9), H.marble, 0, .45, 0)); g.add(Mesh(boxGeo(2.35, .04, 1.05), H.cloth, 0, .92, 0)); g.add(Mesh(boxGeo(2.37, .4, .02), H.cloth, 0, .72, .53));
        g.position.set(0, .3, CZA - 2.2); bake(g); solid(0, CZA - 2.2, 2.35, 1.05, 1.22, 0, 'wall').nomark = true;
        const G = H.gold, s3 = new THREE.Group();
        s3.add(Mesh(boxGeo(4.2, .7, 1.6), G, 0, .6, 0)); s3.add(Mesh(boxGeo(3.8, 1.9, 1.2), RM.pierBlue, 0, 1.9, -.08));
        for (const x of [-1.95, -.65, .65, 1.95]) s3.add(Mesh(new THREE.CylinderGeometry(.08, .08, 1.9, 8), G, x, 1.9, .58));
        for (const x of [-1.3, 0, 1.3]) s3.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(this.archPts(.6, 2.75, .7, 6).map(([u, v]) => V(x + u, v, .6))), 14, .055, 5), G));
        s3.add(Mesh(boxGeo(4.35, .24, 1.7), G, 0, 3.6, 0));
        const gab = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-2.15, 3.72), new THREE.Vector2(2.15, 3.72), new THREE.Vector2(0, 5.8)])), G); gab.position.z = .75; s3.add(gab);
        for (let k = 1; k < 7; k++) { const t = k / 7; for (const s of [-1, 1]) s3.add(Mesh(new THREE.ConeGeometry(.08, .32, 4), G, s * 2.15 * (1 - t), 3.72 + 2.08 * t + .12, .75)); }
        for (const s of [-1, 1]) { s3.add(Mesh(boxGeo(.24, 2.4, .24), G, s * 2.2, 4.7, .7)); s3.add(Mesh(new THREE.ConeGeometry(.17, 1.2, 4), G, s * 2.2, 6.5, .7)); }
        s3.add(Mesh(boxGeo(1.1, 1.4, .04), RM.icon, 0, 1.95, .56));
        s3.add(Mesh(boxGeo(.14, 1.5, .1), G, 0, 6.55, .75)); s3.add(Mesh(boxGeo(.8, .12, .1), G, 0, 6.85, .75)); // the plain gilded cross on the gable
        s3.position.set(0, .3, CZA - .2); bake(s3); solid(0, CZA - .2, 4.4, 1.7, 3.85, 0, 'wall').nomark = true;
        for (const s of [-1, 1]) { hosCandleStand(H, s * 2.7, CZA - 3.1, 1.45, .3); hosVase(H, s * 1.5, CZA - 1.2, 0, .3); }
      }
      // short pews down both sides of the runner, facing the shrine
      for (const z of [-36.6, -38.0, -39.4, -40.8]) for (const sx of [-1, 1]) hosPew(H, sx * 2.75, z, 3.0, Math.PI);
      for (const sx of [-1, 1]) for (const z of [-37.3, -40.5]) pendant(sx * 3.6, 5.2, z);
      // outside: the dark stone walls carry a steep lead roof with a half-cone over the apse; buttresses at the piers; lean-to roofs over the passages
      { const rr = new THREE.Shape([new THREE.Vector2(-CX - .35, CRT), new THREE.Vector2(CX + .35, CRT), new THREE.Vector2(0, CRT + CRH)]);
        const rg = new THREE.ExtrudeGeometry(rr, { depth: AZ0 - CZA, bevelEnabled: false }); put(rg, RM.lead, 0, 0, CZA);
        put(new THREE.ConeGeometry(CX + .35, CRH, CNF * 2, 1, true, Math.PI / 2, Math.PI), RM.lead, 0, CRT + CRH / 2, CZA, 0, Math.PI, 0);
        for (const [x, z, ux, uz] of [...[CZ0, -39.1].flatMap(z => [[-CX - .5, z, -1, 0], [CX + .5, z, 1, 0]]), ...AV.slice(1, CNF).map(A => [A.x + A.ux * .5, A.z + A.uz * .5, A.ux, A.uz])]) {
          put(boxGeo(.8, CRT - 1, .8), RM.darkD, x, (CRT - 1) / 2, z, 0, Math.atan2(ux, uz), 0); put(new THREE.ConeGeometry(.35, 2, 4), RM.darkD, x, CRT + .5, z, 0, Math.PI / 4, 0);
        }
        for (const sx of [-1, 1]) put(boxGeo(6.3, .12, AZ0 - CZ0 + .6), RM.lead, sx * 8.6, AH + 1.25, (AZ0 + CZ0) / 2, 0, 0, -sx * .28);
        put(boxGeo(.3, .5, AZ0 - CZA), H.gold, 0, CRT + CRH + .1, (AZ0 + CZA) / 2); // gilt cresting along the ridge
      }
    }
    // ---- doves: a flock in the courtyard, more in the rafters that burst out of the door when the police come in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.2], [0, ZF]);
  },
};

export { churchLevel };
