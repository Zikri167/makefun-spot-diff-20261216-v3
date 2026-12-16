// Deterministic seeded randomness for A Thousand Lanterns.
// Every scene, clutter scatter and difference set is derived from a fixed
// seed, so the ORIGINAL and ALTERED panels always agree except for the
// twelve deliberate changes, and screenshots are reproducible.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFrom(text) {
  return mulberry32(hashSeed(text));
}

export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
export const range = (rng, lo, hi) => lo + rng() * (hi - lo);
export const intRange = (rng, lo, hi) => Math.floor(range(rng, lo, hi + 1));

export function shuffled(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
