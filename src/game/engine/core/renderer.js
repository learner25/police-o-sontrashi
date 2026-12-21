import './util.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { host } from '../../host.js';
import { $ } from './util.js';

/* ---------------- renderer ---------------- */
// the renderer is created and initialised by the React Three Fiber <Canvas> (src/game/GameCanvas.jsx)
const renderer = host.renderer;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.autoClear = false;
// (the canvas is R3F's, already in the page)
// (renderer.init() already ran in the <Canvas> gl factory)
const isGPU = !!renderer.backend.isWebGPUBackend;
$('backend').textContent = isGPU ? 'WebGPU দিয়ে রেন্ডার হচ্ছে' : 'এখানে WebGPU নেই: WebGL 2 দিয়ে চলছে';
if (!isGPU) $('backend').classList.add('warn');

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe7cfab, 45, 170);
const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 10);
vmScene.add(vmCam);
vmScene.add(new THREE.HemisphereLight(0xdde8ff, 0x6b5440, 1.6));
const vmSun = new THREE.DirectionalLight(0xffe2b8, 2.2); vmSun.position.set(-1, 2, 1); vmScene.add(vmSun);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = vmCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
});

export { camera, renderer, scene, vmCam, vmScene };
