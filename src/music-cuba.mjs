// THE SCORE for THE CUBAN MISSILE CRISIS (v2): real, mood-based music, synthesised here (no samples, no files, nothing borrowed).
// It replaces the ticking clock and the four-chord pad. One key (D minor, turning to D major at the end), one theme (A-D-F-E, the "ninety miles" motif), and a different musical world for each kind of scene:
//   dread (the cabinet, the photographs)  standoff / march (the face-offs)  flight (aircraft, Black Saturday)  sub (under the sea)  cold (the Arctic)  kremlin (choir, bell, balalaika)
//   havana (clave, tumbao, nylon guitar)  un (brass chorale)  broadcast (solemn piano and cello)  vote (clipped strings, roll call)  spy (pizzicato and vibraphone)  jazz (a 1962 lounge)
//   crowd (a held breath that resolves into a sigh)  relief (piano and cello once it is over)  finale (D major, strings, choir, bells)  trailer (the highlight reel and the title)
// Layers join as the tension rises: the base always, rhythm above about 0.45, brass and drums above about 0.7. Music ducks under the voices (see audio-cuba.mjs).
import * as S from './synth.mjs';
const { SR } = S, TAU = Math.PI * 2;
const N = (sec) => Math.max(1, Math.round(sec * SR)), m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = S.rngS;
const envA = (t, a, d, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (d - t) / r));

