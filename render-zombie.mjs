// node render-zombie.mjs --still 5,10,14           stills (PNG) of single moments | --clip 15 --name preview  the 15 s preview with audio | (no flags) the whole film. Same flags and the same ENCODER COLOUR PATH as render-cod.mjs.
// node render-zombie.mjs --seed 7 --cuts 0-6,52-58 --name preview   a montage preview made of real ranges of the film (seconds), with audio
// node render-zombie.mjs --seed 7 --clip 15 [--from 0]              any clip
// node render-zombie.mjs --seed 7 [--jobs 2] [--resume]             the full film, resumable ~30 s chunks, joined at the end
// other flags: --noaudio --nosub --res 1080 --chunk 30 --crf 26 --maxrate 6000 --preset medium --mib 27.5 (pack parts under that size instead of one joined file) --out dir --perf t0,t1
// The ENCODER COLOUR PATH below must never change: full-range JPEG frames are mapped to TV range with accurate rounding, tagged BT.709 (the default swscale matrix is BT.601; the reference previews have exactly that quirk).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from './src/load-world.mjs';
import { buildZombieFilm, FPS } from './src/film-zombie.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const SEED = +(args.seed || 1968), jobs = +(args.jobs || 2), res = (+(args.res || 1080)) / 1080, chunkLen = +(args.chunk || 30);
const ROOT = path.dirname(new URL(import.meta.url).pathname), outDir = path.resolve(args.out || path.join(ROOT, 'out', `zombie-p${args.part || 1}${args.preview ? '-preview' : ''}`));
fs.mkdirSync(outDir, { recursive: true });
const world = loadWorld(), colors = loadColors(), film = buildZombieFilm(world, { part: +(args.part || 1), preview: !!args.preview });
const endBeat = film.beats.find((b) => b.type === 'end');
// ranges to render: --cuts "a-b,c-d" | --clip N [--from T] | --from/--to | the whole film
let ranges;
if (args.cuts) ranges = String(args.cuts).split(',').map((r) => r.split('-').map(Number));
else { const T0 = +(args.from || 0), T1 = Math.min(film.duration, args.clip ? T0 + +args.clip : +(args.to || (args.nosub && endBeat ? endBeat.t1 : film.duration))); ranges = [[T0, T1]]; }
fs.writeFileSync(path.join(outDir, 'film.json'), JSON.stringify({ seed: SEED, duration: film.duration, report: film.report, acts: film.acts, beats: film.beats.map((b) => ({ type: b.type, id: b.id, t0: b.t0, t1: b.t1 })) }));
console.log(`seed ${SEED}: ${film.duration.toFixed(1)} s (${(film.duration / 60).toFixed(1)} min), ${film.beats.length} beats; render ${ranges.map((r) => r.join('-')).join(', ')}`);

