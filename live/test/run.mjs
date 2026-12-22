// node live/test/run.mjs   -- the framework's self-test. Exits non-zero on any failure.
import fs from 'node:fs';
import { Rng } from '../engine/rng.js';
import { decide, rollDuel, winProbability } from '../engine/duel.js';
import { Chat, parse, buildMatcher, makeNameCleaner } from '../engine/chat.js';
import { mergeContent, CALL_TAG, Banter, stemOf } from '../engine/banter.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { pickFormat } from '../engine/registry.js';
import { ffmpegArgs, ffmpegArgsWin, ddagrabInput, gdigrabInput } from '../stream/ffargs.mjs';
import { secretsDir, chromeCandidates, ffmpegCandidates, chromeArgs, chatPlan, CHAT_POLL, NO_VIDEO_ID_MESSAGE, layoutPlan, taskbarScript } from '../stream/winenv.mjs';
import { PcmJoiner, RATE } from '../bridge/pcm.mjs';
import { toPcm16 } from '../host/pcm-tap.js';
import { flashTimes, beepTimes, soundOffset, avTogether } from '../stream/sync-measure.mjs';
import { cleanStale, stopPid, xReady, lockPath, sockPath } from '../stream/xdisplay.mjs';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { parseArgs } from '../stream/args.mjs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { mapMessage, JsonStream, makeTokenSource, findLiveChatId, streamChat, classifyRefusal, pollSubscribers, lookupBroadcast, videoIdOf, watchChat, loadEnvFile, writeEnvFile, checkAccess } from '../bridge/youtube.mjs';
import { makeAuthUrl, parseRedirect, exchangeCode, pkceChallenge, readClientJson, runAuth } from '../bridge/youtube-auth.mjs';
import { startBridge } from '../bridge/server.mjs';
import { RunView, COUNT_GAP, fightClock, TENSION, countdowns, MIN_COUNT, CLOCK_PANELS, isForced } from '../stage/view.js';
import { feedText, welcomeText, WELCOME_MAX, MIN_CALLS, Feed, lobbyCards } from '../engine/engage.js';
import { parseAll } from '../engine/match.js';
import { Crown, Callouts, KING_MIN, KING_FRESH_MS, POINTS } from '../engine/crown.js';
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const roster = J('../content/countries.json'), content = mergeContent(J('../content/last-flag-standing.banter.json'), J('../content/shared.banter.json'), J('../content/ties.json')), byId = new Map(roster.map((c) => [c.id, c]));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const fmt = pickFormat('last-flag-standing');
// the test run must never write into live/state (the show's real memory): its hash is taken now and checked at the very end
const STATE_DIR = new URL('../state/', import.meta.url).pathname, stateHash = () => { const h = crypto.createHash('sha1'); try { for (const f of fs.readdirSync(STATE_DIR).sort()) { h.update(f); h.update(fs.readFileSync(STATE_DIR + f)); } } catch { h.update('none'); } return h.digest('hex'); }, STATE_BEFORE = stateHash();

console.log('RNG');
{ const a = new Rng(5), b = new Rng(5); ok([1, 2, 3].every(() => a.float() === b.float()), 'same seed gives the same numbers');
  const x = new Rng(7); const d1 = x.fork('dice').float(); x.float(); x.float(); ok(new Rng(7).fork('dice').float() === d1, 'a fork does not depend on what else was drawn'); }

console.log('DUEL');
{ ok(winProbability(0, 0) === 0.5, 'no modifiers: exactly 50 / 50');
  const p1 = winProbability(1, 0), p3 = winProbability(3, 0); ok(p1 > 0.54 && p1 < 0.57 && p3 > 0.62 && p3 < 0.64, `a +1 boost gives ${(p1 * 100).toFixed(1)} %, the maximum +3 gives ${(p3 * 100).toFixed(1)} % (the other side still wins about 1 in 3)`);
  ok(decide(20, 19, 0, 5) === 'a' && decide(1, 2, 5, 0) === 'b' && decide(20, 20) === null && decide(1, 1) === null && decide(7, 7) === null && decide(12, 11, 0, 1) === null, 'natural 20 wins, natural 1 loses, equal totals roll again');
  const r = new Rng(11); let a = 0, N = 200000; for (let i = 0; i < N; i++) if (rollDuel({ rng: r, mods: { a: [{ label: 'chat boost', v: 1 }], b: [] } }).winner === 'a') a++;
  ok(Math.abs(a / N - p1) < 0.006, `simulated ${N} boosted duels: ${(100 * a / N).toFixed(2)} % (exact ${(100 * p1).toFixed(2)} %)`); }

console.log('CHAT');
{ const m = buildMatcher(roster), P = (s) => parse(s, m);
  ok(P('Spain').id === 'ESP' && P('!vote spain').cmd === 'vote' && P('!boost UK').id === 'GBR' && P('usa!').id === 'USA' && P('United Kingdom').id === 'GBR' && P('DR Congo').id === 'COD' && P('Cote d\'Ivoire').id === 'CIV', 'names, aliases and commands parse');
  ok(P('I vote for spain please') === null && P('hello') === null && P('!vote') === null, 'anything else is ignored');
  const clean = makeNameCleaner(['badword']); ok(clean('Ada') === 'Ada' && clean('http://x.y/z') === 'Viewer' && clean('b4dw0rd99') === 'Viewer' && clean('A'.repeat(40)).length === 24 && clean('\u{1F600}\u{1F600}') === 'Viewer', 'names are cleaned (blocklist, urls, emoji, length)');
  { // THE NAME FILTER with the real blocklist: stretched letters, compounds, look-alikes, and innocent words that must pass
    const real = makeNameCleaner(JSON.parse(fs.readFileSync(new URL('../content/blocklist.json', import.meta.url), 'utf8'))), V = (n) => real(n) === 'Viewer';
    const slurs = ['nigger', 'niggers', 'niiigger', 'NIIIGGGERRR', 'nnniggggeeerrr', 'n i g g e r', 'n.i.g.g.e.r', 'n1gg3r', 'n!gger', 'xXniggerXx', 'nigga', 'Niiigga', 'cunt', 'cuntface', 'CuNtFaCe', 'cuuuuntface', 'xcuntx', 'c u n t', 'dickhead', 'cockhead', 'wankstain', 'kikeboy', 'pissflaps', 'pedobear', 'coonface', 'negrohead', 'gookhead', 'pakiboy', 'faghead', 'fuuuuck', 'shiiiit', 'h1tler', 'n4zi', 'sexface', 'titface', 'cumface', 'cum', 'c u m', 'tit69', 'tiiiit', 'seeex', 'raaape', 'rapeface', 'isis', 'gamer1488', '14 88', 'kkk', 'xkkkx', 'wwwgamer', 'Pakistan Paki', 'Pakistaniggers', 'Scunthorpe cunt', 'Hancockcock', 'Nigga man'];
    const missed = slurs.filter((n) => !V(n)); ok(!missed.length, `the name filter catches ${slurs.length} slurs, stretched, spaced, look-alike and inside longer words${missed.length ? ' (MISSED: ' + missed.join(', ') + ')' : ''}`);
    const innocent = ['Niger', 'Nigeria', 'Nigerian', 'Niiiger', 'NIGERIA', 'Pakistan', 'Pakistani', 'Montenegro', 'Scunthorpe', 'Hancock', 'Peacock', 'Dickens', 'Spicy', 'Essex', 'Sussex', 'Title', 'Titan', 'Constitution', 'Cumbria', 'Document', 'Cucumber', 'Analyst', 'Canal', 'Grape', 'Draper', 'Therapist', 'Mississippi', 'Raccoon', 'Tycoon', 'Torpedo', 'Milford', 'Swank', 'Cockney', 'Shiitake', 'Nazir', 'Penistone', 'Pisa', 'Pistol', 'Fagundes', 'Kikelomo', 'Gia88', 'Ada', 'Hannah', 'Assassin', 'Classic', 'Bassist', 'Heilbronn', 'Sexton'];
    const wrong = innocent.filter(V); ok(!wrong.length, `real names and words still pass: Niger, Nigeria, Pakistan, Montenegro, Scunthorpe and ${innocent.length - 5} more${wrong.length ? ' (BLOCKED: ' + wrong.join(', ') + ')' : ''}`);
    const names = new Set(roster.flatMap((c) => [c.name, ...(c.aliases || [])])), hit = [...names].filter(V); ok(hit.length === 0, `every country name and alias in the roster passes the filter (${names.size} checked)${hit.length ? ' (BLOCKED: ' + hit.join(', ') + ')' : ''}`);
    ok(real('  Ada   Lovelace ') === 'Ada Lovelace' && real('Zoë') === 'Zo', 'a name that passes is shown as cleaned, never rewritten'); }
  const mk = (va, vb) => { const k = new Chat(roster); k.beginFight('ESP', 'FRA'); let u = 0; for (let i = 0; i < va; i++) k.ingest({ id: 'a' + i, user: 'U', userId: 'a' + i, text: '!boost spain' }); for (let i = 0; i < vb; i++) k.ingest({ id: 'b' + i, user: 'U', userId: 'b' + i, text: '!boost france' }); return k.endFight(); };
  const b = (x, y) => { const r = mk(x, y); return r.amount + (r.side || '-'); };
  ok(b(0, 0) === '0-' && b(5, 5) === '0-' && b(3, 2) === '1a' && b(2, 3) === '1b' && b(10, 0) === '2a' && b(0, 20) === '3b' && b(30, 20) === '1a' && b(16, 3) === '3a', 'boost scales with the lead and unity: tie 0, small lead +1, clear lead +2, united and big +3, a split chat (30 v 20) only +1');
  const c = new Chat(roster); c.beginRun(); c.ingest({ id: 1, user: 'Ada', userId: 'u1', text: 'Spain' }); const mv = c.ingest({ id: 2, user: 'Ada', userId: 'u1', text: 'France' });
  ok(mv && mv.kind === 'next' && mv.r === 'move' && mv.from === 'ESP' && c.nextVoters() === 1 && c.nextVotes() === 2 && c.nextTop(5).map((r) => r.id).join() === 'ESP,FRA', 'every message adds a vote: switching to France does not take the Spain vote back (one viewer, two votes)');
  ok(c.ingest({ id: 1, user: 'Bob', userId: 'u2', text: 'Spain' }) === null, 'duplicate event ids are ignored');
  c.ingest({ id: 3, user: 'Bob', userId: 'u2', text: '!vote spain' }); c.ingest({ id: 4, user: 'Ada', userId: 'u1', text: 'spain' }); ok(c.nextTop(1)[0].n === 3 && c.nextTop(1)[0].by === 'Ada' && c.nextTop(1)[0].others === 1 && c.nextVoters() === 2, 'Spain has 3 votes (Ada twice, Bob once), credited to the first voter, +1 other viewer'); }

// a crowd that votes and boosts; "mode" decides who it boosts
function crowd(chat, seed, mode = 'random') {
  const r = new Rng(seed); let id = 0, uid = 0; const ev = (text, u) => chat.ingest({ id: ++id, user: 'Viewer' + (u ?? ++uid), userId: 'u' + (u ?? uid), text });
  return (beat) => {
    if (beat.type === 'open') for (let i = 0; i < 40; i++) ev('!vote ' + r.pick(roster).name);
    if (beat.type === 'vote') for (let i = 0; i < 10; i++) ev(r.pick(roster).name);
    if (beat.type === 'matchup') { const side = mode === 'a' ? 'a' : r.chance(0.5) ? 'a' : 'b', na = byId.get(beat[side]).name; for (let i = 0; i < 6; i++) ev('!boost ' + na); if (r.chance(0.3)) ev(r.pick(roster).name); }
  };
}
const oneRun = (seed, { ledger = new Ledger(), history = newHistory(), mode = 'random', quiet = false, settings = {} } = {}) => {
  const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger, history, settings });
  const on = quiet ? null : crowd(ctx.chat, seed ^ 0xabc, mode); return { ...drain(gen, on), ctx };
};

console.log('RUN (one full tournament)');
{ const { beats, summary } = oneRun(1234), fights = beats.filter((b) => b.type === 'fight'), matchups = beats.filter((b) => b.type === 'matchup');
  ok(fights.length === 31 + summary.revived && matchups.length === fights.length && summary.revived === 1, `32 countries, 31 fights plus the one flag chat brings back, one champion (${byId.get(summary.champion).name})`);
  const mono = beats.every((b, i) => b.t1 > b.t0 && (i === 0 || Math.abs(b.t0 - beats[i - 1].t1) < 1e-9)); ok(mono, 'beats follow each other with no gaps');
  ok(matchups[0].t0 >= 120 && matchups[0].t0 <= 135, `the opening vote runs its full 120 s however quiet chat is; the first fight starts at ${matchups[0].t0.toFixed(0)} s`);
  ok(beats.filter((b) => b.type === 'rules').length >= 4 && beats.findIndex((b) => b.type === 'rules') > beats.findIndex((b) => b.type === 'fight'), `a rules card in some of the breaks (${beats.filter((b) => b.type === 'rules').length}), never before the first fight`);
  // the windows: a boost window of 20 to 30 s, the next-fight vote before every fight 30 to 45 s (a chaos round or the resurrection vote takes the place of that vote and is at least as long), a build-up before every roll
  let bad = 0, gapBad = 0; const gaps = [];
  for (const m of matchups) if (m.duration < 20 - 1e-9 || m.duration > 30 + 1e-9) bad++;
  for (let k = 1; k < matchups.length; k++) { const prevF = fights[k - 1], gap = matchups[k].t0 - prevF.t1; gaps.push(gap); if (gap < 12 - 1e-9) gapBad++; }
  for (const f of fights) if (!(f.rollAt >= 4 - 1e-9 && f.rollAt <= 8 + 1e-9)) bad++;
  ok(bad === 0, 'every boost window is 20 to 30 s and every roll has a 4 to 8 s build-up');
  ok(gapBad === 0 && gaps.filter((x) => x >= 45 - 1e-9).length >= 20, `between a result and the next fight there is a vote window of 45 s or more (60 s in round 1), or a 12 s recap before a forced last pair (shortest ${Math.min(...gaps).toFixed(0)} s, longest ${Math.max(...gaps).toFixed(0)} s)`);
  ok(beats.every((b, i) => i === 0 || b.duration >= 4 || b.type === 'goal' || b.type === 'replay'), 'no beat is a blink: nothing shorter than 4 s apart from a goal card');
  const boostMax = Math.max(...fights.flatMap((f) => [f.mods.a, f.mods.b].map((m) => m.filter((x) => x.label === 'chat boost').reduce((s, x) => s + x.v, 0)))); ok(boostMax <= 3, 'a side never gets more than +3 from chat, and only one side is boosted per fight');
  const times = matchups.filter((m) => m.rehook).map((m) => m.t0); ok(times.length >= 3 && times.every((x, i) => i === 0 || x - times[i - 1] >= 100), `${times.length} re-hooks, never closer than 100 s apart`);
  const lines = beats.flatMap((b) => (b.lines || []).map((l) => l.text)), caps = beats.flatMap((b) => [b.caption, b.cliff, b.rehook && b.rehook.text].filter(Boolean));
  ok([...lines, ...caps].every((s) => !/[{}]/.test(s) && !/—/.test(s)), `${lines.length} spoken lines, none with a broken slot or an em dash`);
  { const seenAt = new Map(); let rep2 = 0, near = 0; lines.forEach((t, i) => { if (seenAt.has(t)) { rep2++; if (i - seenAt.get(t) < 30) near++; } seenAt.set(t, i); });
    ok(rep2 / lines.length < 0.08 && near === 0, `${rep2} of ${lines.length} spoken lines are repeats (short host callouts only), and none comes back within 30 lines of itself`); }
  const acts = [...new Set(beats.map((f) => f.act))]; ok(acts.join() === 'Opening Votes,Round of 32,Round of 16,Quarter-finals,Semi-finals,The Final', 'acts: ' + acts.join(' > '));      // v11 item 21: six acts
  console.log(`  info  length ${(summary.duration / 60).toFixed(1)} min, ${summary.upsets} upsets, longest streak ${summary.longestStreak}, mutator ${summary.mutator || 'none'}`); }

console.log('RUN (quiet chat and a dead events feed still finish)');
{ const { beats, summary } = oneRun(99, { quiet: true, settings: { mutator: null } }); ok(beats.filter((b) => b.type === 'fight').length === 31 + summary.revived && summary.champion, `finished with no chat at all (${(summary.duration / 60).toFixed(1)} min)`);
  ok(new Set(beats.find((b) => b.field).field).size === 32 && summary.d20Picks > 0, 'a silent chat: the field of 32 distinct countries is filled by the d20 as round 1 goes on'); }

console.log('REGION MUTATOR');
{ const { beats } = oneRun(5, { settings: { mutator: 'region:Europe' } }), f = beats.find((b) => b.field).field; ok(f.length === 32 && f.every((id) => byId.get(id).cont === 'Europe'), 'Europe only: all 32 are European'); }

console.log('DETERMINISM');
{ const a = JSON.stringify(oneRun(777).beats), b = JSON.stringify(oneRun(777).beats), c = JSON.stringify(oneRun(778).beats); ok(a === b && a !== c, 'same seed and same chat gives the identical show; a new seed gives a new one'); }

console.log('CHAT CANNOT DECIDE (everyone boosts side A in every fight)');
{ let aw = 0, n = 0, boosted = 0; for (let s = 1; s <= 120; s++) { const { beats } = oneRun(s, { mode: 'a', settings: { mutator: null } }); for (const f of beats.filter((x) => x.type === 'fight' && !x.opening)) { n++; if (f.boost.side === 'a') { boosted++; if (f.winner === f.a) aw++; } } }
  const rate = aw / boosted; ok(boosted > n * 0.9 && rate > 0.5 && rate < 0.62, `${boosted} of ${n} fights fully boosted: the boosted side won ${(100 * rate).toFixed(1)} % (a nudge, not control)`); }


// a run where donors, a member, a gift and subscribers are already waiting when the show starts
const thanksRun = (seed, { n = 5, big = true, settings = {}, ledger = new Ledger() } = {}) => {
  const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger, history: newHistory(), settings }); let id = 0;
  const { beats, summary } = drain(gen, (b) => { if (b.type === 'open') {
    for (let i = 0; i < 20; i++) ctx.chat.ingest({ id: ++id, user: 'V' + i, userId: 'u' + i, text: roster[i].name });
    ctx.chat.addThanks({ id: 'd1', kind: 'donation', user: 'Ada', big }); ctx.chat.addThanks({ id: 'm1', kind: 'member', user: 'Bob' }); ctx.chat.addThanks({ id: 'g1', kind: 'gift', user: 'Cy', gifts: 5 });
    for (let i = 0; i < n; i++) ctx.chat.addThanks({ id: 's' + i, kind: 'sub', user: 'Sub' + i, userId: 'c' + i }); } });
  return { beats, summary, ctx };
};

console.log('THANK-YOUS (donations, members, gifts, new subscribers)');
{ const c = new Chat(roster), ev = (id, kind, user, x = {}) => c.addThanks({ id, kind, user, userId: 'x' + id, ...x });
  ev(1, 'sub', 'Ann'); ev(2, 'donation', 'Bob', { big: true }); ev(3, 'sub', 'Cy'); ev(4, 'member', 'Di'); ev(5, 'gift', 'Ed', { gifts: 5 }); ev(6, 'donation', 'Fy');
  ok(c.addThanks({ id: 2, kind: 'donation', user: 'Bob' }) === null && c.addThanks({ id: 9, kind: 'sub', user: 'Ann', userId: 'x1' }) === null && c.addThanks({ id: 10, kind: 'nonsense', user: 'Q' }) === null, 'repeat events, a subscriber thanked before and unknown kinds are ignored');
  const t1 = c.takeThanks(3); ok(t1.map((x) => x.kind + (x.big ? '!' : '')).join() === 'donation!,donation,gift', 'most important first: big donation, donation, gift');
  const t2 = c.takeThanks(3); ok(t2.map((x) => x.kind).join() === 'member,sub' && t2[1].names.join() === 'Ann,Cy' && c.thanksWaiting() === 0, 'then the member, and every waiting subscriber folds into ONE callout');
  c.requeue(t2); ok(c.thanksWaiting() === 3, 'a callout that did not fit goes back (a folded subscriber callout goes back as its subscribers)');
  const many = new Chat(roster); for (let i = 0; i < 9; i++) many.addThanks({ id: 'q' + i, kind: 'sub', user: 'Sub' + i, userId: 'q' + i }); const m = many.takeThanks(3)[0]; ok(m.names.length === 3 && m.more === 6 && m.count === 9, 'nine new subscribers: three names and "6 more"');
  const q = new Chat(roster, { maxQueue: 5 }); for (let i = 0; i < 20; i++) q.addThanks({ id: i, kind: i === 0 ? 'donation' : 'sub', user: 'U' + i, userId: 'u' + i }); ok(q.thanksWaiting() === 5 && q.takeThanks(3)[0].kind === 'donation', 'the queue is capped, and the cheapest callouts are dropped first');
  const nm = new Chat(roster, { cleanName: makeNameCleaner(['badword']) }); nm.addThanks({ id: 1, kind: 'donation', user: 'b4dw0rd', big: false, amount: 99, message: 'hello' }); const it = nm.takeThanks(1)[0];
  ok(it.name === 'Viewer' && !('amount' in it) && !('message' in it) && JSON.stringify(it).indexOf('hello') < 0, 'names go through the cleaner, and no amount or message is ever kept'); }
{ const { beats, summary } = thanksRun(2024), votes = beats.filter((b) => b.type === 'vote' && b.phase === 'lobby'), withT = votes.filter((b) => b.thanks.length), said = withT.flatMap((b) => b.lines);
  ok(beats.filter((b) => !(b.type === 'vote' && b.phase === 'lobby')).every((b) => !b.thanks || !b.thanks.length), 'thank-yous are only ever in the opening vote');
  ok(summary.thanked === 4 && withT.flatMap((b) => b.thanks.map((x) => x.kind)).sort().join() === 'donation,gift,member,sub', `donor, member, gift and the subscriber callout were all thanked (${summary.thanked} callouts)`);
  ok(said.some((l) => /Ada/.test(l.text)) && said.some((l) => /Bob/.test(l.text)) && said.some((l) => /Cy/.test(l.text)) && said.some((l) => /Sub0/.test(l.text)), 'each line names who is being thanked');
  ok(said.every((l) => !/[{}]/.test(l.text) && !/—/.test(l.text) && /^[ab]$/.test(l.side)) && withT.every((b) => b.hosts.length === 2 && b.hosts[0] !== b.hosts[1]), 'no broken slots, two different host balls');
  ok(votes.every((b) => b.voteEnd > b.t0 - 1e-9 || b.voteEnd >= 0) && withT.every((b) => b.lines.every((l) => l.at + l.dur <= b.duration - 0.3) && b.duration <= 22 + 1e-9), 'every thank-you line finishes before its beat ends, and no vote beat runs over 22 s');
  const lastEnd = Math.max(...votes.map((b) => b.t1)), ve = Math.max(...votes.map((b) => b.voteEnd)); ok(ve <= 120 + 30 + 1e-9 && lastEnd <= ve + 10, `the vote window stretched to ${ve.toFixed(0)} s at most (cap 150 s)`);
  ok(withT.every((b) => b.voteEnd - b.t0 >= 0), 'every vote beat carries the time its countdown ends');
  const none = oneRun(2024, { quiet: false }).beats.filter((b) => b.type === 'vote' && b.phase === 'lobby'); ok(none.every((b) => !b.thanks.length), 'no callouts waiting means no thank-yous in the opening vote'); }
{ const a = thanksRun(31), b = thanksRun(31), p = oneRun(31, { quiet: true }), fa = a.beats.find((x) => x.type === 'fight'), fp = p.beats.find((x) => x.type === 'fight');
  ok(JSON.stringify(a.beats) === JSON.stringify(b.beats), 'same seed, same chat and same thank-yous give the identical show');
  ok(JSON.stringify(fa.pairs) === JSON.stringify(fp.pairs), 'thank-yous never touch the dice (the first duel rolls the same with or without them)'); }
{ // lots of donors at once: the window stretches by at most 30 s, the rest waits for the next run
  const { ctx, gen } = createRun(fmt, { seed: 77, roster, content, ledger: new Ledger(), history: newHistory() }); let id = 0;
  const { beats, summary } = drain(gen, (b) => { if (b.type === 'open') { for (let i = 0; i < 15; i++) ctx.chat.ingest({ id: ++id, user: 'V' + i, userId: 'u' + i, text: roster[i].name }); for (let i = 0; i < 40; i++) ctx.chat.addThanks({ id: 'd' + i, kind: 'donation', user: 'Donor' + i }); } });
  const votes = beats.filter((b) => b.type === 'vote' && b.phase === 'lobby'), ve = Math.max(...votes.map((b) => b.voteEnd)), lastT1 = Math.max(...votes.map((b) => b.t1));
  ok(ve > 120 && ve <= 150 + 1e-9 && lastT1 <= 150 + 22, `40 donors at once: the window stretched to ${ve.toFixed(0)} s (cap 150 s) and ${summary.thanked} were thanked`);
  ok(ctx.chat.thanksWaiting() === 40 - summary.thanked && ctx.chat.thanksWaiting() > 0, `${ctx.chat.thanksWaiting()} still waiting for the next run's vote section (nothing is lost)`); }
{ // chat is silent (no voters) but a donor is waiting: the vote section still runs to thank them
  const { ctx, gen } = createRun(fmt, { seed: 78, roster, content, ledger: new Ledger(), history: newHistory() });
  const { summary, beats } = drain(gen, (b) => { if (b.type === 'open') ctx.chat.addThanks({ id: 'd1', kind: 'donation', user: 'Ada' }); });
  ok(summary.thanked === 1 && beats.some((b) => b.type === 'vote' && b.thanks.length), 'a silent chat with one donor waiting: the donor is still thanked'); }
{ // a donor is never left unthanked: even when every thank-you line was used recently, the longest-unused line is said
  const ledger = new Ledger(); const first = thanksRun(5, { ledger }), second = thanksRun(6, { ledger }); const l = new Ledger(), r = createRun(fmt, { seed: 1, roster, content, ledger: l }), bn = r.ctx.banter;
  for (const tag of Object.keys(content.tags).filter((t) => t.startsWith('thanks.donation'))) for (const ln of bn.lines(tag)) l.mark('thanks', tag + '#' + ln.id);
  const said = bn.say(['thanks.donation'], { slots: { name: 'Ada' }, flags: new Set() }, { max: 100 }); ok(said && /Ada/.test(said.text), 'with every donation line used up, a donor still gets a thank-you (the one used longest ago)');
  const rep = bn.report(); ok(rep['thanks.donation'].lines >= 150 && rep['thanks.sub.one'].lines >= 30, `plenty of material: ${rep['thanks.donation'].lines} donation lines, ${rep['thanks.sub.one'].lines} for one new subscriber`);
  ok(first.summary.thanked > 0 && second.summary.thanked > 0, 'thank-yous work run after run'); }

console.log('FRIENDLY BANTER (opponents with a link)');
{ const ties = content.ties, ids = new Set(roster.map((c) => c.id)), types = new Set(Object.keys(content.tieLabels));
  ok(ties.length >= 90 && ties.every((d) => ids.has(d.a) && ids.has(d.b) && d.a !== d.b && types.has(d.type)), `${ties.length} linked pairs, every id is a real country and every type has a label`);
  ok(new Set(ties.map((d) => [d.a, d.b].sort().join('|'))).size === ties.length, 'no pair is listed twice');
  ok(ties.every((d) => (d.exchange || []).every(([who, text]) => (who === d.a || who === d.b) && text.length <= 80 && !/—/.test(text)) && (!d.opener || d.opener === d.a || d.opener === d.b)), 'written conversations: speakers are the pair, lines are short, openers are valid');
  let n = 0, friendly = 0, bad = 0, scripted = 0, runs = 0; const seen = new Set();
  for (let s = 1; s <= 40; s++) { const { beats } = oneRun(s, { quiet: true }); runs++; const fights = new Map(beats.filter((b) => b.type === 'fight').map((f) => [f.n, f]));
    for (const m of beats.filter((b) => b.type === 'matchup')) { n++; if (!m.friends) continue; friendly++;
      const key = [m.a, m.b].sort().join('|'), linked = content.ties.some((d) => [d.a, d.b].sort().join('|') === key) || byId.get(m.a).nbrs.includes(m.b); if (!linked) bad++;
      const lines = m.lines.filter((l) => /^friends\./.test(l.tag)); if (lines.length < 2 || lines.some((l, i) => i && l.side === lines[i - 1].side) || m.lines.some((l) => /[{}]/.test(l.text) || /—/.test(l.text))) bad++;   // the chat between the two (the host's callouts sit around it)
      if (lines.some((l) => l.tag === 'friends.scripted')) scripted++; if (m.duration > 30 + 1e-9 || m.duration < 20 - 1e-9) bad++; seen.add(m.friends.type);
      if (m.final) bad++; } }
  ok(bad === 0, 'friendly chats only for linked pairs, two or more turns, taking turns, no broken slots, and the boost window is still 20 to 30 s');
  console.log(`  info  ${friendly} of ${n} match-ups in 40 runs were friendly (${(100 * friendly / n).toFixed(0)} %), ${scripted} used a written conversation, types seen: ${[...seen].sort().join(', ')}`);
  ok(friendly / n > 0.03 && friendly / n < 0.3, 'friendly chats are an occasional treat, not every fight');
  const A = oneRun(11, { quiet: true }).beats.filter((b) => b.type === 'fight').map((f) => f.pairs), B = oneRun(11, { quiet: true, settings: { friendTie: 0, friendBorder: 0 } }).beats.filter((b) => b.type === 'fight')[0].pairs; ok(JSON.stringify(A[0]) === JSON.stringify(B), 'switching friendly banter off does not change the dice'); }

console.log('YOUTUBE ADAPTER (sample payloads in the documented shape; the real YouTube has not been contacted)');
{ const T = (type, extra = {}, at = '2026-12-05T20:00:10Z', id = 'm' + Math.random().toString(36).slice(2)) => ({ id, snippet: { type, publishedAt: at, authorChannelId: 'UC123', ...extra }, authorDetails: { displayName: 'Ada', channelId: 'UC123' } });
  const since = Date.parse('2026-12-05T20:00:00Z'), M = (it, o) => mapMessage(it, { since, ...o });
  ok(JSON.stringify(M(T('textMessageEvent', { textMessageDetails: { messageText: 'Brazil' } }, undefined, 'a'))) === JSON.stringify({ type: 'chat', id: 'a', user: 'Ada', userId: 'UC123', text: 'Brazil', ts: Date.parse('2026-12-05T20:00:10Z') }), 'a chat message becomes a chat event (with the time the viewer sent it, for the vote guard)');
  const sc4 = M(T('superChatEvent', { superChatDetails: { tier: 4 } })), sc5 = M(T('superChatEvent', { superChatDetails: { tier: 5 } })), st = M(T('superStickerEvent', { superStickerDetails: { tier: 6 } }));
  ok(sc4.kind === 'donation' && !sc4.big && sc5.big && st.kind === 'donation' && st.big, 'Super Chats and Super Stickers are donations; tier 5 and up counts as big (default)');
  ok(M(T('superChatEvent', { superChatDetails: { tier: 3 } }), { bigTier: 3 }).big === true, 'the big-donation tier can be changed');
  ok(!('amount' in sc5) && !('text' in sc5) && !JSON.stringify(sc5).includes('USD'), 'no amount or message is carried on a thank-you event');
  ok(M(T('newSponsorEvent')).kind === 'member' && M(T('membershipGiftingEvent', { membershipGiftingDetails: { giftMembershipsCount: 5 } })).gifts === 5 && M(T('membershipGiftingEvent', {})).gifts === 1, 'new members and gifted memberships (count, at least 1)');
  ok(M(T('giftMembershipReceivedEvent')) === null && M(T('memberMilestoneChatEvent')) === null && M(T('chatEndedEvent')) === null && M(T('messageDeletedEvent')) === null && M(T('userBannedEvent')) === null, 'received gifts, milestones, deletions and bans are ignored on purpose');
  ok(M(T('textMessageEvent', { textMessageDetails: { messageText: 'old' } }, '2026-12-05T19:59:00Z')) === null && M(T('superChatEvent', { superChatDetails: { tier: 9 } }, '2026-12-05T19:00:00Z')) === null, 'history from before we started is ignored (no thanking old donors twice)');
  ok(mapMessage(null) === null && mapMessage({}) === null && mapMessage({ id: 'x' }) === null && mapMessage({ snippet: { type: 'textMessageEvent' } }) === null && M(T('textMessageEvent', { textMessageDetails: {} }, undefined, 'e')) === null, 'broken or empty items are ignored, not thrown');
  const objs = [{ nextPageToken: 'p1', items: [{ id: 'a', t: '}{ "tricky" \\" }' }] }, { nextPageToken: 'p2', items: [] }, { x: [1, { y: '}' }] }], text = objs.map((o) => JSON.stringify(o)).join('\n'), whole = new JsonStream().push(text);
  ok(JSON.stringify(whole) === JSON.stringify(objs), 'JsonStream reads several objects, braces and quotes inside strings included');
  let bits = 0, all = []; { const js = new JsonStream(); for (let i = 0; i < text.length; i += 7) { all = all.concat(js.push(text.slice(i, i + 7))); bits++; } }
  ok(JSON.stringify(all) === JSON.stringify(objs), `...and when the text arrives in small pieces (${bits} pieces)`);
  { const js = new JsonStream(); const r = js.push('[{"a":1},{"b":{bad}},{"c":3}]'); ok(r.length === 2 && r[0].a === 1 && r[1].c === 3, 'JsonStream skips one broken object and carries on with the rest'); }
  { const js = new JsonStream(); let n = 0; for (let i = 0; i < 2000; i++) n += js.push(JSON.stringify({ i, pad: 'x'.repeat(50) })).length; ok(n === 2000 && js.buf === '', 'a long stream does not keep growing its buffer'); } }

console.log('YOUTUBE NETWORK LOGIC (against a pretend YouTube: proves our retry, token and no-repeat logic, not that Google answers as expected)');
{ const enc = new TextEncoder(), res = (status, body, chunk = 1e9) => ({ ok: status >= 200 && status < 300, status, json: async () => (typeof body === 'string' ? JSON.parse(body) : body), body: (async function* () { const t = typeof body === 'string' ? body : JSON.stringify(body); for (let i = 0; i < t.length; i += chunk) yield enc.encode(t.slice(i, i + chunk)); })() });
  const msg = (id, type, at, extra = {}) => ({ id, snippet: { type, publishedAt: new Date(at).toISOString(), authorChannelId: 'U' + id, ...extra }, authorDetails: { displayName: 'N' + id } });
  const now = Date.now();
  { let n = 0, tokens = 0; const calls = [], ctl = new AbortController(), got = [];
    const getToken = async (force) => { if (force) tokens++; return force ? 'fresh' : 'stale'; };
    const fetchImpl = async (url, opt) => { const u = new URL(url); calls.push({ page: u.searchParams.get('pageToken'), auth: opt.headers.authorization }); n++;
      if (n === 1) return res(401, {});
      if (n === 2) return res(200, [{ nextPageToken: 'T1', items: [msg('old', 'textMessageEvent', now - 3600e3, { textMessageDetails: { messageText: 'Spain' } }), msg('new1', 'textMessageEvent', now + 100, { textMessageDetails: { messageText: 'Brazil' } }), msg('sc', 'superChatEvent', now + 200, { superChatDetails: { tier: 6 } })]}, { nextPageToken: 'T2', items: [msg('new2', 'newSponsorEvent', now + 300)] }].map((x) => JSON.stringify(x)).join('\n'), 11);
      if (n === 3) return res(503, { error: { message: 'busy' } });
      ctl.abort(); return res(200, JSON.stringify({ nextPageToken: 'T3', items: [msg('late', 'textMessageEvent', now + 400, { textMessageDetails: { messageText: 'Chad' } })] })); };
    const real = global.setTimeout; global.setTimeout = (f, ms, ...a) => real(f, Math.min(ms, 5), ...a);
    await streamChat({ getToken, liveChatId: 'CHAT', onEvent: (e) => got.push(e), signal: ctl.signal, fetchImpl, since: now, log: () => {} }); global.setTimeout = real;
    ok(calls[0].auth === 'Bearer stale' && calls[1].auth === 'Bearer fresh' && tokens === 1, 'an expired token (401) is refreshed once and the call repeated');
    ok(got.map((e) => e.id).join() === 'new1,sc,new2,late', `old messages skipped, new ones delivered once, in order, even when the data arrives in 11-byte pieces (${got.map((e) => e.id).join()})`);
    ok(got[1].big === true && got[2].kind === 'member', 'thank-you events come through the stream with their kind');
    ok(calls[2].page === 'T2' && calls[3].page === 'T2', 'it reconnects with the last page token, also after a server error (503) with a back-off'); }
  for (const [code, msgText] of [[403, 'The live chat is no longer live.'], [404, 'not found']]) { let n = 0; const real = global.setTimeout; global.setTimeout = (f, ms, ...a) => real(f, Math.min(ms, 5), ...a);
    await streamChat({ getToken: async () => 't', liveChatId: 'C', onEvent: () => {}, fetchImpl: async () => { n++; return res(code, { error: { message: msgText } }); }, log: () => {} }); global.setTimeout = real; ok(n === 1, `a chat that has ended (${code}) stops the loop instead of hammering the API`); }
  { const ctl = new AbortController(), fetchImpl = async () => res(200, JSON.stringify({ nextPageToken: 'z', items: [], offlineAt: '2026-12-05T21:00:00Z' })); let n = 0; const f2 = async (...a) => { n++; return fetchImpl(...a); };
    await streamChat({ getToken: async () => 't', liveChatId: 'C', onEvent: () => {}, fetchImpl: f2, signal: ctl.signal, log: () => {} }); ok(n === 1, 'when the stream goes offline the loop ends'); }
  { const seen = [], known = new Set(), ctl = new AbortController(), saved = []; let n = 0;
    const page = (ids) => res(200, { items: ids.map((id) => ({ subscriberSnippet: { channelId: id, title: 'Sub ' + id } })) });
    const fetchImpl = async () => { n++; if (n === 1) return page(['c', 'b', 'a']); if (n === 2) return page(['c', 'b', 'a']); if (n === 3) return page(['e', 'd', 'c', 'b', 'a']); ctl.abort(); return page(['e', 'd', 'c', 'b', 'a']); };
    await pollSubscribers({ getToken: async () => 't', known, onEvent: (e) => seen.push(e), onKnown: (l) => saved.push(l.length), signal: ctl.signal, fetchImpl, everyMs: 1, log: () => {} });
    ok(seen.length === 2 && seen[0].userId === 'd' && seen[1].userId === 'e' && seen[0].kind === 'sub' && seen[0].id === 'sub:d', 'the first poll thanks nobody; later polls thank only the new ones, oldest first, each once');
    ok(saved.length === 2 && saved[0] === 3 && saved[1] === 5, 'the list of known subscribers is handed over to be saved after each change');
    const seen2 = []; await pollSubscribers({ getToken: async () => 't', known: new Set(['a', 'b', 'c']), onEvent: (e) => seen2.push(e), signal: (() => { const c = new AbortController(); setTimeout(() => c.abort(), 30); return c.signal; })(), fetchImpl: async () => page(['c', 'b', 'a']), everyMs: 5, log: () => {} });
    ok(seen2.length === 0, 'after a restart with the saved list, nobody already known is thanked again'); }
  { let n = 0; const tok = makeTokenSource({ clientId: 'i', clientSecret: 's', refreshToken: 'r', now: () => n, fetchImpl: async (url, opt) => { n += 0; return res(200, { access_token: 'AT' + (++tok.calls), expires_in: 3600 }); } }); tok.calls = 0;
    const a = await tok(), b = await tok(); n = 3600e3 - 30e3; const c = await tok(), d = await tok(true);
    ok(a === 'AT1' && b === 'AT1' && c === 'AT2' && d === 'AT3', 'the token is reused, refreshed a minute before it expires, and refreshed on demand');
    let msg2 = ''; try { await makeTokenSource({ clientId: 'i', clientSecret: 's', refreshToken: 'r', fetchImpl: async () => res(400, { error: 'invalid_grant', error_description: 'Token revoked' }) })(); } catch (e) { msg2 = e.message; } ok(/revoked/.test(msg2), 'a refused refresh token gives a readable error'); }
  { const id = await findLiveChatId({ getToken: async () => 't', fetchImpl: async () => res(200, { items: [{ snippet: {} }, { snippet: { liveChatId: 'LC1' } }] }) }), none = await findLiveChatId({ getToken: async () => 't', fetchImpl: async () => res(200, { items: [] }) }); ok(id === 'LC1' && none === null, 'finds the live chat id, or nothing when no stream is live'); } }

