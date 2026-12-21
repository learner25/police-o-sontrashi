import './wind.js'; // keeps the original order: the part before this one runs first
import { V, gauss, rand } from '../core/util.js';
import { camera } from '../core/renderer.js';
import { _tc, chunks, spawnBit, surfCol } from '../physics/debris.js';
import { spawnDust } from './wind.js';

/* ---- Matrix lobby: every hit on a wall throws chunks and dust that hang in the air ---- */
const _rf = V(), _dv = V();
function debris(hit, dir, pw) {
  if (hit.p.distanceToSquared(camera.position) > 75 * 75) return;
  const floor = hit.box === 'floor', m = floor ? 'floor' : hit.box.m || 'wall', metal = !floor && m[0] === 'c', wood = m === 'crate';
  const base = surfCol(hit), n = hit.n;
  if (dir) _rf.copy(dir).reflect(n); else _rf.copy(n);
  if (metal) return metalDebris(hit, n, base, pw);
  const count = Math.min(36, Math.round(9 * pw + rand(1, 4)) + (floor ? 5 : 0));
  for (let i = 0; i < count; i++) {
    _dv.copy(n).multiplyScalar(rand(1.2, 4.5) * (floor ? 1.25 : 1)).addScaledVector(_rf, rand(0, 2.2)).add(V(gauss() * 1.7, rand(.4, 2.6), gauss() * 1.7));
    const s = rand(.014, .055) * (pw > 1.5 ? 1.35 : 1) * (i < 3 ? 1.7 : 1);
    const col = _tc.copy(base).multiplyScalar(rand(.7, 1.15));
    if (wood) spawnBit(chunks, hit.p, _dv, s * rand(.6, 1), s * rand(.6, 1), s * rand(3, 6), col, rand(5, 8), hit.box);
    else spawnBit(chunks, hit.p, _dv, s * rand(.8, 1.4), s * rand(.5, 1), s * rand(.7, 1.3), col, rand(5, 8), hit.box);
  }
  const nd = Math.min(18, 5 + Math.round(pw * 3.5) + (floor ? 4 : 0)); for (let i = 0; i < nd; i++) spawnDust(hit.p, n, base, floor ? 1.2 : 1.05);
}
// cars, tin and steel: paint flakes and bare-metal slivers tumbling in slow motion, glowing slag, a puff of grey
function metalDebris(hit, n, base, pw) {
  const count = Math.min(32, Math.round(7 * pw + rand(2, 5)));
  for (let i = 0; i < count; i++) {
    _dv.copy(n).multiplyScalar(rand(1, 3.6)).addScaledVector(_rf, rand(.5, 3)).add(V(gauss() * 1.5, rand(.3, 2.2), gauss() * 1.5));
    const bare = Math.random() < .3, s = rand(.012, .04) * (pw > 1.5 ? 1.3 : 1);
    const col = bare ? _tc.setRGB(.72, .74, .77).multiplyScalar(rand(.8, 1.15)) : _tc.copy(base).multiplyScalar(rand(.75, 1.15));
    spawnBit(chunks, hit.p, _dv, s * rand(.8, 1.3), s * rand(.08, .16), s * rand(.6, 1.1), col, rand(5, 8), hit.box);
  }
  for (let i = 0, k = 4 + Math.round(pw * 2.5); i < k; i++) {
    _dv.copy(_rf).multiplyScalar(rand(2, 6)).add(V(gauss() * 2, rand(.5, 3), gauss() * 2));
    spawnBit(chunks, hit.p, _dv, .009, .009, .009 * rand(1, 3.5), _tc.setRGB(5, 2.6, .8), .2, hit.box);
  }
  for (let i = 0; i < 3; i++) spawnDust(hit.p, n, _tc.setRGB(.78, .77, .75), .7);
}

export { _dv, _rf, debris };
