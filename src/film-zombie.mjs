// PATIENT ZERO film builder: turns the story and the honest dice (zombie-sim.mjs) into beats, audio events, a tension curve and a tally. Pure data, 30 fps, every time quantised to a frame.
// The browser side (web/timeline-zombie.js) turns beat + local time into a drawable state; nothing here draws. Same beat model as the Cuban film (map, set, duel, reel, end ...), new story.
// buildZombieFilm(world, { part: 1|2|3, preview: true }): preview = the 15 s sample of Part 1 sent for approval (the full parts are built after approval).
import { speechDur, blipTimes } from './speech.mjs';
import { mulberry, duel as rollDuel, previewDuel, PREVIEW_DUEL } from './zombie-sim.mjs';
import { part1 } from './part1.mjs';
export const FPS = 30;
const q = (t) => Math.round(t * FPS) / FPS;
const natTag = (n) => (n === 20 || n === 1 ? `  NATURAL ${n}` : '');
const pillOf = (a, side, chips) => (chips.length ? `${a[side].nat} ${chips.map((c) => `${c.v > 0 ? '+' : '-'}${Math.abs(c.v)} ${c.name}`).join(' ')} = ${a[side].total}` : `${a[side].nat}`) + natTag(a[side].nat);

// a flight path: a lon/lat curve from a to b that bows away from the equator, so the plane flies an arc and not a straight line
export const arc = (a, b, bulge = 0.16, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, lon = a[0] + (b[0] - a[0]) * k, lat = a[1] + (b[1] - a[1]) * k, d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [lon, lat + Math.sin(Math.PI * k) * d * bulge * (((a[1] + b[1]) / 2) >= 0 ? 1 : -1)]; });
export const HUB = { NZL: [172.6, -41.3], SGP: [103.8, 1.35], ARE: [55.3, 25.2], GBR: [-0.5, 51.5], USA: [-77.0, 38.9], ATA: [170.2, -71.3] };