// ================================================================ instruments (each returns a mono Float32Array)
const tri = (p) => 4 * Math.abs(p - Math.floor(p) - 0.5) - 1;
function strings(f, dur, gain = 0.05, o = {}) {   // a section: five detuned saws (triangles when high), a slow swell, a little vibrato, low-passed
  const n = N(dur), x = new Float32Array(n), D = [0.9935, 0.9975, 1, 1.0032, 1.0071], ph = [0.1, 0.37, 0.61, 0.83, 0.25], a = o.a ?? 0.9, r = o.r ?? 1.2, hi = f > 480, trem = o.trem || 0;
  for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.0028 * Math.sin(TAU * 5.1 * t) * Math.min(1, t / 1.6); let s = 0; for (let k = 0; k < 5; k++) { ph[k] += f * D[k] * vib / SR; s += hi ? tri(ph[k]) : (ph[k] % 1) * 2 - 1; } x[i] = s * 0.2 * envA(t, a, dur, r) * gain * (trem ? 0.55 + 0.45 * Math.sin(TAU * trem * t) : 1); }
  return S.filt(S.filt(x, 'lp', o.lp ?? 950, 0.55), 'lp', (o.lp ?? 950) * 1.6, 0.6);
}
function cello(f, dur, gain = 0.06, o = {}) {
  const n = N(dur), x = new Float32Array(n); let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.004 * Math.sin(TAU * 5.3 * t) * Math.min(1, Math.max(0, t - 0.35) / 0.8); p1 += f * vib / SR; p2 += f * 1.004 * vib / SR; x[i] = (((p1 % 1) * 2 - 1) + ((p2 % 1) * 2 - 1)) * 0.5 * envA(t, o.a ?? 0.14, dur, o.r ?? 0.35) * gain; }
  return S.filt(x, 'lp', 1250, 0.7);
}
function trumpet(f, dur, gain = 0.05) {   // muted: a saw through a narrow band, a scoop up into the pitch, vibrato that comes in late
  const n = N(dur), x = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, sc = 1 - 0.035 * Math.exp(-t * 14), vib = 1 + 0.006 * Math.sin(TAU * 5.6 * t) * Math.min(1, Math.max(0, t - 0.25) / 0.5); ph += f * sc * vib / SR; x[i] = ((ph % 1) * 2 - 1) * envA(t, 0.05, dur, 0.22) * gain; }
  const a = S.filt(x, 'bp', 1350, 1.3), b = S.filt(x, 'lp', 2600, 0.7); return a.map((v, i) => v * 1.6 + b[i] * 0.35);
}
function brass(f, dur, gain = 0.06, o = {}) {   // low brass: saws, a slow bloom of the filter
  const n = N(dur), x = new Float32Array(n); let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; p1 += f / SR; p2 += f * 1.0065 / SR; p3 += f * 0.5 / SR; x[i] = (((p1 % 1) * 2 - 1) + ((p2 % 1) * 2 - 1) * 0.8 + ((p3 % 1) * 2 - 1) * 0.6) * envA(t, o.a ?? 0.18, dur, o.r ?? 0.5) * gain * 0.5; }
  return S.filt(x, 'lp', o.f0 ?? 380, 0.9, o.f1 ?? 1500);
}
function piano(f, dur, gain = 0.08) {   // a felt piano: a few partials with their own decays, a soft thud for the hammer
  const n = N(dur), o = new Float32Array(n), dec = 1.7 + Math.pow(f / 130, 0.7) * 0.9;
  for (let h = 1; h <= 7; h++) { const a = 1 / Math.pow(h, 1.15), d = dec * (0.5 + h * 0.55), w1 = TAU * f * h * 1.0004 / SR, w2 = TAU * f * h * 0.9996 / SR; for (let i = 0; i < n; i++) { const t = i / SR, e = Math.exp(-t * d / 3.4) * Math.min(1, t * 700); o[i] += (Math.sin(w1 * i) + Math.sin(w2 * i)) * 0.5 * a * e; } }
  const th = S.filt(S.noise(N(0.05), 17), 'bp', 700, 1.2); for (let i = 0; i < th.length; i++) o[i] += th[i] * Math.exp(-i / SR * 90) * 0.25;
  const fade = N(0.12); for (let i = 0; i < fade && i < n; i++) o[n - 1 - i] *= i / fade;
  return S.filt(o, 'lp', 3800, 0.6).map((v) => v * gain);
}
function vibes(f, dur, gain = 0.06) {
  const n = N(dur), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR, tr = 1 + 0.25 * Math.sin(TAU * 4.6 * t); o[i] = (Math.sin(TAU * f * t) * Math.exp(-t * 1.9) + 0.45 * Math.sin(TAU * f * 3.99 * t) * Math.exp(-t * 7) + 0.12 * Math.sin(TAU * f * 10.1 * t) * Math.exp(-t * 16)) * tr * Math.min(1, t * 900) * gain; }
  return o;
}
function pluck(f, dur, gain = 0.1, bright = 0.5, decay = 0.9965) {   // Karplus-Strong string: upright bass, nylon guitar, harp, balalaika, pizzicato
  const n = N(dur), L = Math.max(2, Math.round(SR / f)), buf = new Float32Array(L), r = rnd(Math.round(f * 7) + 1), o = new Float32Array(n); let prev = 0;
  for (let i = 0; i < L; i++) { const v = r() * 2 - 1; prev = prev + (v - prev) * (0.25 + 0.75 * bright); buf[i] = prev; }
  let j = 0; for (let i = 0; i < n; i++) { const a = buf[j], b = buf[(j + 1) % L]; const v = (a + b) * 0.5 * decay; buf[j] = v; o[i] = a * Math.min(1, (n - i) / N(0.05)); j = (j + 1) % L; }
  return o.map((v) => v * gain * 2.2);
}
function choir(f, dur, gain = 0.05, vowel = 'oh') {
  const n = N(dur), x = new Float32Array(n), D = [0.9955, 1, 1.0042, 0.5003], ph = [0.2, 0.55, 0.8, 0.4];
  for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.004 * Math.sin(TAU * 5.0 * t) * Math.min(1, t / 1.4); let s = 0; for (let k = 0; k < 4; k++) { ph[k] += f * D[k] * vib / SR; s += (ph[k] % 1) * 2 - 1; } x[i] = s * 0.25 * envA(t, 1.1, dur, 1.4); }
  const F = vowel === 'ah' ? [[800, 7, 1], [1150, 9, 0.5], [2900, 12, 0.2]] : [[450, 6, 1], [800, 8, 0.55], [2830, 12, 0.15]], o = new Float32Array(n);
  for (const [fc, q, g] of F) { const y = S.filt(x, 'bp', fc, q); for (let i = 0; i < n; i++) o[i] += y[i] * g; }
  return o.map((v) => v * gain * 2.4);
}
function timp(f, gain = 0.5, dur = 1.6) {
  const n = N(dur), o = new Float32Array(n), nz = S.filt(S.noise(N(0.08), 5), 'bp', 220, 1.0); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * f * (1 + 0.28 * Math.exp(-t * 26)) / SR; o[i] = (Math.sin(ph) * Math.exp(-t * 2.9) + 0.25 * Math.sin(ph * 1.5) * Math.exp(-t * 5)) * Math.min(1, t * 900) * gain; }
  for (let i = 0; i < nz.length; i++) o[i] += nz[i] * Math.exp(-i / SR * 60) * gain * 0.7;
  return o;
}
const snare = (gain = 0.2, len = 0.16) => { const n = N(len), a = S.filt(S.noise(n, 41), 'hp', 1900, 0.8), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (a[i] * Math.exp(-t * 30) + Math.sin(TAU * 190 * t) * Math.exp(-t * 45) * 0.5) * gain; } return o; };
const brush = (gain = 0.1, len = 0.22) => { const n = N(len), a = S.filt(S.noise(n, 43), 'bp', 5200, 0.6), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = a[i] * Math.min(1, t / 0.02) * Math.exp(-t * 13) * gain * 2; } return o; };
const hat = (gain = 0.08, len = 0.07) => { const n = N(len), a = S.filt(S.noise(n, 45), 'hp', 7000, 0.7), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * Math.exp(-i / SR * 55) * gain * 2; return o; };
const clave = (f = 2000, gain = 0.1) => { const n = N(0.09), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.43 * t)) * Math.exp(-t * 85) * Math.min(1, t * 2000) * gain; } return o; };
const heart = (gain = 0.2) => { const o = new Float32Array(N(0.5)), a = S.thump(58, 0.26, gain, 0.35), b = S.thump(50, 0.24, gain * 0.7, 0.35); for (let i = 0; i < a.length; i++) o[i] += a[i]; for (let i = 0; i < b.length; i++) o[N(0.21) + i] += b[i]; return o; };
function drone(f, dur, gain = 0.05) {   // a sub tone with a slow beat against itself
  const n = N(dur), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.0045 * t) + 0.32 * Math.sin(TAU * f * 2 * t)) * envA(t, 2.2, dur, 2.2) * gain * 0.6; }
  return o;
}

