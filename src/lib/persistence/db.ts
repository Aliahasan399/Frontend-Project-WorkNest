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

export async function listRecoveryCopies(): Promise<string[]> {
  const keys = await db.snapshots.toCollection().primaryKeys()
  return keys.filter((key) => key.startsWith('recovery:'))
}

export function describeStorageError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export your workspace, remove large attachments, then try again.'
  }
  if (error instanceof Error) return error.message
  return 'Browser storage is unavailable.'
}
