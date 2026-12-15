// YOUTUBE ADAPTER: turns YouTube's live chat and subscriber list into the plain events the host understands.
//   chat event    {type:'chat',   id, user, userId, text}
//   thanks event  {type:'thanks', id, kind:'donation'|'member'|'gift'|'sub', user, userId, big?, gifts?}
// Field names and limits were checked against Google's documentation on Dec 5 2026 (liveChatMessages resource and streamList, subscriptions.list).
// WHAT IS TESTED: mapMessage and JsonStream (live/test/run.mjs, with sample payloads in the documented shape), and the network logic against a pretend YouTube.
// WHAT IS NOT: the real YouTube. Every network call (streamChat, pollSubscribers, OAuth, finding the chat id) was written to the documentation and has never run against it.
//
// Facts this relies on:
//  - liveChatMessages.streamList: GET https://youtube.googleapis.com/youtube/v3/liveChat/messages/stream, 5 quota units per call, server-streaming; every response carries nextPageToken,
//    pass it back as pageToken when the stream ends. The FIRST connection returns recent chat history, so anything published before we started is ignored (no re-thanking old donors).
//  - Message types used: textMessageEvent, superChatEvent, superStickerEvent (both have superChatDetails/superStickerDetails.tier), newSponsorEvent (new member),
//    membershipGiftingEvent (membershipGiftingDetails.giftMembershipsCount). giftMembershipReceivedEvent and memberMilestoneChatEvent are ignored on purpose
//    (one thank-you for the gifter, and a milestone is not a new member).
//  - There is NO live chat event for a new subscriber. subscriptions.list with mySubscribers=true (OAuth, 1 unit) returns the channel's subscribers newest first,
//    "the maximum number of subscribers returned might be limited", and people who keep their subscriptions private may not appear. So the poll can miss some.
//  - Needed OAuth scope: https://www.googleapis.com/auth/youtube.readonly

import { secretsDir } from '../stream/winenv.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const API = 'https://youtube.googleapis.com/youtube/v3';
export const SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

// one chat message resource -> event | null.  since = ms timestamp: anything published before it is history and is ignored. bigTier = Super Chat colour tier counted as a "big" donation (5 = orange, about 20 in the buyer's currency).
export function mapMessage(item, { since = 0, bigTier = 5 } = {}) {
  const sn = item && item.snippet; if (!sn || item.id == null) return null;
  const when = sn.publishedAt ? Date.parse(sn.publishedAt) : NaN; if (since && !(when >= since)) return null;
  const a = item.authorDetails || {}, userId = sn.authorChannelId || a.channelId || null, user = a.displayName || 'Viewer', id = String(item.id);
  switch (sn.type) {
    case 'textMessageEvent': {
      const d = sn.textMessageDetails, text = d && typeof d.messageText === 'string' ? d.messageText : sn.displayMessage;
      return typeof text === 'string' && text ? { type: 'chat', id, user, userId, text, ...(Number.isFinite(when) ? { ts: when } : {}) } : null;   // ts: when the viewer sent it (ms), so the vote guard counts real seconds, not how late a batch arrived
    }
    case 'superChatEvent': { const tier = Number(sn.superChatDetails && sn.superChatDetails.tier) || 0; return { type: 'thanks', id, kind: 'donation', user, userId, big: tier >= bigTier }; }
    case 'superStickerEvent': { const tier = Number(sn.superStickerDetails && sn.superStickerDetails.tier) || 0; return { type: 'thanks', id, kind: 'donation', user, userId, big: tier >= bigTier }; }
    case 'newSponsorEvent': return { type: 'thanks', id, kind: 'member', user, userId };
    case 'membershipGiftingEvent': { const n = Number(sn.membershipGiftingDetails && sn.membershipGiftingDetails.giftMembershipsCount) || 1; return { type: 'thanks', id, kind: 'gift', user, userId, gifts: n }; }
    default: return null;
  }
}

