import './shells.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { OPT, V } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { fxAdd } from '../fx/effects.js';
import { ripplesAllowed } from '../game/slowmo.js';

/* ---------------- visible bullets with ripple waves ---------------- */
const ringGeo = new THREE.RingGeometry(.72, 1, 40);
const rings = [];
for (let i = 0; i < 110; i++) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xd8ecff, ...fxAdd, opacity: 0 })); m.visible = false; scene.add(m);
  rings.push({ m, life: 0, max: 1, s0: 0, s1: 0, op: 0 });
}
let ringI = 0;
function ring(p, dir, s0, s1, life, op, col = 0xd8ecff) {
  if (!OPT.fx && !ripplesAllowed()) return; // effects off: no ripples in ordinary play
  const r = rings[ringI++ % rings.length]; r.m.material.color.setHex(col);
  r.m.position.copy(p); r.m.lookAt(p.x + dir.x, p.y + dir.y, p.z + dir.z);
  Object.assign(r, { life, max: life, s0, s1, op }); r.m.scale.setScalar(s0); r.m.material.opacity = op; r.m.visible = true;
}
const bulletGeo = new THREE.CylinderGeometry(.011, .011, .2, 8); bulletGeo.rotateX(Math.PI / 2);
const bullets = [];
for (let i = 0; i < 24; i++) {
  const m = new THREE.Mesh(bulletGeo, new THREE.MeshBasicMaterial({ color: 0xfff1c4, ...fxAdd, opacity: .95 })); m.castShadow = true; m.visible = false; scene.add(m);
  bullets.push({ m, a: V(), d: V(), L: 0, s: 0, next: 0, col: 0xd8ecff, op: .38 });
}
let bulletI = 0;
function flyBullet(a, b, start = .9, col = 0xd8ecff, op = .38) {
  const L = a.distanceTo(b); if (L < 1.5) return;
  const bl = bullets[bulletI++ % bullets.length];
  bl.a.copy(a); bl.d.copy(b).sub(a).normalize(); Object.assign(bl, { L, s: 0, next: start, col, op });
  bl.m.position.copy(a); bl.m.lookAt(b); bl.m.visible = true;
}
function updateBullets(dt) {
  for (const bl of bullets) {
    if (!bl.m.visible) continue;
    bl.s += 150 * dt; if (bl.s >= bl.L) { bl.m.visible = false; continue; }
    bl.m.position.copy(bl.a).addScaledVector(bl.d, bl.s);
    while (bl.next < bl.s) { ring(bl.a.clone().addScaledVector(bl.d, bl.next), bl.d, .025, .24, .45, bl.op, bl.col); bl.next += 1.6; }
  }
  for (const r of rings) {
    if (!r.m.visible) continue;
    r.life -= dt; if (r.life <= 0) { r.m.visible = false; continue; }
    const k = 1 - r.life / r.max; r.m.scale.setScalar(r.s0 + (r.s1 - r.s0) * (1 - (1 - k) * (1 - k))); r.m.material.opacity = r.op * (1 - k);
  }
}

export { flyBullet, ring, updateBullets };
