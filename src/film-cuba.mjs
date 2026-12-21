// THE CUBAN MISSILE CRISIS film builder: turns the story (below) and the honest dice (cuba-sim.mjs) into beats, audio events, a tension curve and a tally.
// Pure data, 30 fps, every time quantised to a frame. The browser side (web/timeline-cuba.js) turns beat + local time into a drawable state; nothing here draws.
// The first four beats are the approved 15 s PREVIEW (kept exactly); the rest is the full film (cold open, five acts, ten chapters, six face-offs, THE END).
import { FACEOFFS, CHIPS, ORDER } from './cuba-script.mjs';
import { runFor, CUBA_SEED } from './cuba-sim.mjs';
import { speechDur, blipTimes } from './speech.mjs';
export const FPS = 30;
const q = (t) => Math.round(t * FPS) / FPS;
const natTag = (n) => (n === 20 || n === 1 ? `  NATURAL ${n}` : '');
const pillOf = (a, side, chips) => (chips.length ? `${a[side].nat} ${chips.map((c) => `${c.v > 0 ? '+' : '-'}${Math.abs(c.v)} ${c.name}`).join(' ')} = ${a[side].total}` : `${a[side].nat}`) + natTag(a[side].nat);

// ---- geography: the quarantine line was an arc of 500 nautical miles round Cape Maisi, from about 28 N 75 W to 20 N 65 W (Navy history)
export const MAISI = [-74.15, 20.25];
export const arcPts = (from = -6, to = 92, step = 3) => { const out = [], r = 500 / 60; for (let th = from; th <= to + 1e-9; th += step) { const a = th * Math.PI / 180; out.push([MAISI[0] + r * Math.sin(a) / Math.cos(MAISI[1] * Math.PI / 180), MAISI[1] + r * Math.cos(a)]); } return out; };
const ARC = arcPts(), arcAtTheta = (th) => arcPts(th, th, 1)[0];
const HAV = [-82.4, 23.1], KEYW = [-81.8, 24.55], WASH = [-77.0, 38.9], MOSC = [37.6, 55.75];
const ROUTE_BS = [[30.7, 46.4], [29.1, 41.2], [26.2, 40.0], [24.5, 37.0], [15, 35.5], [5, 37.8], [-5.7, 36.0], [-15, 34.0], [-40, 30.0], [-68, 24.6], [-72, 21.6], [-78, 23.6], [-82.2, 23.2]];
const ROUTE_BALTIC = [[24.1, 57.0], [18, 57.5], [11, 56.5], [8, 57.8], [2, 52], [-5, 49.5], [-14, 47], [-40, 36], [-68, 25.5], [-76, 23.2], [-82.2, 23.2]];
const OAS = ['USA', 'ARG', 'BOL', 'BRA', 'CHL', 'URY', 'COL', 'CRI', 'DOM', 'ECU', 'SLV', 'GTM', 'HTI', 'HND', 'MEX', 'NIC', 'PAN', 'PRY', 'PER', 'VEN'];

