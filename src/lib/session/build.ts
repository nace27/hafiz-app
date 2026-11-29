import { getAyah, keyAfter, loadMeta, loadPage } from '../quran/data'
import { PARAMS } from '../plan/params'
import type { AyahKey, Meta } from '../quran/types'
import { juzOf } from '../plan/pages'
import { pickPortion } from '../plan/portion'
import { isKnown, nextStart } from '../plan/initial'
import type { Station } from '../plan/day-plan'
import { repo } from '../store/repo'
import type { PageState, Portion, Settings } from '../store/types'
import { reviewSteps, sabaqSteps, type Step } from './steps'

export function portionKeys(p: Portion, meta: Meta): AyahKey[] {
  const keys: AyahKey[] = []
  let k: AyahKey | null = p.from
  while (k) {
    keys.push(k)
    if (k === p.to) break
    k = keyAfter(k, meta)
  }
  return keys
}

/** Legt die nächste Neu-lernen-Portion an, falls keine aktiv ist (innerhalb des Juz, ohne bereits gelernte Seiten). */
export async function ensurePortion(settings: Settings, pages: PageState[], date: string): Promise<Portion | null> {
  const existing = await repo.getPortion()
  if (existing) return existing
  const meta = await loadMeta()
  const byPage = new Map(pages.map((p) => [p.page, p]))
  const start = nextStart(settings.cursor, pages, meta)
  if (!start) return null
  const juz = juzOf(start, meta)
  // Ayat einzeln laden, bis sicher mehr Zeilen als für eine Portion nötig vorliegen
  const usable = []
  const lines = new Set<string>()
  let k: AyahKey | null = start
  while (k && lines.size <= PARAMS.portionMaxLines) {
    const a = await getAyah(k)
    if (a.juz !== juz || isKnown(k, byPage, meta)) break
    usable.push(a)
    a.words.forEach((w) => lines.add(`${a.page}:${w.line}`))
    k = keyAfter(k, meta)
  }
  if (!usable.length) return null
  const pick = pickPortion(usable)
  const portion: Portion = { from: pick.from, to: pick.to, pages: pick.pages, startedAt: date }
  await repo.setPortion(portion)
  return portion
}

export async function stationSteps(station: Station, pages: PageState[], settings: Settings): Promise<Step[]> {
  if (station.kind === 'sabaq') {
    if (!station.portion) return []
    return sabaqSteps(portionKeys(station.portion, await loadMeta()), settings.listenRepeats)
  }
  const items = await Promise.all(
    (station.pages ?? []).map(async (n) => ({ page: await loadPage(n), range: pages.find((p) => p.page === n)?.range })),
  )
  return reviewSteps(items)
}
