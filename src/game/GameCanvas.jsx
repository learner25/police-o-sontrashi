// The React Three Fiber host for the main game. R3F owns the canvas, the WebGPU renderer and the frame loop;
// the game's own engine (src/game/engine, the original hand-written loop split into modules) draws its scenes
// from a useFrame callback, so the game plays exactly as it did on the single-page version.
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three/webgpu';
import { host } from './host.js';

host.soldiersUrl = import.meta.env.BASE_URL + 'soldiers.glb';
host.gunsUrl = import.meta.env.BASE_URL + 'guns.glb';

// R3F accepts an async gl factory: the same renderer and options the original page created, initialised before use
async function createRenderer({ canvas }) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
  await renderer.init();
  host.renderer = renderer;
  return renderer;
}

// priority 1 takes rendering over from R3F: the engine renders the world and then the view model on top
function EngineLoop({ engine }) {
  useFrame(() => { engine.current?.frame(performance.now()); }, 1);
  return null;
}

export default function GameCanvas() {
  const engine = useRef(null);
  return (
    <Canvas
      className="game-canvas"
      gl={createRenderer}
      dpr={Math.min(window.devicePixelRatio || 1, 1.5)}
      shadows="soft"
      events={null}
      onCreated={() => {
        // the engine reads the HUD and menu elements and the renderer when it loads, so it is imported only now
        import('./engine/index.js').then(m => { engine.current = m; }, err => console.error('the game engine failed to load', err));
      }}
    >
      <EngineLoop engine={engine} />
    </Canvas>
  );
}
