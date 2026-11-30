import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { repo, _closeDb } from '../src/lib/store/repo'
import { exportBackup, readBackup, BACKUP_VERSION, backupFileName } from '../src/lib/backup'

beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
})
const fileOf = (o: unknown) => new File([JSON.stringify(o)], 'x.json')

test('backup round trip', async () => {
  await repo.saveSettings({ dailyMinutes: 45 })
  await repo.markStationDone('2026-11-29', 'manzil', 10)
  const r = await readBackup(new File([await exportBackup()], 'x.json'))
  expect(r.ok).toBe(true)
  if (r.ok) {
    expect(r.data.settings.dailyMinutes).toBe(45)
    expect(r.summary.days).toBe(1)
  }
})
test('garbage file rejected', async () => {
  expect(await readBackup(new File(['{nope'], 'x.json'))).toEqual({ ok: false, reason: 'broken' })
})
test('foreign json rejected', async () => {
  expect(await readBackup(fileOf({ hello: 1 }))).toEqual({ ok: false, reason: 'notBackup' })
})
test('newer version rejected', async () => {
  expect(await readBackup(fileOf({ app: 'hafiz-app', version: BACKUP_VERSION + 1, data: {} }))).toEqual({ ok: false, reason: 'newerVersion' })
})
test('structurally broken backup rejected and data untouched', async () => {
  await repo.saveSettings({ dailyMinutes: 45 })
  expect(await readBackup(fileOf({ app: 'hafiz-app', version: 1, exportedAt: 'x', data: { settings: null } }))).toEqual({ ok: false, reason: 'broken' })
  expect((await repo.getSettings()).dailyMinutes).toBe(45)
})
test('file name carries local date', () => {
  expect(backupFileName('2026-11-30')).toBe('hafiz-sicherung-2026-11-30.json')
})
test('backup with a malformed page entry is rejected', async () => {
  const data = { settings: { lang: 'de', theme: 'auto', dailyMinutes: 30, listenRepeats: 3, cursor: '67:1', onboarded: true }, portion: null, mistakes: [], days: [], pages: [{ stage: 'manzil' }] }
  expect(await readBackup(fileOf({ app: 'hafiz-app', version: 1, exportedAt: 'x', data }))).toEqual({ ok: false, reason: 'broken' })
})
test('backup with a bad cursor is rejected', async () => {
  const data = { settings: { cursor: 'abc' }, portion: null, mistakes: [], days: [], pages: [] }
  expect(await readBackup(fileOf({ app: 'hafiz-app', version: 1, exportedAt: 'x', data }))).toEqual({ ok: false, reason: 'broken' })
})
test('file without version is not a backup', async () => {
  expect(await readBackup(fileOf({ app: 'hafiz-app', data: {} }))).toEqual({ ok: false, reason: 'notBackup' })
})
