import '../hostage/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, level, pickR, put, seeded, solid, tplane, wire } from '../builder.js';
import { ctex, stdc } from '../../world/dhakaTextures.js';
import { PIGEON } from '../roof/kit.js';
import { brkBreak, brkProp, hosRail } from '../hostage/kit.js';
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
    const g = new THREE.Group(); g.add(Mesh(boxGeo(1.75, 4.2, .12), door, -sx * .875, 2.1, 0)); if (!o.noIron) for (let k = 0; k < 3; k++) g.add(Mesh(boxGeo(1.4, .08, .14), iron, -sx * .875, .9 + k * 1.3, 0));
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
// the Buddha seated on his base, in gold, after the figure in Saimon's photo (Thai style): legs crossed with the right foot on the left
// thigh, the left hand open in the lap, the right hand over the right knee with the fingers down to touch the earth, a slim waist and broad
// shoulders, the robe's sash over the left shoulder, snail-shell curls, a raised crown and a tall flame on top, long ears, eyes cast down.
// s = scale (1 is about 1.9 m from the seat to the tip of the flame). Decoration only: no collision of its own
function tmpBuddha(T, x, y, z, s = 1, ry = 0) {
  const g = new THREE.Group(), G = T.gold, E = (sx, sy, sz, px, py, pz, rx = 0, ryy = 0, rz = 0) => { const o = new THREE.SphereGeometry(1, 20, 14); o.scale(sx, sy, sz); g.add(Mesh(o, G, px, py, pz, rx, ryy, rz)); };
  // the crossed legs and the robe's hem fanned out in front of them
  E(.66, .17, .4, 0, .14, .04);
  for (const sx of [-1, 1]) E(.22, .12, .21, sx * .44, .14, .16);
  E(.18, .055, .1, .12, .27, .2, 0, .5, 0); E(.07, .04, .1, .27, .27, .24, 0, .3, 0); // the right foot on the left thigh, sole up
  { const hem = new THREE.CylinderGeometry(.02, .2, .26, 12, 1, false, -Math.PI / 2, Math.PI); hem.scale(1, 1, .3); g.add(Mesh(hem, G, 0, .1, .41)); }
  // the body: a slim waist, a full chest, broad round shoulders
  E(.23, .3, .17, 0, .52, .02); E(.29, .22, .19, 0, .8, .02); E(.36, .1, .2, 0, .98, 0);
  for (const sx of [-1, 1]) E(.1, .1, .11, sx * .33, .95, 0);
  // the sash: over the left shoulder, down the chest to the waist, its folded end hanging to the navel
  tmpLimb(g, G, V(-.22, 1.03, .1), V(-.12, .7, .2), .035); tmpLimb(g, G, V(-.12, .7, .2), V(-.04, .48, .19), .03);
  { const end = new THREE.BoxGeometry(.09, .2, .015); g.add(Mesh(end, G, -.04, .36, .2)); }
  { const band = new THREE.TorusGeometry(.27, .018, 6, 24, Math.PI); g.add(Mesh(band, G, 0, .38, .02, Math.PI / 2 + .1, 0, 0)); } // the robe's band at the waist
  // the left arm: down to the lap, the hand open, palm up
  tmpLimb(g, G, V(-.34, .94, 0), V(-.39, .55, .06), .07); tmpLimb(g, G, V(-.39, .55, .06), V(-.09, .33, .2), .058);
  E(.13, .04, .09, -.04, .31, .21);
  // the right arm: the forearm over the right knee, the hand hanging over it with the fingers pointing to the ground
  tmpLimb(g, G, V(.34, .94, 0), V(.41, .55, .04), .07); tmpLimb(g, G, V(.41, .55, .04), V(.44, .3, .3), .056);
  E(.055, .13, .07, .45, .19, .36, .2, 0, 0); for (let k = 0; k < 4; k++) tmpLimb(g, G, V(.42 + k * .018, .12, .37), V(.42 + k * .018, .03, .38), .012);
  // the neck with its three folds
  g.add(Mesh(new THREE.CylinderGeometry(.085, .1, .16, 14), G, 0, 1.08, .005)); for (let k = 0; k < 3; k++) g.add(Mesh(new THREE.TorusGeometry(.092, .008, 5, 16), G, 0, 1.03 + k * .04, .005, Math.PI / 2, 0, 0));
  // the head: an oval face, arched brows, eyes cast down, a straight nose, a small smile, long ears
  E(.175, .225, .185, 0, 1.31, .01);
  for (const sx of [-1, 1]) {
    g.add(Mesh(new THREE.TorusGeometry(.055, .009, 5, 12, Math.PI * .8), G, sx * .065, 1.355, .17, 0, 0, Math.PI * .1));
    E(.045, .016, .02, sx * .065, 1.315, .172, 0, 0, -sx * .12); g.add(Mesh(new THREE.BoxGeometry(.06, .006, .008), T.basalt, sx * .065, 1.305, .19, 0, 0, -sx * .12));
    E(.033, .13, .05, sx * .19, 1.22, -.01); E(.02, .04, .03, sx * .19, 1.1, .0); // the long ears, the lobes
  }
  { const nose = new THREE.ConeGeometry(.024, .09, 8); g.add(Mesh(nose, G, 0, 1.27, .19, .25, 0, 0)); }
  E(.04, .013, .015, 0, 1.2, .175); // the lips
  // the curls over the head, the raised crown covered in curls, the flame
  { const cap = new THREE.SphereGeometry(.19, 18, 10, 0, 6.283, 0, Math.PI * .5); g.add(Mesh(cap, G, 0, 1.37, -.005)); }
  for (let i = 0; i < 60; i++) { const a = i * 2.399, t = (i + .5) / 60, ph = Math.acos(1 - t * 1.05), r = .195; g.add(Mesh(new THREE.SphereGeometry(.024, 6, 5), G, Math.sin(ph) * Math.cos(a) * r, 1.37 + Math.cos(ph) * r * .95, Math.sin(ph) * Math.sin(a) * r)); }
  E(.1, .085, .1, 0, 1.56, 0); for (let i = 0; i < 16; i++) { const a = i * 2.399, t = (i + .5) / 16, ph = Math.acos(1 - t), r = .1; g.add(Mesh(new THREE.SphereGeometry(.018, 6, 5), G, Math.sin(ph) * Math.cos(a) * r, 1.56 + Math.cos(ph) * r * .85, Math.sin(ph) * Math.sin(a) * r)); }
  { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector2(.055 * (1 - t) * (1 + .25 * Math.sin(t * 18)), t * .38)); } g.add(Mesh(new THREE.LatheGeometry(pts, 12), G, 0, 1.63, 0)); }
  g.add(Mesh(new THREE.TorusGeometry(.06, .012, 5, 14), G, 0, 1.64, 0, Math.PI / 2, 0, 0));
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

/* ---- the pagoda's outside after Saimon's photo (2026-12-27): a Chinese-style Buddhist hall: gold glazed-tile roofs with upturned
   corners and ridge ornaments, red walls, lattice doors, round carved windows, a painted bracket band under the eaves, red lanterns ---- */
