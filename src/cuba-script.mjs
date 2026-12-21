// THE CUBAN MISSILE CRISIS: the story data (the approved premise, Claude Docs "THE CUBAN MISSILE CRISIS — premise").
// Six rolled face-offs. Each side states what it wants; both roll a d20; the higher total gets its way; equal totals roll again; a natural 20 wins and a natural 1 loses.
// `win` is what the historical record says happened (A or B); the seed is chosen so the honest rolls agree with it (src/cuba-sim.mjs).
// SUN is the Soviet Union: there is no USSR flag in the flag set, so the browser draws one (web/film-cuba.js).
export const SUN = 'SUN';
export const CHIPS = { allies: { name: 'ALLIES BEHIND', v: 2 }, escort: { name: 'ESCORT', v: 3 }, air: { name: 'AIR RUNNING OUT', v: -2 } };
export const FACEOFFS = {
  fo1: { n: 1, date: '24.10.1962', place: 'ATLANTIC', A: 'USA', B: SUN, chipsA: ['allies'], chipsB: [], win: 'A', first: 'tie', record: 'Soviet ships stop and turn; no shot is fired.' },
  fo2: { n: 2, date: '25.10.1962', place: 'ATLANTIC', A: 'USA', B: SUN, chipsA: ['allies'], chipsB: [], win: 'B', record: 'The tanker Bucharest is allowed through without being boarded.' },
  fo3: { n: 3, date: '26.10.1962', place: 'ATLANTIC', A: 'USA', B: 'LBN', chipsA: ['allies'], chipsB: [], win: 'A', record: 'The Marucla is boarded and cleared.' },
  fo4: { n: 4, date: '27.10.1962', place: 'EASTERN CUBA', A: 'USA', B: SUN, chipsA: ['allies'], chipsB: [], win: 'B', record: 'A U-2 is shot down over eastern Cuba.' },
  fo5: { n: 5, date: '27.10.1962', place: 'ARCTIC', A: 'USA', B: SUN, chipsA: ['allies', 'escort'], chipsB: [], win: 'A', record: 'No shots: the lost U-2 gets back to Alaska.' },
  fo6: { n: 6, date: '27.10.1962', place: 'ATLANTIC', A: 'USA', B: SUN, chipsA: ['allies'], chipsB: ['air'], win: 'A', record: 'The submarine B-59 does not fire its torpedo.' },
};
export const ORDER = ['fo1', 'fo2', 'fo3', 'fo4', 'fo5', 'fo6'];
export const LABEL = { USA: 'UNITED STATES', SUN: 'USSR', CUB: 'CUBA', LBN: 'LEBANON', TUR: 'TURKEY', ITA: 'ITALY', GBR: 'UNITED KINGDOM' };
export const NAMEOF = { USA: 'United States', SUN: 'the Soviet Union', LBN: 'Lebanon', CUB: 'Cuba' };
