// PATIENT ZERO: the honest dice. Every clash is a real d20 duel from a seeded stream (mulberry32). Equal totals: both re-roll. Higher total wins; a natural 20 wins and a natural 1 loses (if both roll one, both re-roll).
// The seed of a story duel is found by rejection search so that the outcome fits the story WITHOUT leaning on natural 20s and 1s (a big battle must not always end on a dramatic 20).
// node src/zombie-sim.mjs      -> prints the Part 1 preview duel (Singapore's checkpoint against the first infected traveller)
export const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const d20 = (r) => 1 + Math.floor(r() * 20);
// one duel with modifiers cA and cB: attempts until somebody wins. Returns { attempts: [{A:{nat,total},B:{nat,total},why}], winner: 'A'|'B', why }
export function duel(r, cA = 0, cB = 0) {
  const attempts = [];
  for (let k = 0; k < 40; k++) {
    const a = d20(r), b = d20(r), A = { nat: a, total: a + cA }, B = { nat: b, total: b + cB }; let winner = null, why = 'total';
    if ((a === 20 && b === 20) || (a === 1 && b === 1)) winner = null;
    else if (a === 20) { winner = 'A'; why = 'nat20'; } else if (b === 20) { winner = 'B'; why = 'nat20'; }
    else if (a === 1) { winner = 'B'; why = 'nat1'; } else if (b === 1) { winner = 'A'; why = 'nat1'; }
    else if (A.total !== B.total) winner = A.total > B.total ? 'A' : 'B';
    if (winner == null) { attempts.push({ A, B, why: 'tie' }); continue; }
    attempts.push({ A, B, why }); return { attempts, winner, why };
  }
  throw new Error('no result');
}
// the first seed (from `from`) whose single duel satisfies the story: pred(result) must be true
export function findDuelSeed(cA, cB, pred, from = 1, limit = 1e6) { for (let s = from; s < from + limit; s++) { const res = duel(mulberry(s), cA, cB); if (pred(res)) return { seed: s, ...res }; } return null; }
// the Part 1 preview duel: the checkpoint at Changi (Singapore, +2 READY) against the first infected traveller (New Zealand, +0). The story wants the traveller to get through, narrowly, on plain rolls.
export const PREVIEW_DUEL = { cA: 2, cB: 0, chipA: [{ name: 'READY', v: 2 }] };
export function previewDuel() {
  return findDuelSeed(PREVIEW_DUEL.cA, PREVIEW_DUEL.cB, (x) => x.attempts.length === 1 && x.winner === 'B' && x.why === 'total' && x.attempts[0].A.nat >= 7 && x.attempts[0].A.nat <= 13 && x.attempts[0].B.total - x.attempts[0].A.total >= 1 && x.attempts[0].B.total - x.attempts[0].A.total <= 4 && x.attempts[0].B.nat <= 17, 7);
}
if (import.meta.url === `file://${process.argv[1]}`) { const p = previewDuel(); console.log(JSON.stringify(p)); }

