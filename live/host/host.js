// THE HOST: plays the show in real time. Loaded by host.html; the stream (Chromium on a virtual screen, captured by ffmpeg) just shows this page.
//   - one wall clock; beats are pulled from the engine just in time, exactly when the previous beat ends (so chat can still steer what comes next)
//   - chat, donations and subscribers arrive from the bridge (EventSource /events) or from a pretend crowd (?events=sim)
//   - when a run ends the next one starts on the very next frame with a new seed; the show's memory (ledger, history, waiting thank-yous) is saved through the bridge
// URL options:  ?mode=live|test (default live; test = fast clock, about 2 minutes a tournament, keys R new run / Space pause / F next fight / W finale)
//               ?events=bridge|sim|none|<url>  (default bridge: the bridge's /events feed. A URL such as http://localhost:8787/events or ./events.json is polled every second with ?after=<cursor>)
//               ?bridge=<origin> (where /events, /state and /heartbeat live; default: this page's own origin if it is the bridge, else http://localhost:8787)
//               ?seed=N (fixed seed, +1 each run; default random)   ?speed=N (clock speed; default 1 live, 12 test)   ?nofreeze=1 (stream machine: never skip ahead after a stall)   ?sub=900 (seconds between subscribe lower-thirds)   ?fps=30   ?res=1
//               ?synctest=1 (the A/V sync check: a white flash and a beep together every 2 s, see live/tools/sync-check.mjs)   ?mute=1 (no sound; fast-forward previews with ?speed other than 1 are silent too)   ?field=  ?winnerHold= ?thanksPerBeat= ?thanksExtend= ?friendTie= ?friendBorder= ?mutator=none|<id>   ?crowd=N ?rate=N (pretend crowd)   ?nofreeze=1
//               the windows (seconds, show time):  ?lobby=120 (opening "name a country" window)  ?next=30,45 (next-fight vote before each fight, early..final)  ?boost=20,30 (boost window)  ?chaos=600,900 (a chaos round every so often)  ?reviveSeconds=15
//               ?runs=6 (runs in one stream: the last one says "defends the title next stream"; 0 = never say it)   ?viewers=N (a fixed viewer count, for rehearsals; otherwise the bridge's /viewers)   ?goals=15,30,60,100|none (viewer goals)
import { newSeed } from '../engine/rng.js';
import { Ledger } from '../engine/ledger.js';
import { createRun, newHistory } from '../engine/format.js';
import { Feed, feedText, welcomeText, addHall } from '../engine/engage.js';
import { mergeContent } from '../engine/banter.js';
import { Chat, makeNameCleaner } from '../engine/chat.js';
import { pickFormat } from '../engine/registry.js';
import { RunView, HostFader } from '../stage/view.js';
import { Callouts } from '../engine/crown.js';
import { makeCrowd } from './crowd.js';
import { makeAudio } from '../audio/synth.js';
import { AudioDirector } from '../audio/cues.js';
import { makePcmTap } from './pcm-tap.js';

