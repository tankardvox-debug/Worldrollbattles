// ENGAGEMENT: the parts of the show that let chat take part beyond voting for the field: predictions, ballots (chaos twists, the resurrection), streaks and badges,
// viewer-count goals, the Hall of Champions, clip markers. Pure rules and plain data: no clock, no DOM, no drawing. The format decides WHEN each one happens, the view draws it,
// the host stores what has to outlive a run. Votes never decide a fight: every twist here changes totals by a small, announced amount or picks who fights, never who wins.

// how a viewer is named in sentences ("@Ada called it", "a viewer's pick"): a blocked or empty name never appears
export const who = (n) => (!n || n === 'Viewer' ? 'a viewer' : '@' + n);
export const possessive = (n) => (!n || n === 'Viewer' ? "a viewer's" : '@' + n + "'s");

// ---------- predictions ----------
// Before every roll chat can call the winner. One call per viewer per fight (the latest call before the roll counts). A right call scores 1 point, a right call on an UPSET scores 3.
// Ranking: points, then right calls, then fewer calls (the better strike rate), then name. A crown needs at least 3 calls.
export const CALL_POINTS = 1, UPSET_POINTS = 3, MIN_CALLS = 3;
export class Predictions {
  constructor() { this.users = new Map(); this.cur = null; this.fights = 0; }
  begin(a, b) { this.cur = { ids: [a, b], by: new Map() }; }
  add(uid, name, side) { const c = this.cur; if (!c) return false; const p = c.by.get(uid); if (p && p.side === side) return false; c.by.set(uid, { side, name }); return true; }   // the latest call before the roll counts
  counts() { const n = { a: 0, b: 0 }; if (this.cur) for (const v of this.cur.by.values()) n[v.side]++; return n; }
  // the roll is done: score everyone who called this fight. -> { callers, right, names (the first right callers, in the order they called) }
  settle(winnerSide, upset = false) {
    const c = this.cur; this.cur = null; if (!c) return { callers: 0, right: 0, names: [], winners: [] };
    const names = [], winners = []; let right = 0;
    for (const [uid, v] of c.by) {
      const u = this.users.get(uid) || { name: v.name, made: 0, correct: 0, points: 0 }; u.name = v.name; u.made++;
      if (v.side === winnerSide) { u.correct++; u.points += upset ? UPSET_POINTS : CALL_POINTS; right++; names.push(v.name); winners.push({ uid, name: v.name }); }
      this.users.set(uid, u);
    }
    this.fights++; return { callers: c.by.size, right, names, winners };
  }
  ranked() { return [...this.users.values()].sort((p, q) => q.points - p.points || q.correct - p.correct || p.made - q.made || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0)); }
  top(k = 5) { return this.ranked().filter((u) => u.points > 0).slice(0, k).map((u) => ({ name: u.name, correct: u.correct, made: u.made, points: u.points })); }
  best(minCalls = MIN_CALLS) { const u = this.ranked().find((x) => x.points > 0 && x.made >= minCalls); return u ? { name: u.name, correct: u.correct, made: u.made, points: u.points } : null; }
  callers() { return this.users.size; }
}

// ---------- streaks and badges ----------
// a flame on any country that has won 2 or more fights in a row; it grows at 3 and 5. The Giant Killer badge goes to a small country that knocks out a big one (the engine's upset rule).
export const flameSize = (streak) => (streak >= 5 ? 3 : streak >= 3 ? 2 : streak >= 2 ? 1 : 0);
export const isUpset = (W, L) => W.pop * 8 <= L.pop && L.pop >= 30e6;

