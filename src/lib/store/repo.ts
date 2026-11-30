import { db, closeDb } from './db'
import { DEFAULT_SETTINGS, type AllData, type MistakeRecord, type PageState, type Portion, type Settings, type StationKind } from './types'

export const _closeDb = closeDb

/** Reine Daten: Svelte-$state-Proxies lassen sich nicht in IndexedDB ablegen. */
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

function assertValid(d: AllData): void {
  const ok =
    d && typeof d === 'object' &&
    d.settings && typeof d.settings === 'object' &&
    Array.isArray(d.pages) && Array.isArray(d.mistakes) && Array.isArray(d.days) &&
    (d.portion === null || typeof d.portion === 'object')
  if (!ok) throw new Error('Ungültige Daten')
}

export const repo = {
  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...((await (await db()).get('settings', 'settings')) ?? {}) }
  },
  async saveSettings(p: Partial<Settings>): Promise<Settings> {
    const next = plain({ ...(await this.getSettings()), ...p })
    await (await db()).put('settings', next, 'settings')
    return next
  },
  async getPages(): Promise<PageState[]> {
    return (await db()).getAll('pages')
  },
  async putPage(p: PageState): Promise<void> {
    await (await db()).put('pages', plain(p))
  },
  async putPages(ps: PageState[]): Promise<void> {
    const tx = (await db()).transaction('pages', 'readwrite')
    await Promise.all([...plain(ps).map((p) => tx.store.put(p)), tx.done])
  },
  async getPortion(): Promise<Portion | null> {
    return (await (await db()).get('portion', 'active')) ?? null
  },
  async setPortion(p: Portion | null): Promise<void> {
    const d = await db()
    if (p) await d.put('portion', plain(p), 'active')
    else await d.delete('portion', 'active')
  },
  /** Gibt die vergebenen Schlüssel zurück (zum Zurücknehmen bei „Das war richtig“). */
  async addMistakes(ms: MistakeRecord[]): Promise<number[]> {
    const tx = (await db()).transaction('mistakes', 'readwrite')
    const ids = await Promise.all(plain(ms).map((m) => tx.store.add(m)))
    await tx.done
    return ids as number[]
  },
  async removeMistakes(ids: number[]): Promise<void> {
    const tx = (await db()).transaction('mistakes', 'readwrite')
    await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done])
  },
  async getMistakes(since?: string): Promise<MistakeRecord[]> {
    const d = await db()
    return since ? d.getAllFromIndex('mistakes', 'date', IDBKeyRange.lowerBound(since)) : d.getAll('mistakes')
  },
  async getDays() {
    return (await db()).getAll('days')
  },
  async markStationDone(date: string, kind: StationKind, minutes: number): Promise<void> {
    const tx = (await db()).transaction('days', 'readwrite')
    const day = (await tx.store.get(date)) ?? { date, done: [], minutes: 0 }
    if (!day.done.includes(kind)) {
      day.done.push(kind)
      day.minutes += minutes
    }
    await tx.store.put(day)
    await tx.done
  },
  async dumpAll(): Promise<AllData> {
    return {
      settings: await this.getSettings(),
      pages: await this.getPages(),
      portion: await this.getPortion(),
      mistakes: await this.getMistakes(),
      days: await this.getDays(),
    }
  },
  async replaceAll(input: AllData): Promise<void> {
    assertValid(input)
    const data = plain(input)
    const d = await db()
    const tx = d.transaction(['settings', 'pages', 'portion', 'mistakes', 'days'], 'readwrite')
    try {
      await Promise.all([
        tx.objectStore('settings').clear(), tx.objectStore('pages').clear(), tx.objectStore('portion').clear(),
        tx.objectStore('mistakes').clear(), tx.objectStore('days').clear(),
      ])
      await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...data.settings }, 'settings')
      for (const p of data.pages) await tx.objectStore('pages').put(p)
      if (data.portion) await tx.objectStore('portion').put(data.portion, 'active')
      for (const m of data.mistakes) await tx.objectStore('mistakes').add(m)
      for (const day of data.days) await tx.objectStore('days').put(day)
      await tx.done
    } catch (e) {
      try { tx.abort() } catch { /* schon beendet */ }
      await tx.done.catch(() => {})
      throw e
    }
  },
}
