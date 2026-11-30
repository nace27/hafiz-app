const pipeline = vi.hoisted(() => vi.fn(async () => async () => ({ text: 'x' })))
const env = vi.hoisted(() => ({ backends: { onnx: { wasm: {} as { wasmPaths?: unknown } } } }))
vi.mock('@huggingface/transformers', () => ({ pipeline, env }))

function stubCaches(urls: string[] | null) {
  vi.stubGlobal('caches', {
    has: async (n: string) => urls !== null && n === 'transformers-cache',
    open: async () => ({ keys: async () => (urls ?? []).map((url) => ({ url })) }),
  })
}

beforeEach(() => {
  vi.resetModules()
  pipeline.mockClear()
  localStorage.clear()
  env.backends.onnx.wasm = {}
})
afterEach(() => vi.restoreAllMocks())

test('a previously downloaded model is loaded at start without asking', async () => {
  stubCaches(['https://huggingface.co/eventhorizon0/tarteel-ai-onnx-whisper-base-ar-quran/resolve/main/onnx/encoder_model_q4.onnx'])
  const { warmUpIfCached, getRecognizer } = await import('../src/lib/asr/recognizer')
  expect(await warmUpIfCached()).toBe(true)
  expect(getRecognizer()).not.toBeNull()
  await getRecognizer()
  expect(pipeline).toHaveBeenCalled()
})
test('nothing is downloaded at start when the model was never fetched', async () => {
  stubCaches(null)
  const { warmUpIfCached, getRecognizer } = await import('../src/lib/asr/recognizer')
  expect(await warmUpIfCached()).toBe(false)
  expect(getRecognizer()).toBeNull()
  expect(pipeline).not.toHaveBeenCalled()
})

const MODEL_URL = 'https://huggingface.co/eventhorizon0/tarteel-ai-onnx-whisper-base-ar-quran/resolve/main/onnx/encoder_model_q4.onnx'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const callOptions = () => (pipeline.mock.calls[0] as unknown[])[2] as { device: string; session_options?: Record<string, unknown> }

test('iPhone: plain WASM runtime and no graph optimisation (saves over 1 GB)', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
  const { loadRecognizer } = await import('../src/lib/asr/recognizer')
  await loadRecognizer()
  expect(callOptions().device).toBe('wasm')
  expect(callOptions().session_options).toEqual({ graphOptimizationLevel: 'disabled' })
  const paths = env.backends.onnx.wasm.wasmPaths as { mjs: string; wasm: string }
  expect(paths.wasm).toMatch(/ort-wasm-simd-threaded\.wasm/)
  expect(paths.mjs).toMatch(/ort-wasm-simd-threaded\.mjs/)
})
test('other browsers keep the default runtime', async () => {
  const { loadRecognizer } = await import('../src/lib/asr/recognizer')
  await loadRecognizer()
  expect(env.backends.onnx.wasm.wasmPaths).toBeUndefined()
  expect(callOptions().session_options).toBeUndefined()
})
test('after a crash while loading, the next start does not load again by itself', async () => {
  stubCaches([MODEL_URL])
  pipeline.mockImplementationOnce(() => new Promise(() => {})) // Seite stürzt ab, bevor das Laden endet
  const first = await import('../src/lib/asr/recognizer')
  void first.loadRecognizer()
  await vi.waitFor(() => expect(pipeline).toHaveBeenCalledTimes(1))
  vi.resetModules()
  const second = await import('../src/lib/asr/recognizer')
  expect(await second.warmUpIfCached()).toBe(false)
  expect(pipeline).toHaveBeenCalledTimes(1)
})
test('after a successful load the next start loads again by itself', async () => {
  stubCaches([MODEL_URL])
  const first = await import('../src/lib/asr/recognizer')
  await first.loadRecognizer()
  vi.resetModules()
  const second = await import('../src/lib/asr/recognizer')
  expect(await second.warmUpIfCached()).toBe(true)
})
test('a failed load (no crash) does not block the next start', async () => {
  stubCaches([MODEL_URL])
  pipeline.mockRejectedValueOnce(new Error('offline'))
  const first = await import('../src/lib/asr/recognizer')
  await first.loadRecognizer().catch(() => {})
  vi.resetModules()
  const second = await import('../src/lib/asr/recognizer')
  expect(await second.warmUpIfCached()).toBe(true)
})
test('closing the app while loading is not a crash', async () => {
  stubCaches([MODEL_URL])
  pipeline.mockImplementationOnce(() => new Promise(() => {}))
  const first = await import('../src/lib/asr/recognizer')
  void first.loadRecognizer()
  await vi.waitFor(() => expect(pipeline).toHaveBeenCalledTimes(1))
  window.dispatchEvent(new Event('pagehide'))
  vi.resetModules()
  const second = await import('../src/lib/asr/recognizer')
  expect(await second.warmUpIfCached()).toBe(true)
})
