// Dhawa (ধাওয়া): a police pursuit through the lanes of Old Dhaka.
// main.js wires everything together: renderer and post, the overcast sky, the city, the two
// cars and their physics, traffic, the crowd, the gun, the camera director, sound and the HUD.
import * as THREE from 'three-r187/webgpu';
import { pass, uniform, vec2, vec3, vec4, float, mix, smoothstep, screenUV, rand, time, fract, Fn, normalize, positionWorld, cameraPosition, max, pow, dot, mx_fractal_noise_float } from 'three-r187/tsl';
import { bloom } from 'three-r187/addons/tsl/display/BloomNode.js';
import { clamp, damp, smooth, wrapAngle, R, $ } from './util.js';
import { makeFacades, makeShops, makeSigns, makeAsphalt, makeConcrete, makePoliceDecal, makeRickshawArt, makeSprite } from './textures.js';
import { StaticWorld, Car, CAR_SPECS, obbHit, resolve } from './physics.js';
import { loadKit } from './kit.js';
import { buildCity } from './city.js';
import { buildPolice, buildBike, buildSuspect, buildPropGeometries, crackedGlass } from './vehicles.js';
import { buildGraph, SuspectAI, PoliceAI } from './ai.js';
import { Props } from './props.js';
import { Crowd } from './crowd.js';
import { FX, holeTexture } from './fx.js';
import { CameraDirector, MODES, MODE_NAMES } from './camera.js';
import { Audio } from './audio.js';
import { HUD, bn } from './hud.js';
import { Extra } from './extra.js';
import { PX, pxStart, pxStep, pxCars, pxClear, pxBox, pxDrop, PxChips } from './pxworld.js';
import pxWasmUrl from 'physx-js-webidl/physx-js-webidl.wasm?url'; // PhysX's WebAssembly file, served from the build
import { host } from '../host.js';
// settings shared with the main game's page: volume, the bullet ripples, fullscreen with the keyboard held
const OPT = { vol: 0.8, fx: true, full: true };
try { const s = JSON.parse(localStorage.getItem('saltworks') || '{}'); if (s.vol != null && isFinite(s.vol)) OPT.vol = Math.min(1, Math.max(0, +s.vol)); if (s.fx === false) OPT.fx = false; if (s.full === false) OPT.full = false; } catch {}
function saveOpt() { try { let o = {}; try { o = JSON.parse(localStorage.getItem('saltworks') || '{}') || {}; } catch {} localStorage.setItem('saltworks', JSON.stringify({ ...o, vol: OPT.vol, fx: OPT.fx })); } catch {} }

const canvas = $('view');
const STEP = 1 / 120;
const PROP_VALUE = { rickshaw: 18000, cng: 65000, cart: 4000, crates: 1500, stall: 9000, teaBench: 2500 };
const PROP_SOUND = { rickshaw: 'metal', cng: 'metal', cart: 'wood', crates: 'wood', stall: 'wood', teaBench: 'glass' };
const PROP_DEBRIS = { rickshaw: ['#c9302c', '#e6c229', '#2d8a4e', '#c0c0c0'], cng: ['#2d8a4e', '#1c1c1c', '#cfcfcf'], cart: ['#e07b24', '#f2c12e', '#7cb342', '#c62828', '#8b5a2b'], crates: ['#8b5a2b', '#a0703c'], stall: ['#8b5a2b', '#d35400', '#f1c40f'], teaBench: ['#6d4c33', '#e8e2d0', '#cfe8ff'] };
const MAG = 8;

let renderer, scene, camera, pipeline, sun, uHurt, uSat, extra;
let T, city, world, graph, props, crowd, fx, dir, audio, hud, chips;
let police, rigs = {}, suspectRig, player, suspect, ai, pai, policeLights = [];
// how many hits (bullets and hard crashes) the police car can take before it is out of the chase
const HIT_LIMIT = 20;
// the boss: মোচওয়ালা রাজু leans out of the microbus to shoot; bullets and the knife can only find him then
const RAJU_HP = 100, HEAD_DMG = 34, BODY_DMG = 12, KNIFE_DMG = 55;
function takeHit(what) {
  if (G.state !== 'playing') return;
  G.hits++;
  // a shot-up car loses power: the chase gets harder as the hits add up
  player.vmax = player.spec.vmax * (1 - 0.3 * G.hits / HIT_LIMIT);
  player.engine = player.spec.engine * (1 - 0.3 * G.hits / HIT_LIMIT);
  if (G.hits === Math.ceil(HIT_LIMIT * 0.5)) hud.feed(G.vehicle === 'bike' ? 'বাইকটা গুলিতে ঝাঁঝরা' : 'গাড়িটা গুলিতে ঝাঁঝরা', 'bad');
  if (G.hits === HIT_LIMIT - 3) hud.banner('আর ৩টা গুলি খেলেই রাজু পালাবে', what, 2, 'bad');
  if (G.hits >= HIT_LIMIT) {
    hud.banner('ধরা গেল না', `পুলিশের ${vehName()} আর ধাওয়া করতে পারছে না`, 3, 'bad');
    dir.slow(0.4, 1.4); dir.addTrauma(0.6); audio.impact(0.9, 'metal');
    endGame(false, 'রাজু পালিয়ে গেল');
  }
}
const G = {
  state: 'loading', hits: 0, time: 0, damage: 0, nearMisses: 0, civHits: 0, escape: 0, ammo: MAG, reloadT: 0, fireT: 0,
  siren: true, vehicle: 'car', gunSide: 1, best: 0, arrestT: 0, introT: 0, result: null, hornT: 2, screamT: 0, propHome: [],
  impactMax: 0, impactKind: 'metal', lastScrape: 0, raju: { hp: 100, max: 100, flash: 0 }, killT: 0, bc: null, knife: null, headCam: 0,
};
const keys = new Set();
const mouse = { aim: false, fire: false, locked: false, dragging: false };
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();

function setStatus(t) { $('status').textContent = t; }

// ───────────────────────────── renderer, scene, sky ─────────────────────────────
async function initRenderer() {
  // the renderer is created with these same options, and initialised, by the R3F <Canvas> (src/dhawa/DhawaCanvas.jsx)
  renderer = host.renderer;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('backend').textContent = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
}

const HAZE = new THREE.Color(0.8, 0.67, 0.5);
// Hazy Old Dhaka afternoon, like Saimon's street photo: a broken cloud deck, dusty golden haze at the
// horizon. It stays below the bloom threshold, so nothing glares.
function makeSkyDome(clouds, radius) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  mat.fog = false;
  mat.colorNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition)).toVar();
    const up = max(d.y, 0.0);
    const zen = vec3(0.5, 0.53, 0.56), mid = vec3(0.74, 0.67, 0.56), hor = vec3(HAZE.r, HAZE.g, HAZE.b), gnd = vec3(0.32, 0.3, 0.27);
    const c = mix(hor, mid, smoothstep(0.0, 0.25, up)).toVar();
    c.assign(mix(c, zen, smoothstep(0.25, 0.9, up)));
    if (clouds) {
      const cuv = d.xz.div(max(d.y, 0.06)).mul(0.6).add(vec2(time.mul(0.008), time.mul(0.004)));
      const n = mx_fractal_noise_float(cuv, 5, 2.0, 0.5);
      const n2 = mx_fractal_noise_float(cuv.mul(2.7).add(7.3), 3, 2.0, 0.5);
      const cover = smoothstep(-0.3, 0.35, n).mul(smoothstep(0.02, 0.16, up));
      const dark = smoothstep(0.0, 0.6, n.add(n2.mul(0.4)));
      const cloudCol = mix(vec3(0.8, 0.73, 0.64), vec3(0.45, 0.42, 0.4), dark);
      c.assign(mix(c, cloudCol, cover.mul(0.92)));
    }
    c.assign(mix(c, gnd, smoothstep(0.0, 0.08, d.y.negate())));
    return c;
  })();
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -1; return m;
}

function buildScene() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE.clone().multiplyScalar(0.9), 0.0078);
  camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.12, 2500);
  scene.add(makeSkyDome(true, 1800));
  const envScene = new THREE.Scene(); envScene.add(makeSkyDome(false, 500));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0, 1, 2000).texture;
  scene.environmentIntensity = 0.85;
  // soft key light through the cloud deck: low intensity, wide soft shadows
  sun = new THREE.DirectionalLight(new THREE.Color(1, 0.8, 0.58), 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 5; sc.far = 300;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.5; sun.shadow.radius = 6;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.8, 0.74, 0.68), new THREE.Color(0.38, 0.3, 0.22), 1.55));

  // post: bloom on the light bar and shop lights, vignette, grain, a red edge when hurt
  pipeline = new THREE.RenderPipeline(renderer);
  const sp = pass(scene, camera);
  const col = sp.getTextureNode('output');
  const bl = bloom(col, 0.45, 0.45, 1.0);
  uHurt = uniform(0);
  const dd = screenUV.sub(0.5).length();
  const vig = float(1).sub(smoothstep(0.35, 0.9, dd).mul(0.55));
  let c = col.rgb.add(bl.rgb).mul(vig);
  c = mix(c, c.mul(vec3(1.5, 0.45, 0.4)), smoothstep(0.25, 0.8, dd).mul(uHurt));
  // the kill: the colour drains out while time crawls
  uSat = uniform(0);
  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))).mul(vec3(0.9, 0.97, 1.1)), uSat);
  c = c.add(rand(screenUV.add(fract(time.mul(7.13)))).sub(0.5).mul(0.03));
  pipeline.outputNode = vec4(c, float(1));
}

function makeAssets() {
  const tankGeo = new THREE.CylinderGeometry(0.7, 0.7, 2.2, 12);
  const domeGeo = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const coneGeo = new THREE.ConeGeometry(0.5, 1, 8); coneGeo.translate(0, 0.5, 0);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const coilGeo = new THREE.TorusGeometry(0.35, 0.03, 4, 14);
  T = {
    facades: makeFacades(), shops: makeShops(), signs: makeSigns(), asphalt: makeAsphalt(),
    roofTex: makeConcrete('#8e877b', 0), walkTex: makeConcrete('#a59f94', 4),
    policeDecal: makePoliceDecal(), rickshawArt: makeRickshawArt(),
    smoke: makeSprite('smoke'), spark: makeSprite('spark'),
    tankGeo, domeGeo, coneGeo, cylGeo, coilGeo,
  };
}

function buildWorld() {
  world = new StaticWorld(16);
  city = buildCity(scene, T, world);
  graph = buildGraph(city);
  props = new Props(scene, buildPropGeometries(T), city, graph, world);
  G.propHome = props.items.map(p => ({ x: p.x, z: p.z, h: p.h }));
  crowd = new Crowd(scene, city, 150);
  extra = new Extra(scene, camera, world, city);
  fx = new FX(scene, T);
  chips = new PxChips(scene);
  pxStart(world, globalThis.__PHYSX ? () => Promise.resolve(globalThis.__PHYSX) : () => import('physx-js-webidl').then(m => m.default({ locateFile: () => pxWasmUrl }))); // NVIDIA PhysX

  rigs.car = buildPolice(T); rigs.bike = buildBike(T); scene.add(rigs.car.root, rigs.bike.root); police = rigs.car; rigs.bike.root.visible = false;
  suspectRig = buildSuspect(); scene.add(suspectRig.root);
  for (const c of [0xff2020, 0x2050ff]) { const l = new THREE.PointLight(c, 0, 16, 2); scene.add(l); policeLights.push(l); }
  player = new Car(CAR_SPECS.police, 0, 0, 0);
  suspect = new Car(CAR_SPECS.suspect, 0, 0, 0);
  dir = new CameraDirector(camera, world);
  audio = new Audio(); audio.vol = OPT.vol;
  hud = new HUD(city);
  // with effects off the ripples only show in the bullet and knife cams, the kill and slow motion
  fx.ripples.gate = () => OPT.fx || !!G.bc || !!(G.knife && !G.knife.done) || G.killT > 0 || !!dir.override || !!dir.bt || dir.slowT > 0 || dir.timeScale < 0.97;

  props.onHit = onPropHit;
  props.onBell = p => { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < 40) audio.bell(d); };
}

