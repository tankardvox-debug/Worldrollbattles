// node live/tools/audio-render.mjs [--check] [--sample] [--seed 7] [--master 1] [--out live/out/audio]
//   --loud    only the real-run loudness part (faster, for tuning)
//   --check   renders every sound on its own and a stretch of a real run, then checks: no NaN, no clipping, every sound is audible and dies away, and the loudness is where a stream should be
//   --sample  writes a listening sample (opening 150 s + the final and the winner) as live/out/audio/sample.m4a
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startBridge } from '../bridge/server.mjs';
import { cuesOf } from '../audio/cues.js';
import { createRun, drain, newHistory } from '../engine/format.js';
import { Ledger } from '../engine/ledger.js';
import { Chat } from '../engine/chat.js';
import { mergeContent } from '../engine/banter.js';
import { pickFormat } from '../engine/registry.js';
import { Rng } from '../engine/rng.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), roster = J('../content/countries.json'), content = mergeContent(J('../content/last-flag-standing.banter.json'), J('../content/shared.banter.json'), J('../content/ties.json'));
const outDir = path.resolve(args.out && args.out !== true ? args.out : 'live/out/audio'); fs.mkdirSync(outDir, { recursive: true });
const master = args.master ? +args.master : undefined, seed = +(args.seed || 7), mo = { ...(master ? { master } : {}), ...(args.thr ? { thr: +args.thr } : {}), ...(args.ratio ? { ratio: +args.ratio } : {}) };   // master: the synth's own default unless --master is given
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };

// a real run with a pretend crowd (thank-yous included) -> beats with their start times
function realRun(seed) {
  const chat = new Chat(roster, {}), r = new Rng(seed ^ 0xabc); let id = 0; const ev = (t, u) => chat.ingest({ id: ++id, user: 'V' + u, userId: 'u' + u, text: t });
  chat.addThanks({ id: 't1', kind: 'sub', user: 'Ada', userId: 'ada' }); chat.addThanks({ id: 't2', kind: 'donation', user: 'Bob', big: true });
  const { ctx, gen } = createRun(pickFormat('last-flag-standing'), { seed, roster, content, ledger: new Ledger(), history: newHistory(), chat, settings: {}, show: { viewers: () => 120, goalsReached: new Set(), hall: [], runInStream: 1, streamRuns: 1 } });
  const { beats } = drain(gen, (b) => { if (b.type === 'open') for (let i = 0; i < 40; i++) ev('!vote ' + r.pick(roster).name, i); if (b.type === 'vote') for (let i = 0; i < 10; i++) ev(r.pick(roster).name, i); if (b.type === 'matchup') for (let i = 0; i < 6; i++) ev('!boost ' + roster.find((c) => c.id === b.a).name, i + 100); });
  let t = 0; return beats.map((b) => { const s = t; t += b.duration; return { b, start: s }; });
}
// the stretch of a run that is rendered: the opening 150 s, one example of every kind of moment that has its own sound (a critical roll, an upset, the final, a chaos round and its result, the resurrection and its result,
// a viewer goal, a replay, a break), and the last 70 s. They are stitched into one piece.
function segmentsOf(tl) {
  const total = tl.reduce((a, x) => a + x.b.duration, 0), segs = [[0, 150]], names = ['opening'];
  const add = (name, pred, len, pre = 1.5) => { const x = tl.find(({ b }) => pred(b)); if (x) { segs.push([Math.max(0, x.start - pre), Math.min(total, x.start - pre + len)]); names.push(name); } };
  add('critical roll', (b) => b.type === 'fight' && b.nat, 28); add('upset', (b) => b.type === 'fight' && b.upset && !b.nat, 28); add('the final', (b) => b.type === 'fight' && b.final, 30);
  add('chaos vote', (b) => b.type === 'ballot' && b.kind === 'chaos', 24); add('chaos result', (b) => b.type === 'ballotResult' && b.kind === 'chaos', 12);
  add('resurrection vote', (b) => b.type === 'ballot' && b.kind === 'revive', 24); add('resurrection result', (b) => b.type === 'ballotResult' && b.kind === 'revive', 12);
  add('viewer goal', (b) => b.type === 'goal', 10); add('replay', (b) => b.type === 'replay', 14); add('a break', (b) => b.type === 'standings', 20); add('a rules card', (b) => b.type === 'rules', 14);
  segs.push([total - 70, total]); names.push('the finale');
  return { segs, names, total };
}
function stitch(tl, segs) { const cues = []; let shift = 0; for (const [a, b] of segs) { cues.push(...cuesFor(tl, a, b, shift)); shift += b - a; } return { cues, secs: shift }; }
function cuesFor(timeline, from, to, shift = 0) { const out = []; let prev = null, prevType = null; for (const { b, start } of timeline) { if (start + b.duration <= from || start >= to) continue; for (const c of cuesOf(b, { prevAct: prev, prevType })) out.push({ ...c, at: start + c.at - from + shift }); prev = b.act; prevType = b.type; } return out; }

