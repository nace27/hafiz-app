import { compareKeys } from '../quran/data'
import type { AyahKey, PageData } from '../quran/types'

export type Step =
  | { type: 'listen'; ayat: AyahKey[]; times: number }
  | { type: 'recite'; ayat: AyahKey[]; hidden: boolean; page?: number }

/** Neu lernen: je Aya anhören, mit Text, ohne Text; dann verketten (1–2, 1–3 …); die letzte Kette ist der Abschlussvortrag. */
export function sabaqSteps(ayat: AyahKey[], listenRepeats: number): Step[] {
  const steps: Step[] = []
  for (const a of ayat) {
    steps.push({ type: 'listen', ayat: [a], times: listenRepeats })
    steps.push({ type: 'recite', ayat: [a], hidden: false })
    steps.push({ type: 'recite', ayat: [a], hidden: true })
  }
  for (let i = 2; i <= ayat.length; i++) steps.push({ type: 'recite', ayat: ayat.slice(0, i), hidden: true })
  return steps
}

/** Wiederholen/Festigen: je Seite ein Vortrag ohne Text (nur der gelernte Bereich). */
export function reviewSteps(items: { page: PageData; range?: { from: AyahKey; to: AyahKey } }[]): Step[] {
  return items.map(({ page, range }) => ({
    type: 'recite' as const,
    hidden: true,
    page: page.page,
    ayat: page.ayat
      .map((a) => a.key)
      .filter((k) => !range || (compareKeys(k, range.from) >= 0 && compareKeys(k, range.to) <= 0)),
  }))
}
