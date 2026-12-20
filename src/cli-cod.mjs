// node src/cli-cod.mjs [--seed N] [--json out.json]   builds the film data and prints the running order with the real rolls (the history check)
import fs from 'node:fs';
import { loadWorld } from './load-world.mjs';
import { buildCodFilm } from './film-cod.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const film = buildCodFilm(loadWorld(), args.seed ? { seed: +args.seed } : {});
const mm = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
console.log(`THE COD WARS  seed ${film.seed}  ${film.duration.toFixed(1)} s (${(film.duration / 60).toFixed(1)} min)  ${film.beats.length} beats  ${film.events.length} events`);
for (const b of film.beats) console.log(`${mm(b.t0)}  ${b.dur.toFixed(1).padStart(5)} s  ${b.type.padEnd(9)} ${b.id || ''}${b.cold ? ' (cold)' : ''}${b.type === 'duel' ? '  ' + b.rolls.A.pill + '  |  ' + b.rolls.B.pill + '  -> ' + b.rolls.winner : ''}`);
for (const a of film.acts) console.log(`act ${a.n} ${mm(a.t0)} ${a.name}`);
if (args.json) fs.writeFileSync(args.json, JSON.stringify(film));
