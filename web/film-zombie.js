// THE CUBAN MISSILE CRISIS scene composer. Loaded after film-cod.js (which supplies init, the grain, the caption bar and the pencil ball) and replaces SC.drawScene.
// Frame: the scene fills 0..930, the caption bar 933..1080; a date-and-place tag floats top-left and a plain TENSION gauge top-right (no numbers).
// Scene kinds: map (sea map in depth bands, flags on the lands that take part, pencil lines drawn by balls, ship and plane icons, pulsing rings), sea (the face-off, side-on),
// room (the cabinet room: wall clock, window, table, three option cards).
(function () {
  const CB = window.CB, M = CB.Map, SC = window.SC, TAU = Math.PI * 2, C = CB.clamp;
  const cv = document.getElementById('c'), g = cv.getContext('2d'), CU = (window.CU = {});
  let res = 1;
  const wrapInit = window.init;
  window.init = async (p) => { res = p.res || 1; await wrapInit(p); await CU.setup(); };

  // ---------------------------------------------------------------- the Soviet Union: no flag in the set, so it is drawn here (red field, gold hammer and sickle, gold-edged star)
  // the flag of the Soviet Union, redrawn from the artwork the user sent (Dec 21): red field, gold hammer and sickle, gold-edged red star. On the ball the emblem is moved in from the canton so the round body does not cut it off.
  const SUN_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 480'><rect width='640' height='480' fill='#cc0000'/>
    <g transform='translate(226 132) scale(0.36) translate(-313 -368)' fill='#ffd500' stroke='none'>
      <polygon points='313,76 338,138 405,142 354,185 371,250 313,214 255,250 272,185 221,142 288,138'/><polygon points='313,112 328,152 370,155 337,181 348,222 313,199 278,222 289,181 256,155 298,152' fill='#cc0000' transform='translate(313 168) scale(0.97) translate(-313 -168)'/>
      <polygon points='160,428 248,338 338,338 322,392 228,472'/>
      <path d='M 265 420 L 482 632' fill='none' stroke='#ffd500' stroke-width='46' stroke-linecap='round'/>
      <path d='M 318 270 C 446 300 506 442 444 544 C 402 606 330 622 262 586 C 332 588 402 562 422 482 C 440 402 392 322 318 270 Z'/>
      <path d='M 150 626 C 176 596 196 566 232 548 L 276 590 C 236 586 214 606 190 634' />
      <circle cx='152' cy='624' r='28'/></g></svg>`;
  CU.SUN = { id: 'SUN', name: 'Soviet Union', iso2: 'su', flag: null, col: { avg: [188, 34, 44], dom: [[200, 16, 46], [255, 210, 60], [150, 20, 30]] }, anchor: [800, 220] };
  CU.who = (id) => (id === 'SUN' ? CU.SUN : M.byId[id]);
  CU.setup = async () => { const im = new Image(); im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(SUN_SVG); await im.decode(); CU.SUN.flag = im; };
  const SOV = new Set();   // PATIENT ZERO is set in the present day: no country is painted as the Soviet Union

  // ---------------------------------------------------------------- smoothed coasts (the source map is coarse: two Chaikin passes make a zoomed-in coast look drawn, not cut)
  const chaikin = (P, n) => { for (let k = 0; k < n; k++) { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } P = Q; } return P; };
  const SMOOTH = {};
  const smooth = (id) => {
    if (SMOOTH[id]) return SMOOTH[id]; const c = M.byId[id].c, main = new Path2D(), other = new Path2D(), all = new Path2D();
    c.polys.forEach((p, pi) => { const tgt = pi === c.main ? main : other; for (const ring of p.rings) {
      let P = ring.map(([lo, la]) => M.proj(lo, la)); if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9) P.pop(); if (P.length > 3) P = chaikin(P, 2);
      P.forEach(([x, y], k) => { if (k) { tgt.lineTo(x, y); all.lineTo(x, y); } else { tgt.moveTo(x, y); all.moveTo(x, y); } }); tgt.closePath(); all.closePath(); } });
    return (SMOOTH[id] = { main, other, all });
  };

  // ---------------------------------------------------------------- small helpers
  const lab = (text, x, y, o = {}) => { g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); CB.text(g, text, 0, 0, { size: o.size || 24, weight: 800, spacing: o.sp ?? 8, align: 'center', fill: o.land ? 'rgb(244,248,252)' : (o.fill || 'rgba(190,222,244,0.46)'), stroke: o.land ? 'rgba(4,13,24,0.92)' : undefined, strokeW: 7 }); g.restore(); };
  CU.cam = (lon, lat, z) => { const [x, y] = M.proj(lon, lat); return { cx: x, cy: y, z }; };

  // ---------------------------------------------------------------- the sea map
  // o: { cam {cx,cy,z}, full: ids drawn in full colour (the rest are dimmed), labels [{text, lon, lat, size, rot}], pen [{pts [[lon,lat]...], p, a, col, glow, w, seed, ball {id, a, out}}],
  //      icons [{kind, lon, lat, s, dir, a, stripes, accent, ball}], plane {...}, rings [{lon, lat, r, a, col, w}], dots [{lon, lat, r, a, col}] }
  CU.map = (o) => {
    const W = 1920, H = 930, z = o.cam.z, ox = W / 2 - o.cam.cx * z, oy = H / 2 - o.cam.cy * z, vis = [];
    const sea = o.sea || [[13, 50, 82], [7, 33, 58]], gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, CB.rgba(sea[0])); gr.addColorStop(1, CB.rgba(sea[1])), inf = o.inf || {}; g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.04)'; for (let y = 20; y < H; y += 40) for (let x = 20; x < W; x += 40) g.fillRect(x - 1, y - 1, 2, 2);
    // v2 detail: a faint lat/lon grid that is part of the world (so it moves with the camera), a shimmer on the open sea, and cloud shadows drifting over everything
    { const t = o.t || 0; g.save(); g.setTransform(res * z, 0, 0, res * z, res * ox, res * oy); g.lineWidth = 1.2 / z; g.strokeStyle = 'rgba(120,190,236,0.09)'; const stepD = z > 14 ? 1 : z > 6 ? 2 : z > 2.4 ? 5 : 10;
      for (let lo = -180; lo <= 180; lo += stepD) { g.beginPath(); for (let la = -80; la <= 80; la += 4) { const [x, y] = M.proj(lo, la); la === -80 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
      for (let la = -80; la <= 80; la += stepD) { g.beginPath(); for (let lo = -180; lo <= 180; lo += 6) { const [x, y] = M.proj(lo, la); lo === -180 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } g.restore(); g.setTransform(res, 0, 0, res, 0, 0);
      g.save(); g.strokeStyle = 'rgba(170,220,250,0.10)'; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const h1 = CB.hash(i * 5 + 1), h2 = CB.hash(i * 5 + 2), x = ((h1 * 2200 + t * (10 + h2 * 12)) % 2200) - 140, y = h2 * H, a2 = 0.5 + 0.5 * Math.sin(t * 0.8 + i * 2.1), L = 14 + 18 * CB.hash(i * 5 + 3); g.globalAlpha = a2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y - 4, x + L, y); g.stroke(); } g.restore(); }
    for (const c of M.countries) { const b = c.allbb; if (ox + b[2] * z < -120 || ox + b[0] * z > W + 120 || oy + b[3] * z < -120 || oy + b[1] * z > H + 120) continue; vis.push(c); }
    g.save(); g.setTransform(res * z, 0, 0, res * z, res * ox, res * oy); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [px, a] of [[230, 0.07], [150, 0.09], [92, 0.12], [48, 0.17], [20, 0.24]]) { g.lineWidth = px / z; g.strokeStyle = `rgba(62,140,192,${a})`; for (const c of vis) g.stroke(smooth(c.id).all); }   // depth bands
    const full = new Set(o.full || []);
    for (const c of vis) {
      const S = smooth(c.id), mb = c.bb;
      if (!c.un) { g.fillStyle = 'rgb(47,40,52)'; g.fill(S.all); }
      else if (SOV.has(c.id)) { g.fillStyle = 'rgb(176,34,42)'; g.fill(S.all); }
      else {
        if (c.flag && c.flag.complete && c.flag.naturalWidth) { g.save(); g.clip(S.main); g.drawImage(c.flag, mb[0], mb[1], Math.max(mb[2] - mb[0], 0.5), Math.max(mb[3] - mb[1], 0.5)); g.restore(); } else { g.fillStyle = CB.rgba(c.col.avg); g.fill(S.main); }
        if (c.hasOthers) { g.fillStyle = CB.rgba(c.col.avg); g.fill(S.other); }
        if (!full.has(c.id)) { g.fillStyle = `rgba(6,20,30,${o.dim ?? 0.74})`; g.fill(S.all); }
        const ik = inf[c.id]; if (ik > 0) { g.fillStyle = `rgba(46,176,72,${0.6 * ik})`; g.fill(S.all); g.fillStyle = `rgba(6,40,16,${0.22 * ik})`; g.fill(S.all); }   // the infection: a flat green wash, a little darkened
      }
      g.lineWidth = 1.7 / z; g.strokeStyle = 'rgba(5,14,26,0.95)'; g.stroke(S.all);
      if (full.has(c.id)) { g.lineWidth = 0.8 / z; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke(S.all); }
      if (inf[c.id] > 0) { g.lineWidth = 2.6 / z; g.strokeStyle = `rgba(150,255,110,${0.55 * inf[c.id]})`; g.stroke(S.all); }
    }
    g.restore(); g.setTransform(res, 0, 0, res, 0, 0);
    { const t = o.t || 0; g.save(); g.fillStyle = 'rgba(3,10,20,0.10)'; for (let i = 0; i < 5; i++) { const x = ((CB.hash(i + 70) * 2600 + t * (12 + i * 3)) % 2800) - 450, y = 120 + CB.hash(i + 80) * 700 + 24 * Math.sin(t * 0.2 + i); g.beginPath(); g.ellipse(x, y, 260 + 60 * i, 90 + 20 * i, -0.3, 0, TAU); g.fill(); } g.restore(); }
    const P = (lon, lat) => { const [x, y] = M.proj(lon, lat); return [ox + x * z, oy + y * z]; };
    for (const l of o.labels || []) { const [x, y] = P(l.lon, l.lat); lab(l.text, x, y, l); }
    for (const d of o.dots || []) { if (d.a <= 0) continue; const [x, y] = P(d.lon, d.lat); g.save(); g.globalAlpha = d.a; g.beginPath(); g.arc(x, y, d.r || 8, 0, TAU); g.fillStyle = CB.rgba(d.col || [255, 214, 90]); g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#06080c'; g.stroke(); g.restore(); }
    for (const r of o.rings || []) { if (r.a <= 0 || r.r <= 0) continue; const [x, y] = P(r.lon, r.lat); g.save(); g.globalAlpha = r.a; g.beginPath(); g.arc(x, y, r.r, 0, TAU); g.lineWidth = (r.w || 5) * 3; g.strokeStyle = CB.rgba(r.col || [255, 100, 64], 0.22); g.stroke(); g.lineWidth = r.w || 5; g.strokeStyle = CB.rgba(r.col || [255, 100, 64], 0.95); g.stroke(); g.restore(); }
    const heads = [];
    for (const pn of o.pen || []) { const pts = pn.pts.map(([lo, la]) => P(lo, la)), head = CU.penLine(pts, pn); if (pn.ball && head) heads.push([pn, head]); }
    for (const ic of o.icons || []) {
      if (ic.a <= 0) continue; let lon = ic.lon, lat = ic.lat, ang = ic.ang || 0;
      if (ic.from) { lon = ic.from[0] + (ic.to[0] - ic.from[0]) * ic.k; lat = ic.from[1] + (ic.to[1] - ic.from[1]) * ic.k; const [x0, y0] = P(ic.from[0], ic.from[1]), [x1, y1] = P(ic.to[0], ic.to[1]); ang = Math.atan2(y1 - y0, x1 - x0); }
      const [x, y] = P(lon, lat);
      if (ic.kind === 'destroyer' || ic.kind === 'freighter' || ic.kind === 'tanker') CB.drawShip(g, { kind: ic.kind, x, y, s: ic.s, dir: ic.dir || (Math.cos(ang) >= 0 ? 1 : -1), alpha: ic.a, stripes: ic.stripes, accent: ic.accent, bob: Math.sin((o.t || 0) * 1.4 + lon) * 1.5, tilt: 0, t: o.t });
      else CU.icon({ ...ic, x, y, ang, t: o.t });
    }
    for (const mk of o.marks || []) {
      if (mk.a <= 0) continue; const [tx, ty] = P(mk.lon, mk.lat), x = tx + (mk.dx || 0), y = ty + (mk.dy || 0), c = CU.who(mk.id), R = mk.R || 34, pop = 0.6 + 0.4 * Math.min(1, mk.a * 1.6);
      if (mk.dx || mk.dy) { g.save(); g.globalAlpha = Math.min(1, mk.a * 1.5); g.lineCap = 'round'; const ang = Math.atan2(y - ty, x - tx), ex = x - Math.cos(ang) * R * 0.9, ey = y - Math.sin(ang) * R * 0.9; g.beginPath(); g.moveTo(tx, ty); g.lineTo(ex, ey); g.lineWidth = 6; g.strokeStyle = 'rgba(4,13,24,0.9)'; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.stroke(); g.beginPath(); g.arc(tx, ty, 5.5, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = 'rgba(4,13,24,0.95)'; g.stroke(); g.restore(); }
      g.save(); g.globalAlpha = Math.min(1, mk.a * 1.5); g.translate(x, y); g.scale(pop, pop); CB.drawBall(g, 0, 0, R, c.flag, { id: mk.id, face: mk.face || 'neutral', gx: mk.gx || 0, gy: mk.gy || 0, color: CB.rgba(c.col.avg), sweat: mk.sweat, zombie: mk.zombie }); g.restore();
      if (mk.label) { g.save(); g.globalAlpha = Math.min(1, mk.a * 1.5); const ls = mk.ls || 0, lx = ls === 2 ? x + R + 10 : ls === 3 ? x - R - 10 : x, ly = ls === 0 ? y + R + 24 : ls === 1 ? y - R - 15 : y + 7; CB.text(g, mk.label, lx, ly, { size: 19, weight: 800, spacing: 3, align: ls === 2 ? 'left' : ls === 3 ? 'right' : 'center', fill: 'rgb(244,248,252)', stroke: 'rgba(4,13,24,0.95)', strokeW: 6 }); g.restore(); }
      for (const bb of mk.bubbles || []) CU.bubs.push({ ...bb, x, bottom: y - R * pop - 8, tailX: x, maxW: 300 });
    }
    if (o.plane && o.plane.a > 0) { const p = o.plane, [x, y] = P(p.lon, p.lat); CU.plane({ ...p, x, y }); }
    for (const [pn, head] of heads) SC.pencilBall({ id: pn.ball.id, R: pn.ball.R || 40, a: pn.ball.a, out: pn.ball.out || 0, t: o.t, lead: pn.col }, head);
    return { P };
  };

  // ---------------------------------------------------------------- a pencil line through screen points, drawn so far (o.p 0..1); returns the tip (x, y, tangent, outward normal)
  const resample = (Q, n, closed) => {
    const pts = closed ? Q.concat([Q[0]]) : Q, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = cum[cum.length - 1] || 1, out = []; let j = 0;
    for (let k = 0; k < n; k++) { const s = tot * k / (n - 1); while (j < pts.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]); }
    return out;
  };
  CU.penLine = (Q, o) => {
    const p = C(o.p), a = o.a ?? 1; if (p <= 0 || a <= 0 || Q.length < 2) return null;
    const n = 180, R = resample(Q, n, !!o.closed), seed = o.seed || 1, w = o.w || 6, col = o.col || [150, 222, 255], gl = o.glow || [62, 142, 192];
    const X = new Float32Array(n), Y = new Float32Array(n), T = [], N = [];
    for (let i = 0; i < n; i++) { const A = R[Math.max(0, i - 1)], B = R[Math.min(n - 1, i + 1)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; T.push([dx / l, dy / l]); N.push([dy / l * (o.flip ? -1 : 1), -dx / l * (o.flip ? -1 : 1)]); }
    for (let i = 0; i < n; i++) { const d = (1.6 * Math.sin(i * 0.43 + seed) + 0.9 * Math.sin(i * 1.07 + seed * 2.1)); X[i] = R[i][0] + N[i][0] * d; Y[i] = R[i][1] + N[i][1] * d; }
    const f = p * (n - 1), m = Math.floor(f), fr = f - m;
    const trace = (dx = 0, dy = 0) => { g.beginPath(); for (let i = 0; i <= m; i++) { if (i) g.lineTo(X[i] + dx, Y[i] + dy); else g.moveTo(X[i] + dx, Y[i] + dy); } if (p < 1 && m < n - 1) g.lineTo(X[m] + (X[m + 1] - X[m]) * fr + dx, Y[m] + (Y[m + 1] - Y[m]) * fr + dy); else if (o.closed && p >= 1) g.closePath(); };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = a;
    trace(); g.lineWidth = w * 3.4; g.strokeStyle = CB.rgba(gl, 0.3); g.stroke();
    trace(); g.lineWidth = w; g.strokeStyle = CB.rgba(col, 0.96); g.stroke();
    trace(N[0][0] * w * 0.35, N[0][1] * w * 0.35); g.lineWidth = Math.max(1.2, w * 0.4); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke();
    g.restore();
    const k0 = Math.min(m, n - 1), k1 = Math.min(m + 1, n - 1);
    return { x: X[k0] + (X[k1] - X[k0]) * fr, y: Y[k0] + (Y[k1] - Y[k0]) * fr, tx: T[k0][0], ty: T[k0][1], nx: N[k0][0], ny: N[k0][1] };
  };

  // ---------------------------------------------------------------- the U-2 (seen from above): a sticker with the ball seated where the cockpit is
  const sticker = (shapes, lw = 8, white = 18) => {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const s of shapes) { g.strokeStyle = '#fff'; g.lineWidth = white; g.stroke(s.path); }
    for (const s of shapes) { g.strokeStyle = '#06080c'; g.lineWidth = lw; g.stroke(s.path); }
    for (const s of shapes) { g.save(); g.clip(s.path); g.fillStyle = s.fill; g.fillRect(-400, -400, 800, 800); g.restore(); }
    g.restore();
  };
  const rrect = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  // o: { x, y, ang, s, a, ball {id, flag, face, gx, gy, R, color} }
  CU.plane = (o) => {
    g.save(); g.globalAlpha = o.a ?? 1; g.translate(o.x, o.y); g.rotate(o.ang || 0); g.scale(o.s || 1, o.s || 1);
    const poly = (pts) => { const q = new Path2D(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); return q; };
    sticker([{ path: poly([[10, -172], [20, -10], [20, 10], [10, 172], [-40, 164], [-64, 10], [-64, -10], [-40, -164]]), fill: 'rgb(138,148,164)' }, { path: poly([[-152, -60], [-128, -54], [-128, 54], [-152, 60]]), fill: 'rgb(138,148,164)' },
      { path: rrect(-176, -13, 272, 26, 13), fill: 'rgb(86,98,116)' }, { path: rrect(-22, -122, 46, 15, 7), fill: 'rgb(86,98,116)' }, { path: rrect(-22, 107, 46, 15, 7), fill: 'rgb(86,98,116)' }], 9, 20);
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-30, -150, 6, 300);
    if (o.ball) { const b = o.ball; CB.drawBall(g, 30, 0, b.R || 30, b.flag, { id: b.id, face: b.face || 'neutral', gx: b.gx ?? 0.4, gy: b.gy || 0, color: b.color }); }
    g.restore();
  };

  // ---------------------------------------------------------------- the sea (side-on face-offs): sky, sea, ships with a ball in each, plates, dice, pills, stamps, bubbles
  const CLOUDS = [[240, 205, 270, 56], [630, 267, 260, 50], [1030, 152, 270, 50], [1410, 205, 270, 52], [1800, 262, 260, 50], [60, 140, 220, 44], [1700, 130, 200, 40]];
  CU.sea = (Z) => {
    const t = Z.t || 0, sk = g.createLinearGradient(0, 0, 0, 400); sk.addColorStop(0, 'rgb(38,56,82)'); sk.addColorStop(0.5, 'rgb(99,122,146)'); sk.addColorStop(0.85, 'rgb(150,175,194)'); sk.addColorStop(1, 'rgb(158,182,200)');
    g.fillStyle = sk; g.fillRect(0, 0, 1920, 400); g.fillStyle = 'rgba(112,134,156,0.92)';
    for (const [x, y, w, h] of CLOUDS) { const dx = (x + t * 4) % 2300 - 190; g.beginPath(); g.ellipse(dx, y + 30, w / 2, h / 2, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(dx + w * 0.18, y + 30 - h * 0.32, w * 0.3, h * 0.5, 0, 0, TAU); g.fill(); }
    const sg = g.createLinearGradient(0, 400, 0, 930); sg.addColorStop(0, 'rgb(35,102,139)'); sg.addColorStop(0.2, 'rgb(35,92,129)'); sg.addColorStop(0.4, 'rgb(25,76,110)'); sg.addColorStop(0.6, 'rgb(29,82,116)'); sg.addColorStop(0.82, 'rgb(19,62,89)'); sg.addColorStop(1, 'rgb(13,45,69)');
    g.fillStyle = sg; g.fillRect(0, 400, 1920, 530); g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const y = 418 + i * 17 + i * i * 0.5, ph = CB.hash(i + 3) * 6, amp = 2 + i * 0.12, a = 0.5 - i * 0.025; g.strokeStyle = `rgba(52,118,152,${Math.max(0.12, a)})`; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = y + amp * Math.sin(x / 150 + ph + t * (0.5 + 0.03 * i)); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke(); }
    g.strokeStyle = 'rgba(176,214,236,0.85)'; g.lineWidth = 3.2; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = 641 + 3 * Math.sin(x / 120 + t * 1.1); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke();
    for (const s of Z.ships || []) CB.drawShip(g, { ...s, t });
    for (const p of Z.plates || []) {
      if ((p.alpha ?? 1) <= 0) continue; g.save(); g.globalAlpha = p.alpha ?? 1;
      const ps = p.size || 25, tw = CB.measure(g, p.text, { size: ps, weight: 800, spacing: 1.2 }), w = Math.round(tw + 40), x0 = p.x - w / 2, ph = ps > 22 ? 48 : 38;
      CB.rr(g, x0, p.y - ph / 2, w, ph, 9); g.fillStyle = 'rgba(8,20,32,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(58,78,98)'; g.stroke();
      CB.text(g, p.text, p.x, p.y + ps * 0.36, { size: ps, weight: 800, spacing: 1.2, align: 'center', fill: p.dim ? 'rgb(160,172,184)' : '#fff' }); g.restore();
    }
    for (const d of Z.dice || []) { g.save(); g.globalAlpha = d.alpha ?? 1; const c = CU.who(d.id), dark = c.col.dom.map((x) => x.slice(0, 3)).filter((x) => CB.lum(x) < 185); CB.drawD20(g, d.x, d.y, d.value, d.p, { size: d.size || 50, pal: dark.length >= 2 ? dark : [CB.shade(dark[0] || [120, 40, 50], 1.3), dark[0] || [120, 40, 50], CB.shade(dark[0] || [120, 40, 50], 0.7)], dim: d.dim, glow: d.glow, scale: d.scale, seed: d.seed, numA: d.numA }); g.restore(); }
    for (const l of Z.lines || []) {
      if ((l.alpha ?? 1) <= 0) continue; g.save(); g.globalAlpha = l.alpha ?? 1; const sz = l.size || 26, tw = CB.measure(g, l.text, { size: sz, weight: 800, spacing: 0.8 }), w = Math.round(tw + 44), x0 = l.x - w / 2;
      CB.rr(g, x0, l.y - 25, w, 50, 9); g.fillStyle = l.win ? 'rgb(54,58,46)' : 'rgba(8,20,32,0.94)'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = l.win ? 'rgb(255,208,90)' : 'rgb(60,80,100)'; g.stroke();
      CB.text(g, l.text, l.x, l.y + 9, { size: sz, weight: 800, spacing: 0.8, align: 'center', fill: '#fff' }); g.restore();
    }
    for (const st of Z.stamps || []) { if (st.a <= 0) continue; g.save(); g.globalAlpha = st.a; g.translate(st.x, st.y); g.rotate(st.rot || 0); g.scale(st.s, st.s); CB.text(g, st.text, 0, 0, { size: st.size || 96, weight: 900, spacing: 4, align: 'center', fill: st.fill || 'rgb(255,168,60)', stroke: '#fff', strokeW: 14, shadow: 'rgba(0,0,0,0.5)', shadowBlur: 14 }); g.restore(); }
    for (const b of Z.bubbles || []) CU.bubs.push({ ...b, maxW: b.maxW || 420 });
  };

  // ---------------------------------------------------------------- the cabinet room
  const clockHands = (cx, cy, r, h, m, s) => {
    const hand = (ang, len, w, col) => { g.save(); g.translate(cx, cy); g.rotate(ang); g.lineCap = 'round'; g.strokeStyle = '#06080c'; g.lineWidth = w + 5; g.beginPath(); g.moveTo(-len * 0.14, 0); g.lineTo(len, 0); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore(); };
    hand((h % 12 + m / 60) / 12 * TAU - Math.PI / 2, r * 0.5, 8, '#f2efe6'); hand(m / 60 * TAU - Math.PI / 2, r * 0.76, 6, '#f2efe6'); hand(s / 60 * TAU - Math.PI / 2, r * 0.82, 3, 'rgb(235,70,60)');
    g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fillStyle = 'rgb(235,70,60)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke();
  };
  // R: { t, clock {h, m, s}, ball {id, face, gx, gy, sqx, sqy, sweat}, cards [{x, text, k, rise, a, col}], marks {q, ex} (0..1 pops), bubble, usaFlag }
  CU.room = (R) => {
    const t = R.t || 0;
    let gr = g.createLinearGradient(0, 0, 0, 660); gr.addColorStop(0, 'rgb(62,76,102)'); gr.addColorStop(1, 'rgb(44,56,78)'); g.fillStyle = gr; g.fillRect(0, 0, 1920, 670);
    g.fillStyle = 'rgb(33,41,58)'; g.fillRect(0, 468, 1920, 210); g.fillStyle = 'rgb(84,98,124)'; g.fillRect(0, 464, 1920, 6); g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 3;
    for (let x = 40; x < 1920; x += 190) g.strokeRect(x, 500, 150, 150);
    g.fillStyle = 'rgb(58,40,46)'; g.fillRect(0, 668, 1920, 262);
    // window (left): frame, four panes, sill, curtains
    g.save(); CB.rr(g, 110, 86, 300, 330, 10); g.fillStyle = '#06080c'; g.fill(); g.restore();
    const sky = g.createLinearGradient(0, 100, 0, 400); sky.addColorStop(0, 'rgb(120,172,214)'); sky.addColorStop(1, 'rgb(190,214,230)');
    for (const [x, y] of [[124, 100], [268, 100], [124, 252], [268, 252]]) { g.fillStyle = sky; g.fillRect(x, y, 132, 140); }
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(200, 180, 46, 16, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(330, 330, 54, 18, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgb(228,222,206)'; g.fillRect(96, 410, 328, 22); g.fillStyle = 'rgb(146,40,52)'; g.fillRect(60, 70, 58, 372); g.fillRect(402, 70, 58, 372);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 4; i++) { g.fillRect(70 + i * 14, 70, 4, 372); g.fillRect(412 + i * 14, 70, 4, 372); }
    // a framed photograph and the wall clock
    CB.rr(g, 560, 120, 190, 150, 6); g.fillStyle = '#06080c'; g.fill(); g.fillStyle = 'rgb(120,126,134)'; g.fillRect(572, 132, 166, 126); g.fillStyle = 'rgb(76,82,92)'; for (const [x, y, w, h] of [[590, 190, 40, 22], [650, 170, 56, 16], [610, 222, 70, 12]]) g.fillRect(x, y, w, h);
    const cx = 1330, cy = 215, r = 96;
    g.beginPath(); g.arc(cx, cy, r + 14, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(cx, cy, r + 8, 0, TAU); g.fillStyle = '#06080c'; g.fill(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = 'rgb(246,242,230)'; g.fill();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); g.lineWidth = i % 3 ? 4 : 8; g.strokeStyle = '#06080c'; g.stroke(); }
    const ck = R.clock || { h: 11, m: 45, s: 0 }; clockHands(cx, cy, r, ck.h, ck.m, ck.s);
    // the flag of the United States on a pole (right)
    { const u = M.byId.USA; g.fillStyle = '#06080c'; g.fillRect(1796, 120, 10, 520); g.beginPath(); g.arc(1801, 116, 12, 0, TAU); g.fillStyle = 'rgb(236,196,70)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke();
      const w = 230, h = 150, x = 1796 - w, y = 158; g.save(); g.beginPath(); g.moveTo(x, y); for (let i = 0; i <= 20; i++) g.lineTo(x + w * i / 20, y + 6 * Math.sin(i * 0.5 + t * 2.2) * (i / 20)); for (let i = 20; i >= 0; i--) g.lineTo(x + w * i / 20, y + h + 6 * Math.sin(i * 0.5 + t * 2.2) * (i / 20)); g.closePath(); g.clip();
      if (u && u.flag && u.flag.complete) g.drawImage(u.flag, x, y - 8, w, h + 16); g.restore(); }
    if (CU.roomDecor) CU.roomDecor(R, t);
    // the chairs and the balls behind the table (the main ball, then any visitors)
    for (const B of [R.ball, ...(R.extra || [])]) {
      const bc = CU.who(B.id), bx = B.x ?? 960, by = B.y ?? 548, BR = B.R ?? 108;
      CB.rr(g, bx - 114, by - 188, 228, 330, 54); g.fillStyle = 'rgb(30,34,48)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
      g.save(); g.translate(bx, by + BR); g.scale(B.sqx || 1, B.sqy || 1); g.translate(-bx, -(by + BR)); CB.drawBall(g, bx, by, BR, bc.flag, { id: B.id, face: B.face || 'neutral', gx: B.gx || 0, gy: B.gy || 0, sweat: B.sweat, color: CB.rgba(bc.col.avg) }); if (B.prop && CU.prop) CU.prop(B.prop, bx, by, BR, { t, ring: B.ring }); g.restore();
    }
    // the table
    const wood = g.createLinearGradient(0, 648, 0, 800); wood.addColorStop(0, 'rgb(122,84,56)'); wood.addColorStop(1, 'rgb(96,64,44)');
    g.beginPath(); g.moveTo(250, 650); g.lineTo(1670, 650); g.lineTo(1900, 806); g.lineTo(20, 806); g.closePath(); g.fillStyle = wood; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = 'rgb(70,46,34)'; g.fillRect(20, 806, 1880, 124); g.lineWidth = 6; g.strokeRect(20, 806, 1880, 124); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(260, 656, 1400, 6);
    // two photographs on the table
    for (const [x, y, rot] of [[330, 724, -0.12], [1590, 728, 0.1]]) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#fff'; g.fillRect(-70, -52, 140, 104); g.fillStyle = 'rgb(116,122,130)'; g.fillRect(-62, -44, 124, 88); g.fillStyle = 'rgb(70,76,86)'; g.fillRect(-40, -10, 30, 16); g.fillRect(4, -24, 38, 10); g.fillRect(-20, 16, 50, 8); g.strokeStyle = '#06080c'; g.lineWidth = 3; g.strokeRect(-70, -52, 140, 104); g.restore(); }
    // the three option cards
    for (const c of R.cards || []) {
      if (c.a <= 0) continue; const k = C(c.k), ang = k * Math.PI, sx = Math.abs(Math.cos(ang)), front = k >= 0.5, w = 310, h = 120, y = 728 + (1 - (c.rise ?? 1)) * 150;
      g.save(); g.globalAlpha = c.a; g.translate(c.x, y); g.scale(Math.max(0.04, sx), 1 + 0.06 * Math.sin(ang)); CB.rr(g, -w / 2, -h / 2, w, h, 12);
      g.fillStyle = front ? 'rgb(244,236,212)' : 'rgb(22,44,82)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
      if (front) { g.fillStyle = CB.rgba(c.col || [200, 60, 50]); g.fillRect(-w / 2 + 14, h / 2 - 26, w - 28, 8); CB.text(g, c.text, 0, 12, { size: 38, weight: 900, spacing: 3, align: 'center', fill: '#14101a' }); }
      else { CB.rr(g, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 8); g.lineWidth = 3; g.strokeStyle = 'rgb(236,196,70)'; g.stroke(); CB.text(g, '?', 0, 22, { size: 74, weight: 900, align: 'center', fill: 'rgb(236,196,70)' }); }
      g.restore();
    }
    // the question and exclamation marks
    const pop = (k, x, y, ch, rot) => { if (k <= 0) return; const s = 0.6 + 0.4 * (1 - Math.pow(1 - C(k), 3)) + 0.06 * Math.sin(t * 9 + x); g.save(); g.translate(x, y); g.rotate(rot + 0.05 * Math.sin(t * 7 + x)); g.scale(s, s); g.globalAlpha = C(k * 3); CB.text(g, ch, 0, 40, { size: 128, weight: 900, align: 'center', fill: 'rgb(255,214,90)', stroke: '#06080c', strokeW: 16 }); g.restore(); };
    if (CU.roomLight) CU.roomLight(R, t);
    pop((R.marks || {}).q, 1128, 340, '?', 0.18); pop((R.marks || {}).ex, 1222, 372, '!', 0.14);
    for (const b of R.bubbles || []) CU.bubs.push({ ...b, maxW: b.maxW || 380 });
    const vg = g.createRadialGradient(960, 440, 380, 960, 440, 1180); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)'); g.fillStyle = vg; g.fillRect(0, 0, 1920, 930);
  };

  // ---------------------------------------------------------------- frame furniture: the date-and-place tag and the TENSION gauge
  CU.tag = (tg) => {
    if (!tg || tg.a <= 0) return; g.save(); g.globalAlpha = tg.a; g.translate((1 - tg.a) * -30, 0);
    const w = Math.round(CB.measure(g, tg.text, { size: 28, weight: 800, spacing: 3 }) + 44);
    CB.rr(g, 30, 20, w, 56, 12); g.fillStyle = 'rgba(12,27,42,0.94)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(107,203,255)'; g.stroke();
    CB.text(g, tg.text, 52, 58, { size: 28, weight: 800, spacing: 3, fill: 'rgb(232,244,252)' }); g.restore();
  };
  CU.meter = (v) => {
    if (v == null) return; v = C(v); const x0 = 1478, y0 = 20, w = 412, h = 62; g.save();
    CB.rr(g, x0, y0, w, h, 12); g.fillStyle = 'rgba(12,27,42,0.94)'; g.fill(); g.lineWidth = 2; g.strokeStyle = v > 0.7 ? 'rgb(255,106,66)' : 'rgb(107,203,255)'; g.stroke();
    CB.text(g, 'DREAD', x0 + 22, y0 + 27, { size: 15, weight: 800, spacing: 3.9, fill: 'rgb(148,166,166)' });
    const bx = x0 + 22, by = y0 + 36, bw = w - 44, bh = 14; CB.rr(g, bx, by, bw, bh, 7); g.fillStyle = 'rgb(28,44,58)'; g.fill();
    g.save(); CB.rr(g, bx, by, bw, bh, 7); g.clip(); const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, 'rgb(96,214,138)'); gr.addColorStop(0.5, 'rgb(255,208,90)'); gr.addColorStop(1, 'rgb(255,86,60)'); g.fillStyle = gr; g.fillRect(bx, by, bw * v, bh); g.restore();
    g.fillStyle = 'rgba(4,13,20,0.9)'; for (const q of [0.25, 0.5, 0.75]) g.fillRect(bx + bw * q - 1, by, 2, bh);
    g.restore();
  };

  CU.bubs = []; CU.getRes = () => res; CU.h = { lab, sticker, rrect, clockHands, smooth };
  // ---------------------------------------------------------------- the frame
  SC.drawScene = (S, t = 0) => {
    S.t = t; g.setTransform(res, 0, 0, res, 0, 0); g.fillStyle = 'rgb(4,13,20)'; g.fillRect(0, 0, 1920, 1080);
    g.save(); g.beginPath(); g.rect(0, 0, 1920, 930); g.clip();
    if (S.shake) g.translate((CB.hash(Math.floor(t * 60)) - 0.5) * S.shake, (CB.hash(Math.floor(t * 60) + 9) - 0.5) * S.shake);
    if (S.kind === 'map') CU.map({ ...S.map, t }); else if (S.kind === 'sea') CU.sea({ ...S.sea, t }); else if (S.kind === 'room') CU.room({ ...S.room, t });
    if (S.dark) { g.fillStyle = `rgba(4,10,18,${S.dark})`; g.fillRect(0, 0, 1920, 930); }
    g.restore();
    g.fillStyle = 'rgb(32,70,102)'; g.fillRect(0, 930, 1920, 3);
    CU.tag(S.tag); CU.meter(S.meter);
    SC.caption(S.caption);
    SC.grain(g);
    if (S.white) { g.fillStyle = `rgba(255,255,255,${S.white})`; g.fillRect(0, 0, 1920, 1080); }
    if (S.fade) { g.fillStyle = `rgba(0,0,0,${S.fade})`; g.fillRect(0, 0, 1920, 1080); }
  };
})();
