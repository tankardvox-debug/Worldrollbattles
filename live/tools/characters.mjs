// node live/tools/characters.mjs [--out live/out/characters]
// v11 item 26 / v11.1: one contact sheet per country that has its own design (UK, USA, Poland, Slovakia, Turkey, Israel, Singapore, Nepal), one overview of all of them, and `community-style.png`:
// the owner's reference pictures drawn next to the build (the cross-and-tick body picture, the Nepal ball, the USA sunglasses) and twelve ordinary flags in the community body.
// Every picture on every sheet shows the DESIGN (no plain comparison ball: that confused the owner). Each sheet: five faces at match-up size, the HUD / pool / standings sizes, sweat and trembling, the replay look.
// The balls are drawn by the stream's own code (web/balls.js through the live stage), not a mock-up.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), OUT = path.resolve(args.out && args.out !== true ? args.out : path.join(ROOT, 'live/out/characters')); fs.mkdirSync(OUT, { recursive: true });
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), world = J('data/world-full.json'), colors = J('data/flag-colors.json');
const REFS = path.join(ROOT, 'docs/character-refs'), ref = (n) => (fs.existsSync(path.join(REFS, n)) ? 'data:image/png;base64,' + fs.readFileSync(path.join(REFS, n)).toString('base64') : null);
const DESIGNED = [['GBR', 'United Kingdom: top hat (a little bigger than usual, no red) and a monocle', null], ['USA', 'United States: big black sunglasses, never any eyes', 'usa-sunglasses-reference.png'], ['POL', 'Poland: colours reversed (upside down)', null], ['SVK', 'Slovakia: an eye patch that is the crest from its flag, the other eye open', null], ['TUR', 'Turkey: a fez', null], ['ISR', 'Israel: a cube', null], ['SGP', 'Singapore: a triangle', null], ['NPL', 'Nepal: its flag shape, with an open mouth of teeth', 'nepal-ball-reference.png']];
const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-c-')), log: () => {} }), base = `http://127.0.0.1:${bridge.port}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
await page.goto(`${base}/live/stage/stage.html`); await page.evaluate((p) => window.LS.init(p), { world, colors, res: 1, warm: false });

