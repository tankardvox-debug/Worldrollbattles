// CHAT: turns raw chat events into votes. Votes never decide a fight. They (1) pick who fights next (one running tally, the top two of the TOP 5 are paired), (2) give the side with more boost votes a +1 to +3 roll boost
// (scaled by lead and unity). The NEXT-FIGHT vote adds up: every message that names a country adds one vote to that country, repeats from the same viewer included, with a light spam guard
// (one counted vote per viewer every VOTE_GAP seconds). The BOOST vote in a fight and the ballots stay one vote per viewer, the latest counting. Unknown text is ignored and never shown.
// THANK-YOUS: donations (Super Chat / Super Sticker), new members, gifted memberships and new subscribers are queued here by the host (addThanks) and said by the balls in the vote section.
// Only the cleaned display name is kept: no amounts, no messages. Queue order is by importance (big donation, donation, gift, member, subscribers); all waiting subscribers fold into ONE callout.
import { Predictions } from './engage.js';
import { Crown, POINTS } from './crown.js';
export { norm, buildMatcher, parse, matchCountry, flagId, fuzzyId, editDistance } from './match.js';
import { norm, parse, parseAll, buildMatcher } from './match.js';
// display names: letters, digits, spaces and a few marks only, 24 characters at most, blocklist -> "Viewer"
// THE NAME FILTER. Each blocklist entry is one of four kinds, told apart by its first character:
//   word      a SUBSTRING: blocked anywhere inside the name, so compounds are caught too ("cuntface", "xXcuntXx").
//   =word     a WHOLE WORD: blocked only as a word on its own, or stuck to one of the ATTACH words ("sexface", "titbag"). For short words that sit inside many innocent ones (tit, cum, sex, anal, rape, isis).
//   !word     a SUBSTRING that keeps its own double letters as a minimum: "!nigger" needs two g, so Niger and Nigeria pass but "niiigger" does not.
//   +word     an ALLOWED word: a real word, place or name that contains a blocked entry (Scunthorpe, Pakistan, Montenegro, Hancock). A blocked entry is only forgiven when it sits entirely inside an allowed word, spelled exactly as listed (not stretched).
// FOLDING: the name is lower-cased, accents off, look-alike digits and marks turned into letters (0 o, 1 i, 3 e, 4 a, 5 s, 7 t, @ a, $ s, ! i, | i) and spaces taken out ("n i g g a" is "nigga").
// Then every letter in an entry matches ONE OR MORE of itself, so any stretch ("niiigger", "fuuuck", "ccuunntt") is caught. Folding everything down to one letter would make "nigger" and "Niger" the same word,
// so a doubled letter written in a "!" entry stays a minimum of two. An entry that would fold down to under 4 letters (kkk, www, coon, gook) keeps its doubles automatically.
// Entries made only of digits (1488) are matched against the digits as typed, so "Gia88" is not "1488".
const ATTACH = ['face', 'head', 'hole', 'bag', 'lord', 'slut', 'whore', 'sucker', 'licker', 'muncher', 'gobbler', 'guzzler', 'bot', 'hunter', 'lover', 'monster', 'slave', 'addict', 'master'];
export function makeNameCleaner(blocklist = []) {
  const SYM = { '@': 'a', $: 's', '!': 'i', '|': 'i' }, LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
  const leet = (t) => t.replace(/[013457]/g, (d) => LEET[d]);
  const squash = (t) => leet(norm(t)).replace(/ /g, '');
  const stretch = (w, exact = false) => { // "nigger" -> n+i+g+e+r+ (or n+i+g{2,}e+r+ when exact)
    const run = /(.)\1*/g; let out = '', m; if (w.replace(/(.)\1+/g, '$1').length < 4) exact = true;
    while ((m = run.exec(w))) out += m[1] + (exact && m[0].length > 1 ? `{${m[0].length},}` : '+');
    return out;
  };
  const sub = [], whole = [], allow = [], digits = [];
  for (const e of blocklist.map(String)) {
    const kind = '=!+'.includes(e[0]) ? e[0] : '', body = kind ? e.slice(1) : e, plain = norm(body).replace(/ /g, '');
    if (!plain) continue;
    if (kind === '+') allow.push(squash(body)); // matched exactly as written: a stretched allowed word could swallow a slur ("nigga man" is not "Nigam")
    else if (kind === '=') whole.push(stretch(squash(body)));
    else if (/^[0-9]+$/.test(plain)) { if (plain.length >= 3) digits.push(plain); }
    else if (squash(body).length >= 3) sub.push(new RegExp(stretch(squash(body), kind === '!'), 'g'));
  }
  const A = `(?:${ATTACH.map((w) => stretch(w)).join('|')})`, wholeRe = whole.map((w) => new RegExp(`^${A}?${w}${A}?$`));
  const spans = (re, text) => { const out = []; let m; re.lastIndex = 0; while ((m = re.exec(text))) { out.push([m.index, m.index + m[0].length]); re.lastIndex = m.index + 1; } return out; };
  const blockedName = (cand) => {
    const g = squash(cand), typed = norm(cand).replace(/ /g, '');
    if (digits.some((d) => typed.includes(d))) return true;
    const ok = allow.flatMap((w) => { const out = []; for (let i = g.indexOf(w); i >= 0; i = g.indexOf(w, i + 1)) out.push([i, i + w.length]); return out; });
    if (sub.some((re) => spans(re, g).some(([a, b]) => !ok.some(([c, d]) => c <= a && b <= d)))) return true;
    if (wholeRe.length) { // words on their own: "c u m" counts as one word, and numbers stuck to the ends are ignored ("tit69")
      const toks = norm(cand).split(' ').filter(Boolean), merged = []; let run = '';
      for (const t of toks) { if (t.length === 1) run += t; else { if (run) merged.push(run), run = ''; merged.push(t); } } if (run) merged.push(run);
      for (const t of merged) for (const v of new Set([leet(t), leet(t.replace(/^[0-9]+|[0-9]+$/g, ''))])) if (v && wholeRe.some((re) => re.test(v))) return true;
    }
    return false;
  };
  return (raw) => {
    const clean = String(raw || '').replace(/https?:\/\/\S+/gi, '').replace(/[\u0000-\u001f\u007f]/g, '');
    const s = clean.replace(/[^A-Za-z0-9 _.\-']/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!s || !/[A-Za-z]/.test(s)) return 'Viewer';
    // the check also sees the look-alike marks (n@gger, fu$k, n!gger) that the display name drops, and the whole typed name, not only the first 24 characters
    return blockedName(clean.replace(/[@$!|]/g, (c) => SYM[c]).replace(/[^A-Za-z0-9 _.\-']/g, '').slice(0, 120)) ? 'Viewer' : s;
  };
}
export const DEFAULT_TIERS = [{ lead: 1, share: 0, v: 1 }, { lead: 5, share: 0.7, v: 2 }, { lead: 12, share: 0.8, v: 3 }];
// pure: the boost two vote counts earn  ->  {side:'a'|'b'|null, amount, lead, share}
export function boostFor(va, vb, tiers = DEFAULT_TIERS) {
  const hi = Math.max(va, vb), lead = hi - Math.min(va, vb), total = va + vb, share = total ? hi / total : 0; let amount = 0;
  if (lead > 0) for (const t of tiers) if (lead >= t.lead && share >= t.share) amount = t.v;
  return { side: amount ? (va > vb ? 'a' : 'b') : null, amount, lead, share: +share.toFixed(2) };
}
export const THANK_KINDS = { donation: 0, gift: 1, member: 2, sub: 3 };
// One vote per viewer and the LATEST one counts (the fight boost and the ballots): the same country again is a repeat ('same'), another country moves the vote ('move', with the country it came from).
// Rows keep their voters in the order they voted: the credit goes to the first voter, and a tie goes to the country whose first current vote is older.
class Tally {
  constructor() { this.by = new Map(); this.rows = new Map(); this.seq = 0; }
  vote(userId, name, id) {
    const prev = this.by.get(userId); if (prev === id) return { r: 'same' };
    if (prev !== undefined) { const r0 = this.rows.get(prev); r0.list = r0.list.filter((v) => v.u !== userId); if (!r0.list.length) this.rows.delete(prev); }
    this.by.set(userId, id); const row = this.rows.get(id) || { list: [] }; row.list.push({ u: userId, name, seq: ++this.seq }); this.rows.set(id, row);
    return prev === undefined ? { r: 'new', n: row.list.length } : { r: 'move', from: prev, n: row.list.length };
  }
  add(userId, name, id) { return this.vote(userId, name, id).r !== 'same'; }
  n(id) { const r = this.rows.get(id); return r ? r.list.length : 0; }
  voters() { return this.by.size; }
  drop(id) { const r = this.rows.get(id); if (!r) return 0; for (const v of r.list) this.by.delete(v.u); this.rows.delete(id); return r.list.length; }   // a country has been picked for a fight: its votes are used up, those viewers are free to vote again
  top(k = 5) { return [...this.rows.entries()].sort((a, b) => b[1].list.length - a[1].list.length || a[1].list[0].seq - b[1].list[0].seq || (a[0] < b[0] ? -1 : 1)).slice(0, k).map(([id, r]) => ({ id, n: r.list.length, by: r.list[0].name, others: r.list.length - 1 })); }
}
// THE RUNNING VOTE (who fights next). Every message that names a country adds ONE vote to that country, repeats from the same viewer included: typing "Japan" ten times (three seconds apart or more) is ten votes.
// The spam guard is light: at most one COUNTED vote per viewer every `gap` seconds (measured from the last counted vote, so a flood still counts once every 3 s); the rest are ignored, not shown, and not counted.
// What a counted vote says about the viewer: 'new' (first vote), 'same' (backed the same country again) or 'move' (switched to another country: the earlier votes stay where they were, they are not taken back).
// A row keeps its voters in the order they first voted: the credit goes to the first voter, "+N others" counts the other viewers, and a tie in votes goes to the country whose row is older.
export const VOTE_GAP = 3;
class RunningTally {
  constructor(gap = VOTE_GAP) { this.gap = gap; this.rows = new Map(); this.users = new Map(); this.seq = 0; this.ignored = 0; }
  // t = seconds on any clock that is the same for every message (the message's own time, or the show clock); null = no guard
  // ids = the distinct countries of ONE message (1 to 3): each gets +1, and the 3 s guard is applied once for the whole message
  voteMany(userId, name, ids, t = null) {
    const u = this.users.get(userId) || { last: undefined, at: -Infinity };
    if (t !== null && this.gap > 0 && !(t - u.at >= this.gap)) { this.ignored++; return { r: 'wait' }; }
    const prev = u.last; u.last = ids[ids.length - 1]; if (t !== null) u.at = t; this.users.set(userId, u);
    const ns = {};
    for (const id of ids) { const row = this.rows.get(id) || { n: 0, voters: new Map(), seq: ++this.seq }; row.n++; if (!row.voters.has(userId)) row.voters.set(userId, name); this.rows.set(id, row); ns[id] = row.n; }
    return { r: ids.length > 1 ? 'multi' : prev === undefined ? 'new' : prev === ids[0] ? 'same' : 'move', from: prev, ns };
  }
  vote(userId, name, id, t = null) { const r = this.voteMany(userId, name, [id], t); return r.r === 'wait' ? { r: 'wait' } : r.r === 'move' ? { r: 'move', from: r.from, n: r.ns[id] } : { r: r.r, n: r.ns[id] }; }
  n(id) { const r = this.rows.get(id); return r ? r.n : 0; }
  votes() { let x = 0; for (const r of this.rows.values()) x += r.n; return x; }
  drop(id) { const r = this.rows.get(id); if (!r) return 0; this.rows.delete(id); for (const u of this.users.values()) if (u.last === id) u.last = undefined; return r.n; }   // a country has been picked for a fight: its votes are used up and everyone starts it from nothing
  top(k = 5) { return [...this.rows.entries()].sort((a, b) => b[1].n - a[1].n || a[1].seq - b[1].seq || (a[0] < b[0] ? -1 : 1)).slice(0, k).map(([id, r]) => ({ id, n: r.n, by: r.voters.values().next().value, others: r.voters.size - 1 })); }
}
export class Chat {
  // boostTiers: the boost is set by the NET LEAD between the two sides, and the bigger tiers also need chat to be united (a share of everyone who voted).
  // A split chat cancels itself out: 30 v 20 is a lead of 10 but only 60 % united, so it earns +1, not +2.
  constructor(roster, { cleanName = makeNameCleaner(), boostTiers = DEFAULT_TIERS, subSeen = [], thanks = [], maxQueue = 200, king = null, nowMs = Date.now() } = {}) {
    this.boostTiers = boostTiers; this.matcher = buildMatcher(roster); this.ids = new Set(roster.map((c) => c.id)); this.cleanName = cleanName;
    this.seen = new Set(); this.pool = null; this.carry = null; this.nextGame = false; this.hold = null; this.whyInfo = null; this.fightT = null; this.fightIds = null; this.nextT = null; this.elig = null; this.why = null;
    this.pred = new Predictions(); this.ballot = null; this.chatters = new Set(); this.welcomes = [];
    this.names = new Map(roster.map((c) => [c.id, c.name])); this.crown = new Crown(king, nowMs); this.callouts = []; this.pendingKing = null; this.onKing = null;   // v12: the King of the Stream and the viewer call-outs (engine/crown.js)
    this.thanks = thanks.filter((x) => x && x.kind in THANK_KINDS).map((x) => ({ kind: x.kind, name: this.cleanName(x.name), big: !!x.big, gifts: x.gifts | 0 })).slice(0, maxQueue); this.thanksSeen = new Set(); this.subSeen = new Set(subSeen); this.maxQueue = maxQueue;
  }
  // ev = {id, kind:'donation'|'gift'|'member'|'sub', user, userId, big?, gifts?}  ->  the queued item | null (unknown kind, repeat, or a subscriber thanked before)
  addThanks(ev) {
    if (!ev || ev.id == null || !(ev.kind in THANK_KINDS) || this.thanksSeen.has(ev.id)) return null;
    this.thanksSeen.add(ev.id); if (this.thanksSeen.size > 5000) this.thanksSeen.delete(this.thanksSeen.values().next().value);
    if (ev.kind === 'sub') { const key = ev.userId || ev.user || ev.id; if (this.subSeen.has(key)) return null; this.subSeen.add(key); }
    const item = { kind: ev.kind, name: this.cleanName(ev.user), big: ev.kind === 'donation' && !!ev.big, gifts: ev.kind === 'gift' ? Math.max(1, Math.min(999, ev.gifts | 0 || 1)) : 0 };
    this.thanks.push(item);
    if (this.thanks.length > this.maxQueue) { const k = this.thanks.findIndex((x) => x.kind === 'sub'); this.thanks.splice(k >= 0 ? k : 0, 1); }   // never grow without limit: the cheapest callout goes first
    return item;
  }
  thanksWaiting() { return this.thanks.length; }
  // up to `max` callouts, most important first (a big donation, then donations, gifts, members, then ONE subscriber callout that folds everyone waiting)
  takeThanks(max = 3) {
    const rank = (x) => (x.big ? -1 : THANK_KINDS[x.kind]), rest = this.thanks.map((x, i) => [x, i]).sort((p, q) => rank(p[0]) - rank(q[0]) || p[1] - q[1]).map((p) => p[0]), out = [], subs = [];
    for (const x of rest) { if (x.kind === 'sub') subs.push(x); else if (out.length < max) out.push(x); }
    if (subs.length && out.length < max) out.push({ kind: 'sub', names: subs.slice(0, 3).map((x) => x.name), more: Math.max(0, subs.length - 3), count: subs.length, all: subs });
    const taken = new Set(); for (const x of out) { if (x.kind === 'sub') for (const y of x.all) taken.add(y); else taken.add(x); }
    this.thanks = this.thanks.filter((x) => !taken.has(x)); return out;
  }
  // callouts that did not fit in the beat go back to the front of the queue (a folded subscriber callout goes back as its separate subscribers)
  requeue(items) { const back = items.flatMap((x) => (x.kind === 'sub' && x.all ? x.all : [x])); this.thanks = back.concat(this.thanks); }
  subSeenList() { return [...this.subSeen]; }
  thanksList() { return this.thanks.map((x) => ({ kind: x.kind, name: x.name, big: x.big, gifts: x.gifts })); }   // plain JSON: the host saves it so a restart does not lose callouts that were waiting
  // ---- the ONE running vote: chat names countries, the board is the TOP 5 of the ones that can still be paired, and when a window closes the top two fight. Their votes are used up (usePair);
  // everybody else's stay, so the tally carries on for the next pair. pool = the ids a viewer may name today (a region twist narrows it). elig = the live Set of countries that can be paired RIGHT NOW
  // (the format changes it in place); why(id) says in a word why another country cannot be ('out', 'through', 'fighting', 'defender').
  // v11 item 18: openNextRun() is called when the winner is announced. From then on every country can be named for the NEXT game (a knocked-out country of the finished run counts), on a fresh tally
  // that beginRun() of the next run keeps (carries over) instead of starting again, so the lobby opens already showing those votes.
  openNextRun() { this.nextT = new RunningTally(); this.carry = this.nextT; this.nextGame = true; this.pool = null; this.elig = null; this.why = null; this.whyInfo = null; this.hold = null; }
  beginRun(pool = null) { const keep = this.carry || null; this.carry = null; this.nextGame = false; this.pool = pool ? new Set(pool) : null; this.nextT = keep || new RunningTally(); this.elig = null; this.why = null; this.whyInfo = null; this.hold = null; this.pred = new Predictions(); }   // a new run: the board and the predictors start again
  setEligible(elig, why = null, info = null) { this.elig = elig; this.why = why; this.whyInfo = info; }
  // THE HOLD (v11): from the moment a fight is decided until its result has been on screen, nothing about the two fighters may leak through chat: a message naming either of them gets no feed line, they are
  // kept off the board, and a vote for one that will be pickable again (the winner of a round's last fight) is counted silently. The host releases it 0.6 s after the result; the format releases it at the next beat.
  setHold(ids) { this.hold = ids && ids.length ? new Set(ids) : null; }
  releaseHold() { this.hold = null; }
  isHeld(id) { return !!(this.hold && this.hold.has(id)); }
  can(id) { return !this.isHeld(id) && (!this.pool || this.pool.has(id)) && (!this.elig || this.elig.has(id)); }
  nextTop(k = 5) { return this.nextT ? this.nextT.top(100000).filter((r) => this.can(r.id)).slice(0, k) : []; }
  nextVoters() { if (!this.nextT) return 0; const who = new Set(); for (const [id, r] of this.nextT.rows) if (this.can(id)) for (const u of r.voters.keys()) who.add(u); return who.size; }   // viewers with at least one vote on the board
  nextVotes() { return this.nextT ? this.nextT.top(100000).reduce((x, r) => x + (this.can(r.id) ? r.n : 0), 0) : 0; }   // every vote on the board, repeats included
  nextCountries() { return this.nextT ? this.nextT.top(100000).filter((r) => this.can(r.id)).length : 0; }
  usePair(ids) { if (this.nextT) for (const id of ids) this.nextT.drop(id); }
  beginFight(a, b) { this.fightT = new Tally(); this.fightIds = [a, b]; this.pred.begin(a, b); }
  // the roll is done: score the calls made before it (the calls closed when the boost closed). -> { callers, right, names }
  // v12: the right callers earn crown points, but only when the result is on screen (the host calls releaseKing 0.6 s after it): the crown must not give the winner away before the roll
  settlePrediction(winnerSide, upset) { const r = this.pred.settle(winnerSide, upset); if (r.winners && r.winners.length) this.pendingKing = (this.pendingKing || []).concat(r.winners.map((w) => ({ uid: w.uid, name: w.name, pts: upset ? POINTS.upset : POINTS.right, upset: !!upset }))); return r; }
  releaseKing(now = 0) {
    const list = this.pendingKing; this.pendingKing = null; if (!list) return;
    for (const w of list) { this.pushCallout({ kind: 'right', who: w.name, text: `${w.name.toUpperCase()} CALLED ${w.upset ? 'THE UPSET' : 'IT'}`, sub: `+${w.pts} CROWN POINTS` }); this.crownAdd(w.uid, w.name, w.pts, now); }
  }
  pushCallout(c) { this.callouts.push(c); if (this.callouts.length > 30) this.callouts.shift(); }
  takeCallouts() { const c = this.callouts; this.callouts = []; return c; }
  crownAdd(uid, name, pts, now) {
    const ev = this.crown.add(uid, name, pts, now);
    if (ev) { this.pushCallout({ kind: 'crown', who: ev.name, text: `${ev.name.toUpperCase()} TAKES THE CROWN`, sub: ev.from ? `${ev.pts} PTS, ${ev.lead} AHEAD OF ${String(ev.behind || ev.from).toUpperCase()}` : `FIRST KING OF THE STREAM, ${ev.pts} PTS` }); if (this.onKing) this.onKing(ev); }
    return ev;
  }
  // what a message that counted is worth to the crown, and the call-out line for it (see crown.js for the points). r = what ingest0 returned.
  noteKing(r, uid, now) {
    const C = (id) => String(this.names.get(id) || id).toUpperCase(), W = String(r.name || 'Viewer').toUpperCase(); let pts = 0;
    switch (r.kind) {
      case 'next': {
        if (r.r === 'new' || r.r === 'multi') pts = POINTS.vote;
        if (r.r !== 'same') { const nf = r.why === 'notfight', boost = r.cmd === 'boost';
          this.pushCallout({ kind: nf && boost ? 'boost' : 'vote', who: r.name, text: `${W} ${nf && boost ? 'BOOSTED' : r.r === 'move' ? 'SWITCHED TO' : 'VOTED'} ${C(r.id)}${r.ids && r.ids.length > 1 ? ` +${r.ids.length - 1}` : ''}`, sub: nf ? 'NOT IN THIS FIGHT: COUNTED FOR THE NEXT PAIR' : r.why === 'closed' && boost ? 'BOOSTS OPEN DURING A FIGHT' : null }); }
        break; }
      case 'boost': if (r.r === 'new') pts = POINTS.boost; if (r.r !== 'same') this.pushCallout({ kind: 'boost', who: r.name, text: `${W} ${r.r === 'move' ? 'SWITCHED THE BOOST TO' : 'BOOSTED'} ${C(r.id)}` }); break;
      case 'predict': if (r.fresh) { pts = POINTS.call; this.pushCallout({ kind: 'predict', who: r.name, text: `${W} CALLS ${C(r.id)}` }); } break;
      case 'chaos': case 'revive': if (r.r === 'new') pts = POINTS.vote; break;
      default: break;
    }
    if (pts) { const ev = this.crownAdd(uid, r.name, pts, now); if (ev) r.crown = ev; }
  }
  // BALLOTS: a short vote between fights. 'chaos' = type 1, 2 or 3 (keys); 'revive' = type the name of a knocked-out country (cand = the ids that may come back)
  beginBallot(kind, { keys = [], cand = [] } = {}) { this.ballot = { kind, keys: keys.map(String), cand: new Set(cand), tally: new Tally() }; }
  ballotTop(k = 5) { return this.ballot ? this.ballot.tally.top(k) : []; }
  ballotVoters() { return this.ballot ? this.ballot.tally.voters() : 0; }
  endBallot() { const b = this.ballot; this.ballot = null; return b ? { rows: b.tally.top(1000), voters: b.tally.voters() } : { rows: [], voters: 0 }; }
  // names of viewers who have just written for the first time (the host shows a welcome); the oldest first
  takeWelcomes(max = 4) { return this.welcomes.splice(0, max); }
  // the side with MORE boost votes gets +1, up to +3 when its lead is big and chat is united; a tie or no votes gives nothing
  endFight() {
    if (!this.fightT) return { side: null, amount: 0, votes: { a: 0, b: 0 }, lead: 0, share: 0 };
    const va = this.fightT.n('a'), vb = this.fightT.n('b'); this.fightT = null; this.fightIds = null;
    const r = boostFor(va, vb, this.boostTiers);
    return { side: r.side, amount: r.amount, votes: { a: va, b: vb }, lead: r.lead, share: r.share };
  }
  boostVotes() { return this.fightT ? { a: this.fightT.n('a'), b: this.fightT.n('b') } : { a: 0, b: 0 }; }
  // Every message that means something gives back what it did, so the host can show it ("Germany +1 from @Ada"): { kind, id, name, r: 'new'|'move'|'same', n, from?, why? }. Anything else is ignored and never shown.
  // now = seconds on the show clock, used by the spam guard when the message carries no time of its own (YouTube messages do: ev.ts, in ms)
  uidOf(ev) { return ev ? (ev.userId || ev.user || ev.id) : undefined; }                       // the viewer a message came from (the feed rate-limits per viewer, even for messages that mean nothing)
  ingest(ev, now = null) { const r = this.ingest0(ev, now); if (r && ev) { r.uid = this.uidOf(ev); this.noteKing(r, r.uid, Number.isFinite(now) ? now : 0); } return r; }
  ingest0(ev, now = null) {
    if (!ev || ev.id == null || this.seen.has(ev.id)) return null;
    this.seen.add(ev.id); if (this.seen.size > 5000) this.seen.delete(this.seen.values().next().value);
    const name = this.cleanName(ev.user), uid = ev.userId || ev.user || ev.id, text = String(ev.text == null ? '' : ev.text);
    if (text.trim() && !this.chatters.has(uid)) { this.chatters.add(uid); if (this.chatters.size > 20000) this.chatters.delete(this.chatters.values().next().value); this.welcomes.push(name); if (this.welcomes.length > 12) this.welcomes.shift(); }
    if (this.ballot) {
      const b = this.ballot;
      if (b.kind === 'chaos') { const m = text.trim().match(/^!?(?:chaos|twist|vote)?\s*([1-9])$/i); if (m && b.keys.includes(m[1])) { const r = b.tally.vote(uid, name, m[1]); return { kind: 'chaos', id: m[1], name, r: r.r, n: b.tally.n(m[1]), from: r.from }; } }
      else if (b.kind === 'revive') { const q = parse(text, this.matcher); if (q && b.cand.has(q.id) && q.cmd !== 'boost') { const r = b.tally.vote(uid, name, q.id); return { kind: 'revive', id: q.id, name, r: r.r, n: b.tally.n(q.id), from: r.from }; } }
    }
    const pa = parseAll(text, this.matcher); if (!pa) return null;
    const p = { cmd: pa.cmd, id: pa.items[0].id, how: pa.items[0].how };         // the first country of the message: the boost, the call and the ballots read only this one
    const side = this.fightT ? (p.id === this.fightIds[0] ? 'a' : p.id === this.fightIds[1] ? 'b' : null) : null, boostWord = p.cmd === 'boost' || p.cmd === 'name';
    if (p.cmd === 'predict' && side) { const fresh = this.pred.add(uid, name, side); return { kind: 'predict', id: p.id, name, side, how: p.how, fresh }; }
    // during the boost window a fighter's name (or !boost) is a boost for that side; the latest boost counts, and it is also the call for the winner
    if (this.fightT && side && boostWord) { const r = this.fightT.vote(uid, name, side); this.pred.add(uid, name, side); return { kind: 'boost', id: p.id, name, side, r: r.r, n: this.fightT.n(side), from: r.from, how: p.how }; }
    // anything else is a vote for the next pair. A name that is not in the fight on screen still counts, for the next one. A message may name up to 3 DISTINCT countries (v11): each pickable one gets +1.
    const why = this.fightT && boostWord ? 'notfight' : p.cmd === 'boost' ? 'closed' : null;
    if (this.nextT) {
      const several = pa.cmd === 'name' || pa.cmd === 'vote', items = several ? pa.items : pa.items.slice(0, 1);
      const poolOk = (id) => !this.pool || this.pool.has(id), eligOk = (id) => !this.elig || this.elig.has(id);
      const votable = items.filter((i) => poolOk(i.id) && eligOk(i.id)).slice(0, 3);
      if (!votable.length) {                                                       // nothing here can count: say why about the first country that is not a fighter in a roll (those get no reply at all)
        const first = items.find((i) => !this.isHeld(i.id)); if (!first) return null;
        if (!poolOk(first.id)) return { kind: 'excluded', id: first.id, name };
        return { kind: 'out', id: first.id, name, why: this.why ? this.why(first.id) : 'out', ...(this.whyInfo ? this.whyInfo(first.id) : {}) };
      }
      const t = Number.isFinite(ev.ts) ? ev.ts / 1000 : Number.isFinite(now) ? now : null, r = this.nextT.voteMany(uid, name, votable.map((v) => v.id), t);
      if (r.r === 'wait') return { kind: 'wait', id: votable[0].id, name };   // too soon after this viewer's last counted vote: not counted, not shown
      const vis = votable.filter((v) => !this.isHeld(v.id)); if (!vis.length) return null;   // counted silently (a fighter during the roll)
      return { kind: 'next', id: vis[0].id, ids: vis.map((v) => v.id), name, r: vis.length > 1 ? 'multi' : r.r === 'multi' ? 'new' : r.r, n: r.ns[vis[0].id], from: r.from, why, how: vis[0].how, game: !!this.nextGame, cmd: p.cmd };   // v12: cmd lets the screen say "@Ada: France isn't in this fight" for a boost, and "boosts open during a fight" for one typed too late
    }
    return null;
  }
}
