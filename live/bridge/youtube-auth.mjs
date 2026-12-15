// SIGN-IN HELPER for the YouTube chat bridge. Run it ONCE on the machine that will stream, signed in as the channel's Google account.
//
//   node live/bridge/youtube-auth.mjs --client-json ~/Downloads/client_secret_XXXX.json      sign in; saves the three sign-in values to ~/.config/wrb-live/youtube.env (mode 600, outside the project)
//   node live/bridge/youtube-auth.mjs --check [--video-id <id or link>]                      shows which channel the saved sign-in belongs to and (with a video id) the broadcast, its status and its chat
//
// Other ways to give it the client: --client-id ID --client-secret SECRET (the secret then shows in your shell history), or the environment variables YT_CLIENT_ID / YT_CLIENT_SECRET.
// How it signs in: it prints a Google link. Open it, pick the channel's account, approve "view your YouTube account" (read-only). Google then sends your browser to http://127.0.0.1:<port>/?code=...
//   - on the same machine that page is caught automatically;
//   - on a different machine (or a headless box) the browser shows "can't connect": copy the whole address from the address bar and paste it here.
// The code is exchanged with PKCE and a random state value (a pasted link with the wrong state is refused). Only the read-only scope is asked for.
// TESTED against a pretend Google (live/test/run.mjs). NOT yet run against the real Google sign-in.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SCOPE, makeTokenSource, checkAccess, videoIdOf, defaultEnvFile, loadEnvFile, writeEnvFile } from './youtube.mjs';

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const pkceChallenge = (verifier) => b64url(crypto.createHash('sha256').update(verifier).digest());
export const newVerifier = () => b64url(crypto.randomBytes(48));

export function makeAuthUrl({ clientId, redirectUri, state, challenge }) {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for (const [k, v] of Object.entries({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state, code_challenge: challenge, code_challenge_method: 'S256' })) u.searchParams.set(k, v);
  return u.toString();
}

// the address Google sent the browser to (or just its ?query part) -> the code. Throws a readable error for a refusal, a wrong state or a missing code.
export function parseRedirect(text, expectedState) {
  const t = String(text || '').trim(); let q;
  try { q = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : 'http://x/' + (t.startsWith('?') ? t : '?' + t)).searchParams; } catch { throw new Error('that does not look like the address from the browser'); }
  if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'you pressed Cancel / Deny on the Google page' : 'Google said: ' + q.get('error'));
  if (q.get('state') !== expectedState) throw new Error('the state value does not match this sign-in (an old link, or one from another attempt): start again');
  if (!q.get('code')) throw new Error('there is no code in that address: copy the whole address after approving');
  return q.get('code');
}

export async function exchangeCode({ clientId, clientSecret, code, verifier, redirectUri, fetchImpl = fetch }) {
  const r = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirectUri }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Google refused the code: ' + (j.error_description || j.error || r.status));
  if (!j.refresh_token) throw new Error('Google did not return a refresh token. Remove this app at https://myaccount.google.com/permissions and run the sign-in again.');
  return j;
}

// the client file downloaded from Google Cloud (Credentials > the OAuth client > Download JSON) holds {installed:{client_id, client_secret}}
export function readClientJson(file) { const j = JSON.parse(fs.readFileSync(file, 'utf8')), c = j.installed || j.web; if (!c || !c.client_id || !c.client_secret) throw new Error('that file has no client_id / client_secret (is it the OAuth client JSON, type Desktop app?)'); return { clientId: c.client_id, clientSecret: c.client_secret }; }