const save = (name, url) => { fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64')); return name; };
const sheet = async (list, name, W, H, cols) => save(name, await page.evaluate(async ({ list, W, H, cols }) => {
  const CB = window.CB, M = CB.Map, cv = document.getElementById('c'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const img = (u) => new Promise((r) => { if (!u) return r(null); const i = new Image(); i.onload = () => r(i); i.src = u; });
  const ball = (id, x, y, R, o = {}) => CB.drawBall(g, x, y, R, M.byId[id] ? M.byId[id].flag : null, { id, color: '#888', ...o });
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, W, H);
  const cw = W / cols, rowsN = Math.ceil(list.length / cols), ch = H / rowsN;
  for (let k = 0; k < list.length; k++) {
    const [id, title, refUrl] = list[k], R0 = await img(refUrl), cx0 = (k % cols) * cw, cy0 = Math.floor(k / cols) * ch; g.save(); g.beginPath(); g.rect(cx0 + 4, cy0 + 4, cw - 8, ch - 8); g.clip(); g.fillStyle = '#121c30'; g.fillRect(cx0 + 4, cy0 + 4, cw - 8, ch - 8);
    CB.text(g, title, cx0 + 16, cy0 + 34, { size: 24, weight: 800, fill: '#fff' });
    const faces = ['angry', 'shocked', 'worried', 'mildhappy', 'neutral'], big = Math.min(cw / 11, ch / 5.2), top = cy0 + 70 + big * 1.25;
    faces.forEach((f, i) => ball(id, cx0 + 16 + big * 1.3 + i * big * 2.6, top, big, { face: f, gx: i === 1 ? -0.8 : i === 2 ? 0.6 : 0, sweat: i === 2 }));
    CB.text(g, 'FIVE FACES, MATCH-UP SIZE', cx0 + 16, top + big * 1.3 + 30, { size: 18, weight: 800, fill: '#9fb4d0', spacing: 2 });
    const y2 = top + big * 1.3 + 30 + 24 + 52, sizes = [64, 40, 30, 22];
    let x = cx0 + 16 + 72; sizes.forEach((R) => { ball(id, x, y2 + 10, R, { face: R > 30 ? 'angry' : 'none' }); x += R * 2 + 26; });
    CB.text(g, 'FIGHT PANEL, HUD, POOL GRID, STANDINGS', cx0 + 16, y2 + 90, { size: 18, weight: 800, fill: '#9fb4d0', spacing: 2 });
    const x3 = x + 40; ball(id, x3 + 20, y2 + 6, 70, { face: 'ohno', sweat: true, rot: 0.1, dx: 3 }); CB.text(g, 'TREMBLE + SWEAT', x3 - 40, y2 + 110, { size: 16, weight: 800, fill: '#9fb4d0', spacing: 2 });
    const x4 = x3 + 190; g.save(); ball(id, x4 + 20, y2 + 6, 70, { face: 'angry' }); g.globalCompositeOperation = 'saturation'; g.fillStyle = 'hsl(210,0%,50%)'; g.globalAlpha = 0.5; g.fillRect(x4 - 80, y2 - 90, 200, 200); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = 'rgba(30,86,200,0.26)'; g.fillRect(x4 - 80, y2 - 90, 200, 200); g.restore();
    CB.text(g, 'REPLAY LOOK', x4 - 30, y2 + 110, { size: 16, weight: 800, fill: '#9fb4d0', spacing: 2 });
    if (R0) { const rh = Math.min(ch - 100, 230), rw = R0.width * rh / R0.height, rx = cx0 + cw - rw - 24, ry = cy0 + 60; g.fillStyle = '#fff'; g.fillRect(rx - 6, ry - 6, rw + 12, rh + 12); g.drawImage(R0, rx, ry, rw, rh); CB.text(g, 'YOUR PICTURE', rx, ry + rh + 30, { size: 16, weight: 800, fill: '#ffd166', spacing: 2 }); }
    g.restore();
  }
  return cv.toDataURL('image/png');
}, { list: list.map(([a, b, c]) => [a, b, c ? ref(c) : null]), W, H, cols }));

// community-style.png: the cross-and-tick picture beside the build, the Nepal and USA pictures beside the build, and twelve ordinary flags in the community body
const community = async () => save('community-style.png', await page.evaluate(async ({ tick, nepal, usa, faces }) => {
  const CB = window.CB, M = CB.Map, cv = document.getElementById('c'); cv.width = 1920; cv.height = 1080; const g = cv.getContext('2d');
  const img = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const [T, N, U, FA] = await Promise.all([img(tick), img(nepal), img(usa), img(faces)]);
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, 1920, 1080);
  const lab = (t, x, y, c = '#9fb4d0') => CB.text(g, t, x, y, { size: 22, weight: 800, fill: c, spacing: 2 });
  const ball = (id, x, y, R, o = {}) => CB.drawBall(g, x, y, R, M.byId[id] ? M.byId[id].flag : null, { id, color: '#888', ...o });
  const panel = (x, y, w, h) => { g.fillStyle = '#121c30'; g.fillRect(x, y, w, h); };
  // 1 the cross-and-tick picture and the build
  panel(10, 10, 940, 520); lab('YOUR PICTURE: CROSS = NO, TICK = YES', 30, 44, '#ffd166'); g.fillStyle = '#fff'; g.fillRect(24, 60, 560, 396); g.drawImage(T, 24, 60, 560, 396);
  lab('THE BUILD (live show)', 610, 90); ball('FRA', 780, 300, 150, { face: 'neutral' }); lab('wider than tall,', 610, 455); lab('flatter underneath,', 610, 485); lab('small thin-lined eyes', 610, 515);
  // 2 Nepal
  panel(970, 10, 940, 520); lab('YOUR PICTURE: NEPAL', 990, 44, '#ffd166'); g.fillStyle = '#fff'; g.fillRect(984, 60, 400, 400); g.drawImage(N, 990, 66, 388, 388); lab('THE BUILD', 1430, 90); ball('NPL', 1640, 300, 130, { face: 'angry' });
  // 3 USA
  panel(10, 550, 940, 520); lab('YOUR PICTURE: USA', 30, 584, '#ffd166'); g.fillStyle = '#fff'; g.fillRect(24, 600, 280, 280); g.drawImage(U, 30, 606, 268, 268); lab('THE BUILD (no eyes, ever)', 340, 630); ball('USA', 520, 780, 130, { face: 'angry' }); ball('USA', 790, 780, 70, { face: 'happy' });
  // 4 twelve ordinary flags
  panel(970, 550, 940, 520); lab('EVERY OTHER COUNTRY: THE SAME BODY AND EYES', 990, 584); const ids = ['DEU', 'FRA', 'BRA', 'JPN', 'ITA', 'CAN', 'ESP', 'KOR', 'MEX', 'IND', 'EGY', 'NGA'], fs_ = ['angry', 'neutral', 'worried', 'mildhappy', 'shocked', 'happy'];
  ids.forEach((id, i) => ball(id, 1060 + (i % 6) * 150, 700 + Math.floor(i / 6) * 170, 62, { face: fs_[i % 6] }));
  lab('YOUR EXPRESSION SHEET SET, SAME EYES', 990, 1040); return cv.toDataURL('image/png');
}, { tick: ref('community-shape-reference-x-and-tick.png'), nepal: ref('nepal-ball-reference.png'), usa: ref('usa-sunglasses-reference.png'), faces: ref('expression-sheet-reference.png') }));

// USA-looking.png (v11.2): does the USA look to the side like the other balls do? Left, front and right, big, with an ordinary ball beside each to show the same look
const usaLooking = async () => save('USA-looking.png', await page.evaluate(async () => {
  const CB = window.CB, M = CB.Map, cv = document.getElementById('c'); cv.width = 1500; cv.height = 640; const g = cv.getContext('2d'); g.fillStyle = '#121c30'; g.fillRect(0, 0, 1500, 640);
  const ball = (id, x, y, R, o = {}) => CB.drawBall(g, x, y, R, M.byId[id] ? M.byId[id].flag : null, { id, color: '#888', ...o });
  CB.text(g, 'United States: the sunglasses turn to look to the side, as the other balls\' eyes do', 20, 36, { size: 26, weight: 800, fill: '#fff' });
  [[-1, 'LOOKING LEFT'], [0, 'FRONT'], [1, 'LOOKING RIGHT']].forEach(([gx, t], i) => { const cx = 250 + i * 500; ball('USA', cx, 230, 150, { face: 'angry', gx }); ball('FRA', cx, 520, 90, { face: 'angry', gx }); CB.text(g, t, cx, 96, { size: 22, weight: 800, fill: '#9fb0d0', align: 'center', spacing: 3 }); });
  return cv.toDataURL('image/png');
}));

const made = [];
for (const [id, title, r] of DESIGNED) made.push(await sheet([[id, title, r]], `${id}.png`, 1800, 620, 1));
made.push(await sheet(DESIGNED, 'characters-overview.png', 3600, 2480, 2));
made.push(await community());
made.push(await usaLooking());
console.log(`wrote ${made.length} images to ${OUT}: ${made.join(', ')}`);
await browser.close(); process.exit(0);
