const pipeline = vi.hoisted(() => vi.fn(async () => async () => ({ text: 'x' })))
vi.mock('@huggingface/transformers', () => ({ pipeline }))

function stubCaches(urls: string[] | null) {
  vi.stubGlobal('caches', {
    has: async (n: string) => urls !== null && n === 'transformers-cache',
    open: async () => ({ keys: async () => (urls ?? []).map((url) => ({ url })) }),
  })
}

beforeEach(() => {
  vi.resetModules()
  pipeline.mockClear()
})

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
