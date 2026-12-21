// Street graph and the suspect's driver: route choice at junctions (away from the police),
// pure-pursuit steering, corner speed planning, rubber banding and stuck recovery.
import { clamp, wrapAngle } from './util.js';

export function buildGraph(city) {
  const { N, xs, zs } = city, nodes = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const nb = [];
    if (i > 0) nb.push((i - 1) * N + j); if (i < N - 1) nb.push((i + 1) * N + j);
    if (j > 0) nb.push(i * N + j - 1); if (j < N - 1) nb.push(i * N + j + 1);
    nodes.push({ id: i * N + j, i, j, x: xs[i], z: zs[j], nb });
  }
  const nearest = (x, z) => { let b = nodes[0], bd = Infinity; for (const n of nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
  // street width between two adjacent nodes
  const width = (a, b) => (a.i === b.i ? city.wx[a.i] : city.wz[a.j]);
  return { nodes, nearest, width };
}

export class SuspectAI {
  constructor(car, graph, startA, startB) {
    this.car = car; this.g = graph;
    this.route = [startA, startB]; this.extend(null);
    this.stuckT = 0; this.reverseT = 0; this.t = Math.random() * 10; this.want = 0; this.disabled = false;
  }
  choose(prev, cur, player) {
    const g = this.g, c = g.nodes[cur];
    let best = null, bs = -Infinity;
    const inDir = prev != null ? [c.x - g.nodes[prev].x, c.z - g.nodes[prev].z] : null;
    const il = inDir ? Math.hypot(...inDir) : 1;
    for (const id of c.nb) {
      if (id === prev) continue;
      const n = g.nodes[id];
      const dx = n.x - c.x, dz = n.z - c.z, l = Math.hypot(dx, dz);
      let s = Math.random() * 1.2;
      if (inDir) s += ((dx * inDir[0] + dz * inDir[1]) / (l * il)) * 0.35; // mild preference to carry on straight
      if (player) { const px = c.x - player.x, pz = c.z - player.z, pl = Math.hypot(px, pz) || 1; s += ((dx * px + dz * pz) / (l * pl)) * 0.9; }
      // stay away from the city edge a little
      const edge = Math.min(n.i, n.j, Math.sqrt(g.nodes.length) - 1 - n.i, Math.sqrt(g.nodes.length) - 1 - n.j);
      if (edge === 0) s -= 0.35;
      if (s > bs) { bs = s; best = id; }
    }
    return best ?? prev;
  }
  extend(player) { while (this.route.length < 5) { const r = this.route; r.push(this.choose(r[r.length - 2], r[r.length - 1], player)); } }
  replan(player) {
    const car = this.car, g = this.g;
    const fx = Math.sin(car.h), fz = Math.cos(car.h);
    // nearest node roughly ahead
    let best = null, bd = Infinity;
    for (const n of g.nodes) {
      const dx = n.x - car.x, dz = n.z - car.z, d = Math.hypot(dx, dz);
      const ahead = (dx * fx + dz * fz) / (d || 1);
      const score = d * (ahead > 0.3 ? 1 : 2.5);
      if (score < bd) { bd = score; best = n; }
    }
    const behind = best.nb.reduce((a, id) => { const n = g.nodes[id]; const s = (n.x - car.x) * fx + (n.z - car.z) * fz; return s < a[1] ? [id, s] : a; }, [best.nb[0], Infinity])[0];
    this.route = [behind, best.id]; this.extend(player);
  }
  update(dt, player, distToPlayer) {
    const car = this.car, g = this.g, inp = car.input;
    this.t += dt;
    if (this.disabled) { inp.throttle = 0; inp.reverse = 0; inp.brake = 0.25; inp.handbrake = 0; inp.steer *= 0.98; return; }
    let a = g.nodes[this.route[1]];
    const w0 = g.width(g.nodes[this.route[0]], a);
    if (Math.hypot(a.x - car.x, a.z - car.z) < Math.max(4, w0 * 0.55)) { this.route.shift(); this.extend(player); a = g.nodes[this.route[1]]; }
    // off the route (knocked into another street)? plan again
    const p0 = g.nodes[this.route[0]];
    const sx = a.x - p0.x, sz = a.z - p0.z, sl = Math.hypot(sx, sz) || 1;
    const lat = Math.abs(((car.x - p0.x) * sz - (car.z - p0.z) * sx) / sl);
    if (lat > g.width(p0, a) * 0.5 + 6) this.replan(player);

    // build the polyline ahead and find the pure-pursuit target
    // start the pursuit line from the car's projection onto the current street, so a car pushed
    // wide (or against a wall) is pulled back toward the middle of the lane
    const tP = clamp(((car.x - p0.x) * sx + (car.z - p0.z) * sz) / (sl * sl), 0, 1);
    const pts = [[p0.x + sx * tP, p0.z + sz * tP]];
    for (let k = 1; k < this.route.length; k++) {
      const B = g.nodes[this.route[k]];
      if (k < this.route.length - 1) {
        // swing wide through corners so the van does not clip the inside kerb and poles
        const A = g.nodes[this.route[k - 1]], C = g.nodes[this.route[k + 1]];
        const ix = B.x - A.x, iz = B.z - A.z, il = Math.hypot(ix, iz) || 1, ox = C.x - B.x, oz = C.z - B.z, ol = Math.hypot(ox, oz) || 1;
        const wx = ix / il - ox / ol, wz = iz / il - oz / ol, wl = Math.hypot(wx, wz);
        if (wl > 0.3) { const amt = 0.14 * Math.min(g.width(A, B), g.width(B, C)); pts.push([B.x + wx / wl * amt, B.z + wz / wl * amt]); continue; }
      }
      pts.push([B.x, B.z]);
    }
    const spd = car.speed, Ld = 5 + spd * 0.55;
    let rem = Ld, tx = pts[1][0], tz = pts[1][1];
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], l = Math.hypot(x1 - x0, z1 - z0);
      if (rem <= l) { tx = x0 + (x1 - x0) * rem / l; tz = z0 + (z1 - z0) * rem / l; break; }
      rem -= l; tx = x1; tz = z1;
    }
    // weave a little on long straights for drama
    const wv = Math.sin(this.t * 0.6) * Math.min(1.5, Math.max(0, g.width(p0, a) - 8) * 0.4);
    tx += Math.cos(car.h) * wv; tz -= Math.sin(car.h) * wv;
    const dx = tx - car.x, dz = tz - car.z;
    const fwd = dx * Math.sin(car.h) + dz * Math.cos(car.h), left = dx * Math.cos(car.h) - dz * Math.sin(car.h);
    const alpha = Math.atan2(left, fwd);
    const delta = Math.atan(2 * car.L * Math.sin(alpha) / Ld);
    const lock = car.steerMax / (1 + Math.abs(car.u) * 0.05);
    inp.steer = clamp(delta / lock, -1, 1);

    // speed planning: slow for the next corners
    const dist1 = Math.hypot(a.x - car.x, a.z - car.z);
    let want = car.vmax;
    let acc = dist1;
    for (let k = 1; k < this.route.length - 1; k++) {
      const A = g.nodes[this.route[k - 1]], Bn = g.nodes[this.route[k]], Cn = g.nodes[this.route[k + 1]];
      const turn = Math.abs(wrapAngle(Math.atan2(Cn.x - Bn.x, Cn.z - Bn.z) - Math.atan2(Bn.x - A.x, Bn.z - A.z)));
      const vC = turn > 0.3 ? 6.5 + g.width(Bn, Cn) * 0.3 : car.vmax;
      want = Math.min(want, Math.sqrt(vC * vC + 2 * 6.5 * Math.max(0, acc - 3)));
      acc += Math.hypot(Cn.x - Bn.x, Cn.z - Bn.z);
    }
    // rubber band against the player's distance
    const band = distToPlayer > 100 ? 0.5 : distToPlayer > 70 ? 0.6 : distToPlayer > 40 ? 0.74 : distToPlayer < 14 ? 1.0 : 0.88;
    want *= band * (0.6 + 0.4 * car.health);
    want = Math.min(want, 6 + 30 * Math.max(0, 1 - Math.abs(alpha) / 0.8)); // ease off until it points down the street
    this.want = want;

    // stuck: back out with opposite lock
    if (this.reverseT > 0) {
      this.reverseT -= dt; inp.throttle = 0; inp.brake = 0; inp.reverse = 1; inp.steer = -inp.steer; inp.handbrake = 0;
      if (this.reverseT <= 0) this.replan(player);
      return;
    }
    if (car.speed < 1.5 && want > 4) { this.stuckT += dt; if (this.stuckT > 0.6) { this.stuckT = 0; this.reverseT = 0.9; } } else this.stuckT = Math.max(0, this.stuckT - dt);
    const err = want - car.u;
    inp.throttle = clamp(err * 0.35, 0, 1);
    inp.brake = clamp(-err * 0.18, 0, 1);
    inp.reverse = 0;
    inp.handbrake = Math.abs(alpha) > 0.7 && car.speed > 12 ? 1 : 0;
  }
}

