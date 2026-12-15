// WINDOWS HELPERS (pure functions, so they are tested on any machine): where the secrets live, where Chrome and ffmpeg usually are, and the Chrome command line.
// The stream key and the YouTube sign-in live in %APPDATA%\wrb-live\ (stream.env, youtube.env), OUTSIDE the project, so they never end up in a zip or a backup. Same two file names as on Linux (~/.config/wrb-live/).
import path from 'node:path';
import os from 'node:os';

export function secretsDir({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  if (env.WRB_CONFIG_DIR) return env.WRB_CONFIG_DIR;
  if (platform === 'win32') return path.win32.join(env.APPDATA || path.win32.join(home, 'AppData', 'Roaming'), 'wrb-live');
  return path.join(home, '.config', 'wrb-live');
}
export function chromeCandidates(env = process.env) {
  const pf = env.ProgramFiles || 'C:\\Program Files', pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', la = env.LOCALAPPDATA || '';
  const w = path.win32.join; return [w(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), w(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'), ...(la ? [w(la, 'Google', 'Chrome', 'Application', 'chrome.exe')] : []), w(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), w(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe')];
}
export function ffmpegCandidates(env = process.env) { const w = path.win32.join; return [env.WRB_FFMPEG, w(env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin', 'ffmpeg.exe'), w(env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'), 'C:\\ffmpeg\\bin\\ffmpeg.exe', w(env.USERPROFILE || '', 'ffmpeg', 'bin', 'ffmpeg.exe')].filter(Boolean); }

// Chrome full screen on the main monitor showing the host page. device-scale-factor 1 so one page pixel is one screen pixel whatever the Windows scaling says; its own profile folder so the user's own Chrome is never touched.
export function chromeArgs({ url, profile, W = 1920, H = 1080 }) {
  return [`--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-infobars', '--noerrdialogs', '--disable-session-crashed-bubble', '--hide-scrollbars', '--kiosk', `--app=${url}`, `--window-size=${W},${H}`, '--window-position=0,0',
    '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion,Translate'];
}

// THE CHAT. What the bridge is told so that a plain double-click of START-STREAM.bat reads the YouTube chat. Pure, so it is tested on any machine.
//   bridgeArgs given            -> used exactly as typed (you know best)
//   --no-chat or --no-bridge    -> no chat, on purpose
//   WRB_VIDEO_ID (stream.env, the environment) or --video-id <link or id>  ->  --source youtube --video-id <id> --poll-subs 20 --poll-viewers 30
//   nothing set                 -> mode 'missing' (the caller asks once and saves it, or says so clearly and stops)
//   something set that is not a video id or a YouTube link -> mode 'bad'
export const CHAT_POLL = ['--poll-subs', '20', '--poll-viewers', '30'];
export function chatPlan({ bridgeArgs = [], videoId = '', noChat = false, noBridge = false, parseId }) {
  if (noBridge || noChat) return { mode: 'none', args: [], why: noBridge ? 'no bridge' : '--no-chat' };
  if (bridgeArgs.length) return { mode: 'custom', args: bridgeArgs };
  const raw = String(videoId || '').trim(); if (!raw) return { mode: 'missing', args: [] };
  const id = parseId(raw); if (!id) return { mode: 'bad', args: [], value: raw };
  return { mode: 'youtube', args: ['--source', 'youtube', '--video-id', id, ...CHAT_POLL], videoId: id };
}
// the message when no broadcast is set (the same words in the console and in the docs)
export const NO_VIDEO_ID_MESSAGE = (keyFile) => [
  'NO YOUTUBE BROADCAST IS SET, so chat votes would not reach the show.',
  '  Double-click SET-VIDEO-ID.bat and paste the link of your YouTube broadcast (YouTube Studio > Go live > Share, or the address of the live page).',
  `  Or add a line like  WRB_VIDEO_ID=https://www.youtube.com/watch?v=XXXXXXXXXXX  to ${keyFile}`,
  '  To go live WITHOUT chat on purpose, start with --no-chat.',
];

