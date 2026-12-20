// THE COD WARS timeline: FilmTimeline.stateAt(t) is a PURE function of t (beat list from src/film-cod.mjs + the map), returning the state that film-cod.js draws.
(function () {
  const CB = window.CB, M = CB.Map, C = CB.clamp, TAU = Math.PI * 2;
  const sm = (x) => { x = C(x); return x * x * (3 - 2 * x); }, outC = (x) => 1 - Math.pow(1 - C(x), 3), lerp = CB.lerp;
  let F, beats = [], BYID = {};
  const px = (nm) => 10 * Math.sqrt(Math.max(0, nm));                 // the line's width on the Iceland card
  const KIND = () => CB.SHIP_KIND;
  const SC_coastal = (c) => window.SC.coastal(c);
  const SLOTS = { 1: [[1551, 520]], 2: [[1551, 390], [1551, 740]], 3: [[1370, 390], [1735, 390], [1551, 745]], 4: [[1370, 390], [1735, 390], [1370, 745], [1735, 745]] };

  const find = (t) => { let lo = 0, hi = beats.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (beats[m].t0 <= t) lo = m; else hi = m - 1; } return lo; };
  // squash pulse of the ball that is speaking: one pulse per syllable blip
  const pulse = (sp, u) => { if (!sp) return 0; const e = u - sp.t; if (e < 0 || e > sp.dur + 0.1) return 0; let k = 0; for (const bt of sp.bl) if (bt <= e) k = bt; else break; const d = e - k; return d < 0.1 ? 1 - d / 0.1 : 0; };
  const speaking = (list, u, side) => (list || []).find((s) => s.id === side && u >= s.t && u <= s.t + s.dur + 0.15);
  const bubbleOf = (s, u, hold = 0.62) => { const a = Math.min((u - s.t) / 0.14, (s.t + s.dur + hold - u) / 0.22, 1); if (a <= 0) return null; return { k: C((u - s.t) / s.dur), alpha: C(a), scale: 0.92 + 0.08 * outC((u - s.t) / 0.18) }; };

  // ---------------------------------------------------------------- caption and hud
  function capOf(b, u) {
    let out = null; for (const c of b.caps || []) { if (u < c.t || u > c.t + c.dur) continue; const a = Math.min((u - c.t) / 0.28, (c.t + c.dur - u) / 0.28, 1); out = { text: c.text, alpha: C(a), hero: !!c.hero }; }
    return out;
  }
  function hudOf(b, u) {
    if (!b.hud) return null; const h = { ...b.hud, wiresA: 1 };
    if (b.hudAt && u >= b.hudAt.t) { if (b.hudAt.nm != null) h.nm = b.hudAt.nm; if (b.hudAt.wires != null) { h.wires = b.hudAt.wires; if (b.hudAt.alpha0) h.wiresA = sm((u - b.hudAt.t) / 0.5); } }
    if (b.wiresAnim) { const w = b.wiresAnim; h.wires = Math.round(lerp(w.from, w.to, sm((u - w.t0) / w.d))); }
    return h;
  }

  // ---------------------------------------------------------------- the sea (clashes, silent beat, scenes with ships)
  function seaState(b, u, t) {
    const T = b.tl, res = T ? T.res : 1e9, sp = b.speech || [], enter = b.enter || 1.0, ships = [], byKey = {}, plates = [], dice = [], lines = [], bubbles = [], stamps = [];
    const win = b.rolls ? b.rolls.winner : null, ramMul = b.ram ? 215 : 95;
    const lunge = (() => { const p = u - res; if (p < 0) return 0; return sm(p / 0.36) * (1 - sm((p - 0.95) / 0.95)); })();
    const off = { A: 0, B: 0 }, tilt = { A: 0, B: 0 };
    if (win) { const l = win === 'A' ? 'B' : 'A'; off[win] = (win === 'A' ? 1 : -1) * ramMul * lunge; off[l] = (l === 'A' ? -1 : 1) * 42 * lunge; tilt[l] = (l === 'A' ? -1 : 1) * 0.05 * lunge * Math.sin(u * 40); tilt[win] = (win === 'A' ? 1 : -1) * 0.018 * lunge; }
    const faceFor = (side, spec) => {
      const s = speaking(sp, u, side === 'A' ? 'ISL' : 'GBR'); if (s && s.face) return s.face;
      if (win && u >= res + 0.3) return side === win ? (b.speech && b.speech.length ? 'happy' : 'happy') : (side === 'A' ? 'worried' : 'sadconf');
      return spec.ball ? spec.ball.face : 'neutral';
    };
    for (const sh of b.ships) {
      const side = sh.key[sh.key.length > 1 ? 1 : 0] === 'A' ? 'A' : (sh.key === 'A' || sh.key.startsWith('xA') ? 'A' : 'B'), lead = sh.key === 'A' || sh.key === 'B';
      let alpha = 1, x = sh.x, e = outC((u - (lead ? 0 : 0.2)) / enter);
      if (sh.late) { const tl = res + 1.5; if (u < tl) continue; e = outC((u - tl) / 1.3); x = sh.x + (1 - e) * 700; alpha = C((u - tl) / 0.3); }
      else x = sh.x + (side === 'A' ? -1 : 1) * (1 - e) * 900;
      const off0 = lead ? off[side] : (win && !sh.late ? off[side] * 0.3 : 0), ph = sh.key.length * 1.7 + (side === 'A' ? 0 : 2.1);
      const o = { kind: sh.kind, x: x + off0, y: sh.y, s: sh.s, dir: sh.dir, stripesOf: sh.stripesOf, stripes: CB.hullStripes(BYID[sh.stripesOf].col), accent: sh.accent, bob: Math.sin(t * 1.25 + ph) * 4 * sh.s, tilt: Math.sin(t * 0.9 + ph) * 0.012 + (lead ? tilt[side] : 0), alpha, t };
      if (sh.ball) { const c = BYID[sh.ball.id], spk = speaking(sp, u, sh.ball.id), pl = pulse(spk, u); o.ball = { id: sh.ball.id, flag: c.flag, color: CB.rgba(c.col.avg), face: faceFor(side, sh), gx: side === 'A' ? 0.45 : -0.45, gy: 0, sx: 1 + 0.06 * pl, sy: 1 - 0.09 * pl, sweat: !!win && u > res && side !== win && u < res + 3 }; }
      if (sh.cutter) o.cutter = { p: 1 };
      ships.push(o); byKey[sh.key] = o;
    }
    for (const p of b.plates || []) { const a = C((u - (p.key === 'A' || p.key === 'B' ? 0.25 : 0.5)) / 0.4); if (p.late && !byKey[p.key]) continue; plates.push({ x: p.x, y: p.y, text: p.text, underdog: p.underdog, dim: p.dim, size: p.size, alpha: p.late ? (byKey[p.key] ? byKey[p.key].alpha : 0) : a }); }
    if (T) {   // dice, duel lines
      for (const side of ['A', 'B']) {
        const r = side === 'A' ? T.rA : T.rB, R = b.rolls[side], lead = byKey[side], x0 = b.ships.find((s) => s.key === side).x; if (u < r - 0.05) continue;
        const id = side === 'A' ? 'ISL' : 'GBR', p = (u - r) / T.spin, drop = outC((u - r) / 0.35), isLoser = win && side !== win, isWin = win && side === win, after = u > res + 0.4;
        dice.push({ id, x: x0, y: 800, value: R.nat, p: C(p), size: 50, alpha: C((u - r + 0.05) / 0.2), dim: isLoser && after ? 0.55 : 0, glow: R.nat === 20 && p >= 1 ? 1 : (isWin && after ? 0.6 : 0), scale: (0.55 + 0.45 * drop) * (1 + (isWin && after ? 0.12 * sm((u - res - 0.4) / 0.3) : 0)), seed: side === 'A' ? 11 : 23, numA: 1 });
        const lp = u - (r + T.spin + 0.05); if (lp > -0.01) lines.push({ x: x0, y: 880, text: R.pill, alpha: C(lp / 0.18 + 0.01), win: isWin && u >= res, size: 26 });
      }
      if (u >= res && u < res + 0.3) stamps.flash = 1;
      if (b.cut && u >= res + 0.05 && u < res + 3.2) { const q = u - res - 0.05; stamps.push({ text: 'WARP CUT', x: b.bx, y: 545, a: C(Math.min(q / 0.1, (3.15 - q) / 0.4)), s: 0.7 + 0.3 * outC(q / 0.22) + (q < 0.22 ? 0.25 * (1 - q / 0.22) : 0), rot: -0.09 }); }
    }
    if (u > (b.enter || 1) - 0.1) for (let i = 0; i < sp.length; i++) {
      const s = sp[i], bb = bubbleOf(s, u); if (!bb) continue; const lead = byKey[s.id === 'ISL' ? 'A' : 'B']; if (!lead) continue;
      const top = CB.ballTop({ ...lead, ball: { R: lead.ball ? (lead.ball.R || CB.SHIP_KIND[lead.kind].R) : 0 } }); bubbles.push({ text: s.text, x: lead.x, bottom: top.y - 6, tailX: lead.x + (lead.dir > 0 ? 28 : -28) * 0, k: bb.k, alpha: bb.alpha, scale: bb.scale });
    }
    const Z = { mountain: b.mountain, place: b.place, placeA: C(u / 0.5), ships, plates, dice, lines, bubbles, stamps };
    return { Z, flash: stamps.flash || 0 };
  }

  const STATE = {
    duel(b, u, t) {
      const { Z, flash } = seaState(b, u, t); const S = { kind: 'sea', sea: Z };
      if (flash && b.ram) S.white = 0.34 * (1 - C((u - b.tl.res) / 0.3)); else if (flash) S.white = 0.14 * (1 - C((u - b.tl.res) / 0.25));
      if (b.ram && u > b.tl.res && u < b.tl.res + 0.5) S.shake = 6 * (1 - (u - b.tl.res) / 0.5);
      return S;
    },
    sea(b, u, t) { const { Z } = seaState(b, u, t); return { kind: 'sea', sea: Z }; },
    silent(b, u, t) { const { Z } = seaState({ ...b, enter: 1.6 }, u, t); return { kind: 'sea', sea: Z, dark: 0.25 }; },
    title(b, u, t) {
      const base = beats[b.base], { Z } = seaState(base, base.dur - 0.02, t); for (const s of Z.ships) { s.alpha = 0.5; s.x += u * 7; } Z.plates.forEach((p) => (p.alpha *= 0.4)); Z.dice.forEach((d) => (d.alpha = 0.35)); Z.lines.forEach((l) => (l.alpha = 0.4)); Z.bubbles = []; Z.stamps = [];
      const a = outC((u - 0.15) / 0.5); Z.title = { front: a, back: 0, sc: 1.28 - 0.28 * outC((u - 0.15) / 0.35) }; Z.fish = { x: 560 + u * 120, y: 250 + 12 * Math.sin(u * 2.1), a: C(u / 0.8) };
      return { kind: 'sea', sea: Z, white: u < 0.3 ? 0.4 * (1 - u / 0.3) : 0 };
    },
    iceland(b, u, t) {
      const I = b.ice, alarm = I.alarm ? sm((u - I.alarm) / 0.3) : 0, drawing = I.ringFrom < I.ringTo, ee = C((u - I.t0) / I.d), p = drawing ? 0.5 * ee + 0.5 * sm(ee) : 1;
      const rings = []; if (drawing && I.ringFrom > 0) rings.push({ nm: I.ringFrom, p: 1, a: 0.5, w: 3.5 });
      const exit = C((u - I.t0 - I.d - 0.15) / 0.4), ball = drawing && u >= I.t0 && exit < 1 ? { a: C((u - I.t0) / 0.2) * (1 - exit), out: 70 * exit } : null;
      rings.push({ nm: I.ringTo, p, a: 1, w: 6, ball });
      const titleAt = b.cold ? 0.15 : (drawing ? I.t0 + I.d + 0.25 : 0.15);
      const S = { kind: 'iceland', iceland: { w: 740, cx: 1157, cy: 548, rings, alarm, title: { text: b.title, a: C((u - titleAt) / 0.5), y: 175 } }, ships: [] };
      if (I.ship) { const e = outC((u - I.ship.enter) / I.ship.d); S.ships.push({ kind: 'trawler', x: lerp(I.ship.x0, I.ship.x1, e), y: 660, s: 0.5, dir: -1, stripesOf: 'GBR', stripes: CB.hullStripes(BYID.GBR.col), accent: [40, 54, 120], bob: Math.sin(t * 1.3) * 3, tilt: Math.sin(t * 0.9) * 0.012, t }); }
      return S;
    },
    panel(b, u, t) {
      const nm = lerp(b.ring.from, b.ring.to, sm((u - b.ring.t0) / b.ring.d)), cam = { cx: b.cam.cx, cy: b.cam.cy, z: b.cam.z * (1 + 0.05 * C(u / b.dur)) }, slots = SLOTS[b.nballs], states = {}, balls = [], bubbles = [];
      const R = b.ring, drawing = R.from < R.to && R.to > 0, ee = C((u - R.t0) / R.d), pen = [];
      if (R.to > 0) { if (drawing && R.from > 0) pen.push({ nm: R.from, p: 1, a: 0.5, w: 2.5 }); const exit = C((u - R.t0 - R.d - 0.15) / 0.4); pen.push({ nm: R.to, p: drawing ? 0.5 * ee + 0.5 * sm(ee) : 1, a: 1, w: 4, ball: drawing && u >= R.t0 && exit < 1 ? { a: C((u - R.t0) / 0.2) * (1 - exit), out: 40 * exit } : null }); }
      b.balls.forEach((bl, i) => {
        const [x, y] = slots[i], c = BYID[bl.id], pop = outC((u - 0.25 - 0.18 * i) / 0.4), spk = speaking(b.speech, u, bl.id), pl = pulse(spk, u), other = b.balls[(i + 1) % b.balls.length];
        if (spk) states[bl.id] = { ...(states[bl.id] || {}), glow: 1, outline: [255, 214, 90] };
        balls.push({ id: bl.id, name: bl.name, x, y, R: 66, alpha: C(pop * 1.4), s: 0.6 + 0.4 * pop, face: spk && spk.face ? spk.face : (bl.id === 'ISL' ? 'neutral' : 'neutral'), gx: x > 1500 ? -0.4 : 0.4, sqx: 1 + 0.06 * pl, sqy: 1 - 0.09 * pl });
      });
      for (const s of b.speech) { const bb = bubbleOf(s, u); if (!bb) continue; const i = b.balls.findIndex((x) => x.id === s.id), [x, y] = slots[i]; bubbles.push({ text: s.text, x, bottom: y - 66 - 12, tailX: x, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
      return { kind: 'panel', panelScene: { cam, ring: 0, ringPx: 5 + 1.55 * Math.sqrt(Math.max(nm, 0)), states, pencil: pen, balls, bubbles, badge: b.badge ? { text: b.badge, a: sm((u - 0.7) / 0.5) } : null } };
    },
    world(b, u, t) {
      const cam = { cx: 560, cy: 416.5, z: 0.96 }, st = {}, balls = [], bubbles = [];
      const pen = [{ id: 'ISL', p: 1, a: 1 }], firstT = {}; for (const s of b.speech) if (firstT[s.id] == null) firstT[s.id] = s.t;
      // every ring is drawn by a little ball with a pencil; a ball that is about to talk has finished its ring first, so the two never overlap
      const ringIn = (id, t0, dur = 1.4) => { const ee = C((u - t0) / dur); if (ee <= 0) return; const exit = C((u - t0 - dur) / 0.35); let ba = ee < 1 ? C(ee * 8) : 1 - exit; if (firstT[id] != null && u > firstT[id] - 0.6) ba = 0; const i = pen.findIndex((x) => x.id === id), o = { id, p: 0.5 * ee + 0.5 * sm(ee), a: 1, ball: { a: ba } }; if (i >= 0) pen[i] = o; else pen.push(o); };
      if (b.id === 'a5_1977') { ringIn('GBR', Math.max(0.15, (firstT.GBR ?? 2.2) - 2.3), 1.5); for (const id of Object.keys(firstT)) if (id !== 'GBR') ringIn(id, Math.max(0.15, firstT[id] - 2.3), 1.5); }
      else { for (const id of ['GBR', 'CAN', 'AUS', 'NOR', 'JPN']) pen.push({ id, p: 1, a: 1 }); const o = BYID.ISL.anchor; for (const c of M.countries) { if (!SC_coastal(c) || c.id === 'ISL' || ['GBR', 'CAN', 'AUS', 'NOR', 'JPN'].includes(c.id)) continue; const d = Math.hypot(c.anchor[0] - o[0], c.anchor[1] - o[1]); ringIn(c.id, 0.4 + d / 300, 1.4); } }
      b.balls.forEach((bl, i) => { const spk = speaking(b.speech, u, bl.id), pl = pulse(spk, u), first = (b.speech.find((s) => s.id === bl.id) || { t: 99 }).t, pop = outC((u - first + 0.5) / 0.4); if (spk) st[bl.id] = { ...(st[bl.id] || {}), glow: 1, outline: [255, 214, 90] }; balls.push({ id: bl.id, alpha: C(pop * 1.4), s: 0.6 + 0.4 * pop, R: 34, face: spk && spk.face ? spk.face : 'neutral', sqx: 1 + 0.06 * pl, sqy: 1 - 0.09 * pl }); });
      for (const s of b.speech) { const bb = bubbleOf(s, u); if (bb) bubbles.push({ who: s.id, text: s.text, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
      return { kind: 'world', worldScene: { cam, ring: 0, ringPx: 17, states: st, pencil: pen, balls, bubbles } };
    },
    supper(b, u, t) {
      const balls = b.balls.map((bl, i) => { const spk = speaking(b.speech, u, bl.id), pl = pulse(spk, u); return { id: bl.id, name: bl.name, x: i ? 1380 : 540, y: 520, R: 120, alpha: C((u - 0.3) / 0.5), face: spk && spk.face ? spk.face : 'mildhappy', gx: i ? -0.3 : 0.3, sqx: 1 + 0.05 * pl, sqy: 1 - 0.08 * pl }; });
      const bubbles = []; for (const s of b.speech) { const bb = bubbleOf(s, u); if (!bb) continue; const bl = balls[b.balls.findIndex((x) => x.id === s.id)]; bubbles.push({ text: s.text, x: bl.x, bottom: bl.y - bl.R - 14, tailX: bl.x, k: bb.k, alpha: bb.alpha, scale: bb.scale }); }
      return { kind: 'supper', supper: { balls, bubbles, tray: sm((u - 0.8) / 0.6), steam: u } };
    },
    end(b, u) { return { kind: 'none', endcard: { kind: 'end', a: C(u / 0.6), p: u } }; },
    subscribe(b, u) { return { kind: 'none', endcard: { kind: 'sub', a: C(u / 0.8), p: u } }; },
  };

  // a camera that frames the anchors of the named countries plus the whole of Iceland, with a margin; Iceland always stays on screen and big enough to see its line
  function frameAnch(ids) {
    const I = BYID.ISL.bb; let x0 = I[0], y0 = I[1], x1 = I[2], y1 = I[3];
    for (const id of ids) { const a = BYID[id].anchor; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }
    const m = 52, w = x1 - x0 + 2 * m, h = y1 - y0 + 2 * m;
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z: Math.max(1.3, Math.min(5.2, 1180 / w, 833 / h)) };
  }
  window.FilmTimeline = {
    init(film, ctx) { F = film; beats = film.beats; BYID = ctx.BYID; for (const b of beats) if (b.type === 'panel') b.cam = frameAnch(b.frame); },
    stateAt(t) {
      const i = find(t), b = beats[i], u = Math.max(0, t - b.t0), S = STATE[b.type](b, u, t);
      S.hud = hudOf(b, u); S.caption = capOf(b, u); S.beat = i;
      let f = 0; if (!b.cold || b.type === 'iceland' && i === 0) { const d = i === 0 ? 0.6 : (b.type === 'iceland' ? 0.3 : 0.16); f = Math.max(0, 1 - u / d); }
      if (b.type === 'subscribe' || b.type === 'end') f = Math.max(f, 0);
      if (t > F.duration - 0.6) f = Math.max(f, (t - (F.duration - 0.6)) / 0.6);
      S.fade = f; return S;
    },
  };
})();
