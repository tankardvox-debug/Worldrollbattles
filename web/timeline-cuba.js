// THE CUBAN MISSILE CRISIS timeline: FilmTimeline.stateAt(t) is a PURE function of t (beats from src/film-cuba.mjs + the map), returning the state that film-cuba.js / film-cuba2.js draw.
// Beat types: mapArc, seaOff, mapU2, room (the approved 15 s preview) and map, duel, set, crowd, end (the full film).
(function () {
  const CB = window.CB, M = CB.Map, C = CB.clamp, lerp = CB.lerp, TAU = Math.PI * 2;
  const sm = (x) => { x = C(x); return x * x * (3 - 2 * x); }, outC = (x) => 1 - Math.pow(1 - C(x), 3), outB = (x) => { x = C(x); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  let F, beats = [];
  const find = (t) => { let lo = 0, hi = beats.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (beats[m].t0 <= t) lo = m; else hi = m - 1; } return lo; };
  const pulse = (sp, u) => { if (!sp) return 0; const e = u - sp.t; if (e < 0 || e > sp.dur + 0.1) return 0; let k = 0; for (const bt of sp.bl) if (bt <= e) k = bt; else break; const d = e - k; return d < 0.1 ? 1 - d / 0.1 : 0; };
  const speaking = (list, u, id) => (list || []).find((s) => s.id === id && u >= s.t && u <= s.t + s.dur + 0.15);
  const bubbleOf = (s, u, hold = 0.62) => { const a = Math.min((u - s.t) / 0.14, (s.t + s.dur + hold - u) / 0.22, 1); if (a <= 0) return null; return { k: C((u - s.t) / s.dur), alpha: C(a), scale: 0.92 + 0.08 * outC((u - s.t) / 0.18) }; };
  const capOf = (b, u) => { let out = null; for (const c of b.caps || []) { if (u < c.t || u > c.t + c.dur) continue; out = { text: c.text, alpha: C(Math.min((u - c.t) / 0.28, (c.t + c.dur - u) / 0.28, 1)), hero: !!c.hero }; } return out; };
  const tensionAt = (t) => { const K = F.tension; if (!K.length) return 0; if (t <= K[0].t) return K[0].v; for (let i = 1; i < K.length; i++) if (t <= K[i].t) { const a = K[i - 1], b = K[i]; return lerp(a.v, b.v, sm((t - a.t) / (b.t - a.t || 1))); } return K[K.length - 1].v; };
  const who = (id) => window.CU.who(id);
  const stripesOf = (id) => (id === 'SUN' ? [[[196, 24, 40], 3], [[250, 206, 70], 1]] : CB.hullStripes(M.byId[id].col));
  const CU_cam = (lon, lat, z) => window.CU.cam(lon, lat, z);
  const flagOf = (id) => who(id).flag;
  const speakerIdx = (s, i, bl) => (s.at != null && typeof s.at === 'number' ? s.at === i : s.at == null && s.id === bl.id);
  let UN_IDS = null; const allIds = () => UN_IDS || (UN_IDS = M.countries.filter((c) => c.un).map((c) => c.id));

  // ================================================================ the approved preview, scene by scene
  const lerpArc = (ARC, f) => { const x = f * (ARC.length - 1), i = Math.min(ARC.length - 2, Math.floor(x)), k = x - i; return [lerp(ARC[i][0], ARC[i + 1][0], k), lerp(ARC[i][1], ARC[i + 1][1], k)]; };
  const arcP = (b, u) => { const e = C((u - b.arc.t0) / b.arc.d); return 0.08 + 0.92 * (0.5 * e + 0.5 * sm(e)); };
  const uAt = (b, f) => { let lo = b.arc.t0, hi = b.arc.t0 + b.arc.d; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (arcP(b, m) >= f) hi = m; else lo = m; } return hi; };
  const MAP1 = { lon: -70.4, lat: 24.6, z: 15 };
  function mapArc(b, u) {
    const ARC = b.arc.pts, cam = CU_cam(MAP1.lon, MAP1.lat, MAP1.z * (1 + 0.03 * u / b.dur)), p = arcP(b, u), exit = C((u - b.arc.t0 - b.arc.d - 0.1) / 0.4), icons = [];
    for (const f of [0.14, 0.32, 0.5, 0.68, 0.86]) { const ua = uAt(b, f), a = C((u - ua) / 0.2); if (a <= 0) continue; const [lo, la] = lerpArc(ARC, f); icons.push({ kind: 'destroyer', lon: lo - 0.1, lat: la, s: 0.12 * (0.5 + 0.5 * outB((u - ua) / 0.35)), dir: 1, a, stripes: stripesOf('USA'), accent: [120, 126, 136] }); }
    [[0, 22.9], [1.1, 22.3], [2.1, 23.5]].forEach(([dx, la], i) => { const ae = C((u - 0.05 - i * 0.1) / 0.3); if (ae <= 0) return; icons.push({ kind: 'freighter', lon: -61.0 + dx - 1.6 * u / b.dur * (1 + i * 0.1), lat: la, s: 0.11, dir: -1, a: ae, stripes: stripesOf('SUN'), accent: [196, 24, 40] }); });
    return { kind: 'map', map: { cam, full: ['USA', 'CUB'], labels: [{ text: 'ATLANTIC OCEAN', lon: -62.6, lat: 27.5, size: 26, sp: 9, rot: 0.04 }, { text: 'CARIBBEAN SEA', lon: -74, lat: 18.0, size: 24, sp: 8 }, { text: 'CUBA', lon: -79.2, lat: 21.75, size: 22, sp: 6, land: true }], pen: [{ pts: ARC, p, a: 1, w: 7, seed: 3, col: [150, 222, 255], glow: [62, 142, 192], ball: { id: 'USA', R: 40, a: C((u - b.arc.t0) / 0.2 + 1) * (1 - exit), out: 40 * exit } }], icons } };
  }
  const SITE = [-83.05, 22.72];
  const planeLon = (b, u) => { const e = C((u - b.pl.t0) / b.pl.d); return lerp(-89.5, -74.5, 0.35 * e + 0.65 * sm(e)); };
  function mapU2(b, u) {
    const cam = CU_cam(-82, 22.5, 24 * (1 + 0.025 * u / b.dur)), lon = planeLon(b, u), lat = SITE[1] - (lon - SITE[0]) * 0.09, rings = [], dots = [];
    let uPass = b.pl.t0; { let lo = b.pl.t0, hi = b.pl.t0 + b.pl.d; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (planeLon(b, m) >= SITE[0]) hi = m; else lo = m; } uPass = hi; }
    const fl = u - uPass; if (fl > 0 && fl < 0.45) rings.push({ lon: SITE[0], lat: SITE[1], r: 14 + fl * 220, a: 1 - fl / 0.45, col: [255, 255, 255], w: 5 });
    const ringP = C((u - b.ring.t0) / b.ring.d), ringPts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU - Math.PI / 2; ringPts.push([SITE[0] + 0.5 * Math.cos(a), SITE[1] + 0.5 * Math.sin(a) * 1.05]); }
    const exit = C((u - b.ring.t0 - b.ring.d - 0.1) / 0.35);
    const rv = u - b.pulse.t0; if (rv >= 0) { for (let k = 0; k < 3; k++) { const q = rv - k * 0.62; if (q < 0 || q > 1.5) continue; rings.push({ lon: SITE[0], lat: SITE[1], r: 40 + q * 330, a: 0.9 * (1 - q / 1.5), col: [255, 100, 64], w: 6 }); } dots.push({ lon: SITE[0], lat: SITE[1], r: 8, a: C(rv / 0.2), col: [255, 100, 64] }); }
    const plane = { lon, lat, ang: 0.105, s: 0.62, a: C(u / 0.15) * (1 - C((u - b.pl.t0 - b.pl.d) / 0.2)), ball: { id: 'USA', flag: M.byId.USA.flag, face: u > uPass + 0.2 ? 'takenaback' : 'intrigued', gx: 0.5, gy: 0, R: 31, color: CB.rgba(M.byId.USA.col.avg) } };
    return { kind: 'map', map: { cam, full: ['USA', 'CUB'], labels: [{ text: 'GULF OF MEXICO', lon: -89.8, lat: 24.9, size: 24, sp: 8 }, { text: 'CARIBBEAN SEA', lon: -79.4, lat: 19.4, size: 24, sp: 8 }, { text: 'CUBA', lon: -79.8, lat: 21.3, size: 24, sp: 8, land: true }], rings, dots,
      pen: [{ pts: ringPts, closed: true, p: ringP, a: 1, w: 5, seed: 5, col: [255, 128, 96], glow: [214, 78, 62], ball: { id: 'USA', R: 24, a: C((u - b.ring.t0) / 0.15) * (1 - exit), out: 22 * exit } }], plane } };
  }
  function seaOff(b, u, t) {
    const T = b.tl, sp = b.speech || [], ships = [], plates = [], dice = [], lines = [], bubbles = [], stamps = [], enter = 0.55, e = outC(u / enter), U = who('USA'), S = who('SUN');
    const tied = u >= T.tie, rerolling = u >= T.rA2 - 0.1;
    const faceOf = (id) => { const s = speaking(sp, u, id); if (s && s.face) return s.face; if (rerolling) return id === 'USA' ? 'worried' : 'holdback'; if (tied) return 'confused'; if (u >= T.rA) return 'doubting'; return 'neutral'; };
    const mk = (id, kind, x0, dir, dx, acc) => { const spk = speaking(sp, u, id), pl = pulse(spk, u), c = who(id), ph = id === 'USA' ? 0 : 2.1;
      const o = { kind, x: x0 + (dir > 0 ? -1 : 1) * (1 - e) * 900, y: 641, s: 1, dir, stripes: stripesOf(id), accent: acc, bob: Math.sin(t * 1.25 + ph) * 4, tilt: Math.sin(t * 0.9 + ph) * 0.012, alpha: 1, t,
        ball: { id, flag: c.flag, color: CB.rgba(c.col.avg), face: faceOf(id), gx: 0.45 * dir, gy: 0, dx, sx: 1 + 0.06 * pl, sy: 1 - 0.09 * pl, sweat: rerolling } };
      ships.push(o); return o; };
    const A = mk('USA', 'destroyer', 560, 1, 10, [120, 126, 136]), B = mk('SUN', 'freighter', 1340, -1, 90, [196, 24, 40]);
    plates.push({ x: 560, y: 688, text: T.plateA, alpha: C((u - 0.25) / 0.4) }, { x: 1340, y: 688, text: T.plateB, alpha: C((u - 0.25) / 0.4) });
    for (const s of sp) { const bb = bubbleOf(s, u); if (!bb) continue; const lead = s.id === 'USA' ? A : B, top = CB.ballTop(lead); bubbles.push({ text: s.text, x: top.x, bottom: top.y - 6, tailX: top.x, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
    const sides = [['USA', 'A', 560], ['SUN', 'B', 1340]];
    b.rolls.forEach((att, k) => {
      for (const [id, side, x0] of sides) {
        const r = k === 0 ? (side === 'A' ? T.rA : T.rB) : (side === 'A' ? T.rA2 : T.rB2), R = att[side], out = k === 0 && b.rolls.length > 1 ? C((u - (T.rA2 - 0.3)) / 0.22) : 0;
        if (u < r - 0.05 || out >= 1) continue; const sp2 = k ? T.spin2 : T.spin, p = (u - r) / sp2, drop = outC((u - r) / 0.35), a = C((u - r + 0.05) / 0.2) * (1 - out);
        dice.push({ id, x: x0, y: 800, value: R.nat, p: C(p), size: 50, alpha: a, dim: k === 0 && tied ? 0.5 : 0, glow: 0, scale: 0.55 + 0.45 * drop, numA: C((p - 0.72) / 0.28), seed: 7 + k * 5 + (side === 'A' ? 0 : 3) });
        const lp = u - (r + sp2 + 0.05); if (lp > -0.01) lines.push({ x: x0, y: 880, text: R.pill, alpha: C(lp / 0.18 + 0.01) * (1 - out), size: 26 });
      }
    });
    if (u >= T.tie && u < T.tie + 1.0) { const q = u - T.tie; stamps.push({ text: 'TIE', x: 960, y: 300, a: C(Math.min(q / 0.1, (1.0 - q) / 0.3)), s: 0.7 + 0.3 * outB(q / 0.3), rot: -0.08, size: 110 }); }
    return { kind: 'sea', sea: { ships, plates, dice, lines, bubbles, stamps }, white: u >= T.tie && u < T.tie + 0.3 ? 0.12 * (1 - (u - T.tie) / 0.3) : 0 };
  }
  const CARDS = [['AIR STRIKE', [210, 64, 52]], ['BLOCKADE', [66, 124, 206]], ['TALK', [70, 172, 100]]];
  function room(b, u, t) {
    const T = b.tl, sp = b.speech || [], spk = speaking(sp, u, 'USA'), pl = pulse(spk, u), cards = [], bubbles = [];
    CARDS.forEach(([text, col], i) => { const r0 = T.cards + 0.12 * i, f0 = T.flip + 0.38 * i; cards.push({ x: 560 + 400 * i, text, col, rise: outC((u - r0) / 0.35), a: C((u - r0) / 0.15), k: sm((u - f0) / 0.4) }); });
    const flipping = CARDS.findIndex((_, i) => u >= T.flip + 0.38 * i - 0.1 && u < T.flip + 0.38 * i + 0.5), gx = flipping < 0 ? 0 : (flipping - 1) * 0.42;
    for (const s of sp) { const bb = bubbleOf(s, u); if (bb) bubbles.push({ text: s.text, x: 960, bottom: 428, tailX: 960, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
    const face = u >= T.shock ? (spk && spk.face ? spk.face : 'shocked') : 'neutral';
    return { kind: 'set', set: { theme: 'cabinet', clock: { h: 11, m: 45, s: 12 + u * 6 }, balls: [{ id: 'USA', face, gx, gy: 0.2, sqx: 1 + 0.05 * pl, sqy: 1 - 0.08 * pl, sweat: u > T.shock + 0.3 }], cards, marks: { q: (u - T.q) / 0.4, ex: (u - T.q - 0.2) / 0.4 }, bubbles } };
  }

  // ================================================================ the full film: the map
  // position along a path of [lon, lat] points (by length), heading in screen space
  function along(m, k) {
    const pts = m.path || [m.from, m.to]; if (!pts[0]) return { lon: 0, lat: 0, ang: m.ang || 0 };
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = cum[cum.length - 1];
    const at = (kk) => { if (tot <= 1e-9) return pts[0]; const s = C(kk) * tot; let j = 0; while (j < pts.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1); return [lerp(pts[j][0], pts[j + 1][0], f), lerp(pts[j][1], pts[j + 1][1], f)]; };
    const p = at(k); let ang = m.ang || 0;
    if (tot > 1e-9) { const a = at(Math.max(0, k - 0.03)), b = at(Math.min(1, k + 0.03)), [x0, y0] = M.proj(a[0], a[1]), [x1, y1] = M.proj(b[0], b[1]); if (Math.hypot(x1 - x0, y1 - y0) > 1e-9) ang = Math.atan2(y1 - y0, x1 - x0); }
    return { lon: p[0], lat: p[1], ang };
  }
  const SHIPK = new Set(['destroyer', 'freighter', 'tanker']);
  function map(b, u, t) {
    const [lo, la, z0] = b.cam, drift = 1 + 0.03 * u / b.dur;
    let cam; if (b.cam2) { const k = sm(u / b.dur); cam = CU_cam(lerp(lo, b.cam2[0], k), lerp(la, b.cam2[1], k), lerp(z0, b.cam2[2], k)); } else cam = CU_cam(lo, la, z0 * drift);
    const icons = [], marks = [], rings = [], dots = [], pen = [], pills = []; let plane = null;
    for (const p of b.pens || []) {
      const e = p.t0 < 0 ? 1 : C((u - p.t0) / p.d), pr = p.t0 < 0 ? 1 : 0.5 * e + 0.5 * sm(e), exit = p.ball && p.t0 >= 0 ? C((u - p.t0 - p.d - 0.1) / 0.4) : 0;
      const a = p.fade ? 1 - C((u - p.fade[0]) / (p.fade[1] - p.fade[0])) : 1;
      pen.push({ pts: p.pts, p: pr, a, w: p.w || 6, seed: p.seed || 1, col: p.col || [150, 222, 255], glow: p.glow || [62, 142, 192], ball: p.ball && p.t0 >= 0 ? { id: p.ball.id, R: p.ball.R || 40, a: C((u - p.t0) / 0.2 + 1) * (1 - exit), out: (p.ball.R || 40) * exit } : null });
    }
    for (const m of b.mv || []) {
      const e = C((u - m.t0) / m.d), k = m.ease === 'out' ? outC(e) : e; let a = C((u - m.t0 + 0.2) / 0.35);
      if (m.out) a *= 1 - C((u - (m.t0 + m.d - m.out)) / m.out); if (m.fadeAt != null) a *= 1 - C((u - m.fadeAt) / 0.8); if (a <= 0) continue;
      const { lon, lat, ang } = along(m, k);
      if (SHIPK.has(m.kind)) icons.push({ kind: m.kind, lon, lat, s: m.s, ang, dir: m.dir, a, stripes: stripesOf(m.stripes || 'USA'), accent: m.accent || [120, 126, 136] });
      else if (m.kind === 'u2') plane = { lon, lat, ang, s: 0.62 * (m.s || 1), a, ball: { id: 'USA', flag: flagOf('USA'), face: u > m.t0 + m.d * 0.55 ? 'takenaback' : 'intrigued', gx: 0.5, gy: 0, R: 31, color: CB.rgba(who('USA').col.avg) } };
      else icons.push({ kind: m.kind, lon, lat, s: m.s, ang, a, col: m.col, t });
    }
    (b.marks || []).forEach((mk, i) => {
      const a = C((u - mk.t0) / 0.3); if (a <= 0) return; let face = mk.face || 'neutral'; if (mk.faces) for (const [ft, ff] of mk.faces) if (u >= mk.t0 + ft) face = ff;
      const bubbles = []; for (const s of b.speech || []) { if (!(typeof s.at === 'number' ? s.at === i : s.at == null && s.id === mk.id && (b.marks.findIndex((q) => q.id === s.id) === i))) continue; const bb = bubbleOf(s, u); if (bb) { bubbles.push({ text: s.text, k: bb.k, alpha: bb.alpha, scale: bb.scale }); if (u >= s.t && u <= s.t + s.dur + 0.15 && s.face) face = s.face; } }
      marks.push({ id: mk.id, lon: mk.lon, lat: mk.lat, R: mk.R || 34, a, face, gx: mk.gx, sweat: mk.sweat, label: mk.label, bubbles });
    });
    for (const r of b.rings || []) for (let n = 0; n < (r.n || 1); n++) { const q = (u - r.t0 - n * (r.gap || 0)) / r.d; if (q < 0 || q > 1) continue; rings.push({ lon: r.lon, lat: r.lat, r: 14 + (r.r1 || 100) * outC(q), a: 0.95 * (1 - q), col: r.col || [255, 100, 64], w: r.w || 5 }); }
    for (const d of b.dots || []) { let a = C((u - d.t0) / 0.2); if (d.off != null) a *= 1 - C((u - d.off) / 0.4); if (a > 0) dots.push({ lon: d.lon, lat: d.lat, r: d.r || 8, a, col: d.col }); }
    for (const p of b.pills || []) { const a = C((u - p.t0) / 0.3); if (a > 0) pills.push({ text: p.text, x: p.x, y: p.y, a, size: p.size, col: p.col }); }
    const full = b.full === 'ALL' ? allIds() : b.full;
    const S = { kind: 'map', map: { cam, full, labels: b.labels || [], icons, marks, rings, dots, pen, plane }, pills };
    if (b.act) S.act = { n: b.act.n, title: b.act.title, film: b.act.film, sub: b.act.sub, k: C((u - b.act.t) / 0.5), a: C(Math.min((u - b.act.t) / 0.2, (b.act.t + b.act.dur - u) / 0.4)) };
    if (b.rules) { const r = b.rules; S.rules = { a: C(Math.min((u - r.t0) / 0.3, (r.t0 + r.d - u) / 0.4)), title: r.title, rows: r.rows, u: u - r.t0 }; }
    return S;
  }

  // ================================================================ the face-off (the dice are the sim's real rolls)
  function duel(b, u, t) {
    const T = b.tl, sp = b.speech || [], lay = b.lay || {}, A = b.A, B = b.B, win = b.win, loser = win === 'A' ? 'B' : 'A', two = b.rolls.length > 1;
    const xA = A.x ?? 560, xB = B.x ?? 1340, yA = lay.ay ?? 641, yB = lay.by ?? 641, enter = 0.55, e = outC(u / enter);
    const tied = u >= T.tie, rerolling = two && u >= T.rA2 - 0.1, after = u >= T.win;
    const faceOf = (side, id) => { const s = speaking(sp, u, id); if (s && s.face) return s.face; if (after) return side === win ? (b.faceW || 'mildhappy') : (b.faceL || 'sadconf'); if (rerolling) return side === 'A' ? 'worried' : 'holdback'; if (tied) return 'confused'; if (u >= T.rA) return 'doubting'; return 'neutral'; };
    const ships = [], plates = [], dice = [], lines = [], bubbles = [], stamps = [], sonar = [], leads = {};
    const one = (side) => {
      const Z = side === 'A' ? A : B, dir0 = side === 'A' ? 1 : -1, x0 = side === 'A' ? xA : xB, y0 = side === 'A' ? yA : yB, id = Z.id, spk = speaking(sp, u, id), pl = pulse(spk, u), c = who(id), ph = side === 'A' ? 0 : 2.1;
      let x = x0 + (dir0 > 0 ? -1 : 1) * (1 - e) * 900, y = y0, dir = dir0, alpha = 1, tilt = Math.sin(t * 0.9 + ph) * 0.012, s = 1, layer = 0, flash = 0, lamp = 0, bobAmp = Z.kind === 'u2' || Z.kind === 'jet' ? 7 : 4;
      const q = u - T.exit;
      if (q > 0) {
        if (b.exit === 'turn' && side === loser) { const f = C(q / 0.5); dir = f > 0.5 ? -dir0 : dir0; const mv = Math.max(0, q - 0.4); x += -dir0 * (mv * 140 + mv * mv * 200); tilt += (dir0 > 0 ? 1 : -1) * Math.sin(f * Math.PI) * 0.05; }
        if (b.exit === 'pass' && side === win) { const f = C(q / 0.45); y -= 26 * f; s = 1 - 0.08 * f; layer = -1; x += dir0 * Math.max(0, q - 0.35) * 420; }
        if (b.exit === 'fall' && side === loser) { const f = Math.max(0, q - 0.1); tilt += dir0 * C(f / 0.9) * 1.15; y += f * f * 240 + f * 40; x += dir0 * f * 90; alpha = 1 - C((f - 0.7) / 0.8); }
        if (b.exit === 'rise' && side === loser) { y -= outC(q / 1.9) * (b.riseY ?? 220); }
      }
      if (Z.kind === 'sam') flash = Math.max(0, 1 - Math.abs(u - (T.win - 0.1)) / 0.5) * (side === win ? 1 : 0);
      if (Z.kind === 'sub') { let L = 0; for (const lt of b.lamps || []) if (u >= lt) L = Math.max(L, 1 - (u - lt) / 0.9); lamp = Math.max(0.2 + 0.2 * Math.sin(t * 4), L); }
      const o = { kind: Z.kind, x, y, s, dir, stripes: stripesOf(id), accent: Z.acc, bob: Math.sin(t * 1.25 + ph) * bobAmp, tilt, alpha, t, flash, lamp, afterburn: Z.kind === 'jet' ? 0.5 : 0, layer,
        ball: { id, flag: c.flag, color: CB.rgba(c.col.avg), face: faceOf(side, id), gx: 0.45 * dir, gy: 0, dx: Z.dx, sx: 1 + 0.06 * pl, sy: 1 - 0.09 * pl, sweat: rerolling } };
      leads[id] = o; return o;
    };
    const oa = one('A'), ob = one('B');
    if (A.escort) { const f = outC((u - (T.rA - 0.5)) / 1.4); if (f > 0) ships.push({ kind: 'jet', x: lerp(-500, xA - 170, f), y: yA - 190 + Math.sin(t * 1.4) * 6, s: 0.55, dir: 1, alpha: 1, t, ball: null, body: [176, 184, 196], accent: [40, 70, 150], afterburn: 0.4, stripes: stripesOf('USA') }); }
    ships.push(...(ob.layer < 0 ? [ob, oa] : oa.layer < 0 ? [oa, ob] : [oa, ob]));
    const pa = lay.ap ?? 688, pb = lay.bp ?? 688;
    const gone = (side) => { if (!b.exit || b.exit === 'none' || b.exit === 'rise') return 1; const leaves = b.exit === 'pass' ? side === win : side === loser; return leaves ? 1 - C((u - T.exit) / 0.35) : 1; };
    plates.push({ x: xA, y: pa, text: A.plate, alpha: C((u - 0.25) / 0.4) * gone('A') }, { x: xB, y: pb + (ob.y - yB), text: B.plate, alpha: C((u - 0.25) / 0.4) * gone('B') });
    for (const s of sp) { const bb = bubbleOf(s, u); if (!bb) continue; const lead = leads[s.id], top = CB.ballTop(lead); bubbles.push({ text: s.text, x: top.x, bottom: top.y - 6, tailX: top.x, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
    const dA = lay.dA || [xA, 800], dB = lay.dB || [xB, 800], sides = [[A.id, 'A', dA], [B.id, 'B', dB]];
    b.rolls.forEach((att, k) => {
      for (const [id, side, [dx0, dy0]] of sides) {
        const r = k === 0 ? (side === 'A' ? T.rA : T.rB) : (side === 'A' ? T.rA2 : T.rB2), R = att[side], out = k === 0 && two ? C((u - (T.rA2 - 0.3)) / 0.22) : 0;
        if (u < r - 0.05 || out >= 1) continue; const sp2 = k ? T.spin2 : T.spin, p = (u - r) / sp2, drop = outC((u - r) / 0.35), a = C((u - r + 0.05) / 0.2) * (1 - out);
        dice.push({ id, x: dx0, y: dy0, value: R.nat, p: C(p), size: 50, alpha: a, dim: k === 0 && tied ? 0.5 : 0, glow: 0, scale: 0.55 + 0.45 * drop, numA: C((p - 0.72) / 0.28), seed: 7 + k * 5 + (side === 'A' ? 0 : 3) });
        const lp = u - (r + sp2 + 0.05); if (lp > -0.01) lines.push({ x: dx0, y: dy0 + 80, text: R.pill, alpha: C(lp / 0.18 + 0.01) * (1 - out), size: 26, win: k === b.rolls.length - 1 && after && side === win });
      }
    });
    if (two && u >= T.tie && u < T.tie + 1.0) { const q = u - T.tie; stamps.push({ text: 'TIE', x: 960, y: lay.tieY ?? 300, a: C(Math.min(q / 0.1, (1.0 - q) / 0.3)), s: 0.7 + 0.3 * outB(q / 0.3), rot: -0.08, size: 110 }); }
    if (b.stamp && after) { const q = u - T.win; stamps.push({ text: b.stamp, x: b.stampX ?? 960, y: b.stampY ?? 300, a: C(q / 0.12), s: 0.75 + 0.25 * outB(q / 0.4), rot: -0.06, size: 88, fill: b.stampFill }); }
    if (b.lamps && b.lamps.length) for (const lt of b.lamps) { const q = (u - lt) / 1.3; if (q >= 0 && q <= 1) sonar.push({ x: xA, y: yA + 10, r: 30 + 330 * outC(q), a: 0.8 * (1 - q) }); }
    return { kind: 'duel', duel: { bg: b.bg, ships, plates, dice, lines, bubbles, stamps, sonar }, white: two && u >= T.tie && u < T.tie + 0.3 ? 0.12 * (1 - (u - T.tie) / 0.3) : 0 };
  }

  // ================================================================ interior sets
  function set(b, u, t) {
    const sp = b.speech || [], theme = b.theme, bubbles = [];
    const ringing = (b.ring || []).some((rt) => u >= rt && u < rt + 0.9);
    const balls = (b.balls || []).map((bl, i) => {
      const spk = sp.find((s) => speakerIdx(s, i, bl) && u >= s.t && u <= s.t + s.dur + 0.15), pl = pulse(spk, u);
      return { ...bl, face: spk && spk.face ? spk.face : bl.face, sqx: 1 + 0.05 * pl, sqy: 1 - 0.08 * pl, ring: bl.prop === 'phone' && ringing };
    });
    const props = { ...(b.props || {}) };
    if (props.ring !== undefined || (b.ring || []).length) props.ring = ringing;
    if (b.magT) props.mag = C((u - b.magT[0]) / (b.magT[1] - b.magT[0]));
    if ('easel' in props) props.easel = C((u - (b.easelT || 0)) / 0.8);
    if (props.beam != null) props.beam = u * (b.beamSpin || 1) * 2;
    if (theme === 'sub') { let L = 0; for (const lt of b.lamps || []) if (u >= lt) L = Math.max(L, 1 - (u - lt) / 0.9); props.lamp = Math.max(0.15 + 0.1 * Math.sin(t * 4), L); props.gauge = 0.2 + 0.6 * u / b.dur; }
    if (props.tv) { const s = sp.find((q) => q.at === 'tv' && u >= q.t && u <= q.t + q.dur + 0.15); props.tv = { ...props.tv, face: s && s.face ? s.face : 'neutral' }; }
    for (const s of sp) {
      const bb = bubbleOf(s, u); if (!bb) continue;
      if (s.at === 'tv') { bubbles.push({ text: s.text, x: 1450, bottom: 268, tailX: 1450, k: bb.k, alpha: bb.alpha, scale: bb.scale }); continue; }
      const i = typeof s.at === 'number' ? s.at : (b.balls || []).findIndex((q) => q.id === s.id), bl = balls[i]; if (!bl) continue;
      bubbles.push({ text: s.text, x: bl.x ?? 960, bottom: (bl.y ?? 548) - (bl.R ?? 108) - 12, tailX: bl.x ?? 960, k: bb.k, alpha: bb.alpha, scale: bb.scale });
    }
    // option / letter cards on the cabinet table
    const cards = (b.cards || []).map((c, i, arr) => { const n = arr.length, x = n === 1 ? 960 : n === 2 ? 760 + 400 * i : 560 + 400 * i, r0 = c.t0 + 0.12 * i; return { x, text: c.text, col: c.col, rise: outC((u - r0) / 0.35), a: C((u - r0) / 0.15) * (c.out != null ? 1 - C((u - c.out) / 0.3) : 1), k: 1 }; });
    // vote ticks on the plates of the OAS table (green yes, amber abstain)
    for (const f of b.fx || []) if (f.k === 'check' && f.ball != null && balls[f.ball]) { const p = (u - f.t0) / 0.4, to = f.to && u >= f.to.t0; if (to) balls[f.ball].vote = 'yes'; else if (p > 0) balls[f.ball].vote = f.dots ? 'abs' : 'yes'; }
    const fx = (b.fx || []).filter((f) => !(f.k === 'check' && f.ball != null)).map((f) => {
      const p = (u - f.t0) / 0.4;
      if (f.k === 'pop') return { k: 'pop', ch: f.ch, x: f.x, y: f.y, rot: f.rot, size: f.size, p, a: p > 0 ? 1 : 0 };
      if (f.k === 'env') { const e = C((u - f.t0) / f.d), k = outC(e); return { k: 'env', x: lerp(f.from[0], f.to[0], k), y: lerp(f.from[1], f.to[1], k), s: f.s, a: u < f.t0 ? 0 : 1 }; }
      if (f.k === 'check') { const to = f.to && u >= f.to.t0; return { k: 'check', x: f.x, y: f.y, p: to ? Math.max(p, 1) : p, col: to ? f.to.col : f.col, dots: to ? false : f.dots, a: p > 0 || to ? 1 : 0 }; }
      if (f.k === 'flash') return { k: 'flash', a: Math.max(0, 0.7 * (1 - (u - f.t0) / 0.25)) * (u >= f.t0 ? 1 : 0) };
      return { ...f, p, a: p > 0 ? 1 : 0 };
    });
    const pills = []; if (b.tallyAt) { let cur = null; for (const q of b.tallyAt) if (u >= q.t0) cur = q; if (cur) pills.push({ text: cur.text, x: 960, y: 150, a: 1, size: 30, col: [255, 200, 66] }); }
    const S = { kind: 'set', set: { theme, balls, props, cards, clock: b.clock ? { h: b.clock[0], m: b.clock[1], s: b.clock[2] + u * 6 } : undefined, fx, bubbles, marks: { q: 0, ex: 0 } }, pills };
    if (b.dark) S.dark = b.dark;
    if (b.act) S.act = { n: b.act.n, title: b.act.title, film: b.act.film, sub: b.act.sub, k: C((u - b.act.t) / 0.5), a: C(Math.min((u - b.act.t) / 0.2, (b.act.t + b.act.dur - u) / 0.4)) };
    return S;
  }

  function crowd(b,u,t){ const o={p:C(u/(b.crowdD||3.6)),bubbles:[]}; if(b.exhale!=null){ o.faceOf=(i)=>{ const k=(i*37)%100/100, sw=b.exhale+k*1.2; return u>sw ? ['happy','mildhappy','closed','prettyhappy','grin'][i%5] : ['worried','ohno','shocked','doubting','takenaback','worried','worried'][i%7]; }; } return {kind:'crowd',crowd:o}; }
  function end(b, u, t) {
    const [lo, la, z] = b.cam, k = u / b.dur, S = map({ ...b, cam: [lo + 30 * k, la, z], full: 'ALL', pens: [], mv: [], marks: [], act: null }, u, t);
    S.endcard = { endA: Math.min(C((u - b.endAt.endA[0]) / 0.5), 1 - C((u - b.endAt.endA[1]) / 0.5)), subA: C((u - b.endAt.subA) / 0.6) }; return S;
  }

  const STATE = { mapArc, seaOff, mapU2, room, map, duel, set, crowd, end };
  window.FilmTimeline = {
    init(film) { F = film; beats = film.beats; },
    stateAt(t) {
      const i = find(t), b = beats[i], u = Math.max(0, t - b.t0), S = STATE[b.type](b, u, t);
      S.tag = { text: b.tag, a: i === 0 ? 1 : sm(u / 0.3) }; S.caption = b.noCaption ? null : capOf(b, u); S.meter = tensionAt(t); S.beat = i;
      let tl = { usa: 0, sun: 0 }; for (const q of F.tally || []) if (q.t <= t) tl = q; S.tally = tl;
      let f = i === 0 ? 0 : Math.max(0, 0.6 * (1 - u / 0.16)); if (t > F.duration - 0.45) f = Math.max(f, (t - (F.duration - 0.45)) / 0.45); S.fade = f; return S;
    },
  };
})();
