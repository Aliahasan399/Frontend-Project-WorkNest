import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSeedData } from '@/data/seed'
import type { LoadResult } from '@/lib/persistence/db'
import { useWorkNestStore } from '@/store/worknestStore'

const dbMocks = vi.hoisted(() => ({
  loadStoredAppData: vi.fn<() => Promise<LoadResult>>(),
  clearStoredAppData: vi.fn<() => Promise<void>>(),
}))

vi.mock('@/lib/persistence/db', () => ({
  loadStoredAppData: dbMocks.loadStoredAppData,
  clearStoredAppData: dbMocks.clearStoredAppData,
  describeStorageError: (error: unknown) =>
    error instanceof Error ? error.message : 'Browser storage is unavailable.',
}))

describe('store hydration', () => {
  beforeEach(() => {
    window.localStorage.clear()
    dbMocks.loadStoredAppData.mockReset()
    useWorkNestStore.setState({
      hydrated: false,
      hydrationError: null,
      storageStatus: 'loading',
      storageError: null,
      lastSavedAt: null,
      currentUserId: null,
      activeWorkspaceId: null,
      preferencesByUser: {},
      timer: null,
      peers: [],
      guidedTourDone: false,
    })
  })

  it('coalesces concurrent hydrate calls into one storage read', async () => {
    let resolveLoad!: (value: LoadResult) => void
    dbMocks.loadStoredAppData.mockReturnValue(
      new Promise<LoadResult>((resolve) => {
        resolveLoad = resolve
      }),
    )

    const first = useWorkNestStore.getState().hydrate()
    const second = useWorkNestStore.getState().hydrate()
    expect(second).toBe(first)
    // The persistence module is loaded on demand, so the read is issued after the import resolves.
    await vi.waitFor(() => expect(dbMocks.loadStoredAppData).toHaveBeenCalledTimes(1))

    const seeded = createSeedData()
    resolveLoad({ data: seeded, savedAt: '2026-12-18T00:00:00.000Z', recoveryNote: null })
    await Promise.all([first, second])

    const state = useWorkNestStore.getState()
    expect(state.hydrated).toBe(true)
    expect(state.data.workspaces).toHaveLength(seeded.workspaces.length)
    expect(state.lastSavedAt).toBe('2026-12-18T00:00:00.000Z')
    expect(state.hydrationError).toBeNull()

    await state.hydrate()
    expect(dbMocks.loadStoredAppData).toHaveBeenCalledTimes(1)
  })

  it('keeps the recovery note when stored data was invalid', async () => {
    dbMocks.loadStoredAppData.mockResolvedValue({
      data: null,
      savedAt: null,
      recoveryNote: 'Stored data could not be read. A recovery copy was kept.',
    })

    await useWorkNestStore.getState().hydrate()
    const state = useWorkNestStore.getState()
    expect(state.hydrated).toBe(true)
    expect(state.hydrationError).toBe('Stored data could not be read. A recovery copy was kept.')
    expect(state.storageStatus).toBe('saved')
    expect(state.currentUserId).toBeNull()
    expect(state.data.workspaces.length).toBeGreaterThan(0)
  })

  it('recovers with sample data when storage throws', async () => {
    dbMocks.loadStoredAppData.mockRejectedValue(new Error('IndexedDB blocked'))
    await useWorkNestStore.getState().hydrate()
    const state = useWorkNestStore.getState()
    expect(state.hydrated).toBe(true)
    expect(state.storageStatus).toBe('error')
    expect(state.hydrationError).toBe('IndexedDB blocked')
    expect(state.data.workspaces.length).toBeGreaterThan(0)
  })
})
