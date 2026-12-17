import { format, formatDistanceToNow, isToday, isYesterday, parseISO, startOfDay } from 'date-fns'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { DateFormat, Priority, Task, TaskStatus } from '@/types/domain'
import { PRIORITY_META } from '@/lib/domain/constants'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

let idCounter = 0

/** Creates a collision-resistant ID without depending on a server or crypto support. */
export function createId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${randomPart}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step
}

export function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = parseISO(iso)
  if (Number.isNaN(date.getTime())) return ''
  return format(date, 'yyyy-MM-dd')
}

/** Converts a yyyy-MM-dd input value to a local ISO timestamp (default 5pm). */
export function fromDateInputValue(value: string, hour = 17): string | null {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(year, month - 1, day, hour, 0, 0, 0)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function dayKey(date: Date | string): string {
  const value = typeof date === 'string' ? parseISO(date) : date
  if (Number.isNaN(value.getTime())) return ''
  return format(value, 'yyyy-MM-dd')
}

export function formatWithPreference(
  iso: string | null | undefined,
  preference: DateFormat = 'MMM d, yyyy',
  fallback = '—',
): string {
  if (!iso) return fallback
  const date = parseISO(iso)
  if (Number.isNaN(date.getTime())) return fallback
  return format(date, preference)
}

export function formatShortDate(iso: string | null | undefined, fallback = 'No date'): string {
  if (!iso) return fallback
  const date = parseISO(iso)
  if (Number.isNaN(date.getTime())) return fallback
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return format(date, sameYear ? 'MMM d' : 'MMM d, yyyy')
}

export function formatRelativeTime(iso: string | null | undefined, fallback = 'just now'): string {
  if (!iso) return fallback
  const date = parseISO(iso)
  if (Number.isNaN(date.getTime())) return fallback
  const diffSeconds = Math.abs(Date.now() - date.getTime()) / 1000
  if (diffSeconds < 45) return 'just now'
  return formatDistanceToNow(date, { addSuffix: true })
}

export function formatDateTime(iso: string | null | undefined, fallback = '—'): string {
  if (!iso) return fallback
  const date = parseISO(iso)
  if (Number.isNaN(date.getTime())) return fallback
  return format(date, "MMM d, yyyy 'at' h:mm a")
}

export function formatTime(date: Date): string {
  return format(date, 'h:mm a')
}

export function parseLocalDateTime(dateValue: string, timeValue = '09:00'): string | null {
  if (!dateValue) return null
  const [year, month, day] = dateValue.split('-').map(Number)
  const [hours, minutes] = timeValue.split(':').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day, hours || 0, minutes || 0, 0, 0).toISOString()
}

export function getPriorityRank(priority: Priority): number {
  return PRIORITY_META[priority].rank
}

export function isTaskOverdue(task: Pick<Task, 'dueDate' | 'status'>, now = new Date()): boolean {
  if (!task.dueDate || task.status === 'done') return false
  const due = parseISO(task.dueDate)
  if (Number.isNaN(due.getTime())) return false
  return startOfDay(due).getTime() < startOfDay(now).getTime()
}

export function isTaskDueToday(task: Pick<Task, 'dueDate' | 'status'>, now = new Date()): boolean {
  if (!task.dueDate || task.status === 'done') return false
  const due = parseISO(task.dueDate)
  if (Number.isNaN(due.getTime())) return false
  return startOfDay(due).getTime() === startOfDay(now).getTime()
}

export function statusLabel(status: TaskStatus): string {
  return (
    {
      backlog: 'Backlog',
      todo: 'To Do',
      'in-progress': 'In Progress',
      review: 'In Review',
      done: 'Completed',
    } satisfies Record<TaskStatus, string>
  )[status]
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

export function formatPercent(value: number): string {
  return `${Math.round(clamp(value, 0, 100))}%`
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