const P = new URLSearchParams(location.search), num = (k, d) => (P.has(k) && Number.isFinite(+P.get(k)) ? +P.get(k) : d);
const mode = P.get('mode') === 'test' ? 'test' : 'live';
const vertical = P.get('layout') === 'vertical';                 // v12: the 9:16 phone view (1080 x 1920 times ?res=), drawn by LS.drawVertical; the show is the same
const mirrorOn = P.get('mirror') === '1';                         // v12: post what is on screen to the bridge for the follower page (?layout=vertical&follow=1), which draws the phone view of the SAME show
const cfg = { format: P.get('format') || 'last-flag-standing', mode, seed: P.has('seed') ? num('seed', 1) : null, speed: num('speed', mode === 'test' ? 12 : 1), subEvery: num('sub', 900), events: P.get('events') || 'bridge', res: num('res', 1), fps: num('fps', 30), crowd: num('crowd', 1), rate: num('rate', 1), freeze: !P.has('nofreeze'), settings: {} };
for (const k of ['field', 'lobbyBeat', 'pickBeat', 'chaosSeconds', 'reviveSeconds', 'goalSeconds', 'replays', 'winnerHold', 'thanksPerBeat', 'thanksExtend', 'friendTie', 'friendBorder']) if (P.has(k)) cfg.settings[k] = num(k, undefined);
if (P.has('lobby')) cfg.settings.lobbySeconds = num('lobby', 120);
for (const [q, k] of [['next', 'voteSeconds'], ['boost', 'boostSeconds'], ['chaos', 'chaosEvery']]) { const r = !P.has(q) ? [] : String(P.get(q)).split(',').filter((x) => x.trim() !== '').map(Number).filter((x) => Number.isFinite(x) && x >= 0); if (r.length) cfg.settings[k] = [r[0], r[r.length > 1 ? 1 : 0]]; }
if (P.has('goals')) cfg.settings.goals = P.get('goals') === 'none' ? [] : P.get('goals').split(',').map(Number).filter((x) => x > 0).map((v) => ({ viewers: v, name: 'CHAOS ROUND' }));
// v12: the loop preset. Live mode defaults to 'mini' (16 countries, about 19 minutes a bracket, so a small crowd sees a fresh bracket every 20 minutes); ?preset=classic is the old 32-country show; test mode stays classic unless asked.
cfg.preset = P.get('preset') || (mode === 'live' ? 'mini' : 'classic');
cfg.streamRuns = num('runs', 6); cfg.viewers = P.has('viewers') ? num('viewers', null) : null;
if (P.has('mutator')) cfg.settings.mutator = P.get('mutator') === 'none' ? null : P.get('mutator');

const J = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u + ' ' + r.status))));
// Where the bridge is: '' (this page is served by the bridge), 'http://localhost:8787' (the page is served by something else, e.g. python3 -m http.server), or null (no bridge running:
// the show still runs, picks at random, and keeps its memory in the page only). ?bridge=<origin> names it. Found once, at load.
const findBridge = async () => {
  const up = (o) => fetch(o + '/health').then((r) => r.json()).then((j) => !!(j && j.ok === true && 'eventsSent' in j)).catch(() => false);
  if (P.has('bridge')) return P.get('bridge').replace(/\/$/, '');
  return (await up('')) ? '' : (await up('http://localhost:8787')) ? 'http://localhost:8787' : null;
};
const BRIDGE = await findBridge();
const jstate = (n) => (BRIDGE === null ? Promise.resolve(null) : fetch(BRIDGE + '/state/' + n).then((r) => (r.ok ? r.json() : null))).catch(() => null);
const [roster, own, shared, ties, world, colors, blocklist, ledgerS, historyS, subsS, thanksS, hallS, clipsS, kingS] = await Promise.all([J('/live/content/countries.json'), J(`/live/content/${cfg.format}.banter.json`), J('/live/content/shared.banter.json'), J('/live/content/ties.json'), J('/data/world-full.json'), J('/data/flag-colors.json'),
  J('/live/content/blocklist.json').catch(() => []), jstate('ledger'), jstate('history'), jstate('subs'), jstate('thanks'), jstate('hall'), jstate('clips'), jstate('king')]);
const content = mergeContent(own, shared, ties), fmt = pickFormat(cfg.format);
{ const pre = (fmt.presets || {})[cfg.preset]; if (pre) cfg.settings = Object.assign({}, pre, cfg.settings); else if (cfg.preset !== 'classic') console.warn('unknown preset ' + cfg.preset + ' (have: ' + Object.keys(fmt.presets || {}).join(', ') + ')'); }
const ledger = new Ledger(ledgerS || undefined), history = historyS || newHistory();
let hall = Array.isArray(hallS) ? hallS : []; const clips = Array.isArray(clipsS) ? clipsS : [], byId = new Map(roster.map((c) => [c.id, c])), nameOf = (id) => (byId.get(id) || {}).name;
const chat = new Chat(roster, { cleanName: makeNameCleaner(blocklist), subSeen: Array.isArray(subsS) ? subsS : [], thanks: Array.isArray(thanksS) ? thanksS : [], king: kingS && typeof kingS === 'object' ? kingS : null });
await Promise.all([700, 800, 900].map((w) => document.fonts.load(`${w} 24px Inter`))).catch(() => {});   // the bundled font must be ready before the first canvas text is drawn
window.CB.style.community = P.get('style') !== 'circle'; window.CB.designs.on = P.get('designs') !== 'off'; window.CB.designs.nepalTeeth = P.get('nepalteeth') !== '0';   // v11 item 26: ?style=circle draws the old round balls; ?designs=off draws every ball plain; ?nepalteeth=0 draws Nepal without its teeth
const warmQ = P.get('warm');   // ?warm=none skips the flag and map warm-up, ?warm=1,2,4 keeps only those zoom tiers (the full set of 1,2,4,8 costs about 300 MB of canvases)
await window.LS.init({ world, colors, res: cfg.res, layout: vertical ? 'vertical' : 'wide', warm: warmQ === 'none' ? false : warmQ ? warmQ.split(',').map(Number).filter((x) => [1, 2, 4, 8].includes(x)) : undefined });

