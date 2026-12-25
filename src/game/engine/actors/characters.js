import '../cams/knifeCam.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { host } from '../../host.js';
import { $, V, bn, tr } from '../core/util.js';
import { CROWD_SRC, __set_CROWD_SRC } from '../levels/builder.js';
import { makeFlash } from '../fx/vehicleDamage.js';
import { MODELS, PRIMARIES } from '../weapons/models.js';

/* ---------------- characters ---------------- */
const loader = new GLTFLoader();
// The soldiers (Blender's human base mesh, rigged, with idle and run clips) are inlined in this page as base64,
// so the game also runs when the file is opened straight from disk. soldiers.glb next to the page is the fallback.
async function loadModel() {
  const el = null; // the soldiers are a real file now (public/soldiers.glb), no longer base64 inside the page
  let buf;
  if (el && el.textContent.trim().length > 1000) {
    $('go').textContent = tr('সৈন্যরা লোড হচ্ছে…', 'Loading the soldiers…');
    const bin = atob(el.textContent.replace(/\s+/g, '')); buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    buf = buf.buffer;
  } else {
    const res = await fetch(host.soldiersUrl); const total = +res.headers.get('content-length') || 0;
    const rd = res.body.getReader(), chunks = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; { const amt = total ? Math.round(got / total * 100) + '%' : (got / 1e6).toFixed(1) + ' MB'; $('go').textContent = tr(`সৈন্যরা লোড হচ্ছে… ${bn(amt)}`, `Loading the soldiers… ${amt}`); } }
    buf = await new Blob(chunks).arrayBuffer();
  }
  return loader.parseAsync(buf, '');
}
const gltf = await loadModel();
const SRC = { man: gltf.scene.getObjectByName('Man_Rigged'), woman: gltf.scene.getObjectByName('Woman_Rigged') };
const clip = n => gltf.animations.find(a => a.name === n);
__set_CROWD_SRC({ SRC, clip });
const TEAM = [
  { name: 'পুলিশ', winTxt: 'পুলিশ রাউন্ড জিতেছে', top: new THREE.MeshStandardMaterial({ color: 0x41607d, roughness: .9 }), pants: new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: .9 }), gear: new THREE.MeshStandardMaterial({ color: 0x27323c, roughness: .7 }) },
  { name: 'সন্ত্রাসী', winTxt: 'সন্ত্রাসীরা রাউন্ড জিতেছে', top: new THREE.MeshStandardMaterial({ color: 0x9c5a2e, roughness: .9 }), pants: new THREE.MeshStandardMaterial({ color: 0x4b4232, roughness: .9 }), gear: new THREE.MeshStandardMaterial({ color: 0x3d3526, roughness: .7 }) },
];
function attachRest(bone, obj, pos) {
  obj.position.copy(pos); obj.updateMatrix();
  const m = bone.matrixWorld.clone().invert().multiply(obj.matrix);
  m.decompose(obj.position, obj.quaternion, obj.scale); bone.add(obj);
}
const findBone = (root, n) => { let f = null; root.traverse(o => { if (!f && o.isBone && (o.name === n || o.name.replace(/_\d+$/, '') === n)) f = o; }); return f; };
function makeSoldier(kind, team) {
  const m = SkeletonUtils.clone(SRC[kind]);
  m.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const n = o.material.name || '';
    if (n.startsWith('HB_Top')) o.material = TEAM[team].top; else if (n.startsWith('HB_Bottom')) o.material = TEAM[team].pants;
  });
  m.updateMatrixWorld(true);
  const s = kind === 'man' ? 1 : .97;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.135, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), TEAM[team].gear);
  helmet.scale.set(1.02 * s, .85, 1.12 * s); helmet.castShadow = true;
  attachRest(findBone(m, 'Head'), helmet, V(0, kind === 'man' ? 1.59 : 1.545, .08));
  const vest = new THREE.Mesh(new THREE.BoxGeometry(.33 * s, .3, .23 * s), TEAM[team].gear); vest.castShadow = true;
  attachRest(findBone(m, 'Chest'), vest, V(0, kind === 'man' ? 1.2 : 1.17, .035));
  const guns = {};
  for (const id of PRIMARIES) {
    const g = MODELS[id](false); g.scale.setScalar(1.05); g.visible = false;
    g.position.set(-.07, kind === 'man' ? 1.24 : 1.2, .36); g.rotation.y = Math.PI + .1;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.flash = makeFlash(.35); g.muzzle.add(g.flash); m.add(g); guns[id] = g;
  }
  const mixer = new THREE.AnimationMixer(m);
  const pre = kind === 'man' ? 'Man_' : 'Woman_';
  const idle = mixer.clipAction(clip(pre + 'Idle')), run = mixer.clipAction(clip(pre + 'Run'));
  idle.play(); run.play(); run.setEffectiveWeight(0);
  return { model: m, mixer, idle, run, guns, helmet, vest };
}

export { SRC, TEAM, attachRest, clip, findBone, makeSoldier };
