// BANTER ENGINE: what the balls say, chosen so the show does not repeat itself.
//   content.tags[tag]   = lines, each a string or {t, when:[flags]}   slots look like {me} {foe} {myRoll} {N} ...
//   content.combos[tag] = {pre:[...], post:[...]}  every pre x post pair is one more line (12 x 12 = 144 lines from 24 strings); a part may be {t, when:[flags]} (v11)
//   content.when[tag]   = flags that must ALL be true for every line of the tag ("!flag" = must be false)
//   content.rates[tag]  = chance (0-1) that a flavour tag is even tried before the chain moves on (keeps small banks for special moments)
//   content.identity[tag] = "text": the line counts as the same only if the FILLED text is the same (data-driven lines whose facts change per country)
//   content.shapes[name]= an exchange: a list of steps {who, tags:[fallback chain], p}. A tag may hold {type}-style variables that exchange(name, resolve, vars) fills in (friends.{type}.open).
// Thank-you lines (tags starting "thanks.") and the host callouts (CALL_TAG) live in their own ledger namespaces with short blocks, and are said even if everything fresh is used up (a donor is never left unthanked, a vote window is never left silent):
// then the line that was used longest ago is taken.
// A line is only used if its slots can be filled, its flags fit the real situation (e.g. a roll joke only when the roll fits) and the ledger says it is fresh.
// If nothing fresh fits, the speaker stays quiet. Silence is allowed; repeating is not.
import { hash32 } from './rng.js';
import { BLOCK_LINES, THANKS_BLOCK, CALL_BLOCK, STEM_WINDOW } from './ledger.js';
// v11 item 9: the STEM of a line = its first three words, lower case, every slot written {} ("{winner} deserves a snack" -> "{} deserves a")
export const stemOf = (t) => String(t).toLowerCase().replace(/\{\w+\}/g, '{}').replace(/[^a-z{}' ]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
// callouts that keep the show moving (vote, boost window, build-up, rules, recap, ballots): their own ledger, and they never go silent (if every line was used lately the oldest is used again)
export const CALL_TAG = /^(boost\.(ask|close|last|self)|tension|vote\.|lobby\.|rules\.|pair\.|ballot\.|revive\.|break\.|support\.)/;   // v11: boost.self and support.* are callouts too
export class Banter {
  constructor({ content, ledger, rng, block = BLOCK_LINES, thanksBlock = THANKS_BLOCK, callBlock = CALL_BLOCK }) { this.content = content; this.ledger = ledger; this.rng = rng; this.block = block; this.thanksBlock = thanksBlock; this.callBlock = callBlock; this.cache = {}; }
  nsOf(tag) { return tag.startsWith('thanks.') ? { ns: 'thanks', block: this.thanksBlock, force: true } : CALL_TAG.test(tag) ? { ns: 'call', block: this.callBlock, force: true } : { ns: 'speech', block: this.block, force: false }; }
  lines(tag) {
    if (this.cache[tag]) return this.cache[tag];
    const base = (this.content.when && this.content.when[tag]) || [], out = [];
    for (const l of (this.content.tags[tag] || [])) out.push(typeof l === 'string' ? { t: l, when: base } : { t: l.t, when: base.concat(l.when || []) });
    const c = this.content.combos && this.content.combos[tag];
    if (c) for (const a of c.pre) for (const b of c.post) out.push({ t: (typeof a === 'string' ? a : a.t) + ' ' + (typeof b === 'string' ? b : b.t), when: base.concat((typeof a === 'object' && a.when) || [], (typeof b === 'object' && b.when) || []) });   // v11: a pre or post may be {t, when:[flags]}, the combined line then needs every flag
    return (this.cache[tag] = out.map((l) => ({ ...l, id: hash32(l.t).toString(36) })));
  }
  static fits(when, flags) { for (const w of when) { if (w[0] === '!') { if (flags.has(w.slice(1))) return false; } else if (!flags.has(w)) return false; } return true; }
  static fill(t, slots) { let bad = false; const s = t.replace(/\{(\w+)\}/g, (_, k) => { const v = slots[k]; if (v == null || v === '') { bad = true; return ''; } return String(v); }); return bad ? null : s.replace(/\s+/g, ' ').trim(); }
  // ctx = {slots, flags:Set}; tags = one tag or a fallback chain (most specific first)
  say(tags, ctx, { max = 60 } = {}) {
    for (const tag of [].concat(tags)) {
      const rate = this.content.rates && this.content.rates[tag]; if (rate != null && rate < 1 && !this.rng.chance(rate)) continue;
      const { ns, block, force } = this.nsOf(tag);
      const byText = this.content.identity && this.content.identity[tag] === 'text', cand = [];
      for (const l of this.lines(tag)) { if (!Banter.fits(l.when, ctx.flags)) continue; const text = Banter.fill(l.t, ctx.slots); if (text && text.length <= max) cand.push({ id: tag + '#' + (byText ? hash32(text).toString(36) : l.id), text, stem: byText ? null : stemOf(l.t) }); }
      if (!cand.length) continue;
      // v11 item 9: a forced bank is never fully blocked: the block is at most 60 % of the lines that fit; and a line whose stem was used in the last 12 lines of this namespace is refused (a forced tag falls back to all of them rather than go silent)
      const eff = force ? Math.max(1, Math.min(block, Math.floor(0.6 * cand.length))) : block, fresh = cand.filter((l) => !l.stem || !this.ledger.stemRecent(ns, l.stem)), pool = fresh.length ? fresh : force ? cand : [];
      if (!pool.length) continue;
      let pick = this.rng.weighted(pool, pool.map((l) => this.ledger.weight(ns, l.id, eff)));
      if (!pick && force) { const old = Math.min(...pool.map((l) => this.ledger.lastUsed(ns, l.id))); pick = this.rng.pick(pool.filter((l) => this.ledger.lastUsed(ns, l.id) === old)); }
      if (!pick) continue;                                   // everything that fits was said recently: try the next tag in the chain
      this.ledger.mark(ns, pick.id); if (pick.stem) this.ledger.markStem(ns, pick.stem);
      return { tag, text: pick.text, id: pick.id };
    }
    return null;
  }
  // resolve(who) -> {side, ctx} | null ; returns [{side, text, tag, id}]
  exchange(name, resolve, vars = {}) {
    const out = [];
    for (const st of (this.content.shapes[name] || [])) {
      if (st.p != null && !this.rng.chance(st.p)) continue;
      const r = resolve(st.who); if (!r) continue;
      const tags = st.tags.map((tg) => tg.replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : vars[k])));
      const line = this.say(tags, r.ctx, { max: st.max || 60 });
      if (line) out.push({ side: r.side, text: line.text, tag: line.tag, id: line.id });
    }
    return out;
  }
  // how much fresh material is left per bank (so the operator knows which banks to extend)
  report() {
    const out = {};
    for (const tag of new Set([...Object.keys(this.content.tags), ...Object.keys(this.content.combos || {})])) {
      const { ns, block } = this.nsOf(tag), ls = this.lines(tag), written = (this.content.tags[tag] || []).filter((l) => typeof l === 'string' || !(l.when || []).includes('retired')).map((l) => stemOf(typeof l === 'string' ? l : l.t)), st = {}; for (const x of written) st[x] = (st[x] || 0) + 1;
      // v11 item 9: stems = how many different openings the written lines have; maxStem = the most lines that share one opening (combos are built from parts and are left out of the stem count)
      out[tag] = { lines: ls.length, usable: ls.filter((l) => this.ledger.weight(ns, tag + '#' + l.id, block) > 0).length, stems: Object.keys(st).length, maxStem: Math.max(0, ...Object.values(st)), written: written.length };
    }
    return out;
  }
}

// put several content files together (a format's own banter + the shared banks + the ties data): tags and combos add up, the rest is merged key by key, ties are listed
export function mergeContent(...parts) {
  const out = { tags: {}, combos: {}, when: {}, rates: {}, identity: {}, shapes: {}, ties: [], tieLabels: {}, longforms: [] };
  for (const p of parts) {
    if (!p) continue;
    for (const [k, v] of Object.entries(p.tags || {})) out.tags[k] = (out.tags[k] || []).concat(v);
    for (const [k, v] of Object.entries(p.combos || {})) { const c = out.combos[k] || (out.combos[k] = { pre: [], post: [] }); c.pre.push(...v.pre); c.post.push(...v.post); }
    for (const k of ['when', 'rates', 'identity', 'shapes']) Object.assign(out[k], p[k] || {});
    if (p.ties) out.ties.push(...p.ties);
    if (p.longforms) out.longforms.push(...p.longforms);
    if (p.labels) Object.assign(out.tieLabels, p.labels);
  }
  return out;
}
