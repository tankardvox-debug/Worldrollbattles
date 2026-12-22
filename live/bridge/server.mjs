// BRIDGE: the small server that sits between the outside world and the host page. Plain Node, no packages.
//   node live/bridge/server.mjs [--port 8787] [--host 127.0.0.1] [--source none|youtube] [--video-id LINK_OR_ID] [--chat-id ID] [--big-tier 5] [--poll-subs 60] [--poll-viewers 30] [--no-gate] [--env-file F] [--pcm-to HOST:PORT] [--state-dir DIR]
// It does four things:
//   1. serves the project to the host page (/live, /web, /data and /flags only)
//   2. GET /events   a Server-Sent-Events feed of chat and thank-you events, from YouTube (--source youtube) or from POST /inject (tests, rehearsals)
//      GET /events?after=<cursor>   the same events as JSON { cursor, events: [...] } (the last 500 are kept), for hosts that poll instead of holding a stream open
//   3. GET/PUT /state/<ledger|history|subs|thanks|hall|clips>   the show's memory (what the balls have said, past winners, thanked subscribers, callouts waiting, the Hall of Champions, clip markers), saved in live/state/
//      GET /viewers   { n, ageSeconds }: the live viewer count (from YouTube with --source youtube, or POST /viewers {n} for a rehearsal); n is null when unknown
//   4. GET /health   (also shows the host page's last heartbeat and the state of the YouTube chat: waiting, ok, reconnecting, ended)   POST /heartbeat   the host page reports in every 5 s; the stream supervisor restarts the browser if it goes quiet
//      v12: GET/PUT /state/king (the King of the Stream crown), POST /mirror + GET /mirror (SSE): the 16:9 page posts what it is showing (its screen state, ~30 times a second) and the 9:16 page, which runs no show of its own, draws it
//           (host.html?layout=vertical&follow=1). Both pages are driven by ONE engine, so the two streams can never disagree. /health gains a "mirror" field; nothing else in it changed.
// It listens on 127.0.0.1 only unless you pass --host. YouTube sign-in comes from ~/.config/wrb-live/youtube.env (made by live/bridge/youtube-auth.mjs) or the environment: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (see docs/LIVE-FRAMEWORK.md).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { PcmJoiner } from './pcm.mjs';
import { makeTokenSource, watchChat, pollSubscribers, pollViewers, videoIdOf, defaultEnvFile, loadEnvFile } from './youtube.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), STATE = path.join(ROOT, 'live/state');
export const STATE_NAMES = ['ledger', 'history', 'subs', 'thanks', 'hall', 'clips', 'king'];   // hall = the Hall of Champions, clips = the clip markers (upsets, chaos, resurrections, critical rolls, finals)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };

