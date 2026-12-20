import { findSeed } from '../src/cod-sim.mjs';
const t0 = Date.now(), f = findSeed(+(process.argv[2] || 4e7), 40);
console.log(`${f.length} matching seeds in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const r of f.slice(0, 8)) console.log(r.seed, 'close', r.close, 'wide', r.wide, 'nat', r.natEvents, 'palliser', JSON.stringify([r.duels.palliser.final.A.nat, r.duels.palliser.final.B.nat]), 'peter', JSON.stringify([r.duels.peter_scott.final.A.nat, r.duels.peter_scott.final.B.nat]));
