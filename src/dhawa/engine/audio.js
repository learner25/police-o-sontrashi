// All sound is synthesised with WebAudio (no recordings): engine, tyres, wind, the police
// wail, crashes, gunshots, rickshaw bells, the microbus horn and the crowd's panic.
// The context is only created from a click, as browsers require.
import { clamp, R } from './util.js';

export class Audio {
  constructor() { this.ctx = null; this.on = false; this.muted = false; this.vol = 1; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8 * this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    // a lowpass in front of everything: kill slow motion muffles the world
    this.muff = c.createBiquadFilter(); this.muff.type = 'lowpass'; this.muff.frequency.value = 20000; this.muff.Q.value = 0.7;
    this.master.connect(this.muff).connect(comp).connect(c.destination);
    // shared noise buffer
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    const loopNoise = () => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };
    // player engine: two detuned oscillators through a growl filter
    this.eng = this.voice(['sawtooth', 'square'], [1, 0.5], 900);
    this.eng.g.gain.value = 0;
    // suspect engine, a rougher diesel
    this.sEng = this.voice(['sawtooth', 'sawtooth'], [1, 1.01], 500);
    this.sEng.g.gain.value = 0;
    // tyres: band-passed noise
    this.tyre = this.filtered(loopNoise(), 'bandpass', 1900, 3.5); this.tyre.g.gain.value = 0;
    // wind and road rumble
    this.wind = this.filtered(loopNoise(), 'lowpass', 500, 0.7); this.wind.g.gain.value = 0;
    // crowd murmur / panic bed
    this.crowd = this.filtered(loopNoise(), 'bandpass', 700, 1.4); this.crowd.g.gain.value = 0;
    // siren: a wail (slow up-down sweep), two oscillators an octave apart
    const so = c.createOscillator(), so2 = c.createOscillator(); so.type = 'triangle'; so2.type = 'square';
    const sg = c.createGain(); sg.gain.value = 0;
    const sf = c.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 2400;
    const s2g = c.createGain(); s2g.gain.value = 0.18;
    so.connect(sg); so2.connect(s2g).connect(sg); sg.connect(sf).connect(this.master);
    so.start(); so2.start();
    this.siren = { o: so, o2: so2, g: sg, ph: 0 };
    this.on = true;
  }
  voice(types, mult, cutoff) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 2.5;
    const os = types.map((t, i) => { const o = c.createOscillator(); o.type = t; o.frequency.value = 40 * mult[i]; const og = c.createGain(); og.gain.value = i ? 0.45 : 0.6; o.connect(og).connect(f); o.start(); return o; });
    f.connect(g).connect(this.master);
    return { os, mult, f, g };
  }
  filtered(src, type, freq, q) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    src.connect(f).connect(g).connect(this.master); return { f, g };
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8 * this.vol, this.ctx.currentTime, 0.05); }
  // the volume slider in the menus (0 to 1), shared with the main game's page
  setVol(v) { this.vol = v; if (this.master && !this.muted) this.master.gain.setTargetAtTime(0.8 * v, this.ctx.currentTime, 0.03); }
  // continuous sounds, called every frame
  update(dt, s) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime, k = 0.06;
    // fake gearbox: rpm climbs within each gear
    const v = Math.abs(s.speed), gears = [0, 9, 17, 26, 35, 99];
    let gi = 1; while (v > gears[gi] && gi < gears.length - 1) gi++;
    const lo = gears[gi - 1], hi = Math.min(gears[gi], 45), rpm = 0.25 + 0.75 * clamp((v - lo) / (hi - lo), 0, 1);
    const f0 = (34 + rpm * 70 + s.throttle * 8) * (s.bike ? 1.9 : 1); // the motorbike's single cylinder revs higher
    this.eng.os.forEach((o, i) => o.frequency.setTargetAtTime(f0 * this.eng.mult[i], t, k));
    this.eng.f.frequency.setTargetAtTime((500 + s.throttle * 1300 + rpm * 600) * (s.bike ? 1.5 : 1), t, k);
    this.eng.g.gain.setTargetAtTime(s.active ? 0.07 + s.throttle * 0.09 : 0, t, 0.1);
    const sd = clamp(1 - s.suspectDist / 90, 0, 1);
    const sf = 30 + clamp(s.suspectSpeed / 38, 0, 1) * 60;
    this.sEng.os.forEach((o, i) => o.frequency.setTargetAtTime(sf * this.sEng.mult[i], t, k));
    this.sEng.g.gain.setTargetAtTime(s.active ? sd * sd * 0.08 : 0, t, 0.1);
    this.tyre.g.gain.setTargetAtTime(s.active ? clamp(s.slip * Math.min(1, v / 12), 0, 1) * 0.22 : 0, t, 0.05);
    this.tyre.f.frequency.setTargetAtTime(1500 + s.slip * 900, t, 0.1);
    this.wind.g.gain.setTargetAtTime(s.active ? clamp(v / 40, 0, 1) * 0.16 : 0.01, t, 0.2);
    this.crowd.g.gain.setTargetAtTime(s.active ? clamp(s.panic / 25, 0, 1) * 0.07 : 0, t, 0.3);
    // siren wail: 4 s sweep between 650 and 1450 Hz
    const sr = this.siren; sr.ph += dt * (s.sirenFast ? 2.2 : 0.25);
    const w = 0.5 - 0.5 * Math.cos(sr.ph * Math.PI * 2), fr = 650 + w * 800;
    sr.o.frequency.setTargetAtTime(fr, t, 0.02); sr.o2.frequency.setTargetAtTime(fr * 0.5, t, 0.02);
    sr.g.gain.setTargetAtTime(s.active && s.siren ? (s.insideCab ? 0.035 : 0.06) : 0, t, 0.1);
  }
  // ───────── one-shots ─────────
  burst(dur, type, freq, q, gain, decay = 0.25, at = 0) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, R(0, 1.5)); s.stop(t + dur + 0.05);
  }
  tone(type, f0, f1, dur, gain, at = 0) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  impact(power, kind = 'metal') {
    const p = clamp(power, 0.1, 1);
    this.burst(0.25 + p * 0.5, 'lowpass', 600 + p * 900, 0.8, 0.5 * p);
    this.tone('sine', 90, 35, 0.3, 0.5 * p);
    if (kind === 'metal') this.burst(0.4 + p * 0.4, 'bandpass', 2600, 6, 0.18 * p, 0, 0.02);
    if (kind === 'wood') this.burst(0.2, 'bandpass', 900, 3, 0.3 * p);
    if (kind === 'glass') for (let i = 0; i < 5; i++) this.burst(0.15, 'highpass', 4000 + i * 600, 2, 0.12 * p, 0, i * 0.03);
  }
  gun() { this.burst(0.18, 'lowpass', 3500, 0.7, 0.9); this.tone('square', 160, 40, 0.12, 0.35); this.burst(0.6, 'lowpass', 600, 0.6, 0.15, 0, 0.04); }
  // a shot from someone else: quieter and duller with distance
  gunFar(d = 20) { const g = clamp(1 - d / 90, 0.15, 1); this.burst(0.16, 'lowpass', 1400 + 1800 * g, 0.7, 0.6 * g); this.tone('square', 120, 40, 0.1, 0.2 * g); }
  dry() { this.tone('square', 1800, 1500, 0.03, 0.12); }
  reload() { this.tone('square', 700, 500, 0.04, 0.1); this.tone('square', 1100, 900, 0.04, 0.1, 0.25); }
  ricochet() { this.tone('sine', 3200, 900, 0.25, 0.08); }
  bell(d = 10) {
    const g = 0.12 * clamp(1 - d / 40, 0.1, 1);
    for (let i = 0; i < 2; i++) { this.tone('sine', 2350, 2300, 0.18, g, i * 0.16); this.tone('sine', 3120, 3080, 0.14, g * 0.6, i * 0.16); }
  }
  horn(d = 20) {
    const g = 0.12 * clamp(1 - d / 80, 0.15, 1), dur = R(0.25, 0.6);
    this.tone('sawtooth', 415, 410, dur, g); this.tone('sawtooth', 522, 518, dur, g * 0.8);
  }
  scream(d = 10) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    const f0 = R(520, 900), dur = R(0.4, 0.9), gain = 0.06 * clamp(1 - d / 45, 0.1, 1);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * R(1.15, 1.45), t + dur * 0.3); o.frequency.linearRampToValueAtTime(f0 * 0.8, t + dur);
    lfo.frequency.value = R(6, 9); lg.gain.value = f0 * 0.04; lfo.connect(lg).connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = R(1000, 1500); f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(f).connect(g).connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }
  // slow motion: the world goes dull and deep for a while, then opens up again
  muffle(sec = 2) {
    if (!this.on || !this.muff) return;
    const f = this.muff.frequency, t = this.ctx.currentTime;
    f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.exponentialRampToValueAtTime(420, t + 0.12);
    f.setValueAtTime(420, t + sec * 0.8); f.exponentialRampToValueAtTime(20000, t + sec);
  }
  // the kill: a deep boom, a long falling whoosh and two slow heartbeats
  killSlow() {
    this.tone('sine', 70, 28, 1.6, 0.7); this.burst(1.8, 'lowpass', 300, 0.8, 0.35);
    this.tone('sine', 520, 90, 1.4, 0.06);
    for (const at of [0.35, 1.15]) { this.tone('sine', 62, 38, 0.18, 0.6, at); this.tone('sine', 55, 34, 0.2, 0.45, at + 0.22); }
  }
  knife() { this.burst(0.35, 'bandpass', 1800, 2, 0.18); this.tone('sine', 900, 1400, 0.25, 0.03); }
  stab(soft) { this.burst(0.12, soft ? 'lowpass' : 'bandpass', soft ? 500 : 3000, 2, 0.4); if (!soft) this.tone('triangle', 2400, 1900, 0.3, 0.06); }
  whoosh(p = 1) { this.burst(0.5, 'bandpass', 800, 1.2, 0.25 * p); }
  stinger(win) {
    const notes = win ? [392, 494, 587, 784] : [392, 370, 330, 262];
    notes.forEach((f, i) => this.tone('triangle', f, f, 0.5, 0.12, i * 0.16));
  }
}
