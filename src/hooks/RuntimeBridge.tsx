import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getRemainingSeconds } from '@/lib/domain/focus'
import { getCollaborationProvider } from '@/lib/collaboration'
import { parseAppData } from '@/lib/validation/schemas'
import { describeStorageError } from '@/lib/persistence/errors'
import { getLoadedPersistenceDb, loadPersistenceDb } from '@/lib/persistence/dbClient'
import { applyAppearanceToDocument } from '@/lib/persistence/localState'
import { useWorkNestStore } from '@/store/worknestStore'
import type { AppData } from '@/types/domain'

/**
 * Wires the store to browser persistence and BroadcastChannel sync.
 * Snapshots received from another tab are saved locally but never re-broadcast,
 * which prevents an infinite echo between tabs.
 */
export function RuntimeBridge() {
  const location = useLocation()
  const navigate = useNavigate()
  const hydrated = useWorkNestStore((state) => state.hydrated)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const remoteDataRef = useRef<AppData | null>(null)
  const unbroadcastLocalRef = useRef<AppData | null>(null)
  const broadcastTimerRef = useRef<number | null>(null)
  const navigateRef = useRef(navigate)

  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    void useWorkNestStore.getState().hydrate()
  }, [])

  // Collaboration transport: connect once per tab; cleanup closes the channel.
  useEffect(() => {
    const provider = getCollaborationProvider()
    provider.connect({
      getSnapshot: () => {
        const state = useWorkNestStore.getState()
        return state.hydrated ? state.data : null
      },
      onSnapshot: (raw) => {
        const parsed = parseAppData(raw)
        if (!parsed.success || !parsed.data) return
        const data = parsed.data as unknown as AppData
        // A remote snapshot supersedes any local edit that has not been broadcast yet.
        if (broadcastTimerRef.current !== null) {
          window.clearTimeout(broadcastTimerRef.current)
          broadcastTimerRef.current = null
        }
        const overwrittenLocal = unbroadcastLocalRef.current
        unbroadcastLocalRef.current = null
        if (overwrittenLocal && overwrittenLocal !== data) {
          void loadPersistenceDb()
            .then(({ saveConflictCopy }) => saveConflictCopy(overwrittenLocal))
            .then(() => {
              toast.warning('Another tab synced before your last change', {
                description: 'Your overwritten local snapshot was saved as a conflict copy in Settings → Data.',
                action: { label: 'View copies', onClick: () => navigateRef.current('/app/settings?tab=data') },
              })
            })
            .catch(() => undefined)
        }
        remoteDataRef.current = data
        useWorkNestStore.getState().applyRemoteSnapshot(data)
      },
      onPeers: (peers) => useWorkNestStore.getState().setPeers(peers),
      onStatus: (status) => useWorkNestStore.getState().setCollaborationStatus(status),
    })
    // A non-bfcache pagehide (tab close or reload) announces leave immediately so other tabs
    // remove this peer without waiting for the 14-second heartbeat expiry.
    const handlePageHide = (event: PageTransitionEvent) => {
      if (!event.persisted) provider.disconnect()
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      provider.disconnect()
    }
  }, [])

  // Persist local edits to IndexedDB and broadcast them to other tabs.
  // Saves start immediately (rather than after a long debounce) so a reload right after
  // an action cannot lose the change; a pagehide flush is a final best-effort safety net.
  useEffect(() => {
    if (!hydrated) return
    let lastData = useWorkNestStore.getState().data
    let saveGeneration = 0
    let dirty = false

    const saveSnapshot = async (data: AppData) => {
      saveGeneration += 1
      const generation = saveGeneration
      dirty = false
      useWorkNestStore.getState().setPersistenceState('saving')
      try {
        const { saveAppData } = await loadPersistenceDb()
        const savedAt = await saveAppData(data)
        if (generation === saveGeneration) {
          useWorkNestStore.getState().setPersistenceState('saved', savedAt)
        }
      } catch (error) {
        dirty = true
        if (generation === saveGeneration) {
          useWorkNestStore.getState().setPersistenceState('error', null, describeStorageError(error))
        }
      }
    }

    const scheduleSave = () => {
      const snapshot = useWorkNestStore.getState()
      if (!snapshot.currentUserId) {
        useWorkNestStore.getState().setPersistenceState('saved')
        return
      }
      dirty = true
      void saveSnapshot(snapshot.data)
    }

    const scheduleBroadcast = () => {
      if (broadcastTimerRef.current !== null) window.clearTimeout(broadcastTimerRef.current)
      broadcastTimerRef.current = window.setTimeout(() => {
        broadcastTimerRef.current = null
        const snapshot = useWorkNestStore.getState()
        if (snapshot.currentUserId) getCollaborationProvider().publishSnapshot(snapshot.data)
        unbroadcastLocalRef.current = null
      }, 90)
    }

    const unsubscribe = useWorkNestStore.subscribe((state, previousState) => {
      if (!state.hydrated) return
      if (state.data === lastData) return
      lastData = state.data
      // While signed out, edits cannot happen; lifecycle actions must not overwrite cleared storage.
      if (!state.currentUserId) return
      const fromAnotherTab = remoteDataRef.current === state.data
      if (fromAnotherTab) {
        remoteDataRef.current = null
        scheduleSave()
        return
      }
      const userChanged = state.currentUserId !== previousState.currentUserId
      if (userChanged && !previousState.currentUserId) {
        // First sign-in with seeded data: persistence begins with this data, no peer snapshot needed.
        scheduleSave()
        return
      }
      scheduleSave()
      unbroadcastLocalRef.current = state.data
      scheduleBroadcast()
    })

    const flushOnPageHide = () => {
      const snapshot = useWorkNestStore.getState()
      if (!dirty || !snapshot.currentUserId) return
      const loaded = getLoadedPersistenceDb()
      if (loaded) {
        void loaded.saveAppData(snapshot.data).catch(() => undefined)
      } else {
        void loadPersistenceDb()
          .then(({ saveAppData }) => saveAppData(snapshot.data))
          .catch(() => undefined)
      }
    }
    const flushOnVisibility = () => {
      if (document.visibilityState === 'hidden') flushOnPageHide()
    }
    window.addEventListener('pagehide', flushOnPageHide)
    document.addEventListener('visibilitychange', flushOnVisibility)

    return () => {
      unsubscribe()
      window.removeEventListener('pagehide', flushOnPageHide)
      document.removeEventListener('visibilitychange', flushOnVisibility)
      if (broadcastTimerRef.current !== null) {
        window.clearTimeout(broadcastTimerRef.current)
        broadcastTimerRef.current = null
      }
    }
  }, [hydrated])

  // Publish base presence for this tab. Board pages add cursor/selection details.
  useEffect(() => {
    if (!hydrated || !currentUserId) return
    const provider = getCollaborationProvider()
    const publish = () => {
      const state = useWorkNestStore.getState()
      const user = state.data.users.find((candidate) => candidate.id === state.currentUserId)
      if (!user) return
      provider.publishPresence({
        userId: user.id,
        userName: user.name,
        userColor: user.color,
        page: `${location.pathname}${location.search}`,
        boardId: null,
        cursor: null,
        selectedIds: [],
      })
    }
    publish()
    const interval = window.setInterval(publish, 4000)
    return () => window.clearInterval(interval)
  }, [hydrated, currentUserId, location.pathname, location.search])

  // Keep the Focus timer accurate across navigation and reloads.
  const timerRunning = useWorkNestStore((state) => state.timer?.isRunning ?? false)
  const timerEndsAt = useWorkNestStore((state) => state.timer?.endsAt ?? null)
  useEffect(() => {
    if (!timerRunning) return
    const settle = () => {
      const timer = useWorkNestStore.getState().timer
      if (!timer?.isRunning) return
      if (getRemainingSeconds(timer, Date.now()) <= 0) {
        useWorkNestStore.getState().completeTimer(Date.now())
      }
    }
    settle()
    const interval = window.setInterval(settle, 500)
    return () => window.clearInterval(interval)
  }, [timerRunning, timerEndsAt])

  // Resolve "system" theme changes live.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => {
      const state = useWorkNestStore.getState()
      if (!state.currentUserId) return
      const preferences = state.preferencesByUser[state.currentUserId]
      if (preferences?.theme === 'system') applyAppearanceToDocument(preferences)
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  return null
}
