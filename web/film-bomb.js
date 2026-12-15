// Pass the Bomb scene composer: drawScene(S, t) paints one frame from a plain state object; drawFrame(t) asks the film timeline for that state.
(function () {
  const CB = window.CB, UI = CB.UI, M = CB.Map, TAU = Math.PI * 2;
  const SC = {};
  let canvas, g, res = 1, FILM = null, FLAGS = {}, BYID = {};

  window.init = async ({ world, colors, film, res: r }) => {
    res = r || 1; canvas = document.getElementById('c'); canvas.width = Math.round(1920 * res); canvas.height = Math.round(1080 * res); g = canvas.getContext('2d');
    await Promise.all(['700', '800', '900', '600'].map((w) => document.fonts.load(`${w} 24px Inter`)));
    const loads = [];
    for (const c of world.countries) { if (FLAGS[c.iso2]) continue; const im = new Image(); im.src = `/flags/${c.iso2}.svg`; FLAGS[c.iso2] = im; loads.push(im.decode().catch(() => {})); }
    await Promise.all(loads);
    M.init(world, FLAGS, colors); for (const c of M.countries) BYID[c.id] = c;
    FILM = film; if (film && window.FilmTimeline) window.FilmTimeline.init(film, { M, FLAGS, colors });
  };

  const screenOf = (cam, p) => (p.id ? cam.pt(p.id) : p.lonlat ? cam.pl(p.lonlat[0], p.lonlat[1]) : [p.x, p.y]);

  // The original frame carries a fixed film-grain: whole-frame luma noise, sigma about 1.8 levels (1.35 in the caption bar), identical on every frame.
  // Measured on the reference preview (same value in R, G and B; 0.99 correlated frame to frame). It hides banding in the dark gradients and keeps flats from smearing in the encode.
  const GRAIN_SIGMA = 1.6;   // after the JPEG hand-off and the encode this lands on the reference's measured 1.8 (panel/map) and 1.35 (caption bar)
  SC.grain = (g0) => {
    const w = canvas.width, h = canvas.height;
    if (!SC._grain || SC._grain.w !== w) {
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const up = mk(), dn = mk(), gu = up.getContext('2d'), gd = dn.getContext('2d'), iu = gu.createImageData(w, h), id = gd.createImageData(w, h);
      let st = 0x9e3779b9 >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let q = st; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
      const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      for (let y = 0; y < h; y++) {
        const sg = GRAIN_SIGMA * (y / res >= 933 ? 0.9 : 1);
        for (let x = 0; x < w; x++) { const n = Math.round(gauss() * sg), i = (y * w + x) * 4; iu.data[i + 3] = 255; id.data[i + 3] = 255; if (n > 0) iu.data[i] = iu.data[i + 1] = iu.data[i + 2] = n; else if (n < 0) id.data[i] = id.data[i + 1] = id.data[i + 2] = -n; }
      }
      gu.putImageData(iu, 0, 0); gd.putImageData(id, 0, 0); SC._grain = { w, up, dn };
    }
    g0.save(); g0.setTransform(1, 0, 0, 1, 0, 0); g0.globalAlpha = 1;
    g0.globalCompositeOperation = 'lighter'; g0.drawImage(SC._grain.up, 0, 0);
    g0.globalCompositeOperation = 'difference'; g0.drawImage(SC._grain.dn, 0, 0);
    g0.restore();
  };

  SC.drawScene = (S, t = 0) => {
    g.setTransform(res, 0, 0, res, 0, 0);
    UI.frameBg(g);
    const cam = M.cam(S.cam.cx, S.cam.cy, S.cam.z);
    M.draw(g, cam, S.map || {}, t);
    // overlays on the map (screen space, clipped to the map panel)
    g.save(); g.beginPath(); g.rect(0, 97, 1180, 833); g.clip();
    if (S.line) { const a = screenOf(cam, S.line.from), b = screenOf(cam, S.line.to); M.throwLine(g, a[0], a[1], b[0], b[1], S.line.p ?? 1, { alpha: S.line.alpha, t }); }
    if (S.reticle) { const p = screenOf(cam, S.reticle); M.reticle(g, p[0], p[1], S.reticle.r || 28, { color: S.reticle.color, alpha: S.reticle.alpha, rot: S.reticle.rot, w: S.reticle.w }); }
    for (const m of S.markers || []) { const p = screenOf(cam, m); if (m.a === 0) continue; g.save(); g.globalAlpha = m.a ?? 1; CB.drawBomb(g, p[0], p[1] - (m.lift || 0), m.r || 22, { t, spark: 1, flash: m.flash, wide: m.wide }); g.restore(); }
    for (const b of S.burst || []) { const p = screenOf(cam, b); SC.explosion(g, p[0], p[1], b.p, b.s || 1); }
    g.restore();
    if (S.card && S.card.a > 0) {
      const k = S.card; g.save(); g.beginPath(); g.rect(0, 97, 1180, 833); g.clip(); g.fillStyle = `rgba(10,6,12,${0.9 * k.a})`; g.fillRect(0, 97, 1180, 833); g.globalAlpha = k.a;
      CB.text(g, k.kicker, 590, 470, { size: 34, weight: 800, spacing: 14, align: 'center', fill: 'rgb(255,176,45)' });
      let sz = 96; while (sz > 40 && CB.measure(g, k.name, { size: sz, weight: 900, spacing: 3 }) > 1040) sz -= 4;
      CB.text(g, k.name, 590, 470 + 40 + sz * 0.78, { size: sz, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,230,170)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 26 });
      CB.text(g, k.sub, 590, 470 + 40 + sz * 0.78 + 70, { size: 36, weight: 800, spacing: 6, align: 'center', fill: 'rgb(148,166,166)' });
      g.restore();
    }
    // right panel (drawn twice during a crossfade: the old scene fading out under the new one fading in, as in the original)
    UI.panelBg(g);
    const drawPanel = (P, PA) => {
      if (!P || PA <= 0) return;
      g.save(); g.globalAlpha = PA;
      if (P.header) UI.panelHeader(g, P.header[0], P.header[1], { t, alpha: (P.headerAlpha ?? 1) * PA, red: P.red });
      if (P.title != null) UI.title(g, P.title, t);
      for (const b of P.balls || []) {
        const A = PA * (b.alpha ?? 1), R = b.R || 95, c = BYID[b.id];
        const paint = (cx) => {
          cx.save(); cx.translate(b.x, b.y); if (b.s && b.s !== 1) cx.scale(b.s, b.s); cx.translate(-b.x, -b.y);
          CB.drawBall(cx, b.x + (b.dx || 0), b.y + (b.dy || 0), R, c ? c.flag : null, { face: b.face || 'angry', gx: b.gx || 0, gy: b.gy || 0, tint: b.tint, rot: b.rot, sx: b.sqx, sy: b.sqy, sweat: b.sweat, char: b.char, color: c ? CB.rgba(c.col.avg) : '#888' });
          if (b.bomb) CB.drawBomb(cx, b.x + (b.dx || 0) + b.bomb.dx, b.y + (b.dy || 0) + b.bomb.dy, b.bomb.r || 32, { t, spark: b.bomb.spark ?? 1, flash: b.bomb.flash, wide: b.bomb.wide });
          cx.restore();
        };
        if (A < 0.995) {   // a fading ball is painted as one flat picture and faded as a whole (fading each layer separately lets the white sticker ring show through the black ring and the flag)
          const SW = 640, sc = SC._ballFade || (SC._ballFade = document.createElement('canvas')); sc.width = Math.round(SW * res); sc.height = Math.round(SW * res);
          const sg = sc.getContext('2d'); sg.setTransform(res, 0, 0, res, -(b.x - SW / 2) * res, -(b.y - SW / 2) * res); paint(sg);
          g.save(); g.globalAlpha = A; g.drawImage(sc, b.x - SW / 2, b.y - SW / 2, SW, SW); g.restore();
        } else paint(g);
        if (b.name !== false) { g.save(); UI.name(g, c ? c.name : b.id, b.x, b.nameY || 588, { alpha: A }); g.restore(); }
      }
      for (const e of P.bursts || []) SC.explosion(g, e.x, e.y, e.p, e.s || 1);
      for (const bb of P.bombs || []) CB.drawBomb(g, bb.x, bb.y, bb.r || 32, { t, spark: 1, rot: bb.rot, flash: bb.flash, wide: bb.wide });
      for (const d of P.dice || []) { g.save(); g.globalAlpha = PA * (d.alpha ?? 1); const c = BYID[d.id]; CB.drawD20(g, d.x, d.y, d.value, d.p, { size: d.size || 84, pal: c ? c.col.dom.map((x) => x.slice(0, 3)) : d.pal, dim: d.dim, glow: d.glow, scale: d.scale, seed: d.seed, numA: d.numA }); g.restore(); }
      for (const bb of P.bubbles || []) CB.drawBubble(g, bb.text, bb.x, bb.bottom, bb.tailX ?? bb.x, { k: bb.k, alpha: (bb.alpha ?? 1) * PA, scale: bb.scale, fill: bb.fill });
      if (P.pill) UI.pill(g, P.pill.text, P.pill.x ?? 1550, P.pill.y ?? 893, { ...P.pill, alpha: (P.pill.alpha ?? 1) * PA });
      for (const x of P.extra || []) x(g, t);
      g.restore();
    };
    if (S.panelPrev) drawPanel(S.panelPrev, S.panelPrevA ?? 0);
    drawPanel(S.panel || {}, S.panelA ?? 1);
    if (S.confetti) { const cc = BYID[S.confetti.ids[0]], pal = [...(cc ? cc.col.dom.map((x) => x.slice(0, 3)) : []), [255, 214, 90], [255, 255, 255], [255, 120, 90]]; for (let i = 0; i < 110; i++) { const sp = 0.55 + CB.hash(i + 7) * 0.9, x = CB.hash(i) * 1920 + 40 * Math.sin(S.confetti.p * 2 + i), y = ((S.confetti.p * 240 * sp + CB.hash(i + 99) * 1200) % 1200) - 60; g.save(); g.translate(x, y); g.rotate(S.confetti.p * (2 + CB.hash(i + 3) * 4) + i); g.fillStyle = CB.rgba(pal[i % pal.length], 0.92); g.fillRect(-7, -3.5, 14, 7); g.restore(); } }
    UI.borders(g);
    UI.hud(g, S.hud);
    UI.captionBg(g);
    if (S.caption) UI.caption(g, S.caption.text, S.caption);
    if (S.endcard && S.endcard.a > 0) {
      const k = S.endcard; g.save(); g.globalAlpha = k.a; g.fillStyle = 'rgb(22,14,25)'; g.fillRect(0, 0, 1920, 1080);
      if (k.kind === 'end') { CB.text(g, 'THE END', 960, 610, { size: 200, weight: 900, spacing: 10, align: 'center', fill: 'rgb(255,200,66)', shadow: 'rgba(255,140,20,0.8)', shadowBlur: 40 }); }
      else {
        CB.text(g, 'SUBSCRIBE', 960, 270, { size: 170, weight: 900, spacing: 8, align: 'center', fill: 'rgb(255,200,66)', shadow: 'rgba(255,140,20,0.85)', shadowBlur: 36 });
        CB.text(g, 'THANKS FOR WATCHING', 960, 345, { size: 38, weight: 800, spacing: 9, align: 'center', fill: 'rgb(148,166,166)' });
        [['BRA', 150, 170], ['JPN', 1770, 170], ['NGA', 150, 910], ['CAN', 1770, 910]].forEach(([id, x, y], i) => { const c = BYID[id]; if (c) CB.drawBall(g, x, y + 5 * Math.sin(k.p * 2.4 + i * 1.7), 70, c.flag, { face: ['happy', 'grin', 'prettyhappy', 'mildhappy'][i], color: CB.rgba(c.col.avg) }); });
      }
      g.restore();
    }
    SC.grain(g);
    if (S.flash) { g.save(); g.setTransform(res, 0, 0, res, 0, 0); const f = S.flash, gr = g.createRadialGradient(960, 540, 200, 960, 540, 1150); gr.addColorStop(0, `rgba(255,40,30,${0.14 * f})`); gr.addColorStop(1, `rgba(255,20,20,${0.46 * f})`); g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080); g.restore(); }
    if (S.white) { g.fillStyle = `rgba(255,255,255,${S.white})`; g.fillRect(0, 0, 1920, 1080); }
    if (S.fade) { g.fillStyle = `rgba(0,0,0,${S.fade})`; g.fillRect(0, 0, 1920, 1080); }
  };

  // explosion: white-hot core, orange fireball, shock ring, flying sparks and a dark smoke ring, p 0..1
  SC.explosion = (g, x, y, p, s = 1) => {
    if (p <= 0 || p >= 1) return; const e = CB.outCubic(p), a = 1 - p, a2 = 1 - p * p;
    g.save(); g.translate(x, y);
    const r = (34 + 170 * e) * s;
    // smoke ring (late)
    if (p > 0.25) { const k = CB.range(p, 0.25, 1); g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.lineWidth = (26 - 18 * k) * s; g.strokeStyle = `rgba(36,24,30,${0.5 * (1 - k)})`; g.stroke(); }
    // fireball
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(255,255,235,${a2})`); gr.addColorStop(0.2, `rgba(255,224,130,${0.95 * a2})`); gr.addColorStop(0.5, `rgba(255,140,40,${0.85 * a})`); gr.addColorStop(0.8, `rgba(220,60,25,${0.55 * a})`); gr.addColorStop(1, 'rgba(160,30,20,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    // shock ring
    const rr = (20 + 260 * CB.outCubic(CB.range(p, 0, 0.8))) * s; g.lineWidth = (7 * (1 - CB.range(p, 0, 0.8)) + 1) * s; g.strokeStyle = `rgba(255,236,190,${0.9 * (1 - CB.range(p, 0, 0.8))})`; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke();
    // sparks with short tails
    for (let i = 0; i < 26; i++) { const ang = i / 26 * TAU + CB.hash(i) * 0.4, sp = 0.55 + 0.9 * CB.hash(i + 40), d0 = (30 + 210 * e * sp) * s, d1 = (30 + 210 * CB.outCubic(Math.max(0, p - 0.06)) * sp) * s; g.lineWidth = (4.2 - 3.2 * p) * s; g.lineCap = 'round'; g.strokeStyle = `rgba(255,${190 + (i % 3) * 22},80,${a})`; g.beginPath(); g.moveTo(Math.cos(ang) * d1, Math.sin(ang) * d1); g.lineTo(Math.cos(ang) * d0, Math.sin(ang) * d0); g.stroke(); }
    g.restore();
  };

  window.drawScene = SC.drawScene;
  window.drawFrame = (t) => { const S = window.FilmTimeline.stateAt(t); SC.drawScene(S, t); return true; };
  window.SC = SC;
})();
