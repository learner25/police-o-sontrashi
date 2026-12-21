// 2D rigid-body physics on the ground plane (x, z) plus a tyre model for cars.
// Heading h: forward = (sin h, cos h), left = (cos h, -sin h). Positive yaw rate turns left.
import { clamp } from './util.js';

// Oriented box vs oriented box (separating axis test).
// Returns null or { nx, nz, depth, px, pz } with the normal pointing from b to a.
const ax = new Float64Array(8);
export function obbHit(a, b) {
  const sa = Math.sin(a.h), ca = Math.cos(a.h), sb = Math.sin(b.h), cb = Math.cos(b.h);
  ax[0] = sa; ax[1] = ca; ax[2] = ca; ax[3] = -sa; ax[4] = sb; ax[5] = cb; ax[6] = cb; ax[7] = -sb;
  const dx = a.x - b.x, dz = a.z - b.z;
  let best = Infinity, bnx = 0, bnz = 0;
  for (let i = 0; i < 8; i += 2) {
    const nx = ax[i], nz = ax[i + 1];
    const ra = a.hl * Math.abs(sa * nx + ca * nz) + a.hw * Math.abs(ca * nx - sa * nz);
    const rb = b.hl * Math.abs(sb * nx + cb * nz) + b.hw * Math.abs(cb * nx - sb * nz);
    const d = dx * nx + dz * nz, o = ra + rb - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; bnx = d < 0 ? -nx : nx; bnz = d < 0 ? -nz : nz; }
  }
  // contact point: average of corners of one box inside the other
  let px = 0, pz = 0, n = 0;
  const inside = (p, q, sq, cq, x, z) => {
    const lx = x - q.x, lz = z - q.z;
    return Math.abs(lx * sq + lz * cq) <= q.hl + 0.02 && Math.abs(lx * cq - lz * sq) <= q.hw + 0.02;
  };
  for (const [p, q, sp, cp, sq, cq] of [[a, b, sa, ca, sb, cb], [b, a, sb, cb, sa, ca]]) {
    for (let k = 0; k < 4; k++) {
      const f = k & 1 ? 1 : -1, l = k & 2 ? 1 : -1;
      const x = p.x + sp * p.hl * f + cp * p.hw * l, z = p.z + cp * p.hl * f - sp * p.hw * l;
      if (inside(p, q, sq, cq, x, z)) { px += x; pz += z; n++; }
    }
    if (n) break;
  }
  if (!n) { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; n = 1; }
  return { nx: bnx, nz: bnz, depth: best, px: px / n, pz: pz / n };
}

// impulse response between two bodies (b may be static: invM = invI = 0)
export function resolve(a, b, hit, e = 0.25, mu = 0.35) {
  const { nx, nz, px, pz } = hit;
  const rax = px - a.x, raz = pz - a.z, rbx = px - b.x, rbz = pz - b.z;
  // point velocity v + w × r with w along +y: (w*rz, -w*rx)
  const vax = a.vx + a.w * raz, vaz = a.vz - a.w * rax;
  const vbx = (b.vx || 0) + (b.w || 0) * rbz, vbz = (b.vz || 0) - (b.w || 0) * rbx;
  const rvx = vax - vbx, rvz = vaz - vbz, vn = rvx * nx + rvz * nz;
  // positional correction
  const tot = a.invM + b.invM || 1;
  const corr = Math.max(hit.depth - 0.005, 0) / tot;
  a.x += nx * corr * a.invM; a.z += nz * corr * a.invM;
  if (b.invM) { b.x -= nx * corr * b.invM; b.z -= nz * corr * b.invM; }
  if (vn >= 0) return 0;
  const cra = raz * nx - rax * nz, crb = rbz * nx - rbx * nz; // (r × n)_y
  const k = a.invM + b.invM + cra * cra * a.invI + crb * crb * b.invI;
  const j = -(1 + e) * vn / k;
  apply(a, nx * j, nz * j, rax, raz); apply(b, -nx * j, -nz * j, rbx, rbz);
  // friction along the tangent
  let tx = rvx - vn * nx, tz = rvz - vn * nz; const tl = Math.hypot(tx, tz);
  if (tl > 1e-4) {
    tx /= tl; tz /= tl;
    const cta = raz * tx - rax * tz, ctb = rbz * tx - rbx * tz;
    const kt = a.invM + b.invM + cta * cta * a.invI + ctb * ctb * b.invI;
    const jt = clamp(-tl / kt, -mu * j, mu * j);
    apply(a, tx * jt, tz * jt, rax, raz); apply(b, -tx * jt, -tz * jt, rbx, rbz);
  }
  return j;
}
function apply(o, jx, jz, rx, rz) {
  if (!o.invM) return;
  o.vx += jx * o.invM; o.vz += jz * o.invM; o.w += (rz * jx - rx * jz) * o.invI;
}

