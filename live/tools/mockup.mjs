// node live/tools/mockup.mjs [--seed 7] [--out live/out/mockup] [--all]
// Runs a real tournament through the engine with a pretend crowd, then paints real frames of it (the same drawing the stream uses) to PNG.
//   5 key frames: opening duel with the vote bar, a match-up with the boost tug-of-war, a fight result, an act card, the winner.   --all adds the title, rules, vote board and field.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import { Rng } from '../engine/rng.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { pickFormat } from '../engine/registry.js';
import { RunView } from '../stage/view.js';
import { mergeContent } from '../engine/banter.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), SEED = +(args.seed || 7), OUT = path.resolve(args.out || path.join(ROOT, 'live/out/mockup'));
fs.mkdirSync(OUT, { recursive: true });
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const roster = J('live/content/countries.json'), content = mergeContent(J('live/content/last-flag-standing.banter.json'), J('live/content/shared.banter.json'), J('live/content/ties.json')), world = J('data/world-full.json'), colors = J('data/flag-colors.json');
const fmt = pickFormat('last-flag-standing'), NAMES = ['Ada', 'Marek', 'Priya', 'Tomasz', 'Lena', 'Kofi', 'Sven', 'Yuki', 'Rosa', 'Omar', 'Chidi', 'Ines', 'Jonas', 'Mei', 'Dario', 'Zainab'];

// a pretend crowd: skewed entry votes, and a boost that is sometimes lopsided, sometimes close
function crowd(chat, seed) {
  const r = new Rng(seed); let id = 0; const fav = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy'], names = roster.map((c) => c.name);
  const ev = (text, u) => chat.ingest({ id: ++id, user: NAMES[u % NAMES.length] + (u > 15 ? u : ''), userId: 'u' + u, text });
  return (beat) => {
    if (beat.type === 'open') {
      for (let i = 0; i < 46; i++) ev('!vote ' + (r.chance(0.62) ? r.pick(fav) : r.pick(names)), i);
      // pretend donors, a member, a gift and new subscribers are waiting for the vote section
      chat.addThanks({ id: 'd1', kind: 'donation', user: 'Marek K', big: true }); chat.addThanks({ id: 'd2', kind: 'donation', user: 'Priya' }); chat.addThanks({ id: 'm1', kind: 'member', user: 'Lena_88' });
      chat.addThanks({ id: 'g1', kind: 'gift', user: 'Tomasz', gifts: 5 }); for (const [k, n] of ['Rosa', 'Omar Y', 'Chidi', 'Ines', 'Jonas'].entries()) chat.addThanks({ id: 's' + k, kind: 'sub', user: n, userId: 'sub' + k });
    }
    if (beat.type === 'vote') for (let i = 0; i < 14; i++) ev(r.pick(names), 200 + i + Math.floor(beat.t0));
    if (beat.type === 'matchup') {
      const lead = r.pick(['a', 'b']), other = lead === 'a' ? 'b' : 'a', n = r.pick([0, 3, 7, 9, 14, 20]), m = r.pick([0, 1, 2, 4, 6]);
      for (let i = 0; i < n; i++) ev('!boost ' + roster.find((c) => c.id === beat[lead]).name, 300 + i);
      for (let i = 0; i < m; i++) ev('!boost ' + roster.find((c) => c.id === beat[other]).name, 400 + i);
    }
  };
}
const { ctx, gen } = createRun(fmt, { seed: SEED, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} });
const { beats, summary } = drain(gen, crowd(ctx.chat, SEED ^ 0x51ed));
const byId = new Map(roster.map((c) => [c.id, c])), nm = (id) => byId.get(id).name;
const view = new RunView({ roster }); beats.forEach((b) => view.add(b));
console.log(`seed ${SEED}: ${beats.length} beats, ${(summary.duration / 60).toFixed(1)} min, champion ${nm(summary.champion)}, twist ${summary.mutator || 'none'}`);