const CJK = "'Noto Serif SC','Source Han Serif SC','Microsoft YaHei','PingFang SC','SimHei','WenQuanYi Zen Hei',serif";
function tmpCnMats() {
  if (tmpCnMats.m) return tmpCnMats.m;
  const plain = (base, spots, tile = 3) => tex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); stains(g, s, 18, spots, .02, .07, 8, 50); grain(g, s, 10); }, tile);
  const tile = ctex(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#8a5a12'); gr.addColorStop(.35, '#f2c457'); gr.addColorStop(.6, '#d9a23a'); gr.addColorStop(1, '#7a4c0e'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); }
    g.fillStyle = 'rgba(90,50,8,.35)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3);
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const bracket = ctex(256, 64, (g, w, h) => {
    g.fillStyle = '#1d4a52'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = '#2f7d6a'; g.fillRect(x + 4, 6, 24, 14); g.fillStyle = '#c23a22'; g.fillRect(x + 10, 22, 12, 16); g.fillStyle = '#2b5fa8'; g.fillRect(x + 2, 40, 28, 12);
      g.strokeStyle = '#e8c25a'; g.lineWidth = 2; g.strokeRect(x + 4, 6, 24, 14); g.strokeRect(x + 2, 40, 28, 12);
      g.fillStyle = '#f4ecd2'; g.beginPath(); g.arc(x + 16, 46, 3, 0, 7); g.fill();
    }
    g.fillStyle = '#e8c25a'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 4, w, 4);
  });
  bracket.wrapS = THREE.RepeatWrapping;
  // Saimon asked for a Japanese-style door (2026-12-27): shoji leaves, white paper in a fine dark-wood grid over a wooden kickboard
  const drawShoji = (g, w, h) => {
    g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h);
    const pad = 8, top = 8, bot = h * .78; g.fillStyle = '#f3ecdb'; g.fillRect(pad, top, w - 2 * pad, bot - top);
    const grd = g.createLinearGradient(0, top, 0, bot); grd.addColorStop(0, 'rgba(255,240,200,.25)'); grd.addColorStop(1, 'rgba(120,90,50,.12)'); g.fillStyle = grd; g.fillRect(pad, top, w - 2 * pad, bot - top);
    g.strokeStyle = '#3a2416'; g.lineWidth = 2.5; for (let i = 1; i < 4; i++) { const x = pad + (w - 2 * pad) * i / 4; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); }
    for (let j = 1; j < 9; j++) { const y = top + (bot - top) * j / 9; g.beginPath(); g.moveTo(pad, y); g.lineTo(w - pad, y); g.stroke(); }
    g.fillStyle = '#5a3a22'; g.fillRect(pad, bot + 6, w - 2 * pad, h - bot - 14); g.strokeStyle = '#2a180e'; g.lineWidth = 2; g.strokeRect(pad + 4, bot + 10, w - 2 * pad - 8, h - bot - 22);
    g.fillStyle = '#b8902e'; g.beginPath(); g.ellipse(w - 18, h * .5, 6, 9, 0, 0, 7); g.fill(); g.fillStyle = '#5a4014'; g.beginPath(); g.ellipse(w - 18, h * .5, 3.5, 6, 0, 0, 7); g.fill(); // the round brass pull
  };
  const norenT = ctex(128, 128, (g, w, h) => { g.fillStyle = '#1e2c52'; g.fillRect(0, 0, w, h); g.fillStyle = '#efe8d8'; g.beginPath(); g.arc(w / 2, h * .55, 30, 0, 7); g.fill(); g.fillStyle = '#1e2c52'; g.beginPath(); g.arc(w / 2, h * .55, 22, 0, 7); g.fill();
    g.fillStyle = '#efe8d8'; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * 11, h * .55 + Math.sin(a) * 11, 7, 3, a, 0, 7); g.fill(); } g.fillRect(0, 6, w, 4); });
  const drawDoor = (g, w, h) => {
    g.fillStyle = '#9e2216'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5a1008'; g.lineWidth = 3; for (let y = 12; y < 150; y += 12) { g.beginPath(); g.moveTo(8, y); g.lineTo(w - 8, y); g.stroke(); } for (let x = 8; x < w - 4; x += 12) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 150); g.stroke(); }
    g.fillStyle = '#c9902c'; g.fillRect(10, 162, w - 20, 40); g.fillStyle = '#7a160e'; g.fillRect(16, 168, w - 32, 28); g.fillStyle = '#e8c25a'; g.beginPath(); g.arc(w / 2, 182, 9, 0, 7); g.fill();
    g.fillStyle = '#c9902c'; g.fillRect(10, 210, w - 20, 36); g.fillStyle = '#7a160e'; g.fillRect(16, 216, w - 32, 24);
    g.strokeStyle = '#e8c25a'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
  };
  const doorT = ctex(128, 256, drawDoor), leafT = ctex(128, 256, drawShoji); leafT.wrapS = leafT.wrapT = THREE.RepeatWrapping; leafT.repeat.set(1 / 1.75, 1 / 4.2);
  const latT = ctex(128, 128, (g, w, h) => { g.fillStyle = '#3a0c06'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8261a'; g.lineWidth = 5; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#d8a83a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); });
  latT.wrapS = latT.wrapT = THREE.RepeatWrapping;
  const roundT = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#5a1810'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c23a22'; g.lineWidth = 4;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; g.beginPath(); g.moveTo(64 - Math.cos(a) * 64, 64 - Math.sin(a) * 64); g.lineTo(64 + Math.cos(a) * 64, 64 + Math.sin(a) * 64); g.stroke(); }
    for (const r of [18, 34, 50]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
    g.fillStyle = '#e8c25a'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill();
  });
  const plaque = ctex(256, 96, (g, w, h) => {
    g.fillStyle = '#1d3f6e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c25a'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#f2cf6a'; g.font = `700 60px ${CJK}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('宝塔寺', w / 2, h / 2 + 4); // Saimon asked for Chinese: 'Pagoda Temple'
  });
  // the boards beside the door: two common good-luck phrases, 风调雨顺 (good weather) and 国泰民安 (peace for the land), written top to bottom
  const coupletOf = txt => ctex(64, 256, (g, w, h) => { g.fillStyle = '#1d3f6e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c25a'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#f2cf6a'; g.font = `700 44px ${CJK}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...txt].forEach((c, i) => g.fillText(c, w / 2, 34 + i * 62)); });
  const couplet = coupletOf('风调雨顺'), couplet2 = coupletOf('国泰民安');
  const stencil = ctex(64, 256, (g, w, h) => {
    g.fillStyle = '#b8261a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8b84a'; g.fillStyle = '#e8b84a'; g.lineWidth = 2.5;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(w / 2, y + 2); g.lineTo(w - 4, y + 16); g.lineTo(w / 2, y + 30); g.lineTo(4, y + 16); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(w / 2, y + 9); g.lineTo(w - 18, y + 16); g.lineTo(w / 2, y + 23); g.lineTo(18, y + 16); g.closePath(); g.fill();
      g.fillStyle = '#b8261a'; g.beginPath(); g.arc(w / 2, y + 16, 3, 0, 7); g.fill(); g.fillStyle = '#e8b84a';
      for (const x of [3, w - 3]) { g.beginPath(); g.arc(x, y + 2, 2.5, 0, 7); g.fill(); } }
  });
  stencil.wrapS = stencil.wrapT = THREE.RepeatWrapping; stencil.repeat.set(1 / .7, .18);
  const rafters = ctex(256, 256, (g, w, h) => {
    g.fillStyle = '#80543a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(30,15,8,.45)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 4); // the battens and tile rows seen from below
    g.fillStyle = '#b02a1c'; for (let x = 0; x < w; x += 64) { g.fillRect(x, 0, 14, h); g.fillStyle = '#7a1a10'; g.fillRect(x + 12, 0, 3, h); g.fillStyle = '#b02a1c'; }
  });
  rafters.wrapS = rafters.wrapT = THREE.RepeatWrapping;
  const mural = ctex(512, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f8e4a0'); sky.addColorStop(1, '#ecc070'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = seeded(77);
    g.fillStyle = 'rgba(255,248,220,.7)'; for (let i = 0; i < 6; i++) { const x = r() * w, y = 20 + r() * 50; g.beginPath(); g.ellipse(x, y, 30 + r() * 30, 8 + r() * 6, 0, 0, 7); g.fill(); }
    g.fillStyle = '#d9a648'; g.beginPath(); g.moveTo(0, h * .62); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * (.5 + .12 * Math.sin(x * .02) + r() * .05)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#c48a2e'; g.beginPath(); g.moveTo(0, h * .8); for (let x = 0; x <= w; x += 24) g.lineTo(x, h * (.72 + .06 * Math.sin(x * .05 + 1))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (.55 + r() * .25); g.fillStyle = '#a8742a'; g.beginPath(); g.arc(x, y - 22, 12 + r() * 8, 0, 7); g.fill(); g.fillStyle = '#6a4a2a'; g.fillRect(x - 2, y - 14, 4, 16); }
    for (let i = 0; i < 3; i++) { const x = 60 + i * 180 + r() * 40, y = h * .6; g.fillStyle = '#f4ecd8'; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.lineTo(x + 8, y - 18); g.quadraticCurveTo(x, y - 34, x - 8, y - 18); g.fill(); g.fillStyle = '#d8a83a'; g.beginPath(); g.moveTo(x - 3, y - 30); g.lineTo(x + 3, y - 30); g.lineTo(x, y - 56); g.fill(); }
    for (let i = 0; i < 14; i++) { const x = r() * w, y = h * (.78 + r() * .14), c = ['#a8321e', '#2b5fa8', '#d89a2a', '#f0e6d0'][i % 4]; g.fillStyle = c; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineTo(x + 3, y - 14); g.lineTo(x - 3, y - 14); g.fill(); g.fillStyle = '#c99a6a'; g.beginPath(); g.arc(x, y - 17, 3.5, 0, 7); g.fill(); }
    g.strokeStyle = '#8a1e12'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); g.strokeStyle = '#e8b84a'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
  });
  mural.wrapS = mural.wrapT = THREE.RepeatWrapping;
  const backdrop = ctex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * .55, 10, w / 2, h * .55, w * .7); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(.5, '#f0c860'); gr.addColorStop(1, '#c08a28'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,95,20,.55)'; g.lineWidth = 1.5; for (let y = 6; y < h; y += 12) for (let x = (y / 12 & 1) * 6; x < w; x += 12) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.stroke(); }
  });
  const carpet = ctex(64, 256, (g, w, h) => { g.fillStyle = '#b8231c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0b048'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < h; y += 8) g.fillRect(6, y, w - 12, 1); });
  carpet.wrapT = THREE.RepeatWrapping;
  const beamT = ctex(256, 32, (g, w, h) => { g.fillStyle = '#b02a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8b84a'; g.fillRect(0, 2, w, 3); g.fillRect(0, h - 5, w, 3); for (let x = 8; x < w; x += 24) { g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 8, 8); g.lineTo(x + 16, h / 2); g.lineTo(x + 8, h - 8); g.fill(); } });
  beamT.wrapS = beamT.wrapT = THREE.RepeatWrapping; beamT.repeat.set(.5, 1 / .45);
  const flagT = ctex(256, 256, (g, w, h) => { const r = seeded(9); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 150 + r() * 30 | 0; g.fillStyle = `rgb(${v},${v - 2},${v - 8})`; g.fillRect(i * 64, j * 64, 64, 64); for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(60,55,50,${.05 + r() * .08})`; g.fillRect(i * 64 + r() * 60, j * 64 + r() * 60, 2 + r() * 6, 2 + r() * 6); } }
    g.strokeStyle = 'rgba(55,50,45,.75)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
  flagT.wrapS = flagT.wrapT = THREE.RepeatWrapping; flagT.repeat.set(1 / 4.8, 1 / 4.8);
  const m = tmpCnMats.m = {
    red: std(plain('#a52a1c', '60,10,5', 4)), stone: std(plain('#8c8a84', '50,50,45', 2)), stoneLight: std(plain('#b9b5aa', '80,80,70', 2)),
    tile: new THREE.MeshStandardMaterial({ map: tile, roughness: .4, metalness: .2, emissive: 0x7a5414, emissiveIntensity: .45, side: THREE.DoubleSide }),
    ridge: stdc(0xd8a238, { roughness: .4, metalness: .3, emissive: 0x6a4410, emissiveIntensity: .4 }),
    fascia: stdc(0x8e1e14, { roughness: .6, side: THREE.DoubleSide }), under: stdc(0x24575e, { roughness: .7, emissive: 0x0e2a30, emissiveIntensity: .35, side: THREE.DoubleSide }),
    bracket: std(bracket, { roughness: .6 }), door: std(doorT, { roughness: .6 }), round: std(roundT, { roughness: .6 }), plaque: std(plaque, { roughness: .5 }), couplet: std(couplet, { roughness: .5 }), couplet2: std(couplet2, { roughness: .5 }),
    pot: stdc(0x6e3a22, { roughness: .8 }), green: stdc(0x3f7a32, { roughness: .9 }), niche: stdc(0x2b5fa8, { roughness: .5 }),
    // inside, after Saimon's second photo (a Lanna-style viharn): red columns stencilled in gold, an open roof of red rafters, murals, a gold backdrop
    column: std(stencil, { roughness: .45, metalness: .25, emissive: 0x3a0a04, emissiveIntensity: .25 }),
    rafters: new THREE.MeshStandardMaterial({ map: rafters, roughness: .8, emissive: 0x2a140a, emissiveIntensity: .5, side: THREE.DoubleSide }),
    mural: std(mural, { roughness: .6, metalness: .25, emissive: 0x6a4a14, emissiveIntensity: .5 }), carpetRed: std(tex(128, (g, s) => { g.fillStyle = '#a51f18'; g.fillRect(0, 0, s, s); grain(g, s, 10); }, 2), { roughness: .95 }),
    backdrop: std(backdrop, { roughness: .4, metalness: .5, emissive: 0x6a4a10, emissiveIntensity: .5 }),
    carpet: std(carpet, { roughness: .95 }), beam: std(beamT, { roughness: .5, metalness: .2 }),
    leaf: std(leafT, { roughness: .6, emissive: 0x2a2010, emissiveIntensity: .4 }), darkWood: stdc(0x3a2416, { roughness: .6 }), noren: std(norenT, { roughness: .9, side: THREE.DoubleSide }), bronze: stdc(0x6a4a2a, { roughness: .45, metalness: .6 }), ember: stdc(0xff6a1a, { emissive: 0xff4a0a, emissiveIntensity: 2 }), lattice: std(latT, { roughness: .6 }), wood: stdc(0xb8803e, { roughness: .55 }), bracketBlk: [stdc(0x2f7d6a, { roughness: .6 }), stdc(0x2b5fa8, { roughness: .6 }), stdc(0xc23a22, { roughness: .6 })],
    flag: std(flagT, { roughness: .85 }), inlay: stdc(0x6e1810, { roughness: .3, metalness: .1 }),
    lantern: stdc(0xd42a1a, { roughness: .6, emissive: 0x9a1408, emissiveIntensity: .7 }),
  };
  return m;
}
// a hip roof of glazed tiles whose eaves curve up at the corners. The eave is a W x D rectangle at y0, centred on (x, z); the roof rises
// H to a top rectangle tw x td (td ~ 0: a ridge along x; tw ~ 0: a ridge along z; both > 0: a skirt round an upper storey)
function tmpUpRoof(C, o) {
  const { x, z, y0, W, D, H, tw, td, lift = 1, curve = 1.7, rings = 9, per = 10, ridge = true } = o;
  const pos = [], uv = [], fpos = [], upos = [], P = [], slope = Math.hypot((W - tw) / 2, H);
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, hx = W / 2 + (tw / 2 - W / 2) * t, hz = D / 2 + (td / 2 - D / 2) * t, y = y0 + H * Math.pow(t, curve);
    const C4 = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], ring = []; let acc = 0;
    for (let c = 0; c < 4; c++) { const [ax, az] = C4[c], [bx, bz] = C4[(c + 1) % 4]; const L = Math.hypot(bx - ax, bz - az);
      for (let k = 0; k < per; k++) { const f = k / per, cf = Math.max(0, 1 - Math.min(f, 1 - f) / .22), e = cf * cf * Math.pow(1 - t, 1.4);
        const px = ax + (bx - ax) * f, pz = az + (bz - az) * f, sx = Math.sign(px) || 0, sz = Math.sign(pz) || 0;
        ring.push([px + sx * e * lift * .45, y + e * lift, pz + sz * e * lift * .45, acc + f * L]); }
      acc += L; }
    ring.push([...ring[0].slice(0, 3), acc]); P.push(ring);
  }
  const tri = (A, a, b, c) => { for (const p of [a, b, c]) A.push(p[0], p[1], p[2]); };
  for (let r = 0; r < rings; r++) for (let i = 0; i < 4 * per; i++) {
    const a = P[r][i], b = P[r][i + 1], c = P[r + 1][i + 1], d = P[r + 1][i];
    tri(pos, a, c, b); tri(pos, a, d, c);
    const va = r / rings * slope, vb = (r + 1) / rings * slope;
    uv.push(a[3] / 2, va, c[3] / 2, vb, b[3] / 2, va, a[3] / 2, va, d[3] / 2, vb, c[3] / 2, vb);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  put(g, C.tile, x, 0, z);
  // the eave's red fascia and the painted underside back to the wall
  for (let i = 0; i < 4 * per; i++) { const a = P[0][i], b = P[0][i + 1]; tri(fpos, a, b, [b[0], b[1] - .3, b[2]]); tri(fpos, a, [b[0], b[1] - .3, b[2]], [a[0], a[1] - .3, a[2]]); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(fpos.length / 3 * 2), 2)); fg.computeVertexNormals(); put(fg, C.fascia, x, 0, z);
  if (o.under) { const k = o.under, ix = W / 2 - k, iz = D / 2 - k, cl = (v, m) => Math.max(-m, Math.min(m, v));
    for (let i = 0; i < 4 * per; i++) { const a = P[0][i], b = P[0][i + 1], sa = [cl(a[0], ix), y0 - .3, cl(a[2], iz)], sb = [cl(b[0], ix), y0 - .3, cl(b[2], iz)]; tri(upos, [a[0], a[1] - .3, a[2]], [b[0], b[1] - .3, b[2]], sb); tri(upos, [a[0], a[1] - .3, a[2]], sb, sa); }
    const ug = new THREE.BufferGeometry(); ug.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3)); ug.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(upos.length / 3 * 2), 2)); ug.computeVertexNormals(); put(ug, C.under, x, 0, z); }
  // raised rows of round tiles running straight down each slope from the eave, stopping at the hips (as on real glazed-tile roofs)
  if (o.ribs !== false) { const sp = o.ribGap || .45;
    for (let c = 0; c < 4; c++) { const ax = c % 2 === 0 ? 0 : 2, base = c * per;
      const lo = Math.min(P[0][base][ax], P[0][base + per][ax]), hi = Math.max(P[0][base][ax], P[0][base + per][ax]);
      for (let u = lo + sp * .7; u < hi - sp * .7; u += sp) {
        let prev = null;
        for (let r = 0; r <= rings; r++) {
          const ring = P[r]; let pt = null;
          for (let k = base; k < base + per; k++) { const a = ring[k], b = ring[k + 1], ua = a[ax], ub = b[ax]; if ((u - ua) * (u - ub) <= 0 && ua !== ub) { const f = (u - ua) / (ub - ua); pt = V(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + .06, a[2] + (b[2] - a[2]) * f); break; } }
          if (!pt) break;
          if (prev) { const d = pt.clone().sub(prev), L = d.length(); if (L > .02) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, L, 4), C.ridge); m.position.set(x + (pt.x + prev.x) / 2, (pt.y + prev.y) / 2, z + (pt.z + prev.z) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); bake(m); } }
          prev = pt;
        }
      }
    }
  }
  // round tile ends along the eave
  if (o.caps !== false) for (let i = 0; i < 4 * per; i++) { const a = P[0][i], b = P[0][i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / .42));
    for (let k = 0; k < n; k++) { const f = (k + .5) / n, px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f, pz = a[2] + (b[2] - a[2]) * f, ang = Math.atan2(b[0] - a[0], b[2] - a[2]);
      put(new THREE.CylinderGeometry(.12, .12, .07, 6), C.ridge, x + px, py + .02, z + pz, Math.PI / 2, ang + Math.PI / 2, 0); } }
  // the hip ridges with a row of little figures near the eave, a curled horn at each corner
  for (let c = 0; c < 4; c++) {
    const col = c * per;
    for (let r = 0; r < rings; r++) { const a = P[r][col], b = P[r + 1][col], d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, L, 6), C.ridge); m.position.set(x + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); bake(m); }
    // at the upturned corner a dragon's head rears up, looking out along the hip; a row of little guardian beasts sits behind it
    const e = P[0][col], e2 = P[1][col], out = Math.atan2(e[0] - e2[0], e[2] - e2[2]), sc = o.beast || Math.min(1.2, Math.max(.45, W / 18));
    tmpDragonHead(C, x + e[0], e[1] + .05, z + e[2], out, sc);
    if (o.bells !== false) { const bx = x + e[0] - Math.sin(out) * .35 * sc, bz = z + e[2] - Math.cos(out) * .35 * sc, by = e[1] - .5 * sc; // a bronze wind bell hanging under the corner
      put(new THREE.CylinderGeometry(.006, .006, .45 * sc, 4), C.darkWood, bx, by + .35 * sc, bz); put(new THREE.CylinderGeometry(.07 * sc, .13 * sc, .26 * sc, 10, 1, true), C.bronze, bx, by, bz);
      put(new THREE.SphereGeometry(.07 * sc, 8, 5, 0, 6.283, 0, Math.PI / 2), C.bronze, bx, by + .12 * sc, bz); put(new THREE.BoxGeometry(.1 * sc, .16 * sc, .01), C.bronze, bx, by - .25 * sc, bz); }
    if (ridge) for (let k = 1; k <= Math.min(5, rings - 2); k++) { const p = P[k][col], q = P[k + 1][col], dir = Math.atan2(p[0] - q[0], p[2] - q[2]); tmpBeast(C, x + p[0], p[1] + .08, z + p[2], dir, sc * (.75 - k * .05)); }
  }
  // the main ridge with a curled ornament at each end
  const yt = y0 + H;
  if (ridge && (tw < .05 || td < .05)) {
    const alongZ = tw < .05, L = alongZ ? td : tw;
    put(boxGeo(alongZ ? .32 : L + .2, .36, alongZ ? L + .2 : .32), C.ridge, x, yt + .16, z);
    for (const s of [-1, 1]) { const ex = alongZ ? 0 : s * (L / 2 + .1), ez = alongZ ? s * (L / 2 + .1) : 0, k = o.dragon || 1;
      // a ridge-end dragon: a gaping head facing in along the ridge, a tall curled fish tail, a row of spines
      const g = new THREE.Group();
      g.add(Mesh(boxGeo(.5, .7, .45), C.ridge, 0, .45, 0)); g.add(Mesh(boxGeo(.5, .16, .5), C.ridge, -.32, .3, 0, 0, 0, -.25)); g.add(Mesh(boxGeo(.5, .14, .45), C.ridge, -.32, .62, 0, 0, 0, .3));
      for (const sz of [-1, 1]) g.add(Mesh(new THREE.SphereGeometry(.07, 8, 6), C.fascia, -.1, .72, sz * .2));
      const tail = new THREE.TorusGeometry(.55, .12, 6, 14, Math.PI * 1.35); g.add(Mesh(tail, C.ridge, .15, 1.35, 0, 0, 0, -.9));
      for (let i = 0; i < 5; i++) g.add(Mesh(new THREE.ConeGeometry(.07, .3, 5), C.ridge, .05 + i * .1, .95 + i * .22, 0, 0, 0, -.5));
      g.add(Mesh(new THREE.ConeGeometry(.06, .5, 5), C.ridge, .5, 1.9, 0, 0, 0, -.3));
      g.scale.setScalar(k); g.position.set(x + ex, yt + .1, z + ez); g.rotation.y = alongZ ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? 0 : Math.PI); bake(g);
      // a relief band along the ridge
    }
    { const n = Math.floor(L / .5); for (let i = 1; i < n; i++) { const f = i / n - .5; put(new THREE.SphereGeometry(.09, 6, 5), C.ridge, x + (alongZ ? 0 : f * L), yt + .38, z + (alongZ ? f * L : 0)); } }
    if (o.dragons) { // two long dragons along the ridge, facing a flaming pearl in the middle
      const along = (u, h) => alongZ ? V(x, yt + h, z + u) : V(x + u, yt + h, z);
      for (const sd of [-1, 1]) { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = sd * (L / 2 - t * (L / 2 - .9)); pts.push(along(u, .55 + .28 * Math.sin(t * Math.PI * 3) + t * .25)); }
        const cur = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(cur, 60, .11, 7, false); put(tube, C.ridge, 0, 0, 0);
        for (let i = 1; i < 24; i += 2) { const p = pts[i]; put(new THREE.ConeGeometry(.05, .2, 5), C.ridge, p.x, p.y + .14, p.z); }
        for (const i of [6, 16]) { const p = pts[i]; put(new THREE.CylinderGeometry(.03, .03, .45, 5), C.ridge, p.x, p.y - .2, p.z); }
        const hd = pts[24], dirv = pts[24].clone().sub(pts[22]); tmpDragonHead(C, hd.x, hd.y - .25, hd.z, Math.atan2(dirv.x, dirv.z), .8); }
      const pc = along(0, .95); put(new THREE.SphereGeometry(.24, 12, 10), C.fascia, pc.x, pc.y, pc.z); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; put(new THREE.ConeGeometry(.07, .45, 5), C.ridge, pc.x + Math.cos(a) * .24, pc.y + .1 + Math.sin(a) * .24, pc.z, 0, 0, a - Math.PI / 2); }
    }
    put(new THREE.SphereGeometry(.28, 12, 8), C.ridge, x, yt + .55, z); put(new THREE.ConeGeometry(.08, .7, 8), C.ridge, x, yt + 1.0, z);
  }
  return P;
}
// a red lantern hanging still (decoration)
function tmpRedLantern(T, C, x, y, z, r = .4) { const b = new THREE.SphereGeometry(r, 14, 10); b.scale(1, .85, 1); put(b, C.lantern, x, y, z); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(r * .5, r * .5, .08, 12), T.gold, x, y + s * r * .85, z); put(new THREE.CylinderGeometry(.01, .01, .5, 4), T.basalt, x, y + r + .25, z); for (let i = 0; i < 5; i++) put(new THREE.CylinderGeometry(.008, .008, .35, 4), T.saffron, x + Math.cos(i * 1.3) * r * .3, y - r - .2, z + Math.sin(i * 1.3) * r * .3); }
// a round carved window in a stone ring (decoration on a wall face): ry turns it to face its wall's outside
function tmpRoundWin(T, C, x, y, z, r, ry) { put(new THREE.CircleGeometry(r, 28), C.round, x, y, z, 0, ry, 0); const t = new THREE.TorusGeometry(r, .1, 8, 28); put(t, T.gold, x, y, z, 0, ry, 0); put(new THREE.RingGeometry(r + .08, r + .45, 28), C.stoneLight, x - Math.sin(ry) * -.005, y, z - Math.cos(ry) * -.005, 0, ry, 0); }
// a potted plant
function tmpPot(C, x, z, h = .9) { put(new THREE.CylinderGeometry(.32, .24, .5, 12), C.pot, x, .25, z); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; const l = new THREE.ConeGeometry(.08, h, 5); put(l, C.green, x + Math.cos(a) * .12, .5 + h / 2, z + Math.sin(a) * .12, Math.sin(a) * .5, 0, -Math.cos(a) * .5); } }
// a plane w x h whose texture repeats su times across and sv times up
function tmpUvPlane(w, h, su, sv) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
// a quad through four points (counter-clockwise seen from its front) with uvs
function tmpQuad(mat, p, uv) { const pos = [], u = []; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(p[i][0], p[i][1], p[i][2]); u.push(uv[i][0], uv[i][1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); put(g, mat); }
/* ---- more that breaks in the pagoda (Saimon 2026-12-27, "200% nvidia physics"): red lanterns that drop, offering bowls, brass lamps and
   flower vases on the reading desks, clay pots and flower buckets in the courtyard. Small things standing on a desk fall with it ---- */
const TMP_ON = [];
// a red lantern on a cord: shoot the cord or the lantern and it drops, still glowing for a moment
function tmpRedLanternB(T, C, x, y, z, r = .4, cord = .5) {
  const g = new THREE.Group(), p = C.lantern.clone(); p.ei0 = C.lantern.emissiveIntensity;
  const b = new THREE.SphereGeometry(r, 14, 10); b.scale(1, .85, 1); g.add(Mesh(b, p, 0, 0, 0));
  for (const s of [-1, 1]) g.add(Mesh(new THREE.CylinderGeometry(r * .5, r * .5, .08, 12), T.gold, 0, s * r * .85, 0));
  for (let i = 0; i < 5; i++) g.add(Mesh(new THREE.CylinderGeometry(.008, .008, .35, 4), T.saffron, Math.cos(i * 1.3) * r * .3, -r - .2, Math.sin(i * 1.3) * r * .3));
  g.add(Mesh(new THREE.CylinderGeometry(.01, .01, cord, 4), T.basalt, 0, r * .85 + cord / 2, 0));
  return brkProp(g, { x, y, z, kind: 'lantern', hp: .8, hang: true, mass: 1.4, size: [r * 2.1, r * 1.9, r * 2.1], bulbs: p, frag: { n: 10, mats: [p, p, T.gold, T.saffron], s: .12, spread: 1.6 }, m: 'c-fit', shadow: false, name: 'লাল ফানুস' });
}
// an offering on a desk or a ledge, y = the top it stands on: k 0 a brass bowl of fruit, 1 a brass oil lamp, 2 a small vase of flowers
function tmpOffer(T, PM, x, y, z, k = 0) {
  const g = new THREE.Group();
  if (k % 3 === 0) {
    g.add(Mesh(new THREE.SphereGeometry(.16, 14, 8, 0, 6.283, Math.PI / 2, Math.PI / 2), T.brass, 0, .02, 0)); g.add(Mesh(new THREE.CylinderGeometry(.06, .08, .05, 10), T.brass, 0, -.11, 0));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; g.add(Mesh(new THREE.SphereGeometry(.055, 8, 6), i % 3 === 0 ? PM.marigold : i % 3 === 1 ? PM.banana : PM.H.rose, Math.cos(a) * .07, .06 + (i % 2) * .04, Math.sin(a) * .07)); }
    return brkProp(g, { x, y: y + .135, z, kind: 'offer', hp: .5, mass: 1.2, size: [.34, .27, .34], metal: true, frag: { n: 10, mats: [T.brass, PM.marigold, PM.banana, PM.H.rose], s: .07, spread: 1.6 }, m: 'c-fit', shadow: false, name: 'নৈবেদ্যর থালা' });
  }
  if (k % 3 === 1) {
    g.add(Mesh(new THREE.CylinderGeometry(.09, .12, .03, 12), T.brass, 0, -.2, 0)); g.add(Mesh(new THREE.CylinderGeometry(.02, .03, .3, 8), T.brass, 0, -.04, 0));
    g.add(Mesh(new THREE.CylinderGeometry(.08, .04, .06, 12), T.brass, 0, .14, 0)); g.add(Mesh(new THREE.SphereGeometry(.025, 6, 5), T.flame, 0, .2, 0));
    return brkProp(g, { x, y: y + .215, z, kind: 'lamp', hp: .5, mass: 1, size: [.24, .43, .24], metal: true, m: 'c-fit', shadow: false, name: 'পিতলের প্রদীপ' });
  }
  g.add(Mesh(new THREE.CylinderGeometry(.06, .085, .24, 10), PM.white, 0, -.04, 0));
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.045, 6, 5), i % 2 ? PM.marigold : PM.H.rose, Math.cos(a) * .06, .13 + Math.sin(i * 2) * .03, Math.sin(a) * .06)); }
  return brkProp(g, { x, y: y + .16, z, kind: 'vase', hp: .4, mass: .9, size: [.2, .32, .2], glass: true, frag: { n: 10, mats: [PM.white, PM.white, PM.marigold, PM.H.rose, PM.leaf], s: .06, spread: 1.8 }, m: 'c-fit', shadow: false, name: 'ফুলদানি' });
}
// whatever stood on a desk falls when the desk goes
function tmpOnTick() { for (const [it, base] of TMP_ON) if (base.state && !it.state) { it.hp = 0; brkBreak(it, it.g.position.clone(), V(gauss() * .5, -.4, gauss() * .5).normalize(), .5); } } // (pxSlow's 2.5 s gap keeps this from a second slow motion)
// a stone guardian lion on its plinth (decoration at the porch steps), facing +z turned by ry
function tmpLion(C, x, z, ry = 0, s = 1) {
  const g = new THREE.Group(), S = C.stoneLight, E = (sx, sy, sz, px, py, pz) => { const o = new THREE.SphereGeometry(1, 14, 10); o.scale(sx, sy, sz); g.add(Mesh(o, S, px, py, pz)); };
  g.add(Mesh(boxGeo(.9, .7, 1.1), C.stone, 0, .35, 0)); g.add(Mesh(boxGeo(1.0, .1, 1.2), S, 0, .72, 0));
  E(.3, .32, .4, 0, 1.05, -.1); E(.28, .3, .26, 0, 1.45, .12); // the body sitting up, the chest
  E(.27, .25, .24, 0, 1.78, .2); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; E(.07, .07, .07, Math.cos(a) * .24, 1.8 + Math.sin(a) * .22, .14); } // the head, the curled mane
  E(.11, .08, .08, 0, 1.72, .43); for (const sx of [-1, 1]) { E(.045, .045, .03, sx * .1, 1.86, .4); tmpLimb(g, S, V(sx * .14, 1.4, .3), V(sx * .15, .82, .36), .07); }
  E(.12, .1, .12, .18, .86, .45); // a paw on a ball
  g.scale.setScalar(s); g.position.set(x, 0, z); g.rotation.y = ry; bake(g); const b = solid(x, z, 1.0 * s, 1.2 * s, 2.0 * s, 0, 'wall'); b.mat = C.stone; return b;
}
// a small red donation box with gold edges: it bursts open, coins and notes fly
function tmpDonBox(T, C, PM, x, z, ry = 0) {
  const g = new THREE.Group(); g.add(Mesh(boxGeo(.5, .7, .4), C.lantern, 0, 0, 0)); g.add(Mesh(boxGeo(.54, .05, .44), T.gold, 0, .36, 0)); g.add(Mesh(boxGeo(.54, .05, .44), T.gold, 0, -.33, 0)); g.add(Mesh(boxGeo(.22, .02, .02), T.basalt, 0, .385, 0));
  return brkProp(g, { x, y: .35, z, ry, kind: 'box', hp: 1.2, mass: 6, size: [.5, .7, .4], frag: { n: 14, mats: [C.lantern, T.gold, T.gold, PM.white], s: .08, spread: 2 }, m: 'crate', name: 'দানবাক্স' });
}
// a dragon's head in gold looking along ry (yaw; 0 faces +z), its jaws open, horns swept back, a curl of mane; base at (x, y, z)
function tmpDragonHead(C, x, y, z, ry, s = 1) {
  const g = new THREE.Group(), G = C.ridge;
  g.add(Mesh(boxGeo(.26, .22, .5), G, 0, .2, .05, -.25, 0, 0)); // the neck rearing up
  g.add(Mesh(boxGeo(.3, .2, .34), G, 0, .38, .3)); // the head
  g.add(Mesh(boxGeo(.22, .08, .3), G, 0, .43, .55, -.15, 0, 0)); g.add(Mesh(boxGeo(.2, .06, .26), G, 0, .27, .52, .25, 0, 0)); // upper and lower jaws, gaping
  for (const sx of [-1, 1]) { g.add(Mesh(new THREE.SphereGeometry(.05, 8, 6), C.fascia, sx * .12, .47, .38)); g.add(Mesh(new THREE.ConeGeometry(.035, .38, 5), G, sx * .09, .6, .12, -1.0, 0, sx * .2));
    g.add(Mesh(new THREE.CylinderGeometry(.008, .008, .5, 4), G, sx * .1, .44, .78, -1.2, 0, sx * .4)); } // eyes, horns, whiskers
  g.add(Mesh(new THREE.TorusGeometry(.18, .045, 5, 10, Math.PI * 1.3), G, 0, .5, -.05, 0, Math.PI / 2, .6)); // the mane curling back
  g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}
// a little guardian beast sitting on a hip ridge, facing down the hip
function tmpBeast(C, x, y, z, ry, s = 1) {
  const g = new THREE.Group(), G = C.ridge;
  g.add(Mesh(new THREE.SphereGeometry(.11, 8, 6), G, 0, .12, 0)); g.add(Mesh(new THREE.SphereGeometry(.08, 8, 6), G, 0, .27, .05));
  g.add(Mesh(boxGeo(.07, .05, .08), G, 0, .25, .14)); for (const sx of [-1, 1]) g.add(Mesh(new THREE.ConeGeometry(.025, .08, 4), G, sx * .05, .36, .03));
  g.add(Mesh(boxGeo(.18, .04, .22), G, 0, 0, 0));
  g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}
// a stone lantern on the path: a base, a post, the fire box with a warm glow, a curved cap and a knob on top
function tmpStoneLantern(C, x, z, s = 1) {
  const g = new THREE.Group(), S = C.stoneLight;
  g.add(Mesh(new THREE.CylinderGeometry(.42, .48, .22, 6), S, 0, .11, 0)); g.add(Mesh(new THREE.CylinderGeometry(.14, .17, .9, 8), S, 0, .67, 0)); g.add(Mesh(new THREE.CylinderGeometry(.36, .2, .16, 6), S, 0, 1.2, 0));
  g.add(Mesh(boxGeo(.5, .44, .5), S, 0, 1.5, 0)); for (const [dx, dz] of [[0, .251], [0, -.251], [.251, 0], [-.251, 0]]) g.add(Mesh(boxGeo(dz ? .22 : .01, .2, dz ? .01 : .22), C.ember, dx, 1.5, dz));
  { const cap = new THREE.ConeGeometry(.62, .34, 6); g.add(Mesh(cap, S, 0, 1.89, 0)); g.add(Mesh(new THREE.SphereGeometry(.1, 8, 6), S, 0, 2.1, 0)); g.add(Mesh(new THREE.ConeGeometry(.06, .14, 6), S, 0, 2.22, 0)); }
  g.scale.setScalar(s); g.position.set(x, 0, z); bake(g); const b = solid(x, z, .8 * s, .8 * s, 2.2 * s, 0, 'wall'); b.mat = C.stone; return b;
}
// a bronze incense burner: a round pot on three legs with lion-mask handles, a two-tier roof lid, incense sticks smouldering in sand
function tmpCenser(C, T, x, z) {
  const g = new THREE.Group(), B = C.bronze;
  g.add(Mesh(new THREE.CylinderGeometry(.75, .8, .35, 6), C.stone, 0, .17, 0));
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5; g.add(Mesh(new THREE.CylinderGeometry(.06, .09, .55, 8), B, Math.cos(a) * .45, .62, Math.sin(a) * .45)); }
  { const pts = [[.1, -.32], [.48, -.3], [.62, -.1], [.62, .16], [.55, .3], [.58, .34]].map(([a, b]) => new THREE.Vector2(a, b)); g.add(Mesh(new THREE.LatheGeometry(pts, 20), B, 0, 1.2, 0)); }
  g.add(Mesh(new THREE.CylinderGeometry(.55, .55, .02, 20), C.stoneLight, 0, 1.52, 0));
  for (const sx of [-1, 1]) { g.add(Mesh(new THREE.TorusGeometry(.12, .03, 6, 12), B, sx * .66, 1.32, 0, 0, Math.PI / 2, 0)); g.add(Mesh(new THREE.SphereGeometry(.07, 8, 6), B, sx * .63, 1.42, 0)); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .1 + (i % 4) * .1, h = .3 + (i % 3) * .06; g.add(Mesh(new THREE.CylinderGeometry(.008, .008, h, 4), C.fascia, Math.cos(a) * r, 1.53 + h / 2, Math.sin(a) * r, (i % 3 - 1) * .08, 0, (i % 2 - .5) * .1)); g.add(Mesh(new THREE.SphereGeometry(.014, 5, 4), C.ember, Math.cos(a) * r, 1.53 + h, Math.sin(a) * r)); }
  // the lid on four posts above the sticks
  for (const [dx, dz] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) g.add(Mesh(new THREE.CylinderGeometry(.03, .03, .7, 6), B, dx, 1.88, dz));
  g.add(Mesh(new THREE.ConeGeometry(.75, .35, 4), B, 0, 2.4, 0, 0, Math.PI / 4, 0)); g.add(Mesh(new THREE.ConeGeometry(.45, .3, 4), B, 0, 2.7, 0, 0, Math.PI / 4, 0)); g.add(Mesh(new THREE.SphereGeometry(.09, 8, 6), T.gold, 0, 2.9, 0));
  g.position.set(x, 0, z); bake(g); const b = solid(x, z, 1.5, 1.5, 1.6, 0, 'wall'); b.mat = C.stone; return b;
}

/* ---- ঢাকেশ্বরী after the photos of the real temple (2026-12-29, Saimon: "this is not the same"): peach walls with bright red trim,
   scalloped (many-lobed) red arches, domed sikharas striped with red arcs, the four Shiva temples joined in a row on one high plinth,
   the deep bell gate, the gate house with its arched music room, a court of red tiles with white joints, the Durga stage ---- */
function dhkMats() {
  if (dhkMats.m) return dhkMats.m;
  const plain = (base, spots, tile = 3) => tex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); stains(g, s, 20, spots, .03, .08, 8, 50); grain(g, s, 10); }, tile);
  const face = (third) => ctex(128, 128, (g) => {
    g.fillStyle = '#f2bd5a'; g.beginPath(); g.ellipse(64, 66, 58, 62, 0, 0, 7); g.fill();
    g.strokeStyle = '#2a1408'; g.lineWidth = 3; g.fillStyle = '#fbf6ea';
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(64 + sx * 8, 62); g.quadraticCurveTo(64 + sx * 26, 48, 64 + sx * 48, 56); g.quadraticCurveTo(64 + sx * 26, 72, 64 + sx * 8, 62); g.fill(); g.stroke();
      g.fillStyle = '#1a0e06'; g.beginPath(); g.arc(64 + sx * 24, 60, 6, 0, 7); g.fill(); g.fillStyle = '#fbf6ea';
      g.beginPath(); g.moveTo(64 + sx * 8, 44); g.quadraticCurveTo(64 + sx * 28, 33, 64 + sx * 50, 44); g.stroke(); }
    g.fillStyle = '#c0141e'; g.beginPath(); g.arc(64, third ? 30 : 38, third ? 5 : 4, 0, 7); g.fill();
    g.strokeStyle = '#8a4a1a'; g.beginPath(); g.moveTo(64, 60); g.lineTo(60, 84); g.lineTo(66, 86); g.stroke();
    g.fillStyle = '#b0141c'; g.beginPath(); g.ellipse(64, 100, 9, 4.5, 0, 0, 7); g.fill();
  });
  // red tiles with white joints, the court and the paths (1.2 m squares)
  const court = tex(256, (g, s) => { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, s, s); const c = s / 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { g.fillStyle = (i + j) % 2 ? '#a9503a' : '#b25a41'; g.fillRect(i * c + 4, j * c + 4, c - 8, c - 8); }
    stains(g, s, 14, '70,30,20', .03, .08, 6, 40); grain(g, s, 10); }, 2.4);
  const marbleG = tex(256, (g, s) => { g.fillStyle = '#c9c7c2'; g.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,118,112,${rand(.1, .3)})`; g.lineWidth = rand(.5, 2); g.beginPath(); let x = rand(0, s), y = rand(0, s); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rand(-40, 40); y += rand(-40, 40); g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(90,88,84,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s); grain(g, s, 6); }, 1.2);
  // an iron lattice in an arched window over pale glass (it breaks like glass)
  const iron = ctex(128, 256, (g, w, h) => { g.fillStyle = 'rgba(150,170,175,.55)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1c1c1e'; g.lineWidth = 5;
    for (let y = 0; y <= h; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
  // the gold mountains painted behind the Durga stage
  const hills = ctex(512, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a2412'); gr.addColorStop(1, '#8a5a24'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const [y0, col, amp] of [[90, '#a87a3a', 60], [130, '#c99a4a', 50], [175, '#e0b862', 40], [215, '#b8863a', 30]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 - Math.abs(Math.sin(x * .013 + y0)) * amp - Math.sin(x * .05) * 8); g.lineTo(w, h); g.fill(); }
    g.strokeStyle = 'rgba(255,240,200,.35)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = rand(0, w), y = rand(60, 200); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-14, 14), y + rand(10, 30)); g.stroke(); } });
  // the stage's maroon front with gold flowers
  const flowers = ctex(512, 128, (g, w, h) => { g.fillStyle = '#6e1414'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e2b44a'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    for (let x = 64; x < w; x += 128) { g.fillStyle = '#e2b44a'; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * 22, 64 + Math.sin(a) * 22, 11, 5, a, 0, 7); g.fill(); } g.beginPath(); g.arc(x, 64, 10, 0, 7); g.fill(); g.fillStyle = '#6e1414'; g.beginPath(); g.arc(x, 64, 5, 0, 7); g.fill(); }
    g.fillStyle = '#e2b44a'; for (let x = 16; x < w; x += 16) { g.beginPath(); g.arc(x, 16, 2.5, 0, 7); g.arc(x, h - 16, 2.5, 0, 7); g.fill(); } });
  const m = dhkMats.m = {
    peach: std(plain('#f1cfb1', '150,100,70', 4)), peachD: std(plain('#e2b896', '120,80,50', 3)), red: std(plain('#cf2a1f', '90,15,10', 3)), redD: std(plain('#a31d16', '60,10,5', 3)),
    orange: std(plain('#e07a2f', '120,50,15', 3)), roofBr: std(plain('#9c4d27', '60,25,10', 3)), green: stdc(0x2f8a4a, { roughness: .6 }), teal: stdc(0x4fa7a0, { roughness: .6 }),
    blue: stdc(0x23305e, { roughness: .4, metalness: .3 }), white: std(plain('#f2efe8', '150,150,140', 3)), iron: stdc(0x1d1d20, { roughness: .5, metalness: .6 }), steel: stdc(0x9aa0a4, { roughness: .35, metalness: .8 }),
    court: std(court, { roughness: .6 }), marbleG: std(marbleG, { roughness: .25 }), corbel: std(plain('#b5652c', '70,30,10', 2)),
    pane: [new THREE.MeshStandardMaterial({ map: iron, transparent: true, side: THREE.DoubleSide, roughness: .3, metalness: .3 })],
    win: new THREE.MeshStandardMaterial({ map: ctex(128, 256, (g, w, h) => { g.fillStyle = '#2e2622'; g.fillRect(0, 0, w, h); g.strokeStyle = '#121214'; g.lineWidth = 5; for (let y = 0; y <= h; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }), roughness: .5 }),
    peachDS: std(plain('#f1cfb1', '150,100,70', 4), { side: THREE.DoubleSide }),
    hills: new THREE.MeshStandardMaterial({ map: hills, roughness: .6, metalness: .2, emissive: 0x2a1406, emissiveIntensity: .5 }),
    flowers: new THREE.MeshStandardMaterial({ map: flowers, roughness: .5, metalness: .2 }),
    face: new THREE.MeshStandardMaterial({ map: face(0), roughness: .5, transparent: true }), skin: stdc(0xf2bd5a, { roughness: .55 }), skinO: stdc(0xe8873a, { roughness: .55 }), skinB: stdc(0x6a8fd0, { roughness: .55 }),
    sariR: stdc(0xc0141e, { roughness: .7 }), sariW: stdc(0xf4efe4, { roughness: .7 }), sariY: stdc(0xe8b21e, { roughness: .7 }), sariG: stdc(0x2f8a4a, { roughness: .7 }),
    dhak: stdc(0xd8401c, { roughness: .6 }), skinD: stdc(0xf1ece2, { roughness: .8 }), plume: stdc(0xf7f4ee, { roughness: 1 }),
    bands: {},
  };
  return m;
}
// a sikhara skin: rows of red arcs, one arc per face
function dhkBands(D, rows, faces) {
  const k = rows + '_' + faces; if (D.bands[k]) return D.bands[k];
  const t = ctex(256, 512, (g, w, h) => { g.fillStyle = '#f3d2b4'; g.fillRect(0, 0, w, h); const rh = h / rows; g.strokeStyle = '#cf2a1f'; g.lineWidth = rh * .3;
    for (let r = 0; r < rows; r++) { const y = h - (r + .25) * rh; g.beginPath(); g.moveTo(-4, y); g.quadraticCurveTo(w / 2, y - rh * 1.15, w + 4, y); g.stroke(); }
    g.fillStyle = '#cf2a1f'; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h); grain(g, w, 8); });
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(faces, 1);
  return D.bands[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .75 });
}
// a domed sikhara: a bell-shaped dome (radius R at its foot, height H) striped with red arcs; returns the height of its top
function dhkDome(D, x, y, z, R, H, rows = 6, faces = 4, ry = 0, bulge = .1, close = .12) {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(Math.max(R * close, R * (1 + bulge * Math.sin(t * Math.PI * .9)) * Math.pow(1 - Math.pow(t, 2.2), .6)), t * H)); }
  put(new THREE.LatheGeometry(pts, faces * 6, -Math.PI / faces + ry), dhkBands(D, rows, faces), x, y, z);
  put(new THREE.TorusGeometry(R * 1.01, .08, 6, faces * 6), D.red, x, y + .04, z, Math.PI / 2);
  return y + H;
}
// the crown of a sikhara: a ribbed amalaka, the gold kalasa, a little stepped spire in red and cream, a dark blue tip
function dhkFinial(D, T, x, y, z, s = 1) {
  const a = new THREE.SphereGeometry(.42 * s, 16, 8); a.scale(1, .42, 1); put(a, D.peach, x, y + .12 * s, z); put(new THREE.TorusGeometry(.42 * s, .05 * s, 6, 16), D.red, x, y + .12 * s, z, Math.PI / 2);
  let yy = y + .28 * s; for (let k = 0; k < 4; k++) { const r = (.2 - k * .035) * s, h = .2 * s; put(new THREE.CylinderGeometry(r * .8, r, h, 10), k % 2 ? D.red : D.peach, x, yy + h / 2, z); yy += h; }
  put(new THREE.SphereGeometry(.12 * s, 10, 8), T.gold, x, yy + .08 * s, z); put(new THREE.ConeGeometry(.05 * s, .45 * s, 6), D.blue, x, yy + .4 * s, z);
  for (const dx of [-1, 1]) put(new THREE.ConeGeometry(.025 * s, .2 * s, 5), D.blue, x + dx * .08 * s, yy + .38 * s, z, 0, 0, -dx * .3);
  return yy + .62 * s;
}
// a scalloped arch: an outer red ring of radius r over (x, y) and a row of little lobes along its inside, facing along ry
function dhkCusp(D, g, x, y, z, r, ry = 0, n = 7, t = .1, mat) {
  const q = new THREE.Group(); mat = mat || D.red;
  q.add(Mesh(new THREE.TorusGeometry(r, t, 5, 20, Math.PI), mat, 0, 0, 0));
  const rl = r * Math.sin(Math.PI / (2 * n)) * 1.15;
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI; q.add(Mesh(new THREE.TorusGeometry(rl, t * .7, 4, 8, Math.PI), mat, Math.cos(a) * (r - t * .4), Math.sin(a) * (r - t * .4), 0, 0, 0, a + Math.PI / 2)); }
  q.position.set(x, y, z); q.rotation.y = ry; (g || level).add(q); if (!g) bake(q), level.remove(q);
}
// a red cusped arch over a dark iron grille panel: a window or a doorway, wide w, the arch springing at y1, on a wall facing ry
function dhkGrilleArch(D, g, x, y0, y1, z, w, ry = 0, mat) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, y1 - y0); sh.absarc(0, y1 - y0, w / 2, 0, Math.PI, false); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh, 12), uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, p.getY(i) / (y1 - y0 + w / 2));
  const q = new THREE.Group(); q.add(Mesh(geo, mat || D.pane[0], 0, 0, 0));
  q.position.set(x, y0, z); q.rotation.y = ry; (g || level).add(q); if (!g) { bake(q); level.remove(q); }
}
// the four Shiva temples joined in a row on one high plinth, facing +z (south): square cells, a big scalloped arch on every face,
// the striped bell-shaped sikharas with their crowns, grilled arched doors, white steps with brick planters between. Holy: no marks
function dhkShivaRow(D, T, x0, z, n = 4, W = 4.0) {
  const NM = o => { o.nomark = true; return o; }, L = n * W, xc = x0 + (L - W) / 2, PH = 1.0, CH = 3.0, y1 = PH + CH;
  put(boxGeo(L + .4, PH, W + .8), D.peach, xc, PH / 2, z); put(boxGeo(L + .46, .14, W + .86), D.red, xc, PH - .07, z); put(boxGeo(L + .46, .1, W + .86), D.red, xc, .05, z);
  NM(solid(xc, z, L + .4, W + .8, PH, 0, 'wall')).mat = D.peach;
  put(boxGeo(L, CH, W), D.peach, xc, PH + CH / 2, z); NM(solid(xc, z, L, W, CH, PH, 'wall')).mat = D.peach;
  NM(solid(xc, z, L, W * .8, 5, y1, 'wall')).mat = D.peach;
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * W;
    for (const [fz, ry] of [[z + W / 2 + .01, 0], [z - W / 2 - .01, Math.PI]]) { // front and back faces
      const s = ry ? -1 : 1, f = new THREE.Group(); f.position.set(cx, 0, fz); f.rotation.y = ry; g.add(f);
      for (const px of [-W / 2 + .14, W / 2 - .14]) f.add(Mesh(boxGeo(.28, CH, .06), D.red, px, PH + CH / 2, 0));
      for (const yy of [PH + .1, PH + CH * .78, y1 - .08]) f.add(Mesh(boxGeo(W - .2, .14, .06), D.red, 0, yy, 0));
      for (const px of [-W / 2 + .7, W / 2 - .7]) { f.add(Mesh(boxGeo(.16, CH * .7, .06), D.red, px, PH + CH * .4, 0)); }
      // the tympanum: a half disc on the wall top, a big scalloped arch round it
      const td = new THREE.CircleGeometry(W / 2 - .05, 20, 0, Math.PI); f.add(Mesh(td, D.peach, 0, y1, .02)); f.add(Mesh(td, D.peach, 0, y1, -.3, 0, Math.PI, 0));
      dhkCusp(D, f, 0, y1, .05, W / 2 - .12, 0, 9, .11);
      f.add(Mesh(new THREE.TorusGeometry(W / 2 - .02, .08, 5, 20, Math.PI), D.red, 0, y1, .04));
      dhkCusp(D, f, 0, y1 + .2, .06, .9, 0, 5, .06);
      // the doorway (front) or a blind arch (back), and small blind arches at the sides
      if (!ry) { dhkGrilleArch(D, f, 0, PH + .02, PH + 1.65, .03, 1.1); dhkCusp(D, f, 0, PH + 1.65, .05, .58, 0, 5, .07); }
      else { f.add(Mesh(boxGeo(1.0, 1.6, .02), D.peachD, 0, PH + .9, .02)); dhkCusp(D, f, 0, PH + 1.7, .05, .55, 0, 5, .06); }
      for (const px of [-1.25, 1.25]) { f.add(Mesh(boxGeo(.6, 1.1, .02), D.peachD, px, PH + 1.1, .02)); dhkCusp(D, f, px, PH + 1.65, .04, .32, 0, 5, .05); }
    }
    dhkCusp(D, g, cx, y1 + .2, z, .9, Math.PI / 2, 5, .06); // nothing hides the side tympana under the dome's foot
    const top = dhkDome(D, cx, y1 - .1, z, W * .5, 5.6, 7, 4, 0, .12, .14);
    dhkFinial(D, T, cx, top - .05, z, 1.1);
    // steps: four white treads, the easternmost in marble
    for (let k = 0; k < 4; k++) put(boxGeo(1.5, PH * (k + 1) / 4, .32), i === n - 1 ? T.white : D.white, cx, PH * (k + 1) / 8, z + W / 2 + .4 + (3 - k) * .32);
    NM(solid(cx, z + W / 2 + .9, 1.5, 1.3, PH * .5, 0, 'wall'));
  }
  // the side tympana at the two ends
  for (const sx of [-1, 1]) { const ex = sx < 0 ? x0 - W / 2 - .01 : x0 + L - W / 2 + .01, f = new THREE.Group(); f.position.set(ex, 0, z); f.rotation.y = sx * Math.PI / 2; g.add(f);
    const td = new THREE.CircleGeometry(W / 2 - .05, 20, 0, Math.PI); f.add(Mesh(td, D.peach, 0, y1, .02)); dhkCusp(D, f, 0, y1, .05, W / 2 - .12, 0, 9, .11);
    for (const px of [-W / 2 + .14, W / 2 - .14]) f.add(Mesh(boxGeo(.28, CH, .06), D.red, px, PH + CH / 2, 0)); f.add(Mesh(boxGeo(W - .2, .14, .06), D.red, 0, PH + CH * .78, 0)); f.add(Mesh(boxGeo(1.0, 1.6, .02), D.peachD, 0, PH + .9, .02)); dhkCusp(D, f, 0, PH + 1.7, .05, .55, 0, 5, .06); }
  bake(g);
}
// a standing figure on the Durga stage: 'lakshmi', 'saraswati', 'ganesh', 'kartik'. Simple, respectful, decoration only
function dhkDevi(D, T, x, y, z, s, kind, ry = 0) {
  const g = new THREE.Group(), G = T.gold, E = (m, sx, sy, sz, px, py, pz) => { const o = new THREE.SphereGeometry(1, 16, 10); o.scale(sx, sy, sz); g.add(Mesh(o, m, px, py, pz)); };
  const sari = { lakshmi: D.sariR, saraswati: D.sariW, ganesh: D.sariY, kartik: D.sariG }[kind], skin = kind === 'ganesh' ? D.skinO : D.skin;
  g.add(Mesh(new THREE.CylinderGeometry(.2, .36, 1.1, 18), sari, 0, .55, 0)); g.add(Mesh(new THREE.TorusGeometry(.36, .025, 6, 20), G, 0, .03, 0, Math.PI / 2));
  if (kind === 'ganesh') E(skin, .32, .34, .28, 0, 1.2, .04); else { E(sari, .21, .28, .16, 0, 1.33, 0); E(skin, .23, .09, .14, 0, 1.56, 0); }
  for (const r of [.15, .19]) g.add(Mesh(new THREE.TorusGeometry(r, .018, 6, 18, Math.PI), G, 0, 1.56 - (r - .15) * 2, .06, -.4, 0, Math.PI));
  g.add(Mesh(new THREE.CylinderGeometry(.065, .075, .13, 12), skin, 0, 1.68, 0));
  if (kind === 'ganesh') { // the elephant head: broad ears, the trunk curling down to the left
    E(skin, .2, .21, .19, 0, 1.88, .02); for (const sx of [-1, 1]) { const ear = new THREE.CircleGeometry(.2, 14); g.add(Mesh(ear, skin, sx * .22, 1.86, -.02, 0, sx * .5, 0)); g.add(Mesh(ear, skin, sx * .22, 1.86, -.03, 0, sx * .5 + Math.PI, 0)); }
    const c = new THREE.CatmullRomCurve3([V(0, 1.84, .17), V(0, 1.68, .24), V(-.04, 1.5, .24), V(-.12, 1.42, .2), V(-.16, 1.48, .17)]); g.add(Mesh(new THREE.TubeGeometry(c, 16, .045, 8), skin, 0, 0, 0));
    for (const sx of [-1, 1]) { E(T.basalt, .02, .02, .02, sx * .08, 1.93, .18); g.add(Mesh(new THREE.ConeGeometry(.02, .12, 6), T.white, sx * .07, 1.74, .19, 1.4, 0, 0)); }
  } else { E(skin, .16, .19, .15, 0, 1.86, 0); g.add(Mesh(new THREE.CircleGeometry(.16, 22), D.face, 0, 1.86, .148)); g.add(Mesh(boxGeo(.36, .7, .05), T.basalt, 0, 1.5, -.15)); }
  { const sh = new THREE.Shape(); sh.moveTo(-.2, 0); sh.lineTo(.2, 0); sh.lineTo(.14, .26); sh.quadraticCurveTo(0, .52, -.14, .26); sh.closePath(); g.add(Mesh(new THREE.ShapeGeometry(sh), G, 0, kind === 'ganesh' ? 2.04 : 1.98, .06)); g.add(Mesh(new THREE.CylinderGeometry(.16, .16, .06, 16), G, 0, kind === 'ganesh' ? 2.06 : 2.0, 0)); }
  // two arms: one raised in blessing, one holding what is theirs
  const arm = (sx, up) => { const sh = V(sx * .2, 1.5, 0), el = V(sx * .32, 1.2, .08), hd = up ? V(sx * .3, 1.5, .2) : V(sx * .22, 1.05, .25); tmpLimb(g, skin, sh, el, .04); tmpLimb(g, skin, el, hd, .036); E(skin, .045, .045, .045, hd.x, hd.y, hd.z); g.add(Mesh(new THREE.TorusGeometry(.04, .01, 6, 10), G, (el.x + hd.x) / 2, (el.y + hd.y) / 2, (el.z + hd.z) / 2, Math.PI / 2)); return hd; };
  arm(1, true); const h = arm(-1, false);
  if (kind === 'lakshmi') { g.add(Mesh(new THREE.CylinderGeometry(.01, .01, .3, 4), T.leaf, h.x, h.y + .12, h.z)); E(T.lotus, .08, .06, .08, h.x, h.y + .3, h.z); E(G, .1, .06, .1, .24, 1.0, .25); }
  if (kind === 'saraswati') { g.add(Mesh(new THREE.CylinderGeometry(.025, .03, 1.2, 8), D.roofBr, -.05, 1.25, .26, 0, 0, -.9)); E(D.roofBr, .14, .14, .1, .3, 1.0, .26); E(D.roofBr, .1, .1, .08, -.38, 1.48, .26); }
  if (kind === 'ganesh') { E(T.marigold, .1, .06, .1, h.x, h.y + .04, h.z); E(G, .06, .06, .06, h.x, h.y + .1, h.z); }
  if (kind === 'kartik') { const c = new THREE.TorusGeometry(.55, .015, 4, 18, Math.PI * .8); g.add(Mesh(c, D.roofBr, h.x - .05, h.y + .3, h.z, 0, Math.PI / 2, -Math.PI * .4)); g.add(Mesh(new THREE.CylinderGeometry(.006, .006, .95, 4), T.white, h.x + .02, h.y + .3, h.z)); }
  g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}
