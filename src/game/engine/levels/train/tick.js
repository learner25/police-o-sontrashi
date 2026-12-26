import './scenery.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../../core/util.js';
import { PUT_Y, __set_PUT_Y, level, seeded, solid, solids } from '../builder.js';
import { TR, TRN, trBake, trInside, trRoofTop, trTrain, trainMats } from './coach.js';
import { trOthers, trScenery, trScroll, trShiftB, trSound, trTracks, trUpdateOthers } from './scenery.js';
import { MIS } from './mission.js';
import { rebuildGrid } from '../../ai/navgrid.js';
import { burst } from '../../fx/effects.js';
import { __set_floorMat, floorMat } from '../../physics/debris.js';
import { addPane } from '../../physics/glass.js';
import { OIL } from '../depot/oil.js';
import { bots } from '../../game/state.js';

/* ---- every frame on this map ---- */
function trTick(dt) {
  TRN.t += dt;
  trScroll(dt);
  trUpdateOthers(dt);
  for (const f of TRN.fans) f.rotation.y += dt * 11;
  trSound(dt);
  if (TRN.bGroup && TRN.bArrive) { // train B rolling up alongside
    const a = TRN.bArrive; a.t += dt; const u = Math.min(1, a.t / a.dur), e = 1 - Math.pow(1 - u, 3);
    TRN.bGroup.position.z = a.z0 * (1 - e); TRN.beds[2].visible = true;
    if (u >= 1) { TRN.bArrive = null; trBHere(true); }
  }
  if (TRN.slide) { // train B closing in: wheels screech, sparks fly from the rails
    const s = TRN.slide; s.t += dt; const u = Math.min(1, s.t / s.dur), e = u * u * (3 - 2 * u), want = s.x0 + (s.x1 - s.x0) * e;
    const d = want - TRN.xb; trShiftB(d);
    for (const b of bots) if (b.onB && b.alive) b.pos.x += d;
    if (Math.random() < dt * 30) burst(V(TRN.xb - TR.HW + .1, TR.RAIL + TRN.y0 + .1, rand(-30, 30)), 5, 'spark', V(-1, .4, 0), 5);
    if (u >= 1) { TRN.slide = null; rebuildGrid(); }
  }
  MIS.tick(dt);
}
// train B arrives (or leaves): its collision joins the world's and the nav grid is rebuilt round it
function trBHere(on) {
  TRN.bHere = on;
  for (const b of TRN.bSolids) { const i = solids.indexOf(b); if (on && i < 0) solids.push(b); if (!on && i >= 0) solids.splice(i, 1); }
  if (TRN.bGroup) { TRN.bGroup.visible = on || !!TRN.bArrive; if (on) TRN.bGroup.position.z = 0; else if (!TRN.bArrive) TRN.bGroup.position.z = 400; }
  if (TRN.beds[2]) TRN.beds[2].visible = on || !!TRN.bArrive;
  rebuildGrid();
}
function trBuild() {
  if (!TRN.live) { TRN.mode = 'in'; TRN.xb = 4.5; TRN.bHere = true; }
  const TM = trainMats(), R = seeded(83), roof = TRN.mode === 'roof', inside = !roof; TRN.vk = 1;
  TRN.y0 = roof ? -TR.ROOF : 0; __set_PUT_Y(TRN.y0); TRN.fans = []; TM.fanGeo = null; // geometry goes with the level when it is cleared TRN.bArrive = null; TRN.slide = null; TRN.bomb = null;
  __set_floorMat(inside ? TM.floor : TM.roof);
  // train A
  trTrain(TM, TM.A, TRN.xa, 1, inside, level, '৬৫২৩');
  if (inside) TR.ZC.forEach((zc, i) => trInside(TM, TRN.xa, zc, TM.A, { ladder: i === 2 ? 13.8 : null, ladderSide: -1 }, R));
  // train B, in its own group so it can roll up and close in
  const n0 = solids.length;
  let paneG = null;
  TRN.bGroup = trBake(() => {
    trTrain(TM, TM.B, 0, -1, inside, null, '৬৫৫৮');
    if (inside) TR.ZC.forEach((zc, i) => trInside(TM, 0, zc, TM.B, { ladder: i === 1 ? -1.2 : null, ladderSide: 1 }, R));
  });
  // the glass of B's windows facing A, in the same group (built after the bake so it stays separate meshes)
  if (inside) {
    paneG = TRN.bGroup;
    for (const zc of TR.ZC) for (let i = 0; i < TR.WN; i++) {
      const z = zc - TR.L / 2 + 2.6 + i * (TR.L - 5.2) / (TR.WN - 1);
      addPane(paneG, new THREE.PlaneGeometry(1.24, TR.LINT - TR.SILL), V(-(TR.HW - .03), (TR.SILL + TR.LINT) / 2, z), new THREE.Euler(0, -Math.PI / 2, 0), 2, null);
    }
  }
  // the fans built for B were added to the level at x 0: move them into B's group
  for (const f of TRN.fans) if (Math.abs(f.position.x) < .01) { level.remove(f); f.position.y -= 0; TRN.bGroup.add(f); }
  TRN.bGroup.position.set(TRN.xb, 0, 0); level.add(TRN.bGroup);
  TRN.bSolids = solids.splice(n0).map(b => { b.min.x += TRN.xb; b.max.x += TRN.xb; return b; });
  if (roof) {
    // the roof tops, built in roof coordinates (y 0 on the roof)
    __set_PUT_Y(0);
    TR.ZC.forEach((zc, i) => trRoofTop(TM, TRN.xa, zc, R, i === 2 ? 13.8 : null, null, -1));
    const bin = [];
    const top = trBake(() => TR.ZC.forEach((zc, i) => trRoofTop(TM, 0, zc, R, i === 1 ? -1.2 : null, bin, 1)));
    for (const b of bin) { const i = solids.indexOf(b); if (i >= 0) solids.splice(i, 1); b.min.x += TRN.xb; b.max.x += TRN.xb; TRN.bSolids.push(b); }
    for (const c of [...top.children]) TRN.bGroup.add(c);
    // the loco cabs stand higher than the roofs: nobody walks on past the front coach
    solid(TRN.xa, -TR.END - 1.4, 3.2, 2.2, 2.4, 0, 'c-veh').mat = TM.locoBody;
    const lb = solid(TRN.xb, -TR.END - 1.4, 3.2, 2.2, 2.4, 0, 'c-veh'); lb.mat = TM.locoBody; solids.pop(); TRN.bSolids.push(lb);
  }
  __set_PUT_Y(0);
  trTracks(TM);
  trScenery(TM);
  trOthers(TM);
  // a light for the bomb's blast
  OIL.light = new THREE.PointLight(0xffa050, 0, 60, 2); OIL.light.position.set(0, -50, 0); level.add(OIL.light);
  trBHere(TRN.bHere);
}

export { trBuild, trTick };
