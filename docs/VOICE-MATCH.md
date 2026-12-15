# Ball voices: matching the old films (6 Dec 2026, round 3)

## Why this exists
The user rejected two rebuilds of the live voices ("not close enough", "too robotic") and asked: *listen to what you did before you lost all the data, make that sound, take a sound clip and keep running tests until it is the same.*

## What the "old" sound is, and what survives
* **Not** `src/voices.mjs`: that file was rebuilt on 5 Dec after the container reset (see `docs/REBUILD-NOTES.md`), so it is a copy of a copy.
* The only true record of the pre-loss voices is the audio of two preview clips: `refs/pass-the-bomb_preview15s.mp4` and `refs/the-cod-wars_preview15s.mp4` (voices, music and effects mixed together). The audio was extracted to mono 44.1 kHz WAV and measured.
* I cannot hear. "Listening" here means measuring: spectrograms, frame-by-frame pitch, per-blip timing, band energies. Whether it SOUNDS the same is for the user's ears.

## What the clips show (clean, voice-only stretches, mostly Pass the Bomb 1.9-3.5 s and 5-8 s, Cod Wars 9-14 s)
| Measure | Old films | Rounds 1-2 (rejected) | Round 3 (now) |
|---|---|---|---|
| Blip | one smooth, sustained "bwip" per syllable, 60-85 ms, 15-40 ms gaps, no noise | 40-50 ms grunts with breath noise and puffs | about 75 ms, no noise at all |
| Envelope | rise about 10 ms, short hold, release about 25 ms | fast attack, quick fall | attack 7 ms, release 26 ms |
| Pitch of the voices | 160-450 Hz (deepest about 160-200, most 250-430) | 86-440 Hz bodies, deep ones far lower | bodies 135-391 Hz (151-435 after round 3b), no note above about 640 Hz |
| Swoops | about 4 in 10 blips slide 2.7-4.9 semitones, mostly up, S-shaped (hold, slide, hold); the rest hold their note | bend inside every grunt | 20-75 percent of blips swoop 2.4-5.6 semitones, up 60 percent (down for Russia, up for question-tune countries) |
| Note steps between blips | about 4 semitones on average, with some jumps of 7-9 | big leaps | 2.3 to 7.5 semitones depending on the country |
| Spectrum (share of energy) | strong 250-2500 Hz, 2.5-4 kHz about 18 dB down, above 4 kHz about 40 dB down | hiss above 5 kHz | 2.5-4 kHz about 18 dB down, above 5 kHz 25 to 76 dB under the voice band |
| Balance, 1-2.5 kHz against 0.1-1 kHz | -6.9 dB | -12 dB | -7.1 dB |
| Speed | about 10 blips a second inside a phrase, about 7.5 with pauses | 9 to 14 a second | 4.3 to 9 a second (slowed after "it's too fast") |

