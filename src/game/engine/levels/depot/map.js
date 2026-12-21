import '../tutorial/map.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { envUsers } from '../../world/sky.js';
import { MAT, boxGeo, containerTex, std } from '../../world/textures.js';
import { box, level, put, solid, tplane } from '../builder.js';
import { BNF, ctex, signTex, stdc } from '../../world/dhakaTextures.js';
import { vx } from '../../world/props.js';
import { addPane } from '../../physics/glass.js';

/* ---- Kamalapur container depot (কমলাপুর কন্টেইনার ডিপো), level ৭: materials and pieces ---- */
function depotMats() {
  if (depotMats.m) return depotMats.m;
  const cols = ['#a54a2b', '#2d6a6c', '#3a5079', '#c9a23c', '#e4e0d6', '#55662e', '#7f858b', '#b02a24'];
  const body = [MAT.c1, MAT.c2, MAT.c3, MAT.c4, ...cols.slice(4).map(c => std(containerTex(c), { roughness: .75, metalness: .25 }))];
  const codes = ['BDCU', 'KMLU', 'TGHU', 'MSKU', 'CAIU', 'PONU', 'SEGU', 'HLXU'];
  // the door end of a box: two leaves, four locking bars, the owner's code stencilled on
  const door = cols.map((c, i) => new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 10) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 3, H); }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(W / 2 - 2, 0, 4, H); g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8); g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
    for (const x of [.16, .36, .64, .84]) { g.fillStyle = '#8b8f92'; g.fillRect(x * W - 3, 10, 6, H - 20); g.fillStyle = '#5c6063'; g.fillRect(x * W - 9, H * .52, 18, 10); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '700 19px monospace'; g.fillText(`${codes[i]} ${100000 + ((i * 7919) % 899999)} ${i}`, 16, 40);
    g.font = '700 13px monospace'; g.fillText('MAX GROSS 30480 KG', 140, 70); g.fillText('TARE 2200 KG', 140, 88);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(90,40,16,${rand(.08, .25)})`; g.fillRect(rand(0, W), rand(0, H), rand(2, 7), rand(8, 50)); }
  }), roughness: .72, metalness: .25 }));
  const drumTex = ctex(256, 128, (g, W, H) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, W, H);
    for (const y of [.03, .33, .66, .97]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y * H - 3, W, 6); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, y * H + 3, W, 2); }
    g.fillStyle = '#f4f1e6'; g.fillRect(W * .55, H * .4, W * .3, H * .2);
    g.fillStyle = '#c41c12'; g.beginPath(); g.moveTo(W * .6, H * .5); g.lineTo(W * .62, H * .42); g.lineTo(W * .64, H * .5); g.lineTo(W * .62, H * .58); g.fill();
    g.fillStyle = '#111'; g.font = `700 22px ${BNF}`; g.fillText('দাহ্য', W * .66, H * .56);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(70,35,12,${rand(.08, .3)})`; g.fillRect(rand(0, W), rand(0, H), rand(2, 10), rand(2, 18)); }
  });
  const m = depotMats.m = {
    body, door,
    inside: stdc(0x1a1712, { roughness: 1, side: THREE.DoubleSide }),
    crane: stdc(0xe2ae1a, { roughness: .5, metalness: .35 }), steel: stdc(0x3b3f43, { roughness: .5, metalness: .6 }),
    rope: stdc(0x222222, { roughness: .6, metalness: .5 }), tyre: stdc(0x151515, { roughness: .9 }),
    drum: new THREE.MeshStandardMaterial({ map: drumTex, roughness: .42, metalness: .35 }),
    stump: stdc(0x14110e, { roughness: 1 }),
    tank: stdc(0x18191b, { roughness: .35, metalness: .45 }), tankRed: stdc(0xa8231c, { roughness: .4, metalness: .3 }), tankBand: stdc(0xe7e1cf, { roughness: .6 }),
    gun: stdc(0x1b1c1e, { roughness: .45, metalness: .6 }), stock: stdc(0x6a3d1d, { roughness: .7 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c8, emissiveIntensity: 2.2, roughness: .3 }),
    beam: new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: .045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    pool: new THREE.MeshBasicMaterial({ map: ctex(128, 128, (g, W) => { const r = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, 'rgba(255,235,190,1)'); r.addColorStop(.6, 'rgba(255,215,150,.4)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, W, W); }), transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd9b230, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }),
    sign: new THREE.MeshStandardMaterial({ map: signTex('কমলাপুর আইসিডি · কন্টেইনার ডিপো', '#0d4a2a', '#ffffff', 1024, 128, 64), roughness: .6, side: THREE.DoubleSide }),
    warn: new THREE.MeshStandardMaterial({ map: signTex('সাবধান! দাহ্য তেল · ধূমপান নিষেধ', '#c62828', '#fff59d', 1024, 128, 60), roughness: .6, side: THREE.DoubleSide }),
    cabin: stdc(0xd9d3c1, { roughness: .8 }), cabinTrim: stdc(0x2a5d8f, { roughness: .6 }),
  };
  envUsers.push(m.tank, m.tankRed);
  return m;
}
// one container, 6.05 by 2.44 by 2.6, on stack level lvl; door end at +x (or +z) when doorSign is 1
function depotBox(D, x, z, alongX, lvl, ci, doorSign = 1) {
  const w = alongX ? 6.05 : 2.44, d = alongX ? 2.44 : 6.05, y = lvl * 2.6;
  const b = box(x, z, w, d, 2.59, D.body[ci], y, 'c-cont');
  // the steel frame along its edges
  for (const sy of [y + .06, y + 2.53]) for (const sd of [-1, 1]) {
    if (alongX) put(boxGeo(w + .02, .12, .14), D.steel, x, sy, z + sd * (d / 2 - .06)); else put(boxGeo(.14, .12, d + .02), D.steel, x + sd * (w / 2 - .06), sy, z);
  }
  if (alongX) put(new THREE.PlaneGeometry(d - .04, 2.55), D.door[ci], x + doorSign * (w / 2 + .012), y + 1.295, z, 0, doorSign * Math.PI / 2, 0);
  else put(new THREE.PlaneGeometry(w - .04, 2.55), D.door[ci], x, y + 1.295, z + doorSign * (d / 2 + .012), 0, doorSign > 0 ? 0 : Math.PI, 0);
  return b;
}
function depotStack(D, x, z, alongX, cis, doorSign = 1) { cis.forEach((ci, l) => depotBox(D, x, z, alongX, l, ci, doorSign)); }
// rail wagons run along x across the middle of the yard: a steel frame on two bogies
function depotWagon(S, x0, x1, z) {
  const X = vx(), L = x1 - x0, xc = (x0 + x1) / 2;
  put(boxGeo(L, .32, 2.6), X.trim, xc, 1.02, z); put(boxGeo(L - 1, .45, 2.0), X.under, xc, .62, z);
  for (const bx of [x0 + 1.6, x1 - 1.6]) for (const wx of [bx - .8, bx + .8]) for (const wz of [-.56, .56]) put(new THREE.CylinderGeometry(.4, .4, .12, 14), S.wheel, wx, .4, z + wz, Math.PI / 2, 0, 0);
  for (const ex of [x0, x1]) put(boxGeo(.3, .3, 2.7), S.edge, ex, 1.0, z);
  const b = solid(xc, z, L, 2.7, 1.18, 0, 'c-veh'); b.mat = X.trim; return b;
}
function depotTrack(S, z) {
  put(tplane(74, 5.6), S.gravel, 0, .014, z, -Math.PI / 2);
  for (const rz of [-.5, .5]) put(boxGeo(74, .13, .08), S.rail, 0, .125, z + rz);
  for (let x = -36.5; x <= 36.5; x += .75) put(boxGeo(.24, .07, 1.9), S.sleeper, x, .05, z);
}
// a lattice floodlight mast: the bank of lamps faces the middle of the yard, a faint beam and a warm pool on the ground under it
function depotMast(D, x, z) {
  put(new THREE.CylinderGeometry(.18, .32, 19, 8), D.steel, x, 9.5, z); solid(x, z, .7, .7, 19, 0, 'c-pole');
  const a = Math.atan2(-x, -z);
  for (let k = -1; k <= 1; k++) {
    const hx = x + Math.cos(a) * k * 1.1, hz = z - Math.sin(a) * k * 1.1;
    put(boxGeo(.9, .5, .25), D.steel, hx, 19.2, hz, 0, a, 0);
    put(new THREE.PlaneGeometry(.8, .4), D.lamp, hx + Math.sin(a) * .13, 19.2, hz + Math.cos(a) * .13, -.35, a, 0);
  }
  put(boxGeo(3.6, .12, .9), D.steel, x, 18.8, z, 0, a, 0);
  const gx = x + Math.sin(a) * 9, gz = z + Math.cos(a) * 9, L = Math.hypot(gx - x, gz - z, 19);
  const cone = new THREE.CylinderGeometry(.5, 6, L, 20, 1, true); cone.translate(0, -L / 2, 0);
  cone.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.atan2(Math.hypot(gx - x, gz - z), 19)));
  put(cone, D.beam, x, 19, z, 0, a, 0);
  put(new THREE.CircleGeometry(7, 28), D.pool, gx, .03, gz, -Math.PI / 2);
}
function depotTyres(D, x, z) {
  for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(.38, .14, 6, 14), D.tyre, x + (i % 2 ? .06 : -.04), .14 + i * .27, z, Math.PI / 2, 0, 0);
  solid(x, z, 1.05, 1.05, 1.1, 0, 'tyre');
}
// a container with its doors swung open and the gang's gun crates half unloaded in front of it
function depotGunContainer(D, M, x, z, f, open) {
  const b = box(x, z, 6.05, 2.44, 2.59, D.body[7], 0, 'c-cont');
  for (const sy of [.06, 2.53]) for (const sd of [-1, 1]) put(boxGeo(6.07, .12, .14), D.steel, x, sy, z + sd * 1.16);
  if (open) {
    put(new THREE.PlaneGeometry(2.3, 2.45), D.inside, x + 3.03 * f, 1.29, z, 0, f * Math.PI / 2, 0);
    // the two door leaves, swung right round
    for (const sd of [-1, 1]) put(boxGeo(.05, 2.5, 1.2), D.body[7], x + (3.05 + .1) * f, 1.29, z + sd * 1.8, 0, sd * f * 1.4, 0);
  } else put(new THREE.PlaneGeometry(2.4, 2.55), D.door[7], x + 3.037 * f, 1.295, z, 0, f * Math.PI / 2, 0);
  // crates of rifles at the mouth and on the ground
  for (const [dx, dz, y] of [[4.1, -.6, 0], [4.1, .6, 0], [4.1, -.6, .6], [5.4, .2, 0]]) {
    put(boxGeo(1.1, .6, 1.0), M.wood, x + dx * f, y + .3, z + dz * f);
    if (open && (y > 0 || dx > 5)) for (let k = 0; k < 3; k++) {
      const gz = z + (dz - .3 + k * .3) * f;
      put(boxGeo(.95, .06, .05), D.gun, x + dx * f, y + .63, gz, 0, .1, 0);
      put(boxGeo(.26, .08, .06), D.stock, x + (dx - .5) * f, y + .63, gz, 0, .1, 0);
      put(boxGeo(.06, .16, .05), D.gun, x + (dx + .1) * f, y + .58, gz, .3, 0, 0);
    }
  }
  solid(x + 4.1 * f, z, 1.2, 2.3, 1.2, 0, 'crate'); solid(x + 5.4 * f, z + .2 * f, 1.2, 1.1, .6, 0, 'crate');
  return b;
}
// an office cabin by the gate: tin box, two windows, steps
function depotCabin(D, M, x, z, s) {
  const b = box(x, z, 6, 2.6, 2.7, D.cabin, 0, 'wall');
  put(boxGeo(6.2, .14, 2.8), D.cabinTrim, x, 2.77, z);
  const fz = z - 1.31 * s, ry = s > 0 ? Math.PI : 0;
  for (const dx of [-1.5, 1.5]) { put(new THREE.PlaneGeometry(1.3, .9), M.darkIn, x + dx * s, 1.6, fz - .004 * s, 0, ry, 0); addPane(level, new THREE.PlaneGeometry(1.24, .84), V(x + dx * s, 1.6, fz - .02 * s), new THREE.Euler(0, ry, 0), 1, b); }
  put(boxGeo(1.0, .2, .6), M.concrete, x, .1, fz - .3 * s);
  put(new THREE.PlaneGeometry(4.6, .5), D.warn, x, 2.3, fz - .01 * s, 0, ry, 0);
  return b;
}

export { depotBox, depotCabin, depotGunContainer, depotMast, depotMats, depotStack, depotTrack, depotTyres, depotWagon };
