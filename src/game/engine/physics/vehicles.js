import './glass.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, gauss, rand } from '../core/util.js';
import { level, solid } from '../levels/builder.js';
import { SFX } from '../levels/street/metro.js';
import { burst } from '../fx/effects.js';
import { addPane } from './glass.js';
import { G } from '../game/state.js';

/* ---- vehicles on springs: bullets make them rock, hop and dance ---- */
const vehicles = [];
function mergeKids(g) {
  const by = new Map();
  for (const c of [...g.children]) {
    if (!c.isMesh) continue; c.updateMatrix();
    const geo = c.geometry.clone().applyMatrix4(c.matrix);
    if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(geo.index ? geo.toNonIndexed() : geo); g.remove(c);
  }
  for (const [mat, geos] of by) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = !mat.transparent && !mat.alphaTest; m.receiveShadow = true; g.add(m); }
}
const _gn = V();
function addVehicle(g, x, z, ry, w, d, h, mass, kind, body) {
  const specs = [];
  for (const c of [...g.children]) if (c.userData.glass) {
    specs.push({ geo: c.geometry.clone(), pos: c.position.clone(), rot: c.rotation.clone(), hp: c.userData.glass, only: c.userData.only });
    if (c.userData.only) g.remove(c);
  }
  mergeKids(g);
  g.position.set(x, 0, z); g.rotation.order = 'YXZ'; g.rotation.y = ry; level.add(g); g.updateMatrixWorld(true);
  const q = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1;
  const sol = solid(x, z, q ? d : w, q ? w : d, h, 0, 'c-veh'); sol.mat = body;
  const v = { g, x, z, ry, w, d, h, mass, kind, y: 0, vy: 0, px: 0, pv: 0, rl: 0, rv: 0, ox: 0, oz: 0, vx: 0, vz: 0, awake: 0, air: false, sndT: 0, alarmT: -99 };
  sol.veh = v; vehicles.push(v);
  for (const s of specs) {
    if (!s.only) s.pos.addScaledVector(_gn.set(0, 0, 1).applyEuler(s.rot), .012);
    addPane(g, s.geo, s.pos, s.rot, s.hp, sol);
  }
  v.hitList = g.children.slice();
  return v;
}
function kickVehicle(v, p, dir, pw) {
  const J = pw * .38 / v.mass;
  const rx = p.x - v.x, ry = p.y - v.h * .45, rz = p.z - v.z;
  const tx = ry * dir.z - rz * dir.y, tz = rx * dir.y - ry * dir.x;
  const c = Math.cos(v.ry), s = Math.sin(v.ry);
  v.pv = clamp(v.pv + (c * tx - s * tz) * J * 2.6 / (v.d * .5), -4, 4);
  v.rv = clamp(v.rv + (s * tx + c * tz) * J * 2.6 / (v.w * .5), -4, 4);
  if (v.y < .25) v.vy = Math.min(2.6, v.vy + J * rand(.6, 1.1));
  v.vx += dir.x * J * .6; v.vz += dir.z * J * .6; v.awake = 2.5;
  if (G.time - v.sndT > (v.kind === 'car' ? 0 : .9)) {
    v.sndT = G.time; const at = V(v.x, 1, v.z);
    if (v.kind === 'rickshaw') SFX.bell(at);
    else if (v.kind === 'cng') SFX.horn(at, 520, .22);
    else if (v.kind === 'bus' || v.kind === 'truck') { if (Math.random() < .35) SFX.horn(at, 196, .6); }
    else if (v.kind === 'car' && G.time - v.alarmT > 9) { v.alarmT = G.time; SFX.alarm(at); }
  }
}
function updateVehicles(dt) {
  if (!dt) return;
  for (const v of vehicles) {
    if (v.awake <= 0 || v.dead) continue;
    v.awake -= dt;
    const air = v.y > .1;
    v.vy += (air ? -9.8 : -140 * v.y - 11 * v.vy) * dt; v.y += v.vy * dt;
    if (v.y < -.08) { v.y = -.08; if (v.vy < 0) v.vy *= -.25; }
    if (v.air && !air && v.vy < -1.2) { SFX.thump(V(v.x, .5, v.z), clamp(-v.vy / 3, .3, 1)); v.pv += gauss() * .6; v.rv += gauss() * .6; burst(V(v.x, .05, v.z), 4, 'dust', V(0, 1, 0), 1.2); }
    v.air = air;
    const ka = air ? 14 : 95, ca = air ? 1 : 7.5;
    v.pv += (-ka * v.px - ca * v.pv) * dt; v.px = clamp(v.px + v.pv * dt, -.38, .38);
    v.rv += (-ka * v.rl - ca * v.rv) * dt; v.rl = clamp(v.rl + v.rv * dt, -.38, .38);
    v.vx += (-45 * v.ox - 8 * v.vx) * dt; v.ox = clamp(v.ox + v.vx * dt, -.3, .3);
    v.vz += (-45 * v.oz - 8 * v.vz) * dt; v.oz = clamp(v.oz + v.vz * dt, -.3, .3);
    const lift = Math.abs(Math.sin(v.px)) * v.d * .5 + Math.abs(Math.sin(v.rl)) * v.w * .5;
    v.g.position.set(v.x + v.ox, v.y + lift + (v.sagY || 0), v.z + v.oz); v.g.rotation.set(v.px + (v.sagP || 0), v.ry, v.rl + (v.sagR || 0));
    if (v.awake <= 0 && Math.abs(v.y) + Math.abs(v.px) + Math.abs(v.rl) + Math.abs(v.ox) + Math.abs(v.oz) > .002) v.awake = .3;
  }
}

export { addVehicle, kickVehicle, updateVehicles, vehicles };
