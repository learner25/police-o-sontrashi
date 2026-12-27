// Vehicle models built from primitives: the police pickup (with a right-hand-drive cockpit
// for first person), the suspect's microbus, and merged geometries for rickshaws, CNG
// auto-rickshaws, fruit carts, crates, market stalls and tea benches.
// Every model faces +Z with its origin on the ground at the centre.
import * as THREE from 'three-r187/webgpu';
import { Bucket, box, C } from './city.js';

const phys = o => new THREE.MeshPhysicalNodeMaterial(o);
const stdm = o => new THREE.MeshStandardNodeMaterial(o);

function part(geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function wheel(parent, x, y, z, r, w, tireMat, rimMat, front) {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z); parent.add(pivot);
  const spin = new THREE.Group(); pivot.add(spin);
  const tire = new THREE.CylinderGeometry(r, r, w, 20); tire.rotateZ(Math.PI / 2);
  part(tire, tireMat, 0, 0, 0, spin);
  const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 10); rim.rotateZ(Math.PI / 2);
  part(rim, rimMat, 0, 0, 0, spin);
  const spoke = B(w + 0.04, r * 1.1, 0.07);
  part(spoke, rimMat, 0, 0, 0, spin); part(spoke, rimMat, 0, 0, 0, spin, Math.PI / 2);
  return { pivot, spin, front, r };
}

// ───────── police pickup ─────────
export function buildPolice(T) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = phys({ color: 0x14275a, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const whitePaint = phys({ color: 0xeeeeea, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 });
  const black = stdm({ color: 0x151515, roughness: 0.7 });
  const chrome = stdm({ color: 0xcfd3d6, metalness: 1, roughness: 0.22 });
  const glass = phys({ color: 0x0b1116, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1 });
  const tire = stdm({ color: 0x151414, roughness: 0.92 });
  const rim = stdm({ color: 0x8b9095, metalness: 0.9, roughness: 0.3 });
  const decal = stdm({ map: T.policeDecal, roughness: 0.4, metalness: 0.2 });
  const head = stdm({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 3 });
  const tail = stdm({ color: 0x440000, emissive: 0xff1a10, emissiveIntensity: 1.5 });
  const red = stdm({ color: 0x300000, emissive: 0xff1010, emissiveIntensity: 0.2 });
  const blue = stdm({ color: 0x000830, emissive: 0x1040ff, emissiveIntensity: 0.2 });
  const interior = stdm({ color: 0x24221f, roughness: 0.8 });

  part(B(1.86, 0.55, 5.2), paint, 0, 0.62, 0, body);              // lower body
  part(B(1.84, 0.42, 1.7), paint, 0, 1.1, 1.72, body);            // hood
  part(B(1.88, 0.12, 5.22), whitePaint, 0, 0.78, 0, body);        // white side stripe
  part(B(1.9, 0.08, 5.24), black, 0, 0.36, 0, body);              // sills / bumpers line
  // cab: separate panels so it reads from inside and out
  part(B(1.78, 0.08, 1.6), paint, 0, 2.0, -0.05, body);           // roof
  for (const sx of [-1, 1]) {
    part(B(0.07, 0.75, 0.09), paint, sx * 0.86, 1.6, 0.78, body, -0.5);  // A pillar
    part(B(0.07, 0.75, 0.12), paint, sx * 0.86, 1.6, -0.82, body);       // C pillar
    part(B(0.06, 0.34, 1.62), paint, sx * 0.9, 1.06, -0.03, body);       // door lower
    if (sx < 0) part(B(0.02, 0.62, 1.5), glass, sx * 0.88, 1.58, -0.05, body); // side glass (the passenger's window is wound down)
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.44), decal); d.position.set(sx * 0.945, 0.62, 0.2); d.rotation.y = sx * Math.PI / 2; body.add(d);
  }
  part(B(1.72, 0.7, 0.03), glass, 0, 1.6, 0.98, body, -0.5);       // windscreen
  part(B(1.72, 0.55, 0.05), glass, 0, 1.6, -0.86, body);           // rear glass
  part(B(1.78, 0.06, 0.1), paint, 0, 1.25, 1.12, body);            // scuttle
  // pickup bed
  for (const sx of [-1, 1]) part(B(0.08, 0.5, 2.0), paint, sx * 0.89, 1.12, -1.6, body);
  part(B(1.86, 0.5, 0.08), paint, 0, 1.12, -2.56, body);
  part(B(1.7, 0.05, 1.9), black, 0, 0.9, -1.6, body);
  for (const sx of [-1, 1]) part(B(0.05, 0.05, 1.9), chrome, sx * 0.82, 1.55, -1.6, body); // roll bars
  part(B(1.7, 0.05, 0.05), chrome, 0, 1.55, -0.7, body);
  // bull bar, lights
  part(B(1.6, 0.08, 0.08), chrome, 0, 0.95, 2.72, body); part(B(1.6, 0.08, 0.08), chrome, 0, 0.6, 2.75, body);
  for (const sx of [-1, 1]) part(B(0.08, 0.6, 0.08), chrome, sx * 0.55, 0.78, 2.7, body);
  for (const sx of [-1, 1]) { part(B(0.42, 0.16, 0.05), head, sx * 0.62, 0.98, 2.6, body); part(B(0.16, 0.36, 0.05), tail, sx * 0.84, 1.05, -2.62, body); }
  part(B(1.5, 0.22, 0.06), black, 0, 0.98, 2.6, body); // grille
  // light bar
  part(B(1.3, 0.08, 0.3), black, 0, 2.08, 0.1, body);
  const lr = part(B(0.6, 0.14, 0.26), red, -0.32, 2.18, 0.1, body), lb = part(B(0.6, 0.14, 0.26), blue, 0.32, 2.18, 0.1, body);
  void lr; void lb;
  // wheels (track 1.6, wheelbase 3.0)
  const wheels = [];
  for (const [x, z, f] of [[-0.82, 1.35, true], [0.82, 1.35, true], [-0.82, -1.65, false], [0.82, -1.65, false]]) wheels.push(wheel(root, x, 0.38, z, 0.38, 0.28, tire, rim, f));

  // cockpit (right-hand drive: driver sits on the -X side)
  const cockpit = new THREE.Group(); body.add(cockpit);
  part(B(1.7, 0.28, 0.45), interior, 0, 1.2, 0.72, cockpit);       // dashboard
  part(B(1.7, 0.08, 0.3), interior, 0, 1.36, 0.82, cockpit, -0.3);
  const gauge = stdm({ color: 0x0a0a0a, emissive: 0x6fd1ff, emissiveIntensity: 0.6 });
  part(B(0.36, 0.12, 0.02), gauge, -0.42, 1.31, 0.52, cockpit, -0.4);
  part(B(0.3, 0.12, 0.04), stdm({ color: 0x111111, emissive: 0x30ff70, emissiveIntensity: 0.4 }), 0.05, 1.22, 0.5, cockpit); // radio
  const wheelGrp = new THREE.Group(); wheelGrp.position.set(-0.42, 1.28, 0.42); wheelGrp.rotation.x = -0.45; cockpit.add(wheelGrp);
  const swG = new THREE.TorusGeometry(0.19, 0.022, 8, 28);
  part(swG, black, 0, 0, 0, wheelGrp);
  part(B(0.36, 0.03, 0.02), black, 0, 0, 0, wheelGrp); part(B(0.03, 0.18, 0.02), black, 0, -0.09, 0, wheelGrp);
  // seats, mirror and a string of prayer beads swinging from the mirror
  for (const sx of [-1, 1]) { part(B(0.55, 0.12, 0.55), interior, sx * 0.42, 0.95, -0.25, cockpit); part(B(0.55, 0.7, 0.12), interior, sx * 0.42, 1.35, -0.55, cockpit, 0.15); }
  part(B(0.25, 0.08, 0.03), black, -0.05, 1.86, 0.78, cockpit);
  const beads = new THREE.Group(); beads.position.set(-0.05, 1.8, 0.77); cockpit.add(beads);
  const beadMat = stdm({ color: 0x2f7a4e, roughness: 0.3 });
  const bg = new THREE.SphereGeometry(0.012, 6, 5);
  for (let i = 0; i < 14; i++) { const a = (i / 13) * Math.PI; part(bg, beadMat, Math.cos(a) * 0.035, -0.02 - Math.sin(a) * 0.16, 0, beads); }
  part(new THREE.ConeGeometry(0.018, 0.05, 6), stdm({ color: 0xc9a227, metalness: 1, roughness: 0.3 }), 0, -0.2, 0, beads, Math.PI);

  // the crew: a constable at the wheel (right-hand drive) and the officer riding shotgun, who is you
  const driver = new Person(body, { shirt: 0x5b6f87, pants: 0x1f2b45, skin: 0x8a5a3c, cap: 0x1f2b45, moustache: true }, new THREE.Vector3(-0.42, 1.04, -0.3));
  const shooter = new Person(body, { shirt: 0x5b6f87, pants: 0x1f2b45, skin: 0x7a4e33, cap: 0x1f2b45, gun: true }, new THREE.Vector3(0.42, 1.04, -0.3));
  return { root, body, wheels, red, blue, cockpit, steering: wheelGrp, beads, driver, shooter, eye: new THREE.Vector3(0.42, 1.6, -0.16), mats: { paint, glass }, panes: body.children.filter(m => m.material === glass) };
}

