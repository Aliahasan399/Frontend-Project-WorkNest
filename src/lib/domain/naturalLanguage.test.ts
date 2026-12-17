import { describe, expect, it } from 'vitest'
import { addDays, startOfDay } from 'date-fns'
import { parseQuickTask } from '@/lib/domain/naturalLanguage'

const reference = new Date(2026, 11, 17, 10, 0, 0) // Thursday, Dec 17 2026

function dueDay(result: ReturnType<typeof parseQuickTask>) {
  return result.dueDate ? new Date(result.dueDate).getDate() : null
}

describe('natural-language quick task parser', () => {
  it('extracts title, priority and relative date from a natural sentence', () => {
    const result = parseQuickTask('Finish React assignment tomorrow high priority.', reference)
    expect(result.title).toBe('Finish React assignment')
    expect(result.priority).toBe('high')
    expect(dueDay(result)).toBe(18)
    expect(new Date(result.dueDate!).getHours()).toBe(17)
  })

  it('understands "in N days" and urgent aliases', () => {
    const result = parseQuickTask('Review pull request in 2 days urgent', reference)
    expect(result.title).toBe('Review pull request')
    expect(result.priority).toBe('urgent')
    expect(dueDay(result)).toBe(19)
  })

  it('preserves words like "High-fidelity" unless an explicit priority phrase is present', () => {
    const result = parseQuickTask('High-fidelity mockups low priority', reference)
    expect(result.title).toBe('High-fidelity mockups')
    expect(result.priority).toBe('low')
    expect(result.dueDate).toBeNull()
  })

  it('supports p1–p4 priority tokens', () => {
    expect(parseQuickTask('Fix login bug p1', reference).priority).toBe('urgent')
    expect(parseQuickTask('Tidy docs p4', reference).priority).toBe('low')
  })

  it('parses explicit weekday phrases without stealing ordinary weekdays from titles', () => {
    const plan = parseQuickTask('Plan Monday standup', reference)
    expect(plan.title).toBe('Plan Monday standup')
    expect(plan.dueDate).toBeNull()

    const explicit = parseQuickTask('Submit literature review on Friday high priority', reference)
    expect(explicit.title).toBe('Submit literature review')
    expect(explicit.priority).toBe('high')
    expect(dueDay(explicit)).toBe(18)
  })

  it('parses next weekday, month dates and next week', () => {
    expect(new Date(parseQuickTask('Call mentor next monday', reference).dueDate!).getDate()).toBe(21)
    expect(new Date(parseQuickTask('Renew library books on December 24', reference).dueDate!).getDate()).toBe(24)
    expect(new Date(parseQuickTask('Draft plan next week', reference).dueDate!).getDate()).toBe(24)
  })

  it('keeps the original text as a fallback title when everything was a date or priority', () => {
    const result = parseQuickTask('tomorrow urgent', reference)
    expect(result.title).toBe('Tomorrow urgent')
    expect(result.usedFallbackTitle).toBe(true)
    expect(startOfDay(addDays(reference, 1)).getDate()).toBe(dueDay(result))
  })
})
