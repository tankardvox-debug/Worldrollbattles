// node live/tools/screens.mjs [--seed 7] [--out live/out/screens]
// Draws one still of EVERY screen the live show can show (lobby, next-fight vote, boost window, tension, critical roll, result, standings, rules, chaos and resurrection ballots, goal, finale, replay, call to action, long-form card),
// from a real simulated run, with the stream's own stage code. Then checks them the way a phone sees them:
//   - a contact sheet at phone size (800 px wide)
//   - a text audit: every piece of text the stage drew, with its size in a 1920 px frame; anything under the phone limit is listed (and fails the run)
// Output: PNGs in --out, contact-sheet.png, text-audit.json. Exit code 1 when a text is under the limit.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
import { Rng } from '../engine/rng.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { pickFormat } from '../engine/registry.js';
import { RunView, COUNT_GAP } from '../stage/view.js';
import { mergeContent } from '../engine/banter.js';
import { welcomeText } from '../engine/engage.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), SEED = +(args.seed || 7), OUT = path.resolve(args.out && args.out !== true ? args.out : path.join(ROOT, 'live/out/screens')); fs.mkdirSync(OUT, { recursive: true });
const PHONE_W = 800, SCALE = PHONE_W / 1920, MIN_PHONE_PX = +(args.min || 9);          // 9 px on an 800 px wide phone screen = 21.6 px in the 1920 frame
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), roster = J('live/content/countries.json'), content = mergeContent(J('live/content/last-flag-standing.banter.json'), J('live/content/shared.banter.json'), J('live/content/ties.json'));
const world = J('data/world-full.json'), colors = J('data/flag-colors.json');
const NAMES = ['Ada', 'Marek', 'Priya', 'Tomasz', 'Lena', 'Kofi', 'Sven', 'Yuki', 'Rosa', 'Omar', 'Chidi', 'Ines', 'Jonas', 'Mei', 'Dario', 'Zainab'];

// ---- a run with a busy chat, a few donors, viewers and one past champion in the Hall
let uid = 0, mid = 0; const r = new Rng(SEED ^ 0x7e57), names = roster.map((c) => c.name), fav = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy'];
const hall = [{ champion: 'BRA', runnerUp: 'JPN', topPredictor: { name: 'Ada', correct: 9, made: 12, points: 14 }, seed: 1, fights: 31, upsets: 4, field: 32 }, { champion: 'NGA', runnerUp: 'DEU', topPredictor: { name: 'Marek', correct: 8, made: 11, points: 12 }, seed: 2, fights: 31, upsets: 3, field: 32 }];
const { ctx, gen } = createRun(pickFormat('last-flag-standing'), { seed: SEED, roster, content, ledger: new Ledger(), history: { ...newHistory(), lastWinner: 'BRA' }, settings: args.mutator && args.mutator !== true ? { mutator: args.mutator } : {}, show: { viewers: () => 140, hall, runInStream: 1, streamRuns: 6 } });
const chat = ctx.chat, ev = (text) => { const u = uid++ % 40; return chat.ingest({ id: ++mid, user: NAMES[u % NAMES.length] + (u > 15 ? u : ''), userId: 'u' + u, text }); };
const { beats } = drain(gen, (b) => {
  if (b.type === 'open') { for (let i = 0; i < 40; i++) ev(r.chance(0.6) ? r.pick(fav) : r.pick(names)); chat.addThanks({ id: 'd1', kind: 'donation', user: 'Marek K', big: true }); chat.addThanks({ id: 'm1', kind: 'member', user: 'Lena_88' }); }
  if (b.type === 'vote') for (let i = 0; i < 9; i++) ev(r.chance(0.5) ? r.pick(fav) : r.pick(names));
  if (b.type === 'matchup') { for (let i = 0; i < 9; i++) { const id = r.chance(0.6) ? b.a : b.b; ev(roster.find((c) => c.id === id).name); } }
  if (b.type === 'ballot') for (let i = 0; i < 8; i++) { const cid = b.kind === 'revive' ? b.cands[r.int(Math.min(4, b.cands.length))] : null; ev(b.kind === 'chaos' ? String(1 + r.int(3)) : roster.find((c) => c.id === cid).name); }
});
const view = new RunView({ roster }); beats.forEach((b) => view.add(b));
const idx = (pred, from = 0) => { for (let i = from; i < beats.length; i++) if (pred(beats[i], i)) return i; return -1; };

