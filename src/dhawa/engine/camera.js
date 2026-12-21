// The camera director, the heart of the game. Three modes share one rig and the switch between
// them is never a cut: the lens glides from one to the other.
//  • Single take – the default. One unbroken "runner" shot, as if a camera operator were
//                  sprinting and riding alongside the chase. It keeps moving around the car:
//                  behind, low on the bumper, tracking along the doors, running ahead and
//                  looking back, rising above the wires, even pushing in through the windscreen
//                  into the officer's eyes and back out again. What the chase does decides
//                  where it drifts next (a slide, the suspect close, a near miss, a junction).
//  • First person – the officer's eyes in a right-hand-drive cab: head sways with g-forces,
//                  glances into corners and toward the suspect, aims out of the window.
//  • Chase cam   – a cinematic third-person spring arm that lags behind the car's velocity.
// Events never cut either: near misses slow time and swing the lens, crashes whip it toward
// the hit, the arrest glides into a slow orbit.
import * as THREE from 'three-r187/webgpu';
import { clamp, damp, dampAngle, wrapAngle, noise1, R, smooth } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);
const V6 = new THREE.Vector3(), V7 = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), V5 = new THREE.Vector3(), V3b = new THREE.Vector3();
const M = new THREE.Matrix4(), QR = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1);
export const MODES = ['oner', 'pov', 'chase'];
export const MODE_NAMES = { oner: 'এক টানা শট', pov: 'নিজের চোখে', chase: 'পেছন থেকে' };

// Stations of the single take. `a` is the camera's angle around the car measured from the
// direction of travel (0 = ahead, π = behind, +π/2 = the car's left). Every number is a target
// that the rig eases toward, so moving between stations is always one continuous move.
const STATIONS = {
  behind:   { a: Math.PI,        dist: 6.6, h: 2.0,  fov: 68, lead: 0.3, w: 3, label: 'পেছনে' },
  quarter:  { a: Math.PI - 0.75, dist: 5.4, h: 1.35, fov: 64, lead: 0.25, w: 3, sided: true, label: 'পেছনের কোণে' },
  track:    { a: Math.PI / 2,    dist: 4.7, h: 1.0,  fov: 58, lead: 0.15, w: 3, sided: true, slide: true, label: 'পাশাপাশি' },
  bumper:   { a: Math.PI,        dist: 3.5, h: 0.72, fov: 84, lead: 0.5, w: 2, label: 'নিচু থেকে' },
  ahead:    { a: 0.32,           dist: 8.5, h: 2.5,  fov: 60, lead: 0, w: 2, sided: true, lookCar: 1, needsRoom: true, label: 'সামনে সামনে' },
  rise:     { a: Math.PI - 0.35, dist: 10,  h: 9.5,  fov: 56, lead: 0.4, w: 1.5, sided: true, label: 'ওপরে উঠে' },
  cabin:    { a: Math.PI,        dist: 1.2, h: 1.6,  fov: 74, lead: 0.3, w: 1.6, cab: 1, label: 'গাড়ির ভেতরে' },
  shoulder: { a: Math.PI - 0.32, dist: 5.2, h: 2.3,  fov: 62, lead: 0.2, w: 0, sided: true, sus: 0.5, label: 'কাছে আসছে' },
  slide:    { a: Math.PI - 1.05, dist: 5.6, h: 1.25, fov: 66, lead: 0.1, w: 0, sided: true, label: 'পাশ কেটে' },
};

