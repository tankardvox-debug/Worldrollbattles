// THE SCORE for PATIENT ZERO (the zombie series). Written from scratch for this film; nothing is shared with the earlier scores except the generic helpers (the voice ducking and the reverb are imported).
// It does not sound like the earlier films: C-sharp minor with a flat second (the Phrygian "wrong note"), no strings, no brass, no piano, no trumpet. The palette is
//   the HUM    a beating drone: two detuned saws a hair apart (so it throbs), a slowly sweeping low-pass, a sub sine under it
//   the BOX    a mistuned music box (bell partials, a little pitch wobble) playing a small falling tune with a tritone in it
//   the GLASS  a glass-harmonica shimmer (sine with 2x and 3x partials, vibrato and tremolo), very high and thin
//   the CHOIR  a formant pad (saw into three band-passes, an "ah" that slowly turns to "oh") for the big moments
//   the PULSE  a plucked saw bass in a 3+3+2 pattern, a heartbeat thump, a low drum, a scrape (bowed metal)
// Moods (set per beat as beat.mood, or by beat type): trailer (the highlight reel), flight (the map and the planes), dread, hush (the hut, the bunker), hunt (the face-offs), broadcast (the radio), hope, finale.
// Layers join as the tension rises: the base always, the pulse above about 0.45, the choir and the drum above about 0.75.
import * as S from './synth.mjs';
export { duckEnvelope, reverb } from './music-cuba.mjs';
const { SR } = S, TAU = Math.PI * 2;
const N = (sec) => Math.max(1, Math.round(sec * SR)), m2f = (m) => 440 * Math.pow(2, (m - 69) / 12), rnd = S.rngS;
const env = (t, a, d, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (d - t) / r));

// ---------------------------------------------------------------- instruments
function hum(f, dur, gain = 0.05, sweep = 0.5) {   // two saws 1.7 Hz apart (a throb), a sub sine, a low-pass that breathes
  const n = N(dur), x = new Float32Array(n); let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; p1 += f / SR; p2 += (f + 1.7) / SR; p3 += f * 0.5 / SR; x[i] = (((p1 % 1) * 2 - 1) * 0.5 + ((p2 % 1) * 2 - 1) * 0.5 + Math.sin(TAU * p3) * 0.9) * env(t, 1.6, dur, 1.8) * gain * (0.85 + 0.15 * Math.sin(TAU * 0.11 * t)); }
  return S.filt(x, 'lp', 180 + 520 * sweep, 0.9, 120 + 700 * sweep);
}
function box(f, gain = 0.07, dur = 2.2) {   // a music box tine: a sine with an inharmonic partial, a quick bright attack, a slight sag in pitch (it is badly tuned)
  const n = N(dur), o = new Float32Array(n); let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, sag = 1 - 0.006 * (1 - Math.exp(-t * 3)); p1 += f * sag / SR; p2 += f * 2.76 * sag / SR; o[i] = (Math.sin(TAU * p1) * Math.exp(-t * 2.6) + 0.45 * Math.sin(TAU * p2) * Math.exp(-t * 7.5)) * gain * Math.min(1, t / 0.002); }
  return o;
}
function glass(f, dur, gain = 0.03) {
  const n = N(dur), o = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.004 * Math.sin(TAU * 4.4 * t), tr = 0.8 + 0.2 * Math.sin(TAU * 6.1 * t); p += f * vib / SR; o[i] = (Math.sin(TAU * p) + 0.4 * Math.sin(TAU * p * 2) + 0.18 * Math.sin(TAU * p * 3.01)) * env(t, 0.8, dur, 1.2) * gain * tr; }
  return o;
}
function choir(f, dur, gain = 0.04) {   // a saw stack into three formant band-passes; ah (730, 1090, 2440) slowly moving to oh (570, 840, 2410)
  const n = N(dur), x = new Float32Array(n), D = [0.996, 1, 1.0045]; const ph = [0.1, 0.5, 0.8];
  for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.003 * Math.sin(TAU * 5 * t); let s = 0; for (let k = 0; k < 3; k++) { ph[k] += f * D[k] * vib / SR; s += (ph[k] % 1) * 2 - 1; } x[i] = s * 0.33 * env(t, 1.2, dur, 1.6); }
  const a = S.filt(x, 'bp', 730, 5, 570), b = S.filt(x, 'bp', 1090, 6, 840), c = S.filt(x, 'bp', 2440, 7, 2410), o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = (a[i] * 1.4 + b[i] * 0.9 + c[i] * 0.4) * gain * 4;
  return o;
}
function pluck(f, gain = 0.1, dur = 0.5) {   // a saw pluck with a closing filter
  const n = N(dur), x = new Float32Array(n); let p = 0, q = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; p += f / SR; q += f * 1.004 / SR; x[i] = (((p % 1) * 2 - 1) + ((q % 1) * 2 - 1)) * 0.5 * Math.exp(-t * 7) * gain; }
  return S.filt(x, 'lp', 1400, 0.8, 220);
}
const heart = (gain = 0.3) => { const o = new Float32Array(N(0.5)), a = S.thump(48, 0.26, gain, 0.4), b = S.thump(42, 0.22, gain * 0.7, 0.4); for (let i = 0; i < a.length; i++) o[i] += a[i]; for (let i = 0; i < b.length && N(0.22) + i < o.length; i++) o[N(0.22) + i] += b[i]; return o; };
const scrape = (dur, gain = 0.07, seed = 3) => { const n = N(dur), x = S.filt(S.noise(n, seed), 'bp', 1900, 4, 3200), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = x[i] * env(t, dur * 0.4, dur, dur * 0.4) * (0.6 + 0.4 * Math.sin(t * 31)) * gain * 5; } return o; };
const drum = (gain = 0.4) => S.thump(58, 0.7, gain, 0.5);

