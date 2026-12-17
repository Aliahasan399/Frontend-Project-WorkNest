import {
  addDays,
  eachDayOfInterval,
  endOfWeek,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfWeek,
  subDays,
} from 'date-fns'
import type { Habit, WeekStart } from '@/types/domain'

function isScheduledDay(habit: Habit, day: Date): boolean {
  if (habit.frequency !== 'weekdays') return true
  const weekday = day.getDay()
  return weekday !== 0 && weekday !== 6
}

/**
 * Daily habits count consecutive scheduled days. Weekly goals count completed
 * weeks (including the current one once the weekly target has been met).
 */
export function getHabitStreak(habit: Habit, today = new Date()): number {
  const completed = new Set(habit.completions)
  if (habit.frequency === 'weekly') {
    const target = Math.max(1, habit.goalPerWeek ?? 3)
    const weekStartsOn: WeekStart = 1
    let cursor = startOfDay(today)
    let currentWeekStart = startOfWeek(cursor, { weekStartsOn })
    const currentWeekEnd = endOfWeek(cursor, { weekStartsOn })
    const currentWeekCount = habit.completions.filter((key) => {
      const date = parseISO(key)
      return isWithinInterval(date, { start: currentWeekStart, end: currentWeekEnd })
    }).length

    if (currentWeekCount < target) {
      currentWeekStart = addDays(currentWeekStart, -7)
    }

    let streak = 0
    for (let guard = 0; guard < 260; guard += 1) {
      const weekStart = currentWeekStart
      const weekEnd = endOfWeek(weekStart, { weekStartsOn })
      const count = habit.completions.filter((key) => {
        const date = parseISO(key)
        return isWithinInterval(date, { start: weekStart, end: weekEnd })
      }).length
      if (count >= target) {
        streak += 1
        currentWeekStart = addDays(currentWeekStart, -7)
      } else {
        break
      }
    }
    return streak
  }

  let cursor = startOfDay(today)
  if (!completed.has(format(cursor, 'yyyy-MM-dd'))) {
    cursor = subDays(cursor, 1)
  }

  let streak = 0
  for (let guard = 0; guard < 730; guard += 1) {
    if (isScheduledDay(habit, cursor)) {
      if (completed.has(format(cursor, 'yyyy-MM-dd'))) {
        streak += 1
      } else {
        break
      }
    }
    cursor = subDays(cursor, 1)
  }
  return streak
}

export function getHabitWeeklyCount(habit: Habit, today = new Date(), weekStartsOn: WeekStart = 1): number {
  const weekStart = startOfWeek(today, { weekStartsOn })
  const weekEnd = endOfWeek(today, { weekStartsOn })
  return habit.completions.filter((key) => {
    const date = parseISO(key)
    return isWithinInterval(date, { start: weekStart, end: weekEnd })
  }).length
}

export function getHabitWeekDays(
  habit: Habit,
  today = new Date(),
  weekStartsOn: WeekStart = 1,
): Array<{ date: Date; key: string; label: string; completed: boolean; scheduled: boolean; isToday: boolean }> {
  const weekStart = startOfWeek(today, { weekStartsOn })
  const weekEnd = endOfWeek(today, { weekStartsOn })
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd })
  const completed = new Set(habit.completions)
  return days.map((date) => {
    const key = format(date, 'yyyy-MM-dd')
    return {
      date,
      key,
      label: format(date, 'EEEEE'),
      completed: completed.has(key),
      scheduled: isScheduledDay(habit, date),
      isToday: isSameDay(date, today),
    }
  })
}

export function getHabitHistory(
  habit: Habit,
  days = 35,
  today = new Date(),
): Array<{ date: Date; key: string; completed: boolean; scheduled: boolean }> {
  const start = startOfDay(subDays(today, days - 1))
  const completed = new Set(habit.completions)
  return eachDayOfInterval({ start, end: startOfDay(today) }).map((date) => {
    const key = format(date, 'yyyy-MM-dd')
    return { date, key, completed: completed.has(key), scheduled: isScheduledDay(habit, date) }
  })
}

export function getHabitCompletionRate(habit: Habit, days = 28, today = new Date()): number {
  let scheduled = 0
  let complete = 0
  const completed = new Set(habit.completions)
  for (let offset = 0; offset < days; offset += 1) {
    const day = subDays(today, offset)
    if (habit.frequency === 'weekdays' && !isScheduledDay(habit, day)) continue
    scheduled += 1
    if (completed.has(format(day, 'yyyy-MM-dd'))) complete += 1
  }
  return scheduled === 0 ? 0 : Math.round((complete / scheduled) * 100)
}

export function getHabitFrequencyLabel(habit: Habit): string {
  if (habit.frequency === 'daily') return 'Every day'
  if (habit.frequency === 'weekdays') return 'Weekdays'
  return `${Math.max(1, habit.goalPerWeek ?? 3)}× per week`
}

export function habitDueToday(habit: Habit, today = new Date()): boolean {
  if (habit.frequency === 'daily') return true
  if (habit.frequency === 'weekdays') return isScheduledDay(habit, today)
  return true
}
