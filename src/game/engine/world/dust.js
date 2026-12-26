import './grime.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, gauss, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { baseY } from '../levels/builder.js';
import { ctex } from './dhakaTextures.js';
import { _mm, _sv } from '../physics/debris.js';
import { SNX, __set_windT, _wv, dustTexes, gustAt, windAt, windT } from '../fx/wind.js';
import { WIND } from '../physics/cloth.js';
import { inSolid } from './grime.js';
import { setFlyers, updateFlyers } from './litter.js';
import { WHIRL_RATE, __set_whirlRate, updateWhirls, whirlRate, whirls } from './dustDevils.js';

/* ---- dust in the air: sunlit motes round the camera, and gusts of grit blowing along the ground ---- */
const AIR = { train: [0xf6ead0, .35, 0, 0xcfbf9f], bomb: [0xf6ead0, .35, 0, 0xcfbf9f], yard: [0xf7e4c0, .9, .9, 0xdcc6a0], slum: [0xecd9b4, .8, .7, 0xc4ae88], street: [0xf0e4cc, 1, 1.2, 0xcbbfa6], station: [0xefe3c9, .85, .8, 0xc8baa0], roof: [0xffd2a8, .7, .6, 0xd9a27a], depot: [0xf3c69a, .75, .8, 0xbfa58a], gulshan: [0xffe0b8, .7, .5, 0xd2b796], shahbag: [0xffe2bc, .85, .7, 0xd6bc98], church: [0xfff0d2, .9, 0, 0xd8c8a8], mosque: [0xfff0d2, .9, 0, 0xd8c8a8], pagoda: [0xfff0d2, .9, 0, 0xd8c8a8], dhakeshwari: [0xfff0d2, .9, 0, 0xd8c8a8], tutorial: [0xf7e4c0, .45, .3, 0xdcc6a0], boss: [0xe8d6b0, 1, .8, 0xbfa98a] };
const MOTES = 900, MBOX = 18;
const moteTex = ctex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const motes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xf7e4c0, transparent: true, opacity: .78, depthWrite: false }), MOTES);
motes.frustumCulled = false; motes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(motes);
const moteP = new Float32Array(MOTES * 3), moteS = new Float32Array(MOTES), moteF = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) { moteP[i * 3] = rand(-MBOX, MBOX); moteP[i * 3 + 1] = rand(.1, 6); moteP[i * 3 + 2] = rand(-MBOX, MBOX); moteS[i] = rand(.014, .038); moteF[i] = rand(0, 6.3); }
const gusts = [];
for (let i = 0; i < 44; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexes[i % 3], transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.vel = V(); s.life = 0; scene.add(s); gusts.push(s); }
let airT = 0, airLive = MOTES, gustRate = .5, gustCol = 0xdcc6a0, gustAcc = 0;
const _mp = V();
function setAir(id) { const a = AIR[id] || AIR.yard; motes.material.color.setHex(a[0]); airLive = Math.round(MOTES * a[1]); gustRate = a[2]; gustCol = a[3]; for (const s of gusts) s.visible = false; whirls.length = 0; __set_whirlRate(WHIRL_RATE[id] || .04); setFlyers(id); }
function updateAir(dt) {
  airT += dt; __set_windT(windT + (dt)); const c = camera.position, q = camera.quaternion;
  for (let i = 0; i < MOTES; i++) {
    let x = moteP[i * 3], y = moteP[i * 3 + 1], z = moteP[i * 3 + 2]; const f = moteF[i];
    windAt(x, y, z); x += (_wv.x * .22 + Math.sin(airT * .7 + f) * .05) * dt; y += (_wv.y * .3 + Math.sin(airT * .9 + f * 1.7) * .04) * dt; z += (_wv.z * .22 + Math.cos(airT * .6 + f) * .05) * dt;
    if (x - c.x > MBOX) x -= MBOX * 2; else if (c.x - x > MBOX) x += MBOX * 2;
    if (z - c.z > MBOX) z -= MBOX * 2; else if (c.z - z > MBOX) z += MBOX * 2;
    if (y > 6.5) y = .1; else if (y < .05) y = 6.4;
    moteP[i * 3] = x; moteP[i * 3 + 1] = y; moteP[i * 3 + 2] = z;
    const dx = x - c.x, dy = y - c.y, dz = z - c.z, d2 = dx * dx + dy * dy + dz * dz;
    const s = i < airLive && d2 > 1.4 ? moteS[i] * (.7 + .3 * Math.sin(airT * 2 + f)) : 0; // none right in front of the lens
    _mm.compose(_mp.set(x, y, z), q, _sv.setScalar(s)); motes.setMatrixAt(i, _mm);
  }
  motes.instanceMatrix.needsUpdate = true;
  // a puff of grit rolls along the ground every so often, somewhere upwind of the camera
  gustAcc += dt * gustRate * clamp(gustAt(c.x, c.z) * 1.5 - .3, .15, 2.2); // grit blows up in the gusts, hardly at all in the lulls
  while (gustAcc > 1) {
    gustAcc -= 1;
    const a = Math.atan2(WIND.z, WIND.x) + Math.PI + rand(-1.2, 1.2), d = rand(5, 22), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    if (Math.abs(x) > 40 || Math.abs(z) > 40 || inSolid(x, z) || baseY(x, z)) continue;
    for (let k = 0; k < 5; k++) {
      const s = gusts.find(g => !g.visible); if (!s) break;
      s.position.set(x + rand(-1.5, 1.5), rand(.3, .9), z + rand(-1.5, 1.5)); s.vel.copy(WIND).multiplyScalar(rand(2, 3.6)).add(V(gauss() * .4, rand(.05, .2), gauss() * .4));
      s.life = s.max = rand(3.5, 6); s.s0 = rand(1.2, 2.2); s.s1 = rand(4, 7); s.material.color.setHex(gustCol); s.material.rotation = rand(0, 6); s.visible = true;
    }
  }
  updateWhirls(dt); updateFlyers(dt);
  for (const s of gusts) {
    if (!s.visible) continue;
    if ((s.life -= dt) <= 0) { s.visible = false; continue; }
    const u = 1 - s.life / s.max; windAt(s.position.x, s.position.y, s.position.z); s.vel.lerp(_wv, 1 - Math.exp(-dt * 1.5)); s.position.addScaledVector(s.vel, dt); s.material.rotation += dt * (.2 + .3 * SNX(airT * .3, s.s0 * 9, 2));
    s.scale.setScalar((s.s0 + (s.s1 - s.s0) * u) * (1 + .15 * SNX(airT * .5, s.s1 * 5, 4))); s.material.opacity = .3 * Math.sin(Math.PI * u) * (.7 + .3 * SNX(airT * .7, s.s0 * 11, 6));
  }
}

export { _mp, gustCol, gusts, setAir, updateAir };
