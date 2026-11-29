import type { Ayah, AyahKey } from '../quran/types'
import { PARAMS } from './params'

export interface PortionPick { from: AyahKey; to: AyahKey; pages: number[]; lines: number }

const lineIds = (a: Ayah) => a.words.map((w) => `${a.page}:${w.line}`)

/** Neue Portion: ab der ersten Aya, bis ≥ 5 Zeilen; nie über 7 Zeilen, außer eine einzelne Aya ist länger. */
export function pickPortion(upcoming: Ayah[]): PortionPick {
  if (!upcoming.length) throw new Error('Keine Ayat übrig')
  const lines = new Set<string>()
  const chosen: Ayah[] = []
  for (const a of upcoming) {
    const next = new Set([...lines, ...lineIds(a)])
    if (chosen.length > 0 && next.size > PARAMS.portionMaxLines) break
    chosen.push(a)
    next.forEach((l) => lines.add(l))
    if (lines.size >= PARAMS.portionMinLines) break
  }
  return {
    from: chosen[0].key,
    to: chosen[chosen.length - 1].key,
    pages: [...new Set(chosen.map((a) => a.page))],
    lines: lines.size,
  }
}
