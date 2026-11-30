import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte'
import { setLang, t } from '../src/lib/i18n'
import { repo, _closeDb } from '../src/lib/store/repo'
import { exportBackup } from '../src/lib/backup'
import { _resetCache } from '../src/lib/quran/data'
import Profile from '../src/screens/Profile.svelte'
import Onboarding from '../src/screens/Onboarding.svelte'

const meta = JSON.parse(readFileSync('tests/fixtures/meta.json', 'utf8'))
vi.mock('../src/lib/asr/recognizer', () => ({ getRecognizer: () => null, loadRecognizer: vi.fn(() => new Promise(() => {})) }))

beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
  _resetCache()
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => meta })))
  setLang('de')
})

test('theme buttons apply immediately and are saved', async () => {
  render(Profile)
  await fireEvent.click(await screen.findByRole('button', { name: t('themeDark') }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  await waitFor(async () => expect((await repo.getSettings()).theme).toBe('dark'))
})
test('language switch flips dir', async () => {
  render(Profile)
  await fireEvent.click(await screen.findByRole('button', { name: 'العربية' }))
  expect(document.documentElement.dir).toBe('rtl')
  await fireEvent.click(await screen.findByRole('button', { name: 'Deutsch' }))
  expect(document.documentElement.dir).toBe('ltr')
})
test('restore asks before overwriting', async () => {
  await repo.saveSettings({ dailyMinutes: 15, lang: 'de' })
  const backup = new File([await exportBackup()], 'b.json')
  await repo.saveSettings({ dailyMinutes: 60 })
  render(Profile)
  const input = await screen.findByLabelText(t('backupLoad'))
  await fireEvent.change(input, { target: { files: [backup] } })
  expect(await screen.findByRole('button', { name: t('backupApply') })).toBeInTheDocument()
  expect((await repo.getSettings()).dailyMinutes).toBe(60)
  await fireEvent.click(screen.getByRole('button', { name: t('backupApply') }))
  expect(await screen.findByText(t('backupDone'))).toBeInTheDocument()
  expect((await repo.getSettings()).dailyMinutes).toBe(15)
})
test('restoring a real backup keeps pages and days', async () => {
  await repo.saveSettings({ lang: 'de' })
  await repo.putPage({ page: 590, stage: 'manzil', learnedAt: '2026-11-01', lastReviewed: null, nextDue: '2026-11-30', recentErrors: [], range: { from: '86:1', to: '86:5' } })
  await repo.markStationDone('2026-11-29', 'manzil', 10)
  const backup = new File([await exportBackup()], 'b.json')
  await repo.replaceAll({ settings: await repo.getSettings(), pages: [], days: [], mistakes: [], portion: null })
  render(Profile)
  await fireEvent.change(await screen.findByLabelText(t('backupLoad')), { target: { files: [backup] } })
  await fireEvent.click(await screen.findByRole('button', { name: t('backupApply') }))
  expect(await screen.findByText(t('backupDone'))).toBeInTheDocument()
  expect(await repo.getPages()).toHaveLength(1)
  expect(await repo.getDays()).toHaveLength(1)
})
test('a restore that fails while writing shows a message', async () => {
  await repo.saveSettings({ lang: 'de' })
  const backup = new File([await exportBackup()], 'b.json')
  const spy = vi.spyOn(repo, 'replaceAll').mockRejectedValueOnce(new Error('disk'))
  render(Profile)
  await fireEvent.change(await screen.findByLabelText(t('backupLoad')), { target: { files: [backup] } })
  await fireEvent.click(await screen.findByRole('button', { name: t('backupApply') }))
  expect(await screen.findByText(t('backupBroken'))).toBeInTheDocument()
  spy.mockRestore()
})
test('broken backup shows message, data untouched', async () => {
  await repo.saveSettings({ dailyMinutes: 60 })
  render(Profile)
  const input = await screen.findByLabelText(t('backupLoad'))
  await fireEvent.change(input, { target: { files: [new File(['{nope'], 'x.json')] } })
  expect(await screen.findByText(t('backupBroken'))).toBeInTheDocument()
  expect((await repo.getSettings()).dailyMinutes).toBe(60)
})

test('onboarding marks chosen juz as manzil pages and starts after them', async () => {
  const persist = vi.fn(async () => true)
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist } })
  const done = vi.fn()
  render(Onboarding, { onfinish: done })
  await fireEvent.click(await screen.findByRole('button', { name: 'Deutsch' }))
  await fireEvent.click(screen.getByRole('button', { name: t('continue') }))
  // Juz 30 ist vorausgewählt
  expect(await screen.findByRole('checkbox', { name: t('juzShort', { n: 30 }) })).toBeChecked()
  await fireEvent.click(screen.getByRole('button', { name: t('continue') }))
  await fireEvent.click(await screen.findByRole('button', { name: t('minutes', { n: 30 }) }))
  await fireEvent.click(screen.getByRole('button', { name: t('continue') }))
  await fireEvent.click(await screen.findByRole('button', { name: t('continue') })) // Startpunkt-Vorschlag übernehmen
  await fireEvent.click(await screen.findByRole('button', { name: t('obFinish') }))
  await waitFor(() => expect(done).toHaveBeenCalled())
  expect(persist).toHaveBeenCalled()
  const pages = await repo.getPages()
  expect(pages).toHaveLength(23)
  expect(pages.every((p) => p.stage === 'manzil')).toBe(true)
  expect(await repo.getSettings()).toMatchObject({ onboarded: true, lang: 'de', dailyMinutes: 30, cursor: '67:1' })
})
