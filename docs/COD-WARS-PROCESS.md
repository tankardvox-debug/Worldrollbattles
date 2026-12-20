# THE COD WARS: process log (rebuild, started 20 Dec 2026)

**Why this file exists.** The first Cod Wars film (built 3 to 4 Dec 2026, preview and full film approved, shorts made) was lost on 5 Dec when the container reset wiped the project source. That code was never in a backup. It is in none of the 24 checkpoint zips or the 5 snapshots (searched 20 Dec). This file, `docs/COD-WARS-OUTLINE.md`, and the reference pictures in `docs/cod-wars-refs/` are the written record, so the rebuild can never be lost the same way. Every step below is backed up (see "Backup routine").

## What survives from the first build
* `refs/the-cod-wars_preview15s.mp4` (also in the backup `reference/` folder): the approved 15 s preview, 1920x1080, 30 fps. A playable (yuv420p) copy is in `docs/cod-wars-refs/`; the original is yuv444p, which phones do not play.
* `docs/cod-wars-refs/ships-mock2.png`, `ships-v2-1.png`, `ships-v2-2.png`: the ship mock-ups the owner chose from on 3 Dec.
* `docs/cod-wars-refs/preview-contact-sheet.jpg`: one frame every 1.5 s of the preview (what the rebuild must match).
* The owner's design decisions (memory, 3 Dec): each ship carries its country's ball seated inside the hull so the deck edge covers part of the ball; the ball speaks; no eyes or faces on ships; in multi-ship scenes only a lead ship carries a ball and it talks for the other ships.
* The premise was a Claude Docs doc "THE COD WARS: premise" (approved 3 Dec "Go, subject to a secondary check of the history and background to confirm the accuracy"). Its link was not saved. If the owner sends it, it wins over the outline.

## What the preview shows (the rebuild matches this)
* **HUD (top):** box "ACT n / NAME", YEAR, box "FISHING LINE  12 NM / 22 KM" (50 NM / 93 KM in 1972, 200 NM / 370 KM in 1977), and from the later acts a red box "TRAWL WIRES CUT  48".
* **Sea scenes:** dusk sky, grey-blue sea, black headland and a fish in the sky; one ship per side with the country's ball seated in it; name plates "ÆGIR · ICELAND" (with a gold UNDERDOG tag), "HMS PALLISER · UNITED KINGDOM", "PETER SCOTT · UNITED KINGDOM", "TRAWLER"; a net cutter on a line behind Ægir in 1972; a d20 under each ship in the side's flag colours.
* **Duel line under each d20:** roll plus named bonuses, e.g. `8 +2 HOME WATERS = 10` against `16 +3 ESCORT = 19`, `19 +2 HOME WATERS = 21` against `12 = 12`. Caption bar: "Iceland 19 + 2 = 21. United Kingdom 12 = 12. Iceland wins." The underdog tag follows size, not side.
* **Title:** "THE COD WARS" shown over a live scene, never a plain black card.
* **Map scenes:** dark navy world map, flags on land, balls in a right-hand panel with speech bubbles (1952 to 1953: Portugal "Salted cod? Say no more. We have recipes for every...", Italy, Soviet Union, Iceland); end map (Act 5, 1977, "THE LINE EVERYWHERE") with a bright 200-mile ring round every coast and bubbles ("We have islands, so we have a lot of ring.").
* **Captions** are plain statements of what is on screen, no spoilers of the outcome before it happens.
* Known acts: Act 1 "THE LINE", Act 5 "THE LINE EVERYWHERE". Acts 2 to 4 names were not visible; the outline proposes new ones.

## Standing rules for every new film (from the owner, condensed; the full list is in memory)
Polandball style, no mouths, 195 UN countries on maps; honest d20 duels, ties re-roll, never a third country losing by proxy; faces from the expression sheet, never the banned ones (spiral, one-big-one-tiny, panicking, guten tag, Asian eyes); no spoilers on the title or in captions, no day counter; every line unique and a little funny; check every line that names a roll against the real roll; spell-check names; gender-neutral characters; opening must be snappy with the rules taught by a worked example (see `channel-docs/retention-fix-brief`); each film's music must sound new; bubbles animate smoothly with short tails; nothing may overlap. **Workflow:** 15 s preview first, owner approves, then the full long-form, then the joined film (or two halves), then the 9:16 shorts (each at least 60 s), all under 30 MiB per file except the joined film; the project zip goes separately.

## Rebuild plan (each step ends with a backup)
1. History check and story outline, sent to the owner (done 20 Dec: `docs/COD-WARS-OUTLINE.md`).
2. Ship and scene art in `web/` (ships with seated balls, net cutter, name plates, HUD boxes), measured against the preview frames with `scripts/refdiff.py`, as done for Pass the Bomb.
3. Cod Wars sim and script in `src/` (acts, duels with HOME WATERS / ESCORT style bonuses, wires-cut counter, banter lines).
4. New voices-and-music pass (a score that sounds unlike every earlier film).
5. New 15 s preview, sent for approval. **No full render before the owner says OK.**
6. Full film, joined film, shorts; project zip sent separately.

