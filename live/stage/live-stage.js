// LIVE STAGE: paints one frame of the live screen from the plain state S that live/stage/view.js makes. Classic script; it reuses the film's own drawing
// (CB.drawBall / drawBubble / drawD20, CB.Map, CB.UI furniture) so the live stream looks like the long-form videos. It knows nothing about the rules.
//   LS.init({ world, colors, res })   once, loads fonts and flags       LS.draw(S)   paints a frame onto the #c canvas
(function () {
  const CB = window.CB, UI = CB.UI, M = CB.Map, TAU = Math.PI * 2, LS = (window.LS = {});
  const AMB = [255, 176, 45], ICE = [96, 200, 255], GOLD = [255, 200, 66], TEAL = [96, 205, 190], CORAL = [236, 96, 68], GREY = 'rgb(148,166,166)';
  const WORLD = { cx: 590, cy: 416.5, z: 1 }, sm = CB.smooth, clamp = CB.clamp;
  let canvas, g, res = 1, FLAGS = {}, BYID = {};

  LS.init = async ({ world, colors, res: r, warm, layout }) => {   // warm: undefined = every tier; false = skip the warm-up (stills tools); [1, 2] = only those tiers (less memory)
    // v12 layout: 'vertical' makes the canvas 1080 x 1920 (times res) for the 9:16 phone view (LS.drawVertical); there is no map in it, so the map warm-up is skipped
    res = r || 1; LS.layout = layout === 'vertical' ? 'vertical' : 'wide'; if (LS.layout === 'vertical') warm = false;
    canvas = document.getElementById('c'); canvas.width = Math.round((LS.layout === 'vertical' ? 1080 : 1920) * res); canvas.height = Math.round((LS.layout === 'vertical' ? 1920 : 1080) * res); g = canvas.getContext('2d');
    await Promise.all(['600', '700', '800', '900'].map((w) => document.fonts.load(`${w} 24px Inter`)));
    const loads = []; for (const c of world.countries) { if (FLAGS[c.iso2]) continue; const im = new Image(); im.src = `/web/flags/${c.iso2}.svg`; FLAGS[c.iso2] = im; loads.push(im.decode().catch(() => {})); }
    await Promise.all(loads); M.init(world, FLAGS, colors); for (const c of M.countries) BYID[c.id] = c;
    if (warm !== false) await LS.warm(Array.isArray(warm) && warm.length ? warm : undefined);                                                       // v11 item 1: nothing is rasterised or painted for the first time once the show is on
  };

  // ---------- camera (van Wijk & Nuij smooth zoom and pan, as in the film) ----------
  function vw(a, b) {
    const rho = 1.41, w0 = 1180 / a.z, w1 = 1180 / b.z, dx = b.cx - a.cx, dy = b.cy - a.cy, d = Math.hypot(dx, dy);
    if (d < 1e-3 * Math.max(w0, w1)) { const S = Math.abs(Math.log(w1 / w0)) / rho; return { S, at: (p) => ({ cx: a.cx + dx * p, cy: a.cy + dy * p, z: 1180 / (w0 * Math.exp(Math.log(w1 / w0) * p)) }) }; }
    const r4 = rho ** 4, b0 = (w1 * w1 - w0 * w0 + r4 * d * d) / (2 * w0 * rho * rho * d), b1 = (w1 * w1 - w0 * w0 - r4 * d * d) / (2 * w1 * rho * rho * d);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / rho;
    return { S, at: (p) => { const s = p * S, w = w0 * Math.cosh(r0) / Math.cosh(rho * s + r0), u = (w0 / (rho * rho)) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)), f = u / d; return { cx: a.cx + dx * f, cy: a.cy + dy * f, z: 1180 / w }; } };
  }
  const resolve = (spec) => { if (!spec || spec.world) return WORLD; const f = M.frame(spec.ids, spec.pad || 1.9, spec.zmax || 8); return f.z < 1.12 ? WORLD : f; };
  const camOf = (S) => {
    const to = resolve(S.cam.to), from = resolve(S.cam.from);
    const K = S.cam.k || 1; if (Math.abs(to.cx - from.cx) + Math.abs(to.cy - from.cy) + Math.abs(to.z - from.z) < 1e-6) return M.cam(to.cx, to.cy, to.z * K);
    const m = vw(from, to), D = clamp(0.5 + 0.3 * m.S, 0.8, 1.9), c = m.at(sm(S.cam.tl / D)); return M.cam(c.cx, c.cy, c.z * K);
  };

  // ---------- the map's per-country states from the view's map block ----------
  const mapStates = (S) => {
    const mp = S.map, fieldSet = mp.field ? new Set(mp.field) : null, outSet = new Set(mp.out), dim = 0.78 * (mp.dimA || 0), st = {};
    for (const c of M.countries) {
      if (!c.un) continue; const o = {};
      if (outSet.has(c.id)) o.ruin = 1; else if (fieldSet && dim > 0.001 && !fieldSet.has(c.id)) { o.tint = [16, 8, 18, dim]; o.discA = 1 - 0.82 * (dim / 0.78); }
      const h = mp.hot[c.id], heat = mp.heat[c.id];
      if (h && h.glow > 0.001) { o.glow = h.glow; o.outline = h.outline; if (h.tint) o.tint = h.tint; }
      if (heat) { o.glow = 0.3 + 0.6 * heat; o.outline = AMB; o.tint = [...AMB, 0.1 + 0.12 * heat]; }
      if (o.ruin || o.tint || o.glow) st[c.id] = o;
      if (h && h.glow > 0.001 && o.discA != null) delete o.discA;
    }
    return st;
  };

  // a small country (a dot at this zoom) that is fighting gets a ring and a name so viewers can find it
  const rings = (S, cam) => {
    const t = S.t || 0; for (const id in S.map.hot) {
      const h = S.map.hot[id], c = BYID[id]; if (!c || !(h.glow > 0.05) || !c.un) continue; const bb = c.bb, big = Math.max((bb[2] - bb[0]) * cam.z, (bb[3] - bb[1]) * cam.z); if (big >= 14) continue;
      const p = cam.pt(id), r = 17 + 2.5 * Math.sin(t * 5); g.save(); g.globalAlpha = clamp(h.glow); g.lineWidth = 3.4; g.strokeStyle = CB.rgba(h.outline); g.shadowColor = CB.rgba(h.outline, 0.9); g.shadowBlur = 14; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.stroke(); g.shadowBlur = 0;
      if (h.label) CB.text(g, c.name.toUpperCase(), clamp(p[0], 80, 1100), p[1] - r - 12, { size: 24, weight: 800, spacing: 1.2, align: 'center', fill: '#fff', stroke: 'rgba(10,6,12,0.9)', strokeW: 6 }); g.restore();
    }
  };

  // ---------- small drawing helpers ----------
  const clock = (sec) => { const n = Math.max(0, Math.ceil(sec - 1e-6)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
  const fit = (s, o, maxW, min = 22) => { o = { ...o }; min = Math.max(22, Math.min(min, o.size)); while (o.size > min && CB.measure(g, s, o) > maxW) o.size = Math.max(min, o.size - 2); return o; };   // never under 22 px: a long name overflows a little rather than becoming unreadable on a phone
  // fit(), and when even 22 px is too wide: cut the text with an ellipsis so it ends inside maxW (by whole characters, never in the middle of an emoji). Returns [text, options].
  const clipText = (s, o, maxW) => { o = fit(s, o, maxW, 22); if (CB.measure(g, s, o) <= maxW) return [s, o]; const ch = Array.from(s), cut = (n) => ch.slice(0, n).join('').trimEnd() + '\u2026'; let lo = 0, hi = ch.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (CB.measure(g, cut(m), o) <= maxW) lo = m; else hi = m - 1; } return [cut(lo), o]; };
  const label = (s, x, y, size = 16, o = {}) => { const z = Math.max(size, 22); return CB.text(g, s, x, y, { size: z, weight: 800, spacing: z * 0.16, fill: GREY, ...o }); };   // nothing smaller than 22 px: most viewers are on phones
  const chip = (x, y, text, kind, a = 1) => {
    if (a <= 0.01) return; const col = kind === 'boost' ? GOLD : kind === 'up' ? TEAL : CORAL, o = { size: 22, weight: 800, spacing: 2 }, w = CB.measure(g, text, o) + 28;
    g.save(); g.globalAlpha = a; CB.rr(g, x - w / 2, y - 15, w, 30, 15); g.fillStyle = CB.rgba(col, 0.16); g.fill(); g.lineWidth = 1.8; g.strokeStyle = CB.rgba(col); g.stroke();
    CB.text(g, text, x, y + 6, { ...o, align: 'center', fill: kind === 'boost' ? 'rgb(255,226,140)' : '#fff' }); g.restore();
  };
  const nameTag = (s, x, y, a = 1, maxW = 320) => {
    s = s.toUpperCase(); const lines = CB.measure(g, s, { size: 26, weight: 800, spacing: 1.2 }) <= maxW ? [s] : CB.wrap(g, s, maxW, { size: 22, weight: 800, spacing: 1 }).slice(0, 2);
    g.save(); g.globalAlpha = a; lines.forEach((ln, i) => CB.text(g, ln, x, y + (lines.length > 1 ? -9 : 0) + i * 26, { size: lines.length > 1 ? 22 : 26, weight: 800, spacing: lines.length > 1 ? 1 : 1.2, align: 'center', fill: '#fff' })); g.restore();
  };
  const bubble = (bb) => CB.drawBubble(g, bb.text, bb.x, bb.bottom - CB.designUp(bb.who, bb.R || 0), bb.tailX,   // v11 item 26: the bubble stands on the hat (UK, Turkey), not on the head
    { k: bb.k, alpha: bb.alpha, scale: bb.scale, size: 26, maxW: bb.maxW || 400 });
  const flagBall = (id, x, y, R, o = {}) => { const c = BYID[id]; CB.drawBall(g, x, y, R, c ? c.flag : null, { face: 'none', color: c ? CB.rgba(c.col.avg) : '#888', id, ...o }); };   // id: the country's own design (v11 item 26)


  // a flame beside a name tag: one size per streak tier (2+ wins small, 3+ bigger, 5+ blazing); it flickers on the wall clock
  const flame = (x, y, size, t, a = 1, ph = 0) => {
    if (!size) return; const H = [40, 58, 80][size - 1], W = H * 0.5;
    g.save(); g.translate(x, y); g.globalAlpha *= a;
    for (const [col, k] of [[CORAL, 1], [AMB, 0.74], [[255, 238, 160], 0.46]]) {
      const hh = H * k * (1 + 0.09 * Math.sin(t * 13 + ph)), w = W * k * (1 + 0.07 * Math.sin(t * 11 + ph * 2)), tip = 5 * Math.sin(t * 8 + ph) * k;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w, -hh * 0.3, -w * 0.45, -hh * 0.78, tip, -hh); g.bezierCurveTo(w * 0.45, -hh * 0.78, w, -hh * 0.3, 0, 0); g.closePath();
      g.shadowColor = CB.rgba(col, 0.9); g.shadowBlur = size * 8; g.fillStyle = CB.rgba(col); g.fill();
    }
    g.restore();
  };
  const badgeChip = (text, x, y, a = 1) => {
    const o = { size: 22, weight: 900, spacing: 2.4 }, w = CB.measure(g, text, o) + 34; g.save(); g.globalAlpha = a;
    CB.rr(g, x - w / 2, y - 17, w, 34, 17); g.fillStyle = 'rgba(60,40,10,0.92)'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = CB.rgba(GOLD); g.stroke(); CB.text(g, text, x, y + 8, { ...o, align: 'center', fill: 'rgb(255,226,140)' }); g.restore();
  };
  const crown = (x, y, k, a = 1) => {
    if (a <= 0.01) return; g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha *= a; g.beginPath(); g.moveTo(-70, 0); g.lineTo(-76, -64); g.lineTo(-38, -34); g.lineTo(0, -82); g.lineTo(38, -34); g.lineTo(76, -64); g.lineTo(70, 0); g.closePath();
    g.shadowColor = 'rgba(255,190,40,0.8)'; g.shadowBlur = 22; g.fillStyle = CB.rgba(GOLD); g.fill(); g.shadowBlur = 0; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgb(176,112,20)'; g.stroke();
    for (const [dx, col] of [[-36, CORAL], [0, ICE], [36, TEAL]]) { g.beginPath(); g.arc(dx, -16, 8, 0, TAU); g.fillStyle = CB.rgba(col); g.fill(); } g.restore();
  };

  // a ball as the film draws it: faded balls are painted flat into a scratch canvas first (the white sticker ring would show through otherwise)
  const drawPanelBall = (b, PA) => {
    const A = PA * (b.alpha ?? 1), R = b.R || 95, c = BYID[b.id]; if (A <= 0.01) return;
    const paint = (cx) => { cx.save(); cx.translate(b.x, b.y); if (b.s && b.s !== 1) cx.scale(b.s, b.s); cx.translate(-b.x, -b.y); CB.drawBall(cx, b.x + (b.dx || 0), b.y + (b.dy || 0), R, c ? c.flag : null, { face: b.face || 'angry', gx: b.gx || 0, gy: b.gy || 0, tint: b.tint, rot: b.rot, sx: b.sqx, sy: b.sqy, sweat: b.sweat, char: b.char, id: b.id, color: c ? CB.rgba(c.col.avg) : '#888' }); cx.restore(); };
    if (A < 0.995) { const SW = 640, sc = LS._fade || (LS._fade = document.createElement('canvas')); sc.width = Math.round(SW * res); sc.height = Math.round(SW * res); const sg = sc.getContext('2d'); sg.setTransform(res, 0, 0, res, -(b.x - SW / 2) * res, -(b.y - SW / 2) * res); paint(sg); g.save(); g.globalAlpha = A; g.drawImage(sc, b.x - SW / 2, b.y - SW / 2, SW, SW); g.restore(); } else paint(g);
    if (b.tag) { const o = { size: 22, weight: 900, spacing: 3 }, w = CB.measure(g, b.tag, o) + 22, ty = b.y - b.R - 22 - CB.designUp(b.id, b.R); g.save(); g.globalAlpha = A; CB.rr(g, b.x - w / 2, ty - 17, w, 32, 16); g.fillStyle = CB.rgba(TEAL, 0.22); g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(TEAL); g.stroke(); CB.text(g, b.tag, b.x, ty + 6, { ...o, align: 'center', fill: '#fff' }); g.restore(); }      // v11 item 19: ALLY tag above the ally
    if (b.nameY && b.name !== false) {
      let nx = b.x;     // v11.1: the ally's name stays inside the panel (RUSSIA was clipped by the panel edge when the ally stood on the left)
      if (b.side === 'ally') { const nm = (c ? c.name : b.id).toUpperCase(), half = Math.min(CB.measure(g, nm, { size: 26, weight: 800, spacing: 1.2 }), b.nameW || 150) / 2; nx = Math.max(1196 + half, Math.min(1908 - half, b.x)); }
      nameTag(c ? c.name : b.id, nx, b.nameY, A, b.nameW || (b.R > 100 ? 460 : 320));
      if (b.flame) { const nw = Math.min(b.R > 100 ? 460 : 320, CB.measure(g, (c ? c.name : b.id).toUpperCase(), { size: 26, weight: 800, spacing: 1.2 })), t = LS._t || 0; flame(b.x - nw / 2 - 30, b.nameY + 4, b.flame, t, A, 0); flame(b.x + nw / 2 + 30, b.nameY + 4, b.flame, t, A, 2.4); }
      if (b.badge) badgeChip(b.badge, b.x, b.nameY + 34, A);
    }
  };

  // ---------- film grain (the original frame carries a fixed grain) ----------
  const GRAIN_SIGMA = 1.6;
  const grain = () => {
    const w = canvas.width, h = canvas.height;
    if (!LS._grain || LS._grain.w !== w) {
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const up = mk(), dn = mk(), gu = up.getContext('2d'), gd = dn.getContext('2d'), iu = gu.createImageData(w, h), id = gd.createImageData(w, h);
      let st = 0x9e3779b9 >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let q = st; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
      const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      for (let y = 0; y < h; y++) { const sg = GRAIN_SIGMA * (y / res >= 933 ? 0.9 : 1); for (let x = 0; x < w; x++) { const n = Math.round(gauss() * sg), i = (y * w + x) * 4; iu.data[i + 3] = 255; id.data[i + 3] = 255; if (n > 0) iu.data[i] = iu.data[i + 1] = iu.data[i + 2] = n; else if (n < 0) id.data[i] = id.data[i + 1] = id.data[i + 2] = -n; } }
      gu.putImageData(iu, 0, 0); gd.putImageData(id, 0, 0); LS._grain = { w, up, dn };
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.drawImage(LS._grain.up, 0, 0); g.globalCompositeOperation = 'difference'; g.drawImage(LS._grain.dn, 0, 0); g.restore();
  };

  // ---------- HUD ----------
  const hud = (h, t) => {
    // round chip: which round of the knockout this is and which fight of it ("ROUND 2 OF 5" / "ROUND OF 16  3/8")
    CB.rr(g, 30, 12, 410, 72, 12); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(AMB); g.stroke();
    const rc = h.round || { label: 'ACT ' + h.actNo + ' OF 6', name: h.act }; label(rc.label, 52, 40, 20, { spacing: 4.4 }); CB.text(g, rc.name.toUpperCase(), 52, 74, fit(rc.name.toUpperCase(), { size: 33, weight: 800, spacing: 1.4, fill: CB.rgba(AMB) }, 372));
    // still in
    label('STILL IN', 470, 38, 20, { spacing: 4.2 }); CB.text(g, String(h.still), 470, 83, { size: 50, weight: 800, fill: 'rgb(243,242,245)' });
    const w1 = CB.measure(g, String(h.still), { size: 50, weight: 800 }); CB.text(g, '/ ' + h.total, 470 + w1 + 8, 80, { size: 28, weight: 700, fill: GREY });
    const frac = clamp(h.still / h.total); CB.rr(g, 700, 60, 190, 14, 7); g.fillStyle = 'rgba(255,176,45,0.18)'; g.fill(); if (frac > 0.001) { CB.rr(g, 700, 60, Math.max(14, 190 * frac), 14, 7); g.fillStyle = CB.rgba(AMB); g.fill(); }
    // knocked out
    CB.rr(g, 930, 10, 290, 76, 12); g.fillStyle = 'rgb(42,22,28)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(232,72,52)'; g.stroke();
    label('KNOCKED OUT', 952, 38, 20, { spacing: 3.8 }); CB.text(g, String(h.out), 952, 80, { size: 46, weight: 900, fill: 'rgb(255,88,58)' });
    // fight number
    label('FIGHT', 1250, 38, 20, { spacing: 4.2 }); if (h.fight) CB.text(g, String(h.fight), 1250, 83, typeof h.fight === 'string' ? fit(String(h.fight), { size: 50, weight: 900, fill: 'rgb(250,203,75)' }, 112) : { size: 50, weight: 900, fill: 'rgb(250,203,75)' }); else { CB.rr(g, 1250, 66, 24, 6, 3); g.fillStyle = 'rgb(250,203,75)'; g.fill(); }
    // today's twist
    CB.rr(g, 1370, 12, 350, 72, 12); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 2; g.strokeStyle = h.twist ? CB.rgba(AMB) : 'rgb(74,49,60)'; g.stroke();
    label(h.twist ? "TODAY'S TWIST" : "TODAY'S RULES", 1390, 40, 20, { spacing: 3.6 }); CB.text(g, (h.twist || 'Classic').toUpperCase(), 1390, 74, fit((h.twist || 'Classic').toUpperCase(), { size: 31, weight: 800, spacing: 1.2, fill: h.twist ? CB.rgba(AMB) : 'rgb(243,242,245)' }, 310));
    // live badge
    CB.rr(g, 1744, 18, 146, 60, 12); g.fillStyle = 'rgb(206,38,44)'; g.fill();
    const pulse = 0.65 + 0.35 * Math.sin(t * 4.2); g.beginPath(); g.arc(1774, 48, 8, 0, TAU); g.fillStyle = `rgba(255,255,255,${pulse})`; g.fill();
    CB.text(g, 'LIVE', 1796, 59, { size: 33, weight: 900, spacing: 3, fill: '#fff' });
  };

  // ---------- map overlays ----------
  const banner = (bn, W = 1148) => {
    if (!bn || bn.a <= 0.01) return; g.save(); g.globalAlpha = bn.a; const x = 16, y = 108 - 14 * (1 - bn.a), w = W, h = 56;
    CB.rr(g, x, y, w, h, 12); g.fillStyle = 'rgba(14,9,18,0.88)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgb(74,49,60)'; g.stroke();
    const o = { size: 22, weight: 800, spacing: 2.6 }, tw = CB.measure(g, bn.tag, o) + 34; CB.rr(g, x + 8, y + 8, tw, h - 16, 8); g.fillStyle = CB.rgba(AMB); g.fill(); CB.text(g, bn.tag, x + 8 + tw / 2, y + 34, { ...o, align: 'center', fill: 'rgb(30,18,20)' });
    CB.text(g, bn.text, x + 8 + tw + 22, y + 36, fit(bn.text, { size: 27, weight: 700, fill: '#fff' }, w - tw - 60)); g.restore();
  };
  const mapCard = (k) => {
    if (!k || k.a <= 0.01) return; g.save(); g.fillStyle = `rgba(10,6,12,${k.dim * k.a})`; g.fillRect(0, 97, 1180, 833); g.globalAlpha = k.a;
    CB.text(g, k.kicker, 590, 470, { size: 34, weight: 800, spacing: 14, align: 'center', fill: CB.rgba(AMB) });
    let sz = 96; while (sz > 40 && CB.measure(g, k.name, { size: sz, weight: 900, spacing: 3 }) > 1040) sz -= 4;
    CB.text(g, k.name, 590, 470 + 40 + sz * 0.78, { size: sz, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,230,170)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 26 });
    CB.text(g, k.sub, 590, 470 + 40 + sz * 0.78 + 70, { size: 36, weight: 800, spacing: 6, align: 'center', fill: GREY }); g.restore();
  };

  // ---------- right-panel parts ----------
  const stampAt = (s) => {
    if (s.p <= 0.01) return; g.save(); g.translate(s.x, s.y); g.rotate(s.good ? -0.1 : 0.13); const sc = 0.55 + 0.45 * CB.outBack(s.p, 2.2); g.scale(sc, sc); g.globalAlpha = clamp(s.p * 1.6);
    const o = { size: 38, weight: 900, spacing: 5 }, w = CB.measure(g, s.text, o) + 44, col = s.good ? TEAL : CORAL;
    CB.rr(g, -w / 2, -34, w, 68, 10); g.fillStyle = 'rgba(8,10,14,0.55)'; g.fill(); g.lineWidth = 5; g.strokeStyle = CB.rgba(col); g.stroke();
    CB.text(g, s.text, 0, 13, { ...o, align: 'center', fill: CB.rgba(CB.mix(col, [255, 255, 255], 0.25)) }); g.restore();
  };
  const scoreLine = (s) => {
    g.save(); g.globalAlpha = s.a; const parts = [{ t: String(s.roll), fill: '#fff', size: s.mods.length ? 32 : 40 }];
    for (const m of s.mods) parts.push({ t: ` ${m.v > 0 ? '+' : '−'}${Math.abs(m.v)}`, fill: CB.rgba(m.label === 'chat boost' ? GOLD : m.v > 0 ? TEAL : CORAL), size: 28 });
    if (s.mods.length) parts.push({ t: ` = ${s.total}`, fill: s.win ? CB.rgba(GOLD) : '#fff', size: 38 }); else parts[0].fill = s.win ? CB.rgba(GOLD) : '#fff';
    const ws = parts.map((p) => CB.measure(g, p.t, { size: p.size, weight: 900 })), tot = ws.reduce((a, b) => a + b, 0); let x = s.x - tot / 2; parts.forEach((p, i) => { CB.text(g, p.t, x, s.y, { size: p.size, weight: 900, fill: p.fill }); x += ws[i]; }); g.restore();
  };
  const natBadge = (n) => {
    if (!n || n.p <= 0.01) return; const col = n.good ? GOLD : CORAL, x = 1550, y = 724; g.save(); g.globalAlpha = n.a * clamp(n.p * 1.5); const sc = 0.7 + 0.3 * CB.outBack(n.p, 2.4); g.translate(x, y); g.scale(sc, sc);
    CB.text(g, n.word || 'NATURAL', 0, -26, { size: 22, weight: 800, spacing: 5, align: 'center', fill: CB.rgba(col) });
    CB.text(g, n.num != null ? String(n.num) : n.text.replace('NATURAL ', ''), 0, 40, { size: 84, weight: 900, align: 'center', fill: CB.rgba(CB.mix(col, [255, 255, 255], 0.35)), shadow: CB.rgba(col, 0.85), shadowBlur: 30 });
    g.beginPath(); const dir = n.x < 1550 ? -1 : 1; g.moveTo(dir * 86, -10); g.lineTo(dir * 70, -22); g.lineTo(dir * 70, 2); g.closePath(); g.fillStyle = CB.rgba(col); g.fill(); g.restore();
  };
  const sideBubble = (by) => {
    if (!by || by.a <= 0.01) return; const x = 1262 + (by.dx || 0), y = 852, R = 38; g.save(); g.globalAlpha = by.a;
    CB.drawBall(g, x, y + (by.dy || 0), R, BYID[by.id] ? BYID[by.id].flag : null, { face: 'worried', gx: 0.6, sx: by.sqx, sy: by.sqy, id: by.id, color: '#888' });
    CB.text(g, by.name.toUpperCase(), x, y + R + 22, fit(by.name.toUpperCase(), { size: 22, weight: 800, spacing: 1, align: 'center', fill: GREY }, 170, 22));
    const o = { size: 24, weight: 700 }, lines = CB.wrap(g, by.text, 300, o), wd = Math.max(...lines.map((l) => CB.measure(g, l, o))), w = Math.round(Math.max(wd + 40, 90)), h = 26 + 30 * lines.length, bx = x + R + 22, top = y - h / 2 - 4;
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 14; g.shadowOffsetY = 3; g.fillStyle = '#fff'; CB.rr(g, bx, top, w, h, 22); g.fill(); g.shadowColor = 'transparent';
    g.beginPath(); g.moveTo(bx + 1, y - 12); g.lineTo(bx - 17, y - 2); g.lineTo(bx + 1, y + 10); g.closePath(); g.fill();
    const shown = Math.floor(by.text.length * clamp(by.k)); let used = 0; lines.forEach((ln, i) => { const part = ln.slice(0, Math.max(0, Math.min(ln.length, shown - used))); used += ln.length + 1; CB.text(g, part, bx + 20, top + 35 + i * 30, { ...o, fill: '#14101a' }); }); g.restore();
  };
  // The bar's marker follows the vote share but eases toward it, and it always drifts slowly back and forth (a lazy sway) so the bar never looks frozen.
  // Chevrons flow across the bar in the direction the vote is pushing the marker: the side that is ahead advances its colour into the other side (A ahead: arrows point right, B ahead: left),
  // and they brighten while votes are moving the marker. With no lead they spread outward from the middle.
  const easeFa = (key, target, t) => {
    const st = LS._tug || (LS._tug = {});
    if (st.key !== key || st.t == null || t < st.t || t - st.t > 0.5) { st.key = key; st.fa = target; st.t = t; return st.fa; }
    st.fa += (target - st.fa) * (1 - Math.exp(-(t - st.t) * 4.5)); st.t = t; return st.fa;
  };
  const chevron = (x, y, dir, a, col) => {
    if (a <= 0.01) return; g.save(); g.globalAlpha = a; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.beginPath(); g.moveTo(x - dir * 5, y - 10); g.lineTo(x + dir * 5, y); g.lineTo(x - dir * 5, y + 10); g.stroke(); g.restore();
  };
  const tugOfWar = (T, t) => {
    g.save(); g.globalAlpha = T.a1; const x0 = 1236, w = 630, y = 712, h = 36, tot = T.votes.a + T.votes.b, target = tot ? T.votes.a / tot : 0.5, fa0 = easeFa(T.key, target, t);
    const lead = Math.abs(fa0 - 0.5) * 2, open = T.left > 0.05, amp = tot ? 5 + 7 * (1 - lead) : 13, sway = open ? amp * Math.sin(t * 0.8) : 0;     // about 7.8 s per swing
    const mx = clamp(x0 + w * fa0 + sway, x0 + 14, x0 + w - 14);
    label('CHAT BOOST', 1551, 676, 17, { spacing: 5, align: 'center' });
    CB.rr(g, x0, y, w, h, 18); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
    g.save(); CB.rr(g, x0, y, w, h, 18); g.clip();
    if (tot) { g.fillStyle = CB.rgba(AMB); g.fillRect(x0, y, mx - x0, h); g.fillStyle = CB.rgba(ICE); g.fillRect(mx, y, x0 + w - mx, h); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(mx - 2, y, 4, h); }
    else { g.fillStyle = 'rgba(255,176,45,0.28)'; g.fillRect(x0, y, mx - x0, h); g.fillStyle = 'rgba(96,200,255,0.28)'; g.fillRect(mx, y, x0 + w - mx, h); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(mx - 2, y, 4, h); }
    // chevrons: left = side A (amber), right = side B (ice). A ahead: they point right (A's colour is advancing), B ahead: left.
    const moving = clamp(Math.abs(target - fa0) * 9), SP = 46, edge = (cx) => clamp(Math.min(cx - x0, x0 + w - cx) / 34), ar = open ? 1 : 0.3, cy = y + h / 2, ink = 'rgba(255,255,255,0.9)';
    if (tot && lead > 0.001) {
      const dir = fa0 > 0.5 ? 1 : -1, spd = 30 + 70 * lead + 90 * moving, ph = (((t * spd * dir) % SP) + SP) % SP;
      for (let cx = x0 - SP + ph; cx < x0 + w + SP; cx += SP) chevron(cx, cy, dir, (0.5 + 0.4 * moving) * edge(cx) * ar, ink);
    } else {
      const ph = (t * 24) % SP, mid = x0 + w / 2;
      for (let k = 0; k < 8; k++) { const d = k * SP + ph; chevron(mid - d, cy, -1, 0.5 * edge(mid - d) * ar * clamp(d / 30), ink); chevron(mid + d, cy, 1, 0.5 * edge(mid + d) * ar * clamp(d / 30), ink); }
    }
    g.restore(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x0 + w / 2 - 1.5, y - 7, 3, h + 14);
    // the swaying marker's nub above the bar
    g.beginPath(); g.moveTo(mx - 7, y - 9); g.lineTo(mx + 7, y - 9); g.lineTo(mx, y - 1); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill();
    CB.text(g, String(T.votes.a), x0 + 6, y + h + 36, { size: 38, weight: 900, fill: CB.rgba(AMB) }); CB.text(g, String(T.votes.b), x0 + w - 6, y + h + 36, { size: 38, weight: 900, align: 'right', fill: CB.rgba(ICE) });
    const bf = T.boost;
    if (bf.amount) {
      const side = bf.side === 'a' ? 'a' : 'b', col = side === 'a' ? AMB : ICE, who = (side === 'a' ? T.a : T.b).toUpperCase(), tx = 'BOOST +' + bf.amount, o = { size: 34, weight: 900, spacing: 2 };
      const pw = CB.measure(g, tx, o) + 40; CB.rr(g, 1551 - pw / 2, y + h + 8, pw, 52, 12); g.fillStyle = CB.rgba(col, 0.2); g.fill(); g.lineWidth = 2.5; g.strokeStyle = CB.rgba(col); g.stroke();
      CB.text(g, tx, 1551, y + h + 45, { ...o, align: 'center', fill: '#fff' }); label('FOR ' + who, 1551, y + h + 84, 15, { align: 'center', spacing: 3, fill: CB.rgba(col) });
    } else { CB.text(g, tot ? 'TIED · NO BOOST' : 'NO VOTES YET', 1551, y + h + 45, { size: 25, weight: 800, spacing: 3, align: 'center', fill: GREY }); }
    // the scale: what the lead has to be
    const tiers = T.tiers, cur = bf.amount; let lx = 1236; const ty = 868;
    tiers.forEach(([v, txt], k) => { const on = cur === v, o = { size: 22, weight: 800, spacing: 1 }, s = `+${v} ${txt}`, wd = CB.measure(g, s, o); CB.text(g, s, lx, ty, { ...o, fill: on ? CB.rgba(GOLD) : 'rgb(120,134,136)' }); lx += wd + 16; });
    g.restore();
  };

  const panelHead = (left, right, o = {}) => {
    UI.panelHeader(g, '', '', o); const col = o.red ? [255, 70, 55] : [255, 143, 40];
    CB.text(g, left, 1208, 138, { size: 24, weight: 800, spacing: 3.2, fill: 'rgb(214,203,215)' }); CB.text(g, right, 1858, 138, { size: 24, weight: 800, spacing: 3.2, fill: CB.rgba(col), align: 'right' });
  };
  const panelHeader = (P, t) => { if (P.header) panelHead(P.header[0], P.header[1], { t, red: P.red }); };

  const chipRow = (items) => {
    if (!items.length) return; const o = { size: 22, weight: 800, spacing: 2 }, ws = items.map((c) => CB.measure(g, c.text, o) + 36); const rows = []; let cur = [], cw = 0;
    items.forEach((c, k) => { if (cur.length && cw + ws[k] + 12 > 690) { rows.push(cur); cur = []; cw = 0; } cur.push(k); cw += ws[k] + 12; }); if (cur.length) rows.push(cur);
    rows.forEach((ks, r) => { const tot = ks.reduce((q, k) => q + ws[k] + 12, -12); let x = 1551 - tot / 2; const y = 176 + r * 36; ks.forEach((k) => { const c = items[k], w = ws[k]; g.save(); g.globalAlpha = c.a; CB.rr(g, x, y - 17, w, 34, 17); g.fillStyle = CB.rgba(c.col, 0.2); g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(c.col); g.stroke(); CB.text(g, c.text, x + w / 2, y + 8, { ...o, align: 'center', fill: '#fff' }); g.restore(); x += w + 12; }); });
  };
  const drawMatchup = (P, t) => {
    panelHeader(P, t);
    if (P.vs > 0.01) CB.text(g, 'VS', 1550, 466, { size: 58, weight: 900, spacing: 4, align: 'center', fill: `rgba(255,214,120,${P.vs})`, shadow: 'rgba(255,150,30,0.7)', shadowBlur: 22 });
    for (const b of P.balls) drawPanelBall(b, 1);
    for (const bb of P.bubbles) bubble(bb);
    if (P.rematch) label('REMATCH', 1550, 392, 15, { align: 'center', spacing: 4, fill: CB.rgba(CORAL) });
    tugOfWar(P.tug, t); sideBubble(P.bystander);
    chipRow([P.friends && P.friends.a > 0.01 ? { text: P.friends.label, a: P.friends.a, col: TEAL } : null, P.twist && P.twist.a > 0.01 ? { text: 'CHAOS: ' + P.twist.name, a: P.twist.a, col: GOLD } : null,
      P.pickChip && P.pickChip.a > 0.01 ? { text: P.pickChip.text + (P.pickChip.n && P.pickChip.col !== 'coral' ? `  ·  ${P.pickChip.n[0]} v ${P.pickChip.n[1]}` : ''), a: P.pickChip.a, col: { teal: TEAL, gold: GOLD, coral: CORAL }[P.pickChip.col] || GOLD } : null].filter(Boolean));
    const prompt = `TYPE  ${P.names[0].toUpperCase()}  OR  ${P.names[1].toUpperCase()}  TO BOOST`; const o = fit(prompt, { size: 30, weight: 900, spacing: 2 }, 690, 20); CB.text(g, prompt, 1551, 912, { ...o, align: 'center', fill: 'rgb(248,249,252)' });
  };

  // v11 item 20 (Roulette): a six-sector wheel in the middle of the fight panel. Sectors 0-2 are side A (-1, +1, +2), sectors 3-5 side B; the pointer is at the top. Labels are 22 px, the minimum.
  const drawWheel = (w) => {
    if (!w || w.a <= 0.01) return; const R = 66, SEC = Math.PI / 3, LAB = ['\u22121', '+1', '+2', '\u22121', '+1', '+2'];
    g.save(); g.globalAlpha = w.a; g.translate(1550, 700); g.scale(w.pulse, w.pulse);
    label('ROULETTE', 0, -R - 34, 15, { align: 'center', spacing: 4, fill: CB.rgba(AMB) });
    g.beginPath(); g.arc(0, 0, R + 7, 0, TAU); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 3; g.strokeStyle = CB.rgba(AMB); g.stroke();
    g.save(); g.rotate(w.rot);
    for (let i = 0; i < 6; i++) {
      const a0 = -Math.PI / 2 + i * SEC, col = i < 3 ? w.ca : w.cb, k = 0.62 + 0.38 * (i % 3 === 1 ? 1 : 0.75);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a0 + SEC); g.closePath(); g.fillStyle = `rgb(${Math.round(col[0] * k)},${Math.round(col[1] * k)},${Math.round(col[2] * k)})`; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(33,24,34)'; g.stroke();
      g.save(); g.rotate(a0 + SEC / 2 + Math.PI / 2); CB.text(g, LAB[i], 0, -R * 0.58 + 8, { size: 22, weight: 900, align: 'center', fill: 'rgb(20,16,26)' }); g.restore();
    }
    g.restore();
    g.beginPath(); g.moveTo(0, -R + 6); g.lineTo(-11, -R - 14); g.lineTo(11, -R - 14); g.closePath(); g.fillStyle = CB.rgba(GOLD); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(33,24,34)'; g.stroke();
    g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fillStyle = 'rgb(33,24,34)'; g.fill();
    if (w.landed) { const nm = String(w.names[w.side === 'a' ? 0 : 1]).toUpperCase(), txt = `${w.v > 0 ? '+' : '\u2212'}${Math.abs(w.v)} FOR ${nm}`; CB.text(g, txt, 0, R + 36, fit(txt, { size: 24, weight: 900, spacing: 1, align: 'center', fill: CB.rgba(w.v > 0 ? TEAL : CORAL) }, 260, 22)); }
    g.restore();
  };
  const drawFight = (P, t) => {
    panelHeader(P, t);
    for (const b of P.balls) if (b.side !== 'ally') drawPanelBall(b, 1);
    for (const c of P.chips) chip(c.x, c.y, c.text, c.kind, c.a);
    for (const d of P.dice) { g.save(); g.globalAlpha = d.alpha; const c = BYID[d.id]; CB.drawD20(g, d.x, d.y, d.value, d.p, { size: d.size || 76, pal: c ? c.col.dom.map((x) => x.slice(0, 3)) : null, dim: d.dim, glow: d.glow, scale: d.scale, seed: d.seed, numA: d.numA }); g.restore(); }
    if (P.burst) { const q = P.burst, c = BYID[q.id], pal = c ? c.col.dom.map((x) => x.slice(0, 3)) : [[255, 214, 90]], n = 10 + 4 * q.n, e = CB.outBack ? 1 - (1 - q.p) ** 3 : q.p;      // v11 item 19: a small burst of the ally's colours where its die landed
      g.save(); for (let i = 0; i < n; i++) { const ang = (i / n) * TAU + CB.hash(i + 3) * 0.6, d = (30 + 70 * CB.hash(i + 9)) * e, col = pal[i % pal.length]; g.globalAlpha = (1 - q.p) * 0.95; g.beginPath(); g.arc(q.x + Math.cos(ang) * d, q.y + Math.sin(ang) * d, 5 + 4 * (1 - q.p) * CB.hash(i + 21), 0, TAU); g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.fill(); } g.restore(); }
    for (const s of P.scores) scoreLine(s);
    drawWheel(P.wheel);
    if (P.count) { g.save(); const k = 1 + 0.35 * (1 - P.countP), a = Math.min(1, P.countP * 3) * (1 - Math.max(0, P.countP - 0.85) * 6); g.globalAlpha = clamp(a); g.translate(1551, 548); g.scale(k, k); CB.text(g, String(P.count), 0, 52, { size: 150, weight: 900, align: 'center', fill: 'rgb(255,226,150)', shadow: 'rgba(255,120,30,0.9)', shadowBlur: 34 }); g.restore(); }
    for (const s of P.stamps) stampAt(s);
    for (const b of P.balls) if (b.side === 'ally') drawPanelBall(b, 1);      // v11 item 19: the ally is drawn over the stamps so its name stays readable
    natBadge(P.nat);
    if (P.pill && P.pill.alpha > 0.01) UI.pill(g, P.pill.text, P.pill.x, P.pill.y, { alpha: P.pill.alpha, fill: P.pill.fill, stroke: P.pill.stroke });
    for (const bb of P.bubbles) bubble(bb);
    sideBubble(P.bystander);
  };

  const drawTitle = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead('WORLD ROLL BATTLES', 'LIVE', { t });
    CB.drawD20(g, 1551, 288, 20, P.spin, { size: 112, pal: [[255, 200, 66], [255, 150, 40], [236, 96, 68]], seed: 5, numA: P.spin > 0.95 ? 1 : 0.3 + 0.7 * P.spin });
    const pulse = 0.85 + 0.15 * Math.sin(t * 6);
    CB.text(g, 'LAST FLAG', 1551, 478, { size: 76, weight: 800, spacing: 7.5, align: 'center', fill: 'rgb(255,230,170)', shadow: `rgba(255,150,30,${0.7 * pulse})`, shadowBlur: 24 });
    CB.text(g, 'STANDING', 1551, 600, fit('STANDING', { size: 124, weight: 900, align: 'center', fill: 'rgb(255,200,66)', shadow: `rgba(255,140,20,${0.85 * pulse})`, shadowBlur: 34 }, 690));
    CB.text(g, 'CHAT PICKS  ·  THE DICE DECIDE', 1551, 662, { size: 24, weight: 800, spacing: 6, align: 'center', fill: GREY });
    if (P.lastWinner) { label(P.lastWinnerLabel || 'LAST WINNER', 1330, 745, 22, { spacing: 3.4 }); flagBall(P.lastWinner, 1262, 790, 44, { face: 'happy' }); CB.text(g, P.lastWinnerName.toUpperCase(), 1330, 802, fit(P.lastWinnerName.toUpperCase(), { size: 36, weight: 900, fill: CB.rgba(GOLD) }, 540, 20)); }
    if (P.twist) {
      CB.rr(g, 1236, 836, 630, 60, 14); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(AMB); g.stroke();
      label("TODAY'S TWIST", 1258, 859, 14, { spacing: 3.6 }); CB.text(g, P.twist.name, 1258, 886, fit(P.twist.name, { size: 27, weight: 800, spacing: 1.2, fill: CB.rgba(AMB) }, 580));
      CB.text(g, P.twist.text.split('. ').slice(1).join('. ') || P.twist.text, 1551, 922, fit(P.twist.text.split('. ').slice(1).join('. ') || P.twist.text, { size: 22, weight: 700, align: 'center', fill: 'rgb(214,203,215)' }, 680, 22));
    } else { CB.text(g, 'CLASSIC RULES', 1551, 880, { size: 24, weight: 800, spacing: 6, align: 'center', fill: 'rgb(214,203,215)' }); }
    g.restore();
  };


  // ---------- the permanent parts: the vote band, the chat-feedback ticker, toasts, the viewer-goal pill, the CRITICAL banner ----------
  // BAND: the live TOP 5 of the next-fight vote (the opening vote in the lobby) with its countdown, and the Top Predictors card. Chips glide to their new rank with an arrow, flash when a vote lands,
  // slide in when a country enters the top 5 and fade out when it drops out.
  // v12: THE KING OF THE STREAM. K = Crown.view() from engine/crown.js: { king: {name, pts} | null, chase: [{name, pts, gap}], flash, need }. One row (the 16:9 band, the 9:16 top bar) and one block (the 9:16 lower part).
  // The row flashes gold for 4 s after the crown changes hands.
  const kingRow = (K, x, y, w, h, t, o = {}) => {
    if (!K) return; const has = !!K.king, fl = has ? clamp(K.flash) : 0, sz = o.size || 26;
    g.save(); CB.rr(g, x, y, w, h, Math.min(12, h / 2)); g.fillStyle = has ? `rgba(255,200,66,${0.14 + 0.34 * fl})` : 'rgba(255,255,255,0.05)'; g.fill();
    if (fl > 0.02) { g.shadowColor = CB.rgba(GOLD, 0.9 * fl); g.shadowBlur = 20 * fl; } g.lineWidth = 1.8 + 1.6 * fl; g.strokeStyle = has ? CB.rgba(GOLD, 0.6 + 0.4 * fl) : 'rgba(255,255,255,0.16)'; CB.rr(g, x, y, w, h, Math.min(12, h / 2)); g.stroke(); g.shadowBlur = 0;
    const ck = h * 0.0056 * (o.crownK || 1), cx = x + 12 + 76 * ck, cb = y + h * 0.5 + 41 * ck; crown(cx, cb, ck, has ? 1 : 0.35);
    const tx = x + 24 + 152 * ck, base = y + h / 2 + sz * 0.36;
    if (has) { const pts = String(K.king.pts), po = { size: sz, weight: 900, align: 'right', fill: CB.rgba(GOLD) }, pw = CB.measure(g, pts, po), uo = { size: Math.max(22, sz - 4), weight: 800, spacing: 1.2, align: 'right', fill: GREY }, uw = CB.measure(g, 'PTS', uo);
      CB.text(g, 'PTS', x + w - 14, base, uo); CB.text(g, pts, x + w - 14 - uw - 8, base, po);
      const [nm, no] = clipText(String(K.king.name || 'viewer').toUpperCase(), { size: sz, weight: 900, spacing: 0.6, fill: '#fff' }, w - (tx - x) - pw - uw - 38); CB.text(g, nm, tx, base, no); }
    else { const tx2 = K.need > 0 ? `THE CROWN IS FREE  ·  ${K.need} PTS TO CLAIM IT` : 'THE CROWN IS FREE'; const [nm, no] = clipText(tx2, { size: Math.max(22, sz - 4), weight: 800, spacing: 0.8, fill: 'rgb(214,196,140)' }, w - (tx - x) - 12); CB.text(g, nm, tx, base, no); }
    g.restore();
  };
  const BAND = { x: 16, y: 786, w: 1148, h: 140, vw: 800 };
  const bandState = () => LS._band || (LS._band = { pos: new Map(), t: null });
  const bandChip = (B, r, k, p, t, a, x) => {
    const y = BAND.y + 46, w = 148, top = k === 0, fl = clamp(1 - (t - p.flash) / 0.6);
    g.save(); g.globalAlpha = a; CB.rr(g, x, y, w, 86, 12); g.fillStyle = top ? 'rgba(255,200,66,0.16)' : 'rgba(255,255,255,0.06)'; g.fill();
    if (fl > 0) { CB.rr(g, x, y, w, 86, 12); g.fillStyle = `rgba(255,236,170,${0.32 * fl})`; g.fill(); }
    g.lineWidth = top ? 2.4 : 1.4; g.strokeStyle = top ? CB.rgba(GOLD) : 'rgba(255,255,255,0.18)'; CB.rr(g, x, y, w, 86, 12); g.stroke();
    flagBall(r.id, x + 38, y + 32, 24);
    const pop = 1 + 0.28 * fl; g.save(); g.translate(x + w - 10, y + 40); g.scale(pop, pop); CB.text(g, String(r.n), 0, 0, { size: 40, weight: 900, align: 'right', fill: CB.rgba(top ? GOLD : AMB) }); g.restore();
    let nm = r.name.toUpperCase(), o = fit(nm, { size: 26, weight: 800, spacing: 0.2, fill: '#fff' }, w - 16, 22); if (CB.measure(g, nm, o) > w - 12) { nm = r.id; o = { size: 28, weight: 800, spacing: 1, fill: '#fff' }; }
    CB.text(g, nm, x + 10, y + 77, o);
    if (p.arrow && t - p.arrowT < 1.4) { const aa = clamp(1 - (t - p.arrowT) / 1.4), up = p.arrow > 0; g.globalAlpha = a * aa; g.beginPath(); if (up) { g.moveTo(x + w - 14, y - 4); g.lineTo(x + w - 2, y + 14); g.lineTo(x + w - 26, y + 14); } else { g.moveTo(x + w - 14, y + 14); g.lineTo(x + w - 2, y - 4); g.lineTo(x + w - 26, y - 4); } g.closePath(); g.fillStyle = CB.rgba(up ? TEAL : CORAL); g.fill(); }
    g.restore();
  };
  const band = (B, t) => {
    if (!B) return; const { x, y, vw, h } = BAND, st = bandState(), dt = st.t == null || t < st.t || t - st.t > 0.5 ? null : t - st.t; st.t = t;
    CB.rr(g, x, y, vw, h, 14); g.fillStyle = 'rgba(14,9,18,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = B.call ? CB.rgba(GOLD, 0.9) : 'rgb(74,49,60)'; g.stroke();
    label(B.card ? B.card.title : B.title || `${B.label}  ·  TOP 5`, x + 20, y + 34, 24, { spacing: 2.6, fill: 'rgb(236,238,240)' });
    if (B.closes != null) { const urgent = B.closes <= 10 && B.closes > 0.05, txt = B.closes > 0.05 ? clock(B.closes) : 'CLOSED', w1 = CB.measure(g, txt, { size: 40, weight: 900 }); CB.text(g, txt, x + vw - 20, y + 38, { size: 40, weight: 900, align: 'right', fill: CB.rgba(urgent ? CORAL : GOLD) }); label(B.closesLabel || 'CLOSES IN', x + vw - 32 - w1, y + 33, 22, { align: 'right', spacing: 2.4 }); }
    else if (B.card) label(B.card.line, x + vw - 20, y + 33, 22, { align: 'right', spacing: 1.2 });
    else if (B.hint !== '') label(B.hint || 'VOTE ANY TIME', x + vw - 20, y + 33, 22, { align: 'right', spacing: 2.4 });
    if (B.card) {                                                              // v11 item 15: the last pair of a round (or the final) has no vote: the two flags, big, instead of the vote board
      const C = B.card, cy = y + 90; flagBall(C.a.id, x + 66, cy, 38); flagBall(C.b.id, x + vw - 66, cy, 38);
      const na = C.a.name.toUpperCase(), nb = C.b.name.toUpperCase(); CB.text(g, na, x + 118, cy + 10, fit(na, { size: 32, weight: 900, fill: '#fff' }, 250, 22)); CB.text(g, nb, x + vw - 118, cy + 10, fit(nb, { size: 32, weight: 900, align: 'right', fill: '#fff' }, 250, 22));
      CB.text(g, 'VS', x + vw / 2, cy + 16, { size: 46, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 16 });
    }
    const ids = new Set(B.card ? [] : B.rows.map((r) => r.id));
    (B.card ? [] : B.rows).forEach((r, k) => {
      const tx = x + 12 + k * 156; let p = st.pos.get(r.id);
      if (!p) { p = { x: tx + 110, born: t, n: r.n, rank: k, flash: -9, arrow: 0, arrowT: -9, out: null }; st.pos.set(r.id, p); if (dt == null) p.x = tx; }
      p.out = null; if (dt == null) p.x = tx; else p.x += (tx - p.x) * (1 - Math.exp(-dt * 9));
      if (r.n > p.n) p.flash = t; if (k < p.rank) { p.arrow = 1; p.arrowT = t; } else if (k > p.rank) { p.arrow = -1; p.arrowT = t; } p.rank = k; p.n = r.n;
      bandChip(B, r, k, p, t, clamp((t - p.born) / 0.25) || (dt == null ? 1 : 0), p.x);
    });
    for (const [id, p] of st.pos) if (!ids.has(id)) { if (p.out == null) p.out = t; const u = (t - p.out) / 0.4; if (u >= 1 || t < p.out) st.pos.delete(id); else { p.x += 3; bandChip(B, { id, name: (BYID[id] || { name: id }).name, n: p.n }, p.rank, p, t, 1 - u, p.x); } }
    if (!B.rows.length && !B.card) { const e = B.empty || ['TYPE A COUNTRY TO VOTE', 'NO VOTES YET']; CB.text(g, e[0], x + vw / 2, y + 100, fit(e[0], { size: 38, weight: 900, spacing: 3, align: 'center', fill: 'rgb(248,249,252)' }, vw - 40, 24)); label(e[1], x + vw / 2, y + 128, 22, { align: 'center', spacing: 4 }); }
    // top predictors
    const px = x + vw + 12, pw = BAND.w - vw - 12;
    CB.rr(g, px, y, pw, h, 14); g.fillStyle = 'rgba(14,9,18,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(74,49,60)'; g.stroke();
    label('TOP PREDICTORS', px + 18, y + 34, 24, { spacing: 2.6, fill: CB.rgba(GOLD) });
    const PR = B.preds.slice(0, 2);   // v12: two predictors and the King row fit the card
    if (PR.length) { const crownAt = PR.findIndex((q) => q.ok !== false);   // gold goes to the first viewer who has made enough calls to be the top predictor; fewer than 3 calls is greyed out, so the gold never points at someone who will not get the crown
      // each row is  rank | name | score + PTS.  The score + PTS sit in their own right-hand column (about 110 px, wider only if a score needs it, and the same for all three rows); the name is clipped
      // to the space left of that column (shrunk to 22 px at the smallest, then cut with an ellipsis), so a name can never run into the points.
      const numTxt = (q) => String(q.points != null ? q.points : q.correct), nO = { size: 28, weight: 900 }, pO = { size: 22, weight: 800, spacing: 1.4 }, ptsW = CB.measure(g, 'PTS', pO);
      const colW = Math.max(110, ...PR.map((q) => Math.ceil(CB.measure(g, numTxt(q), nO) + 8 + ptsW + 16 + 10))), nameW = pw - 48 - colW;
      PR.forEach((q, i) => { const yy = y + 62 + i * 28, live = q.ok !== false, dim = 'rgb(112,116,122)'; CB.text(g, String(i + 1), px + 18, yy, { size: 26, weight: 900, fill: i === crownAt ? CB.rgba(GOLD) : live ? GREY : dim });
        const [nm, no] = clipText((q.name || 'viewer').toUpperCase(), { size: 26, weight: 800, fill: live ? '#fff' : dim }, nameW); CB.text(g, nm, px + 48, yy, no);
        CB.text(g, 'PTS', px + pw - 16, yy, { ...pO, align: 'right', fill: live ? GREY : dim }); CB.text(g, numTxt(q), px + pw - 16 - ptsW - 8, yy, { ...nO, align: 'right', fill: live ? CB.rgba(GOLD) : dim }); }); }
    else { CB.text(g, B.call ? 'TYPE A FIGHTER NOW' : 'CALL THE WINNER', px + pw / 2, y + 68, fit(B.call ? 'TYPE A FIGHTER NOW' : 'CALL THE WINNER', { size: 30, weight: 900, spacing: 1.6, align: 'center', fill: B.call ? CB.rgba(AMB) : 'rgb(248,249,252)' }, pw - 24, 20)); label('RIGHT CALL = 1 POINT', px + pw / 2, y + 94, 22, { align: 'center', spacing: 1.8 }); }
    kingRow(B.king, px + 8, y + 100, pw - 16, 34, t);                                  // v12: the King of the Stream, under the predictors
  };
  // FEED: what the screen says about each chat message ("Germany +1 from @Ada", "@Ada already voted", "France isn't in this fight, vote counted for the next fight")
  const TONE = { up: TEAL, dim: [150, 160, 164], info: ICE, warn: CORAL };
  const feedBox = (items, x = 22, base = 770, maxW = 700) => {
    if (!items || !items.length) return;
    items.forEach((it, k) => {
      const y = base - (items.length - 1 - k) * 42, txt = it.text + (it.more > 0 ? `  (+${it.more} more)` : ''), col = TONE[it.tone] || ICE, o = fit(txt, { size: 25, weight: 700, fill: it.tone === 'dim' ? 'rgb(190,198,200)' : '#fff' }, maxW - 40, 17), w = Math.min(maxW, CB.measure(g, txt, o) + 40);
      g.save(); g.globalAlpha = clamp(it.a); CB.rr(g, x, y - 29, w, 38, 10); g.fillStyle = 'rgba(14,9,18,0.86)'; g.fill(); CB.rr(g, x, y - 29, 7, 38, 3); g.fillStyle = CB.rgba(col); g.fill(); CB.text(g, txt, x + 20, y - 1, o); g.restore();
    });
  };
  const TOAST = { shout: GOLD, predict: TEAL, giant: GOLD, fire: CORAL, welcome: ICE, callout: GOLD };
  const toastsBox = (items) => {
    if (!items || !items.length) return; const w = 430, x = 1164 - w;
    items.slice(-3).forEach((it, k, arr) => {
      const y = 772 - 82 * (arr.length - 1 - k) - 70, col = TOAST[it.kind] || GOLD, a = clamp(it.a ?? 1); if (a <= 0.01) return;
      g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 12); CB.rr(g, x, y, w, 72, 14); g.fillStyle = 'rgba(14,9,18,0.93)'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = CB.rgba(col); g.stroke();
      const T1 = it.text.toUpperCase(), base = { size: 28, weight: 900, spacing: 1, fill: '#fff' }, o1 = fit(T1, base, w - 30, 22), words = T1.split(' ');
      if (!it.sub && words.length > 1 && CB.measure(g, T1, o1) > w - 30) {   // too long for one line even at the smallest readable size (22 px): wrap to two lines at the best word break instead of running out of the box
        let best = null; for (let c = 1; c < words.length; c++) { const A = words.slice(0, c).join(' '), B2 = words.slice(c).join(' '), m = Math.max(CB.measure(g, A, { ...base, size: 24 }), CB.measure(g, B2, { ...base, size: 24 })); if (!best || m < best.m) best = { A, B2, m }; }
        const oa = fit(best.A, { ...base, size: 26 }, w - 30, 22), ob = fit(best.B2, { ...base, size: 26 }, w - 30, 22); CB.text(g, best.A, x + 16, y + 31, oa); CB.text(g, best.B2, x + 16, y + 60, ob);
      } else CB.text(g, T1, x + 16, y + (it.sub ? 31 : 45), o1);
      if (it.sub) CB.text(g, it.sub.toUpperCase(), x + 16, y + 60, fit(it.sub.toUpperCase(), { size: 22, weight: 800, spacing: 1.2, fill: CB.rgba(col) }, w - 30, 15)); g.restore();
    });
  };
  // v12: CALL-OUTS. The viewer's name in big letters the moment they vote, boost or call ("ADA BOOSTED FRANCE"), and when the crown changes hands. items = S.callouts: [{ kind, text, sub, a }].
  const CALL = { vote: ICE, boost: AMB, predict: TEAL, right: TEAL, crown: GOLD };
  const calloutBox = (items, x0 = 22, y0 = 112, maxW = 760, k = 1) => {
    if (!items || !items.length) return; let y = y0;
    for (const it of items.slice(-2)) {
      const a = clamp(it.a ?? 1); if (a <= 0.01) continue; const col = CALL[it.kind] || GOLD, big = it.kind === 'crown', T = String(it.text).toUpperCase(), sub = it.sub ? String(it.sub).toUpperCase() : '';
      const [T2, o] = clipText(T, { size: (big ? 46 : 42) * k, weight: 900, spacing: 1.2, fill: '#fff' }, maxW - 64 * k), w = Math.min(maxW, Math.max(CB.measure(g, T2, o) + 64 * k, sub ? CB.measure(g, sub, { size: Math.max(22, 24 * k), weight: 800, spacing: 1.2 }) + 56 * k : 0)), h = (sub ? 96 : 68) * k;
      g.save(); g.globalAlpha = a; g.translate((1 - a) * -26, 0);
      if (big) { g.shadowColor = CB.rgba(col, 0.85); g.shadowBlur = 26; } CB.rr(g, x0, y, w, h, 14 * k); g.fillStyle = 'rgba(14,9,18,0.95)'; g.fill(); g.shadowBlur = 0; g.lineWidth = big ? 3.6 : 2.6; g.strokeStyle = CB.rgba(col); CB.rr(g, x0, y, w, h, 14 * k); g.stroke();
      CB.rr(g, x0, y, 11 * k, h, 5); g.fillStyle = CB.rgba(col); g.fill();
      CB.text(g, T2, x0 + 28 * k, y + (sub ? 44 : 49) * k, o);
      if (sub) { const [s2, so] = clipText(sub, { size: Math.max(22, 24 * k), weight: 800, spacing: 1.2, fill: CB.rgba(col) }, w - 44 * k); CB.text(g, s2, x0 + 28 * k, y + 80 * k, so); }
      g.restore(); y += h + 10 * k;
    }
  };
  const goalPill = (G) => {
    if (!G) return; const txt = G.goal ? `${G.n} WATCHING  ·  GOAL ${G.goal.viewers}` : `${G.n} WATCHING`, o = { size: 26, weight: 900, spacing: 1.6 }, w = CB.measure(g, txt, o) + 40, x = 1164 - w, y = 172;
    g.save(); CB.rr(g, x, y, w, 42, 21); g.fillStyle = 'rgba(14,9,18,0.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(ICE); g.stroke(); CB.text(g, txt, x + 20, y + 30, { ...o, fill: '#fff' }); g.restore();
  };
  // v11 item 22: the like / subscribe / share icon (thumb, bell, arrow) with its word, top left of the map, for as long as the ball asks
  const supportIcon = (Q) => {
    if (!Q || Q.a <= 0.01) return; const word = Q.kind === 'like' ? 'LIKE' : Q.kind === 'sub' ? 'SUBSCRIBE' : 'SHARE', o = { size: 26, weight: 900, spacing: 1.6 }, w = CB.measure(g, word, o) + 96, x = 24, y = 172;
    g.save(); g.globalAlpha = Q.a; CB.rr(g, x, y, w, 54, 27); g.fillStyle = 'rgba(14,9,18,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(GOLD); g.stroke();
    g.save(); g.translate(x + 32, y + 27); g.fillStyle = CB.rgba(GOLD); g.strokeStyle = CB.rgba(GOLD); g.lineCap = 'round'; g.lineJoin = 'round';
    if (Q.kind === 'like') { g.beginPath(); g.moveTo(-4, 14); g.lineTo(-4, -2); g.lineTo(2, -14); g.quadraticCurveTo(10, -14, 8, -4); g.lineTo(15, -4); g.quadraticCurveTo(18, -4, 17, 0); g.lineTo(14, 12); g.quadraticCurveTo(13, 14, 11, 14); g.closePath(); g.fill(); g.fillRect(-14, -2, 7, 16); }
    else if (Q.kind === 'sub') { g.beginPath(); g.moveTo(-13, 10); g.quadraticCurveTo(-9, 6, -9, -2); g.arc(0, -4, 9, Math.PI, 0); g.quadraticCurveTo(9, 6, 13, 10); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 13, 4, 0, Math.PI); g.fill(); }
    else { g.lineWidth = 5; g.beginPath(); g.moveTo(-11, 11); g.lineTo(10, -10); g.moveTo(-2, -11); g.lineTo(11, -11); g.lineTo(11, 2); g.stroke(); }
    g.restore(); CB.text(g, word, x + 64, y + 37, { ...o, fill: '#fff' }); g.restore();
  };
  // CHAT RECONNECTING: a small amber pill under the viewer count, shown only while the bridge is getting the YouTube chat back
  const chatNote = (N, t) => {
    if (!N || !N.text) return; const o = { size: 24, weight: 900, spacing: 1.6 }, w = CB.measure(g, N.text, o) + 64, x = 1164 - w, y = 222, pulse = 0.55 + 0.45 * Math.sin(t * 5);
    g.save(); CB.rr(g, x, y, w, 40, 20); g.fillStyle = 'rgba(14,9,18,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(GOLD); g.stroke();
    g.fillStyle = CB.rgba(GOLD, 0.35 + 0.65 * pulse); g.beginPath(); g.arc(x + 24, y + 20, 8, 0, Math.PI * 2); g.fill(); CB.text(g, N.text, x + 42, y + 28, { ...o, fill: '#fff' }); g.restore();
  };
  // CRITICAL: a natural 20 or 1 gets a banner across the map, a push-in, a flash and the crowd roar
  const critBanner = (c, t) => {
    if (!c || c.a <= 0.01) return; const col = c.good ? GOLD : CORAL, k = 0.8 + 0.2 * CB.outBack(clamp(c.p * 1.5), 2.4); g.save(); g.globalAlpha = c.a; g.translate(590, 330); g.scale(k, k);
    const pulse = 0.85 + 0.15 * Math.sin(t * 14);
    CB.text(g, 'CRITICAL!', 0, 0, { size: 132, weight: 900, spacing: 6, align: 'center', fill: CB.rgba(CB.mix(col, [255, 255, 255], 0.35)), stroke: 'rgba(10,6,12,0.85)', strokeW: 14, shadow: CB.rgba(col, 0.95 * pulse), shadowBlur: 40 });
    CB.text(g, c.sub, 0, 62, { size: 54, weight: 900, spacing: 8, align: 'center', fill: '#fff', stroke: 'rgba(10,6,12,0.85)', strokeW: 9 }); g.restore();
  };
  // the full-screen card that ends a run
  const fullCard = (F, t) => {
    if (!F || F.a <= 0.01) return; g.save(); g.globalAlpha = F.a; g.fillStyle = 'rgba(10,6,12,0.94)'; g.fillRect(0, 97, 1920, 833);
    CB.drawD20(g, 960, 300, 20, 1, { size: 120, pal: [[255, 200, 66], [255, 150, 40], [236, 96, 68]], seed: 9, numA: 1 });
    CB.text(g, F.sub.toUpperCase(), 960, 440, { size: 36, weight: 800, spacing: 12, align: 'center', fill: CB.rgba(AMB) });
    const o = fit(F.title.toUpperCase(), { size: 118, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,226,150)', shadow: 'rgba(255,140,20,0.8)', shadowBlur: 30 }, 1700, 56); CB.text(g, F.title.toUpperCase(), 960, 580, o);
    const o2 = fit(F.text.toUpperCase(), { size: 50, weight: 900, spacing: 4, align: 'center', fill: '#fff' }, 1700, 28); CB.text(g, F.text.toUpperCase(), 960, 680, o2);
    const bw = 360, pulse = 0.88 + 0.12 * Math.sin(t * 5); CB.rr(g, 960 - bw / 2, 740, bw, 70, 14); g.fillStyle = `rgba(206,38,44,${pulse})`; g.fill(); CB.text(g, 'WATCH NOW', 960, 790, { size: 40, weight: 900, spacing: 5, align: 'center', fill: '#fff' }); g.restore();
  };

  // ---------- panels: the hosts, countdown, and the beats of the knockout ----------
  const hostsDraw = (H) => {
    if (!H) return;
    for (const b of H.balls) { drawPanelBall({ ...b, name: false }, 1); if (H.inPreview) continue; g.save(); g.globalAlpha = b.alpha; const nm = b.name.toUpperCase(); CB.text(g, nm, b.x, b.y + b.R + 28, fit(nm, { size: 22, weight: 800, spacing: 1.2, align: 'center', fill: GREY }, 220, 14)); g.restore(); }
    if (H.chip) thanksChip(H.chip, 1551, H.balls[0] ? H.balls[0].y : 815);
    for (const bb of H.bubbles) bubble(bb);
  };
  // a big countdown: label on the left, the clock on the right, a bar under it
  const clockBar = (P, t, y, text) => {
    const x = 1236, w = 630, urgent = P.left <= 10 && P.left > 0.05, col = urgent ? CORAL : GOLD, pulse = urgent ? 0.78 + 0.22 * Math.sin(t * 7) : 1;
    label(P.left > 0.05 ? text : 'CLOSED', x, y - 12, 24, { spacing: 3.2, fill: 'rgb(236,238,240)' });
    g.save(); g.globalAlpha *= pulse; CB.text(g, clock(P.left), x + w, y + 4, { size: 66, weight: 900, align: 'right', fill: CB.rgba(col) }); g.restore();
    CB.rr(g, x, y + 20, w, 12, 6); g.fillStyle = 'rgba(255,255,255,0.09)'; g.fill(); if (P.frac > 0.002) { CB.rr(g, x, y + 20, Math.max(12, w * P.frac), 12, 6); g.fillStyle = CB.rgba(col); g.fill(); }
  };
  const votersLine = (n) => label(`${n || 0} ${n === 1 ? 'VIEWER' : 'VIEWERS'} VOTING  ·  EVERY MESSAGE ADDS A VOTE`, 1551, 920, 22, { align: 'center', spacing: 1 });

  const drawLobby = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead('WARM-UP', 'FIRST FIGHT SOON', { t });
    clockBar(P, t, 226, 'VOTE CLOSES IN');
    const C = P.card;
    if (C && C.a > 0.01) {
      // the card ends at y 620: the hosts' speech bubbles rise from y 758 and must never reach its last line
      g.save(); g.globalAlpha *= C.a; CB.rr(g, 1218, 268, 666, 352, 18); g.fillStyle = 'rgba(33,24,34,0.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgb(74,49,60)'; g.stroke();
      CB.text(g, C.title, 1551, 322, fit(C.title, { size: 34, weight: 900, spacing: 5, align: 'center', fill: CB.rgba(GOLD) }, 620, 24));
      if (C.kind === 'hall') C.rows.slice(0, 4).forEach((r, k) => { const y = 396 + k * 62; flagBall(r.champion, 1270, y + 4, 26); const nm = r.name.toUpperCase(); CB.text(g, nm, 1314, y + 4, fit(nm, { size: 32, weight: 900, fill: '#fff' }, 330, 22)); if (r.pred) CB.text(g, r.pred.toUpperCase(), 1862, y + 4, fit(r.pred.toUpperCase(), { size: 24, weight: 800, align: 'right', fill: CB.rgba(AMB) }, 250, 22)); });
      else if (C.kind === 'defender' && C.champion) {
        flagBall(C.champion.id, 1551, 446, 60, { face: 'happy' }); crown(1551, 446 - CB.crownTop(C.champion.id, 60) - 8, 0.5, C.a);
        const nm = C.champion.name.toUpperCase(); CB.text(g, nm, 1551, 556, fit(nm, { size: 44, weight: 900, align: 'center', fill: '#fff' }, 600, 24));
        label(C.rows[0] || 'PLAYS ROUND 1. CHAT PICKS THE CHALLENGER', 1551, 596, 22, { align: 'center', spacing: 1.2, fill: CB.rgba(AMB) });
      }
      else C.rows.forEach((row, k) => { const o = fit(row, { size: 36, weight: 900, spacing: 1.2, align: 'center', fill: k === 1 ? CB.rgba(AMB) : 'rgb(248,249,252)' }, 620, 22); CB.text(g, row, 1551, 416 + k * 80, o); });
      g.restore();
    }
    hostsDraw(P.hosts); votersLine(P.voters); g.restore();
  };

  // between fights: the countdown, the two flags that would fight if the vote ended now, and the hosts
  const drawTease = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead(P.challenge ? 'CHAMPION V CHALLENGER' : 'COMING UP NEXT', 'VOTE OPEN', { t });
    clockBar(P, t, 226, 'VOTE CLOSES IN');
    // the headline sits under the clock; the two flags sit low when the hosts ARE the flags (their bubbles rise above them) and high when the hosts stand at the bottom (their bubbles rise from y 758)
    const top = P.top, xs = [1390, 1712], pre = !!(P.hosts && P.hosts.inPreview), y = pre ? 560 : 420, R = pre ? 64 : 62, two = top.length >= 2;
    const PL = P.pool && !P.challenge ? P.pool : null;
    const head = PL ? PL.head : P.challenge ? (two ? 'THE CHAMPION FIGHTS THE TOP VOTE' : 'TYPE A COUNTRY TO CHALLENGE') : two ? 'IF THE VOTE ENDED NOW' : 'TYPE A COUNTRY TO VOTE';
    CB.text(g, head, 1551, 310, fit(head, { size: 32, weight: 900, spacing: 4, align: 'center', fill: PL ? CB.rgba(AMB) : 'rgb(248,249,252)' }, 680, 22));
    if (PL) {                                                                  // v11 item 14: the pool grid, then the two leaders smaller underneath
      const hh = poolGrid(PL, 1236, 350, 630, PL.cells.length > 8 ? 32 : 40, PL.cells.length > 8 ? 78 : 96);
      if (PL.cells.some((c) => c.state === 'through')) label(`TICK = ${PL.throughLabel}`, 1551, 350 + hh + 14, 22, { align: 'center', spacing: 1.2, fill: CB.rgba(TEAL) });
      label(two ? 'IF THE VOTE ENDED NOW' : 'NO VOTES YET', 1551, 560, 22, { align: 'center', spacing: 2.6, fill: 'rgb(236,238,240)' });
      for (let k = 0; k < 2; k++) { const r = top[k], x = xs[k], yy = 626, RR = 44;
        if (r) { if (!pre) flagBall(r.id, x, yy, RR, { face: k ? 'doubting' : 'passiveangry', gx: k ? -1 : 1 }); const nm = r.name.toUpperCase(); CB.text(g, nm, x, yy + RR + 34, fit(nm, { size: 28, weight: 900, align: 'center', fill: '#fff' }, 290, 22)); const vt = typeof r.n === 'string' ? r.n : `${r.n} VOTE${r.n === 1 ? '' : 'S'}`; CB.text(g, vt, x, yy + RR + 66, { size: 24, weight: 900, align: 'center', fill: CB.rgba(typeof r.n === 'string' ? GOLD : AMB) }); }
        else { g.save(); g.setLineDash([10, 10]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.arc(x, yy, RR, 0, TAU); g.stroke(); g.restore(); CB.text(g, '?', x, yy + 18, { size: 60, weight: 900, align: 'center', fill: 'rgba(255,255,255,0.3)' }); } }
      CB.text(g, 'VS', 1551, 640, { size: 44, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 16 });
      hostsDraw(P.hosts); votersLine(P.voters); g.restore(); return;
    }
    for (let k = 0; k < 2; k++) {
      const r = top[k], x = xs[k];
      if (r) { if (!pre) flagBall(r.id, x, y, R, { face: k ? 'doubting' : 'passiveangry', gx: k ? -1 : 1 }); const nm = r.name.toUpperCase(); CB.text(g, nm, x, y + R + 40, fit(nm, { size: 30, weight: 900, align: 'center', fill: '#fff' }, 290, 22)); const vt = typeof r.n === 'string' ? r.n : `${r.n} VOTE${r.n === 1 ? '' : 'S'}`; CB.text(g, vt, x, y + R + 76, { size: 28, weight: 900, align: 'center', fill: CB.rgba(typeof r.n === 'string' ? GOLD : AMB) }); }
      else { g.save(); g.setLineDash([10, 10]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); g.restore(); CB.text(g, '?', x, y + 26, { size: 80, weight: 900, align: 'center', fill: 'rgba(255,255,255,0.3)' }); }
    }
    CB.text(g, 'VS', 1551, y + 18, { size: 54, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 20 });
    label(P.challenge ? 'CHAT PICKS THE CHALLENGER. THE DICE DECIDE.' : two ? 'THE TOP TWO FIGHT. THE DICE DECIDE.' : 'NO VOTES, NO PROBLEM: THE D20 PICKS.', 1551, pre ? 790 : 620, 22, { align: 'center', spacing: 1.4 });
    hostsDraw(P.hosts); votersLine(P.voters); g.restore();
  };

  // v11 item 14: the POOL grid, flags in a fixed order so a flag keeps its place while its state changes: bright = still to be drawn (can be voted for), a tick = through (back next round), dim = knocked out
  const tickMark = (x, y, r) => { g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = CB.rgba(TEAL); g.fill(); g.lineWidth = r * 0.3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgb(14,9,18)'; g.beginPath(); g.moveTo(x - r * 0.48, y + r * 0.02); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.5, y - r * 0.34); g.stroke(); g.restore(); };
  const poolGrid = (Pl, x0, y0, w, R, rh) => {
    const n = Pl.cells.length, cols = n <= 4 ? n : n <= 8 ? 4 : 8, cw = w / cols;
    Pl.cells.forEach((c, k) => {
      const cx = x0 + cw * (k % cols) + cw / 2, cy = y0 + R + Math.floor(k / cols) * rh, live = c.state === 'pick' || c.state === 'fight';
      g.save(); g.globalAlpha *= live ? 1 : c.state === 'through' ? 0.5 : 0.3; flagBall(c.id, cx, cy, R, c.state === 'out' ? { char: 0.78, face: 'none' } : { face: c.state === 'fight' ? 'passiveangry' : 'neutral' }); g.restore();
      if (c.state === 'through') tickMark(cx + R * 0.66, cy + R * 0.66, R * 0.4);
      if (c.state === 'fight') { g.save(); g.lineWidth = 3; g.strokeStyle = CB.rgba(AMB); g.beginPath(); g.arc(cx, cy, R + 4, 0, TAU); g.stroke(); g.restore(); }
    });
    return Math.ceil(n / cols) * rh;
  };
  const drawStandings = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead(P.header[0], P.header[1], { t, red: P.upset });
    label('FLAGS STILL IN', 1236, 214, 24, { spacing: 3.4, fill: 'rgb(236,238,240)' });
    CB.text(g, String(P.still), 1236, 318, { size: 112, weight: 900, fill: 'rgb(243,242,245)' }); const w1 = CB.measure(g, String(P.still), { size: 112, weight: 900 }); CB.text(g, '/ ' + P.total, 1236 + w1 + 14, 316, { size: 44, weight: 800, fill: GREY });
    const frac = clamp(P.still / P.total); CB.rr(g, 1560, 276, 306, 18, 9); g.fillStyle = 'rgba(255,176,45,0.18)'; g.fill(); if (frac > 0.001) { CB.rr(g, 1560, 276, Math.max(18, 306 * frac), 18, 9); g.fillStyle = CB.rgba(AMB); g.fill(); }
    if (P.winner) { flagBall(P.winner.id, 1282, 404, 44, { face: 'happy' }); label('WINNER', 1346, 388, 22, { spacing: 3, fill: CB.rgba(TEAL) }); const nm = P.winner.name.toUpperCase(); CB.text(g, nm, 1346, 430, fit(nm, { size: 38, weight: 900, fill: '#fff' }, 420, 22)); if (P.upset) badgeChip('UPSET', 1790, 404); }
    if (P.loser) { flagBall(P.loser.id, 1282, 500, 38, { char: 0.78, face: 'none' }); label('KNOCKED OUT', 1346, 488, 22, { spacing: 3, fill: CB.rgba(CORAL) }); const nm = P.loser.name.toUpperCase(), o = fit(nm, { size: 34, weight: 800, fill: 'rgb(200,184,190)' }, 420, 20); CB.text(g, nm, 1346, 526, o); const lw = CB.measure(g, nm, o); g.fillStyle = CB.rgba(CORAL, 0.85); g.fillRect(1346, 515, lw, 3); }
    if (P.pool) {                                                              // rounds 2 and later: the pool replaces ON FIRE and LATEST OUT
      label(P.pool.head, 1236, 596, 24, { spacing: 3.4, fill: CB.rgba(AMB) }); const hh = poolGrid(P.pool, 1236, 618, 630, 30, 70);
      if (P.pool.cells.some((c) => c.state === 'through')) label(`TICK = ${P.pool.throughLabel}`, 1551, 618 + hh + 18, 22, { align: 'center', spacing: 1.2, fill: CB.rgba(TEAL) });
    } else if (P.streaks.length) { label('ON FIRE', 1236, 596, 22, { spacing: 3.4, fill: CB.rgba(CORAL) }); P.streaks.slice(0, 3).forEach((q, k) => { const y = 640 + k * 44; flame(1262, y + 10, q.flame || 1, t, 1, k); const nm = q.name.toUpperCase(); CB.text(g, nm, 1300, y + 6, fit(nm, { size: 28, weight: 800, fill: '#fff' }, 330, 18)); CB.text(g, `${q.n} WINS`, 1866, y + 6, { size: 28, weight: 900, align: 'right', fill: CB.rgba(AMB) }); }); }
    else if (P.out.length) { label('LATEST OUT', 1236, 596, 22, { spacing: 3.4 }); P.out.slice(0, 6).forEach((id, k) => flagBall(id, 1262 + k * 100, 660, 30, { char: 0.78, face: 'none' })); }
    hostsDraw(P.hosts); g.restore();                                      // v11 item 12: no second countdown under the host balls (the corner clock is the one)
  };

  const drawRules = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead('HOW IT WORKS', 'THE RULES', { t });
    P.rows.forEach((row, k) => {
      const y = 262 + k * 150, a = clamp((P.tl - 0.3 - k * 0.45) / 0.4); g.save(); g.globalAlpha *= sm(a); g.translate(0, (1 - sm(a)) * 14);
      g.beginPath(); g.arc(1264, y, 32, 0, TAU); g.fillStyle = 'rgb(33,24,34)'; g.fill(); g.lineWidth = 3; g.strokeStyle = CB.rgba(AMB); g.stroke(); CB.text(g, String(k + 1), 1264, y + 13, { size: 36, weight: 900, align: 'center', fill: CB.rgba(AMB) });
      const lines = CB.wrap(g, row, 520, { size: 34, weight: 800 }); lines.forEach((ln, i) => CB.text(g, ln, 1318, y - 4 + i * 42 - (lines.length - 1) * 14, { size: 34, weight: 800, fill: 'rgb(248,249,252)' })); g.restore();
    });
    hostsDraw(P.hosts); g.restore();
  };

  // a ballot between fights: three twists to choose from
  const drawBallotChaos = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead(P.title, 'VOTE NOW', { t });
    clockBar(P, t, 214, 'VOTE CLOSES IN');
    P.options.forEach((o, k) => {
      const y = 262 + k * 128, a = clamp((P.tl - 0.1 - k * 0.12) / 0.3); g.save(); g.globalAlpha *= sm(a);
      CB.rr(g, 1218, y, 666, 118, 16); g.fillStyle = 'rgba(33,24,34,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = o.share >= 0.999 && o.n > 0 ? CB.rgba(GOLD) : 'rgb(74,49,60)'; g.stroke();
      g.beginPath(); g.arc(1272, y + 48, 32, 0, TAU); g.fillStyle = CB.rgba(AMB); g.fill(); CB.text(g, o.key, 1272, y + 62, { size: 46, weight: 900, align: 'center', fill: 'rgb(30,18,20)' });
      CB.text(g, o.name, 1324, y + 34, fit(o.name, { size: 30, weight: 900, spacing: 1.4, fill: 'rgb(255,230,170)' }, 400, 20));
      const lines = CB.wrap(g, o.text, 440, { size: 22, weight: 700 }).slice(0, 2); lines.forEach((ln, i) => CB.text(g, ln, 1324, y + 62 + i * 25, { size: 22, weight: 700, fill: 'rgb(214,203,215)' }));
      flagBall(o.a.id, 1766, y + 34, 24); flagBall(o.b.id, 1826, y + 34, 24); CB.text(g, 'V', 1796, y + 44, { size: 22, weight: 900, align: 'center', fill: GREY });
      CB.rr(g, 1324, y + 102, 450, 9, 4); g.fillStyle = 'rgba(255,176,45,0.16)'; g.fill(); if (o.n > 0) { CB.rr(g, 1324, y + 102, Math.max(10, 450 * o.share), 9, 4); g.fillStyle = CB.rgba(AMB); g.fill(); }
      CB.text(g, String(o.n), 1862, y + 110, { size: 34, weight: 900, align: 'right', fill: CB.rgba(AMB) }); g.restore();
    });
    hostsDraw(P.hosts); CB.text(g, `${P.prompt}  ·  ${P.voters || 0} VOTING`, 1551, 918, fit(`${P.prompt}  ·  ${P.voters || 0} VOTING`, { size: 32, weight: 900, spacing: 3, align: 'center', fill: 'rgb(248,249,252)' }, 660, 24)); g.restore();
  };
  // the resurrection ballot: every knocked-out flag, the ones with votes marked
  const drawBallotRevive = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead(P.title, 'VOTE NOW', { t });
    clockBar(P, t, 214, 'VOTE CLOSES IN');
    CB.text(g, 'TYPE A KNOCKED-OUT COUNTRY', 1551, 322, { size: 32, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,230,170)' });
    const cols = 6, cw = 108, x0 = 1551 - cw * (cols - 1) / 2, y0 = 378;
    P.cands.slice(0, 18).forEach((c, k) => {
      const col = k % cols, row = (k / cols) | 0, x = x0 + col * cw, y = y0 + row * 84, a = sm(clamp((P.tl - 0.1 - k * 0.025) / 0.3)); if (a <= 0.01) return; g.save(); g.globalAlpha *= a;
      flagBall(c.id, x, y, 29, c.n ? {} : { char: 0.55, face: 'none' }); if (c.n) { g.beginPath(); g.arc(x + 26, y - 24, 17, 0, TAU); g.fillStyle = CB.rgba(GOLD); g.fill(); CB.text(g, String(c.n), x + 26, y - 16, { size: 22, weight: 900, align: 'center', fill: 'rgb(30,18,20)' }); }
      let nm = c.name.toUpperCase(), o = { size: 22, weight: 800, spacing: 0.2, align: 'center', fill: c.n ? '#fff' : 'rgb(190,198,200)' }; if (CB.measure(g, nm, o) > cw - 6) { nm = c.id; o = { ...o, spacing: 1 }; } CB.text(g, nm, x, y + 52, o); g.restore();
    });
    hostsDraw(P.hosts); label(`${P.voters || 0} VOTING`, 1551, 920, 22, { align: 'center', spacing: 3 }); g.restore();
  };
  // results: loud on purpose
  const drawBallotWin = (P, t) => {
    panelHead(P.header[0], P.header[1], { t }); const k = 0.7 + 0.3 * CB.outBack(P.p, 2.4), pulse = 0.85 + 0.15 * Math.sin(t * 9);
    g.save(); g.translate(1551, 280); g.scale(k, k); CB.text(g, P.title, 0, 0, fit(P.title, { size: 92, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,214,120)', shadow: `rgba(255,140,20,${0.9 * pulse})`, shadowBlur: 34 }, 650, 40)); g.restore();
    const lines = CB.wrap(g, P.text, 640, { size: 28, weight: 700 }).slice(0, 2); lines.forEach((ln, i) => CB.text(g, ln, 1551, 338 + i * 34, { size: 28, weight: 700, align: 'center', fill: 'rgb(226,220,228)' }));
    flagBall(P.a.id, 1390, 468, 70, { face: 'angry', gx: 1 }); flagBall(P.b.id, 1712, 468, 70, { face: 'angry', gx: -1 }); CB.text(g, 'VS', 1551, 486, { size: 56, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)' });
    for (const [q, x] of [[P.a, 1390], [P.b, 1712]]) { const nm = q.name.toUpperCase(); CB.text(g, nm, x, 578, fit(nm, { size: 30, weight: 900, align: 'center', fill: '#fff' }, 300, 18)); }
    if (P.ally) {       // v11 item 19: the result card shows the three balls: the two fighters and the ally that joins one side (the ally sits between them, a dashed line to the side it joins)
      const ax = 1551, ay = 626, side = P.allySide === 'b' ? 1 : 0, an = P.ally.name.toUpperCase();
      g.save(); g.strokeStyle = CB.rgba(TEAL, 0.65); g.lineWidth = 3; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(ax + (side ? 26 : -26), ay - 22); g.lineTo(side ? 1712 : 1390, 600); g.stroke(); g.restore();
      flagBall(P.ally.id, ax, ay, 34, { face: 'happy', gx: side ? -1 : 1 }); label('ALLY', ax - 52, ay + 8, 22, { align: 'right', spacing: 4, fill: CB.rgba(TEAL) }); CB.text(g, an, ax + 52, ay + 12, fit(an, { size: 30, weight: 900, fill: '#fff' }, 190, 20));
    }
    label(P.quiet ? 'CHAT WAS QUIET: THE D20 PICKED' : `${P.voters} VOTED  ·  ${P.opts.map((o) => o.n).join(' / ')}`, 1551, 920, 22, { align: 'center', spacing: 2.4 });
    hostsDraw(P.hosts);
  };
  const drawReviveWin = (P, t) => {
    panelHead(P.header[0], P.header[1], { t }); const k = 0.7 + 0.3 * CB.outBack(P.p, 2.4), pulse = 0.85 + 0.15 * Math.sin(t * 9);
    g.save(); g.translate(1551, 270); g.scale(k, k); CB.text(g, P.title, 0, 0, fit(P.title, { size: 70, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,214,120)', shadow: `rgba(255,140,20,${0.9 * pulse})`, shadowBlur: 30 }, 660, 34)); g.restore();
    flagBall(P.id, 1551, 420, 96, { face: P.face, gx: 0 }); const nm = P.name.toUpperCase(); CB.text(g, nm, 1551, 566, fit(nm, { size: 52, weight: 900, align: 'center', fill: '#fff' }, 660, 28));
    label(P.quiet ? 'CHAT WAS QUIET: THE D20 PICKED' : P.by ? `BROUGHT BACK BY ${P.by.toUpperCase()}${P.votes > 1 ? ` + ${P.votes - 1}` : ''}` : 'BROUGHT BACK BY CHAT', 1551, 606, 24, { align: 'center', spacing: 2.4, fill: CB.rgba(TEAL) });
    hostsDraw(P.hosts);
  };
  const drawGoal = (P, t) => {
    panelHead(P.header[0], P.header[1], { t }); const k = 0.6 + 0.4 * CB.outBack(P.p, 2.2);
    CB.drawD20(g, 1551, 330, 20, clamp(P.tl / 2), { size: 120, pal: [[96, 200, 255], [255, 200, 66], [236, 96, 68]], seed: 4, numA: 1 });
    g.save(); g.translate(1551, 560); g.scale(k, k); CB.text(g, P.text, 0, 0, fit(P.text, { size: 100, weight: 900, spacing: 2, align: 'center', fill: 'rgb(255,226,150)', shadow: 'rgba(255,140,20,0.8)', shadowBlur: 30 }, 660, 40)); g.restore();
    CB.text(g, P.sub, 1551, 640, fit(P.sub, { size: 44, weight: 900, spacing: 4, align: 'center', fill: CB.rgba(ICE) }, 660, 24)); label('THANK YOU FOR SHARING THE STREAM', 1551, 700, 24, { align: 'center', spacing: 3 });
  };
  const drawCta = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead(P.header[0], P.header[1], { t });
    drawPanelBall({ id: P.champion.id, x: 1551, y: 330, R: 96, face: 'happy', gx: 0, s: 1, nameY: 330 + 96 + 40, name: P.champion.name }, 1); crown(1551, 330 - CB.crownTop(P.champion.id, 96) - 8, 0.85, 1);
    const lines = CB.wrap(g, P.text, 640, { size: 42, weight: 900 }).slice(0, 3); lines.forEach((ln, i) => CB.text(g, ln, 1551, 560 + i * 52, { size: 42, weight: 900, align: 'center', fill: 'rgb(248,249,252)' }));
    g.globalAlpha *= P.subA; const bw = 360; CB.rr(g, 1551 - bw / 2, 740, bw, 70, 14); g.fillStyle = `rgba(206,38,44,${P.btn})`; g.fill(); CB.text(g, 'SUBSCRIBE', 1551, 790, { size: 40, weight: 900, spacing: 5, align: 'center', fill: '#fff' });
    CB.text(g, P.sub, 1551, 860, fit(P.sub, { size: 34, weight: 800, spacing: 1.2, align: 'center', fill: CB.rgba(GOLD) }, 680, 22)); g.restore();
  };
  const drawBlank = () => {};
  const countdown = (P, t) => {
    const x = 1236, w = 630, y = 262, urgent = P.left <= 10 && P.left > 0, col = urgent ? CORAL : GOLD, pulse = urgent ? 0.75 + 0.25 * Math.sin(t * 7) : 1;
    label(P.left > 0.05 ? 'VOTING CLOSES IN' : 'VOTING CLOSED', x, y - 10, 15, { spacing: 3.8 });
    g.save(); g.globalAlpha *= pulse; CB.text(g, clock(P.left), x + w, y, { size: 38, weight: 900, align: 'right', fill: CB.rgba(col) }); g.restore();
    CB.rr(g, x, y + 10, w, 10, 5); g.fillStyle = 'rgba(255,255,255,0.09)'; g.fill();
    if (P.frac > 0.002) { CB.rr(g, x, y + 10, Math.max(10, w * P.frac), 10, 5); g.fillStyle = CB.rgba(col); g.fill(); }
  };
  const thanksChip = (c, x, y) => {
    if (!c || c.a <= 0.01) return; const col = { gold: GOLD, teal: TEAL, coral: CORAL, ice: ICE }[c.col] || GOLD, nm = c.who.toUpperCase(), o = fit(nm, { size: 31, weight: 900, spacing: 1.2 }, 270, 16), w = 300, h = 88;
    g.save(); g.globalAlpha = c.a; const sc = 0.92 + 0.08 * CB.outBack(clamp(c.a), 2); g.translate(x, y); g.scale(sc, sc); g.translate(-x, -y);
    if (c.big) { g.shadowColor = CB.rgba(col, 0.8); g.shadowBlur = 26; }
    CB.rr(g, x - w / 2, y - h / 2, w, h, 16); g.fillStyle = 'rgba(20,14,24,0.92)'; g.fill(); g.shadowBlur = 0; g.lineWidth = c.big ? 3.5 : 2.2; g.strokeStyle = CB.rgba(col); g.stroke();
    label(c.label, x, y - 12, 14, { align: 'center', spacing: 3.4, fill: CB.rgba(col) }); CB.text(g, nm, x, y + 26, { ...o, align: 'center', fill: '#fff' }); g.restore();
  };

  const drawWinner = (P, t) => {
    panelHead(P.header[0], P.header[1], { t });
    drawPanelBall({ ...P.champion, name: false }, 1); crown(P.champion.x, P.champion.y - CB.crownTop(P.champion.id, P.champion.R) - 8, 1.0, P.crown); nameTag(P.name, P.champion.x, P.champion.nameY + 16, 1, 600);
    if (P.runner.alpha > 0.01) { drawPanelBall({ ...P.runner, name: false }, 1); g.save(); g.globalAlpha = P.runner.alpha; const rx = P.runner.x + P.runner.R + 20; label('RUNNER-UP', rx, P.runner.y - 6, 22, { spacing: 3 }); CB.text(g, P.runnerName.toUpperCase(), rx, P.runner.y + 30, fit(P.runnerName.toUpperCase(), { size: 32, weight: 800, spacing: 1, fill: '#fff' }, 1880 - rx, 16)); g.restore(); }
    for (const bb of P.bubbles) bubble(bb);
    if (P.predictor && P.predictor.a > 0.01) { g.save(); g.globalAlpha = P.predictor.a; label('TOP PREDICTOR', 1551, 770, 22, { align: 'center', spacing: 4 }); CB.text(g, P.predictor.text, 1551, 814, fit(P.predictor.text, { size: 34, weight: 900, spacing: 1.4, align: 'center', fill: CB.rgba(GOLD) }, 700, 18)); g.restore(); }
    if (P.pick && P.pick.a > 0.01) { g.save(); g.globalAlpha = P.pick.a; CB.text(g, P.pick.text, 1551, 868, fit(P.pick.text, { size: 28, weight: 900, spacing: 1.2, align: 'center', fill: CB.rgba(TEAL) }, 700, 16)); g.restore(); }
    if (P.askA > 0.01) { g.save(); g.globalAlpha = P.askA; CB.text(g, P.ask.toUpperCase(), 1551, 920, fit(P.ask.toUpperCase(), { size: 32, weight: 900, spacing: 3, align: 'center', fill: CB.rgba(GOLD) }, 700, 18)); g.restore(); }
  };
  // the opening vote has closed: the top two in the TOP 5 are the first fight
  const drawClosed = (P, t) => {
    g.save(); g.globalAlpha = P.a; panelHead('VOTE CLOSED', 'FIRST FIGHT', { t });
    const xs = [1390, 1712], y = 400;
    P.pair.forEach((q, k) => {
      const a = sm(clamp((P.tl - 0.3 - k * 0.25) / 0.5)); if (a <= 0.01) return; g.save(); g.globalAlpha *= a; const nm = q.name.toUpperCase();
      flagBall(q.id, xs[k], y, 74, { face: k ? 'doubting' : 'passiveangry', gx: k ? -1 : 1 }); CB.text(g, nm, xs[k], y + 114, fit(nm, { size: 32, weight: 900, align: 'center', fill: '#fff' }, 290, 22));
      if (P.how === 'votes' || (P.how === 'half' && k === 0)) CB.text(g, `${q.n} VOTE${q.n === 1 ? '' : 'S'}`, xs[k], y + 154, { size: 28, weight: 900, align: 'center', fill: CB.rgba(AMB) }); g.restore();
    });
    CB.text(g, 'VS', 1551, y + 18, { size: 54, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)', shadow: 'rgba(255,150,30,0.7)', shadowBlur: 20 });
    const how = P.how === 'votes' ? 'THE TOP TWO IN THE TOP 5 FIGHT' : P.how === 'half' ? 'ONE FLAG HAD VOTES. THE D20 PICKED THE OTHER' : 'NO VOTES, SO THE D20 PICKED THE PAIR';
    label(how, 1551, 622, 24, { align: 'center', spacing: 1.6, fill: 'rgb(236,238,240)' });
    CB.text(g, `${P.rounds} ROUNDS  ·  ${P.fights} FIGHTS IN ROUND 1`, 1551, 702, fit(`${P.rounds} ROUNDS  ·  ${P.fights} FIGHTS IN ROUND 1`, { size: 32, weight: 900, spacing: 3, align: 'center', fill: CB.rgba(GOLD) }, 680, 22));
    label('WINNERS GO THROUGH. VOTE FOR THE NEXT PAIR NOW', 1551, 748, 22, { align: 'center', spacing: 1.2 });
    if (P.defender) { flagBall(P.defender.id, 1330, 850, 24); const tx = 'DEFENDING CHAMPION: ' + P.defender.name.toUpperCase(); CB.text(g, tx, 1368, 859, fit(tx, { size: 26, weight: 900, spacing: 1.2, fill: CB.rgba(GOLD) }, 520, 22)); }
    else if (P.mutator) CB.text(g, P.mutator.split('. ')[0].toUpperCase(), 1551, 862, fit(P.mutator.split('. ')[0].toUpperCase(), { size: 24, weight: 800, spacing: 4, align: 'center', fill: CB.rgba(AMB) }, 680, 22));
    g.restore();
  };

  const panels = { title: drawTitle, rules: drawRules, lobby: drawLobby, tease: drawTease, standings: drawStandings, closed: drawClosed, matchup: drawMatchup, fight: drawFight, ballotChaos: drawBallotChaos, ballotRevive: drawBallotRevive, ballotWin: drawBallotWin, reviveWin: drawReviveWin, goal: drawGoal, cta: drawCta, blank: drawBlank, winner: drawWinner };

  // ---------- caption bar: the film's caption, nudged up to make room for the how-to-play strip ----------
  const caption = (c) => {
    if (!c || !c.text || c.alpha <= 0.01) return; g.save(); g.globalAlpha = c.alpha; const lines = CB.wrap(g, c.text, 1180, { size: 38, weight: 800 }).slice(0, 2);
    lines.forEach((ln, i) => CB.text(g, c.hero ? ln.toUpperCase() : ln, 960, 985 + i * 44 - (lines.length - 1) * 22, { size: 38, weight: 800, align: 'center', fill: c.hero ? 'rgb(255,200,66)' : 'rgb(248,249,252)' })); g.restore();
  };
  // corner chrome (above the how-to-play line, either side of the caption): channel + title on the left, next-battle timer and run seed on the right
  const chrome = (c) => {
    if (!c) return; g.save();
    label('WORLD ROLL BATTLES', 26, 952, 24, { spacing: 3, fill: 'rgb(226,230,232)' }); label('CHAT PICKS, D20 DECIDES', 26, 986, 22, { spacing: 2, fill: CB.rgba(AMB) });
    if (c.label) { label(c.label, 1894, 952, 22, { spacing: 2.8, align: 'right', fill: 'rgb(226,230,232)' }); if (c.status) CB.text(g, c.status, 1894, 1008, { size: 50, weight: 900, spacing: 2, align: 'right', fill: 'rgb(226,230,232)' }); else CB.text(g, clock(c.secs), 1894, 1008, { size: 62, weight: 900, align: 'right', fill: CB.rgba(c.secs <= 5 ? CORAL : AMB) }); }
    // v11 item 7: the run seed is never drawn (it stays in the clips, the hall and the stats for debugging)
    g.restore();
  };
  // the 8-second subscribe lower-third: it takes the how-to-play strip's place, so it never covers the caption, the map or the dice
  const subscribe = (a) => {
    if (!(a > 0.01)) return; g.save(); g.globalAlpha = a; g.fillStyle = 'rgb(20,12,22)'; g.fillRect(0, 1025.5, 1920, 54.5);
    const msg = "SUBSCRIBE SO YOU DON'T MISS THE NEXT RUN.", o = { size: 29, weight: 900, spacing: 3.2, fill: '#fff' }, bw = 188, w = CB.measure(g, msg, o), x = 960 - (w + bw + 26) / 2;
    CB.rr(g, x, 1038, bw, 34, 8); g.fillStyle = 'rgb(206,38,44)'; g.fill(); CB.text(g, 'SUBSCRIBE', x + bw / 2, 1063, { size: 20, weight: 900, spacing: 3, align: 'center', fill: '#fff' }); CB.text(g, msg, x + bw + 26, 1065, o); g.restore();
  };
  const strip = (s, t, sub = 0, keys = ['TYPE A COUNTRY TO VOTE', 'TYPE A FIGHTER TO BOOST IT', 'THE DICE DECIDE'], dy = 0) => {
    if (sub > 0.99) { g.fillStyle = 'rgb(74,49,60)'; g.fillRect(0, 1024, 1920, 1.5); subscribe(sub); return; }
    g.fillStyle = 'rgb(74,49,60)'; g.fillRect(0, 1024, 1920, 1.5);
    const o = fit(s, { size: 26, weight: 800, spacing: 2.6 }, 1840, 16), w = CB.measure(g, s, o), x = 960 - w / 2; CB.text(g, s, x, 1059 + dy, { ...o, fill: 'rgb(148,166,166)' });
    // the three keywords light up in turn so the instruction is never just grey text
    const k = Math.floor(t / 4) % keys.length, at = s.indexOf(keys[k]);
    if (at >= 0) { const pre = CB.measure(g, s.slice(0, at), o), kw = CB.measure(g, keys[k], o); CB.text(g, keys[k], x + pre, 1059 + dy, { ...o, fill: CB.rgba(AMB) }); void kw; }
    if (sub > 0.01) subscribe(sub);
  };

  // The map is the expensive part (about 190 clipped flag fills), and it only changes when the camera moves or a country's state changes. It is painted into
  // its own canvas and re-used while nothing changes; a frame then costs one drawImage. (The film re-paints it every frame because it renders offline.)
  // FAST FLAGS (live only). Profiling showed 97 % of a map repaint is drawing the SVG flags through their country clips (about 0.25 ms each, 55 ms for the world). Each flag is rasterised
  // once per zoom tier (1, 2, 4, 8 times its size at zoom 1, drawn at twice that for crisp downscaling) into a canvas, and the map blits that instead: a repaint drops to a few ms, so camera glides and glows hold 30 fps.
  // The tier is always at least the current zoom, so flags are only ever scaled down. The film does not use this (it renders offline from the SVGs).
  const FAST = new Map(), tierOf = (z) => (z <= 1.001 ? 1 : z <= 2 ? 2 : z <= 4 ? 4 : 8);
  const fastFlag = (c, tier) => {
    const key = c.id + '|' + tier; let cv = FAST.get(key); if (cv) return cv;
    const mb = c.bb, w = Math.max(mb[2] - mb[0], 0.5), h = Math.max(mb[3] - mb[1], 0.5), k = Math.min(Math.max(tier * res * 2, 72 / Math.max(w, h)), 1800 / w, 1800 / h);        // never smaller than 72 px on the long side: micro-states are drawn as flag discs 17 px wide
    cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); cv.getContext('2d').drawImage(c._svg, 0, 0, cv.width, cv.height);
    cv.complete = true; cv.naturalWidth = cv.width; FAST.set(key, cv); return cv;
  };
  const withFastFlags = (zoom, fn) => {
    const tier = tierOf(zoom), swapped = [];
    for (const c of M.countries) if (c.flag && c.flag.complete && c.flag.naturalWidth) { c._svg = c.flag; swapped.push(c); c.flag = fastFlag(c, tier); }
    try { fn(); } finally { for (const c of swapped) c.flag = c._svg; }
  };
  LS.paintMap = (g2, cam, states, t) => withFastFlags(cam.z, () => M.draw(g2, cam, states || {}, t || 0));        // v11 item 1: one map repaint with the fast flags, onto any canvas (the frame probe and the tests time it)
  const q2 = (k, v) => (typeof v === 'number' ? Math.round(v * 50) / 50 : v);
  const mapLayer = (cam, states, t) => {
    const key = cam.cx.toFixed(2) + ',' + cam.cy.toFixed(2) + ',' + cam.z.toFixed(3) + '|' + JSON.stringify(states, q2);
    if (!LS._map) { LS._map = document.createElement('canvas'); LS._map.width = canvas.width; LS._map.height = canvas.height; LS._mapKey = null; }
    if (LS._mapKey !== key) { const a0 = performance.now(), mg = LS._map.getContext('2d'); mg.setTransform(1, 0, 0, 1, 0, 0); mg.imageSmoothingQuality = 'high'; withFastFlags(cam.z, () => M.draw(mg, cam, states, t)); LS._mapKey = key; LS.mapPaints = (LS.mapPaints || 0) + 1; LS.mapMs = performance.now() - a0; } else LS.mapMs = 0;   // mapMs: what this frame spent repainting the map (0 when the cached layer was re-used)
    g.drawImage(LS._map, 0, 97, 1180, 833, 0, 97, 1180, 833);
  };

  // ---------- v11 item 1: WARM-UP ----------
  // The first time a fight zoomed in, the page rasterised the SVG flags for the new zoom tier and repainted the map in one frame (100 to 310 ms in a local run: a freeze and a jump). Now every flag is rasterised at every tier (1, 2, 4, 8) and the map layer is painted once per
  // camera tier, with the kinds of country state the show uses (ruin, tint, glow), BEFORE window.__ready. The work is spread over the event loop (a pause every few flags), so the page stays alive while it loads.
  LS.warmStats = { flags: 0, tiers: [1, 2, 4, 8], ms: 0, mapPaints: 0, canvasMB: 0 };
  LS.warm = async (tiers) => {
    if (tiers) LS.warmStats.tiers = tiers;
    const t0 = performance.now(), pause = () => new Promise((r) => setTimeout(r, 0)); let n = 0, px = 0;
    for (const tier of LS.warmStats.tiers) for (const c of M.countries) {
      if (!(c.flag && c.flag.complete && c.flag.naturalWidth)) continue;
      const keep = c._svg; c._svg = c.flag; let cv; try { cv = fastFlag(c, tier); } finally { c._svg = keep; } px += cv.width * cv.height; n++; if (n % 8 === 0) await pause();
    }
    if (!LS._map) { LS._map = document.createElement('canvas'); LS._map.width = canvas.width; LS._map.height = canvas.height; }
    const mg = LS._map.getContext('2d'), list = M.countries.filter((c) => c.un), st = {};
    if (list[0]) st[list[0].id] = { ruin: 1 }; if (list[1]) st[list[1].id] = { tint: [16, 8, 18, 0.78], discA: 0.2 }; if (list[2]) st[list[2].id] = { glow: 0.8, outline: AMB, tint: [...AMB, 0.2] };
    for (const z of LS.warmStats.tiers) { const cam = M.cam(WORLD.cx, WORLD.cy, z); for (const states of [{}, st]) { mg.setTransform(1, 0, 0, 1, 0, 0); mg.imageSmoothingQuality = 'high'; withFastFlags(z, () => M.draw(mg, cam, states, 0)); LS.warmStats.mapPaints++; await pause(); } }
    LS._mapKey = null; mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, LS._map.width, LS._map.height);
    LS.warmStats.flags = n; LS.warmStats.ms = Math.round(performance.now() - t0); LS.warmStats.canvasMB = Math.round(px * 4 / 1048576);
  };

  // ---------- v11 item 25: the REPLAY look ----------
  // A cool blue grade with scan lines over the WHOLE canvas, a frame labelled REPLAY on all four sides, a big REPLAY watermark with a blinking dot, the fight it comes from, and a SLOW-MO tag.
  // No fade-out: the next beat cuts straight back to live colours (with a flash from the view).
  const replayLook = (R, t) => {
    if (!R || R.a <= 0.01) return;
    if (!LS._scan) { const c = document.createElement('canvas'); c.width = 4; c.height = 4; const q = c.getContext('2d'); q.fillStyle = 'rgba(2,10,40,0.34)'; q.fillRect(0, 0, 4, 2); LS._scan = c; }
    const BLUE = 'rgb(86,168,255)', W = 1920, H = 1080;
    g.save(); g.globalAlpha = R.a;
    g.globalCompositeOperation = 'saturation'; g.fillStyle = 'hsl(210,0%,50%)'; g.globalAlpha = 0.5 * R.a; g.fillRect(0, 0, W, H);            // drained of colour
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = R.a; g.fillStyle = 'rgba(30,86,200,0.26)'; g.fillRect(0, 0, W, H);                        // the cool tint
    g.fillStyle = g.createPattern(LS._scan, 'repeat'); g.fillRect(0, 0, W, H);                                                                              // scan lines
    const bandY = (t * 210) % (H + 240) - 120, gr = g.createLinearGradient(0, bandY - 90, 0, bandY + 90); gr.addColorStop(0, 'rgba(160,210,255,0)'); gr.addColorStop(0.5, 'rgba(160,210,255,0.13)'); gr.addColorStop(1, 'rgba(160,210,255,0)'); g.fillStyle = gr; g.fillRect(0, bandY - 90, W, 180);   // a slow bright band rolling down, like tape
    // the frame: four bars, each carrying the word REPLAY over and over
    const FB = 18;       // the frame is 18 px thick: the HUD chips and the vote hint keep their text
    g.fillStyle = 'rgba(22,62,150,0.95)'; g.fillRect(0, 0, W, FB); g.fillRect(0, H - FB, W, FB); g.fillRect(0, FB, FB, H - 2 * FB); g.fillRect(W - FB, FB, FB, H - 2 * FB);
    g.strokeStyle = BLUE; g.lineWidth = 2; g.strokeRect(FB, FB, W - 2 * FB, H - 2 * FB);
    const rep = 'REPLAY   ·   '.repeat(14), o = { size: 22, weight: 900, spacing: 6, fill: 'rgb(214,236,255)' }, drift = (t * 40) % 300;
    g.save(); g.beginPath(); g.rect(0, 0, W, FB); g.clip(); CB.text(g, rep, 14 - drift, 16, o); g.restore();
    g.save(); g.beginPath(); g.rect(0, H - FB, W, FB); g.clip(); CB.text(g, rep, 14 - 300 + drift, H - 2, o); g.restore();
    g.save(); g.beginPath(); g.rect(0, FB, FB, H - 2 * FB); g.clip(); g.translate(15, H - 30 + drift); g.rotate(-Math.PI / 2); CB.text(g, rep, 0, 0, o); g.restore();
    g.save(); g.beginPath(); g.rect(W - FB, FB, FB, H - 2 * FB); g.clip(); g.translate(W - 15, 30 - 300 + drift); g.rotate(Math.PI / 2); CB.text(g, rep, 0, 0, o); g.restore();
    // the watermark and the blinking dot, centred over the map under the banner
    const cx = 540, wmY = 300, on = (t % 1) < 0.62; g.globalAlpha = R.a * 0.62; CB.text(g, 'REPLAY', cx + 34, wmY, { size: 128, weight: 900, spacing: 16, align: 'center', fill: 'rgb(226,242,255)', shadow: 'rgba(20,80,200,0.9)', shadowBlur: 22 });
    g.globalAlpha = R.a; const tw = CB.measure(g, 'REPLAY', { size: 128, weight: 900, spacing: 16 }), dx = cx + 34 - tw / 2 - 52; if (on) { g.beginPath(); g.arc(dx, wmY - 46, 20, 0, TAU); g.fillStyle = 'rgb(255,64,64)'; g.shadowColor = 'rgba(255,50,50,0.9)'; g.shadowBlur = 18; g.fill(); g.shadowBlur = 0; }
    CB.text(g, R.from, cx, wmY + 52, fit(R.from, { size: 34, weight: 800, spacing: 2, align: 'center', fill: 'rgb(236,246,255)' }, 1000));
    if (R.slow > 0.01) { g.globalAlpha = R.a * R.slow; const txt = `SLOW-MO ${R.speed}x`, so = { size: 28, weight: 900, spacing: 3 }, sw = CB.measure(g, txt, so) + 40, sx = 1164 - sw, sy = 722; CB.rr(g, sx, sy, sw, 46, 10); g.fillStyle = 'rgb(255,200,60)'; g.fill(); CB.text(g, txt, sx + sw / 2, sy + 33, { ...so, align: 'center', fill: 'rgb(30,22,10)' }); }
    g.restore();
  };

  // ---------- v12: THE 9:16 PHONE VIEW ----------
  // LS.init({ layout: 'vertical' }) makes the canvas 1080 x 1920 (times res). The same S that the 16:9 view draws is drawn again for a phone held upright (YouTube's Shorts live feed):
  //   y 150 to 280   the hook, TYPE YOUR COUNTRY TO PLAY, and a line that changes every 4 s
  //   y 284 to 360   the countdown to the next thing (left) and the King of the Stream (right)
  //   y 372 to 1305  THE ARENA: the 16:9 right-hand panel (the vote, the boost window, the dice, the result), the very same drawing scaled up 1.12 times: vector, so it stays sharp
  //   y 1315 to 1398 what is being said (banner or caption), or the last two chat lines
  //   y 1408 to 1566 the live Top 5 of the next-fight vote, five big chips
  //   y 1580 to 1700 the King of the Stream with the viewer behind and the gap
  //   y 1722 to 1790 the round, how many are still in, and how many are watching
  // YouTube puts its own buttons over the right edge and its title over the bottom (below about y 1700), so nothing that has to be read goes there. The viewer call-outs ("ADA BOOSTED FRANCE") sit over the top of the arena.
  const VW = 1080, VH = 1920, ARENA = { s: 1.12, y: 372 }; ARENA.x = (VW - 737 * ARENA.s) / 2; ARENA.w = 737 * ARENA.s; ARENA.h = 833 * ARENA.s;
  const HOOKS = ['EVERY MESSAGE ADDS A VOTE', 'TYPE A FIGHTER TO BOOST IT', 'THE DICE DECIDE'];
  const vstate = () => LS._v || (LS._v = { n: new Map(), flashAt: new Map() });
  const vChip = (r, k, x, y, w, h, t) => {
    const st = vstate(), prev = st.n.get(r.id); if (prev != null && r.n > prev) st.flashAt.set(r.id, t); st.n.set(r.id, r.n); const fl = clamp(1 - (t - (st.flashAt.get(r.id) ?? -9)) / 0.6) || 0, top = k === 0;
    g.save(); CB.rr(g, x, y, w, h, 16); g.fillStyle = top ? 'rgba(255,200,66,0.17)' : 'rgba(255,255,255,0.06)'; g.fill();
    if (fl > 0) { CB.rr(g, x, y, w, h, 16); g.fillStyle = `rgba(255,236,170,${0.32 * fl})`; g.fill(); }
    g.lineWidth = top ? 3 : 1.6; g.strokeStyle = top ? CB.rgba(GOLD) : 'rgba(255,255,255,0.2)'; CB.rr(g, x, y, w, h, 16); g.stroke();
    flagBall(r.id, x + 44, y + 44, 30); const pop = 1 + 0.28 * fl; g.save(); g.translate(x + w - 14, y + 56); g.scale(pop, pop); CB.text(g, String(r.n), 0, 0, { size: 52, weight: 900, align: 'right', fill: CB.rgba(top ? GOLD : AMB) }); g.restore();
    let nm = r.name.toUpperCase(), o = fit(nm, { size: 28, weight: 800, spacing: 0.4, fill: '#fff' }, w - 22, 22); if (CB.measure(g, nm, o) > w - 18) { nm = r.id; o = { size: 30, weight: 800, spacing: 1.2, fill: '#fff' }; }
    CB.text(g, nm, x + 12, y + h - 14, o); g.restore();
  };
  const kingBlock = (K, x, y, w, h, t) => {
    if (!K) return; const has = !!K.king, fl = has ? clamp(K.flash) : 0;
    g.save(); if (fl > 0.02) { g.shadowColor = CB.rgba(GOLD, 0.9 * fl); g.shadowBlur = 30 * fl; }
    CB.rr(g, x, y, w, h, 18); g.fillStyle = has ? `rgba(255,200,66,${0.12 + 0.3 * fl})` : 'rgba(255,255,255,0.05)'; g.fill(); g.lineWidth = 2.6 + 2 * fl; g.strokeStyle = has ? CB.rgba(GOLD, 0.65 + 0.35 * fl) : 'rgba(255,255,255,0.18)'; CB.rr(g, x, y, w, h, 18); g.stroke(); g.shadowBlur = 0;
    crown(x + 76, y + h / 2 + 26, 0.5, has ? 1 : 0.35);
    const tx = x + 164, maxW = w - 164 - 200;
    label('KING OF THE STREAM', tx, y + 34, 24, { spacing: 3, fill: CB.rgba(GOLD) });
    if (has) {
      const pts = String(K.king.pts), pw2 = CB.measure(g, pts, { size: 62, weight: 900 }) + 92 + 40; CB.text(g, pts, x + w - 24 - 92, y + 88, { size: 62, weight: 900, align: 'right', fill: CB.rgba(GOLD) }); label('PTS', x + w - 24, y + 88, 26, { align: 'right', spacing: 2 });
      const [nm, no] = clipText(String(K.king.name || 'viewer').toUpperCase(), { size: 46, weight: 900, spacing: 0.6, fill: '#fff' }, w - 164 - pw2); CB.text(g, nm, tx, y + 86, no);
      const c = K.chase && K.chase[0]; if (c) { const line = `${String(c.name).toUpperCase()}  ${c.pts} PTS  ·  ${c.gap > 0 ? c.gap + ' BEHIND' : 'LEVEL'}`, [t2, o2] = clipText(line, { size: 26, weight: 800, spacing: 0.8, fill: 'rgb(214,214,220)' }, w - 164 - pw2); CB.text(g, t2, tx, y + 120, o2); }
      else CB.text(g, 'NOBODY IS CLOSE YET', tx, y + 120, { size: 26, weight: 800, spacing: 0.8, fill: 'rgb(214,214,220)' });
    } else {
      const [t1, o1] = clipText('THE CROWN IS FREE', { size: 46, weight: 900, spacing: 0.6, fill: '#fff' }, w - 164 - 24); CB.text(g, t1, tx, y + 86, o1);
      const hint = K.need > 0 ? `VOTE, BOOST AND CALL: ${K.need} MORE POINT${K.need === 1 ? '' : 'S'} TO CLAIM IT` : 'VOTE, BOOST AND CALL TO CLAIM IT'; const [t3, o3] = clipText(hint, { size: 26, weight: 800, spacing: 0.8, fill: 'rgb(214,214,220)' }, w - 164 - 24); CB.text(g, t3, tx, y + 120, o3);
    }
    g.restore();
  };
  // a part of the 16:9 map area (banner, map card, critical banner, end card) drawn inside the vertical frame: (mx, my) of the 16:9 frame lands on (x, y), scaled by k
  const mapPart = (mx, my, x, y, k, fn) => { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-mx, -my); fn(); g.restore(); };
  const drawVertical = (S) => {
    const t = S.t || 0; LS._t = t; g.setTransform(res, 0, 0, res, 0, 0); const K = S.band && S.band.king || null, X = ARENA;
    // ground
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, 'rgb(30,17,30)'); bg.addColorStop(0.5, 'rgb(20,12,24)'); bg.addColorStop(1, 'rgb(14,9,18)'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    // the corner: live badge and the channel (kept small and high: YouTube's own buttons sit over this part)
    CB.rr(g, 40, 64, 132, 52, 12); g.fillStyle = 'rgb(206,38,44)'; g.fill(); g.beginPath(); g.arc(68, 90, 8, 0, TAU); g.fillStyle = `rgba(255,255,255,${0.65 + 0.35 * Math.sin(t * 4.2)})`; g.fill(); CB.text(g, 'LIVE', 86, 102, { size: 30, weight: 900, spacing: 2, fill: '#fff' });
    label('WORLD ROLL BATTLES', 192, 100, 26, { spacing: 3, fill: 'rgb(226,230,232)' });
    // the hook: the one instruction a stranger needs
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2), hk = 'TYPE YOUR COUNTRY TO PLAY';
    CB.text(g, hk, VW / 2, 218, fit(hk, { size: 66, weight: 900, spacing: 2, align: 'center', fill: CB.rgba(GOLD), shadow: `rgba(255,150,30,${0.35 + 0.3 * pulse})`, shadowBlur: 22 }, 1000, 40));
    const sub = HOOKS[Math.floor(t / 4) % HOOKS.length]; CB.text(g, sub, VW / 2, 262, { size: 30, weight: 800, spacing: 4, align: 'center', fill: 'rgb(170,186,188)' });
    // the countdown (left) and the crown holder (right)
    const c = S.chrome, sy = 284, sh = 76;
    CB.rr(g, 40, sy, 480, sh, 16); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = 'rgba(255,255,255,0.2)'; CB.rr(g, 40, sy, 480, sh, 16); g.stroke();
    const PN = S.panel || {}, Bd = S.band || {}, cd = c && c.label ? c : (['lobby', 'tease', 'ballotChaos', 'ballotRevive'].includes(PN.kind) && PN.left > 0.05 ? { label: 'VOTE CLOSES IN', secs: PN.left } : Bd.closes > 0.05 ? { label: 'VOTE CLOSES IN', secs: Bd.closes } : null);   // v12: the clock is ALWAYS in the top bar while a vote is open, not only in the arena
    if (cd) { label(cd.label, 62, sy + 32, 24, { spacing: 2.6, fill: 'rgb(226,230,232)' }); if (cd.status) CB.text(g, cd.status, 500, sy + 58, fit(cd.status, { size: 40, weight: 900, spacing: 1.5, align: 'right', fill: 'rgb(226,230,232)' }, 230, 26)); else CB.text(g, clock(cd.secs), 500, sy + 60, { size: 54, weight: 900, align: 'right', fill: CB.rgba(cd.secs <= 10 && cd.secs > 0.05 ? CORAL : GOLD) }); }
    else label('THE SHOW IS LIVE', 62, sy + 46, 28, { spacing: 3 });
    kingRow(K, 540, sy, 500, sh, t, { size: 34, crownK: 1.2 });
    // the arena: the right-hand panel of the 16:9 frame, scaled; it brings its own background, header and clock
    g.save(); g.beginPath(); g.rect(X.x, X.y, X.w, X.h); g.clip(); g.translate(X.x, X.y); g.scale(X.s, X.s); g.translate(-1183, -97);
    UI.panelBg(g); g.save(); g.beginPath(); g.rect(1183, 97, 737, 833); g.clip(); const fn = panels[S.panel.kind]; if (fn) fn(S.panel, t); g.restore(); g.restore();
    g.save(); g.lineWidth = 3; g.strokeStyle = 'rgb(74,49,60)'; CB.rr(g, X.x, X.y, X.w, X.h, 6); g.stroke(); g.restore();
    // over the arena: the critical banner, the map card (round title), a flash, the replay tint, the end card
    g.save(); g.beginPath(); g.rect(X.x, X.y, X.w, X.h); g.clip();
    if (S.flash > 0.01) { g.fillStyle = `rgba(255,248,230,${clamp(S.flash)})`; g.fillRect(X.x, X.y, X.w, X.h); }
    mapPart(590, 330, X.x + X.w / 2, X.y + X.h * 0.34, 0.8, () => critBanner(S.crit, t));
    mapPart(590, 513, X.x + X.w / 2, X.y + X.h / 2, 0.75, () => mapCard(S.card));
    if (S.full && S.full.a > 0.01) { g.fillStyle = `rgba(10,6,12,${0.94 * S.full.a})`; g.fillRect(X.x, X.y, X.w, X.h); mapPart(960, 513, VW / 2, X.y + X.h / 2, 0.55, () => { const F = S.full; g.save(); g.globalAlpha = F.a; CB.drawD20(g, 960, 300, 20, 1, { size: 120, pal: [[255, 200, 66], [255, 150, 40], [236, 96, 68]], seed: 9, numA: 1 }); CB.text(g, F.sub.toUpperCase(), 960, 440, { size: 36, weight: 800, spacing: 12, align: 'center', fill: CB.rgba(AMB) }); const o = fit(F.title.toUpperCase(), { size: 118, weight: 900, spacing: 3, align: 'center', fill: 'rgb(255,226,150)' }, 1700, 56); CB.text(g, F.title.toUpperCase(), 960, 580, o); const o2 = fit(F.text.toUpperCase(), { size: 50, weight: 900, spacing: 4, align: 'center', fill: '#fff' }, 1700, 28); CB.text(g, F.text.toUpperCase(), 960, 680, o2); g.restore(); }); }
    if (S.replay && S.replay.a > 0.01) { g.fillStyle = `rgba(30,86,200,${0.28 * S.replay.a})`; g.fillRect(X.x, X.y, X.w, X.h); g.fillStyle = `rgba(2,10,40,${0.18 * S.replay.a})`; for (let yy = X.y; yy < X.y + X.h; yy += 4) g.fillRect(X.x, yy, X.w, 2); CB.rr(g, X.x + 16, X.y + 70, 240, 54, 12); g.fillStyle = `rgba(22,62,150,${0.95 * S.replay.a})`; g.fill(); CB.text(g, 'REPLAY', X.x + 36, X.y + 108, { size: 34, weight: 900, spacing: 6, fill: 'rgb(214,236,255)' }); }
    calloutBox(S.callouts, X.x + 12, X.y + 74, X.w - 24, 0.9);   // below the panel's own header line
    if (S.toasts && S.toasts.length && !(S.callouts && S.callouts.length)) { const it = S.toasts[S.toasts.length - 1], a = clamp(it.a ?? 1); if (a > 0.01) { g.save(); g.globalAlpha = a; const T = String(it.text).toUpperCase(), o = fit(T, { size: 30, weight: 900, spacing: 1, fill: '#fff' }, X.w - 100, 22), w = Math.min(X.w - 24, CB.measure(g, T, o) + 48); CB.rr(g, X.x + 12, X.y + 74, w, 56, 14); g.fillStyle = 'rgba(14,9,18,0.94)'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = CB.rgba(TOAST[it.kind] || GOLD); CB.rr(g, X.x + 12, X.y + 74, w, 56, 14); g.stroke(); CB.text(g, T, X.x + 36, X.y + 111, o); g.restore(); } }
    g.restore();
    // what is being said: the banner, else the caption, else the last two chat lines
    const zy = X.y + X.h + 10;
    if (S.banner && S.banner.a > 0.01) mapPart(16, 108, 40, zy + 8, 1, () => banner(S.banner, 1000));
    else if (S.caption && S.caption.text && S.caption.alpha > 0.01) { g.save(); g.globalAlpha = S.caption.alpha; const hero = S.caption.hero, lines = CB.wrap(g, S.caption.text, 1000, { size: 34, weight: 800 }).slice(0, 2); lines.forEach((ln, i) => CB.text(g, hero ? ln.toUpperCase() : ln, VW / 2, zy + 36 + i * 40 - (lines.length - 1) * 8, { size: 34, weight: 800, align: 'center', fill: hero ? 'rgb(255,200,66)' : 'rgb(248,249,252)' })); g.restore(); }
    else if (S.feed && S.feed.length) feedBox(S.feed.slice(-2), 40, zy + 70, 1000);
    // the Top 5
    const B = S.band, ty = 1408;
    if (B) {
      label(B.card ? B.card.title : B.title || 'NEXT FIGHT VOTE  ·  TOP 5', 40, ty + 26, 26, { spacing: 2.4, fill: 'rgb(236,238,240)' });
      if (B.closes != null && B.closes > 0.05) label(`CLOSES IN ${clock(B.closes)}`, 1040, ty + 26, 26, { align: 'right', spacing: 2, fill: CB.rgba(B.closes <= 10 ? CORAL : GOLD) }); else label(B.hint === '' ? '' : 'VOTE ANY TIME', 1040, ty + 26, 24, { align: 'right', spacing: 2.4 });
      const cw = 190, gap = 10, cx0 = 40, cy = ty + 44, ch = 112;
      if (B.card) { const C = B.card; flagBall(C.a.id, 150, cy + 56, 46); flagBall(C.b.id, 930, cy + 56, 46); CB.text(g, 'VS', VW / 2, cy + 74, { size: 56, weight: 900, spacing: 4, align: 'center', fill: 'rgb(255,214,120)' }); const na = C.a.name.toUpperCase(), nb = C.b.name.toUpperCase(); CB.text(g, na, 212, cy + 70, fit(na, { size: 34, weight: 900, fill: '#fff' }, 270, 24)); CB.text(g, nb, 868, cy + 70, fit(nb, { size: 34, weight: 900, align: 'right', fill: '#fff' }, 270, 24)); }
      else if (B.rows && B.rows.length) B.rows.slice(0, 5).forEach((r, k) => vChip(r, k, cx0 + k * (cw + gap), cy, cw, ch, t));
      else { const e = B.empty || ['TYPE A COUNTRY TO VOTE', 'NO VOTES YET']; CB.text(g, e[0], VW / 2, cy + 54, fit(e[0], { size: 44, weight: 900, spacing: 3, align: 'center', fill: 'rgb(248,249,252)' }, 980, 26)); label(e[1], VW / 2, cy + 94, 26, { align: 'center', spacing: 4 }); }
    }
    kingBlock(K, 40, 1584, 1000, 132, t);
    // the round and the crowd
    const h = S.hud; if (h) { const rc = h.round || { label: 'ACT ' + h.actNo + ' OF 6', name: h.act }, line = `${rc.name.toUpperCase()}${h.fight ? '  ·  FIGHT ' + h.fight : ''}  ·  ${h.still} / ${h.total} STILL IN`; const [t4, o4] = clipText(line, { size: 28, weight: 800, spacing: 1.4, fill: 'rgb(170,186,188)' }, S.goalPill ? 640 : 1000); CB.text(g, t4, 40, 1766, o4); }
    if (S.goalPill) { const txt = S.goalPill.goal ? `${S.goalPill.n} WATCHING  ·  GOAL ${S.goalPill.goal.viewers}` : `${S.goalPill.n} WATCHING`; CB.text(g, txt, 1040, 1766, fit(txt, { size: 28, weight: 900, spacing: 1.4, align: 'right', fill: CB.rgba(ICE) }, 380, 22)); }
    if (S.chatNote && S.chatNote.text) { const o = { size: 26, weight: 900, spacing: 1.6 }, w = CB.measure(g, S.chatNote.text, o) + 60; CB.rr(g, VW / 2 - w / 2, 1796, w, 44, 22); g.fillStyle = 'rgba(14,9,18,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = CB.rgba(GOLD); CB.rr(g, VW / 2 - w / 2, 1796, w, 44, 22); g.stroke(); CB.text(g, S.chatNote.text, VW / 2 - w / 2 + 30, 1827, { ...o, fill: '#fff' }); }
    grainV();
  };
  const grainV = () => { /* the 16:9 view lays a faint film grain over the frame; the phone view stays clean (it is encoded smaller) */ };

  // ---------- one frame ----------
  const drawWide = (S) => {
    const t = S.t || 0; LS._t = t; g.setTransform(res, 0, 0, res, 0, 0); UI.frameBg(g);
    const cam = camOf(S), states = mapStates(S); mapLayer(cam, states, t);
    g.save(); g.beginPath(); g.rect(0, 97, 1180, 833); g.clip(); rings(S, cam); banner(S.banner); mapCard(S.card); goalPill(S.goalPill); supportIcon(S.support); chatNote(S.chatNote, S.t || 0); feedBox(S.feed); toastsBox(S.toasts); calloutBox(S.callouts, 22, S.banner && S.banner.a > 0.01 ? 176 : 112); band(S.band, t); critBanner(S.crit, t); g.restore();
    UI.panelBg(g); g.save(); g.beginPath(); g.rect(1183, 97, 737, 833); g.clip(); const fn = panels[S.panel.kind]; if (fn) fn(S.panel, t); g.restore();
    if (S.confetti && S.confetti.a > 0) { const cc = BYID[S.confetti.ids[0]], pal = [...(cc ? cc.col.dom.map((x) => x.slice(0, 3)) : []), [255, 214, 90], [255, 255, 255], [255, 120, 90]]; for (let i = 0; i < 110; i++) { const sp = 0.55 + CB.hash(i + 7) * 0.9, x = CB.hash(i) * 1920 + 40 * Math.sin(S.confetti.p * 2 + i), y = ((S.confetti.p * 240 * sp + CB.hash(i + 99) * 1200) % 1200) - 60; g.save(); g.globalAlpha = S.confetti.a; g.translate(x, y); g.rotate(S.confetti.p * (2 + CB.hash(i + 3) * 4) + i); g.fillStyle = CB.rgba(pal[i % pal.length], 0.92); g.fillRect(-7, -3.5, 14, 7); g.restore(); } }
    if (S.flash > 0.01) { g.save(); g.fillStyle = `rgba(255,248,230,${clamp(S.flash)})`; g.fillRect(0, 97, 1920, 833); g.restore(); }
    fullCard(S.full, t);
    UI.borders(g); hud(S.hud, t); UI.captionBg(g); caption(S.caption); chrome(S.chrome); strip(S.strip, t, S.chrome ? S.chrome.sub : 0, S.stripKeys || undefined, S.replay ? -10 : 0);
    replayLook(S.replay, t);
    grain();
  };
  LS.draw = (S) => (LS.layout === 'vertical' ? drawVertical(S) : drawWide(S));        // v12: one entry point, either layout
  LS.drawVertical = drawVertical; LS.drawWide = drawWide;
  window.drawLive = LS.draw;
})();
