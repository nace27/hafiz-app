import { ACTIVE_MODEL, MODELS, isWebKit, pickDevice, type Device } from './model-config'
import { WEBKIT_SESSION_OPTIONS, WEBKIT_WASM_PATHS } from './webkit-runtime'

export interface Recognizer {
  device: Device
  transcribe(audio: Float32Array): Promise<string>
}

let loading: Promise<Recognizer> | null = null

/** Steht nur während des Ladens. Findet ihn der nächste Start, ist die Seite beim Laden abgestürzt. */
const CRASH_FLAG = 'hafiz-asr-loading'
const mark = (on: boolean) => {
  try {
    if (on) localStorage.setItem(CRASH_FLAG, '1')
    else localStorage.removeItem(CRASH_FLAG)
  } catch { /* Speicher gesperrt: dann ohne Absturzschutz */ }
}
const crashedLastTime = () => {
  try { return localStorage.getItem(CRASH_FLAG) !== null } catch { return false }
}

/** Startet das Laden (einmalig) und meldet den Fortschritt 0..1. */
export function loadRecognizer(onProgress: (fraction: number) => void = () => {}): Promise<Recognizer> {
  if (loading) return loading
  mark(true)
  const closing = () => mark(false) // App geschlossen ist kein Absturz
  addEventListener('pagehide', closing)
  const current = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers')
    const webkit = isWebKit(navigator.userAgent)
    if (webkit) env.backends.onnx.wasm!.wasmPaths = WEBKIT_WASM_PATHS
    const model = MODELS[ACTIVE_MODEL]
    const files: Record<string, [number, number]> = {}
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status !== 'progress' || !p.file) return
      files[p.file] = [p.loaded ?? 0, p.total ?? 0]
      const [l, t] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0])
      if (t > 0) onProgress(l / t)
    }
    const make = (device: Device) =>
      pipeline('automatic-speech-recognition', model.id, {
        dtype: model.dtype as never,
        device,
        progress_callback,
        ...(webkit && { session_options: WEBKIT_SESSION_OPTIONS }),
      })
    let device = pickDevice(navigator as { gpu?: unknown; userAgent: string })
    let asr
    try {
      asr = await make(device)
    } catch (e) {
      if (device !== 'webgpu') throw e
      console.warn('WebGPU nicht nutzbar, nehme WASM', e)
      device = 'wasm'
      asr = await make(device)
    }
    onProgress(1)
    return {
      device,
      async transcribe(audio: Float32Array) {
        // Kein language/task übergeben: das Modell lehnt das ab.
        const out = (await asr(audio, { chunk_length_s: 30 })) as { text: string } | { text: string }[]
        return Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text
      },
    }
  })()
  loading = current
  const settled = () => {
    mark(false)
    removeEventListener('pagehide', closing)
  }
  current.then(settled, () => {
    settled()
    loading = null
  })
  return current
}

/** Die laufende oder fertige Ladung, null wenn noch nicht gestartet. */
export function getRecognizer(): Promise<Recognizer> | null {
  return loading
}

/** Beim App-Start: war das Modell schon einmal geladen (Browser-Cache von transformers.js), sofort im Hintergrund bereitstellen.
 * Nach einem Absturz beim Laden nicht: sonst stürzt die App bei jedem Start wieder ab. Dann hilft der Knopf „Jetzt laden". */
export async function warmUpIfCached(): Promise<boolean> {
  if (loading) return true
  if (crashedLastTime()) return false
  if (typeof caches === 'undefined' || !(await caches.has('transformers-cache'))) return false
  const keys = await (await caches.open('transformers-cache')).keys()
  if (!keys.some((r) => r.url.includes(MODELS[ACTIVE_MODEL].id))) return false
  void loadRecognizer().catch(() => {})
  return true
}
