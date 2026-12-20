// node src/audio-cod.mjs --from 0 --to 60 --out /tmp/a.wav [--fadeout 2.5] [--stats] [--only music|voice|sfx]
// Audio for THE COD WARS, built from the same film data as the picture (events + tension curve). A NEW score, unlike every earlier film (they are 4/4 with a kick and an arpeggio):
// a foghorn drone, a slow 6/8 sea-shanty tune in D dorian played on a whistle and a squeezebox, stomps and a hand drum only when the tension is high, a tolling bell on every
// collision and a ring sound that rises in pitch as the line moves out (4, 12, 50, 200 miles). The 29 August 1973 beat is silent: everything but a faint sea goes quiet.
import fs from 'node:fs';
import { loadWorld } from './load-world.mjs';
import { buildCodFilm } from './film-cod.mjs';
import * as S from './synth.mjs';
import { voiceFor, speak } from './voices.mjs';
const { SR, Track, rngS } = S;
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const world = loadWorld(), film = buildCodFilm(world, args.seed ? { seed: +args.seed } : {});
const from = +(args.from || 0), to = Math.min(film.duration, +(args.to || film.duration)), PAD = 3.5;
const tr = new Track(from, to), vf = voiceFor(world), hs = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const N = (sec) => Math.max(1, Math.round(sec * SR)), TAU = Math.PI * 2, mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const G = { voice: 4.6 };

// ---------------- the silent beat, the voices (music ducks under them) ----------------
const SIL = film.beats.filter((b) => b.type === 'silent').map((b) => [b.t0, b.t1]);
const quiet = (t) => { let k = 1; for (const [a, b] of SIL) { if (t >= a - 0.1 && t <= b + 0.1) return 0; if (t >= a - 0.9 && t < a - 0.1) k = Math.min(k, (a - 0.1 - t) / 0.8); else if (t > b + 0.1 && t < b + 0.9) k = Math.min(k, (t - b - 0.1) / 0.8); } return k; };
const VOICES = film.events.filter((e) => e.type === 'voice').map((e) => [e.t - 0.08, e.t + e.dur + 0.3]);
const duck = (t) => { if (!VOICES.length) return 1; let lo = 0, hi = VOICES.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (VOICES[m][0] <= t) lo = m; else hi = m - 1; } return t >= VOICES[lo][0] && t < VOICES[lo][1] ? 0.5 : 1; };

