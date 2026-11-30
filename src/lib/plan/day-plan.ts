import { daysBetween } from '../date'
import type { PageState, Portion, Settings, StationKind } from '../store/types'
import { PARAMS } from './params'
import { pageStatus } from './pages'

export interface Station { kind: StationKind; minutes: number; pages?: number[]; portion?: Portion | null }
export interface DayPlan { date: string; stations: Station[] }

export function planDay(pages: PageState[], portion: Portion | null, settings: Settings, today: string): DayPlan {
  const minutes = Math.round(settings.dailyMinutes / 3)
  const budget = Math.max(1, Math.floor(minutes / PARAMS.minutesPerPage))

  const age = (p: PageState) => daysBetween(p.learnedAt, today)
  // Sabqi-Seiten, die älter als das Fenster sind, gehen ins Festigen (reviewed() stellt sie dort um)
  const aged = (p: PageState) => p.stage === 'sabqi' && age(p) >= PARAMS.sabqiWindowDays
  const gap = (p: PageState) => PARAMS.sabqiGaps.filter(([from]) => age(p) >= from).at(-1)![1]
  const overdue = (p: PageState) => daysBetween(p.lastReviewed ?? p.learnedAt, today) - gap(p)

  const manzil = pages
    .filter((p) => (p.stage === 'manzil' && p.nextDue <= today) || aged(p))
    .sort((a, b) =>
      Number(pageStatus(b) === 'shaky') - Number(pageStatus(a) === 'shaky') ||
      a.nextDue.localeCompare(b.nextDue) || a.page - b.page)
    .slice(0, budget)
    .map((p) => p.page)

  // Sabqi: neue Seiten täglich, ältere seltener; überfällige zuerst, sonst die neuesten
  const sabqi = pages
    .filter((p) => p.stage === 'sabqi' && !aged(p) && (p.lastReviewed === null || overdue(p) >= 0))
    .sort((a, b) =>
      Number(overdue(b) > 0) - Number(overdue(a) > 0) ||
      b.learnedAt.localeCompare(a.learnedAt) || (a.lastReviewed ?? '').localeCompare(b.lastReviewed ?? '') || a.page - b.page)
    .slice(0, budget)
    .map((p) => p.page)

  const stations: Station[] = []
  if (manzil.length) stations.push({ kind: 'manzil', minutes, pages: manzil })
  if (sabqi.length) stations.push({ kind: 'sabqi', minutes, pages: sabqi })
  stations.push({ kind: 'sabaq', minutes, portion })
  return { date: today, stations }
}
