import './slowmo.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { $, OPT, V, angDiff, bn, clamp, gauss, rand } from '../core/util.js';
import { camera, renderer, scene, vmCam, vmScene } from '../core/renderer.js';
import { flashLight } from '../world/sky.js';
import { TGT } from './targets.js';
import { MENUCAM, levelId, solids } from '../levels/builder.js';
import { TRN } from '../levels/train/coach.js';
import { BOOM, FC, fcFoeShot, MIS, misEnter } from '../levels/train/mission.js';
import { PROT, protSound } from '../levels/shahbag/kit.js';
import { BRK, DIVE, HOS, RAP, hosBreach, hosDive, hosEnter } from '../levels/hostage/kit.js';
import { tmpMats } from '../levels/temples/kit.js';
import { PXD, PXP, PXS, pxBlast, pxdBoom, pxpDress } from '../levels/physx/kit.js';
import { BLX, OIL, explodeOil } from '../levels/depot/oil.js';
import { LEVELS, buildLevel } from '../levels/index.js';
import { los, rayWorld } from '../physics/rays.js';
import { ac, listenerPos } from '../audio/sfx.js';
import { MET, SFX } from '../levels/street/metro.js';
import { decals, impact, parts, tracers } from '../fx/effects.js';
import { wear } from '../fx/fracture.js';
import { chunks, shards } from '../physics/debris.js';
import { FEATH } from '../fx/feathers.js';
import { dusts, gustAt, windAt } from '../fx/wind.js';
import { gShards, hitPane, panes } from '../physics/glass.js';
import { vehicles } from '../physics/vehicles.js';
import { cloths } from '../physics/cloth.js';
import { bulletPath, updatePhysics } from '../physics/hooks.js';
import { flyers, kickFlyers } from '../world/litter.js';
import { whirls } from '../world/dustDevils.js';
import { posterBy } from '../world/posters.js';
import { VM, WEAPONS, vm } from '../weapons/models.js';
import { later, shells, spinAudio, updateShells } from '../weapons/shells.js';
import { updateBullets } from '../weapons/bullets.js';
import { KC, endKillCam, killCamFrame, startFlightCam } from '../cams/bulletCam.js';
import { BAL_CLICKS, TWIRL_T, balAnim, pickupKnives, throwKnife, thrown, updateThrownAll } from '../weapons/knife.js';
import { BAKER, G, P, W, __set_scP, __set_scY, actors, applyRoster, bots, curId, scP, scY, sens } from './state.js';
import { TUT, TUT_STEPS, tutStep } from './tutorial.js';
import { civs, shout, shouts, updateCivs } from '../actors/civilians.js';
import { placeTPCam, tpOn, updatePlayerModel } from '../actors/playerBody.js';
import { damage } from './combat.js';
import { __set_dmgA, __set_hitA, __set_hurtA, __set_mdx, __set_mdy, canBuy, closeBuy, dmgA, equip, hitA, hurtA, mdx, mdy, playerShoot, switchTo, updatePlayer } from './player.js';
import { alive, endRound, nextRound, setupRound, startMatch } from './rounds.js';
import { specTarget, updateHUD } from '../hud/hud.js';
import { SM, slowScale } from './slowmo.js';

