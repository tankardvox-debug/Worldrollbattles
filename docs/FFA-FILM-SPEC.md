# "LAST FLAG STANDING": long-form free-for-all film, build spec

Read `HANDOFF.md` first (art rules, long-form look-and-feel rules, encode settings, workflow). This file is the spec for the next film.
The Thaw (`src/thaw*.mjs`, `src/film.mjs`, `web/film*.js`, `src/audio-film.mjs`, `render-film.mjs`) is delivered and must keep working and stay reproducible
(seed 38 -> same film). Add an FFA mode next to it (new files or a `mode` switch that defaults to the Thaw); keep backups of anything you edit heavily.

## The scenario (user's words, settled)
"A world free-for-all, every country for itself. Each time a country loses to another, its territory on the map is taken over by the attacker's flag."
The user answered: the winner takes ALL of the loser's territory (its whole realm), not just that one country.
`src/ffa.mjs` (`simulateFfa`) and `src/cli-ffa.mjs` (`--seed N`, `--mc M`) already implement this: 205 realms, one d20 duel between two neighbouring realm rulers,
loser's whole realm is repainted with the winner's flag, no draws (every clash removes one realm), ends when one flag covers the map.
Clash records: `attacker`/`defender` (rulers), `aMembers`/`dMembers`, `front:[a,d]`, `outcome` ('overrun'|'collapse' = attacker wins, 'liberated' = defender wins and takes the attacker's realm),
`changes.captured:[{id,owner,from}]` (ordered nearest the front first), `mods`, `attempts`, `nat`, `winner` ('z' attacker, 's' defender), `scenario` cards per day.

## Deliverable of THIS phase
1. A repeatable way to render the whole film later (`node render-film.mjs --story ffa --seed S ...`), but **do NOT render the full film**.
2. A **15-second preview** mp4 (1920x1080, 30 fps, with audio, under 30 MiB) that shows what the full film will be like (see "Preview").
3. Stills of the preview you checked yourself, plus a short written report: what was built, commands, seed chosen, known issues.
The user must approve the preview before any full render. Do not send files to the user; just report the paths.

## Story / structure (~20 to 25 min)
* Title card "LAST FLAG STANDING", subtitle "A countryball story of every country for itself". One cold-open line from the narrator (the RADIO voice): "Two hundred and five countries. One throne."
* HUD hidden through the title + cold open, fades in after it (same rule as the Thaw).
* 5 acts, cut by realms left (not by fixed days): THE SCRAMBLE (205 to ~130), WARLORDS (to ~60), EMPIRES (to ~20), THE GIANTS (to ~5), LAST FLAG STANDING (final realms). Act cards like the Thaw with a one-line tagline each.
* Items laid out one after another (like `film.mjs`): day captions (narrator, generated from the run: "Day 12. 143 realms remain. Ghana leads with 7 countries."), map conversations (beats), fast "mini" duels for most clashes, ~12 full-treatment KEY duels, finale, THE END card, 20 s SUBSCRIBE card (SUBSCRIBE at the top, empty middle for a YouTube overlay; reuse the existing scenes).
* Key duels are picked automatically from the run by stakes: the biggest realm swallowed, biggest upsets (small realm beats a big one), first natural 20, first realm of 10+ countries, the lead changing hands, the last 2 to 3 duels. Give each generated pre/post lines (no hand-authored per-seed script needed).
* The dynamics of the sim (`--mc`): early game is slow (singletons merging), the end is an avalanche (a giant swallowed in one roll). Keep that drama, but tune `simulateFfa` (clashes per day early, leader tax, underdog bonus) and pick a seed by Monte Carlo so that: it finishes in 38 to 44 days, the lead changes hands several times, no realm holds more than ~40% before the last 6 days, the last duel is between the two biggest realms (each at least ~25% of the map), and the champion is not one of the six most populous countries (an underdog champion is the better story). Total 204 clashes is fixed by the rules.
* Fixed seed choice goes into the notes so it is reproducible.

## Visual changes vs the Thaw (all rules in HANDOFF.md still apply: polandball balls, NEVER a mouth, lowered labels, smooth camera, balls on their own land when talking, readable fast rolls, ending gap short)
* **Map**: every country shows the flag of its realm's ruler (the owner), not its own. On a capture, land crossfades (~1 s) to the winner's flag in a wave that starts at the front and moves outward (never longer than ~2.5 s in total even for a 100-country realm), with a brief flash. Micro-state discs follow the same rule. If cheap, draw realm borders a little brighter than internal borders so empires read as one shape; skip if not cheap.
* **HUD** (after the opening): DAY n / total, REALMS LEFT n, LEADER with its ball, name and country count, a thin bar of the top 5 realms' shares in their flag colours (rest gray), act chip. No cure project, no lab shield, no siege badges, no infection gauge.
* **Duel/mini cards**: both balls are ordinary survivors (no zombie styling). Role colours: attacker warm orange/gold, defender cyan, labels ATTACKER / DEFENDER, with the realm size under the country name ("alone" or "7 countries"); labels sit lower so they never clip the ball. Dice, bonuses, totals, NAT 20 / FUMBLE as in the Thaw (chips: POPULATION, UNDERDOG, OVERSTRETCHED, card name). The result is held on screen at least ~1 s before the contact animation (slower rolls rule). After contact the LOSER ball turns into the winner's flag (its face crossfades to the winner's flag) and the map wave starts.
* **Stamps**: attacker wins "CONQUERED" (or "EMPIRE SWALLOWED" when the loser held 8+ countries, "ROUTED"/collapse on a crushing win); defender wins "COUNTER-CONQUEST". Subtitle: "Ghana takes all 7 countries of Kenya's realm". 
* **Beats (map conversations)**: generated from the run (neighbours reacting to a conquest, a small realm vowing to hold, a giant gloating, bystanders). Country flavour lines for ~30 well-known countries (USA, CHN, RUS, GBR, FRA, DEU, JPN, IND, BRA, ITA, ESP, POL, TUR, CAN, AUS, MEX, EGY, NGA, ZAF, KOR, UKR, SWE, FIN, NOR, NLD, CHE, SGP, NPL, ISL, LUX...) plus generic pools (growl/brave/glad/cheer/fall/tie/nat20/nat1/bystander lines). Tone: light, silly, short (under about 40 characters), never mocking real people, ethnic groups or real tragedies; do not play out real-world conflicts as jokes. Banjo-Kazooie gibberish voices (existing `voices.mjs`). Comment more during the fast rolls (about 1.15 lines per mini plus bystanders), like the Thaw v2.
* **Finale**: the champion's flag floods the world, the champion ball (with its own special design if it has one) gets a crown-free victory moment, narrator line, then THE END and SUBSCRIBE.

