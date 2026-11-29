import type { PageState, Portion, Settings, StationKind } from '../store/types'
import { PARAMS } from './params'
import { pageStatus } from './pages'

export interface Station { kind: StationKind; minutes: number; pages?: number[]; portion?: Portion | null }
export interface DayPlan { date: string; stations: Station[] }

export function planDay(pages: PageState[], portion: Portion | null, settings: Settings, today: string): DayPlan {
  const minutes = Math.round(settings.dailyMinutes / 3)
  const budget = Math.max(1, Math.floor(minutes / PARAMS.minutesPerPage))

  const manzil = pages
    .filter((p) => p.stage === 'manzil' && p.nextDue <= today)
    .sort((a, b) =>
      Number(pageStatus(b) === 'shaky') - Number(pageStatus(a) === 'shaky') ||
      a.nextDue.localeCompare(b.nextDue) || a.page - b.page)
    .slice(0, budget)
    .map((p) => p.page)

  const sabqi = pages
    .filter((p) => p.stage === 'sabqi')
    .sort((a, b) => b.learnedAt.localeCompare(a.learnedAt) || (a.lastReviewed ?? '').localeCompare(b.lastReviewed ?? '') || a.page - b.page)
    .slice(0, budget)
    .map((p) => p.page)

  const stations: Station[] = []
  if (manzil.length) stations.push({ kind: 'manzil', minutes, pages: manzil })
  if (sabqi.length) stations.push({ kind: 'sabqi', minutes, pages: sabqi })
  stations.push({ kind: 'sabaq', minutes, portion })
  return { date: today, stations }
}
