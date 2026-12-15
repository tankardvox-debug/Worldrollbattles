// node src/cli-film.mjs --seed 7     summary of the timeline (durations per beat type, event counts)
import { loadWorld } from './load-world.mjs';
import { simulateBomb } from './bomb-sim.mjs';
import { buildBombFilm } from './film-bomb.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const world = loadWorld(), seed = +(args.seed || 1), run = simulateBomb(world, { seed }), film = buildBombFilm(world, run);
const by = {}; for (const b of film.beats) { by[b.type] ||= { n: 0, s: 0 }; by[b.type].n++; by[b.type].s += b.dur; }
console.log(`seed ${seed}: ${(film.duration / 60).toFixed(1)} min, ${film.beats.length} beats, ${film.events.length} events`);
for (const [k, v] of Object.entries(by)) console.log(`  ${k.padEnd(10)} ${String(v.n).padStart(4)} beats  ${(v.s / 60).toFixed(1)} min  avg ${(v.s / v.n).toFixed(1)} s`);
if (args.beats) for (const b of film.beats.slice(0, +args.beats)) console.log(b.t0.toFixed(2), b.t1.toFixed(2), b.type, b.c || b.holder || '', b.d || '', b.caught === undefined ? '' : b.caught ? 'caught' : 'dodged', b.last ? 'LAST' : '', (b.caps[b.caps.length - 1] || {}).text || '');
