import { playSequence, _resetAudio } from '../src/lib/quran/audio'

class FakeAudio {
  static last: FakeAudio | null = null
  src = ''
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor() { FakeAudio.last = this }
  play() { setTimeout(() => this.onended?.(), 0); return Promise.resolve() }
  pause() {}
}

beforeEach(() => {
  _resetAudio()
  vi.stubGlobal('Audio', FakeAudio)
  URL.createObjectURL = vi.fn(() => 'blob:audio') as never
  URL.revokeObjectURL = vi.fn() as never
})

test('audio is fetched (CORS, cacheable by the service worker) and played from a blob URL', async () => {
  const f = vi.fn(async () => ({ ok: true, blob: async () => new Blob(['mp3']) }))
  vi.stubGlobal('fetch', f)
  expect(await playSequence(['https://everyayah.com/data/Alafasy_128kbps/067001.mp3'])).toBe(true)
  expect(f).toHaveBeenCalledWith('https://everyayah.com/data/Alafasy_128kbps/067001.mp3')
  expect(FakeAudio.last?.src).toBe('blob:audio')
})
test('failed download reports false (does not count as listened)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
  expect(await playSequence(['https://everyayah.com/x.mp3'])).toBe(false)
})
test('own recording (blob URL) is played directly', async () => {
  const f = vi.fn()
  vi.stubGlobal('fetch', f)
  expect(await playSequence(['blob:mine'])).toBe(true)
  expect(f).not.toHaveBeenCalled()
  expect(FakeAudio.last?.src).toBe('blob:mine')
})
test('the player is unlocked synchronously within the tap (iOS needs play() inside the gesture)', () => {
  const plays: string[] = []
  class SpyAudio extends FakeAudio { play() { plays.push(this.src); return Promise.resolve() } }
  vi.stubGlobal('Audio', SpyAudio)
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))) // Download hängt noch
  void playSequence(['https://everyayah.com/data/Alafasy_128kbps/067001.mp3'])
  expect(plays.length).toBe(1) // schon vor dem ersten await gespielt (stilles Stück)
})