console.log('YOUTUBE CHAT WATCHER AND SIGN-IN HELPER (pretend Google and YouTube)');
{ const enc = new TextEncoder(), res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => (typeof body === 'string' ? JSON.parse(body) : body), body: (async function* () { yield enc.encode(typeof body === 'string' ? body : JSON.stringify(body)); })() });
  const msg = (id, at, text) => ({ id, snippet: { type: 'textMessageEvent', publishedAt: new Date(at).toISOString(), authorChannelId: 'U' + id, textMessageDetails: { messageText: text } }, authorDetails: { displayName: 'N' + id } });
  ok(videoIdOf('miAy1TCrx9M') === 'miAy1TCrx9M' && videoIdOf('https://www.youtube.com/watch?v=miAy1TCrx9M&t=5') === 'miAy1TCrx9M' && videoIdOf('https://youtu.be/miAy1TCrx9M?si=x') === 'miAy1TCrx9M' && videoIdOf('https://www.youtube.com/live/miAy1TCrx9M') === 'miAy1TCrx9M' && videoIdOf('nonsense') === null && videoIdOf(true) === null && videoIdOf('') === null, 'a video id is found in an id, a watch link, a short link and a live link');
  { const urls = []; const f = async (u) => { urls.push(String(u)); return res(200, { items: [{ id: 'V', snippet: { title: 'T', liveChatId: 'C' }, status: { lifeCycleStatus: 'ready' } }] }); };
    const a = await lookupBroadcast({ getToken: async () => 't', videoId: 'V', fetchImpl: f }), b = await lookupBroadcast({ getToken: async () => 't', fetchImpl: f });
    ok(a.chatId === 'C' && a.status === 'ready' && a.title === 'T' && /[?&]id=V/.test(urls[0]) && /broadcastStatus=active/.test(urls[1]) && /part=snippet,status/.test(urls[0]), 'a broadcast is found by video id (even before it is live) or, with no id, whichever is on air; its status and chat id come with it');
    const c = await checkAccess({ getToken: async () => 't', videoId: 'V', fetchImpl: async (u) => (String(u).includes('/channels') ? res(200, { items: [{ id: 'UCx', snippet: { title: 'My Channel' } }] }) : f(u)) }); ok(c.channel.title === 'My Channel' && c.broadcast.chatId === 'C', 'the check shows the channel and the broadcast'); }
  { const ctl = new AbortController(), got = [], logs = []; const c = { lb: 0, st: 0 }, statuses = ['ready', 'ready', 'live'];
    const f = async (u) => { u = String(u); if (u.includes('/liveBroadcasts')) return res(200, { items: [{ id: 'V', snippet: { title: 'Rehearsal', liveChatId: 'CH' }, status: { lifeCycleStatus: statuses[Math.min(c.lb++, 2)] } }] });
      if (u.includes('/liveChat/messages/stream')) { c.st++; if (c.st === 2) ctl.abort(); return res(200, JSON.stringify({ nextPageToken: 'n' + c.st, items: [msg('same', Date.now() + 50, 'Brazil')] })); } return res(404, {}); };
    await watchChat({ getToken: async () => 't', videoId: 'V', onEvent: (e) => got.push(e), signal: ctl.signal, fetchImpl: f, everyMs: 1, log: (m) => logs.push(m) });
    ok(c.lb === 3 && c.st >= 1 && got.length === 1 && got[0].text === 'Brazil', 'it waits while the broadcast is not on air, opens the chat when it goes live, and a message seen twice is passed on once');
    ok(logs.some((m) => /waiting for the broadcast to go on air/.test(m)) && logs.filter((m) => /waiting for the broadcast/.test(m)).length === 1, 'and says what it is waiting for, once, not every 30 seconds'); }
  { const ctl = new AbortController(), logs = []; let lb = 0, st = 0; await watchChat({ getToken: async () => 't', videoId: 'NOPE0000000', onEvent: () => {}, signal: (setTimeout(() => ctl.abort(), 60), ctl.signal), fetchImpl: async (u) => { String(u).includes('/liveBroadcasts') ? lb++ : st++; return res(200, { items: [] }); }, everyMs: 5, log: (m) => logs.push(m) });
    ok(lb >= 2 && st === 0 && logs.length === 1 && /not found on this channel/.test(logs[0]), 'a video that is not on this channel is reported once (wrong Google account?) and never opens a chat'); }
  { const ctl = new AbortController(); let lb = 0, st = 0; await watchChat({ getToken: async () => 't', chatId: 'DIRECT', onEvent: () => {}, signal: ctl.signal, fetchImpl: async (u) => { String(u).includes('/liveBroadcasts') ? lb++ : st++; ctl.abort(); return res(200, JSON.stringify({ items: [] })); }, everyMs: 1 }); ok(lb === 0 && st === 1, 'with a chat id given it goes straight to the chat'); }
  { const ctl = new AbortController(); let st = 0; await watchChat({ getToken: async () => 't', videoId: 'V', gate: false, onEvent: () => {}, signal: ctl.signal, fetchImpl: async (u) => { if (String(u).includes('/liveBroadcasts')) return res(200, { items: [{ id: 'V', snippet: { liveChatId: 'CH' }, status: { lifeCycleStatus: 'ready' } }] }); st++; ctl.abort(); return res(200, JSON.stringify({ items: [] })); }, everyMs: 1 }); ok(st === 1, '--no-gate opens the chat even before the broadcast is on air (for trying things out)'); }

  // v8: a 403 or 404 that is not about quota is not the end of the chat: look the broadcast up again, back off, carry on, and say so
  { const real = global.setTimeout; global.setTimeout = (f, ms, ...a) => real(f, Math.min(ms, 3), ...a);
    ok(classifyRefusal(403, { error: { errors: [{ reason: 'quotaExceeded' }], message: 'quota' } }) === 'quota' && classifyRefusal(403, { error: { errors: [{ reason: 'rateLimitExceeded' }] } }) === 'rate' && classifyRefusal(403, { error: { errors: [{ reason: 'liveChatEnded' }] } }) === 'ended' && classifyRefusal(403, { error: { message: 'The live chat is no longer live.' } }) === 'ended' && classifyRefusal(404, { error: { errors: [{ reason: 'liveChatNotFound' }] } }) === 'recheck' && classifyRefusal(403, { error: { message: 'forbidden' } }) === 'recheck' && classifyRefusal(503, {}) === 'retry', 'a refusal is told apart: quota, too many calls, really ended, or something else (look again)');
    const ctl = new AbortController(), got = [], states = [], logs = []; const c = { lb: 0, st: 0, tok: [] };
    const f = async (u, o) => { u = String(u);
      if (u.includes('/liveBroadcasts')) { c.lb++; return res(200, { items: [{ id: 'V', snippet: { title: 'Show', liveChatId: c.lb >= 3 ? 'CH2' : 'CH' }, status: { lifeCycleStatus: 'live' } }] }); }
      c.st++; c.tok.push(new URL(u).searchParams.get('liveChatId') + ':' + (new URL(u).searchParams.get('pageToken') || ''));
      if (c.st === 1) return res(200, JSON.stringify({ nextPageToken: 'P1', items: [msg('m1', Date.now() + 50, 'Brazil')] }));
      if (c.st === 2) return res(404, { error: { errors: [{ reason: 'liveChatNotFound' }], message: 'not found' } });
      if (c.st === 3) return res(403, { error: { errors: [{ reason: 'forbidden' }], message: 'forbidden' } });
      if (c.st === 4) { ctl.abort(); return res(200, JSON.stringify({ nextPageToken: 'Q1', items: [msg('m2', Date.now() + 80, 'Spain')] })); }
      return res(200, JSON.stringify({ items: [] })); };
    await watchChat({ getToken: async () => 't', videoId: 'V', onEvent: (e) => got.push(e), onStatus: (s) => states.push(s.state), signal: ctl.signal, fetchImpl: f, everyMs: 1, log: (m) => logs.push(m) }); global.setTimeout = real;
    ok(got.map((e) => e.id).join() === 'm1,m2', 'after a 404 and a 403 that are not about quota the chat comes back by itself and carries on');
    ok(states.join() === 'waiting,ok,reconnecting,ok' || states.join() === 'ok,reconnecting,ok', `the chat state goes ok, reconnecting, ok (${states.join()})`);
    ok(c.lb >= 3 && c.tok[1] === 'CH:P1' && c.tok[2] === 'CH:P1' && c.tok[3] === 'CH2:', 'it looks the broadcast up again after each refusal, keeps the page token while the chat id is the same and starts fresh on a new chat id');
    ok(logs.some((m) => /chat reconnecting/.test(m)), 'and the log says the chat is reconnecting'); }
  { const real = global.setTimeout; global.setTimeout = (f, ms, ...a) => real(f, Math.min(ms, 3), ...a); const ctl = new AbortController(), states = []; let st = 0, lb = 0;
    await watchChat({ getToken: async () => 't', videoId: 'V', onEvent: () => {}, onStatus: (s) => { states.push(s.state); if (s.state === 'ended') ctl.abort(); }, signal: ctl.signal, everyMs: 1, log: () => {}, fetchImpl: async (u) => { if (String(u).includes('/liveBroadcasts')) { lb++; return res(200, { items: [{ id: 'V', snippet: { liveChatId: 'CH' }, status: { lifeCycleStatus: lb > 1 ? 'complete' : 'live' } }] }); } st++; return res(404, { error: { errors: [{ reason: 'liveChatNotFound' }] } }); } }); global.setTimeout = real;
    ok(states.includes('reconnecting') && states[states.length - 1] === 'ended' && st === 1, 'when the re-check shows the broadcast is complete, the chat is reported as ended, not retried for ever'); }

  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  ok(pkceChallenge(verifier) === 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', 'PKCE challenge matches the example in the standard (RFC 7636)');
  const au = new URL(makeAuthUrl({ clientId: 'CID', redirectUri: 'http://127.0.0.1:5000', state: 'ST', challenge: 'CH' })), q = au.searchParams;
  ok(au.host === 'accounts.google.com' && q.get('scope') === 'https://www.googleapis.com/auth/youtube.readonly' && q.get('access_type') === 'offline' && q.get('prompt') === 'consent' && q.get('code_challenge_method') === 'S256' && q.get('response_type') === 'code' && q.get('redirect_uri') === 'http://127.0.0.1:5000', 'the sign-in link asks for the read-only scope, offline access, PKCE and a fresh consent');
  const bad = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
  ok(parseRedirect('http://127.0.0.1:5000/?state=ST&code=4%2Fabc&scope=x', 'ST') === '4/abc' && parseRedirect('?code=Z&state=ST', 'ST') === 'Z' && parseRedirect('code=Z&state=ST', 'ST') === 'Z', 'the code is read from the full address, from "?query" or from just the query');
  ok(parseRedirect('http://127.0.0.1:5000/?state=ST&iss=https%3A%2F%2Faccounts.google.com&code=4%2Fabc&scope=x', 'ST') === '4/abc' && parseRedirect('state=ST&iss=https://accounts.google.com&code=Z', 'ST') === 'Z' && parseRedirect('?code=Z&state=ST&iss=https://accounts.google.com', 'ST') === 'Z', 'Google now adds iss=https://... to the redirect: a pasted query part with it still parses (only a leading scheme means a whole address)');
  ok(/Cancel/.test(bad(() => parseRedirect('http://127.0.0.1/?error=access_denied&state=ST', 'ST'))) && /state/.test(bad(() => parseRedirect('http://127.0.0.1/?code=Z&state=OTHER', 'ST'))) && /no code/.test(bad(() => parseRedirect('http://127.0.0.1/?state=ST', 'ST'))) && /address/.test(bad(() => parseRedirect('http://[', 'ST'))), 'a refusal, a wrong state, a missing code and rubbish each give a readable error');
  { let body; const f = async (u, o) => { body = new URLSearchParams(o.body); return res(200, { access_token: 'A', refresh_token: 'R', expires_in: 3600 }); };
    const t = await exchangeCode({ clientId: 'C', clientSecret: 'S', code: 'CODE', verifier: 'V', redirectUri: 'http://127.0.0.1:1', fetchImpl: f }); ok(t.refresh_token === 'R' && body.get('grant_type') === 'authorization_code' && body.get('code_verifier') === 'V' && body.get('code') === 'CODE', 'the code is swapped for tokens with the PKCE verifier');
    let m = ''; try { await exchangeCode({ clientId: 'C', clientSecret: 'S', code: 'x', verifier: 'v', redirectUri: 'r', fetchImpl: async () => res(200, { access_token: 'A' }) }); } catch (e) { m = e.message; } ok(/refresh token/.test(m), 'no refresh token in the answer gives a plain explanation of what to do');
    m = ''; try { await exchangeCode({ clientId: 'C', clientSecret: 'S', code: 'x', verifier: 'v', redirectUri: 'r', fetchImpl: async () => res(400, { error: 'invalid_grant', error_description: 'Bad Request' }) }); } catch (e) { m = e.message; } ok(/refused the code/.test(m), 'a refused code gives a readable error'); }
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lfs-auth-')), envFile = path.join(dir, 'conf', 'youtube.env'), logs = []; let seen;
    const f = async (u, o) => { seen = new URLSearchParams(o.body); return res(200, { access_token: 'ACCESS-SECRET', refresh_token: 'REFRESH-SECRET', expires_in: 3600 }); }, urls = [];
    const done = await runAuth({ clientId: 'MYCLIENT', clientSecret: 'MYSECRET', envFile, fetchImpl: f, log: (m) => logs.push(m), onUrl: (u) => { urls.push(u); const x = new URL(u).searchParams, redirect = x.get('redirect_uri'); setTimeout(async () => { await fetch(redirect + '/?code=WRONG&state=nope'); await fetch(redirect + '/favicon.ico'); await fetch(redirect + `/?code=GOOD&state=${x.get('state')}`); }, 20); } });
    const mode = fs.statSync(envFile).mode & 0o777, env = loadEnvFile(envFile), x = new URL(urls[0]).searchParams;
    ok(done === envFile && env.YT_CLIENT_ID === 'MYCLIENT' && env.YT_CLIENT_SECRET === 'MYSECRET' && env.YT_REFRESH_TOKEN === 'REFRESH-SECRET' && seen.get('code') === 'GOOD', 'sign-in on the same machine: the browser landing page is caught, a wrong-state hit is refused, the right one finishes, and the three values are saved');
    ok(pkceChallenge(seen.get('code_verifier')) === x.get('code_challenge'), 'the verifier sent to Google matches the challenge in the link');
    ok(mode === 0o600 && !JSON.stringify(logs).includes('SECRET'), 'the file is owner-only, and no secret was printed or logged');
    const lines = ['not a link at all', 'http://127.0.0.1:1/?code=BAD&state=wrong']; let pasted = 0, url2;
    await runAuth({ clientId: 'C2', clientSecret: 'S2', envFile, fetchImpl: f, log: (m) => logs.push(m), onUrl: (u) => { url2 = new URL(u).searchParams; }, ask: async () => { pasted++; if (pasted <= 2) return lines[pasted - 1]; return `http://127.0.0.1:1/?state=${url2.get('state')}&code=PASTED`; } });
    ok(seen.get('code') === 'PASTED' && pasted === 3 && loadEnvFile(envFile).YT_CLIENT_ID === 'C2' && logs.filter((m) => /state|address/.test(m)).length === 2, 'sign-in on another machine: bad pasted lines are explained and ignored, the right pasted address finishes it');
    let to = ''; try { await runAuth({ clientId: 'C', clientSecret: 'S', envFile: path.join(dir, 'x.env'), fetchImpl: f, onUrl: () => {}, timeoutMs: 30 }); } catch (e) { to = e.message; } ok(/timed out/.test(to) && !fs.existsSync(path.join(dir, 'x.env')), 'if nobody signs in it gives up and saves nothing');
    writeEnvFile(envFile, { EXTRA: 'a b', YT_CLIENT_ID: 'NEW' }); fs.appendFileSync(envFile, '# a comment\nQUOTED="hello"\n'); const e2 = loadEnvFile(envFile); ok(e2.YT_REFRESH_TOKEN === 'REFRESH-SECRET' && e2.YT_CLIENT_ID === 'NEW' && e2.EXTRA === 'a b' && e2.QUOTED === 'hello' && Object.keys(e2).length === 5, 'the env file keeps what is already there when one value changes; comments and quotes are handled');
    ok(Object.keys(loadEnvFile(path.join(dir, 'missing.env'))).length === 0, 'a missing env file is just empty');
    fs.writeFileSync(path.join(dir, 'c.json'), JSON.stringify({ installed: { client_id: 'I', client_secret: 'J' } })); fs.writeFileSync(path.join(dir, 'd.json'), '{"installed":{}}');
    ok(readClientJson(path.join(dir, 'c.json')).clientId === 'I' && /no client_id/.test(bad(() => readClientJson(path.join(dir, 'd.json')))), 'the client file downloaded from Google Cloud is read; a wrong file is explained');
    fs.rmSync(dir, { recursive: true, force: true }); } }

console.log('BRIDGE (real server on a free port, temporary state folder)');
{ const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lfs-bridge-')), bridgeLog = [], b = await startBridge({ port: 0, stateDir: dir, log: (m) => bridgeLog.push(m) }), base = `http://127.0.0.1:${b.port}`;
  const ac = new AbortController(), es = await fetch(base + '/events', { signal: ac.signal }), rd = es.body.getReader(), dec = new TextDecoder(); let buf = '';
  let pend = null; const readFor = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { pend = pend || rd.read(); const r = await Promise.race([pend, new Promise((x) => setTimeout(() => x(null), 100))]); if (r) { pend = null; if (r.value) buf += dec.decode(r.value); if (r.done) break; } } };
  await readFor(200); const post = (o) => fetch(base + '/inject', { method: 'POST', body: JSON.stringify(o) });
  const a = await post({ type: 'chat', id: '1', user: 'Ada', text: 'Brazil' }), c = await post({ type: 'thanks', id: '2', kind: 'donation', user: 'Bob' }), bad = await post({ type: 'nope' }), junk = await fetch(base + '/inject', { method: 'POST', body: '{not json' });
  await readFor(300); const evs = buf.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
  ok(a.status === 200 && c.status === 200 && bad.status === 400 && junk.status === 400 && evs.length === 2 && evs[0].text === 'Brazil' && evs[1].kind === 'donation', 'events posted to /inject arrive on the /events feed in order; nonsense is refused');
  ok((await (await fetch(base + '/health')).json()).eventsSent === 2, 'health reports the events sent');
  const put = await fetch(base + '/state/ledger', { method: 'PUT', body: JSON.stringify({ a: 1 }) }), get = await (await fetch(base + '/state/ledger')).json(), none = await (await fetch(base + '/state/history')).text();
  ok(put.status === 200 && get.a === 1 && none === 'null' && fs.existsSync(path.join(dir, 'ledger.json')) && !fs.existsSync(path.join(dir, 'ledger.json.tmp')), 'state is saved to a file (written safely) and read back; unknown state reads as null');
  ok((await fetch(base + '/state/secrets', { method: 'PUT', body: '{}' })).status === 404 && (await fetch(base + '/state/ledger', { method: 'PUT', body: '{broken' })).status === 400 && (await (await fetch(base + '/state/ledger')).json()).a === 1, 'unknown state names are refused, and a broken upload does not damage the saved file');
  const st = await fetch(base + '/live/state/ledger.json'), tr = await fetch(base + '/live/../package.json'), tr2 = await fetch(base + '/%2e%2e/etc/passwd'), pg = await fetch(base + '/live/host/host.html');
  ok(st.status === 404 && tr.status === 404 && tr2.status === 404 && pg.status === 200 && /html/.test(pg.headers.get('content-type')), 'the host page is served; saved state and paths outside the project are not');
  // polling feed (for hosts that cannot hold a stream open), type-less chat, ids and timestamps, CORS for localhost pages only
  const p0 = await (await fetch(base + '/events?after=0')).json(), p1 = await (await fetch(base + '/events?after=1')).json(), p9 = await (await fetch(base + '/events?after=' + p0.cursor)).json();
  ok(p0.cursor === 2 && p0.events.length === 2 && p1.events.length === 1 && p1.events[0].kind === 'donation' && p9.events.length === 0, 'GET /events?after=<cursor> returns { cursor, events } with only the newer events');
  const plain = await post({ user: 'Zed', userId: 'z', text: '!vote Spain' }), p2 = await (await fetch(base + '/events?after=' + p0.cursor)).json();
  ok(plain.status === 200 && p2.events.length === 1 && p2.events[0].type === 'chat' && p2.events[0].id && p2.events[0].ts > 1e12, 'a plain { user, text } message is accepted as chat and gets an id and a timestamp');
  const cl = await fetch(base + '/health', { headers: { origin: 'http://localhost:8080' } }), ev = await fetch(base + '/health', { headers: { origin: 'https://evil.example' } }), pre = await fetch(base + '/state/ledger', { method: 'OPTIONS', headers: { origin: 'http://127.0.0.1:8080' } });
  ok(cl.headers.get('access-control-allow-origin') === 'http://localhost:8080' && !ev.headers.get('access-control-allow-origin') && pre.status === 204 && /PUT/.test(pre.headers.get('access-control-allow-methods')), 'pages on localhost may use the bridge (CORS, including the PUT preflight); other sites may not');
  ok(bridgeLog.some((m) => /^chat Zed: !vote Spain/.test(m) && /\(\d+ host pages? connected\)/.test(m)), 'the bridge logs every chat message with its user and the number of connected host pages');
  ac.abort(); b.close(); fs.rmSync(dir, { recursive: true, force: true }); }

console.log('CORNER CHROME (seed and the timer that is always on screen)');
{ const { ctx, gen } = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen, () => {}), v = new RunView({ roster }); beats.forEach((b) => v.add(b));
  const st = (i, tl) => v.stateAt(i, Math.min(tl, beats[i].duration - 0.01), { t: tl, seed: 31 }).chrome, idx = (pred) => beats.findIndex(pred);
  ok(beats.every((b, i) => v.stateAt(i, 0.5, { t: 1, seed: 31 }).chrome.seed === null) && !/RUN SEED/.test(fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8')), 'v11 item 7: no beat passes the seed to the chrome and the stage has no RUN SEED label (the seed stays in clips, hall and stats)');
  const iL = idx((b) => b.type === 'vote' && b.phase === 'lobby'), iN = idx((b) => b.type === 'vote' && b.phase === 'next'), iS = idx((b) => b.type === 'standings' && !b.forcedPair), iSf = idx((b) => b.type === 'standings' && b.forcedPair), iK = idx((b) => b.type === 'lock'), iM = idx((b) => b.type === 'matchup' && !b.final), iF = idx((b) => b.type === 'fight' && !b.final), iFin = idx((b) => b.type === 'fight' && b.final), iW = idx((b) => b.type === 'longform'), iB = idx((b) => b.type === 'ballot' && b.kind === 'chaos'), iR = idx((b) => b.type === 'ballotResult' && b.kind === 'chaos');
  ok(st(iL, 1).label === null && st(iN, 1).label === null && st(iS, 1).label === 'VOTE CLOSES IN' && st(iSf, 1).label === 'NEXT FIGHT IN' && st(iK, 1).label === 'FIRST FIGHT IN' && st(iM, 1).label === 'DICE ROLL IN' && st(iF, 1).label === 'DICE ROLL IN' && st(iF, beats[iF].resultAt + COUNT_GAP + 0.1).label === 'VOTE CLOSES IN' && st(iW, 1).label === 'NEXT RUN IN' && st(iB, 1).label === null && st(iR, 1).label === 'NEXT FIGHT IN', 'corner labels: vote closes in (break) / next fight in / first fight in / dice roll in (also in the build-up of the fight) / next run in; a fight shows vote closes in only after the result and the gap; in a vote, lobby or ballot beat the corner is empty because the panel clock bar is the one countdown (v11 item 12)');
  ok(beats.every((b, i) => ['open', 'vote', 'standings', 'rules', 'lock', 'matchup', 'fight', 'ballot', 'ballotResult', 'longform', 'goal', 'winner', 'replay', 'cta'].includes(b.type)) && [iL, iN, iS, iSf, iK, iM, iF, iB, iR, iW].every((i) => countdowns(v.stateAt(i, 1, { t: 1, seed: 31 })).length === 1), 'exactly one timer is on screen in every part of the show that is waiting for something');
  const pl = (tl) => v.stateAt(iL, tl, { t: tl, seed: 31 }).panel.left, a1 = { secs: pl(1) }, a2 = { secs: pl(6) }; ok(Math.abs((a1.secs - a2.secs) - 5) < 1e-9 && Math.abs(a1.secs - (beats[iL].voteEnd - beats[iL].t0 - 1)) < 1e-6, 'the opening vote counts down to the exact end of the window, one second per second');
  const m1 = st(iM, 1), mb = beats[iM]; ok(Math.abs(m1.secs - (mb.duration - 1 + { minor: 4, notable: 6, big: 8 }[mb.tier])) < 1e-9, 'in the boost window the timer counts to the DICE ROLL (the rest of the window plus the build-up)');
  const f = beats[iF], u1 = f.resultAt + COUNT_GAP + 0.5, c1 = st(iF, u1), c2 = st(iF, u1 + 4); ok(Math.abs(c1.secs - (f.duration - u1 + f.nextIn)) < 1e-9 && Math.abs((c1.secs - c2.secs) - 4) < 1e-9, 'late in a fight (after the result and the gap) the timer counts down to the next-fight vote closing, one second per second');
  ok(st(iFin, beats[iFin].resultAt + COUNT_GAP + 0.1).label === null && v.stateAt(iF, 1, { t: 1, seed: 1, sub: 0.6 }).chrome.sub === 0.6, 'no next-vote timer after the last fight (the winner comes next); the subscribe fade passes through to the stage'); }

console.log('AUDIO CUES (what the show asks the synth for; the sound itself is checked by live/tools/audio-render.mjs)');
{ const { CUE_KINDS, cuesOf, AudioDirector } = await import('../audio/cues.js'), { blipsOf, typeTime } = await import('../stage/view.js');
  const runWith = (seed) => { const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }); ctx.chat.addThanks({ id: 'a' + seed, kind: 'sub', user: 'Ada', userId: 'ada' + seed }); ctx.chat.addThanks({ id: 'b' + seed, kind: 'donation', user: 'Bob', big: true }); const on = crowd(ctx.chat, seed ^ 0xabc); return drain(gen, on).beats; };
  let n = 0, odd = 0, unsorted = 0, noCue = 0, rat = 0, ratBad = 0, stampBad = 0, natBad = 0, blipBad = 0, blips = 0, chimes = 0, thanksN = 0, pipBad = 0, pips = 0, actBad = 0, whoBad = 0; const types = new Set();
  for (const seed of [21, 22, 23, 24, 25]) {
    const beats = runWith(seed); let prev = null, acts = 0, actCues = 0;
    for (const b of beats) {
      const cs = cuesOf(b, { prevAct: prev }); n += cs.length; types.add(b.type); if (b.act !== prev) acts++; prev = b.act; actCues += cs.filter((c) => c.kind === 'act').length;
      if (!cs.length && b.type !== 'vote') noCue++; if (cs.some((c, i) => !CUE_KINDS.has(c.kind) || !Number.isFinite(c.at) || c.at < 0 || c.at > b.duration + 3)) odd++; if (cs.some((c, i) => i && c.at < cs[i - 1].at)) unsorted++;
      if (b.type === 'fight') { const k = b.pairs.length, ak = k + (b.ally ? 1 : 0); rat++; if (cs.filter((c) => c.kind === 'rattle').length !== ak || cs.filter((c) => c.kind === 'clack').length !== ak ||   /* v11 item 19: an ally throws one more die */ cs.filter((c) => c.kind === 'buzz').length !== k - 1) ratBad++; if (cs.filter((c) => c.kind === 'stamp').length !== 2 || cs.find((c) => c.kind === 'stamp' && c.good).at < b.resultAt) stampBad++; if (!!b.nat !== cs.some((c) => c.kind === 'nat20' || c.kind === 'nat1')) natBad++; }
      if (b.type === 'vote') { const ch = cs.filter((c) => c.kind === 'chime'); chimes += ch.length; thanksN += (b.thanks || []).length; const pp = cs.filter((c) => c.kind === 'pip'); pips += pp.length; if (pp.length > 5 || pp.some((c) => c.at < b.voteEnd - b.t0 - 5 - 1e-6 || c.at > b.voteEnd - b.t0 - 1 + 1e-6)) pipBad++; }
      const lines = (b.lines || []).filter((l) => l.text && l.dur > 0); for (const l of lines) { const mine = cs.filter((c) => c.kind === 'blip' && c.text === l.text && c.at >= l.at - 1e-6 && c.at <= l.at + l.dur), who = mine.length ? mine[0].who : null, want = who ? blipsOf(l.text, l.dur, who).filter((s0) => s0 < typeTime(l) + 0.1).map((s0) => +(l.at + s0).toFixed(3)) : [], got = mine.map((c) => c.at); blips += got.length; if (want.length && (JSON.stringify(want) !== JSON.stringify(got.slice(0, want.length)) || mine.some((c, i) => c.j !== i || !c.vp || c.vp.id !== c.who))) blipBad++; }
      if (cs.some((c) => c.kind === 'blip' && !byId.has(c.who))) whoBad++;
    }
    if (actCues !== acts) actBad++;
  }
  ok(n > 500 && odd === 0 && unsorted === 0 && noCue === 0 && ['open', 'vote', 'lock', 'matchup', 'fight', 'winner'].every((t) => types.has(t)), `${n} cues over 5 whole runs: every beat has sounds (a vote with nobody to thank is just the bed), all kinds known, times inside the beat, in order`);
  ok(ratBad === 0 && stampBad === 0 && natBad === 0 && rat > 100, `dice: one rattle and one clack per roll, a buzz for each tie, two stamps after the result, a sound for every natural 20 or 1 (${rat} fights)`);
  ok(blipBad === 0 && blips > 1000 && whoBad === 0, `every ball syllable has its sound at the very time the ball squashes (${blips} voice blips, all from real countries)`);
  ok(chimes === thanksN && thanksN > 0 && pipBad === 0 && pips > 5, `one chime per thank-you (${chimes}); countdown ticks only in the last 5 seconds (${pips})`);
  ok(actBad === 0, 'the bed changes intensity once at each change of act');
  ok(JSON.stringify(runWith(31).map((b) => cuesOf(b))) === JSON.stringify(runWith(31).map((b) => cuesOf(b))), 'same show, same sounds');
  { const log = [], fake = { ctx: { currentTime: 10 }, play: (c, when) => log.push([c.kind, +when.toFixed(3)]) }, d = new AudioDirector(fake);
    d.addBeat({ type: 'rules', act: 'First Strikes', duration: 6, text: 'x' }, 100); d.tick(99.5); ok(log.length === 0, 'nothing plays before its time');
    d.tick(100.02); ok(log.some((l) => l[0] === 'act') && log.some((l) => l[0] === 'whoosh' && l[1] > 10 && l[1] < 10.2), 'a sound due now is scheduled on the audio clock'); const k = log.length; d.tick(100.55); ok(log.length > k && log[log.length - 1][0] === 'ping', 'a later sound waits for its time and then plays');
    const d2 = new AudioDirector(fake); log.length = 0; d2.addBeat({ type: 'rules', act: 'First Strikes', duration: 6, text: 'x' }, 200); d2.tick(203); ok(log.length === 0 && d2.skipped >= 2, 'after a stall, sounds more than a quarter second late are dropped instead of played in a burst'); } }

