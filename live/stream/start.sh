#!/usr/bin/env bash
# Start the live stream. Usage:
#   live/stream/start.sh                               to YouTube, chat from YouTube is OFF (votes can still be tried with the pretend crowd: add --host-query "events=sim")
#   live/stream/start.sh youtube <broadcast link>      to YouTube, chat and subscriber callouts ON for that broadcast (the rehearsal link, then each new stream)
#   live/stream/start.sh test                          to a file (live/out/stream-test.flv) with the pretend crowd, to check the machine without going on air
cd "$(dirname "$0")/../.."
case "${1:-}" in
  youtube) exec node live/stream/supervisor.mjs --sink youtube --bridge-args "--source youtube --video-id ${2:?give the broadcast link or id}" ;;
  test)    mkdir -p live/out; exec node live/stream/supervisor.mjs --sink file:live/out/stream-test.flv --host-query "events=sim" ;;
  *)       exec node live/stream/supervisor.mjs --sink youtube "${@}" ;;
esac
