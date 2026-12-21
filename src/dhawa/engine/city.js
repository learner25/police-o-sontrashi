// Procedural Puran Dhaka: a grid of narrow lanes lined with old 3–7 storey buildings,
// shop fronts with Bangla signboards, balconies, water tanks, electric poles with tangled
// wires, cloth banners and laundry lines. A mosque square and an open bazaar break the grid.
// All static geometry is merged per material, so the whole city is a few dozen draw calls.
import * as THREE from 'three-r187/webgpu';
import { rng } from './util.js';
import { SIGN_COLS, SIGN_ROWS } from './textures.js';
import { KitLOD, FAR_SLOTS, KIT_CELL } from './kit.js';

const R = rng(2024);
const GROUND_H = 3.6, FLOOR_H = 3.2;
const TINTS = ['#e9d9a6', '#e8c3b9', '#c9dbe0', '#cfe0c3', '#efe6d6', '#d6d2c8', '#e7b98f', '#d9cfe6', '#f0dca0', '#bcc9b8', '#f1c6a0', '#e4e0d0'];
const TARPS = ['#1f5fa8', '#2d8a4e', '#e0752b', '#c0392b', '#e6c229', '#5a3d8a', '#178f8f'];

// ───────── merge buckets ─────────
export class Bucket {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  tri(a, b, c, n, ua, ub, uc, col) {
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n);
    this.uv.push(...ua, ...ub, ...uc); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  add(geo, m, col, uo = 0, vo = 0) { // append any geometry transformed by matrix m (uv shifted by uo, vo)
    const g = geo.index ? (geo._ni || (geo._ni = geo.toNonIndexed())) : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      if (U) this.uv.push(U.getX(i) + uo, U.getY(i) + vo); else this.uv.push(0, 0);
      this.c.push(col.r, col.g, col.b);
    }
  }
  get empty() { return this.p.length === 0; }
}

// vertical wall quad from a to b; normal is made to face (nx, nz), u runs left→right seen from outside
function wall(B, ax, az, bx, bz, y0, y1, nx, nz, u0, u1, v0, v1, col) {
  if ((-(bz - az)) * nx + (bx - ax) * nz < 0) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; }
  const n = [nx, 0, nz];
  B.tri([ax, y0, az], [bx, y0, bz], [bx, y1, bz], n, [u0, v0], [u1, v0], [u1, v1], col);
  B.tri([ax, y0, az], [bx, y1, bz], [ax, y1, az], n, [u0, v0], [u1, v1], [u0, v1], col);
}
function flat(B, x0, z0, x1, z1, y, us, col, uo = 0) { // horizontal quad facing up
  const n = [0, 1, 0];
  B.tri([x0, y, z0], [x0, y, z1], [x1, y, z1], n, [x0 / us + uo, z0 / us], [x0 / us + uo, z1 / us], [x1 / us + uo, z1 / us], col);
  B.tri([x0, y, z0], [x1, y, z1], [x1, y, z0], n, [x0 / us + uo, z0 / us], [x1 / us + uo, z1 / us], [x1 / us + uo, z0 / us], col);
}
const UPV = new THREE.Vector3(0, 1, 0), UNIT_BOX = new THREE.BoxGeometry(1, 1, 1), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), EUL = new THREE.Euler();
export function box(B, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
  M4.compose(V.set(x, y, z), Q.setFromEuler(EUL.set(rx, ry, rz)), S3.set(sx, sy, sz));
  B.add(UNIT_BOX, M4, col);
}
export const C = s => new THREE.Color(s);
const shade = (c, k) => c.clone().multiplyScalar(k);

