import { ar } from './ar'
import { de } from './de'
import { langState } from './state.svelte'

export type Lang = 'ar' | 'de'
export type MessageKey = keyof typeof de

const messages: Record<Lang, Record<MessageKey, string>> = { ar, de }

export function setLang(l: Lang): void {
  langState.value = l
  if (typeof document !== 'undefined') {
    document.documentElement.lang = l
    document.documentElement.dir = dirOf(l)
  }
}

export function getLang(): Lang {
  return langState.value
}

export function dirOf(l: Lang): 'rtl' | 'ltr' {
  return l === 'ar' ? 'rtl' : 'ltr'
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  let s = messages[langState.value][key]
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}
