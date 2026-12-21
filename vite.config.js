import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// Dhawa (src/dhawa) was written against three r187 and the main game against r180. Both are installed:
// `three-r187` is an npm alias of three@0.187.0, and Dhawa's modules import from it by name. The addons inside
// three-r187 still import 'three/webgpu' and 'three/tsl'; this sends those to r187 as well.
function threeR187Addons() {
  return {
    name: 'three-r187-addons',
    enforce: 'pre',
    resolveId(id, importer, opts) {
      if (!importer || !(id === 'three' || id.startsWith('three/'))) return null;
      if (!importer.split('\\').join('/').includes('/node_modules/three-r187/')) return null;
      return this.resolve('three-r187' + id.slice('three'.length), importer, { ...opts, skipSelf: true });
    },
  };
}

export default defineConfig({
  plugins: [threeR187Addons(), react()],
  optimizeDeps: {
    exclude: ['three-r187'],
    // pre-bundle three and its addons together with R3F up front, so the dev server never ends up with two copies
    // of three's core (the engine is imported late, after the <Canvas> exists)
    include: ['react', 'react-dom/client', '@react-three/fiber', 'three', 'three/webgpu',
      'three/addons/loaders/GLTFLoader.js', 'three/addons/utils/SkeletonUtils.js', 'three/addons/utils/BufferGeometryUtils.js'],
  },
  build: {
    target: 'es2022', // the engine uses top-level await (it waits for the soldiers' model)
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), dhawa: resolve(import.meta.dirname, 'dhawa/index.html') },
    },
  },
});
