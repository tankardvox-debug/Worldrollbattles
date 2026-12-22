# Going live from a Windows 10/11 PC

**Status, said plainly:** this was written and tested on Linux. The parts that do not touch Windows itself (the sound path, the ffmpeg command line, the watchdogs, the file locations, the sync check) were run for real, end to end, with a Linux screen grab standing in for Windows. **The Windows screen grab (gdigrab), the Chrome launch and the process clean-up were never run by the author on Windows.** The first PC test (22 Dec) found three real problems and v12 fixes them: ffmpeg 9.1 refused `-thread_queue_size` (exit code -22, now removed), `-i desktop` grabbed every monitor joined (now ONE region is grabbed), and the taskbar could sit over the picture (now an option). The v12 fixes themselves were checked on Linux only (the command lines, a real two-output ffmpeg run on test pictures); the first run of the new layouts on your PC is their first real test. Do the rehearsal steps below before a real stream.

Why Windows: the cloud machine freezes for 50 to 100 seconds now and then, and a frozen machine kills the stream. A PC that is on and awake does not.

## What you need (once)

Open **Command Prompt** and run these three lines (each one installs a program; say yes if Windows asks):

```
winget install OpenJS.NodeJS.LTS
winget install Google.Chrome
winget install Gyan.FFmpeg
```

**After any `winget install`, restart File Explorer before you double-click a `.bat` file** (Ctrl+Shift+Esc > Processes > *Windows Explorer* > right-click > **Restart**; or sign out of Windows and back in). A double-clicked file gets the program list (PATH) Explorer had when it started, so a program you installed a minute ago is "not found" until Explorer restarts. This is what made `CHECK-THIS-PC.bat` say ffmpeg was missing on the first test.

Close the Command Prompt and open the project folder. Then double-click, in this order:

1. `live\windows\CHECK-THIS-PC.bat` — lists what is missing and how to fix it. Run it again until it says **all good**.
2. `live\windows\SET-STREAM-KEY.bat` — paste your YouTube stream key (YouTube Studio > Go live > Stream > Stream key). It is saved in `%APPDATA%\wrb-live\stream.env`, **outside the project**, so it never goes into a zip, a backup, or anything you give Grok.
3. `live\windows\SET-VIDEO-ID.bat` (v9) — paste the link of your YouTube broadcast. It is saved as `WRB_VIDEO_ID` next to the stream key; `START-STREAM.bat` reads the chat of that broadcast. YouTube gives every broadcast its own link, so run it again for a new one. If you skip it, `START-STREAM.bat` asks once. If YouTube reports that the broadcast of the saved id is over, the supervisor prints `CHAT WARNING` (at most once every 10 minutes): run `SET-VIDEO-ID.bat` with the new link and start again.
4. (For the chat) sign in to YouTube once: `node live\bridge\youtube-auth.mjs --client-json <your client_secret file>`. It saves the sign-in next to the stream key, also outside the project (details in `docs/LIVE-FRAMEWORK.md`, "Going live").

## Rehearse before the real thing

1. **Record to a file:** double-click `START-REHEARSAL-TO-FILE.bat`, let it run for two or three minutes, press Ctrl+C. Open `Videos\wrb-rehearsal.flv`. Is the picture sharp and 16:9? Is there sound?
2. **Sync check:** double-click `SYNC-CHECK.bat` (about a minute). It makes the screen flash white while a beep plays, records it, and measures the gap between flash and beep. If it says PASS you are done. If not, it prints a delay to try, for example `SYNC-CHECK.bat --audio-delay 0.2`; run it again with that, and repeat until it passes (usually two runs). Then put the number that passed in `%APPDATA%\wrb-live\stream.env` as `WRB_AUDIO_DELAY=0.2` (or `WRB_VIDEO_DELAY=...`) so every stream uses it.
3. **Private stream:** in YouTube Studio make an **unlisted** broadcast, double-click `START-STREAM.bat`, and watch it from your phone for ten minutes.

