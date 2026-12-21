// node tools/emote-sheet.mjs [t1,t2]  -> out/cuba1968/emote-sheet-<t>.png : every emotion effect on a plain background (a check card, not part of the film)
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '../src/load-world.mjs';
import { buildCubaFilm } from '../src/film-cuba.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), outDir = path.join(ROOT, 'out', 'cuba1968'); fs.mkdirSync(outDir, { recursive: true });
const world = loadWorld(), colors = loadColors(), film = buildCubaFilm(world, {});
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'cuba.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/cuba.html`); await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
for (const t of String(process.argv[2] || '2.35').split(',').map(Number)) {
  const png = await page.evaluate((tt) => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), CB = window.CB, CU = window.CU; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgb(18,40,60)'; g.fillRect(0, 0, 1920, 1080);
    CB.emote.t = tt; CB.emote.on = true;
    const faces = ['snapping', 'angry', 'shocked', 'takenaback', 'ohno', 'worried', 'extrasad', 'sadconf', 'dead', 'laughing', 'insane', 'disgusted', 'grin', 'happy', 'neutral', 'doubting'], ids = ['CUB', 'FRA', 'UKR', 'BRA', 'JPN', 'ITA', 'MEX', 'EGY', 'DEU', 'POL', 'KEN', 'IND', 'CAN', 'ARG', 'ESP', 'TUR'];
    faces.forEach((f, i) => { const cx = 240 + (i % 4) * 480, cy = 150 + Math.floor(i / 4) * 270, c = CU.who(ids[i]);
      CB.drawBall(g, cx, cy + 8, 72, c.flag, { id: ids[i], face: f, gx: 0, gy: 0, color: CB.rgba(c.col.avg) });
      CB.text(g, f.toUpperCase(), cx, cy + 118, { size: 24, weight: 800, spacing: 4, align: 'center', fill: 'rgb(150,214,255)' }); });
    return cv.toDataURL('image/png').split(',')[1];
  }, t);
  const f = path.join(outDir, `emote-sheet-${t.toFixed(2)}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log('wrote', f);
}
await browser.close(); server.close();
