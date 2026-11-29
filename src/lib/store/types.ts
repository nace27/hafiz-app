import type { Lang } from '../i18n'
import type { ThemeSetting } from '../theme'
import type { AyahKey } from '../quran/types'

export interface Settings {
  lang: Lang
  theme: ThemeSetting
  dailyMinutes: number
  listenRepeats: number
  /** nächster neuer Stoff */
  cursor: AyahKey
  onboarded: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'ar',
  theme: 'auto',
  dailyMinutes: 30,
  listenRepeats: 3,
  cursor: '67:1',
  onboarded: false,
}

export type PageStage = 'sabqi' | 'manzil'

export interface PageState {
  page: number
  stage: PageStage
  learnedAt: string
  lastReviewed: string | null
  nextDue: string
  /** letzte 3 Wiederholungen, neueste zuletzt; true = mit Fehlern */
  recentErrors: boolean[]
  /** Stufe im Manzil-Abstandsplan (Index in PARAMS.manzilIntervals) */
  step?: number
  /** gelernter Aya-Bereich, wenn nur ein Teil der Seite gelernt ist (fehlt = ganze Seite) */
  range?: { from: AyahKey; to: AyahKey }
}

export interface Portion { from: AyahKey; to: AyahKey; pages: number[]; startedAt: string }

export interface MistakeRecord { ayah: AyahKey; wordPos: number; date: string; status: 'missing' | 'wrong' }

export type StationKind = 'manzil' | 'sabqi' | 'sabaq'

export interface DayLog { date: string; done: StationKind[]; minutes: number }

export interface AllData {
  settings: Settings
  pages: PageState[]
  portion: Portion | null
  mistakes: MistakeRecord[]
  days: DayLog[]
}
