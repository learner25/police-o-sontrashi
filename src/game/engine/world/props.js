import './dhakaTextures.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V, rand } from '../core/util.js';
import { envUsers } from './sky.js';
import { boxGeo } from './textures.js';
import { Mesh, box, glassy, pickR, place, put, seeded, solid, wire } from '../levels/builder.js';
import { BNF, stdc } from './dhakaTextures.js';
import { addCloth } from '../physics/cloth.js';

/* ---- shared props ---- */
// vehicle trim, lamps and running gear, shared by every map
const VX = {};
function vx() {
  if (VX.lamp) return VX;
  Object.assign(VX, {
    lamp: new THREE.MeshStandardMaterial({ color: 0xf4f1e6, emissive: 0x77735f, roughness: .12, metalness: .4 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xa8130d, emissive: 0x4a0604, roughness: .25, metalness: .1 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0x5a3104, roughness: .3 }),
    trim: stdc(0x121315, { roughness: .55 }), under: stdc(0x0b0b0b, { roughness: 1 }),
    rim: stdc(0xaeb2b6, { roughness: .22, metalness: .9 }), hub: stdc(0x37393d, { roughness: .4, metalness: .6 }),
    hood: new THREE.MeshStandardMaterial({ color: 0x163a20, roughness: .85, side: THREE.DoubleSide }),
  });
  envUsers.push(VX.rim, VX.lamp);
  return VX;
}
// a body cut from its side outline (z along the car, y up) and pressed out to width W, edges rounded
function sideBody(pts, W, bev = .05) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: W - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * .8, bevelSegments: 3, curveSegments: 6 });
  geo.rotateY(-Math.PI / 2); geo.translate((W - 2 * bev) / 2, 0, 0);
  return geo;
}
// a wheel opening along the bottom edge, walked from the back of the car to the front
function arch(zc, yc, r, yb) { const p = [[zc + r, yb]]; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; p.push([zc + r * Math.cos(a), yc + r * Math.sin(a)]); } p.push([zc - r, yb]); return p; }
const bnNum = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
function plateMat(R, cls) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#f2f2ec'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#151515'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#151515'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 30px ${BNF}`; g.fillText('ঢাকা মেট্রো-' + cls, 128, 30);
  g.font = `700 36px ${BNF}`; g.fillText(bnNum(11 + Math.floor(R() * 40)) + '-' + bnNum(1000 + Math.floor(R() * 9000)), 128, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: .5 });
}
const box_ = (g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => g.add(Mesh(boxGeo(w, h, d), mat, x, y, z, rx, ry, rz));
const tyreGeos = new Map();
function wheel(g, M, r, w, x, y, z) {
  if (w < .1) { // the thin spoked wheels of rickshaws and carts
    g.add(Mesh(new THREE.CylinderGeometry(r, r, w, 16), M.tyre, x, y, z, 0, 0, Math.PI / 2));
    g.add(Mesh(new THREE.CylinderGeometry(r * .45, r * .45, w + .012, 10), M.chrome, x, y, z, 0, 0, Math.PI / 2));
    return;
  }
  const X = vx(), sd = x < 0 ? -1 : 1, key = r.toFixed(2) + w.toFixed(2);
  if (!tyreGeos.has(key)) { // a tyre with a rounded shoulder: a lathe turned about the axle
    const p = [], n = 7; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push(new THREE.Vector2(r * .64 + (r * .36) * (.72 + .28 * Math.cos(a)), w / 2 * Math.sin(a))); }
    tyreGeos.set(key, new THREE.LatheGeometry(p, 22).rotateZ(Math.PI / 2));
  }
  g.add(Mesh(tyreGeos.get(key), M.tyre, x, y, z));
  g.add(Mesh(new THREE.CylinderGeometry(r * .64, r * .64, w * .7, 20), X.hub, x, y, z, 0, 0, Math.PI / 2));
  const fx = x + sd * w * .36;
  g.add(Mesh(new THREE.CylinderGeometry(r * .6, r * .6, .02, 20), X.rim, fx, y, z, 0, 0, Math.PI / 2));
  g.add(Mesh(new THREE.CylinderGeometry(r * .17, r * .2, .05, 12), X.hub, fx + sd * .02, y, z, 0, 0, Math.PI / 2));
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.add(Mesh(boxGeo(.025, r * .42, r * .1), X.rim, fx + sd * .014, y + Math.cos(a) * r * .38, z + Math.sin(a) * r * .38, -a)); }
}
function rickshaw(M, R, x, z, ry) {
  const g = new THREE.Group(), art = pickR(R, M.arts);
  wheel(g, M, .42, .05, -.56, .42, .45); wheel(g, M, .42, .05, .56, .42, .45); wheel(g, M, .32, .05, 0, .32, -1.05);
  g.add(Mesh(new THREE.BoxGeometry(1.16, .05, .05), M.chrome, 0, .42, .45), Mesh(boxGeo(.95, .14, .55), M.seat, 0, .92, .38), Mesh(boxGeo(.95, .5, .08), M.seat, 0, 1.2, .67),
    Mesh(boxGeo(.9, .05, .45), M.frame, 0, .58, -.05), Mesh(new THREE.BoxGeometry(.06, .06, 1.35), M.frame, 0, .74, -.5, .22), Mesh(boxGeo(.28, .08, .3), M.seat, 0, 1.0, -.72),
    Mesh(new THREE.BoxGeometry(.62, .04, .04), M.chrome, 0, 1.08, -1.08), Mesh(new THREE.BoxGeometry(.04, .5, .04), M.chrome, 0, .84, -1.05));
  g.add(Mesh(new THREE.CylinderGeometry(.56, .56, .8, 18, 1, true, 0, Math.PI), art, 0, 1.3, .48, 0, 0, Math.PI / 2));
  g.add(Mesh(new THREE.PlaneGeometry(.9, .42), art, 0, .74, .73));
  place(g, x, z, ry, 1.25, 2.35, 1.9, 'c-veh', .35, 'rickshaw', M.seat);
}
function cng(M, x, z, ry, dyn = true) {
  // a Bajaj three-wheeler: green tub with a pointed nose, the rear seat in a steel cage, a canvas hood over all
  const X = vx(), g = new THREE.Group(), R = seeded(Math.round(x * 97 + z * 131 + 3));
  const tub = [[-1.4, .26], [-1.5, .52], [-1.45, .86], [-1.25, 1.0], [-.9, 1.03], [1.12, 1.0], [1.2, .8], [1.18, .26], ...arch(.7, .3, .34, .26), ...arch(-1.25, .28, .32, .26)];
  g.add(Mesh(sideBody(tub, 1.3, .05), M.cngG, 0, 0, 0));
  g.add(Mesh(new THREE.CylinderGeometry(.9, .9, 2.3, 18, 1, true, Math.PI - .82, 1.64), X.hood, 0, .95, .02, Math.PI / 2, 0, 0)); // hood, crown at 1.85
  for (const sd of [1, -1]) {
    g.add(Mesh(new THREE.PlaneGeometry(1.5, .56), M.cage, .655 * sd, 1.28, .35, 0, sd * Math.PI / 2));
    box_(g, .04, .62, .04, M.chrome, .64 * sd, 1.3, -.42); box_(g, .04, .62, .04, M.chrome, .64 * sd, 1.3, 1.1); // hood poles
    box_(g, .03, .03, .3, X.trim, .7 * sd, 1.22, -1.02, 0, sd * .5); box_(g, .05, .1, .13, X.trim, .82 * sd, 1.26, -1.14); // mirror
    box_(g, .1, .07, .04, X.amber, .4 * sd, .92, -1.47, 0, sd * .25);
    box_(g, .14, .1, .04, X.tail, .5 * sd, .78, 1.2);
  }
  g.add(Mesh(new THREE.CylinderGeometry(.1, .1, .07, 16), X.lamp, 0, .78, -1.5, Math.PI / 2, 0, 0)); // the one headlamp
  g.add(Mesh(new THREE.TorusGeometry(.105, .015, 6, 16), M.chrome, 0, .78, -1.535));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.15, .52), M.glass, 0, 1.3, -1.06, .15, Math.PI), 2));
  g.add(Mesh(new THREE.PlaneGeometry(1.25, .56), M.cage, 0, 1.28, 1.13));
  g.add(Mesh(new THREE.PlaneGeometry(.4, .15), plateMat(R, 'থ'), 0, .55, 1.205));
  box_(g, 1.2, .05, .05, M.chrome, 0, .98, 1.18); box_(g, 1.1, .08, .08, X.trim, 0, .3, 1.2);
  wheel(g, M, .28, .14, 0, .28, -1.25); wheel(g, M, .28, .14, -.6, .28, .7); wheel(g, M, .28, .14, .6, .28, .7);
  place(g, x, z, ry, 1.45, 2.95, 1.9, 'c-veh', dyn ? .6 : 0, 'cng', M.cngG);
}
function busV(M, R, x, z, ry, dyn = true) {
  const X = vx(), g = new THREE.Group(), k = Math.floor(R() * 3);
  g.add(Mesh(boxGeo(2.5, 2.6, 9.5), M.busBody[k], 0, 1.75, 0), Mesh(boxGeo(2.42, .12, 9.2), M.cngDark, 0, 3.1, 0),
    Mesh(new THREE.PlaneGeometry(9.4, 2.5), M.busSide[k], 1.256, 1.75, 0, 0, Math.PI / 2), Mesh(new THREE.PlaneGeometry(9.4, 2.5), M.busSide[k], -1.256, 1.75, 0, 0, -Math.PI / 2),
    glassy(Mesh(new THREE.PlaneGeometry(2.3, 1.2), M.glass, 0, 2.2, -4.76, 0, Math.PI), 2), Mesh(new THREE.PlaneGeometry(1.6, .35), M.busFront, 0, 2.95, -4.77, 0, Math.PI),
    glassy(Mesh(new THREE.PlaneGeometry(2.3, .9), M.glass, 0, 2.3, 4.76), 1));
  // a clear pane over every window painted on the sides
  for (let px = 40; px < 1024 - 60; px += 86) { const u = (px + 35) / 1024 * 9.4 - 4.7; for (const sd of [1, -1]) g.add(glassy(Mesh(new THREE.PlaneGeometry(.64, .9), M.glass, 1.264 * sd, 2.25, -u * sd, 0, sd * Math.PI / 2, 0), 1, true)); }
  // bumpers, lamps, mirrors on long stalks, wipers, a roof rail and the back ladder
  for (const sd of [1, -1]) {
    box_(g, .38, .2, .07, X.lamp, .8 * sd, .78, -4.77); box_(g, .16, .12, .06, X.amber, 1.08 * sd, .8, -4.77);
    box_(g, .22, .34, .06, X.tail, 1.0 * sd, .95, 4.77); box_(g, .2, .1, .06, X.amber, 1.0 * sd, 1.2, 4.77);
    box_(g, .04, .04, .55, X.trim, 1.38 * sd, 2.55, -4.9, 0, sd * .6); box_(g, .07, .5, .22, X.trim, 1.55 * sd, 2.25, -5.1);
    box_(g, .7, .02, .03, X.trim, .55 * sd, 1.62, -4.8, 0, 0, sd * .35);
    box_(g, .05, .06, 8.6, M.chrome, 1.0 * sd, 3.24, 0);
    for (const wz of [-3.2, 3.1]) g.add(Mesh(new THREE.CylinderGeometry(.66, .66, .03, 18, 1, false, 0, Math.PI), X.under, 1.262 * sd, .55, wz, 0, 0, Math.PI / 2));
  }
  box_(g, 2.56, .3, .22, X.trim, 0, .45, -4.82); box_(g, 2.56, .3, .22, X.trim, 0, .45, 4.82);
  box_(g, 1.1, .3, .05, X.trim, 0, 1.0, -4.78);
  for (let i = 0; i < 6; i++) box_(g, .5, .03, .03, M.chrome, .7, .6 + i * .35, 4.8);
  box_(g, .03, 2.0, .03, M.chrome, .47, 1.45, 4.8); box_(g, .03, 2.0, .03, M.chrome, .93, 1.45, 4.8);
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ব'), 0, .78, -4.79, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ব'), -.4, .78, 4.79));
  for (const [wx, wz] of [[-1.18, -3.2], [1.18, -3.2], [-1.18, 3.1], [1.18, 3.1]]) wheel(g, M, .5, .3, wx, .5, wz);
  place(g, x, z, ry, 2.6, 9.7, 3.2, 'c-veh', dyn ? 3 : 0, 'bus', M.busBody[k]);
}
function truck(M, R, x, z, ry) {
  // a painted Bangladeshi Tata: a rounded cab, a wooden high-sided bed, art on every face
  const X = vx(), g = new THREE.Group(), art = pickR(R, M.arts);
  const cab = [[-3.5, .55], [-3.62, .75], [-3.62, 1.45], [-3.5, 1.62], [-3.42, 2.45], [-3.25, 2.62], [-1.7, 2.62], [-1.7, .55], ...arch(-2.6, .48, .56, .55)];
  g.add(Mesh(sideBody(cab, 2.2, .07), M.truckCab, 0, 0, 0));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.86, .72), M.glass, 0, 2.04, -3.47, .1, Math.PI), 2));
  for (const sd of [1, -1]) g.add(glassy(Mesh(new THREE.PlaneGeometry(.8, .55), M.glass, 1.105 * sd, 2.05, -2.55, 0, sd * Math.PI / 2), 1));
  g.add(Mesh(new THREE.PlaneGeometry(1.9, .3), art, 0, 2.5, -3.36, -.1, Math.PI));
  box_(g, 1.5, .5, .06, X.trim, 0, 1.15, -3.64);
  for (let i = 0; i < 4; i++) box_(g, 1.4, .03, .02, M.chrome, 0, .97 + i * .12, -3.68);
  box_(g, 2.36, .26, .26, X.trim, 0, .62, -3.68);
  for (const sd of [1, -1]) {
    g.add(Mesh(new THREE.CylinderGeometry(.13, .13, .08, 16), X.lamp, .82 * sd, 1.15, -3.65, Math.PI / 2, 0, 0));
    box_(g, .14, .08, .05, X.amber, .98 * sd, 1.45, -3.62);
    box_(g, .05, .05, .6, X.trim, 1.3 * sd, 2.1, -3.2, 0, sd * .5); box_(g, .07, .55, .2, X.trim, 1.5 * sd, 1.95, -3.48);
    box_(g, .24, .14, .05, X.tail, .95 * sd, .9, 3.24);
    box_(g, .45, .5, .02, X.under, 1.0 * sd, .55, 2.75); // mud flaps
  }
  g.add(Mesh(new THREE.CylinderGeometry(.24, .24, .9, 14), X.hub, 1.0, .72, -.9, Math.PI / 2, 0, 0)); // fuel tank
  g.add(Mesh(boxGeo(2.35, .25, 4.8), M.truckBed, 0, .95, .8), Mesh(boxGeo(2.35, 1.3, .1), M.truckBed, 0, 1.7, 3.15),
    Mesh(new THREE.PlaneGeometry(4.8, 1.3), art, 1.18, 1.7, .8, 0, Math.PI / 2), Mesh(new THREE.PlaneGeometry(4.8, 1.3), art, -1.18, 1.7, .8, 0, -Math.PI / 2),
    Mesh(boxGeo(2.1, .9, 3.6), M.tarps[0], 0, 1.55, .8), Mesh(boxGeo(1.9, .5, 1.4), M.truckBed, 0, .55, .8));
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ট'), 0, .62, -3.82, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'ট'), 0, .62, 3.21));
  for (const [wx, wz] of [[-1.05, -2.6], [1.05, -2.6], [-1.05, 2.1], [1.05, 2.1], [-.72, 2.1], [.72, 2.1]]) wheel(g, M, .48, .3, wx, .48, wz);
  place(g, x, z, ry, 2.45, 7.3, 2.7, 'c-veh', 2, 'truck', M.truckCab);
}
function car(M, x, z, ry, dyn = true) {
  // a saloon in the shape of the Toyotas that fill Dhaka: a body cut from its side outline, a narrower glasshouse on top
  const X = vx(), g = new THREE.Group(), R = seeded(Math.round(x * 97 + z * 131 + 7));
  const paints = M.carPaints || [M.car], paint = paints[Math.floor(R() * paints.length)];
  const lower = [[-2.16, .3], [-2.25, .46], [-2.22, .66], [-2.06, .8], [-1.0, .93], [1.4, .96], [2.12, .9], [2.24, .7], [2.21, .45], [2.12, .3], ...arch(1.35, .34, .43, .3), ...arch(-1.35, .34, .43, .3)];
  g.add(Mesh(sideBody(lower, 1.76, .05), paint, 0, 0, 0));
  g.add(Mesh(sideBody([[-1.04, .9], [-.42, 1.37], [.72, 1.4], [1.42, .94]], 1.5, .04), paint, 0, 0, 0));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.34, .64), M.glass, 0, 1.165, -.745, .955, Math.PI), 2));
  g.add(glassy(Mesh(new THREE.PlaneGeometry(1.28, .7), M.glass, 0, 1.19, 1.075, -1.03, 0), 1));
  for (const sd of [1, -1]) {
    g.add(glassy(Mesh(new THREE.PlaneGeometry(.7, .3), M.glass, .758 * sd, 1.14, -.2, 0, sd * Math.PI / 2), 1));
    g.add(glassy(Mesh(new THREE.PlaneGeometry(.66, .26), M.glass, .758 * sd, 1.11, .6, 0, sd * Math.PI / 2), 1));
    box_(g, .38, .12, .08, X.lamp, .6 * sd, .7, -2.17, 0, sd * .15); box_(g, .12, .06, .04, X.amber, .84 * sd, .58, -2.16);
    box_(g, .36, .12, .06, X.tail, .64 * sd, .78, 2.21, 0, -sd * .12);
    box_(g, .04, .08, .14, X.trim, .88 * sd, 1.0, -.86); box_(g, .07, .11, .16, paint, .96 * sd, 1.02, -.88);
    for (const sz of [-.62, .2, 1.0]) box_(g, .012, .5, .012, X.trim, .882 * sd, .66, sz);
    for (const hz of [-.35, .45]) box_(g, .02, .03, .13, M.chrome, .89 * sd, .86, hz);
    box_(g, .5, .015, .02, X.trim, .3 * sd, .95, -1.0, 0, sd * .12);
  }
  box_(g, 1.86, .2, .2, X.trim, 0, .42, -2.21); box_(g, 1.86, .2, .2, X.trim, 0, .45, 2.21); box_(g, .9, .13, .05, X.trim, 0, .63, -2.22);
  g.add(Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, pickR(R, ['গ', 'ঘ', 'খ', 'চ'])), 0, .42, -2.315, 0, Math.PI), Mesh(new THREE.PlaneGeometry(.44, .15), plateMat(R, 'গ'), 0, .62, 2.3));
  for (const [wx, wz] of [[-.8, -1.35], [.8, -1.35], [-.8, 1.35], [.8, 1.35]]) wheel(g, M, .33, .22, wx, .33, wz);
  place(g, x, z, ry, 1.8, 4.5, 1.45, 'c-veh', dyn ? 1 : 0, 'car', paint);
}
function handcart(M, R, x, z, ry) {
  const g = new THREE.Group();
  g.add(Mesh(boxGeo(1.2, .08, 2.4), M.wood, 0, .7, 0), Mesh(new THREE.BoxGeometry(.05, .05, 1.0), M.wood, -.4, .6, -1.6, .3), Mesh(new THREE.BoxGeometry(.05, .05, 1.0), M.wood, .4, .6, -1.6, .3));
  wheel(g, M, .38, .06, -.66, .38, .2); wheel(g, M, .38, .06, .66, .38, .2);
  for (let i = 0; i < 5; i++) g.add(Mesh(boxGeo(.5, .32, .7), M.chatai, rand(-.3, .3), .92 + (i > 2 ? .3 : 0), -.8 + (i % 3) * .75));
  place(g, x, z, ry, 1.3, 2.6, 1.3, 'wall');
}
function drums(M, R, x, z, n = 3) {
  for (let i = 0; i < n; i++) { const dx = (i % 2) * .65 - .3, dz = Math.floor(i / 2) * .65 - .3; put(new THREE.CylinderGeometry(.3, .3, .9, 14), R() < .7 ? M.drum : M.drumBlack, x + dx, .45, z + dz); }
  solid(x, z, 1.4, 1.4, .9, 0, 'c-drum');
}
function bricks(M, x, z, w = 1.8, d = .9, h = 1.0) { box(x, z, w, d, h, M.brick); }
function garbage(M, R, x, z) {
  put(new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.garbage, x, 0, z);
  for (let i = 0; i < 14; i++) put(new THREE.BoxGeometry(rand(.1, .35), rand(.05, .2), rand(.1, .35)), pickR(R, M.junk), x + rand(-.8, .8), rand(.4, .9), z + rand(-.8, .8), rand(0, 3), rand(0, 3), 0);
  solid(x, z, 1.8, 1.8, .85, 0, 'wall');
}
function pole(M, R, x, z, tf) {
  put(new THREE.CylinderGeometry(.11, .16, 9, 8), M.pole, x, 4.5, z);
  put(new THREE.BoxGeometry(1.7, .1, .1), M.pole, x, 8.5, z); put(new THREE.BoxGeometry(1.2, .1, .1), M.pole, x, 7.6, z);
  if (tf) { put(boxGeo(.7, 1.0, .6), M.concrete, x, 6.2, z + .45); put(new THREE.CylinderGeometry(.08, .08, .3, 8), M.chrome, x, 6.85, z + .45); }
  solid(x, z, .36, .36, 9, 0, 'c-pole');
  return V(x, 8.4, z);
}
function wireBundle(a, b, R, n = 8) {
  for (let i = 0; i < n; i++) wire(V(a.x + rand(-.8, .8), a.y + rand(-1, .15), a.z + rand(-.15, .15)), V(b.x + rand(-.8, .8), b.y + rand(-1, .15), b.z + rand(-.15, .15)), rand(.25, 1.4), 12);
}
function clothesLine(M, R, a, b) {
  wire(a, b, .18, 8);
  const L = a.distanceTo(b), n = Math.floor(L / 1.1);
  for (let i = 0; i < n; i++) {
    if (R() < .3) continue;
    const t = (i + .5) / n, p = a.clone().lerp(b, t); p.y -= .18 * 4 * t * (1 - t);
    const w = rand(.45, .9), h = rand(.4, .75), u = b.clone().sub(a).setY(0).normalize();
    addCloth(pickR(R, M.cloths), V(p.x, p.y - .02, p.z), u, w, h, 3, 3);
  }
}
function skyline(M, R, rMin, rMax, n, skip) {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = rMin + R() * (rMax - rMin), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (skip && skip(x, z)) continue;
    const w = 8 + R() * 14, d = 8 + R() * 14, h = 14 + R() * 40;
    put(boxGeo(w, h, d), pickR(R, M.facades), x, h / 2, z);
    if (R() < .4) put(new THREE.CylinderGeometry(.9, .9, 1.4, 10), M.tank, x + rand(-w / 3, w / 3), h + .7, z + rand(-d / 3, d / 3));
  }
}
// both halves of a point-symmetric map: f(s) is called with s = 1 and s = -1; multiply coordinates by s
const sym = f => { f(1); f(-1); };

export { arch, bnNum, box_, bricks, busV, car, clothesLine, cng, drums, garbage, handcart, plateMat, pole, rickshaw, sideBody, skyline, sym, truck, vx, wheel, wireBundle };
