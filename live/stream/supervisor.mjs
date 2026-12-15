// THE STREAM SUPERVISOR: turns the host page into a YouTube live stream on a Linux machine, and keeps it up.
//   node live/stream/supervisor.mjs --doctor                       checks the machine has everything (Xvfb, Chrome, ffmpeg, PulseAudio...)
//   node live/stream/supervisor.mjs [--sink youtube|file:<path>|rtmp://...] [--audio pulse|silence] [--audio-delay SECONDS] [--video-delay SECONDS] [--bridge-args "--source youtube --video-id <link>"] [--host-query "crowd=3"]
// What it runs (in this order), and restarts if it dies or goes quiet:
//   1. Xvfb            a virtual 1920x1080 screen (no monitor needed)
//   2. PulseAudio      a silent "null" output the browser plays into (--audio pulse); ffmpeg records its monitor
//   3. the bridge      live/bridge/server.mjs (serves the page, brings in chat; restarted if it dies)
//   4. Chrome          full screen on that virtual screen, showing /live/host/host.html. The page sends a heartbeat every 5 s: if it stops for 15 s, or the frame count stops for 15 s, Chrome is restarted (measured: about 20 s of frozen picture, then 3 s of black, then the show is back)
//   5. ffmpeg          records the screen (x11grab) and the audio, encodes H.264 + AAC and sends it to YouTube (or a file, or a test receiver). The command line is in ffargs.mjs: everything is stamped with the wall clock and the output is a fixed 30 fps, so it runs at 1.0x real time. If it exits or makes no progress for 15 s it is restarted; the PACE GUARD (below) restarts it once if it ever runs fast or slow.
// The YouTube stream key is read from ~/.config/wrb-live/stream.env (YT_STREAM_KEY=...), never from the project folder; it is masked in every log. RTMP_URL there overrides the default rtmp://a.rtmp.youtube.com/live2.
// TESTED here against a local RTMP receiver with Xvfb + Chrome + ffmpeg (no PulseAudio exists in the build sandbox, so the audio capture path is UNTESTED). Written for Ubuntu/Debian.
import { parseArgs } from './args.mjs';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from '../bridge/youtube.mjs';
import { ffmpegArgs } from './ffargs.mjs';
import { cleanStale, stopPid, xReady } from './xdisplay.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = parseArgs(process.argv.slice(2));
const has = (c) => spawnSync('sh', ['-c', `command -v ${c}`], { encoding: 'utf8' }).stdout.trim();
const secrets = { ...loadEnvFile(path.join(os.homedir(), '.config', 'wrb-live', 'stream.env')), ...process.env };
const cfg = { display: String(args.display || ':99'), res: String(args.res || '1920x1080'), fps: +(args.fps || 30), kbps: +(args.kbps || 6800), audio: String(args.audio || 'pulse'), audioDelay: Math.max(0, +(args['audio-delay'] && args['audio-delay'] !== true ? args['audio-delay'] : secrets.WRB_AUDIO_DELAY || 0) || 0), videoDelay: Math.max(0, +(args['video-delay'] && args['video-delay'] !== true ? args['video-delay'] : secrets.WRB_VIDEO_DELAY || 0) || 0), port: +(args.port || 8787),
  hostQuery: args['host-query'] && args['host-query'] !== true ? String(args['host-query']) : '', bridgeArgs: args['bridge-args'] && args['bridge-args'] !== true ? String(args['bridge-args']).split(/\s+/).filter(Boolean) : [], noBridge: !!args['no-bridge'], stateDir: args['state-dir'] && args['state-dir'] !== true ? path.resolve(String(args['state-dir'])) : '',
  logDir: path.resolve(String(args['log-dir'] && args['log-dir'] !== true ? args['log-dir'] : path.join(os.homedir(), '.local', 'state', 'wrb-live'))), sink: String(args.sink || 'youtube'), sinkSecret: false,
  chrome: (args.chrome && args.chrome !== true ? args.chrome : null) || secrets.CHROME_BIN || ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'].find(has) };
const [W, H] = cfg.res.split('x').map(Number), SINK_NAME = 'wrb_sink';

// ---- doctor
if (args.doctor) {
  let bad = 0; const say = (ok, what, hint = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok     ' : 'MISSING'} ${what}${!ok && hint ? '   -> ' + hint : ''}`); };
  const ff = has('ffmpeg') ? spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout + spawnSync('ffmpeg', ['-hide_banner', '-devices'], { encoding: 'utf8' }).stdout : '';
  say(+process.versions.node.split('.')[0] >= 18, `node ${process.versions.node} (18 or newer)`, 'install Node 18+ (nodejs.org or nvm)');
  say(!!has('Xvfb'), 'Xvfb (virtual screen)', 'sudo apt install xvfb'); say(!!has('xdpyinfo'), 'xdpyinfo (checks the virtual screen is really up)', 'sudo apt install x11-utils'); say(!!has('ffmpeg'), 'ffmpeg', 'sudo apt install ffmpeg');
  say(/libx264/.test(ff) && /aac/.test(ff), 'ffmpeg has libx264 and aac', 'use the distro ffmpeg, not a minimal build'); say(/x11grab/.test(ff), 'ffmpeg can record an X screen (x11grab)', 'use the distro ffmpeg');
  say(!!cfg.chrome, `Chrome${cfg.chrome ? ' (' + cfg.chrome + ')' : ''}`, 'install Google Chrome from google.com/chrome (the .deb). Ubuntu\'s "chromium" is a snap and misbehaves on a virtual screen');
  if (cfg.audio === 'pulse') { say(!!has('pulseaudio') || !!has('pipewire-pulse'), 'PulseAudio (or pipewire-pulse)', 'sudo apt install pulseaudio pulseaudio-utils'); say(!!has('pactl'), 'pactl', 'sudo apt install pulseaudio-utils'); say(/pulse/.test(ff), 'ffmpeg can record PulseAudio', 'use the distro ffmpeg'); }
  const cores = os.cpus().length; say(cores >= 4, `${cores} CPU cores (4 or more recommended: the browser and the video encoder share them)`, 'a 2-core machine will drop frames');
  say(fs.existsSync(path.join(os.homedir(), '.config', 'wrb-live', 'stream.env')) || cfg.sink !== 'youtube', 'stream key file ~/.config/wrb-live/stream.env (YT_STREAM_KEY=...)', 'create it, chmod 600; the key is in YouTube Studio > Go live > Stream');
  console.log(bad ? `\n${bad} thing(s) to fix` : '\nall good'); process.exit(bad ? 1 : 0);
}

// ---- where the video goes
let sinkUrl, sinkFmt = 'flv';
if (cfg.sink === 'youtube') { const key = secrets.YT_STREAM_KEY; if (!key) { console.error('no stream key: put YT_STREAM_KEY=... in ~/.config/wrb-live/stream.env (chmod 600), or use --sink file:<path> to try it without YouTube'); process.exit(1); } sinkUrl = `${secrets.RTMP_URL || 'rtmp://a.rtmp.youtube.com/live2'}/${key}`; cfg.sinkSecret = key; }
else if (cfg.sink.startsWith('file:')) sinkUrl = path.resolve(cfg.sink.slice(5)); else sinkUrl = cfg.sink;
const mask = (t) => (cfg.sinkSecret ? String(t).split(cfg.sinkSecret).join('****') : String(t));
if (!cfg.chrome) { console.error('Chrome not found: run --doctor'); process.exit(1); }

// ---- logging
fs.mkdirSync(cfg.logDir, { recursive: true });
const logs = new Map(), logOf = (n) => { if (!logs.has(n)) logs.set(n, { f: path.join(cfg.logDir, n + '.log'), s: null }); const l = logs.get(n); if (!l.s) l.s = fs.createWriteStream(l.f, { flags: 'a' }); return l; };
setInterval(() => { for (const l of logs.values()) { try { if (l.s && fs.statSync(l.f).size > 5e6) { l.s.end(); fs.renameSync(l.f, l.f + '.1'); l.s = null; } } catch { /* a log is never worth stopping the show */ } } }, 60000).unref();
const say = (n, m) => { const line = `${new Date().toISOString()} [${n}] ${mask(m)}`; console.log(line); logOf('supervisor').s.write(line + '\n'); };
const pipeLog = (n, ch) => { const l = logOf(n); for (const s of [ch.stdout, ch.stderr]) s && s.on('data', (d) => l.s.write(mask(d.toString()))); };

// ---- keeping a process up
const procs = [];
class Proc {
  constructor(name, cmd, argv, { env = {}, onData = null, wait = 0, gentle = false } = {}) { Object.assign(this, { name, cmd, argv, env, onData, fails: 0, up: 0, ch: null, want: false, restarts: 0, wait, gentle }); procs.push(this); }   // gentle: stopped with SIGTERM first (Xvfb cleans up its own lock and socket that way); SIGKILL only if it will not go
  start() {
    this.want = true; const ch = spawn(this.cmd, typeof this.argv === 'function' ? this.argv() : this.argv, { env: { ...process.env, ...this.env }, stdio: ['ignore', 'pipe', 'pipe'] }); this.ch = ch; this.up = Date.now(); pipeLog(this.name, ch); if (this.onData) ch.stdout.on('data', (d) => this.onData(d.toString()));
    ch.on('error', (e) => say(this.name, 'could not start: ' + e.message));
    ch.on('exit', (code, sig) => { if (this.ch !== ch) return; this.ch = null; if (!this.want) return; if (Date.now() - this.up > 60000) this.fails = 0; this.fails++; const wait = Math.min(30000, 1000 * 2 ** Math.min(this.fails, 5)); this.restarts++; say(this.name, `exited (${sig || code}); starting again in ${wait / 1000} s`); setTimeout(() => this.want && !this.ch && this.start(), wait); });
  }
  kill() { this.want = false; const ch = this.ch; if (ch) { try { ch.kill('SIGTERM'); } catch { /* gone already */ } if (this.gentle) setTimeout(() => { if (ch.exitCode === null && ch.signalCode === null) { try { ch.kill('SIGKILL'); } catch { /* gone */ } } }, 3000).unref(); } }
  restart(why) { say(this.name, 'restarting: ' + why); const old = this.ch; this.fails = 0; this.want = true; if (old) { this.ch = null; if (this.gentle && old.pid) stopPid(old.pid); else { try { old.kill('SIGKILL'); } catch { /* gone */ } } } setTimeout(() => this.want && !this.ch && this.start(), 1500); this.restarts++; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// every way out of the supervisor stops what it started: a failed start-up used to leave the virtual screen (Xvfb) running, and the next start then found the old one in the way
// the others (Chrome, ffmpeg, the bridge) are stopped hard and at once; the virtual screen last and politely: SIGTERM, a wait of up to 3 s, SIGKILL only if it is still there, then whatever it left behind is cleared
const reap = () => {
  for (const p of [...procs].reverse()) { p.want = false; if (p.ch && !p.gentle) { try { p.ch.kill('SIGKILL'); } catch { /* gone already */ } } }
  for (const p of [...procs].reverse()) if (p.gentle && p.ch && p.ch.pid) stopPid(p.ch.pid);
  cleanStale(cfg.display);
};
process.on('exit', reap);
const bail = (msg, code = 1) => { say('supervisor', msg); reap(); process.exit(code); };
const until = async (f, ms, what) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch { /* not yet */ } await sleep(250); } say('supervisor', `gave up waiting for ${what}`); return false; };
const health = async () => (await fetch(`http://127.0.0.1:${cfg.port}/health`, { signal: AbortSignal.timeout(2500) })).json();

// ---- 1. the virtual screen
const stale = cleanStale(cfg.display, { log: (m) => say('supervisor', m) }); if (stale.busy) bail(stale.busy);
const xvfb = new Proc('xvfb', 'Xvfb', [cfg.display, '-screen', '0', `${W}x${H}x24`, '-nolisten', 'tcp', '-ac'], { gentle: true }); xvfb.start();
let warnedNoXdpyinfo = false;
if (!(await until(() => xReady(cfg.display, { onFallback: () => { if (!warnedNoXdpyinfo) { warnedNoXdpyinfo = true; say('supervisor', 'xdpyinfo is not installed (sudo apt install x11-utils): checking the screen by its socket file instead'); } } }), 15000, 'the virtual screen'))) bail('the virtual screen did not start: stopping');
// ---- 2. audio
const pulse = cfg.audio === 'pulse';
if (pulse) {
  spawnSync('pulseaudio', ['--start', '--exit-idle-time=-1'], { stdio: 'ignore' });
  if (!(await until(() => spawnSync('pactl', ['info'], { stdio: 'ignore' }).status === 0, 10000, 'PulseAudio'))) bail('PulseAudio did not start: stopping (and taking the virtual screen down with it)');
  if (!spawnSync('pactl', ['list', 'short', 'sinks'], { encoding: 'utf8' }).stdout.includes(SINK_NAME)) spawnSync('pactl', ['load-module', 'module-null-sink', `sink_name=${SINK_NAME}`, 'sink_properties=device.description=WRB']);
  spawnSync('pactl', ['set-default-sink', SINK_NAME]); say('audio', `PulseAudio ready, recording ${SINK_NAME}.monitor`);
}
// ---- 3. the bridge
let bridge = null; if (!cfg.noBridge) { bridge = new Proc('bridge', process.execPath, [path.join(ROOT, 'live/bridge/server.mjs'), '--port', String(cfg.port), ...(cfg.stateDir ? ['--state-dir', cfg.stateDir] : []), ...cfg.bridgeArgs]); bridge.start(); }
if (!(await until(async () => (await health()).ok, 20000, 'the bridge'))) bail('the bridge did not start: stopping');
// ---- 4. the browser
const profile = path.join(os.tmpdir(), 'wrb-chrome-profile');
const pageUrl = `http://127.0.0.1:${cfg.port}/live/host/host.html?${[cfg.hostQuery, pulse ? '' : 'mute=1'].filter(Boolean).join('&')}`;
const chrome = new Proc('chrome', cfg.chrome, [`--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-infobars', '--noerrdialogs', '--disable-session-crashed-bubble', '--hide-scrollbars', '--kiosk', `--app=${pageUrl}`, `--window-size=${W},${H}`, '--window-position=0,0',
  '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion,Translate', '--disable-gpu',
  ...(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : [])], { env: { DISPLAY: cfg.display, ...(pulse ? { PULSE_SINK: SINK_NAME } : {}) } });
chrome.start(); let chromeSince = Date.now();
await until(async () => (await health()).host, 40000, 'the page to report in');
// ---- 5. the encoder
const prog = { at: Date.now(), speed: 0, fps: 0, frame: 0, bitrate: '', low: 0, outUs: 0, dup: 0, drop: 0, hist: [], pace: 'warming up', paceBad: 0, paceRestarts: 0, window: 0 };
const ffArgs = () => ffmpegArgs({ display: cfg.display, W, H, fps: cfg.fps, kbps: cfg.kbps, pulse, sinkName: SINK_NAME, fmt: sinkFmt, url: sinkUrl, audioDelay: cfg.audioDelay, videoDelay: cfg.videoDelay });
// The pace guard looks at how much video ffmpeg has made against how much real time has passed, over the last 30 s (the speed ffmpeg prints is an average since it started, which hides a problem for a long time).
const paceWindow = () => { const h = prog.hist, a = h[0], b = h[h.length - 1]; return h.length > 5 && b.t - a.t > 20000 ? (b.out - a.out) / ((b.t - a.t) / 1000) : 0; };
let buf = ''; const onProg = (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); const [k, v] = line.split('='); if (k === 'frame') prog.frame = +v; else if (k === 'fps') prog.fps = +v; else if (k === 'bitrate') prog.bitrate = v; else if (k === 'out_time_us') prog.outUs = +v || 0; else if (k === 'dup_frames') prog.dup = +v || 0; else if (k === 'drop_frames') prog.drop = +v || 0; else if (k === 'speed') { prog.speed = parseFloat(v) || 0; prog.low = prog.speed && prog.speed < 0.9 ? prog.low + 1 : 0; } else if (k === 'progress') { prog.at = Date.now(); if (prog.hist.length && prog.outUs / 1e6 < prog.hist[prog.hist.length - 1].out - 1) prog.hist = []; prog.hist.push({ t: prog.at, out: prog.outUs / 1e6 }); while (prog.hist.length && prog.at - prog.hist[0].t > 30000) prog.hist.shift(); prog.window = paceWindow(); } } };
const ffmpeg = new Proc('ffmpeg', 'ffmpeg', ffArgs, { onData: onProg }); ffmpeg.start(); say('supervisor', `streaming ${W}x${H} at ${cfg.fps} fps, ${cfg.kbps} kbps, to ${cfg.sink === 'youtube' ? 'YouTube' : mask(sinkUrl)}; page ${pageUrl}`);

// ---- watching
let lastFrames = -1, lastFramesAt = Date.now(), noHost = Date.now(), warnedLow = 0, warnedPace = 0; const started = Date.now();
const status = () => ({ at: new Date().toISOString(), upSeconds: Math.round((Date.now() - started) / 1000), restarts: { chrome: chrome.restarts, ffmpeg: ffmpeg.restarts, bridge: bridge ? bridge.restarts : 0, xvfb: xvfb.restarts }, ffmpeg: { fps: prog.fps, speed: prog.speed, bitrate: prog.bitrate, frame: prog.frame, outSec: +(prog.outUs / 1e6).toFixed(3), progAt: prog.at, pace30s: +prog.window.toFixed(3), pace: prog.pace, paceRestarts: prog.paceRestarts, dup: prog.dup, drop: prog.drop }, host: null });
const watch = setInterval(async () => {
  try {
    const h = await health().catch(() => null), st = status(); st.host = h && h.host;
    if (!h) { /* the bridge restarts itself through its Proc */ }
    else if (!h.host) { if (Date.now() - noHost > 45000 && chrome.ch) { chrome.restart('the page has not reported in for 45 s'); noHost = Date.now(); } }
    else {
      noHost = Date.now();
      if (h.host.ageSeconds > 15 && chrome.ch && Date.now() - chromeSince > 30000) { chrome.restart(`the page went quiet for ${h.host.ageSeconds} s`); chromeSince = Date.now(); }
      else if (h.host.frames !== lastFrames) { lastFrames = h.host.frames; lastFramesAt = Date.now(); }
      else if (Date.now() - lastFramesAt > 15000 && chrome.ch && Date.now() - chromeSince > 30000) { chrome.restart('the page stopped drawing frames for 15 s'); chromeSince = Date.now(); lastFramesAt = Date.now(); }
    }
    if (ffmpeg.ch && Date.now() - prog.at > 15000 && Date.now() - ffmpeg.up > 20000) { ffmpeg.restart('no progress for 15 s'); prog.at = Date.now(); }
    // THE PACE GUARD: after 60 s of warm-up the encoder must make 1.0 s of video per second (30 s window, 0.95 to 1.05 is fine). Fast means the timestamps are wrong, slow means the machine is too busy.
    if (ffmpeg.ch && Date.now() - ffmpeg.up > 60000 && prog.window) {
      const w = prog.window, bad = w > 1.05 ? 'fast' : w < 0.95 ? 'slow' : '';
      if (!bad) { prog.pace = 'ok'; prog.paceBad = 0; } else { prog.pace = bad; prog.paceBad++; }
      if (prog.paceBad >= 6 && bad === 'fast' && prog.paceRestarts < 2) { prog.paceRestarts++; prog.paceBad = 0; prog.hist = []; prog.window = 0; say('supervisor', `PACE: the encoder has run fast (${w.toFixed(2)}x over 30 s); restarting ffmpeg to reset its clocks (restart ${prog.paceRestarts} of 2)`); ffmpeg.restart('pace guard: running fast'); }
      else if (prog.paceBad >= 6 && Date.now() - warnedPace > 120000) { warnedPace = Date.now(); say('supervisor', `PACE WARNING: the encoder is running at ${w.toFixed(2)}x real time over the last 30 s (${bad}). ${bad === 'slow' ? 'This machine is too busy for this picture: close other work, lower --kbps or use more cores.' : 'It has already been restarted ' + prog.paceRestarts + ' time(s); send live/out or ~/.local/state/wrb-live/ffmpeg.log to whoever maintains this.'}`); }
    }
    if (prog.low > 30 && Date.now() - warnedLow > 120000) { warnedLow = Date.now(); say('supervisor', `WARNING: the encoder is running at ${prog.speed}x (below real time): this machine is too slow for this picture. Close other work, lower --kbps or use more cores`); }
    fs.writeFileSync(path.join(cfg.logDir, 'status.json'), JSON.stringify(st, null, 1));
  } catch (e) { say('supervisor', 'watch error: ' + e.message); }
}, 3000);
const heart = setInterval(() => { try { const s = JSON.parse(fs.readFileSync(path.join(cfg.logDir, 'status.json'), 'utf8')); say('status', `up ${s.upSeconds}s  encoder ${s.ffmpeg.fps} fps ${s.ffmpeg.speed}x (30 s: ${s.ffmpeg.pace30s}x ${s.ffmpeg.pace}) dup ${s.ffmpeg.dup} drop ${s.ffmpeg.drop} ${s.ffmpeg.bitrate}  page frames ${s.host ? s.host.frames : '-'} beats ${s.host ? s.host.beats : '-'} runs ${s.host ? s.host.runs : '-'} errors ${s.host ? s.host.errors : '-'}  audio ${s.host && s.host.audio ? s.host.audio.state + ' ' + s.host.audio.level : '-'}  restarts ${JSON.stringify(s.restarts)}`); } catch { /* not yet */ } }, 30000);
const stop = (sig) => { say('supervisor', `stopping (${sig})`); clearInterval(watch); clearInterval(heart); for (const p of [...procs].reverse()) p.kill(); if (pulse) spawnSync('pactl', ['unload-module', 'module-null-sink'], { stdio: 'ignore' }); setTimeout(() => process.exit(0), 1500); };
process.on('SIGINT', () => stop('SIGINT')); process.on('SIGTERM', () => stop('SIGTERM'));
