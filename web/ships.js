// THE COD WARS: ships. Each ship is a sticker (white border, black outline, flat fill) with its country's ball seated inside the hull, as in the approved mock-ups
// (docs/cod-wars-refs/ships-v2-2.png) and the 15 s preview. Balls on ships never get a mouth; the ball speaks, the ship has no face.
// CB.drawShip(g, o): o = { x, y (waterline, centre of hull), s (scale), dir (1 = bow right, -1 = bow left), kind 'gunboat'|'frigate'|'trawler'|'tug',
//   stripes [[rgb, weight]...] top to bottom, accent rgb (funnel), ball { id, flag, face, gx, gy, R, sx, sy, dx, dy, sweat, color } | null, bob (px), tilt (rad),
//   cutter { p } (the wire cutter on its line, towed from the stern), alpha, sink (px the hull settles) }
(function () {
  const CB = window.CB, TAU = Math.PI * 2;
  // hull top width, bottom width, height, sheer (bow rises), ball radius (0 = no ball)
  const KIND = {
    gunboat: { top: 500, bot: 410, h: 88, sheer: 8, R: 85 },
    frigate: { top: 580, bot: 485, h: 100, sheer: 10, R: 85 },
    trawler: { top: 340, bot: 270, h: 74, sheer: 8, R: 80 },
    tug: { top: 310, bot: 250, h: 66, sheer: 6, R: 70 },
    destroyer: { top: 700, bot: 590, h: 84, sheer: 14, R: 82 },     // THE CUBAN MISSILE CRISIS (Dec 21): the navy ship of the quarantine line
    freighter: { top: 640, bot: 540, h: 90, sheer: 10, R: 80 },     // a Soviet cargo ship
    tanker: { top: 780, bot: 690, h: 70, sheer: 6, R: 78 },         // the oil tanker Bucharest: long low hull, tank domes, deckhouse aft
  };
  CB.SHIP_KIND = KIND;
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rect = (x, y, w, h, r = 6) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const line = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return p; };
  const solid = (c) => (g) => { g.fillStyle = typeof c === 'string' ? c : rgb(c); g.fillRect(-900, -900, 1800, 1800); };

  // a group of shapes drawn as one sticker: every white border first, then every black outline, then the fills, so overlapping parts share one outline
  // a shape with line:true is a stroked line (mast, A-frame, tow line) with no fill
  function sticker(g, shapes, lw = 10, white = 22) {
    if (!shapes.length) return; g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const s of shapes) { g.strokeStyle = '#fff'; g.lineWidth = s.line ? lw + 8 : white; g.stroke(s.path); }
    for (const s of shapes) { g.strokeStyle = '#06080c'; g.lineWidth = s.line ? lw - 2 : lw; g.stroke(s.path); }
    for (const s of shapes) if (!s.line) { g.save(); g.clip(s.path); s.fill(g); g.restore(); }
    g.restore();
  }

  CB.drawShip = (g, o) => {
    if (CB.VEH && CB.VEH[o.kind]) return CB.VEH[o.kind](g, o);
    const k = KIND[o.kind || 'gunboat'], dir = o.dir || 1, s = o.s || 1, a = o.alpha ?? 1; if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.translate(o.x, o.y + (o.bob || 0) + (o.sink || 0)); g.rotate(o.tilt || 0); g.scale(s * dir, s);
    const stripes = o.stripes && o.stripes.length ? o.stripes : [[[255, 255, 255], 1]], acc = o.accent || [170, 60, 50], tot = stripes.reduce((n, x) => n + x[1], 0);
    const t = k.top / 2, b = k.bot / 2, hp = poly([[-t, -k.h], [t, -k.h - k.sheer], [b, 0], [-b + 8, 0]]);
    const hullFill = (g2) => { let y = -k.h - k.sheer - 3; const H = k.h + k.sheer + 6; for (const [c, w] of stripes) { const hh = (w / tot) * H; g2.fillStyle = rgb(c); g2.fillRect(-600, y, 1200, hh + 1); y += hh; } };
    const behind = [], fore = [], top = -k.h;
    if (o.kind === 'gunboat') {
      behind.push({ path: rect(-150, top - 84, 54, 94, 8), fill: solid(acc) }, { path: rect(-158, top - 98, 70, 17, 5), fill: solid([34, 36, 42]) },     // funnel with its cap
        { path: rect(100, top - 40, 70, 44, 8), fill: solid([226, 230, 236]) }, { path: rect(112, top - 30, 46, 16, 5), fill: solid([36, 46, 62]) },        // bridge
        { path: line([[135, top - 40], [135, top - 96]]), line: true });                                                                                  // mast
      fore.push({ path: rect(150, top - 14, 54, 14, 4), fill: solid([60, 64, 72]) });                                                                          // gun on the foredeck
    } else if (o.kind === 'frigate') {
      behind.push({ path: rect(110, top - 128, 64, 138, 8), fill: solid([118, 124, 134]) }, { path: rect(100, top - 140, 84, 18, 5), fill: solid([36, 38, 44]) },
        { path: rect(200, top - 56, 84, 60, 8), fill: solid([150, 156, 166]) }, { path: rect(212, top - 42, 58, 20, 5), fill: solid([36, 46, 62]) },
        { path: line([[242, top - 56], [242, top - 124]]), line: true });
      fore.push({ path: rect(-250, top - 18, 64, 18, 5), fill: solid([60, 64, 72]) });
    } else if (o.kind === 'destroyer') {
      behind.push(
        { path: rect(-285, top - 70, 44, 76, 6), fill: solid([120, 126, 136]) }, { path: rect(-292, top - 82, 58, 14, 4), fill: solid([36, 38, 44]) },     // rear funnel
        { path: rect(-205, top - 78, 44, 84, 6), fill: solid([120, 126, 136]) }, { path: rect(-212, top - 90, 58, 14, 4), fill: solid([36, 38, 44]) },     // front funnel
        { path: rect(150, top - 58, 120, 62, 8), fill: solid([150, 156, 166]) }, { path: rect(168, top - 44, 82, 20, 5), fill: solid([36, 46, 62]) },      // bridge
        { path: line([[210, top - 58], [210, top - 132]]), line: true }, { path: line([[188, top - 112], [232, top - 112]]), line: true });                 // mast and radar bar
      fore.push({ path: rect(296, top - 22, 56, 22, 8), fill: solid([60, 64, 72]) }, { path: rect(318, top - 33, 42, 10, 4), fill: solid([60, 64, 72]) },
        { path: rect(-336, top - 20, 50, 20, 6), fill: solid([60, 64, 72]) });
    } else if (o.kind === 'freighter') {
      behind.push(
        { path: rect(-250, top - 96, 130, 102, 8), fill: solid([236, 238, 242]) }, { path: rect(-236, top - 80, 100, 20, 5), fill: solid([36, 46, 62]) }, { path: rect(-236, top - 50, 100, 18, 5), fill: solid([36, 46, 62]) },
        { path: rect(-214, top - 140, 50, 48, 6), fill: solid(acc) }, { path: rect(-222, top - 150, 66, 12, 4), fill: solid([34, 36, 42]) },                  // funnel
        { path: line([[170, top], [170, top - 122]]), line: true }, { path: line([[170, top - 114], [272, top - 36]]), line: true },                        // kingpost and boom
        { path: line([[-10, top], [-10, top - 104]]), line: true }, { path: line([[-10, top - 96], [66, top - 34]]), line: true });
      fore.push({ path: rect(70, top - 16, 70, 16, 4), fill: solid([70, 64, 60]) }, { path: rect(214, top - 16, 70, 16, 4), fill: solid([70, 64, 60]) });
    } else if (o.kind === 'tanker') {
      behind.push(
        { path: rect(-350, top - 104, 140, 110, 8), fill: solid([236, 238, 242]) }, { path: rect(-336, top - 86, 108, 20, 5), fill: solid([36, 46, 62]) }, { path: rect(-336, top - 56, 108, 18, 5), fill: solid([36, 46, 62]) },
        { path: rect(-316, top - 150, 52, 48, 6), fill: solid(acc) }, { path: rect(-324, top - 160, 68, 12, 4), fill: solid([34, 36, 42]) },
        { path: line([[-170, top - 12], [150, top - 12]]), line: true }, { path: line([[-60, top - 12], [-60, top - 70]]), line: true }, { path: line([[-60, top - 66], [20, top - 30]]), line: true });
      for (let i = 0; i < 4; i++) fore.push({ path: rect(-170 + i * 78, top - 32, 62, 32, 16), fill: solid([92, 98, 108]) });
      fore.push({ path: rect(318, top - 16, 48, 16, 4), fill: solid([60, 64, 72]) });
    } else if (o.kind === 'tug') {
      behind.push({ path: rect(40, top - 74, 70, 80, 8), fill: solid([236, 238, 242]) }, { path: rect(54, top - 58, 40, 22, 5), fill: solid([36, 46, 62]) }, { path: rect(-60, top - 56, 36, 62, 6), fill: solid(acc) });
    } else {   // trawler: bridge forward, funnel, mast and the A-frame gantry at the stern
      behind.push({ path: rect(70, top - 62, 80, 66, 8), fill: solid([248, 248, 252]) }, { path: rect(84, top - 48, 52, 22, 5), fill: solid([36, 46, 62]) },
        { path: rect(-4, top - 52, 34, 58, 6), fill: solid(acc) }, { path: line([[110, top - 62], [110, top - 112]]), line: true },
        { path: line([[-128, top], [-100, top - 66], [-72, top]]), line: true });
    }
    // the wire cutter: a line towed from the stern into the water, the tool itself a little black wedge on it
    if (o.cutter) {
      const p = o.cutter.p ?? 1, x0 = -t + 6, y0 = top + 6, sw = (o.t || 0) * 2.4;
      const pts = [[x0, y0], [x0 - 30 * p, y0 + 30 * p], [x0 - 52 * p, y0 + 56 * p + 2 * Math.sin(sw)], [x0 - 150 * p, y0 + 74 * p + 3 * Math.sin(sw + 1)]];
      sticker(g, [{ path: line(pts), line: true }], 9, 20);
    }
    sticker(g, behind, 9, 20);
    if (o.ball && k.R) {   // the ball sits in the hull: the deck edge hides its lower part. Balls are never mirrored: draw it upright, in screen orientation
      const R = o.ball.R || k.R, bx = (o.ball.dx ?? (o.kind === 'gunboat' ? 28 : o.kind === 'frigate' ? -40 : 0)), by = top - R * 0.52 + (o.ball.dy || 0);
      g.save(); g.scale(dir, 1);
      CB.drawBall(g, bx * dir, by, R, o.ball.flag, { id: o.ball.id, face: o.ball.face || 'neutral', gx: o.ball.gx || 0, gy: o.ball.gy || 0, sx: o.ball.sx, sy: o.ball.sy, sweat: o.ball.sweat, color: o.ball.color });
      g.restore();
    }
    sticker(g, [{ path: hp, fill: hullFill }, ...fore], 10, 22);
    g.restore();
  };

  // where the top of the ball sits in screen space (for speech bubbles): the ship's centre plus the ball's offset and radius, scaled
  CB.ballTop = (o) => { const k = KIND[o.kind || 'gunboat'] || (CB.VEHK && CB.VEHK[o.kind]) || KIND.gunboat, R = (o.ball && o.ball.R) || k.R, s = o.s || 1; return { x: o.x + (o.ball && o.ball.dx ? o.ball.dx * s * (o.dir || 1) : 0), y: o.y + (o.bob || 0) + (o.sink || 0) - (k.h + R * 0.52 + R) * s }; };

  // a hull's stripes from a country's flag colours: the 2 to 3 most common, lightest first, divided by thin white lines
  CB.hullStripes = (col) => {
    const dom = (col && col.dom && col.dom.length ? col.dom : []).map((x) => x.slice(0, 3)), avg = col && col.avg ? col.avg : [150, 150, 150];
    const list = (dom.length ? dom.slice(0, 3) : [avg]).sort((a, b) => CB.lum(b) - CB.lum(a)), out = [];
    list.forEach((c, i) => { out.push([c, i === 0 ? 3 : 2]); });
    return out;
  };
})();
