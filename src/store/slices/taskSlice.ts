import { format, parseISO } from 'date-fns'
import type { Comment, Priority, Task, TaskAttachment, TaskStatus } from '@/types/domain'
import { PRIORITY_META, TASK_STATUS_META } from '@/lib/domain/constants'
import { createId, nowIso } from '@/lib/utils'
import {
  addNotification,
  addTaskHistory,
  createComment,
  getActor,
  notifyCommentAudience,
  recordActivity,
  snippet,
} from '@/store/mutators'
import type { StoreSlice } from '@/store/types'

export interface CreateTaskInput {
  projectId: string
  title: string
  description?: string
  status?: TaskStatus
  priority?: Priority
  assigneeIds?: string[]
  dueDate?: string | null
  labels?: string[]
  subtasks?: string[]
  isInMyDay?: boolean
}

export type TaskPatch = Partial<
  Pick<Task, 'title' | 'description' | 'priority' | 'status' | 'assigneeIds' | 'dueDate' | 'labels' | 'isInMyDay' | 'myDayOrder'>
>

export interface NewAttachmentInput {
  name: string
  size: number
  mimeType: string
}

export interface TaskSlice {
  createTask: (input: CreateTaskInput) => string | null
  updateTask: (taskId: string, patch: TaskPatch) => void
  toggleTaskComplete: (taskId: string) => TaskStatus | null
  moveTask: (taskId: string, status: TaskStatus, targetIndex?: number) => boolean
  deleteTask: (taskId: string) => Task | null
  restoreTask: (task: Task) => void
  duplicateTask: (taskId: string) => string | null
  addSubtask: (taskId: string, title: string) => string | null
  toggleSubtask: (taskId: string, subtaskId: string) => void
  deleteSubtask: (taskId: string, subtaskId: string) => void
  addTaskComment: (taskId: string, body: string, parentId?: string | null) => string | null
  updateTaskComment: (taskId: string, commentId: string, body: string) => boolean
  deleteTaskComment: (taskId: string, commentId: string) => boolean
  toggleTaskCommentResolved: (taskId: string, commentId: string) => void
  addTaskAttachment: (taskId: string, attachment: NewAttachmentInput) => string | null
  removeTaskAttachment: (taskId: string, attachmentId: string) => void
  addTaskToMyDay: (taskId: string) => boolean
  removeTaskFromMyDay: (taskId: string) => void
  reorderMyDay: (orderedTaskIds: string[]) => void
}

function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

function formatDueLabel(dueDate: string | null): string {
  if (!dueDate) return 'No due date'
  const date = parseISO(dueDate)
  return Number.isNaN(date.getTime()) ? 'an invalid date' : format(date, 'MMM d, yyyy')
}

function taskLink(task: Pick<Task, 'projectId' | 'id'>): string {
  return `/app/projects/${task.projectId}/board?task=${task.id}`
}

