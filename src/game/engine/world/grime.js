import '../levels/depot/oil.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { clamp, gauss, rand } from '../core/util.js';
import { grain, stains, tex } from './textures.js';
import { _e4, baseY, level, pickR, put, seeded, solids } from '../levels/builder.js';
import { ctex } from './dhakaTextures.js';
import { TRN } from '../levels/train/coach.js';
import { _mm, _mq, _sv, _tc } from '../physics/debris.js';
import { SNX, fbm3 } from '../fx/wind.js';
import { _mp, setAir } from './dust.js';
import { posterUp } from './posters.js';

/* ---- grime: stained ground, dirty wall feet, litter drifted along the edges, rubbish heaps ---- */
const MESS = {
  tutorial: { seed: 7, patches: { dirt: 14, dust: 8, sand: 10, oil: 4 }, litter: 160, heaps: 1, heap: 'sand', grime: .4,
    mix: { paper: .3, bag: .1, bottle: .1, can: .1, brick: .2, card: .12, leaf: .08 } },
  yard: { seed: 11, patches: { dirt: 46, dust: 14, sand: 16, salt: 16, oil: 20, tire: 12 }, litter: 760, heaps: 7, heap: 'sand', grime: .7,
    mix: { paper: .24, bag: .12, bottle: .1, can: .1, brick: .2, card: .16, leaf: .08 } },
  slum: { seed: 23, patches: { mud: 44, puddle: 18, dust: 26, trash: 34, paan: 10 }, litter: 1150, heaps: 16, heap: 'trash', grime: 1,
    mix: { bag: .3, paper: .17, bottle: .14, can: .06, brick: .12, card: .08, leaf: .13 } },
  street: { seed: 37, patches: { oil: 32, tire: 18, dust: 30, dirt: 26, paan: 36, trash: 16, mud: 10 }, litter: 900, heaps: 10, heap: 'trash', grime: .9,
    mix: { paper: .27, bag: .22, bottle: .14, can: .1, brick: .08, card: .1, leaf: .09 } },
  station: { seed: 43, patches: { oil: 26, dust: 26, dirt: 18, paan: 44, trash: 22, puddle: 6 }, litter: 1000, heaps: 8, heap: 'trash', grime: .8,
    mix: { paper: .28, bag: .22, bottle: .17, can: .09, brick: .04, card: .12, leaf: .08 } },
  roof: { seed: 59, patches: { dust: 30, dirt: 22, puddle: 16, oil: 6, trash: 8 }, litter: 420, heaps: 3, heap: 'trash', grime: .6,
    mix: { paper: .3, bag: .26, bottle: .14, can: .08, brick: .1, card: .06, leaf: .06 } },
  depot: { seed: 67, patches: { oil: 44, tire: 22, dust: 22, dirt: 26, puddle: 8, trash: 8 }, litter: 620, heaps: 4, heap: 'trash', grime: .8,
    mix: { paper: .26, bag: .18, bottle: .12, can: .14, brick: .08, card: .16, leaf: .06 } },
  gulshan: { seed: 103, patches: { oil: 26, tire: 26, dust: 16, dirt: 12, paan: 10, trash: 4 }, litter: 380, heaps: 2, heap: 'trash', grime: .45,
    mix: { paper: .3, bag: .2, bottle: .2, can: .14, brick: .02, card: .08, leaf: .06 } },
  shahbag: { seed: 113, patches: { oil: 14, tire: 14, dust: 22, dirt: 18, paan: 22, trash: 10 }, litter: 820, heaps: 3, heap: 'trash', grime: .6,
    mix: { paper: .4, bag: .14, bottle: .22, can: .08, brick: .02, card: .08, leaf: .06 } },
  church: { seed: 123, patches: { dust: 10, dirt: 8, oil: 3 }, litter: 90, heaps: 0, heap: 'trash', grime: .18, mix: { paper: .5, leaf: .3, bottle: .1, card: .1 } },
  mosque: { seed: 133, patches: { dust: 10, dirt: 8, oil: 3 }, litter: 80, heaps: 0, heap: 'trash', grime: .18, mix: { paper: .4, leaf: .35, bottle: .1, bag: .15 } },
  pagoda: { seed: 143, patches: { dust: 8, dirt: 6, oil: 2 }, litter: 70, heaps: 0, heap: 'trash', grime: .15, mix: { paper: .3, leaf: .5, bottle: .1, card: .1 } },
  dhakeshwari: { seed: 153, patches: { dust: 10, dirt: 10, oil: 3, paan: 4 }, litter: 110, heaps: 0, heap: 'trash', grime: .2, mix: { paper: .35, leaf: .35, bottle: .1, bag: .1, card: .1 } },
};
// the train: a little litter in the coaches (nothing on the roofs, which move)
for (const id of ['train', 'bomb']) Object.defineProperty(MESS, id, { get: () => TRN.mode === 'roof' ? { seed: 89, patches: {}, litter: 0, heaps: 0, heap: 'trash', grime: .3, mix: { paper: 1 } }
  : { seed: 89, patches: { dirt: 10, paan: 8, trash: 6 }, litter: 160, heaps: 0, heap: 'trash', grime: .3, mix: { paper: .32, bag: .24, bottle: .18, can: .1, card: .1, leaf: .06 } } });