export class CameraDirector {
  constructor(camera, world) {
    this.cam = camera; this.world = world; this.mode = 'oner';
    this.pos = new THREE.Vector3(0, 5, -10); this.look = new THREE.Vector3(); this.fov = 70; this.roll = 0;
    this.yaw = 0; this.yawOff = 0; this.pitchOff = 0; this.mouseT = 9;
    this.head = new THREE.Vector3(); this.headV = new THREE.Vector3();
    this.trauma = 0; this.t = 0; this.punch = 0;
    this.slowT = 0; this.slowScale = 1; this.timeScale = 1; this.worldSlowT = 0; this.carScale = 1;
    this.override = null; this.glide = 0; this.whip = null; this.bt = null;
    this.cooldown = { near: 0, impact: 0, bullet: 0, shot: 0 };
    this.label = ''; this.snap = true;
    // single-take state: current (eased) rig values and the station they ease toward
    this.one = { a: Math.PI, dist: 7, h: 2.2, fov: 68, lead: 0.3, lookCar: 0, sus: 0, cab: 0, travel: 0, side: 1, slideK: 0 };
    this.beat = { st: 'behind', t: 0, dur: 4, side: 1, forced: null };
    this.aimRel = 0.3; this.aimPitch = 0; this.aimK = 0; this.wasAiming = false; this.aimYaw = 0;
  }
  // Switching modes glides instead of jumping, so even a button press stays one shot.
  setMode(m) { if (m === this.mode) return; this.mode = m; this.yawOff = 0; this.pitchOff = 0; this.glide = 1.1; if (m === 'oner') this.pickBeat(null, true); }
  // aiming: the officer leans out of the passenger window and the lens sits over their shoulder.
  // aimRel is the aim's yaw relative to the car; the right side is closed (the cab is in the way)
  clampAim(r) {
    r = wrapAngle(r);
    if (this.freeAim) return r; // on the motorbike's pillion you can turn and shoot to either side
    if (r < -0.45 && r > -Math.PI + 0.45) r = r > -Math.PI / 2 ? -0.45 : -Math.PI + 0.45;
    return r;
  }
  mouse(dx, dy, aiming) {
    if (aiming) {
      this.aimRel = this.clampAim(this.aimRel - dx * 0.0016);
      this.aimPitch = clamp(this.aimPitch - dy * 0.0016, -0.45, 0.4);
      this.mouseT = 0; return;
    }
    const k = 0.0024;
    const lim = this.mode === 'pov' ? 2.2 : Math.PI;
    this.yawOff = clamp(this.yawOff - dx * k, -lim, lim);
    this.pitchOff = clamp(this.pitchOff - dy * k, -0.55, 0.6);
    this.mouseT = 0;
  }
  addTrauma(x) { this.trauma = Math.min(1, this.trauma + x); }
  slow(scale, seconds, kind = 'world') { if (kind !== 'shot') this.worldSlowT = Math.max(this.worldSlowT, seconds); if (this.slowT <= 0 || scale < this.slowScale) { this.slowScale = scale; } this.slowT = Math.max(this.slowT, seconds); }