export const createTaskSlice: StoreSlice<TaskSlice> = (set, get) => ({
  createTask: (input) => {
    const title = input.title.trim()
    const state = get()
    const actor = getActor(state)
    const project = state.data.projects.find((item) => item.id === input.projectId)
    if (!title || !project) return null
    const workspace = state.data.workspaces.find((item) => item.id === project.workspaceId)
    if (!workspace) return null

    const memberIds = new Set(workspace.members.map((member) => member.userId))
    const assigneeIds = (input.assigneeIds ?? []).filter((id) => memberIds.has(id))
    const taskId = createId('t')
    const now = nowIso()
    const isDone = input.status === 'done'
    const status = input.status ?? 'todo'

    set((draft) => {
      const projectTasks = draft.data.tasks.filter((task) => task.projectId === project.id)
      const nextOrder =
        Math.max(-1, ...projectTasks.filter((task) => task.status === status).map((task) => task.order)) + 1
      let myDayOrder: number | undefined
      if (input.isInMyDay) {
        myDayOrder =
          Math.max(
            -1,
            ...draft.data.tasks
              .filter((task) => task.workspaceId === project.workspaceId && task.isInMyDay)
              .map((task) => task.myDayOrder ?? -1),
          ) + 1
      }
      const task: Task = {
        id: taskId,
        workspaceId: project.workspaceId,
        projectId: project.id,
        title,
        description: input.description?.trim() ?? '',
        status,
        priority: input.priority ?? 'medium',
        assigneeIds,
        dueDate: input.dueDate ?? null,
        labels: (input.labels ?? []).map((label) => label.trim().toLowerCase()).filter(Boolean),
        subtasks: (input.subtasks ?? [])
          .map((subtask) => subtask.trim())
          .filter(Boolean)
          .map((subtaskTitle) => ({ id: createId('s'), title: subtaskTitle, completed: false })),
        comments: [],
        attachments: [],
        history: [
          {
            id: createId('th'),
            actorId: actor.id,
            message: 'created this task',
            createdAt: now,
          },
        ],
        order: nextOrder,
        isInMyDay: input.isInMyDay,
        myDayOrder,
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
        completedAt: isDone ? now : null,
      }
      if (isDone) {
        task.history.push({ id: createId('th'), actorId: actor.id, message: 'completed this task', createdAt: now })
      }
      draft.data.tasks.push(task)
      recordActivity(draft, {
        workspaceId: project.workspaceId,
        projectId: project.id,
        actorId: actor.id,
        verb: 'created a task',
        entityType: 'task',
        entityId: taskId,
        entityTitle: title,
      })
      for (const userId of assigneeIds) {
        if (userId === actor.id) continue
        addNotification(draft, {
          userId,
          workspaceId: project.workspaceId,
          type: 'assignment',
          title: `${actor.name.split(' ')[0]} assigned you a task`,
          message: `“${title}” is on your list.`,
          link: taskLink(task),
        })
      }
    })
    return taskId
  },

  updateTask: (taskId, patch) => {
    const state = get()
    const actor = getActor(state)
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      const workspace = draft.data.workspaces.find((item) => item.id === task.workspaceId)
      if (!workspace) return
      const now = nowIso()
      const historyMessages: string[] = []
      let activityVerb: string | null = null
      let shouldUpdate = false
      const previousTitle = task.title

      if (patch.title !== undefined) {
        const nextTitle = patch.title.trim()
        if (nextTitle && nextTitle !== task.title) {
          task.title = nextTitle
          historyMessages.push('renamed this task')
          activityVerb = 'renamed a task'
          shouldUpdate = true
        }
      }

      if (patch.description !== undefined && patch.description.trim() !== task.description) {
        task.description = patch.description.trim()
        historyMessages.push('updated the description')
        activityVerb = activityVerb ?? 'updated a task'
        shouldUpdate = true
      }

      if (patch.status !== undefined && patch.status !== task.status) {
        const nextStatus = patch.status
        task.status = nextStatus
        task.completedAt = nextStatus === 'done' ? now : null
        const label = TASK_STATUS_META[nextStatus].label
        historyMessages.push(`moved this task to ${label}`)
        activityVerb = `moved a task to ${label}`
        shouldUpdate = true
      }

      if (patch.priority !== undefined && patch.priority !== task.priority) {
        task.priority = patch.priority
        historyMessages.push(`changed priority to ${PRIORITY_META[patch.priority].label}`)
        activityVerb = 'changed the priority of a task'
        shouldUpdate = true
      }

      if (patch.assigneeIds !== undefined) {
        const memberIds = new Set(workspace.members.map((member) => member.userId))
        const nextAssignees = Array.from(new Set(patch.assigneeIds.filter((id) => memberIds.has(id))))
        const added = nextAssignees.filter((id) => !task.assigneeIds.includes(id))
        const removed = task.assigneeIds.filter((id) => !nextAssignees.includes(id))
        if (added.length > 0 || removed.length > 0) {
          for (const userId of removed) {
            const user = draft.data.users.find((candidate) => candidate.id === userId)
            if (user) historyMessages.push(`unassigned ${user.name}`)
          }
          for (const userId of added) {
            const user = draft.data.users.find((candidate) => candidate.id === userId)
            if (user) {
              historyMessages.push(`assigned ${user.name}`)
              if (userId !== actor.id) {
                addNotification(draft, {
                  userId,
                  workspaceId: task.workspaceId,
                  type: 'assignment',
                  title: `${actor.name.split(' ')[0]} assigned you a task`,
                  message: `“${task.title}” is on your list.`,
                  link: taskLink(task),
                })
              }
            }
          }
          task.assigneeIds = nextAssignees
          activityVerb = added.length > 0 ? 'assigned a task' : 'updated assignees on a task'
          shouldUpdate = true
        }
      }

      if (patch.dueDate !== undefined && patch.dueDate !== task.dueDate) {
        task.dueDate = patch.dueDate
        historyMessages.push(`changed the due date to ${formatDueLabel(patch.dueDate)}`)
        activityVerb = 'changed the deadline for'
        shouldUpdate = true
        const dueRecipients = task.assigneeIds.filter((id) => id !== actor.id && workspace.members.some((m) => m.userId === id))
        for (const userId of dueRecipients) {
          addNotification(draft, {
            userId,
            workspaceId: task.workspaceId,
            type: 'deadline',
            title: 'A task deadline changed',
            message: `“${task.title}” is now due ${formatDueLabel(patch.dueDate)}.`,
            link: taskLink(task),
          })
        }
      }

      if (patch.labels !== undefined) {
        const nextLabels = Array.from(new Set(patch.labels.map((label) => label.trim().toLowerCase()).filter(Boolean))).slice(0, 12)
        if (!arraysEqual(nextLabels, task.labels)) {
          task.labels = nextLabels
          historyMessages.push('updated the labels')
          activityVerb = activityVerb ?? 'updated a task'
          shouldUpdate = true
        }
      }

      if (patch.isInMyDay !== undefined && patch.isInMyDay !== Boolean(task.isInMyDay)) {
        task.isInMyDay = patch.isInMyDay
        if (!patch.isInMyDay) task.myDayOrder = undefined
        historyMessages.push(patch.isInMyDay ? 'added this task to My Day' : 'removed this task from My Day')
        shouldUpdate = true
      }

      if (patch.myDayOrder !== undefined) {
        task.myDayOrder = patch.myDayOrder
        shouldUpdate = true
      }

      if (!shouldUpdate) return

      task.updatedAt = now
      for (const message of historyMessages) addTaskHistory(task, actor.id, message)
      if (activityVerb) {
        recordActivity(draft, {
          workspaceId: task.workspaceId,
          projectId: task.projectId,
          actorId: actor.id,
          verb: activityVerb,
          entityType: 'task',
          entityId: task.id,
          entityTitle: patch.title !== undefined && task.title !== previousTitle ? task.title : task.title,
        })
      }
    })
  },

  toggleTaskComplete: (taskId) => {
    const task = get().data.tasks.find((item) => item.id === taskId)
    if (!task) return null
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done'
    get().updateTask(taskId, { status: nextStatus })
    return nextStatus
  },

  moveTask: (taskId, status, targetIndex) => {
    const state = get()
    const actor = getActor(state)
    let moved = false
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      const projectTasks = draft.data.tasks.filter((item) => item.projectId === task.projectId)
      const byId = new Map(projectTasks.map((item) => [item.id, item]))
      const oldStatus = task.status
      const oldList = projectTasks
        .filter((item) => item.status === oldStatus && item.id !== taskId)
        .sort((a, b) => a.order - b.order)
        .map((item) => item.id)
      const targetList =
        oldStatus === status
          ? [...oldList]
          : projectTasks
              .filter((item) => item.status === status && item.id !== taskId)
              .sort((a, b) => a.order - b.order)
              .map((item) => item.id)

      const insertionIndex = Math.max(0, Math.min(targetList.length, targetIndex ?? targetList.length))
      targetList.splice(insertionIndex, 0, taskId)
      const now = nowIso()

      oldList.forEach((id, index) => {
        const item = byId.get(id)
        if (item) item.order = index
      })
      targetList.forEach((id, index) => {
        const item = byId.get(id)
        if (item) item.order = index
      })
      task.order = targetList.indexOf(taskId)

      if (oldStatus !== status) {
        task.status = status
        task.completedAt = status === 'done' ? now : null
        task.updatedAt = now
        const label = TASK_STATUS_META[status].label
        addTaskHistory(task, actor.id, `moved this task to ${label}`)
        recordActivity(draft, {
          workspaceId: task.workspaceId,
          projectId: task.projectId,
          actorId: actor.id,
          verb: `moved a task to ${label}`,
          entityType: 'task',
          entityId: task.id,
          entityTitle: task.title,
        })
      } else {
        task.updatedAt = now
      }
      moved = true
    })
    return moved
  },

  deleteTask: (taskId) => {
    const state = get()
    const task = state.data.tasks.find((item) => item.id === taskId)
    if (!task) return null
    const actor = getActor(state)
    set((draft) => {
      draft.data.tasks = draft.data.tasks.filter((item) => item.id !== taskId)
      recordActivity(draft, {
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        actorId: actor.id,
        verb: 'deleted a task',
        entityType: 'task',
        entityTitle: task.title,
      })
    })
    return structuredClone(task)
  },

  restoreTask: (task) => {
    const state = get()
    if (state.data.tasks.some((item) => item.id === task.id)) return
    if (!state.data.projects.some((item) => item.id === task.projectId)) return
    const actor = getActor(state)
    set((draft) => {
      draft.data.tasks.push(structuredClone(task))
      recordActivity(draft, {
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        actorId: actor.id,
        verb: 'restored a task',
        entityType: 'task',
        entityId: task.id,
        entityTitle: task.title,
      })
    })
  },

  duplicateTask: (taskId) => {
    const state = get()
    const original = state.data.tasks.find((item) => item.id === taskId)
    if (!original) return null
    const actor = getActor(state)
    const newId = createId('t')
    const now = nowIso()
    set((draft) => {
      const projectTasks = draft.data.tasks.filter((item) => item.projectId === original.projectId)
      const sameStatus = projectTasks.filter((item) => item.status === original.status)
      const nextOrder = Math.max(-1, ...sameStatus.map((item) => item.order)) + 1
      const copy: Task = {
        ...structuredClone(original),
        id: newId,
        title: `${original.title} (copy)`,
        order: nextOrder,
        isInMyDay: false,
        myDayOrder: undefined,
        subtasks: original.subtasks.map((subtask) => ({ ...subtask, id: createId('s') })),
        comments: [],
        attachments: original.attachments.map((attachment) => ({ ...attachment, id: createId('a') })),
        history: [
          {
            id: createId('th'),
            actorId: actor.id,
            message: `duplicated this task from “${snippet(original.title, 60)}”`,
            createdAt: now,
          },
        ],
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
        completedAt: original.status === 'done' ? now : null,
      }
      draft.data.tasks.push(copy)
      recordActivity(draft, {
        workspaceId: copy.workspaceId,
        projectId: copy.projectId,
        actorId: actor.id,
        verb: 'duplicated a task',
        entityType: 'task',
        entityId: copy.id,
        entityTitle: copy.title,
      })
    })
    return newId
  },

  addSubtask: (taskId, title) => {
    const nextTitle = title.trim()
    if (!nextTitle) return null
    const subtaskId = createId('s')
    const state = get()
    const actor = getActor(state)
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      const now = nowIso()
      task.subtasks.push({ id: subtaskId, title: nextTitle, completed: false })
      task.updatedAt = now
      addTaskHistory(task, actor.id, `added subtask “${snippet(nextTitle, 60)}”`)
    })
    return subtaskId
  },

  toggleSubtask: (taskId, subtaskId) => {
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      const subtask = task?.subtasks.find((item) => item.id === subtaskId)
      if (!task || !subtask) return
      subtask.completed = !subtask.completed
      task.updatedAt = nowIso()
    })
  },

  deleteSubtask: (taskId, subtaskId) => {
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      task.subtasks = task.subtasks.filter((item) => item.id !== subtaskId)
      task.updatedAt = nowIso()
    })
  },

  addTaskComment: (taskId, body, parentId = null) => {
    const text = body.trim()
    if (!text) return null
    const state = get()
    const task = state.data.tasks.find((item) => item.id === taskId)
    if (!task) return null
    const actor = getActor(state)
    const commentId = createId('c')
    set((draft) => {
      const target = draft.data.tasks.find((item) => item.id === taskId)
      if (!target) return
      const now = nowIso()
      const parent = parentId ? target.comments.find((comment) => comment.id === parentId) : null
      const comment: Comment = {
        ...createComment(draft, text, parent ? parent.id : null),
        id: commentId,
      }
      target.comments.push(comment)
      target.updatedAt = now
      if (!parent) addTaskHistory(target, actor.id, `commented on this task`)
      recordActivity(draft, {
        workspaceId: target.workspaceId,
        projectId: target.projectId,
        actorId: actor.id,
        verb: 'commented on',
        entityType: 'task',
        entityId: target.id,
        entityTitle: target.title,
      })
      notifyCommentAudience(draft, {
        workspaceId: target.workspaceId,
        body: text,
        link: taskLink(target),
        entityTitle: target.title,
        assigneeIds: target.assigneeIds,
      })
    })
    return commentId
  },

  updateTaskComment: (taskId, commentId, body) => {
    const text = body.trim()
    const state = get()
    const actor = getActor(state)
    let updated = false
    if (!text) return false
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      const comment = task?.comments.find((item) => item.id === commentId)
      if (!task || !comment || comment.authorId !== actor.id) return
      comment.body = text
      comment.updatedAt = nowIso()
      task.updatedAt = nowIso()
      updated = true
    })
    return updated
  },

  deleteTaskComment: (taskId, commentId) => {
    const state = get()
    const actor = getActor(state)
    let deleted = false
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      const comment = task?.comments.find((item) => item.id === commentId)
      if (!task || !comment || comment.authorId !== actor.id) return
      task.comments = task.comments.filter((item) => item.id !== commentId && item.parentId !== commentId)
      task.updatedAt = nowIso()
      deleted = true
    })
    return deleted
  },

  toggleTaskCommentResolved: (taskId, commentId) => {
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      const comment = task?.comments.find((item) => item.id === commentId)
      if (!task || !comment) return
      comment.resolved = !comment.resolved
      task.updatedAt = nowIso()
    })
  },

  addTaskAttachment: (taskId, attachment) => {
    const name = attachment.name.trim()
    if (!name) return null
    const state = get()
    if (!state.data.tasks.some((task) => task.id === taskId)) return null
    const actor = getActor(state)
    const attachmentId = createId('a')
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      const newAttachment: TaskAttachment = {
        id: attachmentId,
        name,
        size: Math.max(0, attachment.size),
        mimeType: attachment.mimeType || 'application/octet-stream',
        source: 'local-reference',
        addedAt: nowIso(),
      }
      task.attachments.push(newAttachment)
      task.updatedAt = nowIso()
      addTaskHistory(task, actor.id, `attached a local file reference “${snippet(name, 60)}”`)
    })
    return attachmentId
  },

  removeTaskAttachment: (taskId, attachmentId) => {
    set((draft) => {
      const task = draft.data.tasks.find((item) => item.id === taskId)
      if (!task) return
      task.attachments = task.attachments.filter((item) => item.id !== attachmentId)
      task.updatedAt = nowIso()
    })
  },

  addTaskToMyDay: (taskId) => {
    const state = get()
    const task = state.data.tasks.find((item) => item.id === taskId)
    if (!task || task.status === 'done') return false
    const actor = getActor(state)
    set((draft) => {
      const target = draft.data.tasks.find((item) => item.id === taskId)
      if (!target) return
      const nextOrder =
        Math.max(
          -1,
          ...draft.data.tasks
            .filter((item) => item.workspaceId === target.workspaceId && item.isInMyDay)
            .map((item) => item.myDayOrder ?? -1),
        ) + 1
      target.isInMyDay = true
      target.myDayOrder = nextOrder
      if (!target.assigneeIds.includes(actor.id)) target.assigneeIds.push(actor.id)
      target.updatedAt = nowIso()
      addTaskHistory(target, actor.id, 'added this task to My Day')
    })
    return true
  },

  removeTaskFromMyDay: (taskId) => {
    const state = get()
    const actor = getActor(state)
    set((draft) => {
      const target = draft.data.tasks.find((item) => item.id === taskId)
      if (!target || !target.isInMyDay) return
      target.isInMyDay = false
      target.myDayOrder = undefined
      target.updatedAt = nowIso()
      addTaskHistory(target, actor.id, 'removed this task from My Day')
    })
  },

  reorderMyDay: (orderedTaskIds) => {
    set((draft) => {
      orderedTaskIds.forEach((taskId, index) => {
        const task = draft.data.tasks.find(
          (item) => item.id === taskId && item.isInMyDay && item.assigneeIds.includes(draft.currentUserId ?? ''),
        )
        if (task) task.myDayOrder = index
      })
    })
  },
})