// ---------------- new sounds ----------------
// foghorn: two stacked saw tones through a lowpass with a slow swell, a little breath noise
function foghorn(f, dur, gain = 0.4) {
  const n = N(dur), o = new Float32Array(n); let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.9); p1 += f / SR; p2 += f * 1.5 * 1.002 / SR; p3 += f * 0.5 / SR; o[i] = (((p1 % 1) * 2 - 1) * 0.6 + ((p2 % 1) * 2 - 1) * 0.35 + ((p3 % 1) * 2 - 1) * 0.5) * e * gain; }
  return S.filt(o, 'lp', 520, 0.9);
}
// whistle: a pure-ish tone with vibrato and a breath of noise at the start
function whistle(f, dur, gain = 0.2) {
  const n = N(dur), o = new Float32Array(n), r = rngS(Math.round(f)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (dur - t) / 0.09)) * (0.85 + 0.15 * Math.sin(t * 5.5)); ph += f * (1 + 0.006 * Math.sin(t * 5.6 + 1) * Math.min(1, t * 3)) / SR; o[i] = (Math.sin(TAU * ph) + 0.18 * Math.sin(TAU * ph * 2) + 0.05 * Math.sin(TAU * ph * 3)) * e * gain + (r() * 2 - 1) * Math.exp(-t * 30) * gain * 0.12; }
  return S.filt(o, 'lp', 4200, 0.7);
}
// squeezebox: reedy saw pair, soft attack, slow tremolo
function squeeze(f, dur, gain = 0.1) {
  const n = N(dur), o = new Float32Array(n); let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.12) * Math.min(1, Math.max(0, (dur - t) / 0.25)) * (0.9 + 0.1 * Math.sin(t * 6.2)); p1 += f / SR; p2 += f * 1.007 / SR; o[i] = ((((p1 % 1) * 2 - 1) + ((p2 % 1) * 2 - 1)) * 0.5 + 0.4 * Math.sin(TAU * p1 * 2)) * e * gain; }
  return S.filt(o, 'lp', 1500, 0.8);
}
const stomp = (gain = 0.7) => { const a = S.thump(58, 0.34, gain, 0.55), b = S.filt(S.noise(N(0.05), 17), 'lp', 900, 0.7); for (let i = 0; i < b.length && i < a.length; i++) a[i] += b[i] * Math.exp(-i / SR * 70) * gain * 0.5; return a; };
const hand = (gain = 0.3) => { const n = N(0.14), x = S.filt(S.noise(n, 29), 'bp', 420, 1.3), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = x[i] * Math.exp(-i / SR * 28) * gain * 3; return o; };
const toll = (f, gain = 0.8) => S.bell(f, 3.2, gain);
const snip = () => { const o = S.ping(3200, 0.05, 0.4, 'sine'), w = S.filt(S.noise(N(0.18), 31), 'hp', 3000, 0.7), r = new Float32Array(N(0.3)); for (let i = 0; i < o.length; i++) r[i] += o[i]; for (let i = 0; i < w.length; i++) r[i] += w[i] * Math.exp(-i / SR * 24) * 0.5; return r; };
const ringTone = (nm) => { const f = 320 * Math.pow(nm / 4, 0.36), n = N(1.6), o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR, fr = f * (0.78 + 0.22 * Math.min(1, t / 0.9)); ph += fr / SR; o[i] = (Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * ph * 2.01) + 0.2 * Math.sin(TAU * ph * 3.02)) * Math.exp(-t * 1.9) * Math.min(1, t * 40) * 0.2; } return S.filt(o, 'lp', 5200, 0.7); };
// pencil on paper: bandpassed noise, chopped into short strokes, with a soft swell
const scribble = (dur, gain = 0.5, seed = 7) => { const n = N(dur), x = S.filt(S.noise(n, seed), 'bp', 2600, 1.1), y = S.filt(S.noise(n, seed + 1), 'hp', 5200, 0.7), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR, stroke = 0.55 + 0.45 * Math.abs(Math.sin(t * 17 + Math.sin(t * 3.1) * 2)), env = Math.min(1, t / 0.06) * Math.min(1, Math.max(0, (dur - t) / 0.12)); o[i] = (x[i] * 0.8 + y[i] * 0.25) * stroke * env * gain; } return o; };
const seaWash = (dur, seed) => { const n = N(dur), x = S.filt(S.noise(n, seed), 'lp', 700, 0.6), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = x[i] * (0.5 + 0.5 * Math.sin(t * 0.55 + seed)) * 0.07 * Math.min(1, t * 2) * Math.min(1, (dur - t) * 2); } return o; };