// ---------------------------------------------------------------- the notes: C-sharp minor, Phrygian: C# D E F# G# A B
const ROOT = 37;   // C#2
const TUNE = [73, 76, 75, 67];   // C#5 E5 D#5 G4: a falling tune that ends on the tritone below
const SCALE = [0, 1, 4, 5, 7, 8, 11];   // C# D(flat 2) E# ... close enough: C#, D, E, F#, G#, A, B pitch classes relative to the root (a Phrygian colour)
const edge = (c, t) => Math.min(1, Math.max(0, (c.t1 - t) / 0.7));
const bar = (c, bpm) => 240 / bpm;
const sing = (c, t, notes, gap, gain = 1, inst = box) => notes.forEach((m, i) => c.put(t + i * gap, inst(m2f(m), 0.07 * gain), 1, ((i % 3) - 1) * 0.3));

// ---------------------------------------------------------------- the moods
const MOODS = {
  trailer(c) {   // the highlight reel: a rising hum, scrapes, the tune once on the box, then hits on every cut (the cuts add their own sound effects)
    c.put(c.t0, hum(m2f(ROOT), c.len + 1, 0.07, 0.9), 1); sing(c, c.t0 + 1.2, TUNE, 0.55, 1.2); c.put(c.t0 + 0.4, scrape(c.len * 0.7, 0.06, 5), 1, -0.2);
    for (let t = c.t0; t < c.t1 - 0.3; t += 0.9) c.put(t, heart(0.18 + 0.2 * (t - c.t0) / c.len), 1);
    c.put(c.t0 + c.len * 0.55, glass(m2f(97), c.len * 0.4, 0.03), 1, 0.3);
  },
  flight(c) {   // planes on the map: a high shimmer, a slow pulse of box notes, the hum underneath
    c.put(c.t0, hum(m2f(ROOT + 12), c.len + 0.5, 0.05, 0.6), 1); c.put(c.t0, glass(m2f(85), c.len, 0.026), 1, -0.3);
    const gap = 0.6; for (let t = c.t0 + 0.3, i = 0; t < c.t1 - 0.4; t += gap, i++) { const m = ROOT + 36 + SCALE[(i * 3 + 1) % 7]; c.put(t, box(m2f(m), 0.045 + 0.03 * c.tn(t)), edge(c, t), ((i % 4) - 1.5) * 0.3); }
    if (c.tn(c.t0 + c.len / 2) > 0.45) for (let t = c.t0 + 0.4; t < c.t1 - 0.5; t += 1.2) c.put(t, heart(0.16), edge(c, t));
  },
  dread(c) {   // the spread: the hum, a held glass note, a heartbeat that quickens with the tension, the odd scrape
    c.put(c.t0, hum(m2f(ROOT), c.len + 1, 0.06, c.tn(c.t0)), 1); c.put(c.t0 + 0.5, glass(m2f(ROOT + 36 + 1), Math.min(c.len, 6), 0.026), 1, 0.25);
    const beat = 1.25 - 0.55 * c.tn(c.t0 + c.len / 2); for (let t = c.t0 + 0.2; t < c.t1 - 0.4; t += beat) c.put(t, heart(0.14 + 0.22 * c.tn(t)), edge(c, t));
    if (c.len > 4) c.put(c.t0 + c.len * 0.3, scrape(2.2, 0.05, Math.round(c.t0)), 1, c.r() * 0.6 - 0.3);
  },
  hush(c) {   // the hut, the bunker: almost nothing; the box plays the tune slowly and gets it slightly wrong
    c.put(c.t0, hum(m2f(ROOT - 12 + 12), c.len + 1, 0.032, 0.2), 1);
    const gap = 0.9; TUNE.forEach((m, i) => c.put(c.t0 + 0.8 + i * gap, box(m2f(m - 12), 0.07), 1, -0.25 + i * 0.15));
    if (c.len > 5) { c.put(c.t0 + 0.8 + 4.6 * gap, box(m2f(TUNE[0] - 12 + 1), 0.05), 1, 0.3); c.put(c.t0 + c.len * 0.6, glass(m2f(ROOT + 48), c.len * 0.35, 0.02), 1, 0.2); }
    if (c.tn(c.t1 - 1) > 0.3) for (let t = c.t1 - 2.4; t < c.t1 - 0.3; t += 0.8) c.put(t, heart(0.1 + 0.14 * (t - (c.t1 - 2.4)) / 2.1), 1);   // the pulse comes in as the thing in the tin opens
  },
  hunt(c) {   // the face-offs: the pulse in 3+3+2, a heartbeat, a drum on the dice, the choir above a high tension
    const bpm = 96 + 28 * c.tn(c.t0 + c.len * 0.3), step = 60 / bpm / 2, pat = [0, 3, 6], n8 = Math.floor(c.len / step);
    c.put(c.t0, hum(m2f(ROOT), c.len + 0.8, 0.055, 0.7), 1);
    for (let i = 0; i < n8; i++) { const t = c.t0 + i * step, k = i % 8, acc = k === 0 || k === 3 || k === 6; if (!acc) continue; const m = ROOT + 12 + (k === 6 ? (c.tn(t) > 0.6 ? 1 : 7) : k === 3 ? 0 : 0); c.put(t, pluck(m2f(m), 0.07 + 0.1 * c.tn(t)), edge(c, t), -0.1); }
    for (let t = c.t0 + 0.3; t < c.t1 - 0.5; t += 60 / bpm * 2) c.put(t, heart(0.16 + 0.2 * c.tn(t)), edge(c, t));
    if (c.tn(c.t0 + c.len / 2) > 0.7) { c.put(c.t0 + 0.4, choir(m2f(ROOT + 24), c.len - 0.4, 0.04), 1); for (let t = c.t0 + 0.5; t < c.t1 - 0.6; t += 60 / bpm * 4) c.put(t, drum(0.36), edge(c, t)); }
  },
  broadcast(c) {   // Radio Luxembourg: a thin, band-limited box tune over a faint hum, like something coming through a speaker
    const x = new Float32Array(N(c.len)); const t0 = c.t0; sing({ put: (t, a) => { for (let i = 0; i < a.length && N(t - t0) + i < x.length; i++) x[N(t - t0) + i] += a[i]; } }, 0.2, TUNE.map((m) => m - 12), 0.7, 1.4); c.put(t0, S.filt(S.filt(x, 'hp', 500, 0.7), 'lp', 2600, 0.7), 1.1, 0.05);
    c.put(t0, hum(m2f(ROOT + 12), c.len + 0.4, 0.02, 0.3), 1);
  },
  hope(c) {   // the cure: the same tune, in its major form (E major), on the box and a soft choir
    c.put(c.t0, choir(m2f(ROOT + 15 + 12), c.len + 0.6, 0.026), 1); [73, 77, 76, 71].forEach((m, i) => c.put(c.t0 + 0.6 + i * 0.8, box(m2f(m), 0.07), 1, -0.2 + i * 0.12));
    c.put(c.t0, hum(m2f(ROOT + 3), c.len + 1, 0.03, 0.2), 1);
  },
  finale(c) {   // the end: the choir on the major, the box tune once more, a last drum
    c.put(c.t0, choir(m2f(ROOT + 15), c.len, 0.05), 1); c.put(c.t0, choir(m2f(ROOT + 22), c.len, 0.03), 1, 0.2); [73, 77, 76, 80].forEach((m, i) => c.put(c.t0 + 0.4 + i * 0.7, box(m2f(m + 12), 0.08), 1, -0.3 + i * 0.2)); c.put(c.t0 + 0.2, drum(0.3), 1);
  },
};
const DEFAULT = { reel: 'trailer', map: 'flight', mapArc: 'flight', set: 'hush', duel: 'hunt', room: 'dread', crowd: 'dread', end: 'finale', seaOff: 'hunt', mapU2: 'flight' };
export const moodsFor = (film) => film.beats.map((b) => b.mood || DEFAULT[b.type] || 'dread');

