export type ThemeSetting = 'auto' | 'light' | 'dark'

export function resolveTheme(s: ThemeSetting, prefersDark: boolean): 'light' | 'dark' {
  if (s === 'auto') return prefersDark ? 'dark' : 'light'
  return s
}

let stopListening: (() => void) | null = null

export function applyTheme(s: ThemeSetting): void {
  stopListening?.()
  stopListening = null
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null
  const set = () => { document.documentElement.dataset.theme = resolveTheme(s, mq?.matches ?? false) }
  set()
  if (s === 'auto' && mq) {
    mq.addEventListener('change', set)
    stopListening = () => mq.removeEventListener('change', set)
  }
}
