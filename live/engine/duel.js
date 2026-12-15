// THE DUEL, identical for every format: each side rolls one d20, higher TOTAL wins, equal = both roll again.
// Natural 20 beats any roll that is not also a 20; a natural 1 loses to any roll that is not also a 1 (both equal = roll again).
// Modifiers (a chat boost of +1, a mutator bonus) only change the TOTALS. Chat can nudge the odds, it can never pick the winner.
export const DEFAULT_RULES = { sides: 20, naturals: true, maxRerolls: 40 };
// v11 item 20: a rules object may also carry  critHi / critLo  (Wild Crits: 19 or 20 is a critical win, 1 or 2 a critical loss; default = the natural 20 and the natural 1 only)
// and  adv: 'a' | 'b'  (Advantage Day: that side rolls TWO d20 and keeps the higher; the extra die is only drawn when adv is set, so every other run keeps its exact rolls).
// -> 'a' | 'b' | null (null = roll again)
export function decide(ra, rb, ma = 0, mb = 0, rules = DEFAULT_RULES) {
  const top = rules.sides, hi = rules.critHi || top, lo = rules.critLo || 1;
  const ta = ra + ma, tb = rb + mb, byTotal = () => (ta === tb ? null : ta > tb ? 'a' : 'b');
  if (rules.naturals) {
    if ((ra >= hi) !== (rb >= hi)) return ra >= hi ? 'a' : 'b';
    if (ra >= hi && rb >= hi) return ra === rb ? null : byTotal();                       // both in the critical zone: equal raw rolls roll again (the natural-20 rule), otherwise the totals decide
    if ((ra <= lo) !== (rb <= lo)) return ra <= lo ? 'b' : 'a';
    if (ra <= lo && rb <= lo) return ra === rb ? null : byTotal();
  }
  return byTotal();
}
const sum = (mods) => (mods || []).reduce((s, m) => s + m.v, 0);
// mods: { a: [{label, v}], b: [{label, v}] }  ->  { winner, pairs: [[ra, rb], ...], totals: [ta, tb], mods, nat, rerolls }
export function rollDuel({ rng, mods = {}, rules = DEFAULT_RULES }) {
  const ma = sum(mods.a), mb = sum(mods.b), pairs = [], advDice = [], top = rules.sides, hi = rules.critHi || top, lo = rules.critLo || 1;
  let winner = null;
  for (let k = 0; k <= rules.maxRerolls && !winner; k++) {
    let p = [rng.d(rules.sides), rng.d(rules.sides)], extra = null;
    if (rules.adv) { const i = rules.adv === 'a' ? 0 : 1, x = rng.d(rules.sides); extra = i === 0 ? [p[0], x] : [p[1], x]; p[i] = Math.max(p[i], x); }   // two dice for the advantaged side, the higher one counts
    pairs.push(p); advDice.push(extra); winner = decide(p[0], p[1], ma, mb, rules);
  }
  if (!winner) winner = rng.chance(0.5) ? 'a' : 'b';   // safety net, effectively never reached
  const [ra, rb] = pairs[pairs.length - 1];
  const nat = ra >= hi && rb < hi ? 'a20' : rb >= hi && ra < hi ? 'b20' : ra <= lo && rb > lo ? 'a1' : rb <= lo && ra > lo ? 'b1' : null;   // the code keeps its old shape: '..20' = a critical win, '..1' = a critical loss
  const natRoll = nat ? (nat[0] === 'a' ? ra : rb) : null;
  return { winner, pairs, advDice, adv: rules.adv || null, totals: [ra + ma, rb + mb], mods: { a: mods.a || [], b: mods.b || [] }, nat, natRoll, rerolls: pairs.length - 1 };
}
// is a nat code a critical WIN (true) or a critical loss (false)? One place, so no screen has to guess from the text
export const natGood = (nat) => typeof nat === 'string' ? nat.endsWith('20') : !!(nat && (nat.good != null ? nat.good : String(nat.text).endsWith('20')));
// the badge words: a 20 or a 1 is NATURAL; a 19 or a 2 (Wild Crits only) is CRITICAL
export const natWords = (roll, sides = 20) => ({ word: roll === sides || roll === 1 ? 'NATURAL' : 'CRITICAL', num: String(roll) });
// exact chance that side a wins, given both sides' total modifiers (re-rolls handled by enumeration)
export function winProbability(ma = 0, mb = 0, rules = DEFAULT_RULES) {
  let a = 0, b = 0;
  for (let ra = 1; ra <= rules.sides; ra++) for (let rb = 1; rb <= rules.sides; rb++) { const w = decide(ra, rb, ma, mb, rules); if (w === 'a') a++; else if (w === 'b') b++; }
  return a / (a + b);
}
