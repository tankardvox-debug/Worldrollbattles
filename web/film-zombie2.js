// THE CUBAN MISSILE CRISIS, full film: scene kinds added on top of film-cuba.js (map, sea, room stay there).
//   duel   side-on face-off with a background: sea, dawn, deep (under the surface), sky, arctic; the vehicles come from ships.js and vehicles.js
//   set    interior sets with balls: cabinet (film-cuba.js CU.room), kremlin, havana, un, tv, sub, oas, cafe, lab
//   crowd  the world watches: 195 balls
//   plus map icons (bombers, jets, submarines, missiles, envelopes, boats, tanks), overlays (act card, title, rules, tally, pills, end card) and the 9:16 short composer.
// Bubbles are queued by every scene (CU.bubs) and drawn last, above everything, so they never sit under anything.
(function () {
  const CB = window.CB, M = CB.Map, SC = window.SC, CU = window.CU, C = CB.clamp, TAU = Math.PI * 2, H = CU.h;
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  let META = { title: 'PATIENT ZERO', sub: 'PART 1 · THE FIRST BITE', part: 'PATIENT ZERO' };   // set from the film (S.meta) every frame
  const rg = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
  const P2 = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const R2 = (x, y, w, h, r = 6) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const mir = (pts) => pts.map(([x, y]) => [x, -y]);
  const outC = (x) => 1 - Math.pow(1 - C(x), 3);
  const grad = (y0, y1, stops, x0 = 0, x1 = 0) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };

  // ---------------------------------------------------------------- map icons (top-down stickers; nose along +x, then rotated to the heading)
  CU.icon = (o) => {
    const k = o.kind, s = o.s || 1, a = o.a ?? 1; if (a <= 0) return;
    if (k === 'u2') { CU.plane({ x: o.x, y: o.y, ang: o.ang || 0, s: 0.5 * s, a, ball: null }); return; }
    const col = o.col || [138, 148, 164], dk = col.map((v) => v * 0.7), lw = Math.max(5, 7 / Math.sqrt(s)), wh = lw * 2.2, S = [];
    g.save(); g.globalAlpha = a; g.translate(o.x, o.y); g.rotate(k === 'envelope' ? 0.12 * Math.sin((o.t || 0) * 3) : (o.ang || 0)); g.scale(s, s);
    if (k === 'bomber') { const w = [[14, -3], [-18, -60], [-4, -60], [38, -3]]; S.push({ path: P2(w), fill: rg(dk) }, { path: P2(mir(w)), fill: rg(dk) }, { path: R2(-62, -7, 134, 14, 7), fill: rg(col) }, { path: P2([[-62, -6], [-84, -24], [-74, -24], [-46, -6]]), fill: rg(dk) }, { path: P2([[-62, 6], [-84, 24], [-74, 24], [-46, 6]]), fill: rg(dk) }); }
    else if (k === 'jet') { const w = [[8, -2], [-16, -38], [-3, -38], [28, -2]]; S.push({ path: P2(w), fill: rg(dk) }, { path: P2(mir(w)), fill: rg(dk) }, { path: R2(-44, -6, 92, 12, 6), fill: rg(col) }, { path: P2([[-44, -5], [-58, -17], [-50, -17], [-32, -5]]), fill: rg(dk) }, { path: P2([[-44, 5], [-58, 17], [-50, 17], [-32, 5]]), fill: rg(dk) }); }
    else if (k === 'sub') S.push({ path: R2(-50, -9, 100, 18, 9), fill: rg([68, 80, 86]) }, { path: R2(-10, -7, 22, 14, 4), fill: rg([84, 98, 104]) });
    else if (k === 'missile') { S.push({ path: P2([[-36, -7], [-50, -19], [-24, -7]]), fill: rg([230, 232, 238]) }, { path: P2([[-36, 7], [-50, 19], [-24, 7]]), fill: rg([230, 232, 238]) }, { path: R2(-36, -7, 68, 14, 7), fill: rg([236, 238, 244]) }, { path: P2([[30, -7], [50, 0], [30, 7]]), fill: rg([196, 24, 40]) }); }
    else if (k === 'envelope') S.push({ path: R2(-27, -19, 54, 38, 4), fill: rg([244, 240, 228]) }, { path: P2([[-27, -19], [0, 3], [27, -19]]), fill: rg([220, 214, 198]) });
    else if (k === 'launch') S.push({ path: P2([[-30, -10], [22, -10], [40, 0], [22, 10], [-30, 10]]), fill: rg([236, 238, 242]) }, { path: R2(-14, -6, 18, 12, 3), fill: rg([60, 70, 90]) });
    else if (k === 'tank') S.push({ path: R2(-36, -14, 72, 28, 6), fill: rg([84, 100, 66]) }, { path: R2(8, -20, 40, 6, 2), fill: rg([60, 72, 50]) }, { path: R2(-14, -20, 28, 20, 6), fill: rg([96, 112, 76]) });
    else if (k === 'truck') S.push({ path: R2(-34, -13, 52, 26, 5), fill: rg([84, 100, 66]) }, { path: R2(18, -13, 20, 26, 4), fill: rg([100, 116, 80]) });
    H.sticker(S, lw, wh); g.restore();
  };

  // ---------------------------------------------------------------- backgrounds for the side-on face-offs
  const SEAS = {
    sea: { sky: [[0, 'rgb(38,56,82)'], [0.5, 'rgb(99,122,146)'], [0.85, 'rgb(150,175,194)'], [1, 'rgb(158,182,200)']], cl: 'rgba(112,134,156,0.92)', wat: [[0, 'rgb(35,102,139)'], [0.2, 'rgb(35,92,129)'], [0.4, 'rgb(25,76,110)'], [0.6, 'rgb(29,82,116)'], [0.82, 'rgb(19,62,89)'], [1, 'rgb(13,45,69)']], wl: '52,118,152', hl: 'rgba(176,214,236,0.85)' },
    dawn: { sky: [[0, 'rgb(44,46,84)'], [0.5, 'rgb(150,102,126)'], [0.85, 'rgb(240,168,128)'], [1, 'rgb(250,206,150)']], cl: 'rgba(176,112,120,0.9)', wat: [[0, 'rgb(112,98,128)'], [0.2, 'rgb(80,86,124)'], [0.5, 'rgb(46,70,104)'], [1, 'rgb(18,38,66)']], wl: '120,126,166', hl: 'rgba(255,214,170,0.85)', sun: [1480, 392, 74] },
  };
  const CLOUDS = [[240, 205, 270, 56], [630, 267, 260, 50], [1030, 152, 270, 50], [1410, 205, 270, 52], [1800, 262, 260, 50], [60, 140, 220, 44], [1700, 130, 200, 40]];
  const seaBack = (t, S, wl = 641) => {
    g.fillStyle = grad(0, 400, S.sky); g.fillRect(0, 0, 1920, 400);
    if (S.sun) { const [sx, sy, sr] = S.sun, gl = g.createRadialGradient(sx, sy, 10, sx, sy, sr * 3.4); gl.addColorStop(0, 'rgba(255,226,170,0.9)'); gl.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = gl; g.fillRect(sx - 300, sy - 300, 600, 600); g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fillStyle = 'rgb(255,236,190)'; g.fill(); }
    g.fillStyle = S.cl;
    for (const [x, y, w, h] of CLOUDS) { const dx = (x + t * 4) % 2300 - 190; g.beginPath(); g.ellipse(dx, y + 30, w / 2, h / 2, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(dx + w * 0.18, y + 30 - h * 0.32, w * 0.3, h * 0.5, 0, 0, TAU); g.fill(); }
    g.fillStyle = grad(400, 930, S.wat); g.fillRect(0, 400, 1920, 530); g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const y = 418 + i * 17 + i * i * 0.5, ph = CB.hash(i + 3) * 6, amp = 2 + i * 0.12, a = 0.5 - i * 0.025; g.strokeStyle = `rgba(${S.wl},${Math.max(0.12, a)})`; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = y + amp * Math.sin(x / 150 + ph + t * (0.5 + 0.03 * i)); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke(); }
    { g.save(); g.fillStyle = 'rgba(30,44,60,0.55)'; for (const [x0, w, v] of [[300, 46, 5], [1200, 34, 3.5], [1700, 28, 4]]) { const x = ((x0 + t * v) % 2200) - 140; g.beginPath(); g.moveTo(x, wl - 2); g.lineTo(x + w, wl - 2); g.lineTo(x + w - 7, wl - 9); g.lineTo(x + 10, wl - 9); g.closePath(); g.fill(); g.fillRect(x + w * 0.45, wl - 22, 3, 13); }
      g.strokeStyle = 'rgba(244,248,252,0.85)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = ((i * 520 + t * (46 + i * 9)) % 2300) - 200, y = 190 + i * 38 + 14 * Math.sin(t * 0.7 + i * 2), fl = 8 * Math.sin(t * 5 + i * 1.7); g.beginPath(); g.moveTo(x - 20, y - 6 + fl); g.quadraticCurveTo(x - 9, y - 12, x, y); g.quadraticCurveTo(x + 9, y - 12, x + 20, y - 6 + fl); g.stroke(); } g.restore(); }
    g.strokeStyle = S.hl; g.lineWidth = 3.2; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = wl + 3 * Math.sin(x / 120 + t * 1.1); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke();
  };
  const deepBack = (t) => {   // below the surface: the destroyer rides the surface at y 330, the submarine is deep
    g.fillStyle = grad(0, 330, [[0, 'rgb(70,84,100)'], [1, 'rgb(136,154,168)']]); g.fillRect(0, 0, 1920, 330);
    g.fillStyle = grad(330, 930, [[0, 'rgb(36,112,140)'], [0.3, 'rgb(20,76,104)'], [0.7, 'rgb(9,40,64)'], [1, 'rgb(4,22,38)']]); g.fillRect(0, 330, 1920, 600);
    g.fillStyle = 'rgba(190,230,250,0.05)'; for (let i = 0; i < 6; i++) { const x = 160 + i * 330 + 40 * Math.sin(t * 0.3 + i); g.beginPath(); g.moveTo(x, 330); g.lineTo(x + 90, 330); g.lineTo(x + 330, 930); g.lineTo(x + 130, 930); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(190,230,250,0.9)'; g.lineWidth = 3.4; g.beginPath(); for (let x = -20; x <= 1940; x += 20) { const yy = 330 + 3 * Math.sin(x / 110 + t * 1.3); (x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy)); } g.stroke();
    g.fillStyle = 'rgba(210,240,255,0.5)'; for (let i = 0; i < 26; i++) { const x = CB.hash(i * 3 + 1) * 1920, sp = 22 + CB.hash(i * 3 + 2) * 30, y = 930 - ((t * sp + CB.hash(i * 3 + 3) * 600) % 600), r = 2 + CB.hash(i) * 4; g.beginPath(); g.arc(x + 8 * Math.sin(t + i), y, r, 0, TAU); g.fill(); }
  };
  const skyBack = (t) => {   // high over eastern Cuba: blue sky, clouds below, green hills
    g.fillStyle = grad(0, 700, [[0, 'rgb(22,52,112)'], [0.55, 'rgb(104,156,214)'], [1, 'rgb(214,232,246)']]); g.fillRect(0, 0, 1920, 930);
    g.fillStyle = 'rgba(255,255,255,0.85)'; for (const [x, y, w] of [[200, 560, 360], [820, 600, 420], [1500, 540, 380], [1160, 330, 220], [140, 240, 200]]) { const dx = (x + t * 14) % 2300 - 190; g.beginPath(); g.ellipse(dx, y, w / 2, 34, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(dx + w * 0.2, y - 22, w * 0.3, 40, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgb(60,112,66)'; g.beginPath(); g.moveTo(0, 760); for (let x = 0; x <= 1920; x += 40) g.lineTo(x, 730 + 26 * Math.sin(x / 190) + 14 * Math.sin(x / 71)); g.lineTo(1920, 930); g.lineTo(0, 930); g.closePath(); g.fill();
    g.fillStyle = 'rgb(46,92,54)'; g.beginPath(); g.moveTo(0, 820); for (let x = 0; x <= 1920; x += 40) g.lineTo(x, 800 + 20 * Math.sin(x / 230 + 2)); g.lineTo(1920, 930); g.lineTo(0, 930); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,60,36,0.55)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = 90 + i * 140; g.beginPath(); g.moveTo(x, 744 + 20 * Math.sin(x / 190)); g.lineTo(x - 18, 760 + 20 * Math.sin(x / 190)); g.stroke(); }
  };
  const arcticBack = (t) => {   // the far north: night sky, green aurora curtains, snow
    g.fillStyle = grad(0, 700, [[0, 'rgb(6,16,36)'], [1, 'rgb(22,56,72)']]); g.fillRect(0, 0, 1920, 930);
    g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 60; i++) { const x = CB.hash(i * 2 + 1) * 1920, y = CB.hash(i * 2 + 2) * 420, r = 0.8 + CB.hash(i) * 1.6; g.globalAlpha = 0.45 + 0.4 * Math.sin(t * 1.5 + i); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) for (let x = 0; x < 1920; x += 8) { const y0 = 110 + k * 70 + 50 * Math.sin(x / 260 + t * 0.5 + k * 2), h = 150 + 70 * Math.sin(x / 130 + t * 0.8 + k), gr = g.createLinearGradient(0, y0, 0, y0 + h); const c = k === 1 ? '170,120,255' : '70,255,170'; gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.3, `rgba(${c},0.30)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x, y0, 9, h); }
    g.fillStyle = grad(690, 930, [[0, 'rgb(216,230,242)'], [1, 'rgb(140,168,194)']]); g.beginPath(); g.moveTo(0, 720); for (let x = 0; x <= 1920; x += 40) g.lineTo(x, 700 + 16 * Math.sin(x / 210) + 8 * Math.sin(x / 61)); g.lineTo(1920, 930); g.lineTo(0, 930); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(110,140,170,0.5)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { const x = 60 + i * 200, y = 770 + (i % 3) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y + 8); g.lineTo(x + 110, y - 6); g.stroke(); }
  };

  // ---------------------------------------------------------------- the face-off scene (dice, pills, plates and stamps drawn as in CU.sea)
  CU.duel = (Z) => {
    const t = Z.t || 0, bg = Z.bg || 'sea';
    if (bg === 'deep') deepBack(t); else if (bg === 'sky') skyBack(t); else if (bg === 'arctic') arcticBack(t); else if (bg === 'apron') apronBack(t); else seaBack(t, SEAS[bg] || SEAS.sea);
    if (Z.sonar) for (const r of Z.sonar) { if (r.a <= 0) continue; g.save(); g.globalAlpha = r.a; g.lineWidth = 5; g.strokeStyle = 'rgba(150,230,255,0.9)'; g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); g.restore(); }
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

  // ---------------------------------------------------------------- props worn by balls
  CU.prop = (kind, x, y, R, o = {}) => {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'headset') { g.strokeStyle = '#06080c'; g.lineWidth = R * 0.2; g.beginPath(); g.arc(x, y, R * 1.02, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); g.strokeStyle = 'rgb(86,92,104)'; g.lineWidth = R * 0.11; g.stroke();
      for (const sx of [-1, 1]) { CB.rr(g, x + sx * R * 1.02 - R * 0.14, y - R * 0.34, R * 0.28, R * 0.52, R * 0.1); g.fillStyle = 'rgb(48,54,66)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.stroke(); } }
    else if (kind === 'phone') { const sx = o.side || 1, px = x + sx * R * 0.92, py = y - R * 0.12; g.save(); g.translate(px, py); g.rotate(sx * 0.3 + (o.ring ? 0.12 * Math.sin((o.t || 0) * 40) : 0)); CB.rr(g, -R * 0.12, -R * 0.62, R * 0.24, R * 1.24, R * 0.12); g.fillStyle = 'rgb(206,40,44)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.restore(); }
    else if (kind === 'mic') { g.strokeStyle = '#06080c'; g.lineWidth = 12; g.beginPath(); g.moveTo(x, y + R * 0.2); g.lineTo(x, y + R * 1.1); g.stroke(); g.strokeStyle = 'rgb(120,126,136)'; g.lineWidth = 6; g.stroke(); CB.rr(g, x - R * 0.2, y - R * 0.34, R * 0.4, R * 0.62, R * 0.2); g.fillStyle = 'rgb(48,54,66)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); }
    g.restore();
  };
  CU.setBall = (b, t) => {
    const c = CU.who(b.id), R = b.R || 100; if (b.shadow !== false) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(b.x, b.y + R + 6, R * 0.9, R * 0.16, 0, 0, TAU); g.fill(); }
    g.save(); g.translate(b.x, b.y + R); g.scale(b.sqx || 1, b.sqy || 1); g.translate(-b.x, -(b.y + R));
    CB.drawBall(g, b.x, b.y, R, c.flag, { id: b.id, face: b.face || 'neutral', gx: b.gx || 0, gy: b.gy || 0, sweat: b.sweat, color: CB.rgba(c.col.avg), zombie: b.zombie });
    if (b.prop) CU.prop(b.prop, b.x, b.y, R, { t, ring: b.ring, side: b.side });
    g.restore();
  };
  const plateAt = (text, x, y, size = 22, vote = null) => {
    const w = Math.round(CB.measure(g, text, { size, weight: 800, spacing: 1.4 }) + 34 + (vote ? size * 1.1 : 0)), yes = vote === 'yes';
    CB.rr(g, x - w / 2, y - size * 0.95, w, size * 1.9, 7); g.fillStyle = yes ? 'rgb(70,176,100)' : vote ? 'rgb(240,176,56)' : 'rgb(246,242,230)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke();
    const tx = x + (vote ? size * 0.55 : 0); CB.text(g, text, tx, y + size * 0.36, { size, weight: 800, spacing: 1.4, align: 'center', fill: yes ? '#fff' : '#14101a' });
    if (vote) { const cx = x - w / 2 + size * 0.95, cy = y; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = size * 0.2; g.strokeStyle = yes ? '#fff' : '#14101a'; g.beginPath(); if (yes) { g.moveTo(cx - size * 0.3, cy); g.lineTo(cx - size * 0.08, cy + size * 0.24); g.lineTo(cx + size * 0.32, cy - size * 0.24); } else { for (const dx of [-0.26, 0, 0.26]) { g.moveTo(cx + dx * size, cy); g.lineTo(cx + dx * size + 0.01, cy); } } g.stroke(); g.restore(); }
  };
  const flagPole = (x, y, w, h, im, t) => {
    g.fillStyle = '#06080c'; g.fillRect(x, y - 20, 10, 520); g.beginPath(); g.arc(x + 5, y - 24, 12, 0, TAU); g.fillStyle = 'rgb(236,196,70)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke();
    const x0 = x - w, y0 = y; g.save(); g.beginPath(); g.moveTo(x0, y0); for (let i = 0; i <= 20; i++) g.lineTo(x0 + w * i / 20, y0 + 6 * Math.sin(i * 0.5 + t * 2.2) * (i / 20)); for (let i = 20; i >= 0; i--) g.lineTo(x0 + w * i / 20, y0 + h + 6 * Math.sin(i * 0.5 + t * 2.2) * (i / 20)); g.closePath(); g.clip();
    if (im && (im.complete !== false)) g.drawImage(im, x0, y0 - 8, w, h + 16); g.restore();
  };
  const wallPanels = (c1, c2, c3, y0 = 468) => { g.fillStyle = c1; g.fillRect(0, 0, 1920, 670); g.fillStyle = c2; g.fillRect(0, y0, 1920, 210); g.fillStyle = c3; g.fillRect(0, y0 - 4, 1920, 6); };
  const windowAt = (x, y, w, h, sky, panes = 2) => {
    CB.rr(g, x, y, w, h, 10); g.fillStyle = '#06080c'; g.fill(); const pw = (w - 12 * (panes + 1)) / panes, ph = (h - 36) / 2;
    for (let i = 0; i < panes; i++) for (let j = 0; j < 2; j++) { g.fillStyle = sky; g.fillRect(x + 12 + i * (pw + 12), y + 12 + j * (ph + 12), pw, ph); }
  };
  const deskFront = (wood, top = 650) => {
    const w1 = g.createLinearGradient(0, top - 2, 0, 800); w1.addColorStop(0, wood[0]); w1.addColorStop(1, wood[1]);
    g.beginPath(); g.moveTo(250, top); g.lineTo(1670, top); g.lineTo(1900, 806); g.lineTo(20, 806); g.closePath(); g.fillStyle = w1; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = wood[2]; g.fillRect(20, 806, 1880, 124); g.lineWidth = 6; g.strokeRect(20, 806, 1880, 124); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(260, top + 6, 1400, 6);
  };
  const vignette = () => { const vg = g.createRadialGradient(960, 440, 380, 960, 440, 1180); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)'); g.fillStyle = vg; g.fillRect(0, 0, 1920, 930); };

  // ---------------------------------------------------------------- the themes: back(R, t) before the balls, front(R, t) after them; own: the theme draws the balls itself
  const TH = {};
  // policy cards on a table: each rises from below, flips face-up (k 0..1), carries a coloured strip and the chip it gives (sub)
  const policyCards = (cards) => {
    for (const c of cards || []) {
      if (c.a <= 0) continue; const k = C(c.k), ang = k * Math.PI, sx = Math.abs(Math.cos(ang)), front = k >= 0.5, w = 330, h = 132, y = 736 + (1 - (c.rise ?? 1)) * 150;
      g.save(); g.globalAlpha = c.a; g.translate(c.x, y); g.scale(Math.max(0.04, sx), 1 + 0.06 * Math.sin(ang)); CB.rr(g, -w / 2, -h / 2, w, h, 12); g.fillStyle = front ? 'rgb(244,236,212)' : 'rgb(22,44,82)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
      if (front) { g.fillStyle = CB.rgba(c.col || [200, 60, 50]); g.fillRect(-w / 2 + 14, h / 2 - 26, w - 28, 8); const fitSz = (txt, sz, wt, sp, maxW) => { const m = CB.measure(g, txt, { size: sz, weight: wt, spacing: sp }); return m > maxW ? Math.floor(sz * maxW / m) : sz; };
        CB.text(g, c.text, 0, c.sub ? -4 : 12, { size: fitSz(c.text, c.text.length > 11 ? 31 : 38, 900, 2.5, w - 40), weight: 900, spacing: 2.5, align: 'center', fill: '#14101a' }); if (c.sub) CB.text(g, c.sub, 0, 34, { size: fitSz(c.sub, 25, 800, 2, w - 44), weight: 800, spacing: 2, align: 'center', fill: CB.rgba((c.col || [200, 60, 50]).map((v) => v * 0.7)) }); }
      else { CB.rr(g, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 8); g.lineWidth = 3; g.strokeStyle = 'rgb(236,196,70)'; g.stroke(); CB.text(g, '?', 0, 22, { size: 74, weight: 900, align: 'center', fill: 'rgb(236,196,70)' }); }
      g.restore();
    }
  };
  TH.kremlin = {
    back(R, t) {
      wallPanels('rgb(92,38,40)', 'rgb(52,26,30)', 'rgb(150,110,60)'); g.fillStyle = 'rgb(40,22,26)'; g.fillRect(0, 668, 1920, 262); g.fillStyle = 'rgb(120,28,36)'; g.fillRect(180, 700, 1560, 230); g.strokeStyle = 'rgb(210,168,70)'; g.lineWidth = 6; g.strokeRect(190, 710, 1540, 210);
      windowAt(110, 86, 300, 330, 'rgb(30,44,92)'); g.fillStyle = 'rgb(14,20,40)'; g.fillRect(244, 196, 34, 214); g.beginPath(); g.moveTo(236, 196); g.lineTo(261, 150); g.lineTo(286, 196); g.closePath(); g.fill(); g.fillStyle = 'rgb(220,40,48)'; g.beginPath(); g.arc(261, 140, 8, 0, TAU); g.fill();
      g.fillStyle = 'rgb(226,220,204)'; g.fillRect(96, 410, 328, 22); g.fillStyle = 'rgb(60,18,24)'; g.fillRect(60, 70, 58, 372); g.fillRect(402, 70, 58, 372);
      CB.rr(g, 560, 96, 420, 280, 8); g.fillStyle = '#06080c'; g.fill(); g.fillStyle = 'rgb(34,84,128)'; g.fillRect(574, 110, 392, 252); g.fillStyle = 'rgb(86,112,76)'; for (const [x, y, w, h] of [[590, 130, 130, 70], [760, 250, 80, 56], [640, 270, 60, 40]]) { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0.3, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(700, 280, 11, 0, TAU); g.fillStyle = 'rgb(236,60,56)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke();
      flagPole(1796, 158, 230, 150, CU.SUN.flag, t);
      if (R.props && R.props.onair) { const a = 0.55 + 0.45 * Math.sin(t * 5); CB.rr(g, 1190, 150, 220, 70, 10); g.fillStyle = `rgba(200,30,30,${0.6 + 0.4 * a})`; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); CB.text(g, 'ON AIR', 1300, 200, { size: 40, weight: 900, spacing: 4, align: 'center', fill: '#fff' }); }
    },
    front(R, t) {
      deskFront(['rgb(112,70,50)', 'rgb(86,52,40)', 'rgb(64,38,30)']); const pr = R.props || {};
      g.fillStyle = 'rgb(30,92,70)'; g.beginPath(); g.ellipse(380, 650, 46, 14, 0, 0, TAU); g.fill(); g.fillStyle = 'rgb(60,160,120)'; g.beginPath(); g.moveTo(340, 650); g.quadraticCurveTo(380, 560, 420, 650); g.closePath(); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke();
      g.save(); g.translate(1540, 690); g.rotate(pr.ring ? 0.05 * Math.sin(t * 38) : 0); CB.rr(g, -70, -34, 140, 64, 14); g.fillStyle = 'rgb(200,32,40)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); CB.rr(g, -88, -62, 176, 30, 15); g.fillStyle = 'rgb(222,52,58)'; g.fill(); g.stroke(); g.restore();
      if (pr.mic) { g.strokeStyle = '#06080c'; g.lineWidth = 14; g.beginPath(); g.moveTo(1150, 660); g.lineTo(1150, 580); g.stroke(); g.strokeStyle = 'rgb(120,126,136)'; g.lineWidth = 7; g.stroke(); CB.rr(g, 1120, 500, 60, 100, 28); g.fillStyle = 'rgb(48,54,66)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 4; i++) g.fillRect(1130, 516 + i * 18, 40, 4); }
      if (pr.letter) { g.save(); g.translate(760, 720); g.rotate(-0.06); g.fillStyle = '#fff'; g.fillRect(-90, -50, 180, 100); g.strokeStyle = '#06080c'; g.lineWidth = 4; g.strokeRect(-90, -50, 180, 100); g.fillStyle = 'rgba(20,16,26,0.7)'; for (let i = 0; i < 6; i++) g.fillRect(-72, -34 + i * 14, 144 - (i % 3) * 22, 5); g.restore(); }
    },
  };
  TH.havana = {
    back(R, t) {
      wallPanels('rgb(40,104,92)', 'rgb(28,72,66)', 'rgb(226,206,150)'); g.fillStyle = 'rgb(168,148,112)'; g.fillRect(0, 668, 1920, 262); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < 1920; x += 160) g.fillRect(x, 668, 80, 262);
      windowAt(1380, 90, 420, 340, 'rgb(20,34,74)', 2); g.fillStyle = 'rgb(10,22,30)'; for (const x of [1450, 1640]) { g.fillRect(x, 270, 12, 150); for (let k = 0; k < 6; k++) { const a = -2.5 + k * 0.5; g.beginPath(); g.moveTo(x + 6, 270); g.quadraticCurveTo(x + 6 + Math.cos(a) * 40, 250 + Math.sin(a) * 30, x + 6 + Math.cos(a) * 80, 270 - Math.sin(a) * 10 + 20); g.lineWidth = 8; g.strokeStyle = 'rgb(10,22,30)'; g.stroke(); } }
      if (R.props && R.props.beam != null) { g.save(); g.fillStyle = 'rgba(255,248,200,0.16)'; const bx = 1400 + 380 * (0.5 + 0.5 * Math.sin(R.props.beam)); g.beginPath(); g.moveTo(1380 + 210, 430); g.lineTo(bx - 60, 90); g.lineTo(bx + 60, 90); g.closePath(); g.fill(); g.restore(); }
      CB.rr(g, 140, 100, 520, 300, 8); g.fillStyle = '#06080c'; g.fill(); g.fillStyle = 'rgb(40,98,150)'; g.fillRect(154, 114, 492, 272); g.fillStyle = 'rgb(86,150,86)'; g.beginPath(); g.moveTo(230, 270); g.quadraticCurveTo(360, 190, 560, 250); g.quadraticCurveTo(380, 230, 250, 296); g.closePath(); g.fill(); g.fillStyle = 'rgb(210,70,56)'; g.beginPath(); g.arc(420, 238, 9, 0, TAU); g.fill();
      const cu = M.byId.CUB; flagPole(900, 150, 170, 112, cu && cu.flag, t);
    },
    front(R, t) {
      deskFront(['rgb(150,108,66)', 'rgb(120,84,52)', 'rgb(90,62,40)']);
      CB.rr(g, 1180, 590, 300, 130, 12); g.fillStyle = 'rgb(62,70,64)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.beginPath(); g.arc(1260, 656, 36, 0, TAU); g.fillStyle = 'rgb(230,224,196)'; g.fill(); g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(1260, 656); g.lineTo(1260 + 28 * Math.cos(t * 0.8), 656 + 28 * Math.sin(t * 0.8)); g.stroke(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(1370 + i * 26 - 20, 640, 8, 0, TAU); g.fillStyle = 'rgb(210,70,56)'; g.fill(); }
      g.beginPath(); g.moveTo(1190, 590); g.lineTo(1200, 520); g.lineTo(1250, 520); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
    },
  };
  TH.un = {
    back(R, t) {
      wallPanels('rgb(168,180,198)', 'rgb(112,126,150)', 'rgb(226,206,150)'); g.fillStyle = 'rgb(38,52,86)'; for (const x of [80, 330, 1330, 1580]) g.fillRect(x, 70, 250, 396); g.fillStyle = 'rgba(255,255,255,0.08)'; for (const x of [80, 330, 1330, 1580]) for (let k = 0; k < 6; k++) g.fillRect(x + 20 + k * 38, 70, 8, 396);
      CB.rr(g, 640, 110, 640, 300, 12); g.fillStyle = 'rgb(46,66,108)'; g.fill(); g.lineWidth = 6; g.strokeStyle = 'rgb(226,206,150)'; g.stroke(); g.beginPath(); g.arc(960, 260, 92, 0, TAU); g.lineWidth = 8; g.stroke(); g.beginPath(); g.arc(960, 260, 54, 0, TAU); g.lineWidth = 5; g.stroke();
      g.fillStyle = 'rgb(88,70,60)'; g.fillRect(0, 668, 1920, 262);
    },
    front(R, t) {
      deskFront(['rgb(176,148,112)', 'rgb(140,112,84)', 'rgb(100,76,56)']);
      for (const b of R.balls || []) if (b.plate) plateAt(b.plate, b.x, 722, 22);
      policyCards(R.cards);
      const e = (R.props || {}).easel || 0; if (e > 0) { g.save(); g.translate(1560, 600); g.scale(0.7 + 0.3 * outC(e), 0.7 + 0.3 * outC(e)); g.globalAlpha = C(e * 2); g.strokeStyle = '#06080c'; g.lineWidth = 12; g.beginPath(); g.moveTo(-120, 120); g.lineTo(-60, -240); g.moveTo(120, 120); g.lineTo(60, -240); g.stroke(); CB.rr(g, -180, -400, 360, 270, 8); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 8; g.stroke();
        g.fillStyle = 'rgb(116,122,130)'; g.fillRect(-160, -380, 150, 110); g.fillRect(10, -380, 150, 110); g.fillStyle = 'rgb(72,78,88)'; for (const [x, y, w, h] of [[-140, -350, 40, 20], [-90, -320, 60, 14], [30, -360, 50, 16], [90, -330, 44, 12], [-130, -290, 90, 10]]) g.fillRect(x, y, w, h); g.restore(); }
    },
  };
  TH.tv = {
    back(R, t) {
      g.fillStyle = 'rgb(206,182,140)'; g.fillRect(0, 0, 1920, 670); g.fillStyle = 'rgba(150,100,70,0.35)'; for (let x = 0; x < 1920; x += 90) g.fillRect(x, 0, 38, 670); g.fillStyle = 'rgb(96,66,52)'; g.fillRect(0, 668, 1920, 262); g.fillStyle = 'rgb(46,30,28)'; g.fillRect(0, 640, 1920, 30);
      CB.rr(g, 100, 130, 220, 160, 6); g.fillStyle = '#06080c'; g.fill(); g.fillStyle = 'rgb(150,184,206)'; g.fillRect(112, 142, 196, 136); g.fillStyle = 'rgb(86,70,60)'; g.fillRect(140, 190, 30, 70); g.fillRect(190, 168, 40, 92); g.fillRect(246, 204, 34, 56);
      g.fillStyle = 'rgb(124,60,70)'; CB.rr(g, 140, 470, 900, 330, 50); g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
      CB.rr(g, 1130, 520, 640, 290, 14); g.fillStyle = 'rgb(92,60,42)'; g.fill(); g.stroke();
      CB.rr(g, 1180, 280, 540, 330, 26); g.fillStyle = 'rgb(64,48,40)'; g.fill(); g.lineWidth = 7; g.stroke(); CB.rr(g, 1210, 306, 480, 276, 40); g.fillStyle = 'rgb(30,42,48)'; g.fill();
      const tv = (R.props || {}).tv; g.save(); CB.rr(g, 1210, 306, 480, 276, 40); g.clip();
      if (tv) { g.fillStyle = 'rgb(88,108,128)'; g.fillRect(1210, 306, 480, 276); g.fillStyle = 'rgb(70,86,104)'; g.fillRect(1210, 470, 480, 112); CB.drawBall(g, 1450, 440, 72, M.byId[tv.id].flag, { id: tv.id, face: tv.face || 'neutral', gx: 0, gy: 0, color: CB.rgba(M.byId[tv.id].col.avg), zombie: tv.zombie }); CU.prop('mic', 1492, 508, 72); g.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = 306 + (t * 60) % 8; y < 582; y += 8) g.fillRect(1210, y, 480, 2); }
      g.restore();
    },
    front(R, t) { g.fillStyle = 'rgb(140,70,80)'; CB.rr(g, 100, 650, 980, 200, 40); g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); for (const x of [100, 1000]) { CB.rr(g, x - 4, 560, 90, 290, 40); g.fillStyle = 'rgb(112,52,62)'; g.fill(); g.stroke(); } },
  };
  TH.sub = {
    back(R, t) {
      g.fillStyle = grad(0, 930, [[0, 'rgb(24,52,56)'], [1, 'rgb(10,26,30)']]); g.fillRect(0, 0, 1920, 930);
      for (const y of [60, 130]) { g.fillStyle = 'rgb(70,86,90)'; g.fillRect(0, y, 1920, 28); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, y + 4, 1920, 6); g.fillStyle = 'rgb(40,50,54)'; for (let x = 20; x < 1920; x += 120) g.fillRect(x, y - 6, 12, 40); }
      for (const x of [260, 900, 1500]) { g.fillStyle = 'rgb(62,78,82)'; g.fillRect(x, 150, 34, 560); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 4, 150, 8, 560); }
      g.beginPath(); g.arc(1660, 360, 118, 0, TAU); g.fillStyle = 'rgb(54,68,72)'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#06080c'; g.stroke(); g.beginPath(); g.arc(1660, 360, 84, 0, TAU); g.lineWidth = 6; g.stroke(); g.beginPath(); g.moveTo(1660, 276); g.lineTo(1660, 444); g.moveTo(1576, 360); g.lineTo(1744, 360); g.stroke();
      g.beginPath(); g.arc(520, 300, 84, 0, TAU); g.fillStyle = 'rgb(220,216,196)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#06080c'; g.stroke(); const na = -2.2 + 1.6 * C(((R.props || {}).gauge) ?? 0.4); g.beginPath(); g.moveTo(520, 300); g.lineTo(520 + 62 * Math.cos(na), 300 + 62 * Math.sin(na)); g.lineWidth = 6; g.stroke(); for (let k = 0; k < 9; k++) { const a = -2.2 + k * 0.2; g.beginPath(); g.moveTo(520 + 66 * Math.cos(a), 300 + 66 * Math.sin(a)); g.lineTo(520 + 76 * Math.cos(a), 300 + 76 * Math.sin(a)); g.lineWidth = 3; g.stroke(); }
      g.fillStyle = 'rgb(46,56,60)'; g.fillRect(0, 700, 1920, 230); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; for (let x = 0; x < 1920; x += 60) { g.beginPath(); g.moveTo(x, 700); g.lineTo(x - 40, 930); g.stroke(); }
      g.save(); g.translate(1150, 680); CB.rr(g, -260, -30, 520, 56, 28); g.fillStyle = 'rgb(116,124,120)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(220,190,60)'; g.fillRect(150, -30, 24, 56); g.fillStyle = 'rgb(196,36,40)'; g.beginPath(); g.moveTo(260, -26); g.quadraticCurveTo(300, 0, 260, 22); g.closePath(); g.fill(); g.stroke(); g.restore();
    },
    front(R, t) { const L = ((R.props || {}).lamp) || 0; g.fillStyle = `rgba(255,30,24,${0.10 + 0.20 * L})`; g.fillRect(0, 0, 1920, 930); const vg = g.createRadialGradient(960, 440, 300, 960, 440, 1100); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = vg; g.fillRect(0, 0, 1920, 930); },
    novig: true,
  };
  const oasDecor = (t) => {   // the hall of the OAS: a cornice, windows with sky and frames, curtains, two wall seals, flickering wall lamps
    g.fillStyle = 'rgb(96,70,54)'; g.fillRect(0, 0, 1920, 26); g.fillStyle = 'rgb(176,134,70)'; g.fillRect(0, 24, 1920, 8); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 32, 1920, 10);
    [140, 520, 900, 1280, 1660].forEach((x, i) => {
      const sk = g.createLinearGradient(0, 70, 0, 350); sk.addColorStop(0, 'rgb(120,170,214)'); sk.addColorStop(1, 'rgb(196,222,238)'); g.fillStyle = sk; g.fillRect(x - 60, 70, 120, 280);
      g.save(); g.beginPath(); g.rect(x - 60, 70, 120, 280); g.clip(); const cx = x - 90 + ((t * (6 + i * 1.7) + i * 80) % 240); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx, 140 + i * 9, 34, 11, 0, 0, TAU); g.ellipse(cx + 22, 132 + i * 9, 22, 10, 0, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = '#06080c'; g.lineWidth = 5; g.strokeRect(x - 60, 70, 120, 280); g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 350); g.moveTo(x - 60, 210); g.lineTo(x + 60, 210); g.stroke();
      for (const sd of [-1, 1]) { const cxs = x + sd * 78, sw = 6 * Math.sin(t * 0.7 + i + sd); g.beginPath(); g.moveTo(cxs - sd * 22, 56); g.lineTo(cxs + sd * 22, 56); g.quadraticCurveTo(cxs + sd * 26 + sw, 220, cxs + sd * 18 + sw, 372); g.lineTo(cxs - sd * 30 + sw, 372); g.quadraticCurveTo(cxs - sd * 20, 220, cxs - sd * 22, 56); g.closePath(); g.fillStyle = 'rgb(120,40,50)'; g.fill(); g.lineWidth = 4; g.stroke(); }
    });
    for (const x of [710, 1470]) { g.save(); g.translate(x, 190); g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fillStyle = 'rgb(232,222,196)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#06080c'; g.stroke(); g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.fillStyle = 'rgb(56,78,112)'; g.fill(); g.stroke(); g.fillStyle = 'rgb(255,214,100)'; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * 36, Math.sin(a) * 36, 4.5, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fillStyle = 'rgb(108,176,120)'; g.fill(); g.lineWidth = 4; g.stroke(); g.restore(); }
    for (const x of [330, 1090]) { const fl = 0.8 + 0.2 * Math.sin(t * 7 + x) * Math.sin(t * 2.3); glow(x, 170, 150, '255,222,150', 0.30 * fl); g.beginPath(); g.moveTo(x - 6, 190); g.lineTo(x + 6, 190); g.lineTo(x + 20, 130); g.lineTo(x - 20, 130); g.closePath(); g.fillStyle = 'rgb(214,170,90)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = `rgba(255,236,170,${0.6 + 0.3 * fl})`; g.beginPath(); g.ellipse(x, 160, 7, 12, 0, 0, TAU); g.fill(); }
  };
  TH.oas = {
    own: true,
    back(R, t) {
      wallPanels('rgb(214,208,190)', 'rgb(150,126,98)', 'rgb(110,84,60)'); g.fillStyle = 'rgb(88,64,50)'; g.fillRect(0, 668, 1920, 262);
      for (const x of [140, 520, 900, 1280, 1660]) { g.fillStyle = 'rgb(56,78,112)'; g.fillRect(x - 70, 60, 140, 300); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x - 60, 70, 120, 280); }
      oasDecor(t);
      const rows = [R.balls.slice(0, 10), R.balls.slice(10)];
      rows.forEach((row, ri) => { const ty = ri ? 700 : 480; for (const b of row) CU.setBall(b, t); g.fillStyle = 'rgb(120,86,60)'; g.fillRect(0, ty, 1920, 66); g.fillStyle = 'rgb(86,58,42)'; g.fillRect(0, ty + 66, 1920, 14); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.strokeRect(-4, ty, 1928, 80); for (const b of row) plateAt(b.plate || b.id, b.x, ty + 40, 20, b.vote || null); });
    },
    front() {},
  };
  TH.cafe = {
    back(R, t) {
      g.fillStyle = 'rgb(126,86,64)'; g.fillRect(0, 0, 1920, 670); g.fillStyle = 'rgba(0,0,0,0.14)'; for (let x = 0; x < 1920; x += 120) g.fillRect(x, 0, 60, 670);
      windowAt(1180, 170, 560, 360, 'rgb(150,186,214)', 3); g.fillStyle = 'rgb(66,70,86)'; for (const [x, w] of [[1250, 90], [1430, 120], [1620, 80]]) g.fillRect(x, 430, w, 90);
      for (let y = 668; y < 930; y += 66) for (let x = (y / 66 % 2) * 66 - 66; x < 1920; x += 132) { g.fillStyle = 'rgb(236,230,214)'; g.fillRect(x, y, 66, 66); g.fillStyle = 'rgb(46,40,44)'; g.fillRect(x + 66, y, 66, 66); }
      g.fillStyle = 'rgb(214,170,90)'; g.beginPath(); g.moveTo(480, 120); g.lineTo(540, 120); g.lineTo(580, 200); g.lineTo(440, 200); g.closePath(); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgba(255,226,150,0.14)'; g.beginPath(); g.moveTo(440, 200); g.lineTo(580, 200); g.lineTo(760, 668); g.lineTo(260, 668); g.closePath(); g.fill();
    },
    front(R, t) {
      g.fillStyle = 'rgb(236,232,222)'; g.beginPath(); g.ellipse(960, 700, 520, 76, 0, 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(170,150,126)'; g.fillRect(940, 770, 40, 160);
      for (const x of [820, 1100]) { g.fillStyle = '#fff'; CB.rr(g, x - 26, 650, 52, 40, 10); g.fill(); g.lineWidth = 4; g.stroke(); g.fillStyle = 'rgb(70,40,28)'; g.fillRect(x - 20, 654, 40, 8); }
    },
  };
  TH.lab = {
    back(R, t) {
      wallPanels('rgb(78,98,92)', 'rgb(52,70,66)', 'rgb(130,150,140)'); g.fillStyle = 'rgb(40,50,50)'; g.fillRect(0, 668, 1920, 262);
      CB.rr(g, 160, 100, 560, 330, 8); g.fillStyle = 'rgb(150,110,70)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, r] of [[260, 200, 0.1], [420, 170, -0.08], [560, 260, 0.06], [330, 330, -0.05]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillRect(-52, -36, 104, 72); g.restore(); } g.strokeStyle = 'rgb(220,50,50)'; g.lineWidth = 4; g.beginPath(); g.moveTo(260, 200); g.lineTo(420, 170); g.lineTo(560, 260); g.lineTo(330, 330); g.stroke();
      const cx = 1450, cy = 345, r = 80; g.beginPath(); g.arc(cx, cy, r + 14, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(cx, cy, r + 8, 0, TAU); g.fillStyle = '#06080c'; g.fill(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = 'rgb(246,242,230)'; g.fill(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); g.lineWidth = i % 3 ? 4 : 8; g.strokeStyle = '#06080c'; g.stroke(); }
      H.clockHands(cx, cy, r, 3, 20, t * 6);
    },
    front(R, t) {
      g.fillStyle = 'rgb(88,92,96)'; g.beginPath(); g.moveTo(250, 650); g.lineTo(1670, 650); g.lineTo(1900, 806); g.lineTo(20, 806); g.closePath(); g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(60,64,68)'; g.fillRect(20, 806, 1880, 124); g.strokeRect(20, 806, 1880, 124);
      g.fillStyle = 'rgba(255,252,230,0.9)'; g.beginPath(); g.moveTo(420, 668); g.lineTo(1500, 668); g.lineTo(1640, 780); g.lineTo(290, 780); g.closePath(); g.fill();
      const ph = [[640, 720, -0.1], [860, 730, 0.08], [1080, 718, -0.04], [1280, 728, 0.1]]; for (const [x, y, rot] of ph) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#fff'; g.fillRect(-80, -48, 160, 96); g.fillStyle = 'rgb(116,122,130)'; g.fillRect(-72, -40, 144, 80); g.fillStyle = 'rgb(70,76,86)'; g.fillRect(-48, -12, 34, 16); g.fillRect(2, -26, 44, 10); g.fillRect(-20, 14, 60, 8); g.strokeStyle = '#06080c'; g.lineWidth = 3; g.strokeRect(-80, -48, 160, 96); g.restore(); }
      const m = (R.props || {}).mag; if (m != null) { const mx = 560 + 900 * C(m), my = 700 + 10 * Math.sin(t * 2); g.save(); g.translate(mx, my); g.beginPath(); g.arc(0, 0, 70, 0, TAU); g.fillStyle = 'rgba(200,236,255,0.28)'; g.fill(); g.lineWidth = 12; g.strokeStyle = '#06080c'; g.stroke(); g.lineWidth = 7; g.strokeStyle = 'rgb(206,170,70)'; g.stroke(); g.lineCap = 'round'; g.beginPath(); g.moveTo(50, 50); g.lineTo(130, 130); g.lineWidth = 22; g.strokeStyle = '#06080c'; g.stroke(); g.lineWidth = 12; g.strokeStyle = 'rgb(120,80,50)'; g.stroke(); g.restore(); }
    },
  };


  // ---------------------------------------------------------------- PATIENT ZERO: the Antarctic hut (Cape Adare) and the night airport apron
  // ---- the radio booth (LUXEMBOURG RADIO): foam walls, a gold sign, a studio window, the ON AIR lamp (props.onair 1 lit .. 0 dark), a mixing desk with meters, one big old microphone
  TH.radio = {
    back(R, t) {
      const pr = R.props || {}, on = pr.onair ?? 1;
      wallPanels('rgb(30,58,66)', 'rgb(20,38,46)', 'rgb(176,134,60)');
      for (const x0 of [48, 1488]) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) inkRR(x0 + i * 76, 86 + j * 92, 70, 84, 6, (i + j) % 2 ? 'rgb(22,42,50)' : 'rgb(38,68,76)', 4);
      inkRR(600, 246, 720, 92, 10, 'rgb(14,26,32)', 6); CB.text(g, 'LUXEMBOURG RADIO', 960, 312, { size: 46, weight: 900, spacing: 8, align: 'center', fill: 'rgb(226,184,84)' }); g.strokeStyle = 'rgb(176,134,60)'; g.lineWidth = 3; g.strokeRect(612, 258, 696, 68);
      g.save(); g.translate(0, 112);
      inkRR(660, 240, 600, 230, 10, 'rgb(12,22,28)', 6); g.fillStyle = 'rgb(44,84,96)'; g.fillRect(676, 256, 568, 198); g.fillStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(676, 256); g.lineTo(820, 256); g.lineTo(700, 454); g.lineTo(676, 454); g.closePath(); g.fill();
      g.fillStyle = 'rgb(28,52,62)'; g.fillRect(740, 340, 120, 114); g.fillRect(1040, 360, 150, 94); g.fillStyle = 'rgb(255,214,120)'; g.fillRect(760, 360, 30, 20); g.fillRect(1070, 380, 40, 18);
      g.restore();
      CB.rr(g, 1400, 226, 240, 74, 12); g.fillStyle = on > 0.5 ? `rgba(210,32,32,${0.7 + 0.3 * Math.sin(t * 5)})` : 'rgb(46,26,28)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); CB.text(g, 'ON AIR', 1520, 278, { size: 42, weight: 900, spacing: 6, align: 'center', fill: on > 0.5 ? '#fff' : 'rgb(96,70,72)' });
      g.save(); g.translate(290, 400); g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.fillStyle = 'rgb(236,228,206)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#06080c'; g.stroke(); g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(Math.cos(a) * 68, Math.sin(a) * 68); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(t * 0.1 - 1.2) * 44, Math.sin(t * 0.1 - 1.2) * 44); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(t * 0.0083 + 0.7) * 30, Math.sin(t * 0.0083 + 0.7) * 30); g.stroke(); g.restore();
      g.fillStyle = 'rgb(18,32,38)'; g.fillRect(0, 668, 1920, 262);
    },
    front(R, t) {
      const pr = R.props || {}, vu = pr.vu ?? 0.5;
      deskFront(['rgb(86,60,46)', 'rgb(62,44,36)', 'rgb(44,30,26)']);
      inkRR(330, 676, 1260, 112, 10, 'rgb(40,46,52)', 6);
      for (let i = 0; i < 16; i++) { const x = 380 + i * 52, lv = 0.3 + 0.5 * Math.abs(Math.sin(t * (0.7 + i * 0.13) + i)) * (vu > 0.05 ? 1 : 0.3); g.fillStyle = '#06080c'; g.fillRect(x - 3, 700, 6, 70); g.fillStyle = i % 3 ? 'rgb(220,214,196)' : 'rgb(226,184,84)'; g.fillRect(x - 12, 770 - lv * 60, 24, 14); g.strokeStyle = '#06080c'; g.lineWidth = 3; g.strokeRect(x - 12, 770 - lv * 60, 24, 14); }
      for (const cx of [1380, 1500]) { g.save(); g.translate(cx, 724); CB.rr(g, -50, -34, 100, 68, 8); g.fillStyle = 'rgb(236,228,206)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.beginPath(); g.arc(0, 22, 40, Math.PI * 1.15, Math.PI * 1.85); g.lineWidth = 3; g.stroke(); const na = -0.9 + 1.8 * C(vu * (0.7 + 0.3 * Math.sin(t * 7 + cx))); g.lineWidth = 4; g.strokeStyle = 'rgb(190,30,30)'; g.beginPath(); g.moveTo(0, 22); g.lineTo(Math.sin(na) * 38, 22 - Math.cos(na) * 38); g.stroke(); g.restore(); }
      g.strokeStyle = '#06080c'; g.lineWidth = 16; g.beginPath(); g.moveTo(960, 676); g.lineTo(960, 560); g.stroke(); g.strokeStyle = 'rgb(130,136,146)'; g.lineWidth = 8; g.stroke(); CB.rr(g, 920, 440, 80, 140, 36); g.fillStyle = 'rgb(58,64,76)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(932, 458 + i * 20, 56, 4);
      if (pr.bulletin) { g.save(); g.translate(560, 712); g.rotate(-0.05); g.fillStyle = '#fff'; g.fillRect(-90, -48, 180, 96); g.strokeStyle = '#06080c'; g.lineWidth = 4; g.strokeRect(-90, -48, 180, 96); g.fillStyle = 'rgba(20,16,26,0.7)'; for (let i = 0; i < 6; i++) g.fillRect(-72, -32 + i * 13, 144 - (i % 3) * 24, 5); g.restore(); }
    },
  };
  // ---- the airport hall: departures board (props.board 0..1: ON TIME, DELAYED, CANCELLED, row by row), a window onto the apron, benches, a check-in desk with the SCREENING plate
  TH.terminal = {
    back(R, t) {
      const pr = R.props || {}, bd = pr.board ?? 0;
      wallPanels('rgb(176,188,204)', 'rgb(128,142,162)', 'rgb(66,80,102)'); g.fillStyle = 'rgb(112,124,142)'; g.fillRect(0, 668, 1920, 262); g.fillStyle = 'rgba(255,255,255,0.07)'; for (let x = 0; x < 1920; x += 120) g.fillRect(x, 668, 4, 262);
      windowAt(1120, 84, 700, 380, 'rgb(46,66,112)', 3); g.fillStyle = 'rgb(34,40,56)'; g.fillRect(1132, 330, 676, 40);
      g.save(); g.beginPath(); g.rect(1132, 96, 676, 360); g.clip(); g.fillStyle = 'rgb(30,36,56)'; g.fillRect(1132, 340, 676, 120); for (let i = 0; i < 14; i++) { g.fillStyle = (Math.floor(t * 3) + i) % 4 ? 'rgb(255,214,120)' : 'rgb(120,90,40)'; g.fillRect(1150 + i * 48, 400, 18, 6); }
        const px = 1300 + 40 * Math.sin(t * 0.2); g.fillStyle = 'rgb(236,240,246)'; g.beginPath(); g.ellipse(px, 300, 190, 34, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(px - 30, 300); g.lineTo(px - 150, 220); g.lineTo(px - 110, 300); g.closePath(); g.fill(); g.beginPath(); g.moveTo(px - 150, 296); g.lineTo(px - 210, 230); g.lineTo(px - 180, 300); g.closePath(); g.fill(); g.fillStyle = 'rgb(86,110,170)'; g.fillRect(px - 100, 296, 220, 10); g.fillStyle = Math.sin(t * 6) > 0 ? 'rgb(255,60,60)' : 'rgb(110,30,30)'; g.beginPath(); g.arc(px - 200, 232, 6, 0, TAU); g.fill(); g.restore();
      inkRR(90, 132, 880, 400, 12, 'rgb(14,18,26)', 7); CB.text(g, 'DEPARTURES', 530, 184, { size: 44, weight: 900, spacing: 12, align: 'center', fill: 'rgb(255,200,66)' });
      const rows = [['AUCKLAND', '08:10'], ['SINGAPORE', '08:25'], ['DUBAI', '08:40'], ['LONDON', '09:05'], ['NEW YORK', '09:30'], ['SYDNEY', '09:55']];
      rows.forEach(([city, tm], i) => { const y = 240 + i * 46, st = C(bd * 3.4 - i * 0.28), stage = st < 0.34 ? 0 : st < 0.67 ? 1 : 2, txt = ['ON TIME', 'DELAYED', 'CANCELLED'][stage], col = ['rgb(110,230,120)', 'rgb(255,200,66)', 'rgb(255,92,80)'][stage]; g.fillStyle = 'rgba(255,255,255,0.05)'; if (i % 2) g.fillRect(104, y - 30, 852, 42); CB.text(g, tm, 124, y, { size: 30, weight: 800, spacing: 3, fill: 'rgb(180,196,220)' }); CB.text(g, city, 270, y, { size: 30, weight: 800, spacing: 4, fill: '#fff' }); CB.text(g, txt, 940, y, { size: 30, weight: 900, spacing: 3, align: 'right', fill: (stage === 1 || stage === 2) && Math.sin(t * 6 + i) < -0.3 ? 'rgba(0,0,0,0)' : col }); });
    },
    front(R, t) {
      g.fillStyle = 'rgb(86,98,118)'; for (const x of [120, 1420]) { CB.rr(g, x, 600, 360, 40, 10); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); }
      deskFront(['rgb(150,160,176)', 'rgb(112,122,140)', 'rgb(78,88,106)'], 668);
      plateAt('SCREENING', 960, 728, 26); CB.rr(g, 1500, 690, 150, 70, 8); g.fillStyle = 'rgb(58,66,84)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(110,230,120)'; g.fillRect(1516, 706, 118, 22); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(1516, 706, 118, 6);
    },
  };
  TH.hut = {
    back(R, t) {
      g.fillStyle = 'rgb(66,44,32)'; g.fillRect(0, 0, 1920, 668);
      for (let x = 0, i = 0; x < 1920; x += 112, i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,220,170,0.045)'; g.fillRect(x, 0, 112, 668); g.fillStyle = 'rgba(10,6,4,0.55)'; g.fillRect(x, 0, 4, 668); g.fillStyle = 'rgba(20,12,8,0.7)'; for (const ny of [90, 300, 520]) { g.beginPath(); g.arc(x + 18, ny, 4, 0, TAU); g.fill(); } }
      g.fillStyle = 'rgb(40,28,22)'; g.fillRect(0, 668, 1920, 262); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < 1920; x += 150) g.fillRect(x, 668, 5, 262); g.fillStyle = 'rgb(92,64,44)'; g.fillRect(0, 664, 1920, 8);
      // the frosted window, snow blowing past
      const wx = 1360, wy = 96, ww = 380, wh = 300; CB.rr(g, wx - 14, wy - 14, ww + 28, wh + 28, 10); g.fillStyle = '#06080c'; g.fill();
      g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); const sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, 'rgb(150,184,214)'); sk.addColorStop(1, 'rgb(226,238,248)'); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh);
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const a = CB.hash(i * 3 + 1), b = CB.hash(i * 3 + 2), x = wx + ((a * ww + t * (110 + b * 90)) % ww), y = wy + ((b * wh + t * 36) % wh); g.globalAlpha = 0.4 + 0.5 * b; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 16 - 12 * b, y + 4); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,0.55)'; for (const [cx, cy, dx, dy] of [[wx, wy, 1, 1], [wx + ww, wy, -1, 1], [wx, wy + wh, 1, -1], [wx + ww, wy + wh, -1, -1]]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * 130, cy); g.quadraticCurveTo(cx + dx * 50, cy + dy * 50, cx, cy + dy * 120); g.closePath(); g.fill(); } g.restore();
      g.fillStyle = '#06080c'; g.fillRect(wx + ww / 2 - 6, wy, 12, wh); g.fillRect(wx, wy + wh / 2 - 6, ww, 12);
      // two bunks on the left
      for (const [y, c] of [[360, 'rgb(122,52,48)'], [500, 'rgb(70,86,112)']]) { g.fillStyle = 'rgb(54,38,28)'; g.fillRect(70, y, 480, 22); g.fillStyle = c; g.fillRect(84, y - 44, 452, 46); g.fillStyle = 'rgba(255,255,255,0.14)'; for (let k = 0; k < 4; k++) g.fillRect(84, y - 40 + k * 12, 452, 4); g.fillStyle = 'rgb(226,218,196)'; CB.rr(g, 96, y - 62, 120, 28, 12); g.fill(); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.stroke(); }
      g.fillStyle = 'rgb(44,30,22)'; for (const x of [62, 544]) g.fillRect(x, 270, 14, 270);
      // a shelf of old tins across the back wall
      g.fillStyle = 'rgb(48,34,26)'; g.fillRect(660, 258, 600, 14); const tins = [[686, 52, 'rgb(176,60,52)'], [756, 44, 'rgb(60,96,140)'], [820, 56, 'rgb(196,160,60)'], [900, 44, 'rgb(176,60,52)'], [968, 50, 'rgb(86,120,84)'], [1040, 58, 'rgb(60,96,140)'], [1120, 46, 'rgb(196,160,60)'], [1186, 52, 'rgb(176,60,52)']];
      for (const [x, w, c] of tins) { g.fillStyle = c; g.fillRect(x, 258 - 52, w, 52); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.strokeRect(x, 258 - 52, w, 52); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 4, 258 - 38, w - 8, 8); }
      // an iron stove with a pipe through the roof
      g.fillStyle = 'rgb(20,22,26)'; g.fillRect(1816, 0, 28, 470); g.fillStyle = 'rgb(34,36,42)'; CB.rr(g, 1752, 470, 160, 194, 10); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); const fl = 0.7 + 0.3 * Math.sin(t * 11) * Math.sin(t * 7.3); g.fillStyle = `rgba(255,${150 + 40 * fl | 0},60,${0.85})`; CB.rr(g, 1792, 560, 80, 60, 8); g.fill(); g.stroke();
      glow(1830, 590, 300, '255,150,60', 0.16 + 0.05 * fl);
    },
    front(R, t) {
      deskFront(['rgb(112,80,54)', 'rgb(86,60,42)', 'rgb(60,42,30)']);
      const pr = R.props || {}, k = C(pr.tin ?? 0), gl = C(pr.glow ?? 0), cx = 840, cy = 718;
      if (gl > 0) glow(cx, cy - 70, 300, '110,255,120', 0.42 * gl);
      // the tin: red body, gold bands, a lid that swings up on a hinge at the back
      g.save(); g.translate(cx, cy); CB.rr(g, -78, -70, 156, 70, 8); g.fillStyle = 'rgb(176,60,52)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(222,184,86)'; g.fillRect(-78, -62, 156, 7); g.fillRect(-78, -14, 156, 7);
      CB.text(g, 'FRUIT CAKE', 0, -30, { size: 17, weight: 900, spacing: 3, align: 'center', fill: 'rgb(250,238,200)' }); CB.text(g, '1910', 0, -12, { size: 13, weight: 800, spacing: 4, align: 'center', fill: 'rgb(222,184,86)' });
      if (k > 0.3) { g.fillStyle = 'rgb(122,76,40)'; g.beginPath(); g.ellipse(0, -70, 70, 16, 0, 0, TAU); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = `rgb(${90 + 80 * gl | 0},${60 + 150 * gl | 0},${40 + 50 * gl | 0})`; for (const [x, y] of [[-34, -72], [-8, -66], [22, -73], [44, -68], [-50, -66], [4, -78]]) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); } }
      g.save(); g.translate(-80, -70); g.rotate(-k * 1.2); CB.rr(g, 0, -16, 160, 16, 6); g.fillStyle = 'rgb(196,70,60)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.restore();
      if (gl > 0) { g.save(); g.fillStyle = `rgba(150,255,140,${0.5 * gl})`; for (let i = 0; i < 9; i++) { const a = CB.hash(i + 40), b = CB.hash(i + 60), up = ((t * (30 + 24 * b) + a * 160) % 170); g.beginPath(); g.arc(-52 + a * 104 + 10 * Math.sin(t * 2 + i), -76 - up, 4 + 4 * b, 0, TAU); g.globalAlpha = gl * (1 - up / 170) * 0.8; g.fill(); } g.restore(); }
      g.restore();
      // a lantern and a tin mug
      g.save(); g.translate(1480, 700); CB.rr(g, -34, -64, 68, 70, 8); g.fillStyle = 'rgb(48,52,60)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = 'rgb(255,214,120)'; g.fillRect(-22, -52, 44, 44); g.restore(); glow(1480, 650, 220, '255,200,110', 0.26);
      g.save(); g.translate(330, 704); CB.rr(g, -26, -42, 52, 44, 8); g.fillStyle = 'rgb(160,168,178)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.restore();
    },
  };
  // the lamp over the table and the dust in its light (drawn over the balls so the light falls on them)
  const huLight = (t, R) => { const sw = 0.03 * Math.sin(t * 0.9), fl = 0.9 + 0.1 * Math.sin(t * 13.1) * Math.sin(t * 5.3); g.save(); g.translate(960, 0); g.rotate(sw); g.strokeStyle = '#06080c'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 150); g.stroke(); g.restore();
    const lx = 960 + Math.sin(sw) * 150, ly = 150 * Math.cos(sw); glow(lx, ly + 20, 520, '255,196,110', 0.30 * fl); g.fillStyle = 'rgb(46,50,58)'; g.beginPath(); g.moveTo(lx - 26, ly); g.lineTo(lx + 26, ly); g.lineTo(lx + 36, ly + 46); g.lineTo(lx - 36, ly + 46); g.closePath(); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.fillStyle = `rgba(255,224,150,${fl})`; g.fillRect(lx - 20, ly + 12, 40, 28);
    dust(t, 520, 200, 900, 460, 26, 91, 0.26); const gl = C((R.props || {}).glow ?? 0); if (gl > 0) { g.fillStyle = `rgba(60,200,90,${0.09 * gl})`; g.fillRect(0, 0, 1920, 930); } };

  // ---- the night apron: a floodlit airport, a parked airliner, the tower and its beacon, fog on the tarmac
  const apronBack = (t) => {
    const sk = g.createLinearGradient(0, 0, 0, 520); sk.addColorStop(0, 'rgb(6,12,30)'); sk.addColorStop(0.7, 'rgb(28,36,70)'); sk.addColorStop(1, 'rgb(64,66,96)'); g.fillStyle = sk; g.fillRect(0, 0, 1920, 520);
    g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const a = CB.hash(i * 2 + 1), b = CB.hash(i * 2 + 2); g.globalAlpha = (0.25 + 0.6 * b) * (0.6 + 0.4 * Math.sin(t * (0.8 + b * 2) + i)); g.fillRect(a * 1920, b * 330, 2 + b * 1.5, 2 + b * 1.5); } g.globalAlpha = 1;
    glow(180, 520, 520, '90,230,120', 0.10);
    // the terminal and the tower
    g.fillStyle = 'rgb(18,24,44)'; g.fillRect(1120, 330, 800, 200); g.fillStyle = 'rgb(26,34,60)'; g.fillRect(1120, 322, 800, 10);
    for (let x = 1150; x < 1900; x += 48) for (const y of [350, 400, 450]) { const on = CB.hash(x * 0.37 + y) > 0.28; g.fillStyle = on ? 'rgba(255,226,150,0.85)' : 'rgba(40,52,80,0.9)'; g.fillRect(x, y, 30, 26); }
    g.fillStyle = 'rgb(20,26,46)'; g.fillRect(990, 170, 50, 360); g.fillStyle = 'rgb(30,40,68)'; g.fillRect(968, 150, 94, 50); g.fillStyle = 'rgba(255,226,150,0.8)'; g.fillRect(978, 160, 74, 26);
    { const a = t * 1.7, bx = 1015 + Math.cos(a) * 36, ob = 0.5 + 0.5 * Math.cos(a); g.fillStyle = `rgba(255,70,60,${0.35 + 0.65 * ob})`; g.beginPath(); g.arc(bx, 140, 7, 0, TAU); g.fill(); glow(bx, 140, 60, '255,80,70', 0.4 * ob); }
    // a parked airliner behind the action
    g.save(); g.translate(0, 0); g.fillStyle = 'rgb(206,212,226)'; g.beginPath(); g.moveTo(240, 470); g.quadraticCurveTo(220, 420, 300, 416); g.lineTo(780, 416); g.quadraticCurveTo(900, 420, 930, 458); g.quadraticCurveTo(900, 490, 780, 492); g.lineTo(300, 492); g.quadraticCurveTo(230, 494, 240, 470); g.closePath(); g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke();
    g.fillStyle = 'rgb(176,60,52)'; g.beginPath(); g.moveTo(260, 420); g.lineTo(212, 316); g.lineTo(290, 316); g.lineTo(350, 418); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgb(150,158,176)'; g.beginPath(); g.moveTo(520, 470); g.lineTo(640, 520); g.lineTo(700, 520); g.lineTo(640, 466); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgb(255,226,150)'; for (let x = 330; x < 820; x += 34) { g.beginPath(); g.arc(x, 446, 7, 0, TAU); g.fill(); } g.restore();
    // the tarmac
    const gr = g.createLinearGradient(0, 520, 0, 930); gr.addColorStop(0, 'rgb(48,52,66)'); gr.addColorStop(1, 'rgb(24,26,36)'); g.fillStyle = gr; g.fillRect(0, 520, 1920, 410); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 520, 1920, 8);
    g.strokeStyle = 'rgba(236,196,60,0.8)'; g.lineWidth = 8; g.setLineDash([60, 40]); g.beginPath(); g.moveTo(0, 780); g.quadraticCurveTo(900, 700, 1920, 790); g.stroke(); g.setLineDash([]);
    for (let x = 40; x < 1920; x += 120) { const on = 0.5 + 0.5 * Math.sin(t * 3 + x * 0.05); g.fillStyle = `rgba(110,170,255,${0.4 + 0.6 * on})`; g.beginPath(); g.arc(x, 545, 5, 0, TAU); g.fill(); }
    // floodlights with their cones
    for (const x of [300, 1560]) { g.fillStyle = '#06080c'; g.fillRect(x - 5, 250, 10, 290); g.fillRect(x - 40, 238, 80, 16); g.fillStyle = 'rgba(255,248,214,0.95)'; for (const dx of [-28, 0, 28]) g.fillRect(x + dx - 8, 242, 16, 8); lightBeam([[x - 36, 252], [x + 36, 252], [x + 320, 900], [x - 320, 900]], '255,244,200', 0.10); glow(x, 250, 120, '255,244,200', 0.35); }
    // a boom gate and cones
    g.fillStyle = '#06080c'; g.fillRect(940, 560, 40, 80); g.fillStyle = 'rgb(210,52,48)'; CB.rr(g, 944, 566, 32, 66, 4); g.fill();
    const fg = g.createLinearGradient(0, 600, 0, 930); fg.addColorStop(0, 'rgba(160,220,180,0)'); fg.addColorStop(1, 'rgba(160,220,180,0.14)'); g.fillStyle = fg; g.fillRect(0, 600, 1920, 330);
    g.fillStyle = 'rgba(190,240,210,0.07)'; for (let i = 0; i < 5; i++) { const x = ((CB.hash(i + 11) * 2600 + t * (14 + i * 4)) % 2800) - 440; g.beginPath(); g.ellipse(x, 700 + i * 36, 300 + 40 * i, 36, 0, 0, TAU); g.fill(); }
  };

  // ---------------------------------------------------------------- v2: DETAIL. Quiet, slow things in the background so no scene is ever a still picture: dust in the light, swaying lamps, a turning fan, steam, rain, drips.
  const fr1 = (x) => x - Math.floor(x), H1 = (n) => CB.hash(Math.floor(n));
  const dust = (t, x0, y0, w, h, n, seed, a = 0.3) => {
    g.save(); g.fillStyle = '#fff';
    for (let i = 0; i < n; i++) { const a1 = H1(seed + i * 3 + 1), a2 = H1(seed + i * 3 + 2), a3 = H1(seed + i * 3 + 3), x = x0 + ((a1 * w + t * (5 + a3 * 9)) % w), y = y0 + h * fr1(a2 + t * (0.01 + a3 * 0.018)) + 7 * Math.sin(t * 0.7 + i);
      g.globalAlpha = a * (0.35 + 0.65 * Math.pow(Math.sin(t * 0.9 + i * 1.7), 2)); g.beginPath(); g.arc(x, y, 1.5 + a3 * 2.1, 0, TAU); g.fill(); }
    g.restore();
  };
  const lightBeam = (pts, col, a) => { const gr = g.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const glow = (x, y, r, col, a) => { const gl = g.createRadialGradient(x, y, 0, x, y, r); gl.addColorStop(0, `rgba(${col},${a})`); gl.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const inkRR = (x, y, w, h, r, fill, lw = 5) => { CB.rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = '#06080c'; g.stroke(); };
  const chandelier = (x, y, t, col = '255,214,130') => {
    g.save(); g.translate(x, 0); g.rotate(0.012 * Math.sin(t * 0.8)); g.translate(0, 0); g.strokeStyle = '#06080c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, y); g.stroke();
    glow(0, y + 24, 210, col, 0.34); g.beginPath(); g.ellipse(0, y + 14, 92, 18, 0, 0, TAU); g.fillStyle = 'rgb(196,150,62)'; g.fill(); g.lineWidth = 5; g.stroke();
    for (const bx of [-78, -39, 0, 39, 78]) { g.fillStyle = 'rgb(255,236,170)'; g.beginPath(); g.ellipse(bx, y - 6 + Math.abs(bx) * 0.06, 8, 14, 0, 0, TAU); g.fill(); g.lineWidth = 3; g.stroke(); }
    g.beginPath(); g.moveTo(-40, y + 26); g.lineTo(0, y + 74); g.lineTo(40, y + 26); g.closePath(); g.fillStyle = 'rgb(176,130,52)'; g.fill(); g.lineWidth = 5; g.stroke(); g.restore();
  };
  const plant = (x, y, s, t, ph = 0) => {   // a potted palm: pot, then leaves that sway
    g.save(); g.translate(x, y); g.scale(s, s);
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42 + 0.05 * Math.sin(t * 1.1 + i + ph), L = 150 - Math.abs(i - 3) * 14; g.save(); g.rotate(a + Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.25, -L * 0.62, 0, -L); g.quadraticCurveTo(-L * 0.25, -L * 0.62, 0, 0); g.fillStyle = i % 2 ? 'rgb(54,128,72)' : 'rgb(70,150,84)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.lineTo(26, 62); g.lineTo(-26, 62); g.closePath(); g.fillStyle = 'rgb(176,92,60)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); g.restore();
  };
  const steam = (x, y, t, n = 3, sc = 1) => { for (let k = 0; k < n; k++) { const p = fr1(t * 0.5 + k / n); g.save(); g.globalAlpha = 0.55 * (1 - p); g.beginPath(); g.arc(x + Math.sin(p * 6 + k) * 8 * sc, y - p * 70 * sc, (6 + p * 12) * sc, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore(); } };
  const DEC = {
    kremlin(t) {
      g.fillStyle = 'rgb(60,22,28)'; g.fillRect(0, 0, 1920, 30); g.fillStyle = 'rgb(176,134,60)'; g.fillRect(0, 28, 1920, 8); for (let x = 20; x < 1920; x += 60) { g.beginPath(); g.arc(x, 14, 6, 0, TAU); g.fill(); }
      for (const x of [0, 1884]) { g.fillStyle = 'rgb(70,26,32)'; g.fillRect(x, 36, 36, 632); g.fillStyle = 'rgb(176,134,60)'; g.fillRect(x + (x ? 0 : 30), 36, 6, 632); }
      g.strokeStyle = 'rgb(176,134,60)'; g.lineWidth = 3; for (let x = 60; x < 1860; x += 190) g.strokeRect(x, 490, 150, 150);
      chandelier(1090, 112, t);
      inkRR(1470, 96, 70, 96, 6, 'rgb(150,110,54)', 5); g.fillStyle = 'rgb(76,60,52)'; g.beginPath(); g.arc(1505, 132, 14, 0, TAU); g.fill(); g.beginPath(); g.ellipse(1505, 178, 26, 18, 0, Math.PI, TAU); g.fill();
    },
    havana(t) {
      g.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = 20; x < 1920; x += 80) g.fillRect(x, 470, 36, 200);
      g.fillStyle = 'rgb(176,132,70)'; g.fillRect(0, 0, 1920, 22); g.fillStyle = 'rgb(120,88,48)'; g.fillRect(0, 22, 1920, 6);
      g.save(); g.translate(1040, 54); g.strokeStyle = '#06080c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -54); g.lineTo(0, -10); g.stroke();
      for (let k = 0; k < 4; k++) { const a = t * 3.4 + k * Math.PI / 2, ca = Math.cos(a); g.save(); g.rotate(0); g.beginPath(); g.ellipse(ca * 120, 6 + Math.sin(a) * 6, 112, 13, 0, 0, TAU); g.fillStyle = k % 2 ? 'rgb(150,104,60)' : 'rgb(126,86,48)'; g.globalAlpha = 0.5 + 0.5 * Math.abs(ca); g.fill(); g.lineWidth = 5; g.stroke(); g.restore(); }
      g.beginPath(); g.ellipse(0, -6, 26, 14, 0, 0, TAU); g.fillStyle = 'rgb(210,170,70)'; g.fill(); g.lineWidth = 5; g.stroke(); g.restore();
      plant(78, 668, 0.9, t, 1); plant(1860, 668, 0.75, t, 4);
      g.fillStyle = 'rgb(236,190,60)'; for (const x of [330, 760]) { g.strokeStyle = '#06080c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 28); g.lineTo(x, 70 + 4 * Math.sin(t * 0.9 + x)); g.stroke(); g.beginPath(); g.arc(x, 82 + 4 * Math.sin(t * 0.9 + x), 13, 0, TAU); g.fill(); g.stroke(); glow(x, 82, 90, '255,220,120', 0.28); }
    },
    un(t) {
      g.fillStyle = 'rgba(255,238,190,0.85)'; for (let x = 130; x < 1920; x += 220) { g.beginPath(); g.ellipse(x, 22, 54, 12, 0, 0, TAU); g.fill(); glow(x, 30, 120, '255,238,190', 0.16); }
      for (let i = 0; i < 18; i++) { const x = 40 + i * 106, col = ['rgb(82,110,160)', 'rgb(160,92,86)', 'rgb(98,140,110)', 'rgb(190,164,86)'][i % 4]; g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 70, 40); g.lineTo(x + 35, 98 + 4 * Math.sin(t * 1.3 + i)); g.closePath(); g.fillStyle = col; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = 'rgba(6,8,12,0.7)'; g.stroke(); }
      g.save(); g.globalAlpha = 0.34; g.fillStyle = 'rgb(24,34,56)'; for (let i = 0; i < 17; i++) { const x = 90 + i * 112; g.beginPath(); g.arc(x, 590 + (i % 2) * 6, 26, 0, TAU); g.fill(); CB.rr(g, x - 38, 614 + (i % 2) * 6, 76, 60, 22); g.fill(); } g.restore();
    },
    tv(t) {
      g.fillStyle = 'rgb(122,70,56)'; g.fillRect(0, 0, 1920, 22); for (const x of [16, 1830]) { g.fillStyle = 'rgb(126,56,62)'; g.beginPath(); g.moveTo(x, 22); g.quadraticCurveTo(x + 24, 200, x + 14, 420 + 10 * Math.sin(t * 0.8)); g.lineTo(x + 70, 420); g.quadraticCurveTo(x + 76, 200, x + 56, 22); g.closePath(); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); }
      g.save(); g.translate(1840, 640); g.strokeStyle = '#06080c'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -330); g.stroke(); g.strokeStyle = 'rgb(176,150,110)'; g.lineWidth = 5; g.stroke(); g.beginPath(); g.moveTo(-60, -330); g.lineTo(60, -330); g.lineTo(44, -420); g.lineTo(-44, -420); g.closePath(); g.fillStyle = 'rgb(232,206,150)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke(); glow(0, -330, 200, '255,226,150', 0.3); g.restore();
      plant(1130, 520, 0.6, t, 2);
    },
    sub(t) {
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 4; for (const y of [380, 560]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1920, y); g.stroke(); g.fillStyle = 'rgba(190,210,210,0.35)'; for (let x = 30; x < 1920; x += 70) { g.beginPath(); g.arc(x, y + 10, 3.4, 0, TAU); g.fill(); } }
      for (const x of [700, 1330]) { const sw = 0.05 * Math.sin(t * 0.9 + x); g.save(); g.translate(x, 160); g.rotate(sw); g.strokeStyle = '#06080c'; g.lineWidth = 5; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(0, 20 + k * 26, 9, 14, 0, 0, TAU); g.stroke(); } g.restore(); }
      g.save(); g.translate(1110, 150); g.strokeStyle = '#06080c'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 540); g.moveTo(62, 0); g.lineTo(62, 540); g.stroke(); for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(0, 20 + k * 33); g.lineTo(62, 20 + k * 33); g.stroke(); } g.restore();
      steam(920, 168, t, 4, 1.5); steam(1500, 168, t + 1.7, 3, 1.2);
      { const p = fr1(t / 1.7); if (p < 0.8) { const q = p / 0.8; drop(262, 170 + q * q * 470, 8, 1 - q * 0.4); } }
    },
    cafe(t) {
      g.fillStyle = 'rgb(34,40,52)'; g.fillRect(150, 130, 250, 170); g.lineWidth = 8; g.strokeStyle = 'rgb(126,86,52)'; g.strokeRect(150, 130, 250, 170); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.lineCap = 'round'; for (const [x, y, w] of [[176, 170, 150], [176, 204, 190], [176, 238, 110], [176, 270, 70]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y + 2); g.stroke(); }
      g.save(); g.beginPath(); g.rect(1192, 182, 536, 336); g.clip(); g.strokeStyle = 'rgba(210,230,250,0.45)'; g.lineWidth = 2; for (let i = 0; i < 46; i++) { const x = 1180 + H1(i * 2 + 1) * 580, sp = 380 + H1(i * 2 + 2) * 240, y = ((t * sp + H1(i) * 900) % 420) + 150; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y + 22); g.stroke(); } g.restore();
      for (const x of [980, 1060]) { g.strokeStyle = '#06080c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 80); g.stroke(); g.beginPath(); g.arc(x, 96, 20, Math.PI, TAU); g.fillStyle = 'rgb(214,170,90)'; g.fill(); g.stroke(); glow(x, 100, 110, '255,226,150', 0.3); }
      plant(1790, 668, 0.8, t, 6); plant(90, 668, 0.7, t, 3);
    },
    lab(t) {
      g.save(); g.strokeStyle = '#06080c'; g.lineWidth = 3; g.beginPath(); g.moveTo(780, 112); g.quadraticCurveTo(1000, 148, 1220, 112); g.stroke(); for (let i = 0; i < 5; i++) { const x = 840 + i * 80, y = 128 + 22 * Math.sin((x - 780) / 440 * Math.PI) * 0.8 + 6 * Math.sin(t * 0.8 + i), s = 0.03 * Math.sin(t * 0.9 + i); g.save(); g.translate(x, y); g.rotate(s); g.fillStyle = '#fff'; g.fillRect(-22, 0, 44, 52); g.fillStyle = 'rgb(116,122,130)'; g.fillRect(-18, 4, 36, 40); g.fillStyle = 'rgb(70,76,86)'; g.fillRect(-14, 14, 18, 8); g.lineWidth = 3; g.strokeRect(-22, 0, 44, 52); g.restore(); } g.restore();
      inkRR(1560, 280, 200, 390, 8, 'rgb(96,108,110)', 6); for (let k = 0; k < 4; k++) { inkRR(1574, 296 + k * 94, 172, 82, 5, 'rgb(112,126,128)', 4); inkRR(1630, 330 + k * 94, 60, 12, 4, 'rgb(46,52,54)', 3); }
      glow(1000, 30, 240, '255,246,200', 0.28); g.strokeStyle = '#06080c'; g.lineWidth = 5; g.beginPath(); g.moveTo(1000, 0); g.lineTo(1000, 30); g.stroke(); g.beginPath(); g.moveTo(950, 70); g.lineTo(1050, 70); g.lineTo(1030, 34); g.lineTo(970, 34); g.closePath(); g.fillStyle = 'rgb(90,110,100)'; g.fill(); g.stroke();
      for (const [x, y, c] of [[820, 230, 'rgb(120,200,150)'], [880, 218, 'rgb(220,150,80)'], [940, 232, 'rgb(130,170,230)']]) { g.fillStyle = 'rgb(96,70,48)'; g.fillRect(790, 250, 240, 12); g.strokeStyle = '#06080c'; g.lineWidth = 4; g.strokeRect(790, 250, 240, 12); inkRR(x - 18, y - 34, 36, 54, 8, 'rgba(220,240,240,0.5)', 4); g.fillStyle = c; g.fillRect(x - 13, y - 8, 26, 24); }
    },
  };
  function drop(x, y, s, a) { g.save(); g.globalAlpha = a; g.translate(x, y); g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.85, s * 0.9, 0, s * 0.9); g.bezierCurveTo(-s * 0.85, s * 0.9, -s * 0.9, -s * 0.1, 0, -s); g.fillStyle = 'rgb(150,214,240)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#06080c'; g.stroke(); g.restore(); }
  // light over the whole set (drawn after the balls and the front furniture): a window's beam, dust floating in it, a TV's flicker, a warm lamp
  const LIGHT = {
    hut: huLight,
    radio(t, R) { glow(960, 130, 520, '255,214,130', 0.07); const on = ((R && R.props) || {}).onair ?? 1; if (on > 0.5) glow(1580, 260, 300, '255,60,50', 0.10 + 0.04 * Math.sin(t * 5)); dust(t, 560, 120, 800, 520, 18, 111, 0.2); },
    terminal(t) { lightBeam([[1120, 84], [1820, 84], [1500, 800], [900, 800]], '230,238,255', 0.07); dust(t, 100, 100, 1500, 560, 22, 121, 0.22); },
    kremlin(t) { lightBeam([[110, 416], [410, 416], [880, 800], [420, 800]], '150,176,255', 0.07); dust(t, 120, 200, 760, 520, 22, 11, 0.26); },
    havana(t) { lightBeam([[1380, 430], [1800, 430], [1500, 820], [1000, 820]], '255,226,150', 0.1); dust(t, 1000, 160, 820, 560, 24, 21, 0.3); },
    un(t) { dust(t, 0, 80, 1920, 560, 26, 31, 0.2); },
    tv(t) { const fl = 0.75 + 0.25 * Math.sin(t * 17) * Math.sin(t * 5.3); glow(1450, 440, 520, '150,200,255', 0.09 * fl); dust(t, 100, 180, 1300, 480, 18, 41, 0.22); },
    sub(t) { dust(t, 0, 100, 1920, 600, 20, 51, 0.14); },
    cafe(t) { lightBeam([[1180, 520], [1740, 520], [1300, 860], [700, 860]], '230,238,255', 0.06); dust(t, 500, 140, 1300, 520, 22, 61, 0.26); },
    lab(t) { dust(t, 300, 120, 1300, 520, 20, 71, 0.22); },
    oas(t) { lightBeam([[460, 360], [580, 360], [760, 800], [420, 800]], '255,244,210', 0.08); lightBeam([[1220, 360], [1340, 360], [1560, 800], [1180, 800]], '255,244,210', 0.07); dust(t, 0, 60, 1920, 620, 26, 81, 0.24); },
  };
  CU.roomDecor = (R, t) => {   // the cabinet room: a pendant lamp, two framed portraits (generic silhouettes), a globe
    g.fillStyle = 'rgb(54,44,48)'; g.fillRect(0, 0, 1920, 24); g.fillStyle = 'rgb(110,98,86)'; g.fillRect(0, 22, 1920, 5);
    for (const x of [820, 1100]) { inkRR(x, 112, 98, 128, 6, 'rgb(150,114,66)', 5); g.fillStyle = 'rgb(176,180,186)'; g.fillRect(x + 10, 122, 78, 108); g.fillStyle = 'rgb(84,90,102)'; g.beginPath(); g.arc(x + 49, 164, 18, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x + 49, 224, 34, 30, 0, Math.PI, TAU); g.fill(); }
    g.save(); g.translate(960, 0); g.rotate(0.01 * Math.sin(t * 0.9)); g.strokeStyle = '#06080c'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 24); g.lineTo(0, 74); g.stroke(); glow(0, 118, 260, '255,226,160', 0.2); g.beginPath(); g.moveTo(-52, 118); g.lineTo(-24, 72); g.lineTo(24, 72); g.lineTo(52, 118); g.closePath(); g.fillStyle = 'rgb(66,92,76)'; g.fill(); g.lineWidth = 5; g.stroke(); g.restore();
    g.save(); g.translate(168, 640); g.strokeStyle = '#06080c'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(-44, 0); g.lineTo(44, 0); g.stroke(); g.strokeStyle = 'rgb(150,114,66)'; g.lineWidth = 5; g.stroke(); g.translate(0, -108); g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fillStyle = 'rgb(46,100,150)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#06080c'; g.stroke(); g.save(); g.clip(); g.fillStyle = 'rgb(96,150,92)'; const rot = t * 0.5; for (let k = 0; k < 3; k++) { const x = ((k * 70 + rot * 40) % 210) - 105; g.beginPath(); g.ellipse(x, -10 + 12 * k, 22, 14, 0.4, 0, TAU); g.fill(); } g.restore(); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 58, 18, 0, 0, TAU); g.stroke(); g.restore();
  };
  CU.roomLight = (R, t) => { lightBeam([[110, 416], [410, 416], [900, 800], [440, 800]], '255,244,210', 0.08); dust(t, 120, 180, 780, 520, 20, 91, 0.26); };

  // ---------------------------------------------------------------- generic effects drawn above a set: question marks, envelopes, ticks, flashes
  CU.fx = (list, t) => {
    for (const f of list || []) {
      if (f.a != null && f.a <= 0) continue; g.save();
      if (f.k === 'pop') { const s = 0.6 + 0.4 * outC(f.p) + 0.06 * Math.sin(t * 9 + f.x); g.translate(f.x, f.y); g.rotate((f.rot || 0.15) + 0.05 * Math.sin(t * 7 + f.x)); g.scale(s, s); g.globalAlpha = C(f.p * 3) * (f.a ?? 1); CB.text(g, f.ch, 0, 40, { size: f.size || 120, weight: 900, align: 'center', fill: f.fill || 'rgb(255,214,90)', stroke: '#06080c', strokeW: 16 }); }
      else if (f.k === 'env') CU.icon({ kind: 'envelope', x: f.x, y: f.y, s: f.s || 1.1, a: f.a ?? 1, t });
      else if (f.k === 'check') { const s = 0.5 + 0.5 * outC(f.p); g.translate(f.x, f.y); g.scale(s, s); g.globalAlpha = C(f.p * 3); g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fillStyle = f.col || 'rgb(60,190,100)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.stroke(); g.beginPath(); g.moveTo(-10, 1); g.lineTo(-3, 9); g.lineTo(12, -8); g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); if (f.dots) { g.fillStyle = '#fff'; g.beginPath(); g.arc(-10, 0, 3.4, 0, TAU); g.arc(0, 0, 3.4, 0, TAU); g.arc(10, 0, 3.4, 0, TAU); g.fill(); } }
      else if (f.k === 'bang') { g.translate(f.x, f.y); g.globalAlpha = 1 - f.p; const n = 12; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, r = (i % 2 ? 0.55 : 1) * (40 + 150 * outC(f.p)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = 'rgb(255,200,70)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); }
      else if (f.k === 'flash') { g.globalAlpha = f.a; g.fillStyle = '#fff'; g.fillRect(0, 0, 1920, 930); }
      g.restore();
    }
  };

  // ---------------------------------------------------------------- the interior set
  CU.set = (R) => {
    const t = R.t || 0;
    if (R.theme === 'cabinet') { CU.room({ ...R, ball: R.balls[0], extra: R.balls.slice(1) }); CU.fx(R.fx, t); return; }
    const th = TH[R.theme] || TH.kremlin; th.back(R, t); if (!th.own && DEC[R.theme]) DEC[R.theme](t, R);
    if (!th.own) for (const b of R.balls || []) CU.setBall(b, t);
    th.front(R, t); if (LIGHT[R.theme]) LIGHT[R.theme](t, R); CU.fx(R.fx, t);
    for (const b of R.bubbles || []) CU.bubs.push({ ...b, maxW: b.maxW || 380 });
    if (!th.novig) vignette();
  };

  // ---------------------------------------------------------------- the world watches: 195 balls, the fifteen Soviet republics under the Soviet flag
  CU.crowd = (Z) => {
    const t = Z.t || 0, list = M.countries.filter((c) => c.un), n = list.length, cols = 20, rows = Math.ceil(n / cols), R = 36, dx = 90, dy = 76, x0 = 960 - dx * (cols - 1) / 2, y0 = 190, FACES = ['worried', 'ohno', 'shocked', 'doubting', 'takenaback', 'worried', 'worried'];
    g.fillStyle = grad(0, 930, [[0, 'rgb(14,34,58)'], [1, 'rgb(8,22,40)']]); g.fillRect(0, 0, 1920, 930); g.fillStyle = 'rgba(255,255,255,0.04)'; for (let y = 20; y < 930; y += 40) for (let x = 20; x < 1920; x += 40) g.fillRect(x - 1, y - 1, 2, 2);
    const SOV = new Set();
    list.forEach((c, i) => {
      const r = Math.floor(i / cols), k = i % cols, a = C((Z.p * (n + 30) - i) / 14); if (a <= 0) return; const x = x0 + k * dx + (r % 2 ? 0 : 0), y = y0 + r * dy, pop = 0.5 + 0.5 * outC(a), sov = SOV.has(c.id);
      const face = Z.calm ? 'neutral' : FACES[Math.floor(CB.hash(i * 7 + 3) * FACES.length)], look = Math.sin(t * 1.3 + i) * 0.2;
      g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(pop, pop); CB.drawBall(g, 0, 0, R, c.flag, { id: c.id, face: Z.faceOf ? Z.faceOf(i, c.id) : face, gx: look, gy: 0.1, color: CB.rgba(c.col.avg), zombie: Z.zomb ? Z.zomb(i, c.id) : 0 }); g.restore();
    });
    for (const b of Z.bubbles || []) CU.bubs.push({ ...b, maxW: 340 });
  };

  // ---------------------------------------------------------------- overlays
  CU.pills = (list, ctx = g, lim = [30, 1890]) => {   // ctx and lim: the 9:16 composer draws the result list on its own canvas
    for (let p of list || []) {
      if (p.a <= 0) continue; ctx.save(); ctx.globalAlpha = p.a; const sz = (p.size || 30) * (p.right != null && p.text.length > 46 ? 0.92 : 1), w = Math.round(CB.measure(ctx, p.text, { size: sz, weight: 800, spacing: 2 }) + 48), h = sz * 1.9; if (p.right != null) p = { ...p, x: p.right - w / 2 }; p = { ...p, x: Math.max(lim[0] + w / 2, Math.min(lim[1] - w / 2, p.x)) };
      CB.rr(ctx, p.x - w / 2, p.y - h / 2, w, h, 12); ctx.fillStyle = 'rgba(8,20,32,0.94)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = p.col ? CB.rgba(p.col) : 'rgb(255,208,90)'; ctx.stroke();
      CB.text(ctx, p.text, p.x, p.y + sz * 0.36, { size: sz, weight: 800, spacing: 2, align: 'center', fill: '#fff' }); ctx.restore();
    }
  };
  CU.actCard = (a) => {   // a: { n, title, sub (the film title line), k (slide-in 0..1), a (alpha) }
    if (!a || a.a <= 0) return; g.save(); g.globalAlpha = a.a; const x = -(1 - outC(a.k)) * 900, big = !!a.film, y0 = big ? 300 : 380, h = big ? 280 : 160;
    g.fillStyle = 'rgba(6,14,24,0.88)'; g.fillRect(x, y0, 1180, h); g.fillStyle = 'rgb(255,200,66)'; g.fillRect(x, y0, 14, h);
    if (big) { CB.text(g, a.film, x + 64, y0 + 100, { size: 104, weight: 900, spacing: 8, fill: '#fff' }); CB.text(g, a.sub, x + 66, y0 + 156, { size: 32, weight: 800, spacing: 9, fill: 'rgb(150,214,255)' }); CB.text(g, `ACT ${a.n}  ·  ${a.title}`, x + 66, y0 + 230, { size: 50, weight: 900, spacing: 5, fill: 'rgb(255,200,66)' }); }
    else { CB.text(g, `ACT ${a.n}`, x + 64, y0 + 62, { size: 30, weight: 800, spacing: 9, fill: 'rgb(150,214,255)' }); CB.text(g, a.title, x + 62, y0 + 132, { size: 74, weight: 900, spacing: 3, fill: 'rgb(255,200,66)' }); }
    g.restore();
  };
  CU.titleSlam = (T) => {   // T: { a, k (0..1 slam), sub (0..1) }: the film title over live footage
    if (!T || T.a <= 0) return; g.save(); g.globalAlpha = T.a; const sc = 1.45 - 0.45 * Math.min(1.12, T.k);
    g.translate(960, 395); g.scale(sc, sc); CB.text(g, META.title, 0, 0, { size: 214, weight: 900, spacing: 14, align: 'center', fill: '#fff', stroke: 'rgb(6,14,24)', strokeW: 34, shadow: 'rgba(0,0,0,0.65)', shadowBlur: 30 }); g.restore();
    if (T.sub > 0) { g.save(); g.globalAlpha = T.sub; const w = 1180; g.fillStyle = 'rgb(255,200,66)'; g.fillRect(960 - w / 2, 478, w * T.sub, 6); CB.text(g, META.sub, 960, 556, { size: 56, weight: 900, spacing: 16, align: 'center', fill: 'rgb(255,200,66)', stroke: 'rgb(6,14,24)', strokeW: 14, shadow: 'rgba(0,0,0,0.6)', shadowBlur: 18 }); g.restore(); }
  };
  CU.rules = (r) => {   // r: { a, rows [{text, sub?, dice?[{nat, tot, col}], t}] , title, u }: the rows come in one by one
    if (!r || r.a <= 0) return; g.save(); g.globalAlpha = r.a; const x0 = 330, y0 = 168, w = 1260, h = 600;
    CB.rr(g, x0, y0, w, h, 22); g.fillStyle = 'rgba(6,14,24,0.93)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgb(107,203,255)'; g.stroke(); CB.text(g, r.title, 960, y0 + 74, { size: 46, weight: 900, spacing: 7, align: 'center', fill: 'rgb(255,200,66)' });
    r.rows.forEach((row, i) => { const a = C((r.u - row.t) / 0.3); if (a <= 0) return; const y = y0 + 150 + i * 108; g.save(); g.globalAlpha = r.a * a; g.translate((1 - a) * 40, 0);
      g.beginPath(); g.arc(x0 + 70, y, 28, 0, TAU); g.fillStyle = 'rgb(255,200,66)'; g.fill(); CB.text(g, String(i + 1), x0 + 70, y + 13, { size: 36, weight: 900, align: 'center', fill: '#14101a' });
      CB.text(g, row.text, x0 + 126, y + 4, { size: 36, weight: 800, spacing: 1.5, fill: '#fff' }); if (row.sub) CB.text(g, row.sub, x0 + 126, y + 40, { size: 26, weight: 700, spacing: 1, fill: 'rgb(150,214,255)' }); g.restore(); });
    g.restore();
  };
  CU.tally = (tl) => {   // the outbreak counter: countries infected out of 195, and the stands that held (one line, centred, so nothing can overlap)
    if (!tl || !(tl.inf > 0)) return; g.save(); const x0 = 1478, y0 = 92, w = 412, h = 50; CB.rr(g, x0, y0, w, h, 12); g.fillStyle = 'rgba(10,26,18,0.94)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(110,230,120)'; g.stroke();
    g.beginPath(); g.arc(x0 + 26, y0 + 25, 8, 0, TAU); g.fillStyle = 'rgb(110,255,120)'; g.fill();
    CB.text(g, `INFECTED ${tl.inf} / 195  ·  HELD ${tl.held}`, x0 + 46 + (w - 62) / 2, y0 + 33, { size: 22, weight: 900, spacing: 1.2, align: 'center', fill: '#fff' }); g.restore();
  };
  CU.endCard = (e) => {   // e: { endA (the big line alpha), subA (the two boxes alpha), end, top1, top2, ask1, ask2 }: the middle stays empty for the YouTube end-screen elements
    if (!e) return; g.save();
    if (e.endA > 0) { g.globalAlpha = e.endA; CB.text(g, e.end || 'THE END', 960, 480, { size: e.endSize || 170, weight: 900, spacing: 16, align: 'center', fill: '#fff', stroke: 'rgb(6,14,24)', strokeW: 26, shadow: 'rgba(0,0,0,0.6)', shadowBlur: 24 }); }
    if (e.subA > 0) { g.globalAlpha = e.subA; CB.rr(g, 360, 120, 1060, 130, 22); g.fillStyle = 'rgba(6,14,24,0.9)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgb(255,200,66)'; g.stroke(); CB.text(g, e.top1 || 'SUBSCRIBE', 890, 190, { size: 62, weight: 900, spacing: 8, align: 'center', fill: '#fff' }); CB.text(g, e.top2 || '', 890, 232, { size: 28, weight: 800, spacing: 8, align: 'center', fill: 'rgb(255,200,66)' });
      CB.rr(g, 330, 790, 1260, 112, 22); g.fillStyle = 'rgba(6,14,24,0.9)'; g.fill(); g.strokeStyle = 'rgb(107,203,255)'; g.stroke(); CB.text(g, e.ask1 || '', 960, 838, { size: 36, weight: 800, spacing: 2, align: 'center', fill: '#fff' }); CB.text(g, e.ask2 || 'TELL US IN THE COMMENTS', 960, 878, { size: 26, weight: 800, spacing: 7, align: 'center', fill: 'rgb(150,214,255)' }); }
    g.restore();
  };

  // ---------------------------------------------------------------- bubbles: drawn last, above everything
  const drawBubs = (ctx, list) => { for (const b of list) CB.drawBubble(ctx, b.text, b.x, b.bottom, b.tailX ?? b.x, { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, minX: 30, maxX: 1890, maxW: b.maxW || 420 }); };

  // ---------------------------------------------------------------- the frame
  SC.drawScene = (S, t = 0, o = {}) => {
    if (S.meta) META = S.meta; const res = CU.getRes(); S.t = t; CU.bubs.length = 0; g.setTransform(res, 0, 0, res, 0, 0); g.fillStyle = 'rgb(4,13,20)'; g.fillRect(0, 0, 1920, 1080);
    g.save(); g.beginPath(); g.rect(0, 0, 1920, 930); g.clip();
    if (S.shake) g.translate((CB.hash(Math.floor(t * 60)) - 0.5) * S.shake, (CB.hash(Math.floor(t * 60) + 9) - 0.5) * S.shake);
    if (CB.emote) { CB.emote.t = t; CB.emote.on = S.kind !== 'crowd'; }
    const cm = S.cam; if (window.__dbgcam) console.warn("CAM", t, JSON.stringify(cm)); if (cm) { g.save(); g.translate(960, 465); g.scale(cm.z, cm.z); g.translate(-cm.x, -cm.y); }
    if (S.kind === 'map') CU.map({ ...S.map, t }); else if (S.kind === 'duel') CU.duel({ ...S.duel, t }); else if (S.kind === 'sea') CU.sea({ ...S.sea, t }); else if (S.kind === 'set') CU.set({ ...S.set, t }); else if (S.kind === 'crowd') CU.crowd({ ...S.crowd, t });
    if (cm) { g.restore(); for (const b of CU.bubs) { b.tailX = ((b.tailX ?? b.x) - cm.x) * cm.z + 960; b.x = (b.x - cm.x) * cm.z + 960; b.bottom = (b.bottom - cm.y) * cm.z + 465; } }   // bubbles are drawn at screen size, so only their anchor points follow the camera
    if (S.dark) { g.fillStyle = `rgba(4,10,18,${S.dark})`; g.fillRect(0, 0, 1920, 930); }
    if (S.sepia) { g.save(); g.globalCompositeOperation = 'color'; g.fillStyle = `rgba(176,126,76,${S.sepia})`; g.fillRect(0, 0, 1920, 930); g.restore(); g.fillStyle = `rgba(36,20,8,${0.22 * S.sepia})`; g.fillRect(0, 0, 1920, 930); const sv = g.createRadialGradient(960, 465, 360, 960, 465, 1100); sv.addColorStop(0, 'rgba(0,0,0,0)'); sv.addColorStop(1, `rgba(20,10,2,${0.5 * S.sepia})`); g.fillStyle = sv; g.fillRect(0, 0, 1920, 930); }
    if (!o.noPills) CU.pills(S.pills); CU.actCard(S.act); CU.rules(S.rules); CU.endCard(S.endcard); if (!o.noTitle) CU.titleSlam(S.title); if (!o.noBubbles) drawBubs(g, CU.bubs);
    g.restore();
    g.fillStyle = 'rgb(32,70,102)'; g.fillRect(0, 930, 1920, 3);
    if (!o.noHud && !S.noHud) { CU.tag(S.tag); CU.meter(S.meter); CU.tally(S.tally); }
    SC.caption(S.caption);
    SC.grain(g);
    if (S.white) { g.fillStyle = `rgba(255,255,255,${S.white})`; g.fillRect(0, 0, 1920, 1080); }
    if (S.fade) { g.fillStyle = `rgba(0,0,0,${S.fade})`; g.fillRect(0, 0, 1920, 1080); }
  };

  // ---------------------------------------------------------------- 9:16 shorts: the film's own frame re-composed for a phone.
  // The crop follows the actors (every ball, plate and card stays inside it); map beats show the map on top and the duel result list in its own panel below (a crop of the 16:9 frame would cut the list off);
  // tag and gauge rows are big, the caption sits in a band at the bottom, speech bubbles are redrawn bigger.
  let V, vg, BGC, bgx; const C01 = (x) => Math.max(0, Math.min(1, x));
  const ZT = 410, ZB = 1700, ZH = ZB - ZT;   // the picture zone
  SC.drawShort = (t, o = {}) => {
    const FT = window.FilmTimeline; FT.portrait = true; const S = FT.stateAt(t), res = CU.getRes(), bt = FT.beats[S.beat], cm = S.cam, zz = cm ? cm.z : 1, sxOf = (x) => (cm ? (x - cm.x) * cm.z + 960 : x);
    const pillMap = S.kind === 'map' && (S.pills || []).some((p) => p.right != null);
    SC.drawScene(S, t, { noBubbles: true, noHud: true, noTitle: true, noPills: pillMap }); const bubs = CU.bubs.slice();
    if (!V) { V = document.createElement('canvas'); V.width = 1080; V.height = 1920; vg = V.getContext('2d'); window.shortCanvas = V; }
    const src = cv, crop = (sx, sy, sw, sh, dx, dy, dw, dh) => vg.drawImage(src, sx * res, sy * res, sw * res, sh * res, dx, dy, dw, dh);
    vg.setTransform(1, 0, 0, 1, 0, 0); vg.globalAlpha = 1; vg.fillStyle = 'rgb(8,22,38)'; vg.fillRect(0, 0, 1080, 1920);
    vg.fillStyle = 'rgba(255,255,255,0.045)'; for (let yy = 20; yy < 1920; yy += 40) for (let xx = 20; xx < 1080; xx += 40) vg.fillRect(xx - 1, yy - 1, 2, 2);
    CB.text(vg, o.part || META.part, 540, 44, { size: 24, weight: 800, spacing: 7, align: 'center', fill: 'rgb(148,166,166)' });
    // ---- which part of the 16:9 frame to show
    let sx, sw;
    if (S.endcard) [sx, sw] = [320, 1280];
    else if (S.rules) [sx, sw] = [310, 1300];
    else if (S.kind === 'map') [sx, sw] = pillMap || S.act ? [0, 1280] : [0, 1280];
    else if (S.kind === 'crowd') [sx, sw] = [0, 1920];
    else {   // a set or a face-off: every ball (and its plate or card) stays inside
      let lo = 1e9, hi = -1e9; const add = (x, r) => { lo = Math.min(lo, sxOf(x) - r * zz); hi = Math.max(hi, sxOf(x) + r * zz); };
      let minW = 1000;
      if (S.kind === 'duel') {   // each side as wide as its widest plate or roll line of the whole beat (so the crop never jumps)
        if (bt && bt.type === 'duel') { const half = (side) => Math.max(150, ...[side.plate, ...bt.rolls.map((r) => r[side === bt.A ? 'A' : 'B'].pill)].filter(Boolean).map((tx) => (CB.measure(vg, tx, { size: 26, weight: 800, spacing: 1 }) + 48) / 2)); add(960 - 310, half(bt.A)); add(960 + 310, half(bt.B)); }
        else for (const x of (S.duel.ships || []).map((q) => q.x)) add(x, 215);
      }
      else if (S.kind === 'set') {
        const bl = bt && bt.type === 'set' ? bt.balls || [] : S.set.balls || []; for (const q of bl) add(q.x ?? 960, (q.R ?? 108) * 1.2 + 24); for (const c of S.set.cards || []) add(c.x, 150);
        if (bl.length <= 1) add(960, 330);   // a lone speaker: the sign or board in the middle of the set stays whole
        if (S.set.props && S.set.props.tv) add(1450, 150);   // the TV can talk too
        if (S.set.theme === 'terminal') { add(90, 12); add(970, 12); }   // the departures board stays whole
        minW = 1240;
      }
      if (!(lo < hi)) { lo = sxOf(560); hi = sxOf(1360); }
      sw = Math.max(minW, Math.min(S.kind === 'set' ? 1920 : 1700, hi - lo + 60)); sx = Math.max(0, Math.min(1920 - sw, (lo + hi) / 2 - sw / 2));
    }
    const dw = 1080, k = dw / sw, dh = 930 * k, y = ZT + (pillMap ? 0 : Math.max(0, (ZH - dh) / 2));
    vg.save(); vg.beginPath(); vg.rect(0, ZT, 1080, ZH); vg.clip();
    if (!pillMap && !S.endcard && !S.rules && !S.act && dh < ZH - 4) {   // the bars above and below the picture are filled with a blurred, dimmed copy of the same scene (a tiny copy scaled up)
      if (!BGC) { BGC = document.createElement('canvas'); BGC.width = 30; BGC.height = 36; bgx = BGC.getContext('2d'); bgx.imageSmoothingEnabled = true; bgx.imageSmoothingQuality = 'high'; }
      const k2 = Math.max(dw / sw, ZH / 930), srcW = dw / k2, cx = Math.max(srcW / 2, Math.min(1920 - srcW / 2, sx + sw / 2));
      bgx.clearRect(0, 0, 30, 36); bgx.drawImage(src, (cx - srcW / 2) * res, 0, srcW * res, 930 * res, 0, 0, 30, 36);
      vg.imageSmoothingEnabled = true; vg.imageSmoothingQuality = 'high'; vg.drawImage(BGC, 0, ZT, 1080, ZH); vg.fillStyle = 'rgba(4,13,20,0.62)'; vg.fillRect(0, ZT, 1080, ZH);
    }
    crop(sx, 0, sw, 930, 0, y, dw, dh); vg.restore();
    const mx = (x) => (x - sx) * k, my = (yy) => y + yy * k;
    // ---- the result list of a map beat, in its own panel under the map (the pills keep the order and the colours of the film)
    if (pillMap) {
      const fin = FT.finalPills(S.beat), n = fin.length, py0 = ZT + dh + 22, ph = ZB - py0 - 16, pitch = Math.min(84, ph / Math.max(n, 1));
      const base = (q) => (q.size || 24) * (q.text.length > 46 ? 0.92 : 1), wAt = (q, sz) => CB.measure(vg, q.text, { size: sz, weight: 800, spacing: 2 }) + 48;
      let kk = Math.min(1.5, (pitch - 10) / (1.9 * 24)); for (const q of fin) kk = Math.min(kk, 1020 / wAt(q, base(q)) * 1.0);
      const out = (S.pills || []).map((q, i) => ({ ...q, right: undefined, x: 540, size: (q.size || 24) * kk, y: py0 + i * pitch + pitch / 2 }));
      CU.pills(out, vg, [20, 1060]);
    }
    for (const b of bubs) { const bx = mx(b.x), tx = mx(b.tailX ?? b.x); if (bx < -40 || bx > 1120) continue; CB.drawBubble(vg, b.text, bx, my(b.bottom), tx, { k: b.k, alpha: b.alpha, scale: b.scale, fill: b.fill, size: 31, maxW: 520, minX: 50, maxX: 1030 }); }
    if (S.title && S.title.a > 0) {   // the film title, re-set for a phone: two stacked lines (the 16:9 line is wider than the crop)
      const words = META.title.split(' '), wmax = Math.max(...words.map((w) => CB.measure(vg, w, { size: 236, weight: 900, spacing: 12 }))), fz = Math.min(1, 860 / wmax);   // the widest word (with its outline) stays inside the phone frame, also at the peak of the slam
      const T = S.title, sc = 1.2 - 0.2 * Math.min(1.12, T.k), cy = ZT + ZH / 2; vg.save(); vg.globalAlpha = T.a; vg.translate(540, cy - 70); vg.scale(sc, sc);
      for (const [w, yy] of words.map((w, i) => [w, (i ? 150 : -85) * fz])) CB.text(vg, w, 0, yy, { size: 236 * fz, weight: 900, spacing: 12 * fz, align: 'center', fill: '#fff', stroke: 'rgb(6,14,24)', strokeW: 30 * fz, shadow: 'rgba(0,0,0,0.65)', shadowBlur: 26 });
      vg.restore();
      if (T.sub > 0) { vg.save(); vg.globalAlpha = T.sub; vg.fillStyle = 'rgba(6,14,24,0.82)'; vg.fillRect(0, cy + 206, 1080, 100); vg.fillStyle = 'rgb(255,200,66)'; vg.fillRect(540 - 400 * T.sub, cy + 217, 800 * T.sub, 6); CB.text(vg, META.sub, 540, cy + 280, { size: 40, weight: 900, spacing: 10, align: 'center', fill: 'rgb(255,200,66)' }); vg.restore(); }
    }
    // ---- the tag and the gauge are drawn after the scene (so no piece of them leaks into the crop), on a clean dark band, then cropped into the top rows (not in the opening reel, which has none in the film either)
    if (!S.noHud) {
      g.setTransform(res, 0, 0, res, 0, 0); g.fillStyle = 'rgb(8,22,38)'; g.fillRect(0, 0, 1920, 160); CU.tag(S.tag); CU.meter(S.meter); CU.tally(S.tally);
      const tg = S.tag && S.tag.a > 0 ? S.tag : null; if (tg) crop(20, 12, 690, 74, 40, 64, 1000, 107);
      crop(1470, 12, 430, 136, 220, 186, 640, 202);
    }
    vg.fillStyle = 'rgb(4,13,20)'; vg.fillRect(0, ZB, 1080, 1920 - ZB); vg.fillStyle = 'rgb(32,70,102)'; vg.fillRect(0, ZB - 3, 1080, 3);
    const c = S.caption; if (c && c.alpha > 0 && c.text) { const big = !!c.hero, lines = CB.wrap(vg, big ? c.text.toUpperCase() : c.text, 960, { size: 46, weight: 800 }), lh = 56, y0 = (ZB + 1920) / 2 - (lines.length - 1) * lh / 2 + 16; vg.save(); vg.globalAlpha = c.alpha; lines.forEach((ln, i) => CB.text(vg, ln, 540, y0 + i * lh, { size: 46, weight: 800, align: 'center', fill: big ? 'rgb(255,200,66)' : 'rgb(248,249,252)' })); vg.restore(); }
    if (S.white) { vg.fillStyle = `rgba(255,255,255,${S.white})`; vg.fillRect(0, 0, 1080, 1920); }
    let f = S.fade || 0; if (o.end != null) f = Math.max(f, C01((t - (o.end - 0.5)) / 0.5)); if (f > 0) { vg.fillStyle = `rgba(0,0,0,${f})`; vg.fillRect(0, 0, 1080, 1920); }
  };
  window.drawShortFrame = (t, o) => { SC.drawShort(t, o || {}); return true; };
  window.drawScene = SC.drawScene;
})();
