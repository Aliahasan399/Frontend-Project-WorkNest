import { z } from 'zod'

const idSchema = z.string().trim().min(1).max(120)
const textSchema = (max = 500) => z.string().trim().min(1).max(max)
const longTextSchema = (max = 20000) => z.string().max(max)
const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a six-digit hex colour')
const isoDateSchema = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Expected an ISO date')
const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected yyyy-MM-dd')

const prioritySchema = z.enum(['low', 'medium', 'high', 'urgent'])
const taskStatusSchema = z.enum(['backlog', 'todo', 'in-progress', 'review', 'done'])
const projectStatusSchema = z.enum(['planning', 'active', 'at-risk', 'on-hold', 'completed'])
const roleSchema = z.enum(['Owner', 'Admin', 'Member', 'Guest'])

export const jsonContentSchema: z.ZodType<Record<string, unknown>> = z.lazy(() =>
  z
    .object({
      type: z.string().max(50).optional(),
      attrs: z.record(z.string(), z.unknown()).optional(),
      content: z.array(jsonContentSchema).optional(),
      marks: z
        .array(
          z
            .object({
              type: z.string().max(50),
              attrs: z.record(z.string(), z.unknown()).optional(),
            })
            .passthrough(),
        )
        .optional(),
      text: z.string().max(100000).optional(),
    })
    .passthrough(),
)

const userSchema = z.object({
  id: idSchema,
  name: textSchema(80),
  jobTitle: textSchema(100),
  email: z.string().email().max(160),
  color: hexColorSchema,
  initials: z.string().trim().min(1).max(4),
  status: z.enum(['online', 'away', 'offline']),
  isGuest: z.boolean().optional(),
})

const workspaceSchema = z.object({
  id: idSchema,
  name: textSchema(80),
  description: z.string().max(400),
  color: hexColorSchema,
  icon: z.enum(['briefcase', 'graduation', 'user', 'code', 'rocket', 'palette', 'heart', 'layers']),
  ownerId: idSchema,
  members: z
    .array(
      z.object({
        userId: idSchema,
        role: roleSchema,
        joinedAt: isoDateSchema,
      }),
    )
    .min(1)
    .max(100),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  isSample: z.boolean().optional(),
})

const projectSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  name: textSchema(100),
  description: z.string().max(1000),
  color: hexColorSchema,
  priority: prioritySchema,
  status: projectStatusSchema,
  dueDate: isoDateSchema.nullable(),
  startDate: isoDateSchema.nullable(),
  memberIds: z.array(idSchema).max(100),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  templateId: z.string().max(120).optional(),
})

const commentSchema = z.object({
  id: idSchema,
  authorId: idSchema,
  body: textSchema(5000),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema.optional(),
  parentId: idSchema.nullable().optional(),
  resolved: z.boolean().optional(),
})

const subtaskSchema = z.object({
  id: idSchema,
  title: textSchema(300),
  completed: z.boolean(),
})

const taskSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema,
  title: textSchema(200),
  description: longTextSchema(10000),
  status: taskStatusSchema,
  priority: prioritySchema,
  assigneeIds: z.array(idSchema).max(50),
  dueDate: isoDateSchema.nullable(),
  labels: z.array(textSchema(40)).max(20),
  subtasks: z.array(subtaskSchema).max(100),
  comments: z.array(commentSchema).max(500),
  attachments: z
    .array(
      z.object({
        id: idSchema,
        name: textSchema(200),
        size: z.number().nonnegative().max(1_000_000_000),
        mimeType: z.string().max(120),
        source: z.enum(['demo', 'local-reference']),
        addedAt: isoDateSchema,
      }),
    )
    .max(50),
  history: z
    .array(
      z.object({
        id: idSchema,
        actorId: idSchema,
        message: textSchema(300),
        createdAt: isoDateSchema,
      }),
    )
    .max(300),
  order: z.number().finite(),
  isInMyDay: z.boolean().optional(),
  myDayOrder: z.number().finite().optional(),
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  completedAt: isoDateSchema.nullable().optional(),
})

const documentSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema.nullable(),
  title: textSchema(160),
  content: jsonContentSchema,
  plainText: z.string().max(200000),
  folder: textSchema(80),
  isFavorite: z.boolean(),
  createdBy: idSchema,
  updatedBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  comments: z.array(commentSchema).max(500),
})

const boardPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
})

export const boardElementSchema = z.object({
  id: idSchema,
  type: z.enum(['sticky', 'text', 'rect', 'ellipse', 'arrow', 'line', 'pen']),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(-100000).max(100000),
  height: z.number().finite().min(-100000).max(100000),
  rotation: z.number().finite().optional(),
  text: z.string().max(4000).optional(),
  color: z.string().max(40).optional(),
  fill: z.string().max(40).optional(),
  stroke: z.string().max(40).optional(),
  strokeWidth: z.number().finite().min(0).max(100).optional(),
  fontSize: z.number().finite().min(6).max(200).optional(),
  points: z.array(boardPointSchema).max(5000).optional(),
  fromId: idSchema.nullable().optional(),
  toId: idSchema.nullable().optional(),
})

const whiteboardSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema.nullable(),
  title: textSchema(160),
  description: z.string().max(1000),
  templateId: z.string().max(120).optional(),
  elements: z.array(boardElementSchema).max(3000),
  createdBy: idSchema,
  updatedBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

const mindMapSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema.nullable(),
  title: textSchema(160),
  description: z.string().max(1000),
  rootId: idSchema,
  nodes: z
    .array(
      z.object({
        id: idSchema,
        parentId: idSchema.nullable(),
        text: textSchema(300),
        description: z.string().max(2000).optional(),
        color: hexColorSchema.optional(),
        collapsed: z.boolean().optional(),
        position: boardPointSchema.optional(),
      }),
    )
    .min(1)
    .max(1000),
  templateId: z.string().max(120).optional(),
  createdBy: idSchema,
  updatedBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

const notificationSchema = z.object({
  id: idSchema,
  userId: idSchema,
  workspaceId: idSchema,
  type: z.enum(['mention', 'assignment', 'deadline', 'document', 'comment', 'completion', 'focus', 'system']),
  title: textSchema(160),
  message: textSchema(500),
  link: z.string().max(500).optional(),
  createdAt: isoDateSchema,
  read: z.boolean(),
  dedupeKey: z.string().max(200).optional(),
})

const activitySchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema.nullable().optional(),
  actorId: idSchema,
  verb: textSchema(80),
  entityType: z.enum([
    'task',
    'project',
    'document',
    'whiteboard',
    'mindmap',
    'workspace',
    'comment',
    'calendar',
    'habit',
    'focus',
    'template',
  ]),
  entityId: idSchema.optional(),
  entityTitle: textSchema(200),
  createdAt: isoDateSchema,
})

const calendarEventSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  projectId: idSchema.nullable(),
  title: textSchema(160),
  description: z.string().max(2000).optional(),
  type: z.enum(['meeting', 'event', 'reminder', 'deadline']),
  start: isoDateSchema,
  end: isoDateSchema.optional(),
  allDay: z.boolean().optional(),
  location: textSchema(120).optional(),
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

const habitSchema = z.object({
  id: idSchema,
  userId: idSchema,
  workspaceId: idSchema,
  name: textSchema(100),
  color: hexColorSchema,
  frequency: z.enum(['daily', 'weekdays', 'weekly']),
  goalPerWeek: z.number().int().min(1).max(7).optional(),
  createdAt: isoDateSchema,
  completions: z.array(dayKeySchema).max(2000),
})

const focusSessionSchema = z.object({
  id: idSchema,
  userId: idSchema,
  workspaceId: idSchema.nullable(),
  projectId: idSchema.nullable(),
  taskId: idSchema.nullable(),
  mode: z.enum(['focus', 'shortBreak', 'longBreak']),
  durationMinutes: z.number().positive().max(600),
  startedAt: isoDateSchema,
  completedAt: isoDateSchema,
})