// streamList answers with a stream of JSON response objects (over REST: usually one JSON array whose elements arrive as they are ready). This pulls each complete top-level
// object out of the byte stream, whatever way it is chunked, ignoring the array brackets and commas around them. String-aware, so braces inside chat text are safe.
export class JsonStream {
  constructor() { this.buf = ''; this.depth = 0; this.inStr = false; this.esc = false; this.start = -1; this.pos = 0; }
  push(chunk) {
    const out = []; this.buf += chunk;
    for (; this.pos < this.buf.length; this.pos++) {
      const c = this.buf[this.pos];
      if (this.inStr) { if (this.esc) this.esc = false; else if (c === '\\') this.esc = true; else if (c === '"') this.inStr = false; continue; }
      if (c === '"') { if (this.depth > 0) this.inStr = true; continue; }
      if (c === '{') { if (this.depth === 0) this.start = this.pos; this.depth++; }
      else if (c === '}' && this.depth > 0 && --this.depth === 0) { try { out.push(JSON.parse(this.buf.slice(this.start, this.pos + 1))); } catch { /* a broken object is dropped, the stream goes on */ } this.start = -1; }
    }
    if (this.depth === 0) { this.buf = ''; this.pos = 0; } else if (this.start > 0) { this.buf = this.buf.slice(this.start); this.pos -= this.start; this.start = 0; }
    return out;
  }
}

// OAuth: exchange the long-lived refresh token for a short-lived access token (cached until a minute before it expires)
export function makeTokenSource({ clientId, clientSecret, refreshToken, fetchImpl = fetch, now = Date.now }) {
  let tok = null, exp = 0;
  return async (force = false) => {
    if (!force && tok && now() < exp - 60000) return tok;
    const r = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error('oauth refresh failed: ' + (j.error_description || j.error || r.status));
    tok = j.access_token; exp = now() + (Number(j.expires_in) || 3600) * 1000; return tok;
  };
}

const sleep = (ms, signal) => new Promise((res) => { const t = setTimeout(res, ms); signal && signal.addEventListener('abort', () => { clearTimeout(t); res(); }, { once: true }); });
const call = async (fetchImpl, getToken, url, signal) => {
  let res = await fetchImpl(url, { headers: { authorization: 'Bearer ' + (await getToken()) }, signal });
  if (res.status === 401) res = await fetchImpl(url, { headers: { authorization: 'Bearer ' + (await getToken(true)) }, signal });
  return res;
};

// the broadcast to read chat from. With a video id (the id in the watch link is the broadcast id) it finds that broadcast even before it is live (1 quota unit);
// without one, the broadcast that is live right now. Returns {id, title, status, chatId} or null. status is YouTube's lifeCycleStatus: created, ready, testing, live, complete...
export async function lookupBroadcast({ getToken, videoId = null, fetchImpl = fetch, signal }) {
  const q = videoId ? `id=${encodeURIComponent(videoId)}` : 'broadcastStatus=active&broadcastType=all&mine=true';
  const res = await call(fetchImpl, getToken, `${API}/liveBroadcasts?part=snippet,status&${q}&maxResults=5`, signal), j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('liveBroadcasts.list failed: ' + ((j.error && j.error.message) || res.status));
  const it = (j.items || []).find((x) => x.snippet && x.snippet.liveChatId) || (videoId && (j.items || [])[0]); if (!it) return null;
  return { id: it.id, title: (it.snippet && it.snippet.title) || '', status: (it.status && it.status.lifeCycleStatus) || null, chatId: (it.snippet && it.snippet.liveChatId) || null };
}
export async function findLiveChatId(o) { const b = await lookupBroadcast(o); return b && b.chatId ? b.chatId : null; }

// the id of a video from an id, a watch link, a youtu.be link or a /live/ link
export function videoIdOf(x) {
  if (!x || x === true) return null; x = String(x).trim(); if (/^[\w-]{11}$/.test(x)) return x;
  try { const u = new URL(x), v = u.searchParams.get('v'); if (v && /^[\w-]{11}$/.test(v)) return v; if (u.hostname === 'youtu.be') return /^[\w-]{11}$/.test(u.pathname.slice(1, 12)) ? u.pathname.slice(1, 12) : null; const m = u.pathname.match(/\/(?:live|embed|shorts)\/([\w-]{11})/); return m ? m[1] : null; } catch { return null; }
}