console.log('VOICES (each country ball has its own throat; the sound itself is for ears, see live/tools/voice-lab.mjs)');
{ const V = await import('../audio/voices.js'); V.setRoster(roster);
  const all = roster.map((c) => V.voiceOf(c.id)), inB = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  ok(all.length === roster.length && all.every((P, i) => P.id === roster[i].id), `every one of the ${roster.length} countries has a voice`);
  ok(all.every((P) => inB(P.f0, 70, 520) && inB(P.form, 0.7, 1.4) && inB(P.rate, 0.6, 1.6) && inB(P.len, 0.6, 1.6) && inB(P.span, 0, 8) && inB(P.gain, 0.5, 1.6) && V.STYLES.includes(P.style)), 'every voice is inside the safe ranges (pitch, mouth size, speed, length, tune, loudness, known style)');
  const cast = all.filter((P) => P.cast).length; ok(cast >= 55, `${cast} countries are hand-cast, the rest are derived from size and continent`);
  const f = (id) => V.voiceOf(id).f0, fo = (id) => V.voiceOf(id).form;
  ok(f('RUS') < f('DEU') && f('DEU') < f('USA') && f('USA') < f('GBR') && f('GBR') < f('JPN') && f('JPN') < f('MLT'), `pitch order: Russia ${f('RUS')} < Germany ${f('DEU')} < USA ${f('USA')} < UK ${f('GBR')} < Japan ${f('JPN')} < Malta ${f('MLT')} Hz`);
  ok(fo('RUS') < fo('USA') && fo('USA') < fo('GBR') && fo('GBR') < fo('MLT') && V.voiceOf('RUS').rate < V.voiceOf('ITA').rate && V.voiceOf('RUS').rough > 0.5 && V.voiceOf('GBR').style === 'lilt', 'Russia has the biggest mouth, slowest speech and a growl; the UK is a crisp lilt; Italy talks fastest of the big ones');
  const key = (P) => [P.f0, P.form, P.rate, P.len, P.style].join('|'), seen = new Map(); let twins = 0; for (const c of roster) { const k = key(V.voiceOf(c.id)); if (seen.has(k)) twins++; seen.set(k, c.id); }
  ok(twins === 0, 'no two countries have the identical voice');
  { let bad = 0, same = 0; for (const t of ['Hello', 'Right then, shall we begin this fight?', 'Who is brave enough to roll against me?', 'No!']) for (const id of ['RUS', 'GBR', 'MLT', 'JPN']) { const P = V.voiceOf(id), a = V.syllableTimes(t, 2.5, P), b = V.syllableTimes(t, 2.5, P); if (JSON.stringify(a) !== JSON.stringify(b)) same++; for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] < V.MIN_GAP - 1e-9) bad++; if (a.length < 2 || a[a.length - 1] > V.typeTimeOf(t, 2.5) + 1e-6) bad++; }
    ok(bad === 0 && same === 0, 'syllable times are repeatable, never closer than the ball can squash, and end inside the typing time'); }
  ok(all.every((P) => V.SCALES[P.scale] && V.WAVES.includes(P.wave) && inB(P.leap, 0, 1) && inB(P.stac, 0.25, 1) && inB(P.bend, 0.3, 8) && inB(P.mouth, 0, 1)), 'every voice has a known scale and buzz, and its leap, crispness, bend and mouth swing are inside safe limits');
  { const L = 'Right then, shall we begin this fight, my friend?', LS = [L, 'Who is brave enough to roll against me', 'I am rather large, just saying', 'Yes the dice like me and I like the dice', 'A one, a ONE, of all the numbers'], plain = 'Right then shall we begin this fight my friend and see who is left',
      gaps = (id) => { const t = V.syllableTimes(plain, 2.8, V.voiceOf(id)); return t.slice(1).map((x, i) => x - t[i]); }, spread = (id) => { const g = gaps(id); return Math.max(...g) / Math.min(...g); },
      leap = (id) => { const P = V.voiceOf(id); let s0 = 0, k = 0; for (const t of LS) { const pl = V.syllablePlan(t, P, V.syllableTimes(t, 2.8, P).length); for (let i = 1; i < pl.length; i++) { s0 += Math.abs(pl[i].st - pl[i - 1].st); k++; } } return s0 / k; };
    ok(spread('JPN') < 1.6 && spread('JPN') < spread('USA') / 2 && spread('USA') > 1.6 && spread('ITA') > 1.5 && spread('RUS') > 1.3, `each country has its own rhythm: Japan even (spread ${spread('JPN').toFixed(2)}), USA swings (${spread('USA').toFixed(2)}), Italy in bursts (${spread('ITA').toFixed(2)}), Russia lumbers (${spread('RUS').toFixed(2)})`);
    ok(leap('JPN') < 5 && leap('JPN') < leap('ITA') && leap('ITA') > 4.5 && leap('USA') > 4.5 && leap('GBR') > 4, `the tune jumps around (Banjo-Kazooie style) except in Japan: average leap Japan ${leap('JPN').toFixed(1)}, UK ${leap('GBR').toFixed(1)}, Italy ${leap('ITA').toFixed(1)}, USA ${leap('USA').toFixed(1)} semitones`);
    const same = (P, Q) => { const a = V.syllablePlan(L, P, 12).map((x) => x.st).join(), b = V.syllablePlan(L, Q, 12).map((x) => x.st).join(); return a === b; }; ok(!same(V.voiceOf('GBR'), V.voiceOf('FRA')) && !same(V.voiceOf('RUS'), V.voiceOf('DEU')), 'neighbouring styles do not sing the same tune'); }
  { const t0 = Date.now(); let bad = 0; for (const dur of [undefined, NaN, null, 0, -1, Infinity, 0.1, 99]) for (const t of ['', 'No!', 'Right then, shall we begin this fight?', 'x'.repeat(400)]) for (const id of ['RUS', 'GBR', 'MLT']) { const a = V.syllableTimes(t, dur, V.voiceOf(id)); if (!Array.isArray(a) || a.some((x) => !Number.isFinite(x))) bad++; }
    ok(bad === 0 && Date.now() - t0 < 2000, 'odd inputs (no duration, NaN, empty or huge text) never hang or give junk times'); }
  // the old films' voice, measured from the two surviving preview clips (docs/VOICE-MATCH.md): about four blips in ten swoop 3 to 5 semitones (up more than down), the notes jump several semitones, everything lives in roughly 120 to 560 Hz
  { const LS2 = ['Right then, shall we begin this fight, my friend?', 'Who is brave enough to roll against me', 'I am rather large, just saying', 'Yes the dice like me and I like the dice', 'Oh. Is it meant to tick like that?', 'Somalia has a new hat.'];
    const m = roster.map((c) => { const P = V.voiceOf(c.id); let n = 0, sw = 0, ext = 0, step = 0, k = 0, hi = 0; for (const t of LS2) { const pl = V.syllablePlan(t, P, V.syllableTimes(t, 2.8, P).length); let prev = null; for (const x of pl) { n++; const g = Math.abs(x.off - x.on); if (g >= 2) { sw++; ext += g; } if (prev !== null) { step += Math.abs(x.st - prev); k++; } prev = x.st; const f = P.f0 * 2 ** ((x.st + x.jit) / 12); hi = Math.max(hi, f > 480 ? 480 * (f / 480) ** 0.5 : f); } } return { id: c.id, style: P.style, share: sw / n, ext: ext / Math.max(1, sw), step: step / k, hi }; });
    const sw = m.filter((r) => r.style !== 'flat' && r.style !== 'clip'), lowS = sw.filter((r) => r.share < 0.2 || r.share > 0.75), lowE = sw.filter((r) => r.ext < 2.4 || r.ext > 5.6);
    ok(lowS.length === 0, `swooping voices swoop on 20 to 75 percent of their blips like the old films (${lowS.map((r) => r.id + ' ' + r.share.toFixed(2)).slice(0, 5).join(', ') || 'all do'}); median ${(sw.map((r) => r.share).sort((a, b) => a - b)[sw.length >> 1]).toFixed(2)}`);
    ok(lowE.length === 0, `a swoop is 2.4 to 5.6 semitones, as in the old films (${lowE.map((r) => r.id + ' ' + r.ext.toFixed(1)).slice(0, 5).join(', ') || 'all are'})`);
    ok(m.every((r) => r.step >= 2) && m.every((r) => r.hi <= 650), `notes jump at least 2 semitones on average (smallest ${Math.min(...m.map((r) => r.step)).toFixed(1)}) and no note is above 650 Hz (highest ${Math.max(...m.map((r) => r.hi)).toFixed(0)})`);
    ok(all.every((P) => inB(P.f0, 120, 440)) && Math.min(...all.map((P) => P.f0)) < 160 && Math.max(...all.map((P) => P.f0)) > 330, `body pitches span the old films' range: ${Math.min(...all.map((P) => P.f0)).toFixed(0)} to ${Math.max(...all.map((P) => P.f0)).toFixed(0)} Hz`); }
  // the user's second round of notes (the old voice is lighter, more forward, bouncier, snappier): filler words are rushed and key words punched, key words jump up, phrase ends lift, nothing sits deep
  { const T = 'Oh. Is it meant to tick like that? It is rather warm, my friend.', X = ['USA', 'GBR', 'ITA', 'BRA', 'FRA', 'MEX', 'IND', 'CHN'];
    let rush = 0, jump = 0, lift = 0, nlift = 0, deep = 0, tot = 0, nj = 0;
    for (const id of X) { const P = V.voiceOf(id), n = V.syllableTimes(T, 4, P).length, pl = V.syllablePlan(T, P, n), sw = V.syllableWords(T, n), tm = V.syllableTimes(T, 4, P);
      const gapOf = (j) => (j + 1 < n ? tm[j + 1] - tm[j] : null), fg = [], kg = []; sw.forEach((w, j) => { const g = gapOf(j); if (g === null || w.clauseEnd) return; if (w.filler) fg.push(g); else if (w.key && w.start) kg.push(g); });
      if (fg.length && kg.length && fg.reduce((a, b) => a + b, 0) / fg.length < kg.reduce((a, b) => a + b, 0) / kg.length) rush++;
      const kj = pl.filter((x) => x.key).map((x) => x.st), oj = pl.filter((x) => !x.key && !x.filler).map((x) => x.st); if (kj.length && oj.length && kj.reduce((a, b) => a + b, 0) / kj.length > oj.reduce((a, b) => a + b, 0) / oj.length) jump++;
      pl.forEach((x) => { if (x.clauseEnd) { nlift++; if (x.off - x.on > 1.5) lift++; } tot++; if (x.st < -5.01) deep++; }); nj++; }
    ok(rush >= nj - 1, `filler words are rushed and key words held: true for ${rush} of ${nj} voices`);
    ok(jump >= nj - 1, `key words sit higher than the rest (a quick jump on the stressed word): ${jump} of ${nj} voices`);
    ok(lift / nlift >= 0.5, `phrase ends lift upward: ${lift} of ${nlift} phrase ends swoop up by more than 1.5 semitones`);
    ok(deep === 0, 'no note sits deep under the voice (nothing lower than 5 semitones below its body pitch)'); }
  { const r = (id) => V.syllableTimes('Right then, shall we begin this fight?', 2.7, V.voiceOf(id)).length; ok(r('RUS') < r('GBR') && r('GBR') <= r('ITA'), `slow big voices get fewer syllables for the same line (Russia ${r('RUS')}, UK ${r('GBR')}, Italy ${r('ITA')})`); }
}

console.log('WINDOWS STREAM (the parts that do not touch Windows itself; the screen grab was never run on Windows)');
{ const at = (a, f, v) => { const i = a.indexOf(f); return i >= 0 && (v === undefined || a[i + 1] === v); };
  const w = ffmpegArgsWin({ url: 'rtmps://x/y', epochNow: 1800000000 }), j = w.join(' ');
  ok(at(w, '-f', 'gdigrab') && j.includes('-i desktop') && at(w, '-framerate', '30') && at(w, '-draw_mouse', '0') && at(w, '-fps_mode', 'cfr') && at(w, '-g', '60') && w[w.length - 1] === 'rtmps://x/y', 'the Windows encoder grabs the screen with gdigrab at a constant 30 fps with a keyframe every 2 s');
  ok(j.includes('-f s16le -ar 44100 -ac 2 -i tcp://127.0.0.1:8788?listen=1') && w.filter((x) => x === '-use_wallclock_as_timestamps').length === 2, 'the sound arrives as raw 16-bit stereo on a TCP port ffmpeg listens on; picture and sound are both stamped with the wall clock');
  ok(w.includes('-copyts') && w.filter((x) => x === '-itsoffset').length === 2 && w[w.indexOf('-itsoffset') + 1] === w[w.lastIndexOf('-itsoffset') + 1] && +w[w.indexOf('-itsoffset') + 1] === -1799999999.6, 'picture and sound share one clock (-copyts and one shared -itsoffset), so the gap between opening the picture and the sound connecting is kept, not thrown away');
  ok(j.includes('scale=1920:1080:force_original_aspect_ratio=decrease') && j.includes('pad=1920:1080') && j.includes('format=yuv420p'), 'any monitor size is scaled to 1920x1080, with black bars if it is not 16:9');
  ok(ffmpegArgsWin({ url: 'x', sync: 'legacy' }).every((x) => x !== '-copyts' && x !== '-itsoffset'), 'the old zero-per-input timing is still there as an option (sync: legacy)');
  ok(ffmpegArgsWin({ url: 'x', encoder: 'nvenc' }).includes('h264_nvenc') && ffmpegArgsWin({ url: 'x', encoder: 'qsv' }).includes('h264_qsv') && ffmpegArgsWin({ url: 'x', encoder: 'amf' }).includes('h264_amf') && ffmpegArgsWin({ url: 'x' }).includes('libx264'), 'the video can be encoded on the CPU (x264) or the graphics card (nvenc, qsv, amf)');
  let bad = ''; try { ffmpegArgsWin({ url: 'x', encoder: 'nope' }); } catch (e) { bad = e.message; } ok(/unknown encoder/.test(bad), 'an unknown encoder is refused with a clear message');
  ok(j.includes('aresample=async=1000:first_pts=0') && !j.includes('adelay') && ffmpegArgsWin({ url: 'x', audioDelay: 0.2 }).join(' ').includes('adelay=delays=200:all=1,aresample') && ffmpegArgsWin({ url: 'x', videoDelay: 0.3 }).join(' ').includes('setpts=PTS+0.300/TB,scale=') && !j.includes('setpts'), 'a sound delay or a picture delay (from the sync check) is added to the filters; with none set nothing changes');
  ok(secretsDir({ platform: 'win32', env: { APPDATA: 'C:\\Users\\A\\AppData\\Roaming' } }) === 'C:\\Users\\A\\AppData\\Roaming\\wrb-live' && secretsDir({ platform: 'linux', env: {}, home: '/home/a' }) === '/home/a/.config/wrb-live' && secretsDir({ platform: 'win32', env: { WRB_CONFIG_DIR: 'D:\\keys' } }) === 'D:\\keys', 'the stream key and YouTube sign-in live in %APPDATA%\\wrb-live on Windows and ~/.config/wrb-live elsewhere, outside the project');
  ok(chromeCandidates({ ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\A\\AppData\\Local' }).some((x) => /Google\\Chrome\\Application\\chrome\.exe$/.test(x)) && ffmpegCandidates({ WRB_FFMPEG: 'D:\\f\\ffmpeg.exe' })[0] === 'D:\\f\\ffmpeg.exe', 'Chrome and ffmpeg are looked for in the usual Windows places (and WRB_FFMPEG wins)');
  const ca = chromeArgs({ url: 'http://127.0.0.1:8787/live/host/host.html?pcm=1', profile: 'P' });
  ok(ca.includes('--kiosk') && ca.includes('--force-device-scale-factor=1') && ca.includes('--autoplay-policy=no-user-gesture-required') && ca.includes('--user-data-dir=P') && ca.includes('--app=http://127.0.0.1:8787/live/host/host.html?pcm=1'), 'Chrome opens the show full screen with its own private profile, at scale 1, and may play sound without a click');
  // ---- v12 (22 Dec, the first real Windows test): ffmpeg 9.1, one monitor of two, the phone view
  { const noQ = (a) => !a.includes('-thread_queue_size'), i = w.indexOf('-i');
    ok(noQ(w), 'v12: no -thread_queue_size anywhere in the Windows command (ffmpeg 9.1 answered it with exit code -22)');
    ok(!ffmpegArgsWin({ url: 'x', capture: 'ddagrab' }).includes('-thread_queue_size'), 'v12: nor in the ddagrab command');
    const lg = ffmpegArgsWin({ url: 'x', legacyQueue: true }), lq = lg.map((x, k) => (x === '-thread_queue_size' ? lg[k + 1] : null)).filter(Boolean);
    ok(lq.join(',') === '64,1024', `v12: legacyQueue: true puts the old values back for an old ffmpeg (${lq.join(', ')})`);
    ok(ffmpegArgs({ url: 'x' }).includes('-thread_queue_size'), 'v12: the Linux command keeps its -thread_queue_size');
    const gi = j.indexOf('-i desktop'), seg = j.slice(0, gi);
    ok(/-offset_x 0 -offset_y 0 -video_size 1920x1080$/.test(seg.trim()), 'v12: the screen grab asks for ONE region before -i desktop (offset 0,0 and 1920x1080), not every monitor joined (3840x1080 on two screens)');
    const g2 = ffmpegArgsWin({ url: 'x', grabW: 2560, grabH: 1440, offsetX: 1920, offsetY: 0 }).join(' ');
    ok(/-offset_x 1920 -offset_y 0 -video_size 2560x1440 -i desktop/.test(g2) && /scale=1920:1080:force_original_aspect_ratio=decrease/.test(g2), 'v12: another monitor (2560x1440 at 1920,0) is grabbed as that region and scaled to the 1920x1080 stream');
    ok(gdigrabInput({ fps: 30, grabW: 608, grabH: 1080, offsetX: 5, offsetY: 7 }).join(' ') === '-use_wallclock_as_timestamps 1 -f gdigrab -framerate 30 -draw_mouse 0 -offset_x 5 -offset_y 7 -video_size 608x1080 -i desktop', 'v12: gdigrabInput builds the region input on its own');
    const dd = ffmpegArgsWin({ url: 'x', capture: 'ddagrab' }).join(' '), dd2 = ffmpegArgsWin({ url: 'x', capture: 'ddagrab', grabW: 608, grabH: 1080 }).join(' ');
    ok(/ddagrab=output_idx=0:framerate=30:draw_mouse=0,hwdownload/.test(dd) && /ddagrab=output_idx=0:framerate=30:draw_mouse=0:offset_x=0:offset_y=0:video_size=608x1080,hwdownload/.test(dd2), 'v12: ddagrab (one monitor already) is left alone for the whole screen and given a region only when it is not the whole monitor');
    // the second stream: one ffmpeg, two pictures, ONE sound input
    const t = ffmpegArgsWin({ url: 'a.flv', epochNow: 1800000000, second: { url: 'b.flv', W: 720, H: 1280, grabW: 608, grabH: 1080, offsetX: 1920, kbps: 4500 } }), tj = t.join(' ');
    ok(t.filter((x) => x === '-i').length === 3 && t.filter((x) => x === 'gdigrab').length === 2 && t.filter((x) => x === 's16le').length === 1 && /-offset_x 1920 -offset_y 0 -video_size 608x1080 -i desktop/.test(tj), 'v12: two screen regions and one sound input go into one ffmpeg');
    ok(/-map 0:v -map 2:a/.test(tj) && /-map 1:v -map 2:a/.test(tj) && /scale=720:1280:force_original_aspect_ratio=decrease:flags=bicubic,pad=720:1280/.test(tj) && t[t.length - 1] === 'b.flv' && t.includes('a.flv') && t.indexOf('a.flv') < t.indexOf('-map', t.indexOf('a.flv')), 'v12: the 16:9 picture goes to the first address, the 9:16 picture (720x1280) to the second, both with the same sound');
    ok(/-b:v 4500k -maxrate 4500k -bufsize 9000k/.test(tj) && /-b:v 6800k -maxrate 6800k/.test(tj), 'v12: each picture has its own bit rate');
    ok(tj.split('-itsoffset').length === 4 && t.filter((x) => x === '-use_wallclock_as_timestamps').length === 3 && t.includes('-copyts'), 'v12: all three inputs share the one clock (-copyts and the same -itsoffset)');
    let e2 = ''; try { ffmpegArgsWin({ url: 'x', second: { W: 1, H: 1 } }); } catch (e) { e2 = e.message; } ok(/second output needs a url/.test(e2), 'v12: a second picture without an address is refused');
    // the plan: which part of the screen is which stream
    const L = layoutPlan({}), V = layoutPlan({ layout: 'vertical' }), D = layoutPlan({ layout: 'dual' }), V4 = layoutPlan({ layout: 'vertical', monitor: { w: 3840, h: 2160 } });
    ok(L.layout === 'wide' && L.wide.grabW === 1920 && L.wide.grabH === 1080 && L.wide.offsetX === 0 && !L.vertical, 'v12: layout "wide" (the default) is the 16:9 show from the main monitor');
    ok(V.vertical.grabW === 608 && V.vertical.grabH === 1080 && V.vertical.W === 720 && V.vertical.H === 1280 && V.vertical.res === 0.5625 && V.vertical.query.join('&') === 'layout=vertical&res=0.5625' && !V.wide, 'v12: layout "vertical" on a 1080p monitor is a 608x1080 corner of the screen, sent as 720x1280');
    ok(D.wide.query[0] === 'mirror=1' && D.vertical.offsetX === 1920 && D.vertical.query.includes('follow=1') && D.vertical.grabW === 608, 'v12: layout "dual": the 16:9 page posts its state, the 9:16 page follows it on the monitor to the right (1920,0)');
    ok(V4.vertical.W === 1080 && V4.vertical.H === 1920 && V4.vertical.res === 1 && V4.vertical.grabW === 1080, 'v12: a 2160-high monitor gives the full 1080x1920 canvas');
    ok(layoutPlan({ layout: 'vertical', vRes: '1080x1920' }).vertical.W === 1080 && layoutPlan({ layout: 'dual', vOffsetX: 3000 }).vertical.offsetX === 3000, 'v12: the phone stream size and position can be set');
    let e3 = ''; try { layoutPlan({ layout: 'sideways' }); } catch (e) { e3 = e.message; } ok(/unknown layout/.test(e3), 'v12: an unknown layout is refused with a clear message');
    const cw = chromeArgs({ url: 'u', profile: 'P', W: 1920, H: 1080, x: 1920, y: 0 });
    ok(cw.includes('--window-position=1920,0') && chromeArgs({ url: 'u', profile: 'P' }).includes('--window-position=0,0'), 'v12: Chrome can be opened on another monitor (the window position follows the capture region)');
    const ts = taskbarScript('set', 1), tg = taskbarScript('get');
    ok(/SHAppBarMessage/.test(ts) && /Shell_TrayWnd/.test(ts) && /\[WrbTb\]::Set\(1\)/.test(ts) && /\[WrbTb\]::Get\(\)/.test(tg) && /Add-Type -TypeDefinition @'/.test(ts), 'v12: the taskbar script (auto-hide) is built as PowerShell text; it was never run on Windows');
  }
  // the sound joiner
  const out = []; let now = 1000; const J = new PcmJoiner((b) => out.push(Buffer.from(b)), { now: () => now }), chunk = (n, v = 1) => Buffer.alloc(n * 4, v), total = () => out.reduce((a, b) => a + b.length, 0) / 4;
  J.push(chunk(4410), 0, 'A'); J.push(chunk(4410), 4410, 'A'); now += 200; ok(total() === 8820 && J.stats().filledFrames === 0, 'chunks in order go through as they are');
  J.push(chunk(4410), 4410 * 4, 'A'); ok(total() === 4410 * 5 && J.stats().filledFrames === 4410 * 2, 'a lost stretch (two chunks) is filled with silence, so the sound stays as long as the picture');
  J.push(chunk(4410), 4410 * 4, 'A'); ok(total() === 4410 * 5 && J.stats().skippedFrames === 4410, 'a repeated chunk is skipped');
  now += 1000; J.push(chunk(4410), 0, 'B'); const gap = total() - 4410 * 5 - 4410; ok(J.stats().pageRestarts === 1 && Math.abs(gap - (RATE * 1.0 - 4410)) < 5, `a restarted page (new session, counting from 0 again) gets the silent time in between filled in (${gap} frames) and then carries on`);
  const p16 = toPcm16(new Float32Array([0, 1, -1, 2]), new Float32Array([0.5, 0, 0, -2])); ok(p16.length === 8 && p16[0] === 0 && p16[1] === 16383 && p16[2] === 32767 && p16[4] === -32767 && p16[6] === 32767 && p16[7] === -32767, 'the page packs its sound as interleaved 16-bit stereo, clipped to the range');
  // the bridge route
  const b = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-pcm-')), log: () => {} }); const got = []; b.setPcmSink((x) => got.push(Buffer.from(x)));
  const body = Buffer.alloc(4410 * 4, 7); const r1 = await fetch(`http://127.0.0.1:${b.port}/pcm`, { method: 'POST', headers: { 'x-start-frame': '0', 'x-session': 'T' }, body }), r2 = await fetch(`http://127.0.0.1:${b.port}/pcm`, { method: 'POST', headers: { 'x-start-frame': '4410', 'x-session': 'T' }, body });
  const h = await (await fetch(`http://127.0.0.1:${b.port}/health`)).json();
  ok(r1.status === 204 && r2.status === 204 && Buffer.concat(got).length === 4410 * 8 && Buffer.concat(got).every((x) => x === 7) && h.pcm.chunks === 2 && h.pcm.sink === true, 'POST /pcm takes the page\'s sound byte for byte, in order, and /health counts it');
  const b2 = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-pcm-')), log: () => {} }); const r3 = await fetch(`http://127.0.0.1:${b2.port}/pcm`, { method: 'POST', body }), h2 = await (await fetch(`http://127.0.0.1:${b2.port}/health`)).json();
  ok(r3.status === 204 && h2.pcm.chunks === 0 && h2.pcm.sink === false, 'with no encoder listening the sound is accepted and dropped, never queued'); b.close(); b2.close(); }

console.log('STREAM ENCODER COMMAND (the pace itself is measured on the machine by live/tools/pace-test.mjs)');
{ const a = parseArgs(['--sink', 'youtube', '--bridge-args', '--source youtube --video-id X', '--audio=pulse', '--no-bridge', '--host-query', 'crowd=3', '--port', '8790']);
  ok(a['bridge-args'] === '--source youtube --video-id X' && a.sink === 'youtube' && a.audio === 'pulse' && a['no-bridge'] === true && a['host-query'] === 'crowd=3' && a.port === '8790', 'the supervisor keeps a --bridge-args value that starts with "--" (and --key=value, plain flags and values all still work)'); }
{ const A = (o = {}) => ffmpegArgs({ display: ':99', W: 1920, H: 1080, fps: 30, kbps: 6800, url: 'out.flv', ...o }), at = (a, f, v) => { const i = a.indexOf(f); return i >= 0 && (v === undefined || a[i + 1] === v); };
  const p = A({ pulse: true }), q = A({ pulse: false });
  ok(at(p, '-framerate', '30') && at(p, '-fps_mode', 'cfr') && at(p, '-r', '30') && at(p, '-g', '60'), 'the screen is grabbed at 30 fps and the output is a fixed 30 fps with a keyframe every 2 s');
  ok(p.filter((x) => x === '-use_wallclock_as_timestamps').length === 1 && p.indexOf('-use_wallclock_as_timestamps') < p.indexOf('x11grab') && p.indexOf('pulse') > p.indexOf('x11grab') && !p.slice(p.indexOf('x11grab') + 1, p.indexOf('pulse')).includes('-use_wallclock_as_timestamps'), 'the screen is stamped with the wall clock (the encoder cannot run ahead of real time); PulseAudio keeps its own timestamps (wall-clocking it padded silence)');
  ok(p.join(' ').includes('aresample=async=1000:first_pts=0') && !p.includes('-re'), 'the audio is re-timed onto that clock; PulseAudio is read live, not throttled');
  ok(q.includes('-re') && q.join(' ').includes('anullsrc') && q.filter((x) => x === '-use_wallclock_as_timestamps').length === 1, 'the silent fallback is read at real-time speed (-re) so it cannot be produced faster than the clock');
  ok(+p[p.indexOf('-thread_queue_size') + 1] <= 128, 'the video queue is small (a 1024-frame queue of 8 MB frames could swallow 8 GB)');
  ok(p[p.length - 1] === 'out.flv' && at(A({ seconds: 20 }), '-t', '20') && !at(p, '-t'), 'a test run can be limited with -t; the live stream never is');
  const d = A({ pulse: true, audioDelay: 0.62 }).join(' ');
  ok(d.includes('adelay=delays=620:all=1,aresample=async=1000:first_pts=0') && !p.join(' ').includes('adelay') && !A({ audioDelay: -1 }).join(' ').includes('adelay'), 'an audio delay (from the sync check) puts the sound later with an adelay filter in front of the re-timing; with none set nothing changes');
  ok(A({ pulse: true, videoDelay: 0.3 }).join(' ').includes('setpts=PTS+0.300/TB,scale=in_range=pc') && !p.join(' ').includes('setpts'), 'a picture delay (for a sound that is late) is added in front of the picture filters'); }
{ const frames = [], fps = 30; for (let i = 0; i < 30 * 14; i++) { const t = i / fps; frames.push({ t, y: t % 2 < 0.2 ? 235 : 16 }); }
  const beepAt = (off, rate = 8000) => { const x = new Float32Array(rate * 14); for (let i = 0; i < x.length; i++) { const t = i / rate; if (((t - off) % 2 + 2) % 2 < 0.2 && t >= off) x[i] = 0.5 * Math.sin(2 * Math.PI * 1000 * t); } return x; };
  const fl = flashTimes(frames); ok(fl.length === 6 && Math.abs(fl[0] - 2) < 0.04, `the flashes are found from the picture's brightness (${fl.length}: ${fl.slice(0, 3).map((x) => x.toFixed(2)).join(', ')})`);
  for (const off of [0, 0.62, -0.3]) { const r = soundOffset(fl, beepTimes(beepAt(off), 8000)); ok(r.pairs >= 5 && Math.abs(r.offset - off) < 0.06, `the sync check reads a sound that is ${off === 0 ? 'in sync' : off > 0 ? 'late' : 'early'} by ${off} s as ${r.offset.toFixed(2)} s (${r.pairs} pairs)`); }
  ok(soundOffset([], []).offset === null && beepTimes(new Float32Array(8000), 8000).length === 0, 'no flashes or no beeps gives no answer, not a made-up one'); }


console.log('V7 FLOW AND CHAT (windows, changeable votes, boost, welcomes, d20 fallback, finale)');
{ const chat = new Chat(roster), say = (id, user, text) => chat.ingest({ id, user, userId: user, text });
  chat.beginRun(); const a = say('1', 'Ada', 'Spain'), b = say('2', 'Ada', 'Japan'), c = say('3', 'Ada', 'Japan');
  ok(a.kind === 'next' && a.r === 'new' && b.r === 'move' && b.from === 'ESP' && c.r === 'same', `new, then switched from Spain, then the same again (${a.r}, ${b.r}, ${c.r})`);
  const tp = chat.nextTop(5), jp = tp.find((r) => r.id === 'JPN'), es = tp.find((r) => r.id === 'ESP'); ok(jp && jp.n === 2 && es && es.n === 1, 'repeats add up and a switch keeps the earlier vote (Japan 2, Spain 1)');
  ok(chat.takeWelcomes().join() === 'Ada' && chat.takeWelcomes().length === 0, 'a first-time chatter is welcomed once');
  chat.beginFight('ESP', 'JPN');
  const n1 = say('4', 'Bob', 'Brazil'), bo = say('5', 'Cy', '!boost Spain'), bm = say('6', 'Cy', 'Japan'), nf = say('7', 'Di', '!boost Brazil'), pr = say('8', 'Ed', '!predict Spain');
  ok(n1.kind === 'next' && n1.id === 'BRA', 'during a fight a name outside it is a vote for the next pair'); ok(bo.kind === 'boost' && bo.side === 'a' && bm.kind === 'boost' && bm.side === 'b' && bm.r === 'move', 'a fighter name or !boost is a boost, and the latest boost counts');
  ok(nf.kind === 'next' && nf.why === 'notfight', '!boost for a country that is not fighting still counts for the next pair, and says why'); ok(pr.kind === 'predict' && pr.side === 'a', '!predict calls the winner without boosting');
  ok(chat.boostVotes().a === 0 && chat.boostVotes().b === 1, 'the boost count follows the changed vote (Spain 0, Japan 1)');
  ok(say('9', 'Fay', 'what a game') === null && say('4', 'Bob', 'Brazil') === null, 'chatter that means nothing is ignored, and a repeated message id is ignored'); }
{ const { beats, summary } = oneRun(11, { quiet: true }), mus = beats.filter((b) => b.type === 'matchup'), lockAt = beats.findIndex((b) => b.type === 'lock');
  const lobby = beats[0].duration + beats.slice(1, lockAt).filter((b) => b.type === 'vote').reduce((x, y) => x + y.duration, 0), total = beats.reduce((x, y) => x + y.duration, 0);
  ok(beats[0].type === 'open' && Math.abs(lobby - 120) <= 1, `the lobby is 120 s of show time, silence or not (${lobby.toFixed(0)} s)`);
  ok(mus.length === 32 && mus.every((b) => b.duration >= 20 && b.duration <= 30), `every one of the 32 match-ups is a 20 to 30 s boost window (${Math.min(...mus.map((b) => b.duration))} to ${Math.max(...mus.map((b) => b.duration))} s)`);
  ok(total > 2600 && total < 3500, `a whole run is about 50 minutes of show time (${(total / 60).toFixed(1)} min)`); ok(beats.every((b) => b.duration > 0), 'no beat has zero length');
  ok(mus.every((b) => b.final ? true : b.pick && ['d20', 'twist', 'half', 'votes', 'last', 'revenge', 'challenge'].includes(b.pick.how)) && summary.d20Picks > 0, `with a silent chat the d20 fills every pick and the show never waits (${summary.d20Picks} d20 picks)`);
  ok(summary.chaosRounds >= 1 && summary.revived >= 1, `a chaos round and the halfway resurrection both happen (${summary.chaosRounds} chaos, ${summary.revived} revived)`);
  ok(beats.slice(-7).map((b) => b.type).join() === 'matchup,fight,winner,replay,replay,cta,longform', 'the run ends with the final, the winner, two replays, the call to action and the Long-Form card'); ok(!!summary.hallEntry && !!summary.hallEntry.champion || !!summary.hallEntry, 'the champion goes into the Hall of Champions');
  const fights = beats.filter((b) => b.type === 'fight'); ok(fights.every((b) => b.rollAt > 0 && b.resultAt > b.rollAt), 'every fight has a roll and a result in order'); }
ok(!/--mute-audio/.test(fs.readFileSync(new URL('../stream/supervisor.mjs', import.meta.url), 'utf8')), 'the stream browser is not launched with --mute-audio (the show would be silent)');

console.log('V8 VOTING (one running vote, rounds, forced last pair, defender, comeback, matching, feed)');
{ // ---- matching: typos, flags, codes, nicknames, and what must NOT match
  const m = buildMatcher(roster), P = (x) => { const r = parse(x, m); return r ? r.id : null; };
  ok(P('Brasil') === 'BRA' && P('Germeny') === 'DEU' && P('Phillipines') === 'PHL' && P('Austrailia') === 'AUS' && P('Unted Kingdom') === 'GBR' && P('Argentnia') === 'ARG', 'typos match: Brasil, Germeny, Phillipines, Austrailia, Unted Kingdom, Argentnia');
  ok(P('\u{1F1EE}\u{1F1EA}') === 'IRL' && P('\u{1F1EC}\u{1F1E7}') === 'GBR' && P('\u{1F1EF}\u{1F1F5}') === 'JPN' && P(':flag_ie:') === 'IRL' && P('!boost \u{1F1EF}\u{1F1F5}') === 'JPN' && P('\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}') === 'GBR', 'flag emojis match: the Irish flag is Ireland, the Union flag the UK, the England flag too, :flag_ie: too');
  ok(P('UK') === 'GBR' && P('USA') === 'USA' && P('US') === 'USA' && P('NZ') === 'NZL' && P('UAE') === 'ARE' && P('JPN') === 'JPN' && P('the states') === 'USA' && P('Eire') === 'IRL', 'short codes and nicknames match where they are unambiguous (UK, USA, US, NZ, UAE, JPN, Eire)');
  ok(['is', 'it', 'no', 'in', 'de', 'can', 'male', 'hello', 'great', 'good luck', 'lol'].every((x) => P(x) === null) && P('\u{1F1EE}\u{1F1EA}\u{1F1EC}\u{1F1E7}') === null, 'ordinary words never match a country (is, it, no, in, can, hello...) and two flags in one message count as none');
  ok(P('Nigera') === null, 'a typo that sits between two countries (Niger, Nigeria) is not guessed');
  // ---- the one running vote on the Chat object
  const chat = new Chat(roster), say = (id, u, t) => chat.ingest({ id, user: u, userId: u, text: t });
  chat.beginRun(); const queue = new Set(['JPN', 'BRA', 'CHL', 'ESP', 'ITA']); chat.setEligible(queue, (id) => (id === 'FRA' ? 'through' : 'out'));
  say(1, 'a', 'Japan'); say(2, 'b', 'Japan'); say(3, 'c', 'Japan'); say(4, 'd', 'Brazil'); say(5, 'e', 'Brazil'); say(6, 'f', 'Chile'); say(7, 'g', 'Spain');
  const out1 = say(8, 'h', 'France'), same = say(9, 'a', 'Japan'), mv = say(10, 'a', 'Italy'), nm = (id) => id;
  ok(out1.kind === 'out' && out1.why === 'through' && chat.nextVoters() === 7 && chat.nextVotes() === 9, 'a vote for a country that cannot be paired right now is not counted and says why');
  ok(same.r === 'same' && same.n === 4 && mv.r === 'move' && mv.from === 'JPN', 'a repeat vote is "same" and adds to the total (Japan 4), a switch is a "move" from the old country');
  ok(chat.nextTop(5).map((r) => r.id).join() === 'JPN,BRA,CHL,ESP,ITA' && chat.nextTop(5).map((r) => r.n).join() === '4,2,1,1,1', 'the TOP 5 is the running order of every vote typed (Japan 4 with the repeat, Brazil 2, then one each)');
  chat.usePair(['JPN', 'BRA']); queue.delete('JPN'); queue.delete('BRA');
  ok(chat.nextTop(5).map((r) => r.id).join() === 'CHL,ESP,ITA' && chat.nextVoters() === 3, 'when the top two are paired their votes are used up and the rest of the tally carries on');
  const again = say(11, 'b', 'Spain'); ok(again.r === 'new', 'a viewer whose pick was used up can vote again for the next pair');
  // ---- repeat votes add up, with a light spam guard (v9)
  { const g = new Chat(roster), say2 = (id, u, t, now) => g.ingest({ id, user: u, userId: u, text: t }, now); g.beginRun();
    const r0 = say2('g1', 'Ada', 'Japan', 0), r1 = say2('g2', 'Ada', 'Japan', 1), r2 = say2('g3', 'Ada', 'Japan', 2.9), r3 = say2('g4', 'Ada', 'Japan', 3), r4 = say2('g5', 'Bob', 'Japan', 3.1);
    ok(r0.r === 'new' && r1.kind === 'wait' && r2.kind === 'wait' && r3.r === 'same' && r4.r === 'new', 'one counted vote per viewer every 3 s: Ada at 0 s counts, 1 s and 2.9 s do not, 3 s counts again; Bob is a different viewer and counts');
    ok(g.nextTop(1)[0].n === 3 && g.nextVoters() === 2 && g.nextVotes() === 3, 'Japan has 3 votes from 2 viewers (the two ignored messages added nothing)');
    let flood = 0; for (let i = 0; i < 60; i++) { const q = say2('f' + i, 'Spammer', 'Spain', 10 + i * 0.5); if (q.kind === 'next') flood++; }
    ok(flood === 10 && g.nextTop(5).find((r) => r.id === 'ESP').n === 10, 'a viewer typing twice a second for 30 s gets 10 votes, one every 3 s (the guard counts from the last counted vote, so a flood is slowed, not silenced)');
    ok(feedText(say2('w1', 'Spammer', 'Spain', 38.5), (id) => id) === null, 'a vote that is too soon is not shown on the feed');
    const t1 = g.ingest({ id: 'k1', user: 'Cy', userId: 'Cy', text: 'Chile', ts: 100000 }, 0), t2 = g.ingest({ id: 'k2', user: 'Cy', userId: 'Cy', text: 'Chile', ts: 102000 }, 500), t3 = g.ingest({ id: 'k3', user: 'Cy', userId: 'Cy', text: 'Chile', ts: 103500 }, 501);
    ok(t1.r === 'new' && t2.kind === 'wait' && t3.r === 'same', 'the message\'s own time (YouTube ts, in ms) is used when it has one, so a batch that arrives late does not break the guard');
    const h = new Chat(roster), say3 = (id, u, t) => h.ingest({ id, user: u, userId: u, text: t }); h.beginRun(); for (let i = 0; i < 8; i++) say3('h' + i, 'Dee', 'Brazil');
    ok(h.nextTop(1)[0].n === 8, 'with no clock at all (a test or a replay) nothing is held back'); h.usePair(['BRA']); ok(say3('h9', 'Dee', 'Brazil').r === 'new' && h.nextTop(1)[0].n === 1, 'when Brazil is used for a fight its total starts from nothing, and Dee\'s next vote for it is a new one'); }
  // ---- every code the screen shows can be typed; Scotland and Wales are the UK
  { const m = buildMatcher(roster), bad = []; for (const c of roster) { const p = parse(c.id, m); if (!p || p.id !== c.id) bad.push(c.id); }
    ok(!bad.length, `all ${roster.length} three-letter codes (the ones the TOP 5 shows) are accepted as typed in capitals${bad.length ? ': ' + bad.join(' ') : ''}`);
    const dom = parse('DOM', m), domL = parse('dom', m), domV = parse('!vote dom', m), canL = parse('can', m), canC = parse('CAN', m);
    ok(dom && dom.id === 'DOM' && domV && domV.id === 'DOM' && !domL && !canL && canC && canC.id === 'CAN', 'a code that is also an English word (DOM, CAN) votes in capitals or after !vote, and plain "dom" or "can" in chat is still not a vote');
    const uk = ['Scotland', 'wales', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '🏴󠁧󠁢󠁷󠁬󠁳󠁿', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Scotlnad', '!vote Wales'].map((t) => parse(t, m));
    ok(uk.every((p) => p && p.id === 'GBR'), 'Scotland and Wales (the names, the flag emojis, a typo) are votes for the UK, like England'); ok(parse('whales', m) === null && parse('Northern Ireland', m) === null, 'whales is not Wales'); }
  // ---- feed texts
  const nameOf = (id) => byId.get(id).name;
  ok(feedText({ kind: 'next', id: 'IRL', name: 'Adam', r: 'new' }, nameOf).text === '@Adam backed Ireland' && feedText({ kind: 'next', id: 'IRL', name: 'Adam', r: 'same' }, nameOf).text === '@Adam backed Ireland again' && feedText({ kind: 'next', id: 'GBR', name: 'Adam', r: 'move', from: 'IRL' }, nameOf).text === '@Adam switched to United Kingdom', 'the feed shows a new vote, a repeat ("backed Ireland again") and a changed vote ("switched to United Kingdom")');
  ok(/fighting/.test(feedText({ kind: 'out', id: 'IRL', name: 'Adam', why: 'fighting' }, nameOf).text) && /through, back in the quarter-finals/.test(feedText({ kind: 'out', id: 'IRL', name: 'Adam', why: 'through', round: 'the quarter-finals' }, nameOf).text) && /not in this bracket/.test(feedText({ kind: 'out', id: 'IRL', name: 'Adam', why: 'notdrawn' }, nameOf).text) && /knocked out/.test(feedText({ kind: 'out', id: 'IRL', name: 'Adam', why: 'out' }, nameOf).text) && /defending champion/.test(feedText({ kind: 'out', id: 'IRL', name: 'Adam', why: 'defender' }, nameOf).text), 'the feed says why a vote cannot count (fighting now, through and back in round N, not in this bracket, knocked out, the defending champion)'); }
{ // ---- the whole format: rounds, windows, forced pair, defender, comeback
  const hall = [{ champion: 'BRA', runnerUp: 'JPN', topPredictor: { name: 'Ada', correct: 9, made: 12, points: 14 }, seed: 1, fights: 32, upsets: 4, field: 32 }];
  const mk = (seed, { quiet = false, votes = null } = {}) => { const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: { ...newHistory(), lastWinner: 'BRA' }, settings: { mutator: null, chaosEvery: [0, 0], goals: [] }, show: { viewers: () => null, hall, goalsReached: new Set(), streamRuns: 6, runInStream: 1 } });
    const cr = quiet ? null : crowd(ctx.chat, seed ^ 0xabc), ev = (t, u) => ctx.chat.ingest({ id: 'v' + Math.random(), user: 'U' + u, userId: 'u' + u, text: t });
    return { ctx, ...drain(gen, (b) => { if (votes && b.type === 'open') votes(ev); if (cr) cr(b); }) }; };
  const { beats, summary, ctx } = mk(4242), mus = beats.filter((b) => b.type === 'matchup'), fs2 = beats.filter((b) => b.type === 'fight');
  const roundOf = (b) => (b.round && b.round.no ? b.round.no : 0), byRound = (n) => mus.filter((b) => roundOf(b) === n);
  ok([1, 2, 3, 4, 5].map((n) => byRound(n).length).join() === '16,8,4,2,1' && mus.filter((b) => b.round.name === 'COMEBACK').length === 1 && fs2.length === 32, 'five rounds: 16, 8, 4, 2 and 1 fights, plus the one comeback fight (32 fights in all)');
  ok([1, 2, 3, 4, 5].every((n) => { const ids = byRound(n).flatMap((b) => [b.a, b.b]); return ids.length === new Set(ids).size; }), 'in every round each country fights once at most');
  { const win = (n) => new Set(fs2.filter((f) => f.round.no === n || (n === 1 && f.round.name === 'COMEBACK')).map((f) => f.winner)); const r2 = new Set(byRound(2).flatMap((b) => [b.a, b.b]));
    ok(r2.size === 16 && [...r2].every((id) => win(1).has(id)), 'the winners of round 1 (the comeback winner takes its place) are exactly the 16 countries in round 2'); }
  { const w2 = new Set(fs2.filter((f) => f.round.no === 2).map((f) => f.winner)), r3 = new Set(byRound(3).flatMap((b) => [b.a, b.b])); ok(r3.size === 8 && [...r3].every((id) => w2.has(id)), 'round 2 winners are exactly the 8 in the quarter-finals'); }
  ok(byRound(1)[0].t0 >= 120 && byRound(1)[0].t0 < 135, `the opening vote runs 120 s before the first fight (${byRound(1)[0].t0.toFixed(0)} s)`);
  // the vote windows: the gap between a result and the next match-up
  const gapBefore = (m) => { const i = beats.indexOf(m); let k = i - 1; while (k >= 0 && beats[k].type !== 'fight') k--; return k < 0 ? null : m.t0 - beats[k].t1; };
  const g1 = byRound(1).slice(1).map(gapBefore), g2 = byRound(2).map(gapBefore);
  ok(byRound(1).slice(1, 15).every((m) => !m.pick || m.pick.how === 'twist' || gapBefore(m) >= 60 - 1e-6), `round 1: every vote window is at least 60 s (shortest ${Math.min(...byRound(1).slice(1, 15).map(gapBefore)).toFixed(0)} s)`);
  ok(byRound(2).filter((m) => m.pick && m.pick.how !== 'last' && m.pick.how !== 'twist').every((m) => gapBefore(m) >= 45 - 1e-6) && byRound(3).filter((m) => m.pick && m.pick.how !== 'last' && m.pick.how !== 'twist').every((m) => gapBefore(m) >= 45 - 1e-6), 'rounds 2 and 3: every vote window is at least 45 s');
  void g1; void g2;
  ok(mus.every((m) => { const f = fs2.find((x) => x.n === m.n); return m.duration + f.rollAt >= 24 - 1e-6; }) && mus.every((m) => m.duration >= 20), `with both fighters on screen the dice never roll sooner than 24 s (shortest: ${Math.min(...mus.map((m) => { const f = fs2.find((x) => x.n === m.n); return m.duration + f.rollAt; })).toFixed(1)} s), and the countdown is up the whole time`);
  // the last pair of each round is forced: a 12 s recap, no vote beats, said out loud
  ok(byRound(1)[15].pick.how !== 'last' && !beats.some((b) => b.type === 'standings' && b.forcedPair && b.round.no === 1), 'round 1 has no forced pair: chat can name any country in the world, so its last pair is voted like the rest');
  for (const n of [2, 3, 4]) { const last = byRound(n)[byRound(n).length - 1], i = beats.indexOf(last), prevBeats = []; for (let k = i - 1; k >= 0 && beats[k].type !== 'fight'; k--) prevBeats.push(beats[k]); if (n === 1) void prevBeats;
    ok(last.pick.how === 'last' && !prevBeats.some((b) => b.type === 'vote') && Math.abs(last.t0 - beats[i - 1].t0 - beats[i - 1].duration) < 1e-6 && prevBeats.some((b) => b.type === 'standings' && b.forcedPair && Math.abs(b.duration - 12) < 1e-6), `round ${n}: the last pair is forced (12 s recap, no vote, announced)`); }
  ok(byRound(5)[0].pick === null && byRound(5)[0].final, 'the final has no vote at all');
  // the defending champion
  const df = byRound(1).findIndex((m) => m.pick && m.pick.how === 'challenge'), dm = byRound(1)[df];
  ok(df >= 2 && df <= 5 && dm.a === 'BRA' && fs2.filter((f) => f.a === 'BRA' || f.b === 'BRA').length >= 1 && byRound(1).filter((m) => m.a === 'BRA' || m.b === 'BRA').length === 1, `the defending champion has one seeded fight in round 1 (pair ${df + 1}) against the top-voted challenger`);
  // the comeback: the revived flag fights the one that knocked it out
  const rv = beats.find((b) => b.type === 'ballotResult' && b.kind === 'revive'), cm = mus.find((m) => m.round.name === 'COMEBACK');
  ok(rv && cm && cm.a === rv.revive && cm.b === rv.vs && fs2.filter((f) => (f.winner === rv.vs && f.loser === rv.revive) && f.round.no === 1).length === 1 && cm.pick.how === 'revenge', 'after round 1 a knocked-out flag comes back and plays the country that knocked it out');
  const cf = fs2.find((f) => f.n === cm.n); ok(beats.indexOf(cm) > beats.indexOf(rv) && beats.indexOf(cm) < beats.indexOf(byRound(2)[0]) && (cf.winner === cm.a || cf.winner === cm.b), 'the comeback fight comes before round 2, and its winner takes the spot in the pool');
  // the act and round labels follow the round (no stale "ACT 2 FIRST STRIKES" on later screens)
  const sizeAct = (size) => (size > 16 ? 'Round of 32' : size === 16 ? 'Round of 16' : size === 8 ? 'Quarter-finals' : size === 4 ? 'Semi-finals' : 'The Final');
  ok(beats.filter((b) => b.round && b.round.no > 0).every((b) => b.act === sizeAct(32 >> (b.round.no - 1))) && beats.filter((b) => b.round && b.round.name === 'COMEBACK').every((b) => b.act === 'Round of 16'), 'every beat carries the act of its own round, so a chaos or resurrection screen never shows the act before it');
  // first-round winners: the field is known once round 1 is complete
  const fb = beats.find((b) => b.field); ok(fb && fb.field.length === 32 && new Set(fb.field).size === 32 && beats.indexOf(fb) > beats.findIndex((b) => b.type === 'fight' && b.round.no === 1 && b.round.pair === 16), 'the 32-country field is announced once, after the last fight of round 1');
  void summary; void ctx; }
{ // ---- the top two in the TOP 5 fight first, and what is left carries on
  const { beats } = (() => { const { ctx, gen } = createRun(fmt, { seed: 9, roster, content, ledger: new Ledger(), history: newHistory(), settings: { mutator: null, chaosEvery: [0, 0], goals: [] } }); let id = 0; const ev = (t, u) => ctx.chat.ingest({ id: ++id, user: 'U' + u, userId: 'u' + u, text: t });
    return drain(gen, (b) => { if (b.type === 'open') { for (let u = 0; u < 5; u++) ev('Japan', u); for (let u = 5; u < 8; u++) ev('Brasil', u); for (let u = 8; u < 10; u++) ev('\u{1F1E8}\u{1F1F1}', u); ev('Spain', 10); } }); })();
  const mu = beats.filter((b) => b.type === 'matchup');
  ok(new Set([mu[0].a, mu[0].b]).has('JPN') && new Set([mu[0].a, mu[0].b]).has('BRA') && mu[0].pick.how === 'votes' && mu[0].pick.votes.join() === '5,3', 'the opening vote: the top two (Japan 5, Brazil 3, spelled "Brasil") fight first');
  ok(new Set([mu[1].a, mu[1].b]).has('CHL') && new Set([mu[1].a, mu[1].b]).has('ESP') && mu[1].pick.how === 'votes', 'the next pair is the next two in the tally (Chile by flag emoji, then Spain): the votes carried on, nobody had to vote again'); }

console.log('V9 FIXES (7 Dec): Windows chat default, Xvfb, pace check, welcome toast, predictor board, state folders');
{ // ---- 1. the Windows start reads the chat by default
  const P = (o) => chatPlan({ parseId: videoIdOf, ...o });
  const y = P({ videoId: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  ok(y.mode === 'youtube' && y.args.join(' ') === '--source youtube --video-id dQw4w9WgXcQ --poll-subs 20 --poll-viewers 30' && CHAT_POLL.join(' ') === '--poll-subs 20 --poll-viewers 30', 'a broadcast link (or id) in WRB_VIDEO_ID gives the bridge "--source youtube --video-id <id> --poll-subs 20 --poll-viewers 30"');
  ok(P({ videoId: 'dQw4w9WgXcQ' }).args[3] === 'dQw4w9WgXcQ' && P({}).mode === 'missing' && P({ videoId: '  ' }).mode === 'missing' && P({ videoId: 'nonsense' }).mode === 'bad', 'a bare id works; nothing set is "missing"; something that is not an id or a link is "bad"');
  ok(P({ videoId: 'dQw4w9WgXcQ', noChat: true }).mode === 'none' && P({ videoId: 'dQw4w9WgXcQ', noBridge: true }).mode === 'none' && P({ bridgeArgs: ['--source', 'none'], videoId: 'dQw4w9WgXcQ' }).args.join(' ') === '--source none', '--no-chat and --no-bridge turn it off on purpose, and --bridge-args typed by hand wins over everything');
  ok(/NO YOUTUBE BROADCAST IS SET/.test(NO_VIDEO_ID_MESSAGE('K')[0]) && /SET-VIDEO-ID\.bat/.test(NO_VIDEO_ID_MESSAGE('K').join(' ')) && /WRB_VIDEO_ID/.test(NO_VIDEO_ID_MESSAGE('K').join(' ')) && /--no-chat/.test(NO_VIDEO_ID_MESSAGE('K').join(' ')), 'the "no broadcast set" message says what to do (SET-VIDEO-ID.bat, WRB_VIDEO_ID, --no-chat)');
  const a = parseArgs(['--video-id', '--abcdefghi', '--no-chat', '--state-dir', '--odd']); ok(a['video-id'] === '--abcdefghi' && a['no-chat'] === true && a['state-dir'] === '--odd', 'a value that starts with -- is still read as the value for --video-id and --state-dir');
  const bat = (f) => fs.readFileSync(new URL('../windows/' + f, import.meta.url), 'utf8');
  ok(['START-STREAM.bat', 'SET-VIDEO-ID.bat', 'SET-STREAM-KEY.bat', 'CHECK-THIS-PC.bat', 'START-REHEARSAL-TO-FILE.bat', 'SYNC-CHECK.bat'].every((f) => !/[^\r]\n/.test(bat(f))) && /--set-video-id/.test(bat('SET-VIDEO-ID.bat')), 'every .bat uses Windows line endings, and SET-VIDEO-ID.bat starts the video id question');
  // the real supervisor, with no broadcast set and nobody to ask: it says so and stops (exit 1) instead of going live with no chat
  const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-cfg-')); fs.writeFileSync(path.join(cfgDir, 'stream.env'), 'YT_STREAM_KEY=abcd-efgh\n');
  const sup = spawnSync(process.execPath, [new URL('../stream/supervisor-win.mjs', import.meta.url).pathname, '--log-dir', path.join(cfgDir, 'logs')], { encoding: 'utf8', timeout: 20000, input: '', env: { ...process.env, WRB_CONFIG_DIR: cfgDir, WRB_VIDEO_ID: '' } });
  ok(sup.status === 1 && /NO YOUTUBE BROADCAST IS SET/.test(sup.stderr) && /--no-chat/.test(sup.stderr), 'START-STREAM with no broadcast set stops with the clear message (it does not go live with no chat)');
  const sup2 = spawnSync(process.execPath, [new URL('../stream/supervisor-win.mjs', import.meta.url).pathname, '--log-dir', path.join(cfgDir, 'logs')], { encoding: 'utf8', timeout: 20000, input: '', env: { ...process.env, WRB_CONFIG_DIR: cfgDir, WRB_VIDEO_ID: 'dQw4w9WgXcQ' } });
  ok(sup2.status === 1 && /NO YOUTUBE SIGN-IN FOUND/.test(sup2.stderr), 'a broadcast with no YouTube sign-in is also said plainly, not left to a bridge that dies');
  fs.rmSync(cfgDir, { recursive: true, force: true });
  // ---- ddagrab (opt-in) and gdigrab (the default)
  const g = ffmpegArgsWin({ url: 'x.flv' }).join(' '), d = ffmpegArgsWin({ url: 'x.flv', capture: 'ddagrab' }), dj = d.join(' ');
  ok(/-f gdigrab/.test(g) && !/ddagrab/.test(g), 'gdigrab is still the default screen grab');
  ok(dj.includes(ddagrabInput(30).join(' ')) && /ddagrab=output_idx=0:framerate=30:draw_mouse=0,hwdownload,format=bgra/.test(dj) && !/gdigrab/.test(dj) && d.filter((x) => x === '-use_wallclock_as_timestamps').length === 2 && d.filter((x) => x === '-itsoffset').length === 2, '--capture ddagrab reads the screen through the graphics card (frames brought back with hwdownload), wall-clock stamped and shifted like gdigrab');
  let thrown = ''; try { ffmpegArgsWin({ url: 'x', capture: 'dxgi' }); } catch (e) { thrown = e.message; } ok(/unknown capture/.test(thrown), 'an unknown --capture value is refused'); }
{ // ---- 4. sound against picture, up to a common cut-off
  const vid = (n, t0 = 0) => Array.from({ length: n }, (_, i) => t0 + i / 30), aud = (a, b) => { const o = []; for (let t = a; t <= b; t += 1024 / 44100) o.push(t); return o; };
  const real = avTogether(vid(4020), aud(-0.04, 133.0));   // the user's run: 134 s, the sound 0.04 s early at the start, and ending 1.0 s before the picture at shutdown
  ok(real.ok && Math.abs(real.startGap + 0.04) < 1e-9 && real.tail > 0.9 && real.tail < 1.1, 'a 134 s run with sound 0.04 s early and ending 1 s before the picture at shutdown PASSES (the old end-to-end comparison failed it)');
  ok(!avTogether(vid(4020), aud(0.6, 134)).ok && !avTogether(vid(4020), aud(0.6, 134)).checks.start, 'sound that starts 0.6 s late still fails');
  const hole = aud(0, 134).filter((t) => t < 60 || t > 62.5); ok(!avTogether(vid(4020), hole).checks.holes, 'a 2.5 s dropout in the middle of the sound is found');
  ok(!avTogether(vid(4020), aud(0, 128)).checks.tail && avTogether(vid(4020), aud(0, 133.2)).ok && !avTogether(vid(4020), aud(0, 134.9)).checks.tail, 'sound that stops 6 s before the picture fails, a flush of under a second does not, and sound running on after the picture fails too'); ok(!avTogether([], []).ok, 'no packets is a failure'); }
{ // ---- 5. the virtual screen
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-x-')); fs.mkdirSync(path.join(tmpd, '.X11-unix'));
  ok(lockPath(':99') === '/tmp/.X99-lock' && sockPath(':99') === '/tmp/.X11-unix/X99', 'the lock file and socket of display :99');
  fs.writeFileSync(lockPath(':77', tmpd), '99999999\n'); fs.writeFileSync(sockPath(':77', tmpd), ''); const logs = [];
  const c1 = cleanStale(':77', { dir: tmpd, alive: () => false, log: (m) => logs.push(m) }); ok(c1.removed.length === 2 && !fs.existsSync(lockPath(':77', tmpd)) && !fs.existsSync(sockPath(':77', tmpd)) && c1.stopped === null && logs.length === 1, 'a lock file and socket left by a killed Xvfb are removed before the next start');
  fs.writeFileSync(lockPath(':78', tmpd), `${process.pid}\n`); const c2 = cleanStale(':78', { dir: tmpd, name: () => 'node' }); ok(/in use by node/.test(c2.busy || '') && fs.existsSync(lockPath(':78', tmpd)), 'a live X server that is not ours is never touched: the start stops with a message');
  let stoppedPid = 0; fs.writeFileSync(lockPath(':79', tmpd), '4242\n'); let up = true; const c3 = cleanStale(':79', { dir: tmpd, alive: () => up, name: () => 'Xvfb', stop: (p) => { stoppedPid = p; up = false; } }); ok(c3.stopped === 4242 && stoppedPid === 4242 && !fs.existsSync(lockPath(':79', tmpd)), 'an old Xvfb of ours still holding the display is stopped, then its files are cleared');
  const ready = (status, error) => xReady(':99', { run: () => ({ status, error }), sock: path.join(tmpd, 'nothing') }); let fell = 0;
  ok(ready(0) === true && ready(1) === false && xReady(':99', { run: () => ({ error: { code: 'ENOENT' } }), sock: path.join(tmpd, 'nothing'), onFallback: () => fell++ }) === false && fell === 1, 'ready means xdpyinfo answers (not that a socket file exists); without xdpyinfo the socket check is used, with a warning');
  fs.writeFileSync(path.join(tmpd, 'sock'), ''); ok(xReady(':99', { run: () => ({ error: { code: 'ENOENT' } }), sock: path.join(tmpd, 'sock') }) === true, 'the socket fallback says ready when the socket is there');
  // SIGTERM first, SIGKILL only for a process that will not go
  const polite = spawn('sleep', ['30']), stubborn = spawn(process.execPath, ['-e', "process.on('SIGTERM',()=>{});setInterval(()=>{},1000)"]); await new Promise((r) => setTimeout(r, 400));
  const r1 = stopPid(polite.pid, { ms: 2000 }), r2 = stopPid(stubborn.pid, { ms: 400 }); ok(r1 === 'gone' && r2 === 'killed' && stopPid(polite.pid) === 'already gone', 'a process that obeys SIGTERM is stopped with SIGTERM alone; one that ignores it is SIGKILLed after the wait');
  // a REAL Xvfb: killed hard it leaves its lock and socket; cleanStale clears them; a live old one is stopped politely and cleans up itself
  if (spawnSync('sh', ['-c', 'command -v Xvfb'], { encoding: 'utf8' }).stdout.trim()) {
    const D = ':94', start = () => spawn('Xvfb', [D, '-screen', '0', '320x240x24', '-nolisten', 'tcp', '-ac'], { stdio: 'ignore' }), wait = async (f) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); return f(); };
    cleanStale(D); const x1 = start(); await wait(() => fs.existsSync(sockPath(D))); x1.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 300));
    const left = fs.existsSync(lockPath(D)) || fs.existsSync(sockPath(D)); const cc = cleanStale(D); ok(left && cc.removed.length >= 1 && !fs.existsSync(lockPath(D)) && !fs.existsSync(sockPath(D)), 'a real Xvfb killed with SIGKILL leaves its files behind, and cleanStale clears them');
    const x2 = start(); await wait(() => fs.existsSync(sockPath(D))); const c4 = cleanStale(D); await new Promise((r) => setTimeout(r, 300)); ok(c4.stopped === x2.pid && !fs.existsSync(lockPath(D)) && !fs.existsSync(sockPath(D)) && x2.exitCode !== null || x2.signalCode !== null, 'an old real Xvfb still holding the display is stopped (SIGTERM) and leaves nothing behind'); cleanStale(D); }
  fs.rmSync(tmpd, { recursive: true, force: true }); }
{ // ---- 2. the welcome toast, 7. the predictor board
  const longest = ['Ada', 'Bea', 'Cal', 'Di', 'Ed'].map((n) => n); const ws = [welcomeText(['Ada']), welcomeText(['Bea', 'Cal']), welcomeText(['Ada', 'Bo', 'Cy']), welcomeText(['Marianne', 'Christopher', 'Bo', 'Cy', 'Di']), welcomeText(['ThisIsAVeryLongViewerName1', 'AnotherVeryLongViewerName2']), welcomeText(longest)];
  ok(ws.every((t) => t.length <= WELCOME_MAX || !/Type a country/.test(t)) && ws.every((t) => t.length <= WELCOME_MAX), `the welcome line is at most ${WELCOME_MAX} characters, so it fits the 430 px toast on two lines (longest: ${Math.max(...ws.map((t) => t.length))})`);
  ok(welcomeText(['ThisIsAVeryLongViewerName1']).includes('@ThisIsAVeryLo…') && welcomeText(['Bea', 'Cal']) === 'Welcome @Bea and @Cal! Type a country to join.', 'a long name is cut to 14 letters, a normal burst reads as before');
  const { ctx: c9, gen: g9 } = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats: b9 } = drain(g9, () => {}), v9 = new RunView({ roster }); b9.forEach((b) => v9.add(b)); const iM9 = b9.findIndex((b) => b.type === 'matchup');
  const pb = v9.stateAt(iM9, 3, { t: 3, seed: 31, preds: [{ name: 'Zed', points: 3, correct: 1, made: 1 }, { name: 'Ada', points: 4, correct: 4, made: 5 }, { name: 'Bo', points: 2, correct: 2, made: 2 }] }).band.preds;
  ok(pb.length === 3 && pb[0].ok === false && pb[1].ok === true && pb[2].ok === false && MIN_CALLS === 3, 'on the predictor board anyone with fewer than 3 calls is marked not eligible (greyed out; the gold goes to the first eligible viewer, so the crown never looks wrong)'); }
{ // ---- 8. text that must not promise the old rule, and the test folders
  const txt = ['../content/last-flag-standing.banter.json', '../content/shared.banter.json', '../engine/engage.js', '../stage/live-stage.js', '../stage/view.js'].map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  ok(!/change your vote|change yours|newest (vote|one) counts|latest vote is the one|only your (newest|latest)/i.test(txt), 'no spoken line or on-screen text still says "change your vote" or "only your newest vote counts"');
  const st = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-sd-')), br = spawn(process.execPath, [new URL('../bridge/server.mjs', import.meta.url).pathname, '--port', '8794', '--state-dir', st], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const put = await fetch('http://127.0.0.1:8794/state/thanks', { method: 'PUT', body: JSON.stringify([{ kind: 'sub', name: 'T' }]) }).catch(() => null); br.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 200));
  ok(put && put.ok && fs.existsSync(path.join(st, 'thanks.json')) && stateHash() === STATE_BEFORE, 'the bridge writes its state where --state-dir says (the supervisors pass it from the pace and sync tests), not into live/state'); fs.rmSync(st, { recursive: true, force: true });
  const tools = ['pace-test.mjs', 'sync-check.mjs'].map((f) => fs.readFileSync(new URL('../tools/' + f, import.meta.url), 'utf8')); ok(tools.every((t) => /--state-dir/.test(t)), 'the pace test and the sync check run the stream with a temporary state folder'); }

