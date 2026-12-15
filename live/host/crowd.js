// A PRETEND CROWD for rehearsals and tests (?events=sim). It looks at what chat is being asked right now and behaves like a chat would:
//   the one running vote (names, nicknames, flag emojis, short codes and now and then a typo; people repeating or changing their mind), boost votes and calls while a match-up is open, chaos votes (1, 2 or 3), resurrection votes,
//   first-time chatters (the viewer count ramps up, so the welcomes and the viewer goals get exercised), and now and then a donation, member, gift or new subscriber for the thank-yous.
// It reads chat's own state (chat.nextT and its eligible countries, chat.fightT, chat.ballot), never the beat, so it works for any format. Browser and Node, no DOM.
import { Rng } from '../engine/rng.js';
const FAV = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy', 'Spain', 'France'];
const NAMES = ['Ada', 'Marek', 'Priya', 'Tomasz', 'Lena', 'Kofi', 'Sven', 'Yuki', 'Rosa', 'Omar', 'Chidi', 'Ines', 'Jonas', 'Mei', 'Dario', 'Zainab', 'Noor', 'Bram', 'Sana', 'Leo'];
export function makeCrowd({ chat, roster, seed = 1, rate = 1, thanksEvery = 75, onChat = null }) {
  const rng = new Rng(seed), byId = new Map(roster.map((c) => [c.id, c])), names = roster.map((c) => c.name); const events = { chat: 0, thanks: 0 };
  let id = 0, runTag = 0, lean = 'a', leanFor = '', nextThanks = thanksEvery * (0.4 + rng.float()), clock = 0, bias = null, biasFor = null;
  const user = (k) => `${NAMES[k % NAMES.length]}${k >= NAMES.length ? k : ''}`;
  const say = (text, k) => { const r = chat.ingest({ id: `c${runTag}-${++id}`, user: user(k), userId: `u${k}`, text }, clock); if (r) { events.chat++; if (onChat) onChat(r); } };   // onChat gets what chat made of the message (the host shows it on screen)   // the same person keeps the same id from run to run, so only new faces are welcomed
  const thanks = () => {
    const kind = rng.pick(['donation', 'donation', 'member', 'gift', 'sub', 'sub', 'sub']), k = 1000 + rng.int(9000);
    if (chat.addThanks({ id: `t${runTag}-${++id}`, kind, user: user(k), userId: `s${runTag}-${k}`, big: kind === 'donation' && rng.chance(0.3), gifts: kind === 'gift' ? rng.pick([1, 5, 10]) : 0 })) events.thanks++;
  };
  // the audience: about 6 people at the start, climbing to about 120 over 25 minutes of show time, with a slow wobble (so the goals at 15, 30, 60 and 100 viewers are crossed during a rehearsal)
  const viewers = (t) => Math.max(3, Math.round(6 + 114 * (1 - Math.exp(-t / 900)) + 6 * Math.sin(t / 37)));
  const word = (c) => (c.aliases && c.aliases.length && rng.chance(0.2) ? rng.pick(c.aliases) : c.name);   // "uk", "usa": aliases count
  const flagOf = (c) => (c.iso2 && c.iso2.length === 2 ? String.fromCodePoint(...[...c.iso2.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : null);
  const typo = (name) => { const a = [...name]; if (a.length < 7) return name; const i = 1 + rng.int(a.length - 2), kind = rng.int(3); if (kind === 0) a.splice(i, 1); else if (kind === 1) a.splice(i, 0, a[i]); else [a[i], a[i + 1]] = [a[i + 1] || a[i], a[i]]; return a.join(''); };
  // how people really type it: mostly the name or an alias, some flag emoji, some short codes, a few typos
  const spell = (c) => { const x = rng.float(); return x < 0.68 ? word(c) : x < 0.78 ? (flagOf(c) || c.name) : x < 0.86 ? c.id : x < 0.96 ? typo(c.name) : c.name.toUpperCase(); };
  // people mostly stick to the country they like (and say it again now and then: every message adds a vote, so a loyal fan adds up); one in eight changes their mind
  const home = new Map(), pickFor = (k, open, fav) => { let c = home.get(k); if (!c || !open.some((x) => x.id === c.id) || rng.chance(0.12)) { c = rng.chance(0.6) && fav.length ? rng.pick(fav) : rng.pick(open); home.set(k, c); } return c; };
  return {
    events,
    viewers: () => viewers(clock),
    newRun() { runTag++; },
    // advance the crowd by dt seconds of show time (the beat is only used by formats that want it)
    step(dt, beat) {
      void beat; clock += dt; if (clock >= nextThanks) { thanks(); nextThanks = clock + thanksEvery * (0.5 + rng.float()); }
      const pop = Math.max(8, Math.round(viewers(clock) * 0.45)), lam = (r) => { let n = 0, p = Math.exp(-r * dt * rate), x = rng.float(); while (x > p && n < 50) { n++; x *= rng.float(); } return n; };   // number of events this step
      const who = () => rng.int(pop);
      if (chat.nextT) {                                            // the one running vote: only countries that can still be paired count, a real chat reads the board; today's twist may limit the field (Asia only...)
        const open = roster.filter((c) => chat.can(c.id)), fav = open.filter((c) => FAV.includes(c.name));
        if (open.length) for (let n = lam(0.45 + pop / 80); n > 0; n--) { const k = who(); say((rng.chance(0.15) ? '!vote ' : '') + spell(pickFor(k, open, fav)), k); }
      }
      if (chat.fightT && chat.fightIds) {
        const key = chat.fightIds.join('|'); if (leanFor !== key) { leanFor = key; lean = rng.pick([0, 1]); }
        for (let n = lam(0.8 + pop / 60); n > 0; n--) { const c = byId.get(chat.fightIds[rng.chance(0.72) ? lean : 1 - lean]); say((rng.chance(0.25) ? '!boost ' : rng.chance(0.15) ? '!predict ' : '') + c.name, who()); }
      }
      if (chat.ballot) {
        const b = chat.ballot; if (biasFor !== b) { biasFor = b; bias = b.kind === 'chaos' ? rng.pick(b.keys) : rng.pick([...b.cand]); }
        for (let n = lam(0.5 + pop / 50); n > 0; n--) {
          if (b.kind === 'chaos') say(rng.chance(0.6) ? bias : rng.pick(b.keys), who());
          else { const cands = [...b.cand]; if (cands.length) say(byId.get(rng.chance(0.55) ? bias : rng.pick(cands)).name, who()); }
        }
      }
      if (!chat.nextT && !chat.fightT && !chat.ballot && rng.chance(0.04 * dt)) say(rng.pick(names), 900 + rng.int(200));
    },
  };
}
