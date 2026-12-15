// THE SYNC CHECK: measures whether the sound lines up with the picture on THIS machine, through the real stream path (Xvfb + Chrome + PulseAudio + the shared ffmpeg command).
//   node live/tools/sync-check.mjs                    30 s, no audio delay
//   node live/tools/sync-check.mjs --audio-delay 0.6  try a delay (what the check suggests), then read the new result
//   node live/tools/sync-check.mjs --file some.flv    only measure a recording you already have (made with ?synctest=1)
// It records the sync-test page (?synctest=1: the whole screen flashes white and a 1 kHz beep plays at the same instant, every 2 s) into a file, then compares when each flash and each beep happened.
//   node live/tools/sync-check.mjs --path win        check the Windows route (the page sends its own sound; default on Windows). --path linux = PulseAudio (default elsewhere)
// Negative = the sound is EARLY, positive = LATE. From 0.1 s early to 0.15 s late passes. The Linux route needs PulseAudio (without it there is no audio path to test); the Windows route needs nothing but Chrome and ffmpeg. Exit code 0 = in sync.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { flashTimes, beepTimes, soundOffset } from '../stream/sync-measure.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const SECS = Math.max(16, +(args.seconds || 30)), delay = +(args['audio-delay'] && args['audio-delay'] !== true ? args['audio-delay'] : 0) || 0, vdelay = +(args['video-delay'] && args['video-delay'] !== true ? args['video-delay'] : 0) || 0;
const winPath = (args.path && args.path !== true ? String(args.path) : process.platform === 'win32' ? 'win' : 'linux') === 'win', grab = args['grab-x11'] && args['grab-x11'] !== true ? String(args['grab-x11']) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hasCmd = (c) => spawnSync('sh', ['-c', `command -v ${c}`], { encoding: 'utf8' }).stdout.trim();

export function measureFile(file) {
  const v = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-an', '-vf', 'scale=16:9:flags=area,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1e8 }).stdout;
  const frames = []; let t = null; for (const l of v.split('\n')) { const a = l.match(/pts_time:([\d.]+)/), b = l.match(/YAVG=([\d.]+)/); if (a) t = +a[1]; else if (b && t !== null) { frames.push({ t, y: +b[1] }); t = null; } }
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1e9 }).stdout;
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4));
  const flashes = flashTimes(frames), beeps = beepTimes(pcm, 8000); return { flashes, beeps, ...soundOffset(flashes, beeps) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let file = args.file && args.file !== true ? path.resolve(String(args.file)) : null, tmp = null, sup = null;
  if (!file) {
    if (!winPath && !(hasCmd('pulseaudio') && hasCmd('pactl'))) { console.log('This machine has no PulseAudio, so there is no real audio path to test (run it on the stream machine, after live/stream/setup-ubuntu.sh; or use --path win).'); process.exit(2); }
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-sync-')); file = path.join(tmp, 'sync.flv');
    console.log(`SYNC CHECK: recording the flash-and-beep page for ${SECS} s${delay ? ` with the sound delayed by ${delay} s` : ''}${vdelay ? ` and the picture delayed by ${vdelay} s` : ''} ...`);
    sup = spawn(process.execPath, winPath
      ? [path.join(ROOT, 'live/stream/supervisor-win.mjs'), '--sink', 'file:' + file, '--port', '8795', '--pcm-port', '8796', '--log-dir', path.join(tmp, 'logs'), '--state-dir', path.join(tmp, 'state'), '--host-query', 'synctest=1', '--mute-local', '--no-dpi-fix', '--stop-after', String(15 + SECS), ...(grab ? ['--grab-x11', grab] : []), ...(delay ? ['--audio-delay', String(delay)] : []), ...(vdelay ? ['--video-delay', String(vdelay)] : [])]
      : [path.join(ROOT, 'live/stream/supervisor.mjs'), '--sink', 'file:' + file, '--audio', 'pulse', '--display', ':95', '--port', '8795', '--log-dir', path.join(tmp, 'logs'), '--state-dir', path.join(tmp, 'state'), '--host-query', 'synctest=1', ...(delay ? ['--audio-delay', String(delay)] : []), ...(vdelay ? ['--video-delay', String(vdelay)] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; sup.stdout.on('data', (d) => (log += d)); sup.stderr.on('data', (d) => (log += d));
    const waitMs = (15 + SECS) * 1000;       // start-up + the recording; the Windows supervisor stops itself (--stop-after), the Linux one is sent SIGTERM
    await new Promise((r) => { sup.on('exit', r); setTimeout(() => { if (sup.exitCode === null && !winPath) sup.kill('SIGTERM'); }, waitMs); setTimeout(() => { if (sup.exitCode === null) { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(sup.pid), '/T', '/F'], { stdio: 'ignore' }); else sup.kill('SIGKILL'); } r(); }, waitMs + 20000); }); await sleep(2000);
    if (!fs.existsSync(file)) { console.log('FAIL: no recording was made. Supervisor said:\n' + log.split('\n').slice(-12).join('\n')); process.exit(1); }
  }
  const r = measureFile(file);
  if (r.pairs < 3) { console.log(`FAIL: found ${r.flashes.length} flashes and ${r.beeps.length} beeps, not enough to measure (is the sound reaching the recording?)`); process.exit(1); }
  const o = r.offset, ok = o >= -0.1 && o <= 0.15;               // people notice sound that is early sooner than sound that is late, so late is allowed a little more
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  sound against picture: ${o >= 0 ? '+' : ''}${o.toFixed(2)} s (${r.pairs} flash/beep pairs, spread ${r.spread.toFixed(2)} s)  ${o < -0.1 ? 'the sound is EARLY' : o > 0.15 ? 'the sound is LATE' : 'in sync'}`);
  // A cautious step: on a busy PC a delay can move the sound by MORE than the delay itself (up to 1.9x in testing), so a first step of 60% does not overshoot. Run the check again and repeat until it passes.
  if (!ok) {
    const need = -o * (Math.abs(o) > 0.15 ? 0.6 : 1); let ad = delay, vd = vdelay;               // need > 0: the sound must go later; need < 0: earlier
    if (need > 0) { const t = Math.min(vd, need); vd -= t; ad += need - t; } else { const t = Math.min(ad, -need); ad -= t; vd += -need - t; }
    const flags = [ad > 0.005 ? `--audio-delay ${ad.toFixed(2)}` : '', vd > 0.005 ? `--video-delay ${vd.toFixed(2)}` : ''].filter(Boolean), env = [ad > 0.005 ? `WRB_AUDIO_DELAY=${ad.toFixed(2)}` : '', vd > 0.005 ? `WRB_VIDEO_DELAY=${vd.toFixed(2)}` : ''].filter(Boolean);
    console.log(`        Start the stream with ${flags.join(' ') || 'no delay at all'}  (or put ${env.join(' and ') || 'nothing'} in the stream.env file), then run this check again (it usually takes two runs).`);
  }
  if (tmp && ok) fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(ok ? 0 : 1);
}
