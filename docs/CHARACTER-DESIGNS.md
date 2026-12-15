# Countryball character designs: the owner's words, his pictures, and where the code is

**This file is the backup of the designs. If `web/balls.js` is ever overwritten or rebuilt, rebuild the balls from this file.**
Kept in three places: this file with the pictures in `docs/character-refs/`, the zip `countryball-character-designs_BACKUP_*.zip` (in the outputs folder), and the memory notes. A test in `live/test/run.mjs` fails if this file or the pictures go missing.

## The owner's words (verbatim, spelling as sent)

**Thu 10 Dec 2026, 22:50, about the first build of the designs (v11 item 26):**

> they need to look more like their county ball versions, such as attached. the last frame for evberything is wrong and does not account for the other changes (uk has no hat, poland upside own, singapore not a triangle, tueky no hat, usa no glasses, slovakia eyes over path, isreal a ball and nepal not a flag shape. the usa should have bigger sunglasses like this and never have eyes. make sure ALL ther counteyball models follow the community style , change all balls to match and then backup designs to not lose this

(He attached four pictures: the Nepal ball, the USA sunglasses patch, the cross-and-tick body picture, and the expression sheet. They are in `docs/character-refs/`.)
What the "last frame" was: the last picture on each of my contact sheets, a plain ball drawn for comparison. It showed the ball with no design, which he read as wrong. **Contact sheets now never show a plain comparison ball.**

**Earlier request (the project art rules, kept in `docs/HANDOFF.md` and the memory notes):**
UK top hat (slightly bigger, no red on it) + monocle; USA black sunglasses; Poland colours reversed; Slovakia eye patch that is the crest from its flag; Turkey fez; Israel a cube; Singapore a triangle; Nepal its pennant shape with teeth.

## The pictures (in `docs/character-refs/`)

| File | What it shows | What it decides |
|---|---|---|
| `community-shape-reference-x-and-tick.png` | A plain circle with big thick-lined tall eyes, crossed out: "NO PERSONALITY, TOO FLAT". A body a little wider than tall, flatter underneath, with small thin-lined eyes, ticked: "CAN BE GIVEN MORE EXPRESSION, MORE FAITHFUL TO POLAND BALL" | **Every ball in the live show** has the tick body and eyes (the "community style") |
| `expression-sheet-reference.png` | The set of faces ("Most are based off this face, just modifying the eyes") | The face set in `CB.F` in `web/balls.js`; eyes are small, thin-lined, well apart |
| `usa-sunglasses-reference.png` | The USA ball with big black wayfarer sunglasses, grey glints, an arm sticking out past the edge | USA: **big sunglasses, and never any eyes** |
| `nepal-ball-reference.png` | Nepal as its two-pennant flag shape (blue border, red field, moon and sun), angry eyes on the upper pennant, the notch between the pennants is an **open mouth with white teeth** on both jaws | Nepal: the flag shape with the open mouth of teeth |

## The designs, as built (all in `web/balls.js`: `CB.style`, `CB.blobPts`, `CB.DESIGNS`, `CB.DESIGN_SHAPES`)

* **Every ball (community style):** the body is a rounded shape (`CB.blobPts`), 2 R wide and about 0.88 R tall each way, rounder on top, flatter underneath; the flag is squashed with it. Eyes: each 0.47 R wide (`CB.drawEyes` with `community: true`), centres 0.355 R either side, thin-lined. The resting (neutral) eye is a tall oval. White sticker ring and black ring are stroked, so they are even all round.
* **United Kingdom:** black top hat, slightly bigger than a plain one (0.82 R wide, 0.7 R tall, brim 1.18 R), grey band, **no red anywhere on it**, standing on the head; gold monocle with a chain over the right eye.
* **United States:** big black sunglasses wider than the face, grey glints, arms sticking out past the ring. **No eyes are ever drawn** (`noEyes`), whatever the face.
  **Looks to the side (v11.2, 11 Dec, the owner asked: "Does USA look to the side like other balls do? Angle the sunglasses to do that if not").** The other balls' eyes slide toward the gaze (`gx`, -1 left to 1 right; 0.1 R across, 0.08 R up and down); the glasses used to stay fixed. Now they turn: they slide 0.14 R toward the gaze (0.08 R up and down), the lens on the side being looked at is foreshortened (0.82 wide), the near lens is a touch wider (1.06), and the arm on the far side is shorter (x 0.45) while the near arm is longer (x 1.25). Facing front (`gx` 0) they are exactly as before. The code is in the `USA` design in `web/balls.js` (`over(g, R, o)` reads `o.gx`, `o.gy`); the picture is `live/out/characters/USA-looking.png` (made by `tools/characters.mjs`).
* **Poland:** the flag upside down (colours reversed: red over white).
* **Slovakia:** an eye patch over the left eye that is the Slovak crest (red shield, white double cross, blue hills) on a black strap behind the eyes; the right eye stays open.
* **Turkey:** a red fez with a black tassel, standing on the head.
* **Israel:** a cube (the flag on the front face, two flat faces for the top and the side).
* **Singapore:** a triangle (flag red over white).
* **Nepal:** the two-pennant flag shape (drawn from the flag file itself, blue border included), small angry eyes on the upper pennant, and the notch between the pennants is an open mouth with white teeth on the upper jaw (4) and the lower jaw (5). Switch: `?nepalteeth=0`.
* Hats stand above the ball, so ALLY tags, crowns and speech bubbles are lifted above a UK or Turkey ball.

## Switches (live page URL)

`?designs=off` every ball plain (no hats, shapes, glasses); `?nepalteeth=0` Nepal without teeth; `?style=circle` the old round balls with the old big eyes. Films pass no country id and are unchanged: they keep the old circle unless a film sets `CB.style.community = true` and passes an id.

## How to rebuild if it is lost

1. Start from the pictures above and the list above; the numbers in `web/balls.js` (`BLOB`, `DES`, `SHAPES`) are the tuned values.
2. `node live/tools/characters.mjs` draws a sheet per designed country, an overview, and `community-style.png` (his pictures next to the build). Compare with the pictures.
3. `node live/test/run.mjs` has a "V11 ITEM 26" block that checks each design.
