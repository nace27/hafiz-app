import { addDays, daysBetween } from '../date'
import { compareKeys, keyAfter, parseKey } from '../quran/data'
import type { Ayah, AyahKey, Meta } from '../quran/types'
import type { PageState, Portion } from '../store/types'
import { PARAMS } from './params'

export type PageStatus = 'none' | 'inProgress' | 'solid' | 'shaky'

export function pagesFromInitial(pages: number[], today: string): PageState[] {
  return pages.map((page, i) => ({
    page,
    stage: 'manzil',
    learnedAt: today,
    lastReviewed: null,
    nextDue: addDays(today, Math.floor(i / PARAMS.initialPagesPerDay)),
    recentErrors: [],
    step: PARAMS.initialManzilStep,
  }))
}

/** Seiten einer fehlerfrei gelernten Portion → Wiederholen (Sabqi), mit gelerntem Aya-Bereich je Seite. */
export function promoteLearned(portion: Portion, ayat: Ayah[], existing: PageState[], today: string): PageState[] {
  return portion.pages.map((page) => {
    const onPage = ayat.filter((a) => a.page === page).map((a) => a.key)
    const prev = existing.find((p) => p.page === page)
    let from = onPage[0], to = onPage[onPage.length - 1]
    if (prev?.range) {
      if (compareKeys(prev.range.from, from) < 0) from = prev.range.from
      if (compareKeys(prev.range.to, to) > 0) to = prev.range.to
    }
    const keepWhole = prev && !prev.range
    return {
      page,
      stage: 'sabqi',
      learnedAt: today,
      lastReviewed: today,
      nextDue: addDays(today, 1),
      recentErrors: prev?.recentErrors ?? [],
      step: 0,
      ...(keepWhole ? {} : { range: { from, to } }),
    }
  })
}

export function reviewed(p: PageState, hadErrors: boolean, today: string): PageState {
  const recentErrors = [...p.recentErrors, hadErrors].slice(-3)
  const base = { ...p, recentErrors, lastReviewed: today }
  if (p.stage === 'sabqi') {
    if (daysBetween(p.learnedAt, today) >= PARAMS.sabqiWindowDays)
      return { ...base, stage: 'manzil', step: 0, nextDue: addDays(today, PARAMS.manzilIntervals[0]) }
    return { ...base, nextDue: addDays(today, 1) }
  }
  const step = hadErrors ? 0 : Math.min((p.step ?? 0) + 1, PARAMS.manzilIntervals.length - 1)
  return { ...base, step, nextDue: addDays(today, PARAMS.manzilIntervals[step]) }
}

export function pageStatus(p: PageState | undefined, portionPages?: Set<number>, pageNo?: number): PageStatus {
  const n = p?.page ?? pageNo
  if (!p) return n !== undefined && portionPages?.has(n) ? 'inProgress' : 'none'
  if (p.recentErrors.filter(Boolean).length >= PARAMS.shakyThreshold) return 'shaky'
  if (p.stage === 'sabqi' || portionPages?.has(p.page)) return 'inProgress'
  return 'solid'
}

export function juzOf(k: AyahKey, meta: Meta): number {
  for (let j = 30; j >= 1; j--) if (compareKeys(meta.juzStart[j], k) <= 0) return j
  return 1
}

export function pageOf(k: AyahKey, meta: Meta): number {
  const [s, a] = parseKey(k)
  return meta.ayahPage[s - 1][a - 1]
}

/**
 * Nächster neuer Stoff nach `after`: der Reihe nach im Juz; am Juz-Ende zum Anfang des vorherigen Juz
 * (29 → 28 → …; nach Juz 1 das höchste Juz, das noch nicht gelernt ist). Seiten in `known` werden übersprungen.
 * null = nichts mehr zu lernen.
 */
export function advanceCursor(after: AyahKey, meta: Meta, known: Set<number>): AyahKey | null {
  const startJuz = juzOf(after, meta)
  let juz = startJuz
  let k: AyahKey | null = keyAfter(after, meta)
  const visitedJuz = new Set<number>()
  for (let guard = 0; guard < 7000; guard++) {
    if (!k || juzOf(k, meta) !== juz) {
      visitedJuz.add(juz)
      const candidates = [...Array.from({ length: juz - 1 }, (_, i) => juz - 1 - i), ...Array.from({ length: 30 }, (_, i) => 30 - i)]
      const nextJuz = candidates.find((j) => !visitedJuz.has(j))
      if (!nextJuz) return null
      juz = nextJuz
      k = meta.juzStart[juz]
      continue
    }
    if (!known.has(pageOf(k, meta))) return k
    k = keyAfter(k, meta)
  }
  return null
}
