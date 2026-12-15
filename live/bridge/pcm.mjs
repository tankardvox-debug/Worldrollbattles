// PCM JOINER: puts the sound chunks the page sends (POST /pcm) in order and hands one continuous 16-bit stereo 44.1 kHz stream to the encoder.
//   - every chunk says which sample it starts at (x-start-frame) and which page load it came from (x-session)
//   - a missing stretch (a dropped chunk) is filled with silence, so the sound stays as long as the picture; a repeated stretch is skipped
//   - a new page load (the browser was restarted) starts counting from 0 again: the time that passed since the last chunk is filled with silence, then the new sound carries on
// Pure logic (no network), so it is tested without a stream. write(buffer) is whatever takes the bytes: a socket to ffmpeg, or a test.
export const RATE = 44100, BYTES = 4;                       // 2 channels x 16 bits per sample frame
export class PcmJoiner {
  constructor(write, { now = () => Date.now(), maxGapSeconds = 10 } = {}) { Object.assign(this, { write, now, maxGap: maxGapSeconds * RATE, session: null, next: 0, lastAt: 0, chunks: 0, bytes: 0, filled: 0, skipped: 0, resets: 0 }); }
  silence(frames) { frames = Math.min(Math.round(frames), this.maxGap); if (frames <= 0) return; this.write(Buffer.alloc(frames * BYTES)); this.filled += frames; this.bytes += frames * BYTES; }
  push(buf, startFrame, session = 'x') {
    const t = this.now(), frames = Math.floor(buf.length / BYTES); if (!frames) return;
    if (this.session === null) { this.session = session; this.next = startFrame; }
    else if (session !== this.session) { this.silence(((t - this.lastAt) / 1000) * RATE - frames); this.session = session; this.next = startFrame; this.resets++; }   // the new chunk covers the last 100 ms before it arrived, so only the time before that is silence
    if (startFrame > this.next) { this.silence(startFrame - this.next); this.next = startFrame; }
    let skip = 0; if (startFrame < this.next) { skip = Math.min(frames, this.next - startFrame); this.skipped += skip; }
    if (skip < frames) { const out = skip ? buf.subarray(skip * BYTES, frames * BYTES) : buf.subarray(0, frames * BYTES); this.write(out); this.bytes += out.length; this.next += frames - skip; }
    this.lastAt = t; this.chunks++;
  }
  stats() { return { chunks: this.chunks, bytes: this.bytes, filledFrames: this.filled, skippedFrames: this.skipped, pageRestarts: this.resets, ageSeconds: this.lastAt ? +((this.now() - this.lastAt) / 1000).toFixed(2) : null }; }
}