// ───────── police motorbike ─────────
// A generic police patrol motorbike: one constable rides, you sit behind him and shoot.
export function buildBike(T) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = phys({ color: 0x14275a, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const whitePaint = phys({ color: 0xeeeeea, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 });
  const black = stdm({ color: 0x151515, roughness: 0.7 });
  const metal = stdm({ color: 0x5c5f63, metalness: 0.8, roughness: 0.4 });
  const chrome = stdm({ color: 0xcfd3d6, metalness: 1, roughness: 0.22 });
  const glass = phys({ color: 0x0b1116, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1 });
  const tire = stdm({ color: 0x151414, roughness: 0.92 });
  const rim = stdm({ color: 0x8b9095, metalness: 0.9, roughness: 0.3 });
  const decal = stdm({ map: T.policeDecal, roughness: 0.4, metalness: 0.2 });
  const head = stdm({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 3 });
  const tail = stdm({ color: 0x440000, emissive: 0xff1a10, emissiveIntensity: 1.5 });
  const red = stdm({ color: 0x300000, emissive: 0xff1010, emissiveIntensity: 0.2 });
  const blue = stdm({ color: 0x000830, emissive: 0x1040ff, emissiveIntensity: 0.2 });

  // wheels ride inside the body so they lean with the bike
  const wheels = [wheel(body, 0, 0.31, 0.72, 0.31, 0.13, tire, rim, true), wheel(body, 0, 0.31, -0.72, 0.31, 0.15, tire, rim, false)];
  part(B(0.32, 0.32, 0.42), metal, 0, 0.5, 0.02, body);                 // engine
  part(B(0.24, 0.16, 0.3), black, 0, 0.3, 0.05, body);                  // sump
  part(B(0.07, 0.07, 0.62), black, 0, 0.78, 0.33, body, -0.75);         // down tube
  part(B(0.34, 0.24, 0.52), paint, 0, 0.98, 0.2, body);                 // tank
  part(B(0.35, 0.06, 0.53), whitePaint, 0, 1.0, 0.2, body);             // tank stripe
  part(B(0.34, 0.22, 0.38), whitePaint, 0, 0.8, -0.3, body);            // side covers
  part(B(0.3, 0.09, 0.95), black, 0, 0.94, -0.32, body);                // long seat for two
  part(B(0.22, 0.06, 0.5), paint, 0, 0.84, -0.86, body, 0.25);          // rear fender
  for (const sx of [-1, 1]) {
    part(B(0.05, 0.05, 0.7), black, sx * 0.1, 0.36, -0.38, body);       // swing arm
    part(B(0.04, 0.42, 0.04), chrome, sx * 0.13, 0.62, -0.66, body, 0.3); // rear shocks
    part(B(0.16, 0.03, 0.06), black, sx * 0.17, 0.42, 0.0, body);       // rider's pegs
    part(B(0.16, 0.03, 0.06), black, sx * 0.19, 0.48, -0.42, body);     // pillion pegs
    part(B(0.03, 0.03, 0.3), chrome, sx * 0.2, 1.0, -0.72, body);       // grab rails
  }
  part(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 10), chrome, -0.2, 0.42, -0.42, body, Math.PI / 2); // exhaust
  // top box with POLICE panels and the strobes
  part(B(0.44, 0.32, 0.38), whitePaint, 0, 1.15, -0.95, body);
  for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.11), decal); d.position.set(sx * 0.222, 1.15, -0.95); d.rotation.y = sx * Math.PI / 2; body.add(d); }
  part(B(0.14, 0.07, 0.12), red, -0.13, 1.35, -0.95, body); part(B(0.14, 0.07, 0.12), blue, 0.13, 1.35, -0.95, body);
  part(B(0.16, 0.06, 0.04), tail, 0, 1.0, -1.15, body);
  part(B(0.14, 0.04, 0.42), paint, 0, 0.66, 0.74, body);                // front fender

  // the steering head: handlebar, fork, headlight and a small screen turn together
  const steering = new THREE.Group(); steering.position.set(0, 1.12, 0.52); body.add(steering);
  part(B(0.72, 0.035, 0.035), chrome, 0, 0.12, -0.05, steering);
  for (const sx of [-1, 1]) {
    part(B(0.12, 0.05, 0.05), black, sx * 0.33, 0.12, -0.06, steering);
    part(B(0.04, 0.14, 0.04), chrome, sx * 0.08, 0.05, -0.04, steering);
    part(B(0.045, 0.78, 0.045), chrome, sx * 0.09, -0.42, 0.11, steering, -0.3); // fork legs
    part(B(0.015, 0.2, 0.015), black, sx * 0.27, 0.22, -0.05, steering);         // mirror stalks
    part(B(0.09, 0.06, 0.02), black, sx * 0.29, 0.33, -0.05, steering);
  }
  part(B(0.24, 0.2, 0.16), paint, 0, 0.0, 0.14, steering);              // headlight cowl
  part(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 14), head, 0, 0.0, 0.23, steering, Math.PI / 2);
  part(B(0.09, 0.05, 0.05), red, -0.17, -0.05, 0.18, steering); part(B(0.09, 0.05, 0.05), blue, 0.17, -0.05, 0.18, steering);
  const screen = part(B(0.4, 0.32, 0.015), glass, 0, 0.26, 0.17, steering, -0.4);
  const cockpit = new THREE.Group(); steering.add(cockpit);
  part(B(0.13, 0.08, 0.03), stdm({ color: 0x0a0a0a, emissive: 0x6fd1ff, emissiveIntensity: 0.6 }), 0, 0.2, 0.02, cockpit, -0.5); // speedo
  // a little string of prayer beads tied to the handlebar
  const beads = new THREE.Group(); beads.position.set(0.06, 0.1, -0.06); steering.add(beads);
  const beadMat = stdm({ color: 0x2f7a4e, roughness: 0.3 }), bg = new THREE.SphereGeometry(0.011, 6, 5);
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; part(bg, beadMat, Math.cos(a) * 0.025, -0.015 - Math.sin(a) * 0.1, 0, beads); }

  // the crew: the constable rides, you sit behind him with the pistol
  const driver = new Person(body, { shirt: 0x5b6f87, pants: 0x1f2b45, skin: 0x8a5a3c, helmet: 0xf2f2f2, moustache: true, astride: true }, new THREE.Vector3(0, 1.03, -0.04));
  const shooter = new Person(body, { shirt: 0x5b6f87, pants: 0x1f2b45, skin: 0x7a4e33, helmet: 0x1f3a78, gun: true, astride: true }, new THREE.Vector3(0, 1.08, -0.52));
  return { root, body, wheels, red, blue, cockpit, steering, beads, driver, shooter, bike: true, grip: [0.33, 0.12, -0.06],
    eye: new THREE.Vector3(0.2, 1.75, -0.44), lights: [[-0.13, 1.5, -0.95], [0.13, 1.5, -0.95]], mats: { paint, glass }, panes: [screen] };
}

