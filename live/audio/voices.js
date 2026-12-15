// VOICES: who each country ball sounds like. Pure data and maths (no Web Audio), so the stage, the cues, the synth and the tests all read the same profile.
//
// Banjo-Kazooie style: a ball does not talk, it babbles: a fast stream of short rubbery blips, one per syllable of the text it is "saying", each with a little pitch scoop,
// a vowel colour taken from the letters, and a consonant puff at the front. What makes one ball sound different from another is the PROFILE:
//   f0      body pitch in Hz (big countries low, small ones high)         form    formant scale (big body = lower, "bigger mouth"; 1 = average)
//   span    how far the pitch wanders, in semitones                       rate    babble speed (syllables per character, 1 = normal)
//   len     blip length (short = clipped, long = drawled)                 style   the melody of a sentence: flat, lilt, drop, sing, uptalk, bounce, tonal, wobble, clip
//   rough   growl (0..1)   nasal (0..1)   breath (0..1)   bright (source brightness)   sub (a sub-octave body for the biggest voices)   trill (rolled R)   vib (vibrato)
// ~60 countries are hand-cast below. Every other country is cast from its population (size) and continent, so a ball never changes voice and nobody sounds like a copy.
const h32 = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const hash01 = (s) => h32(s) / 4294967296;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const STYLES = ['flat', 'lilt', 'drop', 'sing', 'uptalk', 'bounce', 'tonal', 'wobble', 'clip'];
const BASE = { f0: 190, span: 4, form: 1, rate: 1, len: 1, style: 'bounce', rough: 0, nasal: 0, breath: 0, bright: 1, sub: 0, trill: 0, vib: 0, gain: 1,
  scale: 'penta', leap: 0.3, stac: 0.7, bend: 3, mouth: 0.6, wave: 'grunt', glide: 0.36, up: 0.65, endUp: 0.8 };
// the width of the pulse in the buzz for each kind of voice (see synth.js pulseFor): thin and nosey .. hollow
export const PULSE_W = { reed: 0.2, grunt: 0.3, buzz: 0.27, soft: 0.38, hollow: 0.45 };

// What a way of speaking is made of (every country picks one, then bends it):
//   scale  the notes its tune is picked from (so the babble is a tune, not random beeps)       leap   how often the tune jumps by a big step instead of a small one
//   stac   how much of the gap each blip fills: low = crisp "tk tk tk", high = joined "bwahwahwah"      bend   how far the pitch slides inside every blip, in semitones
//   mouth  how far the mouth swings from closed ("bw") to open ("ah") in every blip        wave   the buzz the voice starts from: grunt, reed (thin, nosey), hollow, soft, buzz (low, fat)
export const SCALES = { penta: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor5: [0, 3, 5, 7, 10], arp: [0, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10], raga: [0, 1, 4, 5, 7, 8, 11], fifths: [0, 5, 7, 10], phry: [0, 1, 4, 5, 7, 8, 10] };
export const WAVES = ['grunt', 'reed', 'hollow', 'soft', 'buzz'];
const STYLE_DEF = {
  flat: { glide: 0.26, endUp: 0.6, scale: 'penta', leap: 0.15, stac: 0.8, bend: 2.0, mouth: 0.3, wave: 'soft' },     lilt: { glide: 0.36, scale: 'major', leap: 0.4, stac: 0.6, bend: 3, mouth: 0.55, wave: 'reed' },
  drop: { glide: 0.4, up: 0.2, endUp: 0.4, scale: 'minor5', leap: 0.3, stac: 0.9, bend: 5.5, mouth: 0.85, wave: 'buzz' },    sing: { glide: 0.4, scale: 'arp', leap: 0.65, stac: 0.72, bend: 3.5, mouth: 0.6, wave: 'grunt' },
  uptalk: { glide: 0.36, up: 0.75, scale: 'penta', leap: 0.22, stac: 0.85, bend: 3.2, mouth: 0.5, wave: 'grunt' }, bounce: { glide: 0.4, scale: 'blues', leap: 0.55, stac: 0.62, bend: 4.5, mouth: 0.75, wave: 'grunt' },
  tonal: { glide: 0.5, scale: 'penta', leap: 0.2, stac: 0.85, bend: 5.5, mouth: 0.4, wave: 'soft' },    wobble: { glide: 0.4, scale: 'raga', leap: 0.4, stac: 0.75, bend: 3, mouth: 0.55, wave: 'reed' },
  clip: { glide: 0.25, scale: 'fifths', leap: 0.55, stac: 0.38, bend: 1.5, mouth: 0.35, wave: 'hollow' },
};

