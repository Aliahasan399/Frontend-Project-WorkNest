import type {
  AccentColor,
  Density,
  FocusTimerState,
  ThemeMode,
  UserPreferences,
} from '@/types/domain'
import { DEFAULT_PREFERENCES } from '@/lib/domain/constants'
import { parsePreferences } from '@/lib/validation/schemas'
import { safeJsonParse } from '@/lib/utils'

const SESSION_KEY = 'worknest.session.v1'
const APPEARANCE_KEY = 'worknest.appearance.v1'
const PREFERENCES_PREFIX = 'worknest.preferences.v1.'
const TIMER_PREFIX = 'worknest.timer.v1.'

export interface StoredSession {
  userId: string
  activeWorkspaceId: string | null
  guidedTourDone?: boolean
  joinedAt: string
}

interface AppearanceSnapshot {
  theme: ThemeMode
  accent: AccentColor
  density: Density
}

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeLocal(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function removeLocal(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Storage may be unavailable in private mode; the app remains usable in-memory.
  }
}

export function loadSession(): StoredSession | null {
  const raw = readLocal(SESSION_KEY)
  if (!raw) return null
  const parsed = safeJsonParse<StoredSession | null>(raw, null)
  if (!parsed || typeof parsed.userId !== 'string') return null
  return parsed
}

export function saveSession(session: StoredSession): void {
  writeLocal(SESSION_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  removeLocal(SESSION_KEY)
}

export function preferencesKey(userId: string): string {
  return `${PREFERENCES_PREFIX}${userId}`
}

export function loadPreferences(userId: string): UserPreferences {
  const raw = readLocal(preferencesKey(userId))
  if (!raw) return { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } }
  const parsed = parsePreferences(safeJsonParse<unknown>(raw, null))
  if (!parsed.success || !parsed.data) {
    return { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } }
  }
  return { ...DEFAULT_PREFERENCES, ...parsed.data, notifications: { ...DEFAULT_PREFERENCES.notifications, ...parsed.data.notifications } }
}

export function savePreferences(userId: string, preferences: UserPreferences): void {
  writeLocal(preferencesKey(userId), JSON.stringify(preferences))
}

export function clearPreferences(userId: string): void {
  removeLocal(preferencesKey(userId))
}

export function applyAppearanceToDocument(preferences: Pick<UserPreferences, 'theme' | 'accent' | 'density'>): void {
  const root = document.documentElement
  const prefersDark =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolvedTheme = preferences.theme === 'system' ? (prefersDark ? 'dark' : 'light') : preferences.theme
  root.dataset.theme = resolvedTheme
  root.dataset.accent = preferences.accent
  root.dataset.density = preferences.density
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolvedTheme === 'dark' ? '#0f1512' : '#14211d')
  const appearance: AppearanceSnapshot = {
    theme: preferences.theme,
    accent: preferences.accent,
    density: preferences.density,
  }
  writeLocal(APPEARANCE_KEY, JSON.stringify(appearance))
}

export function resolveTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme !== 'system') return theme
  if (typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function loadTimer(userId: string): FocusTimerState | null {
  const raw = readLocal(`${TIMER_PREFIX}${userId}`)
  if (!raw) return null
  const timer = safeJsonParse<FocusTimerState | null>(raw, null)
  if (!timer || typeof timer.remainingSeconds !== 'number' || typeof timer.durationSeconds !== 'number') {
    return null
  }
  if (!['focus', 'shortBreak', 'longBreak'].includes(timer.mode)) return null
  return timer
}

export function saveTimer(userId: string, timer: FocusTimerState): void {
  writeLocal(`${TIMER_PREFIX}${userId}`, JSON.stringify(timer))
}

export function clearTimer(userId: string): void {
  removeLocal(`${TIMER_PREFIX}${userId}`)
}
