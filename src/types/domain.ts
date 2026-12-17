import type { JSONContent } from '@tiptap/core'

export type ID = string

export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done'
export type ProjectStatus = 'planning' | 'active' | 'at-risk' | 'on-hold' | 'completed'
export type WorkspaceRole = 'Owner' | 'Admin' | 'Member' | 'Guest'
export type WorkspaceIcon =
  | 'briefcase'
  | 'graduation'
  | 'user'
  | 'code'
  | 'rocket'
  | 'palette'
  | 'heart'
  | 'layers'

export type ThemeMode = 'light' | 'dark' | 'system'
export type AccentColor = 'evergreen' | 'cobalt' | 'ember' | 'plum'
export type Density = 'comfortable' | 'compact'
export type DateFormat = 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd'
export type WeekStart = 0 | 1

export interface User {
  id: ID
  name: string
  jobTitle: string
  email: string
  color: string
  initials: string
  status: 'online' | 'away' | 'offline'
  isGuest?: boolean
}

export interface WorkspaceMember {
  userId: ID
  role: WorkspaceRole
  joinedAt: string
}

export interface Workspace {
  id: ID
  name: string
  description: string
  color: string
  icon: WorkspaceIcon
  ownerId: ID
  members: WorkspaceMember[]
  createdAt: string
  updatedAt: string
  isSample?: boolean
}

export interface Project {
  id: ID
  workspaceId: ID
  name: string
  description: string
  color: string
  priority: Priority
  status: ProjectStatus
  dueDate: string | null
  startDate: string | null
  memberIds: ID[]
  createdAt: string
  updatedAt: string
  templateId?: string
}

export interface Subtask {
  id: ID
  title: string
  completed: boolean
}

export interface TaskAttachment {
  id: ID
  name: string
  size: number
  mimeType: string
  source: 'demo' | 'local-reference'
  addedAt: string
}

export interface Comment {
  id: ID
  authorId: ID
  body: string
  createdAt: string
  updatedAt?: string
  parentId?: ID | null
  resolved?: boolean
}

export interface TaskHistoryEntry {
  id: ID
  actorId: ID
  message: string
  createdAt: string
}

export interface Task {
  id: ID
  workspaceId: ID
  projectId: ID
  title: string
  description: string
  status: TaskStatus
  priority: Priority
  assigneeIds: ID[]
  dueDate: string | null
  labels: string[]
  subtasks: Subtask[]
  comments: Comment[]
  attachments: TaskAttachment[]
  history: TaskHistoryEntry[]
  order: number
  isInMyDay?: boolean
  myDayOrder?: number
  createdBy: ID
  createdAt: string
  updatedAt: string
  completedAt?: string | null
}

export interface Document {
  id: ID
  workspaceId: ID
  projectId: ID | null
  title: string
  content: JSONContent
  plainText: string
  folder: string
  isFavorite: boolean
  createdBy: ID
  updatedBy: ID
  createdAt: string
  updatedAt: string
  comments: Comment[]
}

export type BoardElementType = 'sticky' | 'text' | 'rect' | 'ellipse' | 'arrow' | 'line' | 'pen'

export interface BoardPoint {
  x: number
  y: number
}

export interface BoardElement {
  id: ID
  type: BoardElementType
  x: number
  y: number
  width: number
  height: number
  rotation?: number
  text?: string
  color?: string
  fill?: string
  stroke?: string
  strokeWidth?: number
  fontSize?: number
  points?: BoardPoint[]
  /** When set, the arrow follows the centre of this element. */
  fromId?: ID | null
  /** When set, the arrow points at the centre of this element. */
  toId?: ID | null
}

export interface Whiteboard {
  id: ID
  workspaceId: ID
  projectId: ID | null
  title: string
  description: string
  templateId?: string
  elements: BoardElement[]
  createdBy: ID
  updatedBy: ID
  createdAt: string
  updatedAt: string
}

export interface MindMapNode {
  id: ID
  parentId: ID | null
  text: string
  description?: string
  color?: string
  collapsed?: boolean
  position?: BoardPoint
}

export interface MindMap {
  id: ID
  workspaceId: ID
  projectId: ID | null
  title: string
  description: string
  rootId: ID
  nodes: MindMapNode[]
  templateId?: string
  createdBy: ID
  updatedBy: ID
  createdAt: string
  updatedAt: string
}

export type NotificationType =
  | 'mention'
  | 'assignment'
  | 'deadline'
  | 'document'
  | 'comment'
  | 'completion'
  | 'focus'
  | 'system'

export interface AppNotification {
  id: ID
  userId: ID
  workspaceId: ID
  type: NotificationType
  title: string
  message: string
  link?: string
  createdAt: string
  read: boolean
  /** Used to avoid duplicate deadline reminders. */
  dedupeKey?: string
}

