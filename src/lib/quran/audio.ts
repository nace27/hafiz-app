const p3 = (n: number) => String(n).padStart(3, '0')

export const ayahAudioUrl = (sura: number, aya: number) =>
  `https://everyayah.com/data/Alafasy_128kbps/${p3(sura)}${p3(aya)}.mp3`

export const wordAudioUrl = (sura: number, aya: number, pos: number) =>
  `https://audio.qurancdn.com/wbw/${p3(sura)}_${p3(aya)}_${p3(pos)}.mp3`

let current: HTMLAudioElement | null = null

/** Spielt die Dateien nacheinander; ein neuer Aufruf stoppt den vorigen. */
export function playSequence(urls: string[]): Promise<void> {
  current?.pause()
  return new Promise((resolve) => {
    let i = 0
    const playNext = () => {
      if (i >= urls.length) { current = null; return resolve() }
      const a = new Audio(urls[i++])
      current = a
      a.onended = playNext
      a.onerror = playNext
      a.play().catch(() => resolve())
    }
    playNext()
  })
}

export function stopAudio(): void {
  current?.pause()
  current = null
}