  // ───────── events (none of them cut) ─────────
  nearMiss(x, z, ctx) {
    if (this.cooldown.near > 0) return false;
    this.cooldown.near = 3.2;
    this.slow(0.4, 0.55); this.punch = -7;
    const p = ctx.player, side = Math.sign((x - p.x) * Math.cos(p.h) - (z - p.z) * Math.sin(p.h)) || 1;
    if (this.mode === 'chase') { this.yawOff += side * 0.45; this.mouseT = 0.6; }
    else if (this.mode === 'oner' && this.one.cab < 0.5) this.forceBeat('track', side, 2.6);
    return true;
  }
  impact(x, z, power, ctx) {
    this.addTrauma(clamp(power, 0.15, 0.9));
    if (power < 0.55 || this.cooldown.impact > 0 || this.mode === 'pov' || this.bt) return;
    this.cooldown.impact = 5;
    // whip the lens toward the hit for a beat, in slow motion, then let it settle back
    this.whip = { x, z, t: 0, dur: 1.2 };
    this.slow(0.3, 0.7);
  }
  // bullet time: the world nearly stops while the lens swings round the smash and the debris hangs in the air
  bulletTime(x, y, z, power, ctx, big) {
    if (this.cooldown.bullet > 0 || this.override) return false;
    this.cooldown.bullet = big ? 2.6 : 3.6; this.cooldown.impact = Math.max(this.cooldown.impact, 2);
    const dur = big ? 1.5 : 1.15;
    this.slow(big ? 0.12 : 0.2, dur * 0.8);
    this.addTrauma(clamp(power * 0.5, 0.1, 0.45)); this.punch = -5;
    const side = Math.sign((x - this.pos.x) * (this.look.z - this.pos.z) - (z - this.pos.z) * (this.look.x - this.pos.x)) || 1;
    this.bt = { x, y, z, t: 0, dur, side, arc: big ? 0.75 : 0.5 };
    this.whip = null;
    return true;
  }
  // the police car and the microbus keep full speed unless a non-shot slow motion (a smash, a crash) is running
  get carsFull() { return this.worldSlowT <= 0; }
  // a bullet strike: the world drops into slow motion so the chips hang in the air (never cancels a bigger slow-motion);
  // the two chase cars keep full speed through it
  shotTime(power = 1) {
    if (this.cooldown.shot > 0) return;
    this.cooldown.shot = 0.3;
    this.slow(0.25, 0.375, 'shot'); this.addTrauma(0.05 * power);
  }
  takedown(ctx) {
    this.override = { type: 'orbit', t: 0, dur: 99, a: Math.atan2(this.pos.x - ctx.suspect.x, this.pos.z - ctx.suspect.z) };
    this.slow(0.35, 1.6); this.glide = 1.6;
  }
  // a lens that rides a bullet or a thrown knife; get(pos, look, o) fills in where it is
  follow(get, dur, fov = 48) { this.override = { type: 'follow', t: 0, dur, get, fov }; this.bt = null; this.whip = null; }
  // the kill: a slow circle round the body
  killOrbit(target, dur, a0 = 0, out = null) { this.override = { type: 'kill', t: 0, dur, target, a: a0, out, dir: Math.random() < 0.5 ? -1 : 1 }; this.bt = null; this.whip = null; }
  intro(ctx) { this.override = { type: 'intro', t: 0, dur: 3.6, a: ctx.suspect.h + 2.2 }; this.snap = true; }
  clearOverride() { if (this.override) { this.override = null; this.glide = 1.4; } }
  cut() { this.snap = true; }

