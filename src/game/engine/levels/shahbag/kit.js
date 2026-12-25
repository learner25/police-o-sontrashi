import '../gulshan/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, irand, rand } from '../../core/util.js';
import { std } from '../../world/textures.js';
import { CROWD_SRC, level, levelId, pickR } from '../builder.js';
import { BNF, bambooTex, chataiTex, checkTex, clothTex, ctex, facadeTex, fontReady, hsl, mudTex, plasterTex, signTex, stdc, tarpTex, tinTex } from '../../world/dhakaTextures.js';
import { glowSign } from '../gulshan/kit.js';
import { SND, ac, bus, listenerPos, master, noiseBuf, nz, tone } from '../../audio/sfx.js';
import { G } from '../../game/state.js';
import { aimBone, civs, shout } from '../../actors/civilians.js';

/* ---- Shahbag (শাহবাগ চত্বর), level ১১: a mass sit-in fills the junction. The protest crowd is made of two kinds of people:
   - the civilians already in the game (CIV_N), who stand with placards or punch the air on the chant and run when shots ring out;
   - a packed crowd behind the police barriers at each road mouth and on the stage, drawn as instanced figures baked once from the
     soldiers' own man and woman models (posed, coloured per instance), with cheaper hand-built figures further back.
   Their demands are generic ones; no party, person or logo appears anywhere. ---- */
