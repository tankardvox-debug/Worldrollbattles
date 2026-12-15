// THE SOUND TAP: lets the page hand its own sound to the stream encoder, so the stream machine needs no sound card, no PulseAudio, no "Stereo Mix" and no virtual cable.
//   makePcmTap(ctx, { url, local })  returns a GainNode: connect the show's sound to it (makeAudio(ctx, { dest: tap }))
// What it does: a small AudioWorklet copies every sample the show makes (44.1 kHz stereo), the page packs them into 100 ms chunks of 16-bit PCM and POSTs each chunk to the bridge (url, normally /pcm) with
// the number of its first sample (x-start-frame) and a random id for this page load (x-session). The bridge puts the chunks in order, fills any gap with silence and gives the result to ffmpeg.
// If the bridge does not answer the chunks are dropped (never queued for ever): the show does not wait for the stream. local=false keeps the sound off the computer's own speakers.
const WORKLET = `class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.l = new Float32Array(4410); this.r = new Float32Array(4410); this.n = 0; this.frame = 0; }
  process(inputs) {
    const c = inputs[0] || [], a = c[0], b = c[1] || c[0], len = 128;
    for (let i = 0; i < len; i++) { this.l[this.n] = a ? a[i] : 0; this.r[this.n] = b ? b[i] : 0; this.n++; if (this.n === 4410) { const l = this.l, r = this.r, at = this.frame; this.port.postMessage({ l, r, at }, [l.buffer, r.buffer]); this.frame += 4410; this.l = new Float32Array(4410); this.r = new Float32Array(4410); this.n = 0; } }
    return true;
  }
}
registerProcessor('wrb-tap', Tap);`;

export const toPcm16 = (l, r) => { const out = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { out[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; out[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; } return out; };

export async function makePcmTap(ctx, { url = '/pcm', local = true, stats = {} } = {}) {
  const tap = ctx.createGain(), session = Math.random().toString(36).slice(2, 10);
  Object.assign(stats, { chunks: 0, sent: 0, failed: 0, dropped: 0 });
  const blob = new Blob([WORKLET], { type: 'text/javascript' }), mod = URL.createObjectURL(blob);
  await ctx.audioWorklet.addModule(mod); URL.revokeObjectURL(mod);
  const node = new AudioWorkletNode(ctx, 'wrb-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }), mute = ctx.createGain(); mute.gain.value = 0;
  tap.connect(node); node.connect(mute); mute.connect(ctx.destination);                 // the worklet only runs while it is connected to the output, so it goes there through a gain of 0
  if (local) tap.connect(ctx.destination);
  let busy = false; const queue = [];
  const pump = async () => {
    if (busy) return; busy = true;
    while (queue.length) { const m = queue.shift(); try { const r = await fetch(url, { method: 'POST', headers: { 'x-start-frame': String(m.at), 'x-session': session, 'content-type': 'application/octet-stream' }, body: toPcm16(m.l, m.r) }); if (r.ok || r.status === 204) stats.sent++; else stats.failed++; } catch { stats.failed++; } }
    busy = false;
  };
  node.port.onmessage = (e) => { stats.chunks++; if (queue.length >= 20) { queue.shift(); stats.dropped++; } queue.push(e.data); pump(); };   // at most 2 s waiting
  stats.session = session; return tap;
}
