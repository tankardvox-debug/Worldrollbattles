// THE COD WARS: the story, as data. Every fact below is from the approved premise doc (docs/COD-WARS-PREMISE.md: "THE COD WARS, premise", history check finished 3 Dec).
// Where sources disagreed the film says only what they agree on (the doc's "History check"). Rules of the film:
//   * only balls speak, never named people; lines are unique within the film, gender neutral, British spelling, no em-dashes
//   * lines BEFORE a roll never hint at the result; lines about a roll are generated from the real numbers (see film-cod.mjs), never typed here
//   * Iceland carries the UNDERDOG mark against the United Kingdom and West Germany; only two chips exist: ESCORT (+3, British side, only when a Royal Navy ship takes part) and HOME WATERS (+2, Iceland)
// Duel definitions: win = the side that history says came out ahead in that clash ('A' = Iceland, 'B' = Britain); the seed search (cod-sim.mjs) finds honest d20 rolls that produce exactly this.

export const ACTS = [
  { n: 1, name: 'THE LINE', years: '1952 TO 1958' },
  { n: 2, name: 'THE FIRST COD WAR', years: '1958 TO 1961' },
  { n: 3, name: 'FIFTY MILES', years: '1972 TO 1973' },
  { n: 4, name: 'TWO HUNDRED MILES', years: '1975 TO 1976' },
  { n: 5, name: 'THE LINE EVERYWHERE', years: '1976 ONWARD' },
];
// period names on labels (the balls play on today's land)
export const LABEL = { DEU: 'WEST GERMANY', RUS: 'SOVIET UNION' };

