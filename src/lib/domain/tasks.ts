import {
  differenceInCalendarDays,
  endOfDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns'
import type { Priority, Task, TaskStatus } from '@/types/domain'
import { PRIORITY_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'
import { isTaskOverdue } from '@/lib/utils'

export interface TaskFilters {
  query?: string
  assigneeIds?: string[]
  priorities?: Priority[]
  labels?: string[]
  projectId?: string
  statuses?: TaskStatus[]
  due?: 'all' | 'overdue' | 'today' | 'week' | 'none'
}

export type TaskSort = 'manual' | 'due-asc' | 'due-desc' | 'priority' | 'title' | 'updated'

export function sortTasks(tasks: Task[], sort: TaskSort): Task[] {
  const copy = [...tasks]
  switch (sort) {
    case 'due-asc':
      return copy.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return a.order - b.order
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime()
      })
    case 'due-desc':
      return copy.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return a.order - b.order
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return parseISO(b.dueDate).getTime() - parseISO(a.dueDate).getTime()
      })
    case 'priority':
      return copy.sort(
        (a, b) => PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank || a.order - b.order,
      )
    case 'title':
      return copy.sort((a, b) => a.title.localeCompare(b.title))
    case 'updated':
      return copy.sort(
        (a, b) => parseISO(b.updatedAt).getTime() - parseISO(a.updatedAt).getTime(),
      )
    case 'manual':
    default:
      return copy.sort((a, b) => a.order - b.order)
  }
}

export function matchesTaskFilters(task: Task, filters: TaskFilters, now = new Date()): boolean {
  if (filters.projectId && task.projectId !== filters.projectId) return false
  if (filters.statuses?.length && !filters.statuses.includes(task.status)) return false
  if (filters.priorities?.length && !filters.priorities.includes(task.priority)) return false
  if (filters.assigneeIds?.length && !task.assigneeIds.some((id) => filters.assigneeIds?.includes(id))) {
    return false
  }
  if (filters.labels?.length && !task.labels.some((label) => filters.labels?.includes(label))) {
    return false
  }

  if (filters.query?.trim()) {
    const haystack = `${task.title} ${task.description} ${task.labels.join(' ')}`.toLowerCase()
    const terms = filters.query.toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.every((term) => haystack.includes(term))) return false
  }

  if (filters.due && filters.due !== 'all') {
    const due = task.dueDate ? parseISO(task.dueDate) : null
    if (filters.due === 'none') {
      if (due) return false
    } else if (!due || task.status === 'done') {
      return false
    } else if (filters.due === 'overdue') {
      if (!isTaskOverdue(task, now)) return false
    } else if (filters.due === 'today') {
      if (differenceInCalendarDays(due, now) !== 0) return false
    } else if (filters.due === 'week') {
      const diff = differenceInCalendarDays(due, now)
      if (diff < 0 || diff > 7) return false
    }
  }

  return true
}

export function filterTasks(tasks: Task[], filters: TaskFilters, now = new Date()): Task[] {
  return tasks.filter((task) => matchesTaskFilters(task, filters, now))
}

export function getProjectTasks(tasks: Task[], projectId: string): Task[] {
  return tasks.filter((task) => task.projectId === projectId)
}

export function calculateProjectProgress(tasks: Task[]): number {
  if (tasks.length === 0) return 0
  const completed = tasks.filter((task) => task.status === 'done').length
  return Math.round((completed / tasks.length) * 100)
}

export function getTaskStatusCounts(tasks: Task[]): Record<TaskStatus, number> {
  const counts: Record<TaskStatus, number> = {
    backlog: 0,
    todo: 0,
    'in-progress': 0,
    review: 0,
    done: 0,
  }
  for (const task of tasks) counts[task.status] += 1
  return counts
}

export function getSubtaskProgress(task: Pick<Task, 'subtasks'>): { done: number; total: number } {
  return {
    done: task.subtasks.filter((subtask) => subtask.completed).length,
    total: task.subtasks.length,
  }
}

export function getMyDayTasks(tasks: Task[], userId: string): Task[] {
  return tasks
    .filter(
      (task) =>
        task.isInMyDay &&
        task.status !== 'done' &&
        task.assigneeIds.includes(userId),
    )
    .sort((a, b) => {
      const aOrder = a.myDayOrder ?? Number.MAX_SAFE_INTEGER
      const bOrder = b.myDayOrder ?? Number.MAX_SAFE_INTEGER
      if (aOrder !== bOrder) return aOrder - bOrder
      return a.order - b.order
    })
}

/**
 * Suggestions for the My Day panel. Tasks due soon or urgent and assigned to the
 * current user, used only when they are not already pinned to the day.
 */
