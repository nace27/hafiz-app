import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { repo, _closeDb } from '../src/lib/store/repo'
import { DEFAULT_SETTINGS } from '../src/lib/store/types'

beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
})

test('defaults when empty', async () => {
  expect(await repo.getSettings()).toEqual(DEFAULT_SETTINGS)
  expect(DEFAULT_SETTINGS).toMatchObject({ lang: 'ar', theme: 'auto', dailyMinutes: 30, listenRepeats: 3, cursor: '67:1', onboarded: false })
})
test('saveSettings merges', async () => {
  await repo.saveSettings({ dailyMinutes: 45 })
  await repo.saveSettings({ lang: 'de' })
  expect(await repo.getSettings()).toMatchObject({ dailyMinutes: 45, lang: 'de' })
})
test('markStationDone is idempotent per kind and sums minutes once', async () => {
  await repo.markStationDone('2026-11-29', 'manzil', 10)
  await repo.markStationDone('2026-11-29', 'manzil', 10)
  await repo.markStationDone('2026-11-29', 'sabqi', 10)
  expect(await repo.getDays()).toEqual([{ date: '2026-11-29', done: ['manzil', 'sabqi'], minutes: 20 }])
})
test('pages, portion and mistakes round-trip', async () => {
  await repo.putPage({ page: 590, stage: 'manzil', learnedAt: '2026-11-01', lastReviewed: null, nextDue: '2026-11-30', recentErrors: [] })
  await repo.setPortion({ from: '67:1', to: '67:5', pages: [562], startedAt: '2026-11-29' })
  const ids = await repo.addMistakes([{ ayah: '67:3', wordPos: 2, date: '2026-11-29', status: 'wrong' }])
  expect((await repo.getPages()).map((p) => p.page)).toEqual([590])
  expect((await repo.getPortion())?.to).toBe('67:5')
  expect(await repo.getMistakes('2026-11-29')).toHaveLength(1)
  await repo.removeMistakes(ids)
  expect(await repo.getMistakes()).toHaveLength(0)
  await repo.setPortion(null)
  expect(await repo.getPortion()).toBeNull()
})
test('getMistakes since filters by date', async () => {
  await repo.addMistakes([
    { ayah: '67:3', wordPos: 2, date: '2026-11-01', status: 'wrong' },
    { ayah: '67:4', wordPos: 1, date: '2026-11-20', status: 'missing' },
  ])
  expect((await repo.getMistakes('2026-11-15')).map((m) => m.ayah)).toEqual(['67:4'])
})
test('replaceAll is atomic: invalid data leaves old state', async () => {
  await repo.saveSettings({ dailyMinutes: 45 })
  await expect(repo.replaceAll({ settings: null } as never)).rejects.toBeTruthy()
  expect((await repo.getSettings()).dailyMinutes).toBe(45)
})
test('dumpAll then replaceAll restores everything', async () => {
  await repo.saveSettings({ dailyMinutes: 15 })
  await repo.markStationDone('2026-11-29', 'sabaq', 10)
  const dump = await repo.dumpAll()
  await repo.saveSettings({ dailyMinutes: 60 })
  await repo.replaceAll(dump)
  expect((await repo.getSettings()).dailyMinutes).toBe(15)
  expect(await repo.getDays()).toHaveLength(1)
})

// Abschluss-Review C1/C2: Daten aus Svelte-$state sind Proxies und lassen sich nicht direkt in IndexedDB ablegen
const proxied = <T extends object>(o: T): T => new Proxy(o, {})
test('putPage accepts proxied state (with nested range)', async () => {
  await repo.putPage(proxied({ page: 562, stage: 'sabqi', learnedAt: '2026-11-29', lastReviewed: null, nextDue: '2026-11-30', recentErrors: proxied([]), range: proxied({ from: '67:1', to: '67:5' }) }) as never)
  expect((await repo.getPages())[0].range).toEqual({ from: '67:1', to: '67:5' })
})
test('replaceAll with proxied data restores pages and days', async () => {
  const dump = { settings: { ...(await repo.getSettings()), dailyMinutes: 15 }, portion: null, mistakes: [],
    pages: [proxied({ page: 590, stage: 'manzil', learnedAt: '2026-11-01', lastReviewed: null, nextDue: '2026-11-30', recentErrors: [] })],
    days: [{ date: '2026-11-29', done: ['manzil'], minutes: 10 }] }
  await repo.replaceAll(proxied(dump) as never)
  expect(await repo.getPages()).toHaveLength(1)
  expect(await repo.getDays()).toHaveLength(1)
})
test('replaceAll that fails midway leaves the old state (transaction aborted)', async () => {
  await repo.putPage({ page: 590, stage: 'manzil', learnedAt: '2026-11-01', lastReviewed: null, nextDue: '2026-11-30', recentErrors: [] })
  await repo.markStationDone('2026-11-29', 'manzil', 10)
  const bad = { settings: await repo.getSettings(), portion: null, mistakes: [], days: [], pages: [{ stage: 'manzil' }] }
  await expect(repo.replaceAll(bad as never)).rejects.toBeTruthy()
  expect(await repo.getPages()).toHaveLength(1)
  expect(await repo.getDays()).toHaveLength(1)
})