// ───────── suspect microbus ─────────
export function buildSuspect() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = phys({ color: 0x6b1420, metalness: 0.35, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const trim = stdm({ color: 0x1a1a1a, roughness: 0.6 });
  const glass = phys({ color: 0x0a0d10, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.4 });
  const interior = stdm({ color: 0x2a2420, roughness: 0.85 });
  const tire = stdm({ color: 0x151414, roughness: 0.92 }), rim = stdm({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.35 });
  const head = stdm({ color: 0xffffff, emissive: 0xfff3d0, emissiveIntensity: 2.5 }), tail = stdm({ color: 0x330000, emissive: 0xff1a10, emissiveIntensity: 1.2 });
  part(B(1.8, 0.82, 3.9), paint, 0, 0.92, -0.3, body);            // lower body
  part(B(1.8, 0.85, 0.9), paint, 0, 0.92, 2.0, body);              // nose
  part(B(1.8, 0.1, 3.95), paint, 0, 2.05, -0.3, body);             // roof
  for (const sx of [-1, 1]) {
    part(B(0.07, 0.8, 0.1), paint, sx * 0.87, 1.66, 1.5, body, -0.5);   // A pillar
    for (const z of [0.3, -1.0]) part(B(0.07, 0.72, 0.12), paint, sx * 0.87, 1.66, z, body);
    part(B(0.07, 0.72, 0.16), paint, sx * 0.87, 1.66, -2.18, body);
    part(B(0.03, 0.62, 1.15), glass, sx * 0.885, 1.66, 0.92, body);     // front side window
    part(B(0.03, 0.62, 1.1), glass, sx * 0.885, 1.66, -1.6, body);      // rear side window (the middle one slides open)
  }
  part(B(1.74, 0.95, 0.04), glass, 0, 1.6, 1.62, body, -0.55);     // windscreen
  part(B(1.66, 0.62, 0.04), glass, 0, 1.66, -2.25, body);           // rear glass
  part(B(1.84, 0.2, 4.84), trim, 0, 0.46, 0.15, body);
  part(B(1.6, 0.06, 2.2), trim, 0, 2.13, -0.5, body);               // roof rack
  for (const sx of [-1, 1]) { part(B(0.36, 0.18, 0.05), head, sx * 0.6, 1.05, 2.46, body); part(B(0.14, 0.4, 0.05), tail, sx * 0.82, 1.2, -2.27, body); }
  part(B(1.2, 0.25, 0.04), trim, 0, 0.98, 2.46, body);
  // inside: dashboard, seats and a steering wheel on the right (right-hand drive)
  part(B(1.7, 0.2, 0.35), interior, 0, 1.3, 1.3, body);
  for (const [x, z] of [[-0.42, 0.75], [0.42, 0.75], [0, -0.55], [0, -1.65]]) {
    const w = x ? 0.55 : 1.6;
    part(B(w, 0.1, 0.5), interior, x, 1.08, z, body); part(B(w, 0.6, 0.1), interior, x, 1.38, z - 0.3, body, 0.12);
  }
  const steering = new THREE.Group(); steering.position.set(-0.42, 1.48, 1.12); steering.rotation.x = -0.6; body.add(steering);
  part(new THREE.TorusGeometry(0.19, 0.022, 8, 24), trim, 0, 0, 0, steering);
  part(B(0.36, 0.03, 0.02), trim, 0, 0, 0, steering);
  const wheels = [];
  for (const [x, z, f] of [[-0.8, 1.45, true], [0.8, 1.45, true], [-0.8, -1.3, false], [0.8, -1.3, false]]) wheels.push(wheel(root, x, 0.34, z, 0.34, 0.24, tire, rim, f));
  // the driver, in a checked shirt with a gamchha round his neck, and a gunman in the middle row
  const driver = new Person(body, { shirt: 0x3f6d8a, check: true, pants: 0x2a2a30, skin: 0x7c5034, hair: 0x111111, scarf: 0xb8322a }, new THREE.Vector3(-0.42, 1.12, 0.62));
  const gunman = new Person(body, { raju: true, shirt: 0xe0d3b4, pants: 0x4a3f86, skin: 0x6e472f, hair: 0x0d0d0d, gun: true, moustache: 'big' }, new THREE.Vector3(0.3, 1.12, -0.66));
  gunman.parts = body.children.slice(gunman.n0); // everything that makes up Raju, so his body can leave the microbus
  return { root, body, wheels, steering, driver, gunman, panes: body.children.filter(m => m.material === glass), mats: { glass,  paint } };
}

// ───────── people in the cars ─────────
// A seated figure: legs and hips fixed to the seat, a torso that can lean and twist from the hips,
// a head that turns, and two-bone arms placed each frame by a small IK solve (hands on a wheel,
// or one hand holding a pistol out of the window).
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const shared = new Map();
function pmat(color, rough = 0.8) {
  const k = color + ':' + rough;
  if (!shared.has(k)) shared.set(k, stdm({ color, roughness: rough }));
  return shared.get(k);
}
let checkTex = null;
function checkMat(color) {
  if (!checkTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(240,235,220,0.55)'; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 5, 64); g.fillRect(0, i, 64, 5); }
    checkTex = new THREE.CanvasTexture(c); checkTex.colorSpace = THREE.SRGBColorSpace; checkTex.wrapS = checkTex.wrapT = THREE.RepeatWrapping;
  }
  return stdm({ map: checkTex, roughness: 0.85 });
}
// woven checks for Raju's lungi and gamchhas: a base colour with bands of other colours both ways
const plaids = new Map();
function plaidMat(key, base, bands, rep = 1) {
  if (!plaids.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (const [col, at, w, a] of bands) {
      g.globalAlpha = a ?? 0.6; g.fillStyle = col;
      g.fillRect(at, 0, w, 128); g.fillRect(0, at, 128, w);
    }
    g.globalAlpha = 0.08; g.fillStyle = '#000'; for (let y = 0; y < 128; y += 2) g.fillRect(0, y, 128, 1); // weave
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    plaids.set(key, stdm({ map: t, roughness: 0.95 }));
  }
  return plaids.get(key);
}
export class Person {
  constructor(body, o, seat) {
    this.body = body; this.seat = seat.clone(); this.hip = seat.clone(); this.n0 = body.children.length;
    const skin = pmat(o.skin, 0.6), shirt = o.check ? checkMat(o.shirt) : pmat(o.shirt), pants = pmat(o.pants);
    const legs = new THREE.Group(); legs.position.copy(seat); body.add(legs); this.legs = legs;
    const R = o.raju; // Mochwala Raju from Saimon's reference: cream kurta, purple plaid lungi, gamchhas, sandals
    const lungi = R && plaidMat('lungi', '#4a3f86', [['#2a2f6a', 0, 22, 0.8], ['#7a6fc0', 30, 6], ['#1d1d3a', 52, 10, 0.7], ['#8f86d0', 80, 4], ['#2a2f6a', 96, 18, 0.8]], 3);
    const kurta = R && pmat(0xe0d3b4, 0.9);
    if (R) {
      // seated in a lungi: one wrapped tube over both thighs, hanging to the ankles, with the kurta's hem over the lap
      part(B(0.4, 0.17, 0.32), lungi, 0, 0, 0, legs);
      part(B(0.38, 0.16, 0.48), lungi, 0, 0, 0.25, legs);
      part(B(0.36, 0.44, 0.14), lungi, 0, -0.22, 0.47, legs);
      part(B(0.4, 0.04, 0.3), kurta, 0, 0.1, 0.13, legs);
      const sandal = pmat(0x6b4426, 0.7);
      for (const sx of [-1, 1]) { part(B(0.09, 0.05, 0.13), skin, sx * 0.09, -0.45, 0.52, legs); part(B(0.1, 0.02, 0.2), sandal, sx * 0.09, -0.48, 0.54, legs); part(B(0.1, 0.015, 0.03), sandal, sx * 0.09, -0.44, 0.5, legs); }
    } else part(B(0.36, 0.16, 0.3), pants, 0, 0, 0, legs);
    if (R) {} else if (o.astride) { // on a motorbike: knees out around the tank, feet back on the pegs
      const boot = pmat(0x121212, 0.5);
      for (const sx of [-1, 1]) {
        part(B(0.14, 0.14, 0.42), pants, sx * 0.17, -0.09, 0.17, legs, 0.45, sx * 0.12);
        part(B(0.12, 0.4, 0.12), pants, sx * 0.21, -0.36, 0.3, legs, -0.35);
        part(B(0.11, 0.08, 0.2), boot, sx * 0.21, -0.55, 0.3, legs);
      }
    } else for (const sx of [-1, 1]) { part(B(0.14, 0.14, 0.46), pants, sx * 0.1, 0, 0.24, legs); part(B(0.12, 0.42, 0.12), pants, sx * 0.1, -0.22, 0.46, legs); }
    const torso = new THREE.Group(); torso.position.copy(seat); body.add(torso); this.torso = torso;
    if (R) { // a stocky man in a kurta with a button placket, a gamchha round the waist and another over the left shoulder
      part(B(0.44, 0.5, 0.26), kurta, 0, 0.3, 0, torso);
      part(B(0.4, 0.16, 0.25), kurta, 0, 0.08, 0.01, torso);
      part(B(0.05, 0.3, 0.01), pmat(0xcfc09c, 0.9), 0, 0.42, 0.131, torso);
      for (let k = 0; k < 3; k++) part(B(0.018, 0.018, 0.01), pmat(0x8a7350, 0.5), 0, 0.52 - k * 0.08, 0.137, torso);
      part(B(0.16, 0.05, 0.02), kurta, 0, 0.555, 0.12, torso, -0.3); // collar
      const waist = plaidMat('gamchaW', '#7a2a2a', [['#d9c9a0', 10, 5, 0.8], ['#1f1a17', 34, 14, 0.7], ['#d9c9a0', 70, 5, 0.8], ['#2e5a3a', 96, 12, 0.6]], 2);
      part(B(0.47, 0.12, 0.3), waist, 0, 0.11, 0, torso);
      part(B(0.08, 0.14, 0.04), waist, 0.12, 0.02, 0.145, torso, 0, 0, 0.2); // the knot's tail
      const sh = plaidMat('gamchaS', '#262322', [['#5b5550', 0, 6, 0.9], ['#8a2a22', 24, 4, 0.8], ['#5b5550', 48, 6, 0.9], ['#8a2a22', 88, 4, 0.8]], 2);
      part(B(0.14, 0.04, 0.3), sh, 0.15, 0.56, 0, torso);                 // over the shoulder
      part(B(0.13, 0.34, 0.03), sh, 0.13, 0.38, 0.14, torso, 0.05, 0, 0.06); // hanging down the chest
      part(B(0.13, 0.4, 0.03), sh, 0.14, 0.35, -0.14, torso, -0.05);       // and down the back
    } else {
      part(B(0.38, 0.5, 0.22), shirt, 0, 0.3, 0, torso);
      part(B(0.3, 0.16, 0.2), shirt, 0, 0.08, 0.01, torso);
    }
    if (o.cap && !o.capBack) part(B(0.39, 0.05, 0.23), pmat(0x2a1d12, 0.5), 0, 0.08, 0, torso); // belt
    if (o.scarf) { const sc = pmat(o.scarf, 0.9); part(B(0.3, 0.07, 0.24), sc, 0, 0.53, 0, torso); part(B(0.08, 0.26, 0.03), sc, 0.06, 0.4, 0.12, torso, 0.1); }
    if (o.cap && !o.capBack) for (const sx of [-1, 1]) part(B(0.08, 0.03, 0.2), pmat(0xc9a227, 0.4), sx * 0.15, 0.55, 0, torso); // shoulder tabs
    part(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8), skin, 0, 0.58, 0, torso);
    const head = new THREE.Group(); head.position.set(0, 0.68, 0); torso.add(head); this.head = head;
    const hm = part(new THREE.SphereGeometry(0.1, 14, 10), skin, 0, 0, 0, head); hm.scale.set(0.95, 1.12, 1);
    part(B(0.03, 0.05, 0.04), skin, 0, -0.01, 0.1, head);                        // nose
    if (o.moustache === 'big') { // Raju's famous handlebar moustache
      const mm = pmat(0x0e0e0e, 0.9);
      part(B(0.15, 0.045, 0.035), mm, 0, -0.048, 0.098, head);
      for (const sx of [1, -1]) { part(B(0.065, 0.038, 0.032), mm, sx * 0.085, -0.04, 0.086, head, 0, 0, sx * 0.55); part(B(0.03, 0.05, 0.026), mm, sx * 0.112, -0.012, 0.07, head); }
    } else if (o.moustache) part(B(0.08, 0.02, 0.02), pmat(0x141414), 0, -0.045, 0.095, head);
    if (o.hair) { const h = part(new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, 1.4), pmat(o.hair, 0.9), 0, 0.02, -0.01, head); h.scale.set(1, 1.08, 1.04); }
    if (o.helmet) { // open-face helmet with a visor
      const hm2 = part(new THREE.SphereGeometry(0.128, 14, 10, 0, Math.PI * 2, 0, 1.75), pmat(o.helmet, 0.3), 0, 0.02, -0.01, head); hm2.scale.set(1, 1.05, 1.08);
      part(B(0.2, 0.02, 0.09), pmat(0x0d0d0d, 0.2), 0, 0.08, 0.12, head, 0.35);
      part(B(0.26, 0.02, 0.03), pmat(0xc9a227, 0.4), 0, 0.04, 0.12, head);
    } else if (o.cap) {
      const cm = pmat(o.cap, 0.7);
      part(new THREE.CylinderGeometry(0.112, 0.106, 0.09, 14), cm, 0, 0.09, 0, head);
      part(B(0.18, 0.015, 0.1), pmat(0x0d0d0d, 0.4), 0, 0.055, o.capBack ? -0.13 : 0.12, head, o.capBack ? -0.25 : 0.25);
      if (!o.capBack) part(B(0.05, 0.04, 0.01), pmat(0xc9a227, 0.3), 0, 0.1, 0.11, head); // badge
    }
    // arms: shoulder → elbow → hand, each segment a group whose mesh runs along +Z
    this.arms = [];
    const sleeve = R ? kurta : shirt;
    for (const side of [1, -1]) {
      const up = new THREE.Group(), lo = new THREE.Group(); body.add(up); body.add(lo);
      part(new THREE.CylinderGeometry(R ? 0.06 : 0.05, R ? 0.055 : 0.045, 0.3, 8), sleeve, 0, 0, 0.15, up, Math.PI / 2);
      if (R) { // sleeves rolled up past the elbow: bare forearms with a thick fold of cloth
        part(new THREE.CylinderGeometry(0.046, 0.038, 0.28, 8), skin, 0, 0, 0.14, lo, Math.PI / 2);
        part(new THREE.CylinderGeometry(0.062, 0.062, 0.06, 8), kurta, 0, 0, 0.02, lo, Math.PI / 2);
      } else part(new THREE.CylinderGeometry(0.042, 0.036, 0.28, 8), sleeve, 0, 0, 0.14, lo, Math.PI / 2);
      part(new THREE.SphereGeometry(0.045, 8, 6), skin, 0, 0, 0.3, lo);
      let gun = null;
      if (o.gun) { gun = new THREE.Group(); gun.position.set(0, 0.03, 0.32); lo.add(gun); const gm = pmat(0x161616, 0.4); part(B(0.035, 0.06, 0.18), gm, 0, 0.02, 0.05, gun); part(B(0.03, 0.1, 0.05), gm, 0, -0.04, -0.02, gun); }
      this.arms.push({ side, up, lo, gun, a: 0.3, b: 0.3 });
    }
    this.setGunSide(1);
  }
  setGunSide(s) { for (const a of this.arms) if (a.gun) a.gun.visible = a.side === s; this.gunSide = s; }
  muzzle(out) { const a = this.arms.find(a => a.side === this.gunSide); return a.gun ? a.gun.localToWorld(out.set(0, 0.04, 0.16)) : out; }
  setVisible(v, armsToo = v) { this.legs.visible = v; this.torso.visible = v; for (const a of this.arms) { a.up.visible = armsToo; a.lo.visible = armsToo; } }
  // lean: sideways tilt from the hips (+ leans toward +X), twist: yaw of the upper body, hx: hips slide along X
  pose(lean, twist, hx = 0, headYaw = 0, headPitch = 0, fwd = 0) {
    this.hip.set(this.seat.x + hx, this.seat.y, this.seat.z);
    this.torso.position.copy(this.hip);
    this.torso.rotation.set(fwd, twist, -lean, 'ZYX');
    this.head.rotation.set(headPitch, headYaw, lean * 0.4, 'YXZ');
  }
  shoulder(side, out) {
    this.torso.updateMatrix();
    return out.set(side * 0.21, 0.5, 0).applyMatrix4(this.torso.matrix);
  }
  headPos(out) { this.torso.updateMatrix(); return out.set(0, 0.7, 0.04).applyMatrix4(this.torso.matrix); }
  // place one arm so its hand reaches `hand` (body-local), elbow bent toward `pole`
  reach(side, hand, pole) {
    const arm = this.arms.find(a => a.side === side), S = this.shoulder(side, _a);
    const d0 = _b.subVectors(hand, S), d = Math.min(d0.length(), arm.a + arm.b - 0.005) || 0.01;
    const dir = d0.normalize();
    const x = (arm.a * arm.a - arm.b * arm.b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, arm.a * arm.a - x * x));
    const p = _c.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize();
    const E = p.multiplyScalar(h).addScaledVector(dir, x).add(S);
    const H = dir.multiplyScalar(d).add(S);
    arm.up.position.copy(S); _m.lookAt(E, S, UP); arm.up.quaternion.setFromRotationMatrix(_m);
    arm.lo.position.copy(E); _m.lookAt(H, E, UP); arm.lo.quaternion.setFromRotationMatrix(_m);
    return arm;
  }
}

