// TEMPLATE FOR A NEW LIVE FORMAT. Copy to formats/<your-format>.js, register it in engine/registry.js, add a content file, add a test.
// A format only decides WHAT HAPPENS (who fights, what the rules are, what the captions say). It never draws and never plays sound.
import { rollDuel } from '../engine/duel.js';
export const meta = { id: 'my-format', title: 'My Format', tagline: 'One short caption of under eight words' };
export const defaults = { field: 16 };
export function* run(ctx) {
  const { rng, roster, chat, banter, settings, speechDur } = ctx;   // rng: fork() per purpose. chat: votes. banter: fresh lines. speechDur(text): seconds a line takes.
  let t = 0; const push = (b) => { b.t0 = t; t += b.duration; b.t1 = t; return b; };
  yield push({ type: 'open', duration: 8, caption: meta.tagline });
  // ... yield one beat at a time. Each beat is plain JSON that a scene in stage/ knows how to draw. Resolve dice at the moment a beat is built, from rng.fork('dice:' + n).
  return { seed: ctx.seed, format: meta.id, duration: t };   // the summary the host saves
}
