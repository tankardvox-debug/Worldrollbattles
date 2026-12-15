// Banjo-Kazooie-style voices: every syllable is one short pitched "bwip" (pulse wave through vowel formants, soft attack and release, no noise),
// the pitch steps through a pentatonic scale with a sentence melody. Each country borrows register, pulse width, vibrato, vowel colour and speed from its language family.
import { SR, rngS } from './synth.mjs';
import { BLIP, GAP, plan } from './speech.mjs';
const FAM = {
  romance: 'ES FR IT PT RO AD MC SM VA MX AR CO CL PE VE EC BO PY UY CU DO GT HN SV NI CR PA HT BR AO MZ CV GW ST GQ',
  germanic: 'DE NL SE NO DK IS AT CH LI LU BE GB IE US CA AU NZ ZA',
  slavic: 'RU UA BY PL CZ SK BG RS HR SI BA ME MK LT LV EE FI HU AL XK MD',
  arabic: 'SA AE QA KW BH OM YE IQ SY LB JO EG LY TN DZ MA SD MR SO DJ KM PS IR AF PK',
  turkic: 'TR AZ KZ UZ TM KG TJ GE AM CY MN',
  indic: 'IN BD LK NP BT MV MM TH LA KH',
  eastasian: 'CN JP KR KP VN TW SG MY ID PH BN TL HK',
  african: 'NG GH SN ML BF NE TD CM CF CG CD GA GN SL LR CI TG BJ GM ET ER KE UG TZ RW BI MW ZM ZW BW NA LS SZ MG MU SC',
  oceanic: 'FJ PG SB VU WS TO TV KI NR PW MH FM',
};
const FAMOF = {}; for (const [f, s] of Object.entries(FAM)) for (const c of s.split(' ')) FAMOF[c] = f;
// reg: register multiplier, pw: pulse width, vib: vibrato depth, slide: starting glide in semitones (negative = from below), swing: rhythm swing, br: formant brightness, sc: scale offsets (semitones)
const FP = {
  romance:   { reg: 1.08, pw: 0.30, vib: 0.012, slide: -1.6, swing: 0.10, br: 1.0,  sc: [0, 2, 4, 7, 9] },
  germanic:  { reg: 0.90, pw: 0.42, vib: 0.006, slide: -1.0, swing: 0.00, br: 0.9,  sc: [0, 2, 5, 7, 9] },
  slavic:    { reg: 0.86, pw: 0.36, vib: 0.008, slide: -2.0, swing: 0.04, br: 0.85, sc: [0, 3, 5, 7, 10] },
  arabic:    { reg: 0.96, pw: 0.26, vib: 0.016, slide: -1.2, swing: 0.06, br: 1.05, sc: [0, 1, 4, 7, 8] },
  turkic:    { reg: 0.94, pw: 0.34, vib: 0.010, slide: -1.4, swing: 0.02, br: 0.95, sc: [0, 2, 3, 7, 9] },
  indic:     { reg: 1.04, pw: 0.28, vib: 0.018, slide: -1.8, swing: 0.08, br: 1.0,  sc: [0, 2, 4, 7, 9] },
  eastasian: { reg: 1.16, pw: 0.22, vib: 0.007, slide: -0.8, swing: 0.00, br: 1.15, sc: [0, 2, 4, 7, 9] },
  african:   { reg: 1.00, pw: 0.32, vib: 0.010, slide: -1.5, swing: 0.12, br: 0.95, sc: [0, 2, 4, 6, 9] },
  oceanic:   { reg: 1.10, pw: 0.38, vib: 0.012, slide: -1.2, swing: 0.05, br: 1.0,  sc: [0, 2, 4, 7, 9] },
};
const FORM = { a: [800, 1150, 2800], e: [530, 1840, 2480], i: [290, 2300, 3010], o: [570, 840, 2410], u: [320, 800, 2200] };
const hashStr = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function voiceFor(world) {
  const iso2 = new Map(world.countries.map((c) => [c.id, c.iso2.toUpperCase()])), cache = new Map();
  return (id) => {
    if (cache.has(id)) return cache.get(id);
    const h = hashStr(id), r = rngS(h), fam = FAMOF[iso2.get(id)] || 'germanic', fp = FP[fam];
    const v = { fam, f0: (150 + r() * 120) * fp.reg, pw: fp.pw + (r() - 0.5) * 0.06, vib: fp.vib, slide: fp.slide, swing: fp.swing, br: fp.br * (0.93 + r() * 0.2), sc: fp.sc, seed: h, step: 0.78 + r() * 0.5 };
    cache.set(id, v); return v;
  };
}
function bpk(f, Q) { const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q), a0 = 1 + al; return { b0: al / a0, b2: -al / a0, a1: -2 * c / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
const run = (k, x) => { const y = k.b0 * x + k.b2 * k.x2 - k.a1 * k.y1 - k.a2 * k.y2; k.x2 = k.x1; k.x1 = x; k.y2 = k.y1; k.y1 = y; return y; };
const NH = 14;
// text -> mono Float32Array (natural speed from src/speech.mjs). opts: ghost (lower, echoing), gain
export function speak(voice, text, opts = {}) {
  const gain = opts.gain ?? 0.5, ghost = !!opts.ghost, it = plan(text), total = it.reduce((a, x) => a + (x.type === 's' ? BLIP + GAP : x.dur), 0);
  const n = Math.round((total + 0.15) * SR), o = new Float32Array(n), r = rngS(voice.seed + hashStr(text)), sentLen = it.filter((x) => x.type === 's').length;
  const q = /\?/.test(text), ex = /!/.test(text), f0 = voice.f0 * (ghost ? 0.82 : 1);
  let t = 0, idx = Math.floor(r() * 5), si = 0, last = f0;
  const k1 = bpk(800, 7), k2 = bpk(1500, 9), k3 = bpk(2600, 11);
  let ph = 0;
  for (const x of it) {
    if (x.type === 'p') { t += x.dur; continue; }
    // melody: random walk on the scale with a sentence contour
    const prog = si / Math.max(1, sentLen - 1); let step = Math.round((r() - 0.5) * 2 * 2 * voice.step);
    if (si === 0) step = 0; idx = Math.max(0, Math.min(9, idx + step));
    let semis = voice.sc[idx % 5] + 12 * Math.floor(idx / 5);
    if (q && si >= sentLen - 2) semis += 3 + (si === sentLen - 1 ? 2 : 0); else if (!q && si === sentLen - 1 && sentLen > 2) semis -= 3;
    if (ex && si === 0) semis += 4; if (ex && si === sentLen - 1) semis += 1;
    const base = f0 * Math.pow(2, semis / 12) * 0.62, fm = FORM[x.v] || FORM.a, b = voice.br;
    const sw = (si % 2 ? voice.swing * BLIP : 0), i0 = Math.round((t + sw) * SR), len = Math.round(BLIP * SR), a = Math.round(0.005 * SR), rel = Math.round(0.024 * SR);
    Object.assign(k1, bpk(fm[0] * (0.97 + 0.06 * r()), 7), { x1: k1.x1, x2: k1.x2, y1: k1.y1, y2: k1.y2 });
    Object.assign(k2, bpk(fm[1] * b * (0.97 + 0.06 * r()), 9), { x1: k2.x1, x2: k2.x2, y1: k2.y1, y2: k2.y2 });
    Object.assign(k3, bpk(fm[2] * b, 11), { x1: k3.x1, x2: k3.x2, y1: k3.y1, y2: k3.y2 });
    const acc = x.c && x.c.length > 1 ? 1.12 : 1;
    for (let i = 0; i < len && i0 + i < n; i++) {
      const u = i / len, gl = Math.pow(2, (voice.slide * Math.exp(-i / SR * 70)) / 12), f = base * gl * (1 + voice.vib * Math.sin(2 * Math.PI * 6 * (t + i / SR)));
      ph += f / SR; if (ph > 1) ph -= 1;
      let src = 0; for (let h = 1; h <= NH; h++) src += Math.sin(Math.PI * h * voice.pw) * Math.sin(2 * Math.PI * ph * h) / h;
      const e = Math.min(1, i / a) * Math.min(1, (len - i) / rel) * (1 - 0.18 * u) * acc;
      o[i0 + i] += (run(k1, src) + 0.62 * run(k2, src) + 0.28 * run(k3, src)) * e * gain * 0.62;
    }
    t += BLIP + GAP; si++;
  }
  if (ghost) { const e = Math.round(0.11 * SR), out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = o[i] + (i >= e ? 0.38 * o[i - e] : 0) + (i >= 2 * e ? 0.16 * o[i - 2 * e] : 0); return out; }
  return o;
}
