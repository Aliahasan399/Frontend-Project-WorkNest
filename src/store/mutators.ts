import type { JSONContent } from '@tiptap/core'
import type { Draft } from 'immer'
import { addDays, format as formatDate } from 'date-fns'
import type {
  AppNotification,
  AppData,
  BoardElement,
  CalendarEvent,
  Comment,
  Document,
  MindMap,
  MindMapNode,
  Project,
  Task,
  User,
  Whiteboard,
  Workspace,
  WorkspaceTemplate,
} from '@/types/domain'
import { PRIORITY_META, TASK_STATUS_META } from '@/lib/domain/constants'
import { buildDocument, paragraph, richTextToPlainText } from '@/lib/content/richText'
import { createId, nowIso, truncate } from '@/lib/utils'
import { getWhiteboardTemplate } from '@/data/whiteboardTemplates'
import { getMindMapTemplate } from '@/data/mindmapTemplates'
import { showBrowserNotification } from '@/lib/notifications/browser'
import { loadPreferences } from '@/lib/persistence/localState'
import type { WorkNestStore } from '@/store/types'

const NOTIFICATION_PREFERENCE_KEY: Partial<
  Record<AppNotification['type'], keyof AppNotificationPreferenceMap>
> = {
  assignment: 'assignments',
  mention: 'mentions',
  comment: 'comments',
  deadline: 'deadlines',
}

type AppNotificationPreferenceMap = WorkNestStore['preferencesByUser'][string]['notifications']

export type MutableState = Draft<WorkNestStore>