// ================================================================ harmony
const CH = {
  Dm: { b: 38, u: [57, 62, 65] }, Bb: { b: 34, u: [58, 62, 65] }, Gm: { b: 43, u: [58, 62, 67] }, A: { b: 45, u: [57, 61, 64] }, F: { b: 41, u: [57, 60, 65] }, C: { b: 36, u: [55, 60, 64] }, Am: { b: 45, u: [57, 60, 64] },
  Dsus: { b: 38, u: [57, 62, 64] }, D: { b: 38, u: [57, 62, 66] }, Bm: { b: 35, u: [59, 62, 66] }, G: { b: 43, u: [59, 62, 67] }, Em: { b: 40, u: [59, 64, 67] }, Dm9: { b: 38, u: [57, 60, 64, 65] }, A7: { b: 45, u: [55, 61, 64] }, Bdim: { b: 35, u: [59, 62, 65] },
};
const MOTIF = [57, 62, 65, 64], MOTIF_MAJ = [57, 62, 66, 64], MOTIF_DUR = [1, 1.5, 1, 4];   // A-D-F-E, in beats

// ================================================================ moods. c: { t0, t1, len, tn(t), put(t, arr, gain, pan), r (seeded random), ex (exhale time), lead }
const edge = (c, t) => Math.min(1, Math.max(0, (c.t1 - t) / 0.7));   // rhythm layers taper out at the end of a cue
const pad = (c, name, t, d, gain, o = {}) => { const ch = CH[name]; ch.u.forEach((m, i) => c.put(t, strings(m2f(m), d, gain * (i ? 0.9 : 1), o), 1, (i - 1) * 0.35)); };
const motif = (c, t, spb, inst = 'trumpet', major = false, gain = 0.05) => { let tt = t; const notes = major ? MOTIF_MAJ : MOTIF; notes.forEach((m, i) => { const d = MOTIF_DUR[i] * spb; c.put(tt, inst === 'trumpet' ? trumpet(m2f(m), d + 0.2, gain) : inst === 'cello' ? cello(m2f(m - 12), d + 0.25, gain * 1.4) : piano(m2f(m), d + 0.6, gain * 1.6), 1, 0.2); tt += d; }); };