// ---- hand-cast voices. The comment says what the idea is.
const CAST = {
  // the big and the gruff
  RUS: { f0: 86, form: 0.76, span: 2.6, rate: 0.72, len: 1.45, style: 'drop', rough: 0.8, sub: 0.75, bright: 0.55, trill: 0.5, gain: 1.1, scale: 'minor5', wave: 'buzz', stac: 0.95, bend: 5, leap: 0.25, mouth: 0.9 },      // a bear in a fur hat: slow, deep, growly, every sentence falls
  CHN: { f0: 175, form: 0.96, span: 3.5, rate: 1.1, len: 0.95, style: 'tonal', nasal: 0.3, bright: 0.95, bend: 6, stac: 0.82 },                                          // every syllable carries its own tone
  IND: { f0: 205, form: 1.0, span: 4.5, rate: 1.25, len: 0.95, style: 'wobble', nasal: 0.35, vib: 0.2, scale: 'raga', wave: 'reed', stac: 0.7 },                                           // the head-wobble lilt
  USA: { f0: 138, form: 0.92, span: 5.5, rate: 1.1, len: 1.0, style: 'bounce', rough: 0.2, bright: 1.05, gain: 1.15, scale: 'blues', wave: 'grunt', stac: 0.7, bend: 5.2, leap: 0.6, mouth: 0.85 },                                 // loud, big, brash, a bit of a drawl
  BRA: { f0: 172, form: 1.0, span: 6.5, rate: 1.3, len: 1.1, style: 'bounce', breath: 0.25, bright: 0.95, vib: 0.15 },                              // warm, fast, melodic, smiley
  IDN: { f0: 185, form: 1.0, span: 4, rate: 1.15, len: 1.0, style: 'sing', breath: 0.15 },
  PAK: { f0: 170, form: 0.98, span: 4, rate: 1.15, style: 'wobble', nasal: 0.3, rough: 0.1 },
  NGA: { f0: 128, form: 0.9, span: 6, rate: 1.1, len: 1.1, style: 'bounce', breath: 0.15, rough: 0.1, vib: 0.1, scale: 'blues', stac: 0.78 },                                   // big, warm, booming, musical
  BGD: { f0: 215, form: 1.02, span: 4, rate: 1.2, style: 'wobble', nasal: 0.25 },
  MEX: { f0: 168, form: 0.98, span: 6, rate: 1.3, style: 'sing', vib: 0.15, bright: 1.05, scale: 'arp', stac: 0.68 },
  JPN: { f0: 330, form: 1.14, span: 2.8, rate: 1.2, len: 0.85, style: 'flat', bright: 1.2, nasal: 0.15, scale: 'penta', wave: 'soft', stac: 0.78, bend: 2.4, leap: 0.12, mouth: 0.25 },                                          // high, bright and even: every syllable the same length, hardly any wander
  ETH: { f0: 158, form: 0.97, span: 5, rate: 1.1, style: 'sing', breath: 0.2 },
  PHL: { f0: 215, form: 1.04, span: 5, rate: 1.25, style: 'sing', breath: 0.1 },
  EGY: { f0: 165, form: 0.97, span: 5, rate: 1.15, style: 'lilt', rough: 0.25, nasal: 0.3 },
  VNM: { f0: 235, form: 1.06, span: 3.5, rate: 1.2, len: 0.9, style: 'tonal', nasal: 0.3 },
  TUR: { f0: 148, form: 0.93, span: 4, rate: 1.15, style: 'bounce', rough: 0.25 },
  IRN: { f0: 160, form: 0.96, span: 4.5, rate: 1.1, style: 'lilt', rough: 0.2, nasal: 0.2 },
  DEU: { f0: 112, form: 0.86, span: 2.2, rate: 1.05, len: 0.75, style: 'clip', rough: 0.3, bright: 0.9, trill: 0.1, wave: 'hollow', stac: 0.36, leap: 0.55, bend: 2.6 },                                // clipped, hard, precise, low: a drill sergeant who files taxes
  THA: { f0: 250, form: 1.08, span: 4, rate: 1.1, len: 1.1, style: 'tonal', breath: 0.2, bright: 1.1 },
  GBR: { f0: 232, form: 1.1, span: 4.2, rate: 1.0, len: 0.78, style: 'lilt', nasal: 0.38, bright: 1.12, breath: 0.05, scale: 'major', wave: 'reed', stac: 0.42, bend: 3.2, leap: 0.55, mouth: 0.4 },                              // posh: high, crisp, pursed, every phrase rises and then falls: "I say, rather"
  FRA: { f0: 218, form: 1.06, span: 5, rate: 1.15, style: 'lilt', nasal: 0.6, breath: 0.2, bright: 1.0, trill: 0.2, scale: 'major', wave: 'soft', stac: 0.95, bend: 3.2, leap: 0.3, mouth: 0.5 },                                // nasal, airy, the last syllable leans
  ITA: { f0: 188, form: 1.0, span: 7.5, rate: 1.45, len: 0.9, style: 'sing', vib: 0.3, bright: 1.12, gain: 1.1, scale: 'arp', wave: 'grunt', stac: 0.66, bend: 4.2, leap: 0.75, mouth: 0.8 },                                    // fast, loud, hands everywhere
  ZAF: { f0: 145, form: 0.94, span: 4.5, rate: 1.0, style: 'bounce', rough: 0.15 },
  KOR: { f0: 238, form: 1.07, span: 3.5, rate: 1.35, len: 0.8, style: 'clip', nasal: 0.2, bright: 1.1 },
  COL: { f0: 178, form: 1.0, span: 6, rate: 1.3, style: 'sing', breath: 0.15 },
  ESP: { f0: 185, form: 1.0, span: 5.5, rate: 1.42, len: 0.85, style: 'sing', trill: 0.7, bright: 1.1, scale: 'phry', stac: 0.6, leap: 0.6 },                                          // machine-gun rolled Rs
  UKR: { f0: 150, form: 0.94, span: 4.5, rate: 1.05, style: 'sing', rough: 0.15, breath: 0.1 },
  ARG: { f0: 172, form: 1.0, span: 6.5, rate: 1.35, style: 'sing', vib: 0.2, bright: 1.05 },
  POL: { f0: 158, form: 0.95, span: 3, rate: 1.1, len: 0.85, style: 'clip', rough: 0.2, breath: 0.1 },
  CAN: { f0: 162, form: 0.97, span: 3.5, rate: 0.95, len: 1.05, style: 'uptalk', bright: 0.85, breath: 0.1 },                                        // polite, soft, rises at the end: "eh?"
  AUS: { f0: 148, form: 0.97, span: 4.5, rate: 0.85, len: 1.25, style: 'uptalk', nasal: 0.28, rough: 0.12, bright: 0.95, stac: 0.92, bend: 3.8, mouth: 0.6 },                           // laid back, drawled, every sentence is a question
  NLD: { f0: 148, form: 0.95, span: 4.5, rate: 1.1, style: 'bounce', rough: 0.4, bright: 0.95 },                                                    // throaty G
  SAU: { f0: 150, form: 0.94, span: 3.5, rate: 0.95, len: 1.15, style: 'lilt', rough: 0.3, nasal: 0.2 },
  ARE: { f0: 162, form: 0.96, span: 3.5, rate: 0.95, style: 'lilt', rough: 0.2, nasal: 0.2, bright: 1.05 },
  ISR: { f0: 175, form: 0.98, span: 5, rate: 1.4, len: 0.85, style: 'bounce', rough: 0.2, bright: 1.1, gain: 1.1 },
  SWE: { f0: 192, form: 1.03, span: 6, rate: 1.0, style: 'sing', breath: 0.15, bright: 1.0 },                                                       // singsong pitch accents
  NOR: { f0: 168, form: 0.98, span: 6.5, rate: 1.0, len: 1.1, style: 'sing', breath: 0.1, bright: 0.95 },
  DNK: { f0: 165, form: 0.97, span: 3.5, rate: 1.3, len: 0.9, style: 'flat', breath: 0.3, nasal: 0.1, bright: 0.85 },                                // mumbled, soft, swallowed
  FIN: { f0: 138, form: 0.92, span: 2.4, rate: 0.85, len: 1.15, style: 'flat', rough: 0.15, bright: 0.8 },                                          // deadpan: almost no wander
  ISL: { f0: 205, form: 1.04, span: 5.5, rate: 0.95, len: 1.1, style: 'sing', breath: 0.2, bright: 1.0 },
  IRL: { f0: 205, form: 1.05, span: 7, rate: 1.25, style: 'lilt', vib: 0.25, bright: 1.05, trill: 0.2, scale: 'major', leap: 0.5, bend: 4 },                                            // the lilt: up, down and round the corner
  PRT: { f0: 190, form: 1.0, span: 4, rate: 1.3, style: 'lilt', breath: 0.3, bright: 0.85 },                                                        // hushed, swallowed vowels
  GRC: { f0: 170, form: 0.98, span: 5, rate: 1.2, style: 'sing', rough: 0.15, trill: 0.2 },
  CHE: { f0: 180, form: 1.0, span: 3.2, rate: 0.9, len: 0.9, style: 'clip', bright: 1.0 },                                                          // precise, unhurried
  AUT: { f0: 140, form: 0.93, span: 5, rate: 1.0, style: 'sing', rough: 0.15 },
  BEL: { f0: 185, form: 1.0, span: 4, rate: 1.1, style: 'lilt', nasal: 0.3 },
  NZL: { f0: 172, form: 1.0, span: 4, rate: 0.9, len: 1.15, style: 'uptalk', nasal: 0.2, bright: 0.95, breath: 0.1 },
  SGP: { f0: 255, form: 1.1, span: 3.5, rate: 1.4, len: 0.75, style: 'clip', nasal: 0.3, bright: 1.15 },
  JAM: { f0: 125, form: 0.9, span: 5.5, rate: 0.9, len: 1.25, style: 'bounce', breath: 0.2, rough: 0.1, vib: 0.1, scale: 'blues', stac: 0.85 },                                  // deep, slow, warm, relaxed
  CUB: { f0: 160, form: 0.97, span: 6, rate: 1.1, len: 1.1, style: 'sing', breath: 0.15 },
  KEN: { f0: 150, form: 0.95, span: 5, rate: 1.0, style: 'bounce', breath: 0.1 },
  GHA: { f0: 145, form: 0.94, span: 5.5, rate: 1.05, style: 'bounce', breath: 0.1, vib: 0.1 },
  PRK: { f0: 150, form: 0.94, span: 2, rate: 0.95, len: 0.8, style: 'clip', rough: 0.3, bright: 0.9 },
  MNG: { f0: 130, form: 0.9, span: 3, rate: 0.9, len: 1.2, style: 'drop', rough: 0.35, bright: 0.8 },
  // the tiny ones squeak
  MLT: { f0: 405, form: 1.28, span: 6, rate: 1.4, len: 0.85, style: 'bounce', bright: 1.2, wave: 'reed', stac: 0.55 },
  MCO: { f0: 440, form: 1.32, span: 5, rate: 1.2, len: 0.8, style: 'lilt', nasal: 0.5, bright: 1.2, scale: 'major', wave: 'reed', stac: 0.4, leap: 0.5 },                                               // tiny and very, very posh
  LUX: { f0: 395, form: 1.26, span: 4, rate: 1.1, style: 'lilt', nasal: 0.4, bright: 1.15, wave: 'reed' },
  VAT: { f0: 360, form: 1.2, span: 2, rate: 0.8, len: 1.2, style: 'flat', breath: 0.2, bright: 0.9, wave: 'soft', stac: 0.95 },                                              // hushed, solemn
};

