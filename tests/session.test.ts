import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import type { Ayah, AyahKey, Meta, PageData } from '../src/lib/quran/types'
import { repo, _closeDb } from '../src/lib/store/repo'
import { sabaqSteps, reviewSteps } from '../src/lib/session/steps'
import { StationRunner } from '../src/lib/session/runner.svelte'

const fx = <T>(p: string): T => JSON.parse(readFileSync(`tests/fixtures/${p}`, 'utf8'))
const meta = fx<Meta>('meta.json')
const p562 = fx<PageData>('pages/562.json')
const T = '2026-11-29'
const byKey = new Map(p562.ayat.map((a) => [a.key, a]))
const getAyat = async (keys: AyahKey[]) => keys.map((k) => byKey.get(k)!) as Ayah[]
const textOf = (keys: AyahKey[]) => keys.flatMap((k) => byKey.get(k)!.words.map((w) => w.iml)).join(' ')

beforeEach(async () => {
  await _closeDb()
  globalThis.indexedDB = new IDBFactory()
})

function sabaqRunner(keys: AyahKey[]) {
  const portion = { from: keys[0], to: keys.at(-1)!, pages: [562], startedAt: T }
  return new StationRunner({ kind: 'sabaq', steps: sabaqSteps(keys, 1), minutes: 10, getAyat, today: () => T, meta, portion })
}
async function finishAll(r: StationRunner) {
  while (!r.finished) {
    if (r.current.type === 'listen') await r.listened()
    else await r.submit(textOf(r.current.ayat))
  }
}

test('sabaq steps for 3 ayat', () => {
  const s = sabaqSteps(['67:1', '67:2', '67:3'], 3)
  expect(s.slice(0, 3)).toEqual([
    { type: 'listen', ayat: ['67:1'], times: 3 },
    { type: 'recite', ayat: ['67:1'], hidden: false },
    { type: 'recite', ayat: ['67:1'], hidden: true },
  ])
  expect(s.filter((x) => x.type === 'recite' && x.ayat.length > 1).map((x) => x.ayat.length)).toEqual([2, 3])
  expect(s.at(-1)).toEqual({ type: 'recite', ayat: ['67:1', '67:2', '67:3'], hidden: true })
})
test('review steps: one hidden recitation per page, limited to learned range', () => {
  const s = reviewSteps([{ page: p562, range: { from: '67:1', to: '67:3' } }])
  expect(s).toEqual([{ type: 'recite', ayat: ['67:1', '67:2', '67:3'], hidden: true, page: 562 }])
})

test('empty recognition asks to retry and stores nothing', async () => {
  const r = sabaqRunner(['67:1'])
  await r.listened()
  expect(await r.submit('')).toBe('retry')
  expect(r.lastResult?.empty).toBe(true)
  expect(await repo.getMistakes()).toHaveLength(0)
})
test('errors are stored with ayah and word position', async () => {
  const r = sabaqRunner(['67:1'])
  await r.listened()
  const words = byKey.get('67:1')!.words.map((w) => w.iml)
  expect(await r.submit(words.slice(1).join(' '))).toBe('retry')
  expect(await repo.getMistakes()).toEqual([expect.objectContaining({ ayah: '67:1', wordPos: 1, status: 'missing', date: T })])
})
test('accept as correct removes stored mistakes and advances', async () => {
  const r = sabaqRunner(['67:1'])
  await r.listened()
  await r.submit('كلام خاطئ تماما')
  expect((await repo.getMistakes()).length).toBeGreaterThan(0)
  expect(await r.acceptAsCorrect()).toBe('next')
  expect(await repo.getMistakes()).toHaveLength(0)
})
test('successful sabaq promotes pages, clears portion, moves cursor, marks day', async () => {
  await repo.setPortion({ from: '67:1', to: '67:2', pages: [562], startedAt: T })
  const r = sabaqRunner(['67:1', '67:2'])
  await finishAll(r)
  expect(await repo.getPortion()).toBeNull()
  expect((await repo.getPages())[0]).toMatchObject({ page: 562, stage: 'sabqi', range: { from: '67:1', to: '67:2' } })
  expect((await repo.getSettings()).cursor).toBe('67:3')
  expect(await repo.getDays()).toEqual([{ date: T, done: ['sabaq'], minutes: 10 }])
})
test('failed final recitation keeps portion', async () => {
  await repo.setPortion({ from: '67:1', to: '67:1', pages: [562], startedAt: T })
  const r = sabaqRunner(['67:1'])
  await r.listened()
  await r.submit(textOf(['67:1'])) // sichtbar ok
  await r.submit('كلام خاطئ تماما') // verdeckt = Abschluss, mit Fehler
  expect(await r.advance()).toBe('done')
  expect(await repo.getPortion()).not.toBeNull()
  expect(await repo.getPages()).toHaveLength(0)
})
test('review updates page state per page', async () => {
  await repo.putPage({ page: 562, stage: 'manzil', learnedAt: '2026-09-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 1 })
  const r = new StationRunner({ kind: 'manzil', steps: reviewSteps([{ page: p562 }]), minutes: 10, getAyat, today: () => T, meta, pages: await repo.getPages() })
  await r.submit('كلام خاطئ تماما')
  await r.advance()
  const [p] = await repo.getPages()
  expect(p).toMatchObject({ recentErrors: [true], step: 0, nextDue: '2026-12-02' })
})
test('aborted station leaves earlier stations done', async () => {
  await repo.putPage({ page: 562, stage: 'manzil', learnedAt: '2026-09-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 1 })
  const m = new StationRunner({ kind: 'manzil', steps: reviewSteps([{ page: p562 }]), minutes: 10, getAyat, today: () => T, meta, pages: await repo.getPages() })
  await finishAll(m)
  const s = sabaqRunner(['67:1'])
  await s.listened() // dann App geschlossen
  expect((await repo.getDays())[0].done).toEqual(['manzil'])
})
test('extra practice (weak spot) does not count as a station', async () => {
  await repo.putPage({ page: 562, stage: 'manzil', learnedAt: '2026-09-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 1 })
  const r = new StationRunner({ kind: 'manzil', steps: reviewSteps([{ page: p562, range: { from: '67:1', to: '67:2' } }]), minutes: 0, getAyat, today: () => T, meta, pages: await repo.getPages(), countsAsStation: false })
  await finishAll(r)
  expect(await repo.getDays()).toHaveLength(0)
})

test('skipping a review step without checking leaves the page schedule untouched', async () => {
  const before = { page: 562, stage: 'manzil' as const, learnedAt: '2026-09-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 1 }
  await repo.putPage(before)
  const r = new StationRunner({ kind: 'manzil', steps: reviewSteps([{ page: p562 }]), minutes: 10, getAyat, today: () => T, meta, pages: await repo.getPages() })
  expect(await r.skipUnchecked()).toBe('done')
  expect((await repo.getPages())[0]).toEqual(before)
  expect((await repo.getDays())[0].done).toEqual(['manzil'])
})
test('skipping the final sabaq step does not count the portion as learned', async () => {
  await repo.setPortion({ from: '67:1', to: '67:1', pages: [562], startedAt: T })
  const r = sabaqRunner(['67:1'])
  await r.listened(); await r.skipUnchecked(); await r.skipUnchecked()
  expect(r.finished).toBe(true)
  expect(await repo.getPortion()).not.toBeNull()
})
