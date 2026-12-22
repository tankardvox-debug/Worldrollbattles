// VIEW: turns the engine's beats into a plain screen state S for the stage to draw. Pure (no drawing, no DOM, no clock, no random),
// so the same beat and the same local time always give the same picture. The stage never sees the rules; this file never draws.
//   const v = new RunView({ roster });  v.add(beat) for each beat as the engine yields it;  v.stateAt(i, tl, ex)
// tl = seconds into beat i; ex = { t (wall clock, only for idle float and flicker), seed, sub, board (LIVE top-5 vote rows), voters, boost (live boost tally),
//   king (v12: the King of the Stream crown, from Crown.view), callouts (v12: the viewer call-outs), chatNote (a short warning while the chat is reconnecting), ballot (live ballot tally), preds (live top predictors), feed (chat feedback lines), toasts (welcomes), viewers (live count) }. Everything in ex is optional:
// without it the view falls back to the numbers the engine recorded in the beats, so a replay or a test render looks the same.
//
// PERMANENT ON SCREEN, every beat: S.band (the live TOP 5 next-fight vote board with its countdown, and the Top Predictors card), S.chrome (the next-fight timer in the
// corner), S.strip (how to play), S.hud (standings: still in, knocked out), S.feed (feedback for every chat message), S.goalPill (viewers and the next goal).
import { boostFor } from '../engine/chat.js';
import { natGood } from '../engine/duel.js';
// v11 item 20 (Advantage Day): one die becomes two side by side. AD = the two values rolled, keep = the index of the one that counts; the other fades once the dice have landed
const twin = (d0, AD, keep, landed) => [0, 1].map((m) => ({ ...d0, x: d0.x + (m ? 40 : -40), value: AD[m], scale: d0.scale * 0.8, seed: d0.seed + 5 * m, glow: m === keep ? d0.glow : 0, dim: m === keep ? d0.dim : (landed ? 1 : d0.dim), alpha: m === keep ? d0.alpha : d0.alpha * (landed ? 0.5 : 1) }));
import { flameSize, who as whoName, MIN_CALLS } from '../engine/engage.js';
import { voiceOf, setRoster, syllableTimes, typeTimeOf } from '../audio/voices.js';

export const LAYOUT = { XL: 1368, XR: 1732, XC: 1550, YB: 440, RB: 95, YDICE: 724, YSCORE: 832 };
// v11 item 19: where an ally stands: on the outer side of the ball it joins (a smaller ball, a tag 'ALLY' above it and its name below it)
export const ALLY_POS = { a: { x: 1226, y: 470, R: 40 }, b: { x: 1874, y: 470, R: 40 } };
export const COL = { a: [255, 176, 45], b: [96, 200, 255], gold: [255, 200, 66], teal: [96, 205, 190], coral: [236, 96, 68] };
export const STRIP = 'TYPE A COUNTRY TO VOTE   ·   TYPE A FIGHTER TO BOOST IT   ·   THE DICE DECIDE';
export const ACT_NO = { 'Opening Votes': 1, 'Round of 32': 2, 'Round of 16': 3, 'Quarter-finals': 4, 'Semi-finals': 5, 'The Final': 6, 'First Strikes': 2, 'The Midfield': 3, 'Last Eight': 4 };      // v11 item 21: six acts; the three old names stay as aliases so an old recording still plays
export const ACTS = 6;
// v11 item 25: the replay plays the roll at half speed. The beat's rollAt/resultAt are the SLOW times (what the show clock and the sounds follow); b.src holds the fight's own times, which the fight drawing needs.
// Before the roll the clock runs at normal speed through the last part of the build-up, between the two it runs at src.slow, and from the result on it is normal again (stamps and captions are not slowed).
export const replayWarp = (b, tl) => { const q = b.src; if (!q) return tl; if (tl < b.rollAt) return Math.max(0, q.rollAt - (b.rollAt - tl)); if (tl < b.resultAt) return q.rollAt + (tl - b.rollAt) * q.slow; return q.resultAt + (tl - b.resultAt); };
export const TENSION = { minor: 4, notable: 6, big: 8 };            // seconds of build-up before the roll (the format's TIER table)
// WHEN THE COUNTDOWN TO THE NEXT VOTE MAY SHOW. In a match-up and in a fight's build-up the only clock is the dice ("DICE ROLL IN", which reaches 0 the moment they fly). While they roll,
// and for COUNT_GAP s after the result lands (the stamps are fully in 0.6 s after resultAt, so that is a gap of about 1.4 s), a neutral word ("ROLLING", "RESULT") stands in the corner and
// the band keeps "VOTE ANY TIME". Only then does the countdown to the next vote start, counting what is left of the fight plus the break. The final has no next vote.
export const COUNT_GAP = 2.0;
// v11 item 12: ONE countdown on screen at a time. The corner chrome is the countdown everywhere, except in a vote, lobby or ballot beat, where the right-hand panel already carries the big clock bar:
// there the panel's bar is the one (the band's and the corner's are hidden), so a number is never drawn twice. A countdown that would show for less than MIN_COUNT seconds is not shown at all.
export const MIN_COUNT = 4;
export const CLOCK_PANELS = new Set(['lobby', 'tease', 'ballotChaos', 'ballotRevive']);     // the panels that draw the big clock bar
export function fightClock(b, tl) {
  const left = Math.max(0, b.duration - tl);
  if (b.type === 'matchup') return { kind: 'dice', label: 'DICE ROLL IN', secs: left + (TENSION[b.tier] || 4) };
  if (b.type !== 'fight') return null;
  if (tl < b.rollAt) return { kind: 'dice', label: 'DICE ROLL IN', secs: b.rollAt - tl };
  if (tl < b.resultAt) return { kind: 'status', label: 'THE DICE', status: 'ROLLING' };
  if (tl < b.resultAt + COUNT_GAP) return { kind: 'status', label: 'THE DICE', status: 'RESULT' };
  if (!b.final && b.nextIn && (b.duration - (b.resultAt + COUNT_GAP)) + b.nextIn >= MIN_COUNT) return { kind: 'next', label: b.nextLabel || 'VOTE CLOSES IN', secs: left + b.nextIn };
  return null;
}
const CHIP = { donation: { label: 'SUPER CHAT', col: 'gold' }, member: { label: 'NEW MEMBER', col: 'teal' }, gift: { label: 'GIFT MEMBERSHIPS', col: 'coral' }, sub: { label: 'NEW SUBSCRIBER', col: 'ice' } };
const REHOOK_TAG = { teaser: 'COMING UP', threat: 'DANGER', favourite: 'CROWD FAVOURITE', upset: 'UPSET WATCH' };
const PICK_CHIP = { votes: { text: 'CHOSEN BY CHAT', col: 'teal' }, half: { text: 'CHAT + D20 PICKED', col: 'gold' }, d20: { text: 'D20 PICKED', col: 'coral' }, twist: { text: 'CHAOS TWIST', col: 'coral' } };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sm = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const outCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
const range = (t, a, b) => clamp((t - a) / (b - a));
const hashStr = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const pickBy = (list, key) => list[Math.floor(hashStr(key) * list.length) % list.length];
const sign = (v) => (v > 0 ? '+' : '−') + Math.abs(v);

// speech: the film's ball "bop". While a ball speaks it squashes once per syllable blip (width x1.072, height x0.944, nudged up 3.75 px); silent balls float +-1.1 px on a 3 s period.
const PULSE = 0.066, SQX = 1.072, SQY = 0.944, SQDY = -3.75;
// A ball babbles one blip per syllable of its text, as fast as its voice goes (audio/voices.js), over the time the text takes to type. The squash and the sound are the same list.
export const blipsOf = (text, dur, who) => syllableTimes(text, dur, voiceOf(who));
export const typeTime = (l) => typeTimeOf(l.text, l.dur);
function motion(lines, who, tl, t) {
  let sq = 0;
  for (const l of lines) { if (l.who !== who || tl < l.at || tl >= l.at + typeTime(l) + 0.1) continue; for (const s0 of blipsOf(l.text, l.dur, who)) { const u = tl - (l.at + s0); if (u >= -1e-6 && u < PULSE) { sq = 1; break; } } if (sq) break; }
  const idle = 1.1 * Math.sin(2 * Math.PI * t / 3.0 + hashStr(who) * 6.2) - 0.5;
  return { dy: idle + sq * SQDY, sqx: 1 + sq * (SQX - 1), sqy: 1 + sq * (SQY - 1) };
}
const bubbleOf = (l, tl, pos) => {
  if (tl < l.at || tl >= l.at + l.dur || !pos) return null;
  const al = clamp((tl - l.at) / 0.1) * (1 - clamp((tl - (l.at + l.dur - 0.15)) / 0.15)), sc = 0.9 + 0.1 * outCubic((tl - l.at) / 0.16);
  return { text: l.text, x: clamp(pos.x, 1358, 1745), bottom: pos.y - pos.R - 9, who: l.who, R: pos.R, tailX: pos.x, k: clamp((tl - l.at) / typeTime(l)), alpha: al, scale: sc };
};