  // ───────── per frame ─────────
  update(rdt, ctx) {
    this.t += rdt; this.mouseT += rdt; this.glide = Math.max(0, this.glide - rdt);
    for (const k in this.cooldown) this.cooldown[k] -= rdt;
    this.worldSlowT = Math.max(0, this.worldSlowT - rdt);
    if (this.slowT > 0) { this.slowT -= rdt; this.timeScale = damp(this.timeScale, this.slowScale, 14, rdt); }
    else { this.timeScale = damp(this.timeScale, 1, 6, rdt); this.slowScale = 1; }
    this.carScale = this.carsFull ? damp(this.carScale, 1, 8, rdt) : Math.min(this.carScale, this.timeScale);
    this.trauma = Math.max(0, this.trauma - rdt * 1.3);
    this.punch = damp(this.punch, 0, 5, rdt);
    if (!ctx.aiming && this.mouseT > (this.mode === 'pov' ? 1.0 : 1.6)) { this.yawOff = damp(this.yawOff, 0, 2.5, rdt); this.pitchOff = damp(this.pitchOff, 0, 2.5, rdt); }

    const p = ctx.player, spd = p.speed;
    const pos = V1, look = V2;
    let fov = 70, roll = 0, posK = 9, lookK = 12, rollK = 6, near = 0.12, shake = 0.3;
    const o = this.override;
    if (o) {
      o.t += rdt;
      if (o.t > o.dur) { this.override = null; this.glide = 1.4; return this.update(0, ctx); }
      if (o.type === 'orbit') {
        const s = ctx.suspect; o.a += rdt * 0.35;
        pos.set(s.x + Math.sin(o.a) * 8.5, 2.4 + Math.sin(o.t * 0.4) * 0.6, s.z + Math.cos(o.a) * 8.5);
        look.set((s.x * 2 + p.x) / 3, 1.0, (s.z * 2 + p.z) / 3); fov = 55; posK = 6; lookK = 6;
        this.keepOut(s.x, s.z, pos);
      } else if (o.type === 'follow') {
        o.get(pos, look, o); fov = o.fov || 48; posK = o.posK || 1e6; lookK = o.lookK || 1e6; near = 0.03;
        if (o.roll) roll = o.roll;
      } else if (o.type === 'kill') {
        const T = o.target(V3);
        if (o.out) { // swing slowly round the open side of the van, never through it: a cut, then a 80 degree arc outside
          const O = o.out(V3b), base = Math.atan2(O.x, O.z), a = base + o.dir * (-0.7 + 1.4 * Math.min(1, o.t / o.dur));
          pos.set(T.x + Math.sin(a) * 3.0, T.y + 0.35 + Math.sin(o.t * 0.8) * 0.12, T.z + Math.cos(a) * 3.0);
          posK = o.t < 0.05 ? 1e6 : 12;
        } else { o.a += rdt * 0.5; pos.set(T.x + Math.sin(o.a) * 3.6, T.y + 0.5 + Math.sin(o.t * 0.8) * 0.2, T.z + Math.cos(o.a) * 3.6); posK = 10; }
        look.copy(T); fov = 46; lookK = o.t < 0.05 ? 1e6 : 14;
      } else if (o.type === 'intro') {
        const s = ctx.suspect, k = o.t / o.dur, a = o.a + k * 1.4, r = 6 + k * 5;
        pos.set(s.x + Math.sin(a) * r, 0.7 + k * 2.4, s.z + Math.cos(a) * r);
        look.set(s.x + (p.x - s.x) * k * k, 1.0, s.z + (p.z - s.z) * k * k); fov = 50 + k * 15; posK = 40;
      }
      this.label = '';
      this.apply(pos, look, fov, roll, posK, lookK, rollK, near, rdt, 0.25);
      return;
    }

    if (this.mode === 'pov') {
      this.povRig(rdt, ctx, pos, look);
      fov = ctx.aiming ? 46 : 74 + Math.min(14, spd * 0.32);
      roll = p.roll * 0.7 + clamp(p.accLat * 0.003, -0.04, 0.04);
      posK = 1e6; lookK = 1e6; rollK = 1e6; near = 0.04; shake = 0.05;
      this.label = '';
    } else if (this.mode === 'chase') {
      this.chaseRig(rdt, ctx, pos, look);
      fov = ctx.aiming ? 52 : 66 + Math.min(17, spd * 0.4);
      roll = clamp(-p.w * 0.06 * Math.min(1, spd / 15), -0.08, 0.08);
      posK = 10; lookK = 9; rollK = 4;
      this.label = '';
    } else {
      const r = this.onerRig(rdt, ctx, pos, look);
      fov = r.fov; roll = r.roll; near = r.near; shake = r.shake;
      posK = r.posK; lookK = r.lookK; rollK = 5;
    }
    // aiming out of the window: glide over the officer's shoulder (or into their eyes in first person)
    const p_ = ctx.player;
    if (ctx.aiming && !this.wasAiming) {
      // start aiming where the lens was already looking
      this.aimRel = this.clampAim(Math.atan2(this.look.x - this.pos.x, this.look.z - this.pos.z) - p_.h);
      this.aimPitch = clamp(Math.atan2(this.look.y - this.pos.y, Math.hypot(this.look.x - this.pos.x, this.look.z - this.pos.z)) * 0.5, -0.3, 0.3);
    }
    if (ctx.aiming && ctx.focus && ctx.suspect) this.aimRel = this.clampAim(Math.atan2(ctx.suspect.x - p_.x, ctx.suspect.z - p_.z) - p_.h);
    this.wasAiming = ctx.aiming;
    this.aimK = clamp(this.aimK + (ctx.aiming ? 3.2 : -2.4) * rdt, 0, 1);
    this.aimYaw = p_.h + this.aimRel;
    if (this.aimK > 0.001 && ctx.shoulderW) {
      const s = smooth(this.aimK), y = this.aimYaw, pt = this.aimPitch;
      const dx = Math.sin(y) * Math.cos(pt), dy = Math.sin(pt), dz = Math.cos(y) * Math.cos(pt);
      if (this.mode === 'pov') {
        V6.copy(ctx.headW);
        V7.set(V6.x + dx * 10, V6.y + dy * 10, V6.z + dz * 10);
      } else {
        const S = ctx.shoulderW, side = Math.abs(Math.sin(this.aimRel));
        const back = 2.3 - 0.85 * side, out = 0.55 * (1 - side), up = 0.38 + 0.95 * side;
        const gs = ctx.gunSide || 1;
        V6.set(S.x - dx * back + Math.cos(p_.h) * out * gs, S.y - dy * back + up, S.z - dz * back - Math.sin(p_.h) * out * gs);
        this.keepOut(p_.x, p_.z, V6);
        V7.set(S.x + dx * 25, S.y + 0.15 + dy * 25, S.z + dz * 25);
      }
      pos.lerp(V6, s); look.lerp(V7, s);
      fov += ((this.mode === 'pov' ? 48 : 54) - fov) * s;
      posK = posK + (30 - posK) * s; lookK = lookK + (45 - lookK) * s; roll *= 1 - s * 0.6;
      if (this.mode !== 'pov') near = Math.min(near, 0.08);
    }
    // crash whip: drag the look toward the impact and back, no cut
    if (this.whip && this.mode !== 'pov') {
      const w = this.whip; w.t += rdt;
      const k = Math.sin(Math.PI * clamp(w.t / w.dur, 0, 1));
      look.lerp(V3.set(w.x, 1.0, w.z), 0.55 * k); fov -= 6 * k;
      if (w.t > w.dur) this.whip = null;
    }
    // bullet time: orbit a short arc around the smash and look at it, then hand back to the rig
    if (this.bt) {
      const b = this.bt; b.t += rdt;
      const u = clamp(b.t / b.dur, 0, 1), k = Math.sin(Math.PI * u);
      if (this.mode !== 'pov' && !ctx.aiming) {
        const ox = pos.x - b.x, oz = pos.z - b.z, r = Math.hypot(ox, oz) || 1, rr = Math.min(r, 7.5) / r;
        const a = b.arc * b.side * smooth(u), ca = Math.cos(a), sa = Math.sin(a);
        V6.set(b.x + (ox * ca - oz * sa) * rr, pos.y + 0.6, b.z + (ox * sa + oz * ca) * rr);
        this.keepOut(ctx.player.x, ctx.player.z, V6);
        pos.lerp(V6, k * 0.85);
        posK = Math.max(posK, 9); lookK = Math.max(lookK, 10);
      }
      look.lerp(V7.set(b.x, b.y, b.z), (ctx.aiming ? 0.25 : 0.65) * k); fov -= 10 * k;
      if (b.t > b.dur) { this.bt = null; this.glide = Math.max(this.glide, 0.8); }
    }
    // a glide (mode switch, end of an event) slows the rig down so the lens travels instead of jumping
    if (this.glide > 0) { const g = clamp(this.glide, 0, 1); posK = Math.min(posK, 2.2 + (1 - g) * 8); lookK = Math.min(lookK, 3 + (1 - g) * 8); rollK = Math.min(rollK, 4); }
    this.apply(pos, look, fov + this.punch, roll, posK, lookK, rollK, near, rdt, shake);
  }