const MOODS = {
  dread(c) {   // slow strings on a pedal D, a cello underneath, a muted trumpet stating the theme; a heartbeat and tremolo as the tension climbs
    const prog = ['Dm', 'Bb', 'Gm', 'A'], blk = 8; let k = Math.floor((c.t0 % 32) / blk);
    for (let t = c.t0; t < c.t1 - 0.5; t += blk, k++) { const name = prog[k % 4], d = Math.min(blk, c.t1 - t) + 1.4; pad(c, name, t, d, 0.05 + 0.04 * c.tn(t)); c.put(t, cello(m2f(CH[name].b + 12), d, 0.075), 1, -0.2); if (c.tn(t) > 0.5) c.put(t, timp(m2f(CH[name].b), 0.25), 1); }
    if (c.len > 5.5) motif(c, c.t0 + 1.4, 0.62, c.tn(c.t0) > 0.5 ? 'cello' : 'trumpet', false, 0.05);
    for (let t = c.t0 + 0.5; t < c.t1 - 0.4; t += 1.12) if (c.tn(t) > 0.45) c.put(t, heart(0.1 + 0.18 * c.tn(t)), edge(c, t));
    if (c.tn(c.t0 + c.len * 0.5) > 0.62) for (let t = c.t0; t < c.t1 - 3; t += 6) c.put(t, strings(m2f(81), 6.5, 0.012 + 0.02 * c.tn(t), { trem: 11, a: 1.4, lp: 3000 }), 1, 0.3);
  },
  standoff(c) {   // a march: side drum, timpani on one and three, low brass when the chord moves, a drum roll that grows with the tension
    const spb = 60 / 92, prog = ['Dm', 'Bb', 'Gm', 'A'];
    for (let t = c.t0, i = 0; t < c.t1 - 0.3; t += spb, i++) {
      const e = edge(c, t), tn = c.tn(t);
      if (i % 2 === 0) c.put(t, timp(i % 4 === 0 ? 73.4 : 110, 0.3 + 0.25 * tn), e);
      if (tn > 0.4 && i % 2 === 1) c.put(t, snare(0.05 + 0.08 * tn), e, 0.15);
      if (tn > 0.55) for (const o of [0.5]) c.put(t + o * spb, snare(0.03 + 0.05 * tn, 0.09), e, 0.15);
      if (i % 8 === 0) { const name = prog[Math.floor(i / 8) % 4]; pad(c, name, t, Math.min(8 * spb, c.t1 - t) + 1.2, 0.045 + 0.03 * tn); if (tn > 0.55) c.put(t, brass(m2f(CH[name].b), Math.min(8 * spb, c.t1 - t) + 0.8, 0.05 + 0.04 * tn), e); }
    }
    for (let t = c.t1 - 1.4; t < c.t1 - 0.2 && c.tn(t) > 0.6; t += 0.07) c.put(t, snare(0.02 + 0.07 * (t - (c.t1 - 1.4)), 0.07), 1, -0.1);
    if (c.len > 5.5) motif(c, c.t0 + 2.2, spb * 0.9, 'cello', false, 0.05);
  },
  flight(c) {   // 132 beats a minute: a driving eighth-note bass, brass stabs on the bar, a snare backbeat, strings fluttering above
    const spb = 60 / 132, pat = [38, 38, 45, 38, 36, 36, 43, 36]; c.put(c.t0, S.riser(Math.min(2.2, c.len), 0.18, 9), 0.8);
    for (let t = c.t0 + 0.1, i = 0; t < c.t1 - 0.2; t += spb / 2, i++) {
      const e = edge(c, t), tn = c.tn(t), m = pat[i % 8] + ((Math.floor(i / 16) % 2) ? 5 * 0 : 0);
      c.put(t, pluck(m2f(m), 0.34, 0.12 + 0.05 * tn, 0.4, 0.994), e, -0.1);
      if (i % 4 === 2) c.put(t, snare(0.06 + 0.1 * tn), e, 0.15);
      if (i % 8 === 0) { const name = Math.floor(i / 8) % 2 ? 'Bb' : 'Dm'; c.put(t, brass(m2f(CH[name].b + 12), spb * 1.6, 0.05 + 0.05 * tn, { f0: 500, f1: 1800 }), e); pad(c, name, t, spb * 7, 0.035 + 0.03 * tn, { a: 0.3 }); }
      if (tn > 0.7 && i % 2 === 0) c.put(t, timp(i % 8 < 4 ? 73.4 : 82.4, 0.2 + 0.2 * tn, 0.7), e);
    }
  },
  march(c) { MOODS.standoff(c); },
  sub(c) {   // under the sea: a sub-bass drone, a slow heartbeat, a low piano with a tritone in it, far-off pings
    c.put(c.t0, drone(55, c.len + 3, 0.07), 1); c.put(c.t0 + 0.5, drone(73.4, c.len + 3, 0.045 + 0.04 * c.tn(c.t0)), 1, 0.2);
    for (let t = c.t0 + 0.4, i = 0; t < c.t1 - 0.4; t += 0.88, i++) c.put(t, heart(0.1 + 0.14 * c.tn(t)), edge(c, t));
    for (let t = c.t0 + 1.2, i = 0; t < c.t1 - 0.8; t += 3.6, i++) c.put(t, piano(m2f(i % 2 ? 39 : 45), 3.4, 0.08), 1, -0.15);
    for (let t = c.t0 + 2.4; t < c.t1 - 1; t += 5.2) c.put(t, S.ping(1320, 1.2, 0.04, 'sine'), 1, 0.3);
    if (c.tn(c.t0 + c.len * 0.5) > 0.5) for (let t = c.t0 + 1; t < c.t1 - 3; t += 7) c.put(t, brass(m2f(26), 5, 0.045, { f0: 160, f1: 700, a: 1.2 }), 1);
  },
  cold(c) {   // the far north: a thin high pad on open fifths, vibraphone, a breath of wind
    for (let t = c.t0, k = 0; t < c.t1 - 0.5; t += 6, k++) { const d = Math.min(6, c.t1 - t) + 1.5; for (const m of k % 2 ? [57, 64, 69] : [62, 69, 74]) c.put(t, strings(m2f(m), d, 0.03 + 0.02 * c.tn(t), { lp: 1700 }), 1, (m % 3 - 1) * 0.3); c.put(t, drone(73.4, d, 0.04), 1); }
    for (let t = c.t0 + 0.6, i = 0; t < c.t1 - 0.5; t += 1.4, i++) c.put(t, vibes(m2f([86, 81, 78, 83][i % 4]), 2.2, 0.035), edge(c, t), (i % 3 - 1) * 0.4);
    c.put(c.t0, S.whoosh(Math.min(6, c.len), 500, 1400, 5, 0.06), 1);
    if (c.tn(c.t0 + c.len * 0.5) > 0.55) for (let t = c.t0 + 0.4; t < c.t1 - 0.4; t += 1.1) c.put(t, heart(0.1 + 0.1 * c.tn(t)), edge(c, t));
  },
  kremlin(c) {   // a male choir on an open drone, a low bell, a balalaika tremolo, a slow timpani
    const prog = ['Dm', 'Gm', 'Dm', 'A'], blk = 7;
    for (let t = c.t0, k = 0; t < c.t1 - 0.4; t += blk, k++) { const name = prog[k % 4], d = Math.min(blk, c.t1 - t) + 1.6; c.put(t, choir(m2f(CH[name].b + 12), d, 0.05 + 0.025 * c.tn(t), k % 2 ? 'ah' : 'oh'), 1, -0.15); c.put(t, choir(m2f(CH[name].b + 19), d, 0.032 + 0.015 * c.tn(t), 'oh'), 1, 0.2); c.put(t, drone(m2f(CH[name].b), d, 0.05), 1); c.put(t + 0.05, S.bell(m2f(CH[name].b + 12), 4.5, 0.2), 0.6, 0.1); }
    const bal = (t, notes, spb) => { let tt = t; notes.forEach(([m, b]) => { const dur = b * spb; for (let q = 0; q < Math.max(1, Math.floor(dur / 0.075)); q++) c.put(tt + q * 0.075, pluck(m2f(m), 0.22, 0.045, 0.7, 0.99), 1, 0.3); tt += dur; }); };
    if (c.len > 5) bal(c.t0 + 1.6, [[62, 1], [64, 1], [65, 1], [64, 1], [62, 0.5], [61, 0.5], [62, 2]], 0.5);
    if (c.tn(c.t0 + c.len / 2) > 0.5) for (let t = c.t0 + 0.2; t < c.t1 - 0.4; t += 1.7) c.put(t, timp(73.4, 0.25 + 0.2 * c.tn(t)), edge(c, t));
  },
  havana(c) {   // a 3-2 son clave, a tumbao bass, a nylon guitar arpeggio, a muted trumpet answer
    const spb = 60 / 104, st = spb / 4, prog = ['Dm', 'Gm', 'A7', 'Dm'], SON = [0, 3, 6, 10, 12], bar = st * 16; let b = 0;
    for (let t0 = c.t0; t0 < c.t1 - 0.3; t0 += bar, b++) {
      const name = prog[b % 4], ch = CH[name], tn = c.tn(t0);
      for (const s of SON) { const t = t0 + s * st; if (t < c.t1 - 0.2) c.put(t, clave(2050, 0.07 + 0.03 * tn), edge(c, t), 0.3); }
      for (const [s, m] of [[0, ch.b + 12], [6, ch.b + 12], [8, ch.b + 19], [12, ch.b + 12], [14, ch.b + 14]]) { const t = t0 + s * st; if (t < c.t1 - 0.2) c.put(t, pluck(m2f(m - 12), 0.45, 0.13, 0.3, 0.995), edge(c, t), -0.2); }
      [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => { const t = t0 + s * st; if (t < c.t1 - 0.2) c.put(t, pluck(m2f(ch.u[i % 3] + (i > 5 ? 12 : 0)), 0.5, 0.06 + 0.03 * tn, 0.65, 0.996), edge(c, t), 0.25); });
      if (tn > 0.4) for (const s of [4, 12]) { const t = t0 + s * st; if (t < c.t1 - 0.2) c.put(t, brush(0.05 + 0.04 * tn), edge(c, t), 0.2); }
      if (b % 4 === 3 && c.len > 5) c.put(t0 + 8 * st, trumpet(m2f(65), spb * 1.2, 0.04), edge(c, t0), 0.1);
    }
    pad(c, 'Dm', c.t0, c.len + 1, 0.025, { a: 1.6 });
  },
  un(c) {   // a brass chorale: slow, wide chords, a timpani swell, a bell
    const prog = ['Dm', 'A', 'Bb', 'F', 'Gm', 'A', 'Dm', 'Dm'], blk = 6;
    for (let t = c.t0, k = 0; t < c.t1 - 0.4; t += blk, k++) { const name = prog[k % 8], d = Math.min(blk, c.t1 - t) + 1.2, ch = CH[name]; ch.u.concat([ch.b + 12]).forEach((m, i) => c.put(t, brass(m2f(m - 12), d, 0.036, { f0: 320, f1: 1300, a: 0.5 }), 1, (i - 1.5) * 0.3)); pad(c, name, t, d, 0.03, {}); if (k === 0 || c.tn(t) > 0.55) c.put(t, timp(m2f(ch.b), 0.3), 1); }
    c.put(c.t0 + 0.1, S.bell(146.8, 4.5, 0.18), 0.7);
  },
  broadcast(c) {   // a solemn piano and a cello
    for (let t = c.t0 + 0.2, k = 0; t < c.t1 - 0.6; t += 3.4, k++) { const name = ['Dm9', 'Bb', 'Gm', 'A'][k % 4], ch = CH[name]; ch.u.forEach((m, i) => c.put(t + i * 0.06, piano(m2f(m - 12 + (i ? 0 : 0)), 3.6, 0.075), 1, (i - 1) * 0.25)); c.put(t, piano(m2f(ch.b), 3.8, 0.09), 1, -0.2); }
    c.put(c.t0, cello(m2f(45), c.len + 1.2, 0.07, { a: 0.5, r: 0.9 }), 1, 0.2); pad(c, 'Dm', c.t0, c.len + 1.4, 0.022, { a: 1.5 });
  },
  vote(c) {   // clipped strings, eighth notes on D, a woodblock, a brush on the off-beat: the roll call
    const spb = 60 / 112, ph = [0, 0, 0, 7, 0, 0, 5, 7]; c.put(c.t0, drone(73.4, c.len + 2, 0.05), 1);
    for (let t = c.t0 + 0.1, i = 0; t < c.t1 - 0.2; t += spb / 2, i++) { const e = edge(c, t), tn = c.tn(t); c.put(t, pluck(m2f(50 + ph[i % 8]), 0.2, 0.1 + 0.04 * tn, 0.7, 0.985), e, (i % 2 ? 0.2 : -0.2)); if (i % 2 === 0) c.put(t, clave(1350, 0.05 + 0.04 * tn), e, 0.3); if (i % 4 === 2) c.put(t, brush(0.05 + 0.05 * tn), e, -0.2); if (tn > 0.55 && i % 8 === 0) c.put(t, timp(73.4, 0.3), e); }
    pad(c, 'Dm', c.t0, c.len + 1.4, 0.03, { a: 1.2 });
  },
  spy(c) {   // pizzicato in sixteenths with a vibraphone on the off-beat and a low string note under
    const spb = 60 / 100, st = spb / 4, ost = [50, 53, 57, 53, 52, 53, 57, 60, 50, 53, 57, 53, 55, 53, 52, 48];
    for (let t = c.t0 + 0.1, i = 0; t < c.t1 - 0.2; t += st, i++) { const e = edge(c, t), tn = c.tn(t); c.put(t, pluck(m2f(ost[i % 16]), 0.24, 0.07 + 0.05 * tn, 0.55, 0.987), e, (i % 3 - 1) * 0.25); if (i % 8 === 4) c.put(t, vibes(m2f([81, 77, 76, 79][(i / 8 | 0) % 4]), 1.6, 0.04), e, 0.3); if (i % 8 === 0 && tn > 0.4) c.put(t, brush(0.05), e); }
    c.put(c.t0, cello(m2f(38), c.len + 1, 0.06, { a: 0.6, r: 0.9 }), 1, -0.2); pad(c, 'Dm', c.t0, c.len + 1.4, 0.025, { a: 1.3 });
  },
  jazz(c) {   // a 1962 lounge: swing, a walking bass, a ride, a piano on the off-beats, a muted trumpet
    const spb = 60 / 120, prog = [['Dm', [50, 53, 57, 60]], ['Gm', [43, 46, 50, 52]], ['C', [48, 52, 55, 57]], ['A7', [45, 49, 52, 55]]];
    for (let t0 = c.t0, bar = 0; t0 < c.t1 - 0.3; t0 += spb * 4, bar++) {
      const [name, walk] = prog[bar % 4], ch = CH[name];
      walk.forEach((m, i) => { const t = t0 + i * spb; if (t < c.t1 - 0.2) c.put(t, pluck(m2f(m - 12), 0.5, 0.15, 0.3, 0.996), edge(c, t), -0.25); });
      [0, 1, 1.67, 2, 3, 3.67].forEach((b, i) => { const t = t0 + b * spb; if (t < c.t1 - 0.2) c.put(t, hat(0.045 + 0.02 * (i % 2), 0.1), edge(c, t), 0.3); });
      for (const b of [1.67, 3.67]) { const t = t0 + b * spb; if (t < c.t1 - 0.2) ch.u.forEach((m, i) => c.put(t + i * 0.012, piano(m2f(m), 0.9, 0.055), edge(c, t), (i - 1) * 0.2)); }
      if (bar % 4 === 1 && c.len > 5) [[69, 0, 0.8], [67, 1, 0.8], [65, 2, 0.6], [64, 2.67, 1.2]].forEach(([m, b, d]) => c.put(t0 + b * spb, trumpet(m2f(m), d * spb + 0.1, 0.04), edge(c, t0), 0.2));
    }
  },
  crowd(c) {   // a held breath on a suspended chord; at the exhale it resolves to D major and sighs
    const ex = c.ex != null ? c.ex : null, tEnd = ex != null ? c.t0 + ex : c.t1;
    pad(c, 'Dsus', c.t0, Math.max(1, tEnd - c.t0) + 1.0, 0.05 + 0.03 * c.tn(c.t0), { a: 1.3 }); c.put(c.t0, drone(73.4, Math.max(1, tEnd - c.t0) + 1, 0.06), 1);
    for (let t = c.t0 + 0.4; t < tEnd - 0.4; t += 1.3) c.put(t, heart(0.07 + 0.08 * c.tn(t)), 1);
    if (ex == null) c.put(c.t0, S.riser(Math.min(c.len, 5), 0.12, 12), 1);
    else { const t = c.t0 + ex; pad(c, 'D', t, c.t1 - t + 1.6, 0.06, { a: 0.5 }); c.put(t, piano(m2f(62), 3, 0.09), 1); c.put(t, piano(m2f(66), 3, 0.07), 1, 0.2); c.put(t, piano(m2f(69), 3, 0.07), 1, -0.2); c.put(t, cello(m2f(38), c.t1 - t + 1.4, 0.07, { a: 0.4 }), 1); c.put(t, S.whoosh(1.8, 2000, 300, 77, 0.12), 0.7); c.put(t, S.bell(146.8, 4.5, 0.16), 0.6); }
  },
  relief(c) {   // after it is over: a warm piano arpeggio in D major, a cello, and the theme in the major
    const spb = 60 / 72, prog = ['D', 'A', 'Bm', 'G'], blk = spb * 4;
    for (let t = c.t0, k = 0; t < c.t1 - 0.5; t += blk, k++) { const name = prog[k % 4], ch = CH[name], d = Math.min(blk, c.t1 - t) + 1.3; pad(c, name, t, d, 0.04, { a: 1.1 }); c.put(t, cello(m2f(ch.b + 12), d, 0.07, { a: 0.3 }), 1, -0.2);
      [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => { const tt = t + i * spb / 2; if (tt < c.t1 - 0.3) c.put(tt, piano(m2f(ch.u[i % 3] + (i > 3 ? 12 : 0)), 1.6, 0.06), edge(c, tt), 0.2); }); }
    if (c.len > 4) motif(c, c.t0 + 0.8, spb * 0.9, 'piano', true, 0.05);
  },
  finale(c) {   // D major, slow and full: strings, piano, choir, bells, and a long last chord
    const prog = ['D', 'A', 'Bm', 'G', 'D'], blk = Math.min(5.2, c.len / 4.2);
    for (let t = c.t0, k = 0; t < c.t1 - 0.4; t += blk, k++) { const name = prog[Math.min(4, k)], ch = CH[name], last = k >= 4, d = last ? c.t1 - t + 1.0 : blk + 1.4; pad(c, name, t, d, 0.055 + 0.02 * k, { a: 1.2, r: last ? 2.6 : 1.2 }); c.put(t, choir(m2f(ch.b + 12), d, 0.045, 'ah'), 1, 0.1); c.put(t, cello(m2f(ch.b + 12), d, 0.08, { a: 0.3, r: last ? 2.4 : 0.4 }), 1, -0.25); ch.u.forEach((m, i) => c.put(t + i * 0.08, piano(m2f(m + (i ? 0 : 12)), 3.8, 0.06), 1, (i - 1) * 0.3)); c.put(t, S.bell(m2f(ch.b + 24), 5, 0.12), 0.6, 0.3); if (k < 4) c.put(t, timp(m2f(ch.b), 0.3), 1); }
    motif(c, c.t0 + 1.0, 0.7, 'piano', true, 0.05); c.put(c.t0, S.riser(2.4, 0.12, 21), 0.8);
  },
  trailer(c) {   // the highlight reel: a fast pulse that builds, then the title lands on a huge low chord
    const T = 6.25, spb = 60 / 150;
    for (let t = c.t0 + 0.05, i = 0; t < c.t0 + T - 0.1; t += spb / 2, i++) { const k = (t - c.t0) / T; c.put(t, pluck(m2f(i % 8 < 6 ? 38 : 41), 0.2, 0.09 + 0.12 * k, 0.4, 0.99), 1, -0.1); if (i % 2 === 1) c.put(t, snare(0.04 + 0.1 * k, 0.1), 1, 0.15); if (i % 4 === 0) c.put(t, timp(i % 8 === 0 ? 73.4 : 82.4, 0.18 + 0.22 * k, 0.9), 1); }
    pad(c, 'Dm', c.t0, T + 0.6, 0.04, { a: 2.6, r: 0.3 }); for (const m of [38, 45, 50]) c.put(c.t0 + 0.3, strings(m2f(m + 0), T, 0.03, { a: 3.5, r: 0.2, lp: 900 }), 1);
    const t = c.t0 + T; for (const m of [26, 33, 38, 45]) c.put(t, brass(m2f(m), c.t1 - t + 1.8, 0.075, { f0: 400, f1: 1600, a: 0.08, r: 1.6 }), 1, (m % 5 - 2) * 0.1); c.put(t, choir(m2f(50), c.t1 - t + 1.8, 0.055, 'ah'), 1, -0.1); c.put(t, choir(m2f(57), c.t1 - t + 1.8, 0.05, 'oh'), 1, 0.2); pad(c, 'Dm', t, c.t1 - t + 1.8, 0.07, { a: 0.1, r: 1.6 });
    for (let q = 0; q < 14; q++) c.put(t + q * 0.07, timp(73.4, 0.1 + 0.03 * q, 0.7), 1);
  },
};
MOODS.coldopen = MOODS.dread;

