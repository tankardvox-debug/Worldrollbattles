// the supervisor's command line: --key value | --key=value | a flag on its own.
// A value may itself start with "--" (--bridge-args "--source youtube"): --key=value always works, and the keys in TAKES_VALUE always take the next word (found in the 6 Dec private test: such a value was dropped).
export const TAKES_VALUE = new Set(['bridge-args', 'host-query', 'sink', 'audio', 'chrome-args', 'video-id', 'state-dir', 'capture', 'layout', 'sink-vertical', 'monitor-size', 'offset-x', 'offset-y', 'v-res', 'v-offset-x', 'v-offset-y', 'v-kbps']);
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i]; if (!x.startsWith('--')) continue;
    const eq = x.indexOf('='); if (eq > 2) { args[x.slice(2, eq)] = x.slice(eq + 1); continue; }
    const k = x.slice(2), nx = argv[i + 1];
    if (nx !== undefined && (!nx.startsWith('--') || TAKES_VALUE.has(k))) { args[k] = nx; i++; } else args[k] = true;
  }
  return args;
}
