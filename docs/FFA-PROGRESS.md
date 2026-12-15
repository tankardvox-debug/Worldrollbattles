# LAST FLAG STANDING: build progress (notes so work survives a cutoff)

Scratchpad: /tmp/claude-0/-home-claude/a158bade-20da-573e-86b4-d29f68212f98/scratchpad
 - backup/ = copy of src/, web/film*.js, balls.js, camera.js, render-film.mjs BEFORE any edit (Thaw originals)
 - base38/ = Thaw seed 38 reference stills (720p, t=3,40,95,200,400,700,1000,1300) + md5.txt, audio-md5.txt (audio 300-318 s)

## Architecture decisions
 - New files: src/ffa-script.mjs (text + key picker + beats), src/film-ffa.mjs (timeline), web/film-ffa.js (FFA scenes + HUD, overrides drawScene).
 - Edited in place with F.mode==='ffa' guards only (Thaw output must stay byte-identical): web/film.js (drawMap owner flags, drawHUD hook), web/balls.js (st.morph flag crossfade), web/film.html (script tag), render-film.mjs (--story ffa), src/audio-film.mjs (--story ffa).
 - Preview: make-ffa-preview.mjs renders ranges of the real timeline and joins them (xfade) with audio ranges.

## Milestones
 - [x] M0 baseline backup + Thaw reference stills
 - [x] M1 sim fit: `node src/cli-ffa.mjs --fit 3000` (sim defaults pass the hard spine for 15% of seeds; no sim retune needed). Candidates: 131, 484, 121, 473, 2659 ...
 - [ ] M2 seed choice final (check film-level key duels)
 - [ ] M3 src/ffa-script.mjs
 - [ ] M4 src/film-ffa.mjs
 - [ ] M5 web renderer FFA mode (film.js hooks, balls.js morph, film-ffa.js)
 - [ ] M6 render-film.mjs --story ffa + stills check
 - [ ] M7 audio --story ffa
 - [ ] M8 preview 15 s + checks + Thaw regression + report