// ================================================================ which mood for which beat
function moodsFor(film) {
  const B = film.beats, relief = B.findIndex((b) => b.type === 'set' && b.theme === 'kremlin' && /28\.10\.1962/.test(b.tag || '')) + 1;
  const air = (b) => (b.mv || []).some((m) => ['bomber', 'jet', 'u2'].includes(m.kind));
  return B.map((b, i) => {
    if (b.mood) return b.mood; if (b.type === 'reel') return 'trailer'; if (b.type === 'end') return 'finale';
    if (b.type === 'crowd') return b.exhale != null ? 'crowd' : 'crowd';
    if (relief > 0 && i >= relief) return 'relief';
    const tn = (() => { const K = film.tension; let v = 0.3; for (const k of K) { if (k.t <= b.t0 + b.dur * 0.5) v = k.v; else break; } return v; })();
    if (['mapArc', 'seaOff', 'mapU2', 'room'].includes(b.type)) return 'coldopen';
    if (b.type === 'duel') return { deep: 'sub', sky: 'flight', arctic: 'cold' }[b.bg] || 'standoff';
    if (b.type === 'set') return { kremlin: 'kremlin', havana: 'havana', un: 'un', tv: 'broadcast', sub: 'sub', oas: 'vote', cafe: 'jazz', lab: 'spy', cabinet: 'dread' }[b.theme] || 'dread';
    if (tn > 0.6) return air(b) ? 'flight' : 'march'; return tn < 0.34 ? 'dread' : 'dread';
  });
}

