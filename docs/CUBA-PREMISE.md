# THE CUBAN MISSILE CRISIS (working title: NINETY MILES)

A country-ball world-map film in the style of the earlier films, plus a TikTok-style reference ("History OF WW2 Part 13") that the user liked for its variety: balls in places, maps, ships, troops, instead of one scene repeated. Still no mouths and no hands. Balls speak in gibberish voices with text bubbles; captions carry the facts.

## Decisions (approved 21 Dec 2026)
1. No hands on any ball.
2. Gibberish voices, text bubbles and captions.
3. About 14 min in the premise; v1 was 12.0 min (717.6 s, 99 beats); v2 is 14.05 min (843.3 s, 100 beats). 10 shorts of at least 60 s.
4. Working title NINETY MILES; "The Cuban Missile Crisis" goes in the description.
5. Cabinet room with three option cards (AIR STRIKE, BLOCKADE, TALK).
6. Epilogue to April 1963: Jupiters leave Turkey and Italy (the secret half of the deal), Cuba is left out of the deal, the pencil arc is rubbed out.
7. 195 UN countries in every crowd scene. The USSR is drawn as one red region of its 15 member republics; its flag is the real hammer-and-sickle flag.
8. Six rolled face-offs, then a talk with no roll for the deal.
9. Real date-and-place tags (for example WASHINGTON · 16.10.1962). No day counter, and the film never says how many days.

## The dice (seed 1968, deterministic)
Ties on totals re-roll. Both natural 20 or both natural 1 re-roll. A natural 20 wins, a natural 1 loses, otherwise the higher total wins. The rolls are real draws of a seeded generator, but the seed is not neutral: it was found by rejection search (src/cuba-sim.mjs, first seed that fits) so that the six outcomes agree with the historical record (the tanker passes, the Cuban U-2 is lost, the ships turn back), the first face-off opens on a tie, and few outcomes lean on natural 20s or 1s. Seed 1968 is the first that fits.
- fo1 24.10: USA 14+2 vs USSR 16 tie, re-roll USA 3+2 vs USSR natural 1 -> USA
- fo2 25.10 (tanker Bucharest): USA 3+2 vs 6 -> USSR
- fo3 26.10 (Marucla): USA 15+2 vs LBN 16 -> USA
- fo4 27.10 (eastern Cuba, the U-2): USA 4+2 vs USSR 18 -> USSR
- fo5 27.10 (Arctic, the lost U-2): USA 12+2+3 vs 7 -> USA
- fo6 27.10 (submarine B-59): USA 13+2 vs USSR 4-2 -> USA
Chips: ALLIES BEHIND +2 USA in all six, ESCORT +3 USA in fo5, AIR RUNNING OUT -2 USSR in fo6.

## Facts checked against sources (web, 21 Dec 2026)
- Operation Anadyr: troops told only that they were going somewhere cold (skis, felt boots, parkas); stayed below decks by day; plain clothes as "agricultural technicians". CIA estimated 6,000-8,000 Soviet troops on 20 Oct; the real number was above 40,000.
- Guantanamo: dependents evacuated 22 Oct before the broadcast; Marines reinforced by air and sea; families returned from about 7 Dec 1962.
- B-52 airborne alert from 22 Oct; SAC dispersed bombers; DEFCON 3 on 22 Oct and DEFCON 2 on 24 Oct (strategic forces).
- Blue Moon low-level RF-8A flights from Key West from 23 Oct; film developed at Jacksonville and rushed to Washington; ground fire reported against low flights by 27 Oct.
- Khrushchev's letter of 26 Oct took more than eleven hours to translate and deliver.
- Latin American ships offered (Argentina, Venezuela, Dominican Republic). CIA, 25 Oct: at least 14 of 22 Soviet ships bound for Cuba had altered course.
- 27 Oct: Cuba's leader writes that an attack looks imminent; a U-2 on an Arctic sampling flight strays over Chukotka (Soviet MiGs scramble, US F-102s guide it home, it glides to a landing at Kotzebue); another U-2 is shot down over Cuba.
- Cuba's five points (28 Oct); U Thant in Havana 30-31 Oct, Cuba refuses inspection; 2 Nov President announces dismantling; 20 Nov IL-28 withdrawal agreed; hotline (a teleprinter, not a phone) signed 20 Jun 1963, live 30 Aug 1963.
- NOT verified in this session: the exact place of submarine B-59 (the tag says ATLANTIC) and the "four submarines, each with a nuclear torpedo" claim, which rests on earlier research.

## Log
- 2026-12-21 09:36 user asks for the Cuban Missile Crisis in the reference video's style.
- 2026-12-21 10:23 user approves the 15 s preview ("This looks good to go") and supplies the real USSR flag.
- 2026-12-21 11:20 verified backup outbreak-20261221-112009.tar.gz taken, full render started (chunk 5 s, 2 jobs, about 11 fps).
- 2026-12-21 20:56 user asks for v2 changes: zoom-ins when balls talk, a real mood-based score instead of ticking, more time and detail in backgrounds, more expressive balls at extreme emotion, and a 5-10 s action highlight before the title and cold open.
- 2026-12-21 21:31 user approves the v2 samples ("ok build it"); v1 film kept in out/v1-archive.

## v2 changes (21 Dec 2026)
- Camera: `S.cam {x,y,z}` in web/timeline-cuba.js (sets zoom to about 1.24-1.32 on the speaker, +0.12 on extreme faces; duels about 1.3 on the speaker and about 1.12 during rolls; map beats blend lon/lat/zoom toward the speaking mark). Bubbles are drawn unscaled, only their anchors follow the camera.
- Establishing lead (`EST` in src/film-cuba.mjs: set 1.6 s, map 0.9 s, duel 2.0 s) before the action in each beat; hence the longer film.
- Opening reel: 9 s beat `reel` (7 shots taken from the film itself, flash and shake on each cut, riser), title "NINETY MILES" slams at 6.25 s over live footage, then the cold open. Act 1 no longer carries the title.
- Emotes: web/emote.js wraps CB.drawBall; flat ink-outlined effects keyed to the 27-name face list (rage, shock, dread, cry, dead, laugh, insane, disgusted, happy). Seven speech faces upgraded (text unchanged).
- Backgrounds: DEC/LIGHT blocks in web/film-cuba2.js (dust, beams, lamps, fan, rain, steam, TV flicker, far ships and gulls) plus a new OAS hall (windows, curtains, seals, lamps).
- Score: src/music-cuba.mjs (strings, cello, muted trumpet, brass, piano, vibes, pluck, choir, timpani, snare, drones). D minor, major for relief and finale, motif A-D-F-E. Moods follow beat type, theme and tension. Music bus is reverbed and ducked under voices (40 ms attack, 380 ms release). Master volume +4 dB, limiter 0.80. Verified by numbers only (LUFS, peak, spectrum); not listened to.
