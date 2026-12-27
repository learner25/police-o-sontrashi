import '../game/targets.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { boxGeo } from '../world/textures.js';
import { pxdSplit } from './physx/kit.js';
import { decals } from '../fx/effects.js';
import { __set_floorMat, chunks, floorMat, shards } from '../physics/debris.js';
import { clearFeathers, clearPool } from '../fx/feathers.js';
import { dusts } from '../fx/wind.js';
import { gShards, panes } from '../physics/glass.js';
import { addVehicle, vehicles } from '../physics/vehicles.js';
import { buildClothBatches, clothBatches, cloths } from '../physics/cloth.js';
import { oilForget } from './depot/oil.js';

/* ---------------- levels ---------------- */
// A level is built into one group. Static meshes are merged per material (few draw calls); collision is a list of boxes.
// Every map is point-symmetric about the origin, so one set of routes serves both teams (team 1 uses them mirrored).
const level = new THREE.Group(); scene.add(level);
const solids = [];
// a roof level (Kamalapur's roof): DECK(x, z) says where there is roof underfoot; anywhere else the ground is ROOF_DROP below
const ROOF_DROP = -9;
let DECK = null, LTICK = null, LSHOT = null, PUT_Y = 0;
let CROWD_SRC = null; // the soldiers' man and woman models, once loaded: Shahbag bakes its packed crowd from them
// per-level hooks added for the container depot: every bullet impact, the start of each round, slippery ground underfoot
let LIMPACT = null, LROUND = null, SLICK = null, LAIM = null;
const baseY = (x, z) => !DECK || DECK(x, z) ? 0 : ROOF_DROP;
let ROUTES0 = [], ROAM = [], SPAWN = null, MENUCAM = null, levelId = null;
const buckets = new Map(), wireSegs = [];
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _one = V(1, 1, 1);
function put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  _m4.compose(V(x, y + PUT_Y, z), _q4.setFromEuler(_e4.set(rx, ry, rz)), _one);
  const g = geo.clone().applyMatrix4(_m4);
  if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g);
}
function bake(obj) {
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!buckets.has(o.material)) buckets.set(o.material, []); buckets.get(o.material).push(g); });
}
function solid(x, z, w, d, h, y = 0, m = 'wall') { const b = { min: V(x - w / 2, y, z - d / 2), max: V(x + w / 2, y + h, z + d / 2), m }; solids.push(b); return b; }
function box(x, z, w, d, h, mat, y = 0, m = 'wall', collide = true) { put(boxGeo(w, h, d), mat, x, y + h / 2, z); if (collide) { const b = solid(x, z, w, d, h, y, m); b.mat = mat; return b; } }
// plane whose UVs are in metres, so tiled textures keep their scale
function tplane(w, h) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; }
function wire(a, b, sag, n = 10) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    for (const t of [t0, t1]) wireSegs.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
  }
}
const wireM = new THREE.LineBasicMaterial({ color: 0x151515 });
function flushLevel() {
  pxdSplit(); // dynamic cover keeps its own meshes
  for (const [mat, geos] of buckets) {
    const g = mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x));
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = !mat.transparent && !mat.alphaTest; mesh.receiveShadow = true; level.add(mesh);
    for (const x of geos) x.dispose();
  }
  buckets.clear();
  if (wireSegs.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wireSegs, 3));
    level.add(new THREE.LineSegments(g, wireM)); wireSegs.length = 0;
  }
  buildClothBatches();
}
function clearLevel() {
  for (const d of decals) if (d.parent !== scene) scene.add(d);
  for (const o of [...level.children]) { level.remove(o); o.traverse(c => c.geometry && c.geometry.dispose()); }
  for (const sh of gShards) sh.m.visible = false;
  solids.length = 0; vehicles.length = 0; panes.length = 0; cloths.length = 0; clothBatches.length = 0;
  clearPool(chunks); clearPool(shards); clearFeathers(); for (const s of dusts) s.visible = false;
  oilForget();
}
// seeded random so a map is the same every time it is built
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickR = (R, l) => l[Math.floor(R() * l.length)];
const Mesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const glassy = (m, hp, only = false) => { m.userData.glass = hp; m.userData.only = only; return m; };
// mass > 0: a vehicle on springs that bullets rock; otherwise baked into the static map
function place(g, x, z, ry, w, d, h, m = 'c-veh', mass = 0, kind = '', body = null) {
  if (mass) return addVehicle(g, x, z, ry, w, d, h, mass, kind, body);
  for (const c of [...g.children]) if (c.userData.only) g.remove(c);
  g.position.set(x, 0, z); g.rotation.y = ry; bake(g);
  const q = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1; solid(x, z, q ? d : w, q ? w : d, h, 0, m);
}
function floorPlanes(inner, outer) {
  __set_floorMat(inner);
  put(tplane(74, 74), inner, 0, 0, 0, -Math.PI / 2);
  const o = new THREE.Mesh(tplane(900, 900), outer); o.rotation.x = -Math.PI / 2; o.position.y = -.02; o.receiveShadow = true; level.add(o);
}

function __set_DECK(v) { return (DECK = v); } // lets other modules assign this module's DECK
function __set_LTICK(v) { return (LTICK = v); } // lets other modules assign this module's LTICK
function __set_LSHOT(v) { return (LSHOT = v); } // lets other modules assign this module's LSHOT
function __set_PUT_Y(v) { return (PUT_Y = v); } // lets other modules assign this module's PUT_Y
function __set_CROWD_SRC(v) { return (CROWD_SRC = v); } // lets other modules assign this module's CROWD_SRC
function __set_LIMPACT(v) { return (LIMPACT = v); } // lets other modules assign this module's LIMPACT
function __set_LROUND(v) { return (LROUND = v); } // lets other modules assign this module's LROUND
function __set_SLICK(v) { return (SLICK = v); } // lets other modules assign this module's SLICK
function __set_LAIM(v) { return (LAIM = v); } // lets other modules assign this module's LAIM
function __set_ROUTES0(v) { return (ROUTES0 = v); } // lets other modules assign this module's ROUTES0
function __set_ROAM(v) { return (ROAM = v); } // lets other modules assign this module's ROAM
function __set_SPAWN(v) { return (SPAWN = v); } // lets other modules assign this module's SPAWN
function __set_MENUCAM(v) { return (MENUCAM = v); } // lets other modules assign this module's MENUCAM
function __set_levelId(v) { return (levelId = v); } // lets other modules assign this module's levelId
export { CROWD_SRC, DECK, LAIM, LIMPACT, LROUND, LSHOT, LTICK, MENUCAM, Mesh, PUT_Y, ROAM, ROOF_DROP, ROUTES0, SLICK, SPAWN, __set_CROWD_SRC, __set_DECK, __set_LAIM, __set_LIMPACT, __set_LROUND, __set_LSHOT, __set_LTICK, __set_MENUCAM, __set_PUT_Y, __set_ROAM, __set_ROUTES0, __set_SLICK, __set_SPAWN, __set_levelId, _e4, _m4, bake, baseY, box, buckets, clearLevel, floorPlanes, flushLevel, glassy, level, levelId, pickR, place, put, seeded, solid, solids, tplane, wire };
