import './sky.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { rand } from '../core/util.js';

/* ---------------- textures ---------------- */
function tex(size, draw, tile) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = 8; return t;
}
function grain(g, s, amt) {
  const im = g.getImageData(0, 0, s, s), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
function stains(g, s, n, rgb, a0, a1, r0, r1) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${rand(a0, a1)})`; g.beginPath(); g.arc(rand(0, s), rand(0, s), rand(r0, r1), 0, 7); g.fill(); }
}
const containerTex = col => tex(256, (g, s) => {
  g.fillStyle = col; g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(.5, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = gr; g.fillRect(x, 0, 16, s);
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,36,14,${rand(.06, .22)})`; g.fillRect(rand(0, s), rand(0, s), rand(2, 9), rand(10, 70)); }
  grain(g, s, 14);
}, 2.6);
const T = {
  floor: tex(512, (g, s) => {
    g.fillStyle = '#bdb19c'; g.fillRect(0, 0, s, s);
    stains(g, s, 50, '110,92,66', .03, .09, 20, 100);
    g.strokeStyle = 'rgba(70,58,44,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
    g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.lineWidth = 1.5; g.stroke();
    grain(g, s, 24);
  }, 7),
  wall: tex(512, (g, s) => {
    g.fillStyle = '#b8ab95'; g.fillRect(0, 0, s, s);
    const bh = s / 8, bw = s / 4;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const x = c * bw + (r % 2) * bw / 2;
      g.fillStyle = `hsl(36,${rand(12, 22)}%,${rand(70, 80)}%)`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
    }
    stains(g, s, 20, '120,96,70', .04, .1, 10, 60); grain(g, s, 18);
  }, 3.2),
  crate: tex(256, (g, s) => {
    g.fillStyle = '#7d5b38'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += s / 6) { g.fillStyle = `hsl(30,${rand(36, 46)}%,${rand(36, 44)}%)`; g.fillRect(0, y + 2, s, s / 6 - 4); }
    g.strokeStyle = '#5a3f25'; g.lineWidth = s * .1; g.strokeRect(0, 0, s, s);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(s, s); g.stroke(); grain(g, s, 22);
  }, 1.2),
  barrier: tex(256, (g, s) => {
    g.fillStyle = '#a9a7a0'; g.fillRect(0, 0, s, s);
    stains(g, s, 30, '80,76,70', .05, .12, 5, 40);
    for (let x = -s; x < s * 2; x += 48) { g.fillStyle = '#e3b23c'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x + 24 - 40, 40); g.lineTo(x - 40, 40); g.fill(); }
    g.fillStyle = '#2b2b2b'; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, s, 40); g.globalCompositeOperation = 'source-over';
    grain(g, s, 20);
  }, 2),
  roof: tex(256, (g, s) => {
    g.fillStyle = '#7d8584'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 4, s); }
    stains(g, s, 20, '120,70,40', .05, .15, 5, 30); grain(g, s, 16);
  }, 3),
  sand: tex(256, (g, s) => { g.fillStyle = '#cbb58f'; g.fillRect(0, 0, s, s); stains(g, s, 40, '150,120,80', .05, .12, 10, 60); grain(g, s, 30); }, 12),
};
const hole = tex(64, (g, s) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(15,12,10,1)'); r.addColorStop(.35, 'rgba(30,24,18,.85)'); r.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
hole.repeat.set(1, 1);
const flashTex = tex(128, (g, s) => {
  g.translate(64, 64);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.25, 'rgba(255,190,90,.9)'); r.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = r; for (let i = 0; i < 7; i++) { g.rotate(Math.PI * 2 / 7); g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -62 * rand(.6, 1)); g.lineTo(9, 0); g.fill(); }
  g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill();
}, 1);
flashTex.repeat.set(1, 1);

const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .92, metalness: 0, ...o });
const MAT = {
  wall: std(T.wall), floor: std(T.floor), crate: std(T.crate), barrier: std(T.barrier),
  roof: std(T.roof, { roughness: .7, metalness: .3 }), sand: std(T.sand),
  c1: std(containerTex('#a54a2b'), { roughness: .75, metalness: .25 }),
  c2: std(containerTex('#2d6a6c'), { roughness: .75, metalness: .25 }),
  c3: std(containerTex('#3a5079'), { roughness: .75, metalness: .25 }),
  c4: std(containerTex('#c9a23c'), { roughness: .75, metalness: .25 }),
};

function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  return g;
}

export { MAT, T, boxGeo, containerTex, flashTex, grain, stains, std, tex };
