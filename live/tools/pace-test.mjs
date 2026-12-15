// THE PACE TEST: proves the stream encoder runs at 1.0x real time, 30 frames every second, on THIS machine.
//   node live/tools/pace-test.mjs                       2 minutes, the same audio path the real stream uses (PulseAudio if it is installed, else silence)
//   node live/tools/pace-test.mjs --seconds 600         a longer test (the guard in the supervisor also watches the pace live: see status.json "pace30s")
//   node live/tools/pace-test.mjs --audio silence       force the silent audio path
//   node live/tools/pace-test.mjs --audio-delay 0.6     start the sound this much later (the number node live/tools/sync-check.mjs prints)
//   node live/tools/pace-test.mjs --audio pulse         force PulseAudio (it plays a quiet test tone into the stream's null sink so there is something to record)
// It runs the REAL supervisor (Xvfb + bridge + Chrome + the shared ffmpeg command in live/stream/ffargs.mjs) into a file with the pretend crowd, with its own logs
// and its own port and screen, so it never touches a live stream. Then it measures the file and prints PASS or FAIL for each check:
//   the encoder speed in every 10 s slice (0.97 to 1.03), the length of the recording against the wall clock, frames per second, audio against video length, repeated or dropped frames.
// Exit code 0 = all passed, 1 = something failed. Needs the machine set up as for the stream (live/stream/setup-ubuntu.sh).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { avTogether } from '../stream/sync-measure.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const SECS = Math.max(60, +(args.seconds || 120)), FPS = 30;
const hasCmd = (c) => spawnSync('sh', ['-c', `command -v ${c}`], { encoding: 'utf8' }).stdout.trim();
const audio = String(args.audio || (hasCmd('pulseaudio') && hasCmd('pactl') ? 'pulse' : 'silence'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-pace-')), logDir = path.join(tmp, 'logs'), out = path.join(tmp, 'pace.flv');
const display = String(args.display || ':96'), port = +(args.port || 8796);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
console.log(`PACE TEST: ${SECS} s, audio path "${audio}", screen ${display}, logs in ${logDir}`);
if (audio === 'silence') console.log('  (the PulseAudio path is NOT being tested: run again with PulseAudio installed, or add --audio pulse)');

const sup = spawn(process.execPath, [path.join(ROOT, 'live/stream/supervisor.mjs'), '--sink', 'file:' + out, '--audio', audio, '--display', display, '--port', String(port), '--log-dir', logDir, '--host-query', 'events=sim', '--state-dir', path.join(tmp, 'state'), ...(args['audio-delay'] && args['audio-delay'] !== true ? ['--audio-delay', String(args['audio-delay'])] : []), ...(args.chrome && args.chrome !== true ? ['--chrome', String(args.chrome)] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
let supLog = ''; sup.stdout.on('data', (d) => (supLog += d)); sup.stderr.on('data', (d) => (supLog += d));
let tone = null;
const readStatus = () => { try { return JSON.parse(fs.readFileSync(path.join(logDir, 'status.json'), 'utf8')); } catch { return null; } };

// wait for the encoder to be making frames
const t0 = Date.now(); let st = null;
while (Date.now() - t0 < 120000 && !(st = readStatus(), st && st.ffmpeg && st.ffmpeg.frame > 30)) { if (sup.exitCode !== null) break; await sleep(1000); }
if (!st || !(st.ffmpeg.frame > 30)) { console.log('FAIL: the encoder never started making frames. Supervisor said:\n' + supLog.split('\n').slice(-15).join('\n')); sup.kill('SIGTERM'); process.exit(1); }
if (audio === 'pulse') tone = spawn('ffmpeg', ['-loglevel', 'error', '-re', '-f', 'lavfi', '-i', 'sine=f=330:r=44100', '-af', 'volume=0.05', '-f', 'pulse', '-device', 'wrb_sink', 'pace-test-tone'], { stdio: 'ignore' });

// sample the supervisor's status; each sample carries the encoder's own clock reading (outSec = video made so far, progAt = the moment ffmpeg reported it), so the speed is exact
const start = Date.now(), sample = []; let lastAt = 0;
while ((Date.now() - start) / 1000 < SECS) {
  await sleep(1000); const s = readStatus(); if (!s || !s.ffmpeg.progAt || s.ffmpeg.progAt === lastAt) continue; lastAt = s.ffmpeg.progAt;
  sample.push({ t: s.ffmpeg.progAt / 1000, out: s.ffmpeg.outSec, frame: s.ffmpeg.frame, dup: s.ffmpeg.dup, drop: s.ffmpeg.drop });
  process.stdout.write(`\r  ${String(Math.round((Date.now() - start) / 1000)).padStart(4)} s   encoder ${s.ffmpeg.fps} fps   speed ${s.ffmpeg.speed}x   30 s pace ${s.ffmpeg.pace30s}x (${s.ffmpeg.pace})   repeated ${s.ffmpeg.dup} dropped ${s.ffmpeg.drop}   `);
}
const wallEnd = Date.now(); process.stdout.write('\n');
const restarts = (readStatus() || { restarts: {} }).restarts;
if (tone) tone.kill('SIGTERM');
sup.kill('SIGTERM'); await new Promise((r) => { sup.on('exit', r); setTimeout(r, 8000); }); await sleep(2500);

// 10 s slices: video the encoder made in the slice against the real time that passed in the slice
const sliceRes = []; for (let i = 0, j = 1; j < sample.length; j++) { if (sample[j].t - sample[i].t >= 10) { sliceRes.push((sample[j].out - sample[i].out) / (sample[j].t - sample[i].t)); i = j; } }
const probe = (sel, what) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', sel, '-show_entries', what, '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean);
const vp = probe('v:0', 'packet=pts_time'), ap = probe('a:0', 'packet=pts_time');
const vEnd = +vp[vp.length - 1], aEnd = +ap[ap.length - 1], nFrames = vp.length;
const fin = sample[sample.length - 1] || { dup: 0, drop: 0 };

const checks = []; const chk = (name, ok, detail) => checks.push({ name, ok, detail });
chk('the file has video and audio', vp.length > 100 && ap.length > 100, `${vp.length} video and ${ap.length} audio packets`);
chk('encoder speed in every 10 s slice is 0.97x to 1.03x', sliceRes.length > 0 && sliceRes.every((x) => x > 0.97 && x < 1.03), `slices: ${sliceRes.map((x) => x.toFixed(2)).join(' ')}`);
// the whole test
const f0 = sample[0], fN = sample[sample.length - 1], win = f0 && fN && fN.t > f0.t ? (fN.out - f0.out) / (fN.t - f0.t) : 0;
chk('over the whole test the encoder made 1.0 s of video per second (within 3%)', win > 0.97 && win < 1.03, `${fN ? (fN.out - f0.out).toFixed(1) : 0} s of video in ${fN ? (fN.t - f0.t).toFixed(1) : 0} s of wall clock = ${win.toFixed(3)}x`);
chk('the recording is at least as long as the encoder counted, and not more than 6 s longer', fN && vEnd >= fN.out - 0.5 && vEnd <= fN.out + 6, `file ${vEnd.toFixed(1)} s, encoder had counted ${fN ? fN.out.toFixed(1) : 0} s at the last sample`);
chk('frames per second over the whole file is 29.5 to 30.5', nFrames / vEnd > 29.5 && nFrames / vEnd < 30.5, `${nFrames} frames in ${vEnd.toFixed(1)} s = ${(nFrames / vEnd).toFixed(2)} fps`);
// sound against picture, compared up to the last moment both were still recording (the shutdown tail, where ffmpeg flushes the sound a little before the picture, is reported, not failed)
const av = avTogether(vp.map(Number), ap.map(Number)), syncHint = ' Run  node live/tools/sync-check.mjs  to measure the sound against the picture: it prints the --audio-delay to use.';
chk('sound and picture start together (within 0.3 s)', av.checks.start, `first sound packet ${av.startGap >= 0 ? '+' : ''}${(av.startGap || 0).toFixed(2)} s from the first picture` + (av.checks.start ? '' : `  ->  the sound starts ${av.startGap > 0 ? 'late' : 'early'}.` + syncHint));
chk('up to the common cut-off (' + (av.cut == null ? '?' : av.cut.toFixed(1)) + ' s) neither sound nor picture has a hole over 0.25 s', av.checks.holes, `longest gap: picture ${(av.holeV || 0).toFixed(2)} s, sound ${(av.holeA || 0).toFixed(2)} s`);
chk('at shutdown the sound ends no more than 2.5 s before the picture (the stop flushes the sound first; not drift)', av.checks.tail, `sound ends ${aEnd.toFixed(2)} s, picture ${vEnd.toFixed(2)} s: the sound stops ${Math.abs(av.tail || 0).toFixed(2)} s ${av.tail >= 0 ? 'early' : 'late'}`);
chk('repeated + dropped frames under 1% of all frames', (fin.dup + fin.drop) / Math.max(1, nFrames) < 0.01, `${fin.dup} repeated, ${fin.drop} dropped`);
chk('the encoder was not restarted', !restarts.ffmpeg, `restarts ${JSON.stringify(restarts)}`);
console.log('');
for (const c of checks) console.log(`  ${c.ok ? 'PASS' : 'FAIL'}  ${c.name}\n        ${c.detail}`);
const bad = checks.filter((c) => !c.ok).length;
console.log(`\n${bad ? bad + ' CHECK(S) FAILED. Send ' + logDir + '/ffmpeg.log and supervisor.log' : 'ALL PASSED: the encoder holds 1.0x at ' + FPS + ' fps'}  (audio path tested: ${audio})`);
if (!bad) fs.rmSync(tmp, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
