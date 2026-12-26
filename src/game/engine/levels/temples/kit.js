import '../hostage/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, level, pickR, put, solid, tplane, wire } from '../builder.js';
import { ctex, stdc } from '../../world/dhakaTextures.js';
import { PIGEON } from '../roof/kit.js';
import { brkProp, hosRail } from '../hostage/kit.js';
import { addPane } from '../../physics/glass.js';

/* ==== Hostage levels kit, part two (১৪ প্যাগোডা in a Buddhist vihara, ১৫ ঢাকেশ্বরী at Dhakeshwari temple) ====
   Built on the রথ / চেতনা kit above: the same mission (HOS), breakables (BRK), dives and doves. Holy things (the stupa and the
   chaitya on the altar, the sanctum doors of the temple, the four small Shiva temples) are solids flagged nomark: no holes, no chips,
   no posters, and none of them can be broken. No figure of a deity or of the Buddha is drawn, and no scripture or sacred writing. ---- */
function tmpMats() {
  if (tmpMats.m) return tmpMats.m;
  const glow = (c, e = 1.6) => { const m = stdc(c, { emissive: c, emissiveIntensity: e, roughness: .5 }); m.ei0 = e; return m; };
  const plain = (base, spots, tile = 3) => tex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); stains(g, s, 22, spots, .03, .09, 8, 50); grain(g, s, 14); }, tile);
  const tiles = (a, b, tile = 2) => tex(256, (g, s) => { const n = 4, c = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * c, j * c, c, c); } g.strokeStyle = 'rgba(40,30,20,.22)'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * c, 0); g.lineTo(i * c, s); g.moveTo(0, i * c); g.lineTo(s, i * c); g.stroke(); } stains(g, s, 10, '90,70,50', .03, .06, 6, 30); grain(g, s, 8); }, tile);
  // amber window glass in a plain lattice (pagoda)
  const lattice = k => ctex(128, 256, (g, w, h) => {
    g.fillStyle = k ? '#e9b24a' : '#f2c869'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,250,220,.35)'; for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    g.strokeStyle = '#6b3a12'; g.lineWidth = 4; for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
  // a red and yellow grille (temple): lozenges in a frame
  const grille = k => ctex(128, 256, (g, w, h) => {
    g.fillStyle = '#f4dc8c'; g.fillRect(0, 0, w, h); const cols = ['#d9472b', '#f0a12a', '#3f8f5a'];
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = cols[(x / 32 + y / 32 + k) % 3]; g.beginPath(); g.moveTo(x + 16, y + 3); g.lineTo(x + 29, y + 16); g.lineTo(x + 16, y + 29); g.lineTo(x + 3, y + 16); g.fill(); }
    g.strokeStyle = '#5a2414'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
  });
  // gold rays behind the altar: a sunburst and nothing else
  const rays = ctex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a1f16'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; g.fillStyle = i % 2 ? '#e2b347' : '#c9902c'; g.beginPath(); g.moveTo(w / 2, h * .62); g.lineTo(w / 2 + Math.cos(a) * 300, h * .62 + Math.sin(a) * 300); g.lineTo(w / 2 + Math.cos(a + .09) * 300, h * .62 + Math.sin(a + .09) * 300); g.fill(); }
    const gr = g.createRadialGradient(w / 2, h * .62, 10, w / 2, h * .62, 120); gr.addColorStop(0, 'rgba(255,236,170,.9)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  // a painted border of scallops and dots (temple walls)
  const frieze = ctex(512, 64, (g, w, h) => { g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c14e'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, 0, 15, 0, Math.PI); g.fill(); } g.fillStyle = '#fff4d6'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, 44, 5, 0, 7); g.fill(); } g.fillStyle = '#7a1c12'; g.fillRect(0, h - 6, w, 6); });
  frieze.wrapS = THREE.RepeatWrapping;
  const m = tmpMats.m = {
    templeYellow: std(plain('#e9b43c', '150,90,20', 4)), vermilion: std(plain('#b8382a', '90,20,10', 3)), ochre: std(plain('#b9572f', '90,30,10', 3)),
    cream: std(plain('#efe2c2', '140,110,70', 4)), white: std(plain('#f4f1e8', '150,150,130', 4)), maroonP: std(plain('#7d2a22', '50,15,10', 3)),
    floorRed: std(tiles('#8e3a2c', '#a24a36', 1.2), { roughness: .35 }), floorChk: std(tiles('#efece4', '#3a3a3c', 1.0), { roughness: .3 }),
    roofRed: std(plain('#8a2a1e', '50,10,5', 2), { roughness: .6 }), roofGold: stdc(0xc99a3a, { roughness: .35, metalness: .7, emissive: 0x5a3a0c, emissiveIntensity: .4 }),
    gold: stdc(0xd9ab3e, { roughness: .3, metalness: .75, emissive: 0x6a4410, emissiveIntensity: .45 }), bronze: stdc(0x8a6a2e, { roughness: .35, metalness: .8 }), brass: stdc(0xc9a24a, { roughness: .3, metalness: .85 }),
    saffron: stdc(0xe8891c, { roughness: .85, side: THREE.DoubleSide }), lotus: stdc(0xe68aa8, { roughness: .7 }), marigold: stdc(0xf29b1a, { roughness: .8 }), marigoldR: stdc(0xd8501a, { roughness: .8 }),
    leaf: stdc(0x3c7a35, { roughness: .9 }), basalt: stdc(0x2a2826, { roughness: .6 }), brick: std(plain('#9c4a32', '60,25,15', 2)),
    mat: std(tex(128, (g, s) => { g.fillStyle = '#b5893f'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 4) { g.fillStyle = `rgba(90,60,20,${rand(.1, .3)})`; g.fillRect(0, y, s, 1.5); } g.fillStyle = '#7a2a1c'; g.fillRect(0, 0, s, 8); g.fillRect(0, s - 8, s, 8); }, 1), { roughness: 1 }),
    lattice: [0, 1].map(k => new THREE.MeshStandardMaterial({ map: lattice(k), roughness: .3, transparent: true, opacity: .9, side: THREE.DoubleSide, emissive: 0x3a2a10, emissiveIntensity: .4 })),
    grille: [0, 1].map(k => new THREE.MeshStandardMaterial({ map: grille(k), roughness: .4, transparent: true, opacity: .92, side: THREE.DoubleSide, emissive: 0x2a2010, emissiveIntensity: .35 })),
    rays: new THREE.MeshStandardMaterial({ map: rays, roughness: .45, metalness: .3, emissive: 0x3a2008, emissiveIntensity: .5 }),
    frieze: std(frieze, { roughness: .6 }),
    flags: [0x2f5fb3, 0xf2c12e, 0xc8302c, 0xf4f2ea, 0xe8862a].map(c => stdc(c, { roughness: .9, side: THREE.DoubleSide })),
    pennant: stdc(0xc8302c, { roughness: .9, side: THREE.DoubleSide }),
    paper: [glow(0xd83a2a, 1.1), glow(0xf2c14e, 1.1), glow(0xfff2d6, 1.0)],
    flame: glow(0xffb347, 3), wick: glow(0xfff1c8, .7),
  };
  return m;
}

/* ---- the galleries (দোতলা) of both halls, built like রথ's: side galleries, a loft over the door, two flights of stairs beside the
   door along the front wall, breakable railings. o: WX (outer face of the side walls), GE (inner edge of the side galleries),
   GY/GT (underside / floor of the galleries), GZ0/GZ1 (back / front ends of the side galleries), deck/top/edge/step materials,
   rail (materials for hosRail: wood, woodDark, woodLight) ---- */
function hosUpper(o) {
  const ZF = o.ZF ?? 6, IW = o.WX - .25, { GY, GT, GZ0, GZ1, GE } = o, NS = 16, RISE = GT / NS, RUN = .33, SX0 = 3.7, SX1 = SX0 + NS * RUN;
  const ZS = ZF - .25, ZL = ZS - 1.25; // the stair strip runs from ZL to ZS along the front wall; the loft from GZ1 to ZL
  for (const sx of [-1, 1]) {
    const w = IW - GE, cx = sx * (GE + IW) / 2, zc = (GZ0 + GZ1) / 2;
    put(boxGeo(w, .3, GZ1 - GZ0), o.deck, cx, GY + .15, zc); solid(cx, zc, w, GZ1 - GZ0, .3, GY, 'roof').mat = o.deck;
    put(tplane(w, GZ1 - GZ0), o.top, cx, GT + .004, zc, -Math.PI / 2);
    put(boxGeo(.32, .55, GZ1 - GZ0 + .3), o.edge, sx * GE, GY - .1, zc);
  }
  const cw = IW - .1 - SX1;
  for (const [x, z, w, d] of [[0, (GZ1 + ZL) / 2, 2 * IW - .2, ZL - GZ1], [0, (ZL + ZS) / 2, 2 * (SX0 - .1), ZS - ZL], [-(SX1 + IW - .1) / 2, (ZL + ZS) / 2, cw, ZS - ZL], [(SX1 + IW - .1) / 2, (ZL + ZS) / 2, cw, ZS - ZL]]) {
    put(boxGeo(w, .3, d), o.deck, x, GY + .15, z); solid(x, z, w, d, .3, GY, 'roof').mat = o.deck; put(tplane(w, d), o.top, x, GT + .004, z, -Math.PI / 2);
  }
  put(boxGeo(2 * IW - .2, .55, .32), o.edge, 0, GY - .1, GZ1 + .1);
  const ZM = (ZL + ZS) / 2, rl = SX1 - SX0 + .12, rc = (SX0 - .1 + SX1 + .02) / 2;
  for (const sx of [-1, 1]) {
    for (let k = 0; k < NS; k++) box(sx * (SX0 + RUN * (k + .5)), ZM, RUN, ZS - ZL - .1, RISE * (k + 1), k % 2 ? o.step[0] : o.step[1], 0, 'crate');
    solid(sx * rc, ZL, rl, .1, .9, GT, 'wall').mat = o.rail.woodDark; put(boxGeo(rl, .08, .1), o.rail.woodDark, sx * rc, GT + .86, ZL);
    for (let k = 0; k < 15; k++) put(new THREE.CylinderGeometry(.025, .03, .9, 6), o.rail.woodLight, sx * (SX0 + .1 + k * .36), GT + .45, ZL);
    const hr = new THREE.Group(), L = Math.hypot(NS * RUN, GT); hr.add(Mesh(boxGeo(L, .07, .07), o.rail.woodDark, 0, 0, 0)); hr.position.set(sx * (SX0 + NS * RUN / 2), GT / 2 + .9, ZL + .12); hr.rotation.z = sx * Math.atan2(GT, NS * RUN); bake(hr);
    for (let k = 0; k < NS; k += 2) put(new THREE.CylinderGeometry(.022, .022, .9, 6), o.rail.woodLight, sx * (SX0 + RUN * (k + .5)), RISE * (k + 1) + .45, ZL + .12);
  }
  for (const sx of [-1, 1]) {
    const n = 12, L = (GZ1 - GZ0) / n; for (let k = 0; k < n; k++) hosRail(o.rail, sx * (GE + .05), GZ0 + L * (k + .5), L, Math.PI / 2, GT);
    const bw = (IW - .1 - GE) / 2; for (let k = 0; k < 2; k++) hosRail(o.rail, sx * (GE + .1 + bw * (k + .5)), GZ0 + .07, bw, 0, GT);
  }
  { const n = Math.max(4, Math.round(2 * GE / 2.2)), L = 2 * GE / n; for (let k = 0; k < n; k++) hosRail(o.rail, -GE + L * (k + .5), GZ1 + .1, L, 0, GT); }
  return { GY, GT, IW, ZL, ZS };
}
const HOS_GAL_PAGODA = { y: 4.6, ex: 6.5, z0: -23.4, z1: 2.1, rz: 2.6, rx: 6 }, HOS_GAL_TEMPLE = { y: 4.6, ex: 8.5, z0: -23.4, z1: 2.1, rz: 2.6, rx: 8 };

/* ---- fittings for the two new halls ---- */
// a paper lantern on a cord (pagoda): shoot the cord or the lantern and it drops, still glowing for a moment
function hosLantern(T, x, y, z, k = 0, r = .32, light = 0, cord = .8) {
  const g = new THREE.Group(), p = T.paper[k % T.paper.length].clone(); p.ei0 = T.paper[k % T.paper.length].ei0;
  const body = new THREE.SphereGeometry(r, 14, 10); body.scale(1, 1.25, 1); g.add(Mesh(body, p, 0, 0, 0));
  for (const s of [-1, 1]) g.add(Mesh(new THREE.CylinderGeometry(r * .45, r * .45, .06, 12), T.maroonP, 0, s * r * 1.22, 0));
  for (let i = 0; i < 6; i++) g.add(Mesh(new THREE.CylinderGeometry(.008, .008, .3, 4), T.saffron, Math.cos(i) * r * .3, -r * 1.22 - .17, Math.sin(i) * r * .3));
  g.add(Mesh(new THREE.CylinderGeometry(.008, .008, cord, 4), T.basalt, 0, r * 1.22 + cord / 2, 0));
  let L = null; if (light) { L = new THREE.PointLight(0xffc890, light, 14, 1.7); g.add(L); }
  return brkProp(g, { x, y, z, kind: 'lantern', hp: .8, hang: true, mass: 1.2, size: [r * 2.1, r * 2.6, r * 2.1], light: L, bulbs: p, m: 'c-fit', shadow: false, name: 'ফানুস' });
}
// a low wooden reading desk (pagoda) or a plain chowki: low cover that is knocked flying when it breaks
function hosDesk(T, x, z, L, ry = 0, col) {
  const g = new THREE.Group(), w = col || T.maroonP;
  g.add(Mesh(boxGeo(L, .06, .5), w, 0, .18, 0));
  for (const sx of [-L / 2 + .08, L / 2 - .08]) g.add(Mesh(boxGeo(.08, .36, .46), w, sx, -.03, 0));
  g.add(Mesh(boxGeo(L - .2, .04, .04), T.gold, 0, .14, .25));
  return brkProp(g, { x, y: .21, z, ry, kind: 'desk', hp: 4, mass: 18, size: [L, .42, .5], m: 'crate', mat: w, name: 'নিচু টেবিল' });
}
// a brass bell on a bar (temple doorway): decoration only, never shot down
function tmpBell(T, x, y, z, s = 1) {
  put(new THREE.CylinderGeometry(.01, .01, .35 * s, 4), T.basalt, x, y + .18 * s, z);
  const b = new THREE.CylinderGeometry(.05 * s, .14 * s, .22 * s, 12, 1, true); put(b, T.brass, x, y - .1 * s, z);
  put(new THREE.SphereGeometry(.05 * s, 8, 6, 0, 6.283, 0, Math.PI / 2), T.brass, x, y + .01 * s, z);
}
// a string of small flags (pagoda) between two points
function tmpFlags(T, a, b, sag, n = 16) {
  wire(a, b, sag, 12);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), z = a.z + (b.z - a.z) * t;
    put(new THREE.PlaneGeometry(.26, .34), T.flags[i % T.flags.length], x, y - .19, z, 0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0);
  }
}
// a marigold garland hung between two points (temple)
function tmpGarland(T, a, b, sag, n = 22) {
  for (let i = 0; i <= n; i++) { const t = i / n; put(new THREE.SphereGeometry(.05, 6, 5), i % 3 ? T.marigold : T.marigoldR, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t); }
}
// a row of clay lamps on a ledge: little flames, no light of their own
function tmpLamps(T, x0, x1, y, z, n) { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + .5) / n; put(new THREE.CylinderGeometry(.05, .035, .04, 8), T.brick, x, y + .02, z); put(new THREE.SphereGeometry(.018, 6, 5), T.flame, x, y + .07, z); } }
// a tiered roof (pagoda spire): square tiers that shrink upward, each a shallow pyramid over a gold neck
function tmpTiers(T, x, y, z, r0, n, dr, th, mat) {
  let yy = y;
  for (let i = 0; i < n; i++) {
    const r = r0 - i * dr;
    put(new THREE.ConeGeometry(r * 1.414, th, 4, 1, true), mat || T.roofRed, x, yy + th / 2, z, 0, Math.PI / 4, 0);
    put(boxGeo(r * 1.3, .12, r * 1.3), T.gold, x, yy + .02, z);
    yy += th * .62; put(boxGeo(r * .75, th * .5, r * .75), T.white, x, yy + th * .25, z); yy += th * .45;
  }
  return yy;
}
// the side walls of a hall: two rows of arched windows (under the galleries and above them), glass panes that break
function tmpSideWalls(o) {
  const { WX, ZF, ZB, HT, WINZ, LOW, W1, B2, W2, mat, panes, trim } = o;
  for (const sx of [-1, 1]) {
    const zc = (ZF + ZB) / 2, len = ZF - ZB + .5;
    box(sx * WX, zc, .5, len, LOW, mat); box(sx * WX, zc, .5, len, B2 - W1, mat, W1); box(sx * WX, zc, .5, len, HT - W2, mat, W2);
    const edges = [ZB - .25]; for (const wz of WINZ) edges.push(wz - .7, wz + .7); edges.push(ZF + .25);
    for (let k = 0; k < edges.length; k += 2) { const z0 = edges[k], z1 = edges[k + 1]; if (z1 - z0 < .05) continue; for (const [y0, y1] of [[LOW, W1], [B2, W2]]) box(sx * WX, (z0 + z1) / 2, .5, z1 - z0, y1 - y0, mat, y0); }
    for (const wz of WINZ) for (const [yc, hh, top] of [[(LOW + W1) / 2, W1 - LOW, W1], [(B2 + W2) / 2, W2 - B2, W2]]) {
      const pn = addPane(level, new THREE.PlaneGeometry(1.4, hh), V(sx * WX, yc, wz), new THREE.Euler(0, sx * Math.PI / 2, 0), 3, null);
      pn.m.material = pn.mat0 = panes[Math.abs(Math.round(wz * 7 + sx * 3 + top)) % panes.length];
      put(new THREE.TorusGeometry(.7, .07, 6, 16, Math.PI), trim, sx * (WX - .27), top, wz, 0, Math.PI / 2, 0);
      put(new THREE.TorusGeometry(.7, .07, 6, 16, Math.PI), trim, sx * (WX + .27), top, wz, 0, Math.PI / 2, 0);
    }
    for (const wz of WINZ) for (const ss of [-1, 1]) PIGEON.perches.push({ p: V(sx * (WX + .3), LOW + .04, wz + ss * .3), used: null });
  }
}
// the front wall with its doorway (3.5 m wide, 4.2 high) and the two leaves that swing in when the police break in
function tmpFrontWall(L, o) {
  const { WX, ZF, HT, mat, door, iron } = o, IW = WX - .25;
  box(-(1.75 + IW) / 2, ZF, IW - 1.75, .5, HT, mat); box((1.75 + IW) / 2, ZF, IW - 1.75, .5, HT, mat); box(0, ZF, 3.5, .5, HT - 4.2, mat, 4.2);
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.add(Mesh(boxGeo(1.75, 4.2, .12), door, -sx * .875, 2.1, 0)); for (let k = 0; k < 3; k++) g.add(Mesh(boxGeo(1.4, .08, .14), iron, -sx * .875, .9 + k * 1.3, 0));
    g.position.set(sx * 1.75, 0, ZF); level.add(g); L.hostage.doors.push({ g, closed: 0, open: sx * -1.45 });
  }
  L.hostage.doorSolids.push(solid(0, ZF, 3.5, .5, 4.2, 0, 'crate'));
}
// town houses beyond the compound wall, and the wall itself with a gap for the gate (|x| < gx)
function tmpCompound(M, R, mat, top, gx = 3, seed = 0) {
  const w = 36.75 - gx;
  for (const [x, z, ww, d] of [[-(gx + 36.75) / 2, 36.5, w, .5], [(gx + 36.75) / 2, 36.5, w, .5], [0, -36.5, 73.5, .5], [-36.5, 0, .5, 73.5], [36.5, 0, .5, 73.5]]) { box(x, z, ww, d, 2.8, mat); if (top) put(boxGeo(ww + .04, .14, d + .04), top, x, 2.87, z); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + seed, r = 48 + R() * 6, h = 8 + R() * 14, ww = 8 + R() * 8; put(boxGeo(ww, h, ww), pickR(R, M.facades), Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, -a, 0); }
  for (let x = -34; x <= 34; x += 4) if (Math.abs(x) > gx + 1) PIGEON.perches.push({ p: V(x + R(), 2.95, 36.5), used: null });
}

