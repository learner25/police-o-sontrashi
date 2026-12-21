// extra.js: the street life the police game has, brought to Dhawa. One wind field built from
// simplex noise drives noise-textured dust, floating newspapers, crisp packets and polythene bags,
// and real cloth on the laundry lines. Car windows burst into Voronoi shards. Posters cover the walls.
// Everything here runs on the slowed clock, so it all hangs in the air in slow motion.
import * as THREE from 'three-r187/webgpu';
import { clamp, rng, R } from './util.js';

// ───────── simplex noise, 3D (after Stefan Gustavson's public-domain reference) ─────────
export const SNX = (() => {
  const gr = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  const p = new Uint8Array(256), perm = new Uint8Array(512), r = rng(1337);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const F3 = 1 / 3, G3 = 1 / 6;
  const c = (x, y, z, h) => { let t = 0.6 - x * x - y * y - z * z; if (t < 0) return 0; h = (h % 12) * 3; t *= t; return t * t * (gr[h] * x + gr[h + 1] * y + gr[h + 2] * z); };
  return (x, y, z) => {
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) * G3;
    const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const ii = i & 255, jj = j & 255, kk = k & 255;
    return 32 * (c(x0, y0, z0, perm[ii + perm[jj + perm[kk]]])
      + c(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]])
      + c(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]])
      + c(x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]]));
  };
})();
export const fbm3 = (x, y, z, oct = 3) => { let a = 0, f = 1, s = 0; for (let i = 0; i < oct; i++) { a += SNX(x * f, y * f, z * f) / f; s += 1 / f; f *= 2.03; } return a / s; };

