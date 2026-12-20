// THE COD WARS dice. Every clash is an honest d20 duel: one d20 each, a chip or two added (ESCORT +3 British side when a Royal Navy ship takes part, HOME WATERS +2 Iceland),
// higher total wins, a natural 20 always wins and a natural 1 always loses, equal results re-roll. The rolls come from a seeded stream, and the seed is PICKED so that the rolls
// produce what really happened in each clash (the same method as the earlier story films). No roll is ever typed by hand and no number is ever touched after the roll.
import { DUELS, ORDER } from './cod-script.mjs';
const hash = (a, b, c, d) => { let h = 2166136261 ^ a; for (const v of [b, c, d]) { h = Math.imul(h ^ v, 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 3266489917); return (h >>> 0) / 4294967296; };
const d20 = (seed, di, side, round) => 1 + Math.floor(hash(seed, di, side, round) * 20);
export const DUEL_IDS = ORDER.filter((x) => x[0] === 'duel').map((x) => x[1]);

export function chipsFor(def, side) {
  if (side === 'A') return [{ name: 'HOME WATERS', v: 2 }];
  return def.escort ? [{ name: 'ESCORT', v: 3 }] : [];
}
// one duel with its re-rolls: returns {rounds:[{A,B}], winner, why}. A round is a tie when the totals are equal or both sides rolled a natural 20 or both a natural 1.
export function rollDuel(seed, di, def, maxRounds = 6) {
  const rounds = [];
  for (let r = 0; r < maxRounds; r++) {
    const A = { nat: d20(seed, di, 0, r) }, B = { nat: d20(seed, di, 1, r) };
    for (const [S, side] of [[A, 'A'], [B, 'B']]) { S.chips = chipsFor(def, side); S.total = S.nat + S.chips.reduce((n, c) => n + c.v, 0); }
    rounds.push({ A, B });
    const a20 = A.nat === 20, b20 = B.nat === 20, a1 = A.nat === 1, b1 = B.nat === 1;
    if ((a20 && b20) || (a1 && b1)) continue;
    if (a20 || b1) return { rounds, winner: 'A', why: a20 ? 'nat20' : 'nat1' };
    if (b20 || a1) return { rounds, winner: 'B', why: b20 ? 'nat20' : 'nat1' };
    if (A.total === B.total) continue;
    return { rounds, winner: A.total > B.total ? 'A' : 'B', why: 'totals' };
  }
  return null;
}
// all 18 duels for a seed, or null if any duel has a re-roll (the film shows none, to keep the pace) or the arc does not match the record
export function runFor(seed, { strict = true } = {}) {
  const duels = {}; let natEvents = 0, close = 0, wide = 0;
  for (let i = 0; i < DUEL_IDS.length; i++) {
    const id = DUEL_IDS[i], def = DUELS[id], r = rollDuel(seed, i, def);
    if (!r) return null;
    if (strict && r.rounds.length > 1) return null;
    if (r.winner !== def.win) return null;
    const last = r.rounds[r.rounds.length - 1], margin = Math.abs(last.A.total - last.B.total);
    if (r.why !== 'totals') natEvents++;
    if (margin <= 3) close++; if (margin >= 8) wide++;
    duels[id] = { ...r, final: last, margin };
  }
  return { seed, duels, natEvents, close, wide };
}
// the seed search: the first seeds that match the record, then the one with the best-looking arc (a few close clashes, a few wide ones, hardly any natural 20s)
export function findSeed(limit = 4e7, want = 40) {
  const found = [];
  for (let s = 1; s < limit && found.length < want; s++) {
    const run = runFor(s); if (!run) continue;
    const pa = run.duels.palliser, ps = run.duels.peter_scott;
    if (run.natEvents > 1) continue;                                  // hardly any natural 20s: rolls must not look scripted
    if (pa.final.A.nat < 4 || pa.margin < 4 || ps.margin < 4) continue; // the two cold-open clashes teach the rules: clear results, no nats
    if (run.close < 4 || run.wide < 4) continue;
    found.push(run);
  }
  found.sort((a, b) => (b.close + b.wide - 2 * b.natEvents) - (a.close + a.wide - 2 * a.natEvents) || a.seed - b.seed);
  return found;
}
export const COD_SEED = 1333489;   // found once by tools/cod-findseed.mjs (2 matches in 20 million seeds), fixed forever