// ───────── the police driver ─────────
// The constable at the wheel follows the microbus through the street graph: a shortest route
// to the street the suspect is on, then the suspect's own route. With a clear line to the van
// it drives straight at it, alternating hard pushes at the rear quarter (a PIT) with short
// breathers. Same pure-pursuit steering, corner speed planning and stuck recovery as the suspect.
function bfs(g, from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, -1]]), q = [from];
  while (q.length) { const c = q.shift(); if (c === to) break; for (const n of g.nodes[c].nb) if (!prev.has(n)) { prev.set(n, c); q.push(n); } }
  if (!prev.has(to)) return [from];
  const path = []; for (let c = to; c !== -1; c = prev.get(c)) path.push(c); return path.reverse();
}
const segLen = (g, path) => { let L = 0; for (let k = 1; k < path.length; k++) { const a = g.nodes[path[k - 1]], b = g.nodes[path[k]]; L += Math.hypot(b.x - a.x, b.z - a.z); } return L; };

export class PoliceAI {
  constructor(car, graph, world, suspectAI, suspect, startA, startB) {
    Object.assign(this, { car, g: graph, world, sAI: suspectAI, sus: suspect });
    this.route = [startA, startB]; this.planT = 0; this.stuckT = 0; this.reverseT = 0;
    this.ram = { phase: 'push', t: 0, side: 1 }; this.fwdT = 0; this.turnSteer = null; this.turn = null; this.direct = false; this.want = 0;
    this.plan();
  }
  plan() {
    const g = this.g, s = this.sAI, car = this.car;
    const tgt = s.route[1], [p0, a] = this.route;
    // carry on to the node ahead, or turn round and go back through the node behind?
    const nA = g.nodes[a], n0 = g.nodes[p0];
    const viaA = bfs(g, a, tgt), viaB = bfs(g, p0, tgt);
    const lA = Math.hypot(nA.x - car.x, nA.z - car.z) + segLen(g, viaA);
    const lB = Math.hypot(n0.x - car.x, n0.z - car.z) + segLen(g, viaB) + 45; // turning round costs time
    let r = lA <= lB ? [p0, ...viaA] : [a, ...viaB];
    // then follow the suspect's own planned route
    for (const id of s.route.slice(2)) if (r[r.length - 1] !== id) r.push(id);
    r = r.filter((id, k) => k === 0 || id !== r[k - 1]);
    // never drive on to a node only to come straight back: turn round here instead
    while (r.length > 3 && r[2] === r[0]) r = [r[1], r[0], ...r.slice(3)];
    while (r.length < 3) { const last = g.nodes[r[r.length - 1]]; r.push(last.nb.find(n => n !== r[r.length - 2]) ?? last.nb[0]); }
    this.route = r.slice(0, 9);
  }
  replanFromPosition() {
    const car = this.car, g = this.g, fx = Math.sin(car.h), fz = Math.cos(car.h);
    let best = null, bd = Infinity;
    for (const n of g.nodes) {
      const dx = n.x - car.x, dz = n.z - car.z, d = Math.hypot(dx, dz);
      const score = d * ((dx * fx + dz * fz) / (d || 1) > 0.3 ? 1 : 2.5);
      if (score < bd) { bd = score; best = n; }
    }
    const behind = best.nb.reduce((acc, id) => { const n = g.nodes[id]; const s = (n.x - car.x) * fx + (n.z - car.z) * fz; return s < acc[1] ? [id, s] : acc; }, [best.nb[0], Infinity])[0];
    this.route = [behind, best.id]; this.plan();
  }
  update(dt, active) {
    const car = this.car, g = this.g, inp = car.input, sus = this.sus;
    if (!active) { inp.throttle = 0; inp.reverse = 0; inp.handbrake = 0; inp.brake = 0.6; inp.steer *= 0.9; return; }
    this.jumpCool = Math.max(0, (this.jumpCool || 0) - dt);
    // hop what blocks the lane, but only on a straight with room to land: no grip and no brakes in the air
    if (car.bike && this.jumpCool <= 0 && !car.airborne && Math.abs(inp.steer) < 0.25 && Math.abs(car.w) < 0.25 && this.reverseT <= 0 && !(this.escT > 0)
      && (this.want ?? 0) >= car.u - 1 && this.lookAhead?.(car)) {
      const land = car.speed * 0.9 + 4;
      if (this.world.ray(car.x, car.z, Math.sin(car.h), Math.cos(car.h), land) >= land - 0.1) { this.wantJump = true; this.jumpCool = 1.5; }
    }
    this.planT -= dt;
    let a = g.nodes[this.route[1]];
    const w0 = g.width(g.nodes[this.route[0]], a);
    if (Math.hypot(a.x - car.x, a.z - car.z) < Math.max(4, w0 * 0.55)) { this.route.shift(); this.planT = 0; }
    if (this.planT <= 0 || this.sAI.route[1] !== this.lastTgt) { this.lastTgt = this.sAI.route[1]; this.planT = 0.5; this.plan(); }
    a = g.nodes[this.route[1]];
    const p0 = g.nodes[this.route[0]];
    const sx = a.x - p0.x, sz = a.z - p0.z, sl = Math.hypot(sx, sz) || 1;
    const lat = Math.abs(((car.x - p0.x) * sz - (car.z - p0.z) * sx) / sl);
    if (lat > g.width(p0, a) * 0.5 + 6) this.replanFromPosition();

    // pursuit line along the route (same corner swing as the suspect)
    const tP = clamp(((car.x - p0.x) * sx + (car.z - p0.z) * sz) / (sl * sl), 0, 1);
    const pts = [[p0.x + sx * tP, p0.z + sz * tP]];
    for (let k = 1; k < this.route.length; k++) {
      const B = g.nodes[this.route[k]];
      if (k < this.route.length - 1) {
        const A = g.nodes[this.route[k - 1]], C = g.nodes[this.route[k + 1]];
        const ix = B.x - A.x, iz = B.z - A.z, il = Math.hypot(ix, iz) || 1, ox = C.x - B.x, oz = C.z - B.z, ol = Math.hypot(ox, oz) || 1;
        const wx = ix / il - ox / ol, wz = iz / il - oz / ol, wl = Math.hypot(wx, wz);
        if (wl > 0.3) { const amt = 0.14 * Math.min(g.width(A, B), g.width(B, C)); pts.push([B.x + wx / wl * amt, B.z + wz / wl * amt]); continue; }
      }
      pts.push([B.x, B.z]);
    }
    const spd = car.speed, Ld = 5 + spd * 0.55;
    let rem = Ld, tx = pts[1][0], tz = pts[1][1];
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], l = Math.hypot(x1 - x0, z1 - z0);
      if (rem <= l) { tx = x0 + (x1 - x0) * rem / l; tz = z0 + (z1 - z0) * rem / l; break; }
      rem -= l; tx = x1; tz = z1;
    }

    // speed planning for the corners on the route
    let want = car.vmax, acc = Math.hypot(a.x - car.x, a.z - car.z);
    for (let k = 1; k < this.route.length - 1; k++) {
      const A = g.nodes[this.route[k - 1]], Bn = g.nodes[this.route[k]], Cn = g.nodes[this.route[k + 1]];
      const turn = Math.abs(wrapAngle(Math.atan2(Cn.x - Bn.x, Cn.z - Bn.z) - Math.atan2(Bn.x - A.x, Bn.z - A.z)));
      const vC = (turn > 2.5 ? 3.5 : turn > 0.3 ? 6.5 + g.width(Bn, Cn) * 0.3 : car.vmax) * (car.bike && turn > 0.3 ? 0.8 : 1);
      want = Math.min(want, Math.sqrt(vC * vC + 2 * 7 * Math.max(0, acc - 3)));
      acc += Math.hypot(Cn.x - Bn.x, Cn.z - Bn.z);
    }

    // a clear line to the microbus: go for it
    const dx = sus.x - car.x, dz = sus.z - car.z, dist = Math.hypot(dx, dz);
    const fx = Math.sin(car.h), fz = Math.cos(car.h);
    const ahead = (dx * fx + dz * fz) / (dist || 1);
    const sameWay = Math.cos(sus.h - car.h) > 0.5 || sus.speed < 3;
    const clear = dist > 0.1 && this.world.ray(car.x, car.z, dx / dist, dz / dist, dist) >= dist - 2.5;
    this.direct = dist < 32 && ahead > 0.6 && sameWay && clear;
    // the microbus has stalled or is wedged somewhere: go straight for it and box it in
    this.susSlowT = sus.speed < 2 ? (this.susSlowT || 0) + dt : 0;
    const cornered = (!this.direct || car.bike) && !this.sAI.disabled && this.susSlowT > 1.5 && dist < 60 && clear;
    const r = this.ram; r.t -= dt;
    if (cornered) {
      tx = sus.x; tz = sus.z;
      want = car.bike ? clamp((dist - 4.5) * 0.8, 0, 14) : clamp((dist - 4) * 0.8, 2.5, 14); // the bike pulls up next to it and waits
    } else if (this.direct) {
      if (r.t <= 0) { r.phase = r.phase === 'push' ? 'hold' : 'push'; r.t = r.phase === 'push' ? 3.5 : 1.6 + Math.random() * 1.6; r.side = Math.random() < 0.5 ? -1 : 1; }
      const sfx = Math.sin(sus.h), sfz = Math.cos(sus.h), slx = Math.cos(sus.h), slz = -Math.sin(sus.h);
      if (this.sAI.disabled) { // pull up alongside for the arrest
        tx = sus.x - sfx * 1 + slx * 2.6 * r.side; tz = sus.z - sfz * 1 + slz * 2.6 * r.side;
        want = Math.min(want, Math.max(0, (dist - 6) * 0.9));
      } else if (car.bike) { // the motorbike never rams: it hangs off a rear quarter so the pillion has a clear shot
        tx = sus.x - sfx * (sus.hl + 3.5) + slx * 2.4 * r.side; tz = sus.z - sfz * (sus.hl + 3.5) + slz * 2.4 * r.side;
        want = Math.min(want, sus.speed + clamp((dist - 7) * 0.6, -6, 7));
      } else if (r.phase === 'push') { // aim at a rear corner and hit it a little faster than the van is going
        const off = dist < 9 ? 0.75 : 0.3;
        tx = sus.x - sfx * (sus.hl + 1.5) + slx * sus.hw * off * r.side; tz = sus.z - sfz * (sus.hl + 1.5) + slz * sus.hw * off * r.side;
        want = Math.min(want + 4, Math.max(sus.speed + 7, 10));
      } else { // breathe: sit a few car lengths back
        want = Math.min(want, sus.speed + clamp((dist - 12) * 0.5, -6, 8));
      }
    } else if (this.sAI.disabled && dist < 30) {
      want = Math.min(want, Math.max(0, (dist - 6) * 0.9));
    }
    this.want = want;
    const ex = tx - car.x, ez = tz - car.z;
    const fwd = ex * fx + ez * fz, left = ex * Math.cos(car.h) - ez * Math.sin(car.h);
    const alpha = Math.atan2(left, fwd);
    const Lt = Math.max(3, Math.hypot(ex, ez));
    const delta = Math.atan(2 * car.L * Math.sin(alpha) / Lt);
    const lock = car.steerMax / (1 + Math.abs(car.u) * 0.05);
    inp.steer = clamp(delta / lock, -1, 1);
    want = Math.min(want, 6 + 40 * Math.max(0, 1 - Math.abs(alpha) / 0.8));

    // turning round in a narrow lane: a multi-point turn, backing up on opposite lock and pulling
    // forward on full lock, each leg running until the bumper nears a wall
    // the motorbike turns round on full lock in its own length instead of a multi-point turn
    if (car.bike && this.pivotH !== undefined) { // wedged: walk the bike round to face open road, then ride on
      const d = wrapAngle(this.pivotH - car.h), rate = 2.4 * dt;
      car.h += clamp(d, -rate, rate); car.w = 0; car.vx *= 0.5; car.vz *= 0.5;
      inp.steer = Math.sign(d) || 1; inp.reverse = 0; inp.handbrake = 0; inp.throttle = 0; inp.brake = 0.5;
      this.pivotT -= dt; if (Math.abs(d) < 0.08 || this.pivotT <= 0) { this.pivotH = undefined; this.fwdT = 1.2; }
      this.stuckT = 0; return;
    }
    if (car.bike) {
      this.turn = null;
      if (this.reverseT <= 0 && Math.abs(alpha) > 1.2 && car.speed < 5) {
        // turning round: the rider walks the bike round with his feet at a crawl, the way it's done in a lane,
        // instead of backing and filling against the walls (which is where it used to get stuck)
        const rate = 2.4 * dt;
        car.h += clamp(alpha, -rate, rate); car.w = 0;
        const sp = Math.min(Math.hypot(car.vx, car.vz), 1.5);
        car.vx = Math.sin(car.h) * sp; car.vz = Math.cos(car.h) * sp;
        const cf = this.world.ray(car.x, car.z, Math.sin(car.h), Math.cos(car.h), car.hl + 1.2);
        inp.steer = Math.sign(alpha) || 1; inp.reverse = 0; inp.handbrake = 0;
        inp.throttle = cf > car.hl + 0.7 ? 0.22 : 0; inp.brake = car.speed > 2 ? 0.7 : 0;
        this.stuckT = 0; this.uStuck = 0; this.escT = 0; return;
      }
    }
    this.fwdT -= dt;
    const tn = this.turn;
    if (!tn && !car.bike && this.reverseT <= 0 && this.fwdT <= 0 && Math.abs(alpha) > 1.9 && car.speed < 7) this.turn = { leg: 'rev', t: 0, dir: Math.sign(alpha) || 1 };
    if (this.turn) {
      const T = this.turn; T.t += dt;
      const clr = (sgn) => this.world.ray(car.x + fx * car.hl * sgn, car.z + fz * car.hl * sgn, fx * sgn, fz * sgn, 6);
      inp.handbrake = 0;
      if (T.leg === 'rev') {
        inp.throttle = 0; inp.reverse = car.u > 0.5 ? 0 : 1; inp.brake = car.u > 0.5 ? 1 : 0; inp.steer = -T.dir;
        if (T.t > 0.5 && (clr(-1) < 1.0 || T.t > 2.4 || Math.abs(alpha) < 1.0)) { T.leg = 'fwd'; T.t = 0; }
      } else {
        inp.reverse = 0; inp.brake = car.u < -0.5 ? 1 : 0; inp.throttle = car.u < -0.5 ? 0 : 0.7; inp.steer = T.dir;
        if (Math.abs(alpha) < 0.6) { this.turn = null; this.fwdT = 1.5; }
        else if (T.t > 0.5 && (clr(1) < 1.0 || T.t > 2.4)) { T.leg = 'rev'; T.t = 0; T.dir = Math.sign(alpha) || T.dir; }
      }
      if (this.turn && T.t > 0 && this.turnTotal !== undefined) this.turnTotal += dt;
      if (this.turn) return;
    }
    this.clock = (this.clock || 0) + dt;
    if (this.reverseT > 0) {
      this.reverseT -= dt; inp.throttle = 0; inp.reverse = car.u > 0.5 ? 0 : 1; inp.brake = car.u > 0.5 ? 1 : 0; inp.handbrake = 0;
      inp.steer = this.turnSteer ?? -inp.steer;
      if (this.reverseT <= 0) { this.fwdT = 1.2; if (car.bike && this.turnSteer) { this.escT = 0.9; this.escSteer = -this.turnSteer; } this.turnSteer = null; }
      return;
    }
    if (car.bike && this.escT > 0) { // the bike pulls away from the wall it backed off, towards the open side
      this.escT -= dt; inp.steer = this.escSteer; inp.reverse = 0; inp.brake = 0; inp.handbrake = 0; inp.throttle = 0.55;
      if (this.world.ray(car.x, car.z, fx, fz, car.hl + 1.2) < car.hl + 0.6) this.escT = 0;
      return;
    }
    if (car.speed < 1.5 && want > 4) {
      this.stuckT += dt;
      if (this.stuckT > 0.7) {
        this.stuckT = 0; this.reverseT = 1.0; this.turnSteer = -Math.sign(inp.steer || 1);
        if (car.bike) { // no backing and filling on a motorbike: turn it in place to the clearest way that still heads for the route
          this.reverseT = 0; this.turnSteer = null;
          let best = 0, bs = -1;
          for (let k = -6; k <= 6; k++) {
            const ang = k * 0.4, r = this.world.ray(car.x, car.z, Math.sin(car.h + ang), Math.cos(car.h + ang), 14);
            const sc = Math.min(r, 14) - 3 * Math.abs(wrapAngle(ang - alpha)) - (r < car.hl + 1.5 ? 20 : 0);
            if (sc > bs) { bs = sc; best = ang; }
          }
          this.pivotH = car.h + best; this.pivotT = 1.4;
          this.stuckN = this.clock - (this.lastStuck ?? -99) < 8 ? (this.stuckN || 0) + 1 : 1; this.lastStuck = this.clock;
          if (this.stuckN >= 3) { this.stuckN = 0; this.replanFromPosition(); this.planT = 2; }
        }
      }
    } else this.stuckT = Math.max(0, this.stuckT - dt);
    const err = want - car.u;
    inp.throttle = clamp(err * 0.4, 0, 1);
    inp.brake = clamp(-err * 0.2, 0, 1);
    inp.reverse = 0;
    inp.handbrake = !car.bike && Math.abs(alpha) > 0.75 && car.speed > 12 ? 1 : 0;
  }
}
