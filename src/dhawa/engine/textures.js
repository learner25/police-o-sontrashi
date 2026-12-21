// Procedural canvas textures: weathered facades, shop fronts, Bangla signboards, asphalt,
// decals and particle sprites. Everything is drawn at load, so the game ships no image files.
import * as THREE from 'three-r187/webgpu';
import { rng } from './util.js';

const r = rng(1971);
const BN = '"Hind Siliguri", "Noto Sans Bengali", "Tiro Bangla", sans-serif';
const BN_DISPLAY = '"Galada", "Hind Siliguri", "Noto Sans Bengali", sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// sprinkle soft blotches for grime
function grime(g, w, h, n, col, aMax, sMin, sMax) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = sMin + r() * (sMax - sMin);
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, `rgba(${col},${(r() * aMax).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}

// rain streaks running down from window sills
function streaks(g, x0, x1, y, h, a) {
  for (let x = x0; x < x1; x += 2 + r() * 5) {
    const len = h * (0.3 + r() * 0.7);
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(40,34,26,${a * (0.4 + r() * 0.6)})`);
    gr.addColorStop(1, 'rgba(40,34,26,0)');
    g.fillStyle = gr; g.fillRect(x, y, 1 + r() * 3, len);
  }
}

// height canvas (grey) -> tangent-space normal map
function normalFrom(hc, strength = 2.5) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [nc, ng] = canvas(w, h);
  const out = ng.createImageData(w, h), d = out.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y - 1) - H(x, y + 1)) * strength;
    const l = Math.hypot(dx, dy, 1), o = (y * w + x) * 4;
    d[o] = (dx / l * 0.5 + 0.5) * 255; d[o + 1] = (-dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  ng.putImageData(out, 0, 0);
  return tex(nc, { srgb: false });
}

// ───────── facades: one window bay of one floor, 3.2 m × 3.2 m, tiling ─────────
// Colour is near-white so per-building vertex colour tints it.
const FACADE_STYLES = ['grill', 'shutter', 'arch', 'brick', 'concrete', 'balconyDoor'];