// ================================================================ the whole score -> a stereo bus (before ducking)
export function renderMusic(film, from, to, tr, tensionAt) {
  const B = film.beats, moods = moodsFor(film), segs = [];
  B.forEach((b, i) => { const m = moods[i], last = segs[segs.length - 1]; if (last && last.mood === m && m !== 'trailer' && m !== 'crowd' && m !== 'finale') { last.t1 = b.t1; last.beats.push(b); } else segs.push({ mood: m, t0: b.t0, t1: b.t1, beats: [b] }); });
  const used = [];
  for (const sg of segs) {
    if (sg.t1 < from - 1 || sg.t0 > to + 0.5) continue;
    const b0 = sg.beats[0], seed = Math.round(sg.t0 * 10), r = rnd(seed + 5);
    const c = { t0: sg.t0, t1: sg.t1, len: sg.t1 - sg.t0, tn: tensionAt, r, ex: b0.exhale != null ? b0.exhale : null, lead: b0.type === 'mapArc',
      put: (t, arr, gain = 1, pan = 0) => { if (t > to + 0.2 || t + arr.length / SR < from - 0.2) return; tr.add(t, arr, gain, pan); } };
    MOODS[sg.mood](c); used.push(`${sg.mood}@${sg.t0.toFixed(0)}`);
  }
  // a continuous bed under everything: a very low D that swells with the tension, so every cut keeps the same floor
  for (let t = Math.floor(Math.max(0, from - 4) / 4) * 4; t < to; t += 4) { if (t > film.duration) break; const tn = tensionAt(t + 2); tr.add(t, drone(73.4, 8, 0.018 + 0.05 * tn * tn), 1); }
  return used;
}

