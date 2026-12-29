import '../../physics/hooks.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { OPT, V, clamp, gauss, rand } from '../../core/util.js';
import { camera, scene } from '../../core/renderer.js';
import { envUsers } from '../../world/sky.js';
import { LSHOT, baseY, level, seeded } from '../builder.js';
import { brkDyn } from '../hostage/kit.js';
import { BLXH, pxBlast, pxdWave } from '../physx/kit.js';
import { los } from '../../physics/rays.js';
import { SFX } from '../street/metro.js';
import { fxAdd } from '../../fx/effects.js';
import { FALLBACK, _mm, _tc, _zeroM, floorMat, makePool, matCol, spawnBit, updatePool } from '../../physics/debris.js';
import { clearPool } from '../../fx/feathers.js';
import { SNX, _wv, dustTexes, fbm3, spawnDust, windAt, windT } from '../../fx/wind.js';
import { hitPane, panes, screenUV, vec3, viewportSharedTexture } from '../../physics/glass.js';
import { kickVehicle, vehicles } from '../../physics/vehicles.js';
import { gustCol } from '../../world/dust.js';
import { flyers, liftFlyer } from '../../world/litter.js';
import { KC } from '../../cams/bulletCam.js';
import { G, P, actors, bots } from '../../game/state.js';
import { civs, scareCivs } from '../../actors/civilians.js';
import { damage } from '../../game/combat.js';
import { __set_hurtA, hurtA } from '../../game/player.js';
import { SM } from '../../game/slowmo.js';

/* ---------------- the container depot's oil: drums that leak when shot, spills that burn, and slow-motion explosions ---------------- */
// A round through a drum opens a leak; oil runs out of the hole and pools on the ground. Sparks, fire and blasts light the
// pools, fire cooks the drums next to it, and a drum that goes up throws the world into bullet time: a fireball, burning oil
// flung out, debris tumbling in slow motion and a shock wave that ripples out through the air, bending what is behind it.
const OIL = { drums: [], spills: [], waves: [], light: null, lightK: 0, live: false, drumIM: null, stumpIM: null, crackT: 0 };
const ENV_SRC = { name: 'বিস্ফোরণ', team: -2, isPlayer: false, kills: 0, pos: V(), alive: true };
const _ob = V(), _oc = V(), _od = V(), _oq = new THREE.Quaternion(), _om = new THREE.Matrix4(), _os = V(), _oe = new THREE.Euler();
// the slick: a dark, glossy, ragged-edged pool with a faint rainbow sheen
const oilTex = (() => {
  const S = 192, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S - .5, v = y / S - .5, r = Math.sqrt(u * u + v * v) * 2, a = Math.atan2(v, u);
    const n = fbm3(Math.cos(a) * 1.3 + 4.1, Math.sin(a) * 1.3, 2.7, 3) * .5 + .5, edge = clamp((1 - r) * 3.2 + (n - .5) * 1.6, 0, 1);
    const sheen = Math.max(0, SNX(u * 5, v * 5, 9.1)) * .5, i = (y * S + x) * 4;
    d[i] = 18 + sheen * 70; d[i + 1] = 14 + sheen * 50 * (1 + SNX(u * 3, v * 3, 2)); d[i + 2] = 12 + sheen * 90; d[i + 3] = 255 * Math.pow(edge, .7) * (.82 + .18 * n);
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(.5, 'rgba(255,120,40,.45)'); r.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const spillGeo = new THREE.CircleGeometry(1, 30); spillGeo.rotateX(-Math.PI / 2);
const spills = [];
for (let i = 0; i < 44; i++) {
  const mat = new THREE.MeshStandardMaterial({ map: oilTex, transparent: true, depthWrite: false, roughness: .06, metalness: .65, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -3 - (i % 4) });
  envUsers.push(mat);
  const m = new THREE.Mesh(spillGeo, mat); m.visible = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  const glow = new THREE.Mesh(spillGeo, new THREE.MeshBasicMaterial({ map: glowTex, ...fxAdd, opacity: 0 })); glow.visible = false; scene.add(glow);
  spills.push({ m, glow, on: false, x: 0, z: 0, r: 0, rT: 0, rMax: 2, burn: 0, burnt: false, src: null, flameAcc: 0, i });
}
// drops of oil: from the holes in a drum to the ground, or burning blobs thrown out by a blast
const dropIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 6, 4), new THREE.MeshStandardMaterial({ color: 0x17100a, roughness: .12, metalness: .55 }), 520);
dropIM.frustumCulled = false; dropIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(dropIM);
const drops = []; for (let i = 0; i < 520; i++) { dropIM.setMatrixAt(i, _zeroM); drops.push({ p: V(), v: V(), on: false, fire: false, drum: null, acc: 0 }); }
let dropI = 0, dropsLive = false;
// flames: additive wisps of the dust textures, white-hot to orange to a dull red as they rise
const flames = [];
for (let i = 0; i < 260; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexes[i % 3], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; s.v = V(); s.life = 0; s.max = 1; s.s0 = 0; s.s1 = 1; s.heat = 1; scene.add(s); flames.push(s); }
let flameI = 0;
function spawnFlame(p, v, s0, s1, life, heat = 1) {
  const s = flames[flameI++ % flames.length];
  s.position.copy(p); s.v.copy(v); s.life = s.max = life; s.s0 = s0; s.s1 = s1; s.heat = heat; s.material.rotation = rand(0, 6.28); s.visible = true; s.scale.setScalar(s0);
}
// blast debris: torn drum skin, chunks of concrete and glowing scraps, tumbling in bullet time
const blastBits = makePool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .55, metalness: .45 }), 700); blastBits.slow = .5;
// the shock wave: thin rings of disturbed air, and a shell that bends the picture behind it like a lens
const waveRingGeo = new THREE.RingGeometry(.955, 1, 96);
const waveRings = [];
for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(waveRingGeo, new THREE.MeshBasicMaterial({ color: 0xe6f2ff, ...fxAdd, opacity: 0 })); m.visible = false; scene.add(m); waveRings.push({ m, life: 0, max: 1, r0: 0, r1: 1, op: 0, face: false }); }
let waveRingI = 0;
function warpMat() {
  const { uniform, normalView } = THREE.TSL;
  const k = uniform(0), m = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: .1, metalness: 0, envMapIntensity: .25, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const rim = normalView.z.abs().oneMinus();
  m.emissiveNode = viewportSharedTexture(screenUV.add(normalView.xy.mul(rim).mul(k))).rgb.add(vec3(.05, .07, .09).mul(rim));
  m.warpK = k; return m;
}
const warps = [];
for (let i = 0; i < 4; i++) {
  let mat; try { mat = warpMat(); } catch { mat = new THREE.MeshBasicMaterial({ color: 0xcfe4ff, ...fxAdd, opacity: 0 }); }
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat); m.visible = false; m.renderOrder = 3; scene.add(m); warps.push({ m, on: false });
}

/* ---- the Hollywood blast: a white-hot flash that floods the street with light, a rolling fireball that cools from white to
   orange to deep red and turns into thick black smoke, a stem of fire lifting into a mushroom cap, sparks streaking out,
   burning scraps arcing away on smoke trails, a ring of dust racing along the ground, and a scorch mark left behind ---- */
