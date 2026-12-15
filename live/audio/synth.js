// LIVE AUDIO: everything is made from oscillators and noise, nothing is a recording, so nothing can be claimed by Content ID and nothing comes from the films.
//   makeAudio(ctx, opts) works on a real AudioContext (the stream) and on an OfflineAudioContext (the tests and the listening sample): same code, same sound.
//   audio.play(cue, when)   one sound cue (see cues.js for what the show asks for)      audio.bed.*   the music bed: a continuous generator, never a looped file, so there is no seam in 3 hours
//   Levels (the spec's numbers): bed 0.18, effects 0.5, voices 0.4, then a master gain and a safety limiter so nothing can clip.
import { voiceOf, syllablePlan } from './voices.js';
export const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const pad4 = (key) => [57, 60, 64, 65].map((m) => m + key);
const h32 = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const hash01 = (s) => h32(s) / 4294967296;
const mul32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FORM3 = { a: [800, 1200, 2600], e: [530, 1850, 2500], i: [300, 2300, 3000], o: [570, 900, 2400], u: [330, 850, 2300], y: [300, 2100, 2900] };    // vowel formants F1 F2 F3 for an average adult
const VOICE_PEAK = 0.06;   // per-blip level before the voice bus; measured so a speaking ball sits at the same active loudness the old beeps had (about -25 dBFS RMS in the voice-only lineup)
const planCache = new Map(), planOf = (c, P) => { const k = P.id + '|' + c.text + '|' + c.n; let p = planCache.get(k); if (!p) { p = syllablePlan(c.text, P, c.n); planCache.set(k, p); if (planCache.size > 600) planCache.delete(planCache.keys().next().value); } return p; };
export const BPM = 92;
// v11 item 21: SIX ACTS, each with its own bed. Index = act number (1 Opening Votes, 2 Round of 32, 3 Round of 16, 4 Quarter-finals, 5 Semi-finals, 6 The Final). Every number only goes up from act to act:
// tempo 92 to 136 bpm, a key lift (semitones) at each round start, and layers that switch on (hats from the round of 16, a driving bass from the quarter-finals, snare rolls and a choir pad in the semi-finals,
// full drums and brass stabs in the final). `lift` is the loudness of the whole bed above the opening. The lobby (act 1) is the only calm reset.
export const ACT_BED = [null,
  { name: 'Opening Votes', bpm: 92, key: 0, lift: 0, hats: 0, bass: 0, snare: 0, choir: 0, drums: 0, brass: 0 },
  { name: 'Round of 32', bpm: 100, key: 1, lift: 0.08, hats: 0, bass: 0, snare: 0, choir: 0, drums: 0, brass: 0 },
  { name: 'Round of 16', bpm: 108, key: 2, lift: 0.16, hats: 1, bass: 0, snare: 0, choir: 0, drums: 0, brass: 0 },
  { name: 'Quarter-finals', bpm: 116, key: 3, lift: 0.24, hats: 1, bass: 1, snare: 0, choir: 0, drums: 0, brass: 0 },
  { name: 'Semi-finals', bpm: 126, key: 5, lift: 0.32, hats: 1, bass: 1, snare: 1, choir: 1, drums: 0, brass: 0 },
  { name: 'The Final', bpm: 136, key: 7, lift: 0.42, hats: 1, bass: 1, snare: 1, choir: 1, drums: 1, brass: 1 }];
// the bed: 8 bars, a minor-key loop with open sevenths; what plays on top changes with the act (intensity 0..1) and with the cycle number, so hour three is not hour one
const CH = [
  { root: 38, pad: [57, 60, 64, 65] }, { root: 46, pad: [57, 60, 62, 65] }, { root: 43, pad: [58, 62, 65, 67] }, { root: 45, pad: [62, 64, 67, 69] },
  { root: 38, pad: [57, 60, 64, 65] }, { root: 41, pad: [57, 60, 64, 65] }, { root: 46, pad: [57, 60, 62, 65] }, { root: 45, pad: [62, 64, 67, 69] },
];
export const KINDS = ['whoosh', 'stamp', 'rattle', 'clack', 'tick', 'pip', 'pop', 'ping', 'chime', 'sting', 'nat20', 'nat1', 'buzz', 'hit', 'blip', 'riser', 'thump', 'count', 'impact', 'roar', 'shake', 'tapestop', 'lowpass'];

