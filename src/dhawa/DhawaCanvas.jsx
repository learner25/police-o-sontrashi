// The React Three Fiber host for Dhawa (ধাওয়া, level ৪). R3F owns the canvas, the WebGPU renderer and the frame
// loop; Dhawa's engine (src/dhawa/engine, its original modules) builds the city and the chase once the renderer
// is ready and hands its per-frame step to host.loop, which a useFrame callback calls.
// Dhawa was written against three r187, so everything under src/dhawa resolves `three` to that version
// (the three-r187 package, see vite.config.js), and the main game stays on r180.
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three-r187/webgpu';
import { host } from './host.js';

async function createRenderer({ canvas }) {
  canvas.id = 'view'; // the engine looks the canvas up by this id
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  await renderer.init();
  host.renderer = renderer;
  return renderer;
}

// priority 1 takes rendering over from R3F: Dhawa renders through its own post-processing pipeline
function DhawaLoop() {
  useFrame(() => { host.loop?.(); }, 1);
  return null;
}

export default function DhawaCanvas() {
  return (
    <Canvas
      className="dhawa-canvas"
      gl={createRenderer}
      dpr={Math.min(window.devicePixelRatio || 1, 1.6)}
      shadows="soft"
      events={null}
      onCreated={() => { import('./engine/main.js').catch(err => console.error('Dhawa failed to load', err)); }}
    >
      <DhawaLoop />
    </Canvas>
  );
}
