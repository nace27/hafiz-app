import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { DayLog, MistakeRecord, PageState, Portion, Settings } from './types'

export interface HafizDB extends DBSchema {
  settings: { key: 'settings'; value: Settings }
  pages: { key: number; value: PageState }
  portion: { key: 'active'; value: Portion }
  mistakes: { key: number; value: MistakeRecord; indexes: { date: string } }
  days: { key: string; value: DayLog }
}

let dbPromise: Promise<IDBPDatabase<HafizDB>> | null = null

export function db(): Promise<IDBPDatabase<HafizDB>> {
  dbPromise ??= openDB<HafizDB>('hafiz', 1, {
    upgrade(d) {
      d.createObjectStore('settings')
      d.createObjectStore('pages', { keyPath: 'page' })
      d.createObjectStore('portion')
      d.createObjectStore('mistakes', { autoIncrement: true }).createIndex('date', 'date')
      d.createObjectStore('days', { keyPath: 'date' })
    },
  })
  return dbPromise
}

export async function closeDb(): Promise<void> {
  if (dbPromise) (await dbPromise).close()
  dbPromise = null
}
