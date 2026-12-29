import '../church/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, irand, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, floorPlanes, level, pickR, put, seeded, solid, solids, tplane } from '../builder.js';
import { ctex, dhakaMats, stdc } from '../../world/dhakaTextures.js';
import { cng, rickshaw } from '../../world/props.js';
import { PIGEON, makePigeons, scarePigeons } from '../roof/kit.js';
import { HOS_GAL_MOSQUE, brkClear, brkProp, brkHitDecal, brkReset, hosAC, hosAim, hosChair, hosChandelier, hosChips, hosClock, hosDoveRM, hosDovesReset, hosFan, hosGal, hosHallDoves, hosJug, hosMats, hosRail, hosShoeRack, hosSpeaker, hosStandFan, hosTick, hosTube, hosYardDoves } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';

/* ---- চেতনা, level ১৩: a hostage crisis in a grand mosque in Dhaka at dusk. Rebuilt after Saimon's pictures (2026-12-29): white
   walls with crenellations, two tall white minarets, a gold central dome and small gold domes on the corners, a great pointed
   portal with deep bands of geometric tile, an arcade along the front, lit lattice windows; a palm-lined path curving up from the
   gate between flower beds and globe lamps to a polished marble plaza. Inside, a painted dome over ring chandeliers and two storeys
   of arcades on red and green marble columns, the gallery round three sides. The gang holds the people who were inside on their
   knees. Stage one is the courtyard, stage two the prayer hall (the doors go in, the world slows, the doves burst out), stage three
   the boss, শকুন, with a hostage held in front of him by the side door. The mihrab, the minbar and the qibla wall round them take
   no damage; there is no writing anywhere (the hanging roundels are plain patterned medallions) ---- */
