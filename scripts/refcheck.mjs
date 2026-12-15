// node scripts/refcheck.mjs <states.json> <outdir>   renders hand-built scene states (the moments of the reference frames) to PNG for pixel comparison.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = new URL('..', import.meta.url).pathname;
const [statesFile, outDir] = [process.argv[2], process.argv[3] || '/tmp/refcheck'];
fs.mkdirSync(outDir, { recursive: true });
const world = JSON.parse(fs.readFileSync(ROOT + 'data/world-full.json', 'utf8')), colors = JSON.parse(fs.readFileSync(ROOT + 'data/flag-colors.json', 'utf8'));
const states = JSON.parse(fs.readFileSync(statesFile, 'utf8'));
const server = http.createServer((req, rsp) => {
  const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'bomb.html');
  if (!p.startsWith(path.join(ROOT, 'web')) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.error('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/bomb.html`);
await page.evaluate(async (a) => { await window.init(a); }, { world, colors, film: null, res: 1 });
for (const [name, S] of Object.entries(states)) {
  const b64 = await page.evaluate(([s, t]) => { window.drawScene(s, t); return document.getElementById('c').toDataURL('image/png').split(',')[1]; }, [S, S.t || 0]);
  fs.writeFileSync(path.join(outDir, name + '.png'), Buffer.from(b64, 'base64')); console.log('wrote', name);
}
await browser.close(); server.close();
