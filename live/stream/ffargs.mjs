// THE ENCODER COMMAND LINE: one place that says exactly how ffmpeg records the virtual screen and the audio.
// The supervisor (live/stream/supervisor.mjs) and the pace test (live/tools/pace-test.mjs) both use it, so the test measures what really runs.
//
// WHY IT IS BUILT THIS WAY (the encoder must run at 1.0x real time, 30 frames every second):
//   - The SCREEN is stamped with the WALL CLOCK at the moment ffmpeg reads it (-use_wallclock_as_timestamps 1), so the video can never claim more time than has really
//     passed and the encoder cannot run ahead of real time. PulseAudio keeps its OWN timestamps: stamping it too made aresample pad about 0.65 s of silence every 0.8 s
//     (found in the 6 Dec private test: YouTube showed an audio bitrate of 0). The audio is then re-timed against the video clock by aresample (below).
//   - The screen is grabbed at exactly the stream rate (-framerate 30) and the output is a fixed 30 fps (-fps_mode cfr -r 30): late frames are repeated
//     and early ones dropped, so the output always has one frame per 1/30 s of wall time.
//   - The audio is re-timed onto that same wall clock (aresample async=1000: it stretches or squeezes by up to 1000 samples a second, about 2%, and
//     only cuts or pads for a gap bigger than 0.1 s). A sound card running a little fast or slow is absorbed, not turned into drift.
//   - The silent fallback (--audio silence) is read at real-time speed (-re) so it can never be produced faster than the clock.
//   - The video queue is small on purpose: one 1920x1080 frame is 8 MB, so a 1024-frame queue could swallow 8 GB if the encoder ever fell behind.
//   - v8, A/V SYNC (--audio-delay): ffmpeg gives every input its OWN zero, so the few tenths of a second between opening the screen grab and opening PulseAudio are thrown away: the sound plays
//     that much EARLY and the audio ends that much before the video (0.62 s in the 7 Dec pace test). The gap is the same on every start of one machine, so the pace test measures it and prints the
//     --audio-delay to use (videoDelay, from --video-delay, is the same correction the other way round: the picture later, when the sound is the late one); audioDelay (seconds) shifts the sound later (an adelay filter in front of aresample, which would cancel a plain -itsoffset). It is 0 unless you set it.
export function ffmpegArgs({ display, W, H, fps = 30, kbps = 6800, pulse = true, sinkName = 'wrb_sink', fmt = 'flv', url, seconds = 0, audioInput = null, audioDelay = 0, videoDelay = 0 }) {
  const audioIn = audioInput || (pulse
    ? ['-thread_queue_size', '1024', '-f', 'pulse', '-ar', '44100', '-ac', '2', '-i', `${sinkName}.monitor`]
    : ['-re', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo']);
  const vdelay = +videoDelay > 0 ? `setpts=PTS+${(+videoDelay).toFixed(3)}/TB,` : '', delayMs = Math.round(Math.max(0, +audioDelay || 0) * 1000), afilter = (delayMs ? `adelay=delays=${delayMs}:all=1,` : '') + 'aresample=async=1000:first_pts=0';
  return ['-nostdin', '-hide_banner', '-loglevel', 'warning', '-progress', 'pipe:1', '-stats_period', '1',
    '-thread_queue_size', '64', '-use_wallclock_as_timestamps', '1', '-f', 'x11grab', '-framerate', String(fps), '-video_size', `${W}x${H}`, '-draw_mouse', '0', '-i', `${display}.0`,
    ...audioIn,
    '-vf', vdelay + 'scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-fps_mode', 'cfr', '-r', String(fps),
    '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${kbps}k`, '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-g', String(fps * 2), '-keyint_min', String(fps * 2), '-sc_threshold', '0',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', '-af', afilter,
    ...(seconds > 0 ? ['-t', String(seconds)] : []),
    '-f', fmt, url];
}

// THE WINDOWS ENCODER COMMAND: the same idea as above, with gdigrab (the Windows screen grab) for the picture and the page's own sound for the audio. Nothing here was run on a real Windows PC.
//   - picture: the whole main monitor (gdigrab "desktop"), 30 fps, stamped with the wall clock; the filter scales it to W x H and letterboxes it if the monitor is not 16:9. The mouse is not drawn.
//   - sound: raw 16-bit stereo 44.1 kHz that ffmpeg RECEIVES on a TCP port (a listening TCP input): the bridge (live/bridge/server.mjs --pcm-to 127.0.0.1:PORT) connects and sends what the page plays (host/pcm-tap.js).
//     It is stamped with the wall clock too and re-timed by aresample, exactly as on Linux. audioDelay (seconds) is the number live/tools/sync-check.mjs prints.
//   - encoder: x264 on the CPU (veryfast), or the graphics card: nvenc (NVIDIA), qsv (Intel), amf (AMD). Keyframe every 2 s, constant 30 fps, CBR-ish, as YouTube wants.
export function ffmpegArgsWin({ W = 1920, H = 1080, fps = 30, kbps = 6800, pcmPort = 8788, fmt = 'flv', url, seconds = 0, audioDelay = 0, videoDelay = 0, encoder = 'x264', ffmpegLog = 'warning', videoInput = null, capture = 'gdigrab', sync = 'epoch', epochNow = Date.now() / 1000 }) {
  const delayMs = Math.round(Math.max(0, +audioDelay || 0) * 1000), af = (delayMs ? `adelay=delays=${delayMs}:all=1,` : '') + 'aresample=async=1000:first_pts=0';
  const enc = { x264: ['-c:v', 'libx264', '-preset', 'veryfast'], nvenc: ['-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'll', '-rc', 'cbr'], qsv: ['-c:v', 'h264_qsv', '-preset', 'veryfast'], amf: ['-c:v', 'h264_amf', '-usage', 'lowlatency', '-rc', 'cbr'] }[encoder] || null;
  if (!enc) throw new Error('unknown encoder ' + encoder + ' (x264, nvenc, qsv or amf)');
  if (capture !== 'gdigrab' && capture !== 'ddagrab') throw new Error('unknown capture ' + capture + ' (gdigrab or ddagrab)');
  // SYNC ('epoch'): the sound connects a little after the picture starts, and by default ffmpeg gives each input its own zero, which would throw that gap away (a different gap every start).
  // Both inputs are stamped with the wall clock, -copyts keeps those stamps and one shared -itsoffset (minus the start time, so the numbers stay small) puts them on the same clock:
  // the picture and the sound keep their true positions however late the sound connects. 'legacy' goes back to a zero per input.
  const T = +(epochNow - 0.4).toFixed(3), shift = sync === 'epoch' ? ['-itsoffset', String(-T)] : [];
  return ['-nostdin', '-hide_banner', '-loglevel', ffmpegLog, ...(sync === 'epoch' ? ['-copyts'] : []), '-progress', 'pipe:1', '-stats_period', '1',
    ...shift, ...(videoInput || (capture === 'ddagrab' ? ddagrabInput(fps) : ['-thread_queue_size', '64', '-use_wallclock_as_timestamps', '1', '-f', 'gdigrab', '-framerate', String(fps), '-draw_mouse', '0', '-i', 'desktop'])),
    ...shift, '-thread_queue_size', '1024', '-use_wallclock_as_timestamps', '1', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', `tcp://127.0.0.1:${pcmPort}?listen=1`,
    '-vf', `${+videoDelay > 0 ? `setpts=PTS+${(+videoDelay).toFixed(3)}/TB,` : ''}scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=bicubic,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,format=yuv420p`, '-fps_mode', 'cfr', '-r', String(fps),
    ...enc, '-b:v', `${kbps}k`, '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-g', String(fps * 2), '-keyint_min', String(fps * 2), '-sc_threshold', '0',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', '-af', af,
    ...(seconds > 0 ? ['-t', String(seconds)] : []),
    '-f', fmt, url];
}

// ddagrab (ffmpeg 6 or newer, Windows 8 and later): the screen is read through the graphics card's Desktop Duplication, so far less CPU than gdigrab. The frames come out as graphics-card frames;
// hwdownload brings them to the CPU for the scale / pad / format filters. Stamped with the wall clock like gdigrab, so the picture and sound keep the same sync scheme. It repeats the last frame when the
// screen does not change, which keeps the 30 fps constant. UNTESTED ON WINDOWS (opt-in: --capture ddagrab); gdigrab stays the default.
export const ddagrabInput = (fps) => ['-use_wallclock_as_timestamps', '1', '-f', 'lavfi', '-i', `ddagrab=output_idx=0:framerate=${fps}:draw_mouse=0,hwdownload,format=bgra`];
