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

export { HOS_GAL_PAGODA, HOS_GAL_TEMPLE, hosDesk, hosLantern, hosUpper, tmpBell, tmpCompound, tmpFlags, tmpFrontWall, tmpGarland, tmpLamps, tmpMats, tmpSideWalls, tmpTiers };