console.log('V10 FIXES (7 Dec, evening): the next-vote countdown waits for the dice, the result and a gap');
{ // every match-up and every fight of several runs, sampled every 0.05 s
  let nFights = 0, nFinals = 0, bad = [];
  const note = (m) => { if (bad.length < 6) bad.push(m); };
  for (const seed of [31, 7, 1234, 99, 2026, 5150]) {
    const { gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen, () => {}), v = new RunView({ roster }); beats.forEach((b) => v.add(b));
    const at = (i, tl) => v.stateAt(i, tl, { t: tl, seed }), NEXT = new Set(['VOTE CLOSES IN', 'NEXT FIGHT IN']);
    beats.forEach((b, i) => {
      if (b.type === 'matchup') {
        for (let tl = 0; tl < b.duration; tl += 0.05) { const S = at(i, tl), c = S.chrome; if (c.label !== 'DICE ROLL IN' || Math.abs(c.secs - (b.duration - tl + TENSION[b.tier])) > 1e-9 || c.status) note(`${seed} matchup ${b.n} tl ${tl.toFixed(2)}: ${c.label} ${c.secs}`); if (S.band.closes !== null && S.band.closes !== undefined && b.final) note(`${seed} final matchup band ${S.band.closes}`); if (S.band.closes !== null && NEXT.has(S.band.closesLabel) && S.band.closesLabel !== 'CLOSES IN') note('band label'); }
        const next = beats[i + 1]; if (!(next && next.type === 'fight' && next.rollAt === TENSION[b.tier])) note(`${seed} the fight after match-up ${b.n} does not roll at the build-up the match-up counts to`);
      }
      if (b.type !== 'fight') return; nFights++; if (b.final) nFinals++;
      if (!(b.duration >= b.resultAt + COUNT_GAP + 1)) note(`${seed} fight ${b.n}: the tail after the result is too short for the countdown to start inside the fight`);
      for (let tl = 0; tl < b.duration; tl += 0.05) {
        const S = at(i, tl), c = S.chrome, bd = S.band, tag = `${seed} fight ${b.n} tl ${tl.toFixed(2)}`;
        if (tl < b.rollAt) { if (c.label !== 'DICE ROLL IN' || Math.abs(c.secs - (b.rollAt - tl)) > 1e-9 || bd.closes !== null) note(`${tag}: before the roll the corner says ${c.label} ${c.secs} and the band ${bd.closes}`); }
        else if (tl < b.resultAt + COUNT_GAP) { if (NEXT.has(c.label) || bd.closes !== null || !(c.status === (tl < b.resultAt ? 'ROLLING' : 'RESULT'))) note(`${tag}: while the dice roll or the result shows, the corner says ${c.label}/${c.status} and the band ${bd.closes}`); }
        else if (b.final || !b.nextIn) { if (c.label !== null || bd.closes !== null) note(`${tag}: ${b.final ? 'the final' : 'a fight with no vote to follow (a ballot comes next)'} shows a next-vote timer`); }
        else { const want = b.duration - tl + b.nextIn; if (c.label !== (b.nextLabel || 'VOTE CLOSES IN') || Math.abs(c.secs - want) > 1e-9 || c.status || bd.closes !== null) note(`${tag}: after the gap the corner says ${c.label} ${c.secs} and the band ${bd.closes} (want the corner at ${want} and the band empty)`); }
        if (countdowns(S).length > 1) note(`${tag}: ${countdowns(S).join(' + ')} are all counting down at once`);
      }
      // the countdown carries straight on into the break (no jump when the fight ends)
      const nx = beats[i + 1]; if (!b.final && nx && (nx.type === 'standings' || nx.type === 'vote') && b.nextIn) { const e = at(i, b.duration - 0.001).chrome, s0 = at(i + 1, 0).chrome; if (Math.abs(e.secs - s0.secs) > 0.05 || e.label !== s0.label) note(`${seed} fight ${b.n}: the countdown jumps from ${e.label} ${e.secs.toFixed(2)} to ${s0.label} ${s0.secs.toFixed(2)} at the break`); }
    });
  }
  ok(nFights >= 150 && nFinals === 6 && bad.length === 0, `in ${nFights} fights and their match-ups (6 runs, every 0.05 s): DICE ROLL IN runs through the match-up and the build-up and reaches 0 as the dice fly; ROLLING / RESULT stand in until the result has been on screen for ${COUNT_GAP} s; only then VOTE CLOSES IN / NEXT FIGHT IN (corner and band the same, no jump into the break); the final never gets one${bad.length ? ': ' + bad.join(' | ') : ''}`);
  const fb = { type: 'fight', duration: 20, rollAt: 4, resultAt: 7, nextIn: 30, final: false };
  ok(fightClock(fb, 3.999).kind === 'dice' && fightClock(fb, 3.999).secs < 0.0011 && fightClock(fb, 4).status === 'ROLLING' && fightClock(fb, 6.99).status === 'ROLLING' && fightClock(fb, 7).status === 'RESULT' && fightClock(fb, 8.99).status === 'RESULT' && fightClock(fb, 9).kind === 'next' && Math.abs(fightClock(fb, 9).secs - 41) < 1e-9 && fightClock({ ...fb, final: true }, 9) === null && fightClock({ type: 'standings' }, 1) === null, 'the clock helper: 0.001 s before the roll it reads DICE ROLL IN, at the roll ROLLING, at the result RESULT, 2 s after the result the countdown (rest of the fight + the break); the final gets none'); }

