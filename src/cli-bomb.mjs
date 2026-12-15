// node src/cli-bomb.mjs --seed 1        prints the run (every roll)       node src/cli-bomb.mjs --mc 200   pacing report over 200 seeds
import { loadWorld } from './load-world.mjs';
import { simulateBomb } from './bomb-sim.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const world = loadWorld(), name = (id) => world.countries.find((c) => c.id === id).name;
if (args.mc) {
  const n = +args.mc, rows = [];
  for (let s = 1; s <= n; s++) { const r = simulateBomb(world, { seed: s }), th = r.bombs.reduce((a, b) => a + b.throws.length, 0), far = r.bombs.reduce((a, b) => a + b.throws.filter((t) => t.far).length, 0); rows.push({ s, th, far, champ: r.champion }); }
  const avg = rows.reduce((a, r) => a + r.th, 0) / n; console.log(`seeds 1..${n}: throws per film avg ${avg.toFixed(0)} (min ${Math.min(...rows.map((r) => r.th))}, max ${Math.max(...rows.map((r) => r.th))}); far throws avg ${(rows.reduce((a, r) => a + r.far, 0) / n).toFixed(1)}`);
} else {
  const r = simulateBomb(world, { seed: +(args.seed || 1) });
  for (const b of r.bombs.slice(0, args.all ? 999 : 12)) { console.log(`#${b.n} (${b.still} in) bomb drops on ${name(b.start)}, fuse ${b.fuse}`); for (const t of b.throws) console.log(`   ${name(t.from)} -> ${name(t.to)}${t.far ? ' (far)' : ''}: ${t.pairs.map((p) => p.join('v')).join(' reroll ')}  ${t.caught ? 'CAUGHT' : 'DODGED'}`); console.log(`   ${name(b.exploded)} blows up`); }
  console.log('throws', r.bombs.reduce((a, b) => a + b.throws.length, 0), 'champion', name(r.champion));
}
