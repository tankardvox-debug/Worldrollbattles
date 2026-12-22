// node live/tools/dual-e2e.mjs [--seconds 45]
// v12: the WHOLE dual stream on Linux, through the real Windows supervisor (live/stream/supervisor-win.mjs) with the Linux stand-ins: Xvfb for the screen (--grab-x11) and two files for YouTube.
// It starts the bridge, the 16:9 Chrome, the 9:16 Chrome (the follower) and ONE ffmpeg with two outputs, runs for a while and checks: both files exist with the right sizes and sound, the follower was
// connected, nothing restarted, the host reported no errors. What it can NOT show: the Windows screen grab (gdigrab), real monitor offsets, the taskbar. Needs Xvfb and Chrome.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const secs = +(args.seconds || 45), root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrb-dual-e2e-')), disp = ':' + (200 + (process.pid % 50));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? '  ok   ' : '  FAIL ', m); };
const xv = spawn('Xvfb', [disp, '-screen', '0', '1920x1080x24'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 2000));
const sup = spawnSync('node', ['live/stream/supervisor-win.mjs', '--grab-x11', disp, '--layout', 'dual', '--sink', `file:${dir}/wide.flv`, '--sink-vertical', `file:${dir}/phone.flv`, '--v-offset-x', '0', '--no-chat', '--stop-after', String(secs),
  '--state-dir', dir + '/state', '--log-dir', dir + '/logs', '--port', '8795', '--pcm-port', '8796', '--host-query', 'crowd=3'], { cwd: root, encoding: 'utf8', timeout: (secs + 90) * 1000 });
xv.kill();
const probe = (f) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split('\n').join(' ');
const pw = probe(dir + '/wide.flv'), pv = probe(dir + '/phone.flv'); let st = {}; try { st = JSON.parse(fs.readFileSync(dir + '/logs/status.json', 'utf8')); } catch {}
ok(sup.status === 0, `the supervisor ran for ${secs} s and stopped cleanly (exit ${sup.status})`);
ok(/video,1920,1080/.test(pw) && /audio/.test(pw), `the 16:9 file is 1920x1080 with sound (${pw})`); ok(/video,720,1280/.test(pv) && /audio/.test(pv), `the 9:16 file is 720x1280 with sound (${pv})`);
ok(st.layout === 'dual' && st.restarts && st.restarts.chrome === 0 && st.restarts.chromeVertical === 0 && st.restarts.ffmpeg === 0 && st.restarts.bridge === 0, `nothing restarted (${JSON.stringify(st.restarts)})`);
ok(st.host && st.host.errors === 0 && st.host.frames > secs * 10, `the show page reported no errors (${st.host && st.host.frames} frames)`);
ok(st.sound && st.sound.chunks > secs * 5 && st.sound.skippedFrames === 0, `the show's sound reached ffmpeg (${st.sound && st.sound.chunks} chunks, ${st.sound && st.sound.skippedFrames} skipped)`);
console.log(`files kept in ${dir}`); console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
