import { repo } from './store/repo'
import type { AllData } from './store/types'

export const BACKUP_VERSION = 1

export type BackupRead =
  | { ok: true; summary: { pages: number; days: number; exportedAt: string }; data: AllData }
  | { ok: false; reason: 'notBackup' | 'newerVersion' | 'broken' }

export const backupFileName = (date: string) => `hafiz-sicherung-${date}.json`

export async function exportBackup(): Promise<Blob> {
  const payload = { app: 'hafiz-app', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: await repo.dumpAll() }
  return new Blob([JSON.stringify(payload)], { type: 'application/json' })
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const KEY = /^\d{1,3}:\d{1,3}$/
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

function validPage(p: unknown): boolean {
  if (!isObj(p)) return false
  const okRange = p.range === undefined || (isObj(p.range) && KEY.test(String(p.range.from)) && KEY.test(String(p.range.to)))
  return Number.isInteger(p.page) && (p.page as number) >= 1 && (p.page as number) <= 604 &&
    (p.stage === 'sabqi' || p.stage === 'manzil') && DATE.test(String(p.learnedAt)) && DATE.test(String(p.nextDue)) &&
    (p.lastReviewed === null || DATE.test(String(p.lastReviewed))) && Array.isArray(p.recentErrors) && okRange
}

function validData(d: unknown): d is AllData {
  if (!isObj(d) || !isObj(d.settings)) return false
  const s = d.settings
  if (s.cursor !== undefined && !KEY.test(String(s.cursor))) return false
  if (!Array.isArray(d.pages) || !d.pages.every(validPage)) return false
  if (!Array.isArray(d.days) || !d.days.every((x) => isObj(x) && DATE.test(String(x.date)) && Array.isArray(x.done))) return false
  if (!Array.isArray(d.mistakes) || !d.mistakes.every((m) => isObj(m) && KEY.test(String(m.ayah)) && DATE.test(String(m.date)))) return false
  const pt = d.portion
  return pt === null || pt === undefined || (isObj(pt) && KEY.test(String(pt.from)) && KEY.test(String(pt.to)) && Array.isArray(pt.pages))
}

export async function readBackup(file: File): Promise<BackupRead> {
  let parsed: { app?: string; version?: number; exportedAt?: string; data?: unknown }
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    return { ok: false, reason: 'broken' }
  }
  if (!parsed || parsed.app !== 'hafiz-app' || typeof parsed.version !== 'number') return { ok: false, reason: 'notBackup' }
  if (parsed.version > BACKUP_VERSION) return { ok: false, reason: 'newerVersion' }
  if (!validData(parsed.data)) return { ok: false, reason: 'broken' }
  const data = { ...parsed.data, portion: parsed.data.portion ?? null }
  return { ok: true, summary: { pages: data.pages.length, days: data.days.length, exportedAt: parsed.exportedAt ?? '' }, data }
}

/** Über das Teilen-Menü (Handy) oder als Download (Computer). */
export async function shareOrDownload(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: 'application/json' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file] }); return } catch { /* abgebrochen → Download */ }
  }
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
