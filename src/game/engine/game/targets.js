import '../world/textures.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, OPT, V, bn, clamp, gauss, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { envUsers } from '../world/sky.js';
import { boxGeo, tex } from '../world/textures.js';
import { SPAWN, levelId, seeded, solid, solids } from '../levels/builder.js';
import { TR } from '../levels/train/coach.js';
import { MIS, TRAIN_ID } from '../levels/train/mission.js';
import { HOS } from '../levels/hostage/kit.js';
import { PXS } from '../levels/physx/kit.js';
import { LEVELS } from '../levels/index.js';
import { N, OFF, cellOf, grid, lineFree, rebuildGrid } from '../ai/navgrid.js';
import { ac, bus, nz, tone } from '../audio/sfx.js';
import { SFX } from '../levels/street/metro.js';
import { burst } from '../fx/effects.js';
import { chunks, shotPower, spawnBit } from '../physics/debris.js';
import { shatterPane } from '../physics/glass.js';
import { G } from './state.js';
import { TUT } from './tutorial.js';

/* ---- explore mode targets (ঘুরে দেখা): things to shoot on every map when there are no enemies ----
   Three kinds, set out where the player can walk to: steel pop-up plates shaped like a man (they ring, tip over
   and stand back up; a head hit rings higher and counts as নিখুঁত), bottles on a crate (they shatter, and come back
   once all three are gone) and hanging steel gongs (they swing and ring, the painted centre counts as নিখুঁত).
   On the trains the plates stand in the gaps between chair rows and the bottles on the luggage racks.
   They are boxes in solids flagged tgt, so bullets, shotgun pellets and thrown knives find them like any wall;
   impact() hands those hits here. A small counter under the clock keeps hits, নিখুঁত hits and accuracy. */
