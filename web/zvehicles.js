// PATIENT ZERO: ground vehicles and the standing ball for the face-offs on land (loaded after vehicles.js, so it reuses the same sticker look: white border, black outline, flat fill).
// CB.VEH.stand: the ball just stands on the ground (a soft shadow, a tiny sway), with o.ball.zombie for the infected look. CB.VEH.jeep: an open army jeep, the ball sits in it behind the windscreen.
// CB.VEH.van: a white airport van with a blinking amber light (o.lamp). No faces or mouths on vehicles.
(function () {
  const CB = window.CB, TAU = Math.PI * 2;
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rect = (x, y, w, h, r = 6) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const solid = (c) => (g) => { g.fillStyle = typeof c === 'string' ? c : rgb(c); g.fillRect(-900, -900, 1800, 1800); };
  function sticker(g, shapes, lw = 10, white = 22) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const s of shapes) { g.strokeStyle = '#fff'; g.lineWidth = white; g.stroke(s.path); }
    for (const s of shapes) { g.strokeStyle = '#06080c'; g.lineWidth = lw; g.stroke(s.path); }
    for (const s of shapes) { g.save(); g.clip(s.path); s.fill(g); g.restore(); }
    g.restore();
  }
  const ball = (g, o, dir, bx, by, R0) => { const b = o.ball; if (!b) return; const R = b.R || R0; g.save(); g.scale(dir, 1); CB.drawBall(g, bx * dir, by, R, b.flag, { id: b.id, face: b.face || 'neutral', gx: b.gx || 0, gy: b.gy || 0, sx: b.sx, sy: b.sy, sweat: b.sweat, color: b.color, zombie: b.zombie }); g.restore(); };
  const begin = (g, o) => { const dir = o.dir || 1, s = o.s || 1, a = o.alpha ?? 1; g.save(); g.globalAlpha = a; g.translate(o.x, o.y + (o.bob || 0)); g.rotate(o.tilt || 0); g.scale(s * dir, s); return { dir, s, a }; };
  CB.VEH = CB.VEH || {}; CB.VEHK = Object.assign(CB.VEHK || {}, { stand: { h: 46, R: 96 }, jeep: { h: 70, R: 66 }, van: { h: 84, R: 62 } });

  CB.VEH.stand = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), R = (o.ball && o.ball.R) || 96;
    g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.ellipse(0, 4, R * 0.95, R * 0.17, 0, 0, TAU); g.fill();
    ball(g, o, dir, (o.ball && o.ball.dx) || 0, -R, 96); g.restore();
  };

  CB.VEH.jeep = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), R = (o.ball && o.ball.R) || 62, bx = (o.ball && o.ball.dx) ?? -20, by = -146, col = o.body || [84, 104, 70];
    g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.ellipse(0, 6, 270, 14, 0, 0, TAU); g.fill();
    ball(g, o, dir, bx, by, 62);
    sticker(g, [{ path: poly([[-250, -26], [-250, -96], [60, -96], [96, -132], [128, -132], [140, -96], [250, -82], [250, -26]]), fill: solid(col) },
      { path: rect(86, -150, 12, 56, 3), fill: solid([196, 206, 214]) },
      ...[[-150, -26], [150, -26]].map(([x, y]) => ({ path: circ(x, y, 38), fill: solid([36, 38, 44]) }))], 9, 20);
    g.fillStyle = 'rgba(20,28,16,0.45)'; g.fillRect(-236, -60, 440, 8); g.fillStyle = 'rgb(236,214,120)'; g.beginPath(); g.arc(236, -62, 11, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#06080c'; g.stroke();
    if (o.lamp > 0) { g.fillStyle = `rgba(255,190,70,${0.35 * o.lamp})`; g.beginPath(); g.arc(90, -100, 40, 0, TAU); g.fill(); }
    g.restore();
  };

  CB.VEH.van = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), R = (o.ball && o.ball.R) || 62, bx = (o.ball && o.ball.dx) ?? 110, by = -84 - R * 0.52;
    g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.ellipse(0, 6, 260, 14, 0, 0, TAU); g.fill();
    ball(g, o, dir, bx, by, 62);
    sticker(g, [{ path: poly([[-250, -26], [-250, -176], [60, -176], [150, -96], [260, -86], [260, -26]]), fill: solid([236, 238, 242]) }, { path: rect(-250, -86, 500, 12, 4), fill: solid(o.accent || [214, 60, 56]) },
      ...[[-150, -26], [170, -26]].map(([x, y]) => ({ path: circ(x, y, 38), fill: solid([36, 38, 44]) }))], 9, 20);
    g.fillStyle = 'rgb(74,98,126)'; g.beginPath(); g.moveTo(80, -164); g.lineTo(140, -102); g.lineTo(80, -102); g.closePath(); g.fill();
    const l = 0.5 + 0.5 * Math.sin((o.t || 0) * 9); g.fillStyle = `rgb(${210 + 45 * l | 0},${150 + 40 * l | 0},40)`; g.beginPath(); g.ellipse(-40, -184, 22, 12, 0, Math.PI, TAU); g.fill(); g.lineWidth = 5; g.strokeStyle = '#06080c'; g.stroke();
    g.restore();
  };
})();