const PROT = { spots: [], made: false, t: 0, calm: 0, pump: 0, cyc: 1.5, geo: null, lo: null, mats: null, inst: [], snd: null, bubT: 3, sayT: 8, fig: [], said: 0 };
const PROT_SLOGANS = ['আমাদের দাবি মানতে হবে', 'ন্যায়বিচার চাই', 'নিরাপদ সড়ক চাই', 'শিক্ষার অধিকার চাই', 'দ্রব্যমূল্য কমাও', 'কর্মসংস্থান চাই', 'মানুষের নিরাপত্তা চাই', 'দাবি না মানলে ঘরে ফিরব না', 'জবাব চাই', 'বিচার চাই'];
const PROT_CHANTS = ['দাবি মানতে হবে!', 'আমাদের দাবি, মানতে হবে!', 'বিচার চাই, বিচার চাই!', 'জেগেছে রে জেগেছে, ছাত্রসমাজ জেগেছে!', 'নিরাপদ সড়ক চাই!', 'দ্রব্যমূল্য কমাও!', 'রাজপথ ছাড়ব না!'];
const PROT_TOP = [0xf1efe8, 0xc94f3d, 0x1c1c1e, 0x8fb7d9, 0xe0b24a, 0x5d8a4f, 0x7a2236, 0xe7d3b0, 0x2f5f8f, 0x6c4f86, 0xf4f4f0, 0x3f7a6a];
const PROT_LOW = [0x24324a, 0x1e1e20, 0x3a3f5c, 0x5b3b2a, 0x6a5a3a, 0x46506a, 0x2f4a3a, 0xe9e4d6];
// a placard: hand-painted words on a white, yellow or red board
function placardTex(text, k) {
  const [bg, fg] = [['#f6f2e6', '#b3120c'], ['#ffd84a', '#111111'], ['#c62828', '#ffffff'], ['#ffffff', '#0d3b8a'], ['#f6f2e6', '#111111']][k % 5];
  return ctex(256, 160, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(' '), lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
    let fs = lines.length > 1 ? 50 : 60; g.font = `700 ${fs}px ${BNF}`;
    while (Math.max(...lines.map(l => g.measureText(l).width)) > W - 26 && fs > 18) { fs -= 3; g.font = `700 ${fs}px ${BNF}`; }
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.08 + 3));
  });
}
// a long cloth banner
function bannerTex(text, bg, fg, w = 1024, h = 176) {
  return ctex(w, h, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.fillRect(0, 8, W, 6); g.fillRect(0, H - 14, W, 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 104; g.font = `700 ${fs}px ${BNF}`;
    while (g.measureText(text).width > W - 60 && fs > 24) { fs -= 4; g.font = `700 ${fs}px ${BNF}`; }
    g.fillText(text, W / 2, H / 2 + 4);
  });
}
// the national flag: green with the red disc set a little towards the pole
const flagTex = () => ctex(300, 180, (g, W, H) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, W, H); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(W * .45, H / 2, H * .33, 0, 7); g.fill(); });
// a site hoarding: white sheets on a frame, the project's name, a green band at the foot, spray paint over it all
function hoardTex(k) {
  return ctex(512, 256, (g, W, H) => {
    g.fillStyle = '#eceae2'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d7a45'; g.fillRect(0, H * .8, W, H * .2); g.fillStyle = '#b3202c'; g.fillRect(0, 0, W, 6);
    g.strokeStyle = '#9b9a92'; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
    g.fillStyle = '#1b3f8f'; g.textAlign = 'center'; g.font = `700 30px ${BNF}`;
    g.fillText(['ঢাকা ম্যাস র‍্যাপিড ট্রানজিট', 'মেট্রোরেল নির্মাণ কাজ চলছে', 'সাবধান! নির্মাণ এলাকা'][k], W / 2, H * .3);
    g.font = `500 22px ${BNF}`; g.fillText(['ডেভেলপমেন্ট প্রকল্প · প্যাকেজ সিপি-০৬', 'সাময়িক অসুবিধার জন্য দুঃখিত', 'অনুমতি ছাড়া প্রবেশ নিষেধ'][k], W / 2, H * .45);
    g.fillStyle = '#fff'; g.font = `700 26px ${BNF}`; g.fillText('ঢাকা মেট্রো', W / 2, H * .92);
    for (let i = 0; i < 6; i++) { // spray paint and torn posters
      g.strokeStyle = ['#111', '#2a4fa0', '#c22', '#1a7a3a'][i % 4]; g.lineWidth = rand(3, 7); g.beginPath(); let x = rand(0, W), y = rand(H * .45, H * .8); g.moveTo(x, y);
      for (let k2 = 0; k2 < 6; k2++) { x += rand(-30, 40); y += rand(-20, 20); g.quadraticCurveTo(x + rand(-20, 20), y + rand(-25, 25), x, y); } g.stroke();
    }
    for (let i = 0; i < 4; i++) { g.fillStyle = hsl(irand(0, 360), 40, rand(55, 80)); const x = rand(0, W - 70), y = rand(H * .5, H * .7); g.fillRect(x, y, 60, 80); g.fillStyle = 'rgba(0,0,0,.5)'; for (let q = 0; q < 4; q++) g.fillRect(x + 6, y + 10 + q * 15, rand(25, 45), 5); }
  });
}
// a kerb painted in blocks (black and white on the pavements; grey and black with a yellow line on the barrier walls)
function kerbStripeTex(a, b, line) {
  const t = ctex(256, 64, (g, W, H) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * W / 4, 0, W / 4, H); } if (line) { g.fillStyle = line; g.fillRect(0, H * .1, W, H * .12); } });
  t.wrapS = THREE.RepeatWrapping; return t;
}
function shahbagMats() {
  if (shahbagMats.m) return shahbagMats.m;
  const ds = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: .85, side: THREE.DoubleSide, ...o });
  const m = shahbagMats.m = {
    placards: PROT_SLOGANS.map((t, i) => new THREE.MeshStandardMaterial({ map: placardTex(t, i), roughness: .8 })),
    banners: [['আমাদের দাবি মানতে হবে', '#f4f1e8', '#b3120c'], ['ন্যায়বিচার চাই · নিরাপদ জীবন চাই', '#c62828', '#ffffff'], ['শিক্ষার্থীদের অবস্থান কর্মসূচি', '#ffffff', '#0d3b8a'],
      ['দ্রব্যমূল্য কমাও · কর্মসংস্থান দাও', '#ffd84a', '#111111'], ['রাজপথ ছাড়ব না', '#1b5e20', '#ffffff'], ['মানুষের নিরাপত্তা চাই', '#f4f1e8', '#111111']].map(([t, b, f]) => ds(bannerTex(t, b, f), { roughness: .95 })),
    stageBan: ds(bannerTex('শাহবাগ চত্বর · গণ অবস্থান', '#b71c1c', '#ffffff', 1024, 160), { roughness: .9 }),
    stageBanHadi: ds(bannerTex('হাদি চত্বর · গণ অবস্থান', '#b71c1c', '#ffffff', 1024, 160), { roughness: .9 }),
    kerbRing: std(ctex(512, 512, (g, W, H) => { for (let k = 0; k < 96; k++) { g.fillStyle = k % 2 ? '#151515' : '#efefe8'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, W, k / 96 * Math.PI * 2, (k + 1) / 96 * Math.PI * 2); g.fill(); } })), // painted kerb blocks round the plaza
    flag: ds(flagTex(), { roughness: .95 }),
    stick: stdc(0x8a6a44, { roughness: .9 }), bamboo: std(bambooTex()),
    black: stdc(0x161718, { roughness: .6 }), grille: stdc(0x2b2d2f, { roughness: .9 }),
    stageCloth: ds(clothTex('#b71c1c', '#ffd54f'), { roughness: .95 }), stageTop: stdc(0x5a4632, { roughness: .9 }),
    canopy: [ds(checkTex('#c62828', '#ffd54f')), ds(checkTex('#1565c0', '#ffffff')), ds(clothTex('#f9a825', '#c62828'))],
    flowers: [0xff8f1f, 0xd81b3c, 0xf7f3e8, 0xffd23a, 0xe24b8a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, flatShading: true })),
    bucket: stdc(0x2f6f9a, { roughness: .6 }), counter: stdc(0x6b4a2c, { roughness: .85 }),
    hospital: std(facadeTex(40, 8, 86)), museum: std(plasterTex(14, 46, 46)), mColumn: stdc(0xc9a27c, { roughness: .8 }),
    signs: { hosp: glowSign('হাসপাতাল · জরুরি বিভাগ', '#ffffff', '#c62828', 1024, 160, 84, .35), museum: glowSign('জাতীয় জাদুঘর', '#5a2a18', '#f3d9a8', 1024, 160, 90, .25),
      park1: glowSign('রমনা পার্ক', '#1d5b3a', '#ffffff', 512, 128, 64, .2), park2: glowSign('সোহরাওয়ার্দী উদ্যান', '#1d5b3a', '#ffffff', 1024, 160, 80, .2),
      chattar: (() => { const g = glowSign('হাদি চত্বর · শাহবাগ', '#1d6b3f', '#ffffff', 512, 128, 60, .3); g.side = THREE.FrontSide; return g; })(),
      hadiArch: (() => { const g = glowSign('হাদি চত্বর', '#0d4f2e', '#ffffff', 1024, 130, 96, .5); g.side = THREE.FrontSide; return g; })(), // the square's name on its arches
      hadiSmall: glowSign('হাদি চত্বর', '#0d4f2e', '#ffffff', 512, 300, 110, .4), metro: glowSign('শাহবাগ  ·  SHAHBAGH', '#0b4ea2', '#ffffff', 1024, 160, 76, .6) },
    stalls: [['শাহবাগ পুষ্প বিতান', '#1d5b3a', '#ffe14d'], ['ফুলের মেলা', '#c2185b', '#ffffff'], ['বকুল ফ্লাওয়ার শপ', '#ffffff', '#b71c1c'], ['গোলাপ বাগান', '#4a148c', '#ffeb3b'],
      ['গরম চা', '#e65100', '#ffffff'], ['ঝালমুড়ি · চানাচুর', '#fbc02d', '#b71c1c'], ['পানি · বিস্কুট', '#0d47a1', '#ffffff'], ['ফুচকা · চটপটি', '#2e7d32', '#ffffff']].map(([t, b, f]) => new THREE.MeshStandardMaterial({ map: signTex(t, b, f), roughness: .6 })),
    station: stdc(0xe9e7e1, { roughness: .6 }), stationDark: stdc(0x2c3a44, { roughness: .2, metalness: .6 }), stationRed: stdc(0xb3202c, { roughness: .5 }),
    crowd: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), font: fontReady(),
    megaphone: stdc(0xf2f2ee, { roughness: .4 }), mat: std(chataiTex(), { roughness: 1 }),
    // the metro works along the avenue (as in Saimon's photos): hoardings on a concrete base, plastic water barriers, rusty containers, the launching girder
    hoard: [hoardTex(0), hoardTex(1), hoardTex(2)].map(t => std(t, { roughness: .8 })), jersey: std(kerbStripeTex('#8f8c84', '#1b1b1b', '#e0b313'), { roughness: .9 }),
    kerb: std(kerbStripeTex('#efefe8', '#151515')), plastic: [0xe8641c, 0xc72a1e].map(c => stdc(c, { roughness: .55 })),
    rust: std(tinTex(16, 55, 36, 1.4), { roughness: .7, metalness: .3 }), truss: stdc(0xb83a2a, { roughness: .6, metalness: .3 }), blueSteel: stdc(0x1f8fb0, { roughness: .5, metalness: .4 }),
    pier: stdc(0xc4c3bd, { roughness: .9 }), dirt: std(mudTex(), { roughness: 1 }), brickRed: stdc(0x8a3a2e, { roughness: .9 }), tarpBlue: std(tarpTex('#23306e'), { roughness: .7, side: THREE.DoubleSide }),
    pinkStone: std(plasterTex(12, 30, 62)), archDark: stdc(0x2a2220, { roughness: 1 }),
    marble: stdc(0xe6e2d8, { roughness: .5 }), bronze: stdc(0x7a5430, { roughness: .35, metalness: .75 }),
    plaque: [['শিক্ষা', '#3a2a18', '#e8c98a'], ['ঐক্য', '#3a2a18', '#e8c98a']].map(([t, b, f]) => new THREE.MeshStandardMaterial({ map: signTex(t, b, f, 384, 108, 60), roughness: .4, metalness: .3 })),
  };
  for (const h of m.hoard) { h.map.wrapS = h.map.wrapT = THREE.RepeatWrapping; h.map.repeat.set(1 / 3.2, 1 / 1.8); }
  m.jersey.map.repeat.set(1 / 4, 1); m.kerb.map.repeat.set(.5, 1);
  return m;
}
// a figure of the packed crowd: x, z, facing ry; o.y raises it (the stage), o.lo = the cheap far figure, o.pose = idle | fist | sign | clap
function protAdd(x, z, ry, o = {}) {
  const r = Math.random(), pose = o.pose || (r < .34 ? 'fist' : r < .56 ? 'sign' : r < .74 ? 'clap' : 'idle');
  const f = { x, z, ry, y: o.y || 0, kind: o.kind || (Math.random() < .32 ? 'woman' : 'man'), pose, lo: !!o.lo, v: irand(0, PROT_V - 1), ph: rand(0, 6.28), s: rand(.95, 1.05), sl: irand(0, PROT_SLOGANS.length - 1), mega: !!o.mega };
  PROT.spots.push(f); return f;
}
// a crowd filling a rectangle, facing the junction; the rows nearest the barrier get the real figures, the back ones the cheap ones
function protFill(x0, x1, z0, z1, n, face, nearAxis) {
  for (let k = 0; k < n; k++) {
    const x = rand(x0, x1), z = rand(z0, z1), d = nearAxis === 'z' ? Math.min(Math.abs(z - z0), Math.abs(z - z1)) : Math.min(Math.abs(x - x0), Math.abs(x - x1));
    const near = nearAxis === 'z' ? Math.abs(z) < Math.min(Math.abs(z0), Math.abs(z1)) + 3.2 : Math.abs(x) < Math.min(Math.abs(x0), Math.abs(x1)) + 3.2;
    protAdd(x, z, face + rand(-.45, .45), { lo: !near });
  }
}
// the figure of a man or a woman in one pose: the skinned model frozen in its idle stance, arms set by hand, then the skinning applied once
function protBakeHi(kind, pose) {
  const { SRC: S, clip: cl } = CROWD_SRC, m = SkeletonUtils.clone(S[kind]);
  const mx = new THREE.AnimationMixer(m); mx.clipAction(cl((kind === 'man' ? 'Man_' : 'Woman_') + 'Idle')).play(); mx.update(.6);
  m.updateMatrixWorld(true);
  const bn_ = n => { let f = null; m.traverse(o => { if (!f && o.isBone && (o.name === n || o.name.replace(/_\d+$/, '') === n)) f = o; }); return f; };
  for (const sd0 of ['L', 'R']) {
    const up = bn_('UpperArm' + sd0), lo = bn_('LowerArm' + sd0), hand = bn_('Hand' + sd0); if (!up || !lo) continue;
    const p = V(); up.getWorldPosition(p); const sd = p.x >= 0 ? 1 : -1;
    let u, l;
    if (pose === 'fist' && sd < 0) { u = V(sd * .32, .92, .22); l = V(sd * .05, 1, .12); }
    else if (pose === 'sign') { u = V(sd * .28, .62, .72); l = V(-sd * .32, .86, .3); }
    else if (pose === 'clap') { u = V(sd * .3, -.25, .9); l = V(-sd * .55, .35, .75); }
    else { u = V(sd * .14, -1, .05); l = V(sd * .06, -1, .25); }
    aimBone(up, lo, u.normalize()); if (hand) aimBone(lo, hand, l.normalize());
  }
  m.updateMatrixWorld(true);
  const parts = [], a = V(), b = V(), nn = V();
  m.traverse(o => {
    if (!o.isSkinnedMesh) return; const nm = o.material.name || '';
    if (nm.startsWith('HB_Eye')) return;
    const g0 = o.geometry, pos = g0.attributes.position, nor = g0.attributes.normal, n = pos.count, P = new Float32Array(n * 3), N_ = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nor, i); b.copy(a).addScaledVector(nn, .02);
      o.applyBoneTransform(i, a); o.applyBoneTransform(i, b); a.applyMatrix4(o.matrixWorld); b.applyMatrix4(o.matrixWorld); b.sub(a).normalize();
      P.set([a.x, a.y, a.z], i * 3); N_.set([b.x, b.y, b.z], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N_, 3)); if (g0.index) g.setIndex(g0.index.clone());
    parts.push({ g, role: nm.startsWith('HB_Top') ? 1 : nm.startsWith('HB_Bottom') ? 2 : 0, col: (o.material.color || new THREE.Color(1, 1, 1)).clone() });
  });
  return parts;
}
// a cheap figure for the back rows: boxes and cylinders, about 300 triangles
function protBakeLo(kind, pose) {
  const parts = [], add = (geo, role, x, y, z, rx = 0, rz = 0) => { geo.rotateX(rx); geo.rotateZ(rz); geo.translate(x, y, z); parts.push({ g: geo, role, col: new THREE.Color(role === 3 ? 0x8a5a3c : 0x1c1814) }); };
  const w = kind === 'woman' ? .92 : 1;
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.13 * w, .84, .15), 2, sx * .085 * w, .42, 0);
  add(new THREE.CylinderGeometry(.165 * w, .14 * w, kind === 'woman' ? .9 : .6, 8), 1, 0, kind === 'woman' ? .96 : 1.13, 0);
  add(new THREE.SphereGeometry(.105, 8, 6), 3, 0, 1.55, .01); add(new THREE.SphereGeometry(.112, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 1.57, -.005);
  for (const sx of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(.045, .04, .62, 6), up = pose === 'sign' || (pose === 'fist' && sx > 0);
    if (up) add(arm, 1, sx * .2, 1.68, pose === 'sign' ? .12 : 0, pose === 'sign' ? .35 : 0, -sx * .18);
    else if (pose === 'clap') add(arm, 1, sx * .14, 1.16, .2, -1.2, sx * .5);
    else add(arm, 1, sx * .22, 1.08, 0, 0, sx * .08);
  }
  for (const p of parts) if (p.g.index) p.g = p.g.toNonIndexed();
  return parts;
}
// one geometry per colour variant: vertex colours for the shirt, trousers, skin and hair
function protMerge(parts, v, kindTop) {
  const top = new THREE.Color(PROT_TOP[(v * 2) % PROT_TOP.length]), top2 = new THREE.Color(PROT_TOP[(v * 2 + 1) % PROT_TOP.length]), low = new THREE.Color(PROT_LOW[v % PROT_LOW.length]);
  const gs = parts.map(p => {
    const g = p.g.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3), col = p.role === 1 ? (kindTop ? top2 : top) : p.role === 2 ? low : p.col;
    for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!g.index) { const idx = []; for (let i = 0; i < n; i++) idx.push(i); g.setIndex(idx); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    return g;
  });
  return mergeGeometries(gs, false);
}
const PROT_V = 6;
// make the instanced crowd once the soldiers' models have loaded (the first build of a level can come before)
function protMake() {
  if (PROT.made || !CROWD_SRC || !PROT.spots.length) return;
  PROT.made = true;
  const SM_ = shahbagMats();
  if (!PROT.geo) { // baked once and kept between visits
    PROT.geo = {};
    for (const kind of ['man', 'woman']) for (const pose of ['idle', 'fist', 'sign', 'clap']) {
      const hi = protBakeHi(kind, pose), lo = protBakeLo(kind, pose);
      for (let v = 0; v < PROT_V; v++) { PROT.geo[`h|${kind}|${pose}|${v}`] = protMerge(hi, v, kind === 'woman'); PROT.geo[`l|${kind}|${pose}|${v}`] = protMerge(lo, v, kind === 'woman'); }
    }
    const board = new THREE.BoxGeometry(.78, .48, .02); board.translate(0, 2.3, .36); PROT.board = board;
    const stick = new THREE.BoxGeometry(.035, .8, .035); stick.translate(0, 1.82, .37); PROT.stickG = stick;
    const mega = new THREE.CylinderGeometry(.09, .035, .28, 10, 1, true); mega.rotateX(-Math.PI / 2 - .5); mega.translate(.12, 1.9, .3); PROT.megaG = mega;
  }
  const by = new Map(), boards = new Map(), sticks = [];
  for (const f of PROT.spots) {
    const key = `${f.lo ? 'l' : 'h'}|${f.kind}|${f.pose}|${f.v}`; if (!by.has(key)) by.set(key, []); by.get(key).push(f);
    if (f.pose === 'sign') { if (!boards.has(f.sl)) boards.set(f.sl, []); boards.get(f.sl).push(f); sticks.push(f); }
  }
  PROT.inst = [];
  const mk = (geo, mat, list, shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
    level.add(im); PROT.inst.push({ im, list }); protPose(im, list, 0);
  };
  for (const [key, list] of by) mk(PROT.geo[key], SM_.crowd, list, key[0] === 'h');
  for (const [sl, list] of boards) mk(PROT.board, SM_.placards[sl], list, true);
  if (sticks.length) mk(PROT.stickG, SM_.stick, sticks, true);
  const megas = PROT.spots.filter(f => f.mega); if (megas.length) mk(PROT.megaG, SM_.megaphone, megas, false);
  PROT.fig = PROT.spots.filter(f => !f.lo && f.y === 0).map(f => ({ pos: V(f.x, 0, f.z), alive: true, root: { visible: true }, kind: f.kind }));
}
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pv = V(), _ps = V();
// the crowd moves with the chant: a little hop on each shouted beat; when shots ring out it ducks and leans away
function protPose(im, list, t) {
  const duck = PROT.calm > 0 ? Math.min(1, PROT.calm / 2) : 0;
  for (let i = 0; i < list.length; i++) {
    const f = list[i], hop = (1 - duck) * PROT.pump * .05 * (.6 + .4 * Math.sin(f.ph)), sway = Math.sin(t * 1.3 + f.ph) * .05;
    _pv.set(f.x, f.y + hop, f.z); _pe.set(duck * .18 + PROT.pump * .03 * (1 - duck), f.ry + sway, 0); _pq.setFromEuler(_pe);
    _ps.set(f.s, f.s * (1 - duck * .14), f.s); _pm.compose(_pv, _pq, _ps); im.setMatrixAt(i, _pm);
  }
  im.instanceMatrix.needsUpdate = true;
}
// a burst of panic: the chant stops for a while; called on every shot heard (L.shot)
function protFright() { PROT.calm = Math.max(PROT.calm, 9); }
function protTick(dt) {
  PROT.t += dt;
  if (!PROT.made) protMake();
  if (PROT.calm > 0) PROT.calm -= dt;
  // the chant: the leader's call on the megaphone, then the crowd's three-beat answer
  if (PROT.calm <= 0) { PROT.cyc += dt; if (PROT.cyc > 3.4) PROT.cyc -= 3.4; } else PROT.cyc = 0;
  let pump = 0; for (const ts of [1.75, 2.1, 2.45]) pump = Math.max(pump, Math.exp(-(((PROT.cyc - ts) / .09) ** 2)));
  PROT.pump = PROT.calm > 0 ? 0 : pump;
  if ((PROT.fr = (PROT.fr || 0) + 1) % 2 === 0) for (const it of PROT.inst) protPose(it.im, it.list, PROT.t); // the crowd moves at half the frame rate
  protSound(dt);
  // speech bubbles with the chant over someone in the crowd near you
  if (G.mode === 'play' && !G.paused && PROT.calm <= 0 && (PROT.bubT -= dt) <= 0) {
    PROT.bubT = rand(1.6, 3.2);
    const near = civs.filter(c => c.alive && c.root.visible && c.fear <= 0 && c.home && c.pos.distanceTo(listenerPos) < 26).concat(PROT.fig.filter(f => f.pos.distanceTo(listenerPos) < 22));
    if (near.length) shout(pickR(Math.random, near), pickR(Math.random, PROT_CHANTS), '#13582f');
  }
}
// the sound of the square: a crowd murmur that swells into a roar when shots are fired, and the call and answer of the chant
function protSound(dt) {
  if (!ac || !master) return;
  if (!PROT.snd) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const b1 = ac.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 520; b1.Q.value = .7;
    const b2 = ac.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 1350; b2.Q.value = 1.1;
    const g1 = ac.createGain(); g1.gain.value = 1; const g2 = ac.createGain(); g2.gain.value = .35;
    const g = ac.createGain(); g.gain.value = 0; src.connect(b1).connect(g1).connect(g); src.connect(b2).connect(g2).connect(g); g.connect(master); src.start();
    const voice = ac.createGain(); voice.gain.value = 0; voice.connect(master);
    const mf = ac.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 1250; mf.Q.value = 2.2;
    PROT.snd = { g, b2, voice, mf, last: -1 };
  }
  const S_ = PROT.snd, t = ac.currentTime, on = levelId === 'shahbag' && G.mode === 'play' && !G.paused;
  const panic = PROT.calm > 0 ? Math.min(1, PROT.calm / 4) : 0;
  S_.g.gain.setTargetAtTime(on ? (.16 + .34 * panic) * SND.k : 0, t, .5); S_.b2.frequency.setTargetAtTime(1350 + 900 * panic, t, .6);
  S_.voice.gain.setTargetAtTime(on && PROT.calm <= 0 ? SND.k : 0, t, .3);
  if (!on || PROT.calm > 0) { S_.last = -1; return; }
  // the call at the start of the cycle (a megaphone from the stage), the answer at 1.75 s: many voices on three beats
  const c = PROT.cyc, step = c < .1 ? 0 : c > 1.6 && c < 1.7 ? 1 : -1;
  if (step === S_.last || step < 0) return; S_.last = step;
  if (step === 0) {
    const d = bus(V(0, 2.6, 0)); S_.mf.disconnect(); S_.mf.connect(d);
    for (let k = 0; k < 4; k++) { const f0 = rand(190, 240); tone(S_.mf, t + k * .27, .22, 'sawtooth', f0, f0 * .9, .22); nz(S_.mf, t + k * .27, .08, 'bandpass', 2600, 2, .25); }
  } else {
    for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) nz(S_.voice, t + .15 + k * .35 + rand(0, .05), .3, 'bandpass', rand(420, 1150), 1.4, .11, .045);
  }
}

export { PROT, PROT_SLOGANS, protAdd, protFill, protFright, protSound, protTick, shahbagMats };