function drawFacade(style, g, hg, rg) {
  const S = 256;
  const brick = style === 'brick';
  // wall
  g.fillStyle = brick ? '#b8735a' : '#ebe6dc'; g.fillRect(0, 0, S, S);
  hg.fillStyle = '#909090'; hg.fillRect(0, 0, S, S);
  rg.fillStyle = '#ebebeb'; rg.fillRect(0, 0, S, S);
  if (brick) {
    for (let y = 0; y < S; y += 10) for (let x = (y / 10) % 2 ? -12 : 0; x < S; x += 24) {
      const v = 150 + r() * 50;
      g.fillStyle = `rgb(${v},${v * 0.52},${v * 0.38})`; g.fillRect(x + 1, y + 1, 22, 8);
      hg.fillStyle = '#a8a8a8'; hg.fillRect(x + 1, y + 1, 22, 8);
    }
  } else {
    grime(g, S, S, 70, '120,110,95', 0.12, 8, 40);
    grime(g, S, S, 25, '255,255,250', 0.15, 10, 30);
    // horizontal floor band
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, S, 10);
    hg.fillStyle = '#c0c0c0'; hg.fillRect(0, 0, S, 8);
  }
  if (style === 'concrete') { // plain block with a wide window and a sunshade slab
    g.fillStyle = '#1d1a17'; g.fillRect(40, 70, 176, 110);
    hg.fillStyle = '#202020'; hg.fillRect(40, 70, 176, 110);
    rg.fillStyle = '#404040'; rg.fillRect(44, 74, 168, 102);
    g.fillStyle = 'rgba(170,190,200,0.25)'; g.fillRect(44, 74, 80, 102);
    g.fillStyle = '#d8d2c6'; g.fillRect(28, 56, 200, 12);
    hg.fillStyle = '#ffffff'; hg.fillRect(28, 56, 200, 12);
    for (let x = 60; x < 216; x += 26) { g.fillStyle = '#3a3a3a'; g.fillRect(x, 74, 3, 102); hg.fillStyle = '#e0e0e0'; hg.fillRect(x, 74, 3, 102); }
    streaks(g, 40, 216, 182, 70, 0.35);
    return;
  }
  const wx = 72, ww = 112, wy = style === 'balconyDoor' ? 40 : 58, wh = style === 'balconyDoor' ? 200 : 132;
  const arch = style === 'arch' || brick;
  const path = (ctx, inset = 0) => {
    ctx.beginPath();
    if (arch) {
      ctx.moveTo(wx + inset, wy + wh - inset); ctx.lineTo(wx + inset, wy + ww / 2);
      ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2 - inset, Math.PI, 0);
      ctx.lineTo(wx + ww - inset, wy + wh - inset); ctx.closePath();
    } else ctx.rect(wx + inset, wy + inset, ww - inset * 2, wh - inset * 2);
  };
  // frame / plaster surround
  g.fillStyle = brick ? '#e2d6c0' : '#f6f2ea'; path(g, -10); g.fill();
  hg.fillStyle = '#d0d0d0'; path(hg, -10); hg.fill();
  // dark opening
  g.fillStyle = '#17130f'; path(g, 0); g.fill();
  hg.fillStyle = '#1a1a1a'; path(hg, 0); hg.fill();
  rg.fillStyle = '#5a5a5a'; path(rg, 2); rg.fill();
  // faint glass sheen and an interior hint
  g.save(); path(g, 2); g.clip();
  const gl = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
  gl.addColorStop(0, 'rgba(160,175,185,0.18)'); gl.addColorStop(0.5, 'rgba(60,60,60,0.05)'); gl.addColorStop(1, 'rgba(160,170,180,0.12)');
  g.fillStyle = gl; g.fillRect(wx, wy, ww, wh);
  if (r() < 0.6) { g.fillStyle = `hsla(${r() * 360},40%,35%,0.5)`; g.fillRect(wx + 6, wy + 10, ww * 0.4, wh - 20); } // curtain
  g.restore();
  if (style === 'shutter') { // green wooden louvred shutters, one half open
    const col = r() < 0.5 ? '#3f6b52' : '#5b7f8a';
    for (const [x0, w0] of [[wx - 2, ww / 2 + 2], [wx + ww / 2 + 30, ww / 2 - 10]]) {
      g.fillStyle = col; g.fillRect(x0, wy, w0, wh);
      hg.fillStyle = '#c8c8c8'; hg.fillRect(x0, wy, w0, wh);
      for (let y = wy + 6; y < wy + wh - 4; y += 9) {
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x0 + 4, y, w0 - 8, 3);
        hg.fillStyle = '#808080'; hg.fillRect(x0 + 4, y, w0 - 8, 3);
      }
    }
  }
  // wrought iron grill: bars plus a looping band
  g.strokeStyle = '#2b2b2b'; hg.strokeStyle = '#f0f0f0'; g.lineWidth = hg.lineWidth = 3;
  const bars = style === 'balconyDoor' ? 7 : 6;
  g.save(); hg.save(); path(g, 0); g.clip(); path(hg, 0); hg.clip();
  for (let i = 1; i < bars; i++) {
    const x = wx + (ww * i) / bars;
    for (const c of [g, hg]) { c.beginPath(); c.moveTo(x, wy); c.lineTo(x, wy + wh); c.stroke(); }
  }
  const by = wy + wh * 0.55;
  for (const c of [g, hg]) {
    c.beginPath(); c.moveTo(wx, by); c.lineTo(wx + ww, by); c.stroke();
    for (let i = 0; i < bars; i++) { c.beginPath(); c.arc(wx + (ww * (i + 0.5)) / bars, by + 9, 8, 0, Math.PI * 2); c.stroke(); }
  }
  g.restore(); hg.restore();
  // sill and drips
  g.fillStyle = '#d9d3c7'; g.fillRect(wx - 14, wy + wh, ww + 28, 8);
  hg.fillStyle = '#ffffff'; hg.fillRect(wx - 14, wy + wh, ww + 28, 8);
  if (!brick) streaks(g, wx - 10, wx + ww + 10, wy + wh + 8, S - wy - wh, 0.45);
  grime(g, S, S, 12, '60,70,40', 0.12, 6, 22); // damp moss patches
}