const FACE = {
  pre: ['angry', 'passiveangry', 'doubting', 'neutral', 'areyou', 'holdback', 'snapping'],
  nervous: ['worried', 'holdback', 'doubting', 'areyou', 'passiveangry'],
  roll: ['intrigued', 'takenaback', 'worried', 'neutral', 'shocked'],
  win: ['happy', 'grin', 'prettyhappy', 'mildhappy'],
  lose: ['sadconf', 'coolersad', 'worried', 'ohno', 'extrasad'],
};
// v11 items 15, 16, 18: what the how-to-play strip says changes with the stage. A forced last pair (and the final) has no vote; a limited pool says how many flags can be picked;
// after the winner is announced the vote is for the next game.
export const isForced = (b) => (b.type === 'standings' && !!b.forcedPair) || ((b.type === 'matchup' || b.type === 'fight') && (!!b.final || !!(b.pick && b.pick.how === 'last')));
export function stripOf(b) {
  if (b.type === 'winner' || b.type === 'replay' || b.type === 'cta' || b.type === 'longform') { const k = 'TYPE A COUNTRY TO VOTE FOR THE NEXT GAME'; return { text: `${k}   ·   THE DICE DECIDE`, keys: [k, 'THE DICE DECIDE'] }; }
  if (isForced(b)) { const k = 'NO VOTE ON THIS FIGHT'; return { text: `${k}   ·   TYPE A FIGHTER TO BOOST IT   ·   THE DICE DECIDE`, keys: [k, 'TYPE A FIGHTER TO BOOST IT', 'THE DICE DECIDE'] }; }
  if (b.poolMode === 'limited' && b.poolN >= 2) { const k = `TYPE ONE OF THE ${b.poolN} FLAGS TO VOTE`; return { text: `${k}   ·   TYPE A FIGHTER TO BOOST IT   ·   THE DICE DECIDE`, keys: [k, 'TYPE A FIGHTER TO BOOST IT', 'THE DICE DECIDE'] }; }
  return { text: STRIP, keys: ['TYPE A COUNTRY TO VOTE', 'TYPE A FIGHTER TO BOOST IT', 'THE DICE DECIDE'] };
}
// the beats that carry the next-fight vote's own countdown (the vote window ends when the break ends)
const NEXT_VOTE_BEATS = new Set(['vote', 'standings', 'rules']);

export class RunView {
  constructor({ roster, field = 32 }) {
    setRoster(roster);                                  // the voices are cast from each country's size and continent
    this.byId = new Map(roster.map((c) => [c.id, c])); this.total = field; this.beats = []; this.snaps = [];
    this.run = { out: [], field: null, fights: 0, mutator: null, lastWinner: null, defender: null, act: null, cam: { world: true }, voteEnd: null, voteLen: 0, board: [], pb: [], vw: null };
  }
  nm(id) { const c = this.byId.get(id); return c ? c.name : String(id); }
  add(b) {
    const r = this.run;
    if (b.type === 'open') { r.mutator = b.mutator || null; r.lastWinner = b.lastWinner || null; r.defender = b.defender || null; r.board = []; }
    const snap = { out: r.out.slice(), field: r.field, fights: r.fights, mutator: r.mutator, lastWinner: r.lastWinner, defender: r.defender, prevAct: r.act, prevType: r.lastType || null, prevCard: r.cardNo, camPrev: r.cam, voteEnd: r.voteEnd, voteLen: r.voteLen, board: r.board, pb: r.pb, vw: r.vw, prevHosts: r.hosts || null, prevPhase: r.lastPhase || null };
    // the vote countdown: the lobby ('open' and its vote beats) and then each break (standings, rules, vote) set it; a ballot has its own and must never leak into it
    if (b.voteEnd != null && (b.type === 'open' || NEXT_VOTE_BEATS.has(b.type))) { r.voteEnd = b.voteEnd; r.voteLen = b.voteLen || r.voteLen; }
    if (b.type === 'lock') { r.voteEnd = null; r.board = []; }
    if (b.type === 'vote' && b.board) r.board = b.board;
    if (b.type === 'fight') { r.out.push(b.loser); r.fights = b.n; }
    if (b.type === 'ballotResult' && b.revive) r.out = r.out.filter((id) => id !== b.revive);
    if (b.field) r.field = b.field.slice();                                 // the field is known once round 1 is complete: the map dims everything else from then on
    if (b.type === 'matchup' && b.round && b.round.no) r.cardNo = b.round.no;
    if (b.pb) r.pb = b.pb; if (b.vw) r.vw = b.vw;
    r.lastType = b.type; r.act = b.act; r.cam = b.type === 'matchup' || b.type === 'fight' || b.type === 'replay' ? { ids: [b.a, b.b], pad: 1.9, zmax: 6 } : { world: true };
    r.hosts = b.hosts || null; r.lastPhase = b.phase || null;
    this.beats.push(b); this.snaps.push(snap); return this.beats.length - 1;
  }

  stateAt(i, tl, ex = {}) {
    const b = this.beats[i], sn = this.snaps[i], t = ex.t ?? 0, fightish = b.type === 'matchup' || b.type === 'fight' || b.type === 'replay';
    const resultAt = b.type === 'fight' || b.type === 'replay' ? b.resultAt : Infinity, over = tl >= resultAt + 0.6;
    const field = b.field || sn.field;
    let outNow = b.type === 'fight' && over ? [...sn.out, b.loser] : sn.out;
    if (b.type === 'ballotResult' && b.revive) outNow = tl < 0.8 ? sn.out : sn.out.filter((id) => id !== b.revive);      // the resurrected flag comes back to life 0.8 s in (the snapshot still holds it as knocked out)
    const still = (field ? field.length : this.total) - outNow.length;
    const rd = b.round || null, rn = rd && rd.no, rLabel = b.type === 'replay' ? 'REPLAY' : !rd ? '' : rn ? `ROUND ${rn} OF ${rd.of}` : rd.name === 'COMEBACK' ? 'RESURRECTION' : 'WARM-UP';
    const rName = b.type === 'replay' ? String(b.label || 'REPLAY') : !rd ? '' : rn ? rd.name + (rd.pairs > 1 ? `  ${rd.pair}/${rd.pairs}` : '') : rd.name === 'COMEBACK' ? 'COMEBACK FIGHT' : rd.name;
    const hud = { actNo: ACT_NO[b.act] || 1, act: b.act, round: { label: rLabel, name: rName }, still, total: this.total, out: outNow.length, fight: b.type === 'replay' ? 'REPLAY' : fightish ? b.n : sn.fights, twist: sn.mutator ? sn.mutator.name : null };
    const S = {
      kind: b.type, beat: i, tl, t, hud, strip: stripOf(b).text, stripKeys: stripOf(b).keys,
      contIn: (b.type === 'vote' && sn.prevType === 'vote' && sn.prevPhase === (b.phase || null)) || (b.type === 'ballot' && b.part > 0), prevHosts: sn.prevHosts || null, contOut: (b.type === 'vote' && !!b.more) || (b.type === 'ballot' && b.part < b.parts - 1),   // 11 Dec flicker fix: a vote or ballot that goes on in the next beat keeps its panel, hosts and caption up across the beat boundary (no fade out and back in every 10 s)
      cam: { to: fightish ? { ids: [b.a, b.b], pad: 1.9, zmax: 6 } : { world: true }, from: sn.camPrev, tl, k: 1 },
      map: { field: field || null, dimA: b.field ? sm(range(tl, 0.2, 1.6)) : field ? 1 : 0, out: outNow, hot: {}, heat: {} },
      card: null, banner: null, bar: null, panel: { kind: b.type }, caption: null, confetti: null, flash: 0, crit: null, full: null, toasts: [],
    };
    // the vote countdown known to every beat (a ballot's own countdown takes over inside a ballot)
    const vEnd = b.type === 'ballot' ? b.voteEnd : b.voteEnd != null && (b.type === 'open' || NEXT_VOTE_BEATS.has(b.type)) ? b.voteEnd : sn.voteEnd, vLen = b.type === 'ballot' ? b.voteLen : (b.voteLen || sn.voteLen);
    if (vEnd != null && b.type !== 'lock' && b.type !== 'winner' && b.type !== 'replay' && b.type !== 'cta' && b.type !== 'longform') S.vote = { left: Math.max(0, vEnd - (b.t0 + tl)), frac: vLen ? clamp((vEnd - (b.t0 + tl)) / vLen) : 0, len: vLen || null };
    const fade = (a, c, e = 0.35) => sm(range(tl, a, a + e)) * (1 - sm(range(tl, c - e, c)));
    // round title card on the map: the first match-up of each round (not the comeback fight)
    if (b.type === 'matchup' && b.round && b.round.no && b.round.no !== sn.prevCard) {
      const q = b.round; S.card = { kicker: `ROUND ${q.no} OF ${q.of}`, name: q.name, sub: q.pairs === 1 ? 'TWO FLAGS LEFT' : `${q.pairs * 2} FLAGS  ·  ${q.pairs} FIGHTS`, a: fade(0, 2.6, 0.4), dim: 0.84 };
    }
    switch (b.type) {
      case 'open': this.open(S, b, sn, tl, t, fade); break;
      case 'rules': this.rules(S, b, tl, t); break;
      case 'standings': this.standings(S, b, tl, t, ex); break;
      case 'vote': this.vote(S, b, tl, ex); break;
      case 'lock': this.lock(S, b, sn, tl); break;
      case 'matchup': this.matchup(S, b, i, sn, tl, t, ex, fade); break;
      case 'fight': this.fight(S, b, sn, tl, t, ex); break;
      case 'replay': this.replay(S, b, sn, tl, t, ex); break;
      case 'ballot': this.ballot(S, b, tl, t, ex); break;
      case 'ballotResult': this.ballotResult(S, b, tl, t); break;
      case 'goal': this.goal(S, b, tl); break;
      case 'winner': this.winner(S, b, sn, tl, t); break;
      case 'cta': this.cta(S, b, tl, t); break;
      case 'longform': this.longform(S, b, tl); break;
    }
    // v11 item 25: the beat after a replay snaps back to live colours with a short white flash (the replay look has no fade-out, so the cut is unmistakable)
    if (sn.prevType === 'replay') S.flash = Math.max(S.flash || 0, 0.6 * (1 - range(tl, 0, 0.3)));
    S.band = this.band(S, b, sn, tl, ex);
    if (b.pool && b.pool.pick && !fightish) for (const id of b.pool.pick) if (!S.map.hot[id]) S.map.heat[id] = Math.max(S.map.heat[id] || 0, 0.28);          // v11 item 14: a soft glow on every flag that can be picked
    // the live top-5 also lights up the map (amber glow, brightest for the leader) whenever no fight is on it
    if (!fightish && b.type !== 'ballotResult') S.band.rows.forEach((r, k) => { if (!S.map.hot[r.id]) S.map.heat[r.id] = 1 - k * 0.16; });
    S.feed = (ex.feed || []).slice(-4);
    S.toasts = [...S.toasts, ...(ex.toasts || [])].slice(-3);
    S.callouts = (ex.callouts || []).slice(-2);                                                    // v12: the big viewer call-outs ("ADA BOOSTED FRANCE"); ex.callouts = [{ kind, text, sub, a }]
    const vw = ex.viewers != null ? { n: ex.viewers, goal: (b.vw || sn.vw || {}).goal || null } : b.vw || sn.vw || null;
    S.chatNote = ex.chatNote ? { text: String(ex.chatNote) } : null;                              // "CHAT RECONNECTING": the bridge lost the YouTube chat and is trying again
    S.goalPill = vw && Number.isFinite(vw.n) ? { n: vw.n, goal: vw.goal ? { viewers: vw.goal.viewers, name: vw.goal.name } : null } : null;
    S.support = b.support && tl >= b.support.at - 0.1 && tl < b.support.at + Math.max(3, b.support.dur) + 0.3 ? { kind: b.support.kind, a: fade2(tl, b.support.at - 0.1, b.support.at + Math.max(3, b.support.dur), 0.3) } : null;      // v11 item 22: a small icon (thumb, bell, arrow) for the 3 s or more a like / subscribe / share line plays
    S.chrome = this.chrome(S, b, sn, tl, ex);
    return S;
  }

