import '../physics/debris.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { baseY } from '../levels/builder.js';
import { SFX } from '../levels/street/metro.js';
import { _mm, _tc, _zeroM, chunks, spawnBit } from '../physics/debris.js';
import { spawnDust } from './wind.js';
import { _dv, _rf } from './hangingDebris.js';

/* ---- feathers: a shot into a chair cushion on the train throws out a puff of feathers that rock slowly down and settle ---- */
const featherGeo = new THREE.BufferGeometry();
{
  const O = [[0, -.06], [.014, -.035], [.019, .005], [.014, .042], [0, .068], [-.012, .044], [-.018, .006], [-.013, -.034]], pos = [];
  for (let i = 0; i < O.length; i++) { const [x0, y0] = O[i], [x1, y1] = O[(i + 1) % O.length]; pos.push(0, .004, 0, x0, y0, 0, x1, y1, 0); }
  featherGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); featherGeo.computeVertexNormals();
}
const FEATH_N = 700, FEATH = { im: new THREE.InstancedMesh(featherGeo, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), FEATH_N), list: [], i: 0, live: 0 };
FEATH.im.frustumCulled = false; FEATH.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
for (let i = 0; i < FEATH_N; i++) { FEATH.im.setMatrixAt(i, _zeroM); FEATH.im.setColorAt(i, _tc.set(1, 1, 1)); FEATH.list.push({ p: V(), v: V(), state: 0, t: 0, ph: 0, w: 0, yaw: 0, sp: 0, life: 0, s: 1, fall: .3, box: null }); }
scene.add(FEATH.im);
const _fe = new THREE.Euler(), _fhq = new THREE.Quaternion(), _fs = V();
function featherHit(hit, dir, pw) {
  if (hit.p.distanceToSquared(camera.position) > 60 * 60) return;
  const n = hit.n, cnt = Math.min(44, Math.round(16 + pw * 9 + rand(0, 6)));
  if (dir) _rf.copy(dir).reflect(n); else _rf.copy(n);
  for (let k = 0; k < cnt; k++) {
    const i = FEATH.i++ % FEATH_N, o = FEATH.list[i];
    o.p.copy(hit.p).addScaledVector(n, .02);
    o.v.copy(n).multiplyScalar(rand(.6, 2.8)).addScaledVector(_rf, rand(0, 1.5)).add(V(gauss() * 1.2, rand(.4, 2.4), gauss() * 1.2));
    if (dir) o.v.addScaledVector(dir, rand(0, 1.3));
    Object.assign(o, { state: 1, t: 0, ph: rand(0, 6.28), w: rand(2.2, 4.4), yaw: rand(0, 6.28), sp: rand(-1.6, 1.6), life: rand(10, 15), s: rand(.7, 1.4), fall: rand(.2, .42), box: hit.box !== 'floor' ? hit.box : null });
    const r = Math.random(); FEATH.im.setColorAt(i, r < .72 ? _tc.setRGB(.98, .96, .92) : r < .9 ? _tc.setRGB(.84, .82, .78) : _tc.setRGB(.9, .82, .6));
  }
  FEATH.im.instanceColor.needsUpdate = true; FEATH.live = 1;
  for (let k = 0; k < 6; k++) spawnDust(hit.p, n, _tc.setRGB(.96, .94, .9), .55); // a soft white puff of fluff
  for (let k = 0; k < 3; k++) spawnBit(chunks, hit.p, _dv.copy(n).multiplyScalar(rand(.8, 2)).add(V(gauss(), rand(.3, 1.2), gauss())), .05, .03, .05, _tc.setRGB(.88, .8, .55), rand(5, 8), hit.box); // crumbs of foam
  SFX.thump(hit.p, .12);
}
function updateFeathers(dt) {
  if (!FEATH.live) return; let any = false;
  for (let i = 0; i < FEATH_N; i++) {
    const o = FEATH.list[i]; if (!o.state) continue; any = true;
    if ((o.life -= dt) <= 0) { o.state = 0; FEATH.im.setMatrixAt(i, _zeroM); continue; }
    o.t += dt;
    if (o.state === 1) { // the puff stops dead in the air, then each feather drifts and rocks its way down
      const k = Math.min(1, 4.5 * dt), sw = Math.sin(o.t * o.w + o.ph);
      o.v.x -= o.v.x * k; o.v.z -= o.v.z * k; o.v.y += (-o.fall - o.v.y) * Math.min(1, 3 * dt);
      o.p.x += (o.v.x + Math.cos(o.yaw) * sw * .4) * dt; o.p.z += (o.v.z + Math.sin(o.yaw) * sw * .4) * dt; o.p.y += (o.v.y + Math.abs(sw) * .12) * dt;
      o.yaw += o.sp * dt;
      let floor = baseY(o.p.x, o.p.z) + .004; const b = o.box;
      if (b && o.p.x > b.min.x && o.p.x < b.max.x && o.p.z > b.min.z && o.p.z < b.max.z && o.p.y > b.max.y - .3) floor = b.max.y + .004;
      if (o.p.y < floor) { o.p.y = floor; o.state = 2; if (o.life > 12) o.life = rand(9, 12); }
      _fe.set(-Math.PI / 2 + Math.cos(o.t * o.w + o.ph) * .45, o.yaw, sw * .75, 'YXZ');
    } else _fe.set(-Math.PI / 2, o.yaw, 0, 'YXZ');
    _fhq.setFromEuler(_fe); _mm.compose(o.p, _fhq, _fs.setScalar(o.s * Math.min(1, o.life / 2))); FEATH.im.setMatrixAt(i, _mm);
  }
  FEATH.im.instanceMatrix.needsUpdate = true;
  if (!any) FEATH.live = 0;
}
function clearFeathers() { for (let i = 0; i < FEATH_N; i++) { FEATH.list[i].state = 0; FEATH.im.setMatrixAt(i, _zeroM); } FEATH.im.instanceMatrix.needsUpdate = true; FEATH.live = 0; }
function clearPool(P) { for (let i = 0; i < P.cap; i++) { P.list[i].state = 0; P.im.setMatrixAt(i, _zeroM); } P.im.instanceMatrix.needsUpdate = true; P.live = 0; }

export { FEATH, clearFeathers, clearPool, featherHit, updateFeathers };
