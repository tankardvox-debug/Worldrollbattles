# Countryball world-map videos: handoff guide (shorts + long form)

Everything needed to make more videos in the same style as the **alien invasion series** (short form) and **The Thaw** (long form).
Read this first, then `README.md` (rules of the d20 duel) and the file headers in `src/` and `web/`.

## 0. The two formats

| | Short form (series) | Long form (story film) |
|---|---|---|
| Reference | Earth vs Aliens (45 eps), East vs West war (45), Zombie outbreak (44) | The Thaw (30 simulated days, 5 acts, 23:18, 24 files) |
| Frame | 9:16, 1080x1920, 30 fps | 16:9, 1920x1080, 30 fps |
| Length | one simulated day per episode, 1:20 to 2:30 | one story, ~20 to 25 min |
| Structure | wheel picks attacker/defender, d20 duel, scenario card, end-of-day report | story arc in 5 acts, authored key duels + fast "mini" duels, map conversations, day captions, finale |
| Sim | `src/sim.mjs` (zombie), `src/war.mjs`, `src/alien.mjs` | `src/thaw.mjs` + `src/cli-thaw.mjs` (Monte Carlo seed fit) |
| Timeline | `src/timeline.mjs` | `src/film.mjs` |
| Draw | `web/render.js`, `web/balls.js`, `web/react.js` | `web/film.js`, `web/film-scenes.js`, `web/camera.js`, `web/balls.js` |
| Audio | `src/audio.mjs` | `src/audio-film.mjs`, `src/voices.mjs`, `src/synth.mjs` |
| Render | `render.mjs --mode zombie|war|alien --seed N --day D` | `render-film.mjs --seed N` |

### Release workflow (standing instruction from the user)
**Every new story ships twice: the LONG-FORM film first, then a SHORT-FORM version of the same video.**
0. **Approval step: before the full long-form video is rendered, make a 15-second preview** (title/opening look, the HUD, a conversation, a couple of fast duels, the music mood) with `render-film.mjs --clip 15`, check its stills, send it to the user and **wait for approval**. Only then render the full film.
1. Build and deliver the long-form film (section 4).
2. Only after that, adapt the same story (same seed, same duels, same outcomes) into 9:16 shorts that go on the channel next to the long form.
3. **Every short must be at least 60 seconds** (never under). The pace may be slowed to get there: slower wheel/dice timing (`tempoFor`), longer holds on results, a longer intro/report. If a day is too short, group it with the next story beat instead of padding with filler. Check every finished file with ffprobe: duration >= 60.0 s.
4. A short is a story chunk (typically one simulated day, or a few quiet days together) laid out with the short-form scenes (intro card, wheel, duel, stamp, report), carrying the long-form's recurring characters and captions so it reads as the same video.
5. Deliver the shorts as separate files, in order, each under 30 MiB, after the long form has been sent.
(Older series like the alien invasion were made as shorts only; new work follows the long-form-first rule.)

Pipeline for both: seeded simulation -> frame-exact timeline (pure data) -> `drawFrame(t)` pure canvas function in headless Chromium (Playwright) -> JPEG frames piped to ffmpeg libx264 -> procedural audio from the same timeline (no samples, all synthesised) -> mux.

## 1. Art rules (non-negotiable)

* Classic **polandball** look: flat flag circle, thick black ring, thin white sticker border so it reads on dark panels, plain white angry D-shaped eyes with a slanted flat top. No pupils, no shading, no shadow, no gradients.
* **NEVER a mouth on any ball**, zombies and aliens included. Only Nepal has teeth.
* Zombie ball: flat green wash, pale lopsided sleepy eyes, tiny pupils, stitched scar. Alien-held ball (alien series): slight green tint + antennae (`window.ALIEN_COL`).
* Special designs (all in `web/balls.js`): **UK** top hat (slightly bigger, no red on it) + monocle; **USA** black sunglasses; **Poland** colours reversed; **Slovakia** eye patch that is the crest from its flag; **Turkey** fez; **Israel** a cube; **Singapore** a triangle; **Nepal** its pennant shape with teeth.
* All world countries incl. unrecognised ones: `data/world-full.json` (205), flags in `web/flags/` (flag-icons, MIT). Micro-states are tiny on the map; the long form zooms to them.
* d20 drawn in the colours of the country's flag (palette read from flag pixels). Duel panel stripe colours depend on the series (war: blue and red, never yellow/black).
* UI: dark navy map, flags clipped to country shapes, Inter font, bold white caption bar, all-caps small labels. Labels under balls (country name, ZOMBIE/SURVIVOR) sit slightly LOWER than the ball so they never clip it.
* Progress bars and HUD must never cover other elements. Short form: nothing important in the top ~130 px or bottom ~350 px (TikTok/Shorts safe zones).
* Never reproduce real logos, brand characters or someone's artwork; the ball designs above are the only "costumes".

