import '../fx/hangingDebris.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { envUsers } from '../world/sky.js';
import { SFX } from '../levels/street/metro.js';
import { SLOW, _ax, _tc, shards, spawnBit } from './debris.js';
import { SNX } from '../fx/wind.js';
import { floorUnder } from '../weapons/shells.js';
import { _up } from '../cams/bulletCam.js';

/* ---- Voronoi: cells clipped from a rectangle by the half-planes between seeds ---- */
function clipPoly(poly, nx, ny, c) { // keep nx*x + ny*y <= c
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function voronoi(pts, x0, y0, x1, y1) {
  const rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return pts.map((p, i) => {
    let poly = rect;
    for (let j = 0; j < pts.length && poly.length > 2; j++) {
      if (j === i) continue; const q = pts[j], nx = q[0] - p[0], ny = q[1] - p[1];
      if (nx * nx + ny * ny < 1e-12) continue;
      poly = clipPoly(poly, nx, ny, nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2);
    }
    return poly;
  });
}
// seeds in jittered rings round the impact: small cells at the centre, long ones further out, so the edges read as
// the radial and concentric cracks of laminated glass
function ringSeeds(cx, cy, r0, grow, rings, R = Math.random) {
  const pts = [[cx, cy]]; let r = r0;
  for (let k = 0; k < rings; k++) { const n = 5 + k * 2, a0 = R() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + (i + (R() - .5) * .7) / n * 6.283, rr = r * (.8 + R() * .4); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } r *= grow; }
  return pts;
}

