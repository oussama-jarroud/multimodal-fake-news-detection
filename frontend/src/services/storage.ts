/**
 * Local investigation archive in IndexedDB. Nothing leaves the browser.
 * Images are stored only when the user explicitly saves an investigation.
 */
import type { InvestigationRecord } from '@/types/domain'

const DB_NAME = 'context-investigations'
const DB_VERSION = 1
const STORE = 'investigations'

const listeners = new Set<() => void>()

export function subscribeStorage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notify() {
  listeners.forEach((l) => l())
}

export function storageAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined'
  } catch {
    return false
  }
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!storageAvailable()) return Promise.reject(new Error('Local storage (IndexedDB) is not available in this browser.'))
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' })
          store.createIndex('savedAt', 'savedAt')
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error ?? new Error('Could not open the local archive.'))
      }
    })
  }
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        tx.oncomplete = () => resolve(req.result)
        tx.onerror = () => reject(tx.error ?? new Error('Local archive transaction failed.'))
        tx.onabort = () => reject(tx.error ?? new Error('Local archive transaction was aborted.'))
      }),
  )
}

export async function saveInvestigation(record: InvestigationRecord): Promise<void> {
  await run('readwrite', (store) => store.put(record))
  notify()
}

export async function listInvestigations(): Promise<InvestigationRecord[]> {
  const all = await run<InvestigationRecord[]>('readonly', (store) => store.getAll() as IDBRequest<InvestigationRecord[]>)
  return all.sort((a, b) => b.savedAt - a.savedAt)
}

export async function getInvestigation(id: string): Promise<InvestigationRecord | null> {
  const record = await run<InvestigationRecord | undefined>(
    'readonly',
    (store) => store.get(id) as IDBRequest<InvestigationRecord | undefined>,
  )
  return record ?? null
}

export async function deleteInvestigation(id: string): Promise<void> {
  await run('readwrite', (store) => store.delete(id))
  notify()
}

export async function clearInvestigations(): Promise<void> {
  await run('readwrite', (store) => store.clear())
  notify()
}
