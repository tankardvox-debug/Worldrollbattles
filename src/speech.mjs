// Shared speech timing: the on-screen typing, the voice blips and the bubble hold all read the same numbers.
// One blip per syllable (a vowel group), BLIP seconds each with a small gap; punctuation adds a short pause.
export const BLIP = 0.078, GAP = 0.02;
const wordsOf = (text) => String(text).toLowerCase().replace(/[^a-z0-9à-ÿ.,!?' ]/g, ' ').split(/\s+/).filter(Boolean);
export function sylls(word) {
  const w = word.replace(/[.,!?]+$/g, '');
  if (/^\d+$/.test(w)) return [...w].map((d) => ({ v: 'aeiou'[+d % 5], c: d }));
  const groups = w.match(/[aeiouyà-ÿ]+|[^aeiouyà-ÿ]+/g) || [w];
  const out = []; let pend = '';
  for (const g of groups) { if (/^[aeiouyà-ÿ]/.test(g)) { out.push({ v: g[0] === 'y' ? 'i' : g[0], c: pend }); pend = ''; } else pend = g; }
  if (!out.length) out.push({ v: 'a', c: w });
  return out;
}
// -> [{type:'s', v, c, word, last} | {type:'p', dur, kind}] in order, plus total seconds
export function plan(text) {
  const items = []; const ws = wordsOf(text);
  ws.forEach((word, wi) => {
    const ss = sylls(word); ss.forEach((s, k) => items.push({ type: 's', v: s.v, c: s.c, wi, last: k === ss.length - 1 }));
    const m = word.match(/[.,!?]+$/); if (m) items.push({ type: 'p', dur: /[.!?]/.test(m[0]) ? 0.16 : 0.09, kind: m[0].slice(-1) }); else items.push({ type: 'p', dur: 0.03, kind: ' ' });
  });
  return items;
}
export function speechDur(text) { return plan(text).reduce((a, it) => a + (it.type === 's' ? BLIP + GAP : it.dur), 0); }
// start time (seconds from the first letter) of every syllable blip; the ball squashes once per blip and the audio plays one blip at each of these times
export function blipTimes(text) { const out = []; let t = 0; for (const it of plan(text)) { if (it.type === 's') { out.push(+t.toFixed(3)); t += BLIP + GAP; } else t += it.dur; } return out; }