// "is this the right channel and the right broadcast?" (2 quota units). Used by youtube-auth.mjs --check.
export async function checkAccess({ getToken, videoId = null, fetchImpl = fetch, signal }) {
  const res = await call(fetchImpl, getToken, `${API}/channels?part=snippet&mine=true`, signal), j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('channels.list failed: ' + ((j.error && j.error.message) || res.status));
  const c = (j.items || [])[0]; return { channel: c ? { id: c.id, title: c.snippet && c.snippet.title } : null, broadcast: await lookupBroadcast({ getToken, videoId, fetchImpl, signal }) };
}

// the sign-in details live in a small file OUTSIDE the project (so they never end up in a zip or backup): KEY=VALUE lines
export const defaultEnvFile = () => path.join(secretsDir(), 'youtube.env');          // Linux/Mac: ~/.config/wrb-live/, Windows: %APPDATA%\wrb-live\
export function loadEnvFile(file) { const out = {}; try { for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && !l.trim().startsWith('#')) out[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); } } catch { /* no file */ } return out; }
export function writeEnvFile(file, vars) { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); const old = loadEnvFile(file), all = { ...old, ...vars }; fs.writeFileSync(file, Object.entries(all).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { mode: 0o600 }); fs.chmodSync(file, 0o600); }

// the chat loop: connect, hand every new message to onEvent, reconnect with the last nextPageToken, back off on trouble. Resolves when the chat ends or the signal aborts.
// what a refused call means. quota: the day's quota is used up (wait 5 minutes). rate: too many calls (wait a little). ended: the chat really is over. recheck: any other 403 or 404 (a chat id that
// moved, a hiccup on YouTube's side): look the broadcast up again and carry on, do not give up.
export function classifyRefusal(status, j) {
  const e = (j && j.error) || {}, reason = String((e.errors && e.errors[0] && e.errors[0].reason) || ''), text = `${reason} ${e.message || ''} ${e.status || ''}`;
  if (status === 403 && /quota|dailyLimit/i.test(text)) return 'quota';
  if (/rateLimit|too many/i.test(text)) return 'rate';
  if (/liveChatEnded|liveChatDisabled|no longer live|has ended|is disabled/i.test(text)) return 'ended';
  return status === 403 || status === 404 ? 'recheck' : 'retry';
}
// resume: { token } is kept by the caller, so a reconnect to the same chat carries on from the last page. onStatus gets 'ok' when the chat is flowing and 'reconnecting' when it is not.
export async function streamChat({ getToken, liveChatId, onEvent, signal, log = () => {}, fetchImpl = fetch, since = Date.now() - 15000, bigTier = 5, maxResults = 500, resume = { token: '' }, onStatus = () => {} }) {
  let fails = 0;
  while (!signal || !signal.aborted) {
    try {
      const u = new URL(API + '/liveChat/messages/stream'); u.searchParams.set('liveChatId', liveChatId); u.searchParams.set('part', 'snippet,authorDetails'); u.searchParams.set('maxResults', String(maxResults)); if (resume.token) u.searchParams.set('pageToken', resume.token);
      const res = await call(fetchImpl, getToken, u.toString(), signal);
      if (!res.ok) {
        const j = await res.json().catch(() => ({})), why = (j.error && (j.error.message || j.error.status)) || res.status; log(`chat stream refused (${res.status}): ${why}`);
        const kind = classifyRefusal(res.status, j);
        if (kind === 'quota') { onStatus({ state: 'reconnecting', detail: 'quota' }); await sleep(5 * 60000, signal); continue; }
        if (kind === 'rate') { onStatus({ state: 'reconnecting', detail: 'rate' }); await sleep(30000, signal); continue; }
        if (kind === 'ended') { log('the chat has ended: stopping chat'); return 'ended'; }
        if (kind === 'recheck') { log('the chat is not available (not a quota problem): the broadcast will be checked again'); return 'recheck'; }
        throw new Error(String(why));
      }
      fails = 0; onStatus({ state: 'ok', detail: '' }); const dec = new TextDecoder(), js = new JsonStream();
      for await (const chunk of res.body) for (const obj of js.push(dec.decode(chunk, { stream: true }))) {
        if (obj.nextPageToken) resume.token = obj.nextPageToken;
        for (const it of obj.items || []) { const ev = mapMessage(it, { since, bigTier }); if (ev) onEvent(ev); }
        if (obj.offlineAt) { log('stream went offline: stopping chat'); return 'offline'; }
      }
      await sleep(1000, signal);                                  // the server closed the stream: reconnect with the token
    } catch (e) { if (signal && signal.aborted) return 'aborted'; fails++; if (fails >= 2) onStatus({ state: 'reconnecting', detail: 'network' }); const wait = Math.min(60000, 1000 * 2 ** Math.min(fails, 6)); log(`chat stream error: ${e.message}; retry in ${wait / 1000}s`); await sleep(wait, signal); }
  }
  return 'aborted';
}