export function buildCubaFilm(world, { seed = CUBA_SEED } = {}) {
  const run = runFor(seed); if (!run) throw new Error('seed ' + seed + ' does not match the record');
  const beats = [], events = [], tension = [], tally = [], acts = [], report = { seed, faceoffs: {} };
  let T = 0, wins = { usa: 0, sun: 0 };
  const tens = (t, v) => tension.push({ t: q(t), v });
  const add = (b, dur) => { b.t0 = q(T); b.t1 = q(T + dur); b.dur = q(dur); T = b.t1; beats.push(b); for (const s of b.speech || []) events.push({ t: q(b.t0 + (b.est || 0) + s.t), type: 'voice', id: s.id, text: s.text, dur: s.dur }); return b; };
  const ev = (b, t, e) => events.push({ t: q(b.t0 + (b.est || 0) + t), ...e });
  const speak = (id, text, t, face) => ({ id, text, t: q(t), dur: +speechDur(text).toFixed(3), bl: blipTimes(text), face });
  // lines are [id, text, face, at, t]; unless t is given each line starts after the one before it
  const lines = (list, t0 = 0.7, gap = 0.5) => { let t = t0; return list.map(([id, text, face, at, tt]) => { const s = speak(id, text, tt ?? t, face); if (at != null) s.at = at; t = s.t + s.dur + gap; return s; }); };
  const AIRK = new Set(['bomber', 'jet', 'u2']);

  // one beat: type, tag, minimum length, fields; length stretches to fit the speech
  const EST = { set: 1.6, map: 0.9, duel: 2.0 };   // establishing hold (s): the scene is on screen, the camera moves, before the first line or move
  function B(type, tag, d, o = {}) {
    const sp = o.sp ? lines(o.sp, o.sp0 ?? 0.7, o.gap ?? 0.5) : [], endSp = sp.length ? Math.max(...sp.map((s) => s.t + s.dur + 0.62)) : 0, dur = q(Math.max(d, endSp + 0.5));
    const { sp: _s, sp0: _s0, gap: _g, c, caps, ten, evs, est: _e, ...rest } = o;
    let cs = caps; if (!cs) { const arr = c == null ? [] : Array.isArray(c) ? c : [c], n = arr.length, span = dur - 0.3; cs = arr.map((text, i) => ({ t: q(0.15 + i * span / n), dur: q(span / n - 0.05), text })); }
    const est = o.est ?? EST[type] ?? 0, b = add({ type, tag, speech: sp, caps: cs, est, lamps: (evs || []).filter(([, e]) => e.type === 'lamp').map(([t]) => t), ...rest }, dur + est);
    if (!o.noWhoosh && beats.length > 1) ev(b, 0, { type: 'whoosh' });
    if (type === 'map') {
      for (const p of b.pens || []) if (p.ball) ev(b, p.t0, { type: 'scribble', dur: Math.min(p.d, b.dur - p.t0) });
      { const air = (b.mv || []).filter((m) => AIRK.has(m.kind)); if (air.length) { const a0 = Math.min(...air.map((m) => m.t0)), a1 = Math.max(...air.map((m) => m.t0 + m.d)); ev(b, a0, { type: 'plane', dur: Math.min(a1 - a0 + 0.6, b.dur - a0) }); } }
      for (const r of b.rings || []) ev(b, r.t0, { type: 'pulse' });
      for (const m of b.marks || []) ev(b, m.t0, { type: 'pop', n: 0.5 });
    }
    if (type === 'set') {
      for (const f of b.fx || []) { if (f.k === 'pop') ev(b, f.t0, { type: 'sting' }); else if (f.k === 'env') ev(b, f.t0, { type: 'flip' }); else if (f.k === 'check') ev(b, f.t0, { type: 'check', n: f.dots ? 0.2 : 0.7 }); else if (f.k === 'flash') ev(b, f.t0, { type: 'shutter' }); }
      for (const t of b.ring || []) ev(b, t, { type: 'phone' });
      for (const c of b.cards || []) if (c.flip != null) ev(b, c.flip, { type: 'flip' });
    }
    for (const [t, e] of evs || []) ev(b, t, e);
    if (ten) { tens(b.t0, ten[0]); tens(b.t1 - 0.02, ten[1]); }
    return b;
  }

  // a rolled face-off: the picture is the sim's real dice. Every time in tl is shifted so the opening lines are finished before the first die falls
  function DUEL(key, tag, o) {
    const d = FACEOFFS[key], r = run[key], two = r.attempts.length > 1;
    const rolls = r.attempts.map((a) => ({ A: { nat: a.A.nat, total: a.A.total, pill: pillOf(a, 'A', d.chipsA.map((k) => CHIPS[k])) }, B: { nat: a.B.nat, total: a.B.total, pill: pillOf(a, 'B', d.chipsB.map((k) => CHIPS[k])) } }));
    const sp = lines(o.sp, 0.6, 0.35), endSp = Math.max(...sp.map((s) => s.t + s.dur)), base = two ? { rA: 2.15, rB: 2.55, spin: 1.0, spin2: 1.5, tie: 3.7, rA2: 4.3, rB2: 4.45, win: 6.45, exit: 7.0 } : { rA: 2.1, rB: 2.5, spin: 1.0, win: 4.0, exit: 4.6 };
    const shift = Math.max(0, endSp + 0.45 - base.rA), tl = {}; for (const k of Object.keys(base)) tl[k] = q(base[k] + (['spin', 'spin2'].includes(k) ? 0 : shift));
    const est = o.est ?? EST.duel, dur = q(Math.max(two ? 10.4 : 8.4, tl.exit + 3.0));
    const caps = two ? [{ t: 0.15, dur: tl.tie - 0.3, text: o.pre }, { t: tl.tie, dur: tl.rA2 + 0.7 - tl.tie, text: 'Equal totals. Roll again.' }, { t: tl.win, dur: dur - tl.win - 0.2, text: o.post }] : [{ t: 0.15, dur: tl.win - 0.3, text: o.pre }, { t: tl.win, dur: dur - tl.win - 0.2, text: o.post }];
    const { sp: _x, pre, post, ten, est: _e2, ...rest } = o;
    const b = add({ type: 'duel', id: key, tag, rolls, speech: sp, tl, caps, win: r.winner, est, lamps: (o.evs || []).filter(([, e]) => e.type === 'lamp').map(([t]) => t), ...rest }, dur + est);
    if (beats.length > 1) ev(b, 0, { type: 'whoosh', big: true });
    ev(b, tl.rA, { type: 'dice', dur: 1.0 }); ev(b, tl.rA + tl.spin + 0.05, { type: 'settle' }); ev(b, tl.rB, { type: 'dice', dur: 1.0 }); ev(b, tl.rB + tl.spin + 0.05, { type: 'settle' });
    if (two) { ev(b, tl.tie, { type: 'tie' }); ev(b, tl.rA2, { type: 'dice', dur: 1.0 }); ev(b, tl.rB2, { type: 'dice', dur: 1.0 }); ev(b, tl.rA2 + 1.55, { type: 'settle' }); }
    ev(b, tl.win, { type: 'stamp' }); for (const [t, e] of o.evs || []) ev(b, t, e);
    const winnerId = r.winner === 'A' ? d.A : d.B; if (winnerId === 'USA') wins.usa++; else if (winnerId === 'SUN') wins.sun++; tally.push({ t: q(b.t0 + est + tl.win), usa: wins.usa, sun: wins.sun });
    if (ten) { tens(b.t0, ten[0]); tens(b.t0 + est + tl.rA, ten[0] + (ten[1] - ten[0]) * 0.5); tens(b.t0 + est + tl.win - 0.1, ten[2] ?? ten[1]); tens(b.t1 - 0.02, ten[1]); }
    report.faceoffs[key] = { attempts: rolls.map((x) => ({ A: x.A.pill, B: x.B.pill })), winner: winnerId, why: r.why, record: d.record, at: q(b.t0) };
    return b;
  }
  const act = (n, title, t = 0.2, dur = 4.0, extra = {}) => { const a = { n, title, t, dur, ...extra }; acts.push({ n, title, beat: beats.length }); return a; };
  const FL = (id) => (id === 'USA' ? 'USA' : id);
  const rnd = (a) => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const SPINE = [[-84.4, 22.0], [-82.5, 22.8], [-80.5, 22.4], [-78.5, 21.6], [-77, 21.2], [-75.5, 20.6], [-74.4, 20.2]];
  const troopDots = (n, t0, dt, col, seed) => Array.from({ length: n }, (_, i) => { const f = (i * 0.61803 + seed) % 1, k = f * (SPINE.length - 1), j = Math.min(SPINE.length - 2, Math.floor(k)), u = k - j; return { lon: SPINE[j][0] + (SPINE[j + 1][0] - SPINE[j][0]) * u + (rnd(i + seed * 9) - 0.5) * 0.35, lat: SPINE[j][1] + (SPINE[j + 1][1] - SPINE[j][1]) * u + (rnd(i * 3 + seed * 5) - 0.5) * 0.22, t0: t0 + i * dt, r: 7, col }; });
  const loop = (cx, cy, rx, ry, ph, n = 18) => Array.from({ length: n + 1 }, (_, k) => { const a = ph + k / n * Math.PI * 2; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });

  // ======================================================================== v2: THE HIGHLIGHT REEL (about 9 s) then the title, before the cold open
  // Quick cuts of real moments from later in the film, shown before they resolve (no stamps, no results), a title slam over the last shot, then the cold open. The shot times are filled in once the whole film is built.
  const REEL = { shotLen: [1.0, 0.9, 0.9, 0.95, 0.9, 0.95], titleAt: 6.25, dur: 9.0 };
  { const at = []; let a = 0; for (const l of REEL.shotLen) { at.push(q(a)); a += l; } at.push(q(a));
    const b = add({ type: 'reel', tag: '', noCaption: false, shots: [], shotAt: at, titleAt: REEL.titleAt, caps: [{ t: 6.45, dur: 2.4, text: 'October 1962. Thirteen days. Every roll counts.', hero: true }] }, REEL.dur);
    ev(b, 0.0, { type: 'reelriser', dur: 5.6 }); at.forEach((x, i) => { if (i < at.length - 1 && i > 0) ev(b, x, { type: 'cut', n: i }); });
    ev(b, 0.0, { type: 'cut', n: 0 }); ev(b, at[at.length - 1], { type: 'cut', n: 7 }); ev(b, REEL.titleAt, { type: 'titlehit' });
    tens(0, 0.42); tens(5.6, 0.86); tens(REEL.titleAt, 0.78); tens(b.t1 - 0.02, 0.4); }

  // ======================================================================== the approved 15 s preview (kept exactly)
  { const b = add({ type: 'mapArc', tag: 'ATLANTIC · 24.10.1962', arc: { t0: 0.0, d: 2.7, pts: ARC }, caps: [{ t: 0.1, dur: 3.4, text: '24 October 1962. A line is drawn on the sea.' }] }, 3.6);
    ev(b, 0.0, { type: 'whoosh' }); ev(b, 0.0, { type: 'scribble', dur: 2.7 }); ev(b, 0.3, { type: 'sonar' });
    for (const f of [0.14, 0.32, 0.5, 0.68, 0.86]) ev(b, 2.7 * f * 0.95, { type: 'pop', n: f });
    tens(b.t0, 0.38); tens(b.t1, 0.46); }
  { const d = FACEOFFS.fo1, r = run.fo1, att = r.attempts.slice(0, 2).map((a) => ({ A: { nat: a.A.nat, total: a.A.total, pill: pillOf(a, 'A', d.chipsA.map((k) => CHIPS[k])) }, B: { nat: a.B.nat, total: a.B.total, pill: pillOf(a, 'B', []) } }));
    const sp = [speak('USA', 'Stop here, please.', 0.6, 'neutral'), speak('SUN', 'The sea is free, thanks.', 1.45, 'neutral')];
    const tl = { rA: 2.15, rB: 2.55, spin: 1.0, spin2: 1.5, tie: 3.7, rA2: 4.3, rB2: 4.45, plateA: 'US NAVY · UNITED STATES', plateB: 'SOVIET SHIPS · USSR' };
    const b = add({ type: 'seaOff', id: 'fo1p', tag: 'ATLANTIC · 24.10.1962', rolls: att, speech: sp, tl, caps: [{ t: 0.15, dur: 3.45, text: 'Soviet ships head for the line. Both sides roll.' }, { t: 3.62, dur: 1.55, text: 'Equal totals. Roll again.' }] }, 5.2);
    ev(b, 0.0, { type: 'whoosh', big: true });
    ev(b, tl.rA, { type: 'dice', dur: 1.0 }); ev(b, tl.rA + tl.spin + 0.05, { type: 'settle' }); ev(b, tl.rB, { type: 'dice', dur: 1.0 }); ev(b, tl.rB + tl.spin + 0.05, { type: 'settle' });
    ev(b, tl.tie, { type: 'tie' }); ev(b, tl.rA2, { type: 'dice', dur: 1.0 }); ev(b, tl.rB2, { type: 'dice', dur: 1.0 });
    tens(b.t0, 0.46); tens(b.t0 + 2.1, 0.5); tens(b.t0 + 3.7, 0.68); tens(b.t1 - 0.02, 0.74); }
  { const b = add({ type: 'mapU2', tag: 'WESTERN CUBA · 14.10.1962', pl: { t0: 0.2, d: 1.75 }, ring: { t0: 1.15, d: 0.85 }, pulse: { t0: 2.1 }, caps: [{ t: 0.1, dur: 2.8, text: '14 October 1962. A U-2 flies over western Cuba.' }] }, 3.0);
    ev(b, 0.0, { type: 'whoosh' }); ev(b, 0.2, { type: 'plane', dur: 1.9 }); ev(b, 1.0, { type: 'shutter' }); ev(b, 1.15, { type: 'scribble', dur: 0.85 }); ev(b, 2.1, { type: 'pulse' });
    tens(b.t0 - 0.02, 0.74); tens(b.t0 + 0.65, 0.07); tens(b.t1, 0.13); }
  { const sp = [speak('USA', 'Options, anyone?', 2.0, 'worried')], tl = { cards: 0.5, flip: 1.0, shock: 0.3, q: 0.45 };
    const b = add({ type: 'room', tag: 'WASHINGTON · 16.10.1962', speech: sp, tl, caps: [{ t: 0.1, dur: 3.0, text: '16 October 1962. The photographs reach the White House.' }] }, 3.2);
    ev(b, 0.0, { type: 'whoosh' }); ev(b, 0.05, { type: 'phone' }); for (let i = 0; i < 3; i++) ev(b, tl.flip + 0.38 * i, { type: 'flip' }); ev(b, tl.q, { type: 'sting' });
    tens(b.t0, 0.15); tens(b.t1, 0.27); }
  report.previewEnd = q(T);

  // ======================================================================== COLD OPEN, continued
  B('map', 'FLORIDA STRAITS · 1962', 5.2, { cam: [-81.6, 24.2, 27], full: ['USA', 'CUB'], labels: [{ text: 'FLORIDA', lon: -81.6, lat: 27.3, size: 26, sp: 8, land: true }, { text: 'CUBA', lon: -80.6, lat: 22.2, size: 26, sp: 8, land: true }, { text: '90 MILES', lon: -80.3, lat: 24.55, size: 34, sp: 6, fill: 'rgb(255,214,90)' }],
    pens: [{ pts: [KEYW, [-82.0, 24.1], [-82.2, 23.6], HAV], t0: 0.3, d: 2.6, col: [255, 214, 120], glow: [200, 140, 50], w: 7, seed: 4, ball: { id: 'USA', R: 38 } }], c: 'Cuba is ninety miles from Florida.', ten: [0.27, 0.22] });
  B('map', 'CUBA · OCTOBER 1962', 6.2, { cam: [-79.5, 33.2, 10], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -66, lat: 31, size: 24, sp: 8 }],
    rings: [{ lon: HAV[0], lat: HAV[1], t0: 0.6, d: 3.2, r1: 780, col: [255, 100, 64], w: 6, n: 2, gap: 1.0 }], dots: [{ lon: HAV[0], lat: HAV[1], t0: 0.4, r: 9, col: [255, 100, 64] }],
    marks: [{ id: 'USA', lon: WASH[0], lat: WASH[1], R: 40, t0: 0.5, faces: [[0, 'neutral'], [3.4, 'shocked']], label: 'WASHINGTON' }], sp: [['USA', 'That is a bit close to my house.', 'worried', null, 3.6]], c: 'The missiles could reach much of the United States.', ten: [0.24, 0.4] });
  B('map', 'ATLANTIC · SUMMER 1962', 7.0, { cam: [-20, 42, 3.1], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -38, lat: 38, size: 30, sp: 12, rot: 0.03 }],
    pens: [{ pts: ROUTE_BS, t0: 0.4, d: 5.4, col: [255, 150, 130], glow: [170, 60, 50], w: 4, seed: 8, ball: null }, { pts: ROUTE_BALTIC, t0: 0.9, d: 5.4, col: [255, 150, 130], glow: [170, 60, 50], w: 4, seed: 11, ball: null }],
    mv: [0, 1, 2].map((i) => ({ kind: 'freighter', path: ROUTE_BS, t0: 0.4 + i * 0.5, d: 5.4, s: 0.09, stripes: 'SUN', accent: [196, 24, 40], a: 1 })).concat([{ kind: 'freighter', path: ROUTE_BALTIC, t0: 0.9, d: 5.4, s: 0.09, stripes: 'SUN', accent: [196, 24, 40] }]),
    act: act(1, 'THE PHOTOGRAPHS', 0.3, 4.0), c: 'Summer 1962. Soviet ships cross the Atlantic in secret.', ten: [0.18, 0.2] });

  // ======================================================================== ACT 1 · THE PHOTOGRAPHS (14-20 October)
  B('map', 'CUBA · APRIL 1961', 6.8, { cam: [-81.2, 22.2, 30], full: ['CUB'], labels: [{ text: 'BAY OF PIGS', lon: -80.9, lat: 21.35, size: 24, sp: 8 }, { text: 'CARIBBEAN SEA', lon: -80.6, lat: 20.5, size: 22, sp: 8 }], dots: [{ lon: -81.1, lat: 22.1, t0: 2.6, r: 9, col: [255, 120, 70] }],
    mv: [0, 1, 2].map((i) => ({ kind: 'launch', from: [-82.5 + i * 0.5, 20.6], to: [-81.4 + i * 0.3, 21.95], t0: 0.4 + i * 0.25, d: 2.6, s: 0.9, ease: 'out' })),
    marks: [{ id: 'CUB', lon: -79.6, lat: 22.9, R: 34, t0: 2.4, faces: [[0, 'neutral'], [0.6, 'angry']] }], sp: [['CUB', 'Uninvited guests. Not welcome.', 'angry', 0, 3.2]],
    c: 'April 1961. Exiles trained and supported by the United States land at the Bay of Pigs. Cuba defeats them within days.', ten: [0.2, 0.22] });
  B('map', 'TURKEY AND ITALY · 1962', 7.6, { cam: [22, 40, 10], full: ['TUR', 'ITA', 'RUS'], labels: [{ text: 'MEDITERRANEAN SEA', lon: 20, lat: 35.2, size: 24, sp: 8 }],
    mv: [{ kind: 'missile', from: [27.1, 38.4], to: [27.1, 38.4], t0: 0, d: 1, s: 0.8, ang: -1.5708 }, { kind: 'missile', from: [16.9, 40.8], to: [16.9, 40.8], t0: 0, d: 1, s: 0.8, ang: -1.5708 }],
    marks: [{ id: 'TUR', lon: 31.6, lat: 39.4, R: 38, t0: 0.6, label: 'TURKEY' }, { id: 'ITA', lon: 12.2, lat: 42.6, R: 34, t0: 0.9, label: 'ITALY' }, { id: 'SUN', lon: 30.6, lat: 46.4, R: 34, t0: 3.6, label: 'USSR', faces: [[0, 'neutral'], [0.5, 'doubting']] }], sp: [['SUN', 'Those are rather close to my garden.', 'doubting', 2, 4.2]],
    caps: [{ t: 0.2, dur: 3.2, text: 'In the early 1960s, the United States places Jupiter missiles in Italy and Turkey.' }, { t: 3.6, dur: 3.8, text: 'Turkey shares a border with the Soviet Union.' }], ten: [0.2, 0.22] });
  
  B('set', 'CUBA · JULY 1962', 6.0, { theme: 'havana', balls: [{ id: 'CUB', x: 620, y: 548, R: 104, face: 'neutral', gx: 0.3 }, { id: 'SUN', x: 1060, y: 548, R: 104, face: 'neutral', gx: -0.3 }], props: {},
    sp: [['SUN', 'I brought you a surprise.', 'grin'], ['CUB', 'Is it a cake?', 'intrigued'], ['SUN', 'A very large cake.', 'mildhappy'], ['CUB', 'Hide it from the neighbours.', 'doubting']], c: 'July 1962. The Soviet Union and Cuba secretly agree to put Soviet missiles on the island.', ten: [0.16, 0.18] });
  B('set', 'MOSCOW · SUMMER 1962', 7.4, { theme: 'kremlin', balls: [{ id: 'SUN', x: 700, y: 548, R: 104, face: 'neutral', gx: 0.35 }, { id: 'SUN', x: 1220, y: 548, R: 104, face: 'confused', gx: -0.35 }], props: {},
    sp: [['SUN', 'Pack warm clothes. Bring skis.', 'neutral', 0], ['SUN', 'Where are we going?', 'confused', 1], ['SUN', 'Somewhere cold. Please do not ask.', 'mildhappy', 0]], c: 'Soviet troops are told only that they are going somewhere cold. Many are given skis and winter boots.', ten: [0.18, 0.2] });
  B('set', 'CUBA · SUMMER 1962', 7.2, { theme: 'havana', balls: [{ id: 'CUB', x: 620, y: 548, R: 104, face: 'doubting', gx: 0.3 }, { id: 'SUN', x: 1060, y: 548, R: 104, face: 'grin', gx: -0.3 }], props: {},
    sp: [['SUN', 'Hello. I am a farming expert.', 'grin', 1], ['CUB', 'That is a lot of boots for farming.', 'doubting', 0], ['SUN', 'Very muddy farms.', 'mildhappy', 1]], c: 'Soldiers wear plain clothes and are called farm experts. Cargo on deck looks like farm equipment.', ten: [0.2, 0.22] });
  
  B('map', 'WESTERN CUBA · OCTOBER 1962', 5.6, { cam: [-80.6, 22.6, 36], full: ['CUB'], labels: [{ text: 'GULF OF MEXICO', lon: -84.6, lat: 24.3, size: 24, sp: 8 }],
    dots: [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5]].map(([lon, lat], i) => ({ lon, lat, t0: 0.4 + i * 0.6, r: 10, col: [255, 120, 70] })),
    rings: [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5]].map(([lon, lat], i) => ({ lon, lat, t0: 0.4 + i * 0.6, d: 1.6, r1: 60, col: [255, 120, 70], w: 4, n: 1, gap: 0 })), c: 'Soviet crews build missile sites in the Cuban countryside.', ten: [0.2, 0.24] });
  B('set', 'WASHINGTON · 15.10.1962', 6.4, { theme: 'lab', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'neutral', gx: 0, gy: 0.3 }], props: { mag: null },
    sp: [['USA', 'Is that a missile or a very long cigar?', 'intrigued'], ['USA', 'It is a missile.', 'shocked']], magT: [0.4, 4.2], fx: [{ k: 'pop', ch: '!', x: 1180, y: 330, t0: 4.2, rot: 0.14 }], c: 'October 15. Analysts study the photographs. The missile sites are real.', ten: [0.3, 0.36] });
  B('set', 'WASHINGTON · 16.10.1962', 8.0, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'worried', gx: 0, gy: 0.2 }], cards: [{ text: 'AIR STRIKE', col: [210, 64, 52], t0: 0.4 }, { text: 'BLOCKADE', col: [66, 124, 206], t0: 0.52 }, { text: 'TALK', col: [70, 172, 100], t0: 0.64 }], clock: [11, 45, 12],
    sp: [['USA', 'Option one: a very loud bang.', 'worried'], ['USA', 'Option two: a very long fence.', 'doubting'], ['USA', 'Option three: a very long chat.', 'neutral']], c: '16 October. The White House weighs its options.', ten: [0.3, 0.34] });
  B('map', 'FLORIDA · OCTOBER 1962', 7.2, { cam: [-78.4, 23.4, 17], full: ['USA', 'CUB'], labels: [{ text: 'CUBA', lon: -79.6, lat: 21.7, size: 26, sp: 8, land: true }, { text: 'FLORIDA', lon: -81.3, lat: 27.9, size: 24, sp: 8, land: true }],
    mv: [0, 1, 2].map((i) => ({ kind: 'bomber', from: [-81.0 + i * 0.5, 26.3], to: [-80.2 + i * 0.4, 22.9], t0: 0.4 + i * 0.25, d: 1.8, s: 0.55, col: [150, 156, 172], out: 0.5 })).concat([0, 1, 2].map((i) => ({ kind: 'destroyer', from: [-70.5, 25.5 - i * 0.7], to: [-75.0, 24.3 - i * 0.6], t0: 2.7 + i * 0.2, d: 1.7, s: 0.1, stripes: 'USA', accent: [120, 126, 136] }))).concat([{ kind: 'envelope', from: [-80.2, 25.8], to: [-82.4, 23.2], t0: 5.0, d: 1.6, s: 1.1 }]),
    c: ['An air strike would be fast, but could start a larger war.', 'A blockade would give both sides time to think.', 'Talks alone might not move the missiles.'], ten: [0.32, 0.34] });
  B('set', 'WASHINGTON · 18.10.1962', 6.6, { theme: 'cabinet', balls: [{ id: 'USA', x: 700, y: 548, R: 104, face: 'neutral', gx: 0.35 }, { id: 'SUN', x: 1220, y: 548, R: 104, face: 'neutral', gx: -0.35 }], cards: [], clock: [3, 10, 5],
    sp: [['USA', 'Anything new in Cuba?', 'neutral'], ['SUN', 'Only defensive things.', 'neutral'], ['USA', 'How defensive?', 'doubting'], ['SUN', 'Defensively defensive.', 'grin']], c: '18 October. A Soviet minister says Soviet help for Cuba is only for defence.', ten: [0.34, 0.34] });
  B('set', 'WASHINGTON · 20.10.1962', 7.0, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'doubting', gx: 0, gy: 0.2 }], cards: [{ text: 'AIR STRIKE', col: [210, 64, 52], t0: 0.0, out: 3.3 }, { text: 'BLOCKADE', col: [66, 124, 206], t0: 0.0 }, { text: 'TALK', col: [70, 172, 100], t0: 0.0, out: 3.3 }], clock: [2, 30, 40],
    sp: [['USA', 'Blockade sounds too much like war.', 'doubting'], ['USA', 'Let us call it a quarantine.', 'mildhappy']], c: '20 October. The President’s advisers settle on a naval quarantine.', ten: [0.36, 0.4] });

  B('map', 'CHICAGO TO WASHINGTON · 20.10.1962', 7.0, { cam: [-82.2, 40.4, 13], full: ['USA'], labels: [{ text: 'CHICAGO', lon: -87.6, lat: 43.1, size: 22, sp: 6, land: true }, { text: 'WASHINGTON', lon: -77.0, lat: 36.7, size: 22, sp: 6, land: true }],
    mv: [{ kind: 'u2', from: [-87.6, 41.9], to: [-77.4, 38.9], t0: 0.4, d: 3.6, s: 0.5, ease: 'out' }], marks: [{ id: 'USA', lon: -77.0, lat: 40.4, R: 34, t0: 4.2, face: 'sadconf' }], sp: [['USA', 'Achoo. A sudden cold. Very sudden.', 'sadconf', 0, 4.6]],
    c: '20 October. The President cuts a campaign trip short and says he has a cold.', ten: [0.34, 0.36] });
  B('map', 'CUBA · 20.10.1962', 7.4, { cam: [-79.6, 21.4, 24], full: ['CUB'], labels: [],
    dots: troopDots(8, 0.4, 0.12, [255, 206, 90], 0.11).concat(troopDots(40, 3.5, 0.06, [255, 96, 76], 0.37)),
    pills: [{ text: 'US ESTIMATE: UP TO 8,000 SOVIET TROOPS', x: 960, y: 790, t0: 0.5, size: 28, col: [255, 206, 90] }, { text: 'REALLY THERE: MORE THAN 40,000', x: 960, y: 860, t0: 3.5, size: 28, col: [255, 96, 76] }],
    caps: [{ t: 0.2, dur: 3.1, text: 'On 20 October, US estimates say up to 8,000 Soviet troops are in Cuba.' }, { t: 3.5, dur: 3.7, text: 'The real number is more than 40,000.' }], ten: [0.36, 0.4] });
  
  // ======================================================================== ACT 2 · THE ANNOUNCEMENT (22-23 October)
  { const ps = [[-122, 37.3], [-118, 34], [-112, 33.4], [-104.9, 39.7], [-98, 30], [-95, 39], [-90, 30], [-87.6, 41.8], [-84.4, 33.7], [-80.2, 40.4], [-71, 42.4], [-93.2, 44.9], [-106.6, 35], [-117, 47.7], [-75.2, 40]], base = [[-97.5, 41.1], [-94.8, 39.1], [-101.4, 35.2]];
    B('map', 'UNITED STATES · 22.10.1962', 6.4, { cam: [-96, 38, 6.4], full: ['USA'], labels: [],
      mv: ps.map(([lon, lat], i) => ({ kind: 'bomber', from: base[i % 3], to: [lon, lat], t0: 0.3 + i * 0.12, d: 2.4, s: 0.34, col: [150, 156, 172], ease: 'out' })),
      act: act(2, 'THE ANNOUNCEMENT', 0.3, 4.0), c: '22 October. Bombers scatter to airfields across the country.', ten: [0.4, 0.46] }); }
  B('map', 'UNITED STATES · 22.10.1962', 7.6, { cam: [-80, 41, 6.8], full: ['USA'], labels: [],
    mv: [0, 1, 2, 3, 4].map((i) => ({ kind: 'bomber', path: loop(-78, 41, 12 + (i % 2) * 2, 4.5, i * 1.25), t0: 0.2 + i * 0.1, d: 6.4, s: 0.32, col: [150, 156, 172] })),
    marks: [{ id: 'USA', lon: -97.6, lat: 36.4, R: 34, t0: 0.8, face: 'worried' }], sp: [['USA', 'Nobody land all at once, please.', 'worried', 0, 1.2]],
    caps: [{ t: 0.2, dur: 3.6, text: '22 October. B-52 bombers begin flights around the clock, so some are always in the air.' }, { t: 4.0, dur: 3.4, text: 'Missile crews go on alert too.' }], ten: [0.42, 0.46] });
  
  B('map', 'FLORIDA · OCTOBER 1962', 7.0, { cam: [-82.6, 30.2, 11], full: ['USA'], labels: [{ text: 'GULF OF MEXICO', lon: -88.4, lat: 26.6, size: 26, sp: 10 }],
    mv: [[-90.5, 34.2, -83.2, 30.6], [-89.5, 31.8, -82.6, 29.4], [-90.5, 29.6, -82.0, 28.2], [-88.5, 36.4, -81.4, 26.8]].map(([a, b, c, d], i) => ({ kind: 'tank', from: [a, b], to: [c, d], t0: 0.3 + i * 0.3, d: 2.6, s: 0.9 }))
      .concat([[-70, 34.5, -77.6, 31.0], [-70, 31.5, -77.8, 28.6], [-70, 28.5, -78.0, 26.2]].map(([a, b, c, d], i) => ({ kind: 'destroyer', from: [a, b], to: [c, d], t0: 0.6 + i * 0.3, d: 2.8, s: 0.12, stripes: 'USA', accent: [120, 126, 136] })))
      .concat([[-96, 34, -85.0, 31.2], [-96, 30, -84.2, 27.8]].map(([a, b, c, d], i) => ({ kind: 'jet', from: [a, b], to: [c, d], t0: 0.4 + i * 0.5, d: 2.2, s: 0.8, col: [150, 156, 172] }))),
    marks: [{ id: 'USA', lon: -87.2, lat: 34.4, R: 38, t0: 3.0, face: 'worried' }], sp: [['USA', 'Stay calm and carry snacks.', 'worried', null, 3.4]], c: 'Troops, ships and planes gather in the south.', ten: [0.44, 0.48] });
  B('map', 'GUANTANAMO BAY · 22.10.1962', 8.0, { cam: [-74.6, 21.0, 36], full: ['CUB'], labels: [{ text: 'GUANTANAMO BAY', lon: -75.15, lat: 19.45, size: 20, sp: 6 }],
    dots: [{ lon: -75.15, lat: 19.9, t0: 0.2, r: 9, col: [120, 176, 255] }],
    mv: [0, 1, 2].map((i) => ({ kind: 'freighter', path: [[-75.1, 19.85], [-74.3, 21.4 + i * 0.3], [-71.8, 24.0 + i * 0.5]], t0: 0.5 + i * 0.5, d: 4.2, s: 0.2, stripes: 'USA', accent: [120, 126, 136] })).concat([0, 1].map((i) => ({ kind: 'jet', from: [-69.5, 22.8 + i * 0.5], to: [-75.0, 20.0], t0: 4.0 + i * 0.4, d: 2.4, s: 0.8, col: [150, 156, 172], ease: 'out' }))),
    marks: [{ id: 'USA', lon: -73.4, lat: 19.2, R: 34, t0: 0.8, face: 'worried' }], sp: [['USA', 'Everyone aboard, please. Calmly and quickly.', 'worried', 0, 1.2]],
    caps: [{ t: 0.2, dur: 3.7, text: '22 October. Families at the US base at Guantanamo Bay are sent home by ship and by plane.' }, { t: 4.0, dur: 3.8, text: 'Marines arrive to reinforce the base.' }], ten: [0.46, 0.5] });
  
  B('set', 'MOSCOW · 22.10.1962', 5.8, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'neutral', gx: 0.2, prop: 'phone', side: -1 }], props: { ring: true }, ring: [0.3, 1.9],
    sp: [['SUN', 'A late call. That is never good.', 'doubting', 0, 2.6], ['SUN', 'Please hold while I read this twice.', 'worried', 0]], c: '22 October. Moscow is given the President’s message about an hour before the broadcast.', ten: [0.5, 0.52] });
  B('map', 'WORLD · 22.10.1962', 6.6, { cam: [-33.5, 46, 4.6], full: ['USA', 'CAN', 'GBR', 'FRA', 'DEU'], labels: [{ text: 'ATLANTIC OCEAN', lon: -40, lat: 44, size: 28, sp: 12, rot: -0.03 }],
    mv: [[-75.7, 45.4], [-1.5, 52.5], [2.3, 47.0], [9.5, 50.5]].map(([lon, lat], i) => ({ kind: 'envelope', from: WASH, to: [lon, lat], t0: 0.4 + i * 0.25, d: 2.2, s: 1.0 })),
    marks: [['CAN', -75.7, 45.4, 0], ['GBR', -1.5, 53.0, 1], ['FRA', 2.3, 46.6, 2], ['DEU', 9.5, 51.0, 3]].map(([id, lon, lat, i]) => ({ id, lon, lat, R: 32, t0: 2.6 + i * 0.2, faces: [[0, 'neutral'], [0.4, 'shocked']] })),
    sp: [['CAN', 'Sorry, what?', 'confused', 0, 3.4], ['GBR', 'Tea first. Panic later.', 'neutral', 1, 4.6], ['FRA', 'This is a lot of news.', 'shocked', 2, 6.0]], c: 'Allies are told just before the broadcast.', ten: [0.5, 0.54] });
  B('set', 'HAVANA · 22.10.1962', 5.6, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'angry', gx: 0.3, prop: 'headset' }], props: { beam: 0 }, beamSpin: 1.6,
    sp: [['CUB', 'All hands, all radios, all coffee.', 'angry'], ['CUB', 'Nobody is allowed to yawn.', 'passiveangry']], c: 'Cuba puts its forces on alert.', ten: [0.54, 0.56] });
  B('set', 'WASHINGTON · 22.10.1962', 9.0, { theme: 'tv', balls: [{ id: 'BRA', x: 330, y: 548, R: 84, face: 'neutral', gx: 0.7 }, { id: 'MEX', x: 570, y: 548, R: 84, face: 'neutral', gx: 0.7 }, { id: 'ITA', x: 810, y: 548, R: 84, face: 'neutral', gx: 0.7 }], props: { tv: { id: 'USA', face: 'neutral' } },
    sp: [['USA', 'Tonight, a line will be drawn at sea.', 'neutral', 'tv'], ['BRA', 'Shh! Listen!', 'intrigued', 0], ['USA', 'Any launch from Cuba counts as a Soviet launch.', 'doubting', 'tv'], ['MEX', 'Oh. That is the serious voice.', 'worried', 1], ['ITA', 'Someone pass the popcorn. Quietly.', 'happy', 2]], c: ['22 October, 7 p.m. in Washington. The President announces a naval quarantine of Cuba.', 'Any missile launched from Cuba, he says, will count as an attack by the Soviet Union.'], ten: [0.62, 0.64] });
  B('map', 'ATLANTIC · 22.10.1962', 5.6, { cam: [-42, 29, 4.8], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -42, lat: 38, size: 32, sp: 14, rot: 0.02 }],
    mv: [0, 1, 2].map((i) => ({ kind: 'freighter', path: [[-17 - 2.5 * i, 27.2 + 3.0 * i], [-44 - 2.5 * i, 24.8 + 3.0 * i]], t0: 0.2 + i * 0.3, d: 4.6, s: 0.14, stripes: 'SUN', accent: [196, 24, 40] })), c: 'Soviet ships are still at sea.', ten: [0.62, 0.6] });
  { const sites = [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5]];
    B('map', 'FLORIDA TO CUBA · 23.10.1962', 7.6, { cam: [-81.0, 23.6, 26], full: ['USA', 'CUB'], labels: [],
      mv: [0, 1].map((i) => ({ kind: 'jet', path: [[-81.8 + i * 0.6, 24.55], [-82.6 + i * 0.5, 23.0 + i * 0.5], [-80.0, 22.8 + i * 0.6], [-79.0, 22.4 + i * 0.6], [-79.6, 24.0], [-81.8 + i * 0.6, 24.5]], t0: 0.5 + i * 0.35, d: 5.0, s: 0.7, col: [150, 156, 172] })),
      dots: sites.map(([lon, lat], i) => ({ lon, lat, t0: 1.6 + i * 0.5, r: 9, col: [255, 120, 70] })), rings: sites.map(([lon, lat], i) => ({ lon, lat, t0: 1.6 + i * 0.5, d: 1.6, r1: 70, col: [255, 120, 70], w: 4, n: 1, gap: 0 })),
      marks: [{ id: 'USA', lon: -83.0, lat: 25.6, R: 32, t0: 0.7, face: 'intrigued' }], sp: [['USA', 'Smile, everyone. Do not blink.', 'intrigued', 0, 1.0]], evs: [[1.6, { type: 'shutter' }], [2.1, { type: 'shutter' }], [2.6, { type: 'shutter' }], [3.1, { type: 'shutter' }]],
      caps: [{ t: 0.2, dur: 3.6, text: '23 October. Navy jets take off from Key West and fly low over Cuba.' }, { t: 4.0, dur: 3.4, text: 'Their close-up photographs show the missile sites in detail.' }], ten: [0.5, 0.52] }); }
  
  // ---- 23 October: the OAS votes
  B('map', 'WASHINGTON · 23.10.1962', 5.6, { cam: [-72, 6, 3.1], full: OAS, labels: [{ text: 'PACIFIC OCEAN', lon: -110, lat: 0, size: 28, sp: 12 }, { text: 'ATLANTIC OCEAN', lon: -30, lat: 10, size: 28, sp: 12 }],
    pills: [{ text: 'ORGANIZATION OF AMERICAN STATES', x: 960, y: 140, t0: 0.5, size: 30 }], c: '23 October. The Organization of American States meets in Washington.', ten: [0.5, 0.52] });
  { const rows = [OAS.slice(0, 10), OAS.slice(10)], balls = OAS.map((id, i) => ({ id, x: 175 + (i % 10) * 174, y: i < 10 ? 432 : 652, R: 58, face: 'neutral', gx: 0, plate: id })), votes = OAS.map((id, i) => ({ id, i, t: 3.6 + i * 0.2, yes: id !== 'URY' }));
    let yes = 0; const tallyAt = [{ t0: 0, text: 'YES 0  ·  NO 0  ·  ABSTAIN 0' }]; let ab = 0; for (const v of votes) { if (v.yes) yes++; else ab++; tallyAt.push({ t0: v.t, text: `YES ${yes}  ·  NO 0  ·  ABSTAIN ${ab}` }); }
    B('set', 'WASHINGTON · 23.10.1962', 10.2, { theme: 'oas', balls, props: {}, tallyAt, fx: votes.map((v) => ({ k: 'check', t0: v.t, dots: !v.yes, ball: v.i })),
      sp: [['USA', 'Hands up for the quarantine, please.', 'neutral', 0, 0.7], ['URY', 'I am still waiting for instructions.', 'worried', 5, 7.2]], caps: [{ t: 0.2, dur: 6.6, text: 'The US asks its neighbours to back the quarantine.' }, { t: 7.9, dur: 2.2, text: 'The vote: 19 for, none against, one abstention.' }], ten: [0.52, 0.5] }); }
  B('map', 'ATLANTIC · 23.10.1962', 6.2, { cam: [-50, 26, 5.2], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -50, lat: 34, size: 30, sp: 12 }],
    pens: [{ pts: ARC, t0: 0.5, d: 3.0, col: [255, 120, 96], glow: [200, 60, 50], w: 6, seed: 3, ball: { id: 'USA', R: 36 } }], pills: [{ text: 'IN FORCE: 10 A.M. EASTERN TIME · 24 OCTOBER', x: 960, y: 800, t0: 3.8, size: 28, col: [255, 120, 96] }], c: 'The President signs the quarantine order.', ten: [0.54, 0.56] });
  B('set', 'MOSCOW · 23.10.1962', 6.6, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'worried', gx: 0 }], props: { letter: true },
    fx: [{ k: 'env', from: [760, 700], to: [-200, 560], t0: 3.4, d: 1.6, s: 1.3 }], sp: [['SUN', 'This could end badly for everyone.', 'worried'], ['SUN', 'Please treat this as a very polite warning.', 'doubting']], c: '23 October. Moscow warns that the quarantine could lead to catastrophe.', ten: [0.58, 0.6] });
  B('map', 'ATLANTIC · 23.10.1962', 5.6, { cam: [-48, 28, 5.0], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -48, lat: 36.5, size: 30, sp: 12 }], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 5, seed: 3, ball: null }],
    mv: [0, 1, 2, 3].map((i) => ({ kind: 'freighter', path: [[-29 - 2.6 * i, 23.4 + 2.7 * i], [-55 - 2.6 * i, 21.0 + 2.7 * i]], t0: 0.2 + i * 0.25, d: 4.8, s: 0.14, stripes: 'SUN', accent: [196, 24, 40] })), c: 'Soviet ships keep sailing toward Cuba.', ten: [0.6, 0.62] });
  B('crowd', 'WORLD · 23.10.1962', 6.6, { crowdD: 3.6, c: 'The whole world is watching.', ten: [0.64, 0.66] });

  // ======================================================================== ACT 3 · THE LINE (24-26 October)
  { const dd = [0.14, 0.32, 0.5, 0.68, 0.86].map((f) => arcAtTheta(-6 + f * 98));
    B('map', 'ATLANTIC · 24.10.1962', 6.4, { cam: [-69.5, 23, 12], full: ['USA', 'CUB'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 6, seed: 3, ball: null }], labels: [{ text: 'ATLANTIC OCEAN', lon: -62, lat: 28.6, size: 28, sp: 10 }],
      mv: dd.map(([lon, lat]) => ({ kind: 'destroyer', from: [lon - 0.1, lat], to: [lon - 0.1, lat], t0: 0, d: 1, s: 0.12, stripes: 'USA', accent: [120, 126, 136] })).concat([0, 1, 2].map((i) => ({ kind: 'freighter', path: [[-50 + i * 0.4, 24.4 - i * 0.9], [-60 + i * 0.4, 24.2 - i * 0.9]], t0: 0.3 + i * 0.2, d: 5.4, s: 0.11, stripes: 'SUN', accent: [196, 24, 40] }))),
      act: act(3, 'THE LINE', 0.3, 4.0), c: '24 October. The quarantine line takes effect at 10 a.m. Eastern time.', ten: [0.6, 0.66] }); }
  { const L = [arcAtTheta(52), arcAtTheta(66), arcAtTheta(80)];
    B('map', 'ATLANTIC · 24.10.1962', 6.0, { cam: [-66.8, 23.4, 24], full: ['USA'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 7, seed: 3, ball: null }],
      mv: L.map(([lon, lat]) => ({ kind: 'destroyer', from: [lon - 0.12, lat], to: [lon - 0.12, lat], t0: 0, d: 1, s: 0.13, stripes: 'USA', accent: [120, 126, 136] })).concat([0, 1, 2].map((i) => ({ kind: 'freighter', path: [[-59.5 + i * 0.5, 24.9 - i * 0.6], [-63.6 + i * 0.5, 24.7 - i * 0.6]], t0: 0.2 + i * 0.3, d: 5.0, s: 0.12, stripes: 'SUN', accent: [196, 24, 40], ease: 'out' }))),
      c: 'Soviet ships come close to the line.', ten: [0.66, 0.72] }); }
  DUEL('fo1', 'ATLANTIC · 24.10.1962', { bg: 'sea', A: { id: 'USA', kind: 'destroyer', plate: 'US NAVY · UNITED STATES', dx: 10, acc: [120, 126, 136] }, B: { id: 'SUN', kind: 'freighter', plate: 'SOVIET SHIPS · USSR', dx: 90, acc: [196, 24, 40] },
    sp: [['USA', 'Stop here, please.', 'neutral'], ['SUN', 'The sea is free, thanks.', 'neutral']], pre: 'Soviet ships head for the line. Both sides roll.', post: 'The USSR rolls a natural 1. Soviet ships stop.', stamp: 'THE LINE HOLDS', exit: 'turn', ten: [0.72, 0.52, 0.78] });
  B('map', 'ATLANTIC · 24.10.1962', 6.2, { cam: [-66.8, 23.4, 24], full: ['USA'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 7, seed: 3, ball: null }],
    mv: [arcAtTheta(52), arcAtTheta(66), arcAtTheta(80)].map(([lon, lat]) => ({ kind: 'destroyer', from: [lon - 0.12, lat], to: [lon - 0.12, lat], t0: 0, d: 1, s: 0.13, stripes: 'USA', accent: [120, 126, 136] })).concat([0, 1, 2].map((i) => ({ kind: 'freighter', path: [[-63.6 + i * 0.5, 24.7 - i * 0.6], [-59.0 + i * 0.5, 25.4 - i * 0.5], [-52 + i * 0.5, 27 - i * 0.4]], t0: 0.3 + i * 0.3, d: 5.0, s: 0.12, stripes: 'SUN', accent: [196, 24, 40], flip: true }))),
    c: 'Some Soviet ships stop. Others turn around. No shot is fired.', ten: [0.52, 0.5] });
  B('map', 'ATLANTIC · 24.10.1962', 10.5, { cam: [-48, 29, 5.6], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -48, lat: 35, size: 30, sp: 12 }], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 5, seed: 3, ball: null }], noCaption: true,
    rules: { title: 'HOW A FACE-OFF WORKS', t0: 0.6, d: 9.2, rows: [{ text: 'Both sides roll a d20.', t: 0.2 }, { text: 'Chips add to the roll.', sub: 'Example: 14 + 2 ALLIES BEHIND = 16', t: 1.8 }, { text: 'The higher total wins.', t: 3.4 }, { text: 'Equal totals: roll again.', sub: 'Example: 16 and 16', t: 4.8 }, { text: 'Natural 20 wins. Natural 1 loses.', t: 6.4 }], dice: true }, ten: [0.5, 0.5] });
  B('set', 'WASHINGTON · 24.10.1962', 5.0, { theme: 'oas', balls: OAS.map((id, i) => ({ id, x: 175 + (i % 10) * 174, y: i < 10 ? 432 : 652, R: 58, face: id === 'URY' ? 'neutral' : 'neutral', gx: 0, plate: id })),
    fx: OAS.map((id, i) => ({ k: 'check', t0: -5, dots: id === 'URY', ball: i, to: id === 'URY' ? { t0: 1.4 } : null })),
    tallyAt: [{ t0: 0, text: 'YES 19  ·  NO 0  ·  ABSTAIN 1' }, { t0: 1.6, text: 'YES 20  ·  NO 0  ·  ABSTAIN 0' }], c: 'The next day, Uruguay changes its vote to yes.', ten: [0.5, 0.5] });
  B('map', 'UNITED STATES · 24.10.1962', 7.6, { cam: [-96, 38, 6.4], full: ['USA'], labels: [],
    mv: [0, 1, 2, 3, 4, 5].map((i) => ({ kind: 'bomber', path: loop(-96, 38, 18 + (i % 3) * 2, 6.5, i * 1.05, 20), t0: 0.2 + i * 0.1, d: 7.0, s: 0.3, col: [150, 156, 172] })),
    pills: [['DEFCON 5', 460, 0.4, [120, 126, 136]], ['DEFCON 4', 710, 0.8, [120, 126, 136]], ['DEFCON 3', 960, 1.2, [236, 170, 50]], ['DEFCON 2', 1210, 3.0, [255, 96, 80]], ['DEFCON 1', 1460, 1.6, [120, 126, 136]]].map(([text, x, t0, col]) => ({ text, x, y: 830, t0, size: 26, col })), evs: [[3.0, { type: 'sting' }]],
    caps: [{ t: 0.2, dur: 3.0, text: 'US forces have a ladder of alert levels.' }, { t: 3.3, dur: 4.1, text: '24 October. Strategic forces move to DEFCON 2, the highest level of the crisis.' }], ten: [0.62, 0.7] });
  
  B('set', 'NEW YORK · 24.10.1962', 8.4, { theme: 'un', balls: [{ id: 'IRL', x: 240, y: 548, R: 96, face: 'worried', gx: 0.3, plate: 'IRELAND' }, { id: 'USA', x: 540, y: 548, R: 96, face: 'neutral', gx: 0.3, plate: 'UNITED STATES' }, { id: 'GHA', x: 860, y: 548, R: 96, face: 'neutral', gx: 0, plate: 'GHANA' }, { id: 'EGY', x: 1180, y: 548, R: 96, face: 'worried', gx: -0.3, plate: 'UAR' }, { id: 'SUN', x: 1500, y: 548, R: 96, face: 'neutral', gx: -0.3, plate: 'USSR' }], props: {},
    sp: [['GHA', 'Could everyone please pause?', 'worried', 2], ['EGY', 'Even for ten minutes?', 'sadconf', 3], ['USA', 'Only if the missiles pause too.', 'doubting', 1], ['SUN', 'We will think about thinking.', 'neutral', 4]], c: '24 October. The UN Secretary-General asks both sides to pause.', ten: [0.5, 0.52] });
  B('set', 'MOSCOW · 24.10.1962', 6.6, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'angry', gx: 0 }], props: {}, sp: [['SUN', 'You cannot fence an ocean!', 'angry']], c: 'Moscow condemns the quarantine.', ten: [0.52, 0.54] });

  // ---- 25 October: the tanker Bucharest
  B('map', 'ATLANTIC · 25.10.1962', 8.0, { cam: [-62.5, 24.6, 22], full: ['USA'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 6, seed: 3, ball: null }],
    mv: [{ kind: 'tanker', from: [-55.5, 25.2], to: [-61.6, 24.6], t0: 0.2, d: 4.2, s: 0.3, stripes: 'SUN', accent: [196, 24, 40], ease: 'out' }, { kind: 'destroyer', from: [-67.4, 24.2], to: [-65.6, 24.4], t0: 0.2, d: 3.6, s: 0.28, stripes: 'USA', accent: [120, 126, 136] }],
    marks: [{ id: 'USA', lon: -65.4, lat: 25.9, R: 34, t0: 2.2 }, { id: 'SUN', lon: -61.6, lat: 26.0, R: 34, t0: 2.2 }],
    sp: [['USA', 'State your name, please.', 'neutral', 0, 3.6], ['SUN', 'Bucharest. Going to Cuba.', 'neutral', 1, 5.4]], c: '25 October. A US destroyer hails the Soviet tanker Bucharest.', ten: [0.54, 0.6] });
  DUEL('fo2', 'ATLANTIC · 25.10.1962', { bg: 'sea', A: { id: 'USA', kind: 'destroyer', plate: 'US NAVY · UNITED STATES', dx: 10, acc: [120, 126, 136] }, B: { id: 'SUN', kind: 'tanker', plate: 'TANKER BUCHAREST · USSR', dx: 250, acc: [196, 24, 40], x: 1420 },
    sp: [['USA', 'Mind if we look inside?', 'neutral'], ['SUN', 'It is only oil.', 'neutral']], pre: 'Board the tanker, or let it pass? Both sides roll.', post: 'The Bucharest carries only oil. It passes without being boarded.', stamp: 'NO BOARDING', exit: 'pass', ten: [0.6, 0.55, 0.66] });
  B('set', 'HAVANA · 25.10.1962', 6.0, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'happy', gx: 0.3, prop: 'headset' }], props: { beam: 0 }, beamSpin: 1.0, sp: [['CUB', 'Fuel has arrived. Let us celebrate!', 'laughing'], ['CUB', 'Fuel for everyone. Even the radio.', 'happy']], c: 'In Havana, the tanker’s arrival is celebrated.', ten: [0.52, 0.5] });
  B('map', 'ATLANTIC · 25.10.1962', 6.0, { cam: [-48, 29, 5.6], full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -48, lat: 37, size: 30, sp: 12 }], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 5, seed: 3, ball: null }],
    mv: [0, 1, 2, 3, 4].map((i) => ({ kind: 'freighter', path: [[-57 + 1.2 * i, 20.6 + 2.4 * i], [-36 + 1.8 * i, 23.4 + 2.4 * i]], t0: 0.2 + i * 0.3, d: 5.0, s: 0.14, stripes: 'SUN', accent: [196, 24, 40] })), c: 'Many other Soviet ships turn back.', ten: [0.52, 0.5] });
  B('set', 'NEW YORK · 25.10.1962', 9.0, { theme: 'un', balls: [{ id: 'USA', x: 520, y: 548, R: 100, face: 'angry', gx: 0.3, plate: 'UNITED STATES' }, { id: 'GHA', x: 900, y: 548, R: 100, face: 'neutral', gx: 0, plate: 'GHANA' }, { id: 'SUN', x: 1280, y: 548, R: 100, face: 'neutral', gx: -0.3, plate: 'USSR' }], props: { easel: 0 }, easelT: 0.4,
    sp: [['USA', 'Do you have missiles in Cuba, yes or no?', 'angry', 0], ['SUN', 'This is not a courtroom.', 'neutral', 2], ['GHA', 'Could someone pass the photographs?', 'intrigued', 1]], c: '25 October. At the UN, the US shows photographs of the missile sites.', ten: [0.56, 0.6] });
  B('set', 'WASHINGTON · 25.10.1962', 6.8, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'neutral', gx: 0.3, gy: 0.3 }], cards: [], clock: [9, 5, 20], fx: [{ k: 'env', from: [1000, 700], to: [2100, 520], t0: 4.4, d: 1.8, s: 1.3 }],
    sp: [['USA', 'Dear Moscow. Please remove the missiles.', 'neutral'], ['USA', 'Sign here. Underline twice.', 'mildhappy']], c: '25 October. The President writes to Moscow himself.', ten: [0.6, 0.62] });
  B('set', 'MOSCOW · 25.10.1962', 6.8, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'doubting', gx: 0.2, gy: 0.2 }], props: { letter: true }, fx: [{ k: 'env', from: [760, 700], to: [-200, 560], t0: 4.4, d: 1.6, s: 1.3 }],
    sp: [['SUN', 'Please sit in my chair for a minute.', 'doubting']], c: '25 October. Moscow replies that it cannot accept US demands, and asks the President to see it from the Soviet side.', ten: [0.58, 0.6] });
  B('map', 'FLORIDA TO WASHINGTON · OCTOBER 1962', 7.2, { cam: [-80.2, 31.2, 10], full: ['USA', 'CUB'], labels: [{ text: 'JACKSONVILLE', lon: -85.0, lat: 30.9, size: 20, sp: 5, land: true }],
    mv: [{ kind: 'jet', path: [[-81.8, 24.55], [-80.4, 23.0], [-79.4, 22.6], [-81.6, 30.3]], t0: 0.3, d: 3.4, s: 0.7, col: [150, 156, 172] }, { kind: 'envelope', from: [-81.6, 30.3], to: [-77.0, 38.9], t0: 3.8, d: 2.2, s: 1.3 }],
    dots: [{ lon: -81.6, lat: 30.3, t0: 3.2, r: 9, col: [120, 176, 255] }], marks: [{ id: 'USA', lon: -77.0, lat: 40.6, R: 34, t0: 5.6, face: 'intrigued' }], evs: [[3.4, { type: 'shutter' }]],
    c: 'Film from the low flights is developed in Florida, then rushed to Washington.', ten: [0.58, 0.6] });
  B('map', 'CARIBBEAN · OCTOBER 1962', 7.4, { cam: [-63, 14, 9], full: ['VEN', 'DOM', 'ARG', 'CUB', 'USA'], labels: [{ text: 'CARIBBEAN SEA', lon: -73.5, lat: 14.2, size: 24, sp: 8 }],
    mv: [{ kind: 'destroyer', path: [[-47, 3.0], [-56, 8.0], [-64, 12.6]], t0: 0.4, d: 4.8, s: 0.24, stripes: 'ARG', accent: [120, 126, 136] }, { kind: 'destroyer', path: [[-47.8, 4.4], [-57, 9.4], [-65, 13.8]], t0: 0.8, d: 4.8, s: 0.24, stripes: 'ARG', accent: [120, 126, 136] }, { kind: 'destroyer', path: [[-66.5, 11.2], [-65.6, 14.5], [-64.6, 17.2]], t0: 1.4, d: 4.6, s: 0.24, stripes: 'VEN', accent: [120, 126, 136] }],
    marks: [{ id: 'VEN', lon: -66.4, lat: 7.6, R: 30, t0: 0.6, label: 'VENEZUELA' }, { id: 'DOM', lon: -70.4, lat: 18.9, R: 26, t0: 1.0, label: 'DOMINICAN REP.' }, { id: 'ARG', lon: -46.0, lat: 5.6, R: 30, t0: 0.4, label: 'ARGENTINA' }],
    c: 'Argentina, Venezuela and the Dominican Republic offer ships to help the quarantine.', ten: [0.62, 0.64] });
  
  { const ds = [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5], [-75.9, 20.9]];
    B('map', 'CUBA · 25.10.1962', 6.0, { cam: [-80, 22, 22], full: ['CUB', 'USA'], labels: [{ text: 'CUBA', lon: -78.6, lat: 21.5, size: 26, sp: 8, land: true }],
      dots: ds.map(([lon, lat], i) => ({ lon, lat, t0: 0.4 + i * 0.35, r: 10, col: [255, 70, 50] })), rings: ds.map(([lon, lat], i) => ({ lon, lat, t0: 0.4 + i * 0.35, d: 2.6, r1: 100, col: [255, 70, 50], w: 5, n: 2, gap: 1.0 })), c: '25 October. Some of the missiles in Cuba are now ready.', ten: [0.64, 0.74] }); }

  // ---- 26 October: the Marucla and the long letter
  B('map', 'ATLANTIC · 26.10.1962', 7.4, { cam: [-72.5, 26.2, 17], full: ['USA', 'CUB', 'LBN'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 6, seed: 3, ball: null }],
    mv: [{ kind: 'freighter', from: [-64, 25.6], to: [-69.2, 25.0], t0: 0.2, d: 4.4, s: 0.28, stripes: 'LBN', accent: [60, 150, 80], ease: 'out' }, { kind: 'destroyer', from: [-75.5, 27.6], to: [-73.0, 26.6], t0: 0.2, d: 4.0, s: 0.26, stripes: 'USA', accent: [120, 126, 136] }, { kind: 'destroyer', from: [-75.5, 23.8], to: [-72.6, 24.2], t0: 0.6, d: 4.0, s: 0.26, stripes: 'USA', accent: [120, 126, 136] }],
    marks: [{ id: 'USA', lon: -74.2, lat: 28.4, R: 36, t0: 2.6 }], sp: [['USA', 'Let us start with a gentle one.', 'mildhappy', 0, 3.2]], c: '26 October. The Navy picks a ship to stop: the Marucla, a Lebanese freighter chartered by the Soviet Union.', ten: [0.62, 0.64] });
  DUEL('fo3', 'ATLANTIC · 26.10.1962', { bg: 'dawn', A: { id: 'USA', kind: 'destroyer', plate: 'US NAVY · UNITED STATES', dx: 10, acc: [120, 126, 136] }, B: { id: 'LBN', kind: 'freighter', plate: 'MARUCLA · LEBANON', dx: 90, acc: [60, 150, 80] },
    sp: [['USA', 'Mind if we come aboard?', 'neutral'], ['LBN', 'Nothing here but boring things.', 'neutral']], pre: 'Board the Marucla? Both sides roll.', post: 'The Navy wins the roll. The Marucla is boarded.', stamp: 'BOARDED', exit: 'none', ten: [0.64, 0.5, 0.66] });
  B('map', 'ATLANTIC · 26.10.1962', 5.6, { cam: [-70.5, 26, 24], full: ['USA'], mv: [{ kind: 'freighter', from: [-70.2, 26.0], to: [-70.2, 26.0], t0: 0, d: 1, s: 0.13, stripes: 'LBN', accent: [60, 150, 80] }, { kind: 'destroyer', from: [-71.8, 26.4], to: [-71.8, 26.4], t0: 0, d: 1, s: 0.13, stripes: 'USA', accent: [120, 126, 136] }, { kind: 'launch', from: [-71.6, 26.2], to: [-70.5, 26.1], t0: 0.6, d: 1.6, s: 0.8 }],
    c: 'A boarding party inspects the Marucla. It is cleared to go on.', ten: [0.5, 0.46] });
  B('set', 'WASHINGTON · 26.10.1962', 6.8, { theme: 'lab', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'worried', gx: 0, gy: 0.3 }], props: { mag: null }, magT: [0.4, 4.4], fx: [{ k: 'pop', ch: '!', x: 1180, y: 330, t0: 4.4, rot: 0.14 }],
    sp: [['USA', 'The crews are not stopping.', 'worried']], c: '26 October. The White House says work on the missile sites in Cuba is continuing at a rapid pace.', ten: [0.6, 0.62] });
  
  B('set', 'MOSCOW · 26.10.1962', 7.2, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'sadconf', gx: 0, gy: 0.3 }], props: { letter: true }, fx: [{ k: 'env', from: [760, 700], to: [-200, 560], t0: 4.4, d: 1.6, s: 1.3 }],
    sp: [['SUN', 'A long letter, with feelings.', 'sadconf']], c: '26 October. Moscow sends a long private letter. It hints at a trade: missiles out, no invasion of Cuba.', ten: [0.46, 0.44] });
  B('set', 'WASHINGTON · 26.10.1962', 7.4, { theme: 'cafe', balls: [{ id: 'USA', x: 700, y: 548, R: 100, face: 'neutral', gx: 0.4 }, { id: 'SUN', x: 1220, y: 548, R: 100, face: 'neutral', gx: -0.4 }], props: {},
    sp: [['SUN', 'Hypothetically, what if there were no invasion?', 'doubting'], ['USA', 'Hypothetically, I am listening.', 'intrigued']], c: '26 October. A back-channel offer reaches the White House.', ten: [0.44, 0.42] });
  B('set', 'WASHINGTON · 26.10.1962', 5.6, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'neutral', gx: 0, gy: 0.2 }], cards: [{ text: 'LETTER', col: [236, 196, 70], t0: 0.3 }], clock: [10, 40, 30], fx: [{ k: 'env', from: [2100, 640], to: [1240, 690], t0: 0.2, d: 1.6, s: 1.3, hold: true }],
    sp: [['USA', 'Let us read it twice.', 'neutral']], c: 'That evening the letter reaches the White House. It took more than eleven hours to translate and deliver.', ten: [0.42, 0.42] });

  // ======================================================================== ACT 4 · BLACK SATURDAY (27 October)
  B('set', 'MOSCOW · 27.10.1962', 7.6, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'neutral', gx: 0, prop: 'headset' }], props: { onair: true, mic: true }, sp: [['SUN', 'Attention, everyone: new terms.', 'angry'], ['SUN', 'Please write this down. Twice.', 'neutral']],
    act: act(4, 'BLACK SATURDAY', 0.3, 4.0), c: '27 October. Moscow radio broadcasts a harder message.', ten: [0.62, 0.7] });
  B('map', 'TURKEY AND ITALY · 27.10.1962', 8.0, { cam: [22, 40, 10], full: ['TUR', 'ITA'], labels: [{ text: 'MEDITERRANEAN SEA', lon: 20, lat: 35.2, size: 24, sp: 8 }],
    mv: [{ kind: 'missile', from: [27.1, 38.4], to: [27.1, 38.4], t0: 0, d: 1, s: 0.8, ang: -1.5708 }, { kind: 'missile', from: [16.9, 40.8], to: [16.9, 40.8], t0: 0, d: 1, s: 0.8, ang: -1.5708 }],
    marks: [{ id: 'TUR', lon: 31.6, lat: 39.4, R: 38, t0: 0.6, label: 'TURKEY' }, { id: 'ITA', lon: 12.2, lat: 42.6, R: 34, t0: 0.9, label: 'ITALY' }], sp: [['TUR', 'Excuse me, I live here.', 'worried', 0, 2.6], ['ITA', 'I have some too. Awkward.', 'doubting', 1, 4.6]],
    c: 'Moscow now asks the US to remove its missiles from Turkey as well.', ten: [0.7, 0.72] });
  B('set', 'WASHINGTON · 27.10.1962', 7.0, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'confused', gx: 0, gy: 0.2 }], cards: [{ text: 'LETTER 1', col: [236, 196, 70], t0: 0.3 }, { text: 'LETTER 2', col: [210, 64, 52], t0: 0.45 }], clock: [10, 5, 30], fx: [{ k: 'pop', ch: '?', x: 1130, y: 340, t0: 1.6, rot: 0.18 }, { k: 'pop', ch: '?', x: 780, y: 360, t0: 2.3, rot: -0.2 }],
    sp: [['USA', 'Which letter is the real one?', 'confused'], ['USA', 'Maybe both. Maybe neither.', 'doubting']], c: 'Two letters, two different offers. Which one is real?', ten: [0.72, 0.74] });
  B('set', 'HAVANA · 27.10.1962', 6.2, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'angry', gx: 0.3, prop: 'headset' }], props: { beam: 0 }, beamSpin: 2.4, sp: [['CUB', 'All guns ready. Nobody sneeze.', 'snapping'], ['CUB', 'Aim at the sky. Politely.', 'passiveangry']], c: 'Cuban and Soviet air defences are on alert.', ten: [0.74, 0.78] });
  B('set', 'HAVANA · 27.10.1962', 7.6, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'worried', gx: 0.3, prop: 'headset' }], props: {}, fx: [{ k: 'env', from: [760, 700], to: [2100, 520], t0: 4.6, d: 1.8, s: 1.3 }],
    sp: [['CUB', 'An attack could come within three days.', 'ohno'], ['CUB', 'Tell Moscow. Use an urgent envelope.', 'sadconf']], c: 'Early on 27 October, Cuba’s leader writes to Moscow. He expects an American attack within one to three days.', ten: [0.74, 0.76] });
  B('map', 'CUBA · 27.10.1962', 7.0, { cam: [-80.2, 22.2, 24], full: ['CUB'], labels: [],
    mv: [0, 1].map((i) => ({ kind: 'jet', path: [[-84.6 + i * 0.4, 22.0 + i * 0.9], [-82.6, 22.6 + i * 0.9], [-80.4, 22.5 + i * 0.9], [-77.5, 21.6 + i * 0.9]], t0: 0.4 + i * 0.4, d: 5.0, s: 0.7, col: [150, 156, 172] })),
    dots: [[-82.7, 22.7], [-80.9, 22.6], [-79.4, 22.3]].map(([lon, lat], i) => ({ lon, lat, t0: 1.4 + i * 0.7, r: 8, col: [255, 70, 50] })), rings: [[-82.7, 22.7], [-80.9, 22.6], [-79.4, 22.3]].map(([lon, lat], i) => ({ lon, lat, t0: 1.4 + i * 0.7, d: 1.4, r1: 60, col: [255, 70, 50], w: 4, n: 1, gap: 0 })),
    caps: [{ t: 0.2, dur: 3.2, text: 'The low-flying Navy jets keep photographing the sites.' }, { t: 3.6, dur: 3.2, text: 'By 27 October, ground fire is being reported against them.' }], ten: [0.76, 0.78] });
  B('set', 'WASHINGTON · 27.10.1962', 6.8, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'worried', gx: 0, gy: 0.2 }], cards: [{ text: 'LETTER 2', col: [236, 196, 70], t0: 0.3 }, { text: 'U-2', col: [66, 124, 206], t0: 0.45 }, { text: 'SUBMARINE', col: [210, 64, 52], t0: 0.6 }], clock: [9, 0, 0],
    sp: [['USA', 'Please, nothing else today.', 'ohno']], c: '27 October will be remembered as Black Saturday. Three dangers arrive in a single day.', ten: [0.76, 0.8] });
  
  B('map', 'EASTERN CUBA · 27.10.1962', 6.0, { cam: [-76.2, 21, 40], full: ['CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -74.4, lat: 22.6, size: 24, sp: 8 }, { text: 'CARIBBEAN SEA', lon: -76, lat: 19.6, size: 24, sp: 8 }],
    mv: [{ kind: 'u2', from: [-78.4, 20.3], to: [-74.6, 21.6], t0: 0.3, d: 5.0, s: 0.9 }], dots: [{ lon: -75.8, lat: 20.9, t0: 1.4, r: 9, col: [255, 70, 50] }], rings: [{ lon: -75.8, lat: 20.9, t0: 1.4, d: 3.5, r1: 90, col: [255, 70, 50], w: 5, n: 3, gap: 1.0 }], c: 'A U-2 flies over eastern Cuba.', ten: [0.78, 0.82] });
  DUEL('fo4', 'EASTERN CUBA · 27.10.1962', { bg: 'sky', A: { id: 'USA', kind: 'u2', plate: 'U-2 · UNITED STATES', dx: 150, acc: [86, 98, 116] }, B: { id: 'SUN', kind: 'sam', plate: 'SA-2 BATTERY · USSR', dx: 150, acc: [196, 24, 40] },
    sp: [['USA', 'Just taking pictures. Honest.', 'neutral'], ['SUN', 'Please take them somewhere else.', 'neutral']], pre: 'A Soviet missile battery watches the sky. Both sides roll.', post: 'A Soviet SA-2 missile shoots down the U-2.', stamp: 'U-2 LOST', exit: 'fall', faceW: 'neutral', faceL: 'extrasad', stampX: 860, stampY: 560, lay: { ay: 230, by: 745, ap: 330, bp: 800, dA: [360, 470], dB: [1560, 470] }, ten: [0.82, 0.88, 0.9] });
  B('map', 'EASTERN CUBA · 27.10.1962', 6.4, { cam: [-76.2, 21, 40], full: ['CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -74.4, lat: 22.6, size: 24, sp: 8 }], dots: [{ lon: -75.8, lat: 20.9, t0: 0.2, r: 9, col: [255, 70, 50] }], rings: [{ lon: -75.8, lat: 20.9, t0: 0.2, d: 3.5, r1: 90, col: [255, 70, 50], w: 5, n: 3, gap: 1.0 }],
    marks: [{ id: 'USA', lon: -76.0, lat: 21.5, R: 40, t0: 0.8, face: 'extrasad' }], c: 'The pilot is killed. He is the only person to die from enemy fire in the crisis.', ten: [0.9, 0.86] });

  // ======================================================================== the afternoon: the other U-2, then the submarine
  B('map', 'ARCTIC · 27.10.1962', 8.2, { cam: [-162, 71.5, 8], full: ['USA', 'RUS'], labels: [{ text: 'ARCTIC OCEAN', lon: -140, lat: 77.5, size: 28, sp: 12 }, { text: 'ALASKA', lon: -154, lat: 63.2, size: 22, sp: 8, land: true }, { text: 'SIBERIA', lon: -179, lat: 65.6, size: 22, sp: 8, land: true }],
    pens: [{ pts: [[-147.1, 64.8], [-149, 70.5], [-153, 76], [-160, 79.5], [-169, 79.2], [-176, 76.2], [-178.6, 72.4], [-176.2, 70.0], [-171, 68.8], [-167, 68.0]], t0: 0.4, d: 5.2, col: [255, 214, 120], glow: [200, 140, 50], w: 6, seed: 9, ball: { id: 'USA', R: 30 } }],
    caps: [{ t: 0.2, dur: 3.6, text: '27 October. A U-2 leaves Alaska on a long air-sampling flight over the Arctic.' }, { t: 4.0, dur: 4.0, text: 'The northern lights confuse its star navigation. It drifts toward Soviet territory.' }], ten: [0.78, 0.82] });
  
  DUEL('fo5', 'ARCTIC · 27.10.1962', { bg: 'arctic', A: { id: 'USA', kind: 'u2', plate: 'U-2 + F-102 ESCORT · UNITED STATES', dx: 150, acc: [86, 98, 116], escort: true }, B: { id: 'SUN', kind: 'jet', plate: 'MIG FIGHTERS · USSR', dx: 40, acc: [196, 24, 40] },
    sp: [['USA', 'Why is the sun in the wrong place?', 'confused'], ['SUN', 'Someone is in our sky.', 'doubting'], ['USA', 'Friendly jets, please arrive now.', 'ohno']], pre: 'Soviet fighters scramble to meet the strayed U-2. US jets rise to guide it home. Both sides roll.', post: 'The U-2 gets home. No shots are fired.', stamp: 'NO SHOTS FIRED', exit: 'turn', stampY: 650, lay: { ay: 400, by: 400, ap: 520, bp: 520 }, ten: [0.84, 0.74, 0.86] });
  B('map', 'ALASKA · 27.10.1962', 5.8, { cam: [-160, 66.4, 16], full: ['USA'], labels: [{ text: 'KOTZEBUE', lon: -162.2, lat: 65.75, size: 24, sp: 6, land: true }],
    mv: [{ kind: 'u2', from: [-170.0, 67.6], to: [-163.2, 66.8], t0: 0.4, d: 4.0, s: 0.5, ease: 'out' }], dots: [{ lon: -162.6, lat: 66.9, t0: 3.6, r: 9, col: [120, 230, 150] }], c: 'It glides down at Kotzebue in Alaska with almost no fuel.', ten: [0.72, 0.66] });
  B('set', 'WASHINGTON · 27.10.1962', 7.0, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'shocked', gx: 0, gy: 0.2, sweat: true }], cards: [], clock: [4, 0, 12], fx: [{ k: 'pop', ch: '!', x: 1130, y: 340, t0: 0.4, rot: 0.14 }],
    sp: [['USA', 'A plane is down over Cuba.', 'extrasad'], ['USA', 'We will not hit back. Not yet.', 'doubting']], c: ['At 4 p.m. the President’s team learns that the U-2 over Cuba was shot down.', 'The President decides not to strike back at once.'], ten: [0.84, 0.86] });
  B('map', 'CUBA · 27.10.1962', 6.4, { cam: [-79.5, 24.8, 14], full: ['USA', 'CUB'], labels: [{ text: 'CUBA', lon: -79.4, lat: 21.9, size: 26, sp: 8, land: true }, { text: 'FLORIDA', lon: -81.3, lat: 27.6, size: 24, sp: 8, land: true }],
    mv: [0, 1, 2, 3].map((i) => ({ kind: 'bomber', from: [-84.8 + i * 2.0, 27.4], to: [-84.4 + i * 2.0, 24.8], t0: 0.3 + i * 0.3, d: 2.0, s: 0.4, col: [150, 156, 172], ease: 'out' })).concat([0, 1, 2].map((i) => ({ kind: 'destroyer', from: [-72, 27.4 - i * 1.4], to: [-75.8, 25.6 - i * 1.2], t0: 1.4 + i * 0.3, d: 2.2, s: 0.12, stripes: 'USA', accent: [120, 126, 136] }))), c: 'Some advisers urge an attack on Cuba.', ten: [0.86, 0.9] });
  B('map', 'ATLANTIC · 27.10.1962', 7.6, { cam: [-62, 25, 14], full: ['USA', 'CUB'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 5, seed: 3, ball: null }], labels: [{ text: 'ATLANTIC OCEAN', lon: -58, lat: 29.5, size: 24, sp: 8 }],
    mv: [0.35, 0.55, 0.75].map((f) => { const [lon, lat] = arcAtTheta(-6 + f * 98); return { kind: 'destroyer', from: [lon - 0.1, lat], to: [lon - 0.1, lat], t0: 0, d: 1, s: 0.12, stripes: 'USA', accent: [120, 126, 136] }; }),
    dots: [[-63.4, 25.4], [-60.6, 27.2], [-66.0, 22.9], [-58.8, 24.4]].map(([lon, lat], i) => ({ lon, lat, t0: 1.2 + i * 0.5, r: 8, col: [196, 24, 40] })),
    rings: [0.35, 0.55, 0.75].map((f, i) => { const [lon, lat] = arcAtTheta(-6 + f * 98); return { lon: lon - 0.1, lat, t0: 0.6 + i * 0.7, d: 3.2, r1: 120, col: [140, 210, 255], w: 3, n: 2, gap: 1.0 }; }),
    caps: [{ t: 0.2, dur: 3.5, text: '27 October. Four Soviet submarines are near Cuba. Each one carries a nuclear torpedo.' }, { t: 3.9, dur: 3.5, text: 'The US Navy does not know this.' }], ten: [0.88, 0.9] });
  
  B('set', 'ATLANTIC · 27.10.1962', 10.0, { theme: 'sub', balls: [{ id: 'SUN', x: 660, y: 560, R: 100, face: 'worried', gx: 0.2, sweat: true }, { id: 'SUN', x: 960, y: 560, R: 100, face: 'angry', gx: 0, sweat: true }, { id: 'SUN', x: 1260, y: 560, R: 100, face: 'doubting', gx: -0.2, sweat: true }], props: { lamp: 0, gauge: 0.2 }, lampPulse: true,
    sp: [['SUN', 'Something keeps banging on the hull.', 'ohno', 0], ['SUN', 'Maybe it is war. Maybe it is rude.', 'insane', 1], ['SUN', 'Let us not decide in a hurry.', 'doubting', 2]], evs: [[1.2, { type: 'lamp' }], [3.2, { type: 'lamp' }], [5.2, { type: 'lamp' }], [7.2, { type: 'lamp' }]],
    c: 'According to people aboard, the officers argued about firing a nuclear torpedo.', ten: [0.9, 0.96] });
  DUEL('fo6', 'ATLANTIC · 27.10.1962', { bg: 'deep', A: { id: 'USA', kind: 'destroyer', plate: 'US NAVY · UNITED STATES', dx: 10, acc: [120, 126, 136] }, B: { id: 'SUN', kind: 'sub', plate: 'SUBMARINE B-59 · USSR', dx: 5, acc: [196, 24, 40] },
    sp: [['USA', 'Please come up for a chat.', 'neutral'], ['SUN', 'Please go away.', 'pissed']], pre: 'The Navy signals the submarine with small practice charges. Both sides roll.', post: 'The submarine surfaces. No torpedo is fired.', stamp: 'SURFACED', exit: 'rise', stampX: 740, stampY: 580, lay: { ay: 330, by: 640, ap: 392, bp: 706 }, evs: [[0.5, { type: 'lamp' }], [1.5, { type: 'lamp' }]], ten: [0.96, 0.8, 0.98] });

  // ======================================================================== ACT 5 · THE LAST MOVE (27 evening - 28 October)
  B('set', 'WASHINGTON · 27.10.1962', 9.2, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'doubting', gx: 0, gy: 0.2 }], cards: [{ text: 'LETTER 1', col: [236, 196, 70], t0: 0.3 }, { text: 'LETTER 2', col: [210, 64, 52], t0: 0.45, out: 4.4 }], clock: [7, 40, 10],
    sp: [['USA', 'Answer the first one.', 'neutral'], ['USA', 'Politely ignore the second.', 'mildhappy']], act: act(5, 'THE LAST MOVE', 0.3, 4.0), c: '27 October. The reply accepts the first offer and does not mention the second.', ten: [0.8, 0.7] });
  B('map', 'WASHINGTON TO MOSCOW · 27.10.1962', 6.4, { cam: [-20, 48, 3.2], full: ['USA', 'RUS'], labels: [{ text: 'ATLANTIC OCEAN', lon: -38, lat: 40, size: 30, sp: 12 }],
    mv: [{ kind: 'envelope', path: [WASH, [-45, 47], [-5, 53], MOSC], t0: 0.4, d: 4.6, s: 1.3 }, { kind: 'envelope', path: [WASH, [-45, 47], [-5, 53], MOSC], t0: 1.4, d: 4.6, s: 0.8 }], marks: [{ id: 'USA', lon: WASH[0], lat: WASH[1], R: 36, t0: 0.2 }, { id: 'SUN', lon: MOSC[0], lat: MOSC[1], R: 36, t0: 0.2 }],
    c: '27 October, evening. The reply goes to Moscow. A private message follows.', ten: [0.7, 0.62] });
  B('set', 'WASHINGTON · 27.10.1962 · NIGHT', 7.0, { theme: 'cabinet', balls: [{ id: 'USA', x: 700, y: 548, R: 104, face: 'neutral', gx: 0.4 }, { id: 'SUN', x: 1220, y: 548, R: 104, face: 'neutral', gx: -0.4 }], cards: [], clock: [8, 5, 5], dark: 0.4,
    sp: [['USA', '…', 'neutral', 0, 1.0], ['SUN', '…', 'doubting', 1, 3.0], ['USA', '…', 'intrigued', 0, 5.0]], c: 'That night, a private meeting takes place.', ten: [0.62, 0.58] });
  B('set', 'MOSCOW · 28.10.1962', 7.6, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'worried', gx: 0, gy: 0.2, prop: 'phone', side: -1 }], props: { ring: true }, ring: [0.3, 1.7],
    sp: [['SUN', 'Report: an invasion may be close.', 'worried'], ['SUN', 'No more letters. Use the radio.', 'neutral']], c: '28 October. Moscow hears that an American attack on Cuba may be near. It will reply by radio, which is faster than letters.', ten: [0.5, 0.44] });
  
  B('set', 'MOSCOW · 28.10.1962', 7.0, { theme: 'kremlin', balls: [{ id: 'SUN', x: 960, y: 548, R: 108, face: 'mildhappy', gx: 0, prop: 'headset' }], props: { onair: true, mic: true }, sp: [['SUN', 'Good news: the missiles are going home.', 'mildhappy'], ['SUN', 'Please clap quietly.', 'closed']], c: '28 October. Moscow radio announces that the missiles will be removed.', ten: [0.5, 0.3] });
  B('set', 'WASHINGTON · 28.10.1962', 6.4, { theme: 'cabinet', balls: [{ id: 'USA', x: 960, y: 548, R: 108, face: 'closed', gx: 0, gy: 0.1 }], cards: [], clock: [9, 30, 0], sp: [['USA', 'Phew. Everyone may exhale.', 'happy'], ['USA', 'Nobody say anything dramatic.', 'closed']], c: 'The President welcomes the decision.', ten: [0.3, 0.2] });
  B('crowd', 'WORLD · 28.10.1962', 7.0, { crowdD: 2.4, exhale: 3.4, caps: [{ t: 0.2, dur: 3.1, text: 'The whole world has been holding its breath.' }, { t: 3.5, dur: 3.3, text: 'On 28 October it can finally breathe out.' }], ten: [0.3, 0.2] });
  
  B('map', 'CUBA · 28.10.1962', 6.4, { cam: [-80.6, 22.9, 24], full: ['CUB'], labels: [{ text: 'HAVANA', lon: -82.2, lat: 23.65, size: 22, sp: 6, land: true }],
    mv: [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5]].map(([lon, lat], i) => ({ kind: 'truck', from: [lon, lat], to: [-82.35, 23.12], t0: 1.0 + i * 0.35, d: 3.6, s: 1.0 })), dots: [[-83.05, 22.72], [-80.07, 22.81], [-82.7, 22.9], [-79.5, 22.5]].map(([lon, lat], i) => ({ lon, lat, t0: -3, r: 10, col: [120, 120, 120], off: 0.9 + i * 0.35 })),
    caps: [{ t: 0.2, dur: 2.6, text: 'Work on the missile sites stops.' }, { t: 3.0, dur: 3.2, text: 'Crews begin packing up the missiles.' }], ten: [0.2, 0.16] });
  // ======================================================================== after 28 October
  B('set', 'HAVANA · 28.10.1962', 7.2, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'areyou', gx: 0.3, prop: 'headset' }], props: { beam: 0 }, beamSpin: 0.6, sp: [['CUB', 'Wait. Did anyone ask us?', 'areyou'], ['CUB', 'Hello? Anyone?', 'sadconf']],
    c: 'The deal is made between Washington and Moscow. Cuba is left out.', ten: [0.2, 0.2] });
  B('set', 'HAVANA · 28.10.1962', 7.0, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'passiveangry', gx: 0.3, prop: 'headset' }], props: { beam: 0 }, beamSpin: 0.8,
    sp: [['CUB', 'Five demands. Please write them down.', 'angry'], ['CUB', 'The embargo goes. So does the base.', 'passiveangry']], c: 'On 28 October Cuba lists five demands, including an end to the US trade embargo and the return of Guantanamo Bay.', ten: [0.2, 0.2] });
  B('map', 'NEW YORK TO HAVANA · 30.10.1962', 7.4, { cam: [-78, 31, 8], full: ['USA', 'CUB'], labels: [{ text: 'NEW YORK', lon: -74.0, lat: 42.2, size: 22, sp: 6, land: true }, { text: 'HAVANA', lon: -82.4, lat: 22.2, size: 22, sp: 6, land: true }],
    mv: [{ kind: 'jet', from: [-74.0, 40.7], to: [-82.2, 23.2], t0: 0.5, d: 5.2, s: 0.8, col: [236, 238, 242] }], marks: [{ id: 'USA', lon: -69.6, lat: 33.4, R: 30, t0: 2.0, face: 'neutral' }], sp: [['USA', 'We will stop searching ships. For two days.', 'neutral', 0, 2.6]],
    caps: [{ t: 0.2, dur: 3.6, text: '30 October. The UN Secretary-General flies to Havana for talks.' }, { t: 4.0, dur: 3.2, text: 'The US pauses its ship searches during his visit.' }], ten: [0.2, 0.18] });
  B('set', 'HAVANA · 31.10.1962', 6.8, { theme: 'havana', balls: [{ id: 'CUB', x: 640, y: 548, R: 108, face: 'bruh', gx: 0.3, prop: 'headset' }], props: {},
    sp: [['CUB', 'Inspectors? On our island? No thank you.', 'bruh']], c: 'Cuba refuses to let UN inspectors check the missile sites.', ten: [0.18, 0.16] });
  B('set', 'WASHINGTON · 02.11.1962', 8.0, { theme: 'tv', balls: [{ id: 'CAN', x: 330, y: 548, R: 84, face: 'neutral', gx: 0.7 }, { id: 'JPN', x: 570, y: 548, R: 84, face: 'neutral', gx: 0.7 }, { id: 'KEN', x: 810, y: 548, R: 84, face: 'neutral', gx: 0.7 }], props: { tv: { id: 'USA', face: 'mildhappy' } },
    sp: [['USA', 'The missile bases are being taken apart.', 'mildhappy', 'tv'], ['CAN', 'Finally. I can unclench.', 'happy', 0], ['JPN', 'Quietly very relieved.', 'closed', 1], ['KEN', 'Snacks for everybody.', 'laughing', 2]], c: '2 November. The President tells the nation that the missile bases in Cuba are being dismantled.', ten: [0.16, 0.14] });
  
  B('map', 'CUBA · NOVEMBER 1962', 8.8, { cam: [-76, 25, 11], full: ['CUB', 'USA'], labels: [{ text: 'ATLANTIC OCEAN', lon: -68, lat: 30, size: 26, sp: 10 }],
    mv: [{ kind: 'freighter', path: [[-82.6, 23.3], [-79, 25.2], [-72, 27.4], [-62, 30]], t0: 0.4, d: 6.6, s: 0.1, stripes: 'SUN', accent: [196, 24, 40] }, { kind: 'destroyer', path: [[-82.4, 24.1], [-79, 25.9], [-72, 28.1], [-62, 30.7]], t0: 0.7, d: 6.6, s: 0.1, stripes: 'USA', accent: [120, 126, 136] }],
    caps: [{ t: 0.2, dur: 4.1, text: 'In November, Soviet ships carry the missiles home. US ships check from alongside.' }, { t: 4.5, dur: 4.1, text: 'The quarantine stays until the Soviets also agree to remove their IL-28 bombers.' }], ten: [0.16, 0.14] });
  B('map', 'ATLANTIC · 20.11.1962', 7.8, { cam: [-69.5, 23, 12], full: ['USA', 'CUB'], pens: [{ pts: ARC, t0: -9, d: 1, col: [255, 120, 96], glow: [200, 60, 50], w: 6, seed: 3, ball: null, fade: [1.0, 3.0] }],
    mv: [0.14, 0.32, 0.5, 0.68, 0.86].map((f, i) => { const [lon, lat] = arcAtTheta(-6 + f * 98); return { kind: 'destroyer', path: [[lon - 0.1, lat], [lon - 0.1, lat], [lon - 8, lat + 3]], t0: 2.4 + i * 0.2, d: 4.4, s: 0.12, stripes: 'USA', accent: [120, 126, 136] }; }),
    marks: [{ id: 'USA', lon: -66, lat: 27, R: 38, t0: 1.0, face: 'happy' }], c: ['On 20 November, Moscow agrees to withdraw its IL-28 bombers within thirty days.', 'Then the United States ends the quarantine.'], ten: [0.14, 0.1] });
  B('map', 'GUANTANAMO BAY · DECEMBER 1962', 6.8, { cam: [-74.6, 21.0, 36], full: ['CUB'], labels: [{ text: 'GUANTANAMO BAY', lon: -75.15, lat: 19.45, size: 20, sp: 6 }], dots: [{ lon: -75.15, lat: 19.9, t0: 0.2, r: 9, col: [120, 176, 255] }],
    mv: [0, 1].map((i) => ({ kind: 'freighter', path: [[-71.8, 24.0 + i * 0.5], [-74.3, 21.4 + i * 0.3], [-75.1, 19.85]], t0: 0.5 + i * 0.6, d: 4.4, s: 0.2, stripes: 'USA', accent: [120, 126, 136] })),
    marks: [{ id: 'USA', lon: -73.4, lat: 19.2, R: 34, t0: 3.0, face: 'happy' }], sp: [['USA', 'Welcome home. Nothing exploded.', 'happy', 0, 3.6]], c: 'In December, the families return to Guantanamo Bay.', ten: [0.1, 0.08] });
  
  B('map', 'TURKEY AND ITALY · APRIL 1963', 8.6, { cam: [22, 40, 10], full: ['TUR', 'ITA'], labels: [{ text: 'MEDITERRANEAN SEA', lon: 20, lat: 35.2, size: 24, sp: 8 }],
    mv: [{ kind: 'missile', from: [27.1, 38.4], to: [27.1, 38.4], t0: 0, d: 1, s: 0.8, ang: -1.5708, fadeAt: 3.0 }, { kind: 'missile', from: [16.9, 40.8], to: [16.9, 40.8], t0: 0, d: 1, s: 0.8, ang: -1.5708, fadeAt: 3.4 }],
    marks: [{ id: 'TUR', lon: 31.6, lat: 39.4, R: 38, t0: 0.4, label: 'TURKEY' }, { id: 'ITA', lon: 12.2, lat: 42.6, R: 34, t0: 0.4, label: 'ITALY' }], sp: [['TUR', 'Quietly, please. Very quietly.', 'doubting', 0, 1.0]],
    caps: [{ t: 0.2, dur: 4.2, text: 'The other half of the deal was kept secret.' }, { t: 4.5, dur: 4.0, text: 'By the end of April 1963, the Jupiter missiles had left Italy and Turkey.' }], ten: [0.1, 0.08] });
  B('map', 'WASHINGTON AND MOSCOW · JUNE 1963', 9.0, { cam: [-20, 48, 3.2], full: ['USA', 'RUS'], labels: [{ text: 'ATLANTIC OCEAN', lon: -38, lat: 40, size: 30, sp: 12 }],
    pens: [{ pts: [WASH, [-45, 47], [-5, 53], MOSC], t0: 0.4, d: 2.4, col: [255, 214, 120], glow: [200, 140, 50], w: 6, seed: 6, ball: null }],
    mv: [0, 1, 2, 3].map((i) => ({ kind: 'envelope', path: i % 2 ? [MOSC, [-5, 53], [-45, 47], WASH] : [WASH, [-45, 47], [-5, 53], MOSC], t0: 3.6 + i * 0.7, d: 1.1, s: 1.0 })),
    marks: [{ id: 'USA', lon: WASH[0], lat: WASH[1], R: 36, t0: 0.2 }, { id: 'SUN', lon: MOSC[0], lat: MOSC[1], R: 36, t0: 0.2 }],
    caps: [{ t: 0.2, dur: 3.2, text: 'June 1963. The United States and the Soviet Union agree to set up a direct line between their leaders.' }, { t: 3.6, dur: 5.1, text: 'Messages that once took hours now take minutes.' }], ten: [0.08, 0.06] });
  
  B('end', 'WORLD · 1962', 20.0, { cam: [-30, 28, 3.0], full: 'ALL', pens: [], labels: [], endAt: { endA: [0.4, 3.6], subA: 4.2 }, noCaption: true, ten: [0.08, 0.05] });

  tens(T, 0.05);
  // ---- fill in the reel: real moments of the film (the scene is drawn live from that time on), each shown BEFORE it resolves
  { const reel = beats[0], pick = [];
    const nth = (arr, n) => arr[Math.min(n, arr.length - 1)];
    const sea = beats.filter((x) => x.type === 'duel' && x.bg === 'sea'), lab = beats.find((x) => x.type === 'set' && x.theme === 'lab' && (x.speech || []).some((s) => s.face === 'shocked'));
    const sky = beats.find((x) => x.type === 'duel' && x.bg === 'sky'), sub = beats.find((x) => x.type === 'set' && x.theme === 'sub' && (x.speech || []).some((s) => s.face === 'insane'));
    const cub = beats.find((x) => x.type === 'set' && x.theme === 'havana' && (x.speech || []).some((s) => s.id === 'CUB' && s.face === 'snapping')), crowd = beats.find((x) => x.type === 'crowd' && x.exhale == null);
    const live = (b) => b.t0 + (b.est || 0), face = (b, f) => (b.speech || []).find((s) => s.face === f);
    pick.push({ src: live(nth(sea, 1)) + nth(sea, 1).tl.rA + 0.3, zoom: 'in' });                // the destroyer and the tanker, dice in the air
    if (lab) pick.push({ src: live(lab) + face(lab, 'shocked').t + 0.12, zoom: 'in' });         // the analyst who sees the photographs
    if (sky) pick.push({ src: live(sky) + 0.7, zoom: 'out' });                                   // the U-2 and the missile site, before the dice
    if (sub) pick.push({ src: live(sub) + face(sub, 'insane').t + 0.2, zoom: 'in' });            // the submarine captain
    if (cub) pick.push({ src: live(cub) + face(cub, 'snapping').t + 0.25, zoom: 'in' });           // Havana
    if (crowd) pick.push({ src: crowd.t0 + 1.6, zoom: 'out' });                                 // the world watches
    pick.push({ src: live(nth(sea, 0)) + 0.5, zoom: 'in', title: true });                       // the first standoff: the title lands on this
    reel.shots = pick.map((x, i) => ({ at: reel.shotAt[Math.min(i, reel.shotAt.length - 1)], src: q(x.src), zoom: x.zoom, title: !!x.title }));
    if (reel.shots.length !== 7) throw new Error('reel: expected 7 shots, got ' + reel.shots.length); }
  return { seed, duration: q(T), beats, events, tension, tally, acts, report };
}