// ───────────────────────────── round setup ─────────────────────────────
const vehName = () => G.vehicle === 'bike' ? 'বাইক' : 'গাড়ি';
// choose the chase vehicle: the police pickup, or the motorbike with you riding pillion
function setVehicle(v) {
  G.vehicle = v === 'bike' ? 'bike' : 'car';
  police = rigs[G.vehicle];
  rigs.car.root.visible = G.vehicle === 'car'; rigs.bike.root.visible = G.vehicle === 'bike';
  player.setSpec(G.vehicle === 'bike' ? CAR_SPECS.bike : CAR_SPECS.police);
  dir.freeAim = G.vehicle === 'bike';
  $('jumpBtn')?.toggleAttribute?.('hidden', G.vehicle !== 'bike');
  for (const id of ['vCar', 'vBike']) $(id)?.classList?.toggle('ghost', (id === 'vBike') !== (G.vehicle === 'bike'));
}
function placeCars() {
  const N = city.N, id = (i, j) => i * N + j;
  const a = graph.nodes[id(3, 1)], b = graph.nodes[id(3, 2)];
  const h = Math.atan2(b.x - a.x, b.z - a.z), fx = Math.sin(h), fz = Math.cos(h);
  const sx = a.x + fx * 26, sz = a.z + fz * 26;
  Object.assign(suspect, { x: sx, z: sz, h, vx: fx * 6, vz: fz * 6, w: 0, health: 1, steer: 0, pitch: 0, roll: 0 });
  Object.assign(player, { x: sx - fx * 20, z: sz - fz * 20, h, vx: fx * 5, vz: fz * 5, w: 0, health: 1, steer: 0, pitch: 0, roll: 0, y: 0, vy: 0, landed: 0 });
  for (const c of [player, suspect]) Object.assign(c.input, { throttle: 0, brake: 0, reverse: 0, steer: 0, handbrake: 0 });
  ai = new SuspectAI(suspect, graph, a.id, b.id);
  pai = new PoliceAI(player, graph, world, ai, suspect, a.id, b.id);
  pai.lookAhead = jumpableAhead;
  G.stuckT = 0; G.respawnCool = 0; G.anchor = null;
  G.en = { state: 'idle', t: 4, side: 1, lean: 0, shots: 0, fireT: 0, pinnedT: 0 }; G.lean = 0;
}

function resetRound() {
  placeCars();
  player.vmax = player.spec.vmax; player.engine = player.spec.engine;
  props.items.forEach((p, i) => {
    props.unphys(p);
    if (p.drive) props.placeTraffic(p, player);
    else { const h = G.propHome[i]; Object.assign(p, { x: h.x, z: h.z, h: h.h, y: 0, vx: 0, vz: 0, w: 0, vy: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, awake: false, wrecked: false, damageTaka: 0, shotHits: 0, fractured: false }); p.rider = !!props.types[p.type].g.rider; }
    props.write(p);
  });
  crowd.reset(player);
  fx.clear(); chips.clear(); rajuFallReset();
  repairCar(rigs.car); repairCar(rigs.bike); repairCar(suspectRig);
  Object.assign(G, { hits: 0, time: 0, damage: 0, nearMisses: 0, civHits: 0, escape: 0, ammo: MAG, reloadT: 0, fireT: 0, arrestT: 0, result: null, impactMax: 0, disabledT: 0, boxT: 0 });
  dir.override = null; dir.whip = null; dir.bt = null; dir.slowT = 0; dir.worldSlowT = 0; dir.carScale = 1; dir.timeScale = 1; dir.trauma = 0;
  G.focus = 1; G.focusOn = false; G.autoSlowCool = 0; G.wasLean = false; G.focusMuffT = 0;
  G.raju = { hp: RAJU_HP, max: RAJU_HP, flash: 0 }; G.rajuLow = false; G.killT = 0; G.bc = null; G.headCam = 0; G.knifeHint = '';
  clearKnives(); extra?.clear();
  syncRigs(0);
}

function startGame() {
  audio.start();
  setVehicle(G.vehicle);
  resetRound();
  G.state = 'intro'; G.introT = 3.6;
  dir.intro({ player, suspect });
  $('menu').hidden = true; $('results').hidden = true; $('pause').hidden = true;
  hud.show(true);
  hud.banner('ধাওয়া!', 'মেরুন মাইক্রোবাসে মোচওয়ালা রাজু। থামান তাকে!', 3);
  lockPointer();
}

function endGame(win, reason) {
  if (G.state === 'over') return;
  G.state = 'over';
  const t = G.time, score = Math.max(0, Math.round((win ? (reason === 'raju' ? 15000 : 12000) : 0) + (G.raju.max - Math.max(0, G.raju.hp)) * 40 + Math.max(0, 240 - t) * 25 + G.nearMisses * 150 - G.civHits * 1500 - G.damage / 40));
  if (win && score > G.best) G.best = score;
  audio.stinger(win);
  G.result = { win, reason, score };
  setTimeout(() => {
    if (G.state !== 'over') return;
    document.exitPointerLock?.();
    $('rTitle').textContent = win ? (reason === 'raju' ? 'মোচওয়ালা রাজু খতম!' : 'গ্রেফতার!') : reason;
    $('rSub').textContent = win ? (reason === 'raju' ? 'বস লড়াই জিতেছেন। পুরান ঢাকা এখন নিরাপদ।' : 'রাজু আর তার চালক এখন পুলিশের হেফাজতে।') : G.hits >= HIT_LIMIT ? `পুলিশের ${vehName()} ${bn(G.hits)}টা গুলি খেয়ে থেমে গেছে। মাইক্রোবাস নিয়ে রাজু পালিয়েছে।` : 'ধাওয়া শেষ।';
    const mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, '0');
    $('rTime').textContent = bn(`${mm}:${ss}`);
    $('rNear').textContent = bn(G.nearMisses);
    $('rCiv').textContent = bn(G.civHits);
    $('rDmg').textContent = '৳ ' + bn(Math.round(G.damage).toLocaleString('en-IN'));
    $('rScore').textContent = bn(score.toLocaleString());
    $('rBest').textContent = G.best ? `সেরা স্কোর: ${bn(G.best.toLocaleString())}` : '';
    $('results').hidden = false;
  }, win ? (reason === 'raju' ? 1200 : 3200) : G.hits >= HIT_LIMIT ? 4200 : 1800);
}

// ───────────────────────────── events ─────────────────────────────
function onPropHit(p, c, dv, hit, riderOff, before) {
  const isPlayer = c === player;
  const power = clamp(before / 28, 0.15, 1);
  const d = Math.hypot(p.x - player.x, p.z - player.z);
  if (d < 60) audio.impact(power * (isPlayer ? 1 : 0.6) * clamp(1 - d / 60, 0.2, 1), PROP_SOUND[p.type] || 'metal');
  // fruit, wood and glass fly
  const cols = PROP_DEBRIS[p.type] || ['#888'];
  const n = Math.round(clamp(dv * 2, 3, 14));
  for (let i = 0; i < n; i++) fx.debris.emit(p.x + R(-0.5, 0.5), 0.6 + R(0, 0.8), p.z + R(-0.5, 0.5), c.vx * 0.4 + R(-3, 3), R(2, 6), c.vz * 0.4 + R(-3, 3), R(0.08, 0.22), cols[i % cols.length], R(3, 6));
  fx.dust(p.x, 0.3, p.z, 5, 2.2);
  const vehicle = p.type === 'rickshaw' || p.type === 'cng';
  if (vehicle) fx.sparks(hit.px, 0.6, hit.pz, hit.nx, hit.nz, 8);
  // smashed: slow motion and debris thrown out (every rickshaw or CNG hit; harder hits for stalls and carts)
  if (d < 55 && (vehicle ? before > 4 : before > 7)) smash(p.x, 0.7, p.z, c, cols, power, vehicle);
  if (isPlayer) {
    const value = PROP_VALUE[p.type] || 2000, add = Math.min(value - p.damageTaka, value * clamp(dv / 5, 0.25, 1));
    if (add > 0) { p.damageTaka += add; G.damage += add; }
    dir.impact(p.x, p.z, power * 0.8, ctx());
    if (riderOff) hud.feed(p.type === 'cng' ? 'সিএনজিচালক লাফিয়ে সরে গেলেন' : 'রিকশাওয়ালা লাফিয়ে সরে গেলেন');
  } else if (d < 45) dir.addTrauma(0.15 * power);
}

// a smash in slow motion: debris flies out and hangs while the lens swings round it
const WALL_CHIPS = ['#c9b79c', '#a8553a', '#8f8a80', '#d8cbb0', '#6e4a3a'], ROAD_CHIPS = ['#4a4744', '#6b6660', '#3a3836'];
const CAR_DEBRIS = { police: ['#f2f2f2', '#1f2b45', '#c0c0c0', '#2a2a2a'], suspect: ['#e8e0c8', '#3a6b8c', '#c0c0c0', '#2a2a2a'] };
function smash(x, y, z, c, cols, power, big) {
  if (G.state !== 'playing') return;
  fx.burst(x, y, z, c.vx, c.vz, cols, Math.round(10 + power * 16), power);
  chips.burst(x, y, z, c.vx, c.vz, cols, Math.round(3 + power * 5), 0.6 + power * 0.6); // PhysX planks and panels
  extra.dust(x, y, z, 0, 1, 0, '#a89a80', 1 + power, 3); extra.kick(x, 0, z, 2.5, 4);
  if (dir.bulletTime(x, y, z, power, ctx(), big)) audio.impact(clamp(power + 0.2, 0.4, 1), 'metal');
}

function onKnock(p, o, sp) {
  if (o.isPlayer) {
    G.civHits++; G.damage += 5000;
    hud.feed('পথচারীকে ধাক্কা: জরিমানা', 'bad');
    dir.addTrauma(0.3);
  }
  audio.scream(Math.hypot(p.x - player.x, p.z - player.z));
}

// ───────────────────────────── jump & respawn ─────────────────────────────
// the motorbike's rider hops a cart, stall or rickshaw that blocks the lane, if there is speed for it
function jumpableAhead(car) {
  const fx = Math.sin(car.h), fz = Math.cos(car.h), lx = fz, lz = -fx, sp = car.speed;
  if (sp < 9) return false;
  for (const p of props.items) {
    if (p.y > 0.3) continue;
    const dx = p.x - car.x, dz = p.z - car.z;
    if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
    const along = dx * fx + dz * fz, lat = Math.abs(dx * lx + dz * lz), ext = Math.max(p.hl, p.hw);
    if (lat > ext + car.hw + 0.25) continue;
    const gap = along - car.hl - ext;
    if (gap < 0 || gap / sp < 0.12 || gap / sp > 0.34) continue;
    if ((gap + 2 * ext + 2 * car.hl) / sp > 0.8) continue; // not enough speed to clear it
    return true;
  }
  return false;
}
function tryJump(byAI) {
  if (G.state !== 'playing' || !player.jump(byAI ? 1 : 1.05)) return false;
  G.jumps = (G.jumps || 0) + 1; audio.impact(0.25, 'metal'); dir.addTrauma(0.08);
  if (!byAI) hud.feed('লাফ');
  return true;
}
// put the chase vehicle back on the nearest clear stretch of road, facing the chase
function respawn() {
  if (G.state !== 'playing' || G.respawnCool > 0) return;
  let best = null, bs = Infinity;
  const done = new Set();
  for (const A of graph.nodes) for (const id of A.nb) {
    const key = A.id < id ? A.id + ':' + id : id + ':' + A.id; if (done.has(key)) continue; done.add(key);
    const B = graph.nodes[id], ex = B.x - A.x, ez = B.z - A.z, len = Math.hypot(ex, ez); if (len < 1) continue;
    const ux = ex / len, uz = ez / len;
    for (let t = 6; t < len - 6; t += 4) {
      const x = A.x + ux * t, z = A.z + uz * t;
      const dp = Math.hypot(x - player.x, z - player.z), ds = Math.hypot(x - suspect.x, z - suspect.z);
      if (dp < 5 || dp > 160 || ds < 12) continue;
      const score = dp + ds * 0.25; if (score >= bs) continue;
      if (world.solidAt(x, z, 1.4) || world.solidAt(x + ux * 3, z + uz * 3, 1) || world.solidAt(x - ux * 3, z - uz * 3, 1)) continue;
      if (props.items.some(p => Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 4)) continue;
      // face the way that leads towards the microbus
      const dir1 = (suspect.x - x) * ux + (suspect.z - z) * uz >= 0 ? 1 : -1;
      bs = score; best = { x, z, h: Math.atan2(ux * dir1, uz * dir1) };
    }
  }
  if (!best) { G.respawnCool = 3; hud.feed('কাছে ফাঁকা রাস্তা নেই'); return; }
  const f = 4;
  Object.assign(player, { x: best.x, z: best.z, h: best.h, vx: Math.sin(best.h) * f, vz: Math.cos(best.h) * f, w: 0, steer: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, y: 0, vy: 0, landed: 0 });
  Object.assign(pai, { reverseT: 0, stuckT: 0, turn: null, turnSteer: null, escT: 0, stuckN: 0, uStuck: 0, fwdT: 0, pivotH: undefined });
  pai.replanFromPosition(); pai.planT = 0;
  G.stuckT = 0; G.anchor = null; G.respawnCool = 3; G.respawns = (G.respawns || 0) + 1;
  fx.dust(player.x, 0.5, player.z, 10, 2.5);
  dir.cut(); hud.feed('আবার রাস্তায়');
}

