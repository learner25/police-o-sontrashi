import '../../audio/sfx.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, rand } from '../../core/util.js';
import { boxGeo } from '../../world/textures.js';
import { Mesh, level, levelId } from '../builder.js';
import { stdc } from '../../world/dhakaTextures.js';
import { SND, ac, bus, listenerPos, master, noiseBuf, nz, setPos, tone } from '../../audio/sfx.js';

/* ---- the street's metro: a six-car Dhaka MRT train crosses the viaduct over the road now and then (about once a minute) ---- */
// It is scenery: no collision, bullets pass by it, bots never see it. Its rumble follows the train; it sounds a two-note horn on the way in.
const MET = { g: null, on: false, z: 0, v: 0, x: 0, wait: 0, len: 0, snd: null, horn: false, mats: null };
const MET_DECK = 13.4, MET_CARS = 6, MET_CAR = 19.5, MET_GAP = .7;
function metroMats() {
  if (MET.mats) return MET.mats;
  return MET.mats = {
    body: stdc(0xe4e7ea, { roughness: .35, metalness: .45 }), roof: stdc(0xb7bcc0, { roughness: .5, metalness: .4 }),
    red: stdc(0xc62828, { roughness: .5 }), green: stdc(0x1b7a3a, { roughness: .5 }),
    glass: stdc(0x1b252c, { roughness: .12, metalness: .6 }), dark: stdc(0x2a2e31, { roughness: .7 }), skirt: stdc(0x8d9296, { roughness: .6, metalness: .3 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff1c4, emissiveIntensity: 2.5 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 2 }),
  };
}
function metroBuild() {
  const M = metroMats(), g = new THREE.Group(), N = MET_CARS, L = MET_CAR, len = N * L + (N - 1) * MET_GAP, y = MET_DECK + .95;
  for (let i = 0; i < N; i++) {
    const zc = -len / 2 + L / 2 + i * (L + MET_GAP), front = i === N - 1, back = i === 0;
    g.add(Mesh(boxGeo(2.9, 3.0, L), M.body, 0, y + 1.5, zc));
    g.add(Mesh(boxGeo(2.92, .95, L - 1.2), M.glass, 0, y + 1.95, zc)); // the window band
    g.add(Mesh(boxGeo(2.94, .16, L), M.red, 0, y + 1.3, zc), Mesh(boxGeo(2.94, .1, L), M.green, 0, y + 1.1, zc)); // red over green, the line's colours
    g.add(Mesh(boxGeo(2.6, .28, L - .8), M.roof, 0, y + 3.12, zc), Mesh(boxGeo(2.7, .5, L - 1), M.skirt, 0, y + .1, zc));
    for (let k = 0; k < 4; k++) g.add(Mesh(boxGeo(2.96, 2.15, .05), M.dark, 0, y + 1.25, zc - L / 2 + 2.6 + k * (L - 5.2) / 3)); // door seams
    for (const bz of [-L / 2 + 3, L / 2 - 3]) g.add(Mesh(boxGeo(2.2, .55, 2.6), M.dark, 0, y - .45, zc + bz)); // bogies
    if (front || back) { // the cab: a dark sloped screen, lamps at the leading end and tail lights at the back
      const e = front ? 1 : -1, ez = zc + e * (L / 2 + .2);
      g.add(Mesh(boxGeo(2.8, 1.5, .4), M.glass, 0, y + 2.05, ez, e * -.35, 0, 0), Mesh(boxGeo(2.85, 1.3, .3), M.body, 0, y + .75, ez));
      for (const lx of [-.95, .95]) g.add(Mesh(boxGeo(.32, .16, .06), front ? M.lamp : M.tail, lx, y + .95, ez + e * .17));
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.visible = false; level.add(g);
  Object.assign(MET, { g, len, on: false, wait: 8, horn: false });
}
function metroTick(dt) {
  if (!MET.g) return;
  if (!MET.on) {
    MET.wait -= dt; if (MET.wait > 0) return;
    const dir = Math.random() < .5 ? 1 : -1; // each way in turn at random; down-line on the left track, up-line on the right
    Object.assign(MET, { on: true, horn: false, x: dir > 0 ? -1.8 : 1.8, v: dir * rand(20, 24), z: -dir * (170 + MET.len / 2) });
    MET.g.rotation.y = dir > 0 ? 0 : Math.PI; MET.g.visible = true;
  }
  MET.z += MET.v * dt; MET.g.position.set(MET.x, 0, MET.z);
  if (!MET.horn && Math.abs(MET.z) < 130 && Math.sign(MET.z) !== Math.sign(MET.v) && ac) { // two notes as it comes in
    MET.horn = true; const t = ac.currentTime, d = bus(V(MET.x, MET_DECK + 2, clamp(MET.z + Math.sign(MET.v) * MET.len / 2, -60, 60)));
    tone(d, t, .42, 'square', 740, 735, .05); tone(d, t + .5, .6, 'square', 587, 582, .05);
  }
  metroSound();
  if (Math.abs(MET.z) > 175 + MET.len / 2 && Math.sign(MET.z) === Math.sign(MET.v)) { MET.on = false; MET.g.visible = false; MET.wait = rand(30, 45); }
}
// the run of the train: a low rumble and the whine of the motors, from the nearest point of the train
function metroSound() {
  if (!ac || !master) return;
  if (!MET.snd) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const lo = ac.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 220;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 3;
    const gl = ac.createGain(); gl.gain.value = 1; const gb = ac.createGain(); gb.gain.value = .25;
    const g = ac.createGain(); g.gain.value = 0;
    const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 8; p.maxDistance = 400; p.rolloffFactor = 1;
    src.connect(lo).connect(gl).connect(g); src.connect(bp).connect(gb).connect(g); g.connect(p).connect(master); src.start();
    MET.snd = { g, p };
  }
  const t = ac.currentTime, on = MET.on && (levelId === 'street' || levelId === 'shahbag');
  if (on) setPos(MET.snd.p, V(MET.x, MET_DECK + 1.5, clamp(listenerPos.z, MET.z - MET.len / 2, MET.z + MET.len / 2)));
  MET.snd.g.gain.setTargetAtTime(on ? 1.3 * SND.k : 0, t, .4);
}
function metroStop() { MET.on = false; MET.g = null; if (MET.snd && ac) MET.snd.g.gain.setTargetAtTime(0, ac.currentTime, .2); }
const SFX = {
  rifle(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos), v = rand(.9, 1.05);
    nz(d, t, .05, 'highpass', 2600, .7, .9 * v); nz(d, t, .2, 'lowpass', 1700, .8, 1.2 * v);
    nz(d, t + .004, .55, 'lowpass', 420, .7, .65 * v, .012); tone(d, t, .13, 'sine', 150, 40, 1.1 * v); tone(d, t, .04, 'square', 1100, 300, .1);
  },
  pistol(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .045, 'highpass', 3200, .7, .8); nz(d, t, .15, 'lowpass', 2600, .8, 1.0); nz(d, t, .35, 'lowpass', 600, .7, .4, .01); tone(d, t, .1, 'sine', 230, 60, .8);
  },
  kestrel(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos), v = rand(.9, 1.05);
    nz(d, t, .05, 'highpass', 2300, .7, .85 * v); nz(d, t, .22, 'lowpass', 1450, .8, 1.25 * v);
    nz(d, t + .004, .6, 'lowpass', 380, .7, .7 * v, .012); tone(d, t, .14, 'sine', 135, 38, 1.15 * v); tone(d, t, .035, 'square', 950, 280, .09);
  },
  smg(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .04, 'highpass', 3000, .7, .7); nz(d, t, .13, 'lowpass', 2300, .8, .9); nz(d, t, .3, 'lowpass', 520, .7, .4, .01); tone(d, t, .08, 'sine', 190, 60, .7);
  },
  shotgun(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .07, 'highpass', 2000, .7, 1); nz(d, t, .35, 'lowpass', 1200, .8, 1.5); nz(d, t + .005, .9, 'lowpass', 300, .7, .9, .015); tone(d, t, .26, 'sine', 95, 32, 1.4);
  },
  sniper(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .06, 'highpass', 3600, .7, 1.1); nz(d, t, .32, 'lowpass', 2100, .8, 1.5); nz(d, t + .01, 1.3, 'lowpass', 340, .7, 1, .02);
    tone(d, t, .3, 'sine', 115, 30, 1.5); nz(d, t + .38, .9, 'lowpass', 260, .7, .35, .05);
  },
  sawnoff(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .08, 'highpass', 1800, .7, 1.15); nz(d, t, .4, 'lowpass', 1000, .8, 1.7); nz(d, t + .005, 1.1, 'lowpass', 260, .7, 1, .015); tone(d, t, .3, 'sine', 85, 28, 1.6);
  },
  lmg(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos), v = rand(.92, 1.05);
    nz(d, t, .06, 'highpass', 2200, .7, .95 * v); nz(d, t, .26, 'lowpass', 1300, .8, 1.4 * v);
    nz(d, t + .004, .7, 'lowpass', 330, .7, .8 * v, .012); tone(d, t, .18, 'sine', 105, 32, 1.35 * v); tone(d, t, .04, 'square', 800, 240, .1);
  },
  police(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .09, 'highpass', 1600, .7, 1.2); nz(d, t, .45, 'lowpass', 900, .8, 1.8); nz(d, t + .006, 1.3, 'lowpass', 230, .7, 1.1, .02); tone(d, t, .35, 'sine', 75, 25, 1.7);
  },
  chain(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .03, 'highpass', 2600, .7, .7); nz(d, t, .1, 'lowpass', 1600, .8, .9); tone(d, t, .06, 'sine', 140, 50, .7);
  },
  hammer(pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .05, 'highpass', 2800, .7, .9); nz(d, t, .26, 'lowpass', 1500, .8, 1.25); nz(d, t, .6, 'lowpass', 420, .7, .55, .01); tone(d, t, .18, 'sine', 125, 40, 1.15);
  },
  pump(delay = 0) { if (!ac) return; const t = ac.currentTime + delay, d = bus(); nz(d, t, .07, 'bandpass', 900, 3, .7); tone(d, t, .03, 'square', 300, 200, .08); nz(d, t + .15, .06, 'bandpass', 1500, 3, .7); },
  bolt(delay = 0) { if (!ac) return; const t = ac.currentTime + delay, d = bus(); nz(d, t, .05, 'bandpass', 2200, 4, .5); nz(d, t + .17, .07, 'bandpass', 1200, 3, .6); nz(d, t + .33, .05, 'bandpass', 2700, 4, .55); tone(d, t + .33, .03, 'square', 700, 400, .06); },
  zoom() { if (!ac) return; const t = ac.currentTime, d = bus(); tone(d, t, .04, 'sine', 2400, 1800, .06); nz(d, t, .03, 'bandpass', 4200, 4, .25); },
  swish() { if (!ac) return; const t = ac.currentTime; nz(bus(), t, .2, 'bandpass', 1500, 2, .45, .04, 380); },
  click() { if (!ac) return; const t = ac.currentTime, d = bus(); tone(d, t, .025, 'square', 3300, 1900, .045); nz(d, t, .02, 'highpass', 5200, .7, .22); },
  thunk(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .12, 'lowpass', 900, 1, .9); tone(d, t, .14, 'sine', 190, 95, .45); nz(d, t, .05, 'bandpass', 2600, 2, .3); tone(d, t + .01, .25, 'triangle', 720, 690, .05); },
  pickup() { if (!ac) return; const t = ac.currentTime, d = bus(); tone(d, t, .07, 'triangle', 1500, 2500, .1); nz(d, t, .05, 'bandpass', 3200, 3, .2); },
  glass(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .35, 'highpass', 3800, .7, .8); nz(d, t, .09, 'bandpass', 2300, 1.2, .9); for (let i = 0; i < 10; i++) tone(d, t + rand(.03, .55), rand(.05, .14), 'sine', rand(3200, 7200), 0, rand(.03, .1)); },
  crack(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .1, 'bandpass', 2700, 1.4, .9); tone(d, t, .06, 'triangle', 1900, 800, .14); },
  thump(pos, k = 1) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .28, 'lowpass', 260, .8, .9 * k); tone(d, t, .32, 'sine', 92, 38, .8 * k); nz(d, t + .02, .14, 'bandpass', 1300, 3, .3 * k); },
  scream(pos, high) { if (!ac) return; const t = ac.currentTime, d = bus(pos), f = high ? rand(720, 860) : rand(430, 520); tone(d, t, .55, 'sawtooth', f, f * 1.25, .05); tone(d, t, .55, 'triangle', f * 2.1, f * 2.5, .04); nz(d, t, .5, 'bandpass', f * 3, 2, .12, .03); },
  bell(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); for (const r of [0, .15]) { tone(d, t + r, .4, 'sine', 2350, 0, .22); tone(d, t + r, .3, 'sine', 3710, 0, .1); tone(d, t + r, .05, 'square', 2350, 0, .03); } },
  horn(pos, f = 420, dur = .35) { if (!ac) return; const t = ac.currentTime, d = bus(pos); tone(d, t, dur, 'sawtooth', f, f * .98, .16); tone(d, t, dur, 'sawtooth', f * 1.26, f * 1.24, .12); },
  alarm(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); for (let k = 0; k < 16; k++) tone(d, t + k * .42, .4, 'square', k % 2 ? 1250 : 820, k % 2 ? 820 : 1250, .07); },
  stab() { if (!ac) return; const t = ac.currentTime, d = bus(); nz(d, t, .14, 'lowpass', 650, .8, 1); tone(d, t, .12, 'sine', 150, 60, .6); },
  clink(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); tone(d, t, .14, 'sine', 3100, 0, .14); nz(d, t, .04, 'highpass', 4200, .8, .35); },
  empty() { if (!ac) return; const t = ac.currentTime, d = bus(); nz(d, t, .03, 'bandpass', 3500, 6, .5); tone(d, t, .02, 'square', 1800, 900, .08); },
  reload(kind, dur, pos) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos), k = kind === 'pistol';
    nz(d, t + .2, .05, 'bandpass', 1700, 4, .5); tone(d, t + .2, .03, 'square', 620, 400, .06);
    nz(d, t + dur * .6, .07, 'bandpass', 1100, 3, .8); tone(d, t + dur * .6, .04, 'square', 380, 250, .1);
    nz(d, t + dur * .85, .04, 'bandpass', k ? 3200 : 2500, 5, .6); nz(d, t + dur * .85 + .07, .05, 'bandpass', k ? 2000 : 1400, 5, .6);
  },
  step(pos, vol = .35) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .08, 'bandpass', rand(280, 480), 1.3, vol); nz(d, t + .01, .04, 'highpass', 3500, .7, vol * .25); },
  hit() { if (!ac) return; const t = ac.currentTime; tone(bus(), t, .06, 'triangle', 1300, 1100, .35); },
  head() { if (!ac) return; const t = ac.currentTime, d = bus(); tone(d, t, .35, 'sine', 3100, 0, .28); tone(d, t, .28, 'sine', 4680, 0, .16); nz(d, t, .05, 'highpass', 5000, .8, .3); },
  hurt() { if (!ac) return; const t = ac.currentTime, d = bus(); nz(d, t, .22, 'lowpass', 320, .8, 1.1); tone(d, t, .2, 'sine', 95, 45, .8); },
  whiz(pos) { if (!ac) return; const t = ac.currentTime; nz(bus(pos), t, .16, 'bandpass', 4200, 3, .5, .02, 900); },
  whoosh(dur) { if (!ac) return; const t = ac.currentTime, d = bus(); nz(d, t, dur, 'bandpass', 260, 1.4, .4, dur * .6, 2600); tone(d, t, dur, 'sine', 110, 50, .22); },
  blast(pos, k = 1) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    nz(d, t, .1, 'highpass', 1800, .7, 1.1 * k); nz(d, t, .9, 'lowpass', 1500, .7, 1.8 * k, .004, 170); nz(d, t + .01, 2.6, 'lowpass', 240, .8, 1.5 * k, .03);
    tone(d, t, 1.3, 'sine', 72, 22, 1.8 * k); tone(d, t, .3, 'square', 150, 40, .2 * k);
    for (let i = 0; i < 7; i++) nz(d, t + rand(.25, 1.6), rand(.04, .14), 'bandpass', rand(1200, 3600), 3, rand(.1, .3)); // debris coming down
  },
  crackle(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, rand(.03, .08), 'bandpass', rand(700, 2600), 2, rand(.06, .16)); if (Math.random() < .3) nz(d, t, .4, 'lowpass', 300, .7, .12, .1); },
  boom() { if (!ac) return; const t = ac.currentTime, d = bus(); tone(d, t, .9, 'sine', 140, 38, .7); nz(d, t, .5, 'lowpass', 900, .7, .6, .002, 120); },
  shell(pos, kind) {
    if (!ac) return; const t = ac.currentTime, d = bus(pos);
    if (kind === 'shell') { nz(d, t, .06, 'bandpass', rand(700, 1000), 2, .25); return; }
    const f = kind === 'magnum' ? rand(2300, 2800) : rand(3200, 4300);
    tone(d, t, .09, 'sine', f, 0, .07); tone(d, t + .002, .06, 'sine', f * 1.51, 0, .035); nz(d, t, .02, 'highpass', 5000, .8, .08);
  },
  ping(pos) { if (!ac) return; const t = ac.currentTime; tone(bus(pos), t, .18, 'sine', rand(1800, 2600), 0, .05); },
  thud(pos) { if (!ac) return; const t = ac.currentTime, d = bus(pos); nz(d, t, .3, 'lowpass', 220, .8, .9, .01); },
  beep(f = 880, n = 1) { if (!ac) return; const t = ac.currentTime, d = bus(); for (let i = 0; i < n; i++) tone(d, t + i * .16, .1, 'square', f, 0, .07); },
  chord(up) { if (!ac) return; const t = ac.currentTime, d = bus(); (up ? [523, 659, 784, 1046] : [440, 415, 349, 262]).forEach((f, i) => tone(d, t + i * .11, .5, 'triangle', f, 0, .12)); },
};

export { MET, SFX, metroBuild, metroStop, metroTick };
