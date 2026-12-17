import { describe, expect, it } from 'vitest'
import { format, startOfDay, subDays } from 'date-fns'
import type { FocusSession, Habit } from '@/types/domain'
import {
  createIdleTimer,
  formatClock,
  getFocusStreak,
  getFocusTrend,
  getModeDurationSeconds,
  getRemainingSeconds,
  getTodayFocusMinutes,
} from '@/lib/domain/focus'
import {
  getHabitCompletionRate,
  getHabitStreak,
  getHabitWeekDays,
  getHabitWeeklyCount,
} from '@/lib/domain/habits'

const today = new Date(2026, 11, 17, 10, 0, 0) // Thursday
const key = (daysAgo: number) => format(subDays(today, daysAgo), 'yyyy-MM-dd')

function habit(overrides: Partial<Habit>): Habit {
  return {
    id: 'h1',
    userId: 'u1',
    workspaceId: 'ws',
    name: 'Read',
    color: '#1b7a67',
    frequency: 'daily',
    createdAt: today.toISOString(),
    completions: [],
    ...overrides,
  }
}

describe('focus timer helpers', () => {
  it('formats clock values safely', () => {
    expect(formatClock(1500)).toBe('25:00')
    expect(formatClock(61)).toBe('01:01')
    expect(formatClock(-5)).toBe('00:00')
  })

  it('derives remaining time from endsAt while running and preserved seconds while paused', () => {
    const timer = { ...createIdleTimer('focus', 1500), isRunning: true, endsAt: 1_000_000 + 65_000 }
    expect(getRemainingSeconds(timer, 1_000_000)).toBe(65)
    expect(getRemainingSeconds(timer, 1_000_000 + 70_000)).toBe(0)
    expect(getRemainingSeconds({ ...timer, isRunning: false, remainingSeconds: 42, endsAt: null }, 1_000_000)).toBe(42)
  })

  it('uses configured mode durations', () => {
    const prefs = { defaultFocusMinutes: 30, shortBreakMinutes: 7, longBreakMinutes: 20 }
    expect(getModeDurationSeconds('focus', prefs)).toBe(1800)
    expect(getModeDurationSeconds('shortBreak', prefs)).toBe(420)
    expect(getModeDurationSeconds('longBreak', prefs)).toBe(1200)
  })

  it('summarises focus sessions per user and day', () => {
    const sessions: FocusSession[] = [
      { id: 'f1', userId: 'u1', workspaceId: 'ws', projectId: 'p', taskId: null, mode: 'focus', durationMinutes: 25, startedAt: today.toISOString(), completedAt: new Date(2026, 11, 17, 9, 0).toISOString() },
      { id: 'f2', userId: 'u1', workspaceId: 'ws', projectId: 'p', taskId: null, mode: 'focus', durationMinutes: 45, startedAt: today.toISOString(), completedAt: new Date(2026, 11, 17, 11, 0).toISOString() },
      { id: 'f3', userId: 'u1', workspaceId: 'ws', projectId: 'p', taskId: null, mode: 'focus', durationMinutes: 25, startedAt: today.toISOString(), completedAt: new Date(2026, 11, 16, 11, 0).toISOString() },
      { id: 'f4', userId: 'u1', workspaceId: 'ws', projectId: 'p', taskId: null, mode: 'shortBreak', durationMinutes: 5, startedAt: today.toISOString(), completedAt: new Date(2026, 11, 17, 11, 30).toISOString() },
      { id: 'f5', userId: 'u2', workspaceId: 'ws', projectId: 'p', taskId: null, mode: 'focus', durationMinutes: 50, startedAt: today.toISOString(), completedAt: new Date(2026, 11, 17, 9, 0).toISOString() },
    ]
    expect(getTodayFocusMinutes(sessions, 'u1', today)).toBe(70)
    expect(getFocusStreak(sessions, 'u1', today)).toBe(2)
    const trend = getFocusTrend(sessions, 'u1', 3, today)
    expect(trend.map((day) => day.minutes)).toEqual([0, 25, 70])
  })
})

describe('habit streak helpers', () => {
  it('counts daily streak and allows today to be unfinished without breaking yesterday’s streak', () => {
    const active = habit({ completions: [key(0), key(1), key(2), key(4)] })
    expect(getHabitStreak(active, today)).toBe(3)
    const notYetToday = habit({ completions: [key(1), key(2), key(3)] })
    expect(getHabitStreak(notYetToday, today)).toBe(3)
    expect(getHabitStreak(habit({ completions: [] }), today)).toBe(0)
  })

  it('skips weekends for weekday habits', () => {
    // 2026-12-17 is Thursday. Friday, Monday, Tuesday and Wednesday are scheduled; weekend days are skipped.
    const h = habit({ frequency: 'weekdays', completions: [key(0), key(1), key(2), key(3), key(4), key(5), key(6)] })
    expect(getHabitStreak(h, today)).toBe(5)
  })

  it('measures weekly goals in completed weeks and includes the current week once target is met', () => {
    const h = habit({ frequency: 'weekly', goalPerWeek: 3, completions: [key(0), key(1), key(2), key(7), key(8), key(10)] })
    expect(getHabitStreak(h, today)).toBe(2)
    expect(getHabitWeeklyCount(h, today, 1)).toBe(3)
    expect(getHabitCompletionRate(habit({ completions: [key(0), key(1)] }), 4, today)).toBe(50)
    expect(getHabitWeekDays(h, today, 1)).toHaveLength(7)
  })
})

void startOfDay