## Going live

Double-click `START-STREAM.bat`. It starts the bridge (YouTube chat in, the page's sound out), opens the show full screen in Chrome on your **main monitor**, and sends it to YouTube over RTMPS. Close the window, or press Ctrl+C, to stop.

While it runs the main monitor *is* the stream, so do not use that screen for anything else (a second monitor is fine). You hear the show on your speakers too; add `--mute-local` to the start command to silence them.

Options (all optional): `--encoder nvenc|qsv|amf` (use the graphics card instead of the CPU; much lighter on a weak PC), `--kbps 6800`, `--audio-delay 0.2`, `--video-delay 0.2`, `--bridge-args "--source youtube --video-id <your broadcast link>"` (to read chat), `--host-query "crowd=3"` (pretend crowd for rehearsals), `--chrome <path>`, `--ffmpeg <path>`, `--no-dpi-fix`, `--no-chat`, `--video-id <link or id>`, `--capture ddagrab` (v9: reads the screen through the graphics card, lighter on the CPU than gdigrab; needs ffmpeg 6 or newer, `CHECK-THIS-PC.bat` says whether yours has it; never run on Windows by the author, so try it in the rehearsal first and go back to the default if the picture is wrong), `--state-dir <folder>`, and (v12) `--layout wide|vertical|dual`, `--sink-vertical`, `--monitor-size`, `--offset-x`, `--offset-y`, `--v-res`, `--v-offset-x`, `--v-kbps`, `--hide-taskbar`, `--legacy-queue` (put `-thread_queue_size` back for a very old ffmpeg; never needed for ffmpeg 6 or newer), `--restore-taskbar`.

Chat (v9): it is on by default. `START-STREAM.bat` reads `WRB_VIDEO_ID` from `%APPDATA%\wrb-live\stream.env` and starts the bridge with `--source youtube --video-id <id> --poll-subs 20 --poll-viewers 30`. No broadcast set: it asks once and saves the answer, or (with nobody to ask) says so and stops. `--no-chat` goes live with no chat on purpose; `--video-id <link>` overrides the saved one; `--bridge-args` typed by hand beats everything. A recording to a file has no chat unless you add `--video-id`. If YouTube refuses the chat for a reason other than quota, the bridge looks the broadcast up again and reconnects by itself; the screen shows an amber **CHAT RECONNECTING** note until the chat is back.

## Two screens, phone layout, two streams (v12)

`START-STREAM.bat` is the 16:9 show and works exactly as before. Two new launchers add the 9:16 phone view (1080 x 1920 layout, sent as 720 x 1280; the page is `host.html?layout=vertical`):

| Double-click | What it sends |
|---|---|
| `START-STREAM.bat` | 16:9 only, on your stream key (unchanged) |
| `START-STREAM-VERTICAL.bat` | 9:16 only, on your normal stream key. The phone view sits in the top-left corner of the main monitor |
| `START-STREAM-DUAL.bat` | BOTH at once: 16:9 on the main monitor, 9:16 on the monitor to its right. The second one needs its own stream key: run `SET-VERTICAL-KEY.bat` once (saved as `YT_STREAM_KEY_VERTICAL` in `%APPDATA%\wrb-live\stream.env`, outside the project, masked in every log) |

How dual works: ONE engine runs in the 16:9 page and posts what it draws to the bridge; a second Chrome (its own private profile, muted, in the top-left corner of the second monitor) draws the 9:16 view from that, so the two streams show the same show, the same call-outs and the same King of the Stream. ONE ffmpeg grabs the two screen regions, takes the show's sound once, and writes both outputs. The sound is the show's own, not a sound card. The same key or address twice is refused before anything starts. YouTube allows one stream per key, so the second stream needs a second broadcast or a second key (YouTube Studio > Go live > Stream). Chat is read from ONE broadcast (`SET-VIDEO-ID.bat`).

**Which part of the desktop is grabbed (item 5 of the brief).** `-i desktop` on its own is every monitor joined, so the picture was a wide strip. v12 grabs ONE region with `-offset_x -offset_y -video_size`. The default is 1920x1080 at 0,0 (a 1080p main monitor). For anything else:

| Option (or the same name in `stream.env`) | Meaning |
|---|---|
| `--monitor-size 2560x1440` (`WRB_MONITOR_SIZE`) | size of the monitor that carries the show (it is scaled to 1920x1080 for YouTube) |
| `--offset-x 1920 --offset-y 0` (`WRB_OFFSET_X`, `WRB_OFFSET_Y`) | the top-left corner of that monitor on the Windows desktop. The main monitor is 0,0; a monitor to its left has a NEGATIVE x |
| `--v-offset-x 1920` (`WRB_V_OFFSET_X`) | the left edge of the monitor that carries the phone view (dual). Default: the main monitor's width |
| `--v-res 720x1280`, `--v-kbps 4500` | what is sent for the phone stream |
| `--layout wide\|vertical\|dual` (`WRB_LAYOUT`) | what START-STREAM.bat starts when you do not use the other launchers |

Settings > System > Display shows each monitor's number and size; **Identify** prints the number on each screen. Display scaling must be **100%** on both (the launcher also marks ffmpeg DPI-aware). Not sure the right part is grabbed? Run `START-STREAM-DUAL.bat --sink file:%USERPROFILE%\Videos\wrb-wide.flv --sink-vertical file:%USERPROFILE%\Videos\wrb-phone.flv` for a minute and open both files (no stream key is used for files).

## The Windows taskbar over the picture (item 6)

Chrome runs full screen (kiosk), but on Windows 11 the taskbar comes back over the bottom of the screen when you click on another monitor, and the grab sees it. Three ways, best first:

1. `--hide-taskbar` (the VERTICAL and DUAL launchers already pass it; for `START-STREAM.bat` add it to the line, or put `WRB_HIDE_TASKBAR=1` in `stream.env`). The taskbar is set to "automatically hide" while the stream runs and put back to its old setting when the stream stops. The old setting is saved to a file first, so even a crash cannot hide it for good: `RESTORE-TASKBAR.bat` puts it back.
2. By hand: Settings > Personalisation > Taskbar > Taskbar behaviours > **Automatically hide the taskbar**. Remember to switch it back after streaming.
3. **Window capture instead of screen capture** (OBS, see the end of this file): the Browser source or a Window Capture of the Chrome window never contains the taskbar at all.

**Reminder, whichever way you stream:** keep the mouse off the screen being grabbed and do not click on the show monitors while live. A click on the show's Chrome is harmless, but touching the taskbar edge on a bottom-hidden taskbar pops it up.

## YouTube Auto-stop (item 7)

If the stream drops for a moment (a Wi-Fi blip, a restart of ffmpeg) and the broadcast has **Auto-stop** on, YouTube ends that broadcast **for good**: a new stream to the same key shows "no data" or is refused, and the chat of the ended broadcast is closed. For testing:

- Turn **Auto-start and Auto-stop OFF** (YouTube Studio > the broadcast > Edit > Customisation / Stream settings), or
- when a broadcast has ended, **make a new one** and run `SET-VIDEO-ID.bat` with its link, then start again. The supervisor warns with `CHAT WARNING` (at most once every 10 minutes) when the saved broadcast is over.

## Growing the stream: the hook and the title

The 9:16 layout puts one instruction over everything: **TYPE YOUR COUNTRY TO PLAY**, with the countdown and the crown holder under it and the live Top 5 and the King of the Stream below the arena. The live show now runs the `mini` loop by default: 16 countries, about 19 minutes a bracket and about 9.6 minutes for the Round of 16 (measured with a quiet chat and no pauses; a busy chat and the viewer-thank-yous stretch it a little). `?preset=classic` (add `--host-query "preset=classic"`) brings back the old 32-country show of about 48 minutes. Recommended YouTube title: **Your Country vs The World 🔴 Type Your Country**.

## What it changes on your PC

- It marks `ffmpeg.exe` as "DPI-aware" for your user (one line in `HKCU\...\AppCompatFlags\Layers`) so Windows display scaling does not make the capture blurry or cropped. Undo with: `reg delete "HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers" /v "<path to ffmpeg.exe>" /f`. `--no-dpi-fix` skips it (then set Windows scaling to 100%: Settings > System > Display).
- It starts Chrome with its own private profile folder (`%TEMP%\wrb-chrome-profile`). Your own Chrome windows and sign-ins are not touched.
- Logs and `status.json` are in `%LOCALAPPDATA%\wrb-live\logs`.

## If something is wrong

| What you see | Try |
|---|---|
| Black or cropped picture | Set Windows display scaling to 100%; use the main monitor; do not let the screen turn off or lock (Settings > Power: "Never" for screen and sleep while streaming). |
| No sound on the stream | `SYNC-CHECK.bat` says "found 0 beeps": the page's sound is not reaching ffmpeg. Look at `status.json` ("sound": chunks should grow every second). Chrome must be allowed to autoplay: the launcher already passes the flag. |
| "PACE WARNING ... too busy" | Add `--encoder nvenc` (NVIDIA), `qsv` (Intel) or `amf` (AMD), lower `--kbps 4500`, close other programs. |
| YouTube says "no data" | Check the stream key (`SET-STREAM-KEY.bat`), and that the broadcast is waiting for the stream. |
| Sound a little early or late | `SYNC-CHECK.bat`, as above. |
| ffmpeg stops at once with `exit code -22` | An old copy of the scripts passes `-thread_queue_size` to gdigrab; ffmpeg 9.1 refuses it. v12 removes it. Make sure you run the v12 folder. |
| The picture is a wide strip of two monitors, or the wrong monitor | Set `--monitor-size` and `--offset-x/--offset-y` (table above). |
| `CHECK-THIS-PC.bat` says Node, Chrome or ffmpeg is missing right after a winget install | Restart File Explorer (or sign out and in), then run it again. |
| "no data" on YouTube after the stream dropped once | Auto-stop ended the broadcast. Make a new one and run `SET-VIDEO-ID.bat`; turn Auto-stop off while testing. |
| The taskbar is hidden and stays hidden | `RESTORE-TASKBAR.bat`. |
| The 9:16 picture is blank or says STARTING | The phone window is waiting for the show window. Wait ten seconds; the supervisor restarts it by itself if it stays blank. |

## The OBS alternative (if the one-click script gives trouble)

OBS Studio can show the page itself, so there is no screen grab to go wrong:

1. Start the bridge only: `node live\bridge\server.mjs --source youtube --video-id <link>` (leave the window open).
2. In OBS: **Sources > + > Browser**. URL `http://127.0.0.1:8787/live/host/host.html?nofreeze=1`, width **1920**, height **1080**, FPS **30**, tick **Control audio via OBS** (the page plays its own sound; OBS picks it up).
3. OBS **Settings > Stream**: service YouTube (RTMPS), your stream key. **Settings > Output**: video bitrate 6800 Kbps, keyframe interval 2 s. **Settings > Video**: 1920x1080, 30 fps.
4. Start Streaming.

OBS does the encoding and the sync; you lose the pace guard and the automatic restarts that `START-STREAM.bat` provides.

For the phone view in OBS use a second Browser source: URL `http://127.0.0.1:8787/live/host/host.html?nofreeze=1&layout=vertical&res=1` at **1080 x 1920** (it runs its own show; for the SAME show as the 16:9 source use the follower: `host.html?layout=vertical&follow=1&res=1` with the 16:9 page opened as `host.html?mirror=1&nofreeze=1`, and mute the follower, which makes no sound). Because OBS draws the page itself there is no screen, no taskbar and no monitor offset to get wrong.