// ---------------- sound effects from events ----------------
for (const e of film.events) {
  if (e.t < from - PAD || e.t > to) continue; const at = e.t;
  if (args.only === 'music' || (args.only === 'voice' && e.type !== 'voice') || (args.only === 'sfx' && e.type === 'voice')) continue;
  const q = quiet(at); if (q <= 0 && e.type !== 'silent') continue;
  switch (e.type) {
    case 'voice': { const v = vf(e.id), w = speak(v, e.text, { gain: 0.5 }); tr.add(at, w, G.voice, ((hs(e.id) % 100) / 100 - 0.5) * 0.5); break; }
    case 'whoosh': tr.add(at, S.whoosh(e.big ? 0.8 : 0.4, 300, 2200, 5 + (hs(at) % 9), 0.45), 0.7 * q); break;
    case 'slide': tr.add(at, S.whoosh(0.4, 500, 1600, 41, 0.3), 0.6 * q); break;
    case 'dice': tr.add(at, S.dice(e.dur, hs(at) % 997, 0.9), 0.75 * q, -0.2); tr.add(at + 0.04, S.dice(e.dur - 0.05, (hs(at) % 997) + 3, 0.9), 0.55 * q, 0.25); break;
    case 'settle': tr.add(at, S.thump(210, 0.14, 0.55, 0.2), 0.8 * q); tr.add(at, S.ping(e.nat ? 1760 : 880, 0.18, 0.16, 'sine'), 0.7 * q); break;
    case 'result': {
      tr.add(at, S.thump(64, 0.7, 0.9, 0.5), 0.85 * q);
      if (e.ram) { tr.add(at + 0.18, toll(147, 0.9), 0.95 * q); tr.add(at + 0.18, S.boom(hs(at) % 40, 1.3, 0.5), 0.5 * q); }
      if (e.cut) { tr.add(at + 0.06, snip(), 0.9 * q); tr.add(at + 0.1, S.ping(1175, 0.4, 0.25, 'sine'), 0.7 * q); }
      tr.add(at + 0.05, S.chime(e.winner === 'A' ? [440, 554, 659] : [392, 466, 587], 1.2, 0.22, 0.09), 0.7 * q, e.winner === 'A' ? -0.2 : 0.2);
      break;
    }
    case 'ring': tr.add(at, ringTone(e.nm), 0.9 * q); if (e.dur > 0) tr.add(at, scribble(e.dur, 0.55, hs(at) % 90 + 1), 0.9 * q, -0.15); break;
    case 'alarm': tr.add(at, S.alarm(1.1, 0.2), 0.8 * q); tr.add(at, S.thump(60, 0.8, 0.7), 0.8 * q); break;
    case 'titlehit': tr.add(at, S.thump(46, 1.8, 1.0, 0.6), 0.95); tr.add(at, S.boom(7, 2.4, 0.8), 0.8); tr.add(at, S.stinger([147, 220, 294, 370], 3.2, 0.5), 0.85); tr.add(at, foghorn(73.4, 3.4, 0.5), 0.9); tr.add(at + 0.05, S.whoosh(0.8, 400, 3500, 66, 0.5), 0.6); break;
    case 'actcard': tr.add(at, foghorn(e.n === 5 ? 98 : 73.4, 3.4, 0.5), 0.9 * q); tr.add(at, S.riser(1.4, 0.45), 0.6 * q); tr.add(at + 1.3, toll(293.7, 0.5), 0.7 * q); break;
    case 'wave': tr.add(at, S.riser(1.6 * e.n + 1.2, 0.5), 0.7 * q); tr.add(at, scribble(e.n === 2 ? 6.5 : 3, 0.5, 31), 0.8 * q); if (e.n === 2) tr.add(at + 1.5, scribble(5, 0.4, 47), 0.6 * q, 0.3); tr.add(at + 1.4, S.chime([587, 740, 880, 1175], 1.8, 0.22, 0.1), 0.8 * q); break;
    case 'silent': tr.add(at, seaWash(Math.max(1, (film.beats.find((b) => b.type === 'silent').dur)), 4), 1); break;
    case 'supper': tr.add(at + 2.8, S.chime([523, 659, 784, 1047], 2.2, 0.25, 0.14), 0.8 * q); break;
    case 'theend': tr.add(at, toll(147, 0.9), 0.95); tr.add(at, S.stinger([147, 220, 294], 3.6, 0.5), 0.8); tr.add(at, foghorn(73.4, 4.2, 0.45), 0.9); break;
    case 'subscribe': tr.add(at, S.chime([784, 1047, 1319], 1.6, 0.28, 0.12), 0.8); break;
  }
}
// sea wash under every beat with ships on the water
for (const b of film.beats) if (['duel', 'sea', 'title'].includes(b.type) && b.t1 > from && b.t0 < to && quiet(b.t0 + 0.5) > 0) tr.add(b.t0, seaWash(b.dur, 3 + (hs(b.id || b.type) % 7)), 0.8);