const cg = s => clamp(gauss() * s, -52, 52);
const patchMats = {};
function noiseMask(cv, seed) {
  const g = cv.getContext('2d'), W = cv.width, im = g.getImageData(0, 0, W, W), d = im.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / W, n = fbm3(u * 5 + seed, v * 5 - seed, seed, 3) * .5 + .5, f = SNX(u * 22 + seed, v * 22, seed * 2) * .5 + .5;
    const i = (y * W + x) * 4; d[i + 3] *= clamp((n - .3) * 2.6, 0, 1.35) * (.75 + .25 * f);
  }
  g.putImageData(im, 0, 0);
}
function patchMat(kind) {
  if (patchMats[kind]) return patchMats[kind];
  const t = ctex(256, 256, (g, W) => {
    const c = W / 2;
    const blot = (n, rgb, a0, a1, r0, r1, sp) => { for (let i = 0; i < n; i++) { const x = c + cg(sp), y = c + cg(sp), r = rand(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${rand(a0, a1)})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } };
    const specks = (n, rgb, a, r0, r1, sp) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${a * rand(.4, 1)})`; g.beginPath(); g.arc(c + cg(sp), c + cg(sp), rand(r0, r1), 0, 7); g.fill(); } };
    if (kind === 'dust') { blot(20, '206,188,152', .32, .55, 26, 66, 40); blot(8, '226,212,182', .3, .5, 16, 36, 34); specks(220, '176,156,122', .55, .6, 1.8, 48); }
    else if (kind === 'dirt') { blot(16, '126,98,66', .34, .58, 26, 64, 40); blot(8, '94,72,48', .32, .52, 14, 30, 34); specks(220, '88,68,46', .6, .6, 2, 48); }
    else if (kind === 'sand') {
      blot(14, '228,204,158', .42, .66, 28, 66, 38);
      for (let i = 0; i < 10; i++) { g.strokeStyle = `rgba(178,148,104,${rand(.12, .26)})`; g.lineWidth = rand(2, 4); const y = c + cg(34); g.beginPath(); g.moveTo(c - 70, y); g.bezierCurveTo(c - 25, y + rand(-12, 12), c + 25, y + rand(-12, 12), c + 70, y + rand(-8, 8)); g.stroke(); }
      g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(c, c, 30, c, c, 110); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, W, W);
    }
    else if (kind === 'salt') { blot(12, '250,248,242', .45, .7, 16, 48, 40); specks(360, '255,255,255', .9, .5, 2, 46); }
    else if (kind === 'oil') { blot(8, '14,12,10', .6, .85, 24, 58, 22); blot(4, '50,60,84', .2, .32, 40, 68, 16); }
    else if (kind === 'mud') { blot(14, '70,53,33', .55, .8, 26, 60, 32); blot(10, '40,30,19', .5, .72, 14, 30, 30); specks(120, '30,22,14', .7, 1, 3, 46); }
    else if (kind === 'puddle') { blot(5, '58,50,40', .72, .88, 40, 64, 18); blot(5, '30,27,23', .5, .7, 26, 48, 16); specks(60, '62,48,32', .7, 1, 4, 50); }
    else if (kind === 'trash') {
      blot(12, '56,46,34', .45, .65, 28, 58, 30);
      const cols = ['220,40,40', '40,90,200', '240,240,230', '30,150,60', '250,200,40', '200,80,170'];
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${cols[i % cols.length]},${rand(.55, .9)})`; g.save(); g.translate(c + cg(40), c + cg(40)); g.rotate(rand(0, 6)); g.fillRect(-rand(1, 4), -rand(1, 4), rand(2, 8), rand(2, 7)); g.restore(); }
    }
    else if (kind === 'paan') {
      for (let i = 0; i < 4; i++) {
        const x = c + cg(30), y = c + cg(30), r = rand(9, 20); g.fillStyle = `rgba(${['132,22,16', '112,18,14', '150,40,26'][i % 3]},${rand(.6, .82)})`; g.beginPath();
        for (let k = 0; k <= 18; k++) { const a = k / 18 * Math.PI * 2, rr = r * rand(.6, 1.25); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill();
        for (let d = 0; d < 16; d++) { g.beginPath(); g.arc(x + clamp(gauss() * r * 1.4, -60, 60), y + clamp(gauss() * r * 1.4, -60, 60), rand(1, 4), 0, 7); g.fill(); }
      }
    }
    else if (kind === 'tire') {
      for (const x of [74, 182]) for (let y = 8; y < W - 8; y += 7) { g.fillStyle = `rgba(18,16,14,${rand(.4, .62)})`; g.fillRect(x - 24 + rand(-2, 2), y, 48, 4); }
      g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, 0, W); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.2, '#000'); m.addColorStop(.8, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, W, W);
    }
  });
  if (kind === 'dust' || kind === 'dirt' || kind === 'sand') noiseMask(t.image, { dust: 2.3, dirt: 7.1, sand: 13.9 }[kind]), t.needsUpdate = true;
  return patchMats[kind] = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: kind === 'puddle' ? .06 : kind === 'oil' || kind === 'mud' ? .35 : 1, metalness: kind === 'puddle' ? .35 : 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