const TGT = { on: false, want: false, list: [], g: null, mats: null, hits: 0, heads: 0, shots: 0, hitShots: 0, lastShot: -1, ui: null, uiKey: '', xT: 0, xEl: null };
const TGT_HINGE = .55, TGT_BODY = [.46, .74], TGT_HEAD = .13; // pop-up: hinge height, body plate (w, h incl. neck), head radius
function tgtMats() {
  if (TGT.mats) return TGT.mats;
  const steel = new THREE.MeshStandardMaterial({ color: 0x5d6266, roughness: .42, metalness: .85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2e30, roughness: .6, metalness: .7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a5534, roughness: .9 });
  const crate = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, map: tex(128, (g, s) => {
    g.fillStyle = '#8d6a40'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#836139' : '#97734a'; g.fillRect(0, i * s / 4 + 2, s, s / 4 - 4); }
    g.strokeStyle = '#5a3f22'; g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6); g.beginPath(); g.moveTo(6, 6); g.lineTo(s - 6, s - 6); g.stroke();
  }, 1) });
  const glass = [0x4fbf5c, 0xb0622a, 0xd8f0ea].map(c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .06, metalness: .1, transparent: true, opacity: .9, envMapIntensity: 1.6, emissive: c, emissiveIntensity: .12 }); envUsers.push(m); return m; });
  const label = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: .8 });
  // the head disc: painted red with a white ring
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: .3, map: (() => { const t = tex(128, (g, s) => {
    g.fillStyle = '#c8322b'; g.fillRect(0, 0, s, s); g.strokeStyle = '#f4efe6'; g.lineWidth = 7; g.beginPath(); g.arc(s / 2, s / 2, s * .3, 0, 7); g.stroke();
    g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(s / 2, s / 2, s * .08, 0, 7); g.fill(); }, 1); t.repeat.set(1, 1); return t; })() });
  // the gong's face: dark steel, white rings, red centre
  const gongTex = tex(256, (g, s) => {
    const c = s / 2; g.fillStyle = '#3b3f42'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#e8e4da'; g.lineWidth = 6; for (const r of [.44, .3]) { g.beginPath(); g.arc(c, c, s * r, 0, 7); g.stroke(); }
    g.fillStyle = '#c8322b'; g.beginPath(); g.arc(c, c, s * .13, 0, 7); g.fill();
  }, 1); gongTex.repeat.set(1, 1);
  const geo = {
    base: boxGeo(.7, .05, .4), post: boxGeo(.08, TGT_HINGE - .05, .08), bar: boxGeo(.5, .05, .05),
    body: boxGeo(TGT_BODY[0], TGT_BODY[1] - .08, .022), neck: boxGeo(.1, .1, .02),
    head: new THREE.CylinderGeometry(TGT_HEAD, TGT_HEAD, .022, 28).rotateX(Math.PI / 2),
    crate: boxGeo(.55, .55, .55),
    bottle: new THREE.LatheGeometry([[0, 0], [.034, 0], [.036, .01], [.036, .17], [.03, .2], [.013, .235], [.012, .27], [.014, .28], [0, .28]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    blabel: new THREE.CylinderGeometry(.0375, .0375, .06, 14, 1, true),
    gpost: boxGeo(.07, 1.95, .07), gbar: boxGeo(1.12, .07, .07), chain: boxGeo(.012, .36, .012),
    disc: new THREE.CylinderGeometry(.3, .3, .025, 32).rotateX(Math.PI / 2)
  };
  return TGT.mats = { steel, dark, wood, crate, glass, label, headM, gongTex, geo };
}
// a canvas for one plate's painted front, so every hit leaves a grey splash where it landed
function tgtPlateCanvas() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, g: c.getContext('2d'), t };
}
function tgtPaint(pl) {
  const { g } = pl, W = 128, H = 192;
  g.fillStyle = '#e8622c'; g.fillRect(0, 0, W, H); // safety orange
  g.fillStyle = '#1d1f21'; g.beginPath(); g.moveTo(W * .5, H * .02); g.quadraticCurveTo(W * .95, H * .03, W * .97, H * .3); g.lineTo(W * .97, H); g.lineTo(W * .03, H); g.lineTo(W * .03, H * .3); g.quadraticCurveTo(W * .05, H * .03, W * .5, H * .02); g.fill();
  g.strokeStyle = '#f2ece2'; g.lineWidth = 3; for (const r of [.36, .22]) { g.beginPath(); g.ellipse(W / 2, H * .45, W * r, W * r * 1.15, 0, 0, 7); g.stroke(); }
  g.fillStyle = '#f2ece2'; g.beginPath(); g.arc(W / 2, H * .45, 5, 0, 7); g.fill();
  pl.t.needsUpdate = true;
}
function tgtMark(pl, u, v, big) {
  const g = pl.g, x = u * 128, y = (1 - v) * 192, r = big ? 7 : 5;
  g.fillStyle = 'rgba(170,170,165,.95)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = 'rgba(70,70,70,.9)'; g.beginPath(); g.arc(x, y, r * .45, 0, 7); g.fill();
  g.strokeStyle = 'rgba(200,200,195,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const a = rand(0, 6.28), l = rand(r, r * 2.2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  pl.t.needsUpdate = true;
}
// an axis-aligned box for something facing one of four ways (ry a multiple of 90 degrees)
function tgtBox(x, z, ry, w, d, h, y, ref, part) {
  const side = Math.abs(Math.sin(ry)) > .5, b = solid(x, z, side ? d : w, side ? w : d, h, y, 'c-tgt');
  b.tgt = ref; b.part = part; b.ghost = true; return b; // ghost: no posters, no PhysX collider
}
function tgtClear() {
  for (const t of TGT.list) { for (const b of t.sol) { const i = solids.indexOf(b); if (i >= 0) solids.splice(i, 1); } if (t.pl) t.pl.t.dispose(); if (t.faceM) t.faceM.dispose(); if (t.plM) t.plM.dispose(); }
  TGT.list.length = 0; if (TGT.g) { scene.remove(TGT.g); TGT.g = null; } TGT.on = false;
}
// where to put them: open floor the player can walk to from the start, spread over the map, each facing its longest clear view
function tgtSpots() {
  const L = LEVELS[levelId], sx = SPAWN.p[0], sz = SPAWN.p[1];
  if (TRAIN_ID[levelId]) { // the trains: the gaps between chair rows in the player's train, and the chair backs
    const seats = solids.filter(b => b.m === 'seat' && b.max.x < 0).sort((a, b) => a.min.z - b.min.z), out = [];
    for (let i = 0; i < seats.length; i++) {
      const b = seats[i], cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, left = cx < -4.5;
      if (Math.abs(cz - sz) < 3) continue;
      out.push({ x: cx, z: b.max.z + .7, ry: b.max.z + .7 < sz ? 0 : Math.PI, y: 0, gap: true, cz }); // facing down the coach toward the start: head and shoulders show over the chairs
      out.push({ x: -4.5 + (left ? -1 : 1) * (TR.IW - .2), z: cz + .3, ry: Math.PI / 2, y: 2.0, rack: true, cz }); // bottles on the luggage rack above
    }
    const pick = [], gaps = out.filter(o => o.gap && seats.some(b => b.min.z > o.z - 1 && b.min.z < o.z + 1.2 && Math.abs((b.min.x + b.max.x) / 2 - o.x) < .1)), tops = out.filter(o => o.rack);
    const take = (list, n, kind) => { for (let k = 0; k < n && list.length; k++) { let best = null, bd = -1; for (const o of list) { let d = Math.abs(o.z - sz) * .15; for (const p of pick) d = Math.min(d, Math.abs(o.z - p.z) + (o.x === p.x ? 0 : 1.5)); if (d > bd) { bd = d; best = o; } } pick.push(best); best.kind = kind; list.splice(list.indexOf(best), 1); } };
    take(gaps, 6, 'plate'); take(tops, 4, 'bottles');
    return pick;
  }
  const saved = grid.slice(); rebuildGrid(); const g = grid.slice(); grid.set(saved); // as the map stands now (the hostage maps' doors stand open)
  const fr = (i, j) => i >= 1 && j >= 1 && i < N - 1 && j < N - 1 && !g[j * N + i];
  const [si, sj] = (() => { const [ci, cj] = cellOf(sx, sz); if (fr(ci, cj)) return [ci, cj]; for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (fr(ci + di, cj + dj)) return [ci + di, cj + dj]; return [ci, cj]; })();
  const seen = new Uint8Array(N * N), q = [[si, sj]]; seen[sj * N + si] = 1;
  while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (fr(a, b) && !seen[b * N + a]) { seen[b * N + a] = 1; q.push([a, b]); } } }
  const clear = (i, j, r) => { for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (!fr(i + di, j + dj)) return false; return true; };
  let cand = [];
  for (const r of [2, 1]) {
    cand = [];
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
      if (!seen[j * N + i] || !clear(i, j, r)) continue;
      { const x = i - OFF + .5, z = j - OFF + .5; if (PXS.some(b => b.min.y < 1.5 && x > b.min.x - 1 && x < b.max.x + 1 && z > b.min.z - 1 && z < b.max.z + 1)) continue; }
      const x = i - OFF + .5, z = j - OFF + .5; if (Math.hypot(x - sx, z - sz) < 6) continue;
      cand.push({ x, z, i, j });
    }
    if (cand.length >= 40) break;
  }
  if (!cand.length) return [];
  const n = clamp(Math.round(cand.length / 90), 7, 12), R = seeded(levelId.length * 977 + levelId.charCodeAt(0) * 31 + levelId.charCodeAt(levelId.length - 1)), pick = [];
  for (const c of cand) c.j0 = R() * .8;
  // the first one in sight of the start, about nine metres out; then each the farthest from all the others
  let best = null, bd = 1e9;
  for (const c of cand) { const d = Math.abs(Math.hypot(c.x - sx, c.z - sz) - 9) + c.j0 + (lineFree(sx, sz, c.x, c.z) ? 0 : 20); if (d < bd) { bd = d; best = c; } }
  pick.push(best);
  while (pick.length < n) {
    best = null; bd = -1;
    for (const c of cand) { let d = 1e9; for (const p of pick) d = Math.min(d, Math.hypot(c.x - p.x, c.z - p.z)); d = Math.min(d, Math.hypot(c.x - sx, c.z - sz) + 4) + c.j0; if (d > bd) { bd = d; best = c; } }
    if (!best || bd < 3) break; pick.push(best);
  }
  // face the longest clear run of floor (that is where the shooter stands), leaning toward the start on a tie
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (const p of pick) {
    let bs = -1;
    for (const [dx, dz] of dirs) {
      let L2 = 0; while (L2 < 22 && fr(p.i + dx * (L2 + 1), p.j + dz * (L2 + 1))) L2++;
      const s = L2 + ((sx - p.x) * dx + (sz - p.z) * dz > 0 ? 1.5 : 0);
      if (s > bs) { bs = s; p.ry = Math.atan2(dx, dz); }
    }
    p.y = 0;
  }
  const kinds = ['plate', 'bottles', 'plate', 'gong', 'plate', 'bottles', 'plate', 'gong', 'plate', 'bottles', 'plate', 'gong'];
  pick.forEach((p, k) => p.kind = kinds[k % kinds.length]);
  return pick;
}
function tgtBuild() {
  tgtClear(); TGT.want = false;
  if (!OPT.explore || G.mode !== 'play' || MIS.on || HOS.on || TUT.on) return;
  const M = tgtMats(), Gm = M.geo; TGT.g = new THREE.Group(); scene.add(TGT.g);
  const add = (geo, mat, parent, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  for (const s of tgtSpots()) {
    const root = new THREE.Group(); root.position.set(s.x, s.y, s.z); root.rotation.y = s.ry; TGT.g.add(root);
    const fwd = V(Math.sin(s.ry), 0, Math.cos(s.ry)), t = { kind: s.kind, root, sol: [], x: s.x, z: s.z, y: s.y, ry: s.ry, fwd, flash: 0 };
    if (s.kind === 'plate') {
      add(Gm.base, M.dark, root, 0, .025, -.04); add(Gm.post, M.dark, root, 0, .05 + (TGT_HINGE - .05) / 2, -.12); add(Gm.bar, M.steel, root, 0, TGT_HINGE, -.12);
      const piv = new THREE.Group(); piv.position.set(0, TGT_HINGE, -.12); root.add(piv);
      t.pl = tgtPlateCanvas(); tgtPaint(t.pl);
      t.plM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: .25, map: t.pl.t, emissive: 0xffe2a0, emissiveIntensity: 0 });
      const bodyH = TGT_BODY[1] - .08;
      t.body = add(Gm.body, [M.steel, M.steel, M.steel, M.steel, t.plM, M.steel], piv, 0, bodyH / 2 + .02, 0);
      add(Gm.neck, M.steel, piv, 0, bodyH + .07, 0);
      t.faceM = M.headM.clone(); t.faceM.emissive = new THREE.Color(0xffe2a0); t.faceM.emissiveIntensity = 0;
      t.head = add(Gm.head, [M.steel, t.faceM, M.steel], piv, 0, TGT_BODY[1] + TGT_HEAD, 0);
      t.piv = piv; t.a = 0; t.av = 0; t.state = 'up'; t.downT = 0; t.bodyH = bodyH; t.lim = s.gap ? .9 : 1.45; // between the chairs it falls back onto the row behind
      // the plate sits .12 behind the post's line; its boxes: body + neck, then the head
      const cx = s.x - fwd.x * .12, cz = s.z - fwd.z * .12;
      t.plate = [tgtBox(cx, cz, s.ry, TGT_BODY[0], .05, TGT_BODY[1] + .02, s.y + TGT_HINGE, t, 'body'), tgtBox(cx, cz, s.ry, TGT_HEAD * 2, .05, TGT_HEAD * 2, s.y + TGT_HINGE + TGT_BODY[1] + .02, t, 'head')];
      t.sol.push(...t.plate);
      if (!s.gap) t.sol.push(tgtBox(cx, cz, s.ry, .14, .14, TGT_HINGE, s.y, t, 'base'));
    } else if (s.kind === 'bottles') {
      let top = s.y;
      if (!s.rack) { add(Gm.crate, M.crate, root, 0, .275, 0); add(Gm.crate, M.crate, root, .02, .825, .01).rotation.y = .12; const b = solid(s.x, s.z, .58, .58, 1.1, s.y, 'crate'); b.mat = M.crate; t.sol.push(b); top = s.y + 1.1; } // two crates, so the bottles stand about chest high
      t.bottles = [];
      const xs = [-.17, 0, .17];
      xs.forEach((bx, k) => {
        const m = add(Gm.bottle, M.glass[(k + Math.abs(Math.round(s.x * 7 + s.z * 3))) % 3], root, bx, top - s.y, 0);
        add(Gm.blabel, M.label, m, 0, .1, 0); const cen = new THREE.Object3D(); cen.position.y = .14; m.add(cen);
        const wx = s.x + Math.cos(s.ry) * bx, wz = s.z - Math.sin(s.ry) * bx, b = solid(wx, wz, .075, .075, .28, top, 'c-tgt'); b.tgt = t; b.part = 'bottle'; b.bottle = k; b.ghost = true;
        t.bottles.push({ m, b, up: true, wx, wz, cen }); t.sol.push(b);
      });
      t.top = top; t.backT = 0;
    } else {
      for (const px of [-.53, .53]) { add(Gm.gpost, M.wood, root, px, .975, 0); const b = solid(s.x + Math.cos(s.ry) * px, s.z - Math.sin(s.ry) * px, .08, .08, 1.95, s.y, 'crate'); b.mat = M.wood; t.sol.push(b); }
      add(Gm.gbar, M.wood, root, 0, 1.95, 0);
      const piv = new THREE.Group(); piv.position.set(0, 1.92, 0); root.add(piv);
      for (const cx of [-.15, .15]) add(Gm.chain, M.dark, piv, cx, -.18, 0);
      t.faceM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .45, metalness: .7, map: M.gongTex, emissive: 0xffe2a0, emissiveIntensity: 0 });
      t.disc = add(Gm.disc, [M.steel, t.faceM, t.faceM], piv, 0, -.64, 0);
      t.piv = piv; t.a = 0; t.av = 0;
      t.sol.push(tgtBox(s.x, s.z, s.ry, .6, .06, .6, s.y + .98, t, 'disc'));
    }
    TGT.list.push(t);
  }
  TGT.on = TGT.list.length > 0;
}
const tgtSnd = {
  plate(p, head) { if (!ac) return; const t = ac.currentTime, d = bus(p), f = head ? rand(1650, 1800) : rand(1080, 1250); tone(d, t, head ? 1.1 : .85, 'sine', f, 0, .3); tone(d, t, .45, 'sine', f * 2.43, 0, .09); tone(d, t, .25, 'triangle', f * 3.9, 0, .04); nz(d, t, .03, 'highpass', 5000, .7, .5); },
  fall(p) { if (!ac) return; const t = ac.currentTime + .22, d = bus(p); nz(d, t, .12, 'lowpass', 900, .8, .5); tone(d, t, .3, 'sine', 420, 0, .12); },
  rise(p) { if (!ac) return; const t = ac.currentTime, d = bus(p); nz(d, t, .08, 'bandpass', 1800, 2, .25); tone(d, t, .14, 'square', 520, 780, .03); },
  gong(p, k) { if (!ac) return; const t = ac.currentTime, d = bus(p), f = rand(360, 400); tone(d, t, 2.6, 'sine', f, 0, .3 * k); tone(d, t, 1.7, 'sine', f * 2.76, 0, .1 * k); tone(d, t, .9, 'sine', f * 5.4, 0, .05 * k); nz(d, t, .05, 'bandpass', 2500, 1.2, .5 * k); },
  pop(p) { if (!ac) return; const t = ac.currentTime, d = bus(p); tone(d, t, .1, 'sine', 900, 1400, .05); }
};
// impact() sends every hit on a target box here
function tgtHit(hit, dir, w, src) {
  const b = hit.box, t = b.tgt, pw = shotPower(w), d = dir || hit.n.clone().negate();
  let counted = false, head = false;
  if (b.part === 'base') { burst(hit.p, 5, 'spark', hit.n, 3); SFX.ping(hit.p); return; }
  if (t.kind === 'plate') {
    if (t.state !== 'up') return;
    head = b.part === 'head';
    if (!head && t.body) { t.body.updateMatrixWorld(true); const lp = t.body.worldToLocal(hit.p.clone()); tgtMark(t.pl, clamp(lp.x / TGT_BODY[0] + .5, 0, 1), clamp(lp.y / t.bodyH + .5, 0, 1), pw > 1.4); }
    burst(hit.p, 10, 'spark', hit.n, 4); tgtSnd.plate(hit.p, head); t.flash = 1;
    t.state = 'fall'; t.av = -(5 + pw * 2.5) * (d.dot(t.fwd) < 0 ? 1 : -1); t.downT = 3.5;
    for (const pb of t.plate) { const i = solids.indexOf(pb); if (i >= 0) solids.splice(i, 1); }
    tgtSnd.fall(hit.p); counted = true;
  } else if (t.kind === 'bottles') {
    const bt = t.bottles[b.bottle]; if (!bt.up) return;
    bt.up = false; bt.m.visible = false; { const i = solids.indexOf(b); if (i >= 0) solids.splice(i, 1); }
    bt.m.updateMatrixWorld(true);
    try { shatterPane({ m: bt.cen, w: .075, h: .28 }, hit.p, d); } catch { }
    const col = new THREE.Color().copy(bt.m.material.color);
    for (let i = 0; i < 9; i++) spawnBit(chunks, hit.p, d.clone().multiplyScalar(rand(1, 3.5)).add(V(gauss() * 1.4, rand(.5, 2.5), gauss() * 1.4)), rand(.01, .03), rand(.004, .01), rand(.01, .03), col, 1, null);
    SFX.glass(hit.p); counted = true;
    if (t.bottles.every(x => !x.up)) t.backT = 4;
  } else {
    t.av += -(d.dot(t.fwd)) * (1.6 + pw * 1.1); t.flash = 1;
    t.disc.updateMatrixWorld(true); const lp = t.disc.worldToLocal(hit.p.clone()); head = Math.hypot(lp.x, lp.y) < .085;
    burst(hit.p, 8, 'spark', hit.n, 3.5); tgtSnd.gong(hit.p, clamp(.6 + pw * .25, .6, 1.3)); counted = true;
  }
  if (counted && src && src.isPlayer) {
    TGT.hits++; if (head) TGT.heads++;
    if (TGT.lastShot !== TGT.shots && TGT.shots > 0) { TGT.lastShot = TGT.shots; TGT.hitShots++; }
    TGT.xT = head ? -.28 : .16; // the crosshair's hit mark: gold and longer for a নিখুঁত hit
  }
}
function tgtTick(dt) {
  if (TGT.want && G.mode === 'play' && G.phase !== 'end') tgtBuild();
  if (TGT.list.length && (G.mode !== 'play' || !OPT.explore)) tgtClear();
  for (const t of TGT.list) {
    if (t.flash > 0) { t.flash = Math.max(0, t.flash - dt * 4); const e = t.flash * 1.6; if (t.plM) t.plM.emissiveIntensity = e * .4; if (t.faceM) t.faceM.emissiveIntensity = e * .5; }
    if (t.kind === 'plate') {
      if (t.state === 'fall') {
        t.a += t.av * dt; const lim = t.lim;
        if (Math.abs(t.a) >= lim) { t.a = Math.sign(t.a) * lim; t.av = -t.av * .28; if (Math.abs(t.av) < .6) { t.av = 0; t.state = 'down'; } }
        else t.av += Math.sign(t.a) * 18 * dt; // tipping over: it falls faster the further it leans
      } else if (t.state === 'down') { if ((t.downT -= dt) <= 0) { t.state = 'rise'; tgtSnd.rise(t.root.position); } }
      else if (t.state === 'rise') {
        t.a -= Math.sign(t.a) * Math.min(Math.abs(t.a), dt * 3.2);
        if (Math.abs(t.a) < .01) { t.a = 0; t.state = 'up'; for (const pb of t.plate) if (!solids.includes(pb)) solids.push(pb); tgtPaint(t.pl); }
      }
      t.piv.rotation.x = t.a;
    } else if (t.kind === 'bottles') {
      if (t.backT > 0 && (t.backT -= dt) <= 0) { for (const bt of t.bottles) { bt.up = true; bt.m.visible = true; if (!solids.includes(bt.b)) solids.push(bt.b); } tgtSnd.pop(t.root.position); }
    } else {
      t.av += (-9.8 / .64 * Math.sin(t.a) - t.av * .9) * dt; t.a = clamp(t.a + t.av * dt, -1.1, 1.1);
      t.piv.rotation.x = t.a;
    }
  }
  tgtHud(dt);
}
function tgtHud(dt) {
  const show = TGT.on && G.mode === 'play';
  if (!TGT.ui && show) {
    try {
      const st = document.createElement('style');
      st.textContent = '#tgtc{position:absolute;top:58px;left:50%;transform:translateX(-50%);background:rgba(10,20,22,.55);padding:3px 12px;border-radius:6px;font-size:15px;white-space:nowrap;pointer-events:none}#tgtc b{color:#ffd24a}'
        + '#tgtx{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;opacity:0}#tgtx i{position:absolute;width:2px;height:8px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.5)}'
        + '#tgtx i:nth-child(1){left:6px;top:4px;transform:rotate(-45deg)}#tgtx i:nth-child(2){left:-8px;top:4px;transform:rotate(45deg)}#tgtx i:nth-child(3){left:6px;top:-12px;transform:rotate(45deg)}#tgtx i:nth-child(4){left:-8px;top:-12px;transform:rotate(-45deg)}#tgtx.gold i{background:#ffd24a}';
      document.head.appendChild(st);
      TGT.ui = document.createElement('div'); TGT.ui.id = 'tgtc'; $('hud').appendChild(TGT.ui);
      TGT.xEl = document.createElement('div'); TGT.xEl.id = 'tgtx'; TGT.xEl.innerHTML = '<i></i><i></i><i></i><i></i>'; $('hud').appendChild(TGT.xEl);
    } catch { }
  }
  if (!TGT.ui) return;
  TGT.ui.hidden = !show; if (TGT.xEl) TGT.xEl.hidden = !show;
  if (!show) return;
  const acc = TGT.shots ? Math.round(TGT.hitShots / TGT.shots * 100) : 0, key = `${TGT.hits}|${TGT.heads}|${acc}`;
  if (key !== TGT.uiKey) { TGT.uiKey = key; TGT.ui.innerHTML = bn(`লক্ষ্যভেদ <b>${TGT.hits}</b> · নিখুঁত <b>${TGT.heads}</b> · নির্ভুলতা <b>${acc}%</b>`); }
  if (TGT.xEl) {
    if (TGT.xT !== 0) { const gold = TGT.xT < 0; TGT.xEl.className = gold ? 'gold' : ''; TGT.xEl.style.opacity = 1; TGT.xEl.t = Math.abs(TGT.xT); TGT.xT = 0; }
    if (TGT.xEl.t > 0) { TGT.xEl.t -= dt; if (TGT.xEl.t <= 0) TGT.xEl.style.opacity = 0; }
  }
}
function tgtRadar(rc, tp) {
  for (const t of TGT.list) {
    const up = t.kind === 'plate' ? t.state === 'up' : t.kind === 'bottles' ? t.bottles.some(b => b.up) : true, [u, v] = tp(t.x, t.z);
    rc.fillStyle = up ? '#ffd24a' : 'rgba(255,210,74,.35)'; rc.fillRect(u - 5, v - 5, 10, 10);
  }
}

export { TGT, tgtClear, tgtHit, tgtRadar, tgtTick };
