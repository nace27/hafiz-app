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

function validData(d: unknown): d is AllData {
  const x = d as AllData
  return !!x && typeof x === 'object' &&
    !!x.settings && typeof x.settings === 'object' &&
    Array.isArray(x.pages) && Array.isArray(x.mistakes) && Array.isArray(x.days) &&
    (x.portion === null || x.portion === undefined || typeof x.portion === 'object')
}

export async function readBackup(file: File): Promise<BackupRead> {
  let parsed: { app?: string; version?: number; exportedAt?: string; data?: unknown }
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    return { ok: false, reason: 'broken' }
  }
  if (!parsed || parsed.app !== 'hafiz-app') return { ok: false, reason: 'notBackup' }
  if (typeof parsed.version !== 'number' || parsed.version > BACKUP_VERSION) return { ok: false, reason: 'newerVersion' }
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
