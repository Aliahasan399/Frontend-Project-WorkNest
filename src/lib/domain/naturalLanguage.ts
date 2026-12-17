import { addDays, addWeeks, format, isAfter, nextDay, parse, startOfDay } from 'date-fns'
import type { Priority } from '@/types/domain'

export interface ParsedQuickTask {
  title: string
  dueDate: string | null
  priority: Priority
  matched: string[]
  usedFallbackTitle: boolean
}

type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6

const WEEKDAY_PATTERN = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday'

const WEEKDAY_NAMES: Array<{ pattern: string; day: DayIndex }> = [
  { pattern: 'sunday', day: 0 },
  { pattern: 'monday', day: 1 },
  { pattern: 'tuesday', day: 2 },
  { pattern: 'wednesday', day: 3 },
  { pattern: 'thursday', day: 4 },
  { pattern: 'friday', day: 5 },
  { pattern: 'saturday', day: 6 },
]

function atFivePm(date: Date): string {
  const result = startOfDay(date)
  result.setHours(17, 0, 0, 0)
  return result.toISOString()
}

function titleCaseFirst(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed[0].toUpperCase() + trimmed.slice(1)
}

function cleanupTitle(value: string): string {
  return titleCaseFirst(
    value
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/^[,.;:\-\s]+|[,.;:\-\s]+$/g, ''),
  )
}

/**
 * Transparent, rule-based task parser. It recognises a small documented set of
 * priority and date phrases; everything else stays in the task title. No model
 * or network call is involved, so results are predictable and testable.
 */
export function parseQuickTask(input: string, referenceDate = new Date()): ParsedQuickTask {
  let working = ` ${input.trim()} `
  const matched: string[] = []
  let priority: Priority = 'medium'
  let due: Date | null = null

  const consume = (pattern: RegExp, handler: (match: RegExpExecArray) => void) => {
    const match = pattern.exec(working)
    if (!match) return
    handler(match)
    matched.push(match[0].trim())
    working = working.replace(match[0], ' ')
  }

  // Priority phrases. "high" alone is kept in the title so phrases such as
  // "High-fidelity mockups" are not damaged.
  consume(/\b(?:urgent|asap)(?:\s+priority)?\b/i, () => {
    priority = 'urgent'
  })
  consume(/\bhigh(?:\s+|-)?priority\b/i, () => {
    priority = 'high'
  })
  consume(/\bmedium(?:\s+|-)?priority\b/i, () => {
    priority = 'medium'
  })
  consume(/\blow(?:\s+|-)?priority\b/i, () => {
    priority = 'low'
  })
  consume(/\bp[1-4]\b/i, (match) => {
    const token = match[0].toLowerCase()
    priority = token === 'p1' ? 'urgent' : token === 'p2' ? 'high' : token === 'p3' ? 'medium' : 'low'
  })

  // Date phrases, from most specific to least specific.
  consume(/\bday after tomorrow\b/i, () => {
    due = addDays(referenceDate, 2)
  })
  consume(/\btomorrow\b/i, () => {
    due = addDays(referenceDate, 1)
  })
  consume(/\btonight\b/i, () => {
    due = new Date(referenceDate)
  })
  consume(/\btoday\b/i, () => {
    due = new Date(referenceDate)
  })
  consume(/\bin\s+(\d{1,3})\s+weeks?\b/i, (match) => {
    due = addWeeks(referenceDate, Number(match[1]))
  })
  consume(/\bin\s+(\d{1,3})\s+days?\b/i, (match) => {
    due = addDays(referenceDate, Number(match[1]))
  })
  consume(/\bnext\s+week\b/i, () => {
    due = addWeeks(referenceDate, 1)
  })
  consume(new RegExp(`\\bnext\\s+(${WEEKDAY_PATTERN})\\b`, 'i'), (match) => {
    const target = WEEKDAY_NAMES.find((item) => item.pattern === match[1].toLowerCase())
    if (target) due = nextDay(referenceDate, target.day)
  })
  consume(new RegExp(`\\b(?:this|on|by)\\s+(${WEEKDAY_PATTERN})\\b`, 'i'), (match) => {
    const target = WEEKDAY_NAMES.find((item) => item.pattern === match[1].toLowerCase())
    if (!target) return
    const candidate = nextDay(referenceDate, target.day)
    due = isAfter(startOfDay(candidate), startOfDay(referenceDate)) ? candidate : addWeeks(candidate, 1)
  })
  consume(
    /\b(?:on|by)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i,
    (match) => {
      const parsed = parse(`${match[1]} ${match[2]} ${referenceDate.getFullYear()}`, 'MMMM d yyyy', referenceDate)
      if (!Number.isNaN(parsed.getTime())) {
        due = isAfter(startOfDay(parsed), startOfDay(referenceDate))
          ? parsed
          : new Date(parsed.getFullYear() + 1, parsed.getMonth(), parsed.getDate())
      }
    },
  )

  const title = cleanupTitle(working)
  const fallback = cleanupTitle(input)
  return {
    title: title || fallback,
    dueDate: due ? atFivePm(due) : null,
    priority,
    matched,
    usedFallbackTitle: title.length === 0,
  }
}

export function describeParsedTask(result: ParsedQuickTask, dateFormat = 'MMM d'): string {
  const parts: string[] = [`Priority: ${result.priority}`]
  if (result.matched.length > 0) parts.push(`Recognised: ${result.matched.join(', ')}`)
  if (result.dueDate) parts.push(`Due: ${format(new Date(result.dueDate), dateFormat)} at 5:00 PM`)
  return parts.join(' · ')
}
