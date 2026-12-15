# World Roll Battles LIVE: runnable folder

"Last Flag Standing": 32 countries, chat picks the field, d20 dice decide, a new run starts by itself with a new seed. It is a real-time game drawn on one 1920x1080 canvas at 30 fps. Nothing is pre-recorded.

Start here. Longer notes are in `docs/LIVE-FRAMEWORK.md` (design, bridge, YouTube, audio, stream) and `docs/REHEARSAL-RUNBOOK.md` (the Thu 10 Dec rehearsal). **v8 (7 Dec): section 11 lists the changes from the test stream; going live from a Windows PC is in `live/windows/README-WINDOWS.md`.**

## 1. Run it (no install, no build)

**Plain static serving, nothing else running** (this is what the spec asks for):

```
cd <this folder>
python3 -m http.server 8080
chromium --autoplay-policy=no-user-gesture-required --window-size=1920,1080 --kiosk "http://localhost:8080/?mode=test"
```

`index.html` in this folder opens the show and keeps any `?options`. With only Python serving, the show runs and picks at random, keeps its memory in the page only, and nothing is saved between reloads. The browser console shows two harmless failed requests: it looks for the bridge at `/health` and at `localhost:8787`, finds none, and carries on.

**With the bridge** (live chat, saved memory, heartbeat, `curl` test events). Plain Node 22, no packages:

```
node live/bridge/server.mjs            # http://127.0.0.1:8787, also serves the page
chromium --autoplay-policy=no-user-gesture-required --window-size=1920,1080 --kiosk "http://127.0.0.1:8787/?mode=live&nofreeze=1"
```

The page finds the bridge by itself: its own origin if that is the bridge, else `http://localhost:8787` (the bridge allows localhost pages by CORS), else none. `?bridge=<origin>` names it.

Live mode on the stream machine: `?nofreeze=1` (after a stall the show carries on, it does not skip ahead). Fonts (Inter, SIL OFL) and all flags are bundled. The page makes no request to the internet.

## 2. URL options

| Option | What it does |
|---|---|
| `?mode=live` (default) / `?mode=test` | test = fast clock, ~2 minutes per tournament (8 s pre-show at normal speed, then `speed`), test keys on |
| `?seed=18427303` | fixed seed for the first run, +1 for each later run. Without it every run gets a random 32-bit seed. The seed is **no longer drawn on screen** (v11 item 7); it is kept in the clips, the Hall and `/health`. v11 note: v10's checklist seed 18427291 draws a different pool in v11 (no Spain), so the checklist uses 18427303 (Spain and Japan are both in its pool). |
| `?speed=N` | clock speed. Default 1 in live, **12** in test (see deviations) |
| `?events=bridge` (default) | the bridge's `/events` stream |
| `?events=http://localhost:8787/events` or `./events.json` | polled once a second as `<url>?after=<cursor>`, deduplicated by `id`. `./` is this folder |
| `?events=sim` / `none` | a pretend crowd (votes, boosts, donations, subscribers) / nothing |
| `?mute=1` | no sound. Fast-forward (`speed` other than 1) is silent too |
| `?pcm=1` `?local=0` | v8: the page sends its own sound to the bridge (`POST /pcm`) for the stream encoder, so the stream machine needs no sound card or PulseAudio (used by the Windows stream; `?local=0` keeps it off the speakers) |
| `?synctest=1` | v8: the A/V sync check page: the whole screen flashes white and a 1 kHz beep plays at the same instant, every 2 s (`live/tools/sync-check.mjs`) |
| `?nofreeze=1` | never skip ahead after a stalled page (stream machine) |
| `?sub=900` | seconds of show time between 8-second subscribe lower-thirds (0 = off) |
| `?lobby=120` | the opening "name a country" window, seconds (default 120, counted from when it opens, whether chat is quiet or not) |
| `?next=60,45,45,50` `?boost=20,30` `?chaos=600,900` | v8: the vote window before each pair, by round (round of 32, round of 16, quarter-finals, semi-finals; the final has none), the boost window once the two fighters are set (20 s at the start, 30 s at the final), and how often a chaos round comes (seconds). Votes are never shorter than 20 s of boost plus the 4 to 8 s of tension, so from both fighters on screen to the dice roll is always at least 24 s. An empty or missing option keeps the default |
| `?goals=15,30,60,100` / `none` | viewer goals that each fire a chaos round. `?viewers=N` fixes the viewer count for rehearsals, otherwise the bridge's `/viewers` is used |
| `?runs=6` | runs in one stream: the last one says "defends the title next stream" (`0` = never say it). Every other run says "in the next round" |
| `?crowd=N ?rate=N` | size and chat rate of the pretend crowd (`?events=sim`) |
| `?field= ?winnerHold= ?reviveSeconds= ?chaosSeconds= ?goalSeconds= ?mutator=none` | rule settings, for rehearsals |

**Test-mode keys** (ignored in live mode): `R` new run (new seed), `Space` pause, `F` skip to the next fight, `W` skip to the finale (extra key, saves pressing `F` thirty times).

## 3. Feed it test chat

Chat events have the shape `{ "id": "abc", "ts": 1733420000000, "user": "Ada", "userId": "UC123", "text": "!vote Spain" }`. Anything without a `type` and with a `text` is chat. Unknown text is ignored and never shown.

* **Static file:** `events.json` in this folder (`{ "cursor": 5, "events": [...] }`, three votes and two thank-yous). An event may carry `"delay": 4` (seconds after page load) so a static file can play out over time. Load it with `?mode=test&events=./events.json`.
* **Through the bridge:**

```
curl -s -X POST localhost:8787/inject -d '{"user":"Ada","userId":"u1","text":"!vote Spain"}'
curl -s -X POST localhost:8787/inject -d '{"user":"Marek","userId":"u2","text":"Japan"}'
curl -s -X POST localhost:8787/inject -d '{"user":"Priya","userId":"u3","text":"!boost Spain"}'      # +1.. boost, only counts while Spain is fighting
curl -s -X POST localhost:8787/inject -d '{"type":"thanks","kind":"donation","user":"Tomasz","big":true}'
curl -s -X POST localhost:8787/inject -d '{"type":"thanks","kind":"sub","user":"Lena","userId":"u9"}'
curl -s 'localhost:8787/events?after=0'      # the same events as JSON { cursor, events }, last 500 kept
curl -s localhost:8787/health                # also shows the page's last heartbeat
```