export function buildCity(scene, T, world) {
  // ───────── street grid ─────────
  const N = 7;
  const gaps = Array.from({ length: N - 1 }, () => R.range(52, 68));
  const widths = Array.from({ length: N }, (_, i) => (i === 3 ? 16.5 : R.pick([10.5, 11, 11.5, 12.5, 13.5])));
  const xs = [], zs = [];
  let acc = 0; for (let i = 0; i < N; i++) { xs.push(acc); if (i < N - 1) acc += gaps[i]; }
  const off = acc / 2; for (let i = 0; i < N; i++) xs[i] -= off;
  const gaps2 = Array.from({ length: N - 1 }, () => R.range(50, 66));
  const widths2 = Array.from({ length: N }, (_, i) => (i === 3 ? 16.5 : R.pick([10.5, 11, 12, 12.5, 14])));
  acc = 0; for (let i = 0; i < N; i++) { zs.push(acc); if (i < N - 1) acc += gaps2[i]; }
  const off2 = acc / 2; for (let i = 0; i < N; i++) zs[i] -= off2;
  const wx = widths, wz = widths2;
  const OUTER = 30;
  const xMin = xs[0] - wx[0] / 2, xMax = xs[N - 1] + wx[N - 1] / 2, zMin = zs[0] - wz[0] / 2, zMax = zs[N - 1] + wz[N - 1] / 2;

  // bands between streets (and the outer ring)
  const bandsX = [], bandsZ = [];
  for (let i = 0; i <= N; i++) bandsX.push([i === 0 ? xMin - OUTER : xs[i - 1] + wx[i - 1] / 2, i === N ? xMax + OUTER : xs[i] - wx[i] / 2]);
  for (let j = 0; j <= N; j++) bandsZ.push([j === 0 ? zMin - OUTER : zs[j - 1] + wz[j - 1] / 2, j === N ? zMax + OUTER : zs[j] - wz[j] / 2]);

  // street segments between intersections (used by AI, traffic, crowds, props, minimap)
  const segments = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N - 1; j++) segments.push({ ax: xs[i], az: zs[j], bx: xs[i], bz: zs[j + 1], w: wx[i], axis: 'z', i, j });
  for (let j = 0; j < N; j++) for (let i = 0; i < N - 1; i++) segments.push({ ax: xs[i], az: zs[j], bx: xs[i + 1], bz: zs[j], w: wz[j], axis: 'x', i, j });
  for (const s of segments) { s.len = Math.hypot(s.bx - s.ax, s.bz - s.az); s.dx = (s.bx - s.ax) / s.len; s.dz = (s.bz - s.az) / s.len; }

  // special blocks (inner only)
  const MOSQUE = [2, 4], BAZAAR = [4, 2];
  const isBlock = (i, j, b) => i === b[0] && j === b[1];

  const buckets = {
    facade: T.facades.map(() => new Bucket()), shop: new Bucket(), sign: new Bucket(), roof: new Bucket(), trim: new Bucket(),
    deco: new Bucket(), cloth: new Bucket(), wire: new Bucket(), walk: new Bucket(), tank: new Bucket(), white: new Bucket(), metal: new Bucket(),
    kit: {},
  };
  const KIT = T.kit;
  const kb = n => buckets.kit[n] || (buckets.kit[n] = new Bucket());
  const WALL_UV = { brick: 2.0 };
  const TILED = new Set(['brick', 'plaster_cream', 'plaster_ochre', 'plaster_grey', 'plaster_pink', 'trim', 'stone']);
  // place one kit piece: bay centre (x, z) on the wall line, floor level y, facing (nx, nz), stretched to width w.
  // Near the camera it is drawn as the real model (instanced); further off as a flat picture of it (far atlas).
  const kitInst = [], farB = new Map(), cellOf = (x, z) => Math.floor(x / KIT_CELL) + ',' + Math.floor(z / KIT_CELL);
  function piece(name, x, y, z, nx, nz, w, tint, lx = 0) {
    const th = Math.atan2(nx, nz), px = x + nz * lx, pz = z - nx * lx;
    M4.compose(V.set(px, y, pz), Q.setFromAxisAngle(UPV, th), S3.set(w / 3.2, 1, 1));
    const slot = FAR_SLOTS.indexOf(name), cell = slot < 0 ? null : cellOf(px, pz);
    kitInst.push({ name, m: M4.toArray(new Float32Array(16)), c: [tint.r, tint.g, tint.b], o: [R(), R()], cell });
    if (slot < 0) return;
    let fb = farB.get(cell); if (!fb) farB.set(cell, fb = new Bucket());
    const hx = nz * w / 2, hz = -nx * w / 2, top = name.startsWith('parapet') ? 1.1 : 3.2, e = 0.002;
    const u0 = (slot % 4) / 4 + e, u1 = (slot % 4 + 1) / 4 - e, v1 = 1 - Math.floor(slot / 4) / 4 - (3.2 - top) / 12.8 - e, v0 = 1 - (Math.floor(slot / 4) + 1) / 4 + e;
    wall(fb, px - hx + nx * 0.04, pz - hz + nz * 0.04, px + hx + nx * 0.04, pz + hz + nz * 0.04, y, y + top, nx, nz, u0, u1, v0, v1, tint);
  }
  const WHITE = C('#ffffff');
  // building styles from the reference sheets: wall finish, the bays its floors use, the roof parapets
  const SCHEMES = [
    { wall: 'brick', bays: ['arch_brick', 'arch_brick', 'arch_brick_ajar', 'window_brick', 'verandah_brick'], top: ['parapet_brick', 'parapet_brick', 'parapet_solid_grey'] },
    { wall: 'brick', bays: ['arch_brick', 'arch_brick_ajar', 'window_brick'], top: ['parapet_brick'] },
    { wall: 'plaster_cream', bays: ['arch_cream', 'arch_cream', 'balcony_cream', 'verandah_cream'], top: ['parapet_cream'] },
    { wall: 'plaster_grey', bays: ['arch_grey', 'arch_grey', 'window_grey'], top: ['parapet_solid_grey', 'parapet_cream'] },
    { wall: 'plaster_pink', bays: ['arch_pink'], top: ['parapet_cream', 'parapet_solid_grey'] },
    { wall: 'plaster_ochre', bays: ['balcony_ochre', 'window_ochre', 'window_ochre'], top: ['parapet_cream'] },
  ];
  const shopLights = []; // positions of lit shops (for ambience)
  const propSpawns = [];
  const peds = []; // spots where pedestrians like to gather
  const clothSpots = [];
  const facadeAnchors = []; // points on facades for wires and banners {x,z,nx,nz}
  const roofs = []; // flat roofs for the rooftop clutter

  // ───────── buildings ─────────
  function building(x0, z0, x1, z1, faces, floors, inner) {
    const tint = C(R.pick(TINTS)).multiplyScalar(R.range(0.68, 0.98));
    let style = R.int(0, T.facades.length - 1);
    if (T.facades[style].style === 'brick') tint.setRGB(1, 1, 1).multiplyScalar(R.range(0.75, 0.95));
    const H = GROUND_H + floors * FLOOR_H;
    const fb = buckets.facade[style];
    const isBrick = T.facades[style].style === 'brick';
    // the Old Dhaka kit: one style per building, one bay type per floor with the odd different bay
    const sch = KIT && R.pick(SCHEMES);
    const ktint = KIT && (sch.wall === 'brick' ? C('#ffffff').multiplyScalar(R.range(0.78, 1)) : C('#ffffff').lerp(C(R.pick(TINTS)), R.range(0.05, 0.3)).multiplyScalar(R.range(0.8, 1)));
    const floorBay = KIT && Array.from({ length: floors }, (_, fl) => R.pick(fl === 0 && R.chance(0.4) ? sch.bays.slice(-2) : sch.bays));
    const top = KIT && R.pick(sch.top);
    for (const f of faces) {
      // f: { ax, az, bx, bz, nx, nz, street } face of the footprint
      const len = Math.hypot(f.bx - f.ax, f.bz - f.az);
      const bays = Math.max(1, Math.round(len / 3.2));
      if (KIT) {
        const wb = kb(sch.wall), us = WALL_UV[sch.wall] || 3.2, u0 = R.int(0, 9);
        if (!f.street) {
          wall(wb, f.ax, f.az, f.bx, f.bz, 0, H + 0.6, f.nx, f.nz, u0, u0 + len / us, 0, (H + 0.6) / us, ktint);
          continue;
        }
        const bw = len / bays;
        for (let b = 0; b < bays; b++) {
          const t = (b + 0.5) / bays, cx = f.ax + (f.bx - f.ax) * t, cz = f.az + (f.bz - f.az) * t;
          const along = Math.abs(f.nx) > 0.5 ? 'z' : 'x';
          for (let fl = 0; fl < floors; fl++) {
            const y = GROUND_H + fl * FLOOR_H;
            let name = floorBay[fl];
            if (R.chance(0.14)) name = R.pick(sch.bays);
            if (bw < 2.3 && name.startsWith('verandah')) name = sch.bays[0];
            piece(name, cx, y, cz, f.nx, f.nz, bw, ktint);
            if (name.startsWith('balcony') && R.chance(0.4)) { // laundry over the balcony rail
              for (let k = 0; k < 4; k++) {
                const col = C(`hsl(${R.int(0, 360)},${R.int(40, 80)}%,${R.int(35, 65)}%)`), o2 = (k - 1.5) * bw * 0.8 / 4.5;
                box(buckets.cloth, cx + f.nx * 1.0 + (along === 'x' ? o2 : 0), y + 0.55, cz + f.nz * 1.0 + (along === 'z' ? o2 : 0), along === 'x' ? 0.45 : 0.02, 0.8, along === 'x' ? 0.02 : 0.45, col);
              }
            } else if ((name.startsWith('arch') || name.startsWith('window')) && bw > 2.6 && R.chance(0.1)) {
              piece('ac_unit', cx, y + 0.35, cz, f.nx, f.nz, 3.2, WHITE, R.chance(0.5) ? 1.15 : -1.15);
            }
          }
          piece(top, cx, H, cz, f.nx, f.nz, bw, ktint);
        }
      } else {
        wall(fb, f.ax, f.az, f.bx, f.bz, GROUND_H, H, f.nx, f.nz, 0, bays, 0, floors, tint);
        // parapet
        wall(buckets.trim, f.ax, f.az, f.bx, f.bz, H, H + 0.9, f.nx, f.nz, 0, len / 3, 0, 0.3, shade(tint, 0.85));
      }
      if (!f.street) { wall(buckets.trim, f.ax, f.az, f.bx, f.bz, 0, GROUND_H, f.nx, f.nz, 0, len / 3, 0, 1.2, shade(tint, 0.8)); continue; }
      // ground floor shops
      const shops = Math.max(1, Math.round(len / 4));
      const dx = (f.bx - f.ax) / shops, dz = (f.bz - f.az) / shops;
      // wall() orders the quad so u runs left→right as seen from the street
      const flip = false;
      for (let k = 0; k < shops; k++) {
        const sx = f.ax + dx * k + f.nx * 0.03, sz = f.az + dz * k + f.nz * 0.03, ex = sx + dx, ez = sz + dz;
        const variant = R.int(0, T.shops.variants - 1);
        const u0 = variant / T.shops.variants, u1 = (variant + 1) / T.shops.variants;
        wall(buckets.shop, sx, sz, ex, ez, 0, GROUND_H, f.nx, f.nz, flip ? u1 : u0, flip ? u0 : u1, 0, 1, C('#ffffff'));
        if (variant > 0) shopLights.push({ x: (sx + ex) / 2 + f.nx * 1.5, z: (sz + ez) / 2 + f.nz * 1.5 });
        if (R.chance(0.72)) { // signboard
          const cell = R.int(0, SIGN_COLS * (SIGN_ROWS - 2) - 1);
          const cu = (cell % SIGN_COLS) / SIGN_COLS, cv = 1 - (Math.floor(cell / SIGN_COLS) + 1) / SIGN_ROWS;
          const inset = 0.06, ox = f.nx * 0.28, oz = f.nz * 0.28;
          const ix0 = sx + dx * inset + ox, iz0 = sz + dz * inset + oz, ix1 = ex - dx * inset + ox, iz1 = ez - dz * inset + oz;
          const a = flip ? cu + 1 / SIGN_COLS : cu, b = flip ? cu : cu + 1 / SIGN_COLS;
          wall(buckets.sign, ix0, iz0, ix1, iz1, GROUND_H + 0.05, GROUND_H + 0.95, f.nx, f.nz, a, b, cv, cv + 1 / SIGN_ROWS, C('#ffffff'));
          // board edge
          box(buckets.metal, (ix0 + ix1) / 2 - f.nx * 0.12, GROUND_H + 0.5, (iz0 + iz1) / 2 - f.nz * 0.12, Math.abs(ix1 - ix0) + 0.06 + Math.abs(f.nx) * 0.22, 0.95, Math.abs(iz1 - iz0) + 0.06 + Math.abs(f.nz) * 0.22, C('#3a3632'));
        }
        if (KIT && R.chance(0.3)) piece('awning_tin', (sx + ex) / 2, 3.1, (sz + ez) / 2, f.nx, f.nz, Math.hypot(dx, dz), WHITE);
        else if (R.chance(KIT ? 0.22 : 0.33)) { // tarp awning sloping out over the lane
          const col = C(R.pick(TARPS)), d = 1.3 + R() * 0.5;
          const p0 = [sx, 3.05, sz], p1 = [ex, 3.05, ez], p2 = [ex + f.nx * d, 2.55, ez + f.nz * d], p3 = [sx + f.nx * d, 2.55, sz + f.nz * d];
          buckets.cloth.tri(p0, p2, p1, [0, 1, 0], [0, 0], [1, 1], [1, 0], col); buckets.cloth.tri(p0, p3, p2, [0, 1, 0], [0, 0], [0, 1], [1, 1], col);
        }
      }
      // upper floor details: balconies, AC units, laundry (the kit has its own)
      if (!KIT) for (let fl = 0; fl < floors; fl++) {
        const y = GROUND_H + fl * FLOOR_H;
        for (let b = 0; b < bays; b++) {
          const t = (b + 0.5) / bays;
          const cx = f.ax + (f.bx - f.ax) * t, cz = f.az + (f.bz - f.az) * t;
          const along = Math.abs(f.nx) > 0.5 ? 'z' : 'x';
          const bw = Math.min(2.8, len / bays * 0.9);
          if (!isBrick && R.chance(0.22)) {
            const slab = shade(tint, 0.9);
            const sxz = along === 'x' ? [bw, 1.0] : [1.0, bw];
            box(buckets.deco, cx + f.nx * 0.5, y + 0.08, cz + f.nz * 0.5, sxz[0], 0.16, sxz[1], slab);
            if (R.chance(0.6)) { // solid parapet railing
              box(buckets.deco, cx + f.nx * 0.97, y + 0.6, cz + f.nz * 0.97, along === 'x' ? bw : 0.07, 0.9, along === 'x' ? 0.07 : bw, shade(tint, 0.82));
            } else { // iron railing
              const rc = C('#2a2a2a');
              box(buckets.metal, cx + f.nx * 0.97, y + 1.0, cz + f.nz * 0.97, along === 'x' ? bw : 0.05, 0.05, along === 'x' ? 0.05 : bw, rc);
              for (let k = -3; k <= 3; k++) box(buckets.metal, cx + f.nx * 0.97 + (along === 'x' ? k * bw / 7 : 0), y + 0.58, cz + f.nz * 0.97 + (along === 'z' ? k * bw / 7 : 0), 0.035, 0.85, 0.035, rc);
            }
            if (R.chance(0.45)) { // laundry hanging on the balcony
              for (let k = 0; k < 4; k++) {
                const col = C(`hsl(${R.int(0, 360)},${R.int(40, 80)}%,${R.int(35, 65)}%)`);
                const o2 = (k - 1.5) * bw / 4.5;
                box(buckets.cloth, cx + f.nx * 1.02 + (along === 'x' ? o2 : 0), y + 0.65, cz + f.nz * 1.02 + (along === 'z' ? o2 : 0), along === 'x' ? 0.45 : 0.02, 0.9, along === 'x' ? 0.02 : 0.45, col);
              }
            }
          } else if (R.chance(0.16)) { // window AC unit
            box(buckets.deco, cx + f.nx * 0.25, y + 0.55, cz + f.nz * 0.25, along === 'x' ? 0.8 : 0.5, 0.45, along === 'x' ? 0.5 : 0.8, C('#cfcfc8'));
          }
        }
      }
      facadeAnchors.push({ ax: f.ax, az: f.az, bx: f.bx, bz: f.bz, nx: f.nx, nz: f.nz, h: H });
      if (inner) peds.push({ x: (f.ax + f.bx) / 2 + f.nx * 1.2, z: (f.az + f.bz) / 2 + f.nz * 1.2 });
    }
    // roof, tanks, stair huts and rebar
    roofs.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), H });
    flat(buckets.roof, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), H + 0.02, 6, KIT ? C('#9a8f80').multiplyScalar(R.range(0.75, 1)) : shade(tint, 0.75));
    const tanks = R.int(0, 2);
    for (let k = 0; k < tanks; k++) {
      const tx = x0 + (x1 - x0) * R.range(0.25, 0.75), tz = z0 + (z1 - z0) * R.range(0.25, 0.75);
      M4.compose(V.set(tx, H + 1.25, tz), Q.identity(), S3.set(1, 1, 1));
      buckets.tank.add(T.tankGeo, M4, C(R.chance(0.7) ? '#1c1c1c' : '#2f5a8a'));
      box(buckets.deco, tx, H + 0.3, tz, 1.4, 0.6, 1.4, C('#8a847a'));
    }
    if (R.chance(0.35)) box(buckets.trim, (x0 + x1) / 2 + R.range(-1, 1), H + 1.3, (z0 + z1) / 2, 2.6, 2.6, 2.4, shade(tint, 0.8));
    if (R.chance(0.25)) for (let k = 0; k < 8; k++) box(buckets.metal, x0 + (x1 - x0) * R(), H + 0.9, z0 + (z1 - z0) * R(), 0.04, 1.8, 0.04, C('#5a3a28'));
  }

  // fill each block with a ring of buildings facing its four streets
  const blocks = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const [bx0, bx1] = bandsX[i], [bz0, bz1] = bandsZ[j];
    const inner = i > 0 && i < N && j > 0 && j < N;
    const blk = { x0: bx0, x1: bx1, z0: bz0, z1: bz1, i, j, inner, kind: 'built' };
    blocks.push(blk);
    if (isBlock(i, j, MOSQUE)) { blk.kind = 'mosque'; continue; }
    if (isBlock(i, j, BAZAAR)) { blk.kind = 'bazaar'; continue; }
    world.add({ x: (bx0 + bx1) / 2, z: (bz0 + bz1) / 2, hw: (bx1 - bx0) / 2, hl: (bz1 - bz0) / 2, h: 0, kind: 'building' });
    // streets touch this block on: -x side if i>0, +x if i<N, -z if j>0, +z if j<N
    const sW = i > 0, sE = i < N, sS = j > 0, sN = j < N;
    // split into columns along x, each column into a south and north building
    let x = bx0;
    const cols = [];
    while (x < bx1 - 0.1) { let w = R.range(6, 11); if (bx1 - (x + w) < 5) w = bx1 - x; cols.push([x, x + w]); x += w; }
    const zMid = (bz0 + bz1) / 2 + R.range(-3, 3);
    cols.forEach(([cx0, cx1], k) => {
      for (const half of [0, 1]) {
        const z0 = half ? zMid : bz0, z1 = half ? bz1 : zMid;
        const sb = R.range(0, 0.3); // setback for a less perfect street line
        const fx0 = cx0, fx1 = cx1;
        const fz0 = half ? z0 : z0 + (sS ? sb : 0), fz1 = half ? z1 - (sN ? sb : 0) : z1;
        const faces = [];
        if (half === 0) faces.push({ ax: fx0, az: fz0, bx: fx1, bz: fz0, nx: 0, nz: -1, street: sS });
        if (half === 1) faces.push({ ax: fx0, az: fz1, bx: fx1, bz: fz1, nx: 0, nz: 1, street: sN });
        if (k === 0) faces.push({ ax: fx0, az: fz0, bx: fx0, bz: fz1, nx: -1, nz: 0, street: sW });
        if (k === cols.length - 1) faces.push({ ax: fx1, az: fz0, bx: fx1, bz: fz1, nx: 1, nz: 0, street: sE });
        // the hidden side walls between neighbours still show above shorter neighbours
        if (k > 0) faces.push({ ax: fx0, az: fz0, bx: fx0, bz: fz1, nx: -1, nz: 0, street: false });
        if (k < cols.length - 1) faces.push({ ax: fx1, az: fz0, bx: fx1, bz: fz1, nx: 1, nz: 0, street: false });
        faces.push(half ? { ax: fx0, az: fz0, bx: fx1, bz: fz0, nx: 0, nz: -1, street: false } : { ax: fx0, az: fz1, bx: fx1, bz: fz1, nx: 0, nz: 1, street: false });
        const floors = inner ? R.int(2, 6) : R.int(3, 7);
        building(fx0, fz0, fx1, fz1, faces, floors, inner);
      }
    });
  }

  // ───────── mosque square ─────────
  // close the street ends in the outer ring: each street runs into a building facing the city
  const cap = (x0, z0, x1, z1, face) => {
    world.add({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, h: 0, kind: 'building' });
    building(x0, z0, x1, z1, [face], R.int(3, 6), false);
  };
  for (let i = 0; i < N; i++) {
    const a = xs[i] - wx[i] / 2, b = xs[i] + wx[i] / 2;
    cap(a, zMin - OUTER, b, zMin, { ax: a, az: zMin, bx: b, bz: zMin, nx: 0, nz: 1, street: true });
    cap(a, zMax, b, zMax + OUTER, { ax: a, az: zMax, bx: b, bz: zMax, nx: 0, nz: -1, street: true });
  }
  for (let j = 0; j < N; j++) {
    const a = zs[j] - wz[j] / 2, b = zs[j] + wz[j] / 2;
    cap(xMin - OUTER, a, xMin, b, { ax: xMin, az: a, bx: xMin, bz: b, nx: 1, nz: 0, street: true });
    cap(xMax, a, xMax + OUTER, b, { ax: xMax, az: a, bx: xMax, bz: b, nx: -1, nz: 0, street: true });
  }

  const mb = blocks.find(b => b.kind === 'mosque');
  const mosque = new THREE.Group();
  {
    const cx = (mb.x0 + mb.x1) / 2, cz = (mb.z0 + mb.z1) / 2;
    flat(buckets.walk, mb.x0, mb.z0, mb.x1, mb.z1, 0.02, 2, C('#cfc6b4'));
    const hw = 11, hd = 8, hh = 9;
    // prayer hall walls with arched bays
    const white = C('#efece4'), green = C('#5f9e8a');
    const fb = buckets.facade[T.facades.findIndex(f => f.style === 'arch')];
    for (const [ax, az, bx, bz, nx, nz] of [[cx - hw, cz - hd, cx + hw, cz - hd, 0, -1], [cx - hw, cz + hd, cx + hw, cz + hd, 0, 1], [cx - hw, cz - hd, cx - hw, cz + hd, -1, 0], [cx + hw, cz - hd, cx + hw, cz + hd, 1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az);
      wall(fb, ax, az, bx, bz, 0, hh, nx, nz, 0, Math.round(len / 3.6), -0.12, 2.2, white);
      wall(buckets.trim, ax, az, bx, bz, hh, hh + 1.2, nx, nz, 0, len / 2, 0, 0.5, green);
    }
    flat(buckets.roof, cx - hw, cz - hd, cx + hw, cz + hd, hh + 0.01, 6, white);
    // three domes with finials
    for (const [ox, r] of [[-7, 3.2], [0, 4.6], [7, 3.2]]) {
      M4.compose(V.set(cx + ox, hh, cz), Q.identity(), S3.set(r, r * 1.15, r));
      buckets.white.add(T.domeGeo, M4, white);
      box(buckets.white, cx + ox, hh + 0.4, cz, r * 2.05, 0.8, r * 2.05, green);
      M4.compose(V.set(cx + ox, hh + r * 1.15 + 0.6, cz), Q.identity(), S3.set(0.18, 1.4, 0.18));
      buckets.metal.add(T.coneGeo, M4, C('#c9a227'));
    }
    // four minarets
    for (const [mx, mz] of [[-hw - 1.6, -hd - 1.6], [hw + 1.6, -hd - 1.6], [-hw - 1.6, hd + 1.6], [hw + 1.6, hd + 1.6]]) {
      const x = cx + mx, z = cz + mz;
      M4.compose(V.set(x, 9, z), Q.identity(), S3.set(1.1, 18, 1.1)); buckets.white.add(T.cylGeo, M4, white);
      M4.compose(V.set(x, 13, z), Q.identity(), S3.set(1.7, 0.5, 1.7)); buckets.white.add(T.cylGeo, M4, green);
      M4.compose(V.set(x, 18.5, z), Q.identity(), S3.set(1.3, 1.6, 1.3)); buckets.white.add(T.domeGeo, M4, white);
      M4.compose(V.set(x, 20.6, z), Q.identity(), S3.set(0.1, 1.0, 0.1)); buckets.metal.add(T.coneGeo, M4, C('#c9a227'));
      world.add({ x, z, hw: 0.9, hl: 0.9, h: 0, kind: 'building' });
    }
    world.add({ x: cx, z: cz, hw, hl: hd, h: 0, kind: 'building' });
    // low boundary wall pieces at the corners, leaving wide gaps to drive through
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wxp = cx + sx * ((mb.x1 - mb.x0) / 2 - 0.4), wzp = cz + sz * ((mb.z1 - mb.z0) / 2 - 0.4);
      box(buckets.trim, wxp - sx * 6, 0.6, wzp, 12, 1.2, 0.5, green); world.add({ x: wxp - sx * 6, z: wzp, hw: 6, hl: 0.25, h: 0, kind: 'building' });
      box(buckets.trim, wxp, 0.6, wzp - sz * 6, 0.5, 1.2, 12, green); world.add({ x: wxp, z: wzp - sz * 6, hw: 0.25, hl: 6, h: 0, kind: 'building' });
    }
    for (let k = 0; k < 10; k++) peds.push({ x: cx + R.range(-18, 18), z: cz + R.range(-16, 16) });
  }

  // ───────── bazaar lot: rows of stalls, carts and crates to crash through ─────────
  const bz = blocks.find(b => b.kind === 'bazaar');
  {
    flat(buckets.walk, bz.x0, bz.z0, bz.x1, bz.z1, 0.02, 3, C('#a38c6c'));
    const W = bz.x1 - bz.x0, D = bz.z1 - bz.z0;
    for (let x = bz.x0 + 6; x < bz.x1 - 4; x += 7) for (let z = bz.z0 + 6; z < bz.z1 - 4; z += 9) {
      if (Math.abs(x - (bz.x0 + W / 2)) < 4 || Math.abs(z - (bz.z0 + D / 2)) < 4) continue; // a cross aisle
      propSpawns.push({ type: R.pick(['stall', 'stall', 'cart', 'crates']), x: x + R.range(-1, 1), z: z + R.range(-1, 1), h: R.pick([0, Math.PI / 2]) + R.range(-0.2, 0.2) });
    }
    for (let k = 0; k < 14; k++) peds.push({ x: bz.x0 + R.range(4, W - 4), z: bz.z0 + R.range(4, D - 4) });
  }

  // ───────── sidewalks on the wider streets ─────────
  for (const s of segments) {
    if (s.w < 10) continue;
    const half = s.w / 2, sw = 1.6;
    const cw = (s.axis === 'z' ? wz : wx); // cross street widths at both ends
    const e0 = (s.axis === 'z' ? wz[s.j] : wx[s.i]) / 2, e1 = (s.axis === 'z' ? wz[s.j + 1] : wx[s.i + 1]) / 2;
    void cw;
    for (const side of [-1, 1]) {
      if (s.axis === 'z') flat(buckets.walk, s.ax + side * half - (side > 0 ? sw : 0), s.az + e0, s.ax + side * half + (side < 0 ? sw : 0), s.bz - e1, 0.05, 1.5, C('#bdb5a6'));
      else flat(buckets.walk, s.ax + e0, s.az + side * half - (side > 0 ? sw : 0), s.bx - e1, s.az + side * half + (side < 0 ? sw : 0), 0.05, 1.5, C('#bdb5a6'));
    }
  }

  // ───────── parked rickshaws, CNGs, carts along the lanes ─────────
  for (const s of segments) {
    const n = Math.floor(s.len / 14);
    for (let k = 0; k < n; k++) {
      if (!R.chance(0.45)) continue;
      const t = R.range(0.15, 0.85), side = R.chance(0.5) ? 1 : -1;
      const lx = s.dz, lz = -s.dx; // left of travel direction
      const off = side * (s.w / 2 - 1.1);
      propSpawns.push({ type: R.pick(['rickshaw', 'rickshaw', 'rickshaw', 'cng', 'cart', 'crates', 'teaBench']), x: s.ax + s.dx * s.len * t + lx * off, z: s.az + s.dz * s.len * t + lz * off, h: Math.atan2(s.dx, s.dz) + (R.chance(0.5) ? Math.PI : 0) + R.range(-0.25, 0.25) });
    }
  }

  // ───────── electric poles, tangled wires, banners ─────────
  const wireCol = C('#141414');
  const tube = (p0, p1, sag, rad = 0.016, bk = buckets.wire) => {
    const pts = []; const n = Math.max(3, Math.min(7, Math.round(p0.distanceTo(p1) / 2.2)));
    for (let k = 0; k <= n; k++) { const t = k / n; pts.push(new THREE.Vector3(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t - sag * 4 * t * (1 - t), p0.z + (p1.z - p0.z) * t)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, rad, 3, false);
    M4.identity(); bk.add(g, M4, wireCol); g.dispose();
  };
  const poles = [];
  for (const s of segments) {
    const lx = s.dz, lz = -s.dx;
    const sidePoles = [[], []];
    for (let d = 14 + R.range(0, 5); d < s.len - 14; d += R.range(16, 24)) { // clear of the corners
      const side = poles.length % 2 ? 1 : -1, si = side > 0 ? 1 : 0;
      const off = side * (s.w / 2 - 0.45);
      const x = s.ax + s.dx * d + lx * off, z = s.az + s.dz * d + lz * off, h = R.range(8.5, 10);
      box(buckets.trim, x, h / 2, z, 0.28, h, 0.28, C('#8f8a80'));
      box(buckets.metal, x, h - 0.6, z, s.axis === 'z' ? 1.6 : 0.1, 0.1, s.axis === 'z' ? 0.1 : 1.6, C('#3a3a3a'));
      if (R.chance(0.3)) box(buckets.metal, x - lx * side * 0.4, h - 2.2, z - lz * side * 0.4, 0.7, 1.0, 0.6, C('#55575a')); // transformer
      // wire coils hanging on the pole
      for (let k = 0; k < R.int(1, 3); k++) {
        M4.compose(V.set(x, h - 2.6 - k * 0.6, z), Q.setFromEuler(EUL.set(Math.PI / 2 + R.range(-0.4, 0.4), R.range(0, 3), 0)), S3.set(1, 1, 1));
        buckets.wire.add(T.coilGeo, M4, wireCol);
      }
      const p = { x, z, h, side }; poles.push(p); sidePoles[si].push(p);
      world.add({ x, z, hw: 0.2, hl: 0.2, h: 0, kind: 'pole' });
    }
    // wires: along each side, across the lane, and down to houses
    const all = [...sidePoles[0], ...sidePoles[1]].sort((a, b) => (a.x - s.ax) * s.dx + (a.z - s.az) * s.dz - ((b.x - s.ax) * s.dx + (b.z - s.az) * s.dz));
    for (let k = 0; k < all.length - 1; k++) {
      const a = all[k], b = all[k + 1];
      const nW = R.int(3, 6);
      for (let q = 0; q < nW; q++) tube(new THREE.Vector3(a.x, a.h - 0.6 - q * 0.35 + R.range(-0.2, 0.2), a.z), new THREE.Vector3(b.x, b.h - 0.6 - q * 0.3 + R.range(-0.2, 0.2), b.z), R.range(0.4, 1.4));
    }
    for (const p of all) {
      const nD = R.int(1, 4);
      for (let q = 0; q < nD; q++) { // drop wires to the facade opposite / nearby
        const toSide = R.chance(0.5) ? p.side : -p.side;
        const d = (p.x - s.ax) * s.dx + (p.z - s.az) * s.dz + R.range(-8, 8);
        const off = toSide * (s.w / 2 + 0.05);
        tube(new THREE.Vector3(p.x, p.h - 1 - R() * 1.5, p.z), new THREE.Vector3(s.ax + s.dx * d + lx * off, R.range(4.5, 7.5), s.az + s.dz * d + lz * off), R.range(0.2, 0.8), 0.012);
      }
    }
    // cloth banner across the lane
    if (R.chance(0.35) && s.w < 12) {
      const d = R.range(0.3, 0.7) * s.len, y = R.range(5.2, 6.4), half = s.w / 2;
      const cx = s.ax + s.dx * d, cz = s.az + s.dz * d;
      const cell = SIGN_COLS * SIGN_ROWS - 8 + R.int(0, 7);
      const cu = (cell % SIGN_COLS) / SIGN_COLS, cv = 1 - (Math.floor(cell / SIGN_COLS) + 1) / SIGN_ROWS;
      const ax2 = cx + lx * half, az2 = cz + lz * half, bx2 = cx - lx * half, bz2 = cz - lz * half;
      for (const sgn of [1, -1]) { const ox = s.dx * sgn * 0.02, oz = s.dz * sgn * 0.02; wall(buckets.sign, ax2 + ox, az2 + oz, bx2 + ox, bz2 + oz, y, y + 1.0, s.dx * sgn, s.dz * sgn, cu, cu + 1 / SIGN_COLS, cv, cv + 1 / SIGN_ROWS, C('#ffffff')); }
      tube(new THREE.Vector3(ax2, y + 1.0, az2), new THREE.Vector3(bx2, y + 1.0, bz2), 0.05, 0.01);
    }
    // laundry line across the lane
    if (R.chance(0.3)) {
      const d = R.range(0.2, 0.8) * s.len, y = R.range(4.5, 8), half = s.w / 2;
      const cx = s.ax + s.dx * d, cz = s.az + s.dz * d;
      const a = new THREE.Vector3(cx + lx * half, y, cz + lz * half), b = new THREE.Vector3(cx - lx * half, y, cz - lz * half);
      tube(a, b, 0.5, 0.008);
      for (let k = 1; k < 8; k++) {
        if (!R.chance(0.7)) continue;
        const t = k / 8, sy = y - 0.5 * 4 * t * (1 - t);
        // the washing itself is real cloth now: pegged to the line, it flaps in the wind (see extra.js)
        const L = a.distanceTo(b) || 1;
        clothSpots.push({ x: a.x + (b.x - a.x) * t, y: sy, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, hue: R.int(0, 360), w: R.range(0.5, 0.75), h: R.range(0.6, 1.0), kind: R.int(0, 3) });
      }
    }
  }

  const clutterCells = new Map();
  // ───────── more of Puran Dhaka: a sky full of cables, blade signs, pigeon lofts, dishes, plants, scaffolding,
  // pots and gas cylinders by the shops, vendors' umbrellas and parked horse carriages ─────────
  {
    // low-poly shapes for the clutter: there are thousands of these
    const LD = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), LS = new THREE.IcosahedronGeometry(1, 0), LC = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1), LT = new THREE.TorusGeometry(0.35, 0.03, 3, 8);
    // everything here is grouped in 80 m cells and only drawn near the camera (it's lost in the haze further off)
    const CC = 80; let curCell = '0,0';
    const at = (x, z) => { curCell = Math.floor(x / CC) + ',' + Math.floor(z / CC); };
    const B = new Proxy({}, { get: (_, k) => { let m = clutterCells.get(curCell); if (!m) clutterCells.set(curCell, m = {}); return m[k] || (m[k] = new Bucket()); } });
    const tubeC = (a, b, sag, rad) => tube(a, b, sag, rad, B.wire);
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const greyCable = C('#2a2826'), bundleCol = C('#1b1a19');
    const facePt = (f, t, y, out = 0.12) => v3(f.ax + (f.bx - f.ax) * t + f.nx * out, y, f.az + (f.bz - f.az) * t + f.nz * out);
    const faces = facadeAnchors.filter(f => Math.hypot(f.bx - f.ax, f.bz - f.az) > 3);
    // 1. cables everywhere: across the lanes from wall to wall, runs along the walls, drops to meter boxes
    for (const s of segments) {
      at((s.ax + s.bx) / 2, (s.az + s.bz) / 2);
      const lx = s.dz, lz = -s.dx, half = s.w / 2 + 0.12;
      const nAcross = Math.round(s.len / 5);
      for (let k = 0; k < nAcross; k++) {
        const d0 = R.range(0.05, 0.95) * s.len, d1 = d0 + R.range(-4, 4), y0 = R.range(4.2, 9.5), y1 = y0 + R.range(-1.2, 1.2);
        const a = v3(s.ax + s.dx * d0 + lx * half, y0, s.az + s.dz * d0 + lz * half), b = v3(s.ax + s.dx * d1 - lx * half, y1, s.az + s.dz * d1 - lz * half);
        const bundle = R.chance(0.15);
        tubeC(a, b, R.range(0.3, 1.3), bundle ? 0.045 : R.range(0.008, 0.02));
        if (R.chance(0.35)) tubeC(a.clone().add(v3(0, -0.12, 0)), b.clone().add(v3(0, -0.1, 0)), R.range(0.4, 1.5), 0.01); // a twin
      }
      // poles: thick bundles and extra spans to the nearest walls on both sides
      for (const p of poles) {
        if (Math.abs((p.x - s.ax) * lx + (p.z - s.az) * lz) > s.w / 2 + 1 || (p.x - s.ax) * s.dx + (p.z - s.az) * s.dz < 0 || (p.x - s.ax) * s.dx + (p.z - s.az) * s.dz > s.len) continue;
        for (let q = 0; q < R.int(3, 7); q++) {
          const toSide = R.chance(0.5) ? 1 : -1, d = (p.x - s.ax) * s.dx + (p.z - s.az) * s.dz + R.range(-10, 10);
          tubeC(v3(p.x, p.h - 0.8 - R() * 2, p.z), v3(s.ax + s.dx * d + lx * toSide * half, R.range(3.9, 8.5), s.az + s.dz * d + lz * toSide * half), R.range(0.3, 1.2), R.chance(0.2) ? 0.04 : 0.013);
        }
        // the messy junction: a black knot of loops and boxes near the top
        for (let k = 0; k < 4; k++) {
          M4.compose(V.set(p.x + R.range(-0.25, 0.25), p.h - 1.4 - R() * 1.2, p.z + R.range(-0.25, 0.25)), Q.setFromEuler(EUL.set(R.range(0, 3), R.range(0, 3), R.range(0, 3))), S3.setScalar(R.range(0.7, 1.5)));
          B.wire.add(LT, M4, bundleCol);
        }
        box(B.metal, p.x, p.h - 3.4, p.z, 0.32, 0.5, 0.32, C('#4a4c4e'));
      }
    }
    for (const f of faces) {
      at((f.ax + f.bx) / 2, (f.az + f.bz) / 2);
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az);
      // cable runs along the wall just above the shop signs and under the roof, pinned every few metres
      for (const y of [GROUND_H + 0.12]) {
        if (y > f.h - 0.5 || !R.chance(0.6)) continue;
        for (let t = 0; t < L - 0.5; t += 7) { const t1 = Math.min(L, t + 7); for (let q = 0; q < R.int(1, 2); q++) tubeC(facePt(f, t / L, y - q * 0.07, 0.15 + q * 0.03), facePt(f, t1 / L, y - q * 0.07, 0.15 + q * 0.03), R.range(0.04, 0.18), 0.011); }
      }
      // drops down the wall to a cluster of meter boxes
      for (let t = R.range(1, 4); t < L - 1; t += R.range(5, 11)) {
        const top = R.range(GROUND_H + 1.5, f.h), u = t / L, cnt = R.int(1, 4);
        for (let q = 0; q < cnt; q++) tubeC(facePt(f, u + q * 0.04 / L, top, 0.14), facePt(f, u + q * 0.04 / L, GROUND_H - 0.05, 0.14), 0.02, 0.01);
        const mb = facePt(f, u, GROUND_H - 0.45, 0.2), along = Math.abs(f.nx) > 0.5;
        for (let q = 0; q < R.int(1, 4); q++) box(B.tank, mb.x + (along ? 0 : (q - 1) * 0.3), mb.y - (q % 2) * 0.05, mb.z + (along ? (q - 1) * 0.3 : 0), along ? 0.14 : 0.26, 0.36, along ? 0.26 : 0.14, C(R.pick(['#8a8c86', '#c9c6b8', '#5d6b5a', '#2f3133'])));
      }
    }
    // 2. blade signboards sticking out over the lane on iron brackets
    for (const f of faces) {
      at((f.ax + f.bx) / 2, (f.az + f.bz) / 2);
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az);
      for (let t = R.range(1, 6); t < L - 0.8; t += R.range(6, 14)) {
        if (!R.chance(0.6) || f.h < GROUND_H + 3) continue;
        const u = t / L, y = GROUND_H + R.range(0.6, 2.4), hh = R.range(1.2, 2.2), out = R.range(0.25, 0.45), wdt = 0.55;
        const p0 = facePt(f, u, y, out), p1 = facePt(f, u, y, out + wdt);
        const cell = R.int(0, SIGN_COLS * (SIGN_ROWS - 2) - 1);
        const cu = (cell % SIGN_COLS) / SIGN_COLS, cv = 1 - (Math.floor(cell / SIGN_COLS) + 1) / SIGN_ROWS;
        const tx = (f.bx - f.ax) / L, tz = (f.bz - f.az) / L; // the board faces along the street
        for (const sg of [1, -1]) wall(B.sign, p0.x + tx * 0.02 * sg, p0.z + tz * 0.02 * sg, p1.x + tx * 0.02 * sg, p1.z + tz * 0.02 * sg, y, y + hh, tx * sg, tz * sg, cu, cu + 1 / SIGN_COLS, cv, cv + 1 / SIGN_ROWS, C('#ffffff'));
        box(B.metal, (p0.x + p1.x) / 2 - f.nx * wdt * 0.5 + f.nx * wdt * 0.5, y + hh + 0.05, (p0.z + p1.z) / 2, Math.abs(f.nx) * (out + wdt) + Math.abs(f.nz) * 0.06 + 0.02, 0.05, Math.abs(f.nz) * (out + wdt) + Math.abs(f.nx) * 0.06 + 0.02, C('#262626'));
      }
    }
    // 3. rooftops: pigeon lofts, TV dishes, bamboo poles with flags, potted plants
    const potCol = C('#9a5233'), leaf = ['#3f6e2e', '#567d34', '#2e5a2a', '#6f8f3a'];
    for (const r of roofs) {
      at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
      const W = r.x1 - r.x0, D = r.z1 - r.z0, rx = () => r.x0 + R.range(1, Math.max(1.2, W - 1)), rz = () => r.z0 + R.range(1, Math.max(1.2, D - 1)), y = r.H + 0.02;
      if (R.chance(0.22)) { // kobutor ghor: a wooden pigeon loft on legs, birds on its roof
        const x = rx(), z = rz(), wood = C(R.pick(['#5a3b22', '#3d4a5a', '#6b2a22']));
        for (const [ox, oz] of [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]]) box(B.deco, x + ox, y + 0.6, z + oz, 0.08, 1.2, 0.08, wood);
        box(B.deco, x, y + 1.85, z, 1.6, 1.3, 1.2, wood);
        for (let k = 0; k < 3; k++) box(B.tank, x - 0.5 + k * 0.5, y + 1.75, z + 0.61, 0.3, 0.3, 0.02, C('#111111')); // doors
        box(B.deco, x, y + 2.6, z, 1.9, 0.08, 1.5, C('#7a6a55'));
        for (let k = 0; k < R.int(3, 8); k++) box(B.tank, x + R.range(-0.8, 0.8), y + 2.72, z + R.range(-0.6, 0.6), 0.12, 0.12, 0.2, C(R.pick(['#9ea3aa', '#d8d8d4', '#6e737a'])), R.range(0, 3));
        for (let k = 0; k < 3; k++) box(B.metal, x + 1.2, y + 1.2 + k * 0.7, z, 0.04, 0.04, 1.4, C('#3b2a1a')); // perches
      }
      for (let k = 0; k < R.int(0, 2); k++) { // dish antenna
        const x = rx(), z = rz();
        box(B.metal, x, y + 0.6, z, 0.05, 1.2, 0.05, C('#444'));
        M4.compose(V.set(x, y + 1.25, z), Q.setFromEuler(EUL.set(R.range(-1.1, -0.7), R.range(0, 6.28), 0)), S3.set(0.38, 0.12, 0.38));
        B.white.add(LD, M4, C('#d6d3cc'));
      }
      if (R.chance(0.3)) { // bamboo pole with a flag or a kite caught on it
        const x = rx(), z = rz(), h = R.range(3, 5);
        box(B.deco, x, y + h / 2, z, 0.06, h, 0.06, C('#b89a5a'));
        const fc = C(R.pick(['#c0392b', '#2d8a4e', '#e6c229', '#1f5fa8', '#e0752b']));
        box(B.cloth, x + 0.35, y + h - 0.3, z, 0.7, 0.45, 0.01, fc);
      }
      for (let k = 0; k < R.int(0, 5); k++) { // potted plants along the roof edge
        const e = R.int(0, 3), t = R.range(0.1, 0.9);
        const x = e === 0 ? r.x0 + 0.4 : e === 1 ? r.x1 - 0.4 : r.x0 + W * t, z = e === 2 ? r.z0 + 0.4 : e === 3 ? r.z1 - 0.4 : r.z0 + D * t;
        box(B.deco, x, y + 1.25, z, 0.32, 0.3, 0.32, potCol);
        M4.compose(V.set(x, y + 1.6, z), Q.identity(), S3.setScalar(R.range(0.28, 0.5)));
        B.tank.add(LD, M4, C(R.pick(leaf)));
      }
    }
    // 4. bamboo scaffolding on some facades under repair
    for (const f of faces) {
      if (!R.chance(0.07)) continue;
      at((f.ax + f.bx) / 2, (f.az + f.bz) / 2);
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az), bam = C('#a68a52'), top = f.h + 0.8;
      for (let t = 0.3; t < L; t += 1.8) { const p = facePt(f, t / L, 0, 0.9); box(B.deco, p.x, GROUND_H + (top - GROUND_H) / 2, p.z, 0.07, top - GROUND_H, 0.07, bam, 0, R.range(-0.03, 0.03), R.range(-0.03, 0.03)); }
      for (let y = GROUND_H + 0.5; y < top; y += 1.6) {
        const a = facePt(f, 0.02, y, 0.95), b = facePt(f, 0.98, y, 0.95);
        box(B.deco, (a.x + b.x) / 2, y, (a.z + b.z) / 2, Math.abs(f.nz) * L * 0.96 + 0.07, 0.06, Math.abs(f.nx) * L * 0.96 + 0.07, bam);
      }
      if (R.chance(0.6)) { const a = facePt(f, 0.5, (GROUND_H + top) / 2, 1.0); box(B.cloth, a.x, a.y, a.z, Math.abs(f.nz) * L * 0.7 + 0.02, top - GROUND_H - 1, Math.abs(f.nx) * L * 0.7 + 0.02, C(R.pick(['#2d6e8a', '#3a7a3a', '#8a8a86']))); }
    }
    // 5. by the shop fronts: clay pots, gas cylinders, sacks, crates of produce, vendors' umbrellas
    for (const f of faces) {
      at((f.ax + f.bx) / 2, (f.az + f.bz) / 2);
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az);
      for (let t = R.range(0.5, 4); t < L - 0.5; t += R.range(4, 9)) {
        const p = facePt(f, t / L, 0, R.range(0.35, 0.6)), kind = R.int(0, 4);
        if (kind === 0) { // stacked kolshi, the round clay water pots
          for (let k = 0; k < R.int(2, 5); k++) { M4.compose(V.set(p.x + R.range(-0.3, 0.3), 0.22 + (k > 2 ? 0.36 : 0), p.z + R.range(-0.3, 0.3)), Q.identity(), S3.set(0.22, 0.24, 0.22)); B.deco.add(LD, M4, C('#a85a32')); M4.compose(V.set(V.x, V.y, V.z), Q.setFromEuler(EUL.set(Math.PI, 0, 0)), S3.set(0.22, 0.2, 0.22)); B.deco.add(LD, M4, C('#9a5030')); }
        } else if (kind === 1) { // LPG cylinders
          for (let k = 0; k < R.int(1, 4); k++) { M4.compose(V.set(p.x + (k - 1) * 0.34 * Math.abs(f.nz), 0.38, p.z + (k - 1) * 0.34 * Math.abs(f.nx)), Q.identity(), S3.set(0.3, 0.75, 0.3)); B.tank.add(LC, M4, C(R.pick(['#1f6e3a', '#b8322a', '#2f5a8a']))); }
        } else if (kind === 2) { // jute sacks
          for (let k = 0; k < R.int(2, 6); k++) box(B.cloth, p.x + R.range(-0.4, 0.4), 0.22 + (k > 3 ? 0.38 : 0), p.z + R.range(-0.4, 0.4), 0.55, 0.4, 0.38, C(R.pick(['#c4a46a', '#b0915a', '#d8c08a'])), R.range(0, 3));
        } else if (kind === 3) { // a low crate of fruit or vegetables
          box(B.deco, p.x, 0.25, p.z, 0.8, 0.5, 0.6, C('#7a5a34'));
          for (let k = 0; k < 5; k++) { M4.compose(V.set(p.x + R.range(-0.3, 0.3), 0.55, p.z + R.range(-0.2, 0.2)), Q.identity(), S3.setScalar(0.12)); B.tank.add(LS, M4, C(R.pick(['#e0a020', '#3f8a2a', '#c0392b', '#e6c229']))); }
        } else if (R.chance(0.5)) { // a vendor's big umbrella
          const q = facePt(f, t / L, 0, 1.6);
          box(B.metal, q.x, 1.2, q.z, 0.05, 2.4, 0.05, C('#333'));
          M4.compose(V.set(q.x, 2.35, q.z), Q.identity(), S3.set(1.2, 0.45, 1.2)); B.cloth.add(LD, M4, C(R.pick(['#1f5fa8', '#c0392b', '#e6c229', '#2d8a4e'])));
        }
      }
    }
    // 6. tomtom: horse carriages waiting by the kerb, the old Dhaka cab
    let carriages = 0;
    for (const s of segments) {
      if (carriages >= 10 || !R.chance(0.16)) continue;
      at((s.ax + s.bx) / 2, (s.az + s.bz) / 2);
      const lx = s.dz, lz = -s.dx, side = R.chance(0.5) ? 1 : -1, d = R.range(0.25, 0.75) * s.len;
      const cx = s.ax + s.dx * d + lx * side * (s.w / 2 - 1.3), cz = s.az + s.dz * d + lz * side * (s.w / 2 - 1.3), h = Math.atan2(s.dx, s.dz);
      const P = (fx, y, sx) => [cx + s.dx * fx + lx * sx, y, cz + s.dz * fx + lz * sx];
      const body = C(R.pick(['#7a1e22', '#1f3a6a', '#2b5a3a'])), gold = C('#d4a62a'), horse = C(R.pick(['#efe9dc', '#6b4a2e', '#d9d2c4']));
      const bx = (fx, y, sx, w, hh, l, col, ry = 0) => { const p = P(fx, y, sx); box(B.tank, p[0], p[1], p[2], w, hh, l, col, h + ry); };
      bx(-0.6, 1.3, 0, 1.5, 0.9, 2.0, body); bx(-0.6, 1.78, 0, 1.56, 0.06, 2.06, gold);
      { const p = P(-0.6, 1.85, 0); M4.compose(V.set(...p), Q.setFromEuler(EUL.set(0, h, 0)), S3.set(0.8, 0.7, 1.05)); B.tank.add(LD, M4, body); }
      for (const sx of [-0.85, 0.85]) { const p = P(-0.9, 0.75, sx); M4.compose(V.set(...p), Q.setFromEuler(EUL.set(0, h + Math.PI / 2, 0)), S3.setScalar(2.0)); B.metal.add(T.coilGeo, M4, gold); }
      for (const sx of [-0.45, 0.45]) bx(1.4, 0.95, sx, 0.06, 0.06, 2.2, C('#3b2a1a'));
      bx(2.4, 1.25, 0, 0.5, 0.6, 1.3, horse); bx(3.1, 1.7, 0, 0.26, 0.7, 0.3, horse); bx(3.25, 1.98, 0, 0.22, 0.24, 0.5, horse);
      for (const [fx, sx] of [[1.95, -0.16], [1.95, 0.16], [2.85, -0.16], [2.85, 0.16]]) bx(fx, 0.48, sx, 0.1, 0.95, 0.1, horse);
      bx(2.4, 1.3, 0, 0.56, 0.12, 0.6, C('#b8322a')); // saddle cloth
      world.add({ x: cx + s.dx * 0.9, z: cz + s.dz * 0.9, hw: 0.85, hl: 2.6, h, kind: 'building' });
      carriages++;
    }
    // 7. washing everywhere: lines across the lanes, lines along the walls by the windows, saris, and roof lines
    const hang = (a, b, sag, n, big = false) => {
      tubeC(a, b, sag, 0.008);
      const L = a.distanceTo(b) || 1;
      for (let k = 1; k < n; k++) {
        if (!R.chance(0.75)) continue;
        const t = k / n, sy = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), sari = big && R.chance(0.3);
        clothSpots.push({ x: a.x + (b.x - a.x) * t, y: sy, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, hue: R.int(0, 360), w: sari ? R.range(0.9, 1.2) : R.range(0.45, 0.75), h: sari ? R.range(1.6, 2.4) : R.range(0.55, 1.0), kind: R.int(0, 3) });
      }
    };
    for (const s of segments) {
      at((s.ax + s.bx) / 2, (s.az + s.bz) / 2);
      const lx = s.dz, lz = -s.dx, half = s.w / 2 + 0.1;
      for (let k = 0; k < R.int(0, 2); k++) {
        const d = R.range(0.15, 0.85) * s.len, y = R.range(4.6, 9), dd = R.range(-2, 2);
        hang(v3(s.ax + s.dx * d + lx * half, y, s.az + s.dz * d + lz * half), v3(s.ax + s.dx * (d + dd) - lx * half, y + R.range(-0.6, 0.6), s.az + s.dz * (d + dd) - lz * half), R.range(0.3, 0.7), Math.round(s.w / 1.1), true);
      }
    }
    for (const f of faces) {
      at((f.ax + f.bx) / 2, (f.az + f.bz) / 2);
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az), floors = Math.floor((f.h - GROUND_H) / FLOOR_H);
      for (let fl = 0; fl < floors; fl++) {
        if (!R.chance(0.015)) continue;
        const t0 = R.range(0, 0.5), t1 = Math.min(1, t0 + R.range(2.5, 5) / L), y = GROUND_H + fl * FLOOR_H + 2.5;
        hang(facePt(f, t0, y, 1.0), facePt(f, t1, y, 1.0), 0.12, R.int(3, 6), true);
      }
    }
    for (const r of roofs) {
      if (!R.chance(0.05)) continue;
      at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
      const W = r.x1 - r.x0, D = r.z1 - r.z0, y = r.H + 1.9, alongX = W > D;
      const a = alongX ? v3(r.x0 + 0.8, y, r.z0 + D * R.range(0.3, 0.7)) : v3(r.x0 + W * R.range(0.3, 0.7), y, r.z0 + 0.8);
      const b = alongX ? v3(r.x1 - 0.8, y, a.z) : v3(a.x, y, r.z1 - 0.8);
      for (const q of [a, b]) box(B.deco, q.x, r.H + 1, q.z, 0.06, 2, 0.06, C('#b89a5a'));
      hang(a, b, 0.2, Math.min(8, Math.max(3, Math.round(a.distanceTo(b) / 0.9))), true);
    }
  }

  // ───────── meshes ─────────
  const mk = (b, mat) => { if (b.empty) return null; const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const std = o => new THREE.MeshStandardNodeMaterial({ vertexColors: true, ...o });
  T.facades.forEach((f, k) => mk(buckets.facade[k], std({ map: f.map, normalMap: f.normalMap, roughnessMap: f.roughnessMap, roughness: 1, metalness: 0 })));
  for (const [n, b] of Object.entries(buckets.kit)) mk(b, new THREE.MeshStandardNodeMaterial(KIT.mats[n]));
  mk(buckets.shop, std({ map: T.shops.map, emissiveMap: T.shops.emissiveMap, emissive: new THREE.Color(1, 0.95, 0.85), emissiveIntensity: 2.2, roughness: 0.8 }));
  const signs = mk(buckets.sign, std({ map: T.signs, emissiveMap: T.signs, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.28, roughness: 0.55 }));
  if (signs) signs.castShadow = false;
  mk(buckets.roof, std({ map: T.roofTex, roughness: 0.95 }));
  mk(buckets.trim, std({ map: T.roofTex, roughness: 0.9 }));
  mk(buckets.deco, std({ map: T.roofTex, roughness: 0.85 }));
  mk(buckets.white, std({ roughness: 0.45, metalness: 0 }));
  mk(buckets.metal, std({ roughness: 0.5, metalness: 0.6 }));
  mk(buckets.tank, std({ roughness: 0.4 }));
  const cloth = mk(buckets.cloth, std({ roughness: 0.95, side: THREE.DoubleSide }));
  const wires = mk(buckets.wire, std({ roughness: 0.6 })); if (wires) wires.receiveShadow = false;
  const walk = mk(buckets.walk, std({ map: T.walkTex, roughness: 0.9 })); if (walk) walk.castShadow = false;
  void cloth;

  // ground: one big asphalt plane
  const span = Math.max(xMax - xMin, zMax - zMin) + OUTER * 2 + 40;
  const gg = new THREE.PlaneGeometry(span, span, 1, 1); gg.rotateX(-Math.PI / 2);
  const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * span / 11, uv.getY(i) * span / 11);
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardNodeMaterial({ map: T.asphalt.map, roughnessMap: T.asphalt.roughnessMap, normalMap: T.asphalt.normalMap, roughness: 1, metalness: 0.0 }));
  ground.receiveShadow = true; scene.add(ground);

  // ───────── queries ─────────
  const bounds = { xMin, xMax, zMin, zMax };
  const segIndex = (s, x, z) => { const t = (x - s.ax) * s.dx + (z - s.az) * s.dz; const lx = s.dz, lz = -s.dx; return { t, lat: (x - s.ax) * lx + (z - s.az) * lz }; };
  function nearestSegment(x, z) {
    let best = null, bd = Infinity;
    for (const s of segments) {
      const { t, lat } = segIndex(s, x, z); const tc = Math.max(0, Math.min(s.len, t));
      const d = Math.hypot(t - tc, lat);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function onStreet(x, z, margin = 0) {
    for (let i = 0; i < N; i++) if (Math.abs(x - xs[i]) < wx[i] / 2 - margin && z > zMin && z < zMax) return true;
    for (let j = 0; j < N; j++) if (Math.abs(z - zs[j]) < wz[j] / 2 - margin && x > xMin && x < xMax) return true;
    return false;
  }
  function walkable(x, z) {
    if (onStreet(x, z, 0.4)) return true;
    for (const b of [mb, bz]) if (x > b.x0 + 0.5 && x < b.x1 - 0.5 && z > b.z0 + 0.5 && z < b.z1 - 0.5) return !world.solidAt(x, z, 0.4);
    return false;
  }
  const node = (i, j) => ({ i, j, x: xs[i], z: zs[j] });
  // the clutter cells: same materials as the city's, one mesh per material per cell
  const cmat = {
    deco: std({ map: T.roofTex, roughness: 0.85 }), metal: std({ roughness: 0.5, metalness: 0.6 }), tank: std({ roughness: 0.4 }),
    cloth: std({ roughness: 0.95, side: THREE.DoubleSide }), wire: std({ roughness: 0.6 }), white: std({ roughness: 0.6 }),
    sign: std({ map: T.signs, emissiveMap: T.signs, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.28, roughness: 0.55, side: THREE.DoubleSide }),
  };
  const clutter = [];
  for (const [key, m] of clutterCells) {
    const [i, j] = key.split(',').map(Number), meshes = [];
    for (const [k, b] of Object.entries(m)) { if (b.empty) continue; const me = new THREE.Mesh(b.geometry(), cmat[k] || cmat.deco); me.castShadow = k !== 'wire'; me.receiveShadow = true; scene.add(me); meshes.push(me); }
    clutter.push({ x0: i * 80, z0: j * 80, x1: (i + 1) * 80, z1: (j + 1) * 80, meshes });
  }
  let lod = null;
  if (KIT) {
    const farMat = new THREE.MeshStandardNodeMaterial({ map: KIT.far, vertexColors: true, roughness: 0.95, metalness: 0, alphaTest: 0.5 });
    const far = new Map();
    for (const [cell, b] of farB) { const m = new THREE.Mesh(b.geometry(), farMat); m.receiveShadow = true; scene.add(m); far.set(cell, m); }
    lod = new KitLOD(scene, KIT, kitInst, far, KIT_CELL, 62, clutter);
  }
  const triCount = Object.fromEntries(Object.entries(buckets).filter(([k, b]) => b instanceof Bucket).map(([k, b]) => [k, b.p.length / 9]));
  return { triCount, lod, kitCount: kitInst.length, N, xs, zs, wx, wz, clothSpots, segments, blocks, bounds, propSpawns, peds, poles, shopLights, facadeAnchors, nearestSegment, onStreet, walkable, node, mosqueBlock: mb, bazaarBlock: bz, ground };
}
