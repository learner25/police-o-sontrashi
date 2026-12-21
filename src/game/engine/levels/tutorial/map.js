import '../yard/map.js'; // keeps the original order: the part before this one runs first

/* ---- training ground (প্রশিক্ষণ): a walled firing range with practice targets that never shoot back ---- */
const TUT_MAP = [
  [0, -20.5, 42, 1, 5, 'wall'], [0, 20.5, 42, 1, 5, 'wall'], [-20.5, 0, 1, 40, 5, 'wall'], [20.5, 0, 1, 40, 5, 'wall'],
  [0, 4, 6, .8, 1.05, 'barrier'], [-7, 5, 1.2, 1.2, 1.2, 'crate'], [-7, 5, 1.2, 1.2, 1.2, 'crate', 1.2], [7, 5, 1.2, 1.2, 1.2, 'crate'],
  [-14, -8, 2.4, 6, 2.6, 'c1'], [-14, -8, 2.4, 6, 2.6, 'c2', 2.6], [0, -19, 8, 1, 3.5, 'wall'], [-6, -12, 1.2, 1.2, 1.2, 'crate'], [9, -9, 2.4, .8, 1.05, 'barrier'],
  [-17, 14, 1.4, 1.4, 1.4, 'crate'], [17, 15, 6, 2.4, 2.6, 'c3'],
];

export { TUT_MAP };
