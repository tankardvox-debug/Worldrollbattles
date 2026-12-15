// small helpers shared by the audio tools: render cues to PCM in a page that loaded live/audio/offline.html, and write a WAV
export async function renderOnPage(page, cues, seconds, { bed = true, opts = {} } = {}) {
  const info = await page.evaluate(([c, s, b, op]) => window.AUDIO.renderCues({ cues: c, seconds: s, bed: b, opts: op }), [cues, seconds, bed, opts]);
  const n = Math.ceil(info.samples / (1 << 20)), parts = []; for (let i = 0; i < n; i++) parts.push(Buffer.from(await page.evaluate((k) => window.AUDIO.chunk(k), i), 'base64'));
  return { ...info, pcm: Buffer.concat(parts) };
}
export function wavBuffer(pcm, rate) { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); }