// ───────────────────────────── physics ─────────────────────────────
const near = [];
function carWorld(car, isPlayer) {
  world.query(car.x, car.z, 5, near);
  for (const b of near) {
    const hit = obbHit(car, b); if (!hit) continue;
    const vn = car.vx * hit.nx + car.vz * hit.nz;
    const j = resolve(car, b, hit, 0.12, 0.55);
    const dv = j * car.invM;
    if (dv > 2.5) {
      if (isPlayer) { player.health = Math.max(0, player.health - (dv - 2.5) * 0.011); if (dv > 4) G.impactMax = Math.max(G.impactMax, dv); if (dv > 7 && G.time - (G.lastCrashHit || -9) > 1) { G.lastCrashHit = G.time; takeHit('সজোরে ধাক্কা'); } }
      else { suspect.health = Math.max(0, suspect.health - (dv - 4) * 0.008 * (dv > 4 ? 1 : 0)); }
      car.kick(-vn * 0.004, (Math.random() - 0.5) * dv * 0.01);
      if (Math.hypot(car.x - player.x, car.z - player.z) < 60) { fx.sparks(hit.px, 0.6, hit.pz, hit.nx, hit.nz, Math.round(clamp(dv * 2, 4, 20))); fx.dust(hit.px, 0.6, hit.pz, 3, 1.5); }
      if (!isPlayer && dv > 4 && Math.hypot(car.x - player.x, car.z - player.z) < 50) { audio.impact(clamp(dv / 14, 0.2, 0.8), 'metal'); dir.addTrauma(0.1); }
      if (dv > 8 && Math.hypot(car.x - player.x, car.z - player.z) < 50) smash(hit.px, 0.8, hit.pz, car, isPlayer ? CAR_DEBRIS.police : CAR_DEBRIS.suspect, clamp(dv / 16, 0.4, 1), false);
    } else if (isPlayer && Math.abs(j) > 300 && car.speed > 4) {
      // scraping along a wall
      if (Math.random() < 0.5) fx.sparks(hit.px, 0.5, hit.pz, hit.nx, hit.nz, 2);
      G.lastScrape = 0.1;
    }
  }
}
function carCar() {
  const hit = obbHit(player, suspect); if (!hit) return;
  const before = Math.hypot(player.vx - suspect.vx, player.vz - suspect.vz);
  const j = resolve(player, suspect, hit, 0.2, 0.35);
  const dv = j * suspect.invM;
  if (dv > 1.5) {
    // a hit on the suspect's rear quarter (a PIT) hurts more and spins it
    const lx = hit.px - suspect.x, lz = hit.pz - suspect.z;
    const along = lx * Math.sin(suspect.h) + lz * Math.cos(suspect.h);
    const pit = along < -0.6 ? 1.7 : 1;
    suspect.health = Math.max(0, suspect.health - dv * 0.03 * pit);
    if (pit > 1) suspect.w += Math.sign(lx * Math.cos(suspect.h) - lz * Math.sin(suspect.h)) * -dv * 0.12;
    player.health = Math.max(0, player.health - dv * 0.004);
    G.impactMax = Math.max(G.impactMax, Math.max(before, dv * 1.4));
    G.impactKind = 'ram';
    G.ramPit = pit > 1;
    fx.sparks(hit.px, 0.7, hit.pz, hit.nx, hit.nz, 18);
    if (dv > 2.5) smash(hit.px, 0.8, hit.pz, player, [...CAR_DEBRIS.police, ...CAR_DEBRIS.suspect], clamp(dv / 8, 0.4, 1), true);
  }
}

function stepPhysics(dt) {
  player.step(dt); suspect.step(dt);
  carWorld(player, true); carWorld(suspect, false); carCar();
}

// ───────────────────────────── input ─────────────────────────────
// The constable drives: the police car follows the microbus on its own. You work the camera and the gun.
function drive(dt) { pai.update(dt, G.state === 'playing'); }

// Ctrl+W closes a tab before the page hears it; only fullscreen with the keyboard held (Chrome, Edge) catches it
function goFull() {
  if (!OPT.full) return;
  const kb = () => { try { navigator.keyboard?.lock?.()?.catch?.(() => {}); } catch {} };
  if (document.fullscreenElement) { kb(); return; }
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then?.(kb, () => {}); } catch {}
}
let leaving = false;
addEventListener('beforeunload', e => { if (!leaving && (G.state === 'playing' || G.state === 'paused' || G.state === 'intro')) { e.preventDefault(); e.returnValue = ''; } });
for (const a of document.querySelectorAll('a.back')) a.addEventListener('click', () => { leaving = true; });
function lockPointer() { goFull(); if (!document.pointerLockElement) { try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch {} } }
document.addEventListener('pointerlockchange', () => { mouse.locked = document.pointerLockElement === canvas; });
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if ((e.ctrlKey || e.metaKey) && G.state === 'playing') e.preventDefault(); // Ctrl+D, Ctrl+S... (Ctrl+W only gives way in fullscreen)
  if (e.repeat) return;
  keys.add(e.code);
  if (G.state === 'playing' || G.state === 'intro') {
    if (e.code === 'KeyC') cycleCam(1);
    if (e.code === 'Digit1') setCam('oner'); if (e.code === 'Digit2') setCam('pov'); if (e.code === 'Digit3') setCam('chase');
    if (e.code === 'KeyH') { G.siren = !G.siren; hud.feed(G.siren ? 'সাইরেন চালু' : 'সাইরেন বন্ধ'); }
    if (e.code === 'KeyR') reload();
    if (e.code === 'KeyF') throwKnife();
    if (e.code === 'Space' && G.vehicle === 'bike') tryJump(false);
    if (e.code === 'KeyT') respawn();
    if (e.code === 'KeyM') { audio.setMuted(!audio.muted); hud.feed(audio.muted ? 'শব্দ বন্ধ' : 'শব্দ চালু'); }
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && (G.state === 'playing')) pause(true);
  else if (e.code === 'KeyP' && G.state === 'paused') pause(false);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
  if (G.state !== 'playing' && G.state !== 'intro') return;
  if (!mouse.locked) lockPointer();
  if (e.button === 2) mouse.aim = true;
  if (e.button === 0) mouse.fire = true;
  mouse.dragging = true;
});
addEventListener('mouseup', e => { if (e.button === 2) mouse.aim = false; if (e.button === 0) mouse.fire = false; mouse.dragging = false; });
addEventListener('mousemove', e => {
  if (G.state !== 'playing') return;
  if (mouse.locked || mouse.dragging) dir.mouse(e.movementX || 0, e.movementY || 0, mouse.aim);
});
function setCam(m) { if (dir.mode !== m) { dir.setMode(m); hud.feed(MODE_NAMES[m]); audio.whoosh(0.5); } }
function cycleCam(d) { setCam(MODES[(MODES.indexOf(dir.mode) + d + MODES.length) % MODES.length]); }
function pause(on) {
  if (on) { G.state = 'paused'; $('pause').hidden = false; document.exitPointerLock?.(); audio.ctx?.suspend?.(); }
  else { G.state = 'playing'; $('pause').hidden = true; audio.ctx?.resume?.(); lockPointer(); }
}

// ───────────────────────────── the gun ─────────────────────────────
function reload() { if (G.reloadT > 0 || G.ammo === MAG) return; G.reloadT = 1.5; audio.reload(); }
const muzzle = new THREE.Vector3(), aimDir = new THREE.Vector3(), aimPt = new THREE.Vector3();
function aimRay() {
  camera.getWorldDirection(aimDir);
  // muzzle: the pistol of the officer leaning out of the passenger window
  police.body.updateMatrixWorld(true);
  police.shooter.muzzle(muzzle);
  // where does the centre of the screen hit? walls (2D ray), the road, parked and moving traffic, or the suspect
  const o = camera.position;
  const hz = Math.hypot(aimDir.x, aimDir.z) || 1, ux = aimDir.x / hz, uz = aimDir.z / hz;
  const raw = world.ray(o.x, o.z, ux, uz, 140);
  let tWall = raw / hz, kind = raw < 140 ? 'wall' : 'sky';
  if (raw < 140) { // the ray steps 1.5 m at a time: find the wall's face
    let a = Math.max(0, raw - 1.6), b = raw;
    for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (world.solidAt(o.x + ux * m, o.z + uz * m)) b = m; else a = m; }
    tWall = b / hz;
  }
  if (aimDir.y < -0.01) { const tg = (o.y - 0.02) / -aimDir.y; if (tg < tWall) { tWall = tg; kind = 'ground'; } }
  let tSus = Infinity;
  for (let t = 1; t < Math.min(tWall, 140); t += 0.35) {
    const x = o.x + aimDir.x * t, y = o.y + aimDir.y * t, z = o.z + aimDir.z * t;
    if (y > 2.4 || y < 0) continue;
    const lx = x - suspect.x, lz = z - suspect.z, s = Math.sin(suspect.h), c = Math.cos(suspect.h);
    if (Math.abs(lx * s + lz * c) < suspect.hl && Math.abs(lx * c - lz * s) < suspect.hw) { tSus = t; break; }
  }
  // মোচওয়ালা রাজু himself, when he is leaning out of the window
  let tRaju = Infinity, rajuPart = null;
  if (G.raju.hp > 0 && G.en.lean > 0.35) {
    rajuPoints();
    for (const [c, rad, part] of [[RH, 0.19, 'head'], [RT, 0.34, 'body']]) { const tt = raySphere(o, aimDir, c, rad); if (tt < tRaju && tt < tWall) { tRaju = tt; rajuPart = part; } }
  }
  // rickshaws, CNGs, carts and stalls near the line
  let tProp = Infinity, hitProp = null;
  const tMax = Math.min(tWall, tSus, 140);
  for (const p of props.items) {
    const px = p.x - o.x, pz = p.z - o.z, along = px * ux + pz * uz;
    if (along < 0 || along / hz > tMax + 3 || Math.abs(px * uz - pz * ux) > 3) continue;
    const s = Math.sin(p.h), c = Math.cos(p.h), top = p.y + (p.hh || 1) * 2 + 0.2;
    for (let t = Math.max(1, (along - 3) / hz); t < Math.min(tMax, tProp, (along + 3) / hz); t += 0.2) {
      const x = o.x + aimDir.x * t, y = o.y + aimDir.y * t, z = o.z + aimDir.z * t;
      if (y > top || y < 0) continue;
      const lx = x - p.x, lz = z - p.z;
      if (Math.abs(lx * s + lz * c) < p.hl && Math.abs(lx * c - lz * s) < p.hw) { tProp = t; hitProp = p; break; }
    }
  }
  const t = Math.min(tWall, tSus, tProp, tRaju, 140);
  aimPt.copy(o).addScaledVector(aimDir, t);
  if (t === tRaju) kind = 'raju'; else if (t === tSus) kind = 'suspect'; else if (t === tProp) kind = 'prop'; else if (t >= 140) kind = 'sky';
  // the face of the wall that was hit
  let nx = -ux, nz = -uz;
  if (kind === 'wall') {
    const b = world.solidAt(aimPt.x + ux * 0.05, aimPt.z + uz * 0.05) || world.solidAt(aimPt.x, aimPt.z, 0.1);
    if (b) {
      const s = Math.sin(b.h), c = Math.cos(b.h), lx = aimPt.x - b.x, lz = aimPt.z - b.z, f = lx * s + lz * c, l = lx * c - lz * s;
      if (b.hl - Math.abs(f) < b.hw - Math.abs(l)) { nx = Math.sign(f) * s; nz = Math.sign(f) * c; } else { nx = Math.sign(l) * c; nz = -Math.sign(l) * s; }
      if (nx * ux + nz * uz > 0) { nx = -nx; nz = -nz; }
    }
  }
  // anyone standing between the muzzle and the target? (and nobody shoots at a rickshaw with its puller on it)
  const dx = aimPt.x - muzzle.x, dz = aimPt.z - muzzle.z, L = Math.hypot(dx, dz) || 1;
  const blocked = crowd.nearRay(muzzle.x, muzzle.z, dx / L, dz / L, L, 1.2) || (kind === 'prop' && hitProp.rider && hitProp.drive && !hitProp.wrecked);
  return { hitSuspect: kind === 'suspect', hitProp: kind === 'prop' ? hitProp : null, kind, part: kind === 'raju' ? rajuPart : null, t, blocked, nx, nz };
}

