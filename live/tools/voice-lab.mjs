#!/usr/bin/env node
// VOICE LAB: renders the same two lines in a list of countries' voices (voices only, no bed), measures each voice, writes a WAV, an AAC copy and a spectrogram.
//   node live/tools/voice-lab.mjs [--tag new] [--countries RUS,GBR,...] [--lines "first line|second line"] [--out live/out/voices]
// The measurements stand in for ears: mean pitch, pitch range, syllables per second, brightness (spectral centroid). Whether it SOUNDS right is for a person to judge.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
import { speech } from '../audio/cues.js';
import { setRoster, voiceOf, typeTimeOf, syllablePlan, syllableTimes } from '../audio/voices.js';
import { renderOnPage, wavBuffer } from './audio-lib.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]] : a), []));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), tag = args.tag || 'new', out = path.resolve(ROOT, args.out || 'live/out/voices'); fs.mkdirSync(out, { recursive: true });
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'live/content/countries.json'), 'utf8')), byId = Object.fromEntries(roster.map((c) => [c.id, c]));
setRoster(roster);
const IDS = String(args.countries || 'RUS,GBR,USA,DEU,FRA,ITA,JPN,CHN,BRA,IND,AUS,MEX,NGA,NOR,MLT,ISL').split(',');
let LINES = [{ text: 'Right then, shall we begin this fight?', dur: 2.7 }, { text: 'Who is brave enough to roll against me?', dur: 2.8 }], SLOT = 6.4;
if (args.lines) { LINES = String(args.lines).split('|').map((t) => ({ text: t.trim(), dur: Math.max(1.4, t.trim().length * 0.075) })); SLOT = LINES.reduce((a, l) => a + l.dur + 0.4, 0) + 0.8; }   // --lines "first line|second line": say your own lines (used to compare against the old films)

const cues = []; IDS.forEach((id, i) => { let at = i * SLOT + 0.2; for (const l of LINES) { speech(cues, [{ at, dur: l.dur, text: l.text, side: 'a' }], () => id); at += l.dur + 0.4; } });
const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-v-')), log: () => {} }), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); await page.goto(`http://127.0.0.1:${bridge.port}/live/audio/offline.html`); await page.waitForFunction(() => window.__ready === true);
const total = IDS.length * SLOT + 1, r = await renderOnPage(page, cues, total, { bed: false }); await browser.close(); bridge.close();
const pcm = new Int16Array(r.pcm.buffer.slice(r.pcm.byteOffset, r.pcm.byteOffset + r.pcm.length)), SR = r.sampleRate;
fs.writeFileSync(path.join(out, `voices-${tag}.wav`), wavBuffer(r.pcm, SR));

// ---- measurement: autocorrelation pitch on 45 ms frames every 10 ms, voiced frames only (signal averaged down to 11 kHz first, so it is fast)
const DS = 4, SR2 = SR / DS, sig = (() => { const o = new Float32Array(Math.floor(pcm.length / DS)); for (let i = 0; i < o.length; i++) { let a = 0; for (let k = 0; k < DS; k++) a += pcm[i * DS + k]; o[i] = a / DS / 32768; } return o; })();
const F = Math.round(0.045 * SR2), H = Math.round(0.01 * SR2), LO = Math.floor(SR2 / 900), HI = Math.floor(SR2 / 70);
function f0Of(fr) { let e = 0; for (const v of fr) e += v * v; if (Math.sqrt(e / fr.length) < 0.01) return null;
  // normalised autocorrelation (so long lags are not penalised), then the SMALLEST lag that is nearly as good as the best one (so a low voice is not read as its own harmonic)
  const r = new Float32Array(HI + 2); let best = 0; for (let L = LO; L <= HI; L++) { let a = 0, x = 0, y = 0; for (let i = 0; i + L < fr.length; i++) { a += fr[i] * fr[i + L]; x += fr[i] * fr[i]; y += fr[i + L] * fr[i + L]; } r[L] = a / (Math.sqrt(x * y) || 1); if (r[L] > best) best = r[L]; }
  if (best < 0.55) return null; for (let L = LO + 1; L < HI; L++) if (r[L] >= best * 0.88 && r[L] >= r[L - 1] && r[L] >= r[L + 1]) return SR2 / L; return null; }