// a gilded arch frame on the Durga stage, studded with coloured flowers
function dhkFrame(D, T, x, y, z, w, h, ry = 0) {
  const g = new THREE.Group(), cols = [T.marigoldR, D.sariW, D.green, T.marigold];
  for (const sx of [-1, 1]) { g.add(Mesh(boxGeo(.14, h, .1), T.gold, sx * w / 2, h / 2, 0)); for (let k = 0; k < 8; k++) g.add(Mesh(new THREE.SphereGeometry(.045, 6, 5), cols[k % 4], sx * w / 2, .2 + k * (h - .3) / 8, .06)); }
  g.add(Mesh(new THREE.TorusGeometry(w / 2, .08, 6, 20, Math.PI), T.gold, 0, h, 0)); g.add(Mesh(new THREE.TorusGeometry(w / 2 + .14, .04, 6, 20, Math.PI), T.gold, 0, h, 0));
  for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI; g.add(Mesh(new THREE.SphereGeometry(.05, 6, 5), cols[k % 4], Math.cos(a) * (w / 2 + .07), h + Math.sin(a) * (w / 2 + .07), .06)); }
  g.add(Mesh(new THREE.ConeGeometry(.1, .3, 8), T.gold, 0, h + w / 2 + .25, 0));
  g.position.set(x, y, z); g.rotation.y = ry; bake(g);
}
// a dhak, the big festival drum, with its white plume: knocked off its feet it rolls
function dhkDhak(D, x, y, z, ry = 0) {
  const g = new THREE.Group(), pts = [[0, -.38], [.25, -.38], [.31, -.2], [.33, 0], [.31, .2], [.25, .38], [0, .38]].map(([a, b]) => new THREE.Vector2(a, b));
  const body = new THREE.LatheGeometry(pts, 16); body.rotateZ(Math.PI / 2); g.add(Mesh(body, D.dhak, 0, 0, 0));
  for (const sx of [-1, 1]) { g.add(Mesh(new THREE.CircleGeometry(.25, 16), D.skinD, sx * .385, 0, 0, 0, sx * Math.PI / 2, 0)); g.add(Mesh(new THREE.TorusGeometry(.25, .02, 4, 16), D.iron, sx * .38, 0, 0, 0, Math.PI / 2, 0)); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; g.add(Mesh(new THREE.CylinderGeometry(.006, .006, .78, 3), D.iron, 0, Math.cos(a) * .3, Math.sin(a) * .3, 0, 0, Math.PI / 2)); }
  for (let k = 0; k < 7; k++) g.add(Mesh(new THREE.ConeGeometry(.04, .5, 5), D.plume, -.2 + k * .07, .5, 0, 0, 0, (k - 3) * .12));
  return brkProp(g, { x, y: y + .33, z, ry, kind: 'dhak', hp: 1.2, mass: 9, size: [.8, .66, .66], m: 'crate', name: 'ঢাক' });
}
// a low brick planter with shrubs: low cover that bursts into bricks and leaves
function dhkPlanter(D, T, x, z, w, ry = 0) {
  const g = new THREE.Group(); g.add(Mesh(boxGeo(w, .5, .55), T.brick, 0, -.05, 0)); g.add(Mesh(boxGeo(w + .04, .06, .59), D.red, 0, .2, 0));
  for (let k = 0; k < Math.round(w / .45); k++) g.add(Mesh(new THREE.IcosahedronGeometry(.24, 0), T.leaf, -w / 2 + .25 + k * .45, .38, 0, k, k * 2, 0));
  return brkProp(g, { x, y: .3, z, ry, kind: 'planter', hp: 5, mass: 70, size: [w, .6, .55], frag: { n: 14, mats: [T.brick, T.brick, T.leaf, D.red], s: .14, spread: 1.4 }, m: 'crate', name: 'টব' });
}
// a brass lamp stand (pancha-pradip) away from the shrine: it topples with a clang
function dhkLampStand(D, T, x, y, z) {
  const g = new THREE.Group(); g.add(Mesh(new THREE.CylinderGeometry(.18, .22, .05, 12), T.brass, 0, -.55, 0)); g.add(Mesh(new THREE.CylinderGeometry(.025, .035, 1.0, 8), T.brass, 0, -.05, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.16, .06, .08, 12), T.brass, 0, .48, 0)); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; g.add(Mesh(new THREE.SphereGeometry(.02, 6, 5), T.flame, Math.cos(a) * .12, .55, Math.sin(a) * .12)); }
  return brkProp(g, { x, y: y + .58, z, kind: 'lamp', hp: .6, mass: 3, size: [.4, 1.16, .4], metal: true, m: 'c-fit', shadow: false, name: 'প্রদীপ' });
}

