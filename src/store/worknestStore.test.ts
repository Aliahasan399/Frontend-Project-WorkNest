import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSeedData } from '@/data/seed'
import { DEFAULT_PREFERENCES } from '@/lib/domain/constants'
import { createIdleTimer } from '@/lib/domain/focus'
import { createWorkspaceBundle } from '@/lib/export/workspaceBundle'
import { useWorkNestStore } from '@/store/worknestStore'

function resetStore() {
  const data = createSeedData()
  useWorkNestStore.setState({
    data,
    hydrated: true,
    currentUserId: 'u-alex',
    activeWorkspaceId: 'ws-dev',
    preferencesByUser: { 'u-alex': { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } } },
    timer: createIdleTimer('focus', 1500),
    peers: [],
    guidedTourDone: true,
    storageStatus: 'saved',
  })
}

const store = () => useWorkNestStore.getState()

describe('task actions', () => {
  beforeEach(resetStore)

  it('creates, updates, completes, duplicates, deletes and restores a task', () => {
    const id = store().createTask({ projectId: 'p-web', title: 'Prepare release note', assigneeIds: ['u-sarah'], priority: 'high', subtasks: ['Draft', 'Review'] })
    expect(id).toBeTruthy()
    let task = store().data.tasks.find((item) => item.id === id)!
    expect(task.history[0].message).toBe('created this task')
    expect(task.subtasks).toHaveLength(2)
    expect(store().data.notifications.some((n) => n.userId === 'u-sarah' && n.type === 'assignment')).toBe(true)

    store().updateTask(id!, { priority: 'urgent', status: 'in-progress', assigneeIds: ['u-sarah', 'u-daniel'] })
    task = store().data.tasks.find((item) => item.id === id)!
    expect(task.priority).toBe('urgent')
    expect(task.status).toBe('in-progress')
    expect(task.history.some((h) => h.message.includes('changed priority to Urgent'))).toBe(true)
    expect(task.history.some((h) => h.message.includes('assigned Daniel Kim'))).toBe(true)

    store().toggleTaskComplete(id!)
    task = store().data.tasks.find((item) => item.id === id)!
    expect(task.status).toBe('done')
    expect(task.completedAt).toBeTruthy()
    expect(store().toggleTaskComplete(id!)).toBe('todo')

    const copyId = store().duplicateTask(id!)
    expect(store().data.tasks.find((t) => t.id === copyId)?.title).toBe('Prepare release note (copy)')

    const removed = store().deleteTask(id!)
    expect(store().data.tasks.some((t) => t.id === id)).toBe(false)
    store().restoreTask(removed!)
    expect(store().data.tasks.some((t) => t.id === id)).toBe(true)
  })

  it('moves tasks between columns and keeps per-column order contiguous', () => {
    const moving = store().data.tasks.find((task) => task.id === 't-web-6')!
    expect(moving.status).toBe('todo')
    const todoBefore = store().data.tasks.filter((task) => task.projectId === 'p-web' && task.status === 'todo').sort((a, b) => a.order - b.order)
    expect(todoBefore.map((t) => t.id)).toContain('t-web-6')

    store().moveTask('t-web-6', 'in-progress', 0)
    const moved = store().data.tasks.find((task) => task.id === 't-web-6')!
    expect(moved.status).toBe('in-progress')
    expect(moved.order).toBe(0)
    const inProgress = store().data.tasks.filter((task) => task.projectId === 'p-web' && task.status === 'in-progress').sort((a, b) => a.order - b.order)
    expect(inProgress[0].id).toBe('t-web-6')
    expect(inProgress.map((t) => t.order)).toEqual(inProgress.map((_, index) => index))
    expect(moved.history.at(-1)?.message).toBe('moved this task to In Progress')

    store().moveTask('t-web-6', 'in-progress', 2)
    const reordered = store().data.tasks.filter((task) => task.projectId === 'p-web' && task.status === 'in-progress').sort((a, b) => a.order - b.order)
    expect(reordered.at(-1)?.id).toBe('t-web-6')
  })

  it('handles subtasks, attachments, comments, mentions and permissions', () => {
    const taskId = 't-web-4'
    const subtaskId = store().addSubtask(taskId, 'Check reduced motion')!
    store().toggleSubtask(taskId, subtaskId)
    expect(store().data.tasks.find((t) => t.id === taskId)?.subtasks.find((s) => s.id === subtaskId)?.completed).toBe(true)
    store().deleteSubtask(taskId, subtaskId)
    expect(store().data.tasks.find((t) => t.id === taskId)?.subtasks.some((s) => s.id === subtaskId)).toBe(false)

    store().addTaskAttachment(taskId, { name: 'spec.pdf', size: 1200, mimeType: 'application/pdf' })
    expect(store().data.tasks.find((t) => t.id === taskId)?.attachments.at(-1)?.source).toBe('local-reference')

    const before = store().data.notifications.filter((n) => n.userId === 'u-sarah' && n.type === 'mention').length
    const commentId = store().addTaskComment(taskId, 'Can you check this @Sarah Chen?', null)!
    expect(store().data.notifications.filter((n) => n.userId === 'u-sarah' && n.type === 'mention').length).toBe(before + 1)
    expect(store().updateTaskComment(taskId, commentId, 'Edited by Alex')).toBe(true)
    // Alex cannot delete Sarah's seeded comment.
    expect(store().deleteTaskComment(taskId, 't-web-4-c1')).toBe(false)
    expect(store().deleteTaskComment(taskId, commentId)).toBe(true)
  })

  it('manages My Day pins and custom ordering', () => {
    const taskId = 't-web-8'
    expect(store().addTaskToMyDay(taskId)).toBe(true)
    expect(store().data.tasks.find((t) => t.id === taskId)?.isInMyDay).toBe(true)
    store().reorderMyDay(['t-web-8', 't-web-10', 't-web-5', 't-web-7'])
    const orders = ['t-web-8', 't-web-10', 't-web-5', 't-web-7'].map((id) => store().data.tasks.find((t) => t.id === id)?.myDayOrder)
    expect(orders).toEqual([0, 1, 2, 3])
    store().removeTaskFromMyDay(taskId)
    expect(store().data.tasks.find((t) => t.id === taskId)?.isInMyDay).toBe(false)
  })
})

