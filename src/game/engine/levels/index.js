import './dhakeshwari/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { scene } from '../core/renderer.js';
import { hemi, makeEnv, skyGeo, sun, sunDisc } from '../world/sky.js';
import { tgtClear } from '../game/targets.js';
import { DECK, LAIM, LIMPACT, LROUND, LSHOT, LTICK, MENUCAM, PUT_Y, ROAM, ROUTES0, SLICK, SPAWN, __set_DECK, __set_LAIM, __set_LIMPACT, __set_LROUND, __set_LSHOT, __set_LTICK, __set_MENUCAM, __set_PUT_Y, __set_ROAM, __set_ROUTES0, __set_SLICK, __set_SPAWN, __set_levelId, clearLevel, flushLevel, levelId } from './builder.js';
import { dhakaMats, fontReady } from '../world/dhakaTextures.js';
import { vx } from '../world/props.js';
import { trStopSound } from './train/scenery.js';
import { TRAIN_ID } from './train/mission.js';
import { shahbagMats } from './shahbag/kit.js';
import { PXD, pxpClear, pxpDress } from './physx/kit.js';
import { tutorialLevel } from './tutorial/index.js';
import { yardLevel } from './yard/index.js';
import { slumLevel } from './slum/index.js';
import { streetLevel } from './street/index.js';
import { stationLevel } from './station/index.js';
import { roofLevel } from './roof/index.js';
import { depotLevel } from './depot/index.js';
import { trainLevel } from './train/index.js';
import { gulshanLevel } from './gulshan/index.js';
import { shahbagLevel } from './shahbag/index.js';
import { churchLevel } from './church/index.js';
import { mosqueLevel } from './mosque/index.js';
import { pagodaLevel } from './pagoda/index.js';
import { dhakeshwariLevel } from './dhakeshwari/index.js';
import { rebuildGrid } from '../ai/navgrid.js';
import { metroStop } from './street/metro.js';
import { decals } from '../fx/effects.js';
import { messUp } from '../world/grime.js';
import { civs, placeCivs } from '../actors/civilians.js';

import { dressDhaka, demoCamera } from './dhaka.js';

Object.assign(slumLevel, {
  sky:['#8da9bd','#ffebce'],fog:[0xead7c2,32,127],sun:[0xffd19e,3.25],
  sunPos:[28,22,34],hemi:[0xe1ecff,0xbaa58a,1.83],
  menu:t=>[new THREE.Vector3(4+Math.sin(t)*3,9.1,20+Math.cos(t)*3),new THREE.Vector3(0,4.8,-6)]
});
Object.assign(streetLevel, {
  sky:['#a6baca','#fff1db'],fog:[0xe5d4bf,31,125],sun:[0xffdfb2,3.45],
  sunPos:[-27,26,34],hemi:[0xe1eeff,0xaaa093,1.94],
  menu:t=>[new THREE.Vector3(5.1+Math.sin(t)*1.2,3.42,23+Math.cos(t)*3),new THREE.Vector3(3.3,2.65,-7)]
});

const LEVELS = {
  tutorial: tutorialLevel,
  yard: yardLevel,
  slum: slumLevel,
  street: streetLevel,
  station: stationLevel,
  roof: roofLevel,
  depot: depotLevel,
  train: trainLevel,
  gulshan: gulshanLevel,
  shahbag: shahbagLevel,
  church: churchLevel,
  mosque: mosqueLevel,
  pagoda: pagodaLevel,
  dhakeshwari: dhakeshwariLevel,
};

// level ৯, বোমা: গতি's last stage on its own, the bomb somewhere in Baker's train and three minutes on the clock
LEVELS.bomb = Object.defineProperties({}, Object.getOwnPropertyDescriptors(LEVELS.train));
Object.assign(LEVELS.bomb, { name: 'বস লড়াই: বোমা', startStage: 5, tip: 'মটকু বাকেরের ট্রেনে বোমা · খুঁজে নিষ্ক্রিয় করুন' });

/* ---- sky colours per level ---- */
function setSky(top, hor) {
  const pa = skyGeo.attributes.position, col = skyGeo.attributes.color, t = new THREE.Color(top), h = new THREE.Color(hor), c = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 400; c.copy(h).lerp(t, Math.pow(Math.max(0, y), 0.55)); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
}
function buildLevel(id) {
  if (!LEVELS[id]) id = 'yard';
  const L = LEVELS[id];
  if (!TRAIN_ID[id]) trStopSound();
  if (id !== 'street') metroStop();
  if (dhakaMats.m && !dhakaMats.m.font && fontReady()) dhakaMats.m = null;
  if (shahbagMats.m && !shahbagMats.m.font && fontReady()) shahbagMats.m = null;
  __set_DECK(L.deck || null); __set_LTICK(L.tick || null); __set_LSHOT(L.shot || null); __set_PUT_Y(0); __set_LIMPACT(L.impact || null); __set_LROUND(L.round || null); __set_SLICK(L.slick || null); __set_LAIM(L.aim || null);
  clearLevel(); tgtClear(); pxpClear(); PXD.id = id; L.build();
  if (id === 'street' || id === 'slum') dressDhaka(id, dhakaMats());
  messUp(id); flushLevel(); vx().tail.emissiveIntensity = L.tailGlow || 1; // Gulshan's jam glows with brake lights
  for (const d of decals) d.visible = false;
  setSky(...L.sky); makeEnv(L.fog[0]); scene.fog.color.setHex(L.fog[0]); scene.fog.near = L.fog[1]; scene.fog.far = L.fog[2];
  sun.color.setHex(L.sun[0]); sun.intensity = L.sun[1]; hemi.color.setHex(L.hemi[0]);
  { const sp = L.sunPos || [-34, 46, 24]; sun.position.set(sp[0], sp[1], sp[2]); if (L.sunPos) sunDisc.position.set(sp[0], sp[1], sp[2]).setLength(340); else sunDisc.position.set(-190, 260, 140); sunDisc.lookAt(0, 0, 0); sunDisc.material.color.setHex(L.sunDisc || 0xfff3d6); } hemi.groundColor.setHex(L.hemi[1]); hemi.intensity = L.hemi[2];
  __set_ROUTES0(L.routes); __set_ROAM(ROUTES0.flat().concat(ROUTES0.flat().map(([x, z]) => [-x, -z]))); __set_SPAWN(L.spawn); __set_MENUCAM(demoCamera(id,L.menu));
  rebuildGrid(); __set_levelId(id); pxpDress(id);
  if (civs && civs.length) placeCivs();
}

export { LEVELS, buildLevel };



// Start a fresh graphics context when the menu switches between high-detail maps.
// The existing ?map entry point selects the requested map on startup.
for (const name of ['map','map2']) {
  document.getElementById(name)?.addEventListener('click', event => {
    const next = event.target.closest('button[data-m]')?.dataset.m;
    if (!Object.hasOwn(LEVELS,next) || next === levelId) return;
    if (![next,levelId].some(key => key === 'slum' || key === 'street')) return;
    event.stopImmediatePropagation();
    try {
      const settings = JSON.parse(localStorage.getItem('saltworks') || '{}');
      localStorage.setItem('saltworks', JSON.stringify({...settings,map:next}));
    } catch {}
    const url = new URL(location.href);
    url.searchParams.set('map',next);
    location.replace(url);
  },true);
}