const mosqueLevel = {
  name: 'চেতনা', sky: ['#121731', '#5e4352'], fog: [0x2a2636, 45, 185], sun: [0xffc896, 1.25], hemi: [0x8f96c0, 0x4e3e30, 1.0],
  sunPos: [26, 17, 44], sunDisc: 0xdfe3f2,
  tip: 'মসজিদে জিম্মি সংকট · F চাপলে ঝাঁপ (স্লো মোশন)',
  civNames: ['মুসল্লি', 'খাদেম', 'মুসল্লি', 'ছাত্র', 'দোকানদার', 'বৃদ্ধ মুসল্লি', 'মুসল্লি', 'রিকশাওয়ালা', 'মুসল্লি'],
  spawn: { p: [0, 33], a: [[-2, 33], [2, 33], [0, 34.5]], b: [[0, 13], [-4, 14], [4, 14], [0, 16], [-6, 18], [6, 18]] },
  routes: [[[0, 30], [0, 14]], [[-6, 28], [-6, 12]], [[6, 28], [6, 12]]],
  menu: t => [V(Math.sin(t * .16) * 8, 2.2 + Math.sin(t * .3) * .4, 31.5), V(0, 12.5, -2)],
  hostage: {
    intro: 'মসজিদে জিম্মি সংকট · উঠান, দোতলা নামাজঘর, তারপর শকুন · F চাপলে ঝাঁপ',
    boss: 'mosque', bossHP: 260, exit: [0, 33.5], door: [0, 7.6],
    thanks: ['ধন্যবাদ!', 'আল্লাহ্‌ আপনার ভালো করুক!', 'বাঁচালেন ভাই!', 'বাঁচলাম!', 'ধন্যবাদ, পুলিশ ভাই!'],
    taunts: ['কাছে আসবি না! এর জান আমার হাতে!', 'বন্দুক নামা! নইলে প্রথম গুলিটা এর গায়ে!', 'শকুনের থাবা থেকে কেউ ছাড়া পায় না!', 'আর এক কদম, তারপর দেখিস কী হয়!'],
    bossHurt: ['আহ্‌! যা, ভাগ এখান থেকে!', 'ঠিক আছে! এবার শুধু তুই আর আমি!', 'পুলিশের বাচ্চা, এবার দেখ!'],
    winSub: 'মসজিদের সবাই নিরাপদে বেরিয়ে এসেছেন', winLine: 'চমৎকার! শকুনের দল শেষ, জিম্মিরা সবাই নিরাপদ। অ্যাম্বুলেন্স গেটে আছে।',
    endTxt: 'মসজিদের জিম্মিরা মুক্ত! শকুনের দল শেষ',
    stages: [
      { id: 'court', title: 'মসজিদের উঠান', player: [0, 33, 0], obj: ['উঠানের সন্ত্রাসীদের থামান', 'অজুখানা, টব, খেজুর গাছ আর মিনারের আড়াল নিন · সঙ্গে দুজন সহকর্মী'],
        allies: [[-2.2, 32, [-7, 27, 7, 33]], [2.2, 32, [-7, 27, 7, 33]]],
        foes: [[-14, 15.5, [-22, 12, -8, 17]], [7.5, 18, [5, 16, 14, 26]], [-3, 13, [-6, 11.5, 6, 16]], [12.5, 13, [9, 11.5, 14.5, 16], 'shotgun']],
        lines: [['কন্ট্রোল রুম', 'সন্ত্রাসীরা মসজিদ দখল করেছে, ভেতরে মুসল্লিরা জিম্মি! নুসরাত আর রফিক আপনার সঙ্গে। আগে উঠান খালি করুন।', 5]],
        door: true, doorObj: ['নামাজঘরের দরজায় যান', 'বড় খিলানের নিচে দরজার কাছে গিয়ে E চাপুন · ভেতরে জিম্মি'],
        doorLine: ['কন্ট্রোল রুম', 'উঠান পরিষ্কার। ভেতরে ছয়জন জিম্মি, সবাই মেঝেতে বসা। দরজা ভেঙে ঢুকুন, জিম্মিদের গায়ে যেন গুলি না লাগে!', 5] },
      { id: 'hall', title: 'নামাজঘর', player: [0, 8.4, 0], doorOpen: true, obj: ['নামাজঘরের সন্ত্রাসীদের থামান', 'জিম্মিরা মেঝেতে বসা · দোতলাতেও বন্দুকধারী · F চাপলে ঝাঁপ'],
        allies: [[-1, 4.2, [-1.4, 2.8, 1.4, 5.2]], [1, 4.2, [-1.4, 2.8, 1.4, 5.2]]],
        foes: [[0, -12, [-1.5, -14, 1.5, -8]], [-7, -10, [-8.5, -12, -6, -8]], [7, -10, [6, -12, 8.5, -8]], [-11.5, -18, [-13, -23, -10.5, -13]], [11.5, -22, [10.5, -26, 13, -16], 'shotgun'],
          hosGal(-10.3, -13, 'carbine', HOS_GAL_MOSQUE), hosGal(10.3, -7, 'smg', HOS_GAL_MOSQUE), hosGal(-3.7, .6, 'carbine', HOS_GAL_MOSQUE)],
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
  tick: dt => { hosTick(dt); hosYardDoves(dt, 0, 22, 6, 11, 9, 15); for (const [p, m] of level.userData.mosquePools || []) m.visible = p.state !== 2; },
  shot: p => { scarePigeons(p, 40); },
  aim: (b, t, eye) => hosAim(b, t, eye),
  round: () => { brkReset(); hosDovesReset(); },
  // a pointed arch from (-hw, y0) over its apex (0, y0 + h) to (hw, y0); h = hw gives a round arch
  archPts(hw, y0, h, n = 12) {
    const R = (h * h + hw * hw) / (2 * hw), cx = R - hw, aEnd = Math.atan2(h, -cx), out = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI + (aEnd - Math.PI) * i / n; out.push([cx + R * Math.cos(a), y0 + R * Math.sin(a)]); }
    for (let i = n - 1; i >= 0; i--) out.push([-out[i][0], out[i][1]]);
    return out;
  },
  // a flat wall with its outline (and any holes) cut out, extruded to its thickness, centred on z = 0
  wallGeo(pts, holes, depth = .5) {
    const cl = a => a.filter((p, i) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-4);
    const sh = new THREE.Shape(cl(pts).map(p => new THREE.Vector2(p[0], p[1])));
    for (const hp of holes || []) sh.holes.push(new THREE.Path(cl(hp).map(p => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2); return g;
  },
  // the mosque's own materials: white plaster and marble, polished floors, the path's diamond paving, tile bands, lit lattices,
  // red and green marble shafts, the painted dome and ceilings, gold, palms and flowers
  mosqueMats() {
    if (this._mm) return this._mm;
    const veins = (g, s, base, vein, n, a) => { g.fillStyle = base; g.fillRect(0, 0, s, s); for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(${vein},${rand(a * .4, a)})`; g.lineWidth = rand(.6, 2.6); g.beginPath(); let x = rand(0, s), y = rand(0, s); g.moveTo(x, y); for (let k = 0; k < 5; k++) { const nx = x + rand(-70, 70), ny = y + rand(-70, 70); g.quadraticCurveTo(x + rand(-40, 40), y + rand(-40, 40), nx, ny); x = nx; y = ny; } g.stroke(); } grain(g, s, 6); };
    const slabs = (g, s, n, c) => { g.strokeStyle = c; g.lineWidth = 1.5; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s / n, 0); g.lineTo(i * s / n, s); g.moveTo(0, i * s / n); g.lineTo(s, i * s / n); g.stroke(); } };
    const whiteT = tex(256, (g, s) => { g.fillStyle = '#f1e4cf'; g.fillRect(0, 0, s, s); stains(g, s, 10, '150,130,100', .02, .05, 10, 60); g.strokeStyle = 'rgba(150,138,118,.16)'; g.lineWidth = 1.4; for (let r = 0; r < 4; r++) { const y = r * s / 4; g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); for (let c = 0; c < 2; c++) { const x = c * s / 2 + (r % 2) * s / 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s / 4); g.stroke(); } } grain(g, s, 7); }, 2.4);
    const floorT = tex(512, (g, s) => { veins(g, s, '#d9c29a', '150,115,75', 34, .3); slabs(g, s, 2, 'rgba(120,105,85,.35)'); }, 2.4);
    const plazaT = tex(512, (g, s) => { veins(g, s, '#f4f2ee', '130,128,124', 30, .3); slabs(g, s, 2, 'rgba(90,88,84,.4)'); }, 3.2);
    // the path: a lattice of dark diamonds on cream stone with small red diamonds inside
    const paveT = tex(256, (g, s) => {
      g.fillStyle = '#dccdac'; g.fillRect(0, 0, s, s); grain(g, s, 10);
      g.strokeStyle = '#2c2724'; g.lineWidth = 8;
      for (let k = -2; k <= 4; k++) { g.beginPath(); g.moveTo(k * s / 2, 0); g.lineTo(k * s / 2 + s, s); g.stroke(); g.beginPath(); g.moveTo(k * s / 2, 0); g.lineTo(k * s / 2 - s, s); g.stroke(); }
      g.fillStyle = '#8f2b22'; for (const [cx, cy] of [[s / 4, s / 2], [3 * s / 4, s / 2], [s / 2, 0], [s / 2, s], [s / 4, 0], [0, s / 2]]) { }
      for (const [cx, cy] of [[s / 2, s / 4], [s / 2, 3 * s / 4], [0, s / 4], [s, s / 4], [0, 3 * s / 4], [s, 3 * s / 4]]) { g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 22, cy); g.lineTo(cx, cy + 22); g.lineTo(cx - 22, cy); g.fill(); }
      stains(g, s, 8, '90,70,50', .03, .06, 6, 30);
    }, 1.05);
    // the portal's bands: interlaced eight-point stars in grey-blue on white, gold dots
    const bandT = tex(256, (g, s) => {
      g.fillStyle = '#ece4d2'; g.fillRect(0, 0, s, s); g.strokeStyle = '#1f4a82'; g.lineWidth = 8; // Saimon's renders: blue and teal geometric tile round the arches
      for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) { for (let r = 0; r < 2; r++) { g.save(); g.translate(cx, cy); g.rotate(r * Math.PI / 4); g.strokeRect(-46, -46, 92, 92); g.restore(); } g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.stroke(); }
      g.strokeStyle = '#2b8a8c'; g.lineWidth = 6; for (const [cx, cy] of [[s / 2, 0], [0, s / 2], [s, s / 2], [s / 2, s]]) { g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.strokeRect(-26, -26, 52, 52); g.restore(); }
      g.fillStyle = '#c9a44c'; for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) { g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill(); }
      grain(g, s, 5);
    }, .9);
    // a lit lattice: a star-and-cross grille with light behind it
    const jaliC = (bg, line) => { const c = ctex(128, 128, (g, w) => { g.fillStyle = bg; g.fillRect(0, 0, w, w); g.strokeStyle = line; g.lineWidth = 3.2; for (let y = 0; y <= w; y += 32) for (let x = 0; x <= w; x += 32) { g.save(); g.translate(x, y); for (let r = 0; r < 2; r++) { g.rotate(Math.PI / 4); g.strokeRect(-9, -9, 18, 18); } g.restore(); } g.lineWidth = 2; for (let k = 0; k <= w; k += 32) { g.beginPath(); g.moveTo(k + 16, 0); g.lineTo(k + 16, w); g.moveTo(0, k + 16); g.lineTo(w, k + 16); g.stroke(); } }); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(1.6, 1.6); return c; };
    const litW = jaliC('#ffe2a6', '#5a3a1a'), dayW = jaliC('#fff6e6', '#8a7660');
    const marbleCol = (base, vein) => tex(256, (g, s) => veins(g, s, base, vein, 30, .45), 1.2);
    // the arcades' spandrels: painted ochre with interlaced circles, teal stars and gold dots
    const spandT = tex(256, (g, s) => {
      g.fillStyle = '#d49a58'; g.fillRect(0, 0, s, s); g.strokeStyle = '#7d3f1c'; g.lineWidth = 4;
      for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) { g.beginPath(); g.arc(cx, cy, s / 2.8, 0, 7); g.stroke(); }
      g.fillStyle = '#2f6b70'; for (const [cx, cy] of [[s / 2, 0], [0, s / 2], [s, s / 2], [s / 2, s]]) { g.save(); g.translate(cx, cy); for (let r = 0; r < 2; r++) { g.rotate(Math.PI / 4); g.fillRect(-15, -15, 30, 30); } g.restore(); }
      g.fillStyle = '#f1d488'; for (const [cx, cy] of [[s / 2, s / 2], [0, 0], [s, s], [s, 0], [0, s]]) { g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill(); }
      grain(g, s, 8);
    }, 1.3);
    // the hall's walls: panels of coloured geometric tile in cream frames
    const wallT = tex(256, (g, s) => {
      g.fillStyle = '#4a1a12'; g.fillRect(0, 0, s, s); const cols = ['#7a2a1c', '#93602a', '#5a3320', '#7c2f2a'], c = s / 4; // Saimon's renders: warm reds, browns and gold, not bright mosaic
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * c + c / 2, y = j * c + c / 2, k = (i * 3 + j) % 4; g.fillStyle = cols[k]; g.fillRect(i * c + 3, j * c + 3, c - 6, c - 6);
        g.fillStyle = '#e9cf8a'; g.save(); g.translate(x, y); for (let r = 0; r < 2; r++) { g.rotate(Math.PI / 4); g.fillRect(-13, -13, 26, 26); } g.restore(); g.fillStyle = cols[(k + 2) % 4]; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
      g.strokeStyle = '#c9a24e'; g.lineWidth = 2; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.save(); g.translate(i * c + c / 2, j * c + c / 2); g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, r = k % 2 ? c * .22 : c * .42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.restore(); }
      g.strokeStyle = '#d9b45a'; g.lineWidth = 4; g.strokeRect(2, 2, s - 4, s - 4); stains(g, s, 10, '30,10,5', .04, .1, 8, 40); grain(g, s, 10);
    }, 1.3);
    const innerT = tex(256, (g, s) => { g.fillStyle = '#b98a4e'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(232,196,110,.55)'; g.lineWidth = 2; for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) { g.beginPath(); g.arc(cx, cy, s / 3, 0, 7); g.stroke(); } g.fillStyle = 'rgba(120,52,30,.6)'; for (const [cx, cy] of [[s / 2, 0], [0, s / 2], [s, s / 2], [s / 2, s]]) { g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); } grain(g, s, 8); }, 1.6);
    const ceilT = tex(256, (g, s) => {
      g.fillStyle = '#c98a45'; g.fillRect(0, 0, s, s); g.strokeStyle = '#f0cf80'; g.lineWidth = 5; g.strokeRect(0, 0, s, s); g.beginPath(); g.arc(s / 2, s / 2, s / 3, 0, 7); g.stroke();
      g.fillStyle = '#8a4520'; g.save(); g.translate(s / 2, s / 2); for (let r = 0; r < 2; r++) { g.rotate(Math.PI / 4); g.fillRect(-34, -34, 68, 68); } g.restore();
      g.fillStyle = '#f3dc9c'; g.beginPath(); g.arc(s / 2, s / 2, 16, 0, 7); g.fill(); for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill(); }
      grain(g, s, 8);
    }, 2.2);
    // the dome inside: warm ochre, gold ribs, rows of medallions, a rosette at the crown and a frieze round the foot (no writing)
    const domeT = ctex(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#efc27a'); gr.addColorStop(.55, '#d38a42'); gr.addColorStop(1, '#a95a26'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const n = 16, sw = w / n;
      for (let i = 0; i < n; i++) {
        const x = i * sw;
        for (const [y, r] of [[150, 22], [265, 30], [375, 34]]) { g.fillStyle = '#7a3a16'; g.beginPath(); g.arc(x + sw / 2, y, r + 6, 0, 7); g.fill(); g.fillStyle = i % 2 ? '#2f6b70' : '#f4e2b0'; g.save(); g.translate(x + sw / 2, y); for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-r * .7, -r * .7, r * 1.4, r * 1.4); } g.restore(); g.fillStyle = '#f2cf72'; g.beginPath(); g.arc(x + sw / 2, y, r * .32, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(122,58,22,.55)'; g.lineWidth = 2; for (const y of [205, 320, 430]) { g.beginPath(); g.moveTo(x + 6, y); g.quadraticCurveTo(x + sw / 2, y - 26, x + sw - 6, y); g.stroke(); }
        g.fillStyle = '#f0cf7a'; g.fillRect(x - 4, 0, 8, h); g.fillStyle = 'rgba(90,40,10,.6)'; g.fillRect(x + 4, 0, 2, h); g.fillRect(x - 6, 0, 2, h);
      }
      g.fillStyle = '#f3d68c'; g.fillRect(0, 0, w, 40); g.fillStyle = '#7a3a16'; g.fillRect(0, 40, w, 6);
      g.fillStyle = '#2b4f60'; g.fillRect(0, h - 44, w, 44); g.fillStyle = '#e8c56a'; for (let x = 0; x < w; x += 32) { g.save(); g.translate(x + 16, h - 22); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore(); }
      g.fillStyle = '#f0cf7a'; g.fillRect(0, h - 48, w, 4);
    });
    // a hanging roundel: a plain patterned medallion, gold star on deep green (no writing)
    const inlayT = ctex(512, 512, (g, w) => {
      g.clearRect(0, 0, w, w); const c = w / 2; g.fillStyle = 'rgba(122,74,40,.9)'; g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fill(); g.fillStyle = '#e8dcc4'; g.beginPath(); g.arc(c, c, c - 22, 0, 7); g.fill();
      for (const [r, col] of [[200, '#6b2e22'], [170, '#e8dcc4'], [150, '#2f5a4a'], [110, '#e8dcc4'], [90, '#b58a3e']]) { g.fillStyle = col; g.save(); g.translate(c, c); for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-r * .7, -r * .7, r * 1.4, r * 1.4); } g.restore(); }
      g.fillStyle = '#e8dcc4'; g.beginPath(); g.arc(c, c, 40, 0, 7); g.fill(); g.fillStyle = '#6b2e22'; g.beginPath(); g.arc(c, c, 18, 0, 7); g.fill();
      for (let k = 0; k < 32; k++) { const a = k / 32 * 6.283; g.fillStyle = k % 2 ? '#2f5a4a' : '#6b2e22'; g.beginPath(); g.arc(c + Math.cos(a) * (c - 13), c + Math.sin(a) * (c - 13), 6, 0, 7); g.fill(); }
    });
    const medalT = ctex(256, 256, (g, w) => {
      g.fillStyle = '#163a2c'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill();
      g.strokeStyle = '#d7b356'; g.lineWidth = 6; for (const r of [118, 104]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
      g.fillStyle = '#d7b356'; g.save(); g.translate(128, 128); for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-58, -58, 116, 116); } g.restore();
      g.fillStyle = '#163a2c'; g.save(); g.translate(128, 128); for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-44, -44, 88, 88); } g.restore();
      g.fillStyle = '#d7b356'; g.beginPath(); g.arc(128, 128, 20, 0, 7); g.fill();
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; g.beginPath(); g.arc(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88, 6, 0, 7); g.fill(); }
    });
    const lawnT = tex(256, (g, s) => { g.fillStyle = '#2e4a25'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${irand(30, 80)},${irand(70, 120)},${irand(25, 50)},${rand(.3, .8)})`; g.fillRect(rand(0, s), rand(0, s), 1.4, rand(3, 7)); } }, 2);
    const bedT = tex(256, (g, s) => { g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${irand(30, 60)},${irand(70, 110)},${irand(25, 45)},${rand(.5, .9)})`; g.beginPath(); g.ellipse(rand(0, s), rand(0, s), rand(2, 6), rand(1, 3), rand(0, 3), 0, 7); g.fill(); } }, 1.4);
    const barkT = tex(128, (g, s) => { g.fillStyle = '#7d6649'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 10) { g.fillStyle = `rgba(50,36,22,${rand(.35, .6)})`; g.fillRect(0, y, s, rand(2, 4)); g.fillStyle = 'rgba(170,150,110,.25)'; g.fillRect(0, y + 5, s, 2); } grain(g, s, 12); }, .5);
    const frondT = ctex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#6a7a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); for (let y = 4; y < h - 4; y += 5) { const L = (w / 2 - 1) * Math.min(1, (h - y) / h * 1.5 + .2); g.fillStyle = y % 10 ? '#5f9a3e' : '#4a8432'; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + sg * L, y + 9); g.lineTo(w / 2 + sg * L * .9, y + 12); g.lineTo(w / 2, y + 5); g.fill(); } } });
    const poolT = ctex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.35, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const glow = (c, e) => { const m = stdc(c, { emissive: c, emissiveIntensity: e, roughness: .4 }); m.ei0 = e; return m; };
    return this._mm = {
      white: std(whiteT, { roughness: .82 }), whiteP: stdc(0xf4ead8, { roughness: .45 }), cream: stdc(0xe8d9b8, { roughness: .55 }),
      trim: stdc(0xf3ead2, { roughness: .5, side: THREE.DoubleSide }), goldTrim: stdc(0xd6ad4e, { roughness: .3, metalness: .8, side: THREE.DoubleSide }),
      gold: stdc(0xe8bd52, { roughness: .3, metalness: .55, emissive: 0x4a2e08, emissiveIntensity: .7 }), goldDark: stdc(0xc4932e, { roughness: .34, metalness: .55, emissive: 0x3a2406, emissiveIntensity: .6 }), bronze: stdc(0x2e2924, { roughness: .45, metalness: .6 }),
      marble: std(floorT, { roughness: .07 }), plaza: std(plazaT, { roughness: .05 }), pave: std(paveT, { roughness: .16 }), edge: stdc(0x2f2b28, { roughness: .5 }),
      band: std(bandT, { roughness: .45, side: THREE.DoubleSide }), bandS: std(bandT, { roughness: .45 }),
      lit: new THREE.MeshStandardMaterial({ map: litW, emissiveMap: litW, emissive: 0xffbf6a, emissiveIntensity: 2.4, roughness: .5, side: THREE.DoubleSide }),
      day: new THREE.MeshStandardMaterial({ map: dayW, emissiveMap: dayW, emissive: 0xfff0d6, emissiveIntensity: 1.35, roughness: .5, side: THREE.DoubleSide }),
      redM: std(marbleCol('#8e2f2a', '235,200,180'), { roughness: .18 }), greenM: std(marbleCol('#2f5a44', '200,230,210'), { roughness: .18 }), whiteM: std(marbleCol('#f1ede6', '150,145,140'), { roughness: .25 }),
      inner: std(innerT, { roughness: .6, side: THREE.DoubleSide, emissive: 0x3a2410, emissiveIntensity: .18 }), spandrel: std(spandT, { roughness: .6, emissive: 0x3a1e0a, emissiveIntensity: .15 }), wallTile: std(wallT, { roughness: .35, color: 0xd6c2a8, side: THREE.DoubleSide }), ceil: std(ceilT, { roughness: .7, side: THREE.DoubleSide, emissive: 0x3a1c08, emissiveIntensity: .2 }),
      dome: new THREE.MeshStandardMaterial({ map: domeT, emissiveMap: domeT, roughness: .65, side: THREE.BackSide, emissive: 0xffd2a0, emissiveIntensity: .24 }),
      pool: new THREE.MeshBasicMaterial({ map: poolT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb066 }),
      drumIn: stdc(0xe7cf9c, { roughness: .6, side: THREE.BackSide }),
      inlay: new THREE.MeshStandardMaterial({ map: inlayT, roughness: .08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), medal: new THREE.MeshStandardMaterial({ map: medalT, roughness: .45, transparent: true, side: THREE.DoubleSide }),
      globe: glow(0xfff1d2, 2.6), lamp: glow(0xffe1a8, 2.2),
      lawn: std(lawnT, { roughness: .95 }), bed: std(bedT, { roughness: 1 }), bark: std(barkT, { roughness: .9 }),
      frond: new THREE.MeshStandardMaterial({ map: frondT, alphaTest: .45, side: THREE.DoubleSide, roughness: .8 }),
      flower: stdc(0xffffff, { roughness: .7 }), flowerR: stdc(0xd8243a, { roughness: .7 }), flowerO: stdc(0xef6a1e, { roughness: .7 }), flowerP: stdc(0xe84f88, { roughness: .7 }), leaf: stdc(0x2f5a2a, { roughness: .9 }),
    };
  },
  build() {
    const M = dhakaMats(), H = hosMats(), K = this.mosqueMats(), R = seeded(131);
    brkClear(); this.hostage.doorSolids = []; this.hostage.doors = [];
    floorPlanes(K.lawn, M.asphalt);
    PIGEON.perches = []; PIGEON.beacon = null; PIGEON.spin = [];
    const AP = (hw, y0, h, n = 12) => this.archPts(hw, y0, h, n);
    const WG = (pts, holes, d) => this.wallGeo(pts, holes, d);
    this._pools = level.userData.mosquePools = []; // the light under a lamp goes out with it
    // a group for a fitting that breaks: parts placed in the world, merged into one mesh per material round the fitting's centre
    const kit = (parts, x, y, z) => { const g = new THREE.Group(), by = new Map(); for (const [geo, mat] of parts) { geo.translate(-x, -y, -z); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(geo.index ? geo.toNonIndexed() : geo); } for (const [mat, gs] of by) g.add(new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat)); return g; };
    const part = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); return [geo, mat]; };
    const at = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; bake(m); return m; };
    // the outline of a wall whose lower edge runs over a row of arches: bays [{c, hw, y0, h}], x along the wall from x0 to x1
    const arcade = (bays, x0, x1, yTop) => {
      const bs = bays.slice().sort((a, b) => b.c - a.c), pts = [[x0, yTop], [x1, yTop], [x1, bs[0].y0]];
      for (const b of bs) { const P = AP(b.hw, b.y0, b.h, 10); for (let i = P.length - 1; i >= 0; i--) pts.push([b.c + P[i][0], P[i][1]]); }
      pts.push([x0, bs[bs.length - 1].y0]); return pts;
    };
    // a flat strip between two paired lines of points (u along it in metres, v across); faces +z
    const ribbon = (I, O) => {
      const pos = [], uv = [], idx = []; let s = 0;
      for (let i = 0; i < I.length; i++) {
        if (i) s += Math.hypot(I[i][0] - I[i - 1][0], I[i][1] - I[i - 1][1]);
        pos.push(I[i][0], I[i][1], 0, O[i][0], O[i][1], 0); uv.push(s, 0, s, Math.hypot(O[i][0] - I[i][0], O[i][1] - I[i][1]));
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    // a band of width w round the outside of a pointed arch, its legs carried down to yLeg
    const archBand = (hw, y0, h, w, yLeg = null) => {
      let I = AP(hw, y0, h, 12), O = AP(hw + w, y0, h + w, 12);
      if (yLeg !== null) { I = [[-hw, yLeg], ...I, [hw, yLeg]]; O = [[-hw - w, yLeg], ...O, [hw + w, yLeg]]; }
      return ribbon(I, O);
    };
    // a lit pointed window: a flat shape from yb up to the springing ys, then an arch of rise h
    const winGeo = (hw, yb, ys, h) => { const P = AP(hw, ys, h, 8), sh = new THREE.Shape([new THREE.Vector2(-hw, yb), new THREE.Vector2(hw, yb), ...P.slice().reverse().map(p => new THREE.Vector2(p[0], p[1]))]); return new THREE.ShapeGeometry(sh); };
    // an onion dome from a lathe profile, r its widest, h its height
    const onion = (r, h, seg = 24) => new THREE.LatheGeometry([[.001, 0], [r * .92, 0], [r, h * .12], [r * .98, h * .3], [r * .84, h * .5], [r * .6, h * .68], [r * .33, h * .84], [r * .12, h * .95], [.001, h]].map(p => new THREE.Vector2(p[0], p[1])), seg);
    const finial = (x, y, z, s) => { put(new THREE.SphereGeometry(.16 * s, 10, 8), K.gold, x, y + .14 * s, z); put(new THREE.SphereGeometry(.11 * s, 10, 8), K.gold, x, y + .46 * s, z); put(new THREE.ConeGeometry(.05 * s, .7 * s, 8), K.gold, x, y + .9 * s, z); };
    const smallDome = (x, y, z, r) => { put(new THREE.CylinderGeometry(r * .92, r * .92, r * .45, 16), K.white, x, y + r * .225, z); put(new THREE.TorusGeometry(r * .93, .05, 6, 20), K.gold, x, y + r * .45, z, Math.PI / 2); put(onion(r, r * 1.35, 20), K.gold, x, y + r * .45, z); finial(x, y + r * 1.8, z, r * .9); };
    const turret = (x, z, y0, h, r) => { put(new THREE.CylinderGeometry(r, r * 1.05, h, 8), K.white, x, y0 + h / 2, z); put(new THREE.CylinderGeometry(r * 1.25, r * 1.25, .18, 8), K.whiteP, x, y0 + h - .09, z); smallDome(x, y0 + h, z, r * 1.1); };
    // crenellations: a row of stepped merlons along an edge
    const merlons = (x0, z0, x1, z1, y, step = .9, s = 1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
      put(boxGeo(L + .2 * s, .3 * s, .36 * s), K.white, (x0 + x1) / 2, y + .15 * s, (z0 + z1) / 2, 0, ry, 0);
      for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; put(boxGeo(.44 * s, .5 * s, .3 * s), K.white, x, y + .55 * s, z, 0, ry, 0); put(new THREE.ConeGeometry(.31 * s, .34 * s, 4), K.white, x, y + .97 * s, z, 0, ry + Math.PI / 4, 0); }
    };
    // a globe lamp: a bronze post with a cross of arms and five white globes
    const lampPost = (x, z, h = 4.2) => {
      const bul = K.globe.clone(), P = []; bul.ei0 = K.globe.emissiveIntensity;
      P.push(part(boxGeo(.42, .4, .42), K.bronze, x, .2, z), part(new THREE.CylinderGeometry(.06, .09, h, 8), K.bronze, x, h / 2, z));
      for (const ry of [0, Math.PI / 2]) P.push(part(boxGeo(1.5, .06, .06), K.bronze, x, h - .45, z, 0, ry, 0));
      for (const [dx, dz] of [[.72, 0], [-.72, 0], [0, .72], [0, -.72]]) P.push(part(new THREE.CylinderGeometry(.04, .04, .14, 6), K.bronze, x + dx, h - .36, z + dz), part(new THREE.SphereGeometry(.22, 12, 9), bul, x + dx, h - .1, z + dz));
      P.push(part(new THREE.SphereGeometry(.25, 12, 9), bul, x, h + .25, z));
      const pr = brkProp(kit(P, x, h / 2, z), { x, y: h / 2, z, kind: 'lamppost', hp: 4, mass: 70, size: [.34, h, .34], bulbs: bul, glass: true, metal: true, m: 'c-pole', name: 'বাতির খুঁটি' });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), K.pool); pool.rotation.x = -Math.PI / 2; pool.position.set(x, .03, z); level.add(pool); this._pools.push([pr, pool]);
      PIGEON.perches.push({ p: V(x, h + .52, z), used: null });
    };
    // a date palm: a leaning ringed trunk and a crown of drooping fronds
    const frondGeo = (() => { const g = new THREE.PlaneGeometry(.95, 3.3, 1, 8); g.rotateX(-Math.PI / 2); g.translate(0, 0, -1.65); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getZ(i); p.setY(i, .55 * t - .16 * t * t + Math.abs(p.getX(i)) * .25); } g.computeVertexNormals(); return g; })();
    const palm = (x, z, h, lean = .06) => {
      const a = R() * 6.283, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean, n = 6, P = [];
      for (let i = 0; i < n; i++) { const t0 = i / n, y = h * (t0 + .5 / n); P.push(part(new THREE.CylinderGeometry(.19 - t0 * .05, .22 - t0 * .05, h / n + .02, 9), K.bark, x + lx * y, y, z + lz * y, lz, 0, -lx)); }
      const tx = x + lx * h, tz = z + lz * h;
      P.push(part(new THREE.SphereGeometry(.32, 8, 6), K.bark, tx, h, tz));
      for (let k = 0; k < 12; k++) { const ry = k / 12 * 6.283 + R() * .3, tilt = (k % 2 ? .25 : -.1) + R() * .15; const g = frondGeo.clone(); g.rotateX(tilt); g.rotateY(ry); g.translate(tx, h + .1, tz); P.push([g, K.frond]); }
      return brkProp(kit(P, x, h / 2, z), { x, y: h / 2, z, kind: 'palm', hp: 9, mass: 240, size: [.44, h, .44], m: 'c-pole', name: 'খেজুর গাছ' });
    };
    // a little ring of globes on a rod, hung under a ceiling: shoot it and it drops
    const ringB = (x, y, z, rings) => {
      const bul = K.globe.clone(), P = [], R0 = rings[0][0]; bul.ei0 = K.globe.emissiveIntensity;
      for (const [r, dy, n] of rings) { P.push(part(new THREE.TorusGeometry(r, .035, 6, 32), K.gold, x, y + dy, z, Math.PI / 2)); for (let k = 0; k < n; k++) { const a = k / n * 6.283; P.push(part(new THREE.SphereGeometry(.11, 8, 6), bul, x + Math.sin(a) * r, y + dy + .14, z + Math.cos(a) * r)); } }
      const top = rings[rings.length - 1][1]; P.push(part(new THREE.CylinderGeometry(.015, .015, top + .5, 4), K.gold, x, y + (top + .5) / 2, z));
      return brkProp(kit(P, x, y + top / 2 + .1, z), { x, y: y + top / 2 + .1, z, kind: 'chandelier', hp: 1.6, hang: true, mass: 10 + R0 * 8, size: [R0 * 2.1, top + .6, R0 * 2.1], bulbs: bul, glass: true, metal: true, m: 'c-fit', shadow: false, name: 'ঝাড়বাতি' });
    };
    const DH = 5.0, WX = 14.25, ZF = 6, ZB = -30.25, HW = 10, QH = 12, CX = 9.8, CT = 14.5, CR = 14.9, GC = 9.6, DZ = -11.85, DR = 9.3, WINZ = [-3.5, -10.5, -17.5, -24.5];
    const GY = 4.7, GT = 5.0, GZ0 = -24, GZ1 = .3, GE = 9.8;

    // ================= the compound: its wall with crenellations, the gate, town houses beyond =================
    for (const [x, z, w, d] of [[-19.75, 36.5, 33.5, .5], [19.75, 36.5, 33.5, .5], [0, -36.5, 73.5, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) box(x, z, w, d, 2.8, K.white);
    merlons(-36.5, 36.5, -3.4, 36.5, 2.8, 1.05, .8); merlons(3.4, 36.5, 36.5, 36.5, 2.8, 1.05, .8); merlons(-36.5, -36.5, 36.5, -36.5, 2.8, 1.05, .8); merlons(-36.5, -36.5, -36.5, 36.5, 2.8, 1.05, .8); merlons(36.5, -36.5, 36.5, 36.5, 2.8, 1.05, .8);
    // lit blind arches along the inside of the front and side walls
    for (let x = -34; x <= 34; x += 2.6) if (Math.abs(x) > 4.6) put(winGeo(.62, .35, 1.75, .66), K.lit, x, 0, 36.24, 0, Math.PI, 0);
    for (const sx of [-1, 1]) for (let z = 11; z <= 34; z += 2.6) put(winGeo(.62, .35, 1.75, .66), K.lit, sx * 36.24, 0, z, 0, -sx * Math.PI / 2, 0);
    for (const x of [-3, 3]) { box(x, 36.5, .9, .9, 3.9, K.white); put(boxGeo(1.1, .2, 1.1), K.whiteP, x, 3.9, 36.5); smallDome(x, 4.0, 36.5, .5); }
    for (const sx of [-1, 1]) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(Mesh(boxGeo(.04, 2.4, .04), K.bronze, sx * (.2 + k * .28), 1.2, 0)); g.add(Mesh(boxGeo(2.6, .06, .05), K.gold, sx * 1.3, 2.3, 0)); g.add(Mesh(boxGeo(2.6, .05, .05), K.gold, sx * 1.3, .3, 0)); g.position.set(sx * 2.6, 0, 36.5); g.rotation.y = sx * 1.25; bake(g); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .2, r = 48 + R() * 6, h = 8 + R() * 14, w = 8 + R() * 8; put(boxGeo(w, h, w), pickR(R, M.facades), Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, -a, 0); }
    for (let x = -34; x <= 34; x += 4) PIGEON.perches.push({ p: V(x + R(), 3.45, 36.5), used: null });

    // ================= the courtyard: a polished marble plaza before the portal, a path curving up from the gate =================
    put(tplane(44, 7.4), K.plaza, 0, .012, 14.0, -Math.PI / 2);
    put(tplane(44, .35), K.edge, 0, .014, 17.85, -Math.PI / 2);
    const pathX = z => 5.5 * Math.sin(Math.PI * (36.5 - z) / 19);
    const strip = (o0, o1, z0 = 17.7, z1 = 36.5, n = 60) => { // a flat strip between two offsets from the path's centre line
      const pos = [], uv = [], idx = []; let s = 0, px = 0, pz = 0;
      for (let i = 0; i <= n; i++) {
        const z = z0 + (z1 - z0) * i / n, x = pathX(z), d = (pathX(z + .01) - x) / .01, L = Math.hypot(d, 1), nx = 1 / L, nz = -d / L;
        if (i) s += Math.hypot(x - px, z - pz); px = x; pz = z;
        pos.push(x + nx * o0, 0, z + nz * o0, x + nx * o1, 0, z + nz * o1); uv.push(o0, s, o1, s);
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); }
      return g;
    };
    const along = (z, off) => { const x = pathX(z), d = (pathX(z + .01) - x) / .01, L = Math.hypot(d, 1); return [x + off / L, z - off * d / L]; };
    put(strip(-3.5, 3.5), K.pave, 0, .016, 0);
    for (const sg of [-1, 1]) { put(strip(sg * 3.5, sg * 3.85), K.edge, 0, .018, 0); put(strip(sg * 3.85, sg * 5.4), K.bed, 0, .017, 0); }
    // flower beds along the path and the plaza's edge: instanced blooms in reds, oranges, pinks and white over dark leaves
    {
      const spots = [];
      for (const sg of [-1, 1]) for (let z = 18.2; z < 36; z += .2) for (let k = 0; k < 6; k++) spots.push(along(z + R() * .2, sg * (4.0 + k * .23 + R() * .1)));
      for (const sx of [-1, 1]) for (let x = 5.8; x < 21.5; x += .22) for (let k = 0; k < 5; k++) spots.push([sx * (x + R() * .15), 18.15 + k * .22 + R() * .08]);
      for (const sx of [-1, 1]) { put(tplane(15.8, 1.2), K.bed, sx * 13.7, .015, 18.65, -Math.PI / 2); put(boxGeo(15.8, .12, .12), K.edge, sx * 13.7, .06, 19.3); }
      const cols = [0xd8243a, 0xef6a1e, 0xf2a81c, 0xe84f88, 0xfaf3ea, 0xc21d2c, 0xf07a3a].map(c => new THREE.Color(c));
      const bloom = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.075, 0), K.flower, spots.length), lv = new THREE.InstancedMesh(new THREE.ConeGeometry(.14, .3, 5), K.leaf, spots.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V();
      spots.forEach(([x, z], i) => { const s = .8 + R() * .5; m4.compose(V(x, .26 + R() * .14, z), q, sc.set(s, s * .7, s)); bloom.setMatrixAt(i, m4); bloom.setColorAt(i, cols[(R() * cols.length) | 0]); m4.compose(V(x, .15, z), q, sc.set(1, .9 + R() * .4, 1)); lv.setMatrixAt(i, m4); });
      for (const im of [bloom, lv]) { im.instanceMatrix.needsUpdate = true; im.receiveShadow = true; level.add(im); }
    }
    // bollard lights along the path's edges, globe lamps and palms beyond the beds
    for (const sg of [-1, 1]) for (let z = 19; z < 36; z += 3.2) { const [x, zz] = along(z, sg * 3.68), lm = K.lamp.clone(); lm.ei0 = K.lamp.emissiveIntensity;
      const pr = brkProp(kit([part(boxGeo(.13, .5, .13), K.bronze, x, .25, zz), part(boxGeo(.17, .14, .17), lm, x, .55, zz)], x, .31, zz), { x, y: .31, z: zz, kind: 'bollard', hp: .6, mass: 6, size: [.17, .62, .17], bulbs: lm, glass: true, frag: { n: 7, mats: [K.bronze, lm], s: .05, spread: 1.4 }, m: 'c-fit', shadow: false, name: 'বাতি' });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), K.pool); pool.rotation.x = -Math.PI / 2; pool.position.set(x, .035, zz); level.add(pool); this._pools.push([pr, pool]); }
    for (const z of [30.8, 25.5, 19.6]) for (const sg of [-1, 1]) lampPost(pathX(z) + sg * 6.4, z);
    for (const z of [34.5, 28.5, 22.6]) for (const sg of [-1, 1]) palm(pathX(z) + sg * 6.4, z, 6.2 + R() * 1.6);
    for (const [x, z, h] of [[-30, 14, 7.5], [30, 14, 7], [-31, 23, 8], [31, 22, 7.5], [-30, 31.5, 7], [30, 31, 8], [-24, 33.5, 6.5], [24, 33.5, 6.8], [-26, -8, 8], [26, -10, 7.5], [-25, -26, 7], [25, -27, 8], [-31, 0, 7], [31, 2, 7.2]]) palm(x, z, h);
    for (const [x, z] of [[-9.6, 12.7], [9.6, 12.7], [-16.6, 12.7], [16.6, 12.7], [-21.5, 16.6], [21.5, 16.6]]) lampPost(x, z);
    // marble planters with small palms on the plaza (cover)
    for (const [x, z] of [[-7.4, 14.6], [7.4, 14.6], [-18.6, 14.6], [18.6, 14.6]]) { box(x, z, 1.5, 1.5, .7, K.whiteP, 0, 'crate').nomark = false; put(boxGeo(1.56, .08, 1.56), K.cream, x, .72, z); put(tplane(1.3, 1.3), K.bed, x, .705, z, -Math.PI / 2);
      for (let k = 0; k < 26; k++) { const fx = x + (R() - .5) * 1.15, fz = z + (R() - .5) * 1.15; put(new THREE.ConeGeometry(.12, .26, 5), K.leaf, fx, .83, fz); put(new THREE.IcosahedronGeometry(.07, 0), [K.flowerR, K.flowerO, K.flowerP][k % 3], fx, .97 + R() * .05, fz); } }
    { // the ablution area (অজুখানা): a marble wall of taps, a channel, a ledge to sit on, a white roof on slender columns
      box(-17, 20.3, 14.5, .4, 1.3, H.marble); put(boxGeo(14.5, .22, .5), H.marble, -17, .11, 19.6);
      put(boxGeo(14.5, .03, .32), M.water, -17, .225, 19.6);
      box(-17, 18.6, 14.5, .55, .45, H.marble);
      for (let x = -23.6; x <= -10.4; x += .9) { put(new THREE.CylinderGeometry(.018, .018, .16, 6), H.steel, x, .95, 20.04, Math.PI / 2); put(new THREE.SphereGeometry(.03, 6, 5), H.steel, x, .95, 19.95); }
      for (const x of [-24.4, -17, -9.6]) for (const z of [17.6, 20.9]) { put(new THREE.CylinderGeometry(.11, .13, 2.6, 10), K.whiteP, x, 1.3, z); put(boxGeo(.3, .12, .3), K.cream, x, 2.56, z); solid(x, z, .26, .26, 2.6, 0, 'c-pole'); }
      put(boxGeo(15.6, .22, 4.2), K.white, -17, 2.72, 19.25); merlons(-24.8, 17.15, -9.2, 17.15, 2.83, .9, .55);
      for (let k = 0; k < 8; k++) PIGEON.perches.push({ p: V(-23.5 + k * 1.9, 3.15, 17.2), used: null });
      for (let k = 0; k < 10; k++) hosJug(H, -23 + k * 1.35 + R() * .3, 17.9 - R() * .3, k);
    }
    cng(M, 13.6, 24.2, .5); rickshaw(M, R, 5.5, 26, -.3); rickshaw(M, R, 14, 28.6, .9);

    // ================= the minarets: square lit bases, octagonal shafts with two balconies, a lantern and a gold onion =================
    for (const sx of [-1, 1]) {
      const x = sx * 16.6, z = 7.8;
      box(x, z, 3.0, 3.0, 9, K.white); put(boxGeo(3.3, .3, 3.3), K.whiteP, x, 9.15, z);
      for (const [dx, dz, ry] of [[0, 1.51, 0], [0, -1.51, Math.PI], [1.51, 0, Math.PI / 2], [-1.51, 0, -Math.PI / 2]]) for (const y of [2.2, 5.6]) for (const o of [-.6, .6]) put(winGeo(.17, y, y + 1.9, .2), K.lit, x + dx + (dz ? o : 0), 0, z + dz + (dx ? o : 0), 0, ry, 0);
      merlons(x - 1.6, z + 1.6, x + 1.6, z + 1.6, 9.3, .8, .6); merlons(x - 1.6, z - 1.6, x + 1.6, z - 1.6, 9.3, .8, .6); merlons(x - 1.6, z - 1.6, x - 1.6, z + 1.6, 9.3, .8, .6); merlons(x + 1.6, z - 1.6, x + 1.6, z + 1.6, 9.3, .8, .6);
      put(new THREE.CylinderGeometry(1.15, 1.25, 13, 8), K.white, x, 9.3 + 6.5, z);
      for (const y of [11, 14.6, 19.6]) { put(new THREE.CylinderGeometry(1.3 - (y - 9.3) * .008, 1.3 - (y - 9.3) * .008, .22, 8), K.whiteP, x, y, z); put(new THREE.CylinderGeometry(1.27 - (y - 9.3) * .008, 1.27 - (y - 9.3) * .008, .06, 8), K.gold, x, y + .14, z); }
      for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + Math.PI / 8; for (const y of [12, 17]) put(winGeo(.15, y, y + 1.6, .16), K.lit, x + Math.sin(a) * 1.17, 0, z + Math.cos(a) * 1.17, 0, a, 0); }
      for (const [y0, r0, rs] of [[22.3, 1.95, 1.15], [30.4, 1.5, .88]]) {
        put(new THREE.CylinderGeometry(r0, rs, .9, 16), K.white, x, y0 - .45, z); put(new THREE.CylinderGeometry(r0, r0, .2, 16), K.whiteP, x, y0 + .1, z);
        for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; put(boxGeo(.36, .55, .16), K.white, x + Math.sin(a) * (r0 - .1), y0 + .47, z + Math.cos(a) * (r0 - .1), 0, a, 0); put(new THREE.ConeGeometry(.24, .26, 4), K.white, x + Math.sin(a) * (r0 - .1), y0 + .87, z + Math.cos(a) * (r0 - .1), 0, a + Math.PI / 4, 0); }
        put(new THREE.TorusGeometry(r0 - .02, .035, 5, 24), K.gold, x, y0 - .9, z, Math.PI / 2);
      }
      put(new THREE.CylinderGeometry(.9, 1.0, 8, 12), K.white, x, 22.5 + 4, z);
      for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + Math.PI / 12; put(winGeo(.13, 25, 26.4, .14), K.lit, x + Math.sin(a) * .97, 0, z + Math.cos(a) * .97, 0, a, 0); }
      put(new THREE.CylinderGeometry(.78, .78, 3, 12), K.white, x, 30.6 + 1.5, z);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; put(winGeo(.22, 30.9, 32.4, .26), K.lit, x + Math.sin(a) * .785, 0, z + Math.cos(a) * .785, 0, a, 0); }
      put(new THREE.CylinderGeometry(.98, .98, .22, 12), K.whiteP, x, 33.7, z); put(onion(.95, 1.9, 24), K.gold, x, 33.8, z); finial(x, 35.65, z, 1.3);
    }

    // ================= the front: the great portal (pishtaq) with three nested pointed arches, an arcade either side =================
    { const PW = 5.6, PH = 16.4, PZ = 10.8;
      // the front frame round the outer arch
      const fr = [[-PW, 0], [-3.6, 0], ...AP(3.6, 9.6, 4.5, 14), [3.6, 0], [PW, 0], [PW, PH], [-PW, PH]];
      at(WG(fr, [], 1.8), K.white, 0, 0, PZ - .9);
      const L2 = [[-3.6, 0], ...AP(3.6, 9.6, 4.5, 14), [3.6, 0], [2.9, 0], ...AP(2.9, 8.2, 3.6, 14).reverse(), [-2.9, 0]];
      at(WG(L2, [], 1.4), K.bandS, 0, 0, 8.3);
      const L3 = [[-2.9, 0], ...AP(2.9, 8.2, 3.6, 14), [2.9, 0], [2.2, 0], ...AP(2.2, 6.6, 2.8, 14).reverse(), [-2.2, 0]];
      at(WG(L3, [], 1.35), K.white, 0, 0, 6.925);
      for (const sx of [-1, 1]) { box(sx * 4.6, 8.0, 2.0, 3.5, PH, K.white, 0, 'wall', false); }
      solid(-4.6, 8.525, 2.0, 4.55, PH, 0, 'wall').mat = K.white; solid(4.6, 8.525, 2.0, 4.55, PH, 0, 'wall').mat = K.white;
      for (const sx of [-1, 1]) { solid(sx * 3.25, 8.3, .7, 1.4, 8.2, 0, 'wall').mat = K.bandS; solid(sx * 2.55, 6.925, .7, 1.35, 6.6, 0, 'wall').mat = K.white; }
      // the lit lattice over the door, the bands round each arch, the rectangular frame round it all
      { const P = AP(2.2, 6.6, 2.8, 12), sh = new THREE.Shape([new THREE.Vector2(-2.2, 3.45), new THREE.Vector2(2.2, 3.45), ...P.slice().reverse().map(p => new THREE.Vector2(p[0], p[1]))]); put(new THREE.ShapeGeometry(sh), K.lit, 0, 0, 6.27); }
      put(boxGeo(3.6, .22, .08), K.goldTrim, 0, 3.32, 6.29);
      at(archBand(3.6, 9.6, 4.5, .9, 0), K.band, 0, 0, PZ + .01); at(archBand(4.18, 9.6, 5.08, .12, 0), K.goldTrim, 0, 0, PZ + .012);
      at(archBand(2.9, 8.2, 3.6, .3, 0), K.trim, 0, 0, 9.01); at(archBand(2.2, 6.6, 2.8, .14, 0), K.goldTrim, 0, 0, 7.61);
      for (const sx of [-1, 1]) put(tplane(.9, 15.3), K.band, sx * 4.95, 7.65, PZ + .012);
      put(tplane(10.8, .9), K.band, 0, 15.6, PZ + .012);
      put(boxGeo(PW * 2 + .3, .3, 4.9), K.whiteP, 0, PH + .15, 8.55);
      for (const sx of [-1, 1]) { put(new THREE.CircleGeometry(.5, 32), K.band, sx * 3.8, 13.3, PZ + .016); put(new THREE.TorusGeometry(.52, .05, 6, 32), K.gold, sx * 3.8, 13.3, PZ + .02); } merlons(-PW, PZ - .1, PW, PZ - .1, PH + .3, .85, .9);
      box(0, 6.35, 7.2, .2, PH - CR, K.white, CR, 'wall', false);
      for (const sx of [-1, 1]) { turret(sx * PW, PZ - .05, 0, PH + .9, .42); solid(sx * PW, PZ - .05, .84, .84, PH, 0, 'wall').mat = K.white; put(new THREE.SphereGeometry(.2, 12, 9), K.globe, sx * 4.6, 4.9, PZ + .25); put(boxGeo(.08, .4, .25), K.bronze, sx * 4.6, 4.6, PZ + .05); }
    }
    { const pl = new THREE.PointLight(0xffd29a, 22, 11, 1.5); pl.position.set(0, 4.2, 8.6); level.add(pl);
      for (const sx of [-1, 1]) { const vl = new THREE.PointLight(0xffc88a, 14, 9, 1.5); vl.position.set(sx * 10, 3.6, 8.0); level.add(vl); } }
    // the arcade along the front either side of the portal: pointed arches on slender columns under a crenellated roof
    put(tplane(29.2, 4.25), K.plaza, 0, .015, 8.2, -Math.PI / 2);
    for (const sx of [-1, 1]) {
      const cols = [8.53, 11.47, 14.4], bays = [7.065, 10.0, 12.935].map(c => ({ c: sx * c, hw: 1.25, y0: 3.3, h: 1.55 }));
      at(WG(arcade(bays, sx > 0 ? 5.6 : -14.6, sx > 0 ? 14.6 : -5.6, 5.0), [], .4), K.white, 0, 0, 10.1);
      for (const b of bays) at(archBand(b.hw, b.y0, b.h, .14), K.goldTrim, b.c, 0, 10.31);
      for (const c of cols) {
        const x = sx * c, corner = c > 14;
        if (corner) box(x, 10.1, .62, .62, 5.0, K.white);
        else { put(boxGeo(.5, .3, .5), K.whiteP, x, .15, 10.1); put(new THREE.CylinderGeometry(.18, .2, 2.65, 14), K.whiteM, x, .3 + 1.325, 10.1); put(new THREE.CylinderGeometry(.3, .19, .25, 14), K.cream, x, 3.07, 10.1); put(boxGeo(.62, .1, .62), K.whiteP, x, 3.25, 10.1); solid(x, 10.1, .42, .42, 3.3, 0, 'wall').mat = K.whiteM; }
      }
      at(WG(arcade([{ c: 8.175, hw: 1.6, y0: 3.3, h: 1.6 }], 6.25, 10.1, 5.0), [], .4), K.white, sx * 14.4, 0, 0, -Math.PI / 2);
      put(boxGeo(9.0, .4, 4.15), K.white, sx * 10.1, 5.2, 8.3); solid(sx * 10.1, 8.3, 9.0, 4.15, .4, 5.0, 'roof');
      merlons(sx * 5.6, 10.3, sx * 14.6, 10.3, 5.4, .85, .75); merlons(sx * 14.6, 6.3, sx * 14.6, 10.3, 5.4, .85, .75);
      turret(sx * 14.4, 10.1, 5.4, 1.2, .38);
      for (const c of [7.065, 10.0, 12.935]) { put(winGeo(.78, 1.25, 3.2, .85), K.lit, sx * c, 0, 6.27); at(archBand(.78, 3.2, .85, .1, 1.25), K.goldTrim, sx * c, 0, 6.28); }
      for (let k = 0; k < 4; k++) PIGEON.perches.push({ p: V(sx * (6.5 + k * 2.2), 6.2, 10.3), used: null });
      hosShoeRack(H, sx * 7.4, 6.75, 0); hosShoeRack(H, sx * 11.4, 6.75, 0);
    }

    { const spot = (x, y, z, tx, ty, tz, I, a) => { const S = new THREE.SpotLight(0xffd29c, I, 80, a, .75, 1.1); S.position.set(x, y, z); S.target.position.set(tx, ty, tz); level.add(S, S.target); };
      for (const sx of [-1, 1]) { spot(sx * 10, .6, 25, sx * 3.5, 9, 7, 70, .62); spot(sx * 16.6, .4, 13.5, sx * 16.6, 26, 7.8, 60, .2); }
      spot(0, 1.0, 31, 0, 27, -11.85, 130, .3); }
    // ================= the hall: x -14..14, z -30..6. Side aisles under a gallery on three sides, a domed centre, a qibla bay =================
    put(tplane(28, 36.25), K.marble, 0, .013, -12.1, -Math.PI / 2);
    put(new THREE.CircleGeometry(5.2, 64), K.inlay, 0, .018, DZ, -Math.PI / 2);
    for (const [x, z, w, d] of [[0, -23.7, 19.2, .18], [0, .0, 19.2, .18], [-9.5, -11.85, .18, 23.7], [9.5, -11.85, .18, 23.7], [0, -23.35, 18.5, .06], [0, -.35, 18.5, .06], [-9.15, -11.85, .06, 23.0], [9.15, -11.85, .06, 23.0]]) put(tplane(w, d), K.edge, x, .017, z, -Math.PI / 2);
    // the outer walls (two rows of lattice windows in the sides, breakable)
    box(-7.9, ZF, 12.7, .5, HW, K.white); box(7.9, ZF, 12.7, .5, HW, K.white); box(0, ZF, 3.2, .5, HW - 3.2, K.white, 3.2);
    box(0, ZF, 2 * CX + .5, .5, CR - HW, K.white, HW, 'wall', false);
    for (const sx of [-1, 1]) {
      box(sx * WX, -12.1, .5, 36.8, 1.0, K.white); box(sx * WX, -12.1, .5, 36.8, 1.8, K.white, 3.2); box(sx * WX, -12.1, .5, 36.8, HW - 7.2, K.white, 7.2);
      box(sx * WX, -27.25, .5, 6.5, QH + .4 - HW, K.white, HW, 'wall', false);
      const edges = [ZB - .25]; for (const wz of WINZ) edges.push(wz - .65, wz + .65); edges.push(ZF + .25);
      for (let k = 0; k < edges.length; k += 2) { const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 > .05) for (const y0 of [1.0, 5.0]) box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, 2.2, K.white, y0); }
      for (const wz of WINZ) for (const yc of [2.1, 6.1]) {
        const pn = addPane(level, new THREE.PlaneGeometry(1.3, 2.2), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
        pn.m.material = pn.mat0 = H.jali[Math.abs(Math.round(wz + yc)) % 2];
        for (const f of [-1, 1]) at(archBand(.65, yc + .45, .65, .1, yc - 1.1), K.trim, sx * (WX + f * .27), 0, wz, sx * Math.PI / 2);
      }
      for (const wz of WINZ) { put(winGeo(.38, 8.0, 8.9, .4), K.lit, sx * (WX + .27), 0, wz, 0, sx * Math.PI / 2, 0); for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), 1.03, wz + ss * .3), used: null }); }
      // the tile panels on the inside of the outer wall: a dado, a band under the gallery floor and one under its ceiling, panels between the windows
      const fx = sx * (WX - .26), ry = -sx * Math.PI / 2;
      for (const [y0, y1] of [[.15, 1.0], [3.3, 4.6], [7.3, 9.5]]) put(tplane(36.0, y1 - y0), K.wallTile, fx, (y0 + y1) / 2, -12.1, 0, ry, 0);
      for (let k = 0; k < edges.length; k += 2) { const z0 = edges[k] + .3, z1 = edges[k + 1] - .1; if (z1 - z0 > .3) for (const [y0, y1] of [[1.0, 3.2], [5.0, 7.2]]) put(tplane(z1 - z0, y1 - y0), K.wallTile, fx, (y0 + y1) / 2, (z0 + z1) / 2, 0, ry, 0); }
    }
    for (const sx of [-1, 1]) { put(tplane(12.0, 4.4), K.wallTile, sx * 7.9, 2.35, ZF - .26, 0, Math.PI, 0); put(tplane(27.8, 4.3), K.wallTile, 0, 7.35, ZF - .26, 0, Math.PI, 0); }
    merlons(-WX, ZF + .25, -CX - .25, ZF + .25, HW, .9, .8); merlons(CX + .25, ZF + .25, WX, ZF + .25, HW, .9, .8);
    for (const sx of [-1, 1]) { merlons(sx * WX, -24, sx * WX, ZF + .25, HW, .9, .8); merlons(sx * WX, ZB - .25, sx * WX, -24, QH + .4, .9, .8); put(winGeo(1.0, 6.3, 11.0, 1.15), K.lit, sx * 7.7, 0, ZF + .27); at(archBand(1.0, 11.0, 1.15, .32, 6.3), K.band, sx * 7.7, 0, ZF + .28); at(archBand(1.34, 11.0, 1.49, .1, 6.3), K.goldTrim, sx * 7.7, 0, ZF + .285);
      for (const x of [6.4, 9.0]) put(winGeo(.28, 13.0, 13.9, .3), K.lit, sx * x, 0, ZF + .27); for (const x of [11.0, 13.2]) put(winGeo(.4, 6.4, 8.3, .45), K.lit, sx * x, 0, ZF + .27); }
    // the qibla wall: the mihrab in its middle and the minbar beside it are never touched (no collision of their own, no marks on the wall behind)
    box(-8.4, ZB, 11.7, .5, QH + .4, K.white); box(8.4, ZB, 11.7, .5, QH + .4, K.white); box(0, ZB, 5.1, .5, QH + .4, K.white).nomark = true;
    merlons(-WX, ZB - .25, WX, ZB - .25, QH + .4, .9, .8);
    for (const x of [-11, -7, 7, 11]) put(winGeo(.45, 8.6, 10.4, .5), K.lit, x, 0, ZB - .27, 0, Math.PI, 0);
    for (const [x0, x1] of [[-14, -2.7], [2.7, 14]]) for (const [y0, y1] of [[.15, 1.0], [3.3, 4.6]]) put(tplane(x1 - x0, y1 - y0), K.wallTile, (x0 + x1) / 2, (y0 + y1) / 2, ZB + .26);
    { const g = new THREE.Group(), z0 = .06;
      g.add(Mesh(boxGeo(4.4, 7.4, .1), K.whiteP, 0, 3.7, z0));
      const P = AP(1.0, 2.9, 1.4, 12), sh = new THREE.Shape([new THREE.Vector2(-1.0, 0), new THREE.Vector2(1.0, 0), ...P.slice().reverse().map(p => new THREE.Vector2(p[0], p[1]))]);
      const nm = new THREE.Mesh(new THREE.ShapeGeometry(sh), K.lit); nm.position.z = z0 + .06; g.add(nm);
      const b1 = new THREE.Mesh(archBand(1.0, 2.9, 1.4, .16, 0), K.goldTrim); b1.position.z = z0 + .07; g.add(b1);
      const b2 = new THREE.Mesh(archBand(1.25, 3.2, 1.75, .45, 0), K.band); b2.position.z = z0 + .07; g.add(b2);
      const b3 = new THREE.Mesh(archBand(1.75, 3.2, 2.25, .1, 0), K.goldTrim); b3.position.z = z0 + .075; g.add(b3);
      for (const sx of [-1, 1]) { g.add(Mesh(new THREE.CylinderGeometry(.08, .08, 2.9, 10), K.gold, sx * 1.1, 1.45, z0 + .14)); g.add(Mesh(tplane(.5, 6.6), K.band, sx * 1.98, 3.6, z0 + .07)); }
      g.add(Mesh(tplane(4.4, .45), K.band, 0, 6.95, z0 + .07)); g.add(Mesh(boxGeo(4.7, .2, .4), K.cream, 0, 7.5, z0 + .15));
      for (let k = 0; k < 6; k++) { g.add(Mesh(boxGeo(.36, .4, .16), K.whiteP, -1.95 + k * .78, 7.8, z0 + .15)); g.add(Mesh(new THREE.ConeGeometry(.24, .26, 4), K.whiteP, -1.95 + k * .78, 8.13, z0 + .15, 0, Math.PI / 4, 0)); }
      g.position.set(0, 0, ZB + .25); bake(g); }
    { const g = new THREE.Group(); // the minbar: white marble steps between panelled sides, a little domed canopy at the top
      for (let k = 0; k < 5; k++) g.add(Mesh(boxGeo(.9, .3 + k * .3, .42), K.whiteM, 0, (.3 + k * .3) / 2, -k * .42));
      for (const sx of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(.25, 0), new THREE.Vector2(-2.0, 0), new THREE.Vector2(-2.0, 2.2), new THREE.Vector2(-1.7, 2.2), new THREE.Vector2(.25, .9)]); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false }), K.whiteP); m.rotation.y = -Math.PI / 2; m.position.set(sx * .48 + (sx < 0 ? -.07 : 0) + .035, 0, 0); g.add(m); const b = new THREE.Mesh(tplane(1.6, .5), K.band); b.rotation.y = sx * Math.PI / 2; b.position.set(sx * .56, .9, -.9); g.add(b); }
      g.add(Mesh(boxGeo(1.0, .12, .9), K.whiteP, 0, 1.6, -1.95)); for (const [dx, dz] of [[-.42, -1.55], [.42, -1.55], [-.42, -2.35], [.42, -2.35]]) g.add(Mesh(new THREE.CylinderGeometry(.04, .04, 1.3, 8), K.gold, dx, 2.3, dz));
      g.add(Mesh(boxGeo(1.05, .1, .95), K.whiteP, 0, 3.0, -1.95)); g.add(Mesh(onion(.45, .9, 16), K.gold, 0, 3.05, -1.95));
      g.position.set(3.4, 0, ZB + 2.65); bake(g);
      solid(3.4, ZB + 1.55, 1.0, 2.6, 2.6, 0, 'wall').nomark = true; }
    // the caretaker's room behind the side door in the west wall
    { const e = solids.find(b => b.max.x < -13.9 && b.min.y === 0 && b.max.y === 1.0); if (e) { const zs = [e.min.z, e.max.z]; solids.splice(solids.indexOf(e), 1); for (const b of [solid(-WX, (zs[0] + -26.1) / 2, .5, -26.1 - zs[0], 1.0, 0, 'wall'), solid(-WX, (zs[1] + -23.9) / 2, .5, zs[1] + 23.9, 1.0, 0, 'wall')]) { b.mat = K.white; b.nomark = true; } } // part of the outer wall: kept off PhysX
      put(boxGeo(.52, 2.4, 2.2), H.door, -WX - .02, 1.2, -25); }

    // ---- the lower arcade: red and green marble columns with white capitals carry pointed arches under the gallery ----
    const LZ = [-24, -19.95, -15.9, -11.85, -7.8, -3.75, .3];
    const colLow = (x, z, k) => {
      put(boxGeo(.62, .35, .62), K.whiteP, x, .175, z); put(new THREE.CylinderGeometry(.22, .25, 2.36, 16), k % 2 ? K.greenM : K.redM, x, .35 + 1.18, z);
      put(new THREE.TorusGeometry(.24, .04, 6, 16), K.goldTrim, x, .4, z, Math.PI / 2); put(new THREE.TorusGeometry(.235, .035, 6, 16), K.goldTrim, x, 2.68, z, Math.PI / 2); put(new THREE.CylinderGeometry(.36, .23, .3, 16), K.cream, x, 2.86, z); put(boxGeo(.78, .1, .78), K.whiteP, x, 3.06, z);
      solid(x, z, .5, .5, 3.1, 0, 'wall').mat = k % 2 ? K.greenM : K.redM;
    };
    for (const sx of [-1, 1]) {
      LZ.forEach((z, k) => colLow(sx * GE, z, k));
      const bays = []; for (let k = 0; k < 6; k++) bays.push({ c: (LZ[k] + LZ[k + 1]) / 2, hw: 1.72, y0: 3.1, h: 1.2 });
      at(WG(arcade(bays, GZ0, GZ1, GY), [], .36), K.spandrel, sx * GE, 0, 0, -Math.PI / 2);
      for (const b of bays) at(archBand(b.hw, b.y0, b.h, .12), K.trim, sx * (GE - .19), 0, b.c, -Math.PI / 2);
      solid(sx * GE, (GZ0 + GZ1) / 2, .36, GZ1 - GZ0, GY - 3.1, 3.1, 'wall').mat = K.spandrel;
      for (const z of LZ.slice(1, -1)) { put(new THREE.CircleGeometry(.26, 20), K.band, sx * (GE - .19), 4.15, z, 0, -sx * Math.PI / 2, 0); put(new THREE.TorusGeometry(.27, .035, 5, 20), K.gold, sx * (GE - .19), 4.15, z, 0, -sx * Math.PI / 2, 0); }
    }
    for (const x of [-4.9, 4.9]) { // the two columns under the loft's edge run up to its beam
      put(boxGeo(.62, .35, .62), K.whiteP, x, .175, GZ1); put(new THREE.CylinderGeometry(.22, .25, 3.6, 16), K.greenM, x, .35 + 1.8, GZ1); put(new THREE.TorusGeometry(.24, .04, 6, 16), K.goldTrim, x, .4, GZ1, Math.PI / 2);
      put(new THREE.CylinderGeometry(.36, .23, .3, 16), K.cream, x, 4.1, GZ1); put(boxGeo(.7, .1, .7), K.whiteP, x, 4.3, GZ1); solid(x, GZ1, .5, .5, GY, 0, 'wall').mat = K.greenM; }
    // ---- the upper floor (dotola): a gallery at 5 m over both side aisles and the back of the hall, stairs up from beside the door
    // on both sides; the gang posts men up here behind marble balustrades that crack and break. The qibla end stays open ----
    const GW = WX - .25 - GE;
    for (const sx of [-1, 1]) {
      put(boxGeo(GW, .3, GZ1 - GZ0), K.white, sx * (GE + WX - .25) / 2, GY + .15, (GZ0 + GZ1) / 2); solid(sx * (GE + WX - .25) / 2, (GZ0 + GZ1) / 2, GW, GZ1 - GZ0, .3, GY, 'roof').mat = K.white;
      put(tplane(GW, GZ1 - GZ0), K.marble, sx * (GE + WX - .25) / 2, GT + .004, (GZ0 + GZ1) / 2, -Math.PI / 2);
      put(tplane(GW, GZ1 - GZ0), K.ceil, sx * (GE + WX - .25) / 2, GY - .005, (GZ0 + GZ1) / 2, Math.PI / 2);
      put(boxGeo(.3, .5, GZ1 - GZ0), K.whiteP, sx * (GE - .1), GY - .1, (GZ0 + GZ1) / 2);
      put(tplane(GZ1 - GZ0, .42), K.band, sx * (GE - .26), GY - .1, (GZ0 + GZ1) / 2, 0, -sx * Math.PI / 2, 0);
    }
    for (const [x, z, w, d] of [[0, 2.4, 28, 4.2], [0, 5.125, 6.6, 1.25], [-11.5, 5.125, 5.0, 1.25], [11.5, 5.125, 5.0, 1.25]]) {
      put(boxGeo(w, .3, d), K.white, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = K.white; put(tplane(w, d), K.marble, x, GT + .004, z, -Math.PI / 2); put(tplane(w, d), K.ceil, x, GY - .005, z, Math.PI / 2);
    }
    put(boxGeo(19.6, .5, .3), K.whiteP, 0, GY - .1, GZ1); put(tplane(19.6, .42), K.band, 0, GY - .1, GZ1 - .16, 0, Math.PI, 0);
    const NS = 17, RISE = GT / NS, RUN = .33;
    for (const sx of [-1, 1]) {
      for (let k = 0; k < NS; k++) box(sx * (3.4 + RUN * (k + .5)), 5.175, RUN, 1.15, RISE * (k + 1), k % 2 ? K.whiteM : K.whiteP, 0, 'crate');
      solid(sx * 6.2, 4.5, 5.6, .1, .9, GT, 'wall').mat = K.whiteP; put(boxGeo(5.6, .08, .12), K.whiteP, sx * 6.2, GT + .86, 4.5);
      for (let k = 0; k < 15; k++) put(new THREE.CylinderGeometry(.03, .04, .82, 7), K.whiteP, sx * (3.55 + k * .37), GT + .43, 4.5);
      const hr = new THREE.Group(), L = Math.hypot(NS * RUN, GT); hr.add(Mesh(boxGeo(L, .07, .08), K.gold, 0, 0, 0)); hr.position.set(sx * (3.4 + NS * RUN / 2), GT / 2 + .9, 4.62); hr.rotation.z = sx * Math.atan2(GT, NS * RUN); bake(hr);
      for (let k = 0; k < NS; k += 2) put(new THREE.CylinderGeometry(.02, .02, .9, 6), K.gold, sx * (3.4 + RUN * (k + .5)), RISE * (k + 1) + .45, 4.62);
    }
    const RM = { woodDark: K.whiteP, woodLight: K.whiteM, wood: K.cream };
    for (const sx of [-1, 1]) {
      const n = 12, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) hosRail(RM, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT);
      for (let k = 0; k < 2; k++) hosRail(RM, sx * (GE + .1 + (WX - .35 - GE) / 2 * (k + .5)), GZ0 + .07, (WX - .35 - GE) / 2, 0, GT);
    }
    for (let k = 0; k < 8; k++) hosRail(RM, -GE + 2.45 * (k + .5), GZ1 - .07, 2.45, 0, GT);
    // ---- the upper arcade on the gallery's edge: slender white columns, round arches, then the clerestory wall with lit windows ----
    const colUp = (x, z) => { put(boxGeo(.34, .2, .34), K.whiteP, x, GT + .1, z); put(new THREE.CylinderGeometry(.12, .14, 2.95, 12), K.whiteM, x, GT + .2 + 1.475, z); put(new THREE.CylinderGeometry(.22, .13, .22, 12), K.cream, x, 8.26, z); put(boxGeo(.46, .08, .46), K.whiteP, x, 8.41, z); solid(x, z, .28, .28, 8.45 - GT, GT, 'wall').mat = K.whiteM; };
    for (const sx of [-1, 1]) {
      for (let k = 0; k <= 12; k++) colUp(sx * (GE + .05), GZ0 + k * 2.025);
      const ub = []; for (let k = 0; k < 12; k++) ub.push({ c: GZ0 + (k + .5) * 2.025, hw: .84, y0: 8.45, h: .84 });
      at(WG(arcade(ub, GZ0, GZ1, GC), [], .4), K.spandrel, sx * CX, 0, 0, -Math.PI / 2);
      for (const b of ub) at(archBand(b.hw, b.y0, b.h, .09), K.goldTrim, sx * (CX - .21), 0, b.c, -Math.PI / 2);
      const holes = [], wz = []; for (let k = 0; k < 6; k++) { const c = (LZ[k] + LZ[k + 1]) / 2; wz.push(c); holes.push([[c - .55, 10.5], [c + .55, 10.5], ...AP(.55, 12.6, .7, 8).reverse().map(([a, b]) => [c + a, b])]); }
      at(WG([[GZ0 - .2, GC], [GZ1 + .2, GC], [GZ1 + .2, CR], [GZ0 - .2, CR]], holes, .4), K.white, sx * CX, 0, 0, -Math.PI / 2);
      { const sh = new THREE.Shape([[GZ0, GC + .25], [GZ1, GC + .25], [GZ1, CT], [GZ0, CT]].map(p => new THREE.Vector2(p[0], p[1]))); for (const hp of holes) sh.holes.push(new THREE.Path(hp.map(p => new THREE.Vector2(p[0], p[1])))); at(new THREE.ShapeGeometry(sh), K.inner, sx * (CX - .205), 0, 0, -Math.PI / 2); }
      for (const c of wz) { const pn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.9), K.day); pn.position.set(sx * CX, 11.95, c); pn.rotation.y = Math.PI / 2; bake(pn); at(archBand(.55, 12.6, .7, .12, 10.5), K.goldTrim, sx * (CX - .21), 0, c, -Math.PI / 2); }
      put(boxGeo(.6, .25, GZ1 - GZ0 + .4), K.whiteP, sx * (CX - .05), GC + .12, (GZ0 + GZ1) / 2);
      put(tplane(GZ1 - GZ0, .45), K.band, sx * (CX - .21), 14.05, (GZ0 + GZ1) / 2, 0, -sx * Math.PI / 2, 0);
      solid(sx * CX, (GZ0 + GZ1) / 2, .4, GZ1 - GZ0, CT - 8.45, 8.45, 'wall').nomark = true;
      // the gallery ceiling (painted), its roof, and the end wall over the gallery at the qibla bay
      put(boxGeo(WX - .25 - CX - .2, .4, ZF - .25 - GZ0), K.white, sx * (CX + .2 + WX - .25) / 2, GC + .2, (GZ0 + ZF - .25) / 2);
      put(tplane(WX - .25 - CX - .2, ZF - .25 - GZ0), K.ceil, sx * (CX + .2 + WX - .25) / 2, GC - .005, (GZ0 + ZF - .25) / 2, Math.PI / 2);
      solid(sx * (CX + .2 + WX - .25) / 2, (GZ0 + ZF - .25) / 2, WX - .25 - CX - .2, ZF - .25 - GZ0, .4, GC, 'roof');
      box(sx * 12.0, GZ0, 4.0, .4, QH - GC, K.white, GC, 'wall', false); put(winGeo(.4, 10.1, 11.0, .4), K.day, sx * 12.0, 0, GZ0 + .21);
      merlons(sx * CX, -24, sx * CX, ZF + .25, CR, .9, .85);
      for (const z of [-18, -5.5]) smallDome(sx * 12.1, HW, z, 1.0);
    }
    // the front of the upper arcade over the loft, and the wall over it with lit windows and a round lattice
    { const fb = []; for (let k = 0; k < 8; k++) fb.push({ c: -GE + (k + .5) * 2.45, hw: 1.06, y0: 8.3, h: 1.06 });
      for (let k = 1; k < 8; k++) colUp(-GE + k * 2.45, .2);
      at(WG(arcade(fb, -CX, CX, GC), [], .4), K.spandrel, 0, 0, GZ1);
      for (const b of fb) at(archBand(b.hw, b.y0, b.h, .09), K.goldTrim, b.c, 0, GZ1 - .21, Math.PI);
      put(boxGeo(2 * CX + .2, CR - GC, .4), K.white, 0, (GC + CR) / 2, GZ1); put(tplane(2 * CX, CT - GC - .25), K.inner, 0, (GC + .25 + CT) / 2, GZ1 - .205, 0, Math.PI, 0);
      for (const x of [-6.6, -3.0, 3.0, 6.6]) { put(winGeo(.55, 10.5, 12.6, .7), K.day, x, 0, GZ1 - .21, 0, Math.PI, 0); at(archBand(.55, 12.6, .7, .12, 10.5), K.goldTrim, x, 0, GZ1 - .22, Math.PI); }
      put(new THREE.CircleGeometry(1.25, 32), K.day, 0, 12.0, GZ1 - .21, 0, Math.PI, 0); put(new THREE.TorusGeometry(1.3, .08, 6, 32), K.gold, 0, 12.0, GZ1 - .22);
      put(boxGeo(2 * CX, .25, .6), K.whiteP, 0, GC + .12, GZ1 - .05); put(tplane(2 * CX, .45), K.band, 0, 14.05, GZ1 - .21, 0, Math.PI, 0);
      solid(0, GZ1, 2 * CX, .4, CT - 8.3, 8.3, 'wall');
      merlons(-CX, ZF + .25, -5.6, ZF + .25, CR, .9, .85); merlons(5.6, ZF + .25, CX, ZF + .25, CR, .9, .85); }
    // the screen of three tall arches at the start of the qibla bay, the bay itself under a painted ceiling
    { const sb = [{ c: -7.35, hw: 2.2, y0: 6.4, h: 2.6 }, { c: 0, hw: 4.58, y0: 6.4, h: 4.9 }, { c: 7.35, hw: 2.2, y0: 6.4, h: 2.6 }];
      at(WG(arcade(sb, -CX - .2, CX + .2, CR), [], .42), K.white, 0, 0, GZ0);
      at(archBand(4.58, 6.4, 4.9, .34), K.band, 0, 0, GZ0 + .22); for (const sx of [-1, 1]) { at(archBand(2.2, 6.4, 2.6, .16), K.goldTrim, sx * 7.35, 0, GZ0 + .22); put(winGeo(.5, 9.9, 11.6, .6), K.day, sx * 7.35, 0, GZ0 + .22); }
      put(tplane(2 * CX, .45), K.band, 0, 14.05, GZ0 + .22);
      for (const sx of [-1, 1]) { const x = sx * 4.9; put(boxGeo(.8, .4, .8), K.whiteP, x, .2, GZ0); put(new THREE.CylinderGeometry(.3, .33, 5.45, 16), K.redM, x, .4 + 2.725, GZ0); put(new THREE.TorusGeometry(.33, .05, 6, 16), K.goldTrim, x, .48, GZ0, Math.PI / 2); put(new THREE.CylinderGeometry(.46, .3, .4, 16), K.cream, x, 6.05, GZ0); put(boxGeo(.95, .12, .95), K.whiteP, x, 6.32, GZ0); solid(x, GZ0, .66, .66, 6.4, 0, 'wall').mat = K.redM; }
      solid(0, GZ0, 2 * CX, .42, CT - 11.3, 11.3, 'wall'); for (const sx of [-1, 1]) solid(sx * 7.35, GZ0, 4.9, .42, 11.3 - 9.0, 9.0, 'wall');
      put(boxGeo(2 * WX + .5, .4, 6.6), K.white, 0, QH + .2, -27.2); put(tplane(2 * WX - .5, GZ0 - ZB - .25), K.ceil, 0, QH - .005, (GZ0 + ZB + .25) / 2, Math.PI / 2);
      solid(0, (GZ0 + ZB) / 2, 2 * WX, GZ0 - ZB, .4, QH, 'roof');
      merlons(-CX, GZ0 - .2, CX, GZ0 - .2, CR, .9, .85); }
    // ---- the dome: a painted ceiling round a circular opening, a drum ringed with windows, the painted dome; outside a gold dome ----
    { const rect = [[-CX + .2, -GZ1 + .2], [CX - .2, -GZ1 + .2], [CX - .2, -GZ0 - .2], [-CX + .2, -GZ0 - .2]], circ = r => { const a = []; for (let i = 0; i < 64; i++) { const t = i / 64 * 6.283; a.push([Math.cos(t) * r, -DZ + Math.sin(t) * r]); } return a; };
      const cs = new THREE.Shape(rect.map(p => new THREE.Vector2(p[0], -p[1]))); cs.holes.push(new THREE.Path(circ(DR).map(p => new THREE.Vector2(p[0], -p[1]))));
      const cg = new THREE.ShapeGeometry(cs, 32); cg.rotateX(Math.PI / 2); put(cg, K.ceil, 0, CT - .005, 0);
      const rg = WG(rect.map(p => [p[0], -p[1]]), [circ(DR + .2).map(p => [p[0], -p[1]])], .4); rg.rotateX(Math.PI / 2); put(rg, K.white, 0, CT + .2, 0);
      solid(-7.5, (GZ0 + GZ1) / 2, 4.6, GZ1 - GZ0, .4, CT, 'roof'); solid(7.5, (GZ0 + GZ1) / 2, 4.6, GZ1 - GZ0, .4, CT, 'roof'); solid(0, (GZ0 + GZ1) / 2, 10.4, GZ1 - GZ0, .4, CT + 8, 'roof');
      put(new THREE.TorusGeometry(DR + .05, .12, 6, 64), K.goldTrim, 0, CT - .1, DZ, Math.PI / 2);
      put(new THREE.CylinderGeometry(DR, DR, DH, 64, 1, true), K.drumIn, 0, CT + DH / 2, DZ);
      put(new THREE.CylinderGeometry(DR + .5, DR + .5, DH, 64, 1, true), K.white, 0, CR + DH / 2, DZ);
      for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * 6.283, s = Math.sin(a), c = Math.cos(a);
        put(new THREE.PlaneGeometry(.95, 2.8), K.day, s * (DR - .05), CT + DH / 2, DZ + c * (DR - .05), 0, a + Math.PI, 0);
        put(winGeo(.42, CR + 1.0, CR + 3.3, .45), K.lit, s * (DR + .52), 0, DZ + c * (DR + .52), 0, a, 0);
        put(boxGeo(.3, DH, .2), K.whiteP, Math.sin(a + .196) * (DR + .55), CR + DH / 2, DZ + Math.cos(a + .196) * (DR + .55), 0, a + .196, 0); }
      put(new THREE.TorusGeometry(DR + .02, .1, 6, 64), K.goldTrim, 0, CT + DH, DZ, Math.PI / 2);
      put(new THREE.SphereGeometry(DR, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), K.dome, 0, CT + DH, DZ);
      const prof = [[10.0, 0], [10.1, 1.2], [9.9, 3.2], [9.25, 5.3], [8.05, 7.2], [6.35, 8.8], [4.35, 10.0], [2.35, 10.8], [.85, 11.25], [.001, 11.4]].map(([r, y]) => [r, y * 1.15]);
      put(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 72), K.gold, 0, CR + DH, DZ);
      for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, pts = prof.slice(0, 9).map(([r, y]) => V(Math.sin(a) * (r + .06), CR + DH + y, DZ + Math.cos(a) * (r + .06))); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .07, 4), K.goldDark); }
      put(new THREE.TorusGeometry(10.02, .16, 6, 64), K.gold, 0, CR + DH, DZ, Math.PI / 2);
      finial(0, CR + DH + 13.05, DZ, 3.2);
      for (const [x, z] of [[-CX, ZF + .25], [CX, ZF + .25], [-CX, GZ0 - .2], [CX, GZ0 - .2]]) turret(x, z, CR, 1.9, .5);
      for (const [x, z, y] of [[-WX, ZF + .25, HW], [WX, ZF + .25, HW], [-WX, ZB - .25, QH + .4], [WX, ZB - .25, QH + .4], ]) turret(x, z, y, 1.5, .45);
      // the medallions on the walls under the dome: plain gold-rimmed patterns, nothing written on them
      for (const sx of [-1, 1]) for (const z of [-15.9, -7.8]) { put(new THREE.CircleGeometry(1.25, 40), K.medal, sx * (CX - .24), 11.9, z, 0, -sx * Math.PI / 2, 0); put(new THREE.TorusGeometry(1.27, .08, 6, 40), K.gold, sx * (CX - .25), 11.9, z, 0, -sx * Math.PI / 2, 0); }
    }
    // ---- the great chandelier under the dome: four rings of white globes hung from one rod (fixed; the smaller ones break) ----
    { const y0 = 7.0, rod = CT + DH + DR - .2;
      put(new THREE.CylinderGeometry(.035, .035, rod - (y0 + 4.2), 6), K.gold, 0, (rod + y0 + 4.2) / 2, DZ);
      put(new THREE.SphereGeometry(.38, 14, 10), K.gold, 0, y0 + 3.4, DZ); put(new THREE.ConeGeometry(.3, .9, 14), K.gold, 0, y0 + 2.7, DZ, Math.PI);
      const top = V(0, y0 + 4.2, DZ);
      for (const [r, dy, n] of [[7.6, -.9, 48], [6.2, 0, 40], [4.1, 1.3, 28], [2.2, 2.4, 16], [.95, 3.2, 8]]) {
        const y = y0 + dy; put(new THREE.TorusGeometry(r, .05, 6, Math.max(24, n * 2)), K.gold, 0, y, DZ, Math.PI / 2);
        for (let k = 0; k < n; k++) { const a = k / n * 6.283, x = Math.sin(a) * r, z = DZ + Math.cos(a) * r; put(new THREE.CylinderGeometry(.06, .04, .12, 6), K.gold, x, y + .08, z); put(new THREE.SphereGeometry(.15, 10, 8), K.globe, x, y + .26, z); }
        for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283, p = V(Math.sin(a) * r, y, DZ + Math.cos(a) * r), d = top.clone().sub(p), L = d.length(), g = new THREE.CylinderGeometry(.012, .012, L, 4); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(p.x, p.y, p.z); put(g, K.gold); }
      }
      const L = new THREE.PointLight(0xffc98c, 60, 42, 1.35); L.position.set(0, y0 + 1.2, DZ); level.add(L);
      for (const sx of [-1, 1]) { const A = new THREE.PointLight(0xffcf98, 12, 26, 1.4); A.position.set(sx * 12, 6.8, -11); level.add(A); }
      // smaller fixed rings of globes in the aisles, the galleries and the corners of the hall
      for (const sx of [-1, 1]) { for (const z of [-21, -15, -9, -3]) { put(new THREE.CylinderGeometry(.015, .015, .3, 4), K.gold, sx * 12, GY - .15, z); ringB(sx * 12, 3.75, z, [[.6, 0, 8]]); ringB(sx * 12, 8.5, z + 1.5, [[.7, 0, 10]]); } ringB(sx * 11.5, 10.5, -27.5, [[1.0, 0, 12]]); }
      for (const [x, z] of [[-6.5, -20.4], [6.5, -20.4], [-6.5, -3.3], [6.5, -3.3]]) { put(new THREE.CylinderGeometry(.015, .015, CT - 9.4, 4), K.gold, x, (CT + 9.4) / 2, z); ringB(x, 7.2, z, [[2.5, 0, 24], [1.6, .9, 16], [.8, 1.7, 8]]); }
      // more globes, as in Saimon's renders: rings at the middle of each side of the dome, and a lit globe on every post of the gallery rails
      for (const [x, z] of [[-6.8, DZ], [6.8, DZ], [0, -21.6], [0, -2.1]]) { put(new THREE.CylinderGeometry(.015, .015, CT - 8.6, 4), K.gold, x, (CT + 8.6) / 2, z); ringB(x, 7.9, z, [[1.9, 0, 20], [1.1, .8, 12]]); }
      for (const sx of [-1, 1]) for (let z = GZ0 + .6; z < GZ1; z += 1.25) { put(new THREE.CylinderGeometry(.03, .03, .22, 6), K.gold, sx * (GE - .05), GY + GT * 0 + 1.18, z); put(new THREE.SphereGeometry(.1, 8, 6), K.globe, sx * (GE - .05), GY + 1.36, z); }
    }
    // ---- the doors ----
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.add(Mesh(boxGeo(1.6, 3.2, .1), H.door, -sx * .8, 1.6, 0)); for (let k = 0; k < 4; k++) g.add(Mesh(boxGeo(1.3, .05, .12), H.brass, -sx * .8, .6 + k * .7, 0)); { const st = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) for (const f of [-1, 1]) st.push(new THREE.SphereGeometry(.03, 6, 4).translate(-sx * (.25 + i * .37), .3 + j * .33, f * .06).toNonIndexed()); g.add(new THREE.Mesh(mergeGeometries(st), H.brass)); }
      g.position.set(sx * 1.6, 0, ZF); level.add(g); this.hostage.doors.push({ g, closed: 0, open: sx * -1.45 });
    }
    this.hostage.doorSolids.push(solid(0, ZF, 3.2, .5, 3.2, 0, 'crate'));
    // ---- the fittings that break ----
    for (const [x, z] of [[-5.2, -1.3], [5.2, -1.3]]) hosChandelier(H, x, 9.0, z, 1.3, 12, 5.2);
    for (const [x, z] of [[-6.2, -27.2], [6.2, -27.2]]) hosChandelier(H, x, 8.2, z, 1.2, 11, 3.5);
    for (const sx of [-1, 1]) {
      for (const z of [-3.5, -10.5, -17.5]) { hosFan(H, sx * 12, GY - .3, z, 10 + R() * 3, .26); hosFan(H, sx * 12, GC - .95, z - 3, 9 + R() * 3, .9); }
      hosFan(H, sx * 7, GY - .3, 2.4, 10 + R() * 3, .26);
      for (const z of [-19, -12, -5]) for (let k = 0; k < 3; k++) hosChair(H, sx * (11.4 + k * .6), z, sx > 0 ? -Math.PI / 2 : Math.PI / 2, k + (z | 0), GT);
      hosStandFan(H, sx * 13.4, -9, sx > 0 ? -Math.PI / 2 : Math.PI / 2, GT);
      for (const z of [-7, -14, -21]) hosTube(H, sx * (WX - .3), 2.9, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
      for (const z of [-7, -21]) hosAC(H, sx * (WX - .38), 7.6, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
      hosClock(H, sx * 8, 3.8, ZB + .3, 0);
      hosSpeaker(H, sx * 4.9, 4.6, GZ0 + .38, 0); hosSpeaker(H, sx * 4.9, 3.6, GZ1 - .29, Math.PI);
    }
    hosClock(H, -6, 6.4, ZF - .3, Math.PI);
    for (const [x, z] of [[-13, 4.8], [13, 4.8], [-13, -29], [13, -29]]) hosStandFan(H, x, z, x > 0 ? -Math.PI / 2 + .5 : Math.PI / 2 - .5);
    for (let k = 0; k < 5; k++) { hosChair(H, -12.6 + k * .58, 4.2, Math.PI, k); hosChair(H, 10.3 + k * .58, 4.2, Math.PI, k + 2); }
    // ---- doves ----
    makePigeons(hosDoveRM(), level, 18, R);
    hosHallDoves(14, [-8, -22, 8, -2, 9.5, 12.5], [0, ZF]);
  },
};

export { mosqueLevel };
