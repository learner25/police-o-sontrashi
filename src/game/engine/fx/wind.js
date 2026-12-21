import './feathers.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../core/util.js';
import { scene } from '../core/renderer.js';
import { seeded } from '../levels/builder.js';
import { SLOW, _tc } from '../physics/debris.js';

/* ---- slow dust clouds ---- */
/* ---- simplex noise, 3D (after Stefan Gustavson's public-domain reference), and the wind built from it ---- */
const SNX = (() => {
  const gr = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  const p = new Uint8Array(256), perm = new Uint8Array(512), R = seeded(1337);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const F3 = 1 / 3, G3 = 1 / 6;
  const c = (x, y, z, h) => { let t = .6 - x * x - y * y - z * z; if (t < 0) return 0; h = (h % 12) * 3; t *= t; return t * t * (gr[h] * x + gr[h + 1] * y + gr[h + 2] * z); };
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
const fbm3 = (x, y, z, oct = 3) => { let a = 0, f = 1, s = 0; for (let i = 0; i < oct; i++) { a += SNX(x * f, y * f, z * f) / f; s += 1 / f; f *= 2.03; } return a / s; };
// The breeze swells into gusts that roll downwind across the map (big, slow noise carried along by the wind),
// with small eddies on top. Everything airborne reads this one field, so dust, litter and cloth move together.
let windT = 0;
const WIND_DIR = V(.78, 0, .5).normalize();
function gustAt(x, z) { return clamp(.72 + 1.05 * fbm3(x * .032 - windT * WIND_DIR.x * .22, z * .032 - windT * WIND_DIR.z * .22, windT * .04, 2), .08, 1.8); }
const _wv = V();
function windAt(x, y, z, out = _wv) {
  const g = gustAt(x, z), t = windT * .35;
  return out.set(WIND_DIR.x * g * 2.7 + SNX(x * .2, y * .2 + 11, z * .2 + t) * .9,
    SNX(x * .2 + 31, y * .2, z * .2 - t) * .5 + .25 * (g - .72),
    WIND_DIR.z * g * 2.7 + SNX(x * .2 + 57, y * .2 - t, z * .2) * .9);
}
// dust drawn from noise: ragged, wispy edges and lumpy insides rather than soft round blobs
function noiseDustTex(seed) {
  const S = 112, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S - .5, v = y / S - .5, r = Math.sqrt(u * u + v * v) * 2;
    const n = fbm3(u * 3 + seed, v * 3 - seed, seed * .37, 3) * .5 + .5, w = SNX(u * 9 + seed, v * 9, seed + 5) * .5 + .5;
    const edge = clamp(1.05 - r * (.6 + .75 * n), 0, 1), a = Math.pow(edge, 1.4) * (.3 + .7 * n) * (.72 + .28 * w);
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = clamp(a * 330, 0, 255);
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const dustTexes = [3.1, 21.7, 40.3].map(noiseDustTex);
const dustTex = dustTexes[0];
const dusts = [];
for (let i = 0; i < 340; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexes[i % 3], transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.vel = V(); s.life = 0; s.nid = i * 7.3; scene.add(s); dusts.push(s); }
let dustI = 0;
const _dj = V();
function spawnDust(p, n, col, size = 1) {
  const s = dusts[dustI++ % dusts.length];
  s.position.copy(p).addScaledVector(n, .05).add(_dj.set(gauss() * .12, gauss() * .1, gauss() * .12) .multiplyScalar(size)); s.vel.copy(n).multiplyScalar(rand(.35, .9)).add(V(gauss() * .25, rand(.05, .25), gauss() * .25));
  s.life = s.max = rand(3.4, 6.2); s.s0 = rand(.16, .3) * size; s.s1 = rand(1.3, 2.5) * size;
  s.material.color.copy(col).lerp(_tc.set(0xffffff), .3); s.material.rotation = rand(0, 6); s.visible = true;
}
function updateDust(dt) {
  for (const s of dusts) {
    if (!s.visible) continue;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max;
    s.position.addScaledVector(s.vel, dt * SLOW * 2.2); s.vel.multiplyScalar(Math.exp(-dt * .5));
    windAt(s.position.x, s.position.y, s.position.z); s.position.addScaledVector(_wv, dt * SLOW * .9 * u); // the cloud gets carried off and torn up as it spreads
    s.scale.setScalar((s.s0 + (s.s1 - s.s0) * (1 - Math.pow(1 - u, 3))) * (1 + .12 * SNX(s.life * .5, s.nid, 0)));
    s.material.opacity = .84 * (u < .08 ? u / .08 : Math.pow(1 - u, 1.25)) * (.82 + .18 * SNX(s.life * .8, s.nid, 5));
    s.material.rotation += dt * (.12 + .25 * SNX(s.life * .3, s.nid, 9));
  }
}

function __set_windT(v) { return (windT = v); } // lets other modules assign this module's windT
export { SNX, WIND_DIR, __set_windT, _wv, dustTexes, dusts, fbm3, gustAt, spawnDust, updateDust, windAt, windT };
