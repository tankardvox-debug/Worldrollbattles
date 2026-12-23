// PATIENT ZERO: the story stands of Part 1 (forced duels, each from its own seed so the outcome fits the story WITHOUT leaning on natural 20s/1s) and the search for the run of the outbreak that gives the right shape.
// node src/zombie-story.mjs [N seeds]  -> prints the best runs
import { simulate, mulberry, duel, previewDuel, PREVIEW_DUEL } from './zombie-sim.mjs';
import { loadWorld } from './load-world.mjs';
const mid = (x, k = 5) => x.attempts.length === 1 && x.why === 'total' && x.attempts[0].A.nat >= 3 && x.attempts[0].B.nat >= 3 && x.attempts[0].A.nat <= 18 && x.attempts[0].B.nat <= 18 && Math.abs(x.attempts[0].A.total - x.attempts[0].B.total) <= k;
const wins = (w, k = 5) => (x) => x.winner === w && mid(x, k);
const pd = previewDuel();
export const FORCED = (cfg = {}) => [
  { key: 'changi', after: 1, def: 'SGP', att: 'NZL', air: true, chipsDef: PREVIEW_DUEL.chipA, chipsAtk: [], fixedSeed: pd.seed },
  { key: 'dubai', after: 1, def: 'ARE', att: 'NZL', air: true, pred: (x) => x.attempts.length === 2 && x.attempts[0].why === 'tie' && x.winner === 'B' && x.why === 'total' && x.attempts[1].A.nat >= 3 && x.attempts[1].B.nat >= 3 && x.attempts[1].A.nat <= 18 && x.attempts[1].B.nat <= 18 && x.attempts[0].A.nat >= 5 && x.attempts[0].A.nat <= 16 },
  { key: 'heathrow', after: 1, def: 'GBR', att: 'NZL', air: true, hold: true, pred: wins('A', 2), until: 6 },
  { key: 'jfk', after: 3, def: 'USA', att: 'ARE', air: true, pred: wins('B', 4) },
  { key: 'japan', after: 5, def: 'JPN', air: true, hold: true, pred: wins('A', 3), until: 99 },
  { key: 'canada', after: 6, def: 'CAN', att: 'USA', pred: wins('B', 4) },
  { key: 'brazil', after: 6, def: 'BRA', air: true, pred: wins('B', 5) },
  { key: 'poland', after: 7, def: 'POL', hold: true, pred: wins('A', 3), until: 99 },
  { key: 'heathrow2', after: 7, def: 'GBR', air: true, hold: true, pred: wins('A', 2), until: 99 },
  { key: 'switzerland', after: 9, def: 'CHE', hold: true, pred: wins('A', 3), until: 99 },
  { key: 'nepal', after: 9, def: 'NPL', hold: true, pred: wins('A', 3), until: 99 },
  { key: 'luxembourg', after: 13, cfgLast: true, def: 'LUX', pred: (x) => x.winner === 'B' && x.attempts.length === 1 && x.why === 'total' && x.attempts[0].A.nat >= 5 && x.attempts[0].B.nat >= 5 && x.attempts[0].A.nat <= 17 && x.attempts[0].B.nat <= 17 },
];
export const IMMUNE = { USA: 3, CAN: 5, BRA: 5, JPN: 4, POL: 6, CHE: 8, NPL: 8, LUX: 12 };
export const TARGET = { 3: [4, 7], 5: [7, 13], 8: [14, 28], 11: [34, 62], 13: [78, 105] };
export const CFGS = [{ p: 0.4, flights: 1, air: 0.5, lock: 1, alert: 1, maxAtk: 4 }, { p: 0.35, flights: 1, air: 0.5, lock: 2, alert: 1, maxAtk: 4 }, { p: 0.45, flights: 1, air: 0.5, lock: 2, alert: 1, maxAtk: 5 }, { p: 0.5, flights: 1, air: 0.4, lock: 2, alert: 1, maxAtk: 5 }, { p: 0.4, flights: 1, air: 0.6, lock: 1, alert: 1, maxAtk: 4, big: 40e6 }, { p: 0.5, flights: 1, air: 0.5, lock: 2, alert: 2, maxAtk: 5 }];
export function score(sim) { if (!sim) return 1e9; let s = 0; for (const [d, [lo, hi]] of Object.entries(TARGET)) { const v = sim.days[d - 1].infected, m = Math.sqrt(lo * hi); s += Math.abs(Math.log(v / m)) * 1.0 + (v < lo ? Math.log(lo / v) * 2 : v > hi ? Math.log(v / hi) * 2 : 0); } return s; }
export function runStory(world, seed, cfg, days = 13) { try { return simulate(world, seed, { days, cfg, forced: FORCED(), immuneUntil: IMMUNE }); } catch (e) { return null; } }
if (import.meta.url === `file://${process.argv[1]}`) {
  const world = loadWorld(), N = +(process.argv[2] || 300), best = [];
  CFGS.forEach((cfg, ci) => { for (let s = 1; s <= N; s++) { const sim = runStory(world, s, cfg); if (!sim) continue; best.push({ ci, s, sc: score(sim), curve: sim.days.map((d) => d.infected).join(',') }); } });
  best.sort((a, b) => a.sc - b.sc); console.log(best.length + ' valid runs'); for (const b of best.slice(0, 8)) console.log(JSON.stringify(b));
}
