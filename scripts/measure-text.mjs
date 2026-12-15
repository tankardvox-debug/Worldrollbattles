// node scripts/measure-text.mjs  — text widths in the page font for a few sizes (to calibrate bubble text against the reference)
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '/home/claude/outbreak/src/load-world.mjs';
import { simulateBomb } from '/home/claude/outbreak/src/bomb-sim.mjs';
import { buildBombFilm } from '/home/claude/outbreak/src/film-bomb.mjs';
const ROOT = '/home/claude/outbreak/', world = loadWorld(), colors = loadColors(), film = buildBombFilm(world, simulateBomb(world, { seed: 7 }));
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'bomb.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200); rsp.end(fs.readFileSync(p)); }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:${server.address().port}/bomb.html`);
await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
const out = await page.evaluate(() => { const g = document.createElement('canvas').getContext('2d'); const T = { 'Is it meant to tick like that?': 302, 'Nope! Not today!': 191, 'Somalia has a new hat.': 257, 'It is warm.': 117, 'Oh. Is that a bomb?': 217 }; return Object.entries(T).map(([s, ref]) => [s, ref, [20, 21, 22, 23, 24].map((z) => +CB.measure(g, s, { size: z, weight: 700 }).toFixed(1))]); });
for (const r of out) console.log(r[0].padEnd(34), 'ref', r[1], 'sizes 20-24:', r[2].join(' '));
await browser.close(); server.close();
