import { createRecorder } from '../src/lib/asr/recorder'

function stubGetUserMedia(impl: (() => Promise<MediaStream>) | undefined) {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: impl ? { getUserMedia: impl } : undefined,
  })
}

test('recorder maps NotAllowedError to denied', async () => {
  stubGetUserMedia(() => Promise.reject(new DOMException('', 'NotAllowedError')))
  await expect(createRecorder().start()).rejects.toBe('denied')
})
test('recorder maps NotFoundError to unavailable', async () => {
  stubGetUserMedia(() => Promise.reject(new DOMException('', 'NotFoundError')))
  await expect(createRecorder().start()).rejects.toBe('unavailable')
})
test('recorder without mediaDevices is unavailable', async () => {
  stubGetUserMedia(undefined)
  await expect(createRecorder().start()).rejects.toBe('unavailable')
})
test('lastUrl is null before any recording', () => {
  expect(createRecorder().lastUrl()).toBeNull()
})