export function startBridge({ port = 8787, host = '127.0.0.1', stateDir = STATE, log = (m) => console.log('[bridge] ' + m) } = {}) {
  fs.mkdirSync(stateDir, { recursive: true });
  const clients = new Set(), started = Date.now(), ring = []; let sent = 0, beat = null, viewers = { n: null, at: 0 }, chat = { state: 'none', detail: '', at: 0 };   // beat: the host page's last heartbeat (the stream supervisor watches it); ring: the last 500 events, each with its cursor
  const publish = (ev) => { ev = { ...ev, id: ev.id ?? 'e' + (sent + 1), ts: ev.ts ?? Date.now() }; if ((ev.type === 'chat' || (!ev.type && typeof ev.text === 'string'))) log(`chat ${String(ev.user ?? '?').slice(0, 40)}: ${String(ev.text).replace(/\s+/g, ' ').slice(0, 120)}  (${clients.size} host page${clients.size === 1 ? '' : 's'} connected)`); const line = `data: ${JSON.stringify(ev)}\n\n`; for (const c of clients) c.write(line); sent++; ring.push({ cursor: sent, ev }); if (ring.length > 500) ring.shift(); };
  // the host page may be served from somewhere else (python3 -m http.server on :8080), so localhost pages are allowed to read the feed and the state
  const cors = (req, rsp) => { const o = req.headers.origin; if (o && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) { rsp.setHeader('access-control-allow-origin', o); rsp.setHeader('access-control-allow-methods', 'GET, PUT, POST, OPTIONS'); rsp.setHeader('access-control-allow-headers', 'content-type'); rsp.setHeader('vary', 'origin'); } };
  const readBody = (req, max = 5e6) => new Promise((res, rej) => { let n = 0; const parts = []; req.on('data', (d) => { n += d.length; if (n > max) { rej(new Error('too big')); req.destroy(); } else parts.push(d); }); req.on('end', () => res(Buffer.concat(parts).toString('utf8'))); req.on('error', rej); });
  const readBin = (req, max) => new Promise((res, rej) => { let n = 0; const parts = []; req.on('data', (d) => { n += d.length; if (n > max) { rej(new Error('too big')); req.destroy(); } else parts.push(d); }); req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej); });
  const send = (rsp, code, body, type = 'application/json') => { rsp.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); rsp.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  const staticPath = (u) => {
    if (u === '/') u = '/live/host/host.html';
    const p = u.startsWith('/flags/') ? path.join(ROOT, 'web', u) : path.join(ROOT, u);
    const ok = ['/live/', '/web/', '/data/', '/flags/'].some((x) => u.startsWith(x)) && !u.startsWith('/live/state') && !u.includes('..') && p.startsWith(ROOT);
    return ok ? p : null;
  };
  const setViewers = (n) => { viewers = { n: Number.isFinite(n) && n >= 0 ? Math.round(n) : null, at: Date.now() }; };   // the live viewer count: YouTube (--source youtube) or POST /viewers (rehearsals)
  // the state of the YouTube chat (waiting, ok, reconnecting, ended): shown in /health and sent to the host page, which puts "CHAT RECONNECTING" on screen while it is not flowing
  const setChat = (c) => { if (!c || !c.state || c.state === chat.state) return; chat = { state: c.state, detail: c.detail || '', at: Date.now() }; log(`chat state: ${chat.state}${chat.detail ? ' (' + chat.detail + ')' : ''}`); publish({ type: 'status', chat: chat.state, detail: chat.detail }); };
  // the page's sound (POST /pcm, see host/pcm-tap.js): put in order and handed to whatever takes it (setPcmSink): on a Windows PC a TCP port that ffmpeg listens on (--pcm-to 127.0.0.1:8788)
  const mirror = { clients: new Set(), last: null, at: 0, n: 0, skipped: 0 };   // v12: the vertical page's picture state (see /mirror)
  let pcmWrite = null; const pcm = new PcmJoiner((b) => { if (pcmWrite) pcmWrite(b); }), setPcmSink = (fn) => { pcmWrite = fn; };
  const server = http.createServer(async (req, rsp) => {
    try {
      const url = new URL(req.url, 'http://x'), u = decodeURIComponent(url.pathname); cors(req, rsp);
      if (req.method === 'OPTIONS') { rsp.writeHead(204); return rsp.end(); }
      if (u === '/events' && url.searchParams.has('after')) { const after = +url.searchParams.get('after') || 0; return send(rsp, 200, { cursor: sent, events: ring.filter((r) => r.cursor > after).map((r) => r.ev) }); }
      if (u === '/events') {
        rsp.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); rsp.write('retry: 2000\n\n'); clients.add(rsp);
        const ka = setInterval(() => rsp.write(': keepalive\n\n'), 15000); req.on('close', () => { clearInterval(ka); clients.delete(rsp); }); return;
      }
      if (u === '/mirror' && req.method === 'POST') {   // v12: the show page posts its screen state; every follower page gets it at once (latest wins: a slow follower is skipped, never queued)
        const body = (await readBody(req, 4e6)).replace(/[\r\n]+/g, ' '); mirror.last = body; mirror.at = Date.now(); mirror.n++;
        for (const r of mirror.clients) { if (r.writableLength < 1e6) r.write('data: ' + body + '\n\n'); else mirror.skipped++; }
        rsp.writeHead(204); return rsp.end();
      }
      if (u === '/mirror') {
        rsp.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); rsp.write('retry: 500\n\n'); if (mirror.last) rsp.write('data: ' + mirror.last + '\n\n'); mirror.clients.add(rsp);
        const ka = setInterval(() => rsp.write(': keepalive\n\n'), 10000); req.on('close', () => { clearInterval(ka); mirror.clients.delete(rsp); }); return;
      }
      if (u === '/pcm' && req.method === 'POST') { const body = await readBin(req, 5e5); if (pcmWrite) pcm.push(body, +req.headers['x-start-frame'] || 0, String(req.headers['x-session'] || 'x')); rsp.writeHead(204); return rsp.end(); }
      if (u === '/viewers') {
        if (req.method === 'POST') { const d = JSON.parse(await readBody(req, 1e3)); setViewers(d && d.n == null ? null : +d.n); }
        return send(rsp, 200, { n: viewers.n, ageSeconds: viewers.at ? +((Date.now() - viewers.at) / 1000).toFixed(1) : null });
      }
      if (u === '/health') return send(rsp, 200, { ok: true, clients: clients.size, eventsSent: sent, pcm: { ...pcm.stats(), sink: !!pcmWrite }, chat: { state: chat.state, detail: chat.detail, ageSeconds: chat.at ? +((Date.now() - chat.at) / 1000).toFixed(1) : null }, mirror: { followers: mirror.clients.size, frames: mirror.n, skipped: mirror.skipped, ageSeconds: mirror.at ? +((Date.now() - mirror.at) / 1000).toFixed(1) : null }, uptimeSeconds: Math.round((Date.now() - started) / 1000), host: beat ? { ageSeconds: +((Date.now() - beat.at) / 1000).toFixed(1), ...beat.data } : null });
      if (u === '/heartbeat' && req.method === 'POST') { const d = JSON.parse(await readBody(req, 1e4)); beat = { at: Date.now(), data: { frames: d.frames | 0, beats: d.beats | 0, runs: d.runs | 0, errors: d.errors | 0, dropped: d.dropped | 0, audio: d.audio && typeof d.audio === 'object' ? { on: !!d.audio.on, state: String(d.audio.state || ''), level: +d.audio.level || 0 } : null, slow: Array.isArray(d.slow) ? d.slow.slice(-20).map((x) => ({ kind: x.kind === 'gap' ? 'gap' : 'draw', ms: +x.ms | 0, at: +x.at || 0, beat: String(x.beat || '').slice(0, 20), i: x.i | 0, panel: x.panel ? String(x.panel).slice(0, 20) : null, wall: String(x.wall || '').slice(0, 8) })) : [], slowN: d.slowN && typeof d.slowN === 'object' ? { gap: d.slowN.gap | 0, draw: d.slowN.draw | 0 } : { gap: 0, draw: 0 } } }; /* v11 item 1c */ return send(rsp, 200, { ok: true }); }
      if (u === '/inject' && req.method === 'POST') {
        const ev = JSON.parse(await readBody(req, 1e5)); if (ev && !ev.type && typeof ev.text === 'string') ev.type = 'chat';         // { user, text } alone is a chat message
        if (!ev || (ev.type !== 'chat' && ev.type !== 'thanks')) return send(rsp, 400, { error: 'type must be chat or thanks (or send { user, text })' });
        publish(ev); return send(rsp, 200, { ok: true, clients: clients.size, cursor: sent });
      }
      const m = u.match(/^\/state\/(\w+)$/);
      if (m) {
        if (!STATE_NAMES.includes(m[1])) return send(rsp, 404, { error: 'unknown state' });
        const f = path.join(stateDir, m[1] + '.json');
        if (req.method === 'GET') return send(rsp, 200, fs.existsSync(f) ? fs.readFileSync(f) : 'null');
        if (req.method === 'PUT') { const body = await readBody(req); JSON.parse(body); fs.writeFileSync(f + '.tmp', body); fs.renameSync(f + '.tmp', f); return send(rsp, 200, { ok: true }); }
        return send(rsp, 405, { error: 'GET or PUT' });
      }
      const p = req.method === 'GET' ? staticPath(u) : null;
      if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return send(rsp, 404, 'not found', 'text/plain');
      rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(rsp);
    } catch (e) { send(rsp, 400, { error: String(e.message || e) }); }
  });
  return new Promise((resolve) => server.listen(port, host, () => resolve({ server, port: server.address().port, publish, setViewers, setChat, setPcmSink, pcm, clients, stateDir, log, close: () => { for (const c of clients) c.end(); server.close(); } })));
}

