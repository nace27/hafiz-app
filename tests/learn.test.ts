import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte'
import type { PageData } from '../src/lib/quran/types'
import { setLang, t } from '../src/lib/i18n'
import { _closeDb } from '../src/lib/store/repo'
import Learn from '../src/screens/Learn.svelte'

const p562: PageData = JSON.parse(readFileSync('tests/fixtures/pages/562.json', 'utf8'))
const meta = JSON.parse(readFileSync('tests/fixtures/meta.json', 'utf8'))
const ayah1 = p562.ayat[0]
const text1 = ayah1.words.map((w) => w.iml).join(' ')

const rec = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), lastUrl: vi.fn(() => 'blob:x') }))
const asr = vi.hoisted(() => ({ transcribe: vi.fn(async () => ''), loaded: true, silent: false }))
vi.mock('../src/lib/asr/recorder', () => ({ createRecorder: () => rec }))
vi.mock('../src/lib/asr/audio', () => ({ toMono16k: async () => new Float32Array(16000), isSilent: () => asr.silent }))
vi.mock('../src/lib/asr/recognizer', () => ({
  getRecognizer: () => (asr.loaded ? Promise.resolve({ device: 'wasm', transcribe: asr.transcribe }) : null),
  loadRecognizer: () => Promise.resolve({ device: 'wasm', transcribe: asr.transcribe }),
}))
vi.mock('../src/lib/quran/data', async (orig) => ({
  ...(await orig<object>()),
  loadMeta: async () => meta,
  getAyah: async (k: string) => p562.ayat.find((a) => a.key === k),
}))

class FakeAudio {
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public src = '') {}
  play() { setTimeout(() => this.onended?.(), 0); return Promise.resolve() }
  pause() {}
}

beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['mp3']) })))
  URL.createObjectURL = vi.fn(() => 'blob:audio') as never
  URL.revokeObjectURL = vi.fn() as never
  setLang('de')
  rec.start.mockReset().mockResolvedValue(undefined)
  rec.stop.mockReset().mockResolvedValue(new Blob(['x']))
  asr.transcribe.mockReset().mockResolvedValue('')
  asr.loaded = true
  asr.silent = false
})

const reciteOnly = (hidden: boolean) => [{ type: 'recite' as const, ayat: ['67:1' as const], hidden }]

async function reciteOnce() {
  await fireEvent.click(await screen.findByRole('button', { name: t('reciteStart') }))
  await fireEvent.click(await screen.findByRole('button', { name: t('reciteStop') }))
}