/* ---------------- main loop ---------------- */
let vmKick = 0, vmFlashT = 0, bobT = 0, swayX = 0, swayY = 0, menuT = 0;
const vmPos = V(.2, -.2, -.42);
setupRound(); G.phase = 'freeze'; G.phaseT = 999;
let last = performance.now();
function frame(_t, fixed) {
  const now = performance.now(), rdt = fixed || Math.min(.05, (now - last) / 1000); last = now;
  const dt = rdt * slowScale(rdt);
  const play = G.mode === 'play' && !G.paused;
  if (!play || KC.on) spinAudio(0);
  if (KC.on && play) { killCamFrame(dt); if (fixed) return; renderer.clear(); renderer.render(scene, camera); return; }
  if (KC.on && G.mode !== 'play') endKillCam();
  if (G.mode === 'menu') {
    menuT += dt * .06;
    { const [cp, cl] = MENUCAM(menuT); camera.position.copy(cp); camera.lookAt(cl); } camera.fov = 60; camera.updateProjectionMatrix();
    for (const b of bots) b.update(dt);
    updateCivs(dt);
  }
  if (play) {
    G.time += dt;
    if (G.phase === 'freeze') { G.phaseT -= dt; if (G.phaseT <= 0) { G.phase = 'live'; SFX.beep(990, 1); } }
    else if (G.phase === 'live') { if (OPT.explore) { if (P.alive) G.exploreDeadT = 0; else if ((G.exploreDeadT = (G.exploreDeadT || 0) + dt) > 2.5) { G.exploreDeadT = 0; setupRound(); } } // exploring: back at the start a moment after a fall
      if (!TUT.on && !MIS.on && !HOS.on && !OPT.explore) G.clock -= dt; tutStep(rdt); if (G.clock <= 0 && !MIS.on && !HOS.on) { const a = alive(0), b = alive(1); endRound(a > b ? 0 : b > a ? 1 : -1); } }
    else if (G.phase === 'end') {
      G.phaseT -= dt;
      if (G.phaseT <= 0) {
        const L = LEVELS[levelId], need = L.win || 7;
        if (G.score[0] >= need || G.score[1] >= need) {
          G.mode = 'over'; document.exitPointerLock?.();
          const won = G.score[0] >= need;
          $('endt').textContent = won ? (L.endWin || 'পুলিশের জয়! এলাকা এখন নিরাপদ') : (L.endLose || 'সন্ত্রাসীরা এলাকা দখল করেছে');
          $('endp').textContent = bn(`চূড়ান্ত স্কোর ${G.score[0]} – ${G.score[1]} · আপনার কিল ${P.kills}, মৃত্যু ${P.deaths}`);
          $('end').hidden = false;
        } else nextRound();
      }
    }
    // look
    const cw = WEAPONS[curId()];
    const fovT = W.zoom && cw.scope ? cw.scope[W.zoom - 1] : W.ads && !cw.melee ? cw.fov : 74;
    const s = .0022 * sens * fovT / 74;
    if (G.buying && !canBuy()) closeBuy(false);
    if (P.alive) { P.yaw -= mdx * s; P.pitch = clamp(P.pitch - mdy * s, -1.5, 1.5); }
    swayX = clamp(swayX - mdx * .00012, -.03, .03); swayY = clamp(swayY + mdy * .00012, -.03, .03);
    __set_mdx(__set_mdy(0));
    const hs = P.alive ? updatePlayer(dt) : 0;
    // weapon timers
    W.cd -= dt; W.sinceShot += dt; W.knifeA = Math.max(0, W.knifeA - dt / .35); 
    if (curId() === 'knife' && W.knives > 0 && W.knifeA === 0) {
      if (W.twirl < 0 && (W.twirlWait -= dt) <= 0) { W.twirl = 0; W.twirlT0 = 0; }
      if (W.twirl >= 0) {
        const s0 = W.twirl; W.twirl += dt / TWIRL_T;
        for (const c of BAL_CLICKS) if (s0 < c && W.twirl >= c) SFX.click();
        if (W.twirl >= 1) { W.twirl = -1; W.twirlWait = rand(.8, 2); }
      }
    }
    if (W.slot === 'melee' && W.knives <= 0 && W.knifeA === 0) switchTo(W.last === 'melee' ? 'primary' : W.last);
    if (P.alive) pickupKnives();
    for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; l.t -= dt; if (l.t <= 0) { later.splice(i, 1); l.fn(); } }
    if (W.drawT > 0) W.drawT -= dt;
    if (W.cycleT > 0) { W.cycleT -= dt; if (W.cycleT <= 0) { if (W.rezoom && cw.scope && W.reloadT <= 0) W.zoom = W.rezoom; W.rezoom = 0; } }
    if (W.reloadT > 0) { W.reloadT -= dt; if (W.reloadT <= 0) { const id = curId(), w = WEAPONS[id], need = w.mag - W.ammo[id], take = Math.min(need, W.res[id]); W.ammo[id] += take; W.res[id] -= take; } }
    if (W.zoom) { const k = (P.crouch > .5 ? .4 : 1); __set_scP(Math.sin(G.time * 1.3) * .0009 * k); __set_scY(Math.sin(G.time * .9 + 1) * .0012 * k); } else __set_scP(__set_scY(0));
    if (cw.spinup) {
      const want = (W.trigger || W.ads) && P.alive && W.reloadT <= 0 && W.drawT <= 0 && !G.buying;
      W.spin = clamp((W.spin || 0) + (want ? dt / cw.spinup : -dt / 1.4), 0, 1);
      VM[curId()].barrels.rotation.z += dt * W.spin * 45;
    } else W.spin = 0;
    spinAudio(cw.spinup ? W.spin : 0);
    if (W.trigger && P.alive && G.phase !== 'freeze' && !G.buying) playerShoot(false);
    P.punchP *= Math.exp(-dt * (W.sinceShot > .12 ? 9 : 2)); P.punchY *= Math.exp(-dt * (W.sinceShot > .12 ? 9 : 2));
    // player spotting
    if (P.alive && Math.random() < .3) for (const b of bots) if (b.team === 1 && b.alive) {
      const c = b.chest(); const dx = c.x - P.pos.x, dz = c.z - P.pos.z;
      if (Math.abs(angDiff(P.yaw, Math.atan2(-dx, -dz))) < 1 && los(camera.position, c)) b.spotT = G.time;
    }
    for (const b of bots) b.update(dt);
    updateCivs(dt);
    // camera
    if (P.alive) {
      camera.position.set(P.pos.x, P.pos.y + P.eye(), P.pos.z);
      camera.rotation.set(P.pitch + P.punchP + scP, P.yaw + P.punchY + scY, 0);
      if (tpOn()) placeTPCam();
      if (W.zoom) camera.fov = fovT; else camera.fov += (fovT - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();
    } else {
      const t = specTarget() || bots.find(b => b.alive) || bots[0];
      const back = V(-Math.sin(t.yaw), 0, -Math.cos(t.yaw));
      const want = t.pos.clone().addScaledVector(back, 2.6).add(V(.5 * Math.cos(t.yaw), 2.1, -.5 * Math.sin(t.yaw)));
      camera.position.lerp(want, Math.min(1, dt * 5));
      camera.lookAt(t.pos.x + Math.sin(t.yaw) * 4, 1.4, t.pos.z + Math.cos(t.yaw) * 4);
      camera.fov = 70; camera.updateProjectionMatrix();
    }
    // viewmodel
    const wid = curId(), w = WEAPONS[wid];
    for (const k in VM) VM[k].visible = k === wid;
    vm.visible = P.alive && !W.zoom && !tpOn();
    const target = W.ads && W.reloadT <= 0 && !w.melee && !w.scope ? w.ads : w.hip;
    vmPos.lerp(target, Math.min(1, dt * 14));
    if (P.onGround && hs > .5) bobT += dt * hs * 1.7;
    const bk = W.ads ? .2 : clamp(hs / 5, 0, 1);
    vmKick *= Math.exp(-dt * (w.heavy ? 18 - w.heavy * 7 : 18));
    const rl = W.reloadT > 0 ? Math.sin((1 - W.reloadT / w.reload) * Math.PI) : 0;
    const cyc = W.cycleT > 0 && (w.pump || w.bolt) ? Math.sin((1 - W.cycleT / w.rate) * Math.PI) : 0;
    if (VM.shotgun.pumpParts) for (const m of VM.shotgun.pumpParts) m.position.z = m.userData.z0 + (w.pump ? cyc * .1 : 0);
    const vg = VM[wid];
    // blowback: snap back, then spring home (heavier guns travel further and return slower); pistols lock open when empty
    if (vg.slides) for (const sl of vg.slides) {
      sl.blow = Math.max(0, sl.blow - dt / (.075 * (1 + (w.heavy || 0) * .9)));
      const b = sl.blow, k = b > .7 ? (1 - b) / .3 : b / .7;
      const open = w.slot === 'secondary' && !w.breakEject && W.ammo[wid] === 0 && W.reloadT <= 0;
      sl.m.position.z = sl.z0 + sl.travel * (open ? 1 : k);
    }
    if (vg.hinge) vg.hinge.rotation.x = -.6 * rl;
    if (vg.lever) vg.lever.rotation.x = 1.0 * rl;
    if (vg.swing) {
      const B = balAnim(W.twirl >= 0 ? W.twirl : 0), c = .06;
      vg.swing.rotation.x = B.th; vg.pinB.rotation.x = B.ps;
      vg.bal.rotation.x = B.sp; vg.bal.position.set(0, c * Math.sin(B.sp), c - c * Math.cos(B.sp)); // round the finger at the grip
      vg.hand.position.set(B.x, -.01 + B.y, .12 + B.z); vg.hand.rotation.set(B.rx, B.ry, B.rz);
      vg.visible = vg.visible && W.knives > 0;
    }
    const shake = w.heavy > 1 && W.sinceShot < .09 ? (w.heavy - 1) * .02 + .003 : 0;
    const ka = Math.sin(W.knifeA * Math.PI), slash = w.melee && !W.knifeAlt ? ka : 0, stab = w.melee && W.knifeAlt ? ka : 0;
    vm.position.set(vmPos.x + Math.sin(bobT) * .012 * bk + swayX - slash * .14 + gauss() * shake, vmPos.y - Math.abs(Math.cos(bobT)) * .012 * bk + swayY + gauss() * shake - rl * .09 - Math.max(0, W.drawT) * .5 - (w.bolt ? cyc * .04 : 0) + slash * .04,
      vmPos.z + vmKick * .045 - stab * .2);
    vm.rotation.set(vmKick * .07 + rl * .25 + (w.melee ? .25 : 0) + stab * .2, swayX * 2 + (W.ads ? 0 : .06) + (w.melee ? .3 + slash * .9 : 0), rl * .55 + (w.bolt ? cyc * .35 : 0) + slash * 1.1);
    swayX *= Math.exp(-dt * 8); swayY *= Math.exp(-dt * 8);
    if (vmFlashT > 0) { vmFlashT -= dt; if (vmFlashT <= 0) for (const k in VM) { if (VM[k].flash) VM[k].flash.visible = false; if (VM[k].sides) for (const sd of VM[k].sides) sd.flash.visible = false; } }
    flashLight.intensity *= Math.exp(-dt * 60);
    __set_hurtA(Math.max(0, hurtA - dt * 1.2)); __set_dmgA(Math.max(0, dmgA - dt * .8)); __set_hitA(Math.max(0, hitA - dt * 5));
    $('hurt').style.opacity = hurtA; $('dmg').firstChild.style.opacity = dmgA; $('hitm').style.opacity = hitA;
    if (ac) {
      const L = ac.listener, f = camera.getWorldDirection(V());
      listenerPos.copy(camera.position);
      if (L.positionX) { L.positionX.value = listenerPos.x; L.positionY.value = listenerPos.y; L.positionZ.value = listenerPos.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(listenerPos.x, listenerPos.y, listenerPos.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    }
    updatePlayerModel(dt, hs);
    updateHUD(hs);
  }
  // fx
  if (G.mode !== 'play' || !G.paused) { updateShells(dt); updateBullets(dt); updatePhysics(dt); if (G.mode === 'play') updateThrownAll(dt); }
  if (PROT.snd && (G.paused || G.mode !== 'play' || levelId !== 'shahbag')) protSound(0); // the square falls silent when paused or left
  for (const m of tracers) if (m.visible) { m.life -= dt; m.material.opacity = Math.max(0, m.life / .07) * .9; if (m.life <= 0) m.visible = false; }
  for (const m of parts) if (m.visible) { m.life -= dt; if (m.life <= 0) { m.visible = false; continue; } m.vel.y -= 9 * dt; m.position.addScaledVector(m.vel, dt); m.scale.setScalar(m.s * (m.life / m.max)); }
  if (fixed) return;
  renderer.clear();
  renderer.render(scene, camera);
  if (G.mode === 'play' && P.alive) { renderer.clearDepth(); renderer.render(vmScene, vmCam); }
}
// R3F's useFrame calls frame() every frame (src/game/GameCanvas.jsx)
window.__game = { OIL, explodeOil, pxdBoom, BLX, PXD, vehicles, BOOM, PXS, PXP, pxpDress, pxBlast, TGT, tmpMats, HOS, BRK, RAP, DIVE, hosEnter, hosBreach, hosDive, MET, MIS, TRN, BAKER, misEnter, startFlightCam, FC, fcFoeShot, FEATH, G, P, bots, W, camera, THREE, step: n => { for (let i = 0; i < n; i++) frame(0, 1 / 60); }, fx: { civs, TUT, TUT_STEPS, wear, applyRoster, startMatch, SM, KC_: () => KC, damage, actors, setupRound, hitPane, gShards, flyers, posterBy, whirls, decals, gustAt, windAt, kickFlyers, vehicles, panes, cloths, chunks, shards, solids, buildLevel, impact, rayWorld, bulletPath, WEAPONS, thrown, throwKnife, switchTo, KC, VM, shells, dusts, shouts, shout, equip } };

function __set_vmKick(v) { return (vmKick = v); } // lets other modules assign this module's vmKick
function __set_vmFlashT(v) { return (vmFlashT = v); } // lets other modules assign this module's vmFlashT
export { __set_vmFlashT, __set_vmKick, frame, vmFlashT, vmKick };
