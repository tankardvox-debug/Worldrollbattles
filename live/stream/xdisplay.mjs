// THE VIRTUAL SCREEN (Xvfb) HELPERS for the Linux supervisor: stop it politely, clear what a crashed one leaves behind, and know when a new one is really ready.
// Why this exists (found in the 7 Dec private test): the supervisor used to SIGKILL Xvfb, and a killed Xvfb cannot remove its own /tmp/.X<n>-lock and /tmp/.X11-unix/X<n> files, so the next start
// found them, saw "the socket exists" and believed the screen was ready when it was not (or Xvfb refused to start: "server already active for display"). Now:
//   1. Xvfb is stopped with SIGTERM first (it then cleans up after itself) and only SIGKILLed if it has not gone after a few seconds.
//   2. Before starting, a stale lock file and socket are removed (only when the process named in the lock is gone, or is an Xvfb we can stop; a live X server of someone else is never touched: the start stops with a clear message).
//   3. "Ready" means xdpyinfo can talk to the display, not that a socket file exists. (If xdpyinfo is not installed the old socket check is used, and the doctor says to install x11-utils.)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

export const displayNo = (display) => String(display).replace(/\D/g, '');
export const lockPath = (display, dir = '/tmp') => `${dir}/.X${displayNo(display)}-lock`;
export const sockPath = (display, dir = '/tmp') => `${dir}/.X11-unix/X${displayNo(display)}`;
export const sleepSync = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { const end = Date.now() + ms; while (Date.now() < end) { /* wait */ } } };
// alive = the process exists and is not a zombie. A child that has been stopped stays a zombie until its parent collects it, and the supervisor stops Xvfb in its exit handler, where nothing can be collected:
// without this check the supervisor would wait the whole 3 s for a process that is already gone.
export const pidAlive = (pid) => {
  if (!(pid > 0)) return false;
  try { process.kill(pid, 0); } catch (e) { return e.code === 'EPERM'; }
  try { const m = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').match(/\) (\w)/); if (m && m[1] === 'Z') return false; } catch { /* no /proc (not Linux): the signal test above is all there is */ }
  return true;
};
// the process name from /proc (Linux); '' when it cannot be read
export const procName = (pid) => { try { return fs.readFileSync(`/proc/${pid}/comm`, 'utf8').trim(); } catch { return ''; } };

// SIGTERM, wait up to `ms` for it to go, then SIGKILL. Synchronous (it is used while the supervisor is exiting). -> 'gone' | 'killed' | 'already gone'
export function stopPid(pid, { ms = 3000, alive = pidAlive, kill = (p, s) => process.kill(p, s), sleep = sleepSync } = {}) {
  if (!alive(pid)) return 'already gone';
  try { kill(pid, 'SIGTERM'); } catch { /* gone already */ }
  for (let waited = 0; waited < ms; waited += 50) { if (!alive(pid)) return 'gone'; sleep(50); }
  try { kill(pid, 'SIGKILL'); } catch { /* gone already */ }
  for (let waited = 0; waited < 1000 && alive(pid); waited += 50) sleep(50);
  return 'killed';
}

// remove the leftovers of a screen that is no longer there. -> { removed: [...paths], stopped: pid | null, busy: 'why' | null }
export function cleanStale(display, { dir = '/tmp', alive = pidAlive, name = procName, stop = stopPid, log = () => {} } = {}) {
  const lock = lockPath(display, dir), sock = sockPath(display, dir), out = { removed: [], stopped: null, busy: null };
  let pid = 0; try { pid = parseInt(fs.readFileSync(lock, 'utf8').trim(), 10) || 0; } catch { /* no lock file */ }
  if (pid && alive(pid)) {
    const nm = name(pid);
    if (/^Xvfb/.test(nm)) { log(`display ${display} is held by an old Xvfb (process ${pid}) left over from an earlier start: stopping it`); stop(pid); out.stopped = pid; }
    else { out.busy = `display ${display} is in use by ${nm || 'another program'} (process ${pid}); choose another with --display :98`; return out; }
  }
  for (const f of [lock, sock]) { try { if (fs.existsSync(f)) { fs.rmSync(f, { force: true }); out.removed.push(f); } } catch { /* not ours to remove */ } }
  if (out.removed.length) log(`removed what an earlier Xvfb left behind: ${out.removed.join(', ')}`);
  return out;
}

// is the display really answering? xdpyinfo (package x11-utils) asks the X server itself. run = how to run a command (tests give their own).
export function xReady(display, { run = (c, a) => spawnSync(c, a, { stdio: 'ignore', timeout: 3000 }), sock = sockPath(display), onFallback = () => {} } = {}) {
  const r = run('xdpyinfo', ['-display', display]);
  if (r && r.error && r.error.code === 'ENOENT') { onFallback(); return fs.existsSync(sock); }   // no xdpyinfo on this machine: the old check, and a warning
  return !!r && r.status === 0;
}
