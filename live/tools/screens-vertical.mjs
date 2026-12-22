// node live/tools/screens-vertical.mjs [--seed 7] [--out live/out/screens-vertical] [--res 1]
// v12: stills of the 9:16 phone view (LS.init layout 'vertical') from a real simulated run, with the stream's own stage code, and two checks:
//   1. a text audit: every text the vertical view draws, with its size in the 1080 x 1920 frame; anything under 22 px is listed and fails the run
//   2. the MIRROR CHECK: each scene is drawn from S and again from JSON.parse(JSON.stringify(S minus map and cam)), which is what the follower page receives through the bridge; the two pictures must be identical
// Also writes a contact sheet. Exit code 1 on a problem.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
import { Rng } from '../engine/rng.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { pickFormat } from '../engine/registry.js';
import { RunView } from '../stage/view.js';
import { mergeContent } from '../engine/banter.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), SEED = +(args.seed || 7), RES = +(args.res || 1), OUT = path.resolve(args.out && args.out !== true ? args.out : path.join(ROOT, 'live/out/screens-vertical')); fs.mkdirSync(OUT, { recursive: true });
const MIN_PX = 22;
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), roster = J('live/content/countries.json'), content = mergeContent(J('live/content/last-flag-standing.banter.json'), J('live/content/shared.banter.json'), J('live/content/ties.json'));
const world = J('data/world-full.json'), colors = J('data/flag-colors.json');
const NAMES = ['Ada', 'Marek', 'Priya', 'Tomasz', 'Lena', 'Kofi', 'Sven', 'Yuki', 'Rosa', 'Omar', 'Chidi', 'Ines'];
let uid = 0, mid = 0; const r = new Rng(SEED ^ 0x7e57), names = roster.map((c) => c.name), fav = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy'];
const hall = [{ champion: 'BRA', runnerUp: 'JPN', topPredictor: { name: 'Ada', correct: 9, made: 12, points: 14 }, seed: 1, fights: 31, upsets: 4, field: 32 }];
const { ctx, gen } = createRun(pickFormat('last-flag-standing'), { seed: SEED, roster, content, ledger: new Ledger(), history: { ...newHistory(), lastWinner: 'BRA' }, settings: {}, show: { viewers: () => 140, hall, runInStream: 1, streamRuns: 6 } });
const chat = ctx.chat, ev = (text) => { const u = uid++ % 12; return chat.ingest({ id: ++mid, user: NAMES[u], userId: 'u' + u, text }, 0); };
const { beats } = drain(gen, (b) => {
  if (b.type === 'open') for (let i = 0; i < 30; i++) ev(r.chance(0.6) ? r.pick(fav) : r.pick(names));
  if (b.type === 'vote') for (let i = 0; i < 9; i++) ev(r.chance(0.5) ? r.pick(fav) : r.pick(names));
  if (b.type === 'matchup') for (let i = 0; i < 9; i++) { const id = r.chance(0.6) ? b.a : b.b; ev(roster.find((c) => c.id === id).name); }
  if (b.type === 'ballot') for (let i = 0; i < 8; i++) { const cid = b.kind === 'revive' ? b.cands[r.int(Math.min(4, b.cands.length))] : null; ev(b.kind === 'chaos' ? String(1 + r.int(3)) : roster.find((c) => c.id === cid).name); }
});
const view = new RunView({ roster }); beats.forEach((b) => view.add(b));
const idx = (pred, from = 0) => { for (let i = from; i < beats.length; i++) if (pred(beats[i], i)) return i; return -1; };
const FEED = [{ text: '@Ada backed Germany', tone: 'up', a: 1 }, { text: "@Marek: France isn't in this fight, boost counted for the next pair", tone: 'info', a: 1 }];
const KING = { king: { name: 'Ada', pts: 47 }, chase: [{ name: 'Marek', pts: 44, gap: 3 }, { name: 'Priya', pts: 12, gap: 35 }], flash: 0, need: 0, players: 5 };
const KING_NEW = { ...KING, flash: 0.8 }, KING_NONE = { king: null, chase: [{ name: 'Marek', pts: 2, gap: 0 }], flash: 0, need: 1, players: 2 };
const scenes = [], add = (name, i, tl, extra = {}) => { if (i >= 0) scenes.push({ name, i, tl: Math.min(tl, beats[i].duration - 0.05), ex: { t: 40 + scenes.length, seed: SEED, feed: FEED, voters: 31, king: KING, ...extra } }); };
const CALL = [{ kind: 'boost', text: 'ADA BOOSTED FRANCE', sub: null, a: 1 }];
add('v01-open', idx((b) => b.type === 'open'), 3);
const lobbies = beats.map((b, i) => (b.type === 'vote' && b.phase === 'lobby' ? i : -1)).filter((i) => i >= 0);
add('v02-lobby', lobbies[2], 7, { callouts: [{ kind: 'vote', text: 'MAREK VOTED JAPAN', sub: null, a: 1 }] });
add('v03-lobby-no-king', lobbies[1], 5, { king: KING_NONE });
const m1 = idx((b) => b.type === 'matchup'); add('v04-boost-window', m1, 9, { boost: { a: 6, b: 11 }, callouts: CALL });
add('v05-boost-notfight', m1, 9, { boost: { a: 6, b: 11 }, callouts: [{ kind: 'boost', text: 'MAREK BOOSTED BRAZIL', sub: 'NOT IN THIS FIGHT: COUNTED FOR THE NEXT PAIR', a: 1 }] });
add('v06-crown-changes', m1, 9, { boost: { a: 6, b: 11 }, king: KING_NEW, callouts: [{ kind: 'crown', text: 'ADA TAKES THE CROWN', sub: '47 PTS, 3 AHEAD OF MAREK', a: 1 }] });
const f1 = idx((b) => b.type === 'fight'); add('v07-tension', f1, beats[f1].rollAt - 1.6); add('v08-rolling', f1, beats[f1].rollAt + 0.9); add('v09-result', f1, beats[f1].resultAt + 2.0, { callouts: [{ kind: 'right', text: 'ADA CALLED IT', sub: '+3 CROWN POINTS', a: 1 }] });
add('v10-next-vote', idx((b) => b.type === 'vote' && b.phase === 'next' && b.board && b.board.length >= 2), 5, { toasts: [{ kind: 'welcome', text: 'WELCOME BEA AND CAL', a: 1 }] });
add('v11-next-vote-quiet', idx((b) => b.type === 'vote' && b.phase === 'next' && (!b.board || b.board.length === 0)), 4, { board: [] });
add('v12-standings', idx((b) => b.type === 'standings'), 5);
add('v13-forced-pair', idx((b) => b.type === 'standings' && b.forcedPair), 5);
add('v14-chaos-ballot', idx((b) => b.type === 'ballot' && b.kind === 'chaos'), 2.5, { ballot: { 1: 3, 2: 7, 3: 1 } });
add('v15-revive-ballot', idx((b) => b.type === 'ballot' && b.kind === 'revive'), 3);
const fcrit = idx((b) => b.type === 'fight' && b.nat); if (fcrit >= 0) add('v16-critical', fcrit, beats[fcrit].resultAt + 0.5);
add('v17-winner', idx((b) => b.type === 'winner'), 5.5);
{ const ri = idx((b) => b.type === 'replay'), rb = beats[Math.max(0, ri)]; add('v18-replay', ri, rb.resultAt + 1.5); }
add('v19-reconnecting', m1, 6, { chatNote: 'CHAT RECONNECTING', king: KING_NONE });
add('v20-cta', idx((b) => b.type === 'cta'), 3); add('v21-long-names', m1, 9, { king: { king: { name: 'WorldRollBattlesFan_Maximilian_von_Habsburg', pts: 1284 }, chase: [{ name: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', pts: 1200, gap: 84 }], flash: 0, need: 0, players: 9 }, callouts: [{ kind: 'vote', text: 'WORLDROLLBATTLESFAN_MAXIMILIAN BACKED UNITED ARAB EMIRATES', sub: 'NOT IN THIS FIGHT: COUNTED FOR THE NEXT PAIR', a: 1 }] });
if (args.only && args.only !== true) { const re = new RegExp(args.only); for (let k = scenes.length - 1; k >= 0; k--) if (!re.test(scenes[k].name)) scenes.splice(k, 1); }

const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-sv-')), log: () => {} }), base = `http://127.0.0.1:${bridge.port}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(1080 * RES), height: Math.ceil(1920 * RES) }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
await page.goto(`${base}/live/stage/stage.html`); await page.evaluate((p) => window.LS.init(p), { world, colors, res: RES, warm: false, layout: 'vertical' });
await page.evaluate(() => { window.__texts = []; const o = window.CB.text; window.CB.text = (g, s, x, y, op = {}) => { const w = window.CB.measure(g, String(s), op), l = op.align === 'right' ? x - w : op.align === 'center' ? x - w / 2 : x; const m = g.getTransform(); window.__texts.push({ s: String(s), size: (op.size || 24) * Math.abs(m.a) / (window.__res || 1), a: g.globalAlpha }); return o(g, s, x, y, op); }; });
await page.evaluate((r) => { window.__res = r; }, RES);
const shots = []; let bad = 0, mirrorBad = 0;
for (const sc of scenes) {
  const b = beats[sc.i], ex = { ...sc.ex }; if (ex.board === undefined && b.type !== 'vote') { for (let k = sc.i - 1; k >= 0 && !ex.board; k--) if (beats[k].type === 'vote' && beats[k].board && beats[k].board.length >= 3) ex.board = beats[k].board; }
  const S = view.stateAt(sc.i, sc.tl, ex), { map, cam, ...rest } = S, wire = JSON.parse(JSON.stringify(rest));
  const out = await page.evaluate(({ s, w }) => { window.__texts.length = 0; window.LS.draw({ ...s, t: s.t - 0.6 }); window.LS.draw(s); const texts = window.__texts.slice(); const A = document.getElementById('c').toDataURL('image/png'); window.LS.draw({ ...w, t: w.t - 0.6 }); window.LS.draw(w); const B2 = document.getElementById('c').toDataURL('image/png'); window.LS.draw(s); return { texts, same: A === B2 }; }, { s: rest, w: wire });
  if (!out.same) { mirrorBad++; console.log(`${sc.name}: the picture drawn from the mirrored (JSON) state differs from the picture drawn from the live state`); }
  const small = new Map(); for (const q of out.texts) if (q.a >= 0.2 && q.s.trim() && q.size < MIN_PX - 1e-6) small.set(q.s + '|' + q.size, q); bad += small.size; if (small.size) console.log(`${sc.name}: ${small.size} text(s) under ${MIN_PX} px: ${[...small.values()].slice(0, 4).map((q) => `${q.size.toFixed(1)}px "${q.s.slice(0, 30)}"`).join(', ')}`);
  const file = path.join(OUT, sc.name + '.png'); await (await page.$('#c')).screenshot({ path: file }); shots.push({ name: sc.name, file });
}
const W = 360, Hh = 640, sheet = await browser.newPage({ viewport: { width: W * 6 + 70, height: 20 + Math.ceil(shots.length / 6) * (Hh + 34) } });
await sheet.setContent(`<body style="margin:0;background:#111;font:14px sans-serif;color:#ddd"><div style="display:grid;grid-template-columns:repeat(6,${W}px);gap:10px;padding:10px">${shots.map((s) => `<div><img width="${W}" height="${Hh}" src="data:image/png;base64,${fs.readFileSync(s.file).toString('base64')}"><br>${s.name}</div>`).join('')}</div></body>`);
await sheet.waitForTimeout(500); await sheet.screenshot({ path: path.join(OUT, 'contact-sheet.png'), fullPage: true });
await browser.close(); bridge.close();
console.log(`${scenes.length} vertical screens drawn into ${path.relative(ROOT, OUT)}; texts under ${MIN_PX} px: ${bad}; mirror differences: ${mirrorBad}`);
process.exit(bad || mirrorBad ? 1 : 0);