  // v11 item 14: the pool, as flags in a grid. 'pick' = still to be drawn this round (bright, can be voted for), 'through' = won this round (a tick, back next round), 'out' = knocked out this round (dim), 'fight' = in the pair on screen.
  poolView(pool) {
    if (!pool || !pool.field || pool.field.length < 2) return null; const has = (a, id) => a && a.includes(id), st = (id) => (has(pool.pick, id) ? 'pick' : has(pool.fight, id) ? 'fight' : has(pool.through, id) ? 'through' : has(pool.out, id) ? 'out' : 'pick');
    return { head: pool.pick.length ? `PICK FROM THESE ${pool.pick.length}` : 'EVERY FLAG IS DRAWN', n: pool.pick.length, round: pool.round, cells: pool.field.map((id) => ({ id, name: this.nm(id), state: st(id) })), throughLabel: 'THROUGH, BACK NEXT ROUND' };
  }

  // The permanent band at the bottom of the map: the live TOP 5 of the next-fight vote (the opening vote in the lobby), its countdown, and the Top Predictors card.
  band(S, b, sn, tl, ex) {
    const lobby = b.type === 'open' || (b.type === 'vote' && b.phase === 'lobby'), ended = b.type === 'winner' || b.type === 'replay' || b.type === 'cta' || b.type === 'longform';
    const raw = ex.board || (b.type === 'vote' && b.board ? b.board : sn.board) || [];
    let rows = raw.slice(0, 5).map((r) => ({ id: r.id, name: this.nm(r.id), n: r.n }));
    let closes = null, title = lobby ? 'OPENING VOTE  ·  TOP 5' : b.type === 'vote' && b.challenge ? 'CHALLENGER VOTE  ·  TOP 5' : 'NEXT FIGHT VOTE  ·  TOP 5', closesLabel = 'CLOSES IN', empty = null;
    const left = Math.max(0, b.duration - tl);
    // v11 item 12: the band carries no clock (the corner chrome, or the panel's clock bar in a vote, lobby or ballot beat, is the one countdown); it says VOTE ANY TIME instead
    // a forced last pair (nobody left to vote between) and the final have no vote: the band says so and shows the two flags
    const fp = b.type === 'standings' && b.forcedPair ? b.forcedPair : (b.type === 'matchup' || b.type === 'fight') && b.final ? [b.a, b.b] : null;
    if (fp) { rows = fp.filter(Boolean).map((id) => ({ id, name: this.nm(id), n: '' })); title = b.final || (b.round && b.round.name === 'THE FINAL') ? 'THE FINAL  ·  NO VOTE' : 'LAST PAIR  ·  NO VOTE'; }
    let card = null;
    if (b.type === 'standings' && b.forcedPair && b.forcedPair.filter(Boolean).length === 2) {                // v11 item 15: no vote, so no vote board: a NEXT FIGHT card with the two flags
      const [x, y] = b.forcedPair.filter(Boolean), fin = !!(b.round && b.round.name === 'THE FINAL');
      rows = []; card = { title: fin ? 'THE FINAL' : 'NEXT FIGHT', line: fin ? 'The final. Two flags left. No vote.' : 'The last two of the round. No vote.', a: { id: x, name: this.nm(x) }, b: { id: y, name: this.nm(y) } };
    }
    if (ended) { const live = ex.board || b.board || []; rows = live.slice(0, 5).map((r) => ({ id: r.id, name: this.nm(r.id), n: r.n })); closes = null; title = 'NEXT GAME VOTE  ·  TOP 5'; empty = ['TYPE A COUNTRY TO VOTE', 'FOR THE NEXT GAME']; }   // v11 item 18: the vote for the next game opens when the winner is announced
    else if (!rows.length && !fp && b.poolMode === 'limited' && b.poolN >= 2) empty = [`TYPE ONE OF THE ${b.poolN} FLAGS`, 'NO VOTES YET'];
    const hint = fp ? '' : 'VOTE ANY TIME';
    let preds = ex.preds || b.pb || sn.pb || [];
    if (b.type === 'fight') preds = tl < b.resultAt + 0.3 ? b.pbPrev || [] : b.pb || [];     // the roll is not over: the new points must not give the result away
    const call = b.type === 'matchup' && left > 0.05;
    return { kind: lobby ? 'lobby' : 'next', label: lobby ? 'OPENING VOTE' : 'NEXT FIGHT VOTE', title, closesLabel, hint, empty, rows, closes, card, voters: ex.voters ?? (b.type === 'vote' ? b.slots : null), king: ex.king || null, preds: preds.slice(0, 3).map((p) => ({ name: p.name, points: p.points, correct: p.correct, made: p.made, ok: p.made == null || p.made >= MIN_CALLS })), call };   // ok: enough calls (3) to be the top predictor; the board greys out the rest
  }

  // The corner chrome: the run seed (proof each stream is a fresh run) and the countdown to the next thing a viewer would call a fight. It only uses what is already known
  // (the beat on screen, the vote countdown, the break length the fight carries), because later beats are made just in time.
  chrome(S, b, sn, tl, ex) {
    const left = Math.max(0, b.duration - tl);
    let label = null, secs = 0, status = null;
    switch (b.type) {
      case 'open': label = 'VOTE CLOSES IN'; secs = S.vote ? S.vote.left : left; break;
      case 'vote': case 'ballot': break;                                         // the panel's own clock bar is the countdown here
      case 'standings': case 'rules': label = b.nextLabel || 'VOTE CLOSES IN'; secs = S.vote ? S.vote.left : left; break;
      case 'lock': label = 'FIRST FIGHT IN'; secs = left; break;
      case 'matchup': case 'fight': { const c = fightClock(b, tl); if (c) { label = c.label; secs = c.secs || 0; status = c.status || null; } break; }
      case 'ballotResult': label = 'NEXT FIGHT IN'; secs = left; if (b.kind !== 'chaos') label = null; break;
      case 'longform': label = 'NEXT RUN IN'; secs = left; break;
      case 'replay': label = 'NOW SHOWING'; status = 'REPLAY'; break;                 // v11 item 25: the corner clock says REPLAY
    }
    if (label && !status && ((b.type === 'lock' || b.type === 'ballotResult' || b.type === 'longform') ? b.duration : S.vote ? S.vote.len ?? 1e9 : 1e9) < MIN_COUNT) label = null;    // never a countdown for a moment shorter than MIN_COUNT
    return { seed: null, label, secs, status, sub: ex.sub || 0 };      // v11 item 7: no seed on screen      // status: a word in place of the clock ("ROLLING", "RESULT")
  }

  open(S, b, sn, tl, t, fade) {
    S.card = { kicker: 'LIVE NOW', name: 'LAST FLAG STANDING', sub: 'CHAT PICKS  ·  THE DICE DECIDE', a: fade(0.2, 6.2, 0.6), dim: 0.7 };
    const lw = b.defender && this.byId.get(b.defender) ? b.defender : b.lastWinner && this.byId.get(b.lastWinner) ? b.lastWinner : null;
    S.panel = { kind: 'title', a: sm(range(tl, 0, 0.6)), spin: sm(range(tl, 0.2, 2.6)), lastWinner: lw, lastWinnerLabel: b.defender ? 'DEFENDING CHAMPION' : 'LAST WINNER', lastWinnerName: lw ? this.nm(lw) : null, twist: b.mutator ? { name: b.mutator.name.toUpperCase(), text: b.mutator.caption } : null, tl, t };
    if (lw) S.map.hot[lw] = { glow: fade(0.4, 2.4, 0.4), outline: COL.gold, tint: [255, 200, 66, 0.2 * fade(0.4, 2.4, 0.4)] };
    S.caption = { text: b.caption, alpha: fade(1.0, 7.6, 0.5) };
  }