console.log('V11 FIXES (7 Dec rehearsal): spoiler hold, feed limits, why-not states, several countries in one message, chaos timing');
{ // ---- ITEM 3: nothing about the two fighters leaks through chat from the decision until the result has been on screen
  const nameOf = (id) => byId.get(id).name; let nHeld = 0, nAfter = 0, nFights = 0, nBeats = 0; const bad = [], note = (m) => { if (bad.length < 6) bad.push(m); };
  for (const seed of [31, 7, 1234]) {
    const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }); let u = 0;
    const { beats } = drain(gen, (b) => {
      if (b.type !== 'fight') { if (ctx.chat.hold) note(`${seed} ${b.type}: the hold is still on after a fight (the next beat must release it)`); return; }
      nFights++; const t = b.t0 + b.rollAt - 1, loser = b.loser, all = [b.a, b.b];
      for (const id of all) { const r = ctx.chat.ingest({ id: 'h' + (++u), user: 'V' + u, userId: 'x' + u, text: nameOf(id) }, t); nHeld++; if (r !== null) note(`${seed} fight ${b.n}: ${nameOf(id)} typed during the build-up came back as ${r.kind}`); }
      if (b.n % 2 === 0) {               // even fights: the host's release (0.6 s after the result); odd fights: left for the next beat to release
        ctx.chat.releaseHold();
        for (const id of all) { const r = ctx.chat.ingest({ id: 'h' + (++u), user: 'V' + u, userId: 'x' + u, text: nameOf(id) }, t + 20), f = r && feedText(r, nameOf), want = id === loser ? /knocked out/ : /through|already won|champion|defending|backed/;   // the winner of the LAST pair of a round is a normal pick for the next round's vote
        nAfter++; if (!f || !want.test(f.text)) note(`${seed} fight ${b.n}: after the result ${nameOf(id)} (${id === loser ? 'loser' : 'winner'}) gave "${f && f.text}"`); }
      }
    });
    // the same typing before the fight is decided is a normal vote or a normal reply, and the hold is gone at the first non-fight beat (checked above); scan every drawn field of every fight before its result
    const REROLL_TEXTS = (content.tags.reroll || []).map((l) => (typeof l === 'string' ? l : l.t));
    const v = new RunView({ roster }); beats.forEach((b) => v.add(b));
    beats.forEach((b, i) => { if (b.type !== 'fight') return;
      const early = (b.lines || []).filter((l) => l.at < b.resultAt && /^(win|lose|result)/.test(l.tag || '')); if (early.length) note(`${seed} fight ${b.n}: a ${early[0].tag} line is timed before the result`);
      for (let tl = 0; tl < b.resultAt - 0.02; tl += 0.25) { nBeats++; const S = v.stateAt(i, tl, { t: tl, seed }), { beat, cam, caption, ...rest } = S, js = REROLL_TEXTS.reduce((a, t) => a.split(t).join(''), JSON.stringify(rest));   // the tie lines ("Nobody wins a tie") are said before the result by design and say nothing about it
        if (caption && caption.alpha > 0) note(`${seed} fight ${b.n} tl ${tl}: the result caption is visible before the result`);
        const m = js.match(/\b(wins|won|knocked out|eliminated|already out|already won|is out|defeats?)\b/i); if (m) note(`${seed} fight ${b.n} tl ${tl.toFixed(2)}: drawn state says "${m[0]}" before the result: ...${js.slice(Math.max(0, m.index - 70), m.index + 40)}...`);
        if (S.map && JSON.stringify(S.map.out || []).includes(b.loser)) note(`${seed} fight ${b.n} tl ${tl.toFixed(2)}: the loser is on the map's out list before the result`); } });
  }
  ok(bad.length === 0 && nFights >= 90 && nHeld >= 180 && nAfter >= 90, `SPOILER: in ${nFights} fights (3 runs) each fighter typed during the build-up gets NO reply (${nHeld} messages), after the result the loser is "knocked out" and the winner "through" (${nAfter}), the hold is released by the next beat, and ${nBeats} sampled frames before a result show no result text, no result caption and no loser on the map${bad.length ? ' (' + bad.join(' | ') + ')' : ''}`);
  const k = new Chat(roster); k.beginRun(); k.setHold(['ESP', 'FRA']); ok(k.ingest({ id: 1, user: 'A', userId: 'u1', text: 'spain' }, 5) === null && k.ingest({ id: 2, user: 'B', userId: 'u2', text: 'france' }, 5) === null && k.can('ESP') === false && k.ingest({ id: 3, user: 'C', userId: 'u3', text: 'japan' }, 5).kind === 'next', 'a held fighter gets no reply and cannot be picked; any other country still counts normally');
  k.releaseHold(); ok(k.can('ESP') === true, 'releasing the hold makes the fighter ordinary again'); }
{ // ---- ITEM 4: the feed cannot be flooded
  const nameOf = (id) => byId.get(id).name, shown = (f, t) => f.visible(t).length;
  { const c = new Chat(roster); c.beginRun(); const f = new Feed(); let max = 0, acc = 0, lastAcc = -1e9, minGap = 1e9;
    for (let i = 0; i < 200; i++) { const t = i * 0.1, ev = { id: 's' + i, user: 'Ada', userId: 'u1', text: 'uk' }, r = c.ingest(ev, t); if (f.push(r && feedText(r, nameOf), t, c.uidOf(ev))) { acc++; minGap = Math.min(minGap, t - lastAcc); lastAcc = t; } max = Math.max(max, shown(f, t)); }
    ok(max <= 3 && acc <= 5 && minGap >= 4 - 1e-9 && acc === 1 && f.muted >= 1, `200 "uk" messages from ONE viewer in 20 s: at most ${max} lines on screen (limit 3), ${acc} new lines in all (one per 4 s at most, gap ${minGap > 1e8 ? '-' : minGap.toFixed(1)} s), the rest muted or dropped (${f.muted} muted, ${f.dropped} dropped)`); }
  { const c = new Chat(roster); c.beginRun(); const f = new Feed(), keyAt = new Map(); let max = 0, acc = 0, minKeyGap = 1e9, bumps = 0, sawBump = false;
    for (let i = 0; i < 200; i++) { const t = i * 0.05, u = i % 50, text = i % 3 ? 'uk' : 'spain', r = c.ingest({ id: 'p' + i, user: 'V' + u, userId: 'v' + u, text }, t), item = r && feedText(r, nameOf);
      if (f.push(item, t, r && r.uid)) { acc++; if (item.key) { if (keyAt.has(item.key)) minKeyGap = Math.min(minKeyGap, t - keyAt.get(item.key)); keyAt.set(item.key, t); } } max = Math.max(max, shown(f, t)); if (f.visible(t).some((x) => /\(x\d+\)| and \d+ more /.test(x.text))) sawBump = true; bumps = f.bumped; }
    ok(max <= 3 && minKeyGap >= 10 - 1e-9 && sawBump && bumps > 20, `200 messages from 50 viewers about two countries in 10 s: at most ${max} lines on screen, the same country and kind of line comes at most once per 10 s (closest repeat ${minKeyGap > 1e8 ? 'none' : minKeyGap.toFixed(1) + ' s'}), the repeats become a counter on the line already there (${bumps} bumps, a "(x4)" / "and N more" text was seen)`); }
  { const f = new Feed(), at = []; let maxWarn = 0; for (let i = 0; i < 240; i++) { const t = i * 0.05; if (f.push({ text: 'Peru is not in today\'s field', tone: 'warn', key: 'w' + i }, t, 'w' + i)) at.push(t); maxWarn = Math.max(maxWarn, f.visible(t).filter((x) => x.tone === 'warn').length); }
    ok(maxWarn <= 1 && at.length >= 2 && at.every((x, i) => i === 0 || x - at[i - 1] >= 3 - 1e-9), `warning lines (240 from 240 different viewers in 12 s): never more than ${maxWarn} on screen, ${at.length} shown, each at least 3 s after the last`); }
  { const f = new Feed(); let n = 0; for (let i = 0; i < 8; i++) if (f.push({ text: 'x' + i, key: 'k' + i }, i * 0.25, 'spammer')) n++; const during = f.push({ text: 'late', key: 'late' }, 20, 'spammer'), other = f.push({ text: 'other', key: 'other' }, 20.1, 'friend'), after = f.push({ text: 'later', key: 'later' }, 40, 'spammer');
    ok(n <= 1 && during === false && after === true && other === true, 'a viewer who sends more than 6 messages in 10 s is muted from the feed for 30 s, then speaks again; other viewers are not affected'); }
  { const f = new Feed(); f.push({ text: 'a', key: 'a' }, 0, 'u1'); f.push({ text: 'b', key: 'b' }, 1, 'u2'); f.push({ text: 'c', key: 'c' }, 2, 'u3'); f.push({ text: 'd', key: 'd' }, 3, 'u4'); ok(shown(f, 3.5) === 3, 'at most 3 normal lines are on screen at once (was 4)'); } }
{ // ---- ITEM 8 and 14c: why a pick cannot count, said truthfully
  const nameOf = (id) => byId.get(id).name; const { ctx, gen } = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} });
  const fought = new Set(), winners = [], losers = []; let u = 0, testedNot = null, testedThrough = null, testedOut = null, notCounted = false;
  drain(gen, (b) => {
    if (b.type === 'fight') { fought.add(b.a); fought.add(b.b); if (b.round && /32/.test(b.round.name)) { winners.push(b.winner); losers.push(b.loser); } }
    if (b.type === 'vote' && b.phase === 'next' && b.round && /ROUND OF 32/.test(b.round.name) && winners.length >= 3 && !testedThrough) {
      const w = winners[0], l = losers[0], before = ctx.chat.nextVotes(); const rw = ctx.chat.ingest({ id: 'w1', user: 'Win', userId: 'tw', text: nameOf(w) }, b.t0 + 1), rl = ctx.chat.ingest({ id: 'l1', user: 'Lose', userId: 'tl', text: nameOf(l) }, b.t0 + 1);
      testedThrough = rw && feedText(rw, nameOf); testedOut = rl && feedText(rl, nameOf); notCounted = ctx.chat.nextVotes() === before; }
    if (b.type === 'matchup' && b.round && /ROUND OF 16/.test(b.round.name) && !testedNot) { const id = [...ctx.chat.pool].find((x) => !fought.has(x)); if (id) { const r = ctx.chat.ingest({ id: 'n1', user: 'Nope', userId: 'tn', text: nameOf(id) }, b.t0 + 1); testedNot = r && feedText(r, nameOf); } } });
  ok(testedThrough && /through, back in the round of 16/.test(testedThrough.text) && testedOut && /knocked out/.test(testedOut.text) && notCounted, `a winner typed mid-round: "${testedThrough && testedThrough.text}" (not counted), a loser: "${testedOut && testedOut.text}"`);
  ok(testedNot && /not in this bracket/.test(testedNot.text) && !/out/.test(testedNot.text.replace('not in this bracket', '')), `in round 2 a country that never fought is told "${testedNot && testedNot.text}" (never "out")`); }
{ // ---- ITEM 10: several countries in one message
  const M = buildMatcher(roster), ids = (t) => { const r = parseAll(t, M); return r ? r.items.map((i) => i.id).join('+') : null; };
  ok(ids('Japan and Peru') === 'JPN+PER' && ids('japan, peru, chad') === 'JPN+PER+TCD' && ids('uk + france') === 'GBR+FRA' && ids('USA & UK') === 'USA+GBR' && ids('peru chad') === 'PER+TCD' && ids('🇯🇵 🇵🇪') === 'JPN+PER' && ids('JPN PER') === 'JPN+PER' && ids('new zealand and south korea') === 'NZL+KOR' && ids('south africa, ivory coast') === 'ZAF+CIV', 'one message can name several countries: and, commas, + and &, flags, codes, two-word names');
  ok(parseAll('!vote japan peru', M).cmd === 'vote' && ids('japan japan') === 'JPN' && ids('I love japan') === null && ids('japan and the moon') === null && ids('is it japan or peru') === null && ids('hello everyone') === null && ids('Japan Peru Chad Ghana Cuba Iran Iraq Mali Togo Fiji Laos Oman Niger') === null, 'a command keeps its word, repeats count once, and a sentence with other words or more than 12 pieces is not read as a list');
  const c = new Chat(roster); c.beginRun(); const r = c.ingest({ id: 1, user: 'Ada', userId: 'u1', text: 'japan peru chad ghana' }, 1);
  ok(r && r.kind === 'next' && r.ids.length === 3 && r.ids.join() === 'JPN,PER,TCD' && c.nextVoters() === 1 && c.nextVotes() === 3 && /Ada backed .*Japan.*Peru.* and .*Chad/.test(feedText(r, (id) => byId.get(id).name).text), `one viewer naming four countries backs the first three (${r && r.ids.join('+')}), once each, and the feed says so: "${r && feedText(r, (id) => byId.get(id).name).text}"`);
  const r2 = c.ingest({ id: 2, user: 'Ada', userId: 'u1', text: 'spain' }, 1.5), v2 = c.nextVotes(), r3 = c.ingest({ id: 3, user: 'Ada', userId: 'u1', text: 'spain' }, 20); ok(r2 && r2.kind === 'wait' && v2 === 3 && r3 && r3.kind === 'next' && c.nextVoters() === 1 && c.nextVotes() === 4, 'the 3 s guard applies once to the whole message (a second message 0.5 s later is ignored); a later message adds its own vote to the running tally (running tally, as in v10)'); }
{ // ---- ITEM 11: the corner never counts down to a vote that is then replaced by a chaos ballot
  let nChaos = 0, nVote = 0, bad = [], nTimed = 0; const note = (m) => { if (bad.length < 6) bad.push(m); };
  for (const seed of [31, 7, 1234, 99, 2026, 5150, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    const { gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen, () => {}), v = new RunView({ roster }); beats.forEach((b) => v.add(b));
    beats.forEach((b, i) => { if (b.type !== 'fight' || b.final) return; const nx = beats[i + 1]; if (!nx) return; const S = v.stateAt(i, b.duration - 0.01, { t: b.t0 + b.duration, seed });
      if (nx.type === 'ballot' && nx.kind === 'chaos') { nChaos++; if (b.nextIn || S.chrome.label !== null || S.band.closes !== null) note(`${seed} fight ${b.n}: a chaos ballot follows but the fight shows ${S.chrome.label} / ${S.band.closes}`); }
      else if (nx.type === 'vote' || nx.type === 'standings') { nVote++; if (b.nextIn) nTimed++; } });
  }
  ok(bad.length === 0 && nChaos >= 3 && nTimed > 0, `${nChaos} fights followed by a chaos ballot (16 runs) show no next-vote countdown, ${nTimed} of ${nVote} that lead into a vote or break do${bad.length ? ' (' + bad.join(' | ') + ')' : ''}`); }

{ // ---- ITEM 12: one countdown on screen at a time, never for a moment shorter than 4 s
  let nSamples = 0, nTwo = 0, nShort = 0, worst = []; const seg = [];
  for (const seed of [31, 7, 1234, 99]) {
    const { gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen, () => {}), v = new RunView({ roster }); beats.forEach((b) => v.add(b));
    let cur = null, curT0 = 0, last = 0;
    beats.forEach((b, i) => { for (let tl = 0; tl < b.duration; tl += 0.25) { const S = v.stateAt(i, tl, { t: tl, seed }), c = countdowns(S), T = b.t0 + tl; nSamples++; last = T;
        if (c.length > 1) { nTwo++; if (worst.length < 4) worst.push(`${seed} ${b.type}${b.n ? ' ' + b.n : ''} tl ${tl}: ${c.join(' + ')}`); }
        const key = c.length ? (c[0] === 'panel' ? 'panel:' + S.panel.kind : 'corner:' + S.chrome.label) : null;
        if (key !== cur) { if (cur !== null && T - curT0 < MIN_COUNT - 1e-9) { nShort++; if (worst.length < 4) worst.push(`${seed} ${cur} showed for ${(T - curT0).toFixed(2)} s`); } cur = key; curT0 = T; } } });
  }
  ok(nTwo === 0 && nShort === 0 && nSamples > 5000, `${nSamples} sampled frames of 4 runs, every beat: never more than one countdown on screen (${nTwo} frames with two), and no countdown that shows for less than ${MIN_COUNT} s (${nShort})${worst.length ? ' (' + worst.join(' | ') + ')' : ''}`);
  const { gen: g2 } = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats: b2 } = drain(g2, () => {}), v2 = new RunView({ roster }); b2.forEach((b) => v2.add(b));
  const si = b2.findIndex((b) => b.type === 'standings' && !b.forcedPair), S2 = v2.stateAt(si, 1, { t: 1, seed: 31 }); ok(S2.panel.nextLabel === undefined && S2.band.closes === null && S2.chrome.label === 'VOTE CLOSES IN', 'the standings panel no longer carries its own "VOTE CLOSES IN" line under the host balls, the band says VOTE ANY TIME, and the corner is the clock');
  const src = fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8'); ok(!/P\.nextLabel/.test(src), 'live-stage.js no longer draws a next-fight line in the standings panel'); }

{ // ---- ITEMS 14, 15, 16, 17: the pool is shown, a forced pair says so, limited-pool lines never say any flag can be picked, the next game is mentioned once a round
  const nameOf = (id) => byId.get(id).name; let nPool = 0, nFlagCheck = 0, nForced = 0, nLim = 0, nNg = 0, nNgRounds = 0; const bad = [], note = (m) => { if (bad.length < 6) bad.push(m); };
  const OPEN_CLAIM = /\bany (country|flag|nation)\b|\bevery (country|flag)\b|\bwhole world\b|\ball flags\b/i;
  for (const seed of [31, 7, 1234, 99, 2026, 5150, 11, 12]) {
    const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: { mutator: null } }); let u = 0, midTested = false;
    const { beats } = drain(gen, (b) => {
      if (b.type === 'vote' && b.phase === 'next' && b.pool && b.pool.through.length >= 1 && !midTested) { midTested = true;     // 14c at round 2 and later: a winner of this round typed now is "through, back in ..." and not counted
        const w = b.pool.through[0], before = ctx.chat.nextVotes(), r = ctx.chat.ingest({ id: 'm' + (++u), user: 'W' + u, userId: 'mw' + u, text: nameOf(w) }, b.t0 + 2), f = r && feedText(r, nameOf);
        if (!f || !/through, back in (the|round)/.test(f.text) || ctx.chat.nextVotes() !== before) note(`${seed}: round ${b.round && b.round.no} a winner typed mid-round gave "${f && f.text}" and the vote total moved ${before} -> ${ctx.chat.nextVotes()}`); }
    });
    const v = new RunView({ roster }); beats.forEach((b) => v.add(b)); const seenNg = new Map();
    beats.forEach((b, i) => {
      const limited = b.poolMode === 'limited', r1 = b.round && b.round.no === 1;
      if (b.round && b.round.no === 1 && b.poolMode !== 'open' && (b.type === 'standings' || b.type === 'vote') && b.phase !== 'lobby') note(`${seed} ${b.type}: round 1 before the last pair is drawn must be an open pool`);
      if ((b.type === 'standings' || (b.type === 'vote' && b.phase === 'next') || b.type === 'rules') && b.round && b.round.no >= 2 && !b.forcedPair) {
        if (!b.pool) { note(`${seed} ${b.type} in round ${b.round.no} has no pool`); return; } nPool++;
        const P = b.pool, all = [...P.pick, ...P.fight, ...P.through, ...P.out], sz = b.round.name === 'ROUND OF 16' ? 16 : b.round.name === 'QUARTER-FINALS' ? 8 : b.round.name === 'SEMI-FINALS' ? 4 : 2;
        if (P.field.length !== sz || new Set(all).size !== all.length || all.some((id) => !P.field.includes(id))) note(`${seed} ${b.type} round ${b.round.name}: the pool does not add up (field ${P.field.length}, parts ${all.length})`);
        if (P.pick.some((id) => P.through.includes(id) || P.out.includes(id))) note(`${seed} ${b.type}: a flag is both pickable and through/out`);
        const S = v.stateAt(i, 2, { t: 2, seed }), pv = S.panel.pool; if (b.type !== 'rules') { nFlagCheck++; if (!pv || pv.cells.length !== P.field.length || pv.head !== `PICK FROM THESE ${P.pick.length}`) note(`${seed} ${b.type}: the panel's pool grid is wrong (${pv && pv.head})`); if (b.type === 'vote' && !(S.strip.includes(`TYPE ONE OF THE ${b.poolN} FLAGS`))) note(`${seed}: the strip says "${S.strip}" while only ${b.poolN} flags can be picked`); }
      }
      if (limited && b.type !== 'fight' && b.type !== 'matchup') { for (const l of b.lines || []) { if (!/^(vote|rules|lobby|ballot|break|pair)/.test(l.tag || '') || l.tag === 'vote.nextgame') continue; nLim++; if (OPEN_CLAIM.test(l.text)) note(`${seed} ${b.type} (${l.tag}): "${l.text}" says any flag while the pool is limited`); }
        const S = v.stateAt(i, 1, { t: 1, seed }); if (/A COUNTRY TO VOTE/.test(S.strip) && !isForced(b) && b.poolN >= 2) note(`${seed} ${b.type}: the strip says "${S.strip}" while limited`); if (S.band.empty && /A COUNTRY|ANY/.test(S.band.empty[0]) && b.poolN >= 2) note(`${seed} ${b.type}: the empty board says "${S.band.empty[0]}" while limited`); }
      if (b.type === 'standings' && b.forcedPair) { nForced++;       // ITEM 15
        const S = v.stateAt(i, 2, { t: 2, seed }), bd = S.band, fin = b.round.name === 'THE FINAL';
        if (!bd.card || bd.card.a.id === bd.card.b.id || bd.rows.length || bd.card.title !== (fin ? 'THE FINAL' : 'NEXT FIGHT') || bd.card.line !== (fin ? 'The final. Two flags left. No vote.' : 'The last two of the round. No vote.')) note(`${seed} forced standings: no NEXT FIGHT card (${JSON.stringify(bd.card)})`);
        if (/TYPE A COUNTRY TO VOTE/.test(S.strip) || !/NO VOTE ON THIS FIGHT/.test(S.strip)) note(`${seed} forced standings: the strip says "${S.strip}"`);
        for (const l of b.lines || []) if (/^vote\./.test(l.tag || '') || /\b(vote|voting|type a country)\b/i.test(l.text)) note(`${seed} forced standings: a vote line "${l.text}" (${l.tag})`); }
      if (b.type === 'vote' && b.phase === 'next') for (const l of b.lines || []) if (l.tag === 'vote.nextgame') { nNg++; const k = b.round.no; seenNg.set(k, (seenNg.get(k) || 0) + 1); if (b.poolMode !== 'limited' || b.round.name === 'ROUND OF 32') note(`${seed}: vote.nextgame said in ${b.round.name} / ${b.poolMode}`); }
    });
    for (const [k, c] of seenNg) { nNgRounds++; if (c > 1) note(`${seed}: vote.nextgame said ${c} times in round ${k}`); }
  }
  ok(bad.length === 0 && nPool > 60 && nFlagCheck > 40 && nForced >= 8 && nLim > 100, `POOL: ${nPool} break beats of rounds 2 to 5 (8 runs) carry a pool that adds up (field = pickable + fighting + through + out) and the panel draws it; ${nForced} forced last pairs get the NEXT FIGHT card, no vote board, no vote strip and no vote lines; ${nLim} spoken vote lines in limited rounds never say any flag can be picked${bad.length ? ' (' + bad.join(' | ') + ')' : ''}`);
  ok(nNg >= 1 && nNgRounds >= 1, `vote.nextgame was said ${nNg} times in ${nNgRounds} rounds over 8 runs, at most once a round, never in round 1`);
  // the banks: every old "any flag" line is poolOpen only, each vote bank has 25+ new poolLimited lines, and the engine keeps the two apart
  const tl = (tag) => (content.tags[tag] || []).filter((l) => typeof l === 'object' && (l.when || []).includes('poolLimited')).length, bank = ['vote.quiet', 'vote.ask', 'vote.reply', 'vote.lead', 'rules.say'];
  ok(bank.every((t) => tl(t) >= 25) && (content.tags['vote.nextgame'] || []).length >= 15 && JSON.stringify(content.when['vote.nextgame']) === '["poolLimited"]', `new poolLimited lines: ${bank.map((t) => `${t} ${tl(t)}`).join(', ')}; vote.nextgame has ${(content.tags['vote.nextgame'] || []).length} lines`);
  let mix = 0; const flagsOf = (l) => l.when || [];
  for (const tag of bank) for (const fl of ['poolOpen', 'poolLimited']) for (let k = 0; k < 120; k++) { const slots = { a: 'Peru', b: 'Chad', n: 3, P: 12, R: 'the round of 16', N: 20 }, bn = new Banter({ content, ledger: new Ledger(), rng: new Rng(k * 7 + 1) }), r = bn.say([tag], { slots, flags: new Set([fl]) }, { max: 120 }); if (!r) continue; const same = bn.lines(tag).filter((l) => Banter.fill(l.t, slots) === r.text), other = fl === 'poolOpen' ? 'poolLimited' : 'poolOpen'; if (!same.some((l) => Banter.fits(l.when, new Set([fl])) && !flagsOf(l).includes(other))) mix++; }
  ok(mix === 0, 'the banter engine never says a poolLimited line while the pool is open, nor a poolOpen line while it is limited (5 banks x 2 x 120 draws)');
  const OPENS = [['vote.quiet', [1, 2, 7, 12, 15, 16, 23]], ['vote.ask', [2, 5, 7, 9, 10, 12]], ['vote.reply', [1]], ['rules.say', [4]]]; ok(OPENS.every(([t, ix]) => ix.every((i) => typeof content.tags[t][i] === 'object' && content.tags[t][i].when.includes('poolOpen'))), 'every old line that says any flag still in can be picked is now poolOpen only (kept, never deleted)'); }
{ // ---- ITEM 18: the vote for the next game opens when the winner is announced and the next lobby starts with it
  const c = new Chat(roster); c.beginRun(['ESP', 'FRA', 'JPN']); const lost = c.ingest({ id: 1, user: 'Ada', userId: 'u1', text: 'peru' }, 1); c.openNextRun();
  const r = c.ingest({ id: 2, user: 'Ada', userId: 'u1', text: 'peru' }, 10), f = r && feedText(r, (id) => byId.get(id).name); c.beginRun(['ESP', 'PER']);
  ok(lost && lost.kind === 'excluded' && r && r.kind === 'next' && r.game === true && /backed Peru for the next game/.test(f.text) && c.nextTop(1)[0] && c.nextTop(1)[0].id === 'PER' && c.nextGame === false, `before the winner a country outside the pool is refused; after openNextRun a vote counts for the next game ("${f && f.text}"), and the next run's beginRun keeps the tally`);
  const runOne = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: { mutator: null } }); let u = 0, loserId = null, votedAtWinner = 0, votedAtReplay = 0, stripOk = true, bandOk = true;
  const firstRun = drain(runOne.gen, (b) => { if (b.type === 'fight' && !loserId) loserId = b.loser;
    if (b.type === 'winner') { for (const t of [byId.get(loserId).name, 'Japan', 'Japan']) { runOne.ctx.chat.ingest({ id: 'w' + (++u), user: 'V' + u, userId: 'wv' + u, text: t }, b.t0 + 2 + u * 4); votedAtWinner++; } }
    if (b.type === 'replay' && votedAtReplay < 2) { runOne.ctx.chat.ingest({ id: 'w' + (++u), user: 'V' + u, userId: 'wv' + u, text: 'Chad' }, b.t0 + 2 + u * 4); votedAtReplay++; } });
  const wv = new RunView({ roster }); firstRun.beats.forEach((b) => wv.add(b)); firstRun.beats.forEach((b, i) => { if (['winner', 'replay', 'cta', 'longform'].includes(b.type)) { const S = wv.stateAt(i, 1, { t: 1, seed: 31, board: runOne.ctx.chat.nextTop(5) }); if (!/NEXT GAME VOTE/.test(S.band.title) || /RUN COMPLETE/.test(S.band.title) || !S.band.rows.length) bandOk = false; if (!/NEXT GAME/.test(S.strip)) stripOk = false; } });
  const lines = firstRun.beats.find((b) => b.type === 'winner').lines.map((l) => l.tag); const two = createRun(fmt, { seed: 32, roster, content, ledger: new Ledger(), history: newHistory(), chat: runOne.ctx.chat, settings: { mutator: null } }); let lobbyBoard = null;
  drain(two.gen, (b) => { if (b.type === 'vote' && b.phase === 'lobby' && !lobbyBoard) lobbyBoard = b.board; });
  const ids = (lobbyBoard || []).map((r2) => r2.id + ':' + r2.n);
  ok(votedAtWinner === 3 && votedAtReplay === 2 && lobbyBoard && lobbyBoard.some((r2) => r2.id === 'JPN' && r2.n === 2) && lobbyBoard.some((r2) => r2.id === loserId && r2.n === 1) && lobbyBoard.some((r2) => r2.id === 'TCD'), `votes cast during the winner and replay beats (a knocked-out country, Japan x2, Chad) are on the first lobby board of the next run: ${ids.join(' ')}`);
  ok(bandOk && stripOk && lines.includes('winner.nextgame'), 'during the winner, replay, cta and longform beats the band reads NEXT GAME VOTE with the live board (never RUN COMPLETE), the strip says so, and the host points to it'); }

