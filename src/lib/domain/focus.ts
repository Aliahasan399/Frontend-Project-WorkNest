import {
  eachDayOfInterval,
  endOfDay,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns'
import type { FocusMode, FocusSession, FocusTimerState, Task, UserPreferences } from '@/types/domain'
import { FOCUS_MODE_META } from '@/lib/domain/constants'

export function getModeDurationSeconds(
  mode: FocusMode,
  preferences: Pick<UserPreferences, 'defaultFocusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes'>,
): number {
  const minutes =
    mode === 'focus'
      ? preferences.defaultFocusMinutes
      : mode === 'shortBreak'
        ? preferences.shortBreakMinutes
        : preferences.longBreakMinutes
  return Math.max(1, Math.round(minutes * 60))
}

export function createIdleTimer(mode: FocusMode, durationSeconds: number): FocusTimerState {
  return {
    mode,
    durationSeconds,
    remainingSeconds: durationSeconds,
    isRunning: false,
    endsAt: null,
    linkedTaskId: null,
    sessionStartedAt: null,
  }
}

/** Remaining time is derived from endsAt while running, so navigation never pauses the timer. */
export function getRemainingSeconds(timer: FocusTimerState, now = Date.now()): number {
  if (!timer.isRunning || timer.endsAt === null) return Math.max(0, timer.remainingSeconds)
  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function getModeLabel(mode: FocusMode): string {
  return FOCUS_MODE_META[mode].label
}

export function getTodayFocusMinutes(sessions: FocusSession[], userId: string, now = new Date()): number {
  return sessions
    .filter(
      (session) =>
        session.userId === userId &&
        session.mode === 'focus' &&
        isSameDay(parseISO(session.completedAt), now),
    )
    .reduce((total, session) => total + session.durationMinutes, 0)
}

export function getFocusSessionsForUser(sessions: FocusSession[], userId: string): FocusSession[] {
  return sessions
    .filter((session) => session.userId === userId)
    .sort((a, b) => parseISO(b.completedAt).getTime() - parseISO(a.completedAt).getTime())
}

export function getFocusTrend(
  sessions: FocusSession[],
  userId: string,
  days = 7,
  now = new Date(),
): Array<{ date: string; label: string; minutes: number; sessions: number }> {
  const start = startOfDay(subDays(now, days - 1))
  const end = endOfDay(now)
  const daysRange = eachDayOfInterval({ start, end })
  return daysRange.map((day) => {
    const daySessions = sessions.filter(
      (session) =>
        session.userId === userId &&
        session.mode === 'focus' &&
        isSameDay(parseISO(session.completedAt), day),
    )
    return {
      date: format(day, 'yyyy-MM-dd'),
      label: format(day, 'EEE'),
      minutes: daySessions.reduce((total, session) => total + session.durationMinutes, 0),
      sessions: daySessions.length,
    }
  })
}

export function getFocusStreak(sessions: FocusSession[], userId: string, now = new Date()): number {
  const daysWithFocus = new Set(
    sessions
      .filter((session) => session.userId === userId && session.mode === 'focus')
      .map((session) => format(parseISO(session.completedAt), 'yyyy-MM-dd')),
  )
  let streak = 0
  let cursor = startOfDay(now)
  if (!daysWithFocus.has(format(cursor, 'yyyy-MM-dd'))) {
    cursor = subDays(cursor, 1)
  }
  while (daysWithFocus.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1
    cursor = subDays(cursor, 1)
  }
  return streak
}

export function countFocusSessionsInRange(
  sessions: FocusSession[],
  userId: string,
  start: Date,
  end: Date,
): number {
  return sessions.filter(
    (session) =>
      session.userId === userId &&
      session.mode === 'focus' &&
      isWithinInterval(parseISO(session.completedAt), { start, end }),
  ).length
}

export function estimateTaskPomodoros(task: Pick<Task, 'subtasks' | 'priority'>): number {
  if (task.priority === 'urgent') return 3
  if (task.priority === 'high') return 2
  return task.subtasks.length > 3 ? 2 : 1
}