  // two host balls (the most-voted or most-talked-about countries) with the lines of this beat; POS = where each stands and how big
  hostBlock(b, tl, t, POS, quiet = false, keep = null) {
    const hosts = b.hosts || [], lines = (b.lines || []).map((l) => ({ ...l, who: l.side === 'a' ? hosts[0] : hosts[1] })), balls = [], bubbles = [];
    hosts.slice(0, 2).forEach((id, k) => {
      if (!id || !POS[k]) return; const m = motion(lines, id, tl, t), talking = lines.some((l) => l.who === id && tl >= l.at && tl < l.at + l.dur);
      balls.push({ id, name: this.nm(id), x: POS[k].x, y: POS[k].y, R: POS[k].R, face: talking ? 'happy' : pickBy(FACE.win, id + k), gx: k ? -1 : 1, ...m, alpha: keep && keep.includes(id) ? 1 : sm(range(tl, 0.1, 0.6)) });   // a host ball that was already on screen in the previous beat stays; only a NEW host fades in
    });
    if (!quiet) for (const l of lines) { const k = l.side === 'a' ? 0 : 1, bb = bubbleOf(l, tl, POS[k]); if (bb) bubbles.push({ ...bb, maxW: 430 }); }
    return { balls, bubbles, lines };
  }

  rules(S, b, tl, t) {
    const hb = this.hostBlock(b, tl, t, [{ x: 1318, y: 800, R: 46 }, { x: 1784, y: 800, R: 46 }]);
    S.panel = { kind: 'rules', rows: b.rows, a: sm(range(tl, 0, 0.5)), tl, hosts: hb };
    S.caption = { text: 'How it works: chat votes, the dice decide.', alpha: sm(range(tl, 0.4, 0.8)) * (1 - sm(range(tl, b.duration - 0.5, b.duration))) };
  }

