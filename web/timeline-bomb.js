// Pass the Bomb timeline: stateAt(t) turns the beat list made by src/film-bomb.mjs into a plain scene state for drawScene.
// Pure function of t. The film (beats, explosions, acts) is plain data; cameras are resolved here because they need the map's bounding boxes.
(function () {
  const CB = window.CB, ease = (x) => CB.smooth(x), clamp = CB.clamp, lerp = CB.lerp;
  const XL = 1368, XR = 1732, XC = 1550, YB = 440, RB = 95, XOFF = 2060, OFFL = { dx: 73, dy: 52 }, OFFR = { dx: -76, dy: 52 }, DODGE_END = { dx: -112, dy: -10 }, WORLD = { cx: 590, cy: 416.5, z: 1 };
  const CARRIER = { glow: 1, tint: [255, 80, 20, 0.34], outline: [255, 140, 60] }, TARGET = { glow: 0.55, tint: [255, 90, 30, 0.12], outline: [255, 104, 84] }, FADED = { glow: 0.6, outline: [255, 140, 70] };
  let film = null, ctx = null, beats = [], ex = [], starts = [];

  // ---- camera: van Wijk & Nuij smooth zoom and pan ----
  function vw(a, b) {
    const rho = 1.41, w0 = 1180 / a.z, w1 = 1180 / b.z, dx = b.cx - a.cx, dy = b.cy - a.cy, d = Math.hypot(dx, dy);
    if (d < 1e-3 * Math.max(w0, w1)) { const S = Math.abs(Math.log(w1 / w0)) / rho; return { S, at: (p) => ({ cx: a.cx + dx * p, cy: a.cy + dy * p, z: 1180 / (w0 * Math.exp(Math.log(w1 / w0) * p)) }) }; }
    const r4 = rho ** 4, b0 = (w1 * w1 - w0 * w0 + r4 * d * d) / (2 * w0 * rho * rho * d), b1 = (w1 * w1 - w0 * w0 - r4 * d * d) / (2 * w1 * rho * rho * d);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / rho;
    return { S, at: (p) => { const s = p * S, w = w0 * Math.cosh(r0) / Math.cosh(rho * s + r0), u = (w0 / (rho * rho)) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)); const f = u / d; return { cx: a.cx + dx * f, cy: a.cy + dy * f, z: 1180 / w }; } };
  }
  const glideDur = (S) => clamp(0.5 + 0.3 * S, 0.8, 1.9);
  const resolve = (spec) => (!spec ? null : spec.world ? WORLD : ctx.M.frame(spec.ids, spec.pad || 1.9, spec.zmax || 8));
  const camMove = (a, b, tl, t0, dur) => { if (!a || !b) return b || a; const m = vw(a, b), D = dur ?? glideDur(m.S); return m.at(ease((tl - t0) / D)); };

  const exCount = (tt, lag) => { let lo = 0, hi = ex.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ex[m].t + lag <= tt) lo = m + 1; else hi = m; } return lo; };
  const actFor = (still) => { let a = film.acts[0]; for (const x of film.acts) if (still <= x.from) a = x; return a; };
  const hudAt = (tt, toss, alpha = 1) => { const blown = exCount(tt, 0.5), still = 195 - blown, a = actFor(still); return { act: 'ACT ' + a.n, name: a.name, still, total: 195, blown, toss, alpha }; };
  const baseMap = (tt, upto) => { const m = {}, k = exCount(tt, 0.45); for (let i = 0; i < k; i++) m[ex[i].id] = { ruin: 1 }; return m; };

  const capAt = (caps, tl, dur) => {
    let best = null;
    for (const c of caps) if (tl >= c.a && tl < c.b) { const a = ease((tl - c.a) / 0.4) * (1 - ease((tl - (c.b - 0.3)) / 0.3)); if (!best || c.a > best.a0) best = { text: c.text, alpha: Math.max(0.001, a), hero: c.hero, a0: c.a }; }
    return best ? { text: best.text, alpha: best.alpha, hero: best.hero } : null;
  };
  const bubblesAt = (bs, tl, posOf) => {
    const out = [];
    for (const z of bs) {
      if (tl < z.a || tl >= z.b) continue;
      const p = posOf(z.who); if (!p) continue;
      const al = clamp((tl - z.a) / 0.1) * (1 - clamp((tl - (z.b - 0.15)) / 0.15)), k = clamp((tl - z.a) / z.type), sc = 0.9 + 0.1 * CB.outBack(clamp((tl - z.a) / 0.16));
      out.push({ text: z.text, x: clamp(p.x, 1358, 1745), bottom: p.y - p.R - 9, tailX: p.x, k, alpha: al, scale: sc, fill: z.dead ? '#cfe3fb' : undefined });
    }
    return out;
  };
  // The original's ball "bop" (measured frame by frame in the reference preview): while a ball speaks it squashes once per syllable blip
  // (about 2 frames: width x1.072, height x0.944, nudged up 3.75 px), then snaps back. Silent balls only drift: a slow +-1.1 px float, 3 s period.
  const PULSE = 0.066, SQX = 1.072, SQY = 0.944, SQDY = -3.75;
  const idHash = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 997; return h; };
  const mot = (bs, tl, t, who) => {
    let sq = 0;
    for (const z of bs) { if (z.who !== who || tl < z.a || tl >= z.a + z.type + 0.1) continue; for (const s0 of z.blips || []) { const u = tl - (z.a + s0); if (u >= -1e-6 && u < PULSE) { sq = 1; break; } } if (sq) break; }
    const idle = 1.1 * Math.sin(2 * Math.PI * t / 3.0 + idHash(who) * 0.7) - 0.5;
    return { dy: idle + sq * SQDY, sqx: 1 + sq * (SQX - 1), sqy: 1 + sq * (SQY - 1) };
  };

  function init(f, c) {
    film = f; ctx = c; beats = f.beats; ex = f.explosions; starts = beats.map((b) => b.t0); beats.forEach((b, i) => { b._prev = beats[i - 1] || null; });
    let prev = WORLD;
    for (const b of beats) {
      b._c0 = prev;
      if (b.type === 'drop') { b._cw = WORLD; b._c1 = resolve(b.cam.then); }
      else if (b.cam) b._c1 = resolve(b.cam);
      else b._c1 = prev;
      prev = b._c1;
    }
  }

  const find = (t) => { let lo = 0, hi = beats.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= t) lo = m; else hi = m - 1; } return beats[lo]; };

  function stateAt(t) {
    const b = find(Math.max(0, Math.min(t, film.duration - 1e-4))), tl = t - b.t0;
    let S;
    switch (b.type) {
      case 'intro': S = sIntro(b, tl, t); break;
      case 'act': S = sAct(b, tl, t); break;
      case 'drop': S = sDrop(b, tl, t); break;
      case 'toss': S = sToss(b, tl, t); break;
      case 'boom': S = sBoom(b, tl, t); break;
      case 'banter': S = sBanter(b, tl, t); break;
      case 'finale': case 'gap': S = sFinale(b, tl, t); break;
      case 'end': S = sEnd(b, tl, t); break;
      default: S = sSub(b, tl, t);
    }
    if (S.shake) { S.cam = { ...S.cam, cx: S.cam.cx + S.shake[0] / S.cam.z, cy: S.cam.cy + S.shake[1] / S.cam.z }; }
    return S;
  }

  // ---------- intro ----------
  function sIntro(b, tl, t) {
    return { cam: WORLD, map: {}, hud: hudAt(t, null, ease((tl - 0.9) / 0.9)), caption: capAt(b.caps, tl), panel: { title: ease((tl - 0.05) / 0.35) }, white: 0.85 * Math.pow(1 - clamp(tl / 0.3), 2), fade: 1 - ease(tl / 0.18), shake: tl < 0.5 ? [8 * Math.exp(-tl * 9) * Math.sin(tl * 90), 6 * Math.exp(-tl * 9) * Math.cos(tl * 80)] : null };
  }
  function sAct(b, tl, t) {
    const a = ease(tl / 0.45) * (1 - ease((tl - (b.dur - 0.5)) / 0.5));
    return { cam: WORLD, map: baseMap(t), hud: hudAt(t, null), caption: null, panel: { title: 1 }, card: { kicker: 'ACT ' + b.act, name: b.name, sub: b.still + ' STILL IN', a, p: tl } };
  }

  // ---------- drop: the reticle hops, locks on, the holder gets the bomb ----------
  function sDrop(b, tl, t) {
    const hops = b.hops, hopT = b.hopT; let i = -1; for (let k = 0; k < hopT.length; k++) if (tl >= hopT[k]) i = k;
    const locked = tl >= b.lockT, cur = i < 0 ? null : hops[i], hid = locked ? b.holder : cur;
    let cam; if (tl < b.camT) cam = camMove(b._c0, b._cw, tl, 0, 0.75); else cam = camMove(b._cw, b._c1, tl, b.camT, 1.15);
    const map = baseMap(t), lk = locked ? ease((tl - b.lockT) / 0.25) : 0;
    if (locked) map[b.holder] = { glow: lk, tint: [255, 80, 20, 0.34 * lk], outline: CARRIER.outline };
    const S = { cam, map, hud: hudAt(t, null), caption: capAt(b.caps, tl), markers: [], panel: { header: ['NEW BOMB', 'FUSE LIT'], balls: [], bubbles: [] } };
    if (hid) {
      const lockK = locked ? clamp((tl - b.lockT) / 0.18) : 0;
      S.reticle = { id: hid, r: locked ? 22 + 20 * (1 - ease(lockK)) : 22, color: locked ? [255, 150, 110] : [250, 235, 205], w: 3, alpha: locked ? 0.95 * (1 - ease((tl - b.lockT - 0.9) / 0.4)) : 0.95, rot: 0 };
      const ball = { id: hid, x: XC, y: YB, R: RB, face: locked ? 'neutral' : 'takenaback', sweat: locked, ...mot(b.bubbles, tl, t, hid) };
      if (locked) { ball.bomb = { dx: OFFL.dx, dy: OFFL.dy, r: 32 * (0.4 + 0.6 * CB.outBack(clamp((tl - b.lockT) / 0.25))), spark: 1 }; S.markers.push({ id: b.holder, r: 22 * CB.outBack(clamp((tl - b.lockT) / 0.25)) }); }
      S.panel.balls.push(ball);
      S.panel.bubbles = bubblesAt(b.bubbles, tl, (w) => (w === hid ? { x: XC, y: YB, R: RB } : null));
    }
    return S;
  }

  // ---------- toss ----------
  function sToss(b, tl, t) {
    const c = b.c, d = b.d, last = b.last, caught = b.caught, n = b.pairs.length;
    const slideP = b.slide ? ease(tl / b.slide) : 1, enterP = b.enterRight ? ease((tl - 0.05) / Math.max(0.2, b.slide - 0.05)) : 1;   // the pair slides in (approved)
    // camera
    const cam = camMove(b._c0, b._c1, tl, 0, Math.max(0.6, b.slide + 0.35));
    // positions
    let xc = b.centered ? lerp(XC, XL, slideP) : XL, xd = b.enterRight ? lerp(XOFF, XR, enterP) : XR, yc = YB, yd = YB;
    const swapping = b.swapAt != null && tl >= b.swapAt, sp = swapping ? ease((tl - b.swapAt) / b.swapDur) : 0;
    if (swapping) { xc = lerp(XL, XR, sp); xd = lerp(XR, XL, sp); yc = YB - 46 * Math.sin(Math.PI * sp); yd = YB + 46 * Math.sin(Math.PI * sp); }
    const pos = (id) => (id === c ? { x: xc, y: yc, R: RB } : id === d ? { x: xd, y: yd, R: RB } : null);
    // faces
    const tie = b.ties.find((x) => tl >= x.at && tl < x.at + 1.45), rolling = tl >= b.thr0 && tl < b.tRes, res = tl >= b.tRes;
    let fc = 'angry', fd = tl < b.thr0 ? (b.preA != null && tl >= b.preA ? 'worried' : 'neutral') : 'closed';
    if (tie) { fc = 'doubting'; fd = 'doubting'; }
    if (res) { if (last) { fc = caught ? 'grin' : 'worried'; fd = caught ? 'worried' : 'grin'; } else if (caught) { fc = 'grin'; fd = 'worried'; } else { fc = 'sadconf'; fd = 'grin'; } }
    let sweatC = false, sweatD = b.preA != null ? tl >= b.preA && tl < b.tRes : tl >= b.thr0 && tl < b.tRes, wide = false, flash = 0, bellP = -1;
    if (last && b.bell != null && tl >= b.bell) {
      bellP = tl - b.bell; wide = true; flash = ease(bellP / 0.3) * (0.55 + 0.45 * Math.pow(Math.sin(Math.PI * bellP * 2.4), 2));
      const hold = caught ? d : c; if (hold === d) { fd = res && bellP > 0.55 ? 'ohno' : fd; sweatD = true; } else { fc = res && bellP > 0.55 ? 'ohno' : fc; sweatC = true; }
      if (b.boomAt - tl < 0.5) { if (hold === d) fd = 'shocked'; else fc = 'shocked'; }
    }
    // bomb: rides on the holder and moves ONLY when the defender loses the roll (a catch). On a dodge it never leaves the holder.
    const fA = b.flightA, fB = b.flightB;
    const outFly = caught && tl >= fA && tl < fB, hover = false, backFly = false, bA = 0, bB = 0;
    const inFlight = outFly, holderD = caught && tl >= fB;
    const bombFor = (isD) => {
      if (isD !== holderD || inFlight) return null;
      const o = isD ? (swapping ? { dx: lerp(OFFR.dx, OFFL.dx, sp), dy: lerp(OFFR.dy, OFFL.dy, sp) } : OFFR) : (swapping && !caught ? { dx: lerp(OFFL.dx, OFFR.dx, sp), dy: lerp(OFFL.dy, OFFR.dy, sp) } : OFFL);
      return { ...o, r: 32, spark: 1, flash: flash > 0 ? flash : 0, wide };
    };
    const balls = [];
    if (b.prevRight && slideP < 1) balls.push({ id: b.prevRight, x: lerp(XR, XOFF, slideP), y: YB, R: RB, face: 'neutral' });
    balls.push({ id: c, x: xc, y: yc, R: RB, face: fc, gx: 1, sweat: sweatC, ...mot(b.bubbles, tl, t, c), bomb: bombFor(false) || undefined });
    if (tl > 0.02 || !b.enterRight) balls.push({ id: d, x: xd, y: yd, R: RB, face: fd, gx: -0.4, sweat: sweatD, ...mot(b.bubbles, tl, t, d), bomb: bombFor(true) || undefined });
    // dice
    const dice = [], dEnd = (b.swapAt ?? b.dur) - 0.1; let pill = null;
    if (tl >= b.ps[0] - 0.12 && tl < dEnd + 0.1) {
      let j = 0; for (let k = 0; k < n; k++) if (tl >= b.ps[k]) j = k;
      const pr = b.pairs[j], p = clamp((tl - b.ps[j]) / b.rollLen), al = clamp((tl - (b.ps[0] - 0.12)) / 0.12) * (1 - clamp((tl - (dEnd - 0.2)) / 0.2)), arc = Math.sin(Math.PI * (tl < b.ps[j] ? (j > 0 ? 1 : 0) : p)), y = 725 - 62 * arc;   // the die is tossed up (62 px, smaller at the top) and lands at 725, as in the original
      const win = pr[0] > pr[1] ? 0 : 1, dimTie = j < n - 1 && p >= 1;
      [[c, pr[0], 0, xc], [d, pr[1], 1, xd]].forEach(([id, v, side, x]) => {
        const isWin = res && side === win, isLose = res && side !== win;
        const before = tl < b.ps[j], settled = !before && p >= 1;   // numbers appear only once the roll has finished (a die waiting for its first roll is blank)
        dice.push({ id, x, y, value: before && j > 0 ? b.pairs[j - 1][side] : v, p: before ? (j > 0 ? 1 : 0) : p, numA: before ? (j > 0 ? 1 : 0) : settled ? clamp((tl - (b.ps[j] + b.rollLen)) / 0.14) : 0, alpha: al, glow: isWin ? 1 : 0, dim: isLose || dimTie ? 1 : 0, scale: (isWin ? 1.06 : isLose ? 0.92 : 1) * (1 - 0.3 * arc), seed: 3 + j * 11 + side * 6 + (c.charCodeAt(0) % 7) });
      });
    }
    if (tie) pill = { text: 'TIE', alpha: ease((tl - tie.at) / 0.15) * (1 - ease((tl - tie.at - 1.2) / 0.2)), fill: 'rgb(52,44,22)', stroke: 'rgb(250,203,75)', scale: 1 + 0.2 * (1 - CB.outCubic((tl - tie.at) / 0.2)) };
    else if (res && tl < dEnd + 0.1) pill = { text: caught ? 'CAUGHT' : 'DODGED', alpha: ease((tl - b.tRes - 0.02) / 0.12) * (1 - clamp((tl - (dEnd - 0.1)) / 0.2)), scale: 1 + 0.25 * (1 - CB.outCubic((tl - b.tRes) / 0.22)), ...(caught ? {} : { fill: 'rgb(22,40,44)', stroke: 'rgb(96,205,190)' }) };
    // map
    const map = baseMap(t);
    const carrierState = (k = 1) => ({ glow: k, tint: [255, 80, 20, 0.34 * k], outline: last && bellP >= 0 ? [255, 50, 40] : CARRIER.outline });
    for (const id of b.nb) map[id] = { pale: true };
    const aimK = ease((tl - (b.slide || 0)) / 0.3);
    const movedMap = caught && tl >= b.flightB;
    map[c] = movedMap ? { ...FADED, glow: 0.6 } : carrierState(1);
    map[d] = movedMap ? carrierState(ease((tl - b.flightB) / 0.2)) : { glow: 0.55 * aimK, tint: [255, 90, 30, 0.12 * aimK], outline: TARGET.outline };
    const S = { cam, map, hud: hudAt(t, b.n), caption: capAt(b.caps, tl), markers: [], panel: { header: ['TOSS ' + b.n, 'FUSE LIT'], balls, dice, pill, bubbles: bubblesAt(b.bubbles, tl, pos), bombs: [], red: last && bellP >= 0 }, flash: flash || 0 };
    // throw line + reticle
    const lp = clamp((tl - b.thr0) / (b.thr1 - b.thr0)), lineA = tl < b.tRes + 0.15 ? 1 : 1 - clamp((tl - b.tRes - 0.15) / 0.2);
    if (tl >= b.thr0 && lineA > 0) S.line = { from: { id: c }, to: { id: d }, p: ease(lp), alpha: lineA };
    if (tl >= (b.slide || 0) && tl < b.tRes + 0.6) S.reticle = { id: d, r: 20.5, alpha: ease((tl - (b.slide || 0)) / 0.2) * (1 - clamp((tl - b.tRes - 0.3) / 0.3)), rot: 0 };   // the original's lock-on is square to the screen and never spins
    // bomb on the map and in flight in the panel
    const camObj = ctx.M.cam(cam.cx, cam.cy, cam.z);
    if (inFlight) {
      const a = camObj.pt(c), z = camObj.pt(d), sx = XL + OFFL.dx, sy = YB + OFFL.dy;
      const ex2 = caught ? XR + OFFR.dx : XR + DODGE_END.dx, ey = caught ? YB + OFFR.dy : YB + DODGE_END.dy;
      if (outFly || backFly) {
        const e = outFly ? ease((tl - fA) / (fB - fA)) : 1 - ease((tl - bA) / (bB - bA)), arcP = outFly ? 105 : 80, arcM = outFly ? 70 : 50;
        S.markers.push({ x: lerp(a[0], z[0], e), y: lerp(a[1], z[1], e) - arcM * Math.sin(Math.PI * e), r: 22, flash, wide });
        S.panel.bombs.push({ x: lerp(sx, ex2, e), y: lerp(sy, ey, e) - arcP * Math.sin(Math.PI * e), r: 32, rot: e * 5.2, flash, wide });
      } else {
        const w = Math.sin((tl - fB) * 17);
        S.markers.push({ x: z[0], y: z[1] + 2 * w, r: 22, flash, wide });
        S.panel.bombs.push({ x: ex2 + 2.5 * w, y: ey + 3 * Math.cos((tl - fB) * 13), r: 32, rot: 5.2 + 0.25 * w, flash, wide });
      }
    } else S.markers.push({ id: holderD ? d : c, r: 22, flash, wide });
    return S;
  }

  // ---------- boom ----------
  function sBoom(b, tl, t) {
    const cam = b._c1, vx = b.side === 'R' ? XR : XL, px = b.side === 'R' ? XL : XR, vic = b.victim, par = b.partner;
    const map = baseMap(t), ph = clamp(tl / 1.0);
    if (tl < 0.45) map[vic] = { glow: 1 - tl / 0.45, tint: [255, 60, 30, 0.5 * (1 - tl / 0.45)], outline: [255, 60, 40] };
    const shake = tl < 0.55 ? [16 * Math.exp(-tl * 8) * Math.sin(tl * 110), 12 * Math.exp(-tl * 8) * Math.cos(tl * 95)] : null;
    const fadeA = 1 - ease((tl - (b.dur - 0.3)) / 0.3), vSay = b.bubbles.some((z) => z.who === vic && tl >= z.a && tl < z.b), pSay = b.bubbles.some((z) => z.who === par && tl >= z.a && tl < z.b);
    // the partner flinches (squint + sweat), then worries; the victim stays where it was, charred, with pale eyes
    const balls = [{ id: par, x: px, y: YB, R: RB, face: tl < 0.3 ? 'shocked' : pSay ? 'worried' : tl < 1.6 ? 'laughing' : 'neutral', sweat: tl > 0.25, gx: 0, alpha: fadeA, ...mot(b.bubbles, tl, t, par) }];
    balls.push({ id: vic, x: vx, y: YB, R: RB * (tl < 0.12 ? 1 + 0.12 * tl / 0.12 : 1.12 - 0.12 * ease((tl - 0.12) / 0.4)), face: tl < 0.5 ? 'shocked' : vSay ? 'sadconf' : 'neutral', char: ease((tl - 0.08) / 0.45), gx: 0, alpha: fadeA, ...mot(b.bubbles, tl, t, vic), bomb: tl < 0.12 ? { dx: vx === XR ? OFFR.dx : OFFL.dx, dy: OFFL.dy, r: 32, wide: true, flash: 1 } : undefined });
    const S = { cam, map, hud: hudAt(t, b.toss), caption: capAt(b.caps, tl), markers: [], burst: [{ id: vic, p: ph, s: 1.25 }], panel: { header: ['BOOM', 'FUSE SPENT'], red: true, balls, bubbles: bubblesAt(b.bubbles, tl, (w) => (w === par ? { x: px, y: YB, R: RB } : w === vic ? { x: vx, y: YB, R: RB } : null)), bursts: [{ x: vx, y: YB, p: clamp(tl / 0.9), s: 1.6 }] }, white: tl < 0.3 ? 0.9 * Math.pow(1 - tl / 0.3, 2) : 0, flash: 0.28 * Math.pow(1 - clamp(tl / 0.5), 2), shake };
    return S;
  }

  // ---------- banter ----------
  function sBanter(b, tl, t) {
    const cam = camMove(b._c0, b._c1, tl, 0, 1.1), map = baseMap(t), n = b.who.length;
    const xs = n === 3 ? [1320, 1550, 1780] : [XL, XR], R = n === 3 ? 78 : RB, balls = [], faces = ['sadconf', 'worried', 'doubting', 'ohno'];
    b.who.forEach((id, i) => { map[id] = { glow: 0.5 * ease(tl / 0.5), outline: [255, 236, 230] }; });
    b.who.forEach((id, i) => {
      const a = ease((tl - 0.2 - i * 0.15) / 0.3); if (a <= 0) return;
      let face = 'neutral'; const li = b.bubbles.findIndex((z) => z.who === id && tl >= z.a && tl < z.b); if (li >= 0) face = faces[li % 4];
      balls.push({ id, x: xs[i], y: YB, R, face, alpha: a, s: 0.85 + 0.15 * CB.outBack(clamp((tl - 0.2 - i * 0.15) / 0.3)), gx: i < n - 1 ? 0.5 : -0.5, ...mot(b.bubbles, tl, t, id), nameY: YB + R + 28 });
    });
    return { cam, map, hud: hudAt(t, null), caption: capAt(b.caps, tl), markers: [], panel: { header: ['MEANWHILE', 'LISTEN IN'], balls, bubbles: bubblesAt(b.bubbles, tl, (w) => { const i = b.who.indexOf(w); return i < 0 ? null : { x: xs[i], y: YB, R }; }) } };
  }

  // ---------- finale, end, subscribe ----------
  function sFinale(b, tl, t) {
    const champ = b.champ || b.cam?.ids?.[0], cam = b.type === 'finale' ? camMove(b._c0, b._c1, tl, 0, 1.6) : b._c1;
    const map = baseMap(t); map[champ] = { glow: 1, tint: [255, 200, 60, 0.3], outline: [255, 214, 90] };
    const balls = [{ id: champ, x: XC, y: 470, R: 130, face: b.type === 'finale' && tl < 1.5 ? 'shocked' : 'happy', ...mot(b.bubbles || [], tl, t, champ), s: 0.6 + 0.4 * CB.outBack(clamp(tl / 0.6)), nameY: 470 + 130 + 38 }];
    const S = { cam, map, hud: hudAt(t, null), caption: capAt(b.caps, tl), markers: [], panel: { header: ['LAST BALL STANDING', 'WINNER'], balls, bubbles: bubblesAt(b.bubbles || [], tl, (w) => (w === champ ? { x: XC, y: 470, R: 130 } : null)) } };
    if (b.type === 'finale') S.confetti = { p: tl, ids: [champ] };
    if (b.type === 'gap') S.fade = ease((tl - (b.dur - 0.5)) / 0.5);
    return S;
  }
  function sEnd(b, tl, t) { return { cam: WORLD, map: {}, hud: { alpha: 0 }, panel: {}, endcard: { kind: 'end', p: tl, a: ease(tl / 0.5) * (1 - ease((tl - (b.dur - 0.4)) / 0.4)) } }; }
  function sSub(b, tl, t) { return { cam: WORLD, map: {}, hud: { alpha: 0 }, panel: {}, endcard: { kind: 'sub', p: tl, a: ease(tl / 0.6) }, fade: ease((tl - (b.dur - 1.4)) / 1.4) }; }

  window.FilmTimeline = { init, stateAt };
})();
