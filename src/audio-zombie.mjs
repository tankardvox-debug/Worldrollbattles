// node src/audio-zombie.mjs --part 1 [--preview] --from 0 --to 15 --out /tmp/a.wav [--fadeout 2.5] [--stats] [--only music|voice|sfx]
// Audio for PATIENT ZERO (the zombie series), built from the same film data as the picture (events + tension curve + beat moods). The music is its own score (src/music-zombie.mjs: a throbbing hum, a mistuned music box,
// glass harmonica, a formant choir, a plucked pulse, a heartbeat); the sound effects below are shared in spirit with the other films (dice, stamps, whooshes) with new ones for the tin, the infection and the aircraft.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadWorld } from './load-world.mjs';
import { buildZombieFilm } from './film-zombie.mjs';
import * as S from './synth.mjs';
import { voiceFor, speak } from './voices.mjs';
import { renderMusic, duckEnvelope, reverb } from './music-zombie.mjs';
const { SR, Track } = S;
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const world = loadWorld(), film = buildZombieFilm(world, { part: +(args.part || 1), preview: !!args.preview, ...(args.seed ? { seed: +args.seed } : {}) });
const from = +(args.from || 0), to = Math.min(film.duration, +(args.to || film.duration)), PAD = 3.5;
const tr = new Track(from, to), vf = voiceFor(world), hs = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const N = (sec) => Math.max(1, Math.round(sec * SR)), TAU = Math.PI * 2;
const VOICES = film.events.filter((e) => e.type === 'voice').map((e) => [e.t - 0.08, e.t + e.dur + 0.3]);
const duck = (t) => (VOICES.some(([a, b]) => t >= a && t < b) ? 0.55 : 1);

// ---------------- new sounds ----------------
// a clock tick: a short woody click (band-passed noise plus a fast-dying sine); the "tock" is lower
const tick = (hi, gain = 0.5) => { const n = N(0.09), nz = S.filt(S.noise(n, hi ? 5 : 9), 'bp', hi ? 2100 : 1400, 1.6), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (nz[i] * 0.9 + Math.sin(TAU * (hi ? 1500 : 1050) * t) * 0.6) * Math.exp(-t * 62) * gain; } return o; };
// sonar: a round sine ping that sinks a little in pitch; the echoes come from adding it again, quieter and filtered
const sonar = (f = 1180, gain = 0.3) => { const n = N(2.6), o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += f * (1 - 0.04 * (1 - Math.exp(-t * 3))) / SR; o[i] = Math.sin(TAU * ph) * Math.exp(-t * 2.3) * Math.min(1, t * 400) * gain + Math.sin(TAU * ph * 2) * Math.exp(-t * 5) * gain * 0.12; } return o; };
const echo = (x, g) => S.filt(x, 'lp', 1500, 0.7).map((v) => v * g);
// a soft pad tone: two slightly detuned triangle waves and a sine an octave down, a slow swell, low-passed
const pad = (f, dur, gain = 0.05) => { const n = N(dur), o = new Float32Array(n); let p1 = 0, p2 = 0, p3 = 0; for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.9) * Math.min(1, Math.max(0, (dur - t) / 1.1)); p1 += f / SR; p2 += f * 1.004 / SR; p3 += f * 0.5 / SR; o[i] = ((4 * Math.abs(p1 % 1 - 0.5) - 1) * 0.5 + (4 * Math.abs(p2 % 1 - 0.5) - 1) * 0.5 + Math.sin(TAU * p3) * 0.6) * e * gain; } return S.filt(o, 'lp', 780, 0.7); };
// a telephone bell: two close tones gated at about 26 Hz, two rings with a pause between
const phone = (gain = 0.16) => { const n = N(1.5), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR, ring = (t % 0.75) < 0.42 ? 1 : 0, gate = 0.5 + 0.5 * Math.sin(TAU * 26 * t), env = ring * Math.min(1, (t % 0.75) / 0.01) * Math.min(1, Math.max(0, (0.42 - (t % 0.75)) / 0.04)); o[i] = (Math.sin(TAU * 1180 * t) + 0.8 * Math.sin(TAU * 1330 * t)) * gate * env * gain; } return S.filt(o, 'lp', 3600, 0.7); };
const shutter = (gain = 0.5) => { const o = new Float32Array(N(0.3)), c = (at, g) => { const x = S.filt(S.noise(N(0.04), 21 + at * 100), 'bp', 2400, 1.1); for (let i = 0; i < x.length; i++) o[N(at) + i] += x[i] * Math.exp(-i / SR * 90) * g; }; c(0, gain); c(0.07, gain * 0.7); const th = S.thump(170, 0.12, gain * 0.5, 0.3); for (let i = 0; i < th.length; i++) o[i] += th[i]; return o; };
const prop = (dur, gain = 0.2) => { const n = N(dur), o = new Float32Array(n), w = S.filt(S.noise(n, 13), 'lp', 600, 0.7); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (dur - t) / 0.35)); p += 64 / SR; o[i] = (Math.sin(TAU * p) * (0.6 + 0.4 * Math.sin(TAU * 13 * t)) + 0.45 * Math.sin(TAU * p * 2.01) + w[i] * 0.5) * e * gain; } return S.filt(o, 'lp', 900, 0.7); };
const scribble = (dur, gain = 0.4, seed = 7) => { const n = N(dur), x = S.filt(S.noise(n, seed), 'bp', 2400, 1.0), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR, stroke = 0.55 + 0.45 * Math.abs(Math.sin(t * 17 + Math.sin(t * 3.1) * 2)), env = Math.min(1, t / 0.06) * Math.min(1, Math.max(0, (dur - t) / 0.12)); o[i] = x[i] * stroke * env * gain * 0.8; } return o; };
const flip = () => { const w = S.whoosh(0.16, 900, 2200, 33, 0.2), t = tick(true, 0.35), o = new Float32Array(w.length); for (let i = 0; i < w.length; i++) o[i] = w[i]; for (let i = 0; i < t.length; i++) o[N(0.08) + i] += t[i]; return o; };

