import { MODELS, ACTIVE_MODEL, pickDevice } from '../src/lib/asr/model-config'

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
