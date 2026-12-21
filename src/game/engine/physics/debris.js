import '../fx/vehicleDamage.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { _e4, baseY } from '../levels/builder.js';
import { _mp } from '../world/dust.js';

/* ---------------- physics: vehicles, glass, cloth, slow-motion debris ---------------- */
// Rubble, dust and glass fly in bullet-time (a fifth of real speed) while the game itself runs at full speed.
const SLOW = .2;
const shotPower = w => !w ? .6 : clamp((w.dmg || 30) / 32, .5, 3) * (1 + (w.heavy || 0) * .6);

/* ---- colours for rubble: averaged from the surface's texture ---- */
const colCache = new WeakMap(), _avgC = document.createElement('canvas'); _avgC.width = _avgC.height = 4;
function matCol(mat) {
  if (!mat) return null; let c = colCache.get(mat); if (c) return c;
  c = mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1);
  const img = mat.map && mat.map.image;
  if (img && (img.getContext || img.width)) {
    try {
      const g = _avgC.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 4, 4); g.drawImage(img, 0, 0, 4, 4);
      const d = g.getImageData(0, 0, 4, 4).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
      c.multiply(new THREE.Color().setRGB(r / 16 / 255, gg / 16 / 255, b / 16 / 255, THREE.SRGBColorSpace));
    } catch { }
  }
  colCache.set(mat, c); return c;
}
const FALLBACK = { wall: new THREE.Color(0xc9bca5), crate: new THREE.Color(0x8a6338), barrier: new THREE.Color(0xb8b4aa), roof: new THREE.Color(0x8d8d88), metal: new THREE.Color(0x7d8186) };
let floorMat = null;
function surfCol(hit) {
  if (hit.box === 'floor') return matCol(floorMat) || FALLBACK.wall;
  return matCol(hit.box.mat) || (hit.box.m && hit.box.m[0] === 'c' ? FALLBACK.metal : FALLBACK[hit.box.m] || FALLBACK.wall);
}

/* ---- pools of instanced chunks and shards ---- */
const _mq = new THREE.Quaternion(), _mm = new THREE.Matrix4(), _zeroM = new THREE.Matrix4().makeScale(0, 0, 0), _ax = V(), _sv = V(), _tc = new THREE.Color();
function makePool(geo, mat, cap) {
  const im = new THREE.InstancedMesh(geo, mat, cap); im.frustumCulled = false; im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const list = [];
  for (let i = 0; i < cap; i++) { im.setMatrixAt(i, _zeroM); im.setColorAt(i, _tc.set(1, 1, 1)); list.push({ p: V(), v: V(), q: new THREE.Quaternion(), w: V(), s: V(), life: 0, rest: 0, state: 0, box: null, flat: false }); }
  scene.add(im); return { im, list, cap, i: 0, live: 0 };
}
const chunkGeo = new THREE.DodecahedronGeometry(.5, 0);
const chunks = makePool(chunkGeo, new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), 1400);
const shardGeo = new THREE.BufferGeometry();
shardGeo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .55, -.3, 0, -.05, .6, 0], 3)); shardGeo.computeVertexNormals();
const shards = makePool(shardGeo, new THREE.MeshStandardMaterial({ color: 0xe4f3fa, emissive: 0x1d2c33, roughness: .04, metalness: .55, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }), 600);
function spawnBit(P, p, v, sx, sy, sz, col, rest, box) {
  const i = P.i++ % P.cap, o = P.list[i];
  o.p.copy(p); o.v.copy(v); o.q.random(); o.w.set(gauss(), gauss(), gauss()).multiplyScalar(rand(5, 16));
  o.s.set(sx, sy, sz); o.state = 1; o.life = 25; o.rest = rest * 2.4; o.box = box && box !== 'floor' ? box : null;
  P.im.setColorAt(i, col); P.im.instanceColor.needsUpdate = true; P.live = 1;
}
function updatePool(P, dt) {
  if (!P.live) return;
  const sdt = dt * (P.slow || SLOW); let any = false;
  for (let i = 0; i < P.cap; i++) {
    const o = P.list[i]; if (!o.state) continue; any = true;
    if (o.state === 1) {
      o.v.y -= 9.8 * sdt; o.p.addScaledVector(o.v, sdt);
      const sp = o.w.length(); if (sp > 1e-3) { _mq.setFromAxisAngle(_ax.copy(o.w).divideScalar(sp), sp * sdt); o.q.premultiply(_mq); }
      const b = o.box; // never fly back into the wall it came out of
      if (b && o.p.x > b.min.x && o.p.x < b.max.x && o.p.y > b.min.y && o.p.y < b.max.y && o.p.z > b.min.z && o.p.z < b.max.z) {
        const dx = Math.min(o.p.x - b.min.x, b.max.x - o.p.x), dz = Math.min(o.p.z - b.min.z, b.max.z - o.p.z), dy = b.max.y - o.p.y;
        if (dy < dx && dy < dz) { o.p.y = b.max.y + .01; o.v.y = Math.abs(o.v.y) * .3; }
        else if (dx < dz) { o.p.x = o.p.x - b.min.x < b.max.x - o.p.x ? b.min.x - .01 : b.max.x + .01; o.v.x *= -.3; }
        else { o.p.z = o.p.z - b.min.z < b.max.z - o.p.z ? b.min.z - .01 : b.max.z + .01; o.v.z *= -.3; }
      }
      const r = o.s.y * .35 + baseY(o.p.x, o.p.z);
      if (o.p.y < r) {
        o.p.y = r;
        if (o.v.y < -.7) { o.v.y *= -.3; o.v.x *= .55; o.v.z *= .55; o.w.multiplyScalar(.5); }
        else { o.state = 2; o.life = o.rest; if (P === shards) o.q.setFromEuler(_e4.set(-Math.PI / 2 + gauss() * .2, rand(0, 6), 0)); }
      }
      if ((o.life -= dt) <= 0) { o.state = 0; P.im.setMatrixAt(i, _zeroM); continue; }
    } else if ((o.life -= dt) <= 0) { o.state = 0; P.im.setMatrixAt(i, _zeroM); continue; }
    const u = o.state === 2 ? o.life / o.rest : 1, k = u < .45 ? Math.pow(u / .45, .8) : 1; // crumbles away over the last part of its rest
    _mp.copy(o.p); _mp.y -= (1 - k) * o.s.y * .5; _mm.compose(_mp, o.q, _sv.copy(o.s).multiplyScalar(k)); P.im.setMatrixAt(i, _mm);
  }
  P.im.instanceMatrix.needsUpdate = true;
  if (!any) P.live = 0;
}

function __set_floorMat(v) { return (floorMat = v); } // lets other modules assign this module's floorMat
export { FALLBACK, SLOW, __set_floorMat, _ax, _mm, _mq, _sv, _tc, _zeroM, chunks, floorMat, makePool, matCol, shards, shotPower, spawnBit, surfCol, updatePool };