export type ActivityEntityType =
  | 'task'
  | 'project'
  | 'document'
  | 'whiteboard'
  | 'mindmap'
  | 'workspace'
  | 'comment'
  | 'calendar'
  | 'habit'
  | 'focus'
  | 'template'

export interface ActivityEvent {
  id: ID
  workspaceId: ID
  projectId?: ID | null
  actorId: ID
  verb: string
  entityType: ActivityEntityType
  entityId?: ID
  entityTitle: string
  createdAt: string
}

export type CalendarEventType = 'meeting' | 'event' | 'reminder' | 'deadline'

export interface CalendarEvent {
  id: ID
  workspaceId: ID
  projectId: ID | null
  title: string
  description?: string
  type: CalendarEventType
  start: string
  end?: string
  allDay?: boolean
  location?: string
  createdBy: ID
  createdAt: string
  updatedAt: string
}

export type HabitFrequency = 'daily' | 'weekdays' | 'weekly'

export interface Habit {
  id: ID
  userId: ID
  workspaceId: ID
  name: string
  color: string
  frequency: HabitFrequency
  goalPerWeek?: number
  createdAt: string
  /** Local calendar days in yyyy-MM-dd format. */
  completions: string[]
}

export type FocusMode = 'focus' | 'shortBreak' | 'longBreak'

export interface FocusSession {
  id: ID
  userId: ID
  workspaceId: ID | null
  projectId: ID | null
  taskId: ID | null
  mode: FocusMode
  durationMinutes: number
  startedAt: string
  completedAt: string
}

export interface FocusTimerState {
  mode: FocusMode
  durationSeconds: number
  remainingSeconds: number
  isRunning: boolean
  endsAt: number | null
  linkedTaskId: ID | null
  sessionStartedAt: string | null
}

export type QuickCaptureType = 'idea' | 'note' | 'reminder' | 'task'

export interface QuickCapture {
  id: ID
  workspaceId: ID
  userId: ID
  type: QuickCaptureType
  title: string
  body: string
  dueDate?: string | null
  createdAt: string
  status: 'inbox' | 'processed' | 'archived'
}

export interface NotificationPreferences {
  assignments: boolean
  mentions: boolean
  comments: boolean
  deadlines: boolean
  browserPush: boolean
}

export interface UserPreferences {
  theme: ThemeMode
  accent: AccentColor
  density: Density
  defaultFocusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  weekStartsOn: WeekStart
  dateFormat: DateFormat
  notifications: NotificationPreferences
  showDemoPreview: boolean
  sidebarCollapsed: boolean
}

export interface AppData {
  schemaVersion: 1
  users: User[]
  workspaces: Workspace[]
  projects: Project[]
  tasks: Task[]
  documents: Document[]
  whiteboards: Whiteboard[]
  mindMaps: MindMap[]
  notifications: AppNotification[]
  activities: ActivityEvent[]
  events: CalendarEvent[]
  habits: Habit[]
  focusSessions: FocusSession[]
  captures: QuickCapture[]
}

export interface PeerPresence {
  peerId: string
  userId: ID
  userName: string
  userColor: string
  page: string
  boardId?: ID | null
  cursor?: BoardPoint | null
  selectedIds?: ID[]
  lastSeen: number
}

export type CollaborationMode = 'local' | 'demo' | 'remote'
export type CollaborationStatus = 'connecting' | 'connected' | 'local-only' | 'error'

export type TemplateCategory =
  | 'Project management'
  | 'Education'
  | 'Software development'
  | 'Brainstorming'
  | 'Personal productivity'
  | 'Team collaboration'

export type AnalyticsRange = '7d' | '30d' | 'all'

export interface TemplateTaskBlueprint {
  title: string
  description: string
  status: TaskStatus
  priority: Priority
  dueInDays: number
  labels: string[]
  subtasks?: string[]
}

export interface TemplateEventBlueprint {
  title: string
  type: CalendarEventType
  inDays: number
  hour: number
  durationMinutes: number
  description?: string
}

export interface WhiteboardTemplate {
  id: ID
  name: string
  description: string
  category: TemplateCategory
  accent: string
  build: () => BoardElement[]
}

export interface MindMapTemplate {
  id: ID
  name: string
  description: string
  category: TemplateCategory
  accent: string
  build: () => { rootId: ID; nodes: MindMapNode[] }
}

export interface WorkspaceTemplate {
  id: ID
  name: string
  tagline: string
  description: string
  category: TemplateCategory
  icon: WorkspaceIcon
  color: string
  tags: string[]
  featured?: boolean
  project: {
    name: string
    description: string
    color: string
    priority: Priority
    dueInDays: number
    tasks: TemplateTaskBlueprint[]
    document?: {
      title: string
      folder: string
      content: JSONContent
    }
    whiteboardTemplateId?: ID
    mindMapTemplateId?: ID
    events?: TemplateEventBlueprint[]
  }
}
