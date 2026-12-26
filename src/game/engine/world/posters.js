import './dustDevils.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss, irand, rand } from '../core/util.js';
import { put, seeded, solids } from '../levels/builder.js';
import { BNF, ctex, fontReady } from './dhakaTextures.js';
import { _tc, chunks, spawnBit } from '../physics/debris.js';
import { _dv } from '../fx/hangingDebris.js';
import { inSolid } from './grime.js';

/* ---- posters glued over every wall, in rows of the same sheet and in torn, layered collages ---- */
const PW = 256, PH = 408, LW = 1024, LH = 200, LY = 1232;
function ptxt(g, t, x, y, size, col, wt = 700, al = 'center', maxW) { g.font = `${wt} ${size}px ${BNF}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; maxW ? g.fillText(t, x, y, maxW) : g.fillText(t, x, y); }
function bust(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y - s * .55, s * .3, 0, 7); g.fill();
  g.beginPath(); g.moveTo(x - s * .72, y + s * .6); g.quadraticCurveTo(x - s * .66, y - s * .14, x, y - s * .2); g.quadraticCurveTo(x + s * .66, y - s * .14, x + s * .72, y + s * .6); g.closePath(); g.fill();
}
function burstStar(g, x, y, r0, r1, n, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.283, r = i % 2 ? r0 : r1; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }
function umbrella(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, s, Math.PI, 0); for (let i = 4; i >= 0; i--) g.quadraticCurveTo(x - s + (i + .5) * s * .4, y - s * .14, x - s + i * s * .4, y); g.fill();
  g.strokeStyle = col; g.lineWidth = s * .1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s * .9); g.arc(x - s * .18, y + s * .9, s * .18, 0, Math.PI); g.stroke();
}
const PD = [
  { col: 0xf3efe4, draw(g, W, H) { // to-let
    g.fillStyle = '#f3efe4'; g.fillRect(0, 0, W, H);
    ptxt(g, 'ভাড়া হবে', W / 2, 66, 58, '#c4161c'); g.fillStyle = '#c4161c'; g.fillRect(28, 104, W - 56, 5);
    ['২ রুম · ১ বাথ · ১ বারান্দা', 'ছোট পরিবার / চাকুরিজীবী', 'গ্যাস ও পানি ২৪ ঘণ্টা', 'জানুয়ারি মাস থেকে'].forEach((t, i) => ptxt(g, t, W / 2, 146 + i * 38, 20, '#1b1b1b', 600, 'center', W - 26));
    ptxt(g, 'যোগাযোগ', W / 2, 318, 24, '#c4161c'); ptxt(g, '০১৭০০-০০০০০০', W / 2, 356, 30, '#111');
  } },
  { col: 0x17803d, draw(g, W, H) { // election
    g.fillStyle = '#17803d'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, 60); ptxt(g, 'ভোট দিন', W / 2, 32, 40, '#c8102e');
    g.fillStyle = '#e9e3d0'; g.fillRect(52, 74, 152, 148); g.save(); g.beginPath(); g.rect(52, 74, 152, 148); g.clip(); bust(g, 128, 190, 118, '#3b3127'); g.restore();
    g.strokeStyle = '#ffe14a'; g.lineWidth = 4; g.strokeRect(52, 74, 152, 148);
    ptxt(g, 'আলহাজ্ব কালু মিয়া', W / 2, 246, 27, '#fff', 700, 'center', W - 22);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, 302, 34, 0, 7); g.fill(); umbrella(g, W / 2, 302, 24, '#17803d');
    ptxt(g, 'ছাতা মার্কায়', W / 2, 354, 26, '#ffe14a');
    g.fillStyle = '#c8102e'; g.fillRect(0, H - 34, W, 34); ptxt(g, 'ওয়ার্ড কাউন্সিলর পদপ্রার্থী', W / 2, H - 17, 18, '#fff', 600, 'center', W - 14);
  } },
  { col: 0x8a1a10, draw(g, W, H) { // cinema
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f05a1a'); gr.addColorStop(.45, '#8a1a10'); gr.addColorStop(1, '#140606'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,220,120,.25)'; g.beginPath(); g.arc(W / 2, 120, 90, 0, 7); g.fill();
    bust(g, 86, 250, 130, '#0b0505'); bust(g, 176, 236, 150, '#1a0808'); g.fillStyle = '#0b0505'; g.fillRect(176, 214, 76, 10); g.fillRect(228, 214, 8, 22);
    g.save(); g.lineWidth = 6; g.strokeStyle = '#3a0a00'; g.font = `700 56px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('রক্তের দাগ', W / 2, 318, W - 16); g.restore();
    ptxt(g, 'রক্তের দাগ', W / 2, 318, 56, '#ffd23a', 700, 'center', W - 16);
    burstStar(g, 200, 56, 26, 44, 10, '#ffe14a'); ptxt(g, 'আসিতেছে!', 200, 56, 17, '#c4161c');
    ptxt(g, 'সকল প্রেক্ষাগৃহে', W / 2, H - 26, 20, '#f2e8d0', 600);
  } },
  { col: 0x1f4fa8, draw(g, W, H) { // coaching
    g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f4fa8'; g.fillRect(0, 0, W, 86);
    ptxt(g, 'মেধা কোচিং', W / 2, 44, 42, '#fff');
    ptxt(g, 'এসএসসি · এইচএসসি', W / 2, 118, 26, '#1f4fa8');
    g.fillStyle = '#d4202a'; g.beginPath(); g.moveTo(0, 150); g.lineTo(W, 150); g.lineTo(W - 18, 176); g.lineTo(W, 202); g.lineTo(0, 202); g.lineTo(18, 176); g.fill();
    ptxt(g, 'ভর্তি চলিতেছে!', W / 2, 176, 30, '#fff');
    ['গণিত · ইংরেজি · বিজ্ঞান', 'অভিজ্ঞ শিক্ষকমণ্ডলী', 'সাপ্তাহিক পরীক্ষা'].forEach((t, i) => { g.fillStyle = '#1f4fa8'; g.beginPath(); g.arc(30, 236 + i * 36, 5, 0, 7); g.fill(); ptxt(g, t, 44, 236 + i * 36, 19, '#222', 600, 'left', W - 56); });
    g.fillStyle = '#1f4fa8'; g.fillRect(0, H - 44, W, 44); ptxt(g, '০১৮০০-০০০০০০', W / 2, H - 22, 24, '#fff');
  } },
  { col: 0xf2d02a, draw(g, W, H) { // herbal
    g.fillStyle = '#f2d02a'; g.fillRect(0, 0, W, H);
    ptxt(g, 'হারবাল', W / 2, 52, 50, '#c4161c'); ptxt(g, 'চিকিৎসা', W / 2, 108, 50, '#c4161c');
    ['বাত · ব্যথা · গ্যাস্ট্রিক', 'পুরাতন আমাশয়', 'সব রোগের চিকিৎসা'].forEach((t, i) => ptxt(g, t, W / 2, 168 + i * 34, 21, '#111', 700, 'center', W - 20));
    burstStar(g, W / 2, 304, 42, 58, 14, '#c4161c'); ptxt(g, '১০০%', W / 2, 294, 28, '#fff'); ptxt(g, 'গ্যারান্টি', W / 2, 322, 17, '#fff');
    ptxt(g, 'প্রতি শুক্রবার বিকালে', W / 2, H - 22, 17, '#111', 600);
  } },
  { col: 0xf6f6f2, draw(g, W, H) { // lost
    g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, W, H); ptxt(g, 'হারানো বিজ্ঞপ্তি', W / 2, 40, 34, '#111', 700, 'center', W - 16);
    g.fillStyle = '#b9b6ae'; g.fillRect(70, 72, 116, 132); g.save(); g.beginPath(); g.rect(70, 72, 116, 132); g.clip(); bust(g, 128, 176, 96, '#4a4640'); g.restore();
    ['নাম: রফিক, বয়স ১২ বছর', 'গায়ের রং শ্যামলা', 'পরনে নীল জামা ছিল'].forEach((t, i) => ptxt(g, t, W / 2, 232 + i * 30, 18, '#222', 600, 'center', W - 20));
    ptxt(g, 'সন্ধান দিলে', W / 2, 336, 22, '#c4161c'); ptxt(g, 'পুরস্কৃত করা হবে', W / 2, 366, 22, '#c4161c');
  } },
  { col: 0x2a0d3e, draw(g, W, H) { // concert
    g.fillStyle = '#16061f'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { g.strokeStyle = `hsla(${280 + i * 12},90%,60%,.35)`; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H * .55); g.lineTo(i * 32, 0); g.stroke(); }
    g.save(); g.translate(W / 2, 228); g.rotate(-.5); g.fillStyle = '#ff3fa4'; g.beginPath(); g.ellipse(0, 30, 40, 34, 0, 0, 7); g.ellipse(0, -14, 30, 26, 0, 0, 7); g.fill(); g.fillStyle = '#16061f'; g.beginPath(); g.arc(0, 8, 9, 0, 7); g.fill(); g.fillStyle = '#ff3fa4'; g.fillRect(-5, -120, 10, 100); g.restore();
    g.save(); g.shadowColor = '#3ff0ff'; g.shadowBlur = 14; ptxt(g, 'ব্যান্ড শো', W / 2, 62, 50, '#bff8ff'); g.restore();
    ptxt(g, 'রক কনসার্ট', W / 2, 112, 26, '#ff8fd0');
    ptxt(g, '১৫ ডিসেম্বর · সন্ধ্যা ৭টা', W / 2, H - 56, 19, '#fff', 600, 'center', W - 16); ptxt(g, 'টিকিট ২০০ টাকা', W / 2, H - 24, 20, '#ffe14a');
  } },
  { col: 0xe8dcc0, draw(g, W, H) { // wanted
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, W, H); g.strokeStyle = '#3a2a1a'; g.lineWidth = 5; g.strokeRect(10, 10, W - 20, H - 20);
    ptxt(g, 'ধরিয়ে দিন', W / 2, 52, 46, '#b0151b');
    g.fillStyle = '#9d9585'; g.fillRect(62, 88, 132, 140); g.save(); g.beginPath(); g.rect(62, 88, 132, 140); g.clip(); bust(g, 128, 196, 110, '#2a2520'); g.fillStyle = '#7d1d16'; g.fillRect(96, 128, 64, 22); g.fillStyle = '#efe6d0'; g.fillRect(108, 118, 12, 4); g.fillRect(136, 118, 12, 4); g.restore();
    ptxt(g, 'দুর্ধর্ষ সন্ত্রাসী', W / 2, 254, 26, '#111');
    ptxt(g, 'পুরস্কার', W / 2, 296, 24, '#3a2a1a'); ptxt(g, '৫,০০,০০০ টাকা', W / 2, 334, 32, '#b0151b');
    ptxt(g, 'নিকটস্থ থানায় খবর দিন', W / 2, H - 34, 17, '#3a2a1a', 600, 'center', W - 28);
  } },
  { col: 0xffffff, draw(g, W, H) { // job
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    ptxt(g, 'জরুরি ভিত্তিতে', W / 2, 46, 30, '#c4161c'); ptxt(g, 'লোক নিয়োগ', W / 2, 94, 46, '#111');
    g.fillStyle = '#111'; g.fillRect(30, 128, W - 60, 3);
    ['সিকিউরিটি গার্ড — ১০ জন', 'অফিস সহকারী — ৫ জন', 'ড্রাইভার — ২ জন', 'থাকা খাওয়া ফ্রি'].forEach((t, i) => ptxt(g, t, W / 2, 166 + i * 36, 20, '#222', 600, 'center', W - 24));
    ptxt(g, 'বেতন আলোচনা সাপেক্ষে', W / 2, 330, 21, '#c4161c', 700, 'center', W - 20); ptxt(g, '০১৯০০-০০০০০০', W / 2, 370, 26, '#111');
  } },
  { col: 0x111111, draw(g, W, H) { // gym
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H); g.fillStyle = '#d4202a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 90); g.lineTo(0, 130); g.fill();
    ptxt(g, 'বডি ফিট', W / 2, 46, 48, '#fff'); ptxt(g, 'জিম', W / 2, 96, 34, '#111');
    g.fillStyle = '#d8d8d8'; g.fillRect(48, 206, 160, 10); for (const s of [-1, 1]) { g.fillRect(W / 2 + s * 70 - 9, 176, 18, 70); g.fillRect(W / 2 + s * 90 - 7, 186, 14, 50); }
    ['আধুনিক যন্ত্রপাতি', 'অভিজ্ঞ ট্রেইনার'].forEach((t, i) => ptxt(g, t, W / 2, 284 + i * 32, 20, '#eee', 600));
    ptxt(g, 'মাসিক ফি ৫০০ টাকা', W / 2, H - 30, 22, '#ffd23a', 700, 'center', W - 20);
  } },
  { col: 0xfdfcf4, draw(g, W, H) { // tuition, with tear-off phone strips
    g.fillStyle = '#fdfcf4'; g.fillRect(0, 0, W, H); for (let y = 30; y < H - 110; y += 22) { g.fillStyle = 'rgba(80,120,200,.25)'; g.fillRect(0, y, W, 1); }
    g.fillStyle = 'rgba(200,60,60,.35)'; g.fillRect(24, 0, 1.5, H - 100);
    ptxt(g, 'টিউশনি', W / 2, 50, 44, '#1d2f8a'); ptxt(g, 'করাতে চাই', W / 2, 100, 32, '#1d2f8a');
    ['বিশ্ববিদ্যালয়ের ছাত্র', '৬ষ্ঠ - ১০ম শ্রেণি', 'বাসায় গিয়ে পড়াই'].forEach((t, i) => ptxt(g, t, W / 2, 150 + i * 34, 19, '#1d2f8a', 600, 'center', W - 30));
    for (let i = 0; i < 8; i++) { if (i === 2 || i === 5) continue; const x = 6 + i * 31; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(x, H - 100, 29, 98); g.save(); g.translate(x + 15, H - 51); g.rotate(-Math.PI / 2); ptxt(g, '০১৬০০০০০০', 0, 0, 12, '#1d2f8a', 600); g.restore(); }
  } },
  { col: 0xf07c1c, draw(g, W, H) { // phone repair
    g.fillStyle = '#f07c1c'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 96, W, 6);
    ptxt(g, 'মোবাইল', W / 2, 40, 44, '#fff'); ptxt(g, 'সার্ভিসিং', W / 2, 82, 30, '#111');
    g.fillStyle = '#222'; g.beginPath(); g.roundRect(88, 124, 80, 140, 12); g.fill(); g.fillStyle = '#7fd0ff'; g.fillRect(96, 138, 64, 104); g.fillStyle = '#555'; g.beginPath(); g.arc(W / 2, 254, 5, 0, 7); g.fill();
    ['সকল প্রকার মোবাইল মেরামত', 'স্ক্রিন পরিবর্তন ৩০ মিনিটে'].forEach((t, i) => ptxt(g, t, W / 2, 298 + i * 32, 18, '#111', 700, 'center', W - 18));
    ptxt(g, 'নতুন বাজার, দোকান ১২', W / 2, H - 22, 17, '#fff', 600);
  } },
];
const PAINT = [['এখানে পোস্টার লাগানো নিষেধ', '#c4161c'], ['এখানে ময়লা ফেলিবেন না', '#141414'], [null, null], ['ছাতা মার্কায় ভোট দিন', '#1d3f8a']];
function ragged(g, x, y, w, h, j) {
  g.beginPath(); const e = (a, b, n, f) => { for (let i = 0; i <= n; i++) f(a + (b - a) * i / n, rand(0, j)); };
  e(x, x + w, 12, (u, d) => g.lineTo(u, y + d)); e(y, y + h, 16, (u, d) => g.lineTo(x + w - d, u)); e(x + w, x, 12, (u, d) => g.lineTo(u, y + h - d)); e(y + h, y, 16, (u, d) => g.lineTo(x + d, u)); g.closePath();
}
function weather(g, x, y, w, h) {
  for (let i = 0; i < 7; i++) { const sx = x + rand(0, w), sl = rand(30, h * .7), sy = y + rand(0, h * .4), gr = g.createLinearGradient(0, sy, 0, sy + sl); gr.addColorStop(0, 'rgba(70,56,36,.2)'); gr.addColorStop(1, 'rgba(70,56,36,0)'); g.fillStyle = gr; g.fillRect(sx, sy, rand(3, 10), sl); }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y + h * .5, w, 2); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, y + h * .5 + 2, w, 2);
  for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},.08)`; g.lineWidth = rand(2, 5); g.beginPath(); const a = rand(0, 6); g.moveTo(x + rand(0, w), y + rand(0, h)); g.lineTo(x + rand(0, w), y + rand(0, h)); g.stroke(); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,48,30,${rand(.05, .2)})`; g.fillRect(x + rand(0, w), y + rand(0, h), rand(1, 3), rand(1, 3)); }
}
function tearBite(g, x, y, w, h) {
  // a ragged bite out of one corner or the top: sometimes bare wall, sometimes an older sheet beneath
  const corner = irand(0, 4), pts = [];
  const A = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  let p0, p1, out;
  if (corner < 4) { const c = A[corner], cx = corner === 1 || corner === 2 ? -1 : 1, cy = corner >= 2 ? -1 : 1, a = rand(.35, .8) * w, b = rand(.25, .6) * h; p0 = [c[0] + cx * a, c[1]]; p1 = [c[0], c[1] + cy * b]; out = [[c[0] - cx * 8, c[1] - cy * 8]]; }
  else { const b = rand(.2, .45) * h; p0 = [x + w + 8, y + b * rand(.7, 1.3)]; p1 = [x - 8, y + b]; out = [[x - 8, y - 8], [x + w + 8, y - 8]]; }
  for (let i = 0; i <= 18; i++) { const t = i / 18, px = p0[0] + (p1[0] - p0[0]) * t, py = p0[1] + (p1[1] - p0[1]) * t, nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0], L = Math.hypot(nx, ny) || 1, j = (Math.random() - .5) * 18 + Math.sin(t * 9) * 4; pts.push([px + nx / L * j, py + ny / L * j]); }
  const path = () => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); if (corner < 4) g.lineTo(...out[0]); else { g.lineTo(...out[0]); g.lineTo(...out[1]); } g.closePath(); };
  g.save(); g.globalCompositeOperation = 'destination-out'; path(); g.fill(); g.restore();
  g.save(); path(); g.clip(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(250,248,240,.95)'; g.lineWidth = 7; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); g.stroke(); g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(250,248,240,.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); g.stroke(); g.restore();
  if (Math.random() < .55) { // the layer underneath
    g.save(); path(); g.clip(); g.beginPath(); g.rect(x + 3, y + 3, w - 6, h - 6); g.clip(); g.globalCompositeOperation = 'destination-over';
    const old = ['#d9cdb0', '#c9a7a0', '#a9bccf', '#d8d06a', '#c8d6c0'][irand(0, 4)]; g.fillStyle = old; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(40,30,20,.35)'; for (let i = 0; i < 14; i++) g.fillRect(x + rand(0, w * .8), y + rand(0, h), rand(20, 70), rand(3, 8)); g.restore();
  }
}
let posterCache = null;
function posterMats() {
  // once the Bangla font arrives the posters are painted again; the old sheet is dropped rather than disposed, because
  // disposing it under materials the renderer has already compiled leaves a dead texture binding and blacks out the frame
  if (posterCache && !posterCache.font && fontReady()) posterCache = null;
  if (posterCache) return posterCache;
  const tx = ctex(2048, 2048, (g) => {
    const pc = document.createElement('canvas'); pc.width = PW; pc.height = PH; const pg = pc.getContext('2d');
    for (let k = 0; k < 24; k++) {
      const d = PD[k % 12], x = (k % 8) * PW, y = Math.floor(k / 8) * PH;
      pg.clearRect(0, 0, PW, PH); d.draw(pg, PW, PH); weather(pg, 0, 0, PW, PH);
      g.save(); ragged(g, x + 4, y + 4, PW - 8, PH - 8, 3); g.clip(); g.drawImage(pc, x, y); g.restore();
      if (k >= 12) { tearBite(g, x + 4, y + 4, PW - 8, PH - 8); if (Math.random() < .5) tearBite(g, x + 4, y + 4, PW - 8, PH - 8); }
    }
    for (let j = 0; j < 4; j++) {
      const x = (j % 2) * LW, y = LY + Math.floor(j / 2) * LH, [t, col] = PAINT[j];
      if (t) { // painted straight onto the wall, with drips
        g.save(); g.globalAlpha = .9; ptxt(g, t, x + LW / 2, y + LH * .44, 92, col, 700, 'center', LW - 60);
        const row = g.getImageData(x, y + Math.round(LH * .44 + 30), LW, 1).data;
        g.fillStyle = col; for (let i = 0; i < 40; i++) { const dx = irand(30, LW - 30); if (row[dx * 4 + 3] < 120) continue; const len = rand(10, 60); g.fillRect(x + dx - 1.5, y + LH * .44 + 30, 3, len); g.beginPath(); g.arc(x + dx, y + LH * .44 + 30 + len, 3, 0, 7); g.fill(); }
        g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rand(.2, .7)})`; g.fillRect(x + rand(0, LW), y + rand(0, LH), rand(1, 4), rand(1, 4)); }
        g.restore();
      } else { // a long printed cinema banner
        g.save(); ragged(g, x + 6, y + 6, LW - 12, LH - 12, 3); g.clip();
        const gr = g.createLinearGradient(x, 0, x + LW, 0); gr.addColorStop(0, '#ffd23a'); gr.addColorStop(.5, '#f05a1a'); gr.addColorStop(1, '#8a1a10'); g.fillStyle = gr; g.fillRect(x, y, LW, LH);
        bust(g, x + 860, y + 170, 150, '#1a0808'); bust(g, x + 760, y + 180, 120, '#2a0d08');
        g.lineWidth = 8; g.strokeStyle = '#3a0a00'; g.font = `700 104px ${BNF}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.strokeText('রক্তের দাগ', x + 40, y + 92);
        ptxt(g, 'রক্তের দাগ', x + 40, y + 92, 104, '#fff3c0', 700, 'left'); ptxt(g, 'আসিতেছে! সকল প্রেক্ষাগৃহে', x + 44, y + 168, 34, '#2a0808', 700, 'left');
        weather(g, x, y, LW, LH); g.restore(); tearBite(g, x + 6, y + 6, LW - 12, LH - 12);
      }
    }
  });
  const mk = c => new THREE.MeshStandardMaterial({ map: tx, color: c, alphaTest: .45, roughness: .88, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return posterCache = { tex: tx, font: fontReady(), m: [mk(0xffffff), mk(0xe2d8c0), mk(0xb5aa92)] };
}
function cellGeo(k, w, h, land) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, S = 2048;
  const x = land ? (k % 2) * LW : (k % 8) * PW, y = land ? LY + Math.floor(k / 2) * LH : Math.floor(k / 8) * PH, cw = land ? LW : PW, ch = land ? LH : PH;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * cw) / S, 1 - (y + (1 - uv.getY(i)) * ch) / S);
  return g;
}
const PST = { train: { dens: 0, paint: 0, seed: 1 }, bomb: { dens: 0, paint: 0, seed: 1 }, tutorial: { dens: .12, paint: .2, seed: 3 }, yard: { dens: .35, paint: .3, seed: 5 }, slum: { dens: 1, paint: .45, seed: 9 }, street: { dens: 1.2, paint: .4, seed: 13 }, station: { dens: .9, paint: .35, seed: 17 }, roof: { dens: .5, paint: .4, seed: 21 }, depot: { dens: .4, paint: .3, seed: 25 }, gulshan: { dens: .25, paint: .15, seed: 29 }, shahbag: { dens: .7, paint: .45, seed: 31 }, church: { dens: 0, paint: 0, seed: 1 }, mosque: { dens: 0, paint: 0, seed: 1 }, pagoda: { dens: 0, paint: 0, seed: 1 }, dhakeshwari: { dens: 0, paint: 0, seed: 1 } };
const posterBy = new Map();
function posterUp(id) {
  posterBy.clear();
  const S = PST[id] || PST.yard, R = seeded(S.seed), r = (a, b) => a + R() * (b - a), M = posterMats(), PA = PW / PH;
  const free = (x, z) => Math.abs(x) < 36.8 && Math.abs(z) < 36.8 && !inSolid(x, z, 0);
  const tint = () => M.m[R() < .45 ? 0 : R() < .65 ? 1 : 2];
  for (const b of solids) {
    if (b.min.y > .05 || b.veh || b.ghost || !(b.m === 'wall' || b.m === 'c-tin' || b.m === 'barrier')) continue;
    const H = b.max.y - b.min.y; if (H < 1.7) continue;
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    const fs = [[b.min.x, b.max.z, b.max.x, b.max.z, 0, 1, w, 0], [b.min.x, b.min.z, b.max.x, b.min.z, 0, -1, w, Math.PI], [b.max.x, b.min.z, b.max.x, b.max.z, 1, 0, d, Math.PI / 2], [b.min.x, b.min.z, b.min.x, b.max.z, -1, 0, d, -Math.PI / 2]];
    for (const f of fs) {
      const len = f[6]; if (len < 1.3) continue;
      const along = (t, o) => [f[0] + (f[2] - f[0]) * t / len + f[4] * o, f[1] + (f[3] - f[1]) * t / len + f[5] * o];
      const list = [];
      const stick = (k, t, y, pw, ph, lay, land) => {
        if (t - pw / 2 < .05 || t + pw / 2 > len - .05 || y + ph / 2 > H - .05) return;
        const [ox, oz] = along(t, .25); if (!free(ox, oz)) return;
        const off = (land ? .004 : .006) + lay * .0013, [x, z] = along(t, off);
        put(cellGeo(k, pw, ph, land), land ? M.m[0] : tint(), x, y, z, 0, f[7], land ? r(-.015, .015) : r(-.05, .05));
        list.push({ c: V(x, y, z), n: V(f[4], 0, f[5]), u: V((f[2] - f[0]) / len, 0, (f[3] - f[1]) / len), w: pw, h: ph, col: land ? (PAINT[k][1] ? new THREE.Color(PAINT[k][1]) : new THREE.Color(0xf05a1a)) : new THREE.Color(PD[k % 12].col) });
      };
      // stencilled warnings and wall writing, low down
      if (len > 3.2 && R() < S.paint * Math.min(1, len / 6)) { const k = irand(0, 3), pw = Math.min(len - .4, r(2.2, 3.4)); if (k !== 2) stick(k, r(pw / 2 + .1, len - pw / 2 - .1), r(.55, .95), pw, pw * LH / LW, 0, true); else stick(k, r(pw / 2 + .1, len - pw / 2 - .1), r(1.9, 2.3), pw, pw * LH / LW, 3, true); }
      let n = Math.floor(len / 3.4 * S.dens + R());
      while (n-- > 0) {
        const kind = R(), t0 = r(.4, len - .4), y0 = r(1.25, 1.75), pw = r(.4, .52), ph = pw / PA;
        if (kind < .55) { // a row of the same sheet, slapped up edge to edge
          const k = irand(0, 11), cnt = irand(2, 6), gap = r(-.03, .03), x0 = t0 - (cnt - 1) * (pw + gap) / 2;
          for (let i = 0; i < cnt; i++) stick(R() < .3 ? k + 12 : k, x0 + i * (pw + gap) + r(-.02, .02), y0 + r(-.03, .03), pw, ph, i % 3, false);
          if (R() < .35) for (let i = 0; i < cnt; i++) stick(R() < .3 ? k + 12 : k, x0 + i * (pw + gap) + r(-.02, .02), y0 - ph - r(.01, .04), pw, ph, i % 3, false);
        } else if (kind < .85) { // a collage pasted over and over
          const cnt = irand(4, 9);
          for (let i = 0; i < cnt; i++) stick(irand(0, 23), t0 + r(-.9, .9), y0 + r(-.35, .35), pw * r(.85, 1.1), ph * r(.85, 1.1), i, false);
        } else stick(irand(0, 23), t0, y0 + r(-.2, .2), pw, ph, 0, false);
      }
      if (list.length) posterBy.set(b, (posterBy.get(b) || []).concat(list));
    }
  }
}
// a bullet through a poster: confetti of paper in the slow-motion debris, and a smaller hole
const _pd = V();
function posterHit(hit, dir, pw) {
  const L = hit.box && hit.box !== 'floor' && posterBy.get(hit.box); if (!L) return false;
  for (const ps of L) {
    _pd.subVectors(hit.p, ps.c); if (Math.abs(_pd.dot(ps.n)) > .06 || Math.abs(_pd.dot(ps.u)) > ps.w / 2 || Math.abs(_pd.y) > ps.h / 2) continue;
    const n = Math.min(22, Math.round(8 + pw * 6));
    for (let i = 0; i < n; i++) {
      _dv.copy(ps.n).multiplyScalar(rand(.8, 3)).add(V(gauss() * 1.4, rand(.2, 1.8), gauss() * 1.4)); const s = rand(.012, .04);
      spawnBit(chunks, hit.p, _dv, s, .0025, s * rand(.6, 1.4), _tc.copy(i % 3 ? ps.col : _tc.set(0xf4f0e4)).multiplyScalar(rand(.85, 1.1)), rand(3, 6), hit.box);
    }
    return true;
  }
  return false;
}

export { posterBy, posterCache, posterHit, posterUp };