// ---------------- sound effects from events ----------------
for (const e of film.events) {
  if (e.t < from - PAD || e.t > to) continue; const at = e.t;
  if (args.only === 'music' || (args.only === 'voice' && e.type !== 'voice') || (args.only === 'sfx' && e.type === 'voice')) continue;
  switch (e.type) {
    case 'voice': { const v = vf(e.id), w = speak(v, e.text, { gain: 0.5 }); tr.add(at, w, 4.6, ((hs(e.id) % 100) / 100 - 0.5) * 0.5); break; }
    case 'whoosh': tr.add(at, S.whoosh(e.big ? 0.8 : 0.45, 300, 2000, 5 + (hs(at) % 9), 0.4), 0.55); break;
    case 'scribble': tr.add(at, scribble(e.dur, 0.5, hs(at) % 90 + 1), 0.9, -0.15); break;
    case 'sonar': { const x = sonar(1180, 0.3); tr.add(at, x, 0.9, -0.2); tr.add(at + 0.55, echo(x, 0.38), 0.8, 0.2); tr.add(at + 1.1, echo(x, 0.16), 0.8, -0.1); break; }
    case 'pop': tr.add(at, S.ping(520 + e.n * 700, 0.2, 0.22, 'sine'), 0.7, e.n * 0.8 - 0.4); break;
    case 'dice': tr.add(at, S.dice(e.dur, hs(at) % 997, 0.9), 0.7, -0.2); tr.add(at + 0.04, S.dice(e.dur - 0.05, (hs(at) % 997) + 3, 0.9), 0.5, 0.25); break;
    case 'settle': tr.add(at, S.thump(210, 0.14, 0.5, 0.2), 0.75); tr.add(at, S.ping(880, 0.18, 0.14, 'sine'), 0.65); break;
    case 'tie': tr.add(at, S.thump(82, 0.6, 0.8, 0.4), 0.9); tr.add(at + 0.26, S.thump(73.4, 0.8, 0.8, 0.4), 0.9); tr.add(at, S.bell(196, 2.0, 0.3), 0.6); break;
    case 'plane': tr.add(at, prop(e.dur, 0.2), 0.9, 0.1); break;
    case 'shutter': tr.add(at, shutter(0.5), 0.8, 0.1); break;
    case 'pulse': { const x = sonar(780, 0.24); tr.add(at, x, 0.9); tr.add(at + 0.62, x, 0.6); tr.add(at + 0.62 * 2, x, 0.4); break; }
    case 'phone': tr.add(at, phone(0.16), 0.9, -0.1); break;
    case 'flip': tr.add(at, flip(), 0.8, (hs(at) % 3 - 1) * 0.25); break;
    case 'stamp': { const x = S.filt(S.noise(N(0.07), 31), 'bp', 1700, 1.1), c = new Float32Array(x.length); for (let i = 0; i < x.length; i++) c[i] = x[i] * Math.exp(-i / SR * 75) * 0.55; tr.add(at, S.thump(120, 0.24, 0.9, 0.3), 0.9); tr.add(at + 0.005, c, 0.7); break; }
    case 'check': if (e.n > 0.5) { tr.add(at, S.ping(880, 0.14, 0.13, 'sine'), 0.7, -0.2); tr.add(at + 0.07, S.ping(1320, 0.16, 0.11, 'sine'), 0.7, -0.2); } else tr.add(at, S.ping(440, 0.14, 0.1, 'sine'), 0.6, 0.2); break;
    case 'lamp': tr.add(at, S.thump(70, 0.4, 0.6, 0.25), 0.7); tr.add(at + 0.02, S.ping(330, 0.3, 0.1, 'sine'), 0.6); break;
    case 'sting': tr.add(at, S.bell(220, 2.2, 0.35), 0.7); tr.add(at, S.thump(55, 0.9, 0.7, 0.3), 0.7); break;
    case 'reelriser': tr.add(at, S.riser(e.dur, 0.3, 7), 0.7); break;
    case 'cut': tr.add(at, S.whoosh(0.22, 1200, 5200, 40 + e.n, 0.3), 0.7); tr.add(at, S.thump(52 + e.n * 3, 0.5, 0.9, 0.3), 0.62); if (e.n > 0) tr.add(at, S.ping(660 + e.n * 90, 0.2, 0.1, 'sine'), 0.6); break;
    case 'tinopen': tr.add(at, S.thump(160, 0.12, 0.7, 0.2), 0.8); tr.add(at + 0.03, S.ping(1900, 0.1, 0.1, 'sine'), 0.5, 0.2); tr.add(at + 0.1, S.whoosh(1.3, 3200, 700, 17, 0.22), 0.5, 0.15); break;
    case 'infect': { const o = new Float32Array(N(1.6)); for (let i = 0; i < o.length; i++) { const t = i / SR, f = 150 * Math.exp(-t * 1.1); o[i] = (Math.sin(TAU * f * t) * 0.8 + Math.sin(TAU * (f * 1.5) * t) * 0.3) * Math.exp(-t * 1.5) * Math.min(1, t / 0.06) * 0.5; } tr.add(at, o, 0.9); tr.add(at, S.whoosh(0.9, 900, 160, 23, 0.25), 0.55); break; }
    case 'siren': { const o = new Float32Array(N(e.dur || 1.6)); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, f = 620 + 240 * Math.sin(TAU * 0.9 * t); ph += f / SR; o[i] = Math.sin(TAU * ph) * Math.min(1, t / 0.2) * Math.min(1, (o.length / SR - t) / 0.3) * 0.12; } tr.add(at, S.filt(o, 'lp', 1800, 0.7), 0.8, 0.2); break; }
    case 'titlehit': tr.add(at, S.boom(3, 3.4, 0.95), 0.62); tr.add(at, S.bell(146.8, 5.0, 0.4), 0.6); tr.add(at + 0.02, S.thump(55, 1.2, 0.9, 0.3), 0.6); break;
  }
}

