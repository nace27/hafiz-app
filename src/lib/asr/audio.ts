/** Beliebiges Audioformat → Mono, 16 kHz, Float32 (Eingabe für Whisper). */
export async function toMono16k(buf: ArrayBuffer): Promise<Float32Array> {
  const ctx = new AudioContext()
  try {
    const decoded = await ctx.decodeAudioData(buf)
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000)
    const src = off.createBufferSource()
    src.buffer = decoded
    src.connect(off.destination)
    src.start()
    return (await off.startRendering()).getChannelData(0)
  } finally {
    void ctx.close()
  }
}

/** Zu kurz (< 0,6 s) oder zu leise → nicht an die Erkennung geben (Whisper erfindet sonst Text). */
export function isSilent(samples: Float32Array, sampleRate = 16000): boolean {
  if (samples.length < sampleRate * 0.6) return true
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length) < 0.01
}
