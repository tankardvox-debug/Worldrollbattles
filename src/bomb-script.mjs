// PASS THE BOMB: picks every line the balls say. The hand-written banks live in bomb-lines.mjs (slots {A} thrower, {D} defender, {a} {d} their final rolls,
// {H} holder, {X} blown-up country, {M} a neighbour, {N} count; tags [aL] [aH] [dL] [dH] gate a roll joke so it only appears when the real roll fits).
// EVERY LINE IS UNIQUE WITHIN A FILM (the voice keeps a used-set); when the hand-written lines run out the pre x post combination banks fill in.
import { rng } from './bomb-sim.mjs';
import { DROP, AIM, PRE, CAUGHT, DODGED, AFTER_DODGE, AFTER_CAUGHT, LAST, PARTNER, BANTER_REACT, BANTER_WORRY, BANTER_FUTURE, WIN, REROLL, SPEC } from './bomb-lines.mjs';

// ---- combination banks: pre x post, used when the hand-written lines run out so every line in a film stays unique ----
const cross = (pre, post, join = ' ') => { const out = []; for (const a of pre) for (const b of post) out.push(a + join + b); return out; };
const C = {
  drop: cross(['Oh.', 'Hm.', 'Uh.', 'Well.', 'Hello?', 'Excuse me?', 'Okay.', 'Right.', 'Great.', 'Lovely.', 'Fine.', 'Sure.', 'Wow.', 'Huh.', 'Ha.', 'Yikes.', 'Oops.', 'Hey!'], ['That is a bomb.', 'It is ticking.', 'It is looking at me.', 'It has a fuse.', 'I did not order this.', 'Why is it mine?', 'It is very round.', 'It looks smug.', 'Is it supposed to hiss?', 'It is warm. Too warm.', 'I will hold it politely.', 'Who is in charge?', 'I will be brave. Later.', 'This is a lot to hold.', 'My hands are shaking.', 'I will think of something.', 'It came out of nowhere.', 'Nobody told me.', 'That cannot be safe.', 'I need a bigger plan.']),
  caught: cross(['Oh no.', 'Seriously?', 'Ugh.', 'Wow.', 'Great.', 'Rude.', 'Typical.', 'Hey!', 'Excuse me?', 'Come on.', 'Why me?', 'Not again.', 'Unbelievable.', 'Fantastic.', 'Lovely.', 'Oof.'], ['I felt that.', 'It is warm.', 'It is heavy.', 'I was not ready.', 'That was on purpose.', 'You owe me.', 'Thanks, {F}.', '{F}, really?', 'I will remember this.', 'My hands are full.', 'It likes me.', 'I am bad at this.', 'That is a lot of bomb.', 'Who invited {F}?', 'I should have ducked.', 'Not in my house.', 'I take it back.', 'That is not fair.', 'I need a hug.', 'Let me think.']),
  dodgeD: cross(['Nope.', 'Ha!', 'Missed.', 'Not today.', 'Nice try.', 'Too slow.', 'Whew.', 'Dodged.', 'Please.', 'Hah.', 'Almost.', 'Adorable.', 'Sorry, no.', 'Next!', 'Easy.'], ['Better luck next time.', 'I saw that coming.', 'Keep it, {F}.', 'It is all yours.', 'Did you even aim?', 'Not for me, {F}.', 'Send it back, {F}.', 'I have the reflexes.', 'My roll was beautiful.', 'Try someone else.', 'I believe in you, {F}.', 'That was cute.', 'The dice love me.', 'Not on my watch.', 'You throw like a pigeon.', 'Hold it a little longer.', 'I am busy today.', 'Maybe next round.', 'Gently, {F}. Gently.', 'Do not drop it.']),
  dodgeC: cross(['Rats.', 'Hm.', 'Again?', 'Of course.', 'Ugh.', 'Fine.', 'Oh dear.', 'Hmph.', 'Typical.', 'Sigh.', 'Wow.', 'Come on.', 'Honestly.', 'Darn.'], ['I still have it.', 'It is stuck to me.', 'The dice hate me.', 'Why will it not leave?', 'It came back.', 'I swear I aimed.', 'Okay, new plan.', 'One more try.', 'Hands, do your job.', 'That did not work.', 'It likes me, apparently.', 'This is going badly.', 'Rude of {T}.', 'I will aim higher.', 'The universe says no.', 'It is getting warmer.', 'I am holding it. Still.', 'My luck is on holiday.', 'I blame the dice.', 'Let me try again.']),
  last: cross(['Well.', 'Okay.', 'So.', 'Right.', 'Hm.', 'Listen.', 'Everyone.', 'Friends.', 'Oh.', 'Look.', 'Fine.', 'Yes.'], ['tell my neighbours I tried.', 'I had a good map.', 'look after my borders.', 'it was nice knowing you.', 'I forgive everyone. Mostly.', 'do not clap.', 'I regret nothing.', 'this is fine.', 'tell them I was brave.', 'my flag looked good.', 'I wanted to win.', 'send flowers. Or cake.', 'it has been an honour.', 'someone take my islands.', 'I blame the dice.', 'goodbye, sweet map.', 'I knew it was me.', 'at least I looked good.', 'save me a seat.', 'remember me fondly.']),
  reroll: cross(['Same number?', 'A tie.', 'Equal.', 'Identical.', 'Matching.', 'Twins.'], ['Roll again.', 'Again!', 'Suspicious.', 'Naturally.', 'Do it over.', 'Once more.', 'How rude.', 'Dice, behave.']),
  aim: [...cross(['Sorry,', 'Nothing personal,', 'Think fast,', 'Heads up,', 'Catch,', 'Over to you,', 'No hard feelings,', 'Hold this,', 'Your turn,', 'Brace yourself,', 'Surprise,', 'Good luck,', 'I owe you one,', 'Please,', 'Be gentle,', 'Hot potato,'], ['{T}!']), ...cross(['Sorry,', 'Nothing personal,', 'Think fast,', 'Heads up,', 'Catch,', 'Over to you,', 'No hard feelings,', 'Hold this,', 'Your turn,', 'Brace yourself,', 'Surprise,', 'Good luck,', 'I owe you one,', 'Please,', 'Be gentle,', 'Hot potato,'], ['{T}.'])],
  afterCaught: cross(['Sorry!', 'Hey.', 'Well.', 'Listen.', 'Look.', 'Honestly.'], ['it had to be someone.', 'you will be fine.', 'I owe you one.', 'it suits you.', 'think of it as a gift.', 'I will cheer for you.', 'blame the dice.', 'you handle it better.', 'tag, you are it.', 'be brave.']),
  worry: cross(['Hm.', 'Okay.', 'Honestly,', 'Between us,', 'Look,', 'Well,'], ['I am staying very still.', 'I will keep my borders tidy.', 'I do not like these odds.', 'I will hide behind a neighbour.', 'my plan is to be forgettable.', 'I am a boring target.', 'please aim elsewhere.', 'I would like to leave.', 'I am not even sweating. Much.', 'I will pretend to be a rock.', 'the bomb has no reason to pick me.', 'is it warm in here?']),
  future: ['{N} left. Cosy.', '{N} of us. Who is next?', '{N} left and counting.', '{N} left. Nerves of steel.', 'Down to {N}. Wow.', '{N} remain. Someone is smug.', 'It is {N} now. Time flies.', '{N} left. I can smell fireworks.', 'Only {N}. The odds are rising.'],
  react: ['{X} was loud. Even for {X}.', '{X} is gone. Who is next?', 'Gone. {X} is gone.', '{X}? Really? Wow.', 'Someone hold a vigil for {X}.', 'Bye, {X}. Save me a seat.'],
};
let MAXLEN = 46;   // the film tightens this in the crowded early game so the balls say shorter things
const art = (n) => ([8, 11, 18].includes(+n) ? 'an' : 'a');
export function voice(world, seed) {
  const R = rng((seed ^ 0x9e3779b9) >>> 0), used = new Set(), byId = new Map(world.countries.map((c) => [c.id, c.name]));
  const nm = (id) => byId.get(id) || id;
  const order = new Map();
  const shuffled = (key, bank) => { if (!order.has(key)) { const a = bank.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } order.set(key, { a, p: 0 }); } return order.get(key); };
  // returns the filled text, or null if the line needs a slot we do not have / its roll tag does not fit the real rolls
  const render = (raw, ctx) => {
    let s = raw; const tag = s.match(/^\[(aL|aH|dL|dH)\]/);
    if (tag) {
      s = s.slice(tag[0].length); const v = ctx[tag[1][0]]; if (v == null) return null;
      if (tag[1][1] === 'L' ? v > 9 : v < 12) return null;
    }
    let bad = false;
    s = s.replace(/\b([Aa]) \{([ad])\}/g, (m, a, k) => { if (ctx[k] == null) bad = true; const w = art(ctx[k]); return (a === 'A' ? w[0].toUpperCase() + w.slice(1) : w) + ' ' + ctx[k]; });
    s = s.replace(/\{(\w)\}/g, (_, k) => { const v = ctx[k]; if (v == null || v === '') { bad = true; return ''; } return String(v); });
    return bad ? null : s.replace(/\s+/g, ' ').trim();
  };
  const pickFrom = (key, bank, ctx, max = null) => {
    max = max ?? MAXLEN;
    const o = shuffled(key, bank);
    for (let k = 0; k < bank.length; k++) {
      const i = o.a[(o.p + k) % bank.length], txt = render(bank[i], ctx);
      if (txt && txt.length <= max && !used.has(txt)) { used.add(txt); o.p = (o.p + k + 1) % bank.length; return txt; }
    }
    return null;
  };
  const take = (key, bank, ctx = {}, combo = null) => pickFrom(key, bank, ctx) || (combo && pickFrom(key + '~', combo, ctx)) || render(bank[Math.floor(R() * bank.length)], ctx) || 'Hm.';
  const spec = (id, k) => (SPEC[id] && SPEC[id][k]) || [];
  const ctxOf = (c, d, rolls = {}) => ({ A: c ? nm(c) : null, D: d ? nm(d) : null, F: c ? nm(c) : null, T: d ? nm(d) : null, ...rolls });
  return {
    used,
    setMax: (n) => { MAXLEN = n; },
    drop: (id, first) => (first ? 'Oh. Is that a bomb?' : null) || pickFrom('spec-drop-' + id, spec(id, 'drop'), {}) || take('drop', DROP, { H: nm(id) }, C.drop),
    aim: (c, d) => take('aim', AIM, ctxOf(c, d), C.aim),
    // the defender, as the throw comes in (before anyone rolls)
    pre: (c, d) => take('pre', PRE, ctxOf(c, d)),
    // the defender who lost the roll
    caught: (c, d, a, dd) => take('caught', CAUGHT, ctxOf(c, d, { a, d: dd }), C.caught),
    // the defender who won the roll
    dodgeWin: (c, d, a, dd) => take('dodged', DODGED, ctxOf(c, d, { a, d: dd }), C.dodgeD),
    // the thrower who lost the roll and keeps the bomb
    dodgeLose: (c, d, a, dd) => take('afterDodge', AFTER_DODGE, ctxOf(c, d, { a, d: dd }), C.dodgeC),
    // the thrower after the bomb landed
    afterCaught: (c, d, a, dd) => take('afterCaught', AFTER_CAUGHT, ctxOf(c, d, { a, d: dd }), C.afterCaught),
    last: (id, m) => pickFrom('spec-last-' + id, spec(id, 'last'), { M: m ? nm(m) : null }) || take('last', LAST, { M: m ? nm(m) : null }, C.last),
    partner: (x) => take('partner', PARTNER, { X: nm(x) }),
    reroll: () => take('reroll', REROLL, {}, C.reroll),
    react: (x) => take('react', BANTER_REACT, { X: nm(x) }, C.react),
    worry: (m) => take('worry', BANTER_WORRY, { M: m ? nm(m) : null }, C.worry),
    future: (n) => take('future', BANTER_FUTURE, { N: n }, C.future),
    win: () => take('win', WIN),
  };
}