export function buildZombieFilm(world, { part = 1, preview = false } = {}) {
  const beats = [], events = [], tension = [], tally = [], acts = [], report = { part, preview, duels: {} };
  let T = 0, inf = 0, held = 0;
  const tens = (t, v) => tension.push({ t: q(t), v });
  const add = (b, dur) => { b.t0 = q(T); b.t1 = q(T + dur); b.dur = q(dur); T = b.t1; beats.push(b); for (const s of b.speech || []) events.push({ t: q(b.t0 + (b.est || 0) + s.t), type: 'voice', id: s.id, text: s.text, dur: s.dur }); return b; };
  const ev = (b, t, e) => events.push({ t: q(b.t0 + (b.est || 0) + t), ...e });
  const speak = (id, text, t, face) => ({ id, text, t: q(t), dur: +speechDur(text).toFixed(3), bl: blipTimes(text), face });
  const lines = (list, t0 = 0.7, gap = 0.5) => { let t = t0; return list.map(([id, text, face, at, tt]) => { const s = speak(id, text, tt ?? t, face); if (at != null) s.at = at; t = s.t + s.dur + gap; return s; }); };
  const AIRK = new Set(['jet', 'u2']);
  const EST = { set: 1.6, map: 0.9, duel: 2.0 };   // establishing hold (s) before the first line or move

  // one beat: type, tag, minimum length, fields; length stretches to fit the speech
  function B(type, tag, d, o = {}) {
    const sp = o.sp ? lines(o.sp, o.sp0 ?? 0.7, o.gap ?? 0.5) : [], endSp = sp.length ? Math.max(...sp.map((s) => s.t + s.dur + 0.62)) : 0, dur = q(Math.max(d, endSp + 0.5));
    const { sp: _s, sp0: _s0, gap: _g, c, caps, ten, evs, est: _e, ...rest } = o;
    let cs = caps; if (!cs) { const arr = c == null ? [] : Array.isArray(c) ? c : [c], n = arr.length, span = dur - 0.3; cs = arr.map((text, i) => ({ t: q(0.15 + i * span / n), dur: q(span / n - 0.05), text })); }
    const est = o.est ?? EST[type] ?? 0, b = add({ type, tag, speech: sp, caps: cs, est, lamps: [], ...rest }, dur + est);
    if (!o.noWhoosh && beats.length > 1) ev(b, 0, { type: 'whoosh' });
    if (type === 'map') {
      const air = (b.mv || []).filter((m) => AIRK.has(m.kind)); if (air.length) { const a0 = Math.min(...air.map((m) => m.t0)), a1 = Math.max(...air.map((m) => m.t0 + m.d)); ev(b, a0, { type: 'plane', dur: Math.min(a1 - a0 + 0.6, b.dur - a0) }); }
      for (const r of b.rings || []) ev(b, r.t0, { type: 'pulse' });
      for (const m of b.marks || []) ev(b, m.t0, { type: 'pop', n: 0.5 });
    }
    for (const [t, e] of evs || []) ev(b, t, e);
    if (ten) { tens(b.t0, ten[0]); tens(b.t1 - 0.02, ten[1]); }
    return b;
  }
  // a rolled duel: the picture is the sim's real dice. tl is the beat's own timeline (seconds from the start of the duel)
  function DUEL(key, tag, o) {
    if (o.result.winner === 'B' && o.B.zombie && !o.A.zombie) o = { ...o, A: { ...o.A, zwin: true } };   // the defender turns green when the infected side wins
    const r = o.result, chipsA = o.chipsA || [], chipsB = o.chipsB || [];
    const rolls = r.attempts.map((a) => ({ A: { nat: a.A.nat, total: a.A.total, pill: pillOf(a, 'A', chipsA) }, B: { nat: a.B.nat, total: a.B.total, pill: pillOf(a, 'B', chipsB) } }));
    const sp = lines(o.sp, 0.6, 0.35), tl = o.tl, est = o.est ?? EST.duel, dur = q(o.dur ?? tl.exit + 1.2);
    const { sp: _x, pre, post, ten, est: _e2, result, chipsA: _ca, chipsB: _cb, dur: _d, ...rest0 } = o; const rest = rest0;
    const caps = o.cliff ? [{ t: 0.15, dur: dur - 0.3, text: pre }] : rolls.length > 1 ? [{ t: 0.15, dur: tl.tie - 0.3, text: pre }, { t: tl.tie, dur: tl.rA2 + 0.7 - tl.tie, text: 'Equal totals. Roll again.' }, { t: tl.win, dur: dur - tl.win - 0.1, text: post }] : [{ t: 0.15, dur: tl.win - 0.3, text: pre }, { t: tl.win, dur: dur - tl.win - 0.1, text: post }];
    const b = add({ type: 'duel', id: key, tag, rolls, speech: sp, tl, caps, win: r.winner, est, lamps: [], ...rest }, dur + est);
    if (beats.length > 1) ev(b, 0, { type: 'whoosh', big: true });
    ev(b, tl.rA, { type: 'dice', dur: 1.0 }); ev(b, tl.rA + tl.spin + 0.05, { type: 'settle' }); ev(b, tl.rB, { type: 'dice', dur: 1.0 }); ev(b, tl.rB + tl.spin + 0.05, { type: 'settle' });
    if (rolls.length > 1) { ev(b, tl.tie, { type: 'tie' }); ev(b, tl.rA2, { type: 'dice', dur: 1.0 }); ev(b, tl.rB2, { type: 'dice', dur: 1.0 }); ev(b, tl.rA2 + 1.55, { type: 'settle' }); }
    if (!o.cliff) { ev(b, tl.win, { type: 'stamp' }); if (r.winner === 'B' && o.B.zombie) ev(b, tl.win + 0.1, { type: 'infect' }); } for (const [t, e] of o.evs || []) ev(b, t, e);
    if (!o.cliff) { const infected = (r.winner === 'A' ? o.A : o.B).zombie ? true : false; if (infected) inf++; else held++; tally.push({ t: q(b.t0 + est + tl.win), inf, held }); }
    if (ten) { tens(b.t0, ten[0]); tens(b.t0 + est + tl.rA, ten[0] + (ten[1] - ten[0]) * 0.5); tens(o.cliff ? b.t1 - 0.05 : b.t0 + est + tl.win - 0.1, ten[2] ?? ten[1]); tens(b.t1 - 0.02, ten[1]); }
    report.duels[key] = { attempts: rolls.map((x) => ({ A: x.A.pill, B: x.B.pill })), winner: r.winner, why: r.why, seed: o.seed, at: q(b.t0) };
    return b;
  }

  const tick = (t, won) => { if (won) inf++; else held++; tally.push({ t: q(t), inf, held }); };   // one more country green (won) or one more stand that held
  const META = { 1: { title: 'PATIENT ZERO', sub: 'PART 1 · THE FIRST BITE', part: 'PATIENT ZERO · PART 1' } };
  let story = null;
  if (!preview && part === 1) story = part1({ world, B, DUEL, ev, add, q, tens, tick, beats, events, acts, report, arc, speak, getT: () => T, tallyLast: () => tally[tally.length - 1] });
  if (preview) {
    // ---- 1. the hook: one country goes green, the aircraft fan out (the most dramatic frame first, a promise under eight words)
    tally.push({ t: 0, inf: 1, held: 0 }); inf = 1;
    const hubs = ['SGP', 'ARE', 'GBR'], arcs = hubs.map((h, i) => arc(HUB.NZL, HUB[h], [0.1, 0.16, 0.18][i]));
    B('map', 'NEW ZEALAND · AIRSPACE', 4.0, { est: 0.0, noWhoosh: true, cam: [173, -41, 14], cam2: [66, 14, 1.35], camHold: 1.0, dim: 0.82, full: ['NZL', 'SGP', 'ARE', 'GBR'], sea: [[10, 30, 34], [5, 20, 26]], inf: [{ id: 'NZL', t0: 0.15, d: 1.0 }],
      pens: arcs.map((p, i) => ({ pts: p, t0: 0.9 + i * 0.28, d: 2.1, col: [150, 255, 120], glow: [40, 150, 60], w: 4, seed: 3 + i, ball: null })),
      mv: arcs.map((p, i) => ({ kind: 'jet', path: p, t0: 0.9 + i * 0.28, d: 2.1, s: 0.62, col: [236, 240, 236] })),
      rings: [{ lon: HUB.NZL[0], lat: HUB.NZL[1], t0: 0.2, d: 1.4, r1: 260, col: [110, 255, 110], w: 6, n: 2, gap: 0.7 }].concat(hubs.map((h, i) => ({ lon: HUB[h][0], lat: HUB[h][1], t0: 0.9 + i * 0.28 + 2.1, d: 0.8, r1: 70, col: [255, 196, 80], w: 5, n: 1 }))),
      caps: [{ t: 0.1, dur: 3.7, text: 'One tin. One bite. Every country.', hero: true }], ten: [0.5, 0.74], evs: [[0.15, { type: 'infect' }]] });
    // ---- 2. the origin: a hut in Antarctica, two balls, a very old tin
    B('set', 'CAPE ADARE · ANTARCTICA', 4.6, { est: 0.7, theme: 'hut', mood: 'hush', balls: [{ id: 'GBR', x: 560, y: 548, R: 104, face: 'neutral', gx: 0.3 }, { id: 'NZL', x: 1140, y: 548, R: 104, face: 'neutral', gx: -0.3, z0: 3.75 }], props: {}, tinT: [2.0, 2.7], glowT: 2.5,
      sp: [['GBR', 'Best before nineteen twelve. Probably fine.', 'doubting', 0, 0.3], ['NZL', 'It is glowing, though.', 'worried', 1, 2.45]],
      caps: [{ t: 0.1, dur: 2.2, text: 'It began with a very old tin.' }, { t: 2.45, dur: 2.0, text: 'Nobody checked the label.' }], ten: [0.2, 0.52], evs: [[2.0, { type: 'tinopen' }], [3.75, { type: 'infect' }]] });
    // ---- 3. the first stand: a checkpoint, a traveller, two honest dice
    const pd = previewDuel(), res = { attempts: pd.attempts, winner: pd.winner, why: pd.why };
    DUEL('preview', 'SINGAPORE · CHANGI', { result: res, seed: pd.seed, chipsA: PREVIEW_DUEL.chipA, chipsB: [], est: 0.7, bg: 'apron', mood: 'hunt', dur: 5.3,
      A: { id: 'SGP', kind: 'jeep', plate: 'SINGAPORE · CHECKPOINT', x: 540, acc: [200, 40, 50] }, B: { id: 'NZL', kind: 'stand', plate: 'INFECTED · NEW ZEALAND', x: 1380, zombie: true, dx: 0 }, exit: 'none', stamp: 'INFECTED', stampFill: 'rgb(120,255,120)', faceL: 'sadconf',
      lay: { ay: 650, by: 650, ap: 704, bp: 704, dA: [540, 768], dB: [1380, 768] }, tl: { rA: 1.55, rB: 1.95, spin: 1.0, win: 3.55, exit: 4.2 },
      sp: [['SGP', 'Temperature check, please.', 'neutral'], ['NZL', 'Hrrnn.', 'neutral']], pre: 'A traveller reaches the checkpoint.', post: 'Through. One more country is green.', ten: [0.55, 0.82] });
    report.previewEnd = q(T);
  }
  const duration = q(T);
  return { part, beats, events, tension, tally, acts, report, duration, FPS, meta: META[part] || META[1] };
}