describe('workspace, project and content actions', () => {
  beforeEach(resetStore)

  it('isolates data between workspaces and creates real template projects', () => {
    const before = store().data.tasks.filter((task) => task.workspaceId === 'ws-uni').length
    const projectId = store().createProjectFromTemplate('tpl-dev-sprint')!
    expect(projectId).toBeTruthy()
    const project = store().data.projects.find((item) => item.id === projectId)!
    expect(project.workspaceId).toBe('ws-dev')
    expect(store().data.tasks.filter((task) => task.projectId === projectId)).toHaveLength(8)
    expect(store().data.documents.some((doc) => doc.projectId === projectId)).toBe(true)
    expect(store().data.whiteboards.some((board) => board.projectId === projectId)).toBe(true)
    expect(store().data.mindMaps.some((map) => map.projectId === projectId)).toBe(true)
    expect(store().data.events.some((event) => event.projectId === projectId)).toBe(true)
    expect(store().data.tasks.filter((task) => task.workspaceId === 'ws-uni').length).toBe(before)

    const workspaceId = store().createWorkspaceFromTemplate('tpl-university-assignment', 'Algorithms Study')!
    expect(store().activeWorkspaceId).toBe(workspaceId)
    expect(store().data.workspaces.find((item) => item.id === workspaceId)?.name).toBe('Algorithms Study')
    expect(store().data.projects.some((item) => item.workspaceId === workspaceId)).toBe(true)
  })

  it('deletes and restores projects with all their content', () => {
    const tasksBefore = store().data.tasks.length
    const snapshot = store().deleteProject('p-web')!
    expect(store().data.projects.some((project) => project.id === 'p-web')).toBe(false)
    expect(store().data.tasks.length).toBeLessThan(tasksBefore)
    store().restoreProject(snapshot)
    expect(store().data.projects.some((project) => project.id === 'p-web')).toBe(true)
    expect(store().data.tasks.length).toBe(tasksBefore)
  })

  it('creates, autosaves, duplicates, deletes, restores documents and comments', () => {
    const docId = store().createDocument({ title: 'Release Notes', folder: 'Product', projectId: 'p-web', templateId: 'doc-meeting' })!
    const doc = store().data.documents.find((item) => item.id === docId)!
    expect(doc.folder).toBe('Product')
    expect(doc.plainText).toContain('Meeting notes')
    store().updateDocument(docId, { title: 'Release Notes v1' }, { silent: true })
    expect(store().data.documents.find((item) => item.id === docId)?.title).toBe('Release Notes v1')
    const commentId = store().addDocumentComment(docId, 'Looks good @Sarah Chen')!
    expect(store().data.documents.find((item) => item.id === docId)?.comments).toHaveLength(1)
    store().toggleDocumentCommentResolved(docId, commentId)
    expect(store().data.documents.find((item) => item.id === docId)?.comments[0].resolved).toBe(true)
    const copyId = store().duplicateDocument(docId)!
    expect(store().data.documents.find((item) => item.id === copyId)?.title).toBe('Release Notes v1 (copy)')
    const removed = store().deleteDocument(docId)!
    store().restoreDocument(removed)
    expect(store().data.documents.some((item) => item.id === docId)).toBe(true)
  })

  it('supports whiteboard editing/duplication and mind map tree operations without cycles', () => {
    const first = store().data.whiteboards.find((board) => board.id === 'wb-homepage')!
    store().updateWhiteboard(first.id, { title: 'Homepage ideas' }, { silent: true })
    expect(store().data.whiteboards.find((board) => board.id === first.id)?.title).toBe('Homepage ideas')
    const copyId = store().duplicateWhiteboard(first.id)!
    expect(store().data.whiteboards.find((board) => board.id === copyId)?.title).toBe('Homepage ideas (copy)')
    expect(store().data.whiteboards.find((board) => board.id === copyId)?.elements.length).toBe(first.elements.length)

    const map = store().data.mindMaps.find((item) => item.id === 'mm-site')!
    const rootId = map.rootId
    const child = map.nodes.find((node) => node.parentId === rootId)!
    const grandchild = map.nodes.find((node) => node.parentId === child.id)!
    expect(store().reparentMindMapNode(map.id, rootId, grandchild.id)).toBe(false)
    expect(store().reparentMindMapNode(map.id, grandchild.id, rootId)).toBe(true)
    expect(store().data.mindMaps.find((item) => item.id === map.id)?.nodes.find((node) => node.id === grandchild.id)?.parentId).toBe(rootId)
    const newId = store().addMindMapNode(map.id, child.id, 'Fresh branch')!
    expect(store().updateMindMapNode(map.id, newId, { description: 'Context' })).toBeUndefined()
    expect(store().deleteMindMapNode(map.id, rootId)).toBe(false)
    expect(store().deleteMindMapNode(map.id, newId)).toBe(true)
  })

  it('validates and imports a workspace bundle with fresh IDs without overwriting existing data', () => {
    const bundle = createWorkspaceBundle(store().data, 'ws-uni')!
    const oldProjectIds = new Set(store().data.projects.map((project) => project.id))
    const newWorkspaceId = store().importWorkspaceBundle(JSON.parse(JSON.stringify(bundle)))!
    expect(newWorkspaceId).toBeTruthy()
    expect(store().activeWorkspaceId).toBe(newWorkspaceId)
    const importedProjects = store().data.projects.filter((project) => project.workspaceId === newWorkspaceId)
    expect(importedProjects.length).toBe(bundle.projects.length)
    expect(importedProjects.every((project) => !oldProjectIds.has(project.id))).toBe(true)
    expect(store().data.workspaces.filter((workspace) => workspace.id !== newWorkspaceId).length).toBe(3)
    expect(store().importWorkspaceBundle({ format: 'nope' })).toBeNull()
  })
})