v9: **every message naming a country adds a vote** to that country (repeats from the same viewer count; one counted vote per viewer every 3 s; the feed says "backed", "backed again", "switched to"); when a pair is drawn, the votes for those two countries are used up and everyone starts them from nothing. (v8 had one live vote per viewer, the latest counting; the fight boost and the ballots still work that way.) Names are cleaned (URLs, control characters and symbols removed, 24 characters at most, "Viewer" if empty or blocked).

## 4. The 2-minute test-mode checklist

Serve with `python3 -m http.server 8080` (no bridge) and open `http://localhost:8080/?mode=test&seed=18427303&events=./events.json`. Times are real time after load. A whole run is about 49 minutes of show time (about 4 minutes at test speed 12).

1. **Loads and starts by itself.** Title and map, no click needed. After the 8-second pre-show the lobby opens.
2. **1920x1080 and no seed on screen (v11 item 7).** The panel clock bar counts down the opening vote (v11 item 12: one countdown only). Bottom left: `WORLD ROLL BATTLES / CHAT PICKS, D20 DECIDES`.
3. **Three test votes appear, credited.** The TOP 5 board shows `SPAIN 2`, `JAPAN 1`, the first voter as `ADA +1`. Every chat message (even one that does not count) gets a line on the chat feed.
4. **The opening vote runs 120 s of show time**, then `LOCK`: the top two of the TOP 5 fight first. From then on the vote is **one running tally** (TOP 5 always on screen): when the window closes the top two fight, the tally carries on for the next pair. Each pair then gets a 20 to 30 s **boost window** (`DICE ROLL IN`) and the fight (4 to 8 s of tension, then a quick roll).
5. **Rules and standings cards** come back through the run (7 rules cards in one run), each with `NEXT FIGHT IN`.
6. **A re-hook caption** every 2 to 3 minutes of show time. Examples: `Chat is rooting for Brazil.` (favourite), `If Egypt falls, nothing stands between Libya and Sudan.` (threat), `Coming up: Japan.` (teaser)
7. **Skip to the finale** with `W`. The final match-up and fight play, then the **winner**, two **replays** of the biggest upsets, the call to action and the Long-Form card.
8. **A new run starts by itself with a different seed**: the seed in the corner changes.
9. **Mute:** `?mode=test&speed=1&seed=3` plays sound (the Chromium flag above is needed); add `&mute=1` and it is silent.
10. **Events server stopped:** the steps above ran with no bridge, and the run finishes. With the bridge up, stop it mid-run: the page counts the error and plays on.
11. **Memory after three full tournaments:** `node live/tools/rt-test.mjs --mode spec` runs this whole list in a headless browser, then three tournaments at speed 40, and prints the heap after each (last run: 6.7, 7.0, 6.9 MB). Or look in DevTools, Memory, after two runs.