/* ---- ঢাকেশ্বরী as an ancient temple (2026-12-29, Saimon's three photos: a pyramidal carved sandstone tower, a hall of densely carved stone
   pillars, a rock-cut court of dark basalt with cliff walls, galleries and a tall carved pillar). The real-photo version is kept in
   dev/temples/dhakeshwari_real_version.js ---- */
function ancMats() {
  if (ancMats.m) return ancMats.m;
  // carved stone: pilasters, mouldings and niches with figures, weathered (base colour, shadow colour, light colour)
  const carved = (base, dark, light, tile) => tex(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) { g.fillStyle = `rgba(0,0,0,${rand(0, .06)})`; g.fillRect(0, y, s, 2); }
    g.fillStyle = dark; g.fillRect(0, 0, s, 10); g.fillRect(0, s - 14, s, 14); g.fillStyle = light; g.fillRect(0, 10, s, 5); g.fillRect(0, s - 20, s, 6);
    for (let x = 0; x < s; x += 18) { g.fillStyle = dark; g.fillRect(x, s - 14, 9, 14); }
    for (const px of [0, 128]) { g.fillStyle = light; g.fillRect(px + 4, 15, 22, s - 35); g.fillStyle = dark; g.fillRect(px + 26, 15, 4, s - 35); g.fillRect(px + 2, 15, 3, s - 35); for (let y = 40; y < s - 30; y += 34) { g.fillStyle = dark; g.fillRect(px + 2, y, 28, 4); } }
    for (const nx of [64, 192]) { // a niche: a dark recess with an arched top, a figure standing in it, a little canopy above
      g.fillStyle = dark; g.beginPath(); g.moveTo(nx - 26, s - 22); g.lineTo(nx - 26, 92); g.quadraticCurveTo(nx, 58, nx + 26, 92); g.lineTo(nx + 26, s - 22); g.fill();
      g.fillStyle = light; g.beginPath(); g.arc(nx, 108, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(nx - 10, 118); g.lineTo(nx + 10, 118); g.lineTo(nx + 14, 170); g.lineTo(nx + 8, 222); g.lineTo(nx - 8, 222); g.lineTo(nx - 14, 170); g.fill();
      g.fillRect(nx - 24, 128, 10, 4); g.fillRect(nx + 14, 128, 10, 4); g.fillStyle = base; g.fillRect(nx - 32, 40, 64, 10); g.fillStyle = dark; g.fillRect(nx - 32, 50, 64, 3); }
    stains(g, s, 26, '40,30,20', .04, .12, 10, 60); grain(g, s, 16); }, tile);
  const rock = (base, tile) => tex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(20,18,16,${rand(.15, .45)})`; g.lineWidth = rand(1, 4); g.beginPath(); let x = rand(0, s), y = rand(0, s); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-12, 12); y += rand(10, 40); g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,250,240,${rand(.03, .09)})`; g.fillRect(rand(0, s), rand(0, s), rand(10, 60), rand(4, 20)); }
    stains(g, s, 30, '20,18,14', .05, .15, 10, 70); grain(g, s, 22); }, tile);
  const slab = tex(256, (g, s) => { g.fillStyle = '#5b544b'; g.fillRect(0, 0, s, s); const r = seeded(9);
    for (let y = 0; y < s; y += 64) { let x = (y / 64 % 2) * 40; while (x < s + 80) { const w = 60 + r() * 70; const c = 150 + r() * 40 | 0; g.fillStyle = `rgb(${c + 30},${c + 12},${c - 10})`; g.fillRect(x + 3, y + 3, w - 6, 58); x += w; } }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,45,30,${rand(.05, .15)})`; g.beginPath(); g.arc(rand(0, s), rand(0, s), rand(4, 20), 0, 7); g.fill(); } grain(g, s, 12); }, 4.5);
  const jali = ctex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#9c7a52'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.fill(); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#6e5232'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
  const relief = ctex(512, 256, (g, w, h) => { g.fillStyle = '#6a5a48'; g.fillRect(0, 0, w, h); const r = seeded(31);
    for (let i = 0; i < 16; i++) { const x = 20 + i * 31 + r() * 6, y = 120 + r() * 60; g.fillStyle = '#8a7660'; g.beginPath(); g.arc(x, y - 52, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 9, y - 42); g.lineTo(x + 9, y - 42); g.lineTo(x + 12, y); g.lineTo(x - 12, y); g.fill(); g.fillRect(x - 3, y, 6, 40); }
    for (const y of [20, 236]) { g.fillStyle = '#4a3e32'; g.fillRect(0, y - 8, w, 16); } stains(g, w, 20, '30,24,18', .05, .15, 10, 60); });
  const R = (kind, pal, tile, seed, o = {}) => new THREE.MeshStandardMaterial({ ...ancRelief(kind, pal, tile, seed), ...o });
  const m = ancMats.m = {
    sand: R('carved', [[92, 60, 36], [218, 176, 128], [60, 45, 30]], 3.2, 3), sandP: R('ashlar', [[100, 70, 44], [214, 172, 124], [70, 52, 34]], 3.6, 5), sandD: R('ashlar', [[78, 50, 30], [176, 130, 88], [50, 36, 24]], 3, 7),
    basalt: R('rock', [[34, 32, 30], [124, 118, 110], [22, 20, 18]], 7, 11), basaltC: R('carved', [[30, 28, 26], [132, 126, 118], [18, 16, 14]], 3.2, 13), basaltD: R('rock', [[26, 24, 22], [92, 88, 82], [16, 14, 12]], 4, 17),
    slab: R('slab', [[70, 60, 48], [200, 182, 154], [92, 76, 56]], 4.5, 19), scrub: stdc(0xa8925a, { roughness: 1 }), shrub: stdc(0x6b7a3a, { roughness: 1 }), dark: stdc(0x1a1714, { roughness: 1 }),
    jali: [new THREE.MeshStandardMaterial({ map: jali, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })],
    relief: new THREE.MeshStandardMaterial({ map: relief, roughness: .9 }), wood: stdc(0x4a2e1a, { roughness: .8 }),
    sandDS: R('ashlar', [[100, 70, 44], [214, 172, 124], [70, 52, 34]], 3.6, 5, { side: THREE.DoubleSide }),
    rosette: new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w) => { g.fillStyle = '#a57a50'; g.fillRect(0, 0, w, w); const c = w / 2;
      for (let r = 124; r > 10; r -= 14) { g.strokeStyle = r % 28 ? '#6e4a2c' : '#d4ab7c'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
      for (const [r, n, l] of [[96, 24, 16], [64, 16, 14], [34, 10, 12]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.fillStyle = '#c99c6c'; g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, l, l * .45, a, 0, 7); g.fill(); g.strokeStyle = '#6e4a2c'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = '#d4ab7c'; g.beginPath(); g.arc(c, c, 14, 0, 7); g.fill(); }), roughness: .9, transparent: true }),
  };
  return m;
}
// a densely carved stone pillar (interior photo): a moulded base with a figure panel, a square shaft with bands, a sixteen-sided drum,
// a cushion capital, bracket arms with little figures, a slab on top. Height h, width w, standing at y0. Baked; the caller adds the solid
function ancPillar(A, x, z, h, w = .7, y0 = 0, mat) {
  const g = new THREE.Group(), S = mat || A.sand, Dk = A.sandD;
  const b = h * .2; g.add(Mesh(boxGeo(w * 1.3, .2, w * 1.3), Dk, 0, .1, 0)); g.add(Mesh(boxGeo(w * 1.18, b, w * 1.18), S, 0, .2 + b / 2, 0)); g.add(Mesh(boxGeo(w * 1.26, .12, w * 1.26), Dk, 0, .2 + b, 0));
  let y = .26 + b; const s1 = h * .22; g.add(Mesh(boxGeo(w, s1, w), S, 0, y + s1 / 2, 0)); for (const f of [.25, .75]) g.add(Mesh(boxGeo(w * 1.08, .1, w * 1.08), Dk, 0, y + s1 * f, 0)); y += s1;
  const s2 = h * .2; g.add(Mesh(new THREE.CylinderGeometry(w * .46, w * .5, s2, 16), S, 0, y + s2 / 2, 0)); for (const f of [.15, .5, .85]) g.add(Mesh(new THREE.CylinderGeometry(w * .53, w * .53, .08, 16), Dk, 0, y + s2 * f, 0)); y += s2;
  const s3 = h * .12; g.add(Mesh(boxGeo(w * .9, s3, w * .9), S, 0, y + s3 / 2, 0)); y += s3;
  const cu = new THREE.SphereGeometry(w * .62, 16, 8); cu.scale(1, .42, 1); g.add(Mesh(cu, S, 0, y + w * .2, 0)); y += w * .4;
  const top = h - .26; for (const r of [0, Math.PI / 2]) { const arm = Mesh(boxGeo(w * 2.3, (top - y) * .7, w * .5), S, 0, y + (top - y) * .35, 0, 0, r, 0); g.add(arm); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, fx = Math.cos(a) * w * .95, fz = Math.sin(a) * w * .95; g.add(Mesh(new THREE.CapsuleGeometry(w * .09, (top - y) * .55, 3, 6), Dk, fx, y + (top - y) * .3, fz, Math.sin(a) * .3, 0, -Math.cos(a) * .3)); }
  g.add(Mesh(boxGeo(w * 2.4, .26, w * 2.4), S, 0, h - .13, 0));
  g.position.set(x, y0, z); bake(g);
}
// the tall square carved pillar of the court (dhvajastambha, photo of the surroundings), on a stepped plinth with a little pavilion on top
function ancStambha(A, x, z, h = 13, w = 1.4) {
  const g = new THREE.Group(), S = A.basaltC, D = A.basaltD;
  for (let k = 0; k < 3; k++) g.add(Mesh(boxGeo(w * (2.3 - k * .35), .45, w * (2.3 - k * .35)), k % 2 ? D : S, 0, .225 + k * .45, 0));
  let y = 1.35; const segs = [[1.0, h * .22], [.92, h * .18], [.86, h * .16], [.8, h * .16]];
  for (const [f, hh] of segs) { g.add(Mesh(boxGeo(w * f, hh, w * f), S, 0, y + hh / 2, 0)); g.add(Mesh(boxGeo(w * f * 1.12, .22, w * f * 1.12), D, 0, y + hh, 0)); y += hh + .1; }
  g.add(Mesh(boxGeo(w * 1.3, .4, w * 1.3), D, 0, y + .2, 0)); y += .4; for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(Mesh(boxGeo(.18, 1.0, .18), S, cx * w * .5, y + .5, cz * w * .5)); y += 1.0;
  g.add(Mesh(boxGeo(w * 1.4, .35, w * 1.4), D, 0, y + .17, 0)); const d = new THREE.SphereGeometry(w * .55, 12, 8, 0, 6.283, 0, Math.PI / 2); g.add(Mesh(d, S, 0, y + .35, 0));
  g.position.set(x, 0, z); bake(g); solid(x, z, w * 2.3, w * 2.3, 1.35, 0, 'wall').mat = S; solid(x, z, w, w, h, 1.35, 'wall').mat = S;
}
// a stone elephant, life size (the court at Ellora has them)
function ancElephant(A, x, z, ry = 0, s = 1) {
  const g = new THREE.Group(), M = A.basalt, E = (sx, sy, sz, px, py, pz) => { const o = new THREE.SphereGeometry(1, 14, 10); o.scale(sx, sy, sz); g.add(Mesh(o, M, px, py, pz)); };
  E(1.5, 1.05, .95, 0, 2.0, 0); for (const [lx, lz] of [[-.95, .5], [-.95, -.5], [.95, .5], [.95, -.5]]) g.add(Mesh(new THREE.CylinderGeometry(.3, .34, 1.5, 10), M, lx, .75, lz));
  E(.62, .62, .58, 1.6, 2.5, 0); for (const sz of [-1, 1]) { const ear = new THREE.SphereGeometry(.6, 10, 8); ear.scale(.12, 1, .9); g.add(Mesh(ear, M, 1.45, 2.45, sz * .62, 0, sz * .4, 0)); g.add(Mesh(new THREE.ConeGeometry(.06, .7, 6), A.sandP, 2.05, 1.95, sz * .22, 0, 0, -1.9)); }
  const c = new THREE.CatmullRomCurve3([V(2.1, 2.4, 0), V(2.35, 1.8, 0), V(2.35, 1.0, 0), V(2.2, .45, 0), V(2.35, .25, 0)]); g.add(Mesh(new THREE.TubeGeometry(c, 14, .14, 8), M, 0, 0, 0));
  g.add(Mesh(boxGeo(3.6, .35, 1.9), A.basaltD, .2, .17, 0)); g.add(Mesh(new THREE.CylinderGeometry(.04, .02, .8, 5), M, -1.5, 1.9, 0, 0, 0, -.5));
  g.scale.setScalar(s); g.position.set(x, 0, z); g.rotation.y = ry; bake(g);
  const q = Math.abs(Math.sin(ry)) > .7; solid(x, z, (q ? 2.0 : 4.2) * s, (q ? 4.2 : 2.0) * s, 3.0 * s, 0, 'wall').mat = M;
}
// a little stone shrine in the old southern style: a moulded base, walls with pilasters and a niche, a stepped pyramid roof of little
// pavilions and a domed cap with a pot finial (the small shrines in the photos)
function ancShrine(A, T, x, z, w = 3.4, ry = 0, mat) {
  const g = new THREE.Group(), S = mat || A.sand, Dk = mat === A.basaltC ? A.basaltD : A.sandD, P = mat === A.basaltC ? A.basalt : A.sandP;
  g.add(Mesh(boxGeo(w * 1.12, .6, w * 1.12), Dk, 0, .3, 0)); g.add(Mesh(boxGeo(w * 1.18, .12, w * 1.18), P, 0, .64, 0));
  const wh = w * .85; g.add(Mesh(boxGeo(w, wh, w), S, 0, .7 + wh / 2, 0));
  g.add(Mesh(boxGeo(w * .36, wh * .6, .06), A.dark, 0, .7 + wh * .36, w / 2 + .01));
  let y = .7 + wh; g.add(Mesh(boxGeo(w * 1.16, .26, w * 1.16), Dk, 0, y + .13, 0)); y += .26;
  for (let k = 0; k < 3; k++) { const ww = w * (.92 - k * .2), hh = w * .22; g.add(Mesh(boxGeo(ww, hh, ww), P, 0, y + hh / 2, 0)); g.add(Mesh(boxGeo(ww * 1.1, .12, ww * 1.1), Dk, 0, y + hh, 0));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const o of [-.33, 0, .33]) { const px = Math.cos(a) * ww * .5 - Math.sin(a) * o * ww, pz = Math.sin(a) * ww * .5 + Math.cos(a) * o * ww; g.add(Mesh(boxGeo(.22 * w / 3.4, .3 * w / 3.4, .22 * w / 3.4), S, px, y + hh + .2 * w / 3.4, pz)); } }
    y += hh + .12; }
  const dm = new THREE.SphereGeometry(w * .3, 12, 8); dm.scale(1, .75, 1); g.add(Mesh(dm, S, 0, y + w * .12, 0)); g.add(Mesh(new THREE.SphereGeometry(w * .07, 8, 6), T.gold, 0, y + w * .38, 0)); g.add(Mesh(new THREE.ConeGeometry(w * .03, w * .14, 6), T.gold, 0, y + w * .48, 0));
  g.position.set(x, 0, z); g.rotation.y = ry; bake(g);
  const sd = solid(x, z, w * 1.12, w * 1.12, .7 + wh + .3, 0, 'wall'); sd.mat = S; sd.nomark = true; return y + w * .55;
}
// the great tower (photo of the outside): a pyramid of storeys, every one ringed with little pavilions, a domed cap and a pot finial
function ancVimana(A, T, x, z, y0, W, D, n = 11, th = 2.3) {
  const g = new THREE.Group(), S = A.sand, Dk = A.sandD, P = A.sandP;
  let y = y0, w = W, d = D;
  for (let k = 0; k < n; k++) {
    const hh = th * .72; g.add(Mesh(boxGeo(w, hh, d), S, 0, y + hh / 2, 0)); g.add(Mesh(boxGeo(w + .5, th * .14, d + .5), Dk, 0, y + hh + th * .07, 0));
    const ky = y + hh + th * .14, kh = th * .5, ks = Math.min(1.1, .5 + w * .03);
    for (const [L, ax] of [[w, 'x'], [d, 'z']]) { const cnt = Math.max(2, Math.floor(L / 2.2)); for (let i = 0; i < cnt; i++) { const o = -L / 2 + (i + .5) * L / cnt, big = i === 0 || i === cnt - 1 || i === (cnt >> 1);
      for (const sg of [-1, 1]) { const px = ax === 'x' ? o : sg * (w / 2 - .2), pz = ax === 'x' ? sg * (d / 2 - .2) : o;
        g.add(Mesh(boxGeo(ks, kh, ks), P, px, ky + kh / 2, pz));
        if (big) { const cap = new THREE.SphereGeometry(ks * .55, 8, 6); cap.scale(1, .8, 1); g.add(Mesh(cap, S, px, ky + kh + ks * .2, pz)); }
        else { const bar = new THREE.CylinderGeometry(ks * .45, ks * .45, ks * 1.05, 8, 1, false, 0, Math.PI); bar.rotateZ(Math.PI / 2); if (ax !== 'x') bar.rotateY(Math.PI / 2); g.add(Mesh(bar, S, px, ky + kh, pz)); } } } }
    y += th; const sh = (k < 3 ? 1.6 : 1.85); w -= sh; d -= sh * D / W;
  }
  g.add(Mesh(boxGeo(w + .6, .5, d + .6), Dk, 0, y + .25, 0)); y += .5;
  const nk = new THREE.CylinderGeometry(w * .42, w * .48, 1.2, 8); g.add(Mesh(nk, P, 0, y + .6, 0, 0, Math.PI / 8, 0)); y += 1.2;
  const dm = new THREE.SphereGeometry(w * .62, 8, 8, 0, 6.283, 0, Math.PI * .55); dm.scale(1, .85, 1); g.add(Mesh(dm, S, 0, y, 0, 0, Math.PI / 8, 0));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.add(Mesh(new THREE.ConeGeometry(.35, .9, 6), P, Math.cos(a) * w * .5, y - .1, Math.sin(a) * w * .5)); }
  y += w * .5; g.add(Mesh(new THREE.SphereGeometry(.55, 10, 8), T.gold, 0, y + .3, 0)); g.add(Mesh(new THREE.ConeGeometry(.22, 1.2, 8), T.gold, 0, y + 1.2, 0));
  g.position.set(x, 0, z); bake(g); return y + 1.8;
}

/* ---- realistic stone for the ancient ঢাকেশ্বরী (Saimon 2026-12-29: "looks so unrealistic.. make it realisitic"): every stone is a
   height field worked out pixel by pixel (carved mouldings, pilasters, niches with figures, ashlar courses, fractured rock, worn floor
   slabs) and turned into a colour map, a normal map (so light catches the carving) and a roughness map, with weathering, grime streaks
   under the ledges and pitting ---- */
function ancNoise(seed) { // tileable value noise and fbm on a period of p cells
  const H = (x, y, p) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const n = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = H(xi, yi, p), b = H(xi + 1, yi, p), c = H(xi, yi + 1, p), d = H(xi + 1, yi + 1, p); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  return (x, y, p, oct = 4) => { let s = 0, w = .5, f = 1; for (let o = 0; o < oct; o++) { s += w * n(x * p * f, y * p * f, p * f); w *= .5; f *= 2; } return s; };
}
function ancRelief(kind, pal, tile, seed = 1, S = 512) {
  const N = ancNoise(seed), h = new Float32Array(S * S), grime = new Float32Array(S * S), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S, k = j * S + i; let y = 0, g = 0; // v = 0 at the top of the picture
    if (kind === 'carved') {
      // mouldings top and bottom: a rounded torus, a flat fillet, a row of dentils, a band of lotus petals
      if (v < .06) y = .75 + .25 * Math.sin(v / .06 * Math.PI);
      else if (v < .09) y = .55;
      else if (v < .14) y = (Math.floor(u * 32) % 2) ? .8 : .45;
      else if (v > .9) { const t = (v - .9) / .1; y = .6 + .35 * Math.sin(t * Math.PI); }
      else if (v > .84) { const pu = (u * 16) % 1, t = (v - .84) / .06; y = .5 + .45 * Math.max(0, Math.sin(pu * Math.PI)) * (1 - t * .6); }
      else { // the wall: pilasters with flutes, and between them a niche with a standing figure under a carved arch, and lattice panels
        const pu = (u * 2) % 1;
        if (pu < .16) { y = .82 + (Math.abs(((pu * 5 * 6) % 1) - .5) < .12 ? -.12 : 0); if (Math.abs(v - .48) < .02 || Math.abs(v - .2) < .02) y = .95; }
        else { const nx = (pu - .58) / .3, nyTop = .3;
          const inNiche = Math.abs(nx) < .72 && v > nyTop - .04 + .1 * (1 - Math.sqrt(Math.max(0, 1 - (nx / .72) ** 2))) && v < .8;
          if (inNiche) { y = .18;
            const fx = nx / .72, fy = (v - .3) / .5; // the figure: head, torso, hips, legs, arms
            const head = (fx * fx) / .02 + ((fy - .12) ** 2) / .006 < 1, torso = Math.abs(fx) < .2 - fy * .05 && fy > .18 && fy < .5, legs = Math.abs(Math.abs(fx) - .08) < .07 && fy >= .5 && fy < .95,
              arms = Math.abs(Math.abs(fx) - .3) < .06 && fy > .2 && fy < .45, crown = Math.abs(fx) < .1 && fy > .02 && fy < .07;
            if (head || torso || legs || arms || crown) y = .55 + .3 * Math.sqrt(Math.max(0, 1 - fx * fx * 6)) * (torso ? 1 : .8);
          } else { y = .62; if (v < .3 && v > .17) y = .62 + .25 * Math.max(0, Math.sin(((pu - .16) / .84) * Math.PI * 5)); if (v > .8) y = .7; }
        }
      }
      y += (N(u, v, 8, 4) - .5) * .12 + (N(u, v, 32, 2) - .5) * .06; // weathering
      g = sm(.0, 1, N(u, v * .25 + .3, 4, 3)) * sm(.14, .5, v) * .7 + sm(.75, 1, v) * .35; // grime runs down from the ledges and gathers at the foot
    } else if (kind === 'ashlar') {
      const row = Math.floor(v * 6), bu = (u * 3 + (row % 2) * .5) % 1, bv = (v * 6) % 1, e = Math.min(bu, 1 - bu, bv * 2, (1 - bv) * 2);
      y = sm(0, .04, e) * (.75 + (N(Math.floor(u * 3 + (row % 2) * .5) / 3 + .1, row / 6, 3, 1) - .5) * .2) + (N(u, v, 16, 4) - .5) * .18;
      g = sm(.2, 1, N(u * .5, v * .2, 4, 3)) * .6 + (1 - sm(0, .03, e)) * .4;
    } else if (kind === 'rock') {
      const f = N(u, v, 4, 5), cr = Math.abs(N(u * 2, v * .3, 4, 3) - .5); y = f * .8 + sm(0, .06, cr) * .35 - (cr < .02 ? .3 : 0) + Math.sin(v * 40 + N(u, v, 4, 2) * 6) * .04;
      g = sm(.4, .8, N(u, v * .2, 6, 3)) * .8;
    } else if (kind === 'slab') {
      const row = Math.floor(v * 3), off = N(row / 3, .5, 3, 1), bu = (u * 2 + off) % 1, bv = (v * 3) % 1, e = Math.min(bu, 1 - bu, bv * 1.5, (1 - bv) * 1.5);
      y = sm(0, .03, e) * (.8 + (N(Math.floor(u * 2 + off) / 2, row / 3, 2, 1) - .5) * .3) + (N(u, v, 16, 4) - .5) * .1 - (N(u, v, 64, 1) > .82 ? .15 : 0);
      g = (1 - sm(0, .05, e)) * .6 + sm(.3, .9, N(u, v, 3, 3)) * .4;
    }
    h[k] = y; grime[k] = g;
  }
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cC = mk(), cN = mk(), cR = mk(), gC = cC.getContext('2d'), gN = cN.getContext('2d'), gR = cR.getContext('2d');
  const iC = gC.createImageData(S, S), iN = gN.createImageData(S, S), iR = gR.createImageData(S, S), [lo, hi, gr] = pal, st = kind === 'rock' ? 5 : 7;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, at = (x, y) => h[((y + S) % S) * S + ((x + S) % S)];
    const dx = (at(i + 1, j) - at(i - 1, j)) * st, dy = (at(i, j - 1) - at(i, j + 1)) * st, l = Math.hypot(dx, dy, 1);
    iN.data[k * 4] = (-dx / l * .5 + .5) * 255; iN.data[k * 4 + 1] = (-dy / l * .5 + .5) * 255; iN.data[k * 4 + 2] = (1 / l * .5 + .5) * 255; iN.data[k * 4 + 3] = 255;
    const cav = Math.max(0, Math.min(1, h[k] * 1.1)), t = .25 + .75 * cav, vr = (N(i / S, j / S, 6, 3) - .5) * .25, gg = grime[k];
    for (let c = 0; c < 3; c++) iC.data[k * 4 + c] = Math.max(0, Math.min(255, (lo[c] + (hi[c] - lo[c]) * t) * (1 + vr) * (1 - gg * .35) + gr[c] * gg * .35));
    iC.data[k * 4 + 3] = 255; const r = 200 + (1 - cav) * 40 - gg * 30; iR.data[k * 4] = iR.data[k * 4 + 1] = iR.data[k * 4 + 2] = r; iR.data[k * 4 + 3] = 255;
  }
  gC.putImageData(iC, 0, 0); gN.putImageData(iN, 0, 0); gR.putImageData(iR, 0, 0);
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = 8; return t; };
  return { map: T(cC, true), normalMap: T(cN), roughnessMap: T(cR), normalScale: new THREE.Vector2(1.6, 1.6), roughness: 1, metalness: 0 };
}
// grime at the foot of a wall: dark and dusty at the ground, fading upwards (a plane laid against the wall)
function ancGrime() { if (ancGrime.m) return ancGrime.m;
  const t = ctex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(.6, 'rgba(50,38,24,.35)'); gr.addColorStop(1, 'rgba(70,55,35,.75)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(30,22,14,${rand(.05, .2)})`; g.fillRect(rand(0, w), rand(h * .3, h), rand(1, 3), rand(6, 40)); } });
  t.wrapS = THREE.RepeatWrapping; return ancGrime.m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }); }
