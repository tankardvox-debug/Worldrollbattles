// node live/tools/frame-probe.mjs [--root /path/to/tree-with-live-folder] [--seconds 60] [--q "events=sim&seed=7&mutator=none&lobby=30&crowd=2"]
//   Loads the host page of ANY build (the tree that contains live/), wraps LS.draw from the outside, and prints per beat type and panel the worst and median paint time,
//   the gaps between draws and the map repaints. Used to compare v10 and v11 on the same machine (v11 item 1): the same pretend crowd, the same seed, the same seconds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
const root = path.resolve(args.root || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')), secs = +(args.seconds || 60), q = args.q || 'events=sim&seed=7&mutator=none&lobby=30&crowd=2';
const { startBridge } = await import(path.join(root, 'live/bridge/server.mjs'));
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lfs-probe-')), bridge = await startBridge({ port: 0, stateDir, log: () => {} });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] }), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
const tLoad = Date.now();
await page.goto(`http://127.0.0.1:${bridge.port}/live/host/host.html?${q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const loadMs = Date.now() - tLoad;
await page.evaluate(() => {
  const P = (window.__probe = { rows: {}, last: 0, first: null }), draw = window.LS.draw;
  window.LS.draw = (S) => {
    const a = performance.now(), gap = P.last ? a - P.last : 0; P.last = a; const mp = window.LS.mapPaints || 0; draw(S); const ms = performance.now() - a;
    const b = window.__host.run && window.__host.run.view.beats[window.__host.run.cur], key = (b ? b.type : '?') + ' / ' + (S.panel ? S.panel.kind : '-'), r = P.rows[key] || (P.rows[key] = { n: 0, ms: [], gap: [], maps: 0 });
    r.n++; r.ms.push(ms); (r.rest || (r.rest = [])).push(ms - (window.LS.mapMs || 0)); if (gap) r.gap.push(gap); r.maps += (window.LS.mapPaints || 0) - mp; if (P.first === null) P.first = ms;
  };
});
const t0 = Date.now(); await new Promise((r) => setTimeout(r, secs * 1000));
const out = await page.evaluate(() => {
  const P = window.__probe, pc = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
  return { first: P.first, mapPaints: window.LS.mapPaints || 0, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, rows: Object.entries(P.rows).map(([k, r]) => ({ k, n: r.n, p50: pc(r.ms, 0.5), p99: pc(r.ms, 0.99), max: Math.max(...r.ms), over40: r.ms.filter((x) => x > 40).length, restMax: r.rest ? Math.max(...r.rest) : 0, rest40: r.rest ? r.rest.filter((x) => x > 40).length : 0, gapMax: Math.max(0, ...r.gap), over80: r.gap.filter((x) => x > 80).length, maps: r.maps })) };
});
console.log(`root ${root}\n  page ready after ${(loadMs / 1000).toFixed(1)} s   ran ${((Date.now() - t0) / 1000).toFixed(0)} s   first draw ${out.first.toFixed(0)} ms   map repaints ${out.mapPaints}   JS heap ${out.heap} MB`);
let tot40 = 0, tot80 = 0, frames = 0;
for (const r of out.rows.sort((a, b) => b.max - a.max)) { tot40 += r.over40; tot80 += r.over80; frames += r.n; console.log(`  ${r.k.padEnd(28)} n ${String(r.n).padStart(5)}  median ${r.p50.toFixed(0).padStart(3)} ms  p99 ${r.p99.toFixed(0).padStart(3)}  worst ${r.max.toFixed(0).padStart(3)}  over 40 ms ${String(r.over40).padStart(3)} (without the map ${r.rest40}, worst ${r.restMax.toFixed(0)})  worst gap ${r.gapMax.toFixed(0).padStart(3)}  gaps>80ms ${r.over80}  map repaints ${r.maps}`); }
console.log(`  TOTAL ${frames} draws, over 40 ms: ${tot40}, gaps over 80 ms: ${tot80}`);
await browser.close(); process.exit(0);
