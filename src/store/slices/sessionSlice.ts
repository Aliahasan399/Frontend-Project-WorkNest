import { createId, clamp, nowIso } from '@/lib/utils'
import { createIdleTimer, getModeDurationSeconds, getRemainingSeconds } from '@/lib/domain/focus'
import type {
  AppData,
  CollaborationStatus,
  FocusMode,
  FocusTimerState,
  PeerPresence,
  User,
  UserPreferences,
} from '@/types/domain'
import { DEFAULT_PREFERENCES } from '@/lib/domain/constants'
import { createSeedData } from '@/data/seed'
import { describeStorageError } from '@/lib/persistence/errors'
import { loadPersistenceDb } from '@/lib/persistence/dbClient'
import {
  applyAppearanceToDocument,
  clearPreferences,
  clearSession,
  clearTimer,
  loadPreferences,
  loadSession,
  loadTimer,
  savePreferences,
  saveSession,
  saveTimer,
} from '@/lib/persistence/localState'
import { getInitials } from '@/lib/utils'
import { recordActivity } from '@/store/mutators'
import type { StoreSlice } from '@/store/types'

export interface SignInOptions {
  workspaceId?: string
  startWithTour?: boolean
}

export interface SessionSlice {
  data: AppData
  hydrated: boolean
  hydrationError: string | null
  storageStatus: 'loading' | 'saved' | 'saving' | 'error'
  storageError: string | null
  lastSavedAt: string | null
  currentUserId: string | null
  activeWorkspaceId: string | null
  preferencesByUser: Record<string, UserPreferences>
  timer: FocusTimerState | null
  peers: PeerPresence[]
  collaborationStatus: CollaborationStatus
  guidedTourDone: boolean

  hydrate: () => Promise<void>
  applyRemoteSnapshot: (data: AppData) => void
  setPersistenceState: (status: SessionSlice['storageStatus'], savedAt?: string | null, error?: string | null) => void
  signIn: (userId: string, options?: SignInOptions) => boolean
  signOut: () => void
  markGuidedTourDone: () => void
  setActiveWorkspace: (workspaceId: string) => void
  updatePreferences: (patch: Partial<UserPreferences>) => void
  resetPreferences: () => void
  updateProfile: (patch: Partial<Pick<User, 'name' | 'jobTitle' | 'color' | 'status'>>) => void
  setPeers: (peers: PeerPresence[]) => void
  setCollaborationStatus: (status: CollaborationStatus) => void
  resetDemoData: () => Promise<void>
  clearAllLocalData: () => Promise<void>

  setTimerMode: (mode: FocusMode) => void
  setTimerDuration: (minutes: number) => void
  linkTimerTask: (taskId: string | null) => void
  startTimer: () => void
  pauseTimer: (now?: number) => void
  resumeTimer: () => void
  resetTimer: () => void
  completeTimer: (now?: number) => FocusMode | null
  settleElapsedTimer: () => void
}

function defaultPreferences(): UserPreferences {
  return { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } }
}

function persistSession(state: Pick<SessionSlice, 'currentUserId' | 'activeWorkspaceId' | 'guidedTourDone'>): void {
  if (!state.currentUserId) {
    clearSession()
    return
  }
  saveSession({
    userId: state.currentUserId,
    activeWorkspaceId: state.activeWorkspaceId,
    guidedTourDone: state.guidedTourDone,
    joinedAt: new Date().toISOString(),
  })
}

function persistTimer(state: Pick<SessionSlice, 'currentUserId' | 'timer'>): void {
  if (state.currentUserId && state.timer) saveTimer(state.currentUserId, state.timer)
}

function activePreferences(state: Pick<SessionSlice, 'currentUserId' | 'preferencesByUser'>): UserPreferences {
  if (!state.currentUserId) return defaultPreferences()
  return state.preferencesByUser[state.currentUserId] ?? defaultPreferences()
}

