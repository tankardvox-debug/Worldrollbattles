# Live game build spec for Claude (World Roll Battles)

Build a live countryball simulation that Atlas will run in Chromium on a Linux box (Xvfb) and stream to YouTube with ffmpeg. Invests owns the channel. You are not streaming anything. Deliver a finished, self-contained page that can run a 3-hour show unattended, with or without chat, and match the channel's films (The Thaw, The Great Divide): dark navy world map, circular flag-balls, bold captions, live dice.

Working title on screen: **World Roll Battles LIVE: Chat Picks, d20 Decides**.

## 1. Tech

One folder of static files. No build step, no npm, no paid services, no runtime network or CDN calls. Bundle all flags locally. Serve with `python3 -m http.server 8080` (document this in the README). Lock the layout to **1920x1080** at **30fps** (full-window canvas or a fixed 1920x1080 DOM stage, no scrollbars, no cursor needed once running). Start automatically on load. Chromium will use `--autoplay-policy=no-user-gesture-required --window-size=1920,1080`.

Survive **3+ hours** and several tournaments with no memory leak or hitching. Reuse nodes and canvases. Keep only a compact fight log (last 30 plus a summary) and a capped chat buffer. Use `requestAnimationFrame` and keep running in the background by default (put `?nofreeze=1` in the README for the stream machine).

Drive every roll, pick and event from a deterministic PRNG (for example mulberry32) and a 32-bit seed. Show the seed in small type, such as `Run seed: 18427291`. A new run always gets a new seed (`crypto.getRandomValues`, or `?seed=`). This proves each stream is a fresh run.

URL parameters: `?mode=live` (default) or `?mode=test`; `?seed=18427291`; `?speed=8` (default 8 in test, 1 in live); `?events=http://localhost:8787/events` (default; also accept `./events.json`); `?mute=1`; `?nofreeze=1`.

**Test mode** speeds the show so a full 32-country tournament finishes in about 2 minutes, with an 8-second pre-show, and still hits every beat: vote board, first fight, rules card, a big fight, a re-hook, the finale, auto-restart. Test-only keys: `R` new run, `Space` pause, `F` skip to the next fight. Live mode ignores them.

## 2. Game

**v1 is one mode: Last Flag Standing.** Draw 32 countries from a bundled roster of about 200 (UN members plus a few widely recognised states). Use British English names and generous aliases (`UK`, `Britain`, `United Kingdom`, `USA`, `US`, `America`, `South Korea`, `ROK`). Put them in `data/countries.json` with `id`, `name`, `aliases`, `region`, `flag` (local path) and a `notable` flag for well-known countries. Extra modes (region wars, a full alliance ruleset) can wait. In v1, an alliance is only a rare re-hook: two neighbours stand together for one fight.

**Rules**, same as the films: each side rolls one d20, highest total wins, ties both roll again. During a fight, chat may grant **one +1 boost** to a side, once per viewer per fight, shown on the roll (`12 + 1 chat boost`). After the first real fight, show the rules once as an 8 to 10 second graphic over the live map. Never show a rules or title card before the first fight, and never show the rules again.

**A run, in order:** (1) Cold open, under 10 seconds live: full-width map and one spoiler-free caption of under eight words (for example "Chat picks. The dice decide."). No black screens, no logo on its own, no empty wheel. If this session already has a winner, flash their flag for 2 seconds as "Last run's winner". (2) Entry votes, 2 minutes live and 8 seconds in test: chat names the field. Show a countdown, the top votes and slots filled. If chat is quiet, wait 20 seconds live (8 in test) then fill remaining slots from the seed, mixing notable and lesser-known countries. Never stall. (3) First fight before 0:45 of live run time (sooner in test), featuring a notable country or the current vote leader. (4) Named acts, labelled over the live map, never on a plain black card: Opening Votes, First Strikes, The Midfield, Last Eight, The Final. (5) Knockout until one remains. The winner takes the loser's place on the map. Always show a **countries left** count and a compact elimination list. (6) Finale: full last fight, then a winner screen (winning ball and flag, final map, the result, "Who would you have backed?", "New round starting"). Hold 20 to 30 seconds (about 5 in test), then **start a new run automatically with a new seed**. Keep going until the browser is closed. Several complete tournaments per 3-hour stream is intended.

**Pacing and re-hooks.** Minor fights last 15 to 25 seconds (abbreviated dice, stamp, map update). Notable countries, upsets, last stands and the last eight last 45 to 75 seconds (full dice, close-up balls, eye-shape reactions, a speech-bubble caption). After the first fight, do not replay a long wheel or menu. Something must change at least every 10 seconds. Every 2 to 3 minutes of live time (scale with `speed` in test), add a re-hook: an upset, a comeback, a one-fight alliance, a "if this falls, nothing stands between X and Y" caption, or a teaser for the next notable country. End each act on a cliffhanger. Do not show who will win the run.

