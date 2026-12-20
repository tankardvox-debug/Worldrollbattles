// node tools/cod-still.mjs state.json out.png [t]   draws one hand-made state with the Cod Wars scene composer (look development and tests)
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '../src/load-world.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [stateFile, out, tt] = process.argv.slice(2);
const world = loadWorld(), colors = loadColors();
const server = http.createServer((req, rsp) => { const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'cod.html'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); } rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.error('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/cod.html`);
await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film: null, res: 1 });
// states may use {"$ball":"ISL"} placeholders: replaced in the page with the flag and colours
const S = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
const b64 = await page.evaluate(([S, t]) => {
  const fix = (o) => { if (Array.isArray(o)) return o.forEach(fix); if (o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype) { if (o.ball && o.ball.id) { const c = CB.Map.byId[o.ball.id]; o.ball.flag = c.flag; o.ball.color = CB.rgba(c.col.avg); } if (o.stripesOf) { o.stripes = CB.hullStripes(CB.Map.byId[o.stripesOf].col); } for (const k of Object.keys(o)) if (k !== 'flag') fix(o[k]); } };
  fix(S); window.drawScene(S, t); return document.getElementById('c').toDataURL('image/png').split(',')[1]; }, [S, +(tt || 3)]);
fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log('wrote', out); await browser.close(); server.close();