// ---------- chaos twists ----------
// Every 10 to 15 minutes chat chooses one of three twists for the NEXT fight. Each changes totals by a small, announced amount or picks the pairing; the dice still decide.
export const TWIST_IDS = ['revenge', 'alliance', 'suddendeath', 'underdog'];
export const TWISTS = {
  revenge: { name: 'REVENGE MATCH', text: 'A rematch. The one who lost last time rolls with +1.' },
  alliance: { name: 'ALLIANCE', text: 'A neighbour joins one side and rolls a die for it: +1 to +3.' },
  suddendeath: { name: 'SUDDEN DEATH', text: 'No boosts, no bonuses. One clean d20 roll-off.' },
  underdog: { name: 'UNDERDOG +2', text: 'The smaller country rolls with +2 this fight.' },
};
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
// What each twist would do right now. -> { revenge|alliance|suddendeath|underdog: { a, b, mods:{a:[],b:[]}, noMods?, tier? } | absent when it cannot happen }
export function twistSetups({ rng, alive, byId, history }) {
  const ids = [...alive].sort(), out = {}, nb = (id) => byId.get(id).nbrs.filter((x) => alive.has(x)).sort();
  // revenge: two living countries that have met before (in an earlier run); the one that lost the last time gets +1
  const met = []; for (const k of Object.keys(history.pairs || {}).sort()) { const [x, y] = k.split('|'); if (alive.has(x) && alive.has(y)) met.push([x, y, history.pairs[k]]); }
  if (met.length) { const [x, y, rec] = rng.fork('revenge').pick(met), wx = rec[x] || 0, wy = rec[y] || 0, lose = wx === wy ? (rng.fork('revenge2').chance(0.5) ? x : y) : wx < wy ? x : y; out.revenge = { a: x, b: y, mods: { a: lose === x ? [{ label: 'revenge', v: 1 }] : [], b: lose === y ? [{ label: 'revenge', v: 1 }] : [] } }; }
  // alliance: a country with two living neighbours: one fights it, the other stands beside it for one roll
  const wide = ids.filter((id) => nb(id).length >= 2);
  if (wide.length) { const r = rng.fork('alliance'), a = r.pick(wide), n = nb(a), b = r.pick(n), ally = r.pick(n.filter((x) => x !== b)); out.alliance = { a, b, ally, allySide: 'a', mods: { a: [], b: [] } }; }      // v11 item 19: the bonus is no longer a flat +1: the ally rolls its own d20 in the fight (1 to 7: +1, 8 to 14: +2, 15 to 20: +3)
  // sudden death: two notable countries if there are any, no modifiers of any kind
  { const r = rng.fork('sudden'), nots = ids.filter((id) => byId.get(id).notable), pool = nots.length >= 2 ? nots : ids; if (pool.length >= 2) { const a = r.pick(pool), b = r.pick(pool.filter((x) => x !== a)); out.suddendeath = { a, b, mods: { a: [], b: [] }, noMods: true, tier: 'notable' }; } }
  // underdog: the pairs with the widest size gap (at least 4 to 1); the smaller side rolls with +2
  { const gaps = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const p = byId.get(ids[i]), q = byId.get(ids[j]), lo = Math.min(p.pop, q.pop) || 1, hi = Math.max(p.pop, q.pop); if (hi / lo >= 4) gaps.push([hi / lo, ids[i], ids[j]]); }
    gaps.sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : 1));
    if (gaps.length) { const [, x, y] = rng.fork('underdog').pick(gaps.slice(0, 8)), small = byId.get(x).pop <= byId.get(y).pop ? x : y; out.underdog = { a: x, b: y, mods: { a: small === x ? [{ label: 'underdog', v: 2 }] : [], b: small === y ? [{ label: 'underdog', v: 2 }] : [] } }; } }
  return out;
}
// three of the possible twists, the freshest first (the ledger remembers which were offered lately). Fewer than two possible = no chaos round.
export function offerTwists(rng, ledger, setups, n = 3) {
  const ids = TWIST_IDS.filter((id) => setups[id]); if (ids.length < 2) return [];
  const pick = []; const rest = ids.slice();
  while (pick.length < Math.min(n, ids.length)) { const w = rest.map((id) => ledger.weight('twist', id, 1) + 0.05), id = rng.weighted(rest, w) || rest[0]; pick.push(id); rest.splice(rest.indexOf(id), 1); ledger.mark('twist', id); }
  return pick.sort((x, y) => TWIST_IDS.indexOf(x) - TWIST_IDS.indexOf(y));
}
// chat's decision: the most votes; a tie or a silent chat is settled by the seed (so a quiet stream still gets its twist)
export function settleBallot(rows, keys, rng) {
  const n = (k) => (rows.find((r) => r.id === k) || { n: 0 }).n, top = Math.max(0, ...keys.map(n)), tied = keys.filter((k) => n(k) === top);
  return { winner: tied.length === 1 ? tied[0] : rng.pick(tied), votes: Object.fromEntries(keys.map((k) => [k, n(k)])), quiet: top === 0, tied: tied.length > 1 };
}

// ---------- viewer-count goals ----------
// "30 watching unlocks a chaos round". A goal fires once per stream, when the live concurrent-viewer number (YouTube videos.list liveStreamingDetails) reaches it.
export const DEFAULT_GOALS = [{ viewers: 15, name: 'CHAOS ROUND' }, { viewers: 30, name: 'CHAOS ROUND' }, { viewers: 60, name: 'CHAOS ROUND' }, { viewers: 100, name: 'CHAOS ROUND' }];
export const goalHit = (goals, reached, viewers) => (Number.isFinite(viewers) ? goals.find((g) => !reached.has(g.viewers) && viewers >= g.viewers) || null : null);
export const nextGoal = (goals, reached) => goals.find((g) => !reached.has(g.viewers)) || null;

