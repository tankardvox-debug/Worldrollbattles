// node live/tools/boundary-probe.mjs [--seeds 31,7,1234] [--live <path to a live folder>] [--votes every|none] [--list]
// v11.3 (11 Dec flicker fix): plays whole simulated runs through RunView and compares the LAST frame of every beat with the FIRST frame of the next one.
// When both beats show the same kind of panel (vote after vote, ballot part after part, standings after standings ...), nothing may jump:
//   * the panel's own alpha (S.panel.a),
//   * the caption's alpha,
//   * the alpha of every host ball that is on screen in both beats, and where it stands (no teleporting from one slot to the other; it may slide)
// must differ by less than 0.3 (a NEW host ball fading in is allowed: it is not in the earlier beat; a host ball that has gone, or moved to the other slot, is still drawn where it stood and fades out).
// Every state goes through a HostFader first, exactly as the host does just before it draws. This is the test the owner's "flicker every 10 seconds" slipped past:
// the paint-time tests never looked at alpha across a beat boundary.
// `--votes every` (the default) puts votes in after every beat, so the two leaders (who are the host balls) change from beat to beat.
// Exit code 1 when any boundary jumps. `probeRun` is also used by test/run.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const LIMIT = 0.3;

export async function loadModules(liveDir) {
  const u = (f) => pathToFileURL(path.join(liveDir, f)).href;
  const [{ Rng }, { Ledger }, { createRun, drain, newHistory }, { pickFormat }, { RunView, HostFader }, { mergeContent }] = await Promise.all(['engine/rng.js', 'engine/ledger.js', 'engine/format.js', 'engine/registry.js', 'stage/view.js', 'engine/banter.js'].map((f) => import(u(f))));
  const J = (f) => JSON.parse(fs.readFileSync(path.join(liveDir, f), 'utf8'));
  return { Rng, Ledger, createRun, drain, newHistory, pickFormat, RunView, HostFader, mergeContent, roster: J('content/countries.json'), content: mergeContent(J('content/last-flag-standing.banter.json'), J('content/shared.banter.json'), J('content/ties.json')) };
}

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
// the numbers that must be continuous, read from a state: { panelKind, panel, caption, hosts: Map(id -> alpha) }
function readState(S) {
  const p = S.panel || {}, hosts = [];
  for (const b of (p.hosts && p.hosts.balls) || []) if (b && b.id != null) hosts.push({ id: b.id, a: num(b.alpha) ?? 1, x: b.x, y: b.y });
  return { kind: p.kind, panel: num(p.a), caption: S.caption ? num(S.caption.alpha) ?? 1 : 0, hosts };
}

// a whole simulated run played through RunView: { beats, v, seed }. votes 'every' = chat votes after almost every beat, so the two leaders (the host balls) keep changing; 'none' = a silent chat
export function buildRun(M, { seed, votes = 'every' } = {}) {
  const { Rng, Ledger, createRun, drain, newHistory, pickFormat, RunView, roster, content } = M;
  const r = new Rng(seed ^ 0x7e57), names = roster.map((c) => c.name), fav = ['Brazil', 'Japan', 'Nigeria', 'Germany', 'India', 'Egypt', 'Mexico', 'Australia', 'Canada', 'Italy'];
  const { ctx, gen } = createRun(pickFormat('last-flag-standing'), { seed, roster, content, ledger: new Ledger(), history: newHistory(), settings: {}, show: { viewers: () => 140, hall: [], runInStream: 1, streamRuns: 6 } });
  const chat = ctx.chat; let uid = 0, mid = 0;
  const ev = (text) => { const u = uid++ % 40; return chat.ingest({ id: ++mid, user: 'V' + u, userId: 'u' + u, text }); };
  const { beats } = drain(gen, (b) => {
    if (votes === 'none') return;
    if (b.type === 'open' || b.type === 'vote') for (let i = 0; i < (b.type === 'open' ? 30 : 9); i++) ev(r.chance(0.55) ? r.pick(fav) : r.pick(names));   // a different leader pair after almost every beat
    if (b.type === 'ballot') for (let i = 0; i < 8; i++) { const cid = b.kind === 'revive' ? b.cands[r.int(Math.min(4, b.cands.length))] : null; ev(b.kind === 'chaos' ? String(1 + r.int(3)) : roster.find((c) => c.id === cid).name); }
  });
  const v = new RunView({ roster }); beats.forEach((b) => v.add(b));
  return { beats, v, seed };
}