export function makeFacades() {
  return FACADE_STYLES.map(style => {
    const [c, g] = canvas(256, 256), [hc, hg] = canvas(256, 256), [rc, rg] = canvas(256, 256);
    drawFacade(style, g, hg, rg);
    return { style, map: tex(c), normalMap: normalFrom(hc, 3), roughnessMap: tex(rc, { srgb: false }) };
  });
}

// ───────── shop fronts: atlas of 4 variants, each 4 m × 3.6 m ─────────
export function makeShops() {
  const W = 512, H = 460, N = 4;
  const [c, g] = canvas(W * N, H), [ec, eg] = canvas(W * N, H);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, W * N, H);
  for (let k = 0; k < N; k++) {
    const x0 = k * W;
    g.fillStyle = '#5a5248'; g.fillRect(x0, 0, W, H);
    // concrete pillars at both sides
    g.fillStyle = '#c9c1b2'; g.fillRect(x0, 0, 26, H); g.fillRect(x0 + W - 26, 0, 26, H);
    const ix = x0 + 26, iw = W - 52;
    if (k === 0) { // closed rolling shutter with posters
      for (let y = 0; y < H; y += 8) { const v = 120 + (y % 16 ? 20 : 0) + r() * 10; g.fillStyle = `rgb(${v},${v},${v - 6})`; g.fillRect(ix, y, iw, 8); }
      grime(g, W * N, H, 0, '0,0,0', 0, 1, 1);
      for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${r() * 360},55%,${45 + r() * 20}%)`; g.fillRect(ix + 20 + r() * (iw - 120), 120 + r() * 220, 70 + r() * 50, 90 + r() * 40); }
      g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(ix, H - 80, iw, 80);
    } else {
      // open shop: dark interior, shelves, goods, tube light
      g.fillStyle = '#2a231c'; g.fillRect(ix, 40, iw, H - 40);
      g.fillStyle = '#d6d0c2'; g.fillRect(ix, 0, iw, 40); // shutter rolled up
      for (let y = 4; y < 40; y += 6) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ix, y, iw, 2); }
      eg.fillStyle = '#fffbe8'; eg.fillRect(ix + 60, 52, iw - 120, 7); // tube light
      g.fillStyle = '#fffdf2'; g.fillRect(ix + 60, 52, iw - 120, 7);
      const glow = g.createRadialGradient(x0 + W / 2, 70, 10, x0 + W / 2, 140, 260);
      glow.addColorStop(0, 'rgba(255,245,210,0.35)'); glow.addColorStop(1, 'rgba(255,245,210,0)');
      g.fillStyle = glow; g.fillRect(ix, 40, iw, H - 40);
      if (k === 1) { // grocery shelves
        for (let s = 0; s < 4; s++) {
          const y = 100 + s * 80; g.fillStyle = '#6b4e33'; g.fillRect(ix + 10, y + 56, iw - 20, 8);
          for (let x = ix + 14; x < ix + iw - 30; x += 14 + r() * 14) { g.fillStyle = `hsl(${r() * 360},${50 + r() * 40}%,${35 + r() * 30}%)`; g.fillRect(x, y + 56 - (20 + r() * 34), 10 + r() * 12, 20 + r() * 34); }
        }
        eg.fillStyle = 'rgba(255,230,170,0.18)'; eg.fillRect(ix, 60, iw, H - 60);
      } else if (k === 2) { // cloth / tailor: hanging fabric
        for (let x = ix + 8; x < ix + iw - 20; x += 22 + r() * 10) { g.fillStyle = `hsl(${r() * 360},65%,${40 + r() * 25}%)`; g.fillRect(x, 70, 20, 160 + r() * 140); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x + 4, 70, 3, 200); }
        eg.fillStyle = 'rgba(255,230,170,0.14)'; eg.fillRect(ix, 60, iw, H - 60);
      } else { // tea stall: counter, kettle, glass jars
        g.fillStyle = '#7a5a3a'; g.fillRect(ix, 290, iw, H - 290);
        g.fillStyle = '#4b3826'; g.fillRect(ix, 290, iw, 14);
        for (let i = 0; i < 7; i++) { const x = ix + 30 + i * 58; g.fillStyle = 'rgba(210,225,230,0.55)'; g.fillRect(x, 230, 40, 60); g.fillStyle = `hsl(${30 + r() * 30},70%,${45 + r() * 20}%)`; g.fillRect(x + 3, 250, 34, 38); }
        g.fillStyle = '#9aa0a4'; g.beginPath(); g.ellipse(ix + iw - 90, 270, 34, 24, 0, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(${r() * 50},80%,55%)`; g.fillRect(ix + 20 + i * 45, 70, 30, 40); } // biscuit packets on string
        eg.fillStyle = 'rgba(255,200,120,0.25)'; eg.fillRect(ix, 60, iw, 230);
      }
    }
    grime(g, W * N, H, 0, '0,0,0', 0, 1, 1);
    g.save(); g.beginPath(); g.rect(x0, 0, W, H); g.clip(); grime(g, W * N, H, 50, '40,30,20', 0.18, 10, 50); g.restore();
  }
  const map = tex(c, { repeat: false }), emissiveMap = tex(ec, { repeat: false });
  return { map, emissiveMap, variants: N };
}