// ---- choose the frames
const idx = (pred, from = 0) => { for (let i = from; i < beats.length; i++) if (pred(beats[i], i)) return i; return -1; };
const fightOf = (m) => beats.find((b) => b.type === 'fight' && b.n === m.n);
const boardOf = (() => { const v = beats.find((b) => b.type === 'vote'); return v ? v.board.map((r) => ({ ...r })) : []; })();
const frames = [];
const iOpen = idx((b) => b.type === 'matchup' && b.opening);
frames.push(['1-opening-duel-vote', iOpen, 5.0, { boardDefault: boardOf, boost: { a: 5, b: 2 } }]);
// the matchup with the biggest boost lead and a re-hook banner if there is one
let best = -1, bestScore = -1;
beats.forEach((b, i) => { if (b.type !== 'matchup' || b.opening) return; const f = fightOf(b), sc = (f.boost.amount || 0) * 10 + (b.rehook ? 6 : 0) + (b.tier === 'notable' ? 3 : 0) + (b.final ? -5 : 0); if (sc > bestScore) { bestScore = sc; best = i; } });
frames.push(['2-matchup-boost-tug', best, Math.min(beats[best].duration - 1.2, 6.0), {}]);
// a fight result: boosted, with chips and a bystander line if possible
let bf = -1, bfs = -1; beats.forEach((b, i) => { if (b.type !== 'fight' || b.opening) return; const sc = (b.boost.amount ? 4 : 0) + (b.mods.a.length + b.mods.b.length ? 2 : 0) + (b.lines.some((l) => l.side === 'x') ? 3 : 0) + (b.tier === 'notable' ? 2 : 0) + (b.nat ? 3 : 0) + (b.upset ? 1 : 0) + (b.pairs.length > 1 ? 1 : 0); if (sc > bfs) { bfs = sc; bf = i; } });
const fb = beats[bf], bx = fb.lines.find((l) => l.side === 'x');
frames.push(['3-fight-result', bf, bx ? Math.min(fb.duration - 0.8, bx.at + 1.6) : fb.resultAt + 1.8, {}]);
const iAct = idx((b) => b.type === 'matchup' && b.act === 'The Midfield');
frames.push(['4-act-card', iAct, 1.3, {}]);
frames.push(['5-winner', idx((b) => b.type === 'winner'), 5.5, {}]);
// the new features: thank-yous with the countdown, a friendly match-up, the tug-of-war arrows
{
  const tv = idx((b) => b.type === 'vote' && b.thanks.length); if (tv >= 0) { const v = beats[tv]; frames.push(['11-thanks-donation', tv, v.thanks[0].at + 1.9, {}]); }
  const ts = idx((b) => b.type === 'vote' && b.thanks.some((x) => x.kind === 'sub')); if (ts >= 0) { const v = beats[ts], th = v.thanks.find((x) => x.kind === 'sub'); frames.push(['12-thanks-subscribers', ts, th.at + 1.9, {}]); }
  const tg = idx((b) => b.type === 'vote' && b.thanks.length > 1); if (tg >= 0) { const v = beats[tg]; frames.push(['13-thanks-member-gift', tg, v.thanks[1].at + 1.8, {}]); }
  const fm = idx((b) => b.type === 'matchup' && b.friends && b.lines.length >= 2 && !b.opening); if (fm >= 0) { const m = beats[fm]; frames.push(['14-friendly-match', fm, m.lines[1].at + 1.4, {}]); }
  const fm2 = idx((b, i) => i > fm && b.type === 'matchup' && b.friends && b.lines.length >= 2 && !b.opening); if (fm2 >= 0) { const m = beats[fm2]; frames.push(['15-friendly-match-2', fm2, m.lines[0].at + 1.6, {}]); }
  if (best >= 0) { frames.push(['16-tug-arrows-a', best, 4.0, { boost: { a: 17, b: 3 } }]); frames.push(['17-tug-arrows-b', best, 7.5, { boost: { a: 4, b: 15 } }]); frames.push(['18-tug-idle', best, 3.0, { boost: { a: 0, b: 0 } }]); }
  const tv2 = idx((b) => b.type === 'vote' && !b.thanks.length); if (tv2 >= 0) frames.push(['19-vote-board-countdown', tv2, 3.0, {}]);
}
if (args.all) {
  frames.push(['6-title', idx((b) => b.type === 'open'), 2.8, {}]);
  frames.push(['7-rules', idx((b) => b.type === 'rules'), 4.5, {}]);
  frames.push(['8-vote-board', idx((b) => b.type === 'vote'), 2.0, {}]);
  frames.push(['9-field-set', idx((b) => b.type === 'lock'), 3.6, {}]);
  const nr = idx((b) => b.type === 'fight' && b.nat); if (nr >= 0) frames.push(['10-natural-roll', nr, beats[nr].resultAt + 1.0, {}]);
}

