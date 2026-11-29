import { compareKeys, keyAfter } from '../quran/data'
import type { AyahKey, Meta } from '../quran/types'
import type { PageState } from '../store/types'
import { advanceCursor, juzOf, pageOf, pagesFromInitial } from './pages'

export function juzPages(j: number, meta: Meta): number[] {
  const start = meta.juzStartPage[j]
  const end = j < 30 ? meta.juzStartPage[j + 1] - 1 : 604
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

/** Suren, die in einem Juz beginnen */
export function surasOfJuz(j: number, meta: Meta): number[] {
  const pages = new Set(juzPages(j, meta))
  return meta.suras.filter((s) => pages.has(s.pages[0])).map((s) => s.n)
}

function* allKeys(meta: Meta): Generator<AyahKey> {
  for (const s of meta.suras) for (let a = 1; a <= s.ayat; a++) yield `${s.n}:${a}`
}

/** Bereits gelernter Stoff beim ersten Start → Festigen; angebrochene Seiten bekommen einen Aya-Bereich. */
export function initialPageStates(juz: Set<number>, suras: Set<number>, meta: Meta, today: string): PageState[] {
  const perPage = new Map<number, { all: AyahKey[]; known: AyahKey[] }>()
  for (const k of allKeys(meta)) {
    const p = pageOf(k, meta)
    const e = perPage.get(p) ?? { all: [], known: [] }
    e.all.push(k)
    if (juz.has(juzOf(k, meta)) || suras.has(Number(k.split(':')[0]))) e.known.push(k)
    perPage.set(p, e)
  }
  const pages = [...perPage.entries()].filter(([, e]) => e.known.length).sort((a, b) => a[0] - b[0])
  const states = pagesFromInitial(pages.map(([p]) => p), today)
  return states.map((st, i) => {
    const e = pages[i][1]
    return e.known.length === e.all.length ? st : { ...st, range: { from: e.known[0], to: e.known[e.known.length - 1] } }
  })
}

export function isKnown(k: AyahKey, byPage: Map<number, PageState>, meta: Meta): boolean {
  const p = byPage.get(pageOf(k, meta))
  if (!p) return false
  if (!p.range) return true
  return compareKeys(k, p.range.from) >= 0 && compareKeys(k, p.range.to) <= 0
}

/** Erste noch nicht gelernte Aya ab `start` innerhalb seines Juz (null, wenn der Rest des Juz sitzt). */
export function firstUnknownInJuz(start: AyahKey, pages: PageState[], meta: Meta): AyahKey | null {
  const byPage = new Map(pages.map((p) => [p.page, p]))
  const juz = juzOf(start, meta)
  let k: AyahKey | null = start
  while (k && juzOf(k, meta) === juz) {
    if (!isKnown(k, byPage, meta)) return k
    k = keyAfter(k, meta)
  }
  return null
}

/** Vorschlag: erste ungelernte Aya im höchsten Juz, das noch nicht ganz sitzt. */
export function defaultStart(pages: PageState[], meta: Meta): AyahKey {
  for (let j = 30; j >= 1; j--) {
    const k = firstUnknownInJuz(meta.juzStart[j], pages, meta)
    if (k) return k
  }
  return meta.juzStart[30]
}

function lastKeyOfJuz(j: number, meta: Meta): AyahKey {
  if (j === 30) return '114:6'
  const [s, a] = meta.juzStart[j + 1].split(':').map(Number)
  return a > 1 ? `${s}:${a - 1}` : `${s - 1}:${meta.suras[s - 2].ayat}`
}

/** Nächster ungelernter Stoff ab dem Cursor; springt bei fertigem Juz ins vorherige. null = alles gelernt. */
export function nextStart(cursor: AyahKey, pages: PageState[], meta: Meta): AyahKey | null {
  let k: AyahKey | null = cursor
  for (let guard = 0; guard < 31 && k; guard++) {
    const u = firstUnknownInJuz(k, pages, meta)
    if (u) return u
    k = advanceCursor(lastKeyOfJuz(juzOf(k, meta), meta), meta, new Set())
  }
  return null
}
