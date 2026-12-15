// node render.mjs --seed 7 --day 1 [--res 1080] [--jobs 2] [--still 3,9.5,14] [--scenes 0,2] [--handle @name] [--noaudio]
// Renders one episode (= one simulated day). Each scene is its own mp4 (so one scene can be re-rendered alone),
// then they are joined with the concat demuxer (-c copy) and the audio is muxed with -c:v copy.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { loadWorld, simulate } from './src/sim.mjs';
import { buildTimeline, FPS } from './src/timeline.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const seed = +(args.seed || 1), dayNo = +(args.day || 1), res = (+(args.res || 720)) / 1080, jobs = +(args.jobs || 2);
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const outDir = path.resolve(args.out || path.join(ROOT, 'out', `seed${seed}`));
fs.mkdirSync(outDir, { recursive: true });

const world = loadWorld();
const outbreak = simulate(world, { seed, days: dayNo });
if (dayNo > outbreak.days.length) { console.error(`outbreak ended after day ${outbreak.days.length}`); process.exit(1); }
const dayIdx = dayNo - 1, day = outbreak.days[dayIdx];
const tl = buildTimeline(world, outbreak, dayIdx);
const meta = { patientZero: outbreak.patientZero.id, handle: args.handle || '' };
const tag = `day${String(dayNo).padStart(2, '0')}`;
fs.writeFileSync(path.join(outDir, `${tag}.timeline.json`), JSON.stringify({ duration: tl.duration, scenes: tl.scenes.map((s) => ({ type: s.type, t0: s.t0, t1: s.t1 })), sfx: tl.sfx.length }));
fs.writeFileSync(path.join(outDir, `${tag}.day.json`), JSON.stringify(day));
console.log(`seed ${seed} day ${dayNo} [${day.scenario.title}]  ${tl.scenes.length} scenes, ${tl.duration.toFixed(1)}s  (${day.clashes.length} clashes)  patient zero: ${world.byId[meta.patientZero].name}`);

// tiny static server for /web (so the canvas is never cross-origin tainted)
const server = http.createServer((req, rsp) => {
  const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(path.join(ROOT, 'web')) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  const ext = path.extname(p); rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;

const browser = await chromium.launch();
async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1080 * res, height: 1920 * res }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  await page.goto(base);
  await page.evaluate(async (p) => { await window.init(p); }, { world, day, tl: { ...tl }, meta, res });
  return page;
}
const grab = (page, t, fmt) => page.evaluate(([tt, f]) => { window.drawFrame(tt); return document.getElementById('c').toDataURL(f === 'png' ? 'image/png' : 'image/jpeg', 0.92).split(',')[1]; }, [t, fmt]);

if (args.still) {
  const page = await openPage();
  for (const s of String(args.still).split(',')) {
    const t = +s; const b64 = await grab(page, t, 'png');
    const f = path.join(outDir, `${tag}.still-${t.toFixed(2)}.png`); fs.writeFileSync(f, Buffer.from(b64, 'base64')); console.log('wrote', f);
  }
  await browser.close(); server.close(); process.exit(0);
}

// ---- scenes ----
const want = args.scenes ? new Set(String(args.scenes).split(',').map(Number)) : null;
const queue = tl.scenes.map((s, i) => ({ s, i })).filter((x) => !want || want.has(x.i));
const sceneFile = (i) => path.join(outDir, `${tag}.s${String(i).padStart(2, '0')}.mp4`);
const t0wall = Date.now(); let doneFrames = 0; const totalFrames = queue.reduce((n, x) => n + Math.round((x.s.t1 - x.s.t0) * FPS), 0);

async function worker(id) {
  const page = await openPage();
  while (queue.length) {
    const { s, i } = queue.shift();
    const n = Math.round((s.t1 - s.t0) * FPS), tmp = sceneFile(i).replace(/\.mp4$/, '.part.mp4');
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((r) => ff.on('close', r));
    for (let f = 0; f < n; f++) {
      const b64 = await grab(page, s.t0 + f / FPS, 'jpeg');
      if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
      if (++doneFrames % 150 === 0) { const el = (Date.now() - t0wall) / 1000; console.log(`  ${doneFrames}/${totalFrames} frames  ${(doneFrames / el).toFixed(1)} fps  eta ${(((totalFrames - doneFrames) / (doneFrames / el)) / 60).toFixed(1)} min`); }
    }
    ff.stdin.end(); const code = await closed;
    if (code === 0) fs.renameSync(tmp, sceneFile(i)); else { console.error('ffmpeg failed for scene', i); process.exit(1); }
    console.log(`scene ${i} (${s.type}) done`);
  }
  await page.close();
}
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, (_, k) => worker(k)));
await browser.close(); server.close();

// ---- join scenes (+ audio) ----
if (!want) {
  const list = path.join(outDir, `${tag}.concat.txt`);
  fs.writeFileSync(list, tl.scenes.map((_, i) => `file '${sceneFile(i)}'`).join('\n'));
  const silent = path.join(outDir, `${tag}.silent.mp4`);
  let r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
  const wav = path.join(outDir, `${tag}.wav`), final = path.join(outDir, `${tag}.mp4`);
  if (!args.noaudio) {
    r = spawnSync('node', [path.join(ROOT, 'src/audio.mjs'), '--seed', String(seed), '--day', String(dayNo), '--out', wav], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(1);
    r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final + '.part.mp4'], { stdio: 'inherit' });
    if (r.status === 0) fs.renameSync(final + '.part.mp4', final);
  } else fs.copyFileSync(silent, final);
  console.log('FINAL', final, ((Date.now() - t0wall) / 60000).toFixed(1), 'min');
}