// =====================================================================================================================================
// THE OUTBREAK: a daily spread over land links, sea links and flights between hub airports. Every attack is an honest d20 duel (A = the defender, B = the infected attacker).
// Story stands (forced events) are rolled from their own seeds so they can be fitted to the story without leaning on natural 20s; everything else comes from one seeded stream.
// A holdout (a country the story keeps standing through Part 1) is not picked as a random target: its borders are closed, the attackers go for softer ground.
// =====================================================================================================================================
export const HUBS = ['USA', 'GBR', 'ARE', 'SGP', 'JPN', 'DEU', 'FRA', 'CHN', 'IND', 'AUS', 'BRA', 'ZAF', 'TUR', 'QAT', 'KOR', 'RUS', 'CAN', 'MEX', 'ESP', 'THA', 'EGY', 'ITA', 'NLD', 'SAU', 'IDN', 'ARG', 'ETH', 'KEN', 'NGA', 'CHL'];
export const HIGH = new Set(['NPL', 'CHE', 'AUT', 'BTN', 'LSO', 'AND']);
export const COUNCIL_DAY = 5;   // from this day on the governments' policies are in force (the council scene)
export function simulate(world, seed, cfg = {}) {
  const C = cfg.cfg || {}, days = cfg.days ?? 14, forced = cfg.forced || [], r = mulberry(seed * 7919 + 13);
  const un = world.countries.filter((c) => c.un), by = Object.fromEntries(un.map((c) => [c.id, c])), ids = new Set(un.map((c) => c.id));
  const link = {}; for (const c of un) link[c.id] = [...new Set([...(c.land || []), ...(c.sea || [])].filter((x) => ids.has(x)))].sort();
  const since = new Map([['NZL', 0]]), immuneUntil = new Map(Object.entries(cfg.immuneUntil || {})), log = [], rec = [], done = new Set();
  const immune = { has: (id, day) => immuneUntil.has(id) && immuneUntil.get(id) >= day, add: (id, until) => immuneUntil.set(id, until) };
  const hubNear = (id) => link[id].some((n) => since.has(n));
  const defChips = (id, day, kind) => {   // the chips a defender holds: SCREENING for the busy airports always; from the council (day COUNCIL_DAY) ALERT +1 for every country, LOCKDOWN +2 instead where a neighbour is already green
    const chips = [], c = by[id];
    if (HUBS.includes(id)) chips.push({ name: 'SCREENING', v: 1 });
    if (day >= COUNCIL_DAY) { if (hubNear(id)) chips.push({ name: 'LOCKDOWN', v: C.lock ?? 2 }); else chips.push({ name: 'ALERT', v: C.alert ?? 1 }); }
    if (HIGH.has(id)) chips.push({ name: 'HIGH GROUND', v: 1 });
    if (!c.land || c.land.length === 0) if (kind !== 'air') chips.push({ name: 'ISLAND', v: 1 });
    return chips;
  };
  const atkChips = (id) => (by[id].pop > 100e6 ? [{ name: 'HORDE', v: 1 }] : []);
  const sum = (a) => a.reduce((s, x) => s + x.v, 0);
  for (let day = 1; day <= days; day++) {
    const duels = [], today = []; const fallen = new Set(), hit = new Set();
    // 1. the story stands of the day: each one happens on the first day (from f.after) when a suitable attacker exists
    for (const f of forced) {
      if (done.has(f.key) || day < f.after || since.has(f.def)) continue;
      const okAtt = (n) => since.has(n) && since.get(n) < day && !(f.not || []).includes(n);
      let att = f.att && okAtt(f.att) ? f.att : null, kind = null;
      if (!att && !f.airOnly) { const cand = link[f.def].filter(okAtt); if (cand.length) { att = cand.sort((a, b) => by[b].pop - by[a].pop)[0]; kind = link[f.def].includes(att) ? (by[f.def].land && by[f.def].land.includes(att) ? 'land' : 'sea') : 'land'; } }
      if (!att && (f.air || f.airOnly)) { const cand = HUBS.filter((h) => okAtt(h) && h !== f.def).sort(); if (cand.length) { att = cand[0]; kind = 'air'; } }
      if (!att) continue;
      kind = kind || (link[f.def].includes(att) ? 'land' : 'air');
      const cd = f.chipsDef || defChips(f.def, day, kind), ca = f.chipsAtk || atkChips(att), want = f.hold ? 'A' : 'B';
      const pred = f.pred || ((x) => x.attempts.length === 1 && x.winner === want && x.why === 'total' && Math.abs(x.attempts[0].A.total - x.attempts[0].B.total) <= (f.margin ?? 5) && x.attempts[0].A.nat >= 3 && x.attempts[0].B.nat >= 3 && x.attempts[0].A.nat <= 18 && x.attempts[0].B.nat <= 18);
      let res; if (f.fixedSeed) res = { seed: f.fixedSeed, ...duel(mulberry(f.fixedSeed), sum(cd), sum(ca)) }; else res = findDuelSeed(sum(cd), sum(ca), pred, (f.seed0 ?? 1) + day * 131 + f.def.charCodeAt(0) * 7 + f.def.charCodeAt(1));
      if (!res) throw new Error('no forced seed ' + f.key);
      const d = { day, key: f.key, def: f.def, att, kind, chipsA: cd, chipsB: ca, attempts: res.attempts, winner: res.winner, why: res.why, seed: res.seed, story: true, hidden: !!f.hidden }; duels.push(d); today.push(d); done.add(f.key); hit.add(f.def);
      if (res.winner === 'B') { since.set(f.def, day); fallen.add(f.def); } else immune.add(f.def, f.until ?? 99);
    }
    // 2. the day's random clashes
    const attackers = [...since.entries()].filter(([id, d]) => d < day).map(([id]) => id).sort().sort(() => r() - 0.5);
    for (const a of attackers) {
      const tgts = [];
      for (const x of link[a]) if (!since.has(x) && !immune.has(x, day) && r() < (C.p ?? 0.8)) tgts.push([x, by[a].land && by[a].land.includes(x) ? 'land' : 'sea']);
      if (HUBS.includes(a)) for (let k = 0; k < (C.flights ?? 1); k++) { const cand = HUBS.filter((h) => !since.has(h) && !immune.has(h, day) && h !== a); if (cand.length && r() < (C.air ?? 0.6)) tgts.push([cand[Math.floor(r() * cand.length)], 'air']); }
      for (const [tgt, kind] of tgts.slice(0, C.maxAtk ?? 4)) {
        if (hit.has(tgt) || since.has(tgt)) continue;   // one attack on a country per day, and nothing left to attack once it has fallen
        hit.add(tgt);
        const cd = defChips(tgt, day, kind), ca = atkChips(a), res = duel(r, sum(cd), sum(ca));
        const d = { day, def: tgt, att: a, kind, chipsA: cd, chipsB: ca, attempts: res.attempts, winner: res.winner, why: res.why }; duels.push(d); today.push(d);
        if (res.winner === 'B') since.set(tgt, day);
      }
    }
    rec.push({ day, duels, infected: [...since.keys()].length, newly: duels.filter((d) => d.winner === 'B').map((d) => d.def), held: duels.filter((d) => d.winner === 'A').length });
  }
  for (const f of forced) if (!f.optional && !done.has(f.key)) return null;
  return { seed, days: rec, since, immuneUntil, done };
}
export const countAt = (sim, day) => [...sim.since.values()].filter((d) => d <= day).length;