// ───────── Bangla signboards: 4 × 16 atlas of 512 × 128 boards ─────────
export const SIGN_TEXT = [
  ['মায়ের দোয়া স্টোর', 'VARIETY STORE'], ['বিসমিল্লাহ হোটেল', 'HOTEL & RESTAURANT'], ['নিউ মডার্ন টেইলার্স', 'TAILORS'],
  ['সোনালী জুয়েলার্স', 'JEWELLERS'], ['রহমান ফার্মেসি', 'PHARMACY'], ['ভাই ভাই ইলেকট্রনিক্স', ''], ['মদিনা মিষ্টান্ন ভান্ডার', 'SWEETS'],
  ['পুরান ঢাকা কাচ্চি ঘর', ''], ['আল-আমিন ক্লথ স্টোর', ''], ['জনতা লাইব্রেরি', 'BOOKS'], ['কাকলী প্রিন্টার্স', 'PRINTERS'],
  ['বাখরখানি ঘর', ''], ['শাহী বিরিয়ানি', 'BIRYANI'], ['চা ও নাস্তা', ''], ['লালবাগ হার্ডওয়্যার', 'HARDWARE'], ['নূর মেডিকেল হল', ''],
  ['বাংলা ফ্যাশন হাউস', ''], ['মোবাইল সার্ভিসিং সেন্টার', ''], ['সততা ভ্যারাইটিজ', ''], ['আজমেরী বস্ত্রালয়', ''], ['মা ফার্নিচার', 'FURNITURE'],
  ['কারিগর হস্তশিল্প', ''], ['রসগোল্লা ঘর', 'SWEETS'], ['সুরমা ট্রেডার্স', ''], ['ঢাকা ব্যাগ হাউস', ''], ['মামা হোটেল', ''],
];
export const BANNER_TEXT = ['ট্রাফিক আইন মেনে চলুন', 'ধীরে চলুন', 'সাবধানে চলাচল করুন', 'পুরান ঢাকায় স্বাগতম', 'রাস্তা পারাপারে সতর্ক থাকুন', 'হর্ন বাজাবেন না'];
const SIGN_SCHEMES = [
  ['#c8102e', '#fff6e0', '#ffd23f'], ['#0b6e4f', '#fdfbe9', '#ffd23f'], ['#f6c90e', '#1c1c1c', '#b3121b'], ['#1f3a93', '#ffffff', '#ffd23f'],
  ['#fafafa', '#b3121b', '#0b6e4f'], ['#2b2b2b', '#ffd23f', '#ff8a00'], ['#e8541e', '#ffffff', '#1c1c1c'], ['#6a1b9a', '#fff3c4', '#ffd23f'],
];
export const SIGN_COLS = 4, SIGN_ROWS = 16;