// ---- the rest are cast from size and region
const REGION = {
  'Europe': { style: 'lilt', rate: 1.05, span: 4.5 }, 'Asia': { style: 'wobble', rate: 1.1, span: 4 }, 'Africa': { style: 'bounce', rate: 1.05, span: 5.5, breath: 0.1 },
  'North America': { style: 'bounce', rate: 1.1, span: 5.5 }, 'South America': { style: 'sing', rate: 1.25, span: 6, breath: 0.1 }, 'Oceania': { style: 'uptalk', rate: 0.9, span: 4.5, len: 1.15, breath: 0.1 },
};
const bodyHz = (f) => { const b = 135 * 1.12 * (f / 86) ** 0.72; return b > 330 ? 330 + (b - 330) * 0.5 : b; };   // lifted a little more after the user heard it as too deep and chesty
let ROSTER = {};
export function setRoster(list) { ROSTER = Object.fromEntries((list || []).map((c) => [c.id, c])); cache.clear(); }
const cache = new Map();

// Size sets pitch: 1.4 billion people ~ 125 Hz, 10 million ~ 230 Hz, 100 thousand ~ 400 Hz, with some wander so neighbours differ.
export function voiceOf(id) {
  if (cache.has(id)) return cache.get(id);
  const c = ROSTER[id] || {}, r = (k) => hash01(id + '|' + k), pop = c.pop > 0 ? c.pop : 1e7, reg = REGION[c.cont] || REGION.Europe;
  let f0 = clamp(230 * (pop / 1e7) ** -0.12, 115, 430) * (0.88 + 0.24 * r('f0'));
  if (c.island) { f0 *= 1.1; }
  const derived = { f0, span: reg.span * (0.85 + 0.3 * r('span')), form: 1, rate: reg.rate * (0.9 + 0.2 * r('rate')), len: (reg.len || 1) * (0.9 + 0.2 * r('len')), style: reg.style, breath: reg.breath || 0,
    rough: pop > 1.2e8 && r('rough') > 0.4 ? 0.15 + 0.2 * r('r2') : r('rough') > 0.85 ? 0.2 : 0, nasal: r('nasal') > 0.75 ? 0.3 : 0, bright: 0.9 + 0.25 * r('bright'), sub: f0 < 135 ? 0.3 : 0,
    trill: r('trill') > 0.8 ? 0.4 : 0, vib: r('vib') > 0.85 ? 0.15 : 0 };
  derived.form = clamp((f0 / 190) ** -0.33, 0.78, 1.34);
  const style = (CAST[id] || {}).style || derived.style, p = { ...BASE, ...STYLE_DEF[style], ...derived, ...(CAST[id] || {}) }; p.id = id; p.cast = !!CAST[id];
  if (!CAST[id]) { p.leap = clamp(p.leap * (0.75 + 0.5 * r('leap')), 0.05, 0.85); p.bend = clamp(p.bend * (0.8 + 0.4 * r('bend')), 0.4, 7); p.stac = clamp(p.stac * (0.88 + 0.24 * r('stac')), 0.3, 0.97); p.scale = r('sc') > 0.65 ? ['penta', 'major', 'blues', 'arp', 'minor5'][Math.floor(r('sc2') * 5)] : p.scale; if (r('wv') > 0.7) p.wave = WAVES[Math.floor(r('wv2') * 5)]; }
  p.f0 = bodyHz(p.f0); p.pw = PULSE_W[p.wave] || 0.3; p.nasal = Math.max(p.nasal, id === 'RUS' ? 0.06 : 0.16); p.bright = clamp(p.bright * 1.1, 0.7, 1.45); p.form = clamp(p.form * 1.05, 0.7, 1.43);   // forward in the mask: a slight nasal lift, brighter, the mouth a touch smaller (the audible smile)   // the old films' voices live between about 160 and 440 Hz: the deep ones are lifted into that range, the order stays the same
  cache.set(id, p); return p;
}