const bridge = await startBridge({ port: 0, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-a-')), log: () => {} }), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); await page.goto(`http://127.0.0.1:${bridge.port}/live/audio/offline.html`); await page.waitForFunction(() => window.__ready === true);
async function render(cues, seconds, o = {}) {
  const info = await page.evaluate(([c, s, op]) => window.AUDIO.renderCues({ cues: c, seconds: s, bed: op.bed !== false, opts: op.opts || {} }), [cues, seconds, o]);
  const n = Math.ceil(info.samples / (1 << 20)), parts = []; for (let i = 0; i < n; i++) parts.push(Buffer.from(await page.evaluate((k) => window.AUDIO.chunk(k), i), 'base64'));
  return { ...info, pcm: Buffer.concat(parts) };
}
function wav(file, pcm, rate) { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); fs.writeFileSync(file, Buffer.concat([h, pcm])); }
const stats = (pcm, a = 0, b = Infinity) => { const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2), i0 = Math.max(0, Math.floor(a)), i1 = Math.min(x.length, Math.floor(b)); let s = 0, pk = 0, dc = 0; for (let i = i0; i < i1; i++) { const v = x[i] / 32768; s += v * v; dc += v; pk = Math.max(pk, Math.abs(v)); } const n = Math.max(1, i1 - i0); return { rms: Math.sqrt(s / n), peak: pk, dc: dc / n }; };
const ebur = (file) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, last = r.slice(r.lastIndexOf('Summary:')); return { lufs: +(/I:\s+(-?[\d.]+) LUFS/.exec(last) || [])[1], peak: +(/Peak:\s+(-?[\d.]+) dBFS/.exec(last) || [])[1], lra: +(/LRA:\s+([\d.]+) LU/.exec(last) || [])[1] }; };