// ---------- the Hall of Champions ----------
// saved between streams (the bridge keeps live/state/hall.json). One entry per finished tournament; the newest champion defends: they enter the next bracket automatically.
export const HALL_MAX = 60;
export const addHall = (hall, entry) => [...(Array.isArray(hall) ? hall : []), entry].slice(-HALL_MAX);
export const defenderOf = (hall, fallback = null) => { const h = Array.isArray(hall) ? hall : []; return h.length ? h[h.length - 1].champion : fallback; };

// ---------- lobby cards ----------
// what the warm-up lobby shows while chat votes: how to play, then the Hall of Champions and the defending champion when there are any
export function lobbyCards({ hall, byId, goalsOn, ex = [] }) {   // v11 item 5: ex = up to three countries that can be voted for right now (no country is written into a card)
  const cards = [
    { kind: 'how', title: 'HOW TO PLAY', rows: ['TYPE A COUNTRY TO BACK IT', 'THE TOP TWO IN THE TOP 5 FIGHT', 'WINNERS GO THROUGH. 5 ROUNDS'] },
    { kind: 'how', title: 'EVERY FIGHT', rows: ['TYPE A FIGHTER TO BOOST IT', 'AND CALL THE WINNER', 'THE DICE DECIDE'] },
    { kind: 'how', title: 'ANY SPELLING', rows: ['NAMES, FLAGS AND CODES WORK', ex.length >= 2 ? `${ex.slice(0, 3).join(', ').toUpperCase()}, A FLAG EMOJI` : 'SHORT NAMES AND NICKNAMES TOO', 'EVERY MESSAGE ADDS A VOTE'] },
    { kind: 'how', title: 'TOP PREDICTORS', rows: ['CALL THE WINNER BEFORE THE ROLL', 'RIGHT CALL = 1 POINT', 'RIGHT ON AN UPSET = 3 POINTS'] },
    { kind: 'how', title: 'CHAOS AND COMEBACKS', rows: ['EVERY FEW MINUTES CHAT PICKS A TWIST', 'AFTER ROUND 1 CHAT VOTES ONE', 'KNOCKED-OUT FLAG BACK FOR A REMATCH'] },
  ];
  const h = Array.isArray(hall) ? hall.filter((e) => byId.has(e.champion)) : [];
  if (h.length) {
    cards.splice(1, 0, { kind: 'hall', title: 'HALL OF CHAMPIONS', rows: h.slice(-4).reverse().map((e) => ({ champion: e.champion, predictor: e.topPredictor ? e.topPredictor.name : null, correct: e.topPredictor ? e.topPredictor.correct : 0, made: e.topPredictor ? e.topPredictor.made : 0, points: e.topPredictor && e.topPredictor.points != null ? e.topPredictor.points : null })) });
    cards.splice(2, 0, { kind: 'defender', title: 'DEFENDING CHAMPION', champion: h[h.length - 1].champion, rows: ['PLAYS ROUND 1. CHAT PICKS THE CHALLENGER'] });
  }
  if (goalsOn) cards.push({ kind: 'how', title: 'VIEWER GOALS', rows: ['MORE VIEWERS UNLOCK', 'BONUS CHAOS ROUNDS', 'SHARE THE STREAM'] });
  return cards;
}

// a clip marker the host writes to clips.json: where to cut a highlight Short from after the stream. at = seconds into the beat.
export const mark = (at, kind, text) => ({ at: +Math.max(0, at).toFixed(2), kind, text });
// every goal that has just been reached (several can be crossed at once when the count jumps; the format announces the highest and marks them all as reached)
export const goalsHit = (goals, reached, viewers) => (Number.isFinite(viewers) ? goals.filter((g) => !reached.has(g.viewers) && viewers >= g.viewers) : []);

