import './input.js'; // keeps the original order: the part before this one runs first
import { renderer } from '../core/renderer.js';
import { SND, ac, slowLP, verbIn } from '../audio/sfx.js';
import { KC } from '../cams/bulletCam.js';
import { G } from './state.js';

/* ---------------- kill slow-motion: after the player kills someone, the world and its sound slow down for two seconds ---------------- */
const SM = { t: 0, dur: 2, k: 1, f: '', lo: .28 };
// the cinematic cams (bullet, flight, knife) and slow motion keep their ripples whatever the effects setting
function ripplesAllowed() { return KC.on || SM.t > 0; }
function startSlowmo() { if (G.mode === 'play' && !KC.on) { if (SM.t > 0 && SM.lo < .28) return; SM.dur = 2; SM.lo = .28; SM.t = SM.dur; } } // a blast's deeper slow motion wins
function slowScale(rdt) {
  if (KC.on || G.mode !== 'play') SM.t = 0;
  if (SM.t > 0 && !G.paused) SM.t = Math.max(0, SM.t - rdt);
  const u = 1 - SM.t / SM.dur, lo = SM.lo, k = SM.t <= 0 ? 1 : u < .07 ? 1 - u / .07 * (1 - lo) : u > .8 ? lo + (u - .8) / .2 * (1 - lo) : lo;
  SM.k = k; SND.k = .5 + .5 * k;
  if (ac && slowLP) { const t = ac.currentTime; slowLP.frequency.setTargetAtTime(k < .99 ? Math.max(380, 700 + 11000 * (k - .28)) : 20000, t, .04); verbIn.gain.setTargetAtTime(k < .99 ? .55 : .22, t, .08); }
  if (!KC.on) { const f = k < .99 ? (performance.now() - (globalThis.__blxT || -1e9) < 5000 ? 'saturate(1.08) contrast(1.05)' : `saturate(${(.5 + .5 * k).toFixed(2)}) contrast(${(1.15 - .15 * k).toFixed(2)})`) : ''; if (f !== SM.f) { SM.f = f; renderer.domElement.style.filter = f; } } else SM.f = 'kc';
  return k;
}

export { SM, ripplesAllowed, slowScale, startSlowmo };