// ---------------- music ----------------
if (!args.only || args.only === 'music') {
  const BAR = 1.6667, EIGHTH = BAR / 6, ROOTS = [38, 38, 36, 38, 41, 36, 43, 38], PHRASE = [
    [[69, 3], [67, 1], [65, 1], [64, 1]], [[62, 3], [65, 3]], [[67, 3], [65, 1], [64, 1], [62, 1]], [[64, 4], [null, 2]],
    [[69, 3], [72, 1], [71, 1], [69, 1]], [[67, 3], [69, 3]], [[65, 2], [67, 1], [65, 1], [64, 1], [62, 1]], [[62, 6]]];
  const TK = film.tension, tensionAt = (t) => { let lo = 0, hi = TK.length - 1; if (!TK.length || t < TK[0].t) return 0.3; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (TK[m].t <= t) lo = m; else hi = m - 1; } const cur = TK[lo].v, prev = lo ? TK[lo - 1].v : cur, k = Math.min(1, (t - TK[lo].t) / 1.4); return prev + (cur - prev) * k * k * (3 - 2 * k); };
  const actOf = (t) => { let n = 1; for (const a of film.acts) if (a.t0 <= t) n = a.n; return n; };
  const START = 0.3, bars = Math.ceil((film.duration - START) / BAR), m0 = Math.max(0, Math.floor((from - START - 4) / BAR)), m1 = Math.min(bars, Math.ceil((to - START) / BAR) + 1);
  // the drone runs under everything, swelling with the tension
  for (let k = Math.floor((from - 3) / 6); k * 6 < to; k++) { const t0 = Math.max(0, k * 6); if (t0 + 7 < from) continue; const tn = tensionAt(t0 + 3), g = quiet(t0 + 3) * duck(t0 + 3) * (t0 < 0.1 ? 0.5 : 1); tr.add(t0, foghorn(36.7 * 2, 7, 0.07 + 0.05 * tn), 0.9 * g); tr.add(t0, foghorn(55, 7, 0.04 + 0.03 * tn), 0.8 * g, 0.2); }
  for (let bar = m0; bar < m1; bar++) {
    const tb = START + bar * BAR; if (tb + BAR < from - 1 || tb > to) continue;
    const act = actOf(tb), tn = tensionAt(tb), qd = quiet(tb) * duck(tb); if (qd <= 0) continue;
    const bi = bar % 8, root = ROOTS[bi], oct = act === 5 ? 12 : 0, major = act === 5 && bi >= 6;
    // chord pad: root, fifth and (minor or major) third on the squeezebox from act 2, held for the bar
    if (act >= 2) for (const [d, p] of [[0, -0.3], [7, 0.3], [major ? 16 : 15, 0]]) tr.add(tb, squeeze(mtof(root + 24 + d - (d === 15 || d === 16 ? 12 : 0)), BAR + 0.15, 0.032 + 0.02 * tn), qd, p);
    // the tune: whistle in acts 1 and 5, whistle plus an octave squeezebox echo in acts 3 and 4, from the second pass in act 2
    const lead = PHRASE[bi]; let e8 = 0;
    for (const [m, len] of lead) { if (m != null && (act !== 2 || bar >= 8)) { const n = major && m === 64 ? 66 : m, ts = tb + e8 * EIGHTH; tr.add(ts, whistle(mtof(n + oct), len * EIGHTH * 0.94, 0.11 + 0.04 * tn), qd * (tn < 0.2 ? 0.6 : 1), 0.12); if (act === 3 || act === 4) tr.add(ts + 0.02, squeeze(mtof(n - 12), len * EIGHTH * 0.9, 0.05), qd, -0.25); } e8 += len; }
    // stomps and hand drum only when the tension is up
    if (tn >= 0.5) { tr.add(tb, stomp(0.6 + 0.2 * tn), qd); tr.add(tb + 3 * EIGHTH, stomp(0.4 + 0.2 * tn), qd); }
    if (tn >= 0.68) for (const k of [2, 5]) tr.add(tb + k * EIGHTH, hand(0.2 + 0.1 * tn), qd, k === 2 ? -0.2 : 0.2);
    // bass: root on the first beat, fifth on the second
    if (tn >= 0.3 || act >= 2) { tr.add(tb, S.ping(mtof(root), BAR * 0.5, 0.2, 'sine'), qd * 0.9); tr.add(tb + 3 * EIGHTH, S.ping(mtof(root + 7), BAR * 0.45, 0.14, 'sine'), qd * 0.8); }
  }
}

// ---------------- master ----------------
const fadeOut = +(args.fadeout || 0), n = tr.n; let pk = 0, sq = 0;
for (let i = 0; i < n; i++) {
  const t = from + i / SR; let g = 1;
  if (fadeOut && t > to - fadeOut) g = Math.max(0, (to - t) / fadeOut);
  if (from < 0.001 && t < 0.01) g *= t / 0.01;
  const l = Math.tanh(tr.L[i] * 0.9) * 0.9 * g, r = Math.tanh(tr.R[i] * 0.9) * 0.9 * g; tr.L[i] = l; tr.R[i] = r; pk = Math.max(pk, Math.abs(l), Math.abs(r)); sq += l * l + r * r;
}
S.writeWav(args.out || '/tmp/audio.wav', tr, fs);
if (args.stats) console.log(`audio ${from}-${to}s  peak ${pk.toFixed(2)}  rms ${(20 * Math.log10(Math.sqrt(sq / (2 * n)) + 1e-9)).toFixed(1)} dB`);
