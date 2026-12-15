#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 22.04 / 24.04 (or Debian 12) machine for the live stream. Run as a normal user with sudo.  Not tested on a real streaming machine yet.
set -euo pipefail
echo "== packages"
sudo apt-get update
sudo apt-get install -y xvfb x11-utils pulseaudio pulseaudio-utils ffmpeg fonts-dejavu-core fonts-noto-color-emoji curl ca-certificates
echo "== Node 18+ (the project needs it)"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  echo "Node is missing or older than 18. Install Node 20 LTS (https://nodejs.org or: curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs)"; fi
echo "== Google Chrome (not the snap 'chromium': it misbehaves on a virtual screen)"
if ! command -v google-chrome-stable >/dev/null && ! command -v google-chrome >/dev/null; then
  tmp=$(mktemp -d); curl -fsSL -o "$tmp/chrome.deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && sudo apt-get install -y "$tmp/chrome.deb"; rm -rf "$tmp"; fi
echo "== the stream key file (the key itself comes from YouTube Studio > Go live > Stream; it is NEVER put in the project folder)"
mkdir -p "$HOME/.config/wrb-live"; chmod 700 "$HOME/.config/wrb-live"
if [ ! -f "$HOME/.config/wrb-live/stream.env" ]; then printf '# YT_STREAM_KEY=xxxx-xxxx-xxxx-xxxx-xxxx\n' > "$HOME/.config/wrb-live/stream.env"; fi; chmod 600 "$HOME/.config/wrb-live/stream.env"
echo "Now edit $HOME/.config/wrb-live/stream.env and put your stream key in it, then run:  node live/stream/supervisor.mjs --doctor"
