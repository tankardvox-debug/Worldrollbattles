#!/usr/bin/env bash
# bash scripts/viddomain.sh in.png out.png  — pass a rendered frame through the SAME ffmpeg colour path as the film encoder, then decode it the way
# the reference frames were extracted, so pixel comparisons against the reference MP4s are made in the video domain.
set -e
T=$(mktemp -d)
ffmpeg -v error -y -loop 1 -framerate 30 -i "$1" -frames:v 1 -vf 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p' -c:v libx264 -preset slow -tune animation -crf 10 -r 30 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$T/t.mp4"
ffmpeg -v error -y -i "$T/t.mp4" -frames:v 1 "$2"
rm -rf "$T"
