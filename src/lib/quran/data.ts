import type { Ayah, AyahKey, Meta, PageData } from './types'

const base = () => (import.meta.env?.BASE_URL ?? '/')
const pageCache = new Map<number, Promise<PageData>>()
let metaCache: Promise<Meta> | null = null

export function _resetCache(): void {
  pageCache.clear()
  metaCache = null
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(base() + path)
  if (!r.ok) throw new Error(`Laden fehlgeschlagen: ${path}`)
  return r.json() as Promise<T>
}

export function loadMeta(): Promise<Meta> {
  metaCache ??= getJson<Meta>('data/meta.json').catch((e) => { metaCache = null; throw e })
  return metaCache
}

export function loadPage(n: number): Promise<PageData> {
  let p = pageCache.get(n)
  if (!p) {
    p = getJson<PageData>(`data/pages/${String(n).padStart(3, '0')}.json`)
    p.catch(() => pageCache.delete(n))
    pageCache.set(n, p)
  }
  return p
}

export function parseKey(k: AyahKey): [number, number] {
  const [s, a] = k.split(':').map(Number)
  return [s, a]
}

export function compareKeys(a: AyahKey, b: AyahKey): number {
  const [s1, a1] = parseKey(a)
  const [s2, a2] = parseKey(b)
  return s1 - s2 || a1 - a2
}

export function ayahLines(a: Ayah): { page: number; line: number }[] {
  const seen = new Set<number>()
  const out: { page: number; line: number }[] = []
  for (const w of a.words) if (!seen.has(w.line)) { seen.add(w.line); out.push({ page: a.page, line: w.line }) }
  return out
}

/** Nächste Aya im Mushaf (über Suren hinweg), null am Ende. */
export function keyAfter(k: AyahKey, meta: Meta): AyahKey | null {
  const [s, a] = parseKey(k)
  if (a < meta.suras[s - 1].ayat) return `${s}:${a + 1}`
  if (s < 114) return `${s + 1}:1`
  return null
}

export async function getAyah(k: AyahKey): Promise<Ayah> {
  const meta = await loadMeta()
  const [s, a] = parseKey(k)
  const page = await loadPage(meta.ayahPage[s - 1][a - 1])
  const found = page.ayat.find((x) => x.key === k)
  if (!found) throw new Error(`Aya ${k} nicht auf Seite ${page.page}`)
  return found
}

export async function nextAyahs(from: AyahKey, count: number): Promise<Ayah[]> {
  const meta = await loadMeta()
  const out: Ayah[] = []
  let k: AyahKey | null = from
  while (k && out.length < count) {
    out.push(await getAyah(k))
    k = keyAfter(k, meta)
  }
  return out
}
