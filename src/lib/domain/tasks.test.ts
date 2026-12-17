import { describe, expect, it } from 'vitest'
import { addDays, format, startOfDay } from 'date-fns'
import type { Project, Task } from '@/types/domain'
import {
  calculateProjectProgress,
  filterTasks,
  getMyDayTasks,
  getMyDaySuggestions,
  getProjectTasks,
  getUpcomingDeadlines,
  getWorkspaceStats,
  matchesTaskFilters,
  sortTasks,
  type TaskFilters,
} from '@/lib/domain/tasks'
import { priorityOf, ruleOf } from './helpers'

const now = new Date(2026, 11, 17, 10, 0, 0)
const iso = (offsetDays: number) => addDays(startOfDay(now), offsetDays).toISOString()

function buildTasks(): Task[] {
  return [
    {
      id: 't1', workspaceId: 'ws-a', projectId: 'p1', title: 'Design homepage hero', description: 'Hero and proof points', status: 'in-progress', priority: 'high', assigneeIds: ['u1'], dueDate: iso(1), labels: ['design'], subtasks: [], comments: [], attachments: [], history: [], order: 0, createdBy: 'u1', createdAt: iso(-3), updatedAt: iso(-1),
    },
    {
      id: 't2', workspaceId: 'ws-a', projectId: 'p1', title: 'Build responsive navigation', description: 'Sidebar and mobile drawer', status: 'todo', priority: 'urgent', assigneeIds: ['u1', 'u2'], dueDate: iso(-1), labels: ['frontend'], subtasks: [], comments: [], attachments: [], history: [], order: 1, createdBy: 'u1', createdAt: iso(-2), updatedAt: iso(-1),
    },
    {
      id: 't3', workspaceId: 'ws-a', projectId: 'p1', title: 'Write launch checklist', description: 'Accessibility and QA', status: 'done', priority: 'medium', assigneeIds: ['u2'], dueDate: iso(-2), labels: ['content'], subtasks: [], comments: [], attachments: [], history: [], order: 2, createdBy: 'u1', createdAt: iso(-5), updatedAt: iso(-2), completedAt: iso(-2),
    },
    {
      id: 't4', workspaceId: 'ws-a', projectId: 'p2', title: 'Research onboarding patterns', description: 'Compare three products', status: 'backlog', priority: 'low', assigneeIds: ['u1'], dueDate: null, labels: ['research'], subtasks: [], comments: [], attachments: [], history: [], order: 0, createdBy: 'u1', createdAt: iso(-6), updatedAt: iso(-3),
    },
    {
      id: 't5', workspaceId: 'ws-b', projectId: 'p3', title: 'Other workspace task', description: 'Should stay isolated', status: 'todo', priority: 'low', assigneeIds: ['u1'], dueDate: iso(0), labels: [], subtasks: [], comments: [], attachments: [], history: [], order: 0, createdBy: 'u1', createdAt: iso(-1), updatedAt: iso(-1),
    },
  ]
}

