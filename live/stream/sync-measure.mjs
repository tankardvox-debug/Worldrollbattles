// MEASURING SOUND AGAINST PICTURE from a recording of the sync-test page (?synctest=1: a white flash and a 1 kHz beep at the same instant every 2 s).
// Pure functions, so they are tested without a stream: flash times from the video's brightness, beep onsets from the audio's loudness, then the median gap between each beep and its flash.
export const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

// frames: [{ t, y }] brightness (0..255) of each video frame; the flash is white on black, so the rising edge through 125 is the flash
export function flashTimes(frames) { const out = []; let prev = frames.length ? frames[0].y : 0; for (const f of frames) { if (prev < 125 && f.y >= 125) out.push(f.t); prev = f.y; } return out; }

// samples: Float32Array or number[] of mono audio at `rate` Hz; the beep is the first moment in each loud stretch where the 5 ms level crosses a fifth of the loudest
export function beepTimes(samples, rate) {
  const win = Math.max(1, Math.round(rate * 0.005)), n = Math.floor(samples.length / win), lv = new Float32Array(n); let max = 0;
  for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < win; k++) { const v = samples[i * win + k]; a += v * v; } lv[i] = Math.sqrt(a / win); if (lv[i] > max) max = lv[i]; }
  if (max < 0.01) return []; const th = max * 0.2, out = []; let on = false, quiet = 0;
  for (let i = 0; i < n; i++) { if (lv[i] >= th) { if (!on && quiet >= 40) out.push((i * win) / rate); on = true; quiet = 0; } else { quiet++; if (quiet >= 40) on = false; } }   // 40 windows = 200 ms of quiet ends a beep
  if (n && lv[0] >= th && out.length === 0 && quiet === 0) { /* the recording began inside a beep: skip it */ }
  return out;
}

// pair every beep with the nearest flash (within 1 s) and take the median of beep minus flash: positive = the sound is LATE, negative = the sound is EARLY
export function soundOffset(flashes, beeps) {
  const gaps = []; for (const b of beeps) { let best = null; for (const f of flashes) if (best === null || Math.abs(b - f) < Math.abs(b - best)) best = f; if (best !== null && Math.abs(b - best) < 1) gaps.push(b - best); }
  return { pairs: gaps.length, offset: median(gaps), spread: gaps.length ? Math.max(...gaps) - Math.min(...gaps) : null };
}

// DO THE SOUND AND THE PICTURE OF A RECORDING STAY TOGETHER? (the pace test's check; pure, so it is tested without a stream)
// vp, ap = the presentation times (seconds) of every video and audio packet. The two streams are compared up to a COMMON CUT-OFF, the last moment at which both were still being recorded:
//   * they start together (the first packets are within `startTol`),
//   * up to the cut-off neither has a hole longer than `holeTol` (a frozen picture or a dropout in the sound),
//   * and what is left after the cut-off, the SHUTDOWN TAIL, is only reported: when ffmpeg is told to stop, the sound stream is flushed a moment before the picture (about 1 s was seen on a real run), which says nothing about sync.
//     It only fails if the sound stops more than `tailMax` seconds before the picture, or after it by more than `tailTol`.
// (Whether the sound is LATE against the picture is measured by sync-check.mjs, from a flash and a beep; this check cannot see that.)
export function avTogether(vp, ap, { startTol = 0.3, holeTol = 0.25, tailMax = 2.5, tailTol = 0.3 } = {}) {
  const v = vp.filter(Number.isFinite).sort((a, b) => a - b), a = ap.filter(Number.isFinite).sort((x, y) => x - y);
  if (v.length < 2 || a.length < 2) return { ok: false, why: 'no video or no audio packets', startGap: null, cut: null, holeV: null, holeA: null, tail: null, checks: { start: false, holes: false, tail: false } };
  const vStart = v[0], aStart = a[0], vEnd = v[v.length - 1], aEnd = a[a.length - 1], cut = Math.min(vEnd, aEnd);
  const hole = (x) => { let m = 0; for (let i = 1; i < x.length && x[i] <= cut; i++) m = Math.max(m, x[i] - x[i - 1]); return m; };
  const startGap = aStart - vStart, holeV = hole(v), holeA = hole(a), tail = vEnd - aEnd;   // tail > 0: the sound ended first
  const checks = { start: Math.abs(startGap) <= startTol, holes: holeV <= holeTol && holeA <= holeTol, tail: tail <= tailMax && tail >= -tailTol };
  return { ok: checks.start && checks.holes && checks.tail, startGap, cut, holeV, holeA, tail, vEnd, aEnd, checks };
}

