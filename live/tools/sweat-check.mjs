// node live/tools/sweat-check.mjs [--out live/out/sweat]
// v11 item 13: the sweat drop must never sit behind (or touch) an eye. For EVERY face in CB.FACES at every gaze the stage uses (looking left, straight, right; up and down too), the real drawBall is drawn with the drop on and
// off; the pixels the drop adds are compared with the pixels of the eyes (grown by 2 px). Any shared pixel fails the run. Also writes a contact sheet: every face with sweat on, looking right (drop on the left) and looking left.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), OUT = path.resolve(args.out && args.out !== true ? args.out : path.join(ROOT, 'live/out/sweat')); fs.mkdirSync(OUT, { recursive: true });
const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-sw-')), log: () => {} }), base = `http://127.0.0.1:${bridge.port}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
await page.goto(`${base}/live/stage/stage.html`);
const res = await page.evaluate(() => {
  const CB = window.CB, R = 100, N = 320, faces = CB.FACES.concat(['dot']), mk = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let MODE = 'circle';   // v11.1: measured twice, with the old round ball (no id, the films) and with the community ball (an id, the live show)
  const eyes = (f, gx, gy) => { const c = mk(), g = c.getContext('2d'); g.translate(N / 2, N / 2); CB.drawEyes(g, f, R, gx, gy, { community: MODE === 'community' }); return g.getImageData(0, 0, N, N).data; };
  const ball = (f, gx, gy, sweat) => { const c = mk(), g = c.getContext('2d'); CB.drawBall(g, N / 2, N / 2, R, null, { face: 'none', gx, gy, sweat, color: '#888', id: MODE === 'community' ? 'FRA' : undefined }); return g.getImageData(0, 0, N, N).data; };
  const grow = (m, r) => { const out = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m[(y * N + x) * 4 + 3] > 20) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < N && xx >= 0 && xx < N) out[yy * N + xx] = 1; } return out; };
  const bad = []; let combos = 0, dropPx = 0;
  let off, on0, onR, onL; const prep = () => { off = ball('x', 0, 0, false); on0 = ball('x', 0, 0, true); onR = ball('x', 1, 0, true); onL = ball('x', -1, 0, true); };
  const diff = (a, b) => { const d = new Uint8Array(N * N); let n = 0; for (let i = 0; i < N * N; i++) { const k = i * 4; if (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 30) { d[i] = 1; n++; } } return { d, n }; };
  const dropFor = (gx) => diff(gx > 0 ? onR : gx < 0 ? onL : on0, off);
  for (const mode of ['circle', 'community']) { MODE = mode; prep(); for (const f of faces) for (const gx of [-1, 0, 1]) for (const gy of [-1, 0, 1]) { combos++; const drop = dropFor(gx); dropPx = drop.n; const e = grow(eyes(f, gx, gy), 2); let hit = false; for (let i = 0; i < N * N; i++) if (drop.d[i] && e[i]) { hit = true; break; } if (hit) bad.push(`${mode}: ${f} gaze ${gx},${gy}`); } }
  MODE = 'community'; prep();
  // the contact sheet
  const S = mk(1500, 900), g = S.getContext('2d'); g.fillStyle = '#1b1218'; g.fillRect(0, 0, 1500, 900); g.font = '15px sans-serif';
  faces.forEach((f, i) => { const col = i % 10, row = Math.floor(i / 10), x = 75 + col * 148, y = 90 + row * 290; for (const [k, gx] of [[0, 1], [1, -1]]) { const yy = y + k * 130, tr = [[0, 0], [3, -2], [-3, 2]][(i + k) % 3]; CB.drawBall(g, x + tr[0], yy + tr[1], 56, null, { face: f, gx, sweat: true, color: '#c9a227' }); } g.fillStyle = '#ddd'; g.textAlign = 'center'; g.fillText(f, x, y + 218); });
  return { combos, bad, faces: faces.length, dropPx, sheet: S.toDataURL('image/png') };
});
fs.writeFileSync(path.join(OUT, 'sweat-faces.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
await browser.close(); bridge.close();
console.log(`${res.faces} faces x 9 gazes = ${res.combos} combinations, the drop is ${res.dropPx} px at R=100: ${res.bad.length ? 'OVERLAPS: ' + res.bad.slice(0, 12).join(', ') : 'no eye pixel touches it'}. Sheet: ${path.relative(ROOT, path.join(OUT, 'sweat-faces.png'))}`);
process.exit(res.bad.length ? 1 : 0);
