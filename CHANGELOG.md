# World Roll Battles LIVE: v12 CHANGELOG (22 Dec 2026, on top of v11.3), then v11.3 (built from v10; v11.1 on 10 Dec 2026 replaced the first v11 zips; v11.2 on 11 Dec 2026 makes the USA sunglasses turn with the gaze; v11.3 on 11 Dec 2026 fixes the flicker every 10 seconds)

Built from the v10 tree. A full copy of v10 was taken **before any v11 work** (`world-roll-battles-live-v10-BACKUP.zip`).
Status key: **DONE** = built and covered by a test in `node live/test/run.mjs`; **PARTLY** = built, but something the request asks for is not met or could not be checked here; **NOT FOUND** = the source material was not available to me.

**Honesty first.** Everything below was run in the builder's Linux sandbox (headless Chromium, software-rendered canvas, a fake crowd). **Nothing was run on the real Windows machine or on YouTube.** The numbers for item 1 in particular must be re-measured on the stream machine.

## v12 (22 Dec 2026): GROWTH + WINDOWS FIX BRIEF

Source: `WORLD ROLL BATTLES LIVE v12 — GROWTH + WINDOWS FIX BRIEF (22 Dec 2026)`. Built on the v11.3 live code. A copy of the tree before any v12 work is kept in the backup folder as `pre-v12_outbreak-20261221-230828.tar.gz` (it is not rotated away), and a snapshot after the work (`backup-project.sh`) is listed in the hand-off message.

**Honesty first.** Everything here ran in the builder's Linux sandbox (headless Chromium, Xvfb, software rendering, a pretend crowd, ffmpeg with test pictures). **Nothing ran on a real Windows PC, on a phone, or on YouTube.** The sound was never listened to (it cannot be); only its path and level are measured. The visuals were checked through stills and numbers (text size audit, mirror comparison), not by watching a stream. The brief's "3 hours" per run was not reproduced: a 32-country run is about 48 minutes at a quiet chat.

Status key as before. **DONE** = built and covered by a test or a measured run; **PARTLY** = built, with a limit named.