const server = http.createServer((req, rsp) => {
  const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'zombie.html');
  if (!p.startsWith(path.join(ROOT, 'web')) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream', 'access-control-allow-origin': '*' }); fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/zombie.html`, browser = await chromium.launch();
async function openPage() {
  const page = await browser.newPage({ viewport: { width: Math.round(1920 * res), height: Math.round(1080 * res) }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('CONSOLE', m.type(), m.text()); });
  await page.goto(base); await page.evaluate(async (p) => { await window.init(p); }, { world, colors, film, res });
  return page;
}
const grab = (page, t, fmt) => page.evaluate(([tt, f]) => { window.drawFrame(tt); return document.getElementById('c').toDataURL(f === 'png' ? 'image/png' : 'image/jpeg', 0.97).split(',')[1]; }, [t, fmt]);

if (args.still) {
  const page = await openPage(); if (args.dbg) await page.evaluate(() => { window.__dbgcam = true; });
  for (const s of String(args.still).split(',')) { const t = +s, f = path.join(outDir, `still-${t.toFixed(2)}.png`); fs.writeFileSync(f, Buffer.from(await grab(page, t, 'png'), 'base64')); console.log('wrote', f); }
  await browser.close(); server.close(); process.exit(0);
}
if (args.perf) {
  const page = await openPage(), [p0, p1] = String(args.perf).split(',').map(Number);
  for (let f = Math.round(p0 * FPS); f < Math.round(p1 * FPS); f++) { const t0 = Date.now(); await grab(page, f / FPS, 'jpeg'); if (f % 15 === 0) console.log(`t=${(f / FPS).toFixed(2)}  ${Date.now() - t0} ms`); }
  await browser.close(); server.close(); process.exit(0);
}

// ---- plan chunks (each range is cut at beat boundaries near chunkLen so a resumed render never redoes much)
const cutPts = new Set(); for (const b of film.beats) cutPts.add(+b.t0.toFixed(4));
const chunks = [];
ranges.forEach(([a, b], ri) => {
  const pts = [a, ...[...cutPts].filter((x) => x > a + 1e-6 && x < b - 1e-6).sort((x, y) => x - y), b]; let s = a;
  for (let k = 1; k < pts.length; k++) { if (pts[k] - s >= chunkLen - 1e-6 || k === pts.length - 1) { const n = Math.max(1, Math.round((pts[k] - s) / chunkLen)); for (let j = 0; j < n; j++) chunks.push({ ri, f0: Math.round((s + (pts[k] - s) * j / n) * FPS), f1: Math.round((s + (pts[k] - s) * (j + 1) / n) * FPS) }); s = pts[k]; } }
});
const chunkFile = (c) => path.join(outDir, `c${String(c.f0).padStart(7, '0')}-${c.f1}.mp4`);
const queue = chunks.filter((c) => !(args.resume && fs.existsSync(chunkFile(c))));
// The original Pass the Bomb preview was x264 medium, crf 18, no tune (4.3 Mbps). crf 26 + tune animation + a 6 Mbps cap (what this used before) made the map blocky and the ball rings ring.
const CRF = String(args.crf || 18), MAXR = +(args.maxrate || 30000), PRESET = args.preset || 'medium', TUNE = args.tune || '';
console.log(`${chunks.length} chunks; x264 ${PRESET} crf ${CRF} maxrate ${MAXR}k tune ${TUNE || 'none'}`);
const t0wall = Date.now(); let done = 0; const total = queue.reduce((n, c) => n + (c.f1 - c.f0), 0);
async function worker() {
  const page = await openPage();
  while (queue.length) {
    const c = queue.shift(), tmp = chunkFile(c).replace(/\.mp4$/, '.part.mp4');
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', PRESET, ...(TUNE ? ['-tune', TUNE] : []), '-crf', CRF, '-maxrate', `${MAXR}k`, '-bufsize', `${MAXR * 2}k`, '-r', String(FPS), '-g', '60', '-bf', '3', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((r) => ff.on('close', r));
    for (let f = c.f0; f < c.f1; f++) {
      let b64; try { b64 = await grab(page, f / FPS, 'jpeg'); } catch (e) { console.error(`frame ${f} (t=${(f / FPS).toFixed(3)}s) failed: ${String(e.message).split('\n')[0]}`); process.exit(1); }
      if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
      if (++done % 300 === 0) { const el = (Date.now() - t0wall) / 1000; console.log(`  ${done}/${total} frames  ${(done / el).toFixed(1)} fps  eta ${(((total - done) / (done / el)) / 60).toFixed(1)} min`); }
    }
    ff.stdin.end(); const code = await closed;
    if (code === 0) fs.renameSync(tmp, chunkFile(c)); else { console.error('ffmpeg failed for chunk', c.f0); process.exit(1); }
  }
  await page.close();
}
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, () => worker()));
await browser.close(); server.close();