function fitText(g, text, font, size, maxW) {
  let s = size;
  do { g.font = font(s); s -= 2; } while (g.measureText(text).width > maxW && s > 12);
}

export function makeSigns() {
  const W = 512, H = 128;
  const [c, g] = canvas(W * SIGN_COLS, H * SIGN_ROWS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < SIGN_COLS * SIGN_ROWS; i++) {
    const x0 = (i % SIGN_COLS) * W, y0 = Math.floor(i / SIGN_COLS) * H;
    const banner = i >= SIGN_COLS * SIGN_ROWS - 8;
    const [bg, fg, ac] = SIGN_SCHEMES[(i * 5 + 3) % SIGN_SCHEMES.length];
    if (banner) { // cloth banners: pale with coloured text
      g.fillStyle = r() < 0.5 ? '#f3efe6' : '#fde9b8'; g.fillRect(x0, y0, W, H);
      g.fillStyle = ac; g.fillRect(x0, y0, W, 10); g.fillRect(x0, y0 + H - 10, W, 10);
      const t = BANNER_TEXT[(i - (SIGN_COLS * SIGN_ROWS - 8)) % BANNER_TEXT.length];
      g.fillStyle = bg === '#fafafa' ? '#b3121b' : bg; fitText(g, t, s => `700 ${s}px ${BN}`, 62, W - 30); g.fillText(t, x0 + W / 2, y0 + H / 2 + 4);
    } else {
      const [bn, en] = SIGN_TEXT[i % SIGN_TEXT.length];
      g.fillStyle = bg; g.fillRect(x0, y0, W, H);
      g.strokeStyle = ac; g.lineWidth = 6; g.strokeRect(x0 + 6, y0 + 6, W - 12, H - 12);
      g.fillStyle = fg;
      const display = i % 3 === 0;
      fitText(g, bn, s => `${display ? 400 : 700} ${s}px ${display ? BN_DISPLAY : BN}`, en ? 58 : 70, W - 40);
      g.fillText(bn, x0 + W / 2, y0 + (en ? 52 : 66));
      if (en) { g.fillStyle = ac; fitText(g, en, s => `700 ${s}px "Barlow Condensed", sans-serif`, 26, W - 60); g.fillText(en, x0 + W / 2, y0 + 102); }
    }
    // weathering: fade, rust drips at the corners
    g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip();
    grime(g, W * SIGN_COLS, H * SIGN_ROWS, 0, '0,0,0', 0, 1, 1);
    for (let k = 0; k < 6; k++) {
      const x = x0 + r() * W, y = y0 + r() * H, s = 20 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, `rgba(90,60,30,${(r() * 0.25).toFixed(2)})`); gr.addColorStop(1, 'rgba(90,60,30,0)');
      g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    g.restore();
  }
  return tex(c, { repeat: false });
}

