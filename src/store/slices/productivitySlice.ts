import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import type {
  CalendarEvent,
  Habit,
  HabitFrequency,
  QuickCapture,
  QuickCaptureType,
} from '@/types/domain'
import { HABIT_COLORS } from '@/lib/domain/constants'
import { createId, dayKey, nowIso } from '@/lib/utils'
import { addNotification, getActor, recordActivity } from '@/store/mutators'
import type { StoreSlice } from '@/store/types'

export interface CreateEventInput {
  workspaceId?: string
  projectId?: string | null
  title: string
  description?: string
  type: CalendarEvent['type']
  start: string
  end?: string
  allDay?: boolean
  location?: string
}

export type EventPatch = Partial<
  Pick<CalendarEvent, 'title' | 'description' | 'type' | 'start' | 'end' | 'allDay' | 'location' | 'projectId'>
>

export interface CreateHabitInput {
  name: string
  color?: string
  frequency: HabitFrequency
  goalPerWeek?: number
}

export type HabitPatch = Partial<Pick<Habit, 'name' | 'color' | 'frequency' | 'goalPerWeek'>>

export interface CreateCaptureInput {
  type: QuickCaptureType
  title: string
  body?: string
  dueDate?: string | null
}

export interface CapturePatch {
  title?: string
  body?: string
  dueDate?: string | null
  status?: QuickCapture['status']
}

export interface ProductivitySlice {
  markNotificationRead: (notificationId: string, read?: boolean) => void
  markAllNotificationsRead: () => void
  clearNotification: (notificationId: string) => void
  clearReadNotifications: () => void
  refreshDeadlineNotifications: () => void

  createEvent: (input: CreateEventInput) => string | null
  updateEvent: (eventId: string, patch: EventPatch) => void
  deleteEvent: (eventId: string) => CalendarEvent | null
  restoreEvent: (event: CalendarEvent) => void

  createHabit: (input: CreateHabitInput) => string | null
  updateHabit: (habitId: string, patch: HabitPatch) => void
  deleteHabit: (habitId: string) => Habit | null
  restoreHabit: (habit: Habit) => void
  toggleHabitCompletion: (habitId: string, dateKey: string) => boolean

  createCapture: (input: CreateCaptureInput) => string | null
  updateCapture: (captureId: string, patch: CapturePatch) => void
  deleteCapture: (captureId: string) => void
  archiveCapture: (captureId: string) => void
  convertCaptureToTask: (captureId: string, projectId?: string) => string | null
}

function validDate(value: string | undefined): boolean {
  return Boolean(value && !Number.isNaN(Date.parse(value)))
}