// Static boxes in a uniform grid hash for fast queries
export class StaticWorld {
  constructor(cell = 16) { this.cell = cell; this.map = new Map(); this.list = []; }
  key(i, j) { return i * 73856093 ^ j * 19349663; }
  add(box) {
    box.invM = 0; box.invI = 0; box.vx = 0; box.vz = 0; box.w = 0; box.h = box.h || 0;
    const ext = Math.hypot(box.hw, box.hl), c = this.cell;
    for (let i = Math.floor((box.x - ext) / c); i <= Math.floor((box.x + ext) / c); i++)
      for (let j = Math.floor((box.z - ext) / c); j <= Math.floor((box.z + ext) / c); j++) {
        const k = this.key(i, j); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(box);
      }
    this.list.push(box); return box;
  }
  query(x, z, rad, out = []) {
    out.length = 0; const c = this.cell; this.stamp = (this.stamp || 0) + 1;
    for (let i = Math.floor((x - rad) / c); i <= Math.floor((x + rad) / c); i++)
      for (let j = Math.floor((z - rad) / c); j <= Math.floor((z + rad) / c); j++) {
        const a = this.map.get(this.key(i, j)); if (!a) continue;
        for (const b of a) if (b._s !== this.stamp) { b._s = this.stamp; out.push(b); }
      }
    return out;
  }
  // is a point inside any solid box (with margin)?
  solidAt(x, z, m = 0) {
    for (const b of this.query(x, z, 2 + m, this._q || (this._q = []))) {
      const lx = x - b.x, lz = z - b.z, s = Math.sin(b.h), c = Math.cos(b.h);
      if (Math.abs(lx * s + lz * c) < b.hl + m && Math.abs(lx * c - lz * s) < b.hw + m) return b;
    }
    return null;
  }
  // first hit of a ray (2D) against boxes, returns distance or Infinity
  ray(x, z, dx, dz, maxD) {
    let best = maxD;
    const steps = Math.ceil(maxD / 1.5);
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * maxD;
      if (t > best) break;
      if (this.solidAt(x + dx * t, z + dz * t)) { best = t; break; }
    }
    return best;
  }
}

// ───────── car with a bicycle tyre model ─────────
export const CAR_SPECS = {
  police: { mass: 1850, hw: 0.95, hl: 2.6, A: 1.35, B: 1.65, cgH: 0.62, engine: 12500, vmax: 43, brake: 17000, Cf: 98000, Cr: 112000, mu: 1.18, steerMax: 0.62 },
  // police motorbike with two officers aboard: light, quick, leans into the turns
  bike: { mass: 420, hw: 0.42, hl: 1.08, A: 0.7, B: 0.72, cgH: 0.65, engine: 3300, vmax: 40, brake: 3900, Cf: 22200, Cr: 25400, mu: 1.15, steerMax: 0.55, cd: 0.095, rr: 12.5, latD: 27, bike: true },
  suspect: { mass: 1650, hw: 0.92, hl: 2.35, A: 1.25, B: 1.45, cgH: 0.75, engine: 10500, vmax: 34, brake: 15000, Cf: 90000, Cr: 104000, mu: 1.1, steerMax: 0.6 },
};

