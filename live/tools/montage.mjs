// node live/tools/montage.mjs [--seed 7] [--out live/out/montage]
// A short montage of what the live show looks and sounds like: six real scenes from a real simulated run (pretend crowd, pretend donors and subscribers), drawn by the stream's own stage code
// and mixed with the stream's own audio. Not a recording of YouTube: it is the same screen the stream would show. Output: test-simulation-montage.mp4 (1920x1080, 30 fps).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
import { Rng } from '../engine/rng.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { pickFormat } from '../engine/registry.js';
import { RunView } from '../stage/view.js';
import { mergeContent } from '../engine/banter.js';
import { cuesOf } from '../audio/cues.js';
import { renderOnPage, wavBuffer } from './audio-lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), SEED = +(args.seed || 7), OUT = path.resolve(args.out && args.out !== true ? args.out : path.join(ROOT, 'live/out/montage')); fs.mkdirSync(OUT, { recursive: true });
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), roster = J('live/content/countries.json'), content = mergeContent(J('live/content/last-flag-standing.banter.json'), J('live/content/shared.banter.json'), J('live/content/ties.json')), world = J('data/world-full.json'), colors = J('data/flag-colors.json');
const NAMES = ['Ada', 'Marek', 'Priya', 'Tomasz', 'Lena', 'Kofi', 'Sven', 'Yuki', 'Rosa', 'Omar', 'Chidi', 'Ines', 'Jonas', 'Mei', 'Dario', 'Zainab'], FPS = 30;

function crowd(chat, seed) {
  const r = new Rng(seed); let id = 0; const fav = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy'], names = roster.map((c) => c.name);
  const ev = (text, u) => chat.ingest({ id: ++id, user: NAMES[u % NAMES.length] + (u > 15 ? u : ''), userId: 'u' + u, text });
  return (beat) => {
    if (beat.type === 'open') { for (let i = 0; i < 46; i++) ev('!vote ' + (r.chance(0.62) ? r.pick(fav) : r.pick(names)), i);
      chat.addThanks({ id: 'd1', kind: 'donation', user: 'Marek K', big: true }); chat.addThanks({ id: 'm1', kind: 'member', user: 'Lena_88' }); for (const [k, n] of ['Rosa', 'Omar Y', 'Chidi', 'Ines'].entries()) chat.addThanks({ id: 's' + k, kind: 'sub', user: n, userId: 'sub' + k }); }
    if (beat.type === 'vote') for (let i = 0; i < 14; i++) ev(r.pick(names), 200 + i + Math.floor(beat.t0));
    if (beat.type === 'matchup') { const lead = r.pick(['a', 'b']), other = lead === 'a' ? 'b' : 'a', n = r.pick([3, 7, 9, 14, 20]), m = r.pick([0, 1, 2, 4, 6]); for (let i = 0; i < n; i++) ev('!boost ' + roster.find((c) => c.id === beat[lead]).name, 300 + i); for (let i = 0; i < m; i++) ev('!boost ' + roster.find((c) => c.id === beat[other]).name, 400 + i); }
  };
}
const { ctx, gen } = createRun(pickFormat('last-flag-standing'), { seed: SEED, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} });
const { beats, summary } = drain(gen, crowd(ctx.chat, SEED ^ 0x51ed)), view = new RunView({ roster }); beats.forEach((b) => view.add(b));
const idx = (pred, from = 0) => { for (let i = from; i < beats.length; i++) if (pred(beats[i], i)) return i; return -1; }, fightOf = (m) => beats.find((b) => b.type === 'fight' && b.n === m.n);

