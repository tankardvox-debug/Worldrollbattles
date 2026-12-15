// PASS THE BOMB: the simulation. One bomb at a time on a world of 195 countries; every throw is an honest d20 duel.
//   * A bomb drops on a random country still in. Its fuse is a number of THROW ATTEMPTS (2 to 5, longer later).
//   * The carrier throws at a neighbour. Both roll a d20 (equal rolls: both roll again). The bomb moves ONLY if the carrier beats the
//     defender ("CAUGHT": it lands on the defender). If the carrier does not beat the defender ("DODGED") nothing moves.
//   * When the fuse runs out the bomb goes off on whoever holds it (the receiver of a last-second catch, or the carrier who failed to shift it). Then a new bomb drops.
//   * Nobody is ever rigged. The run is a pure function of the seed.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const ACTS = [
  { n: 1, name: 'LIGHT THE FUSE', from: 195 },
  { n: 2, name: 'THE FUSE SPREADS', from: 100 },
  { n: 3, name: 'NO PLACE TO HIDE', from: 60 },
  { n: 4, name: 'SMALL RING', from: 25 },
  { n: 5, name: 'LAST BALL STANDING', from: 5 },
];
export const actFor = (still) => { let a = ACTS[0]; for (const x of ACTS) if (still <= x.from) a = x; return a; };

export function simulateBomb(world, { seed = 1 } = {}) {
  const R = rng(seed), un = world.countries.filter((c) => c.un), byId = new Map(un.map((c) => [c.id, c]));
  const alive = new Set(un.map((c) => c.id));
  const dist = (a, b) => Math.hypot((a.c[0] - b.c[0]) * Math.cos(((a.c[1] + b.c[1]) / 2) * Math.PI / 180), a.c[1] - b.c[1]);
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const d20 = () => 1 + Math.floor(R() * 20);
  // one duel: equal rolls re-roll (both); returns every pair rolled, the last pair differs
  const duel = () => { const pairs = []; for (;;) { const p = [d20(), d20()]; pairs.push(p); if (p[0] !== p[1]) return pairs; } };
  const targets = (id) => {
    const c = byId.get(id), ids = [...c.land, ...c.sea].filter((x) => alive.has(x));
    if (ids.length) return { ids, far: false };
    // nobody next door: the bomb is thrown over the water at the three nearest countries still in
    return { ids: [...alive].filter((x) => x !== id).sort((a, b) => dist(c, byId.get(a)) - dist(c, byId.get(b))).slice(0, 3), far: true };
  };
  const bombs = []; const order = [];
  while (alive.size > 1) {
    const still = alive.size;
    const start = pick([...alive].sort());
    // fuse: the number of THROW ATTEMPTS before the bomb goes off (longer fuses later, when the ring is small and every roll matters)
    // PACING: the crowd at the start gets short fuses (1-3 throws) so the first half does not drag; the ring gets longer fuses and more talk.
    const FUSE = still > 150 ? [[1, 0.5], [2, 0.45], [3, 0.05]] : still > 100 ? [[1, 0.35], [2, 0.55], [3, 0.10]] : still > 45 ? [[1, 0.12], [2, 0.5], [3, 0.28], [4, 0.08], [5, 0.02]] : still > 25 ? [[2, 0.42], [3, 0.4], [4, 0.13], [5, 0.05]] : [[2, 0.22], [3, 0.34], [4, 0.28], [5, 0.16]];
    const u = R(); let acc = 0, fuse = FUSE[FUSE.length - 1][0]; for (const [f, p] of FUSE) { acc += p; if (u < acc) { fuse = f; break; } }
    if (bombs.length === 0) fuse = Math.max(fuse, 3);   // the first bomb is the worked example: it shows all four rules
    else if (bombs.length === 1) fuse = Math.max(fuse, 2);
    const b = { n: bombs.length + 1, still, start, fuse, throws: [], exploded: null };
    let holder = start, passes = 0;
    for (let k = 0; k < fuse; k++) {
      const { ids, far } = targets(holder), to = pick(ids.slice().sort()), pairs = duel(), [a, d] = pairs[pairs.length - 1], caught = a > d;
      const t = { from: holder, to, pairs, caught, far, last: k === fuse - 1, nat: a === 20 || d === 1 ? 'a' : d === 20 || a === 1 ? 'd' : null };
      b.throws.push(t);
      if (caught) { holder = to; passes++; }
    }
    // the bomb goes off on whoever holds it when the fuse runs out: the receiver of a last-second catch, or the carrier who failed to shift it
    b.exploded = holder; b.passes = passes; alive.delete(holder); b.stillAfter = alive.size; bombs.push(b); order.push(holder);
  }
  return { seed, bombs, champion: [...alive][0], order, countries: un.length };
}
