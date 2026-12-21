// EMOTE: flat, outlined emotion effects for the balls (v2 of the Cuban Missile Crisis film). Wraps CB.drawBall.
// The ball keeps its own face (no mouths, no hands, the same 27 faces); the extra expression comes from how the BODY moves and from small flat marks in the same style as the ball itself
// (a thick black outline, flat fills, no shading): anger marks and steam, shock bursts, sweat, tears, a soul wisp, sparks, stink lines. Everything is a pure function of CB.emote.t, so any frame can be drawn on its own.
(function () {
  const CB = window.CB, TAU = Math.PI * 2, orig = CB.drawBall;
  const E = CB.emote = { t: 0, on: true, minR: 26 };
  const BLUE = 'rgb(122,206,255)', INK = '#06080c';
  const fr = (x) => x - Math.floor(x), cl = (x) => Math.max(0, Math.min(1, x));
  const hs = (s) => { let h = 2166136261; for (const ch of String(s || 'x')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };

  // ---- flat marks (all outlined in ink) ----
  const drop = (g, x, y, s, a = 1, rot = 0) => {   // a teardrop, point up
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, -s * 1.0); g.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.85, s * 0.9, 0, s * 0.9); g.bezierCurveTo(-s * 0.85, s * 0.9, -s * 0.9, -s * 0.1, 0, -s * 1.0); g.closePath();
    g.lineWidth = s * 0.34; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = BLUE; g.fill(); g.restore();
  };
  const puff = (g, x, y, r, a) => { g.save(); g.globalAlpha *= a; g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = Math.max(2, r * 0.3); g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.restore(); };
  const star4 = (g, x, y, r, rot, fill) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath();
    g.lineWidth = r * 0.34; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = fill; g.fill(); g.restore();
  };
  const angerMark = (g, x, y, r, p) => {   // four red curved strokes round an empty cross, pulsing
    g.save(); g.translate(x, y); g.scale(p, p); g.lineCap = 'round';
    for (const pass of [0, 1]) for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const c = r * 0.62, a0 = sx > 0 ? (sy > 0 ? Math.PI : Math.PI * 1.5) : (sy > 0 ? Math.PI * 0.5 : 0);
      g.beginPath(); g.arc(sx * c, sy * c, r * 0.58, a0, a0 + Math.PI / 2); g.lineWidth = pass ? r * 0.27 : r * 0.46; g.strokeStyle = pass ? 'rgb(232,40,40)' : INK; g.stroke();
    }
    g.restore();
  };
  const wavy = (g, x, y0, len, amp, ph, w, col, a) => {   // a wavy line rising from (x, y0), outlined
    for (const pass of [0, 1]) { g.save(); g.globalAlpha *= a; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 14; i++) { const k = i / 14; g.lineTo(x + Math.sin(k * 5.2 + ph) * amp * (0.4 + k), y0 - k * len); } g.lineWidth = pass ? w : w * 1.7; g.strokeStyle = pass ? col : INK; g.stroke(); g.restore(); }
  };
  const burstLines = (g, R, n, a0, a1, t, ph, I) => {
    g.save(); g.lineCap = 'round';
    for (const pass of [0, 1]) for (let i = 0; i < n; i++) {
      const a = n === 1 ? (a0 + a1) / 2 : a0 + (a1 - a0) * i / (n - 1), wob = 0.5 + 0.5 * Math.sin(t * 15 + i * 1.9 + ph), r0 = R * (1.12 + 0.02 * wob), r1 = R * (1.30 + 0.16 * wob * I + 0.06 * I);
      g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineWidth = pass ? R * 0.045 : R * 0.1; g.strokeStyle = pass ? '#fff' : INK; g.stroke();
    }
    g.restore();
  };
  const ghost = (g, x, y, s, a) => {   // a soul wisp: a dome that tails off into a wavy point (no face)
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.beginPath(); g.moveTo(-s, 0); g.bezierCurveTo(-s, -s * 1.5, s, -s * 1.5, s, 0); g.bezierCurveTo(s * 0.9, s * 0.8, s * 0.5, s * 0.9, s * 0.45, s * 1.5); g.bezierCurveTo(s * 0.2, s * 1.2, -s * 0.2, s * 1.9, -s * 0.45, s * 1.3); g.bezierCurveTo(-s * 0.7, s * 0.9, -s * 0.95, s * 0.8, -s, 0); g.closePath();
    g.lineWidth = s * 0.26; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.restore();
  };

  // ---- the kinds: body(t, ph, I, R) -> {dx, dy, rot, tint}; pre / post draw in the ball's own frame (origin at its centre, never rotated) ----
  const K = {
    rage: {
      body: (t, ph, I, R) => ({ dx: (Math.sin(t * 53 + ph) + Math.sin(t * 31.7 + 2)) * 0.5 * R * 0.014 * I, dy: Math.sin(t * 47 + 1) * R * 0.008 * I, tint: [236, 52, 40, (0.2 + 0.14 * (0.5 + 0.5 * Math.sin(t * 5.5 + ph))) * (0.55 + 0.45 * I)] }),
      post: (g, R, t, ph, I) => {
        angerMark(g, R * 0.82, -R * 1.0, R * 0.44 * (0.95 + 0.12 * Math.sin(t * 9 + ph)), 1);
        if (I >= 0.8) for (let k = 0; k < 3; k++) { const p = fr(t * 1.15 + k / 3 + ph * 0.1); puff(g, (k - 1) * R * 0.52 + Math.sin(p * 7 + k) * R * 0.05, -R * 1.0 - p * R * 0.62, R * (0.07 + 0.1 * p), 1 - p * p); }
      },
    },
    shock: {
      body: (t, ph, I, R) => ({ dx: Math.sin(t * 70 + ph) * R * 0.008 * I, dy: -R * 0.06 * I * Math.pow(Math.max(0, Math.sin(t * 3.4 + ph)), 3) }),
      pre: (g, R, t, ph, I) => { if (I > 0.8) burstLines(g, R, 13, -Math.PI * 1.04, Math.PI * 0.04, t, ph, I); else burstLines(g, R, 7, -Math.PI * 0.85, -Math.PI * 0.15, t, ph, I); },
      post: (g, R, t, ph, I) => { for (let k = 0; k < (I > 0.8 ? 2 : 1); k++) { const s = k ? 1 : -1, p = fr(t * 1.5 + k * 0.5 + ph * 0.1); drop(g, s * (0.78 + 0.55 * p) * R, (-0.52 - 1.0 * p + 1.5 * p * p) * R, R * 0.12, 1 - Math.pow(p, 3)); } },
    },
    dread: {
      body: (t, ph, I, R) => ({ dx: Math.sin(t * 41 + ph) * R * 0.01 * I, rot: Math.sin(t * 29 + ph) * 0.016 * I, tint: [84, 124, 228, 0.09 + 0.07 * I] }),
      post: (g, R, t, ph, I) => {
        g.save(); g.lineCap = 'round'; for (const pass of [0, 1]) for (let i = 0; i < 5; i++) { const x = (i - 2) * R * 0.1, len = R * (0.14 + 0.1 * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7 + ph)) + 0.06 * (i % 2)) * (0.8 + 0.4 * I); g.beginPath(); g.moveTo(x, -R * 0.84); g.lineTo(x, -R * 0.84 + len); g.lineWidth = pass ? R * 0.034 : R * 0.07; g.strokeStyle = pass ? 'rgb(72,84,150)' : INK; g.stroke(); } g.restore();
        for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, p = fr(t * 0.85 + k * 0.5 + ph * 0.1); drop(g, s * (0.98 + 0.05 * Math.sin(p * 9)) * R, (-0.55 + 1.15 * p) * R, R * 0.1, Math.min(1, p * 6) * (1 - Math.pow(p, 4))); }
      },
    },
    cry: {
      body: (t, ph, I, R) => ({ dx: 0, dy: R * 0.015 + Math.abs(Math.sin(t * 3.3 + ph)) * R * 0.026 * I, rot: Math.sin(t * 1.1 + ph) * 0.03, tint: [96, 120, 176, 0.07] }),
      post: (g, R, t, ph, I, o) => {
        const gx = (o.gx || 0) * 0.1 * R;
        for (const s of [-1, 1]) {
          const x0 = s * 0.355 * R + gx, y0 = 0.1 * R, yEnd = I > 0.8 ? 0.78 * R : I > 0.6 ? 0.5 * R : 0.34 * R, w = R * 0.085 * (0.92 + 0.08 * Math.sin(t * 7 + s)), wob = (k) => Math.sin(k * 6 + t * 5 + s) * R * 0.012;
          if (I > 0.55) for (const pass of [0, 1]) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 12; i++) { const k = i / 12; g.lineTo(x0 + wob(k) + s * k * R * 0.05, y0 + (yEnd - y0) * k); } g.lineWidth = pass ? w : w + R * 0.05; g.strokeStyle = pass ? BLUE : INK; g.stroke(); g.restore(); }
          for (let k = 0; k < (I > 0.8 ? 2 : 1); k++) { const p = fr(t * 1.25 + k * 0.5 + (s > 0 ? 0.23 : 0) + ph * 0.1), yy = I > 0.55 ? yEnd + R * 0.04 + p * R * 0.8 : y0 + (yEnd - y0) * p; drop(g, x0 + s * (I > 0.55 ? 0.05 * R + p * R * 0.12 : p * R * 0.03), yy, R * 0.085, I > 0.55 ? 1 - p * p : Math.min(1, p * 5) * (1 - Math.pow(p, 5))); }
        }
      },
    },
    dead: {
      body: () => ({ rot: 0.2, tint: [150, 150, 162, 0.38] }),
      post: (g, R, t, ph) => { const p = fr(t * 0.5 + ph * 0.1); ghost(g, R * 0.3 + Math.sin(p * 7) * R * 0.12, -R * 1.05 - p * R * 1.1, R * 0.28 * (1 - 0.25 * p), (1 - p * p * p) * Math.min(1, p * 8)); },
    },
    laugh: {
      body: (t, ph, I, R) => ({ dy: -Math.abs(Math.sin(t * 8 + ph)) * R * 0.07, rot: Math.sin(t * 8 + ph) * 0.07 }),
      post: (g, R, t, ph) => { for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, p = fr(t * 2.1 + k * 0.5 + ph * 0.1); drop(g, s * (0.5 + 0.62 * p) * R, (-0.02 - 0.5 * p + 1.0 * p * p) * R, R * 0.095, 1 - Math.pow(p, 3), s * 0.5); } },
    },
    mad: {
      body: (t, ph, I, R) => ({ dx: Math.sin(t * 23 + ph) * R * 0.012, dy: Math.cos(t * 19 + ph) * R * 0.012, rot: Math.sin(t * 6.5 + ph) * 0.11 }),
      post: (g, R, t, ph) => { for (let i = 0; i < 4; i++) { const a = t * 3.2 + i * TAU / 4 + ph, s = 0.75 + 0.25 * Math.sin(t * 9 + i * 2); star4(g, Math.cos(a) * R * 1.3, Math.sin(a) * R * 1.12, R * 0.12 * s, a * 2, 'rgb(255,224,90)'); } },
    },
    disgust: {
      body: (t, ph, I, R) => ({ rot: Math.sin(t * 2.2 + ph) * 0.03, tint: [130, 192, 72, 0.2 + 0.05 * Math.sin(t * 3 + ph)] }),
      post: (g, R, t, ph) => { for (let k = 0; k < 3; k++) wavy(g, (k - 1) * R * 0.36, -R * 0.98, R * (0.5 + 0.12 * Math.sin(t * 2 + k)), R * 0.07, t * 3 + k * 1.6, R * 0.05, 'rgb(150,205,80)', 0.65 + 0.35 * Math.sin(t * 2.4 + k * 2)); },
    },
    joy: {
      body: (t, ph, I, R) => ({ dy: -Math.abs(Math.sin(t * 5 + ph)) * R * 0.035 * I }),
      post: (g, R, t, ph, I) => { for (let i = 0; i < (I > 0.8 ? 2 : 1); i++) { const s = i ? 1 : -1, k = 0.55 + 0.45 * Math.sin(t * 6 + i * 2.4 + ph); star4(g, s * R * 0.86, -R * 0.66, R * 0.14 * k, 0, 'rgb(255,244,170)'); } },
    },
  };
  const FX = { snapping: ['rage', 1], pissed: ['rage', 0.85], angry: ['rage', 0.55], shocked: ['shock', 1], takenaback: ['shock', 0.55], ohno: ['dread', 1], worried: ['dread', 0.6], extrasad: ['cry', 1], sadconf: ['cry', 0.65], coolersad: ['cry', 0.5], dead: ['dead', 1], laughing: ['laugh', 1], insane: ['mad', 1], disgusted: ['disgust', 1], grin: ['joy', 1], happy: ['joy', 0.5] };
  E.kindOf = (face) => (FX[face] ? FX[face][0] : null);

  CB.drawBall = (g, x, y, R, flag, o = {}) => {
    const f = E.on && R >= E.minR ? FX[o.face] : null;
    if (!f) return orig(g, x, y, R, flag, o);
    const k = K[f[0]], I = f[1], t = E.t, ph = hs(o.id) * 9, b = k.body ? k.body(t, ph, I, R) : {};
    const o2 = { ...o, rot: (o.rot || 0) + (b.rot || 0) }; if (b.tint && !o.tint) o2.tint = b.tint;
    const cx = x + (b.dx || 0), cy = y + (b.dy || 0);
    if (k.pre) { g.save(); g.translate(cx, cy); k.pre(g, R, t, ph, I, o); g.restore(); }
    orig(g, cx, cy, R, flag, o2);
    if (k.post) { g.save(); g.translate(cx, cy); k.post(g, R, t, ph, I, o); g.restore(); }
  };
})();