const bornWall = Date.now(), stats = { runs: 0, beats: 0, frames: 0, dropped: 0, errors: 0, freezes: 0, lateMax: 0, draw: [], events: { chat: 0, thanks: 0 }, saves: 0, saveErrors: 0, bridgeErrors: 0, lastRunSeed: null, lastSummary: null, slow: [], slowN: { gap: 0, draw: 0 }, drawMax: 0, gapMax: 0, warm: null };
// ---- sound: made here from oscillators (live/audio), played on the show clock. The stream's capture picks it up from the computer's audio output.
// ?pcm=1 (or ?pcm=<url>): the page sends its own sound to the bridge (POST /pcm) for the stream encoder, instead of the stream machine recording a sound card (live/host/pcm-tap.js). ?local=0 keeps it off the speakers.
const pcmUrl = P.get('pcm') && P.get('pcm') !== '0' ? (P.get('pcm') === '1' ? (BRIDGE || '') + '/pcm' : P.get('pcm')) : null; let tapNode = null; const pcmStats = {};
const syncTest = P.get('synctest') === '1';     // ?synctest=1: the A/V sync check (live/tools/sync-check.mjs): every 2 s the whole screen flashes white and a 1 kHz beep plays at the same moment; nothing else is shown or played
const muted = !syncTest && (P.get('mute') === '1' || P.get('mute') === 'true' || cfg.speed !== 1); let audio = null, director = null, actx = null; stats.audio = { on: false };
const openCtx = async () => { const c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive', sampleRate: 44100 }); if (pcmUrl) { try { tapNode = await makePcmTap(c, { url: pcmUrl, local: P.get('local') !== '0', stats: pcmStats }); } catch (e) { pcmStats.error = String(e.message || e); } } return c; };
if (syncTest) {
  const veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#000;z-index:99'; document.body.appendChild(veil);
  actx = await openCtx(); const wake = () => { if (actx.state !== 'running') actx.resume().catch(() => {}); }; wake(); setInterval(wake, 500);
  setInterval(() => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 1000; g.gain.value = 0.5; o.connect(g); g.connect(tapNode || actx.destination); o.start(); o.stop(actx.currentTime + 0.2); veil.style.background = '#fff'; setTimeout(() => { veil.style.background = '#000'; }, 200); }, 2000);
} else if (!muted) {
  try {
    actx = await openCtx(); audio = makeAudio(actx, tapNode ? { dest: tapNode } : {}); director = new AudioDirector(audio); audio.bed.start();
    const wake = () => { if (actx.state !== 'running') actx.resume().catch(() => {}); }; wake(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake); setInterval(wake, 2000);
    setInterval(() => { stats.audio = { on: true, state: actx.state, level: +audio.level().toFixed(4), played: director.played, skipped: director.skipped, ...(pcmUrl ? { pcm: { ...pcmStats } } : {}) }; }, 1000);
  } catch (e) { stats.audio = { on: false, error: String(e.message || e) }; }
}
// The show clock accumulates (so test mode can pause and jump). In test mode the opening beat (the 8-second pre-show) plays at normal speed, then the clock runs at cfg.speed.
let clk = 0, lastReal = performance.now(), paused = false, run = null;
const rateNow = () => { const b = run && run.view.beats[run.cur]; return cfg.mode === 'test' && b && b.type === 'open' ? 1 : cfg.speed; };
function tickClock() {
  const n = performance.now(); let dt = (n - lastReal) / 1000; lastReal = n;
  if (cfg.freeze && dt > 5) { dt = 0.1; stats.freezes++; }     // the page was stalled (hidden tab, machine asleep): resume, do not skip the show
  if (!paused) clk += dt * rateNow(); return clk;
}
const clockNow = () => clk;

