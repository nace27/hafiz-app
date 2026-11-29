import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { render, screen, fireEvent } from '@testing-library/svelte'
import type { PageData } from '../src/lib/quran/types'
import { setLang, t } from '../src/lib/i18n'
import { repo, _closeDb } from '../src/lib/store/repo'
import { today } from '../src/lib/date'
import Today from '../src/screens/Today.svelte'

const p562: PageData = JSON.parse(readFileSync('tests/fixtures/pages/562.json', 'utf8'))
const meta = JSON.parse(readFileSync('tests/fixtures/meta.json', 'utf8'))
import { _resetCache } from '../src/lib/quran/data'
function stubData() {
  _resetCache()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const m = url.match(/data\/(pages\/(\d+)\.json|meta\.json)$/)
    if (!m) throw new Error('unexpected url ' + url)
    return { ok: true, json: async () => (m[2] ? { ...p562, page: Number(m[2]) } : meta) }
  }))
}
vi.mock('../src/lib/asr/recognizer', () => ({ getRecognizer: () => null, loadRecognizer: vi.fn() }))

const T = today()
beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
  setLang('de')
  stubData()
  await repo.saveSettings({ onboarded: true, cursor: '67:1' })
  await repo.putPage({ page: 590, stage: 'manzil', learnedAt: '2026-01-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 1 })
  await repo.putPage({ page: 562, stage: 'sabqi', learnedAt: T, lastReviewed: null, nextDue: T, recentErrors: [] , range: { from: '67:1', to: '67:3' } })
})

test('first undone station is highlighted', async () => {
  await repo.markStationDone(T, 'manzil', 10)
  render(Today)
  const current = await screen.findByRole('button', { current: 'step' })
  expect(current).toHaveAccessibleName(expect.stringContaining(t('stationSabqi')))
})
test('ring shows minutes of done stations', async () => {
  await repo.markStationDone(T, 'manzil', 10)
  render(Today)
  expect(await screen.findByText('10')).toBeInTheDocument()
  expect(screen.getByText(t('ringOf', { n: 30 }))).toBeInTheDocument()
})
test('all done shows day complete', async () => {
  for (const k of ['manzil', 'sabqi', 'sabaq'] as const) await repo.markStationDone(T, k, 10)
  render(Today)
  expect((await screen.findAllByText(t('dayDone'))).length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { current: 'step' })).toBeNull()
})
test('a portion is prepared for new learning', async () => {
  render(Today)
  expect(await screen.findByRole('button', { name: new RegExp(t('stationSabaq')) })).toBeInTheDocument()
  await vi.waitFor(async () => expect((await repo.getPortion())?.from).toBe('67:4')) // 67:1–3 sind schon gelernt (Seite 562 mit Bereich)
})
test('tapping a later station opens learn (skipping allowed)', async () => {
  render(Today)
  await fireEvent.click(await screen.findByRole('button', { name: new RegExp(t('stationSabaq')) }))
  expect(await screen.findByRole('region', { name: t('stationSabaq') })).toBeInTheDocument()
})
