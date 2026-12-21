import './effects.js'; // keeps the original order: the part before this one runs first
import { V, gauss, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { SFX } from '../levels/street/metro.js';
import { __set_decalI, decalI, decals, holeMats } from './effects.js';
import { _tc, chunks, spawnBit, surfCol } from '../physics/debris.js';
import { spawnDust } from './wind.js';
import { _dv } from './hangingDebris.js';

/* ---- fracture: every hit wears a spot down; once enough land close together a lump breaks out of the wall, tin or road ---- */
const wear = new Map();
function wearDown(hit, dir, pw) {
  const p = hit.p, key = `${Math.round(p.x / .5)},${Math.round(p.y / .5)},${Math.round(p.z / .5)}`;
  const was = wear.get(key) || 0, now = was + pw; wear.set(key, now);
  const step = 3.2;
  if (Math.floor(now / step) > Math.floor(was / step)) chipOut(hit, dir, Math.min(4, Math.floor(now / step)));
}
const _cn = V();
function chipOut(hit, dir, lvl) {
  const floor = hit.box === 'floor', m = floor ? 'floor' : hit.box.m || 'wall', metal = !floor && m[0] === 'c', wood = m === 'crate';
  const base = surfCol(hit), n = hit.n;
  // a crater where the lump came away: darker and wider each time this spot breaks again
  const d = decals[(__set_decalI(decalI + 1) - 1) % decals.length]; if (d.parent !== scene) scene.add(d); d.visible = true; d.age = -20;
  d.position.copy(hit.p).addScaledVector(n, .011); d.lookAt(_cn.copy(d.position).add(n)); d.rotateZ(rand(0, 6));
  d.material.map = holeMats[metal ? 'metal' : wood ? 'wood' : 'rock'][Math.floor(Math.random() * 4)].map; d.material.opacity = 1; d.material.color.setScalar(.55);
  d.scale.setScalar((metal ? .32 : .55) + lvl * (metal ? .1 : .16));
  if (hit.p.distanceToSquared(camera.position) > 75 * 75) return;
  const cnt = 4 + lvl * 2;
  for (let i = 0; i < cnt; i++) {
    _dv.copy(n).multiplyScalar(rand(1.5, 4)).add(V(gauss() * 1.4, rand(.6, 2.4), gauss() * 1.4)); if (dir) _dv.addScaledVector(dir, rand(.2, 1.2));
    const sz = rand(.06, .13) * (1 + lvl * .12), col = _tc.copy(base).multiplyScalar(rand(.6, 1));
    if (metal) spawnBit(chunks, hit.p, _dv, sz * 1.6, sz * .12, sz * 1.2, col, rand(8, 12), hit.box);
    else if (wood) spawnBit(chunks, hit.p, _dv, sz * .7, sz * .5, sz * 2.6, col, rand(8, 12), hit.box);
    else spawnBit(chunks, hit.p, _dv, sz * rand(.9, 1.3), sz * rand(.7, 1), sz * rand(.8, 1.2), col, rand(8, 12), hit.box);
  }
  for (let i = 0; i < 6 + lvl * 2; i++) spawnDust(hit.p, n, base, 1.4 + lvl * .2);
  if (metal) SFX.ping(hit.p); else SFX.thump(hit.p, .35 + lvl * .1);
}

export { _cn, wear, wearDown };
