import '../train/mission.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, irand, rand } from '../../core/util.js';
import { envUsers } from '../../world/sky.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, glassy, pickR, place, put, seeded, solid } from '../builder.js';
import { BNF, ctex, hsl, signTex, stdc } from '../../world/dhakaTextures.js';
import { arch, box_, plateMat, sideBody, vx, wheel } from '../../world/props.js';
import { ac } from '../../audio/sfx.js';
import { SFX } from '../street/metro.js';
import { vehicles } from '../../physics/vehicles.js';
import { G } from '../../game/state.js';

/* ---- Gulshan kit (level ১০, গুলশানের যানজট): glass towers, the avenue's furniture and the vehicles that fill Gulshan at rush hour ---- */
// curtain wall: a 6 m tile holds four 1.5 m panes across and two 3 m floors, each floor with a dark spandrel band
function towerTex(top, bot, frame, warm) {
  return tex(512, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const pw = S / 4, ph = S / 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const x = c * pw, y = r * ph, k = Math.random();
      if (k < warm) { g.fillStyle = `rgba(255,${irand(200, 230)},${irand(140, 180)},${rand(.25, .5)})`; g.fillRect(x, y, pw, ph * .8); }
      else if (k < .35) { g.fillStyle = `rgba(10,20,26,${rand(.15, .35)})`; g.fillRect(x, y, pw, ph * .8); }
      else { g.fillStyle = `rgba(255,255,255,${rand(0, .1)})`; g.fillRect(x, y, pw, ph * .8); }
      if (Math.random() < .5) { g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(x + rand(0, pw), y); g.lineTo(x + pw, y); g.lineTo(x + pw, y + rand(10, ph * .7)); g.fill(); } // a streak of sky
      if (Math.random() < .3) { g.fillStyle = 'rgba(230,228,215,.55)'; g.fillRect(x + 4, y + 4, pw - 8, rand(10, ph * .5)); } // blinds half down
      g.fillStyle = 'rgba(20,26,30,.75)'; g.fillRect(x, y + ph * .8, pw, ph * .2);
    }
    g.fillStyle = frame; for (let c = 0; c <= 4; c++) g.fillRect(c * pw - 3, 0, 6, S); for (let r = 0; r <= 2; r++) g.fillRect(0, r * ph - 3, S, 6);
    g.fillRect(0, ph * .8 - 2, S, 4); g.fillRect(0, ph * 1.8 - 2, S, 4);
  }, 6);
}
const graniteTex = () => tex(256, (g, S) => {
  g.fillStyle = '#c9bca6'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${pickR(Math.random, ['60,50,40', '255,250,240', '120,100,80'])},${rand(.1, .35)})`; g.fillRect(rand(0, S), rand(0, S), rand(1, 3), rand(1, 3)); }
  g.strokeStyle = 'rgba(70,60,50,.55)'; g.lineWidth = 2;
  for (let y = 0; y <= S; y += S / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  for (let r = 0; r < 4; r++) for (let x = (r % 2) * S / 4; x <= S; x += S / 2) { g.beginPath(); g.moveTo(x, r * S / 4); g.lineTo(x, (r + 1) * S / 4); g.stroke(); }
  const gr = g.createLinearGradient(0, S * .8, 0, S); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,.25)'); g.fillStyle = gr; g.fillRect(0, S * .8, S, S * .2);
  grain(g, S, 12);
}, 2.4);
const paverTex = () => tex(256, (g, S) => {
  g.fillStyle = '#a99c8b'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 32) for (let x = (y / 32 % 2) * 32; x < S + 32; x += 64) { g.fillStyle = hsl(rand(20, 32), rand(12, 22), rand(52, 64)); g.fillRect(x - 31, y + 1, 62, 30); }
  stains(g, S, 18, '60,50,40', .04, .12, 6, 30); grain(g, S, 20);
}, 2);
const hedgeTex = () => tex(256, (g, S) => {
  g.fillStyle = '#2f5a25'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) { g.fillStyle = hsl(rand(80, 120), rand(35, 55), rand(18, 42)); g.beginPath(); g.ellipse(rand(0, S), rand(0, S), rand(2, 6), rand(1, 3), rand(0, 3), 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = pickR(Math.random, ['#e94f7a', '#f2c230', '#f07a2a', '#ffffff']); g.beginPath(); g.arc(rand(0, S), rand(0, S), rand(2, 4), 0, 7); g.fill(); }
}, 1.5);
// a backlit sign: the text glows a little at dusk
function glowSign(text, bg, fg, w = 1024, h = 256, size = 120, glow = .55) {
  const t = signTex(text, bg, fg, w, h, size);
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow, roughness: .5, side: THREE.DoubleSide });
}
function deckerTex() {
  return ctex(1024, 512, (g, W, H) => {
    g.fillStyle = '#b3201c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f1e7cf'; g.fillRect(0, H * .47, W, H * .07); g.fillRect(0, H * .93, W, H * .07);
    g.fillStyle = '#1b2327'; for (let x = 40; x < W - 60; x += 86) { g.fillRect(x, H * .08, 70, H * .3); g.fillRect(x, H * .58, 70, H * .26); }
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let x = 40; x < W - 60; x += 86) { g.fillRect(x + 6, H * .1, 18, H * .26); g.fillRect(x + 6, H * .6, 18, H * .22); }
    g.fillStyle = '#b3201c'; g.font = `700 40px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('বিআরটিসি · গুলশান-২ ⇄ মতিঝিল', W / 2, H * .505);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(30,20,10,${rand(.08, .25)})`; g.beginPath(); g.ellipse(rand(0, W), rand(0, H), rand(6, 40), rand(4, 18), rand(0, 3), 0, 7); g.fill(); }
  });
}
function gulshanMats() {
  if (gulshanMats.m) return gulshanMats.m;
  const glass = (t, o = {}) => { const m = new THREE.MeshStandardMaterial({ map: t, roughness: .16, metalness: .55, ...o }); envUsers.push(m); return m; };
  const m = gulshanMats.m = {
    towers: [towerTex('#5f8fa6', '#2d5566', '#c8d0d2', .06), towerTex('#4c6f9a', '#223a5c', '#9aa6b2', .08), towerTex('#9a8a6a', '#4e4436', '#d8cdb6', .05), towerTex('#6fa3a0', '#2f5e5d', '#e8ece8', .07), towerTex('#7d8f9c', '#3c4a55', '#2a2e31', .1)].map(t => glass(t)),
    granite: std(graniteTex(), { roughness: .55 }), paver: std(paverTex()), hedge: std(hedgeTex(), { roughness: .95 }),
    leaf: [0x3f6b2a, 0x4d7a2e, 0x355f26, 0x5a7f34].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, flatShading: true })),
    bark: stdc(0x5b4a3b, { roughness: 1 }), steel: stdc(0x6f767c, { roughness: .35, metalness: .7 }), white: stdc(0xf0efe9, { roughness: .6 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: .8 }), red: stdc(0xc62a22, { roughness: .5 }),
    green: stdc(0x1f6b45, { roughness: .6 }), shop: stdc(0x1a1e20, { roughness: .4, metalness: .3 }),
    redLamp: new THREE.MeshStandardMaterial({ color: 0xff2a18, emissive: 0xff1a0a, emissiveIntensity: 2.4, roughness: .3 }),
    offLamp: stdc(0x2b2f2a, { roughness: .4 }), light: new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 1.2, roughness: .4 }),
    deck: new THREE.MeshStandardMaterial({ map: deckerTex(), roughness: .5, metalness: .15 }), deckBody: stdc(0xb3201c, { roughness: .5, metalness: .2 }),
    ambBlue: new THREE.MeshStandardMaterial({ color: 0x2a5cff, emissive: 0x2a5cff, emissiveIntensity: 2, roughness: .3 }),
    ambRed: new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: .2, roughness: .3 }),
    ambSide: new THREE.MeshStandardMaterial({ map: signTex('অ্যাম্বুলেন্স · জরুরি সেবা', '#f4f4f0', '#d32020', 1024, 128, 70), roughness: .5 }),
    jersey: [0xd6342a, 0xf2f0ea].map(c => stdc(c, { roughness: .5 })),
    roadSign: new THREE.MeshStandardMaterial({ map: signTex('গুলশান এভিনিউ · বনানী ↑  গুলশান-১ ←', '#1d6b3f', '#ffffff', 1024, 192, 82), roughness: .5, side: THREE.DoubleSide }),
    circleSign: new THREE.MeshStandardMaterial({ map: signTex('গুলশান-২ চত্বর', '#1d6b3f', '#ffffff', 512, 128, 64), roughness: .5, side: THREE.DoubleSide }),
    copBox: new THREE.MeshStandardMaterial({ map: signTex('ট্রাফিক পুলিশ', '#ffffff', '#1a3d8f', 512, 128, 66), roughness: .5 }),
    shopSigns: [['গুলশান ফ্যাশন হাউস', '#111111', '#e9c46a'], ['কফি ও কেক', '#3b2416', '#f6e7c8'], ['নীলাচল ব্যাংক · এটিএম', '#0b4ea2', '#ffffff'], ['স্বর্ণালী জুয়েলার্স', '#5a1020', '#f3d27a'],
      ['লেক ভিউ রেস্তোরাঁ', '#1d5b3a', '#ffffff'], ['ইলেকট্রনিক্স প্লাজা', '#e5e5e5', '#c21f1f'], ['ফুড কোর্ট · ৩য় তলা', '#c2410c', '#ffffff'], ['বইঘর', '#22313f', '#f5f0e1']].map(([t, b, f]) => glowSign(t, b, f, 1024, 160, 84, .45)),
    boards: [['ধৈর্য ধরুন · নিরাপদে বাড়ি ফিরুন', '#0e3b2a', '#c9f7b5'], ['গুলশান লেক ভিউ · নতুন অ্যাপার্টমেন্ট বুকিং চলছে', '#101b3a', '#ffd36b'], ['মোবাইলে টাকা পাঠান · এক টাপে', '#6a0d4f', '#ffffff'], ['শীতের কালেকশন · ৩০% ছাড়', '#8a1c1c', '#fff4d0']].map(([t, b, f]) => glowSign(t, b, f, 2048, 512, 210, 1.1)),
  };
  return m;
}
// a street tree: a trunk and a lumpy crown; the trunk is solid
function gTree(G, R, x, z, h = 6) {
  put(new THREE.CylinderGeometry(.16, .24, h * .55, 7), G.bark, x, h * .275, z);
  for (let i = 0; i < 5; i++) { const r = h * rand(.17, .24); put(new THREE.IcosahedronGeometry(r, 1), pickR(R, G.leaf), x + rand(-1, 1) * h * .14, h * rand(.62, .8), z + rand(-1, 1) * h * .14, rand(0, 3), rand(0, 3), 0); }
  solid(x, z, .45, .45, h * .55, 0, 'wall').mat = G.bark;
}
// a tall street light with one or two arms
function gLamp(G, x, z, arms) {
  put(new THREE.CylinderGeometry(.08, .13, 9, 8), G.steel, x, 4.5, z);
  for (const a of arms) { put(new THREE.BoxGeometry(1.6, .08, .08), G.steel, x + a * .8, 8.9, z); put(boxGeo(.55, .12, .26), G.light, x + a * 1.55, 8.82, z); }
  solid(x, z, .3, .3, 9, 0, 'c-pole');
}
// a corner traffic signal, stuck on red
function gSignal(G, x, z, ry) {
  put(new THREE.CylinderGeometry(.07, .09, 3.6, 8), G.steel, x, 1.8, z);
  const hx = x + Math.sin(ry) * .2, hz = z + Math.cos(ry) * .2;
  put(boxGeo(.36, 1.0, .3), G.shop, hx, 3.3, hz, 0, ry, 0);
  for (const [k, y] of [[0, 3.62], [1, 3.3], [2, 2.98]]) put(new THREE.CylinderGeometry(.11, .11, .05, 12), k === 0 ? G.redLamp : G.offLamp, hx + Math.sin(ry) * .16, y, hz + Math.cos(ry) * .16, Math.PI / 2, ry, 0);
  solid(x, z, .25, .25, 3.6, 0, 'c-pole');
}
// a Land Cruiser shaped SUV: tall, boxy, a spare wheel on the back door
function suv(M, x, z, ry, dyn = true) {
  const X = vx(), g = new THREE.Group(), R = seeded(Math.round(x * 89 + z * 113 + 11));
  const paint = M.carPaints[Math.floor(R() * M.carPaints.length)];
  const lower = [[-2.36, .38], [-2.44, .56], [-2.42, .86], [-2.3, 1.04], [-1.3, 1.1], [2.28, 1.12], [2.4, .96], [2.42, .56], [2.34, .38], ...arch(1.45, .42, .48, .38), ...arch(-1.45, .42, .48, .38)];
  g.add(Mesh(sideBody(lower, 1.9, .06), paint, 0, 0, 0));
  g.add(Mesh(sideBody([[-1.32, 1.06], [-.88, 1.78], [2.2, 1.8], [2.32, 1.08]], 1.72, .05), paint, 0, 0, 0));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.5, .8), M.glass, 0, 1.43, -1.12, .55, Math.PI), 2));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.44, .56), M.glass, 0, 1.46, 2.285, -.17, 0), 1));
  for (const sd of [1, -1]) {
    for (const [wz, ww] of [[-.55, .62], [.35, .78], [1.55, .9]]) g.add(glassy(Mesh(new THREE.PlaneGeometry(ww, .46), M.glass, .868 * sd, 1.46, wz, 0, sd * Math.PI / 2), 1));
    box_(g, .42, .16, .08, X.lamp, .62 * sd, .86, -2.42); box_(g, .14, .07, .04, X.amber, .88 * sd, .72, -2.4);
    box_(g, .12, .34, .06, X.tail, .9 * sd, 1.0, 2.42);
    box_(g, .07, .13, .18, X.trim, 1.0 * sd, 1.24, -1.1);
    box_(g, .04, .05, 2.6, M.chrome, .72 * sd, 1.84, .6);
    box_(g, .06, .12, 4.0, X.trim, .97 * sd, .5, 0);
  }
  box_(g, 1.98, .26, .22, X.trim, 0, .5, -2.44); box_(g, 1.98, .26, .22, X.trim, 0, .52, 2.42); box_(g, 1.0, .2, .05, M.chrome, 0, .8, -2.45);
  g.add(Mesh(new THREE.CylinderGeometry(.36, .36, .24, 18), M.tyre, 0, 1.0, 2.56, Math.PI / 2, 0, 0));
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ঘ'), 0, .55, -2.56, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ঘ'), 0, .58, 2.54));
  for (const [wx, wz] of [[-.82, -1.45], [.82, -1.45], [-.82, 1.45], [.82, 1.45]]) wheel(g, M, .38, .26, wx, .38, wz);
  place(g, x, z, ry, 1.88, 4.9, 1.85, 'c-veh', dyn ? 1.4 : 0, 'car', paint);
}
// a one-box microbus (the white Noahs and Hiaces of Dhaka); amb = an ambulance with a light bar
function microbus(M, x, z, ry, amb = false, dyn = true) {
  const X = vx(), G = gulshanMats(), g = new THREE.Group(), R = seeded(Math.round(x * 71 + z * 59 + 5));
  const paint = amb ? M.carPaints[0] : M.carPaints[Math.floor(R() * M.carPaints.length)];
  const lower = [[-2.3, .32], [-2.38, .5], [-2.36, .86], [-2.22, 1.0], [2.3, 1.02], [2.36, .5], [2.3, .32], ...arch(1.5, .36, .42, .32), ...arch(-1.5, .36, .42, .32)];
  g.add(Mesh(sideBody(lower, 1.76, .05), paint, 0, 0, 0));
  g.add(Mesh(sideBody([[-2.22, .98], [-1.76, 1.9], [2.26, 1.92], [2.32, 1.0]], 1.68, .06), paint, 0, 0, 0));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.48, .96), M.glass, 0, 1.45, -2.01, .47, Math.PI), 2));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.4, .6), M.glass, 0, 1.5, 2.305, 0, 0), 1));
  for (const sd of [1, -1]) {
    for (const [wz, ww] of [[-1.25, .7], [-.2, 1.1], [1.15, 1.3]]) g.add(glassy(Mesh(new THREE.PlaneGeometry(ww, .55), amb && wz > 0 ? M.glass : M.glass, .848 * sd, 1.5, wz, 0, sd * Math.PI / 2), 1));
    box_(g, .36, .14, .08, X.lamp, .58 * sd, .82, -2.36); box_(g, .12, .07, .04, X.amber, .82 * sd, .7, -2.34);
    box_(g, .1, .4, .06, X.tail, .82 * sd, 1.1, 2.33);
    box_(g, .07, .13, .18, X.trim, .94 * sd, 1.2, -1.95);
    if (amb) { g.add(Mesh(new THREE.PlaneGeometry(4.2, .26), G.ambSide, .885 * sd, .78, 0, 0, sd * Math.PI / 2)); }
  }
  box_(g, 1.82, .22, .2, X.trim, 0, .42, -2.38); box_(g, 1.82, .22, .2, X.trim, 0, .44, 2.36);
  if (amb) { box_(g, .5, .14, .26, G.ambBlue, -.3, 2.0, -1.5); box_(g, .5, .14, .26, G.ambRed, .3, 2.0, -1.5); box_(g, 1.2, .05, .3, X.trim, 0, 1.93, -1.5); }
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, amb ? 'ছ' : 'চ'), 0, .45, -2.49, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'চ'), 0, .62, 2.33));
  for (const [wx, wz] of [[-.76, -1.5], [.76, -1.5], [-.76, 1.5], [.76, 1.5]]) wheel(g, M, .34, .22, wx, .34, wz);
  place(g, x, z, ry, 1.8, 4.75, 1.95, 'c-veh', dyn ? 1.2 : 0, 'car', paint);
}
// a red BRTC double-decker: two decks of windows, the destination over the upper windscreen
function decker(M, R, x, z, ry, dyn = true) {
  const X = vx(), G = gulshanMats(), g = new THREE.Group();
  g.add(Mesh(boxGeo(2.5, 3.85, 10), G.deckBody, 0, 2.35, 0), Mesh(boxGeo(2.4, .1, 9.7), M.cngDark, 0, 4.3, 0),
    Mesh(new THREE.PlaneGeometry(9.9, 3.75), G.deck, 1.256, 2.33, 0, 0, Math.PI / 2), Mesh(new THREE.PlaneGeometry(9.9, 3.75), G.deck, -1.256, 2.33, 0, 0, -Math.PI / 2),
    glassy(Mesh(new THREE.PlaneGeometry(2.3, 1.1), M.glass, 0, 1.9, -5.01, 0, Math.PI), 2), glassy(Mesh(new THREE.PlaneGeometry(2.3, .95), M.glass, 0, 3.55, -5.01, 0, Math.PI), 2),
    Mesh(new THREE.PlaneGeometry(1.8, .3), M.busFront, 0, 2.78, -5.02, 0, Math.PI), glassy(Mesh(new THREE.PlaneGeometry(2.2, .9), M.glass, 0, 3.5, 5.01), 1));
  for (let px = 40; px < 1024 - 60; px += 86) { const u = (px + 35) / 1024 * 9.9 - 4.95; for (const sd of [1, -1]) for (const y of [3.17, 1.4]) g.add(glassy(Mesh(new THREE.PlaneGeometry(.66, y > 2 ? 1.0 : .9), M.glass, 1.264 * sd, y, -u * sd, 0, sd * Math.PI / 2, 0), 1, true)); }
  for (const sd of [1, -1]) {
    box_(g, .36, .2, .07, X.lamp, .82 * sd, .8, -5.02); box_(g, .2, .34, .06, X.tail, 1.0 * sd, 1.0, 5.02);
    box_(g, .04, .04, .55, X.trim, 1.38 * sd, 2.6, -5.1, 0, sd * .6); box_(g, .07, .5, .22, X.trim, 1.55 * sd, 2.3, -5.3);
    for (const wz of [-3.4, 3.2]) g.add(Mesh(new THREE.CylinderGeometry(.66, .66, .03, 18, 1, false, 0, Math.PI), X.under, 1.262 * sd, .55, wz, 0, 0, Math.PI / 2));
  }
  box_(g, 2.56, .3, .22, X.trim, 0, .45, -5.06); box_(g, 2.56, .3, .22, X.trim, 0, .45, 5.06);
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ব'), 0, .78, -5.03, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ব'), -.4, .78, 5.03));
  for (const [wx, wz] of [[-1.18, -3.4], [1.18, -3.4], [-1.18, 3.2], [1.18, 3.2]]) wheel(g, M, .52, .32, wx, .52, wz);
  place(g, x, z, ry, 2.6, 10.2, 4.3, 'c-veh', dyn ? 4 : 0, 'bus', G.deckBody);
}
// the level's own sounds and lights: horns all round the jam, the ambulance's light bar
const GUL = { horn: 3, t: 0 };
function gulTick(dt) {
  GUL.t += dt;
  const G2 = gulshanMats.m;
  if (G2) { const on = Math.floor(GUL.t * 6) % 2 === 0; G2.ambBlue.emissiveIntensity = on ? 3 : .15; G2.ambRed.emissiveIntensity = on ? .15 : 3; }
  if (!ac || G.mode !== 'play' || G.paused || !vehicles.length) return;
  if ((GUL.horn -= dt) > 0) return;
  GUL.horn = rand(.35, 1.9);
  const v = vehicles[Math.floor(Math.random() * vehicles.length)], at = V(v.x, 1.2, v.z), r = Math.random();
  if (v.kind === 'bus') SFX.horn(at, rand(180, 210), r < .3 ? 1.1 : .55);
  else if (v.kind === 'cng') SFX.horn(at, 520, .2);
  else SFX.horn(at, rand(380, 470), r < .2 ? .9 : rand(.12, .3)); // mostly short beeps, now and then someone leans on it
}

export { GUL, decker, gLamp, gSignal, gTree, glowSign, gulTick, gulshanMats, microbus, suv };
