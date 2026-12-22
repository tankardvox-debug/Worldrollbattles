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
export function chromeArgs({ url, profile, W = 1920, H = 1080, x = 0, y = 0 }) {
  return [`--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-infobars', '--noerrdialogs', '--disable-session-crashed-bubble', '--hide-scrollbars', '--kiosk', `--app=${url}`, `--window-size=${W},${H}`, `--window-position=${Math.round(x)},${Math.round(y)}`,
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

// ---- v12: WHICH PART OF THE SCREEN IS THE STREAM (pure, so it is tested on any machine)
// layout 'wide'     the 16:9 show, 1920x1080 (W x H): ONE region of the desktop (the main monitor's top-left corner), not every monitor joined (the dual-monitor letterbox found on the 22 Dec PC test).
// layout 'vertical' the 9:16 phone view (live/stage: LS.drawVertical). Chrome is full screen (--kiosk) and the page draws its canvas in the TOP-LEFT corner, as big as the monitor's height allows
//                   (608x1080 on a 1080p monitor; the full 1080x1920 only if the monitor is 1920 or more high). That region is captured and scaled up to the stream size
//                   (default 720x1280 when the region is smaller than 1920 high, else 1080x1920). The picture is as sharp as the region: on a 1080p monitor a vertical stream is a 608x1080 picture scaled up.
// layout 'dual'     both at once: the 16:9 page on the main monitor (it also sends its picture state to a second page, BroadcastChannel) and the 9:16 page full screen on the monitor NEXT to it
//                   (to the right: window position = main monitor width); one ffmpeg sends both. Needs two monitors; never run on Windows by the author.
// monitor = { w, h } of the monitor that carries the show (default: W x H). offsetX/offsetY = that monitor's top-left corner on the Windows desktop (0,0 for the main monitor).
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
export function layoutPlan({ layout = 'wide', W = 1920, H = 1080, monitor = null, offsetX = 0, offsetY = 0, vRes = null, vOffsetX = null, vOffsetY = null } = {}) {
  const L = String(layout || 'wide').toLowerCase().replace('16x9', 'wide').replace('9x16', 'vertical');
  if (!['wide', 'vertical', 'dual'].includes(L)) throw new Error(`unknown layout ${layout} (wide, vertical or dual)`);
  const mon = { w: monitor && monitor.w > 0 ? monitor.w : W, h: monitor && monitor.h > 0 ? monitor.h : H };
  const wide = { W, H, grabW: mon.w, grabH: mon.h, offsetX, offsetY, query: L === 'dual' ? ['mirror=1'] : [] };
  const ch = Math.min(1920, mon.h), res = ch / 1920, cw = even(1080 * res);
  let out = vRes ? String(vRes).split('x').map(Number) : null; if (out && !(out[0] > 0 && out[1] > 0)) throw new Error(`bad vertical size ${vRes} (like 720x1280)`);
  if (!out) out = ch >= 1920 ? [1080, 1920] : [720, 1280];
  const vx = L === 'dual' ? (vOffsetX != null ? vOffsetX : offsetX + mon.w) : offsetX, vy = L === 'dual' ? (vOffsetY != null ? vOffsetY : offsetY) : offsetY;
  const vertical = { W: out[0], H: out[1], grabW: cw, grabH: ch, offsetX: vx, offsetY: vy, res: +res.toFixed(5), query: ['layout=vertical', `res=${(+res.toFixed(5))}`, ...(L === 'dual' ? ['follow=1'] : [])] };
  return { layout: L, wide: L === 'vertical' ? null : wide, vertical: L === 'wide' ? null : vertical };
}

// ---- v12: THE WINDOWS TASKBAR OVER THE KIOSK WINDOW
// On Windows 11 the taskbar comes back on top of a full-screen Chrome window as soon as another program (YouTube Studio on the second monitor) takes focus, and it sits over the bottom of the picture.
// --hide-taskbar switches the taskbar to "automatically hide" while the stream runs and puts it back the way it was when the stream stops (the Windows call SHAppBarMessage, ABM_SETSTATE; no restart of Explorer).
// This builds the PowerShell text; the supervisor runs it. NEVER RUN ON WINDOWS BY THE AUTHOR: if the taskbar stays visible, set "Automatically hide the taskbar" by hand (Settings > Personalisation > Taskbar > Taskbar behaviours).
export const ABS_AUTOHIDE = 1;
export function taskbarScript(action, state = 0) {   // action 'get' prints the current state number; 'set' applies `state` (1 = auto-hide, 2 = always on top, 3 = both)
  const code = `using System; using System.Runtime.InteropServices;
public class WrbTb {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct ABD { public int cb; public IntPtr hw; public uint cm; public uint edge; public RECT rc; public IntPtr lp; }
  [DllImport("shell32.dll")] static extern UIntPtr SHAppBarMessage(uint m, ref ABD d);
  [DllImport("user32.dll")] static extern IntPtr FindWindow(string c, string t);
  static ABD D() { var d = new ABD(); d.cb = Marshal.SizeOf(d); d.hw = FindWindow("Shell_TrayWnd", null); return d; }
  public static int Get() { var d = D(); return (int)(uint)SHAppBarMessage(4, ref d); }
  public static void Set(int s) { var d = D(); d.lp = (IntPtr)s; SHAppBarMessage(10, ref d); }
}`;
  const tail = action === 'get' ? '[Console]::Out.WriteLine([WrbTb]::Get())' : `[WrbTb]::Set(${state | 0})`;
  return `Add-Type -TypeDefinition @'\n${code}\n'@; ${tail}`;
}
export const taskbarCommand = (script) => ['powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script]];
