// PATIENT ZERO · PART 1 · THE FIRST BITE: the script. Every duel comes from the honest sim (zombie-story.mjs, seed 80); the scenes between them are the story.
// part1(K) is called by buildZombieFilm with its helpers (B, DUEL, add, ev ...). Time is quantised to 30 fps by those helpers.
import { runStory, CFGS } from './zombie-story.mjs';
export const STORY = { seed: 80, cfg: 1, days: 13 };

const TAU = Math.PI * 2;
// ---- Natural Earth 1 (as web/map.js) so the cameras can be fitted to a set of countries
const ne1 = (lam, phi) => { const p2 = phi * phi, p4 = p2 * p2; return [lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; };
const SHORT = { GBR: 'UK', ATG: 'ANTIGUA', CAF: 'C. AFRICAN REP.', DOM: 'DOMINICAN REP.', GNQ: 'EQ. GUINEA', MHL: 'MARSHALL IS.', KNA: 'ST KITTS', TTO: 'TRINIDAD', SLB: 'SOLOMON IS.', PNG: 'PAPUA N.G.', MKD: 'N. MACEDONIA', VCT: 'ST VINCENT', LCA: 'ST LUCIA', STP: 'SAO TOME', COD: 'DR CONGO', COG: 'CONGO', FSM: 'MICRONESIA', BIH: 'BOSNIA' };

export function part1(K) {
  const { world, B, DUEL, ev, add, q, tens, tick, beats, events, acts, report, arc, speak, getT } = K;
  const BY = Object.fromEntries(world.countries.map((c) => [c.id, c]));
  const NM = (id) => SHORT[id] || BY[id].name.toUpperCase();
  // names as running text: 'the UK', 'the United States', 'South Korea' (NM stays upper case for plates and pills)
  const THE = new Set(['USA', 'GBR', 'ARE', 'NLD', 'PHL', 'BHS', 'GMB', 'CAF', 'DOM', 'COG', 'COD', 'MHL', 'SLB', 'SYC', 'COM']);
  const bare = (id) => (id === 'GBR' ? 'UK' : BY[id].name), say = (id) => (THE.has(id) ? 'the ' : '') + bare(id), Say = (id) => (THE.has(id) ? 'The ' : '') + bare(id);
  const pr = world.projection, proj = (lon, lat) => { const [x, y] = ne1(lon * Math.PI / 180, lat * Math.PI / 180); return [pr.tx + pr.scale * x, pr.ty - pr.scale * y]; };
  const unproj = (x, y) => { let lon = (x - pr.tx) / pr.scale / 0.8, lat = -(y - pr.ty) / pr.scale; for (let i = 0; i < 40; i++) { const [px, py] = proj(lon, lat), e = 1e-3, [qx, qy] = proj(lon + e, lat), [rx, ry] = proj(lon, lat + e), a = (qx - px) / e, b = (rx - px) / e, c = (qy - py) / e, d = (ry - py) / e, det = a * d - b * c, dx = x - px, dy = y - py; lon += (d * dx - b * dy) / det; lat += (-c * dx + a * dy) / det; } return [lon, lat]; };
  // a camera [lon, lat, z] that frames the given lon/lat points inside a box of w x h screen pixels whose centre sits at screen x = cxs (so the pills can have the right-hand side)
  const fit = (pts, { w = 1000, h = 620, cxs = 640, cys = 480, zmin = 1.15, zmax = 14, pad = 70 } = {}) => {
    const P = pts.map(([lo, la]) => proj(lo, la)), x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
    const bw = Math.max(x1 - x0, 28), bh = Math.max(y1 - y0, 28), z = Math.max(zmin, Math.min(zmax, Math.min((w - pad) / bw, (h - pad) / bh))), cx = (x0 + x1) / 2 + (960 - cxs) / z, cy = (y0 + y1) / 2 + (465 - cys) / z, [lo, la] = unproj(cx, cy);
    return [+lo.toFixed(3), +la.toFixed(3), +z.toFixed(3)];
  };
  const CEN = (id) => BY[id].c;
  const WORLD = fit([[-170, 74], [180, -52]], { w: 1070, h: 880, cxs: 560, cys: 476, zmin: 0.7, zmax: 3, pad: 0 });

  // ---- the honest outbreak (seed 80)
  const run = runStory(world, STORY.seed, CFGS[STORY.cfg], STORY.days); if (!run) throw new Error('story run failed');
  const F = {}; for (const d of run.days) for (const x of d.duels) if (x.story) F[x.key] = { ...x, dayN: d.day };
  const FEAT = new Set();
  for (const [def, day] of [['RUS', 4], ['MYS', 5], ['RUS', 7], ['KOR', 7], ['AUS', 8], ['NOR', 9], ['ZAF', 9], ['MEX', 10], ['AZE', 10], ['FRA', 11], ['ITA', 11], ['ESP', 11], ['IND', 12], ['DEU', 12], ['BEL', 13]]) {
    const x = run.days[day - 1].duels.find((d) => d.def === def && !d.story && !FEAT.has(d)); if (!x) throw new Error('no duel to feature: ' + def + day); FEAT.add(x); F['x' + def + day] = { ...x, dayN: day, key: 'x' + def + day };
  }
  const DAY = (n) => run.days[n - 1].duels.filter((x) => !x.story && !FEAT.has(x));
  report.story = { seed: STORY.seed, cfg: CFGS[STORY.cfg], curve: run.days.map((d) => d.infected), forced: Object.fromEntries(Object.entries(F).map(([k, v]) => [k, { day: v.dayN, def: v.def, att: v.att, winner: v.winner, seed: v.seed, attempts: v.attempts.map((a) => `${a.A.nat}/${a.A.total} v ${a.B.nat}/${a.B.total}`) }])) };
  const RES = (key) => ({ attempts: F[key].attempts, winner: F[key].winner, why: F[key].why });
  const infSet = new Set(['NZL']); const markInf = (...ids) => ids.forEach((i) => infSet.add(i));

  const WORDS = (n) => { const o = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], t = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']; return n < 20 ? o[n] : t[Math.floor(n / 10)] + (n % 10 ? '-' + o[n % 10] : ''); };
  const act = (n, title, t = 0.3, dur = 4.0) => { acts.push({ n, title, beat: beats.length }); return { n, title, t, dur }; };
  const MAP = (tag, d, o = {}) => B('map', tag, d, { dim: 0.7, sea: [[10, 30, 34], [5, 20, 26]], inf0: [...infSet], ...o });
  // a scene with balls and lines. auto layout for 1..4 balls unless x is given
  const LAY = { 1: [[640, 108]], 2: [[560, 104], [1140, 104]], 3: [[380, 92], [860, 92], [1340, 92]], 4: [[300, 84], [700, 84], [1100, 84], [1500, 84]] };
  const SET = (theme, tag, d, balls, sp, o = {}) => B('set', tag, d, { theme, ...(theme === 'radio' || theme === 'terminal' ? { fdy: -110 } : {}), props: {}, mood: o.mood, balls: balls.map((b, i) => { const [x, R] = (LAY[balls.length] || [])[i] || [400 + i * 300, 90]; return { x, y: 548, R, face: 'neutral', gx: i < balls.length / 2 ? 0.3 : -0.3, ...b }; }), sp, ...o });
  // ---- the montage engine: one map beat per few duels; each duel is a ball on its country, a pill with the REAL rolls, and (if it fell) a green wash
  const rollTxt = (a, side, chips) => { const n = a[side].nat, c = chips.reduce((s, x) => s + x.v, 0); return c ? `${n}+${c}=${a[side].total}` : `${n}`; };
  const GREEN = [110, 255, 120], BLUE = [120, 200, 255];
  // ---- no two balls or labels may touch: a stable layout for the whole beat (the other balls, the pills and the HUD are obstacles). Each mark may move (dx, dy; a leader line then joins it to its country)
  // and put its label below / above / right / left (ls). Deterministic annealing, so the layout never changes between renders.
  const LAYOUT_LOG = []; report.layout = LAYOUT_LOG;
  function layoutMarks(marks, pills, cam, tag) {
    const zl = cam[2] * 1.022, [cx0, cy0] = proj(cam[0], cam[1]), S2 = (lon, lat) => { const [px, py] = proj(lon, lat); return [960 + (px - cx0) * zl, 465 + (py - cy0) * zl]; };
    const els = marks.map((m) => { const [x, y] = S2(m.lon, m.lat), w = 15.5 * m.label.length + 10; return { m, x0: x, y0: y, dx: 0, dy: 0, ls: 0, R: m.R, w }; });
    const boxes = (e, ls = e.ls, dx = e.dx, dy = e.dy) => { const x = e.x0 + dx, y = e.y0 + dy, R = e.R, w = e.w;
      const lab = ls === 0 ? [x - w / 2, y + R + 9, w, 30] : ls === 1 ? [x - w / 2, y - R - 39, w, 30] : ls === 2 ? [x + R + 6, y - 15, w, 30] : [x - R - 6 - w, y - 15, w, 30];
      return [[x - R - 3, y - R - 3, 2 * R + 6, 2 * R + 6], lab]; };
    const fixed = [[10, 6, 240, 60], [1470, 14, 430, 136], [0, 925, 1920, 60], [0, -60, 1920, 66], [-60, 0, 66, 930], [1914, 0, 66, 930]];
    for (const p of pills) { const w = 15.6 * p.text.length * ((p.size || 24) / 24) + 48; fixed.push([p.right - w - 6, p.y - 30, w + 12, 60]); }
    const ov = (a, b, m) => { const ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) + m, oy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) + m; return ox > 0 && oy > 0 ? ox * oy : 0; };
    const ovCost = (i, ls, dx, dy, m) => { const e = els[i], bi = boxes(e, ls, dx, dy); let c = 0;
      for (let j = 0; j < els.length; j++) if (j !== i) for (const a of bi) for (const b of boxes(els[j])) c += ov(a, b, m);
      for (const a of bi) for (const f of fixed) c += 3 * ov(a, f, m);
      return c; };
    // only marks that touch something move: each tries the nearest free spot (a ring search, label on any side) and keeps the cheapest
    for (let sweep = 0; sweep < 40; sweep++) {
      const hot = els.map((e, i) => i).filter((i) => ovCost(i, els[i].ls, els[i].dx, els[i].dy, 5) > 0); if (!hot.length) break;
      for (const i of hot) { const e = els[i]; if (ovCost(i, e.ls, e.dx, e.dy, 5) <= 0) continue;
        let best = null;
        for (let r = 0; r <= 240; r += 8) for (let k = 0; k < (r ? 24 : 1); k++) { const ang = (k / 24) * Math.PI * 2 + (r % 16 ? 0.13 : 0), dx = Math.cos(ang) * r, dy = Math.sin(ang) * r;
          for (let ls = 0; ls < 4; ls++) { const c = ovCost(i, ls, dx, dy, 5) * (1 + sweep * 0.3) + 0.25 * r + (ls ? 8 : 0); if (!best || c < best.c - 1e-9) best = { c, dx, dy, ls }; } }
        e.dx = best.dx; e.dy = best.dy; e.ls = best.ls; }
    }
    let bad = 0;
    for (let i = 0; i < els.length; i++) { for (let j = i + 1; j < els.length; j++) for (const a of boxes(els[i])) for (const b of boxes(els[j])) if (ov(a, b, 0)) { bad++; if (process.env.LAYDBG) console.log(tag, 'PAIR', els[i].m.id, els[j].m.id); } for (const a of boxes(els[i])) for (const f of fixed) if (ov(a, f, 0)) { bad++; if (process.env.LAYDBG) console.log(tag, 'FIXED', els[i].m.id, Math.round(els[i].x0), Math.round(els[i].y0)); } }
    for (const e of els) { if (Math.hypot(e.dx, e.dy) > 4) { e.m.dx = Math.round(e.dx); e.m.dy = Math.round(e.dy); } if (e.ls) e.m.ls = e.ls; }
    LAYOUT_LOG.push({ tag, marks: els.length, moved: els.filter((e) => Math.hypot(e.dx, e.dy) > 4 || e.ls).length, residual: bad });
  }
  function montageBeat(day, grp, o = {}) {
    const t0 = 0.85, gap = 1.6, n = grp.length, ids = [...new Set(grp.flatMap((d) => [d.def, d.att]))], pts = ids.map(CEN);
    const spread = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
    const cam = spread > 140 || o.world ? WORLD : fit(pts, { zmax: 7 });
    const z = cam[2], R = Math.max(16, Math.min(30, 13 + z * 1.6));
    const pills = [], marks = [], inf = [], rings = [], mv = [], evs = [], newly = [];
    let jets = 0;
    grp.forEach((d, i) => {
      const a = d.attempts[d.attempts.length - 1], t = t0 + i * gap, fell = d.winner === 'B', nat = d.why === 'nat20' ? '  NAT 20' : d.why === 'nat1' ? '  NAT 1' : '';
      const re = d.attempts.length > 1 ? '  (RE-ROLL)' : '';
      pills.push({ text: `${NM(d.def)} ${rollTxt(a, 'A', d.chipsA)} vs ${NM(d.att)} ${rollTxt(a, 'B', d.chipsB)} → ${fell ? 'INFECTED' : 'HELD'}${nat.trim() ? ' ' + nat.trim() : ''}${re.trim() ? ' ' + re.trim() : ''}`, x: 1500, right: 1890, y: 205 + i * 62, t0: t, size: 24, col: fell ? GREEN : BLUE });
      const c = CEN(d.def); marks.push({ id: d.def, lon: c[0], lat: c[1], R, t0: t, face: fell ? 'worried' : 'mildhappy', label: NM(d.def), z0: fell ? 0.62 : undefined });
      rings.push({ lon: c[0], lat: c[1], t0: t + 0.55, d: 0.8, r1: 46 + R, col: fell ? GREEN : BLUE, w: 5, n: 1 });
      if (d.kind === 'air' && jets < 4) { jets++; const p = arc(CEN(d.att), c, 0.14, 22); mv.push({ kind: 'jet', path: p, t0: t - 0.25, d: 0.85, s: 0.55, col: [236, 240, 236] }); }
      if (fell) { inf.push({ id: d.def, t0: t + 0.62, d: 0.7 }); evs.push([t + 0.62, { type: 'infect' }]); newly.push(d.def); }
    });
    layoutMarks(marks, pills, cam, o.tag || 'WORLD');
    const dur = t0 + n * gap + 1.2;
    const b = MAP(o.tag || 'WORLD', dur, { cam, full: ids, dim: 0.5, labels: [], pills, marks, rings, mv, inf, evs, c: o.c, ten: o.ten, act: o.act, noWhoosh: o.noWhoosh });
    grp.forEach((d, i) => tick(b.t0 + (b.est || 0) + t0 + i * gap + 0.65, d.winner === 'B'));
    newly.forEach((id) => infSet.add(id)); return b;
  }
  // a whole day's non-story duels in region groups of at most 7
  const GROUPS = {};
  const groupsOf = (day, per = 7) => {
    if (GROUPS[day]) return GROUPS[day];
    const list = DAY(day).slice(); list.sort((a, b) => BY[a.def].cont.localeCompare(BY[b.def].cont) || CEN(a.def)[0] - CEN(b.def)[0]);
    const groups = []; for (let i = 0; i < list.length;) { let k = Math.min(per, list.length - i); if (list.length - i - k > 0 && list.length - i - k < 3) k = list.length - i; groups.push(list.slice(i, i + k)); i += k; }
    return (GROUPS[day] = groups);
  };
  // one day's non-story duels, in region groups; only: which groups to build now (so a story scene can sit between them)
  function MONT(day, caps, o = {}) {
    const groups = groupsOf(day, o.per ?? 7), want = o.only || groups.map((_, i) => i);
    for (const gi of want) {
      const g = groups[gi]; if (!g) continue;
      const conts = [...new Set(g.map((d) => BY[d.def].cont))], tagc = conts.length > 2 ? 'WORLD' : conts.map((c) => c.toUpperCase().replace('NORTH AMERICA', 'N. AMERICA').replace('SOUTH AMERICA', 'S. AMERICA')).join(' / ');
      montageBeat(day, g, { tag: `${tagc} · DAY ${day}`, c: caps[gi] ?? caps[caps.length - 1], act: gi === want[0] ? o.act : undefined, ten: o.ten, world: conts.length > 2 });
    }
  }
  // ---- a stand-off duel built from the sim's real rolls
  const stand = (id, plate, x, o = {}) => ({ id, kind: 'stand', plate, x, ...o });
  const TL1 = { rA: 1.55, rB: 1.95, spin: 1.0, win: 3.55, exit: 4.2 };
  const TL2 = { rA: 1.7, rB: 2.1, spin: 1.0, spin2: 1.5, tie: 3.45, rA2: 4.05, rB2: 4.2, win: 6.15, exit: 6.8 };
  const LAYD = { ay: 650, by: 650, ap: 704, bp: 704, dA: [540, 768], dB: [1380, 768] };
  const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], pts = (n) => (n === 1 ? 'one point' : `${NUMW[n] || n} points`);
  function FD(key, tag, o) {
    const f = F[key], two = f.attempts.length > 1, att = f.att, def = f.def, last = f.attempts[f.attempts.length - 1], diff = Math.abs(last.A.total - last.B.total), fell = f.winner === 'B', N = NM(def), W = NM(att), sD = say(def), SD = Say(def), sA = say(att), SA = Say(att), bD = bare(def);
    const pre = o.pre ?? (f.kind === 'air' ? `A flight from ${sA} lands in ${sD}.` : f.kind === 'sea' ? `${SA}, infected, crosses the sea to ${sD}.` : `${SA}, infected, reaches the ${bD} border.`);
    const post = o.post ?? (fell ? (f.why === 'nat20' ? `Natural 20. ${SD} falls.` : f.why === 'nat1' ? `${SD} rolls a natural 1 and falls.` : `${SD} falls, by ${pts(diff)}.`) : (f.why === 'nat1' ? `The attacker rolls a natural 1. ${SD} holds.` : f.why === 'nat20' ? `Natural 20. ${SD} holds.` : `${SD} holds, by ${pts(diff)}.`));
    if (fell) markInf(def);
    return DUEL(key, tag, { result: RES(key), seed: f.seed, chipsA: f.chipsA, chipsB: f.chipsB, est: o.est ?? 0.8, bg: o.bg || 'apron', mood: 'hunt', tl: two ? TL2 : TL1, lay: LAYD, exit: 'none', stamp: fell ? 'INFECTED' : (o.stamp || 'THE LINE HOLDS'), stampFill: fell ? 'rgb(120,255,120)' : 'rgb(255,208,90)', faceL: 'sadconf',
      A: { id: def, kind: 'stand', plate: o.plateA || `${N} · ${o.where || 'BORDER'}`, x: 540, ...(o.A || {}) }, B: { id: att, kind: 'stand', plate: `INFECTED · ${W}`, x: 1380, zombie: true, dx: 0, ...(o.B || {}) }, ...o.extra, sp: (o.sp || []).map((l) => (l[0] === '__ATT__' ? [att, ...l.slice(1)] : l)), pre, post, ten: o.ten });
  }
  const FDX = (def, day, o) => FD('x' + def + day, `${NM(def)} · DAY ${day}`, o);

  // =============================================================================================================================
  // THE REEL (about 9 s) is filled in at the very end from real moments of the film
  { const REEL = { shotLen: [1.0, 0.9, 0.9, 0.95, 0.9, 0.95], titleAt: 6.25, dur: 9.0 }, at = []; let a = 0; for (const l of REEL.shotLen) { at.push(q(a)); a += l; } at.push(q(a));
    const b = add({ type: 'reel', tag: '', noCaption: false, shots: [], shotAt: at, titleAt: REEL.titleAt, caps: [{ t: 0.35, dur: 5.5, text: 'A zombie outbreak. Real dice. Every country.', hero: true }] }, REEL.dur);
    ev(b, 0.0, { type: 'reelriser', dur: 5.6 }); at.forEach((x, i) => { if (i < at.length - 1 && i > 0) ev(b, x, { type: 'cut', n: i }); }); ev(b, 0.0, { type: 'cut', n: 0 }); ev(b, at[at.length - 1], { type: 'cut', n: 7 }); ev(b, REEL.titleAt, { type: 'titlehit' });
    tens(0, 0.42); tens(5.6, 0.86); tens(REEL.titleAt, 0.78); tens(b.t1 - 0.02, 0.4); }

  // =============================================================================================================================
  // COLD OPEN (the approved preview, with the story's own Changi duel)
  tick(0, true);   // New Zealand is green from the first frame: INFECTED 1 / 195
  { const hubs = ['SGP', 'ARE', 'GBR'], arcs = hubs.map((h, i) => arc(CEN('NZL'), CEN(h), [0.1, 0.16, 0.18][i]));
    B('map', 'NEW ZEALAND · AIRSPACE', 4.0, { est: 0.0, noWhoosh: true, cam: [173, -41, 14], cam2: [66, 14, 1.35], camHold: 1.0, dim: 0.82, full: ['NZL', 'SGP', 'ARE', 'GBR'], sea: [[10, 30, 34], [5, 20, 26]], inf: [{ id: 'NZL', t0: 0.15, d: 1.0 }],
      pens: arcs.map((p, i) => ({ pts: p, t0: 0.9 + i * 0.28, d: 2.1, col: [150, 255, 120], glow: [40, 150, 60], w: 4, seed: 3 + i, ball: null })), mv: arcs.map((p, i) => ({ kind: 'jet', path: p, t0: 0.9 + i * 0.28, d: 2.1, s: 0.62, col: [236, 240, 236] })),
      rings: [{ lon: CEN('NZL')[0], lat: CEN('NZL')[1], t0: 0.2, d: 1.4, r1: 260, col: [110, 255, 110], w: 6, n: 2, gap: 0.7 }].concat(hubs.map((h, i) => ({ lon: CEN(h)[0], lat: CEN(h)[1], t0: 0.9 + i * 0.28 + 2.1, d: 0.8, r1: 70, col: [255, 196, 80], w: 5, n: 1 }))),
      caps: [{ t: 0.1, dur: 3.7, text: 'One tin. One bite. Every country.', hero: true }], ten: [0.5, 0.74], evs: [[0.15, { type: 'infect' }]] }); }
  B('set', 'CAPE ADARE · ANTARCTICA', 4.6, { est: 0.7, theme: 'hut', mood: 'hush', balls: [{ id: 'GBR', x: 560, y: 548, R: 104, face: 'neutral', gx: 0.3 }, { id: 'NZL', x: 1140, y: 548, R: 104, face: 'neutral', gx: -0.3, z0: 3.75 }], props: {}, tinT: [2.0, 2.7], glowT: 2.5,
    sp: [['GBR', 'Best before nineteen twelve. Probably fine.', 'doubting', 0, 0.3], ['NZL', 'It is glowing, though.', 'worried', 1, 2.45]],
    caps: [{ t: 0.1, dur: 2.2, text: 'It began with a very old tin.' }, { t: 2.45, dur: 2.0, text: 'Nobody checked the label.' }], ten: [0.2, 0.52], evs: [[2.0, { type: 'tinopen' }], [3.75, { type: 'infect' }]] });
  FD('changi', 'SINGAPORE · CHANGI', { where: 'CHECKPOINT', plateA: 'SINGAPORE · CHECKPOINT', A: { kind: 'jeep', acc: [200, 40, 50] }, est: 0.7,
    sp: [['SGP', 'Temperature check, please.', 'neutral'], ['NZL', 'Hrrnn.', 'neutral']], pre: 'A traveller reaches the checkpoint.', post: 'Through. One more country is green.', ten: [0.55, 0.82], extra: { dur: 5.3 } });
  markInf('SGP');
  SET('hut', 'CAPE ADARE · 1911', 8.0, [{ id: 'GBR', x: 1090, R: 104, face: 'happy', gx: -0.3 }],
    [['GBR', 'I will definitely remember where I left it.', 'happy', 0], ['GBR', 'Anyway. Off we go.', 'mildhappy', 0]], { sepia: 0.85, hideGauges: true, mood: 'hush', c: ['In 1911 an expedition left a tin behind.', 'Nobody ever went back for it.'], ten: [0.3, 0.3] });

  // ============================================================================================================================= ACT 1 · THE TIN (days 1 to 3)
  { const a1 = arc(CEN('NZL'), CEN('ARE'), 0.16), a2 = arc(CEN('NZL'), CEN('GBR'), 0.18);
    MAP('WORLD · DAY 1', 6.4, { cam: [60, 22, 1.45], cam2: [40, 30, 1.9], full: ['NZL', 'SGP', 'ARE', 'GBR'], dim: 0.8, act: act(1, 'THE TIN', 0.3, 4.0),
      pens: [a1, a2].map((p, i) => ({ pts: p, t0: 0.4 + i * 0.3, d: 3.4, col: [150, 255, 120], glow: [40, 150, 60], w: 4, seed: 9 + i, ball: null })), mv: [a1, a2].map((p, i) => ({ kind: 'jet', path: p, t0: 0.4 + i * 0.3, d: 3.4, s: 0.62, col: [236, 240, 236] })),
      rings: [['ARE', 3.9], ['GBR', 4.2]].map(([h, t]) => ({ lon: CEN(h)[0], lat: CEN(h)[1], t0: t, d: 0.9, r1: 80, col: [255, 196, 80], w: 5, n: 1 })), c: 'Day 1. Two more jets are still in the air.', ten: [0.3, 0.34] }); }
  SET('cafe', 'SINGAPORE · DAY 1', 6.6, [{ id: 'SGP', zombie: true }, { id: 'MYS', face: 'worried' }], [['MYS', 'Singapore, you look a little green.', 'worried', 1], ['SGP', 'Mmrrh.', 'neutral', 0], ['MYS', 'That is not a flag colour.', 'doubting', 1]], { c: 'Singapore lost its checkpoint by three points.', ten: [0.3, 0.34] });
  SET('terminal', 'LONDON · HEATHROW', 7.2, [{ id: 'GBR', face: 'worried' }, { id: 'IRL', face: 'doubting' }], [['GBR', 'About that tin. It was ours.', 'worried', 0], ['IRL', 'Very old tin. Very new problem.', 'doubting', 1], ['GBR', 'I shall inspect every passenger personally.', 'neutral', 0]], { c: 'A flight from New Zealand reaches London.', ten: [0.34, 0.4] });
  FD('heathrow', 'LONDON · HEATHROW', { where: 'HEATHROW', plateA: 'UNITED KINGDOM · HEATHROW', sp: [['GBR', 'Temperature check. Biscuit optional.', 'neutral'], ['NZL', 'Nnhh.', 'neutral']], pre: 'The same traveller lands in London.', post: 'London holds, by two points.', stamp: 'THE LINE HOLDS', ten: [0.4, 0.5] });
  SET('terminal', 'DUBAI · AIRPORT', 7.4, [{ id: 'ARE', face: 'neutral' }, { id: 'QAT', face: 'doubting' }], [['ARE', 'Our thermal cameras never miss.', 'neutral', 0], ['QAT', 'Mine miss even less.', 'doubting', 1], ['ARE', 'Please do not start a camera race.', 'worried', 0]], { c: 'The third jet reaches the busiest airport on Earth.', ten: [0.4, 0.46] });
  MAP('PERSIAN GULF · DAY 1', 10.6, { cam: [54, 25.5, 6.4], full: ['ARE', 'QAT', 'SAU', 'OMN'], noCaption: true, ten: [0.46, 0.46],
    rules: { title: 'HOW A FACE-OFF WORKS', t0: 0.6, d: 9.4, rows: [{ text: 'Both sides roll a d20.', t: 0.2 }, { text: 'Chips add to the roll.', sub: 'Example: 9 + 2 READY = 11', t: 1.8 }, { text: 'The higher total wins.', t: 3.4 }, { text: 'Equal totals: roll again.', sub: 'Example: 12 and 12', t: 4.8 }, { text: 'Natural 20 wins. Natural 1 loses.', t: 6.4 }], dice: true } });
  FD('dubai', 'DUBAI · AIRPORT', { where: 'AIRPORT', plateA: 'UAE · AIRPORT', sp: [['ARE', 'Please step into the scanner.', 'neutral'], ['NZL', 'Hrrmm.', 'neutral'], ['ARE', 'Equal totals? How rude. Again.', 'worried', null, 3.5]], pre: 'The traveller reaches Dubai.', post: 'Dubai falls. The UAE is infected.', ten: [0.46, 0.62] });
  markInf('ARE');
  // day 2: the quiet before the storm
  SET('tv', 'NEWS · DAY 2', 8.6, [{ id: 'BRA', x: 330, R: 84 }, { id: 'EGY', x: 570, R: 84 }, { id: 'IND', x: 810, R: 84 }], [['AUS', 'Breaking: two airports report a cough.', 'worried', 'tv'], ['BRA', 'Probably just the winter.', 'doubting', 0], ['EGY', 'Winter? In Singapore?', 'confused', 1], ['IND', 'Please change the channel.', 'worried', 2]], { props: { tv: { id: 'AUS', face: 'neutral' } }, c: 'On day 2 the news is calm. The airports are not.', ten: [0.4, 0.44] });
  MONT(2, ['Day 2. Quiet skies. Suspiciously quiet.']);
  SET('cafe', 'NEW ZEALAND · DAY 2', 7.4, [{ id: 'NZL', zombie: true }, { id: 'AUS', face: 'worried' }], [['AUS', 'Mate, you are very green. Are you well?', 'worried', 1], ['NZL', 'Mmnrrh.', 'neutral', 0], ['AUS', 'Fair enough. See you at the footy.', 'closed', 1]], { c: 'Patient zero is still at home. It has not had a good week.', ten: [0.34, 0.38] });
  SET('tv', 'NEWS · DAY 2', 7.0, [{ id: 'JPN', x: 420, R: 90 }, { id: 'KOR', x: 760, R: 90 }], [['JPN', 'A cough in Dubai is a cough in Tokyo.', 'worried', 0], ['KOR', 'Then we should all cough politely.', 'doubting', 1]], { props: { tv: { id: 'JPN', face: 'neutral' } }, c: 'Hub airports start counting passengers.', ten: [0.42, 0.46] });
  MONT(3, ['Day 3. Flight after flight touches down.', 'More jets. More checkpoints.']);
  SET('terminal', 'NEW YORK · JFK', 7.0, [{ id: 'USA', face: 'neutral' }, { id: 'CAN', face: 'neutral' }], [['USA', 'Passport, fingerprints, and a clean chest, please.', 'neutral', 0], ['CAN', 'Sorry, is it a long queue?', 'worried', 1]], { c: 'Day 3. A flight from Dubai lands in New York.', ten: [0.5, 0.56] });
  FD('jfk', 'NEW YORK · JFK', { where: 'JFK', plateA: 'UNITED STATES · JFK', sp: [['USA', 'Next, please. Hands out of pockets.', 'neutral'], ['ARE', 'Mmrrn.', 'neutral']], pre: 'The flight from Dubai lands in New York.', post: 'The United States is infected.', ten: [0.56, 0.9] });
  markInf('USA');

  // ---- gauges for the montage: the dread rises with the days
  const dT = (d) => [Math.min(0.95, 0.24 + 0.05 * d), Math.min(0.97, 0.27 + 0.05 * d)];
  const live = (b) => b.t0 + (b.est || 0);
  const NEVER = (...ids) => ids;

  // ============================================================================================================================= ACT 2 · THE HOPS (days 4 to 8)
  MONT(4, ['Day 4. The outbreak learns the flight map.'], { act: act(2, 'THE HOPS', 0.3, 4.0), ten: dT(4) });
  SET('tv', 'NEWS · DAY 4', 9.2, [{ id: 'MEX', x: 420, R: 90, face: 'worried' }, { id: 'CAN', x: 760, R: 90, face: 'worried' }], [['USA', 'Hhrrnn. And now, the weather.', 'neutral', 'tv'], ['MEX', 'That is not the weather.', 'worried', 0], ['CAN', 'Sorry, is the anchor green?', 'worried', 1]], { props: { tv: { id: 'USA', face: 'zombie', zombie: 1 } }, c: 'Day 4. The anchor reads on, a little greener.', ten: [0.4, 0.46] });
  FDX('RUS', 4, { where: 'COAST', bg: 'arctic', sp: [['RUS', 'No entry. We have snow.', 'neutral'], ['USA', 'Ngrrhh.', 'neutral']], pre: 'The United States, infected, tries to cross into Russia.', ten: [0.44, 0.5] });
  SET('un', 'GENEVA · DAY 5', 18.2, [{ id: 'GBR', x: 240, R: 96, face: 'worried' }, { id: 'JPN', x: 540, R: 96 }, { id: 'CHE', x: 860, R: 96 }, { id: 'DEU', x: 1180, R: 96 }, { id: 'FRA', x: 1500, R: 96 }],
    [['CHE', 'Welcome to Geneva. Please remain calm.', 'neutral', 2, 0.7], ['GBR', 'I would like to apologise in advance.', 'worried', 0, 3.4], ['JPN', 'Proposal one: everyone stays alert.', 'neutral', 1, 6.1], ['DEU', 'Proposal two: close borders near the infected.', 'doubting', 3, 9.0], ['FRA', 'Proposal three: check every airport. Politely.', 'closed', 4, 12.1], ['CHE', 'Passed. Every defender gets stronger chips.', 'mildhappy', 2, 15.0]],
    { cards: [{ text: 'ALERT', sub: '+1 EVERYWHERE', col: [90, 170, 255], t0: 5.6, flip: 6.4 }, { text: 'LOCKDOWN', sub: '+2 NEXT TO THE INFECTED', col: [236, 80, 70], t0: 8.5, flip: 9.3 }, { text: 'SCREENING', sub: '+1 FOR BUSY AIRPORTS', col: [255, 190, 60], t0: 11.6, flip: 12.4 }],
      caps: [{ t: 0.2, dur: 5.2, text: 'Day 5. The world meets to agree on a plan.' }, { t: 5.6, dur: 6.4, text: 'Alert adds 1. Lockdown adds 2. Screening adds 1.' }, { t: 12.6, dur: 5.2, text: 'These chips go on top of the dice.' }], ten: [0.42, 0.5] });
  MONT(5, ['Day 5. Borders start to close.', 'Alert levels go up in every capital.'], { ten: dT(5) });
  FDX('MYS', 5, { where: 'BORDER', bg: 'sky', sp: [['MYS', 'Neighbours, please queue properly.', 'doubting'], ['IDN', 'Ghhnnrr.', 'neutral']], ten: [0.46, 0.54] });
  FD('japan', 'TOKYO · HANEDA', { where: 'HANEDA', plateA: 'JAPAN · HANEDA', sp: [['JPN', 'Temperature check. Bowing is optional.', 'neutral'], ['ARE', 'Ghhrrh.', 'neutral']], pre: 'A flight from Dubai lands in Tokyo.', post: 'Japan holds. The airport stays green-free.', stamp: 'THE LINE HOLDS', ten: [0.5, 0.58] });
  SET('lab', 'GENEVA · DAY 6', 11.4, [{ id: 'CHE', face: 'neutral' }, { id: 'JPN', face: 'worried' }],
    [['CHE', 'Good news: the sample can be studied.', 'mildhappy', 0], ['JPN', 'And the bad news?', 'worried', 1], ['CHE', 'The samples keep trying to leave.', 'doubting', 0], ['JPN', 'Where did it start?', 'neutral', 1], ['CHE', 'A hut in Antarctica. Very cold. Very rude.', 'closed', 0]], { c: ['Day 6. Switzerland studies the outbreak.', 'The answer may be where it began.'], ten: [0.46, 0.5] });
  MAP('JAPAN → ANTARCTICA · DAY 6', 7.6, { cam: fit([[140, 35], [150, -68]], { w: 1000, h: 640, cxs: 960, zmax: 2.2 }), full: ['JPN', 'AUS', 'NZL'], dim: 0.7,
    pens: [{ pts: [[139.8, 35.4], [146, 12], [152, -22], [160, -52], [167, -68]], t0: 0.5, d: 5.6, col: [150, 222, 255], glow: [62, 142, 192], w: 4, seed: 4, ball: null }],
    mv: [{ kind: 'destroyer', path: [[139.8, 35.4], [146, 12], [152, -22], [160, -52], [167, -68]], t0: 0.5, d: 5.6, s: 0.13, stripes: 'JPN', accent: [200, 40, 50] }], marks: [{ id: 'JPN', lon: 143, lat: 38.5, R: 30, t0: 0.4, face: 'neutral' }], sp: [['JPN', 'We have an icebreaker. It likes ice.', 'neutral', 0, 2.2]],
    c: 'Japan sends its icebreaker south, towards the hut.', ten: [0.46, 0.44] });
  SET('radio', 'LUXEMBOURG · DAY 6', 11.6, [{ id: 'LUX', x: 620, R: 104, face: 'mildhappy' }, { id: 'BEL', x: 1300, R: 96, face: 'worried' }],
    [['LUX', 'Good evening, Europe. This is Luxembourg, live.', 'mildhappy', 0], ['BEL', 'We have a small announcement.', 'worried', 1], ['LUX', 'Tonight: lovely weather. Terrible news.', 'closed', 0], ['LUX', 'If a friend turns green, please step back.', 'worried', 0]], { c: ['Day 6. Radio is how Europe hears the news.', 'The signal is clear for now.'], ten: [0.5, 0.54] });
  MONT(6, ['Day 6. The first land borders are tested.'], { ten: dT(6) });
  // a three-second flash-forward: one tin, glowing, in the dark
  B('set', 'SOMEWHERE ELSE · LATER', 3.4, { est: 0.0, noWhoosh: true, theme: 'hut', mood: 'dread', dark: 0.12, balls: [{ id: 'GBR', x: 940, y: 548, R: 104, face: 'worried', gx: 0.2 }], props: { tin: 1 }, tinT: [-3, -2], glowT: -3, caps: [{ t: 0.2, dur: 2.9, text: 'Later. One tin is left.' }], hideGauges: true, ten: [0.7, 0.8], evs: [[0.0, { type: 'sting' }]] });
  FD('canada', 'CANADA · BORDER', { where: 'BORDER', bg: 'arctic', plateA: 'CANADA · BORDER', sp: [['CAN', 'Sorry, you cannot come in.', 'worried'], ['USA', 'Nnnghh.', 'neutral']], pre: 'The United States, infected, reaches the Canadian border.', post: 'Canada falls. It apologises anyway.', ten: [0.55, 0.7] });
  FD('brazil', 'RIO DE JANEIRO · GALEAO', { where: 'AIRPORT', plateA: 'BRAZIL · AIRPORT', sp: [['BRA', 'Welcome to Brazil. Please dance.', 'mildhappy'], ['ARE', 'Hhrrrn!', 'neutral']], pre: 'A flight from Dubai lands in Rio.', post: 'Brazil falls. The carnival is cancelled.', ten: [0.6, 0.76] });
  // the world watches: every country appears, and the infected turn green one by one
  { const UNL = world.countries.filter((c) => c.un), n = UNL.length, D = 3.8, zt = {}; UNL.forEach((c, i) => { if (infSet.has(c.id)) zt[c.id] = +(i * D / (n + 30) + 14 * D / (n + 30) + 0.35 + (i % 7) * 0.04).toFixed(3); });
    B('crowd', 'WORLD · DAY 7', 8.0, { crowdD: D, zt, caps: [{ t: 0.2, dur: 3.6, text: 'Day 7. The whole world is watching.' }, { t: 4.0, dur: 3.6, text: 'Every green face is a country that fell.' }], ten: [0.58, 0.64] }); }
  MONT(7, ['Day 7. The jets are not the only way in.', 'Neighbours matter most.'], { ten: dT(7), per: 7 });
  FDX('KOR', 7, { where: 'BORDER', bg: 'sky', sp: [['KOR', 'Our thermometers are the best. We checked.', 'closed'], ['__ATT__', 'Gghhnrr.', 'neutral']], ten: [0.58, 0.66] });
  FDX('RUS', 7, { where: 'COAST', bg: 'arctic', sp: [['RUS', 'Still no entry. We mean it.', 'closed'], ['USA', 'Rrngghh.', 'neutral']], pre: 'The United States tries Russia again.', ten: [0.6, 0.7] });
  SET('terminal', 'LONDON · HEATHROW', 7.4, [{ id: 'GBR', face: 'worried' }, { id: 'IRL', face: 'neutral' }], [['IRL', 'Another flight from Dubai.', 'neutral', 1], ['GBR', 'I am so tired. And so careful.', 'worried', 0]], { props: { board: 0 }, boardT: [3, 7], c: 'Day 7. London checks the passengers again.', ten: [0.6, 0.64] });
  FD('heathrow2', 'LONDON · HEATHROW', { where: 'HEATHROW', plateA: 'UNITED KINGDOM · HEATHROW', sp: [['GBR', 'Not today. Not on my watch.', 'closed'], ['ARE', 'Mhhnn.', 'neutral']], pre: 'A second flight from Dubai lands in London.', post: 'London holds again, by two points.', stamp: 'THE LINE HOLDS', ten: [0.64, 0.72] });
  SET('cafe', 'ROME · DAY 8', 10.6, [{ id: 'ITA', face: 'closed' }, { id: 'FRA', face: 'mildhappy' }, { id: 'ESP', face: 'closed' }],
    [['ITA', 'The outbreak can wait until after lunch.', 'closed', 0], ['FRA', 'Absolutely. Never between courses.', 'mildhappy', 1], ['ESP', 'And never before the nap.', 'closed', 2]], { c: ['Day 8. Some countries refuse to skip lunch.', 'Some of them will regret it.'], ten: [0.58, 0.62] });
  MONT(8, ['Day 8. Whole regions go quiet.', 'Island nations keep their eyes on the sea.'], { ten: dT(8), per: 7 });
  FDX('AUS', 8, { where: 'COAST', bg: 'sky', sp: [['AUS', 'Mate, you look terrible.', 'worried'], ['__ATT__', 'Hhrrmnn.', 'neutral']], ten: [0.62, 0.7] });
  FD('poland', 'POLAND · EASTERN BORDER', { where: 'BORDER', bg: 'sky', plateA: 'POLAND · BORDER', sp: [['POL', 'Not one step further.', 'closed'], ['RUS', 'Rrrghn.', 'neutral']], pre: 'The biggest country on Earth, infected, reaches Poland.', post: 'Poland holds the border, by one point.', stamp: 'THE LINE HOLDS', ten: [0.72, 0.86] });

  // ============================================================================================================================= ACT 3 · THE SPREAD (days 9 to 13)
  MONT(9, ['Day 9. Every continent is now involved.', 'Phone lines fill up.', 'Some countries stop answering.'], { act: act(3, 'THE SPREAD', 0.3, 4.0), ten: dT(9) });
  FDX('NOR', 9, { where: 'BORDER', bg: 'arctic', sp: [['NOR', 'Please wipe your boots.', 'neutral'], ['RUS', 'Mhnngg.', 'neutral']], ten: [0.58, 0.68] });
  MAP('PACIFIC · DAY 9', 7.2, { cam: fit([[139, 35], [165, -60]], { w: 1000, h: 640, cxs: 960, zmax: 2.4 }), full: ['JPN', 'AUS', 'IDN', 'PNG'], dim: 0.7, pens: [{ pts: [[139.8, 35.4], [146, 12], [152, -22]], t0: -9, d: 1, col: [150, 222, 255], glow: [62, 142, 192], w: 3, seed: 4, ball: null }],
    mv: [{ kind: 'destroyer', path: [[146, 12], [152, -22]], t0: 0.5, d: 6.2, s: 0.13, stripes: 'JPN', accent: [200, 40, 50] }], c: 'Day 9. The icebreaker crosses the equator.', ten: [0.58, 0.6] });
  SET('tv', 'NEWS · DAY 9', 8.8, [{ id: 'DNK', x: 420, R: 90 }, { id: 'PRT', x: 760, R: 90 }], [['IRL', 'Tonight: a map that is mostly green.', 'worried', 'tv'], ['DNK', 'I do not like that map.', 'worried', 0], ['PRT', 'Nobody does. Change the channel.', 'doubting', 1]], { props: { tv: { id: 'IRL', face: 'neutral' } }, c: 'Day 9. The news runs out of calm words.', ten: [0.6, 0.64] });
  SET('radio', 'LUXEMBOURG · DAY 9', 10.8, [{ id: 'LUX', x: 620, R: 104, face: 'mildhappy' }, { id: 'CHE', x: 1300, R: 96, face: 'worried' }], [['LUX', 'Tonight we welcome Switzerland.', 'mildhappy', 0], ['CHE', 'We have a lab, a plan, and no sleep.', 'worried', 1], ['LUX', 'How is the plan?', 'neutral', 0], ['CHE', 'Early. Very early.', 'closed', 1]], { c: 'Day 9. A scientist joins the late bulletin.', ten: [0.6, 0.64] });
  FDX('ZAF', 9, { where: 'AIRPORT', sp: [['ZAF', 'Everything is under control.', 'neutral'], ['SGP', 'Hhhnnr.', 'neutral']], ten: [0.62, 0.7] });
  const CAP10 = ['Day 10. The map is getting very green.', 'Cities empty before checkpoints do.', 'Even the cautious ones wobble.'];
  MONT(10, CAP10, { only: [0], ten: dT(10) });
  SET('terminal', 'FRANKFURT · DAY 10', 9.2, [{ id: 'DEU', face: 'worried' }, { id: 'DNK', face: 'doubting' }], [['DEU', 'All flights are cancelled. Please stay calm.', 'worried', 0], ['DNK', 'Or at least stay indoors.', 'doubting', 1], ['DEU', 'The coffee shop is still open.', 'closed', 0]], { props: { board: 0 }, boardT: [0.8, 6.4], c: 'Day 10. Airports close their departure boards.', ten: [0.64, 0.68] });
  MONT(10, CAP10, { only: [1], ten: dT(10) });
  FDX('MEX', 10, { where: 'BORDER', bg: 'sky', sp: [['MEX', 'I held three times. I am tired.', 'sadconf'], ['USA', 'Nrrghh.', 'neutral']], pre: 'The United States tries Mexico for the fourth time.', ten: [0.64, 0.72] });
  MONT(10, CAP10, { only: [2, 3], ten: dT(10) });
  FDX('AZE', 10, { where: 'BORDER', bg: 'sky', sp: [['AZE', 'Our border is very, very long.', 'doubting'], ['RUS', 'Hrrghh.', 'neutral']], ten: [0.64, 0.7] });
  SET('un', 'GENEVA · DAY 10', 14.0, [{ id: 'GBR', face: 'worried' }, { id: 'JPN' }, { id: 'CHE' }],
    [['CHE', 'Our chips help. The dice still win.', 'worried', 2], ['JPN', 'The icebreaker is still sailing south.', 'neutral', 1], ['GBR', 'The tin was ours. Let us finish it.', 'worried', 0], ['CHE', 'Keep every border tight. Keep every lab open.', 'closed', 2]], { c: ['Day 10. The council meets again.', 'Everyone needs the same thing: a cure.'], ten: [0.62, 0.66] });
  const CAP11 = ['Day 11. Faster than the forecasts.', 'Maps are redrawn by the hour.', 'The mountain countries feel safer. For now.', 'Another sunrise, another bite.', 'Two more rolls. Two more stories.'];
  MONT(11, CAP11, { only: [0], ten: dT(11) });
  FDX('FRA', 11, { where: 'BORDER', bg: 'sky', sp: [['FRA', 'Not before dessert.', 'closed'], ['__ATT__', 'Mrrnnh.', 'neutral']], ten: [0.66, 0.74] });
  MONT(11, CAP11, { only: [1], ten: dT(11) });
  SET('cafe', 'LISBON · DAY 11', 8.6, [{ id: 'PRT', face: 'worried' }, { id: 'SWE', face: 'doubting' }], [['PRT', 'Is the cure real?', 'worried', 0], ['SWE', 'It is a rumour with excellent sources.', 'doubting', 1], ['PRT', 'Then it is very real. Pass the biscuits.', 'closed', 0]], { c: 'Day 11. Rumours of a cure begin to spread.', ten: [0.66, 0.7] });
  FDX('ITA', 11, { where: 'BORDER', bg: 'sky', sp: [['ITA', 'Please, I have not finished my espresso.', 'closed'], ['__ATT__', 'Hrrnnn.', 'neutral']], ten: [0.66, 0.74] });
  MONT(11, CAP11, { only: [2], ten: dT(11) });
  FDX('ESP', 11, { where: 'AIRPORT', sp: [['ESP', 'The nap is not over yet.', 'closed'], ['__ATT__', 'Rhhnnn.', 'neutral']], ten: [0.66, 0.74] });
  MONT(11, CAP11, { only: [3], ten: dT(11) });
  MAP('SOUTH PACIFIC · DAY 11', 7.2, { cam: fit([[145, -10], [172, -70]], { w: 1000, h: 640, cxs: 960, zmax: 3 }), full: ['AUS', 'NZL', 'FJI'], dim: 0.7, pens: [{ pts: [[139.8, 35.4], [146, 12], [152, -22], [160, -52]], t0: -9, d: 1, col: [150, 222, 255], glow: [62, 142, 192], w: 3, seed: 4, ball: null }],
    mv: [{ kind: 'destroyer', path: [[152, -22], [160, -52], [167, -68]], t0: 0.5, d: 6.2, s: 0.14, stripes: 'JPN', accent: [200, 40, 50] }], c: 'Day 11. The icebreaker reaches the ice.', ten: [0.66, 0.68] });
  SET('lab', 'GENEVA · DAY 11', 11.8, [{ id: 'CHE', face: 'worried' }, { id: 'AUT', face: 'worried' }],
    [['CHE', 'I have an idea. It is a long one.', 'doubting', 0], ['AUT', 'How long?', 'worried', 1], ['CHE', 'The cure needs the very first sample.', 'neutral', 0], ['AUT', 'From the tin? In Antarctica?', 'shocked', 1], ['CHE', 'In a hut. In winter. Please hurry.', 'worried', 0]], { c: ['Day 11. The lab finds a way forward.', 'The cure is at the bottom of the world.'], ten: [0.66, 0.7] });
  B('set', 'CAPE ADARE · ANTARCTICA', 6.4, { est: 1.0, theme: 'hut', mood: 'hush', balls: [], props: { tin: 1 }, tinT: [-3, -2], glowT: -3, caps: [{ t: 0.3, dur: 5.6, text: 'At the hut, the tin is still glowing.' }], ten: [0.66, 0.66] });
  SET('radio', 'LUXEMBOURG · DAY 12', 9.6, [{ id: 'LUX', x: 620, R: 104, face: 'neutral' }, { id: 'FRA', x: 1300, R: 96, face: 'worried', zombie: true }],
    [['LUX', 'Good evening. France has stopped answering.', 'worried', 0], ['FRA', 'Hhhrrnn.', 'neutral', 1], ['LUX', 'We will keep the lamp lit.', 'closed', 0]], { c: 'Day 12. Luxembourg keeps broadcasting.', ten: [0.7, 0.74] });
  const CAP12 = ['Day 12. The wave rolls on.', 'Every roll matters.', 'Some hold. Many do not.', 'Chips help, but dice decide.', 'The radio keeps counting.'];
  MONT(12, CAP12, { only: [0], ten: dT(12) });
  FDX('IND', 12, { where: 'BORDER', bg: 'sky', sp: [['IND', 'A billion of us. Please queue.', 'closed'], ['PAK', 'Grrhhnn.', 'neutral']], ten: [0.72, 0.8] });
  MONT(12, CAP12, { only: [1, 2], ten: dT(12) });
  FDX('DEU', 12, { where: 'BORDER', bg: 'sky', sp: [['DEU', 'Everything is in order. Stay back.', 'neutral'], ['FRA', 'Ghhmmn.', 'neutral']], ten: [0.72, 0.8] });
  MONT(12, CAP12, { only: [3], ten: dT(12) });
  FD('switzerland', 'SWITZERLAND · BORDER', { where: 'BORDER', bg: 'arctic', plateA: 'SWITZERLAND · BORDER', sp: [['CHE', 'You may not enter the laboratory.', 'neutral'], ['FRA', 'Hnnnrr.', 'neutral']], pre: 'The lab country stands in the way.', post: 'Switzerland holds. The lab stays open.', stamp: 'THE LINE HOLDS', ten: [0.74, 0.82] });
  const CAP13 = ['Day 13. Another dawn over a greener world.', 'Europe is next.', 'The line is thin.', 'A last night of broadcasts.', 'The dice never get tired.'];
  MONT(13, CAP13, { only: [0], ten: dT(13) });
  FDX('BEL', 13, { where: 'BORDER', bg: 'sky', sp: [['BEL', 'We are better at chocolate than walls.', 'worried'], ['NLD', 'Nnghhrr.', 'neutral']], ten: [0.82, 0.88] });
  MONT(13, CAP13, { only: [1, 2], ten: dT(13) });
  FD('nepal', 'NEPAL · BORDER', { where: 'BORDER', bg: 'arctic', plateA: 'NEPAL · MOUNTAIN PASS', sp: [['NPL', 'The mountains say no.', 'closed'], ['IND', 'Grrnnh.', 'neutral']], pre: 'The mountains stand between India and Nepal.', post: 'Nepal holds. High ground helps.', stamp: 'THE LINE HOLDS', ten: [0.82, 0.9] });
  MONT(13, CAP13, { only: [3], ten: dT(13) });
  { const UNL = world.countries.filter((c) => c.un), n = UNL.length, D = 4.0, zt = {}; UNL.forEach((c, i) => { if (infSet.has(c.id)) zt[c.id] = +(i * D / (n + 30) + 14 * D / (n + 30) + 0.35 + (i % 7) * 0.04).toFixed(3); });
    B('crowd', 'WORLD · DAY 13', 8.6, { crowdD: D, zt, caps: [{ t: 0.2, dur: 3.9, text: `Day 13. ${WORDS(infSet.size)[0].toUpperCase() + WORDS(infSet.size).slice(1)} countries are green.` }, { t: 4.4, dur: 3.9, text: 'One tiny country is still on the air.' }], ten: [0.86, 0.9] }); }
  SET('radio', 'LUXEMBOURG · DAY 13', 17.0, [{ id: 'LUX', x: 760, R: 108, face: 'neutral' }],
    [['LUX', 'Good evening. This is Luxembourg, still on air.', 'neutral', 0], ['LUX', 'France is green. Belgium has gone quiet.', 'worried', 0], ['LUX', 'Germany is holding. Narrowly.', 'doubting', 0], ['LUX', 'Infected travellers are at our border.', 'ohno', 0], ['LUX', 'If the signal stops, please do not panic.', 'worried', 0]], { c: ['Day 13. The last free radio in the west.', 'Luxembourg stands alone.'], ten: [0.88, 0.94] });
  // the cliffhanger: the dice are in the air when the film cuts
  { const f = F.luxembourg;
    DUEL('luxembourg', 'LUXEMBOURG · BORDER', { result: RES('luxembourg'), seed: f.seed, chipsA: f.chipsA, chipsB: f.chipsB, est: 0.8, bg: 'sky', mood: 'hunt', cliff: true, dur: 4.0, tl: { rA: 1.5, rB: 1.95, spin: 1.2, win: 99, exit: 99 }, lay: LAYD, exit: 'none', stamp: '', faceL: 'sadconf',
      A: { id: 'LUX', kind: 'stand', plate: 'LUXEMBOURG · BORDER', x: 540 }, B: { id: 'FRA', kind: 'stand', plate: 'INFECTED · FRANCE', x: 1380, zombie: true, dx: 0 }, sp: [['LUX', 'Not tonight. Not on air.', 'closed'], ['FRA', 'Mmmhrr.', 'neutral']], pre: 'France, infected, reaches the Luxembourg border.', ten: [0.94, 0.99] }); }
  // TO BE CONTINUED over the outbreak map
  B('end', 'WORLD · DAY 13', 15.0, { cam: fit([[-170, 74], [180, -56]], { w: 1480, h: 500, cxs: 960, cys: 520, zmin: 0.5, zmax: 3, pad: 0 }), full: 'ALL', pens: [], labels: [], inf0: [...infSet], endAt: { endA: [0.5, 4.6], subA: 5.2, end: 'TO BE CONTINUED', endSize: 112, top1: 'SUBSCRIBE', top2: 'FOR PART 2 · THE LONG WINTER', ask1: 'WHAT DID THE DICE DO IN LUXEMBOURG?', ask2: 'TELL US IN THE COMMENTS' },
    caps: [{ t: 5.4, dur: 9.0, text: 'Part 2: The Long Winter. A bunker. A bite. A very long way to Antarctica.' }], ten: [0.2, 0.1], noWhoosh: true });
  tens(getT(), 0.05);

  // ---- fill in the reel: real moments of the film, each shown BEFORE it resolves
  { const reel = beats[0], pick = [], by = (f) => beats.find(f), liveT = (b) => b.t0 + (b.est || 0);
    const duel = (id) => by((x) => x.type === 'duel' && x.id === id), setb = (th, nth = 0) => beats.filter((x) => x.type === 'set' && x.theme === th)[nth];
    const ch = duel('changi'), hut = setb('hut', 0), co = beats.find((x) => x.type === 'set' && x.theme === 'un'), cr = by((x) => x.type === 'crowd'), ra = beats.find((x) => x.type === 'set' && x.theme === 'radio'), jf = duel('jfk'), du = duel('dubai');
    pick.push({ src: liveT(ch) + ch.tl.rA + 0.3, zoom: 'in' });
    pick.push({ src: liveT(hut) + 2.5, zoom: 'in' });
    pick.push({ src: liveT(co) + 7.0, zoom: 'in' });
    pick.push({ src: cr.t0 + 3.2, zoom: 'out' });
    pick.push({ src: liveT(ra) + 3.4, zoom: 'in' });
    pick.push({ src: liveT(jf) + jf.tl.rA + 0.3, zoom: 'in' });
    pick.push({ src: liveT(du) + du.tl.tie - 0.45, zoom: 'in', title: true });
    reel.shots = pick.map((x, i) => ({ at: reel.shotAt[Math.min(i, reel.shotAt.length - 1)], src: q(x.src), zoom: x.zoom, title: !!x.title }));
    if (reel.shots.length !== 7) throw new Error('reel: expected 7 shots'); }
  { const last = K.tallyLast(); if (infSet.size !== last.inf) throw new Error(`infection map (${infSet.size}) and tally (${last.inf}) disagree`); report.final = { infected: infSet.size, held: last.held }; }
  return { F, run, infSet };
}
