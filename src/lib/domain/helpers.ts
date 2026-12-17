export function priorityOf(value: 'low' | 'medium' | 'high' | 'urgent'): number {
  return { urgent: 0, high: 1, medium: 2, low: 3 }[value]
}

export function ruleOf(): string {
  return 'daily'
}
