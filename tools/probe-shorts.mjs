// probe the film state per beat for the 9:16 composer (not part of the pipeline)
import path from 'node:path'; import http from 'node:http'; import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '../src/load-world.mjs';
import { buildZombieFilm } from '../src/film-zombie.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const world = loadWorld(), colors = loadColors(), film = buildZombieFilm(world, { part: 1 });
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'zombie.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:${server.address().port}/zombie.html`); await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
const rows = await page.evaluate((beats) => beats.map((b, i) => { const out = []; for (const f of [0.25, 0.6, 0.9]) { const t = b.t0 + f * (b.t1 - b.t0), S = window.FilmTimeline.stateAt(t);
  const cam = S.cam ? [Math.round(S.cam.x), Math.round(S.cam.y), +S.cam.z.toFixed(2)] : null, balls = S.set ? S.set.balls.map((q) => [q.x ?? 960, q.y ?? 548, q.R ?? 108]) : S.duel ? S.duel.ships.map((q) => [Math.round(q.x), Math.round(q.y)]) : null;
  out.push({ f, kind: S.kind, cam, balls, np: (S.pills || []).length, right: (S.pills || []).filter((p) => p.right != null).length, ys: (S.pills || []).map((p) => Math.round(p.y)), sz: (S.pills || []).map((p) => p.size), rules: !!S.rules, act: !!S.act, end: !!S.endcard, title: !!(S.title && S.title.a > 0), mapcam: S.map ? [+S.map.cam.x?.toFixed?.(0), +S.map.cam.y?.toFixed?.(0), +S.map.cam.z?.toFixed?.(2)] : null, marks: S.map ? S.map.marks.length : null }); } return { i, type: b.type, tag: b.tag, t0: b.t0, out }; }), film.beats.map((b) => ({ type: b.type, tag: b.tag, t0: b.t0, t1: b.t1 })));
for (const r of rows) console.log(r.i, r.type, r.tag, r.t0.toFixed(0), JSON.stringify(r.out.map((o) => ({ k: o.kind, cam: o.cam, balls: o.balls, np: o.np, rt: o.right, ys: o.ys.length ? [o.ys[0], o.ys.at(-1)] : undefined, sz: o.sz[0], rules: o.rules || undefined, act: o.act || undefined, end: o.end || undefined, mc: o.mapcam, mk: o.marks }))).slice(0, 700));
await browser.close(); server.close();