// ---- speaking: syllable times. About one blip per 4.4 characters, spread over the time the text takes to type (so the voice and the text are the same thing), never faster than 15 a second.
// Every way of speaking has its own RHYTHM, so you can hear who is talking even before the pitch: Japan is dead even, Italy bursts in threes, the USA swings long-short, Russia lumbers,
// Germany machine-guns, Britain says it in tidy groups. A comma or full stop makes a short pause.
export const MIN_GAP = 0.066;
// pace: one blip per SYL_CHARS characters (times the voice's own rate), and never more than MAX_SPS blips a second on average. The user said the first version was too fast (it ran 9 to 14 a second): now about 4.5 to 9, with most countries near 6.5, slower than the first version and close to the old films, which averaged about 7.5 a second once the pauses are counted.
export const SYL_CHARS = 4.4, MAX_SPS = 9.5;
export const typeTimeOf = (text, dur) => clamp(String(text).length * 0.036, 0.5, dur * 0.8);
const RHYTHM = {
  flat: () => 1, clip: (j) => (j % 2 ? 1 : 1.0), tonal: (j) => (j % 3 === 2 ? 1.15 : 1),
  lilt: (j) => [1, 0.85, 1.5][j % 3], sing: (j) => [0.72, 0.72, 0.72, 1.7][j % 4], bounce: (j) => (j % 2 ? 0.68 : 1.32), wobble: (j) => (j % 2 ? 1.25 : 0.78),
  uptalk: (j) => [1.1, 1, 1, 1.25][j % 4], drop: (j) => [1.45, 0.95, 1.1, 0.9][j % 4],
};
// What each syllable of a line is part of, so the voice can rush the filler words ("the", "it", "to"), punch the key ones, and lift the end of every phrase: {filler, key, start (first syllable of its word), clauseEnd}
const FILLER = new Set('a an the i is it to of in on at and or but so my me we you be am are was as if do this that for with'.split(' '));
export function syllableWords(text, n) {
  const s = String(text), words = []; const re = /\S+/g; let m; while ((m = re.exec(s))) words.push({ w: m[0], a: m.index, b: m.index + m[0].length });
  const startAt = new Map(); words.forEach((wd, i) => { const j = Math.min(n - 1, Math.floor((wd.a * n) / Math.max(1, s.length))); if (!startAt.has(j)) startAt.set(j, i); });
  const out = []; let cur = null;
  for (let j = 0; j < n; j++) {
    const pos = Math.min(s.length - 1, Math.floor((j * s.length) / n)), end = Math.floor(((j + 1) * s.length) / n), start = startAt.has(j);
    if (start) cur = words[startAt.get(j)]; else if (!cur || pos >= cur.b) cur = words.find((x) => pos < x.b) || words[words.length - 1] || null;
    const lw = cur ? cur.w.toLowerCase().replace(/[^a-z']/g, '') : '', filler = FILLER.has(lw), key = !filler && (lw.length >= 5 || (cur ? /[!?]$/.test(cur.w) : false));
    out.push({ filler, key, start, clauseEnd: j === n - 1 || /[,.;:!?]/.test(s[end - 1] || '') || /[,.;:!?]/.test(s[end] || '') });
  }
  return out;
}

export function syllableTimes(text, dur, P) {
  const s = String(text), tt = typeTimeOf(text, dur), rate = P ? P.rate : 1, rh = (P && RHYTHM[P.style]) || RHYTHM.flat;
  let n = clamp(Math.round(s.length / (SYL_CHARS / rate)), 2, Math.min(Math.floor(tt / MIN_GAP), Math.floor(tt * MAX_SPS))); if (!Number.isFinite(n) || !Number.isFinite(tt)) return [];   // no usable duration: no syllables (never loop)
  for (let guard = 0; guard < 200; guard++) {
    const sw = syllableWords(s, n), amt = P && P.style === 'flat' ? 0.5 : 1;   // rush the filler words, hang on the key ones, pause at the end of a phrase (flat voices vary less)
    const w = Array.from({ length: n }, (_, j) => { const pause = sw[j].clauseEnd && j < n - 1 ? 1.5 : 1, word = sw[j].filler ? 1 - 0.4 * amt : sw[j].key && sw[j].start ? 1 + 0.3 * amt : 1; return rh(j) * pause * word; });
    const tot = w.reduce((a, b) => a + b, 0); let acc = 0; const times = w.map((x) => { const t0 = acc; acc += x; return +(tt * t0 / tot).toFixed(3); });
    let mg = 1e9; for (let i = 1; i < n; i++) mg = Math.min(mg, times[i] - times[i - 1]);
    if (n <= 2 || mg >= MIN_GAP - 0.0005) return times;
    n--;
  }
  return [];
}

// ---- the plan for each syllable of a line: what letters it carries, which vowel and consonant, the NOTE it sings (picked from the country's scale, with leaps), how the pitch bends inside the blip,
// how loud. Deterministic from (who, text), so a rerun sounds the same.
const VOW = 'aeiouy', PLOSIVE = 'bpdtkgcq', FRIC = 'sfzhxvj', NASALC = 'mn', LIQ = 'lrwy';
export function syllablePlan(text, P, n) {
  const id = P.id, s = String(text), q = /\?\s*["')]*$/.test(s), ex = /!\s*["')]*$/.test(s), words = s.split(/\s+/).filter(Boolean), out = [];
  const chunk = (j) => s.slice(Math.floor((j * s.length) / n), Math.floor(((j + 1) * s.length) / n));
  const SW = syllableWords(s, n);
  const sc = SCALES[P.scale] || SCALES.penta, N = sc.length, pitchOf = (d) => sc[((d % N) + N) % N] + 12 * Math.floor(d / N), dps = N / 12, spanD = Math.max(0.9, P.span * dps * 1.2), b = P.bend;
  let prev = null;
  for (let j = 0; j < n; j++) {
    const u = n > 1 ? j / (n - 1) : 0, ch = chunk(j).toLowerCase(), letters = ch.replace(/[^a-z]/g, ''), r = (k) => hash01(`${id}|${s}|${j}|${k}`), wob = (r('a') - 0.5) * 2;
    let vowel = (letters.match(/[aeiou]/) || [null])[0]; if (!vowel) { const near = (chunk(j - 1) + chunk(j + 1)).toLowerCase().match(/[aeiou]/); vowel = near ? near[0] : 'aeiou'[Math.floor(r('v') * 5)]; }
    const first = letters[0] || '', onset = !first || VOW.includes(first) ? null : PLOSIVE.includes(first) ? 'plosive' : FRIC.includes(first) ? 'fric' : NASALC.includes(first) ? 'nasal' : LIQ.includes(first) ? 'liquid' : 'plosive';
    const info = SW[j], stress = info.start && !info.filler ? 1 : 0, last = j === n - 1, ph = j % 6, keyHit = info.key && info.start;
    // 1. where the sentence's tune is going (-1..1), then the note nearest that, nudged by a small step or a leap
    let c = 0;
    switch (P.style) {
      case 'flat': c = 0.3 * wob; break;
      case 'lilt': c = 0.9 * Math.sin(Math.PI * (0.1 + 0.85 * (ph / 5))) - 0.5 * u + 0.35 * stress; break;
      case 'drop': c = 0.8 - 1.7 * u + 0.45 * stress + 0.2 * wob; break;
      case 'sing': c = 0.85 * Math.sin(2 * Math.PI * (u * 1.6 + 0.1 * r('s'))) + 0.3 * stress; break;
      case 'uptalk': c = 0.25 * wob + (u > 0.5 ? 1.4 * (u - 0.5) / 0.5 : 0) - 0.15 * u; break;
      case 'bounce': c = (j % 2 ? 0.7 : -0.3) + 0.4 * wob - 0.25 * u + 0.3 * stress; break;
      case 'tonal': c = [0.5, -0.3, 0.15, 0.4][Math.floor(r('t') * 4)] + 0.15 * wob; break;
      case 'wobble': c = [0.6, 0.6, -0.4, -0.4][j % 4] + 0.25 * wob - 0.2 * u; break;
      case 'clip': c = 0.25 * wob + 0.9 * stress - 0.3 * u; break;
      default: c = 0.3 * wob;
    }
    if (q && u > 0.6) c += 1.2 * ((u - 0.6) / 0.4); if (ex && u > 0.6) c += 0.5 * ((u - 0.6) / 0.4);
    let d = Math.round(c * spanD), big = r('l') < P.leap, dir = r('ld') > 0.5 ? 1 : -1;
    if (big) d += dir * Math.max(N >= 5 ? 2 : 1, Math.round((4 + 4 * r('lm')) * dps)); else d += Math.round((r('sm') - 0.5) * 2.2);     // a leap is a fourth to a fifth or more, whatever the scale
    if (prev !== null && d === prev && P.style !== 'flat') d += (r('rp') > 0.5 ? 1 : -1) * (1 + (r('rp2') > 0.6 ? 1 : 0));   // never the same note twice in a row (that is what made it sound like a machine)
    while (pitchOf(d) > 10) d--; while (pitchOf(d) < -5) d++;
    if (prev !== null) { let guard = 8; while (guard-- > 0 && Math.abs(pitchOf(d) - pitchOf(prev)) > 12) d += d > prev ? -1 : 1; }      // a leap is at most a bit over an octave
    prev = d; const st = clamp(pitchOf(d) + (keyHit ? 2 + 2 * r('kj') : 0) - (info.filler ? 1.2 : 0), -5, 12);   // a quick jump up on the key word, filler words mumbled a little lower
    // 2. the swoop inside the blip, in semitones from the note: in the old films about four blips in ten slide up or down by three to five semitones, the rest hold their note with a tiny drift
    let on = 0, off = 0, mid = null;
    const swoopP = clamp(P.glide * (keyHit ? 1.6 : stress ? 1.3 : info.filler ? 0.6 : 0.85), 0, 0.95);
    if (r('gl') < swoopP) { const mag = (b < 1.5 ? b * 1.5 : clamp(1.25 * b, 2.8, 4.6)) * (0.85 + 0.3 * r('gm')), up = r('gd') < (keyHit ? Math.max(P.up, 0.75) : P.up); on = up ? -0.45 * mag : 0.55 * mag; off = up ? 0.55 * mag : -0.45 * mag; }
    else { on = (r('dn') - 0.5) * 0.5; off = -on * 0.6; }
    if (P.style === 'tonal' && r('t2') < 0.3) mid = -0.7 * Math.min(b, 4);
    // the end of every phrase lifts (a bouncy upward inflection, the way the old films' balls chatter); question marks lift more
    if (info.clauseEnd && !(q && last) && r('eu') < P.endUp) { const m2 = Math.max(3, Math.min(b * 1.2, 5.5)) * (0.9 + 0.2 * r('em')); on = -0.35 * m2; off = 0.65 * m2; }
    if (q && last) off += Math.max(2, Math.min(b, 5)) * 0.9;
    out.push({ j, u, vowel, onset, first, st: +st.toFixed(3), on: +on.toFixed(3), off: +off.toFixed(3), mid: mid === null ? null : +mid.toFixed(3), stress,
      amp: clamp(0.72 + 0.34 * stress + (keyHit ? 0.16 : 0) - (info.filler ? 0.14 : 0) + 0.15 * (ex ? u : 0) + 0.12 * (r('g') - 0.5) * 2, 0.5, 1.4), jit: (r('j') - 0.5) * 0.4, last, key: !!keyHit, filler: info.filler, clauseEnd: info.clauseEnd });
  }
  return out;
}
