import '../train/mission.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../../core/util.js';
import { MAT } from '../../world/textures.js';
import { box, floorPlanes, put, solid } from '../builder.js';
import { dhakaMats } from '../../world/dhakaTextures.js';
import { car } from '../../world/props.js';
import { saltM, siloM } from '../yard/map.js';
import { TUT_MAP } from './map.js';
import { addCloth } from '../../physics/cloth.js';

const tutorialLevel = {
  name: 'প্রশিক্ষণ', sky: ['#4f86bd', '#f1d4aa'], fog: [0xe2c9a1, 40, 160], sun: [0xffdcb0, 3.2], hemi: [0xcfe0ff, 0x8d6c4a, 1.3], tutorial: true,
  spawn: { p: [0, 13], a: [[-3, 16], [3, 16], [0, 18]], b: [[-5, -5], [-1.5, -10], [3.5, -14], [8, -6]] },
  routes: [[[-10, 12], [-10, 0], [-10, -14]], [[0, 10], [2, 0], [0, -14]], [[10, 12], [12, 0], [12, -14]]],
  menu: t => [V(Math.sin(t) * 15, 7, Math.cos(t) * 15 + 3), V(0, 1.2, -4)],
  build() {
    for (const [x, z, w, d, h, m, y = 0] of TUT_MAP) box(x, z, w, d, h, MAT[m], y, m);
    floorPlanes(MAT.floor, MAT.sand);
    const M = dhakaMats();
    car(M, 13.5, -3, 0);
    // lane markings: a line on the ground every five metres down the range
    for (let z = 8; z >= -16; z -= 5) put(new THREE.PlaneGeometry(14, .12), M.stripe, 0, .02, z, -Math.PI / 2);
    put(new THREE.CylinderGeometry(.05, .07, 6, 8), M.chrome, -18.5, 3, 18.5); solid(-18.5, 18.5, .2, .2, 6, 0, 'c-pole');
    addCloth(M.teamFlags[0], V(-17.65, 5.8, 18.5), V(1, 0, 0), 1.7, 1.05, 8, 5, { pin: 'left', gain: 2.2 });
    for (const [x, z, r, h] of [[-50, -20, 4.5, 20], [52, 15, 4.5, 18]]) { put(new THREE.CylinderGeometry(r, r, h, 28), siloM, x, h / 2, z); put(new THREE.ConeGeometry(r * 1.02, r * .7, 28), siloM, x, h + r * .35, z); }
    for (const [x, z, r, h] of [[-30, 60, 16, 10], [40, -62, 18, 11]]) put(new THREE.ConeGeometry(r, h, 32), saltM, x, h / 2, z);
  },
};

export { tutorialLevel };