const captureSchema = z.object({
  id: idSchema,
  workspaceId: idSchema,
  userId: idSchema,
  type: z.enum(['idea', 'note', 'reminder', 'task']),
  title: textSchema(200),
  body: z.string().max(4000),
  dueDate: isoDateSchema.nullable().optional(),
  createdAt: isoDateSchema,
  status: z.enum(['inbox', 'processed', 'archived']),
})

export const appDataSchema = z.object({
  schemaVersion: z.literal(1),
  users: z.array(userSchema).min(1).max(100),
  workspaces: z.array(workspaceSchema).min(1).max(50),
  projects: z.array(projectSchema).max(500),
  tasks: z.array(taskSchema).max(5000),
  documents: z.array(documentSchema).max(1000),
  whiteboards: z.array(whiteboardSchema).max(500),
  mindMaps: z.array(mindMapSchema).max(500),
  notifications: z.array(notificationSchema).max(2000),
  activities: z.array(activitySchema).max(5000),
  events: z.array(calendarEventSchema).max(2000),
  habits: z.array(habitSchema).max(200),
  focusSessions: z.array(focusSessionSchema).max(5000),
  captures: z.array(captureSchema).max(1000),
})

export const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  accent: z.enum(['evergreen', 'cobalt', 'ember', 'plum']),
  density: z.enum(['comfortable', 'compact']),
  defaultFocusMinutes: z.number().min(1).max(180),
  shortBreakMinutes: z.number().min(1).max(60),
  longBreakMinutes: z.number().min(1).max(120),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  dateFormat: z.enum(['MMM d, yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd']),
  notifications: z.object({
    assignments: z.boolean(),
    mentions: z.boolean(),
    comments: z.boolean(),
    deadlines: z.boolean(),
    browserPush: z.boolean(),
  }),
  showDemoPreview: z.boolean(),
  sidebarCollapsed: z.boolean(),
})

export const workspaceBundleSchema = z.object({
  format: z.literal('worknest.workspace'),
  version: z.literal(1),
  exportedAt: isoDateSchema,
  workspace: workspaceSchema,
  projects: z.array(projectSchema).max(500),
  tasks: z.array(taskSchema).max(5000),
  documents: z.array(documentSchema).max(1000),
  whiteboards: z.array(whiteboardSchema).max(500),
  mindMaps: z.array(mindMapSchema).max(500),
  events: z.array(calendarEventSchema).max(2000),
})

export interface WorkspaceBundle {
  format: 'worknest.workspace'
  version: 1
  exportedAt: string
  workspace: z.infer<typeof workspaceSchema>
  projects: z.infer<typeof projectSchema>[]
  tasks: z.infer<typeof taskSchema>[]
  documents: z.infer<typeof documentSchema>[]
  whiteboards: z.infer<typeof whiteboardSchema>[]
  mindMaps: z.infer<typeof mindMapSchema>[]
  events: z.infer<typeof calendarEventSchema>[]
}

export interface ParseResult<T> {
  success: boolean
  data?: T
  error?: string
}

export function parseAppData(input: unknown): ParseResult<z.infer<typeof appDataSchema>> {
  const result = appDataSchema.safeParse(input)
  if (result.success) return { success: true, data: result.data }
  const issue = result.error.issues[0]
  return {
    success: false,
    error: issue ? `${issue.path.join('.') || 'root'}: ${issue.message}` : 'Invalid data',
  }
}

export function parseWorkspaceBundle(input: unknown): ParseResult<WorkspaceBundle> {
  const result = workspaceBundleSchema.safeParse(input)
  if (result.success) return { success: true, data: result.data as WorkspaceBundle }
  const issue = result.error.issues[0]
  return {
    success: false,
    error: issue ? `${issue.path.join('.') || 'root'}: ${issue.message}` : 'Invalid workspace file',
  }
}

export function parsePreferences(input: unknown): ParseResult<z.infer<typeof preferencesSchema>> {
  const result = preferencesSchema.safeParse(input)
  if (result.success) return { success: true, data: result.data }
  return { success: false, error: 'Stored preferences were invalid and have been reset.' }
}