// ───────── ground ─────────
export function makeAsphalt() {
  const S = 1024;
  const [c, g] = canvas(S, S), [rc, rg] = canvas(S, S), [hc, hg] = canvas(S, S);
  g.fillStyle = '#4a4744'; g.fillRect(0, 0, S, S);
  rg.fillStyle = '#e6e6e6'; rg.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 34; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  grime(g, S, S, 90, '30,28,26', 0.35, 20, 120);   // oil and wear
  grime(g, S, S, 40, '120,112,100', 0.25, 20, 90); // dust
  // patched repairs
  for (let i = 0; i < 10; i++) { const x = r() * S, y = r() * S, w = 60 + r() * 160, h = 40 + r() * 120; g.fillStyle = `rgba(${r() < 0.5 ? '35,34,33' : '78,74,70'},0.75)`; g.fillRect(x, y, w, h); hg.fillStyle = '#909090'; hg.fillRect(x, y, w, h); }
  // cracks
  g.strokeStyle = 'rgba(15,14,13,0.7)'; hg.strokeStyle = '#303030'; g.lineWidth = hg.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    let x = r() * S, y = r() * S; g.beginPath(); hg.beginPath(); g.moveTo(x, y); hg.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); hg.lineTo(x, y); }
    g.stroke(); hg.stroke();
  }
  // puddles: darker and much smoother, so they catch the sky
  for (let i = 0; i < 9; i++) {
    const x = r() * S, y = r() * S, rx = 40 + r() * 110, ry = 25 + r() * 70;
    g.fillStyle = 'rgba(25,24,24,0.55)'; g.beginPath(); g.ellipse(x, y, rx, ry, r() * 3, 0, Math.PI * 2); g.fill();
    const rr = rg.createRadialGradient(x, y, 0, x, y, rx);
    rr.addColorStop(0, '#141414'); rr.addColorStop(0.8, '#303030'); rr.addColorStop(1, 'rgba(230,230,230,0)');
    rg.fillStyle = rr; rg.beginPath(); rg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); rg.fill();
  }
  return { map: tex(c), roughnessMap: tex(rc, { srgb: false }), normalMap: normalFrom(hc, 1.5) };
}

export function makeConcrete(base = '#9d978c', tile = 0) {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  grime(g, S, S, 120, '50,45,40', 0.2, 8, 60);
  grime(g, S, S, 40, '200,195,185', 0.15, 8, 40);
  if (tile) { g.strokeStyle = 'rgba(40,36,30,0.5)'; g.lineWidth = 3; for (let i = 0; i <= S; i += S / tile) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); } }
  return tex(c);
}

// ───────── decals and art ─────────
export function makePoliceDecal() {
  const [c, g] = canvas(512, 160);
  g.fillStyle = '#0f1f45'; g.fillRect(0, 0, 512, 160);
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 512, 22);
  g.fillStyle = '#d81e2c'; g.fillRect(0, 22, 512, 8);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  g.font = '700 58px "Barlow Condensed", sans-serif'; g.fillText('POLICE', 256, 70);
  g.font = `700 44px ${BN}`; g.fillText('পুলিশ', 256, 124);
  return tex(c, { repeat: false });
}

export function makeRickshawArt() {
  const [c, g] = canvas(256, 256);
  const bgs = ['#c8102e', '#0b6e4f', '#1f3a93', '#f6c90e'];
  g.fillStyle = bgs[Math.floor(r() * 4)]; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10; i++) { g.fillStyle = `hsl(${r() * 360},80%,${50 + r() * 15}%)`; g.fillRect(0, i * 26, 256, 8); }
  for (let i = 0; i < 14; i++) { // flowers
    const x = r() * 256, y = r() * 256, s = 8 + r() * 14;
    g.fillStyle = `hsl(${r() * 360},90%,60%)`;
    for (let p = 0; p < 6; p++) { g.beginPath(); g.arc(x + Math.cos(p) * s, y + Math.sin(p) * s, s * 0.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(x, y, s * 0.5, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 244);
  return tex(c);
}

export function makeSprite(kind) {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (kind === 'smoke') {
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 30; i++) { const x = 30 + r() * 68, y = 30 + r() * 68, s = 10 + r() * 20; const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,0.25)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
  } else {
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  return tex(c, { repeat: false });
}
