# Rehearsal runbook: "World Roll Battles Live Rehearsal" (unlisted), Thu 10 Dec 2026, 19:00 UK
Broadcast: https://www.youtube.com/watch?v=miAy1TCrx9M  (set up by Grok on Dec 5: unlisted, live chat on, chat replay on, slow mode off, Gaming, not made for kids, auto-start and auto-stop OFF, the channel's default stream key which stays in Studio).

## Status on Dec 5/6 (be honest about what exists)
| Piece | State |
|---|---|
| The game, the stage, thank-yous, friendly banter, tug arrows, host, chat bridge | built and tested |
| YouTube sign-in helper, chat lookup by video id, subscriber poll | built, tested against a PRETEND Google/YouTube only |
| Audio (Web Audio: bed, dice clack, whoosh, stamp, sting, voice blips, ?mute=1) | built; measured (about -19 LUFS, true peak -1.6, no clipping), NOT yet heard by a person. Country voices redone 6 Dec (third time, matched to the old films' sound): listen on a phone speaker and headphones, check Russia reads big, the UK posh, tiny states squeaky, and that nobody is too shrill |
| Stream scripts (virtual screen, Chrome, capture, send to YouTube, restart if frozen) | built (`live/stream/`); proven in a sandbox against a local RTMP receiver; NOT run on a real machine, PulseAudio capture untested. 6 Dec: encoder pace pinned to the wall clock (1.00x, 30.00 fps in the sandbox on the silent path), pace guard added, and `node live/tools/pace-test.mjs` measures it on the real machine (a reported 1.4x could NOT be reproduced here, so run the test with PulseAudio on the real machine) |
| Spec gaps (seed on screen, corner chrome, countdown timer, subscribe lower-third, `?mode=test`, polling `/events`, python serving) | built and tested (`README-LIVE.md`) |
| v7 game design (6 Dec): lobby, continuous next-fight vote with changeable votes and a live TOP 5, boost window, predictions, chaos rounds, resurrection, viewer goals, Hall of Champions, clip markers, critical rolls, finale ceremony, mood music, phone-size text | built and tested in a headless browser with a pretend crowd (`README-LIVE.md` section 10). Never run against real chat, real viewers or real people |
| Name blocklist | filled: 225 entries (substring, whole-word, exact-double and allowed-word kinds, see `live/engine/chat.js`); stretched letters and compounds are caught, Niger, Nigeria, Pakistan, Montenegro and all 195 countries pass; review the list before going live |
| Super Chat / memberships | not available on the channel yet, so no donation thank-yous live |
What is left before Thursday is on real hardware: install the stream machine (`live/stream/README.md`), sign in to YouTube, run the pace test (`node live/tools/pace-test.mjs`), review the blocklist, and LISTEN to the sound on the machine's output. A dry run with `--rtmp` pointed at a local receiver (or the unlisted rehearsal with the stream key) is the first real test of the stream scripts.

## Before Thursday
1. YOU (10 min, once): Google Cloud project, enable YouTube Data API v3, consent screen External, scope youtube.readonly, **publish it "In production"** (Testing expires the sign-in after 7 days), OAuth client type Desktop app, download the JSON. Details: docs/LIVE-FRAMEWORK.md, "Going live on YouTube".
2. YOU, on the streaming machine: `node live/bridge/youtube-auth.mjs --client-json <file>`; open the link signed in as the channel's account; approve; if the browser is on another machine paste the address it ends on.
3. `node live/bridge/youtube-auth.mjs --check --video-id https://www.youtube.com/watch?v=miAy1TCrx9M` should print the channel's name, the broadcast, status (created or ready) and "live chat: yes". If it says "not found on this channel" you signed in with the wrong Google account.
4. Review `live/content/blocklist.json` (already filled). Entry kinds: `word` blocked anywhere inside a name; `=word` blocked only as a whole word or stuck to face/head/hole/bot... ; `!word` blocked anywhere and its double letters must stay (so Niger passes, nigger does not); `+word` an allowed real word that contains a blocked one (Scunthorpe, Pakistan). Any run of stretched letters is caught. A blocked name shows as "Viewer".
4b. On the streaming machine: `node live/tools/pace-test.mjs` (2 minutes). It must print ALL PASSED with the PulseAudio path (it says which audio path it tested).
4c. (v8) `node live/tools/sync-check.mjs` (about a minute): it must say PASS (sound from 0.1 s early to 0.15 s late). If not, use the delay it prints and run it again. **Streaming from a Windows PC instead** (the cloud box freezes for 50 to 100 s): follow `live/windows/README-WINDOWS.md`; that route has never run on Windows, so do its three rehearsal steps first.
5. Give Grok nothing secret. The stream key stays in Studio until the stream scripts exist; it will go in `~/.config/wrb-live/stream.env` on the streaming machine, never in the project.

## On the day (once the stream scripts exist)
1. Start the bridge: `node live/bridge/server.mjs --source youtube --video-id <link> --poll-subs 20 --poll-viewers 30`. It says it is waiting for the broadcast to go on air.
2. Start the stream scripts. Studio's stream health should turn to "receiving".
3. Press **Go live** in Studio (auto-start is off, on purpose). The bridge log changes to "reading chat".
4. From a second account: type `Brazil`, then `!vote Japan`; during a fight type `!boost <country in the fight>`. Check: the vote board moves, the picker is credited by name, the boost shows on the roll.
5. From a third (test) account: subscribe in the first two minutes while the lobby is counting down. Within 20-80 s the balls should thank them. A later subscriber waits for the next vote section.
5a. **Windows chat (v9):** double-click `SET-VIDEO-ID.bat`, paste the broadcast link, then `START-STREAM.bat`: the first lines say `chat: reading broadcast <id>`. With no id saved it asks once; started with nobody to ask it must stop with the "NO YOUTUBE BROADCAST IS SET" message, not go live without chat.
5b. Check the new game flow with 2 or 3 accounts (v8: one running vote): (a) the opening vote counts down from 2:00, the TOP 5 is on screen, and each message shows a line on the feed ("backed", "backed again", "switched to"); try `Brasil`, a flag emoji, `UK`; (b) before each pair a 45 to 60 s vote runs (the top two fight when it closes, the tally carries on, the last pair of rounds 2 to 4 has no vote); (v9) every message adds a vote: type `Brazil` three times, four seconds apart, and Brazil goes up by 3; type it three times within a second or two and it goes up by 1 (one counted vote per viewer every 3 s); typing `Japan` after `Brazil` shows "switched to Japan" and leaves the Brazil votes where they were; type a code from the TOP 5 exactly as shown (`DOM`, `CAN`) and `Scotland` or `Wales`: both must count (Scotland and Wales for the UK); (v10) watch the bottom right corner through one fight: `DICE ROLL IN` counts down through the match-up and the build-up and is at 0:01 as the dice fly, then `ROLLING`, then `RESULT`, and about 2 s after the result `VOTE CLOSES IN` starts (the same number on the TOP 5 band); the final never shows a vote clock; and on the Top Predictors card a long name (16+ letters) ends in `…` before its score and never touches it; (c) after it, a boost window of 20 to 30 s; (d) winner calls: during the boost window a fighter's name or `!boost X` is a boost and also the call for the winner, `!predict X` calls without boosting; the Top Predictors board moves; (e) as a moderator or the channel owner, type a country: it must count; (f) the viewer goal bar moves with the real concurrent viewer count (it reads `/viewers`; check `curl localhost:8787/viewers`).
6. Watch for: frame rate and freezes on the box; sound level and no clipping; no moment with nothing happening for more than a couple of seconds; the lobby counting down and then the first fight about 3 minutes in; a friendly-banter match-up; a chaos round about 10 to 15 minutes in; the resurrection vote at halfway; the finale, replays and the end card; a run ending and the next starting by itself with a different seed shown small on screen; the whole thing readable on a phone.
7. Afterwards: Studio retention and live stats; tell Grok any timestamp where viewers dropped.

## If something goes wrong
- Chat not read: `--check` again; run the bridge with `--no-gate` to open the chat before the status says live.
- Sign-in refused (invalid_grant): the consent screen was left in Testing, or the app was removed from https://myaccount.google.com/permissions. Run the sign-in again.
- Host page frozen: reload it (state is saved; one subscriber arriving during a reload can be missed).

## Added in v11 (10 Dec)

* Before the rehearsal: `node live/tools/rt-test.mjs --mode blink --seconds 180 --strict` on the stream machine. If it fails, open `/health` and read `host.slow` (beat, panel, milliseconds) and send it to the builder. If memory is short, start the page with `?warm=1,2,4`.
* Look at `live/out/characters/characters-overview.png` and say which designs stay. Switches: `?designs=off`, `?nepalteeth=0`.
* Do not copy `live/stream/*` from this tree over the stream box's own files.