// ---- the show's memory
const dirty = new Set(); let saveTimer = 0;
const parts = { king: () => chat.crown.toJSON(), ledger: () => ledger.toJSON(), history: () => history, thanks: () => chat.thanksList(), hall: () => hall, clips: () => clips.slice(-2000) };   // note: the bridge owns 'subs' (everyone already subscribed): the host never writes it
async function flush() {
  saveTimer = 0;
  for (const n of [...dirty]) { dirty.delete(n); if (BRIDGE === null) continue; try { const r = await fetch(BRIDGE + '/state/' + n, { method: 'PUT', body: JSON.stringify(parts[n]()) }); if (!r.ok) throw new Error(r.status); stats.saves++; } catch { stats.saveErrors++; } }
}
const saveSoon = (n) => { dirty.add(n); if (!saveTimer) saveTimer = setTimeout(flush, 2000); };
setInterval(() => saveSoon('ledger'), 60000);
chat.onKing = () => saveSoon('king'); setInterval(() => { if (chat.crown.users.size) saveSoon('king'); }, 60000);   // v12: the crown is kept between restarts (bridge /state/king; a crown more than 12 hours old is dropped when the page loads)

// ---- what the screen shows about chat: a line for every message that meant something ("Germany +1 from @Ada"), welcomes for first-time chatters, the viewer count, the clip markers
const feed = new Feed(), toasts = []; let lastWelcome = -1e9, viewerNow = null; const goalsReached = new Set(), pendingMarks = [];
let viewerAt = -1e9;                                                   // v11 item 1d: the last good viewer number is kept for 120 s, so one bad poll never makes the pill flicker
const viewersNow = () => (cfg.viewers != null ? cfg.viewers : crowd ? crowd.viewers() : viewerNow != null && Date.now() - viewerAt < 120000 ? viewerNow : null);
if (BRIDGE !== null && cfg.viewers == null && cfg.events === 'bridge') {
  const poll = async () => { try { const j = await fetch(BRIDGE + '/viewers', { cache: 'no-store' }).then((r) => r.json()); if (Number.isFinite(j.n) && (j.ageSeconds == null || j.ageSeconds < 120)) { viewerNow = j.n; viewerAt = Date.now(); } } catch { /* keep the last good number */ } };
  setInterval(poll, 10000); poll();
}
function stampMarks(now) {                                         // a marker is written when its moment comes on the show clock: when it happened, which run and fight, and how far into this stream
  for (let i = pendingMarks.length - 1; i >= 0; i--) if (pendingMarks[i].t <= now) {
    const m = pendingMarks.splice(i, 1)[0]; clips.push({ kind: m.kind, text: m.text, at: new Date().toISOString(), hostSec: Math.round((Date.now() - bornWall) / 1000), run: m.run, fight: m.fight ?? null }); stats.clips = (stats.clips || 0) + 1; saveSoon('clips');
  }
}
const toastsNow = (now) => toasts.filter((x) => now - x.at < 5).map((x) => ({ kind: x.kind, text: x.text, ...(x.sub ? { sub: x.sub } : {}), a: Math.max(0, Math.min(1, (now - x.at) / 0.3, (5 - (now - x.at)) / 0.6)) }));
// v12: the viewer call-outs ("ADA BOOSTED FRANCE"): chat queues them, Callouts spaces them out (one every 2.4 s), they stay up for 3.8 s
const callouts = new Callouts(), calloutsLive = []; const CALL_LIFE = 3.8;
const calloutsNow = (now) => calloutsLive.filter((x) => now - x.at < CALL_LIFE).map((x) => ({ kind: x.kind, text: x.text, sub: x.sub || null, a: Math.max(0, Math.min(1, (now - x.at) / 0.25, (CALL_LIFE - (now - x.at)) / 0.5)) }));
// v12: the follower page's feed: the screen state S (without the map, which the phone view does not draw), at most one post in flight, newest wins
let mirrorBusy = false; stats.mirror = { sent: 0, errors: 0, bytes: 0 };
function postMirror(S) {
  if (!mirrorOn || mirrorBusy || BRIDGE === null) return; let body; try { const { map, cam, ...rest } = S; body = JSON.stringify(rest); } catch { stats.mirror.errors++; return; }
  mirrorBusy = true; stats.mirror.sent++; stats.mirror.bytes = body.length;
  fetch(BRIDGE + '/mirror', { method: 'POST', body }).catch(() => { stats.mirror.errors++; }).finally(() => { mirrorBusy = false; });
}