// ---------------------------------------------------------------- the 18 dice clashes (the 19th, 29 August 1973, is a silent beat with no dice)
// A = Iceland side (always a gunboat with the ball; extra Icelandic ships ride behind), B = British side (lead ship carries the ball and speaks for the group)
// escort: a Royal Navy ship takes part in this clash (the +3 chip). cut: Iceland's win cuts a warp. ram: the clash is a collision (a bell tolls).
export const DUELS = {
  palliser: {
    year: 1958, nm: 12, act: 2, place: 'OFF THE WESTFJORDS', date: '1 September 1958', win: 'B', escort: true, ram: false,
    setup: 'Ægir moves to seize a British trawler. HMS Palliser steps between them.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry' }, B: { ship: 'HMS PALLISER', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    preA: 'That trawler is inside our line. I would like a word. And possibly a rope.',
    preB: 'It is under my protection. Do give Reykjavík our regards.',
    winLine: 'Splendid. Nobody has to be arrested before tea.',
    loseLine: 'Fine. I will be back. With paperwork.',
  },
  northern_foam: {
    year: 1958, nm: 12, act: 2, place: 'OFF ICELAND', date: '2 September 1958', win: 'A', escort: false, ram: false,
    setup: 'María Júlía and Þór put nine Icelanders aboard the Northern Foam.',
    A: { ship: 'MARÍA JÚLÍA', kind: 'gunboat', face: 'angry' }, B: { ship: 'NORTHERN FOAM', kind: 'trawler', face: 'worried' },
    extras: [{ side: 'A', kind: 'gunboat', name: 'ÞÓR' }, { side: 'B', kind: 'frigate', name: 'HMS EASTBOURNE', late: true }],
    preA: 'Nine of us are coming aboard. Please mind the nets.',
    preB: 'Aboard? I am only here for the cod.',
    winLine: 'We are aboard! Please remain seated.',
    loseLine: 'I am extremely cross. And I have a friend nearby.',
    after: 'HMS Eastbourne arrives and takes the nine Icelanders off.',
  },
  lifeguard: {
    year: 1958, nm: 12, act: 2, place: 'OFF ICELAND', date: 'September 1958', win: 'B', escort: false, ram: false,
    setup: 'María Júlía tries to board the trawler Lifeguard.',
    A: { ship: 'MARÍA JÚLÍA', kind: 'gunboat', face: 'angry' }, B: { ship: 'LIFEGUARD', kind: 'trawler', face: 'neutral' }, extras: [],
    preA: 'Permission to board? It is a formality.',
    preB: 'Permission denied. We have been practising.',
    winLine: 'Boathooks, axes and a great deal of steam. Do come again.',
    loseLine: 'Nobody told me trawlers came with steam.',
    after: 'Boathooks, axes and steam drive the boarders back. Somebody finds potatoes.',
  },
  russell_ram: {
    year: 1958, nm: 12, act: 2, place: 'OFF ICELAND', date: 'Early September 1958', win: 'A', escort: true, ram: false,
    setup: 'HMS Russell says Ægir tried to ram it.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry' }, B: { ship: 'HMS RUSSELL', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    preA: 'Steady as she goes. Directly at you, in fact.',
    preB: 'I say. You appear to be heading straight for me.',
    winLine: 'Pure coincidence. The sea is very crowded.',
    loseLine: 'I shall write this down. It will be a long letter.',
  },
  hackness: {
    year: 1958, nm: 12, act: 2, place: 'OFF ICELAND', date: '12 November 1958', win: 'B', escort: true, ram: false,
    setup: 'Þór fires near the Hackness. HMS Russell steps in.',
    A: { ship: 'ÞÓR', kind: 'gunboat', face: 'angry' }, B: { ship: 'HMS RUSSELL', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'HACKNESS' }],
    preA: 'Stop that trawler. This is a warning shot. It is a polite one.',
    preB: 'I would not, if I were you. We are rather close.',
    winLine: 'Thank you for being sensible. Everybody home.',
    loseLine: 'A strategic retreat. Conducted with great dignity.',
  },
  peter_scott: {
    year: 1972, nm: 50, act: 3, place: 'OFF ICELAND', date: '5 September 1972', win: 'A', escort: false, ram: false, cut: true,
    setup: 'A new trawler, the Peter Scott, crosses the 50 mile line. Ægir trails something behind it.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'PETER SCOTT', kind: 'trawler', face: 'worried' }, extras: [],
    preA: 'I have brought a present. It is in the water behind me.',
    preB: 'A present? How thoughtful. I did not bring one.',
    winLine: 'That was the warp. Snipped. Sorry about the net.',
    loseLine: 'My net is drifting off. Rude.',
    after: 'The warp parts. It is the first time that cutter is used on a British trawler.',
  },
  everton: {
    year: 1973, nm: 50, act: 3, place: 'OFF ICELAND', date: '26 May 1973', win: 'A', escort: false, ram: false,
    setup: 'Ægir fires on the trawler Everton.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'EVERTON', kind: 'trawler', face: 'worried' }, extras: [],
    preA: 'Everton, please stop. I have a gun and a lot of patience.',
    preB: 'I have a hold full of fish and a very strict schedule.',
    winLine: 'That was only a warning. I am extremely polite about it.',
    loseLine: 'Fine, fine. I will take my fish somewhere quieter.',
  },
  scylla: {
    year: 1973, nm: 50, act: 3, place: 'OFF ICELAND', date: 'June 1973', win: 'B', escort: true, ram: true,
    setup: 'Ægir and HMS Scylla collide.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS SCYLLA', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    preA: 'I am in a hurry. Please move over a little.',
    preB: 'Any closer and we shall be discussing it with our hulls.',
    winLine: 'A collision. Nothing personal. I simply weigh more.',
    loseLine: 'I am dented. The line is not.',
  },
  andromeda_thor: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: 'January 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Andromeda and Þór collide.',
    A: { ship: 'ÞÓR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS ANDROMEDA', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    preA: 'Two hundred miles. I am only pointing at the map.',
    preB: 'We are merely escorting two trawlers. Do not mind us.',
    winLine: 'A firm collision, I am afraid. These things happen.',
    loseLine: 'I have a hole in my hull and a very long memory.',
  },
  tyr_cut: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '26 January 1976', win: 'A', escort: false, ram: false, cut: true,
    setup: 'Týr goes after a British trawler.',
    A: { ship: 'TÝR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'TRAWLER', kind: 'trawler', face: 'worried' }, extras: [],
    preA: 'My cutter and I have been practising all winter.',
    preB: 'I am only fishing. Please do not make this difficult.',
    winLine: 'Snip. Very tidy. Nobody was hurt.',
    loseLine: 'That was my wire. I was fond of it.',
    after: 'Týr cuts the trawler\'s wire.',
  },
  yarmouth_thor: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '24 February 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Yarmouth rams Þór.',
    A: { ship: 'ÞÓR', kind: 'gunboat', face: 'angry' }, B: { ship: 'HMS YARMOUTH', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'Do not come closer, Yarmouth. I have a hull and I know how to use it.',
    preB: 'Right. Closer it is.',
    winLine: 'Terribly sorry. My bow slipped.',
    loseLine: 'Your bow does not slip. You aimed.',
  },
  scylla_tyr: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '24 February 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Scylla rams Týr.',
    A: { ship: 'TÝR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS SCYLLA', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    preA: 'Scylla. You again.',
    preB: 'Hello, Týr. I have brought my bow.',
    winLine: 'Do mind the paint, Týr.',
    loseLine: 'It is not paint. It is character.',
  },
  juno_tyr: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: 'March 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Juno rams Týr.',
    A: { ship: 'TÝR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS JUNO', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'Juno, are you steering with your eyes shut?',
    preB: 'Steering is a strong word for what the sea is doing.',
    winLine: 'A bump. A tiny, official bump.',
    loseLine: 'My side of the story has a dent in it.',
  },
  mermaid_thor: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: 'March 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Mermaid rams Þór.',
    A: { ship: 'ÞÓR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS MERMAID', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'Mermaid, I have been bumped enough this winter. Please be gentle.',
    preB: 'I am a mermaid. I am extremely gentle. Mostly.',
    winLine: 'You see? Hardly a mark on you.',
    loseLine: 'I am keeping a list. It is getting long.',
  },
  diomede_baldur: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '27 March 1976', win: 'A', escort: true, ram: false,
    setup: 'HMS Diomede closes on Baldur.',
    A: { ship: 'BALDUR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS DIOMEDE', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'I am a small ship in a very big mood.',
    preB: 'Do run along, little one. Grown-ups are working.',
    winLine: 'Off you go, Diomede. Mind the door on your way out.',
    loseLine: 'I will go home. I will not enjoy it.',
    after: 'Baldur sends HMS Diomede home.',
  },
  falmouth_tyr: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '6 May 1976', win: 'A', escort: true, ram: true,
    setup: 'HMS Falmouth rams Týr.',
    A: { ship: 'TÝR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS FALMOUTH', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'Falmouth, I am smaller than you. I am also extremely stubborn.',
    preB: 'You will find I am larger. And quite a bit quicker.',
    winLine: 'Still here. Do have a look at your bow.',
    loseLine: 'My bow has retired for the evening.',
  },
  tartar_aegir: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: 'Late May 1976', win: 'B', escort: true, ram: true,
    setup: 'HMS Tartar rams Ægir.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'HMS TARTAR', kind: 'frigate', face: 'neutral' }, extras: [],
    preA: 'Tartar. A pleasure. I have a cutter and a lot to say.',
    preB: 'Ah. Ægir. Shall we do this the loud way?',
    winLine: 'Ramming. Terribly regrettable. Very effective.',
    loseLine: 'I have survived worse. I think.',
  },
  jacinth: {
    year: 1976, nm: 200, act: 4, place: 'OFF ICELAND', date: '24 May 1976', win: 'A', escort: false, ram: false, cut: true,
    setup: 'Ægir closes on the trawler Jacinth.',
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'JACINTH', kind: 'trawler', face: 'worried' }, extras: [],
    preA: 'Jacinth, I am going to ask you to stop.',
    preB: 'I will do nothing of the sort. I am called Jacinth.',
    winLine: 'Snip. And that, as it happens, is the last one.',
    loseLine: 'It was a good wire. It had a long life.',
    after: 'Ægir cuts the wire of the Jacinth. It is the last cut of the Cod Wars.',
  },
};