export class Car {
  constructor(spec, x, z, h) {
    this.setSpec(spec);
    this.x = x; this.z = z; this.h = h; this.vx = 0; this.vz = 0; this.w = 0;
    this.steer = 0; this.input = { throttle: 0, brake: 0, reverse: 0, steer: 0, handbrake: 0 };
    this.u = 0; this.v = 0; this.speed = 0; this.accLong = 0; this.accLat = 0;
    this.slip = 0; this.wheelSpin = 0; this.health = 1;
    this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0; this.bump = 0; this.bumpV = 0;
    this.y = 0; this.vy = 0; this.landed = 0; // height off the road (the motorbike can jump)
  }
  get airborne() { return this.y > 0.01 || this.vy > 0; }
  // a hop: only the motorbike, only from the ground and when rolling
  jump(power = 1) {
    if (!this.bike || this.airborne || this.speed < 2.5) return false;
    this.vy = 6.2 * power; this.pitchV -= 2.2; this.bumpV -= 1.5; return true;
  }
  // swap the vehicle under the same physics body (the car or the motorbike)
  setSpec(spec) {
    this.cd = 0.42; this.rr = 55; this.latD = 120; this.bike = false;
    Object.assign(this, spec); this.spec = spec;
    this.L = this.A + this.B;
    this.invM = 1 / this.mass;
    this.invI = 1 / (this.mass * (4 * this.hl * this.hl + 4 * this.hw * this.hw) / 12 * 1.1);
  }
  step(dt) {
    const s = Math.sin(this.h), c = Math.cos(this.h), inp = this.input;
    const fx = s, fz = c, lx = c, lz = -s;
    const u = this.vx * fx + this.vz * fz, v = this.vx * lx + this.vz * lz;
    const spd = Math.hypot(u, v);
    // steering: rate limited, less lock at speed
    const lock = this.steerMax / (1 + Math.abs(u) * 0.05);
    const target = clamp(inp.steer, -1, 1) * lock;
    this.steer += clamp(target - this.steer, -3.2 * dt, 3.2 * dt);
    const du = Math.max(Math.abs(u), 3);
    const sgn = u < -0.3 ? -1 : 1;
    const aF = Math.atan2(v + this.w * this.A, du) - this.steer * sgn;
    const aR = Math.atan2(v - this.w * this.B, du);
    const W = this.mass * 9.81, shift = this.mass * this.accLong * this.cgH / this.L;
    const NF = Math.max(W * this.B / this.L - shift, W * 0.15), NR = Math.max(W * this.A / this.L + shift, W * 0.15);
    const hb = inp.handbrake ? 0.42 : 1;
    const air = this.airborne;
    let FyF = air ? 0 : clamp(-this.Cf * aF, -this.mu * NF, this.mu * NF);
    let FyR = air ? 0 : clamp(-this.Cr * aR * hb, -this.mu * NR * hb, this.mu * NR * hb);
    // longitudinal forces
    let F = 0;
    if (inp.throttle > 0 && u > -1) F += inp.throttle * this.engine * this.health * Math.max(0, 1 - Math.pow(Math.max(0, u) / this.vmax, 1.7));
    if (inp.reverse > 0) {
      if (u > 1) F -= inp.reverse * this.brake;
      else F -= inp.reverse * this.engine * 0.55 * Math.max(0, 1 - Math.max(0, -u) / 12);
    }
    if (inp.brake > 0) F -= Math.sign(u) * inp.brake * this.brake;
    if (inp.handbrake) F -= Math.sign(u) * this.brake * 0.35;
    if (inp.throttle > 0 && u < -1) F += inp.throttle * this.brake; // throttle while rolling back brakes
    if (air) F = 0; // no grip in the air: it keeps the speed it took off with
    F -= this.cd * u * Math.abs(u) + (air ? 0 : this.rr * u);
    // rear traction circle: wheelspin / lockup steals lateral grip
    const rearLong = Math.abs(F) * this.A / this.L;
    const cap = this.mu * NR * hb;
    if (rearLong > cap * 0.5) FyR *= Math.sqrt(Math.max(0.15, 1 - Math.pow(rearLong / (cap * 1.6), 2)));
    const cs = Math.cos(this.steer);
    const Fy = FyF * cs + FyR - (air ? 0 : this.latD * v);
    const torque = this.A * FyF * cs - this.B * FyR;
    this.vx += (fx * F + lx * Fy) * this.invM * dt;
    this.vz += (fz * F + lz * Fy) * this.invM * dt;
    this.w += torque * this.invI * dt;
    // standing still: kill creep so the car does not wobble
    const noDrive = !inp.throttle && !inp.reverse;
    if (spd < 0.6 && noDrive) { this.vx *= 0.85; this.vz *= 0.85; this.w *= 0.85; }
    if (Math.abs(u) < 0.25 && !inp.throttle && !inp.reverse && (inp.brake || inp.handbrake)) { this.vx *= 0.6; this.vz *= 0.6; }
    this.w *= 1 - Math.min(1, 0.6 * dt);
    this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.w * dt;
    if (air) {
      this.vy -= 9.81 * 1.3 * dt; this.y += this.vy * dt;
      if (this.y <= 0) { // touchdown: the forks and shocks take it
        this.landed = -this.vy; this.y = 0; this.vy = 0;
        this.pitchV += 1.2 + this.landed * 0.12; this.bumpV -= this.landed * 0.35;
      }
    }
    this.u = u; this.v = v; this.speed = spd;
    this.accLong = F * this.invM; this.accLat = Fy * this.invM;
    this.slip = Math.max(Math.abs(aR) * (spd > 4 ? 1 : 0), inp.handbrake && spd > 4 ? 0.5 : 0, Math.abs(FyR) >= cap * 0.98 && spd > 6 ? 0.4 : 0);
    this.wheelSpin += u * dt / 0.36;
    // body motion: springs driven by accelerations (pitch on throttle/brake, roll in turns)
    const kp = 60, cp = 9;
    this.pitchV += ((air ? -this.vy * 0.035 : -this.accLong * 0.0055) - this.pitch) * kp * dt - this.pitchV * cp * dt; this.pitch += this.pitchV * dt;
    // a car rolls out of the turn on its springs; a motorbike leans into it
    const rollT = this.bike ? clamp(-Math.atan(this.accLat / 9.81) * Math.min(1, spd / 6), -0.7, 0.7) : this.accLat * 0.007;
    this.rollV += (rollT - this.roll) * (this.bike ? 30 : kp) * dt - this.rollV * cp * dt; this.roll += this.rollV * dt;
    this.bumpV += (-this.bump) * 120 * dt - this.bumpV * 10 * dt; this.bump += this.bumpV * dt;
  }
  kick(p, r) { this.pitchV += p; this.rollV += r; this.bumpV += Math.abs(p) * 0.5; }
}