const PATCH_SIZE = { dirt: [2, 5], dust: [2, 5.5], sand: [2.5, 6], salt: [1.5, 4], oil: [.8, 2.2], mud: [1.4, 3.8], puddle: [1.2, 3.2], trash: [1.2, 2.8], paan: [.45, 1], tire: [1.4, 1.4] };
const grimeMats = {};
function grimeMat(op) {
  const k = String(op); if (grimeMats[k]) return grimeMats[k];
  const t = ctex(256, 128, (g, W, H) => {
    const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, 'rgba(44,34,22,.9)'); gr.addColorStop(.3, 'rgba(56,44,30,.66)'); gr.addColorStop(.62, 'rgba(66,54,38,.34)'); gr.addColorStop(1, 'rgba(70,58,42,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(36,27,18,${rand(.25, .7)})`; g.beginPath(); g.arc(rand(4, W - 4), H - Math.abs(gauss()) * 60, rand(.8, 3.5), 0, 7); g.fill(); }
    for (let i = 0; i < 26; i++) { const x = rand(0, W - 8), h = rand(30, 120), sg = g.createLinearGradient(0, H, 0, H - h); sg.addColorStop(0, 'rgba(40,32,22,.5)'); sg.addColorStop(1, 'rgba(40,32,22,0)'); g.fillStyle = sg; g.fillRect(x, H - h, rand(2, 7), h); }
  });
  t.wrapS = THREE.RepeatWrapping;
  return grimeMats[k] = new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
function gplane(w, h) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 2.5); return g; }
const heapMats = {};
function heapMat(kind) {
  if (heapMats[kind]) return heapMats[kind];
  const t = tex(256, (g, S) => {
    if (kind === 'sand') { g.fillStyle = '#d7c29c'; g.fillRect(0, 0, S, S); stains(g, S, 60, '245,240,228', .2, .5, 4, 16); stains(g, S, 40, '170,140,100', .15, .3, 6, 20); }
    else {
      g.fillStyle = '#4b3f31'; g.fillRect(0, 0, S, S); stains(g, S, 40, '30,24,18', .3, .5, 6, 22);
      const cols = ['#c83a2a', '#2f62b8', '#efefe6', '#2e8f48', '#e6c340', '#c45aa6', '#161616', '#8a6a44'];
      for (let i = 0; i < 260; i++) { g.fillStyle = cols[i % cols.length]; g.save(); g.translate(rand(0, S), rand(0, S)); g.rotate(rand(0, 6)); g.fillRect(-3, -3, rand(3, 14), rand(3, 10)); g.restore(); }
    }
    grain(g, S, 22);
  }, 1.4);
  return heapMats[kind] = new THREE.MeshStandardMaterial({ map: t, roughness: kind === 'sand' ? 1 : .8 });
}
const LITTER = {
  paper: { geo: () => new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial({ roughness: .9 }), cols: [0xf2efe6, 0xe6dcc6, 0xcfcac0, 0xd9d4c4, 0xf4e4b0] },
  bag: { geo: () => new THREE.IcosahedronGeometry(.5, 0), mat: new THREE.MeshStandardMaterial({ roughness: .45, flatShading: true }), cols: [0x2a5fb8, 0xd84b8a, 0xf2f2ee, 0x161616, 0x2f9a4a, 0xc23a2a, 0xe8c640, 0x7a3fae] },
  bottle: { geo: () => new THREE.CylinderGeometry(.5, .5, 1, 7), mat: new THREE.MeshStandardMaterial({ roughness: .25, metalness: .1 }), cols: [0xa9cfbf, 0x3b6e3a, 0x6b3b1e, 0x6d9ad0, 0xd8dee0] },
  can: { geo: () => new THREE.CylinderGeometry(.5, .5, 1, 8), mat: new THREE.MeshStandardMaterial({ roughness: .35, metalness: .7 }), cols: [0xc8282a, 0xbfc4c8, 0x2a6e3a, 0x1f3f8f, 0xe0b020] },
  brick: { geo: () => new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial({ roughness: .95 }), cols: [0x9a4a32, 0x8a3f2a, 0xa85a3e, 0x9a958c, 0x7d7a72] },
  card: { geo: () => new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial({ roughness: 1 }), cols: [0xa57c4f, 0x8e6a42, 0xb8936a, 0x9c8058] },
  leaf: { geo: () => new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial({ roughness: .8 }), cols: [0x6f7f2a, 0xa08a2a, 0x7a5a2a, 0xd8c050, 0x4f6a24] },
};
function litterPose(type, R, x, z, y0, o) {
  const r = (a, b) => a + R() * (b - a); let sx, sy, sz, rx = r(-.12, .12), rz = r(-.12, .12), y;
  if (type === 'paper') { sx = r(.08, .24); sy = .004; sz = r(.1, .3); y = .004; }
  else if (type === 'bag') { sx = r(.12, .3); sy = r(.05, .13); sz = r(.12, .28); y = sy * .32; rx = r(-.4, .4); rz = r(-.4, .4); }
  else if (type === 'bottle') { const k = r(.8, 1.25); sx = .065 * k; sy = .24 * k; sz = .065 * k; rz = Math.PI / 2 + r(-.08, .08); y = sx * .5; }
  else if (type === 'can') { sx = .066; sy = .12; sz = .066; if (R() < .7) { rz = Math.PI / 2; y = .033; } else y = .06; }
  else if (type === 'brick') { sx = r(.08, .22); sy = r(.045, .065); sz = r(.06, .1); y = sy * .5; }
  else if (type === 'card') { sx = r(.3, .8); sy = .012; sz = r(.25, .6); y = .006; }
  else { sx = r(.04, .1); sy = .003; sz = r(.06, .14); y = .003; }
  o.push({ x, y: y + y0 + .026, z, rx, ry: r(0, 6.283), rz, sx, sy, sz, c: pickR(R, LITTER[type].cols) });
}
function inSolid(x, z, pad = 0) {
  for (const b of solids) if (b.min.y < .25 && x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad) return b;
  return null;
}
function messUp(id) {
  const S = MESS[id]; if (!S) return;
  const R = seeded(S.seed), r = (a, b) => a + R() * (b - a), LIM = 36.3;
  // faces of everything standing on the ground, weighted by length, to drift rubbish against
  const faces = [], skip = { 'c-veh': 1, 'c-pole': 1, 'c-pump': 1, shell: 1, 'c-sign': 1 }, gm = grimeMat(S.grime);
  for (const b of solids) {
    if (b.min.y > .05 || skip[b.m]) continue;
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, H = b.max.y - b.min.y, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    if (Math.abs(cx) > 48 || Math.abs(cz) > 48 || (w < .3 && d < .3)) continue;
    const fs = [[b.min.x, b.max.z, b.max.x, b.max.z, 0, 1, w, 0], [b.min.x, b.min.z, b.max.x, b.min.z, 0, -1, w, Math.PI], [b.max.x, b.min.z, b.max.x, b.max.z, 1, 0, d, Math.PI / 2], [b.min.x, b.min.z, b.min.x, b.max.z, -1, 0, d, -Math.PI / 2]];
    for (const f of fs) {
      for (let k = 0; k < Math.ceil(f[6] / 2); k++) faces.push(f);
      // mud splashed up the foot of every wall
      if (H > .7 && b.m !== 'crate' && b.m !== 'c-drum' && f[6] > .25) { const h = Math.min(H, .8 + R() * .9); put(gplane(f[6], h), gm, (f[0] + f[2]) / 2 + f[4] * .012, h / 2, (f[1] + f[3]) / 2 + f[5] * .012, 0, f[7], 0); }
    }
  }
  const nearWall = () => { const f = faces[Math.floor(R() * faces.length)], t = R(), off = .04 + Math.pow(R(), 2.2) * 1.5; return [f[0] + (f[2] - f[0]) * t + f[4] * off, f[1] + (f[3] - f[1]) * t + f[5] * off]; };
  const spot = (bias, pad) => { for (let i = 0; i < 8; i++) { const [x, z] = faces.length && R() < bias ? nearWall() : [r(-LIM, LIM), r(-LIM, LIM)]; if (Math.abs(x) < LIM && Math.abs(z) < LIM && !inSolid(x, z, pad) && !baseY(x, z)) return [x, z]; } return null; };
  // stains on the ground
  let lay = 0;
  for (const kind in S.patches) {
    const m = patchMat(kind), [a, b] = PATCH_SIZE[kind];
    for (let i = 0; i < S.patches[kind]; i++) {
      const p = spot(kind === 'paan' || kind === 'trash' ? .7 : kind === 'puddle' || kind === 'mud' ? .35 : .15, -.3); if (!p) continue;
      const w = r(a, b), h = kind === 'tire' ? r(4, 8) : w * r(.7, 1.3);
      put(new THREE.PlaneGeometry(w, h), m, p[0], .032 + (lay++ % 60) * .00025, p[1], -Math.PI / 2, 0, r(0, 6.283)); // above the maps' own ground overlays
    }
  }
  // rubbish heaps, or drifted sand and salt in the yard, piled against walls with loose rubbish round them
  const items = {}; for (const t in LITTER) items[t] = [];
  const types = Object.keys(S.mix), wts = types.map(t => S.mix[t]), tot = wts.reduce((a, b) => a + b, 0);
  const pickType = () => { let u = R() * tot; for (let i = 0; i < types.length; i++) if ((u -= wts[i]) <= 0) return types[i]; return types[0]; };
  const hm = heapMat(S.heap);
  for (let i = 0; i < S.heaps; i++) {
    const p = spot(.92, .3); if (!p) continue;
    const rad = r(.7, 1.6), ht = r(.22, .45), sq = r(.7, 1.25), geo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) { const yy = pos.getY(k); pos.setXYZ(k, pos.getX(k) * rad * (1 + (R() - .5) * .25 * yy), yy * ht * (.8 + R() * .4), pos.getZ(k) * rad * sq); }
    geo.computeVertexNormals(); const ry = r(0, 6.283); put(geo, hm, p[0], -.02, p[1], 0, ry, 0);
    if (S.heap !== 'sand') for (let k = 0; k < 34; k++) {
      const a = r(0, 6.283), d = Math.sqrt(R()) * 1.25, lx = Math.cos(a) * d, lz = Math.sin(a) * d, u = Math.min(1, Math.hypot(lx, lz / sq)), yy = u < 1 ? ht * Math.sqrt(1 - u * u) * .9 : 0;
      const x = p[0] + lx * rad * Math.cos(ry) + lz * rad * Math.sin(ry), z = p[1] - lx * rad * Math.sin(ry) + lz * rad * Math.cos(ry);
      const t = pickType(); litterPose(t, R, x, z, Math.max(0, yy - .02), items[t]);
    }
  }
  // loose litter, clumped, mostly along walls
  let last = null;
  for (let i = 0; i < S.litter; i++) {
    let p = null;
    if (last && R() < .55) { const x = last[0] + r(-.7, .7), z = last[1] + r(-.7, .7); if (Math.abs(x) < LIM && Math.abs(z) < LIM && !inSolid(x, z, .05) && !baseY(x, z)) p = [x, z]; }
    if (!p) p = spot(.72, .05); if (!p) continue; last = p;
    const t = pickType(); litterPose(t, R, p[0], p[1], 0, items[t]);
  }
  for (const t in items) {
    const list = items[t]; if (!list.length) continue;
    const im = new THREE.InstancedMesh(LITTER[t].geo(), LITTER[t].mat, list.length); im.receiveShadow = true; im.frustumCulled = false;
    list.forEach((o, i) => { _mm.compose(_mp.set(o.x, o.y, o.z), _mq.setFromEuler(_e4.set(o.rx, o.ry, o.rz)), _sv.set(o.sx, o.sy, o.sz)); im.setMatrixAt(i, _mm); im.setColorAt(i, _tc.setHex(o.c)); });
    level.add(im);
  }
  posterUp(id);
  setAir(id);
}

export { inSolid, messUp };
