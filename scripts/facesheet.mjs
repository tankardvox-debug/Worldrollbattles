// face contact sheet: every face in CB.FACES on a ball (default Laos flag), labelled. usage: node scripts/facesheet.mjs /tmp/faces.png [sweat]
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '/home/claude/outbreak/src/load-world.mjs';
import { simulateBomb } from '/home/claude/outbreak/src/bomb-sim.mjs';
import { buildBombFilm } from '/home/claude/outbreak/src/film-bomb.mjs';
const ROOT = '/home/claude/outbreak/', world = loadWorld(), colors = loadColors(), film = buildBombFilm(world, simulateBomb(world, { seed: 7 }));
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'bomb.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200); rsp.end(fs.readFileSync(p)); }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/bomb.html`);
await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
const out = await page.evaluate(async (sweat) => {
  const cv = document.createElement('canvas'); cv.width = 1900; cv.height = 900; const g = cv.getContext('2d'); g.fillStyle = '#0d0a12'; g.fillRect(0, 0, 1900, 900);
  const faces = CB.FACES; const cols = 9, R = 70;
  faces.forEach((f, i) => { const x = 110 + (i % cols) * 205, y = 100 + Math.floor(i / cols) * 215; CB.drawBall(g, x, y, R, null, { face: f, color: '#2a4d9a', sweat, gx: 0 }); g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText(f, x, y + R + 28); });
  return cv.toDataURL('image/png');
}, process.argv[3] === 'sweat');
fs.writeFileSync(process.argv[2] || '/tmp/faces.png', Buffer.from(out.split(',')[1], 'base64')); await browser.close(); server.close(); console.log('ok');
