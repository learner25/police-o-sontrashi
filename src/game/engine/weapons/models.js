import '../world/posters.js'; // keeps the original order: the part before this one runs first
import * as THREE from 'three/webgpu';
import { V } from '../core/util.js';
import { vmCam } from '../core/renderer.js';
import { makeFlash } from '../fx/vehicleDamage.js';

/* ---------------- weapon models ---------------- */
const gunM = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: .45, metalness: .6 });
const furnM = new THREE.MeshStandardMaterial({ color: 0x6e5a40, roughness: .7 });
const gloveM = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: .8 });
const sleeveM = new THREE.MeshStandardMaterial({ color: 0x41607d, roughness: .9 });
function bx(w, h, d, mat, x, y, z, rx = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; return m; }
function limb(a, b, r, mat) { const v = V().subVectors(b, a), L = v.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, L, 12), mat); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize()); return m; }
const steelM = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: .4, metalness: .45 });
const beltM = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: .35, metalness: .65 });
const oliveM = new THREE.MeshStandardMaterial({ color: 0x4a5439, roughness: .75 });
const woodM = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: .6 });
const bladeM = new THREE.MeshStandardMaterial({ color: 0xe2e6ea, roughness: .25, metalness: .4 });
const balM = new THREE.MeshStandardMaterial({ color: 0x6d2bd0, roughness: .3, metalness: .75 }), slotM = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: .6 });
const cyl = (r1, r2, L, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, L, 14), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; };
const muzzleAt = (g, z, y = .015) => { const mz = new THREE.Object3D(); mz.position.set(0, y, z); g.add(mz); g.muzzle = mz; };
// removable scope (rings and tube) plus iron sights: a front post and a notched rear sight, sight line at y .095
function optics(g, parts, frontZ, frontBase, rearZ) {
  const sc = new THREE.Group(); sc.add(...parts); g.add(sc); g.scopeParts = sc;
  const ir = new THREE.Group(), top = .095;
  ir.add(bx(.006, top - frontBase, .006, gunM, 0, (top + frontBase) / 2, frontZ), bx(.016, .012, .006, gunM, 0, frontBase + .006, frontZ),
    bx(.007, .03, .012, gunM, -.0095, top - .015, rearZ), bx(.007, .03, .012, gunM, .0095, top - .015, rearZ), bx(.026, .012, .012, gunM, 0, .071, rearZ));
  ir.visible = false; g.add(ir); g.irons = ir;
}
// blowback part (moves back along +z on each shot) and ejection port on the right side
function action(g, slide, travel, px, py, pz) {
  g.slides = g.slides || [];
  if (slide) g.slides.push({ m: slide, z0: slide.position.z, travel, blow: 0 });
  const port = new THREE.Object3D(); port.position.set(px, py, pz); g.add(port); g.port = port;
}
function twoHands(g, grip, fore) {
  const fg = bx(.06, .045, .11, gloveM, fore.x - .01, fore.y, fore.z), fl = limb(V(fore.x - .02, fore.y - .02, fore.z + .03), V(-.22, -.3, .1), .045, sleeveM);
  g.add(bx(.05, .06, .09, gloveM, grip.x + .005, grip.y, grip.z), limb(V(grip.x + .02, grip.y - .02, grip.z + .04), V(.16, -.3, .55), .045, sleeveM), fg, fl);
  return [fg, fl];
}
function pistolHands(g) {
  g.add(bx(.05, .07, .08, gloveM, .006, -.07, .05), bx(.05, .05, .07, gloveM, -.012, -.08, .04));
  g.add(limb(V(.01, -.1, .08), V(.12, -.3, .5), .045, sleeveM), limb(V(-.02, -.1, .07), V(-.16, -.3, .45), .045, sleeveM));
}
const MODELS = {
  carbine(arms) {
    const g = new THREE.Group();
    g.add(bx(.06, .09, .42, gunM, 0, 0, 0), bx(.066, .07, .27, furnM, 0, .004, -.32), bx(.04, .16, .075, gunM, 0, -.11, -.07, .28),
      bx(.04, .11, .05, furnM, 0, -.085, .1, -.35), bx(.052, .085, .24, furnM, 0, -.012, .31), bx(.03, .02, .3, gunM, 0, .055, -.05));
    g.add(cyl(.012, .012, .3, gunM, 0, .015, -.58)); muzzleAt(g, -.75);
    optics(g, [bx(.02, .035, .02, gunM, 0, .075, -.08), bx(.02, .035, .02, gunM, 0, .075, .03), cyl(.017, .017, .15, gunM, 0, .1, -.025), cyl(.017, .024, .05, gunM, 0, .1, -.12), cyl(.021, .017, .035, gunM, 0, .1, .065)], -.44, .039, .07);
    const bolt = bx(.012, .028, .08, steelM, .034, .018, -.02); g.add(bolt); action(g, bolt, .05, .04, .022, -.02);
    if (arms) {
      twoHands(g, V(0, -.09, .11), V(0, -.045, -.32));
    }
    return g;
  },
  smg(arms) {
    const g = new THREE.Group();
    g.add(bx(.05, .075, .3, gunM, 0, 0, -.02), bx(.046, .052, .15, gunM, 0, .004, -.24), bx(.03, .2, .045, gunM, 0, -.13, -.12, .08), bx(.035, .1, .045, gunM, 0, -.08, .08, -.3),
      bx(.012, .012, .22, steelM, .02, .01, .24), bx(.012, .012, .22, steelM, -.02, .01, .24), bx(.05, .06, .014, gunM, 0, -.01, .35), bx(.012, .03, .012, gunM, 0, .05, -.27), bx(.03, .022, .016, gunM, 0, .048, .1));
    g.add(cyl(.01, .01, .1, gunM, 0, .01, -.36)); muzzleAt(g, -.42, .01);
    const bolt = bx(.01, .022, .05, steelM, .03, .02, -.06); g.add(bolt); action(g, bolt, .04, .034, .022, -.06);
    if (arms) twoHands(g, V(0, -.09, .1), V(0, -.035, -.23));
    return g;
  },
  shotgun(arms) {
    const g = new THREE.Group();
    g.add(bx(.055, .075, .24, gunM, 0, 0, 0), bx(.045, .09, .32, woodM, 0, -.04, .27, .12), bx(.038, .08, .05, woodM, 0, -.07, .11, -.35), bx(.03, .006, .5, gunM, 0, .036, -.38));
    g.add(cyl(.015, .015, .56, gunM, 0, .018, -.39), cyl(.013, .013, .44, gunM, 0, -.02, -.33));
    const pump = bx(.06, .05, .17, woodM, 0, -.022, -.3); g.add(pump);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(.005, 8, 6), steelM); bead.position.set(0, .042, -.64); g.add(bead);
    muzzleAt(g, -.68, .018); action(g, null, 0, .034, .012, 0);
    g.pumpParts = [pump];
    if (arms) g.pumpParts.push(...twoHands(g, V(0, -.08, .12), V(0, -.05, -.3)));
    for (const m of g.pumpParts) m.userData.z0 = m.position.z;
    return g;
  },
  sniper(arms) {
    const g = new THREE.Group();
    g.add(bx(.055, .08, .4, gunM, 0, 0, 0), bx(.06, .12, .36, oliveM, 0, -.035, .33, .06), bx(.04, .1, .05, oliveM, 0, -.09, .13, -.3), bx(.04, .07, .08, gunM, 0, -.07, -.04),
      bx(.06, .05, .3, oliveM, 0, -.015, -.3), bx(.02, .04, .02, gunM, 0, .06, -.09), bx(.02, .04, .02, gunM, 0, .06, .07));
    g.add(cyl(.014, .014, .6, gunM, 0, .012, -.62), bx(.036, .036, .07, gunM, 0, .012, -.94), cyl(.022, .022, .3, gunM, 0, .1, -.01), cyl(.022, .033, .08, gunM, 0, .1, -.2), cyl(.028, .022, .05, gunM, 0, .1, .16));
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .07, 8), steelM); bolt.rotation.z = Math.PI / 2; bolt.position.set(.045, .01, .1); g.add(bolt);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), steelM); knob.position.set(.08, .01, .1); g.add(knob);
    muzzleAt(g, -.98, .012); action(g, null, 0, .034, .03, .06);
    if (arms) twoHands(g, V(0, -.09, .13), V(0, -.045, -.3));
    return g;
  },
  kestrel(arms) {
    const g = new THREE.Group();
    g.add(bx(.062, .085, .5, oliveM, 0, 0, .04), bx(.066, .07, .2, gunM, 0, .002, -.3), bx(.04, .15, .07, gunM, 0, -.11, .14, .25),
      bx(.04, .11, .05, oliveM, 0, -.085, -.12, -.3), bx(.035, .06, .06, oliveM, 0, -.07, -.3, -.2), bx(.052, .095, .06, oliveM, 0, -.01, .32),
      bx(.03, .02, .32, gunM, 0, .055, -.05));
    g.add(cyl(.012, .012, .26, gunM, 0, .012, -.52));
    optics(g, [bx(.022, .035, .022, gunM, 0, .075, -.12), bx(.022, .035, .022, gunM, 0, .075, .04), cyl(.019, .019, .2, gunM, 0, .105, -.04), cyl(.019, .027, .06, gunM, 0, .105, -.17), cyl(.024, .019, .04, gunM, 0, .105, .08)], -.38, .037, .08);
    muzzleAt(g, -.66, .012);
    const bolt = bx(.012, .028, .08, steelM, .035, .02, .06); g.add(bolt); action(g, bolt, .05, .04, .024, .06);
    if (arms) twoHands(g, V(0, -.09, -.11), V(0, -.07, -.32));
    return g;
  },
  pistol(arms) {
    const g = new THREE.Group();
    const slide = bx(.034, .036, .19, gunM, 0, .03, -.05);
    g.add(slide, bx(.03, .03, .16, gunM, 0, 0, -.04), bx(.032, .11, .05, gunM, 0, -.065, .04, -.25), bx(.006, .012, .01, gunM, 0, .054, -.13), bx(.016, .012, .01, gunM, 0, .054, .035));
    muzzleAt(g, -.16, .03); action(g, slide, .045, .022, .04, -.03);
    if (arms) pistolHands(g);
    return g;
  },
  hammer(arms) {
    const g = new THREE.Group();
    const slide = bx(.042, .048, .25, steelM, 0, .035, -.07);
    g.add(slide, bx(.038, .034, .21, gunM, 0, 0, -.06), bx(.038, .12, .056, gunM, 0, -.07, .04, -.25), bx(.008, .014, .012, gunM, 0, .065, -.18), bx(.02, .014, .012, gunM, 0, .065, .04));
    muzzleAt(g, -.2, .035); action(g, slide, .078, .026, .046, -.05);
    if (arms) pistolHands(g);
    return g;
  },
  dual(arms) {
    // two 9 mm pistols, one per hand, firing in turn
    const g = new THREE.Group(); g.sides = []; g.slides = [];
    for (const x of [-.12, .12]) {
      const p = new THREE.Group(); p.position.x = x; p.rotation.z = x < 0 ? .1 : -.1;
      const slide = bx(.031, .033, .185, steelM, 0, .03, -.05);
      p.add(slide, bx(.028, .028, .15, gunM, 0, 0, -.04), bx(.03, .1, .048, gunM, 0, -.06, .04, -.25), bx(.006, .012, .01, gunM, 0, .052, -.13), bx(.022, .006, .06, gunM, 0, -.022, -.02));
      const mz = new THREE.Object3D(); mz.position.set(0, .03, -.15); p.add(mz);
      const port = new THREE.Object3D(); port.position.set(x < 0 ? -.02 : .02, .042, -.03); p.add(port);
      if (arms) p.add(bx(.05, .07, .08, gloveM, .004, -.07, .05), limb(V(.006, -.1, .08), V(x > 0 ? .1 : -.1, -.32, .5), .045, sleeveM));
      g.add(p); g.sides.push({ muzzle: mz, port }); g.slides.push({ m: slide, z0: slide.position.z, travel: .042, blow: 0 });
    }
    g.muzzle = g.sides[1].muzzle; g.port = g.sides[1].port;
    return g;
  },
  sawnoff(arms) {
    // double barrel, cut short; the barrels hinge down to reload
    const g = new THREE.Group(); g.sides = []; g.slides = [];
    const hinge = new THREE.Group(); hinge.position.set(0, -.01, -.02); g.add(hinge); g.hinge = hinge;
    hinge.add(cyl(.015, .015, .3, gunM, -.016, .028, -.17), cyl(.015, .015, .3, gunM, .016, .028, -.17), bx(.01, .006, .3, gunM, 0, .046, -.17), bx(.05, .03, .14, woodM, 0, .004, -.1));
    const bead = new THREE.Mesh(new THREE.SphereGeometry(.0045, 8, 6), steelM); bead.position.set(0, .053, -.31); hinge.add(bead);
    for (const x of [-.016, .016]) { const mz = new THREE.Object3D(); mz.position.set(x, .028, -.33); hinge.add(mz); g.sides.push({ muzzle: mz }); }
    g.add(bx(.062, .062, .1, gunM, 0, 0, .04), bx(.046, .13, .06, woodM, 0, -.075, .11, -.5), bx(.04, .05, .08, woodM, 0, -.02, .12), bx(.008, .03, .012, steelM, 0, .042, .07));
    g.muzzle = g.sides[0].muzzle;
    const port = new THREE.Object3D(); port.position.set(0, .03, -.02); g.add(port); g.port = port;
    if (arms) pistolHands(g);
    return g;
  },
  lmg(arms) {
    // belt-fed heavy machine gun with a long, slow bolt stroke
    const g = new THREE.Group();
    g.add(bx(.07, .1, .5, gunM, 0, 0, 0), bx(.074, .022, .36, gunM, 0, .061, -.02), bx(.064, .078, .22, oliveM, 0, -.006, -.36),
      bx(.042, .16, .075, gunM, 0, -.12, .12, .28), bx(.056, .1, .26, oliveM, 0, -.02, .38), bx(.05, .14, .05, oliveM, 0, -.06, .5),
      bx(.11, .12, .14, oliveM, -.08, -.085, -.06), bx(.112, .02, .142, gunM, -.08, -.02, -.06));
    for (let i = 0; i < 5; i++) g.add(bx(.03, .012, .014, beltM, -.06 + i * .012, .0 + i * .009, -.06 + (i % 2) * .004));
    g.add(cyl(.02, .02, .44, gunM, 0, .02, -.68), cyl(.031, .031, .2, gunM, 0, .02, -.55), cyl(.025, .019, .07, gunM, 0, .02, -.92),
      bx(.008, .008, .26, steelM, -.022, -.03, -.68), bx(.008, .008, .26, steelM, .022, -.03, -.68));
    g.add(bx(.006, .06, .006, gunM, 0, .07, -.62), bx(.016, .012, .006, gunM, 0, .046, -.62),
      bx(.007, .03, .014, gunM, -.0095, .085, .16), bx(.007, .03, .014, gunM, .0095, .085, .16), bx(.026, .014, .014, gunM, 0, .077, .16));
    muzzleAt(g, -.97, .02);
    const bolt = bx(.022, .026, .065, steelM, .046, .02, -.1); g.add(bolt); action(g, bolt, .11, .05, .03, -.04);
    if (arms) twoHands(g, V(0, -.1, .12), V(0, -.06, -.34));
    return g;
  },
  chaingun(arms) {
    // six-barrel rotary gun; the barrel cluster spins up before it fires
    const g = new THREE.Group();
    g.add(bx(.12, .12, .3, gunM, 0, 0, .05), bx(.025, .025, .22, steelM, 0, .135, .03), bx(.02, .05, .02, gunM, 0, .095, -.06), bx(.02, .05, .02, gunM, 0, .095, .12),
      bx(.15, .16, .17, oliveM, -.14, -.07, .08), bx(.152, .02, .172, gunM, -.14, .01, .08), bx(.035, .13, .045, gunM, 0, -.11, .21, .2));
    for (let i = 0; i < 6; i++) g.add(bx(.03, .012, .014, beltM, -.075 + i * .011, .01 - i * .004, .02 + (i % 2) * .004));
    const barrels = new THREE.Group(); barrels.position.set(0, 0, -.1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; barrels.add(cyl(.011, .011, .62, gunM, Math.cos(a) * .032, Math.sin(a) * .032, -.31)); }
    barrels.add(cyl(.05, .05, .03, steelM, 0, 0, -.08), cyl(.05, .05, .03, steelM, 0, 0, -.52), cyl(.013, .013, .62, steelM, 0, 0, -.31));
    g.add(barrels); g.barrels = barrels;
    muzzleAt(g, -.74, 0); action(g, null, 0, .065, .02, 0);
    if (arms) twoHands(g, V(0, -.1, .2), V(0, .135, -.01));
    return g;
  },
  policegun(arms) {
    // single-shot 14-bore police gun with a lever-worked falling-block breech
    const g = new THREE.Group();
    g.add(bx(.05, .08, .16, steelM, 0, 0, 0), cyl(.016, .016, .7, gunM, 0, .022, -.43), bx(.045, .035, .3, woodM, 0, -.008, -.3),
      bx(.045, .1, .32, woodM, 0, -.07, .25, .24), bx(.04, .04, .07, woodM, 0, -.05, .09, .2), bx(.02, .012, .01, gunM, 0, .046, -.07),
      bx(.006, .02, .01, steelM, 0, -.03, -.36), bx(.006, .02, .01, steelM, 0, -.11, .36));
    const bead = new THREE.Mesh(new THREE.SphereGeometry(.005, 8, 6), steelM); bead.position.set(0, .045, -.77); g.add(bead);
    const lever = new THREE.Group(); lever.position.set(0, -.04, -.04); g.add(lever); g.lever = lever;
    lever.add(bx(.012, .012, .17, steelM, 0, -.008, .085), bx(.012, .04, .012, steelM, 0, -.03, .17));
    muzzleAt(g, -.8, .022);
    const port = new THREE.Object3D(); port.position.set(0, .04, .04); g.add(port); g.port = port;
    if (arms) twoHands(g, V(0, -.09, .12), V(0, -.04, -.3));
    return g;
  },
  knife(arms) {
    // knife > grip > hand (the wrist, which the twirl moves) > g; the forearm hangs from g and stays put
    const g = new THREE.Group(), hand = new THREE.Group(), grip = new THREE.Group(), bal = new THREE.Group();
    g.add(hand); hand.position.set(0, -.01, .12); hand.add(grip); grip.position.set(0, .01, -.12); grip.add(bal); g.hand = hand; g.bal = bal;
    const handle = x => { const h = new THREE.Group(); h.add(bx(.011, .021, .125, balM, x, 0, .0625), bx(.003, .009, .09, slotM, x + Math.sign(x) * .0062, 0, .066), bx(.012, .022, .012, steelM, x, 0, .004)); return h; };
    bal.add(handle(-.0072));
    const swing = new THREE.Group(); bal.add(swing); g.swing = swing;
    swing.add(bx(.0028, .024, .1, bladeM, 0, .002, -.056), bx(.0028, .013, .032, bladeM, 0, .008, -.113, .5), bx(.004, .02, .016, steelM, 0, 0, -.002));
    const pinB = new THREE.Group(); swing.add(pinB); g.pinB = pinB; pinB.add(handle(.0072), bx(.016, .006, .012, steelM, .0, -.013, .12));
    // a hand that grips from the left: palm beside the handle, fingers curled under it, thumb on top, so the knife shows
    if (arms) { grip.add(bx(.022, .04, .056, gloveM, -.021, -.004, .066), bx(.03, .013, .05, gloveM, -.008, -.018, .066), bx(.012, .011, .03, gloveM, -.012, .014, .05)); g.add(limb(V(-.012, -.016, .11), V(.15, -.3, .52), .04, sleeveM)); }
    return g;
  },
};
const WEAPONS = {
  carbine: { slot: 'primary', name: 'VX-7 কারবাইন', short: 'VX-7', mag: 30, reserve: 90, rate: .1, dmg: 34, head: 4, absorb: .45, auto: true, spread: .0022, scoped: .0015, move: .05, reload: 2.4, scope: null, scopeFov: [54], optic: true, fov: 60, reticle: 'dot', sound: 'rifle', shell: 'rifle', speed: 1, scale: .75,
    hip: V(.15, -.15, -.48), ads: V(0, -.0712, -.3), stats: [.65, .7, .8, .6], desc: 'স্বয়ংক্রিয় রাইফেল। ডান ক্লিকে সাইট দিয়ে কাছ থেকে নিশানা, Q চেপে ১.৪× ডট স্কোপ। সব কাজের অস্ত্র।',
    pattern: i => [Math.min(i, 9) * .0085 + Math.max(0, i - 9) * .0015, i > 9 ? Math.sin(i * .55) * .028 : (i > 4 ? -.004 * (i - 4) : 0)], bot: { dmg: 30, rate: .105, burst: [3, 6], err: 1 } },
  smg: { slot: 'primary', name: 'R-9 ভেসপার এসএমজি', short: 'R-9', mag: 32, reserve: 128, rate: .068, dmg: 23, head: 3.5, absorb: .5, auto: true, spread: .004, move: .018, reload: 2.0, fov: 58, sound: 'smg', shell: 'pistol', speed: 1.1, scale: .85,
    hip: V(.14, -.14, -.42), ads: V(0, -.053, -.28), stats: [.45, .95, .55, .9], desc: 'দ্রুত গুলি, দ্রুত চলাফেরা। দৌড়ের মধ্যেও নির্ভুল, দূরে দুর্বল।',
    pattern: i => [Math.min(i, 8) * .006 + Math.max(0, i - 8) * .001, i > 8 ? Math.sin(i * .7) * .02 : 0], bot: { dmg: 20, rate: .072, burst: [5, 9], err: 1.15 } },
  shotgun: { slot: 'primary', name: 'ব্রিচার ১২ শটগান', short: 'ব্রিচার', mag: 7, reserve: 28, rate: .88, dmg: 22, pellets: 9, cone: .05, falloff: [6, 24], head: 2, absorb: .35, auto: false, spread: 0, move: .02, reload: 2.8, fov: 62, sound: 'shotgun', shell: 'shell', eject: .36, pump: true, kick: .05, heavy: .5, speed: 1, scale: .8,
    hip: V(.15, -.15, -.46), ads: V(0, -.034, -.3), stats: [.95, .2, .3, .75], desc: 'এক গুলিতে নয়টি ছররা। কাছে ভয়ংকর, দূরে দ্রুত দুর্বল।',
    pattern: () => [0, 0], bot: { dmg: 16, rate: .95, burst: [1, 1], err: 1, pellets: 9, cone: .05 } },
  sniper: { slot: 'primary', name: 'লংওয়াচ .৩৩৮ স্নাইপার', short: 'লংওয়াচ', mag: 5, reserve: 20, rate: 1.45, dmg: 115, head: 2.5, absorb: .1, auto: false, spread: .09, scoped: .0004, move: .14, reload: 3.4, scope: [32, 11], sound: 'sniper', shell: 'magnum', eject: .48, bolt: true, kick: .06, heavy: .6, speed: .85, scale: .8,
    hip: V(.15, -.16, -.5), ads: V(.15, -.16, -.5), stats: [1, .1, 1, .4], desc: 'স্কোপওয়ালা বোল্ট-অ্যাকশন। শরীরে এক গুলিতেই শেষ। স্কোপ ছাড়া এলোমেলো।',
    pattern: () => [0, 0], bot: { dmg: 105, rate: 1.7, burst: [1, 1], err: .4 } },
  kestrel: { slot: 'primary', name: 'কেস্ট্রেল AR-4 অ্যাসল্ট রাইফেল', short: 'কেস্ট্রেল', mag: 30, reserve: 90, rate: .11, dmg: 33, head: 4, absorb: .4, auto: true, spread: .0026, scoped: .0011, move: .055, reload: 2.6, scope: null, scopeFov: [40], optic: true, fov: 60, sound: 'kestrel', shell: 'rifle', reticle: 'ar', speed: .95, scale: .78,
    hip: V(.15, -.15, -.47), ads: V(0, -.0741, -.3), stats: [.65, .65, .9, .55], desc: 'স্বয়ংক্রিয় রাইফেল। ডান ক্লিকে সাইট দিয়ে নিশানা, Q চেপে ২× স্কোপ। জুমে গুলি আরও কাছাকাছি পড়ে।',
    pattern: i => [Math.min(i, 9) * .0075 + Math.max(0, i - 9) * .0014, i > 9 ? Math.sin(i * .5) * .024 : (i > 4 ? .0035 * (i - 4) : 0)], bot: { dmg: 30, rate: .115, burst: [3, 6], err: .8 } },
  pistol: { slot: 'secondary', name: 'P-12 পিস্তল', short: 'P-12', mag: 12, reserve: 36, rate: .15, dmg: 30, head: 3.6, absorb: .45, auto: false, spread: .004, move: .022, reload: 1.9, fov: 62, sound: 'pistol', shell: 'pistol', speed: 1.1, scale: 1,
    hip: V(.13, -.13, -.38), ads: V(0, -.054, -.32), stats: [.35, .6, .7, 1], desc: 'হালকা, দ্রুত, প্রথম গুলিতে নির্ভুল।',
    pattern: i => [Math.min(i, 4) * .012, 0] },
  hammer: { slot: 'secondary', name: 'হ্যামার .৫০ পিস্তল', short: 'হ্যামার', mag: 7, reserve: 35, rate: .4, dmg: 54, head: 3.8, absorb: .25, auto: false, spread: .005, move: .045, reload: 2.2, fov: 60, sound: 'hammer', shell: 'magnum', kick: .03, heavy: .7, speed: 1.05, scale: 1,
    hip: V(.13, -.13, -.38), ads: V(0, -.072, -.33), stats: [.75, .3, .6, .95], desc: 'ভারী পিস্তল। মাথায় এক গুলিতেই শেষ। জোরালো ধাক্কা।',
    pattern: i => [Math.min(i, 3) * .02, 0] },
  lmg: { slot: 'primary', name: 'ভীম হেভি মেশিনগান', short: 'ভীম', mag: 100, reserve: 200, rate: .085, dmg: 38, head: 3.6, absorb: .4, auto: true, spread: .006, move: .09, reload: 5.2, fov: 62, sound: 'lmg', shell: 'rifle', heavy: 1, speed: .78, scale: .78,
    hip: V(.16, -.17, -.5), ads: V(0, -.078, -.34), stats: [.75, .85, .45, .2], desc: 'বেল্টে ১০০ গুলি। প্রচণ্ড ধাক্কা, ভারী ব্লোব্যাক, ধীর চলাফেরা ও লম্বা রিলোড।',
    pattern: i => [Math.min(i, 6) * .0075 + Math.max(0, i - 6) * .0022, Math.sin(i * .45) * .02 * Math.min(1, i / 6)], bot: { dmg: 32, rate: .09, burst: [6, 12], err: 1.3 } },
  chaingun: { slot: 'primary', name: 'ঘূর্ণি চেইনগান', short: 'ঘূর্ণি', mag: 200, reserve: 200, rate: .045, dmg: 24, head: 3, absorb: .45, auto: true, spread: .014, move: .05, reload: 6, fov: 74, sound: 'chain', shell: 'rifle', heavy: 1.3, spinup: .5, speed: .62, scale: .8,
    hip: V(.13, -.2, -.52), ads: V(.13, -.2, -.52), stats: [.6, 1, .25, .1], desc: 'ছয় নলের ঘূর্ণি কামান। নল ঘুরে গতি পেলে তবেই গুলি; ডান ক্লিকে আগেভাগে ঘোরান। প্রচণ্ড কাঁপুনি।',
    pattern: i => [Math.min(i, 10) * .003, Math.sin(i * .9) * .012], bot: { dmg: 20, rate: .06, burst: [10, 20], err: 1.6 } },
  policegun: { slot: 'primary', name: 'পুলিশ বন্দুক ১৪ বোর', short: 'পুলিশ বন্দুক', mag: 1, reserve: 30, rate: .3, dmg: 26, pellets: 8, cone: .03, falloff: [10, 32], head: 2, absorb: .3, auto: false, spread: 0, move: .03, reload: 1.6, fov: 62, sound: 'police', shell: 'shell', breakEject: true, kick: .08, heavy: 1.1, speed: .95, scale: .85,
    hip: V(.15, -.15, -.48), ads: V(0, -.043, -.4), stats: [.95, .1, .55, .6], desc: 'এক গুলির লিভার-অ্যাকশন পুলিশ বন্দুক। লম্বা নলে ছররা কাছাকাছি থাকে। সবচেয়ে জোরালো ধাক্কা।',
    pattern: () => [0, 0], bot: { dmg: 18, rate: 1.6, burst: [1, 1], err: .9, pellets: 8, cone: .03 } },
  dual: { slot: 'secondary', name: 'জোড়া ৯২ পিস্তল', short: 'জোড়া ৯২', mag: 30, reserve: 120, rate: .1, dmg: 28, head: 3.6, absorb: .45, auto: false, spread: .006, move: .025, reload: 2.7, fov: 66, sound: 'pistol', shell: 'pistol', speed: 1.05, scale: .95,
    hip: V(0, -.14, -.42), ads: V(0, -.125, -.37), stats: [.4, .85, .5, .95], desc: 'দুই হাতে দুটি পিস্তল, পালা করে গুলি। কাছের লড়াইয়ে দ্রুত গুলিবৃষ্টি।',
    pattern: i => [Math.min(i, 6) * .006, (i % 2 ? 1 : -1) * .004] },
  sawnoff: { slot: 'secondary', name: 'কাটা দোনলা বন্দুক', short: 'দোনলা', mag: 2, reserve: 24, rate: .2, dmg: 20, pellets: 10, cone: .075, falloff: [4, 15], head: 2, absorb: .35, auto: false, spread: 0, move: .02, reload: 2.4, fov: 64, sound: 'sawnoff', shell: 'shell', breakEject: true, kick: .07, heavy: .9, speed: 1.05, scale: 1,
    hip: V(.13, -.14, -.4), ads: V(0, -.047, -.3), stats: [1, .3, .15, .9], desc: 'কাটা নলের দোনলা শটগান। দুটি গুলি, খুব কাছে মারাত্মক, দূরে প্রায় অকেজো।',
    pattern: () => [0, 0] },
  knife: { slot: 'melee', name: 'প্রজাপতি ছুরি', short: 'প্রজাপতি ছুরি', melee: true, speed: 1.15, scale: 1.05, hip: V(.085, -.105, -.31), ads: V(.085, -.105, -.31), stats: [.6, .5, 0, 1], desc: '' },
};
const PRIMARIES = ['carbine', 'kestrel', 'smg', 'shotgun', 'sniper', 'lmg', 'chaingun', 'policegun'], SECONDARIES = ['pistol', 'dual', 'hammer', 'sawnoff'];
const vm = new THREE.Group(); vmCam.add(vm);
const VM = {};
for (const id in WEAPONS) {
  const g = MODELS[id](true); g.scale.setScalar(WEAPONS[id].scale); g.visible = false;
  const fs = ['shotgun', 'sniper', 'sawnoff', 'lmg', 'chaingun', 'policegun'].includes(id) ? .2 : .14;
  if (g.sides) { for (const sd of g.sides) { sd.flash = makeFlash(fs); sd.muzzle.add(sd.flash); } g.flash = g.sides[0].flash; }
  else if (g.muzzle) { g.flash = makeFlash(fs); g.muzzle.add(g.flash); }
  vm.add(g); VM[id] = g;
}

export { MODELS, PRIMARIES, SECONDARIES, VM, WEAPONS, beltM, vm };
