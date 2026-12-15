// PASS THE BOMB: turns the simulation + script into a frame-exact timeline of BEATS (pure data; the browser draws them).
//   beat types: intro, act, drop, toss, boom, banter, finale, gap, end, subscribe
// Every beat carries its own key times (relative seconds) so the visuals (web/timeline-bomb.js) and the audio (src/audio-bomb.mjs) read the same numbers.
import { simulateBomb, ACTS, actFor, rng } from './bomb-sim.mjs';
import { voice } from './bomb-script.mjs';
import { speechDur, blipTimes } from './speech.mjs';
export const FPS = 30;
const q = (t) => Math.round(t * FPS) / FPS;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));


export function buildBombFilm(world, run, opts = {}) {
  const R = rng((run.seed * 2654435761) >>> 0), pickR = (a) => a[Math.floor(R() * a.length)];
  const byId = new Map(world.countries.map((c) => [c.id, c])), nm = (id) => byId.get(id).name;
  const V = voice(world, run.seed), UN = world.countries.filter((c) => c.un);
  const alive = new Set(UN.map((c) => c.id));
  const beats = [], events = [], tension = [], explosions = [];
  let t = 0, tossGlobal = 0, lastAct = 0, left = null, right = null;
  const ev = (type, at, d = {}) => events.push({ type, t: q(at), ...d });
  const push = (b) => { b.t0 = q(t); b.t1 = q(t + b.dur); t = b.t1; beats.push(b); return b; };
  const tens = (at, v) => tension.push({ t: q(at), v });
  const typeDur = (s) => clamp(q(speechDur(s) + 0.05), 0.5, 2.6);   // the typing, the blips and the bubble hold all follow the syllable plan
  // a speech bubble: appears at a, types, stays; voice event is fired with the same timing
  const bubble = (b, who, text, a, hold = 0.95, dead = false) => { const ty = typeDur(text), z = { who, text, a: q(a), type: ty, b: q(a + ty + hold), dead, blips: blipTimes(text) }; b.bubbles.push(z); ev('voice', b.t0 + a, { id: who, text, dur: ty, dead }); return z; };
  const caption = (b, a, bb, text, hero = false) => b.caps.push({ a: q(a), b: q(bb), text, hero });
  const dist = (a, b) => { const A = byId.get(a), B = byId.get(b); return Math.hypot((A.c[0] - B.c[0]) * Math.cos(((A.c[1] + B.c[1]) / 2) * Math.PI / 180), A.c[1] - B.c[1]); };
  const aliveNeighbours = (id) => { const c = byId.get(id); return [...c.land, ...c.sea].filter((x) => alive.has(x) && x !== id); };

  // ---------------- intro: cold open hit (the title card), then straight into the first bomb ----------------
  const intro = push({ type: 'intro', dur: 2.2, caps: [], bubbles: [], hud: 0 });
  intro.caps.push({ a: 0.5, b: 2.2, text: 'ONE BOMB. ONE WINNER.', hero: true });
  ev('hit', 0.0); ev('riser', 0.0, { dur: 1.7 }); ev('boomhit', 1.7); tens(0, 0.55);

  let bombNo = 0;
  for (const bomb of run.bombs) {
    bombNo++;
    const stillNow = bomb.still, act = actFor(stillNow), first = bombNo === 1;
    // how much the balls talk: the early crowd only trades the throw and the result, the closing rings get the full back-and-forth
    const lvl = bombNo <= 2 ? 3 : stillNow > 90 ? 1 : stillNow > 32 ? 2 : 3;
    V.setMax(lvl === 1 ? 27 : lvl === 2 ? 38 : 46);
    // ---- act card ----
    if (act.n !== lastAct && !first) {
      const ac = push({ type: 'act', dur: 3.2, caps: [], bubbles: [], act: act.n, name: act.name, still: stillNow, blown: UN.length - stillNow, cam: { world: true } });
      ev('actcard', ac.t0, { n: act.n }); tens(ac.t0, 0.5); lastAct = act.n;
    } else lastAct = act.n;

    // ---- drop (new bomb): the reticle hops across countries, locks on, the holder gets the bomb ----
    const holder0 = bomb.start, hopN = first ? 6 : stillNow > 150 ? 2 : stillNow > 90 ? 3 : 5;
    const pool = [...alive].filter((x) => x !== holder0).sort(); const hops = []; for (let i = 0; i < hopN; i++) hops.push(pickR(pool));
    hops.push(holder0);
    const hopGap = [0.1, 0.11, 0.14, 0.18, 0.24, 0.32, 0.4].slice(0, hops.length);
    let ts = 0.12; const hopT = hopGap.map((g) => { const x = ts; ts += g; return q(x); });
    const lockT = q(ts + 0.12), dropLine = V.drop(holder0, first);
    const drop = push({ type: 'drop', dur: q(lockT + 0.2 + typeDur(dropLine) + (lvl === 1 ? 0.5 : lvl === 2 ? 0.7 : 0.95)), caps: [], bubbles: [], n: bombNo, still: stillNow, blown: UN.length - stillNow, hops, hopT, lockT, holder: holder0, first, cam: { world: true, then: { ids: [holder0], pad: 2.6, zmax: 6 } }, camT: q(lockT + 0.1) });
    hopT.forEach((x, i) => ev('hop', drop.t0 + x, { i, n: hops.length }));
    ev('lock', drop.t0 + lockT); ev('fuse', drop.t0 + lockT + 0.05);
    bubble(drop, holder0, dropLine, lockT + 0.25, 0.9);
    caption(drop, lockT + 0.05, drop.dur, `A new bomb drops on ${nm(holder0)}.`);
    if (first) caption(drop, 0, lockT + 0.0, 'ONE BOMB. ONE WINNER.', true);
    tens(drop.t0, 0.35);
    left = holder0; right = null; let centered = true;

    // ---- throw attempts ----
    bomb.throws.forEach((th, i) => {
      tossGlobal++;
      const c = th.from, d = th.to, last = th.last, pairs = th.pairs, [ra, rd] = pairs[pairs.length - 1], caught = th.caught;
      const enterRight = right !== d, prevRight = right && right !== d ? right : null, slide = centered || enterRight ? (lvl === 1 ? 0.36 : 0.42) : 0;
      const aim = V.aim(c, d), aimTy = typeDur(aim), nb = th.far ? [] : aliveNeighbours(c).filter((x) => x !== d);
      const pre = lvl >= 2 && (lvl === 3 ? R() < 0.9 : R() < 0.3) ? V.pre(c, d) : null, preTy = pre ? typeDur(pre) : 0;
      const a0 = q(slide + 0.05), preA = pre ? q(a0 + aimTy + 0.1) : null, thr0 = q(pre ? preA + preTy + 0.15 : a0 + (lvl === 1 ? clamp(aimTy + 0.12, 0.65, 1.3) : clamp(aimTy + 0.2, 0.75, 1.6))), thr1 = q(thr0 + (lvl === 1 ? 0.3 : 0.38)), d0 = q(thr1 + (lvl === 1 ? 0.06 : 0.1)), ROLL = 0.9;
      const ps = [], ties = []; let ps0 = d0;
      pairs.forEach((p, j) => { ps.push(q(ps0)); const settle = ps0 + ROLL; if (j < pairs.length - 1) { ties.push({ at: q(settle), line: V.reroll(), who: j % 2 ? c : d, v: p[0] }); ps0 = settle + 1.45; } });
      const tRes = q(ps0 + ROLL), nat = ra === 20 || rd === 20 ? 20 : null;
      const beat = { t0: q(t), type: 'toss', caps: [], bubbles: [], n: i + 1, preA, still: stillNow, blown: UN.length - stillNow, c, d, last, caught, pairs, ps, ties, rollLen: ROLL, a0, thr0, thr1, tRes, enterRight, prevRight, centered, slide, nb, far: th.far, still0: stillNow, fuse: bomb.fuse, cam: { ids: [c, d], pad: 1.9, zmax: 10 }, bell: null, boomAt: null, swapAt: null, swapDur: 0, flightA: q(tRes + 0.12), flightB: q(tRes + 0.67), nat };
      // ---- talk ----
      bubble(beat, c, aim, a0, 0.2);
      if (pre) bubble(beat, d, pre, preA, 0.3);
      ties.forEach((tie) => bubble(beat, tie.who, tie.line, tie.at + 0.15, 0.45));
      let endT = Math.max(...beat.bubbles.map((z) => z.b), tRes + 0.6);
      if (last) {
        // the winner of the roll speaks, the bell starts 1-2 s before the bang, then the holder blows up in place
        const holder = caught ? d : c;
        const rLine = caught ? V.caught(c, d, ra, rd) : V.dodgeWin(c, d, ra, rd), rz = bubble(beat, d, rLine, tRes + 0.2, 0.05);
        beat.boomAt = q(Math.max(tRes + (lvl === 1 ? 1.5 : 1.6), rz.b + 0.15)); beat.bell = q(Math.max(tRes - 0.1, beat.boomAt - 1.9)); endT = beat.boomAt;
        for (let k = 0; k < 3; k++) ev('bell', beat.t0 + beat.bell + k * 0.42, { k });
        ev('flare', beat.t0 + beat.bell); tens(beat.t0 + beat.bell, 1);
        beat.dur = beat.boomAt;
      } else {
        const rLine = caught ? V.caught(c, d, ra, rd) : V.dodgeWin(c, d, ra, rd), r0 = tRes + (lvl === 1 ? 0.22 : 0.3);
        const rz = bubble(beat, d, rLine, r0, lvl === 1 ? 0.2 : 0.5); endT = Math.max(endT, rz.b);
        const replyP = lvl === 3 ? 0.8 : lvl === 2 ? 0.25 : 0.1;
        const reply = R() < replyP ? (caught ? V.afterCaught(c, d, ra, rd) : V.dodgeLose(c, d, ra, rd)) : null;
        if (reply) { const z2 = bubble(beat, c, reply, rz.b + 0.03, 0.4); endT = Math.max(endT, z2.b); }
        endT = q(endT + (lvl === 1 ? 0.1 : 0.15));
        if (caught) { beat.swapAt = endT; beat.swapDur = 0.42; beat.dur = q(endT + 0.42); } else beat.dur = endT;
        tens(beat.t0, clamp(0.3 + 0.08 * (i + 1) + (stillNow < 30 ? 0.15 : 0), 0.3, 0.85));
      }
      // ---- captions (slow, readable): the thrower line, then the real rolls ----
      const rn = (v) => String(v);
      const A = nm(c), D = nm(d);
      const aimCap = first && i === 0 ? 'RULE 1: the holder throws at a neighbour.' : first && last ? 'RULE 4: when the fuse runs out, the holder blows up.' : first && i === 1 ? 'RULE 3: lose the roll and the bomb stays put.' : th.far ? `${A} has no neighbours left. The bomb is thrown at ${D}.` : `${A} throws at ${D}.`;
      caption(beat, a0, ps[0] - 0.02, aimCap);
      if (first && i === 0) caption(beat, ps[0] + 0.02, tRes - 0.02, 'RULE 2: both roll a d20. The higher roll wins.');
      else if (ties.length) ties.forEach((tie, j) => caption(beat, tie.at, tie.at + 1.4, `Both roll ${tie.v}. Roll again.`));
      const nat20 = nat ? 'Natural 20! ' : '';
      const capText = nat20 + (caught ? `${A} ${ra}, ${D} ${rd}. The bomb lands on ${D}.` : `${A} ${ra}, ${D} ${rd}. ${D} dodges and ${A} keeps the bomb.`);
      caption(beat, tRes, beat.dur, capText);
      push(beat);
      ev('throw', beat.t0 + thr0); ev('dice', beat.t0 + ps[0], { dur: ROLL }); ps.slice(1).forEach((x) => ev('dice', beat.t0 + x, { dur: ROLL }));
      ev('settle', beat.t0 + tRes, { caught, nat }); ev('pill', beat.t0 + tRes + 0.02, { caught });
      if (caught) ev('flight', beat.t0 + beat.flightA);
      if (beat.swapAt != null) ev('swap', beat.t0 + beat.swapAt);
      if (slide) ev('slide', beat.t0 + 0.05);
      // panel bookkeeping for the next beat
      centered = false;
      if (caught && !last) { left = d; right = c; } else { left = c; right = d; }
      if (last) { beat.holder = caught ? d : c; beat.partner = caught ? c : d; beat.holderSide = caught ? 'R' : 'L'; }
    });

    // ---- boom (the bomb goes off in place) ----
    const lastT = beats[beats.length - 1], victim = lastT.holder, partner = lastT.partner, side = lastT.holderSide;
    alive.delete(victim);
    const boom = push({ type: 'boom', dur: 6, caps: [], bubbles: [], victim, partner, side, still: alive.size, blown: UN.length - alive.size, n: bombNo, toss: lastT.n, c: lastT.c, d: lastT.d, caught: lastT.caught, cam: { ids: [lastT.c, lastT.d], pad: 1.9, zmax: 10, hold: true } });
    explosions.push({ t: boom.t0, id: victim, still: alive.size });
    ev('boom', boom.t0); tens(boom.t0, 1);
    caption(boom, 0.55, 99, `${nm(victim)} blows up.`);
    // the victim stays in place, charred, and says its last words in a pale blue bubble; the partner may say something first
    let at = lvl === 1 ? 0.9 : 1.05;
    if (lvl === 3 || (lvl === 2 && R() < 0.35)) { const zp = bubble(boom, partner, V.partner(victim), at, 0.15); at = zp.b + 0.1; }
    const lz = bubble(boom, victim, V.last(victim, partner), Math.max(at, lvl === 1 ? 1.0 : 1.2), lvl === 1 ? 0.5 : 0.65, true);
    boom.dur = q(lz.b + (lvl === 1 ? 0.4 : 0.5)); boom.t1 = q(boom.t0 + boom.dur); t = boom.t1;
    boom.caps.forEach((cp) => { if (cp.b > boom.dur) cp.b = boom.dur; });
    left = null; right = null;

    // ---- banter: the camera visits a few survivors who talk about what just happened ----
    const n = bombNo, left0 = alive.size, every = left0 > 120 ? 10 : left0 > 60 ? 8 : left0 > 25 ? 6 : left0 > 8 ? 4 : 3;
    if (alive.size >= 3 && n >= 4 && n % every === 0) {
      const near = [...alive].sort((a, b) => dist(a, victim) - dist(b, victim)), who = near.slice(0, alive.size > 6 && R() < 0.55 ? 3 : 2);
      const x = victim, N = alive.size;
      const lines = [];
      lines.push([who[0], V.react(x)]); lines.push([who[1], V.worry(who[0])]); lines.push([who[who.length > 2 ? 2 : 0], V.future(N)]); if (R() < 0.6) lines.push([who[1], V.worry(who[who.length > 2 ? 2 : 0])]);
      const bt = push({ type: 'banter', dur: 1, caps: [], bubbles: [], who, still: N, blown: UN.length - N, n: bombNo, cam: { ids: [...who, victim], pad: 1.8, zmax: 7 } });
      let at = 0.9; for (const [id, txt] of lines.filter((l) => l[1])) { const z = bubble(bt, id, txt, at, 0.85); at = z.b + 0.12; }
      bt.dur = q(at + 0.5); bt.t1 = q(bt.t0 + bt.dur); t = bt.t1;
      caption(bt, 0.5, bt.dur, `Meanwhile, ${who.slice(0, -1).map(nm).join(', ')} and ${nm(who[who.length - 1])} talk it over.`);
      ev('whoosh', bt.t0 + 0.05); tens(bt.t0, 0.12);
    }
  }

  // ---------------- finale ----------------
  const champ = [...alive][0];
  const lw = V.win(), fin = push({ type: 'finale', dur: 7.5, caps: [], bubbles: [], champ, still: 1, blown: UN.length - 1, cam: { ids: [champ], pad: 3, zmax: 5 } });
  caption(fin, 1.0, fin.dur, `${nm(champ)} is the last ball standing.`); bubble(fin, champ, lw, 2.0, 1.6);
  ev('win', fin.t0 + 0.3); tens(fin.t0, 0.3);
  push({ type: 'gap', dur: 3.0, caps: [], bubbles: [], still: 1, blown: UN.length - 1, champ }); tens(t, 0.1);
  const end = push({ type: 'end', dur: 4.5, caps: [], bubbles: [] }); ev('theend', end.t0);
  const sub = push({ type: 'subscribe', dur: 20, caps: [], bubbles: [] }); ev('subscribe', sub.t0);
  // act summary for the report
  const acts = ACTS.map((a) => ({ n: a.n, name: a.name, from: a.from }));
  return { seed: run.seed, duration: q(t), fps: FPS, beats, events, tension, explosions, acts, champion: champ, report: { bombs: run.bombs.length, throws: run.bombs.reduce((a, b) => a + b.throws.length, 0), champion: nm(champ), minutes: +(t / 60).toFixed(1) } };
}
