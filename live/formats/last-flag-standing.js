// FORMAT 1: LAST FLAG STANDING. 32 countries, 5 knockout rounds (32, 16, quarter-finals, semi-finals, the final), every fight is the d20 duel. ONE running chat vote picks each pair: when a vote window closes the top two of the TOP 5 fight,
// their votes are used up, the rest of the tally carries on for the next pair. The winners go to the next round's pool, until one is left. Chat can boost one side by +1 to +3 (scaled by the lead); the dice decide.
import { rollDuel, DEFAULT_RULES, natGood, natWords } from '../engine/duel.js';
import { makeMutator, pickMutatorId } from '../engine/mutators.js';
import { twistSetups, offerTwists, settleBallot, TWISTS, goalsHit, nextGoal, DEFAULT_GOALS, lobbyCards, defenderOf, isUpset, possessive, who, mark } from '../engine/engage.js';
export const meta = { id: 'last-flag-standing', title: 'Last Flag Standing', tagline: 'Chat picks. The dice decide.' };
export const defaults = { field: 32, winnerHold: 16, rehookEvery: [120, 180], mutator: undefined,
  lobbySeconds: 120, lobbyBeat: 12,                       // the opening vote (the lobby): always runs this long from when it OPENS, however quiet chat is; the top two of the TOP 5 fight first
  voteSeconds: [60, 45, 45, 50], recapSeconds: 11, forcedSeconds: 12,   // before each pair a vote window: 60 s in round 1, 45 s in rounds 2 and 3, 50 s in the semi-finals (the final has none). The last pair of a round is forced: no vote, a 12 s recap
  boostSeconds: [20, 30], minBoost: 20, pickBeat: 12,       // then the BOOST window of 20 s to 30 s once the two fighters are set (never shorter than minBoost: nobody can be rushed past the vote and the boost)
  chaosEvery: [600, 900], chaosSeconds: 24, chaosResultSeconds: 6, revive: true, reviveSeconds: 15, reviveResultSeconds: 8, goals: DEFAULT_GOALS, goalSeconds: 6,   // chaos rounds every 10 to 15 minutes; one resurrection at the halfway point; viewer goals unlock extra chaos rounds
  replays: 2, replayHold: 8, ctaHold: 9, longformHold: 7, critSlow: 1.4,   // the finale: the champion, replays of the biggest upsets, the call to action, the Long-Form card; a critical roll's dice fly 1.4x slower
  thanksPerBeat: 3, thanksExtend: 30, thanksBeatMax: 22,       // thank-yous (only in the opening window): at most 3 callouts per beat; the window may stretch by up to 30 s in total to fit them; one beat never runs past 22 s
  friendTie: 0.7, friendBorder: 0.3, pairPre: 0.7, pairPost: 0.6 };                         // friendly banter: chance when the pair has a link in ties.json / is only neighbours
// v12 (22 Dec): LOOP PRESETS. 'classic' is every default above (32 countries, about 48 minutes a run at a quiet chat). 'mini' is for small crowds (1 to 5 viewers): 16 countries, so one bracket is about 19 minutes and
// the ROUND OF 16 (the longest act) is about 9.6 minutes; the vote and boost windows are shorter but never below the floors the engine already enforces (minBoost 14 s, a 60 s opening vote). The live host uses 'mini' by default
// (?preset=classic restores the old show; any explicit ?field=, ?next=, ?boost=, ?lobby= or ?chaos= still wins). Measured with a quiet chat and no pauses: 18.8 minutes a run, the Round of 16 9.6 minutes.
export const presets = {
  classic: {},
  mini: { field: 16, lobbySeconds: 60, voteSeconds: [42, 32, 32, 36], boostSeconds: [14, 20], minBoost: 14, recapSeconds: 8, forcedSeconds: 8, chaosEvery: [420, 600] },
};
// the fight is built in four parts: the boost window (the match-up beat), a build-up before the roll (tension), the roll(s), and the reactions after the result (tail)
const TIER = { minor: { tension: 4, roll: 1.4, tail: 7 }, notable: { tension: 6, roll: 1.8, tail: 9 }, big: { tension: 8, roll: 2.2, tail: 12 } };   // v8: the dice spin fast (1.4 to 2.2 s); the tension lives in the build-up and the 3-2-1, not in a long spin
const ACT_K = { 'Round of 32': 0, 'Round of 16': 0.35, 'Quarter-finals': 0.65, 'Semi-finals': 0.85, 'The Final': 1 };           // how far through the run: the boost window grows from its short end to its long end (v11 item 21: six acts, so quarter-finals and semi-finals each have their own step)
const lerpK = (r, k) => Math.round(r[0] + (r[1] - r[0]) * k);
const actOfSize = (size) => (size > 16 ? 'Round of 32' : size === 16 ? 'Round of 16' : size === 8 ? 'Quarter-finals' : size === 4 ? 'Semi-finals' : 'The Final');     // v11 item 21: six acts (Opening Votes, Round of 32, Round of 16, Quarter-finals, Semi-finals, The Final); the act sounds and colours follow the ROUND: 32 / 16 / 8 / 4 / 2
const roundName = (size) => (size === 2 ? 'THE FINAL' : size === 4 ? 'SEMI-FINALS' : size === 8 ? 'QUARTER-FINALS' : 'ROUND OF ' + size);
const keyOf = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const listTxt = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || null);
const popTxt = (p) => (p >= 1e7 ? Math.round(p / 1e6) + ' million' : p >= 1e6 ? (p / 1e6).toFixed(1) + ' million' : p >= 1000 ? Math.round(p / 1000) + ' thousand' : p > 0 ? String(p) : null);
const nbrTxt = (n) => (n === 0 ? null : n === 1 ? '1 neighbour' : n + ' neighbours');
const modTxt = (m) => (m.length ? ' ' + m.map((x) => (x.v > 0 ? '+' : '') + x.v + ' ' + x.label).join(' ') : '');

