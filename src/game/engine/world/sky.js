import '../core/renderer.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { renderer, scene } from '../core/renderer.js';
import { seeded } from '../levels/builder.js';

/* ---------------- sky + light ---------------- */
const skyGeo = new THREE.SphereGeometry(400, 32, 16);
let sunDisc = null;
{
  const g = skyGeo, pa = g.attributes.position, cols = [];
  const top = new THREE.Color('#4f86bd'), hor = new THREE.Color('#f1d4aa'), c = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 400; c.copy(hor).lerp(top, Math.pow(Math.max(0, y), 0.55)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  sunDisc = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false }));
  sunDisc.position.set(-190, 260, 140); sunDisc.lookAt(0, 0, 0); scene.add(sunDisc);
}
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x8d6c4a, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdcb0, 3.2);
sun.position.set(-34, 46, 24); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun);
const flashLight = new THREE.PointLight(0xffb85c, 0, 9, 2); scene.add(flashLight);
/* ---- a soft environment for reflections in glass and paint: the sky, the ground and a ring of building silhouettes ---- */
const envUsers = [];
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
const envGround = new THREE.Mesh(new THREE.CircleGeometry(390, 32), new THREE.MeshBasicMaterial({ color: 0x8a7a62 })); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -2; envScene.add(envGround);
{ const R = seeded(5); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .2, r = 45 + R() * 40, h = 12 + R() * 40, w = 10 + R() * 20, m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(.08, .1, .3 + R() * .3) })); m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); envScene.add(m); } }
let pmrem = null, envRT = null;
function makeEnv(groundHex) {
  try {
    if (groundHex !== undefined) envGround.material.color.setHex(groundHex).multiplyScalar(.55);
    pmrem = pmrem || new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(envScene, .03, .5, 500); if (envRT) envRT.dispose(); envRT = rt;
    for (const m of envUsers) { m.envMap = rt.texture; m.needsUpdate = true; }
  } catch (e) { console.warn('env map', e); }
}

export { envUsers, flashLight, hemi, makeEnv, skyGeo, sun, sunDisc };
