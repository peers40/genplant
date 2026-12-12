(function (GG) {
'use strict';

/** Mulberry32. Same seed, same sequence, in the browser and in Node. */
function makeRng(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 1;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.signed = (amount) => (next() * 2 - 1) * amount;
  next.int = (n) => Math.floor(next() * n);
  return next;
}

Object.assign(GG, { makeRng });
})((globalThis.GG = globalThis.GG || {}));
