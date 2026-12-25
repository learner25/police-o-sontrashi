import '../levels/builder.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { irand, rand } from '../core/util.js';
import { envUsers } from './sky.js';
import { T, grain, stains, std, tex } from './textures.js';
import { pickR } from '../levels/builder.js';

/* ---- canvas textures for the Dhaka maps ---- */
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
const BNF = "'Hind Siliguri','Noto Sans Bengali','Nirmala UI',sans-serif";
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function tinTex(h, s, l, rust) {
  return tex(256, (g, S) => {
    g.fillStyle = hsl(h, s, l); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 3; i++) { g.fillStyle = hsl(h + rand(-12, 12), s * rand(.6, 1.1), l * rand(.8, 1.15)); g.fillRect(rand(-40, S), rand(-40, S), rand(50, 130), rand(60, 170)); }
    for (let x = 0; x < S; x += 10) { const gr = g.createLinearGradient(x, 0, x + 10, 0); gr.addColorStop(0, 'rgba(0,0,0,.32)'); gr.addColorStop(.5, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(0,0,0,.32)'); g.fillStyle = gr; g.fillRect(x, 0, 10, S); }
    for (let i = 0; i < 70 * rust; i++) { g.fillStyle = `rgba(${irand(110, 155)},${irand(48, 70)},${irand(18, 34)},${rand(.15, .5)})`; g.fillRect(rand(0, S), rand(0, S), rand(2, 8), rand(10, 90)); }
    stains(g, S, 30 * rust, '120,58,22', .06, .2, 2, 9);
    g.fillStyle = 'rgba(25,25,25,.6)'; for (const y of [S * .08, S * .55]) for (let x = 5; x < S; x += 20) g.fillRect(x, y, 3, 3);
    grain(g, S, 22);
  }, 2.2);
}
const brickTex = () => tex(512, (g, S) => {
  g.fillStyle = '#857b70'; g.fillRect(0, 0, S, S);
  const bh = S / 10, bw = S / 4;
  for (let r = 0; r < 10; r++) for (let c = -1; c < 5; c++) { const x = c * bw + (r % 2) * bw / 2; g.fillStyle = hsl(rand(8, 18), rand(42, 60), rand(30, 42)); g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); }
  g.globalAlpha = .45; g.fillStyle = hsl(40, 12, 66); g.beginPath(); g.ellipse(rand(0, S), rand(0, S), rand(60, 120), rand(30, 60), rand(0, 3), 0, 7); g.fill(); g.globalAlpha = 1;
  stains(g, S, 25, '40,30,20', .05, .15, 10, 50); grain(g, S, 20);
}, 2.4);
function plasterTex(h, s, l, extra) {
  return tex(512, (g, S) => {
    g.fillStyle = hsl(h, s, l); g.fillRect(0, 0, S, S);
    const gr = g.createLinearGradient(0, S * .65, 0, S); gr.addColorStop(0, 'rgba(60,50,35,0)'); gr.addColorStop(1, 'rgba(55,48,35,.5)'); g.fillStyle = gr; g.fillRect(0, S * .65, S, S * .35);
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(50,45,35,${rand(.06, .2)})`; g.fillRect(rand(0, S), 0, rand(3, 10), rand(60, 320)); }
    stains(g, S, 30, '70,60,40', .04, .13, 10, 70);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#93492f'; g.fillRect(rand(0, S), rand(0, S), rand(20, 60), rand(10, 30)); }
    if (extra) extra(g, S);
    grain(g, S, 18);
  }, 3);
}
function facadeTex(h, s, l) {
  return tex(256, (g, S) => {
    g.fillStyle = hsl(h, s, l); g.fillRect(0, 0, S, S);
    stains(g, S, 18, '60,55,45', .05, .15, 8, 50);
    g.fillStyle = '#23292d'; g.fillRect(S * .2, S * .2, S * .6, S * .5);
    if (Math.random() < .5) { g.fillStyle = hsl(pickR(Math.random, [10, 35, 50, 170, 200]), 35, 50); g.fillRect(S * .24, S * .22, S * .2, S * .46); }
    g.strokeStyle = 'rgba(170,170,160,.85)'; g.lineWidth = 3;
    for (let x = S * .2; x <= S * .8 + 1; x += S * .075) { g.beginPath(); g.moveTo(x, S * .2); g.lineTo(x, S * .7); g.stroke(); }
    for (let y = S * .2; y <= S * .7 + 1; y += S * .125) { g.beginPath(); g.moveTo(S * .2, y); g.lineTo(S * .8, y); g.stroke(); }
    g.fillStyle = hsl(h, s * .8, l * .78); g.fillRect(S * .13, S * .13, S * .74, S * .07);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(40,38,32,${rand(.1, .3)})`; g.fillRect(S * .13 + rand(0, S * .7), S * .2, rand(3, 7), rand(20, 120)); }
    if (Math.random() < .45) { g.fillStyle = '#d8d8d2'; g.fillRect(S * .62, S * .74, S * .26, S * .12); g.fillStyle = '#8c8c86'; for (let x = S * .64; x < S * .86; x += 6) g.fillRect(x, S * .76, 2, S * .08); }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, S * .93, S, S * .07);
    grain(g, S, 16);
  }, 3.2);
}
const shutterTex = () => tex(256, (g, S) => {
  g.fillStyle = '#8f9393'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 9) { const gr = g.createLinearGradient(0, y, 0, y + 9); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(0, y, S, 9); }
  stains(g, S, 25, '120,70,30', .06, .25, 4, 30); grain(g, S, 18);
}, 2.8);
const mudTex = () => tex(512, (g, S) => {
  g.fillStyle = '#6b5a45'; g.fillRect(0, 0, S, S);
  stains(g, S, 60, '90,75,55', .08, .22, 10, 60); stains(g, S, 6, '38,36,32', .15, .3, 20, 60);
  for (let i = 0; i < 50; i++) { g.fillStyle = hsl(irand(0, 360), irand(15, 40), irand(35, 55)); g.fillRect(rand(0, S), rand(0, S), rand(2, 6), rand(2, 4)); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(190,170,110,.35)'; g.lineWidth = 1.5; const x = rand(0, S), y = rand(0, S); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-14, 14), y + rand(-14, 14)); g.stroke(); }
  grain(g, S, 30);
}, 6);
const asphaltTex = () => tex(512, (g, S) => {
  g.fillStyle = '#4a4b4c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${rand(0, 1) < .5 ? '30,30,30' : '110,110,105'},${rand(.15, .3)})`; g.fillRect(rand(0, S), rand(0, S), rand(40, 160), rand(30, 120)); }
  stains(g, S, 10, '20,20,18', .08, .22, 4, 22);
  g.strokeStyle = 'rgba(25,25,25,.6)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { let x = rand(0, S), y = rand(0, S); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rand(-30, 30); y += rand(-30, 30); g.lineTo(x, y); } g.stroke(); }
  grain(g, S, 40);
}, 6);
const walkTex = () => tex(256, (g, S) => {
  g.fillStyle = '#9d988d'; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(60,55,50,.55)'; g.lineWidth = 3; for (let k = 0; k <= S; k += S / 2) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
  stains(g, S, 14, '60,55,45', .04, .1, 4, 18); grain(g, S, 26);
}, 2);
const bambooTex = () => tex(256, (g, S) => {
  g.fillStyle = '#8a6a36'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 16) { g.fillStyle = hsl(rand(36, 46), rand(40, 55), rand(45, 60)); g.fillRect(x + 1, 0, 14, S); g.fillStyle = 'rgba(70,50,20,.6)'; for (let y = rand(0, 40); y < S; y += rand(50, 80)) g.fillRect(x + 1, y, 14, 3); }
  grain(g, S, 20);
}, 1.6);
const chataiTex = () => tex(256, (g, S) => {
  g.fillStyle = '#a88a56'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 16) { g.fillStyle = ((x + y) / 16) % 2 ? 'rgba(80,60,25,.35)' : 'rgba(255,240,200,.18)'; g.fillRect(x, y, 16, 16); }
  stains(g, S, 12, '60,45,25', .1, .25, 8, 40); grain(g, S, 22);
}, 1.2);
const tarpTex = col => tex(256, (g, S) => { g.fillStyle = col; g.fillRect(0, 0, S, S); for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(255,255,255,${rand(.05, .2)})`; g.lineWidth = rand(1, 4); g.beginPath(); g.moveTo(rand(0, S), rand(0, S)); g.lineTo(rand(0, S), rand(0, S)); g.stroke(); } grain(g, S, 14); }, 2);
const clothTex = (a, b) => ctex(128, 128, (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; g.fillRect(0, H * .82, W, H * .1); g.fillRect(0, H * .05, W, H * .05); for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(rand(0, W), rand(10, H * .75), rand(3, 7), 0, 7); g.fill(); } });
const checkTex = (a, b) => ctex(128, 128, (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let k = 0; k < W; k += 24) { g.globalAlpha = .55; g.fillRect(k, 0, 8, H); g.fillRect(0, k, W, 8); } g.globalAlpha = 1; });
function signTex(text, bg, fg, w = 512, h = 128, size = 62) {
  return ctex(w, h, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = size; g.font = `700 ${fs}px ${BNF}`; while (g.measureText(text).width > W - 50 && fs > 20) { fs -= 4; g.font = `700 ${fs}px ${BNF}`; }
    g.fillText(text, W / 2, H / 2 + 4);
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(40,30,20,${rand(.05, .18)})`; g.fillRect(rand(0, W), rand(0, H), rand(10, 60), rand(4, 20)); }
  });
}
function paintTex(text, col, w = 512, h = 128, size = 52) {
  return ctex(w, h, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size}px ${BNF}`; g.fillText(text, W / 2, H / 2); });
}
const artTex = () => ctex(256, 256, (g, W, H) => {
  g.fillStyle = pickR(Math.random, ['#c81d3a', '#1d6fc8', '#e2a313', '#1f9d55', '#7b2cbf']); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const x = rand(0, W), y = rand(0, H), r = rand(8, 26); g.fillStyle = pickR(Math.random, ['#ffd23f', '#ffffff', '#ff4f79', '#3fd1ff', '#7cff6b', '#ff8c1a']);
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k) * r * .6, y + Math.sin(k) * r * .6, r * .5, r * .25, k, 0, 7); g.fill(); }
    g.fillStyle = '#222'; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill();
  }
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(6, 6, W - 12, H - 12);
});
function busTex(col, band) {
  return ctex(1024, 256, (g, W, H) => {
    g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, H * .55, W, H * .12);
    g.fillStyle = '#1e2529'; for (let x = 40; x < W - 60; x += 86) g.fillRect(x, H * .12, 70, H * .36);
    g.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 40; x < W - 60; x += 86) g.fillRect(x + 6, H * .14, 20, H * .3);
    g.fillStyle = '#fff'; g.font = `700 46px ${BNF}`; g.textAlign = 'center'; g.fillText('লোকাল সার্ভিস · গুলিস্তান ⇄ মিরপুর', W / 2, H * .86);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,20,10,${rand(.1, .35)})`; g.beginPath(); g.ellipse(rand(0, W), rand(0, H), rand(6, 40), rand(4, 18), rand(0, 3), 0, 7); g.fill(); }
  });
}
const cageTex = () => { const t = ctex(128, 128, (g, W, H) => { g.clearRect(0, 0, W, H); g.strokeStyle = '#173d21'; g.lineWidth = 6; for (let k = 0; k <= W; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, H); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(W, k); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; };
const stdc = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });

