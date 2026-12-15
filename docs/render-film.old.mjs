// node render-film.mjs --story ffa --seed 391 [--from 3 --to 6] ...   ("LAST FLAG STANDING"; the default story is The Thaw)
// node render-film.mjs --seed 1003 [--still 5,70,140] [--clip 60] [--from 0 --to 300] [--chunk 30] [--jobs 2] [--resume] [--mib 26] [--noaudio] [--out dir] [--res 1080]
// Renders "The Thaw" (16:9, 1920x1080, 30 fps) in resumable ~30 s chunks (constant-quality x264, one mp4 each, never straddling a day), then packs whole days into files that stay under --mib and muxes the audio.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { loadWorld } from './src/sim.mjs';
import { simulateThaw } from './src/thaw.mjs';
import { buildFilm, FPS } from './src/film.mjs';
import { simulateFfa } from './src/ffa.mjs';
import { buildFfaFilm } from './src/film-ffa.mjs';
import { ALIEN_PACK } from './src/alien-pack.mjs';
import { simulateWarStory } from './src/war-story.mjs';
import { buildWarFilm } from './src/film-war.mjs';
import { loadIceWorld } from './src/ice-world.mjs';
import { simulateIce } from './src/ice-story.mjs';
import { buildIceFilm } from './src/film-ice.mjs';
import { loadWlWorld } from './src/wl-world.mjs';
import { simulateWl } from './src/wl-story.mjs';
import { buildWlFilm } from './src/film-wl.mjs';
import { loadUsaWorld } from './src/usa-world.mjs';
import { simulateUsa } from './src/usa-story.mjs';
import { buildUsaFilm } from './src/film-usa.mjs';
import { loadSixWorld } from './src/six-world.mjs';
import { simulateSix } from './src/six-story.mjs';
import { buildSixFilm } from './src/film-six.mjs';
import { loadNiceWorld } from './src/nice-world.mjs';
import { simulateNice } from './src/nice-story.mjs';
import { buildNiceFilm } from './src/film-nice.mjs';
import { setSmooth } from './src/voices.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const PORT = args.layout === 'portrait', STORY = args.story === 'ffa' ? 'ffa' : args.story === 'alien' ? 'alien' : args.story === 'war' ? 'war' : args.story === 'ice' ? 'ice' : args.story === 'wl' ? 'wl' : args.story === 'usa' ? 'usa' : args.story === 'six' ? 'six' : args.story === 'nice' ? 'nice' : 'thaw', seed = +(args.seed || (STORY === 'nice' ? 348 : STORY === 'six' ? 318 : STORY === 'usa' ? 713 : STORY === 'wl' ? 419 : STORY === 'ffa' ? 391 : STORY === 'alien' ? 2330 : STORY === 'war' ? 880 : STORY === 'ice' ? 880 : 1003)), jobs = +(args.jobs || 2), res = (+(args.res || 1080)) / 1080, chunkLen = +(args.chunk || 30);
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const outDir = path.resolve(args.out || path.join(ROOT, 'out', `${STORY === 'ffa' ? 'ffa' : STORY === 'alien' ? 'visitors' : STORY === 'war' ? 'divide' : STORY === 'ice' ? 'ice' : STORY === 'wl' ? 'waterline' : STORY === 'usa' ? '194' : STORY === 'six' ? 'six' : STORY === 'nice' ? 'nice' : 'thaw'}${seed}${STORY === 'six' ? '-p' + (args.part || 1) + (PORT ? '-short' : '') : ''}`));
fs.mkdirSync(outDir, { recursive: true });
if (STORY === 'wl' || STORY === 'usa' || STORY === 'six' || STORY === 'nice') setSmooth(true);
const world = STORY === 'nice' ? loadNiceWorld() : STORY === 'six' ? loadSixWorld() : STORY === 'usa' ? loadUsaWorld() : STORY === 'wl' ? loadWlWorld() : STORY === 'ice' ? loadIceWorld() : loadWorld(), run = STORY === 'nice' ? simulateNice(world, { seed }) : STORY === 'six' ? simulateSix(world, { seed }) : STORY === 'usa' ? simulateUsa(world, { seed }) : STORY === 'wl' ? simulateWl(world, { seed }) : STORY === 'ice' ? simulateIce(world, { seed }) : STORY === 'ffa' ? simulateFfa(world, { seed }) : STORY === 'war' ? simulateWarStory(world, { seed }) : simulateThaw(world, STORY === 'alien' ? { seed, pack: ALIEN_PACK } : { seed }), film = STORY === 'nice' ? buildNiceFilm(world, run, PORT ? { layout: 'portrait' } : {}) : STORY === 'six' ? buildSixFilm(world, run, { part: +(args.part || 1), ...(PORT ? { layout: 'portrait' } : {}) }) : STORY === 'usa' ? buildUsaFilm(world, run, PORT ? { layout: 'portrait' } : {}) : STORY === 'wl' ? buildWlFilm(world, run, PORT ? { layout: 'portrait' } : {}) : STORY === 'ice' ? buildIceFilm(world, run, PORT ? { layout: 'portrait' } : {}) : STORY === 'ffa' ? buildFfaFilm(world, run, PORT ? { layout: 'portrait' } : {}) : STORY === 'war' ? buildWarFilm(world, run, PORT ? { layout: 'portrait' } : {}) : buildFilm(world, run, { ...(PORT ? { layout: 'portrait' } : {}), ...(STORY === 'alien' ? { story: 'alien' } : {}) });   // --layout portrait: the 9:16 short-form timeline (1080x1920)
const T0 = +(args.from || 0), endSeg = args.nosub ? film.segments.find((s) => s.type === 'end') : null, T1 = Math.min(film.duration, args.clip ? T0 + +args.clip : +(args.to || (endSeg ? endSeg.t1 : film.duration)));   // --nosub: the film ends on the last frame of THE END card (no subscribe screen)
fs.writeFileSync(path.join(outDir, 'film.json'), JSON.stringify({ seed, duration: film.duration, segments: film.segments.map((s) => ({ type: s.type, t0: s.t0, t1: s.t1, key: s.key })), acts: film.acts, days: film.days, report: film.report }));
console.log(`seed ${seed}: ${film.duration.toFixed(1)}s, ${film.segments.length} segments, render ${T0}-${T1}s`);