// ---- join (and audio). Final files: one joined film (or --mib N: parts under N MiB cut at chunk boundaries; or --halves: two files cut at the act boundary nearest the middle)
const tag = args.name ? String(args.name) : (args.preview ? 'Patient-Zero-Part-1-preview' : `Patient-Zero-Part-${args.part || 1}`);
const audioFor = (r0, r1, wav, fadeout) => spawnSync('node', [path.join(ROOT, 'src/audio-zombie.mjs'), '--part', String(args.part || 1), ...(args.preview ? ['--preview'] : []), '--from', String(r0), '--to', String(r1), '--out', wav, ...(fadeout ? ['--fadeout', '2.5'] : [])], { stdio: 'inherit' }).status === 0;
function finish(list, p0p1, name) {
  const lf = path.join(outDir, name + '.txt'), silent = path.join(outDir, name + '.silent.mp4'), final = path.join(outDir, name + '.mp4');
  fs.writeFileSync(lf, list.map((c) => `file '${chunkFile(c)}'`).join('\n'));
  let r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', silent], { stdio: 'inherit' }); if (r.status !== 0) process.exit(1);
  if (!args.noaudio) {
    const wavs = p0p1.map(([a, b], i) => { const w = path.join(outDir, `${name}.${i}.wav`); if (!audioFor(a, b, w, endBeat && Math.abs(b - endBeat.t1) < 0.06 || Math.abs(b - film.duration) < 0.06)) process.exit(1); return w; });
    const wav = path.join(outDir, name + '.wav');
    if (wavs.length === 1) fs.renameSync(wavs[0], wav);
    else { const fi = wavs.map((w, i) => `[${i}:a]afade=t=in:d=0.04,areverse,afade=t=in:d=0.04,areverse[a${i}]`).join(';'); r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...wavs.flatMap((w) => ['-i', w]), '-filter_complex', fi + ';' + wavs.map((_, i) => `[a${i}]`).join('') + `concat=n=${wavs.length}:v=0:a=1[o]`, '-map', '[o]', wav], { stdio: 'inherit' }); if (r.status !== 0) process.exit(1); wavs.forEach((w) => fs.rmSync(w, { force: true })); }
    r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', final + '.part.mp4'], { stdio: 'inherit' });
    if (r.status === 0) fs.renameSync(final + '.part.mp4', final); else process.exit(1);
    fs.rmSync(wav, { force: true });
  } else fs.copyFileSync(silent, final);
  fs.rmSync(silent, { force: true });
  const mb = fs.statSync(final).size / 1048576; console.log('FINAL', final, mb.toFixed(1), 'MiB', mb > 500 ? '  !! OVER 500 MiB: use --halves' : ''); return final;
}
const csize = (c) => fs.statSync(chunkFile(c)).size;
if (ranges.length > 1 || (!args.mib && !args.halves)) {
  const byRange = ranges.map((_, ri) => chunks.filter((c) => c.ri === ri));
  finish(chunks, ranges, tag);
} else if (args.halves) {
  const mid = film.duration / 2, bounds = [...new Set(chunks.map((c) => c.f0).concat(chunks.map((c) => c.f1)))].filter((f) => f > 0 && f < Math.round(film.duration * FPS)), acts = film.acts.map((a) => film.beats[a.beat].t0).slice(1);
  // the cut must sit on a chunk boundary (a chunk that straddles it would be lost from both halves): the chunk boundary nearest the act start closest to the middle
  const near = (arr, v) => arr.reduce((p, a) => (Math.abs(a - v) < Math.abs(p - v) ? a : p), arr[0]);
  const cf = near(bounds, near(acts, mid) * FPS), cut = cf / FPS; console.log('halves cut at', cut.toFixed(2), 's (frame', cf + ')');
  const A = chunks.filter((c) => c.f1 <= cf), B = chunks.filter((c) => c.f0 >= cf);
  finish(A, [[ranges[0][0], cut]], tag + '_part1'); finish(B, [[cut, ranges[0][1]]], tag + '_part2');
} else {
  const LIM = +(args.mib) * 1048576 * 0.96, AUD = 16000 * 1.03; let cur = null; const parts = [];
  for (const c of chunks) { const add = csize(c) + (c.f1 - c.f0) / FPS * AUD; if (!cur || cur.bytes + add > LIM) { cur = { c: [], bytes: 0, p0: c.f0 / FPS }; parts.push(cur); } cur.c.push(c); cur.bytes += add; cur.p1 = c.f1 / FPS; }
  parts.forEach((p, i) => finish(p.c, [[p.p0, p.p1]], `${tag}_${String(i + 1).padStart(2, '0')}`));
}
console.log('done in', ((Date.now() - t0wall) / 60000).toFixed(1), 'min');
