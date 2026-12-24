// node tools/plan-shorts-zombie.mjs [--part 1] [--n 11] [--min 60] [--max 115] [--json docs/shorts-plan-zombie-p1.json]   split a part into 9:16 shorts at beat boundaries (each starts on an act card, a new day or a face-off scene; 60-115 s)
import fs from 'node:fs';
import { loadWorld } from '../src/load-world.mjs';
import { buildZombieFilm } from '../src/film-zombie.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1]]]) : a), []));
const N = +(args.n || 11), MIN = +(args.min || 60), MAX = +(args.max || 115), PART = +(args.part || 1);
const film = buildZombieFilm(loadWorld(), { part: PART }), end = film.beats.find((b) => b.type === 'end'), T = end.t1;
const dayOf = (b) => ((b.tag || '').match(/DAY (\d+)/) || [])[1] || '', actAt = new Set((film.acts || []).map((a) => film.beats[a.beat].t0));
const prevDay = (i) => { for (let j = i - 1; j >= 0; j--) if (dayOf(film.beats[j])) return dayOf(film.beats[j]); return ''; };
// first choice: t = 0, an act card, a story scene that leads into a face-off, or the first scene of a new day; second choice (penalised): any other scene change
const starts = film.beats.filter((b, i) => b.t0 === 0 || actAt.has(b.t0) || (b.type === 'set' && film.beats[i + 1] && film.beats[i + 1].type === 'duel') || (i > 0 && b.type === 'set' && dayOf(b) && dayOf(b) !== prevDay(i))).map((b) => b.t0);
const okOther = film.beats.filter((b) => b.t0 > 0 && b.type !== 'end' && b.type !== 'map').map((b) => b.t0);
const pts = [...new Set([...starts, ...okOther, T])].sort((a, b) => a - b); const K = pts.length, pref = new Set(starts);
const L = T / N, INF = 1e18, dp = Array.from({ length: N + 1 }, () => Array(K).fill(INF)), from = Array.from({ length: N + 1 }, () => Array(K).fill(-1)); dp[0][0] = 0;
for (let k = 1; k <= N; k++) for (let i = 1; i < K; i++) for (let j = 0; j < i; j++) { const len = pts[i] - pts[j]; if (len < MIN || len > MAX || dp[k - 1][j] >= INF) continue; const c = dp[k - 1][j] + (len - L) ** 2 + (pref.has(pts[j]) ? (actAt.has(pts[j]) ? -150 : 0) : 1500); if (c < dp[k][i]) { dp[k][i] = c; from[k][i] = j; } }
if (dp[N][K - 1] >= INF) { console.error('no plan with', N, 'shorts'); process.exit(1); }
const segs = []; for (let k = N, i = K - 1; k > 0; k--) { const j = from[k][i]; segs.unshift({ t0: pts[j], t1: pts[i] }); i = j; }
const names = (t0, t1) => film.beats.filter((b) => b.t0 >= t0 - 1e-6 && b.t0 < t1 - 1e-6).map((b) => b.id || b.tag || b.type);
// a short under 61 s borrows up to 1.2 s from the start of the next beat (the picture fades out at the end), so it is safely over a minute
segs.forEach((s) => { if (s.t1 - s.t0 < 61) { s.pad = +(61.2 - (s.t1 - s.t0)).toFixed(2); s.t1 = +(s.t1 + s.pad).toFixed(3); } });
segs.forEach((s, i) => { s.n = i + 1; s.len = +(s.t1 - s.t0).toFixed(2); s.beats = names(s.t0, s.t1); });
if (args.json) fs.writeFileSync(args.json, JSON.stringify(segs, null, 1));
for (const s of segs) console.log(`short ${String(s.n).padStart(2, '0')}  ${s.t0.toFixed(1).padStart(6)} - ${s.t1.toFixed(1).padStart(6)}  ${s.len.toFixed(1)} s   ${s.beats.slice(0, 5).join(' | ')}${s.beats.length > 5 ? ' | ...' : ''}`);
