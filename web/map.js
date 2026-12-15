// The world map: Natural Earth 1 projection, each country's flag stretched over its largest landmass and clipped to its shape,
// outlying islands in the flag's average colour, micro-states as flag discs, glows / ruins, reticle, bomb marker and throw line.
// Base coordinates = "panel pixels at zoom 1" (origin top-left of the map panel, 1180 x 833); the camera maps base -> screen.
(function () {
  const CB = window.CB, TAU = Math.PI * 2;
  const PANEL = { x: 0, y: 97, w: 1180, h: 833 };     // where the map lives on the 1920x1080 frame
  const ne1 = (lam, phi) => { const p2 = phi * phi, p4 = p2 * p2; return [lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; };
  const M = (CB.Map = { PANEL, countries: [], byId: {}, ready: false });

  M.init = (world, flags, colors) => {
    const pr = world.projection, D = Math.PI / 180;
    M.proj = (lon, lat) => { const [x, y] = ne1(lon * D, lat * D); return [pr.tx + pr.scale * x, pr.ty - pr.scale * y]; };
    M.countries = world.countries.map((c, idx) => {
      const mainPath = new Path2D(), otherPath = new Path2D(), allPath = new Path2D();
      c.polys.forEach((p, pi) => {
        const target = pi === c.main ? mainPath : otherPath;
        for (const ring of p.rings) { ring.forEach(([lo, la], k) => { const [x, y] = M.proj(lo, la); (k ? target.lineTo(x, y) : target.moveTo(x, y)); (k ? allPath.lineTo(x, y) : allPath.moveTo(x, y)); }); target.closePath(); allPath.closePath(); }
      });
      const xs = [], ys = []; for (const [lo, la] of c.polys[c.main].rings[0]) { const [x, y] = M.proj(lo, la); xs.push(x); ys.push(y); }
      const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      let allx0 = 1e9, ally0 = 1e9, allx1 = -1e9, ally1 = -1e9; for (const p of c.polys) for (const [lo, la] of p.rings[0]) { const [x, y] = M.proj(lo, la); allx0 = Math.min(allx0, x); ally0 = Math.min(ally0, y); allx1 = Math.max(allx1, x); ally1 = Math.max(ally1, y); }
      const a = c.anchor || M.proj(c.c[0], c.c[1]);
      const o = { id: c.id, name: c.name, un: c.un, idx, mainPath, otherPath, allPath, bb, allbb: [allx0, ally0, allx1, ally1], anchor: a, flag: flags[c.iso2] || null, col: colors[c.id] || { avg: [120, 120, 120], dom: [] }, hasOthers: c.polys.length > 1, c };
      M.byId[c.id] = o; return o;
    });
    M.ready = true;
  };

  // camera: {cx, cy, z} in base coords; returns helpers
  M.cam = (cx, cy, z) => ({ cx, cy, z, sx: (x) => 590 + (x - cx) * z, sy: (y) => 513.5 + (y - cy) * z, pt: (id) => { const c = M.byId[id]; return [590 + (c.anchor[0] - cx) * z, 513.5 + (c.anchor[1] - cy) * z]; }, pl: (lon, lat) => { const [x, y] = M.proj(lon, lat); return [590 + (x - cx) * z, 513.5 + (y - cy) * z]; } });
  M.defaultCam = () => M.cam(590, 416.5, 1);
  // a camera that frames a set of countries (by id) with margin; z capped so micro-states do not blow up
  M.frame = (ids, pad = 1.5, zmax = 8) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const id of ids) { const c = M.byId[id]; const b = c.bb; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); } const w = Math.max(x1 - x0, 24), h = Math.max(y1 - y0, 24); return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z: Math.min(zmax, Math.min(PANEL.w / (w * pad), PANEL.h / (h * pad))) }; };

  M.background = (g) => {
    g.fillStyle = 'rgb(25,15,23)'; g.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    const gr = g.createRadialGradient(600, 700, 0, 600, 700, 760); gr.addColorStop(0, 'rgba(39,22,32,1)'); gr.addColorStop(1, 'rgba(25,15,23,1)'); g.fillStyle = gr; g.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = PANEL.y + 20; y < PANEL.y + PANEL.h; y += 40) for (let x = 20; x < PANEL.w; x += 40) g.fillRect(x - 1, y - 1, 2, 2);
  };

  const UNCLAIMED = [47, 36, 47];
  // states: { ID: { glow 0..1, tint [r,g,b,a], ruin 0..1, outline [r,g,b], pulse } }
  M.draw = (g, cam, states = {}, t = 0) => {
    g.save(); g.beginPath(); g.rect(PANEL.x, PANEL.y, PANEL.w, PANEL.h); g.clip();
    M.background(g);
    const z = cam.z, hair = 1.3 / z, ox = 590 - cam.cx * z, oy = 513.5 - cam.cy * z, discs = [], hot = [];
    for (const c of M.countries) {
      const b = c.allbb, sx0 = ox + b[0] * z, sx1 = ox + b[2] * z, sy0 = oy + b[1] * z, sy1 = oy + b[3] * z;
      if (sx1 < -40 || sx0 > PANEL.w + 40 || sy1 < PANEL.y - 40 || sy0 > PANEL.y + PANEL.h + 40) continue;
      const st = states[c.id] || {}, mb = c.bb;
      g.save(); g.setTransform(z, 0, 0, z, ox, oy);
      if (!c.un) { g.fillStyle = CB.rgba(UNCLAIMED); g.fill(c.allPath); }
      else if (st.ruin) {
        g.fillStyle = CB.rgba(CB.mix([60, 56, 66], [40, 36, 46], 0)); g.fill(c.allPath);
      } else {
        if (c.flag && c.flag.complete && c.flag.naturalWidth) { g.save(); g.clip(c.mainPath); g.drawImage(c.flag, mb[0], mb[1], Math.max(mb[2] - mb[0], 0.5), Math.max(mb[3] - mb[1], 0.5)); g.restore(); }
        else { g.fillStyle = CB.rgba(c.col.avg); g.fill(c.mainPath); }
        if (c.hasOthers) { g.fillStyle = CB.rgba(c.col.avg); g.fill(c.otherPath); }
      }
      g.lineWidth = hair; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,10,20,0.9)'; g.stroke(c.allPath);
      if (st.ruin) { g.save(); g.clip(c.allPath); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(255,255,255,0.07)'; const x0 = Math.max(0, Math.floor(sx0 / 7) * 7), y0 = Math.max(PANEL.y, Math.floor(sy0 / 7) * 7); for (let y = y0; y < Math.min(sy1, PANEL.y + PANEL.h); y += 7) for (let x = x0; x < Math.min(sx1, PANEL.w); x += 7) if (CB.hash2(x, y) > 0.55) g.fillRect(x, y, 2.5, 2.5); g.restore(); }
      g.restore();
      if (st.glow || st.tint || st.outline || st.pale) hot.push([c, st]);
      // micro-state disc: when the whole country is too small to read, draw it as a flag circle
      if (c.un && !st.ruin && Math.max((mb[2] - mb[0]) * z, (mb[3] - mb[1]) * z) < 11) discs.push(c);
    }
    for (const [c, st] of hot) {
      g.save(); g.setTransform(z, 0, 0, z, ox, oy);
      if (st.tint) { g.save(); g.clip(c.allPath); g.fillStyle = CB.rgba(st.tint, st.tint[3] ?? 0.35); g.fill(c.allPath); g.restore(); }
      if (st.pale) { g.lineWidth = 1.8 / z; g.strokeStyle = 'rgba(255,236,230,0.7)'; g.lineJoin = 'round'; g.stroke(c.allPath); }
      const gl = st.glow || 0, oc = st.outline || [255, 128, 60];
      if (gl > 0) { g.shadowColor = CB.rgba(oc, 0.9 * gl); g.shadowBlur = 22 * gl; g.lineWidth = 2.4 / z; g.strokeStyle = CB.rgba(oc, 0.95); g.lineJoin = 'round'; g.stroke(c.allPath); g.shadowBlur = 0; g.lineWidth = 1.4 / z; g.stroke(c.allPath); }
      g.restore();
    }
    for (const c of discs) { const x = ox + c.anchor[0] * z, y = oy + c.anchor[1] * z; if (x < -12 || x > PANEL.w + 12 || y < PANEL.y - 12 || y > PANEL.y + PANEL.h + 12) continue; const da = (states[c.id] || {}).discA; if (da != null) { g.save(); g.globalAlpha = da; CB.Map.disc(g, c, x, y, 8.5); g.restore(); } else CB.Map.disc(g, c, x, y, 8.5); }
    g.restore();
  };
  M.disc = (g, c, x, y, r) => {
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(0, 0, r - 1.7, 0, TAU); g.clip();
    if (c.flag && c.flag.complete && c.flag.naturalWidth) g.drawImage(c.flag, -r * 1.35, -r, r * 2.7, r * 2); else { g.fillStyle = CB.rgba(c.col.avg); g.fillRect(-r, -r, r * 2, r * 2); }
    g.restore();
  };

  // ---- overlays in screen space ----
  // reticle: big cream sweep (new bomb) or small coral lock-on (throw target)
  M.reticle = (g, x, y, r, o = {}) => {
    const col = o.color || [255, 104, 84], a = o.alpha ?? 1; g.save(); g.globalAlpha = a; g.strokeStyle = CB.rgba(col); g.lineWidth = o.w || 3; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    const t0 = r * 0.73, t1 = r * 1.22;   // measured on the original: ring r 20.5, ticks 15 to 25 for (let i = 0; i < 4; i++) { const a2 = i * Math.PI / 2 + (o.rot || 0); g.beginPath(); g.moveTo(x + Math.cos(a2) * t0, y + Math.sin(a2) * t0); g.lineTo(x + Math.cos(a2) * t1, y + Math.sin(a2) * t1); g.stroke(); }
    g.restore();
  };
  M.throwLine = (g, x0, y0, x1, y1, p, o = {}) => {
    const col = o.color || [255, 104, 84], a = o.alpha ?? 1; if (p <= 0) return;
    g.save(); g.globalAlpha = a; g.strokeStyle = CB.rgba(col); g.lineWidth = o.w || 4; g.lineCap = 'round'; g.setLineDash([17, 6]); g.lineDashOffset = -(o.t || 0) * 50;   // original: 23 px pitch, dashes drift toward the target at about 50 px/s
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p); g.stroke(); g.restore();
  };
})();
