// MUTATORS: a run can carry ONE twist, announced on screen, so no two runs feel the same. They only ever change totals by -1 or +1 (the dice still decide)
// or restrict who can enter (a region). Add a mutator = add an entry here.
export const REGIONS = { Europe: ['Europe'], Asia: ['Asia'], Africa: ['Africa', 'Seven seas (open ocean)'], Americas: ['North America', 'South America'] };
export const MUTATOR_IDS = ['giants', 'underdogs', 'islands', 'snowball', 'region:Europe', 'region:Asia', 'region:Africa', 'region:Americas',
  'alphabet', 'colour', 'homecrowd', 'advantage', 'wildcrits', 'roulette'];   // v11 item 20: the last six are new
// v11 item 20: the letter bands of Alphabet Day, the colours of Colour War, and the roulette wheel's six sectors (a side and a modifier)
export const ALPHA_BANDS = [['A', 'F'], ['G', 'M'], ['N', 'S'], ['T', 'Z']];
export const WAR_COLOURS = ['red', 'blue', 'green', 'white', 'yellow'];
export const ROULETTE_MODS = [-1, 1, 2];
export const MUTATOR_NAMES = { alphabet: 'Alphabet Day', colour: 'Colour War', homecrowd: 'Home Crowd', advantage: 'Advantage Day', wildcrits: 'Wild Crits', roulette: 'Roulette' };
const initial = (c) => String(c.name || '').trim().charAt(0).toUpperCase();
// the mutator's roll for ONE roulette spin: a random side and a random modifier. The format hands it a fork of the seed that belongs to that fight only.
export const spinRoulette = (rng) => ({ side: rng.pick(['a', 'b']), v: rng.pick(ROULETTE_MODS) });
// `need` = the smallest field a band may leave: a band with fewer countries than the field (T to Z has 24) reaches back to the letters before it until it is big enough, and the caption says so
export function makeMutator(id, roster, rng = null, { need = 32 } = {}) {
  if (!id) return null;
  if (id === 'alphabet') {
    const band = rng ? rng.pick(ALPHA_BANDS) : ALPHA_BANDS[0];
    const A = 'A'.charCodeAt(0), count = (lo, hi) => roster.filter((c) => { const k = initial(c).charCodeAt(0); return k >= lo && k <= hi; }).length;
    let lo = band[0].charCodeAt(0), hi = band[1].charCodeAt(0); while (count(lo, hi) < need && lo > A) lo--;
    const from = String.fromCharCode(lo), to = String.fromCharCode(hi), txt = `${from} to ${to}`;
    return { id, name: `Alphabet Day: ${txt}`, short: 'ALPHABET DAY', caption: `Alphabet Day. Only countries from ${txt} take part.`, band: [from, to], fieldFilter: (list) => list.filter((c) => { const k = initial(c).charCodeAt(0); return k >= lo && k <= hi; }) };
  }
  if (id === 'colour') {
    const col = rng ? rng.pick(WAR_COLOURS) : WAR_COLOURS[0];
    return { id, name: `Colour War: ${col}`, short: 'COLOUR WAR', colour: col, caption: `Colour War. Only flags with ${col} in them take part.`, fieldFilter: (list) => list.filter((c) => (c.colours || []).includes(col)) };
  }
  if (id === 'homecrowd') return { id, name: 'Home Crowd', short: 'HOME CROWD', caption: 'Home Crowd. The country with more chat votes in a fight rolls with +1.',
    fightMods: ({ state }) => { const v = (state && state.votes) || { a: 0, b: 0 }; return { a: v.a > v.b ? [{ label: 'home crowd', v: 1 }] : [], b: v.b > v.a ? [{ label: 'home crowd', v: 1 }] : [] }; } };
  if (id === 'advantage') return { id, name: 'Advantage Day', short: 'ADVANTAGE DAY', caption: 'Advantage Day. The smaller country rolls two dice and keeps the higher.',
    rules: ({ a, b }) => (a.pop === b.pop ? {} : { adv: a.pop < b.pop ? 'a' : 'b' }) };
  if (id === 'wildcrits') return { id, name: 'Wild Crits', short: 'WILD CRITS', caption: 'Wild Crits. A roll of 19 or 20 is a critical win, a 1 or 2 a critical loss.', rules: () => ({ critHi: 19, critLo: 2 }) };
  if (id === 'roulette') return { id, name: 'Roulette', short: 'ROULETTE', caption: 'Roulette. Before every roll a wheel gives one side -1, +1 or +2.', roulette: spinRoulette };
  if (id.startsWith('region:')) {
    const r = id.slice(7), conts = REGIONS[r];
    return { id, name: `${r} only`, caption: `${r} only. Every flag comes from ${r}.`, fieldFilter: (list) => list.filter((c) => conts.includes(c.cont)) };
  }
  if (id === 'giants') { const big = new Set(roster.slice().sort((a, b) => b.pop - a.pop).slice(0, 15).map((c) => c.id)); return { id, name: 'Giants handicap', caption: 'Giants handicap. The 15 biggest countries roll with -1.', fightMods: ({ a, b }) => ({ a: big.has(a.id) ? [{ label: 'giant', v: -1 }] : [], b: big.has(b.id) ? [{ label: 'giant', v: -1 }] : [] }) }; }
  if (id === 'underdogs') return { id, name: 'Underdog bonus', caption: 'Underdog bonus. A country 20 times smaller rolls with +1.', fightMods: ({ a, b }) => ({ a: a.pop * 20 <= b.pop ? [{ label: 'underdog', v: 1 }] : [], b: b.pop * 20 <= a.pop ? [{ label: 'underdog', v: 1 }] : [] }) };
  if (id === 'islands') return { id, name: 'Island pride', caption: 'Island pride. Island nations roll with +1.', fightMods: ({ a, b }) => ({ a: a.island ? [{ label: 'island', v: 1 }] : [], b: b.island ? [{ label: 'island', v: 1 }] : [] }) };
  if (id === 'snowball') return { id, name: 'Momentum', caption: 'Momentum. Win a fight and roll with +1 in the next one.', fightMods: ({ a, b, state }) => ({ a: state.won.has(a.id) ? [{ label: 'momentum', v: 1 }] : [], b: state.won.has(b.id) ? [{ label: 'momentum', v: 1 }] : [] }) };
  throw new Error('unknown mutator ' + id);
}
// ~25% of runs are the plain game (v11: was 40%); otherwise the freshest mutator wins the draw (the ledger remembers the last ones)
export function pickMutatorId(rng, ledger, { plainChance = 0.25, ids = MUTATOR_IDS } = {}) {
  if (rng.chance(plainChance)) return null;
  const id = rng.weighted(ids, ids.map((i) => ledger.weight('mutator', i, Math.floor(ids.length * 0.6))));
  if (id) ledger.mark('mutator', id);
  return id || null;
}
