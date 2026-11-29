// Vergleich: erkannter Vortrag gegen den richtigen Wortlaut (übernommen aus spike/compare.mjs).
// Die Fehlerart wird bewusst nicht benannt (im Test oft falsch erkannt): nur ok / missing / wrong.

const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
const SIM_THRESHOLD = 0.75

export function normalize(word: string): string {
  return word
    .replace(TASHKEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي]/g, '')
}

export function tokenize(text: string): string[] {
  return text.split(/\s+/).map(normalize).filter(Boolean)
}

function charSim(a: string, b: string): number {
  if (a === b) return 1
  const m = a.length, n = b.length
  if (!m || !n) return 0
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return 1 - prev[n] / Math.max(m, n)
}

export type WordStatus = 'ok' | 'missing' | 'wrong'

export interface CheckResult {
  empty: boolean
  perWord: WordStatus[]
  /** Indizes erwarteter Wörter, nach denen ein zusätzliches Wort kam (-1 = vor dem ersten) */
  extraAfter: number[]
  hasErrors: boolean
}

type Op = 'ok' | 'sub' | 'del' | 'ins'

export function checkRecitation(expectedIml: string[], heardText: string): CheckResult {
  const E = expectedIml.map(normalize)
  const H = tokenize(heardText)
  if (H.length === 0)
    return { empty: true, perWord: E.map(() => 'ok'), extraAfter: [], hasErrors: false }

  const m = E.length, n = H.length
  const cost: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  const back: Op[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill('ok'))
  for (let i = 1; i <= m; i++) { cost[i][0] = i; back[i][0] = 'del' }
  for (let j = 1; j <= n; j++) { cost[0][j] = j; back[0][j] = 'ins' }
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const same = charSim(E[i - 1], H[j - 1]) >= SIM_THRESHOLD
      const opts: [number, Op][] = [
        [cost[i - 1][j - 1] + (same ? 0 : 1), same ? 'ok' : 'sub'],
        [cost[i - 1][j] + 1, 'del'],
        [cost[i][j - 1] + 1, 'ins'],
      ]
      opts.sort((a, b) => a[0] - b[0])
      ;[cost[i][j], back[i][j]] = opts[0]
    }

  const perWord: WordStatus[] = E.map(() => 'ok')
  const extraAfter: number[] = []
  let i = m, j = n
  while (i > 0 || j > 0) {
    const op = back[i][j]
    if (op === 'ok' || op === 'sub') { if (op === 'sub') perWord[i - 1] = 'wrong'; i--; j-- }
    else if (op === 'del') { perWord[i - 1] = 'missing'; i-- }
    else { extraAfter.unshift(i - 1); j-- }
  }
  const hasErrors = extraAfter.length > 0 || perWord.some((s) => s !== 'ok')
  return { empty: false, perWord, extraAfter, hasErrors }
}