  // the break after a fight: who won, who is out, how many are left, who is on fire, with two hosts commenting
  standings(S, b, tl, t, ex) {
    const hb = this.hostBlock(b, tl, t, [{ x: 1318, y: 820, R: 44 }, { x: 1784, y: 820, R: 44 }]);
    S.panel = { kind: 'standings', header: ['STANDINGS', b.upset ? 'UPSET' : 'AFTER THE FIGHT'], a: sm(range(tl, 0, 0.45)), tl, still: S.hud.still, total: b.total,
      winner: b.winner ? { id: b.winner, name: this.nm(b.winner) } : null, loser: b.loser ? { id: b.loser, name: this.nm(b.loser) } : null, upset: b.upset,
      streaks: (b.streaks || []).map((s) => ({ id: s.id, name: this.nm(s.id), n: s.n, flame: flameSize(s.n) })), out: (b.out || []).slice(-6).reverse(), hosts: hb, left: S.vote ? S.vote.left : 0, pool: this.poolView(b.pool) };
    if (b.winner) S.map.hot[b.winner] = { label: true, glow: sm(range(tl, 0, 0.5)), outline: COL.gold, tint: [...COL.gold, 0.2] };
    const fpTxt = b.forcedPair && b.forcedPair.length === 2 ? `Last pair of the round, no vote: ${this.nm(b.forcedPair[0])} v ${this.nm(b.forcedPair[1])}.` : null;
    S.caption = { text: fpTxt || (b.winner ? `${this.nm(b.winner)} wins. ${S.hud.still} flags still in.` : `${S.hud.still} flags still in.`), alpha: sm(range(tl, 0.3, 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))) };
    if (b.forcedPair) S.panel.forced = b.forcedPair.filter(Boolean).map((id) => ({ id, name: this.nm(id) }));
  }

  // lobby: the countdown, a card that changes every beat (how to play, the Hall of Champions, the defending champion, viewer goals), and two hosts; the live board is the band
  vote(S, b, tl, ex) {
    const t = ex.t ?? 0, thanks = b.thanks || [];
    const POS = b.phase === 'lobby' ? [{ x: 1318, y: 815, R: 48 }, { x: 1784, y: 815, R: 48 }] : [{ x: 1318, y: 815, R: 48 }, { x: 1784, y: 815, R: 48 }];
    const hb = this.hostBlock(b, tl, t, POS, false, S.contIn ? S.prevHosts : null), lines = hb.lines;
    let chip = null;
    if (thanks.length) {
      const cur = thanks.find((th) => tl >= th.at - 0.25 && tl < th.end + 0.45), lab = (th) => (th.kind === 'gift' && th.gifts ? `GIFTED ${th.gifts} MEMBERSHIP${th.gifts === 1 ? '' : 'S'}` : th.kind === 'sub' && th.count > 1 ? 'NEW SUBSCRIBERS' : CHIP[th.kind].label);
      chip = cur ? { col: CHIP[cur.kind].col, label: lab(cur), who: cur.who, big: cur.big, a: sm(range(tl, cur.at - 0.25, cur.at)) * (1 - sm(range(tl, cur.end + 0.1, cur.end + 0.45))) } : null;
    }
    hb.chip = chip;
    const left = (S.vote || { left: 0 }).left, frac = (S.vote || { frac: 0 }).frac;
    if (b.phase === 'lobby') {
      const card = b.lobby ? { ...b.lobby, a: sm(range(tl, 0.2, 0.7)) * (1 - sm(range(tl, b.duration - 0.6, b.duration))), rows: b.lobby.kind === 'hall' ? b.lobby.rows.map((r) => ({ ...r, name: this.nm(r.champion), pred: r.predictor ? `${whoName(r.predictor)} ${r.points != null ? r.points + ' PTS' : r.correct + ' RIGHT'}` : null })) : b.lobby.kind === 'defender' ? b.lobby.rows : b.lobby.rows, champion: b.lobby.champion ? { id: b.lobby.champion, name: this.nm(b.lobby.champion) } : null } : null;
      S.panel = { kind: 'lobby', a: S.contIn ? 1 : sm(range(tl, 0, 0.4)), tl, left, frac, card, hosts: hb, voters: ex.voters ?? b.slots ?? 0 };
      S.caption = { text: 'Type a country name. The top two in the TOP 5 fight first.', alpha: (S.contIn ? 1 : sm(range(tl, 0.3, 0.7))) * (S.contOut ? 1 : 1 - sm(range(tl, b.duration - 0.5, b.duration))) };
    } else {
      const raw = ex.board || b.board || [], ch = b.challenge && this.byId.get(b.challenge) ? b.challenge : null;
      // the defending champion's fight: the champion is fixed on the left, the top-voted country is its challenger
      const top = ch ? [{ id: ch, name: this.nm(ch), n: 'DEFENDER' }, ...raw.slice(0, 1).map((r) => ({ id: r.id, name: this.nm(r.id), n: r.n }))] : raw.slice(0, 2).map((r) => ({ id: r.id, name: this.nm(r.id), n: r.n }));
      // when the two hosts ARE the two leaders (they usually are), they stand where the preview flags are and do the talking themselves
      if (top.length >= 2 && (b.hosts || []).length === 2 && b.hosts.every((id) => top.some((r) => r.id === id))) {
        const PV = b.pool && !ch ? [{ x: 1390, y: 626, R: 44 }, { x: 1712, y: 626, R: 44 }] : [{ x: 1390, y: 560, R: 64 }, { x: 1712, y: 560, R: 64 }]; const h2 = this.hostBlock(b, tl, t, b.hosts.map((id) => PV[top.findIndex((r) => r.id === id)]), false, S.contIn ? S.prevHosts : null);
        h2.inPreview = true; h2.chip = null; Object.assign(hb, h2);
      }
      S.panel = { kind: 'tease', a: S.contIn ? 1 : sm(range(tl, 0, 0.4)), tl, left, frac, top, challenge: !!ch, hosts: hb, voters: ex.voters ?? b.slots ?? 0, pool: this.poolView(b.pool) };
      S.caption = { text: top.length >= 2 ? `If the vote ended now: ${top[0].name} vs ${top[1].name}.` : ch ? 'Type a country name to pick the champion\'s challenger.' : b.pool ? `Type one of the ${b.pool.pick.length} flags on screen. The top two fight.` : 'Type a country name to back it. The top two fight.', alpha: (S.contIn ? 1 : sm(range(tl, 0.3, 0.7))) * (S.contOut ? 1 : 1 - sm(range(tl, b.duration - 0.5, b.duration))) };
    }
    void lines;
  }

  // the opening vote has closed: the top two in the TOP 5 are the first fight
  lock(S, b, sn, tl) {
    const pair = [b.a, b.b].map((id, k) => ({ id, name: this.nm(id), n: (b.pick && b.pick.votes ? b.pick.votes[k] : 0) || 0 }));
    pair.forEach((q, k) => { const a = sm(range(tl, 0.25 + k * 0.2, 0.9 + k * 0.2)); S.map.hot[q.id] = { label: true, glow: a, outline: k ? COL.b : COL.a, tint: [...(k ? COL.b : COL.a), 0.18 * a] }; });
    S.panel = { kind: 'closed', a: sm(range(tl, 0, 0.4)), tl, pair, how: b.pick ? b.pick.how : 'votes', left: b.left, rounds: b.round ? b.round.of : 5, fights: b.round ? b.round.pairs : 0, mutator: b.mutator, defender: b.defender ? { id: b.defender, name: this.nm(b.defender) } : null };
    S.caption = { text: b.caption, alpha: sm(range(tl, 0.8, 1.3)) * (1 - sm(range(tl, b.duration - 0.5, b.duration))) };
  }

  // balls, bubbles, names, flames, badges: shared by the match-up and the fight
  duelBase(S, b, tl, t, faces, extra = {}) {
    const { XL, XR, YB, RB } = LAYOUT, lines = (b.lines || []).map((l) => ({ ...l, who: l.side === 'a' ? b.a : l.side === 'b' ? b.b : l.speaker }));
    const intro = b.type === 'matchup' ? sm(range(tl, 0, 0.55)) : 1;
    const balls = [], streaks = extra.streaks || b.streaks || { a: 0, b: 0 }, badges = b.badges || { a: [], b: [] };
    for (const [side, x] of [['a', XL], ['b', XR]]) {
      const id = side === 'a' ? b.a : b.b, m = motion(lines, id, tl, t), st = (extra.state || {})[side] || {}, n = streaks[side] || 0;
      balls.push({ id, side, x, y: YB, R: RB, face: faces[side], gx: side === 'a' ? 1 : -1, ...m, alpha: clamp(intro * 1.4), s: (0.7 + 0.3 * outCubic(intro)) * (st.scale || 1), tint: st.tint, nameY: 588 + (st.nameDy || 0), dy: m.dy + (st.dy || 0), dx: st.dx || 0, sweat: !!st.sweat, flame: flameSize(n), streak: n, badge: (badges[side] || [])[0] || null });
    }
    if (b.ally) {       // v11 item 19: the ally walks in beside its side during the first second of the match-up and stays for the whole fight
      const q = b.ally, P = ALLY_POS[q.side], e = outCubic(range(tl, 0.25, 0.95)) * (b.type === 'matchup' ? 1 : 1) || 0, dir = q.side === 'a' ? -1 : 1, m = motion(lines, q.id, tl, t), walk = b.type === 'matchup' ? 1 - e : 0;
      balls.push({ id: q.id, side: 'ally', x: P.x + dir * 110 * walk, y: P.y, R: P.R, face: faces.ally || 'neutral', gx: q.side === 'a' ? 1 : -1, ...m, dy: (m.dy || 0) - 8 * Math.abs(Math.sin(walk * 9)) * (walk > 0 ? 1 : 0), alpha: b.type === 'matchup' ? clamp(e * 1.6) : 1, s: (extra.allyScale || 1), tint: extra.allyTint, nameY: P.y + P.R + 40, nameW: 150, tag: 'ALLY', sweat: !!extra.allySweat });
    }
    const bubbles = [], pos = (who) => (who === b.a ? { x: XL, y: YB, R: RB } : who === b.b ? { x: XR, y: YB, R: RB } : null);
    for (const l of lines) {
      if (l.side === 'x') {       // v11 item 19: the ally speaks from its own ball (a bubble above it), not from the side box the bystander uses
        if (b.ally && l.who === b.ally.id) { const P = ALLY_POS[b.ally.side], bb = bubbleOf(l, tl, { x: P.x, y: P.y, R: P.R }); if (bb) bubbles.push({ ...bb, x: b.ally.side === 'a' ? 1440 : 1690, bottom: 352, tailX: balls.find((q) => q.side === 'ally').x }); }
        continue;
      }
      const bb = bubbleOf(l, tl, pos(l.who)); if (bb) bubbles.push(bb);
    }
    let bystander = null;
    for (const l of lines) if (l.side === 'x' && !(b.ally && l.who === b.ally.id) && tl >= l.at - 0.3 && tl < l.at + l.dur + 0.2) { const m = motion(lines, l.who, tl, t), a = sm(range(tl, l.at - 0.3, l.at)) * (1 - sm(range(tl, l.at + l.dur, l.at + l.dur + 0.2))); bystander = { id: l.who, name: this.nm(l.who), text: l.text, k: clamp((tl - l.at) / typeTime(l)), a, ...m }; }
    return { balls, bubbles, bystander, A: this.nm(b.a), B: this.nm(b.b) };
  }

  matchup(S, b, i, sn, tl, t, ex, fade) {
    const FRIENDLY = ['happy', 'prettyhappy', 'mildhappy'], faces = b.friends ? { a: pickBy(FRIENDLY, b.a + b.n), b: pickBy(FRIENDLY, b.b + b.n + 'b') } : { a: pickBy(FACE.pre, b.a + b.n), b: pickBy(FACE.pre, b.b + b.n + 'b') };
    if (b.ally) faces.ally = pickBy(FRIENDLY, b.ally.id + b.n + 'y');
    const base = this.duelBase(S, b, tl, t, faces);
    // the live boost tally. In live mode the host passes ex.boost; in a replay it is rebuilt from the vote the engine recorded on the next beat
    let votes = ex.boost;
    if (!votes) { const nx = this.beats[i + 1]; const fin = nx && nx.type === 'fight' && nx.n === b.n ? nx.boost.votes : { a: 0, b: 0 }, pr = sm(range(tl, 0.8, b.duration - 0.4)); votes = { a: Math.round(fin.a * pr), b: Math.round(fin.b * pr) }; }
    const bf = boostFor(votes.a, votes.b);
    S.map.hot[b.a] = { label: true, glow: sm(range(tl, 0.2, 0.9)), outline: COL.a, tint: [...COL.a, 0.16 * sm(range(tl, 0.2, 0.9))] };
    S.map.hot[b.b] = { label: true, glow: sm(range(tl, 0.2, 0.9)), outline: COL.b, tint: [...COL.b, 0.16 * sm(range(tl, 0.2, 0.9))] };
    const left = Math.max(0, b.duration - tl), pk = b.pick ? PICK_CHIP[b.pick.how] || null : null;
    S.panel = { kind: 'matchup', header: [`FIGHT ${b.n}${b.final ? ' · THE FINAL' : b.tier === 'notable' ? ' · BIG ONE' : ''}`, left > 0.05 ? `BOOST OPEN · ${Math.ceil(left)}S` : 'LOCKED'],
      balls: base.balls, bubbles: base.bubbles, bystander: base.bystander, vs: sm(range(tl, 0.35, 0.8)), names: [base.A, base.B], left, secs: Math.ceil(left), frac: left / b.duration,
      tug: { votes, boost: bf, a: base.A, b: base.B, left, frac: left / b.duration, a1: sm(range(tl, 0.5, 1.0)), tiers: [[1, 'ANY LEAD'], [2, 'LEAD 5 + 70%'], [3, 'LEAD 12 + 80%']], key: b.n }, rematch: !!b.rematch,
      friends: b.friends ? { label: b.friends.label, a: sm(range(tl, 0.4, 0.9)) * (1 - sm(range(tl, b.duration - 0.5, b.duration))) } : null,
      pickChip: pk ? { ...pk, a: sm(range(tl, 0.5, 1.0)) * (1 - sm(range(tl, 6.5, 7.5))), n: b.pick.votes } : null,
      twist: b.twist ? { name: b.twist.name, a: sm(range(tl, 0.3, 0.8)) } : null };
    if (b.twist) S.banner = { tag: 'CHAOS', text: `${b.twist.name}: ${b.twist.text}`, a: fade2(tl, 0.8, Math.min(b.duration - 0.4, 9)) };
    else if (b.rehook) S.banner = { tag: REHOOK_TAG[b.rehook.type] || 'WATCH', text: b.rehook.text, a: fade2(tl, 0.9, b.duration - 0.4) };
    S.caption = { text: b.final ? 'The final. Two flags left.' : `${base.A} vs ${base.B}`, alpha: sm(range(tl, 0.3, 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: !!b.final };
  }

  fight(S, b, sn, tl, t, ex) {
    const { XL, XR, YDICE, YSCORE } = LAYOUT, n = b.pairs.length, roll = (b.resultAt - b.rollAt - (n - 1) * 0.8) / n, ps = Array.from({ length: n }, (_, j) => b.rollAt + j * (roll + 0.8));
    const res = tl >= b.resultAt, W = b.winner, L = b.loser, aWins = W === b.a, win = aWins ? 'a' : 'b', lose = aWins ? 'b' : 'a';
    const rolling = tl >= b.rollAt - 0.1 && !res, tension = !rolling && !res && tl < b.rollAt - 0.1;
    const faces = { a: 'angry', b: 'angry' }, resP = sm(range(tl, b.resultAt, b.resultAt + 0.5));
    for (const s of ['a', 'b']) {
      const id = s === 'a' ? b.a : b.b, isW = id === W;
      faces[s] = res ? (isW ? (b.nat && b.nat.who === s && natGood(b.nat) ? 'grin' : pickBy(FACE.win, id + b.n)) : (b.nat && b.nat.who === s && !natGood(b.nat) ? 'dead' : pickBy(FACE.lose, id + b.n))) : rolling ? pickBy(FACE.roll, id + b.n + 'r') : tension && tl > b.rollAt * 0.45 ? pickBy(FACE.nervous, id + b.n + 'n') : pickBy(FACE.pre, id + b.n + (s === 'b' ? 'b' : ''));
    }
    // tension: both balls tremble more and more, sweating, while the dice hover above them
    const shake = tension ? clamp((tl - 0.6) / Math.max(1, b.rollAt - 0.6)) : 0, trem = (k) => ({ dx: shake * 3.2 * Math.sin(t * 38 + k * 2.1), dy: shake * 2.2 * Math.sin(t * 31 + k) });
    const state = { a: tension ? { ...trem(0), sweat: shake > 0.4 } : {}, b: tension ? { ...trem(1), sweat: shake > 0.4 } : {} };
    // v11 item 19: the ally's own die: it hovers face down from 0.6 s, is thrown at rollAt - 2.7 (1.1 s in the air), lands at rollAt - 1.6 and sets the bonus. The ally cheers or groans in the result.
    const AL = b.ally ? { t0: b.rollAt - 2.7, land: b.rollAt - 1.6, q: b.ally } : null, allyWon = !!(AL && res && win === AL.q.side);
    if (AL) faces.ally = res ? (allyWon ? pickBy(FACE.win, AL.q.id + b.n + 'w') : pickBy(FACE.lose, AL.q.id + b.n + 'l')) : rolling ? 'shocked' : tension && tl > b.rollAt * 0.45 ? pickBy(FACE.nervous, AL.q.id + b.n + 'n') : pickBy(['happy', 'prettyhappy', 'mildhappy'], AL.q.id + b.n + 'y');
    const allyAt = AL && tl >= AL.land;
    // a critical roll (natural 20 or 1): slow motion is in the timings; the ball that rolled it swells and the camera pushes in
    const crit = b.nat ? { side: b.nat.who, good: natGood(b.nat), p: sm(range(tl, b.resultAt - 0.9, b.resultAt + 0.3)) * (1 - sm(range(tl, b.resultAt + 2.4, b.resultAt + 3.4))) } : null;
    if (res) { state[win] = { scale: 1 + 0.06 * resP, ...(state[win] || {}) }; state[lose] = { scale: 1 - 0.08 * resP, tint: [24, 12, 26, 0.5 * resP], dy: 6 * resP, sweat: false }; }
    if (crit && crit.p > 0) { const s = state[crit.side] || (state[crit.side] = {}); s.scale = (s.scale || 1) * (1 + 0.16 * crit.p); }
    const after = res ? { a: b.streaksAfter && b.streaksAfter[b.a] != null ? b.streaksAfter[b.a] : 0, b: b.streaksAfter && b.streaksAfter[b.b] != null ? b.streaksAfter[b.b] : 0 } : b.streaks;
    const base = this.duelBase(S, b, tl, t, faces, { state, streaks: after, allyScale: AL && res ? (allyWon ? 1.08 : 0.94) : 1, allyTint: AL && res && !allyWon ? [24, 12, 26, 0.4 * resP] : null, allySweat: !!(AL && tension && shake > 0.5 && !allyAt) });
    if (res && b.badgeNew) { const bl = base.balls.find((x) => x.id === b.badgeNew); if (bl && tl >= b.resultAt + 0.9) bl.badge = 'GIANT KILLER'; }
    // dice (numbers only appear once a roll has finished); during the build-up they hover and shake above each ball, face down
    const dice = []; let pill = null, jj = 0; for (let k = 0; k < n; k++) if (tl >= ps[k]) jj = k;
    const diceEnd = b.resultAt + 3.0;
    if (tension && tl > 0.35) {
      const al = sm(range(tl, 0.35, 1.0));
      for (const [side, x] of [['a', XL], ['b', XR]]) { const id = side === 'a' ? b.a : b.b, c = shake, jx = c * 4 * Math.sin(t * 43 + (side === 'a' ? 0 : 1.7)), jy = c * 3 * Math.sin(t * 37 + (side === 'a' ? 2 : 0.4)); dice.push({ id, x: x + jx, y: YDICE - 14 + 6 * Math.sin(t * 2.6 + (side === 'a' ? 0 : 1)) + jy, value: 20, p: 0, numA: 0, alpha: al * 0.95, glow: 0, dim: 0, scale: 0.92 + 0.1 * c, seed: 3 + (side === 'a' ? 0 : 6) + (id.charCodeAt(0) % 7) }); }
      if (b.adv) { const aid = b.adv.side === 'a' ? b.a : b.b, ix = dice.findIndex((d) => d.id === aid); if (ix >= 0) dice.splice(ix, 1, ...twin(dice[ix], [20, 20], 0, false)); }      // v11 item 20: Advantage Day, two face-down dice for the smaller country
    }
    if (AL && tl > 0.6 && tl < diceEnd + 0.3) {
      const P = ALLY_POS[AL.q.side], thrown = tl >= AL.t0, p = clamp((tl - AL.t0) / 1.1), arc = Math.sin(Math.PI * (thrown ? p : 0)), settled = tl >= AL.land;
      dice.push({ id: AL.q.id, x: P.x, y: P.y - P.R - 84 - 50 * arc + (thrown ? 0 : 5 * Math.sin(t * 2.6)), value: thrown ? AL.q.roll : 20, p: thrown ? p : 0, numA: settled ? clamp((tl - AL.land) / 0.14) : 0, alpha: sm(range(tl, 0.6, 1.1)) * (1 - sm(range(tl, b.resultAt - 0.3, b.resultAt + 0.2))), glow: settled && AL.q.bonus === 3 ? 1 : 0, scale: 0.62 * (1 - 0.15 * arc), seed: 91 + (AL.q.id.charCodeAt(0) % 7), size: 76 });
    }
    if (tl >= ps[0] - 0.12 && tl < diceEnd + 0.3) {
      const p = clamp((tl - ps[jj]) / roll), before = tl < ps[jj], al = clamp((tl - (ps[0] - 0.12)) / 0.12) * (1 - clamp((tl - diceEnd) / 0.3)), arc = Math.sin(Math.PI * (before ? (jj > 0 ? 1 : 0) : p)), y = YDICE - 62 * arc;
      const pr = b.pairs[jj], settled = !before && p >= 1, last = jj === n - 1, wd = pr[0] > pr[1] ? 'a' : 'b'; void wd;
      for (const [side, x] of [['a', XL], ['b', XR]]) {
        const v = before && jj > 0 ? b.pairs[jj - 1][side === 'a' ? 0 : 1] : pr[side === 'a' ? 0 : 1], id = side === 'a' ? b.a : b.b, isW = res && id === W, isL = res && id !== W;
        dice.push({ id, x, y, value: v, p: before ? (jj > 0 ? 1 : 0) : p, numA: before ? (jj > 0 ? 1 : 0) : settled ? clamp((tl - (ps[jj] + roll)) / 0.14) : 0, alpha: al, glow: isW ? 1 : 0, dim: isL || (settled && !last) ? 1 : 0, scale: (isW ? 1.06 : isL ? 0.92 : 1) * (1 - 0.3 * arc), seed: 3 + jj * 11 + (side === 'a' ? 0 : 6) + (id.charCodeAt(0) % 7) });
      }
      if (b.adv) { const aid = b.adv.side === 'a' ? b.a : b.b, ix = dice.findIndex((d) => d.id === aid && d.alpha === al); if (ix >= 0) { const q = before && jj > 0 ? jj - 1 : jj, AD = b.adv.dice[q] || [dice[ix].value, dice[ix].value]; dice.splice(ix, 1, ...twin(dice[ix], AD, AD[1] > AD[0] ? 1 : 0, settled || (before && jj > 0))); } }      // v11 item 20: both of the smaller country's dice; the lower one fades once they have landed
      if (!last && settled) pill = { text: 'TIE · ROLL AGAIN', alpha: sm(range(tl, ps[jj] + roll + 0.1, ps[jj] + roll + 0.35)) * (1 - sm(range(tl, ps[jj + 1] - 0.3, ps[jj + 1]))), fill: 'rgb(52,44,22)', stroke: 'rgb(250,203,75)', x: 1550, y: 893 };
    }
    // the countdown to the roll: 3, 2, 1 (builds tension; the numbers are the seconds left before the dice fly)
    const toRoll = b.rollAt - tl, count = tension && toRoll > 0 && toRoll <= 3 ? Math.ceil(toRoll) : 0, countP = count ? 1 - (toRoll - (count - 1)) : 0;
    // modifier chips under the names, and the totals once the last roll has landed
    const chips = [];
    for (const [side, x] of [['a', XL], ['b', XR]]) {
      const ms = b.mods[side] || []; ms.forEach((m, k) => chips.push({ x, y: 822 + k * 36, text: m.ally ? `${String(m.label).toUpperCase()} ${sign(m.v)}` : `${sign(m.v)} ${String(m.label).toUpperCase()}`, kind: m.label === 'chat boost' ? 'boost' : m.v > 0 ? 'up' : 'down', a: m.roulette && b.roulette ? sm(range(tl, b.roulette.land, b.roulette.land + 0.3)) * (1 - sm(range(tl, ps[0] - 0.5, ps[0] - 0.15))) : m.ally && AL ? sm(range(tl, AL.land, AL.land + 0.3)) * (1 - sm(range(tl, ps[0] - 0.3, ps[0] - 0.1))) : sm(range(tl, 0.3 + k * 0.15, 0.7 + k * 0.15)) * (1 - sm(range(tl, ps[0] - 0.5, ps[0] - 0.15))) }));      // v11 item 19: the ally chip is 'ALLY JAPAN +2' and appears when the ally's die lands
      if (b.adv && b.adv.side === side) chips.push({ x, y: 822 + ms.length * 36, text: 'ADVANTAGE: 2 DICE', kind: 'up', a: sm(range(tl, 0.3 + ms.length * 0.15, 0.7 + ms.length * 0.15)) * (1 - sm(range(tl, ps[0] - 0.5, ps[0] - 0.15))) });      // v11 item 20: Advantage Day
    }
    const scores = [], landed = ps[n - 1] + roll + 0.15, sA = sm(range(tl, landed, landed + 0.3)) * (1 - sm(range(tl, diceEnd, diceEnd + 0.3)));
    if (sA > 0) for (const [side, x, k] of [['a', XL, 0], ['b', XR, 1]]) { const ms = b.mods[side] || [], roll1 = b.pairs[n - 1][k]; scores.push({ x, y: YSCORE, roll: roll1, mods: ms.map((m) => ({ v: m.v, label: m.label })), total: b.totals[k], win: res && (side === win), a: sA }); }
    // result: stamps, pill, natural banner
    const stamps = res ? [[W, b.stamps[W]], [L, b.stamps[L]]].map(([id, text]) => ({ x: id === b.a ? XL : XR, y: LAYOUT.YB + 54, text, good: id === W, p: outCubic(range(tl, b.resultAt + 0.25, b.resultAt + 0.6)) })) : [];
    const nat = b.nat && tl >= b.resultAt - 0.1 ? { text: b.nat.text, word: b.nat.word || 'NATURAL', num: b.nat.num || String(b.nat.text).replace(/^\D+/, ''), name: this.nm(b.nat.who === 'a' ? b.a : b.b), x: b.nat.who === 'a' ? XL : XR, y: YDICE - 108, p: outCubic(range(tl, b.resultAt - 0.1, b.resultAt + 0.3)), good: natGood(b.nat), a: 1 - sm(range(tl, diceEnd, diceEnd + 0.3)) } : null;
    // v11 item 20 (Roulette): the wheel spins from 0.8 s, slows and lands at b.roulette.land on the picked sector (six sectors: side A -1 +1 +2, side B -1 +1 +2), holds, then leaves before the 3-2-1
    let wheel = null;
    if (b.roulette && tl >= b.roulette.at - 0.05 && tl < b.roulette.off + 0.4) {
      const Q = b.roulette, sp = clamp((tl - Q.at) / (Q.land - Q.at)), ease = 1 - (1 - sp) ** 3, idx = (Q.side === 'b' ? 3 : 0) + [-1, 1, 2].indexOf(Q.v), landed = tl >= Q.land;
      wheel = { rot: (Math.PI * 2 * 5 - (idx + 0.5) * (Math.PI / 3)) * ease, a: sm(range(tl, Q.at - 0.05, Q.at + 0.25)) * (1 - sm(range(tl, Q.off, Q.off + 0.35))), ca: COL.a, cb: COL.b, idx, landed, pulse: landed ? 1 + 0.08 * Math.sin(Math.PI * clamp((tl - Q.land) / 0.5)) : 1, names: [this.nm(b.a), this.nm(b.b)], side: Q.side, v: Q.v, p: sp };
    }
    S.panel = { kind: 'fight', wheel, header: [`FIGHT ${b.n}${b.final ? ' · THE FINAL' : ''}`, res ? (b.upset ? 'UPSET' : 'RESULT') : rolling ? 'ROLLING' : count ? `ROLL IN ${count}` : 'DICE READY'], balls: base.balls, bubbles: base.bubbles, bystander: base.bystander, dice, pill, chips, scores, stamps, nat, red: !!(b.upset && res), count, countP, tension: shake, burst: AL && tl >= AL.land && tl < AL.land + 0.9 ? { x: ALLY_POS[AL.q.side].x, y: ALLY_POS[AL.q.side].y - 112, id: AL.q.id, p: (tl - AL.land) / 0.9, n: AL.q.bonus } : null };
    if (AL && AL.q.roll === 20 && tl >= AL.land) S.flash = Math.max(S.flash || 0, 0.42 * (1 - range(tl, AL.land, AL.land + 0.35)));      // v11 item 19: a natural 20 from the ally: a short crit flash
    // the map: both glow, then the loser falls
    const g = sm(range(tl, 0, 0.5));
    S.map.hot[b.a] = { label: true, glow: g, outline: COL.a, tint: [...COL.a, 0.16 * g] }; S.map.hot[b.b] = { label: true, glow: g, outline: COL.b, tint: [...COL.b, 0.16 * g] };
    if (over(tl, b)) { delete S.map.hot[L]; S.map.hot[W] = { label: true, glow: 1, outline: COL.gold, tint: [...COL.gold, 0.22] }; }
    if (crit && crit.p > 0.001) { S.cam.k = 1 + 0.32 * crit.p; S.crit = { text: 'CRITICAL!', sub: b.nat.word === 'CRITICAL' ? `A ${b.nat.num}: ${crit.good ? 'CRITICAL WIN' : 'CRITICAL LOSS'}` : b.nat.text, good: crit.good, p: crit.p, a: sm(range(tl, b.resultAt - 0.3, b.resultAt + 0.2)) * (1 - sm(range(tl, b.resultAt + 2.2, b.resultAt + 2.8))) }; S.flash = 0.55 * Math.max(0, 1 - range(tl, b.resultAt - 0.1, b.resultAt + 0.45)) * (tl >= b.resultAt - 0.1 ? 1 : 0); }
    if (b.cliff && tl >= b.resultAt + 1.6 && tl < b.duration - 0.2) S.banner = { tag: 'ACT BREAK', text: b.cliff, a: fade2(tl, b.resultAt + 1.6, b.duration - 0.3) };
    S.caption = { text: b.caption, alpha: sm(range(tl, b.resultAt + 0.2, b.resultAt + 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: false };
    // toasts on the map: the viewer whose pick won, who called it, a Giant Killer, a streak
    const T = S.toasts;
    if (b.shout && tl >= b.shout.at && tl < b.shout.at + 5) T.push({ kind: 'shout', text: b.shout.text, a: fade2(tl, b.shout.at, b.shout.at + 5, 0.4) });
    const pr = b.predicted;
    if (pr && pr.callers > 0 && tl >= b.resultAt + 1.0 && tl < b.resultAt + 5.5) T.push({ kind: 'predict', text: pr.right ? (pr.right === 1 ? `${whoName(pr.names[0])} CALLED IT` : `${whoName(pr.names[0])} + ${pr.right - 1} CALLED IT`) : 'NOBODY CALLED IT', sub: `${pr.right} OF ${pr.callers} PREDICTED IT`, a: fade2(tl, b.resultAt + 1.0, b.resultAt + 5.5, 0.4) });
    if (b.badgeNew && tl >= b.resultAt + 1.2 && tl < b.resultAt + 6) T.push({ kind: 'giant', text: 'GIANT KILLER', sub: `${this.nm(b.badgeNew)} TOPPLES A GIANT`, a: fade2(tl, b.resultAt + 1.2, b.resultAt + 6, 0.4) });
    const sw = b.streaksAfter ? b.streaksAfter[W] : 0;
    if (sw >= 2 && tl >= b.resultAt + 2.2 && tl < b.resultAt + 7) T.push({ kind: 'fire', text: 'ON FIRE', sub: `${this.nm(W)} · ${sw} WINS IN A ROW`, a: fade2(tl, b.resultAt + 2.2, b.resultAt + 7, 0.4) });
  }

  // the replays at the end of a run: the same fight again, with the stage's own fight drawing
  replay(S, b, sn, tl, t, ex) {
    const q = b.src, tw = replayWarp(b, tl);
    const fake = { ...b, n: b.ref, boost: b.boost, streaks: { a: 0, b: 0 }, streaksAfter: null, pb: null, pbPrev: null, shout: null, predicted: null, badgeNew: null, cliff: null, mods: b.mods, lines: [], ...(q ? { rollAt: q.rollAt, resultAt: q.resultAt, duration: q.duration } : {}) };
    this.fight(S, fake, sn, tw, t, ex);
    S.panel.header = ['REPLAY', b.label]; S.panel.red = !!(b.upset && tl >= b.resultAt); S.toasts = [];
    if (q) { S.panel.count = 0; S.panel.countP = 0; }                                    // no 3, 2, 1 in a replay
    // the look (drawn by the stage over everything): a cool tint with scan lines, a frame labelled REPLAY on four sides, a big watermark with a blinking dot, the source of the fight and the slow-motion tag
    S.replay = { a: sm(range(tl, 0, 0.15)), t, from: `FROM FIGHT ${b.ref}: ${this.nm(b.a)} v ${this.nm(b.b)}`, kind: b.label, slow: q ? sm(range(tl, b.rollAt - 0.4, b.rollAt - 0.1)) * (1 - sm(range(tl, b.resultAt + 0.1, b.resultAt + 0.4))) : 0, speed: q ? q.slow : 1 };
    S.map.out = sn.out.filter((id) => id !== b.winner);
    S.banner = { tag: 'REPLAY', text: `${this.nm(b.a)} vs ${this.nm(b.b)}${b.upset ? '  ·  ' + b.label : ''}`, a: fade2(tl, 0.2, b.duration - 0.4) };
    S.caption = { text: b.caption, alpha: sm(range(tl, b.resultAt + 0.2, b.resultAt + 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: false };
  }

  // a ballot between two fights: three chaos twists to choose from, or a knocked-out flag to bring back. The tallies move live.
  ballot(S, b, tl, t, ex) {
    const hb = this.hostBlock(b, tl, t, [{ x: 1318, y: 812, R: 42 }, { x: 1784, y: 812, R: 42 }], false, S.contIn ? S.prevHosts : null), live = ex.ballot || b.tally || {};
    const left = S.vote ? S.vote.left : 0, frac = S.vote ? S.vote.frac : 0, a = S.contIn ? 1 : sm(range(tl, 0, 0.4));
    if (b.kind === 'chaos') {
      const tot = Math.max(1, ...b.options.map((o) => live[o.key] || 0));
      S.panel = { kind: 'ballotChaos', a, tl, title: b.title, prompt: b.prompt, left, frac, voters: ex.ballotVoters ?? b.voters, hosts: hb,
        options: b.options.map((o) => ({ key: o.key, name: o.name, text: o.text, a: { id: o.a, name: this.nm(o.a) }, b: { id: o.b, name: this.nm(o.b) }, ally: o.ally ? { id: o.ally, name: this.nm(o.ally) } : null, n: live[o.key] || 0, share: (live[o.key] || 0) / tot })) };
      b.options.forEach((o) => { S.map.heat[o.a] = 0.9; S.map.heat[o.b] = 0.9; });
      S.caption = { text: b.reason === 'goal' ? 'Viewer goal reached! Chat picks a twist.' : 'Chaos round! Chat picks a twist.', alpha: (S.contIn ? 1 : sm(range(tl, 0.3, 0.7))) * (S.contOut ? 1 : 1 - sm(range(tl, b.duration - 0.4, b.duration))) };
    } else {
      const all = ex.ballotBoard || b.board || [], rows = all.slice(0, 5).map((r) => ({ id: r.id, name: this.nm(r.id), n: r.n }));
      S.panel = { kind: 'ballotRevive', a, tl, title: b.title, prompt: b.prompt, left, frac, voters: ex.ballotVoters ?? b.voters, hosts: hb, cands: b.cands.slice(0, 20).map((id) => ({ id, name: this.nm(id), n: (all.find((r) => r.id === id) || {}).n || 0 })), rows };
      rows.forEach((r, k) => { S.map.hot[r.id] = { label: true, glow: 0.8 - k * 0.1, outline: COL.gold, tint: [...COL.gold, 0.14] }; });
      S.caption = { text: 'Round 1 is done! Chat brings one knocked-out flag back for a rematch.', alpha: (S.contIn ? 1 : sm(range(tl, 0.3, 0.7))) * (S.contOut ? 1 : 1 - sm(range(tl, b.duration - 0.4, b.duration))) };
    }
  }

  // the result of a ballot: loud on purpose
  ballotResult(S, b, tl, t) {
    const hb = this.hostBlock(b, tl, t, [{ x: 1318, y: 812, R: 42 }, { x: 1784, y: 812, R: 42 }]), p = outCubic(range(tl, 0, 0.5));
    S.flash = 0.5 * Math.max(0, 1 - range(tl, 0, 0.5));
    if (b.kind === 'chaos') {
      const tw = b.twist, opt = b.options.map((o) => ({ key: o.key, name: o.name, n: b.votes[o.key] || 0, won: o.key === b.winner }));
      S.panel = { kind: 'ballotWin', loud: true, p, tl, title: b.title, text: b.text, a: { id: tw.a, name: this.nm(tw.a) }, b: { id: tw.b, name: this.nm(tw.b) }, ally: tw.ally ? { id: tw.ally, name: this.nm(tw.ally) } : null, allySide: 'a', opts: opt, quiet: b.quiet, voters: b.voters, hosts: hb, header: ['CHAOS ROUND', 'CHAT HAS SPOKEN'] };
      S.map.hot[tw.a] = { label: true, glow: sm(range(tl, 0.2, 0.9)), outline: COL.a, tint: [...COL.a, 0.2] }; S.map.hot[tw.b] = { label: true, glow: sm(range(tl, 0.2, 0.9)), outline: COL.b, tint: [...COL.b, 0.2] };
      S.banner = { tag: 'CHAOS', text: b.text, a: fade2(tl, 0.3, b.duration - 0.4) };
    } else {
      S.panel = { kind: 'reviveWin', loud: true, p, tl, title: b.title, id: b.revive, name: this.nm(b.revive), by: b.by ? whoName(b.by) : null, votes: b.votes, quiet: b.quiet, hosts: hb, header: ['RESURRECTION', 'BACK IN'], face: tl > 0.8 ? 'happy' : 'shocked' };
      S.map.hot[b.revive] = { label: true, glow: sm(range(tl, 0.2, 0.9)), outline: COL.gold, tint: [...COL.gold, 0.3] };
      S.confetti = { p: tl, ids: [b.revive], a: 1 - sm(range(tl, b.duration - 2.4, b.duration - 0.6)) };
      S.banner = { tag: 'BACK FROM THE DEAD', text: b.vs ? `${this.nm(b.revive)} is back and fights ${this.nm(b.vs)} again` : `${this.nm(b.revive)} is back in the bracket`, a: fade2(tl, 0.3, b.duration - 0.4) };
    }
    S.caption = { text: b.kind === 'chaos' ? b.title : `${this.nm(b.revive)} is back!`, alpha: sm(range(tl, 0.3, 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: true };
  }

  goal(S, b, tl) {
    S.panel = { kind: 'goal', header: ['VIEWER GOAL', 'REACHED'], a: sm(range(tl, 0, 0.4)), p: outCubic(range(tl, 0, 0.6)), text: b.text, sub: b.sub, tl };
    S.flash = 0.35 * Math.max(0, 1 - range(tl, 0, 0.4));
    S.caption = { text: `${b.goal.viewers} watching. Thank you for sharing the stream!`, alpha: sm(range(tl, 0.3, 0.7)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: true };
  }

  winner(S, b, sn, tl, t) {
    const lines = (b.lines || []).map((l) => ({ ...l, who: l.side === 'a' ? b.champion : b.runnerUp })), { XC } = LAYOUT;
    const ch = { id: b.champion, x: XC, y: 395, R: 110, face: tl < 1.5 ? 'shocked' : 'happy', ...motion(lines, b.champion, tl, t), s: 0.6 + 0.4 * outCubic(range(tl, 0, 0.6)), nameY: 395 + 110 + 38, flame: flameSize(b.streak || 0) };
    const ru = { id: b.runnerUp, x: 1400, y: 678, R: 42, face: 'sadconf', ...motion(lines, b.runnerUp, tl, t), alpha: sm(range(tl, 1.2, 1.8)) };
    const bubbles = []; for (const l of lines) { const bb = bubbleOf(l, tl, l.who === b.champion ? { x: ch.x, y: ch.y, R: ch.R } : { x: ru.x, y: ru.y, R: ru.R }); if (bb) bubbles.push(bb); }
    S.panel = { kind: 'winner', header: ['LAST FLAG STANDING', 'CHAMPION'], champion: ch, runner: ru, bubbles, name: this.nm(b.champion), runnerName: this.nm(b.runnerUp), ask: b.ask, askA: sm(range(tl, 2.5, 3.1)) * (1 - sm(range(tl, 7.5, 8.1))), crown: b.crown ? sm(range(tl, 0.3, 0.9)) : 0,
      predictor: b.predictor ? { text: b.predictor.text.toUpperCase(), a: sm(range(tl, 4.2, 4.8)) } : null, pick: b.pick ? { text: b.pick.toUpperCase(), a: sm(range(tl, 5.6, 6.2)) } : null, left: Math.max(0, b.duration - tl) };
    S.map.hot[b.champion] = { label: true, glow: sm(range(tl, 0, 0.6)), outline: COL.gold, tint: [...COL.gold, 0.28] };
    S.confetti = { p: tl, ids: [b.champion], a: 1 - sm(range(tl, b.duration - 3, b.duration - 0.5)) };
    S.caption = { text: `${this.nm(b.champion)} wins Last Flag Standing`, alpha: sm(range(tl, 0.6, 1.1)), hero: true };
  }

  cta(S, b, tl, t) {
    S.panel = { kind: 'cta', header: ['THE CHAMPION', 'THANKS FOR WATCHING'], a: sm(range(tl, 0, 0.5)), tl, champion: { id: b.champion, name: this.nm(b.champion) }, text: b.text, sub: b.sub, subA: sm(range(tl, 1.0, 1.6)), btn: 0.7 + 0.3 * Math.sin(t * 5) };
    S.map.hot[b.champion] = { label: true, glow: 1, outline: COL.gold, tint: [...COL.gold, 0.22] };
    S.caption = { text: b.text, alpha: sm(range(tl, 0.4, 0.9)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), hero: false };
  }

  // the last card of a run: a full-screen card pointing at a World Roll Battles Long-Form
  longform(S, b, tl) {
    S.panel = { kind: 'blank' }; S.full = { a: sm(range(tl, 0, 0.5)) * (1 - sm(range(tl, b.duration - 0.4, b.duration))), title: b.title, text: b.text, sub: b.sub, tl };
  }
}
function over(tl, b) { return tl >= b.resultAt + 0.6; }
function fade2(tl, a, c, e = 0.35) { return sm(range(tl, a, a + e)) * (1 - sm(range(tl, c - e, c))); }

// every countdown that is visible on this screen state (the test asserts at most one; the stage draws exactly these)
export function countdowns(S) {
  const out = [], c = S.chrome; if (c && c.label && !c.status && c.secs > 0.05) out.push('corner'); if (S.band && S.band.closes != null) out.push('band'); if (S.panel && CLOCK_PANELS.has(S.panel.kind)) out.push('panel');
  return out;
}

// v11.3 (11 Dec, the owner's "balls disappear and come back when viewers vote"): what the host balls do when they CHANGE while the show runs.
// RunView.stateAt is a pure function of (beat, time, live board), so when votes change the two leaders, a host ball is simply somewhere else in the next frame, or gone: it pops.
// This small helper (the host keeps one and runs every state through it just before drawing) remembers the host balls of the last frame and cross-fades each change in its slot:
//   * a host ball that has MOVED (it swapped slots with the other host, or the preview layout switched to the bottom row) is drawn again where it stood and fades out, while it fades in where it is now;
//   * a host ball that has GONE (a new country took the lead) fades out where it stood; a NEW host ball that appears already fully visible, in the middle of a beat, fades in.
// A host ball that stays where it is is never touched. The beat boundary of a vote that goes on is handled by the view itself (contIn / keep): this only adds the fades. now = seconds on any steady clock.
const smooth01 = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export class HostFader {
  constructor(dur = 0.45) { this.dur = dur; this.last = new Map(); this.enter = new Map(); this.ghosts = []; this.kind = null; }
  apply(S, now) {
    const P = S && S.panel, H = P && P.hosts && Array.isArray(P.hosts.balls) ? P.hosts : null;
    this.ghosts = this.ghosts.filter((g) => now - g.t0 < this.dur);
    if (!H || P.kind !== this.kind) { this.last.clear(); this.enter.clear(); this.ghosts = []; this.kind = H ? P.kind : null; if (!H) return S; }   // no host balls, or a different panel: start again (the panel's own fade covers the change)
    const cur = H.balls.filter((b) => !b.ghost), ids = new Set(cur.map((b) => b.id)), drawn = new Map(), cold = this.last.size === 0;      // cold: the first frame of a panel, the panel's own fade-in covers the balls
    for (const [id, l] of this.last) if (!ids.has(id)) this.ghosts.push({ ...l.ball, x: l.x, y: l.y, R: l.R, a0: l.alpha, t0: now, ghost: true });     // gone: it fades out where it stood
    for (const b of cur) {
      const l = this.last.get(b.id), moved = l && (Math.abs(l.x - b.x) > 6 || Math.abs(l.y - b.y) > 6 || Math.abs(l.R - b.R) > 3);
      if (moved) { this.ghosts.push({ ...l.ball, x: l.x, y: l.y, R: l.R, a0: l.alpha, t0: now, ghost: true }); this.enter.set(b.id, now); }
      else if (!l && !cold && (b.alpha ?? 1) >= 0.99) this.enter.set(b.id, now);              // a new host that is already fully visible (the beat's own fade-in is over): fade it in
      const e = this.enter.get(b.id), k = e == null ? 1 : smooth01((now - e) / this.dur); if (k >= 1) this.enter.delete(b.id);
      b.alpha = (b.alpha ?? 1) * k; drawn.set(b.id, { x: b.x, y: b.y, R: b.R, alpha: b.alpha, ball: { ...b } });
    }
    this.last = drawn;
    H.balls = cur.concat(this.ghosts.map((g) => ({ ...g, alpha: g.a0 * (1 - smooth01((now - g.t0) / this.dur)) })));
    return S;
  }
}