export function* run(ctx) {
  const { rng, roster, byId, chat, banter, ledger, history, settings: S0, speechDur, show } = ctx, tieMap = ctx.ties, tieLabels = ctx.tieLabels, defender = defenderOf(show.hall, history.lastWinner);
  const F = 2 ** Math.max(1, Math.floor(Math.log2(Math.max(2, S0.field)))), ROUNDS = Math.log2(F), S = { ...S0, field: F };
  const nm = (id) => byId.get(id).name;
  const mutId = S.mutator !== undefined ? S.mutator : pickMutatorId(rng.fork('mutator'), ledger), mutator = makeMutator(mutId, roster, rng.fork('mutator:cfg'), { need: F });
  const pool = mutator && mutator.fieldFilter ? mutator.fieldFilter(roster) : roster, poolIds = new Set(pool.map((c) => c.id));
  // alive = every country known to be still in (round 1: only the ones that have been paired and won so far; later rounds: the whole pool). queue = the countries that can still be paired in THIS round
  // (round 1: any country not yet used, so chat can name anyone). outSet / conq: who is out, and who knocked each one out (the comeback rematch needs it).
  const alive = new Set(), out = [], outSet = new Set(), conq = new Map(), queue = new Set(), inPair = new Set(), fieldSeen = [], streak = new Map(), won = new Set(), fought = new Set(), favour = new Map(), picked = new Map(), giant = new Set(), upsetList = [], fightBeats = new Map(), roundOut = [];
  const remaining = () => F - out.length;                                       // flags still in, counting the ones that have not been drawn into round 1 yet
  const makeRound = (ri) => { const size = F >> ri; return { ri, no: ri + 1, of: ROUNDS, size, pairs: size / 2, name: roundName(size), act: actOfSize(size), pair: 0, comeback: false }; };
  let R = makeRound(0); R.pair = 1; let pendingField = null, closed = false, defPending = false;   // closed = every pair of this round has been drawn: the vote then runs for the NEXT round's pool
  const OPEN_ROUND = { no: 0, of: ROUNDS, name: 'OPENING VOTE', pair: 1, pairs: R.pairs };
  const live = (id) => alive.has(id);                                           // known to be in the field right now (round 1: drawn so far and not out; later rounds: everyone still in)
  const hostOk = (id) => poolIds.has(id) && !outSet.has(id);                    // anybody who is not knocked out can host (in round 1 most of the world is still waiting to be drawn)
  const infoOf = (r) => (r.comeback ? { no: null, of: ROUNDS, name: 'COMEBACK', pair: 1, pairs: 1 } : { no: r.no, of: ROUNDS, name: r.name, pair: Math.min(r.pair, r.pairs), pairs: r.pairs });
  let t = 0, n = 0, upsets = 0, longest = 0, rehooks = 0, noNotable = 0, lastUpset = null, lastRehook = null, bestBoost = 0, friendly = 0, thanked = 0;
  let voteEnd = S.lobbySeconds, extended = 0, nextChaos = Infinity, twistPending = null, revived = 0, chaosRounds = 0, crits = 0, shouts = 0; const goalsFired = [], revivedSet = new Set(), cliffsFired = new Set();
  const vwNow = () => { const n = show.viewers ? show.viewers() : null; return Number.isFinite(n) ? { n, goal: nextGoal(S.goals || [], show.goalsReached) } : null; };   // the live viewer count and the next goal (null when the count is not known)
  const push = (b) => { if (b.type !== 'fight') chat.releaseHold(); b.t0 = t; t += b.duration; b.t1 = t; if (b.round === undefined) b.round = infoOf(R); if (b.act === undefined) b.act = R.act; b.poolMode = poolOpenNow() ? 'open' : 'limited'; if (b.poolMode === 'limited') b.poolN = queue.size; if (pendingField) { b.field = pendingField; pendingField = null; } if (b.pb === undefined) b.pb = chat.pred.top(5); if (b.vw === undefined) { const vw = vwNow(); if (vw) b.vw = vw; } return b; };   // pb: the Top Predictors board as it stands; vw: viewers and the next goal
  const rehookRng = rng.fork('rehook'), gap = () => S.rehookEvery[0] + rehookRng.int(S.rehookEvery[1] - S.rehookEvery[0] + 1);
  let nextRehook = gap();

  // lay lines out one after another from startAt; drop the ones that would not finish before `limit`
  const layout = (lines, startAt, limit) => { const res = []; let at = startAt; for (const l of lines) { const d = speechDur(l.text); if (at + d > limit) break; res.push({ ...l, at: +at.toFixed(2), dur: +d.toFixed(2) }); at += d + 0.4; } return { lines: res, end: at }; };

  function sideCtx(f, side) {
    const me = side === 'a' ? f.A : f.B, foe = side === 'a' ? f.B : f.A, flags = new Set(), add = (c, k) => { if (c) flags.add(k); };
    add(me.pop >= 100e6, 'meBig'); add(me.pop <= 2e6, 'meSmall'); add(foe.pop >= 100e6, 'foeBig'); add(foe.pop <= 2e6, 'foeSmall'); add(me.island, 'meIsland');
    add(f.neighbours, 'neighbours'); add(me.notable, 'meNotable'); add(foe.notable, 'foeNotable'); add(f.final, 'final'); add(f.lastEight, 'lastEight'); add(f.opening, 'first');
    add(f.rematch, 'rematch'); add(me.id === defender, 'defending'); add(picked.has(me.id), 'mePicked'); add(picked.has(foe.id), 'foePicked');
    add(foe.island, 'foeIsland'); add(giant.has(me.id), 'meGiant'); add(giant.has(foe.id), 'foeGiant'); add(revivedSet.has(me.id), 'meRevived'); add(revivedSet.has(foe.id), 'foeRevived'); if (f.twist) flags.add('twist:' + f.twist); add((streak.get(me.id) || 0) >= 2, 'onStreak'); add((streak.get(foe.id) || 0) >= 2, 'foeOnStreak'); flags.add('id:' + me.id); flags.add('foeId:' + foe.id); add(me.cont === foe.cont, 'sameCont'); add(me.pop > foe.pop, 'meBigger'); add(me.pop < foe.pop, 'meSmaller');
    // facts taken from the country data: they change with every pairing, so these lines stay fresh
    const slots = { me: me.name, foe: foe.name, N: f.left, pick: picked.has(me.id) ? picked.get(me.id).name : null, mePop: popTxt(me.pop), foePop: popTxt(foe.pop), meNbrTxt: nbrTxt(me.nbrs.length), meLetters: me.name.replace(/[^A-Za-z]/g, '').length,
      foeLetters: foe.name.replace(/[^A-Za-z]/g, '').length, meCont: me.cont, foeCont: foe.cont, meColours: listTxt(me.colours || []), foeColours: listTxt(foe.colours || []), streak: (streak.get(me.id) || 0) >= 2 ? streak.get(me.id) : null, foeStreak: (streak.get(foe.id) || 0) >= 2 ? streak.get(foe.id) : null };
    if (f.duel) {
      const [ra, rb] = f.duel.pairs[f.duel.pairs.length - 1], my = side === 'a' ? ra : rb, fo = side === 'a' ? rb : ra, win = f.duel.winner === side, d = Math.abs(f.duel.totals[0] - f.duel.totals[1]), top = 20;
      add(win, 'meWon'); add(!win, 'meLost'); add(f.upset && win, 'upsetWin'); add(f.upset && !win, 'upsetLoss');
      add(!f.duel.nat && d <= 2, 'close'); add(!f.duel.nat && d >= 10, 'blowout'); add(my === top && fo !== top, 'me20'); add(fo === top && my !== top, 'foe20'); add(my === 1 && fo !== 1, 'me1'); add(fo === 1 && my !== 1, 'foe1');
      add(f.duel.rerolls > 0, 'rerolled'); add(my <= 9, 'meLow'); add(my >= 12, 'meHigh'); add(fo <= 9, 'foeLow'); add(fo >= 12, 'foeHigh');
      add(f.boost.side === side, 'boostedMe'); add(f.boost.side === side && f.boost.amount >= 2, 'bigBoost'); add(f.boost.side && f.boost.side !== side, 'boostedFoe'); add(f.boost.side === side && !win, 'boostLost');
      slots.myRoll = my; slots.foeRoll = fo; slots.boostN = f.boost.votes[side] || null; slots.boostV = f.boost.amount || null;
    }
    return { slots, flags };
  }

  // friendly banter between the two fighters when they are linked (a tie in ties.json, or just neighbours): a hand-written conversation for that exact pair if it is fresh, else lines built from the link type
  function friendLines(f, tie) {
    const key = keyOf(f.a, f.b), first = tie.opener === f.b ? 'b' : 'a', second = first === 'a' ? 'b' : 'a';
    // v11 item 24: a tie may hold several hand-written conversations ("exchanges", plus the old single "exchange"); the least recently used one that is not blocked is played, so a pair never repeats one before it has used them all
    const scripted = []; if (tie.exchange) scripted.push({ id: 'tie:' + key, ex: tie.exchange }); (tie.exchanges || []).forEach((ex, i) => scripted.push({ id: 'tie:' + key + ':e' + i, ex }));
    const open = scripted.filter((e) => ledger.weight('pair', e.id, 0) > 0);   // own ledger namespace: pair talk does not move the speech clock; only the one just played is excluded, the least recently used of the rest wins
    if (open.length) {
      const pickId = ledger.lru('pair', rng.fork('tiex' + n).shuffle(open.map((e) => e.id))), e = open.find((q) => q.id === pickId);
      ledger.mark('pair', e.id);
      return e.ex.map(([id, text], k) => ({ side: id === f.a ? 'a' : 'b', text, tag: 'friends.scripted', id: e.id + ':' + k }));
    }
    const sc = (side) => { const c = sideCtx(f, side); if (tie.fact) c.slots.fact = tie.fact; c.flags.add('friends'); return c; };
    const ls = banter.exchange('pre.friends', (who) => { const side = who === 'first' ? first : second; return { side, ctx: sc(side) }; }, { type: tie.type });
    return ls.filter((l, i) => i === 0 || l.side !== ls[i - 1].side);          // the two always take turns, nobody talks twice in a row
  }

  // v11 item 24: single lines written for one exact pair (tie.pre = [id, text], tie.post = ['w'|'l', text]); the least recently used one is picked. A pre line never says who won; a post line is only built into the part after the result.
  function pairLine(f, tie, kind) {
    const list = tie && tie[kind]; if (!list || !list.length) return null;
    const key = keyOf(f.a, f.b), ids = rng.fork('pl' + kind + n).shuffle(list.map((_, i) => i)).map((i) => 'tiel:' + kind + ':' + key + ':' + i);
    const id = ledger.lru('pair', ids), i = +id.split(':').pop(), [who, text0] = list[i];
    const side = kind === 'pre' ? (who === f.a ? 'a' : 'b') : ((who === 'w') === (f.duel.winner === 'a') ? 'a' : 'b'), c = sideCtx(f, side), text = banter.constructor.fill(text0, c.slots);
    if (!text) return null; ledger.mark('pair', id);
    return { side, text, tag: 'friends.pair.' + kind, id };
  }

  function makeRehook(f) {
    const ids = [...alive].sort(), opts = [];
    const unfought = R.no === 1 ? [] : [...queue].sort().filter((id) => byId.get(id).notable && id !== f.a && id !== f.b);          // a teaser needs a country that is surely still to come this round
    if (unfought.length) opts.push(['teaser', { T: nm(rng.pick(unfought)) }]);
    const walls = ids.filter((id) => byId.get(id).nbrs.filter(live).length >= 2);
    if (walls.length) { const w = rng.pick(walls), nb = byId.get(w).nbrs.filter(live).sort(); const p = rng.pick(nb), q = rng.pick(nb.filter((x) => x !== p)); opts.push(['threat', { W: nm(w), P: nm(p), Q: nm(q) }]); }
    const fav = [...favour.entries()].filter(([id, c]) => live(id) && c > 0).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0];
    if (fav) opts.push(['favourite', { F: nm(fav[0]) }]);
    if (lastUpset && live(lastUpset.w)) opts.push(['upset', { W: nm(lastUpset.w), L: nm(lastUpset.l) }]);
    for (const [type, slots] of rng.fork('rehook-type' + n).shuffle(opts.filter(([ty]) => ty !== lastRehook))) { const line = banter.say('rehook.' + type, { slots, flags: new Set() }, { max: 80 }); if (line) { lastRehook = type; rehooks++; return { type, text: line.text }; } }
    return null;
  }

  // lay lines out one after another: each item starts at its preferred time or when the line before it ends (plus a breath), whichever is later; an item that would not finish before `limit` is dropped
  const seqLines = (items, startAt, limit) => { const res = []; let at = startAt; for (const it of items) { if (!it) continue; const d = speechDur(it.text), when = Math.max(at, it.min || 0); if (when + d > limit) continue; res.push({ side: it.side, text: it.text, tag: it.tag, ...(it.id ? { id: it.id } : {}), at: +when.toFixed(2), dur: +d.toFixed(2) }); at = when + d + 0.45; } return { lines: res, end: at }; };
  const say1 = (tags, slots, fb, side, flags = []) => { const l = banter.say(tags, { slots, flags: new Set(flags) }, { max: 90 }) || (fb ? { text: fb, tag: [].concat(tags)[0] + '.plain' } : null); return l ? { side, text: l.text, tag: l.tag, id: l.id } : null; };
  // v11 item 2: BALLS ASK FOR VOTES FOR THEMSELVES. About one vote beat in two gets a line from a host ball in its own voice ({me} = that ball, {them} = the other host); never the same ball twice in a row (boost windows share the same memory);
  // the ball must be pickable right now. withSelf() adds it as a third line; where a third line does not fit the beat it takes the place of the reply.
  let lastSelf = null;
  const selfAsk = (tag, hs, salt, flags = []) => {
    const xr = rng.fork('self:' + salt); if (!xr.chance(0.5)) return null;
    const order = xr.chance(0.5) ? [0, 1] : [1, 0], i = order.find((k) => hs[k] && hs[k] !== lastSelf && chat.can(hs[k]) && !inPair.has(hs[k])); if (i == null) return null;
    const l = say1([tag], { me: nm(hs[i]), them: hs[1 - i] ? nm(hs[1 - i]) : null }, null, i === 0 ? 'a' : 'b', flags); return l ? { ...l, host: hs[i] } : null;
  };
  const withSelf = (items, extra, startAt, limit, replaceMin) => {
    if (!extra) return { ...seqLines(items, startAt, limit), landed: null };
    const mine = { ...extra, min: replaceMin }, third = seqLines([...items, mine], startAt, limit);
    if (third.lines.some((l) => l.text === extra.text)) { if (extra.host) lastSelf = extra.host; return { ...third, landed: third.lines.find((l) => l.text === extra.text) }; }
    const alt = seqLines([items[0], mine, ...items.slice(2)], startAt, limit), got = alt.lines.find((l) => l.text === extra.text); if (got && extra.host) lastSelf = extra.host;
    return { ...alt, landed: got || null };
  };
  // v11 item 22: BALLS ASK FOR LIKES, SUBSCRIBES AND SHARES: at most once every 10 minutes of show time, in a vote beat only (never in a boost window or a roll, never with vote.nextgame), rotating like, subscribe, share; the screen shows an icon while the line plays
  const SUPPORT = ['like', 'sub', 'share'], support = { lastT: -300, k: 0 };
  const supportAsk = (hs, now) => { if (now - support.lastT < 600) return null; const kind = SUPPORT[support.k % 3], i = hs[0] ? 0 : 1, l = hs[i] ? say1(['support.' + kind], { me: nm(hs[i]) }, null, i === 0 ? 'a' : 'b') : null; return l ? { ...l, supportKind: kind } : null; };
  const voteSecs = (no) => S.voteSeconds[Math.max(0, Math.min(no - 1, S.voteSeconds.length - 1))];
  // what the corner timer counts down to once a fight is over: the next vote window, or the short recap before a forced last pair. After the last fight of round 1 a resurrection ballot follows with its own timer.
  const nextRoundWin = (no) => ((F >> (no - 1)) <= 2 ? { secs: S.forcedSeconds, label: 'NEXT FIGHT IN' } : { secs: voteSecs(no), label: 'VOTE CLOSES IN' });
  // Is a chaos ballot due when the fight that is on now ends? Then no vote window follows (the ballot has its own clock, and the pair comes from the ballot), so the corner must not count down to a vote.
  // The same test the round loop makes (a timer or a viewer goal, and at least 4 flags to choose from); endT = when this fight beat will end, decided = the fight has already been decided (its loser is out).
  const chaosDue = (endT, decided) => {
    if (R.size === 2 && !R.comeback) return false;
    const qs = R.pair < R.pairs && !R.comeback ? queue.size : alive.size - (decided ? 0 : 1), rem = remaining() - (decided ? 0 : 1);
    if (qs < 4) return false;
    const goal = rem >= 5 && goalsHit(S.goals || [], show.goalsReached, show.viewers ? show.viewers() : null).length > 0;
    return (chaosOn && endT >= nextChaos) || goal;
  };
  const upNext = (endT = t, decided = false) => {
    if (chaosDue(endT, decided)) return { secs: 0, label: null };
    if (R.comeback) return nextRoundWin(2);
    if (R.pair < R.pairs) return modeFor(R.pair + 1) === 'forced' ? { secs: S.forcedSeconds, label: 'NEXT FIGHT IN' } : { secs: voteSecs(R.no), label: 'VOTE CLOSES IN' };
    if (R.size === 2) return { secs: 0, label: null };
    if (R.no === 1 && S.revive && ROUNDS > 1 && !revived && out.length >= 2) return { secs: 0, label: null };
    return nextRoundWin(R.no + 1);
  };

  function* fight(a, b, { opening = false, twist = null, pick = null, comeback = false } = {}) {
    n++;
    const A = byId.get(a), B = byId.get(b), final = !comeback && R.size === 2, lastEight = !comeback && R.size <= 8 && !final;
    const tier = final ? 'big' : opening || lastEight || A.notable || B.notable || (twist && twist.tier === 'notable') ? 'notable' : 'minor', T = TIER[tier], W = Math.max(S.minBoost, lerpK(S.boostSeconds, ACT_K[R.act] ?? 0));
    const f = { A, B, a, b, opening, final, lastEight, tier, neighbours: A.nbrs.includes(b), rematch: !!history.pairs[keyOf(a, b)], left: remaining() - 1, twist: twist ? twist.id : null, comeback, duel: null, boost: { side: null, amount: 0, votes: { a: 0, b: 0 } } };
    fought.add(a); fought.add(b); inPair.clear(); inPair.add(a); inPair.add(b);
    const streaks = { a: streak.get(a) || 0, b: streak.get(b) || 0 }, badges = { a: giant.has(a) ? ['GIANT KILLER'] : [], b: giant.has(b) ? ['GIANT KILLER'] : [] };
    const twistTag = twist ? { id: twist.id, name: TWISTS[twist.id].name, text: TWISTS[twist.id].text, ally: twist.ally || null } : null;
    // v11 item 19: an ally rolls its own d20 (its own rng fork, so every other roll of the run is unchanged): 1 to 7 gives +1, 8 to 14 gives +2, 15 to 20 gives +3
    const ally = twist && twist.id === 'alliance' && twist.ally && !twist.noMods ? (() => { const roll = rng.fork('ally:' + n).d(20); return { id: twist.ally, side: twist.allySide || 'a', roll, bonus: roll <= 7 ? 1 : roll <= 14 ? 2 : 3 }; })() : null;
    const rehook = !opening && t >= nextRehook ? makeRehook(f) : null; if (rehook) nextRehook = t + gap();
    // MATCH-UP beat = the BOOST WINDOW (20 to 30 s): chat boosts one side and calls the winner while the two balls talk. The votes for the fight after this one keep coming in the whole time.
    chat.beginFight(a, b);
    const tie = tieMap.get(keyOf(a, b)) || (f.neighbours ? { type: 'border' } : null); let friends = null, intro;
    const lead = !pick ? null : pick.how === 'd20' ? say1(['pair.d20'], { a: A.name, b: B.name }, 'Chat is quiet, so the d20 picks this fight!', 'a') : pick.how === 'half' ? say1(['pair.half'], { a: A.name, b: B.name }, 'Only one country got votes, so the d20 picks the opponent!', 'a')
      : pick.how === 'last' ? say1(['pair.last'], { a: A.name, b: B.name }, 'Last pair of the round, so no vote: the two left fight!', 'a') : pick.how === 'revenge' ? say1(['pair.revenge'], { a: A.name, b: B.name }, `${A.name} is back from the dead and wants ${B.name}!`, 'a')
      : pick.how === 'challenge' ? say1(['pair.challenge'], { a: A.name, b: B.name }, `Chat picked the challenger for the defending champion!`, 'a') : null;
    // the ally walks in at 0.25 s and says its line first (the bank ally.join); everything else starts after it
    const allyNames = ally ? { ally: nm(ally.id), pal: nm(ally.side === 'a' ? a : b), foe: nm(ally.side === 'a' ? b : a), a: A.name, b: B.name } : null;
    const allyLine = ally ? say1(['ally.join'], allyNames, `${allyNames.ally} joins ${allyNames.pal}!`, 'x') : null, allyDur = allyLine ? +speechDur(allyLine.text).toFixed(2) : 0, shift = allyLine ? Math.max(0, 0.6 + allyDur + 0.4 - 1.0) : 0;
    const startAt = (lead ? 1.0 + speechDur(lead.text) + 0.6 : 1.0) + shift, introLimit = Math.max(startAt + 4, W * 0.55);
    if (tie && !final && rng.fork('friend' + n).chance(tie.type === 'border' ? S.friendBorder : S.friendTie)) {
      const cand = layout(friendLines(f, tie), startAt, introLimit);
      if (cand.lines.length >= 2) { intro = cand; friends = { type: tie.type, label: tieLabels[tie.type] || 'FRIENDLY MATCH' }; friendly++; }
    }
    if (!intro) {
      const gen = banter.exchange(tier === 'big' ? 'pre.final' : tier === 'notable' ? 'pre.notable' : 'pre.minor', (who) => ({ side: who, ctx: sideCtx(f, who) }));
      const pl = tie && tie.pre && rng.fork('pairpre' + n).chance(S.pairPre) ? pairLine(f, tie, 'pre') : null;   // v11 item 24: a line written for exactly this pair opens the talk
      intro = layout(pl ? [pl, ...gen.filter((l, i) => !(i === 0 && l.side === pl.side))] : gen, startAt, introLimit);
    }
    const sl = { a: A.name, b: B.name };
    // v11 item 2: in about half of the boost windows the ball whose side has had fewer votes so far asks for the boost itself ("Type {me} to boost me"). The votes of THIS fight do not exist yet when the beat is built, so 'behind' is judged on the votes of the earlier fights.
    let askLine = null; { const xr = rng.fork('bself:' + n); if (!comeback && xr.chance(0.5)) { const fa = favour.get(a) || 0, fb2 = favour.get(b) || 0; let side = fa === fb2 ? (xr.chance(0.5) ? 'a' : 'b') : fa < fb2 ? 'a' : 'b'; if ((side === 'a' ? a : b) === lastSelf) side = side === 'a' ? 'b' : 'a';
        const me = side === 'a' ? A : B, them = side === 'a' ? B : A, l = (side === 'a' ? a : b) === lastSelf ? null : say1(['boost.self'], { me: me.name, them: them.name, a: A.name, b: B.name }, null, side); if (l) { askLine = l; lastSelf = me.id; } } }
    if (!askLine) askLine = say1(['boost.ask'], sl, `Who wins this one? Type ${A.name} or ${B.name} in chat.`, 'b');
    const extras = seqLines([
      { ...askLine, min: Math.max(intro.end, W * 0.45) },
      { ...say1(['boost.close'], sl, 'Ten seconds left to boost!', 'a'), min: W - 10.5 },
      { ...say1(['boost.last'], sl, 'Boost closes now!', 'b'), min: W - 4.2 },
    ].filter((x) => x.text), intro.end, W - 0.3);
    const mlines = [...(allyLine ? [{ side: 'x', speaker: ally.id, text: allyLine.text, tag: allyLine.tag, at: 0.6, dur: allyDur }] : []), ...(lead ? [{ side: lead.side, text: lead.text, tag: lead.tag, at: +(1.0 + shift).toFixed(2), dur: +speechDur(lead.text).toFixed(2) }] : []), ...intro.lines, ...extras.lines].sort((p, q) => p.at - q.at);
    const nx0 = upNext(t + W + T.tension + T.roll + T.tail);                      // an estimate: the fight is not decided yet (the matchup beat does not show a next-vote clock anyway)
    yield push({ type: 'matchup', n, act: R.act, round: infoOf(R), tier, a, b, final, opening, duration: W, lines: mlines, rehook, mutator: mutator ? mutator.id : null, rematch: f.rematch, friends, streaks, badges, twist: twistTag, ally: ally ? { id: ally.id, side: ally.side } : null, pick: pick ? { how: pick.how, votes: pick.votes } : null, nextIn: nx0.secs });
    // the chat boost is whatever was voted by now; then the dice
    f.boost = chat.endFight();
    if (twist && twist.noMods) f.boost = { ...f.boost, side: null, amount: 0 };          // sudden death: the votes are shown but nothing is added
    for (const [side, v] of [['a', f.boost.votes.a], ['b', f.boost.votes.b]]) favour.set(side === 'a' ? a : b, (favour.get(side === 'a' ? a : b) || 0) + v);
    const mods = mutator && mutator.fightMods ? mutator.fightMods({ a: A, b: B, state: { won, votes: f.boost.votes } }) : { a: [], b: [] };
    const m = { a: mods.a.slice(), b: mods.b.slice() };
    if (twist && twist.noMods) { m.a = []; m.b = []; } else if (twist) { m.a.push(...twist.mods.a); m.b.push(...twist.mods.b); }
    if (ally) m[ally.side].push({ label: 'ally ' + byId.get(ally.id).name, v: ally.bonus, ally: ally.id });
    if (f.boost.side) m[f.boost.side].push({ label: 'chat boost', v: f.boost.amount });
    // v11 item 20: Roulette gives one random side a random modifier (not in sudden death, where nothing is added); Advantage Day and Wild Crits change the duel's rules
    const roul = mutator && mutator.roulette && !(twist && twist.noMods) ? mutator.roulette(rng.fork('roulette:' + n)) : null;
    if (roul) m[roul.side].push({ label: 'roulette', v: roul.v, roulette: true });
    const mRules = mutator && mutator.rules ? mutator.rules({ a: A, b: B }) : null;
    f.duel = rollDuel({ rng: rng.fork('dice:' + n), mods: m, rules: mRules ? { ...DEFAULT_RULES, ...mRules } : DEFAULT_RULES });
    chat.setHold([a, b]);                                                          // v11: from now until the result is on screen nothing about the two fighters may leak through chat (the host releases it 0.6 s after the result)
    const winner = f.duel.winner === 'a' ? a : b, loser = f.duel.winner === 'a' ? b : a, W2 = byId.get(winner), L = byId.get(loser);
    f.upset = isUpset(W2, L); if (f.upset) { upsets++; lastUpset = { w: winner, l: loser }; upsetList.push({ n, winner, loser, ratio: L.pop / Math.max(1, W2.pop) }); }
    // PREDICTIONS: the calls made before the roll are scored now (a right call on an upset is worth 3)
    const pbPrev = chat.pred.top(5), pred = chat.settlePrediction(f.duel.winner, f.upset), pbNow = chat.pred.top(5);
    const streakAfter = (streak.get(winner) || 0) + 1; if (f.upset) giant.add(winner);
    // state
    alive.delete(loser); out.push(loser); outSet.add(loser); if (!comeback) roundOut.push(loser); conq.set(loser, winner); inPair.clear(); syncQueue(); won.clear(); won.add(winner); streak.set(winner, (streak.get(winner) || 0) + 1); streak.set(loser, 0); longest = Math.max(longest, streak.get(winner));
    const pk = keyOf(a, b), rec = history.pairs[pk] || (history.pairs[pk] = {}); rec[winner] = (rec[winner] || 0) + 1;
    if (f.boost.side) bestBoost++;
    // bystander: a living neighbour of the country that just fell
    const xs = L.nbrs.filter((id) => live(id) && id !== winner).sort(), x = xs.length ? byId.get(rng.fork('x' + n).pick(xs)) : null;
    const xM = x ? x.nbrs.find((id) => live(id) && id !== x.id) : null;
    const post = banter.exchange(tier === 'big' ? 'post.final' : tier === 'notable' ? 'post.notable' : 'post.minor', (who) => {
      if (who === 'a' || who === 'b') return { side: who, ctx: sideCtx(f, who) };
      if (who === 'win' || who === 'lose') { const s2 = (who === 'win') === (f.duel.winner === 'a') ? 'a' : 'b'; return { side: s2, ctx: sideCtx(f, s2) }; }
      if (who === 'boosted') return f.boost.side ? { side: f.boost.side, ctx: sideCtx(f, f.boost.side) } : null;
      if (who === 'bystander') return x ? { side: 'x', ctx: { slots: { X: L.name, M: xM ? nm(xM) : null, me: x.name, meCont: x.cont, mePop: popTxt(x.pop), meNbrTxt: nbrTxt(x.nbrs.length), meLetters: x.name.replace(/[^A-Za-z]/g, '').length }, flags: new Set(['bystander', 'id:' + x.id]) }, id: x.id } : null;   // v11 item 9: the bystander has its own id flag and name slots, so bystander.joke can be about the bystander
      return null;
    });
    for (const l of post) if (l.side === 'x') l.speaker = x.id;
    { const pp = tie && tie.post && rng.fork('pairpost' + n).chance(S.pairPost) ? pairLine(f, tie, 'post') : null; if (pp) post.push(pp); }   // v11 item 24: one winner or loser line written for exactly this pair, after the result
    // BUILD-UP before the roll (4 to 8 s): the dice hover and shake, the balls get nervous and talk. Then a fast roll (v8); a critical roll flies a little slower.
    const rollT = f.duel.nat ? +(T.roll * S.critSlow).toFixed(2) : T.roll, rollAt = +(T.tension + (roul ? 2.6 : 0)).toFixed(2);   // the roulette wheel needs its own 2.6 s inside the build-up (spin 0.8 to 2.6, result held to 3.3, then the 3-2-1)
    const tl1 = say1(['tension'], sl, 'Here it comes.', 'a'), tl2 = say1(['tension.reply', 'tension'], sl, 'Do not look.', 'b');
    const tens = seqLines([{ ...tl1, min: 0.7 }, { ...tl2, min: T.tension * 0.55 }].filter((q) => q.text), 0.7, rollAt - 0.5).lines;
    const ties = []; for (let k = 1; k < f.duel.pairs.length; k++) { const line = banter.say('reroll', { slots: {}, flags: new Set(['rerolled']) }); if (line && rng.chance(0.7)) ties.push({ side: k % 2 ? 'a' : 'b', text: line.text, tag: line.tag, at: rollAt + k * (rollT + 0.8) }); }
    const resultAt = +(rollAt + f.duel.pairs.length * rollT + (f.duel.pairs.length - 1) * 0.8).toFixed(2);
    const allyRes = ally ? say1([ally.side === f.duel.winner ? 'ally.win' : 'ally.lose'], allyNames, ally.side === f.duel.winner ? `${allyNames.ally} did it!` : `${allyNames.ally} tried.`, 'x') : null, allyEnd = allyRes ? resultAt + 0.45 + speechDur(allyRes.text) + 0.3 : 0;
    const lp2 = layout(post, Math.max(resultAt + 1.0, allyEnd), 1e9);      // the ally speaks first; the exchange waits for it
    if (allyRes) lp2.lines.push({ side: 'x', speaker: ally.id, text: allyRes.text, tag: allyRes.tag, at: +(resultAt + 0.45).toFixed(2), dur: +speechDur(allyRes.text).toFixed(2) }); let duration = Math.max(resultAt + T.tail, lp2.end + 2.0); if (f.duel.nat) duration = Math.max(duration, resultAt + 6.5);
    duration = +duration.toFixed(2);
    const [ra, rb] = f.duel.pairs[f.duel.pairs.length - 1];
    let cliff = !comeback && R.pair === R.pairs ? (R.no === 1 ? 'strikes' : R.no === 2 ? 'midfield' : R.size === 4 ? 'final' : null) : null; if (cliff && cliffsFired.has(cliff)) cliff = null; if (cliff) cliffsFired.add(cliff);   // the last fight of a round announces the next one, once
    const cliffLine = cliff ? banter.say('cliff.' + cliff, { slots: {}, flags: new Set() }, { max: 80 }) : null;
    const advTxt = (side) => { const d = f.duel.adv === side ? f.duel.advDice[f.duel.advDice.length - 1] : null; return d ? ` (best of ${d[0]} and ${d[1]})` : ''; };
    const caption = `${A.name} ${ra}${advTxt('a')}${modTxt(f.duel.mods.a)}, ${B.name} ${rb}${advTxt('b')}${modTxt(f.duel.mods.b)}. ${W2.name} ${final ? 'wins it all' : 'wins'}.`;
    const nat = f.duel.nat ? { who: f.duel.nat[0], good: natGood(f.duel.nat), roll: f.duel.natRoll, ...natWords(f.duel.natRoll), text: `${natWords(f.duel.natRoll).word} ${f.duel.natRoll}` } : null;   // v11 item 20: Wild Crits can make this a CRITICAL 19 or a CRITICAL 2
    // NAME SHOUT-OUT: the viewer who voted the winner in is credited on screen
    const pickRec = picked.get(winner), shout = pickRec ? { text: `${possessive(pickRec.name)} pick ${W2.name} ${final ? 'wins it all!' : 'goes through!'}${pickRec.others > 0 ? ` (+${pickRec.others} more)` : ''}`, at: +(resultAt + 0.9).toFixed(2) } : null;
    // CLIP MARKERS: where to cut a highlight from after the stream
    const marks = []; if (f.upset) marks.push(mark(resultAt, 'upset', `${W2.name} beat ${L.name}`)); if (f.duel.nat) marks.push(mark(resultAt - 0.1, 'critical', `${nat.word === 'NATURAL' ? 'Natural' : 'Critical'} ${nat.roll}: ${A.name} v ${B.name}`)); if (final) marks.push(mark(rollAt, 'final', `The final roll: ${A.name} v ${B.name}`));
    if (f.duel.nat) crits++; if (shout) shouts++;
    const nx = upNext(t + duration, true);                                          // exact now: the fight is decided and its length known
    const fb = push({ type: 'fight', n, act: R.act, round: infoOf(R), tier, a, b, final, opening, duration, rollAt, resultAt, tension: rollAt, pairs: f.duel.pairs, totals: f.duel.totals, mods: f.duel.mods, nat,
      adv: f.duel.adv ? { side: f.duel.adv, dice: f.duel.advDice } : null, roulette: roul ? { side: roul.side, v: roul.v, at: 0.8, land: 2.6, off: 3.3 } : null,
      winner, loser, upset: f.upset, boost: f.boost, lines: [...tens, ...ties, ...lp2.lines].sort((p, q) => p.at - q.at), caption, stamps: { [winner]: final ? 'WINS' : 'THROUGH', [loser]: 'OUT' }, left: remaining(), out: out.slice(-8), cliff: cliffLine ? cliffLine.text : null,
      streaks, streaksAfter: { [winner]: streakAfter, [loser]: 0 }, badges, badgeNew: f.upset ? winner : null, predicted: pred, pb: pbNow, pbPrev, shout, twist: twistTag, ally: ally ? { id: ally.id, side: ally.side, roll: ally.roll, bonus: ally.bonus } : null, marks, nextIn: nx.secs, nextLabel: nx.label });
    fightBeats.set(n, fb); yield fb;
    return { winner, loser, final, upset: f.upset };
  }

  // ---- 1. cold open: the title card. The opening window ("name a country") is already open: it runs lobbySeconds from now, however quiet chat is.
  const poolNotable = pool.filter((c) => c.notable), shuffled = rng.fork('open').shuffle(poolNotable.length >= 2 ? poolNotable : pool);
  // the ONE running vote starts here. In round 1 any country in the pool can be named (queue); the defending champion has its own slot, so a vote for it is told so. whyNot() explains every vote that cannot count right now.
  const defenderIn = !!(defender && poolIds.has(defender) && S.field > 2); defPending = defenderIn;
  const defSlot = defenderIn ? Math.max(2, Math.min(3 + rng.fork('defslot').int(4), F / 2)) : 0;      // round 1: the defender's fight is one of pairs 3 to 6 (or the last pair of a very small field)
  for (const id of poolIds) if (!(defenderIn && id === defender)) queue.add(id);
  // why a country cannot be picked right now: 'fighting' (in the pair on screen, and for both fighters until their result has been shown), 'out' (lost a fight in this run), 'through' (won in this round and is
  // back next round), 'defender' (the champion has its own slot), 'notdrawn' (never drawn into this run's field: the pairs are all made and it was not in them). Nothing says 'out' for a flag that never fought.
  const whyNot = (id) => (chat.isHeld(id) || inPair.has(id) ? 'fighting' : outSet.has(id) ? 'out' : defPending && id === defender ? 'defender' : alive.has(id) ? 'through' : 'notdrawn');
  // v11 items 14 and 16: is the pool open (opening vote and round 1 until the last pair is drawn: any country in the pool the run was given) or limited (everything after: only the flags still to be drawn this round)?
  const poolOpenNow = () => R.no === 1 && !R.comeback && !closed;
  const roundLower = () => (R.comeback ? null : R.size === 2 ? 'the final' : R.size === 4 ? 'the semi-finals' : R.size === 8 ? 'the quarter-finals' : 'the round of ' + R.size);
  const ngDone = new Set(), ngRng = rng.fork('nextgame');                          // the rounds that already said it
  const poolFlags = () => (poolOpenNow() ? ['poolOpen'] : ['poolLimited']), poolSlots = () => ({ P: queue.size, R: roundLower() });
  // v11 item 5: {ex1} {ex2} {ex3} = three countries that can be voted for RIGHT NOW (chat.can, not in a pair, not out), preferring well-known ones, written in their short form (UK, USA). Fewer than two pickable: no slots, so every line that wants an example is skipped.
  const shortName = (c) => { const a = (c.aliases || []).find((x) => /^[A-Z]{2,3}$/.test(x) && x !== 'ROK'); return a && c.name.length > 8 ? a : c.name; };
  const exSlots = (salt) => {
    const ids = [...queue].filter((id) => !inPair.has(id) && !outSet.has(id) && chat.can(id)).sort(), good = ids.filter((id) => byId.get(id).notable && byId.get(id).name.length <= 14), xr = rng.fork('ex:' + salt), out2 = [];
    for (let k = 0; k < 3 && ids.length > out2.length; k++) { const from = (good.length && xr.chance(0.7) ? good : ids).filter((id) => !out2.includes(id)); if (!from.length) break; out2.push(xr.pick(from)); }
    return out2.length >= 2 ? Object.fromEntries(out2.map((id, k) => ['ex' + (k + 1), shortName(byId.get(id))])) : {};
  };
  let roundField = [];                                                              // the countries of this round (set when a round starts), so the screen can show who is still to be drawn, who is through and who is out
  const poolInfo = () => ({ N: queue.size, round: roundLower(), field: roundField.slice(), pick: roundField.filter((id) => queue.has(id)), fight: roundField.filter((id) => inPair.has(id)), through: roundField.filter((id) => alive.has(id) && !queue.has(id) && !inPair.has(id)), out: roundOut.slice() });
  const nextRoundName = () => { const z = R.size / 2; return z <= 1 ? null : z === 2 ? 'the final' : z === 4 ? 'the semi-finals' : z === 8 ? 'the quarter-finals' : 'the round of ' + z; };
  chat.beginRun(poolIds); chat.setEligible(queue, whyNot, (id) => (whyNot(id) === 'through' ? { round: nextRoundName() } : {}));
  yield push({ type: 'open', act: 'Opening Votes', duration: 8, voteEnd, voteLen: voteEnd, caption: meta.tagline, lastWinner: history.lastWinner, defender: defender && poolIds.has(defender) ? defender : null, round: OPEN_ROUND, lobby: true, mutator: mutator ? { id: mutator.id, name: mutator.name, caption: mutator.caption } : null });
  // THANK-YOUS happen only here, while the opening countdown runs: two host balls (the most-voted countries) thank donors, new members, gift givers and new subscribers.
  // The window stretches (up to thanksExtend seconds in all) so every waiting callout fits; what still does not fit waits for the next run's opening window.
  const hostsOf = () => { const ids = [...chat.nextTop(2).map((r) => r.id), shuffled[0].id, shuffled[1].id].filter((id, i, arr) => arr.indexOf(id) === i); return [ids[0], ids[1]]; };
  const short = (nme) => (nme.length > 14 ? nme.slice(0, 14) : nme);
  function thanksFor(items, limit) {
    const lines = [], shown = [], rest = []; let at = 1.6;
    for (const [k, it] of items.entries()) {
      const A = k % 2 ? 'b' : 'a', B = A === 'a' ? 'b' : 'a', flags = new Set();
      const tags = it.kind === 'donation' ? (it.big ? ['thanks.donation.big', 'thanks.donation'] : ['thanks.donation']) : it.kind === 'gift' ? ['thanks.gift'] : it.kind === 'member' ? ['thanks.member'] : [it.count === 1 ? 'thanks.sub.one' : it.count <= 3 ? 'thanks.sub.few' : 'thanks.sub.many'];
      const slots = it.kind === 'sub' ? { names: it.count > 3 ? it.names.map(short).join(', ') : listTxt(it.names.map(short)), more: it.more } : { name: short(it.name), gifts: it.gifts === 1 ? 'a membership' : it.gifts + ' memberships' };
      const l1 = banter.say(tags, { slots, flags }, { max: 100 }) || { text: it.kind === 'sub' ? 'Welcome, new subscribers!' : `Thank you ${slots.name}!`, tag: 'thanks.plain' };
      const own = [{ side: A, text: l1.text, tag: l1.tag }];
      if (it.big) { const l2 = banter.say('thanks.donation', { slots, flags }, { max: 80 }); if (l2) own.push({ side: B, text: l2.text, tag: l2.tag }); }
      let start = at; const placed = [];
      for (const [j, l] of own.entries()) { const d = speechDur(l.text); if (start + d > limit - 0.8) { if (j === 0) { rest.push(...items.slice(k)); break; } break; } placed.push({ ...l, at: +start.toFixed(2), dur: +d.toFixed(2) }); start += d + 0.4; }
      if (!placed.length) break;
      lines.push(...placed); at = start + 0.3;
      const who = it.kind === 'sub' ? (it.count > 3 ? it.names.map(short).join(', ') + ' +' + it.more : it.names.map(short).join(', ')) : short(it.name);
      shown.push({ kind: it.kind, who, count: it.count || 1, gifts: it.gifts || 0, big: !!it.big, at: placed[0].at, end: +(placed[placed.length - 1].at + placed[placed.length - 1].dur).toFixed(2) });
    }
    return { lines, shown, rest, end: at };
  }
  // ---- 2. THE OPENING WINDOW (the lobby): cards rotate every lobbyBeat seconds (how to play, the Hall of Champions, the defending champion) while chat names countries. It runs to the end of the
  // countdown whatever chat does: a silent chat does NOT skip it. A hurry-up line goes out when chat is quiet. The two most-voted countries fight first.
  let lobbyK = 0, introSaid = false;   // v11 item 20: the first lobby beat with free air starts with a line about today's twist
  function* lobbyBeats() {
    for (;;) {
      const waiting = S.thanksPerBeat > 0 ? chat.thanksWaiting() : 0;
      if (!(t < voteEnd || waiting)) break;
      const room = Math.min(S.thanksBeatMax, voteEnd + (S.thanksExtend - extended) - t), items = waiting && room >= 10 ? chat.takeThanks(S.thanksPerBeat) : [];
      if (!items.length && t >= voteEnd) break;
      let dur = Math.min(S.lobbyBeat, Math.max(4, +(voteEnd - t).toFixed(2))), th = { lines: [], shown: [] };
      if (items.length) {
        th = thanksFor(items, room); chat.requeue(th.rest);
        if (!th.lines.length) { if (t >= voteEnd) break; } else { dur = Math.max(dur, Math.min(room, +(th.end + 1.0).toFixed(2))); thanked += th.shown.length;
          const over = t + dur - voteEnd; if (over > 0) { const add = Math.min(over, S.thanksExtend - extended); voteEnd += add; extended += add; } }
      }
      const rows = chat.nextTop(5), hs = hostsOf(), cards = lobbyCards({ hall: show.hall, byId, ex: Object.values(exSlots('c' + lobbyK)), goalsOn: show.viewers() != null && (S.goals || []).length > 0 }), card = { k: lobbyK, ...cards[lobbyK % cards.length] }; lobbyK++;
      // the hosts talk through the window: how the vote stands, a call for votes when it is quiet (not when thank-yous fill the beat)
      let lines = th.lines; if (!lines.length && dur >= 8) {
        const ld = rows[0], sc = rows[1], sl = { a: ld ? nm(ld.id) : null, b: sc ? nm(sc.id) : null, n: ld ? ld.n : 0, ...exSlots('l' + lobbyK) };
        const intro = mutator && mutator.short && !introSaid ? say1(['mut.' + mutator.id.split(':')[0]], { band: mutator.band ? `${mutator.band[0]} to ${mutator.band[1]}` : null, colour: mutator.colour || null }, mutator.caption.split('. ').slice(1).join('. ') || mutator.caption, 'a') : null; if (intro) introSaid = true;
        const q = intro ? intro : !ld ? say1(['lobby.quiet', 'vote.quiet'], sl, 'Nobody has voted yet. Type a country name to enter it!', 'a', ['poolOpen']) : sc && ld.n - sc.n <= 1 ? say1(['lobby.close', 'vote.close'], sl, `${sl.a} and ${sl.b} are neck and neck.`, 'a', ['poolOpen']) : say1(['lobby.lead', 'vote.lead'], sl, `${sl.a} leads. Anyone backing ${sl.b || 'someone else'}?`, 'a', ['poolOpen']);
        const r = ld && !intro ? say1(['lobby.reply', 'vote.reply'], sl, null, 'b', ['poolOpen']) : null, sf = intro ? null : selfAsk('lobby.self', hs, 'l' + lobbyK, ['poolOpen']);
        lines = withSelf([{ ...q, min: 1.5 }, r ? { ...r, min: 5 } : null], sf, 1.5, dur - 0.8, 5).lines;
      }
      yield push({ type: 'vote', phase: 'lobby', more: t + dur < voteEnd - 0.05, act: 'Opening Votes', round: OPEN_ROUND, duration: dur, board: rows, slots: chat.nextVoters(), voteEnd: +voteEnd.toFixed(2), voteLen: S.lobbySeconds, hosts: hs, lines, thanks: th.shown, lobby: card });
    }
  }
  yield* lobbyBeats();

  // ---- PAIRING. One running vote picks every pair: when a window closes the top two countries in the TOP 5 fight, their votes are used up and the rest of the tally carries on for the next pair.
  // The last pair of a round is forced (nobody else is left). Round 1: the defending champion has a seeded slot and fights the top-voted challenger.
  const syncQueue = () => { if (closed) { queue.clear(); for (const id of alive) if (!inPair.has(id)) queue.add(id); } };   // once every pair of a round is drawn, chat votes for the NEXT round's pool (the winners so far)
  const modeFor = (pi) => (defPending && R.no === 1 && pi >= defSlot ? (queue.size <= 1 ? 'forced' : 'challenge') : !defPending && queue.size === 2 ? 'forced' : 'vote');
  const formPair = (a, b) => { for (const id of [a, b]) { queue.delete(id); alive.add(id); inPair.add(id); if (!fieldSeen.includes(id)) fieldSeen.push(id); } closed = R.pair >= R.pairs; syncQueue(); };
  let breaks = 0, d20Picks = 0, votedPicks = 0;
  function pickPair() {
    const dr = rng.fork('d20:' + (n + 1)), ids = [...queue].sort(), roll = (list) => { const nn = list.filter((id) => byId.get(id).notable); return nn.length && dr.chance(0.6) ? dr.pick(nn) : dr.pick(list); };
    const mode = modeFor(R.pair); let a, b, how = 'votes', rows = [];
    if (mode === 'challenge' || (defPending && R.no === 1 && R.pair >= defSlot)) {          // the defending champion v the top-voted challenger
      rows = chat.nextTop(1); a = defender; b = rows[0] ? rows[0].id : ids.length ? roll(ids) : null; how = 'challenge'; defPending = false;
      if (b == null) throw new Error('no challenger left for the defender');
    } else if (mode === 'forced') {
      const two = dr.chance(0.5) ? [ids[1], ids[0]] : ids; a = two[0]; b = two[1]; how = R.size === 2 ? null : 'last';
    } else {
      rows = chat.nextTop(2); a = rows[0] ? rows[0].id : null; b = rows[1] ? rows[1].id : null;
      if (!a) { a = roll(ids); how = 'd20'; }
      if (!b) { const nb = byId.get(a).nbrs.filter((x) => queue.has(x)).sort(); b = nb.length && dr.chance(0.5) ? dr.pick(nb) : roll(ids.filter((x) => x !== a)); if (how === 'votes') how = 'half'; }
    }
    const votes = how === 'challenge' ? [0, rows[0] ? rows[0].n : 0] : [rows[0] ? rows[0].n : 0, rows[1] ? rows[1].n : 0];
    for (const r of rows.slice(0, 2)) picked.set(r.id, { name: r.by, others: r.others });
    if (how === 'votes' || (how === 'challenge' && rows.length)) votedPicks++; else if (how) d20Picks++;
    chat.usePair([a, b]); formPair(a, b);
    return { a, b, pick: how ? { how, votes } : null };
  }

  // ---- the opening vote has closed: the top two in the TOP 5 fight first (the d20 fills in when chat named fewer than two)
  const first2 = pickPair();
  yield push({ type: 'lock', act: R.act, round: infoOf(R), duration: 6, a: first2.a, b: first2.b, pick: first2.pick, left: remaining(), defender: defenderIn ? defender : null, mutator: mutator ? mutator.caption : null, caption: `${S.field} flags, ${R.pairs} fights in round 1. Let the dice decide.` });

  // ---- BREAKS: after every fight the next vote window runs (60 s in round 1, 45 s in rounds 2 and 3, 50 s in the semi-finals) with a countdown, and something is always moving and someone is always talking:
  // a recap of the standings (every 4th break a ball explains the rules instead), then vote beats where the hosts comment on the TOP 5, then a tease of the fight that would be set if the vote ended now.
  // A forced last pair gets only the short recap (12 s): nobody is left to vote between.
  const hostPair = () => { const ids = [...new Set([...alive, ...queue])].filter(hostOk).sort().sort((x, y) => (streak.get(y) || 0) - (streak.get(x) || 0) || (byId.get(y).notable ? 1 : 0) - (byId.get(x).notable ? 1 : 0)); return [ids[0], ids[1]]; };
  const hostsFor = (rows) => { const ids = [...rows.map((r) => r.id), ...hostPair()].filter((id, i, arr) => hostOk(id) && arr.indexOf(id) === i); return [ids[0], ids[1]]; };
  function* breakBeats(last, mode) {
    breaks++; const pf = poolFlags(), ps = poolSlots(), lim = !poolOpenNow();
    const forced = mode === 'forced', N = forced ? S.forcedSeconds : voteSecs(R.no), end = +(t + N).toFixed(2), recapLen = forced ? N : Math.min(S.recapSeconds, +(N * 0.3).toFixed(2)), rest2 = N - recapLen, k = Math.max(1, Math.ceil(rest2 / S.pickBeat)), each = +(rest2 / k).toFixed(2);
    const fp = forced ? (defPending && R.no === 1 ? [defender, [...queue][0]] : [...queue].sort()) : null;
    let rows = chat.nextTop(5), hs = hostsFor(rows); const W2 = last ? byId.get(last.winner) : null, L2 = last ? byId.get(last.loser) : null, left = remaining();
    if (!forced && breaks % 4 === 0) {                   // every few breaks: the rules, said by a ball
      const sl = { a: nm(hs[0]), b: nm(hs[1]), ...ps, ...exSlots('r' + breaks) }, lines = seqLines([say1(['rules.say'], sl, lim ? 'Type one of the flags on screen. When the timer ends, the top two fight.' : 'Type a country name in chat. When the timer ends, the top two in the TOP 5 fight.', 'a', pf), say1(['rules.say.reply', 'rules.say'], sl, 'In the boost window type !boost and a fighter. Every fight is a live d20.', 'b', pf)], 0.8, recapLen - 0.4).lines;
      yield push({ type: 'rules', duration: recapLen, rows: lim ? [`TYPE ONE OF THE ${ps.P} FLAGS TO BACK IT`, 'THE TOP TWO IN THE TOP 5 FIGHT', 'EVERY FIGHT IS A LIVE D20'] : ['TYPE A COUNTRY TO BACK IT', 'THE TOP TWO IN THE TOP 5 FIGHT', 'EVERY FIGHT IS A LIVE D20'], hosts: hs, lines, voteEnd: end, voteLen: N, pool: lim ? poolInfo() : null });
    } else {
      const sl = { winner: W2 ? W2.name : null, loser: L2 ? L2.name : null, N: left, big: last && last.upset ? 'an upset' : null, ...ps };
      const q = say1([last && last.upset ? 'break.upset' : 'break.recap'], sl, W2 ? `${sl.winner} wins. ${sl.loser} is out. ${left} flags left.` : `${left} flags left.`, 'a', (last && last.upset ? ['upset'] : []).concat(forced ? ['forced'] : [])), r = say1(['break.recap.reply'], sl, null, 'b', forced ? ['forced'] : []);
      const strk = [...alive].filter((id) => (streak.get(id) || 0) >= 2).sort((x, y) => (streak.get(y) || 0) - (streak.get(x) || 0) || (x < y ? -1 : 1)).slice(0, 3).map((id) => ({ id, n: streak.get(id) }));
      yield push({ type: 'standings', duration: recapLen, winner: last ? last.winner : null, loser: last ? last.loser : null, upset: !!(last && last.upset), still: left, total: S.field, out: out.slice(-6), streaks: strk, hosts: hs, forcedPair: fp, pool: lim && !forced ? poolInfo() : null, lines: seqLines([{ ...q, min: 0.8 }, r ? { ...r, min: 4 } : null], 0.8, recapLen - 0.4).lines, voteEnd: end, voteLen: N, nextLabel: forced ? 'NEXT FIGHT IN' : 'VOTE CLOSES IN' });
    }
    if (forced) return;
    for (let i = 0; i < k; i++) {
      rows = chat.nextTop(5); hs = hostsFor(rows);
      const isLast = i === k - 1, dur = isLast ? Math.max(6, +(end - t).toFixed(2)) : each, ld = rows[0], sc = rows[1];
      const sl = { a: ld ? nm(ld.id) : null, b: sc ? nm(sc.id) : null, n: ld ? ld.n : 0, m: sc ? sc.n : 0, N: left, ...ps, ...exSlots('v' + breaks + ':' + i) };
      const q = !ld ? say1(['vote.quiet'], sl, lim ? 'Nobody has voted yet. Pick one of the flags on screen.' : 'Nobody has voted yet. Type a country to back it.', 'a', pf) : sc && ld.n - sc.n <= 1 ? say1(['vote.close'], sl, `${sl.a} and ${sl.b} are neck and neck.`, 'a', pf) : say1(['vote.lead'], sl, `${sl.a} is pulling ahead. Anyone backing ${sl.b || 'someone else'}?`, 'a', pf);
      let ng = null; if (lim && R.size <= 16 && !isLast && i <= 1 && !ngDone.has(R.no) && ngRng.chance(0.6)) { ng = say1(['vote.nextgame'], sl, null, 'b', pf); if (ng) ngDone.add(R.no); }     // v11 item 17: once a round at most, 'the next game opens to every flag'
      const r = ng || (ld ? say1(['vote.reply'], sl, null, 'b', pf) : say1(['vote.ask'], sl, null, 'b', pf));
      const challenge = mode === 'challenge', tp = challenge ? (ld ? [defender, ld.id] : null) : ld && sc ? [ld.id, sc.id] : null;
      const tease = isLast ? say1([tp ? 'vote.tease' : 'vote.teaseQuiet'], sl, tp ? `If the vote ended now: ${challenge ? nm(defender) : sl.a} against ${challenge ? sl.a : sl.b}.` : 'No votes? Then the d20 picks the pair.', 'b', pf) : null;
      const hurry = isLast ? say1(['vote.hurry'], sl, 'Ten seconds left to vote!', 'a', pf) : null;
      let sup = null, sf = null; if (!isLast && !ng) { sup = supportAsk(hs, t); if (!sup) sf = selfAsk('vote.self', hs, 'v' + breaks + ':' + i, pf); }
      const built = withSelf([{ ...q, min: 1.2 }, r && !isLast ? { ...r, min: dur * 0.5 } : null, tease ? { ...tease, min: dur - 15 } : null, hurry ? { ...hurry, min: dur - 6 } : null], sup || sf, 1.2, dur - 0.5, dur * 0.5), lines = built.lines;
      const sline = sup && built.landed ? built.landed : null; if (sline) { support.lastT = t; support.k++; }
      yield push({ type: 'vote', phase: 'next', more: !isLast, duration: dur, board: rows, slots: chat.nextVoters(), voteEnd: end, voteLen: N, hosts: hs, lines, support: sline ? { kind: sup.supportKind, at: sline.at, dur: sline.dur } : null, thanks: [], lobby: null, challenge: challenge ? defender : null, tease: tp && isLast ? tp : null, pool: lim ? poolInfo() : null });
    }
  }

  // ---- BALLOTS: a short chat vote between two fights (chaos twists, the resurrection). The beats come in parts of about 5 s so the tallies move on screen; the last part's snapshot is the one the result beat settles.
  const tallyOf = (rows, keys) => Object.fromEntries(keys.map((k) => [k, (rows.find((r) => r.id === k) || { n: 0 }).n]));
  const hostLines = (tags, slots, flags, limit, replyTags) => {
    const out2 = [], l1 = banter.say(tags, { slots, flags: new Set(flags) }, { max: 80 }); if (l1) out2.push({ side: 'a', text: l1.text, tag: l1.tag });
    if (l1 && replyTags) { const l2 = banter.say(replyTags, { slots, flags: new Set(flags) }, { max: 70 }); if (l2) out2.push({ side: 'b', text: l2.text, tag: l2.tag }); }
    return out2;
  };
  // the hosts talk through a ballot too (ask, a reply, a last call), so the ballot window is never silent
  const ballotLines = (kind, p, parts, dur) => {
    const tag = p === 0 ? 'ballot.ask.' + kind : p === parts - 1 ? 'ballot.hurry' : 'vote.reply', side = p % 2 ? 'b' : 'a';
    const l = say1([tag], { a: null, b: null, N: remaining(), ...poolSlots() }, p === 0 ? (kind === 'chaos' ? 'Chaos round! Type 1, 2 or 3.' : 'Type a knocked-out country to bring it back.') : p === parts - 1 ? 'Last seconds to vote!' : null, side, poolFlags());
    return l && l.text ? seqLines([{ ...l, min: 0.7 }], 0.7, dur - 0.4).lines : [];
  };
  // round 1: any country in the world could still be drawn, so a twist is built from the notable ones (a stream of tiny states would not be much of a show); later rounds: whoever is left in the round
  const twistPool = () => { if (R.no !== 1) return queue; const n = new Set([...queue].filter((id) => byId.get(id).notable)); return n.size >= 8 ? n : queue; };
  function* chaosRound(reason) {
    const k = chaosRounds, setups = twistSetups({ rng: rng.fork('tw' + k), alive: twistPool(), byId, history }), offered = offerTwists(rng.fork('ot' + k), ledger, setups);
    if (!offered.length) return null;
    chaosRounds++;
    const keys = offered.map((_, i) => String(i + 1)), opts = offered.map((id, i) => ({ key: keys[i], id, name: TWISTS[id].name, text: TWISTS[id].text, a: setups[id].a, b: setups[id].b, ally: setups[id].ally || null }));
    chat.beginBallot('chaos', { keys });
    const hosts = hostPair(), end = +(t + S.chaosSeconds).toFixed(2), parts = Math.max(1, Math.round(S.chaosSeconds / 5)), each = +(S.chaosSeconds / parts).toFixed(2);
    for (let p = 0; p < parts; p++) yield push({ type: 'ballot', kind: 'chaos', duration: each, title: 'CHAOS ROUND', prompt: 'TYPE 1, 2 OR 3', options: opts, tally: tallyOf(chat.ballotTop(9), keys), voters: chat.ballotVoters(), voteEnd: end, voteLen: S.chaosSeconds, hosts, reason, left: remaining(), part: p, parts, lines: ballotLines('chaos', p, parts, each) });
    const res = chat.endBallot(), pk2 = settleBallot(res.rows, keys, rng.fork('tb' + k)), id = offered[keys.indexOf(pk2.winner)], setup = { ...setups[id], id }, tw = opts[keys.indexOf(pk2.winner)];
    const slots = { twist: TWISTS[id].name, a: nm(setup.a), b: nm(setup.b), ally: setup.ally ? nm(setup.ally) : null };
    let lines = layout(hostLines(['ballot.chaos.' + id, 'ballot.chaos'], slots, [], S.chaosResultSeconds, ['ballot.chaos.reply', 'ballot.reply']), 0.9, S.chaosResultSeconds - 0.4).lines;
    if (!lines.length) lines = layout([{ side: 'a', text: `${TWISTS[id].name}! ${slots.a} v ${slots.b}.`, tag: 'ballot.plain' }], 0.9, S.chaosResultSeconds - 0.4).lines;
    yield push({ type: 'ballotResult', kind: 'chaos', loud: true, duration: S.chaosResultSeconds, title: TWISTS[id].name + '!', text: TWISTS[id].text, winner: pk2.winner, twist: tw, options: opts, votes: pk2.votes, voters: res.voters, quiet: pk2.quiet, tied: pk2.tied, hosts, lines, left: remaining(), marks: [mark(0.4, 'chaos', `${TWISTS[id].name}: ${slots.a} v ${slots.b}`)] });
    return setup;
  }
  function* reviveRound() {
    const cand = out.filter((id) => poolIds.has(id)).sort(); if (cand.length < 2) return null;
    revived++;
    chat.beginBallot('revive', { cand });
    const hosts = hostPair(), end = +(t + S.reviveSeconds).toFixed(2), parts = Math.max(1, Math.round(S.reviveSeconds / 5)), each = +(S.reviveSeconds / parts).toFixed(2);
    for (let p = 0; p < parts; p++) yield push({ type: 'ballot', kind: 'revive', duration: each, title: 'RESURRECTION', prompt: 'TYPE A KNOCKED-OUT COUNTRY TO BRING IT BACK', cands: cand, board: chat.ballotTop(5), voters: chat.ballotVoters(), voteEnd: end, voteLen: S.reviveSeconds, hosts, left: remaining(), part: p, parts, lines: ballotLines('revive', p, parts, each) });
    const res = chat.endBallot(), vote = res.rows.find((r) => cand.includes(r.id)), quiet = !vote;
    // a silent chat is settled by the seed: a notable country from the knocked-out list if there is one
    const rr = rng.fork('revive'), id = vote ? vote.id : rr.pick(cand.filter((c) => byId.get(c).notable).length ? cand.filter((c) => byId.get(c).notable) : cand), RC = byId.get(id), foe = conq.get(id) || null;
    out.splice(out.indexOf(id), 1); outSet.delete(id); alive.add(id); streak.set(id, 0); revivedSet.add(id);
    const slots = { me: RC.name, by: vote ? who(vote.by) : null, N: remaining() };
    const hl = layout(hostLines(['ballot.revive'], slots, [], S.reviveResultSeconds, ['ballot.reply']), 0.9, S.reviveResultSeconds - 0.4).lines, rl = banter.say(['revive.back'], { slots, flags: new Set(['id:' + id]) }, { max: 70 });
    const lines = hl.length ? hl : layout([{ side: 'a', text: `${RC.name} is back in the bracket!`, tag: 'ballot.plain' }], 0.9, S.reviveResultSeconds - 0.4).lines;
    if (rl) { const at = lines.length ? +(lines[lines.length - 1].at + lines[lines.length - 1].dur + 0.5).toFixed(2) : 0.9, d = +speechDur(rl.text).toFixed(2); if (at + d < S.reviveResultSeconds - 0.3) lines.push({ side: 'x', speaker: id, text: rl.text, tag: rl.tag, at, dur: d }); }
    yield push({ type: 'ballotResult', kind: 'revive', loud: true, duration: S.reviveResultSeconds, title: 'BACK FROM THE DEAD', winner: id, revive: id, vs: foe, by: vote ? vote.by : null, votes: vote ? vote.n : 0, voters: res.voters, quiet, cands: cand, hosts, lines, left: remaining(), marks: [mark(0.4, 'resurrection', `${RC.name} is back in`)] });
    return id;
  }

  // ---- 3. the rounds: 32, 16, quarter-finals, semi-finals, the final. In each round the pairs are drawn one at a time from the one running vote; the last pair of a round is forced (nobody else is left).
  // Between two fights, when due: a viewer-goal announcement, a chaos round (chat picks a twist for that pair, in place of its vote), then the vote window. After round 1 a knocked-out flag comes back and fights its conqueror.
  const chaosRng = rng.fork('chaos'), chaosOn = !!(S.chaosEvery && S.chaosEvery[1] > 0), chaosGap = () => S.chaosEvery[0] + chaosRng.int(S.chaosEvery[1] - S.chaosEvery[0] + 1);
  if (chaosOn) nextChaos = Math.max(t + 60, chaosGap());
  let prev = null, pending = first2;
  for (let ri = 0; ri < ROUNDS; ri++) {
    if (ri > 0) { R = makeRound(ri); closed = false; roundOut.length = 0; queue.clear(); for (const id of alive) queue.add(id); roundField = [...alive].sort(); }
    for (let pi = 1; pi <= R.pairs; pi++) {
      R.pair = pi;
      // VIEWER GOAL: reaching one announces itself and unlocks a bonus chaos round (never in the last few fights; a goal then stays for the next run)
      let goalChaos = false;
      const vNow = show.viewers ? show.viewers() : null, newly = remaining() >= 5 ? goalsHit(S.goals || [], show.goalsReached, vNow) : [];
      if (newly.length) {
        for (const g of newly) show.goalsReached.add(g.viewers); const g = newly[newly.length - 1]; goalsFired.push(g.viewers);
        yield push({ type: 'goal', duration: S.goalSeconds, goal: g, viewers: vNow, text: `${g.viewers} WATCHING`, sub: `${g.name} UNLOCKED`, left: remaining(), marks: [mark(0.4, 'goal', `${g.viewers} watching: ${g.name}`)] });
        goalChaos = true;
      }
      // CHAOS ROUND: every chaosEvery seconds (or when a goal unlocks one): chat picks one of three twists for the next fight (the chaos vote takes the place of that pair's vote window)
      if (!pending && ((chaosOn && t >= nextChaos) || goalChaos) && queue.size >= 4) {
        const setup = yield* chaosRound(goalChaos ? 'goal' : 'timer');
        if (setup) { twistPending = setup; nextChaos = goalChaos ? Math.max(nextChaos, t + 240) : t + chaosGap(); } else nextChaos = t + 120;
      }
      const tw = twistPending; twistPending = null; let pr;
      if (pending) { pr = pending; pending = null; }                                  // the very first pair was drawn when the opening vote closed
      else if (tw) { chat.usePair([tw.a, tw.b]); formPair(tw.a, tw.b); pr = { a: tw.a, b: tw.b, pick: { how: 'twist', votes: [0, 0] } }; }
      else { yield* breakBeats(prev, modeFor(pi)); pr = pickPair(); }
      prev = yield* fight(pr.a, pr.b, { opening: n === 0, twist: tw || null, pick: pr.pick });
      syncQueue();
    }
    // the first round of winners is complete: every country has been drawn, so the field is known; then the comeback
    if (ri === 0) pendingField = [...fieldSeen];
    if (ri === 0 && ROUNDS > 1 && S.revive && !revived && out.length >= 2) {
      const rid = yield* reviveRound(), cq = rid ? conq.get(rid) : null;
      if (rid && cq && alive.has(cq)) {                                               // the flag that came back plays its conqueror again; the winner takes the spot in the pool
        R = { ...makeRound(1), comeback: true, pairs: 1, pair: 1 };
        prev = yield* fight(rid, cq, { pick: { how: 'revenge', votes: [0, 0] }, comeback: true });
        syncQueue();
      }
    }
  }
  // ---- 5. finale: the champion (crown, the best predictor), replays of the biggest upsets, the call to action, then a card pointing to a Long-Form. The host starts the next run after it.
  const field = [...fieldSeen], champion = [...alive][0], runnerUp = out[out.length - 1], topPred = chat.pred.best(), byRatio = [...upsetList].sort((x, y) => y.ratio - x.ratio || x.n - y.n), bigUp = byRatio[0] || null;
  const winLines = [banter.say('winner.speech', { slots: { me: nm(champion) }, flags: new Set() })].filter(Boolean).map((l) => ({ side: 'a', text: l.text, tag: l.tag }));
  const ru = banter.say('winner.runnerup', { slots: { me: nm(runnerUp) }, flags: new Set() }); if (ru) winLines.push({ side: 'b', text: ru.text, tag: ru.tag });
  const wng = banter.say('winner.nextgame', { slots: {}, flags: new Set() }); if (wng) winLines.push({ side: 'a', text: wng.text, tag: wng.tag });          // v11 item 18: the host points at the next game's vote
  const cp = picked.get(champion), predictor = topPred ? { ...topPred, text: `${who(topPred.name)}: ${topPred.points} point${topPred.points === 1 ? '' : 's'}, ${topPred.correct} of ${topPred.made} right` } : null;
  chat.openNextRun();                                                              // v11 item 18: from the moment the winner is announced chat votes for the NEXT game (every country is open; the next run keeps this tally)
  yield push({ type: 'winner', act: 'The Final', duration: S.winnerHold, champion, runnerUp, crown: true, lines: layout(winLines, 3, S.winnerHold).lines, ask: 'Who would you have backed?', field, out, streak: streak.get(champion) || 0, predictor, pick: cp ? `${possessive(cp.name)} pick ${nm(champion)} is the champion!` : null,
    marks: [mark(1.0, 'champion', `${nm(champion)} wins the run`)] });
  // replays: the biggest upsets first in rank, shown smallest to biggest so the best comes last; criticals fill in when there were few upsets
  const reps = byRatio.map((u, i) => ({ n: u.n, label: i === 0 ? 'BIGGEST UPSET' : 'UPSET' }));
  for (const [k, fb] of fightBeats) if (fb.nat && !reps.some((r) => r.n === k)) reps.push({ n: k, label: 'CRITICAL ROLL' });
  const shown = reps.slice(0, Math.max(0, S.replays)).sort((x, y) => (x.label === 'BIGGEST UPSET') - (y.label === 'BIGGEST UPSET') || x.n - y.n);
  for (const r of shown) {
    const fb = fightBeats.get(r.n);
    // v11 item 25: the replay is slow motion. rollAt and resultAt are the SLOW times (a 2.4 s lead-in, then the dice at half speed); `src` holds the fight's own times, which the view uses to play the
    // fight drawing at 0.5x between the two (the sounds and the clock follow the slow times)
    const RLEAD = fb.ally ? 3.2 : 2.4, SLOW = 0.5, rRes = +(RLEAD + (fb.resultAt - fb.rollAt) / SLOW).toFixed(2);
    yield push({ type: 'replay', act: 'The Final', label: r.label, ref: r.n, duration: Math.max(S.replayHold, +(rRes + 3.5).toFixed(2)), a: fb.a, b: fb.b, tier: fb.tier, final: fb.final, pairs: fb.pairs, totals: fb.totals, mods: fb.mods, nat: fb.nat, winner: fb.winner, loser: fb.loser, upset: fb.upset,
      boost: fb.boost, rollAt: RLEAD, resultAt: rRes, src: { rollAt: fb.rollAt, resultAt: fb.resultAt, duration: fb.duration, slow: SLOW }, caption: fb.caption, stamps: fb.stamps, lines: [], marks: [] });
  }
  const lastRun = show.streamRuns > 0 && show.runInStream >= show.streamRuns;
  yield push({ type: 'cta', act: 'The Final', duration: S.ctaHold, champion, text: lastRun ? 'The champion defends their title next stream.' : 'The champion defends their title in the next round.', sub: 'Vote for the next game now. Subscribe to vote.', lastRun });
  const lfList = ctx.longforms || [], lf = lfList.length ? rng.fork('longform').pick(lfList) : null;
  yield push({ type: 'longform', act: 'The Final', duration: S.longformHold, title: lf ? lf.title : 'WORLD ROLL BATTLES', text: lf && lf.text ? lf.text : 'WATCH THE FULL STORY ON THE CHANNEL', sub: lf && lf.sub ? lf.sub : 'THE LONG-FORM' });
  history.runs++; history.lastWinner = champion; history.champions[champion] = (history.champions[champion] || 0) + 1;
  const hallEntry = { champion, runnerUp, topPredictor: topPred, biggestUpset: bigUp ? { winner: bigUp.winner, loser: bigUp.loser } : null, seed: ctx.seed, fights: n, upsets, mutator: mutId, field: S.field };
  return { seed: ctx.seed, format: meta.id, mutator: mutId, champion, runnerUp, fights: n, upsets, longestStreak: longest, rehooks, boostedFights: bestBoost, friendlyFights: friendly, thanked, duration: t, field, out,
    chaosRounds, revived, crits, shouts, breaks, votedPicks, d20Picks, goals: goalsFired, predictors: chat.pred.callers(), topPredictor: topPred, hallEntry };
}
