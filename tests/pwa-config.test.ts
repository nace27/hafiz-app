import { pwaOptions } from '../pwa.config'

const patterns = () => (pwaOptions.workbox?.runtimeCaching ?? []).map((r) => r.urlPattern as RegExp)
const matches = (url: string) => patterns().some((p) => p.test(url))

test('manifest starts the app under /hafiz-app/', () => {
  const m = pwaOptions.manifest as { start_url: string; scope: string; display: string; name: string }
  expect(m).toMatchObject({ start_url: '/hafiz-app/', scope: '/hafiz-app/', display: 'standalone', name: 'Hafiz' })
})
test('runtime caching covers Quran pages, recitation, word audio and fonts', () => {
  expect(matches('https://nace27.github.io/hafiz-app/data/pages/562.json')).toBe(true)
  expect(matches('https://everyayah.com/data/Alafasy_128kbps/067001.mp3')).toBe(true)
  expect(matches('https://audio.qurancdn.com/wbw/067_001_001.mp3')).toBe(true)
  expect(matches('https://fonts.gstatic.com/s/amiriquran/v1/x.woff2')).toBe(true)
})
test('model files are left to transformers.js (not cached twice)', () => {
  expect(matches('https://huggingface.co/eventhorizon0/x/resolve/main/onnx/encoder_model_q4.onnx')).toBe(false)
})
test('updates install automatically', () => expect(pwaOptions.registerType).toBe('autoUpdate'))
test('speech runtime (onnx wasm from jsdelivr) is cached for offline checks', () => {
  expect(matches('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/ort-wasm-simd-threaded.jsep.wasm')).toBe(true)
})
test('bundled speech runtime wasm is cached too', () => {
  expect(matches('https://nace27.github.io/hafiz-app/assets/ort-wasm-simd-threaded.jsep-B0T3yYHD.wasm')).toBe(true)
})
test('all Quran pages are precached (text ships with the app)', () => {
  expect(pwaOptions.workbox?.globPatterns).toContain('data/pages/*.json')
})
test('the plain speech runtime for iPhone (wasm and mjs) is cached too', () => {
  expect(matches('https://nace27.github.io/hafiz-app/assets/ort-wasm-simd-threaded-B0T3yYHD.wasm')).toBe(true)
  expect(matches('https://nace27.github.io/hafiz-app/assets/ort-wasm-simd-threaded-B0T3yYHD.mjs')).toBe(true)
})