// the sidechain: the music sits at about half level while anyone speaks (a quick dip in, a slow rise out)
export function duckEnvelope(from, n, voices, floor = 0.5) {
  const env = new Float32Array(n), step = 0.01, m = Math.ceil(n / SR / step) + 2, tgt = new Float32Array(m).fill(1);
  for (const [a, b] of voices) { const i0 = Math.max(0, Math.floor((a - from) / step)), i1 = Math.min(m - 1, Math.ceil((b - from) / step)); for (let i = i0; i <= i1; i++) tgt[i] = floor; }
  const atk = 1 - Math.exp(-step / 0.04), rel = 1 - Math.exp(-step / 0.38); let v = 1; const sm = new Float32Array(m);
  for (let i = 0; i < m; i++) { v += (tgt[i] - v) * (tgt[i] < v ? atk : rel); sm[i] = v; }
  for (let i = 0; i < n; i++) { const x = i / SR / step, k = Math.min(m - 2, Math.floor(x)), f = x - k; env[i] = sm[k] * (1 - f) + sm[k + 1] * f; }
  return env;
}

// a stereo reverb after Freeverb: eight damped combs and four all-passes a side (the right side a little longer), a few seconds of room around the dry synthesis
export function reverb(tr, wet = 0.2, size = 1) {
  const n = tr.n, CD = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], AD = [556, 441, 341, 225], spread = [0, 23];
  [tr.L, tr.R].forEach((x, ch) => {
    const y = new Float32Array(n), combs = CD.map((d) => ({ b: new Float32Array(Math.round((d + spread[ch]) * size)), i: 0, f: 0 })), aps = AD.map((d) => ({ b: new Float32Array(d + spread[ch]), i: 0 }));
    for (let i = 0; i < n; i++) {
      const inp = x[i] * 0.015; let s = 0;
      for (const c of combs) { const o = c.b[c.i]; c.f = o * 0.8 + c.f * 0.2; c.b[c.i] = inp + c.f * 0.86; c.i = (c.i + 1) % c.b.length; s += o; }
      for (const a of aps) { const o = a.b[a.i], v = s; a.b[a.i] = v + o * 0.5; s = o - v; a.i = (a.i + 1) % a.b.length; }
      y[i] = s;
    }
    for (let i = 0; i < n; i++) x[i] = x[i] + y[i] * 3 * wet;
  });
}
