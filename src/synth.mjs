// Tiny DSP toolkit: stereo track window, seeded noise, biquad filters, and the sound effects used by the films. 44.1 kHz, float32, all pure functions of their arguments.
export const SR = 44100;
export const rngS = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export class Track {
  constructor(from, to) { this.from = from; this.n = Math.ceil((to - from) * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  add(startSec, mono, gain = 1, pan = 0) {
    const off = Math.round((startSec - this.from) * SR), gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
    for (let i = Math.max(0, -off); i < mono.length && off + i < this.n; i++) { const v = mono[i]; this.L[off + i] += v * gl; this.R[off + i] += v * gr; }
  }
}
export const noise = (n, seed = 1) => { const r = rngS(seed), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; };
// RBJ biquad; type lp|hp|bp; returns a filter function over a Float32Array (time-varying cutoff supported via f(t01))
function coef(type, f, Q) {
  const w = 2 * Math.PI * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q); let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al; return [b0 / a0, b1 / a0, b2 / a0, -2 * c / a0, (1 - al) / a0];
}
export function filt(x, type, f0, Q = 0.707, f1 = null) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, k = coef(type, f0, Q);
  for (let i = 0; i < x.length; i++) {
    if (f1 != null && (i & 31) === 0) k = coef(type, f0 * Math.pow(f1 / f0, i / x.length), Q);
    const v = k[0] * x[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
const N = (sec) => Math.max(1, Math.round(sec * SR));
export const softclip = (v) => Math.tanh(v);
// ---- effects ----
export function whoosh(dur, f0, f1, seed = 1, gain = 0.5) {
  const n = N(dur), x = filt(noise(n, seed), 'bp', f0, 1.4, f1), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / n, e = Math.sin(Math.PI * Math.pow(t, 0.8)); o[i] = x[i] * e * gain * 3; }
  return o;
}
export function thump(f, dur, gain = 0.8, drop = 0.5) {
  const n = N(dur), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, fr = f * (1 - drop * (1 - Math.exp(-t * 18))); ph += 2 * Math.PI * fr / SR; o[i] = Math.sin(ph) * Math.exp(-t * (5 / dur)) * Math.min(1, t * 400) * gain; }
  return o;
}
export function ping(f, dur, gain = 0.3, wave = 'tri') {
  const n = N(dur), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += f / SR; const p = ph % 1, v = wave === 'tri' ? 4 * Math.abs(p - 0.5) - 1 : Math.sin(2 * Math.PI * p); o[i] = v * Math.exp(-t * 7 / dur) * Math.min(1, t * 600) * gain; }
  return o;
}
// bell: inharmonic partials with their own decays; pitched, struck once
export function bell(f, dur = 1.6, gain = 0.5) {
  const n = N(dur), o = new Float32Array(n), P = [[1, 1, 1.0], [2.0, 0.55, 1.5], [2.76, 0.5, 1.9], [5.4, 0.28, 2.6], [8.93, 0.14, 3.6], [0.5, 0.45, 0.8]];
  for (const [r, a, d] of P) { const w = 2 * Math.PI * f * r / SR; for (let i = 0; i < n; i++) { const t = i / SR; o[i] += Math.sin(w * i) * a * Math.exp(-t * d * 2.1) * gain * 0.5; } }
  for (let i = 0; i < Math.min(n, N(0.02)); i++) o[i] *= i / N(0.02);       // no click on the strike
  const strike = noise(N(0.05), 11); for (let i = 0; i < strike.length; i++) o[i] += strike[i] * Math.exp(-i / SR * 120) * gain * 0.25;
  return o;
}
export function boom(seed = 3, dur = 2.6, gain = 1) {
  const n = N(dur), o = new Float32Array(n), nz = filt(noise(n, seed), 'lp', 1800, 0.6, 140);
  let ph = 0, ph2 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (28 + 62 * Math.exp(-t * 7)) / SR; ph2 += 2 * Math.PI * (55 + 120 * Math.exp(-t * 12)) / SR; o[i] = (Math.sin(ph) * 0.9 * Math.exp(-t * 1.7) + Math.sin(ph2) * 0.5 * Math.exp(-t * 3.2) + nz[i] * 1.5 * Math.exp(-t * 2.6)) * Math.min(1, t * 900) * gain; }
  // crackle tail: sparse soft clicks
  const r = rngS(seed + 5); for (let k = 0; k < 40; k++) { const at = N(0.25 + r() * 1.6), len = N(0.012); for (let j = 0; j < len && at + j < n; j++) o[at + j] += (r() * 2 - 1) * Math.exp(-j / len * 5) * 0.12 * Math.exp(-at / SR * 1.2) * gain; }
  return Float32Array.from(o, (v) => softclip(v * 1.1) * 0.95);
}
export function riser(dur, gain = 0.5, seed = 4) {
  const n = N(dur), x = filt(noise(n, seed), 'bp', 300, 1.8, 6500), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / n; ph += 2 * Math.PI * (120 * Math.pow(7, t)) / SR; o[i] = (x[i] * 2.4 * t * t + Math.sin(ph) * 0.25 * t) * gain * Math.min(1, i / N(0.05)); }
  return o;
}
export function dice(dur = 0.9, seed = 1, gain = 0.5) {
  const n = N(dur), o = new Float32Array(n), r = rngS(seed * 31 + 7);
  let at = 0, gap = 0.02;
  while (at < dur - 0.05) { const f = 1700 + r() * 1800, len = N(0.014 + r() * 0.014), s0 = N(at), a = (0.5 + r() * 0.5) * Math.pow(1 - at / dur, 0.6); for (let j = 0; j < len && s0 + j < n; j++) o[s0 + j] += Math.sin(2 * Math.PI * f * j / SR) * Math.exp(-j / len * 5) * a * gain + (r() * 2 - 1) * Math.exp(-j / len * 7) * a * gain * 0.25; at += gap; gap *= 1.11 + r() * 0.06; gap += 0.004; }
  return o;
}
export function chime(freqs, dur = 1.2, gain = 0.25, stagger = 0.08) {
  const n = N(dur + stagger * freqs.length), o = new Float32Array(n);
  freqs.forEach((f, k) => { const s0 = N(k * stagger); for (let i = 0; s0 + i < n; i++) { const t = i / SR; o[s0 + i] += (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t)) * Math.exp(-t * 3.6) * Math.min(1, t * 500) * gain; } });
  return o;
}
export function sizzle(dur = 0.9, seed = 2, gain = 0.2) {
  const n = N(dur), x = filt(noise(n, seed), 'hp', 2800, 0.7), r = rngS(seed + 9), o = new Float32Array(n); let env = 0, tgt = 0;
  for (let i = 0; i < n; i++) { if ((i & 255) === 0) tgt = r() < 0.55 ? 0.3 + 0.7 * r() : 0.05; env += (tgt - env) * 0.25; o[i] = x[i] * env * gain * Math.min(1, i / N(0.05)) * Math.min(1, (n - i) / N(0.1)); }
  return o;
}
export function alarm(dur = 1.4, gain = 0.16) {
  const n = N(dur), o = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, u = t / dur; ph += 2 * Math.PI * (190 + 170 * u) / SR; o[i] = (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * (2.2 + 2 * u) * t)) * Math.min(1, t * 20) * Math.pow(u, 0.5) * gain; }
  return o;
}
export function stinger(freqs, dur = 2.2, gain = 0.3, seed = 1) {
  const n = N(dur), o = new Float32Array(n);
  freqs.forEach((f, k) => { let ph = 0, ph2 = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += (f * (1 + 0.003 * Math.sin(t * 5 + k))) / SR; ph2 += (f * 1.004) / SR; const saw = (ph % 1) * 2 - 1, saw2 = (ph2 % 1) * 2 - 1; o[i] += (saw + saw2) * 0.5 * Math.exp(-t * 1.6) * Math.min(1, t * 80) * gain / freqs.length; } });
  return filt(o, 'lp', 900, 0.8, 4200);
}
export function writeWav(path, tr, fs) {
  const n = tr.n, buf = Buffer.alloc(44 + n * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(tr.L[i] * 32767))), 44 + i * 4); buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(tr.R[i] * 32767))), 46 + i * 4); }
  fs.writeFileSync(path, buf);
}