export const createProductivitySlice: StoreSlice<ProductivitySlice> = (set, get) => ({
  markNotificationRead: (notificationId, read = true) => {
    set((draft) => {
      const notification = draft.data.notifications.find((item) => item.id === notificationId)
      if (notification) notification.read = read
    })
  },

  markAllNotificationsRead: () => {
    const userId = get().currentUserId
    if (!userId) return
    set((draft) => {
      for (const notification of draft.data.notifications) {
        if (notification.userId === userId) notification.read = true
      }
    })
  },

  clearNotification: (notificationId) => {
    set((draft) => {
      draft.data.notifications = draft.data.notifications.filter((item) => item.id !== notificationId)
    })
  },

  clearReadNotifications: () => {
    const userId = get().currentUserId
    if (!userId) return
    set((draft) => {
      draft.data.notifications = draft.data.notifications.filter(
        (item) => !(item.userId === userId && item.read),
      )
    })
  },

  refreshDeadlineNotifications: () => {
    const state = get()
    const userId = state.currentUserId
    if (!userId) return
    const preferences = state.preferencesByUser[userId]
    if (preferences && !preferences.notifications.deadlines) return
    const now = new Date()
    const userWorkspaces = new Set(
      state.data.workspaces
        .filter((workspace) => workspace.members.some((member) => member.userId === userId))
        .map((workspace) => workspace.id),
    )

    set((draft) => {
      const projectMap = new Map(draft.data.projects.map((project) => [project.id, project]))
      for (const task of draft.data.tasks) {
        if (task.status === 'done' || !task.dueDate) continue
        if (!task.assigneeIds.includes(userId)) continue
        if (!userWorkspaces.has(task.workspaceId)) continue
        const project = projectMap.get(task.projectId)
        if (!project || project.status === 'completed') continue
        const due = parseISO(task.dueDate)
        if (Number.isNaN(due.getTime())) continue
        const diffDays = differenceInCalendarDays(due, now)
        const link = `/app/projects/${task.projectId}/board?task=${task.id}`
        if (diffDays < 0) {
          addNotification(draft, {
            userId,
            workspaceId: task.workspaceId,
            type: 'deadline',
            title: 'A task is overdue',
            message: `“${task.title}” was due ${format(due, 'MMM d')}.`,
            link,
            dedupeKey: `overdue:${task.id}:${dayKey(due)}`,
          })
        } else if (diffDays <= 2) {
          const title = diffDays === 0 ? 'A task is due today' : diffDays === 1 ? 'A task is due tomorrow' : 'A task is due soon'
          addNotification(draft, {
            userId,
            workspaceId: task.workspaceId,
            type: 'deadline',
            title,
            message: `“${task.title}” is due ${diffDays === 0 ? 'today' : format(due, 'MMM d')} at 5:00 PM.`,
            link,
            dedupeKey: `deadline:${task.id}:${dayKey(due)}`,
          })
        }
      }
    })
  },

  createEvent: (input) => {
    const title = input.title.trim()
    const state = get()
    const actor = getActor(state)
    const workspaceId = input.workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!title || !workspace || !validDate(input.start)) return null
    if (input.end && !validDate(input.end)) return null
    const projectId = input.projectId
      ? state.data.projects.some((project) => project.id === input.projectId && project.workspaceId === workspace.id)
        ? input.projectId
        : null
      : null
    const eventId = createId('ev')
    const now = nowIso()
    set((draft) => {
      draft.data.events.push({
        id: eventId,
        workspaceId: workspace.id,
        projectId,
        title,
        description: input.description?.trim(),
        type: input.type,
        start: input.start,
        end: input.end,
        allDay: input.allDay ?? false,
        location: input.location?.trim() || undefined,
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      recordActivity(draft, {
        workspaceId: workspace.id,
        projectId,
        actorId: actor.id,
        verb: 'scheduled',
        entityType: 'calendar',
        entityId: eventId,
        entityTitle: title,
      })
    })
    return eventId
  },

  updateEvent: (eventId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const event = draft.data.events.find((item) => item.id === eventId)
      if (!event) return
      if (patch.title !== undefined) {
        const title = patch.title.trim()
        if (title) event.title = title
      }
      if (patch.description !== undefined) {
        const trimmed = patch.description.trim()
        event.description = trimmed || undefined
      }
      if (patch.type !== undefined) event.type = patch.type
      if (patch.start !== undefined && validDate(patch.start)) event.start = patch.start
      event.end = patch.end && validDate(patch.end) ? patch.end : undefined
      if (patch.allDay !== undefined) event.allDay = patch.allDay
      if (patch.location !== undefined) event.location = patch.location.trim() || undefined
      if (patch.projectId !== undefined) {
        const valid = patch.projectId
          ? draft.data.projects.some(
              (project) => project.id === patch.projectId && project.workspaceId === event.workspaceId,
            )
          : false
        event.projectId = valid ? (patch.projectId ?? null) : null
      }
      event.updatedAt = nowIso()
      recordActivity(draft, {
        workspaceId: event.workspaceId,
        projectId: event.projectId,
        actorId: actor.id,
        verb: 'updated the event',
        entityType: 'calendar',
        entityId: event.id,
        entityTitle: event.title,
      })
    })
  },

  deleteEvent: (eventId) => {
    const state = get()
    const event = state.data.events.find((item) => item.id === eventId)
    if (!event) return null
    const actor = getActor(state)
    set((draft) => {
      draft.data.events = draft.data.events.filter((item) => item.id !== eventId)
      recordActivity(draft, {
        workspaceId: event.workspaceId,
        projectId: event.projectId,
        actorId: actor.id,
        verb: 'removed the event',
        entityType: 'calendar',
        entityTitle: event.title,
      })
    })
    return structuredClone(event)
  },

  restoreEvent: (event) => {
    const state = get()
    if (state.data.events.some((item) => item.id === event.id)) return
    if (!state.data.workspaces.some((item) => item.id === event.workspaceId)) return
    set((draft) => {
      draft.data.events.push(structuredClone(event))
    })
  },

  createHabit: (input) => {
    const name = input.name.trim()
    const state = get()
    const actor = getActor(state)
    const workspaceId = state.activeWorkspaceId ?? state.data.workspaces[0]?.id
    if (!name || !workspaceId) return null
    const habitId = createId('habit')
    const now = nowIso()
    const goal = input.frequency === 'weekly' ? Math.min(7, Math.max(1, Math.round(input.goalPerWeek ?? 3))) : undefined
    set((draft) => {
      draft.data.habits.push({
        id: habitId,
        userId: actor.id,
        workspaceId,
        name,
        color: input.color ?? HABIT_COLORS[0],
        frequency: input.frequency,
        goalPerWeek: goal,
        createdAt: now,
        completions: [],
      })
      recordActivity(draft, {
        workspaceId,
        actorId: actor.id,
        verb: 'created the habit',
        entityType: 'habit',
        entityId: habitId,
        entityTitle: name,
      })
    })
    return habitId
  },

  updateHabit: (habitId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const habit = draft.data.habits.find((item) => item.id === habitId && item.userId === actor.id)
      if (!habit) return
      if (patch.name !== undefined) {
        const next = patch.name.trim()
        if (next) habit.name = next.slice(0, 100)
      }
      if (patch.color !== undefined) habit.color = patch.color
      if (patch.frequency !== undefined) {
        habit.frequency = patch.frequency
        if (patch.frequency === 'weekly') {
          habit.goalPerWeek = Math.min(7, Math.max(1, Math.round(patch.goalPerWeek ?? habit.goalPerWeek ?? 3)))
        } else {
          habit.goalPerWeek = undefined
        }
      } else if (patch.goalPerWeek !== undefined && habit.frequency === 'weekly') {
        habit.goalPerWeek = Math.min(7, Math.max(1, Math.round(patch.goalPerWeek)))
      }
    })
  },

  deleteHabit: (habitId) => {
    const state = get()
    const actor = getActor(state)
    const habit = state.data.habits.find((item) => item.id === habitId && item.userId === actor.id)
    if (!habit) return null
    set((draft) => {
      draft.data.habits = draft.data.habits.filter((item) => item.id !== habitId)
    })
    return structuredClone(habit)
  },

  restoreHabit: (habit) => {
    if (get().data.habits.some((item) => item.id === habit.id)) return
    set((draft) => {
      draft.data.habits.push(structuredClone(habit))
    })
  },

  toggleHabitCompletion: (habitId, dateKey) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false
    const todayKey = dayKey(new Date())
    if (dateKey > todayKey) return false
    const state = get()
    const actor = getActor(state)
    const habit = state.data.habits.find((item) => item.id === habitId && item.userId === actor.id)
    if (!habit || !state.data.workspaces.some((workspace) => workspace.id === habit.workspaceId)) return false
    let nowCompleted = false
    set((draft) => {
      const target = draft.data.habits.find((item) => item.id === habitId)
      if (!target) return
      const index = target.completions.indexOf(dateKey)
      if (index >= 0) {
        target.completions.splice(index, 1)
        nowCompleted = false
      } else {
        target.completions.push(dateKey)
        target.completions.sort()
        nowCompleted = true
        recordActivity(draft, {
          workspaceId: target.workspaceId,
          actorId: actor.id,
          verb: 'checked in on the habit',
          entityType: 'habit',
          entityId: target.id,
          entityTitle: target.name,
        })
      }
    })
    return nowCompleted
  },

  createCapture: (input) => {
    const title = input.title.trim()
    const state = get()
    const actor = getActor(state)
    const workspaceId = state.activeWorkspaceId ?? state.data.workspaces[0]?.id
    if (!title || !workspaceId) return null
    const captureId = createId('cap')
    set((draft) => {
      draft.data.captures.unshift({
        id: captureId,
        workspaceId,
        userId: actor.id,
        type: input.type,
        title,
        body: input.body?.trim() ?? '',
        dueDate: input.dueDate ?? null,
        createdAt: nowIso(),
        status: 'inbox',
      })
    })
    return captureId
  },

  updateCapture: (captureId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const capture = draft.data.captures.find((item) => item.id === captureId && item.userId === actor.id)
      if (!capture) return
      if (patch.title !== undefined) {
        const next = patch.title.trim()
        if (next) capture.title = next
      }
      if (patch.body !== undefined) capture.body = patch.body.trim()
      if (patch.dueDate !== undefined) capture.dueDate = patch.dueDate
      if (patch.status !== undefined) capture.status = patch.status
    })
  },

  deleteCapture: (captureId) => {
    const actor = getActor(get())
    set((draft) => {
      draft.data.captures = draft.data.captures.filter(
        (item) => !(item.id === captureId && item.userId === actor.id),
      )
    })
  },

  archiveCapture: (captureId) => {
    const actor = getActor(get())
    set((draft) => {
      const capture = draft.data.captures.find((item) => item.id === captureId && item.userId === actor.id)
      if (capture) capture.status = 'archived'
    })
  },

  convertCaptureToTask: (captureId, projectId) => {
    const state = get()
    const capture = state.data.captures.find((item) => item.id === captureId)
    if (!capture || capture.userId !== state.currentUserId) return null
    let targetProjectId = projectId
    if (!targetProjectId) {
      const project = state.data.projects.find((item) => item.workspaceId === capture.workspaceId)
      targetProjectId = project?.id
    }
    if (!targetProjectId) {
      const created = get().createProject({
        name: 'Inbox',
        description: 'Captured work waiting to be organised.',
        color: '#5a6675',
        priority: 'medium',
        workspaceId: capture.workspaceId,
      })
      targetProjectId = created ?? undefined
    }
    if (!targetProjectId) return null
    const taskId = get().createTask({
      projectId: targetProjectId,
      title: capture.title,
      description: capture.body || `Captured from Quick Capture as a ${capture.type}.`,
      priority: capture.type === 'reminder' ? 'high' : 'medium',
      assigneeIds: [capture.userId],
      dueDate: capture.dueDate ?? null,
      labels: ['captured'],
    })
    if (taskId) {
      get().updateCapture(captureId, { status: 'processed' })
    }
    return taskId
  },
})
