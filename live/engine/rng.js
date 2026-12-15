// Seeded randomness for the live framework. Plain ES module: runs unchanged in Node and in the browser.
// RULE: every kind of randomness gets its OWN fork, so changing the banter, a mutator or the chat never changes a dice roll.
export const hash32 = (s) => { s = String(s); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export class Rng {
  constructor(seed) { this.seed = seed >>> 0; this._n = mulberry32(this.seed); }
  float() { return this._n(); }
  int(n) { return Math.floor(this._n() * n); }          // 0 .. n-1
  d(sides) { return 1 + this.int(sides); }              // 1 .. sides
  chance(p) { return this._n() < p; }
  pick(arr) { return arr[this.int(arr.length)]; }
  shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  weighted(items, weights) {
    let tot = 0; for (const w of weights) tot += w; if (!(tot > 0)) return null;
    let r = this._n() * tot; for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r < 0) return items[i]; }
    return items[items.length - 1];
  }
  fork(label) { return new Rng(hash32(this.seed + ':' + label)); }
}
export const newSeed = () => (globalThis.crypto && globalThis.crypto.getRandomValues ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] : (Math.random() * 4294967296) >>> 0);
