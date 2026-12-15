// node scripts/dbg-frames.mjs <seed> <from_frame> <to_frame>   draws every frame in the range and reports the first one that throws, with its scene state
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '/home/claude/outbreak/src/load-world.mjs';
import { simulateBomb } from '/home/claude/outbreak/src/bomb-sim.mjs';
import { buildBombFilm } from '/home/claude/outbreak/src/film-bomb.mjs';
const [seed, f0, f1] = process.argv.slice(2).map(Number);
const ROOT = '/home/claude/outbreak/', world = loadWorld(), colors = loadColors(), film = buildBombFilm(world, simulateBomb(world, { seed }));
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'bomb.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200); rsp.end(fs.readFileSync(p)); }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:${server.address().port}/bomb.html`);
await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
const bad = await page.evaluate(([a, b]) => { const order = []; for (let f = a; f < b; f++) order.push(f); order.sort((x, y) => ((x * 7919) % 101) - ((y * 7919) % 101)); for (const f of order) { const t = f / 30; try { window.drawFrame(t); } catch (e) { const s = window.FilmTimeline.stateAt(t); return { f, t, msg: e.message, markers: s.markers, bombs: s.panel && s.panel.bombs, balls: s.panel && s.panel.balls && s.panel.balls.map((x) => ({ id: x.id, bomb: x.bomb })) }; } } return null; }, [f0, f1]);
console.log(JSON.stringify(bad, null, 1)); await browser.close(); server.close();