/* ---- the sacred figures (added on Saimon's ask, 2026-12-26): drawn simply and respectfully, decoration only. They have no collision
   of their own and sit behind solids flagged nomark (the altar block, the sanctum's brass grille), so a round never reaches them ---- */
const _tfu = V(0, 1, 0), _tfq = new THREE.Quaternion();
// a limb from a to b (local points) as a capsule of radius r
function tmpLimb(g, mat, a, b, r) {
  const d = b.clone().sub(a), L = d.length(), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.01, L - 2 * r), 4, 8), mat);
  m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.copy(_tfq.setFromUnitVectors(_tfu, d.normalize())); g.add(m); return m;
}
// the Buddha seated in meditation on a lotus, hands resting in his lap, in gold; s = scale (1 is about 1.65 m from seat to crown)
function tmpBuddha(T, x, y, z, s = 1, ry = 0) {
  const g = new THREE.Group(), G = T.gold, E = (sx, sy, sz, px, py, pz, r = 1) => { const o = new THREE.SphereGeometry(r, 18, 12); o.scale(sx, sy, sz); g.add(Mesh(o, G, px, py, pz)); };
  E(.62, .2, .42, 0, .13, .02); // the crossed legs
  for (const sx of [-1, 1]) { E(.2, .13, .2, sx * .42, .13, .16); E(.11, .05, .16, sx * .16, .25, .2); } // knees, the soles turned up
  E(.32, .46, .23, 0, .64, 0); // the body
  E(.36, .12, .25, 0, .95, -.01); // the shoulders
  { const robe = new THREE.TorusGeometry(.28, .035, 6, 18, Math.PI * .9); g.add(Mesh(robe, G, -.02, .78, .03, .3, 0, 2.2)); } // the robe's fold over the left shoulder
  for (const sx of [-1, 1]) { tmpLimb(g, G, V(sx * .34, .92, 0), V(sx * .38, .5, .08), .075); tmpLimb(g, G, V(sx * .38, .5, .08), V(sx * .1, .33, .22), .065); }
  E(.2, .06, .13, 0, .32, .23); // the hands, one resting in the other
  g.add(Mesh(new THREE.CylinderGeometry(.085, .1, .16, 12), G, 0, 1.08, 0));
  E(.19, .225, .2, 0, 1.31, .01); // the head
  { const hair = new THREE.SphereGeometry(.2, 16, 10, 0, 6.283, 0, Math.PI * .48); g.add(Mesh(hair, G, 0, 1.35, -.005)); for (let i = 0; i < 26; i++) { const a = i * 2.4, b = .15 + (i % 7) * .09; g.add(Mesh(new THREE.SphereGeometry(.028, 6, 5), G, Math.sin(a) * Math.sin(b * 3) * .19, 1.37 + Math.cos(b * 3) * .17, Math.cos(a) * Math.sin(b * 3) * .19)); } }
  E(.09, .08, .09, 0, 1.55, 0); g.add(Mesh(new THREE.ConeGeometry(.04, .18, 10), G, 0, 1.69, 0)); // the crown of the head and its flame
  for (const sx of [-1, 1]) E(.035, .12, .05, sx * .195, 1.24, -.01); // the long ears
  for (const sx of [-1, 1]) g.add(Mesh(new THREE.BoxGeometry(.06, .008, .01), T.basalt, sx * .07, 1.32, .195)); // the eyes, closed in meditation
  g.add(Mesh(new THREE.TorusGeometry(.42, .03, 6, 32), G, 0, 1.3, -.22)); // a halo behind the head
  g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}
