// node src/audio-bomb.mjs --seed 7 --from 0 --to 60 --out /tmp/a.wav [--fadeout 2.5] [--stats]
// Audio for PASS THE BOMB, built from the same film timeline (events + tension curve). Unique music per film (key, mode, progression, motif, arrangement all come from the seed).
import fs from 'node:fs';
import { loadWorld } from './load-world.mjs';
import { simulateBomb } from './bomb-sim.mjs';
import { buildBombFilm } from './film-bomb.mjs';
import * as S from './synth.mjs';
import { voiceFor, speak } from './voices.mjs';
const { SR, Track, rngS } = S;

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const seed = +(args.seed || 7), world = loadWorld(), film = buildBombFilm(world, simulateBomb(world, { seed }));
const from = +(args.from || 0), to = Math.min(film.duration, +(args.to || film.duration)), PAD = 3.2;      // events starting up to PAD s before the window can ring into it
const tr = new Track(from, to), vf = voiceFor(world), hs = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------------- sound effects from events ----------------
const G = { voice: 4.6, sfx: 1 };
// music ducks while anyone is talking
const VOICES = film.events.filter((e) => e.type === 'voice').map((e) => [e.t - 0.08, e.t + e.dur + 0.25]);
const duck = (t) => { let lo = 0, hi = VOICES.length - 1; if (!VOICES.length) return 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (VOICES[m][0] <= t) lo = m; else hi = m - 1; } return t >= VOICES[lo][0] && t < VOICES[lo][1] ? 0.55 : 1; };
for (const e of film.events) {
  if (e.t < from - PAD || e.t > to) continue;
  const at = e.t;
  if (args.only === 'music' || (args.only === 'voice' && e.type !== 'voice') || (args.only === 'sfx' && e.type === 'voice')) continue;
  switch (e.type) {
    case 'hit': tr.add(at, S.thump(52, 1.4, 1.0, 0.6), 0.9); tr.add(at, S.whoosh(0.45, 4000, 400, 21, 0.9), 0.7); break;
    case 'riser': tr.add(at, S.riser(e.dur, 0.7), 0.85); break;
    case 'boomhit': tr.add(at, S.boom(9, 2.6, 1), 1.0); tr.add(at, S.stinger([110, 165, 220, 277], 2.4, 0.5), 0.8); break;
    case 'hop': tr.add(at, S.ping(700 + 95 * e.i, 0.06, 0.34), 0.7, ((e.i % 2) ? 0.3 : -0.3)); break;
    case 'lock': tr.add(at, S.ping(1175, 0.4, 0.34, 'sine'), 0.8); tr.add(at, S.ping(1568, 0.35, 0.2, 'sine'), 0.7); tr.add(at, S.thump(90, 0.3, 0.7), 0.7); break;
    case 'fuse': tr.add(at, S.sizzle(0.9, 3 + (hs(at) % 9), 0.34), 0.8); break;
    case 'voice': { const v = vf(e.id), w = speak(v, e.text, { gain: 0.5, ghost: !!e.dead }); tr.add(at, w, G.voice, ((hs(e.id) % 100) / 100 - 0.5) * 0.5); break; }
    case 'throw': tr.add(at, S.whoosh(0.4, 500, 3200, 5 + (hs(at) % 7), 0.8), 0.75); break;
    case 'dice': tr.add(at, S.dice(e.dur, hs(at) % 997, 0.9), 0.75, -0.2); tr.add(at + 0.04, S.dice(e.dur - 0.05, (hs(at) % 997) + 3, 0.9), 0.6, 0.25); break;
    case 'settle': tr.add(at, S.thump(210, 0.14, 0.55, 0.2), 0.8); tr.add(at, S.ping(e.nat ? 1760 : 880, 0.18, 0.18, 'sine'), 0.7); break;
    case 'pill': tr.add(at, e.caught ? S.thump(105, 0.28, 0.8, 0.35) : S.ping(1320, 0.28, 0.3, 'sine'), 0.9); if (!e.caught) tr.add(at + 0.07, S.ping(1760, 0.3, 0.22, 'sine'), 0.8); break;
    case 'flight': tr.add(at, e.back ? S.whoosh(0.3, 2200, 500, 19, 0.8) : S.whoosh(0.6, 400, 2400, 17, 0.9), 0.8); break;
    case 'bump': tr.add(at, S.thump(150, 0.16, 0.6, 0.25), 0.8); tr.add(at, S.ping(660, 0.12, 0.16, 'sine'), 0.6); break;
    case 'swap': tr.add(at, S.whoosh(0.34, 900, 300, 31, 0.5), 0.7, -0.4); tr.add(at, S.whoosh(0.34, 300, 900, 32, 0.5), 0.7, 0.4); break;
    case 'slide': tr.add(at, S.whoosh(0.28, 700, 1800, 41, 0.45), 0.6); break;
    case 'bell': tr.add(at, S.bell(587.3 * Math.pow(2, e.k * 2 / 12), 1.7, 0.7 + 0.12 * e.k), 0.95 + 0.1 * e.k, (e.k - 1) * 0.15); if (e.k === 0) tr.add(at, S.thump(70, 0.3, 0.4), 0.8); break;
    case 'flare': tr.add(at, S.alarm(1.5, 0.2), 0.9); break;
    case 'boom': tr.add(at, S.boom(hs(at) % 50, 2.6, 1), 1.0); tr.add(at, S.whoosh(0.8, 3000, 200, 51, 0.8), 0.45); break;
    case 'whoosh': tr.add(at, S.whoosh(0.5, 300, 2000, 61, 0.5), 0.7); break;
    case 'actcard': tr.add(at, S.riser(1.3, 0.6), 0.8); tr.add(at + 1.2, S.stinger([147, 220, 294, 370], 2.0, 0.6), 0.9); tr.add(at + 1.2, S.boom(77, 1.8, 0.7), 0.7); break;
    case 'win': tr.add(at, S.chime([523.3, 659.3, 784, 1046.5, 1318.5], 1.8, 0.4, 0.11), 0.9); tr.add(at + 0.1, S.stinger([262, 330, 392, 523], 2.6, 0.55), 0.8); break;
    case 'theend': tr.add(at, S.stinger([131, 196, 262, 330], 3.2, 0.5), 0.8); tr.add(at, S.thump(60, 1.2, 0.7), 0.8); break;
    case 'subscribe': tr.add(at, S.chime([784, 1046.5, 1318.5], 1.5, 0.3, 0.12), 0.8); break;
  }
}