/* ---- glass: clear, mirrored or refracting panes; windscreens craze in a Voronoi web, the rest burst into Voronoi shards ---- */
const panes = [];
const { viewportSharedTexture, screenUV, texture: tslTex, uv: tslUv, vec2, vec3 } = THREE.TSL;
const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: .03, metalness: .3, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false });
const glassMirror = new THREE.MeshStandardMaterial({ color: 0xa9c4d2, roughness: .02, metalness: .95, envMapIntensity: 1.4, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false });
envUsers.push(glassMirror);
// old, wavy glass bends whatever is behind it: the screen behind the pane is sampled through a rippled offset
const waveTex = (() => {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, u = x / S, v = y / S; d[i] = 128 + 127 * SNX(u * 4, v * 7, 1.3); d[i + 1] = 128 + 127 * SNX(u * 4 + 9, v * 7, 4.1); d[i + 2] = 128; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const glassRefract = (() => {
  const m = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: .04, metalness: .1, envMapIntensity: .9, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const off = tslTex(waveTex, tslUv().mul(vec2(2.2, 1.4))).xy.sub(.5).mul(.05);
  m.emissiveNode = viewportSharedTexture(screenUV.add(off)).rgb.mul(vec3(.82, .9, .95));
  return m;
})();
envUsers.push(glassRefract);
const pickGlass = () => { const r = Math.random(); return r < .4 ? glassMirror : r < .75 ? glassRefract : glassMat; };
function addPane(parent, geo, pos, rot, hp, owner) {
  const mat = pickGlass(), m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.rotation.copy(rot); m.renderOrder = 2; parent.add(m); m.updateMatrixWorld(true);
  const { width: w, height: h } = geo.parameters;
  const pane = { m, w, h, r: Math.hypot(w, h) / 2, hp, hp0: hp, owner, mat0: mat, ov: null }; panes.push(pane); return pane;
}
const _inv = new THREE.Matrix4(), _lo = V(), _ld = V(), _wp = V();
function glassHit(o, d, tEnd, box, pw) {
  for (const g of panes) {
    if (g.hp <= 0) continue;
    _wp.setFromMatrixPosition(g.m.matrixWorld);
    const lim = tEnd + (g.owner && g.owner === box ? 3.4 : .25);
    const along = _wp.x * d.x + _wp.y * d.y + _wp.z * d.z - (o.x * d.x + o.y * d.y + o.z * d.z);
    if (along < -g.r || along > lim + g.r || _wp.distanceToSquared(o) - along * along > g.r * g.r) continue;
    _inv.copy(g.m.matrixWorld).invert(); _lo.copy(o).applyMatrix4(_inv); _ld.copy(d).transformDirection(_inv);
    if (Math.abs(_ld.z) < 1e-4) continue;
    const t = -_lo.z / _ld.z; if (t < 0 || t > lim) continue;
    if (Math.abs(_lo.x + _ld.x * t) > g.w / 2 || Math.abs(_lo.y + _ld.y * t) > g.h / 2) continue;
    hitPane(g, o.clone().addScaledVector(d, t), d, pw);
  }
}
// the crazing is drawn onto the pane's own overlay, centred where each bullet struck
function crackPane(g, lx, ly) {
  if (!g.ov) {
    const L = 420, W = Math.round(g.w >= g.h ? L : L * g.w / g.h), H = Math.round(g.h >= g.w ? L : L * g.h / g.w), c = document.createElement('canvas'); c.width = W; c.height = H;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const ov = new THREE.Mesh(g.m.geometry, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ov.position.z = .002; ov.renderOrder = 3; g.m.add(ov); g.ov = ov; g.cc = c; g.ct = t;
  }
  g.ov.visible = true;
  const c = g.cc, W = c.width, H = c.height, cx = (lx / g.w + .5) * W, cy = (.5 - ly / g.h) * H, ctx = c.getContext('2d'), sc = W / g.w; // pixels per metre
  const pts = ringSeeds(cx, cy, .012 * sc, 1.45, 9), inner = pts.length, rOut = .012 * Math.pow(1.45, 9) * sc;
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rand(-.08, .08), r = rOut * rand(.95, 1.25); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const cells = voronoi(pts, -W, -H, 2 * W, 2 * H);
  ctx.lineCap = ctx.lineJoin = 'round';
  cells.forEach((poly, i) => {
    if (i >= inner || poly.length < 3) return; const d = Math.hypot(pts[i][0] - cx, pts[i][1] - cy) / sc, a = clamp(1.05 - d * 2.2, .22, 1);
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; ctx.lineWidth = clamp(2.6 - d * 2.2, .7, 2.6);
    ctx.beginPath(); poly.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
  });
  for (let k = 0; k < 9; k++) { // long runner cracks reaching out to the frame
    let a = rand(0, 6.283), x = cx, y = cy; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 14; s++) { a += rand(-.3, .3); const L = rand(.03, .07) * sc; x += Math.cos(a) * L; y += Math.sin(a) * L; ctx.lineTo(x, y); } ctx.stroke();
  }
  const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, .05 * sc); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(cx - .05 * sc, cy - .05 * sc, .1 * sc, .1 * sc);
  g.ct.needsUpdate = true;
}
// shards: each a Voronoi cell of the pane, flying out in bullet-time, then lying flat and wearing away
const shardMat = new THREE.MeshStandardMaterial({ color: 0xbcd6e2, roughness: .03, metalness: .85, envMapIntensity: 1.3, transparent: true, opacity: .58, side: THREE.DoubleSide, depthWrite: false });
envUsers.push(shardMat);
const gShards = [];
for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), shardMat); m.visible = false; m.castShadow = true; m.renderOrder = 2; scene.add(m); gShards.push({ m, v: V(), w: V(), life: 0, rest: false, r: .05 }); }
let gShardI = 0;
const _sq = new THREE.Quaternion(), _sp = V(), _sn = V();
function shatterPane(g, p, d) {
  g.m.updateMatrixWorld(true); _inv.copy(g.m.matrixWorld).invert(); const lp = p.clone().applyMatrix4(_inv), hw = g.w / 2, hh = g.h / 2;
  const n = clamp(Math.round(g.w * g.h * 30), 12, 42), pts = [];
  for (let i = 0; i < n; i++) {
    if (i < n * .55) { const a = rand(0, 6.283), r = Math.pow(Math.random(), 1.7) * Math.max(g.w, g.h) * .5; pts.push([clamp(lp.x + Math.cos(a) * r, -hw, hw), clamp(lp.y + Math.sin(a) * r, -hh, hh)]); }
    else pts.push([rand(-hw, hw), rand(-hh, hh)]);
  }
  const cells = voronoi(pts, -hw, -hh, hw, hh);
  g.m.getWorldQuaternion(_sq); _sn.set(0, 0, 1).applyQuaternion(_sq); if (_sn.dot(d) > 0) _sn.negate(); // _sn: towards the shooter
  const veh = g.owner && g.owner.veh, dv = veh ? d.clone().addScaledVector(_sn, 2 * Math.abs(d.dot(_sn))) : d.clone().multiplyScalar(.7).addScaledVector(_sn, -.15);
  for (const poly of cells) {
    if (poly.length < 3) continue;
    let cx = 0, cy = 0; for (const q of poly) { cx += q[0]; cy += q[1]; } cx /= poly.length; cy /= poly.length;
    const sh = gShards[gShardI++ % gShards.length]; sh.m.geometry.dispose();
    sh.m.geometry = new THREE.ShapeGeometry(new THREE.Shape(poly.map(q => new THREE.Vector2(q[0] - cx, q[1] - cy))));
    let r = 0; for (const q of poly) r = Math.max(r, Math.hypot(q[0] - cx, q[1] - cy)); sh.r = r;
    _sp.set(cx, cy, 0).applyMatrix4(g.m.matrixWorld); sh.m.position.copy(_sp); sh.m.quaternion.copy(_sq); sh.m.scale.setScalar(1);
    const near = Math.max(0, 1 - Math.hypot(cx - lp.x, cy - lp.y) / 1.1);
    sh.v.copy(dv).multiplyScalar(rand(.1, .9) + near * 2.6).addScaledVector(_sn, rand(.15, .9)).add(V(gauss() * .45, rand(-.4, .7), gauss() * .45));
    sh.w.set(gauss(), gauss(), gauss()).multiplyScalar(rand(2, 7) * (1 + near * 1.5)); sh.life = rand(14, 22); sh.rest = false; sh.m.visible = true;
  }
}
function updateGlassShards(dt) {
  const sdt = dt * SLOW;
  for (const sh of gShards) {
    if (!sh.m.visible) continue;
    sh.life -= dt; if (sh.life <= 0) { sh.m.visible = false; continue; }
    if (sh.life < 2.5) sh.m.scale.setScalar(sh.life / 2.5); // worn down and kicked away
    if (sh.rest) continue;
    sh.v.y -= 9.8 * sdt; sh.m.position.addScaledVector(sh.v, sdt);
    const sp = sh.w.length(); if (sp > 1e-3) { _sq.setFromAxisAngle(_ax.copy(sh.w).divideScalar(sp), sp * sdt); sh.m.quaternion.premultiply(_sq); }
    const f = floorUnder(sh.m.position.x, sh.m.position.z, sh.m.position.y) + .004;
    if (sh.m.position.y < f) {
      sh.m.position.y = f;
      if (sh.v.y < -1.2) { sh.v.y *= -.22; sh.v.x *= .5; sh.v.z *= .5; sh.w.multiplyScalar(.5); }
      else { sh.rest = true; _ax.set(0, 0, 1).applyQuaternion(sh.m.quaternion); sh.m.quaternion.premultiply(_sq.setFromUnitVectors(_ax, _ax.y >= 0 ? _up : V(0, -1, 0))); }
    }
  }
}
function clearGlass() { for (const sh of gShards) sh.m.visible = false; for (const g of panes) { if (g.ov) { g.ov.visible = false; g.cc.getContext('2d').clearRect(0, 0, g.cc.width, g.cc.height); g.ct.needsUpdate = true; } } }
const _pn = V(), _pp = V();
function hitPane(g, p, d, pw) {
  g.hp -= pw > 1.6 ? 2 : 1;
  _pn.set(0, 0, 1).transformDirection(g.m.matrixWorld);
  if (g.hp > 0) { // laminated glass crazes round each hit and stays in the frame
    _inv.copy(g.m.matrixWorld).invert(); _lo.copy(p).applyMatrix4(_inv); crackPane(g, _lo.x, _lo.y); SFX.crack(p);
    for (let i = 0; i < 9; i++) { const sz = rand(.015, .04); spawnBit(shards, p, V(d.x * rand(.5, 2.4) + gauss(), rand(.2, 1.4), d.z * rand(.5, 2.4) + gauss()), sz, sz * rand(.6, 1.2), 1, _tc.set(0xffffff), rand(5, 8)); }
    return;
  }
  g.m.visible = false; SFX.glass(p);
  shatterPane(g, p, d);
  for (let i = 0; i < 14; i++) { // and a glitter of crumbs
    _pp.set(rand(-g.w / 2, g.w / 2), rand(-g.h / 2, g.h / 2), 0).applyMatrix4(g.m.matrixWorld);
    const v = d.clone().multiplyScalar(rand(.6, 3)).addScaledVector(_pn, gauss() * 1.2).add(V(gauss() * .6, rand(-.2, 1), gauss() * .6)), s = rand(.01, .035);
    spawnBit(shards, _pp, v, s, s * rand(.6, 1.2), 1, _tc.set(0xffffff).multiplyScalar(rand(.85, 1.1)), rand(7, 11));
  }
}

export { addPane, clearGlass, gShards, glassHit, hitPane, panes, screenUV, shatterPane, updateGlassShards, vec3, viewportSharedTexture };