// ---------- chat feedback ----------
// What the screen says about each chat message that meant something: "@Ada backed Germany", "@Ada backed Germany again", "@Ada switched to Japan", "@Ada: France isn't in this fight, boost counted for the next pair".
// ev = what Chat.ingest returned; nameOf(id) = the country's name. -> { text, tone: 'up' | 'dim' | 'info' | 'warn' }
const listOf = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
export function feedText(ev, nameOf) {
  if (!ev || !ev.kind) return null;
  const c = ev.id && nameOf ? nameOf(ev.id) || ev.id : '', me = who(ev.name);
  switch (ev.kind) {
    case 'next': {
      // v12: the viewer is named (a boost for a country that is not fighting used to say only "France isn't in this fight"), and a boost typed when none is open says so
      if (ev.why === 'notfight' && ev.r !== 'same') return { text: `${me}: ${c} isn't in this fight, ${ev.cmd === 'boost' ? 'boost' : 'vote'} counted for the next pair`, tone: 'info', key: `nf:${ev.id}:${ev.name}` };
      if (ev.why === 'closed' && ev.cmd === 'boost' && ev.r !== 'same') return { text: `${me} backed ${c} for the next pair (boosts open during a fight)`, tone: 'info', key: `cl:${ev.id}:${ev.name}` };
      const g = ev.game ? ' for the next game' : '', gk = ev.game ? ':g' : '';
      if (ev.ids && ev.ids.length > 1) { const cs = ev.ids.map((id) => (nameOf && nameOf(id)) || id); return { text: `${me} backed ${listOf(cs)}${g}`, tone: 'up', key: `next:${ev.ids.join('+')}:multi${gk}`, many: (n) => `${me} and ${n - 1} more backed ${listOf(cs)}${g}` }; }
      if (ev.r === 'same') return { text: `${me} backed ${c} again${g}`, tone: 'info', key: `next:${ev.id}:same${gk}` };
      if (ev.r === 'move') return { text: `${me} switched to ${c}${g}`, tone: 'up', key: `next:${ev.id}:move${gk}` };
      return { text: `${me} backed ${c}${g}`, tone: 'up', key: `next:${ev.id}:new${gk}`, many: (n) => `${me} and ${n - 1} more backed ${c}${g}` };
    }
    case 'boost':
      if (ev.r === 'same') return { text: `${me} boosted ${c} again`, tone: 'info' };
      if (ev.r === 'move') return { text: `${me} switched the boost to ${c}`, tone: 'up' };
      return { text: `${me} boosted ${c}`, tone: 'up' };
    case 'predict': return { text: `${me} calls ${c}`, tone: 'up' };
    case 'out': return { text: ev.why === 'through' ? `${c} is through, back in ${ev.round || 'the next round'}` : ev.why === 'fighting' ? `${c} is fighting now` : ev.why === 'defender' ? `${c} is the defending champion, already in the bracket` : ev.why === 'fought' ? `${c} has already fought this round` : ev.why === 'notdrawn' ? `${c} is not in this bracket` : ev.why === 'out' ? `${c} is knocked out` : `${c} cannot be picked now`, tone: 'warn', key: `out:${ev.id}:${ev.why}` };
    case 'excluded': return { text: `${c} is not in today's field`, tone: 'warn', key: `ex:${ev.id}` };
    case 'chaos': return ev.r === 'same' ? { text: `${me} voted ${ev.id} again`, tone: 'info' } : ev.r === 'move' ? { text: `${me} switched to ${ev.id}`, tone: 'up' } : { text: `${me} voted ${ev.id}`, tone: 'up' };
    case 'revive': return ev.r === 'same' ? { text: `${me} backed ${c} again`, tone: 'info' } : ev.r === 'move' ? { text: `${me} switched to ${c}`, tone: 'up' } : { text: `${me} backed ${c}`, tone: 'up' };
    default: return null;
  }
}
// The on-screen ticker of those lines. It is built so that spam can never cover the screen (v11):
//   * at most 3 lines show at once, each for `life` seconds; a burst is thinned (one new line every `gap` s at most; the rest are counted as "+N more" on the next line);
//   * per viewer: one line every 4 s whatever its kind, the viewer's extra messages are dropped silently;
//   * per country and kind of line ("United Kingdom is knocked out", "@Ada backed Japan"): one new line every 10 s, a repeat bumps a counter on the line already there "(x4)", or is dropped once that line has gone;
//   * warnings (tone 'warn'): one on screen at a time and one every 3 s overall;
//   * a viewer who sends more than 6 meaningful messages in 10 s is muted from the feed for 30 s (their votes still count under the vote rule's own 3 s guard).
// Pure: the host passes the clock. push(item, now, uid): item may be null (the message meant something but says nothing: it still counts toward the viewer's rate).
export class Feed {
  constructor({ max = 3, life = 6, gap = 0.5, perViewer = 4, perKey = 10, warnGap = 3, spamN = 6, spamWindow = 10, muteFor = 30 } = {}) {
    Object.assign(this, { max, life, gap, perViewer, perKey, warnGap, spamN, spamWindow, muteFor });
    this.items = []; this.lastAt = -1e9; this.skipped = 0; this.total = 0; this.warnAt = -1e9; this.viewerAt = new Map(); this.keys = new Map(); this.rate = new Map(); this.mutedUntil = new Map(); this.muted = 0; this.dropped = 0; this.bumped = 0;
  }
  push(item, now, uid = item && item.uid) {
    if (uid != null) {                                                       // the viewer's rate: more than spamN messages inside spamWindow seconds mutes them
      const r = (this.rate.get(uid) || []).filter((x) => now - x < this.spamWindow); r.push(now); this.rate.set(uid, r);
      if (r.length > this.spamN) this.mutedUntil.set(uid, now + this.muteFor);
      if (this.rate.size > 600) this.prune(now);
    }
    if (!item || !item.text) return false; this.total++;
    if (uid != null) {
      if ((this.mutedUntil.get(uid) || 0) > now) { this.muted++; return false; }
      if (now - (this.viewerAt.get(uid) ?? -1e9) < this.perViewer) { this.dropped++; return false; }
    }
    if (item.key) {                                                          // the same country and kind of line again: bump the counter on the line that is on screen, else say nothing until perKey has passed
      const k = this.keys.get(item.key);
      if (k && now - k.at < this.perKey) { if (uid != null) this.viewerAt.set(uid, now); if (k.item && this.items.includes(k.item) && now - k.item.at < this.life) { k.item.count++; this.bumped++; } else this.dropped++; return false; }
    }
    if (now - this.lastAt < this.gap) { this.skipped++; return false; }
    if (item.tone === 'warn') { if (now - this.warnAt < this.warnGap || this.items.some((x) => x.tone === 'warn' && now - x.at < this.life)) { this.dropped++; return false; } this.warnAt = now; }
    this.lastAt = now; const it = { ...item, at: now, more: this.skipped, count: 1 }; this.skipped = 0; this.items.push(it); if (this.items.length > this.max + 2) this.items.shift();
    if (item.key) this.keys.set(item.key, { at: now, item: it }); if (uid != null) this.viewerAt.set(uid, now);
    return true;
  }
  prune(now) { for (const [k, v] of this.viewerAt) if (now - v > 60) this.viewerAt.delete(k); for (const [k, v] of this.keys) if (now - v.at > 60) this.keys.delete(k); for (const [k, v] of this.rate) if (!v.length || now - v[v.length - 1] > 60) this.rate.delete(k); for (const [k, v] of this.mutedUntil) if (v < now) this.mutedUntil.delete(k); }
  // -> [{ text, tone, more, a }] oldest first, a = opacity (fades in over 0.2 s and out over the last 0.8 s)
  visible(now) {
    this.items = this.items.filter((x) => now - x.at < this.life);
    return this.items.slice(-this.max).map((x) => ({ text: x.count > 1 ? (x.many ? x.many(x.count) : `${x.text} (x${x.count})`) : x.text, tone: x.tone, more: x.more, a: Math.max(0, Math.min(1, (now - x.at) / 0.2, (this.life - (now - x.at)) / 0.8)) }));
  }
}
// "Welcome @Ada! Type a country to join." for one new chatter; a burst is folded into one line ("@Ada, @Bo and 3 more"). The toast on screen is 430 px wide and shows two lines at most (22 px or bigger), so a long
// name is cut to 14 letters and a long line falls back to "@Ada and 4 more"; if even that is too long the "Type a country" part is dropped rather than running out of the box.
export const WELCOME_MAX = 50;
export function welcomeText(names) {
  const ns = names.filter((n, i) => names.indexOf(n) === i); if (!ns.length) return null;
  const tag = (n) => { const w = who(n); return w.length > 15 ? w.slice(0, 14) + '\u2026' : w; }, a = tag(ns[0]), n = ns.length;
  const heads = n === 1 ? [a] : n === 2 ? [`${a} and ${tag(ns[1])}`, `${a} and 1 more`] : n === 3 ? [`${a}, ${tag(ns[1])} and ${tag(ns[2])}`, `${a} and 2 more`] : [`${a}, ${tag(ns[1])} and ${n - 2} more`, `${a} and ${n - 1} more`];
  for (const h of heads) { const t = `Welcome ${h}! Type a country to join.`; if (t.length <= WELCOME_MAX) return t; }
  return `Welcome ${heads[heads.length - 1]}!`;
}
