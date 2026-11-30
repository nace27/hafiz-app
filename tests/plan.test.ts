import { readFileSync } from 'node:fs'
import type { Ayah, Meta, PageData } from '../src/lib/quran/types'
import type { PageState } from '../src/lib/store/types'
import { DEFAULT_SETTINGS } from '../src/lib/store/types'
import { PARAMS } from '../src/lib/plan/params'
import { pickPortion } from '../src/lib/plan/portion'
import { pagesFromInitial, promoteLearned, reviewed, pageStatus, advanceCursor } from '../src/lib/plan/pages'
import { planDay } from '../src/lib/plan/day-plan'
import { streak } from '../src/lib/plan/streak'

const fx = <T>(p: string): T => JSON.parse(readFileSync(`tests/fixtures/${p}`, "utf8"))
const meta = fx<Meta>('meta.json')
const p562 = fx<PageData>('pages/562.json')
const T = '2026-11-29'

const page = (o: Partial<PageState>): PageState => ({
  page: 590, stage: 'manzil', learnedAt: '2026-09-01', lastReviewed: null, nextDue: T, recentErrors: [], step: 0, ...o,
})
const linesOf = (ayat: Ayah[]) => new Set(ayat.flatMap((a) => a.words.map((w) => `${a.page}:${w.line}`))).size

test('params are the spec values', () => {
  expect(PARAMS).toMatchObject({ portionMinLines: 5, portionMaxLines: 7, sabqiWindowDays: 30, minutesPerPage: 2.5 })
})

test('portion stops between 5 and 7 lines at ayah boundary', () => {
  const r = pickPortion(p562.ayat)
  const chosen = p562.ayat.slice(0, p562.ayat.findIndex((a) => a.key === r.to) + 1)
  expect(r.from).toBe('67:1')
  expect(linesOf(chosen)).toBeGreaterThanOrEqual(5)
  expect(linesOf(chosen)).toBeLessThanOrEqual(7)
  expect(r.lines).toBe(linesOf(chosen))
  expect(r.pages).toEqual([562])
})
test('a single long ayah is still one portion', () => {
  const long: Ayah = { ...p562.ayat[0], words: Array.from({ length: 90 }, (_, i) => ({ pos: i + 1, uth: 'x', iml: 'x', line: 1 + Math.floor(i / 9) })) }
  const r = pickPortion([long, p562.ayat[1]])
  expect([r.from, r.to]).toEqual([long.key, long.key])
})

test('initial pages become manzil, staggered', () => {
  const ps = pagesFromInitial([582, 583, 584, 585, 586], T)
  expect(ps.every((p) => p.stage === 'manzil')).toBe(true)
  expect(ps[0].nextDue).toBe(T)
  expect(ps[4].nextDue).toBe('2026-11-30')
})
test('promoteLearned puts portion pages into sabqi with learned range', () => {
  const ayat = p562.ayat.slice(0, 5)
  const ps = promoteLearned({ from: '67:1', to: '67:5', pages: [562], startedAt: T }, ayat, [], T)
  expect(ps).toEqual([expect.objectContaining({ page: 562, stage: 'sabqi', learnedAt: T, range: { from: '67:1', to: '67:5' } })])
})
test('promoteLearned extends an existing range on the same page', () => {
  const prev = page({ page: 562, stage: 'sabqi', range: { from: '67:1', to: '67:5' } })
  const ps = promoteLearned({ from: '67:6', to: '67:9', pages: [562], startedAt: T }, p562.ayat.slice(5, 9), [prev], T)
  expect(ps[0].range).toEqual({ from: '67:1', to: '67:9' })
})
test('sabqi moves to manzil after 30 days', () => {
  const p = reviewed(page({ stage: 'sabqi', learnedAt: '2026-10-30' }), false, T)
  expect(p.stage).toBe('manzil')
})
test('sabqi stays daily within 30 days', () => {
  const p = reviewed(page({ stage: 'sabqi', learnedAt: '2026-11-20' }), false, T)
  expect([p.stage, p.nextDue]).toEqual(['sabqi', '2026-11-30'])
})
test('manzil without error moves one interval step up', () => {
  const p = reviewed(page({ step: 1 }), false, T)
  expect([p.step, p.nextDue]).toEqual([2, '2026-12-13'])
})
test('error in manzil resets interval', () => {
  const p = reviewed(page({ step: 3 }), true, T)
  expect(p.nextDue).toBe('2026-12-02')
  expect(p.recentErrors).toEqual([true])
})
test('recentErrors keeps only last three', () => {
  expect(reviewed(page({ recentErrors: [true, true, false] }), false, T).recentErrors).toEqual([true, false, false])
})
test('pageStatus', () => {
  expect(pageStatus(page({ recentErrors: [true, false, true] }))).toBe('shaky')
  expect(pageStatus(page({}))).toBe('solid')
  expect(pageStatus(page({ stage: 'sabqi' }))).toBe('inProgress')
  expect(pageStatus(undefined, new Set([562]), 562)).toBe('inProgress')
  expect(pageStatus(undefined)).toBe('none')
})

test('cursor jumps from end of juz 29 to start of juz 28', () => {
  expect(advanceCursor('77:50', meta, new Set())).toBe('58:1')
})
test('cursor skips already known pages', () => {
  expect(advanceCursor('67:12', meta, new Set([563]))).toBe('67:27')
})
test('cursor moves to next ayah normally', () => {
  expect(advanceCursor('67:5', meta, new Set())).toBe('67:6')
})