// ---------------- music: unique per film, layers follow the tension curve ----------------
const R = rngS(seed * 7919 + 13), pick = (a) => a[Math.floor(R() * a.length)];
const MODES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11] };
const modeName = pick(Object.keys(MODES)), scale = MODES[modeName], root = 40 + Math.floor(R() * 12);     // MIDI 40..51 (E2..D#3)
const PROGS = [[0, 5, 2, 6], [0, 3, 4, 0], [0, 6, 5, 4], [0, 2, 5, 6], [0, 5, 3, 4], [0, 4, 5, 3]], prog = pick(PROGS);
const motif = Array.from({ length: 8 }, () => (R() < 0.3 ? -1 : Math.floor(R() * 5))), arpPat = pick([[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 3], [2, 1, 0, 1]]), pluckWave = pick(['tri', 'saw']), swing = R() < 0.4 ? 0.1 : 0;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12), degMidi = (d, oct = 0) => root + scale[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
const chordOf = (bar) => { const d = prog[bar % 4]; return [d, d + 2, d + 4, d + 7]; };
// tension: keyframes smoothed over 1.2 s
const TK = film.tension.slice().sort((a, b) => a.t - b.t);
const tensionAt = (t) => { let lo = 0, hi = TK.length - 1; if (!TK.length || t < TK[0].t) return 0.3; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (TK[m].t <= t) lo = m; else hi = m - 1; } const cur = TK[lo].v, prev = lo ? TK[lo - 1].v : cur, k = Math.min(1, (t - TK[lo].t) / 1.2); return prev + (cur - prev) * k * k * (3 - 2 * k); };
// tempo grid per act (aligned to each act card start)
const actStarts = [{ t: 2.2, bpm: 96 }, ...film.beats.filter((b) => b.type === 'act').map((b) => ({ t: b.t0, bpm: 96 + 8 * b.act }))];
const MUSIC_FROM = 2.2, END = film.duration, beatLen = (b) => 60 / b.bpm;
const note = (kind, f, dur, gain) => {
  const n = Math.round(dur * SR), o = new Float32Array(n); let ph = 0, ph2 = 0;
  if (kind === 'bass') { for (let i = 0; i < n; i++) { const t = i / SR; ph += f / SR; o[i] = (Math.sin(2 * Math.PI * ph) * 0.8 + Math.sin(4 * Math.PI * ph) * 0.18) * Math.exp(-t * 3.2) * Math.min(1, t * 120) * gain; } }
  else if (kind === 'pluck') { for (let i = 0; i < n; i++) { const t = i / SR; ph += f / SR; const p = ph % 1, v = pluckWave === 'tri' ? 4 * Math.abs(p - 0.5) - 1 : (p * 2 - 1) * 0.6; o[i] = v * Math.exp(-t * 9) * Math.min(1, t * 400) * gain; } return S.filt(o, 'lp', 3600, 0.7, 700); }
  else if (kind === 'pad') { for (let i = 0; i < n; i++) { const t = i / SR; ph += f / SR; ph2 += f * 1.006 / SR; const v = ((ph % 1) * 2 - 1 + ((ph2 % 1) * 2 - 1)) * 0.5; o[i] = v * Math.min(1, t * 2.5) * Math.min(1, (dur - t) * 2.5) * gain; } return S.filt(o, 'lp', 900, 0.7); }
  else if (kind === 'lead') { for (let i = 0; i < n; i++) { const t = i / SR; ph += f * (1 + 0.004 * Math.sin(t * 6)) / SR; const v = ((ph % 1) * 2 - 1); o[i] = v * Math.exp(-t * 3.5) * Math.min(1, t * 90) * gain; } return S.filt(o, 'lp', 2400, 0.9); }
  else if (kind === 'kick') { for (let i = 0; i < n; i++) { const t = i / SR; ph += (48 + 90 * Math.exp(-t * 25)) / SR; o[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 11) * Math.min(1, t * 700) * gain; } }
  else if (kind === 'hat') { const nz = S.noise(n, 3); const x = S.filt(nz, 'hp', 7000, 0.7); for (let i = 0; i < n; i++) o[i] = x[i] * Math.exp(-i / SR * 55) * gain; return o; }
  else if (kind === 'clap') { const x = S.filt(S.noise(n, 5), 'bp', 1500, 0.8); for (let i = 0; i < n; i++) o[i] = x[i] * Math.exp(-i / SR * 22) * gain * 2.4; return o; }
  return o;
};
const mfade = (t) => Math.min(1, Math.max(0, (t - MUSIC_FROM) / 0.8)) * duck(t);
actStarts.forEach((a, ai) => {
  if (args.only && args.only !== 'music') return;
  const tEnd = ai + 1 < actStarts.length ? actStarts[ai + 1].t : END, bl = beatLen(a), t0 = a.t;
  if (tEnd < from - 4 || t0 > to) return;
  const barLen = 4 * bl, bars = Math.ceil((tEnd - t0) / barLen);
  for (let bar = 0; bar < bars; bar++) {
    const tb = t0 + bar * barLen; if (tb + barLen < from - 4 || tb > to) continue;
    const ch = chordOf(bar + ai * 2), tn = tensionAt(tb), mg = mfade(tb);
    if (mg <= 0) continue;
    // pad: always
    ch.slice(0, 3).forEach((d, k) => tr.add(tb, note('pad', mtof(degMidi(d, 2)), barLen + 0.2, 0.05 + 0.03 * tn), mg, (k - 1) * 0.35));
    for (let beat = 0; beat < 4; beat++) {
      const tt = tb + beat * bl, tn2 = tensionAt(tt), g = mfade(tt);
      if (tn2 >= 0.18 && (beat % 2 === 0 || tn2 > 0.7)) tr.add(tt, note('bass', mtof(degMidi(ch[0], -1)), bl * 1.6, 0.34), g);
      if (tn2 >= 0.3) for (let e = 0; e < 2; e++) { const idx = (beat * 2 + e), d = ch[arpPat[idx % 4] % 3] + (idx % 8 >= 4 ? 7 : 0), te = tt + e * bl / 2 + (e ? swing * bl : 0); tr.add(te, note('pluck', mtof(degMidi(d, 2)), 0.3, 0.1 + 0.05 * tn2), g, (idx % 2 ? 0.35 : -0.35)); }
      if (tn2 >= 0.5) tr.add(tt, note('kick', 0, 0.28, 0.5 + 0.15 * tn2), g);
      if (tn2 >= 0.62) for (let e = 0; e < 2; e++) tr.add(tt + e * bl / 2, note('hat', 0, 0.07, 0.07 + 0.05 * tn2), g, e ? 0.25 : -0.25);
      if (tn2 >= 0.76 && beat % 2 === 1) tr.add(tt, note('clap', 0, 0.2, 0.2), g);
      if (tn2 >= 0.58) { const mi = motif[(bar * 4 + beat) % 8]; if (mi >= 0 && (bar % 2 === 1 || tn2 > 0.85)) tr.add(tt, note('lead', mtof(degMidi(mi + 7, 1)), bl * 0.9, 0.11), g, 0.1); }
    }
  }
});

// ---------------- master ----------------
const fadeOut = +(args.fadeout || 0), n = tr.n; let pk = 0, sq = 0;
for (let i = 0; i < n; i++) {
  const t = from + i / SR; let g = 1;
  if (fadeOut && t > to - fadeOut) g = Math.max(0, (to - t) / fadeOut);
  if (from < 0.001 && t < 0.01) g *= t / 0.01;
  const l = Math.tanh(tr.L[i] * 0.9) * 0.9 * g, r = Math.tanh(tr.R[i] * 0.9) * 0.9 * g; tr.L[i] = l; tr.R[i] = r; pk = Math.max(pk, Math.abs(l), Math.abs(r)); sq += l * l + r * r;
}
S.writeWav(args.out || '/tmp/audio.wav', tr, fs);
if (args.stats) console.log(`audio ${from}-${to}s  key midi ${root} ${modeName}  prog ${prog}  peak ${pk.toFixed(2)}  rms ${(20 * Math.log10(Math.sqrt(sq / (2 * n)) + 1e-9)).toFixed(1)} dB`);
