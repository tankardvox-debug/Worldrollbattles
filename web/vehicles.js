// THE CUBAN MISSILE CRISIS: vehicles that are not ships: the submarine (B-59), the U-2 and the jets (side-on), the SA-2 launcher truck. Same sticker look as web/ships.js
// (white border, black outline, flat fill) and the same rule: the country's ball sits in the vehicle, its lower part hidden by the body. No faces or mouths on vehicles.
// CB.VEH[kind](g, o) is called by CB.drawShip when o.kind is one of these. o = { x, y, s, dir (1 = nose right), alpha, bob, tilt, accent, ball {id, flag, face, gx, gy, R, dx, sweat, color, sx, sy}, lamp (0..1), flash (0..1), t }
(function () {
  const CB = window.CB, TAU = Math.PI * 2;
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rect = (x, y, w, h, r = 6) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const line = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return p; };
  const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const solid = (c) => (g) => { g.fillStyle = typeof c === 'string' ? c : rgb(c); g.fillRect(-900, -900, 1800, 1800); };
  function sticker(g, shapes, lw = 10, white = 22) {
    if (!shapes.length) return; g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const s of shapes) { g.strokeStyle = '#fff'; g.lineWidth = s.line ? lw + 8 : white; g.stroke(s.path); }
    for (const s of shapes) { g.strokeStyle = '#06080c'; g.lineWidth = s.line ? lw - 2 : lw; g.stroke(s.path); }
    for (const s of shapes) if (!s.line) { g.save(); g.clip(s.path); s.fill(g); g.restore(); }
    g.restore();
  }
  const star = (cx, cy, r) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return poly(pts); };
  // draws the ball upright (balls are never mirrored) at (bx, by) in the vehicle's own coordinates
  const ball = (g, o, dir, bx, by, R0) => { const b = o.ball; if (!b) return; const R = b.R || R0; g.save(); g.scale(dir, 1); CB.drawBall(g, bx * dir, by, R, b.flag, { id: b.id, face: b.face || 'neutral', gx: b.gx || 0, gy: b.gy || 0, sx: b.sx, sy: b.sy, sweat: b.sweat, color: b.color }); g.restore(); };
  const begin = (g, o) => { const dir = o.dir || 1, s = o.s || 1, a = o.alpha ?? 1; g.save(); g.globalAlpha = a; g.translate(o.x, o.y + (o.bob || 0)); g.rotate(o.tilt || 0); g.scale(s * dir, s); return { dir, s, a }; };
  CB.VEH = {}; CB.VEHK = { sub: { h: 150, R: 56 }, u2: { h: 20, R: 46 }, jet: { h: 30, R: 42 }, sam: { h: 124, R: 52 } };

  // ---- the submarine: long hull, conning tower, periscope; the ball peeks out of the tower; a red lamp on the tower (o.lamp) blinks for the emergency
  CB.VEH.sub = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), acc = o.accent || [196, 24, 40], R = (o.ball && o.ball.R) || 56, bx = (o.ball && o.ball.dx) ?? 5, by = -150 - R * 0.5;
    sticker(g, [{ path: line([[28, -150], [28, -228], [76, -228]]), line: true }], 9, 20);
    ball(g, o, dir, bx, by, 56);
    const hull = rect(-330, -72, 660, 94, 47);
    sticker(g, [{ path: hull, fill: (g2) => { g2.fillStyle = 'rgb(66,78,84)'; g2.fillRect(-400, -100, 800, 200); g2.fillStyle = rgb(acc); g2.fillRect(-400, -26, 800, 12); g2.fillStyle = 'rgba(255,255,255,0.12)'; g2.fillRect(-400, -72, 800, 8); } },
      { path: rect(-56, -152, 116, 96, 16), fill: solid([78, 92, 98]) }, { path: rect(-36, -122, 36, 22, 6), fill: solid([36, 46, 62]) }], 10, 22);
    const L = o.lamp || 0; if (L > 0) { g.save(); g.fillStyle = `rgba(255,50,40,${0.28 * L})`; g.beginPath(); g.arc(34, -104, 46, 0, TAU); g.fill(); g.fillStyle = `rgba(255,${60 + 40 * (1 - L) | 0},50,${0.4 + 0.6 * L})`; g.beginPath(); g.arc(34, -104, 11, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke(); g.restore(); }
    g.restore();
  };

  // ---- the U-2: a long thin glider, a very long wing seen edge-on, a tall tail; the ball sits in the cockpit
  CB.VEH.u2 = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), acc = o.accent || [86, 98, 116], R = (o.ball && o.ball.R) || 46, bx = (o.ball && o.ball.dx) ?? 150, by = -20 - R * 0.5;
    ball(g, o, dir, bx, by, 46);
    sticker(g, [{ path: poly([[-290, -14], [-322, -100], [-262, -100], [-232, -14]]), fill: solid(acc) }, { path: rect(-330, -48, 120, 14, 6), fill: solid(acc) },
      { path: rect(-190, 2, 340, 15, 7), fill: solid([110, 122, 140]) }, { path: rect(-310, -20, 560, 40, 20), fill: solid([138, 148, 164]) }, { path: rect(-90, 20, 40, 16, 7), fill: solid(acc) }, { path: rect(60, 20, 40, 16, 7), fill: solid(acc) }], 9, 20);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-250, -12, 330, 5);
    if (o.flash) { g.save(); g.globalAlpha = o.flash; g.fillStyle = '#fff'; g.beginPath(); g.arc(40, 40, 30 * o.flash + 8, 0, TAU); g.fill(); g.restore(); }
    g.restore();
  };

  // ---- a jet fighter (MiG with a red star on the tail, or the F-102): swept wing, tall tail, intake; the ball sits in the cockpit
  CB.VEH.jet = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), acc = o.accent || [196, 24, 40], R = (o.ball && o.ball.R) || 42, bx = (o.ball && o.ball.dx) ?? 40, by = -30 - R * 0.5, body = o.body || [150, 158, 170];
    ball(g, o, dir, bx, by, 42);
    sticker(g, [{ path: poly([[-250, -18], [-296, -118], [-232, -118], [-150, -22]]), fill: solid(body.map((v) => v * 0.8)) }, { path: poly([[-70, 6], [70, 6], [-20, 74], [-120, 74]]), fill: solid(body.map((v) => v * 0.72)) },
      { path: poly([[-260, -20], [100, -34], [310, -4], [100, 20], [-260, 14]]), fill: solid(body) }, { path: rect(-90, 10, 150, 14, 6), fill: solid([60, 66, 76]) }], 9, 20);
    g.fillStyle = rgb(acc); g.fill(star(-236, -84, 26)); g.lineWidth = 3; g.strokeStyle = '#06080c'; g.stroke(star(-236, -84, 26));
    if (o.afterburn) { g.save(); g.fillStyle = `rgba(255,170,60,${0.9 * o.afterburn})`; g.beginPath(); g.moveTo(-262, -4); g.lineTo(-262 - 70 * o.afterburn - 10, -2); g.lineTo(-262, 8); g.closePath(); g.fill(); g.restore(); }
    g.restore();
  };

  // ---- the SA-2 launcher: a flatbed truck with a missile on a tilted rail; the ball sits in the cab; o.flash lights the rail when it fires
  CB.VEH.sam = (g, o) => {
    if ((o.alpha ?? 1) <= 0) return; const { dir } = begin(g, o), R = (o.ball && o.ball.R) || 52, bx = (o.ball && o.ball.dx) ?? 150, by = -124 - R * 0.5, ang = -0.62;
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(-30, 6, 270, 14, 0, 0, TAU); g.fill();
    ball(g, o, dir, bx, by, 52);
    const mis = new Path2D(), part = (p) => mis.addPath(p, new DOMMatrix().translate(-210, -92).rotate(ang * 180 / Math.PI));
    const wheels = [[-200, -28], [-104, -28], [128, -28]];
    sticker(g, [{ path: rect(-290, -92, 380, 54, 8), fill: solid([78, 94, 66]) }, { path: rect(76, -128, 124, 94, 12), fill: solid([92, 108, 76]) }, { path: rect(104, -112, 66, 34, 6), fill: solid([36, 46, 62]) },
      ...wheels.map(([x, y]) => ({ path: circ(x, y, 30), fill: solid([36, 38, 44]) })), { path: line([[-210, -92], [-30, -130]]), line: true }], 9, 20);
    g.save(); g.translate(-210, -92); g.rotate(ang);
    const mp = rect(0, -17, 380, 34, 14), nose = poly([[380, -17], [446, 0], [380, 17]]), f1 = poly([[10, -17], [-8, -52], [58, -17]]), f2 = poly([[10, 17], [-8, 52], [58, 17]]), gl = o.flash ? o.flash : 0;
    sticker(g, [{ path: f1, fill: solid([230, 232, 238]) }, { path: f2, fill: solid([230, 232, 238]) }, { path: mp, fill: solid([236, 238, 244]) }, { path: nose, fill: solid([196, 24, 40]) }], 8, 18);
    if (gl > 0) { g.fillStyle = `rgba(255,190,70,${0.9 * gl})`; g.beginPath(); g.moveTo(0, -12); g.lineTo(-140 * gl - 20, 0); g.lineTo(0, 12); g.closePath(); g.fill(); }
    g.restore(); g.restore();
  };
})();
