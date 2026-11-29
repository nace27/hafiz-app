import { readFileSync } from 'node:fs'
import { loadPage, loadMeta, ayahLines, nextAyahs, compareKeys, _resetCache } from '../src/lib/quran/data'

const fixture = (p: string) => JSON.parse(readFileSync(`tests/fixtures/${p}`, "utf8"))

beforeEach(() => {
  _resetCache()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const m = url.match(/data\/(pages\/\d+\.json|meta\.json)$/)
    if (!m) throw new Error('unexpected url ' + url)
    return { ok: true, json: async () => fixture(m[1]) }
  }))
})

test('page 562 starts with 67:1 in juz 29', async () => {
  const p = await loadPage(562)
  expect(p.ayat[0].key).toBe('67:1')
  expect(p.juz).toBe(29)
  expect(p.ayat[0].words[0].line).toBe(3)
})
test('loadPage fetches from base url with three-digit name', async () => {
  await loadPage(562)
  expect((fetch as any).mock.calls[0][0]).toMatch(/\/data\/pages\/562\.json$/)
})
test('loadPage caches', async () => {
  await loadPage(562); await loadPage(562)
  expect((fetch as any).mock.calls.length).toBe(1)
})
test('ayahLines counts distinct lines', async () => {
  const a = (await loadPage(562)).ayat[0]
  const lines = ayahLines(a)
  expect(lines.every((l) => l.page === 562)).toBe(true)
  expect(new Set(lines.map((l) => l.line)).size).toBe(lines.length)
})
test('nextAyahs stops at end of Quran', async () => {
  const xs = await nextAyahs('114:5', 5)
  expect(xs.map((a) => a.key)).toEqual(['114:5', '114:6'])
})
test('nextAyahs crosses into the next page', async () => {
  const meta = await loadMeta()
  const last562 = (await loadPage(562)).ayat.at(-1)!
  expect(meta.ayahPage[66][last562.aya - 1]).toBe(562)
  const xs = await nextAyahs(last562.key, 2).catch((e) => e)
  // Seite 563 ist keine Fixture: der Abruf darf versucht werden
  expect(String(xs)).toMatch(/563/)
})
test('compareKeys orders numerically', () => {
  expect(compareKeys('2:10', '10:1')).toBeLessThan(0)
  expect(compareKeys('2:10', '2:9')).toBeGreaterThan(0)
  expect(compareKeys('5:5', '5:5')).toBe(0)
})
