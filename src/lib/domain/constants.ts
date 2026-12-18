import type {
  AccentColor,
  CalendarEventType,
  Density,
  FocusMode,
  HabitFrequency,
  Priority,
  ProjectStatus,
  TaskStatus,
  ThemeMode,
  UserPreferences,
  WorkspaceIcon,
} from '@/types/domain'

export const TASK_STATUS_ORDER: TaskStatus[] = ['backlog', 'todo', 'in-progress', 'review', 'done']

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; hint: string; dot: string; badge: string; columnAccent: string }
> = {
  backlog: {
    label: 'Backlog',
    hint: 'Ideas and future work',
    dot: 'bg-faint',
    badge: 'bg-muted text-ink-soft',
    columnAccent: 'bg-faint',
  },
  todo: {
    label: 'To Do',
    hint: 'Ready to be picked up',
    dot: 'bg-info',
    badge: 'bg-info-soft text-info',
    columnAccent: 'bg-info',
  },
  'in-progress': {
    label: 'In Progress',
    hint: 'Actively being worked on',
    dot: 'bg-accent',
    badge: 'bg-accent-soft text-accent-ink',
    columnAccent: 'bg-accent',
  },
  review: {
    label: 'In Review',
    hint: 'Waiting for feedback',
    dot: 'bg-warning',
    badge: 'bg-warning-soft text-warning',
    columnAccent: 'bg-warning',
  },
  done: {
    label: 'Completed',
    hint: 'Finished and verified',
    dot: 'bg-success',
    badge: 'bg-success-soft text-success',
    columnAccent: 'bg-success',
  },
}

export const PRIORITY_ORDER: Priority[] = ['urgent', 'high', 'medium', 'low']

export const PRIORITY_META: Record<
  Priority,
  { label: string; rank: number; badge: string; dot: string; bar: string }
> = {
  urgent: {
    label: 'Urgent',
    rank: 0,
    badge: 'bg-danger-soft text-danger',
    dot: 'bg-danger',
    bar: 'bg-danger',
  },
  high: {
    label: 'High',
    rank: 1,
    badge: 'bg-warning-soft text-warning',
    dot: 'bg-warning',
    bar: 'bg-warning',
  },
  medium: {
    label: 'Medium',
    rank: 2,
    badge: 'bg-info-soft text-info',
    dot: 'bg-info',
    bar: 'bg-info',
  },
  low: {
    label: 'Low',
    rank: 3,
    badge: 'bg-muted text-faint',
    dot: 'bg-faint',
    bar: 'bg-faint',
  },
}

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; badge: string; dot: string }> = {
  planning: { label: 'Planning', badge: 'bg-info-soft text-info', dot: 'bg-info' },
  active: { label: 'Active', badge: 'bg-accent-soft text-accent-ink', dot: 'bg-accent' },
  'at-risk': { label: 'At risk', badge: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  'on-hold': { label: 'On hold', badge: 'bg-muted text-faint', dot: 'bg-faint' },
  completed: { label: 'Completed', badge: 'bg-success-soft text-success', dot: 'bg-success' },
}

export const PROJECT_STATUS_ORDER: ProjectStatus[] = [
  'planning',
  'active',
  'at-risk',
  'on-hold',
  'completed',
]

export const PROJECT_COLORS = [
  '#1b7a67',
  '#3558c7',
  '#bd5631',
  '#7b4d8e',
  '#2f7d9a',
  '#8f5f10',
  '#4c7a3f',
  '#b64b6b',
  '#5a6675',
]

export const WORKSPACE_COLORS = [
  '#1b7a67',
  '#3558c7',
  '#bd5631',
  '#7b4d8e',
  '#8f5f10',
  '#2f7d9a',
  '#4c7a3f',
  '#b64b6b',
]

export const WORKSPACE_ICON_OPTIONS: Array<{ id: WorkspaceIcon; label: string }> = [
  { id: 'briefcase', label: 'Briefcase' },
  { id: 'graduation', label: 'Graduation' },
  { id: 'user', label: 'Personal' },
  { id: 'code', label: 'Development' },
  { id: 'rocket', label: 'Launch' },
  { id: 'palette', label: 'Design' },
  { id: 'layers', label: 'Layers' },
  { id: 'heart', label: 'Favorites' },
]

export const TASK_LABEL_SUGGESTIONS = [
  'design',
  'frontend',
  'backend',
  'research',
  'bug',
  'content',
  'accessibility',
  'urgent',
  'copy',
  'testing',
]

export const STICKY_COLORS = [
  { name: 'Butter', value: '#f7e3a1' },
  { name: 'Peach', value: '#f8c9ae' },
  { name: 'Rose', value: '#f4bccb' },
  { name: 'Lilac', value: '#d9c8f2' },
  { name: 'Sky', value: '#b9dcf5' },
  { name: 'Mint', value: '#b9e6cf' },
  { name: 'Paper', value: '#f5f1e8' },
]

export const SHAPE_COLORS = [
  '#1b7a67',
  '#3558c7',
  '#bd5631',
  '#7b4d8e',
  '#2f7d9a',
  '#8f5f10',
  '#3d4a44',
  '#c44b45',
]

export const HABIT_COLORS = ['#1b7a67', '#3558c7', '#bd5631', '#7b4d8e', '#8f5f10', '#2f7d9a']

export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays',
  weekly: 'Weekly goal',
}

export const FOCUS_MODE_META: Record<
  FocusMode,
  { label: string; shortLabel: string; description: string }
> = {
  focus: { label: 'Focus session', shortLabel: 'Focus', description: 'One thing, fully attended.' },
  shortBreak: { label: 'Short break', shortLabel: 'Short break', description: 'Step away and reset.' },
  longBreak: { label: 'Long break', shortLabel: 'Long break', description: 'A proper pause before the next sprint.' },
}

export const CALENDAR_EVENT_META: Record<CalendarEventType, { label: string; dot: string; chip: string }> = {
  meeting: { label: 'Meeting', dot: 'bg-info', chip: 'bg-info-soft text-info' },
  event: { label: 'Event', dot: 'bg-accent', chip: 'bg-accent-soft text-accent-ink' },
  reminder: { label: 'Reminder', dot: 'bg-warning', chip: 'bg-warning-soft text-warning' },
  deadline: { label: 'Deadline', dot: 'bg-danger', chip: 'bg-danger-soft text-danger' },
}

export const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

export const ACCENT_OPTIONS: Array<{ id: AccentColor; label: string; swatch: string }> = [
  { id: 'evergreen', label: 'Evergreen', swatch: '#1b7a67' },
  { id: 'cobalt', label: 'Cobalt', swatch: '#3558c7' },
  { id: 'ember', label: 'Ember', swatch: '#bd5631' },
  { id: 'plum', label: 'Plum', swatch: '#7b4d8e' },
]

export const DENSITY_OPTIONS: Array<{ id: Density; label: string; description: string }> = [
  { id: 'comfortable', label: 'Comfortable', description: 'More breathing room between rows.' },
  { id: 'compact', label: 'Compact', description: 'Fit more work on screen.' },
]

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  accent: 'evergreen',
  density: 'comfortable',
  defaultFocusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  weekStartsOn: 1,
  dateFormat: 'MMM d, yyyy',
  notifications: {
    assignments: true,
    mentions: true,
    comments: true,
    deadlines: true,
    browserPush: false,
  },
  showDemoPreview: true,
  sidebarCollapsed: false,
}

export const WORKSPACE_ROLE_ORDER = ['Owner', 'Admin', 'Member', 'Guest'] as const