// ---- chat, donations, subscribers
let chatLink = null;                                                   // { state: 'ok' | 'reconnecting' | 'waiting' | 'ended', at }
const handle = (ev) => {
  if (!ev || typeof ev !== 'object') return;
  const type = ev.type || (typeof ev.text === 'string' ? 'chat' : null);              // the plain chat shape { id, ts, user, userId, text } has no type
  if (type === 'chat') { const r = chat.ingest(ev, clk); stats.events.chat++; feed.push(r ? feedText(r, nameOf) : null, clk, chat.uidOf(ev)); }
  else if (type === 'thanks' && chat.addThanks(ev)) { stats.events.thanks++; saveSoon('thanks'); }
  else if (type === 'status' && typeof ev.chat === 'string') chatLink = { state: ev.chat, at: clockNow() };   // the bridge says how the YouTube chat is doing: while it is reconnecting the screen says so
};
// Polling feed: GET <url>?after=<cursor> every second, expecting { cursor, events: [...] } (a bare array works too). Works for the bridge's /events and for a static events.json.
// Deduplicates by id. A failed request is counted and ignored: the show keeps going. An event may carry "delay" (seconds after this page loaded) to be held back: for static test files.
function pollEvents(url) {
  let cursor = 0; const seen = new Set(), held = []; const born = performance.now();
  const deliver = (ev) => { if (ev && typeof ev.delay === 'number' && (performance.now() - born) / 1000 < ev.delay) { held.push(ev); return; } handle(ev); };
  const once = async () => {
    try {
      const u = new URL(url, location.origin + '/'); u.searchParams.set('after', String(cursor));
      const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const j = await r.json(), list = Array.isArray(j) ? j : j && Array.isArray(j.events) ? j.events : []; if (j && !Array.isArray(j) && Number.isFinite(+j.cursor)) cursor = +j.cursor;
      for (const ev of list) { if (!ev || ev.id == null || seen.has(ev.id)) continue; seen.add(ev.id); if (seen.size > 5000) seen.delete(seen.values().next().value); deliver(ev); }
    } catch { stats.bridgeErrors++; }
    for (let i = held.length - 1; i >= 0; i--) if ((performance.now() - born) / 1000 >= held[i].delay) handle(held.splice(i, 1)[0]);
  };
  setInterval(once, 1000); once();
}
if (cfg.events === 'bridge') { if (BRIDGE !== null) { const es = new EventSource(BRIDGE + '/events'); es.onmessage = (e) => { try { handle(JSON.parse(e.data)); } catch { /* a malformed event is dropped */ } }; es.onerror = () => { stats.bridgeErrors++; }; } }
else if (/^(https?:|\.{0,2}\/)|\.json(\?|$)/.test(cfg.events)) pollEvents(cfg.events);
const crowd = cfg.events === 'sim' ? makeCrowd({ chat, roster, seed: cfg.crowd, rate: cfg.rate, onChat: (r) => { const f = feedText(r, nameOf); feed.push(f, clk, r.uid); } }) : null;
let crowdAt = 0; if (crowd) stats.crowd = crowd.events;
const crowdTo = (t, beat) => { if (!crowd) return; while (crowdAt < t - 1e-9) { const dt = Math.min(0.25, t - crowdAt); crowd.step(dt, beat); crowdAt += dt; } };