const server = http.createServer((req, rsp) => {
  const p = path.join(ROOT, 'web', decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'film.html');
  if (!p.startsWith(path.join(ROOT, 'web')) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/${STORY === 'nice' ? 'nice' : STORY === 'six' ? 'six' : PORT ? (STORY === 'usa' ? 'short-usa' : STORY === 'ffa' ? 'short' : STORY === 'alien' ? 'short-alien' : STORY === 'war' ? 'short-war' : STORY === 'ice' ? 'short-ice' : STORY === 'wl' ? 'short-wl' : 'short-thaw') : STORY === 'usa' ? 'film-usa' : STORY === 'wl' ? 'film-wl' : STORY === 'alien' ? 'film-alien' : STORY === 'war' ? 'film-war' : STORY === 'ice' ? 'film-ice' : 'film'}.html`;
const browser = await chromium.launch();
async function openPage() {
  const page = await browser.newPage({ viewport: { width: Math.round((PORT ? 1080 : 1920) * res), height: Math.round((PORT ? 1920 : 1080) * res) }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('CONSOLE', m.type(), m.text()); });
  await page.goto(base); await page.evaluate(async (p) => { await window.init(p); }, { world, film, res });
  return page;
}
const grab = (page, t, fmt) => page.evaluate(([tt, f]) => { window.drawFrame(tt); return document.getElementById('c').toDataURL(f === 'png' ? 'image/png' : 'image/jpeg', 0.97).split(',')[1]; }, [t, fmt]);

if (args.still) {
  const page = await openPage();
  for (const s of String(args.still).split(',')) { const t = +s, f = path.join(outDir, `still-${t.toFixed(2)}.png`); fs.writeFileSync(f, Buffer.from(await grab(page, t, 'png'), 'base64')); console.log('wrote', f); }
  await browser.close(); server.close(); process.exit(0);
}

if (args.perf) {   // --perf t0,t1 : time sequential frames (ms per drawFrame + jpeg grab), every 15th frame
  const page = await openPage(), [p0, p1] = String(args.perf).split(',').map(Number);
  for (let f = Math.round(p0 * 30); f < Math.round(p1 * 30); f++) { const t0 = Date.now(); await grab(page, f / 30, 'jpeg'); if (f % 15 === 0) console.log(`t=${(f / 30).toFixed(2)}  ${Date.now() - t0} ms`); }
  await browser.close(); server.close(); process.exit(0);
}

// ---- plan: chunks never straddle a day boundary (so parts can be cut between days); parts are decided by real file size once the chunks are encoded
const cutSet = new Set([T0, T1]); for (const s of film.segments) if ((['title', 'cold', 'hall', 'summit', 'act', 'town', 'daycap', 'yearcap', 'finale', 'end', 'subscribe'].includes(s.type) || (STORY === 'six' && ['duel', 'bracket', 'clashbr', 'draw', 'crown', 'finalcard', 'tie', 'tiewin', 'clashstat', 'squads', 'clashdraw', 'crownclash'].includes(s.type))) && s.t0 > T0 + 1e-6 && s.t0 < T1 - 1e-6) cutSet.add(+s.t0.toFixed(4));
if (STORY === 'nice' && args.short) { for (const s of film.segments) if (s.type === 'turn' && s.t0 > T0 + 1e-6 && s.t0 < T1 - 1e-6) cutSet.add(+s.t0.toFixed(4)); }   // shorts: every chimney is a possible cut
else if (STORY === 'nice') { const hard = [...cutSet].sort((x, y) => x - y); let lastCut = T0; for (const s of film.segments) { if (s.type === 'turn' && s.t0 > T0 + 1e-6 && s.t0 < T1 - 1e-6) { const prev = hard.filter((h) => h <= s.t0 + 1e-6).pop() ?? T0, nxt = hard.find((h) => h > s.t0 + 1e-6) ?? T1; if (s.t0 - Math.max(prev, lastCut) >= 22 && nxt - s.t0 >= 8) { cutSet.add(+s.t0.toFixed(4)); lastCut = s.t0; } } else lastCut = Math.max(lastCut, s.t0); } }
const cuts = [...cutSet].sort((x, y) => x - y), chunks = [];
for (let k = 0; k + 1 < cuts.length; k++) { const a = cuts[k], b = cuts[k + 1], n = Math.max(1, Math.round((b - a) / chunkLen)); for (let j = 0; j < n; j++) { const ta = a + (b - a) * j / n, tb = a + (b - a) * (j + 1) / n; chunks.push({ group: k, f0: Math.round(ta * FPS), f1: Math.round(tb * FPS) }); } }
const chunkFile = (c) => path.join(outDir, `c${String(c.f0).padStart(6, '0')}-${c.f1}.mp4`);
const queue = chunks.filter((c) => !(args.resume && fs.existsSync(chunkFile(c))));
const CRF = String(args.crf || 20), MAXR = +(args.maxrate || 7000), PRESET = args.preset || 'medium';
console.log(`${chunks.length} chunks in ${cuts.length - 1} groups; x264 ${PRESET} crf ${CRF} maxrate ${MAXR}k`);
const t0wall = Date.now(); let done = 0; const total = queue.reduce((n, c) => n + (c.f1 - c.f0), 0);
async function worker() {
  const page = await openPage();
  while (queue.length) {
    const c = queue.shift(), tmp = chunkFile(c).replace(/\.mp4$/, '.part.mp4');
    // constant-quality encode with a big rate buffer: busy frames (camera moves) can borrow bits instead of going soft; full-range JPEG frames are mapped to TV range
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', PRESET, '-tune', 'animation', '-crf', CRF, '-maxrate', `${MAXR}k`, '-bufsize', `${MAXR * 2}k`, '-r', String(FPS), '-g', '60', '-bf', '3', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((r) => ff.on('close', r));
    for (let f = c.f0; f < c.f1; f++) {
      const b64 = await grab(page, f / FPS, 'jpeg');
      if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
      if (++done % 300 === 0) { const el = (Date.now() - t0wall) / 1000; console.log(`  ${done}/${total} frames  ${(done / el).toFixed(1)} fps  eta ${(((total - done) / (done / el)) / 60).toFixed(1)} min`); }
    }
    ff.stdin.end(); const code = await closed;
    if (code === 0) fs.renameSync(tmp, chunkFile(c)); else { console.error('ffmpeg failed for chunk', c.f0); process.exit(1); }
    console.log(`chunk ${(c.f0 / FPS).toFixed(0)}-${(c.f1 / FPS).toFixed(0)}s done`);
  }
  await page.close();
}
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, () => worker()));
await browser.close(); server.close();

// ---- parts: pack whole groups (days) into files that stay under --mib (send limit), then join + audio
const MIB = +(args.mib || 27.5), AUD = 16000 * 1.03;   // AAC 128 kbps
const groups = []; for (const c of chunks) { (groups[c.group] ||= { c: [], t0: c.f0 / FPS, t1: 0, bytes: 0 }); const g = groups[c.group]; g.c.push(c); g.t1 = c.f1 / FPS; g.bytes += fs.statSync(chunkFile(c)).size; }
// an act card belongs to the day that follows it (so it opens a file instead of trailing the previous one)
if (!args.short) for (let i = groups.length - 2; i >= 0; i--) { const g = groups[i], n = groups[i + 1]; if (g && n && g.t1 - g.t0 < 12 && film.segments.some((s) => s.type === 'act' && Math.abs(s.t0 - g.t0) < 1e-3 && s.t1 <= g.t1 + 1e-3)) { n.c = [...g.c, ...n.c]; n.t0 = g.t0; n.bytes += g.bytes; groups.splice(i, 1); } }
const parts = []; let cur = null;
if (args.short) {   // short form: a short = one or more whole days, never under --minlen seconds (the last one absorbs the finale)
  const MINLEN = +(args.minlen || (STORY === 'nice' ? 90 : 60)), cand = [];
  film.segments.forEach((s, i) => { if (STORY === 'nice') { if (s.type === 'act' || s.type === 'turn') cand.push(s.t0); return; } if (STORY === 'six') { if (s.type === 'act' || s.type === 'daycap' || s.type === 'clashbr' || s.type === 'clashstat') cand.push(s.t0); return; } if (s.type === 'daycap' || (STORY === 'wl' && s.type === 'yearcap')) { const pv = film.segments[i - 1]; cand.push(pv && pv.type === 'act' ? pv.t0 : s.t0); } });
  const starts = [T0], actT = film.segments.filter((s) => s.type === 'act').map((s) => s.t0);
  for (const c of cand) if (c > T0 + 1e-6 && c < T1 - 1e-6 && c - starts[starts.length - 1] >= MINLEN - 1e-6) { if (STORY === 'nice' && actT.some((a) => a > c + 1e-6 && a - starts[starts.length - 1] <= MINLEN + 30)) continue; starts.push(c); }   // nice: wait for an act card when one is close
  if (starts.length > 1 && T1 - starts[starts.length - 1] < MINLEN) starts.pop();
  starts.forEach((p0, i) => { const p1 = i + 1 < starts.length ? starts[i + 1] : T1; const gs = groups.filter((g) => g.t0 >= p0 - 1e-6 && g.t0 < p1 - 1e-6); parts.push({ g: gs, bytes: gs.reduce((n, g) => n + g.bytes + (g.t1 - g.t0) * AUD, 0), p0, p1 }); });
} else
{   // a single day that alone would not fit under --mib is cut at chunk boundaries into several files
  const fit = [], LIM = MIB * 1048576 * 0.96;
  // a day that alone would not fit under --mib is cut at chunk boundaries into the fewest, most evenly sized files (never a tiny orphan part)
  const splitGroup = (g) => {
    const cbs = g.c.map((c) => ({ c, b: fs.statSync(chunkFile(c)).size, d: (c.f1 - c.f0) / FPS })), cost = (x) => x.b + x.d * AUD, total = cbs.reduce((s, x) => s + cost(x), 0);
    for (let k = Math.max(2, Math.ceil(total / LIM)); k <= cbs.length; k++) {
      const tgt = total / k, subs = []; let sub = null;
      for (const x of cbs) { if (!sub || (sub.cost + cost(x) > tgt * 1.12 && subs.length < k)) { sub = { c: [], t0: x.c.f0 / FPS, t1: 0, bytes: 0, cost: 0, split: true }; subs.push(sub); } sub.c.push(x.c); sub.t1 = x.c.f1 / FPS; sub.bytes += x.b; sub.cost += cost(x); }
      if (subs.length <= k && subs.every((s) => s.cost <= LIM)) return subs;
    }
    return cbs.map((x) => ({ c: [x.c], t0: x.c.f0 / FPS, t1: x.c.f1 / FPS, bytes: x.b, cost: cost(x), split: true }));
  };
  for (const g of groups) { if (g.bytes + (g.t1 - g.t0) * AUD <= MIB * 1048576 || g.c.length < 2) fit.push(g); else fit.push(...splitGroup(g)); }
  for (const g of fit) { const add = g.bytes + (g.t1 - g.t0) * AUD; if (!cur || g.split || cur.split || cur.bytes + add > MIB * 1048576) { cur = { g: [], bytes: 0, p0: g.t0, split: !!g.split }; parts.push(cur); } cur.g.push(g); cur.bytes += add; cur.p1 = g.t1; }
}
const dayName = (p) => { if (STORY === 'six' || STORY === 'nice') { const ls = []; for (const d of film.days) if (d.t0 >= p.p0 - 1e-6 && d.t0 < p.p1 - 1e-6 && d.label) ls.push(d.label); const u = [...new Set(ls)]; const nm = u.length ? (u.length > 2 ? `${u[0]}-to-${u[u.length - 1]}` : u.join('-and-')) : 'Part'; return nm.replace(/[^A-Za-z0-9-]+/g, '-').slice(0, 90); } const ds = film.days.filter((d) => d.t0 >= p.p0 - 1e-6 && d.t0 < p.p1 - 1e-6).map((d) => d.day); const fin = film.segments.some((s) => s.type === 'finale' && s.t0 >= p.p0 - 1e-6 && s.t0 < p.p1 - 1e-6); const intro = p.p0 < 1e-6; const DW = STORY === 'wl' ? 'Year' : 'Day'; return (ds.length ? (ds.length > 1 && ds[0] !== ds[ds.length - 1] ? `${DW}s-${ds[0]}-to-${ds[ds.length - 1]}` : `${DW}-${ds[0]}`) : 'Part') + (fin ? '-and-Finale' : '') + (intro ? '' : ''); };
parts.forEach((p, i) => console.log(`part ${i + 1}: ${p.p0.toFixed(1)}-${p.p1.toFixed(1)}s  ~${(p.bytes / 1048576).toFixed(1)} MiB  ${dayName(p)}`));
const single = parts.length === 1 && (args.clip || args.from || args.to);
if (args.name && !single) { console.error('--name needs a single part'); process.exit(1); }
for (let i = 0; i < parts.length; i++) {
  const p = parts[i], mine = p.g.flatMap((g) => g.c), tag = args.name ? String(args.name) : single ? `part-${T0}-${T1}` : `${STORY === 'ffa' ? 'Last-Flag-Standing' : STORY === 'alien' ? 'The-Visitors' : STORY === 'war' ? 'The-Great-Divide' : STORY === 'ice' ? 'The-Dry-Well' : STORY === 'wl' ? 'Waterline' : STORY === 'usa' ? '194-to-1' : STORY === 'six' ? 'Six-Crowns-Part-' + (args.part || 1) : STORY === 'nice' ? 'Naughty-or-Nice' : 'The-Thaw'}${PORT ? '-Short' : ''}_${String(i + 1).padStart(2, '0')}_${dayName(p)}`;
  const list = path.join(outDir, `${tag}.txt`); fs.writeFileSync(list, mine.map((c) => `file '${chunkFile(c)}'`).join('\n'));
  const silent = path.join(outDir, `${tag}.silent.mp4`), final = path.join(outDir, `${tag}.mp4`);
  let r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent], { stdio: 'inherit' }); if (r.status !== 0) process.exit(1);
  if (!args.noaudio) {
    const wav = path.join(outDir, `${tag}.wav`);
    r = spawnSync('node', [path.join(ROOT, STORY === 'nice' ? 'src/audio-nice.mjs' : STORY === 'six' ? 'src/audio-six.mjs' : 'src/audio-film.mjs'), '--story', STORY, '--seed', String(seed), ...(STORY === 'six' ? ['--part', String(args.part || 1)] : []), '--from', String(p.p0), '--to', String(p.p1), '--out', wav, ...(PORT ? ['--layout', 'portrait'] : []), ...(endSeg && Math.abs(p.p1 - endSeg.t1) < 0.05 ? ['--fadeout', '2.5'] : [])], { stdio: 'inherit' }); if (r.status !== 0) process.exit(1);
    r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', final + '.part.mp4'], { stdio: 'inherit' });
    if (r.status === 0) fs.renameSync(final + '.part.mp4', final);
    fs.rmSync(wav, { force: true });
  } else fs.copyFileSync(silent, final);
  fs.rmSync(silent, { force: true });
  const mb = fs.statSync(final).size / 1048576; console.log('FINAL', final, mb.toFixed(1), 'MiB', mb > 29.5 ? '  !! OVER THE SEND LIMIT' : '');
}
console.log('done in', ((Date.now() - t0wall) / 60000).toFixed(1), 'min');