// ───────────────────────────── bullet damage you can see ─────────────────────────────
const PROP_FRACTURE = { rickshaw: 7, cng: 10, cart: 4, crates: 3, stall: 5, teaBench: 3 };
const PROP_LABEL = { rickshaw: 'রিকশাটা', cng: 'সিএনজিটা', cart: 'ফলের ঠেলাগাড়িটা', crates: 'ঝাঁকাগুলো', stall: 'দোকানটা', teaBench: 'চায়ের দোকানটা' };
const _hv = new THREE.Vector3(), _hl = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hz = new THREE.Vector3(0, 0, 1);
const HOLE_GEO = new THREE.PlaneGeometry(1, 1);
let carHoleMat = null;
// a pane under fire: cracks first, then bursts out of the frame
function glassHit(rig, P, D) {
  let best = null;
  for (const pane of rig.panes) {
    if (!pane.visible) continue;
    _hl.copy(P); pane.worldToLocal(_hl);
    const g = pane.geometry.parameters;
    if (Math.abs(_hl.x) < g.width / 2 + 0.12 && Math.abs(_hl.y) < g.height / 2 + 0.12 && Math.abs(_hl.z) < g.depth / 2 + 0.6) { best = pane; break; }
  }
  if (!best) return false;
  const u = best.userData; u.hits = (u.hits || 0) + 1;
  if (!u.base) u.base = best.material;
  if (u.hits === 1) { best.material = crackedGlass(u.base); audio.impact(0.35, 'glass'); }
  else if (u.hits >= 3) { // shattered: the pane bursts into shards that hang in slow motion
    best.visible = false;
    best.getWorldPosition(_hv);
    const g = best.geometry.parameters;
    extra.shatter(best, P, D, tmpV2.set(rig === suspectRig ? suspect.vx : player.vx, 0, rig === suspectRig ? suspect.vz : player.vz));
    for (let i = 0; i < 14; i++) fx.debris.emit(_hv.x + R(-0.5, 0.5) * g.width * 0.6, _hv.y + R(-0.3, 0.3), _hv.z + R(-0.5, 0.5) * Math.max(g.depth, 0.3), D.x * R(1, 4) + R(-2, 2), R(0.5, 3.5), D.z * R(1, 4) + R(-2, 2), R(0.025, 0.09), i % 3 ? '#cfe8f5' : '#8fb7c9', R(3, 5));
    audio.impact(0.7, 'glass'); dir.shotTime(1);
  } else audio.impact(0.3, 'glass');
  return true;
}
// a bullet hole on a car's body, on the side nearest the hit
function carHole(rig, car, P) {
  if (rig.bike) { fx.sparks(P.x, P.y, P.z, 0, 0, 6); return; } // the bike has no big panels to hold a hole
  if (!carHoleMat) carHoleMat = new THREE.MeshStandardNodeMaterial({ map: holeTexture(), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  rig.body.updateMatrixWorld(true);
  _hl.copy(P); rig.body.worldToLocal(_hl);
  const hw = car.hw * 0.97, hl = car.hl * 0.94;
  let nx = 0, nz = 0;
  if (Math.abs(_hl.x) / hw > Math.abs(_hl.z) / hl) { nx = Math.sign(_hl.x) || 1; _hl.x = nx * hw; } else { nz = Math.sign(_hl.z) || 1; _hl.z = nz * hl; }
  _hl.y = clamp(_hl.y, 0.55, 1.35);
  const m = new THREE.Mesh(HOLE_GEO, carHoleMat);
  m.position.set(_hl.x + nx * 0.015, _hl.y, _hl.z + nz * 0.015); m.quaternion.setFromUnitVectors(_hz, _hv.set(nx, 0, nz));
  m.rotateZ(Math.random() * 6.28); m.scale.setScalar(R(0.13, 0.19));
  rig.body.add(m); (rig.holes || (rig.holes = [])).push(m);
  if (rig.holes.length > 40) rig.body.remove(rig.holes.shift());
}
function repairCar(rig) {
  for (const pane of rig.panes || []) { pane.visible = true; if (pane.userData.base) pane.material = pane.userData.base; pane.userData.hits = 0; }
  for (const h of rig.holes || []) rig.body.remove(h); if (rig.holes) rig.holes.length = 0;
}
// a car under fire rocks on its springs
function jolt(car, D, k = 1) {
  car.kick(R(-0.12, 0.12) * k, R(-0.18, 0.18) * k); car.bumpV += R(0.4, 0.9) * k;
  car.vx += D.x * 0.12 * k; car.vz += D.z * 0.12 * k; car.w += R(-0.05, 0.05) * k;
}
// traffic and stalls under fire: they jump, rock and, after enough hits, break apart
function propShot(p, P, D) {
  p.awake = true; p.vy = Math.max(p.vy, R(0.7, 1.5)); p.rollV += R(-2.6, 2.6); p.pitchV += R(-1.6, 1.6);
  p.vx += D.x * 0.7; p.vz += D.z * 0.7; p.w += R(-0.7, 0.7);
  props.take(p, { x: D.x * 1.6, y: R(0.8, 1.6), z: D.z * 1.6 }, P); // PhysX: shoved where the round struck
  const cols = PROP_DEBRIS[p.type] || ['#888'];
  fx.chips(P.x, P.y, P.z, -D.x, -D.z, cols, 10, p.type === 'teaBench' || p.type === 'cng' ? 4 : 0);
  p.shotHits = (p.shotHits || 0) + 1;
  if (!p.fractured && p.shotHits >= (PROP_FRACTURE[p.type] || 5)) {
    p.fractured = true; p.wrecked = true; p.rider = false;
    p.rollV += (Math.random() < 0.5 ? -1 : 1) * 7.5; p.vy = 3.2;
    fx.burst(p.x, 0.8, p.z, D.x * 4, D.z * 4, cols, 28, 0.9);
    chips.burst(p.x, 0.8, p.z, D.x * 4, D.z * 4, cols, 9, 1.2); if (p.px) p.px.push(D.x * p.mass * 3, p.mass * 4, D.z * p.mass * 3, P);
    const value = PROP_VALUE[p.type] || 2000, add = value - p.damageTaka; if (add > 0) { p.damageTaka += add; G.damage += add; }
    dir.bulletTime(p.x, 0.8, p.z, 0.8, ctx(), true);
    audio.impact(0.9, PROP_SOUND[p.type] || 'metal');
    hud.feed(`${PROP_LABEL[p.type] || 'এটা'} ভেঙে চুরমার`, 'bad');
  }
}
// what the slug does when it gets there
function bulletLands(kind, P, D, nx, nz, prop) {
  const hz = Math.hypot(D.x, D.z) || 1;
  if (kind === 'suspect') {
    if (!glassHit(suspectRig, P, D)) carHole(suspectRig, suspect, P);
    fx.sparks(P.x, P.y, P.z, -D.x, -D.z, 10);
    fx.chips(P.x, P.y, P.z, -D.x / hz, -D.z / hz, CAR_DEBRIS.suspect, 8, 5);
    jolt(suspect, D, 1);
  } else if (kind === 'prop' && prop) propShot(prop, P, D);
  else if (kind === 'wall') {
    fx.strike(P.x, P.y, P.z, nx, 0, nz, WALL_CHIPS, 1, Math.random() < 0.25 ? 4 : 0);
    fx.holes.add(P.x, P.y, P.z, nx, 0, nz, R(0.22, 0.36));
    extra.dust(P.x, P.y, P.z, nx, 0, nz, '#b7a68a', 0.7); extra.kick(P.x, 0, P.z, 1);
    if (Math.random() < 0.5) audio.ricochet();
  } else if (kind === 'ground') {
    extra.dust(P.x, 0.05, P.z, 0, 1, 0, '#8c867c', 0.6); extra.kick(P.x, 0, P.z, 1.2);
    fx.strike(P.x, 0.05, P.z, -D.x / hz * 0.45, 1, -D.z / hz * 0.45, ROAD_CHIPS, 0.8);
    fx.holes.add(P.x, 0.015, P.z, 0, 1, 0, R(0.18, 0.3));
    if (Math.random() < 0.5) audio.ricochet();
  }
}
function shoot(dt) {
  G.fireT -= dt;
  if (G.reloadT > 0) { G.reloadT -= dt; if (G.reloadT <= 0) G.ammo = MAG; return null; }
  const aiming = mouse.aim && G.state === 'playing';
  if (!aiming) return null;
  const r = aimRay();
  if (mouse.fire && G.fireT <= 0) {
    G.fireT = 0.28;
    if (r.blocked) { audio.dry(); hud.feed('গুলি থামান: সামনে মানুষ', 'bad'); G.fireT = 0.8; return r; }
    if (G.ammo <= 0) { audio.dry(); reload(); return r; }
    G.ammo--;
    audio.gun(); dir.addTrauma(0.08); dir.punch = 2;
    tmpV.copy(aimPt).sub(muzzle).normalize();
    fx.muzzle(muzzle, tmpV);
    fx.tracers.add(muzzle, aimPt);
    // the spent case flicks out to the right of the gun
    { const hz = Math.hypot(tmpV.x, tmpV.z) || 1; fx.shell(muzzle.x - tmpV.x * 0.12, muzzle.y + 0.04, muzzle.z - tmpV.z * 0.12, -tmpV.z / hz, tmpV.x / hz, tmpV.x, tmpV.z); }
    extra.clothRay(muzzle, tmpV, r.t + 2);
    if (r.kind === 'raju') {
      const dmg = r.part === 'head' ? HEAD_DMG : BODY_DMG, kills = G.raju.hp - dmg <= 0;
      // a headshot that kills (and his first one) is followed all the way in on the bullet cam
      if (r.part === 'head' && (kills || G.headCam === 0) && !dir.override) { G.headCam++; startBulletCam(muzzle, tmpV); }
      else { const part = r.part, P = aimPt.clone(), D = tmpV.clone(); fx.ripples.shot(muzzle, P, 140, () => rajuHit(part === 'head' ? HEAD_DMG : BODY_DMG, part, P, D)); }
      dir.shotTime(1);
      if (G.ammo === 0) reload();
      return r;
    }
    if (r.hitSuspect) {
      suspect.health = Math.max(0, suspect.health - 0.035);
      audio.ricochet();
      if (G.en.lean > 0.5 && Math.random() < 0.4) { G.en.state = 'in'; G.en.t = 0.4; G.en.pinnedT = R(4, 7); hud.feed('রাজু মাথা নিচু করল', 'good'); }
      else if (Math.random() < 0.25) hud.feed('গাড়িতে লেগেছে');
    }
    // the slug flies, rippling the air, and does its damage when it lands
    { const P = aimPt.clone(), D = tmpV.clone(), kind = r.kind, nx = r.nx, nz = r.nz, prop = r.hitProp; fx.ripples.shot(muzzle, P, 140, () => bulletLands(kind, P, D, nx, nz, prop)); }
    dir.shotTime(r.t < 139 ? 1 : 0.5);
    if (G.ammo === 0) reload();
  }
  return r;
}

// ── slow motion for the shot at Raju: hold Shift while aiming, on a meter that drains in 5 s and refills in 10 s;
// and when he leans out while you're already aiming, the moment stretches by itself (at most every 7 s)
function focusUpdate(rdt) {
  const busy = G.bc || (G.knife && !G.knife.done) || G.killT > 0 || dir.override;
  const want = G.state === 'playing' && mouse.aim && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && G.focus > 0.02 && !busy;
  if (want) {
    G.focus = Math.max(0, G.focus - rdt / 5); dir.slow(0.3, 0.15);
    G.focusMuffT -= rdt; if (G.focusMuffT <= 0) { audio.muffle(0.35); G.focusMuffT = 0.25; }
  } else G.focus = Math.min(1, G.focus + rdt / 10);
  if (want && !G.focusOn) hud.feed('স্লো-মোশন: মাথায় নিশানা করুন', 'good');
  G.focusOn = want;
  const lean = G.en.lean > 0.6 && G.raju.hp > 0;
  G.autoSlowCool -= rdt;
  if (lean && !G.wasLean && mouse.aim && G.autoSlowCool <= 0 && !busy && G.state === 'playing') { dir.slow(0.35, 1.1); audio.muffle(1.1); G.autoSlowCool = 7; hud.feed('রাজু জানালায়! এখনই মারুন', 'good'); }
  G.wasLean = lean;
  const bar = $('focusBar'); if (bar) { bar.style.width = (G.focus * 100).toFixed(0) + '%'; bar.parentNode?.parentNode?.classList?.toggle('on', want); }
}

// ───────────────────────────── মোচওয়ালা রাজু, the boss ─────────────────────────────
const RH = new THREE.Vector3(), RT = new THREE.Vector3(), _rs = new THREE.Vector3();
// which way is out of the van, from the window Raju leans through: the side the cameras must stay on
// NVIDIA PhysX: Shot dead, Raju's body goes over the window frame and tumbles onto the road, as on the other maps
const _rf = { P: new THREE.Vector3(), Q: new THREE.Quaternion(), M: new THREE.Matrix4(), off: new THREE.Matrix4() };
function rajuFallTick(rdt) {
  if (G.rajuFallT > 0 && (G.rajuFallT -= rdt) <= 0 && PX.ready && !G.rajuFall) {
    const gm = suspectRig.gunman, body = suspectRig.body; body.updateMatrixWorld(true);
    const parts = gm.parts;
    const g = new THREE.Group(); g.matrixAutoUpdate = false; scene.add(g);
    gm.torso.getWorldPosition(_rf.P); _rf.P.y += 0.25; // the body's centre
    body.matrixWorld.decompose(new THREE.Vector3(), _rf.Q, new THREE.Vector3());
    // g sits where the microbus body is; the rigid body's frame is offset from it by the torso's place
    _rf.off.compose(_rf.P, _rf.Q, new THREE.Vector3(1, 1, 1)).invert().multiply(body.matrixWorld);
    for (const c of parts) g.add(c);
    const out = rajuOut(new THREE.Vector3()), sp = 1.4;
    const b = pxBox(0.26, 0.45, 0.2, 75, _rf.P, _rf.Q, { x: suspect.vx * 0.9 + out.x * sp, y: 1.2, z: suspect.vz * 0.9 + out.z * sp }, { x: -out.z * 3, y: (Math.random() - 0.5) * 2, z: out.x * 3 }, 'raju');
    if (!b) { for (const c of parts) body.add(c); scene.remove(g); return; }
    G.rajuFall = { b, g, parts, off: _rf.off.clone() };
    audio.impact(0.5, 'wood');
  }
  const F = G.rajuFall; if (!F) return;
  F.b.pose(_rf.P, _rf.Q); F.g.matrix.compose(_rf.P, _rf.Q, new THREE.Vector3(1, 1, 1)).multiply(F.off); F.g.matrixWorldNeedsUpdate = true;
}
function rajuFallReset() {
  G.rajuFallT = 0; const F = G.rajuFall; if (!F) return;
  pxDrop(F.b); for (const c of F.parts) suspectRig.body.add(c); scene.remove(F.g); G.rajuFall = null;
}
function rajuOut(v) { v.set(RH.x - suspect.x, 0, RH.z - suspect.z); if (v.lengthSq() < 1e-6) v.set(1, 0, 0); return v.normalize(); }
function rajuPoints() {
  const gm = suspectRig.gunman; suspectRig.body.updateMatrixWorld(true);
  gm.head.getWorldPosition(RH); gm.torso.getWorldPosition(RT); RT.y += 0.3; RT.lerp(RH, 0.15);
}
// distance along a unit ray to a sphere, or Infinity
function raySphere(o, d, c, r) {
  _rs.copy(c).sub(o); const b = _rs.dot(d); if (b < 0) return Infinity;
  const q = _rs.lengthSq() - b * b; if (q > r * r) return Infinity;
  return b - Math.sqrt(r * r - q);
}
function blood(P, D, n = 14) {
  for (let i = 0; i < n; i++) fx.debris.emit(P.x, P.y, P.z, D.x * R(1, 4) + R(-1.5, 1.5), R(0.5, 3), D.z * R(1, 4) + R(-1.5, 1.5), R(0.02, 0.06), i % 3 ? '#6e0b0b' : '#a31515', R(2, 3.5));
}
function rajuHit(dmg, part, P, D) {
  if (G.raju.hp <= 0 || G.state !== 'playing') return;
  rajuPoints(); const at = part === 'head' ? RH : RT;
  G.raju.hp = Math.max(0, G.raju.hp - dmg); G.raju.flash = 0.15;
  blood(at, D, part === 'head' ? 18 : 10); audio.impact(0.35, 'wood');
  if (G.raju.hp <= 0) return killRaju(part);
  if (part === 'head') { hud.feed('মাথায় লেগেছে! রাজু মাথা নামাল', 'good'); G.en.state = 'in'; G.en.t = 0.3; G.en.pinnedT = R(2, 3.5); }
  else if (part === 'knife') { hud.feed('ছুরি গেঁথে গেছে রাজুর গায়ে!', 'good'); G.en.state = 'in'; G.en.t = 0.3; G.en.pinnedT = R(3, 4.5); }
  else hud.feed('রাজুর গায়ে লেগেছে', 'good');
  if (G.raju.hp < G.raju.max * 0.35 && !G.rajuLow) { G.rajuLow = true; hud.banner('রাজু আহত', 'আর একটু!', 1.8, 'good'); }
}
// the kill: two seconds of crawling, muffled, colourless time while the lens circles him
function killRaju(how) {
  G.raju.hp = 0; G.killT = 2.6; G.en.lean = 1;
  ai.disabled = true;
  dir.slow(0.18, 2.0); audio.killSlow(); audio.muffle(2);
  rajuPoints();
  dir.killOrbit(v => (rajuPoints(), v.copy(RH)), 2.8, Math.atan2(camera.position.x - RH.x, camera.position.z - RH.z), rajuOut);
  G.bc = null; if (G.knife) G.knife.done = true;
  G.rajuFallT = 0.3; // a moment later his body slumps out of the window
  hud.banner('মোচওয়ালা রাজু খতম!', how === 'head' ? 'মাথায় গুলি' : how === 'knife' ? 'প্রজাপতি ছুরিতে' : 'বুকে গুলি', 3, 'good');
  hud.feed('বস লড়াই জিতেছেন', 'good');
}

// ── the bullet cam: the lens rides the slug from the muzzle into Raju's head ──
let bcSlug = null;
function makeSlug() { if (!bcSlug) { const g = new THREE.CylinderGeometry(0.012, 0.008, 0.11, 8); g.rotateX(Math.PI / 2); bcSlug = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(6, 4, 1.8) })); bcSlug.visible = false; scene.add(bcSlug); } return bcSlug; }
function startBulletCam(from, D) {
  rajuPoints();
  const len = RH.distanceTo(from);
  makeSlug();
  bcSlug.visible = true;
  G.bc = { from: from.clone(), D: D.clone(), len, d: 0, hold: 0, next: 0.6, side: new THREE.Vector3(-D.z, 0, D.x).normalize(), P: from.clone(), arrived: false };
  const dur = 1.6;
  dir.slow(clamp(len / 140 / dur, 0.012, 0.3), dur + 0.4);
  audio.muffle(dur + 0.4); audio.whoosh(1.2);
  dir.follow((pos, look) => {
    const b = G.bc; if (!b) return;
    const u = tmpV2.copy(RH).sub(b.P).normalize();
    if (!b.arrived) { pos.copy(b.P).addScaledVector(u, -0.5).addScaledVector(b.side, 0.1).add(cv.pole.set(0, 0.06, 0)); look.copy(b.P).addScaledVector(u, 3); }
    else { const O = rajuOut(cv.r); pos.copy(RH).addScaledVector(O, 1.5 + 0.4 * b.hold).addScaledVector(b.lastU, -0.6).add(cv.pole.set(0, 0.2, 0)); look.copy(RH); }
  }, 99, 42);
}
function updateBulletCam(sdt, rdt) {
  const b = G.bc;
  if (!b) { if (bcSlug) bcSlug.visible = false; return; }
  rajuPoints();
  if (!b.arrived) {
    b.d += sdt * 140;
    const k = Math.min(1, b.d / b.len);
    b.P.copy(b.from).lerp(RH, k); // the head moves with the van: the slug homes on where it is now
    const u = tmpV.copy(RH).sub(b.from).normalize(); b.lastU = u.clone();
    while (b.next < b.d && b.next < b.len) { const w = b.from.clone().lerp(RH, b.next / b.len); fx.ripples.ring(w.x, w.y, w.z, u.x, u.y, u.z, 0.03, 0.42, 0.7, 0.55); b.next += 0.85; }
    bcSlug.position.copy(b.P); bcSlug.lookAt(RH);
    if (k >= 1) { b.arrived = true; bcSlug.visible = false; fx.ripples.ring(RH.x, RH.y, RH.z, u.x, u.y, u.z, 0.05, 0.7, 0.55, 1.1); rajuHit(HEAD_DMG, 'head', RH, b.D); }
  } else {
    b.hold += rdt;
    if (b.hold > 0.55 || G.raju.hp <= 0) { if (dir.override?.type === 'follow') dir.clearOverride(); G.bc = null; }
  }
}

