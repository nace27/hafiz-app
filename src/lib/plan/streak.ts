import { addDays } from '../date'
import type { DayLog } from '../store/types'

/** Tage in Folge mit mindestens einer erledigten Station; heute zählt mit, ist aber noch nicht nötig. */
export function streak(days: DayLog[], today: string): number {
  const active = new Set(days.filter((d) => d.done.length > 0).map((d) => d.date))
  let d = active.has(today) ? today : addDays(today, -1)
  let n = 0
  while (active.has(d)) { n++; d = addDays(d, -1) }
  return n
}
