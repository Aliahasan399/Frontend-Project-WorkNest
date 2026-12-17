import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { getRemainingSeconds } from '@/lib/domain/focus'
import { getCollaborationProvider } from '@/lib/collaboration'
import { parseAppData } from '@/lib/validation/schemas'
import { describeStorageError, saveAppData } from '@/lib/persistence/db'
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
  const hydrated = useWorkNestStore((state) => state.hydrated)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const remoteDataRef = useRef<AppData | null>(null)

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
        remoteDataRef.current = data
        useWorkNestStore.getState().applyRemoteSnapshot(data)
      },
      onPeers: (peers) => useWorkNestStore.getState().setPeers(peers),
      onStatus: (status) => useWorkNestStore.getState().setCollaborationStatus(status),
    })
    return () => provider.disconnect()
  }, [])

  // Persist local edits to IndexedDB (debounced) and broadcast them to other tabs.
  useEffect(() => {
    if (!hydrated) return
    let lastData = useWorkNestStore.getState().data
    let saveTimer: number | null = null
    let broadcastTimer: number | null = null
    let saveGeneration = 0

    const scheduleSave = () => {
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      saveGeneration += 1
      const generation = saveGeneration
      useWorkNestStore.getState().setPersistenceState('saving')
      saveTimer = window.setTimeout(async () => {
        const snapshot = useWorkNestStore.getState()
        if (!snapshot.currentUserId) {
          useWorkNestStore.getState().setPersistenceState('saved')
          return
        }
        try {
          const savedAt = await saveAppData(snapshot.data)
          if (generation === saveGeneration) {
            useWorkNestStore.getState().setPersistenceState('saved', savedAt)
          }
        } catch (error) {
          if (generation === saveGeneration) {
            useWorkNestStore.getState().setPersistenceState('error', null, describeStorageError(error))
          }
        }
      }, 320)
    }

    const scheduleBroadcast = () => {
      if (broadcastTimer !== null) window.clearTimeout(broadcastTimer)
      broadcastTimer = window.setTimeout(() => {
        const snapshot = useWorkNestStore.getState()
        if (snapshot.currentUserId) getCollaborationProvider().publishSnapshot(snapshot.data)
      }, 110)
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
      scheduleBroadcast()
    })

    return () => {
      unsubscribe()
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      if (broadcastTimer !== null) window.clearTimeout(broadcastTimer)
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
