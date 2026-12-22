// THE WINDOWS STREAM SUPERVISOR: turns the host page into a YouTube live stream on a Windows 10/11 PC (or any machine with Chrome and ffmpeg), and keeps it up. One click: live\windows\START-STREAM.bat.
//   node live/stream/supervisor-win.mjs --doctor                 checks this PC has everything (Node, Chrome, ffmpeg, the stream key) and says what to install
//   node live/stream/supervisor-win.mjs --set-key                asks for the YouTube stream key and saves it outside the project
//   node live/stream/supervisor-win.mjs --set-video-id           asks for the link (or id) of your YouTube broadcast and saves it outside the project (WRB_VIDEO_ID in stream.env)
//   node live/stream/supervisor-win.mjs [--sink youtube|file:<path>|rtmps://...] [--encoder x264|nvenc|qsv|amf] [--kbps 6800] [--audio-delay SECONDS] [--video-delay SECONDS] [--bridge-args "--source youtube --video-id <link>"]
//                                       [--layout wide|vertical|dual] [--sink-vertical <url|file:path>] [--monitor-size WxH] [--offset-x N] [--offset-y N] [--v-res WxH] [--v-offset-x N] [--v-kbps N] [--hide-taskbar] [--legacy-queue]   (v12: see "LAYOUTS" below)
//                                       [--video-id <link or id>] [--no-chat] [--capture gdigrab|ddagrab] [--state-dir <folder>] [--host-query "crowd=3"] [--chrome <path>] [--ffmpeg <path>] [--mute-local] [--no-dpi-fix] [--stop-after SECONDS] [--port 8787] [--pcm-port 8788] [--no-bridge]
// What it runs, and restarts if it dies or goes quiet:
//   1. the bridge   live/bridge/server.mjs: serves the page, brings in YouTube chat, receives the page's own sound (/pcm) and passes it on to ffmpeg (--pcm-to)
//   2. Chrome       full screen on the main monitor showing the host page (a private profile folder: your own Chrome is never touched). Heartbeat every 5 s: if the page goes quiet it is restarted
//   3. ffmpeg       records the main monitor with gdigrab + the page's sound, encodes H.264 + AAC and sends it to YouTube over RTMPS (or a file). Same pace guard as the Linux stream
// LAYOUTS (v12): --layout wide (default) is the 16:9 show. --layout vertical streams the 9:16 phone view instead (the one YouTube's Shorts live feed takes). --layout dual sends BOTH from one ffmpeg: the 16:9 page on the main monitor and the 9:16
// page on the monitor to its right, the second to --sink-vertical (or YT_STREAM_KEY_VERTICAL in stream.env; save it with SET-VERTICAL-KEY.bat). The capture is ONE region of the desktop (--monitor-size WxH of the monitor that carries the show,
// --offset-x/--offset-y its top-left corner on the Windows desktop; defaults 1920x1080 at 0,0), never every monitor joined. See live/stream/winenv.mjs layoutPlan for the sizes. Chat is read from ONE broadcast (WRB_VIDEO_ID).
// --hide-taskbar: the Windows taskbar is set to "automatically hide" while the stream runs (restored on exit), so it cannot sit over the picture. --legacy-queue: put -thread_queue_size back on the inputs (only for an old ffmpeg that wants it).
// NO sound card, "Stereo Mix" or virtual cable is needed: the page sends its sound to the bridge itself (live/host/pcm-tap.js). You can hear it on the PC's speakers too (--mute-local turns that off).
// The stream key and YouTube sign-in are in %APPDATA%\wrb-live\ (stream.env, youtube.env), never in the project folder; the key is masked in every log. RTMP_URL there overrides the default rtmps://a.rtmps.youtube.com:443/live2.
// THE CHAT comes with a plain double-click: the broadcast is WRB_VIDEO_ID in stream.env (or --video-id); the bridge is started with  --source youtube --video-id <id> --poll-subs 20 --poll-viewers 30.
// If it is not set the supervisor asks once (and saves the answer), or, with nobody to ask, says so clearly and stops. --no-chat goes live without chat on purpose; --bridge-args still wins over all of this.
// A recording (--sink file:...) has no chat unless you give --video-id.
// STATUS: written for Windows 10/11 and NEVER RUN ON WINDOWS (the build sandbox is Linux). Everything that does not touch Windows itself (the sound path, the ffmpeg command line, the watchdogs, the file locations) is tested here;
// the screen grab (gdigrab), the Chrome launch and the process clean-up need your first run on the PC. Run --doctor first, then a --sink file:test.flv run, then live\tools\sync-check.mjs.
import { parseArgs } from './args.mjs';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { loadEnvFile, writeEnvFile, videoIdOf, defaultEnvFile } from '../bridge/youtube.mjs';
import { ffmpegArgsWin } from './ffargs.mjs';
import { secretsDir, chromeCandidates, ffmpegCandidates, chromeArgs, chatPlan, NO_VIDEO_ID_MESSAGE, layoutPlan, taskbarScript, taskbarCommand } from './winenv.mjs';