| # | Brief item | Status | What was done, and what is not proven |
|---|---|---|---|
| 1 | 9:16 layout, 1080x1920, `host.html?layout=vertical`: top bar hook + countdown / crown holder, arena in the middle, Top 5 and King below | **DONE** | `LS.drawVertical` (21 screens in `live/tools/screens-vertical.mjs`: 0 texts under 22 px in the 1080x1920 frame). The countdown is in the top bar during EVERY open vote (lobby, tease, ballots, the band's close timer). Not seen on a phone. |
| 1 | Both 16:9 and 9:16 pushable: `--layout vertical`, `--sink-vertical` / second key; 16:9 standalone | **DONE** | `--layout wide|vertical|dual`; the second key is `YT_STREAM_KEY_VERTICAL` in `%APPDATA%\wrb-live\stream.env` (`SET-VERTICAL-KEY.bat`), outside the project, masked in logs. One ffmpeg, one sound input, two outputs (checked with a real ffmpeg: 1920x1080 and 720x1280, each with sound). The same address twice is refused. `START-STREAM.bat` is unchanged (apart from one reminder line it prints) and still the 16:9 show on its own. The whole dual stream also ran through the real supervisor on Linux (`live/tools/dual-e2e.mjs`: Xvfb and two files in place of the screen and YouTube; two Chromes, 0 restarts). |
| 2 | Chat parser: `!BOSST`, `! Boots`, `!voat`, `!bost`, britain, United Arab Emirates, turkiye, spaaain | **DONE** | **Finding:** britain, United Arab Emirates and turkiye already matched in v11.3; the real gaps were command typos, spacing, glued commands, filler words and stretched spellings. 43 must-read messages and 64 must-NOT-vote chat lines in the unit tests, plus the Niger/Nigeria/slur guards. **Limit:** no real chat log was available in the sandbox, so the "must not vote" corpus is written by me. |
| 2 | A boost for a country not in the fight is not dropped: viewer called out, vote queued into the Top 5 | **DONE** | It was already counted in v11.3; v12 adds the viewer's name on screen and in the feed line ("@Di: Brazil isn't in this fight, boost counted for the next pair"), and a closed-window line ("boosts open during a fight"). Stop words and the anti-spam guard are kept. |
| 3 | Tighter loop: 8 to 10 minute rounds, a fresh bracket every 20 to 30 minutes | **PARTLY** | `mini` preset (default in live mode): 16 countries, **18.8 minutes a run, Round of 16 9.6 minutes** (quiet chat, no pauses). That is just under the 20 to 30 minute window; a busy chat and the thank-yous stretch it toward 20. A longer loop is one preset line (`presets.mini` in `formats/last-flag-standing.js`). `?preset=classic` is the old 48 minute show. The vote and boost floors (14 s boost, 60 s opening vote) are kept. |
| 3 | Viewer-name call-outs on vote, boost and predict; a persistent King of the Stream beside the Top 5 | **DONE** | `engine/crown.js` (points, saved crown, 12 hour rule, hashed ids, call-out limiter). Right-call points wait until the result is on screen (no spoilers; tested). |
| 3 | The hook "Type your country to play" and the title "Your Country vs The World 🔴 Type Your Country" | **DONE** | The hook is the top line of the 9:16 view with a rotating sub-line; the title is in `README-WINDOWS.md`. |
| 4 | Remove `-thread_queue_size` from `ffmpegArgsWin()` (ffmpeg 9.1 exit -22) | **DONE** | Gone from gdigrab, ddagrab and the sound input. `legacyQueue` / `--legacy-queue` puts it back for an old ffmpeg; the Linux `ffmpegArgs` and the Linux x11 test path keep it. Not run against ffmpeg 9.1 itself (the sandbox ffmpeg is older); the exit -22 is the first PC test's report. |
| 5 | Dual monitor: gdigrab `-i desktop` is all monitors | **DONE** | `-offset_x -offset_y -video_size` before `-i desktop`, from `--monitor-size`, `--offset-x/-y` (negative allowed), `--v-offset-x`, or `WRB_*` in `stream.env`. Command lines are unit-tested; the real grab is untested. |
| 6 | Taskbar over kiosk Chrome | **DONE (untested on Windows)** | `--hide-taskbar` / `WRB_HIDE_TASKBAR=1` (auto-hide through the shell's own API, old setting saved to a file and restored on exit), `RESTORE-TASKBAR.bat`, the OBS / window-capture note and a reminder in the README, `CHECK-THIS-PC.bat` and `START-STREAM.bat`. |
| 7 | UX docs: restart File Explorer after a winget install; YouTube Auto-stop | **DONE** | `README-WINDOWS.md`, `CHECK-THIS-PC.bat` (prints all three tips every time), tested for the words being there. |

**Not done, on purpose.** `live/stream/supervisor.mjs` (the Linux stream) has no vertical layout: the brief is about the Windows PC and that file's hash guard is untouched. The browser-side crown is saved every 60 s and when the crown changes hands, so a crash can lose up to a minute of points. Startup `Non-monotonic DTS` audio warnings (about 80 to 110 packets, the first 2 seconds) also show in the plain 16:9 stream: they are not new.

**Every file touched** (against the tree of 21 Dec 23:08):

*New:* `live/engine/crown.js`, `live/host/follow.js`, `live/tools/screens-vertical.mjs`, `live/tools/dual-e2e.mjs`, `live/windows/SET-VERTICAL-KEY.bat`, `live/windows/START-STREAM-VERTICAL.bat`, `live/windows/START-STREAM-DUAL.bat`, `live/windows/RESTORE-TASKBAR.bat`, `live/test/v12-stream-md5.txt`.

*Changed:* `live/bridge/server.mjs` (`/mirror`, `/state/king`, `/health.mirror`), `live/engine/chat.js`, `live/engine/engage.js`, `live/engine/match.js`, `live/formats/last-flag-standing.js` (`presets`), `live/host/host.html`, `live/host/host.js`, `live/stage/live-stage.js`, `live/stage/view.js`, `live/stream/args.mjs`, `live/stream/ffargs.mjs`, `live/stream/supervisor-win.mjs`, `live/stream/winenv.mjs`, `live/test/run.mjs`, `live/tools/rt-test.mjs` (`--mode dual`), `live/tools/screens.mjs`, `live/windows/CHECK-THIS-PC.bat`, `live/windows/README-WINDOWS.md`, `live/windows/START-STREAM.bat` (one reminder line only), `live/README.md`, `docs/LIVE-FRAMEWORK.md`, `CHANGELOG.md`.

*Unchanged on purpose:* `live/stream/supervisor.mjs`, `live/stream/sync-measure.mjs`, `live/stream/xdisplay.mjs` (still byte-identical to v10), the audio, the dice rules and the no-spoilers guarantees, every existing `/health` field, the PCM TCP tap.

**The v10 file guard.** The old test "live/stream/* is byte-identical to v10" could not stay as it was, because the brief changes four stream files. It is now two tests: the three untouched stream files must still be v10 byte for byte (`v10-stream-md5.txt`, unchanged), and the four changed files must be exactly the reviewed v12 versions (`v12-stream-md5.txt`), so a later unreviewed edit still fails.

**Tests and checks run:** `node live/test/run.mjs` (all pass), `node live/tools/screens-vertical.mjs` (21 screens, 0 small texts, 0 mirror differences), `node live/tools/screens.mjs` (16:9, 0 small texts), `node live/tools/rt-test.mjs --mode dual` (show page + follower page against the real bridge, 0 errors, call-outs and the crown on the follower), `node live/tools/dual-e2e.mjs` (supervisor, two Chromes, one ffmpeg, two files), real ffmpeg two-output test inside `run.mjs`.

## v11.3 (11 Dec 2026): the flicker every 10 seconds

**The bug (the owner's, and Grok's diagnosis in `CLAUDE-FIX-REQUEST-11dec-flicker.md`).** A vote or ballot is shown over several beats (lobby 12 s, next-fight votes 9.8 s / 11.3 s / 9.75 s, ballots about 5 s). At every beat boundary `stage/view.js` rebuilt the panel alpha from 0, the host balls' alpha from 0 and faded the caption out and in again, so the whole vote panel and both leading balls vanished and came back whenever viewers voted.

**What was done (all four requests):**

1. **Grok's patch applied** (`eaca3a33-v11-flicker-fix.patch`, two files, applied cleanly with `patch -p1`). `formats/last-flag-standing.js`: both vote beat pushes carry `more` (does the same vote go on in the next beat). `stage/view.js`: `S.contIn`, `S.contOut`, `S.prevHosts`, `hostBlock(..., keep)`: panel and caption stay at alpha 1 across a boundary inside one vote or ballot, and host balls that were already on screen are drawn at alpha 1. **One change of mine:** `contIn` also needs the same vote phase as the beat before (`prevPhase`), so a lobby vote followed by a next-fight vote is never treated as one panel (it never happens in a real run, and a test says so).
2. **Every other beat checked.** My probe walks every boundary between two beats that show the same kind of panel, in six seeds, with votes changing the leaders after every beat. The panels that follow themselves are the lobby vote, the next-fight vote, the ballots and the fight panel; the probe finds 0 jumps in all of them. Standings, rules, matchup and the rest are never the same kind twice in a row. The lobby's rotating how-to cards (a different card every 12 s beat) **still fade out and in on purpose** because different content follows; the panel, caption and host balls around them stay.
3. **Cross-fade of the host balls (Grok's optional item), done as `HostFader`.** While testing I found a second flicker that is **not in Grok's report**: viewers' votes change the two leading countries in the **middle** of a beat, and the host balls then jumped between their two slots (the preview slot and the bottom row). A ball that moves, goes or arrives now cross-fades over 0.45 s: the old ball fades out where it stood, the new one fades in where it goes, so two balls never slide through each other. `HostFader` is a small stateful class at the end of `stage/view.js`; `host/host.js` runs every state through it just before it draws (`hostFader.apply(run.view.stateAt(...), now)`). `stateAt` itself stays a pure function.
4. **Tests added.** `tools/boundary-probe.mjs` (no browser; Grok's `tools-11dec/boundary-probe.mjs` was not in the files I received, so I wrote my own: for every pair of consecutive beats with the same panel kind it compares panel, caption and host-ball alpha at the end of one and the start of the next, limit 0.3, at 30 fps through a `HostFader`); `rt-test.mjs --mode flicker` (the real host page in headless Chromium, 200 s of fake votes at speed 2, hooks `LS.draw` and checks every frame pair); and a new section in `test/run.mjs` (probe over four seeds plus a silent chat; `more` / `contIn` / `contOut` on every vote and ballot beat; six `HostFader` unit tests; 150 frames of one vote beat with the leaders changing four times: 0 pops with the fader, 6 without it; source checks; `live/stream/*` byte-identical to v10 through the new file `test/v10-stream-md5.txt`).

**Before and after, same tests, same box:**

| Test | v11.2 code (before) | v11.3 code (after) |
|---|---|---|
| `boundary-probe` (3 seeds) | **FAIL**: 823 jumps, about 98 same-panel boundaries per run (panel, caption and host balls) | **PASS**: 0 jumps on 6 seeds (31, 7, 1234, 99, 2026, 5150), 98 to 99 same-panel boundaries per seed, worst difference 0.00 |
| `rt-test --mode flicker` (real page) | **FAIL**: panel alpha 1.00 to 0.05 / 0.00 at beat starts, host balls gone, 11 groups of jumps | **PASS**: 21 vote or ballot boundaries crossed in 200 s, 5,702 frame pairs judged, 5 boundaries where the host balls changed, 0 jumps |

Grok's numbers (about 98 same-panel boundaries per run) match what the probe finds on the old code.

**Not changed:** `live/stream/*` (seven files, byte-identical to v10, checked by the unit suite), `host.js` `tickClock()`, the pause fixes in `supervisor.mjs` / `ffargs.mjs`, `--preset`. The overlay zip still leaves out `live/stream/*`. Audio is untouched, so `audio-render --check` was not re-run.

**Honest limits.** All of this was run in the builder's Linux sandbox (headless Chromium, software rendering, a fake crowd). **Nothing was run on the real Windows machine or on YouTube.** The test proves that the stage's own alpha and position values no longer jump; it cannot prove what the encoded YouTube picture looks like. If you still see a flicker, run `node live/tools/rt-test.mjs --mode flicker` and `node live/tools/boundary-probe.mjs` on the stream machine first: they name the beat pair and what jumped. Item 1 (blink) is still **PARTLY** and unchanged: the same 180 s blink test gave 71 draws and 19 gaps over the owner's limits on the old code and 65 to 72 draws and 19 to 27 gaps on the new code on today's box (v11.1 measured 34 and 8 on the box earlier), so v11.3 adds no measurable cost and the sandbox is simply noisier today.

## Where the 26 items stand

| # | Item | Status |
|---|---|---|
| 1 | Performance / blink | **PARTLY** (first-zoom spikes gone, strict 40 ms / 80 ms limits not met in this sandbox) |
| 2 | Self-asking vote lines | DONE |
| 3 | Spoiler hold | DONE |
| 4 | Spam and feed limits | DONE |
| 5 | `{ex1..3}` example slots and content check | DONE |
| 6 | Dice shake cues removed | DONE |
| 7 | Seed label removed | DONE |
| 8 | whyNot states | DONE |
| 9 | Commentary variety | DONE (the "60 lines" per bank is partly met through combos, see below) |
| 10 | Multi-country votes | DONE |
| 11 | `chaosDue` in upNext | DONE |
| 12 | Single countdown | DONE (read as: one clock bar in the panel, see below) |
| 13 | Sweat drop after the eyes | DONE |
| 14 | POOL panel | DONE |
| 15 | Forced-pair NEXT FIGHT card | DONE |
| 16 | `poolOpen` / `poolLimited` | DONE |
| 17 | `vote.nextgame` lines | DONE |
| 18 | Next-game vote at the winner beat | DONE |
| 19 | Ally rolls its own d20 | DONE |
| 20 | Six new mutators | DONE |
| 21 | Six acts with escalating music | DONE |
| 22 | `support.like` / `sub` / `share` and icon | DONE |
| 23 | Owner/mod lines deleted, content check | DONE (retired by flag, not deleted, see rule below) |
| 24 | Pair talk: ties `exchanges`, pre/post, fallbacks | DONE (quality is uneven in the last two batches, see notes) |
| 25 | Unmistakable replay | DONE |
| 26 | Character designs re-incorporated | **DONE in v11.1** after the owner's feedback at 22:50 (his four pictures and words are now in the project); the first-pass wording of his earlier messages is still not found, see item 26 |

Checks that exist now: `node live/test/run.mjs` **500 checks, 0 failed** (v10 had about 295; every v10 check still runs). Also run: `rt-test --mode realtime | full | spec | tap | bridge`, `pace-test`, `screens` (text audit: no text under the phone limit) and `audio-render --check`. See the results block at the end.

## The rules, and how they were kept

* **R1 Backup first.** `world-roll-battles-live-v10-BACKUP.zip` was made before the first edit. v10 copies of the engine files that changed most (`ties.json`, `shared.banter.json`, the banter file, `balls.js`) are also kept in the notes folder of the builder's tree.
* **Never delete banter lines or assets.** Lines that had to go (item 23, and a few reworded ones) are **retired with a flag** (`when:['retired']`, listed in `live/content/retired-lines.json`) so they never play but are still in the files. Nothing in `web/` or `data/` was deleted.
* **R2 Stream pause handling exactly as v10.** `live/stream/args.mjs, ffargs.mjs, supervisor.mjs, supervisor-win.mjs, sync-measure.mjs, winenv.mjs, xdisplay.mjs` are **byte-identical to v10** (md5 checked). `host/host.js` **did change** (items 1, 3, 12, 21, 26), but `tickClock()` (the freeze cap: `if (cfg.freeze && dt > 5) { dt = 0.1; ... }`) is character-for-character as in v10. **Caveat:** my v10 tree does not contain the freeze-detector patches that exist only on the stream box (`checkFreeze`, `--freeze-grace`, `--preset`). So I could not touch them and did not recreate them. **Do not copy my `supervisor.mjs` / `ffargs.mjs` over the box's.** The overlay zip leaves out `live/stream/*` for that reason. `bridge/server.mjs` changed additively (item 1: `/heartbeat` passes through the slow-frame list), so `/health` carries it with no supervisor change.
* **R3** All first-list fixes and all v10 tests kept; tests added for every item.
* **R4** British spelling, no em-dashes, countryballs have **no mouths, only eyes**. One conflict with item 26 (Nepal's teeth), see item 26.

## Item by item

**1. Performance / blink (PARTLY).** Files: `stage/live-stage.js`, `host/host.js`, `bridge/server.mjs`, `tools/rt-test.mjs`, `tools/frame-probe.mjs` (new), `tools/screens.mjs`, `tools/montage.mjs`, `tools/mockup.mjs`, `test/run.mjs`.
* `LS.init` now pre-warms every flag at the four zoom tiers (1, 2, 4, 8) and paints the map layer once per camera tier, before the page reports ready. Cost: about 820 canvases, about 314 MB, 1.1 to 1.35 s at start. `?warm=1,2,4` warms fewer tiers (less memory); `?warm=none` skips it.
* `host.js frame()` records every gap over 80 ms and every `LS.draw` over 40 ms (time, beat type, beat index, panel kind), keeps the last 20, and sends them in `/heartbeat`, so `/health` shows them.
* The viewer pill keeps the last good number for 120 s. Nothing is redrawn from a non-frame timer.
* Measured here with `tools/frame-probe.mjs` against the v10 tree: v10 had a **328 ms draw / 430 ms gap** on the first match-up zoom. v11's worst in 70-second probes is **about 45 to 77 ms draw, 66 to 100 ms gap**. A 3-minute headless run (5,336 frames) still shows **29 draws over 40 ms (worst 57 ms) and 5 gaps over 80 ms (worst 83 ms)**, mostly at lock, match-up start and the tease and standings panels. So the owner's strict limits (no draw over 40 ms, no gap over 80 ms) are **not met in this sandbox**. This sandbox draws canvas in software, so a real GPU machine should do better, but I have not seen that. `rt-test --mode blink` prints the counts; `--strict` makes the owner's limits a hard failure.

**2. Self-asking vote lines (DONE).** `content/last-flag-standing.banter.json`, `formats/last-flag-standing.js`. New banks of lines that ask chat a direct question. Test: they appear on 30 to 70 % of eligible vote beats, never on the last beat of a break, and the same ball is never asked about twice in a window.

**3. Spoiler hold (DONE).** `engine/chat.js`, `engine/engage.js`, `formats/last-flag-standing.js`, `host/host.js`. While a fight is in its build-up, a viewer who types one of the two fighters gets **no reply** that would say whether it is out or through; after the result the loser is "knocked out" and the winner "through", and the hold is released by the next beat. A second test scans every line bank for lines that name or hint the winner before the roll (the tie-reroll bank is excluded because "nobody wins a tie" is not a spoiler).

**4. Spam and feed limits (DONE).** `engine/chat.js`, `engine/engage.js`, `stage/view.js`. At most 3 normal feed lines on screen (was 4); one viewer makes at most one new line per 4 s; a viewer who sends more than 6 messages in 10 s is muted from the feed for 30 s (other viewers are not affected); the same country and kind of line comes at most once per 10 s, with repeats turned into a counter on the line already there.

**5. `{ex1..3}` slots and content check (DONE).** `engine/engage.js`, `formats/last-flag-standing.js`, banter file. The host's example country is spoken from the live roster. Test: every `{ex}` example is pickable and no content string contains a literal country name where a slot belongs (comments stripped before the scan).

**6. Dice shake cues removed (DONE).** `audio/cues.js`, `audio/synth.js`, `stage/view.js`, `tools/audio-render.mjs`. The shake cue is no longer scheduled or drawn; `audio-render --check` passes.

**7. Seed label removed (DONE).** `stage/view.js`, `stage/live-stage.js`. No seed text on screen. Contact sheet: `screens` (every screen) and `montage`.

**8. whyNot states (DONE).** `formats/last-flag-standing.js`, `engine/chat.js`. A vote that cannot count right now says why: `fighting`, `out`, `defender`, `through` (with the round name), or `notdrawn` (a country that never fought is never told it is "out").

**9. Commentary variety (DONE, partly through combos).** `engine/banter.js`, `engine/ledger.js`, banter file, `content/shared.banter.json`. Adaptive block (the ledger clock, `BLOCK_LINES` moved **900 to 1100** so the "no repeat inside a 3-hour stream" test still holds with longer intros), stem key (no more than 3 lines with the same opening, 14 other openings needed), banks grown, jokes for 60 countries (3 lines each for pre, win, lose and bystander, plus data-driven generic jokes for all 195), winner reactions of 15 or more, `report()` prints distinct stems (retired lines excluded). **Note:** a few banks reach 60 lines through tag combinations, not 60 separate strings. No jokes for RUS UKR ISR IRN PRK SAU PAK (sore points); those countries get the data-driven lines only.

**10. Multi-country votes (DONE).** `engine/chat.js`, `engine/match.js`, `engine/engage.js`. One message can name several countries ("and", commas, + and &, flags, codes, two-word names). Repeats count once; a command keeps its word; a sentence with other words, or more than 12 pieces, is not read as a list. One viewer naming four countries backs the first three, once each, and the feed says so.

**11. `chaosDue` in upNext (DONE).** `formats/last-flag-standing.js`. When a fight is followed by a chaos ballot, no next-vote countdown is shown (the test checks 16 runs: no countdown after fights that lead into a chaos ballot, one on every fight that leads into a vote or a break).

**12. Single countdown (DONE).** `stage/live-stage.js`, `stage/view.js`. Never more than one countdown on screen, and none that shows for less than the minimum time (tested on 4 runs, every beat, sampled frames; in vote, lobby and ballot beats it is the clock bar in the panel). I read the request this way; say if you meant something else.

**13. Sweat drop after the eyes (DONE).** `web/balls.js`, `tools/sweat-check.mjs`. The sweat drop is drawn after the eyes, so it never hides under them.

**14. POOL panel (DONE).** `formats/last-flag-standing.js`, `stage/live-stage.js`, `stage/view.js`. Screens `15c`, `15d`, `16d`, `16e`.

**15. Forced-pair NEXT FIGHT card (DONE).** `stage/view.js`, `stage/live-stage.js`, banter file. Screens `15e`, `15f`.

**16. `poolOpen` / `poolLimited` (DONE).** `formats/last-flag-standing.js`, `stage/view.js`, banter file. The rules line for a limited pool never says "every flag" (a test caught that wording).

**17. `vote.nextgame` (DONE).** `formats/last-flag-standing.js`, banter file. Note: the lines say "any flag" about the **next game**, as the request words it.

**18. Next-game vote at the winner beat (DONE).** `engine/chat.js`, `formats/last-flag-standing.js`, `stage/view.js`. Screen `24b-winner-next-game-vote`.

**19. Ally rolls its own d20 (DONE).** `engine/engage.js`, `engine/match.js`, `formats/last-flag-standing.js`, `stage/view.js`, `stage/live-stage.js`, `audio/cues.js`, `audio/synth.js`. Screens `19a` to `19g`. An ALLY tag sits above the ally (lifted above a hat if the ally wears one, item 26). **v11.1 fix:** when the ally stood on the left, its name (RUSSIA in the sheet) was clipped by the panel edge; the name is now kept inside the panel.

**20. Six new mutators (DONE).** `engine/mutators.js`, `engine/duel.js`, `formats/last-flag-standing.js`, `stage/view.js`, `stage/live-stage.js`, `audio/cues.js`. Advantage, roulette, wild crits, home crowd, alphabet, colour. Screens: `node live/tools/screens.mjs --mutator <name>`. Alphabet bands were widened (T to Z became S to Z) so no band is empty.

**21. Six acts with escalating music (DONE).** `formats/last-flag-standing.js`, `stage/view.js`, `host/host.js`, `audio/synth.js`. The old five-acts test was changed to six.

**22. `support.like` / `sub` / `share` and icon (DONE).** `engine/banter.js`, banter files, `formats/last-flag-standing.js`, `stage/view.js`, `stage/live-stage.js`. 12 or more lines per bank, no begging words, 10 minutes apart at least, rotation like, sub, share, only on vote and standings beats, never with `vote.nextgame`.

**23. Owner/mod lines deleted, content check (DONE, by flag).** `content/retired-lines.json` (new), banter files. Per the "never delete" rule the lines are **retired** (flagged, not removed) and a test checks no live line mentions owners or mods.

**24. Pair talk (DONE, uneven quality).** `content/ties.json`, `content/shared.banter.json`, `content/last-flag-standing.banter.json`, `formats/last-flag-standing.js`, `engine/ledger.js` (`Ledger.lru`).
* 116 ties now; **20 big pairs** each have 12 exchanges of 3 to 5 lines, 10 pre-fight lines and 10 post-fight lines (67 to 72 distinct lines per pair; test fails under 40). Eight ties were added (USA|CHN, USA|RUS, USA|MEX, GBR|DEU, CHN|IND, CHN|JPN, GRC|TUR, CHN|RUS) and twelve updated (old single `exchange` kept).
* Exchanges are picked least-recently-used per pair. Pre and post lines play with chance 0.7 and 0.6 (`pairPre`, `pairPost`).
* Fallback rivalry, border and ally talk is 36 lines per type (open, reply, close each 12) using `{me}` and `{foe}`. Notable fights get a 6-step exchange.
* **Be aware:** the first three batches of pair content are written with care; the last two (batches 4 and 5) are lighter and more template-like. Read the ties file before the show and mark what to rewrite. The exchanges in `ties.json` are exempt from the "no literal country name" check because they are about that specific pair.

**25. Unmistakable replay (DONE).** `formats/last-flag-standing.js`, `stage/view.js`, `stage/live-stage.js`, `host/host.js`, `audio/cues.js`, `audio/synth.js`, `engine/format.js` (unchanged logic). Lead-in card, slow-motion roll, blue-grey tint with scan lines, a 18 px frame, a flash on the cut back. Screens `25`, `25a` to `25d`.

**26. Character designs (DONE in v11.1, after the owner's feedback at 22:50 on 10 Dec).** `web/balls.js`, `stage/live-stage.js`, `stage/view.js`, `host/host.js`, `tools/characters.mjs`, `tools/sweat-check.mjs`, `tools/screens.mjs`, `test/run.mjs`, `docs/CHARACTER-DESIGNS.md` (new), `docs/character-refs/` (new, his four pictures).
* **What the owner said:** the balls must look more like their countryball versions (his attached pictures); the last frame on each sheet was wrong; the USA needs bigger sunglasses like his picture and never any eyes; **all** balls must follow the community style; back the designs up. His words are kept verbatim in `docs/CHARACTER-DESIGNS.md`.
* **"The last frame is wrong":** the last picture on each of my contact sheets was a plain ball drawn for comparison (no hat, round Israel, and so on). That was my own comparison picture, not the show. It is **gone**; the sheets now show only the designs, and `community-style.png` puts his pictures next to the build.
* **Community style for every ball (all 195 countries in the live show):** the body is a little wider than tall and flatter underneath (his tick picture), the flag is squashed with it, the sticker and black ring are even all round, and the eyes are the community size (0.47 R wide each, well apart, thin-lined, the resting eye a tall oval) instead of the old 0.68 R eyes that nearly touched. The sweat drop was re-measured against every face and gaze for the new eyes (`tools/sweat-check.mjs`, 504 combinations, no overlap). **The films are unchanged:** they pass no country id, so they keep the old circle; `?style=circle` also gives the old round balls in the live show.
* **USA:** big black sunglasses (each lens 0.84 R wide, wider than the face, arms sticking out past the ring, grey glints) as in his picture, and **no eyes are ever drawn** for any face.
* **USA looks to the side (v11.2, 11 Dec, on the owner's question "does USA look to the side like other balls do?"):** it did not: the other balls' eyes slide toward the gaze, but the glasses stayed fixed. The glasses now turn with the gaze: they slide 0.14 R toward it, the lens on the side being looked at is foreshortened (0.82 wide), the other lens is a touch wider (1.06), the far arm is shorter and the near arm longer; facing front they are as before. `web/balls.js` (USA design), `test/run.mjs` (4 new checks, 518 in all), `tools/characters.mjs` (new `USA-looking.png`: left, front, right, with an ordinary ball beside each).
* **Nepal:** now its two-pennant flag shape (the outline is taken from the flag file, blue border included) with small angry eyes on the upper pennant and the notch between the pennants as an **open mouth with 9 white teeth** (4 upper jaw, 5 lower), as in his picture. `?nepalteeth=0` leaves the teeth out.
* **The rest, re-fitted to the new eyes:** UK (top hat a little bigger than a plain one, grey band, no red, gold monocle on the right eye), Poland (upside down), Slovakia (patch over the left eye drawn as the crest, strap behind the eyes, right eye open), Turkey (fez), Israel (a cube, eyes on its front face), Singapore (a triangle). Hats stand above the ball, so ALLY tags, crowns and speech bubbles are lifted above a UK or Turkey ball and crowns sit on the head of every other ball.
* **Backed up so it cannot be lost again:** `docs/CHARACTER-DESIGNS.md` (his words, the designs as numbers, how to rebuild), `docs/character-refs/` (his four pictures), `countryball-character-designs_BACKUP_2026-12-10.zip` (those plus the current `balls.js`, the first-pass `balls.js` and the v10 one, the sheet tool and the sheets), and the memory notes. A unit test fails if the document or the pictures go missing.
* **Still not found:** the wording of his earlier design messages (the request file said they would be pasted; they never were). The designs follow the project art notes plus his 22:50 message and pictures.
* **Judgement calls you may want to change:** how squashed the body is (`BLOB` in `web/balls.js`: 0.865 of its width high; his picture looks a little flatter, about 0.82); the lens shape and size of the USA sunglasses; the number and size of Nepal's teeth. Each is one number.
* Contact sheets: `live/out/characters/` (`community-style.png`, `characters-overview.png`, one per designed country) and `screens` scenes `30-designs-*`.

## Changed and new files (diff against the v10 backup)

Changed: `live/audio/cues.js`, `live/audio/synth.js`, `live/bridge/server.mjs`, `live/content/last-flag-standing.banter.json`, `live/content/shared.banter.json`, `live/content/ties.json`, `live/engine/banter.js`, `chat.js`, `duel.js`, `engage.js`, `ledger.js`, `match.js`, `mutators.js`, `live/formats/last-flag-standing.js`, `live/host/host.js`, `live/stage/live-stage.js`, `live/stage/view.js`, `live/test/run.mjs`, `live/tools/audio-render.mjs`, `mockup.mjs`, `montage.mjs`, `rt-test.mjs`, `screens.mjs`, `web/balls.js`.
v11.3 changed: `live/stage/view.js`, `live/formats/last-flag-standing.js`, `live/host/host.js`, `live/test/run.mjs`, `live/tools/rt-test.mjs` (new `flicker` mode), `README-LIVE.md` (section 15), `docs/HANDOFF.md`. v11.3 new: `live/tools/boundary-probe.mjs`, `live/test/v10-stream-md5.txt`.
New: `live/content/retired-lines.json`, `live/tools/characters.mjs`, `live/tools/frame-probe.mjs`, `live/tools/sweat-check.mjs`, `docs/HANDOFF.md` (project notes added to the handoff), `docs/CHARACTER-DESIGNS.md` and `docs/character-refs/` (four pictures; v11.1), this `CHANGELOG.md`.
Docs changed: `README-LIVE.md` (new section 14; the checklist seed and the 'visible seed' line updated), `docs/LIVE-FRAMEWORK.md`, `docs/REHEARSAL-RUNBOOK.md`.
Also changed beyond the 26 items: `live/tools/rt-test.mjs` spec mode (see Tests below).
**Unchanged (byte-identical to v10):** all of `live/stream/*`.

## Things to know before the next rehearsal

* Item 1 is the open one. Re-run `node live/tools/rt-test.mjs --mode blink --seconds 180 --strict` **on the stream machine**; if it still blinks, send `/health` (the `host.slow` list names the beat and panel).
* The warm-up costs about 314 MB at start. If the machine is short of memory, start the page with `?warm=1,2,4`.
* Item 26 needs the owner's eyes: look at `live/out/characters/characters-overview.png` and say which designs to change or switch off.
* Item 24: read the lighter pair batches before going live.
* The sweat/blink, replay and ally screens were checked as pictures in the sandbox only.

## Tests run on the final code (builder's Linux sandbox, 10 Dec, v11.1 after the community-style change)

Nothing here was run on real Windows, a real YouTube stream or a real phone. Every result below is from the builder's Linux sandbox.

| Check | Result |
|---|---|
| `node live/test/run.mjs` | **518 checks, 0 failed** (v11 first delivery: 500; v11.1: 514; the new ones cover the community body, the eight designs, USA never drawing eyes, Nepal's nine teeth, hats lifting tags / crowns / bubbles, the host switches, no PLAIN frame on any sheet, the backup files, and the ally name staying inside the panel) |
| `rt-test --mode realtime` (60 s), final code | pass: 29.7 fps, 13 dropped, 0 errors, paint p99 9 ms, worst 54 ms |
| `rt-test --mode full` (two whole runs at speed 25) | pass |
| `rt-test --mode spec` (the 2-minute checklist, three tournaments) | pass: 3 tournaments in 236 s, 0 errors, heap 8 / 8.5 / 7.8 MB |
| `rt-test --mode tap` / `--mode bridge` | pass / pass |
| `pace-test` (120 s, silence path) | pass: the encoder holds 1.0x at 30 fps, 0 repeated, 0 dropped, 0 restarts |
| `sweat-check` | pass: 28 faces x 9 gazes x both styles (504 combinations), the drop touches no eye |
| `screens` (62 screens, seed 7) | 0 texts under the phone limit |
| `rt-test --mode blink --seconds 180` | prints WARN, as before: 34 draws over 40 ms and 8 gaps over 80 ms in 5,303 frames (no draw over 80 ms, worst 53 ms; no gap over 120 ms, worst 83 ms). The owner's 40 ms / 80 ms limits are **still not met** in this sandbox, so item 1 stays PARTLY. |
| `audio-render --check` | **not re-run for v11.1**: nothing in `audio/` changed after the v11 pass (65 checks, 0 failed, 1,742 cues, -18.2 LUFS, true peak -1.5 dBFS). It takes about 60 minutes on this 2-core box, so run it overnight. |

**v11.2 (11 Dec, the USA sunglasses turn with the gaze): re-run on the final code:** unit suite 518 checks, 0 failed; `rt-test --mode realtime` three times (29.5 to 29.7 fps, 15 to 30 dropped out of about 1,780 frames, 0 errors, paint p99 8 ms in the two warm runs; the first run right after the box restarted dropped 30 frames and had p99 38 ms, which I put down to a cold start); `rt-test --mode full` pass; `screens` 62 screens, 0 texts under the phone limit (and a USA fight rendered from seed 14: `30-designs-one-NGA-USA-*`). **Not re-run for v11.2:** spec, tap, bridge, pace, blink, sweat-check and the audio check, because the only code that changed is the USA design's drawing in `web/balls.js` (the sweat drop stays 0.2 R above the top of the glasses, which only slide sideways in the live show). They last passed on the v11.1 code, as listed above.

The `rt-test` runs after the stage edit that keeps the ally's name inside the panel were the realtime pass and the unit suite only; spec, full, tap, bridge, pace and blink ran a few minutes before that one-line edit, on code that differs from the final code only in that line.

**v11.3 (11 Dec, the flicker every 10 seconds): run on the final code, all in the builder's sandbox:** unit suite **537 checks, 0 failed** (v11.2: 518; the 19 new ones are the flicker section); `boundary-probe` 6 seeds, 0 jumps; `rt-test --mode flicker` 21 boundaries, 0 jumps; `rt-test --mode realtime` 29.7 fps, 14 dropped of 1,782, 0 errors, paint p99 12 ms, worst 55 ms; `--mode full` pass; `--mode spec` pass (3 tournaments in 236 s, heap 8 / 8.5 / 7.8 MB, 0 errors); `--mode tap` pass; `--mode bridge` pass; `pace-test` pass (0 repeated, 0 dropped, 0 restarts; 123.5 s picture, sound 0.02 s late); `--mode blink --seconds 180` WARN as before (see v11.3 above). **Not re-run for v11.3:** `sweat-check` and `characters` (`web/balls.js` did not change), `screens` and the contact sheets (the stills are single frames from the stage and the patch only changes how beats hand over; the contact sheets in this package are the v11.2 ones), `audio-render --check` (nothing in `audio/` changed).

**Two changes to `rt-test.mjs` spec mode (not to the show).** (1) The checklist seed was `18427291`. v11 draws its 32-flag pool differently, and for that seed Spain is not in the pool, so the three test votes in `events.json` could not count. The checklist seed is now **18427303** (Spain and Japan are both in its pool, and neither fights first). `README-LIVE.md` is updated to match. A fixed seed does **not** give the same tournament as in v10. (2) The spec test still expected a `VOTE CLOSES IN` corner label in vote and ballot beats. Item 12 moved that countdown to the panel clock bar, so the corner is empty there, as `test/run.mjs` already says. The spec test now expects that.

## Contact sheets (in `live/out/contact-sheets/` and sent separately)

`03-spoiler-hold`, `04-feed-limits`, `10-multi-votes`: items 3, 4 and 10 are chat **behaviour**, so a still can only show the feed on screen around them; the proof is the unit tests (spoiler hold, 3 lines at most, several countries in one message). `07-no-seed`, `12-single-countdown`, `13-sweat-after-eyes`, `14-pool-panel`, `15-forced-pair`, `19-ally`, `25-replay`, `26-character-designs`; plus `live/out/characters/` (a sheet per designed country and `characters-overview.png`). All are drawn by the stream's own stage code in headless Chromium, not mock-ups. The full set of 62 stills is in `live/out/screens/` on the builder's machine; the contact sheets are what ships.

## 23 Dec 2026: PATIENT ZERO, Part 1 (The First Bite)
Story-driven zombie outbreak, part 1 of 3 (14.5 min, seed 80, cfg 1, 88 infected / 105 held at the Luxembourg cliffhanger). New: `src/zombie-sim.mjs`, `zombie-story.mjs`, `part1.mjs`, `film-zombie.mjs`, `audio-zombie.mjs`, `music-zombie.mjs`, `web/timeline-zombie.js`, `film-zombie.js`, `film-zombie2.js`, `zombie.html`, `render-zombie.mjs`. Montage labels are laid out so none overlap (greedy ring search, leader lines for displaced marks). Details and frozen-story rules in `docs/ZOMBIE-PREMISE.md`.

## 24 Dec 2026: PATIENT ZERO, Part 1 shorts
11 vertical shorts (1080x1920, 61 to 97 s each, posted together, in order). New: `render-short-zombie.mjs`, `tools/plan-shorts-zombie.mjs`, `tools/probe-shorts.mjs`, `docs/shorts-plan-zombie-p1.json`, `docs/UPLOAD-NOTES-patient-zero-part1.md`. Changed: `SC.drawShort` (portrait composer) and `CU.pills` / `noPills` in `web/film-zombie2.js`; portrait duel layout, `beats` and `finalPills` in `web/timeline-zombie.js`. The film itself and the frozen story are unchanged.