const FEED = [{ text: '@Ada backed Germany', tone: 'up', a: 1 }, { text: '@Adam backed Ireland again', tone: 'info', a: 1 }, { text: '@Adam switched to United Kingdom', tone: 'up', a: 0.9 }, { text: "France isn't in this fight: vote counted for the next pair", tone: 'info', a: 0.7 }];   // the v8 wording, exactly what feedText() says
const KING = { king: { name: 'Ada', pts: 47 }, chase: [{ name: 'Marek', pts: 44, gap: 3 }], flash: 0, need: 0, players: 5 };   // v12: the King of the Stream row in the band
const scenes = [];
const add = (name, i, tl, extra = {}) => { if (i >= 0) scenes.push({ name, i, tl: Math.min(tl, beats[i].duration - 0.05), ex: { t: 40 + scenes.length, seed: SEED, feed: FEED, voters: 31, king: KING, ...extra } }); };
add('01-open', idx((b) => b.type === 'open'), 3);
const lobbies = beats.map((b, i) => (b.type === 'vote' && b.phase === 'lobby' ? i : -1)).filter((i) => i >= 0);
add('02-lobby-how', lobbies[2], 7); add('03-lobby-hall', lobbies.find((i) => beats[i].lobby && beats[i].lobby.kind === 'hall'), 7); add('04-lobby-defender', lobbies.find((i) => beats[i].lobby && beats[i].lobby.kind === 'defender'), 7);
add('05-lobby-thanks', lobbies.find((i) => beats[i].thanks && beats[i].thanks.length), beats[lobbies.find((i) => beats[i].thanks && beats[i].thanks.length) || 0].thanks[0] ? beats[lobbies.find((i) => beats[i].thanks && beats[i].thanks.length)].thanks[0].at + 1.5 : 5);
add('06-first-fight-set', idx((b) => b.type === 'lock'), 3);
const m1 = idx((b) => b.type === 'matchup'); add('07-boost-window', m1, 9, { boost: { a: 6, b: 11 } });
const mv0 = idx((b) => b.type === 'matchup'); add('07b-chat-reconnecting', mv0, 6, { chatNote: 'CHAT RECONNECTING' });
add('07c-welcome-toast', mv0, 6, { toasts: [{ kind: 'welcome', text: welcomeText(['Bea', 'Cal']), a: 1 }, { kind: 'welcome', text: welcomeText(['Marianne', 'Christopher', 'Bo', 'Cy', 'Di']), a: 1 }, { kind: 'welcome', text: welcomeText(['Ada', 'Bo', 'Cy']), a: 1 }] });
add('07i-king-and-callout', mv0, 6, { callouts: [{ kind: 'boost', text: 'MAREK BOOSTED BRAZIL', sub: 'NOT IN THIS FIGHT: COUNTED FOR THE NEXT PAIR', a: 1 }, { kind: 'crown', text: 'ADA TAKES THE CROWN', sub: '47 PTS, 3 AHEAD OF MAREK', a: 1 }], king: { ...KING, flash: 0.7 }, preds: [{ name: 'Ada', points: 4, correct: 4, made: 5 }, { name: 'Bo', points: 2, correct: 2, made: 2 }] });
add('07j-king-free', mv0, 6, { king: { king: null, chase: [], flash: 0, need: 3, players: 0 } });
add('07d-predictor-grey', mv0, 6, { preds: [{ name: 'Zed', points: 3, correct: 1, made: 1 }, { name: 'Ada', points: 4, correct: 4, made: 5 }, { name: 'Bo', points: 2, correct: 2, made: 2 }] });
// v10: the Top Predictors card with names of every length: 16+ letters, a very long one, short ones, with a 3-digit score, and the greyed "fewer than 3 calls" state
const PRED_SETS = {
  '07e-predictor-long-names': [{ name: 'WorldRollBattlesFan', points: 12, correct: 8, made: 9 }, { name: 'Maximilian_von_Habsburg_the_Third', points: 9, correct: 7, made: 8 }, { name: 'Ed', points: 4, correct: 4, made: 4 }],
  '07f-predictor-very-long': [{ name: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', points: 15, correct: 10, made: 11 }, { name: 'WORLDROLLBATTLES', points: 0, correct: 0, made: 1 }, { name: 'Zoe', points: 2, correct: 2, made: 2 }],
  '07g-predictor-grey-long': [{ name: 'WorldRollBattlesFan', points: 3, correct: 1, made: 1 }, { name: 'Maximilian_von_Habsburg_the_Third', points: 4, correct: 4, made: 5 }, { name: 'Jo', points: 2, correct: 2, made: 2 }],
  '07h-predictor-three-digit': [{ name: 'Marianne', points: 128, correct: 90, made: 100 }, { name: 'WORLDROLLBATTLES', points: 100, correct: 80, made: 90 }, { name: '\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}\u{1F9E1}', points: 99, correct: 70, made: 80 }],
};
for (const [nm, preds] of Object.entries(PRED_SETS)) add(nm, mv0, 6, { preds });
const f1 = idx((b) => b.type === 'fight'); add('08-tension-3-2-1', f1, beats[f1].rollAt - 1.6); add('09-rolling', f1, beats[f1].rollAt + 0.9); add('10-result-toasts', f1, beats[f1].resultAt + 2.0);
// v10: the corner clock in the build-up, while the dice roll, and just after the result
add('08b-corner-dice-roll-in', f1, 1.5); add('09b-corner-rolling', f1, beats[f1].rollAt + 0.6); add('10b-corner-result', f1, beats[f1].resultAt + 1.0); add('10c-corner-countdown', f1, beats[f1].resultAt + COUNT_GAP + 1.0);
const fcrit = idx((b) => b.type === 'fight' && b.nat); if (fcrit >= 0) { add('11-critical', fcrit, beats[fcrit].resultAt + 0.5); add('12-critical-after', fcrit, beats[fcrit].resultAt + 1.8); }
const fstreak = idx((b) => b.type === 'fight' && b.streaks && (b.streaks.a >= 2 || b.streaks.b >= 2)); if (fstreak >= 0) add('13-streak-flames', fstreak, 3);
const mstreak = idx((b) => b.type === 'matchup' && b.badges && (b.badges.a.length || b.badges.b.length)); if (mstreak >= 0) add('14-giant-badge', mstreak, 6);
const st = idx((b) => b.type === 'standings'); add('15-standings', st, 5);
add('15b-standings-last-pair', idx((b) => b.type === 'standings' && b.forcedPair), 5);
add('16b-challenger-vote', idx((b) => b.type === 'vote' && b.challenge && b.board && b.board.length >= 1), 5);
add('16c-round-2-vote', idx((b) => b.type === 'vote' && b.phase === 'next' && b.round && b.round.no === 2), 5);
add('16-next-vote', idx((b) => b.type === 'vote' && b.phase === 'next' && b.board && b.board.length >= 2), 5);
add('17-next-vote-quiet', idx((b) => b.type === 'vote' && b.phase === 'next' && (!b.board || b.board.length === 0)), 4, { board: [] });
add('18-rules', idx((b) => b.type === 'rules'), 4);
// v11: the pool grid (round 2 and later), the NEXT FIGHT card of a forced pair, the next-game vote after the winner
add('16d-pool-vote-r2', idx((b) => b.type === 'vote' && b.phase === 'next' && b.pool && b.pool.through.length >= 2), 5);
add('16e-pool-vote-r2-first', idx((b) => b.type === 'vote' && b.phase === 'next' && b.pool && b.pool.through.length === 0), 5);
add('15c-pool-standings-r2', idx((b) => b.type === 'standings' && b.pool && b.pool.through.length >= 3), 5);
add('15d-pool-standings-r3', idx((b) => b.type === 'standings' && b.pool && b.pool.field.length === 8 && b.pool.through.length >= 1), 5);
add('15e-forced-next-fight', idx((b) => b.type === 'standings' && b.forcedPair && b.round && b.round.name !== 'THE FINAL'), 5);
add('15f-forced-the-final', idx((b) => b.type === 'standings' && b.forcedPair && b.round && b.round.name === 'THE FINAL'), 5);
add('19-chaos-ballot', idx((b) => b.type === 'ballot' && b.kind === 'chaos'), 2.5, { ballot: { 1: 3, 2: 7, 3: 1 } });
add('20-chaos-result', idx((b) => b.type === 'ballotResult' && b.kind === 'chaos'), 1.5);
add('21-revive-ballot', idx((b) => b.type === 'ballot' && b.kind === 'revive'), 3);
add('22-revive-result', idx((b) => b.type === 'ballotResult' && b.kind === 'revive'), 2);
add('23-goal', idx((b) => b.type === 'goal'), 2);
add('24-winner', idx((b) => b.type === 'winner'), 5.5); add('24b-winner-next-game-vote', idx((b) => b.type === 'winner'), 8, { board: [{ id: 'JPN', n: 6 }, { id: 'PER', n: 4 }, { id: 'TCD', n: 3 }, { id: 'ESP', n: 2 }, { id: 'FRA', n: 1 }] }); // v11 item 19: an alliance fight (use a seed that has one, for example --seed 8): the ally walks in, says its line, throws its die, the bonus chip and burst, the result, and the chaos result card with three balls
{ const fa = idx((b) => b.type === 'fight' && b.ally), ma = fa >= 0 ? beats.findIndex((b) => b.type === 'matchup' && b.n === beats[fa].n) : -1, ca = idx((b) => b.type === 'ballotResult' && b.kind === 'chaos' && b.twist && b.twist.ally);
  if (fa >= 0) { const fb = beats[fa], ml = (beats[ma].lines || []).find((l) => l.side === 'x');
    add('19a-ally-walks-in', ma, 0.65); add('19b-ally-intro-line', ma, ml ? ml.at + 0.9 : 2.0); add('19c-ally-die-in-the-air', fa, fb.rollAt - 2.15); add('19d-ally-bonus-chip-and-burst', fa, fb.rollAt - 1.35); add('19e-ally-before-the-roll', fa, fb.rollAt - 0.6); add('19f-ally-result', fa, fb.resultAt + 1.6); }
  if (ca >= 0) add('19g-chaos-result-three-balls', ca, 2.2); }
{ const ri = idx((b) => b.type === 'replay'), rb = beats[Math.max(0, ri)];
  // v11 item 25: the replay look at its lead-in, in slow motion mid-roll and after the result, then the cut back to live (the flash and the normal colours of the next beat)
  add('25a-replay-lead-in', ri, 1.0); add('25b-replay-slow-roll', ri, rb.rollAt + 0.9); add('25-replay', ri, rb.resultAt + 1.5);
  const after = ri >= 0 ? beats.findIndex((b, k) => k > ri && b.type !== 'replay') : -1; add('25c-after-replay-snap', after, 0.08); add('25d-after-replay-live', after, 1.2); }
// v11 item 20: run with --mutator advantage|roulette|wildcrits|homecrowd|alphabet|colour to see that twist's screens
if (args.mutator && args.mutator !== true) { const M = args.mutator, op = idx((b) => b.type === 'open'), lb = lobbies.find((i) => (beats[i].lines || []).some((l) => (l.tag || '').startsWith('mut.')));
  add(`20-${M}-title-banner`, op, 3); if (lb >= 0) add(`20-${M}-host-intro-line`, lb, ((beats[lb].lines || []).find((l) => (l.tag || '').startsWith('mut.')) || { at: 2 }).at + 1.4); add(`20-${M}-lock-caption`, idx((b) => b.type === 'lock'), 3);
  const fi = idx((b) => b.type === 'fight' && !(b.twist && b.twist.id === 'suddendeath') && (M !== 'wildcrits' || (b.nat && b.nat.roll === 19)) && (M !== 'advantage' || b.adv)), fb = beats[fi];
  if (fb) { add(`20-${M}-tension`, fi, 1.8); if (M === 'roulette') { add('20-roulette-spinning', fi, fb.roulette.at + 0.5); add('20-roulette-landed', fi, fb.roulette.land + 0.5); add('20-roulette-chip-under-name', fi, fb.roulette.off - 0.3); }
    add(`20-${M}-roll`, fi, fb.rollAt + 0.9); add(`20-${M}-result`, fi, fb.resultAt + 1.2); if (M === 'advantage') add('20-advantage-landed', fi, fb.resultAt - 0.3); } }
// v11 item 26: the first fight in which a country with its own design takes part (and one between two of them, when the run has it): tension, roll and result
{ const DES = new Set(['GBR', 'USA', 'POL', 'SVK', 'TUR', 'ISR', 'SGP', 'NPL']), fb2 = (pred) => beats.findIndex((b) => b.type === 'fight' && !(b.twist && b.twist.id === 'suddendeath') && pred(b));
  const both = fb2((b) => DES.has(b.a) && DES.has(b.b)), one = fb2((b) => DES.has(b.a) || DES.has(b.b));
  const usaK = fb2((b) => b.a === 'USA' || b.b === 'USA');   // v11.2: the first fight with the USA, to see the sunglasses turn toward the opponent
  for (const [tag, k] of [['both', both], ['one', one], ['usa', usaK]]) if (k >= 0 && (tag === 'one' ? true : tag === 'usa' ? k !== one && k !== both : k !== one)) { const f = beats[k]; add(`30-designs-${tag}-${f.a}-${f.b}-tension`, k, 1.8); add(`30-designs-${tag}-${f.a}-${f.b}-roll`, k, f.rollAt + 0.9); add(`30-designs-${tag}-${f.a}-${f.b}-result`, k, f.resultAt + 1.2); } }
add('26-cta', idx((b) => b.type === 'cta'), 3); add('27-longform', idx((b) => b.type === 'longform'), 2);

if (args.only && args.only !== true) { const re = new RegExp(args.only); for (let k = scenes.length - 1; k >= 0; k--) if (!re.test(scenes[k].name)) scenes.splice(k, 1); }
const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-s-')), log: () => {} }), base = `http://127.0.0.1:${bridge.port}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
await page.goto(`${base}/live/stage/stage.html`); await page.evaluate((p) => window.LS.init(p), { world, colors, res: 1, warm: false });
await page.evaluate(() => { const o = window.CB.text; window.__texts = []; window.CB.text = (g, s, x, y, op = {}) => { const w = window.CB.measure(g, String(s), op), l = op.align === 'right' ? x - w : op.align === 'center' ? x - w / 2 : x; window.__texts.push({ s: String(s), size: op.size || 24, a: g.globalAlpha, x: l, r: l + w, y }); return o(g, s, x, y, op); }; });
const audit = {}, shots = []; let predBad = 0;
for (const sc of scenes) {
  const b = beats[sc.i], ex = { ...sc.ex }; if (ex.board === undefined && b.type !== 'vote') { for (let k = sc.i - 1; k >= 0 && !ex.board; k--) if (beats[k].type === 'vote' && beats[k].board && beats[k].board.length >= 3) ex.board = beats[k].board; if (b.type === 'open' || b.type === 'lock') ex.board = ex.board || undefined; }
  const S = view.stateAt(sc.i, sc.tl, ex);
  // two frames: the first lets the band settle (its chips glide), the second is the picture
  const texts = await page.evaluate((s) => { window.__texts.length = 0; window.LS.draw({ ...s, t: s.t - 0.6 }); window.LS.draw(s); return window.__texts.slice(); }, S);
  // v10: on every predictor scene, each row's name must end before its score column and never be drawn under 22 px; the three score columns line up
  const pred = [];
  if (/^07[d-h]-/.test(sc.name)) {
    const head = texts.find((q) => q.s === 'TOP PREDICTORS'), CARD_R = 16 + 1148;                // the card's right edge: BAND.x + BAND.w
    if (!head) pred.push('no TOP PREDICTORS card drawn'); else for (let k = 0; k < 2; k++) {                                   // v12: two predictor rows (the King row takes the third)
      const y = head.y + 28 + k * 28, row = texts.filter((q) => Math.abs(q.y - y) < 0.5 && q.x > head.x && q.a >= 0.2), pts = row.find((q) => q.s === 'PTS'), num = row.find((q) => /^\d+$/.test(q.s) && q !== pts), nm = row.find((q) => q !== pts && q !== num && q.x > head.x + 20 && q.size >= 22 && !/^\d$/.test(q.s) || (q !== pts && q !== num && q.x > head.x + 20 && !/^\d$/.test(q.s)));
      if (!pts || !num || !nm) { pred.push(`row ${k + 1}: name, score or PTS not drawn`); continue; }
      if (nm.r > num.x - 4 + 1e-6) pred.push(`row ${k + 1}: the name "${nm.s}" ends at ${nm.r.toFixed(0)} but the score starts at ${num.x.toFixed(0)}`);
      if (nm.r > CARD_R - 16 - 110 + 1e-6 && num.x - 4 < nm.r) pred.push(`row ${k + 1}: the name enters the score column`);
      if (nm.size < 22) pred.push(`row ${k + 1}: the name is ${nm.size}px`); if (pts.r > CARD_R - 16 + 1) pred.push(`row ${k + 1}: PTS leaves the card`);
      if (k === 0) var ptsX = pts.x; else if (Math.abs(pts.x - ptsX) > 0.5) pred.push(`row ${k + 1}: the PTS column does not line up`);
      (audit.__pred = audit.__pred || []).push(`${sc.name} row ${k + 1}: "${nm.s}" ${nm.size}px, ${nm.x.toFixed(0)}-${nm.r.toFixed(0)}, score from ${num.x.toFixed(0)}`);
    }
  }
  predBad += pred.length; pred.forEach((m) => console.log(`${sc.name}: ${m}`));
  const file = path.join(OUT, sc.name + '.png'); await (await page.$('#c')).screenshot({ path: file }); shots.push({ name: sc.name, file });
  const small = new Map(); for (const q of texts) { if (q.a < 0.2 || !q.s.trim()) continue; if (q.size * SCALE < MIN_PHONE_PX - 1e-6) small.set(q.s + '|' + q.size, q); }
  audit[sc.name] = { beat: b.type + (b.phase ? ':' + b.phase : '') + (b.kind ? ':' + b.kind : ''), tl: +sc.tl.toFixed(2), texts: texts.filter((q) => q.a >= 0.2).length, small: [...small.values()].map((q) => `${q.size}px "${q.s.slice(0, 40)}"`) };
}
// the contact sheet at phone size: 3 columns of 800 px wide frames
const sheet = await browser.newPage({ viewport: { width: PHONE_W * 3 + 40, height: 20 + Math.ceil(shots.length / 3) * (450 + 28) } });
await sheet.setContent(`<body style="margin:0;background:#111;font:14px sans-serif;color:#ddd"><div style="display:grid;grid-template-columns:repeat(3,${PHONE_W}px);gap:10px 10px;padding:10px">${shots.map((s) => `<div><img width="${PHONE_W}" height="450" src="data:image/png;base64,${fs.readFileSync(s.file).toString('base64')}"><div>${s.name}</div></div>`).join('')}</div></body>`, { timeout: 240000 });   // 62 pictures as data URLs are ~200 MB of HTML: the default 30 s timed out on a slow start
await sheet.waitForTimeout(500); await sheet.screenshot({ path: path.join(OUT, 'contact-sheet.png'), fullPage: true });
await browser.close(); bridge.close();
fs.writeFileSync(path.join(OUT, 'text-audit.json'), JSON.stringify(audit, null, 1));
let bad = predBad; for (const [k, v] of Object.entries(audit)) { if (k === '__pred') continue; if (v.small.length) { bad += v.small.length; console.log(`${k} (${v.beat}): ${v.small.length} text(s) under ${MIN_PHONE_PX} px on a ${PHONE_W} px phone: ${v.small.slice(0, 6).join('; ')}`); } }
console.log(`${scenes.length} screens drawn into ${path.relative(ROOT, OUT)}; texts under the phone limit: ${bad}`);
process.exit(bad ? 1 : 0);