describe('productivity and collaboration actions', () => {
  beforeEach(resetStore)

  it('creates calendar events, habits and converts captures into real tasks', () => {
    const eventId = store().createEvent({ title: 'Design review', type: 'meeting', start: '2026-12-18T10:00:00.000Z', end: '2026-12-18T10:30:00.000Z' })!
    expect(store().data.events.some((event) => event.id === eventId)).toBe(true)
    store().updateEvent(eventId, { title: 'Design critique', end: undefined })
    expect(store().data.events.find((event) => event.id === eventId)?.title).toBe('Design critique')
    expect(store().data.events.find((event) => event.id === eventId)?.end).toBeUndefined()
    const removedEvent = store().deleteEvent(eventId)!
    store().restoreEvent(removedEvent)
    expect(store().data.events.some((event) => event.id === eventId)).toBe(true)

    const habitId = store().createHabit({ name: 'Walk after lunch', frequency: 'weekdays' })!
    expect(store().toggleHabitCompletion(habitId, '2026-12-17')).toBe(true)
    expect(store().toggleHabitCompletion(habitId, '2999-01-01')).toBe(false)
    expect(store().data.habits.find((habit) => habit.id === habitId)?.completions).toContain('2026-12-17')

    const captureId = store().createCapture({ type: 'idea', title: 'Weekly digest email', body: 'Share progress every Friday' })!
    const before = store().data.tasks.length
    const taskId = store().convertCaptureToTask(captureId)!
    expect(taskId).toBeTruthy()
    expect(store().data.tasks.length).toBe(before + 1)
    expect(store().data.tasks.find((task) => task.id === taskId)?.title).toBe('Weekly digest email')
    expect(store().data.captures.find((capture) => capture.id === captureId)?.status).toBe('processed')
  })

  it('marks notifications read/cleared for the current profile only', () => {
    const sarahUnreadBefore = store().data.notifications.filter((n) => n.userId === 'u-sarah' && !n.read).length
    store().markAllNotificationsRead()
    expect(store().data.notifications.filter((n) => n.userId === 'u-alex' && !n.read)).toHaveLength(0)
    expect(store().data.notifications.filter((n) => n.userId === 'u-sarah' && !n.read)).toHaveLength(sarahUnreadBefore)
    const first = store().data.notifications.find((n) => n.userId === 'u-alex')!
    store().clearNotification(first.id)
    expect(store().data.notifications.some((n) => n.id === first.id)).toBe(false)
  })

  it('filters new in-app notifications by the recipient profile preferences', () => {
    const sarahPrefs = {
      ...DEFAULT_PREFERENCES,
      notifications: {
        ...DEFAULT_PREFERENCES.notifications,
        assignments: false,
        mentions: false,
        comments: false,
      },
    }
    useWorkNestStore.setState({
      preferencesByUser: { ...store().preferencesByUser, 'u-sarah': sarahPrefs },
    })
    const countFor = (type: string) =>
      store().data.notifications.filter((item) => item.userId === 'u-sarah' && item.type === type).length
    const assignmentsBefore = countFor('assignment')
    const mentionsBefore = countFor('mention')
    const commentsBefore = countFor('comment')

    const taskId = store().createTask({
      projectId: 'p-web',
      title: 'Preference-aware assignment',
      assigneeIds: ['u-sarah'],
    })!
    expect(countFor('assignment')).toBe(assignmentsBefore)

    store().addTaskComment(taskId, 'Quiet comment without a mention', null)
    expect(countFor('comment')).toBe(commentsBefore)

    store().addTaskComment(taskId, 'Please review @Sarah Chen', null)
    expect(countFor('mention')).toBe(mentionsBefore)

    useWorkNestStore.setState({
      preferencesByUser: {
        ...store().preferencesByUser,
        'u-sarah': { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } },
      },
    })
    store().createTask({ projectId: 'p-web', title: 'Assignment notifications on', assigneeIds: ['u-sarah'] })
    expect(countFor('assignment')).toBe(assignmentsBefore + 1)
  })

  it('runs the focus timer across pause, resume, completion and break', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T09:00:00.000Z'))
    try {
      resetStore()
      // Seed sessions are relative to the real clock, so clear Alex's history to make
      // the expected short-break cycle deterministic at any time of day.
      const seeded = store().data
      useWorkNestStore.setState({
        data: {
          ...seeded,
          focusSessions: seeded.focusSessions.filter((session) => session.userId !== 'u-alex'),
        },
      })
      store().startTimer()
      expect(store().timer?.isRunning).toBe(true)
      vi.advanceTimersByTime(5 * 60 * 1000)
      store().pauseTimer(Date.now())
      expect(store().timer?.isRunning).toBe(false)
      expect(store().timer?.remainingSeconds).toBe(20 * 60)
      store().resumeTimer()
      expect(store().timer?.isRunning).toBe(true)
      vi.advanceTimersByTime(20 * 60 * 1000)
      const sessionsBefore = store().data.focusSessions.length
      const completed = store().completeTimer(Date.now())
      expect(completed).toBe('focus')
      expect(store().data.focusSessions.length).toBe(sessionsBefore + 1)
      expect(store().data.focusSessions[0]).toMatchObject({ mode: 'focus', durationMinutes: 25, userId: 'u-alex' })
      expect(store().timer?.mode).toBe('shortBreak')
      expect(store().timer?.isRunning).toBe(false)
      expect(store().completeTimer(Date.now())).toBe('shortBreak')
      expect(store().timer?.mode).toBe('focus')
    } finally {
      vi.useRealTimers()
    }
  })
})
