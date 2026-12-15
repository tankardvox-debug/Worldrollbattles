// THE FORMAT CONTRACT. A live game is a "format": a module that exports
//     meta      {id, title, tagline}
//     defaults  {settings the format understands}
//     run(ctx)  a GENERATOR that yields one BEAT at a time and returns a summary when the run is over
// The stage (drawing + sound) and the host (timing, chat feed, saving) never know the rules of any format; they only play beats.
// A beat is plain JSON: {type, duration (nominal seconds), t0, t1, ...whatever its scene needs}. A beat is built just in time, never as a script for the whole run,
// so chat can still change what comes next. ctx gives a format everything it may use: rng (seeded, fork() per purpose), roster, chat, banter, ledger, history, settings, ties (friendly links between pairs).
import { Rng } from './rng.js';
import { Banter } from './banter.js';
import { Chat } from './chat.js';
import { Ledger } from './ledger.js';
export const defaultSpeechDur = (t) => 0.55 + String(t).length * 0.058;
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export const newHistory = () => ({ runs: 0, lastWinner: null, champions: {}, pairs: {} });
// show = what the HOST knows that the engine cannot: { viewers: () => concurrent viewers | null, goalsReached: Set, hall: [past champions], runInStream, streamRuns }. A test or a replay may pass nothing.
export function createRun(format, { seed, roster, content, ledger = new Ledger(), history = newHistory(), chat = null, settings = {}, speechDur = defaultSpeechDur, show = null }) {
  const rng = new Rng(seed), banter = new Banter({ content, ledger, rng: rng.fork('banter'), block: settings.blockLines });
  const ties = new Map((content.ties || []).map((d) => [pairKey(d.a, d.b), d]));   // pairs with a friendly link (ties.json): ctx.ties.get('ESP|PRT')
  const ctx = { seed, rng, roster, byId: new Map(roster.map((c) => [c.id, c])), ties, tieLabels: content.tieLabels || {}, longforms: content.longforms || [], chat: chat || new Chat(roster), banter, ledger, history, show: { viewers: () => null, goalsReached: new Set(), hall: [], runInStream: 1, streamRuns: 0, ...(show || {}) }, settings: { ...format.defaults, ...settings }, speechDur };
  return { ctx, gen: format.run(ctx) };
}
// pull every beat (tests, replays, "what would this run look like?"); onBeat runs BEFORE the format continues, so a crowd can react to a beat
export function drain(gen, onBeat) { const beats = []; for (;;) { const r = gen.next(); if (r.done) return { beats, summary: r.value }; beats.push(r.value); if (onBeat) onBeat(r.value); } }
