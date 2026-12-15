// Renders cues to sound without a speaker: the same synth the stream uses, run on an OfflineAudioContext. Used by live/tools/audio-render.mjs (tests, loudness, the listening sample).
import { makeAudio } from './synth.js';
export async function renderCues({ cues, seconds, sampleRate = 44100, bed = true, opts = {} }) {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate), audio = makeAudio(ctx, opts), sorted = [...cues].sort((a, b) => a.at - b.at);
  for (const c of sorted) if (c.kind === 'act' || c.kind === 'mood') audio.play(c, c.at);
  if (bed) audio.bed.fill(seconds + 1);
  // Cues are created in half-second slices, just before they sound (ctx.suspend), the way the live director does. Creating thousands of nodes up front makes the render time grow with the SQUARE of the cue count.
  const STEP = 0.5, HEAD = 0.05, slices = new Map();
  for (const c of sorted) { if (c.kind === 'act' || c.kind === 'mood') continue; const k = Math.floor((c.at - HEAD) / STEP); if (!slices.has(k)) slices.set(k, []); slices.get(k).push(c); }
  for (const [k, list] of slices) { if (k <= 0) { for (const c of list) audio.play(c, c.at); continue; } ctx.suspend(k * STEP).then(() => { for (const c of list) audio.play(c, c.at); ctx.resume(); }); }
  const buf = await ctx.startRendering(), d = buf.getChannelData(0), pcm = new Int16Array(d.length); let peak = 0, nan = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i]; if (!Number.isFinite(x)) { nan++; pcm[i] = 0; continue; } peak = Math.max(peak, Math.abs(x)); pcm[i] = Math.max(-32768, Math.min(32767, Math.round(x * 32767))); }
  window.__pcm = pcm; return { samples: d.length, peak, nan, sampleRate };
}
export function chunk(i, n = 1 << 20) { const a = window.__pcm.subarray(i * n, (i + 1) * n); let s = ''; const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000)); return btoa(s); }
window.AUDIO = { renderCues, chunk }; window.__ready = true;