export const createSessionSlice: StoreSlice<SessionSlice> = (set, get) => {
  const syncSession = () => persistSession(get())
  const syncTimer = () => persistTimer(get())
  // Shared by concurrent callers (for example React StrictMode's double effect).
  let hydratePromise: Promise<void> | null = null

  return {
    data: createSeedData(),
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
    collaborationStatus: 'connecting',
    guidedTourDone: false,

    hydrate: () => {
      if (get().hydrated) return Promise.resolve()
      if (hydratePromise) return hydratePromise
      hydratePromise = (async () => {
        let recoveryNote: string | null = null
        try {
          const { loadStoredAppData } = await loadPersistenceDb()
          const loaded = await loadStoredAppData()
          recoveryNote = loaded.recoveryNote
          const data = loaded.data ?? createSeedData()
          const storedSession = loadSession()
          const savedUser = storedSession
            ? data.users.find((user) => user.id === storedSession.userId)
            : undefined
          let activeWorkspaceId: string | null = null
          if (savedUser) {
            const storedWorkspace = data.workspaces.find(
              (workspace) =>
                workspace.id === storedSession?.activeWorkspaceId &&
                workspace.members.some((member) => member.userId === savedUser.id),
            )
            const fallbackWorkspace = data.workspaces.find((workspace) =>
              workspace.members.some((member) => member.userId === savedUser.id),
            )
            activeWorkspaceId = storedWorkspace?.id ?? fallbackWorkspace?.id ?? null
            if (savedUser.isGuest && !activeWorkspaceId && data.workspaces[0]) {
              data.workspaces[0].members.push({
                userId: savedUser.id,
                role: 'Guest',
                joinedAt: nowIso(),
              })
              activeWorkspaceId = data.workspaces[0].id
            }
          }
          const preferences = savedUser ? loadPreferences(savedUser.id) : null
          if (preferences) applyAppearanceToDocument(preferences)
          const timer = savedUser ? loadTimer(savedUser.id) : null

          set((state) => {
            state.data = data
            state.hydrated = true
            state.hydrationError = recoveryNote
            state.storageStatus = 'saved'
            state.storageError = null
            state.lastSavedAt = loaded.savedAt
            state.currentUserId = savedUser?.id ?? null
            state.activeWorkspaceId = activeWorkspaceId
            state.preferencesByUser = savedUser && preferences ? { [savedUser.id]: preferences } : {}
            state.timer = timer
            state.guidedTourDone = storedSession?.guidedTourDone ?? false
          })
          if (savedUser) get().refreshDeadlineNotifications()
        } catch (error) {
          recoveryNote = describeStorageError(error)
          set((state) => {
            state.data = createSeedData()
            state.hydrated = true
            state.hydrationError = recoveryNote
            state.storageStatus = 'error'
            state.storageError = recoveryNote
          })
        }
      })().finally(() => {
        hydratePromise = null
      })
      return hydratePromise
    },

    applyRemoteSnapshot: (data) => {
      set((state) => {
        state.data = data
        // Keep the active workspace valid after another tab adds/removes data.
        if (!state.activeWorkspaceId || !data.workspaces.some((w) => w.id === state.activeWorkspaceId)) {
          state.activeWorkspaceId = data.workspaces[0]?.id ?? null
        }
      })
    },

    setPersistenceState: (status, savedAt, error = null) => {
      set((state) => {
        state.storageStatus = status
        if (savedAt !== undefined) state.lastSavedAt = savedAt
        if (status === 'error') state.storageError = error || 'Could not save to browser storage.'
        if (status === 'saved') state.storageError = null
      })
    },

    signIn: (userId, options = {}) => {
      const data = get().data
      const user = data.users.find((candidate) => candidate.id === userId)
      if (!user) return false

      set((state) => {
        let workspace = options.workspaceId
          ? state.data.workspaces.find((candidate) => candidate.id === options.workspaceId)
          : undefined
        const isMember = workspace?.members.some((member) => member.userId === userId)
        if (!workspace || (!isMember && !user.isGuest)) {
          workspace =
            state.data.workspaces.find((candidate) =>
              candidate.members.some((member) => member.userId === userId),
            ) ?? state.data.workspaces[0]
        }
        if (!workspace) return

        if (user.isGuest && !workspace.members.some((member) => member.userId === userId)) {
          workspace.members.push({ userId, role: 'Guest', joinedAt: nowIso() })
        }

        state.currentUserId = userId
        state.activeWorkspaceId = workspace.id
        state.guidedTourDone = !options.startWithTour
        state.preferencesByUser[userId] = loadPreferences(userId)
        state.timer = loadTimer(userId) ?? createIdleTimer('focus', loadPreferences(userId).defaultFocusMinutes * 60)
        state.peers = []
      })

      const state = get()
      if (!state.currentUserId) return false
      applyAppearanceToDocument(activePreferences(state))
      syncSession()
      syncTimer()
      // Turn any browser notification permission off by default; the stored preference decides.
      get().refreshDeadlineNotifications()
      return true
    },

    signOut: () => {
      const previousUserId = get().currentUserId
      if (previousUserId) syncTimer()
      set((state) => {
        state.currentUserId = null
        state.activeWorkspaceId = null
        state.timer = null
        state.peers = []
        state.guidedTourDone = false
      })
      clearSession()
    },

    markGuidedTourDone: () => {
      set((state) => {
        state.guidedTourDone = true
      })
      syncSession()
    },

    setActiveWorkspace: (workspaceId) => {
      const state = get()
      const workspace = state.data.workspaces.find((candidate) => candidate.id === workspaceId)
      if (!workspace) return
      const user = state.data.users.find((candidate) => candidate.id === state.currentUserId)
      if (user && !user.isGuest && !workspace.members.some((member) => member.userId === user.id)) return
      if (user?.isGuest && !workspace.members.some((member) => member.userId === user.id)) {
        set((draft) => {
          const target = draft.data.workspaces.find((candidate) => candidate.id === workspaceId)
          if (target) target.members.push({ userId: user.id, role: 'Guest', joinedAt: nowIso() })
          draft.activeWorkspaceId = workspaceId
        })
      } else {
        set((draft) => {
          draft.activeWorkspaceId = workspaceId
        })
      }
      syncSession()
    },

    updatePreferences: (patch) => {
      const state = get()
      const userId = state.currentUserId
      if (!userId) return
      const current = activePreferences(state)
      const next: UserPreferences = {
        ...current,
        ...patch,
        notifications: patch.notifications
          ? { ...current.notifications, ...patch.notifications }
          : current.notifications,
      }
      const appearanceChanged =
        next.theme !== current.theme || next.accent !== current.accent || next.density !== current.density
      set((draft) => {
        draft.preferencesByUser[userId] = next
        const timer = draft.timer
        if (timer && !timer.isRunning && timer.remainingSeconds === timer.durationSeconds) {
          if (timer.mode === 'focus' && next.defaultFocusMinutes !== current.defaultFocusMinutes) {
            timer.durationSeconds = Math.round(next.defaultFocusMinutes * 60)
            timer.remainingSeconds = timer.durationSeconds
          } else if (timer.mode === 'shortBreak' && next.shortBreakMinutes !== current.shortBreakMinutes) {
            timer.durationSeconds = Math.round(next.shortBreakMinutes * 60)
            timer.remainingSeconds = timer.durationSeconds
          } else if (timer.mode === 'longBreak' && next.longBreakMinutes !== current.longBreakMinutes) {
            timer.durationSeconds = Math.round(next.longBreakMinutes * 60)
            timer.remainingSeconds = timer.durationSeconds
          }
        }
      })
      savePreferences(userId, next)
      if (appearanceChanged) applyAppearanceToDocument(next)
      syncTimer()
    },

    resetPreferences: () => {
      const userId = get().currentUserId
      if (!userId) return
      const defaults = defaultPreferences()
      set((draft) => {
        draft.preferencesByUser[userId] = defaults
        draft.timer = createIdleTimer('focus', defaults.defaultFocusMinutes * 60)
      })
      savePreferences(userId, defaults)
      applyAppearanceToDocument(defaults)
      syncTimer()
    },

    updateProfile: (patch) => {
      const userId = get().currentUserId
      if (!userId) return
      const currentUser = get().data.users.find((user) => user.id === userId)
      if (!currentUser || currentUser.isGuest) return
      set((draft) => {
        const user = draft.data.users.find((candidate) => candidate.id === userId)
        if (!user) return
        const nextName = patch.name?.trim()
        if (patch.name !== undefined) {
          if (nextName) {
            user.name = nextName
            user.initials = getInitials(nextName)
          }
        }
        if (patch.jobTitle !== undefined) user.jobTitle = patch.jobTitle.trim() || user.jobTitle
        if (patch.color !== undefined) user.color = patch.color
        if (patch.status !== undefined) user.status = patch.status
      })
    },

    setPeers: (peers) => {
      set((draft) => {
        draft.peers = peers
      })
    },

    setCollaborationStatus: (status) => {
      set((draft) => {
        draft.collaborationStatus = status
      })
    },

    resetDemoData: async () => {
      const fresh = createSeedData()
      const state = get()
      const existingUser = state.data.users.find((user) => user.id === state.currentUserId)
      set((draft) => {
        draft.data = fresh
        draft.peers = []
        draft.timer = state.currentUserId ? createIdleTimer('focus', activePreferences(state).defaultFocusMinutes * 60) : null
        if (existingUser) {
          // Preserve guest access to the sample workspace after reseeding.
          if (existingUser.isGuest) {
            const workspace = draft.data.workspaces[0]
            if (workspace) workspace.members.push({ userId: existingUser.id, role: 'Guest', joinedAt: nowIso() })
          }
          const preferred =
            draft.data.workspaces.find((workspace) =>
              workspace.members.some((member) => member.userId === existingUser.id),
            ) ?? draft.data.workspaces[0]
          draft.activeWorkspaceId = preferred?.id ?? null
          draft.guidedTourDone = true
        } else {
          draft.activeWorkspaceId = null
        }
      })
      syncSession()
      syncTimer()
      get().refreshDeadlineNotifications()
    },

    clearAllLocalData: async () => {
      const previousUserId = get().currentUserId
      try {
        const { clearStoredAppData } = await loadPersistenceDb()
        await clearStoredAppData()
      } catch {
        // Clearing the in-memory view is still useful if the browser blocks IndexedDB.
      }
      if (previousUserId) {
        clearPreferences(previousUserId)
        clearTimer(previousUserId)
      }
      clearSession()
      const fresh = createSeedData()
      set((draft) => {
        draft.data = fresh
        draft.currentUserId = null
        draft.activeWorkspaceId = null
        draft.preferencesByUser = {}
        draft.timer = null
        draft.peers = []
        draft.guidedTourDone = false
        draft.hydrated = true
        draft.hydrationError = null
        draft.storageStatus = 'saved'
        draft.storageError = null
        draft.lastSavedAt = null
      })
      applyAppearanceToDocument(defaultPreferences())
    },

    setTimerMode: (mode) => {
      const state = get()
      if (!state.currentUserId) return
      if (state.timer?.isRunning) return
      const duration = getModeDurationSeconds(mode, activePreferences(state))
      set((draft) => {
        draft.timer = {
          ...createIdleTimer(mode, duration),
          linkedTaskId: mode === 'focus' ? (state.timer?.linkedTaskId ?? null) : null,
        }
      })
      syncTimer()
    },

    setTimerDuration: (minutes) => {
      const state = get()
      if (!state.currentUserId || !state.timer || state.timer.isRunning) return
      const safeMinutes = clamp(Math.round(minutes), 1, 180)
      const mode = state.timer.mode
      const userId = state.currentUserId
      const currentPrefs = activePreferences(state)
      const prefPatch: Partial<UserPreferences> =
        mode === 'focus'
          ? { defaultFocusMinutes: safeMinutes }
          : mode === 'shortBreak'
            ? { shortBreakMinutes: Math.min(60, safeMinutes) }
            : { longBreakMinutes: Math.min(120, safeMinutes) }
      const nextPrefs = { ...currentPrefs, ...prefPatch }
      set((draft) => {
        draft.preferencesByUser[userId] = nextPrefs
        if (draft.timer) {
          draft.timer.durationSeconds = Math.round((mode === 'focus' ? safeMinutes : mode === 'shortBreak' ? Math.min(60, safeMinutes) : Math.min(120, safeMinutes)) * 60)
          draft.timer.remainingSeconds = draft.timer.durationSeconds
        }
      })
      savePreferences(userId, nextPrefs)
      syncTimer()
    },

    linkTimerTask: (taskId) => {
      if (!get().timer) return
      set((draft) => {
        if (draft.timer) draft.timer.linkedTaskId = taskId
      })
      syncTimer()
    },

    startTimer: () => {
      const state = get()
      if (!state.currentUserId) return
      const preferences = activePreferences(state)
      if (!state.timer) {
        set((draft) => {
          draft.timer = createIdleTimer('focus', preferences.defaultFocusMinutes * 60)
        })
      }
      set((draft) => {
        const timer = draft.timer
        if (!timer || timer.isRunning) return
        if (timer.remainingSeconds <= 0) timer.remainingSeconds = timer.durationSeconds
        timer.isRunning = true
        timer.endsAt = Date.now() + timer.remainingSeconds * 1000
        timer.sessionStartedAt = timer.sessionStartedAt ?? nowIso()
      })
      syncTimer()
    },

    pauseTimer: (now = Date.now()) => {
      set((draft) => {
        const timer = draft.timer
        if (!timer || !timer.isRunning) return
        timer.remainingSeconds = getRemainingSeconds(timer, now)
        timer.isRunning = false
        timer.endsAt = null
      })
      syncTimer()
    },

    resumeTimer: () => {
      get().startTimer()
    },

    resetTimer: () => {
      set((draft) => {
        const timer = draft.timer
        if (!timer) return
        timer.remainingSeconds = timer.durationSeconds
        timer.isRunning = false
        timer.endsAt = null
        timer.sessionStartedAt = null
      })
      syncTimer()
    },

    completeTimer: (now = Date.now()) => {
      const state = get()
      const timer = state.timer
      const userId = state.currentUserId
      if (!timer || !userId) return null
      const completedMode = timer.mode
      const preferences = activePreferences(state)
      const durationMinutes = Math.max(1, Math.round(timer.durationSeconds / 60))
      const startedAt = timer.sessionStartedAt ?? new Date(now - timer.durationSeconds * 1000).toISOString()
      const completedAt = new Date(now).toISOString()
      const linkedTask = timer.linkedTaskId
        ? state.data.tasks.find((task) => task.id === timer.linkedTaskId)
        : undefined
      const workspaceId = linkedTask?.workspaceId ?? state.activeWorkspaceId
      const projectId = linkedTask?.projectId ?? null

      set((draft) => {
        if (completedMode === 'focus') {
          draft.data.focusSessions.unshift({
            id: createIdForSession(),
            userId,
            workspaceId,
            projectId,
            taskId: linkedTask?.id ?? null,
            mode: 'focus',
            durationMinutes,
            startedAt,
            completedAt,
          })
          if (draft.data.focusSessions.length > 2000) draft.data.focusSessions.length = 2000
          if (workspaceId) {
            recordActivity(draft, {
              workspaceId,
              projectId,
              actorId: userId,
              verb: 'completed a focus session',
              entityType: 'focus',
              entityId: linkedTask?.id,
              entityTitle: linkedTask ? linkedTask.title : `${durationMinutes}-minute focus session`,
            })
          }
          const focusCountToday = draft.data.focusSessions.filter(
            (session) =>
              session.userId === userId &&
              session.mode === 'focus' &&
              session.completedAt.slice(0, 10) === completedAt.slice(0, 10),
          ).length
          const nextMode: FocusMode = focusCountToday > 0 && focusCountToday % 4 === 0 ? 'longBreak' : 'shortBreak'
          const nextDuration = getModeDurationSeconds(nextMode, preferences)
          draft.timer = createIdleTimer(nextMode, nextDuration)
          draft.data.notifications.unshift({
            id: createIdForNotification(),
            userId,
            workspaceId: workspaceId ?? draft.activeWorkspaceId ?? draft.data.workspaces[0]?.id ?? '',
            type: 'focus',
            title: 'Focus session complete',
            message: `Nice work — ${durationMinutes} minutes of focused attention.${nextMode === 'longBreak' ? ' Take a longer break before the next round.' : ' Take a short break.'}`,
            link: '/app/focus',
            createdAt: completedAt,
            read: false,
          })
        } else {
          const nextDuration = getModeDurationSeconds('focus', preferences)
          draft.timer = createIdleTimer('focus', nextDuration)
          draft.data.notifications.unshift({
            id: createIdForNotification(),
            userId,
            workspaceId: workspaceId ?? draft.activeWorkspaceId ?? draft.data.workspaces[0]?.id ?? '',
            type: 'focus',
            title: 'Break finished',
            message: 'Your next focus session is ready when you are.',
            link: '/app/focus',
            createdAt: completedAt,
            read: false,
          })
        }
      })
      if (completedMode === 'focus' && preferences.notifications.browserPush) {
        // The in-app notification above is the reliable record; browser push is best-effort.
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Focus session complete', { body: 'Take a short break. Your next session is ready.' })
          }
        } catch {
          // Some browsers require a service worker; ignore.
        }
      }
      syncTimer()
      return completedMode
    },

    settleElapsedTimer: () => {
      const timer = get().timer
      if (!timer || !timer.isRunning || timer.endsAt === null) return
      if (getRemainingSeconds(timer, Date.now()) <= 0) {
        get().completeTimer(Date.now())
      }
    },
  }
}

function createIdForSession(): string {
  return createId('fs')
}

function createIdForNotification(): string {
  return createId('n')
}