// Keeps looking for the chat and reads it whenever the broadcast is on air, so nobody has to restart anything: start the bridge any time before the show.
//   With a videoId (or nothing: whatever is live) it asks every 30 s; with a chatId it goes straight to it. With gate (default) it only opens the chat while the broadcast is testing or live,
//   so it does not hammer the API on a chat that is not open yet. A message id is never handed on twice, even if the chat is reopened. Returns when the signal aborts.
export const ON_AIR = new Set(['testing', 'testStarting', 'live', 'liveStarting']);
export async function watchChat({ getToken, videoId = null, chatId = null, onEvent, signal, log = () => {}, fetchImpl = fetch, bigTier = 5, everyMs = 30000, gate = true, since = Date.now() - 15000, onStatus = () => {} }) {
  let last = ''; const note = (m) => { if (m !== last) { last = m; log(m); } }, seen = new Set(), once = (ev) => { if (seen.has(ev.id)) return; seen.add(ev.id); if (seen.size > 5000) seen.delete(seen.values().next().value); onEvent(ev); };
  // the state of the chat for the screen and /health: waiting (no broadcast on air yet), ok, reconnecting (something went wrong, trying again), ended
  let cur = ''; const status = (state, detail = '') => { if (state !== cur) { cur = state; onStatus({ state, detail, at: Date.now() }); } };
  const resumes = new Map(); let bad = 0;                     // bad: how many times in a row the chat was refused for a reason that is not quota (each one backs off a little longer)
  while (!signal || !signal.aborted) {
    let id = chatId, st = null;
    if (!id || bad) {                                         // after a refusal the broadcast is looked at again, even when a chat id was given: the chat may have moved or the stream may be over
      try { const b = await lookupBroadcast({ getToken, videoId, fetchImpl, signal }); if (b) { id = b.chatId || id; st = b.status; if (!b.chatId && !id) note(`broadcast "${b.title}" has no chat (is live chat on?)`); } else if (!id) note(videoId ? `broadcast ${videoId} not found on this channel: is it the same Google account?` : 'no broadcast is live yet'); }
      catch (e) { if (signal && signal.aborted) return; note('looking for the broadcast failed: ' + e.message); }
    }
    if (st === 'complete' || st === 'revoked') { bad = 0; status('ended'); note(`the broadcast is over (${st}); looking again in ${everyMs / 1000} s`); await sleep(everyMs, signal); continue; }
    if (id && (chatId || !gate || ON_AIR.has(st))) {
      note(`reading chat ${id}${st ? ` (broadcast ${st})` : ''}`);
      if (!resumes.has(id)) resumes.set(id, { token: '' });
      const why = await streamChat({ getToken, liveChatId: id, onEvent: once, signal, log, fetchImpl, bigTier, since, resume: resumes.get(id), onStatus: (s) => { if (s.state === 'ok') bad = 0; status(s.state, s.detail); } });
      if (why === 'aborted') return;
      if (why === 'recheck') { bad++; status('reconnecting', 'refused'); const wait = Math.min(30000, 2000 * 2 ** Math.min(bad, 4)); note(`chat reconnecting (try ${bad}); checking the broadcast again in ${Math.round(wait / 1000)} s`); await sleep(wait, signal); continue; }
      bad = 0; status(why === 'ended' || why === 'offline' ? 'ended' : 'waiting'); note(`chat stopped (${why}); looking again in ${everyMs / 1000} s`);
    }
    else if (id) { status('waiting'); note(`found the chat; waiting for the broadcast to go on air (it is ${st})`); }
    else status('waiting');
    await sleep(everyMs, signal);
  }
}

