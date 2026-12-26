import './dust.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { LSHOT, baseY, seeded, solids } from '../levels/builder.js';
import { BNF, ctex } from './dhakaTextures.js';
import { _mm, _sv, _tc, _zeroM } from '../physics/debris.js';
import { SNX, WIND_DIR, gustAt, windAt, windT } from '../fx/wind.js';
import { inSolid } from './grime.js';
import { _mp } from './dust.js';
import { whirls } from './dustDevils.js';
import { P, bots } from '../game/state.js';

/* ---- litter in the wind: newspaper, crisp packets and polythene bags that gusts lift, tumble and drop ---- */
const FLY_T = {
  paper: { n: 26, drag: 2.6, sink: .5, th: .74, rate: 1.1, flut: 1.5, spin: 5, rise: .5 },
  packet: { n: 20, drag: 1.9, sink: .9, th: .86, rate: .8, flut: .8, spin: 8, rise: .2 },
  poly: { n: 18, drag: 3.4, sink: .2, th: .6, rate: 1.4, flut: 1.1, spin: 2.6, rise: 1.6 },
};
const FLY_N = { train: { paper: 0, packet: 0, poly: 0 }, bomb: { paper: 0, packet: 0, poly: 0 }, tutorial: { paper: 5, packet: 3, poly: 2 }, yard: { paper: 14, packet: 9, poly: 7 }, slum: { paper: 18, packet: 16, poly: 16 }, street: { paper: 24, packet: 16, poly: 12 }, station: { paper: 22, packet: 14, poly: 10 }, roof: { paper: 12, packet: 8, poly: 10 }, depot: { paper: 16, packet: 12, poly: 10 }, gulshan: { paper: 12, packet: 8, poly: 6 }, shahbag: { paper: 26, packet: 10, poly: 8 }, church: { paper: 4, packet: 0, poly: 0 }, mosque: { paper: 4, packet: 0, poly: 0 }, pagoda: { paper: 3, packet: 0, poly: 0 }, dhakeshwari: { paper: 6, packet: 2, poly: 0 } };
const newsTex = ctex(128, 168, (g, W, H) => {
  g.fillStyle = '#efeadf'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1c1c1c'; g.font = `700 19px ${BNF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('দৈনিক খবর', W / 2, 13, W - 12);
  g.fillRect(6, 25, W - 12, 2); g.font = `700 13px ${BNF}`; g.fillText('শহরে আবার গোলাগুলি', W / 2, 38, W - 12);
  g.fillStyle = '#8d8a84'; g.fillRect(8, 48, 54, 40);
  for (let c = 0; c < 3; c++) for (let y = 50 + (c === 0 ? 44 : 0); y < H - 6; y += 5) { g.fillStyle = `rgba(50,50,50,${rand(.35, .6)})`; g.fillRect(8 + c * 39, y, rand(24, 34), 2); }
  g.fillStyle = 'rgba(120,100,60,.18)'; g.fillRect(W / 2 - 1, 0, 2, H);
});
const packetTex = ctex(128, 176, (g, W, H) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  for (const y of [0, H - 20]) for (let x = 0; x < W; x += 5) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 2, 20); }
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 2 ? 34 : 50; g.lineTo(W / 2 + Math.cos(a) * r, 92 + Math.sin(a) * r * .8); } g.fill();
  g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(W / 2, 92, 34, 26, 0, 0, 7); g.fill();
  g.fillStyle = '#1a1208'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 25px ${BNF}`; g.fillText('মচমচে', W / 2, 44, W - 14); g.font = `700 17px ${BNF}`; g.fillText('ঝাল চিপস', W / 2, 92, 62);
  g.font = `600 12px ${BNF}`; g.fillText('১০ টাকা', W / 2, 138);
});
function paperGeo() { const g = new THREE.PlaneGeometry(.24, .32, 6, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .12; p.setZ(i, .03 * x * x - .012 * Math.abs(p.getY(i) / .16)); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; }
function packetGeo() {
  const g = new THREE.BoxGeometry(.13, .03, .19, 4, 1, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const ex = Math.abs(p.getX(i)) / .065, ez = Math.abs(p.getZ(i)) / .095; p.setY(i, p.getY(i) * (1 - Math.pow(Math.max(ex * .7, ez), 4))); }
  g.computeVertexNormals(); return g;
}
function polyGeo() {
  const g = new THREE.IcosahedronGeometry(.12, 1), p = g.attributes.position, R = seeded(77);
  for (let i = 0; i < p.count; i++) { const k = .7 + R() * .5; p.setXYZ(i, p.getX(i) * k * 1.1, p.getY(i) * k * .55, p.getZ(i) * k * 1.25); }
  g.computeVertexNormals(); return g;
}
const FLY_MESH = {
  paper: [paperGeo(), new THREE.MeshStandardMaterial({ map: newsTex, roughness: .9, side: THREE.DoubleSide }), [0xffffff, 0xf1e6c8, 0xdedad0, 0xfff2d6]],
  packet: [packetGeo(), new THREE.MeshStandardMaterial({ map: packetTex, roughness: .3, metalness: .45 }), [0xe63a26, 0xf2c21c, 0x2c9b46, 0x2f63c8, 0xf07c1c, 0x9b3bb8]],
  poly: [polyGeo(), new THREE.MeshStandardMaterial({ roughness: .35, transparent: true, opacity: .82, side: THREE.DoubleSide, flatShading: true }), [0xf4f4f0, 0xe24f8f, 0x3a72d0, 0x1c1c1c, 0x38a050, 0xe8c63a]],
};
const flyers = {};
for (const t in FLY_T) {
  const [geo, mat, cols] = FLY_MESH[t], im = new THREE.InstancedMesh(geo, mat, FLY_T[t].n);
  im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const list = [];
  for (let i = 0; i < FLY_T[t].n; i++) { list.push({ p: V(), v: V(), q: new THREE.Quaternion(), air: false, rest: 0, age: 0, seed: rand(0, 100), gy: 0, s: rand(.8, 1.2), on: false }); im.setColorAt(i, _tc.setHex(cols[i % cols.length])); im.setMatrixAt(i, _zeroM); }
  flyers[t] = { im, list, T: FLY_T[t], cnt: 0 };
}
const _fw = V(), _fq = new THREE.Quaternion(), _fax = V(), _fup = V(0, 1, 0), _fprev = new WeakMap();
function placeFlyer(f, init) {
  const c = camera.position;
  for (let k = 0; k < 10; k++) {
    let x, z;
    if (init) { const a = rand(0, 6.283), d = 3 + Math.sqrt(Math.random()) * 26; x = c.x + Math.cos(a) * d; z = c.z + Math.sin(a) * d; }
    else { const a = Math.atan2(-WIND_DIR.z, -WIND_DIR.x) + rand(-1.4, 1.4), d = rand(10, 27); x = c.x + Math.cos(a) * d; z = c.z + Math.sin(a) * d; }
    if (Math.abs(x) > 36 || Math.abs(z) > 36 || inSolid(x, z, .12) || baseY(x, z)) continue;
    f.p.set(x, 0, z); f.gy = 0; f.age = 0; f.rest = rand(0, 3); f.on = true;
    if (Math.random() < (init ? .35 : .5)) { f.air = true; f.p.y = rand(.4, 4); windAt(x, f.p.y, z, f.v); f.q.random(); }
    else { f.air = false; f.v.set(0, 0, 0); f.q.setFromAxisAngle(_fup, rand(0, 6.283)); }
    return;
  }
  f.on = false;
}
function setFlyers(id) {
  const N = FLY_N[id] || FLY_N.yard;
  for (const t in flyers) { const F = flyers[t]; F.cnt = Math.min(N[t] || 0, F.T.n); F.list.forEach((f, i) => { if (i < F.cnt) placeFlyer(f, true); else { f.on = false; F.im.setMatrixAt(i, _zeroM); } }); F.im.instanceMatrix.needsUpdate = true; F.im.instanceColor.needsUpdate = true; }
}
function liftFlyer(f, up) { if (!f.air) { f.air = true; f.gy = baseY(f.p.x, f.p.z); windAt(f.p.x, .3, f.p.z, f.v); f.v.multiplyScalar(.5); } f.v.y += up; f.p.y = Math.max(f.p.y, f.gy + .05); }
// a bullet striking nearby throws them up
function kickFlyers(p, pw) {
  if (LSHOT) LSHOT(p, 7);
  for (const t in flyers) for (const f of flyers[t].list) {
    if (!f.on) continue; const d = f.p.distanceTo(p); if (d > 1.7) continue;
    const k = (1 - d / 1.7) * clamp(pw, .6, 2.5);
    liftFlyer(f, rand(2, 4) * k); _fax.subVectors(f.p, p).setY(0).normalize(); f.v.addScaledVector(_fax, rand(2, 4.5) * k);
  }
}
function collideFlyer(f) {
  const p = f.p, r = .05;
  for (const b of solids) {
    if (p.x < b.min.x - r || p.x > b.max.x + r || p.z < b.min.z - r || p.z > b.max.z + r || p.y < b.min.y - r || p.y > b.max.y + r) continue;
    const o = [p.x - b.min.x + r, b.max.x + r - p.x, p.z - b.min.z + r, b.max.z + r - p.z, b.max.y + r - p.y, p.y - b.min.y + r], m = Math.min(...o);
    if (m === o[4]) { p.y = b.max.y + r; if (f.v.y < 0) f.v.y *= -.15; f.gy = b.max.y; }
    else if (m === o[0]) { p.x = b.min.x - r; f.v.x = -Math.abs(f.v.x) * .2; f.v.z *= .7; f.v.y += .3; }
    else if (m === o[1]) { p.x = b.max.x + r; f.v.x = Math.abs(f.v.x) * .2; f.v.z *= .7; f.v.y += .3; }
    else if (m === o[2]) { p.z = b.min.z - r; f.v.z = -Math.abs(f.v.z) * .2; f.v.x *= .7; f.v.y += .3; }
    else if (m === o[3]) { p.z = b.max.z + r; f.v.z = Math.abs(f.v.z) * .2; f.v.x *= .7; f.v.y += .3; }
    else { p.y = b.min.y - r; f.v.y = -Math.abs(f.v.y) * .2; }
  }
}
function updateFlyers(dt) {
  if (dt <= 0) return;
  const c = camera.position, actors = [P, ...bots];
  for (const t in flyers) {
    const F = flyers[t], T = F.T, im = F.im;
    for (let i = 0; i < F.cnt; i++) {
      const f = F.list[i];
      const dx = f.p.x - c.x, dz = f.p.z - c.z;
      if (!f.on || dx * dx + dz * dz > 31 * 31 || Math.abs(f.p.x) > 37.5 || Math.abs(f.p.z) > 37.5) { placeFlyer(f, false); if (!f.on) { im.setMatrixAt(i, _zeroM); continue; } }
      const g = gustAt(f.p.x, f.p.z) + SNX(f.p.x * .6, f.p.z * .6, windT * .9 + f.seed) * .28;
      // whoever walks through them kicks them about
      for (const a of actors) {
        if (a.alive === false || !a.pos) continue;
        const pr = _fprev.get(a), ax = a.pos.x - f.p.x, az = a.pos.z - f.p.z;
        if (pr && ax * ax + az * az < .36 && f.p.y < a.pos.y + 1.2) { const mv = Math.hypot(a.pos.x - pr.x, a.pos.z - pr.z) / dt; if (mv > 1.2) { liftFlyer(f, rand(.8, 1.8)); f.v.x += (a.pos.x - pr.x) / dt * .5 - ax * 2; f.v.z += (a.pos.z - pr.z) / dt * .5 - az * 2; } }
      }
      for (const w of whirls) { const wx = f.p.x - w.p.x, wz = f.p.z - w.p.z, d2 = wx * wx + wz * wz; if (d2 < 9) { if (!f.air && Math.random() < dt * 3) liftFlyer(f, 1.5); if (f.air) { const d = Math.sqrt(d2) + .1, s = w.k * (1 - d / 3); f.v.x += (-wz / d * 6 - wx / d * 1.5) * s * dt * 3; f.v.z += (wx / d * 6 - wz / d * 1.5) * s * dt * 3; f.v.y += 3.2 * s * dt * 3; } } }
      if (!f.air) {
        f.rest -= dt;
        if (f.rest <= 0 && g > T.th && Math.random() < (g - T.th) * T.rate * dt * 6) liftFlyer(f, rand(1, 2.4) * (g - T.th + .6));
        else if (g > T.th * .8) {
          const s = (g - T.th * .8) * 1.5 * dt, ox = f.p.x, oz = f.p.z; f.p.x += WIND_DIR.x * s; f.p.z += WIND_DIR.z * s;
          if (inSolid(f.p.x, f.p.z, .03)) { f.p.x = ox; f.p.z = oz; }
          _fq.setFromAxisAngle(_fup, s * (f.seed > 50 ? 3 : -3)); f.q.premultiply(_fq);
        }
        // settle flat on whatever it lies on
        _fax.set(0, 1, 0).applyQuaternion(f.q); if (_fax.y < .995) { _fq.setFromUnitVectors(_fax, _fup); _fq.slerp(new THREE.Quaternion(), Math.exp(-dt * 7)); f.q.premultiply(_fq); }
        f.p.y = f.gy;
      } else {
        f.age += dt;
        windAt(f.p.x, f.p.y, f.p.z, _fw);
        _fw.y += T.rise * Math.max(0, g - .8) - T.sink + SNX(f.age * 1.9, f.seed, 3) * T.flut;
        _fw.x += SNX(f.age * 1.3, f.seed, 9) * T.flut * .6; _fw.z += SNX(f.age * 1.3, f.seed, 17) * T.flut * .6;
        f.v.lerp(_fw, 1 - Math.exp(-T.drag * dt));
        f.p.addScaledVector(f.v, dt);
        if (f.p.y > 9) f.v.y = -Math.abs(f.v.y);
        f.gy = baseY(f.p.x, f.p.z); collideFlyer(f);
        // tumble: spin about an axis that wanders, faster the harder the air pushes
        _fax.set(SNX(f.age * .7, f.seed, 1), SNX(f.age * .7, f.seed, 2), SNX(f.age * .7, f.seed, 4)); const sp = _fax.length() * T.spin * (.5 + f.v.length() * .2);
        if (sp > 1e-4) { _fq.setFromAxisAngle(_fax.normalize(), sp * dt); f.q.premultiply(_fq); }
        if (f.p.y <= f.gy + .02 && f.v.y <= 0) {
          if (g < T.th + .12 || Math.random() < .35) { f.air = false; f.p.y = f.gy; f.v.set(0, 0, 0); f.rest = rand(1.5, 6); }
          else { f.p.y = f.gy + .02; f.v.y = Math.abs(f.v.y) * .3 + .4; }
        }
      }
      _mm.compose(_mp.set(f.p.x, f.p.y + (t === 'poly' ? .04 : .012), f.p.z), f.q, _sv.setScalar(f.s)); im.setMatrixAt(i, _mm);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  for (const a of actors) if (a.pos) { let pr = _fprev.get(a); if (!pr) _fprev.set(a, pr = V()); pr.copy(a.pos); }
}

export { _fw, flyers, kickFlyers, liftFlyer, setFlyers, updateFlyers };