export function dateWithOffset(daysOffset: number, hour = 17, minute = 0): string {
  const date = addDays(new Date(), daysOffset)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

export function getActor(state: MutableState | WorkNestStore): User {
  const user = state.data.users.find((candidate) => candidate.id === state.currentUserId)
  if (user) return user
  const fallback = state.data.users[0]
  if (!fallback) throw new Error('No users are available in the workspace data.')
  return fallback
}

export function getActorId(state: MutableState | WorkNestStore): string {
  return getActor(state).id
}

export function requireCurrentUser(state: MutableState | WorkNestStore): User {
  const actor = getActor(state)
  return actor
}

export function recordActivity(
  state: MutableState,
  input: {
    workspaceId: string
    projectId?: string | null
    actorId?: string
    verb: string
    entityType: AppData['activities'][number]['entityType']
    entityId?: string
    entityTitle: string
  },
): void {
  state.data.activities.unshift({
    id: createId('act'),
    workspaceId: input.workspaceId,
    projectId: input.projectId ?? null,
    actorId: input.actorId ?? getActorId(state),
    verb: input.verb,
    entityType: input.entityType,
    entityId: input.entityId,
    entityTitle: input.entityTitle,
    createdAt: nowIso(),
  })
  if (state.data.activities.length > 800) {
    state.data.activities.length = 800
  }
}

export function addTaskHistory(task: Task | Draft<Task>, actorId: string, message: string): void {
  task.history.push({
    id: createId('th'),
    actorId,
    message,
    createdAt: nowIso(),
  })
  if (task.history.length > 250) task.history.splice(0, task.history.length - 250)
}

export function addNotification(
  state: MutableState,
  input: {
    userId: string
    workspaceId: string
    type: AppNotification['type']
    title: string
    message: string
    link?: string
    dedupeKey?: string
  },
): AppNotification | null {
  const user = state.data.users.find((candidate) => candidate.id === input.userId)
  if (!user) return null
  const preferences = state.preferencesByUser[input.userId] ?? loadPreferences(input.userId)
  const preferenceKey = NOTIFICATION_PREFERENCE_KEY[input.type]
  if (preferenceKey && preferences.notifications[preferenceKey] === false) return null
  if (input.dedupeKey) {
    const exists = state.data.notifications.some(
      (notification) => notification.userId === input.userId && notification.dedupeKey === input.dedupeKey,
    )
    if (exists) return null
  }
  const notification: AppNotification = {
    id: createId('n'),
    userId: input.userId,
    workspaceId: input.workspaceId,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    createdAt: nowIso(),
    read: false,
    dedupeKey: input.dedupeKey,
  }
  state.data.notifications.unshift(notification)
  if (state.data.notifications.length > 600) {
    state.data.notifications.length = 600
  }

  if (input.userId === state.currentUserId && preferences.notifications.browserPush) {
    showBrowserNotification(input.title, input.message)
  }
  return notification
}

export function findMentionedUsers(
  state: MutableState | WorkNestStore,
  body: string,
  workspaceId: string,
): User[] {
  const workspace = state.data.workspaces.find((candidate) => candidate.id === workspaceId)
  if (!workspace) return []
  const memberIds = new Set(workspace.members.map((member) => member.userId))
  const mentioned: User[] = []
  for (const user of state.data.users) {
    if (!memberIds.has(user.id)) continue
    const firstName = user.name.split(' ')[0]
    const pattern = new RegExp(`@${escapeRegExp(user.name)}\\b|@${escapeRegExp(firstName)}\\b`, 'i')
    if (pattern.test(body)) mentioned.push(user)
  }
  return mentioned
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function snippet(value: string, max = 120): string {
  return truncate(value.replace(/\s+/g, ' ').trim(), max)
}

export function createComment(state: MutableState, body: string, parentId: string | null = null): Comment {
  return {
    id: createId('c'),
    authorId: getActorId(state),
    body: body.trim(),
    createdAt: nowIso(),
    parentId,
    resolved: false,
  }
}

export function notifyCommentAudience(
  state: MutableState,
  options: {
    workspaceId: string
    body: string
    link: string
    entityTitle: string
    assigneeIds?: string[]
    documentOwnerId?: string
  },
): void {
  const actor = getActor(state)
  const mentioned = findMentionedUsers(state, options.body, options.workspaceId)
  const mentionedIds = new Set(mentioned.map((user) => user.id))

  for (const user of mentioned) {
    if (user.id === actor.id) continue
    addNotification(state, {
      userId: user.id,
      workspaceId: options.workspaceId,
      type: 'mention',
      title: `${actor.name.split(' ')[0]} mentioned you`,
      message: `“${snippet(options.body, 140)}” on ${options.entityTitle}.`,
      link: options.link,
    })
  }

  const audience = new Set<string>(options.assigneeIds ?? [])
  if (options.documentOwnerId) audience.add(options.documentOwnerId)
  for (const userId of audience) {
    if (userId === actor.id || mentionedIds.has(userId)) continue
    const user = state.data.users.find((candidate) => candidate.id === userId)
    if (!user) continue
    // Avoid notifying people who are not members of the workspace.
    const workspace = state.data.workspaces.find((candidate) => candidate.id === options.workspaceId)
    if (!workspace?.members.some((member) => member.userId === userId)) continue
    addNotification(state, {
      userId,
      workspaceId: options.workspaceId,
      type: 'comment',
      title: `${actor.name.split(' ')[0]} left a comment`,
      message: `“${snippet(options.body, 140)}” on ${options.entityTitle}.`,
      link: options.link,
    })
  }
}

export interface TemplateProjectOptions {
  workspaceId: string
  template: WorkspaceTemplate
  actorId: string
  memberIds: string[]
  projectName?: string
  projectColor?: string
  dueInDays?: number
}

export interface TemplateProjectResult {
  projectId: string
  taskIds: string[]
  documentId: string | null
  whiteboardId: string | null
  mindMapId: string | null
  eventIds: string[]
}

/** Shared by template project creation and workspace-from-template flows. */
export function appendTemplateProject(state: MutableState, options: TemplateProjectOptions): TemplateProjectResult {
  const { template, workspaceId, actorId } = options
  const now = nowIso()
  const memberIds = options.memberIds.length > 0 ? options.memberIds : [actorId]
  const projectId = createId('p')
  const dueInDays = options.dueInDays ?? template.project.dueInDays
  const project: Project = {
    id: projectId,
    workspaceId,
    name: options.projectName?.trim() || template.project.name,
    description: template.project.description,
    color: options.projectColor ?? template.project.color,
    priority: template.project.priority,
    status: 'active',
    dueDate: dateWithOffset(dueInDays),
    startDate: now,
    memberIds: Array.from(new Set(memberIds)),
    createdAt: now,
    updatedAt: now,
    templateId: template.id,
  }
  state.data.projects.push(project)

  const taskIds: string[] = []
  template.project.tasks.forEach((blueprint, index) => {
    const taskId = createId('t')
    taskIds.push(taskId)
    const createdAt = now
    const isDone = blueprint.status === 'done'
    const completedAt = isDone ? now : null
    const subTasks = (blueprint.subtasks ?? []).map((title, subIndex) => ({
      id: `${taskId}-s${subIndex + 1}`,
      title,
      completed: isDone ? true : false,
    }))
    const history = [
      { id: createId('th'), actorId, message: 'created this task from a template', createdAt: now },
    ]
    if (isDone && completedAt) {
      history.push({ id: createId('th'), actorId, message: 'completed this task', createdAt: completedAt })
    }
    const assignee = memberIds[index % memberIds.length] ?? actorId
    const task: Task = {
      id: taskId,
      workspaceId,
      projectId,
      title: blueprint.title,
      description: blueprint.description,
      status: blueprint.status,
      priority: blueprint.priority,
      assigneeIds: [assignee],
      dueDate: dateWithOffset(blueprint.dueInDays),
      labels: blueprint.labels,
      subtasks: subTasks,
      comments: [],
      attachments: [],
      history,
      order: index,
      createdBy: actorId,
      createdAt,
      updatedAt: now,
      completedAt,
    }
    state.data.tasks.push(task)
  })

  let documentId: string | null = null
  if (template.project.document) {
    documentId = createId('doc')
    const content = template.project.document.content
    const plainText = richTextToPlainText(content)
    state.data.documents.push({
      id: documentId,
      workspaceId,
      projectId,
      title: template.project.document.title,
      content,
      plainText,
      folder: template.project.document.folder,
      isFavorite: false,
      createdBy: actorId,
      updatedBy: actorId,
      createdAt: now,
      updatedAt: now,
      comments: [],
    })
  }

  let whiteboardId: string | null = null
  const whiteboardTemplate = template.project.whiteboardTemplateId
    ? getWhiteboardTemplate(template.project.whiteboardTemplateId)
    : undefined
  if (whiteboardTemplate) {
    whiteboardId = createId('wb')
    state.data.whiteboards.push({
      id: whiteboardId,
      workspaceId,
      projectId,
      title: whiteboardTemplate.name,
      description: whiteboardTemplate.description,
      templateId: whiteboardTemplate.id,
      elements: whiteboardTemplate.build(),
      createdBy: actorId,
      updatedBy: actorId,
      createdAt: now,
      updatedAt: now,
    })
  }

  let mindMapId: string | null = null
  const mindMapTemplate = template.project.mindMapTemplateId
    ? getMindMapTemplate(template.project.mindMapTemplateId)
    : undefined
  if (mindMapTemplate) {
    mindMapId = createId('mm')
    const built = mindMapTemplate.build()
    state.data.mindMaps.push({
      id: mindMapId,
      workspaceId,
      projectId,
      title: mindMapTemplate.name,
      description: mindMapTemplate.description,
      rootId: built.rootId,
      nodes: built.nodes,
      templateId: mindMapTemplate.id,
      createdBy: actorId,
      updatedBy: actorId,
      createdAt: now,
      updatedAt: now,
    })
  }

  const eventIds: string[] = []
  for (const eventBlueprint of template.project.events ?? []) {
    const start = addDays(new Date(), eventBlueprint.inDays)
    start.setHours(eventBlueprint.hour, 0, 0, 0)
    const end = new Date(start.getTime() + eventBlueprint.durationMinutes * 60 * 1000)
    const eventId = createId('ev')
    eventIds.push(eventId)
    const event: CalendarEvent = {
      id: eventId,
      workspaceId,
      projectId,
      title: eventBlueprint.title,
      description: eventBlueprint.description,
      type: eventBlueprint.type,
      start: start.toISOString(),
      end: eventBlueprint.type === 'reminder' ? undefined : end.toISOString(),
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    }
    state.data.events.push(event)
  }

  recordActivity(state, {
    workspaceId,
    projectId,
    actorId,
    verb: 'created a project from the template',
    entityType: 'template',
    entityId: template.id,
    entityTitle: template.name,
  })

  return { projectId, taskIds, documentId, whiteboardId, mindMapId, eventIds }
}

export function makeDefaultDocumentContent(): JSONContent {
  return buildDocument({ type: 'paragraph', text: '' })
}

export function makeTaskSummary(task: Task): string {
  const status = TASK_STATUS_META[task.status].label
  return `${task.title} · ${status} · ${PRIORITY_META[task.priority].label}`
}

export function dayStamp(date = new Date()): string {
  return formatDate(date, 'yyyy-MM-dd')
}

export function cloneCommentForDuplicate(comment: Comment): Comment {
  return { ...comment, id: createId('c') }
}

export function cloneDocumentForDuplicate(document: Document): Document {
  const now = nowIso()
  return {
    ...structuredClone(document),
    id: createId('doc'),
    title: `${document.title} (copy)`,
    isFavorite: false,
    createdBy: document.createdBy,
    updatedBy: document.updatedBy,
    createdAt: now,
    updatedAt: now,
    comments: [],
  }
}

/** Element order is preserved; ID references inside connectors are remapped. */
export function cloneElementsForCopy(elements: BoardElement[]): BoardElement[] {
  const idMap = new Map<string, string>()
  for (const element of elements) idMap.set(element.id, createId('el'))
  return elements.map((element) => ({
    ...element,
    id: idMap.get(element.id) ?? createId('el'),
    fromId: element.fromId && idMap.has(element.fromId) ? idMap.get(element.fromId) : element.fromId,
    toId: element.toId && idMap.has(element.toId) ? idMap.get(element.toId) : element.toId,
    points: element.points?.map((point) => ({ ...point })),
  }))
}

export function createEmptyMindMapNode(parentId: string | null, text = 'New idea'): MindMapNode {
  return { id: createId('mm'), parentId, text }
}

export function getDocumentOrThrow(data: AppData, documentId: string): Document | undefined {
  return data.documents.find((document) => document.id === documentId)
}

export function getWhiteboardOrThrow(data: AppData, boardId: string): Whiteboard | undefined {
  return data.whiteboards.find((board) => board.id === boardId)
}

export function getMindMapOrThrow(data: AppData, mapId: string): MindMap | undefined {
  return data.mindMaps.find((map) => map.id === mapId)
}

export function defaultPlainText(content: JSONContent | undefined): string {
  return richTextToPlainText(content ?? paragraph(''))
}

export function workspaceForProject(state: MutableState | WorkNestStore, projectId: string): string | null {
  return state.data.projects.find((project) => project.id === projectId)?.workspaceId ?? null
}

export function isWorkspaceMember(workspace: Workspace | undefined, userId: string): boolean {
  return Boolean(workspace?.members.some((member) => member.userId === userId))
}
