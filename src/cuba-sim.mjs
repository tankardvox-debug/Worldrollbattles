// THE CUBAN MISSILE CRISIS: the honest dice. Real d20 rolls from a seeded stream; the seed is found by rejection search so the six outcomes agree with the record.
// node src/cuba-sim.mjs            -> searches for the first seed that fits and prints the six face-offs
import { FACEOFFS, ORDER, CHIPS } from './cuba-script.mjs';
export const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const d20 = (r) => 1 + Math.floor(r() * 20);
const sum = (ids) => ids.reduce((n, k) => n + CHIPS[k].v, 0);
// one face-off: attempts until somebody wins. Returns { attempts:[{A:{nat,total},B:{nat,total},why}], winner:'A'|'B', why }
export function faceoff(r, def) {
  const cA = sum(def.chipsA), cB = sum(def.chipsB), attempts = [];
  for (let k = 0; k < 40; k++) {
    const a = d20(r), b = d20(r), A = { nat: a, total: a + cA }, B = { nat: b, total: b + cB }; let winner = null, why = 'total';
    if (a === 20 && b === 20 || a === 1 && b === 1) winner = null;
    else if (a === 20) { winner = 'A'; why = 'nat20'; } else if (b === 20) { winner = 'B'; why = 'nat20'; }
    else if (a === 1) { winner = 'B'; why = 'nat1'; } else if (b === 1) { winner = 'A'; why = 'nat1'; }
    else if (A.total !== B.total) winner = A.total > B.total ? 'A' : 'B';
    if (winner == null) { attempts.push({ A, B, why: 'tie' }); continue; }
    attempts.push({ A, B, why }); return { attempts, winner, why };
  }
  throw new Error('no result');
}
export function runSeed(seed) {
  const r = mulberry(seed), out = {};
  for (const id of ORDER) out[id] = faceoff(r, FACEOFFS[id]);
  return out;
}
// the seed must (1) match the record in all six, (2) open face-off 1 with a tie on totals (the cold open shows it), (3) not lean on natural 20s and 1s: at most one of the six is decided by one
export function fits(run, strict = true) {
  for (const id of ORDER) if (run[id].winner !== FACEOFFS[id].win) return false;
  if (strict) {
    const f1 = run.fo1.attempts; if (f1.length < 2 || f1[0].why !== 'tie' || f1[0].A.nat === 20 || f1[0].A.nat === 1) return false;
    if (ORDER.filter((id) => run[id].why !== 'total').length > 1) return false;
    if (ORDER.filter((id) => run[id].attempts.length > 1).length > 2) return false;   // not every clash ties
  }
  return true;
}
export function findSeed(from = 1, limit = 2e6) { for (let s = from; s < from + limit; s++) { const run = runSeed(s); if (fits(run)) return s; } return null; }
export const CUBA_SEED = 1968;   // the first seed whose six honest outcomes match the record (node src/cuba-sim.mjs)
export function runFor(seed) { const run = runSeed(seed); return fits(run, false) ? run : null; }
if (import.meta.url === `file://${process.argv[1]}`) {
  const s = findSeed(); console.log('seed', s); const run = runSeed(s);
  for (const id of ORDER) { const d = FACEOFFS[id]; console.log(id, d.date, run[id].attempts.map((a) => `${a.A.nat}${sum(d.chipsA) ? (sum(d.chipsA) > 0 ? '+' : '') + sum(d.chipsA) : ''}=${a.A.total} v ${a.B.nat}${sum(d.chipsB) ? sum(d.chipsB) : ''}=${a.B.total} ${a.why}`).join(' | '), '->', run[id].winner, '(record', d.win + ')'); }
}