// ── the butterfly knife: thrown end over end, with its own slow-motion cam and a trail ──
let knifeProto = null, trail = null;
const stuck = [];
function makeKnife() {
  if (!knifeProto) {
    const steel = new THREE.MeshStandardNodeMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.18 }), grip = new THREE.MeshStandardNodeMaterial({ color: 0x1a1a1c, metalness: 0.6, roughness: 0.4 });
    knifeProto = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.11), steel); blade.position.z = 0.075; knifeProto.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.03, 4), steel); tip.rotation.x = Math.PI / 2; tip.position.z = 0.145; tip.scale.set(0.4, 1, 1); knifeProto.add(tip);
    for (const sx of [1, -1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.02, 0.11), grip); h.position.set(sx * 0.008, 0, -0.04); knifeProto.add(h); }
    knifeProto.traverse(m => { if (m.isMesh) m.castShadow = true; });
  }
  const k = knifeProto.clone(); scene.add(k); return k;
}
function throwKnife() {
  if (G.state !== 'playing' || G.knife || G.bc || G.raju.hp <= 0 || dir.override) return; // no new throw while the knife cam runs
  const r = aimRay();
  const from = muzzle.clone(), to = aimPt.clone();
  // with Raju out of the window, aim for him even when the reticle is a little off
  if (G.en.lean > 0.35 && r.kind !== 'raju') { rajuPoints(); if (to.distanceTo(RT) < 2.2) to.copy(RT); }
  const dist = Math.min(from.distanceTo(to), 45), sp = 36, tt = dist / sp;
  if (from.distanceTo(to) > 45) to.copy(from).addScaledVector(tmpV.copy(to).sub(from).normalize(), 45);
  const v = to.clone().sub(from).normalize().multiplyScalar(sp); v.y += 0.5 * 9.8 * tt; v.x += player.vx; v.z += player.vz;
  const m = makeKnife(); m.position.copy(from);
  if (!trail) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(32 * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(32 * 3), 3));
    trail = new THREE.Line(g, new THREE.LineBasicNodeMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);
  }
  G.knife = { m, p: from.clone(), v, spin: 0, t: 0, tMax: Math.min(1.0, tt + 0.25), done: false, hold: 0, hist: [], side: new THREE.Vector3(-v.z, 0, v.x).normalize() };
  audio.knife(); audio.muffle(1.2);
  dir.slow(0.3, 0.4);
  dir.follow((pos, look) => {
    const k = G.knife; if (!k) return;
    const u = tmpV2.copy(k.v).normalize();
    if (!k.done) { pos.copy(k.p).addScaledVector(u, -0.85).addScaledVector(k.side, 0.28).add(cv.pole.set(0, 0.16, 0)); look.copy(k.p).addScaledVector(u, 2.5); }
    else if (k.onRaju) { rajuPoints(); k.m.getWorldPosition(look); pos.copy(look).addScaledVector(rajuOut(cv.r), 1.6 + 0.4 * k.hold).addScaledVector(k.camU, -0.5).add(cv.pole.set(0, 0.35, 0)); }
    else { k.m.getWorldPosition(pos); pos.addScaledVector(k.camU, -1.3).addScaledVector(k.side, 0.4 + 0.4 * k.hold).add(cv.pole.set(0, 0.35, 0)); k.m.getWorldPosition(look); }
  }, 99, 50);
}
const _kq = new THREE.Vector3();
function stickKnife(k, parent) {
  k.done = true; k.camU = k.v.clone().normalize();
  if (parent) { parent.updateMatrixWorld(true); parent.attach(k.m); }
  stuck.push(k.m); if (stuck.length > 6) { const o = stuck.shift(); o.parent?.remove(o); }
}
function updateKnife(sdt, rdt) {
  const k = G.knife;
  if (trail) trail.visible = !!k;
  if (!k) return;
  if (!k.done) {
    dir.slow(0.3, 0.25);
    const n = 4, h = sdt / n;
    for (let i = 0; i < n && !k.done; i++) {
      k.p.addScaledVector(k.v, h); k.v.y -= 9.8 * h; k.spin += 24 * h; k.t += h;
      k.hist.unshift(k.p.clone()); if (k.hist.length > 32) k.hist.pop();
      const p = k.p;
      if (G.raju.hp > 0 && G.en.lean > 0.3) {
        rajuPoints();
        const hd = p.distanceTo(RH) < 0.22, bd = p.distanceTo(RT) < 0.36;
        if (hd || bd) { audio.stab(true); k.onRaju = true; stickKnife(k, suspectRig.gunman.torso); rajuHit(hd ? RAJU_HP : KNIFE_DMG, 'knife', p, k.v.clone().normalize()); break; }
      }
      const lx = p.x - suspect.x, lz = p.z - suspect.z, ss = Math.sin(suspect.h), cc = Math.cos(suspect.h);
      if (p.y < 2.3 && Math.abs(lx * ss + lz * cc) < suspect.hl && Math.abs(lx * cc - lz * ss) < suspect.hw) { audio.stab(false); fx.sparks(p.x, p.y, p.z, -k.v.x, -k.v.z, 8); stickKnife(k, suspectRig.body); break; }
      if (world.solidAt(p.x, p.z)) { audio.stab(false); fx.strike(p.x, p.y, p.z, -k.v.x / 30, 0, -k.v.z / 30, WALL_CHIPS, 0.6); extra.dust(p.x, p.y, p.z, -k.v.x / 30, 0, -k.v.z / 30, '#b7a68a', 0.5); stickKnife(k, null); break; }
      if (p.y < 0.03) { p.y = 0.03; audio.stab(false); extra.dust(p.x, 0.05, p.z, 0, 1, 0, '#8c867c', 0.4); extra.kick(p.x, 0, p.z, 1); stickKnife(k, null); break; }
      if (k.t > k.tMax) { stickKnife(k, null); k.m.visible = false; break; }
    }
    if (!k.done || !k.m.parent || k.m.parent === scene) {
      if (!k.done) { k.m.position.copy(k.p); k.m.lookAt(_kq.copy(k.p).add(k.v)); k.m.rotateX(k.spin); }
    }
  } else {
    k.hold += rdt;
    if (k.hold > 0.8 || G.raju.hp <= 0) { if (dir.override?.type === 'follow') dir.clearOverride(); G.knife = null; if (trail) trail.visible = false; return; }
  }
  // the trail: a fading streak through the last few positions
  const pa = trail.geometry.attributes.position, ca = trail.geometry.attributes.color;
  for (let i = 0; i < 32; i++) {
    const q = k.hist[Math.min(i, k.hist.length - 1)] || k.p, f = k.done ? Math.max(0, 1 - k.hold * 1.5) : 1, a = (1 - i / 32) * f;
    pa.setXYZ(i, q.x, q.y, q.z); ca.setXYZ(i, a * 1.6, a * 1.7, a * 2);
  }
  pa.needsUpdate = true; ca.needsUpdate = true; trail.geometry.setDrawRange(0, Math.max(2, Math.min(32, k.hist.length)));
}
function clearKnives() {
  for (const m of stuck) m.parent?.remove(m); stuck.length = 0;
  if (G.knife) { G.knife.m.parent?.remove(G.knife.m); G.knife = null; }
  if (trail) trail.visible = false; if (bcSlug) bcSlug.visible = false;
}

