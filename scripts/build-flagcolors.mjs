// node scripts/build-flagcolors.mjs -> data/flag-colors.json
// Renders every flag SVG in Chromium, reads its pixels: avg (flat tint for outlying islands) and up to three dominant colours (the d20 palette).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = new URL('..', import.meta.url).pathname;
const world = JSON.parse(fs.readFileSync(ROOT + 'data/world-full.json', 'utf8'));
const server = http.createServer((q, r) => { const p = path.join(ROOT, 'web', 'flags', path.basename(q.url)); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'image/svg+xml', 'access-control-allow-origin': '*' }); fs.createReadStream(p).pipe(r); }).listen(0);
await new Promise((r) => server.once('listening', r));
const port = server.address().port;
const b = await chromium.launch(), page = await b.newPage();
await page.setContent('<canvas id=c width=160 height=120></canvas>');
const out = {};
for (const c of world.countries) {
  const f = c.iso2 + '.svg'; if (!fs.existsSync(ROOT + 'web/flags/' + f)) { console.warn('no flag file', c.id, f); continue; }
  out[c.id] = await page.evaluate(async (u) => {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = u; await img.decode();
    const cv = document.getElementById('c'), g = cv.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 160, 120); g.drawImage(img, 0, 0, 160, 120);
    const d = g.getImageData(0, 0, 160, 120).data; let r = 0, gg = 0, bb = 0, n = 0; const hist = new Map();
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; r += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | (d[i + 2] >> 5); const h = hist.get(k) || { n: 0, r: 0, g: 0, b: 0 }; h.n++; h.r += d[i]; h.g += d[i + 1]; h.b += d[i + 2]; hist.set(k, h); }
    const dom = [...hist.values()].sort((a, b) => b.n - a.n).map((h) => [Math.round(h.r / h.n), Math.round(h.g / h.n), Math.round(h.b / h.n), h.n / n]);
    const pick = []; for (const c of dom) { if (pick.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 70) && c[3] > 0.03) pick.push(c); if (pick.length === 3) break; }
    return { avg: [Math.round(r / n), Math.round(gg / n), Math.round(bb / n)], dom: pick.map((p) => p.slice(0, 3)) };
  }, `http://127.0.0.1:${port}/${f}`);
}
fs.writeFileSync(ROOT + 'data/flag-colors.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'flags', 'CAN', JSON.stringify(out.CAN), 'USA', JSON.stringify(out.USA), 'IDN', JSON.stringify(out.IDN), 'VNM', JSON.stringify(out.VNM), 'LAO', JSON.stringify(out.LAO));
await b.close(); server.close();