// ---- serve the project and paint
const server = http.createServer((req, rsp) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/live/stage/stage.html';
  const p = u.startsWith('/flags/') ? path.join(ROOT, 'web', u) : path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp);
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.evaluate((p) => window.LS.init(p), { world, colors, res: 1, warm: false });
for (const [name, i, tl, ex] of frames) {
  if (i < 0) { console.log('skip', name); continue; }
  const b = beats[i], S = view.stateAt(i, tl, { t: b.t0 + tl, ...ex }), t0 = Date.now();
  const png = await page.evaluate((s) => { window.LS.draw(s); return document.getElementById('c').toDataURL('image/png').split(',')[1]; }, S);
  const f = path.join(OUT, `${name}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log(`wrote ${path.relative(ROOT, f)}  (${b.type} #${b.n ?? '-'} tl ${tl.toFixed(1)}s, ${Date.now() - t0} ms)`);
}
if (args.perf) {   // how long does one frame take to paint here? the stream needs under 33 ms (30 fps). Headless software rendering on 2 cores is slower than a real machine.
  for (const [name, i, tl0, ex] of frames.slice(0, 5)) {
    if (i < 0) continue; const b = beats[i];
    const ms = await page.evaluate(async ([states]) => { const out = []; for (const S of states) { const t0 = performance.now(); window.LS.draw(S); document.getElementById('c').getContext('2d').getImageData(0, 0, 1, 1); out.push(performance.now() - t0); } return out; }, [Array.from({ length: 30 }, (_, k) => view.stateAt(i, Math.min(b.duration - 0.1, tl0 + k / 30), { t: b.t0 + tl0 + k / 30, ...ex }))]);
    ms.sort((p, q) => p - q); console.log(`perf ${name}: median ${ms[15].toFixed(0)} ms, p90 ${ms[27].toFixed(0)} ms, worst ${ms[29].toFixed(0)} ms`);
  }
}
if (args.clip) {   // a short real clip of the tug-of-war: votes arrive for side A, then side B overtakes. Shows the arrows, the marker easing and the slow sway.  --clip [seconds]
  const { execFileSync } = await import('node:child_process'), dir = path.join(OUT, 'clip-frames'), secs = Math.min(12, +args.clip || 10); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const i = best, b = beats[i], FPS = 30, n = Math.round(secs * FPS), tl0 = 0.4;
  const votes = (u) => ({ a: Math.round(14 * Math.min(1, Math.max(0, (u - 1) / 3.5))), b: Math.round(20 * Math.min(1, Math.max(0, (u - 5.5) / 3.5))) });
  for (let k = 0; k < n; k++) {
    const tl = tl0 + k / FPS, S = view.stateAt(i, Math.min(tl, b.duration - 0.05), { t: b.t0 + tl, boost: votes(k / FPS) });
    const png = await page.evaluate((s) => { window.LS.draw(s); return document.getElementById('c').toDataURL('image/png').split(',')[1]; }, S);
    fs.writeFileSync(path.join(dir, String(k).padStart(4, '0') + '.png'), Buffer.from(png, 'base64'));
  }
  const out = path.join(OUT, 'tug-arrows.mp4');   // the stream's colour path (full-range RGB -> bt709 tv) and encoder settings
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out]);
  fs.rmSync(dir, { recursive: true, force: true }); console.log('wrote', path.relative(ROOT, out), `(${secs}s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
}
fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify({ seed: SEED, summary, beats: beats.length }, null, 1));
await browser.close(); server.close();