// ───────────────────────────── per frame ─────────────────────────────
let lastT = 0, acc = 0, fpsT = 0, fpsN = 0;
const camCtx = { player: null, body: null, eye: null, suspect: null, aiming: false, focus: false, lookBack: false, shoulderW: new THREE.Vector3(), headW: new THREE.Vector3() };
function ctx() {
  Object.assign(camCtx, { player, body: police.body, eye: police.eye, suspect, gunSide: police.bike ? G.gunSide : 1, aiming: mouse.aim && G.state === 'playing', focus: keys.has('KeyQ'), lookBack: keys.has('KeyV') });
  return camCtx;
}

function frame() {
  const now = performance.now() / 1000;
  let rdt = Math.min(0.05, now - (lastT || now)); lastT = now;
  fpsT += rdt; fpsN++; if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  if (G.state === 'paused' || G.state === 'loading') { city.lod?.update(camera.position); pipeline.render(); return; }
  const live = G.state === 'playing' || G.state === 'intro' || G.state === 'over';
  const sdt = rdt * dir.timeScale;
  // during a shootout's slow motion the police car and the microbus (and the people in them) keep full speed
  const cdt = rdt * dir.carScale;
  if (live && G.state !== 'menu') {
    drive(rdt);
    ai.update(cdt, player, Math.hypot(player.x - suspect.x, player.z - suspect.z));
    if (G.state === 'intro') { suspect.input.throttle = Math.min(suspect.input.throttle, G.introT < 1.8 ? 1 : 0.15); }
    acc += cdt; let n = 0;
    G.impactMax = 0;
    while (acc >= STEP && n < 10) { stepPhysics(STEP); acc -= STEP; n++; }
    if (n === 10) acc = 0;
    if (player.landed > 0) { // touchdown after a jump
      const v = player.landed; player.landed = 0;
      fx.dust(player.x, 0.2, player.z, Math.round(4 + v), 1.6); audio.impact(clamp(v / 12, 0.15, 0.5), 'metal'); dir.addTrauma(clamp(v * 0.03, 0.05, 0.25));
    }
    if (G.vehicle === 'bike' && G.state === 'playing' && pai.wantJump) { pai.wantJump = false; tryJump(true); }
    // stuck for a while: offer a respawn on the nearest clear road
    G.respawnCool = Math.max(0, (G.respawnCool || 0) - rdt);
    // stuck = hardly any progress for a while (backing and filling counts), unless parked by the microbus on purpose
    const an = G.anchor || (G.anchor = { x: player.x, z: player.z });
    if (G.state !== 'playing' || Math.hypot(player.x - an.x, player.z - an.z) > 7 || Math.hypot(player.x - suspect.x, player.z - suspect.z) < 16) { an.x = player.x; an.z = player.z; G.stuckT = 0; }
    else G.stuckT = (G.stuckT || 0) + rdt;
    if (G.stuckT > 7) respawn(); // left too long: the constable finds his own way back to the road
    const stuckOffer = G.stuckT > 3.5;
    if (stuckOffer !== G.stuckOffer) { G.stuckOffer = stuckOffer; $('respawn')?.classList?.toggle('stuck', stuckOffer); if (stuckOffer) hud.feed('আটকে গেছেন? T চাপুন'); }
    pxCars([player, suspect]); pxStep(sdt); chips.update(sdt); rajuFallTick(rdt);
    props.update(sdt, [player, suspect], player);
    crowd.update(sdt, [{ car: player, isPlayer: true }, { car: suspect, isPlayer: false }], player, onKnock);
    gameLogic(rdt, cdt);
  } else {
    // menu: the camera drifts slowly over the city
    menuCam(rdt);
  }
  fx.update(sdt);
  extra.update(sdt, rdt, live ? [player, suspect] : []);
  updateKnife(sdt, rdt); updateBulletCam(sdt, rdt);
  uSat.value = damp(uSat.value, G.killT > 0.3 ? 0.88 : G.bc ? 0.4 : G.knife && !G.knife.done ? 0.25 : 0, 5, rdt);
  syncRigs(cdt);
  if (live) dir.update(rdt, ctx());
  sun.position.set(camera.position.x - 55, camera.position.y + 70, camera.position.z + 38);
  sun.target.position.set(camera.position.x + Math.sin(player.h) * 20, 0, camera.position.z + Math.cos(player.h) * 20);
  // snap the shadow box to texels so shadows don't shimmer as the camera moves
  const tex = 150 / 2048; sun.target.position.x = Math.round(sun.target.position.x / tex) * tex; sun.target.position.z = Math.round(sun.target.position.z / tex) * tex;
  sun.position.x = sun.target.position.x - 55; sun.position.z = sun.target.position.z + 38;
  audio.update(rdt, {
    active: live && G.state !== 'menu', speed: player.speed, throttle: player.input.throttle, slip: Math.max(player.slip, G.lastScrape > 0 ? 0.6 : 0),
    suspectDist: Math.hypot(player.x - suspect.x, player.z - suspect.z), suspectSpeed: suspect.speed, panic: crowd.panicCount,
    bike: G.vehicle === 'bike', siren: G.siren, sirenFast: G.siren && Math.hypot(player.x - suspect.x, player.z - suspect.z) < 25, insideCab: dir.mode === 'pov' || dir.one.cab > 0.6,
  });
  G.lastScrape -= rdt;
  if (live) hudUpdate(rdt);
  uHurt.value = damp(uHurt.value, (1 - player.health) * 0.6 + dir.trauma * 0.3, 4, rdt);
  city.lod?.update(camera.position); pipeline.render();
}

let menuA = 0;
function menuCam(rdt) {
  menuA += rdt * 0.05;
  const r = 70;
  camera.position.set(Math.sin(menuA) * r, 34, Math.cos(menuA) * r);
  camera.lookAt(0, 4, 0);
}

function gameLogic(rdt, sdt) {
  const dist = Math.hypot(player.x - suspect.x, player.z - suspect.z);
  if (G.state === 'intro') {
    G.introT -= rdt;
    if (G.introT <= 0) { G.state = 'playing'; dir.clearOverride(); hud.banner('চলো!', 'কনস্টেবল চালাচ্ছে · ডান ক্লিকে ঝুঁকে নিশানা, F দিয়ে ছুরি', 2.4); }
    return;
  }
  if (G.state === 'playing') {
    G.time += sdt;
    // big impacts this frame: sound, shake, sometimes a slow-motion whip
    if (G.impactMax > 4) {
      const pw = clamp(G.impactMax / 20, 0.2, 1);
      audio.impact(pw, 'metal');
      dir.impact(player.x + Math.sin(player.h) * 2, player.z + Math.cos(player.h) * 2, pw, ctx());
      if (G.impactKind === 'ram') { hud.feed(G.ramPit ? 'পিট! পেছনের কোণে ধাক্কা' : 'মাইক্রোবাসে ধাক্কা'); G.impactKind = 'metal'; }
    }
    // near misses: crowd and traffic that the player only just missed at speed
    if (player.speed > 13) {
      const fx = Math.sin(player.h), fz = Math.cos(player.h);
      for (const p of crowd.p) {
        if (p.state === 'fly' || p.state === 'down') continue;
        const dx = p.x - player.x, dz = p.z - player.z;
        if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
        const along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
        if (Math.abs(along) < 1.5 && lat < 2.6 && lat > 1.0) { if (dir.nearMiss(p.x, p.z, ctx())) { G.nearMisses++; hud.feed('অল্পের জন্য বাঁচা!'); audio.whoosh(1); } break; }
      }
      for (const p of props.items) {
        if (!p.drive || p.wrecked) continue;
        const dx = p.x - player.x, dz = p.z - player.z;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
        if (Math.abs(along) < 2 && lat < 2.4 && lat > 1.4) { if (dir.nearMiss(p.x, p.z, ctx())) { G.nearMisses++; hud.feed('ফাঁক গলে বেরিয়ে গেল!'); audio.whoosh(1); } break; }
      }
    }
    // the suspect leans on the horn when the lane ahead is busy
    G.hornT -= sdt;
    if (G.hornT < 0 && dist < 70) { G.hornT = R(1.5, 4); if (crowd.panicCount > 3 || Math.random() < 0.4) audio.horn(dist); }
    G.screamT -= rdt;
    if (crowd.screamQueue > 0 && G.screamT < 0) { audio.scream(R(5, 30)); G.screamT = R(0.25, 0.7); crowd.screamQueue = Math.max(0, crowd.screamQueue - 1); }
    if (crowd.screamQueue > 6) crowd.screamQueue = 6;
    if (G.raju.hp <= 0) { G.killT -= rdt; if (G.killT <= 0) endGame(true, 'raju'); return; }
    enemyFire(sdt, dist);
    // escape meter
    if (dist > 90) G.escape += sdt * Math.min(0.06, (dist - 90) / 900) * (G.vehicle === 'bike' ? 0.6 : 1); // a bike slips through gaps and keeps them in sight longer
    else if (dist < 60) G.escape -= sdt * 0.08;
    G.escape = clamp(G.escape, 0, 1);
    if (G.escape >= 1) { endGame(false, 'রাজু পালিয়ে গেল'); return; }
    if (player.health <= 0) { endGame(false, G.vehicle === 'bike' ? 'আপনার বাইক ভেঙে গেছে' : 'আপনার গাড়ি ভেঙে গেছে'); return; }
    // disabled: the microbus limps to a stop; boxed in: it cannot get away from you
    if (suspect.health <= 0 && !ai.disabled) {
      ai.disabled = true; hud.banner('মাইক্রোবাস অচল', 'পাশে গিয়ে গ্রেফতার করুন', 2.5, 'good');
      dir.slow(0.35, 1.2); dir.addTrauma(0.4); audio.impact(0.8, 'metal');
    }
    const boxed = suspect.speed < (G.vehicle === 'bike' ? 2.6 : 1.6) && dist < 8.5; // a microbus crawling against the bike is held too
    G.boxT = boxed ? (G.boxT || 0) + sdt : 0;
    if ((ai.disabled && suspect.speed < 2.5 && dist < 12) || G.boxT > 2.4) {
      G.arrestT += sdt;
      if (G.arrestT > 0.3 && !dir.override) { dir.takedown(ctx()); hud.banner('গ্রেফতার!', 'রাজুর দলবল এখন পুলিশের হাতে', 3, 'good'); }
      if (G.arrestT > 0.6) endGame(true);
    } else G.arrestT = 0;
  }
  // smoke from damaged engines
  if ((player.health < 0.4 || G.hits > HIT_LIMIT * 0.6) && Math.random() < Math.max(0.5 - player.health, G.hits / HIT_LIMIT - 0.5) * sdt * 30) { tmpV.set(0, 1.2, 2.1); fx.engineSmoke(player.x + Math.sin(player.h) * 2.1, 1.2, player.z + Math.cos(player.h) * 2.1); }
  if (suspect.health < 0.45 && Math.random() < (0.6 - suspect.health) * sdt * 30) fx.engineSmoke(suspect.x + Math.sin(suspect.h) * 2.0, 1.3, suspect.z + Math.cos(suspect.h) * 2.0);
  // tyre smoke and skid marks
  tyres(player, 'p', sdt); tyres(suspect, 's', sdt);
}

