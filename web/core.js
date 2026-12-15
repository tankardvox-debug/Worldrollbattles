// Shared helpers for the canvas renderers (classic script, everything hangs off window.CB).
(function () {
  const CB = (window.CB = window.CB || {});
  CB.clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  CB.lerp = (a, b, t) => a + (b - a) * t;
  CB.smooth = (t) => { t = CB.clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };      // smootherstep
  CB.outCubic = (t) => 1 - Math.pow(1 - CB.clamp(t), 3);
  CB.inCubic = (t) => Math.pow(CB.clamp(t), 3);
  CB.outBack = (t, s = 1.7) => { t = CB.clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
  CB.range = (t, a, b) => CB.clamp((t - a) / (b - a));
  // deterministic noise: frame-pure, never Math.random
  CB.hash = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  CB.hash2 = (a, b) => CB.hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663));
  CB.rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  CB.mix = (a, b, t) => [CB.lerp(a[0], b[0], t), CB.lerp(a[1], b[1], t), CB.lerp(a[2], b[2], t)];
  CB.shade = (c, k) => (k >= 1 ? CB.mix(c, [255, 255, 255], k - 1) : [c[0] * k, c[1] * k, c[2] * k]);
  CB.lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  CB.sat = (c, k) => { const l = CB.lum(c); return [l + (c[0] - l) * k, l + (c[1] - l) * k, l + (c[2] - l) * k]; };
  CB.rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  CB.FONT = 'Inter, "Inter Display", system-ui, sans-serif';
  // text with letter spacing (Chromium supports ctx.letterSpacing); align honours the spacing so tracked text stays centred
  CB.text = (g, s, x, y, o = {}) => {
    g.save(); g.font = `${o.weight || 700} ${o.size || 24}px ${CB.FONT}`; g.textBaseline = o.base || 'alphabetic'; g.textAlign = o.align || 'left';
    const sp = o.spacing || 0; g.letterSpacing = sp + 'px';
    let dx = 0; if (sp && (o.align === 'center')) dx = sp / 2; if (sp && o.align === 'right') dx = sp;
    if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.strokeW || 4; g.strokeStyle = o.stroke; g.strokeText(s, x + dx, y); }
    if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.shadowBlur || 12; }
    g.fillStyle = o.fill || '#fff'; g.fillText(s, x + dx, y); g.restore();
  };
  CB.measure = (g, s, o = {}) => { g.save(); g.font = `${o.weight || 700} ${o.size || 24}px ${CB.FONT}`; g.letterSpacing = (o.spacing || 0) + 'px'; const w = g.measureText(s).width; g.restore(); return w; };
  // greedy word wrap
  CB.wrap = (g, s, maxW, o = {}) => { const words = s.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (CB.measure(g, t, o) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; };
})();