// ───────── merged prop models (for instancing) ─────────
const cylY = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Vv = new THREE.Vector3(), Sv = new THREE.Vector3(), Eu = new THREE.Euler();
function put(bk, geo, x, y, z, col, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  M.compose(Vv.set(x, y, z), Qn.setFromEuler(Eu.set(rx, ry, rz)), Sv.set(sx, sy, sz)); bk.add(geo, M, col);
}
function ringWheel(bk, x, y, z, r, col) {
  put(bk, new THREE.TorusGeometry(r, 0.03, 6, 20), x, y, z, col, 0, Math.PI / 2, 0);
  for (let k = 0; k < 6; k++) put(bk, cylY(0.008, 0.008, r * 2, 3), x, y, z, C('#b0b0b0'), (k / 6) * Math.PI, 0, 0);
}
function rider(bk, x, y, z, pedal = true) { // seated rickshaw puller / CNG driver
  const skin = C('#8a5a3c'), vest = C('#e8e2d0'), lungi = C(['#2e5e8c', '#6b3b2a', '#3e6b3a'][Math.floor(Math.random() * 3)]);
  put(bk, cylY(0.17, 0.2, 0.55, 8), x, y + 0.3, z, vest);
  put(bk, new THREE.SphereGeometry(0.12, 10, 8), x, y + 0.7, z + 0.03, skin);
  put(bk, cylY(0.13, 0.12, 0.06, 8), x, y + 0.8, z + 0.02, C('#ece6d8')); // cap
  put(bk, cylY(0.06, 0.05, 0.5, 6), x - 0.12, y - 0.15, z + 0.18, lungi, pedal ? 0.9 : 1.4);
  put(bk, cylY(0.06, 0.05, 0.5, 6), x + 0.12, y - 0.2, z + 0.1, lungi, pedal ? 0.3 : 1.4);
  put(bk, cylY(0.04, 0.035, 0.5, 6), x - 0.22, y + 0.25, z + 0.25, skin, 1.1, 0, 0.2);
  put(bk, cylY(0.04, 0.035, 0.5, 6), x + 0.22, y + 0.25, z + 0.25, skin, 1.1, 0, -0.2);
}