test('30 minutes splits into three stations of 10', () => {
  const pages = [page({ page: 590 }), page({ page: 591 }), page({ page: 592 }), page({ page: 593 }), page({ page: 594 }), page({ page: 564, stage: 'sabqi', learnedAt: '2026-11-20' })]
  const plan = planDay(pages, { from: '67:1', to: '67:5', pages: [562], startedAt: T }, DEFAULT_SETTINGS, T)
  expect(plan.stations.map((s) => [s.kind, s.minutes])).toEqual([['manzil', 10], ['sabqi', 10], ['sabaq', 10]])
  expect(plan.stations[0].pages).toHaveLength(4)
})
test('manzil: shaky first, then oldest due, only due pages', () => {
  const pages = [
    page({ page: 600, nextDue: '2026-11-20' }),
    page({ page: 601, nextDue: '2026-11-28', recentErrors: [true, true] }),
    page({ page: 602, nextDue: '2026-12-05' }),
  ]
  expect(planDay(pages, null, DEFAULT_SETTINGS, T).stations[0].pages).toEqual([601, 600])
})
test('sabqi picks most recently learned first among due pages', () => {
  const pages = [1, 2, 3, 4, 5].map((i) => page({ page: 560 + i, stage: 'sabqi', learnedAt: `2026-11-2${i}` }))
  expect(planDay(pages, null, DEFAULT_SETTINGS, T).stations.find((s) => s.kind === 'sabqi')!.pages).toEqual([565, 564, 563, 562])
})
test('sabqi: older pages are spaced out but come back (not starved by new ones)', () => {
  const fresh = [1, 2, 3, 4].map((i) => page({ page: 560 + i, stage: 'sabqi', learnedAt: '2026-11-28', lastReviewed: '2026-11-28' }))
  const older = page({ page: 540, stage: 'sabqi', learnedAt: '2026-11-10', lastReviewed: '2026-11-25' }) // 19 Tage alt, seit 4 Tagen nicht dran
  const justDone = page({ page: 541, stage: 'sabqi', learnedAt: '2026-11-10', lastReviewed: '2026-11-28' }) // erst gestern
  const sab = planDay([...fresh, older, justDone], null, DEFAULT_SETTINGS, T).stations.find((s) => s.kind === 'sabqi')!.pages!
  expect(sab).toContain(540)
  expect(sab).not.toContain(541)
})
test('sabqi pages older than 30 days are handed to Festigen', () => {
  const aged = page({ page: 530, stage: 'sabqi', learnedAt: '2026-10-20', lastReviewed: '2026-11-20' })
  const plan = planDay([aged], null, DEFAULT_SETTINGS, T)
  expect(plan.stations.find((s) => s.kind === 'manzil')?.pages).toEqual([530])
  expect(plan.stations.find((s) => s.kind === 'sabqi')).toBeUndefined()
})
test('missed days do not pile up', () => {
  const overdue = Array.from({ length: 20 }, (_, i) => page({ page: 580 + i, nextDue: '2026-11-01' }))
  expect(planDay(overdue, null, DEFAULT_SETTINGS, T).stations.find((s) => s.kind === 'manzil')!.pages).toHaveLength(4)
})
test('empty stations are dropped, sabaq always stays', () => {
  expect(planDay([], null, DEFAULT_SETTINGS, T).stations.map((s) => s.kind)).toEqual(['sabaq'])
})

const days = (ds: string[]) => ds.map((date) => ({ date, done: ['manzil' as const], minutes: 10 }))
test('streak counts local days, tolerates today not done yet', () => {
  expect(streak(days(['2026-11-27', '2026-11-28']), T)).toBe(2)
  expect(streak(days(['2026-11-27', '2026-11-28', T]), T)).toBe(3)
  expect(streak(days(['2026-11-26', '2026-11-28']), T)).toBe(1)
  expect(streak([], T)).toBe(0)
})

import { initialPageStates, defaultStart, surasOfJuz } from '../src/lib/plan/initial'
test('initial: juz 30 known → 23 manzil pages, start at Al-Mulk', () => {
  const ps = initialPageStates(new Set([30]), new Set(), meta, T)
  expect(ps).toHaveLength(23)
  expect(ps.every((p) => p.stage === 'manzil' && !p.range)).toBe(true)
  expect(defaultStart(ps, meta)).toBe('67:1')
})
test('initial: Al-Mulk also known → page 564 only partly known, start at 68:1', () => {
  const ps = initialPageStates(new Set([30]), new Set([67]), meta, T)
  expect(ps.find((p) => p.page === 564)?.range).toEqual({ from: '67:27', to: '67:30' })
  expect(defaultStart(ps, meta)).toBe('68:1')
})
test('initial: suras of juz 30 start with An-Naba', () => {
  expect(surasOfJuz(30, meta)[0]).toBe(78)
})
import { nextStart } from '../src/lib/plan/initial'
test('nextStart skips a fully known juz 29 to juz 28', () => {
  const ps = initialPageStates(new Set([29, 30]), new Set(), meta, T)
  expect(nextStart('67:1', ps, meta)).toBe('58:1')
})
