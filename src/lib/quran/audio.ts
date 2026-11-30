const p3 = (n: number) => String(n).padStart(3, '0')

export const ayahAudioUrl = (sura: number, aya: number) =>
  `https://everyayah.com/data/Alafasy_128kbps/${p3(sura)}${p3(aya)}.mp3`

export const wordAudioUrl = (sura: number, aya: number, pos: number) =>
  `https://audio.qurancdn.com/wbw/${p3(sura)}_${p3(aya)}_${p3(pos)}.mp3`

// Ein Audio-Element für alles (iOS erlaubt Wiedergabe so zuverlässiger nach einem Tippen).
let player: HTMLAudioElement | null = null
let token = 0
let lastBlobUrl: string | null = null
let unlocked = false
// Kurzes stilles WAV: wird beim ersten Tippen sofort gespielt, damit iOS das Element für später freigibt.
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='

export function _resetAudio(): void {
  player = null
  unlocked = false
  token = 0
}

/** Holt die Datei per fetch (CORS → der Service Worker kann sie normal zwischenspeichern) und gibt eine Blob-URL zurück. */
async function toPlayable(url: string): Promise<string> {
  if (url.startsWith('blob:')) return url
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Audio ${r.status}`)
  if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl)
  lastBlobUrl = URL.createObjectURL(await r.blob())
  return lastBlobUrl
}

/** Spielt die Dateien nacheinander; ein neuer Aufruf stoppt den vorigen. true = alles abgespielt. */
export async function playSequence(urls: string[]): Promise<boolean> {
  const my = ++token
  player?.pause()
  player ??= new Audio()
  const a = player
  if (!unlocked) {
    unlocked = true
    a.src = SILENT
    a.play().catch(() => {})
  }
  for (const url of urls) {
    try {
      const src = await toPlayable(url)
      if (my !== token) return false
      a.src = src
      await new Promise<void>((resolve, reject) => {
        a.onended = () => resolve()
        a.onerror = () => reject(new Error('Wiedergabe fehlgeschlagen'))
        a.play().catch(reject)
      })
      if (my !== token) return false
    } catch {
      return false
    }
  }
  return true
}

export function stopAudio(): void {
  token++
  player?.pause()
}