export function buildPropGeometries(T) {
  const out = {};
  const wood = C('#7a5434'), dark = C('#222'), steel = C('#9aa0a4');
  { // rickshaw: frame + seat + painted hood (two parts) + rider (separate so it can jump off)
    const bk = new Bucket(), hood = new Bucket(), rd = new Bucket();
    ringWheel(bk, -0.55, 0.36, -0.55, 0.36, dark); ringWheel(bk, 0.55, 0.36, -0.55, 0.36, dark); ringWheel(bk, 0, 0.3, 1.05, 0.3, dark);
    box(bk, 0, 0.42, -0.55, 1.15, 0.05, 0.05, steel);
    box(bk, 0, 0.62, -0.5, 1.0, 0.14, 0.62, C('#c8102e'));         // passenger seat
    box(bk, 0, 0.92, -0.82, 1.0, 0.5, 0.08, C('#1f3a93'));         // backrest
    box(bk, 0, 0.42, -0.05, 0.6, 0.04, 0.5, C('#0b6e4f'));         // footboard
    box(bk, 0, 0.55, 0.5, 0.06, 0.06, 1.2, steel, 0, -0.25, 0);    // frame bar to front
    box(bk, 0, 0.92, 0.65, 0.3, 0.06, 0.25, C('#2b2b2b'));         // rider seat
    box(bk, 0, 1.05, 1.05, 0.6, 0.04, 0.04, steel);                 // handlebar
    box(bk, 0, 0.75, 1.05, 0.04, 0.6, 0.04, steel);
    for (let k = 0; k < 6; k++) box(bk, -0.48 + k * 0.19, 0.6, -0.15, 0.05, 0.25, 0.02, C(`hsl(${k * 60},80%,55%)`)); // tassels
    const hg = new THREE.CylinderGeometry(0.58, 0.58, 1.05, 14, 1, true, 0.35 * Math.PI, 0.65 * Math.PI);
    put(hood, hg, 0, 1.0, -0.55, C('#ffffff'), 0, 0, Math.PI / 2);
    put(hood, new THREE.PlaneGeometry(1.0, 0.5), 0, 0.95, -0.87, C('#ffffff'), 0, Math.PI, 0);
    rider(rd, 0, 1.0, 0.62);
    out.rickshaw = { parts: [bk, hood], tex: [null, T.rickshawArt], rider: rd, hw: 0.6, hl: 1.25, hh: 1.0, mass: 140 };
  }
  { // CNG auto-rickshaw: green cabin, black canvas roof
    const bk = new Bucket(), rd = new Bucket();
    const green = C('#1d8a3a');
    ringWheel(bk, -0.6, 0.25, -0.6, 0.25, dark); ringWheel(bk, 0.6, 0.25, -0.6, 0.25, dark); ringWheel(bk, 0, 0.25, 1.0, 0.25, dark);
    box(bk, 0, 0.55, -0.3, 1.3, 0.5, 1.6, green);
    box(bk, 0, 0.75, 0.9, 0.9, 0.9, 0.5, green, -0.25, 0, 0);
    box(bk, 0, 1.75, -0.2, 1.35, 0.08, 2.1, dark);
    for (const sx of [-1, 1]) for (const z of [-1.1, 0.75]) box(bk, sx * 0.62, 1.25, z, 0.05, 1.0, 0.05, steel);
    box(bk, 0, 1.3, 0.85, 1.1, 0.5, 0.03, C('#bcd0d8'), -0.2, 0, 0); // windscreen
    for (const sx of [-1, 1]) for (let y = 0.95; y < 1.7; y += 0.12) box(bk, sx * 0.66, y, -0.35, 0.02, 0.02, 1.5, steel); // cage grill
    box(bk, 0, 0.8, -0.75, 1.1, 0.15, 0.5, C('#3a2a22'));
    rider(rd, 0, 0.8, 0.35, false);
    out.cng = { parts: [bk], tex: [null], rider: rd, hw: 0.7, hl: 1.3, hh: 1.0, mass: 380 };
  }
  { // fruit cart (wooden van with a heap of fruit)
    const bk = new Bucket();
    ringWheel(bk, -0.7, 0.32, -0.3, 0.32, dark); ringWheel(bk, 0.7, 0.32, -0.3, 0.32, dark);
    box(bk, 0, 0.72, 0, 1.4, 0.08, 1.9, wood);
    for (const sx of [-1, 1]) box(bk, sx * 0.7, 0.82, 0, 0.05, 0.2, 1.9, wood);
    box(bk, 0, 0.45, 1.1, 0.05, 0.5, 0.05, wood);
    const fruits = ['#f08a1c', '#f5c518', '#6fb02a', '#c0262d', '#e8d34a'];
    const sg = new THREE.SphereGeometry(0.11, 8, 6);
    for (let k = 0; k < 70; k++) { const a = Math.random() * 6.28, rr = Math.random(); put(bk, sg, Math.cos(a) * rr * 0.6, 0.85 + (1 - rr) * 0.35 + Math.random() * 0.08, Math.sin(a) * rr * 0.8, C(fruits[k % 5])); }
    box(bk, 0, 2.0, 0, 1.8, 0.04, 1.8, C('#e0752b'), 0.05, 0, 0); // umbrella-ish tarp
    box(bk, 0, 1.4, 0, 0.04, 1.2, 0.04, wood);
    out.cart = { parts: [bk], tex: [null], hw: 0.75, hl: 1.0, hh: 0.9, mass: 120, debris: fruits };
  }
  { // stacked crates and jute sacks
    const bk = new Bucket();
    for (let k = 0; k < 5; k++) box(bk, (k % 2) * 0.62 - 0.31, 0.25 + Math.floor(k / 2) * 0.5, (k % 3) * 0.1, 0.58, 0.48, 0.58, C(k % 2 ? '#8a6a44' : '#a07a4e'), 0, Math.random() * 0.3, 0);
    for (let k = 0; k < 3; k++) put(bk, new THREE.SphereGeometry(0.32, 8, 6), -0.3 + k * 0.32, 0.22, 0.6, C('#b89c6a'), 0, 0, 0, 1, 0.65, 0.8);
    out.crates = { parts: [bk], tex: [null], hw: 0.65, hl: 0.75, hh: 0.8, mass: 90, debris: ['#8a6a44', '#a07a4e'] };
  }
  { // market stall: bamboo posts, tarp roof, table of goods
    const bk = new Bucket();
    const bamboo = C('#b59a5b');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(bk, sx * 1.1, 1.1, sz * 0.8, 0.07, 2.2, 0.07, bamboo);
    box(bk, 0, 2.25, 0, 2.5, 0.04, 2.0, C('#ffffff'), 0.12, 0, 0); // tarp (tinted per instance)
    box(bk, 0, 0.75, 0, 2.1, 0.06, 1.4, wood);
    for (let k = 0; k < 18; k++) box(bk, -0.9 + (k % 6) * 0.36, 0.86, -0.45 + Math.floor(k / 6) * 0.45, 0.28, 0.16, 0.32, C(`hsl(${Math.random() * 360},65%,50%)`));
    out.stall = { parts: [bk], tex: [null], hw: 1.2, hl: 0.95, hh: 1.1, mass: 110, tint: true, debris: ['#c0262d', '#e6c229', '#2d8a4e', '#1f5fa8'] };
  }
  { // tea bench and clay stove
    const bk = new Bucket();
    for (const z of [-0.5, 0.5]) { box(bk, 0, 0.42, z, 1.8, 0.06, 0.32, wood); for (const sx of [-1, 1]) box(bk, sx * 0.8, 0.2, z, 0.06, 0.4, 0.28, wood); }
    put(bk, cylY(0.22, 0.26, 0.4, 10), 1.2, 0.2, 0, C('#8b4a2b'));
    put(bk, new THREE.SphereGeometry(0.15, 10, 8), 1.2, 0.5, 0, C('#9aa0a4'), 0, 0, 0, 1, 0.8, 1);
    out.teaBench = { parts: [bk], tex: [null], hw: 0.95, hl: 0.75, hh: 0.5, mass: 60, debris: ['#7a5434'] };
  }
  return out;
}