## 2. The duel (same in every series)

One d20 each, drawn in flag colours. Equal rolls: both re-roll. Then bonuses: population (+1 at 10M, +2 at 50M, +3 at 100M; war uses its own scale), +1 per extra enemy neighbour of the defender (SURROUNDED, max +4), the day's scenario/story modifier. Higher total wins, equal totals go to the higher raw roll. Natural 20 always wins, natural 1 always loses. No draws. Outcome stamps: OVERRUN, COLLAPSE, REPELLED, FORTIFIED, LIBERATED (zombie rules), siege steps for capitals/strongholds.

Story control: the dice are honest, but a **rubber band** (bonus to whichever side is behind a target curve) plus **Monte Carlo seed selection** (`--mc`) keeps the arc on spine: no early steamroll, tension peak mid-late, a win by one siege step on an underdog's natural 20. Pick a seed that fits, never fake a roll.

## 3. Short form recipe (alien-series style)

1. Sim: write/choose a mode (`src/alien.mjs` is the best template: two blocs W/E, beachheads, mirrored event cards, stronghold sieges, win condition on a special target, rubber-band invasion curve). `node src/cli-alien.mjs --mc 150 --days 45` prints the balance report; pick a seed (alien used 319).
2. Add a mode branch in `src/timeline.mjs`, `render.mjs`, `src/audio.mjs`, `web/render.js` (README bottom).
3. Preview: `node render.mjs --mode alien --seed 319 --day 5 --clip 10` (10 s render) or `--still 38.6,42.6` (PNG stills). Inspect stills before a full render.
4. Full series: `SEED=319 sh render-alien-all.sh` (resumable, one mp4 per day, `--mib 26` keeps each under 30 MiB). Zombie/war equivalents: `render-all.sh`, `render-war-all.sh`.
5. Deliver each episode as its own file, in order (Day 1 first), each with a one-line caption. Do not send the code.
6. Each series gets its own intro jingle and look so it feels original (the user asked for original details, different animation, different stripe colours).

## 4. Long form recipe (The Thaw style)

**Story spec to agree before building** (ask only if truly unclear): premise, origin country, 3 to 5 hope countries who must hold, a traitor/twist, 5 acts over ~30 days, 12ish authored key duels, target curve (peak share ~55-60% around day 18 to 22), win by one siege step.

Build steps:
1. `src/thaw.mjs` is the template: `ACTS`, `KEYS` (authored duels with the *shape* of the result, rejection-sampled from real d20 pairs), `targetShare(d)` curve, `K_PLAN` (clashes per day), `simulateThaw(world,{seed})`. Copy it for a new story and keep the returned `run` shape (`days[].clashes[]`, `peak`, `ended`, `keysFailed`).
2. `src/cli-thaw.mjs`: `fit(run)` scores a seed against the spine; `node src/cli-thaw.mjs --mc 3000` lists the best seeds. The Thaw used seed 38 (251 of 3000 seeds fit). It also requires 10 to 18 late infections after day 22 so fast rolls keep taking countries to the end.
3. `src/thaw-script.mjs`: all written text (act titles, day captions, 12 key duel dialogues, map conversations `BEATS`, reaction lines `CHAT`, finale). Speakers are country ids; `z:true` = already infected.
4. `src/film.mjs`: builds the frame-exact film. Items are laid out one after another, each as long as it needs (never squeezed into fixed windows): title card, act cards, cold-open town scene, day captions, map conversations (`itemBeat`), mini duels (`itemMini`), key duels (`itemKey`), fall/zombie moments, finale, END card, SUBSCRIBE card.
5. `web/film.js` + `web/film-scenes.js`: pure `drawFrame(t)`. Segment types include title, act, town, beat, mini, key, transit, finale, end, subscribe.
6. `render-film.mjs` is wired to `simulateThaw`; for a new story add a `--story` switch (sim + script + cli).
7. Test cheaply: `node render-film.mjs --seed 38 --still 5,70,140`, `--clip 60`, then the full render (~63 min for 23 min of film with 2 jobs). Always look at stills at the zoomed conversations, the minis, the ending.

