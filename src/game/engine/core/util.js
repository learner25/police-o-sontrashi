import * as THREE from 'three/webgpu';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bn = v => String(v).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
// player settings kept between visits (shared with Dhawa's page): sound volume, the in-game bullet ripples,
// and fullscreen with the keyboard held, so Ctrl+W (crouch + forward) can't close the tab
const OPT = { vol: .8, fx: true, full: true };
try { const s = JSON.parse(localStorage.getItem('saltworks') || '{}'); if (s.vol != null && isFinite(s.vol)) OPT.vol = Math.min(1, Math.max(0, +s.vol)); if (s.fx === false) OPT.fx = false; if (s.full === false) OPT.full = false; } catch { }

if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) $('note').hidden = false;

export { $, OPT, V, angDiff, bn, clamp, gauss, irand, rand };
