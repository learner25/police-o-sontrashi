import './vehicles.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, rand } from '../core/util.js';
import { camera } from '../core/renderer.js';
import { level } from '../levels/builder.js';
import { WIND_DIR, gustAt } from '../fx/wind.js';

/* ---- cloth: Verlet particles, pinned edges, wind; bullets punch through and shove the cloth ---- */
const cloths = [], clothBatches = [];
const WIND = WIND_DIR;
// top: centre of the edge the cloth hangs from; u: unit vector along that edge. pin: 'top' or 'left' (a flag on a pole)
function addCloth(mat, top, u, w, h, nx, ny, o = {}) {
  const n = (nx + 1) * (ny + 1), p = new Float32Array(n * 3), pin = new Uint8Array(n), e = [], r0 = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, a = (i / nx - .5) * w, b = j / ny * h;
    p[k * 3] = top.x + u.x * a; p[k * 3 + 1] = top.y - b; p[k * 3 + 2] = top.z + u.z * a;
    pin[k] = o.pin === 'left' ? i === 0 : j === 0;
  }
  const link = (a, b) => { e.push(a, b); r0.push(Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2])); };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i;
    if (i < nx) link(k, k + 1); if (j < ny) link(k, k + nx + 1);
    if (i < nx && j < ny) { link(k, k + nx + 2); link(k + 1, k + nx + 1); }
  }
  const c = { mat, nx, ny, n, p, q: p.slice(), pin, e: Int32Array.from(e), r0: Float32Array.from(r0), c: V(top.x, top.y - h / 2, top.z), rad: Math.hypot(w, h) / 2 + .2, gain: o.gain || 1, ph: rand(0, 50), plane: o.plane || null, kick: 0 };
  cloths.push(c); return c;
}
function buildClothBatches() {
  const by = new Map();
  for (const c of cloths) { if (!by.has(c.mat)) by.set(c.mat, []); by.get(c.mat).push(c); }
  for (const [mat, list] of by) {
    let nv = 0, ni = 0; for (const c of list) { c.off = nv; nv += c.n; ni += c.nx * c.ny * 6; }
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let ii = 0;
    for (const c of list) {
      pos.set(c.p, c.off * 3);
      for (let j = 0; j <= c.ny; j++) for (let i = 0; i <= c.nx; i++) { const k = c.off + j * (c.nx + 1) + i; uv[k * 2] = i / c.nx; uv[k * 2 + 1] = 1 - j / c.ny; }
      for (let j = 0; j < c.ny; j++) for (let i = 0; i < c.nx; i++) { const a = c.off + j * (c.nx + 1) + i, b = a + 1, d = a + c.nx + 1; idx[ii++] = a; idx[ii++] = d; idx[ii++] = b; idx[ii++] = b; idx[ii++] = d; idx[ii++] = d + 1; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; level.add(m);
    clothBatches.push({ g, list, pos });
  }
}
let clothAcc = 0, clothT = 0;
function stepCloth(h) {
  clothT += h; const h2 = h * h, cam = camera.position;
  for (const c of cloths) {
    const dx = c.c.x - cam.x, dz = c.c.z - cam.z;
    c.live = c.kick > 0 || dx * dx + dz * dz < 48 * 48; if (!c.live) continue;
    c.kick -= h;
    const p = c.p, q = c.q, gust = gustAt(c.c.x, c.c.z) * (.8 + .2 * Math.sin(clothT * 2.3 + c.ph * 1.7)) * c.gain * 3.1;
    for (let k = 0; k < c.n; k++) {
      if (c.pin[k]) continue;
      const i3 = k * 3, fl = 1 + .6 * Math.sin(clothT * 7 + k * .9 + c.ph);
      const vx = (p[i3] - q[i3]) * .985, vy = (p[i3 + 1] - q[i3 + 1]) * .985, vz = (p[i3 + 2] - q[i3 + 2]) * .985;
      q[i3] = p[i3]; q[i3 + 1] = p[i3 + 1]; q[i3 + 2] = p[i3 + 2];
      p[i3] += vx + WIND.x * gust * fl * h2; p[i3 + 1] += vy + (-9.8 + Math.sin(clothT * 5 + k) * gust * .25) * h2; p[i3 + 2] += vz + WIND.z * gust * fl * h2;
    }
    const e = c.e, r0 = c.r0, pin = c.pin;
    for (let it = 0; it < 3; it++) for (let m = 0; m < r0.length; m++) {
      const a = e[m * 2], b = e[m * 2 + 1], wa = pin[a] ? 0 : 1, wb = pin[b] ? 0 : 1; if (!(wa + wb)) continue;
      const a3 = a * 3, b3 = b * 3, x = p[b3] - p[a3], y = p[b3 + 1] - p[a3 + 1], z = p[b3 + 2] - p[a3 + 2], L = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const f = (L - r0[m]) / L / (wa + wb);
      p[a3] += x * f * wa; p[a3 + 1] += y * f * wa; p[a3 + 2] += z * f * wa; p[b3] -= x * f * wb; p[b3 + 1] -= y * f * wb; p[b3 + 2] -= z * f * wb;
    }
    if (c.plane) { const [nv, d] = c.plane; for (let k = 0; k < c.n; k++) { const i3 = k * 3, s = p[i3] * nv.x + p[i3 + 1] * nv.y + p[i3 + 2] * nv.z - d; if (s < 0) { p[i3] -= nv.x * s; p[i3 + 1] -= nv.y * s; p[i3 + 2] -= nv.z * s; } } }
  }
}
function updateCloth(dt) {
  if (!cloths.length || !dt) return;
  clothAcc = Math.min(clothAcc + dt, 1 / 20);
  let stepped = false; while (clothAcc >= 1 / 60) { clothAcc -= 1 / 60; stepCloth(1 / 60); stepped = true; }
  if (!stepped) return;
  for (const B of clothBatches) {
    let any = false; for (const c of B.list) if (c.live) { B.pos.set(c.p, c.off * 3); any = true; }
    if (any) { B.g.attributes.position.needsUpdate = true; B.g.computeVertexNormals(); }
  }
}
function clothShot(o, d, tEnd, pw) {
  for (const c of cloths) {
    const along = clamp((c.c.x - o.x) * d.x + (c.c.y - o.y) * d.y + (c.c.z - o.z) * d.z, 0, tEnd);
    const cx = o.x + d.x * along - c.c.x, cy = o.y + d.y * along - c.c.y, cz = o.z + d.z * along - c.c.z;
    if (cx * cx + cy * cy + cz * cz > c.rad * c.rad) continue;
    const p = c.p, q = c.q, imp = .08 * Math.min(pw, 2);
    for (let k = 0; k < c.n; k++) {
      if (c.pin[k]) continue;
      const i3 = k * 3, wx = p[i3] - o.x, wy = p[i3 + 1] - o.y, wz = p[i3 + 2] - o.z, t = clamp(wx * d.x + wy * d.y + wz * d.z, 0, tEnd);
      const ex = wx - d.x * t, ey = wy - d.y * t, ez = wz - d.z * t, dist = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (dist < .45) { const f = imp * (1 - dist / .45); q[i3] -= d.x * f; q[i3 + 1] -= d.y * f; q[i3 + 2] -= d.z * f; }
    }
    c.kick = 3;
  }
}

export { WIND, addCloth, buildClothBatches, clothBatches, clothShot, cloths, updateCloth };