// ---------------------------------------------------------------- scenes between the clashes (talks, treaties, markets). No dice: history decides these.
// frame: ids the map camera frames; ring: Iceland's line is drawn at the HUD value; balls sit in the right panel, in order; lines are spoken in order; caps are shown in order (split over the scene)
export const SCENES = {
  a1_ban: {
    year: 1952, nm: 4, frame: ['ISL', 'GBR', 'NOR'], balls: ['ISL', 'GBR'],
    caps: ['1952. Iceland moves its line out to 4 nautical miles. British trawler owners stop landing Icelandic fish.'],
    lines: [['ISL', 'Four miles now. Three was getting crowded.', 'angry'], ['GBR', 'We shall simply stop buying your fish. That will teach you.', 'neutral'], ['ISL', 'That is a great deal of fish with nowhere to go.', 'worried']],
  },
  a1_trade: {
    year: 1953, nm: 4, frame: ['ISL', 'PRT', 'ITA', 'RUS'], balls: ['ISL', 'PRT', 'ITA', 'RUS'],
    caps: ['1952 and 1953. Italy and Portugal open their markets to Icelandic salted cod.', 'In 1953 the Soviet Union signs a long-term trade agreement.'],
    lines: [['PRT', 'Salted cod? Say no more. We have recipes for every day of the year.', 'happy'], ['ITA', 'Baccalà! Send it. We will put it in everything.', 'prettyhappy'], ['RUS', 'We will sign for fish. Long term.', 'neutral'], ['ISL', 'The ban made us friends. How unexpected.', 'mildhappy']],
  },
  a1_oeec: {
    year: 1956, nm: 4, frame: ['ISL', 'GBR', 'FRA'], balls: ['GBR', 'ISL'],
    caps: ['1956. After talks led by the OEEC, the landing ban ends.'],
    lines: [['GBR', 'The ban is over. We never quite enjoyed it.', 'sadconf'], ['ISL', 'Neither did the fish. We found other buyers.', 'neutral']],
  },
  a1_twelve: {
    year: 1958, nm: 4, frame: ['ISL', 'GBR', 'USA'], balls: ['ISL', 'GBR', 'USA'], badge: 'NATO', ringTo: 12,
    caps: ['1958. Iceland announces a 12 mile line and warns it may leave NATO.'],
    lines: [['ISL', 'Twelve miles. Or we have a little chat about NATO.', 'angry'], ['USA', 'Everybody stay calm. I have a base to run.', 'worried'], ['GBR', 'We do not recognise twelve. We shall say so, politely.', 'neutral']],
  },
  a1_line: {   // 1 September 1958: no panel, a sea scene
    year: 1958, nm: 12, sea: true, place: 'OFF ICELAND', date: '1 September 1958',
    caps: ['1 September 1958. The line is in force. Eleven British trawlers and four warships are on the grounds.'],
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry' }, B: { ship: 'HMS EASTBOURNE', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }, { side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    lines: [['A', 'It is midnight. You are inside our line.', 'angry'], ['B', 'We are fishing. With a few friends.', 'neutral']],
  },
  a2_truce: {
    year: 1958, nm: 12, frame: ['ISL', 'GBR', 'NOR'], balls: ['GBR', 'ISL'],
    caps: ['18 December 1958. Britain offers a truce.'],
    lines: [['GBR', 'A truce, perhaps? We shall bring biscuits.', 'happy'], ['ISL', 'We will think about it. The line stays where it is.', 'neutral']],
  },
  a2_geneva: {
    year: 1960, nm: 12, frame: ['ISL', 'USA', 'GBR', 'CHE'], balls: ['USA', 'GBR', 'ISL'], badge: 'NATO',
    caps: ['1960. The Geneva sea-law talks miss the two-thirds vote. Iceland repeats its NATO warning.'],
    lines: [['USA', 'The vote fell short of two thirds. I counted twice.', 'sadconf'], ['GBR', 'Rather close, that.', 'neutral'], ['ISL', 'So it is back to our line. And to our NATO chat.', 'angry']],
  },
  a2_1961: {
    year: 1961, nm: 12, frame: ['ISL', 'GBR', 'NLD'], balls: ['GBR', 'ISL'],
    caps: ['February and March 1961. Britain accepts 12 miles and keeps the outer six for three years.', 'Iceland will give six months\' notice before moving the line again, and either side can go to the International Court of Justice. The agreement is dated 11 March 1961.'],
    lines: [['GBR', 'Twelve miles. We keep the outer six for three years.', 'neutral'], ['ISL', 'And six months\' notice before the line moves again.', 'mildhappy'], ['GBR', 'Or we meet at the International Court of Justice.', 'neutral'], ['ISL', 'Agreed. Please do not make me say it twice.', 'happy']],
  },
  a3_fifty: {
    year: 1972, nm: 50, frame: ['ISL', 'GBR', 'DEU', 'NOR'], balls: ['ISL', 'GBR', 'DEU'], ringFrom: 12,
    caps: ['1 September 1972. Iceland moves its line to 50 miles. Britain and West Germany do not accept it.'],
    lines: [['ISL', 'Fifty miles. The fish never stopped at twelve either.', 'angry'], ['GBR', 'We do not accept that.', 'neutral'], ['DEU', 'Neither do we. We are very much fishing there.', 'neutral']],
  },
  a3_ministers: {
    year: 1972, nm: 50, frame: ['ISL', 'GBR'], balls: ['GBR', 'ISL'],
    caps: ['27 and 28 November 1972. Ministers meet and agree on nothing.'],
    lines: [['GBR', 'I proposed a perfectly sensible compromise.', 'neutral'], ['ISL', 'It was a very polite no.', 'neutral'], ['GBR', 'Same time next year?', 'doubting']],
  },
  a3_volcano: {
    year: 1973, nm: 50, frame: ['ISL', 'GBR'], balls: ['GBR', 'ISL'],
    caps: ['January 1973. British skippers threaten to stop fishing without naval protection.', 'On 23 January the Heimaey volcano erupts.'],
    lines: [['GBR', 'The skippers say it is an escort or nothing.', 'neutral'], ['ISL', 'A volcano has erupted on Heimaey. Everyone is rather busy.', 'worried']],
  },
  a3_court: {
    year: 1973, nm: 50, frame: ['ISL', 'GBR', 'NLD'], balls: ['GBR', 'ISL'],
    caps: ['2 February 1973. The International Court of Justice rules it can hear the case. Iceland stays away.'],
    lines: [['GBR', 'The court says it can hear us. Splendid.', 'happy'], ['ISL', 'We shall not be attending.', 'neutral'], ['GBR', 'At all?', 'doubting'], ['ISL', 'At all.', 'closed']],
  },
  a3_frigates: {   // a sea scene: the ledger jumps to 55, frigates enter the line
    year: 1973, nm: 50, sea: true, place: 'OFF ICELAND', date: '19 May 1973', wires: 55,
    caps: ['By April 55 British trawlers have had their wires cut. On 19 May the first British frigates enter the line.'],
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'ROYAL NAVY FRIGATE', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'trawler', name: 'TRAWLER' }, { side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    lines: [['B', 'Frigates have arrived. The trawlers asked nicely.', 'neutral'], ['A', 'You are inside our line. With a frigate.', 'angry']],
  },
  a3_apollo: {   // 29 August 1973: the silent beat
    year: 1973, nm: 50, silent: true, place: 'OFF ICELAND', date: '29 August 1973',
    caps: ['29 August 1973. Ægir collides with HMS Apollo.', 'The engineer Halldór Hallfreðsson dies. He is the only confirmed death of the Cod Wars.'],
    A: { ship: 'ÆGIR', kind: 'gunboat', face: 'sadconf' }, B: { ship: 'HMS APOLLO', kind: 'frigate', face: 'sadconf' },
  },
  a3_notes: {
    year: 1973, nm: 50, frame: ['ISL', 'GBR'], balls: ['GBR', 'ISL'],
    caps: ['13 November 1973. The notes are signed in Reykjavík. It is a two-year deal.'],
    lines: [['GBR', 'Two years of limited fishing. Everyone shakes hands.', 'mildhappy'], ['ISL', 'Two years. Then we talk about the line again.', 'neutral']],
  },
  a4_announce: {
    year: 1975, nm: 200, frame: ['ISL', 'GBR', 'DEU', 'NOR'], balls: ['ISL', 'GBR', 'DEU'], ringFrom: 50,
    caps: ['15 July 1975. Iceland announces a 200 mile line, to start on 15 October.'],
    lines: [['ISL', 'Two hundred miles. The fish are delighted.', 'happy'], ['GBR', 'That is rather a lot of the North Atlantic.', 'takenaback'], ['DEU', 'It is most of the North Atlantic.', 'shocked']],
  },
  a4_expiry: {   // sea: the deal runs out, tugs and frigates arrive
    year: 1975, nm: 200, sea: true, place: 'OFF ICELAND', date: '13 November 1975', wires: 55,
    caps: ['13 November 1975. The 1973 deal runs out. On 17 November British tugs arrive, and on 25 November the first frigates.'],
    A: { ship: 'ÞÓR', kind: 'gunboat', face: 'angry', cutter: true }, B: { ship: 'ROYAL NAVY FRIGATE', kind: 'frigate', face: 'neutral' }, extras: [{ side: 'B', kind: 'tug', name: 'TUG' }, { side: 'B', kind: 'trawler', name: 'TRAWLER' }],
    lines: [['A', 'Your deal has run out.', 'angry'], ['B', 'Tugs on the 17th. Frigates on the 25th. We are very organised.', 'neutral']],
  },
  a4_quotas: {
    year: 1975, nm: 200, frame: ['ISL', 'DEU', 'GBR'], balls: ['DEU', 'ISL'],
    caps: ['Late November 1975. West Germany agrees its own limited quotas and leaves the dispute.'],
    lines: [['DEU', 'We have agreed quotas. Fewer fish, much less ramming.', 'happy'], ['ISL', 'A pleasure doing business. Tschüss.', 'mildhappy']],
  },
  a4_break: {
    year: 1976, nm: 200, frame: ['ISL', 'GBR'], balls: ['ISL', 'GBR'],
    caps: ['19 February 1976. Iceland breaks diplomatic relations with Britain.'],
    lines: [['ISL', 'We are no longer on speaking terms. Officially.', 'angry'], ['GBR', 'We are speaking right now.', 'doubting'], ['ISL', 'Unofficially.', 'closed']],
  },
  a4_lease: {
    year: 1976, nm: 200, frame: ['ISL', 'USA', 'RUS', 'NOR'], balls: ['ISL', 'USA', 'RUS'], badge: 'NATO',
    caps: ['May 1976. Iceland asks the United States to lease it three warships. The United States refuses. Iceland\'s captains look at Soviet frigates.'],
    lines: [['ISL', 'Could we borrow three warships?', 'neutral'], ['USA', 'No.', 'shocked'], ['ISL', 'The Soviet frigates look quite nice.', 'intrigued'], ['RUS', 'A deal is in everyone\'s interest.', 'neutral']],
  },
  a4_march: {
    year: 1976, nm: 200, frame: ['ISL', 'USA'], balls: ['ISL', 'USA'],
    caps: ['15 May 1976. About 4,000 people march from the Keflavík base.'],
    lines: [['ISL', 'Four thousand people would like a word about the base.', 'neutral'], ['USA', 'Please stay calm. I have a lot of equipment parked there.', 'worried']],
  },
  a4_oslo: {
    year: 1976, nm: 200, frame: ['ISL', 'NOR', 'GBR', 'SWE'], balls: ['NOR', 'ISL', 'GBR', 'USA'],
    caps: ['1 June 1976. Iceland and Britain agree in Oslo.', 'It is a six month deal, with an average of 24 British trawlers at a time and no factory or freezer trawlers.'],
    lines: [['NOR', 'Welcome to Oslo. There is coffee. Please do not ram it.', 'happy'], ['ISL', 'Six months. And twenty four trawlers at a time.', 'neutral'], ['GBR', 'No factory trawlers. We shall manage.', 'sadconf'], ['USA', 'I may have mentioned the base.', 'grin']],
  },
  a5_leave: {
    year: 1976, nm: 200, frame: ['ISL', 'GBR'], balls: ['GBR', 'ISL'],
    caps: ['1 December 1976. The last British trawlers leave Icelandic waters.'],
    lines: [['GBR', 'That is the last of our trawlers.', 'sadconf'], ['ISL', 'Mind the line on your way out.', 'mildhappy']],
  },
  a5_1977: {   // world scene
    year: 1977, nm: 200, world: true, wave: 'GBR',
    caps: ['1977. Britain draws its own 200 mile line.'],
    lines: [['GBR', 'It turns out I like a line too.', 'happy'], ['CAN', 'Our ring is quite large.', 'neutral'], ['AUS', 'We have islands, so we have a lot of ring.', 'prettyhappy'], ['NOR', 'Ours follows the fjords.', 'mildhappy'], ['JPN', 'Ours has a great many small islands in it.', 'happy']],
    wave0: 'GBR',
  },
  a5_1982: {
    year: 1982, nm: 200, world: true, wave: 'ISL',
    caps: ['In 1982 the UN Convention on the Law of the Sea makes 200 miles the standard for coastal countries.'],
    lines: [['ISL', 'Welcome to the club. We have been here a while.', 'grin'], ['NZL', 'We will take our 200 miles, thank you.', 'happy'], ['CHL', 'Mine is very long and very thin.', 'neutral'], ['FRA', 'A line? We invented lines.', 'doubting'], ['ZAF', 'Two oceans. Two rings. No arguments.', 'mildhappy']],
  },
  a5_supper: {
    year: 1982, nm: 200, supper: true,
    caps: ['Grimsby once had the world\'s largest fishing fleet and now has none. Iceland keeps an honorary consul there.'],
    lines: [['ISL', 'So. Fish supper?', 'happy'], ['GBR', 'I will bring the chips.', 'happy']],
  },
};

