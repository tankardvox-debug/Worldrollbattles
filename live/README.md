# live/ : the live-game framework
Full guide: `docs/LIVE-FRAMEWORK.md` (decisions, layout, how to add a format, the no-repeat rules).
- Self-test: `node live/test/run.mjs` (from the project root). It must print ALL PASSED.
- Back up after every change: `bash /mnt/user-data/outputs/countryball-backup/backup-project.sh /home/claude/outbreak`.
- Every screen as a PNG, a phone-size contact sheet and a text-size audit: `node live/tools/screens.mjs` (writes live/out/screens/).
- Content is merged with `mergeContent(format banter, shared.banter.json, ties.json)` (see `live/test/run.mjs` and `live/host/host.js` for how).
Status: engine, format 1, content, tests, stage, thank-yous, friendly banter, tug arrows, host, chat bridge, audio (`live/audio`), stream scripts (`live/stream`), test mode and corner chrome are built. NOT verified: YouTube code against real YouTube, stream scripts on real hardware, the sound by ear. Name blocklist filled (225 entries, see README-LIVE.md). Start with `README-LIVE.md` at the project root.
- Run it locally with a pretend crowd: `node live/bridge/server.mjs` then open `http://127.0.0.1:8787/live/host/host.html?events=sim`. With real chat: `--source youtube` (see "Going live" in the guide).
- Host tests: `node live/tools/rt-test.mjs --mode realtime --seconds 75` (frame times), `--mode full` (two whole runs fast-forwarded), `--mode bridge` (chat, donation, restart), `--mode tap` (v8: the page's own sound path), `--mode spec` (the 2-minute checklist, python-served, no bridge, then memory over three tournaments).
- The show's memory is in `live/state/` (ledger, history, subs, thanks, hall = Hall of Champions, clips = clip markers). It is in the backup script's scope: keep it.
- YouTube sign-in (once): `node live/bridge/youtube-auth.mjs --client-json <file>`; check it with `--check --video-id <link>`. Run live chat with `node live/bridge/server.mjs --source youtube --video-id <link> --poll-subs 20 --poll-viewers 30` (the last one feeds the viewer goals). Rehearsal plan: `docs/REHEARSAL-RUNBOOK.md`.

- v8 (7 Dec): the change request from the test stream is in `README-LIVE.md` section 11. Sync check (sound against picture): `node live/tools/sync-check.mjs`. Going live from a Windows PC: `live/windows/README-WINDOWS.md` (double-click scripts; never run on Windows yet).