function dhakaMats() {
  if (dhakaMats.m) return dhakaMats.m;
  const tins = [tinTex(205, 45, 42, .7), tinTex(20, 35, 38, 1.6), tinTex(140, 25, 40, .8), tinTex(200, 6, 62, .9), tinTex(0, 45, 40, .8)].map(t => std(t, { roughness: .6, metalness: .35, side: THREE.DoubleSide }));
  const plasters = [plasterTex(48, 55, 70), plasterTex(95, 25, 64), plasterTex(10, 35, 72), plasterTex(190, 20, 68), plasterTex(40, 15, 78, (g, S) => {
    g.fillStyle = '#c4211b'; g.font = `700 40px ${BNF}`; g.fillText('এখানে প্রস্রাব করিবেন না', 20, S * .55);
    g.fillStyle = '#f4f1e8'; g.fillRect(S * .62, S * .18, S * .22, S * .1); g.fillStyle = '#c4211b'; g.font = `700 30px ${BNF}`; g.fillText('টু-লেট', S * .65, S * .25);
  }), plasterTex(30, 40, 66, (g, S) => {
    for (let i = 0; i < 7; i++) { const x = rand(0, S * .8), y = rand(S * .2, S * .6); g.fillStyle = hsl(irand(0, 360), 50, rand(45, 75)); g.fillRect(x, y, 70, 95); g.fillStyle = 'rgba(0,0,0,.6)'; for (let k = 0; k < 4; k++) g.fillRect(x + 8, y + 12 + k * 18, rand(30, 54), 6); }
  })].map(t => std(t));
  const facades = [facadeTex(45, 50, 72), facadeTex(100, 20, 66), facadeTex(20, 30, 70), facadeTex(200, 15, 70), facadeTex(0, 0, 80), facadeTex(30, 55, 60), facadeTex(170, 25, 60)].map(t => std(t));
  const cloths = [clothTex('#d81b60', '#ffd54f'), clothTex('#1e88e5', '#ffffff'), clothTex('#43a047', '#ff7043'), clothTex('#fdd835', '#c62828'), clothTex('#8e24aa', '#ffd54f'), checkTex('#283593', '#c62828'), checkTex('#2e7d32', '#212121'), clothTex('#ff7043', '#3949ab')]
    .map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }));
  const arts = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ map: artTex(), roughness: .6, side: THREE.DoubleSide }));
  const m = dhakaMats.m = {
    tins, plasters, facades, cloths, arts,
    roofTin: std(tinTex(22, 32, 36, 2), { roughness: .7, metalness: .3, side: THREE.DoubleSide }),
    brick: std(brickTex()), mud: std(mudTex()), asphalt: std(asphaltTex(), { roughness: .95 }), walk: std(walkTex()),
    bamboo: std(bambooTex()), chatai: std(chataiTex()), shutter: std(shutterTex(), { roughness: .5, metalness: .4 }),
    tarps: ['#1f63b0', '#d9532c', '#2f8f4e', '#e0b416'].map(c => std(tarpTex(c), { roughness: .6, side: THREE.DoubleSide })),
    tyre: stdc(0x161616, { roughness: .9 }), chrome: stdc(0xb8bcc0, { roughness: .3, metalness: .8 }), frame: stdc(0x1d6b5a, { roughness: .5 }),
    seat: stdc(0xb3202c, { roughness: .6 }), cngG: stdc(0x1f7a3a, { roughness: .45, metalness: .2 }), cngDark: stdc(0x0f3d1d, { roughness: .5 }),
    cage: new THREE.MeshStandardMaterial({ map: cageTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .5 }),
    glass: stdc(0x1d2a30, { roughness: .2, metalness: .5 }), concrete: stdc(0x9a968c, { roughness: .95 }), darkIn: stdc(0x1b1712, { roughness: 1 }),
    drum: stdc(0x1f5fb0, { roughness: .5 }), drumBlack: stdc(0x1c1c1c, { roughness: .6 }), pump: stdc(0x2f7d4a, { roughness: .5, metalness: .3 }),
    water: new THREE.MeshStandardMaterial({ color: 0x4f6668, roughness: .15, metalness: .4 }), drain: stdc(0x252b1f, { roughness: .2, metalness: .2 }),
    wood: std(T.crate), garbage: stdc(0x3b3328, { roughness: 1 }),
    junk: [0xd84315, 0x1565c0, 0xf9a825, 0x2e7d32, 0xeeeeee, 0x6a1b9a].map(c => stdc(c, { roughness: .7 })),
    busBody: [stdc(0xa8231c, { roughness: .5, metalness: .2 }), stdc(0x1f6b3a, { roughness: .5, metalness: .2 }), stdc(0x1b4f9c, { roughness: .5, metalness: .2 })],
    busSide: [busTex('#a8231c', '#f2e6c8'), busTex('#1f6b3a', '#f6d34a'), busTex('#1b4f9c', '#f2f2f2')].map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .5, metalness: .15 })),
    truckCab: stdc(0xe0a417, { roughness: .45, metalness: .2 }), truckBed: stdc(0x7a4a24, { roughness: .8 }),
    car: stdc(0xe8e8e4, { roughness: .35, metalness: .4 }), carPaints: [0xe9e9e4, 0xb9bdc2, 0x18191c, 0x6e1a1a, 0x1d3f6e, 0xd8d2c0, 0xe9e9e4].map(c => stdc(c, { roughness: .26, metalness: .55, envMapIntensity: 1.1 })), kerb: std(T.barrier), pole: stdc(0x8f8d86, { roughness: .9 }), tank: stdc(0x202020, { roughness: .6 }),
    flags: [0xd32f2f, 0x2e7d32, 0xfbc02d, 0x1976d2, 0xf5f5f5].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide })),
    stripe: new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: .8 }),
  };
  envUsers.push(...m.carPaints, m.busBody[0], m.busBody[1], m.busBody[2], m.truckCab, m.cngG);
  const shopNames = ['মায়ের দোয়া হোটেল', 'ভাই ভাই স্টোর', 'বিসমিল্লাহ ফার্মেসি', 'নিউ ঢাকা টেইলার্স', 'মোবাইল সার্ভিসিং সেন্টার', 'আল-আমিন হার্ডওয়্যার', 'রহমান মিষ্টান্ন ভাণ্ডার', 'সততা ফটোকপি', 'জনতা টি স্টল', 'নীলিমা জুতা ঘর', 'মদিনা ক্লথ স্টোর', 'সোনালী বেকারি', 'নিরাপদ ডায়াগনস্টিক', 'রুপালী ইলেকট্রনিক্স'];
  const cols = [['#0d5c2e', '#ffe14d'], ['#b71c1c', '#ffffff'], ['#0d47a1', '#ffffff'], ['#fbc02d', '#b71c1c'], ['#ffffff', '#1b5e20'], ['#4a148c', '#ffeb3b']];
  m.signs = shopNames.map((t, i) => new THREE.MeshStandardMaterial({ map: signTex(t, cols[i % cols.length][0], cols[i % cols.length][1]), roughness: .6 }));
  const ads = [['নিরাপদ সড়ক চাই', '#1b5e20', '#ffffff'], ['গরম চা ও সিঙ্গারা', '#e65100', '#ffffff'], ['ঈদ সেল · ৫০% ছাড়', '#c2185b', '#fff59d'], ['এসএসসি কোচিং সেন্টার', '#0d47a1', '#ffeb3b'], ['ডেঙ্গু থেকে সাবধান', '#f9a825', '#b71c1c'], ['রাস্তা মেরামতের কাজ চলিতেছে', '#ffca28', '#212121']];
  m.ads = ads.map(([t, b, f]) => new THREE.MeshStandardMaterial({ map: signTex(t, b, f, 1024, 256, 120), roughness: .6, side: THREE.DoubleSide }));
  m.busFront = new THREE.MeshStandardMaterial({ map: signTex('গুলিস্তান', '#111111', '#ffcf3f', 512, 128, 70), roughness: .5 });
  m.metroFence = std(tinTex(212, 70, 40, .25), { roughness: .55, metalness: .35, side: THREE.DoubleSide });
  m.metroBan = new THREE.MeshStandardMaterial({ map: signTex('ঢাকা মেট্রো রেল · নির্মাণ কাজ চলিতেছে · সাময়িক অসুবিধার জন্য দুঃখিত', '#f4f4ef', '#0b4ea2', 2048, 128, 70), roughness: .6, side: THREE.DoubleSide });
  m.metroSide = stdc(0xb9b5ab, { roughness: .9 });
  m.tankNote = new THREE.MeshStandardMaterial({ map: paintTex('পানি অপচয় করবেন না', '#1d3f8a', 512, 128, 50), transparent: true, roughness: .9, depthWrite: false });
  m.teamFlags = [['#173b78', '#ffffff', 'পুলিশ'], ['#7d1d16', '#f2c14e', 'সন্ত্রাসী']].map(([bg, fg, t]) => new THREE.MeshStandardMaterial({ map: ctex(256, 160, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24);
    g.fillStyle = fg; g.font = `700 52px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, H / 2 + 4);
  }), roughness: .9, side: THREE.DoubleSide }));
  m.font = fontReady();
  return m;
}
function fontReady() { try { return document.fonts.check(`700 40px 'Hind Siliguri'`, 'অ'); } catch { return true; } }

export { BNF, bambooTex, chataiTex, checkTex, clothTex, ctex, dhakaMats, facadeTex, fontReady, hsl, mudTex, plasterTex, signTex, stdc, tarpTex, tinTex };