test('listen step shows play button and counts repeats', async () => {
  render(Learn, { kind: 'sabaq', steps: [{ type: 'listen', ayat: ['67:1'], times: 3 }, ...reciteOnly(false)], minutes: 10, onclose: () => {} })
  await fireEvent.click(await screen.findByRole('button', { name: t('listen') }))
  expect(await screen.findByText(t('listenCount', { n: 1, m: 3 }))).toBeInTheDocument()
})
test('recite step hides text when hidden', async () => {
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await waitFor(() => expect(screen.getByTestId('ayah-text')).toHaveClass('hidden'))
})
test('mic denied shows message and keeps listen working', async () => {
  rec.start.mockRejectedValue('denied')
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await fireEvent.click(await screen.findByRole('button', { name: t('reciteStart') }))
  expect(await screen.findByText(t('micDenied'))).toBeVisible()
  expect(screen.getByRole('button', { name: t('listen') })).toBeEnabled()
})
test('empty result shows nothing-heard message', async () => {
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('nothingHeard'))).toBeInTheDocument()
})
test('result with mistakes offers again, next, accept-as-correct, play-my-recording', async () => {
  asr.transcribe.mockResolvedValue('كلام خاطئ تماما')
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await reciteOnce()
  for (const k of ['again', 'next', 'acceptCorrect', 'playMine'] as const)
    expect(await screen.findByRole('button', { name: t(k) })).toBeInTheDocument()
  expect(screen.getByTestId('ayah-text')).not.toHaveClass('hidden')
  expect(screen.getByTestId('ayah-text').querySelectorAll('.wrong, .missing').length).toBeGreaterThan(0)
})
test('correct recitation finishes the station', async () => {
  asr.transcribe.mockResolvedValue(text1)
  render(Learn, { kind: 'manzil', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('stationDone'))).toBeInTheDocument()
})
test('correct recitation moves the screen to the next step', async () => {
  asr.transcribe.mockResolvedValue(text1)
  render(Learn, { kind: 'sabaq', steps: [...reciteOnly(false), ...reciteOnly(true)], minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('stepOf', { n: 2, m: 2 }))).toBeInTheDocument()
  expect(screen.getByText(t('withoutText'))).toBeInTheDocument()
  await waitFor(() => expect(screen.getByTestId('ayah-text')).toHaveClass('hidden'))
})
test('finishing a listen step does not claim a correct recitation', async () => {
  render(Learn, { kind: 'sabaq', steps: [{ type: 'listen', ayat: ['67:1'], times: 3 }, ...reciteOnly(false)], minutes: 10, onclose: () => {} })
  await fireEvent.click(await screen.findByRole('button', { name: t('next') }))
  expect(await screen.findByText(t('withText'))).toBeInTheDocument()
  expect(screen.queryByText(t('allCorrect'))).toBeNull()
})
test('praise disappears when the next recitation has mistakes', async () => {
  asr.transcribe.mockResolvedValueOnce(text1).mockResolvedValueOnce('كلام خاطئ تماما')
  render(Learn, { kind: 'sabaq', steps: [...reciteOnly(false), ...reciteOnly(true)], minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('allCorrect'))).toBeInTheDocument()
  await reciteOnce()
  expect(await screen.findByText(t('mistakesFound'))).toBeInTheDocument()
  expect(screen.queryByText(t('allCorrect'))).toBeNull()
})

// Abschluss-Review I1–I3
test('an error while checking returns to recording with a message', async () => {
  asr.transcribe.mockRejectedValue(new Error('boom'))
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('checkFailed'))).toBeInTheDocument()
  expect(screen.getByRole('button', { name: t('reciteStart') })).toBeEnabled()
})
test('a silent recording counts as nothing heard and is not transcribed', async () => {
  asr.silent = true
  asr.transcribe.mockResolvedValue('كلام خاطئ تماما')
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await reciteOnce()
  expect(await screen.findByText(t('nothingHeard'))).toBeInTheDocument()
  expect(asr.transcribe).not.toHaveBeenCalled()
})
test('mic denied offers to continue without checking', async () => {
  rec.start.mockRejectedValue('denied')
  render(Learn, { kind: 'sabaq', steps: [...reciteOnly(false), ...reciteOnly(true)], minutes: 10, onclose: () => {} })
  await fireEvent.click(await screen.findByRole('button', { name: t('reciteStart') }))
  await fireEvent.click(await screen.findByRole('button', { name: t('skipUnchecked') }))
  expect(await screen.findByText(t('stepOf', { n: 2, m: 2 }))).toBeInTheDocument()
})
test('hidden text can be shown and hidden again', async () => {
  render(Learn, { kind: 'manzil', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  await waitFor(() => expect(screen.getByTestId('ayah-text')).toHaveClass('hidden'))
  await fireEvent.click(screen.getByRole('button', { name: t('showText') }))
  expect(screen.getByTestId('ayah-text')).not.toHaveClass('hidden')
  await fireEvent.click(screen.getByRole('button', { name: t('hideText') }))
  expect(screen.getByTestId('ayah-text')).toHaveClass('hidden')
})
test('without a loaded model reciting waits and offers loading instead of starting a silent download', async () => {
  asr.loaded = false
  render(Learn, { kind: 'sabaq', steps: reciteOnly(true), minutes: 10, onclose: () => {} })
  expect(await screen.findByRole('button', { name: t('reciteStart') })).toBeDisabled()
  expect(screen.getByRole('button', { name: t('loadModel') })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: t('skipUnchecked') })).toBeInTheDocument()
})