## Backup routine (the promise)
After every step above and before every long render:
1. `bash /mnt/user-data/outputs/countryball-backup/backup-project.sh /home/claude/outbreak`
2. a dated checkpoint zip in `/mnt/user-data/outputs/`
3. `git push` of the project to GitHub (`tankardvox-debug/Worldrollbattles`)
4. a line in the log below.

## Log
* 2026-12-20: owner asked for the full Cod Wars film. Found the source gone. Searched all backups (none). Studied the preview, checked the history, wrote the outline and this log. Backups made (see below).
* 2026-12-20, 12:50: backups made: `backup-project.sh` snapshot `outbreak-20261220-125015.tar.gz`, checkpoint zip `countryball-project_2026-12-20_checkpoint-28.zip`, GitHub commit `a5f53ce` (docs + reference pictures).
* 2026-12-20, 13:00: scoped the reuse. The Pass the Bomb renderer is small (web/film-bomb.js 134 lines, timeline-bomb.js 233, ui-bomb.js 76, balls.js 349, map.js 98; src/film-bomb.mjs 161, bomb-sim.mjs 54), so the Cod Wars build is new `web/film-cod.js`, `web/ships.js`, `web/timeline-cod.js`, `web/cod.html` plus `src/cod-sim.mjs`, `src/cod-script.mjs`, `src/cod-lines.mjs`, `src/film-cod.mjs`, `src/audio-cod.mjs`, `src/cli-cod.mjs`, reusing balls.js (balls, dice, bubbles), map.js (map scenes), voices.mjs, synth.mjs and render-film.mjs. Ship look comes from `docs/cod-wars-refs/ships-v2-2.png` (Þór vs HMS Russell with trawlers Hackness and Kingston Emerald: stripes in the flag colours, ball seated in the hull, group scene = one lead ship talks).
* 2026-12-20, 13:25: found the approved premise doc (Claude Docs, slug cbb68314-7ffd-4190-8435-2c97c0b76865), copied to `docs/COD-WARS-PREMISE.md`. It supersedes `docs/COD-WARS-OUTLINE.md` (ignore its 20 minute default and act names). Built the whole film from it: `web/ships.js`, `web/film-cod.js`, `web/timeline-cod.js`, `web/cod.html`, `src/cod-script.mjs`, `src/cod-sim.mjs` (seed 1333489, all 18 clashes match the record), `src/film-cod.mjs` (694 s, 55 beats), `src/audio-cod.mjs` (new score), `render-cod.mjs`, `tools/cod-still.mjs`. Rendered `out/cod1333489/preview.mp4` (15 s, real cuts). **Full film NOT rendered; waiting for the owner's OK.** Render: `node render-cod.mjs` (add `--halves` for two files).
* 2026-12-20, 13:50: owner approved the 15 s preview ("Make the full thing") with one change: every line is drawn by balls with pencils. Added `SC.pencilLine` / `SC.pencilBall` in `web/film-cod.js` (smoothed offset outline of the coast, wobbly coloured-pencil line with a glow, drawn progressively; the ball trails the tip outside the line and holds the pencil). Used for the cold-open ring, every act card (new ring drawn, older ring kept faint), map scenes where the line moves out, and the 1977/1982 world waves (every coastal country gets its own small pencil ball; landlocked countries get no ring; very small countries get the line without a visible ball). Pencil scribble sound added in `src/audio-cod.mjs`. Cold-open trawler now enters after the ring is drawn and crosses it. Full render started: `node render-cod.mjs --jobs 2 --resume` (about 30 min).
* 2026-12-20, 14:10: full film rendered: `out/cod1333489/The-Cod-Wars.mp4`, 694.3 s (11.6 min), 1920x1080 30 fps, 326 MiB, one joined file (copy in /mnt/user-data/outputs/The-Cod-Wars_full.mp4). Seed 1333489. Rebuild any time with `node render-cod.mjs --jobs 2` (about 30 min on 2 cores, resumable with `--resume`).
* 2026-12-20, 14:11: shorts. Plan from `node tools/plan-shorts.mjs --json docs/shorts-plan.json` (10 shorts, 61 to 82 s, cut at beat boundaries; short 7 borrows 1.2 s from the next beat to clear a minute). Render with `node render-short.mjs --jobs 2` (9:16, 1080x1920, scene crop plus big HUD rows, big captions and big speech bubbles via `SC.drawShort` in `web/film-cod.js`; each file kept under 28.5 MiB). The 20 s SUBSCRIBE screen is not part of any short.
