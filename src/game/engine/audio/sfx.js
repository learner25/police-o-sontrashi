import '../ai/navgrid.js'; // keeps the original order: the part before this one runs first
import { OPT, V } from '../core/util.js';

/* ---------------- audio ---------------- */
let ac = null, master, verbIn, noiseBuf, slowLP;
const SND = { k: 1 }; // < 1 while the world is in slow motion: sounds play lower, longer and duller
const listenerPos = V();
function initAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.connect(ac.destination);
  slowLP = ac.createBiquadFilter(); slowLP.type = 'lowpass'; slowLP.frequency.value = 20000; slowLP.connect(comp);
  master = ac.createGain(); master.gain.value = .75 * OPT.vol; master.connect(slowLP);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const len = ac.sampleRate * 1.7, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
  const conv = ac.createConvolver(); conv.buffer = ir; verbIn = ac.createGain(); verbIn.gain.value = .22; verbIn.connect(conv); conv.connect(master);
}
function setPos(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
function bus(pos) {
  const g = ac.createGain();
  if (!pos) { g.connect(master); g.connect(verbIn); return g; }
  const dist = pos.distanceTo(listenerPos);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(650, 18000 * Math.exp(-dist / 20));
  const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.maxDistance = 300; p.rolloffFactor = 1.1; setPos(p, pos);
  const s = ac.createGain(); s.gain.value = Math.min(1.6, .35 + dist / 22);
  g.connect(lp); lp.connect(p); p.connect(master); lp.connect(s); s.connect(verbIn);
  return g;
}
function nz(dest, t, dur, type, freq, q, gain, attack = .001, f1) {
  const r = SND.k; if (r < .999) { const now = ac.currentTime; t = now + Math.max(0, t - now) / r; dur /= r; attack /= r; freq *= r; if (f1) f1 *= r; }
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = r;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
}
function tone(dest, t, dur, type, f0, f1, gain) {
  const r = SND.k; if (r < .999) { const now = ac.currentTime; t = now + Math.max(0, t - now) / r; dur /= r; f0 *= r; if (f1) f1 *= r; }
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .03);
}

export { SND, ac, bus, initAudio, listenerPos, master, noiseBuf, nz, setPos, slowLP, tone, verbIn };