// ---- the six scenes: [name, beat index, from, to, optional scripted boost]
const clips = [];
const o = idx((b) => b.type === 'open'); clips.push(['The cold open: title, twist, last winner', o, 0.2, Math.min(7.5, beats[o].duration), null]);
const v = idx((b) => b.type === 'vote' && b.thanks.length >= 2); if (v >= 0) clips.push(['Vote section: countdown, host balls thank donors and new subscribers', v, Math.max(0, beats[v].thanks[0].at - 1.2), Math.min(beats[v].duration, beats[v].thanks[0].at + 9.5), null]);
// the friendly match-up with the most lines
let f = -1, fl = 1; beats.forEach((b, i) => { if (b.type === 'matchup' && b.friends && !b.opening && b.lines.length > fl) { fl = b.lines.length; f = i; } });
if (f >= 0) clips.push(['Friendly banter between two neighbours', f, 0, Math.min(beats[f].duration, 9.5), null]);
let best = -1, bs = -1; beats.forEach((b, i) => { if (b.type !== 'matchup' || b.opening || b.final) return; const sc = (fightOf(b).boost.amount || 0) * 10 + (b.rehook ? 6 : 0) + (b.tier === 'notable' ? 3 : 0); if (sc > bs) { bs = sc; best = i; } });
const votes = (u) => ({ a: Math.round(15 * Math.min(1, Math.max(0, (u - 1) / 3.5))), b: Math.round(22 * Math.min(1, Math.max(0, (u - 5.2) / 3.5))) });
clips.push(['Boost tug of war: chat swings one way, then the other', best, 0.4, Math.min(beats[best].duration - 0.1, 9.4), (u) => votes(u)]);
let bf = -1, bfs = -1; beats.forEach((b, i) => { if (b.type !== 'fight' || b.opening || b.final) return; const sc = (b.pairs.length > 1 ? 4 : 0) + (b.nat ? 4 : 0) + (b.upset ? 3 : 0) + (b.boost.amount ? 3 : 0) + (b.mods.a.length + b.mods.b.length ? 2 : 0) + (b.tier === 'notable' ? 2 : 0); if (sc > bfs) { bfs = sc; bf = i; } });
clips.push(['The d20 fight: rattle, landing, totals, stamps', bf, Math.max(0, beats[bf].rollAt - 1.5), Math.min(beats[bf].duration, beats[bf].resultAt + 5.2), null]);
const w = idx((b) => b.type === 'winner'); clips.push(['The winner screen', w, 0, Math.min(9, beats[w].duration), null]);
const FADE = 6, plan = clips.filter((c) => c[1] >= 0).map(([name, i, a, b2, sc]) => ({ name, i, a, b: b2, sc, frames: Math.max(1, Math.round((b2 - a) * FPS)) }));
const totalFrames = plan.reduce((x, c) => x + c.frames, 0), secs = totalFrames / FPS;
let at = 0; for (const c of plan) { c.start = at / FPS; at += c.frames; }
console.log(`seed ${SEED}: ${beats.length} beats, champion ${roster.find((r) => r.id === summary.champion).name}\n` + plan.map((c, k) => `  ${k + 1}. ${c.name}  (beat ${c.i}, ${c.b.toFixed(1)}-${c.a.toFixed(1)} s) at ${c.start.toFixed(1)} s`).join('\n') + `\n  total ${secs.toFixed(1)} s, ${totalFrames} frames`);

// ---- the sound: each scene's cues, shifted to its place in the montage, over one continuous bed
if (args.plan) { console.log('friends matchups: ' + beats.filter((b) => b.type === 'matchup' && b.friends).map((b) => `[#${b.n} ${b.friends.type} lines ${b.lines.length} dur ${b.duration.toFixed(0)}${b.opening ? ' opening' : ''}]`).join(' ')); console.log('vote beats: ' + beats.filter((b) => b.type === 'vote').map((b) => `[${b.thanks.length} thanks, ${b.duration.toFixed(0)} s]`).join(' ')); process.exit(0); }
const cues = []; for (const c of plan) for (const q of cuesOf(beats[c.i], { prevAct: null })) { if (q.at >= c.a - 0.05 && q.at <= c.b) cues.push({ ...q, at: +(q.at - c.a + c.start).toFixed(3) }); else if (q.kind === 'act') cues.push({ ...q, at: c.start }); }
const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-m-')), log: () => {} }), base = `http://127.0.0.1:${bridge.port}`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ap = await browser.newPage(); await ap.goto(`${base}/live/audio/offline.html`); await ap.waitForFunction(() => window.__ready === true);
const ar = await renderOnPage(ap, cues, secs + 0.5); fs.writeFileSync(path.join(OUT, 'audio.wav'), wavBuffer(ar.pcm, ar.sampleRate)); await ap.close(); console.log(`audio rendered: ${cues.length} cues, peak ${ar.peak.toFixed(2)}`);

// ---- the pictures
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
await page.goto(`${base}/live/stage/stage.html`); await page.evaluate((p) => window.LS.init(p), { world, colors, res: 1, warm: false });
const out = path.join(OUT, 'test-simulation-montage.mp4');
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', path.join(OUT, 'audio.wav'), '-map', '0:v', '-map', '1:a',
  '-vf', 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((r) => ff.on('close', r)); let n = 0, t0 = Date.now();
for (const c of plan) {
  for (let k = 0; k < c.frames; k += 5) {
    const states = [], fades = [];
    for (let j = k; j < Math.min(c.frames, k + 5); j++) { const u = j / FPS, tl = c.a + u, b = beats[c.i], ex = { t: b.t0 + tl, seed: SEED }; if (c.sc) ex.boost = c.sc(u); states.push(view.stateAt(c.i, Math.min(tl, b.duration - 0.02), ex)); fades.push(Math.max(1 - j / FADE, 1 - (c.frames - 1 - j) / FADE, 0)); }
    const jpgs = await page.evaluate(([ss, fs_]) => ss.map((s, q) => { window.LS.draw(s); const cv = document.getElementById('c'); if (fs_[q] > 0.001) { const g = cv.getContext('2d'); g.save(); g.globalAlpha = fs_[q]; g.fillStyle = '#05070d'; g.fillRect(0, 0, cv.width, cv.height); g.restore(); } return cv.toDataURL('image/jpeg', 0.94).split(',')[1]; }), [states, fades]);
    for (const j of jpgs) { if (!ff.stdin.write(Buffer.from(j, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); n++; }
  }
  console.log(`  scene ${plan.indexOf(c) + 1}/${plan.length} done (${n}/${totalFrames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
ff.stdin.end(); await done; await browser.close(); bridge.close(); fs.rmSync(path.join(OUT, 'audio.wav'), { force: true });
console.log(`wrote ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${secs.toFixed(1)} s)`);
