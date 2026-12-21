import '../depot/index.js'; // keeps the original order: the part before this one runs first
import { V } from '../../core/util.js';
import { TR, TRN, trDeck } from './coach.js';
import { trBuild, trTick } from './tick.js';

/* ---- Motku Baker's train (মটকু বাকেরের ট্রেন), level ৮: a boss fight in six stages on two hijacked trains running side by
   side through jungle, over river bridges and along a raised line through the city. See the block above LEVELS ---- */
const trainLevel = {
  name: 'বস লড়াই: গতি', mission: true, sky: ['#5c8cc0', '#f3d6a2'], fog: [0xd8c39a, 70, 330], sun: [0xffdcae, 3.0], hemi: [0xd2e2ff, 0x6d5a40, 1.15],
  sunPos: [-52, 40, -30], sunDisc: 0xfff0c8,
  fallTxt: 'চলন্ত ট্রেন থেকে পড়ে গেছে',
  tip: 'দুটো হাইজ্যাক হওয়া চলন্ত ট্রেন · মটকু বাকেরকে ধরুন',
  spawn: { p: [-4.5, 30], a: [[-4.5, 26], [-4.5, 22], [-4.5, 18]], b: [[4.5, -6], [4.5, -18], [4.5, -28], [4.5, 8], [4.5, 22]] },
  deck: (x, z) => trDeck(TRN.xa, x, z) || (TRN.bHere && trDeck(TRN.xb, x, z)),
  get deckRects() { const r = x => [x - TR.HW, -TR.END, x + TR.HW, TR.END]; return TRN.bHere ? [r(TRN.xa), r(TRN.xb)] : [r(TRN.xa)]; },
  routes: [[[-4.5, 24], [-4.5, 4], [-4.5, -16]], [[-4.5, 20], [-4.5, -6], [-4.5, -26]], [[-4.5, 10], [-4.5, -10], [-4.5, -30]]],
  menu: t => [V(10.5 + Math.sin(t * 1.3) * 1.5, 3.2 + Math.sin(t * .7) * .8, 14 + Math.sin(t) * 10), V(0, 1.4, -8 + Math.sin(t) * 6)],
  build: () => trBuild(),
  tick: dt => trTick(dt),
};

export { trainLevel };
