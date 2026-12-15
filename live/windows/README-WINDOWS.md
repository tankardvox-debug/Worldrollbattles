# Going live from a Windows 10/11 PC

**Status, said plainly:** this was written and tested on Linux. The parts that do not touch Windows itself (the sound path, the ffmpeg command line, the watchdogs, the file locations, the sync check) were run for real, end to end, with a Linux screen grab standing in for Windows. **The Windows screen grab (gdigrab), the Chrome launch and the process clean-up have never run on a Windows PC.** Expect to fix one or two small things on the first run. Do the three rehearsal steps below before a real stream.

Why Windows: the cloud machine freezes for 50 to 100 seconds now and then, and a frozen machine kills the stream. A PC that is on and awake does not.

## What you need (once)

Open **Command Prompt** and run these three lines (each one installs a program; say yes if Windows asks):

```
winget install OpenJS.NodeJS.LTS
winget install Google.Chrome
winget install Gyan.FFmpeg
```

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

Options (all optional): `--encoder nvenc|qsv|amf` (use the graphics card instead of the CPU; much lighter on a weak PC), `--kbps 6800`, `--audio-delay 0.2`, `--video-delay 0.2`, `--bridge-args "--source youtube --video-id <your broadcast link>"` (to read chat), `--host-query "crowd=3"` (pretend crowd for rehearsals), `--chrome <path>`, `--ffmpeg <path>`, `--no-dpi-fix`, `--no-chat`, `--video-id <link or id>`, `--capture ddagrab` (v9: reads the screen through the graphics card, lighter on the CPU than gdigrab; needs ffmpeg 6 or newer, `CHECK-THIS-PC.bat` says whether yours has it; never run on Windows by the author, so try it in the rehearsal first and go back to the default if the picture is wrong), `--state-dir <folder>`.

Chat (v9): it is on by default. `START-STREAM.bat` reads `WRB_VIDEO_ID` from `%APPDATA%\wrb-live\stream.env` and starts the bridge with `--source youtube --video-id <id> --poll-subs 20 --poll-viewers 30`. No broadcast set: it asks once and saves the answer, or (with nobody to ask) says so and stops. `--no-chat` goes live with no chat on purpose; `--video-id <link>` overrides the saved one; `--bridge-args` typed by hand beats everything. A recording to a file has no chat unless you add `--video-id`. If YouTube refuses the chat for a reason other than quota, the bridge looks the broadcast up again and reconnects by itself; the screen shows an amber **CHAT RECONNECTING** note until the chat is back.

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

## The OBS alternative (if the one-click script gives trouble)

OBS Studio can show the page itself, so there is no screen grab to go wrong:

1. Start the bridge only: `node live\bridge\server.mjs --source youtube --video-id <link>` (leave the window open).
2. In OBS: **Sources > + > Browser**. URL `http://127.0.0.1:8787/live/host/host.html?nofreeze=1`, width **1920**, height **1080**, FPS **30**, tick **Control audio via OBS** (the page plays its own sound; OBS picks it up).
3. OBS **Settings > Stream**: service YouTube (RTMPS), your stream key. **Settings > Output**: video bitrate 6800 Kbps, keyframe interval 2 s. **Settings > Video**: 1920x1080, 30 fps.
4. Start Streaming.

OBS does the encoding and the sync; you lose the pace guard and the automatic restarts that `START-STREAM.bat` provides.