export function getMyDaySuggestions(tasks: Task[], userId: string, limit = 5): Task[] {
  const now = new Date()
  const soon = endOfDay(new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000))
  return tasks
    .filter((task) => {
      if (task.status === 'done' || task.isInMyDay || !task.assigneeIds.includes(userId)) return false
      const due = task.dueDate ? parseISO(task.dueDate) : null
      const dueSoon = due ? due.getTime() <= soon.getTime() : false
      return dueSoon || task.priority === 'urgent' || task.priority === 'high'
    })
    .sort((a, b) => {
      const dueCompare =
        (a.dueDate ? parseISO(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER) -
        (b.dueDate ? parseISO(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER)
      if (dueCompare !== 0) return dueCompare
      return PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank
    })
    .slice(0, limit)
}

export interface UpcomingDeadline {
  id: string
  kind: 'task' | 'project'
  title: string
  date: string
  priority: Priority
  projectId: string
  projectName: string
  link: string
}

export function getUpcomingDeadlines(
  tasks: Task[],
  projects: Array<{ id: string; name: string; dueDate: string | null; workspaceId: string }>,
  projectIds: Set<string>,
  daysAhead = 14,
  includeOverdue = true,
): UpcomingDeadline[] {
  const now = new Date()
  const rangeStart = includeOverdue ? subDays(startOfDay(now), 365) : startOfDay(now)
  const rangeEnd = endOfDay(new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000))
  const projectMap = new Map(projects.map((project) => [project.id, project]))
  const deadlines: UpcomingDeadline[] = []

  for (const task of tasks) {
    if (task.status === 'done' || !task.dueDate) continue
    const project = projectMap.get(task.projectId)
    if (!project || !projectIds.has(project.id)) continue
    const date = parseISO(task.dueDate)
    if (Number.isNaN(date.getTime()) || !isWithinInterval(date, { start: rangeStart, end: rangeEnd })) {
      continue
    }
    deadlines.push({
      id: `task-${task.id}`,
      kind: 'task',
      title: task.title,
      date: task.dueDate,
      priority: task.priority,
      projectId: project.id,
      projectName: project.name,
      link: `/app/projects/${project.id}/board?task=${task.id}`,
    })
  }

  for (const project of projects) {
    if (!projectIds.has(project.id) || !project.dueDate) continue
    const date = parseISO(project.dueDate)
    if (Number.isNaN(date.getTime()) || date.getTime() > rangeEnd.getTime()) continue
    if (date.getTime() < rangeStart.getTime()) continue
    deadlines.push({
      id: `project-${project.id}`,
      kind: 'project',
      title: `${project.name} deadline`,
      date: project.dueDate,
      priority: 'high',
      projectId: project.id,
      projectName: project.name,
      link: `/app/projects/${project.id}/overview`,
    })
  }

  return deadlines.sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())
}

export interface WorkspaceStats {
  totalTasks: number
  completedTasks: number
  pendingTasks: number
  overdueTasks: number
  upcomingTasks: number
  activeProjects: number
  completionRate: number
}

export function getWorkspaceStats(tasks: Task[], activeProjects: number, now = new Date()): WorkspaceStats {
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((task) => task.status === 'done').length
  const pendingTasks = totalTasks - completedTasks
  const overdueTasks = tasks.filter((task) => isTaskOverdue(task, now)).length
  const upcomingTasks = tasks.filter((task) => {
    if (task.status === 'done' || !task.dueDate) return false
    const diff = differenceInCalendarDays(parseISO(task.dueDate), now)
    return diff >= 0 && diff <= 7
  }).length
  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    upcomingTasks,
    activeProjects,
    completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
  }
}

export function groupTasks<T extends Task>(
  tasks: T[],
  groupBy: 'status' | 'priority' | 'assignee',
): Array<{ key: string; label: string; tasks: T[] }> {
  if (groupBy === 'status') {
    return TASK_STATUS_ORDER.map((status) => ({
      key: status,
      label: status === 'in-progress' ? 'In Progress' : status === 'todo' ? 'To Do' : status[0].toUpperCase() + status.slice(1),
      tasks: tasks.filter((task) => task.status === status),
    }))
  }
  if (groupBy === 'priority') {
    return (['urgent', 'high', 'medium', 'low'] as Priority[]).map((priority) => ({
      key: priority,
      label: PRIORITY_META[priority].label,
      tasks: tasks.filter((task) => task.priority === priority),
    }))
  }
  const assigneeIds = Array.from(new Set(tasks.flatMap((task) => task.assigneeIds)))
  const groups = assigneeIds.map((userId) => ({
    key: userId,
    label: userId,
    tasks: tasks.filter((task) => task.assigneeIds.includes(userId)),
  }))
  const unassigned = tasks.filter((task) => task.assigneeIds.length === 0)
  if (unassigned.length > 0) groups.push({ key: 'unassigned', label: 'Unassigned', tasks: unassigned })
  return groups
}
