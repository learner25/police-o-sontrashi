import './fracture.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, gauss, rand } from '../core/util.js';
import { flashTex } from '../world/textures.js';
import { pxdBoom } from '../levels/physx/kit.js';
import { levelId } from '../levels/builder.js';
import { SFX } from '../levels/street/metro.js';
import { fxAdd } from './effects.js';
import { _cn } from './fracture.js';
import { _tc, chunks, spawnBit, surfCol } from '../physics/debris.js';
import { spawnDust } from './wind.js';
import { _dv } from './hangingDebris.js';
import { hitPane, panes } from '../physics/glass.js';
import { vehicles } from '../physics/vehicles.js';
import { _up } from '../cams/bulletCam.js';

/* ---- vehicles: panels fly off, then a corner drops, then the engine smokes ---- */
const WRECK = [6, 14, 24];
function wreck(v, hit, dir, pw) {
  const was = v.dmg || 0; v.dmg = was + pw;
  if (v.dmg >= (v.kind === 'rickshaw' ? 20 : (levelId === 'street' || levelId === 'slum') ? 7 : levelId === 'gulshan' ? 12 : 34) && !v.dead) pxdBoom(v, hit.box, dir); // on গুলশান a car goes up after a few hits (Saimon, 2026-12-29) // too much: it goes up (a rickshaw is knocked flying)
  const stage = WRECK.filter(t => v.dmg >= t).length, before = WRECK.filter(t => was >= t).length;
  if (stage === before) return;
  const col = _tc.copy(surfCol(hit));
  for (let i = 0; i < 2 + stage; i++) { // body panels torn loose
    _dv.copy(dir).multiplyScalar(rand(.5, 2)).add(V(gauss() * 1.5, rand(1.5, 3.5), gauss() * 1.5));
    spawnBit(chunks, hit.p, _dv, rand(.22, .42), .02, rand(.16, .32), col.multiplyScalar(rand(.85, 1.05)), rand(10, 14), hit.box);
  }
  SFX.thump(hit.p, .6 + stage * .15);
  if (stage >= 2 && !v.sagged) { // a tyre goes and that corner sinks
    v.sagged = true; const sx = Math.random() < .5 ? -1 : 1, sz = Math.random() < .5 ? -1 : 1;
    v.sagP = .045 * sz; v.sagR = .05 * sx; v.sagY = -.05; v.awake = 2;
    for (const g of panes) if (g.owner === hit.box && g.m.visible && Math.random() < .6) { g.m.getWorldPosition(_cn); hitPane(g, _cn, dir, 3); }
  }
  if (stage >= 3) v.smoke = true;
}
function wreckSmoke(dt) {
  for (const v of vehicles) {
    if (!v.smoke) continue;
    v.smokeT = (v.smokeT || 0) - dt; if (v.smokeT > 0) continue; v.smokeT = .16;
    const fwd = V(Math.sin(v.ry), 0, Math.cos(v.ry)), p = V(v.x, v.h * .8, v.z).addScaledVector(fwd, v.d * .32);
    spawnDust(p, _up, _tc.setRGB(.2, .19, .18), 1.5);
  }
}
const flashGeo = new THREE.PlaneGeometry(1, 1);
const makeFlash = s => { const g = new THREE.Group(); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ map: flashTex, ...fxAdd })); m.rotation.y = i * Math.PI / 2; m.scale.set(s, s * 1.5, 1); g.add(m); } const f = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ map: flashTex, ...fxAdd })); f.scale.setScalar(s * .9); f.rotation.x = 0; g.add(f); g.visible = false; return g; };

export { makeFlash, wreck, wreckSmoke };

