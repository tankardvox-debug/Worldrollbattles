# PATIENT ZERO: a 3-part zombie outbreak film (working title)

One continuous story, simulated once with real d20 duels (seed 80, cfg index 1). Parts 1 and 2 end on "TO BE CONTINUED" plus a teaser.

| Part | Title | Covers | Ends on |
|---|---|---|---|
| 1 | The First Bite | origin, world council, airport duels, the spread (days 1-13) | Luxembourg radio cliffhanger: 88 infected / 105 held |
| 2 | The Long Winter | lowest point, bunker ("one of us is bitten"), the cure idea, start of the cure relay | the cure's ship in trouble |
| 3 | The Last Tin | ice road, last stand at the Antarctic hut (the UK, owner of the tin, sacrifices), payoff, final map, comment question, THE END | THE END + subscribe |

## Frozen story (do not change)
* `src/zombie-sim.mjs` `simulate(world, 80, {cfg: CFGS[1], days: 13, ...})`. Parts 2 and 3 replay the same first 13 days. Changing `CFGS` or the sim means re-choosing the seed.
* Part 1 ends with LUX 6+2=8 vs FRA 16 -> INFECTED. It is hidden in Part 1 and revealed first thing in Part 2.
* End-of-Part-1 numbers are in `docs/zombie-part1-state.json` (88 infected / 105 held, 867.8 s).

## Rules (all parts)
* Every clash is an honest d20 duel in flag colours. Equal totals: both re-roll. Higher total wins; natural 20 wins, natural 1 loses. A big battle must not always end on a 20. No third-country proxy loss.
* 195 UN countries. Balls have eyes only (no mouths, hands, pupils or blush). Zombie look: flat green wash, pale sleepy eyes, stitched scar.
* No on-screen element may overlap another (montage marks go through `layoutMarks()` in `src/part1.mjs`; displaced marks get a leader line).
* Captions never spoil upcoming outcomes. Every line is unique within a film. Use GBP signs for money.
* 16:9 1920x1080 30 fps. Encoder: x264 medium crf 18, BT.709 tv range. Long form is delivered as the joined film, or two linked halves (`--halves`) if it exceeds 500 MiB.

## Files
`src/zombie-sim.mjs` (dice), `src/zombie-story.mjs`, `src/part1.mjs` (Part 1 script, montage engine, mark layout), `src/film-zombie.mjs` (`buildZombieFilm`), `src/audio-zombie.mjs`, `src/music-zombie.mjs`, `web/timeline-zombie.js`, `web/film-zombie.js`, `web/film-zombie2.js` (sets, cards, 9:16 `SC.drawShort`), `web/zombie.html`, `render-zombie.mjs`.

## Render
`node render-zombie.mjs --part 1 [--preview | --still t1,t2 | --jobs 2 --halves --resume]`. Full Part 1: ~70 min on 2 cores, resumable in 30 s chunks (`out/zombie-p1/c*.mp4`; delete a chunk to force its re-render).

## Status
* Part 1: delivered 23 Dec 2026, 14.5 min, two halves (413.8 s + 454.0 s), about -17.9 LUFS, true peak -1.6 dBFS.
* Part 1 shorts: 11 shorts, 9:16 1080x1920, 61 to 97 s each, made 24 Dec 2026 (plan in `docs/shorts-plan-zombie-p1.json`, built with `tools/plan-shorts-zombie.mjs` and `render-short-zombie.mjs`). Meant to be posted together, in order.
* Still to do: Parts 2 and 3 (each needs its 15 s preview approved first).

## Shorts
`node tools/plan-shorts-zombie.mjs --n 11 --min 60 --max 115 --json docs/shorts-plan-zombie-p1.json` plans the cuts at beat boundaries. `node render-short-zombie.mjs [--still t1,t2 | --plan | --only 1,2 --jobs 2 --mib 28.5 --resume]` renders them to `out/zombie-p1/shorts/`. The portrait composer is `SC.drawShort` in `web/film-zombie2.js` (picture zone y 410 to 1700, caption band below, actor-following crops, result list in a panel under map beats); `FilmTimeline.portrait` in `web/timeline-zombie.js` brings the duel sides closer. Never `pkill` chrome while a render runs.
