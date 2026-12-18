import type * as PersistenceDb from '@/lib/persistence/db'

let persistenceDbPromise: Promise<typeof PersistenceDb> | null = null
let loadedPersistenceDb: typeof PersistenceDb | null = null

/**
 * Loads Dexie and the IndexedDB layer on demand so the welcome route can paint
 * without parsing Dexie in its initial JavaScript bundle. The module is cached
 * for the lifetime of the tab so repeated saves do not re-import it.
 */
export function loadPersistenceDb(): Promise<typeof PersistenceDb> {
  persistenceDbPromise ??= import('@/lib/persistence/db').then((module) => {
    loadedPersistenceDb = module
    return module
  })
  return persistenceDbPromise
}

/** Synchronous access once the chunk is loaded (useful for pagehide/best-effort saves). */
export function getLoadedPersistenceDb(): typeof PersistenceDb | null {
  return loadedPersistenceDb
}
