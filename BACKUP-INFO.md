# World Roll Battles: project backup

Backup of the project as of **11 Dec 2026, v11.3** (World Roll Battles LIVE: "Chat Picks, d20 Decides", Last Flag Standing, plus the countryball video tooling it grew out of). Pushed 15 Dec 2026.

## What is in here
* `live/` the live game: engine, formats, stage, host page, bridge, audio, stream scripts, Windows scripts, content, tests, tools.
* `web/`, `src/`, `render-film.mjs`, `scripts/`, `data/`, `refs/`, `vendor/`, `events.json`, `index.html` the countryball world-map video project and the shared drawing code (`web/balls.js`).
* `docs/` handoff notes, art rules, `CHARACTER-DESIGNS.md` and `docs/character-refs/` (the community-style reference pictures and the owner's design notes).
* `CHANGELOG.md` the v11 / v11.1 / v11.2 / v11.3 record. `README-LIVE.md` how to run the live game.

## Not in here (on purpose)
* Rendered videos and audio (`*.mp4`, `*.wav`, `*.m4a`), `out/`, `frames/`, `live/out/` (contact sheets, test logs), `live/state/` (the ledger, champions and queued thank-yous of the real show), `node_modules/`.
* `vendor/flag-icons/` (the third-party flag library, https://github.com/lipis/flag-icons, a clone with its own git history; only the `build-data` npm script uses it, to rebuild `data/` and `web/flags/`, which are already built and included here). Clone it again into `vendor/` if you want to rebuild them.
* **Secrets.** The stream key and the YouTube sign-in values live only in `~/.config/wrb-live/*.env` on the stream machine. Nothing like that is in this repo; do not add it (the repo is public).

## Restore and check
```
git clone https://github.com/tankardvox-debug/Worldrollbattles
cd Worldrollbattles
node live/test/run.mjs          # 537 checks, ALL PASSED on the v11.3 build (Node 22)
```
`README-LIVE.md` section 1 says how to run the live page. `live/stream/*` is byte-identical to v10; the stream box keeps its own `supervisor.mjs` / `ffargs.mjs` with the freeze detector and `--preset`, so do not copy these over it.

## State at this backup
* v11.3 fixes the flicker every 10 seconds (Grok's patch, plus `HostFader` for host balls that change in the middle of a beat). Details in `CHANGELOG.md`.
* Tests run in the builder's Linux sandbox only: unit suite 537 / 537, `boundary-probe` 0 jumps on 6 seeds, `rt-test --mode flicker` 0 jumps, realtime / full / spec / tap / bridge / pace pass. Blink (item 1) is still partly met. **Nothing has been run on the real Windows machine or on YouTube.**

## Update 21 Dec 2026: The Cuban Missile Crisis
Film (12.0 min, 99 scenes, seed 1968) and 10 shorts, built the same way as the Cod Wars: `src/film-cuba.mjs` (beats), `web/timeline-cuba.js` + `web/film-cuba.js` + `web/film-cuba2.js` + `web/vehicles.js` (picture, plus the 9:16 composer `SC.drawShort`), `src/cuba-sim.mjs` (the dice), `src/audio-cuba.mjs` (score, voices, effects, final level lift), `render-cuba.mjs`, `render-short-cuba.mjs`, `tools/plan-shorts-cuba.mjs`, `docs/shorts-plan-cuba.json` and `docs/CUBA-PREMISE.md` (decisions, dice, sources, honest limits). `docs/shorts-plan.json` is still the Cod Wars plan.

## Update 23 Dec 2026: PATIENT ZERO, Part 1
Zombie outbreak film, part 1 of 3 (14.5 min). Code: `src/zombie-sim.mjs`, `zombie-story.mjs`, `part1.mjs`, `film-zombie.mjs`, `audio-zombie.mjs`, `music-zombie.mjs`, `web/timeline-zombie.js`, `film-zombie.js`, `film-zombie2.js`, `zombie.html`, `render-zombie.mjs`. The frozen story (seed 80, cfg 1) and the plan for Parts 2 and 3 are in `docs/ZOMBIE-PREMISE.md`; the end-of-Part-1 state is `docs/zombie-part1-state.json`. Rendered video is not in the repo.

## Update 24 Dec 2026: PATIENT ZERO, Part 1 shorts
11 vertical shorts (1080x1920, 61 to 97 s). Code: `render-short-zombie.mjs`, `tools/plan-shorts-zombie.mjs`, `tools/probe-shorts.mjs`, the cut plan `docs/shorts-plan-zombie-p1.json`, and the portrait composer (`SC.drawShort` in `web/film-zombie2.js`, portrait duel layout in `web/timeline-zombie.js`). Title ideas and chapter lists are in `docs/UPLOAD-NOTES-patient-zero-part1.md`. Rendered video is not in the repo.
