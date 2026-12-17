import { eachDayOfInterval, endOfDay, format, parseISO, startOfDay, subDays } from 'date-fns'
import type { AnalyticsRange, Project } from '@/types/domain'
import { PRIORITY_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'

export interface CompletionDatum {
  date: string
  label: string
  completed: number
  created: number
}

type TaskLike = {
  status: string
  createdAt: string
  completedAt?: string | null
  updatedAt: string
  projectId: string
  priority: keyof typeof PRIORITY_META
}

export function getCompletionTrend(tasks: TaskLike[], days = 7, now = new Date()): CompletionDatum[] {
  const start = startOfDay(subDays(now, days - 1))
  const end = endOfDay(now)
  return eachDayOfInterval({ start, end }).map((day) => {
    const key = format(day, 'yyyy-MM-dd')
    const completed = tasks.filter((task) => {
      if (task.status !== 'done') return false
      const completedDate = task.completedAt ?? task.updatedAt
      return format(parseISO(completedDate), 'yyyy-MM-dd') === key
    }).length
    const created = tasks.filter((task) => format(parseISO(task.createdAt), 'yyyy-MM-dd') === key).length
    return { date: key, label: format(day, 'EEE'), completed, created }
  })
}

export function getStatusDistribution(tasks: TaskLike[]): Array<{
  status: string
  label: string
  value: number
  percent: number
}> {
  const total = tasks.length
  return TASK_STATUS_ORDER.map((status) => {
    const value = tasks.filter((task) => task.status === status).length
    const label =
      status === 'in-progress' ? 'In Progress' : status === 'todo' ? 'To Do' : status === 'done' ? 'Done' : status[0].toUpperCase() + status.slice(1)
    return {
      status,
      label,
      value,
      percent: total > 0 ? Math.round((value / total) * 100) : 0,
    }
  })
}

export function getCompletionByProject(tasks: TaskLike[], projects: Project[]): Array<{
  projectId: string
  name: string
  completed: number
  total: number
  percent: number
  color: string
}> {
  return projects.map((project) => {
    const projectTasks = tasks.filter((task) => task.projectId === project.id)
    const completed = projectTasks.filter((task) => task.status === 'done').length
    const total = projectTasks.length
    return {
      projectId: project.id,
      name: project.name,
      completed,
      total,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
      color: project.color,
    }
  })
}

export function getRangeLabel(range: AnalyticsRange): string {
  if (range === '7d') return 'Last 7 days'
  if (range === '30d') return 'Last 30 days'
  return 'This week'
}

export function getMostProductiveDay(trend: CompletionDatum[]): CompletionDatum | null {
  if (trend.length === 0) return null
  return trend.reduce((best, day) => (day.completed > best.completed ? day : best), trend[0])
}
