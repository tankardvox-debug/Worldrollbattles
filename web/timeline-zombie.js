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

  // ================================================================ the camera (v2): a push-in that follows whoever is talking
  const EXTREME = new Set(['shocked', 'ohno', 'snapping', 'insane', 'extrasad', 'dead', 'angry', 'pissed', 'takenaback', 'laughing', 'sadconf', 'disgusted']);
  // a speaker's weight 0..1 over time: the camera is on them from just before the line to just after it, and glides between speakers
  const wOf = (s, u) => sm(Math.min((u - (s.t - 0.32)) / 0.5, (s.t + s.dur + 0.42 - u) / 0.6));
  const blendFocus = (cands, u, base) => {
    let W = 0, sx = 0, sy = 0, sz = 0; for (const c of cands) { const w = wOf(c.s, u); if (w <= 0) continue; W += w; sx += w * c.x; sy += w * c.y; sz += w * c.z; }
    if (W <= 0) return base; const k = Math.min(1, W);   // the weighted average of whoever is speaking, blended in by how much anyone is
    return { x: base.x * (1 - k) + sx / W * k, y: base.y * (1 - k) + sy / W * k, z: base.z * (1 - k) + sz / W * k };
  };
  const finishCam = (c, t) => {
    const z = c.z, x = c.x + 5 * Math.sin(t * 0.37), y = c.y + 3 * Math.sin(t * 0.51 + 1);   // a very slight hand-held drift so nothing is ever fully still
    return { z: +z.toFixed(4), x: +Math.max(960 / z, Math.min(1920 - 960 / z, x)).toFixed(2), y: +Math.max(465 / z, Math.min(930 - 465 / z, y)).toFixed(2) };
  };
  const PORT_GAP = 620;   // distance between the two sides of a face-off in a 9:16 short
  function camFor(b, S, u, raw, t) {
    const kind = S.kind, sp = b.speech || [], dur = b.dur || 8, e = sm(raw / dur);
    if (kind === 'set') {
      const balls = b.type === 'room' ? [{ id: 'USA', x: 960, y: 548, R: 108 }] : (b.balls || []);
      const mx = balls.length ? balls.reduce((a, q) => a + (q.x ?? 960), 0) / balls.length : 960;
      const base = { x: 960 + (mx - 960) * 0.35, y: 480, z: 1.0 + 0.09 * e };
      const cands = sp.map((s) => {
        if (s.at === 'tv') return { s, x: 1450, y: 250, z: 1.22 };
        const i = typeof s.at === 'number' ? s.at : balls.findIndex((q) => q.id === s.id), bl = balls[i]; if (!bl) return null;
        const R = bl.R ?? 108; return { s, x: bl.x ?? 960, y: (bl.y ?? 548) + (b.fdy ?? -60), z: (R > 96 ? 1.24 : 1.32) + (EXTREME.has(s.face) ? 0.12 : 0) };
      }).filter(Boolean);
      return finishCam(blendFocus(cands, u, base), t);
    }
    if (kind === 'duel' && window.FilmTimeline.portrait) return finishCam({ x: 960, y: 505, z: 1.0 + 0.06 * e }, t);
    if (kind === 'duel') {
      const T = b.tl, A = b.A, B = b.B, lay = b.lay || {}, xs = { [A.id]: [A.x ?? 560, lay.ay ?? 641], [B.id]: [B.x ?? 1340, lay.by ?? 641] };
      const rollW = sm((u - (T.rA - 0.45)) / 0.6) * (1 - sm((u - T.win + 0.05) / 0.45));
      const base = { x: 960, y: 520 - 15 * rollW, z: 1.0 + 0.05 * e + 0.12 * rollW };
      const cands = sp.map((s) => { const q = xs[s.id]; if (!q) return null; return { s, x: 960 + (q[0] - 960) * 0.5, y: q[1] - 70, z: 1.12 + (EXTREME.has(s.face) ? 0.06 : 0) }; }).filter(Boolean);   // PATIENT ZERO: both sides of a face-off stay in frame while one of them talks
      const f = blendFocus(cands, u, base);
      const after = sm((u - T.win) / 0.5) * (1 - sm((u - T.win - 2.0) / 0.6)); if (after > 0) { const wid = b.win === 'A' ? A.id : B.id, q = xs[wid]; f.x += (q[0] - f.x) * 0.3 * after; }   // after the result, a little drift toward the winner (the stamp stays in frame)
      return finishCam(f, t);
    }
    if (kind === 'crowd') return finishCam({ x: 960, y: 465, z: 1.0 + 0.02 * e }, t);   // PATIENT ZERO: the grid fills the frame, so hardly any zoom (the edges and the tally stay clear)
    if (kind === 'sea') return finishCam({ x: 960, y: 480, z: 1.0 + 0.14 * e }, t);
    return null;
  }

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
    const raw = u + (b.est || 0);
    let [lo, la, z0] = b.cam, drift = 1 + 0.045 * raw / b.dur;
    if (b.cam2) { const h0 = b.camHold || 0, k = sm(C((raw - h0) / (b.dur - h0))); lo = lerp(lo, b.cam2[0], k); la = lerp(la, b.cam2[1], k); z0 = lerp(z0, b.cam2[2], k); drift = 1; }
    // v2: while a mark is talking the camera eases toward it and pushes in; it glides back when the line is done
    { let W = 0, fl = 0, fa = 0, fz = 0; for (const s of b.speech || []) { const mi = typeof s.at === 'number' ? s.at : (b.marks || []).findIndex((q) => q.id === s.id), mk = (b.marks || [])[mi]; if (!mk) continue; const w = wOf(s, u) * C((u - mk.t0) / 0.3 + 0.2); if (w <= 0) continue; W += w; fl += w * mk.lon; fa += w * mk.lat; fz += w * (1.3 + (EXTREME.has(s.face) ? 0.1 : 0)); }
      if (W > 0) { const k = Math.min(1, W); lo = lerp(lo, fl / W, 0.55 * k); la = lerp(la, fa / W, 0.55 * k); z0 *= lerp(1, fz / W, k); } }
    const cam = CU_cam(lo, la, z0 * drift);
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
      marks.push({ id: mk.id, lon: mk.lon, lat: mk.lat, dx: mk.dx || 0, dy: mk.dy || 0, ls: mk.ls || 0, R: mk.R || 34, a, face, gx: mk.gx, sweat: mk.sweat, label: mk.label, bubbles, zombie: mk.zombie || (mk.z0 != null && u >= mk.t0 + mk.z0) ? 1 : 0 });
    });
    for (const r of b.rings || []) for (let n = 0; n < (r.n || 1); n++) { const q = (u - r.t0 - n * (r.gap || 0)) / r.d; if (q < 0 || q > 1) continue; rings.push({ lon: r.lon, lat: r.lat, r: 14 + (r.r1 || 100) * outC(q), a: 0.95 * (1 - q), col: r.col || [255, 100, 64], w: r.w || 5 }); }
    for (const d of b.dots || []) { let a = C((u - d.t0) / 0.2); if (d.off != null) a *= 1 - C((u - d.off) / 0.4); if (a > 0) dots.push({ lon: d.lon, lat: d.lat, r: d.r || 8, a, col: d.col }); }
    for (const p of b.pills || []) { const a = C((u - p.t0) / 0.3); if (a > 0) pills.push({ text: p.text, x: p.x, y: p.y, a, size: p.size, col: p.col, right: p.right }); }
    const full = b.full === 'ALL' ? allIds() : b.full;
    const inf = {}; for (const id of b.inf0 || []) inf[id] = 1; for (const f of b.inf || []) { const k = C((u - f.t0) / (f.d || 0.9)); if (k > 0) inf[f.id] = Math.max(inf[f.id] || 0, k); }
    const S = { kind: 'map', map: { cam, full, labels: b.labels || [], icons, marks, rings, dots, pen, plane, inf, sea: b.sea, dim: b.dim }, pills };
    if (b.act) S.act = { n: b.act.n, title: b.act.title, film: b.act.film, sub: b.act.sub, k: C((u - b.act.t) / 0.5), a: C(Math.min((u - b.act.t) / 0.2, (b.act.t + b.act.dur - u) / 0.4)) };
    if (b.rules) { const r = b.rules; S.rules = { a: C(Math.min((u - r.t0) / 0.3, (r.t0 + r.d - u) / 0.4)), title: r.title, rows: r.rows, u: u - r.t0 }; }
    return S;
  }

  // ================================================================ the face-off (the dice are the sim's real rolls)
  function duel(b, u, t) {
    const PT = !!window.FilmTimeline.portrait, lay0 = b.lay || {};   // 9:16 shorts: the two sides stand closer (the plates and roll lines are wide), the rest of the face-off is unchanged
    const T = b.tl, sp = b.speech || [], A = b.A, B = b.B, win = b.win, loser = win === 'A' ? 'B' : 'A', two = b.rolls.length > 1;
    const xA = PT ? 960 - PORT_GAP / 2 : A.x ?? 560, xB = PT ? 960 + PORT_GAP / 2 : B.x ?? 1340, lay = PT ? { ...lay0, dA: [xA, (lay0.dA || [0, 800])[1]], dB: [xB, (lay0.dB || [0, 800])[1]] } : lay0, yA = lay.ay ?? 641, yB = lay.by ?? 641, est = b.est || 0, enter = 0.55, e = est > 0 ? 1 - Math.pow(1 - C((u + est) / (est + enter)), 2.2) : outC(u / enter);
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
      const zv = Z.zombie ? 1 : (Z.zwin && after && side === loser ? C((u - T.win) / 0.45) : 0);
      const o = { kind: Z.kind, x, y, s, dir, stripes: stripesOf(id), accent: Z.acc, bob: Math.sin(t * 1.25 + ph) * bobAmp, tilt, alpha, t, flash, lamp, afterburn: Z.kind === 'jet' ? 0.5 : 0, layer,
        ball: { id, flag: c.flag, color: CB.rgba(c.col.avg), face: zv > 0 ? (u >= T.rA && zv >= 1 ? 'zombieWide' : 'zombie') : faceOf(side, id), gx: 0.45 * dir, gy: 0, dx: Z.dx, sx: 1 + 0.06 * pl, sy: 1 - 0.09 * pl, sweat: rerolling && !(zv > 0), zombie: zv, R: Z.R } };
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
      const est = b.est || 0, pop = est > 0 ? outB((u + est - 0.3 - i * 0.22) / 0.45) : 1;   // v2: each ball hops in during the establishing lead
      return { ...bl, face: spk && spk.face ? spk.face : bl.face, sqx: (1 + 0.05 * pl) * pop, sqy: (1 - 0.08 * pl) * pop, ring: bl.prop === 'phone' && ringing, zombie: bl.zombie || (bl.z0 != null && u >= bl.z0) ? 1 : 0 };
    });
    const props = { ...(b.props || {}) };
    if (props.ring !== undefined || (b.ring || []).length) props.ring = ringing;
    if (b.boardT) props.board = C((u - b.boardT[0]) / (b.boardT[1] - b.boardT[0]));
    if (theme === 'radio') { const off = b.onairOff != null && u >= b.onairOff; props.onair = off ? 0 : 1; props.vu = off ? 0 : (b.vu ?? 0.6); }
    if (b.magT) props.mag = C((u - b.magT[0]) / (b.magT[1] - b.magT[0]));
    if ('easel' in props) props.easel = C((u - (b.easelT || 0)) / 0.8);
    if (props.beam != null) props.beam = u * (b.beamSpin || 1) * 2;
    if (b.tinT) { props.tin = C((u - b.tinT[0]) / (b.tinT[1] - b.tinT[0])); props.glow = b.glowT != null ? C((u - b.glowT) / 1.0) : 0; }
    if (theme === 'sub') { let L = 0; for (const lt of b.lamps || []) if (u >= lt) L = Math.max(L, 1 - (u - lt) / 0.9); props.lamp = Math.max(0.15 + 0.1 * Math.sin(t * 4), L); props.gauge = 0.2 + 0.6 * u / b.dur; }
    if (props.tv) { const s = sp.find((q) => q.at === 'tv' && u >= q.t && u <= q.t + q.dur + 0.15); props.tv = { ...props.tv, face: s && s.face ? s.face : 'neutral' }; }
    for (const s of sp) {
      const bb = bubbleOf(s, u); if (!bb) continue;
      if (s.at === 'tv') { bubbles.push({ text: s.text, x: 1450, bottom: 340, tailX: 1450, k: bb.k, alpha: bb.alpha, scale: bb.scale }); continue; }
      const i = typeof s.at === 'number' ? s.at : (b.balls || []).findIndex((q) => q.id === s.id), bl = balls[i]; if (!bl) continue;
      bubbles.push({ text: s.text, x: bl.x ?? 960, bottom: (bl.y ?? 548) - (bl.R ?? 108) - 12, tailX: bl.x ?? 960, k: bb.k, alpha: bb.alpha, scale: bb.scale });
    }
    // option / letter cards on the cabinet table
    const cards = (b.cards || []).map((c, i, arr) => { const n = arr.length, x = n === 1 ? 960 : n === 2 ? 760 + 400 * i : 560 + 400 * i, r0 = c.t0 + 0.12 * i; return { x: c.x ?? x, text: c.text, sub: c.sub, col: c.col, rise: outC((u - r0) / 0.35), a: C((u - r0) / 0.15) * (c.out != null ? 1 - C((u - c.out) / 0.3) : 1), k: c.flip != null ? C((u - c.flip) / 0.4) : 1 }; });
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
    if (b.dark) S.dark = b.dark; if (b.sepia) S.sepia = b.sepia;
    if (b.act) S.act = { n: b.act.n, title: b.act.title, film: b.act.film, sub: b.act.sub, k: C((u - b.act.t) / 0.5), a: C(Math.min((u - b.act.t) / 0.2, (b.act.t + b.act.dur - u) / 0.4)) };
    return S;
  }

  function crowd(b, u, t) { const o = { p: C(u / (b.crowdD || 3.6)), bubbles: [] }; if (b.exhale != null) { o.faceOf = (i) => { const k = (i * 37) % 100 / 100, sw = b.exhale + k * 1.2; return u > sw ? ['happy', 'mildhappy', 'closed', 'prettyhappy', 'grin'][i % 5] : ['worried', 'ohno', 'shocked', 'doubting', 'takenaback', 'worried', 'worried'][i % 7]; }; }
    if (b.zt) o.zomb = (i, id) => (b.zt[id] != null ? C((u - b.zt[id]) / 0.5) : 0); return { kind: 'crowd', crowd: o }; }
  function end(b, u, t) {
    const [lo, la, z] = b.cam, k = u / b.dur, S = map({ ...b, cam: [lo + 30 * k, la, z], full: 'ALL', pens: [], mv: [], marks: [], act: null }, u, t);
    const E = b.endAt; S.endcard = { endA: Math.min(C((u - E.endA[0]) / 0.5), 1 - C((u - E.endA[1]) / 0.5)), subA: C((u - E.subA) / 0.6), end: E.end, endSize: E.endSize, top1: E.top1, top2: E.top2, ask1: E.ask1, ask2: E.ask2 }; return S;
  }

  // ================================================================ v2: the highlight reel. Each shot is the real scene, drawn live from a later moment of the film, with the story furniture removed
  function reel(b, u, t) {
    const sh = b.shots; let k = 0; for (let i = 0; i < sh.length; i++) if (u >= (sh[i].at ?? b.shotAt[i])) k = i;
    const s = sh[k], at = s.at ?? b.shotAt[k], len = (b.shotAt[k + 1] ?? b.dur) - at, local = Math.max(0, u - at), S = window.FilmTimeline.stateAt(s.src + local, true);
    S.tag = null; S.caption = null; S.act = null; S.rules = null; S.pills = null; S.tally = null; S.endcard = null; S.dark = 0; S.noHud = true;
    if (S.set) S.set.bubbles = []; if (S.duel) S.duel.bubbles = []; if (S.crowd) S.crowd.bubbles = []; if (S.map) for (const m of S.map.marks || []) m.bubbles = [];
    // a push in (or a pull out) over the shot, a small punch and a flash on every cut
    const p = sm(local / Math.max(len, 0.5)), zr = (s.zoom === 'out' ? 1.2 - 0.2 * p : 1 + 0.16 * p) * (k > 0 ? 1 + 0.07 * Math.max(0, 1 - local / 0.16) : 1), c0 = S.cam || { x: 960, y: 465, z: 1 };
    S.cam = finishCam({ x: c0.x, y: c0.y, z: c0.z * zr }, t);
    if (k > 0) { S.white = 0.55 * Math.max(0, 1 - local / 0.12); S.shake = 9 * Math.max(0, 1 - local / 0.15); }
    // the title slams in over the last shot
    const q = u - b.titleAt; if (q > -0.6) S.dark = 0.5 * sm((u - (b.titleAt - 0.25)) / 0.5);
    if (q >= 0) { S.title = { a: C(q / 0.08), k: outB(q / 0.4), sub: C((q - 0.55) / 0.4) }; S.shake = Math.max(S.shake || 0, 16 * Math.max(0, 1 - q / 0.28)); }
    return S;
  }
  const STATE = { reel, mapArc, seaOff, mapU2, room, map, duel, set, crowd, end };
  window.FilmTimeline = {
    init(film) { F = film; beats = film.beats; },
    get beats() { return beats; },
    finalPills(i) { if (!this._fp) this._fp = {}; if (!this._fp[i]) { const b = beats[i], S = this.stateAt(Math.max(b.t0, b.t1 - 0.03), true); this._fp[i] = (S.pills || []).filter((q) => q.right != null).map((q) => ({ text: q.text, size: q.size, col: q.col })); } return this._fp[i]; },   // 9:16 composer: the result list a map beat ends with
    stateAt(t, inner) {
      const i = find(t), b = beats[i], est = b.est || 0, raw = Math.max(0, t - b.t0), u = t - b.t0 - est, S = STATE[b.type](b, u, t);   // u is negative during the establishing lead (est)
      S.meta = F.meta; S.tag = { text: b.tag, a: i === 0 ? 1 : sm(raw / 0.3) }; S.caption = b.noCaption ? null : capOf(b, u); S.meter = tensionAt(t); S.beat = i;
      if (b.type !== 'reel') { const cm = camFor(b, S, u, raw, t); if (cm) S.cam = cm; } else { S.tag = null; S.noHud = true; S.tally = null; }
      let tl = { inf: 0, held: 0 }; for (const q of F.tally || []) if (q.t <= t) tl = q; S.tally = tl; if (b.hideGauges) { S.tally = null; S.meter = null; }
      let f = i === 0 ? 0 : Math.max(0, 0.6 * (1 - raw / 0.16)); if (t > F.duration - 0.45) f = Math.max(f, (t - (F.duration - 0.45)) / 0.45); S.fade = f; return S;
    },
  };
})();
