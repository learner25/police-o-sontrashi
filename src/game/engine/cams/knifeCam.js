import '../weapons/knife.js'; // keeps the original order: the part before this one runs first
import { $, V, clamp } from '../core/util.js';
import { camera, renderer } from '../core/renderer.js';
import { levelId } from '../levels/builder.js';
import { dhakaMats } from '../world/dhakaTextures.js';
import { LEVELS, buildLevel } from '../levels/index.js';
import { rayWorld } from '../physics/rays.js';
import { SFX } from '../levels/street/metro.js';
import { parts } from '../fx/effects.js';
import { updatePhysics } from '../physics/hooks.js';
import { posterCache } from '../world/posters.js';
import { ring, updateBullets } from '../weapons/bullets.js';
import { KC, _side, _up, _vup, endKillCam } from './bulletCam.js';
import { _cs, _kd, _kt, drawTrail, flyKnife, ghosts } from '../weapons/knife.js';
import { G, W, bots } from '../game/state.js';
import { __set_mdx, __set_mdy, mdx, mdy } from '../game/player.js';
import { SM } from '../game/slowmo.js';

/* ---- knife cam: the world stops, the camera rides behind the knife through the air, trails streaming ---- */
function setKcLabel(a, b) { const el = $('kc').querySelector('b'); el.firstChild.textContent = a; el.querySelector('small').textContent = b; }
function startKnifeCam(k, v, lethal, flight) {
  if (G.mode !== 'play') return;
  SM.t = 0; KC.on = true; KC.mode = 'knife'; KC.phase = 0; KC.t = 0; KC.k = k; KC.v = v; KC.lethal = lethal; KC.maxAge = flight + .45;
  KC.scale = clamp(flight / 2.3, .06, .3); KC.spin = Math.random() < .5 ? -1 : 1; KC.flight = flight; k.wide = .02; k.trailT = .16;
  W.trigger = false; W.zoom = 0; W.ads = false;
  setKcLabel(v ? (lethal ? 'ছুরিতে খতম!' : 'ছুরির আঘাত!') : 'ছোড়া ছুরি', 'ছুরি-ক্যাম');
  $('hud').style.opacity = 0; $('kc').hidden = false;
  renderer.domElement.style.filter = 'sepia(.32) saturate(.6) contrast(1.28) brightness(.93)';
  SFX.whoosh(Math.min(4, flight / KC.scale));
}
function knifeCamFrame(dt) {
  KC.t += dt; __set_mdx(__set_mdy(0));
  const k = KC.k;
  if (KC.phase === 0) {
    flyKnife(k, dt * KC.scale); drawTrail(k);
    _kd.copy(k.vel).normalize(); _side.crossVectors(_kd, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0); _vup.crossVectors(_side, _kd);
    // side-on and a little ahead at first, so the streak and the afterimages cross the frame; then it swings in
    // behind the knife, so the target fills the frame as the blade arrives
    const u = clamp(k.age / Math.max(.05, KC.flight), 0, 1), e = u * u * (3 - 2 * u), kp = k.state === 'fly' ? k.pos : k.m.getWorldPosition(_kt);
    _cs.set(0, 0, 0).addScaledVector(_kd, .3 - 1.0 * e).addScaledVector(_side, KC.spin * (.85 - .68 * e)).addScaledVector(_vup, .1 + .08 * e);
    const cl = _cs.length(); _cs.divideScalar(cl); const wall = rayWorld(kp, _cs, cl + .1); // never film from inside a wall
    camera.position.copy(kp).addScaledVector(_cs, wall ? Math.max(.12, wall.t - .1) : cl);
    camera.lookAt(_cs.copy(kp).addScaledVector(_kd, -.2 + .75 * e));
    camera.fov = 48; camera.updateProjectionMatrix();
    const H = k.hist;
    ghosts.forEach((g, i) => { const h = H[H.length - 1 - (i + 1) * 2]; g.visible = !!h && k.state === 'fly'; if (h) { g.position.copy(h.p); g.quaternion.copy(h.q); } });
    if (k.state !== 'fly') {
      for (const g of ghosts) g.visible = false;
      KC.ang = Math.atan2(_side.x, _side.z); ring(k.m.getWorldPosition(_kt), _kd, .05, .6, 1, .8, 0xffffff);
      if (!k.victim) { KC.phase = 2; KC.t = 0; } // stuck in a wall or lying on the ground: hold on it a moment
      else { KC.phase = 1; KC.t = 0; SFX.boom(); }
    } else if (k.age > KC.maxAge) { KC.phase = 2; KC.t = 0; } // flew off into nothing
    if (KC.t > 12) endKillCam();
  } else if (KC.phase === 2) {
    camera.position.lerp(_cs.copy(KC.k.m.getWorldPosition(_kt)).addScaledVector(_kd, -.9).add(_vup.set(0, .25, 0)), Math.min(1, dt * 2.5));
    camera.lookAt(KC.k.m.getWorldPosition(_kt)); camera.fov = 50; camera.updateProjectionMatrix();
    if (KC.t > .9) endKillCam();
  } else {
    const sdt = dt * .18;
    for (const b of bots) b.update(sdt);
    for (const m of parts) if (m.visible) { m.life -= sdt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * sdt; m.position.addScaledVector(m.vel, sdt); m.scale.setScalar(m.s * (m.life / m.max)); }
    const v = KC.v, c = V(v.pos.x, v.alive ? 1.25 : 1.25 - .8 * (v.deathT || 0), v.pos.z);
    const a = KC.ang + KC.t * .7 * KC.spin, r = 1.9 - KC.t * .18;
    camera.position.set(c.x + Math.sin(a) * r, c.y + .35, c.z + Math.cos(a) * r);
    camera.lookAt(c); camera.fov = 55; camera.updateProjectionMatrix();
    if (KC.t > (KC.lethal ? 2.2 : 1.5)) endKillCam();
  }
  updateBullets(KC.phase ? dt * .18 : 0); updatePhysics(KC.phase ? dt * .18 : 0);
}

buildLevel((() => { try { const q = new URLSearchParams(location.search).get('map'); if (q && LEVELS[q]) { history.replaceState(null, '', location.pathname); return q; } } catch { } try { return JSON.parse(localStorage.getItem('saltworks') || '{}').map; } catch { return null; } })() || 'yard');
// the shop signs are drawn with the Bangla web font: if it arrived after the map was built, build it again while still in the menu
document.fonts?.load(`700 40px 'Hind Siliguri'`, 'অ').then(() => { if (G.mode === 'menu' && ((dhakaMats.m && !dhakaMats.m.font) || (posterCache && !posterCache.font))) buildLevel(levelId); }).catch(() => { });

export { knifeCamFrame, setKcLabel, startKnifeCam };
