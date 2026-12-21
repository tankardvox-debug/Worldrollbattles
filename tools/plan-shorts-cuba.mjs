// node tools/plan-shorts-cuba.mjs [--n 10] [--min 60] [--max 115]   split the film into shorts at beat boundaries (each starts on an act card, a new date or a face-off, 60-115 s)
import { loadWorld } from '../src/load-world.mjs';
import { buildCubaFilm } from '../src/film-cuba.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1]]]) : a), []));
const N = +(args.n || 10), MIN = +(args.min || 60), MAX = +(args.max || 115);
const film = buildCubaFilm(loadWorld(), {}), end = film.beats.find((b) => b.type === 'end'), T = end.t1;
const dateOf = (b) => ((b.tag || '').match(/\d\d\.\d\d\.\d{4}/) || [''])[0], actAt = new Set((film.acts || []).map((a) => film.beats[a.beat].t0));
const prevDate = (i) => { for (let j = i - 1; j >= 0; j--) if (dateOf(film.beats[j])) return dateOf(film.beats[j]); return ''; };
// first choice: an act card, a new date, or a face-off; second choice (penalised): any other scene change
const starts = film.beats.filter((b, i) => b.t0 === 0 || actAt.has(b.t0) || (film.beats[i + 1] && film.beats[i + 1].type === 'duel') || (i > 0 && b.type !== 'end' && dateOf(b) && dateOf(b) !== prevDate(i))).map((b) => b.t0);
const okOther = film.beats.filter((b) => b.t0 > 0 && b.type !== 'end').map((b) => b.t0);
const pts = [...new Set([...starts, ...okOther, T])].sort((a, b) => a - b); const K = pts.length, pref = new Set(starts);
// dp[k][i]: best cost to cover pts[0..i] with k segments (the last one ending at pts[i])
const L = T / N, INF = 1e18, dp = Array.from({ length: N + 1 }, () => Array(K).fill(INF)), from = Array.from({ length: N + 1 }, () => Array(K).fill(-1)); dp[0][0] = 0;
for (let k = 1; k <= N; k++) for (let i = 1; i < K; i++) for (let j = 0; j < i; j++) { const len = pts[i] - pts[j]; if (len < MIN || len > MAX || dp[k - 1][j] >= INF) continue; const c = dp[k - 1][j] + (len - L) ** 2 + (pref.has(pts[j]) ? (actAt.has(pts[j]) ? -150 : 0) : 1500); if (c < dp[k][i]) { dp[k][i] = c; from[k][i] = j; } }
if (dp[N][K - 1] >= INF) { console.error('no plan with', N, 'shorts'); process.exit(1); }
const segs = []; for (let k = N, i = K - 1; k > 0; k--) { const j = from[k][i]; segs.unshift({ t0: pts[j], t1: pts[i] }); i = j; }
const names = (t0, t1) => film.beats.filter((b) => b.t0 >= t0 - 1e-6 && b.t0 < t1 - 1e-6).map((b) => b.id || b.type);
// a short that comes out under 61 s borrows up to 1.2 s from the start of the next beat (the picture fades out at the end), so it is safely over a minute
segs.forEach((s) => { if (s.t1 - s.t0 < 61) { s.pad = +(61.2 - (s.t1 - s.t0)).toFixed(2); s.t1 = +(s.t1 + s.pad).toFixed(3); } });
segs.forEach((s, i) => { s.n = i + 1; s.len = +(s.t1 - s.t0).toFixed(2); s.beats = names(s.t0, s.t1); });
if (args.json) { await import('node:fs').then((fs) => fs.writeFileSync(args.json, JSON.stringify(segs, null, 1))); }
for (const s of segs) console.log(`short ${String(s.n).padStart(2, '0')}  ${s.t0.toFixed(1).padStart(6)} - ${s.t1.toFixed(1).padStart(6)}  ${s.len.toFixed(1)} s   ${s.beats.slice(0, 6).join(', ')}${s.beats.length > 6 ? ', ...' : ''}`);
