// THE COD WARS film builder: turns the script (cod-script.mjs) and the dice (cod-sim.mjs) into a list of beats, audio events and a tension curve.
// Pure data, 30 fps, every time quantised to a frame. The browser side (web/timeline-cod.js) turns beat + local time into a drawable state; nothing here draws.
import { ACTS, LABEL, DUELS, SCENES, ORDER, COLD } from './cod-script.mjs';
import { runFor, COD_SEED, DUEL_IDS } from './cod-sim.mjs';
import { speechDur, blipTimes } from './speech.mjs';
export const FPS = 30;
const q = (t) => Math.round(t * FPS) / FPS;
const words = (s) => s.split(/\s+/).length;
const capDur = (s) => Math.max(3.4, 1.3 + 0.31 * words(s));        // time to read a caption
const NAME = (world) => { const m = new Map(world.countries.map((c) => [c.id, c.name])); return (id) => LABEL[id] || (m.get(id) || id).toUpperCase(); };
const FULL = (id) => ({ ISL: 'Iceland', GBR: 'United Kingdom' }[id] || id);

export function buildCodFilm(world, { seed = COD_SEED } = {}) {
  const run = runFor(seed, { strict: false }); if (!run) throw new Error('seed ' + seed + ' does not match the record');
  const nameOf = NAME(world), beats = [], events = [], tension = [], acts = [], report = { duels: {}, captions: [] };
  let T = 0, hud = { act: 'ACT 1', name: 'THE LINE', year: 1958, nm: 12, wires: null, white: false }, wires = null;
  const tens = (t, v) => tension.push({ t: q(t), v });
  const add = (b, dur) => { b.t0 = q(T); b.t1 = q(T + dur); b.dur = q(dur); T = b.t1; beats.push(b); for (const s of b.speech || []) events.push({ t: q(b.t0 + s.t), type: 'voice', id: s.id, text: s.text, dur: s.dur }); return b; };
  const ev = (b, t, e) => events.push({ t: q(b.t0 + t), ...e });
  const hudNow = (extra = {}) => ({ ...hud, ...extra });
  const speak = (b, id, text, t, face) => { const d = speechDur(text); return { id, text, t: q(t), dur: +d.toFixed(3), bl: blipTimes(text), face }; };
  const capsSeq = (list, t0, minEnd = 0) => { let t = t0; const out = []; for (const c of list) { const d = capDur(c); out.push({ t: q(t), dur: q(d), text: c }); t += d + 0.15; } return out; };

  // ---- the ship layout of a sea scene (A = Iceland on the left, B = Britain on the right; only the lead ship carries a ball)
  const seaShips = (def, cold) => {
    const xs = def.extras.filter((e) => e.side === 'B'), xa = def.extras.filter((e) => e.side === 'A');
    const bx = def.B.kind === 'frigate' && xs.length > 1 ? 1280 : 1340, ships = [], plates = [];
    ships.push({ key: 'A', kind: def.A.kind, x: 560, y: 641, s: 1, dir: 1, stripesOf: 'ISL', accent: [196, 52, 60], ball: { id: 'ISL', face: def.A.face || 'angry' }, cutter: !!def.A.cutter });
    plates.push({ key: 'A', x: 560, y: 688, text: `${def.A.ship} · ICELAND`, underdog: true });
    ships.push({ key: 'B', kind: def.B.kind, x: bx, y: 641, s: 1, dir: -1, stripesOf: 'GBR', accent: def.B.kind === 'frigate' ? [120, 124, 134] : [40, 54, 120], ball: { id: 'GBR', face: def.B.face || 'neutral' } });
    plates.push({ key: 'B', x: bx, y: 688, text: `${def.B.ship} · UNITED KINGDOM` });
    const bxs = xs.length > 1 ? [1670, 1810] : [1740];
    xs.forEach((e, i) => { ships.push({ key: 'xB' + i, kind: e.kind, x: bxs[i], y: 600, s: xs.length > 1 ? 0.44 : 0.5, dir: -1, stripesOf: 'GBR', accent: [40, 54, 120], ball: null, late: !!e.late }); plates.push({ key: 'xB' + i, x: bxs[i], y: 688, text: e.name, dim: true, size: 19, late: !!e.late }); });
    xa.forEach((e, i) => { ships.push({ key: 'xA' + i, kind: e.kind, x: 170, y: 600, s: 0.5, dir: 1, stripesOf: 'ISL', accent: [196, 52, 60], ball: null }); plates.push({ key: 'xA' + i, x: 170, y: 688, text: e.name, dim: true, size: 19 }); });
    return { ships, plates, bx };
  };
  const rollText = (S, who) => `${FULL(who)} ${S.nat}${S.chips.map((c) => ` + ${c.v}`).join('')} = ${S.total}.`;
  const pillText = (S) => `${S.nat}${S.chips.map((c) => ` +${c.v} ${c.name}`).join('')} = ${S.total}`;
  const resultText = (r) => {
    const f = r.final, w = r.winner === 'A' ? 'Iceland' : 'United Kingdom', l = r.winner === 'A' ? 'B' : 'A';
    if (r.why === 'nat20') return `${w} rolls a natural 20 and wins.`;
    if (r.why === 'nat1') return `${FULL(l === 'A' ? 'ISL' : 'GBR')} rolls a natural 1 and loses.`;
    return `${rollText(f.A, 'ISL')}  ${rollText(f.B, 'GBR')}  ${w} wins.`;
  };

  // ---- a dice clash (full, with voices) or its cold-open replay (no voices)
  function duelBeat(id, cold) {
    const def = DUELS[id], r = run.duels[id], L = seaShips(def, cold), f = r.final;
    const b = { type: 'duel', id, cold: !!cold, hud: hudNow({ year: def.year, nm: def.nm, act: cold ? 'ACT 1' : `ACT ${def.act}`, name: cold ? 'THE LINE' : ACTS[def.act - 1].name, wires: cold ? null : wires }), place: def.place, mountain: 'L', ships: L.ships, plates: L.plates, bx: L.bx, rolls: { A: { ...f.A, pill: pillText(f.A) }, B: { ...f.B, pill: pillText(f.B) }, winner: r.winner, why: r.why }, cut: !!def.cut && r.winner === 'A', ram: !!def.ram, speech: [], caps: [] };
    const sp = (who, text, t, face) => speak(b, who === 'A' ? 'ISL' : 'GBR', text, t, face), sideName = (s) => (s === 'A' ? 'ISL' : 'GBR');
    let t, rA, rB, res, end;
    const lw = r.winner, ll = lw === 'A' ? 'B' : 'A';
    if (cold) {
      const enter = 0.7; rA = 0.9; rB = rA + 2.3; res = rB + 2.4; end = res + 2.9;
      b.caps = [{ t: 0.15, dur: rA + 1.2, text: def.date }, { t: res - 0.05, dur: end - res + 0.05, text: resultText(r) }];
      b.enter = enter;
    } else {
      b.enter = 1.1; t = 1.3;
      const A1 = sp('A', def.preA, t, 'angry'); t = A1.t + A1.dur + 0.9; const B1 = sp('B', def.preB, t, def.B.face || 'neutral'); t = B1.t + B1.dur + 1.0;
      b.speech.push(A1, B1);
      rA = t; rB = rA + 2.5; res = rB + 2.7;
      const w1 = sp(lw, lw === 'A' ? def.winLine : def.winLine, res + 1.1, lw === 'A' ? 'happy' : 'grin'); const l1 = sp(ll, def.loseLine, w1.t + w1.dur + 0.85, ll === 'A' ? 'worried' : 'sadconf');
      b.speech.push(w1, l1);
      end = l1.t + l1.dur + 1.1;
      b.caps.push({ t: 0.2, dur: q(rA - 0.2), text: `${def.date}. ${def.setup}` });
      b.caps.push({ t: res - 0.05, dur: q(Math.min(3.0, end - res)), text: resultText(r) });
      if (def.after) { const ta = Math.max(res + 3.1, w1.t + w1.dur + 0.1); b.caps.push({ t: q(ta), dur: capDur(def.after), text: def.after }); end = Math.max(end, ta + capDur(def.after) + 0.2); }
    }
    b.tl = { rA: q(rA), rB: q(rB), res: q(res), spin: 1.3 };
    // the ledger: a successful cut writes the first line of the ledger (or the next one) at the moment of the result
    if (b.cut && !cold) { wires = (wires || 0) + 1; b.hudAt = { t: q(res + 0.35), wires, alpha0: wires === 1 }; hud.wires = wires; }
    const dur = q(end); const beat = add(b, dur);
    // audio events
    ev(beat, 0.1, { type: 'whoosh', big: true });
    ev(beat, rA, { type: 'dice', dur: 1.2 }); ev(beat, rA + 1.3, { type: 'settle', nat: f.A.nat === 20 });
    ev(beat, rB, { type: 'dice', dur: 1.2 }); ev(beat, rB + 1.3, { type: 'settle', nat: f.B.nat === 20 });
    ev(beat, res, { type: 'result', ram: b.ram, cut: b.cut, winner: r.winner });
    if (!cold) for (const s of beat.speech) { /* voices already added by speak() */ }
    tens(beat.t0, 0.32); tens(beat.t0 + rA - 0.3, 0.55); tens(beat.t0 + res, 0.88); tens(beat.t0 + res + 2.5, 0.45);
    report.duels[id] = { date: def.date, A: `${f.A.nat}+${f.A.total - f.A.nat}=${f.A.total}`, B: `${f.B.nat}+${f.B.total - f.B.nat}=${f.B.total}`, winner: r.winner, record: def.win, cold: !!cold, t0: beat.t0 };
    return beat;
  }

  // ---- the cold open: the line, the trawler crosses it, two real clashes, the title
  function coldOpen() {
    const ice = add({ type: 'iceland', cold: true, hud: hudNow({ year: 1958, nm: 12, act: 'ACT 1', name: 'THE LINE' }), ice: { ringFrom: 0, ringTo: 12, t0: 0.15, d: 1.3, ship: { enter: 1.55, d: 1.1, x0: 2150, x1: 1585 }, alarm: 2.75 }, title: 'THE LINE', caps: [{ t: 0.3, dur: 4.2, text: 'ONE LINE. ONE SEA.', hero: true }] }, 4.6);
    ev(ice, 0.15, { type: 'ring', nm: 12, dur: 1.3 }); ev(ice, 2.75, { type: 'alarm' }); tens(ice.t0, 0.3); tens(ice.t0 + 2.7, 0.6);
    const d1 = duelBeat(COLD[0], true), d2 = duelBeat(COLD[1], true);
    hud = { ...hud, year: 1958, nm: 12 };
    const title = add({ type: 'title', base: beats.indexOf(d2), hud: d2.hud, caps: [] }, 4.4);
    ev(title, 0.2, { type: 'titlehit' }); tens(title.t0, 0.7); tens(title.t0 + 3.5, 0.4);
    return title;
  }

  // ---- act card: Iceland with the line at this act's width, the act name on top, the years in the caption bar
  function actCard(n, prevNm) {
    const a = ACTS[n - 1];
    const nm = { 1: 4, 2: 12, 3: 50, 4: 200, 5: 200 }[n], from = { 1: 0, 2: 4, 3: 12, 4: 50, 5: 200 }[n];
    hud = { ...hud, act: `ACT ${n}`, name: a.name, year: { 1: 1952, 2: 1958, 3: 1972, 4: 1975, 5: 1976 }[n], nm, white: n === 5 };
    const b = add({ type: 'iceland', hud: hudNow(), ice: { ringFrom: from, ringTo: nm, t0: 0.3, d: 1.3, ship: null, alarm: 0 }, title: a.name, caps: [{ t: 0.4, dur: 3.5, text: `ACT ${n}  ·  ${a.years}`, hero: false }] }, 4.4);
    ev(b, 0.1, { type: 'actcard', n }); ev(b, 0.3, { type: 'ring', nm, dur: from < nm ? 1.3 : 0 }); acts.push({ n, t0: b.t0, name: a.name });
    tens(b.t0, 0.3 + 0.05 * n);
    return b;
  }

  // ---- scenes: panel (map + balls), sea (no dice), silent beat, world, supper
  function scene(id) {
    const sc = SCENES[id];
    if (sc.year) hud = { ...hud, year: sc.year, nm: sc.nm };
    if (sc.wires != null) wires = Math.max(wires || 0, sc.wires);
    if (sc.silent) return silentBeat(id, sc);
    if (sc.sea) return seaScene(id, sc);
    if (sc.world) return worldScene(id, sc);
    if (sc.supper) return supperScene(id, sc);
    return panelScene(id, sc);
  }
  const lineTimes = (b, sc, t0, idOf) => {
    let t = t0; const out = [];
    for (const [who, text, face] of sc.lines || []) { const s = speak(b, idOf(who), text, t, face); out.push(s); t = s.t + s.dur + 0.95; }
    return { out, end: t };
  };
  function panelScene(id, sc) {
    const b = { type: 'panel', id, hud: hudNow({ wires }), frame: sc.frame, ring: { from: sc.ringFrom ?? sc.nm, to: sc.ringTo ?? sc.nm, t0: 0.9, d: 1.5 }, badge: sc.badge || null, balls: sc.balls.map((cid, i) => ({ id: cid, name: nameOf(cid), slot: i })), nballs: sc.balls.length, speech: [], caps: [] };
    const { out, end } = lineTimes(b, sc, 1.6, (x) => x); b.speech = out;
    const caps = capsSeq(sc.caps, 0.35); const capEnd = caps.length ? caps[caps.length - 1].t + caps[caps.length - 1].dur : 0;
    // two captions: the second appears once the first has been read, while the balls talk
    b.caps = caps; const dur = Math.max(end + 0.9, capEnd + 0.7, 8);
    if (sc.ringFrom && sc.ringFrom !== sc.nm) { b.hud.nm = sc.ringFrom; b.hudAt = { t: 2.3, nm: sc.nm }; }
    const beat = add(b, dur); tens(beat.t0, 0.28); tens(beat.t0 + dur * 0.6, 0.34);
    if (sc.ringFrom || sc.ringTo) ev(beat, 0.9, { type: 'ring', nm: sc.ringTo || sc.nm, dur: 1.5 });
    ev(beat, 0.05, { type: 'slide' });
    return beat;
  }
  function seaScene(id, sc) {
    const def = { A: sc.A, B: sc.B, extras: sc.extras || [] }, L = seaShips(def, false);
    const b = { type: 'sea', id, hud: hudNow({ wires }), place: sc.place, mountain: 'L', ships: L.ships, plates: L.plates, bx: L.bx, speech: [], caps: [], enter: 1.0 };
    if (sc.wires != null && id === 'a3_frigates') b.wiresAnim = { from: 1, to: sc.wires, t0: 0.4, d: 1.8 };
    let t = 1.5; for (const [who, text, face] of sc.lines) { const s = speak(b, who === 'A' ? 'ISL' : 'GBR', text, t, face); b.speech.push(s); t = s.t + s.dur + 0.95; }
    b.caps = capsSeq(sc.caps, 0.3); const capEnd = b.caps[b.caps.length - 1].t + b.caps[b.caps.length - 1].dur;
    const beat = add(b, Math.max(t + 0.8, capEnd + 0.5)); tens(beat.t0, 0.3); tens(beat.t0 + beat.dur, 0.4); ev(beat, 0.1, { type: 'whoosh', big: true });
    if (id === 'a3_frigates') { if (wires != null) hud.wires = sc.wires; }
    return beat;
  }
  function silentBeat(id, sc) {
    const def = { A: sc.A, B: sc.B, extras: [] }, L = seaShips(def, false);
    const b = { type: 'silent', id, hud: hudNow({ wires }), place: sc.place, mountain: 'L', ships: L.ships.map((s) => ({ ...s, ball: s.ball ? { ...s.ball, face: 'sadconf' } : null })), plates: L.plates.map((p) => ({ ...p, underdog: false })), speech: [], caps: [] };
    const caps = []; let t = 1.3; for (const c of sc.caps) { const d = capDur(c) + 0.6; caps.push({ t: q(t), dur: q(d), text: c }); t += d + 0.3; } b.caps = caps;
    const beat = add(b, t + 1.6); tens(beat.t0, 0.08); tens(beat.t0 + beat.dur, 0.08); ev(beat, 0.2, { type: 'silent' });
    return beat;
  }
  function worldScene(id, sc) {
    const b = { type: 'world', id, hud: hudNow({ wires }), wave: sc.wave, balls: [], speech: [], caps: [], first: id === 'a5_1977' };
    const ids = []; for (const l of sc.lines) if (!ids.includes(l[0])) ids.push(l[0]); b.balls = ids.map((cid) => ({ id: cid, name: nameOf(cid) }));
    const { out, end } = lineTimes(b, sc, id === 'a5_1977' ? 2.2 : 3.6, (x) => x); b.speech = out;
    b.caps = capsSeq(sc.caps, 0.35); const capEnd = b.caps[b.caps.length - 1].t + b.caps[b.caps.length - 1].dur;
    const beat = add(b, Math.max(end + 1.2, capEnd + 0.6, 9)); tens(beat.t0, 0.35); tens(beat.t0 + beat.dur * 0.7, 0.5); ev(beat, 0.5, { type: 'ring', nm: 200 }); ev(beat, id === 'a5_1977' ? 0.9 : 0.5, { type: 'wave', n: id === 'a5_1977' ? 1 : 2 });
    return beat;
  }
  function supperScene(id, sc) {
    const b = { type: 'supper', id, hud: hudNow({ wires }), balls: [{ id: 'ISL', name: 'ICELAND' }, { id: 'GBR', name: 'UNITED KINGDOM' }], speech: [], caps: [] };
    const { out, end } = lineTimes(b, sc, 3.0, (x) => x); b.speech = out; b.caps = capsSeq(sc.caps, 0.35);
    const capEnd = b.caps[b.caps.length - 1].t + b.caps[b.caps.length - 1].dur;
    const beat = add(b, Math.max(end + 1.6, capEnd + 0.6)); tens(beat.t0, 0.25); tens(beat.t0 + beat.dur, 0.15); ev(beat, 0.2, { type: 'supper' });
    return beat;
  }

  // ---- assemble
  coldOpen();
  for (const [kind, key] of ORDER) {
    if (kind === 'act') actCard(key);
    else if (kind === 'duel') duelBeat(key, false);
    else scene(key);
  }
  const end = add({ type: 'end', hud: null, caps: [] }, 9); ev(end, 0.2, { type: 'theend' }); tens(end.t0, 0.15);
  const sub = add({ type: 'subscribe', hud: null, caps: [] }, 20); ev(sub, 0.3, { type: 'subscribe' }); tens(sub.t0, 0.2);
  tens(T, 0.1);
  report.seed = seed; report.duelOrder = DUEL_IDS; report.wiresFinal = wires;
  return { fps: FPS, seed, duration: q(T), beats, events: events.sort((a, b) => a.t - b.t), tension: tension.sort((a, b) => a.t - b.t), acts, report };
}
