// WHAT THE SHOW SOUNDS LIKE: turns one beat from the engine into a list of sound cues, each with a time in seconds from the start of the beat.
// Pure functions, no audio here (so it can be tested in Node): synth.js makes the sounds, director.js plays the cues on the show clock.
// The ball voices use the SAME syllable times as the ball's bop (blipsOf in stage/view.js, built on syllableTimes in audio/voices.js), so every squash has its sound.
import { typeTime, ACT_NO } from '../stage/view.js';
import { natGood } from '../engine/duel.js';
import { voiceOf, syllableTimes } from './voices.js';

const ACT_LEVEL = { 1: 0.25, 2: 0.4, 3: 0.52, 4: 0.64, 5: 0.78, 6: 1 };
export const CUE_KINDS = new Set(['whoosh', 'stamp', 'rattle', 'clack', 'tick', 'pip', 'pop', 'ping', 'chime', 'sting', 'nat20', 'nat1', 'buzz', 'hit', 'blip', 'duck', 'act', 'mood', 'riser', 'thump', 'count', 'impact', 'roar', 'shake', 'tapestop', 'lowpass']);

// speaking: one 'duck' for the line (the bed dips) and one 'blip' per syllable, only while the text is typing (the same window the ball squashes in)
export function speech(out, lines, whoOf) {
  for (const l of lines || []) {
    const who = whoOf(l); if (!who || !l.text || !(l.dur > 0)) continue;
    const P = voiceOf(who), tt = typeTime(l), bl = syllableTimes(l.text, l.dur, P), q = /\?\s*$/.test(l.text);
    out.push({ at: +l.at.toFixed(3), kind: 'duck', dur: Math.min(l.dur, tt + 0.5) });
    bl.forEach((s0, j) => out.push({ at: +(l.at + s0).toFixed(3), kind: 'blip', who, j, n: bl.length, text: l.text, q, vp: P, gap: j + 1 < bl.length ? +(bl[j + 1] - s0).toFixed(3) : 0.11 }));
  }
}

// THE MOOD OF EACH STAGE. 'mood' cues move the bed (the procedural music) between calm and tense: the lobby and the breaks are calm (pads and a soft bass), the match-up builds, the
// seconds before the roll are tense (hats, a kick, a riser), the result drops back to calm. The bed changes at its next bar (at most 2.6 s later), so the effects below carry the exact moments.
export const MOOD = { calm: 0.3, break: 0.34, lock: 0.42, matchup: 0.5, build: 0.68, tense: 0.88, after: 0.34, ballot: 0.5, loud: 0.8, finale: 0.92, wind: 0.4 };
const LOUD_KINDS = { chaos: 'chaos', revive: 'revive' };
// how many seconds before the dice fly the tension starts, and the count-in: 3, 2, 1
const countIn = (push, rollAt) => { for (let k = 3; k >= 1; k--) { const at = rollAt - k; if (at >= 0.2) push(at, 'count', { n: k }); } };