// The whole sign-in. Resolves with the env file path. `ask` is how a pasted address is read (null = automatic catch only). `onUrl(url)` shows the link.
export async function runAuth({ clientId, clientSecret, envFile = defaultEnvFile(), port = 0, fetchImpl = fetch, onUrl, ask = null, timeoutMs = 10 * 60000, log = () => {} }) {
  const verifier = newVerifier(), state = b64url(crypto.randomBytes(16)); let server, redirectUri;
  const got = new Promise((resolve, reject) => {
    server = http.createServer((req, rsp) => {
      const q = new URL(req.url, 'http://x'); if (!q.search) { rsp.writeHead(204); return rsp.end(); }
      try { const code = parseRedirect(q.search, state); rsp.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); rsp.end('<h2>Signed in.</h2><p>You can close this tab and go back to the terminal.</p>'); resolve(code); }
      catch (e) { rsp.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }); rsp.end(e.message); }
    });
    server.once('error', reject); server.listen(port, '127.0.0.1', () => { redirectUri = `http://127.0.0.1:${server.address().port}`; });
  });
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  try {
    const url = makeAuthUrl({ clientId, redirectUri, state, challenge: pkceChallenge(verifier) }); onUrl && onUrl(url);
    const pasted = ask ? (async () => { for (;;) { const line = await ask(); if (line == null) return new Promise(() => {}); if (!String(line).trim()) continue; try { return parseRedirect(line, state); } catch (e) { log('  ' + e.message); } } })() : new Promise(() => {});
    const timer = new Promise((_, rej) => setTimeout(() => rej(new Error('timed out waiting for the sign-in (10 minutes)')), timeoutMs).unref());
    const code = await Promise.race([got, pasted, timer]);
    const tok = await exchangeCode({ clientId, clientSecret, code, verifier, redirectUri, fetchImpl });
    writeEnvFile(envFile, { YT_CLIENT_ID: clientId, YT_CLIENT_SECRET: clientSecret, YT_REFRESH_TOKEN: tok.refresh_token });
    return envFile;
  } finally { server.close(); }
}

// ---- command line
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? a.concat([[x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]]) : a), []));
  const envFile = args['env-file'] && args['env-file'] !== true ? args['env-file'] : defaultEnvFile(), saved = loadEnvFile(envFile), env = { ...saved, ...process.env };
  const die = (m) => { console.error(m); process.exit(1); };
  if (args.check) {
    const { YT_CLIENT_ID: clientId, YT_CLIENT_SECRET: clientSecret, YT_REFRESH_TOKEN: refreshToken } = env; if (!clientId || !clientSecret || !refreshToken) die(`no saved sign-in in ${envFile}: run the sign-in first (see the top of this file)`);
    try {
      const r = await checkAccess({ getToken: makeTokenSource({ clientId, clientSecret, refreshToken }), videoId: videoIdOf(args['video-id']) });
      console.log(r.channel ? `signed in to the channel: ${r.channel.title} (${r.channel.id})` : 'signed in, but this Google account has no YouTube channel');
      if (args['video-id']) console.log(r.broadcast ? `broadcast: "${r.broadcast.title}"   status: ${r.broadcast.status}   live chat: ${r.broadcast.chatId ? 'yes' : 'NO (is live chat switched on?)'}   (the chat opens when the status is live)` : 'that broadcast was not found on this channel: check the link, and that you signed in with the channel\'s own account');
      else console.log('(add --video-id <id or link> to check the rehearsal broadcast)');
    } catch (e) { die('check failed: ' + e.message); }
  } else {
    let clientId = args['client-id'] || env.YT_CLIENT_ID, clientSecret = args['client-secret'] || env.YT_CLIENT_SECRET;
    if (args['client-json'] && args['client-json'] !== true) { try { ({ clientId, clientSecret } = readClientJson(args['client-json'])); } catch (e) { die(e.message); } }
    if (!clientId || !clientSecret || clientId === true || clientSecret === true) die('give the client with --client-json <file>, or --client-id and --client-secret (or YT_CLIENT_ID / YT_CLIENT_SECRET)');
    const rl = process.stdin.isTTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null, ask = rl ? () => new Promise((res) => { rl.question('', res); rl.once('close', () => res(null)); }) : null;
    try {
      const file = await runAuth({ clientId, clientSecret, envFile, ask, log: console.log, onUrl: (u) => console.log(`\n1. Open this link, signed in as the CHANNEL's Google account, and approve (read-only):\n\n${u}\n\n2. If your browser is on this machine you are done when the page says "Signed in".\n   If it says "can't connect" (another machine), copy the whole address from the address bar and paste it here, then press Enter:\n`) });
      console.log(`\nSigned in. Saved to ${file} (owner-only). Nothing secret was printed.\nNext: node live/bridge/youtube-auth.mjs --check --video-id <rehearsal link>`);
    } catch (e) { die('\nsign-in failed: ' + e.message); }
    rl && rl.close(); process.exit(0);
  }
}