// ───────── glass under fire ─────────
// a pane cracks into a spider web on the first hits, then bursts out of its frame
let crackTex = null;
function crackTexture() {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(150,170,180,0.42)'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(245,250,255,0.95)'; g.lineCap = 'round';
  for (let hub = 0; hub < 3; hub++) {
    const cx = 50 + Math.random() * 156, cy = 50 + Math.random() * 156, spokes = 10 + Math.floor(Math.random() * 6), ends = [];
    for (let k = 0; k < spokes; k++) { // spokes out from the impact
      let a = (k / spokes) * Math.PI * 2 + Math.random() * 0.4, x = cx, y = cy; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y);
      const pts = [];
      for (let r = 0; r < 160; r += 14) { a += (Math.random() - 0.5) * 0.25; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); pts.push([x, y]); }
      g.stroke(); ends.push(pts);
    }
    g.lineWidth = 1; // rings between the spokes: the cells of the web
    for (let ring = 1; ring < 8; ring++) {
      g.beginPath();
      for (let k = 0; k <= spokes; k++) { const pt = ends[k % spokes][Math.min(ring, ends[k % spokes].length - 1)]; if (k === 0) g.moveTo(pt[0], pt[1]); else g.lineTo(pt[0] + (Math.random() - 0.5) * 4, pt[1] + (Math.random() - 0.5) * 4); }
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
  }
  crackTex = new THREE.CanvasTexture(c); crackTex.colorSpace = THREE.SRGBColorSpace;
  return crackTex;
}
const crackedMats = new Map();
export function crackedGlass(base) {
  let m = crackedMats.get(base);
  if (!m) { m = new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, map: crackTexture(), transparent: true, roughness: 0.2, metalness: 0, clearcoat: 1, side: THREE.DoubleSide }); crackedMats.set(base, m); }
  return m;
}