// dust and sand drifted on the floor (decal)
function ancDust() { if (ancDust.m) return ancDust.m;
  const t = ctex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(196,168,120,.6)'); gr.addColorStop(1, 'rgba(196,168,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 400; i++) { const a = rand(0, 6.283), r = Math.sqrt(rand(0, 1)) * w * .45; g.fillStyle = `rgba(${rand(150, 200) | 0},${rand(125, 165) | 0},${rand(85, 120) | 0},${rand(.1, .35)})`; g.fillRect(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 2, 2); } });
  return ancDust.m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }); }
// a rock face: a plane cut into many cells, pushed in and out by noise, so the cliff is broken and uneven (faces +z before rotation)
function ancRockFace(w, h, seed = 1, amp = .9) {
  const g = new THREE.PlaneGeometry(w, h, Math.max(2, Math.round(w / 1.2)), Math.max(2, Math.round(h / 1.2))), p = g.attributes.position, uv = g.attributes.uv, N = ancNoise(seed);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), edge = Math.min(1, (w / 2 - Math.abs(x)) / 1.5, (h / 2 - y) / 2);
    p.setZ(i, (N(x / 40 + .5, y / 40 + .5, 4, 4) - .55) * amp * 2.2 * Math.max(.2, edge) + (Math.floor((y + h / 2) / 2.3) % 2 ? .15 : -.1) * edge); uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); }
  g.computeVertexNormals(); return g;
}

export { HOS_GAL_PAGODA, HOS_GAL_TEMPLE, TMP_ON, ancDust, ancElephant, ancGrime, ancMats, ancPillar, ancRockFace, ancShrine, ancStambha, ancVimana, dhkCusp, dhkDevi, dhkDhak, dhkFrame, dhkGrilleArch, dhkLampStand, dhkMats, dhkPlanter, hosDesk, hosLantern, hosUpper, tmpBell, tmpBuddha, tmpCenser, tmpCnMats, tmpCompound, tmpDonBox, tmpDurga, tmpFlags, tmpFrontWall, tmpGarland, tmpLamps, tmpLion, tmpMats, tmpOffer, tmpOnTick, tmpQuad, tmpRedLanternB, tmpRoundWin, tmpSideWalls, tmpStoneLantern, tmpUpRoof, tmpUvPlane };
