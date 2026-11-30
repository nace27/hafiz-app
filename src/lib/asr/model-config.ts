// Welches Erkennungsmodell die App nutzt. Zum Tauschen nur ACTIVE_MODEL ändern.
export const MODELS = {
  base: { id: 'eventhorizon0/tarteel-ai-onnx-whisper-base-ar-quran', dtype: 'q4' as string | Record<string, string>, sizeMb: 140 },
  tiny: {
    id: 'Sharjeelbaig/whisper-tiny-ar-quran-onnx',
    dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' } as string | Record<string, string>,
    sizeMb: 63,
  },
}

export const ACTIVE_MODEL: keyof typeof MODELS = 'base'

export type Device = 'webgpu' | 'wasm'

/** Safari und alle Browser auf dem iPhone/iPad (auch Chrome dort) laufen mit WebKit. */
export function isWebKit(ua: string): boolean {
  return /iPhone|iPad|iPod|Macintosh/.test(ua) && /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)
}

export function pickDevice(nav: { gpu?: unknown; userAgent?: string }): Device {
  if (isWebKit(nav.userAgent ?? '')) return 'wasm'
  return nav.gpu ? 'webgpu' : 'wasm'
}