// ---------------- music: the score (src/music-cuba.mjs) on its own bus, with a reverb, ducked under the voices ----------------
if (!args.only || args.only === 'music') {
  const TK = film.tension, tensionAt = (t) => { if (!TK.length) return 0.3; if (t <= TK[0].t) return TK[0].v; for (let i = 1; i < TK.length; i++) if (t <= TK[i].t) { const a = TK[i - 1], b = TK[i], k = (t - a.t) / ((b.t - a.t) || 1); return a.v + (b.v - a.v) * k * k * (3 - 2 * k); } return TK[TK.length - 1].v; };
  const mt = new Track(from, to), cues = renderMusic(film, from, to, mt, tensionAt); if (!args.noreverb) reverb(mt, +(args.wet || 0.5));
  const env = duckEnvelope(from, mt.n, VOICES.map(([a, b]) => [a + 0.08 - 0.1, b]), +(args.duck || 0.46)), MG = +(args.musicgain || 1.15);
  for (let i = 0; i < mt.n && i < tr.n; i++) { tr.L[i] += mt.L[i] * env[i] * MG; tr.R[i] += mt.R[i] * env[i] * MG; }
  if (args.cues) console.log(cues.join(' '));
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
// final level: the mix peaks at about 0.75 and sits near -22 LUFS, too quiet next to other videos; lift it 4.5 dB with a gentle peak limiter (about -17.5 LUFS, true peak below -1 dBTP)
if (!args.nomaster) { const o = args.out || '/tmp/audio.wav', m = o + '.master.wav', r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', o, '-af', 'volume=4dB,alimiter=limit=0.80:attack=5:release=80:level=disabled', '-ar', String(SR), m]); if (r.status === 0) fs.renameSync(m, o); else { console.error('master failed'); process.exit(1); } }
if (args.stats) console.log(`audio ${from}-${to}s  peak ${pk.toFixed(2)}  rms ${(20 * Math.log10(Math.sqrt(sq / (2 * n)) + 1e-9)).toFixed(1)} dB`);
