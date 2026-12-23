// Countryballs: polandball art (flat flag disc, thick black ring, thin white sticker ring, NEVER a mouth; the one exception is Nepal's own design, its teeth, see CB.designs), the face set from the
// user's expression sheet (banned: eye-swirl, offset one-big-one-small eyes, "guten tag", "panicking", "Asian eyes"),
// the bomb sprite and the flag-coloured 3D d20.  Everything is a pure function of its arguments (no hidden state).
(function () {
  const CB = window.CB, TAU = Math.PI * 2;

  // ---------- eyes ----------  unit u = half-width of an eye (0.34 R); coordinates are for the LEFT eye (y down); the right eye is mirrored.
  const smoothPath = (g, pts, closed = true, k = 0.5) => {
    const n = pts.length; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const a = closed || i > 0 ? p0 : p1, d = closed || i < n - 2 ? p3 : p2;
      g.bezierCurveTo(p1[0] + (p2[0] - a[0]) * k / 3 * 1.0, p1[1] + (p2[1] - a[1]) * k / 3 * 1.0, p2[0] - (d[0] - p1[0]) * k / 3, p2[1] - (d[1] - p1[1]) * k / 3, p2[0], p2[1]);
    }
    if (closed) g.closePath();
  };
  const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const circ = (g, x, y, rx, ry = rx, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
  // each face: draw(g, side) where side = +1 for the right eye, -1 for the left (the left eye is drawn with x mirrored by the caller)
  // shapes are authored for the LEFT eye in a box roughly x:-1..1, y:-1..1
  const F = {};
  const wh = (g, lw = 0.17) => { g.fillStyle = '#fff'; g.fill(); g.lineWidth = lw; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.stroke(); };
  F.angry      = (g) => { poly(g, [[-1, -0.56], [1, -0.2], [1, 0.56], [-1, 0.56]]); wh(g, 0.15); };                       // slanted flat top, drops toward the centre
  F.passiveangry = (g) => { g.beginPath(); g.moveTo(-1, -0.42); g.lineTo(1, -0.02); g.quadraticCurveTo(1.0, 0.82, 0.05, 0.82); g.quadraticCurveTo(-1.0, 0.82, -1, -0.42); g.closePath(); wh(g); };   // flat slanted lid, round bowl below
  F.holdback   = (g) => { poly(g, [[-1, -0.1], [1, 0.12], [1, 0.34], [-1, 0.2]]); wh(g, 0.15); };
  F.snapping   = (g) => { poly(g, [[-1, -0.55], [1, -0.2], [1, 0.8], [-1, 0.65]]); wh(g); };
  F.pissed     = (g) => { poly(g, [[-1, -0.85], [1, -0.3], [1, 0.95], [-1, 0.75]]); wh(g); };
  F.neutral    = (g) => { circ(g, 0, 0, 0.78, 0.82); wh(g, 0.15); };
  F.takenaback = (g) => { circ(g, 0, 0, 0.48); wh(g, 0.15); };
  F.shocked    = (g) => { circ(g, 0, 0, 0.26); wh(g, 0.17); };
  F.ohno       = (g) => { circ(g, 0, 0.05, 0.24, 0.28); wh(g, 0.15); g.beginPath(); g.moveTo(-0.55, -0.35); g.quadraticCurveTo(-0.5, -0.6, -0.15, -0.55); g.lineWidth = 0.08; g.strokeStyle = '#000'; g.stroke(); };
  F.worried    = (g) => { g.beginPath(); g.moveTo(-0.95, -0.02); g.lineTo(0.95, -0.55); g.quadraticCurveTo(1.05, 0.45, 0.2, 0.82); g.quadraticCurveTo(-0.75, 0.98, -0.95, 0.22); g.closePath(); wh(g); };
  F.coolersad  = (g) => { poly(g, [[-0.8, -0.2], [0.35, -0.85], [0.95, 0.0], [0.7, 0.85], [-0.75, 0.7]]); wh(g); };
  F.disgusted  = (g) => { poly(g, [[-1, 0.05], [0.4, -0.3], [1, -0.05], [1, 0.3], [-0.9, 0.4]]); wh(g, 0.14); };
  F.extrasad   = (g) => { poly(g, [[-1, 0.1], [0.9, -0.35], [1, -0.1], [-0.9, 0.35]]); wh(g, 0.14); g.beginPath(); g.moveTo(-0.9, 0.5); g.lineTo(0.8, 0.0); g.lineWidth = 0.05; g.strokeStyle = '#000'; g.stroke(); };
  F.sadconf    = (g) => { poly(g, [[-1, 0.0], [1, -0.25], [1, 0.45], [-0.95, 0.35]]); wh(g); };
  F.mildhappy  = (g) => { circ(g, 0, 0, 0.85, 0.72, -0.15); wh(g, 0.15); };
  F.prettyhappy = (g) => { circ(g, 0, 0.05, 0.85, 0.52, -0.1); wh(g, 0.15); };
  F.happy      = (g) => { smoothPath(g, [[-0.95, 0.35], [-0.7, -0.35], [0.3, -0.5], [0.95, 0.1], [0.4, 0.5], [-0.4, 0.55]], true, 0.7); wh(g, 0.15); };
  F.grin       = (g) => { g.beginPath(); g.moveTo(-1.0, 0.5); g.bezierCurveTo(-1.0, -0.55, 0.95, -0.7, 1.0, 0.5); g.lineTo(0.55, 0.5); g.bezierCurveTo(0.55, -0.05, -0.5, -0.1, -0.55, 0.5); g.closePath(); wh(g, 0.13); };
  F.closed     = (g) => { g.beginPath(); g.moveTo(-1.0, -0.2); g.bezierCurveTo(-0.7, 0.55, 0.5, 0.75, 1.0, 0.1); g.lineWidth = 0.11; g.lineCap = 'round'; g.strokeStyle = '#000'; g.stroke(); };
  F.laughing   = (g) => { g.lineWidth = 0.14; g.lineCap = 'round'; g.strokeStyle = '#000'; for (const dy of [-0.45, 0, 0.45]) { g.beginPath(); g.moveTo(-1, dy * 1.5 + 0.0); g.lineTo(0.9, dy * 0.5); g.stroke(); } };
  F.confused   = (g) => { circ(g, 0, 0, 0.78); wh(g, 0.15); };
  F.confusedR  = (g) => { g.beginPath(); g.moveTo(-0.9, -0.12); g.lineTo(0.9, -0.12); g.quadraticCurveTo(0.9, 0.78, 0, 0.78); g.quadraticCurveTo(-0.9, 0.78, -0.9, -0.12); g.closePath(); wh(g, 0.15); };   // the flat-top half-moon used as the second eye of "confused"
  F.intrigued  = (g) => { circ(g, 0, 0, 0.78); wh(g, 0.15); };
  F.intriguedR = (g) => { poly(g, [[-0.95, -0.15], [0.95, -0.15], [0.95, 0.35], [-0.95, 0.35]]); wh(g, 0.15); };
  F.doubting   = (g) => { poly(g, [[-1, -0.35], [1, -0.35], [1, 0.35], [-1, 0.35]]); wh(g, 0.16); };
  F.areyou     = (g) => { poly(g, [[-1, -0.3], [1, -0.05], [1, 0.3], [-1, 0.15]]); wh(g, 0.15); };
  F.bruh       = (g) => { g.beginPath(); g.moveTo(-0.85, -0.3); g.lineTo(0.85, -0.3); g.quadraticCurveTo(0.85, 0.62, 0, 0.62); g.quadraticCurveTo(-0.85, 0.62, -0.85, -0.3); g.closePath(); wh(g, 0.15); };
  F.dead       = (g) => { g.beginPath(); g.moveTo(-0.7, -0.7); g.lineTo(0.7, 0.7); g.moveTo(0.7, -0.7); g.lineTo(-0.7, 0.7); g.lineWidth = 0.17; g.lineCap = 'round'; g.strokeStyle = '#000'; g.stroke(); };
  F.insane     = (g) => { circ(g, 0, 0, 0.55); wh(g, 0.15); };
  F.dot        = (g) => { circ(g, 0, 0, 0.14); g.fillStyle = '#000'; g.fill(); };
  F.bombeye    = (g) => { g.beginPath(); g.moveTo(-0.9, -0.55); g.lineTo(0.9, -0.55); g.bezierCurveTo(0.9, 0.5, 0.4, 0.9, 0, 0.9); g.bezierCurveTo(-0.4, 0.9, -0.9, 0.5, -0.9, -0.55); g.fillStyle = '#fff'; g.fill(); };

  // ---------- zombie (23 Dec): pale, half-lidded, sleepy eyes (a dull green-white fill, a heavy flat lid, a small dark pupil-less bowl); the second is the same eye held a little wider ("hungry"). No mouths, no pupils.
  const ZP = 'rgb(216,232,186)';
  F.zombie     = (g) => { g.beginPath(); g.moveTo(-0.92, -0.06); g.lineTo(0.92, -0.06); g.quadraticCurveTo(0.9, 0.7, 0, 0.7); g.quadraticCurveTo(-0.9, 0.7, -0.92, -0.06); g.closePath(); g.fillStyle = ZP; g.fill(); g.lineWidth = 0.15; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.moveTo(-0.92, -0.06); g.lineTo(0.92, -0.06); g.lineWidth = 0.2; g.lineCap = 'round'; g.stroke(); };
  F.zombieWide = (g) => { g.beginPath(); g.moveTo(-0.9, -0.34); g.lineTo(0.9, -0.34); g.quadraticCurveTo(0.9, 0.78, 0, 0.78); g.quadraticCurveTo(-0.9, 0.78, -0.9, -0.34); g.closePath(); g.fillStyle = ZP; g.fill(); g.lineWidth = 0.15; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.moveTo(-0.9, -0.34); g.lineTo(0.9, -0.34); g.lineWidth = 0.2; g.lineCap = 'round'; g.stroke(); };
  // the stitched scar: a short diagonal cut on the lower-right cheek with three cross stitches, in the ball's own dark ink
  CB.zombieScar = (g, R) => {
    g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgb(22,40,26)'; g.lineWidth = R * 0.05; const a = [0.27 * R, 0.27 * R], b = [0.62 * R, 0.5 * R];
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L; g.lineWidth = R * 0.036;
    for (const f of [0.18, 0.5, 0.82]) { const cx = a[0] + dx * f, cy = a[1] + dy * f, h = R * 0.075; g.beginPath(); g.moveTo(cx + nx * h - dx / L * R * 0.01, cy + ny * h - dy / L * R * 0.01); g.lineTo(cx - nx * h + dx / L * R * 0.01, cy - ny * h + dy / L * R * 0.01); g.stroke(); }
    g.restore();
  };  const RIGHT_PAIR = { confused: 'confusedR', intrigued: 'intriguedR' };    // faces whose two eyes differ (the sheet's "confused" and "intrigued")
  // faces drawn at rest and the set the sim may use (none of the banned faces are in here)
  CB.FACES = ['angry', 'passiveangry', 'holdback', 'snapping', 'pissed', 'neutral', 'takenaback', 'shocked', 'ohno', 'worried', 'coolersad', 'disgusted', 'extrasad', 'sadconf', 'mildhappy', 'prettyhappy', 'happy', 'grin', 'closed', 'laughing', 'confused', 'intrigued', 'doubting', 'areyou', 'bruh', 'dead', 'insane'];
  // ---------- v11.1 (10 Dec): THE COMMUNITY STYLE ----------
  // The owner's reference picture (a cross over a plain circle with big thick-lined eyes: "no personality, too flat"; a tick over a ball that is a little wider than it is tall, flatter underneath,
  // with small thin-lined eyes: "can be given more expression, more faithful to Poland ball"). Every live-show ball (every ball drawn with a country id) is drawn the tick way.
  // The films pass no id and keep the old circle; CB.style.community = false (?style=circle on the live page) draws the live show the old way too.
  CB.style = { community: true };
  const BLOB = { top: 0.93, bot: 0.80, p: 2.15, n: 120 }, BLOB_C = (BLOB.top - BLOB.bot) / 2, BLOB_Y = (BLOB.top + BLOB.bot) / 2;   // half height / half width of the body: 0.865
  CB.BLOB_Y = BLOB_Y;
  CB.blobPts = (r) => { const pts = [], e = 2 / BLOB.p; for (let i = 0; i < BLOB.n; i++) { const a = (i / BLOB.n) * TAU, c = Math.cos(a), s = Math.sin(a); pts.push([r * Math.sign(c) * Math.abs(c) ** e, r * (s < 0 ? BLOB.top : BLOB.bot) * Math.sign(s) * Math.abs(s) ** e + r * BLOB_C]); } return pts; };
  const blobPath = (g, r) => { const p = CB.blobPts(r); g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); };
  // the eyes. Community size: each eye is 0.47 R wide (the owner's expression sheet), well apart, thin-lined; the old size (0.68 R wide, nearly touching) is kept for the films
  CB.drawEyes = (g, face, R, gx = 0, gy = 0, extra = {}) => {
    const fn = F[face] || F.neutral, fr = F[RIGHT_PAIR[face]] || fn, c = extra.community;
    const u = (c ? 0.235 : 0.34) * R, ex = (c ? 0.355 : 0.385) * R, ey = (c ? -0.05 : -0.115) * R;
    for (const side of [-1, 1]) {
      const ov = c && face === 'neutral';   // the resting face is a tall oval in the community picture, not a circle
      g.save(); g.translate(side * ex + gx * 0.1 * R, ey + gy * 0.08 * R); g.scale(-u * side * (ov ? 0.8 : 1), u * (ov ? 1.12 : 1)); (side < 0 ? fn : fr)(g); g.restore();
    }
  };

  // ---------- v11 item 26: THE COUNTRY DESIGNS (the owner's character requests; the reference pictures and his words are in docs/CHARACTER-DESIGNS.md and docs/character-refs/) ----------
  // UK: top hat (slightly bigger than a normal one, no red on it) + monocle. USA: big black sunglasses and NEVER any eyes. Poland: colours reversed (upside down). Slovakia: an eye patch that is the crest from its flag.
  // Turkey: a fez. Israel: a cube. Singapore: a triangle. Nepal: its flag shape (two pennants) with an open mouth of teeth, as in his picture.
  // They are only drawn when the caller passes the country id (o.id): the films never do, so nothing in them changes. CB.designs.on = false (?designs=off in the live page) draws every ball plain.
  CB.designs = { on: true, nepalTeeth: true };
  const roundPoly = (g, pts, r = 0) => {   // a closed polygon with rounded corners
    const n = pts.length; g.beginPath();
    for (let i = 0; i < n; i++) { const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.min(r, d0 / 2, d2 / 2), a = [p1[0] + (p0[0] - p1[0]) * k / d0, p1[1] + (p0[1] - p1[1]) * k / d0], b = [p1[0] + (p2[0] - p1[0]) * k / d2, p1[1] + (p2[1] - p1[1]) * k / d2];
      if (i === 0) g.moveTo(a[0], a[1]); else g.lineTo(a[0], a[1]); g.quadraticCurveTo(p1[0], p1[1], b[0], b[1]); }
    g.closePath();
  };
  // SHAPES: sil(R) = the outline the flag fills, in ball coordinates; box(R) = where the flag image is stretched to; eyes = [x, y, scale]; sweat(side, R) = where the sweat drop goes; front(R) = the cube's front face
  const NPL_H = 1.9, NPL_PTS = [[0, 0], [0.0204, 0], [0.8215, 0.5117], [0.3035, 0.511], [0.7877, 1], [0, 1]];   // Nepal's two pennants, from the flag file itself (its blue border included), as fractions of the height
  const nplP = (R, x, y) => [(-0.4108 + x) * NPL_H * R, (-0.5 + y) * NPL_H * R];
  const SHAPES = {
    cube: { k: 0.9, eyes: [-0.21, 0.2, 0.85], sweat: (s, R) => [R * (-0.21 + s * 0.3), -R * 0.2],
      front(R) { const s = 0.854 * R * this.k; return [[-s, -0.45 * s], [0.45 * s, -0.45 * s], [0.45 * s, s], [-s, s]]; },
      sil(R) { const s = 0.854 * R * this.k; return [[-s, -0.45 * s], [-0.45 * s, -s], [s, -s], [s, 0.45 * s], [0.45 * s, s], [-s, s]]; },
      box(R) { const s = 0.854 * R * this.k; return [-s, -0.45 * s, 1.45 * s, 1.45 * s]; } },
    triangle: { eyes: [0, 0.28, 0.9], sweat: (s, R) => [R * s * 0.2, -R * 0.2], sil(R) { const q = R * 0.98; return [0, 1, 2].map((i) => [Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 3) * q, Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 3) * q + q * 0.1]); }, box(R) { const q = R * 0.98; return [-q * 0.87, -q * 0.9, q * 1.74, q * 1.8]; } },
    pennant: { eyes: [-0.3055, -0.38, 0.5], free: true, round: 0, sweat: (s, R) => [-R * 0.5, -R * 0.6],
      sil(R) { return NPL_PTS.map(([x, y]) => nplP(R, x, y)); },
      box(R) { const H = NPL_H * R, p = nplP(R, 0, 0); return [p[0], p[1], H * 640 / 480, H]; } },   // the flag file is 640 x 480 and the flag fills its left 378 x 480
  };
  // teeth along an edge a -> b: n white triangles whose bases cover the edge, points leaning into the mouth (direction nx, ny)
  const teethAlong = (g, a, b, n, h, nx, ny) => { for (let i = 0; i < n; i++) { const t0 = (i + 0.08) / n, t1 = (i + 0.92) / n, p = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], q = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], m = [(p[0] + q[0]) / 2 + nx * h, (p[1] + q[1]) / 2 + ny * h]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(m[0], m[1]); g.lineTo(q[0], q[1]); g.closePath(); g.fill(); g.stroke(); } };
  // the parts that sit ON the ball, drawn after the eyes (hats stand on its top, outside the body)
  const DES = {
    GBR: { up: 0.5, over(g, R) {
      // top hat: black, slightly bigger than a plain one, a grey (never red) band; a monocle in gold with a chain over the right eye
      g.save(); g.translate(R * 0.04, -R * 0.78); g.rotate(-0.08);
      const bw = R * 0.82, hh = R * 0.7, brim = R * 1.18; g.fillStyle = '#111'; g.strokeStyle = '#000'; g.lineWidth = R * 0.03; g.lineJoin = 'round';
      CB.rr(g, -brim / 2, -R * 0.06, brim, R * 0.12, R * 0.05); g.fill(); g.stroke();
      CB.rr(g, -bw / 2, -hh, bw, hh, R * 0.05); g.fill(); g.stroke();
      g.fillStyle = '#6a6a72'; g.fillRect(-bw / 2 + g.lineWidth * 0.5, -R * 0.2, bw - g.lineWidth, R * 0.12); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(-bw / 2 + R * 0.08, -hh + R * 0.07, R * 0.07, hh - R * 0.3);
      g.restore();
      g.save(); g.lineWidth = R * 0.045; g.strokeStyle = '#d9a82b'; g.beginPath(); g.arc(R * 0.355, -R * 0.05, R * 0.28, 0, TAU); g.stroke(); g.lineWidth = R * 0.016; g.beginPath(); g.moveTo(R * 0.355 + R * 0.2, -R * 0.05 + R * 0.2); g.bezierCurveTo(R * 0.64, R * 0.34, R * 0.52, R * 0.5, R * 0.66, R * 0.74); g.stroke(); g.restore();
    } },
    USA: { noEyes: true, over(g, R, o = {}) {
      // big black sunglasses, wider than the face (the arms stick out past the ring), a grey glint on each lens, and no eyes under them, ever.
      // v11.2: the glasses turn to look to the side like the other balls' eyes do (gx = -1 left .. 1 right): they slide the same way as the eyes (0.14 R across, the eyes' 0.1 R scaled up because the glasses are twice as wide, 0.08 R up and down as the eyes do), the lens on the side being looked at is foreshortened (narrower),
      // the lens on the near side is a touch wider, and the arm on the far side is shorter. Facing front (gx 0) they are exactly as before.
      const gx = Math.max(-1, Math.min(1, o.gx || 0)), gy = Math.max(-1, Math.min(1, o.gy || 0)), ag = Math.abs(gx), sg = gx < 0 ? -1 : 1;
      g.save(); g.translate(gx * 0.14 * R, gy * 0.08 * R);
      const lens = (cx, mir, fw) => { g.save(); g.translate(cx + sg * ag * R * 0.08 * (mir === sg ? 0.7 : 0.2), -R * 0.02); g.scale(mir * fw, 1); g.beginPath(); g.moveTo(-R * 0.42, -R * 0.28); g.lineTo(R * 0.4, -R * 0.2); g.bezierCurveTo(R * 0.43, R * 0.05, R * 0.32, R * 0.3, R * 0.02, R * 0.32); g.bezierCurveTo(-R * 0.28, R * 0.34, -R * 0.42, R * 0.12, -R * 0.42, -R * 0.28); g.closePath();
        g.fillStyle = '#09090c'; g.fill(); g.lineWidth = R * 0.05; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.stroke();
        g.fillStyle = '#8d8d96'; g.beginPath(); g.moveTo(-R * 0.3, -R * 0.19); g.lineTo(-R * 0.1, -R * 0.17); g.lineTo(-R * 0.26, R * 0.12); g.lineTo(-R * 0.36, R * 0.06); g.closePath(); g.fill();
        g.fillStyle = '#6c6c75'; g.beginPath(); g.moveTo(-R * 0.03, -R * 0.16); g.lineTo(R * 0.08, -R * 0.15); g.lineTo(-R * 0.08, R * 0.1); g.lineTo(-R * 0.14, R * 0.08); g.closePath(); g.fill(); g.restore(); };
      // the lens on the side being looked at: mir (the mirror flag) is -1 for the right lens, 1 for the left; the lens is on the gaze side when the lens's side (-mir) equals the gaze direction
      const fwOf = (mir) => (-mir === sg ? 1 - 0.18 * ag : 1 + 0.06 * ag), armOf = (side) => (side === sg ? 1 - 0.55 * ag : 1 + 0.25 * ag);
      lens(-R * 0.47, 1, fwOf(1)); lens(R * 0.47, -1, fwOf(-1));
      g.save(); g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineWidth = R * 0.075; g.beginPath(); g.moveTo(-R * 0.1, -R * 0.24); g.lineTo(R * 0.1, -R * 0.24);
      g.moveTo(-R * 0.86, -R * 0.32); g.lineTo(-R * (0.86 + 0.27 * armOf(-1)), -R * (0.32 + 0.08 * armOf(-1))); g.moveTo(R * 0.86, -R * 0.32); g.lineTo(R * (0.86 + 0.27 * armOf(1)), -R * (0.32 + 0.08 * armOf(1))); g.stroke(); g.restore();
      g.restore();
    } },
    SVK: { under(g, R) {   // the strap of the patch runs round the head, behind the eyes
      g.save(); g.lineWidth = R * 0.05; g.strokeStyle = '#0a0a0c'; g.lineCap = 'round'; g.beginPath(); g.moveTo(-R * 0.9, -R * 0.3); g.lineTo(-R * 0.355, -R * 0.07); g.moveTo(-R * 0.355, -R * 0.07); g.lineTo(R * 0.9, -R * 0.33); g.stroke(); g.restore(); },
      over(g, R) {
      // an eye patch over the left eye: the Slovak crest (a red shield, a white double cross, three blue hills)
      g.save(); g.translate(-R * 0.355, -R * 0.04); g.scale(1.5, 1.5); const w = R * 0.44, h = R * 0.5; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h * 0.1); g.quadraticCurveTo(w / 2, h * 0.5, 0, h / 2 + R * 0.02); g.quadraticCurveTo(-w / 2, h * 0.5, -w / 2, h * 0.1); g.closePath();
      g.fillStyle = '#ee1c25'; g.fill(); g.lineWidth = R * 0.03; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke(); g.lineWidth = R * 0.016; g.strokeStyle = '#000'; g.stroke();
      g.fillStyle = '#fff'; g.fillRect(-R * 0.02, -h * 0.34, R * 0.04, h * 0.5); g.fillRect(-R * 0.1, -h * 0.24, R * 0.2, R * 0.035); g.fillRect(-R * 0.14, -h * 0.07, R * 0.28, R * 0.035);
      g.fillStyle = '#0b4ea2'; g.beginPath(); g.moveTo(-R * 0.15, h * 0.28); g.quadraticCurveTo(-R * 0.08, h * 0.12, 0, h * 0.22); g.quadraticCurveTo(R * 0.08, h * 0.12, R * 0.15, h * 0.28); g.quadraticCurveTo(0, h * 0.42, -R * 0.15, h * 0.28); g.fill(); g.restore();
    } },
    TUR: { up: 0.36, over(g, R) {
      // a fez: a red cone with a flat top, a black tassel hanging on one side
      g.save(); g.translate(-R * 0.02, -R * 0.8); g.rotate(0.1); const bw = R * 0.6, tw = R * 0.46, hh = R * 0.52; g.beginPath(); g.moveTo(-bw / 2, R * 0.04); g.lineTo(-tw / 2, -hh); g.lineTo(tw / 2, -hh); g.lineTo(bw / 2, R * 0.04); g.closePath(); g.fillStyle = '#c4161c'; g.fill(); g.lineWidth = R * 0.03; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(-tw / 2 + R * 0.04, -hh + R * 0.04, R * 0.06, hh - R * 0.1);
      g.lineWidth = R * 0.035; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -hh); g.quadraticCurveTo(R * 0.34, -hh - R * 0.06, R * 0.36, -hh + R * 0.22); g.stroke(); g.beginPath(); g.moveTo(R * 0.36, -hh + R * 0.2); g.lineTo(R * 0.36, -hh + R * 0.36); g.lineWidth = R * 0.07; g.stroke(); g.restore();
    } },
    ISR: { shape: 'cube' }, SGP: { shape: 'triangle' },
    NPL: { shape: 'pennant', over(g, R) {
      if (!CB.designs.nepalTeeth) return;
      // the open mouth of the picture: the notch between the two pennants is the mouth, with white teeth on the upper jaw (hanging down) and the lower jaw (pointing up into it)
      g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = R * 0.034; g.lineJoin = 'round';
      const h = NPL_H * R;
      teethAlong(g, nplP(R, 0.36, 0.511), nplP(R, 0.80, 0.5117), 4, h * 0.095, 0, 1);
      teethAlong(g, nplP(R, 0.36, 0.568), nplP(R, 0.76, 0.972), 5, h * 0.095, 0.7071, -0.7071);
      g.restore();
    } },
    POL: { flip: true },
  };
  CB.DESIGNS = DES; CB.DESIGN_SHAPES = SHAPES;
  // how far a ball's head is above its centre, in the ball's own radius: crowns and speech bubbles sit on it, and on a hat when there is one
  CB.headTop = (id, R) => { if (!(CB.style.community && id)) return R; const D = CB.designs.on ? DES[id] : null; return R * (D && D.shape === 'cube' ? 0.915 : D && D.shape === 'triangle' ? 1.03 : D && D.shape === 'pennant' ? 1.1 : 0.885); };
  CB.designUp = (id, R) => (CB.designs.on && id && DES[id] && DES[id].up ? DES[id].up * R : 0);
  CB.crownTop = (id, R) => (CB.designUp(id, R) ? R + CB.designUp(id, R) : CB.headTop(id, R));

  // ---------- the ball ----------
  // a ball that is not a circle (Israel's cube, Singapore's triangle, Nepal's pennant): the same white sticker and black ring, made by stroking the outline, then the flag stretched over it
  const drawShaped = (g, R, flag, o, shp, D, w, bk, ch) => {
    const pts = shp.sil(R), grow = w + bk, face = shp.front ? shp.front(R) : null, rr = shp.round ?? R * 0.07, white = ch ? `rgb(${Math.round(255 - 120 * ch)},${Math.round(255 - 120 * ch)},${Math.round(255 - 114 * ch)})` : '#fff';
    g.save(); g.lineJoin = 'round';
    roundPoly(g, pts, rr); g.fillStyle = white; g.strokeStyle = white; g.lineWidth = 2 * grow; g.fill(); g.stroke();
    roundPoly(g, pts, rr); g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 2 * bk; g.fill(); g.stroke();
    const [bx, by, bw, bh] = shp.box(R), okFlag = flag && flag.complete && flag.naturalWidth;
    const overlays = () => { if (o.tint) { g.fillStyle = CB.rgba(o.tint, o.tint[3] ?? 0.35); g.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3); } if (ch) { g.fillStyle = `rgba(50,50,56,${0.9 * ch})`; g.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3); } };
    if (face) {   // the cube: the flag on the front face, two flat tinted faces for the top and the right side, thin black edges between the three
      const F = face;
      g.beginPath(); g.moveTo(F[0][0], F[0][1]); g.lineTo(F[1][0], F[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.lineTo(pts[1][0], pts[1][1]); g.closePath(); g.fillStyle = 'rgb(236,243,253)'; g.fill();
      g.beginPath(); g.moveTo(F[1][0], F[1][1]); g.lineTo(F[2][0], F[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.lineTo(pts[2][0], pts[2][1]); g.closePath(); g.fillStyle = 'rgb(58,108,192)'; g.fill();
      g.save(); g.beginPath(); g.moveTo(F[0][0], F[0][1]); g.lineTo(F[1][0], F[1][1]); g.lineTo(F[2][0], F[2][1]); g.lineTo(F[3][0], F[3][1]); g.closePath(); g.clip();
      if (okFlag) g.drawImage(flag, F[0][0], F[0][1], F[1][0] - F[0][0], F[3][1] - F[0][1]); else { g.fillStyle = o.color || '#888'; g.fillRect(F[0][0], F[0][1], F[1][0] - F[0][0], F[3][1] - F[0][1]); }
      overlays(); g.restore();
      g.lineWidth = R * 0.03; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(F[0][0], F[0][1]); g.lineTo(F[1][0], F[1][1]); g.lineTo(F[2][0], F[2][1]); g.lineTo(F[3][0], F[3][1]); g.closePath(); g.moveTo(F[1][0], F[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.moveTo(F[2][0], F[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.stroke();
    } else if (shp.free) {   // the flag file already is the shape (transparent outside it): drawn whole, no clip; the tint goes on through the outline
      if (okFlag) g.drawImage(flag, bx, by, bw, bh); else { roundPoly(g, pts, 0); g.fillStyle = o.color || '#888'; g.fill(); }
      if (o.tint || ch) { g.save(); roundPoly(g, pts, 0); g.clip(); overlays(); g.restore(); }
    } else {
      g.save(); roundPoly(g, pts, rr); g.clip();
      if (okFlag) g.drawImage(flag, bx, by, bw, bh); else { g.fillStyle = o.color || '#888'; g.fillRect(bx, by, bw, bh); }
      overlays(); g.restore();
    }
    g.restore();
  };
  // R = outer radius including the white sticker ring (half the width of the ball). flag = <img> (SVG) or null. opts: face, gx, gy (gaze), tint [r,g,b,a], ruin 0..1, id (the country: community body and its own design)
  CB.drawBall = (g, x, y, R, flag, o = {}) => {
    if (o.zombie) o = { ...o, tint: o.tint || [52, 172, 74, 0.58 * Math.min(1, o.zombie)], face: o.face === 'none' ? 'none' : (o.face === 'zombieWide' ? 'zombieWide' : 'zombie'), sweat: false };
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
    const w = R * 0.08, bk = R * 0.066, Rf = R - w - bk;
    const live = !!o.id && !o.plain, comm = CB.style.community && live, ch = CB.clamp(o.char || 0), D = CB.designs.on && live ? DES[o.id] : null, shp = D && D.shape ? SHAPES[D.shape] : null;   // v11 item 26: the country's own design, if any
    if (!shp) {
    const white = ch ? `rgb(${Math.round(255 - 120 * ch)},${Math.round(255 - 120 * ch)},${Math.round(255 - 114 * ch)})` : '#fff';
    if (comm) {   // the community body: stroked outlines, so the sticker and the black ring have the same thickness all round
      g.lineJoin = 'round'; blobPath(g, Rf); g.fillStyle = white; g.strokeStyle = white; g.lineWidth = 2 * (w + bk); g.fill(); g.stroke();
      blobPath(g, Rf); g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 2 * bk; g.fill(); g.stroke();
    } else {
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = white; g.fill();
    g.beginPath(); g.arc(0, 0, R - w, 0, TAU); g.fillStyle = '#000'; g.fill();
    }
    // the flag disc: the flag, then (for tinted or charred balls) overlays. Several fills through one anti-aliased clip compound at the rim and leave a pale fringe,
    // so layered balls are painted square into a scratch canvas first and cut to the circle once.
    const paintFlag = (c) => {
      if (flag && flag.complete && flag.naturalWidth) { const h = Rf * 2, wd = h * 4 / 3; c.save(); if (D && D.flip) c.scale(1, -1); if (comm) c.scale(1, BLOB_Y); c.drawImage(flag, -wd / 2, -h / 2, wd, h); c.restore(); }   // the flag fills the body: 4:3 flag scaled so its height covers the disc (the community body squashes it with the ball; Poland: upside down, the colours reversed)
      else { c.fillStyle = o.color || '#888'; c.fillRect(-Rf, -Rf, Rf * 2, Rf * 2); }
      if (o.tint) { c.fillStyle = CB.rgba(o.tint, o.tint[3] ?? 0.35); c.fillRect(-Rf, -Rf, Rf * 2, Rf * 2); }
      if (ch) {   // charred: the flag goes soot-grey, darker toward the rim, with a few scorch marks
        c.fillStyle = `rgba(50,50,56,${0.9 * ch})`; c.fillRect(-Rf, -Rf, Rf * 2, Rf * 2);
        const gr = c.createRadialGradient(0, -Rf * 0.25, Rf * 0.1, 0, 0, Rf); gr.addColorStop(0, `rgba(120,120,128,${0.34 * ch})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(-Rf, -Rf, Rf * 2, Rf * 2);
        c.fillStyle = `rgba(18,18,22,${0.5 * ch})`; for (const [bx, by, br] of [[-0.55, 0.5, 0.3], [0.62, 0.4, 0.22], [0.1, 0.78, 0.2], [-0.7, -0.4, 0.16]]) { c.beginPath(); c.ellipse(bx * Rf, by * Rf, br * Rf, br * Rf * 0.8, 0.4, 0, TAU); c.fill(); }
      }
    };
    g.save(); if (comm) blobPath(g, Rf); else { g.beginPath(); g.arc(0, 0, Rf, 0, TAU); } g.clip();
    if (ch || o.tint) {
      const m = g.getTransform(), k = Math.max(1, Math.hypot(m.a, m.b)), n = Math.ceil((Rf * 2 + 2) * k);
      const sc = CB._ballScratch || (CB._ballScratch = document.createElement('canvas')); if (sc.width < n || sc.height < n) { sc.width = n; sc.height = n; }
      const sg = sc.getContext('2d'); sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, sc.width, sc.height); sg.setTransform(k, 0, 0, k, (Rf + 1) * k, (Rf + 1) * k); paintFlag(sg);
      g.drawImage(sc, 0, 0, n, n, -Rf - 1, -Rf - 1, n / k, n / k);
    } else paintFlag(g);
    g.restore();
    } else drawShaped(g, R, flag, o, shp, D, w, bk, ch);
    if (o.design) o.design(g, R);
    if (D && D.under) D.under(g, R, o);   // v11 item 26: the part of a design that runs BEHIND the eyes (the eye patch's strap)
    if (o.face !== 'none' && !(D && D.noEyes)) { g.save(); if (shp) { g.translate(shp.eyes[0] * R, shp.eyes[1] * R); g.scale(shp.eyes[2], shp.eyes[2]); } if (ch) g.filter = `brightness(${1 - 0.3 * ch})`; CB.drawEyes(g, o.face || 'angry', R, o.gx || 0, o.gy || 0, { community: comm }); g.filter = 'none'; g.restore(); }
    if (D && D.over) D.over(g, R, o);
    if (o.zombie) CB.zombieScar(g, R);   // v11 item 26: sunglasses, monocle, eye patch, hats and teeth sit on top of the eyes
    // v11 item 13: the sweat drop is drawn AFTER the eyes (an eye can never cover it) and sits on the forehead, on the side away from the gaze. Its place was measured against every face at every gaze (tools/sweat-check.mjs):
    // no eye pixel ever touches it. (The first-draft spot, 0.62 R / -0.55 R, overlapped an eye in 30 of 252 face and gaze combinations.)
    if (o.sweat) { const side = (o.gx || 0) > 0 ? -1 : 1, sp = CB.sweatSpot(R, side, comm, shp), sx = sp[0], sy = sp[1] + (o.sweatDy || 0), k = 1.15; g.beginPath(); g.moveTo(sx, sy - R * 0.1 * k); g.bezierCurveTo(sx + R * 0.1 * k, sy, sx + R * 0.09 * k, sy + R * 0.11 * k, sx, sy + R * 0.11 * k); g.bezierCurveTo(sx - R * 0.09 * k, sy + R * 0.11 * k, sx - R * 0.1 * k, sy, sx, sy - R * 0.1 * k); g.fillStyle = 'rgb(120,200,255)'; g.fill(); g.lineWidth = R * 0.02; g.strokeStyle = 'rgb(50,130,200)'; g.stroke(); }
    g.restore();
  };
  // where the sweat drop sits (ball coordinates): above the eye on the side away from the gaze; the community eyes are smaller and higher, so it sits a little higher and nearer the middle
  CB.sweatSpot = (R, side, comm, shp) => (shp && shp.sweat ? shp.sweat(side, R) : comm ? [side * R * 0.34, -R * 0.54] : [side * R * 0.36, -R * 0.66]);

  // ---------- the bomb sprite ----------  r = outer radius (white ring included). o: spark 0..1 (fuse glow), eyes face, flash 0..1 (red alarm), t seconds (flicker)
  CB.drawBomb = (g, x, y, r, o = {}) => {
    if (!(r > 0.05)) return;   // outBack(0) is a tiny negative number: a negative radius made createRadialGradient throw and killed the whole render at the first bomb lock
    const t = o.t || 0, spark = o.spark ?? 1;
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot);
    // fuse glow
    const fx = r * 0.69, fy = -r * 1.58;
    if (spark > 0) { const gl = g.createRadialGradient(fx, fy, 0, fx, fy, r * 0.8); gl.addColorStop(0, `rgba(255,150,40,${0.62 * spark})`); gl.addColorStop(0.65, `rgba(230,120,30,${0.4 * spark})`); gl.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = gl; g.beginPath(); g.arc(fx, fy, r * 0.8, 0, TAU); g.fill(); }
    // body
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(0, 0, r * 0.915, 0, TAU); g.fillStyle = o.flash ? CB.rgba(CB.mix([20, 20, 28], [235, 40, 40], o.flash)) : 'rgb(20,20,28)'; g.fill();
    g.beginPath(); g.arc(0, 0, r * 0.64, Math.PI * 1.12, Math.PI * 1.45); g.lineWidth = r * 0.085; g.lineCap = 'round'; g.strokeStyle = 'rgba(120,120,132,0.9)'; g.stroke();
    // cap
    g.save(); g.translate(r * 0.2, -r * 0.93); g.rotate(0.38); CB.rr(g, -r * 0.2, -r * 0.2, r * 0.4, r * 0.3, r * 0.04); g.fillStyle = 'rgb(112,110,124)'; g.fill(); g.lineWidth = r * 0.05; g.strokeStyle = 'rgb(28,26,34)'; g.stroke(); g.restore();
    // cord
    g.beginPath(); g.moveTo(r * 0.3, -r * 1.08); g.quadraticCurveTo(r * 0.45, -r * 1.4, fx, fy); g.lineWidth = r * 0.12; g.lineCap = 'round'; g.strokeStyle = 'rgb(222,184,136)'; g.stroke();
    // spark star
    if (spark > 0) {
      const fl = 0.9 + 0.1 * Math.sin(t * 31 + 1.3), sr = r * 0.27 * fl;
      g.save(); g.translate(fx, fy); g.rotate(0.35 + 0.05 * Math.sin(t * 17)); g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? sr * 0.46 : sr; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fillStyle = 'rgb(255,236,170)'; g.fill(); g.lineWidth = r * 0.09; g.lineJoin = 'round'; g.strokeStyle = 'rgb(255,150,44)'; g.stroke(); g.restore();
    }
    // eyes: white half-lids
    const ex = r * 0.31, ey = r * 0.13, ew = r * 0.17, eh = o.wide ? r * 0.3 : r * 0.2;
    for (const s of [-1, 1]) { g.save(); g.translate(s * ex, ey); g.beginPath(); g.moveTo(-ew, -eh * 0.35); g.lineTo(ew, -eh * 0.35); g.bezierCurveTo(ew, eh * 0.9, ew * 0.4, eh, 0, eh); g.bezierCurveTo(-ew * 0.4, eh, -ew, eh * 0.9, -ew, -eh * 0.35); g.fillStyle = '#fff'; g.fill(); g.restore(); }
    g.restore();
  };

  // ---------- d20 ----------
  const PHI = (1 + Math.sqrt(5)) / 2, V = [];
  for (const a of [-1, 1]) for (const b of [-PHI, PHI]) { V.push([0, a, b], [a, b, 0], [b, 0, a]); }
  const VN = V.map((v) => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; });
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let edge = 9; for (let i = 1; i < 12; i++) edge = Math.min(edge, dist(VN[0], VN[i]));
  const FACES = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dist(VN[i], VN[j]) < edge * 1.01 && dist(VN[j], VN[k]) < edge * 1.01 && dist(VN[i], VN[k]) < edge * 1.01) FACES.push([i, j, k]);
  const fnorm = (f) => { const c = [0, 1, 2].map((a) => (VN[f[0]][a] + VN[f[1]][a] + VN[f[2]][a]) / 3), l = Math.hypot(...c); return c.map((v) => v / l); };
  const FN = FACES.map(fnorm);
  // numbers: opposite faces sum to 21 (standard d20)
  const NUM = new Array(20).fill(0); { const used = new Set(); let n = 1; for (let i = 0; i < 20; i++) { if (used.has(i)) continue; let opp = -1; for (let j = 0; j < 20; j++) if (j !== i && FN[j][0] * FN[i][0] + FN[j][1] * FN[i][1] + FN[j][2] * FN[i][2] < -0.99) opp = j; NUM[i] = n; NUM[opp] = 21 - n; used.add(i); used.add(opp); n++; } }
  CB.D20_NUM = NUM;
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qaxis = (ax, ang) => { const l = Math.hypot(...ax) || 1, s = Math.sin(ang / 2) / l; return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; };
  const qrot = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
  // rotation that brings face fi to the front with its number upright (apex of the face pointing down, as in the reference dice)
  const settleQ = (fi) => {
    const f = FACES[fi], n = FN[fi], apex = VN[f[0]], mid = [0, 1, 2].map((a) => (VN[f[1]][a] + VN[f[2]][a]) / 2), up = [mid[0] - apex[0], mid[1] - apex[1], mid[2] - apex[2]];
    // build orthonormal frame (x,y,z) = (right, down, normal)
    const ul = Math.hypot(...up), U = up.map((v) => v / ul), D = U.map((v) => -v), Rr = [D[1] * n[2] - D[2] * n[1], D[2] * n[0] - D[0] * n[2], D[0] * n[1] - D[1] * n[0]];
    // rotation matrix rows = frame axes expressed in model coords: model->view
    const M = [Rr, D, n]; const tr = M[0][0] + M[1][1] + M[2][2]; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(M[2][1] - M[1][2]) / s, (M[0][2] - M[2][0]) / s, (M[1][0] - M[0][1]) / s, s / 4]; }
    else if (M[0][0] > M[1][1] && M[0][0] > M[2][2]) { const s = Math.sqrt(1 + M[0][0] - M[1][1] - M[2][2]) * 2; q = [s / 4, (M[0][1] + M[1][0]) / s, (M[0][2] + M[2][0]) / s, (M[2][1] - M[1][2]) / s]; }
    else if (M[1][1] > M[2][2]) { const s = Math.sqrt(1 + M[1][1] - M[0][0] - M[2][2]) * 2; q = [(M[0][1] + M[1][0]) / s, s / 4, (M[1][2] + M[2][1]) / s, (M[0][2] - M[2][0]) / s]; }
    else { const s = Math.sqrt(1 + M[2][2] - M[0][0] - M[1][1]) * 2; q = [(M[0][2] + M[2][0]) / s, (M[1][2] + M[2][1]) / s, s / 4, (M[1][0] - M[0][1]) / s]; }
    return q;   // q maps model vectors to view vectors (qrot(q, v)); view has x right, y down, z toward the viewer
  };
  const FACE_OF = {}; NUM.forEach((n, i) => (FACE_OF[n] = i));
  // draw a die. value 1..20 is the number it settles on; p 0..1 roll progress (1 = settled); seed makes each roll tumble differently
  // o: size (sphere radius px), pal (up to three rgb colours), dim 0..1 (loser look), glow 0..1 (winner halo), seed
  CB.drawD20 = (g, x, y, value, p, o = {}) => {
    const S = o.size || 84, seed = o.seed || 1; let pal = o.pal && o.pal.length ? o.pal.slice() : [[200, 60, 60], [240, 200, 60], [60, 90, 200]];
    if (pal.length === 2) pal.push(CB.mix(pal[0], pal[1], 0.5)); else if (pal.length === 1) pal.push(CB.shade(pal[0], 1.35), CB.shade(pal[0], 0.7));
    const qf = settleQ(FACE_OF[value]), e = 1 - Math.pow(1 - CB.clamp(p), 3), left = 1 - e;
    const ax = [CB.hash(seed * 7 + 1) - 0.5, CB.hash(seed * 7 + 2) - 0.5, CB.hash(seed * 7 + 3) - 0.5 + 0.3], tot = 9 + CB.hash(seed * 7 + 4) * 5;
    const q = qmul(qaxis(ax, tot * left * left), qf);                      // spins down to exactly qf at p = 1
    const dim = o.dim || 0, scale = o.scale || 1;
    g.save(); g.translate(x, y); g.scale(scale, scale);
    if (o.glow) { const gl = g.createRadialGradient(0, 0, S * 0.5, 0, 0, S * 1.6); gl.addColorStop(0, `rgba(255,255,255,${0.28 * o.glow})`); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, S * 1.6, 0, TAU); g.fill(); }
    const vis = []; const L = [-0.3, -0.5, 0.81];
    for (let i = 0; i < 20; i++) { const n = qrot(q, FN[i]); if (n[2] <= -0.02) continue; vis.push({ i, n, z: n[2] }); }
    vis.sort((a, b) => a.z - b.z);
    for (const v of vis) {
      const f = FACES[v.i], pts = f.map((vi) => { const r = qrot(q, VN[vi]); return [r[0] * S, r[1] * S]; });
      const lam = Math.max(0, v.n[0] * L[0] + v.n[1] * L[1] + v.n[2] * L[2]);
      let base = pal[v.i % pal.length]; if (dim) base = CB.sat(CB.shade(base, 1 - 0.5 * dim), 1 - 0.85 * dim);
      const col = CB.shade(base, 0.66 + 0.5 * lam);
      g.beginPath(); pts.forEach((p2, k) => (k ? g.lineTo(p2[0], p2[1]) : g.moveTo(p2[0], p2[1]))); g.closePath(); g.fillStyle = CB.rgba(col); g.fill();
      g.lineWidth = S * 0.04; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.92)'; g.stroke();
    }
    // the number sits on the most front-facing face, skewed to the face plane
    const top = vis[vis.length - 1], numA = o.numA ?? 1;
    if (top && top.z > 0.35 && numA > 0.001) {
      const f = FACES[top.i], P = f.map((vi) => qrot(q, VN[vi])), c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
      const ua = [(P[1][0] + P[2][0]) / 2 - P[0][0], (P[1][1] + P[2][1]) / 2 - P[0][1]];   // apex -> edge midpoint = "up" of the number
      const mu = Math.hypot(...ua), uv = [ua[0] / mu, ua[1] / mu], rv = [-uv[1], uv[0]];       // right = up rotated by +90deg in y-down space
      // glyph placement: rotate by the projected 'up' vector of the face, squash by how squarely it faces the viewer
      const ang = Math.atan2(uv[0], -uv[1]);   // angle of 'up' from straight-up on screen
      g.save(); g.globalAlpha *= numA; g.translate(c[0] * S, c[1] * S + S * 0.02); g.rotate(ang); g.scale(Math.max(0.55, top.z) * (0.72 + 0.28 * numA), 0.72 + 0.28 * numA);
      const fs = S * (value > 9 ? 0.62 : 0.74), fcol = dim ? 'rgba(235,235,240,0.92)' : '#fff';
      g.font = `900 ${fs}px ${CB.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = S * 0.1; g.strokeStyle = 'rgba(40,30,0,0.55)'; g.strokeText(String(value), 0, 0); g.fillStyle = fcol; g.fillText(String(value), 0, 0); g.restore();
    }
    g.restore();
  };

  // ---------- speech bubble ----------  anchor (ax, ay) = top of the speaking ball; the bubble sits above it; text types out with k 0..1
  // Sized to the FULL line like the original (measured on the reference preview): text 23 px bold, 23 px side padding, width = widest wrapped line (cap 350),
  // height 29 + 28 per line, so a short line gets a small bubble and a long one wraps to two. The text types out inside the already-final box.
  CB.drawBubble = (g, text, cx, bottomY, tailX, o = {}) => {
    const k = o.k ?? 1, size = o.size || 23, capW = o.maxW || 350, padX = 23, lh = 28, a = o.alpha ?? 1; if (a <= 0) return;
    const lines = CB.wrap(g, text, capW - padX * 2, { size, weight: 700 }), widest = Math.max(...lines.map((ln) => CB.measure(g, ln, { size, weight: 700 })));
    const w = Math.round(Math.max(widest + padX * 2, 96)), h = 29 + lh * lines.length;
    const sx = CB.clamp(tailX - w / 2, o.minX ?? 1210, (o.maxX ?? 1893) - w), top = bottomY - 24 - h;
    const shown = Math.floor(text.length * CB.clamp(k)); let used = 0; const fill = o.fill || '#fff';
    g.save(); g.globalAlpha = a; const sc = o.scale ?? 1; g.translate(tailX, bottomY); g.scale(sc, sc); g.translate(-tailX, -bottomY);
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 16; g.shadowOffsetY = 4; g.fillStyle = fill; CB.rr(g, sx, top, w, h, 26); g.fill(); g.shadowColor = 'transparent';
    const tx = CB.clamp(tailX, sx + 30, sx + w - 30);
    g.beginPath(); g.moveTo(tx - 14, top + h - 1); g.lineTo(tx, bottomY); g.lineTo(tx + 14, top + h - 1); g.closePath(); g.fill();
    lines.forEach((ln, i) => { const part = ln.slice(0, Math.max(0, Math.min(ln.length, shown - used))); used += ln.length + 1; CB.text(g, part, sx + padX, top + 36 + i * lh, { size, weight: 700, fill: '#14101a' }); });
    g.restore();
  };
})();
