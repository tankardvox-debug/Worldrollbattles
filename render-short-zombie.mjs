// node render-short-zombie.mjs --still 12,40 [--label "PATIENT ZERO  ·  PART 1  ·  1 OF 11"] [--part 1]      9:16 stills (PNG) of single moments
// node render-short-zombie.mjs [--plan docs/shorts-plan-zombie-p1.json] [--only 1,2] [--jobs 2] [--mib 28.5]   the shorts (1080x1920, 30 fps), each under --mib MiB, with the film's own sound
// The plan comes from tools/plan-shorts-zombie.mjs. The picture is the film's own frame re-composed for a phone (web/film-zombie2.js SC.drawShort); colour path and sound are the same as the long film.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from './src/load-world.mjs';
import { buildZombieFilm, FPS } from './src/film-zombie.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const PART = +(args.part || 1), jobs = +(args.jobs || 2), MIB = +(args.mib || 28.5);
const ROOT = path.dirname(new URL(import.meta.url).pathname), outDir = path.resolve(args.out || path.join(ROOT, 'out', `zombie-p${PART}`, 'shorts'));
fs.mkdirSync(outDir, { recursive: true });
const world = loadWorld(), colors = loadColors(), film = buildZombieFilm(world, { part: PART });
const plan = JSON.parse(fs.readFileSync(path.resolve(args.plan || path.join(ROOT, 'docs/shorts-plan-zombie-p1.json')), 'utf8')), N = plan.length;
const server = http.createServer((req, rsp) => {
  const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'zombie.html');
  if (!p.startsWith(path.join(ROOT, 'web')) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream', 'access-control-allow-origin': '*' }); fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/zombie.html`, browser = await chromium.launch();
async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.goto(base); await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res: 1 });
  return page;
}
const grab = (page, t, o, fmt) => page.evaluate(([tt, oo, f]) => { window.drawShortFrame(tt, oo); return window.shortCanvas.toDataURL(f === 'png' ? 'image/png' : 'image/jpeg', 0.95).split(',')[1]; }, [t, o, fmt]);

if (args.still) {
  const page = await openPage();
  for (const s of String(args.still).split(',')) { const t = +s, f = path.join(outDir, `still-${t.toFixed(2)}.png`); fs.writeFileSync(f, Buffer.from(await grab(page, t, { part: args.label || `PATIENT ZERO  ·  PART ${PART}  ·  1 OF ${N}` }, 'png'), 'base64')); console.log('wrote', f); }
  await browser.close(); server.close(); process.exit(0);
}

const only = args.only ? String(args.only).split(',').map(Number) : null, queue = plan.filter((s) => !only || only.includes(s.n)).filter((s) => !(args.resume && fs.existsSync(path.join(outDir, `Patient-Zero-Part-${PART}_short-${String(s.n).padStart(2, '0')}.mp4`))));
const nameOf = (s) => `Patient-Zero-Part-${PART}_short-${String(s.n).padStart(2, '0')}`;
async function encode(page, s, maxrateK, crf) {
  const f0 = Math.round(s.t0 * FPS), f1 = Math.round(s.t1 * FPS), silent = path.join(outDir, nameOf(s) + '.silent.mp4'), part = `PATIENT ZERO  ·  PART ${PART}  ·  ${s.n} OF ${N}`;
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-maxrate', `${maxrateK}k`, '-bufsize', `${maxrateK * 2}k`, '-r', String(FPS), '-g', '60', '-bf', '3', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((r) => ff.on('close', r));
  for (let f = f0; f < f1; f++) {
    const b64 = await grab(page, f / FPS, { part, end: s.t1 }, 'jpeg');
    if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); if (await closed) { console.error('ffmpeg failed for short', s.n); process.exit(1); }
  return silent;
}
async function worker() {
  const page = await openPage();
  while (queue.length) {
    const s = queue.shift(), dur = s.t1 - s.t0, wav = path.join(outDir, nameOf(s) + '.wav'), final = path.join(outDir, nameOf(s) + '.mp4');
    if (spawnSync('node', [path.join(ROOT, 'src/audio-zombie.mjs'), '--part', String(PART), '--from', String(s.t0), '--to', String(s.t1), '--out', wav, '--fadeout', '2.5'], { stdio: 'inherit' }).status !== 0) process.exit(1);
    let maxrate = Math.floor((MIB * 8 * 1024 / dur - 130) * 0.92), crf = 22, mib = 1e9, silent;
    for (let tryN = 0; tryN < 3 && mib > MIB; tryN++) {
      silent = await encode(page, s, maxrate, crf);
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', final], { stdio: 'inherit' });
      if (r.status !== 0) process.exit(1);
      mib = fs.statSync(final).size / 1048576; if (mib > MIB) { console.log(`short ${s.n}: ${mib.toFixed(1)} MiB is over ${MIB}, lowering the bitrate`); maxrate = Math.floor(maxrate * 0.8); crf += 3; }
    }
    fs.rmSync(silent, { force: true }); fs.rmSync(wav, { force: true });
    console.log(`SHORT ${s.n}: ${final}  ${dur.toFixed(1)} s  ${mib.toFixed(1)} MiB`);
  }
  await page.close();
}
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, () => worker()));
await browser.close(); server.close();
console.log('shorts done');
