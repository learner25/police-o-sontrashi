import '../levels/index.js'; // keeps the original order: the part before this one runs first
import { V } from '../core/util.js';
import { DECK, ROOF_DROP, solids } from '../levels/builder.js';
import { PXS } from '../levels/physx/kit.js';

/* ---------------- ray helpers ---------------- */
function rayBox(o, d, b, maxT) {
  let tmin = 0, tmax = maxT;
  for (const a of ['x', 'y', 'z']) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < b.min[a] || o[a] > b.max[a]) return -1; continue; }
    let t1 = (b.min[a] - o[a]) / d[a], t2 = (b.max[a] - o[a]) / d[a];
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1;
}
function rayWorld(o, d, maxT, soft) {
  let best = maxT, box = null;
  for (const b of solids) { const t = rayBox(o, d, b, best); if (t >= 0 && t < best) { best = t; box = b; } }
  if (soft) for (const b of PXS) { const t = rayBox(o, d, b, best); if (t >= 0 && t < best) { best = t; box = b; } } // PhysX props
  if (d.y < -1e-6) { let t = -o.y / d.y; if (DECK && !DECK(o.x + d.x * t, o.z + d.z * t)) t = (ROOF_DROP - o.y) / d.y; if (t < best) { best = t; box = 'floor'; } }
  if (!box) return null;
  const p = o.clone().addScaledVector(d, best);
  let n = V(0, 1, 0);
  if (box !== 'floor') {
    const c = [[Math.abs(p.x - box.min.x), V(-1, 0, 0)], [Math.abs(p.x - box.max.x), V(1, 0, 0)], [Math.abs(p.y - box.min.y), V(0, -1, 0)],
      [Math.abs(p.y - box.max.y), V(0, 1, 0)], [Math.abs(p.z - box.min.z), V(0, 0, -1)], [Math.abs(p.z - box.max.z), V(0, 0, 1)]];
    c.sort((a, b) => a[0] - b[0]); n = c[0][1];
  }
  return { t: best, p, n, box };
}
const _d = V();
function los(a, b) { _d.subVectors(b, a); const L = _d.length(); _d.divideScalar(L); return !rayWorld(a, _d, L - .05); }

export { los, rayBox, raySphere, rayWorld };