  // officer's eye in the cab; writes world-space eye position and look target
  povRig(rdt, ctx, pos, look) {
    const p = ctx.player, spd = p.speed;
    const tx = clamp(-p.accLat * 0.011, -0.13, 0.13), tz = clamp(-p.accLong * 0.008, -0.1, 0.08), ty = p.bump * 0.6;
    this.headV.x += ((tx - this.head.x) * 55 - this.headV.x * 9) * rdt;
    this.headV.y += ((ty - this.head.y) * 80 - this.headV.y * 10) * rdt;
    this.headV.z += ((tz - this.head.z) * 55 - this.headV.z * 9) * rdt;
    this.head.addScaledVector(this.headV, rdt);
    V3.copy(ctx.eye).add(this.head);
    ctx.body.updateMatrixWorld(); pos.copy(V3).applyMatrix4(ctx.body.matrixWorld);
    let yaw = p.h + p.steer * 0.55 + clamp(p.w * 0.18, -0.25, 0.25) + this.yawOff;
    if (ctx.focus && ctx.suspect) yaw = p.h + clamp(wrapAngle(Math.atan2(ctx.suspect.x - p.x, ctx.suspect.z - p.z) - p.h), -1.4, 1.4);
    if (ctx.lookBack) yaw = p.h + Math.PI + 0.15;
    this.yaw = this.snap ? yaw : dampAngle(this.yaw, yaw, ctx.focus || ctx.lookBack ? 9 : 14, rdt);
    const pitch = -0.06 + this.pitchOff - p.pitch * 0.8;
    look.set(pos.x + Math.sin(this.yaw) * Math.cos(pitch) * 10, pos.y + Math.sin(pitch) * 10, pos.z + Math.cos(this.yaw) * Math.cos(pitch) * 10);
    const buzz = 0.0012 * spd;
    pos.x += noise1(this.t * 31) * buzz; pos.y += noise1(this.t * 37 + 9) * buzz;
  }