describe('task domain selectors', () => {
  it('calculates project progress from completed tasks only', () => {
    const tasks = getProjectTasks(buildTasks(), 'p1')
    expect(tasks).toHaveLength(3)
    expect(calculateProjectProgress(tasks)).toBe(33)
    expect(calculateProjectProgress([])).toBe(0)
  })

  it('filters by search query, assignee, priority, label and due bucket', () => {
    const tasks = getProjectTasks(buildTasks(), 'p1')
    expect(filterTasks(tasks, { query: 'responsive nav' }).map((t) => t.id)).toEqual(['t2'])
    expect(filterTasks(tasks, { assigneeIds: ['u2'] }).map((t) => t.id)).toEqual(['t2', 't3'])
    expect(filterTasks(tasks, { priorities: ['urgent', 'high'] }).map((t) => t.id)).toEqual(['t1', 't2'])
    expect(filterTasks(tasks, { labels: ['content'] }).map((t) => t.id)).toEqual(['t3'])
    expect(filterTasks(tasks, { due: 'overdue', statuses: ['todo', 'in-progress'] }, now).map((t) => t.id)).toEqual(['t2'])
    expect(filterTasks(tasks, { due: 'today' }, now)).toHaveLength(0)
    expect(filterTasks(tasks, { due: 'week' }, now).map((t) => t.id)).toEqual(['t1'])
    expect(filterTasks(tasks, { due: 'none' }, now).map((t) => t.id)).toEqual([])
  })

  it('filters overdue using calendar days rather than time of day', () => {
    const dueToday: Task = { ...buildTasks()[0], dueDate: new Date(2026, 11, 17, 23, 59).toISOString() }
    expect(matchesTaskFilters(dueToday, { due: 'overdue' }, now)).toBe(false)
    expect(matchesTaskFilters(dueToday, { due: 'today' }, now)).toBe(true)
  })

  it('sorts tasks by priority, due date, title and updated time', () => {
    const tasks = getProjectTasks(buildTasks(), 'p1')
    expect(sortTasks(tasks, 'priority').map((t) => t.id)).toEqual(['t2', 't1', 't3'])
    expect(sortTasks(tasks, 'due-asc').map((t) => t.id)).toEqual(['t3', 't2', 't1'])
    expect(sortTasks(tasks, 'title').map((t) => t.id)).toEqual(['t2', 't1', 't3'])
    expect(sortTasks(tasks, 'updated').map((t) => t.id)).toEqual(['t1', 't2', 't3'])
  })

  it('orders My Day tasks by myDayOrder and hides completed ones', () => {
    const tasks = buildTasks().map((task) =>
      task.id === 't1' ? { ...task, isInMyDay: true, myDayOrder: 2 } : task.id === 't2' ? { ...task, isInMyDay: true, myDayOrder: 1 } : task.id === 't3' ? { ...task, isInMyDay: true, myDayOrder: 0 } : task,
    )
    expect(getMyDayTasks(tasks.filter((t) => t.workspaceId === 'ws-a'), 'u1').map((t) => t.id)).toEqual(['t2', 't1'])
  })

  it('suggests high-priority or soon-due tasks not already on My Day', () => {
    const tasks = buildTasks().filter((t) => t.workspaceId === 'ws-a')
    const suggestions = getMyDaySuggestions(tasks, 'u1', 5)
    expect(suggestions.map((t) => t.id)).toEqual(['t2', 't1'])
  })

  it('calculates workspace stats from filtered tasks only', () => {
    const workspaceTasks = buildTasks().filter((t) => t.workspaceId === 'ws-a')
    expect(getWorkspaceStats(workspaceTasks, 2, now)).toEqual({
      totalTasks: 4,
      completedTasks: 1,
      pendingTasks: 3,
      overdueTasks: 1,
      upcomingTasks: 1,
      activeProjects: 2,
      completionRate: 25,
    })
  })

  it('builds upcoming deadlines across tasks and projects, keeping workspaces separate', () => {
    const projects: Project[] = [
      { id: 'p1', workspaceId: 'ws-a', name: 'Website', description: '', color: '#1b7a67', priority: 'high', status: 'active', dueDate: iso(5), startDate: null, memberIds: [], createdAt: iso(-10), updatedAt: iso(-1) },
      { id: 'p3', workspaceId: 'ws-b', name: 'Other', description: '', color: '#1b7a67', priority: 'low', status: 'active', dueDate: iso(2), startDate: null, memberIds: [], createdAt: iso(-10), updatedAt: iso(-1) },
    ]
    const deadlines = getUpcomingDeadlines(buildTasks(), projects, new Set(['p1']), 14, true)
    expect(deadlines.map((d) => d.id)).toEqual(['task-t2', 'task-t1', 'project-p1'])
    expect(deadlines.some((d) => d.projectId === 'p3')).toBe(false)
  })

  it('format helper sanity', () => {
    expect(format(now, 'yyyy-MM-dd')).toBe('2026-12-17')
    expect(priorityOf('urgent')).toBe(0)
    expect(ruleOf()).toBe('daily')
  })
})

void (null as unknown as TaskFilters)