// ───────────────────────────── the gunman in the microbus ─────────────────────────────
// He slides to whichever side window faces the police car, leans out, fires a few rounds and
// ducks back in. Shots that hit cost the police car health; your own fire can pin him down.
const enMuzzle = new THREE.Vector3(), enHit = new THREE.Vector3();
function enemyFire(dt, dist) {
  const e = G.en;
  e.t -= dt; e.pinnedT -= dt; e.fireT -= dt;
  const dx = player.x - suspect.x, dz = player.z - suspect.z;
  const los = dist < 55 && world.ray(suspect.x, suspect.z, dx / dist, dz / dist, dist) >= dist - 2.5;
  const can = los && !ai.disabled && e.pinnedT <= 0 && suspect.health > 0;
  if (e.state === 'idle') {
    if (e.t <= 0 && can) {
      // the side window facing the police car
      e.side = Math.sign(dx * Math.cos(suspect.h) - dz * Math.sin(suspect.h)) || 1;
      e.state = 'out'; e.t = 0.7; e.shots = 3 + (Math.random() * 4 | 0);
    }
  } else if (e.state === 'out') {
    if (e.t <= 0) { e.state = 'fire'; e.fireT = 0.15; hud.feed(G.raju.hp > 0 ? 'রাজু গুলি ছুড়ছে!' : 'গুলি আসছে!', 'bad'); }
    if (!can) { e.state = 'in'; e.t = 0.6; }
  } else if (e.state === 'fire') {
    if (!can) { e.state = 'in'; e.t = 0.6; }
    else if (e.fireT <= 0) {
      e.fireT = R(0.18, 0.34); e.shots--;
      suspectRig.gunman.muzzle(enMuzzle);
      // harder to hit from far away, at speed, and when you're tucked back inside the cab
      const exposed = G.lean > 0.5 ? 1.25 : 1;
      const p = clamp((0.5 - dist / 110 - player.speed * 0.004) * exposed, 0.08, 0.55);
      const hit = Math.random() < p;
      const lx = Math.cos(player.h), lz = -Math.sin(player.h);
      if (hit) enHit.set(player.x + lx * R(-0.8, 0.8) + Math.sin(player.h) * R(-1.8, 1.8), R(0.8, 1.9), player.z + lz * R(-0.8, 0.8) + Math.cos(player.h) * R(-1.8, 1.8));
      else { const off = (Math.random() < 0.5 ? -1 : 1) * R(1.6, 4); enHit.set(player.x + lx * off + R(-2, 2), R(0.3, 2.8), player.z + lz * off + R(-2, 2)); }
      tmpV.copy(enHit).sub(enMuzzle).normalize();
      // a miss carries on into the road
      if (!hit && tmpV.y < -0.02) enHit.copy(enMuzzle).addScaledVector(tmpV, Math.min(60, enMuzzle.y / -tmpV.y)).setY(0.02);
      fx.muzzle(enMuzzle, tmpV); fx.tracers.add(enMuzzle, enHit);
      { const P = enHit.clone(), D = tmpV.clone(), wasHit = hit; fx.ripples.shot(enMuzzle, P, 140, () => {
        const hz = Math.hypot(D.x, D.z) || 1;
        if (wasHit) { if (!glassHit(police, P, D)) carHole(police, player, P); fx.sparks(P.x, P.y, P.z, -D.x, -D.z, 8); fx.chips(P.x, P.y, P.z, -D.x / hz, -D.z / hz, CAR_DEBRIS.police, 8, 6); jolt(player, D, 0.6); }
        else { if (P.y < 0.1) fx.strike(P.x, 0.05, P.z, -D.x / hz * 0.45, 1, -D.z / hz * 0.45, ROAD_CHIPS, 0.7); else fx.strike(P.x, P.y, P.z, -D.x / hz, 0, -D.z / hz, WALL_CHIPS, 0.8); if (P.y < 0.1) fx.holes.add(P.x, 0.015, P.z, 0, 1, 0, R(0.18, 0.28)); if (Math.random() < 0.5) audio.ricochet(); }
      }); }
      audio.gunFar(dist);
      if (hit) {
        player.health = Math.max(0, player.health - (G.lean > 0.5 ? 0.014 : 0.009));
        takeHit(G.vehicle === 'bike' ? 'বাইকে গুলি লাগছে' : 'গাড়িতে গুলি লাগছে');
        dir.shotTime(1);
        audio.impact(0.25, Math.random() < 0.3 ? 'glass' : 'metal');
        dir.addTrauma(0.14); dir.punch = 1.5;
      } else dir.shotTime(0.6);
      if (e.shots <= 0) { e.state = 'in'; e.t = 0.5; }
    }
  } else if (e.state === 'in') {
    if (e.t <= 0) { e.state = 'idle'; e.t = R(2.5, 5.5) + (e.pinnedT > 0 ? e.pinnedT : 0); }
  }
  const outT = e.state === 'out' || e.state === 'fire' ? 1 : 0;
  e.lean = clamp(e.lean + (outT ? 2.2 : -2.6) * dt, 0, 1);
}

function tyres(car, key, dt) {
  const fx_ = Math.sin(car.h), fz = Math.cos(car.h), lx = Math.cos(car.h), lz = -Math.sin(car.h);
  const sliding = car.slip > 0.2 && car.speed > 5;
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1, k = key + s;
    const x = car.x - fx_ * car.B + lx * side * car.hw * 0.85, z = car.z - fz * car.B + lz * side * car.hw * 0.85;
    if (sliding) {
      fx.skids.mark(k, x, z, 0.28, clamp(car.slip, 0.3, 1));
      if (Math.random() < dt * 40 * car.slip) fx.tyreSmoke(x, z, car.vx, car.vz, clamp(car.slip, 0, 1));
    } else fx.skids.lift(k);
  }
}

function syncRigs(dt) {
  for (const [car, rig] of [[player, police], [suspect, suspectRig]]) {
    rig.root.position.set(car.x, car.y || 0, car.z); rig.root.rotation.y = car.h;
    rig.body.rotation.x = car.pitch; rig.body.rotation.z = car.roll; rig.body.position.y = car.bump;
    for (const w of rig.wheels) { w.spin.rotation.x = car.wheelSpin; if (w.front) w.pivot.rotation.y = car.steer; }
  }
  if (police.bike) police.steering.rotation.y = player.steer * 1.1; else police.steering.rotation.z = -player.steer * 2.6;
  // prayer beads swing with the car's motion
  const b = police.beads, bs = G.beads || (G.beads = { x: 0, z: 0, vx: 0, vz: 0 });
  if (dt > 0) {
    bs.vx += ((player.accLong * 0.02 - bs.x) * 30 - bs.vx * 1.5) * dt; bs.x += bs.vx * dt;
    bs.vz += ((-player.accLat * 0.02 - bs.z) * 30 - bs.vz * 1.5) * dt; bs.z += bs.vz * dt;
  }
  b.rotation.x = clamp(bs.x, -0.8, 0.8); b.rotation.z = clamp(bs.z, -0.8, 0.8);
  // light bar: quick double flashes, alternating red and blue
  const t = performance.now() / 1000, on = G.siren && G.state !== 'menu' && G.state !== 'loading';
  const ph = (t * 2.2) % 1, flashA = ph < 0.5 && (ph % 0.25) < 0.12, flashB = ph >= 0.5 && (ph % 0.25) < 0.12;
  police.red.emissiveIntensity = on && flashA ? 9 : 0.2;
  police.blue.emissiveIntensity = on && flashB ? 11 : 0.2;
  police.body.updateMatrixWorld();
  const lp = police.lights || [[-0.4, 2.5, 0.1], [0.4, 2.5, 0.1]];
  policeLights[0].position.set(...lp[0]).applyMatrix4(police.body.matrixWorld);
  policeLights[1].position.set(...lp[1]).applyMatrix4(police.body.matrixWorld);
  policeLights[0].intensity = on && flashA ? 26 : 0; policeLights[1].intensity = on && flashB ? 30 : 0;
  // hide the cab interior when the camera is far away (it is only seen in first person)
  police.cockpit.visible = dir.mode === 'pov' || dir.one.cab > 0.02 || camera.position.distanceTo(police.root.position) < 9;
  crew(dt);
}

