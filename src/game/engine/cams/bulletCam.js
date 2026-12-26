import '../weapons/bullets.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, V, clamp, rand } from '../core/util.js';
import { camera, renderer, scene } from '../core/renderer.js';
import { pickR } from '../levels/builder.js';
import { TR, TRN } from '../levels/train/coach.js';
import { BOOM, boomFrame, FC } from '../levels/train/mission.js';
import { rayWorld } from '../physics/rays.js';
import { SFX } from '../levels/street/metro.js';
import { burst, impact, parts } from '../fx/effects.js';
import { updatePhysics } from '../physics/hooks.js';
import { later, shells } from '../weapons/shells.js';
import { ring, updateBullets } from '../weapons/bullets.js';
import { TK_TRAIL, ghosts, sstep } from '../weapons/knife.js';
import { knifeCamFrame, setKcLabel } from './knifeCam.js';
import { G, P, W, bots, curId, kcam } from '../game/state.js';
import { PM } from '../actors/playerBody.js';
import { __set_mdx, __set_mdy, mdx, mdy } from '../game/player.js';
import { SM } from '../game/slowmo.js';

/* ---------------- headshot bullet cam ---------------- */
// Phase 0: the world freezes and the camera rides beside the spinning bullet, ripples spreading behind it.
// Phase 1: impact, then the kill plays out at 18% speed while the camera circles the target.
const kcBullet = new THREE.Group();
{
  const cu = new THREE.MeshStandardMaterial({ color: 0xc27a45, roughness: .25, metalness: .85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.0055, .0055, .03, 16), cu); body.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.0055, .018, 16), cu); tip.rotation.x = Math.PI / 2; tip.position.z = .024;
  body.castShadow = tip.castShadow = true; kcBullet.add(body, tip); kcBullet.visible = false; scene.add(kcBullet);
}
const KC = { on: false, phase: 0, t: 0, a: V(), b: V(), d: V(), L: 0, dur: 1, next: 0, spin: 1, v: null, ang: 0 };
function startKillCam(v, a, b) {
  if (!kcam || KC.on || G.mode !== 'play') return;
  FC.next = Math.max(FC.next, G.time + 10); // (the train level's random bullet cam waits a while after a headshot cam)
  SM.t = 0; KC.on = true; KC.mode = 'bullet'; KC.phase = 0; KC.t = 0; KC.v = v; KC.a.copy(a); KC.b.copy(b); KC.d.copy(b).sub(a).normalize(); setKcLabel('হেডশট!', 'বুলেট-ক্যাম');
  KC.L = a.distanceTo(b); KC.dur = clamp(.9 + KC.L * .02, 1.1, 2.4); KC.next = .3; KC.spin = Math.random() < .5 ? -1 : 1;
  W.trigger = false; W.zoom = 0; W.ads = false;
  $('hud').style.opacity = 0; $('kc').hidden = false;
  renderer.domElement.style.filter = 'saturate(.45) contrast(1.2) brightness(1.04)';
  kcBullet.visible = true; SFX.whoosh(KC.dur);
}
// the bullet cam of the train level (see misFlightRoll). A duel shows two rounds at once; a single shot is seen one of five ways:
// riding beside the round, from behind the shooter, back from the target, side-on in one take, or through the shooter's eyes.
const kcBullet2 = kcBullet.clone(); kcBullet2.visible = false; scene.add(kcBullet2);
const _deg = 180 / Math.PI;
// a camera spot, pulled in front of any wall between the action and it
function fcSafe(from, to, pad = .18) {
  const dv = V().subVectors(to, from), L = dv.length(); if (L < 1e-3) return to.clone();
  dv.divideScalar(L); const h = rayWorld(from, dv, L);
  const r = h ? from.clone().addScaledVector(dv, Math.max(.05, h.t - pad)) : to.clone();
  // inside a coach the camera stays inside it: the windows have no glass to stop the ray, and outside the train it would see only the wall
  if (TRN.live && TRN.mode === 'in' && Math.abs(from.z) < TR.END) for (const cx of [TRN.xa, TRN.xb]) {
    if (Math.abs(from.x - cx) < TR.IW) { r.x = clamp(r.x, cx - TR.IW + .16, cx + TR.IW - .16); r.y = clamp(r.y, .25, TR.CEIL - .18); break; }
  }
  return r;
}
const fcEye = o => o === P ? P.head() : V(o.pos.x, (o.pos.y || 0) + o.headY - .05, o.pos.z);
function startFlightCam(src, a, b, target, duel) {
  if (KC.on || G.mode !== 'play' || G.paused) return;
  SM.t = 0; KC.on = true; KC.mode = 'flight'; KC.phase = 0; KC.t = 0; KC.v = target || null; KC.src = src; KC.a.copy(a); KC.b.copy(b); KC.d.copy(b).sub(a).normalize();
  KC.L = a.distanceTo(b); KC.next = .3; KC.spin = Math.random() < .5 ? -1 : 1; KC.duel = duel || null; KC.view = 'ride'; KC.endP = null;
  _side.crossVectors(KC.d, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0);
  const sd = _side.clone().multiplyScalar(KC.spin), up = V(0, 1, 0);
  let showP = src === P || target === P;
  if (duel) { // you and him, both rounds in the air at once
    const D = duel; showP = true; KC.src = P; KC.v = D.pActor || null;
    D.pd = V().subVectors(D.pb, D.pa); D.pL = D.pd.length(); D.pd.divideScalar(D.pL);
    D.ed = V().subVectors(D.eb, D.ea); D.eL = D.ed.length(); D.ed.divideScalar(D.eL);
    KC.a.copy(D.pa); KC.b.copy(D.pb); KC.d.copy(D.pd); KC.L = D.pL; KC.next2 = .3;
    const gap = D.pa.distanceTo(D.ea); D.M = D.pa.clone().lerp(D.ea, .5);
    const ax = V().subVectors(D.ea, D.pa).normalize(), sv = V().crossVectors(ax, up).normalize().multiplyScalar(KC.spin);
    const keys = s => {
      const A = fcSafe(D.pa, D.pa.clone().addScaledVector(ax, -1.7).addScaledVector(s, .5).addScaledVector(up, .38));
      const B = fcSafe(D.M, D.M.clone().addScaledVector(s, clamp(gap * .14, .9, 2.4)).addScaledVector(up, .18));
      const C = fcSafe(D.ea, D.ea.clone().addScaledVector(ax, 1.7).addScaledVector(s, .5).addScaledVector(up, .38));
      return [A, B, C];
    };
    let [A, B, C] = keys(sv);
    if (B.distanceTo(D.M) < .6) { sv.negate(); [A, B, C] = keys(sv); }
    D.A = A; D.C = C; D.Q = B.clone().multiplyScalar(2).sub(A.clone().add(C).multiplyScalar(.5)); // the sweep passes through B halfway
    KC.dur = clamp(2.5 + gap * .03, 2.6, 3.6);
    setKcLabel('বুলেট-ক্যাম', `মুখোমুখি: আপনি বনাম ${D.foe.name}`);
    if (D.synth) { const f = D.foe; if (f.flash) { f.flash.visible = true; f.flash.rotation.z = rand(0, 6); } SFX[f.wep.sound](D.ea); }
    kcBullet2.visible = true;
  } else {
    const police = src === P || src.team === 0, views = ['ride', 'behind', 'reverse', 'side'];
    if (src !== P) views.push('pov');
    KC.view = FC.force || pickR(Math.random, views);
    if (KC.view === 'side') { // one take from the side, wide enough for shooter and target both
      const mid = a.clone().lerp(b, .5), D0 = clamp(KC.L * .55, 1.8, 7);
      let c = fcSafe(mid, mid.clone().addScaledVector(sd, D0).addScaledVector(up, .5));
      if (c.distanceTo(mid) < 1) c = fcSafe(mid, mid.clone().addScaledVector(sd, -D0).addScaledVector(up, .5));
      if (c.distanceTo(mid) < 1) KC.view = 'behind';
      else { KC.c0 = c; KC.mid = mid; KC.fov0 = clamp(2 * Math.atan((KC.L / 2 + .8) / c.distanceTo(mid)) * _deg, 35, 100); }
    }
    if (KC.view === 'behind') KC.c0 = fcSafe(a, a.clone().addScaledVector(KC.d, -1.5).addScaledVector(sd, .48).addScaledVector(up, .34));
    if (KC.view === 'reverse') {
      const from = b.clone().addScaledVector(KC.d, -.3);
      KC.c0 = fcSafe(from, target ? b.clone().addScaledVector(KC.d, 1.1).addScaledVector(sd, .45).addScaledVector(up, .22)
        : b.clone().addScaledVector(KC.d, -.9).addScaledVector(sd, .6).addScaledVector(up, .25));
      KC.fov0 = clamp(2 * Math.atan(1.1 / KC.c0.distanceTo(a)) * _deg, 8, 50);
    }
    if (KC.view === 'pov') { const e = fcEye(src); KC.c0 = e.clone().addScaledVector(V().subVectors(b, e).normalize(), .12); camera.near = .04; } // the eye itself, as in ধাওয়া
    if (KC.view === 'pov' || KC.view === 'behind') KC.fovE = clamp(2 * Math.atan(1 / Math.max(1, KC.c0.distanceTo(b))) * _deg, 6, 46);
    if (KC.view === 'pov' && src === P) showP = false;
    const camPolice = KC.view === 'reverse' ? !police : police;
    // the views are named as in ধাওয়া (নিজের চোখে, এক টানা শট, পেছন থেকে)
    const where = KC.view === 'pov' ? `নিজের চোখে (${police ? 'পুলিশ' : 'সন্ত্রাসী'})` : KC.view === 'side' ? 'এক টানা শট' : KC.view === 'behind' ? `${police ? 'পুলিশের' : 'সন্ত্রাসীর'} পেছন থেকে` : camPolice ? 'পুলিশের দিক থেকে' : 'সন্ত্রাসীর দিক থেকে';
    setKcLabel('বুলেট-ক্যাম', `${src.isPlayer ? 'আপনার গুলি' : `${src.name} গুলি ছুড়েছে`} · ${where}`);
    KC.dur = clamp(.9 + KC.L * .025, 1.1, 2.2) * (KC.view === 'ride' ? 1 : 1.3);
  }
  W.trigger = false; W.zoom = 0; W.ads = false;
  $('hud').style.opacity = 0; $('kc').hidden = false;
  renderer.domElement.style.filter = 'saturate(.55) contrast(1.15) sepia(.25)';
  kcBullet.visible = true; kcBullet.scale.setScalar(1); kcBullet2.scale.setScalar(1); SFX.whoosh(KC.dur);
  if (showP) { PM.root.visible = true; PM.root.position.copy(P.pos); PM.root.rotation.y = P.yaw + Math.PI; for (const k in PM.guns) PM.guns[k].visible = k === curId(); } // let you see yourself in it
}
// one frame of the train's bullet cam
const _fp = V(), _fp2 = V(), _fl = V(), _fc = V();
function flightPose(bl, p, d, grow, min = 1) {
  bl.position.copy(p); bl.lookAt(_fl.copy(p).add(d)); bl.rotateZ(KC.t * 30);
  bl.scale.setScalar(grow ? clamp(camera.position.distanceTo(p) * .055, min, 6) : 1); // a glint you can follow from a distance
}
function flightImpact(end, dir, hitSomeone) {
  if (hitSomeone) { burst(end, 14, 'blood', dir, 1.8); SFX.hit(); } else { burst(end, 8, 'dust', dir.clone().negate(), 2); SFX.ping(end); }
  ring(end, dir, .04, .5, .9, .8);
}
function flightFrame(dt) {
  KC.t += dt; __set_mdx(__set_mdy(0));
  let fxdt = dt; const D = KC.duel;
  if (KC.phase === 0) {
    const u = clamp(KC.t / KC.dur, 0, 1);
    if (D) {
      const sp = clamp(u + .6 * Math.sin(2 * Math.PI * u) / (2 * Math.PI), 0, 1); // the rounds slow almost to a stop as they pass each other
      _fp.copy(D.pa).addScaledVector(D.pd, D.pL * sp); _fp2.copy(D.ea).addScaledVector(D.ed, D.eL * sp);
      const gap1 = clamp(D.pL / 60, .3, 1.4), gap2 = clamp(D.eL / 60, .3, 1.4), cp = camera.position;
      while (KC.next < D.pL * sp - .15) { const q = D.pa.clone().addScaledVector(D.pd, KC.next); KC.next += gap1; if (q.distanceTo(cp) > 1.4) ring(q, D.pd, .015, .22, 1.6, .55); }
      while (KC.next2 < D.eL * sp - .15) { const q = D.ea.clone().addScaledVector(D.ed, KC.next2); KC.next2 += gap2; if (q.distanceTo(cp) > 1.4) ring(q, D.ed, .015, .22, 1.6, .55, 0xffc49a); }
      // one unbroken shot: the lens rides beside your round toward him; where the two rounds pass it swings round them, and then it
      // rides his round back toward you
      const k = sstep(u, .38, .62), th = Math.PI * k, ca = Math.cos(th);
      _side.crossVectors(D.pd, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0); _side.multiplyScalar(KC.spin);
      _fc.copy(D.pd).multiplyScalar(-Math.max(0, ca)).addScaledVector(D.ed, -Math.max(0, -ca)).addScaledVector(_side, Math.sin(th) + .55).normalize();
      // (the lens holds back a couple of metres short of where each round lands, so it never ends up inside a head)
      const ctr = D.pa.clone().addScaledVector(D.pd, Math.min(D.pL * sp, D.pL - 2)).lerp(D.ea.clone().addScaledVector(D.ed, Math.min(D.eL * sp, D.eL - 2.2)), k);
      camera.position.copy(fcSafe(ctr, ctr.clone().addScaledVector(_fc, .6 - .12 * Math.sin(th)).add(_vup.set(0, .13, 0)), .08));
      camera.lookAt(_fl.copy(_fp).addScaledVector(D.pd, 3).lerp(_fc.copy(_fp2).addScaledVector(D.ed, 3), k));
      camera.fov = 52 - 8 * Math.sin(th); camera.updateProjectionMatrix();
      flightPose(kcBullet, _fp, D.pd, true); flightPose(kcBullet2, _fp2, D.ed, true); // the far one larger than life, so it can be seen coming
      if (u >= 1) {
        KC.phase = 2; KC.t = 0; kcBullet.visible = kcBullet2.visible = false;
        flightImpact(D.pb, D.pd, !!D.pActor); flightImpact(D.eb, D.ed, D.eActor === P);
        if (D.synth) { if (D.synthHit) impact(D.synthHit, D.ed, D.foe.wep, D.foe); SFX.whiz(P.head()); }
      }
    } else {
      const e = 1 - Math.pow(1 - u, 1.35), p = _fp.copy(KC.a).addScaledVector(KC.d, KC.L * e);
      const gap = clamp(KC.L / 70, .3, 1.4);
      while (KC.next < KC.L * e - .15) {
        const q = KC.a.clone().addScaledVector(KC.d, KC.next); KC.next += gap;
        if (KC.view !== 'ride' && KC.c0 && q.distanceTo(KC.c0) < (KC.view === 'pov' ? 7 : 3)) continue; // none right in front of a fixed lens: they would fill the screen
        ring(q, KC.d, .015, .22, 1.3, .55);
      }
      _side.crossVectors(KC.d, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0); _vup.crossVectors(_side, KC.d);
      const v = KC.view;
      if (v === 'ride') {
        const th = KC.spin * (.5 + u * 1.9), r = .16 + .08 * (1 - u);
        camera.position.copy(p).addScaledVector(_side, Math.cos(th) * r).addScaledVector(_vup, Math.sin(th) * r).addScaledVector(KC.d, -.3);
        camera.lookAt(_fl.copy(p).addScaledVector(KC.d, .35)); camera.fov = 50;
      } else if (v === 'behind') { // over the shooter's shoulder, then the lens closes in on whoever it is going to
        camera.position.copy(KC.c0).addScaledVector(KC.d, Math.min(KC.L * .2, 2.2) * e);
        camera.lookAt(_fl.copy(p).lerp(KC.b, .5)); camera.fov = 46 + (KC.fovE - 46) * sstep(u, .35, 1);
      } else if (v === 'reverse') { // from the target's side: tight on the shooter, then the round comes at us and the lens opens
        camera.position.copy(KC.c0); camera.lookAt(_fl.copy(KC.a).lerp(p, sstep(u, 0, .7))); camera.fov = KC.fov0 + (55 - KC.fov0) * sstep(u, .2, 1);
      } else if (v === 'side') { // one take, side-on, the camera drifting with the round
        camera.position.copy(KC.c0).addScaledVector(KC.d, (u - .5) * KC.L * .12); camera.lookAt(_fl.copy(KC.mid).lerp(p, .3)); camera.fov = KC.fov0;
      } else { // through the shooter's own eyes, the way ধাওয়া's নিজের চোখে view rides with the officer: the head jolts with the shot
        // and springs back, the coach sways under it, the sights come up and then the view pushes in on the target as the round flies
        const t = KC.t, o = .09 * Math.exp(-5 * t) * Math.sin(14 * t), l = .03 * Math.exp(-5 * t) * Math.sin(9 * t), dist = KC.c0.distanceTo(KC.b);
        camera.position.copy(KC.c0).addScaledVector(_vup.set(0, 1, 0), -o * .12).addScaledVector(_side, l * .3);
        camera.position.x += Math.sin(t * 31) * .0018; camera.position.y += Math.sin(t * 37 + 9) * .0018; // the train's buzz
        camera.lookAt(_fl.copy(KC.b).addScaledVector(_vup, o * dist).addScaledVector(_side, l * dist));
        camera.rotateZ(Math.sin(t * 1.7) * .02 + l * .4); // and its sway
        camera.fov = u < .3 ? 74 + (46 - 74) * sstep(u, 0, .3) : 46 + (Math.max(KC.fovE, 14) - 46) * sstep(u, .3, .92);
      }
      camera.updateProjectionMatrix();
      flightPose(kcBullet, p, KC.d, v !== 'ride');
      if (u >= 1) { KC.phase = 2; KC.t = 0; kcBullet.visible = false; camera.near = .05; flightImpact(KC.b, KC.d, !!KC.v); }
    }
  } else {
    const sdt = dt * .25; fxdt = sdt;
    for (const b of bots) b.update(sdt);
    for (const m of parts) if (m.visible) { m.life -= sdt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * sdt; m.position.addScaledVector(m.vel, sdt); m.scale.setScalar(m.s * (m.life / m.max)); }
    if (D) { // still the same shot: the lens eases back from where his round struck by you and turns to see him take yours
      const w = sstep(KC.t, .15, .9);
      if (!KC.endP) KC.endP = camera.position.clone();
      camera.position.copy(KC.endP).addScaledVector(D.ed, -KC.t * .5).add(_vup.set(0, KC.t * .25, 0));
      camera.lookAt(_fl.copy(D.eb).lerp(D.pb, w)); camera.fov = 52 - 22 * w; camera.updateProjectionMatrix();
      if (KC.t > 1.3) endKillCam();
    } else {
      // a moment's look where it struck
      _side.crossVectors(KC.d, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0);
      camera.position.copy(KC.b).addScaledVector(KC.d, -(.6 + KC.t * .9)).addScaledVector(_side, Math.cos(KC.spin) * .4).add(_vup.set(0, .25, 0));
      camera.lookAt(KC.b); camera.fov = 50; camera.updateProjectionMatrix();
      if (KC.t > .75) endKillCam();
    }
  }
  updateBullets(fxdt); updatePhysics(KC.phase === 0 ? dt * .05 : fxdt); // on the train the country crawls past
}
function endKillCam() {
  KC.on = false; kcBullet.visible = false; kcBullet2.visible = false; kcBullet.scale.setScalar(1); KC.duel = null; if (camera.near !== .05) { camera.near = .05; camera.updateProjectionMatrix(); }
  if (KC.mode === 'flight') KC.mode = 'bullet';
  if (KC.mode === 'boom') { KC.mode = 'bullet'; BOOM.on = false; TRN.vk = 1; }
  if (KC.mode === 'knife') { for (const g of ghosts) g.visible = false; if (KC.k) { KC.k.wide = .016; KC.k.trailT = TK_TRAIL; } KC.mode = 'bullet'; W.cd = Math.max(W.cd, .35); }
  $('hud').style.opacity = ''; $('kc').hidden = true; renderer.domElement.style.filter = '';
}
const _up = V(0, 1, 0), _side = V(), _vup = V();
function killCamFrame(dt) {
  if (KC.mode === 'knife') return knifeCamFrame(dt);
  if (KC.mode === 'flight') return flightFrame(dt);
  if (KC.mode === 'boom') return boomFrame(dt);
  KC.t += dt; __set_mdx(__set_mdy(0));
  let fxdt = dt;
  if (KC.phase === 0) {
    const u = clamp(KC.t / KC.dur, 0, 1), e = 1 - Math.pow(1 - u, 1.35);
    const p = KC.a.clone().addScaledVector(KC.d, KC.L * e);
    kcBullet.position.copy(p); kcBullet.lookAt(p.clone().add(KC.d)); kcBullet.rotateZ(KC.t * 30);
    const gap = clamp(KC.L / 70, .3, 1.4);
    while (KC.next < KC.L * e - .15) { ring(KC.a.clone().addScaledVector(KC.d, KC.next), KC.d, .015, .22, 1.3, .55); KC.next += gap; }
    _side.crossVectors(KC.d, _up).normalize(); if (_side.lengthSq() < .1) _side.set(1, 0, 0); _vup.crossVectors(_side, KC.d);
    const th = KC.spin * (.5 + u * 1.9), r = .16 + .08 * (1 - u);
    camera.position.copy(p).addScaledVector(_side, Math.cos(th) * r).addScaledVector(_vup, Math.sin(th) * r).addScaledVector(KC.d, -.3);
    camera.lookAt(p.clone().addScaledVector(KC.d, .35));
    camera.fov = 50; camera.updateProjectionMatrix();
    if (u >= 1 && KC.mode === 'flight') { // the round lands: a puff where it strikes, then a moment's look before play goes on
      KC.phase = 2; KC.t = 0; kcBullet.visible = false;
      if (KC.v) { burst(KC.b, 14, 'blood', KC.d, 1.8); SFX.hit(); } else { burst(KC.b, 8, 'dust', KC.d.clone().negate(), 2); SFX.ping(KC.b); }
      ring(KC.b, KC.d, .04, .5, .9, .8);
    } else if (u >= 1) {
      KC.phase = 1; KC.t = 0; kcBullet.visible = false;
      burst(KC.b, 36, 'blood', KC.d, 2.4); ring(KC.b, KC.d, .05, .7, 1.1, .9);
      SFX.head(); SFX.boom();
      KC.ang = Math.atan2(_side.x, _side.z);
    }
  } else if (KC.phase === 2) {
    const sdt = dt * .25; fxdt = sdt;
    for (const b of bots) b.update(sdt);
    for (const m of parts) if (m.visible) { m.life -= sdt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * sdt; m.position.addScaledVector(m.vel, sdt); m.scale.setScalar(m.s * (m.life / m.max)); }
    const back = .6 + KC.t * .9;
    camera.position.copy(KC.b).addScaledVector(KC.d, -back).addScaledVector(_side, Math.cos(KC.spin) * .4).add(_vup.set(0, .25, 0));
    camera.lookAt(KC.b); camera.fov = 50; camera.updateProjectionMatrix();
    if (KC.t > .75) endKillCam();
  } else {
    const sdt = dt * .18; fxdt = sdt;
    for (const b of bots) b.update(sdt);
    for (const m of parts) if (m.visible) { m.life -= sdt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * sdt; m.position.addScaledVector(m.vel, sdt); m.scale.setScalar(m.s * (m.life / m.max)); }
    const v = KC.v, c = KC.b.clone().lerp(V(v.pos.x, .45, v.pos.z), v.deathT || 0);
    const a = KC.ang + KC.t * .75, r = 1.5 - KC.t * .15;
    camera.position.set(c.x + Math.sin(a) * r, c.y + .3, c.z + Math.cos(a) * r);
    camera.lookAt(c); camera.fov = 55; camera.updateProjectionMatrix();
    if (KC.t > 2.1) endKillCam();
  }
  updateBullets(fxdt); updatePhysics(KC.phase === 0 ? (KC.mode === 'flight' ? dt * .05 : 0) : fxdt); // on the train the country crawls past
}
function clearShells() { for (const sh of shells) { sh.m.visible = false; scene.add(sh.m); } later.length = 0; }

export { KC, _side, _up, _vup, clearShells, endKillCam, killCamFrame, startFlightCam, startKillCam };
