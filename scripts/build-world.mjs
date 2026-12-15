// node scripts/build-world.mjs  -> data/world-full.json
// Natural Earth 50m admin-0 (public domain) -> the 195 UN countries (+ the ten unlisted places, drawn as unclaimed ground):
// polygons, main landmass, centroid, population, land neighbours (shared vertices) and sea routes (straits, islands).
import fs from 'node:fs';
import { UN195, OTHER, NE_ALIAS } from './countries.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const ne50 = JSON.parse(fs.readFileSync(ROOT + 'data/ne/ne_50m_admin_0_countries.geojson', 'utf8'));
const ne110 = JSON.parse(fs.readFileSync(ROOT + 'data/ne/ne_110m_admin_0_countries.geojson', 'utf8'));   // the reference map is drawn from the coarse 110m shapes; 50m only fills in countries 110m lacks
const r3 = (v) => Math.round(v * 1000) / 1000;
// Natural Earth 1 (same maths as the renderer) so label points are the visual centre of what is actually drawn
const ne1 = (lam, phi) => { const p2 = phi * phi, p4 = p2 * p2; return [lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; };
const PR = { scale: 225.851, tx: 562.148, ty: 462.157 }, DEG = Math.PI / 180;
const proj = (lon, lat) => { const [x, y] = ne1(lon * DEG, lat * DEG); return [PR.tx + PR.scale * x, PR.ty - PR.scale * y]; };
const unproj = null;
// polylabel: the point inside the polygon farthest from its edges (port of the Mapbox algorithm), in base pixels
function polylabel(rings, precision = 0.05) {
  const segDist = (px, py, a, b) => { let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y; if (dx || dy) { const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy); if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; } } dx = px - x; dy = py - y; return dx * dx + dy * dy; };
  const pointDist = (x, y) => { let inside = false, min = Infinity; for (const ring of rings) for (let i = 0, n = ring.length, j = n - 1; i < n; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; min = Math.min(min, segDist(x, y, a, b)); } return (inside ? 1 : -1) * Math.sqrt(min); };
  const mk = (x, y, h) => { const d = pointDist(x, y); return { x, y, h, d, max: d + h * Math.SQRT2 }; };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; for (const [x, y] of rings[0]) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const w = maxX - minX, h = maxY - minY, cs = Math.min(w, h) || 1; let hh = cs / 2; const q = [];
  for (let x = minX; x < maxX; x += cs) for (let y = minY; y < maxY; y += cs) q.push(mk(x + hh, y + hh, hh));
  const cell0 = (() => { let a = 0, cx = 0, cy = 0; const r = rings[0]; for (let i = 0, n = r.length, j = n - 1; i < n; j = i++) { const p = r[i], pq = r[j], f = p[0] * pq[1] - pq[0] * p[1]; cx += (p[0] + pq[0]) * f; cy += (p[1] + pq[1]) * f; a += f * 3; } return a === 0 ? mk(r[0][0], r[0][1], 0) : mk(cx / a, cy / a, 0); })();
  let best = cell0; const bb = mk(minX + w / 2, minY + h / 2, 0); if (bb.d > best.d) best = bb;
  while (q.length) { q.sort((a, b) => b.max - a.max); const c = q.shift(); if (c.d > best.d) best = c; if (c.max - best.d <= precision) continue; hh = c.h / 2; q.push(mk(c.x - hh, c.y - hh, hh), mk(c.x + hh, c.y - hh, hh), mk(c.x - hh, c.y + hh, hh), mk(c.x + hh, c.y + hh, hh)); }
  return [best.x, best.y];
}
const area = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const cent = (r) => { let a = 0, cx = 0, cy = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n], k = p[0] * q[1] - q[0] * p[1]; a += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; } a /= 2; return a ? [cx / (6 * a), cy / (6 * a)] : r[0]; };
function pickFrom(ne, iso3, extra = []) {
  const keys = [iso3, ...(NE_ALIAS[iso3] || []), ...extra];
  let f = ne.features.filter((x) => keys.includes(x.properties.ADM0_A3));
  if (!f.length) f = ne.features.filter((x) => keys.includes(x.properties.ISO_A3_EH) || keys.includes(x.properties.ISO_A3));
  return f;
}
const pick = (iso3, extra = []) => { const a = pickFrom(ne110, iso3, extra); return a.length ? a : pickFrom(ne50, iso3, extra); };
const out = [], unresolved = [];
const defs = [...UN195.map(([id, i2, name]) => ({ id, i2, name, un: true })), ...OTHER.map(([id, i2, name, al]) => ({ id, i2, name, un: false, al }))];
for (const d of defs) {
  const fs_ = pick(d.id, d.al || []);
  // a feature belongs to a country only when its ADM0_A3 matches (dependencies share the sovereign's SOV_A3, so never use SOV_A3)
  if (!fs_.length) { unresolved.push(d.id); continue; }
  const polys = [];
  for (const f of fs_) {
    const g = f.geometry, parts = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
    for (const p of parts) polys.push({ rings: p.map((r) => r.map(([x, y]) => [r3(x), r3(y)])) });
  }
  for (const p of polys) p.area = Math.abs(area(p.rings[0]));
  let mi = 0; polys.forEach((p, i) => { if (p.area > polys[mi].area) mi = i; });
  const main = polys[mi], xs = main.rings[0].map((p) => p[0]), ys = main.rings[0].map((p) => p[1]);
  const P = fs_[0].properties;
  out.push({
    id: d.id, iso2: d.i2, name: d.name, un: d.un, pop: Math.max(...fs_.map((f) => f.properties.POP_EST || 0)), cont: P.CONTINENT,
    c: cent(main.rings[0]).map(r3), anchor: polylabel(main.rings.map((rg) => rg.map(([x, y]) => proj(x, y)))).map(r3), bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], main: mi,
    area: polys.reduce((s, p) => s + p.area, 0), polys,
  });
}
if (unresolved.length) console.warn('NOT FOUND in Natural Earth:', unresolved.join(' '));
// ---- neighbours: land = shared vertices; sea = another country's coast within SEA deg (straits), islands get their two nearest
const Q = 100, key = (x, y) => Math.round(x * Q) + ',' + Math.round(y * Q);
const owner = new Map(), land = new Map(out.map((c) => [c.id, new Set()]));
for (const c of out) for (const p of c.polys) for (const r of p.rings) for (const [x, y] of r) {
  const k = key(x, y), o = owner.get(k);
  if (o === undefined) owner.set(k, c.id); else if (o !== c.id) { land.get(c.id).add(o); land.get(o).add(c.id); }
}
const CELL = 2, grid = new Map();
const cellOf = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
for (const c of out) for (const p of c.polys) for (const r of p.rings) for (let i = 0; i < r.length; i += 1) { const k = cellOf(r[i][0], r[i][1]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([r[i][0], r[i][1], c.id]); }
const SEA = 0.9, seaD = new Map();   // min distance (deg) between coasts, only pairs closer than SEA
for (const c of out) for (const p of c.polys) for (const r of p.rings) for (let i = 0; i < r.length; i += 3) {
  const [x, y] = r[i], cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const [qx, qy, id] of grid.get((cx + dx) + ',' + (cy + dy)) || []) {
    if (id === c.id) continue; const dist = Math.hypot((qx - x) * Math.cos(y * Math.PI / 180), qy - y); if (dist > SEA) continue;
    const k = c.id < id ? c.id + '|' + id : id + '|' + c.id; if (!(seaD.get(k) <= dist)) seaD.set(k, dist);
  }
}
const UNIDS = new Set(UN195.map((c) => c[0])), byId = new Map(out.map((c) => [c.id, c])), sea = new Map(out.map((c) => [c.id, new Set()]));
for (const [k, dist] of seaD) { const [a, b] = k.split('|'); if (land.get(a).has(b)) continue; sea.get(a).add(b); sea.get(b).add(a); }
const gd = (a, b) => Math.hypot((a.c[0] - b.c[0]) * Math.cos(((a.c[1] + b.c[1]) / 2) * Math.PI / 180), a.c[1] - b.c[1]);
for (const c of out) {   // anything that still has fewer than 2 links (islands) reaches its two nearest countries
  const links = new Set([...land.get(c.id), ...sea.get(c.id)].filter((i) => UNIDS.has(i)));
  if (links.size >= 2) continue;
  const near = out.filter((o) => o.id !== c.id && UNIDS.has(o.id) && !links.has(o.id)).sort((a, b) => gd(c, a) - gd(c, b)).slice(0, 2 - links.size);
  for (const o of near) { sea.get(c.id).add(o.id); sea.get(o.id).add(c.id); }
}
for (const c of out) { c.land = [...land.get(c.id)].filter((i) => UNIDS.has(i)).sort(); c.sea = [...sea.get(c.id)].filter((i) => UNIDS.has(i) && !land.get(c.id).has(i)).sort(); }
const world = { projection: { type: 'naturalEarth1', scale: 225.851, tx: 562.148, ty: 462.157 }, countries: out };
fs.writeFileSync(ROOT + 'data/world-full.json', JSON.stringify(world));
const un = out.filter((c) => c.un);
console.log(`${out.length} places (${un.length} UN), ${(fs.statSync(ROOT + 'data/world-full.json').size / 1e6).toFixed(1)} MB`);
console.log('no links:', un.filter((c) => !c.land.length && !c.sea.length).map((c) => c.id).join(' ') || 'none');
console.log('land links', un.reduce((s, c) => s + c.land.length, 0) / 2, 'sea links', un.reduce((s, c) => s + c.sea.length, 0) / 2);
for (const id of ['VNM', 'LAO', 'THA', 'KHM', 'LSO', 'SOM', 'ETH', 'ISL', 'AUS']) { const c = byId.get(id); console.log(id, 'land:', c.land.join(' '), '| sea:', c.sea.join(' ')); }