// ---- the run: one generator, beats pulled just in time
function nextBeat(startAt) {
  const r = run.gen.next();
  if (r.done) { stats.lastSummary = r.value; return false; }
  const b = r.value; run.cur = run.view.add(b); run.start = startAt; stats.beats++;
  if (director) director.addBeat(b, startAt);
  for (const m of b.marks || []) pendingMarks.push({ t: startAt + m.at, kind: m.kind, text: m.text, run: run.seed, fight: b.n });
  if (b.type === 'vote') saveSoon('thanks');                      // callouts were taken off the queue for this beat
  return true;
}
function startRun(at) {
  const seed = cfg.seed != null ? (cfg.seed + stats.runs) >>> 0 : newSeed(); stats.lastRunSeed = seed;
  const show = { viewers: viewersNow, goalsReached, hall, runInStream: (stats.runs % Math.max(1, cfg.streamRuns || 1)) + 1, streamRuns: cfg.streamRuns };
  const { ctx, gen } = createRun(fmt, { seed, roster, content, ledger, history, chat, settings: cfg.settings, show }); if (crowd) crowd.newRun();
  run = { ctx, gen, seed, view: new RunView({ roster, field: ctx.settings.field }), cur: -1, start: at }; if (director) director.newRun(); nextBeat(at);
}
function endRun() {
  stats.runs++; const he = stats.lastSummary && stats.lastSummary.hallEntry; if (he) { hall = addHall(hall, { ...he, at: new Date().toISOString() }); saveSoon('hall'); }   // the Hall of Champions: the next run's lobby shows it and the defending champion walks into the next bracket
  saveSoon('ledger'); saveSoon('history'); saveSoon('thanks');
}
// move the show to clock time `to`: every beat that has finished hands over to the next one at its exact end time (no drift), and the crowd acts in between
function advance(to) {
  for (;;) {
    const b = run.view.beats[run.cur], end = run.start + b.duration;
    if (to < end) { crowdTo(to, b); return; }
    crowdTo(end, b); stats.lateMax = Math.max(stats.lateMax, to - end);
    if (!nextBeat(end)) { endRun(); startRun(end); }
  }
}
startRun(0);

// ---- test mode only (?mode=test): R new run, Space pause, F skip to the next fight, W skip to the finale. Live mode never listens to the keyboard.
const jumpWhile = (stop) => {                                      // step the show from beat to beat, exactly as a clock would, until stop(beat, index) is true or the run changes
  const ref = run, first = run.cur;
  for (let i = 0; i < 5000; i++) { const b = run.view.beats[run.cur], to = run.start + b.duration; clk = to; advance(to); if (run !== ref || stop(run.view.beats[run.cur], run.cur, first)) return; }
};
if (cfg.mode === 'test') {
  stats.skippedRuns = 0;
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'r') { stats.runs++; stats.skippedRuns++; startRun(clk); }
    else if (k === ' ') { paused = !paused; e.preventDefault(); }
    else if (k === 'f') jumpWhile((b, i, first) => b.type === 'fight' && i !== first);
    else if (k === 'w') jumpWhile((b) => b.type === 'matchup' && b.final);
  });
}