The subscribe lower-third (8 s, takes the how-to-play strip's place, never covers the dice) shows at 15 minutes of show time: 1:15 in test mode. `?sub=20` to see it sooner.

## 5. What is in the folder

| Path | What |
|---|---|
| `index.html`, `events.json` | entry page (redirects to the host), test feeder file |
| `live/host/` | `host.html`, `host.js` (the real-time player), `crowd.js` (pretend crowd) |
| `live/engine/`, `live/formats/` | seeded RNG, duel rules, chat parsing, banter and the no-repeat ledger, the Last Flag Standing format |
| `live/stage/` | `view.js` (pure: beat to screen state), `live-stage.js` (drawing) |
| `live/audio/` | procedural Web Audio: a music bed with a mood per stage, whoosh, stamp, clack, stings, crowd and critical-roll effects, voice blips. No audio files |
| `live/content/` | `countries.json` (roster, aliases, `notable`, flag code), banter lines, `blocklist.json` |
| `live/bridge/` | `server.mjs` (static files, `/events`, `/inject`, `/state`, `/health`, `/viewers`), `youtube.mjs`, `youtube-auth.mjs` |
| `live/stream/` | `start.sh`, `supervisor.mjs`, `setup-ubuntu.sh`, `wrb-live.service`: Xvfb + Chrome + ffmpeg to RTMP, with a watchdog |
| `live/test/run.mjs` | the self-test (`node live/test/run.mjs`, must print ALL PASSED) |
| `live/tools/` | `rt-test.mjs` (real-time, fast-forward, bridge and spec checks), `audio-render.mjs`, `screens.mjs` (every screen as a PNG plus a phone-size contact sheet and a text-size audit), `pace-test.mjs`, `voice-lab.mjs`, `montage.mjs` |
| `web/` | drawing code shared with the films, `web/flags/` (271 SVGs), `web/fonts/` (Inter) |
| `data/` | `world-full.json` (map shapes and populations), `flag-colors.json` |

## 6. Sources and licences

* **Flags:** [flag-icons](https://github.com/lipis/flag-icons) 4x3 SVGs, MIT licence. Bundled in `web/flags/`, no runtime fetch.
* **Map shapes and populations:** Natural Earth, public domain.
* **Font:** Inter, SIL Open Font License 1.1 (`web/fonts/LICENSE-Inter.txt`).
* **Audio:** original. Every sound is made at run time from oscillators and noise (`live/audio/synth.js`). No samples, no songs, nothing from the films. Levels: bed 0.18, effects 0.5, a soft ceiling so nothing clips; measured about -19 LUFS, true peak -1.6 dBTP.
* **Countries:** `live/content/countries.json`, British English names, aliases such as `UK`, `Britain`, `USA`, `America`, `South Korea`, `ROK`.

## 7. Against the build spec: what matches, what does not

**Matches**

* One static folder, no build, no npm for the page, no CDN. Python serving works. 1920x1080, 30 fps, `requestAnimationFrame`, starts on load.
* Seeded PRNG and a visible seed; a new seed every run; `?seed=`. Every roll, pick and line comes from the seed and the live chat. Lines react to the actual roll and countries.
* `?mode`, `?seed`, `?speed`, `?events`, `?mute`, `?nofreeze`. Test keys R, Space, F (and W).
* Events polled once a second from `?events=` with `?after=<cursor>`, deduplicated by id, also a static `events.json`. A down or empty feed still gives a complete run.
* Votes with countdown, a TOP 5 that is always on screen, voters counted and credit ("picked by Ada", "+1 others"); quiet chat never stalls the show (the d20 fills any empty vote); named acts over the live map; countries-left count and knocked-out list; winner screen, 25 s hold, automatic new run.
* Boost is shown on the roll; stamps `OVERRUN` and `HOLDS`; re-hooks (teaser, threat, favourite, upset) every 2 to 3 minutes; a cliffhanger caption at the end of each act.
* Eyes-only countryballs, correct flags, no mouths or limbs, no gore.
* Audio is original and procedural, `?mute=1` works, the autoplay flag is documented.
* Test feeder: the bridge (`node live/bridge/server.mjs`, plain Node) serves `/events` and `/inject`, with `curl` examples above.

**Does not match, on purpose or for lack of time** (each is a decision for you to accept or change)

| Spec | What this build does |
|---|---|
| Test speed 8 and about 2 minutes | Default test speed is **12**: the fights are 10 to 67 s of show time, so a run is about 1,420 s, which is ~2 min at 12 and ~3 min at 8. `?speed=8` works |
| Boost is a single +1 | A scaled boost **+1, +2 or +3** by how lopsided chat is (the channel owner's decision). The text says "up to +3" |
| Minor fights 15-25 s, notable 45-75 s | Every fight now has a 45 to 60 s vote (v8), a 20 to 30 s boost window and 4 to 8 s of tension before the roll, so the length is set by those windows, not by the fight tier. A run is about 49 min |
| Rules card shown once, never again | Rules cards come back every few fights (7 in a run), so people who arrive mid-stream see them. A recap and a vote card sit between fights |
| First fight before 0:45; no title card | **Gone on purpose.** The show opens with a 120 s lobby (chat names countries, a countdown is on screen, the how-to-play cards run, the Hall of Champions is shown), then the first fight. The first fight is about 3 min in. The earlier spec asked for a 3 to 5 minute lobby; 120 s was chosen so people who arrive late are not left waiting |
| Alliance as a re-hook | "Friendly match" banter between countries with a link in `ties.json`, no alliance rule |
| Body text at least about 32 px | Captions and names are 27 to 38 px. Small text was raised after the channel manager's review (most viewers are on phones): every label, the HUD, the seed and the timer are now **20 px or more** (seed and timer 22 to 44 px) |
| Dark navy map | Dark plum-black, to match the channel's films |
| `data/countries.json`, `flags/` | `live/content/countries.json`, `web/flags/` (every path is absolute from this folder, so serve from here) |
| "Last 30 fights" log | The current run's beats are kept (about 150), replaced every run. Heap measured flat (above). Native canvas memory is not measured |
| Default `?events=http://localhost:8787/events` | Default is the bridge's SSE stream (`EventSource`); the URL form is supported and polled |
| Test feeder in Python or Node | Node (the bridge). No Python feeder |

**Not done or not verified. Read this before going live.**

* **Name blocklist: 225 entries, four kinds.** `live/content/blocklist.json` holds the channel manager's 107 entries (slurs, extremist terms, profanity, sexual terms, self-harm, spam such as discord.gg and free robux) plus the short slurs and words added later. Plain entries are blocked anywhere inside a name (so compounds such as "cuntface" are caught); `=word` entries (tit, cum, sex, anal, rape, isis, heil) are blocked as a whole word or stuck to face/head/hole/bot and similar; `!word` entries keep their double letters as a minimum (`!nigger` needs two g, so Niger and Nigeria pass); `+word` entries are real words that contain a blocked one and are allowed (Scunthorpe, Pakistan, Montenegro, Hancock, Nazir, Shiitake). Any stretch of a letter is caught ("niiigger", "fuuuck"), spaces and look-alikes (n1gg3r, n!gger) too. All 195 countries and the 257 roster names pass (self-test). A blocked name shows as "Viewer". Known side effects: an unlisted innocent word that contains a blocked entry is blocked until it is added as a `+` entry (a name containing "1488" is always blocked); names are only filtered, chat text is never shown. Review the list before each stream.
* **YouTube code has never run against real YouTube.** It is tested against a pretend Google and YouTube. The Google Cloud consent screen must be "In production" or the sign-in expires after 7 days. Super Chat and memberships do not exist for the channel until it qualifies (500 subscribers plus 3,000 hours, or 3M Shorts views), so only subscriber thank-yous can fire for now.
* **The stream scripts (`live/stream/`) have been proven only in a sandbox** against a local RTMP receiver: 1080p30 H.264 + AAC, correct colours, recovery from a Chrome crash (about 4 s black) and from a frozen page (15 to 20 s frozen picture, then about 3 s black). The PulseAudio capture path was not tested (the sandbox has no sound server) and they have never run on a real streaming machine. Use 4 or more cores. **v8: a Windows 10/11 route exists (`live/windows/`, `live/stream/supervisor-win.mjs`): it was never run on Windows** (see section 11).
* **The sound has been measured, not heard.** Loudness, peaks, cue timing and each country's voice (pitch, speed, mouth size) are checked by code; nobody has listened to it on speakers. The country voices were redone on 6 Dec (see section 9): please listen at Thursday's rehearsal, on a phone speaker as well as headphones.
* **Windows and the lobby.** The opening lobby is 120 s (the first brief asked for 3 to 5 minutes; say if you want it longer, `?lobby=` or `lobbySeconds` in the format). A chaos round **replaces that cycle's next-fight vote** (it is a vote itself), so that cycle is shorter, and the resurrection cycle at halfway has its own comeback fight. Everything else keeps its vote window plus a 20 to 30 s boost.
* **"Next stream" call to action** is only said on the last run of a stream (`?runs=6` by default). It never names a date or time. Other runs say "in the next round". The end card points to a World Roll Battles Long-Form; the real video titles are not known to the build, so it shows a generic card until you give them.
* **Super Chat and memberships** are not part of the show (dormant code only). Viewer goals use the YouTube Data API's concurrent viewers (polled every 30 s with `--source youtube`, `--poll-viewers N` to change), which has never been run against real YouTube.
* **Repeats.** Story lines never repeat. Short host callouts ("Closing soon!") do repeat: over a 3-hour stream about 40 % of them are a repeat, never within 6 callouts of themselves; within one 43-minute run about 3 to 5 %. The banks were widened on 6 Dec. The self-test prints the banks that run low.
* **Silence.** Output is never silent for more than 2 s (the bed and the effects overlap), but the music bed alone can drop out for up to about 9 s at event gaps.
* **Sound/video sync.** The pace test passed once with audio and video both 63.67 s long. Before that a 0.46 s gap was measured and the cause was not found, so run `pace-test.mjs` on the real machine (PulseAudio path) and watch that number.
* **Frame rate in the sandbox:** 29.5 to 29.7 fps with about 1.4 to 2 % dropped frames in headless Chromium with software rendering on 2 cores. A real machine with 4+ cores should do better; it is not measured.
* While the page reloads, chat events sent in that gap are lost.

## 8. Checks that exist

```
node live/test/run.mjs                              # engine, content, YouTube adapter, bridge, corner chrome, audio cues: ALL PASSED
node live/tools/rt-test.mjs --mode spec             # the checklist above in headless Chromium, python-served, no bridge, then 3 tournaments and the heap
node live/tools/rt-test.mjs --mode realtime         # frame times and sound in real time
node live/tools/rt-test.mjs --mode full             # two whole runs fast-forwarded, state saved
node live/tools/rt-test.mjs --mode bridge           # chat and a donation through the bridge, restart survival
node live/tools/rt-test.mjs --mode flicker          # v11.3: the real host page, 200 s of votes; no panel, caption or host ball may jump where one beat hands over to the next
node live/tools/boundary-probe.mjs                  # v11.3: the same check without a browser, over six seeds (fast)
node live/tools/audio-render.mjs --check            # loudness, peaks, every sound, no gap over 2 s, A/V length
node live/tools/screens.mjs                          # every screen as a PNG, a phone-size contact sheet, and a text-size audit (live/out/screens/)
node live/tools/pace-test.mjs                        # on the streaming machine: encoder at 1.0x, 30 fps, A/V in step
node live/tools/montage.mjs                         # a short clips montage of the show
node live/tools/voice-lab.mjs                       # 16 country voices side by side: pitch, speed, level, spectrogram, a WAV/M4A to listen to
```

The test tools need Playwright (`npm i playwright`; Chromium is preinstalled in the cloud workspace). The page itself needs none of it.

## 9. Country voices (rebuilt three times on 6 Dec; the third one copies the old films)

The first two rebuilds (Banjo-Kazooie style short grunts with breath and puffs) were rejected ("not close enough", "too robotic"). The user then asked for the sound the films had before the data loss. The only surviving record of that sound is the audio of the two preview clips in `refs/`, so the live voice was rebuilt from measurements of those clips (full numbers and method: `docs/VOICE-MATCH.md`). I cannot hear, so this is matched by measurement; the user judges by ear.

* **A blip**: one smooth, sustained "bwip" per syllable, about 60 to 75 ms with a short gap, made from a narrow pulse wave through three vowel filters, a soft attack and release, and no noise of any kind (no breath, no puffs, no growl). The pitch line inside a blip is an S-curve: hold, slide, hold.
* **Swoops**: about four blips in ten slide up or down by 3 to 5 semitones (mostly up; Russia mostly down; question tunes up); the others hold their note. The notes jump 2 to 7 semitones from blip to blip, picked from each country's own scale.
* **A rhythm per country**: Japan perfectly even, Italy bursts in threes, the USA swings long-short, Russia lumbers, Germany clipped, the UK in tidy groups. The ball's bounce follows the same beats.
* **Pace**: slowed after "it's too fast" to 4.3 to 9 blips a second (most countries 6 to 8), close to the old films. One constant: `SYL_CHARS` / `MAX_SPS` in `live/audio/voices.js`. Inside a line the speed varies: filler words ("the", "it", "to") are rushed, key words held and punched, phrase ends pause.
* **Lighter, bouncier, snappier** (the user's second set of notes, `docs/VOICE-MATCH.md`): forward and slightly nasal rather than deep and chesty, every phrase end lifts, key words jump up 2 to 4 semitones, blips about 60 ms, and p, t, k, b, d, g start with a crisp pitched pop (no noise).
* **A throat per country** (`live/audio/voices.js`): body pitch 151 to 435 Hz (Russia 151 with a deep chest, Germany 183, the USA 213, the UK 309, Japan 364, Malta 396), mouth size, pulse width (thin and nosey for the UK and tiny states, hollow for Germany, fat for Russia), scale, how often it swoops, nasal hum, rolled Rs, vibrato. About 58 countries are hand-cast; the other 137 are derived from population and continent.
* **How it is measured**: `node live/tools/voice-lab.mjs` (note range, leap, speed, level, spectrogram; `--lines` to say your own lines). The self-test guards swoop share and size, note steps, pitch range and pace order; `node live/tools/audio-render.mjs --check` checks each voice has no hiss above 5 kHz, is not too quiet and does not clip.
* **What is not checked**: that it *sounds* right. Nobody (including me) has heard it. Please also listen on a phone speaker: the lowest voices lose their bottom octave there.

## 10. How the game plays now (v8, 7 Dec; section 11 lists what changed)

**One run, about 49 minutes of show time**

1. **Opening vote (120 s).** The `open` card, then vote beats: the countdown is on screen, how-to-play cards run, the Hall of Champions is shown. Chat types any country; **every country typed adds to one running tally and the TOP 5 is always on screen**. When the window closes the top two fight first (`LOCK`).
2. **Five rounds, 32 fights** (round of 32 has 16 pairs, round of 16 has 8, quarter-finals 4, semi-finals 2, the final 1, plus one comeback fight after round 1). The vote picks only the **immediate pair**: when its window closes the top two of the TOP 5 fight, the winner goes to the winners pool, and the tally carries on for the next pair (the votes for the two who just fought are used up and start again from nothing; every message adds a vote, one counted per viewer every 3 s). The vote window is 60 s in round 1 and 45 s in rounds 2 and 3, 50 s in the semi-finals; **the last pair of rounds 2 to 4 is forced** (the only two left, 12 s recap, no vote); the final has no vote. Chat may type any of the 195 countries in round 1; later rounds only count countries still in. If chat is silent the d20 fills the pair. The **defending champion** plays round 1, in a pair slot between 3 and 6, against the top-voted challenger. Then the **boost window** (20 s at the start of a run up to 30 s at the final: `!boost` or the country's name, boosts show on the roll, the favourite is called), then at least 4 to 8 s of tension with the dice hovering and the 3-2-1, then a **fast roll** (1.4 to 2.2 s) and the reveal (slow-mo, zoom and a `CRITICAL!` banner on a natural 20 or 1, a clip marker saved). From both fighters on screen to the roll is never less than 24 s.
3. **Between fights:** standings and rules cards with `NEXT FIGHT IN`, banter about rivalries and lore (light, never politics or real-world tragedy), name shout-outs, a welcome for first-time chatters ("type a country to join"), streak flames and the `GIANT KILLER` badge.
4. **Predictions.** In the boost window a fighter's name or `!boost X` boosts that side and is also the call for the winner (`!predict X` calls without boosting); the Top Predictors board is on screen; at the finale the best predictor is crowned ("@name called 9 of 12").
5. **Chaos rounds.** Every 10 to 15 minutes, and each time a viewer goal is reached (15, 30, 60, 100 viewers), chat votes on a twist for the next fight. **Resurrection** after round 1: chat votes which knocked-out flag comes back, and it plays a **revenge fight** against the country that knocked it out; the winner takes the spot in the pool.
6. **Finale.** Winner, two replays of the biggest upsets, the call to action ("The champion defends their title next stream. Subscribe so you can vote."), a card pointing to a World Roll Battles Long-Form, then the next run starts by itself. The champion is saved to the **Hall of Champions** and walks into the next bracket as defending champion.

**Always on screen:** the seed, a countdown for whatever window is open, the how-to-play strip, the viewer count and next goal, the TOP 5 board, the chat feed. All text is at least about 22 px in the 1920 frame so it reads on a phone (`node live/tools/screens.mjs` writes every screen, `live/out/screens/contact-sheet.png` at phone size and `text-audit.json`).

**Sound.** The music bed changes mood with the stage: calm in the lobby and the breaks, building through the match-up and the last seconds of the boost window, tense for the roll, loud for the winner. Changes land on the bar (at most about 2.6 s late), the bed is ducked under the voices, exact-timed effects sit on top, and a limiter and soft ceiling keep it clean: -18.4 LUFS, true peak -1.5 dBFS (`audio-render.mjs --check` passes). Measured only, never heard by a person.

**Saved between streams** (`live/state/`, through the bridge): `ledger.json` (no-repeat memory), `history.json`, `thanks.json`, `subs.json`, `hall.json` (Hall of Champions), `clips.json` (clip markers: upsets, critical rolls, chaos, resurrection, the final, the champion). The bridge's `/viewers` serves the viewer count that the host reads for goals.

## 11. v8 (7 Dec): the change request from the test stream, and where each item stands

This section is the v8 record: **v9 (section 12) changed how votes are counted** (every message adds a vote, one counted per viewer every 3 s), so rows 1 and 5 below describe the v8 rule. Everything else in v7 is as it was. `node live/test/run.mjs` (the unit and format tests), `node live/tools/rt-test.mjs --mode spec|full|bridge|tap|realtime` and `node live/tools/screens.mjs` all pass (31 screens, no text under the phone limit). Each item below says what was built, how I read it, and how it was checked.

| # | Request | What v8 does | Checked by |
|---|---|---|---|
| 1 | Voting format | **One running tally.** Every country typed adds to it; the TOP 5 is always on screen. When the window closes the top two fight, the winner goes to the winners pool and the tally carries on for the next pair (the two who just fought have their votes used up, so those viewers can vote again). Rounds: 32 (16 pairs), 16 (8), quarter-finals (4), semi-finals (2), final (1), plus the resurrection comeback fight = 32 fights. The vote is never "who wins the round": it only picks the next pair. Windows: opening vote 120 s, then 60 s in round 1, 45 s in rounds 2 and 3, 50 s in the semi-finals, none in the final. | unit tests (tally, carry-on, every round's pair count, unique fighters per round, pool continuity, windows) over whole simulated tournaments |
| 2 | Challenger timing | From both fighters on screen to the roll there is always the boost window (20 s at the start, up to 30 s at the final) plus 4 to 8 s of tension with the countdown: **24 s at least**. | unit test over whole simulated runs (every fight 24 s or more) |
| 3 | Dice | The spin is **1.4 s (minor), 1.8 s (notable), 2.2 s (big)**, a critical roll 1.4x that. The tension is in the build-up and the 3-2-1 (4, 6 or 8 s), then the reveal. | unit tests on the timings; the roll animation itself is not re-timed by eye, so please watch a few fights |
| 4 | Vote matching | Exact name or alias, then **flag emoji** (Irish flag = Ireland, England's flag, `:flag_xx:`), then 3-letter codes and nicknames where unambiguous (UK, USA, NZ, UAE), then **fuzzy spelling** ("Brasil", "Germeny", "Phillipines", "Austrailia", "Unted Kingdom"): one or two letters off, same first letter, only when there is exactly one best country; ordinary words (is, it, no, can, hello, lol) never match, and a typo that sits between two countries (Nigera: Niger or Nigeria?) is not guessed. Two flags in one message count as none. | unit tests: what matches and what must NOT match |
| 5 | Feed | "@Adam backed Ireland", "@Adam backed Ireland again", "@Adam switched to UK", and why a vote did not count ("France isn't in this fight: vote counted for the next one"). | unit tests on the feed text |
| 6 | Layout | Lobby crown no longer covers DEFENDING CHAMPION; the speech bubble no longer covers ENTERS THE BRACKET AUTOMATICALLY or the next-fight countdown; the winner screen's TOP PREDICTOR sits clear of the runner-up. **"ACT 2 FIRST STRIKES" on the chaos and resurrection screens was a real bug**: the act label came from the previous fight, so it is now taken from the round the screen belongs to. The round is shown as a chip (ROUND 2 OF 5, ROUND OF 16 3/8). A resurrected flag that stayed grey on the map after 0.8 s (a v7 bug) is fixed. | the screens were drawn from real runs and looked at; `screens.mjs` text audit |
| 7a | Predictor board | Ranks by **points** and shows the points (the winner screen says "@name: 7 points, 8 of 9 right"). | unit test |
| 7b | Chat after a 403/404 | A 403 or 404 that is not about quota no longer ends the chat. The bridge looks the broadcast up again (the chat id can change), reconnects with backoff from the same page token, says so in `/health` (`chat.state`) and the log, and the screen shows an amber **CHAT RECONNECTING** note until it is back. Quota errors still wait 5 minutes; a finished broadcast ends it. | unit tests against a pretend YouTube (404 then 403 then OK; broadcast complete). **Not run against real YouTube.** |
| 7c | Audio ends 0.62 s before video | The cause is how ffmpeg times two inputs: each gets its own zero, so the gap between opening the screen grab and opening PulseAudio is lost and the sound plays early. I could not reproduce it exactly (the sandbox has no PulseAudio) but I reproduced the mechanism. **New tool: `node live/tools/sync-check.mjs`** flashes the screen white while a beep plays, records it through the real stream path, and measures the gap; it prints the `--audio-delay` (or `--video-delay`) to use. The measuring code is tested on files with a known offset (to 3 ms). On the new Windows route the true start gap is kept, and the check passes after one or two runs. | sync-check on the Windows route with a Linux screen grab; **never run with PulseAudio** |
| 7d | Stray Xvfb | Every way out of the Linux supervisor now stops everything it started (it used to leave Xvfb running if PulseAudio did not come up). | by reading the code; the failure path itself was not forced |
| 8 | Windows PC | `live/windows/` has five double-click scripts (`CHECK-THIS-PC`, `SET-STREAM-KEY`, `START-STREAM`, `START-REHEARSAL-TO-FILE`, `SYNC-CHECK`) and `README-WINDOWS.md`. Chrome shows the page full screen, **the page sends its own sound to the bridge** (no sound card, Stereo Mix or virtual cable), ffmpeg grabs the screen with gdigrab and sends H.264 + AAC to YouTube over RTMPS (x264, or nvenc/qsv/amf). Stream key and sign-in live in `%APPDATA%\wrb-live\`, outside the project. OBS Browser Source is described as a fallback. | **See below.** |

**What was and was not tested for Windows.** Run for real here, end to end, on Linux with x11grab standing in for gdigrab: the page's sound tap in a real browser (continuous, no gaps, beeps every 2.00 s), the bridge route, the TCP hand-over to ffmpeg, the full supervisor (bridge, Chrome, ffmpeg, watchdogs, clean shutdown): a 1920x1080 H.264 + AAC file with the show's sound at the right level. Tested as command lines and logic only: the gdigrab grab, the Chrome launch on Windows, the DPI registry flag, `taskkill`, the Windows folder locations and the `.bat` files. **None of it has run on a Windows PC.** The OBS route was not run at all. Do the three rehearsal steps in `live/windows/README-WINDOWS.md` before a real stream.

**Not done / decisions for you.** Round 1 draws from all 195 countries (as I read "chat types any country"); there is no forced pair in round 1 (a forced last pair only happens when two are left, rounds 2 to 4). The defender's slot in round 1 is seeded between pairs 3 and 6, so nobody can predict it. A run is now about 49 minutes (v7: 43), so a 3-hour stream is about 3.7 runs; the no-repeat lines are tested over 6 runs. A silent chat is filled by the d20 as before.

## 12. v9 (7 Dec, midday): nine fixes from the second test stream

Everything else in v8 is as it was. `node live/test/run.mjs` (about 293 checks), `node live/tools/rt-test.mjs --mode spec`, `node live/tools/pace-test.mjs --seconds 60` (silent-audio path), `node live/tools/screens.mjs` (33 screens, no text under the phone limit) and `node live/tools/audio-render.mjs --check` pass. The opening vote is still 120 s.

| # | Request | What v9 does | Checked by |
|---|---|---|---|
| 1 | Windows double-click streams with no chat | `START-STREAM.bat` now reads the chat by default. The broadcast is `WRB_VIDEO_ID` in `%APPDATA%\wrb-live\stream.env` (a link or the 11-character id; the environment variable works too, and `--video-id` overrides it) and the bridge is started with `--source youtube --video-id <id> --poll-subs 20 --poll-viewers 30`. If none is set and someone is at the keyboard it **asks once and saves the answer**; with nobody to ask it prints a clear message and **stops** (it does not go live without chat). New `SET-VIDEO-ID.bat` changes the saved broadcast (YouTube gives each broadcast its own link, so run it for a new one). `--no-chat` goes live without chat on purpose, `--bridge-args` typed by hand still wins. A **recording** (`START-REHEARSAL-TO-FILE.bat`) has no chat unless you add `--video-id`. A missing YouTube sign-in is also said plainly instead of leaving the bridge to die. `CHECK-THIS-PC.bat` now lists the broadcast and the sign-in. | unit tests on the plan (link, id, missing, bad, `--no-chat`, hand-typed args); the real supervisor run with no id and with no sign-in (clear message, exit 1); the real supervisor run with an id (the bridge process really got `--source youtube --video-id ... --poll-subs 20 --poll-viewers 30`). **The `.bat` files and a real Windows console prompt have not run on Windows.** |
| 2 | Welcome toast overflows | The toast wraps to **two lines** (never below 22 px) at the best word break; a long name is cut to 14 letters and a long burst falls back to "@Ada and 4 more"; the line is at most 50 characters. | unit test on the text; screens `07c-welcome-toast.png` looked at |
| 3 | TOP 5 codes that cannot be typed | The board shows 3-letter codes. **27 of the 195 codes could not be typed** (the ones that are also English words, such as DOM, CAN, ARE, PER, MAR, GUY; DOM was the one you saw). Now **every shown code votes**: the word-like ones are read when typed in CAPITALS as shown (`DOM`) or after `!vote` (`!vote dom`); plain lower-case `dom` or `can` in ordinary chat is still not a vote. | unit test: all 195 codes typed as shown resolve to their own country |
| 4 | pace-test false fail on audio/video end | The two streams are now compared **up to a common cut-off**: they must start within 0.3 s, neither may have a hole over 0.25 s up to the cut-off, and the **shutdown tail** (the sound flushed up to 2.5 s before the picture when ffmpeg is told to stop) is reported, not failed. Sound that starts late, a dropout, or a tail over 2.5 s still fail. Lateness against the picture is measured by `sync-check.mjs`. | unit tests on your numbers (sound 0.04 s early, ending 1 s early over 134 s: PASS) and on a late start, a 2.5 s hole, a 6 s tail; pace test on this machine: ALL PASSED |
| 5 | Xvfb | **SIGTERM first**, SIGKILL only if it has not gone after 3 s (the supervisor's exit handler included, then whatever it left is cleared). **Stale `/tmp/.X<n>-lock` and socket are removed on start** (a live X server of someone else is never touched: the start stops with a message). **Ready means `xdpyinfo` answers**, not that a socket file exists (needs `x11-utils`: now in `setup-ubuntu.sh` and `--doctor`; without it the old socket check is used, with a warning). Found while testing: a stopped child stays a zombie until collected, so the first version would have waited the full 3 s for an Xvfb that was already gone; fixed. | unit tests incl. a **real Xvfb**: killed hard it leaves its files and `cleanStale` clears them; an old live one is stopped politely. **`xdpyinfo` itself is not installed in my sandbox**, so the "xdpyinfo answers" path is tested with a stand-in command and the real call has not run. |
| 6 | Scotland and Wales | `Scotland`, `Wales`, their flag emojis (the black-flag-plus-tag sequences) and `:flag_scotland:` / `:flag_wales:` are votes for the **United Kingdom**, like England. A typo works (`Scotlnad`); `whales` is not Wales. Northern Ireland is not added (you did not ask). | unit test |
| 7 | Predictor board | Anyone with **fewer than 3 calls is greyed out**, and the gold number goes to the first viewer who has 3 or more, so the crown never looks wrong. Order is still by points. | unit test on the view; screens `07d-predictor-grey.png` looked at |
| 8 | Tidy-ups | `screens.mjs` feed sample is the exact v8 wording. The `engage.js` comment now says the latest call counts. **The pace test and the sync check now run the stream with a temporary state folder** (new `--state-dir` on the bridge and both supervisors); the unit test run checks it leaves `live/state` byte for byte as it found it. **ddagrab**: `--capture ddagrab` (or `WRB_CAPTURE=ddagrab` in `stream.env`) reads the screen through the graphics card instead of gdigrab to save CPU; **gdigrab stays the default** because ddagrab has never run on Windows and needs ffmpeg 6 or newer (`CHECK-THIS-PC.bat` says whether yours has it). | unit tests on the command lines; the timestamp scheme was checked on a lavfi stand-in. **ddagrab itself was not run.** |
| 9 | Repeat votes add up | **Every message naming a country adds +1 to that country's running total**, repeats from the same viewer included (this replaces the one-live-vote-per-viewer rule for the **next-fight vote**). Spam guard: **one counted vote per viewer every 3 seconds**, measured from their last *counted* vote (a flood of twice a second counts once every 3 s, not zero); the extra messages are ignored and not shown. The guard uses the message's own YouTube time, not when the batch arrived (the bridge now passes it as `ts`), falling back to the show clock. Feed lines are kept: "@name backed X", "@name backed X again", "@name switched to Y" (a switch does **not** take the earlier votes back). The TOP 5 counts votes; "N viewers voting" counts distinct viewers; the credit still goes to the first voter, "+N others" counts other viewers. When a pair is drawn their totals start from nothing. The opening vote is still 120 s. Every spoken line and on-screen text that said "change your vote, only your newest counts" is rewritten (eight spoken lines, the how-to card and the voters line). | unit tests: the guard at 0, 1, 2.9, 3 s; a 30 s flood gives 10 votes; message time beats show clock; no clock = no guard; used-up totals restart; no text still promises the old rule |

**My reading of item 9, please check.** (a) It applies to the **next-fight vote**, the "running total". The **boost vote in a fight stays one vote per viewer, the latest counting** (boost size is set by the lead and by how united chat is, which assumes one voice per viewer; with repeats a single viewer could swing it), and so do the chaos and resurrection ballots. Say if you want those to add up too. (b) The 3 seconds is per viewer, counted from the last counted vote. (c) Because repeats now count, **one keen viewer can add roughly 20 votes a minute**; against a small chat that can decide who fights next. That is what you asked for; the guard is a constant, `VOTE_GAP` in `live/engine/chat.js`.

**What was not tested.** Nothing here ran on a real Windows PC or against real YouTube. ddagrab, the `.bat` files, the console question ("Paste the link...") and `xdpyinfo` were not run for real (see above).

## 13. v10 (7 Dec, evening): two fixes from the third test stream

Everything else in v9 is as it was. `node live/test/run.mjs` (about 295 checks), `node live/tools/rt-test.mjs --mode spec`, `node live/tools/pace-test.mjs --seconds 60`, `node live/tools/screens.mjs` (41 screens, no text under the phone limit, and the predictor rows measured) and `node live/tools/audio-render.mjs --check` pass.

| # | Request | What v10 does | Checked by |
|---|---|---|---|
| 1 | The next-vote countdown started too early | In a **match-up and in the build-up of the fight** the corner says `DICE ROLL IN` and counts down to the moment the dice fly (it is continuous from the match-up into the fight and reads 0:01 until they go). **While they roll** it says `THE DICE / ROLLING`, **after the result lands** `THE DICE / RESULT`, and for `COUNT_GAP` = **2 s after the result** (the stamps are fully in 0.6 s after it, so about 1.4 s of gap after that) no next-vote countdown shows anywhere. Then `VOTE CLOSES IN` (or `NEXT FIGHT IN` before a forced last pair) starts, counting what is left of the fight plus the break, the same number on the **corner and on the TOP 5 band** (`CLOSES IN`), and carries straight on into the break with no jump. The band shows `VOTE ANY TIME` until then. The final has no vote and still gets none; a fight followed by a ballot gets none either. | unit test: 192 fights and their match-ups in 6 runs, sampled every 0.05 s (corner and band, each phase, the hand-over into the break); screens `08b` to `10c` looked at |
| 2 | Top Predictors: score ran into the name | Each row is now `rank / name / score + PTS`. The **score and PTS sit in their own right-hand column** (about 110 px; it grows only if a score needs more room, for example 3 digits, and is the same for all three rows) and the **name is clipped to the space left of it**: shrunk to 22 px at the smallest, then cut with an ellipsis (`WORLDROLL…`), by whole characters (an emoji is never split). | screens `07d` to `07h`: a 19-letter name, a 33-letter name, a 54-letter name, the greyed "fewer than 3 calls" state with long names, 3-digit scores, an emoji name, short names; the run measures where each name ends against where its score starts and fails if they meet |

**Things to know.** (a) Beside the 110 px column the name has about 170 px, which is **about 9 to 10 capital letters at 22 px**: `WORLDROLLBATTLES` shows as `WORLDROLL…` (`WORLDROLLB…` beside a 1-digit score), not `WORLDROLLBAT…`. More letters would need a wider card (the TOP 5 chips fix its width) or a smaller font (22 px is the phone limit). (b) On the **band** I did not add a `DICE ROLL IN` clock: it keeps `VOTE ANY TIME` (which it already showed during the match-up) so the dice clock is not shown twice; the corner has it. (c) The final's corner now shows `DICE ROLL IN`, `ROLLING` and `RESULT` as well (before, the clock vanished when the match-up ended); no next-vote clock, as before.

## 14. v11 (10 Dec): the 26-item request from the rehearsal of 7 Dec

Full per-item list with the files each change touched: **`CHANGELOG.md`** (in the root of the tree and next to this zip). Short version: items 2 to 25 are built and tested; **item 1 (blink) is only partly met** (the first-zoom spikes are gone, the strict 40 ms / 80 ms limits are not met in the builder's sandbox); **item 26 (character designs) is done in v11.1** after the owner's feedback of 10 Dec 22:50: every ball now has the community body and eyes, USA has big sunglasses and never eyes, Nepal is its flag shape with an open mouth of teeth. His words and pictures are in `docs/CHARACTER-DESIGNS.md` and `docs/character-refs/` (the backup of the designs).

* `node live/test/run.mjs` now runs about **500 checks**. All the v10 ones still run.
* New tools: `live/tools/characters.mjs` (a contact sheet per designed country, into `live/out/characters/`), `live/tools/frame-probe.mjs` (draw times per beat and panel for any tree, `--root`), `live/tools/sweat-check.mjs`; `rt-test.mjs --mode blink [--seconds 180] [--strict]`; `screens.mjs --mutator <name>` and `30-designs-*` scenes.
* New switches on the live page: `?warm=none` or `?warm=1,2,4` (start-up pre-warm, about 314 MB for all four tiers), `?designs=off` (every ball plain), `?nepalteeth=0`, `?style=circle` (the old round balls with the old eyes).
* `/health` now carries `host.slow` (the last 20 slow frames with beat and panel) and `host.slowN`.
* Retired banter lines stay in the files with `when:['retired']` and are listed in `live/content/retired-lines.json`. Nothing was deleted.
* **Stream files:** `live/stream/*` are byte-identical to v10. The freeze detector and `--preset` live only on the stream box; do not overwrite the box's `supervisor.mjs` / `ffargs.mjs` with the ones in this tree. Use the overlay zip (it leaves `live/stream/` out).
* Honest limit: nothing here has run on the real Windows machine or on YouTube.

## 15. v11.3 (11 Dec): the flicker every 10 seconds

A vote or a ballot is shown over several beats of 5 to 12 s. At every beat boundary the stage used to rebuild the panel, the caption and the two host balls from alpha 0, so the owner saw the whole vote panel and both leading balls disappear and come back whenever viewers voted. Fixed in three parts (details in `CHANGELOG.md`):

* Grok's patch (`eaca3a33-v11-flicker-fix.patch`, applied; the one change of mine is that `contIn` also needs the same vote phase as the beat before, so a lobby vote never counts as the continuation of a next-fight vote): vote beats carry `more`; `stage/view.js` reads it as `contIn` / `contOut` and keeps panel, caption and the host balls already on screen at alpha 1 across the boundary.
* One more fix found while testing it: viewers' votes change the two leading countries in the **middle** of a beat, and the host balls jumped between their two slots. `HostFader` (in `stage/view.js`, run by `host/host.js` just before each draw) cross-fades a host ball that moves, goes or arrives. Same effect as Grok's optional item 3.
* Tests: `tools/boundary-probe.mjs` (no browser), `rt-test.mjs --mode flicker` (real host page) and a new section in `test/run.mjs`. Lobby cards still fade at the end of each 12 s beat on purpose: a different card follows.
* `live/stream/*` are still byte-identical to v10.