export function makeAudio(ctx, opts = {}) {
  // spec numbers (bed 0.18, effects 0.5, voices 0.4) times a calibration so the whole thing lands near -17 LUFS with effects peaking around -3 dBFS (measured by live/tools/audio-render.mjs --check)
  const CAL = { bed: 1.7, sfx: 1, voice: 2.4 }, o = { bed: 0.18, sfx: 0.5, voice: 0.4, master: 3.0, thr: -20, ratio: 4, ...opts }, dest = opts.dest || ctx.destination, bedNom = o.bed * CAL.bed;
  const master = ctx.createGain(); master.gain.value = o.master;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = o.thr; lim.knee.value = 10; lim.ratio.value = o.ratio; lim.attack.value = 0.006; lim.release.value = 0.22;
  // last stage: a soft ceiling. Below 0.6 the signal passes untouched; above it bends smoothly towards 0.85 (-1.4 dBFS), so a stamp or a clack can never clip or break YouTube's -1 dB limit
  const cl = ctx.createWaveShaper(), curve = new Float32Array(8192); for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.25 * Math.tanh((a - 0.6) / 0.25)); } cl.curve = curve; cl.oversample = '4x';
  const an = ctx.createAnalyser(); an.fftSize = 2048; master.connect(lim); lim.connect(cl); cl.connect(an); cl.connect(dest);
  const bus = (g, to = master) => { const n = ctx.createGain(); n.gain.value = g; n.connect(to); return n; };
  // v11 item 25: the bed goes through a low-pass that is wide open (20 kHz) except during a replay, when it closes to a muffled 700 Hz
  const bedLP = ctx.createBiquadFilter(); bedLP.type = 'lowpass'; bedLP.frequency.value = Math.min(20000, ctx.sampleRate * 0.45); bedLP.Q.value = 0.5; bedLP.connect(master);
  const bedOpen = bedLP.frequency.value, bedBus = bus(bedNom, bedLP), sfxBus = bus(o.sfx * CAL.sfx), voiceBus = bus(o.voice * CAL.voice);
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0), rr = mul32(12345); for (let i = 0; i < nd.length; i++) nd[i] = rr() * 2 - 1;

  const gainEnv = (t, a, d, peak, out) => { const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t);   // starts silent: a gain node is 1.0 until its first event, so the first sample of a noise puff used to leak through as a click
    g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
  const osc = (t, type, f, dur, g, f2) => { const n = ctx.createOscillator(); n.type = type; n.frequency.setValueAtTime(f, t); if (f2) n.frequency.exponentialRampToValueAtTime(f2, t + dur); n.connect(g); n.start(t); n.stop(t + dur + 0.05); n.onended = () => { try { g.disconnect(); } catch (e) {} }; return n; };
  const noise = (t, { dur = 0.05, ft = 'bandpass', f0 = 2000, f1 = null, Q = 1, peak = 0.5, a = 0.002, out = sfxBus, off = 0 }) => {
    const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; const f = ctx.createBiquadFilter(); f.type = ft; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = Q;
    const g = gainEnv(t, a, Math.max(0.01, dur - a), peak, out); s.connect(f); f.connect(g); s.start(t, off % 1.5); s.stop(t + dur + 0.05); s.onended = () => { try { g.disconnect(); } catch (e) {} };
  };
  // the buzz: the old films' pulse wave. Harmonic h has strength sin(pi h width) / h, so the width of the pulse (0.2 thin and nosey .. 0.45 hollow) decides which harmonics are missing
  const pulses = new Map(), pulseFor = (pw) => { const key = Math.round(Math.max(0.12, Math.min(0.5, pw)) * 40); let w = pulses.get(key); if (!w) { const n = 15, re = new Float32Array(n), im = new Float32Array(n), D = key / 40; for (let k = 1; k < n; k++) im[k] = Math.sin(Math.PI * k * D) / k; w = ctx.createPeriodicWave(re, im); pulses.set(key, w); } return w; };
  // voice calibration knobs (set by measuring against the old clips, docs/VOICE-MATCH.md): loudness, mouth sharpness Q per formant, formant gains, chest gain
  const LOUD = 2.3, FQ = [6, 8, 10], FG = [1.55, 1.7, 1.3], CH0 = 0.12;
  const bell = (t, f, dur = 0.7, peak = 0.35, out = sfxBus) => { for (const [m, p] of [[1, 1], [2.756, 0.32], [5.4, 0.1]]) { const g = gainEnv(t, 0.004, dur / (m > 1 ? m * 0.6 : 1), peak * p, out); osc(t, 'sine', f * m, dur, g); } };
  const seq = (t, notes, dur = 0.5, peak = 0.3, out = sfxBus) => { for (const [m, off, d] of notes) { const g = gainEnv(t + off, 0.008, d || dur, peak, out); osc(t + off, 'triangle', mtof(m), d || dur, g); const g2 = gainEnv(t + off, 0.008, (d || dur) * 0.7, peak * 0.5, out); osc(t + off, 'sine', mtof(m + 12), (d || dur) * 0.7, g2); } };

  const S = {
    whoosh(t, c) { const up = (c.dir || 1) > 0, d = c.dur || 0.6; noise(t, { dur: d, f0: up ? 250 : 3200, f1: up ? 3200 : 250, Q: 0.9, peak: (c.peak || 0.55) * 2.2, a: d * 0.35 }); },
    stamp(t, c) { const good = c.good !== false, g = gainEnv(t, 0.003, 0.2, good ? 0.9 : 0.75, sfxBus); osc(t, 'sine', good ? 150 : 105, 0.16, g, good ? 48 : 34); noise(t, { dur: 0.07, ft: 'lowpass', f0: good ? 2200 : 1000, Q: 0.7, peak: 0.5 }); },
    rattle(t, c) { const d = c.dur || 1, n = Math.max(4, Math.round(d * 16)), r = mul32(c.seed || 1);
      for (let i = 0; i < n; i++) { const u = i / n, tt = t + d * u ** 0.72, amp = (0.2 + 0.5 * (1 - u) ** 0.5) * (c.gain || 1); noise(tt, { dur: 0.03, f0: 1400 + r() * 2600, Q: 3, peak: amp, off: r() * 1.4 }); const g = gainEnv(tt, 0.002, 0.045, amp * 0.5, sfxBus); osc(tt, 'sine', 150 + r() * 130, 0.05, g); } },
    // the dice shaken in the cup before the throw: a short, quiet rattle
    shake(t, c) { S.rattle(t, { dur: 0.42, seed: c.seed || 5, gain: 0.45 }); },
    // the build-up before a roll: a rising noise sweep and a climbing tone that stops dead when the dice fly
    riser(t, c) { const d = Math.max(0.6, c.dur || 3);
      if (c.low) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(1500, t + d); const g = gainEnv(t, d * 0.94, 0.05, 0.2, sfxBus); f.connect(g); osc(t, 'sawtooth', 55, d, f, 330); osc(t, 'sine', 55, d, g, 220); return; }      // v11 item 21: a second, low riser underneath in the semi-finals and the final
      noise(t, { dur: d, f0: 300, f1: 5200, Q: 2.4, peak: 0.42, a: d * 0.92 });
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3600, t + d); const g = gainEnv(t, d * 0.94, 0.05, 0.16, sfxBus); f.connect(g); osc(t, 'sawtooth', 110, d, f, 660); },
    // a heartbeat: a low double thump (the later in the build-up, the harder)
    thump(t, c) { const k = Math.max(0, Math.min(1, c.k || 0)), p = 0.45 + 0.4 * k; for (const [off, a] of [[0, 1], [0.15, 0.6]]) { const g = gainEnv(t + off, 0.003, 0.2, p * a, sfxBus); osc(t + off, 'sine', 95, 0.22, g, 42); } noise(t, { dur: 0.04, ft: 'lowpass', f0: 600, Q: 0.7, peak: 0.12 * p }); },
    // the 3, 2, 1 before the roll: three rising beeps
    count(t, c) { const n = c.n | 0, f = n >= 3 ? 740 : n === 2 ? 880 : 1175, g = gainEnv(t, 0.004, 0.2, 0.55, sfxBus); osc(t, 'sine', f, 0.2, g); const g2 = gainEnv(t, 0.004, 0.12, 0.2, sfxBus); osc(t, 'triangle', f * 2, 0.12, g2); },
    // the result lands: a deep boom and a crack; bigger for a final, a critical roll or an upset
    impact(t, c) { const big = !!c.big, g = gainEnv(t, 0.005, big ? 0.9 : 0.55, big ? 0.95 : 0.75, sfxBus); osc(t, 'sine', big ? 78 : 92, big ? 0.9 : 0.55, g, 34); noise(t, { dur: big ? 0.6 : 0.4, ft: 'lowpass', f0: 1800, f1: 220, Q: 0.7, peak: big ? 0.55 : 0.4 }); noise(t, { dur: 0.04, f0: 2600, Q: 0.8, peak: 0.5 }); },
    // the crowd: a swell of band-passed noise with claps on top ('ooh' falls away, 'groan' is low and short, 'cheer' rises)
    roar(t, c) { const v = c.variant || 'cheer', d = c.dur || (v === 'groan' ? 1.4 : c.big ? 2.8 : 2.0), k = c.big ? 1 : 0.7, r = mul32(c.seed || 77);
      noise(t, { dur: d, f0: v === 'groan' ? 420 : 650, f1: v === 'ooh' ? 380 : v === 'groan' ? 260 : 1150, Q: 0.7, peak: 0.5 * k, a: d * (v === 'groan' ? 0.15 : 0.3) });
      noise(t + 0.04, { dur: d * 0.9, f0: 1700, f1: v === 'ooh' ? 1100 : 2600, Q: 0.6, peak: 0.22 * k, a: d * 0.3 });
      if (v !== 'groan') { const n = Math.round(10 * k + 6); for (let i = 0; i < n; i++) { const u = r(); noise(t + 0.12 + u * d * 0.75, { dur: 0.03, f0: 1600 + r() * 2400, Q: 1.4, peak: 0.26 * k * (1 - u * 0.6), off: r() * 1.4 }); } }
      if (v === 'ooh') { const g = gainEnv(t, d * 0.2, d * 0.6, 0.12 * k, sfxBus); osc(t, 'sine', 620, d * 0.8, g, 330); } },
    clack(t, c) { noise(t, { dur: 0.05, f0: 2300, Q: 1.2, peak: c.big ? 0.95 : 0.75 }); const g = gainEnv(t, 0.002, 0.1, 0.6, sfxBus); osc(t, 'sine', 150, 0.1, g, 85); },
    tick(t) { noise(t, { dur: 0.02, f0: 3200, Q: 2, peak: 0.6 }); const g = gainEnv(t, 0.002, 0.03, 0.35, sfxBus); osc(t, 'sine', 1900, 0.03, g); },
    pip(t, c) { const g = gainEnv(t, 0.003, c.last ? 0.16 : 0.06, c.last ? 0.6 : 0.5, sfxBus); osc(t, 'sine', c.last ? 2093 : 1568, c.last ? 0.16 : 0.06, g); },
    pop(t, c) { const k = c.k | 0, f = Math.min(3520, 784 * 2 ** (PENTA[k % 5] / 12 + Math.floor(k / 5) * 0.5)), g = gainEnv(t, 0.002, 0.06, 0.4, sfxBus); osc(t, 'sine', f, 0.07, g, f * 1.3); },
    ping(t) { bell(t, 1175, 0.5, 0.3); bell(t + 0.09, 1568, 0.6, 0.25); },
    chime(t, c) {
      if (c.variant === 'sub') { bell(t, 784, 0.8, 0.4); bell(t + 0.13, 1047, 1.0, 0.4); }
      else if (c.variant === 'donation') { [1047, 1319, 1568].forEach((f, i) => bell(t + i * 0.09, f, 0.9, 0.38)); }
      else if (c.variant === 'big') { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(t + i * 0.08, f, 1.2, 0.42)); const g = gainEnv(t, 0.004, 0.4, 0.7, sfxBus); osc(t, 'sine', 120, 0.4, g, 50); noise(t + 0.4, { dur: 0.7, ft: 'highpass', f0: 5000, Q: 0.5, peak: 0.12, a: 0.3 }); }
      else if (c.variant === 'member') { [784, 988, 1175].forEach((f, i) => bell(t + i * 0.03, f, 1.1, 0.36)); }
      else { [523, 587, 659, 784, 880, 1047].forEach((f, i) => bell(t + i * 0.07, f, 0.8, 0.32)); }   // gift: a run of notes
    },
    // v11 item 25: the tape stopping (a replay starts): a pitch that falls through the floor with a downward noise sweep
    tapestop(t, c) { const d = c.dur || 0.8, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(240, t + d); const g = gainEnv(t, 0.01, d, 0.3, sfxBus); f.connect(g); osc(t, 'sawtooth', 520, d, f, 34); osc(t, 'square', 262, d * 0.9, f, 22);
      noise(t, { dur: d, f0: 3400, f1: 180, Q: 0.8, peak: 0.34, a: 0.05 }); },
    // v11 item 25: the bed closes to a muffled sound (on) or opens again (off)
    lowpass(t, c) { const f = bedLP.frequency; f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); if (c.on === false) f.exponentialRampToValueAtTime(bedOpen, t + (c.dur || 0.3)); else f.exponentialRampToValueAtTime(c.hz || 700, t + (c.dur || 0.25)); },
    sting(t, c) {
      // v11 item 21: the round sting grows with the act (2 to 6): more notes, louder, a bass hit from the quarter-finals, a drum roll before the final
      if (c.variant === 'round') { const a = Math.max(2, Math.min(6, c.n | 0 || 2)), key = ACT_BED[a].key, steps = [0, 3, 7, 10, 12, 15, 19, 22], notes = steps.slice(0, a + 1).map((st, i) => [60 + key + st, i * 0.085]);
        const lead = a >= 6 ? 0.55 : 0, t1 = t + lead;      // the final starts with a drum roll, then the notes
        if (lead) for (let i = 0; i < 10; i++) noise(t + i * 0.055, { dur: 0.05, f0: 2400, Q: 0.7, peak: 0.1 + 0.03 * i, off: i * 0.31 });
        seq(t1, notes, 0.5 + 0.08 * a, 0.22 + 0.04 * a); noise(t1, { dur: 0.3 + 0.1 * a, f0: 300, f1: 2400 + 300 * a, Q: 0.8, peak: 0.18 + 0.04 * a, a: 0.15 });
        if (a >= 4) { const g = gainEnv(t1, 0.005, 0.5, 0.4 + 0.1 * (a - 4), sfxBus); osc(t1, 'sine', 98, 0.5, g, 40); }
        if (a >= 5) for (const m of pad4(key).slice(0, 3)) { const g = gainEnv(t1 + notes.length * 0.085, 0.1, 1.4, 0.1, sfxBus); osc(t1 + notes.length * 0.085, 'triangle', mtof(m), 1.6, g); }
        return; }
      // v11 item 19: the ally's die has landed: two notes for +1, three for +2, four for +3
      if (c.variant === 'ally') { const b = Math.max(1, Math.min(3, c.bonus | 0 || 1)); seq(t, [[67, 0], [71, 0.07], [74, 0.14], [79, 0.21]].slice(0, b + 1), 0.4, 0.2 + 0.05 * b); if (b === 3) noise(t + 0.2, { dur: 0.3, f0: 2000, f1: 6000, Q: 0.9, peak: 0.12, a: 0.1 }); return; }
      // v11 item 25: the end of a replay: a short falling-then-rising two-note sting (back to live)
      if (c.variant === 'replay-end') { seq(t, [[69, 0], [64, 0.09], [76, 0.2], [81, 0.3]], 0.35, 0.28); noise(t + 0.18, { dur: 0.35, f0: 600, f1: 4200, Q: 0.9, peak: 0.26, a: 0.12 }); return; }
      const K = { open: [[62, 0], [69, 0.1], [74, 0.2], [81, 0.3]], lock: [[69, 0], [72, 0.09], [76, 0.18], [81, 0.27]], upset: [[67, 0], [72, 0.1], [79, 0.2], [84, 0.35]],
        winner: [[62, 0], [66, 0.14], [69, 0.28], [74, 0.42], [78, 0.7], [81, 0.84], [86, 0.98]],
        win: [[67, 0], [71, 0.08], [74, 0.16], [79, 0.26]], goal: [[72, 0], [76, 0.08], [79, 0.16], [84, 0.26], [88, 0.38]], cta: [[69, 0], [74, 0.12], [78, 0.24]],
        chaos: [[64, 0], [71, 0.14], [64, 0.28], [71, 0.42], [76, 0.56]], 'revive-call': [[57, 0], [64, 0.1], [69, 0.2]],
        revive: [[57, 0], [64, 0.07], [69, 0.14], [73, 0.21], [76, 0.28], [81, 0.35], [85, 0.5]] }[c.variant];
      if (c.variant === 'elim') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(sfxBus); for (const [m, off] of [[69, 0], [65, 0.13], [60, 0.27]]) { const g = gainEnv(t + off, 0.01, 0.45, 0.3, f); osc(t + off, 'triangle', mtof(m), 0.5, g, mtof(m) * 0.97); } const g = gainEnv(t + 0.27, 0.004, 0.3, 0.5, sfxBus); osc(t + 0.27, 'sine', 90, 0.3, g, 38); return; }
      if (c.variant === 'revive') { for (const m of [57, 64, 69, 73]) { const g = gainEnv(t + 0.1, 0.35, 1.6, 0.1, sfxBus); osc(t + 0.1, 'triangle', mtof(m), 2, g); } }
      if (c.variant === 'chaos') noise(t, { dur: 0.7, f0: 300, f1: 3000, Q: 0.8, peak: 0.3, a: 0.3 });
      if (K) { seq(t, K, c.variant === 'winner' ? 0.9 : c.variant === 'revive' ? 0.7 : 0.5, c.variant === 'winner' ? 0.38 : 0.3); if (c.variant === 'winner') [50, 57, 62, 66].forEach((m) => { const g = gainEnv(t + 0.98, 0.2, 1.8, 0.14, sfxBus); osc(t + 0.98, 'triangle', mtof(m), 2, g); }); return; }
      if (c.variant === 'act') { for (const [m, p] of [[1, 1], [2, 0.5], [2.76, 0.3], [4.1, 0.15]]) { const g = gainEnv(t, 0.01, 1.8 / m ** 0.5, 0.5 * p, sfxBus); osc(t, 'sine', 110 * m, 2, g); } noise(t, { dur: 0.5, f0: 300, f1: 2500, Q: 0.8, peak: 0.3, a: 0.2 }); }
    },
    nat20(t) { const g = gainEnv(t, 0.02, 0.4, 0.4, sfxBus); osc(t, 'sine', 700, 0.4, g, 2600); [0.25, 0.32, 0.4, 0.5].forEach((off, i) => bell(t + off, 1568 * (1 + i * 0.25), 0.6, 0.28)); },
    nat1(t) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + 0.6); f.connect(sfxBus); const g = gainEnv(t, 0.02, 0.6, 0.5, f); osc(t, 'sawtooth', 220, 0.6, g, 82); },
    buzz(t) { for (const off of [0, 0.12]) { const g = gainEnv(t + off, 0.005, 0.08, 0.28, sfxBus); osc(t + off, 'square', 150, 0.09, g); } },
    hit(t) { const g = gainEnv(t, 0.004, 0.25, 0.7, sfxBus); osc(t, 'sine', 100, 0.25, g, 52); noise(t, { dur: 0.25, f0: 1800, f1: 400, Q: 0.8, peak: 0.3 }); },
    // A ball's voice, rebuilt to match the old films (measured from the two surviving preview clips, see docs/VOICE-MATCH.md): one smooth, sustained "bwip" per syllable, about 75 ms long with a 20 ms
    // gap, a narrow pulse wave (the buzz) through three vowel formants (the mouth), a soft attack and a rounded release, and NOTHING noisy in it. Four blips in ten swoop up or down by three to five
    // semitones; the rest hold their note. The profile (audio/voices.js) says whose throat it is (body pitch, formant scale, pulse width, scale, how often it swoops); the syllable plan says which note,
    // swoop and vowel this blip carries. A tiny random drift in pitch and loudness keeps it alive.
    blip(t, c) {
      const P = c.vp || voiceOf(c.who), pl = planOf(c, P)[c.j] || { st: 0, on: 0, off: 0, mid: null, vowel: 'a', onset: null, amp: 1, jit: 0, first: '' }, V = FORM3[pl.vowel] || FORM3.a, r = (k) => hash01(`${c.who}|${c.text}|${c.j}|${k}`);
      const gap = c.gap || 0.098, d = Math.max(0.045, Math.min(0.11, Math.min(gap - 0.014, 0.072 * Math.max(0.8, Math.min(1.3, P.len)) * (pl.filler ? 0.82 : 1)) * (0.7 + 0.3 * P.stac))), f0n = P.f0 * 2 ** ((pl.st + pl.jit) / 12), f = f0n > 480 ? 480 * (f0n / 480) ** 0.4 : f0n;   // a blip is about 78 ms whatever the rhythm: the rhythm moves the starts, not the length
      // the pitch line of this blip: a smooth S-curve from where it starts to where it ends (like the old clips: a short hold, a quick slide, a short hold), plus a dip in the middle for the dipping tones
      const NC = 28, curve = (mul) => { const a = new Float32Array(NC); for (let i = 0; i < NC; i++) { const u = i / (NC - 1), k = u < 0.15 ? 0 : u > 0.8 ? 1 : (() => { const x = (u - 0.15) / 0.65; return x * x * (3 - 2 * x); })(); a[i] = f * mul * 2 ** (((pl.on + (pl.off - pl.on) * k) + (pl.mid ? pl.mid * Math.sin(Math.PI * u) : 0)) / 12); } return a; };
      const src = ctx.createGain(), am = ctx.createGain(); src.connect(am); am.gain.value = 1;
      const buzz = ctx.createOscillator(), bg = ctx.createGain(); buzz.setPeriodicWave(pulseFor(P.pw)); buzz.frequency.setValueCurveAtTime(curve(1), t, d); bg.gain.value = 1; buzz.connect(bg); bg.connect(src); buzz.start(t); buzz.stop(t + d + 0.03);
      const oscs = [buzz];
      if (P.sub > 0.05) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueCurveAtTime(curve(0.5), t, d); g.gain.value = 0.5 * P.sub; o.connect(g); g.connect(src); o.start(t); o.stop(t + d + 0.03); oscs.push(o); }
      if (P.vib > 0 && d > 0.06) { const lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = 6; lg.gain.value = P.vib * 80; lf.connect(lg); for (const o of oscs) lg.connect(o.detune); lf.start(t); lf.stop(t + d + 0.03); }
      let tail = am; if (P.trill > 0 && (pl.first === 'r' || r('tr') < P.trill * 0.3)) { const tg = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain(); tg.gain.value = 0.62; lf.frequency.value = 25 + 5 * r('trf'); lg.gain.value = 0.38; lf.connect(lg); lg.connect(tg.gain); lf.start(t); lf.stop(t + d + 0.03); am.connect(tg); tail = tg; }
      // the mouth: three formants scaled by the size of the voice. A consonant sets where the mouth starts ("bw", "mw", "yah"), then it swings open into the vowel and closes a little.
      const env = ctx.createGain(), soft = ctx.createBiquadFilter(); env.gain.value = 0.0001; soft.type = 'lowpass'; soft.frequency.value = 4200; soft.Q.value = 0.6; env.connect(soft); soft.connect(voiceBus);   // nothing above about 4 kHz: bright, never sharp (the old clips fall away steeply there)
      const shim = 0.9 + 0.2 * r('sh');
      const peak = VOICE_PEAK * pl.amp * shim * P.gain * Math.max(0.6, Math.min(1.5, (200 / P.f0) ** 0.4)) / (1 + 0.5 * P.nasal) * LOUD;
      const plos = pl.onset === 'plosive', atk = plos ? 0.0018 : 0.004, rel = Math.min(0.02, d * 0.3), punch = (plos ? 0.35 : 0) + (pl.key ? 0.25 : 0);   // crisp front edge; a key word or a hard consonant starts louder and settles in 25 ms
      env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(peak * (1 + punch), t + atk); env.gain.linearRampToValueAtTime(peak * (0.86 - 0.12 * (pl.stress ? 0 : 1)), t + atk + 0.025); env.gain.setValueAtTime(peak * (0.86 - 0.12 * (pl.stress ? 0 : 1)), Math.max(t + atk + 0.025, t + d - rel)); env.gain.linearRampToValueAtTime(0.0001, t + d);
      const m = P.mouth, locus = { liquid: pl.first === 'w' ? [300, 700, 2200] : pl.first === 'y' ? [280, 2200, 3000] : pl.first === 'r' ? [420, 1300, 1700] : [350, 1100, 2600], nasal: [260, 1000, 2400], plosive: pl.first && 'bp'.includes(pl.first) ? [330, 900, 2300] : pl.first && 'dt'.includes(pl.first) ? [300, 1800, 2900] : [300, 1300, 2500] }[pl.onset] || null;
      const Q = FQ, gains = [1 - 0.4 * P.nasal, 0.72 * FG[1], 0.4 * FG[2] * P.bright];
      V.forEach((fc, k) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = Q[k]; const f0k = (locus ? locus[k] : fc * (1 - m * [0.3, 0.15, 0.08][k])) * P.form;
        b.frequency.setValueAtTime(f0k, t); b.frequency.linearRampToValueAtTime(fc * P.form, t + (plos ? 0.011 : 0.022 + 0.012 * m)); b.frequency.linearRampToValueAtTime(fc * P.form * (1 - 0.08 * m * (k === 0 ? 1 : 0.4)), t + d);
        g.gain.value = gains[k] * FG[0]; tail.connect(b); b.connect(g); g.connect(env); });
      // the chest: deep voices keep a warm low body that the three mouth filters would strip away (so Russia sounds big, not thin)
      const chest = Math.max(0, Math.min(1, (250 - P.f0) / 130)) * 0.8 + P.sub * 0.3; if (chest > 0.05) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'lowpass'; b.frequency.value = 380; b.Q.value = 0.7; g.gain.value = chest * CH0; tail.connect(b); b.connect(g); g.connect(env); }
      if (P.nasal > 0.05) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = 5; b.frequency.value = 1050 * P.form; g.gain.value = 1.5 * P.nasal; tail.connect(b); b.connect(g); g.connect(env); }       // the nasal lift: a bump up in the mask, not a hum down in the chest
      if (plos) { const tk = ctx.createOscillator(), tg = ctx.createGain(), tf = ('bp'.includes(pl.first) ? 700 : 'dt'.includes(pl.first) ? 2300 : 1500) * P.form; tk.type = 'triangle'; tk.frequency.setValueAtTime(tf * 1.25, t); tk.frequency.exponentialRampToValueAtTime(tf, t + 0.01);
        tg.gain.setValueAtTime(0.0001, t); tg.gain.linearRampToValueAtTime(0.6 * peak / Math.max(0.001, 1), t + 0.0012); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.012); tk.connect(tg); tg.connect(voiceBus); tk.start(t); tk.stop(t + 0.016); tk.onended = () => { try { tg.disconnect(); } catch (e) {} }; }   // the click of a p, t, k, b, d or g: a tiny pitched pop (no noise, so nothing hisses)
      buzz.onended = () => { try { env.disconnect(); soft.disconnect(); } catch (e) {} };
    },
  };

  // ---- the bed
  const crumbs = [[-1e9, 0.25]], actCrumbs = [[-1e9, 1]]; let sched = 0, timer = null;
  const intensityAt = (t) => { let v = 0.25; for (const [at, x] of crumbs) if (at <= t) v = x; return v; };
  const actAt = (t) => { let v = 1; for (const [at, x] of actCrumbs) if (at <= t) v = x; return ACT_BED[v] || ACT_BED[1]; };
  // the layers an act adds (item 21). Each is plain oscillators and noise, scheduled one bar at a time like the rest of the bed.
  function actLayers(A, n, t, beat, rootM, pad, I) {
    const gain = 0.7 + 0.3 * I;
    if (A.hats) for (let s = 0; s < 8; s++) noise(t + s * beat / 2, { dur: 0.03, ft: 'highpass', f0: 7500, Q: 0.5, peak: (s % 2 ? 0.07 : 0.045) * gain, out: bedBus, off: s * 0.29 + n });   // eighth-note hats from the round of 16
    if (A.bass) for (let s = 0; s < 8; s++) { const tt = t + s * beat / 2, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 1.2; const g = gainEnv(tt, 0.004, beat * 0.42, (s % 2 ? 0.13 : 0.2) * gain, bedBus); f.connect(g); osc(tt, 'sawtooth', mtof(rootM + (s === 6 ? 7 : 0)), beat * 0.45, f); }   // a driving eighth-note bass from the quarter-finals
    if (A.snare) { const roll = n % 4 === 3 ? 8 : n % 2 === 1 ? 4 : 0; for (let i = 0; i < roll; i++) { const tt = t + (4 - roll / 4) * beat + i * beat / 4; noise(tt, { dur: 0.07, f0: 2600, Q: 0.7, peak: (0.05 + 0.016 * i) * gain, out: bedBus, off: i * 0.21 + n }); } }   // snare rolls into every second bar line (the last two beats every fourth bar)
    if (A.choir) for (const m of [pad[0] + 12, pad[2] + 12, pad[1]]) { const e = ctx.createGain(); e.gain.value = 0.0001; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.045 * gain, t + beat * 1.6); e.gain.setValueAtTime(0.045 * gain, t + beat * 4 - 0.1); e.gain.linearRampToValueAtTime(0.0001, t + beat * 4 + 0.6); e.connect(bedBus);
      for (const [fc, q, w] of [[800, 5, 1], [1250, 6, 0.6]]) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = q; const g = ctx.createGain(); g.gain.value = w; f.connect(g); g.connect(e); for (const det of [-9, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + beat * 4 + 0.7); } } }   // a choir pad: two saws through vowel (ah) filters
    if (A.drums) { for (let s = 0; s < 4; s++) { const tt = t + s * beat, g = gainEnv(tt, 0.003, 0.2, 0.34, bedBus); osc(tt, 'sine', 130, 0.2, g, 44); }
      for (const s of [1, 3]) { const tt = t + s * beat; noise(tt, { dur: 0.13, f0: 1900, Q: 0.6, peak: 0.2 * gain, out: bedBus, off: s * 0.4 + n }); const g = gainEnv(tt, 0.002, 0.1, 0.14, bedBus); osc(tt, 'triangle', 190, 0.1, g, 120); }
      for (let s = 0; s < 16; s++) if (s % 2) noise(t + s * beat / 4, { dur: 0.02, ft: 'highpass', f0: 9000, Q: 0.5, peak: 0.05 * gain, out: bedBus, off: s * 0.17 }); }   // full drums in the final: four on the floor, snare on 2 and 4, sixteenth hats
    if (A.brass) for (const [off, d] of [[0, 0.42], [2.5, 0.3]]) { const tt = t + off * beat, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(500, tt); f.frequency.linearRampToValueAtTime(2600, tt + 0.07); f.frequency.exponentialRampToValueAtTime(900, tt + d);
      const g = gainEnv(tt, 0.012, d, 0.1 * gain, bedBus); f.connect(g); for (const m of [pad[0], pad[2], pad[3]]) { osc(tt, 'sawtooth', mtof(m), d + 0.05, f); osc(tt, 'sawtooth', mtof(m) * 1.004, d + 0.05, f); } }   // brass stabs on 1 and the off-beat of 3
  }
  function bar(n, t) {
    const A = actAt(t), I = Math.min(1, intensityAt(t) + A.lift * 0.5), ch = CH[n % 8], cyc = Math.floor(n / 8), beat = 60 / A.bpm, len = beat * 4, vary = hash01('cyc' + cyc), K = A.key, rootM = ch.root + K, pad = ch.pad.map((m) => m + K);
    for (const m of pad) for (const det of [-6, 6]) { const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.55); g.gain.setValueAtTime(0.03, t + len - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.8);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650 + 1500 * I + 300 * vary; f.connect(g); g.connect(bedBus); const os = ctx.createOscillator(); os.type = 'triangle'; os.frequency.value = mtof(m); os.detune.value = det; os.connect(f); os.start(t); os.stop(t + len + 0.9); }
    for (const [off, mult, pk] of [[0, 1, 0.34], [2, 1, 0.22], [3.5, 1.5, 0.1]]) { const tt = t + off * beat, g = gainEnv(tt, 0.012, beat * 1.4, pk, bedBus); osc(tt, 'sine', mtof(rootM) * mult, beat * 1.5, g); }
    actLayers(A, n, t, beat, rootM, pad, I);
    if (I >= 0.3) for (let s = 0; s < 8; s++) { const r = hash01('arp' + n + ':' + s); if (s % 2 && r < 0.3 + 0.1 * (1 - I)) continue; const m = pad[(Math.floor(r * 100) + s) % 4] + (s % 4 === 3 ? 12 : 0), tt = t + s * beat / 2, g = gainEnv(tt, 0.004, 0.22, 0.09 * I, bedBus);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800 + 2200 * I; f.connect(g); const os = ctx.createOscillator(); os.type = 'triangle'; os.frequency.value = mtof(m); os.connect(f); os.start(tt); os.stop(tt + 0.3); }
    if (I >= 0.5) for (let s = 0; s < 8; s++) if (s % 2) noise(t + s * beat / 2, { dur: 0.035, ft: 'highpass', f0: 6500, Q: 0.5, peak: 0.05 * I, out: bedBus, off: s * 0.37 });
    if (I >= 0.8) for (const off of [0, 2]) { const tt = t + off * beat, g = gainEnv(tt, 0.003, 0.18, 0.26, bedBus); osc(tt, 'sine', 120, 0.18, g, 46); }
  }
  const barLen = (60 / BPM) * 4, bed = {
    setIntensity(x, at = 0) { crumbs.push([at, Math.max(0, Math.min(1, x))]); if (crumbs.length > 400) crumbs.splice(1, 100); },
    // schedule bars up to `until` (context seconds); live: call every 250 ms with currentTime + 2.5
    // the bar length follows the act's tempo (v11 item 21)
    setAct(n, at = 0) { actCrumbs.push([at, Math.max(1, Math.min(ACT_BED.length - 1, n | 0 || 1))]); if (actCrumbs.length > 200) actCrumbs.splice(1, 50); },
    barLenAt: (t) => (240 / actAt(t).bpm),
    fill(until) { if (!sched) sched = Math.max(ctx.currentTime, 0) + 0.05; let n = bed.n || 0; while (sched < until) { bar(n++, sched); sched += 240 / actAt(sched).bpm; } bed.n = n; },
    start() { if (timer) return; const tick = () => bed.fill(ctx.currentTime + 2.5); tick(); timer = setInterval(tick, 250); },
    stop() { if (timer) clearInterval(timer); timer = null; }, n: 0, barLen,
  };
  // ducking: the bed dips under a speaking ball and comes back; overlapping speakers merge into one dip (no jumps)
  let dEnd = -1;
  const duck = (t, dur, depth = 0.55) => { const g = bedBus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(bedNom * depth, t, 0.04); dEnd = t < dEnd ? Math.max(dEnd, t + dur) : t + dur; g.setTargetAtTime(bedNom, dEnd, 0.15); };

  function play(c, when) { if (c.kind === 'duck') return duck(when, c.dur || 1, c.depth); if (c.kind === 'act') { if (c.n) bed.setAct(c.n, when); if (c.level != null) bed.setIntensity(c.level, when); return; } if (c.kind === 'mood') return bed.setIntensity(c.level, when); const f = S[c.kind]; if (f) f(when, c); }
  const level = () => { const a = new Float32Array(an.fftSize); an.getFloatTimeDomainData(a); let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };
  return { ctx, play, bed, level, master, buses: { bed: bedBus, sfx: sfxBus, voice: voiceBus }, limiter: lim, opts: o };
}