export function renderMusic(film, from, to, tr, tensionAt) {
  const B = film.beats, moods = moodsFor(film), segs = [], used = [];
  B.forEach((b, i) => { const m = moods[i], last = segs[segs.length - 1]; if (last && last.mood === m && !['trailer', 'finale'].includes(m)) { last.t1 = b.t1; last.beats.push(b); } else segs.push({ mood: m, t0: b.t0, t1: b.t1, beats: [b] }); });
  for (const sg of segs) {
    if (sg.t1 < from - 1 || sg.t0 > to + 0.5) continue; const seed = Math.round(sg.t0 * 10), r = rnd(seed + 5);
    const c = { t0: sg.t0, t1: sg.t1, len: sg.t1 - sg.t0, tn: tensionAt, r, put: (t, arr, gain = 1, pan = 0) => { if (t > to + 0.2 || t + arr.length / SR < from - 0.2) return; tr.add(t, arr, gain, pan); } };
    MOODS[sg.mood](c); used.push(`${sg.mood}@${sg.t0.toFixed(0)}`);
  }
  for (let t = Math.floor(Math.max(0, from - 4) / 4) * 4; t < to; t += 4) { if (t > film.duration) break; const tn = tensionAt(t + 2); tr.add(t, hum(m2f(ROOT - 12), 8, 0.012 + 0.04 * tn * tn, 0.2), 1); }   // one very low floor so every cut keeps the same ground
  return used;
}