const WIN = process.platform === 'win32', ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = parseArgs(process.argv.slice(2)), str = (k) => (args[k] && args[k] !== true ? String(args[k]) : null);
const CONF = secretsDir(), KEY_FILE = path.join(CONF, 'stream.env');
const TASKBAR_FILE = path.join(path.dirname(KEY_FILE), 'taskbar-state.txt');   // v12: the taskbar setting as it was before --hide-taskbar, so it can be put back even after a crash (--restore-taskbar)
const secrets = { ...loadEnvFile(KEY_FILE), ...process.env };
const which = (c) => { const r = spawnSync(WIN ? 'where' : 'sh', WIN ? [c] : ['-c', `command -v ${c}`], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : ''; };
const firstFile = (list) => list.find((f) => f && fs.existsSync(f)) || '';
const sz = (v, d) => { const m = String(v || '').match(/^(\d+)\s*x\s*(\d+)$/i); return m ? { w: +m[1], h: +m[2] } : d; }, numArg = (k, envK, d = 0) => { const v = str(k) ?? secrets[envK]; return v != null && v !== '' && Number.isFinite(+v) ? +v : d; };
const cfg = { port: +(args.port || 8787), pcmPort: +(args['pcm-port'] || 8788), fps: +(args.fps || 30), kbps: +(args.kbps || 6800), res: String(args.res || '1920x1080'), encoder: String(args.encoder || 'x264'), audioDelay: Math.max(0, +(str('audio-delay') || secrets.WRB_AUDIO_DELAY || 0) || 0), videoDelay: Math.max(0, +(str('video-delay') || secrets.WRB_VIDEO_DELAY || 0) || 0),
  sink: String(args.sink || 'youtube'), hostQuery: str('host-query') || '', bridgeArgs: str('bridge-args') ? str('bridge-args').split(/\s+/).filter(Boolean) : [], noBridge: !!args['no-bridge'], noChat: !!args['no-chat'], videoId: str('video-id') || '', stateDir: str('state-dir') ? path.resolve(str('state-dir')) : '', capture: String(str('capture') || secrets.WRB_CAPTURE || 'gdigrab').toLowerCase(), muteLocal: !!args['mute-local'], grab: str('grab-x11'),
  layout: String(str('layout') || secrets.WRB_LAYOUT || 'wide').toLowerCase(), sinkVertical: str('sink-vertical') || '', monitor: sz(str('monitor-size') || secrets.WRB_MONITOR_SIZE, null), offsetX: numArg('offset-x', 'WRB_OFFSET_X'), offsetY: numArg('offset-y', 'WRB_OFFSET_Y'), vRes: str('v-res') || secrets.WRB_V_RES || null, vOffsetX: str('v-offset-x') != null ? +str('v-offset-x') : (secrets.WRB_V_OFFSET_X != null && secrets.WRB_V_OFFSET_X !== '' ? +secrets.WRB_V_OFFSET_X : null), vOffsetY: str('v-offset-y') != null ? +str('v-offset-y') : null, vKbps: numArg('v-kbps', 'WRB_V_KBPS', 4500), hideTaskbar: !!args['hide-taskbar'] || /^(1|true|yes)$/i.test(String(secrets.WRB_HIDE_TASKBAR || '')), legacyQueue: !!args['legacy-queue'],   // grab-x11: test the whole thing on Linux with x11grab
  logDir: path.resolve(str('log-dir') || path.join(WIN ? process.env.LOCALAPPDATA || os.homedir() : path.join(os.homedir(), '.local', 'state'), 'wrb-live', 'logs')),
  chrome: str('chrome') || secrets.CHROME_BIN || (WIN ? firstFile(chromeCandidates()) : ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'].map(which).find(Boolean)) || '',
  ffmpeg: str('ffmpeg') || secrets.WRB_FFMPEG || (WIN ? which('ffmpeg') || firstFile(ffmpegCandidates()) : which('ffmpeg')) || '' };
const [W, H] = cfg.res.split('x').map(Number);
let lay; try { lay = layoutPlan({ layout: cfg.layout, W, H, monitor: cfg.monitor, offsetX: cfg.offsetX, offsetY: cfg.offsetY, vRes: cfg.vRes, vOffsetX: cfg.vOffsetX, vOffsetY: cfg.vOffsetY }); } catch (e) { console.error(e.message); process.exit(1); }

// ---- --set-key: ask for the stream key and save it outside the project
if (args['set-key']) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Paste your YouTube stream key (YouTube Studio > Go live > Stream > Stream key) and press Enter: ', (k) => { rl.close(); k = String(k || '').trim(); if (!k) { console.log('Nothing entered: nothing saved.'); process.exit(1); } writeEnvFile(KEY_FILE, { YT_STREAM_KEY: k }); console.log(`Saved to ${KEY_FILE} (outside the project, so it never goes into a zip or backup).`); process.exit(0); });
} else if (args['set-key-vertical']) {   // v12: the key of the SECOND broadcast (the 9:16 phone view for the Shorts live feed)
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Paste the stream key of your VERTICAL (9:16) YouTube broadcast and press Enter: ', (k) => { rl.close(); k = String(k || '').trim(); if (!k) { console.log('Nothing entered: nothing saved.'); process.exit(1); } writeEnvFile(KEY_FILE, { YT_STREAM_KEY_VERTICAL: k }); console.log(`Saved to ${KEY_FILE} (outside the project). START-STREAM-DUAL.bat now sends the phone view to it.`); process.exit(0); });
} else if (args['restore-taskbar']) {   // v12: put the Windows taskbar back after a crash (the supervisor normally does it by itself when it stops)
  let prev = 2; try { prev = +fs.readFileSync(TASKBAR_FILE, 'utf8').trim() || 2; } catch { /* no saved state: "always on top" is the Windows default */ }
  const [c, a] = taskbarCommand(taskbarScript('set', prev)); const r = spawnSync(c, a, { encoding: 'utf8' }); console.log(r.status === 0 ? `The taskbar is back to its old setting (${prev === 1 || prev === 3 ? 'automatically hidden' : 'always visible'}).` : 'Could not change the taskbar: ' + (r.stderr || r.error || '')); process.exit(r.status === 0 ? 0 : 1);
} else if (args['set-video-id']) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Paste the link (or the 11-character id) of your YouTube broadcast and press Enter: ', (k) => { rl.close(); const id = videoIdOf(String(k || '').trim()); if (!id) { console.log('That is not a YouTube video id or link: nothing saved.'); process.exit(1); } writeEnvFile(KEY_FILE, { WRB_VIDEO_ID: id }); console.log(`Saved broadcast ${id} to ${KEY_FILE}. START-STREAM.bat now reads the chat of this broadcast.`); process.exit(0); });
} else if (args.doctor) {
  let bad = 0; const say = (ok, what, hint = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok     ' : 'MISSING'} ${what}${!ok && hint ? '   -> ' + hint : ''}`); };
  const enc = cfg.ffmpeg ? spawnSync(cfg.ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout + spawnSync(cfg.ffmpeg, ['-hide_banner', '-devices'], { encoding: 'utf8' }).stdout + spawnSync(cfg.ffmpeg, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout : '';
  console.log(`THIS PC (${process.platform}): checking what the stream needs`);
  say(+process.versions.node.split('.')[0] >= 18, `Node.js ${process.versions.node} (18 or newer)`, 'install it: winget install OpenJS.NodeJS.LTS   (or nodejs.org)');
  say(!!cfg.chrome, `Chrome or Edge${cfg.chrome ? ' (' + cfg.chrome + ')' : ''}`, 'install Chrome: winget install Google.Chrome   (Edge works too)');
  say(!!cfg.ffmpeg, `ffmpeg${cfg.ffmpeg ? ' (' + cfg.ffmpeg + ')' : ''}`, 'install it: winget install Gyan.FFmpeg   then close and reopen this window');
  say(/libx264/.test(enc) && /\baac\b/.test(enc), 'ffmpeg has libx264 and aac', 'use the "full" build from gyan.dev, not a minimal one');
  say(!WIN || /gdigrab/.test(enc), 'ffmpeg can record the Windows screen (gdigrab)', 'use the Gyan.FFmpeg build');
  { const v = cfg.ffmpeg ? (spawnSync(cfg.ffmpeg, ['-version'], { encoding: 'utf8' }).stdout || '').split('\n')[0] : ''; console.log(`  info    ${v || 'ffmpeg version unknown'}   (v12: no -thread_queue_size is sent to the screen or sound input, which ffmpeg 9.1 refuses; --legacy-queue puts it back for an OLD ffmpeg)`); }
  console.log(`  info    layout: ${lay.layout}${lay.wide ? `; 16:9 stream looks at ${lay.wide.grabW}x${lay.wide.grabH} of the desktop from ${lay.wide.offsetX},${lay.wide.offsetY}` : ''}${lay.vertical ? `; 9:16 stream looks at ${lay.vertical.grabW}x${lay.vertical.grabH} from ${lay.vertical.offsetX},${lay.vertical.offsetY} and is sent as ${lay.vertical.W}x${lay.vertical.H}` : ''}   (--monitor-size, --offset-x, --offset-y change the region; gdigrab "desktop" alone would be EVERY monitor joined)`);
  if (lay.layout === 'dual') say(!!(cfg.sinkVertical || secrets.YT_STREAM_KEY_VERTICAL || cfg.sink.startsWith('file:')), 'a stream key for the vertical (9:16) broadcast', 'double-click SET-VERTICAL-KEY.bat (a second YouTube broadcast, with its own key)');
  if (WIN) console.log('  info    taskbar: on Windows 11 the taskbar comes back over the bottom of the picture when you click on another monitor. Use  --hide-taskbar  (START-STREAM.bat does not set it for you), or Settings > Personalisation > Taskbar > Taskbar behaviours > "Automatically hide the taskbar". Or capture with OBS (README-WINDOWS.md, "OBS alternative").');
  const filters = cfg.ffmpeg ? spawnSync(cfg.ffmpeg, ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout || '' : '';
  console.log(`  info    ddagrab (lighter on the CPU than gdigrab): ${/\bddagrab\b/.test(filters) ? 'this ffmpeg has it; try  --capture ddagrab  (never run on Windows by the author)' : 'not in this ffmpeg (needs ffmpeg 6 or newer); gdigrab is used'}`);
  say(/\brtmps\b|\btls\b|\bhttps\b/.test(enc), 'ffmpeg can send RTMPS (TLS)', 'use the Gyan.FFmpeg build (the TLS part is missing from this one)');
  if (cfg.encoder !== 'x264') say(new RegExp('h264_' + cfg.encoder).test(enc), `ffmpeg has the ${cfg.encoder} encoder`, 'use --encoder x264 (the CPU), or install a build with it');
  const cores = os.cpus().length; say(cores >= 4, `${cores} CPU cores (4 or more recommended: the browser and the video encoder share them)`, 'a 2-core PC will drop frames; try --encoder nvenc (NVIDIA), qsv (Intel) or amf (AMD)');
  say(fs.existsSync(KEY_FILE) || cfg.sink !== 'youtube', `stream key file ${KEY_FILE}`, 'double-click SET-STREAM-KEY.bat');
  { const id = videoIdOf(secrets.WRB_VIDEO_ID || ''); say(!!id, `YouTube broadcast for the chat (WRB_VIDEO_ID${id ? ' = ' + id : ''})`, 'double-click SET-VIDEO-ID.bat and paste the link of your broadcast (or start with --no-chat)');
    const ye = { ...loadEnvFile(defaultEnvFile()), ...process.env }; say(!!(ye.YT_CLIENT_ID && ye.YT_CLIENT_SECRET && ye.YT_REFRESH_TOKEN), `YouTube sign-in for the chat (${defaultEnvFile()})`, 'node live\\bridge\\youtube-auth.mjs --client-json <your client_secret file>   (see README-WINDOWS.md, step 3)'); }
  console.log(WIN ? '\n  Also: set Windows display scaling to 100% if you can (Settings > System > Display), and use the main monitor at 1920x1080. Other sizes still work (the picture is scaled and may get black bars).' : '');
  console.log(bad ? `\n${bad} thing(s) to fix` : '\nall good'); process.exit(bad ? 1 : 0);
}
if (args['set-key'] || args['set-video-id'] || args.doctor) { /* one of the commands above is already running; stop here */ } else await main();

async function main() {
  // ---- where the video goes
  let sinkUrl, sinkFmt = 'flv', secret = '';
  if (cfg.sink === 'youtube') { const key = secrets.YT_STREAM_KEY; if (!key) { console.error(`no stream key: double-click SET-STREAM-KEY.bat (it saves the key in ${KEY_FILE}), or use --sink file:<path> to try without YouTube`); process.exit(1); } secret = key; sinkUrl = `${secrets.RTMP_URL || 'rtmps://a.rtmps.youtube.com:443/live2'}/${key}`; }
  else if (cfg.sink.startsWith('file:')) sinkUrl = path.resolve(cfg.sink.slice(5)); else sinkUrl = cfg.sink;
  // v12: the 9:16 stream's own destination. --layout vertical sends ONLY the phone view (to --sink-vertical if given, else to the normal stream key); --layout dual sends both: the 16:9 show to the normal key, the phone view to
  // --sink-vertical, or to YT_STREAM_KEY_VERTICAL in stream.env (SET-VERTICAL-KEY.bat), or beside the recording as <name>.vertical.<ext> for a file test.
  let sinkUrlV = '', secretV = '';
  if (lay.layout === 'dual' || (lay.layout === 'vertical' && cfg.sinkVertical)) {
    const sv = cfg.sinkVertical;
    if (sv.startsWith('file:')) sinkUrlV = path.resolve(sv.slice(5));
    else if (sv) sinkUrlV = sv;
    else if (secrets.YT_STREAM_KEY_VERTICAL) { secretV = secrets.YT_STREAM_KEY_VERTICAL; sinkUrlV = `${secrets.RTMP_URL || 'rtmps://a.rtmps.youtube.com:443/live2'}/${secretV}`; }
    else if (cfg.sink.startsWith('file:')) { const e = path.extname(sinkUrl); sinkUrlV = sinkUrl.slice(0, sinkUrl.length - e.length) + '.vertical' + e; }
    else { console.error(`--layout dual needs a second stream key for the phone view: double-click SET-VERTICAL-KEY.bat (it saves YT_STREAM_KEY_VERTICAL in ${KEY_FILE}), or pass --sink-vertical <rtmp url or file:path>. (A second broadcast with its own key, set to Vertical, is what the Shorts live feed takes.)`); process.exit(1); }
    if (sinkUrlV === sinkUrl && sinkUrl) { console.error('--sink-vertical points at the same place as the main stream: they would overwrite each other'); process.exit(1); }
  }
  const mask = (t) => { let o = String(t); for (const k of [secret, secretV]) if (k) o = o.split(k).join('****'); return o; };
  if (!cfg.chrome) { console.error('Chrome (or Edge) not found: run CHECK-THIS-PC.bat'); process.exit(1); }
  if (!cfg.ffmpeg) { console.error('ffmpeg not found: run CHECK-THIS-PC.bat'); process.exit(1); }
  if (cfg.capture !== 'gdigrab' && cfg.capture !== 'ddagrab') { console.error(`--capture ${cfg.capture}: use gdigrab (the default) or ddagrab`); process.exit(1); }

  // ---- the chat: which YouTube broadcast the bridge reads (see the header). A recording has no chat unless a broadcast is named.
  const fileSink = cfg.sink.startsWith('file:'), chatOff = cfg.noChat || (fileSink && !cfg.videoId && !cfg.bridgeArgs.length);
  const planNow = () => chatPlan({ bridgeArgs: cfg.bridgeArgs, videoId: cfg.videoId || secrets.WRB_VIDEO_ID || '', noChat: chatOff, noBridge: cfg.noBridge, parseId: videoIdOf });
  let plan = planNow();
  if ((plan.mode === 'missing' || plan.mode === 'bad') && process.stdin.isTTY) {   // somebody is at the keyboard: ask once and save the answer
    if (plan.mode === 'bad') console.log(`WRB_VIDEO_ID is "${plan.value}", which is not a YouTube video id or link.`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), answer = await new Promise((r) => { rl.on('close', () => r('')); rl.question('Paste the link (or the 11-character id) of your YouTube broadcast so the chat can vote, then press Enter: ', (a) => { r(String(a || '').trim()); rl.close(); }); });
    const id = answer ? videoIdOf(answer) : null;
    if (answer && !id) console.log('That is not a YouTube video id or link.');
    if (id) { writeEnvFile(KEY_FILE, { WRB_VIDEO_ID: id }); secrets.WRB_VIDEO_ID = id; cfg.videoId = id; console.log(`Saved to ${KEY_FILE}. Next time START-STREAM.bat uses it without asking; SET-VIDEO-ID.bat changes it.`); plan = planNow(); }
  }
  if (plan.mode === 'missing' || plan.mode === 'bad') {
    for (const line of plan.mode === 'bad' ? [`WRB_VIDEO_ID is "${plan.value}", which is not a YouTube video id or link.`, ...NO_VIDEO_ID_MESSAGE(KEY_FILE).slice(1)] : NO_VIDEO_ID_MESSAGE(KEY_FILE)) console.error(line);
    process.exit(1);
  }
  if (plan.mode === 'youtube') {
    const ye = { ...loadEnvFile(defaultEnvFile()), ...process.env };
    if (!ye.YT_CLIENT_ID || !ye.YT_CLIENT_SECRET || !ye.YT_REFRESH_TOKEN) { console.error(`NO YOUTUBE SIGN-IN FOUND (looked in ${defaultEnvFile()}), so the chat cannot be read.\n  Sign in once:  node live\\bridge\\youtube-auth.mjs --client-json <your client_secret file>   (README-WINDOWS.md, step 3)\n  Or go live without chat on purpose with --no-chat.`); process.exit(1); }
  }
  const chatNote = plan.mode === 'youtube' ? `chat: reading broadcast ${plan.videoId} (subscribers every 20 s, viewers every 30 s)` : plan.mode === 'custom' ? `chat: bridge arguments as typed (${plan.args.join(' ')})` : `chat: OFF (${plan.mode === 'none' && plan.why ? plan.why : fileSink ? 'a recording has no chat unless you add --video-id <link>' : 'switched off'})`;

  // ---- logging
  fs.mkdirSync(cfg.logDir, { recursive: true });
  const logs = new Map(), logOf = (n) => { if (!logs.has(n)) logs.set(n, { f: path.join(cfg.logDir, n + '.log'), s: null }); const l = logs.get(n); if (!l.s) l.s = fs.createWriteStream(l.f, { flags: 'a' }); return l; };
  setInterval(() => { for (const l of logs.values()) { try { if (l.s && fs.statSync(l.f).size > 5e6) { l.s.end(); fs.renameSync(l.f, l.f + '.1'); l.s = null; } } catch { /* a log is never worth stopping the show */ } } }, 60000).unref();
  const say = (n, m) => { const line = `${new Date().toISOString()} [${n}] ${mask(m)}`; console.log(line); logOf('supervisor').s.write(line + '\n'); };
  say('supervisor', chatNote);
  const pipeLog = (n, ch) => { const l = logOf(n); for (const s of [ch.stdout, ch.stderr]) s && s.on('data', (d) => l.s.write(mask(d.toString()))); };

  // ---- keeping a process up (on Windows a process is stopped with taskkill /T, which also takes its children)
  const procs = [], killTree = (ch, hard) => { if (!ch || ch.exitCode !== null) return; try { if (WIN) spawnSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); else ch.kill(hard ? 'SIGKILL' : 'SIGTERM'); } catch { /* gone already */ } };
  class Proc {
    constructor(name, cmd, argv, { env = {}, onData = null } = {}) { Object.assign(this, { name, cmd, argv, env, onData, fails: 0, up: 0, ch: null, want: false, restarts: 0 }); procs.push(this); }
    start() {
      this.want = true; const ch = spawn(this.cmd, typeof this.argv === 'function' ? this.argv() : this.argv, { env: { ...process.env, ...this.env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: false }); this.ch = ch; this.up = Date.now(); pipeLog(this.name, ch); if (this.onData) ch.stdout.on('data', (d) => this.onData(d.toString()));
      ch.on('error', (e) => say(this.name, 'could not start: ' + e.message));
      ch.on('exit', (code, sig) => { if (this.ch !== ch) return; this.ch = null; if (!this.want) return; if (Date.now() - this.up > 60000) this.fails = 0; this.fails++; const wait = Math.min(30000, 1000 * 2 ** Math.min(this.fails, 5)); this.restarts++; say(this.name, `exited (${sig || code}); starting again in ${wait / 1000} s`); setTimeout(() => this.want && !this.ch && this.start(), wait); });
    }
    kill() { this.want = false; killTree(this.ch); }
    restart(why) { say(this.name, 'restarting: ' + why); const old = this.ch; this.fails = 0; this.want = true; if (old) { this.ch = null; killTree(old, true); } setTimeout(() => this.want && !this.ch && this.start(), 1500); this.restarts++; }
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reap = () => { for (const p of [...procs].reverse()) { p.want = false; killTree(p.ch, true); } };
  process.on('exit', reap);
  // v12: --hide-taskbar. The state before is saved to a file first, so a crash cannot leave the taskbar hidden for good (run START-STREAM.bat --restore-taskbar, or switch it in Windows Settings).
  let taskbarHidden = false;
  const taskbarBack = () => { if (!taskbarHidden) return; taskbarHidden = false; try { let prev = 2; try { prev = +fs.readFileSync(TASKBAR_FILE, 'utf8').trim() || 2; } catch { /* default */ } const [c, a2] = taskbarCommand(taskbarScript('set', prev)); spawnSync(c, a2, { stdio: 'ignore', timeout: 15000 }); } catch { /* it is only the taskbar */ } };
  if (cfg.hideTaskbar) {
    if (!WIN) say('supervisor', '--hide-taskbar does nothing on this computer (it is for Windows)');
    else try {
      const [c, a2] = taskbarCommand(taskbarScript('get')), r = spawnSync(c, a2, { encoding: 'utf8', timeout: 20000 }), cur = parseInt(String(r.stdout || '').trim(), 10);
      if (r.status === 0 && cur >= 0) { fs.mkdirSync(path.dirname(TASKBAR_FILE), { recursive: true }); fs.writeFileSync(TASKBAR_FILE, String(cur)); const [c2, a3] = taskbarCommand(taskbarScript('set', cur | 1)); const r2 = spawnSync(c2, a3, { encoding: 'utf8', timeout: 20000 }); taskbarHidden = r2.status === 0; say('supervisor', taskbarHidden ? 'the Windows taskbar is set to automatically hide while the stream runs (it comes back when the stream stops)' : 'could not hide the taskbar: set "Automatically hide the taskbar" by hand (Settings > Personalisation > Taskbar > Taskbar behaviours)'); }
      else say('supervisor', 'could not read the taskbar setting: set "Automatically hide the taskbar" by hand (Settings > Personalisation > Taskbar > Taskbar behaviours)');
    } catch (e) { say('supervisor', 'could not hide the taskbar (' + e.message + '): set "Automatically hide the taskbar" by hand'); }
  }
  process.on('exit', taskbarBack);
  const bail = (msg) => { say('supervisor', msg); reap(); process.exit(1); };
  const until = async (f, ms, what) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch { /* not yet */ } await sleep(250); } say('supervisor', `gave up waiting for ${what}`); return false; };
  const health = async () => (await fetch(`http://127.0.0.1:${cfg.port}/health`, { signal: AbortSignal.timeout(2500) })).json();

  // ffmpeg is told to look at the screen as a DPI-aware program (otherwise Windows display scaling makes the grab blurry or cropped): a per-user compatibility flag on ffmpeg.exe, undone with
  //   reg delete "HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers" /v "<path to ffmpeg.exe>" /f        (--no-dpi-fix skips it)
  if (WIN && !args['no-dpi-fix'] && path.isAbsolute(cfg.ffmpeg)) { const r = spawnSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers', '/v', cfg.ffmpeg, '/t', 'REG_SZ', '/d', '~ HIGHDPIAWARE', '/f'], { encoding: 'utf8' }); say('supervisor', r.status === 0 ? 'display scaling: ffmpeg marked DPI-aware for this user' : 'display scaling: could not mark ffmpeg DPI-aware (' + (r.stderr || '').trim() + '); set Windows scaling to 100% if the picture looks wrong'); }

  // ---- 1. the bridge
  let bridge = null; if (!cfg.noBridge) { bridge = new Proc('bridge', process.execPath, [path.join(ROOT, 'live/bridge/server.mjs'), '--port', String(cfg.port), '--pcm-to', `127.0.0.1:${cfg.pcmPort}`, ...(cfg.stateDir ? ['--state-dir', cfg.stateDir] : []), ...plan.args]); bridge.start(); }
  if (!(await until(async () => (await health()).ok, 20000, 'the bridge'))) bail('the bridge did not start: stopping');
  // ---- 2. the browser
  const profile = path.join(os.tmpdir(), 'wrb-chrome-profile'), profileV = path.join(os.tmpdir(), 'wrb-chrome-profile-vertical'), mon = { w: (cfg.monitor && cfg.monitor.w) || W, h: (cfg.monitor && cfg.monitor.h) || H };
  const pageOf = (q) => `http://127.0.0.1:${cfg.port}/live/host/host.html?${q.filter(Boolean).join('&')}`;
  const chromeTail = [...(!WIN && process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : [])], chromeEnv = cfg.grab ? { DISPLAY: cfg.grab } : {};
  let chrome, chromeV = null;
  if (lay.layout === 'vertical') {   // the phone view alone: this page runs the show AND draws it vertically (host.html?layout=vertical&res=...)
    chrome = new Proc('chrome', cfg.chrome, [...chromeArgs({ url: pageOf(['pcm=1', cfg.muteLocal ? 'local=0' : '', 'nofreeze=1', ...lay.vertical.query, cfg.hostQuery]), profile, W: mon.w, H: mon.h, x: lay.vertical.offsetX, y: lay.vertical.offsetY }), ...(cfg.muteLocal ? ['--disable-audio-output'] : []), ...chromeTail], { env: chromeEnv }); chrome.start();
  } else {   // the 16:9 show (and, for dual, it also posts its screen state to the bridge for the phone page)
    chrome = new Proc('chrome', cfg.chrome, [...chromeArgs({ url: pageOf(['pcm=1', cfg.muteLocal ? 'local=0' : '', 'nofreeze=1', ...lay.wide.query, cfg.hostQuery]), profile, W: mon.w, H: mon.h, x: lay.wide.offsetX, y: lay.wide.offsetY }), ...(cfg.muteLocal ? ['--disable-audio-output'] : []), ...chromeTail], { env: chromeEnv }); chrome.start();
    if (lay.layout === 'dual') {   // the phone page: no show, no sound, it only draws what the show page posts to the bridge. Its own browser profile, on the monitor to the right.
      chromeV = new Proc('chrome-vertical', cfg.chrome, [...chromeArgs({ url: pageOf([...lay.vertical.query, 'nofreeze=1']), profile: profileV, W: mon.w, H: mon.h, x: lay.vertical.offsetX, y: lay.vertical.offsetY }), '--mute-audio', ...chromeTail], { env: chromeEnv }); chromeV.start();
    }
  }
  let chromeSince = Date.now();
  if (!(await until(async () => (await health()).host, 40000, 'the page to report in'))) say('supervisor', 'the page has not reported in yet: starting the encoder anyway');
  // ---- 3. the encoder
  const prog = { at: Date.now(), speed: 0, fps: 0, frame: 0, bitrate: '', low: 0, outUs: 0, dup: 0, drop: 0, hist: [], pace: 'warming up', paceBad: 0, paceRestarts: 0, window: 0 };
  const videoInput = cfg.grab ? ['-thread_queue_size', '64', '-use_wallclock_as_timestamps', '1', '-f', 'x11grab', '-framerate', String(cfg.fps), '-video_size', `${W}x${H}`, '-draw_mouse', '0', '-i', `${cfg.grab}.0`] : null;
  const vcap = lay.vertical, wcap = lay.wide;   // what each stream looks at (see layoutPlan in winenv.mjs); a Linux test with --grab-x11 keeps the old whole-display grab and so ignores the region
  const ffArgs = () => ffmpegArgsWin({ W: lay.layout === 'vertical' ? vcap.W : W, H: lay.layout === 'vertical' ? vcap.H : H, fps: cfg.fps, kbps: lay.layout === 'vertical' ? (cfg.vKbps || cfg.kbps) : cfg.kbps, pcmPort: cfg.pcmPort, fmt: sinkFmt, url: lay.layout === 'vertical' ? (sinkUrlV || sinkUrl) : sinkUrl, audioDelay: cfg.audioDelay, videoDelay: cfg.videoDelay, encoder: cfg.encoder, capture: cfg.capture, videoInput,
    grabW: lay.layout === 'vertical' ? vcap.grabW : wcap.grabW, grabH: lay.layout === 'vertical' ? vcap.grabH : wcap.grabH, offsetX: lay.layout === 'vertical' ? vcap.offsetX : wcap.offsetX, offsetY: lay.layout === 'vertical' ? vcap.offsetY : wcap.offsetY, legacyQueue: cfg.legacyQueue,
    second: lay.layout === 'dual' ? { url: sinkUrlV, W: vcap.W, H: vcap.H, grabW: vcap.grabW, grabH: vcap.grabH, offsetX: vcap.offsetX, offsetY: vcap.offsetY, kbps: cfg.vKbps || 4500, fmt: 'flv',
      videoInput: cfg.grab ? ['-use_wallclock_as_timestamps', '1', '-f', 'x11grab', '-framerate', String(cfg.fps), '-video_size', `${vcap.grabW}x${vcap.grabH}`, '-draw_mouse', '0', '-i', `${cfg.grab}.0+${Math.max(0, vcap.offsetX)},${Math.max(0, vcap.offsetY)}`] : undefined } : null });   // (a Linux test with --grab-x11 grabs the phone corner of the one test display)
  const paceWindow = () => { const h = prog.hist, a = h[0], b = h[h.length - 1]; return h.length > 5 && b.t - a.t > 20000 ? (b.out - a.out) / ((b.t - a.t) / 1000) : 0; };
  let buf = ''; const onProg = (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); const [k, v] = line.split('='); if (k === 'frame') prog.frame = +v; else if (k === 'fps') prog.fps = +v; else if (k === 'bitrate') prog.bitrate = v; else if (k === 'speed') { prog.speed = parseFloat(v) || 0; prog.low = prog.speed && prog.speed < 0.97 ? prog.low + 1 : 0; } else if (k === 'dup_frames') prog.dup = +v; else if (k === 'drop_frames') prog.drop = +v; else if (k === 'out_time_us') { prog.outUs = +v; prog.hist.push({ t: Date.now(), out: +v / 1e6 }); if (prog.hist.length > 40) prog.hist.shift(); prog.window = paceWindow(); } else if (k === 'progress') prog.at = Date.now(); } };
  const ffmpeg = new Proc('ffmpeg', cfg.ffmpeg, ffArgs, { onData: onProg }); ffmpeg.start(); const vert = lay.layout === 'vertical', cap = vert ? vcap : wcap, mainUrl = vert ? (sinkUrlV || sinkUrl) : sinkUrl, mainIsYt = vert ? (!!secretV || (!sinkUrlV && cfg.sink === 'youtube')) : cfg.sink === 'youtube', dest = (u, yt) => (yt ? 'YouTube (RTMPS)' : mask(u)), how = cfg.grab ? 'x11grab' : cfg.capture;
  say('supervisor', lay.layout === 'dual'
    ? `streaming TWO pictures at ${cfg.fps} fps (${cfg.encoder}, ${how}): 16:9 ${W}x${H} at ${cfg.kbps} kbps from the screen region ${wcap.grabW}x${wcap.grabH} at ${wcap.offsetX},${wcap.offsetY} to ${dest(sinkUrl, cfg.sink === 'youtube')}; 9:16 ${vcap.W}x${vcap.H} at ${cfg.vKbps || 4500} kbps from the region ${vcap.grabW}x${vcap.grabH} at ${vcap.offsetX},${vcap.offsetY} to ${dest(sinkUrlV, !!secretV)}`
    : `streaming ${vert ? vcap.W : W}x${vert ? vcap.H : H}${vert ? ' (9:16)' : ''} at ${cfg.fps} fps, ${vert ? cfg.vKbps || cfg.kbps : cfg.kbps} kbps (${cfg.encoder}, ${how}) from the screen region ${cap.grabW}x${cap.grabH} at ${cap.offsetX},${cap.offsetY}, to ${dest(mainUrl, mainIsYt)}`);

  // ---- watching
  let chromeVSince = Date.now(), noFollower = 0, warnedEnded = 0, lastFrames = -1, lastFramesAt = Date.now(), noHost = Date.now(), warnedPace = 0, bridgeSeen = bridge ? bridge.restarts : 0, soundSince = Date.now(); const started = Date.now();
  const status = () => ({ at: new Date().toISOString(), upSeconds: Math.round((Date.now() - started) / 1000), layout: lay.layout, restarts: { chrome: chrome.restarts, ...(chromeV ? { chromeVertical: chromeV.restarts } : {}), ffmpeg: ffmpeg.restarts, bridge: bridge ? bridge.restarts : 0 }, ffmpeg: { fps: prog.fps, speed: prog.speed, bitrate: prog.bitrate, frame: prog.frame, outSec: +(prog.outUs / 1e6).toFixed(1), progAt: prog.at, dup: prog.dup, drop: prog.drop, pace30s: +prog.window.toFixed(3), pace: prog.pace } });
  const watch = setInterval(async () => {
    try {
      const h = await health().catch(() => null), st = status(); st.host = h && h.host; st.sound = h && h.pcm; st.chat = h && h.chat;
      if (h && h.chat && h.chat.state === 'ended' && Date.now() - warnedEnded > 600000) { warnedEnded = Date.now(); say('supervisor', 'CHAT WARNING: YouTube says the broadcast this chat belongs to is over. If WRB_VIDEO_ID is last week\'s broadcast, run SET-VIDEO-ID.bat with the new link and start again.'); }
      if (bridge && bridge.restarts !== bridgeSeen) { bridgeSeen = bridge.restarts; ffmpeg.restart('the bridge restarted, so the sound connection to ffmpeg was cut'); }
      if (!h) { /* the bridge restarts itself through its Proc */ }
      else if (!h.host) { if (Date.now() - noHost > 45000 && chrome.ch) { chrome.restart('the page has not reported in for 45 s'); noHost = Date.now(); } }
      else {
        noHost = Date.now();
        if (h.host.ageSeconds > 15 && chrome.ch && Date.now() - chromeSince > 30000) { chrome.restart(`the page went quiet for ${h.host.ageSeconds} s`); chromeSince = Date.now(); }
        else if (h.host.frames !== lastFrames) { lastFrames = h.host.frames; lastFramesAt = Date.now(); }
        else if (Date.now() - lastFramesAt > 15000 && chrome.ch && Date.now() - chromeSince > 30000) { chrome.restart('the page stopped drawing frames for 15 s'); chromeSince = Date.now(); lastFramesAt = Date.now(); }
        // the sound: the page sends a chunk every 100 ms. If none arrived for 20 s while the page is alive, the sound path is broken: restart the page (a new sound tap), and if ffmpeg lost its sound connection, ffmpeg too
        if (h.pcm && h.pcm.ageSeconds !== null && h.pcm.ageSeconds > 20 && Date.now() - soundSince > 60000 && chrome.ch) { chrome.restart(`no sound reached the bridge for ${h.pcm.ageSeconds} s`); chromeSince = Date.now(); soundSince = Date.now(); }
      }
      if (chromeV && h && h.mirror && Date.now() - chromeVSince > 45000) {   // the phone page has no show of its own: it is alive when it is listening to the bridge
        if (h.mirror.followers === 0) { if (++noFollower >= 8) { chromeV.restart('the phone page is not listening to the bridge'); chromeVSince = Date.now(); noFollower = 0; } } else noFollower = 0;
      }
      if (ffmpeg.ch && Date.now() - prog.at > 15000 && Date.now() - ffmpeg.up > 20000) { ffmpeg.restart('no progress for 15 s'); prog.at = Date.now(); }
      if (ffmpeg.ch && Date.now() - ffmpeg.up > 60000 && prog.window) {
        const w = prog.window, bad = w > 1.05 ? 'fast' : w < 0.95 ? 'slow' : '';
        if (!bad) { prog.pace = 'ok'; prog.paceBad = 0; } else { prog.pace = bad; prog.paceBad++; }
        if (prog.paceBad >= 6 && bad === 'fast' && prog.paceRestarts < 2) { prog.paceRestarts++; prog.paceBad = 0; prog.hist = []; prog.window = 0; say('supervisor', `PACE: the encoder has run fast (${w.toFixed(2)}x over 30 s); restarting ffmpeg to reset its clocks (restart ${prog.paceRestarts} of 2)`); ffmpeg.restart('pace guard: running fast'); }
        else if (prog.paceBad >= 6 && Date.now() - warnedPace > 120000) { warnedPace = Date.now(); say('supervisor', `PACE WARNING: the encoder is running at ${w.toFixed(2)}x real time over the last 30 s (${bad}). ${bad === 'slow' ? 'This PC is too busy for this picture: close other programs, lower --kbps, or try --encoder nvenc / qsv / amf.' : 'Tell Grok.'}`); }
      }
      fs.writeFileSync(path.join(cfg.logDir, 'status.json'), JSON.stringify(st, null, 1));
    } catch (e) { say('supervisor', 'watch error: ' + e.message); }
  }, 3000);
  const heart = setInterval(() => { try { const s = JSON.parse(fs.readFileSync(path.join(cfg.logDir, 'status.json'), 'utf8')); say('status', `up ${s.upSeconds}s  encoder ${s.ffmpeg.fps} fps ${s.ffmpeg.speed}x (30 s: ${s.ffmpeg.pace30s}x ${s.ffmpeg.pace}) dup ${s.ffmpeg.dup} drop ${s.ffmpeg.drop} ${s.ffmpeg.bitrate}  page frames ${s.host ? s.host.frames : '?'}  sound ${s.sound ? s.sound.chunks : '?'} chunks  chat ${s.chat ? s.chat.state : '?'}  restarts ${JSON.stringify(s.restarts)}`); } catch { /* status.json not written yet */ } }, 60000);
  const stop = (sig) => { say('supervisor', `stopping (${sig})`); clearInterval(watch); clearInterval(heart); for (const p of [...procs].reverse()) p.kill(); setTimeout(() => process.exit(0), 1500); };
  for (const sg of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sg, () => stop(sg));        // Ctrl+C, a closed window, a kill
  const after = +(str('stop-after') || 0); if (after > 0) setTimeout(() => stop('--stop-after'), after * 1000);   // for the tests and the sync check: stop by itself, cleanly, after this many seconds
}