// ---- command line
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
  const b = await startBridge({ port: +(args.port || 8787), host: args.host || '127.0.0.1', ...(args['state-dir'] && args['state-dir'] !== true ? { stateDir: path.resolve(String(args['state-dir'])) } : {}) }); b.log(`listening on http://${args.host || '127.0.0.1'}:${b.port}  (host page: /live/host/host.html)`);
  if (args['pcm-to'] && args['pcm-to'] !== true) {                      // the sound goes to ffmpeg, which listens on this TCP port (the Windows stream: live/stream/supervisor-win.mjs)
    const [h, pt] = String(args['pcm-to']).split(':'); let sock = null, tries = 0;
    const open = () => { const s = net.connect({ host: h, port: +pt }); s.on('connect', () => { s.setNoDelay(true); sock = s; tries = 0; b.log(`sound: connected to the encoder at ${args['pcm-to']}`); }); s.on('error', () => {}); s.on('close', () => { if (sock === s) { sock = null; b.log('sound: the encoder closed the connection'); } setTimeout(open, Math.min(2000, 300 + 100 * tries++)); }); };
    open(); b.setPcmSink((buf) => { if (sock && sock.writable && sock.writableLength < 2e6) sock.write(buf); });
  }
  if (args.source === 'youtube') {
    const envFile = args['env-file'] && args['env-file'] !== true ? args['env-file'] : defaultEnvFile(), env = { ...loadEnvFile(envFile), ...process.env };
    const { YT_CLIENT_ID: clientId, YT_CLIENT_SECRET: clientSecret, YT_REFRESH_TOKEN: refreshToken } = env;
    if (!clientId || !clientSecret || !refreshToken) { console.error(`no YouTube sign-in found (looked in ${envFile} and the environment). Run: node live/bridge/youtube-auth.mjs --client-json <file>   (docs/LIVE-FRAMEWORK.md, "Going live")`); process.exit(1); }
    const getToken = makeTokenSource({ clientId, clientSecret, refreshToken }), ac = new AbortController(), log = (m) => b.log('youtube: ' + m), bigTier = +(args['big-tier'] || 5);
    const subsFile = path.join(b.stateDir, 'subs.json'), known = new Set(fs.existsSync(subsFile) ? (JSON.parse(fs.readFileSync(subsFile, 'utf8')) || []) : []);
    process.on('SIGINT', () => { ac.abort(); b.close(); process.exit(0); });
    const videoId = videoIdOf(args['video-id']), chatId = args['chat-id'] && args['chat-id'] !== true ? args['chat-id'] : null;
    if (args['video-id'] && !videoId) { console.error('--video-id: that is not a video id or a YouTube link'); process.exit(1); }
    log(chatId ? `reading chat ${chatId}` : videoId ? `looking for broadcast ${videoId}; chat opens when it goes on air` : 'looking for whichever broadcast is live; add --video-id <link> to name the rehearsal');
    pollViewers({ getToken, videoId, onViewers: b.setViewers, signal: ac.signal, log, everyMs: 1000 * +(args['poll-viewers'] || 30) });
    watchChat({ getToken, videoId, chatId, onEvent: b.publish, onStatus: b.setChat, signal: ac.signal, log, bigTier, gate: !args['no-gate'] });
    pollSubscribers({ getToken, known, onEvent: b.publish, onKnown: (ids) => { fs.writeFileSync(subsFile + '.tmp', JSON.stringify(ids)); fs.renameSync(subsFile + '.tmp', subsFile); }, signal: ac.signal, log, everyMs: 1000 * +(args['poll-subs'] || 60) });
  }
}
