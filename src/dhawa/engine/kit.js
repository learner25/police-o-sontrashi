// The Old Dhaka building kit, modelled in Blender from Saimon's reference sheets: one 3.2 m bay of one
// floor per piece (arched windows with louvred shutters, balconies, verandahs), roof parapets with
// balusters, a tin awning and an AC box. kit.json holds triangles per material, y up, +z out of the wall.
import * as THREE from 'three-r187/webgpu';
import { texture, uv, attribute } from 'three-r187/tsl';

// the kit's files are served from public/dhawa/kit
const BASE = new URL(import.meta.env.BASE_URL + 'dhawa/kit/', location.href);
const ROUGH = { tin: [0.6, 0.35], iron: [0.55, 0.6] };

export async function loadKit() {
  let data;
  try { const r = await fetch(new URL('kit.json', BASE).href); if (!r.ok) throw new Error(r.status); data = await r.json(); }
  catch (e) { console.warn('kit not loaded, using the old facades', e?.message || e); return null; }
  const tl = new THREE.TextureLoader(), mats = {}, mods = {};
  const names = new Set(); for (const m of Object.values(data)) for (const k in m) names.add(k);
  for (const n of names) {
    const tex = tl.load(new URL(n + (n === 'baluster' ? '.png' : '.jpg'), BASE).href);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    const [roughness, metalness] = ROUGH[n] || [0.92, 0];
    const p = { map: tex, vertexColors: true, roughness, metalness };
    if (n === 'baluster') Object.assign(p, { alphaTest: 0.5, side: THREE.DoubleSide });
    mats[n] = p;
  }
  const far = tl.load(new URL('far.png', BASE).href); far.colorSpace = THREE.SRGBColorSpace; far.anisotropy = 8;
  for (const [k, v] of Object.entries(data)) {
    mods[k] = Object.entries(v).map(([mat, d]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
      return { mat, geo: g };
    });
  }
  return { mods, mats, far };
}

// the bay pieces in the far atlas (far.png, 4 × 4 slots of 256 px, a front view baked in Blender)
export const FAR_SLOTS = ['arch_brick', 'arch_brick_ajar', 'arch_cream', 'arch_grey', 'arch_pink', 'balcony_ochre', 'balcony_cream', 'verandah_cream', 'verandah_brick', 'window_brick', 'window_grey', 'window_ochre', 'parapet_cream', 'parapet_brick', 'parapet_solid_grey'];
export const KIT_CELL = 40;
const TILED = new Set(['brick', 'plaster_cream', 'plaster_ochre', 'plaster_grey', 'plaster_pink', 'trim', 'stone']);

// Real models only in the cells around the camera, flat pictures everywhere else. Each module keeps one
// set of instance buffers shared by its per-material meshes; they are refilled when the near cells change.
export class KitLOD {
  constructor(scene, kit, insts, far, cell, radius = 62, clutter = []) {
    this.clutter = clutter; this.far = far; this.cell = cell; this.radius = radius; this.key = '';
    this.mats = {};
    const matFor = n => this.mats[n] || (this.mats[n] = (() => {
      const p = kit.mats[n], m = new THREE.MeshStandardNodeMaterial({ ...p, vertexColors: false });
      // the plaster and brick are shifted per bay so the stains don't repeat bay after bay
      if (TILED.has(n)) m.colorNode = texture(p.map, uv().add(attribute('kofs', 'vec2')));
      return m;
    })());
    this.mods = [];
    const byName = new Map();
    for (const it of insts) { let a = byName.get(it.name); if (!a) byName.set(it.name, a = []); a.push(it); }
    for (const [name, list] of byName) {
      const cap = list.length;
      const mat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
      const col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      const ofs = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      for (const a of [mat, col, ofs]) a.setUsage(THREE.DynamicDrawUsage);
      const byCell = new Map(), always = [];
      for (const it of list) { if (it.cell === null) always.push(it); else { let a = byCell.get(it.cell); if (!a) byCell.set(it.cell, a = []); a.push(it); } }
      const meshes = kit.mods[name].map(pr => {
        const g = pr.geo; g.setAttribute('kofs', ofs);
        const m = new THREE.InstancedMesh(g, matFor(pr.mat), cap);
        m.instanceMatrix = mat; m.instanceColor = col; m.count = 0; m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true; scene.add(m); return m;
      });
      this.mods.push({ name, meshes, mat, col, ofs, byCell, always, all: list });
    }
  }
  fill(mod, lists) {
    let n = 0;
    for (const l of lists) for (const it of l) { mod.mat.array.set(it.m, n * 16); mod.col.array.set(it.c, n * 3); mod.ofs.array.set(it.o, n * 2); n++; }
    for (const a of [mod.mat, mod.col, mod.ofs]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    for (const m of mod.meshes) { m.count = n; m.visible = n > 0; }
  }
  // every piece at once (to compile all shaders up front)
  showAll() {
    for (const cl of this.clutter) { cl.v = true; for (const m of cl.meshes) m.visible = true; } for (const md of this.mods) this.fill(md, [md.all]); for (const m of this.far.values()) m.visible = true; this.key = '*'; }
  update(pos) {
    for (const cl of this.clutter) { // street clutter shows within 110 m
      const dx = Math.max(cl.x0 - pos.x, 0, pos.x - cl.x1), dz = Math.max(cl.z0 - pos.z, 0, pos.z - cl.z1), v = dx * dx + dz * dz < 110 * 110;
      if (cl.v !== v) { cl.v = v; for (const m of cl.meshes) m.visible = v; }
    }
    const c = this.cell, r = this.radius, near = [];
    const x0 = Math.floor((pos.x - r) / c), x1 = Math.floor((pos.x + r) / c), z0 = Math.floor((pos.z - r) / c), z1 = Math.floor((pos.z + r) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const dx = Math.max(i * c - pos.x, 0, pos.x - (i + 1) * c), dz = Math.max(j * c - pos.z, 0, pos.z - (j + 1) * c);
      if (dx * dx + dz * dz < r * r) near.push(i + ',' + j);
    }
    const key = near.join('|'); if (key === this.key) return; this.key = key;
    const set = new Set(near);
    for (const [k, m] of this.far) m.visible = !set.has(k);
    for (const md of this.mods) this.fill(md, [md.always, ...near.map(k => md.byCell.get(k) || [])]);
  }
}
