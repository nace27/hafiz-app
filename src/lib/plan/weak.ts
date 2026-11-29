import { addDays } from '../date'
import { parseKey } from '../quran/data'
import type { AyahKey } from '../quran/types'
import type { MistakeRecord } from '../store/types'

export interface WeakSpot { sura: number; from: AyahKey; to: AyahKey; count: number }

/** Stellen mit den meisten Fehlern der letzten 14 Tage; nahe Ayat (Abstand ≤ 2) werden zusammengefasst. Top 3. */
export function weakSpots(mistakes: MistakeRecord[], today: string, days = 14, top = 3): WeakSpot[] {
  const since = addDays(today, -days)
  const counts = new Map<AyahKey, number>()
  for (const m of mistakes) if (m.date >= since) counts.set(m.ayah, (counts.get(m.ayah) ?? 0) + 1)
  const keys = [...counts.keys()].map(parseKey).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const spots: { sura: number; a: number; b: number; count: number }[] = []
  for (const [s, a] of keys) {
    const last = spots.at(-1)
    const c = counts.get(`${s}:${a}`)!
    if (last && last.sura === s && a <= last.b + 2) { last.b = a; last.count += c }
    else spots.push({ sura: s, a, b: a, count: c })
  }
  return spots
    .sort((x, y) => y.count - x.count || x.sura - y.sura || x.a - y.a)
    .slice(0, top)
    .map((x) => ({ sura: x.sura, from: `${x.sura}:${x.a}`, to: `${x.sura}:${x.b}`, count: x.count }))
}