// ---- frames
// the subscribe lower-third: 8 seconds every cfg.subEvery seconds of show time (15 minutes), first one after the first interval; fades in and out over half a second
const subAlpha = (c) => { if (!(cfg.subEvery > 0) || c < cfg.subEvery) return 0; const ph = c % cfg.subEvery; return ph >= 8 ? 0 : Math.min(1, ph / 0.5, (8 - ph) / 0.5); };
const interval = 1000 / cfg.fps; let lastDraw = 0; const hostFader = new HostFader();
function noteSlow(kind, ms, clock, b, S) { stats.slowN[kind]++; stats.slow.push({ kind, ms: Math.round(ms), at: +clock.toFixed(1), beat: b.type, i: run.cur, panel: S && S.panel ? S.panel.kind : null, wall: new Date().toISOString().slice(11, 19) }); if (stats.slow.length > 20) stats.slow.shift(); }
function frame(nowMs) {
  requestAnimationFrame(frame);
  try {
    const clock = tickClock(); advance(clock); if (director) director.tick(clock); stampMarks(clock);
    if (chat.hold) { const hb = run.view.beats[run.cur]; if (!hb || hb.type !== 'fight' || clock - run.start >= hb.resultAt + 0.6) chat.releaseHold(); }
    if (chat.pendingKing) { const kb = run.view.beats[run.cur]; if (!kb || kb.type !== 'fight' || clock - run.start >= kb.resultAt + 0.6) chat.releaseKing(clock); }   // v12: right calls earn crown points only once the result is on screen   // v11 item 3: the two fighters stay silent in chat until the result has been on screen for 0.6 s
    if (clock - lastWelcome > 8) { const ns = chat.takeWelcomes(12); if (ns.length) { const text = welcomeText(ns); if (text) { toasts.push({ kind: 'welcome', text, at: clock }); lastWelcome = clock; } } }
    while (toasts.length && clock - toasts[0].at > 6) toasts.shift();
    for (const c of chat.takeCallouts()) callouts.offer(c, clock); { const c = callouts.show(clock); if (c) { calloutsLive.push({ ...c, at: clock }); stats.calloutsShown = (stats.calloutsShown || 0) + 1; } } while (calloutsLive.length && clock - calloutsLive[0].at > CALL_LIFE) calloutsLive.shift();
    if (nowMs - lastDraw < interval - 3) return;
    const gapMs = lastDraw ? nowMs - lastDraw : 0;
    if (lastDraw && nowMs - lastDraw > interval * 1.6) stats.dropped += Math.round((nowMs - lastDraw) / interval) - 1;
    lastDraw = nowMs;
    const b = run.view.beats[run.cur], tl = Math.min(clock - run.start, b.duration), ex = { t: clock, seed: run.seed, sub: subAlpha(clock), viewers: viewersNow(), feed: feed.visible(clock), toasts: toastsNow(clock), chatNote: chatLink && chatLink.state === 'reconnecting' ? 'CHAT RECONNECTING' : null };
    ex.king = chat.crown.view(clock); ex.callouts = calloutsNow(clock);                                  // v12: the King of the Stream and the call-outs
    if (chat.nextT) { ex.board = chat.nextTop(5); ex.voters = chat.nextVoters(); }                 // the one running vote: the TOP 5 is always on screen
    if (chat.pred) ex.preds = chat.pred.top(5);
    if (b.type === 'matchup' && chat.fightT) ex.boost = chat.boostVotes();
    if (chat.ballot && b.type === 'ballot') { const tl2 = chat.ballot.tally; ex.ballot = Object.fromEntries(chat.ballot.keys.map((k) => [k, tl2.n(k)])); ex.ballotVoters = chat.ballotVoters(); ex.ballotBoard = chat.ballotTop(20); }
    const S = hostFader.apply(run.view.stateAt(run.cur, tl, ex), performance.now() / 1000), a = performance.now();      // v11.3: a host ball that changes while viewers vote cross-fades instead of popping
    window.LS.draw(S); const took = performance.now() - a; postMirror(S); stats.draw.push(took); if (stats.draw.length > 900) stats.draw.shift(); stats.frames++;
    // v11 item 1c: every gap between two draws over 80 ms and every draw over 40 ms is written down (time, beat type, beat index, panel kind); the last 20 travel in the heartbeat into status.json
    if (gapMs > 80) noteSlow('gap', gapMs, clock, b, S); if (took > 40) noteSlow('draw', took, clock, b, S);
    if (stats.frames > 30) { if (took > stats.drawMax) stats.drawMax = took; if (gapMs > stats.gapMax) stats.gapMax = gapMs; }   // the worst of the whole session (the first second is left out: the page is still settling)
  } catch (e) { stats.errors++; console.error('host frame error', e); }
}
if (BRIDGE !== null) setInterval(() => { fetch(BRIDGE + '/heartbeat', { method: 'POST', body: JSON.stringify({ frames: stats.frames, beats: stats.beats, runs: stats.runs, errors: stats.errors, dropped: stats.dropped, audio: stats.audio, slow: stats.slow, slowN: stats.slowN }) }).catch(() => {}); }, 5000);   // tells the bridge (and the stream supervisor) the page is alive and drawing
setInterval(() => { const m = performance.memory; if (m) stats.mem = { usedMB: +(m.usedJSHeapSize / 1048576).toFixed(1), totalMB: +(m.totalJSHeapSize / 1048576).toFixed(1) }; }, 10000);
window.__host = { jumpWhile, stats, cfg, bridge: BRIDGE, audio, chat, ledger, history, feed, clips, get hall() { return hall; }, viewers: viewersNow, inject: handle, clock: clockNow, get run() { return run; }, get paused() { return paused; }, flush };
stats.warm = window.LS.warmStats || null; window.__ready = true; requestAnimationFrame(frame);