const rows = IDS.map((id, i) => { const a = Math.floor((i * SLOT) * SR2), b = Math.floor(((i + 1) * SLOT) * SR2), f = [], en = []; let cs = 0, cn = 0;
  for (let p = a; p + F < b; p += H) { const fr = sig.subarray(p, p + F), v = f0Of(fr); if (v) f.push(v); let e = 0; for (const s of fr) e += s * s; en.push(Math.sqrt(e / F));
    if (v) { let num = 0, den = 0; for (let k = 1; k < fr.length; k++) { const d = fr[k] - fr[k - 1]; num += d * d; den += fr[k] * fr[k]; } cs += Math.sqrt(num / (den || 1)); cn++; } }
  f.sort((m, n) => m - n); const q = (u) => (f.length ? f[Math.min(f.length - 1, Math.floor(u * f.length))] : 0), sy = cues.filter((c) => c.kind === 'blip' && c.who === id).length, act = en.filter((v) => v > 0.004), rms = Math.sqrt(act.reduce((s, v) => s + v * v, 0) / Math.max(1, act.length));
  // The grunts are too short and bendy for a pitch tracker, so the pitch columns come from the plan the synth plays (the note each syllable sings), not from the audio.
  const Pv = voiceOf(id), notes = [], jumps = []; for (const l of LINES) { const pl = syllablePlan(l.text, Pv, syllableTimes(l.text, l.dur, Pv).length); pl.forEach((x, k) => { notes.push(Pv.f0 * 2 ** ((x.st + x.jit) / 12)); if (k) jumps.push(Math.abs(x.st - pl[k - 1].st)); }); } notes.sort((m, n) => m - n); const nq = (u) => notes[Math.min(notes.length - 1, Math.floor(u * notes.length))];
  return { id, name: (byId[id] || {}).name || id, jump: +(jumps.reduce((m, n) => m + n, 0) / Math.max(1, jumps.length)).toFixed(1), f0: Math.round(nq(0.5)), lo: Math.round(nq(0.1)), hi: Math.round(nq(0.9)), sylPerSec: +(sy / LINES.reduce((s, l) => s + typeTimeOf(l.text, l.dur), 0)).toFixed(1), body: voiceOf(id).f0, style: voiceOf(id).style, bright: +(cn ? cs / cn : 0).toFixed(2), rms: +rms.toFixed(3), voiced: f.length }; });
console.log(`voices (${tag}): median note Hz (10th-90th percentile, from the plan), average leap between notes in semitones, syllables/s, brightness (from the audio), level (from the audio)`); for (const r of rows) console.log(`  ${r.id.padEnd(4)} ${r.name.padEnd(15)} ${String(r.f0).padStart(4)} Hz (${r.lo}-${r.hi})  body ${String(Math.round(r.body)).padStart(3)}  ${(r.style || '').padEnd(6)} ${r.sylPerSec}/s  leap ${r.jump}  bright ${r.bright}  level ${r.rms}`);
fs.writeFileSync(path.join(out, `voices-${tag}.json`), JSON.stringify(rows, null, 1));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(out, `voices-${tag}.wav`), '-c:a', 'aac', '-b:a', '160k', path.join(out, `voices-${tag}.m4a`)]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(out, `voices-${tag}.wav`), '-lavfi', 'showspectrumpic=s=1800x700:legend=1:scale=log:fscale=log:start=80:stop=8000:color=intensity', path.join(out, `voices-${tag}.png`)]);
console.log('wrote', path.join(out, `voices-${tag}.{wav,m4a,png,json}`));