// the running order after the cold open: act cards, scenes and clashes
export const ORDER = [
  ['act', 1], ['scene', 'a1_ban'], ['scene', 'a1_trade'], ['scene', 'a1_oeec'], ['scene', 'a1_twelve'], ['scene', 'a1_line'],
  ['act', 2], ['duel', 'palliser'], ['duel', 'northern_foam'], ['duel', 'lifeguard'], ['duel', 'russell_ram'], ['scene', 'a2_truce'], ['duel', 'hackness'], ['scene', 'a2_geneva'], ['scene', 'a2_1961'],
  ['act', 3], ['scene', 'a3_fifty'], ['duel', 'peter_scott'], ['scene', 'a3_ministers'], ['scene', 'a3_volcano'], ['scene', 'a3_court'], ['scene', 'a3_frigates'], ['duel', 'everton'], ['duel', 'scylla'], ['scene', 'a3_apollo'], ['scene', 'a3_notes'],
  ['act', 4], ['scene', 'a4_announce'], ['scene', 'a4_expiry'], ['scene', 'a4_quotas'], ['duel', 'andromeda_thor'], ['duel', 'tyr_cut'], ['scene', 'a4_break'], ['duel', 'yarmouth_thor'], ['duel', 'scylla_tyr'],
  ['duel', 'juno_tyr'], ['duel', 'mermaid_thor'], ['duel', 'diomede_baldur'], ['duel', 'falmouth_tyr'], ['scene', 'a4_lease'], ['scene', 'a4_march'], ['duel', 'tartar_aegir'], ['duel', 'jacinth'], ['scene', 'a4_oslo'],
  ['act', 5], ['scene', 'a5_leave'], ['scene', 'a5_1977'], ['scene', 'a5_1982'], ['scene', 'a5_supper'],
];
// the cold open replays these two clashes (their real rolls) with no voices: the line, the trespass, the duel, the escort chip, the underdog mark and the wire cutter
export const COLD = ['palliser', 'peter_scott'];