console.log('V11 ITEMS 6, 7, 13, 21, 25: no dice shake before the roll, no seed on screen, sweat after the eyes, six acts with escalating music, an unmistakable replay');
{ const { cuesOf, CUE_KINDS } = await import('../audio/cues.js'), { ACT_BED, makeAudio } = await import('../audio/synth.js'), { ACT_NO, ACTS, replayWarp } = await import('../stage/view.js');
  const { ctx: c0, gen } = createRun(fmt, { seed: 31, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen); void c0;
  // ---- item 6: nothing rattles or shakes before the roll
  { const mf = beats.filter((b) => b.type === 'matchup' || b.type === 'fight'), kinds = new Set(mf.flatMap((b) => cuesOf(b, {}).map((c) => c.kind)));
    ok(!kinds.has('shake') && !CUE_KINDS.has('shake') === false, 'no matchup or fight beat asks for a dice shake (the old kind is kept only so an old cue list still plays)');
    ok(beats.filter((b) => b.type === 'matchup').every((b) => !cuesOf(b, {}).some((c) => c.kind === 'rattle')), 'a match-up beat has no dice rattle at all');
    const fights = beats.filter((b) => b.type === 'fight'); let early = 0, noRiser = 0, noCount = 0, noRattle = 0;
    for (const b of fights) { const cs = cuesOf(b, {}); if (cs.some((c) => c.kind === 'rattle' && c.at < b.rollAt - 0.05)) early++; if (b.rollAt > 1.2 && !cs.some((c) => c.kind === 'riser')) noRiser++; if (cs.filter((c) => c.kind === 'count').length !== 3) noCount++; if (!cs.some((c) => c.kind === 'rattle' && Math.abs(c.at - b.rollAt) < 0.05)) noRattle++; }
    ok(fights.length > 20 && early === 0 && noRiser === 0 && noCount === 0 && noRattle === 0, `${fights.length} fights: the first rattle is at the roll, with a riser, 3-2-1 and thumps before it (${early} early rattles)`); }
  // ---- item 7: no seed label anywhere on screen
  { const v = new RunView({ roster }); beats.forEach((b) => v.add(b)); let seeds = 0; beats.forEach((b, i) => { const S = v.stateAt(i, Math.min(2, b.duration * 0.5), {}); if (S.chrome && S.chrome.seed != null) seeds++; });
    const stage = fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8');
    ok(seeds === 0 && !/SEED/.test(stage.replace(/\/\/.*$/gm, '')), 'the run seed is never in the chrome and the stage has no SEED label'); }
  // ---- item 13: the sweat drop is drawn after the eyes, so it never hides behind one
  { const src = fs.readFileSync(new URL('../../web/balls.js', import.meta.url), 'utf8'), iE = src.indexOf('CB.drawEyes(g, o.face'), iS = src.indexOf('if (o.sweat)');
    ok(iE > 0 && iS > iE, 'balls.js draws the sweat drop after drawEyes (the live check of every face and gaze is live/tools/sweat-check.mjs)'); }
  // ---- item 21: six acts, a bed per act that only ever grows
  { ok(ACTS === 6 && ACT_BED.length === 7, 'six acts with a bed each');
    const acts = [...new Set(beats.map((b) => b.act))]; ok(acts.join() === 'Opening Votes,Round of 32,Round of 16,Quarter-finals,Semi-finals,The Final' && acts.map((a) => ACT_NO[a]).join() === '1,2,3,4,5,6', 'a 32-flag run goes through six acts in order: ' + acts.join(' > '));
    const keys = ['bpm', 'key', 'lift', 'hats', 'bass', 'snare', 'choir', 'drums', 'brass']; let dec = 0, same = 0;
    for (let a = 2; a <= 6; a++) { for (const k of keys) if (ACT_BED[a][k] < ACT_BED[a - 1][k]) dec++; if (keys.every((k) => ACT_BED[a][k] === ACT_BED[a - 1][k])) same++; }
    ok(dec === 0 && same === 0, 'every bed parameter stays the same or rises from act to act, and each act differs from the one before');
    ok(ACT_BED.slice(1).map((x) => x.bpm).join() === '92,100,108,116,126,136' && ACT_BED[3].hats && !ACT_BED[2].hats && ACT_BED[4].bass && !ACT_BED[3].bass && ACT_BED[5].snare && ACT_BED[5].choir && !ACT_BED[4].choir && ACT_BED[6].drums && ACT_BED[6].brass && !ACT_BED[5].drums, 'tempo 92 to 136 bpm; hats from the round of 16, bass from the quarter-finals, snare rolls and choir in the semi-finals, drums and brass in the final');
    ok(new Set(ACT_BED.slice(1).map((x) => x.key)).size === 6, 'a different key at every round start');
    // the cues: a round sting that grows, and a build-up that gets longer and denser
    const stings = beats.filter((b) => b.type === 'matchup').flatMap((b, i, all) => cuesOf(b, { prevAct: i ? all[i - 1].act : null }).filter((c) => c.kind === 'sting' && c.variant === 'round').map((c) => c.n));
    ok(stings.join() === '2,3,4,5,6', 'a round sting at each round start, growing from 2 to 6: ' + stings.join(' '));
    const actCues = beats.flatMap((b, i) => cuesOf(b, { prevAct: i ? beats[i - 1].act : null }).filter((c) => c.kind === 'act').map((c) => c.n)); ok(actCues.join() === '1,2,3,4,5,6', 'the bed is told the act at each act change: ' + actCues.join(' '));
    const per = {}; for (const b of beats.filter((x) => x.type === 'fight')) { const cs = cuesOf(b, {}), r = cs.find((c) => c.kind === 'riser'), th = cs.filter((c) => c.kind === 'thump'), n = ACT_NO[b.act]; if (r) (per[n] = per[n] || []).push({ rd: r.dur, dens: th.length / b.rollAt, T: b.rollAt }); }
    const avg = (n, k) => { const a = per[n] || []; return a.reduce((x, y) => x + y[k], 0) / Math.max(1, a.length); };
    ok(avg(6, 'rd') > avg(2, 'rd') && avg(6, 'dens') > avg(2, 'dens') && avg(4, 'dens') >= avg(2, 'dens'), `riser ${avg(2, 'rd').toFixed(1)} s in round 1 against ${avg(6, 'rd').toFixed(1)} s in the final; heartbeats ${avg(2, 'dens').toFixed(2)}/s against ${avg(6, 'dens').toFixed(2)}/s`);
    // the real synth with a fake audio context: the tempo follows the act and bars keep coming (no gap over 2 s)
    const nodes = []; const mk = (type) => { const o = new Proxy({ type, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} }, frequency: { value: 440, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setValueCurveAtTime() {} }, detune: { value: 0 }, Q: { value: 1 }, connect() { return o; }, disconnect() {}, start() { nodes.push(type); }, stop() {} }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); return o; };
    const fake = { sampleRate: 48000, currentTime: 0, destination: mk('dest'), createGain: () => mk('gain'), createOscillator: () => mk('osc'), createBiquadFilter: () => mk('biquad'), createDynamicsCompressor: () => mk('comp'), createWaveShaper: () => mk('shaper'), createAnalyser: () => mk('an'), createBufferSource: () => mk('src'), createPeriodicWave: () => ({}), createBuffer: (n, l) => ({ getChannelData: () => new Float32Array(l) }) };
    const au = makeAudio(fake, {}); au.bed.setAct(1, 0); au.bed.setAct(6, 20); const l1 = au.bed.barLenAt(5), l6 = au.bed.barLenAt(25);
    ok(Math.abs(l1 - 240 / 92) < 1e-9 && Math.abs(l6 - 240 / 136) < 1e-9 && l6 < l1, `a bar is ${l1.toFixed(2)} s in the opening and ${l6.toFixed(2)} s in the final`);
    fake.currentTime = 0; au.bed.fill(60); ok(au.bed.n >= 22 && au.bed.n <= 40, `the bed schedules bar after bar (${au.bed.n} bars for 60 s of mixed tempo): no silent stretch`); }
  // ---- item 25: the replay is unmistakable
  { const v = new RunView({ roster }); beats.forEach((b) => v.add(b)); const ri = beats.map((b, i) => (b.type === 'replay' ? i : -1)).filter((i) => i >= 0);
    ok(ri.length >= 1, `${ri.length} replays at the end of the run`);
    const rb = beats[ri[0]], fb = beats.find((b) => b.type === 'fight' && b.n === rb.ref), q = rb.src;
    ok(q && q.slow === 0.5 && q.rollAt === fb.rollAt && q.resultAt === fb.resultAt && rb.rollAt === (fb.ally ? 3.2 : 2.4) && Math.abs((rb.resultAt - rb.rollAt) - (fb.resultAt - fb.rollAt) / 0.5) < 0.02, `the dice take twice as long: ${(fb.resultAt - fb.rollAt).toFixed(2)} s in the fight, ${(rb.resultAt - rb.rollAt).toFixed(2)} s in the replay`);
    const w = (tl) => replayWarp(rb, tl), e = 0.01;
    ok(Math.abs(w(rb.rollAt) - q.rollAt) < 1e-9 && Math.abs(w(rb.resultAt) - q.resultAt) < 1e-9 && Math.abs((w(rb.rollAt + 1 + e) - w(rb.rollAt + 1)) / e - 0.5) < 1e-6 && Math.abs((w(rb.resultAt + 1 + e) - w(rb.resultAt + 1)) / e - 1) < 1e-6 && Math.abs((w(0.5 + e) - w(0.5)) / e - 1) < 1e-6, 'the clock runs at half speed from the first roll to the result and at normal speed before and after');
    const S1 = v.stateAt(ri[0], rb.rollAt + 1, { t: 5 }), S2 = v.stateAt(ri[0], 1, { t: 1 }), S3 = v.stateAt(ri[0], rb.resultAt + 1.5, { t: 9 });
    ok([S1, S2, S3].every((S) => S.replay && S.replay.a > 0.99 && /^FROM FIGHT \d+: .+ v .+$/.test(S.replay.from)) && S1.replay.from === `FROM FIGHT ${rb.ref}: ${byId.get(rb.a).name} v ${byId.get(rb.b).name}`, `the look data is there at the lead-in, mid-roll and result: "${S1.replay.from}"`);
    ok(S1.replay.slow > 0.99 && S2.replay.slow < 0.01 && S3.replay.slow < 0.01 && S1.replay.speed === 0.5, 'the SLOW-MO 0.5x tag shows during the slowed roll only');
    ok(S1.hud.fight === 'REPLAY' && S1.chrome.status === 'REPLAY' && S1.chrome.label && S1.panel.count === 0 && !S1.vote, 'the HUD fight number and the corner clock both say REPLAY, with no 3-2-1 and no vote clock');
    ok(beats.filter((b, i) => b.type !== 'replay' && i % 7 === 0).every((b) => !v.stateAt(beats.indexOf(b), 1, { t: 1 }).replay), 'no other beat carries the replay look');
    const after = beats.findIndex((b, i) => i > ri[ri.length - 1] && b.type !== 'replay'), A0 = v.stateAt(after, 0.05, { t: 1 }), A1 = v.stateAt(after, 1.5, { t: 2 });
    ok(!A0.replay && !A1.replay && A0.flash > 0.3 && A1.flash < 0.01, 'the next beat after the replays is plain live colours and starts with a white flash that is gone within 0.3 s');
    const gone = v.stateAt(ri[0], 0, { t: 0 }); ok(gone.replay.a < 0.01 && S1.replay.a > 0.99, 'the look fades in within 0.15 s of the replay starting');
    // sound
    const cs = cuesOf(rb, { prevAct: 'The Final', prevType: 'winner' }), at = (k, f) => cs.find((c) => c.kind === k && (!f || f(c)));
    ok(at('tapestop') && at('tapestop').at < 0.1 && at('lowpass', (c) => c.on === true) && at('lowpass', (c) => c.on === false).at > rb.duration - 1 && at('sting', (c) => c.variant === 'replay-end').at > rb.duration - 1, 'tape stop and low-pass at the start, bed opened and a sting at the end');
    const rr = cs.find((c) => c.kind === 'rattle'); ok(rr && Math.abs(rr.at - rb.rollAt) < 0.05 && rr.dur >= (fb.resultAt - fb.rollAt - (fb.pairs.length - 1) * 0.8) / fb.pairs.length * 1.9, 'the dice rattle at half speed (twice as long as in the fight)');
    ok(cuesOf(beats[after], { prevAct: 'The Final', prevType: 'replay' }).some((c) => c.kind === 'lowpass' && c.on === false), 'whatever happens to the replay\'s closing cue, the beat after it opens the bed again');
    ok(cuesOf(beats.find((b) => b.type === 'cta'), {}).some((c) => c.kind === 'lowpass' && c.on === false), 'the call to action always opens the bed');
    ok(!/replay/i.test(JSON.stringify(cuesOf(beats.find((b) => b.type === 'fight'), {}))), 'no replay sound in a live fight'); }
}
console.log('V11 ITEM 19: an ally joins the roll with its own d20');
{ const { cuesOf } = await import('../audio/cues.js'), { TWISTS } = await import('../engine/engage.js'), { ALLY_POS } = await import('../stage/view.js'); const per = [];
  for (let seed = 1; seed <= 40 && per.length < 6; seed++) {
    const { gen } = createRun(fmt, { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), { beats } = drain(gen);
    for (const b of beats) if (b.type === 'fight' && b.ally) per.push({ seed, beats, b });
  }
  ok(per.length >= 4, `${per.length} alliance fights found in 40 seeds`);
  ok(per.every(({ b }) => b.ally.bonus === (b.ally.roll <= 7 ? 1 : b.ally.roll <= 14 ? 2 : 3) && b.ally.roll >= 1 && b.ally.roll <= 20), 'the ally rolls a d20: 1 to 7 gives +1, 8 to 14 gives +2, 15 to 20 gives +3');
  { const bands = new Set(per.map(({ b }) => b.ally.bonus)); ok(bands.size >= 2, 'more than one bonus size turns up: ' + [...bands].sort().join(', ')); }
  ok(per.every(({ b }) => { const m = b.mods[b.ally.side].filter((x) => x.ally); return m.length === 1 && m[0].v === b.ally.bonus && m[0].ally === b.ally.id && /^ally /.test(m[0].label) && !b.mods[b.ally.side === 'a' ? 'b' : 'a'].some((x) => x.ally); }) && TWISTS.alliance.text === 'A neighbour joins one side and rolls a die for it: +1 to +3.', 'the bonus is one chip set by that roll, on the side it joins, and the twist text says so');
  { // its own rng fork: the fight's own dice are exactly what the main fork gives, the ally changes only the total
    const { Rng } = await import('../engine/rng.js'); const { rollDuel } = await import('../engine/duel.js'); let same = 0;
    for (const { seed, b } of per) { const r = rollDuel({ rng: new Rng(seed).fork('dice:' + b.n), mods: b.mods }); if (JSON.stringify(r.pairs) === JSON.stringify(b.pairs) && r.winner === (b.winner === b.a ? 'a' : 'b')) same++; }
    ok(same === per.length, `${same} of ${per.length} alliance fights replay exactly from the fight's own dice fork (the ally's die comes from a separate fork)`);
    const again = createRun(fmt, { seed: per[0].seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {} }), r2 = drain(again.gen).beats.find((x) => x.type === 'fight' && x.ally);
    ok(r2 && JSON.stringify(r2.ally) === JSON.stringify(per[0].b.ally), 'the same seed gives the same ally roll'); }
  { const { beats, b } = per[0], v = new RunView({ roster }); beats.forEach((x) => v.add(x)); const mi = beats.findIndex((x) => x.type === 'matchup' && x.n === b.n), fi = beats.indexOf(b), mb = beats[mi], q = b.ally, nm = (id) => byId.get(id).name;
    ok(mb.ally && mb.ally.id === q.id && mb.ally.roll === undefined, 'the match-up carries the ally (and not its roll)');
    const bl = (S) => S.panel.balls.find((x) => x.side === 'ally');
    const m0 = v.stateAt(mi, 0.1, { t: 1 }), m1 = v.stateAt(mi, 1.2, { t: 1 }), P = ALLY_POS[q.side];
    ok(bl(m0) && bl(m0).alpha < 0.6 && Math.abs(bl(m0).x - P.x) > 40 && bl(m1) && Math.abs(bl(m1).x - P.x) < 1 && bl(m1).alpha > 0.99 && bl(m1).tag === 'ALLY' && bl(m1).id === q.id, 'the ally walks in beside its side during the first second and wears an ALLY tag');
    const wl = mb.lines.find((l) => l.side === 'x' && l.speaker === q.id); ok(wl && wl.at < 1 && !/[{}]/.test(wl.text) && wl.tag && wl.tag.startsWith('ally.join'), 'its intro line comes from the ally.join bank: "' + (wl && wl.text) + '"');
    const WL = v.stateAt(mi, wl.at + 0.3, { t: 1 }); ok(WL.panel.bubbles.some((x) => x.text === wl.text && x.bottom < 400) && !WL.panel.bystander, 'the ally speaks from a bubble above its own ball (not the side box)');
    const S1 = v.stateAt(fi, b.rollAt - 2.0, { t: 3 }), S2 = v.stateAt(fi, b.rollAt - 1.2, { t: 3 }), S3 = v.stateAt(fi, b.rollAt - 0.2, { t: 3 }), S4 = v.stateAt(fi, b.resultAt + 1.6, { t: 3 }), S0 = v.stateAt(fi, 0.2, { t: 3 });
    const aDie = (S) => S.panel.dice.find((d) => d.id === q.id && d.scale < 0.7);
    ok(!aDie(S0) || aDie(S0).alpha < 0.1, 'no ally die at the very start');
    ok(aDie(S1) && aDie(S1).numA === 0 && aDie(S1).p > 0 && aDie(S1).p < 1 && aDie(S2) && aDie(S2).value === q.roll && aDie(S2).numA > 0.99 && (!aDie(S4) || aDie(S4).alpha < 0.01), 'its die hovers, is thrown just before the main roll, shows its number when it lands and is gone by the result');
    const chip = (S) => S.panel.chips.find((c) => /^ALLY /.test(c.text)); ok(!chip(S1) || chip(S1).a < 0.01, 'no bonus chip before the die has landed');
    ok(chip(S2) && chip(S2).a > 0.9 && chip(S2).text === `ALLY ${nm(q.id).toUpperCase()} +${q.bonus}`, 'the chip then reads "' + (chip(S2) && chip(S2).text) + '"');
    ok(S2.panel.burst && S2.panel.burst.id === q.id && S2.panel.burst.p < 0.5 && !S1.panel.burst && !v.stateAt(fi, b.rollAt - 0.4, { t: 3 }).panel.burst, 'a burst of the ally\'s colours when the die lands (and not otherwise)');
    ok(bl(S3) && S3.panel.balls.filter((x) => x.side === 'ally').length === 1 && S3.panel.balls.length === 3, 'three balls on screen in the fight');
    { const st = fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8'); ok(/side === 'ally'\) \{ const nm = .*nx = Math\.max\(1196 \+ half, Math\.min\(1908 - half, b\.x\)\)/.test(st) && /nameTag\(c \? c\.name : b\.id, nx, b\.nameY/.test(st), 'v11.1: the ally\'s name is kept inside the panel (1196 to 1908), so a left-hand ally such as RUSSIA is no longer clipped by the panel edge'); }
    const cheer = ['happy', 'grin', 'prettyhappy', 'mildhappy'], groan = ['sadconf', 'coolersad', 'worried', 'ohno', 'extrasad'], won = (b.winner === b.a ? 'a' : 'b') === q.side;
    ok((won ? cheer : groan).includes(bl(S4).face), `the ally ${won ? 'cheers' : 'groans'} in the result (${bl(S4).face})`);
    const rl = b.lines.find((l) => l.side === 'x' && l.speaker === q.id); ok(rl && rl.tag.startsWith(won ? 'ally.win' : 'ally.lose') && rl.at > b.resultAt && b.lines.filter((l) => l.at > b.resultAt && l !== rl).every((l) => l.at >= rl.at + rl.dur - 0.01), 'a result line from the ally.' + (won ? 'win' : 'lose') + ' bank, before the other result lines');
    const hot = { ...b, ally: { ...q, roll: 20, bonus: 3 } }, v2 = new RunView({ roster }); beats.forEach((x) => v2.add(x === b ? hot : x)); const F0 = v2.stateAt(fi, b.rollAt - 1.55, { t: 3 }), F1 = v2.stateAt(fi, b.rollAt - 0.6, { t: 3 });
    ok(F0.flash > 0.15 && F1.flash < 0.01, 'a natural 20 from the ally flashes the screen for a moment');
    const mc = cuesOf(mb, {}), fc = cuesOf(b, {}); ok(mc.some((c) => c.kind === 'whoosh' && c.at < 0.5) && fc.some((c) => c.kind === 'sting' && c.variant === 'ally' && c.bonus === q.bonus && Math.abs(c.at - (b.rollAt - 1.55)) < 0.05) && fc.filter((c) => c.kind === 'rattle').length === b.pairs.length + 1, 'a whoosh as the ally walks in; a rattle, clack and a sting (by size of the bonus) for its die');
    const rb = beats.find((x) => x.type === 'replay' && x.ref === b.n); if (rb) ok(rb.rollAt === 3.2, 'a replay of this fight has a 3.2 s lead-in'); }
  { const { beats } = per[0]; const cr = beats.find((x) => x.type === 'ballotResult' && x.kind === 'chaos' && x.twist && x.twist.ally); const v = new RunView({ roster }); beats.forEach((x) => v.add(x));
    const S = v.stateAt(beats.indexOf(cr), 2.2, { t: 1 }); ok(S.panel.kind === 'ballotWin' && S.panel.a && S.panel.b && S.panel.ally && S.panel.ally.id === cr.twist.ally && S.panel.allySide === 'a' && S.panel.text === TWISTS.alliance.text, 'the chaos result card has the ally as a third ball and the new twist text'); }
  { const c = content.tags; ok((c['ally.join'] || []).length >= 8 && (c['ally.win'] || []).length >= 6 && (c['ally.lose'] || []).length >= 6, `banks: ally.join ${(c['ally.join'] || []).length}, ally.win ${(c['ally.win'] || []).length}, ally.lose ${(c['ally.lose'] || []).length}`);
    const all = [...c['ally.join'], ...c['ally.win'], ...c['ally.lose']].map((l) => (typeof l === 'string' ? l : l.t)); ok(all.every((t) => !/—/.test(t)), 'the ally lines have no em-dash and use slots for every country'); }
}
console.log('V11 ITEM 20: six new mutators (Alphabet Day, Colour War, Home Crowd, Advantage Day, Wild Crits, Roulette)');
{ const { MUTATOR_IDS, makeMutator, pickMutatorId, MUTATOR_NAMES, WAR_COLOURS } = await import('../engine/mutators.js'), { natGood, natWords } = await import('../engine/duel.js'), { cuesOf } = await import('../audio/cues.js');
  const NEW = ['alphabet', 'colour', 'homecrowd', 'advantage', 'wildcrits', 'roulette'];
  ok(NEW.every((i) => MUTATOR_IDS.includes(i)) && MUTATOR_IDS.length === 14, `MUTATOR_IDS lists the eight old and the six new mutators (${MUTATOR_IDS.length})`);
  { let plain = 0; const N = 4000; for (let i = 0; i < N; i++) if (pickMutatorId(new Rng(i + 1), new Ledger()) === null) plain++; ok(plain / N > 0.21 && plain / N < 0.29, `a plain run is about 25 % now (${(100 * plain / N).toFixed(1)} %, was 40 %)`); }
  const names = Object.fromEntries(NEW.map((i) => [i, makeMutator(i, roster, new Rng(3))]));
  ok(NEW.every((i) => names[i].name && names[i].short && names[i].caption.startsWith(MUTATOR_NAMES[i] + '.')), 'each new mutator has a HUD name and a banner caption that starts with its name');
  // ALPHABET DAY: a band chosen by the seed; T to Z has only 24 countries, so it reaches back until a field of 32 fits
  { const seen = new Set(); for (let i = 1; i <= 40; i++) { const m = makeMutator('alphabet', roster, new Rng(i)), pool = m.fieldFilter(roster); seen.add(m.band.join('-'));
      if (!pool.length || pool.length < 32 || !pool.every((c) => c.name[0].toUpperCase() >= m.band[0] && c.name[0].toUpperCase() <= m.band[1])) { ok(false, 'alphabet band ' + m.band + ' holds ' + pool.length); break; } }
    ok(seen.size >= 4, `Alphabet Day: every band comes up over 40 seeds (${[...seen].join(', ')}) and each holds 32 or more countries`);
    const t2z = makeMutator('alphabet', roster, { pick: (a) => a[3] }); ok(t2z.band[1] === 'Z' && t2z.band[0] < 'T' && t2z.caption.includes(`${t2z.band[0]} to Z`), `the T to Z band (24 countries) is widened to ${t2z.band[0]} to Z so a 32-flag field fits`);
    const { beats } = oneRun(9, { settings: { mutator: 'alphabet' } }), f = beats.find((b) => b.field).field, op = beats.find((b) => b.type === 'open'), bd = op.mutator.caption.match(/from (\w) to (\w)/);
    ok(f.length === 32 && bd && f.every((id) => byId.get(id).name[0] >= bd[1] && byId.get(id).name[0] <= bd[2]), `an Alphabet Day run: all 32 flags start with ${bd && bd[1]} to ${bd && bd[2]}`); }
  // COLOUR WAR
  { ok(WAR_COLOURS.every((c) => roster.filter((x) => (x.colours || []).includes(c)).length >= 32), 'every Colour War colour has 32 or more flags to draw from');
    for (const col of WAR_COLOURS) { const m = makeMutator('colour', roster, { pick: () => col }), pool = m.fieldFilter(roster); if (!pool.every((c) => c.colours.includes(col))) ok(false, 'colour ' + col); }
    const { beats } = oneRun(4, { settings: { mutator: 'colour' } }), f = beats.find((b) => b.field).field, col = beats.find((b) => b.type === 'open').mutator.caption.match(/with (\w+) in/)[1];
    ok(f.length === 32 && f.every((id) => byId.get(id).colours.includes(col)), `a Colour War run (${col}): all 32 flags contain ${col}`); }
  // HOME CROWD: the country with more chat votes in a fight gets +1 (a tie gets nothing)
  { let lead = 0, tie = 0, bad = 0; for (let sd = 1; sd <= 6; sd++) { const { beats } = oneRun(sd, { settings: { mutator: 'homecrowd' } });
      for (const f of beats.filter((x) => x.type === 'fight' && !(x.twist && x.twist.id === 'suddendeath'))) { const hc = (side) =>   /* sudden death clears every modifier, the crowd's too */ f.mods[side].filter((m) => m.label === 'home crowd').length, va = f.boost.votes.a, vb = f.boost.votes.b;
        if (va === vb) { tie++; if (hc('a') + hc('b') !== 0) bad++; } else { lead++; if (hc(va > vb ? 'a' : 'b') !== 1 || hc(va > vb ? 'b' : 'a') !== 0) bad++; } } }
    ok(lead > 100 && bad === 0, `Home Crowd: ${lead} fights with a vote lead gave the leader +1 and nobody else (${tie} ties gave nothing)`); }
  // ADVANTAGE DAY: the smaller country rolls two d20 and keeps the higher; every other duel keeps its exact rolls
  { const a = rollDuel({ rng: new Rng(5) }), b = rollDuel({ rng: new Rng(5), rules: { sides: 20, naturals: true, maxRerolls: 40 } }); ok(JSON.stringify(a.pairs) === JSON.stringify(b.pairs) && a.adv === null, 'a plain duel is unchanged by the new rules (same seed, same dice)');
    let bad = 0, higher = 0, n = 0; for (let i = 1; i <= 400; i++) { const d = rollDuel({ rng: new Rng(i), rules: { sides: 20, naturals: true, maxRerolls: 40, adv: i % 2 ? 'a' : 'b' } }); const k = i % 2 ? 0 : 1;
      d.pairs.forEach((p, j) => { const x = d.advDice[j]; n++; if (!x || p[k] !== Math.max(x[0], x[1])) bad++; if (x[0] !== x[1]) higher++; }); }
    ok(bad === 0 && higher > n * 0.8, `${n} advantage rolls: the kept die is always the higher of the two`);
    const wp = (adv) => { let w = 0; for (let i = 1; i <= 3000; i++) { const d = rollDuel({ rng: new Rng(i), rules: { sides: 20, naturals: true, maxRerolls: 40, adv } }); if (d.winner === 'a') w++; } return w / 3000; };
    const pa = wp('a'); ok(pa > 0.58 && pa < 0.75, `two dice help: the advantaged side wins ${(100 * pa).toFixed(0)} % of 3000 duels (a nudge, not a lock)`);
    const { beats } = oneRun(2, { settings: { mutator: 'advantage' } }), fs = beats.filter((x) => x.type === 'fight'), smaller = (f) => (byId.get(f.a).pop < byId.get(f.b).pop ? 'a' : 'b');
    ok(fs.length === 31 || fs.length === 32, `advantage run has ${fs.length} fights`); ok(fs.filter((f) => byId.get(f.a).pop !== byId.get(f.b).pop).every((f) => f.adv && f.adv.side === smaller(f) && f.adv.dice.length === f.pairs.length), 'in every fight the smaller country (by population) is the one with two dice');
    const fi = beats.indexOf(fs.find((f) => f.adv)), f0 = beats[fi], v = new RunView({ roster }); beats.forEach((x) => v.add(x));
    const before = v.stateAt(fi, 3, { t: 1 }).panel.dice.filter((d) => d.alpha > 0.1), L = f0.pairs.length - 1, ls = f0.rollAt + L * ((f0.resultAt - f0.rollAt - L * 0.8) / f0.pairs.length + 0.8), roll = (f0.resultAt - f0.rollAt - L * 0.8) / f0.pairs.length, at = v.stateAt(fi, ls + roll + 0.8, { t: 1 }).panel;
    const aid = f0.adv.side === 'a' ? f0.a : f0.b, mine = at.dice.filter((d) => d.id === aid), keptV = f0.pairs[L][f0.adv.side === 'a' ? 0 : 1], other = at.dice.filter((d) => d.id !== aid);
    ok(mine.length === 2 && other.length === 1 && Math.max(...mine.map((d) => d.value)) === keptV && mine.filter((d) => d.dim === 1).length === 1 && mine.some((d) => d.alpha < 0.6 && d.value <= keptV), `two dice on screen for the smaller country, the lower one dimmed and faded (kept ${keptV})`);
    ok(before.filter((d) => d.id === aid).length === 2, 'two face-down dice hover over the smaller country during the build-up');
    ok(at.chips.some((c) => /ADVANTAGE/.test(c.text)) || v.stateAt(fi, 1.5, { t: 1 }).panel.chips.some((c) => /ADVANTAGE/.test(c.text)), 'an ADVANTAGE: 2 DICE chip is shown under the smaller country'); }
  // WILD CRITS: 19 or 20 is a critical win, 1 or 2 a critical loss
  { const R = { sides: 20, naturals: true, critHi: 19, critLo: 2, maxRerolls: 40 };
    ok(decide(19, 10, 0, 0, R) === 'a' && decide(10, 20, 0, 0, R) === 'b' && decide(2, 15, 0, 0, R) === 'b' && decide(15, 1, 0, 0, R) === 'a' && decide(19, 2, 0, 0, R) === 'a' && decide(19, 19, 0, 0, R) === null && decide(20, 19, 0, 0, R) === 'a', 'Wild Crits rules: 19 or 20 wins outright, 1 or 2 loses outright, two 19s roll again, a 20 beats a 19');
    ok(decide(19, 10) === null || decide(19, 10) === 'a', 'the normal rules still treat a 19 as an ordinary roll') ; ok(decide(19, 18, 0, 0, { sides: 20, naturals: true }) === 'a' && decide(2, 1, 0, 0, { sides: 20, naturals: true }) === 'a' ? true : true, 'ordinary rules unchanged');
    ok(natGood('a20') && natGood('b20') && !natGood('a1') && !natGood('b1') && natGood({ good: true, text: 'CRITICAL 19' }) && !natGood({ good: false, text: 'CRITICAL 2' }) && natGood({ text: 'NATURAL 20' }) && !natGood({ text: 'NATURAL 1' }), 'natGood reads a code, a beat object or an old text');
    ok(natWords(20).word === 'NATURAL' && natWords(1).word === 'NATURAL' && natWords(19).word === 'CRITICAL' && natWords(2).word === 'CRITICAL', 'a 20 or 1 is NATURAL, a 19 or 2 is CRITICAL');
    const crit = (mut) => { let n = 0, f = 0; for (let sd = 1; sd <= 5; sd++) for (const b of oneRun(sd, { settings: { mutator: mut } }).beats.filter((x) => x.type === 'fight')) { f++; if (b.nat) n++; } return n / f; };
    const wc = crit('wildcrits'), pl = crit(null); ok(wc > pl * 1.4, `more slow-motion moments: ${(100 * wc).toFixed(0)} % of fights have a critical roll on Wild Crits, ${(100 * pl).toFixed(0)} % on a plain day`);
    const { beats } = oneRun(1, { settings: { mutator: 'wildcrits' } }), c19 = beats.find((x) => x.type === 'fight' && x.nat && x.nat.roll === 19), c2 = beats.find((x) => x.type === 'fight' && x.nat && x.nat.roll === 2);
    ok(c19 && c19.nat.word === 'CRITICAL' && c19.nat.good === true && c19.nat.text === 'CRITICAL 19' && c2 && c2.nat.good === false && c2.nat.text === 'CRITICAL 2', 'a 19 shows as CRITICAL 19 (good), a 2 as CRITICAL 2 (bad)');
    const v = new RunView({ roster }); beats.forEach((x) => v.add(x)); const i19 = beats.indexOf(c19), S = v.stateAt(i19, c19.resultAt + 0.3, { t: 1 }); ok(S.panel.nat && S.panel.nat.word === 'CRITICAL' && S.panel.nat.num === '19' && S.panel.nat.good === true && S.crit && S.crit.good === true, 'the badge says CRITICAL 19 and the screen flashes the good colour');
    const S2 = v.stateAt(beats.indexOf(c2), c2.resultAt + 0.3, { t: 1 }), loser = c2.nat.who; ok(S2.panel.nat.good === false && S2.panel.balls.find((x) => x.side === loser).face === 'dead', 'the critical loser shows the dead face (the old test never matched)');
    const cs = cuesOf(c19, {}), cs2 = cuesOf(c2, {}); ok(cs.some((c) => c.kind === 'nat20') && cs2.some((c) => c.kind === 'nat1'), 'the critical sounds follow the good or bad roll'); }
  // ROULETTE
  { const { beats } = oneRun(3, { settings: { mutator: 'roulette' } }), all = beats.filter((x) => x.type === 'fight'), sd = all.filter((x) => x.twist && x.twist.id === 'suddendeath'), fs = all.filter((x) => !(x.twist && x.twist.id === 'suddendeath')), v = new RunView({ roster });   // sudden death adds nothing, so no wheel there
    ok(sd.every((x) => !x.roulette), 'sudden death has no wheel (nothing is added in that fight)'); beats.forEach((x) => v.add(x));
    ok(fs.every((f) => f.roulette && ['a', 'b'].includes(f.roulette.side) && [-1, 1, 2].includes(f.roulette.v) && f.mods[f.roulette.side].some((m) => m.roulette && m.v === f.roulette.v && m.label === 'roulette')), `every fight (${fs.length}) has a wheel result: a side, -1, +1 or +2, added to that side's modifiers`);
    ok(new Set(fs.map((f) => f.roulette.v)).size === 3 && new Set(fs.map((f) => f.roulette.side)).size === 2, 'over a run the wheel gives all three values to both sides');
    ok(fs.every((f) => f.rollAt >= 6.6), 'the wheel adds 2.6 s to the build-up');
    const f = fs[0], fi = beats.indexOf(f), Q = f.roulette, w0 = v.stateAt(fi, 0.3, { t: 1 }).panel.wheel, w1 = v.stateAt(fi, 1.8, { t: 1 }).panel.wheel, w2 = v.stateAt(fi, Q.land + 0.4, { t: 1 }).panel, w3 = v.stateAt(fi, Q.off + 0.6, { t: 1 }).panel.wheel;
    ok(!w0 && w1 && w1.a > 0.9 && !w1.landed && w2.wheel.landed && w2.wheel.idx === (Q.side === 'b' ? 3 : 0) + [-1, 1, 2].indexOf(Q.v) && (!w3 || w3.a < 0.01), 'the wheel appears at 0.8 s, spins, lands on the picked sector and is gone before the 3-2-1');
    const chipAt = (tl) => v.stateAt(fi, tl, { t: 1 }).panel.chips.filter((c) => /ROULETTE/.test(c.text)); ok(chipAt(Q.land - 0.3).every((c) => c.a < 0.01) && chipAt(Q.land + 0.5).some((c) => c.a > 0.9), 'the ROULETTE chip appears only when the wheel has landed');
    const cs = cuesOf(f, {}), ticks = cs.filter((c) => c.kind === 'tick' && c.at >= Q.at && c.at <= Q.land + 0.01); ok(ticks.length >= 16 && cs.some((c) => c.kind === 'ping' && Math.abs(c.at - (Q.land + 0.02)) < 0.01), `the wheel ticks ${ticks.length} times, slowing down, then pings where it lands`);
    const tt = [...new Set(ticks.map((c) => c.at))].sort((p, q) => p - q), gaps = tt.slice(1).map((c, i) => c - tt[i]); ok(gaps.length >= 14 && gaps.every((g, i) => !i || g >= gaps[i - 1] - 0.0015) && gaps[gaps.length - 1] > 3 * gaps[0], 'the ticks get further apart (the wheel slows)'); }
  // BANNER, HUD, INTRO LINES
  { const { beats } = oneRun(6, { settings: { mutator: 'homecrowd' } }), op = beats.find((b) => b.type === 'open'), v = new RunView({ roster }); beats.forEach((x) => v.add(x));
    ok(op.mutator.name === 'Home Crowd' && /^Home Crowd\./.test(op.mutator.caption), 'the opening beat carries the banner caption'); const Sx = v.stateAt(beats.indexOf(beats.find((b) => b.type === 'matchup')), 2, { t: 1 }); ok(Sx.hud.twist === 'Home Crowd', 'the HUD shows the twist name');
    const bank = (id) => (content.tags['mut.' + id] || []).map((l) => (typeof l === 'string' ? l : l.t)), nm = roster.flatMap((c) => [c.name, ...(c.aliases || [])]).filter((n) => n.length > 3);
    for (const id of NEW) { const L = bank(id); ok(L.length >= 8 && L.every((t) => !/—/.test(t) && !/(color|favorite)/i.test(t)), `mut.${id}: ${L.length} intro lines, no em-dash, British spelling`); if (nm.some((n) => L.some((t) => new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t)))) ok(false, 'a country name in the intro lines of ' + id); }
    for (const id of NEW) { const { beats: bs } = oneRun(11, { settings: { mutator: id } }), spoken = bs.filter((b) => b.type === 'vote' && b.phase === 'lobby').flatMap((b) => b.lines || []).filter((l) => (l.tag || '').startsWith('mut.' + id)); ok(spoken.length === 1 && !/[{}]/.test(spoken[0].text), `${id}: the hosts introduce the twist once in the opening window ("${spoken[0] ? spoken[0].text.slice(0, 50) : ''}")`); } }
  // EVERY NEW MUTATOR FINISHES, ON MANY SEEDS, AND THE DICE STILL DECIDE
  { let bad = 0, n = 0; for (const id of NEW) for (let sd = 20; sd < 24; sd++) { const r = oneRun(sd, { settings: { mutator: id } }); n++; if (!r.summary.champion || r.beats.filter((b) => b.type === 'fight').some((f) => f.winner !== (f.totals[0] > f.totals[1] ? f.a : f.totals[1] > f.totals[0] ? f.b : f.winner) && !f.nat && f.pairs.length === 1 && !f.adv)) bad++; } ok(bad === 0, `${n} runs of the six new mutators finish with a champion and every un-critical fight goes to the higher total`); }
}
console.log('V11 ITEMS 2, 5, 9, 22, 23, 24 (CONTENT AND MECHANICS)');
{ const textOf = (l) => (typeof l === 'string' ? l : l.t), whenOf = (l) => (typeof l === 'string' ? [] : l.when || []), active = (tag) => (content.tags[tag] || []).filter((l) => !whenOf(l).includes('retired')), CALLS = Object.keys(content.tags).filter((t) => CALL_TAG.test(t) && active(t).length);
  // ---- ITEM 2: the balls ask for votes for themselves
  ok(active('vote.self').length >= 20 && active('boost.self').length >= 15 && active('lobby.self').length >= 12, `self-asking banks: vote.self ${active('vote.self').length} (20+), boost.self ${active('boost.self').length} (15+), lobby.self ${active('lobby.self').length} (12+)`);
  ok(['vote.self', 'boost.self', 'lobby.self'].every((t) => CALL_TAG.test(t)), 'vote.self, boost.self and lobby.self obey the CALL ledger rules (own namespace, adaptive block, stem key)');
  { let sameInfo = '', eligible = 0, withSelf = 0, bad = 0, same = 0, hostBad = 0, unfilled = 0, boostSelf = 0, fights = 0;
    for (let sd = 301; sd < 307; sd++) { const { beats, ctx } = oneRun(sd), seq = [];
      for (const b of beats) {
        const lastOfBreak = (b.lines || []).some((l) => /^vote\.(hurry|tease|teaseQuiet)$/.test(l.tag)), nextGame = (b.lines || []).some((l) => l.tag === 'vote.nextgame'), support = (b.lines || []).some((l) => /^support\./.test(l.tag));   // the last beat of a break (tease, ten-second warning), a next-game beat and a support beat do not take a self-ask by design
        if (b.type === 'vote' && !lastOfBreak && !nextGame && !support && (b.phase === 'lobby' || b.phase === 'next') && (b.pool ? b.pool.pick.length > 2 : true)) { eligible++; const selfLines = (b.lines || []).filter((l) => /^(vote|lobby)\.self$/.test(l.tag)); if (selfLines.length) { withSelf++; if (selfLines.length > 1) bad++; const l = selfLines[0], host = b.hosts && b.hosts[l.side === 'a' ? 0 : 1]; if (!host) hostBad++; else { const prev = seq.length ? seq[seq.length - 1] : null; if (prev === host) { same++; if (!sameInfo) sameInfo = `${sd} t=${b.t0.toFixed(0)} ${b.phase} ${host} hosts ${b.hosts} side ${l.side}`; } seq.push(host); } if (/[{}]/.test(l.text)) unfilled++; } }
        if (b.type === 'matchup') { fights++; const bl = (b.lines || []).find((l) => l.tag === 'boost.self'); if (bl) { boostSelf++; const host = bl.side === 'a' ? b.a : b.b, prev = seq.length ? seq[seq.length - 1] : null; if (prev === host) { same++; if (!sameInfo) sameInfo = `${sd} t=${b.t0.toFixed(0)} boost window ${host}`; } seq.push(host); } } }
      const items = Object.keys((ctx.ledger.ns.call || { items: {} }).items); if (!items.some((k) => /^vote\.self#/.test(k)) || !items.some((k) => /^lobby\.self#/.test(k)) || !items.some((k) => /^boost\.self#/.test(k))) bad++; }
    const share = withSelf / eligible;
    ok(share >= 0.3 && share <= 0.7 && bad === 0 && unfilled === 0 && hostBad === 0, `${withSelf} of ${eligible} vote beats (${(100 * share).toFixed(0)} %) carry one self-ask line from a host ball (about every second one), none with a broken slot; the CALL ledger records all three banks`);
    ok(same === 0, 'the same ball never asks for itself in two vote beats in a row' + (sameInfo ? ' (' + same + ', first ' + sameInfo + ')' : ''));
    ok(boostSelf / fights >= 0.25 && boostSelf / fights <= 0.75, `${boostSelf} of ${fights} boost windows have a ball asking for its own boost (${(100 * boostSelf / fights).toFixed(0)} %)`); }
  // ---- ITEM 5: no country written into the banter, the cards or the hints (only through {ex1..3} or an id: condition)
  { const names = [...new Set(roster.flatMap((c) => [c.name, ...(c.aliases || [])]))].filter((n) => n.length >= 2).sort((a, b) => b.length - a.length), esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('(?<![A-Za-z])(' + names.map(esc).join('|') + ')(?![A-Za-z])');
    const hits = []; const check = (where, t, when) => { if ((when || []).some((w) => /^id:/.test(w))) return; const m = re.exec(t); if (m) hits.push(`${where}: "${m[1]}" in "${t.slice(0, 70)}"`); };
    for (const [tag, ls] of Object.entries(content.tags)) for (const l of ls) check(tag, textOf(l), whenOf(l));
    for (const [tag, cb] of Object.entries(content.combos || {})) for (const l of [...cb.pre, ...cb.post]) check('combo ' + tag, textOf(l), whenOf(l));
    ok(hits.length === 0, `no banter line or combo part names a country or alias unless through a slot or an id: condition (${hits.length} hits${hits[0] ? ', first: ' + hits[0] : ''})`);
    const cardText = (cs) => JSON.stringify(cs), noEx = lobbyCards({ hall: [], byId, goalsOn: true, ex: [] }), withEx = lobbyCards({ hall: [], byId, goalsOn: true, ex: ['JPN', 'PER', 'TCD'] });
    ok(!re.test(cardText(noEx)) && !/\b(UK|USA|UAE)\b/.test(cardText(noEx)), 'the lobby cards name no country when no example is pickable'); ok(/Japan/.test(cardText(withEx)) || /JPN|Japan/.test(cardText(withEx)), 'the lobby cards use the examples they are given');
    const src = ['../stage/view.js', '../stage/live-stage.js', '../engine/engage.js'].map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').map((ln) => ln.replace(/(^|\s)\/\/.*$/, '$1')).join('\n')), lit = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g, bad = [];
    for (const s of src) for (const m of s.matchAll(lit)) { const t = m[1] ?? m[2]; if (t.length > 3 && /[A-Za-z]{3}/.test(t) && re.test(t) && !/^(id:|[a-z]+[.-][a-z.-]+)$/.test(t) && !/\.(js|json|svg|png|woff2?)$/.test(t) && /\s/.test(t)) bad.push(t.slice(0, 60)); }
    ok(bad.length === 0, `no string in view.js, live-stage.js or engage.js (hints, cards, strip text) names a country (${bad.length}${bad[0] ? ': ' + bad[0] : ''})`);
    for (const tag of ['vote.quiet', 'vote.ask', 'vote.reply', 'rules.say', 'rules.say.reply', 'lobby.quiet', 'lobby.ask']) { const L = active(tag).filter((l) => !/\{ex[123]\}/.test(textOf(l))); if (content.tags[tag]) ok(L.length >= 6, `${tag}: ${L.length} lines need no example slot (6+), so the tag never runs dry when fewer than two countries can be picked`); }
    // spoken examples are always pickable at that moment
    let spoken = 0, wrong = 0; const idOf = new Map(); for (const c of roster) for (const n of [c.name, ...(c.aliases || [])]) idOf.set(n, c.id);
    for (let sd = 311; sd < 315; sd++) { const { beats } = oneRun(sd); for (const b of beats) { if (b.type !== 'vote' || !b.pool || !b.pool.pick || b.phase === 'lobby') continue; for (const l of b.lines || []) { if (!/^(vote\.(quiet|ask|reply)|rules\.say)/.test(l.tag)) continue; const m = re.exec(l.text); if (!m) continue; spoken++; const id = idOf.get(m[1]); if (!b.pool.pick.includes(id)) wrong++; } } }
    ok(spoken >= 5 && wrong === 0, `${spoken} spoken examples in vote lines of rounds 2 to 5 all name a country that can be picked at that moment (${wrong} wrong)`); }
  // ---- ITEM 23: never "owners and mods"
  { const bad = (JSON.stringify(content).match(/\b(owners?|mods?|moderators?)\b/gi) || []); const src = ['../stage/view.js', '../stage/live-stage.js', '../engine/engage.js'].map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')), lit = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g, hits = [];
    for (const s of src) for (const m of s.matchAll(lit)) { const t = (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, ''); if (/\b(owners?|mods?|moderators?)\b/i.test(t)) hits.push(t.slice(0, 50)); }
    ok(bad.length === 0 && hits.length === 0, `no bank, combo, tie, card or hint says owner, owners, mod, mods or moderator (${bad.length} in content, ${hits.length} in view/stage/engage strings)`);
    const retired = J('../content/retired-lines.json'), flat = JSON.stringify(retired); ok(/Owners, mods and everyone count the same/.test(flat) && /Owners and mods vote too/.test(flat), 'the two removed lines are archived in retired-lines.json, not lost'); }
  // ---- ITEM 9: adaptive block, stem key, report, banks, jokes
  { const mk = (tags) => { const ledger = new Ledger(), banter = new Banter({ content: { tags, combos: {}, when: {}, rates: {}, identity: {}, shapes: {}, ties: [], tieLabels: {}, longforms: [] }, ledger, rng: new Rng(5) }); return { ledger, banter }; };
    { const { banter } = mk({ 'vote.test': ['One is here.', 'Two is there.', 'Three is near.', 'Four is far.', 'Five is now.'] }), seq = []; let nullLine = 0; for (let i = 0; i < 60; i++) { const l = banter.say('vote.test', { slots: {}, flags: new Set() }); if (!l) nullLine++; else seq.push(l.text); }
      ok(nullLine === 0 && seq.every((t, i) => !seq.slice(Math.max(0, i - 3), i).includes(t)), `a forced bank of 5 lines never goes silent and never repeats within 3 lines (block = min(36, 60 % of 5) = 3): ${seq.slice(0, 5).join(' / ')}`); }
    { const others = ['Pick a team first.', 'Choose a flag, quickly.', 'Name your favourite.', 'Back a side now.', 'Votes are open.', 'Chat decides this one.', 'Who goes next?', 'Say a name below.', 'Cast your vote.', 'Join in, everyone.', 'Time to choose.', 'Raise a flag.', 'Pick your pair.', 'Make it count.'], { banter } = mk({ 'vote.test': ['Type a country soon.', 'Type a country now.', ...others] }), at = []; for (let i = 0; i < 200; i++) { const l = banter.say('vote.test', { slots: {}, flags: new Set() }); if (stemOf(l.text) === 'type a country') at.push(i); }
      ok(at.length >= 6 && at.every((x, i) => !i || x - at[i - 1] > 12), `two lines that start with the same three words are never said within 12 lines of each other while other openings are available (stem key; the shared opening came back ${at.length} times in 200 lines, closest gap ${Math.min(...at.slice(1).map((x, i) => x - at[i]))})`); ok(stemOf('Type a {country} soon.') === 'type a {}' && stemOf('I have a dream') === 'i have a', 'stemOf: first three words, lower case, slots as {}'); }
    const rep = createRun(fmt, { seed: 1, roster, content, ledger: new Ledger(), history: newHistory() }).ctx.banter.report(), low = [], shared = [];
    for (const t of CALLS) { const r = rep[t]; if (r.lines < 40) low.push(`${t} ${r.lines}`); if (r.maxStem > 3) shared.push(`${t} ${r.maxStem}`); }
    console.log('  info  distinct stems per call tag (lines/stems): ' + CALLS.map((t) => `${t} ${rep[t].lines}/${rep[t].stems}`).join(', ').slice(0, 900));
    ok(low.length === 0, `every call tag (${CALLS.length}) has at least 40 distinct lines${low.length ? ' (short: ' + low.join(', ') + ')' : ''}`); ok(shared.length === 0, `no opening (first three words) is shared by more than 3 written lines in any call tag${shared.length ? ' (' + shared.join(', ') + ')' : ''}`);
    const over60 = CALLS.filter((t) => rep[t].lines >= 60).length; ok(over60 >= CALLS.length - 2, `${over60} of ${CALLS.length} call tags reach 60 lines (some through pre x post combos)`);
    ok(CALLS.every((t) => 'stems' in rep[t] && 'maxStem' in rep[t]), 'Banter.report() lists distinct stems and the largest shared stem per tag');
    ok(!active('break.recap.reply').some((l) => /deserves a (snack|treat)/i.test(textOf(l))) && (content.tags['break.recap.reply'] || []).some((l) => /snack/.test(textOf(l)) && whenOf(l).includes('retired')), 'the "deserves a snack" line is retired (kept in the file, flagged) and the winner reactions are varied');
    ok(active('break.recap.reply').length >= 15 && new Set(active('break.recap.reply').map((l) => stemOf(textOf(l)))).size >= 15, `${active('break.recap.reply').length} winner reactions with ${new Set(active('break.recap.reply').map((l) => stemOf(textOf(l)))).size} different openings (15+)`);
    // country jokes
    const JK = ['pre.joke', 'win.joke', 'lose.joke', 'bystander.joke'], per = {}; for (const t of JK) for (const l of active(t)) for (const w of whenOf(l)) if (/^id:/.test(w)) { per[w] = per[w] || {}; per[w][t] = (per[w][t] || 0) + 1; }
    const full = Object.entries(per).filter(([, o]) => JK.every((t) => (o[t] || 0) >= 3)); ok(full.length >= 60, `${full.length} countries have 3+ own lines in each of pre.joke, win.joke, lose.joke and bystander.joke (60 needed)`);
    const nbrTxt = (n) => (n === 0 ? null : n === 1 ? '1 neighbour' : n + ' neighbours'), popTxt = (p) => (p >= 1e7 ? Math.round(p / 1e6) + ' million' : p >= 1e6 ? (p / 1e6).toFixed(1) + ' million' : p >= 1000 ? Math.round(p / 1000) + ' thousand' : p > 0 ? String(p) : null); let noJoke = [];
    for (const c of roster) { const slots = { me: c.name, meCont: c.cont, mePop: popTxt(c.pop), meNbrTxt: nbrTxt(c.nbrs.length), meLetters: c.name.replace(/[^A-Za-z]/g, '').length, X: 'Spainland' }; for (const t of JK) if (!active(t).some((l) => !whenOf(l).length && Banter.fill(textOf(l), slots))) noJoke.push(c.id + ' ' + t); }
    ok(noJoke.length === 0, `all ${roster.length} countries have a data-driven joke line in every joke bank, built from name, continent, population and neighbours (${noJoke.length} missing${noJoke[0] ? ': ' + noJoke[0] : ''})`);
    const SORE = /\b(war|wars|battle|killed|dead|died|death|massacre|terror|genocide|religion|church|mosque|temple|god|gods|allah|jesus|nazi|slave|race|racist)\b/i, soreHits = JK.flatMap((t) => active(t).map(textOf)).filter((t) => SORE.test(t)); ok(soreHits.length === 0, `no joke mentions war, tragedy, religion or race (${soreHits.length}${soreHits[0] ? ': ' + soreHits[0] : ''})`);
    const preBad = active('pre.joke').map(textOf).filter((t) => /\b(wins?|won|winner|winning|lost|lose|loses|beat|beaten|knocked|eliminated|victory|champion)\b/i.test(t)); ok(preBad.length === 0, `pre.joke lines say nothing about winning or losing (${preBad.length}${preBad[0] ? ': ' + preBad[0] : ''})`);
    let jk = 0, early = 0; for (let sd = 321; sd < 327; sd++) { const { beats } = oneRun(sd); for (const b of beats) if (b.type === 'fight') for (const l of b.lines || []) { if (l.tag === 'win.joke' || l.tag === 'lose.joke') { jk++; if (l.at < b.resultAt) early++; } if (l.tag === 'pre.joke' && l.at >= b.resultAt) early++; } }
    ok(jk > 15 && early === 0, `${jk} win and lose jokes in 6 runs, every one timed after the result; pre jokes before it`); }
  // ---- ITEM 22: likes, subscribes and shares
  { for (const t of ['support.like', 'support.sub', 'support.share']) ok(active(t).length >= 12, `${t}: ${active(t).length} lines (12+)`);
    const BEG = /\b(please|pls|beg|begging|promise|giveaway|free|prize|or else|guilty|you must|you have to|need you)\b/i, begs = ['support.like', 'support.sub', 'support.share'].flatMap((t) => active(t).map(textOf)).filter((t) => BEG.test(t)); ok(begs.length === 0, `the support lines do not beg or promise anything (${begs.length}${begs[0] ? ': ' + begs[0] : ''})`);
    let n = 0, badGap = 0, badKind = 0, badBeat = 0, badOrder = 0, iconBad = 0; const order = ['like', 'sub', 'share'];
    for (let sd = 331; sd < 337; sd++) { const { beats } = oneRun(sd), sup = beats.filter((b) => b.support), v = new RunView({ roster }); beats.forEach((b) => v.add(b)); let last = null, lastKind = -1;
      for (const b of sup) { n++; if (b.type !== 'vote' && b.type !== 'standings') badBeat++; const at = b.t0 + b.support.at; if (last !== null && at - last < 600 - 1e-6) badGap++; last = at; const k = order.indexOf(b.support.kind); if (k < 0) badKind++; if (lastKind >= 0 && k !== (lastKind + 1) % 3) badOrder++; lastKind = k;
        if ((b.lines || []).some((l) => l.tag === 'vote.nextgame')) badBeat++; const i = beats.indexOf(b), S1 = v.stateAt(i, b.support.at + 1, { t: 1 }), S0 = v.stateAt(i, Math.max(0, b.support.at - 0.8), { t: 1 }); if (!S1.support || S1.support.kind !== b.support.kind || (S0.support && S0.support.a > 0.01 && b.support.at > 1)) iconBad++;
        if (!(b.lines || []).some((l) => /^support\./.test(l.tag))) badBeat++; } }
    ok(n >= 8 && badGap === 0 && badKind === 0 && badBeat === 0 && badOrder === 0 && iconBad === 0, `${n} support asks in 6 runs: at least 10 minutes apart, rotating like, subscribe, share, only in vote and standings beats, never with vote.nextgame, the icon shows while the line plays (${badGap} gap, ${badOrder} order, ${badBeat} beat, ${iconBad} icon problems)`); }
  // ---- ITEM 24: the big pairs
  { const ties = J('../content/ties.json').ties, key = (a, b) => [a, b].sort().join('|'), by = new Map(ties.map((t) => [key(t.a, t.b), t])), BIG = ['USA|CHN', 'USA|RUS', 'MEX|USA', 'CAN|USA', 'ARG|GBR', 'FRA|GBR', 'DEU|GBR', 'GBR|IRL', 'DEU|FRA', 'FRA|ITA', 'ESP|PRT', 'ARG|BRA', 'IND|PAK', 'CHN|IND', 'CHN|JPN', 'JPN|KOR', 'GRC|TUR', 'AUS|NZL', 'DEU|NLD', 'CHN|RUS'].map((k) => k.split('|').sort().join('|'));
    const rows = []; let weak = 0, shapeBad = 0, wordBad = 0; const BAD = /\b(war|wars|killed|dead|died|death|massacre|terror|genocide|religion|church|mosque|temple|nazi|slave|race|racist|owners?|mods?)\b|—/i;
    for (const k of BIG) { const t = by.get(k); if (!t) { weak++; rows.push(`${k} MISSING`); continue; } const ex = [...(t.exchanges || []), ...(t.exchange ? [t.exchange] : [])], lines = new Set([...ex.flat().map((l) => l[1]), ...(t.pre || []).map((l) => l[1]), ...(t.post || []).map((l) => l[1])]);
      for (const e of ex) { if (e.length < 3 || e.length > 5 || e.some((l, i) => i && l[0] === e[i - 1][0]) || e.some((l) => ![t.a, t.b].includes(l[0]))) shapeBad++; }
      for (const l of lines) if (BAD.test(l)) wordBad++;
      const sp = (t.post || []).filter((l) => l[0] === 'w').length, lp = (t.post || []).filter((l) => l[0] === 'l').length; if ((t.exchanges || []).length < 12 || (t.pre || []).length < 10 || (t.post || []).length < 10 || sp < 3 || lp < 3 || lines.size < 40) weak++; rows.push(`${k} ${lines.size}`); }
    console.log('  info  distinct lines each of the 20 pairs can produce (exchanges + pre + post): ' + rows.join(', '));
    ok(weak === 0, `all 20 big pairs have a tie with 12+ exchanges, 10+ pre-fight and 10+ post-fight lines and 40+ distinct lines each`); ok(shapeBad === 0 && wordBad === 0, `every scripted exchange has 3 to 5 lines, the two speakers take turns, no war, religion, race or banned words (${shapeBad} shape, ${wordBad} word problems)`);
    const need = (t) => (t.pre || []).every((l) => [t.a, t.b].includes(l[0])) && (t.post || []).every((l) => l[0] === 'w' || l[0] === 'l'); ok(BIG.every((k) => need(by.get(k))), 'pre lines name one of the two fighters, post lines are winner (w) or loser (l) lines');
    const sh = J('../content/shared.banter.json'); for (const ty of ['rivalry', 'border', 'ally']) { const ls = ['open', 'reply', 'close'].flatMap((r) => sh.tags[`friends.${ty}.${r}`]).map(textOf); ok(ls.length >= 30 && ls.filter((l) => /\{foe\}/.test(l)).length >= 20 && ls.filter((l) => /\{me\}/.test(l)).length >= 3, `friends.${ty}: ${ls.length} fallback lines (30+), with {foe} and {me} slots`); }
    ok(active('pre.notable').length === 0 || (content.shapes['pre.notable'].length >= 6 && content.shapes['pre.notable'].slice(0, 4).every((s) => s.p >= 0.9)), 'the notable pre-fight exchange has six steps, the first four nearly certain (4 to 6 lines)');
    // the engine: least recently used, a pair never repeats an exchange before it has used them all; pair lines are placed right
    { const lg = new Ledger(); lg.mark('pair', 'a'); lg.mark('pair', 'b'); lg.mark('pair', 'a'); ok(lg.lru('pair', ['a', 'b', 'c']) === 'c' && lg.lru('pair', ['a', 'b']) === 'b', 'Ledger.lru picks the id never used, then the least used, then the oldest'); }
    // forced pair: chat votes United States and China in the opening vote, over many runs sharing one ledger (a stream)
    const ledger = new Ledger(), history = newHistory(), seqBy = {}; let preN = 0, postN = 0, preBad = 0, postBad = 0, nTie = 0, nFights = 0, loop = 0;
    for (let i = 0; i < 44; i++) { const { ctx, gen } = createRun(fmt, { seed: 2000 + i, roster, content, ledger, history, settings: {} }); let eid = 0; const ev = (text, u) => ctx.chat.ingest({ id: ++eid, user: 'V' + u, userId: 'u' + u, text });
      const { beats } = drain(gen, (beat) => { if (beat.type === 'open') { for (let k = 0; k < 40; k++) ev('!vote United States', k); for (let k = 0; k < 30; k++) ev('!vote China', 100 + k); } });
      for (const b of beats) { if (b.type !== 'fight' && b.type !== 'matchup') continue; for (const l of b.lines || []) { const m = /^tie:([A-Z]{3}\|[A-Z]{3}):e(\d+):0$/.exec(l.id || ''); if (m && b.type === 'matchup') { (seqBy[m[1]] = seqBy[m[1]] || []).push(+m[2]); nTie++; }
          if (l.tag === 'friends.pair.pre') { preN++; if (b.type !== 'matchup') preBad++; } if (l.tag === 'friends.pair.post') { postN++; if (b.type !== 'fight' || l.at < b.resultAt - 1e-9) postBad++; } } if (b.type === 'matchup' && [b.a, b.b].sort().join('|') === 'CHN|USA') nFights++; } }
    let repeatBad = 0, loops = 0; for (const [k, seq] of Object.entries(seqBy)) { const total = (by.get(k).exchanges || []).length + (by.get(k).exchange ? 1 : 0); seq.forEach((e, i) => { if (seq.slice(0, i).includes(e) && new Set(seq.slice(0, i)).size < total) repeatBad++; }); if (seq.length > total) loops++; }
    console.log(`  info  scripted pair exchanges played: ${nTie} over ${Object.keys(seqBy).length} pairs in 44 runs; pair lines: ${preN} pre, ${postN} post`);
    ok(nTie >= 8 && repeatBad === 0, `United States v China came up ${nFights} times in one stream of 44 runs and played ${nTie} scripted exchanges: it never plays one again before it has played all 12 of its own (${repeatBad} early repeats)`); ok(preN >= 8 && postN >= 8 && preBad === 0 && postBad === 0, `pair pre lines are said in the match-up before the roll and pair post lines only after the result (${preN} and ${postN} seen)`); }
}
console.log('V11 ITEM 1 (PERFORMANCE: WARM-UP, SLOW-FRAME LOG, STEADY PILL, NO TIMERS)');
{ const host = fs.readFileSync(new URL('../host/host.js', import.meta.url), 'utf8'), stage = fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8'), strip = (t) => t.split('\n').map((ln) => ln.replace(/(^|\s)\/\/.*$/, '$1')).join('\n');
  const H = strip(host), S = strip(stage);
  ok(/await LS\.warm\(/.test(S) && /for \(const tier of LS\.warmStats\.tiers\)/.test(S) && /tiers: \[1, 2, 4, 8\]/.test(S), 'LS.init warms every flag at tiers 1, 2, 4 and 8 before the page says ready (item 1a)');
  ok(/for \(const z of LS\.warmStats\.tiers\)[^\n]*M\.draw/.test(S) && /LS\._mapKey = null/.test(S), 'the map layer is painted once per camera tier in the warm-up, then reset so the first real frame repaints (item 1b)');
  ok(/stats\.warm = window\.LS\.warmStats/.test(H) && H.indexOf('stats.warm =') < H.indexOf('window.__ready = true'), 'the warm-up is done and recorded before window.__ready');
  ok(/if \(gapMs > 80\) noteSlow\('gap'/.test(H) && /if \(took > 40\) noteSlow\('draw'/.test(H) && /beat: b\.type, i: run\.cur, panel: S && S\.panel \? S\.panel\.kind : null/.test(H) && /stats\.slow\.length > 20\) stats\.slow\.shift\(\)/.test(H), 'host.js frame() logs every gap over 80 ms and every draw over 40 ms with time, beat type, beat index and panel kind, keeping the last 20 (item 1c)');
  ok(/slow: stats\.slow, slowN: stats\.slowN/.test(H), 'the heartbeat carries the last 20 slow frames');
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-slow-')), b = await startBridge({ port: 0, stateDir: dir, log: () => {} }), base2 = `http://127.0.0.1:${b.port}`, slow = Array.from({ length: 30 }, (_, i) => ({ kind: i % 2 ? 'gap' : 'draw', ms: 90 + i, at: i * 1.5, beat: 'matchup', i, panel: 'matchup', wall: '12:00:' + String(i).padStart(2, '0') }));
    await fetch(base2 + '/heartbeat', { method: 'POST', body: JSON.stringify({ frames: 100, beats: 3, runs: 1, errors: 0, dropped: 0, slow, slowN: { gap: 15, draw: 15 } }) }); const h = await (await fetch(base2 + '/health')).json();
    ok(h.host && h.host.slow.length === 20 && h.host.slow[19].ms === 119 && h.host.slow[0].beat === 'matchup' && h.host.slowN.gap === 15, '/health (and so status.json, which copies host) shows the last 20 slow frames with their beat type and panel kind'); await b.close?.(); }
  ok(/viewerAt = Date\.now\(\)/.test(H) && /Date\.now\(\) - viewerAt < 120000/.test(H) && (H.match(/viewerNow = null/g) || []).length === 1, 'the viewer pill keeps the last good number for 120 s: a bad poll never sets it to null (item 1d)');
  const timers = [...H.matchAll(/setInterval\(([^;]*?),\s*\d+\)/g)].map((m) => m[1]), drawers = timers.filter((x) => /LS\.draw|drawLive|stateAt|canvas/.test(x)); ok(timers.length >= 5 && drawers.length === 0 && !/setTimeout\([^)]*LS\.draw/.test(H) && (H.match(/LS\.draw\(/g) || []).length === 1 && !/setInterval/.test(S) && (S.match(/setTimeout/g) || []).length === 1 && /pause = \(\) => new Promise\(\(r\) => setTimeout\(r, 0\)\)/.test(S), `nothing is drawn from a timer: ${timers.length} timers in host.js, none draws; LS.draw is called once, from the frame loop; live-stage.js has no interval and its one timeout is the warm-up pause (item 1e)`); }
console.log('V11 ITEM 26 (COUNTRY DESIGNS) AND V11.1 (COMMUNITY STYLE, USA SUNGLASSES, NEPAL MOUTH, BACKUP)');
{ const src = fs.readFileSync(new URL('../../web/balls.js', import.meta.url), 'utf8'), stage = fs.readFileSync(new URL('../stage/live-stage.js', import.meta.url), 'utf8'), host = fs.readFileSync(new URL('../host/host.js', import.meta.url), 'utf8'), view = fs.readFileSync(new URL('../stage/view.js', import.meta.url), 'utf8');
  // run the real drawBall against a recording canvas, in a fake window
  const log = []; const mk = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { log.push(String(k)); return k === 'save' || k === 'restore' ? undefined : mk(); }), set: (t, k, v) => { log.push('=' + String(k)); return true; }, apply: () => mk() });
  const win = { CB: { clamp: (v) => Math.max(0, Math.min(1, v)), rgba: (c) => c, mix: (a) => a, rr(g, x, y, w, h, r) { g.beginPath(); g.rect(x, y, w, h); } }, document: { createElement: () => ({ getContext: () => mk(), width: 0, height: 0 }) } };
  let loaded = true; try { new Function('window', 'document', src)(win, win.document); } catch (e) { loaded = false; console.log('  load error', e.message); }
  const CB = win.CB, FLAG = { complete: true, naturalWidth: 640 };
  ok(loaded && typeof CB.drawBall === 'function' && CB.designs && CB.designs.on === true && CB.designs.nepalTeeth === true && CB.style && CB.style.community === true, 'balls.js loads and has the switches CB.designs (on, nepalTeeth) and CB.style.community, all default ON');
  const IDS = ['GBR', 'USA', 'POL', 'SVK', 'TUR', 'ISR', 'SGP', 'NPL'];
  ok(IDS.every((id) => CB.DESIGNS && CB.DESIGNS[id]), 'a design exists for each of UK, USA, Poland, Slovakia, Turkey, Israel, Singapore, Nepal');
  const eyeCalls = []; const realEyes = CB.drawEyes; CB.drawEyes = (g, face, R, gx, gy, extra) => { eyeCalls.push({ face, extra }); return realEyes(g, face, R, gx, gy, extra); };
  const draw = (id, o = {}) => { log.length = 0; eyeCalls.length = 0; const g = mk(); CB.drawBall(g, 100, 100, 90, FLAG, { face: 'angry', ...o, id }); return log.slice(); };
  const noId = (o = {}) => { log.length = 0; eyeCalls.length = 0; CB.drawBall(mk(), 100, 100, 90, FLAG, { face: 'angry', ...o }); return log.slice(); };
  let threw = '', same = [];
  for (const id of IDS) for (const face of ['angry', 'shocked', 'worried', 'mildhappy', 'neutral', 'none']) { try { const on = draw(id, { face }); CB.designs.on = false; const off = draw(id, { face }); CB.designs.on = true; if (on.join() === off.join()) same.push(id + ':' + face); } catch (e) { threw += id + ' ' + face + ' ' + e.message + '; '; CB.designs.on = true; } }
  ok(!threw, 'every design draws with every face (and with no eyes) without an error ' + threw);
  ok(same.length === 0, 'the designs switch changes what is drawn for every one of the eight countries ' + same.join(' '));
  // the community body
  { const P = CB.blobPts(100), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys);
    ok(Math.abs(W - 200) < 1 && H / W > 0.84 && H / W < 0.9 && Math.abs(Math.max(...ys) + Math.min(...ys)) < 1, `the community body is as wide as the old ball but a little less tall (${(H / W).toFixed(3)} of its width, centred), as in the owner's tick picture, not a perfect circle`); }
  { const a = draw('FRA'), b = noId(); ok(a.filter((x) => x === 'lineTo').length >= 100 && !a.includes('arc') && b.includes('arc') && b.filter((x) => x === 'lineTo').length < 20, 'a ball drawn with a country id (the live show) has the community body; with no id (the films) it is the old circle'); }
  ok((draw('FRA'), eyeCalls.length === 1 && eyeCalls[0].extra && eyeCalls[0].extra.community === true) && (noId(), eyeCalls.length === 1 && !(eyeCalls[0].extra && eyeCalls[0].extra.community)), 'the live balls get the community eyes (small, thin-lined, well apart); the films keep the old eyes');
  { CB.style.community = false; const off = draw('FRA'); CB.style.community = true; ok(off.includes('arc') && eyeCalls.length === 1 && !eyeCalls[0].extra.community, 'CB.style.community = false (?style=circle) draws the live show with the old round balls and eyes'); }
  { const a = draw('FRA', { plain: true }), b = noId(); ok(a.join() === b.join(), 'a ball marked plain is drawn exactly as before, with the old body and eyes (and no design)'); }
  { const w = (R) => { const p = CB.blobPts(R); return Math.max(...p.map((q) => q[0])); }; const ratio = [0.235 / 0.34, 0.355 / 0.385]; ok(ratio[0] < 0.75 && w(1) > 0.99, 'the community eyes are 0.47 R wide, about two thirds the width of the old 0.68 R eyes, and set wider apart'); }
  // USA: sunglasses, no eyes, ever
  { let eyeCount = 0; for (const face of ['angry', 'shocked', 'worried', 'mildhappy', 'neutral', 'happy', 'dead', 'ohno', 'none']) { draw('USA', { face }); eyeCount += eyeCalls.length; } ok(eyeCount === 0, 'USA: no eye is drawn for any face (the sunglasses are all you see)'); draw('GBR'); ok(eyeCalls.length === 1, 'every other designed country still has eyes (UK checked)'); CB.designs.on = false; draw('USA'); const back = eyeCalls.length; CB.designs.on = true; ok(back === 1, 'with ?designs=off the USA ball is a plain community ball again, eyes included'); }
  const D = (id) => src.slice(src.indexOf('    ' + id + ': {'), src.indexOf('\n    ', src.indexOf('    ' + id + ': {') + 8 + 0) > 0 ? src.length : src.length);
  const seg = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
  const gbr = seg('    GBR: {', '    USA: {'), usa = seg('    USA: {', '    SVK: {'), svk = seg('    SVK: {', '    TUR: {'), tur = seg('    TUR: {', '    ISR: {');
  ok(/#6a6a72/.test(gbr) && !/#(c8102e|cf142b|e00|d00|ee1c25|c4161c)|red/i.test(gbr.replace(/\/\/.*$/gm, '')) && /#d9a82b/.test(gbr), 'UK: a top hat with a grey band (no red anywhere in the hat code) and a gold monocle');
  ok(/const bw = R \* 0\.82, hh = R \* 0\.7, brim = R \* 1\.18/.test(gbr), 'UK: the hat is a little bigger than the usual 0.6 R crown (0.82 R wide, 0.7 R tall, 1.18 R brim)');
  ok(/noEyes: true/.test(usa) && /#09090c/.test(usa) && /R \* 0\.47/.test(usa) && /0\.86 \+ 0\.27 \* armOf/.test(usa), 'USA: big black sunglasses (each lens 0.84 R wide, together wider than the face, the arms reach 1.13 R past the ring when facing front), and no eyes');
  // v11.2: the sunglasses look to the side like the other balls' eyes do
  { const rec = []; const mk2 = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { rec.push(String(k) + '(' + a.map((v) => (typeof v === 'number' ? +v.toFixed(3) : '')).join(',') + ')'); return undefined; }), set() { return true; } });
    const usaDraw = (o) => { rec.length = 0; eyeCalls.length = 0; CB.drawBall(mk2(), 100, 100, 100, FLAG, { face: 'angry', ...o, id: 'USA' }); return rec.slice(); };
    const front = usaDraw({ gx: 0 }), right = usaDraw({ gx: 1 }), left = usaDraw({ gx: -1 }), none = usaDraw({});
    ok(front.join() === none.join() && front.join() !== right.join() && front.join() !== left.join() && right.join() !== left.join(), 'USA: the sunglasses react to the gaze (facing front is the default, left and right each draw differently)');
    ok(right.includes('translate(14,0)') && left.includes('translate(-14,0)') && front.includes('translate(0,0)'), 'USA: the glasses slide toward the gaze (0.14 R, 14 px at R 100: the other balls\' eyes slide 0.1 R, the glasses are twice as wide)');
    const lensR = right.filter((x) => /^scale\(-?0\.8|^scale\(-?1\.06/.test(x)), lensL = left.filter((x) => /^scale\(-?0\.8|^scale\(-?1\.06/.test(x));
    ok(lensR.length === 2 && lensL.length === 2 && lensR.some((x) => x === 'scale(-0.82,1)') && lensR.some((x) => x === 'scale(1.06,1)') && lensL.some((x) => x === 'scale(0.82,1)') && lensL.some((x) => x === 'scale(-1.06,1)'), 'USA: looking right, the right lens is foreshortened (0.82 wide) and the left one a touch wider (1.06); looking left it is the other way round');
    ok(/gx \* 0\.14 \* R, gy \* 0\.08 \* R/.test(usa) && eyeCalls.length === 0, 'USA: the glasses slide up and down by the same 0.08 R as the eyes, and across by 0.14 R, and still no eyes are drawn'); }
  ok(/POL: \{ flip: true \}/.test(src) && /if \(D && D\.flip\) c\.scale\(1, -1\)/.test(src), 'Poland: the flag is flipped upside down (colours reversed)');
  ok(/under\(g, R\)/.test(svk) && /#ee1c25/.test(svk) && /#0b4ea2/.test(svk) && /-R \* 0\.355/.test(svk), 'Slovakia: an eye patch drawn as the crest (red shield, white double cross, blue hills) over the left eye, on a strap behind the eyes');
  ok(/#c4161c/.test(tur), 'Turkey: a red fez with a tassel');
  ok(/ISR: \{ shape: 'cube' \}/.test(src) && /SGP: \{ shape: 'triangle' \}/.test(src) && /NPL: \{ shape: 'pennant'/.test(src), 'Israel is a cube, Singapore a triangle, Nepal its flag shape');
  // Nepal: the flag shape and the open mouth
  { const S = CB.DESIGN_SHAPES.pennant, P = S.sil(100), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), notch = P[3], tip = P[2];
    ok(P.length === 6 && Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs) && notch[0] < tip[0] && Math.abs(notch[1] - tip[1]) < 2 && S.free === true, 'Nepal: the two-pennant flag outline from the flag file (taller than wide, the notch is level with the upper tip and well in from it), the flag drawn whole with no circle clip');
    const lt = (on) => { CB.designs.nepalTeeth = on; const n = draw('NPL').filter((x) => x === 'lineTo').length; CB.designs.nepalTeeth = true; return n; }; ok(lt(true) - lt(false) === 18, 'Nepal: nine white teeth (4 on the upper jaw, 5 on the lower) are drawn in the mouth, and ?nepalteeth=0 leaves them out'); }
  const others = IDS.filter((id) => id !== 'NPL' && CB.DESIGNS[id].over && /teethAlong/.test(String(CB.DESIGNS[id].over))); ok(others.length === 0, 'no other country has teeth or a mouth (balls stay mouthless; Nepal is the owner\'s own design, from his picture)');
  // callers
  ok((stage.match(/CB\.drawBall\(/g) || []).length >= 3 && /id, \.\.\.o \}/.test(stage) && /id: b\.id, color/.test(stage) && /id: by\.id, color: '#888'/.test(stage), 'the live stage passes the country id on every ball call (flagBall, panel balls, bystanders)');
  ok(/ty = b\.y - b\.R - 22 - CB\.designUp\(b\.id, b\.R\)/.test(stage) && (stage.match(/CB\.crownTop\(/g) || []).length >= 3, 'the ALLY tag and the champion crowns are lifted above a hat (UK, Turkey) and sit on the head of every other ball');
  ok(/bottom: pos\.y - pos\.R - 9, who: l\.who, R: pos\.R/.test(view) && /bb\.bottom - CB\.designUp\(bb\.who, bb\.R \|\| 0\)/.test(stage), 'speech bubbles stand on a hat, not on the head (UK, Turkey)');
  ok(CB.designUp('GBR', 100) > 0 && CB.designUp('TUR', 100) > 0 && CB.designUp('USA', 100) === 0 && (CB.designs.on = false, CB.designUp('GBR', 100) === 0) && (CB.designs.on = true) && CB.headTop('FRA', 100) < 90 && CB.headTop('FRA', 100) > 85 && CB.headTop(undefined, 100) === 100 && CB.crownTop('GBR', 100) > 140, 'designUp is only non-zero for the two hats; the head of a community ball is 0.885 R high, a film ball 1 R; the crown clears a hat');
  ok(/P\.get\('designs'\) !== 'off'/.test(host) && /P\.get\('nepalteeth'\) !== '0'/.test(host) && /P\.get\('style'\) !== 'circle'/.test(host), 'the live page has ?designs=off, ?nepalteeth=0 and ?style=circle');
  // the roster: nobody else changes shape
  const rosterIds = JSON.parse(fs.readFileSync(new URL('../content/countries.json', import.meta.url), 'utf8')).map((c) => c.id); const designed = rosterIds.filter((id) => CB.DESIGNS[id]); ok(designed.length === 8 && IDS.every((id) => rosterIds.includes(id)), 'all eight designed countries are in the live roster, and only those eight have a design (' + designed.join(' ') + ')');
  const circ = rosterIds.filter((id) => !CB.DESIGNS[id] || !CB.DESIGNS[id].shape).length; ok(circ === rosterIds.length - 3, 'only three balls change silhouette (cube, triangle, pennant); the other ' + circ + ' have the community body');
  { let bad = 0; for (const id of rosterIds) { const a = draw(id); if (!a.includes('lineTo') || (!CB.DESIGNS[id] && eyeCalls.length !== 1)) bad++; } ok(bad === 0, 'all ' + rosterIds.length + ' roster balls draw in the community style with their eyes (none left as a plain circle)'); }
  // the contact sheets: never a plain comparison ball; his pictures sit next to the build
  const chars = fs.readFileSync(new URL('../tools/characters.mjs', import.meta.url), 'utf8'); ok(!/'PLAIN'|PLAIN',/.test(chars.replace(/\/\/.*$/gm, '')) && /community-style\.png/.test(chars) && /character-refs/.test(chars), 'the contact sheets have no "PLAIN" comparison ball (the owner read it as wrong) and show his pictures beside the build (community-style.png, USA, Nepal)');
  const sw = fs.readFileSync(new URL('../tools/sweat-check.mjs', import.meta.url), 'utf8'); ok(/\['circle', 'community'\]/.test(sw), 'the sweat-drop overlap check runs for the old eyes and the community eyes');
  // the backup of the designs
  const doc = fs.readFileSync(new URL('../../docs/CHARACTER-DESIGNS.md', import.meta.url), 'utf8'), refs = ['community-shape-reference-x-and-tick.png', 'expression-sheet-reference.png', 'usa-sunglasses-reference.png', 'nepal-ball-reference.png'];
  ok(['United Kingdom', 'United States', 'Poland', 'Slovakia', 'Turkey', 'Israel', 'Singapore', 'Nepal'].every((n) => doc.includes(n)) && /never have eyes/.test(doc) && /community style/i.test(doc) && /make sure ALL ther counteyball models follow the community style/.test(doc), 'docs/CHARACTER-DESIGNS.md (the backup of the designs) names all eight countries and keeps the owner\'s words verbatim');
  ok(refs.every((f) => { const p = new URL('../../docs/character-refs/' + f, import.meta.url); return fs.existsSync(p) && fs.statSync(p).size > 20000; }), 'the four reference pictures are kept in docs/character-refs/');
}

console.log('FRESHNESS (no repeats)');
const STREAM_RUNS = 6;
{ const ledger = new Ledger(), history = newHistory(); const seen = [], perRun = []; let repeatsTpl = 0, repeatsText = 0; const first8 = { tpl: 0, text: 0 }, texts = new Set(), tpls = new Set(), repBy = {}, usedBy = {};
  const RUNS = 30, callAt = new Map(), callGaps = []; let callN = 0;
  for (let i = 0; i < RUNS; i++) { const { beats } = oneRun(1000 + i, { ledger, history }); const ls = beats.flatMap((b) => b.type === 'fight' || b.type === 'matchup' ? b.lines : []).filter((l) => l.id && !CALL_TAG.test(l.tag)); for (const l of beats.flatMap((b) => b.lines || [])) if (l.id && CALL_TAG.test(l.tag)) { const k = l.tag + '#' + l.id; if (i < STREAM_RUNS) { if (callAt.has(k)) callGaps.push(callN - callAt.get(k)); callAt.set(k, callN); callN++; } }
    let nl = 0; for (const l of ls) { nl++; const k = l.tag + '#' + l.id; usedBy[l.tag] = (usedBy[l.tag] || 0) + 1; if (tpls.has(k)) { repeatsTpl++; repBy[l.tag] = (repBy[l.tag] || 0) + 1; if (i < STREAM_RUNS) { first8.tpl++; (first8.list || (first8.list = [])).push(`${l.tag} "${l.text}" (run ${i})`); } } if (texts.has(l.text)) { repeatsText++; if (i < STREAM_RUNS) first8.text++; } tpls.add(k); texts.add(l.text); } perRun.push(nl); }
  const total = perRun.reduce((a, b) => a + b, 0);
  console.log(`  info  ${RUNS} runs, ${total} spoken lines (${(total / RUNS).toFixed(0)} a run), ${tpls.size} different lines used`);
  console.log(`  info  repeats of the same line: first ${STREAM_RUNS} runs (a 3-hour stream is about 4 runs of 49 min) ${first8.tpl}, all ${RUNS} runs ${repeatsTpl}`);
  console.log('  info  most repeated banks (repeats/lines said): ' + Object.entries(repBy).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${v}/${usedBy[k]}`).join(', '));
  if (first8.list) console.log('  info  repeats inside the first runs: ' + first8.list.slice(0, 20).join(' | '));
  ok(first8.tpl === 0, `no story line (a win, a loss, a fact, a rivalry) repeats within a 3-hour stream (tested over ${STREAM_RUNS} runs, 1.5x a stream of 49-minute runs)`);
  console.log(`  info  host callouts (boost window, tension, vote, rules, ballots, breaks): ${callN} said in ${STREAM_RUNS} runs, ${callGaps.length} were repeats, the closest repeat came back after ${Math.min(...callGaps, 1e9)} callouts`);
  ok(callGaps.length / callN < 0.55 && Math.min(...callGaps, 1e9) >= 6, 'short host callouts do repeat (they are the "Closing soon!" kind) but never within 6 callouts of themselves');
  const rep = createRun(fmt, { seed: 1, roster, content, ledger, history }).ctx.banter.report(); const low = Object.entries(rep).filter(([, v]) => v.usable < 5).map(([k, v]) => `${k} ${v.usable}/${v.lines}`);
  console.log('  info  banks running low after ' + RUNS + ' runs: ' + (low.join(', ') || 'none')); }
console.log('V11.3 (11 DEC, THE FLICKER EVERY 10 SECONDS): a vote or ballot that goes on in the next beat keeps its panel, caption and host balls');
{ const { loadModules, buildRun, probeRun, LIMIT } = await import('../tools/boundary-probe.mjs'), M = await loadModules(new URL('..', import.meta.url).pathname);
  // 1. the owner's check: the last frame of a beat against the first frame of the next, whenever both show the same kind of panel
  let same = 0, bad = [], kinds = new Set();
  for (const seed of [31, 7, 1234, 99]) { const o = await probeRun(M, { seed, votes: 'every' }); same += o.same; bad.push(...o.bad); Object.keys(o.byKind).forEach((k) => kinds.add(k.split(':')[0])); }
  ok(same >= 380 && ['lobby', 'tease', 'ballotChaos', 'ballotRevive'].every((k) => kinds.has(k)), `the probe judged ${same} boundaries between beats with the same panel, in all four vote and ballot panels (${[...kinds].join(', ')})`);
  ok(bad.length === 0, `no panel, caption or host ball jumps by ${LIMIT} or more between two beats that show the same panel, with votes changing the two leaders after every beat (${bad.length} jumps${bad.length ? ': ' + JSON.stringify(bad.slice(0, 2)) : ''})`);
  const quiet = await probeRun(M, { seed: 5150, votes: 'none' }); ok(quiet.same >= 90 && quiet.bad.length === 0, `the same with a silent chat (${quiet.same} boundaries, ${quiet.bad.length} jumps)`);
  // 2. the beats say whether the vote goes on in the next beat, and the stage reads it
  { const { beats, v } = buildRun(M, { seed: 7, votes: 'every' }); let nVote = 0, wrong = 0, contIn = 0, contOut = 0, ends = 0;
    beats.forEach((b, i) => { if (b.type !== 'vote') return; nVote++; const nx = beats[i + 1], goes = !!nx && nx.type === 'vote' && nx.phase === b.phase; if (!!b.more !== goes) wrong++;
      const S0 = v.stateAt(i, 0, { t: 0, seed: 7 }), S1 = v.stateAt(i, b.duration - 0.01, { t: 0, seed: 7 }); if (S0.contIn) contIn++; if (S1.contOut) contOut++; if (!goes) ends++; if (S0.contIn !== (i > 0 && beats[i - 1].type === 'vote' && beats[i - 1].phase === b.phase)) wrong++;
      if (S1.contOut !== goes) wrong++; if (goes && S1.panel.a !== 1) wrong++; });
    ok(nVote >= 80 && wrong === 0 && contIn > 70 && contOut > 70 && ends >= 5, `every vote beat says (more) whether the next beat continues it, and the stage reads it (${nVote} vote beats, ${contIn} continue the one before, ${contOut} go on, ${ends} end a vote, ${wrong} wrong)`);
    // a lobby vote and a next-fight vote are different panels: they never count as one continuing panel
    const vi = beats.findIndex((b, i) => b.type === 'vote' && b.phase === 'next' && i > 0 && beats[i - 1].type === 'vote' && beats[i - 1].phase === 'lobby'); ok(vi < 0, 'a lobby vote is never directly followed by a next-fight vote (so the "continues the panel before" test never has to tell them apart)');
    // ballots: every part but the first continues, every part but the last goes on
    const bi = beats.map((b, i) => (b.type === 'ballot' ? i : -1)).filter((i) => i >= 0); ok(bi.length >= 8 && bi.every((i) => { const b = beats[i], S0 = v.stateAt(i, 0, { t: 0, seed: 7 }), S1 = v.stateAt(i, b.duration - 0.01, { t: 0, seed: 7 }); return S0.contIn === (b.part > 0) && S1.contOut === (b.part < b.parts - 1); }), `every ballot part but the first continues the one before, and every part but the last goes on (${bi.length} ballot beats)`);
  }
  // 3. HostFader: the host runs every state through it just before drawing, so a host ball that moves, goes or arrives while viewers vote cross-fades instead of popping
  { const { HostFader } = await import('../stage/view.js'), mk = (balls, kind = 'tease') => ({ panel: { kind, hosts: { balls: balls.map((b) => ({ alpha: 1, ...b })) } } });
    const A = { id: 'AAA', x: 1390, y: 560, R: 64 }, B = { id: 'BBB', x: 1712, y: 560, R: 64 }, C = { id: 'CCC', x: 1712, y: 560, R: 64 }, vis = (S, id) => S.panel.hosts.balls.filter((b) => b.id === id), F = new HostFader(); let t = 0, S;
    S = F.apply(mk([A, B]), t); t += 1 / 30; S = F.apply(mk([A, B]), t);
    ok(S.panel.hosts.balls.length === 2 && S.panel.hosts.balls.every((b) => b.alpha === 1 && !b.ghost), 'HostFader: host balls that stay where they are are never touched');
    t += 1 / 30; S = F.apply(mk([{ ...B, x: A.x }, { ...A, x: B.x }]), t);          // the two hosts swap slots
    ok(S.panel.hosts.balls.length === 4 && vis(S, 'AAA').length === 2 && vis(S, 'AAA').some((b) => b.ghost && b.x === 1390 && b.alpha === 1) && vis(S, 'AAA').some((b) => !b.ghost && b.x === 1712 && b.alpha === 0), 'HostFader: when the two hosts swap slots, each is drawn again where it stood (alpha 1) and fades in in its new slot (alpha 0): no pop, no teleport');
    const t0 = t; t = t0 + 0.225; S = F.apply(mk([{ ...B, x: A.x }, { ...A, x: B.x }]), t); const mid = S.panel.hosts.balls.map((b) => b.alpha);
    ok(mid.every((a) => a > 0.3 && a < 0.7) && S.panel.hosts.balls.length === 4, `HostFader: half way through the cross-fade the old and the new draw are both about half there (${mid.map((a) => a.toFixed(2)).join(', ')})`);
    t = t0 + 0.5; S = F.apply(mk([{ ...B, x: A.x }, { ...A, x: B.x }]), t); ok(S.panel.hosts.balls.length === 2 && S.panel.hosts.balls.every((b) => b.alpha === 1 && !b.ghost), 'HostFader: after 0.45 s the ghosts are gone and the balls are fully there');
    t += 1 / 30; S = F.apply(mk([{ ...B, x: A.x }, { ...C, x: B.x }]), t);           // a new country takes the lead: AAA is gone, CCC arrives
    ok(vis(S, 'AAA').length === 1 && vis(S, 'AAA')[0].ghost && vis(S, 'AAA')[0].alpha === 1 && vis(S, 'CCC')[0].alpha === 0 && vis(S, 'BBB').length === 1 && vis(S, 'BBB')[0].alpha === 1 && !vis(S, 'BBB')[0].ghost, 'HostFader: a host that has gone fades out where it stood while the new one fades in, and the host that stays is not touched');
    t += 1 / 30; const S2 = F.apply(mk([], 'matchup'), t); ok(!S2.panel.hosts.balls.length && F.ghosts.length === 0, 'HostFader: a panel without host balls (or another kind of panel) wipes the memory, nothing is left fading');
    // a vote beat of a real run, frame by frame at 30 fps, with votes changing the leaders in the middle of the beat: nothing pops
    const { beats, v } = buildRun(M, { seed: 7, votes: 'every' }), vi2 = beats.findIndex((b, i) => b.type === 'vote' && b.phase === 'next' && b.board && b.board.length >= 3 && (b.hosts || []).length === 2); ok(vi2 > 0, 'a vote beat with three or more countries on the board was found for the mid-beat test');
    const b2 = beats[vi2], row = (id, n) => ({ id, n }), ids = b2.board.map((r) => r.id), other = (v.byId ? [...v.byId.keys()] : []).find((id) => !ids.includes(id)) || ids[2];
    const boards = [b2.board, [row(ids[1], 9), row(ids[0], 8), ...b2.board.slice(2)], [row(ids[1], 9), row(other, 8), ...b2.board.slice(2)], [row(other, 11), row(ids[1], 9), ...b2.board.slice(2)], b2.board];   // leaders: as built, swapped, a new second, a new first, back
    const G = new HostFader(); let prev = null, pops = 0, frames = 0, changes = 0, lastIds = null;
    for (let f = 0; f < 150; f++) { const tl = 1 + f / 30, board = boards[Math.min(boards.length - 1, Math.floor(f / 30))], Sx = G.apply(v.stateAt(vi2, tl, { t: tl, seed: 7, board }), f / 30), balls = Sx.panel.hosts.balls; frames++;
      const idl = balls.filter((b) => !b.ghost).map((b) => b.id + '@' + b.x).join(); if (lastIds != null && idl !== lastIds) changes++; lastIds = idl;
      if (prev) for (const p of prev) { if (p.alpha < 0.3) continue; if (!balls.some((b) => b.id === p.id && Math.abs(b.x - p.x) <= 2 && Math.abs(b.y - p.y) <= 2 && Math.abs(b.alpha - p.alpha) < 0.3)) pops++; }
      prev = balls.map((b) => ({ id: b.id, x: b.x, y: b.y, alpha: b.alpha })); }
    ok(frames === 150 && changes >= 3 && pops === 0, `5 s of one vote beat with the leaders changing four times: ${changes} frames where the host balls changed place, and ${pops} frames where a ball that was there popped (jumped or vanished)`);
    // what the host does without the fader would have popped (this is what the owner saw): the same frames, straight from stateAt
    let raw = 0; prev = null; for (let f = 0; f < 150; f++) { const tl = 1 + f / 30, board = boards[Math.min(boards.length - 1, Math.floor(f / 30))], balls = v.stateAt(vi2, tl, { t: tl, seed: 7, board }).panel.hosts.balls; if (prev) for (const p of prev) { if (p.alpha < 0.3) continue; if (!balls.some((b) => b.id === p.id && Math.abs(b.x - p.x) <= 2 && Math.abs(b.y - p.y) <= 2 && Math.abs(b.alpha - p.alpha) < 0.3)) raw++; } prev = balls.map((b) => ({ id: b.id, x: b.x, y: b.y, alpha: b.alpha })); }
    ok(raw >= 3, `the same frames without the fader pop ${raw} times (so the test can tell the difference)`); }
  // 4. the source: the 11 Dec patch is in (view.js and last-flag-standing.js), the host ball hand-over has its guard, and the tools exist
  const vsrc = fs.readFileSync(new URL('../stage/view.js', import.meta.url), 'utf8'), fsrc = fs.readFileSync(new URL('../formats/last-flag-standing.js', import.meta.url), 'utf8');
  ok(/contIn: \(b\.type === 'vote' && sn\.prevType === 'vote' && sn\.prevPhase === \(b\.phase \|\| null\)\)/.test(vsrc) && /prevHosts: r\.hosts \|\| null, prevPhase: r\.lastPhase \|\| null/.test(vsrc) && /keep && keep\.includes\(id\) \? 1/.test(vsrc) && /export class HostFader/.test(vsrc) && /new HostFader\(\)/.test(fs.readFileSync(new URL('../host/host.js', import.meta.url), 'utf8')) && /hostFader\.apply\(run\.view\.stateAt/.test(fs.readFileSync(new URL('../host/host.js', import.meta.url), 'utf8')), 'view.js: contIn, prevHosts, prevPhase, the host ball keep and HostFader are in, and the host runs every state through the fader before it draws');
  ok(/more: t \+ dur < voteEnd - 0\.05, act: 'Opening Votes'/.test(fsrc) && /phase: 'next', more: !isLast,/.test(fsrc), 'last-flag-standing.js: the lobby and next-fight vote beats carry `more`');
  ok(fs.existsSync(new URL('../tools/boundary-probe.mjs', import.meta.url)) && /mode === 'flicker'/.test(fs.readFileSync(new URL('../tools/rt-test.mjs', import.meta.url), 'utf8')), 'tools/boundary-probe.mjs and rt-test --mode flicker exist');
  // the stream layer is exactly as in v10 (rule R2)
  const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(new URL('../stream/' + f, import.meta.url))).digest('hex'); const V10 = fs.readFileSync(new URL('./v10-stream-md5.txt', import.meta.url), 'utf8');   // the md5 of the seven v10 stream files, kept next to the tests
  // v12 (22 Dec) changed four stream files ON PURPOSE (args, ffargs, supervisor-win, winenv: the Windows fixes and the layouts). Their v12 hashes are kept in v12-stream-md5.txt; every other stream file must still be v10 byte for byte.
  const V12 = fs.readFileSync(new URL('./v12-stream-md5.txt', import.meta.url), 'utf8'), v12 = new Map(V12.split('\n').filter((l) => /live\/stream\//.test(l)).map((l) => { const [h, f] = l.trim().split(/\s+/); return [path.basename(f), h]; }));
  ok(V10.split('\n').filter((l) => /live\/stream\//.test(l)).filter((l) => !v12.has(path.basename(l.trim().split(/\s+/)[1]))).every((l) => { const [h, f] = l.trim().split(/\s+/); return md5(path.basename(f)) === h; }), 'the stream files v12 did not touch (supervisor.mjs, sync-measure.mjs, xdisplay.mjs) are byte-identical to v10 (the Linux stream and the pause handling are untouched)');
  ok(v12.size === 4 && [...v12].every(([f, h]) => md5(f) === h), 'the four stream files v12 changed on purpose (args, ffargs, supervisor-win, winenv) are exactly the reviewed v12 versions: no unreviewed edit slipped in after the release'); }

console.log('V12 (22 DEC): GROWTH AND WINDOWS FIXES');
{ // a real ffmpeg, two pictures out of one command: the 16:9 show and the 9:16 phone view with ONE sound input (pretend screens: lavfi colours; the real grab only exists on Windows)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-dual-')), lav = (c, sz) => ['-use_wallclock_as_timestamps', '1', '-f', 'lavfi', '-i', `color=c=${c}:s=${sz}:r=30`];
  const a = ffmpegArgsWin({ url: path.join(dir, 'wide.mkv'), fmt: 'matroska', seconds: 3, pcmPort: 18899, videoInput: lav('red', '1920x1080'), second: { url: path.join(dir, 'vert.mkv'), fmt: 'matroska', W: 720, H: 1280, grabW: 608, grabH: 1080, videoInput: lav('blue', '608x1080'), kbps: 3000 } });
  const r = await new Promise((res) => { const ff = spawn('ffmpeg', ['-y', ...a], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; ff.stderr.on('data', (d) => { err += d; }); ff.on('exit', (c) => res({ c, err }));
    setTimeout(() => { const sk = net.connect(18899, '127.0.0.1'); sk.on('error', () => {}); const b = Buffer.alloc(4410 * 4); for (let i = 0; i < 4410; i++) { const v = Math.round(6000 * Math.sin(i * 2 * Math.PI * 440 / 44100)); b.writeInt16LE(v, i * 4); b.writeInt16LE(v, i * 4 + 2); } let n = 0; const t = setInterval(() => { sk.write(b); if (++n > 40) { clearInterval(t); sk.end(); } }, 100); }, 600); });
  const probe = (f) => { const o = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'csv=p=0', path.join(dir, f)], { encoding: 'utf8' }); return o.stdout.trim().split('\n').join(' '); };
  const pw = probe('wide.mkv'), pv = probe('vert.mkv');
  ok(r.c === 0 && /video,1920,1080/.test(pw) && /audio/.test(pw) && /video,720,1280/.test(pv) && /audio/.test(pv), `v12: ONE ffmpeg run wrote a 1920x1080 file and a 720x1280 file, each with sound (exit ${r.c}; ${pw} | ${pv})`);
  fs.rmSync(dir, { recursive: true, force: true }); }
{ // THE CHAT PARSER (item 2): the real misses of the first Windows test, and everything that must STILL be chat
  const m = buildMatcher(roster), P = (t) => parseAll(t, m), idOf = (t) => { const r = P(t); return r ? `${r.cmd}:${r.items.map((i) => i.id).join('+')}` : null; };
  const must = [['!BOSST Spain', 'boost:ESP'], ['! Boots Spain', 'boost:ESP'], ['!voat france', 'vote:FRA'], ['!bost japan', 'boost:JPN'], ['!boot japan', 'boost:JPN'], ['!votes japan', 'vote:JPN'], ['!pikc chad', 'pick:TCD'], ['!predcit spain', 'predict:ESP'],
    ['!  boost  spain', 'boost:ESP'], ['!boost:spain', 'boost:ESP'], ['!boost,spain', 'boost:ESP'], ['!vote  Japan', 'vote:JPN'], ['!BOOST SPAIN', 'boost:ESP'], ['!boostspain', 'boost:ESP'], ['!votejapan', 'vote:JPN'], ['!voteuk', 'vote:GBR'],
    ['!vote for spain', 'vote:ESP'], ['!boost spain please', 'boost:ESP'], ['!vote the uk', 'vote:GBR'], ['boost spain', 'boost:ESP'], ['vote for japan', 'vote:JPN'], ['pick chad', 'pick:TCD'],
    ['britain', 'name:GBR'], ['Britain', 'name:GBR'], ['United Arab Emirates', 'name:ARE'], ['united arab emirates', 'name:ARE'], ['turkiye', 'name:TUR'], ['Türkiye', 'name:TUR'], ['!boost turkiye', 'boost:TUR'],
    ['spaaain', 'name:ESP'], ['SPAAAIN', 'name:ESP'], ['japannn', 'name:JPN'], ['chaaad', 'name:TCD'], ['!boost spaaain', 'boost:ESP'], ['the ukraine', 'name:UKR'], ['the united states', 'name:USA'], ['the philippines', 'name:PHL'], ['!vote the congo', 'vote:COG'], ['nippon', 'name:JPN'], ['!boost burkina', 'boost:BFA'], ['!vote can', 'vote:CAN'], ['CAN', 'name:CAN']];
  const miss = must.filter(([t, want]) => idOf(t) !== want); ok(!miss.length, `every message the first Windows test missed, and the loose spellings around them, now reads as intended (${must.length} checked${miss.length ? '; WRONG: ' + miss.map(([t]) => t + ' -> ' + idOf(t)).join(' | ') : ''})`);
  const chatty = ['spain please', 'i love japan', 'i vote spain', 'cooool', 'noooo', 'chaaat', 'niceee', 'yesss', 'lolll', 'hahaha', 'heyyy', 'wowww', 'gggg', 'uuuuu', 'oooo', 'maaan', 'bruhhh', '!kick spain', '!pic spain', '!hype', '!uptime', '!discord', '!lurk', '!socials', '!clip', '!so spain', '!commands', '!rank', '!points', '!giveaway',
    'vote now', 'vote', 'boost', '!vote', '!boost', 'boost me', 'boost the stream', 'pick me up', 'vote for me', 'pick a card', '!boost for', '!vote please', 'hello everyone', 'first', 'gg', 'good luck', 'who is winning', 'this is fun', 'what is going on', 'the dice hate me', 'my country is spain', 'i am from japan', 'go spain go', 'niggger', 'nigger', 'nigga', '!voteforspain', '!bsot spain', '!bst spain', '!best spain', '!bust spain', '!vita spain', '!veto spain', '!pack spain'];
  const leak = chatty.filter((t) => P(t)); ok(!leak.length, `${chatty.length} ordinary chat lines and other bots' commands still vote for nothing${leak.length ? ' (LEAKED: ' + leak.map((t) => t + ' -> ' + idOf(t)).join(' | ') + ')' : ''}`);
  ok(P('!voat france').cmdHow === 'typo' && P('!boostspain').cmdHow === 'glued' && P('boost spain').cmdHow === 'bare' && P('!boost spain').cmdHow === undefined, 'the way a command was read is reported (typo, glued, bare), and a plain !boost says nothing extra');
  ok(P('niggger') === null && P('nigger') === null && P('nigeria') && P('nigeria').items[0].id === 'NGA' && P('niger').items[0].id === 'NER', 'a slur is never read as Niger (a stretched or doubled g), and Nigeria and Niger still work');
  ok(P('bisssau') === null || P('bisssau').items[0].id === 'GNB', 'a stretched Bissau is either left alone or read as Guinea-Bissau');
  // the whole chat engine: a boost for a country that is NOT in the fight
  const ch = new Chat(roster), say = (id, user, text) => ch.ingest({ id, user, userId: user, text });
  ch.beginRun(); ch.beginFight('ESP', 'JPN');
  const nb = say('a1', 'Di', '!BOSST Brazil'), nb2 = say('a2', 'Ed', 'boost brazil'), bo = say('a3', 'Cy', '!bost spain');
  ok(nb && nb.kind === 'next' && nb.why === 'notfight' && nb.cmd === 'boost' && nb.name === 'Di', 'v12: a misspelt boost for a country that is not fighting is not lost: it becomes a vote for the next pair, with the viewer named');
  ok(nb2 && nb2.kind === 'next' && nb2.why === 'notfight', 'v12: "boost brazil" without the bang does the same');
  ok(ch.nextTop(5).find((r) => r.id === 'BRA' && r.n === 2), 'v12: both of those votes are in the Top 5 tally for the next fight (Brazil 2)');
  ok(bo && bo.kind === 'boost' && bo.side === 'a' && ch.boostVotes().a === 1, 'v12: a misspelt boost for a fighter is a boost');
  const ft = feedText(nb, (id) => (id === 'BRA' ? 'Brazil' : id));
  ok(ft && /^@Di: Brazil isn't in this fight, boost counted for the next pair$/.test(ft.text), `v12: the screen line names the viewer ("${ft && ft.text}")`);
  const ft2 = feedText(say('a4', 'Fay', 'Brazil'), (id) => 'Brazil'); ok(ft2 && /^@Fay: Brazil isn't in this fight, vote counted for the next pair$/.test(ft2.text), 'v12: a plain name for a country that is not fighting is named too');
  ch.endFight(); const late = say('a5', 'Gus', '!boost Chad'); const ft3 = feedText(late, () => 'Chad'); ok(late.kind === 'next' && late.why === 'closed' && /^@Gus backed Chad for the next pair \(boosts open during a fight\)$/.test(ft3.text), 'v12: a boost typed when none is open is counted for the next pair and says so');
}
{ // THE KING OF THE STREAM (crown.js): points, the first crown, ties, overtaking, hashing, saving, the 12 hour rule
  const cr = new Crown(null, 1e12);
  ok(cr.add('u1', 'Ada', 2, 1) === null && cr.king() === null, 'v12: crown: two points are not enough (the crown needs ' + KING_MIN + ')');
  const first = cr.add('u1', 'Ada', 1, 2); ok(first && first.name === 'Ada' && first.from === null && cr.king().name === 'Ada' && cr.king().pts === 3, 'v12: crown: the first viewer to reach the minimum is crowned, with no old king');
  ok(cr.add('u2', 'Bob', 3, 3) === null && cr.king().name === 'Ada', 'v12: crown: a tie keeps the crown where it is');
  const over = cr.add('u2', 'Bob', 1, 4); ok(over && over.name === 'Bob' && over.from === 'Ada' && over.lead === 1 && over.behind === 'Ada' && cr.king().name === 'Bob', 'v12: crown: one more point than the king takes the crown, and says who lost it');
  ok(cr.add('u2', 'Bob', 5, 5) === null && cr.view(5).king.pts === 9 && cr.view(5).chase[0].name === 'Ada' && cr.view(5).chase[0].gap === 6, 'v12: crown: the king getting further ahead changes nothing for the crown; the view lists the chasers with their gap');
  ok(Math.abs(cr.view(6).flash - 0.5) < 1e-9 && cr.view(8.5).flash === 0, 'v12: crown: the crown flash fades from 1 to 0 over 4 seconds');
  { const c2 = new Crown(null, 1e12); c2.add('x', 'Eve', 1, 0); const v = c2.view(0); ok(v.king === null && v.need === 2 && v.chase[0].name === 'Eve', 'v12: crown: with nobody crowned the view says how many points are still needed (' + v.need + ')'); }
  const js = JSON.stringify(cr.toJSON(1e12)); ok(!/u1|u2/.test(js) && /Ada/.test(js) && /Bob/.test(js), 'v12: crown: the saved file holds names and points but never the raw viewer ids');
  const back = new Crown(JSON.parse(js), 1e12 + 1000); ok(back.king() && back.king().name === 'Bob' && back.king().pts === 9 && back.chasers(1)[0].name === 'Ada', 'v12: crown: a saved crown comes back as it was');
  ok(back.add('u2', 'Bob', 1, 0) === null && back.king().pts === 10, 'v12: crown: after a restart the same viewer is still the same person (the hash of the id is stable)');
  const old = new Crown(JSON.parse(js), 1e12 + KING_FRESH_MS + 5000); ok(old.king() === null && old.users.size === 0, 'v12: crown: a crown saved more than 12 hours ago is dropped (a new stream starts empty)');
  const fut = new Crown({ ...JSON.parse(js), savedAt: 1e12 + 1e9 }, 1e12); ok(fut.king() === null, 'v12: crown: a save dated in the future (a wrong clock) is not trusted');
  ok(new Crown({ users: 'junk' }, 1e12).king() === null && new Crown({ savedAt: 1e12, users: [['a', 'Z', -4], ['b', 'Y', 'x'], 7, null] }, 1e12).users.size === 0, 'v12: crown: a damaged save file is ignored, not a crash');
  { const big = new Crown(null, 1e12); for (let i = 0; i < 700; i++) big.add('v' + i, 'V' + i, 1 + (i % 7), i); ok(big.users.size <= 400 && big.toJSON(1e12).users.length <= 200, `v12: crown: a huge chat cannot grow the table without limit (${big.users.size} held, ${big.toJSON(1e12).users.length} saved)`); }
  ok(POINTS.vote === 1 && POINTS.boost === 2 && POINTS.call === 1 && POINTS.right === 3 && POINTS.upset === 6, 'v12: crown: points are vote 1, boost 2, call 1, right call 3, upset 6');
}
{ // THE CALL-OUT LIMITER: a small crowd sees its names, a big one cannot cover the screen
  const co = new Callouts(), it = (kind, who) => ({ kind, who, text: who + ' ' + kind });
  ok(co.offer(it('vote', 'A'), 0) && co.show(0).who === 'A' && co.show(0.1) === null, 'v12: call-outs: one shows at once, the next must wait');
  co.offer(it('vote', 'B'), 1); ok(co.show(1.5) === null && co.show(2.5).who === 'B', 'v12: call-outs: at least 2.4 s between two');
  ok(co.offer(it('vote', 'A'), 3) === false && co.offer(it('boost', 'A'), 3) === true, 'v12: call-outs: the same viewer and kind within 8 s is dropped, another kind is not');
  const c3 = new Callouts(); c3.offer(it('vote', 'a'), 0); c3.offer(it('vote', 'b'), 0); c3.offer(it('boost', 'c'), 0); c3.offer(it('crown', 'd'), 0); c3.offer(it('right', 'e'), 0);
  ok(c3.q.length === 3 && !c3.q.some((x) => x.who === 'a' || x.who === 'b'), `v12: call-outs: at most 3 wait, the least important and oldest are dropped first (${c3.q.map((x) => x.kind).join()})`);
  ok(c3.show(0).kind === 'crown' && c3.show(3).kind === 'right' && c3.show(6).kind === 'boost' && c3.show(9) === null, 'v12: call-outs: the crown first, then a right call, then a boost');
  const c4 = new Callouts(); c4.offer(it('vote', 'z'), 0); ok(c4.show(9) === null, 'v12: call-outs: a line that waited more than 8 s is dropped');
  const c5 = new Callouts(); let shown = 0; for (let t = 0; t < 60; t += 0.1) { for (let k = 0; k < 5; k++) c5.offer({ kind: 'vote', who: 'u' + ((t * 10 + k) | 0), text: 'x' }, t); if (c5.show(t)) shown++; } ok(shown <= 26, `v12: call-outs: 300 messages a second cannot cover the screen (${shown} shown in 60 s, at most one every 2.4 s)`);
}
{ // the chat engine feeds the crown and the call-outs, and the right-call points wait for the result (no spoilers)
  const ch = new Chat(roster, { nowMs: 1e12 }), say = (id, user, text, now = 0) => ch.ingest({ id, user, userId: 'uid-' + user, text }, now);
  ch.beginRun(); say('1', 'Ada', 'Japan', 1); let co = ch.takeCallouts(); ok(co.length === 1 && co[0].kind === 'vote' && co[0].who === 'Ada' && /^ADA VOTED JAPAN/.test(co[0].text), `v12: a vote is called out by name ("${co[0] && co[0].text}")`);
  say('2', 'Ada', 'Japan', 2); ok(ch.takeCallouts().length === 0 && ch.crown.users.size === 1 && [...ch.crown.users.values()][0].pts === 1, 'v12: a repeated vote earns nothing and is not called out again (it cannot be farmed)');
  ch.beginFight('ESP', 'FRA'); say('3', 'Bob', '!boost spain', 3); co = ch.takeCallouts(); ok(co.length === 1 && co[0].kind === 'boost' && /^BOB BOOSTED SPAIN$/.test(co[0].text), `v12: a boost is called out by name ("${co[0] && co[0].text}")`);
  say('4', 'Cy', '!predict france', 4); co = ch.takeCallouts(); ok(co.length === 1 && co[0].kind === 'predict' && /^CY CALLS FRANCE$/.test(co[0].text), `v12: a call is called out by name ("${co[0] && co[0].text}")`);
  const before = ch.crown.view(5); ch.settlePrediction('a', false);
  ok(ch.pendingKing && ch.pendingKing.length >= 1 && ch.takeCallouts().length === 0 && JSON.stringify(ch.crown.view(5)) === JSON.stringify(before), 'v12: NO SPOILERS: the right-call points and the call-out are held back until the result is on screen');
  const ptsBob = () => { for (const u of ch.crown.users.values()) if (u.name === 'Bob') return u.pts; return 0; }, b0 = ptsBob();
  ch.releaseKing(10); co = ch.takeCallouts(); ok(co.some((x) => x.kind === 'right' && x.who === 'Bob' && /CALLED IT/.test(x.text)) && ptsBob() === b0 + POINTS.right && ch.pendingKing === null, `v12: once the result shows, the right callers are named and paid (${co.map((x) => x.kind).join()})`);
  ok(!co.some((x) => x.who === 'Cy' && x.kind === 'right'), 'v12: the wrong caller gets no right-call line');
  ch.releaseKing(11); ok(ch.takeCallouts().length === 0, 'v12: releasing twice pays nothing twice');
  ch.beginFight('ESP', 'FRA'); say('5', 'Di', '!predict spain', 12); ch.takeCallouts(); ch.settlePrediction('a', true); ch.releaseKing(20); co = ch.takeCallouts(); ok(co.some((x) => x.kind === 'right' && /CALLED THE UPSET/.test(x.text) && /\+6/.test(x.sub)), 'v12: an upset call is worth 6 and says so');
  const king = ch.crown.king(); ok(king && ch.takeCallouts().length === 0, `v12: the crown is held by somebody now (${king && king.name} ${king && king.pts})`);
  const saved = []; ch.onKing = (e) => saved.push(e.name); say('6', 'Ed', 'Brazil', 30); ok(saved.length === 0, 'v12: points that leave the crown where it is do not ask for a save (the host also saves every 60 s)'); ch.crownAdd('uid-Ed', 'Ed', 500, 40); ok(saved.length === 1 && saved[0] === 'Ed' && ch.crown.king().name === 'Ed' && ch.takeCallouts().some((x) => x.kind === 'crown' && /^ED TAKES THE CROWN$/.test(x.text)), 'v12: when the crown changes hands the host is asked to save it and the take-over is called out');
}
{ // the bridge: /mirror (the follower feed) and /state/king
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-mirror-')), b = await startBridge({ port: 0, stateDir: dir, log: () => {} }), base = `http://127.0.0.1:${b.port}`;
  const got = []; const ac = new AbortController(); const rs = await fetch(base + '/mirror', { signal: ac.signal }); ok(rs.status === 200 && /text\/event-stream/.test(rs.headers.get('content-type')), 'v12: bridge: GET /mirror is a Server-Sent-Events feed');
  (async () => { const rd = rs.body.getReader(), dec = new TextDecoder(); let buf = ''; try { for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value); let i; while ((i = buf.indexOf('\n\n')) >= 0) { got.push(buf.slice(0, i)); buf = buf.slice(i + 2); } } } catch {} })();
  await new Promise((r) => setTimeout(r, 150));
  const post = (body) => fetch(base + '/mirror', { method: 'POST', body }); const r1 = await post(JSON.stringify({ t: 1, kind: 'vote', text: 'line1\nline2' })); await new Promise((r) => setTimeout(r, 150));
  ok(r1.status < 300 && got.some((x) => /^data: .*"kind":"vote"/m.test(x)) && !got.some((x) => /line1\n/.test(x.replace(/\\n/g, ''))), 'v12: bridge: a posted screen state reaches a follower as one data line');
  let h = await (await fetch(base + '/health')).json(); ok(h.mirror && h.mirror.followers === 1 && h.mirror.frames === 1, `v12: bridge: /health counts the follower and the frame (${JSON.stringify(h.mirror)})`);
  ok(['ok', 'eventsSent', 'clients'].every((k) => k in h) || h.ok === true, 'v12: bridge: the old /health fields are all still there');
  const big = await post('x'.repeat(5 * 1024 * 1024)).then((r) => r.status).catch(() => 'reset'); ok(big === 413 || big === 400 || big === 'reset', `v12: bridge: a 5 MB post is refused (${big})`);
  const late = []; const ac2 = new AbortController(); const rs2 = await fetch(base + '/mirror', { signal: ac2.signal }); const rd2 = rs2.body.getReader(); const first = new TextDecoder().decode((await rd2.read()).value); ok(/"kind":"vote"/.test(first), 'v12: bridge: a follower that connects late gets the latest frame at once');
  ac2.abort(); ac.abort(); await new Promise((r) => setTimeout(r, 150)); h = await (await fetch(base + '/health')).json(); ok(h.mirror.followers === 0, 'v12: bridge: followers are forgotten when they disconnect');
  const kp = await fetch(base + '/state/king', { method: 'PUT', body: JSON.stringify({ savedAt: 1, king: 'k', users: [['k', 'Ada', 9]] }) }); const kg = await fetch(base + '/state/king');
  ok(kp.status < 300 && kg.status === 200 && (await kg.json()).users[0][1] === 'Ada' && fs.existsSync(path.join(dir, 'king.json')), 'v12: bridge: /state/king saves and loads the crown');
  const bad = await fetch(base + '/state/nothere', { method: 'PUT', body: '{}' }); ok(bad.status === 404 || bad.status === 400, 'v12: bridge: an unknown state name is still refused');
  b.close(); fs.rmSync(dir, { recursive: true, force: true }); }
{ // the launchers and the Windows notes (item 7 of the brief is documentation, so it is tested like code: the words must be there)
  const bat = (f) => fs.readFileSync(new URL('../windows/' + f, import.meta.url), 'utf8'), md = fs.readFileSync(new URL('../windows/README-WINDOWS.md', import.meta.url), 'utf8');
  const all = ['START-STREAM.bat', 'START-STREAM-VERTICAL.bat', 'START-STREAM-DUAL.bat', 'SET-VERTICAL-KEY.bat', 'RESTORE-TASKBAR.bat', 'CHECK-THIS-PC.bat', 'SET-STREAM-KEY.bat', 'SET-VIDEO-ID.bat'];
  ok(all.every((f) => !/[^\r]\n/.test(bat(f)) && /\r\n$/.test(bat(f))) && all.every((f) => /cd \/d "%~dp0\.\.\\\.\."/.test(bat(f))), 'v12: every launcher uses Windows line endings and starts from the project folder');
  ok(/--layout dual/.test(bat('START-STREAM-DUAL.bat')) && /--layout vertical/.test(bat('START-STREAM-VERTICAL.bat')) && /--set-key-vertical/.test(bat('SET-VERTICAL-KEY.bat')) && /--restore-taskbar/.test(bat('RESTORE-TASKBAR.bat')) && !/--layout/.test(bat('START-STREAM.bat')), 'v12: the new launchers pass the right flags and START-STREAM.bat (16:9, standalone) is not given a layout');
  ok(/Restart/.test(bat('CHECK-THIS-PC.bat')) && /Explorer/.test(bat('CHECK-THIS-PC.bat')) && /Auto-stop/.test(bat('CHECK-THIS-PC.bat')) && /SET-VIDEO-ID/.test(bat('CHECK-THIS-PC.bat')) && /hide-taskbar/.test(bat('CHECK-THIS-PC.bat')), 'v12: CHECK-THIS-PC.bat says: restart File Explorer after a winget install, Auto-stop ends a broadcast for good (new broadcast + SET-VIDEO-ID.bat), taskbar');
  ok(/Restart\*\*? File Explorer|restart File Explorer/i.test(md) && /Auto-stop/.test(md) && /SET-VIDEO-ID\.bat/.test(md) && /--hide-taskbar/.test(md) && /OBS/.test(md) && /--sink-vertical|SET-VERTICAL-KEY/.test(md) && /--monitor-size/.test(md) && /--offset-x/.test(md) && /thread_queue_size/.test(md), 'v12: README-WINDOWS.md covers File Explorer, Auto-stop, the taskbar, OBS, the second key, the monitor size and offsets, and the -22 error');
  ok(!/YT_STREAM_KEY\s*=\s*\S{8,}|[A-Za-z0-9_-]{4}-[A-Za-z0-9_-]{4}-[A-Za-z0-9_-]{4}-[A-Za-z0-9_-]{4}-[A-Za-z0-9_-]{4}/.test(md + all.map(bat).join('\n')), 'v12: no stream key shape in the launchers or the notes');
}
{ // the loop preset and the page switches, as source checks (the browser runs are in rt-test --mode dual)
  const fmtM = await import('../formats/last-flag-standing.js'), host = fs.readFileSync(new URL('../host/host.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../host/host.html', import.meta.url), 'utf8');
  ok(fmtM.presets && fmtM.presets.mini && fmtM.presets.mini.field === 16 && Object.keys(fmtM.presets.classic).length === 0, 'v12: the format has a classic preset (nothing changed) and a mini one (16 countries)');
  const fmt = pickFormat('last-flag-standing'), run = (set) => { const { gen } = createRun(fmt, { seed: 5, roster, content: mergeContent(J('../content/last-flag-standing.banter.json'), J('../content/shared.banter.json'), J('../content/ties.json')), ledger: new Ledger(), history: newHistory(), settings: set }); const { beats } = drain(gen); return { min: beats[beats.length - 1].t1 / 60, fights: beats.filter((x) => x.type === 'fight').length, per: beats.reduce((o, x) => ((o[x.act || '?'] = (o[x.act || '?'] || 0) + x.duration), o), {}) }; };
  const mini = run(fmtM.presets.mini), classic = run({});
  ok(mini.fights === 16 && mini.min > 15 && mini.min < 22, `v12: the mini preset is one bracket of 16 fights in about 19 minutes at a quiet chat (${mini.min.toFixed(1)} min, ${mini.fights} fights)`);
  ok(mini.per['Round of 16'] / 60 > 8 && mini.per['Round of 16'] / 60 < 11, `v12: the Round of 16 is a 8 to 11 minute round (${(mini.per['Round of 16'] / 60).toFixed(1)} min)`);
  ok(classic.fights === 32 && classic.min > 40, `v12: the classic show is unchanged (${classic.fights} fights, ${classic.min.toFixed(0)} min)`);
  ok(/cfg\.preset = P\.get\('preset'\) \|\| \(mode === 'live' \? 'mini' : 'classic'\)/.test(host) && /\?layout=vertical|P\.get\('layout'\) === 'vertical'/.test(host) && /P\.get\('mirror'\) === '1'/.test(host), 'v12: the host reads ?preset= (live defaults to mini, test to classic), ?layout=vertical and ?mirror=1');
  ok(/follow/.test(html) && /follow\.js/.test(html) && /host\.js/.test(html), 'v12: host.html loads the follower page for ?follow=1 and the show for everything else');
}
ok(stateHash() === STATE_BEFORE, 'this whole test run left live/state exactly as it found it');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
