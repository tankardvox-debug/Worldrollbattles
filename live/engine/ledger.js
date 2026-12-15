// FRESHNESS LEDGER: remembers every line the balls have said so the show does not repeat itself.
// HARD RULE: a line cannot be used again until `block` other lines of the same namespace have been used since (speech: BLOCK_LINES, about one 3-hour stream).
// After that it comes back gradually, and a line that has been used a lot comes back less often than a line used once.
// If nothing fresh fits, the speaker stays quiet (or a bigger, more generic bank is used). A repeat is the one thing the engine will not do.
// The ledger is plain JSON: the host saves it (the bridge writes live/state/ledger.json) so freshness survives restarts and spans streams.
export const BLOCK_LINES = 1100;   // v11: was 900; the notable intros now run 4 to 6 lines instead of 2 and the jokes add lines, so the speech clock moves about a quarter faster and the block grows with it to keep a whole stream free of repeats
export const CALL_BLOCK = 36;        // the host callouts (vote, boost, tension, rules, recap) have their own clock too: they are said all the time, so a small block keeps them varied without ever running dry
export const STEM_WINDOW = 12;     // v11 item 9
export const THANKS_BLOCK = 60;      // thank-you lines have their OWN clock (only thank-yous advance it), so a quiet stream never runs out of fresh ones
export class Ledger {
  constructor(state) { this.ns = (state && state.ns) || {}; this.stems = (state && state.stems) || {}; }
  _ns(n) { return this.ns[n] || (this.ns[n] = { clock: 0, items: {} }); }
  weight(ns, id, block) {
    const b = this._ns(ns), rec = b.items[id];
    if (!rec) return 1.5;                                          // never used: preferred
    const age = b.clock - rec[1]; if (age <= block) return 0;      // used too recently: blocked
    return Math.min(1, (age - block) / 200) / (1 + 0.2 * rec[0]);
  }
  // v11 item 24: the least recently used of several ids (never used first, then the fewest uses, then the oldest); the order of ids breaks ties, so shuffle them first for variety
  lru(ns, ids) { const b = this._ns(ns); let best = null, bu = 0, bt = 0; for (const id of ids) { const rec = b.items[id], u = rec ? rec[0] : -1, t = rec ? rec[1] : -1; if (best === null || u < bu || (u === bu && t < bt)) { best = id; bu = u; bt = t; } } return best; }
  lastUsed(ns, id) { const rec = this._ns(ns).items[id]; return rec ? rec[1] : -1; }
  mark(ns, id) { const b = this._ns(ns), c = ++b.clock, rec = b.items[id] || (b.items[id] = [0, 0]); rec[0]++; rec[1] = c; }
  // v11 item 9: STEM KEY. A line's stem (its first three words) must not come back inside the last STEM_WINDOW lines of the same namespace, so two different lines that start alike do not follow each other.
  stemRecent(ns, stem, n = STEM_WINDOW) { const l = this.stems[ns]; return !!l && l.slice(-n).includes(stem); }
  markStem(ns, stem) { const l = this.stems[ns] || (this.stems[ns] = []); l.push(stem); if (l.length > 60) l.splice(0, l.length - 60); }
  toJSON() { return { ns: this.ns, stems: this.stems }; }
}