## Audio
Reuse `src/audio-film.mjs` (adaptive tension score, voices, dice sfx). Tension for FFA = stakes: rises with the size of the realms in the clash, acts, close duels, the last 6 days; calm montage in the Scramble; urgent in Giants and the final. Add a conquest stinger (a flag-snap / fanfare blip, different from the Thaw's chomp/groan) and a finale theme. Peaks about 0.8, no clipping, 2.5 s end fade.

## Preview (15 s, for the user's approval)
Make it a representative cut, not just the first 15 s of the film: about 3 s title card, about 5 s early game (a quick mini duel or two with the flag swap, a speech bubble, the HUD fading in), about 7 s mid/late game (a big realm swallowed with the wave, EMPIRE SWALLOWED stamp, leader HUD changing). Same engine and audio as the full film. Build it by rendering ranges of the real film timeline (`--from/--to`) and joining them (use `--clip`/`--from`/`--to` support in `render-film.mjs`; audio via `audio-film.mjs --from --to`), with short cross-fades or a clean cut. Check stills before saving the final preview. Name it `out/ffa<seed>/LastFlagStanding_preview15s.mp4`.

## Checks before reporting
* Thaw still renders identically (spot-check a still of seed 38 against `out/thaw38v2/chk/` or a fresh still).
* ffprobe: preview duration 15.0 s +/- 0.1, 1920x1080, AAC audio, size < 30 MiB.
* View real stills at the zoomed conversation, the mini card, a swallow wave and the HUD: no clipped labels, no bubble over a neighbour ball, no mouths, text readable, no blur or pixelation during moves.
* Note the full-film runtime estimate (the sim gives ~204 clashes) and the render time estimate.
