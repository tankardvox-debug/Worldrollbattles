// THE KING OF THE STREAM (v12) and the viewer call-outs. Pure: no clock of its own, no DOM, no storage (the host saves toJSON() through the bridge's /state/king).
//
// Every viewer earns crown points for playing, and whoever has the most holds the crown. It is built for a small crowd (1 to 5 viewers), where "who is winning" is the reason to come back:
//   a counted vote for the next pair  +1     (a switch or a repeat adds nothing, so it cannot be farmed)
//   a boost                           +2     (the first boost of a fight; it is also the call for the winner)
//   a !predict call                   +1
//   a right call, once the result is on screen   +3, or +6 when it was an upset
// The crown is not reset between rounds or runs: it lasts the stream, and a fresh stream (the saved crown is more than 12 hours old) starts empty.
// To be crowned a viewer needs KING_MIN points; after that the crown changes hands only when somebody has MORE points than the king (a tie keeps it where it is).
// Viewers are told apart by a short hash of their id, never by the raw id, so the saved file holds no channel ids.
export const KING_MIN = 3, KING_FRESH_MS = 12 * 3600 * 1000, KING_KEEP = 200;
export const POINTS = { vote: 1, boost: 2, call: 1, right: 3, upset: 6 };

const fnv = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };

export class Crown {
  // saved = what toJSON() gave last time (or null); nowMs = Date.now(), only used to drop a crown from a stream long gone
  constructor(saved = null, nowMs = Date.now()) {
    this.users = new Map(); this.kingKey = null; this.changedAt = -1e9; this.seq = 0; this.changes = 0;
    if (saved && Array.isArray(saved.users) && Number.isFinite(saved.savedAt) && nowMs - saved.savedAt < KING_FRESH_MS && nowMs >= saved.savedAt - 60000) {
      for (const u of saved.users) if (Array.isArray(u) && u.length >= 3 && Number.isFinite(+u[2]) && +u[2] > 0) this.users.set(String(u[0]), { name: String(u[1]).slice(0, 40), pts: +u[2], since: this.seq++ });
      if (saved.king && this.users.has(String(saved.king))) this.kingKey = String(saved.king);
    }
  }
  // give a viewer points. -> null, or { name, from (the old king's name, or null), pts, lead (points ahead of the viewer just behind), behind (that viewer's name or null) } when the crown changes hands
  add(uid, name, pts, now = 0) {
    if (!(pts > 0)) return null; const key = fnv(uid); let u = this.users.get(key);
    if (!u) { u = { name, pts: 0, since: this.seq++ }; this.users.set(key, u); }
    u.name = name || u.name; u.pts += pts; u.last = now;
    if (this.users.size > KING_KEEP * 2) this.prune();
    const king = this.kingKey ? this.users.get(this.kingKey) : null;
    if (king && this.kingKey === key) return null;                                   // the king got further ahead
    if (king ? u.pts > king.pts : u.pts >= KING_MIN && this.leaderKey() === key) {
      const from = king ? king.name : null; this.kingKey = key; this.changedAt = now; this.changes++;
      const other = this.chasers(1)[0] || null;
      return { name: u.name, from, pts: u.pts, lead: other ? u.pts - other.pts : u.pts, behind: other ? other.name : null };
    }
    return null;
  }
  leaderKey() { let best = null, bk = null; for (const [k, u] of this.users) if (!best || u.pts > best.pts || (u.pts === best.pts && u.since < best.since)) { best = u; bk = k; } return bk; }
  prune() { const keep = [...this.users].sort((a, b) => b[1].pts - a[1].pts || a[1].since - b[1].since).slice(0, KING_KEEP); this.users = new Map(keep); if (this.kingKey && !this.users.has(this.kingKey)) this.kingKey = null; }
  king() { const u = this.kingKey ? this.users.get(this.kingKey) : null; return u ? { name: u.name, pts: u.pts } : null; }
  // the viewers behind the king (or the top of the table while nobody is crowned yet), best first: [{ name, pts }]
  chasers(k = 2) { return [...this.users].filter(([key]) => key !== this.kingKey).sort((a, b) => b[1].pts - a[1].pts || a[1].since - b[1].since).slice(0, k).map(([, u]) => ({ name: u.name, pts: u.pts })); }
  // what the screen draws: { king: { name, pts } | null, chase: [{ name, pts, gap }], flash (1 just after the crown changed hands, fading to 0 over 4 s), need (points still needed to claim the crown while nobody has it) }
  view(now = 0) {
    const k = this.king(), chase = this.chasers(2).map((c) => ({ ...c, gap: k ? k.pts - c.pts : 0 })), top = chase[0];
    return { king: k, chase, flash: k ? Math.max(0, Math.min(1, 1 - (now - this.changedAt) / 4)) : 0, need: k ? 0 : Math.max(0, KING_MIN - (top ? top.pts : 0)), players: this.users.size };
  }
  toJSON(nowMs = Date.now()) { const rows = [...this.users].sort((a, b) => b[1].pts - a[1].pts || a[1].since - b[1].since).slice(0, KING_KEEP); return { savedAt: nowMs, king: this.kingKey && rows.some(([k]) => k === this.kingKey) ? this.kingKey : null, users: rows.map(([k, u]) => [k, u.name, u.pts]) }; }
}

// CALL-OUTS: the big line on screen when someone votes, boosts or calls ("ADA BOOSTED FRANCE"). A small crowd should see its own names; a big one must never be able to cover the screen.
//   * one call-out every GAP seconds at most, at most MAXQ waiting (the oldest and least important is dropped first)
//   * the crown changing hands comes first, then a right call, a boost, a call, a vote
//   * the same viewer does not get another call-out of the same kind for SAME_VIEWER seconds (the feed still lists every message)
// offer(item, now) takes { kind: 'crown'|'boost'|'predict'|'vote', who, text, sub }; show(now) -> the item to put on screen now, or null. Both use the show clock the host passes.
const RANK = { crown: 4, right: 3, boost: 2, predict: 1, vote: 0 };
export class Callouts {
  constructor({ gap = 2.4, maxQ = 3, sameViewer = 8 } = {}) { Object.assign(this, { gap, maxQ, sameViewer }); this.q = []; this.last = -1e9; this.seen = new Map(); }
  offer(item, now) {
    if (!item || !item.text) return false;
    const key = (item.who || '') + '|' + item.kind, prev = this.seen.get(key);
    if (item.kind !== 'crown' && prev != null && now - prev < this.sameViewer) return false;
    this.seen.set(key, now); if (this.seen.size > 200) for (const [k, t] of this.seen) if (now - t > 60) this.seen.delete(k);
    this.q.push({ ...item, at: now });
    if (this.q.length > this.maxQ) { let w = 0; for (let i = 1; i < this.q.length; i++) { const a = this.q[i], b = this.q[w]; if ((RANK[a.kind] ?? 0) < (RANK[b.kind] ?? 0) || ((RANK[a.kind] ?? 0) === (RANK[b.kind] ?? 0) && a.at < b.at)) w = i; } this.q.splice(w, 1); }
    return true;
  }
  show(now) {
    this.q = this.q.filter((x) => now - x.at < 8);                      // a line that has waited more than 8 s is stale: dropped
    if (!this.q.length || now - this.last < this.gap) return null;
    let b = 0; for (let i = 1; i < this.q.length; i++) if ((RANK[this.q[i].kind] ?? 0) > (RANK[this.q[b].kind] ?? 0)) b = i;
    const it = this.q.splice(b, 1)[0]; this.last = now; return it;
  }
}
