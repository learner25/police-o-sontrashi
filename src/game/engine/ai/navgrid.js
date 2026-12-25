import '../physics/rays.js'; // keeps the original order: the part before this one runs first
import { clamp } from '../core/util.js';
import { DECK, solids } from '../levels/builder.js';

/* ---------------- navigation grid ---------------- */
const N = 74, OFF = 37, grid = new Uint8Array(N * N);
function rebuildGrid() {
  grid.fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - OFF + .5, z = j - OFF + .5;
    if (DECK && !(DECK(x - .8, z) && DECK(x + .8, z) && DECK(x, z - .8) && DECK(x, z + .8) && DECK(x - .6, z - .6) && DECK(x + .6, z + .6) && DECK(x - .6, z + .6) && DECK(x + .6, z - .6))) { grid[j * N + i] = 1; continue; }
    for (const b of solids) if (b.min.y < 1.6 && b.max.y > .3 && x > b.min.x - .55 && x < b.max.x + .55 && z > b.min.z - .55 && z < b.max.z + .55) { grid[j * N + i] = 1; break; }
  }
}
const cellOf = (x, z) => [clamp(Math.floor(x + OFF), 0, N - 1), clamp(Math.floor(z + OFF), 0, N - 1)];
const freeAt = (x, z) => { const [i, j] = cellOf(x, z); return !grid[j * N + i]; };
function nearestFree(x, z) {
  const [ci, cj] = cellOf(x, z);
  for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    if (!grid[j * N + i]) return [i, j];
  }
  return [ci, cj];
}
function lineFree(ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .3);
  for (let k = 1; k <= n; k++) { const t = k / n; if (!freeAt(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
  return true;
}
function findPath(sx, sz, tx, tz) {
  const [si, sj] = nearestFree(sx, sz), [ti, tj] = nearestFree(tx, tz);
  const start = sj * N + si, goal = tj * N + ti;
  const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
  const heap = [];
  const push = (n, f) => { heap.push([f, n]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
  const h = n => { const dx = Math.abs(n % N - ti), dz = Math.abs(((n / N) | 0) - tj); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
  g[start] = 0; push(start, h(start));
  while (heap.length) {
    const n = pop(); if (n === goal) break; if (closed[n]) continue; closed[n] = 1;
    const ni = n % N, nj = (n / N) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const i = ni + di, j = nj + dj;
      if (i < 0 || j < 0 || i >= N || j >= N) continue; const m = j * N + i; if (grid[m]) continue;
      if (di && dj && (grid[nj * N + i] || grid[j * N + ni])) continue;
      const c = g[n] + (di && dj ? 1.414 : 1);
      if (c < g[m]) { g[m] = c; from[m] = n; push(m, c + h(m)); }
    }
  }
  if (from[goal] < 0 && goal !== start) return [];
  const raw = []; for (let n = goal; n !== -1 && n !== start; n = from[n]) raw.push({ x: n % N - OFF + .5, z: ((n / N) | 0) - OFF + .5 });
  raw.reverse();
  const out = []; let cx = sx, cz = sz, k = 0;
  while (k < raw.length) { let far = k; for (let m = raw.length - 1; m > k; m--) if (lineFree(cx, cz, raw[m].x, raw[m].z)) { far = m; break; } out.push(raw[far]); cx = raw[far].x; cz = raw[far].z; k = far + 1; }
  return out;
}

export { N, OFF, cellOf, findPath, freeAt, grid, lineFree, nearestFree, rebuildGrid };