### Long-form look and feel rules (all from user feedback)
* Layout 1920x1080: HUD strip 0-96, map 96-930, story caption bar 930-1080. **The HUD stays hidden through the opening scene and fades in only after it** (`F.hudT`).
* Camera: van Wijk & Nuij smooth zoom/pan (`web/camera.js`), smootherstep easing, speed caps (pan <= 820 px/s, zoom <= 0.85 ln/s) so nothing whips, blurs or pixelates; zoom ladder [1.1, 1.7, 2.6, 4.0, 6.0] x base; flag textures use a mip chain; static grain only.
* **Conversations on the map**: zoom in so every talking ball sits on its own country (never Finland inside Russia); balls anchor at their country centre with a radius of 60 to 70 px (shrinks if tight); speech bubbles slide sideways so they never cover a neighbour ball.
* **Fast "mini" rolls** (montage duels): each shows both rolls, the totals, and holds the result at least ~1 s before the zombie lunges. Countries comment and react often (about 1.15 comments per mini plus bystander balls elsewhere on the map; a forced comment after two quiet minis). Some NAT 20 / FUMBLE text pops.
* **Voices**: Banjo-Kazooie-style gibberish, formant-synth blips, each country borrows consonants/vowels/melody/speed of its own language family (`src/voices.mjs`). Radio voice for broadcasts.
* **Music is adaptive**: a tension curve per segment (calm exploration, urgent fights, outcome stingers, risers, finale/end/subscribe themes). Tempo grid bpm = 64 + 64 x tension, quantised in 8s with hysteresis; layers gated by tension. Master peaks about 0.8, RMS about -18 dB, 2.5 s end fade.
* **Ending**: short gap (about 3 s) after the last conversation, then THE END card, then a 20 s SUBSCRIBE screen with "SUBSCRIBE" large at the top, small balls in the corners and **the middle left empty** for a YouTube end-screen overlay; fades to black over the last 1.4 s.
* Longer is fine ("no limit, whatever is best for the viewer"); keep pacing readable over density.

### Encode and delivery
* x264 `-preset medium -tune animation -crf 26 -maxrate 6000k -bufsize 12000k`, bt709 tv range, 30 fps; AAC 128k stereo 44.1 kHz.
* Render in ~30 s chunks that never straddle a day boundary (resumable), then pack whole days into parts <= 27.5 MiB (`--mib 27.5`) so every file stays under the **30 MiB send limit**. Name parts `The-Thaw_{NN}_{Day(s)}-...mp4`, last one `..._Finale.mp4`.
* Send each part separately with SendUserFile, in order, then one short summary. No generator code with episodes.

## 5. Workflow rules that came from the user

* "Ignore usage just do the job." Do not warn about cost; build the full thing.
* Make the full series/film when asked (every episode, each its own video, in order).
* First reply: one sentence of what you are about to do, then start; keep a task list; last task is checking the work (look at stills and the encoded output).
* Do not ask questions that can be decided from this guide; ask only when a decision is truly open (the free-for-all scenario is open: when a country loses, does the attacker take the defender's whole realm or only that country? Do not start it until the user answers).
* Keep each new series visually and audibly distinct (jingle, stripe colours, event cards) but in the same ball art.
* The user is on the free plan: no scheduled tasks, browser or computer control.

## 6. Environment checklist

Node 22, `npm i playwright` (Chromium preinstalled in the cloud workspace; do not run `playwright install`), ffmpeg with libx264 and aac, Inter font installed. `node_modules` may be a symlink to /opt/npm-tools/node_modules. `sh scripts/fetch-data.sh` re-downloads Natural Earth + flag-icons if `data/` or `web/flags/` are missing. `scripts/build-full.mjs` builds `data/world-full.json` (205 countries incl. micro-states and unrecognised ones). Pip/npm work; other network access is allowlisted.

## v11 addendum (10 Dec 2026)

v11 is built from v10 (backup zip made first). See `CHANGELOG.md`. Item 26 re-incorporates the country designs listed in section 1 (art rules): they are now **in `web/balls.js`** (`CB.DESIGNS`, switch `CB.designs`), drawn only when the caller passes the country id (the live stage does; the films do not). `live/stream/*` untouched.

**v11.1 (10 Dec, 22:50 feedback):** every live-show ball is now drawn in the community style (a body a little wider than tall, small thin-lined eyes); USA has big sunglasses and never any eyes; Nepal is its flag shape with an open mouth of teeth. The designs, the owner's words and his four pictures are backed up in `docs/CHARACTER-DESIGNS.md` and `docs/character-refs/`. The art rule "never a mouth, hat or prop" no longer holds for these eight countries (the owner's own designs).

**v11.3 (11 Dec, the flicker every 10 seconds):** a vote or ballot that goes on in the next beat now keeps its panel, caption and host balls on screen across the boundary (Grok's two-file patch plus `HostFader`, see `CHANGELOG.md` and `README-LIVE.md` section 15). If the owner reports flicker again, run `node live/tools/rt-test.mjs --mode flicker` and `node live/tools/boundary-probe.mjs` first: they name the beat pair and the thing that jumped.