// -> { beats: n, boundaries: n, same: n (same panel kind), bad: [{ i, from, to, what, a, b }], worst: number, byKind: {kind: count} }
export async function probeRun(M, { seed, votes = 'every', stopAt = null } = {}) {
  const { beats, v } = buildRun(M, { seed, votes });
  const out = { beats: beats.length, boundaries: 0, same: 0, bad: [], worst: 0, byKind: {} };
  for (let i = 0; i + 1 < beats.length; i++) {
    if (stopAt && i >= stopAt) break;
    // the host runs every state through a HostFader just before drawing: 6 frames at the end of this beat, then the first frame of the next one (30 fps)
    const A = beats[i], B = beats[i + 1], fader = new M.HostFader(); let endS = null;
    for (let k = 5; k >= 0; k--) { const tl = Math.max(0, A.duration - 0.01 - k / 30); endS = fader.apply(v.stateAt(i, tl, { t: tl, seed }), (5 - k) / 30); }
    const endA = readState(endS), startB = readState(fader.apply(v.stateAt(i + 1, 0, { t: 0, seed }), 6 / 30));
    out.boundaries++;
    if (!endA.kind || endA.kind !== startB.kind) continue;
    out.same++; out.byKind[endA.kind + ':' + A.type + '>' + B.type] = (out.byKind[endA.kind + ':' + A.type + '>' + B.type] || 0) + 1;
    const flag = (what, a, b) => { const d = Math.abs(a - b); out.worst = Math.max(out.worst, d); if (d >= LIMIT) out.bad.push({ i, from: A.type + (A.phase ? '/' + A.phase : ''), to: B.type + (B.phase ? '/' + B.phase : ''), kind: endA.kind, what, a: +a.toFixed(2), b: +b.toFixed(2) }); };
    if (endA.panel != null && startB.panel != null) flag('panel', endA.panel, startB.panel);
    flag('caption', endA.caption, startB.caption);
    // every host ball that stood on screen at the end of this beat must still be drawn at the start of the next one, in the same place, at about the same alpha (it may then fade out or slide: that is the next frames)
    for (const h of endA.hosts) {
      if (h.a < LIMIT) continue;
      const near = startB.hosts.filter((n) => n.id === h.id && Math.max(Math.abs(h.x - n.x), Math.abs(h.y - n.y)) <= 3);
      const best = near.length ? Math.min(...near.map((n) => Math.abs(h.a - n.a))) : null;
      if (best == null) out.bad.push({ i, from: A.type + (A.phase ? '/' + A.phase : ''), to: B.type + (B.phase ? '/' + B.phase : ''), kind: endA.kind, what: 'host ball ' + h.id + ' vanishes or jumps to another slot', a: h.a, b: 0 });
      else { out.worst = Math.max(out.worst, best); if (best >= LIMIT) out.bad.push({ i, from: A.type + (A.phase ? '/' + A.phase : ''), to: B.type + (B.phase ? '/' + B.phase : ''), kind: endA.kind, what: 'host ball ' + h.id, a: h.a, b: +(h.a - best).toFixed(2) }); }
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
  const liveDir = path.resolve(args.live && args.live !== true ? args.live : path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
  const seeds = String(args.seeds && args.seeds !== true ? args.seeds : '31,7,1234').split(',').map(Number), votes = args.votes === 'none' ? 'none' : 'every', M = await loadModules(liveDir);
  let bad = 0;
  for (const seed of seeds) {
    const o = await probeRun(M, { seed, votes });
    console.log(`seed ${seed}: ${o.beats} beats, ${o.boundaries} boundaries, ${o.same} between beats with the same panel kind, ${o.bad.length} jump(s) of ${LIMIT} or more (worst difference ${o.worst.toFixed(2)})`);
    if (args.list) console.log('   ' + Object.entries(o.byKind).map(([k, n]) => `${k} x${n}`).join('  '));
    const shown = new Map(); for (const b of o.bad) { const k = `${b.what.replace(/ball .*/, 'ball')} ${b.from} > ${b.to}`; shown.set(k, (shown.get(k) || 0) + 1); }
    for (const [k, n] of shown) console.log(`   ${n} x ${k}`);
    bad += o.bad.length;
  }
  console.log(bad ? `FAIL: ${bad} jump(s)` : 'PASS: no panel, caption or host ball jumps between two beats that show the same panel');
  process.exit(bad ? 1 : 0);
}