// a small gold chaitya (stupa) on a lotus
function tmpChaitya(T, x, y, z, s = 1) {
  const g = new THREE.Group(), G = T.gold;
  g.add(Mesh(new THREE.CylinderGeometry(.55, .6, .4, 20), G, 0, .2, 0));
  const d = new THREE.SphereGeometry(.56, 20, 10, 0, 6.283, 0, Math.PI / 2); d.scale(1, 1.4, 1); g.add(Mesh(d, G, 0, .4, 0));
  g.add(Mesh(boxGeo(.34, .2, .34), G, 0, 1.28, 0)); g.add(Mesh(new THREE.ConeGeometry(.2, 1.3, 14), G, 0, 2.02, 0));
  for (let k = 0; k < 5; k++) g.add(Mesh(new THREE.TorusGeometry(.17 - k * .025, .02, 6, 14), G, 0, 1.55 + k * .2, 0, Math.PI / 2));
  g.add(Mesh(new THREE.SphereGeometry(.06, 8, 6), G, 0, 2.7, 0));
  g.scale.setScalar(s); g.position.set(x, y, z); bake(g);
}
// Ma Durga as she is shown in Bengal: standing, ten arms fanned out holding her weapons, a red sari with a gold border, the tall
// gold crown, a golden face with large eyes and the third eye, her lion beside her, a painted arch (chalchitra) behind; s = scale (about 2.3 m)
function tmpDurgaMats(T) {
  if (tmpDurgaMats.m) return tmpDurgaMats.m;
  const face = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#f0b246'; g.beginPath(); g.ellipse(64, 66, 58, 62, 0, 0, 7); g.fill();
    g.strokeStyle = '#2a1408'; g.lineWidth = 3; g.fillStyle = '#fbf6ea';
    for (const sx of [-1, 1]) { // long almond eyes reaching to the temples, arched brows
      g.beginPath(); g.moveTo(64 + sx * 8, 62); g.quadraticCurveTo(64 + sx * 26, 48, 64 + sx * 50, 56); g.quadraticCurveTo(64 + sx * 26, 72, 64 + sx * 8, 62); g.fill(); g.stroke();
      g.fillStyle = '#1a0e06'; g.beginPath(); g.arc(64 + sx * 24, 60, 6.5, 0, 7); g.fill(); g.fillStyle = '#fbf6ea';
      g.beginPath(); g.moveTo(64 + sx * 8, 44); g.quadraticCurveTo(64 + sx * 28, 32, 64 + sx * 52, 44); g.stroke();
    }
    g.fillStyle = '#fbf6ea'; g.beginPath(); g.ellipse(64, 34, 4, 10, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1a0e06'; g.beginPath(); g.arc(64, 34, 2.6, 0, 7); g.fill(); // the third eye
    g.fillStyle = '#c0141e'; g.beginPath(); g.arc(64, 20, 4, 0, 7); g.fill();
    g.strokeStyle = '#8a4a1a'; g.beginPath(); g.moveTo(64, 60); g.lineTo(60, 84); g.lineTo(66, 86); g.stroke();
    g.fillStyle = '#b0141c'; g.beginPath(); g.ellipse(64, 100, 9, 4.5, 0, 0, 7); g.fill();
  });
  const arch = ctex(256, 128, (g, w, h) => {
    g.fillStyle = '#7a1a12'; g.fillRect(0, 0, w, h);
    for (let r = 120; r > 20; r -= 14) { g.strokeStyle = r % 28 ? '#e8b84a' : '#f6efe0'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h, r, Math.PI, 0); g.stroke(); }
    for (let i = 0; i < 18; i++) { const a = Math.PI + i / 17 * Math.PI; g.fillStyle = i % 2 ? '#3f8f5a' : '#2f5fb3'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 112, h + Math.sin(a) * 112, 6, 0, 7); g.fill(); }
  });
  return tmpDurgaMats.m = { skin: stdc(0xf0b246, { roughness: .55 }), face: new THREE.MeshStandardMaterial({ map: face, roughness: .5, transparent: true }),
    sari: stdc(0xc0141e, { roughness: .7 }), border: stdc(0xe1b04a, { roughness: .35, metalness: .6, emissive: 0x5a3a0c, emissiveIntensity: .4 }), hair: stdc(0x141010, { roughness: .8 }),
    lion: stdc(0xe7c27a, { roughness: .7 }), mane: stdc(0xc98a3a, { roughness: .9 }), arch: new THREE.MeshStandardMaterial({ map: arch, roughness: .5, transparent: true, side: THREE.DoubleSide, emissive: 0x2a1006, emissiveIntensity: .4 }) };
}
function tmpDurga(T, x, y, z, s = 1, ry = 0) {
  const D = tmpDurgaMats(T), g = new THREE.Group(), G = T.gold, E = (m, sx, sy, sz, px, py, pz) => { const o = new THREE.SphereGeometry(1, 18, 12); o.scale(sx, sy, sz); g.add(Mesh(o, m, px, py, pz)); };
  // the painted arch behind her
  { const sh = new THREE.Shape(); sh.moveTo(-1.25, 0); sh.lineTo(1.25, 0); sh.absarc(0, 0, 1.25, 0, Math.PI, false); const geo = new THREE.ShapeGeometry(sh, 24); const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 1.25) / 2.5, p.getY(i) / 1.25); g.add(Mesh(geo, D.arch, 0, 1.15, -.35)); }
  // the sari, flaring to the feet, with its gold border; the blouse; the gold necklaces and the waistband
  g.add(Mesh(new THREE.CylinderGeometry(.2, .42, 1.15, 20), D.sari, 0, .58, 0)); g.add(Mesh(new THREE.TorusGeometry(.42, .03, 6, 24), D.border, 0, .04, 0, Math.PI / 2));
  g.add(Mesh(new THREE.TorusGeometry(.21, .03, 6, 20), D.border, 0, 1.14, 0, Math.PI / 2));
  E(D.sari, .23, .3, .17, 0, 1.38, 0); E(D.skin, .25, .1, .15, 0, 1.62, 0);
  { const pallu = new THREE.TorusGeometry(.26, .045, 6, 18, Math.PI * .8); g.add(Mesh(pallu, D.sari, .02, 1.3, .04, .25, 0, 2.3)); }
  for (const r of [.16, .2]) g.add(Mesh(new THREE.TorusGeometry(r, .02, 6, 20, Math.PI), D.border, 0, 1.62 - (r - .16) * 2, .06, -.4, 0, Math.PI));
  // the head: neck, the golden face, long black hair behind, the tall crown
  g.add(Mesh(new THREE.CylinderGeometry(.07, .08, .14, 12), D.skin, 0, 1.73, 0));
  E(D.skin, .17, .2, .16, 0, 1.92, 0); g.add(Mesh(new THREE.CircleGeometry(.17, 24), D.face, 0, 1.92, .158));
  g.add(Mesh(boxGeo(.4, .8, .06), D.hair, 0, 1.5, -.16));
  { const sh = new THREE.Shape(); sh.moveTo(-.24, 0); sh.lineTo(.24, 0); sh.lineTo(.17, .3); sh.quadraticCurveTo(0, .62, -.17, .3); sh.closePath(); g.add(Mesh(new THREE.ShapeGeometry(sh), G, 0, 2.04, .06)); g.add(Mesh(new THREE.ShapeGeometry(sh), G, 0, 2.04, -.06, 0, Math.PI, 0)); }
  g.add(Mesh(new THREE.CylinderGeometry(.18, .18, .07, 18), G, 0, 2.06, 0)); g.add(Mesh(new THREE.ConeGeometry(.05, .2, 8), G, 0, 2.62, 0));
  for (const sx of [-1, 1]) g.add(Mesh(new THREE.TorusGeometry(.04, .012, 6, 12), G, sx * .17, 1.86, .02, 0, Math.PI / 2, 0)); // earrings
  // ten arms in a fan, five each side, each with what it holds
  const holds = [
    (h, sx) => { g.add(Mesh(new THREE.CylinderGeometry(.015, .015, 1.5, 6), G, h.x - sx * .12, h.y - .25, h.z + .12, .5, 0, sx * .3)); const t = new THREE.Group(); for (const dx of [-.07, 0, .07]) t.add(Mesh(new THREE.ConeGeometry(.02, .16, 6), G, dx, .1, 0)); t.add(Mesh(boxGeo(.18, .02, .02), G, 0, .02, 0)); t.position.set(h.x - sx * .12 + sx * .2, h.y + .38, h.z - .2); t.rotation.set(-.5, 0, -sx * .3); g.add(t); }, // the trident, held low across her
    (h, sx) => g.add(Mesh(boxGeo(.035, .55, .01), T.brass, h.x + sx * .05, h.y + .3, h.z)), // the sword
    (h, sx) => g.add(Mesh(new THREE.TorusGeometry(.09, .018, 6, 18), G, h.x + sx * .06, h.y + .1, h.z)), // the discus
    (h, sx) => g.add(Mesh(new THREE.ConeGeometry(.05, .16, 10), D.lion, h.x + sx * .06, h.y + .08, h.z, 0, 0, sx * 1.2)), // the conch
    (h, sx) => { g.add(Mesh(new THREE.CylinderGeometry(.01, .01, .3, 4), T.leaf, h.x, h.y + .12, h.z)); g.add(Mesh(new THREE.SphereGeometry(.06, 8, 6), T.lotus, h.x, h.y + .3, h.z)); }, // the lotus
  ];
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    const a = (-.35 + k * .55) * sx, sh = V(sx * .22, 1.56, -.02 - k * .012), L = .58 + (k === 0 ? .05 : 0);
    const el = V(sh.x + sx * Math.cos(a * sx) * .3, sh.y + Math.sin(a * sx) * .3 - .05, sh.z + .04);
    const hd = V(sh.x + sx * Math.cos(a * sx + .25) * L, sh.y + Math.sin(a * sx + .25) * L, sh.z + .1);
    tmpLimb(g, D.skin, sh, el, .045); tmpLimb(g, D.skin, el, hd, .04); g.add(Mesh(new THREE.SphereGeometry(.05, 8, 6), D.skin, hd.x, hd.y, hd.z));
    g.add(Mesh(new THREE.TorusGeometry(.045, .012, 6, 12), G, el.x * .5 + hd.x * .5, el.y * .5 + hd.y * .5, el.z * .5 + hd.z * .5, Math.PI / 2, 0, 0));
    if (sx > 0 && k === 0) holds[0](hd, sx); else holds[(k + (sx > 0 ? 0 : 2)) % 4 + 1](hd, sx);
  }
  // her lion at her right side, looking out
  { const L = new THREE.Group(); const S = (m, sx, sy, sz, px, py, pz) => { const o = new THREE.SphereGeometry(1, 16, 10); o.scale(sx, sy, sz); L.add(Mesh(o, m, px, py, pz)); };
    S(D.lion, .38, .2, .18, 0, .45, 0); S(D.mane, .2, .22, .22, .3, .6, 0); S(D.lion, .12, .11, .11, .42, .62, 0); S(D.basalt || T.basalt, .02, .02, .02, .53, .65, .05); S(T.basalt, .02, .02, .02, .53, .65, -.05);
    for (const [lx, lz] of [[-.25, .08], [-.25, -.08], [.22, .08], [.22, -.08]]) L.add(Mesh(new THREE.CylinderGeometry(.04, .045, .35, 8), D.lion, lx, .18, lz));
    L.add(Mesh(new THREE.CylinderGeometry(.015, .02, .4, 6), D.lion, -.48, .55, 0, 0, 0, .9));
    L.position.set(.5, 0, .25); L.rotation.y = -Math.PI / 2 + .5; g.add(L); }
  g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}

export { HOS_GAL_PAGODA, HOS_GAL_TEMPLE, hosDesk, hosLantern, hosUpper, tmpBell, tmpBuddha, tmpChaitya, tmpCompound, tmpDurga, tmpFlags, tmpFrontWall, tmpGarland, tmpLamps, tmpMats, tmpSideWalls, tmpTiers };
