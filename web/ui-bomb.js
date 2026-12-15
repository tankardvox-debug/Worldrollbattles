// Pass the Bomb: frame furniture (HUD strip, panel header, result pill, caption bar, title card). Measured from the reference preview.
(function () {
  const CB = window.CB, TAU = Math.PI * 2;
  const UI = (CB.UI = {});
  const ORANGE = [255, 176, 45], CORAL = [236, 96, 68];
  UI.W = 1920; UI.H = 1080;

  UI.frameBg = (g) => { g.fillStyle = 'rgb(22,14,25)'; g.fillRect(0, 0, 1920, 1080); };
  UI.panelBg = (g) => { g.fillStyle = 'rgb(19,13,24)'; g.fillRect(1183, 97, 737, 833); };
  UI.captionBg = (g) => { g.fillStyle = 'rgb(4,13,20)'; g.fillRect(0, 933, 1920, 147); };
  UI.borders = (g) => {
    g.fillStyle = 'rgb(74,49,60)'; g.fillRect(0, 93, 1920, 3); g.fillRect(0, 930, 1920, 3); g.fillRect(1180, 96, 3, 834);
  };

  // hud: {act:'ACT 1', name:'LIGHT THE FUSE', still, total, blown, toss (number|null), alpha}
  UI.hud = (g, h) => {
    const a = h.alpha ?? 1; if (a <= 0) return; g.save(); g.globalAlpha = a;
    // act chip
    CB.rr(g, 30, 18, 400, 60, 12); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(ORANGE); g.stroke();
    CB.text(g, h.act, 52, 42, { size: 16, weight: 800, spacing: 4.3, fill: 'rgb(148,166,166)' });
    CB.text(g, h.name, 52, 70, { size: 29, weight: 800, spacing: 1.45, fill: CB.rgba(ORANGE) });
    // still in
    CB.text(g, 'STILL IN', 470, 35, { size: 16, weight: 800, spacing: 4.4, fill: 'rgb(148,166,166)' });
    CB.text(g, String(h.still), 470, 79, { size: 46, weight: 800, fill: 'rgb(243,242,245)' });
    const w1 = CB.measure(g, String(h.still), { size: 46, weight: 800 });
    CB.text(g, '/ ' + h.total, 470 + w1 + 7, 76, { size: 25, weight: 700, fill: 'rgb(148,166,166)' });
    // bar
    const frac = CB.clamp(h.still / h.total); CB.rr(g, 700, 57, 190, 13, 6.5); g.fillStyle = 'rgba(255,176,45,0.18)'; g.fill();
    if (frac > 0.001) { CB.rr(g, 700, 57, Math.max(13, 190 * frac), 13, 6.5); g.fillStyle = CB.rgba(ORANGE); g.fill(); }
    // blown up
    CB.rr(g, 930, 14, 280, 68, 12); g.fillStyle = 'rgb(42,22,28)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(232,72,52)'; g.stroke();
    CB.text(g, 'BLOWN UP', 952, 38, { size: 15, weight: 800, spacing: 3.9, fill: 'rgb(148,166,166)' });
    CB.text(g, String(h.blown), 952, 77, { size: 43, weight: 900, fill: 'rgb(255,88,58)' });
    // toss
    CB.text(g, 'TOSS', 1260, 35, { size: 16, weight: 800, spacing: 4.4, fill: 'rgb(148,166,166)' });
    if (h.toss == null) { CB.rr(g, 1260, 64, 22, 5, 2); g.fillStyle = 'rgb(250,203,75)'; g.fill(); } else CB.text(g, String(h.toss), 1260, 79, { size: 47, weight: 900, fill: 'rgb(250,203,75)' });
    g.restore();
  };

  // panel header: left label (NEW BOMB / TOSS n) and right status with a spark star
  UI.panelHeader = (g, left, right, o = {}) => {
    const t = o.t || 0; g.save(); g.globalAlpha = o.alpha ?? 1;
    CB.text(g, left, 1208, 135, { size: 21, weight: 800, spacing: 4.2, fill: 'rgb(214,203,215)' });
    const col = o.red ? [255, 70, 55] : [255, 143, 40];
    CB.text(g, right, 1862, 135, { size: 21, weight: 800, spacing: 4.2, fill: CB.rgba(col), align: 'right' });
    const sx = 1890, sy = 128, gl = g.createRadialGradient(sx, sy, 0, sx, sy, 15); gl.addColorStop(0, CB.rgba(col, 0.75)); gl.addColorStop(0.7, CB.rgba(col, 0.4)); gl.addColorStop(1, CB.rgba(col, 0)); g.fillStyle = gl; g.beginPath(); g.arc(sx, sy, 15, 0, TAU); g.fill();
    g.save(); g.translate(sx, sy); g.rotate(0.3 + 0.1 * Math.sin(t * 9)); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.2 : 7; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = 'rgb(255,236,170)'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = CB.rgba(col); g.lineJoin = 'round'; g.stroke(); g.restore();
    g.restore();
  };

  UI.name = (g, s, x, y, o = {}) => CB.text(g, s.toUpperCase(), x, y, { size: o.size || 26, weight: 800, spacing: 1.2, align: 'center', fill: o.fill || '#fff', ...(o.alpha != null ? {} : {}) });

  // result pill: kind 'caught' | 'dodged'
  UI.pill = (g, text, cx, cy, o = {}) => {
    const a = o.alpha ?? 1, sc = o.scale ?? 1; if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(cx, cy); g.scale(sc, sc);
    const w = 213, h = 58; CB.rr(g, -w / 2, -h / 2, w, h, 10); g.fillStyle = o.fill || 'rgb(58,24,30)'; g.fill(); g.lineWidth = 2; g.strokeStyle = o.stroke || 'rgb(232,92,72)'; g.stroke();
    CB.text(g, text, 0, 11, { size: 30, weight: 800, spacing: 4.0, align: 'center', fill: '#fff' }); g.restore();
  };

  UI.caption = (g, text, o = {}) => {
    const a = o.alpha ?? 1; if (a <= 0 || !text) return; g.save(); g.globalAlpha = a;
    const big = !!o.hero; const lines = CB.wrap(g, text, 1500, { size: 38, weight: 800 });
    lines.forEach((ln, i) => CB.text(g, big ? ln.toUpperCase() : ln, 960, 1017 + (i - (lines.length - 1) / 2 * 0) * 46 - (lines.length - 1) * 23 + i * 0 - 12 * 0, { size: 38, weight: 800, align: 'center', fill: big ? 'rgb(255,200,66)' : 'rgb(248,249,252)' }));
    g.restore();
  };

  // title card (right panel): bomb + PASS THE + BOMB with a hot glow
  UI.title = (g, p, t) => {
    const a = CB.clamp(p); if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(1551, 0);
    CB.drawBomb(g, 2, 270, 88, { t, spark: 1 });
    const pulse = 0.85 + 0.15 * Math.sin(t * 6);
    CB.text(g, 'PASS THE', 0, 505, { size: 78, weight: 800, spacing: 7.5, align: 'center', fill: 'rgb(255,230,170)', shadow: 'rgba(255,150,30,' + 0.7 * pulse + ')', shadowBlur: 24 });
    CB.text(g, 'BOMB', 0, 670, { size: 182, weight: 900, spacing: 0, align: 'center', fill: 'rgb(255,200,66)', shadow: 'rgba(255,140,20,' + 0.85 * pulse + ')', shadowBlur: 34 });
    g.restore();
  };
})();
