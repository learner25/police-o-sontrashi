import './litter.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, clamp, rand } from '../core/util.js';
import { camera, scene } from '../core/renderer.js';
import { baseY } from '../levels/builder.js';
import { SNX, WIND_DIR, dustTexes, gustAt, windAt } from '../fx/wind.js';
import { inSolid } from './grime.js';
import { gustCol } from './dust.js';
import { _fw } from './litter.js';

/* ---- dust devils: a gust that curls up into a spinning column of grit, wandering downwind ---- */
const whirls = [], whirlSprites = [];
for (let i = 0; i < 54; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexes[i % 3], transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); whirlSprites.push(s); }
const WHIRL_RATE = { train: 0, bomb: 0, yard: .08, slum: .04, street: .06, station: .05, roof: .02, depot: .05, gulshan: .03, shahbag: .05, church: 0, mosque: 0, pagoda: 0, dhakeshwari: 0, tutorial: .03, boss: .05 };
let whirlRate = .04, whirlAcc = 0;
function updateWhirls(dt) {
  const c = camera.position;
  whirlAcc += dt * whirlRate * clamp(gustAt(c.x, c.z) * 1.4, .3, 2);
  if (whirlAcc > 1 && whirls.length < 3) {
    whirlAcc = 0;
    const a = Math.atan2(-WIND_DIR.z, -WIND_DIR.x) + rand(-1, 1), d = rand(8, 20), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    if (Math.abs(x) < 34 && Math.abs(z) < 34 && !inSolid(x, z, 1) && !baseY(x, z)) whirls.push({ p: V(x, 0, z), age: 0, life: rand(6, 10), k: 0, sp: rand(4, 6.5) * (Math.random() < .5 ? 1 : -1), seed: rand(0, 50), col: gustCol });
  }
  for (const s of whirlSprites) s.visible = false;
  let si = 0;
  for (let i = whirls.length - 1; i >= 0; i--) {
    const w = whirls[i]; w.age += dt;
    if (w.age > w.life) { whirls.splice(i, 1); continue; }
    const u = w.age / w.life; w.k = Math.sin(Math.PI * u);
    windAt(w.p.x, 1, w.p.z, _fw); w.p.x += (_fw.x * .7 + SNX(w.age * .4, w.seed, 0) * 1.2) * dt; w.p.z += (_fw.z * .7 + SNX(w.age * .4, w.seed, 7) * 1.2) * dt;
    if (inSolid(w.p.x, w.p.z, .5)) w.life = Math.min(w.life, w.age + .8);
    for (let k = 0; k < 18 && si < whirlSprites.length; k++, si++) {
      const s = whirlSprites[si], h = .12 + k * .24, th = w.age * w.sp + k * 2.4, r = (.2 + h * .32) * (.6 + .4 * w.k) * (1 + .25 * SNX(w.age, k, w.seed));
      s.position.set(w.p.x + Math.cos(th) * r, h, w.p.z + Math.sin(th) * r); s.scale.setScalar(.5 + h * .55);
      s.material.color.setHex(w.col); s.material.opacity = .46 * w.k * (1 - h / 4.6); s.material.rotation = th * .3; s.visible = true;
    }
  }
}

function __set_whirlRate(v) { return (whirlRate = v); } // lets other modules assign this module's whirlRate
export { WHIRL_RATE, __set_whirlRate, updateWhirls, whirlRate, whirls };