## 3. Chat interface

Atlas's script, not this page, talks to YouTube. The page only polls a local source about once a second.

**GET** `http://localhost:8787/events?after=<cursor>` (or the `?events=` URL). If the request fails, keep running and pick at random. Expected JSON: `{ "cursor": 42, "events": [ { "id": "abc", "ts": 1733420000000, "user": "Ada", "userId": "UC123", "text": "!vote Spain" } ] }`. Deduplicate by `id`. Also accept a static `events.json` with the same shape.

**Commands** (case insensitive, punctuation ignored): a country name on its own, or `!vote Spain`, fills an entry slot and can later request that country as a soon fighter if it is still in. During a fight, `!vote Spain` or `!boost Spain` applies the +1 if that country is fighting. One vote per `userId` per window (entry window or one fight). Unknown text is ignored and never shown.

Show the **top five tallies** during the vote window, and a smaller "boosting: Spain 4" note during fights. Credit the picker by display name ("Spain, picked by Ada"). If several people voted for it, credit the first and show "+12 others". A down endpoint or empty events must still produce a complete, seeded run.

Never render raw chat, only parsed country names and display names. Run names through a bundled blocklist of slurs and abusive words; if a name fails, show "Viewer". Strip URLs, emoji spam and control characters. Cap names at 24 characters. Include a tiny **test feeder** (short Python 3 or Node, stdlib only) that serves `/events` on port 8787, plus example `curl` commands in the README.

## 4. Look

Match the channel, not a generic box. Dark navy map, full 16:9, action filling the frame. No vertical phone panel, no blurred side bars, no tiny battlefield in empty space.

**Countryballs have eyes only: no mouths, no limbs, no arms, no hats, no props.** They are spheres filled with the **correct official flag**, with two white eyes and dark pupils. Emotion is eye shape only (angry, worried, determined, sad), plus speech bubbles and captions. No guns, blood or gore. A loss is a sad-eyed ball, a falling flag, and a stamp such as `OVERRUN` or `HOLDS`.

Large, readable type at 1080p (body at least about 32px, stamps and scores much larger). High contrast, British English, no em dashes (use commas, colons or hyphens). If money ever appears, use £.

Persistent corner chrome, kept compact: **WORLD ROLL BATTLES**, title **Chat Picks, d20 Decides**, the run seed, countries left, and a **Next battle in 0:12** timer. Every 15 minutes of live time, an 8-second lower-third: "Subscribe so you don't miss the next run." Do not cover the dice as they land. Use film-style stamps (`OVERRUN`, `HOLDS`, `WINS`) and roll lines such as `14  vs  9`. Bundle flag SVGs or PNGs locally and list the source and licence in the README (public domain or CC, no runtime fetch). Wrong flags are a fail. Check UK, USA, Japan, South Korea, China, Turkey, and any flag with a canton or emblem at large size.

## 5. Audio

Royalty-free and Content ID safe. Prefer **original Web Audio** (a procedural bed, dice clack, short whoosh, stamp, a small victory sting). Do not bundle well-known songs, "style of" tracks, or anything from the films. If you add a file, it must be original or clearly licensed, with the licence named in the README. Keep music low (about 0.15 to 0.2) and effects clearer (about 0.5), with no clipping. Loop the bed cleanly for hours. `?mute=1` silences everything. Document the Chromium autoplay flag.

## 6. Policy and safety

This must be a genuine live, interactive show, never a looped recording. Each run differs (new seed, new field, new rolls, and chat can change who enters). Do not precompute a fight script and play it back, and do not go 24/7 on one repeating clip. On-screen lines should react to the actual roll and countries, not a fixed template with only the names swapped. Keep it non-graphic. No AI labels in the UI.

## 7. Deliverables

1. The runnable folder: `index.html`, CSS/JS, `data/countries.json`, `flags/`, any original audio, and the events test feeder.
2. A README: how to serve it, the recommended Chromium command, how to start a fresh run, how to force a seed, how to feed test chat events, and how to point `?events=` at the local endpoint.
3. A **2-minute test-mode checklist** in that README, in order: load test mode; confirm 1920x1080 and a visible seed; confirm auto-start; fire three test votes and see them on screen and credited; watch the first fight then the one-time rules card; confirm a minor fight is short and a notable fight is longer; confirm a re-hook caption; skip to the finale; confirm the winner screen and an automatic new run with a **different** seed; confirm mute; confirm that with the events server stopped the game still finishes a run; confirm memory stays stable after two full test tournaments.

Build v1 tight and reliable. A clean 32-country loop that can run for hours beats an unfinished pile of extra modes.