// ───────── the wind: gusts roll downwind across the city, small eddies on top ─────────
export const WIND = { t: 0, dir: new THREE.Vector3(0.78, 0, 0.5).normalize() };
export function gustAt(x, z) { const t = WIND.t, d = WIND.dir; return clamp(0.72 + 1.05 * fbm3(x * 0.032 - t * d.x * 0.22, z * 0.032 - t * d.z * 0.22, t * 0.04, 2), 0.08, 1.8); }
const _wv = new THREE.Vector3();
export function windAt(x, y, z, out = _wv) {
  const g = gustAt(x, z), t = WIND.t * 0.35, d = WIND.dir;
  return out.set(d.x * g * 2.7 + SNX(x * 0.2, y * 0.2 + 11, z * 0.2 + t) * 0.9,
    SNX(x * 0.2 + 31, y * 0.2, z * 0.2 - t) * 0.5 + 0.25 * (g - 0.72),
    d.z * g * 2.7 + SNX(x * 0.2 + 57, y * 0.2 - t, z * 0.2) * 0.9);
}

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
function canvasTex(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const BN = '"Hind Siliguri", "Tiro Bangla", sans-serif', BNF = '"Galada", "Hind Siliguri", sans-serif';

// ───────── Voronoi: half-plane clipping of a rectangle round each seed ─────────
function clipPoly(poly, nx, ny, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = a[0] * nx + a[1] * ny - c, db = b[0] * nx + b[1] * ny - c;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
export function voronoi(pts, x0, y0, x1, y1) {
  const rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return pts.map((p, i) => {
    let poly = rect;
    for (let j = 0; j < pts.length && poly.length > 2; j++) {
      if (j === i) continue; const q = pts[j], nx = q[0] - p[0], ny = q[1] - p[1];
      if (nx * nx + ny * ny < 1e-12) continue;
      poly = clipPoly(poly, nx, ny, nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2);
    }
    return poly;
  });
}

const FLY = {
  paper: { n: 34, th: 0.95, rate: 0.9, rise: 1.5, sink: 0.55, flut: 1.4, drag: 2.2 },
  packet: { n: 22, th: 1.1, rate: 0.6, rise: 1.0, sink: 0.9, flut: 0.9, drag: 1.6 },
  poly: { n: 22, th: 0.8, rate: 1.2, rise: 2.4, sink: 0.25, flut: 1.8, drag: 2.8 },
};

export class Extra {
  constructor(scene, camera, world, city) {
    this.scene = scene; this.camera = camera; this.world = world; this.city = city;
    this.buildDust(); this.buildShards(); this.buildFlyers(); this.buildCloth(); this.buildPosters();
  }

  // ───────── noise dust: ragged, wispy clouds rather than soft round blobs ─────────
  buildDust() {
    const tex = [3.1, 21.7, 40.3].map(seed => canvasTex(112, 112, (g, S) => {
      const im = g.createImageData(S, S), d = im.data;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S - 0.5, v = y / S - 0.5, r = Math.sqrt(u * u + v * v) * 2;
        const n = fbm3(u * 3 + seed, v * 3 - seed, seed * 0.37, 3) * 0.5 + 0.5, w = SNX(u * 9 + seed, v * 9, seed + 5) * 0.5 + 0.5;
        const edge = clamp(1.05 - r * (0.6 + 0.75 * n), 0, 1), a = Math.pow(edge, 1.4) * (0.3 + 0.7 * n) * (0.72 + 0.28 * w);
        const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = clamp(a * 330, 0, 255);
      }
      g.putImageData(im, 0, 0);
    }));
    this.dusts = [];
    for (let i = 0; i < 110; i++) {
      const m = new THREE.SpriteNodeMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(m); s.visible = false; s.vel = new THREE.Vector3(); s.life = 0; s.nid = i * 7.3; this.scene.add(s); this.dusts.push(s);
    }
    this.dustI = 0;
  }
  dust(x, y, z, nx, ny, nz, color = '#b9ab92', size = 1, n = 1) {
    for (let k = 0; k < n; k++) {
      const s = this.dusts[this.dustI++ % this.dusts.length];
      s.position.set(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05);
      s.vel.set(nx, ny, nz).multiplyScalar(R(0.35, 0.9)).add(_t1.set(gauss() * 0.25, R(0.05, 0.25), gauss() * 0.25));
      s.life = s.max = R(2.8, 4.8); s.s0 = R(0.12, 0.24) * size; s.s1 = R(1.1, 2.1) * size;
      s.material.color.set(color).lerp(_c.set(0xffffff), 0.3); s.material.rotation = R(0, 6); s.visible = true;
    }
  }
  updateDust(dt) {
    for (const s of this.dusts) {
      if (!s.visible) continue;
      if ((s.life -= dt) <= 0) { s.visible = false; continue; }
      const u = 1 - s.life / s.max;
      s.position.addScaledVector(s.vel, dt * 2.2); s.vel.multiplyScalar(Math.exp(-dt * 0.5));
      windAt(s.position.x, s.position.y, s.position.z); s.position.addScaledVector(_wv, dt * 0.9 * u);
      s.scale.setScalar((s.s0 + (s.s1 - s.s0) * (1 - Math.pow(1 - u, 3))) * (1 + 0.12 * SNX(s.life * 0.5, s.nid, 0)));
      s.material.opacity = 0.62 * (u < 0.08 ? u / 0.08 : Math.pow(1 - u, 1.25)) * (0.82 + 0.18 * SNX(s.life * 0.8, s.nid, 5));
      s.material.rotation += dt * (0.12 + 0.25 * SNX(s.life * 0.3, s.nid, 9));
    }
  }

  // ───────── glass: a burst pane becomes its own Voronoi cells, flying, then lying in the road ─────────
  buildShards() {
    this.shardMat = new THREE.MeshPhysicalNodeMaterial({ color: 0xbcd6e2, roughness: 0.03, metalness: 0.6, envMapIntensity: 1.4, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
    this.shards = [];
    for (let i = 0; i < 150; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.shardMat); m.visible = false; m.castShadow = true; m.renderOrder = 2; this.scene.add(m); this.shards.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0, rest: false }); }
    this.shardI = 0;
  }
  // pane: a thin box mesh; P: where the bullet struck (world); D: the bullet's direction
  shatter(pane, P, D, carV) {
    pane.updateMatrixWorld(true);
    const g = pane.geometry.parameters, dims = [g.width, g.height, g.depth];
    const thin = dims.indexOf(Math.min(...dims)), axes = [0, 1, 2].filter(a => a !== thin), [au, av] = axes;
    const e = pane.matrixWorld.elements, col = a => new THREE.Vector3(e[a * 4], e[a * 4 + 1], e[a * 4 + 2]).normalize();
    const U = col(au), Vv = col(av), N = col(thin), O = new THREE.Vector3().setFromMatrixPosition(pane.matrixWorld);
    const W = dims[au], H = dims[av], hw = W / 2, hh = H / 2;
    const lx = clamp(_t1.copy(P).sub(O).dot(U), -hw, hw), ly = clamp(_t1.copy(P).sub(O).dot(Vv), -hh, hh);
    const n = clamp(Math.round(W * H * 34), 12, 40), pts = [];
    for (let i = 0; i < n; i++) {
      if (i < n * 0.55) { const a = R(0, 6.283), r = Math.pow(Math.random(), 1.7) * Math.max(W, H) * 0.5; pts.push([clamp(lx + Math.cos(a) * r, -hw, hw), clamp(ly + Math.sin(a) * r, -hh, hh)]); }
      else pts.push([R(-hw, hw), R(-hh, hh)]);
    }
    const cells = voronoi(pts, -hw, -hh, hw, hh);
    if (N.dot(D) > 0) N.negate(); // N now faces the shooter
    _m4.makeBasis(U, Vv, _t2.crossVectors(U, Vv)); _q.setFromRotationMatrix(_m4);
    for (const poly of cells) {
      if (poly.length < 3) continue;
      let cx = 0, cy = 0; for (const q of poly) { cx += q[0]; cy += q[1]; } cx /= poly.length; cy /= poly.length;
      const sh = this.shards[this.shardI++ % this.shards.length];
      sh.m.geometry.dispose();
      sh.m.geometry = new THREE.ShapeGeometry(new THREE.Shape(poly.map(q => new THREE.Vector2(q[0] - cx, q[1] - cy))));
      sh.m.position.copy(O).addScaledVector(U, cx).addScaledVector(Vv, cy); sh.m.quaternion.copy(_q); sh.m.scale.setScalar(1);
      const near = Math.max(0, 1 - Math.hypot(cx - lx, cy - ly) / 1.1);
      sh.v.copy(D).multiplyScalar(R(0.4, 1.4) + near * 2.8).addScaledVector(N, -R(0.1, 0.6)).add(_t1.set(gauss() * 0.5, R(-0.2, 1.0), gauss() * 0.5));
      if (carV) sh.v.add(carV);
      sh.w.set(gauss(), gauss(), gauss()).multiplyScalar(R(2, 7) * (1 + near * 1.5)); sh.life = R(10, 16); sh.rest = false; sh.m.visible = true;
    }
  }
  updateShards(dt) {
    for (const sh of this.shards) {
      if (!sh.m.visible) continue;
      sh.life -= dt; if (sh.life <= 0) { sh.m.visible = false; continue; }
      if (sh.life < 2.5) sh.m.scale.setScalar(sh.life / 2.5);
      if (sh.rest) continue;
      sh.v.y -= 9.8 * dt; sh.m.position.addScaledVector(sh.v, dt);
      const sp = sh.w.length(); if (sp > 1e-3) { _q.setFromAxisAngle(_t1.copy(sh.w).divideScalar(sp), sp * dt); sh.m.quaternion.premultiply(_q); }
      if (sh.m.position.y < 0.012) {
        sh.m.position.y = 0.012;
        if (sh.v.y < -1.2) { sh.v.y *= -0.22; sh.v.x *= 0.5; sh.v.z *= 0.5; sh.w.multiplyScalar(0.5); }
        else { sh.rest = true; _t1.set(0, 0, 1).applyQuaternion(sh.m.quaternion); sh.m.quaternion.premultiply(_q.setFromUnitVectors(_t1, _t1.y >= 0 ? UP : DOWN)); }
      }
    }
  }

  // ───────── litter: newspapers, crisp packets and polythene bags riding the gusts ─────────
  buildFlyers() {
    const news = canvasTex(128, 168, (g, W, H) => {
      g.fillStyle = '#efeadf'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1c1c1c'; g.font = `700 19px ${BN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('দৈনিক খবর', W / 2, 13, W - 12);
      g.fillRect(6, 25, W - 12, 2); g.font = `700 12px ${BN}`; g.fillText('রাজু এখনও পলাতক', W / 2, 38, W - 12);
      g.fillStyle = '#8d8a84'; g.fillRect(8, 48, 54, 40);
      for (let c = 0; c < 3; c++) for (let y = 50 + (c === 0 ? 44 : 0); y < H - 6; y += 5) { g.fillStyle = `rgba(50,50,50,${R(0.35, 0.6)})`; g.fillRect(8 + c * 39, y, R(24, 34), 2); }
    });
    const packet = canvasTex(128, 176, (g, W, H) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(W / 2, 92, 34, 26, 0, 0, 7); g.fill();
      g.fillStyle = '#1a1208'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 25px ${BN}`; g.fillText('মচমচে', W / 2, 44, W - 14); g.font = `700 16px ${BN}`; g.fillText('ঝাল চানাচুর', W / 2, 92, 62);
      g.font = `600 12px ${BN}`; g.fillText('১০ টাকা', W / 2, 138);
    });
    const paperGeo = (() => { const g = new THREE.PlaneGeometry(0.24, 0.32, 6, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.12; p.setZ(i, 0.03 * x * x); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; })();
    const packetGeo = (() => { const g = new THREE.BoxGeometry(0.13, 0.03, 0.19, 4, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const ex = Math.abs(p.getX(i)) / 0.065, ez = Math.abs(p.getZ(i)) / 0.095; p.setY(i, p.getY(i) * (1 - Math.pow(Math.max(ex * 0.7, ez), 4))); } g.computeVertexNormals(); return g; })();
    const polyGeo = (() => { const g = new THREE.IcosahedronGeometry(0.12, 1), p = g.attributes.position, r = rng(77); for (let i = 0; i < p.count; i++) { const k = 0.7 + r() * 0.5; p.setXYZ(i, p.getX(i) * k * 1.1, p.getY(i) * k * 0.55, p.getZ(i) * k * 1.25); } g.computeVertexNormals(); return g; })();
    const kinds = {
      paper: [paperGeo, new THREE.MeshStandardNodeMaterial({ map: news, roughness: 0.9, side: THREE.DoubleSide }), [0xffffff, 0xf1e6c8, 0xdedad0]],
      packet: [packetGeo, new THREE.MeshStandardNodeMaterial({ map: packet, roughness: 0.3, metalness: 0.45 }), [0xe63a26, 0xf2c21c, 0x2c9b46, 0x2f63c8, 0xf07c1c]],
      poly: [polyGeo, new THREE.MeshStandardNodeMaterial({ roughness: 0.35, transparent: true, opacity: 0.82, side: THREE.DoubleSide, flatShading: true }), [0xf4f4f0, 0xe24f8f, 0x3a72d0, 0x1c1c1c, 0x38a050]],
    };
    this.flyers = {};
    for (const t in FLY) {
      const [geo, mat, cols] = kinds[t], im = new THREE.InstancedMesh(geo, mat, FLY[t].n);
      im.frustumCulled = false; im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(im);
      const list = [];
      for (let i = 0; i < FLY[t].n; i++) { list.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), air: false, rest: 0, age: 0, seed: R(0, 100), s: R(0.8, 1.2), on: false }); im.setColorAt(i, _c.setHex(cols[i % cols.length])); im.setMatrixAt(i, ZERO); }
      this.flyers[t] = { im, list, T: FLY[t] };
    }
    this.flyInit = false;
  }
  placeFlyer(f, init) {
    const c = this.camera.position, d0 = WIND.dir;
    for (let k = 0; k < 10; k++) {
      let x, z;
      if (init) { const a = R(0, 6.283), d = 4 + Math.sqrt(Math.random()) * 32; x = c.x + Math.cos(a) * d; z = c.z + Math.sin(a) * d; }
      else { const a = Math.atan2(-d0.z, -d0.x) + R(-1.5, 1.5), d = R(14, 34); x = c.x + Math.cos(a) * d; z = c.z + Math.sin(a) * d; }
      if (this.world.solidAt(x, z, 0.2)) continue;
      f.p.set(x, 0.01, z); f.age = 0; f.rest = R(0, 3); f.on = true;
      if (Math.random() < 0.45) { f.air = true; f.p.y = R(0.4, 5); windAt(x, f.p.y, z, f.v); f.q.random(); }
      else { f.air = false; f.v.set(0, 0, 0); f.q.setFromAxisAngle(UP, R(0, 6.283)); }
      return;
    }
    f.on = false;
  }
  lift(f, up) { if (!f.air) { f.air = true; windAt(f.p.x, 0.3, f.p.z, f.v); f.v.multiplyScalar(0.5); } f.v.y += up; f.p.y = Math.max(f.p.y, 0.06); }
  // a bullet or a smash nearby throws them up
  kick(x, y, z, pw = 1, rad = 1.8) {
    for (const t in this.flyers) for (const f of this.flyers[t].list) {
      if (!f.on) continue; const dx = f.p.x - x, dz = f.p.z - z, d = Math.hypot(dx, f.p.y - y, dz); if (d > rad) continue;
      const k = (1 - d / rad) * clamp(pw, 0.6, 3);
      this.lift(f, R(2, 4) * k); const h = Math.hypot(dx, dz) || 1; f.v.x += dx / h * R(2, 4.5) * k; f.v.z += dz / h * R(2, 4.5) * k;
    }
  }
  updateFlyers(dt, cars) {
    if (dt <= 0) return;
    const c = this.camera.position;
    for (const t in this.flyers) {
      const F = this.flyers[t], T = F.T, im = F.im;
      for (let i = 0; i < F.list.length; i++) {
        const f = F.list[i];
        const dx = f.p.x - c.x, dz = f.p.z - c.z;
        if (!this.flyInit || !f.on || dx * dx + dz * dz > 38 * 38) { this.placeFlyer(f, !this.flyInit); if (!f.on) { im.setMatrixAt(i, ZERO); continue; } }
        const g = gustAt(f.p.x, f.p.z) + SNX(f.p.x * 0.6, f.p.z * 0.6, WIND.t * 0.9 + f.seed) * 0.28;
        // a car going past at speed sucks them up into its wake
        for (const car of cars) {
          const ax = f.p.x - car.x, az = f.p.z - car.z, d2 = ax * ax + az * az;
          if (d2 < 9 && car.speed > 6 && f.p.y < 2) { const d = Math.sqrt(d2) + 0.2; if (!f.air) this.lift(f, R(1, 2.5) * car.speed / 15); f.v.x += (car.vx * 0.5 + ax / d * 2) * dt * 4; f.v.z += (car.vz * 0.5 + az / d * 2) * dt * 4; f.v.y += car.speed * 0.25 * dt * 4; }
        }
        if (!f.air) {
          f.rest -= dt;
          if (f.rest <= 0 && g > T.th && Math.random() < (g - T.th) * T.rate * dt * 6) this.lift(f, R(1, 2.4) * (g - T.th + 0.6));
          else if (g > T.th * 0.8) {
            const s = (g - T.th * 0.8) * 1.5 * dt, ox = f.p.x, oz = f.p.z; f.p.x += WIND.dir.x * s; f.p.z += WIND.dir.z * s;
            if (this.world.solidAt(f.p.x, f.p.z, 0.05)) { f.p.x = ox; f.p.z = oz; }
            _q.setFromAxisAngle(UP, s * (f.seed > 50 ? 3 : -3)); f.q.premultiply(_q);
          }
          _t1.set(0, 1, 0).applyQuaternion(f.q); if (_t1.y < 0.995) { _q.setFromUnitVectors(_t1, UP); _q.slerp(_qi, Math.exp(-dt * 7)); f.q.premultiply(_q); }
          f.p.y = 0.01;
        } else {
          f.age += dt;
          windAt(f.p.x, f.p.y, f.p.z, _t2);
          _t2.y += T.rise * Math.max(0, g - 0.8) - T.sink + SNX(f.age * 1.9, f.seed, 3) * T.flut;
          f.v.lerp(_t2, 1 - Math.exp(-dt * T.drag)); f.v.y -= 2.2 * dt;
          const ox = f.p.x, oz = f.p.z; f.p.addScaledVector(f.v, dt);
          if (this.world.solidAt(f.p.x, f.p.z, 0.05)) { f.p.x = ox; f.p.z = oz; f.v.x *= -0.3; f.v.z *= -0.3; f.v.y += 0.4; }
          _t1.set(SNX(f.age, f.seed, 1), SNX(f.seed, f.age, 2), SNX(f.age, 3, f.seed)).normalize();
          _q.setFromAxisAngle(_t1, dt * (2 + f.v.length() * 1.6)); f.q.premultiply(_q);
          if (f.p.y > 9) f.v.y = Math.min(f.v.y, 0);
          if (f.p.y <= 0.01) { f.p.y = 0.01; if (f.v.y < -0.3 || g < T.th) { f.air = false; f.rest = R(1, 4); f.v.set(0, 0, 0); } }
        }
        _m4.compose(f.p, f.q, _t1.setScalar(f.s)); im.setMatrixAt(i, _m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    this.flyInit = true;
  }

  // ───────── the washing on the lines: Verlet cloth, pegged at the top corners ─────────
  buildCloth() {
    const spots = this.city.clothSpots || [];
    const tex = canvasTex(256, 64, (g, W, H) => {
      // four fabrics side by side: plain, striped, checked, printed
      const q = W / 4;
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 8) g.fillRect(q, y, q, 3);
      for (let y = 0; y < H; y += 10) for (let x = 0; x < q; x += 10) if (((x + y) / 10) % 2) g.fillRect(2 * q + x, y, 10, 10);
      g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(3 * q + R(4, q - 4), R(4, H - 4), R(2, 4), 0, 7); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, H - 6, W, 3);
    });
    const C = 4, Rr = 5; // columns and rows of particles per cloth
    this.cloths = [];
    const pos = [], uv = [], colr = [], idx = [];
    for (const sp of spots) {
      const base = pos.length / 3, cl = { sp, base, C, Rr, p: [], o: [], pin: [], rest: [], seed: R(0, 100) };
      _c.setHSL(sp.hue / 360, 0.6, 0.5);
      for (let r = 0; r < Rr; r++) for (let c = 0; c < C; c++) {
        const u = c / (C - 1), v = r / (Rr - 1);
        const x = sp.x + sp.dx * (u - 0.5) * sp.w, y = sp.y - v * sp.h, z = sp.z + sp.dz * (u - 0.5) * sp.w;
        cl.p.push(new THREE.Vector3(x, y, z)); cl.o.push(new THREE.Vector3(x, y, z));
        cl.pin.push(r === 0 && (c === 0 || c === C - 1));
        pos.push(x, y, z); uv.push((sp.kind + 0.06 + u * 0.88) / 4, 1 - v); colr.push(_c.r, _c.g, _c.b);
      }
      for (let r = 0; r < Rr - 1; r++) for (let c = 0; c < C - 1; c++) { const a = base + r * C + c; idx.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
      cl.dx = sp.w / (C - 1); cl.dy = sp.h / (Rr - 1);
      this.cloths.push(cl);
    }
    if (!this.cloths.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    this.clothMesh = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: tex, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    this.clothMesh.castShadow = true; this.clothMesh.frustumCulled = false;
    this.scene.add(this.clothMesh);
    this.clothN = 0;
  }
  // a bullet through the washing shoves it
  pushCloth(x, y, z, dx, dy, dz, k = 1) {
    for (const cl of this.cloths || []) {
      if (Math.abs(cl.sp.x - x) > 1.5 || Math.abs(cl.sp.z - z) > 1.5) continue;
      for (let i = 0; i < cl.p.length; i++) { if (cl.pin[i]) continue; const p = cl.p[i], d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < 0.6) { const s = (1 - d / 0.6) * 0.12 * k; p.x += dx * s; p.y += dy * s; p.z += dz * s; } }
    }
  }
  // a bullet's path through the washing: every piece it passes close to is shoved along
  clothRay(o, d, len) {
    for (const cl of this.cloths || []) {
      const sp = cl.sp, rx = sp.x - o.x, ry = sp.y - cl.sp.h * 0.5 - o.y, rz = sp.z - o.z, t = rx * d.x + ry * d.y + rz * d.z;
      if (t < 0 || t > len) continue;
      const qx = o.x + d.x * t, qy = o.y + d.y * t, qz = o.z + d.z * t;
      if (Math.hypot(sp.x - qx, sp.y - sp.h * 0.5 - qy, sp.z - qz) < 0.9) this.pushCloth(qx, qy, qz, d.x, d.y, d.z, 4);
    }
  }
  updateCloth(dt, cars) {
    if (!this.clothMesh || dt <= 0) return;
    const c = this.camera.position, pa = this.clothMesh.geometry.attributes.position, arr = pa.array, h = Math.min(dt, 1 / 30), h2 = h * h;
    let moved = false;
    for (const cl of this.cloths) {
      const sx = cl.sp.x - c.x, sz = cl.sp.z - c.z;
      if (sx * sx + sz * sz > 60 * 60) continue;
      moved = true;
      const C = cl.C, g = gustAt(cl.sp.x, cl.sp.z);
      for (let i = 0; i < cl.p.length; i++) {
        if (cl.pin[i]) continue;
        const p = cl.p[i], o = cl.o[i];
        windAt(p.x, p.y, p.z, _t2); const fl = 1 + SNX(WIND.t * 1.7 + cl.seed, i * 0.37, 0) * 0.8;
        let ax = _t2.x * 3.2 * fl * g, ay = -9.8 + _t2.y * 2, az = _t2.z * 3.2 * fl * g;
        for (const car of cars) { const ddx = p.x - car.x, ddz = p.z - car.z, d2 = ddx * ddx + ddz * ddz; if (d2 < 36 && p.y < 7.5) { const s = car.speed * 0.9 * (1 - d2 / 36); ax += car.vx * 0.2 * s / (car.speed + 1) + ddx * s * 0.3; az += car.vz * 0.2 * s / (car.speed + 1) + ddz * s * 0.3; ay += s * 0.4; } }
        const vx = (p.x - o.x) * 0.985, vy = (p.y - o.y) * 0.985, vz = (p.z - o.z) * 0.985;
        o.copy(p); p.x += vx + ax * h2; p.y += vy + ay * h2; p.z += vz + az * h2;
      }
      for (let it = 0; it < 3; it++) {
        for (let r = 0; r < cl.Rr; r++) for (let cc = 0; cc < C; cc++) {
          const i = r * C + cc;
          if (cc < C - 1) link(cl, i, i + 1, cl.dx);
          if (r < cl.Rr - 1) link(cl, i, i + C, cl.dy);
          if (cc < C - 1 && r < cl.Rr - 1) link(cl, i, i + C + 1, Math.hypot(cl.dx, cl.dy));
        }
      }
      for (let i = 0; i < cl.p.length; i++) { const p = cl.p[i], j = (cl.base + i) * 3; arr[j] = p.x; arr[j + 1] = p.y; arr[j + 2] = p.z; }
    }
    if (moved) { pa.needsUpdate = true; if ((this.clothN = (this.clothN + 1) % 4) === 0) this.clothMesh.geometry.computeVertexNormals(); }
  }

  // ───────── posters pasted over the walls: elections, films, tuition, and Raju's wanted notice ─────────
  buildPosters() {
    const CW = 256, CH = 340, COLS = 4, ROWS = 2;
    const designs = [
      (g, W, H) => { g.fillStyle = '#efe2c0'; g.fillRect(0, 0, W, H); g.fillStyle = '#b3171d'; g.font = `700 44px ${BNF}`; g.textAlign = 'center'; g.fillText('ধরিয়ে দিন', W / 2, 54);
        g.fillStyle = '#4a3b2a'; g.fillRect(48, 74, W - 96, 150); g.fillStyle = '#8a6a4c'; g.beginPath(); g.ellipse(W / 2, 140, 44, 54, 0, 0, 7); g.fill();
        g.fillStyle = '#141414'; g.beginPath(); g.moveTo(W / 2 - 46, 168); g.quadraticCurveTo(W / 2, 150, W / 2 + 46, 168); g.quadraticCurveTo(W / 2, 160, W / 2 - 46, 168); g.fill(); g.fillRect(W / 2 - 40, 98, 80, 18);
        g.fillStyle = '#1b1b1b'; g.font = `700 30px ${BN}`; g.fillText('মোচওয়ালা রাজু', W / 2, 262); g.font = `600 20px ${BN}`; g.fillText('পুরস্কার ৫,০০,০০০ টাকা', W / 2, 296); g.font = `500 15px ${BN}`; g.fillText('খবর দিন: নিকটস্থ থানায়', W / 2, 324); },
      (g, W, H) => { g.fillStyle = '#1d6b3a'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.font = `700 34px ${BN}`; g.textAlign = 'center'; g.fillText('ভোট দিন', W / 2, 52);
        g.fillStyle = '#f4d03f'; g.beginPath(); g.arc(W / 2, 150, 70, 0, 7); g.fill(); g.fillStyle = '#1d6b3a'; g.font = `700 64px ${BN}`; g.font = `700 34px ${BN}`; g.fillText('সাইকেল', W / 2, 162, 120);
        g.fillStyle = '#ffffff'; g.font = `700 26px ${BN}`; g.fillText('মার্কায়', W / 2, 262); g.font = `600 18px ${BN}`; g.fillText('ওয়ার্ড কমিশনার পদপ্রার্থী', W / 2, 300); },
      (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b0b0b'); gr.addColorStop(1, '#c0392b'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = '#f9e79f'; g.font = `400 56px ${BNF}`; g.textAlign = 'center'; g.fillText('ঢাকার বাঘ', W / 2, 220); g.font = `600 18px ${BN}`; g.fillStyle = '#ffffff'; g.fillText('শুক্রবার থেকে সব হলে', W / 2, 270);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.moveTo(60, 160); g.lineTo(128, 50); g.lineTo(196, 160); g.fill(); },
      (g, W, H) => { g.fillStyle = '#fdfefe'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a5276'; g.font = `700 30px ${BN}`; g.textAlign = 'center'; g.fillText('টিউশনি', W / 2, 60); g.font = `600 22px ${BN}`; g.fillStyle = '#222';
        ['গণিত ও ইংরেজি', 'ষষ্ঠ থেকে দশম শ্রেণি', 'বাসায় গিয়ে পড়ানো হয়'].forEach((t, i) => g.fillText(t, W / 2, 120 + i * 40)); g.fillStyle = '#1a5276'; g.font = `700 22px ${BN}`; g.fillText('মোবাইল: ০১৭১১-xxxxxx', W / 2, 290); },
      (g, W, H) => { g.fillStyle = '#f39c12'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1b1b'; g.font = `700 32px ${BN}`; g.textAlign = 'center'; g.fillText('ক্রিকেট টুর্নামেন্ট', W / 2, 70, W - 20);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, 160, 50, 0, 7); g.fill(); g.strokeStyle = '#c0392b'; g.lineWidth = 4; g.beginPath(); g.arc(W / 2 - 60, 160, 64, -0.6, 0.6); g.stroke(); g.beginPath(); g.arc(W / 2 + 60, 160, 64, Math.PI - 0.6, Math.PI + 0.6); g.stroke();
        g.fillStyle = '#1b1b1b'; g.font = `600 22px ${BN}`; g.fillText('মহল্লা কাপ ২০২৬', W / 2, 260); g.fillText('প্রথম পুরস্কার: একটি ছাগল', W / 2, 296, W - 20); },
      (g, W, H) => { g.fillStyle = '#e8f8f5'; g.fillRect(0, 0, W, H); g.fillStyle = '#922b21'; g.font = `700 40px ${BN}`; g.textAlign = 'center'; g.fillText('জরুরি বিক্রয়', W / 2, 70);
        g.fillStyle = '#222'; g.font = `600 22px ${BN}`; ['পুরাতন রিকশা', 'ভালো কন্ডিশন', 'দাম আলোচনা সাপেক্ষে'].forEach((t, i) => g.fillText(t, W / 2, 140 + i * 40)); },
      (g, W, H) => { g.fillStyle = '#5b2c6f'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7dc6f'; g.font = `700 30px ${BN}`; g.textAlign = 'center'; g.fillText('ওয়াজ মাহফিল', W / 2, 80);
        g.fillStyle = '#fff'; g.font = `600 22px ${BN}`; g.fillText('আগামী বৃহস্পতিবার', W / 2, 150); g.fillText('বাদ এশা', W / 2, 190); g.fillText('মহল্লা মসজিদ প্রাঙ্গণে', W / 2, 230); },
      (g, W, H) => { g.fillStyle = '#efe2c0'; g.fillRect(0, 0, W, H); g.fillStyle = '#b3171d'; g.font = `700 36px ${BNF}`; g.textAlign = 'center'; g.fillText('সাবধান!', W / 2, 70);
        g.fillStyle = '#1b1b1b'; g.font = `700 24px ${BN}`; g.fillText('এই এলাকায়', W / 2, 140); g.fillText('মোচওয়ালা রাজুর', W / 2, 180); g.fillText('দল দেখা গেছে', W / 2, 220); g.font = `500 16px ${BN}`; g.fillText('ঢাকা মহানগর পুলিশ', W / 2, 300); },
    ];
    const tex = canvasTex(CW * COLS, CH * ROWS, (g) => {
      designs.forEach((d, i) => {
        const ox = (i % COLS) * CW, oy = Math.floor(i / COLS) * CH;
        g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); d(g, CW, CH);
        // sun-faded, rain-streaked, torn at the edges
        g.fillStyle = 'rgba(240,230,200,.16)'; g.fillRect(0, 0, CW, CH);
        for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(60,45,25,${R(0.04, 0.12)})`; g.fillRect(R(0, CW), 0, R(1, 4), CH); }
        g.globalCompositeOperation = 'destination-out';
        for (let k = 0; k < 9; k++) { g.beginPath(); const ex = Math.random() < 0.5 ? (Math.random() < 0.5 ? 0 : CW) : R(0, CW), ey = ex === 0 || ex === CW ? R(0, CH) : (Math.random() < 0.5 ? 0 : CH); g.arc(ex, ey, R(6, 26), 0, 7); g.fill(); }
        g.restore();
      });
    });
    const pos = [], uv = [], nor = [], r = rng(4242);
    const add = (x, y, z, ux, uz, nx, nz, w, h, cell, rot) => {
      const cu = (cell % COLS) / COLS, cv = 1 - (Math.floor(cell / COLS) + 1) / ROWS, du = 1 / COLS, dv = 1 / ROWS;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const corner = (a, b) => { const lx = a * w / 2, ly = b * h / 2, rx = lx * cr - ly * sr, ry = lx * sr + ly * cr; return [x + ux * rx, y + ry, z + uz * rx]; };
      const P = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], U = [[cu, cv], [cu + du, cv], [cu + du, cv + dv], [cu, cv + dv]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); uv.push(...U[k]); nor.push(nx, 0, nz); }
    };
    for (const f of this.city.facadeAnchors || []) {
      const L = Math.hypot(f.bx - f.ax, f.bz - f.az); if (L < 3) continue;
      const ux = (f.bx - f.ax) / L, uz = (f.bz - f.az) / L;
      // the street side of the wall: check there is open ground in front of it
      const mx = (f.ax + f.bx) / 2 + f.nx * 1.5, mz = (f.az + f.bz) / 2 + f.nz * 1.5;
      if (this.world.solidAt(mx, mz, 0.2)) continue;
      for (let t = 1.2; t < L - 1; t += r.range(1.2, 4)) {
        if (!r.chance(0.8)) continue;
        const cell = r.chance(0.2) ? (r.chance(0.5) ? 0 : 7) : r.int(1, 6);
        const n = r.chance(0.35) ? r.int(2, 4) : 1, w = r.range(0.48, 0.62), h = w * CH / CW;
        const y0 = r.range(1.45, 2.3);
        for (let k = 0; k < n; k++) { // fly-posting: the same sheet pasted in a row
          const tt = t + k * (w + 0.04); if (tt > L - 0.6) break;
          add(f.ax + ux * tt + f.nx * (0.04 + k * 0.001), y0 + r.range(-0.05, 0.05), f.az + uz * tt + f.nz * (0.04 + k * 0.001), ux, uz, f.nx, f.nz, w, h, cell, r.range(-0.05, 0.05));
        }
        t += n * (w + 0.04);
      }
    }
    // and on the electric poles, small handbills pasted all round, one over another
    for (const p of this.city.poles || []) {
      for (let k = 0; k < r.int(1, 5); k++) {
        const face = r.int(0, 3), nx = [1, -1, 0, 0][face], nz = [0, 0, 1, -1][face], w = r.range(0.24, 0.3);
        add(p.x + nx * (0.142 + k * 0.001), r.range(1.3, 3.2), p.z + nz * (0.142 + k * 0.001), nz !== 0 ? 1 : 0, nx !== 0 ? 1 : 0, nx, nz, w, w * CH / CW, r.chance(0.2) ? (r.chance(0.5) ? 0 : 7) : r.int(1, 6), r.range(-0.08, 0.08));
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    this.posters = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.85, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.posters.receiveShadow = true; this.posterCount = pos.length / 18;
    this.scene.add(this.posters);
  }

  update(sdt, rdt, cars) {
    WIND.t += sdt;
    this.updateDust(sdt); this.updateShards(sdt); this.updateFlyers(sdt, cars); this.updateCloth(sdt, cars);
  }
  clear() {
    for (const s of this.dusts) s.visible = false;
    for (const sh of this.shards) sh.m.visible = false;
    this.flyInit = false;
  }
}
function link(cl, a, b, rest) {
  const p = cl.p[a], q = cl.p[b], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const diff = (d - rest) / d, pa = cl.pin[a], pb = cl.pin[b];
  if (pa && pb) return;
  const ka = pa ? 0 : pb ? 1 : 0.5, kb = pb ? 0 : pa ? 1 : 0.5;
  p.x += dx * diff * ka; p.y += dy * diff * ka; p.z += dz * diff * ka;
  q.x -= dx * diff * kb; q.y -= dy * diff * kb; q.z -= dz * diff * kb;
}
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