Recipe that reproduces it: a pulse wave (harmonic h has strength sin(pi h width)/h, only 14 harmonics, which gives the steep fall above 4 kHz) through three band-pass vowel filters (Q 6, 8, 10; gains 2.0, 1.8, 1.5), a soft envelope, an S-curve pitch line per blip, no noise anywhere (breath, puffs and growl were removed on purpose: the user's 23 Nov note said "avoid sharp radio-static noises, make them smoother").

## What stays from the earlier requests
Each country keeps its own throat inside the old sound: body pitch (Russia 135 Hz with a deep chest and a falling tune, Germany 163, the USA 190, the UK 276 with a thin "reed" pulse, Japan 328, Malta 356), formant size, pulse width (reed 0.2, buzz 0.27, grunt 0.3, soft 0.38, hollow 0.45), scale, leap size, swoop share and direction, nasal hum, rolled Rs, vibrato, and a rhythm per style (`RHYTHM` in `voices.js`). The ball bop still uses the same syllable times as the audio.

## How to re-measure (the loop used)
* `node live/tools/voice-lab.mjs --tag X [--countries VNM,PRT] [--lines "Oh. Is it meant to tick like that?|It is warm."]` renders the voices on their own (WAV, M4A, spectrogram, note and speed table).
* The comparison scripts were throw-away Python in /tmp (frame pitch tracker, per-blip detector, band-energy table, LPC formants). The numbers above are the result; `live/test/run.mjs` (VOICES section) and `node live/tools/audio-render.mjs --check` (VOICES ON THEIR OWN) now guard the important ones: swoop share and size, note steps, pitch range, no hiss above 5 kHz, level, no clipping.
* Tuning knobs: `LOUD`, `FQ`, `FG`, `CH0` at the top of `makeAudio` in `live/audio/synth.js`; `SYL_CHARS` and `MAX_SPS` (pace), `glide`/`up` per style, `bodyHz` and `PULSE_W` in `live/audio/voices.js`.

## Limits (be honest about these)
* The clips have music under the voices, so only clean stretches of about 20 blips could be measured. Exact formant frequencies could not be read reliably through the music.
* Which country spoke at which moment in the old films is known only from the on-screen bubbles; the old films had a different pitch per country at random, the live game has a cast (Russia deep, UK high), so individual countries will not match the old ones one for one.
* Nobody has heard it. The A/B file `voices_*_OLD_vs_NEW.m4a` is for the user to judge.
* Pace was cut to about 65 percent of round 2 after "it's too fast"; it is one constant (`SYL_CHARS`, `MAX_SPS`) if it needs another nudge.

## Round 3b: the user's notes on the old-vs-new clip (6 Dec, 13:36)
The user relayed a description of how the new voice differed from the old one when played side by side: too deep and chesty (wanted lighter, forward in the mask, slightly nasal, brighter, a smile), a flatter and more grounded pitch (wanted a wider range, bouncy upward inflections at phrase ends, quick jumps on stressed words), an even pace (wanted snappier, staccato, filler words rushed, key words punched, speed varying inside a line), a deadpan read (wanted upbeat, slightly frantic energy) and soft consonants (wanted crisp p, t, k, b, d). It is written for a human voice actor, so each point was translated into synth settings:
* **Lighter and forward:** body pitches lifted by 2 semitones (151 to 435 Hz, Russia 151, Germany 183, the USA 213, the UK 309, Japan 364, Malta 396), no note more than 5 semitones under its body pitch (the first round let notes fall to a whole octave under, which is where the chest weight came from), chest path and sub-octave halved, the low formant quieter (gain 1.55) and the upper two louder (1.7, 1.3), a nasal lift (every voice has at least 0.16 nasal; it is a bump at about 1 kHz, not a hum down at 280 Hz), formants 5 percent higher, source 10 percent brighter. Measured against the clip: the 400 Hz to 2.5 kHz bands are within 2 dB of the clip's; energy at 2.5 to 4 kHz is 5 dB brighter than the clip, so a gentle 4.2 kHz ceiling was added (nothing is sharp).
* **Pitch range and inflection:** the tune span is 20 percent wider; every phrase end (comma, full stop, question mark, end of line) lifts with an upward swoop of 3 to 5.5 semitones (80 percent of the time; Russia 40 percent so it still falls like a bear); a key word (5 letters or more, or ending with ! or ?) jumps 2 to 4 semitones and swoops up more often; filler words ("the", "it", "to", "is" ...) are mumbled 1.2 semitones lower. The "deadpan" countries (Japan, Finland, Denmark, the Vatican) got a wider span and swoops.
* **Pace:** the overall pace stays at the slower setting the user asked for ("it's too fast"), but inside a line the filler words take 40 percent less time, key words 30 percent more (half that for the flat voices), and blips are shorter (about 60 ms): snappier, not faster.
* **Tone:** the same brightness, nasal lift, more swoops and bigger jumps give the "smile" and the upbeat, slightly frantic bounce. There is no way to synthesise intent, so this is the closest set of settings.
* **Consonants:** p, t, k, b, d, g now start with a 2 ms attack, an extra 35 percent of loudness that settles in 25 ms, a faster mouth-shape sweep (11 ms) and a tiny pitched pop (a 10 ms triangle burst at 700 Hz for b/p, 2.3 kHz for d/t, 1.5 kHz for k/g). All tonal: still no noise anywhere, because the user's 23 Nov note was "avoid sharp radio-static noises".
* **Guarded by tests:** fillers rushed and key words held, key words higher, phrase ends lift, nothing deep (`live/test/run.mjs`), and no hiss above 5 kHz (`audio-render.mjs --check`).

