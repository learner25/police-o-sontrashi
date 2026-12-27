import './cloth.js'; // keeps the original order: the part before this one runs first
import { scene } from '../core/renderer.js';
import { tgtTick } from '../game/targets.js';
import { LROUND, LTICK, levelId } from '../levels/builder.js';
import { brkReset } from '../levels/hostage/kit.js';
import { pxdReset, pxpTick } from '../levels/physx/kit.js';
import { LEVELS } from '../levels/index.js';
import { decals, decayDecals } from '../fx/effects.js';
import { wear } from '../fx/fracture.js';
import { wreckSmoke } from '../fx/vehicleDamage.js';
import { chunks, shards, shotPower, updatePool } from './debris.js';
import { clearFeathers, clearPool, updateFeathers } from '../fx/feathers.js';
import { dusts, updateDust } from '../fx/wind.js';
import { clearGlass, glassHit, panes, updateGlassShards } from './glass.js';
import { updateVehicles, vehicles } from './vehicles.js';
import { clothShot, cloths, updateCloth } from './cloth.js';
import { updateOil } from '../levels/depot/oil.js';
import { gusts, updateAir } from '../world/dust.js';

/* ---- the hooks the guns call ---- */
function bulletPath(o, d, res, w, k) {
  const pw = shotPower(w);
  if (panes.length) glassHit(o, d, res.t, res.wall && res.wall.box, pw);
  if (k < 3 && cloths.length) clothShot(o, d, res.t, pw);
}
function updatePhysics(dt) { updateFeathers(dt); updateOil(dt); wreckSmoke(dt); decayDecals(dt); updateGlassShards(dt); updateVehicles(dt); updateCloth(dt); updatePool(chunks, dt); updatePool(shards, dt); updateDust(dt); updateAir(dt); if (LTICK) LTICK(dt); pxpTick(dt); tgtTick(dt); }
function resetPhysics() {
  for (const g of panes) { g.hp = g.hp0; g.m.visible = true; g.m.material = g.mat0; }
  clearGlass();
  wear.clear();
  for (const v of vehicles) { Object.assign(v, { y: 0, vy: 0, px: 0, pv: 0, rl: 0, rv: 0, ox: 0, oz: 0, vx: 0, vz: 0, awake: 0, air: false, alarmT: -99, dmg: 0, sagged: false, sagP: 0, sagR: 0, sagY: 0, smoke: false }); v.g.position.set(v.x, 0, v.z); v.g.rotation.set(0, v.ry, 0); }
  clearPool(chunks); clearPool(shards); clearFeathers(); for (const s of dusts) s.visible = false;
  for (const d of decals) if (d.parent !== scene) scene.add(d);
  for (const s of gusts) s.visible = false;
  if (LROUND) LROUND();
  if (!LEVELS[levelId].hostage) brkReset(); // PhysX props back in place (the hostage maps do it in their round hook)
  pxdReset(); // cover and wrecks back in place
}

export { bulletPath, resetPhysics, updatePhysics };
