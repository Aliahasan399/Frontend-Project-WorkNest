import Dexie, { type Table } from 'dexie'
import type { AppData } from '@/types/domain'
import { parseAppData } from '@/lib/validation/schemas'

interface SnapshotRecord {
  key: string
  schemaVersion: number
  updatedAt: string
  data: unknown
}

class WorkNestDatabase extends Dexie {
  snapshots!: Table<SnapshotRecord, string>

  constructor() {
    super('worknest-db')
    this.version(1).stores({
      snapshots: 'key, updatedAt',
    })
  }
}

const db = new WorkNestDatabase()
const PRIMARY_KEY = 'primary'

export interface LoadResult {
  data: AppData | null
  savedAt: string | null
  recoveryNote: string | null
}

/**
 * Loads and validates the persisted snapshot. Invalid data is never silently
 * discarded: a copy is kept under a recovery key before the caller reseeds.
 */
export async function loadStoredAppData(): Promise<LoadResult> {
  const record = await db.snapshots.get(PRIMARY_KEY)
  if (!record) return { data: null, savedAt: null, recoveryNote: null }

  const parsed = parseAppData(record.data)
  if (parsed.success) {
    return {
      data: parsed.data as unknown as AppData,
      savedAt: record.updatedAt,
      recoveryNote: null,
    }
  }

  const recoveryKey = `recovery:${Date.now()}`
  await db.snapshots.put({
    key: recoveryKey,
    schemaVersion: record.schemaVersion,
    updatedAt: new Date().toISOString(),
    data: record.data,
  })
  return {
    data: null,
    savedAt: null,
    recoveryNote: `Stored data could not be read (${parsed.error ?? 'invalid format'}). A recovery copy was kept before sample data was restored.`,
  }
}

export async function saveAppData(data: AppData): Promise<string> {
  const updatedAt = new Date().toISOString()
  await db.snapshots.put({
    key: PRIMARY_KEY,
    schemaVersion: data.schemaVersion,
    updatedAt,
    data,
  })
  return updatedAt
}

export async function clearStoredAppData(): Promise<void> {
  await db.snapshots.clear()
}

export interface StoredCopyInfo {
  key: string
  kind: 'recovery' | 'conflict'
  savedAt: string
  schemaVersion: number
  bytes: number
}

const MAX_CONFLICT_COPIES = 5

function copyKind(key: string): StoredCopyInfo['kind'] | null {
  if (key.startsWith('recovery:')) return 'recovery'
  if (key.startsWith('conflict:')) return 'conflict'
  return null
}

export async function listStoredCopies(): Promise<StoredCopyInfo[]> {
  const records = await db.snapshots.toArray()
  return records
    .flatMap((record) => {
      const kind = copyKind(record.key)
      if (!kind) return []
      let bytes = 0
      try {
        bytes = new Blob([JSON.stringify(record.data ?? null)]).size
      } catch {
        bytes = 0
      }
      return [{ key: record.key, kind, savedAt: record.updatedAt, schemaVersion: record.schemaVersion, bytes }]
    })
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export async function getStoredCopy(key: string): Promise<{ key: string; savedAt: string; data: unknown } | null> {
  if (!copyKind(key)) return null
  const record = await db.snapshots.get(key)
  return record ? { key, savedAt: record.updatedAt, data: record.data } : null
}

export async function deleteStoredCopy(key: string): Promise<void> {
  if (!copyKind(key)) return
  await db.snapshots.delete(key)
}

/** Keeps a bounded copy of a local snapshot that was overwritten by an incoming tab snapshot. */
export async function saveConflictCopy(data: AppData): Promise<string> {
  const existing = (await db.snapshots.toArray())
    .filter((record) => record.key.startsWith('conflict:'))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
  while (existing.length >= MAX_CONFLICT_COPIES) {
    const oldest = existing.shift()
    if (oldest) await db.snapshots.delete(oldest.key)
  }
  const key = `conflict:${Date.now()}`
  await db.snapshots.put({
    key,
    schemaVersion: data.schemaVersion,
    updatedAt: new Date().toISOString(),
    data,
  })
  return key
}

export function describeStorageError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export your workspace, remove large attachments, then try again.'
  }
  if (error instanceof Error) return error.message
  return 'Browser storage is unavailable.'
}
