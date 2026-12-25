import '../station/kit.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, rand } from '../../core/util.js';
import { boxGeo, grain, stains, std, tex } from '../../world/textures.js';
import { Mesh, bake, box, put, solid } from '../builder.js';
import { ctex, dhakaMats, facadeTex, plasterTex, signTex, stdc, tinTex } from '../../world/dhakaTextures.js';
import { stationBeam, stationMats } from '../station/kit.js';
import { ac, bus, nz } from '../../audio/sfx.js';

/* ---- Kamalapur roof kit (level ৬): the same shells seen from above, the clutter of a Dhaka rooftop, and a flock of pigeons ---- */
function roofMats() {
  const M = dhakaMats(), S = stationMats();
  if (roofMats.m && roofMats.base === S) return roofMats.m;
  roofMats.base = S;
  const sign = (t, bg, fg, w, h, s) => new THREE.MeshStandardMaterial({ map: signTex(t, bg, fg, w, h, s), roughness: .6, side: THREE.DoubleSide });
  const m = roofMats.m = {
    // the gutters and walkways: tar-sealed concrete, rain stains and moss
    deck: std(tex(512, (g, s) => {
      g.fillStyle = '#9d9585'; g.fillRect(0, 0, s, s);
      stains(g, s, 40, '70,64,54', .04, .12, 10, 70); stains(g, s, 16, '44,58,32', .05, .14, 6, 30);
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(28,26,24,${rand(.35, .6)})`; g.beginPath(); g.ellipse(rand(0, s), rand(0, s), rand(10, 40), rand(6, 24), rand(0, 3), 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(25,23,20,.7)'; g.lineWidth = 3;
      for (let i = 0; i < 7; i++) { let x = rand(0, s), y = rand(0, s); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-30, 30); y += rand(-30, 30); g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(50,46,40,.6)'; g.lineWidth = 4; g.strokeRect(0, 0, s, s);
      grain(g, s, 22);
    }, 4), { roughness: .97 }),
    // the top of a shell: weathered concrete, dark streaks where the rain runs off the crown, lichen and pigeon droppings
    shell: std(tex(512, (g, s) => {
      g.fillStyle = '#c9bfa9'; g.fillRect(0, 0, s, s);
      stains(g, s, 50, '110,100,84', .04, .1, 14, 80);
      for (let i = 0; i < 140; i++) {
        const a = rand(0, 6.283), r0 = rand(20, s * .3), x0 = s / 2 + Math.cos(a) * r0, y0 = s / 2 + Math.sin(a) * r0, L = rand(40, 160);
        g.strokeStyle = `rgba(60,56,48,${rand(.05, .16)})`; g.lineWidth = rand(1.5, 5); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); g.stroke();
      }
      stains(g, s, 24, '58,74,38', .06, .16, 4, 22); stains(g, s, 30, '240,238,232', .08, .2, 2, 6);
      grain(g, s, 20);
    }, 1), { roughness: .95, side: THREE.DoubleSide }),
    edge: std(plasterTex(34, 8, 62)), front: std(facadeTex(38, 12, 76)),
    gazi: stdc(0x1b1b1b, { roughness: .5 }), gaziLid: stdc(0x2f2f2f, { roughness: .45 }),
    steel: stdc(0x5d5246, { roughness: .7, metalness: .5 }), rust: stdc(0x7a4a2a, { roughness: .8, metalness: .3 }),
    ac: stdc(0xd8d6cf, { roughness: .5, metalness: .3 }), fan: stdc(0x2a2a2a, { roughness: .6, metalness: .4 }),
    mastR: stdc(0xc4362c, { roughness: .55, metalness: .4 }), mastW: stdc(0xe9e6de, { roughness: .55, metalness: .4 }),
    panel: stdc(0xdedbd2, { roughness: .4, metalness: .2 }), dish: stdc(0xe6e4dd, { roughness: .35, metalness: .3, side: THREE.DoubleSide }),
    beacon: new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 2, roughness: .4 }),
    loft: new THREE.MeshStandardMaterial({ roughness: .8, map: ctex(256, 160, (g, W, H) => {
      g.fillStyle = '#6f9fb4'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 20) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, W, 2); }
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        const x = 16 + c * 40, y = 18 + r * 48; g.fillStyle = '#1b1712'; g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x, y + 12); g.arc(x + 11, y + 12, 11, Math.PI, 0); g.lineTo(x + 22, y + 30); g.fill();
        g.fillStyle = '#e8e0cc'; g.fillRect(x - 3, y + 30, 28, 4);
      }
      stains(g, W, 18, '240,238,232', .2, .5, 1, 4);
    }) }),
    tin: std(tinTex(200, 10, 48, 1.4), { roughness: .6, metalness: .35, side: THREE.DoubleSide }),
    sandbag: stationMats().burlap,
    stairSign: sign('সিঁড়ি', '#0d5c2e', '#ffffff', 256, 96, 60),
    warn: sign('সাবধান! ছাদের কিনারা', '#c62828', '#ffffff', 512, 128, 50),
    bdFlag: new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, map: ctex(256, 154, (g, W, H) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, W, H); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(W * .45, H / 2, H * .3, 0, 7); g.fill(); }) }),
    pigeon: [0x8d929b, 0x9fa3aa, 0xe8e6e0, 0x7a5f4c, 0x6f747c].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide })),
    leaf: stdc(0x40592c, { roughness: .9, flatShading: true }),
    pigeonHead: new THREE.MeshStandardMaterial({ color: 0x55706a, roughness: .5, metalness: .3 }), beak: stdc(0xd9b48a, { roughness: .6 }),
  };
  return m;
}
// one sandbag wall, three sacks high, along x or along z
function roofSandbags(RM, x, z, len, alongX, R) {
  const n = Math.max(1, Math.round(len / .92));
  for (let ly = 0; ly < 3; ly++) for (let i = 0; i < n - (ly === 2 ? 1 : 0); i++) {
    const t = (i - (n - 1 - (ly === 2 ? 1 : 0)) / 2) * .92 + (R() - .5) * .06;
    put(boxGeo(.9, .36, .56), RM.sandbag, alongX ? x + t : x + (R() - .5) * .06, .19 + ly * .36, alongX ? z + (R() - .5) * .06 : z + t, (R() - .5) * .08, alongX ? (R() - .5) * .2 : Math.PI / 2 + (R() - .5) * .2, (R() - .5) * .08);
  }
  solid(x, z, alongX ? len : .62, alongX ? .62 : len, 1.1, 0, 'sack');
}
// a pair of black plastic water tanks on a steel stand, the kind on every roof in Dhaka
function roofGazi(RM, x, z, alongX) {
  const w = 3.2, d = 1.5;
  put(boxGeo(alongX ? w : d, .08, alongX ? d : w), RM.steel, x, .9, z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(boxGeo(.08, .9, .08), RM.steel, x + (alongX ? a * (w / 2 - .1) : b * (d / 2 - .1)), .45, z + (alongX ? b * (d / 2 - .1) : a * (w / 2 - .1)));
  for (const k of [-.8, .8]) {
    const tx = x + (alongX ? k : 0), tz = z + (alongX ? 0 : k);
    put(new THREE.CylinderGeometry(.68, .72, 1.45, 20), RM.gazi, tx, 1.67, tz);
    for (const ry of [1.2, 1.55, 1.9]) put(new THREE.TorusGeometry(.71, .025, 5, 24), RM.gaziLid, tx, ry, tz, Math.PI / 2, 0, 0);
    put(new THREE.CylinderGeometry(.3, .4, .16, 16), RM.gaziLid, tx, 2.46, tz);
  }
  put(new THREE.CylinderGeometry(.04, .04, 1.9, 6), M_pipe(), x + (alongX ? 0 : .5), .95, z + (alongX ? .5 : 0));
  solid(x, z, alongX ? w : d, alongX ? d : w, 2.55, 0, 'c-tank');
}
function M_pipe() { return dhakaMats().chrome; }
// an outdoor air-conditioner unit; stacked two high it is a solid bit of cover
function roofAC(RM, x, z, ry, n = 1) {
  for (let k = 0; k < n; k++) {
    const y = .05 + k * .82, g = new THREE.Group();
    g.add(Mesh(boxGeo(.95, .72, .42), RM.ac, 0, y + .36, 0), Mesh(new THREE.CylinderGeometry(.24, .24, .02, 16), RM.fan, -.15, y + .36, .215, Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) g.add(Mesh(boxGeo(.08, .5, .02), RM.fan, .22 + (i % 2) * .1, y + .36, .215));
    g.position.set(x, 0, z); g.rotation.y = ry; bake(g);
  }
  const q = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1; solid(x, z, q ? .5 : 1.0, q ? 1.0 : .5, .05 + n * .82, 0, 'c-ac');
}
// the lattice phone mast in the middle of the roof, banded red and white, with its equipment cabinet inside the legs
function roofMast(RM, M) {
  const H = 24, b0 = 1.1, b1 = .4, at = y => b0 + (b1 - b0) * y / H, seg = 3;
  for (let y = 0; y < H; y += seg) {
    const mat = (y / seg) % 2 ? RM.mastW : RM.mastR, a0 = at(y), a1 = at(y + seg);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) stationBeam(V(sx * a0, y, sz * a0), V(sx * a1, y + seg, sz * a1), .07, .06, mat);
    for (const [ax, az, bx, bz] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
      stationBeam(V(ax * a0, y, az * a0), V(bx * a1, y + seg, bz * a1), .025, .025, mat);
      stationBeam(V(bx * a0, y, bz * a0), V(ax * a1, y + seg, az * a1), .025, .025, mat);
      stationBeam(V(ax * a1, y + seg, az * a1), V(bx * a1, y + seg, bz * a1), .03, .03, mat);
    }
  }
  // a platform with antenna panels and microwave dishes, a lightning rod and a red beacon on top
  put(boxGeo(1.9, .08, 1.9), RM.steel, 0, 16, 0);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; put(boxGeo(.32, 1.5, .1), RM.panel, Math.cos(a) * .85, 17.6, Math.sin(a) * .85, 0, -a + Math.PI / 2, 0); }
  for (const [a, y] of [[.6, 13], [2.7, 11.5], [4.4, 14.2]]) { const r = at(y) + .25; put(new THREE.CylinderGeometry(.45, .45, .22, 18), RM.dish, Math.cos(a) * r, y, Math.sin(a) * r, Math.PI / 2, -a + Math.PI / 2, 0, 0); }
  put(new THREE.CylinderGeometry(.02, .02, 3, 5), M.chrome, 0, H + 1.5, 0);
  put(new THREE.SphereGeometry(.14, 10, 8), RM.beacon, 0, H + .1, 0);
  // equipment cabinet and the feeder cables running up the leg
  put(boxGeo(1.6, 2.2, 1.6), RM.ac, 0, 1.1, 0); put(boxGeo(1.7, .08, 1.7), RM.steel, 0, 2.24, 0);
  for (const sx of [-.3, .3]) put(new THREE.PlaneGeometry(.55, 1.7), RM.fan, sx, 1.05, .805);
  stationBeam(V(.75, 2.2, .75), V(.5, 16, .5), .05, .05, RM.fan);
  solid(0, 0, 1.9, 1.9, 2.35, 0, 'c-mast');
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) solid(sx * 1.05, sz * 1.05, .2, .2, 8, 0, 'c-pole');
}
// a wooden pigeon loft on stilts: a fancier's coop with rows of arched doorways
function roofLoft(RM, M, x, z, ry) {
  const g = new THREE.Group();
  for (const [a, b] of [[-1.25, -.6], [1.25, -.6], [-1.25, .6], [1.25, .6]]) g.add(Mesh(new THREE.CylinderGeometry(.05, .06, 1.1, 6), M.bamboo, a, .55, b));
  g.add(Mesh(boxGeo(2.7, .08, 1.45), M.wood, 0, 1.12, 0), Mesh(boxGeo(2.6, 1.3, 1.3), M.wood, 0, 1.8, 0));
  g.add(Mesh(new THREE.PlaneGeometry(2.56, 1.26), RM.loft, 0, 1.8, .656), Mesh(new THREE.PlaneGeometry(2.56, 1.26), RM.loft, 0, 1.8, -.656, 0, Math.PI, 0));
  g.add(Mesh(boxGeo(2.6, .06, .4), M.wood, 0, 1.12, .85)); // the landing board
  for (const sd of [-1, 1]) g.add(Mesh(boxGeo(3.0, .04, .95), RM.tin, 0, 2.62, sd * .4, sd * .35, 0, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.18, .14, .1, 12), M.concrete, .8, .05, 1.2), Mesh(new THREE.CylinderGeometry(.16, .16, .02, 12), M.water, .8, .1, 1.2));
  g.position.set(x, 0, z); g.rotation.y = ry; bake(g);
  const q = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1; solid(x, z, q ? 1.5 : 2.8, q ? 2.8 : 1.5, 2.75, 0, 'crate');
}
// the stair head on each end terrace, where the gang came up
function roofStairs(RM, M, x, z, s) {
  const b = box(x, z, 4.2, 3.4, 3.0, M.plasters[2], 0, 'wall');
  put(boxGeo(4.6, .2, 3.8), M.concrete, x, 3.1, z);
  const fz = z - 1.71 * s, ry = s > 0 ? Math.PI : 0;
  put(new THREE.PlaneGeometry(1.0, 2.1), M.shutter, x + .8 * s, 1.05, fz, 0, ry, 0);
  put(new THREE.PlaneGeometry(.9, .34), RM.stairSign, x + .8 * s, 2.4, fz - .01 * s, 0, ry, 0);
  return b;
}
// pigeons: they sit on the crowns of the shells, the loft and the parapets, scatter at gunfire, wheel round the mast and settle again
const PIGEON = { list: [], perches: [], t: 0, sndT: 0, spin: [], beacon: null, geo: null };
function pigeonGeo() {
  if (PIGEON.geo) return PIGEON.geo;
  const wing = new THREE.PlaneGeometry(.2, .13); wing.rotateX(-Math.PI / 2); wing.translate(.1, 0, -.01);
  return PIGEON.geo = { body: new THREE.SphereGeometry(.09, 10, 7), head: new THREE.SphereGeometry(.048, 8, 6), beak: new THREE.ConeGeometry(.012, .04, 5), tail: new THREE.BoxGeometry(.09, .012, .12), wing };
}
function makePigeons(RM, root, n, R) {
  const G = pigeonGeo(); PIGEON.list.length = 0;
  for (let i = 0; i < n; i++) {
    const col = RM.pigeon[i % RM.pigeon.length], g = new THREE.Group();
    const body = new THREE.Mesh(G.body, col); body.scale.set(1, .82, 1.65); g.add(body);
    const head = new THREE.Mesh(G.head, RM.pigeonHead); head.position.set(0, .085, .13); g.add(head);
    const beak = new THREE.Mesh(G.beak, RM.beak); beak.position.set(0, -.005, .05); beak.rotation.x = Math.PI / 2; head.add(beak);
    const tail = new THREE.Mesh(G.tail, col); tail.position.set(0, .015, -.17); tail.rotation.x = -.2; g.add(tail);
    const wings = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * .05, .045, 0); const w = new THREE.Mesh(G.wing, col); w.scale.x = sd; p.add(w); g.add(p); return p; });
    root.add(g);
    PIGEON.list.push({ m: g, head, wings, st: 0, p: V(), v: V(), t: 0, age: 0, perch: null, idle: R() * 3, peck: 0, yaw: R() * 6.283, seed: R() * 50, cx: 0, cz: 0, r: 10, h: 10, w: .6, a: 0, dur: 8 });
  }
  const free = [...PIGEON.perches];
  for (const g of PIGEON.list) { const k = Math.floor(R() * free.length), pr = free.splice(k, 1)[0]; g.perch = pr; pr.used = g; g.p.copy(pr.p); }
}
function scarePigeons(p, r) {
  for (const g of PIGEON.list) if (g.st === 0 && Math.hypot(g.p.x - p.x, g.p.z - p.z) < r) { g.st = 1; g.t = -rand(0, .35); }
}
function pigeonFlap(p) {
  if (!ac || PIGEON.t < PIGEON.sndT) return; PIGEON.sndT = PIGEON.t + .5;
  const d = bus(p), t = ac.currentTime; for (let k = 0; k < 9; k++) nz(d, t + k * .055 + rand(0, .03), .06, 'bandpass', rand(600, 1300), 1.1, .22);
}
function updatePigeons(dt) {
  const L = PIGEON; L.t += dt;
  if (L.beacon) L.beacon.emissiveIntensity = (L.t % 1.6) < .45 ? 3.2 : .15;
  for (const s of L.spin) s.rotation.y += dt * (2 + Math.sin(L.t * .3 + s.position.x) * .8);
  for (const g of L.list) {
    let flap = 0;
    if (g.st === 0) { // sitting: turn about now and then, peck, rarely hop to another perch
      g.p.copy(g.perch.p); g.idle -= dt;
      if (g.idle <= 0) { g.idle = rand(1, 4); const u = Math.random(); if (u < .4) g.yaw += rand(-1.5, 1.5); else if (u < .8) g.peck = .5; else if (u < .84) { pigeonPerch(g); g.st = 3; } }
      if (g.peck > 0) g.peck -= dt;
      g.head.position.y = .085 - (g.peck > 0 ? Math.sin(g.peck / .5 * Math.PI * 2) ** 2 * .07 : 0);
    } else if (g.st === 1) { // startled: a beat, then up and away
      g.t += dt; if (g.t < 0) { g.p.copy(g.perch.p); }
      else {
        if (g.perch) g.perch.used = null; g.perch = null; pigeonFlap(g.p);
        g.cx = rand(-8, 8); g.cz = rand(-8, 8); g.r = rand(10, 22); g.h = rand(8, 16); g.w = rand(.45, .75) * (Math.random() < .5 ? -1 : 1);
        g.a = Math.atan2(g.p.z - g.cz, g.p.x - g.cx); g.dur = rand(7, 14); g.age = 0; g.v.set(rand(-1, 1), 3, rand(-1, 1)); g.st = 2;
      }
    } else if (g.st === 2) { // flying in a wide circle
      g.age += dt; g.a += g.w * dt;
      _pgT.set(g.cx + Math.cos(g.a) * g.r, g.h + Math.sin(g.age * 1.1 + g.seed) * 1.2, g.cz + Math.sin(g.a) * g.r);
      pigeonSteer(g, _pgT, 1.3, 10, dt);
      flap = Math.sin(g.age * 2.3 + g.seed) > -.3 || g.v.y > 0 ? 1 : .15;
      if (g.age > g.dur) { pigeonPerch(g); g.st = 3; }
    } else { // coming in to land
      g.age += dt;
      const d = pigeonSteer(g, g.perch.p, 2.2, 8, dt);
      flap = 1;
      if (d < .08 || g.age > 40) { g.st = 0; g.p.copy(g.perch.p); g.v.set(0, 0, 0); g.idle = rand(.5, 2); }
    }
    if (g.st >= 2 && g.v.lengthSq() > .04) g.yaw = Math.atan2(g.v.x, g.v.z);
    g.m.position.copy(g.p); g.m.rotation.set(g.st >= 2 ? -clamp(g.v.y * .08, -.5, .5) : 0, g.yaw, 0);
    const ang = flap ? (flap < 1 ? .2 : Math.sin(L.t * 26 + g.seed) * .9 + .2) : -.05;
    g.wings[0].rotation.z = -ang; g.wings[1].rotation.z = ang;
  }
}
const _pgT = V(), _pgD = V();
function pigeonSteer(g, T, k, vmax, dt) {
  _pgD.subVectors(T, g.p); const d = _pgD.length();
  _pgD.multiplyScalar(k); if (_pgD.length() > vmax) _pgD.setLength(vmax);
  g.v.lerp(_pgD, 1 - Math.exp(-dt * 3)); g.p.addScaledVector(g.v, dt);
  return d;
}
function pigeonPerch(g) {
  if (g.perch) g.perch.used = null;
  const free = PIGEON.perches.filter(p => !p.used);
  const pr = free.length ? free[Math.floor(Math.random() * free.length)] : g.perch || PIGEON.perches[0];
  g.perch = pr; pr.used = g; g.age = 0;
}

export { PIGEON, _pgT, makePigeons, pigeonFlap, pigeonGeo, pigeonSteer, roofAC, roofGazi, roofLoft, roofMast, roofMats, roofSandbags, roofStairs, scarePigeons, updatePigeons };
