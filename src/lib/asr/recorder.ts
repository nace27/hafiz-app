export type MicError = 'denied' | 'unavailable'

export interface Recorder {
  start(): Promise<void>
  stop(): Promise<Blob>
  /** Object-URL der letzten Aufnahme (die vorige wird freigegeben). */
  lastUrl(): string | null
}

export function createRecorder(): Recorder {
  let rec: MediaRecorder | null = null
  let stream: MediaStream | null = null
  let chunks: Blob[] = []
  let url: string | null = null

  return {
    async start() {
      if (!navigator.mediaDevices?.getUserMedia) throw 'unavailable' satisfies MicError
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch (e) {
        const name = (e as DOMException)?.name
        throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable') satisfies MicError
      }
      chunks = []
      rec = new MediaRecorder(stream)
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.start()
    },
    stop() {
      return new Promise<Blob>((resolve) => {
        if (!rec) return resolve(new Blob())
        rec.onstop = () => {
          stream?.getTracks().forEach((t) => t.stop())
          const blob = new Blob(chunks, { type: rec?.mimeType || 'audio/webm' })
          if (url) URL.revokeObjectURL(url)
          url = URL.createObjectURL(blob)
          rec = null
          resolve(blob)
        }
        rec.stop()
      })
    },
    lastUrl: () => url,
  }
}
