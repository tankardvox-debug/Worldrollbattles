# Zombie Outbreak: day-by-day world-map episode generator (v2: d20 + countryballs)

One seeded outbreak. **One simulated day = one episode** (a 9:16, 1080x1920, 30 fps mp4 with sound).
A random country starts infected; every day infected countries attack their neighbours, a daily scenario card changes the odds,
and the episode ends with an outbreak report (like the reference video's leaderboard).

## Run it
Built and tested on Node 22 with `playwright` (Chromium), `ffmpeg` (libx264 + aac) and the Inter font installed system-wide.

```sh
npm i playwright                    # if not already available
sh scripts/fetch-data.sh            # optional: world.json and web/flags/ are already included

node src/cli-sim.mjs --seed 1 --days 20          # print the outbreak as text (shows every d20 roll and reroll)
node src/cli-sim.mjs --mc 200 --days 100         # pacing report over 200 random outbreaks
node render.mjs --seed 1 --day 5 --res 1080     # render episode "Day 5" of outbreak seed 1 -> out/seed1/day05.mp4
node render.mjs --seed 1 --day 5 --still 38.6,42.6   # PNG stills at those seconds (fast visual check)
node render.mjs --seed 1 --day 5 --scenes 2     # re-render only scene 2, then re-join by running without --scenes
```
Options: `--res 720|1080` (720 is handy for quick previews), `--jobs N` scenes in parallel, `--handle @yourname` (faint watermark), `--noaudio`.
The seed fixes the whole outbreak (patient zero, every roll), so episodes always continue from the previous day.
Use a new seed for a new outbreak.

## The rules (all on screen in the video)
* **Patient zero:** a random country, picked by the wheel of countryballs on Day 1.
* **Attacker:** an infected country that was infected *before* today (a zombie ball). **Defender:** a healthy, unprotected neighbour
  (land border, or a sea route; 93 sea routes cover islands and straits). Each is picked by a spinning **ring of countryballs**; the map shows a reticle hopping over the same candidates.
* **Dice:** each side rolls **one d20**, drawn in the colours of its flag. **If both roll the same number, both re-roll** (as many times as it takes).
  Then bonuses are added to the roll: population (+1 at 10M, +2 at 50M, +3 at 100M), +1 per other infected neighbour of the defender
  (SURROUNDED, max +4), and the day's scenario bonus. Higher total wins; equal totals go to the higher raw roll.
  A natural 20 always wins (a zombie nat 20 is also a COLLAPSE), a natural 1 always loses.
* **Outcomes:** zombies win -> **OVERRUN** (defender infected), margin 15+ -> **COLLAPSE** (also infects one neighbour).
  Survivors win -> **REPELLED**; by 9+ -> **FORTIFIED** (untouchable for 3 days); by 16+ -> **LIBERATED** (the attacking country is cured, only
  once 4+ countries are infected). There are no draws.
* **Countryballs:** every attacker and defender is an animated ball with its flag. Zombie balls are green, stitched and lopsided-eyed; survivors have white angry eyes.
  They look at the dice, sweat or smirk at the rolls, get confused by a re-roll, and react to the result: the zombie lunges and chomps (the defender turns into a zombie),
  gets bonked and dizzy (repelled), bounces off a shield (fortified) or is cured by a syringe (liberated).
* **Daily scenario cards** (14): Nightfall, Mutation, Blood Moon, Airport Leak (one attack by air), Super Spreader (+1 attack), Ferry Chaos,
  Panic & Looting, Radio Blackout, Deep Freeze, Storm Front, Border Lockdown, Military Surge, Vaccine Trials, Quiet Day.
  Picks are weighted so the story neither stalls nor ends too early. They only change which card appears, never the dice.
* **Pacing:** over 200 test outbreaks the world is fully infected after about 45 days (range 41-52); the last 10% is the slow part.
  Episode length grows from about 1:00 (2 clashes) to about 2:00 (7 clashes, shorter clashes). All of this is in `src/sim.mjs` (`tune` object).

## Files
| file | role |
|---|---|
| `scripts/build-data.mjs` | Natural Earth -> `data/world.json` (SVG paths, populations, areas, land borders from shared vertices, sea routes) + copies flags |
| `src/sim.mjs` | the outbreak simulation (seeded, deterministic, d20 rules) |
| `src/timeline.mjs` | turns one day into frame-exact scenes, wheel spins, d20 attempts, camera moves, map events and sound cues |
| `web/render.js` | canvas renderer: `drawFrame(t)` is a pure function of time (map, wheel, stage, stamp, report) |
| `web/balls.js` | countryball drawing (survivor and zombie faces), flag-coloured d20, shield, syringe, comic burst |
| `web/react.js` | countryball reaction state machine (what each ball does at each moment of a clash) |
| `src/audio.mjs` | procedural sound design (wheel ticks, d20 rattle, re-roll buzzer, chomps, bonks, stingers) from the same timeline |
| `render.mjs` | drives Chromium frame by frame, one mp4 per scene, joined with `-c copy`, audio muxed with `-c:v copy` |

## Notes
* 168 countries: Natural Earth 110m minus non-sovereign territories (Antarctica, Greenland, Falklands, Puerto Rico, New Caledonia,
  French Southern Lands, Northern Cyprus, Somaliland, Western Sahara). Kosovo, Taiwan and Palestine are included. Micro-states
  too small for the 110m data (Malta, Singapore, Bahrain...) do not exist in this map; switch to the 50m file for more.
* Populations are Natural Earth estimates. Data: Natural Earth (public domain), flag-icons (MIT).
* The d20 palette is read from each flag's pixels (up to three dominant colours), so every country's die looks different.
* TikTok safe zones: nothing important sits in the bottom ~350 px or the top ~130 px.


> Rebuilt Dec 5 2026 after a container reset: see `docs/REBUILD-NOTES.md` for the layout, the encoder colour path and the backup routine. The Pass the Bomb film is built by `render-film.mjs` (seed 138).
