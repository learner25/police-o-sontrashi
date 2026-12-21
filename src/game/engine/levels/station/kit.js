import '../../world/props.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, box, level, pickR, place, put, solid } from '../builder.js';
import { BNF, ctex, dhakaMats, hsl, plasterTex, signTex, stdc, tinTex } from '../../world/dhakaTextures.js';
import { bnNum, vx } from '../../world/props.js';
import { addPane } from '../../physics/glass.js';

/* ---- Kamalapur station kit: its shell roof, Bangladesh Railway rolling stock and the platform furniture ---- */
// one roof bay is a shell over a 6 m square, low at the four columns, arched along each edge, highest in the middle
const KS = { H0: 7, A1: 2.6, A2: 1.1 };
KS.top = (u, v) => KS.H0 + KS.A1 * ((1 - u * u) + (1 - v * v)) / 2 + KS.A2 * (1 - u * u) * (1 - v * v);
KS.colGeo = new THREE.LatheGeometry([[.44, 0], [.37, .9], [.33, 3.2], [.37, 4.6], [.5, 5.3], [.44, 6.3], [.3, 7.02], [0, 7.06]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
function stationShell() {
  if (stationShell.g) return stationShell.g;
  const g = new THREE.PlaneGeometry(6, 6, 16, 16); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, KS.top(p.getX(i) / 3, p.getZ(i) / 3));
  g.computeVertexNormals();
  return stationShell.g = g;
}
// the arched rib under the edge shared by two shells (or the fascia along the outside), along x, centred on the origin
function stationRib() {
  const n = 16, w = .14, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = -1 + 2 * i / n, x = t * 3, y = KS.top(t, 1) + .02, b = y - .56 + .14 * (1 - t * t);
    pos.push(x, y, -w, x, b, -w, x, b, w, x, y, w); uv.push(i / n, 0, i / n, .3, i / n, .35, i / n, .65);
  }
  for (let i = 0; i < n; i++) { const a = i * 4, c = a + 4; for (let k = 0; k < 3; k++) idx.push(a + k, c + k, a + k + 1, a + k + 1, c + k, c + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a tapered strut from a to b
function stationBeam(a, b, r0, r1, mat) {
  const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, 8);
  g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
  put(g, mat);
}
function stationMats() {
  const M = dhakaMats();
  if (stationMats.m && stationMats.base === M) return stationMats.m;
  stationMats.base = M;
  const coachTex = (col, dark, band, name) => ctex(1024, 256, (g, W, H) => {
    g.fillStyle = col; g.fillRect(0, 0, W, H);
    g.fillStyle = dark; g.fillRect(0, 0, W, H * .1); g.fillRect(0, H * .9, W, H * .1);
    g.fillStyle = band; g.fillRect(0, H * .6, W, H * .045); g.fillRect(0, H * .14, W, H * .02);
    for (let i = 0; i < 8; i++) {
      const x = (.14 + i * .72 / 7) * W, ww = .06 * W;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - ww / 2 - 4, H * .2, ww + 8, H * .34);
      g.fillStyle = '#121618'; g.fillRect(x - ww / 2, H * .22, ww, H * .3);
      g.strokeStyle = 'rgba(190,190,180,.85)'; g.lineWidth = 3; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x - ww / 2, H * .22 + k * H * .06); g.lineTo(x + ww / 2, H * .22 + k * H * .06); g.stroke(); }
    }
    for (const u of [.05, .95]) {
      const x = u * W; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; g.strokeRect(x - 22, H * .16, 44, H * .72);
      g.fillStyle = '#121618'; g.fillRect(x - 12, H * .24, 24, H * .16);
      g.fillStyle = '#c9c4b4'; g.fillRect(x + 12, H * .52, 4, 26);
    }
    g.fillStyle = band; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 34px ${BNF}`;
    g.fillText('বাংলাদেশ রেলওয়ে · ' + name, W / 2, H * .75);
    // soot from the roof, dust thrown up from the track, rust round the doors
    let gr = g.createLinearGradient(0, H * .55, 0, H); gr.addColorStop(0, 'rgba(70,55,35,0)'); gr.addColorStop(1, 'rgba(70,55,35,.5)'); g.fillStyle = gr; g.fillRect(0, H * .55, W, H * .45);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(30,25,20,${rand(.05, .18)})`; g.fillRect(rand(0, W), 0, rand(2, 6), rand(20, 90)); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,60,25,${rand(.1, .35)})`; g.fillRect(pickR(Math.random, [.05, .95, rand(0, 1)]) * W + rand(-30, 30), rand(H * .3, H), rand(2, 7), rand(4, 30)); }
  });
  const liv = (col, dark, band, name) => ({ side: new THREE.MeshStandardMaterial({ map: coachTex(col, dark, band, name), roughness: .55, metalness: .2 }), body: stdc(new THREE.Color(col).getHex(), { roughness: .55, metalness: .2 }) });
  const sign = (t, bg, fg, w, h, s) => new THREE.MeshStandardMaterial({ map: signTex(t, bg, fg, w, h, s), roughness: .6 });
  const m = stationMats.m = {
    terrazzo: std(tex(512, (g, S) => {
      g.fillStyle = '#b7b1a4'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 2600; i++) { g.fillStyle = pickR(Math.random, ['rgba(70,66,60,.5)', 'rgba(240,236,228,.6)', 'rgba(150,120,90,.45)', 'rgba(40,40,40,.4)']); g.fillRect(rand(0, S), rand(0, S), rand(1, 4), rand(1, 4)); }
      stains(g, S, 30, '90,78,60', .04, .1, 10, 60);
      g.strokeStyle = 'rgba(60,56,50,.55)'; g.lineWidth = 3; for (let k = 0; k <= S; k += S / 4) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
      grain(g, S, 16);
    }, 2.4), { roughness: .55 }),
    plat: std(tex(256, (g, S) => {
      g.fillStyle = '#a39c8d'; g.fillRect(0, 0, S, S); stains(g, S, 24, '70,62,50', .05, .14, 6, 40);
      g.strokeStyle = 'rgba(50,46,40,.55)'; g.lineWidth = 3; for (let k = 0; k <= S; k += S / 2) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
      grain(g, S, 26);
    }, 2.4)),
    gravel: std(tex(512, (g, S) => {
      g.fillStyle = '#5f5a52'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 5000; i++) { const l = rand(28, 62); g.fillStyle = hsl(rand(20, 40), rand(4, 14), l); g.beginPath(); g.ellipse(rand(0, S), rand(0, S), rand(2, 6), rand(2, 5), rand(0, 3), 0, 7); g.fill(); }
      stains(g, S, 18, '70,40,20', .08, .2, 10, 50); stains(g, S, 10, '20,18,16', .12, .3, 10, 40);
    }, 2.2), { roughness: 1 }),
    edge: stdc(0xe2bb22, { roughness: .8 }), rail: stdc(0x7a746c, { roughness: .35, metalness: .75 }), sleeper: stdc(0x8a857a, { roughness: .95 }),
    shell: std(plasterTex(38, 7, 82), { side: THREE.DoubleSide, roughness: .95 }), col: std(plasterTex(36, 6, 78)),
    tube: new THREE.MeshStandardMaterial({ color: 0xf6f4ea, emissive: 0xeeead8, emissiveIntensity: 1.1, roughness: .3 }),
    steel: stdc(0x3d5a55, { roughness: .5, metalness: .5 }), canopy: std(tinTex(200, 8, 55, .8), { roughness: .6, metalness: .35, side: THREE.DoubleSide }),
    coachRoof: stdc(0x55595a, { roughness: .6, metalness: .4 }), wheel: stdc(0x2a2522, { roughness: .5, metalness: .6 }),
    liv: [liv('#1e5a3c', '#123d28', '#e3c23a', 'সুবর্ণ এক্সপ্রেস'), liv('#8a2a22', '#5a1a14', '#efe2bf', 'মহানগর গোধূলি'), liv('#2b4f7e', '#1a3354', '#f2f2ea', 'তূর্ণা নিশীথা')],
    locoBody: stdc(0x2c4f86, { roughness: .45, metalness: .3 }), locoBand: stdc(0xf1ead6, { roughness: .5 }), locoRoof: stdc(0x3a3c3e, { roughness: .6, metalness: .3 }),
    locoNose: new THREE.MeshStandardMaterial({ roughness: .5, map: ctex(256, 192, (g, W, H) => {
      g.fillStyle = '#2c4f86'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2c230';
      for (let x = -W; x < W * 2; x += 56) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 28, H); g.lineTo(x + 28 + H * .55, H * .45); g.lineTo(x + H * .55, H * .45); g.fill(); }
      g.fillStyle = '#f1ead6'; g.fillRect(0, H * .3, W, H * .08);
    }) }),
    grille: new THREE.MeshStandardMaterial({ roughness: .6, metalness: .4, map: ctex(256, 128, (g, W, H) => { g.fillStyle = '#2c4f86'; g.fillRect(0, 0, W, H); g.fillStyle = '#141a22'; for (let x = 10; x < W - 10; x += 62) for (let y = 14; y < H - 40; y += 10) g.fillRect(x, y, 50, 5); g.fillStyle = '#f1ead6'; g.fillRect(0, H * .72, W, H * .1); }) }),
    benchSeat: stdc(0x8f9598, { roughness: .4, metalness: .6 }),
    burlap: std(tex(256, (g, S) => { g.fillStyle = '#a3865a'; g.fillRect(0, 0, S, S); for (let k = 0; k < S; k += 4) { g.fillStyle = 'rgba(90,70,40,.25)'; g.fillRect(k, 0, 2, S); g.fillRect(0, k, S, 2); } stains(g, S, 14, '70,52,30', .1, .2, 6, 30); g.fillStyle = 'rgba(30,60,140,.6)'; g.font = `700 40px ${BNF}`; g.fillText('চাল', S * .3, S * .55); grain(g, S, 20); }, .9)),
    trunks: [0x2e5f9a, 0x9a2e2e, 0x2f7d45, 0xb38a1d].map(c => stdc(c, { roughness: .45, metalness: .5 })),
    fence: new THREE.MeshStandardMaterial({ map: (() => { const t = ctex(256, 128, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#26302c'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10); for (let x = 6; x < W; x += 22) g.fillRect(x, 0, 7, H); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(24, 1); return t; })(), alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: .4 }),
    nameSign: sign('কমলাপুর রেলওয়ে স্টেশন', '#f3efe4', '#0d5c2e', 1024, 140, 100),
    ticketSign: sign('টিকিট কাউন্টার', '#0d5c2e', '#ffffff', 1024, 128, 92),
    infoSign: sign('অনুসন্ধান', '#0d47a1', '#ffffff', 512, 116, 70),
    platSign: [sign('প্ল্যাটফর্ম ১', '#f4f1e8', '#0d3b66', 512, 122, 70), sign('প্ল্যাটফর্ম ২', '#f4f1e8', '#0d3b66', 512, 122, 70)],
    counterNo: [1, 2, 3, 4, 5].map(n => sign('কাউন্টার ' + bnNum(n), '#f4f1e8', '#b71c1c', 256, 64, 34)),
    teaSign: sign('গরম চা', '#e65100', '#ffffff', 256, 80, 48), kioskSign: sign('পত্রিকা ও বই', '#1b5e20', '#fff59d', 512, 110, 64),
    banner: new THREE.MeshStandardMaterial({ map: signTex('নিরাপদ ভ্রমণ, সুখী যাত্রা', '#c62828', '#ffffff', 1024, 200, 96), roughness: .9, side: THREE.DoubleSide }),
    board: ((t) => new THREE.MeshStandardMaterial({ roughness: .5, emissive: 0xffffff, emissiveIntensity: .55, map: t, emissiveMap: t }))(ctex(1024, 512, (g, W, H) => {
      g.fillStyle = '#0b1830'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffd23f'; g.textBaseline = 'middle'; g.font = `700 54px ${BNF}`; g.textAlign = 'center'; g.fillText('ট্রেন ছাড়ার সময়সূচি', W / 2, 46);
      g.fillStyle = 'rgba(255,210,63,.35)'; g.fillRect(30, 84, W - 60, 3);
      const rows = [['সুবর্ণ এক্সপ্রেস', 'চট্টগ্রাম', '১৬:৩০', '১'], ['মহানগর গোধূলি', 'চট্টগ্রাম', '১৫:০০', '২'], ['তিস্তা এক্সপ্রেস', 'দেওয়ানগঞ্জ', 'বিলম্বে', '৩'], ['সুন্দরবন এক্সপ্রেস', 'খুলনা', '০৮:১৫', '৪'], ['একতা এক্সপ্রেস', 'দিনাজপুর', '১০:০০', '৫'], ['লালমনি এক্সপ্রেস', 'লালমনিরহাট', '২১:৪৫', '৬']];
      g.font = `600 40px ${BNF}`;
      rows.forEach((r, i) => { const y = 124 + i * 64; g.fillStyle = r[2] === 'বিলম্বে' ? '#ff6b4a' : '#ffe08a'; g.textAlign = 'left'; g.fillText(r[0], 40, y); g.fillText(r[1], 430, y); g.textAlign = 'right'; g.fillText(r[2], 860, y); g.fillText(r[3], W - 40, y); });
    })),
  };
  m.booth = std(plasterTex(48, 30, 74));
  return m;
}
function stationCoach(S, x, za, zb, lv, o = {}) {
  const X = vx(), z0 = Math.min(za, zb), z1 = Math.max(za, zb), L = z1 - z0, zc = (z0 + z1) / 2, W = 2.8;
  put(boxGeo(W, 2.85, L), lv.body, x, 2.375, zc);
  for (const sd of [1, -1]) put(new THREE.PlaneGeometry(L, 2.85), lv.side, x + sd * (W / 2 + .012), 2.375, zc, 0, sd * Math.PI / 2, 0);
  const Rr = 3, ph = Math.asin(1.45 / Rr), rise = Rr * (1 - Math.cos(ph));
  put(new THREE.CylinderGeometry(Rr, Rr, L - .1, 18, 1, false, Math.PI - ph, 2 * ph), S.coachRoof, x, 3.8 + rise - Rr, zc, Math.PI / 2, 0, 0);
  for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(.16, .16, .25, 10), S.coachRoof, x, 4.2, z0 + L * (k + .5) / 4); // roof vents
  put(boxGeo(2.3, .42, L - 1), X.under, x, .74, zc);
  for (const ez of [z0, z1]) {
    const f = ez === z0 ? -1 : 1;
    put(boxGeo(1.25, 2.3, .3), X.trim, x, 2.25, ez + f * .1); // gangway bellows
    for (const sx of [-.75, .75]) put(new THREE.CylinderGeometry(.14, .14, .35, 10), S.rail, x + sx, 1.05, ez + f * .15, Math.PI / 2, 0, 0); // buffers
    put(boxGeo(.3, .25, .45), X.trim, x, .95, ez + f * .2);
  }
  for (const bz of [z0 + 2.5, z1 - 2.5]) {
    put(boxGeo(2.0, .32, 2.5), X.hub, x, .6, bz);
    for (const wz of [bz - .85, bz + .85]) for (const wx of [-.56, .56]) put(new THREE.CylinderGeometry(.42, .42, .12, 16), S.wheel, x + wx, .42, wz, 0, 0, Math.PI / 2);
  }
  if (o.collide === false) return null;
  const b = solid(x, zc, W + .1, L, 4.2, 0, 'c-veh'); b.mat = lv.body;
  for (const sd of [1, -1]) for (let i = 0; i < 8; i++) {
    const zw = zc - L / 2 + (.14 + i * .72 / 7) * L;
    addPane(level, new THREE.PlaneGeometry(.8, .8), V(x + sd * (W / 2 + .035), 2.75, zw), new THREE.Euler(0, sd * Math.PI / 2, 0), 1, b);
  }
  return b;
}
// a diesel-electric hood unit: short nose, cab, long hood; dir is the way the nose points along z
function stationLoco(S, M, x, za, zb, dir, num) {
  const X = vx(), z0 = Math.min(za, zb), z1 = Math.max(za, zb), L = z1 - z0, zc = (z0 + z1) / 2, f = dir > 0 ? 1 : -1, nose = f > 0 ? z1 : z0, ry = f > 0 ? 0 : Math.PI;
  put(boxGeo(2.9, .28, L), X.trim, x, 1.25, zc); put(boxGeo(2.3, .55, L - 1.4), X.under, x, .82, zc);
  put(boxGeo(2.95, .3, .3), S.edge, x, 1.05, nose + f * .1); put(boxGeo(2.95, .3, .3), S.edge, x, 1.05, nose - f * (L - .1));
  for (const bz of [zc - L / 2 + 2.6, zc + L / 2 - 2.6]) {
    put(boxGeo(2.1, .45, 3.2), X.hub, x, .62, bz);
    for (const wz of [bz - 1.1, bz, bz + 1.1]) for (const wx of [-.56, .56]) put(new THREE.CylinderGeometry(.46, .46, .12, 16), S.wheel, x + wx, .46, wz, 0, 0, Math.PI / 2);
  }
  const shC = nose - f * 1.05, cabC = nose - f * 3.6, lhLen = L - 5.4, lhC = nose - f * (5.1 + lhLen / 2);
  put(boxGeo(2.2, 1.6, 2.1), S.locoBody, x, 2.19, shC);
  put(new THREE.PlaneGeometry(2.2, 1.6), S.locoNose, x, 2.19, nose + f * .005, 0, ry, 0);
  put(boxGeo(2.86, 2.75, 3.0), S.locoBody, x, 2.765, cabC); put(boxGeo(2.98, .14, 3.2), S.locoRoof, x, 4.2, cabC);
  put(boxGeo(2.2, 2.25, lhLen), S.locoBody, x, 2.515, lhC); put(boxGeo(2.05, .1, lhLen), S.locoRoof, x, 3.68, lhC);
  put(new THREE.CylinderGeometry(.2, .24, .5, 10), X.trim, x, 3.95, lhC - f * lhLen * .3); // exhaust stack
  for (const sd of [1, -1]) {
    put(new THREE.PlaneGeometry(lhLen, 1.0), S.grille, x + sd * 1.105, 2.6, lhC, 0, sd * Math.PI / 2, 0);
    put(boxGeo(.02, .26, 3.0), S.locoBand, x + sd * 1.435, 2.35, cabC);
    put(boxGeo(.04, .04, L - .6), S.rail, x + sd * 1.38, 2.3, zc); for (let k = 0; k < 6; k++) put(boxGeo(.04, .9, .04), S.rail, x + sd * 1.38, 1.85, zc - L / 2 + .5 + k * (L - 1) / 5);
    put(new THREE.PlaneGeometry(1.1, .8), M.glass, x + sd * 1.436, 3.35, cabC, 0, sd * Math.PI / 2, 0);
    put(new THREE.PlaneGeometry(.7, .26), stationNum(num), x + sd * 1.44, 2.0, cabC + f * .7, 0, sd * Math.PI / 2, 0);
  }
  put(new THREE.CylinderGeometry(.13, .13, .08, 14), X.lamp, x, 3.95, cabC + f * 1.52, Math.PI / 2, 0, 0);
  for (const sx of [-.7, .7]) put(new THREE.CylinderGeometry(.1, .1, .08, 12), X.lamp, x + sx, 1.65, nose + f * .03, Math.PI / 2, 0, 0);
  const b = solid(x, zc, 3.0, L, 4.25, 0, 'c-veh'); b.mat = S.locoBody;
  for (const sx of [-.66, .66]) addPane(level, new THREE.PlaneGeometry(1.1, .8), V(x + sx, 3.35, cabC + f * 1.515), new THREE.Euler(0, ry, 0), 2, b);
  return b;
}
function stationNum(num) {
  stationNum.c = stationNum.c || {};
  return stationNum.c[num] = stationNum.c[num] || new THREE.MeshStandardMaterial({ map: signTex(num, '#f1ead6', '#1a2a44', 256, 96, 64), roughness: .5 });
}
// a flat wagon with containers on it
function stationFlat(S, x, za, zb, mats) {
  const X = vx(), z0 = Math.min(za, zb), z1 = Math.max(za, zb), L = z1 - z0, zc = (z0 + z1) / 2;
  put(boxGeo(2.6, .32, L), X.trim, x, 1.02, zc); put(boxGeo(2.0, .45, L - 1), X.under, x, .62, zc);
  for (const bz of [z0 + 1.6, z1 - 1.6]) for (const wz of [bz - .8, bz + .8]) for (const wx of [-.56, .56]) put(new THREE.CylinderGeometry(.4, .4, .12, 14), S.wheel, x + wx, .4, wz, 0, 0, Math.PI / 2);
  solid(x, zc, 2.7, L, 1.18, 0, 'c-veh').mat = X.trim;
  mats.forEach((mat, i) => box(x, zc + (i - (mats.length - 1) / 2) * 6.2, 2.44, 6.05, 2.6, mat, 1.18, 'c-cont'));
}
function stationBench(S, M, x, z, len, alongX) {
  const g = new THREE.Group();
  g.add(Mesh(boxGeo(len, .05, .48), S.benchSeat, 0, .45, 0), Mesh(boxGeo(len, .42, .05), S.benchSeat, 0, .72, .27, -.18, 0, 0));
  for (const k of [-1, 0, 1]) g.add(Mesh(boxGeo(.05, .45, .42), S.steel, k * (len / 2 - .2), .22, 0), Mesh(boxGeo(.05, .5, .05), S.steel, k * (len / 2 - .2), .7, .28));
  place(g, x, z, alongX ? 0 : Math.PI / 2, len, .6, .55, 'c-bench');
}
function stationSacks(S, x, z, w, d, R) {
  for (let ly = 0; ly < 3; ly++) {
    const nx = Math.max(1, Math.round(w / .95) - (ly === 2 ? 1 : 0)), nz = Math.max(1, Math.round(d / .6) - (ly ? 1 : 0));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
      put(boxGeo(.9, .36, .56), S.burlap, x + (i - (nx - 1) / 2) * .92 + (R() - .5) * .08, .19 + ly * .36, z + (j - (nz - 1) / 2) * .6 + (R() - .5) * .08, (R() - .5) * .08, (R() - .5) * .2, (R() - .5) * .08);
  }
  solid(x, z, w, d, 1.1, 0, 'sack');
}
function stationTea(S, M, x, z, ry) {
  const X = vx(), g = new THREE.Group();
  g.add(Mesh(boxGeo(1.5, 1.0, 1.1), M.wood, 0, .5, 0), Mesh(boxGeo(1.6, .06, 1.2), M.concrete, 0, 1.03, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.14, .17, .3, 12), M.chrome, -.4, 1.21, 0), Mesh(new THREE.CylinderGeometry(.03, .03, .2, 6), M.chrome, -.25, 1.25, 0, 0, 0, 1));
  for (let k = 0; k < 4; k++) g.add(Mesh(new THREE.CylinderGeometry(.09, .09, .26, 10), M.glass, .15 + k * .2, 1.19, -.3));
  g.add(Mesh(boxGeo(.4, .06, .3), X.trim, .45, 1.09, .25));
  for (const [px, pz] of [[-.72, -.55], [.72, -.55], [-.72, .55], [.72, .55]]) g.add(Mesh(new THREE.CylinderGeometry(.03, .03, 2.2, 5), M.bamboo, px, 1.1, pz));
  g.add(Mesh(boxGeo(1.9, .04, 1.6), M.tarps[1], 0, 2.22, 0, .12, 0, 0), Mesh(new THREE.PlaneGeometry(1.3, .4), S.teaSign, 0, 1.95, -.59));
  place(g, x, z, ry, 1.6, 1.25, 1.1, 'crate');
}
function stationKiosk(S, M, x, z, ry) {
  const g = new THREE.Group();
  g.add(Mesh(boxGeo(2.2, 2.2, 1.4), M.cngG, 0, 1.1, 0), Mesh(boxGeo(2.4, .1, 1.7), M.concrete, 0, 2.25, -.1), Mesh(new THREE.PlaneGeometry(2.1, .45), S.kioskSign, 0, 2.55, -.6));
  g.add(Mesh(new THREE.PlaneGeometry(1.8, 1.0), M.darkIn, 0, 1.4, -.705, 0, Math.PI, 0));
  for (let k = 0; k < 8; k++) g.add(Mesh(new THREE.PlaneGeometry(.3, .4), M.arts[k % M.arts.length], -.75 + (k % 4) * .5, 1.15 + Math.floor(k / 4) * .48, -.71, 0, Math.PI, 0));
  g.add(Mesh(boxGeo(2.0, .08, .4), M.wood, 0, .95, -.85));
  place(g, x, z, ry, 2.2, 1.6, 2.3, 'wall');
}
function stationTrunks(S, x, z, R) {
  const X = vx();
  for (const [dx, dz, y, w] of [[-.4, 0, 0, .8], [.45, .05, 0, .8], [-.35, .02, .42, .75], [.4, -.05, .42, .6]]) {
    const mat = pickR(R, S.trunks);
    put(boxGeo(w, .42, .55), mat, x + dx, y + .21, z + dz, 0, (R() - .5) * .2, 0);
    put(boxGeo(w + .02, .04, .57), X.trim, x + dx, y + .3, z + dz, 0, 0, 0);
  }
  solid(x, z, 1.7, .8, .85, 0, 'c-trunk');
}

export { KS, stationBeam, stationBench, stationCoach, stationFlat, stationKiosk, stationLoco, stationMats, stationNum, stationRib, stationSacks, stationShell, stationTea, stationTrunks };
