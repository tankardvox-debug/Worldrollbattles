// THE COD WARS scene composer: drawScene(S, t) paints one 1920x1080 frame from a plain state object; drawFrame(t) asks the timeline (timeline-cod.js) for that state.
// Look measured from the approved 15 s preview (refs/the-cod-wars_preview15s.mp4, docs/cod-wars-refs/preview-contact-sheet.jpg).
// Scene kinds: sea (ships on the water), iceland (the island with its fishing-line ring), panel (map on the left, balls on the right), world (the whole map with a ring round every coast), card (end cards).
(function () {
  const CB = window.CB, UI = CB.UI, M = CB.Map, TAU = Math.PI * 2;
  const SC = {}; const lerpv = (a, b, t) => a + (b - a) * t;
  let canvas, g, res = 1, FLAGS = {}, BYID = {}, COLORS = {};
  const NAVY = { hud: 'rgb(10,24,37)', line: 'rgb(32,70,102)', cap: 'rgb(4,13,20)' };
  const CYAN = [107, 203, 255], GREY = 'rgb(148,166,166)', GOLD = [255, 208, 90];

  window.init = async ({ world, colors, film, res: r }) => {
    res = r || 1; canvas = document.getElementById('c'); canvas.width = Math.round(1920 * res); canvas.height = Math.round(1080 * res); g = canvas.getContext('2d');
    await Promise.all(['700', '800', '900', '600'].map((w) => document.fonts.load(`${w} 24px Inter`)));
    const loads = []; for (const c of world.countries) { if (FLAGS[c.iso2]) continue; const im = new Image(); im.src = `/flags/${c.iso2}.svg`; FLAGS[c.iso2] = im; loads.push(im.decode().catch(() => {})); }
    await Promise.all(loads);
    COLORS = colors; M.init(world, FLAGS, colors); for (const c of M.countries) BYID[c.id] = c;
    CB.style.community = false;     // the films use the round ball; the country designs (UK top hat and monocle) still draw because every ball is given its id
    if (film && window.FilmTimeline) window.FilmTimeline.init(film, { M, FLAGS, colors, BYID });
  };

  // ---------------------------------------------------------------- frame furniture
  SC.frame = () => {
    g.fillStyle = NAVY.hud; g.fillRect(0, 0, 1920, 93);
    g.fillStyle = NAVY.line; g.fillRect(0, 93, 1920, 3); g.fillRect(0, 930, 1920, 3);
    g.fillStyle = NAVY.cap; g.fillRect(0, 933, 1920, 147);
  };
  SC.hud = (h) => {
    if (!h) return; const a = h.alpha ?? 1; if (a <= 0) return; g.save(); g.globalAlpha = a;
    const acc = h.white ? [226, 234, 242] : (h.accent || CYAN);
    CB.rr(g, 30, 18, 420, 60, 12); g.fillStyle = 'rgb(20,35,47)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(h.white ? [230,236,242] : [135, 200, 231]); g.stroke();
    CB.text(g, h.act, 52, 42, { size: 16, weight: 800, spacing: 4.3, fill: GREY }); CB.text(g, h.name, 52, 70, { size: 29, weight: 800, spacing: 1.45, fill: CB.rgba(acc) });
    CB.text(g, 'YEAR', 490, 35, { size: 16, weight: 800, spacing: 4.4, fill: GREY }); CB.text(g, String(h.year), 490, 79, { size: 46, weight: 800, fill: 'rgb(243,242,245)' });
    CB.rr(g, 740, 14, 330, 68, 12); g.fillStyle = 'rgb(12,27,42)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba([107, 203, 255]); g.stroke();
    CB.text(g, 'FISHING LINE', 762, 38, { size: 15, weight: 800, spacing: 3.9, fill: GREY }); CB.text(g, h.nm + ' NM', 762, 77, { size: 43, weight: 800, fill: CB.rgba(CYAN) });
    CB.text(g, Math.round(h.nm * 1.852) + ' KM', 1049, 72, { size: 22, weight: 800, fill: GREY, align: 'right' });
    if (h.wires != null) {
      g.save(); g.globalAlpha = a * (h.wiresA ?? 1);
      CB.rr(g, 1110, 14, 300, 68, 12); g.fillStyle = 'rgb(33,28,36)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(214,82,58)'; g.stroke();
      CB.text(g, 'TRAWL WIRES CUT', 1132, 38, { size: 15, weight: 800, spacing: 3.9, fill: GREY }); CB.text(g, String(h.wires), 1132, 77, { size: 43, weight: 900, fill: 'rgb(255,106,66)' }); g.restore();
    }
    g.restore();
  };
  SC.caption = (c) => { if (c && c.alpha > 0) UI.caption(g, c.text, c); };
  SC.grain = (g0) => {
    const w = canvas.width, h = canvas.height;
    if (!SC._grain || SC._grain.w !== w) {
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const up = mk(), dn = mk(), gu = up.getContext('2d'), gd = dn.getContext('2d'), iu = gu.createImageData(w, h), id = gd.createImageData(w, h);
      let st = 0x9e3779b9 >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let q = st; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
      const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      for (let y = 0; y < h; y++) { const sg = 1.6 * (y / res >= 933 ? 0.9 : 1); for (let x = 0; x < w; x++) { const n = Math.round(gauss() * sg), i = (y * w + x) * 4; iu.data[i + 3] = 255; id.data[i + 3] = 255; if (n > 0) iu.data[i] = iu.data[i + 1] = iu.data[i + 2] = n; else if (n < 0) id.data[i] = id.data[i + 1] = id.data[i + 2] = -n; } }
      gu.putImageData(iu, 0, 0); gd.putImageData(id, 0, 0); SC._grain = { w, up, dn };
    }
    g0.save(); g0.setTransform(1, 0, 0, 1, 0, 0); g0.globalAlpha = 1; g0.globalCompositeOperation = 'lighter'; g0.drawImage(SC._grain.up, 0, 0); g0.globalCompositeOperation = 'difference'; g0.drawImage(SC._grain.dn, 0, 0); g0.restore();
  };

  // ---------------------------------------------------------------- navy panel with the faint dot grid (map scenes, Iceland scene)
  SC.navy = (x, y, w, h, cx, cy) => {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.62); gr.addColorStop(0, 'rgb(19,58,88)'); gr.addColorStop(1, 'rgb(8,28,48)');
    g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.045)';
    for (let yy = y + 20; yy < y + h; yy += 40) for (let xx = x + 20; xx < x + w; xx += 40) g.fillRect(xx - 1, yy - 1, 2, 2);
  };


  // ---------------------------------------------------------------- pencil lines: every line on the map is drawn by a ball holding a coloured pencil
  const LANDLOCKED = new Set('AFG AND ARM AUT AZE BLR BTN BOL BWA BFA BDI CAF TCD CZE SWZ ETH HUN KAZ XKX KGZ LAO LSO LIE LUX MWI MLI MDA MNG NPL MKD NER PRY RWA SMR SRB SVK SSD CHE TJK TKM UGA UZB VAT ZMB ZWE'.split(' '));
  SC.coastal = (c) => c.un && !LANDLOCKED.has(c.id);
  SC.penD = (nm, Iw) => Math.max(6, (22 + 30 * Math.sqrt(Math.max(nm, 0) / 12)) * Iw / 740);   // distance of the line from the coast in screen px, scaled to how big Iceland is on screen
  const OUTL = {};
  const outlineOf = (id) => {
    if (OUTL[id]) return OUTL[id];
    const c = M.byId[id], N = 200; let P = c.c.polys[c.c.main].rings[0].map(([lo, la]) => M.proj(lo, la));
    if (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9) P.pop();
    const m = P.length, cum = [0]; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const tot = cum[m] || 1; let Q = [], j = 0;
    for (let k = 0; k < N; k++) { const sd = tot * k / N; while (j < m - 1 && cum[j + 1] < sd) j++; const a = P[j], b = P[(j + 1) % m], f = (sd - cum[j]) / ((cum[j + 1] - cum[j]) || 1); Q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    const w = Math.max(2, Math.round(N * 0.045));
    for (let pass = 0; pass < 3; pass++) { const R = []; for (let i = 0; i < N; i++) { let x = 0, y = 0; for (let k = -w; k <= w; k++) { const q = Q[(i + k + N) % N]; x += q[0]; y += q[1]; } R.push([x / (2 * w + 1), y / (2 * w + 1)]); } Q = R; }
    let A = 0; for (let i = 0; i < N; i++) { const a = Q[i], b = Q[(i + 1) % N]; A += a[0] * b[1] - b[0] * a[1]; }
    if (A < 0) Q = Q.slice().reverse();                                   // clockwise on screen
    let top = 0; for (let i = 1; i < N; i++) if (Q[i][1] < Q[top][1]) top = i; Q = Q.slice(top).concat(Q.slice(0, top));   // start at the top
    const T = [], Nn = []; for (let i = 0; i < N; i++) { const a = Q[(i - 1 + N) % N], b = Q[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; T.push([dx / l, dy / l]); Nn.push([dy / l, -dx / l]); }
    return (OUTL[id] = { P: Q, T, N: Nn, n: N });
  };
  const penGeom = (id, ox, oy, z, d, seed) => {
    const O = outlineOf(id), n = O.n, X = new Float32Array(n), Y = new Float32Array(n), amp = Math.min(1, d / 14);
    for (let i = 0; i < n; i++) { const dd = d + (1.5 * Math.sin(i * 0.43 + seed) + 0.9 * Math.sin(i * 1.07 + seed * 2.1)) * amp; X[i] = ox + O.P[i][0] * z + O.N[i][0] * dd; Y[i] = oy + O.P[i][1] * z + O.N[i][1] * dd; }
    return { X, Y, n, O };
  };
  // draw the line drawn so far (o.p 0..1) in screen space; returns where the pencil tip is
  SC.pencilLine = (o) => {
    const p = Math.max(0, Math.min(1, o.p)), a = o.a ?? 1; if (p <= 0 || a <= 0) return null;
    const col = o.col || [150, 222, 255], gl = o.glow || [62, 142, 192], w = o.w || 5, G = penGeom(o.id, o.ox, o.oy, o.z, o.d, o.seed || 1), n = G.n, f = p * n, m = Math.floor(f);
    const trace = (X, Y) => { g.beginPath(); const last = p >= 1 ? n : m; for (let i = 0; i <= last; i++) { const k = i % n; if (i) g.lineTo(X[k], Y[k]); else g.moveTo(X[k], Y[k]); } if (p < 1) { const a1 = m % n, b1 = (m + 1) % n, fr = f - m; g.lineTo(X[a1] + (X[b1] - X[a1]) * fr, Y[a1] + (Y[b1] - Y[a1]) * fr); } else g.closePath(); };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    trace(G.X, G.Y); g.lineWidth = w * 3.4; g.strokeStyle = CB.rgba(gl, 0.3 * a); g.stroke();
    trace(G.X, G.Y); g.lineWidth = w; g.strokeStyle = CB.rgba(col, 0.96 * a); g.stroke();
    const G2 = penGeom(o.id, o.ox, o.oy, o.z, o.d + w * 0.35, (o.seed || 1) + 3.7); trace(G2.X, G2.Y); g.lineWidth = Math.max(1.2, w * 0.4); g.strokeStyle = `rgba(255,255,255,${0.5 * a})`; g.stroke();
    g.restore();
    const k0 = m % n, k1 = (m + 1) % n, fr = f - m, O = G.O;
    return { x: G.X[k0] + (G.X[k1] - G.X[k0]) * fr, y: G.Y[k0] + (G.Y[k1] - G.Y[k0]) * fr, tx: O.T[k0][0], ty: O.T[k0][1], nx: O.N[k0][0], ny: O.N[k0][1] };
  };
  const drawPencil = (x, y, ang, L, lead) => {
    const W = Math.max(5, L * 0.16), h = W / 2;
    g.save(); g.translate(x, y); g.rotate(ang); g.lineJoin = 'round';
    const body = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-L * 0.16, -h); g.lineTo(-L, -h); g.lineTo(-L, h); g.lineTo(-L * 0.16, h); g.closePath(); };
    const kk = Math.min(1, L / 90); body(); g.lineWidth = 2.4 + 4.6 * kk; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 1.3 + 2.3 * kk; g.strokeStyle = '#06080c'; g.stroke();
    g.fillStyle = 'rgb(255,128,150)'; g.fillRect(-L, -h, L * 0.1, W);
    g.fillStyle = 'rgb(196,202,212)'; g.fillRect(-L * 0.9, -h, L * 0.07, W);
    g.fillStyle = 'rgb(255,201,52)'; g.fillRect(-L * 0.83, -h, L * 0.67, W);
    g.fillStyle = 'rgb(222,152,30)'; g.fillRect(-L * 0.83, h * 0.3, L * 0.67, h * 0.7);
    g.fillStyle = 'rgb(240,206,160)'; g.beginPath(); g.moveTo(-L * 0.16, -h); g.lineTo(0, 0); g.lineTo(-L * 0.16, h); g.closePath(); g.fill();
    g.fillStyle = CB.rgba(lead); g.beginPath(); g.moveTo(-L * 0.065, -h * 0.4); g.lineTo(0, 0); g.lineTo(-L * 0.065, h * 0.4); g.closePath(); g.fill();
    body(); g.lineWidth = 1.2 + 2 * kk; g.strokeStyle = '#06080c'; g.stroke();
    g.restore();
  };
  // the ball that holds the pencil: it trails behind the tip, outside the line, and watches what it draws
  SC.pencilBall = (o, head) => {
    if (!head || !(o.a > 0) || !(o.R > 0)) return; const R = o.R, L = R * (o.small ? 1.7 : 2.1) + (o.small ? 5 : 14), c = BYID[o.id];
    let ux = -head.nx * 0.62 + head.tx * 0.78, uy = -head.ny * 0.62 + head.ty * 0.78; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const bx = head.x - ux * (L + R * 0.78) + head.nx * (o.out || 0), by = head.y - uy * (L + R * 0.78) + head.ny * (o.out || 0) + Math.sin((o.t || 0) * 9 + 1.3) * R * 0.05;
    g.save(); g.globalAlpha *= o.a;
    CB.drawBall(g, bx, by, R, c ? c.flag : null, { id: o.id, face: 'neutral', gx: ux * 0.55, gy: uy * 0.55, color: c ? CB.rgba(c.col.avg) : '#888' });
    drawPencil(head.x + head.nx * (o.out || 0), head.y + head.ny * (o.out || 0), Math.atan2(uy, ux), L, o.lead || [150, 222, 255]);
    g.restore();
  };

  // ---------------------------------------------------------------- the world: flags on land, a lit ring round every coast
  // o: { x, y, w, h (the window), cam {cx, cy, z} (map base coords), ring 0..1, ringPx, states {ID: {glow, outline, ring}}, t }
  SC.world = (o) => {
    g.save(); g.beginPath(); g.rect(o.x, o.y, o.w, o.h); g.clip();
    SC.navy(o.x, o.y, o.w, o.h, o.x + o.w / 2, o.y + o.h / 2);
    const z = o.cam.z, ox = o.x + o.w / 2 - o.cam.cx * z, oy = o.y + o.h / 2 - o.cam.cy * z, st = o.states || {}, hair = 1.3 / z, ringPx = (o.ringPx || 20) / z, list = [], discs = [];
    for (const c of M.countries) {
      const b = c.allbb, sx0 = ox + b[0] * z, sx1 = ox + b[2] * z, sy0 = oy + b[1] * z, sy1 = oy + b[3] * z;
      if (sx1 < o.x - 60 || sx0 > o.x + o.w + 60 || sy1 < o.y - 60 || sy0 > o.y + o.h + 60) continue; list.push(c);
    }
    g.save(); g.setTransform(res * z, 0, 0, res * z, res * ox, res * oy); g.lineJoin = 'round';
    for (const pl of o.pencil || []) { const c = M.byId[pl.id]; if (!c) continue; g.save(); g.setTransform(res, 0, 0, res, 0, 0); pl._head = SC.pencilLine({ ...pl, ox, oy, z, d: pl.d ?? 10, w: pl.w ?? 3 }); g.restore(); }
    const ringA = o.ring ?? 0;
    {
      for (const c of list) { const k = st[c.id] && st[c.id].ring != null ? st[c.id].ring : ringA; if (k <= 0) continue; g.lineWidth = ringPx; g.strokeStyle = `rgba(62,142,192,${0.62 * k})`; g.stroke(c.allPath); }
      for (const c of list) { const k = st[c.id] && st[c.id].ring != null ? st[c.id].ring : ringA; if (k <= 0) continue; g.lineWidth = ringPx * 0.16; g.strokeStyle = `rgba(150,222,255,${0.95 * k})`; g.stroke(c.allPath); }
    }
    for (const c of list) {
      const mb = c.bb;
      if (!c.un) { g.fillStyle = 'rgb(47,36,47)'; g.fill(c.allPath); }
      else {
        if (c.flag && c.flag.complete && c.flag.naturalWidth) { g.save(); g.clip(c.mainPath); g.drawImage(c.flag, mb[0], mb[1], Math.max(mb[2] - mb[0], 0.5), Math.max(mb[3] - mb[1], 0.5)); g.restore(); }
        else { g.fillStyle = CB.rgba(c.col.avg); g.fill(c.mainPath); }
        if (c.hasOthers) { g.fillStyle = CB.rgba(c.col.avg); g.fill(c.otherPath); }
      }
      g.lineWidth = hair; g.strokeStyle = 'rgba(14,26,40,0.9)'; g.stroke(c.allPath);
      if (c.un && Math.max((mb[2] - mb[0]) * z, (mb[3] - mb[1]) * z) < 11) discs.push(c);
    }
    for (const c of list) { const s = st[c.id]; if (s && (s.glow || s.outline)) { const gl = s.glow ?? 1, oc = s.outline || [255, 214, 90]; g.save(); g.shadowColor = CB.rgba(oc, 0.9 * gl); g.shadowBlur = 20 * gl * res; g.lineWidth = 2.6 / z; g.strokeStyle = CB.rgba(oc, 0.95); g.stroke(c.allPath); g.restore(); } }
    g.restore(); g.setTransform(res, 0, 0, res, 0, 0);
    for (const c of discs) { const x = ox + c.anchor[0] * z, y = oy + c.anchor[1] * z; if (x < o.x - 12 || x > o.x + o.w + 12 || y < o.y - 12 || y > o.y + o.h + 12) continue; M.disc(g, c, x, y, 5.2); }
    g.restore();
    return { sx: (x) => ox + x * z, sy: (y) => oy + y * z, pt: (id) => { const c = M.byId[id]; return [ox + c.anchor[0] * z, oy + c.anchor[1] * z]; } };
  };

  // ---------------------------------------------------------------- Iceland with its ring (act title and opening)
  SC.iceland = (S) => {
    const I = S.iceland, c = M.byId.ISL, mb = c.bb, w0 = mb[2] - mb[0], h0 = mb[3] - mb[1], k = (I.w || 740) / w0, cx = I.cx ?? 1157, cy = I.cy ?? 548, K = k * (I.s || 1);
    SC.navy(0, 96, 1920, 834, 960, 520);
    g.save(); g.translate(cx, cy); g.scale(K, K); g.translate(-(mb[0] + mb[2]) / 2, -(mb[1] + mb[3]) / 2); g.lineJoin = 'round';
    g.save(); g.clip(c.mainPath); g.drawImage(c.flag, mb[0], mb[1], w0, h0); g.restore();
    g.lineWidth = 2 / K; g.strokeStyle = 'rgba(14,26,40,0.9)'; g.stroke(c.mainPath);
    g.restore();
    // the line: drawn in coloured pencil, round the coast, by a ball that holds the pencil
    const ox = cx - (mb[0] + mb[2]) / 2 * K, oy = cy - (mb[1] + mb[3]) / 2 * K, Iw = w0 * K, al = I.alarm || 0, m3 = (a1, b1) => Math.round(lerpv(a1, b1, al)), heads = [];
    for (const r of I.rings || []) { const head = SC.pencilLine({ id: 'ISL', ox, oy, z: K, d: SC.penD(r.nm, Iw), p: r.p, a: r.a, w: r.w, seed: 1 + r.nm * 0.01, col: [m3(150, 255), m3(222, 160), m3(255, 130)], glow: [m3(62, 214), m3(142, 78), m3(192, 62)] }); if (r.ball) heads.push([r.ball, head]); }
    if (I.alarm) { g.fillStyle = `rgba(150,56,56,${0.3 * I.alarm})`; g.fillRect(0, 96, 1920, 834); }
    if (I.title) { const a = I.title.a ?? 1; CB.text(g, I.title.text, 960, I.title.y || 175, { size: 40, weight: 900, spacing: 15, align: 'center', fill: `rgba(238,246,255,${a})`, shadow: `rgba(120,200,255,${0.8 * a})`, shadowBlur: 22 }); }
    for (const s of S.ships || []) CB.drawShip(g, s);
    for (const [b, head] of heads) SC.pencilBall({ id: 'ISL', R: 44, a: b.a, out: b.out, t: S.t, lead: [m3(150, 255), m3(222, 160), m3(255, 130)] }, head);
  };

  // ---------------------------------------------------------------- the sea
  const CLOUDS = [[240, 205, 270, 56], [630, 267, 260, 50], [1030, 152, 270, 50], [1410, 205, 270, 52], [1800, 262, 260, 50], [60, 140, 220, 44], [1700, 130, 200, 40]];
  SC.sea = (S) => {
    const Z = S.sea, t = S.t || 0;
    // sky
    const sk = g.createLinearGradient(0, 96, 0, 400); sk.addColorStop(0, 'rgb(46,66,92)'); sk.addColorStop(0.35, 'rgb(99,122,146)'); sk.addColorStop(0.7, 'rgb(106,138,165)'); sk.addColorStop(0.93, 'rgb(150,175,194)'); sk.addColorStop(1, 'rgb(158,182,200)');
    g.fillStyle = sk; g.fillRect(0, 96, 1920, 304);
    g.fillStyle = 'rgba(112,134,156,0.92)';
    for (const [x, y, w, h] of CLOUDS) { const dx = (x + t * 4) % 2300 - 190; g.beginPath(); g.ellipse(dx, y, w / 2, h / 2, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(dx + w * 0.18, y - h * 0.32, w * 0.3, h * 0.5, 0, 0, TAU); g.fill(); }
    // headland
    if (Z.mountain) {
      g.save(); const side = Z.mountain === 'R' ? -1 : 1; g.translate(side > 0 ? 0 : 1920, 0); g.scale(side, 1);
      g.beginPath(); g.moveTo(0, 345); g.lineTo(70, 362); g.lineTo(140, 318); g.lineTo(208, 352); g.lineTo(330, 392); g.lineTo(346, 400); g.lineTo(0, 402); g.closePath(); g.fillStyle = 'rgb(20,41,62)'; g.fill();
      g.beginPath(); g.moveTo(118, 330); g.lineTo(140, 317); g.lineTo(165, 336); g.lineTo(150, 332); g.lineTo(138, 340); g.closePath(); g.fillStyle = 'rgb(214,226,236)'; g.fill(); g.restore();
    }
    // sea
    const sg = g.createLinearGradient(0, 400, 0, 930); sg.addColorStop(0, 'rgb(35,102,139)'); sg.addColorStop(0.2, 'rgb(35,92,129)'); sg.addColorStop(0.4, 'rgb(25,76,110)'); sg.addColorStop(0.6, 'rgb(29,82,116)'); sg.addColorStop(0.82, 'rgb(19,62,89)'); sg.addColorStop(1, 'rgb(13,45,69)');
    g.fillStyle = sg; g.fillRect(0, 400, 1920, 530);
    g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const y = 418 + i * 17 + i * i * 0.5, ph = CB.hash(i + 3) * 6, amp = 2 + i * 0.12, a = 0.5 - i * 0.025; g.strokeStyle = `rgba(52,118,152,${Math.max(0.12, a)})`; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = y + amp * Math.sin(x / 150 + ph + t * (0.5 + 0.03 * i)); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke(); }
    // the surface the ships sit on
    g.strokeStyle = 'rgba(176,214,236,0.85)'; g.lineWidth = 3.2; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = 641 + 3 * Math.sin(x / 120 + t * 1.1); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke();
    if (Z.place && Z.placeA !== 0) CB.text(g, Z.place, 40, 136, { size: 21, weight: 800, spacing: 5, fill: `rgba(206,220,232,${0.85 * (Z.placeA ?? 1)})` });
    // the title: huge pale letters in the sea behind the ships, then the white glowing title in front
    if (Z.title && Z.title.back > 0) { g.save(); g.globalAlpha = 0.2 * Z.title.back; CB.text(g, 'COD WARS', 960, 700, { size: 420, weight: 900, spacing: 6, align: 'center', fill: 'rgb(170,214,240)' }); g.restore(); }
    if (Z.fish) { g.save(); g.globalAlpha = Z.fish.a ?? 1; g.translate(Z.fish.x, Z.fish.y); g.fillStyle = 'rgba(190,200,196,0.9)'; g.strokeStyle = 'rgba(40,52,60,0.9)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, 38, 15, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(34, 0); g.lineTo(58, -17); g.lineTo(58, 17); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    for (const s of Z.ships || []) CB.drawShip(g, { ...s, t });
    // name plates, dice, the duel lines
    for (const p of Z.plates || []) {
      if ((p.alpha ?? 1) <= 0) continue; g.save(); g.globalAlpha = p.alpha ?? 1;
      const ps = p.size || 25, tw = CB.measure(g, p.text, { size: ps, weight: 800, spacing: 1.2 }), w = Math.round(tw + 40), x0 = p.x - w / 2, ph = ps > 22 ? 48 : 38;
      CB.rr(g, x0, p.y - ph / 2, w, ph, 9); g.fillStyle = 'rgba(8,20,32,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(58,78,98)'; g.stroke();
      CB.text(g, p.text, p.x, p.y + ps * 0.36, { size: ps, weight: 800, spacing: 1.2, align: 'center', fill: p.dim ? 'rgb(160,172,184)' : '#fff' });
      if (p.underdog) { const uw = 150; CB.rr(g, x0 + w + 6, p.y - 19, uw, 38, 8); g.fillStyle = 'rgba(58,46,16,0.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(214,168,64)'; g.stroke(); CB.text(g, 'UNDERDOG', x0 + w + 6 + uw / 2, p.y + 6, { size: 16, weight: 800, spacing: 3.4, align: 'center', fill: 'rgb(244,200,84)' }); }
      g.restore();
    }
    for (const d of Z.dice || []) { g.save(); g.globalAlpha = d.alpha ?? 1; const c = BYID[d.id]; CB.drawD20(g, d.x, d.y, d.value, d.p, { size: d.size || 50, pal: c ? c.col.dom.map((x) => x.slice(0, 3)) : d.pal, dim: d.dim, glow: d.glow, scale: d.scale, seed: d.seed, numA: d.numA }); g.restore(); }
    for (const l of Z.lines || []) {
      if ((l.alpha ?? 1) <= 0) continue; g.save(); g.globalAlpha = l.alpha ?? 1; const sz = l.size || 26, tw = CB.measure(g, l.text, { size: sz, weight: 800, spacing: 0.8 }), w = Math.round(tw + 44), x0 = l.x - w / 2;
      CB.rr(g, x0, l.y - 25, w, 50, 9); g.fillStyle = l.win ? 'rgb(54,58,46)' : 'rgba(8,20,32,0.94)'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = l.win ? CB.rgba(GOLD) : 'rgb(60,80,100)'; g.stroke();
      CB.text(g, l.text, l.x, l.y + 9, { size: sz, weight: 800, spacing: 0.8, align: 'center', fill: '#fff' }); g.restore();
    }
    for (const st of Z.stamps || []) { if (st.a <= 0) continue; g.save(); g.globalAlpha = st.a; g.translate(st.x, st.y); g.rotate(st.rot || 0); g.scale(st.s, st.s); CB.text(g, st.text, 0, 0, { size: 78, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,92,60)', stroke: '#fff', strokeW: 12, shadow: 'rgba(0,0,0,0.5)', shadowBlur: 14 }); g.restore(); }
    for (const b of Z.bubbles || []) CB.drawBubble(g, b.text, b.x, b.bottom, b.tailX ?? b.x, { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, minX: 30, maxX: 1890, maxW: b.maxW || 420 });
    if (Z.title && Z.title.front > 0) {
      const a = Z.title.front; g.save(); g.globalAlpha = a; g.translate(960, 600); g.scale(Z.title.sc || 1, Z.title.sc || 1); g.translate(-960, -600);
      CB.text(g, 'THE', 960, 510, { size: 42, weight: 900, spacing: 14, align: 'center', fill: '#fff', shadow: 'rgba(150,220,255,0.9)', shadowBlur: 18 });
      CB.text(g, 'COD WARS', 960, 640, { size: 150, weight: 900, spacing: 4, align: 'center', fill: '#fff', shadow: 'rgba(150,220,255,0.95)', shadowBlur: 34 });
      g.restore();
    }
  };

  // ---------------------------------------------------------------- map on the left, balls on the right (the 1952 trade scene, the NATO card, Oslo)
  SC.panel = (S) => {
    const P = S.panelScene, cam = P.cam, mp = SC.world({ x: 0, y: 96, w: 1180, h: 834, cam, ring: P.ring ?? 0, ringPx: 16, states: P.states, t: S.t });
    { const ox = mp.sx(0), oy = mp.sy(0), z = mp.sx(1) - ox, mbI = BYID.ISL.bb, Iw = (mbI[2] - mbI[0]) * z, heads = [];
      g.save(); g.beginPath(); g.rect(0, 96, 1180, 834); g.clip();
      for (const r of P.pencil || []) { const head = SC.pencilLine({ id: 'ISL', ox, oy, z, d: SC.penD(r.nm, Iw), p: r.p, a: r.a, w: r.w, seed: 1 + r.nm * 0.01 }); if (r.ball) heads.push([r.ball, head]); }
      for (const [b, head] of heads) SC.pencilBall({ id: 'ISL', R: Math.max(16, Math.min(44, Iw * 0.1 + 14)), a: b.a, out: b.out, t: S.t }, head);
      g.restore(); }
    g.fillStyle = 'rgb(11,26,42)'; g.fillRect(1183, 96, 737, 834); g.fillStyle = NAVY.line; g.fillRect(1180, 96, 3, 834);
    for (const b of P.balls || []) {
      const A = b.alpha ?? 1; if (A <= 0) continue; const c = BYID[b.id];
      g.save(); g.globalAlpha = A; g.translate(b.x, b.y); const sc = b.s ?? 1; g.scale(sc, sc); g.translate(-b.x, -b.y);
      CB.drawBall(g, b.x + (b.dx || 0), b.y + (b.dy || 0), b.R || 66, c ? c.flag : null, { id: b.id, face: b.face || 'neutral', gx: b.gx || 0, gy: b.gy || 0, sx: b.sqx, sy: b.sqy, sweat: b.sweat, color: c ? CB.rgba(c.col.avg) : '#888' });
      g.restore();
      if (b.name !== false) CB.text(g, (c ? c.name : b.id).toUpperCase(), b.x, b.nameY || (b.y + (b.R || 66) + 36), { size: 22, weight: 800, spacing: 1.2, align: 'center', fill: `rgba(236,242,248,${A})` });
    }
    for (const b of P.bubbles || []) CB.drawBubble(g, b.text, b.x, b.bottom, b.tailX ?? b.x, { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, minX: 1200, maxX: 1905, maxW: 360 });
    if (P.badge && P.badge.a > 0) { const bx = 1090, by = 215; g.save(); g.globalAlpha = P.badge.a; g.beginPath(); g.arc(bx, by, 56, 0, TAU); g.fillStyle = 'rgb(18,48,92)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 11 : 42; g.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff'; g.fill(); CB.text(g, P.badge.text, bx, by + 84, { size: 24, weight: 900, spacing: 4, align: 'center', fill: 'rgb(210,226,244)' }); g.restore(); }
    for (const m of P.marks || []) { const p = mp.pt(m.id); g.save(); g.globalAlpha = m.a ?? 1; g.strokeStyle = CB.rgba(m.col || GOLD); g.lineWidth = 3; g.beginPath(); g.arc(p[0], p[1], 14 + 3 * Math.sin((S.t || 0) * 4), 0, TAU); g.stroke(); g.restore(); }
  };

  // ---------------------------------------------------------------- the world with a ring round every coast and balls that talk (Act 5)
  SC.worldScene = (S) => {
    const W = S.worldScene, mp = SC.world({ x: 0, y: 96, w: 1920, h: 834, cam: W.cam, ring: W.ring, ringPx: W.ringPx || 22, states: W.states, pencil: W.pencil, t: S.t });
    for (const pl of W.pencil || []) { const b = pl.ball; if (!b || !(b.a > 0) || !pl._head) continue; const c = BYID[pl.id], bb = c.bb, sz = Math.max(bb[2] - bb[0], bb[3] - bb[1]) * W.cam.z; if (sz < 30) continue; SC.pencilBall({ id: pl.id, R: Math.max(6.5, Math.min(15, sz * 0.12)), a: b.a, out: 3, t: S.t, small: true }, pl._head); }
    for (const b of W.balls || []) {
      const A = b.alpha ?? 1; if (A <= 0) continue; const c = BYID[b.id], p = mp.pt(b.id), x = p[0] + (b.dx || 0), y = p[1] + (b.dy || 0), R = b.R || 38;
      g.save(); g.globalAlpha = A; g.translate(x, y); g.scale(b.s ?? 1, b.s ?? 1); g.translate(-x, -y); CB.drawBall(g, x, y, R, c ? c.flag : null, { id: b.id, face: b.face || 'neutral', gx: b.gx || 0, sx: b.sqx, sy: b.sqy, color: c ? CB.rgba(c.col.avg) : '#888' }); g.restore();
      b._x = x; b._y = y;
    }
    for (const b of W.bubbles || []) { const bl = (W.balls || []).find((x) => x.id === b.who); if (!bl) continue; CB.drawBubble(g, b.text, bl._x + (b.ox || 0), bl._y - (bl.R || 38) - 12, bl._x, { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, minX: 30, maxX: 1890, maxW: 400 }); }
  };

  // the closing image: Iceland and Britain side by side with a fish supper between them
  SC.supper = (S) => {
    const P = S.supper; SC.navy(0, 96, 1920, 834, 960, 520);
    const k = P.tray, x = 960, y = 800; g.save(); g.globalAlpha = Math.min(1, k * 1.5); g.translate(x, y + (1 - k) * 60); g.scale(0.62 + 0.26 * k, 0.62 + 0.26 * k);
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(-200, -30); g.lineTo(200, -30); g.lineTo(170, 80); g.lineTo(-170, 80); g.closePath(); g.fillStyle = 'rgb(246,244,236)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#06080c'; g.stroke();
    g.fillStyle = 'rgba(120,120,126,0.45)'; for (let i = 0; i < 4; i++) g.fillRect(-150 + i * 78, 10, 52, 5);
    for (let i = 0; i < 9; i++) { g.save(); g.translate(-130 + i * 32, -48 - (i % 3) * 8); g.rotate(-0.3 + (i % 4) * 0.2); g.fillStyle = 'rgb(246,200,72)'; g.strokeStyle = '#06080c'; g.lineWidth = 4; CB.rr(g, -8, -30, 18, 62, 5); g.fill(); g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(-170, -20); g.bezierCurveTo(-130, -110, 80, -120, 150, -50); g.lineTo(210, -92); g.lineTo(206, 10); g.lineTo(150, -22); g.bezierCurveTo(60, 20, -110, 20, -170, -20); g.closePath(); g.fillStyle = 'rgb(234,170,62)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#06080c'; g.stroke();
    g.fillStyle = 'rgb(246,205,110)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-120 + i * 36, -48 + (i % 2) * 14, 11, 0, TAU); g.fill(); }
    g.restore();
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(230,240,250,${0.3 * k})`; g.lineWidth = 7; g.beginPath(); for (let j = 0; j <= 20; j++) { const yy = y - 110 - j * 7, xx = x - 70 + i * 70 + Math.sin(j * 0.5 + P.steam * 2 + i) * 9; (j ? g.lineTo(xx, yy) : g.moveTo(xx, yy)); } g.stroke(); } g.restore();
    for (const b of P.balls) { const c = BYID[b.id]; g.save(); g.globalAlpha = b.alpha; CB.drawBall(g, b.x, b.y, b.R, c.flag, { id: b.id, face: b.face, gx: b.gx, sx: b.sqx, sy: b.sqy, color: CB.rgba(c.col.avg) }); g.restore(); CB.text(g, b.name, b.x, b.y + b.R + 44, { size: 26, weight: 800, spacing: 1.4, align: 'center', fill: `rgba(236,242,248,${b.alpha})` }); }
    for (const b of P.bubbles) CB.drawBubble(g, b.text, b.x, b.bottom, b.tailX, { k: b.k, alpha: b.alpha, scale: b.scale, minX: 30, maxX: 1890, maxW: 400 });
  };

  SC.endcard = (k) => {
    if (!k || k.a <= 0) return; g.save(); g.globalAlpha = k.a; g.fillStyle = 'rgb(8,20,32)'; g.fillRect(0, 0, 1920, 1080);
    if (k.kind === 'end') CB.text(g, 'THE END', 960, 610, { size: 200, weight: 900, spacing: 10, align: 'center', fill: 'rgb(150,214,255)', shadow: 'rgba(90,180,255,0.8)', shadowBlur: 40 });
    else {
      CB.text(g, 'SUBSCRIBE', 960, 270, { size: 170, weight: 900, spacing: 8, align: 'center', fill: 'rgb(150,214,255)', shadow: 'rgba(90,180,255,0.85)', shadowBlur: 36 });
      CB.text(g, 'THANKS FOR WATCHING', 960, 345, { size: 38, weight: 800, spacing: 9, align: 'center', fill: GREY });
      [['ISL', 150, 170, 'happy'], ['GBR', 1770, 170, 'grin'], ['NOR', 150, 910, 'prettyhappy'], ['DEU', 1770, 910, 'mildhappy']].forEach(([id, x, y, f], i) => { const c = BYID[id]; if (c) CB.drawBall(g, x, y + 5 * Math.sin(k.p * 2.4 + i * 1.7), 70, c.flag, { id, face: f, color: CB.rgba(c.col.avg) }); });
    }
    g.restore();
  };

  SC.drawScene = (S, t = 0) => {
    S.t = t; g.setTransform(res, 0, 0, res, 0, 0);
    g.fillStyle = NAVY.cap; g.fillRect(0, 0, 1920, 1080);
    SC.frame();
    g.save(); g.beginPath(); g.rect(0, 96, 1920, 834); g.clip();
    if (S.shake) g.translate((CB.hash(Math.floor(t * 60)) - 0.5) * S.shake, (CB.hash(Math.floor(t * 60) + 9) - 0.5) * S.shake);
    if (S.kind === 'supper') SC.supper(S); else if (S.kind === 'sea') SC.sea(S); else if (S.kind === 'iceland') SC.iceland(S); else if (S.kind === 'panel') SC.panel(S); else if (S.kind === 'world') SC.worldScene(S);
    if (S.dark) { g.fillStyle = `rgba(4,10,18,${S.dark})`; g.fillRect(0, 96, 1920, 834); }
    g.restore();
    SC.hud(S.hud); SC.caption(S.caption);
    if (S.endcard) SC.endcard(S.endcard);
    SC.grain(g);
    if (S.white) { g.fillStyle = `rgba(255,255,255,${S.white})`; g.fillRect(0, 0, 1920, 1080); }
    if (S.fade) { g.fillStyle = `rgba(0,0,0,${S.fade})`; g.fillRect(0, 0, 1920, 1080); }
  };

  // ---------------------------------------------------------------- 9:16 shorts: the same frame, re-composed for a phone (scene crop, big HUD rows, big caption)
  let V, vg;
  SC.drawShort = (t, o = {}) => {
    const S = window.FilmTimeline.stateAt(t);
    // speech bubbles are lifted out of the frame and redrawn bigger on the phone layout
    const holder = S.kind === 'sea' ? S.sea : S.kind === 'panel' ? S.panelScene : S.kind === 'supper' ? S.supper : S.kind === 'world' ? S.worldScene : null, bub = holder && holder.bubbles ? holder.bubbles : [];
    if (holder) holder.bubbles = [];
    SC.drawScene(S, t);
    if (!V) { V = document.createElement('canvas'); V.width = 1080; V.height = 1920; vg = V.getContext('2d'); window.shortCanvas = V; }
    const r = res, src = canvas, crop = (sx, sy, sw, sh, dx, dy, dw, dh) => vg.drawImage(src, sx * r, sy * r, sw * r, sh * r, dx, dy, dw, dh);
    vg.setTransform(1, 0, 0, 1, 0, 0); vg.globalAlpha = 1; vg.fillStyle = 'rgb(11,26,42)'; vg.fillRect(0, 0, 1080, 1920);
    vg.fillStyle = 'rgba(255,255,255,0.045)'; for (let yy = 20; yy < 1920; yy += 40) for (let xx = 20; xx < 1080; xx += 40) vg.fillRect(xx - 1, yy - 1, 2, 2);
    let top = 70;
    if (S.hud) { CB.text(vg, o.part || 'THE COD WARS', 540, 34, { size: 22, weight: 800, spacing: 7, align: 'center', fill: GREY }); crop(14, 6, 600, 84, 76, 56, 928, 130); crop(730, 6, 700, 84, 20, 196, 1040, 125); top = 335; }
    else CB.text(vg, 'THE COD WARS', 540, 150, { size: 54, weight: 900, spacing: 10, align: 'center', fill: 'rgb(150,214,255)', shadow: 'rgba(90,180,255,0.7)', shadowBlur: 24 });
    const kind = S.kind, bl = [];
    if (kind === 'panel') bl.push({ sx: 0, sy: 96, sw: 1180, sh: 834, dw: 880 }, { sx: 1183, sy: 96, sw: 737, sh: 834, dw: 590 });
    else if (kind === 'sea') bl.push({ sx: 265, sy: 96, sw: 1380, sh: 834, dw: 1080 });
    else if (kind === 'iceland') bl.push({ sx: 480, sy: 96, sw: 1340, sh: 834, dw: 1080 });
    else if (kind === 'world') bl.push({ sx: 430, sy: 96, sw: 1180, sh: 834, dw: 1080 });
    else if (kind === 'supper') bl.push({ sx: 380, sy: 96, sw: 1160, sh: 834, dw: 1080 });
    else bl.push({ sx: 420, sy: 0, sw: 1080, sh: 1080, dw: 1080 });
    const gap = 10, H = bl.reduce((a, b) => a + b.dw * b.sh / b.sw, 0) + gap * (bl.length - 1), zone = 1640 - top;
    let y = top + Math.max(0, (zone - H) / 2);
    if (kind === 'sea') {   // sky and sea carry on above and below the crop (flat colours sampled at the crop's top and bottom edge)
      const b0 = bl[0], px = (x, yy) => { const d = g.getImageData(Math.round(x * r), Math.round(yy * r), 1, 1).data; return [d[0], d[1], d[2]]; };
      const a = px(b0.sx + 8, 97), b = px(b0.sx + b0.sw - 8, 97), c0 = px(b0.sx + 8, 927), c1 = px(b0.sx + b0.sw - 8, 927);
      let gr = vg.createLinearGradient(0, 0, 1080, 0); gr.addColorStop(0, CB.rgba(a)); gr.addColorStop(1, CB.rgba(b)); vg.fillStyle = gr; vg.fillRect(0, top, 1080, y - top + 1);
      gr = vg.createLinearGradient(0, 0, 1080, 0); gr.addColorStop(0, CB.rgba(c0)); gr.addColorStop(1, CB.rgba(c1)); vg.fillStyle = gr; vg.fillRect(0, y + H - 1, 1080, 1647 - (y + H) + 2);
    }
    for (const b of bl) { const dh = b.dw * b.sh / b.sw; b.dx = (1080 - b.dw) / 2; b.dy = y; b.k = b.dw / b.sw; vg.save(); vg.beginPath(); vg.rect(b.dx, y, b.dw, dh); vg.clip(); crop(b.sx, b.sy, b.sw, b.sh, b.dx, y, b.dw, dh); vg.restore(); y += dh + gap; }
    { const bb = bl[bl.length - 1], mx = (x) => bb.dx + (x - bb.sx) * bb.k, my = (yy) => bb.dy + (yy - bb.sy) * bb.k;
      for (const b of bub) {
        let x = b.x, bottom = b.bottom, tail = b.tailX;
        if (b.who) { const ball = (holder.balls || []).find((q) => q.id === b.who); if (!ball || ball._x == null) continue; x = ball._x; bottom = ball._y - (ball.R || 38) - 12; tail = x; }
        CB.drawBubble(vg, b.text, mx(x), my(bottom), mx(tail ?? x), { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, size: 31, maxW: 520, minX: 50, maxX: 1030 });
      } }
    vg.fillStyle = 'rgb(4,13,20)'; vg.fillRect(0, 1650, 1080, 270); vg.fillStyle = 'rgb(32,70,102)'; vg.fillRect(0, 1647, 1080, 3);
    const c = S.caption; if (c && c.alpha > 0 && c.text) {
      const big = !!c.hero, lines = CB.wrap(vg, c.text, 960, { size: 46, weight: 800 }), lh = 58, y0 = 1785 - (lines.length - 1) * lh / 2 + 14;
      vg.save(); vg.globalAlpha = c.alpha; lines.forEach((ln, i) => CB.text(vg, big ? ln.toUpperCase() : ln, 540, y0 + i * lh, { size: 46, weight: 800, align: 'center', fill: big ? 'rgb(255,200,66)' : 'rgb(248,249,252)' })); vg.restore();
    }
    if (S.white) { vg.fillStyle = `rgba(255,255,255,${S.white})`; vg.fillRect(0, 0, 1080, 1920); }
    let f = S.fade || 0; if (o.end != null) f = Math.max(f, C01((t - (o.end - 0.5)) / 0.5)); if (f > 0) { vg.fillStyle = `rgba(0,0,0,${f})`; vg.fillRect(0, 0, 1080, 1920); }
  };
  const C01 = (x) => Math.max(0, Math.min(1, x));
  window.drawShortFrame = (t, o) => { SC.drawShort(t, o || {}); return true; };

  window.drawScene = SC.drawScene;
  window.drawFrame = (t) => { const S = window.FilmTimeline.stateAt(t); SC.drawScene(S, t); return true; };
  window.SC = SC;
})();
