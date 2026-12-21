import '../tutorial/index.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { MAT } from '../../world/textures.js';
import { box, floorPlanes, put, solid } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { STD_SPAWN, YARD_MAP, saltM, shedM, siloM } from './map.js';
import { addCloth } from '../../physics/cloth.js';

const yardLevel = {
  name: 'লবণ কারখানা', sky: ['#4f86bd', '#f1d4aa'], fog: [0xe2c9a1, 34, 150], sun: [0xffdcb0, 3.2], hemi: [0xcfe0ff, 0x8d6c4a, 1.25], spawn: STD_SPAWN,
  routes: [
    [[-18, 26], [-22, 14], [-21, 3], [-19, -8], [-17, -22], [-8, -30]],
    [[2, 16], [0, 7], [0, 0], [0, -8], [-2, -16], [3, -28]],
    [[18, 26], [21, 14], [23, 3], [20, -8], [16, -22], [6, -30]],
  ],
  menu: t => [V(Math.sin(t) * 26, 11, Math.cos(t) * 26 + 6), V(0, 1.5, 12)],
  build() {
    for (const [x, z, w, d, h, m, y = 0] of YARD_MAP) box(x, z, w, d, h, MAT[m], y, m);
    floorPlanes(MAT.floor, MAT.sand);
    const M = dhakaMats();
    car(M, -6.2, 14, 0); car(M, 6.2, -14, Math.PI);
    for (const [s, mat] of [[1, M.teamFlags[0]], [-1, M.teamFlags[1]]]) {
      const x = 9.5 * s, z = 32.5 * s;
      put(new THREE.CylinderGeometry(.05, .07, 7.2, 8), M.chrome, x, 3.6, z); put(new THREE.SphereGeometry(.1, 10, 6), M.chrome, x, 7.25, z); solid(x, z, .2, .2, 7, 0, 'c-pole');
      addCloth(mat, V(x + .85, 7, z), V(1, 0, 0), 1.7, 1.05, 8, 5, { pin: 'left', gain: 2.2 });
    }
    for (const [x, z, r, h] of [[-50, -20, 4.5, 20], [-50, -8, 4.5, 20], [-60, -14, 4, 26], [52, 15, 4.5, 18], [52, 27, 4.5, 18], [61, 21, 3.5, 24]]) {
      put(new THREE.CylinderGeometry(r, r, h, 28), siloM, x, h / 2, z); put(new THREE.ConeGeometry(r * 1.02, r * .7, 28), siloM, x, h + r * .35, z);
    }
    for (const [x, z, r, h] of [[-30, 70, 16, 10], [8, 78, 22, 13], [40, -72, 18, 11], [-20, -80, 24, 14], [80, -20, 14, 9], [-85, 30, 20, 12]]) put(new THREE.ConeGeometry(r, h, 32), saltM, x, h / 2, z);
    for (const [x, z, w, d, h] of [[0, -60, 30, 12, 9], [-60, 50, 14, 24, 7], [65, 55, 20, 14, 11], [70, -50, 12, 20, 8]]) put(new THREE.BoxGeometry(w, h, d), shedM, x, h / 2, z);
  },
};

export { yardLevel };