  chaseRig(rdt, ctx, pos, look) {
    const p = ctx.player, spd = p.speed;
    const vh = spd > 3 ? Math.atan2(p.vx, p.vz) : p.h;
    const travel = p.u < -1 ? p.h : vh;
    let base = travel + wrapAngle(p.h - travel) * 0.35, wS = 0;
    if (ctx.suspect) {
      const s = ctx.suspect, dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz), bear = Math.atan2(dx, dz);
      const off = Math.abs(wrapAngle(bear - base));
      if (ctx.focus) { base = base + wrapAngle(bear - base) * 0.65; wS = 0.55; }
      else if (d < 75 && off < 1.1) wS = 0.25 * (1 - d / 75) * (1 - off / 1.1);
    }
    if (ctx.lookBack) base += Math.PI;
    this.yaw = this.snap ? base : dampAngle(this.yaw, base, 3.2, rdt);
    const yaw = this.yaw + this.yawOff;
    const dist = 6.3 + spd * 0.055 - (ctx.aiming ? 2.2 : 0), height = 1.9 + spd * 0.01, pitch = 0.08 + this.pitchOff;
    pos.set(p.x - Math.sin(yaw) * dist * Math.cos(pitch), height + Math.sin(pitch) * dist, p.z - Math.cos(yaw) * dist * Math.cos(pitch));
    if (ctx.aiming) { pos.x -= Math.cos(yaw) * 0.9; pos.z += Math.sin(yaw) * 0.9; }
    this.keepOut(p.x, p.z, pos);
    look.set(p.x + p.vx * 0.3, 1.2, p.z + p.vz * 0.3);
    if (ctx.aiming) look.set(p.x + Math.sin(yaw) * 20, 1.6 + Math.sin(this.pitchOff) * 20, p.z + Math.cos(yaw) * 20);
    else if (wS > 0) look.lerp(V3.set(ctx.suspect.x, 1.0, ctx.suspect.z), wS);
  }

  // ───────── the single take ─────────
  forceBeat(st, side, dur) { this.beat = { st, t: 0, dur, side, forced: st }; }
  pickBeat(ctx, first) {
    const prev = this.beat.st;
    const opts = Object.entries(STATIONS).filter(([k, s]) => s.w > 0 && k !== prev && !(prev === 'cabin' && k === 'bumper'));
    let tot = opts.reduce((a, [, s]) => a + s.w, 0), r = Math.random() * tot, st = opts[0][0];
    for (const [k, s] of opts) { if ((r -= s.w) < 0) { st = k; break; } }
    if (first) st = 'behind';
    const dur = st === 'cabin' ? R(5, 7.5) : st === 'rise' ? R(3.5, 5) : R(4.5, 8);
    this.beat = { st, t: 0, dur, side: Math.random() < 0.5 ? -1 : 1, forced: null };
  }
  onerRig(rdt, ctx, pos, look) {
    const p = ctx.player, s = ctx.suspect, spd = p.speed, one = this.one, b = this.beat;
    b.t += rdt;
    // what the chase is doing right now can steer the next move
    const slip = Math.abs(p.slip || 0), turning = Math.abs(p.w) > 0.35;
    let dS = 1e9, sAhead = false;
    if (s) { const dx = s.x - p.x, dz = s.z - p.z; dS = Math.hypot(dx, dz); sAhead = Math.abs(wrapAngle(Math.atan2(dx, dz) - p.h)) < 0.9; }
    if (!b.forced || b.t > b.dur) {
      if (slip > 0.3 && spd > 9 && b.st !== 'slide' && b.st !== 'cabin') this.forceBeat('slide', -Math.sign(p.w) || 1, 2.4);
      else if (dS < 20 && sAhead && b.st !== 'shoulder' && b.st !== 'cabin' && spd > 6) this.forceBeat('shoulder', b.side, 3.5);
      else if (b.t > b.dur) this.pickBeat(ctx);
    }
    let st = STATIONS[this.beat.st];
    const side = this.beat.side;
    // stations that need room ahead of the car fall back to tracking in a tight lane
    if (st.needsRoom || this.beat.st === 'track') {
      const fx = Math.sin(one.travel + st.a * side), fz = Math.cos(one.travel + st.a * side);
      if (this.world.ray(p.x, p.z, fx, fz, st.dist + 1) < st.dist * 0.75 && this.beat.st !== 'cabin') st = STATIONS.quarter;
    }
    if (spd < 3 && this.beat.st !== 'cabin') st = STATIONS.behind;
    // player input still shapes the take
    let a = st.a * (st.sided ? side : 1), dist = st.dist + spd * 0.04, h = st.h, fov = st.fov + Math.min(12, spd * 0.28);
    let lead = st.lead, lookCar = st.lookCar || 0, sus = st.sus || 0, cab = st.cab || 0;
    if (ctx.aiming) {
      if (one.cab > 0.5) cab = 1;
      else { a = Math.PI; dist = 4.0; h = 2.1; fov = 52; lead = 0; lookCar = 0; sus = 0; cab = 0; }
    }
    if (ctx.lookBack) { a = 0.12; dist = 6.5; h = 2.2; lookCar = 0; lead = -1.2; cab = 0; fov = 66; }
    if (ctx.focus) sus = Math.max(sus, 0.6);
    if (st.slide) a += Math.sin(clamp(this.beat.t / this.beat.dur, 0, 1) * Math.PI - Math.PI / 2) * 0.55 * side; // dolly slides along the doors

    // ease every rig value; the angle swings around the car so the lens never crosses through it
    const travel = spd > 3 ? (p.u < -1 ? p.h : Math.atan2(p.vx, p.vz)) : p.h;
    one.travel = this.snap ? travel : dampAngle(one.travel, travel + wrapAngle(p.h - travel) * 0.4, 3.5, rdt);
    const kA = 1.3, kD = 1.6;
    one.a = this.snap ? a : dampAngle(one.a, a + this.yawOff, kA, rdt);
    one.dist = this.snap ? dist : damp(one.dist, dist, kD, rdt);
    one.h = this.snap ? h : damp(one.h, h + this.pitchOff * 4, 1.4, rdt);
    one.fov = this.snap ? fov : damp(one.fov, fov, 1.6, rdt);
    one.lead = damp(one.lead, lead, 1.5, rdt); one.lookCar = damp(one.lookCar, lookCar, 1.5, rdt); one.sus = damp(one.sus, sus, 1.8, rdt);
    // the push into the cab and back out runs on its own slower curve
    one.cab = clamp(one.cab + Math.sign(cab - one.cab) * Math.min(Math.abs(cab - one.cab), rdt * 0.75), 0, 1);
    const c = smooth(one.cab);

    // orbit position
    const dir = one.travel + one.a;
    pos.set(p.x + Math.sin(dir) * one.dist, one.h, p.z + Math.cos(dir) * one.dist);
    this.keepOut(p.x, p.z, pos);
    // look: ahead of the car's motion, or back at the car, or toward the suspect
    look.set(p.x + p.vx * one.lead, 1.15, p.z + p.vz * one.lead);
    if (one.lookCar > 0.01) look.lerp(V3.set(p.x, 1.0, p.z), one.lookCar);
    if (s && one.sus > 0.01) look.lerp(V3.set(s.x, 1.0, s.z), one.sus);
    // blend into the officer's eyes: come in low over the boot and through the rear window
    if (c > 0.001) {
      this.povRig(rdt, ctx, V4, V5);
      const k = c * c * (3 - 2 * c);
      pos.lerp(V4, k); look.lerp(V5, Math.min(1, k * 1.2));
    } else this.yaw = p.h;
    const fovOut = one.fov * (1 - c) + (ctx.aiming ? 46 : 74 + Math.min(14, spd * 0.32)) * c;
    const roll = (1 - c) * clamp(-p.w * 0.05 * Math.min(1, spd / 15), -0.07, 0.07) + c * (p.roll * 0.7 + clamp(p.accLat * 0.003, -0.04, 0.04));
    // runner's gait: a handheld bob that fades as the lens rides the car or enters it
    const gait = (1 - c) * (0.05 + Math.min(0.06, spd * 0.002));
    pos.y += Math.sin(this.t * 9.5) * gait * 0.6; pos.x += noise1(this.t * 3.1) * gait; pos.z += noise1(this.t * 2.7 + 5) * gait;
    this.label = c > 0.6 ? STATIONS.cabin.label : st.label;
    return { fov: fovOut, roll, near: 0.12 - 0.08 * c, shake: 0.3 - 0.25 * c, posK: 14 * Math.pow(1e4, c), lookK: 9 * Math.pow(1e4, c) };
  }

  // keep the lens out of the buildings: pull in along the ray from the car and lift a little
  keepOut(cx, cz, pos) {
    const ddx = pos.x - cx, ddz = pos.z - cz, dl = Math.hypot(ddx, ddz) || 1;
    const free = this.world.ray(cx, cz, ddx / dl, ddz / dl, dl + 0.6);
    if (free < dl + 0.6) { const k = Math.max(1.2, free - 0.6) / dl; if (k < 1) { pos.x = cx + ddx * k; pos.z = cz + ddz * k; pos.y += (1 - k) * 2.2; } }
  }

  apply(pos, look, fov, roll, posK, lookK, rollK, near, rdt, shakeAmp) {
    const snap = this.snap; this.snap = false;
    if (snap) { this.pos.copy(pos); this.look.copy(look); this.fov = fov; this.roll = roll; }
    else {
      const a = 1 - Math.exp(-posK * rdt), b = 1 - Math.exp(-lookK * rdt);
      this.pos.lerp(pos, a); this.look.lerp(look, b);
      this.fov = damp(this.fov, fov, 6, rdt); this.roll = damp(this.roll, roll, rollK, rdt);
    }
    if (this.pos.y < 0.3) this.pos.y = 0.3;
    const c = this.cam, tr = this.trauma * this.trauma;
    c.position.copy(this.pos);
    const sx = noise1(this.t * 23) * tr * shakeAmp, sy = noise1(this.t * 27 + 31) * tr * shakeAmp;
    c.position.x += sx; c.position.y += sy;
    M.lookAt(c.position, V3.copy(this.look).add(V4.set(sx * 0.5, sy * 0.5, 0)), UP);
    c.quaternion.setFromRotationMatrix(M);
    QR.setFromAxisAngle(FWD, this.roll + noise1(this.t * 19 + 77) * tr * 0.05);
    c.quaternion.multiply(QR);
    if (Math.abs(c.fov - this.fov) > 0.01 || Math.abs(c.near - near) > 1e-3) { c.fov = this.fov; c.near = near; c.updateProjectionMatrix(); }
  }
}