if ((args.check || !args.sample) && !args.loud) {
  console.log('EACH SOUND ON ITS OWN (no bed): audible, no NaN, no clipping, dies away');
  const SOLO = { whoosh: {}, stamp: { good: true }, 'stamp-bad': { kind: 'stamp', good: false }, rattle: { dur: 1.2, seed: 3 }, clack: { big: true }, tick: {}, pip: {}, 'pip-last': { kind: 'pip', last: true }, pop: { k: 3 }, ping: {}, 'chime-sub': { kind: 'chime', variant: 'sub' }, 'chime-donation': { kind: 'chime', variant: 'donation' }, 'chime-big': { kind: 'chime', variant: 'big' }, 'chime-member': { kind: 'chime', variant: 'member' }, 'chime-gift': { kind: 'chime', variant: 'gift' },
    'sting-open': { kind: 'sting', variant: 'open' }, 'sting-lock': { kind: 'sting', variant: 'lock' }, 'sting-upset': { kind: 'sting', variant: 'upset' }, 'sting-act': { kind: 'sting', variant: 'act' }, 'sting-winner': { kind: 'sting', variant: 'winner' }, nat20: {}, nat1: {}, buzz: {}, hit: {}, blip: { who: 'BRA', text: 'hello there', j: 1, n: 3, q: false } };
  Object.assign(SOLO, { riser: { dur: 3 }, thump: { k: 0.8 }, 'count-3': { kind: 'count', n: 3 }, 'count-1': { kind: 'count', n: 1 }, impact: {}, 'impact-big': { kind: 'impact', big: true }, 'roar-cheer': { kind: 'roar', variant: 'cheer' }, 'roar-big': { kind: 'roar', variant: 'cheer', big: true, dur: 3.4 }, 'roar-ooh': { kind: 'roar', variant: 'ooh' }, 'roar-groan': { kind: 'roar', variant: 'groan' }, shake: { seed: 4 },
    'sting-win': { kind: 'sting', variant: 'win' }, 'sting-elim': { kind: 'sting', variant: 'elim' }, 'sting-goal': { kind: 'sting', variant: 'goal' }, 'sting-cta': { kind: 'sting', variant: 'cta' }, 'sting-chaos': { kind: 'sting', variant: 'chaos' }, 'sting-revive': { kind: 'sting', variant: 'revive' }, 'sting-revive-call': { kind: 'sting', variant: 'revive-call' } });
  const SR = 44100; let worst = 0;
  for (const [name, c] of Object.entries(SOLO)) {
    const cue = { kind: name.split('-')[0], ...c, at: 0.1 }, r = await render([cue], 5, { bed: false }), s = stats(r.pcm), tail = stats(r.pcm, 4.2 * SR, 5 * SR); worst = Math.max(worst, s.peak);
    ok(r.nan === 0 && s.rms > 0.002 && s.peak < 0.99 && tail.rms < 0.002 && Math.abs(s.dc) < 0.01, `${name.padEnd(15)} peak ${s.peak.toFixed(2)}  rms ${s.rms.toFixed(3)}  tail ${tail.rms.toFixed(4)}`);
  }
  console.log(`  loudest single sound peaks at ${(20 * Math.log10(worst)).toFixed(1)} dBFS`);
  // the voices: the old films' voice was smooth (no hiss, no static), so a hiss above 5 kHz is a failure, and each throat must be clearly audible
  console.log('VOICES ON THEIR OWN: smooth (no hiss or static), clear, not too quiet, no clipping');
  { const { speech } = await import('../audio/cues.js'), V = await import('../audio/voices.js'); V.setRoster(roster);
    const spec = (pcm, sr) => { const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2), N = 2048, w = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), P = new Float64Array(N / 2); let frames = 0;
      for (let a = 0; a + N <= x.length; a += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[a + i] / 32768) * w[i]; let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i]; if (e / N < 1e-6) continue;   // skip the silences
        for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
        for (let len = 2; len <= N; len <<= 1) { const ang = (-2 * Math.PI) / len; for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(ang * k), sn = Math.sin(ang * k), a1 = i + k, b1 = i + k + len / 2, tr = re[b1] * c - im[b1] * sn, ti = re[b1] * sn + im[b1] * c; re[b1] = re[a1] - tr; im[b1] = im[a1] - ti; re[a1] += tr; im[a1] += ti; } }
        for (let k = 0; k < N / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k]; frames++; }
      const band = (lo, hi) => { let t = 0; for (let k = Math.floor((lo * N) / sr); k < Math.min(N / 2, Math.ceil((hi * N) / sr)); k++) t += P[k]; return t; }; return { mid: band(250, 2500), hi: band(5000, 12000), frames }; };
    for (const id of ['RUS', 'GBR', 'JPN', 'USA', 'ITA', 'MLT']) {
      const cues = []; speech(cues, [{ at: 0.2, dur: 3, text: 'Right then, shall we begin this fight?', side: 'a' }], () => id); const r = await render(cues, 4, { bed: false }), st = stats(r.pcm), sp = spec(r.pcm, r.sampleRate), hiss = 10 * Math.log10((sp.hi + 1e-12) / (sp.mid + 1e-12));
      ok(r.nan === 0 && st.peak < 0.99 && st.rms > 0.01 && sp.frames > 10 && hiss < -25, `${id} voice: rms ${st.rms.toFixed(3)}, peak ${st.peak.toFixed(2)}, energy above 5 kHz is ${hiss.toFixed(0)} dB under the voice band (must be under -25: smooth, no hiss)`); } }

}
if (args.check || args.loud || !args.sample) {
  console.log('A REAL RUN: the first 150 s and the end of the show');
  const tl = realRun(seed), { segs, names } = segmentsOf(tl), { cues, secs } = stitch(tl, segs), segA = 150;
  console.log(`  info  ${names.length} stretches rendered: ${names.join(', ')}`);
  if (args.near) { const t0 = +args.near; console.log(cues.filter((c) => c.at >= t0 - 0.6 && c.at <= t0 + 0.3).map((c) => `${c.at.toFixed(3)} ${c.kind}${c.who ? ' ' + c.who : ''}${c.variant ? ' ' + c.variant : ''}`).join('\n')); }
  const r = await render(cues, secs, { opts: mo }), file = path.join(outDir, 'check.wav'); wav(file, r.pcm, r.sampleRate);
  const m = ebur(file), s = stats(r.pcm), sA = stats(r.pcm, 5 * r.sampleRate, 145 * r.sampleRate);
  // never more than 2 s of silence: the output is cut into 100 ms windows; a window is silent under -60 dBFS (rms 0.001)
  { const x = new Int16Array(r.pcm.buffer, r.pcm.byteOffset, r.pcm.length / 2), W = Math.round(r.sampleRate / 10); let run = 0, worstRun = 0, at = 0, quiet = 0;
    for (let a = 0; a + W <= x.length; a += W) { let e = 0; for (let i = a; i < a + W; i++) e += (x[i] / 32768) ** 2; if (Math.sqrt(e / W) < 0.001) { run++; quiet++; if (run > worstRun) { worstRun = run; at = a / r.sampleRate - (run - 1) / 10; } } else run = 0; }
    ok(worstRun <= 20, `no silence longer than 2 s anywhere (longest silent stretch ${(worstRun / 10).toFixed(1)} s${worstRun ? ' at ' + at.toFixed(1) + ' s' : ''}; ${quiet} of ${Math.floor(x.length / W)} windows are silent)`); }
  // the mood: the spec for the sound of each stage, read from the cues themselves
  { const moods = cues.filter((c) => c.kind === 'mood'), calm = moods.filter((c) => c.level <= 0.36).length, tense = moods.filter((c) => c.level >= 0.85).length;
    ok(moods.length > 20 && calm > 5 && tense > 2, `the music changes with the stage (${moods.length} mood changes: ${calm} calm, ${tense} tense)`);
    for (const k of ['riser', 'thump', 'count', 'impact', 'roar', 'rattle']) ok(cues.some((c) => c.kind === k), `the run asks for the ${k} sound`);
    ok(!cues.some((c) => c.kind === 'shake'), 'v11 item 6: no dice-shake cue anywhere in a run (matchup and build-up shakes removed; the rattle only plays at the roll)');
    ok(['win', 'elim', 'chaos', 'revive', 'goal'].every((v) => cues.some((c) => c.kind === 'sting' && c.variant === v)), 'win, elimination, chaos, resurrection and goal stings are all used'); }
  console.log(`  info  ${cues.length} cues, ${secs} s, integrated ${m.lufs} LUFS, true peak ${m.peak} dBFS, loudness range ${m.lra} LU, rms ${s.rms.toFixed(3)}, dc ${s.dc.toExponential(1)}`);
  ok(r.nan === 0 && s.peak < 0.99, `no NaN and no clipping (sample peak ${s.peak.toFixed(2)})`);
  ok(m.peak <= -1 && m.peak > -12, `true peak ${m.peak} dBFS is under -1 (YouTube's limit for a clean encode) and not wastefully quiet`);
  ok(m.lufs >= -21 && m.lufs <= -14, `integrated loudness ${m.lufs} LUFS is in the range for a stream (about -14 to -20)`);
  ok(Math.abs(s.dc) < 0.005, 'no DC offset');
  const quiet = await render([], 30, { opts: mo }), q = stats(quiet.pcm, 2 * quiet.sampleRate); const mb = ebur((() => { const f = path.join(outDir, 'bed.wav'); wav(f, quiet.pcm, quiet.sampleRate); return f; })());
  ok(q.rms > 0.01 && q.peak < 0.6 && s.peak >= q.peak * 1.35, `the bed is audible but the effects rise clearly above it: bed alone peaks ${q.peak.toFixed(2)} (${mb.lufs} LUFS), the show peaks ${s.peak.toFixed(2)}`);
  // loop seam: bars 8 and 9 in the bed meet with no click: largest sample-to-sample jump anywhere in the bed stays small
  const x = new Int16Array(quiet.pcm.buffer, quiet.pcm.byteOffset, quiet.pcm.length / 2); let jump = 0; for (let i = 1; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]) / 32768);
  ok(jump < 0.08, `no clicks in the bed (largest step between two samples ${jump.toFixed(3)})`);
  if (!args.sample) fs.rmSync(file, { force: true });
}
if (args.sample) {
  const tl = realRun(seed), { segs } = segmentsOf(tl), { cues, secs } = stitch(tl, segs);
  const r = await render(cues, secs, { opts: mo }), w = path.join(outDir, 'sample.wav'); wav(w, r.pcm, r.sampleRate);
  const f = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', w, '-ac', '2', '-c:a', 'aac', '-b:a', '160k', path.join(outDir, 'sample.m4a')]); ok(f.status === 0, `listening sample written: ${path.join(outDir, 'sample.m4a')} (${ebur(w).lufs} LUFS)`); fs.rmSync(w, { force: true });
}
await browser.close(); bridge.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
