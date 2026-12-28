import '../shahbag/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, irand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, tplane } from '../builder.js';
import { ctex, dhakaMats, stdc } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { gTree, gulshanMats, microbus } from '../gulshan/kit.js';
import { brkClear, brkProp, brkHitDecal, brkReset, hosAim, hosCandleStand, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosHymnBoard, hosMats, hosPew, hosPipe, hosRail, hosSconce, hosSpeaker, hosStandFan, hosTick, hosVase, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';



/* ---- রথ, level ১২: a hostage crisis in an old church in Dhaka. The gang has taken the compound; worshippers and staff are held
   in the pews. Stage one is the courtyard, stage two the hall (the doors go in, the world slows, the doves burst out), stage three
   the boss, বিচ্ছু, with a hostage held in front of him by the vestry door. Built the third time on 2026-12-28 after Saimon's two
   photos: inside, a chapel of tall stained glass under a blue vault of gold stars with a gilded shrine in the apse; outside, dark
   stone with two openwork spires. The church has two floors: narrow galleries along both side walls and a loft over the door,
   reached by stairs beside the door, where the gang posts gunmen behind breakable gilded parapets. Not point-symmetric: it is a
   mission, not a 4v4 map ---- */
const churchLevel = {
  name: 'রথ', sky: ['#7d858e', '#c4c0b8'], fog: [0xb9b6b0, 40, 190], sun: [0xf0e6d8, 2.2], hemi: [0xdcd6d0, 0x4a4038, 1.05],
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
          hosGal(-9.3, -13, 'carbine', { y: 4.7, ex: 8.6, z0: -23.4, z1: 2.1, rz: 2.6, rx: 7 }), hosGal(9.3, -5, 'smg', { y: 4.7, ex: 8.6, z0: -23.4, z1: 2.1, rz: 2.6, rx: 7 }), hosGal(2.6, 2.95, 'carbine', { y: 4.7, ex: 8.6, z0: -23.4, z1: 2.1, rz: 2.6, rx: 7 })],
        civ0: 0, hostages: [[-2.6, -11.04, Math.PI, 'seat'], [3.5, -11.04, Math.PI, 'seat'], [-7.6, -13.04, Math.PI, 'seat'], [6.9, -15.04, Math.PI, 'seat'], [-3.4, -17.04, Math.PI, 'seat'], [0.6, -9.2, 0, 'kneel']],
        lines: [['নুসরাত', 'আমরা দরজায় আছি, পেছন সামলাচ্ছি। আপনি এগোন!', 3.4], ['কন্ট্রোল রুম', 'সাবধান! ওপরের গ্যালারিতেও লোক আছে, দুই পাশে আর দরজার ওপরে।', 4]],
        clearLine: 'প্রার্থনাঘর পরিষ্কার! জিম্মিদের বাঁধন খুলে দিন, ওরা নিজেরাই দরজা দিয়ে বেরিয়ে যাবে।' },
      { id: 'boss', title: 'বিচ্ছু', player: [0, -6, Math.PI * 0], doorOpen: true, obj: ['বিচ্ছুকে থামান', 'ও একজন জিম্মিকে সামনে ধরে আছে · মাথায় নিখুঁত গুলি · F চাপলে ঝাঁপ'],
        allies: [[-.5, 1, [-1.4, -2, 1.4, 4]], [.5, 2.6, [-1.4, -2, 1.4, 4]]],
        leader: [8.3, -22.5, [7.8, -23.2, 9.2, -21.8], 'smg'], leaderZone2: [-9, -25, 9, -20],
        foes: [[-6.5, -22.5, [-9, -23.4, -3, -20.5]], [-3, -22.8, [-4.5, -23.4, -1.5, -20.5]], hosGal(-9.3, -19, 'kestrel', { y: 4.7, ex: 8.6, z0: -23.4, z1: 2.1, rz: 2.6, rx: 7 }), hosGal(9.3, -17.5, 'carbine', { y: 4.7, ex: 8.6, z0: -23.4, z1: 2.1, rz: 2.6, rx: 7 })],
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
      rib: std(ashlar('#6e5a3e', 140, 156, 26, 66), { roughness: .8 }),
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
      dark: std(ashlar('#4f4b46', 104, 122, 5, 12), { roughness: .9 }), darkD: std(ashlar('#3e3b37', 84, 100, 4, 10), { roughness: .9 }), darkL: std(ashlar('#77716a', 140, 156, 6, 14), { roughness: .85 }),
      lattice: new THREE.MeshStandardMaterial({ map: latT, color: 0x5a5650, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }), lead: std(leadT, { roughness: .55, metalness: .2 }),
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
    // ---- the church, third version (Saimon's two photos, 2026-12-28). Inside, a chapel of glass: one tall hall whose side walls are
    // almost all stained glass between slender painted columns, a deep blue vault sown with gold stars and ribbed in gold, a painted
    // arcade of red and gold under the windows, a patterned stone floor, and a seven-sided apse of glass with a gilded shrine where
    // the crucifix stands. Galleries (narrow now, along the side walls under the windows) and the loft over the door keep the
    // gang's gunmen upstairs. Outside, dark weathered stone: two openwork spires flank the front, pinnacles crown every buttress,
    // pointed gables rise over the windows, and a steep lead roof carries a slender spire ----
    const WX = 11.25, WI = WX - .25, ZF = 6, ZA = -24, PZ = [6, 0, -6, -12, -18, -24];
    const SILL = 5.9, WSP = 16.0, WH = 3.3, VS = 19.5, VH = 12.5, VAP = VS + VH, RT = 26, RH = 15, RA = 11.25, NF = 7;
    const RM = this._rm || (this._rm = { ...this.rothaMats(), ...this.rothaMats3() });
    const tube = (pts, r, m, segs) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs || Math.max(8, pts.length * 2), r, 6), m, 0, 0, 0);
    const mUV = (g, s = 1) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * s, p.getY(i) * s); return g; };
    // the apse's corners: a half of a fourteen-sided figure round (0, ZA); facet k runs from corner k to corner k + 1
    const AV = []; for (let k = 0; k <= NF; k++) { const a = k * Math.PI / NF; AV.push({ a, x: RA * Math.cos(a), z: ZA - RA * Math.sin(a), ux: Math.cos(a), uz: -Math.sin(a) }); }
    // ---- floors: patterned stone, a red runner down the middle, the apse's half-round floor ----
    put(tplane(22.5, ZF - ZA), RM.marble, 0, .013, (ZF + ZA) / 2, -Math.PI / 2);
    put(mUV(new THREE.CircleGeometry(RA, NF * 2, 0, Math.PI)), RM.marble, 0, .013, ZA, -Math.PI / 2);
    put(tplane(3.1, ZF - ZA - 1.4), RM.runner, 0, .016, (ZF + ZA - 1.4) / 2, -Math.PI / 2);
    // ---- the west wall: the doorway and the rose window above the loft ----
    const WW = 4.2, WS0 = 8.6, WSP2 = 17.5, WH2 = 5.0; // the west window: tall and pointed, six lights, over the loft
    { const hole = [[-WW, WS0]].concat(this.archPts(WW, WSP2, WH2, 14)).concat([[WW, WS0]]);
      const m = new THREE.Mesh(this.wallGeo([[-11.5, 0], [-1.75, 0], [-1.75, 4.2], [1.75, 4.2], [1.75, 0], [11.5, 0], [11.5, RT], [-11.5, RT]], [hole]), RM.dark); m.position.set(0, 0, ZF); bake(m);
      for (const sx of [-1, 1]) solid(sx * 6.625, ZF, 9.75, .5, RT, 0, 'wall').mat = RM.dark;
      solid(0, ZF, 3.5, .5, RT - 4.2, 4.2, 'wall').mat = RM.dark;
      put(new THREE.ShapeGeometry(new THREE.Shape(hole.map(([x, y]) => new THREE.Vector2(x, y)))), RM.glass[0], 0, 0, ZF);
      for (let i = 1; i < 6; i++) put(boxGeo(.14, WSP2 - WS0 - .8, .3), RM.darkD, -WW + i * WW / 3, (WS0 + WSP2 - .8) / 2, ZF);
      for (let i = 0; i < 6; i++) tube(this.archPts(WW / 6 - .07, WSP2 - 1.5, .8, 4).map(([x, y]) => V(-WW + (i + .5) * WW / 3 + x, y, ZF)), .06, RM.darkD);
      put(boxGeo(WW * 2, .16, .3), RM.darkD, 0, WSP2 - .7, ZF);
      for (const [x, y, r] of [[-2.1, WSP2 + .9, 1.25], [2.1, WSP2 + .9, 1.25], [0, WSP2 + 3.0, 1.3]]) put(new THREE.TorusGeometry(r, .08, 6, 22), RM.darkD, x, y, ZF);
      for (const off of [-.3, .3]) tube(this.archPts(WW + .15, WSP2, WH2 + .15, 14).map(([x, y]) => V(x, y, ZF + off)), .14, RM.darkD);
    }
    // ---- the side walls: one great window in each bay, from just over the galleries nearly to the vault; the vestry doorway east ----
    const VZ0 = -23.6, VZ1 = -21.4, bays = [];
    for (let i = 0; i < PZ.length - 1; i++) { const zA = PZ[i], zB = PZ[i + 1]; bays.push({ zc: (zA + zB) / 2, hw: (zA - zB - 1.3) / 2 }); }
    for (const sx of [-1, 1]) {
      const pts = [[ZA, 0]]; if (sx > 0) pts.push([VZ0, 0], [VZ0, 2.4], [VZ1, 2.4], [VZ1, 0]); pts.push([ZF + .25, 0], [ZF + .25, RT], [ZA, RT]);
      const holes = bays.map(({ zc, hw }) => [[zc - hw, SILL]].concat(this.archPts(hw, WSP, WH, 10).map(([x, y]) => [zc + x, y])).concat([[zc + hw, SILL]]));
      const m = new THREE.Mesh(this.wallGeo(pts, holes), RM.dark); m.position.set(sx * WX, 0, 0); m.rotation.y = -Math.PI / 2; bake(m);
      if (sx < 0) solid(-WX, (ZA + ZF + .25) / 2, .5, ZF + .25 - ZA, SILL, 0, 'wall').mat = RM.dark;
      else { solid(WX, (ZA + VZ0) / 2, .5, VZ0 - ZA, SILL, 0, 'wall').mat = RM.dark; solid(WX, (VZ1 + ZF + .25) / 2, .5, ZF + .25 - VZ1, SILL, 0, 'wall').mat = RM.dark; solid(WX, (VZ0 + VZ1) / 2, .5, VZ1 - VZ0, SILL - 2.4, 2.4, 'wall').mat = RM.dark; }
      for (const p of PZ) solid(sx * WX, p, .5, 1.3, RT - SILL, SILL, 'wall').mat = RM.dark;
      solid(sx * WX, (ZA + ZF) / 2, .5, ZF - ZA, RT - WSP - WH, WSP + WH, 'wall').mat = RM.dark;
      bays.forEach(({ zc, hw }, bi) => {
        // four lancets of glass that shatter, mullions between them, the head filled with glass and tracery: two foils and an eye
        const n = 4, mw = .14, lw = (hw * 2 - mw * (n - 1)) / n, top = WSP - 1.0;
        for (let i = 0; i < n; i++) {
          const c = zc - hw + lw / 2 + i * (lw + mw);
          const pn = addPane(level, tplane(lw, top - SILL), V(sx * WX, (SILL + top) / 2, c), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
          pn.m.material = pn.mat0 = RM.glass[(bi + i + (sx > 0 ? 2 : 0)) % 4];
          tube(this.archPts(lw / 2, top - .35, .55, 4).map(([x, y]) => V(sx * WX, y, c + x)), .055, RM.darkD);
          if (i) put(boxGeo(.22, top - SILL + .3, mw), RM.darkD, sx * WX, (SILL + top) / 2 + .15, c - lw / 2 - mw / 2);
        }
        const hs = [[zc - hw, top]].concat(this.archPts(hw, WSP, WH, 10).map(([x, y]) => [zc + x, y])).concat([[zc + hw, top]]);
        put(new THREE.ShapeGeometry(new THREE.Shape(hs.map(([a, b]) => new THREE.Vector2(a, b)))), RM.glass[(bi + 1) % 4], sx * WX, 0, 0, 0, -Math.PI / 2, 0);
        put(boxGeo(.22, .14, hw * 2), RM.darkD, sx * WX, top + .05, zc);
        for (const [dz, y, r] of [[-hw * .48, top + 1.15, .72], [hw * .48, top + 1.15, .72], [0, top + 2.75, .9]]) put(new THREE.TorusGeometry(r, .065, 6, 20), RM.darkD, sx * WX, y, zc + dz, 0, Math.PI / 2, 0);
        for (const off of [-.3, .3]) tube(this.archPts(hw + .12, WSP, WH + .12, 10).map(([x, y]) => V(sx * (WX + off), y, zc + x)), .1, RM.darkD);
      });
      // the painted arcade under the galleries
      put(tplane(ZF - .25 - ZA, 4.4), RM.dado, sx * (WI - .02), 2.2, (ZF - .25 + ZA) / 2, 0, -sx * Math.PI / 2, 0);
      put(boxGeo(.45, .42, ZF - .25 - ZA), RM.darkD, sx * (WI - .22), .21, (ZF - .25 + ZA) / 2); // the stone bench along the wall
    }
    // ---- the apse: seven tall facets of glass on a painted arcade, the gilded shrine before them ----
    for (let k = 0; k < NF; k++) {
      const A = AV[k], B = AV[k + 1], L = Math.hypot(B.x - A.x, B.z - A.z), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L;
      const ry = Math.atan2(-dz, dx), nx = dz, nz = -dx; // n points into the church
      const hw2 = L / 2 - .7, top = 15.4, sp = 16.2, ah = 3.0;
      const m = new THREE.Mesh(this.wallGeo([[-L / 2 - .05, 0], [L / 2 + .05, 0], [L / 2 + .05, RT], [-L / 2 - .05, RT]], [[[-hw2, SILL]].concat(this.archPts(hw2, sp, ah, 8)).concat([[hw2, SILL]])]), RM.dark);
      m.position.set(mx, 0, mz); m.rotation.y = ry; bake(m);
      const at = (u, y, o = 0) => V(mx + dx * u + nx * o, y, mz + dz * u + nz * o);
      for (let t = .125; t < 1; t += .25) { const p = at((t - .5) * L, 0); solid(p.x, p.z, 1.3, 1.3, RT, 0, 'wall').nomark = true; }
      const gs = [[-hw2, SILL]].concat(this.archPts(hw2, sp, ah, 8)).concat([[hw2, SILL]]);
      put(new THREE.ShapeGeometry(new THREE.Shape(gs.map(([a, b]) => new THREE.Vector2(a, b)))), RM.glass[k % 4], mx, 0, mz, 0, ry, 0);
      put(boxGeo(.14, top - SILL, .22), RM.darkD, mx, (SILL + top) / 2, mz, 0, ry, 0);
      for (const s2 of [-1, 1]) tube(this.archPts(hw2 / 2 - .07, top - .4, .7, 4).map(([x, y]) => at(s2 * hw2 / 2 + x, y)), .055, RM.darkD);
      put(new THREE.TorusGeometry(.62, .065, 6, 18), RM.darkD, at(0, top + 1.25).x, top + 1.25, at(0, 0).z, 0, ry, 0);
      for (const off of [-.3, .3]) tube(this.archPts(hw2 + .12, sp, ah + .12, 8).map(([x, y]) => at(x, y, off)), .1, RM.darkD);
      const dp = new THREE.Mesh(tplane(L - .1, 4.4), RM.dado); dp.position.copy(at(0, 2.2, .27)); dp.rotation.y = ry + Math.PI; bake(dp);
    }
    // ---- the columns: at every pier a cluster of slender painted shafts runs from the floor to the vault, gold capitals at the top ----
    const shafts = (x, z, nx, nz, i) => {
      const tx = -nz, tz = nx, base = (o, t) => [x + nx * o + tx * t, z + nz * o + tz * t];
      for (const [o, t, r, m] of [[.2, 0, .17, i % 2 ? RM.pierRed : RM.pierBlue], [.12, .34, .1, i % 2 ? RM.pierBlue : RM.pierRed], [.12, -.34, .1, i % 2 ? RM.pierBlue : RM.pierRed]]) {
        const [px, pz] = base(o, t);
        put(new THREE.CylinderGeometry(r, r, VS - .5, 8), m, px, .5 + (VS - .5) / 2, pz);
        put(new THREE.CylinderGeometry(r + .14, r, .34, 8), H.gold, px, VS - .17, pz); put(new THREE.CylinderGeometry(r + .06, r + .1, .5, 8), RM.darkD, px, .25, pz);
        for (const y of [SILL - .3, 12.5]) put(new THREE.TorusGeometry(r + .02, .03, 5, 10), H.gold, px, y, pz, Math.PI / 2);
      }
    };
    PZ.forEach((p, i) => { for (const sx of [-1, 1]) if (p !== ZF) shafts(sx * WI, p, -sx, 0, i); });
    for (let k = 1; k < NF; k++) { const A = AV[k]; shafts(A.x - A.ux * .25, A.z - A.uz * .25, -A.ux, -A.uz, k); }
    // ---- the vault: deep blue with gold stars; gold transverse and diagonal ribs and a ridge rib, gold bosses; the apse's half-dome
    // of the same blue with its ribs running down to each column ----
    { put(this.vaultGeo(RA, VS, VH, ZF - .26, ZA), RM.stars, 0, 0, 0);
      const sy = x => this.archY(RA, VS, VH, x) - .1;
      const sRib = (x0, z0, x1, z1, n = 24, r = .13) => { const P = []; for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t; P.push(V(x, sy(x), z0 + (z1 - z0) * t)); } tube(P, r, H.gold); };
      for (const z of PZ.slice(1)) tube(this.archPts(RA, VS, VH, 20).map(([x, y]) => V(x, y - .08, z)), .2, H.gold, 40);
      for (let i = 0; i < PZ.length - 1; i++) { const zA = PZ[i], zB = PZ[i + 1]; for (const s of [-1, 1]) sRib(s * RA, zA, -s * RA, zB); put(new THREE.SphereGeometry(.42, 12, 10), H.gold, 0, VAP - .35, (zA + zB) / 2); }
      tube([V(0, VAP - .12, ZF - .26), V(0, VAP - .12, (ZF + ZA) / 2), V(0, VAP - .12, ZA)], .14, H.gold);
      const cap = this.archPts(RA, VS, VH, 20); put(new THREE.ShapeGeometry(new THREE.Shape(cap.map(p => new THREE.Vector2(p[0], p[1])))), RM.stars, 0, 0, ZF - .27);
      // the half-dome over the apse, turned about its centre
      const prof = this.archPts(RA, VS, VH, 20).slice(0, 21).map(([x, y]) => new THREE.Vector2(-x, y));
      const lg = new THREE.LatheGeometry(prof, NF * 2, Math.PI / 2, Math.PI), lp = lg.attributes.position, luv = lg.attributes.uv;
      for (let i = 0; i < luv.count; i++) luv.setXY(i, Math.atan2(lp.getX(i), lp.getZ(i)) * RA, lp.getY(i));
      put(lg, RM.stars, 0, 0, ZA);
      for (let k = 1; k < NF; k++) { const A = AV[k]; tube(prof.map(v => V(A.ux * v.x * .985, v.y - .08, ZA + A.uz * v.x * .985)), .13, H.gold, 30); }
      put(new THREE.SphereGeometry(.5, 12, 10), H.gold, 0, VAP - .4, ZA);
      solid(0, (ZF + ZA) / 2, 22.5, ZF - ZA, .4, VAP, 'roof'); solid(0, ZA - RA / 2, 22.5, RA, .4, VAP, 'roof'); // bullets fired up stop at the vault
      for (const [z, L, y, d] of [[-2, 30, 10, 30], [-16, 30, 10, 30], [-30, 16, 8, 14]]) { const l = new THREE.PointLight(0xffd29a, L, d, 1.3); l.position.set(0, y, z); level.add(l); } // warm lamps hidden in the hall and the apse
    }
    // ---- the vestry door in the east wall near the front, a small room behind it ----
    { put(boxGeo(.52, 2.4, 2.2), H.door, WX + .02, 1.2, -22.5);
      box(14.25, -23.9, 6, .4, 3.2, H.plasterBlue); box(14.25, -17.25, 6, .4, 3.2, H.plasterBlue); box(17.25, -20.575, .4, 7.05, 3.2, H.plasterBlue); put(boxGeo(6.4, .2, 7.2), M.roofTin, 14.3, 3.3, -20.575); }
    // ---- outside: buttresses with pinnacles at every pier, a pointed gable over every window, a pierced parapet, the steep lead roof
    // with a slender spire over the apse, and the west front between its two openwork spires ----
    const pinnacle = (x, y, z, r, h, m = RM.darkD) => { put(new THREE.ConeGeometry(r, h, 4), m, x, y + h / 2, z, 0, Math.PI / 4, 0); for (let k = 1; k < 4; k++) { const t = k / 4; put(new THREE.ConeGeometry(r * .32, r * .9, 4), m, x + (1 - t) * r * .8, y + h * t, z); put(new THREE.ConeGeometry(r * .32, r * .9, 4), m, x - (1 - t) * r * .8, y + h * t, z); } put(new THREE.SphereGeometry(r * .35, 6, 5), m, x, y + h + r * .2, z); };
    const buttress = (x, z, ux, uz, D, W) => { // ux,uz: outward
      const ry = Math.atan2(-uz, ux);
      put(boxGeo(D, 17, W), RM.dark, x + ux * D / 2, 8.5, z + uz * D / 2, 0, ry, 0);
      put(boxGeo(D * .65, RT + 1.2 - 17, W * .82), RM.dark, x + ux * D * .33, (17 + RT + 1.2) / 2, z + uz * D * .33, 0, ry, 0);
      put(boxGeo(D * 1.05, .35, W * 1.08), RM.darkD, x + ux * D / 2, 17.1, z + uz * D / 2, 0, ry, 0);
      pinnacle(x + ux * D * .33, RT + 1.2, z + uz * D * .33, .55, 7.5);
      for (const s of [-1, 1]) pinnacle(x + ux * D * .33 - uz * s * W * .45, RT + 1.2, z + uz * D * .33 + ux * s * W * .45, .2, 2.6);
      // a little gabled niche on its face
      put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1.4)])), RM.darkD, x + ux * (D + .02), 12, z + uz * (D + .02), 0, ry + Math.PI / 2, 0);
    };
    for (const sx of [-1, 1]) for (const p of PZ) {
      if (p >= 0 || (sx > 0 && p < -16.5)) continue; // the front corners belong to the towers; the vestry stands east of the last bays
      buttress(sx * (WX + .25), p, sx, 0, 2.1, 1.3); solid(sx * (WX + .25 + 1.05), p, 2.1, 1.3, 17, 0, 'wall').mat = RM.dark;
    }
    for (let k = 1; k < NF; k++) { const A = AV[k]; buttress(A.x + A.ux * .25, A.z + A.uz * .25, A.ux, A.uz, 1.05, 1.2); const c = V(A.x + A.ux * .8, 0, A.z + A.uz * .8); solid(c.x, c.z, 1.1, 1.1, 17, 0, 'wall').mat = RM.dark; }
    // the gables over the windows and the parapet along the eaves
    const gable = (cx, cz, ry, w, y0, h, ox, oz) => {
      put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, h)])), RM.dark, cx, y0, cz, 0, ry, 0);
      const ex = Math.cos(ry), ez = -Math.sin(ry);
      for (let k = 1; k < 7; k++) { const t = k / 7; for (const s of [-1, 1]) put(new THREE.ConeGeometry(.12, .45, 4), RM.darkL, cx + ex * s * w * (1 - t) + ox, y0 + h * t + .2, cz + ez * s * w * (1 - t) + oz); }
      put(new THREE.SphereGeometry(.22, 6, 5), RM.darkD, cx + ox, y0 + h + .25, cz + oz); put(new THREE.ConeGeometry(.16, .9, 4), RM.darkD, cx + ox, y0 + h + .75, cz + oz);
      put(new THREE.TorusGeometry(.6, .07, 5, 14), RM.darkL, cx + ox * .5, y0 + h * .38, cz + oz * .5, 0, ry, 0);
    };
    for (const sx of [-1, 1]) {
      bays.forEach(({ zc, hw }, bi) => { if (bi) gable(sx * (WX + .3), zc, sx * Math.PI / 2, hw + .2, WSP + WH + .5, 7.5, sx * .05, 0); });
      put(boxGeo(.5, 1.1, ZF - ZA + .5), RM.darkD, sx * (WX + .05), RT + .55, (ZF + ZA) / 2);
      for (let z = ZA + .6; z < ZF; z += .9) put(new THREE.ConeGeometry(.09, .4, 4), RM.darkD, sx * (WX + .05), RT + 1.3, z);
    }
    for (let k = 0; k < NF; k++) { const A = AV[k], B = AV[k + 1], L = Math.hypot(B.x - A.x, B.z - A.z), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, ry = Math.atan2(-dz, dx);
      gable(mx - dz * .3, mz + dx * .3, ry, L / 2 - .5, 19.0, 7.5, -dz * .05, dx * .05); put(boxGeo(L, 1.1, .5), RM.darkD, mx, RT + .55, mz, 0, ry, 0); }
    // the roof: lead over the hall, a half-cone over the apse, gilt cresting along the ridge, and the slender spire over the apse
    for (const sx of [-1, 1]) put(boxGeo(Math.hypot(11.9, RH) + .3, .3, ZF + .3 - ZA), RM.lead, sx * 5.95, RT + RH / 2, (ZF + .3 + ZA) / 2, 0, 0, -sx * Math.atan2(RH, 11.9));
    put(new THREE.ConeGeometry(11.95, RH, NF, 1, true, Math.PI / 2, Math.PI), RM.lead, 0, RT + RH / 2, ZA);
    for (let z = ZA; z < ZF; z += 1.2) put(new THREE.ConeGeometry(.12, .7, 4), H.gold, 0, RT + RH + .3, z);
    { const fy = RT + RH - 1.5; put(new THREE.CylinderGeometry(1.0, 1.1, 7, 8), RM.darkD, 0, fy + 3.5, ZA); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; put(boxGeo(.3, 4.5, .06), H.blackP, Math.sin(a) * 1.06, fy + 3.6, ZA + Math.cos(a) * 1.06, 0, a, 0); }
      put(new THREE.ConeGeometry(1.1, 14, 8), RM.lead, 0, fy + 14, ZA); put(new THREE.SphereGeometry(.3, 8, 6), H.gold, 0, fy + 21.2, ZA); put(boxGeo(.12, 1.4, .12), H.gold, 0, fy + 22, ZA); put(boxGeo(.7, .12, .12), H.gold, 0, fy + 22.2, ZA); }
    // the west front: its gable with crockets and a cross, the deep pointed doorway with a tall gable over it, dense upright tracery
    { const sh = new THREE.Shape([new THREE.Vector2(-11.75, RT), new THREE.Vector2(11.75, RT), new THREE.Vector2(0, RT + RH)]); put(new THREE.ShapeGeometry(sh), RM.dark, 0, 0, ZF + .26);
      for (let k = 1; k < 12; k++) { const t = k / 12; for (const s of [-1, 1]) put(new THREE.ConeGeometry(.18, .6, 4), RM.darkD, s * 11.75 * (1 - t), RT + RH * t + .3, ZF + .3); }
      put(boxGeo(.22, 2.2, .22), RM.darkD, 0, RT + RH + 1.1, ZF + .3); put(boxGeo(1.1, .22, .22), RM.darkD, 0, RT + RH + 1.5, ZF + .3);
      for (let x = -10.9; x <= 10.9; x += .45) { // upright tracery ribs, clear of the window and the doorway
        let a = 4.6; const b = RT + RH * (1 - Math.abs(x) / 11.75) - .4;
        if (Math.abs(x) < 3.8) a = 11.2;
        if (Math.abs(x) < WW + .45) { put(boxGeo(.12, Math.max(.1, WS0 - .4 - a), .18), RM.darkL, x, (a + WS0 - .4) / 2, ZF + .34); a = this.archY(WW + .45, WSP2, WH2 + .45, Math.min(Math.abs(x), WW + .44)) + .3; }
        if (b > a) put(boxGeo(.12, b - a, .18), RM.darkL, x, (a + b) / 2, ZF + .34);
      }
      for (let y = 6; y < RT; y += 4.2) { put(boxGeo(23, .22, .3), RM.darkL, 0, y, ZF + .36); for (let x = -10.9; x < 11; x += .9) if (Math.abs(x) > WW + .5 || y < WS0 - 1) tube(this.archPts(.36, y - .9, .6, 4).map(([p, q]) => V(x + .45 + p, q, ZF + .38)), .045, RM.darkL); } // horizontal bands of blind tracery
      gable(0, ZF + .4, 0, WW + .6, WSP2 + WH2 - 1.5, 9.0, 0, .05);
      for (const r of [0, .3, .6]) tube(this.archPts(1.95 + r, 4.2, 1.8 + r, 10).map(([x, y]) => V(x, y, ZF + .32 + r)), .13, RM.darkD);
      put(new THREE.ShapeGeometry(new THREE.Shape(this.archPts(1.75, 4.2, 1.6, 10).map(p => new THREE.Vector2(p[0], p[1])))), H.gold, 0, 0, ZF + .27);
    }
    // the porch: two columns and a tall pointed gable over the doorway (the gang's cover in the courtyard)
    for (const sx of [-1, 1]) { put(new THREE.CylinderGeometry(.24, .28, 4.4, 14), RM.dark, sx * 2.6, 2.2, 8.8); solid(sx * 2.6, 8.8, .5, .5, 4.4, 0, 'wall').mat = RM.dark; pinnacle(sx * 3.35, 4.75, 9.6, .3, 3.2); }
    put(boxGeo(6.6, .35, 3.6), RM.darkD, 0, 4.58, 7.9); solid(0, 7.9, 6.6, 3.6, .35, 4.4, 'roof');
    gable(0, 9.71, 0, 3.35, 4.75, 6.0, 0, .05);
    for (const s of [-1, 1]) put(boxGeo(Math.hypot(3.45, 6.0) + .1, .2, 3.9), RM.lead, s * 1.68, 7.75, 7.9, 0, 0, -s * Math.atan2(6.0, 3.35));
    tube(this.archPts(2.35, 2.5, 1.85, 10).map(([x, y]) => V(x, y, 9.62)), .13, RM.darkD);
    for (let k = 0; k < 6; k++) PIGEON.perches.push({ p: V(-2.8 + k * 1.1, 4.78, 9.6), used: null });
    // ---- the two west towers: square stages with buttressed corners, tall pointed openings under gables and upright tracery, an
    // octagonal lantern, and an openwork spire with crockets up every edge and a finial at the top (all out of reach of the fight) ----
    for (const sx of [-1, 1]) {
      const TX = sx * 15.0, TZ = 2.5, TW = 7.5, t2 = TW / 2, TS = 46;
      put(boxGeo(TW, TS, TW), RM.dark, TX, TS / 2, TZ); solid(TX, TZ, TW, TW, TS, 0, 'wall').mat = RM.dark;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        for (const [ox, oz] of [[1, 0], [0, 1]]) { // two buttresses at each corner, stepping back as they rise
          if (dx === -sx) continue; // not inside the church
          const bx = TX + dx * (t2 - .6) + ox * dx * .9, bz = TZ + dz * (t2 - .6) + oz * dz * .9;
          put(boxGeo(ox ? 1.8 : 1.2, 16, oz ? 1.8 : 1.2), RM.dark, bx, 8, bz); put(boxGeo(ox ? 1.3 : 1.0, 18, oz ? 1.3 : 1.0), RM.dark, bx - ox * dx * .2, 25, bz - oz * dz * .2);
          pinnacle(bx, 16, bz, .35, 3.0); pinnacle(bx - ox * dx * .2, 34, bz - oz * dz * .2, .4, 4.0);
        }
        pinnacle(TX + dx * (t2 - .5), TS, TZ + dz * (t2 - .5), .7, 9);
      }
      for (const y of [8, 21, 34, 40, TS - .2]) put(boxGeo(TW + .3, .35, TW + .3), RM.darkD, TX, y, TZ);
      for (let f = 0; f < 4; f++) { // each face: a tall blind window low, a pair of tall openings above, each under a gable; upright ribs
        const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a), px = TX + nx * (t2 + .02), pz = TZ + nz * (t2 + .02), ex = Math.cos(a), ez = -Math.sin(a);
        const at = (u, o = 0) => [px + ex * u + nx * o, pz + ez * u + nz * o];
        { const [x, z] = at(0); put(new THREE.ShapeGeometry(new THREE.Shape([[-1.5, 9.2]].concat(this.archPts(1.5, 17.0, 2.4, 8)).concat([[1.5, 9.2]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
          gable(x, z, a, 2.0, 18.6, 4.0, nx * .06, nz * .06); }
        for (const s of [-1, 1]) { const [x, z] = at(s * 1.3); put(new THREE.ShapeGeometry(new THREE.Shape([[-.85, 22.5]].concat(this.archPts(.85, 30.0, 1.8, 6)).concat([[.85, 22.5]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
          gable(x, z, a, 1.1, 31.3, 3.0, nx * .06, nz * .06); }
        for (let u = -t2 + .5; u <= t2 - .5; u += .4) { const [x, z] = at(u, .08); const skipLow = Math.abs(u) < 1.6, skipHigh = Math.abs(Math.abs(u) - 1.3) < .95;
          put(boxGeo(.12, skipLow ? 8.4 : 20.5, .16), RM.darkL, x, skipLow ? 4.6 : 10.65, z, 0, a, 0); if (!skipHigh) put(boxGeo(.12, 12, .16), RM.darkL, x, 27.5, z, 0, a, 0); put(boxGeo(.12, 5.4, .16), RM.darkL, x, 42.9, z, 0, a, 0); }
        for (let u = -t2 + .7; u < t2 - .5; u += .8) { const pts = this.archPts(.32, 6.4, .7, 4).map(([p, q]) => { const [x, z] = at(u + p, .12); return V(x, q, z); }); tube(pts, .05, RM.darkL); }
        { const [x, z] = at(0); gable(x, z, a, 2.6, 36.0, 4.4, nx * .06, nz * .06); for (const s of [-1, 1]) { const [x2, z2] = at(s * 1.3); put(new THREE.ShapeGeometry(new THREE.Shape([[-.7, 35.0]].concat(this.archPts(.7, 39.0, 1.4, 5)).concat([[.7, 35.0]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x2, 0, z2, 0, a, 0); } }
      }
      // the octagonal lantern and the openwork spire
      const LY = TS, LH = 13, LR = 3.3;
      put(new THREE.CylinderGeometry(LR, LR + .2, LH, 8), RM.dark, TX, LY + LH / 2, TZ, 0, Math.PI / 8, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = TX + Math.sin(a) * (LR * Math.cos(Math.PI / 8) + .02), z = TZ + Math.cos(a) * (LR * Math.cos(Math.PI / 8) + .02);
        put(new THREE.ShapeGeometry(new THREE.Shape([[-.45, LY + 1.5]].concat(this.archPts(.45, LY + 7.5, 1.2, 5)).concat([[.45, LY + 1.5]]).map(([u, v]) => new THREE.Vector2(u, v)))), H.blackP, x, 0, z, 0, a, 0);
        gable(x, z, a, .9, LY + LH - 1.6, 2.6, Math.sin(a) * .06, Math.cos(a) * .06);
        const ca = a + Math.PI / 8; pinnacle(TX + Math.sin(ca) * (LR + .3), LY + LH - 1, TZ + Math.cos(ca) * (LR + .3), .3, 4.2); }
      put(new THREE.CylinderGeometry(LR + .35, LR + .35, .4, 8), RM.darkD, TX, LY + LH, TZ, 0, Math.PI / 8, 0);
      const SY = LY + LH, SH = 34;
      put(new THREE.ConeGeometry(LR - .1, SH, 8, 1, true), RM.lattice, TX, SY + SH / 2, TZ, 0, Math.PI / 8, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + Math.PI / 8, cx = Math.sin(a), cz = Math.cos(a), R0 = LR - .1, th = Math.atan2(R0, SH);
        put(boxGeo(.22, Math.hypot(SH, R0) + .2, .22), RM.darkD, TX + cx * R0 / 2, SY + SH / 2, TZ + cz * R0 / 2, -th * cz, 0, th * cx);
        for (let k = 1; k < 14; k++) { const t = k / 14; put(new THREE.ConeGeometry(.16, .55, 4), RM.darkD, TX + cx * (R0 * (1 - t) + .12), SY + SH * t, TZ + cz * (R0 * (1 - t) + .12)); } }
      for (const t of [.3, .6]) put(new THREE.CylinderGeometry((LR - .1) * (1 - t) + .1, (LR - .1) * (1 - t) + .1, .3, 8), RM.darkD, TX, SY + SH * t, TZ, 0, Math.PI / 8, 0);
      // the finial: a stone flower of four leaves and a bud, the spire's top at about 79 m
      const FY = SY + SH; put(boxGeo(.3, 2.6, .3), RM.darkD, TX, FY + 1.3, TZ); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; put(new THREE.ConeGeometry(.22, 1.1, 4), RM.darkD, TX + Math.sin(a) * .55, FY + 1.6, TZ + Math.cos(a) * .55, Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2); }
      put(new THREE.SphereGeometry(.35, 8, 6), RM.darkD, TX, FY + 2.8, TZ);
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(TX - 2.4 + k * 1.6, 8.2, TZ + t2 + .2), used: null });
    }
    // ---- inside: the sanctuary in the apse, a rail in front of it; the altar, the shrine and the crucifix are never touched ----
    { const sp = [[10.2, ZA - 1.2]]; for (let k = 1; k < NF; k++) { const A = AV[k]; sp.push([A.x * .94, A.z + (ZA - A.z) * .06]); } sp.push([-10.2, ZA - 1.2]);
      const shp = new THREE.Shape(sp.map(([x, z]) => new THREE.Vector2(x, -z))), eg = new THREE.ExtrudeGeometry(shp, { depth: .35, bevelEnabled: false }); eg.rotateX(-Math.PI / 2);
      put(eg, H.marble, 0, 0, 0);
      for (const [x, z, w, d] of [[0, ZA - 3.1, 20, 3.8], [0, ZA - 6.7, 13.6, 3.4], [0, ZA - 9.5, 6, 2.2]]) solid(x, z, w, d, .35, 0, 'wall').nomark = true; }
    { const g = new THREE.Group(); g.add(Mesh(boxGeo(3.2, 1.0, 1.1), H.marble, 0, .5, 0)); g.add(Mesh(boxGeo(3.4, .04, 1.3), H.cloth, 0, 1.02, 0)); g.add(Mesh(boxGeo(3.42, .5, .02), H.cloth, 0, .78, .66)); g.position.set(0, .35, -29.6); bake(g); solid(0, -29.6, 3.4, 1.3, 1.37, 0, 'wall').nomark = true; }
    // the gilded shrine behind the altar: a raised arcade of three pointed arches under a tall gable with crockets and pinnacles
    { const SZ = -32.4, G = H.gold, g = new THREE.Group();
      g.add(Mesh(boxGeo(5.6, .9, 2.2), G, 0, .8, 0)); g.add(Mesh(boxGeo(5.0, 2.4, 1.6), RM.pierBlue, 0, 2.45, -.1));
      for (const x of [-2.6, -.87, .87, 2.6]) g.add(Mesh(new THREE.CylinderGeometry(.11, .11, 2.4, 8), G, x, 2.45, .78));
      for (const x of [-1.73, 0, 1.73]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(this.archPts(.8, 3.6, .9, 6).map(([u, v]) => V(x + u, v, .8))), 14, .07, 5), G));
      g.add(Mesh(boxGeo(5.8, .3, 2.3), G, 0, 4.7, 0));
      g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-2.9, 4.85), new THREE.Vector2(2.9, 4.85), new THREE.Vector2(0, 7.6)])), G)); g.children[g.children.length - 1].position.z = 1.0;
      for (let k = 1; k < 8; k++) { const t = k / 8; for (const s of [-1, 1]) g.add(Mesh(new THREE.ConeGeometry(.1, .4, 4), G, s * 2.9 * (1 - t), 4.85 + 2.75 * t + .15, 1.0)); }
      for (const s of [-1, 1]) { g.add(Mesh(boxGeo(.3, 3.2, .3), G, s * 2.95, 6.1, .9)); g.add(Mesh(new THREE.ConeGeometry(.22, 1.6, 4), G, s * 2.95, 8.5, .9)); }
      g.add(Mesh(boxGeo(1.4, 1.8, .05), RM.icon, 0, 2.5, .72));
      g.position.set(0, .35, SZ); bake(g); solid(0, SZ, 5.8, 2.3, 4.85, 0, 'wall').nomark = true; }
    // ---- the crucifix on the shrine's gable: the gilded cross with a carved figure of Jesus. None of it
    // has collision, and the shrine and the apse behind it take no marks, so it is never damaged ----
    { const g = new THREE.Group(), G = H.gold, C = H.carved;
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
      { const cg = new THREE.Group(); cg.position.set(0, 6.12, 0); cg.scale.setScalar(1.3); for (const c of g.children.slice(n0)) { c.position.y -= 6.12; cg.add(c); } g.add(cg); }
      g.position.set(0, 7.95 - 6.12, -31.3); bake(g); }
    for (const sx of [-1, 1]) { box(sx * 4.9, -24.6, 7.2, .3, .95, H.woodDark, 0, 'crate'); for (let k = 0; k < 9; k++) put(new THREE.CylinderGeometry(.03, .03, .8, 6), H.brass, sx * (1.5 + k * .85), .45, -24.6); }
    // ---- the upper floor: narrow galleries along both side walls under the windows and the loft over the door, all one U at 4.7 m,
    // stairs up from beside the door on both sides. The gang posts men up here behind gilded parapets that splinter and break ----
    const GY = 4.4, GT = 4.7, GZ0 = ZA, GZ1 = 2.5, GE = 8.6, GW = WI - GE;
    for (const sx of [-1, 1]) {
      put(boxGeo(GW, .3, GZ1 - GZ0), RM.stars, sx * (GE + GW / 2), GY + .15, (GZ0 + GZ1) / 2); solid(sx * (GE + GW / 2), (GZ0 + GZ1) / 2, GW, GZ1 - GZ0, .3, GY, 'roof').mat = RM.dark;
      put(tplane(GW, GZ1 - GZ0), RM.marble, sx * (GE + GW / 2), GT + .004, (GZ0 + GZ1) / 2, -Math.PI / 2);
      put(boxGeo(.36, .6, GZ1 - GZ0 + .3), RM.pierRed, sx * GE, GY - .1, (GZ0 + GZ1) / 2); put(boxGeo(.4, .08, GZ1 - GZ0 + .3), H.gold, sx * GE, GY + .22, (GZ0 + GZ1) / 2);
      // slender columns carry it, with little pointed arches between them
      const cz = []; for (let z = GZ0; z <= GZ1 + .01; z += 3) cz.push(z); cz.push(GZ1);
      cz.forEach((z, i) => { put(new THREE.CylinderGeometry(.13, .13, GY - .4, 8), i % 2 ? RM.pierRed : RM.pierBlue, sx * (GE + .05), .2 + (GY - .4) / 2, z); put(new THREE.CylinderGeometry(.24, .13, .3, 8), H.gold, sx * (GE + .05), GY - .55, z); solid(sx * (GE + .05), z, .3, .3, GY, 0, 'wall').mat = RM.dark;
        if (i && cz[i] - cz[i - 1] > .5) { const zc = (z + cz[i - 1]) / 2, hw = (z - cz[i - 1]) / 2 - .15; tube(this.archPts(hw, GY - 1.6, 1.1, 6).map(([u, v]) => V(sx * GE, v, zc + u)), .07, H.gold); } });
    }
    // the loft: a strip across the front, the middle and both corners run back to the front wall; the stairwells between
    for (const [x, z, w, d] of [[0, 3.5, 21.8, 2], [0, 5.125, 7.2, 1.25], [-9.95, 5.125, 1.9, 1.25], [9.95, 5.125, 1.9, 1.25]]) {
      put(boxGeo(w, .3, d), RM.stars, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = RM.dark; put(tplane(w, d), RM.marble, x, GT + .004, z, -Math.PI / 2);
    }
    put(boxGeo(21.8, .6, .36), RM.pierRed, 0, GY - .1, GZ1 + .1);
    // two flights of stairs along the front wall, from beside the door up to the loft's corners
    const NS = 16, RISE = GT / NS, RUN = .33;
    for (const sx of [-1, 1]) {
      for (let k = 0; k < NS; k++) box(sx * (3.7 + RUN * (k + .5)), 5.175, RUN, 1.15, RISE * (k + 1), k % 2 ? H.woodDark : H.wood, 0, 'crate');
      solid(sx * 6.3, 4.5, 5.4, .1, .9, GT, 'wall').mat = H.woodDark; put(boxGeo(5.4, .08, .1), H.woodDark, sx * 6.3, GT + .86, 4.5);
      for (let k = 0; k < 15; k++) put(new THREE.CylinderGeometry(.025, .03, .9, 6), H.woodLight, sx * (3.8 + k * .36), GT + .45, 4.5);
      const hr = new THREE.Group(), L = Math.hypot(NS * RUN, GT); hr.add(Mesh(boxGeo(L, .07, .07), H.woodDark, 0, 0, 0)); hr.position.set(sx * (3.7 + NS * RUN / 2), GT / 2 + .9, 4.62); hr.rotation.z = sx * Math.atan2(GT, NS * RUN); bake(hr);
      for (let k = 0; k < NS; k += 2) put(new THREE.CylinderGeometry(.022, .022, .9, 6), H.woodLight, sx * (3.7 + RUN * (k + .5)), RISE * (k + 1) + .45, 4.62);
    }
    // the parapets along the gallery edges (breakable cover), panel by panel
    for (const sx of [-1, 1]) {
      const n = 12, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) this.stoneRail(RM, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT, H.gold, RM.pierRed);
      this.stoneRail(RM, sx * (GE + .1 + GW / 2), GZ0 + .07, GW - .1, 0, GT, H.gold, RM.pierRed);
    }
    for (let k = 0; k < 8; k++) this.stoneRail(RM, -GE + 2 * GE / 8 * (k + .5), GZ1 + .1, 2 * GE / 8, 0, GT, H.gold, RM.pierRed);
    // the organ on the loft: a wooden case, its pipes standing on top
    put(boxGeo(6.4, 1.0, .62), H.woodDark, 0, GT + .5, 5.4); solid(0, 5.4, 6.4, .62, 1.0, GT, 'crate').mat = H.woodDark;
    put(boxGeo(1.8, .06, .4), H.white || H.whiteWash, 0, GT + .82, 5.0); put(boxGeo(1.9, .5, .3), H.woodDark, 0, GT + .55, 4.95);
    for (let k = 0; k < 13; k++) hosPipe(H, -3 + k * .5, 5.5, 1.1 + (6 - Math.abs(k - 6)) * .25, GT + 1.0);
    // up on the galleries: chairs in a row, a standing fan; under them, small fans in the gallery's ceiling
    for (const sx of [-1, 1]) {
      for (const z of [-20, -14, -8, -2]) hosChair(H, sx * 10.55, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, z | 0, GT); // one chair at the wall, the walk along the gallery stays clear
      hosStandFan(H, sx * 10.6, -11, sx > 0 ? -Math.PI / 2 : Math.PI / 2, GT);
      for (const z of [-1.5, -7.5, -13.5, -19.5]) hosFan(H, sx * 9.8, GY - .32, z, 10 + R() * 3, .28);
    }
    // ---- the doors: two heavy leaves that swing in when the police go in ----
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.add(Mesh(boxGeo(1.75, 4.2, .12), H.door, -sx * .875, 2.1, 0)); for (let k = 0; k < 3; k++) g.add(Mesh(boxGeo(1.4, .08, .14), H.iron, -sx * .875, .9 + k * 1.3, 0));
      g.position.set(sx * 1.75, 0, ZF); level.add(g); this.hostage.doors.push({ g, closed: 0, open: sx * -1.45 });
    }
    this.hostage.doorSolids.push(solid(0, ZF, 3.5, .5, 4.2, 0, 'crate'));
    // ---- pews: ten rows on each side of the aisle, a cross aisle in the middle ----
    for (const z of [1.5, -.5, -2.5, -4.5, -6.5, -11, -13, -15, -17, -19]) for (const sx of [-1, 1]) {
      hosPew(H, sx * 3.05, z, 2.9, Math.PI); hosPew(H, sx * 6.6, z, 2.8, Math.PI);
    }
    // ---- the fittings that break ----
    for (const [x, z] of [[-2.9, -4], [2.9, -4], [-2.9, -16], [2.9, -16]]) hosChandelier(H, x, 7.4, z, .9, 10, this.archY(RA, VS, VH, x) - 7.4 - .45); // hung on long chains from the vault
    for (const sx of [-1, 1]) for (const z of [0, -6, -12, -18]) hosSconce(H, sx * 8.42, 3.3, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const z of [-4, -10, -16, 1.8]) hosSconce(H, sx * 10.83, 3.0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const sx of [-1, 1]) { hosCandleStand(H, sx * 2.4, -27.2, 1.55, .35); hosCandleStand(H, sx * 4.2, -27.2, 1.4, .35); hosCandleStand(H, sx * 10.3, -24.9, 1.6); hosVase(H, sx * 6.5, -27.4, 0, .35); hosVase(H, sx * 7.4, -29.8, 0, .35); }
    for (const sx of [-1, 1]) hosHymnBoard(H, sx * 10.95, 2.4, -20.5, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    hosClock(H, -7.2, 9.0, ZF - .3, Math.PI);
    for (const sx of [-1, 1]) { hosSpeaker(H, sx * 8.42, 3.9, -21, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); hosSpeaker(H, sx * 8.42, 3.9, -3, sx > 0 ? -Math.PI / 2 + .3 : Math.PI / 2 - .3); }
    for (const [x, z] of [[-10.2, 4.6], [10.2, 4.6]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2); // (none under the galleries: the walk along the wall stays open)
    for (let k = 0; k < 4; k++) hosChair(H, -9.8 + k * .55, -22.6, 0, k);
    // ---- doves: a flock in the courtyard, more in the rafters that burst out of the door when the police come in ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, 2, 6.8, 8.2], [0, ZF]);
  },
};

export { churchLevel };