// ───────────────────────────── the people in the cars ─────────────────────────────
const cv = { a: new THREE.Vector3(), b: new THREE.Vector3(), pole: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Vector3() };
function handsOnWheel(person, wheelGrp, grip = [0.17, 0.02, 0]) {
  wheelGrp.updateMatrix();
  for (const side of [1, -1]) {
    cv.a.set(side * grip[0], grip[1], grip[2]).applyMatrix4(wheelGrp.matrix);
    if (wheelGrp.parent !== person.body) wheelGrp.parent.updateMatrix(), cv.a.applyMatrix4(wheelGrp.parent.matrix);
    person.reach(side, cv.a, cv.pole.set(side * 0.8, -1, -0.2));
  }
}
// aim one arm of `person` at a world point or along a world direction
function aimArm(person, rig, side, k, worldDir, restHand) {
  rig.body.getWorldQuaternion(cv.q).invert();
  cv.b.copy(worldDir).applyQuaternion(cv.q).normalize();
  person.shoulder(side, cv.a).addScaledVector(cv.b, 0.56);
  cv.a.lerp(restHand, 1 - k);
  person.reach(side, cv.a, cv.pole.set(side * 0.5, -1, -0.4));
}
const relTo = (car, x, z) => wrapAngle(Math.atan2(x - car.x, z - car.z) - car.h);
function crew(dt) {
  const t = performance.now() / 1000;
  // police constable at the wheel: sways with the car, glances toward the van
  const dr = police.driver, toSus = relTo(player, suspect.x, suspect.z);
  if (police.bike) bikeCrew(dt, toSus); else carCrew(dt, toSus);
  suspectCrew(t);
}
function bikeCrew(dt, toSus) {
  // the rider: tucked over the tank, hands on the grips, glancing at the van now and then
  const dr = police.driver;
  dr.pose(0, 0, 0, clamp(toSus, -0.6, 0.6) * 0.35 + player.steer * 0.4, 0.1, 0.32 + clamp(player.accLong * 0.003, -0.06, 0.08));
  handsOnWheel(dr, police.steering, police.grip);
  // you, on the pillion: twist round to aim on either side, the other hand holding the rider
  const aimingNow = mouse.aim && G.state === 'playing';
  G.lean = clamp((G.lean || 0) + (aimingNow ? 3.4 : -2.4) * Math.max(dt, 0.001), 0, 1);
  const L = smooth(G.lean), sh = police.shooter;
  const rel = wrapAngle(dir.aimYaw - player.h);
  if (rel > 0.3) G.gunSide = 1; else if (rel < -0.3) G.gunSide = -1; else G.gunSide = G.gunSide || 1;
  const gs = G.gunSide;
  const twist = clamp(rel, -2.2, 2.2) * 0.5 * L;
  sh.pose(gs * 0.22 * L, twist, gs * 0.05 * L, clamp(rel * L - twist, -1.2, 1.2) * L + (1 - L) * clamp(toSus, -0.9, 0.9) * 0.4, -dir.aimPitch * 0.6 * L, 0.08 * (1 - L));
  sh.setGunSide(gs);
  cv.b.set(Math.sin(dir.aimYaw) * Math.cos(dir.aimPitch), Math.sin(dir.aimPitch), Math.cos(dir.aimYaw) * Math.cos(dir.aimPitch));
  aimArm(sh, police, gs, L, cv.b, cv.r.copy(sh.hip).add(cv.pole.set(gs * 0.17, 0.12, 0.3)));
  // free hand on the rider's waist
  police.driver.torso.updateMatrix();
  cv.a.set(-gs * 0.15, 0.12, -0.08).applyMatrix4(police.driver.torso.matrix);
  sh.reach(-gs, cv.a, cv.pole.set(-gs * 0.7, -1, 0));
  const inside = dir.mode === 'pov' || dir.one.cab > 0.6;
  sh.setVisible(!inside, !inside || G.lean > 0.2);
  police.body.updateMatrixWorld(true);
  sh.shoulder(gs, camCtx.shoulderW).applyMatrix4(police.body.matrixWorld);
  sh.headPos(camCtx.headW).applyMatrix4(police.body.matrixWorld);
  camCtx.headW.y += 0.05;
}
function carCrew(dt, toSus) {
  const dr = police.driver;
  dr.pose(clamp(-player.accLat * 0.004, -0.12, 0.12), 0, 0, clamp(toSus, -0.7, 0.7) * 0.6 + player.steer * 0.3, -0.05, clamp(player.accLong * 0.002, -0.1, 0.1));
  handsOnWheel(dr, police.steering);
  // you, riding shotgun: lean out of the window to aim
  const aimingNow = mouse.aim && G.state === 'playing';
  G.lean = clamp((G.lean || 0) + (aimingNow ? 3.2 : -2.4) * Math.max(dt, 0.001), 0, 1);
  const L = smooth(G.lean), sh = police.shooter;
  const rel = wrapAngle(dir.aimYaw - player.h);
  const twist = clamp(rel, -0.45, Math.PI) * 0.55 * L;
  sh.pose(0.95 * L, twist, 0.16 * L, clamp(rel * L - twist, -1.1, 1.1) * L + (1 - L) * clamp(toSus, -0.9, 0.9) * 0.4, -dir.aimPitch * 0.6 * L, 0);
  sh.setGunSide(1);
  cv.b.set(Math.sin(dir.aimYaw) * Math.cos(dir.aimPitch), Math.sin(dir.aimPitch), Math.cos(dir.aimYaw) * Math.cos(dir.aimPitch));
  aimArm(sh, police, 1, L, cv.b, cv.r.copy(sh.hip).add(cv.pole.set(0.16, 0.1, 0.3)));
  sh.reach(-1, cv.a.copy(sh.hip).add(cv.b.set(-0.12 + 0.3 * L, 0.12 + 0.3 * L, 0.3)), cv.pole.set(-0.6, -1, 0));
  // your own body is hidden in first person, except the gun arm when you lean out
  const inside = dir.mode === 'pov' || dir.one.cab > 0.6;
  sh.setVisible(!inside, !inside || G.lean > 0.2);
  // camera anchors: shoulder and head, in world space
  police.body.updateMatrixWorld(true);
  sh.shoulder(1, camCtx.shoulderW).applyMatrix4(police.body.matrixWorld);
  sh.headPos(camCtx.headW).applyMatrix4(police.body.matrixWorld);
  camCtx.headW.y += 0.05;
}
function suspectCrew(t) {
  // the microbus driver: hunched over the wheel, glancing back at the police
  const sd = suspectRig.driver, look = Math.sin(t * 0.7) > 0.75 ? 1.1 : 0;
  sd.pose(clamp(-suspect.accLat * 0.005, -0.15, 0.15), 0, 0, look * (Math.sign(relTo(suspect, player.x, player.z)) || 1) + suspect.steer * 0.4, 0.05, 0.12);
  suspectRig.steering.rotation.z = -suspect.steer * 2.6;
  handsOnWheel(sd, suspectRig.steering);
  // the gunman: slides to the window, leans out and points the pistol at you
  const e = G.en || { lean: 0, side: 1 }, gm = suspectRig.gunman, EL = smooth(e.lean);
  if (G.rajuFall) return; // PhysX has his body now
  if (G.raju.hp <= 0) { // slumped over the window frame, arms hanging
    gm.pose(e.side * 1.1, e.side * 0.25, e.side * 0.24, e.side * 0.5, 1.0, 0.45); gm.setGunSide(e.side);
    for (const sd of [1, -1]) aimArm(gm, suspectRig, sd, 1, cv.b.set(Math.cos(suspect.h) * e.side * 0.3, -1, -Math.sin(suspect.h) * e.side * 0.3), cv.r.copy(gm.hip));
    return;
  }
  const toP = relTo(suspect, player.x, player.z);
  const gtw = clamp(toP - e.side * Math.PI / 2, -1.2, 1.2) * 0.5 * EL;
  gm.pose(e.side * 0.9 * EL, gtw, e.side * 0.2 * EL, clamp(toP * (1 - EL * 0.5), -1.3, 1.3) * (0.4 + 0.6 * EL), 0, 0);
  gm.setGunSide(e.side);
  cv.b.set(player.x - suspect.x, 1.3 - 1.6, player.z - suspect.z);
  aimArm(gm, suspectRig, e.side, EL, cv.b, cv.r.copy(gm.hip).add(cv.pole.set(e.side * 0.16, 0.12, 0.28)));
  gm.reach(-e.side, cv.a.copy(gm.hip).add(cv.b.set(-e.side * 0.1, 0.15, 0.3)), cv.pole.set(-e.side * 0.6, -1, 0));
}

const hudState = { player: null, suspect: null };
const proj = new THREE.Vector3();
function hudUpdate(rdt) {
  const dist = Math.hypot(player.x - suspect.x, player.z - suspect.z);
  focusUpdate(rdt);
  const shot = shoot(rdt);
  G.raju.flash = Math.max(0, G.raju.flash - rdt);
  // off-screen arrow
  proj.set(suspect.x, 1.2, suspect.z).project(camera);
  let arrow = null;
  const behind = proj.z > 1, off = behind || Math.abs(proj.x) > 0.92 || Math.abs(proj.y) > 0.88;
  if (off && G.state === 'playing') {
    let x = proj.x, y = proj.y; if (behind) { x = -x; y = -y; }
    const ang = Math.atan2(-y, x), W = innerWidth / 2, H = innerHeight / 2, rx = W - 60, ry = H - 60;
    const k = 1 / Math.max(Math.abs(Math.cos(ang)) / rx, Math.abs(Math.sin(ang)) / ry);
    arrow = { x: W + Math.cos(ang) * k - 22, y: H + Math.sin(ang) * k - 22, ang };
  }
  Object.assign(hudState, {
    player, suspect, dist, escape: G.escape, hits: G.hits, hitLimit: HIT_LIMIT, ammo: G.ammo, reloading: G.reloadT > 0, time: G.time, damage: G.damage,
    nearMisses: G.nearMisses, panic: crowd.panicCount, aiming: !!shot, blocked: !!shot?.blocked,
    boss: G.raju, knifeHint: G.knife ? 'ছুরি-ক্যাম' : G.bc ? 'বুলেট-ক্যাম' : '',
    camName: MODE_NAMES[dir.mode], camShot: dir.mode === 'oner' ? (police.bike && dir.label === 'গাড়ির ভেতরে' ? 'বাইকের পেছনে' : dir.label) : '', arrow,
  });
  hud.update(rdt, hudState);
}

addEventListener('resize', () => {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ───────────────────────────── boot ─────────────────────────────
async function loadFonts() {
  if (!document.fonts?.load) return;
  const want = ['700 40px "Hind Siliguri"', '400 40px "Galada"', '400 40px "Tiro Bangla"', '700 40px "Barlow Condensed"'];
  try { await Promise.race([Promise.all(want.map(f => document.fonts.load(f, 'ঢাকা Dhaka'))), new Promise(r => setTimeout(r, 3000))]); } catch {}
}

async function boot(data) {
  if (data?.best > G.best) G.best = data.best;
  try {
    setStatus('রেন্ডারার চালু হচ্ছে…');
    if (!navigator.gpu) setStatus('এখানে WebGPU নেই, তাই WebGL2 দিয়ে চলবে।');
    await initRenderer();
    setStatus('সাইনবোর্ড আঁকা হচ্ছে…');
    await loadFonts();
    setStatus('পুরান ঢাকার দালানের টুকরো আনা হচ্ছে…');
    const kit = await loadKit();
    makeAssets(); T.kit = kit;
    setStatus('পুরান ঢাকা বানানো হচ্ছে…');
    buildScene(); buildWorld();
    placeCars(); syncRigs(0); crowd.reset(player);
    menuCam(0);
    setStatus('শেডার তৈরি হচ্ছে…');
    // the bullet cam's slug is compiled with everything else, so the first headshot doesn't stall on a shader build
    makeSlug().visible = true; bcSlug.position.set(camera.position.x, -40, camera.position.z);
    city.lod?.showAll();
    try { await renderer.compileAsync(scene, camera); } catch {}
    city.lod?.update(camera.position);
    bcSlug.visible = false;
    G.state = 'menu';
    pipeline.render();
    // R3F's useFrame calls host.loop every frame (src/dhawa/DhawaCanvas.jsx)
    host.loop = () => {
      try { frame(); }
      catch (err) { console.error(err); host.loop = null; setStatus('কিছু একটা গোলমাল হয়েছে: ' + err.message); $('menu').hidden = false; }
    };
    const btn = $('start'); btn.disabled = false; btn.textContent = 'ধাওয়া শুরু';
    setStatus(G.best ? `সেরা স্কোর ${bn(G.best.toLocaleString())}` : '');
  } catch (err) {
    console.error(err); setStatus('৩ডি রেন্ডারার চালু করা গেল না: ' + (err?.message || err));
  }
}
$('start').addEventListener('click', () => { goFull(); startGame(); });
function optUI() {
  for (const el of document.querySelectorAll('.vol')) { el.value = OPT.vol; el.nextElementSibling.textContent = bn(Math.round(OPT.vol * 100)) + '%'; }
  for (const g of document.querySelectorAll('.fxseg')) for (const b of g.children) b.classList.toggle('ghost', (b.dataset.f === '1') !== OPT.fx);
}
for (const el of document.querySelectorAll('.vol')) el.addEventListener('input', e => { OPT.vol = +e.target.value; audio?.setVol(OPT.vol); optUI(); saveOpt(); });
for (const g of document.querySelectorAll('.fxseg')) g.addEventListener('click', e => { const f = e.target.dataset.f; if (!f) return; OPT.fx = f === '1'; optUI(); saveOpt(); e.target.blur(); });
optUI();
$('vCar')?.addEventListener('click', () => setVehicle('car'));
for (const [id, fn] of [['respawn', respawn], ['jumpBtn', () => tryJump(false)]]) {
  const b = $(id); if (!b) continue;
  b.addEventListener('mousedown', e => e.stopPropagation()); b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.stopPropagation(); fn(); b.blur(); });
}
$('vBike')?.addEventListener('click', () => setVehicle('bike'));
$('again').addEventListener('click', startGame);
$('resume').addEventListener('click', () => pause(false));
$('quit').addEventListener('click', () => { G.state = 'menu'; $('pause').hidden = true; hud.show(false); $('menu').hidden = false; audio.ctx?.resume?.(); audio.update(0, { active: false, speed: 0, throttle: 0, slip: 0, suspectDist: 999, suspectSpeed: 0, panic: 0, siren: false }); });
$('menuBtn').addEventListener('click', () => { G.state = 'menu'; $('results').hidden = true; hud.show(false); $('menu').hidden = false; });
window.claude?.hot?.snapshot?.(() => ({ best: G.best }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
// exposed for the headless test
window.__dhawa = { get extra() { return extra; }, rajuHit, throwKnife, startBulletCam, aimRay, G, frame: () => frame(), get player() { return player; }, get suspect() { return suspect; }, get dir() { return dir; }, get ai() { return ai; }, get pai() { return pai; }, get world() { return world; }, get props() { return props; }, get crowd() { return crowd; }, get chips() { return chips; }, PX, propShot, killRaju, get fx() { return fx; }, get police() { return police; }, get rigs() { return rigs; }, setVehicle, respawn, tryJump, get suspectRig() { return suspectRig; }, startGame, keys, mouse };