// ctx.prevAct: the act of the beat before (a change of act gets the gong and a change of bed intensity)
export function cuesOf(b, ctx = {}) {
  const out = [], D = b.duration || 0, push = (at, kind, extra = {}) => { if (at >= -1e-9 && at <= D + 3) out.push({ at: Math.max(0, +at.toFixed(3)), kind, ...extra }); };
  const pips = () => { if (b.voteEnd != null && b.t0 != null) for (let k = 5; k >= 1; k--) { const at = b.voteEnd - b.t0 - k; if (at >= 0 && at < D) push(at, 'pip', { last: k === 1 }); } };   // the last five seconds before a vote closes
  const hostsSpeech = () => { const hosts = b.hosts || []; speech(out, b.lines, (l) => (l.side === 'a' ? hosts[0] : hosts[1])); };
  if (b.type !== 'replay' && (ctx.prevType === 'replay' || b.type === 'cta')) push(0, 'lowpass', { on: false, dur: 0.15 });      // v11 item 25: whatever happened to the replay's closing cue (a stall, a skip), the bed is open again by the next beat
  if (b.act && b.act !== ctx.prevAct) push(0, 'act', { n: ACT_NO[b.act] || 1, level: ACT_LEVEL[ACT_NO[b.act] || 1] || 0.25 });
  switch (b.type) {
    case 'open': push(0.15, 'whoosh'); push(0.25, 'sting', { variant: 'open' }); push(0.3, 'mood', { level: MOOD.calm }); if (b.lastWinner) push(0.6, 'ping'); break;
    case 'rules': push(0, 'whoosh', { dir: -1, dur: 0.45, peak: 0.35 }); push(0.05, 'mood', { level: MOOD.break }); push(0.5, 'ping'); hostsSpeech(); pips(); break;
    case 'vote': {
      push(0.05, 'mood', { level: b.phase === 'lobby' ? MOOD.calm : MOOD.break }); hostsSpeech();
      for (const th of b.thanks || []) push(th.at, 'chime', { variant: th.big ? 'big' : th.kind });
      pips(); break; }
    case 'standings':      // the break after a fight: the board changes, the tease for the next one, the count to the next fight
      push(0, 'whoosh', { dir: -1, dur: 0.5, peak: 0.4 }); push(0.05, 'mood', { level: MOOD.after }); push(0.45, 'ping'); hostsSpeech(); pips(); break;
    case 'lock': push(0, 'whoosh'); push(0.05, 'mood', { level: MOOD.lock }); push(0.3, 'sting', { variant: 'lock' }); (b.field || []).forEach((_, k) => { if (k % 2 === 0) push(0.25 + k * 0.045, 'pop', { k: k / 2 }); }); hostsSpeech(); break;
    case 'matchup':
      push(0, 'whoosh'); push(0.05, 'mood', { level: MOOD.matchup }); if (b.act !== ctx.prevAct && b.act !== 'Opening Votes') push(0, 'sting', { variant: 'round', n: ACT_NO[b.act] || 2 }); push(0.35, 'hit');
      if (b.ally) { push(0.3, 'whoosh', { dir: 1, dur: 0.5, peak: 0.4 }); push(0.85, 'pop', { k: 2 }); }       // v11 item 19: the ally walks in
      speech(out, b.lines, (l) => (l.side === 'a' ? b.a : l.side === 'b' ? b.b : l.speaker)); if (b.rehook) push(0.9, 'ping');
      if (D > 14) push(D - 8, 'mood', { level: MOOD.build });                                  // the closing seconds of the boost window: the music leans in
      // v11 item 6: no dice rattle here any more (it landed 6 to 10 s before the roll); the real rattle is at the roll
      break;
    case 'fight': {
      const n = b.pairs.length, roll = (b.resultAt - b.rollAt - (n - 1) * 0.8) / n, ps = Array.from({ length: n }, (_, j) => b.rollAt + j * (roll + 0.8)), big = !!(b.final || b.nat || b.upset);
      let chips = 0; for (const side of ['a', 'b']) (b.mods[side] || []).forEach((m, k) => { push(m.roulette && b.roulette ? b.roulette.land : 0.3 + k * 0.15 + chips * 0.04, 'tick'); chips++; });
      if (b.roulette) { const Q = b.roulette, N = 18; for (let k = 0; k < N; k++) push(+(Q.at + (Q.land - Q.at) * (1 - (1 - (k + 1) / N) ** (1 / 3))).toFixed(3), 'tick'); push(Q.land + 0.02, 'ping'); push(Q.land + 0.02, 'pop'); }      // v11 item 20: one tick per sector border, following the wheel's own ease-out (close together at first, spreading as it slows), then a ping where it lands
      speech(out, b.lines, (l) => (l.side === 'a' ? b.a : l.side === 'b' ? b.b : l.speaker));
      // the build-up: the bed turns tense, a riser climbs, a heartbeat speeds up, then 3, 2, 1
      push(0.05, 'mood', { level: MOOD.tense }); const T = b.rollAt, an = ACT_NO[b.act] || 2;
      // v11 item 21: the later the round, the longer the riser (it ends when the dice fly; 3.1 s in the round of 32, 8.3 s in the final, as far as the build-up allows) and the denser the heartbeat
      if (T > 1.2) { const rd = Math.max(0.8, Math.min(T - 0.3, 1.8 + (an - 1) * 1.3)), r0 = Math.max(0.1, T - 0.2 - rd); push(r0, 'riser', { dur: rd }); if (an >= 5 && rd > 2.5) push(r0, 'riser', { dur: rd, low: true });
        for (let at = Math.max(0.6, r0), gap = 1.1 - 0.1 * (an - 2); at < T - 0.3; at += gap, gap = Math.max(0.45 - 0.035 * (an - 2), gap * (0.9 - 0.012 * (an - 2)))) push(at, 'thump', { k: at / T }); }
      // v11 item 6: the build-up 'shake' loop is gone: riser, thumps and the 3, 2, 1 count-in stay, and the dice only rattle when they are thrown
      countIn(push, T);
      if (b.ally) { push(T - 2.7, 'rattle', { dur: 1.0, seed: (b.n || 1) * 17, gain: 0.6 }); push(T - 1.6, 'clack', { big: false }); push(T - 1.55, 'sting', { variant: 'ally', bonus: b.ally.bonus }); if (b.ally.roll === 20) push(T - 1.5, 'nat20'); }      // v11 item 19: the ally's own die: a short rattle, the clack, a sting that grows with the bonus
      ps.forEach((p, k) => { push(p, 'rattle', { dur: roll, seed: (b.n || 1) * 31 + k }); if (k === 0) push(p, 'whoosh', { dir: 1, dur: 0.4, peak: 0.4 }); push(p + roll, 'clack', { big: k === n - 1 }); if (k < n - 1) push(p + roll + 0.1, 'buzz'); });
      push(ps[n - 1] + roll + 0.15, 'tick');
      if (b.nat) { push(b.resultAt - 0.1, natGood(b.nat) ? 'nat20' : 'nat1'); }
      // the result: a boom, the crowd, a sting for the winner and a falling one for the loser; then back to calm
      push(b.resultAt, 'impact', { big }); push(b.resultAt + 0.05, 'roar', { variant: b.nat && !natGood(b.nat) ? 'groan' : b.upset ? 'ooh' : 'cheer', big: big && !(b.nat && !natGood(b.nat)) });
      push(b.resultAt + 0.1, 'sting', { variant: 'win' }); push(b.resultAt + 0.45, 'sting', { variant: 'elim' });
      if (b.upset) push(b.resultAt + 0.2, 'sting', { variant: 'upset' });
      push(b.resultAt + 0.25, 'stamp', { good: true }); push(b.resultAt + 0.36, 'stamp', { good: false });
      push(b.resultAt + 0.8, 'mood', { level: MOOD.after });
      if (b.cliff) push(b.resultAt + 1.6, 'ping'); break; }
    case 'replay': {        // the same fight again, quickly: rattle, clack, the result; no tension build
      const n = b.pairs.length, roll = (b.resultAt - b.rollAt - (n - 1) * 0.8) / n, ps = Array.from({ length: n }, (_, j) => b.rollAt + j * (roll + 0.8));
      // v11 item 25: unmistakable. The tape stops at the start, the bed closes to a muffled low-pass for the whole replay, the dice rattle at half speed (the beat's times are the slow ones),
      // and at the end the bed opens again with a sting (back to live)
      push(0, 'tapestop', { dur: 0.85 }); push(0.05, 'lowpass', { on: true, hz: 700, dur: 0.3 }); push(0.05, 'mood', { level: MOOD.loud });
      push(Math.max(0.9, D - 0.5), 'lowpass', { on: false, dur: 0.25 }); push(Math.max(0.95, D - 0.55), 'sting', { variant: 'replay-end' });
      ps.forEach((p, k) => { push(p, 'rattle', { dur: roll, seed: (b.n || ref0(b)) * 31 + k }); push(p + roll, 'clack', { big: k === n - 1 }); if (k < n - 1) push(p + roll + 0.1, 'buzz'); });
      if (b.nat) push(b.resultAt - 0.1, natGood(b.nat) ? 'nat20' : 'nat1');
      push(b.resultAt, 'impact', { big: true }); push(b.resultAt + 0.05, 'roar', { variant: b.upset ? 'ooh' : 'cheer', big: true }); push(b.resultAt + 0.1, 'sting', { variant: 'win' });
      push(b.resultAt + 0.25, 'stamp', { good: true }); push(b.resultAt + 0.36, 'stamp', { good: false }); break; }
    case 'ballot': {        // chat is voting for a twist or for a flag to bring back
      push(0, 'sting', { variant: b.kind === 'revive' ? 'revive-call' : 'chaos' }); push(0.05, 'mood', { level: MOOD.ballot });
      push(0.4, 'whoosh', { dir: -1, dur: 0.45, peak: 0.35 }); (b.options || b.cands || []).slice(0, 5).forEach((_, k) => push(0.7 + k * 0.18, 'pop', { k: k * 1.5 }));
      hostsSpeech(); pips(); break; }
    case 'ballotResult': {  // loud on purpose
      const k = LOUD_KINDS[b.kind] || 'chaos'; push(0.05, 'mood', { level: MOOD.loud });
      push(0, 'impact', { big: true }); push(0.05, 'sting', { variant: k }); push(0.1, 'roar', { variant: 'cheer', big: true }); push(0.5, 'whoosh', { dir: 1, dur: 0.8, peak: 0.4 });
      hostsSpeech(); push(Math.max(0.5, D - 1), 'mood', { level: MOOD.break }); break; }
    case 'goal': push(0, 'sting', { variant: 'goal' }); push(0.05, 'mood', { level: MOOD.loud }); push(0.1, 'roar', { variant: 'cheer', big: false }); push(0.3, 'impact', { big: false }); break;
    case 'winner': {
      push(0, 'sting', { variant: 'winner' }); push(0, 'impact', { big: true }); push(0.1, 'roar', { variant: 'cheer', big: true, dur: 3.4 }); push(0.05, 'mood', { level: MOOD.finale }); push(0.4, 'whoosh', { dir: 1, dur: 1.2, peak: 0.3 });
      speech(out, b.lines, (l) => (l.side === 'a' ? b.champion : b.runnerUp)); push(D - 9, 'whoosh', { dir: -1, dur: 0.5, peak: 0.3 }); push(Math.max(3, D - 8), 'mood', { level: MOOD.wind }); break; }
    case 'cta': push(0, 'whoosh', { dir: 1, dur: 0.5, peak: 0.35 }); push(0.05, 'mood', { level: MOOD.wind }); push(0.3, 'sting', { variant: 'cta' }); push(Math.min(D - 1, 1.6), 'ping'); break;
    case 'longform': push(0, 'whoosh', { dir: -1, dur: 0.5, peak: 0.35 }); push(0.05, 'mood', { level: MOOD.calm }); push(0.25, 'sting', { variant: 'open' }); push(Math.min(D - 1, 1.2), 'ping'); break;
  }
  return out.sort((x, y) => x.at - y.at);
}
const ref0 = (b) => (b.ref || 1);

// plays cues on the show clock. addBeat(beat, startClock) queues a beat's cues; tick(clock) hands the due ones to the synth. A cue that is already more than 0.25 s late is skipped
// (a stall must not make a burst of old sounds). `audio` is what makeAudio returned; its ctx.currentTime is the audio clock.
export class AudioDirector {
  constructor(audio) { this.audio = audio; this.q = []; this.prevAct = null; this.prevType = null; this.played = 0; this.skipped = 0; }
  newRun() { this.prevAct = null; this.prevType = null; }
  addBeat(b, startClock) { for (const c of cuesOf(b, { prevAct: this.prevAct, prevType: this.prevType })) this.q.push({ ...c, at: startClock + c.at }); this.q.sort((x, y) => x.at - y.at); this.prevAct = b.act; this.prevType = b.type; }
  tick(clock, ahead = 0.12) {
    const ctx = this.audio.ctx;
    while (this.q.length && this.q[0].at <= clock + ahead) { const c = this.q.shift(), lag = c.at - clock; if (lag < -0.25) { this.skipped++; continue; } try { this.audio.play(c, ctx.currentTime + Math.max(0, lag) + 0.02); this.played++; } catch { this.skipped++; } }
  }
}
