import { MODELS, ACTIVE_MODEL, isWebKit, pickDevice } from '../src/lib/asr/model-config'

test('pickDevice', () => {
  expect(pickDevice({ gpu: {} })).toBe('webgpu')
  expect(pickDevice({})).toBe('wasm')
})
test('base model is default', () => {
  expect(MODELS[ACTIVE_MODEL].id).toBe('eventhorizon0/tarteel-ai-onnx-whisper-base-ar-quran')
  expect(MODELS[ACTIVE_MODEL].dtype).toBe('q4')
})
test('tiny model uses mixed precision', () => {
  expect(MODELS.tiny.dtype).toEqual({ encoder_model: 'fp32', decoder_model_merged: 'q8' })
})

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1'
const IPHONE_HOME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'

test.each([IPHONE, IPHONE_HOME, IPHONE_CHROME, MAC_SAFARI])('WebKit is recognised: %s', (ua) => expect(isWebKit(ua)).toBe(true))
test.each([ANDROID, MAC_CHROME, ''])('not WebKit: %s', (ua) => expect(isWebKit(ua)).toBe(false))
test('WebKit never uses WebGPU (memory grows past 2 GB, the page crashes)', () => {
  expect(pickDevice({ gpu: {}, userAgent: IPHONE })).toBe('wasm')
  expect(pickDevice({ gpu: {}, userAgent: ANDROID })).toBe('webgpu')
})