// new subscribers: the list is newest first. The first poll of a channel we have never seen (known is empty) only learns who is already subscribed and thanks nobody.
export async function pollSubscribers({ getToken, known, onEvent, onKnown = () => {}, signal, log = () => {}, fetchImpl = fetch, everyMs = 60000 }) {
  let first = known.size === 0, fails = 0;
  while (!signal || !signal.aborted) {
    try {
      const res = await call(fetchImpl, getToken, `${API}/subscriptions?part=subscriberSnippet&mySubscribers=true&maxResults=50`, signal), j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j.error && j.error.message) || res.status);
      const fresh = (j.items || []).map((x) => x.subscriberSnippet && { id: x.subscriberSnippet.channelId, name: x.subscriberSnippet.title }).filter((x) => x && x.id && !known.has(x.id));
      for (const x of fresh) known.add(x.id);
      if (fresh.length) onKnown([...known]);
      if (first) log(`subscriber list learned: ${known.size} existing subscribers, nobody thanked`);
      else for (const x of fresh.reverse()) onEvent({ type: 'thanks', id: 'sub:' + x.id, kind: 'sub', user: x.name || 'Viewer', userId: x.id });
      first = false; fails = 0; await sleep(everyMs, signal);
    } catch (e) { if (signal && signal.aborted) return; fails++; const wait = Math.min(10 * 60000, everyMs * 2 ** Math.min(fails, 4)); log(`subscriber poll error: ${e.message}; retry in ${wait / 1000}s`); await sleep(wait, signal); }
  }
}

// the number of people watching right now: videos.list with part=liveStreamingDetails (1 quota unit) has concurrentViewers, a STRING, only while the broadcast is live.
// Used for the on-screen viewer count and the viewer goals. No Super Chat, membership or other paid feature is involved. Calls onViewers(n) with a whole number, or onViewers(null) when
// the count is not available (not live yet, or the viewer count is hidden): the show then simply has no goals, nothing else changes. With no videoId it asks for the live broadcast first.
export function viewersOf(j) {
  const it = j && Array.isArray(j.items) ? j.items[0] : null, d = it && it.liveStreamingDetails, n = d && d.concurrentViewers != null ? parseInt(String(d.concurrentViewers), 10) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export async function pollViewers({ getToken, videoId = null, onViewers, signal, log = () => {}, fetchImpl = fetch, everyMs = 30000 }) {
  let fails = 0, last = undefined;
  while (!signal || !signal.aborted) {
    try {
      let id = videoId; if (!id) { const b = await lookupBroadcast({ getToken, fetchImpl, signal }); id = b && ON_AIR.has(b.status) ? b.id : null; }
      let n = null;
      if (id) {
        const res = await call(fetchImpl, getToken, `${API}/videos?part=liveStreamingDetails&id=${encodeURIComponent(id)}`, signal), j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((j.error && j.error.message) || res.status);
        n = viewersOf(j);
      }
      if (n !== last) { last = n; log(n == null ? 'viewer count not available (not live yet, or hidden)' : `viewers: ${n}`); }
      onViewers(n); fails = 0; await sleep(everyMs, signal);
    } catch (e) { if (signal && signal.aborted) return; fails++; const wait = Math.min(10 * 60000, everyMs * 2 ** Math.min(fails, 4)); log(`viewer poll error: ${e.message}; retry in ${wait / 1000}s`); onViewers(null); await sleep(wait, signal); }
  }
}