function blxFireTex(seed) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S - .5, v = y / S - .5, r = Math.sqrt(u * u + v * v) * 2;
    const n = fbm3(u * 4 + seed, v * 4 - seed, seed * .31, 4) * .5 + .5, t = Math.abs(SNX(u * 7 + seed, v * 7, seed + 2));
    const a = Math.pow(clamp(1.12 - r * (.72 + .62 * n), 0, 1), 1.05), lum = clamp(.5 + .95 * n - .45 * t - .3 * r, .08, 1);
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = lum * 255; d[i + 3] = clamp(a * 300, 0, 255);
  }
  g.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function blxGradTex(stops, scorch) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  if (scorch) {
    const im = g.createImageData(S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S - .5, v = y / S - .5, r = Math.sqrt(u * u + v * v) * 2, n = fbm3(u * 6 + 9, v * 6 - 4, 2.2, 4) * .5 + .5;
      const a = clamp(1.05 - r * (.7 + .7 * n), 0, 1), i = (y * S + x) * 4;
      d[i] = 22 + 30 * n; d[i + 1] = 18 + 22 * n; d[i + 2] = 15 + 16 * n; d[i + 3] = clamp(Math.pow(a, .7) * 235, 0, 235);
    }
    g.putImageData(im, 0, 0);
  } else {
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    for (const [k, a] of stops) gr.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
// cauliflower billows: many round lumps, each lit on top and dark at its rim, packed inside a ragged ball, so a cloud of them reads as one rolling fireball
function blxBillowTex(seed, hi, mid, lo) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = seeded(seed * 977 + 13);
  const L = []; for (let i = 0; i < 34; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * S * .27, r = S * (.08 + .1 * R()) * (1.15 - d / (S * .5)); L.push([S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * .92, r]); }
  L.sort((p, q) => q[2] - p[2]);
  for (const [x, y, r] of L) {
    const gr = g.createRadialGradient(x - r * .3, y - r * .38, r * .05, x, y, r);
    gr.addColorStop(0, `rgba(${hi},${hi},${hi},1)`); gr.addColorStop(.55, `rgba(${mid},${mid},${mid},1)`); gr.addColorStop(.86, `rgba(${lo},${lo},${lo},.92)`); gr.addColorStop(1, `rgba(${lo},${lo},${lo},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
const BLX = { fire: [], hot: [], smoke: [], glow: [], trails: [], rings: [], scorch: [], sp: null, pf: null, light: null, lightK: 0, big: 1, shk: 0, flash: 0, el: null, live: false, fi: 0, hi: 0, si: 0, gi: 0, ti: 0, ri: 0, ci: 0, pi: 0, qi: 0 };
{
  const billF = [5, 17, 33].map(k => blxBillowTex(k, 255, 168, 52)), billS = [7, 21, 41].map(k => blxBillowTex(k, 236, 192, 150)), hotT = [5.3, 17.9].map(blxFireTex);
  const glowT = blxGradTex([[0, 1], [.25, .75], [.6, .18], [1, 0]]), puffT = blxGradTex([[0, .9], [.45, .55], [1, 0]]);
  const ringT = blxGradTex([[0, 0], [.55, 0], [.78, .22], [.93, 1], [1, 0]]), scorchT = blxGradTex(null, true);
  for (let i = 0; i < 240; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: billF[i % 3], transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; Object.assign(s, { v: V(), life: 0, max: 1, s0: 0, s1: 1, heat: 1, spin: 0, buoy: 3 }); scene.add(s); BLX.fire.push(s); }
  for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hotT[i % 2], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; Object.assign(s, { v: V(), life: 0, max: 1, s0: 0, s1: 1, heat: 1, spin: 0, buoy: 3 }); scene.add(s); BLX.hot.push(s); }
  for (let i = 0; i < 280; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: billS[i % 3], transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; Object.assign(s, { v: V(), life: 0, max: 1, s0: 0, s1: 1, wait: 0, age: 0, warm: 0, dark: .1, op: .9, buoy: 2, col: null, spin: 0, drag: 1.1 }); scene.add(s); BLX.smoke.push(s); }
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; Object.assign(s, { life: 0, max: 1, s0: 1, s1: 2 }); scene.add(s); BLX.glow.push(s); }
  const SPN = 520, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ ...fxAdd, side: THREE.FrontSide }), SPN);
  im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const list = []; for (let i = 0; i < SPN; i++) { im.setMatrixAt(i, _zeroM); im.setColorAt(i, _tc.set(1, 1, 1)); list.push({ p: V(), v: V(), life: 0, max: 1, on: false }); }
  scene.add(im); BLX.sp = { im, list, n: SPN, live: false };
  // the smoke tails behind the flying embers: soft puffs facing the camera, all in one draw
  const PFN = 1600, pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: puffT, transparent: true, depthWrite: false }), PFN);
  pm.frustumCulled = false; pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pm.renderOrder = 2;
  const pl = []; for (let i = 0; i < PFN; i++) { pm.setMatrixAt(i, _zeroM); pm.setColorAt(i, _tc.set(1, 1, 1)); pl.push({ p: V(), v: V(), life: 0, max: 1, s: 1, on: false }); }
  scene.add(pm); BLX.pf = { im: pm, list: pl, n: PFN, live: false };
  for (let i = 0; i < 40; i++) BLX.trails.push({ p: V(), v: V(), life: 0, on: false, fa: 0, sa: 0 });
  const ringG = new THREE.RingGeometry(.3, 1, 72); ringG.rotateX(-Math.PI / 2);
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ map: ringT, color: 0xffd9a8, ...fxAdd, opacity: 0 })); m.visible = false; m.renderOrder = 2; scene.add(m); BLX.rings.push({ m, life: 0, max: 1, r1: 1, op: 1 }); }
  const scG = new THREE.PlaneGeometry(1, 1); scG.rotateX(-Math.PI / 2);
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(scG, new THREE.MeshBasicMaterial({ map: scorchT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.visible = false; m.renderOrder = 1; scene.add(m); BLX.scorch.push(m); }
  BLX.light = new THREE.PointLight(0xffb36b, 0, 90, 1.5); BLX.light.position.set(0, -60, 0); scene.add(BLX.light);
  try { const el = document.createElement('div'); Object.assign(el.style, { position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', pointerEvents: 'none', zIndex: '3', opacity: '0', mixBlendMode: 'screen' }); document.body.appendChild(el); BLX.el = el; } catch { BLX.el = null; }
}
const _bz = V(0, 0, 1), _bd = V(), _bp = V(), _xq = new THREE.Quaternion(), _bs = V();
function blxFire(p, v, s0, s1, life, heat = 1, buoy = 3, hot = false) {
  const L = hot ? BLX.hot : BLX.fire, s = L[(hot ? BLX.hi++ : BLX.fi++) % L.length];
  s.position.copy(p); s.v.copy(v); Object.assign(s, { life, max: life, s0, s1, heat, buoy, spin: gauss() * (hot ? .9 : .35) }); s.material.rotation = rand(0, 6.28); s.scale.setScalar(s0); s.material.opacity = 0; s.visible = true; BLX.live = true;
}
function blxSmoke(p, v, s0, s1, life, o = {}) {
  const s = BLX.smoke[BLX.si++ % BLX.smoke.length];
  s.position.copy(p); s.v.copy(v); Object.assign(s, { life, max: life, s0, s1, wait: o.wait || 0, age: 0, warm: o.warm ?? 1, dark: o.dark ?? rand(.2, .36), op: o.op ?? .95, buoy: o.buoy ?? 2, col: o.col || null, spin: gauss() * .12, drag: o.drag ?? 1.1 });
  s.material.rotation = rand(0, 6.28); s.scale.setScalar(s0); s.material.opacity = 0; s.visible = !s.wait; BLX.live = true;
}
function blxSpark(p, v, life) {
  const S = BLX.sp, i = BLX.pi++ % S.n, o = S.list[i];
  o.p.copy(p); o.v.copy(v); o.life = o.max = life; o.on = true; S.live = BLX.live = true;
}
function blxPuff(p, v, s, life, g) {
  const F = BLX.pf, i = BLX.qi++ % F.n, o = F.list[i];
  o.p.copy(p); o.v.copy(v); o.s = s; o.life = o.max = life; o.on = true; F.im.setColorAt(i, _tc.setRGB(g, g * .98, g * .95)); F.live = BLX.live = true;
}
function blxTrail(p, v, life) { const t = BLX.trails[BLX.ti++ % BLX.trails.length]; t.p.copy(p); t.v.copy(v); t.life = life; t.on = true; t.fa = t.sa = 0; BLX.live = true; }
function blxRing(c, y, r1, life, op, col) { const r = BLX.rings[BLX.ri++ % BLX.rings.length]; r.m.position.set(c.x, y, c.z); r.m.scale.setScalar(.4); r.m.material.color.setHex(col); Object.assign(r, { life, max: life, r1, op }); r.m.visible = true; BLX.live = true; }

// ---- the volumetric fireball (Saimon, 2026-12-29: "volumetric ... like hollywood movie"): each ball is ray-marched through 3D noise,
// a white-yellow core lit from inside, orange billows, a dark brown crust, and as it ages it cools into thick black smoke ----
function blxVolMat() {
  const T = THREE.TSL, { Fn, Loop, If, Break, float, vec3, vec4, uniform, positionLocal, cameraPosition, modelWorldMatrixInverse, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, smoothstep, mix, clamp: tclamp, exp, max, sqrt, dot, normalize, length, pow } = T;
  const uAge = uniform(0), uHeat = uniform(1), uSeed = uniform(0), uFade = uniform(1);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const N = 20;
  const march = Fn(() => {
    const ro = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, rd = normalize(positionLocal.sub(ro));
    const b = dot(ro, rd), h = max(b.mul(b).sub(dot(ro, ro).sub(1)), 0), t0 = max(b.negate().sub(sqrt(h)), 0), t1 = b.negate().add(sqrt(h));
    const dt = t1.sub(t0).div(N), col = vec3(0).toVar(), tr = float(1).toVar(), t = t0.add(dt.mul(.5)).toVar();
    const age = uAge, cool = pow(float(1).sub(age), 1.6), seed = vec3(uSeed, uSeed.mul(1.7), uSeed.mul(.6));
    Loop(N, () => {
      If(tr.lessThan(.03), () => { Break(); });
      const p = ro.add(rd.mul(t)), r = length(p);
      // the billows: a lumpy surface rolling outward and up; inside it the ball is nearly solid
      const q = p.mul(1.8).add(seed).add(vec3(0, age.mul(-1.4), 0)).sub(normalize(p.add(1e-4)).mul(age.mul(.9)));
      const n = mx_fractal_noise_float(q, 3, 2.1, .5, 1.6);
      const f = float(1).sub(r.mul(1.05)).add(n.mul(.34));
      const d = smoothstep(0, .07, f).mul(4);
      If(d.greaterThan(.001), () => {
        // light from above: a second look a little toward the sky shades each lump, so the folds between them stay dark
        const n2 = mx_fractal_noise_float(q.add(vec3(.1, .22, .05)), 3, 2.1, .5, 1.6);
        const lit = tclamp(n.sub(n2).mul(3.5).add(.55), .12, 1.25);
        // the fire's skin: crinkled cells that glow, with dark gaps between them
        const cells = float(1).sub(smoothstep(.05, .55, mx_worley_noise_float(q.mul(15)))).mul(.6).add(float(1).sub(smoothstep(.1, .7, mx_worley_noise_float(q.mul(5.5)))).mul(.4)).mul(n.mul(.35).add(.85)); // flame filaments at two sizes, brighter on the lumps
        const reg = mx_noise_float(q.mul(.55).add(31));
        const fireAmt = tclamp(smoothstep(-.25, .3, reg).mul(cool.mul(1.5)).add(cool.sub(.78).mul(5)), 0, 1);
        const temp = uHeat.mul(cool).mul(tclamp(f.mul(3), 0, 1).mul(.6).add(.7));
        const fire = vec3(1.0, .2, .02).mul(temp.mul(1.35)).add(vec3(1.0, .6, .2).mul(pow(temp, 8).mul(.35))).mul(pow(cells, 1.3).add(.07)); // red channel kept near 1: brighter and the screen's tone curve bleaches orange to beige // kept below the point where the tone curve bleaches orange to beige // linear colours: deep orange, yellow-white only where it is hottest
        const smoke = vec3(.14, .137, .134).mul(lit).mul(mix(float(1), float(.6), age)).add(vec3(.45, .07, .008).mul(temp.mul(.35)));
        const a = float(1).sub(exp(d.mul(dt).mul(14).negate()));
        col.addAssign(tr.mul(a).mul(mix(smoke, fire, fireAmt)));
        tr.mulAssign(float(1).sub(a));
      });
      t.addAssign(dt);
    });
    const alpha = float(1).sub(tr).mul(uFade);
    return vec4(col.div(max(float(1).sub(tr), 1e-3)), alpha);
  });
  const out = march();
  m.colorNode = out.xyz; m.opacityNode = out.w;
  m.uAge = uAge; m.uHeat = uHeat; m.uSeed = uSeed; m.uFade = uFade; return m;
}
BLX.vol = [];
for (let i = 0; i < 14; i++) {
  let mat = null; try { mat = blxVolMat(); } catch (e) { mat = null; }
  if (!mat) break;
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mat); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m);
  BLX.vol.push({ m, v: V(), life: 0, max: 1, s0: 1, s1: 2, on: false, buoy: 1 });
}
BLX.vi = 0;
function blxVol(p, v, s0, s1, life, heat = 1, buoy = 1.5, wide = 1) {
  if (!BLX.vol.length) return;
  const o = BLX.vol[BLX.vi++ % BLX.vol.length];
  o.m.position.copy(p); o.v.copy(v); Object.assign(o, { life, max: life, s0, s1, buoy, wide, on: true }); o.m.scale.set(s0 * wide, s0, s0 * wide); o.m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
  const M = o.m.material; M.uAge.value = 0; M.uHeat.value = heat; M.uSeed.value = rand(0, 90); M.uFade.value = 0; o.m.visible = true; BLX.live = true;
}
function blxVolTick(dt) {
  let any = false;
  for (const o of BLX.vol) {
    if (!o.on) continue; any = true;
    if ((o.life -= dt) <= 0) { o.on = false; o.m.visible = false; continue; }
    const u = 1 - o.life / o.max, M = o.m.material;
    o.m.position.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-dt * 2.2)); o.v.y += dt * o.buoy * (.4 + u);
    const sc = o.s0 + (o.s1 - o.s0) * (1 - Math.pow(1 - u, 3.2)); o.m.scale.set(sc * o.wide, sc, sc * o.wide);
    M.uAge.value = u; M.uFade.value = Math.min(1, u / .03) * (u > .7 ? 1 - (u - .7) / .3 : 1);
  }
  return any;
}
function hollyBoom(c, big, R = 7) {
  const far = c.distanceTo(camera.position); if (far > 160) return;
  const n = OPT.fx ? 1 : .5, sb = Math.sqrt(big), gy = baseY(c.x, c.z);
  BLX.live = true;
  // the flash: a white core for a moment, and a light that throws the whole street into orange
  BLX.light.position.set(c.x, c.y + 1.6, c.z); BLX.lightK = 1; BLX.big = big;
  for (let k = 0; k < 2; k++) { const g = BLX.glow[BLX.gi++ % BLX.glow.length]; g.position.copy(c); Object.assign(g, { life: k ? .6 : .2, max: k ? .6 : .2, s0: (k ? 3 : 2) * big, s1: (k ? 16 : 10) * big }); g.material.color.setRGB(k ? 1.5 : 2.4, k ? .7 : 1.7, k ? .25 : .8); g.visible = true; }
  // the volumetric heart of it: a big ball and lumps bursting out of its sides, rolling up into a dark column
  if (BLX.vol.length && far < 140) {
    blxVol(_bp.set(c.x, c.y + .6 * big, c.z), _bs.set(0, 2.2 * sb, 0), 1.6 * big, 4.4 * big, 3.6, 1.08, 1.3, 1.35);
    const nl = OPT.fx ? 5 : 2;
    for (let i = 0; i < nl; i++) { const a = i / nl * 6.283 + rand(-.4, .4); blxVol(_bp.set(c.x + Math.cos(a) * 1.6 * big, c.y + rand(.1, .8) * big, c.z + Math.sin(a) * 1.6 * big), _bs.set(Math.cos(a) * rand(3.5, 6) * sb, rand(.5, 2.5) * sb, Math.sin(a) * rand(3.5, 6) * sb), 1.1 * big, rand(2.8, 3.6) * big, rand(2.8, 3.6), rand(1, 1.15), .9, 1.15); }
    if (OPT.fx) for (let k = 0; k < 2; k++) blxVol(_bp.set(c.x + gauss() * big, c.y + 2.2 * big, c.z + gauss() * big), _bs.set(gauss() * 1.5, rand(7, 10) * sb, gauss() * 1.5), 1.1 * big, rand(3.2, 4) * big, 4.4, .95, 2.0); // billows that climb into a column
  }
  // the fireball: a low, wide ball of rolling lumps that spreads out along the ground, yellow-white inside, orange, then a dark brown crust as it cools
  for (let i = 0; i < (BLX.vol.length ? 12 : 46) * big * n; i++) {
    const a = rand(0, 6.283), up = Math.abs(gauss()) * .55 + .1;
    _bd.set(Math.cos(a), up, Math.sin(a)).normalize();
    blxFire(_bp.set(c.x + _bd.x * rand(0, 1.2) * big, Math.max(gy + .6 * big, c.y + _bd.y * rand(0, 1) * big), c.z + _bd.z * rand(0, 1.2) * big), _bs.copy(_bd).multiplyScalar(rand(7, 17) * sb), rand(1.6, 2.4) * big, rand(5, 8.5) * big, rand(1.6, 2.8), rand(.9, 1.12), rand(1.2, 2.6));
  }
  // and a tower of it punching up out of the middle
  for (let i = 0; i < 16 * big * n; i++) blxFire(_bp.set(c.x + gauss() * .6 * big, c.y + rand(0, 1.5) * big, c.z + gauss() * .6 * big), _bs.set(gauss() * 1.6, rand(7, 15) * sb, gauss() * 1.6), rand(1.4, 2.2) * big, rand(4.5, 7.5) * big, rand(1.7, 2.8), rand(.85, 1.05), 3);
  // the hot heart of it, glowing through the lumps
  for (let i = 0; i < 18 * big * n; i++) { _bd.set(gauss(), Math.abs(gauss()) * .6 + .2, gauss()).normalize(); blxFire(_bp.copy(c).addScaledVector(_bd, rand(0, 1.6) * big), _bs.copy(_bd).multiplyScalar(rand(3, 8) * sb), rand(1.2, 1.8) * big, rand(4, 6.5) * big, rand(.8, 1.6), 1.1, 1.6, true); } // the glow of the fire through the billows
  // grey smoke boiling up round the edges of the fire and over it, then a dark cloud that hangs over the street
  for (let i = 0; i < 34 * big * n; i++) {
    const a = rand(0, 6.283); _bd.set(Math.cos(a), Math.abs(gauss()) * .7 + .2, Math.sin(a)).normalize();
    blxSmoke(_bp.set(c.x + _bd.x * rand(1.5, 3) * big, c.y + _bd.y * rand(.5, 2.5) * big, c.z + _bd.z * rand(1.5, 3) * big), _bs.copy(_bd).multiplyScalar(rand(4, 10) * sb).setY(rand(1.5, 6) * sb), rand(1.6, 2.6) * big, rand(5, 9) * big, rand(6, 10), { wait: rand(.06, .7), warm: .9, dark: rand(.22, .4), buoy: rand(1.4, 2.4), drag: 1.4 });
  }
  for (let i = 0; i < 14 * big * n; i++) {
    const a = i / (14 * big * n) * 6.283 + gauss() * .2;
    blxSmoke(_bp.set(c.x + Math.cos(a) * 1.5 * big, c.y + 3 * big, c.z + Math.sin(a) * 1.5 * big), _bs.set(Math.cos(a) * rand(2, 4) * sb, rand(7, 11) * sb, Math.sin(a) * rand(2, 4) * sb), rand(1.8, 2.6) * big, rand(6, 11) * big, rand(8, 12), { wait: rand(.7, 1.3), warm: .6, dark: rand(.1, .2), buoy: 1.2, drag: 1.5 });
  }
  // the ground shock: a ring of dust and grit that races out along the floor
  if (far < 110) {
    const dc = new THREE.Color().copy(matCol(floorMat) || FALLBACK.wall).lerp(new THREE.Color(.6, .56, .5), .55), cnt = Math.round(24 * n * sb);
    for (let i = 0; i < cnt; i++) {
      const a = i / cnt * 6.283 + rand(0, .3);
      blxSmoke(_bp.set(c.x + Math.cos(a) * .8, gy + .45, c.z + Math.sin(a) * .8), _bs.set(Math.cos(a), .06, Math.sin(a)).multiplyScalar(rand(14, 22) * sb), rand(.7, 1.1) * big, rand(3.4, 5.4) * big, rand(2.4, 3.6), { warm: 0, col: dc, op: .75, buoy: .5, drag: 2.6 });
    }
    blxRing(c, gy + .06, R * 1.5, .6, .9, 0xffe2b8); blxRing(c, gy + .1, R * 1.1, .38, 1, 0xfff3dc);
  }
  // sparks: white-hot streaks thrown in every direction, falling and bouncing as they cool
  for (let i = 0; i < 120 * big * n; i++) {
    _bd.set(gauss(), Math.abs(gauss()) + .2, gauss()).normalize();
    blxSpark(c, _bs.copy(_bd).multiplyScalar(rand(8, 32) * sb), rand(.5, 1.8));
  }
  // burning embers shot out in long straight lines, each dragging a white smoke tail
  for (let i = 0; i < Math.round((6 + 4 * big) * n); i++) { const a = rand(0, 6.283), up = rand(.15, .85); blxTrail(_bp.copy(c).setY(c.y + .5 * big), _bs.set(Math.cos(a) * (1 - up * .6), up, Math.sin(a) * (1 - up * .6)).normalize().multiplyScalar(rand(16, 28) * sb), rand(1.1, 2)); }
  // the scorch mark it leaves
  const m = BLX.scorch[BLX.ci++ % BLX.scorch.length]; m.position.set(c.x, gy + .018, c.z); m.rotation.y = rand(0, 6.28); m.scale.setScalar(R * rand(.55, .7) * Math.min(1.3, big)); m.visible = true;
  // the camera: a jolt that shakes it, and (effects on) a flash across the screen
  BLX.shk = Math.max(BLX.shk, clamp(1.25 - far / 48, 0, 1) * Math.min(big, 1.6));
  if (BLX.el && OPT.fx && far < 70) {
    _bp.copy(c).project(camera); const on = _bp.z < 1, x = on ? clamp((_bp.x * .5 + .5) * 100, -20, 120) : 50, y = on ? clamp((-_bp.y * .5 + .5) * 100, -20, 120) : 50;
    BLX.el.style.background = `radial-gradient(circle at ${x}% ${y}%, rgba(255,246,220,.95), rgba(255,170,70,.55) 22%, rgba(255,120,40,.18) 48%, rgba(0,0,0,0) 78%)`;
    BLX.flash = Math.max(BLX.flash, clamp(1.15 - far / 70, 0, 1) * (on ? 1 : .45));
  }
}
// a burning wreck: flames licking up out of it and a column of black smoke
function blxBurn(p, k, dt) {
  if (Math.random() < dt * 14 * k) blxFire(_bp.set(p.x + gauss() * .6, p.y + rand(0, .4), p.z + gauss() * .6), _bs.set(gauss() * .3, rand(1.5, 3), gauss() * .3), rand(.35, .6), rand(1.1, 1.9) * k, rand(.6, 1.1), .9, 3);
  if (Math.random() < dt * 8 * k) blxFire(_bp.set(p.x + gauss() * .5, p.y + rand(0, .3), p.z + gauss() * .5), _bs.set(gauss() * .3, rand(1.2, 2.4), gauss() * .3), rand(.4, .7), rand(1.2, 2) * k, rand(.4, .7), 1, 2, true);
  if (Math.random() < dt * 5 * k) blxSmoke(_bp.set(p.x + gauss() * .4, p.y + 1.2, p.z + gauss() * .4), _bs.set(gauss() * .3, rand(1.8, 3), gauss() * .3), rand(.7, 1), rand(3.5, 5.5), rand(4, 6), { warm: .6, dark: rand(.08, .16), buoy: 1.4, op: .85 });
}
function blxClear() {
  for (const L of [BLX.fire, BLX.hot, BLX.smoke, BLX.glow]) for (const s of L) { s.visible = false; if (s.wait) s.wait = 0; }
  for (const o of BLX.vol || []) { o.on = false; o.m.visible = false; }
  for (const t of BLX.trails) t.on = false; for (const r of BLX.rings) r.m.visible = false; for (const m of BLX.scorch) m.visible = false;
  for (const S of [BLX.sp, BLX.pf]) { for (let i = 0; i < S.n; i++) { S.list[i].on = false; S.im.setMatrixAt(i, _zeroM); } S.im.instanceMatrix.needsUpdate = true; S.live = false; }
  BLX.lightK = 0; BLX.light.intensity = 0; BLX.shk = 0; BLX.flash = 0; if (BLX.el) BLX.el.style.opacity = '0'; BLX.live = false;
}
function blxTick(dt) {
  if (BLX.flash > 0 || (BLX.el && BLX.el.style.opacity !== '0')) { BLX.flash = Math.max(0, BLX.flash - dt * 5); if (BLX.el) BLX.el.style.opacity = String(Math.round(BLX.flash * BLX.flash * 100) / 100); }
  if (BLX.lightK > 0) { BLX.lightK = Math.max(0, BLX.lightK - dt * .75); BLX.light.intensity = 1500 * BLX.big * BLX.lightK * BLX.lightK * (.82 + .18 * Math.sin(windT * 41)); if (BLX.lightK <= 0) BLX.light.intensity = 0; }
  if (BLX.shk > 0) { if (G.mode === 'play' && !KC.on) { P.punchP += gauss() * BLX.shk * .011; P.punchY += gauss() * BLX.shk * .011; } BLX.shk = Math.max(0, BLX.shk - dt * 2.4); }
  if (!BLX.live) return;
  let any = BLX.lightK > 0;
  if (blxVolTick(dt)) any = true;
  for (const g of BLX.glow) {
    if (!g.visible) continue; any = true;
    if ((g.life -= dt) <= 0) { g.visible = false; continue; }
    const u = 1 - g.life / g.max; g.scale.setScalar(g.s0 + (g.s1 - g.s0) * Math.sqrt(u)); g.material.opacity = Math.pow(1 - u, 1.6);
  }
  for (const s of BLX.fire) { // the billows: opaque lumps that cool from yellow-white to orange to a dark brown crust, then thin out
    if (!s.visible) continue; any = true;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max;
    s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 3.2)); s.v.y += dt * s.buoy * (.3 + u);
    s.scale.setScalar(s.s0 + (s.s1 - s.s0) * (1 - Math.pow(1 - u, 4.5)));
    const T = s.heat * Math.pow(1 - u, .85);
    s.material.color.setRGB(.36 + 3 * T, .08 + 1.62 * T * T, .02 + .55 * T * T * T);
    s.material.opacity = (u < .04 ? u / .04 : 1) * (u > .55 ? Math.pow(1 - (u - .55) / .45, 1.2) : 1);
    s.material.rotation += dt * s.spin;
  }
  for (const s of BLX.hot) {
    if (!s.visible) continue; any = true;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max;
    s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 3.6)); s.v.y += dt * s.buoy;
    s.scale.setScalar(s.s0 + (s.s1 - s.s0) * Math.sqrt(u));
    const T = s.heat * (1 - u); s.material.color.setRGB(clamp(.5 + 1.1 * T, 0, 1.6), clamp(.9 * T - .2, .03, .9), clamp(.8 * T - .55, 0, .3));
    s.material.opacity = (u < .06 ? u / .06 : 1) * Math.pow(1 - u, 1.1) * .7;
    s.material.rotation += dt * s.spin;
  }
  for (const s of BLX.smoke) {
    if (!s.visible) { if (s.wait > 0 && (s.wait -= dt) <= 0) { s.visible = true; any = true; } else if (s.wait > 0) any = true; continue; }
    any = true;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max; s.age += dt;
    s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * s.drag)); s.v.y += dt * s.buoy * (1 - u);
    if (u > .15) { windAt(s.position.x, s.position.y, s.position.z); s.position.addScaledVector(_wv, dt * .5 * u); }
    s.scale.setScalar((s.s0 + (s.s1 - s.s0) * (1 - Math.pow(1 - u, 2.2))) * (1 + .05 * Math.sin(s.age * 1.3 + s.id)));
    if (s.col) s.material.color.copy(s.col);
    else { const w = s.warm * clamp(1 - s.age / 1.4, 0, 1), k = s.dark * (1 - .35 * u); s.material.color.setRGB(k + w * .9, k + w * .42, k + w * .14); }
    s.material.opacity = s.op * (u < .06 ? u / .06 : 1) * Math.pow(1 - u, 1.2);
    s.material.rotation += dt * s.spin;
  }
  const S = BLX.sp;
  if (S.live) {
    let live = false;
    for (let i = 0; i < S.n; i++) {
      const o = S.list[i]; if (!o.on) continue;
      if ((o.life -= dt) <= 0) { o.on = false; S.im.setMatrixAt(i, _zeroM); continue; }
      live = true; o.v.y -= 9.8 * .7 * dt; o.v.multiplyScalar(Math.exp(-dt * 1.3)); o.p.addScaledVector(o.v, dt);
      const fl = baseY(o.p.x, o.p.z); if (o.p.y < fl) { o.p.y = fl; o.v.y = Math.abs(o.v.y) * .35; o.v.x *= .5; o.v.z *= .5; }
      const sp = o.v.length(), k = o.life / o.max; if (sp > 1e-3) _xq.setFromUnitVectors(_bz, _bd.copy(o.v).divideScalar(sp));
      _mm.compose(o.p, _xq, _bs.set(.035 * k + .01, .035 * k + .01, clamp(sp * .035, .06, 1.1))); S.im.setMatrixAt(i, _mm);
      S.im.setColorAt(i, _tc.setRGB(1.2 + 2.4 * k, .3 + 1.7 * k * k, .05 + 1.1 * k * k * k));
    }
    S.im.instanceMatrix.needsUpdate = true; if (S.im.instanceColor) S.im.instanceColor.needsUpdate = true; S.live = live; any = any || live;
  }
  for (const t of BLX.trails) {
    if (!t.on) continue; any = true;
    t.v.y -= 9.8 * .45 * dt; t.v.multiplyScalar(Math.exp(-dt * .5)); t.p.addScaledVector(t.v, dt); t.life -= dt;
    const fl = baseY(t.p.x, t.p.z);
    if (t.p.y < fl + .05 || t.life <= 0) { t.on = false; for (let k = 0; k < 6; k++) blxSpark(_bp.set(t.p.x, Math.max(fl, t.p.y) + .1, t.p.z), _bs.set(gauss() * 3, rand(1, 4), gauss() * 3), rand(.3, .7)); continue; }
    t.fa += dt; while (t.fa > .06) { t.fa -= .06; blxFire(t.p, _bs.set(gauss() * .2, .4, gauss() * .2), .25, .6, .25, 1.15, 1, true); }
    t.sa += dt; const step = .012; while (t.sa > step) { t.sa -= step; blxPuff(_bp.copy(t.p).addScaledVector(t.v, -t.sa), _bs.set(gauss() * .12, .2, gauss() * .12), rand(.24, .32), rand(.7, 1.1), rand(.58, .72)); }
  }
  const F = BLX.pf;
  if (F.live) {
    let live = false;
    for (let i = 0; i < F.n; i++) {
      const o = F.list[i]; if (!o.on) continue;
      if ((o.life -= dt) <= 0) { o.on = false; F.im.setMatrixAt(i, _zeroM); continue; }
      live = true; const u = 1 - o.life / o.max; o.p.addScaledVector(o.v, dt);
      const sc = o.s * (1 + 2.2 * Math.sqrt(u)) * (u > .6 ? 1 - (u - .6) / .4 : 1);
      _mm.compose(o.p, camera.quaternion, _bs.set(sc, sc, sc)); F.im.setMatrixAt(i, _mm);
    }
    F.im.instanceMatrix.needsUpdate = true; if (F.im.instanceColor) F.im.instanceColor.needsUpdate = true; F.live = live; any = any || live;
  }
  for (const r of BLX.rings) {
    if (!r.m.visible) continue; any = true;
    if ((r.life -= dt) <= 0) { r.m.visible = false; continue; }
    const u = 1 - r.life / r.max; r.m.scale.setScalar(.4 + (r.r1 - .4) * (1 - Math.pow(1 - u, 2.6))); r.m.material.opacity = r.op * Math.pow(1 - u, 1.4);
  }
  BLX.live = any;
}
// the blast throws real pieces too, as NVIDIA PhysX bodies (Rapier when PhysX cannot load): they tumble, bounce off cars and walls and lie where they land until the round ends
function blxPieces(c, mat, list, out) {
  for (const [geo, hx, hy, hz, kg] of list) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true;
    m.position.set(c.x + gauss() * .5, c.y + rand(.2, .9), c.z + gauss() * .5); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); level.add(m);
    const a = rand(0, 6.283), sp = rand(5, 11) * out;
    brkDyn(m, hx, hy, hz, kg, V(Math.cos(a) * sp, rand(5, 12) * Math.sqrt(out), Math.sin(a) * sp), V(gauss() * 9, gauss() * 9, gauss() * 9), { own: true, bounce: .3 });
  }
}
function blxCarPieces(v, c, pm) {
  const kg = v.mass * 1000, big = kg > 3000, paint = new THREE.MeshStandardMaterial({ color: (pm && pm.color ? pm.color.clone() : new THREE.Color(0x8a8a8a)).multiplyScalar(rand(.35, .7)), roughness: .62, metalness: .5, side: THREE.DoubleSide });
  const list = [];
  for (let i = 0; i < (big ? 9 : 6); i++) { const a = rand(.5, 1.25), b = rand(.035, .06), d = rand(.4, .95); list.push([new THREE.BoxGeometry(a, b, d), a / 2, Math.max(b / 2, .04), d / 2, rand(14, 32)]); }
  blxPieces(c, paint, list, big ? 1.1 : 1);
  const tyre = new THREE.CylinderGeometry(.34, .34, .22, 14); tyre.rotateZ(Math.PI / 2);
  blxPieces(c, BLX.rubber || (BLX.rubber = new THREE.MeshStandardMaterial({ color: 0x151414, roughness: .9 })), [[tyre, .11, .34, .34, 22]].concat(big ? [[tyre, .11, .34, .34, 22]] : []), .8);
}
BLXH.car = blxCarPieces; BLXH.burn = blxBurn; // the PhysX kit calls these for a car going up and a burning wreck

function oilClear() {
  blxClear();
  for (const s of spills) { s.on = false; s.m.visible = false; s.glow.visible = false; }
  for (let i = 0; i < drops.length; i++) { drops[i].on = false; dropIM.setMatrixAt(i, _zeroM); } dropIM.instanceMatrix.needsUpdate = true; dropsLive = false;
  for (const f of flames) f.visible = false;
  for (const r of waveRings) r.m.visible = false;
  for (const w of warps) { w.on = false; w.m.visible = false; }
  clearPool(blastBits); OIL.waves.length = 0; OIL.live = false; OIL.lightK = 0;
  if (OIL.light) OIL.light.intensity = 0;
}
// a new level: forget the last one's drums (their meshes went with the level)
function oilForget() { oilClear(); OIL.drums.length = 0; OIL.light = null; OIL.drumIM = OIL.stumpIM = null; OIL.cranes = []; }

/* ---- drums, tank wagons and the fuel bowser: what can burn, and how hard it goes up ---- */
const OIL_KIND = {
  drum: { hp: 120, oil: 1, leaks: 4, R: 6.5, big: 1, chain: 3.6, rMax: 2.2, spark: .1 },
  tank: { hp: 420, oil: 4, leaks: 7, R: 11, big: 1.8, chain: 7, rMax: 4.6, spark: .04 },
  bowser: { hp: 330, oil: 3, leaks: 6, R: 10, big: 1.6, chain: 6.5, rMax: 4, spark: .05 },
};
function addOilDrum(kind, x, z, box, o = {}) {
  const K = OIL_KIND[kind];
  const d = { kind, K, x, z, box, h0: box.max.y, hp: K.hp, oil: K.oil, leaks: [], state: 0, cook: 0, fireT: 0, src: null, spill: null, col: o.col || new THREE.Color(0xb3261e), inst: o.inst ?? -1, mesh: o.mesh || null, mat: o.mat || null, mat0: o.mat ? o.mat.color.clone() : null, top: o.top || box.max.y };
  box.oil = d; OIL.drums.push(d); return d;
}
function drumMatrix(d, on) {
  if (d.inst < 0 || !OIL.drumIM) return;
  if (on) { _om.compose(_ob.set(d.x, .46, d.z), _oq.setFromEuler(_oe.set(0, d.inst * 1.7, 0)), _os.set(1, 1, 1)); OIL.drumIM.setMatrixAt(d.inst, _om); OIL.stumpIM.setMatrixAt(d.inst, _zeroM); }
  else { OIL.drumIM.setMatrixAt(d.inst, _zeroM); _om.compose(_ob.set(d.x, .2, d.z), _oq.setFromEuler(_oe.set(rand(-.2, .2), rand(0, 6), rand(-.2, .2))), _os.set(1.1, 1, 1.1)); OIL.stumpIM.setMatrixAt(d.inst, _om); }
  OIL.drumIM.instanceMatrix.needsUpdate = true; OIL.stumpIM.instanceMatrix.needsUpdate = true;
}
// a new round: every drum full and whole again, the yard clean
function oilRound() {
  oilClear();
  for (const d of OIL.drums) {
    Object.assign(d, { hp: d.K.hp, oil: d.K.oil, state: 0, cook: 0, fireT: 0, src: null, spill: null }); d.leaks.length = 0; d.box.max.y = d.h0;
    drumMatrix(d, true);
    if (d.mesh) { d.mesh.position.set(d.mesh.userData.x, 0, d.mesh.userData.z); d.mesh.rotation.set(0, d.mesh.userData.ry, 0); }
    if (d.mat) { d.mat.color.copy(d.mat0); d.mat.roughness = d.mat.userData.r0; }
  }
  for (const c of OIL.cranes || []) { c.ax = c.az = c.wx = c.wz = 0; }
}
const srcOk = s => s && (s.isPlayer || s.team === 0 || s.team === 1) ? s : null;
function oilHit(hit, dir, w, src) {
  const d = hit.box !== 'floor' && hit.box && hit.box.oil;
  if (!d) {
    if (hit.box === 'floor') for (const s of spills) if (s.on && !s.burnt && Math.hypot(hit.p.x - s.x, hit.p.z - s.z) < s.r * .9) { oilSplash(hit.p, _od.set(0, 1, 0), 10, s.burn > 0); if (s.burn <= 0 && Math.random() < .05) igniteSpill(s, src); break; }
    return;
  }
  if (d.state === 2) return;
  if (d.kind !== 'drum' && hit.p.y < 1.2) return; // the wagon's frame and wheels, not the tank
  d.hp -= (w && w.dmg) || 20; if (srcOk(src)) d.src = src;
  if (d.oil > 0 && d.leaks.length < d.K.leaks) d.leaks.push({ p: hit.p.clone().addScaledVector(hit.n, .02), n: hit.n.clone(), acc: 0 });
  oilSplash(hit.p, hit.n, 7, false);
  if (d.state === 0 && d.hp <= 0) cookOff(d, .05);
  else if (d.state === 0 && Math.random() < d.K.spark) cookOff(d, d.kind === 'drum' ? 2.4 : 3.2); // a spark lit the oil at the hole
  else if (d.state === 1 && d.hp <= 0) d.cook = Math.min(d.cook, .05);
  OIL.live = true;
}
function cookOff(d, t) { if (d.state !== 0) return; d.state = 1; d.cook = t; OIL.live = true; }
function oilSplash(p, n, k, fire) {
  for (let i = 0; i < k; i++) {
    const o = drops[dropI++ % drops.length];
    o.p.copy(p); o.v.copy(n).multiplyScalar(rand(.8, 2.4)).add(_od.set(gauss() * 1.2, rand(.6, 2.4), gauss() * 1.2));
    o.on = true; o.fire = fire && i < 2; o.drum = null; o.acc = 0;
  }
  dropsLive = true; OIL.live = true;
}
function newSpill(x, z, rMax) {
  let s = spills.find(q => !q.on); if (!s) s = spills.reduce((a, b) => (a.burn > 0 ? b : a.r < b.r ? a : b));
  Object.assign(s, { on: true, x, z, r: .05, rT: .05, rMax, burn: 0, burnt: false, src: null, flameAcc: 0 });
  s.m.position.set(x, .022 + s.i * .0006, z); s.m.rotation.y = rand(0, 6.28); s.m.scale.setScalar(.05); s.m.visible = true; s.m.material.color.setHex(0xffffff);
  s.glow.position.set(x, .05 + s.i * .0006, z); s.glow.visible = false; s.glow.material.opacity = 0;
  return s;
}
function igniteSpill(s, src) { if (!s.on || s.burnt || s.burn > 0) return; s.burn = 7 + s.r * 2.2; s.src = srcOk(src); s.glow.visible = true; OIL.live = true; }

/* ---- the explosion ---- */
function explodeOil(d) {
  if (d.state === 2) return;
  d.state = 2; d.leaks.length = 0;
  const K = d.K, big = K.big, c = V(d.x, d.kind === 'drum' ? .6 : d.kind === 'veh' ? 1.1 : 2.3, d.z), from = V(d.x, d.box.max.y + .3, d.z);
  const src = d.src || ENV_SRC;
  pxBlast(c, 6.5 * big, 7 * big);
  if (d.kind === 'drum') { drumMatrix(d, false); d.box.max.y = d.box.min.y + .42; }
  if (d.kind === 'drum') { const lid = new THREE.CylinderGeometry(.29, .29, .03, 16), half = new THREE.CylinderGeometry(.29, .29, .45, 12, 1, true, 0, 3.6); blxPieces(c, new THREE.MeshStandardMaterial({ color: d.col.clone().multiplyScalar(.45), roughness: .7, metalness: .45, side: THREE.DoubleSide }), [[lid, .29, .03, .29, 3], [half, .22, .22, .22, 8]], .9); } // the lid and a torn half of the drum, on PhysX
  if (d.mat) { d.mat.color.setHex(0x17120e); d.mat.roughness = 1; d.fireT = 14; }
  if (d.mesh) { d.mesh.position.y = .12; d.mesh.rotation.z = rand(-.06, .06); d.mesh.rotation.x = rand(-.04, .04); }
  // flash, fireball, smoke, sparks, burning scraps, ground shock and scorch
  hollyBoom(c, big, K.R);
  // debris: torn skin, scraps that glow, bits of the slab under it
  const skin = d.col, fcol = matCol(floorMat) || FALLBACK.wall;
  for (let i = 0; i < 46 * big; i++) {
    _od.set(gauss(), Math.abs(gauss()) + .35, gauss()).normalize().multiplyScalar(rand(4, 15) * Math.sqrt(big));
    const k = Math.random(), s = rand(.05, .2) * (k < .5 ? 1 : .6);
    if (k < .5) spawnBit(blastBits, c, _od, s * rand(1, 2.2), s * .1, s * rand(.8, 1.6), _tc.copy(skin).multiplyScalar(Math.random() < .4 ? .25 : rand(.6, 1)), rand(8, 14), null);
    else if (k < .75) spawnBit(blastBits, c, _od, s * .35, s * .35, s * rand(.5, 1.2), _tc.setRGB(5, 2.2, .6), rand(.3, 1.2), null);
    else spawnBit(blastBits, _ob.set(c.x, .1, c.z), _od, s, s * .7, s * .9, _tc.copy(fcol).multiplyScalar(rand(.6, 1)), rand(8, 14), null);
  }
  // the shock wave
  const wv = { c: c.clone(), R: K.R, big, t: 0, speed: 24, src, from, hit: new Set(), rk: 0, dacc: 0, warp: warps.find(w => !w.on) || null, panes: new Set(), cars: new Set() };
  if (wv.warp) { wv.warp.on = true; wv.warp.m.visible = true; wv.warp.m.position.copy(c); wv.warp.m.scale.setScalar(.3); }
  OIL.waves.push(wv);
  // burning oil flung out, and what is left of it pooled and burning where it stood
  for (let i = 0; i < 5 * big; i++) {
    const o = drops[dropI++ % drops.length]; o.p.copy(c); o.v.set(gauss() * 5, rand(3, 7), gauss() * 5).multiplyScalar(Math.sqrt(big)); o.on = true; o.fire = true; o.drum = null; o.acc = 0;
  }
  dropsLive = true;
  const left = d.spill && d.spill.on ? d.spill : newSpill(d.x + gauss() * .3, d.z + gauss() * .3, K.rMax);
  left.rT = Math.max(left.rT, K.rMax * .8); left.rMax = Math.max(left.rMax, K.rMax); left.burn = 0; left.burnt = false; igniteSpill(left, src);
  for (const s of spills) if (s.on && Math.hypot(s.x - d.x, s.z - d.z) < K.R * .7 + s.r) igniteSpill(s, src);
  // drums nearby go up a moment later, one after another
  for (const e of OIL.drums) if (e !== d && e.state < 2) { const r = Math.hypot(e.x - d.x, e.z - d.z); if (r < K.chain) { if (e.state === 0) { e.state = 1; e.cook = .2 + r * .09; } else e.cook = Math.min(e.cook, .2 + r * .09); if (!e.src) e.src = d.src; } }
  SFX.blast(c, big);
  startBlastSlowmo(c);
  scareCivs(c, 34);
  for (const b of bots) if (b.alive && b.pos.distanceTo(c) < 30 && !b.target) { b.lastKnown = c.clone(); b.lastSeen = G.time - 2; b.alertT = G.time; }
  if (LSHOT) LSHOT(c, 30);
  OIL.live = true;
}
function startBlastSlowmo(c) {
  if (G.mode !== 'play' || KC.on || c.distanceTo(camera.position) > 60) return;
  const was = SM.t > 0; SM.lo = .2; SM.dur = 3.4; SM.t = was ? SM.dur * .93 : SM.dur;
}
function waveRing(c, y, r1, life, op, face) {
  const r = waveRings[waveRingI++ % waveRings.length];
  r.m.position.set(c.x, y, c.z); if (face) r.m.lookAt(camera.position); else r.m.rotation.set(-Math.PI / 2, 0, 0);
  Object.assign(r, { life, max: life, r0: .4, r1, op, face }); r.m.scale.setScalar(.4); r.m.material.opacity = op; r.m.visible = true;
}
// the front of the wave reaches someone: knocked about, hurt if nothing stood in the way
function waveHits(w, a, d) {
  const k = 1 - d / w.R, chest = a.isPlayer ? a.head() : a.chest();
  const open = los(w.from, chest) || los(w.c, chest);
  if (a.isPlayer) {
    const sh = clamp(1.6 - d / w.R, 0, 1.3) * w.big;
    P.punchP += .07 * sh; P.punchY += gauss() * .06 * sh; __set_hurtA(Math.min(1, hurtA + .25 * sh));
    if (open && d < w.R * 1.2) { _od.subVectors(P.pos, w.c).setY(0).normalize(); P.vel.addScaledVector(_od, 9 * clamp(k + .2, 0, 1) * w.big); P.vel.y = Math.max(P.vel.y, 3.5 * clamp(k + .3, 0, 1)); P.onGround = false; }
  }
  if (d >= w.R || !open) return;
  let src = w.src;
  if (a === src) src = ENV_SRC; else if (src !== ENV_SRC && !a.isCiv && a.team === src.team) return; // no friendly fire
  ENV_SRC.pos.copy(w.c);
  damage(a, (25 + 160 * Math.pow(k, 1.2)) * w.big, src, 'body', 'বিস্ফোরণ', .25);
}

/* ---- every frame ---- */
function updateOil(dt) {
  blxTick(dt);
  if (OIL.light && OIL.lightK > 0) { OIL.lightK = Math.max(0, OIL.lightK - dt * 2.2); OIL.light.intensity = 320 * OIL.lightBig * OIL.lightK * OIL.lightK; }
  updateCranes(dt);
  if (!OIL.live) return;
  let any = false;
  // drums: leaking, cooking, going up
  for (const d of OIL.drums) {
    if (d.state === 2) { if (d.fireT > 0) { d.fireT -= dt; any = true; if (Math.random() < dt * 18) spawnFlame(_ob.set(d.x + gauss() * 2.5, d.top + .2, d.z + gauss() * .6), _od.set(gauss() * .3, rand(1, 2.2), gauss() * .3), rand(.4, .7), rand(1.2, 2), rand(.6, 1.1), .8); } continue; }
    if (d.leaks.length && d.oil > 0) {
      any = true;
      for (const l of d.leaks) {
        l.acc += dt * 30;
        while (l.acc > 1 && d.oil > 0) {
          l.acc--; d.oil -= .0045 * (d.kind === 'drum' ? 1 : .8);
          const o = drops[dropI++ % drops.length]; o.p.copy(l.p); o.v.copy(l.n).multiplyScalar(rand(.7, 1.5)).add(_od.set(gauss() * .12, rand(-.1, .15), gauss() * .12)); o.on = true; o.fire = d.state === 1; o.drum = d; o.acc = 0; dropsLive = true;
        }
      }
    }
    if (d.state === 1) {
      any = true; d.cook -= dt;
      // the fire takes hold at the holes and on top
      if (Math.random() < dt * 40) { const l = d.leaks.length ? d.leaks[Math.floor(Math.random() * d.leaks.length)].p : _oc.set(d.x, d.top, d.z); spawnFlame(_ob.copy(l).add(_od.set(gauss() * .1, .1, gauss() * .1)), _od.set(gauss() * .3, rand(.8, 1.8), gauss() * .3), rand(.18, .3), rand(.6, 1.1), rand(.4, .8), .9); }
      if (d.cook <= 0) explodeOil(d);
    }
  }
  // oil in the air
  if (dropsLive) {
    let live = false;
    for (let i = 0; i < drops.length; i++) {
      const o = drops[i]; if (!o.on) continue; live = true;
      o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt);
      if (o.fire) { o.acc += dt; if (o.acc > .03) { o.acc = 0; spawnFlame(o.p, _od.set(0, .4, 0), .25, .6, .35, 1); } }
      if (o.p.y <= .02) {
        o.on = false; dropIM.setMatrixAt(i, _zeroM);
        if (o.drum) { // feed the pool under the drum it came from
          const d = o.drum; if (!d.spill || !d.spill.on) d.spill = newSpill(o.p.x * .6 + d.x * .4, o.p.z * .6 + d.z * .4, d.K.rMax);
          const s = d.spill; s.vol = (s.vol || 0) + .0045; s.rT = Math.min(s.rMax, Math.max(s.rT, .35 + 2.1 * Math.sqrt(s.vol)));
          if (o.fire) igniteSpill(s, d.src);
        } else if (o.fire) { const s = newSpill(o.p.x, o.p.z, rand(.6, 1.2)); s.rT = s.rMax; igniteSpill(s, null); }
        continue;
      }
      _om.compose(o.p, _oq.identity(), _os.set(1, 1 + Math.min(2.5, Math.abs(o.v.y) * .4), 1)); dropIM.setMatrixAt(i, _om);
    }
    dropIM.instanceMatrix.needsUpdate = true; dropsLive = live; any = any || live;
  }
  // pools: spread, burn, burn out
  let burning = 0;
  for (const s of spills) {
    if (!s.on) continue;
    if (s.r < s.rT) { s.r = Math.min(s.rT, s.r + dt * (s.burn > 0 ? 2.4 : .9)); s.m.scale.setScalar(s.r); s.glow.scale.setScalar(s.r * 1.25); any = true; }
    if (s.burn <= 0) continue;
    any = true; burning++; s.burn -= dt;
    const life = clamp(s.burn / 3, 0, 1);
    s.glow.material.opacity = (.55 + .25 * SNX(windT * 3, s.i, 0)) * life;
    s.flameAcc += dt * (8 + s.r * s.r * 9) * life;
    while (s.flameAcc > 1) { s.flameAcc--; const a = rand(0, 6.28), rr = Math.sqrt(Math.random()) * s.r * .9; spawnFlame(_ob.set(s.x + Math.cos(a) * rr, .1, s.z + Math.sin(a) * rr), _od.set(gauss() * .3, rand(1.2, 2.6), gauss() * .3), rand(.25, .5), rand(.9, 1.8) * (.7 + .3 * life), rand(.5, 1.1), 1); }
    if (Math.random() < dt * 2 * life) spawnDust(_ob.set(s.x + gauss() * s.r * .4, 1.6, s.z + gauss() * s.r * .4), _od.set(0, 1, 0), _tc.setRGB(.13, .12, .11), 1.4 + s.r * .4);
    // the fire burns whoever stands in it, cooks the drums at its edge and runs into pools it touches
    for (const a of actors) if (a.alive && Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < s.r * .85 && a.pos.y < .6) fireHurt(a, s, dt);
    for (const a of civs) if (a.alive && a.root.visible && Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < s.r * .85) fireHurt(a, s, dt);
    for (const d of OIL.drums) if (d.state === 0 && Math.hypot(d.x - s.x, d.z - s.z) < s.r + (d.kind === 'drum' ? .45 : 1.5)) { cookOff(d, d.kind === 'drum' ? 1.6 : 2.6); if (!d.src) d.src = s.src; }
    for (const q of spills) if (q !== s && q.on && !q.burnt && q.burn <= 0 && Math.hypot(q.x - s.x, q.z - s.z) < q.r + s.r * .9) igniteSpill(q, s.src);
    if (s.burn <= 0) { s.burnt = true; s.glow.visible = false; s.m.material.color.setHex(0x8a8a8a); } // a scorched, dull stain
  }
  if (burning && G.mode === 'play' && (OIL.crackT -= dt) <= 0) { OIL.crackT = rand(.05, .2); const s = spills.find(q => q.on && q.burn > 0); if (s) SFX.crackle(_ob.set(s.x, .5, s.z)); }
  // shock waves
  for (let i = OIL.waves.length - 1; i >= 0; i--) {
    const w = OIL.waves[i]; w.t += dt; const r = w.t * w.speed; any = true;
    while (w.rk < 7 && w.t >= w.rk * .045) { // rings rolling out one behind another, along the ground and through the air around the blast
      const k = w.rk++, face = k === 2 || k === 5;
      waveRing(w.c, face ? w.c.y + .4 : [.12, 1.1, 0, .5, 1.8, 0, .25][k], w.R * (face ? 1.25 : 1.9 - k * .08) * (k > 4 ? .8 : 1), 1.15 + k * .08, face ? .22 : .42 - k * .03, face);
    }
    if (w.warp) {
      const u = clamp(r / (w.R * 1.7), 0, 1);
      w.warp.m.scale.setScalar(Math.max(.3, r)); w.warp.m.material.opacity = .9 * (1 - u);
      if (w.warp.m.material.warpK) w.warp.m.material.warpK.value = .07 * w.big * Math.pow(1 - u, 1.4);
      if (u >= 1) { w.warp.on = false; w.warp.m.visible = false; w.warp = null; }
    }
    if (r < w.R * 1.5 && w.c.distanceTo(camera.position) < 70) { // dust kicked up along the front
      w.dacc += dt * 70 * w.big;
      while (w.dacc > 1) { w.dacc--; const a = rand(0, 6.28); spawnDust(_ob.set(w.c.x + Math.cos(a) * r, .12, w.c.z + Math.sin(a) * r), _od.set(Math.cos(a), .3, Math.sin(a)), _tc.setHex(gustCol), .9 + w.big * .3); }
    }
    for (const a of actors) if (a.alive && !w.hit.has(a)) { const d = Math.hypot(a.pos.x - w.c.x, a.pos.z - w.c.z); if (d <= r && d < w.R * 1.8) { w.hit.add(a); waveHits(w, a, d); } }
    for (const a of civs) if (a.alive && a.root.visible && !w.hit.has(a)) { const d = Math.hypot(a.pos.x - w.c.x, a.pos.z - w.c.z); if (d <= r && d < w.R * 1.8) { w.hit.add(a); waveHits(w, a, d); } }
    for (const v of vehicles) if (!w.cars.has(v)) { const d = Math.hypot(v.x - w.c.x, v.z - w.c.z); if (d <= r && d < w.R * 1.6) { w.cars.add(v); _od.set(v.x - w.c.x, .4, v.z - w.c.z).normalize(); kickVehicle(v, _ob.set(v.x, v.h * .3, v.z), _od, 14 * w.big * (1 - d / (w.R * 1.6))); pxdWave(v, w, d); } }
    for (const g of panes) if (g.hp > 0 && !w.panes.has(g)) { const d = g.m.position.distanceTo(w.c); if (d <= r && d < w.R * 1.3) { w.panes.add(g); _od.subVectors(g.m.position, w.c).normalize(); for (let k = 0; k < 3 && g.hp > 0; k++) hitPane(g, g.m.position, _od, 3); } }
    if (r > 1 && !w.flown) { w.flown = true; for (const t in flyers) for (const f of flyers[t].list) { if (!f.on) continue; const d = f.p.distanceTo(w.c); if (d > w.R * 1.4) continue; const k = 1 - d / (w.R * 1.4); liftFlyer(f, rand(3, 7) * k); _od.subVectors(f.p, w.c).setY(0).normalize(); f.v.addScaledVector(_od, rand(5, 11) * k); } }
    for (const cr of OIL.cranes || []) if (!w.hit.has(cr)) { const d = Math.hypot(cr.x - w.c.x, cr.z - w.c.z); if (d <= r) { w.hit.add(cr); const k = clamp(1 - d / (w.R * 2.5), 0, 1) * w.big; cr.wx += (cr.z - w.c.z) / Math.max(d, 1) * .9 * k; cr.wz -= (cr.x - w.c.x) / Math.max(d, 1) * .9 * k; } }
    if (r > w.R * 2.2 && !w.warp) OIL.waves.splice(i, 1);
  }
  for (const r of waveRings) {
    if (!r.m.visible) continue; any = true;
    r.life -= dt; if (r.life <= 0) { r.m.visible = false; continue; }
    const k = 1 - r.life / r.max; r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2.2))); r.m.material.opacity = r.op * (1 - k) * (k < .05 ? k / .05 : 1);
    if (r.face) r.m.lookAt(camera.position);
  }
  // flames
  for (const s of flames) {
    if (!s.visible) continue; any = true;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max;
    s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 3)); s.v.y += dt * 2.2;
    s.scale.setScalar(s.s0 + (s.s1 - s.s0) * Math.sqrt(u));
    const h = s.heat * (1 - u); s.material.color.setRGB(1, .35 + .6 * h, .08 + .5 * h * h);
    s.material.opacity = (u < .1 ? u / .1 : 1) * Math.pow(1 - u, 1.3) * .9;
    s.material.rotation += dt * .8;
  }
  updatePool(blastBits, dt); if (blastBits.live) any = true;
  OIL.live = any;
}
function fireHurt(a, s, dt) {
  a.burnAcc = (a.burnAcc || 0) + dt * 34; if (a.burnAcc < 8) return;
  const dmg = a.burnAcc; a.burnAcc = 0;
  let src = s.src || ENV_SRC; if (a === src) src = ENV_SRC; else if (src !== ENV_SRC && !a.isCiv && a.team === src.team) return;
  ENV_SRC.pos.set(s.x, .5, s.z);
  damage(a, dmg, src, 'legs', 'আগুন', 0);
}
// oil on the ground is slippery underfoot
function oilSlick(x, z) { for (const s of spills) if (s.on && !s.burnt && Math.hypot(x - s.x, z - s.z) < s.r * .8) return true; return false; }
// the crane's hanging container swings on its cables when a blast rolls past
function updateCranes(dt) {
  for (const c of OIL.cranes || []) {
    if (!c.g.parent) continue;
    const w2 = 9.8 / c.L;
    c.wx += (-w2 * Math.sin(c.ax) - c.wx * .25) * dt; c.wz += (-w2 * Math.sin(c.az) - c.wz * .25) * dt;
    c.ax += c.wx * dt; c.az += c.wz * dt;
    c.g.rotation.set(c.ax, c.ry, c.az, 'YXZ');
  }
}
// a bot with a clear shot at a drum next to its target sometimes shoots the drum instead (but never one beside a team-mate)
function oilAim(bot, t, eye) {
  if (Math.random() > .3) return null;
  let best = null, bd = 1e9;
  for (const d of OIL.drums) {
    if (d.state === 2) continue;
    const near = d.kind === 'drum' ? 3.2 : 5.5, dt = Math.hypot(d.x - t.pos.x, d.z - t.pos.z), db = Math.hypot(d.x - bot.pos.x, d.z - bot.pos.z);
    if (dt > near || db < d.K.R + 2 || db > 45 || dt > bd) continue;
    if (actors.some(a => a.alive && a.team === bot.team && Math.hypot(a.pos.x - d.x, a.pos.z - d.z) < d.K.R)) continue;
    const c = V(d.x, d.kind === 'drum' ? .55 : 2.4, d.z); if (!los(eye, c)) continue;
    best = c; bd = dt;
  }
  return best;
}

export { BLX, hollyBoom, ENV_SRC, OIL, _ob, _od, addOilDrum, blastBits, drumMatrix, explodeOil, oilAim, oilForget, oilHit, oilRound, oilSlick, spawnFlame, startBlastSlowmo, updateOil, warps };
