import { format, startOfDay, subDays } from 'date-fns'
import type {
  ActivityEvent,
  AppData,
  AppNotification,
  BoardElement,
  CalendarEvent,
  Comment,
  Document,
  FocusSession,
  Habit,
  MindMap,
  Project,
  QuickCapture,
  Task,
  TaskStatus,
  User,
  Whiteboard,
  Workspace,
} from '@/types/domain'
import { buildDocument, richTextToPlainText } from '@/lib/content/richText'
import { WHITEBOARD_TEMPLATES } from '@/data/whiteboardTemplates'
import { MINDMAP_TEMPLATES } from '@/data/mindmapTemplates'

function localDate(offsetDays: number, hour = 17, minute = 0): Date {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  date.setHours(hour, minute, 0, 0)
  return date
}

function at(offsetDays: number, hour = 17, minute = 0): string {
  return localDate(offsetDays, hour, minute).toISOString()
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString()
}

function dayAt(daysAgo: number, hour = 14, minute = 0): Date {
  const date = startOfDay(new Date())
  date.setDate(date.getDate() - daysAgo)
  date.setHours(hour, minute, 0, 0)
  return date
}

export const SEED_USER_IDS = {
  alex: 'u-alex',
  sarah: 'u-sarah',
  daniel: 'u-daniel',
  emma: 'u-emma',
  ryan: 'u-ryan',
  guest: 'u-guest',
} as const

const USERS: User[] = [
  {
    id: SEED_USER_IDS.alex,
    name: 'Alex Morgan',
    jobTitle: 'Project Lead',
    email: 'alex@worknest.demo',
    color: '#3558c7',
    initials: 'AM',
    status: 'online',
  },
  {
    id: SEED_USER_IDS.sarah,
    name: 'Sarah Chen',
    jobTitle: 'Product Designer',
    email: 'sarah@worknest.demo',
    color: '#b64b6b',
    initials: 'SC',
    status: 'online',
  },
  {
    id: SEED_USER_IDS.daniel,
    name: 'Daniel Kim',
    jobTitle: 'Frontend Developer',
    email: 'daniel@worknest.demo',
    color: '#1b7a67',
    initials: 'DK',
    status: 'online',
  },
  {
    id: SEED_USER_IDS.emma,
    name: 'Emma Wilson',
    jobTitle: 'Product Manager',
    email: 'emma@worknest.demo',
    color: '#b07a18',
    initials: 'EW',
    status: 'away',
  },
  {
    id: SEED_USER_IDS.ryan,
    name: 'Ryan Cooper',
    jobTitle: 'Backend Engineer',
    email: 'ryan@worknest.demo',
    color: '#7b4d8e',
    initials: 'RC',
    status: 'offline',
  },
  {
    id: SEED_USER_IDS.guest,
    name: 'Guest Explorer',
    jobTitle: 'Guest',
    email: 'guest@worknest.demo',
    color: '#5a6675',
    initials: 'GE',
    status: 'online',
    isGuest: true,
  },
]

const DEV_MEMBERS = [
  { userId: SEED_USER_IDS.alex, role: 'Owner' as const, joinedAt: at(-90, 9) },
  { userId: SEED_USER_IDS.sarah, role: 'Admin' as const, joinedAt: at(-88, 10) },
  { userId: SEED_USER_IDS.daniel, role: 'Member' as const, joinedAt: at(-87, 11) },
  { userId: SEED_USER_IDS.emma, role: 'Member' as const, joinedAt: at(-85, 12) },
  { userId: SEED_USER_IDS.ryan, role: 'Member' as const, joinedAt: at(-84, 14) },
]

const UNI_MEMBERS = [
  { userId: SEED_USER_IDS.alex, role: 'Owner' as const, joinedAt: at(-60, 9) },
  { userId: SEED_USER_IDS.sarah, role: 'Member' as const, joinedAt: at(-59, 11) },
  { userId: SEED_USER_IDS.daniel, role: 'Member' as const, joinedAt: at(-59, 12) },
  { userId: SEED_USER_IDS.emma, role: 'Member' as const, joinedAt: at(-58, 15) },
]

const WORKSPACES: Workspace[] = [
  {
    id: 'ws-dev',
    name: 'Development Team',
    description: 'Ship thoughtful product experiences across web and mobile.',
    color: '#3558c7',
    icon: 'code',
    ownerId: SEED_USER_IDS.alex,
    members: DEV_MEMBERS,
    createdAt: at(-90, 9),
    updatedAt: hoursAgo(2),
    isSample: true,
  },
  {
    id: 'ws-uni',
    name: 'University Project',
    description: 'Research, coursework and group assignments in one calm place.',
    color: '#1b7a67',
    icon: 'graduation',
    ownerId: SEED_USER_IDS.alex,
    members: UNI_MEMBERS,
    createdAt: at(-60, 9),
    updatedAt: hoursAgo(6),
    isSample: true,
  },
  {
    id: 'ws-personal',
    name: 'Personal Workspace',
    description: 'Goals, learning and personal routines — just for you.',
    color: '#b07a18',
    icon: 'user',
    ownerId: SEED_USER_IDS.alex,
    members: [{ userId: SEED_USER_IDS.alex, role: 'Owner', joinedAt: at(-70, 8) }],
    createdAt: at(-70, 8),
    updatedAt: hoursAgo(4),
    isSample: true,
  },
]

const PROJECTS: Project[] = [
  {
    id: 'p-web',
    workspaceId: 'ws-dev',
    name: 'Website Redesign',
    description: 'Rework the marketing site around a clearer story, faster pages and a confident visual system.',
    color: '#3558c7',
    priority: 'high',
    status: 'active',
    dueDate: at(12),
    startDate: at(-14, 9),
    memberIds: [SEED_USER_IDS.alex, SEED_USER_IDS.sarah, SEED_USER_IDS.daniel, SEED_USER_IDS.emma],
    createdAt: at(-14, 9),
    updatedAt: hoursAgo(1),
  },
  {
    id: 'p-saas',
    workspaceId: 'ws-dev',
    name: 'SaaS Dashboard',
    description: 'An analytics workspace that helps small teams understand activation and weekly progress at a glance.',
    color: '#2f7d9a',
    priority: 'urgent',
    status: 'active',
    dueDate: at(24),
    startDate: at(-11, 10),
    memberIds: [SEED_USER_IDS.alex, SEED_USER_IDS.daniel, SEED_USER_IDS.emma, SEED_USER_IDS.ryan, SEED_USER_IDS.sarah],
    createdAt: at(-11, 10),
    updatedAt: hoursAgo(4),
  },
  {
    id: 'p-mobile',
    workspaceId: 'ws-dev',
    name: 'Mobile App',
    description: 'Explore a focused mobile companion for quick capture, task updates and daily planning.',
    color: '#b07a18',
    priority: 'medium',
    status: 'planning',
    dueDate: at(40),
    startDate: at(-4, 9),
    memberIds: [SEED_USER_IDS.sarah, SEED_USER_IDS.daniel, SEED_USER_IDS.ryan, SEED_USER_IDS.emma],
    createdAt: at(-4, 9),
    updatedAt: hoursAgo(19),
  },
  {
    id: 'p-research',
    workspaceId: 'ws-uni',
    name: 'University Research Project',
    description: 'A group study on how digital workspaces affect focus and follow-through for student teams.',
    color: '#1b7a67',
    priority: 'high',
    status: 'active',
    dueDate: at(18),
    startDate: at(-16, 9),
    memberIds: [SEED_USER_IDS.alex, SEED_USER_IDS.sarah, SEED_USER_IDS.daniel, SEED_USER_IDS.emma],
    createdAt: at(-16, 9),
    updatedAt: hoursAgo(3),
  },
  {
    id: 'p-db',
    workspaceId: 'ws-uni',
    name: 'Database Systems Assignment',
    description: 'Design a normalised schema for a campus event service and explain key queries.',
    color: '#7b4d8e',
    priority: 'medium',
    status: 'planning',
    dueDate: at(9),
    startDate: at(-6, 11),
    memberIds: [SEED_USER_IDS.alex, SEED_USER_IDS.daniel],
    createdAt: at(-6, 11),
    updatedAt: hoursAgo(10),
  },
  {
    id: 'p-career',
    workspaceId: 'ws-personal',
    name: 'Portfolio & Career',
    description: 'Turn WorkNest and other projects into a clear, honest story for internships and interviews.',
    color: '#bd5631',
    priority: 'high',
    status: 'active',
    dueDate: at(30),
    startDate: at(-12, 9),
    memberIds: [SEED_USER_IDS.alex],
    createdAt: at(-12, 9),
    updatedAt: hoursAgo(4),
  },
  {
    id: 'p-learning',
    workspaceId: 'ws-personal',
    name: 'Learning Roadmap',
    description: 'A steady path through advanced TypeScript, browser APIs, accessibility and testing.',
    color: '#2f7d9a',
    priority: 'medium',
    status: 'active',
    dueDate: at(55),
    startDate: at(-20, 9),
    memberIds: [SEED_USER_IDS.alex],
    createdAt: at(-20, 9),
    updatedAt: hoursAgo(22),
  },
]

interface SeedComment {
  authorId: string
  body: string
  hoursAgo: number
  replyTo?: number
  resolved?: boolean
}

interface SeedTaskInput {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: Task['priority']
  assignees: string[]
  dueIn: number | null
  labels: string[]
  subtasks?: Array<{ title: string; done?: boolean }>
  comments?: SeedComment[]
  isInMyDay?: boolean
  myDayOrder?: number
  completedDaysAgo?: number
  completedHoursAgo?: number
  createdDaysAgo?: number
  attachments?: Array<{ name: string; size: number; mimeType: string }>
  order?: number
}

function buildComments(taskId: string, seed: SeedComment[] = []): Comment[] {
  return seed.map((comment, index) => ({
    id: `${taskId}-c${index + 1}`,
    authorId: comment.authorId,
    body: comment.body,
    createdAt:
      comment.replyTo === undefined
        ? hoursAgo(comment.hoursAgo)
        : hoursAgo(comment.hoursAgo),
    parentId: comment.replyTo === undefined ? null : `${taskId}-c${comment.replyTo + 1}`,
    resolved: comment.resolved ?? false,
  }))
}

function buildProjectTasks(workspaceId: string, projectId: string, inputs: SeedTaskInput[]): Task[] {
  return inputs.map((input, index) => {
    const createdAt = at(-(input.createdDaysAgo ?? 9), 10, 15)
    const isDone = input.status === 'done'
    const completedDate =
      input.completedHoursAgo !== undefined
        ? hoursAgo(input.completedHoursAgo)
        : isDone
          ? dayAt(input.completedDaysAgo ?? 1, 15).toISOString()
          : null
    const updatedAt = isDone && completedDate ? completedDate : hoursAgo(Math.max(2, 50 - index * 3 + (input.createdDaysAgo ?? 9)))
    const comments = buildComments(input.id, input.comments)
    const history = [
      {
        id: `${input.id}-h1`,
        actorId: SEED_USER_IDS.alex,
        message: 'created this task',
        createdAt,
      },
      {
        id: `${input.id}-h2`,
        actorId: input.assignees[0] ?? SEED_USER_IDS.alex,
        message:
          input.status === 'backlog'
            ? 'added this task to the backlog'
            : `moved this task to ${input.status === 'in-progress' ? 'In Progress' : input.status === 'todo' ? 'To Do' : input.status === 'review' ? 'In Review' : input.status === 'done' ? 'Completed' : 'Backlog'}`,
        createdAt: hoursAgo(Math.max(5, 80 - index * 4)),
      },
    ]
    if (isDone && completedDate) {
      history.push({
        id: `${input.id}-h3`,
        actorId: input.assignees[0] ?? SEED_USER_IDS.alex,
        message: 'completed this task',
        createdAt: completedDate,
      })
    }
    if (comments.length > 0) {
      history.push({
        id: `${input.id}-h4`,
        actorId: comments[0].authorId,
        message: 'commented on this task',
        createdAt: comments[0].createdAt,
      })
    }
    return {
      id: input.id,
      workspaceId,
      projectId,
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      assigneeIds: input.assignees,
      dueDate: input.dueIn === null ? null : at(input.dueIn),
      labels: input.labels,
      subtasks: (input.subtasks ?? []).map((subtask, subIndex) => ({
        id: `${input.id}-s${subIndex + 1}`,
        title: subtask.title,
        completed: subtask.done ?? false,
      })),
      comments,
      attachments: (input.attachments ?? []).map((attachment, attachmentIndex) => ({
        id: `${input.id}-a${attachmentIndex + 1}`,
        name: attachment.name,
        size: attachment.size,
        mimeType: attachment.mimeType,
        source: 'demo',
        addedAt: hoursAgo(30 + attachmentIndex * 5),
      })),
      history,
      order: input.order ?? index,
      isInMyDay: input.isInMyDay,
      myDayOrder: input.myDayOrder,
      createdBy: SEED_USER_IDS.alex,
      createdAt,
      updatedAt,
      completedAt: completedDate,
    }
  })
}

const WEB_TASKS = buildProjectTasks('ws-dev', 'p-web', [
  {
    id: 't-web-1',
    title: 'Audit current navigation and content gaps',
    description:
      'Review the existing site against the new positioning. Note pages that repeat themselves, links that go nowhere useful and content that needs a clear owner.',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex, SEED_USER_IDS.sarah],
    dueIn: -3,
    labels: ['research', 'content'],
    completedDaysAgo: 4,
    createdDaysAgo: 14,
    subtasks: [
      { title: 'List every existing page', done: true },
      { title: 'Mark content worth keeping', done: true },
      { title: 'Share findings with the team', done: true },
    ],
    attachments: [{ name: 'content-audit.csv', size: 18400, mimeType: 'text/csv' }],
  },
  {
    id: 't-web-2',
    title: 'Define the new visual direction',
    description:
      'Move away from generic SaaS gradients. Explore a calmer, editorial system with warm neutrals, confident type and one accent colour used with restraint.',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: -1,
    labels: ['design'],
    completedDaysAgo: 2,
    createdDaysAgo: 12,
    comments: [
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'I have two directions ready: warm editorial and high-contrast product. My recommendation is warm editorial — it feels more human and still leaves plenty of room for product screenshots.',
        hoursAgo: 52,
      },
      {
        authorId: SEED_USER_IDS.alex,
        body: '@Sarah Chen the warm editorial direction feels right. Let us keep the sidebar dark so the app still has a clear anchor.',
        hoursAgo: 49,
      },
      {
        authorId: SEED_USER_IDS.emma,
        body: 'Agreed. The serif headline adds personality without making the product harder to scan.',
        hoursAgo: 47,
      },
    ],
  },
  {
    id: 't-web-3',
    title: 'Design homepage hero and social proof',
    description:
      'Create a homepage opening that explains the product in five seconds. Use real interface glimpses rather than abstract decoration.',
    status: 'in-progress',
    priority: 'urgent',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: 1,
    labels: ['design', 'copy'],
    createdDaysAgo: 9,
    subtasks: [
      { title: 'Choose headline direction', done: true },
      { title: 'Design desktop hero', done: true },
      { title: 'Adapt for mobile', done: false },
      { title: 'Add proof points', done: false },
    ],
    comments: [
      {
        authorId: SEED_USER_IDS.emma,
        body: 'Can the proof point use real product outcomes rather than vague percentages? Even a small, specific detail is stronger.',
        hoursAgo: 21,
      },
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'Yes — I am sketching a short “from messy notes to a shipped plan” story with real artefacts from the board.',
        hoursAgo: 19,
      },
    ],
  },
  {
    id: 't-web-4',
    title: 'Build responsive navigation shell',
    description:
      'Implement the sidebar, top bar, mobile drawer and workspace switcher. Keyboard focus must be visible and Escape should close the drawer.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 2,
    labels: ['frontend', 'accessibility'],
    isInMyDay: true,
    myDayOrder: 0,
    createdDaysAgo: 8,
    subtasks: [
      { title: 'Desktop sidebar and collapse state', done: true },
      { title: 'Mobile drawer and backdrop', done: true },
      { title: 'Keyboard and reduced-motion checks', done: false },
    ],
    comments: [
      {
        authorId: SEED_USER_IDS.daniel,
        body: 'Desktop and mobile navigation are in. I am checking focus order next, especially after closing the workspace menu.',
        hoursAgo: 7,
      },
    ],
  },
  {
    id: 't-web-10',
    title: 'Send updated sitemap to stakeholders',
    description:
      'Share the simplified sitemap and call out which pages are moving, merging or retiring before design starts on the secondary pages.',
    status: 'todo',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -1,
    labels: ['planning', 'content'],
    isInMyDay: true,
    myDayOrder: 0,
    createdDaysAgo: 6,
    attachments: [{ name: 'sitemap-v3.pdf', size: 1460000, mimeType: 'application/pdf' }],
  },
  {
    id: 't-web-5',
    title: 'Write homepage headline and product story',
    description:
      'Draft the headline, supporting paragraph and three proof points. Keep the language concrete and avoid listing every feature.',
    status: 'review',
    priority: 'high',
    assignees: [SEED_USER_IDS.emma, SEED_USER_IDS.alex],
    dueIn: 0,
    labels: ['copy', 'content'],
    isInMyDay: true,
    myDayOrder: 1,
    createdDaysAgo: 5,
    comments: [
      {
        authorId: SEED_USER_IDS.emma,
        body: '@Alex Morgan I have a first draft ready in the brief. The opening is “One workspace. Every idea. Better teamwork.” Could you check whether the supporting line feels specific enough?',
        hoursAgo: 6,
      },
      {
        authorId: SEED_USER_IDS.alex,
        body: 'I like it. Let us tighten “everything your team needs” into something a visitor can picture immediately.',
        hoursAgo: 4,
        replyTo: 0,
      },
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'Resolved the earlier question about headline length — five to eight words fits the hero layout best.',
        hoursAgo: 26,
        resolved: true,
      },
    ],
  },
  {
    id: 't-web-6',
    title: 'Implement pricing page layout',
    description:
      'Build the plan comparison with a clear recommended plan, accessible feature table and a short FAQ under the cards.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 5,
    labels: ['frontend'],
    isInMyDay: true,
    myDayOrder: 1,
    createdDaysAgo: 4,
    subtasks: [
      { title: 'Build plan cards', done: false },
      { title: 'Add responsive comparison table', done: false },
    ],
  },
  {
    id: 't-web-7',
    title: 'Prepare accessibility checklist for launch',
    description:
      'Run a keyboard-only pass, check colour contrast and make sure the site still makes sense with reduced motion enabled.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 2,
    labels: ['accessibility', 'research'],
    isInMyDay: true,
    myDayOrder: 2,
    createdDaysAgo: 3,
  },
  {
    id: 't-web-8',
    title: 'Add customer story section with real quotes',
    description:
      'Collect two short, approved quotes and pair each with a specific outcome. Keep the section light rather than building a testimonial wall.',
    status: 'backlog',
    priority: 'low',
    assignees: [SEED_USER_IDS.emma],
    dueIn: 9,
    labels: ['content'],
    createdDaysAgo: 3,
  },
  {
    id: 't-web-9',
    title: 'Optimise images and web fonts',
    description:
      'Compress hero imagery, subset fonts and preload only the assets needed for the first screen.',
    status: 'backlog',
    priority: 'medium',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 7,
    labels: ['frontend', 'performance'],
    createdDaysAgo: 2,
  },
])

const SAAS_TASKS = buildProjectTasks('ws-dev', 'p-saas', [
  {
    id: 't-saas-1',
    title: 'Map analytics events for the activation funnel',
    description:
      'Agree on the five events that show a team is getting real value: workspace created, first project, first task completed, first doc and first invite.',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.emma],
    dueIn: -1,
    labels: ['research', 'planning'],
    completedDaysAgo: 3,
    createdDaysAgo: 11,
  },
  {
    id: 't-saas-2',
    title: 'Sketch dashboard information hierarchy',
    description:
      'Decide what belongs above the fold: today’s focus, a small set of honest metrics and recent movement. Everything else is secondary.',
    status: 'done',
    priority: 'medium',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: -2,
    labels: ['design'],
    completedDaysAgo: 5,
    createdDaysAgo: 10,
    comments: [
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'I removed two decorative charts from the first pass. The screen feels much calmer with one trend chart and a short project list.',
        hoursAgo: 120,
      },
    ],
  },
  {
    id: 't-saas-9',
    title: 'Set up project brief and success metrics',
    description:
      'Write the one-page brief: who the dashboard is for, the decision it helps them make and how we will know it works.',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -4,
    labels: ['planning'],
    completedDaysAgo: 1,
    createdDaysAgo: 11,
  },
  {
    id: 't-saas-3',
    title: 'Build reusable chart card components',
    description:
      'Create a small set of chart wrappers with consistent titles, loading states, empty states and accessible summaries.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 2,
    labels: ['frontend', 'design'],
    isInMyDay: true,
    myDayOrder: 2,
    createdDaysAgo: 8,
    subtasks: [
      { title: 'Trend chart card', done: true },
      { title: 'Status distribution card', done: true },
      { title: 'Empty and loading variants', done: false },
    ],
  },
  {
    id: 't-saas-4',
    title: 'Design empty and loading states for reports',
    description:
      'Make the first-run experience useful: explain what will appear, how to create the first data point and what to do while data loads.',
    status: 'in-progress',
    priority: 'medium',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: 1,
    labels: ['design'],
    createdDaysAgo: 6,
  },
  {
    id: 't-saas-5',
    title: 'Wire workspace selector to metrics',
    description:
      'Connect the dashboard filters to the shared query so changing workspace, project or date range updates every card consistently.',
    status: 'review',
    priority: 'urgent',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 0,
    labels: ['frontend'],
    isInMyDay: true,
    myDayOrder: 1,
    createdDaysAgo: 5,
    comments: [
      {
        authorId: SEED_USER_IDS.emma,
        body: '@Daniel Kim could you confirm what happens when a project has no completed tasks yet? The chart should show a helpful empty state, not a blank box.',
        hoursAgo: 9,
      },
      {
        authorId: SEED_USER_IDS.daniel,
        body: 'Good catch. I have added an empty state with a link to the board and a visible zero baseline so the chart still makes sense.',
        hoursAgo: 5,
        replyTo: 0,
      },
    ],
  },
  {
    id: 't-saas-6',
    title: 'Define API contract for weekly summaries',
    description:
      'Document the request and response shape for weekly completion summaries so frontend and backend can move in parallel.',
    status: 'todo',
    priority: 'high',
    assignees: [SEED_USER_IDS.ryan],
    dueIn: 3,
    labels: ['backend'],
    createdDaysAgo: 5,
    attachments: [{ name: 'summary-endpoint.md', size: 6400, mimeType: 'text/markdown' }],
  },
  {
    id: 't-saas-7',
    title: 'Add CSV export for filtered reports',
    description:
      'Export the currently filtered report with readable column names and a file name that includes the workspace and date.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.daniel, SEED_USER_IDS.ryan],
    dueIn: 6,
    labels: ['frontend', 'backend'],
    createdDaysAgo: 4,
  },
  {
    id: 't-saas-8',
    title: 'Plan role-based permissions for shared dashboards',
    description:
      'Explore what viewers, editors and admins should be able to change. Document assumptions clearly before any backend work starts.',
    status: 'backlog',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex, SEED_USER_IDS.emma],
    dueIn: 8,
    labels: ['research', 'planning'],
    createdDaysAgo: 2,
  },
])

const MOBILE_TASKS = buildProjectTasks('ws-dev', 'p-mobile', [
  {
    id: 't-mobile-1',
    title: 'Research mobile task management patterns',
    description:
      'Compare how three leading apps handle quick capture, offline state and notifications on small screens. Focus on what to borrow and what to avoid.',
    status: 'done',
    priority: 'medium',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: -2,
    labels: ['research'],
    completedDaysAgo: 6,
    createdDaysAgo: 10,
  },
  {
    id: 't-mobile-2',
    title: 'Define MVP scope and offline behaviour',
    description:
      'Agree on the first release: quick capture, My Day, task updates and an honest offline indicator. Sync conflict handling stays out of scope for now.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.emma],
    dueIn: 4,
    labels: ['planning'],
    createdDaysAgo: 4,
  },
  {
    id: 't-mobile-3',
    title: 'Design quick-capture flow',
    description:
      'One thumb-friendly sheet that accepts a task, idea or note in under five seconds. Show the parsed due date before saving.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: 7,
    labels: ['design'],
    createdDaysAgo: 3,
  },
  {
    id: 't-mobile-4',
    title: 'Prototype sync status indicators',
    description:
      'Explore calm ways to show local save, same-browser sync and offline states without making the interface feel technical.',
    status: 'backlog',
    priority: 'medium',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 12,
    labels: ['frontend'],
    createdDaysAgo: 2,
  },
  {
    id: 't-mobile-5',
    title: 'Write app onboarding copy',
    description:
      'Three short screens: what WorkNest does, how to add your first task and where your data lives.',
    status: 'backlog',
    priority: 'low',
    assignees: [SEED_USER_IDS.emma],
    dueIn: 15,
    labels: ['content'],
    createdDaysAgo: 2,
  },
])

const RESEARCH_TASKS = buildProjectTasks('ws-uni', 'p-research', [
  {
    id: 't-research-1',
    title: 'Choose research question and scope',
    description:
      'Narrow the study to one question: how do shared visual workspaces influence clarity and follow-through in student project teams?',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -6,
    labels: ['planning', 'research'],
    completedDaysAgo: 2,
    createdDaysAgo: 16,
  },
  {
    id: 't-research-2',
    title: 'Annotate five credible sources',
    description:
      'For each source, record the citation, main claim, method and how it supports or challenges our argument.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -1,
    labels: ['research'],
    isInMyDay: true,
    myDayOrder: 0,
    createdDaysAgo: 10,
    subtasks: [
      { title: 'Two peer-reviewed articles', done: true },
      { title: 'One course text', done: true },
      { title: 'Two recent reports', done: false },
    ],
    comments: [
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'I added a 2024 report on hybrid student teams to the shared reading list — it has a useful section on tool switching.',
        hoursAgo: 28,
      },
    ],
  },
  {
    id: 't-research-3',
    title: 'Draft literature review section',
    description:
      'Synthesise the sources into three themes: visibility of work, tool fragmentation and social accountability. Avoid a source-by-source list.',
    status: 'in-progress',
    priority: 'medium',
    assignees: [SEED_USER_IDS.sarah],
    dueIn: 3,
    labels: ['content'],
    createdDaysAgo: 8,
  },
  {
    id: 't-research-4',
    title: 'Prepare methodology comparison table',
    description:
      'Summarise how each source collected evidence, the sample and the limitations in a compact table.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 5,
    labels: ['research'],
    createdDaysAgo: 7,
  },
  {
    id: 't-research-5',
    title: 'Peer review group drafts',
    description:
      'Swap sections with a partner and check the argument flow, citation style and consistency of key terms.',
    status: 'backlog',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex, SEED_USER_IDS.sarah],
    dueIn: 9,
    labels: ['review'],
    createdDaysAgo: 5,
  },
  {
    id: 't-research-6',
    title: 'Format references and submit',
    description:
      'Check the referencing style, export the final PDF and confirm every group member has seen the submitted version.',
    status: 'backlog',
    priority: 'urgent',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 12,
    labels: ['submission'],
    createdDaysAgo: 4,
  },
])

const DB_TASKS = buildProjectTasks('ws-uni', 'p-db', [
  {
    id: 't-db-1',
    title: 'Normalise schema to third normal form',
    description:
      'Start from the messy event booking spreadsheet and remove repeating groups and partial dependencies. Document each step.',
    status: 'done',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -1,
    labels: ['coursework'],
    completedDaysAgo: 1,
    createdDaysAgo: 6,
  },
  {
    id: 't-db-2',
    title: 'Write five complex SQL queries',
    description:
      'Cover joins across three tables, a window function, a grouped summary and one query with a subquery.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 2,
    labels: ['coursework'],
    isInMyDay: true,
    myDayOrder: 1,
    createdDaysAgo: 4,
  },
  {
    id: 't-db-3',
    title: 'Prepare ER diagram explanation',
    description:
      'Annotate cardinalities, primary keys and the reasoning behind each relationship for the short presentation.',
    status: 'backlog',
    priority: 'low',
    assignees: [SEED_USER_IDS.daniel],
    dueIn: 6,
    labels: ['presentation'],
    createdDaysAgo: 3,
  },
])

const CAREER_TASKS = buildProjectTasks('ws-personal', 'p-career', [
  {
    id: 't-career-1',
    title: 'Update GitHub profile and pinned repositories',
    description:
      'Make the profile README explain what I build and how I work. Pin projects that show real product and engineering decisions.',
    status: 'done',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -3,
    labels: ['portfolio'],
    completedDaysAgo: 3,
    createdDaysAgo: 12,
  },
  {
    id: 't-career-5',
    title: 'Refresh CV with project outcomes',
    description:
      'Rewrite project bullets around decisions and measurable outcomes instead of listing technologies.',
    status: 'todo',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -2,
    labels: ['portfolio'],
    createdDaysAgo: 8,
  },
  {
    id: 't-career-2',
    title: 'Write WorkNest architecture case study',
    description:
      'Explain the problem, the frontend-only constraint, why snapshot sync was chosen for workspace data and how the collaboration provider can accept a remote backend later.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 2,
    labels: ['portfolio', 'writing'],
    isInMyDay: true,
    myDayOrder: 0,
    createdDaysAgo: 7,
    subtasks: [
      { title: 'Outline the architecture story', done: true },
      { title: 'Add state and persistence diagrams', done: false },
      { title: 'Write the trade-offs and limitations', done: false },
    ],
    comments: [
      {
        authorId: SEED_USER_IDS.alex,
        body: 'Keep the explanation honest: local tab sync is real, remote sync is an interface boundary rather than a shipped feature.',
        hoursAgo: 9,
      },
    ],
  },
  {
    id: 't-career-3',
    title: 'Practice two system-design explanations',
    description:
      'Rehearse out loud: one on browser persistence and one on designing a collaborative task board. Record the second attempt.',
    status: 'todo',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 4,
    labels: ['interview'],
    isInMyDay: true,
    myDayOrder: 1,
    createdDaysAgo: 5,
  },
  {
    id: 't-career-4',
    title: 'Ask for feedback on portfolio narrative',
    description:
      'Send the draft About page to two developers and ask what they remember after reading it once.',
    status: 'backlog',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 8,
    labels: ['portfolio'],
    createdDaysAgo: 4,
  },
])

const LEARNING_TASKS = buildProjectTasks('ws-personal', 'p-learning', [
  {
    id: 't-learning-1',
    title: 'Finish TypeScript narrowing exercises',
    description:
      'Work through discriminated unions, exhaustive checks and generic constraints. Write short notes on what clicked.',
    status: 'done',
    priority: 'medium',
    assignees: [SEED_USER_IDS.alex],
    dueIn: -4,
    labels: ['learning'],
    completedDaysAgo: 5,
    createdDaysAgo: 14,
  },
  {
    id: 't-learning-2',
    title: 'Build a small IndexedDB sync prototype',
    description:
      'Create a two-tab notes demo that saves to IndexedDB and broadcasts changes. Measure how it behaves when one tab is offline.',
    status: 'in-progress',
    priority: 'high',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 5,
    labels: ['learning', 'frontend'],
    createdDaysAgo: 9,
    subtasks: [
      { title: 'Persist snapshots with a version', done: true },
      { title: 'Broadcast updates between tabs', done: true },
      { title: 'Test recovery from invalid data', done: false },
    ],
  },
  {
    id: 't-learning-3',
    title: 'Read two accessibility case studies',
    description:
      'Look for real examples of keyboard navigation, focus management and reduced-motion decisions in complex applications.',
    status: 'backlog',
    priority: 'low',
    assignees: [SEED_USER_IDS.alex],
    dueIn: 10,
    labels: ['learning', 'accessibility'],
    createdDaysAgo: 3,
  },
])

const TASKS: Task[] = [
  ...WEB_TASKS,
  ...SAAS_TASKS,
  ...MOBILE_TASKS,
  ...RESEARCH_TASKS,
  ...DB_TASKS,
  ...CAREER_TASKS,
  ...LEARNING_TASKS,
]

function createDocument(input: {
  id: string
  workspaceId: string
  projectId: string | null
  title: string
  content: Document['content']
  folder: string
  isFavorite?: boolean
  createdBy: string
  updatedBy: string
  createdHoursAgo: number
  updatedHoursAgo: number
  comments?: SeedComment[]
}): Document {
  const plainText = richTextToPlainText(input.content)
  return {
    id: input.id,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    title: input.title,
    content: input.content,
    plainText,
    folder: input.folder,
    isFavorite: input.isFavorite ?? false,
    createdBy: input.createdBy,
    updatedBy: input.updatedBy,
    createdAt: hoursAgo(input.createdHoursAgo),
    updatedAt: hoursAgo(input.updatedHoursAgo),
    comments: buildComments(input.id, input.comments),
  }
}

const WEB_BRIEF_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Why we are redesigning' },
  {
    type: 'paragraph',
    text: 'Visitors understand that WorkNest is a workspace, but they cannot picture how it feels different from the tools they already tolerate. The current site lists features. The new site should show a calmer way of working.',
  },
  { type: 'heading', level: 3, text: 'Who we are writing for' },
  {
    type: 'bulletList',
    items: [
      'Students coordinating a group project across scattered chats and documents.',
      'Small product teams who want planning, notes and visual thinking in one place.',
      'Freelancers who need a lightweight home for clients, deliverables and focus.',
    ],
  },
  { type: 'heading', level: 3, text: 'The story' },
  {
    type: 'blockquote',
    text: 'One workspace. Every idea. Better teamwork. Show the work moving from a messy sticky note to a clear plan, a finished task and a calmer week.',
  },
  { type: 'heading', level: 3, text: 'What the homepage must prove' },
  {
    type: 'taskList',
    items: [
      { text: 'A visitor can describe the product after five seconds', checked: true },
      { text: 'The product itself is visible above the fold', checked: true },
      { text: 'Every claim is supported by a real interface detail', checked: false },
      { text: 'The primary action is obvious on mobile and desktop', checked: false },
    ],
  },
  { type: 'heading', level: 3, text: 'Launch checklist' },
  {
    type: 'table',
    rows: [
      ['Area', 'Owner', 'Status'],
      ['Homepage story', 'Emma', 'In review'],
      ['Visual direction', 'Sarah', 'Approved'],
      ['Responsive build', 'Daniel', 'In progress'],
      ['Accessibility pass', 'Alex', 'To do'],
    ],
  },
  {
    type: 'paragraph',
    text: 'Read the launch checklist alongside the tasks board. Anything that blocks a confident launch belongs in the project with a clear owner and date.',
  },
)

const DESIGN_SYSTEM_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'WorkNest visual language' },
  {
    type: 'paragraph',
    text: 'The design system is intentionally quiet: warm paper surfaces, deep evergreen ink and one accent colour. Hierarchy comes from spacing and type rather than decoration.',
  },
  { type: 'heading', level: 3, text: 'Colour roles' },
  {
    type: 'table',
    rows: [
      ['Token', 'Role', 'Notes'],
      ['canvas', 'Application background', 'Warm stone, never pure grey'],
      ['surface / raised', 'Panels and cards', 'Small difference between layers'],
      ['ink / faint', 'Primary and secondary text', 'Faint meets 4.5:1 on raised'],
      ['accent', 'Primary action and selection', 'One accent per theme'],
    ],
  },
  { type: 'heading', level: 3, text: 'Type scale' },
  {
    type: 'bulletList',
    items: [
      'Fraunces for editorial moments: welcome headline and dashboard greeting.',
      'Manrope for all product UI, compact and highly legible at 13–15px.',
      'Body line length kept between 60 and 75 characters in documents.',
    ],
  },
  { type: 'heading', level: 3, text: 'Token example' },
  {
    type: 'codeBlock',
    language: 'css',
    text: ':root {\n  --wn-canvas: #f3f1eb;\n  --wn-surface: #fcfbf7;\n  --wn-accent: #1b7a67;\n  --radius-card: 16px;\n}',
  },
  { type: 'heading', level: 3, text: 'Interaction rules' },
  {
    type: 'taskList',
    items: [
      { text: 'Focus is always visible, even on dark sidebar items', checked: true },
      { text: 'Motion explains a change and respects reduced-motion', checked: true },
      { text: 'Cards use one border and a restrained shadow', checked: true },
      { text: 'No decorative charts or fake dashboard numbers', checked: true },
    ],
  },
  {
    type: 'paragraph',
    text: 'Status colours are semantic and separate from the accent. A red badge always means error or overdue; a green badge always means success or completed.',
  },
)

const ANALYTICS_API_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Analytics API notes' },
  {
    type: 'paragraph',
    text: 'The dashboard reads from a small set of workspace-scoped endpoints. Every response includes a range and a generated timestamp so charts can show when data was last refreshed.',
  },
  { type: 'heading', level: 3, text: 'Planned endpoints' },
  {
    type: 'table',
    rows: [
      ['Endpoint', 'Returns', 'Owner'],
      ['GET /summary', 'Task totals and completion rate', 'Ryan'],
      ['GET /trend?days=7', 'Daily completed and created tasks', 'Daniel'],
      ['GET /projects', 'Progress grouped by project', 'Daniel'],
    ],
  },
  { type: 'heading', level: 3, text: 'Example response' },
  {
    type: 'codeBlock',
    language: 'json',
    text: '{\n  "range": "7d",\n  "completed": [4, 6, 3, 8, 5, 7, 9],\n  "generatedAt": "2026-12-17T09:30:00.000Z"\n}',
  },
  { type: 'heading', level: 3, text: 'Decisions' },
  {
    type: 'bulletList',
    items: [
      'Aggregates are computed on the server in production; the demo computes the same shapes from local task data.',
      'Empty reports return zero-filled days so the chart keeps its time axis.',
      'No personal notes or document content are sent to the analytics layer.',
    ],
  },
  {
    type: 'blockquote',
    text: 'Keep the client contract small enough that the local selector and the future endpoint are interchangeable.',
  },
)

const MOBILE_SCOPE_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Mobile scope — first release' },
  {
    type: 'paragraph',
    text: 'The mobile app is a companion, not a smaller desktop. It focuses on capturing work quickly and keeping today’s commitments visible.',
  },
  { type: 'heading', level: 3, text: 'In scope' },
  {
    type: 'taskList',
    items: [
      { text: 'Quick capture for tasks, ideas and reminders', checked: false },
      { text: 'My Day list with complete and reschedule actions', checked: false },
      { text: 'Simple task detail with comments', checked: false },
      { text: 'Honest offline and sync status indicator', checked: false },
    ],
  },
  { type: 'heading', level: 3, text: 'Out of scope for v1' },
  {
    type: 'bulletList',
    items: ['Whiteboard editing', 'Analytics dashboards', 'Automated conflict merging'],
  },
  { type: 'heading', level: 3, text: 'Open questions' },
  {
    type: 'table',
    rows: [
      ['Question', 'Owner', 'Needed by'],
      ['What is the smallest useful offline payload?', 'Ryan', 'Kickoff'],
      ['How should mentions appear in push notifications?', 'Emma', 'Design review'],
    ],
  },
)

const LIT_REVIEW_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Literature review — first synthesis' },
  {
    type: 'paragraph',
    text: 'The literature points to three connected themes: visibility of work, the cost of switching between tools, and the social accountability created by shared artefacts.',
  },
  { type: 'heading', level: 3, text: 'Theme 1 — Visibility of work' },
  {
    type: 'paragraph',
    text: 'When progress is visible in a shared space, students spend less time asking for status updates and more time acting on the work itself. Visual artefacts such as boards and diagrams are especially useful when language barriers or different working styles exist in a group.',
  },
  { type: 'heading', level: 3, text: 'Theme 2 — Tool fragmentation' },
  {
    type: 'paragraph',
    text: 'Several studies describe the hidden cost of moving between chat, documents, task lists and whiteboards. Context is lost at each boundary, and decisions become harder to find later.',
  },
  { type: 'heading', level: 3, text: 'Theme 3 — Social accountability' },
  {
    type: 'blockquote',
    text: 'A shared board does more than store tasks: it makes commitments visible to the group and gives people a natural opening to offer help.',
  },
  { type: 'heading', level: 3, text: 'Evidence so far' },
  {
    type: 'table',
    rows: [
      ['Source', 'Method', 'Use in our argument'],
      ['Hernández et al. (2023)', 'Interviews with 18 student teams', 'Tool switching and lost context'],
      ['Owusu & Lim (2024)', 'Survey of 214 undergraduates', 'Visibility and follow-through'],
      ['Course reader, ch. 4', 'Conceptual framework', 'Shared artefacts and accountability'],
    ],
  },
  { type: 'heading', level: 3, text: 'Still to do' },
  {
    type: 'taskList',
    items: [
      { text: 'Read two recent reports', checked: false },
      { text: 'Add a counter-example where visibility increased pressure', checked: false },
      { text: 'Tighten the argument to 900 words', checked: false },
    ],
  },
)

const ER_NOTES_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Campus events database' },
  {
    type: 'paragraph',
    text: 'Starting point: a single spreadsheet tracking events, organisers, rooms and student registrations. The goal is a normalised schema with clear constraints and five useful queries.',
  },
  { type: 'heading', level: 3, text: 'Entities' },
  {
    type: 'bulletList',
    items: [
      'Student (student_id, name, email, department)',
      'Event (event_id, title, starts_at, room_id, organiser_id)',
      'Registration (student_id, event_id, registered_at, attended)',
      'Room (room_id, building, capacity)',
    ],
  },
  { type: 'heading', level: 3, text: 'Normalisation notes' },
  {
    type: 'orderedList',
    items: ['Remove repeating attendee columns from Event.', 'Separate room details from event details to avoid update anomalies.', 'Use a composite key for Registration.'],
  },
  { type: 'heading', level: 3, text: 'Queries to practise' },
  {
    type: 'codeBlock',
    language: 'sql',
    text: "-- Events that are over 80% full\nSELECT e.title, COUNT(r.student_id) AS registered, rm.capacity\nFROM event e\nJOIN room rm ON rm.room_id = e.room_id\nLEFT JOIN registration r ON r.event_id = e.event_id\nGROUP BY e.event_id, e.title, rm.capacity\nHAVING COUNT(r.student_id) >= rm.capacity * 0.8;",
  },
)

const INTERVIEW_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'Interview preparation' },
  {
    type: 'paragraph',
    text: 'The goal is not to recite features. It is to explain a few real decisions clearly and show how I think about trade-offs, failure modes and the people using the product.',
  },
  { type: 'heading', level: 3, text: 'WorkNest: the 90-second story' },
  {
    type: 'blockquote',
    text: 'WorkNest is a frontend-only collaborative workspace. I wanted to practise real product engineering: one shared data model, offline persistence, genuine cross-tab sync and honest boundaries around what a static app can do.',
  },
  { type: 'heading', level: 3, text: 'Decisions to be ready to explain' },
  {
    type: 'orderedList',
    items: [
      'Why the Kanban board, dashboard, My Day and calendar all read from one normalized task collection.',
      'Why Zustand holds application state while IndexedDB holds persistence and the collaboration provider handles transport.',
      'What “local sync” actually means: same-origin tabs exchange snapshots and presence over BroadcastChannel; nothing is sent to a server.',
      'Why snapshot sync is acceptable for a single-user demo and where a CRDT or operation log would be needed for concurrent remote editing.',
    ],
  },
  { type: 'heading', level: 3, text: 'Questions I want to ask' },
  {
    type: 'bulletList',
    items: [
      'How does the team decide what not to build?',
      'What does a thoughtful code review look like here?',
      'Where is the biggest source of frontend friction today?',
    ],
  },
  {
    type: 'paragraph',
    text: 'Before each interview: re-read one piece of my own code, run the test suite, and pick two failure cases I can describe from memory.',
  },
)

const REACT_NOTES_CONTENT = buildDocument(
  { type: 'heading', level: 2, text: 'React patterns worth keeping' },
  {
    type: 'paragraph',
    text: 'Notes from rebuilding WorkNest. The aim is to separate domain rules from rendering and to keep every piece of state owned in one obvious place.',
  },
  { type: 'heading', level: 3, text: 'Derive, do not duplicate' },
  {
    type: 'paragraph',
    text: 'Project progress, dashboard totals, My Day ordering and calendar deadlines all come from the task array. Editing a task once updates every view because no view keeps its own copy.',
  },
  { type: 'heading', level: 3, text: 'A selector that stays honest' },
  {
    type: 'codeBlock',
    language: 'typescript',
    text: 'export function calculateProjectProgress(tasks: Task[]): number {\n  if (tasks.length === 0) return 0\n  const completed = tasks.filter((task) => task.status === \'done\').length\n  return Math.round((completed / tasks.length) * 100)\n}',
  },
  { type: 'heading', level: 3, text: 'Persistence boundary' },
  {
    type: 'taskList',
    items: [
      { text: 'Components never call IndexedDB directly', checked: true },
      { text: 'Every loaded snapshot is validated before it reaches the store', checked: true },
      { text: 'Broken data is backed up before demo data is restored', checked: true },
    ],
  },
  { type: 'heading', level: 3, text: 'Question to revisit' },
  {
    type: 'paragraph',
    text: 'At what point does snapshot broadcast stop being enough? When two tabs edit different fields at the same moment, last-write-wins can drop a change. For remote collaboration, use a CRDT or an operation log with causal ordering.',
  },
)

const DOCUMENTS: Document[] = [
  createDocument({
    id: 'doc-web-brief',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    title: 'Website Redesign Brief',
    content: WEB_BRIEF_CONTENT,
    folder: 'Project briefs',
    isFavorite: true,
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdHoursAgo: 280,
    updatedHoursAgo: 3,
    comments: [
      {
        authorId: SEED_USER_IDS.emma,
        body: '@Alex Morgan the “five seconds” test is useful. Could we add a line about what visitors should do first?',
        hoursAgo: 22,
      },
      {
        authorId: SEED_USER_IDS.alex,
        body: 'Added it under the story section. The first action is “Open the sample workspace” — it lets people feel the product before reading more.',
        hoursAgo: 18,
        replyTo: 0,
      },
    ],
  }),
  createDocument({
    id: 'doc-design-system',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    title: 'Design System Notes',
    content: DESIGN_SYSTEM_CONTENT,
    folder: 'Design',
    createdBy: SEED_USER_IDS.sarah,
    updatedBy: SEED_USER_IDS.sarah,
    createdHoursAgo: 190,
    updatedHoursAgo: 1,
    comments: [
      {
        authorId: SEED_USER_IDS.daniel,
        body: 'The token names map cleanly to Tailwind theme variables. I will keep component spacing on the same 4px rhythm.',
        hoursAgo: 12,
      },
    ],
  }),
  createDocument({
    id: 'doc-analytics-api',
    workspaceId: 'ws-dev',
    projectId: 'p-saas',
    title: 'Analytics API Notes',
    content: ANALYTICS_API_CONTENT,
    folder: 'Engineering',
    createdBy: SEED_USER_IDS.ryan,
    updatedBy: SEED_USER_IDS.ryan,
    createdHoursAgo: 130,
    updatedHoursAgo: 5,
  }),
  createDocument({
    id: 'doc-mobile-scope',
    workspaceId: 'ws-dev',
    projectId: 'p-mobile',
    title: 'Mobile Scope',
    content: MOBILE_SCOPE_CONTENT,
    folder: 'Product',
    createdBy: SEED_USER_IDS.emma,
    updatedBy: SEED_USER_IDS.emma,
    createdHoursAgo: 70,
    updatedHoursAgo: 20,
  }),
  createDocument({
    id: 'doc-lit-review',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    title: 'Literature Review',
    content: LIT_REVIEW_CONTENT,
    folder: 'Research',
    isFavorite: true,
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdHoursAgo: 160,
    updatedHoursAgo: 4,
    comments: [
      {
        authorId: SEED_USER_IDS.sarah,
        body: 'The counter-example is important — visibility can also feel like surveillance if it is used to police people rather than help them.',
        hoursAgo: 15,
      },
    ],
  }),
  createDocument({
    id: 'doc-er-notes',
    workspaceId: 'ws-uni',
    projectId: 'p-db',
    title: 'ER Diagram Notes',
    content: ER_NOTES_CONTENT,
    folder: 'Coursework',
    createdBy: SEED_USER_IDS.daniel,
    updatedBy: SEED_USER_IDS.daniel,
    createdHoursAgo: 90,
    updatedHoursAgo: 27,
  }),
  createDocument({
    id: 'doc-interview',
    workspaceId: 'ws-personal',
    projectId: 'p-career',
    title: 'Interview Preparation',
    content: INTERVIEW_CONTENT,
    folder: 'Career',
    isFavorite: true,
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdHoursAgo: 100,
    updatedHoursAgo: 24,
  }),
  createDocument({
    id: 'doc-react-notes',
    workspaceId: 'ws-personal',
    projectId: 'p-learning',
    title: 'React Patterns Notes',
    content: REACT_NOTES_CONTENT,
    folder: 'Learning',
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdHoursAgo: 150,
    updatedHoursAgo: 32,
  }),
]

function templateElements(templateId: string): BoardElement[] {
  const template = WHITEBOARD_TEMPLATES.find((item) => item.id === templateId)
  if (!template) return []
  return template.build()
}

const WHITEBOARDS: Whiteboard[] = [
  {
    id: 'wb-homepage',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    title: 'Homepage Brainstorm',
    description: 'Early prompts and messy ideas for the homepage story. Quantity first, tidy later.',
    templateId: 'wb-brainstorm',
    elements: templateElements('wb-brainstorm'),
    createdBy: SEED_USER_IDS.sarah,
    updatedBy: SEED_USER_IDS.sarah,
    createdAt: hoursAgo(46),
    updatedAt: hoursAgo(2),
  },
  {
    id: 'wb-dashboard-flow',
    workspaceId: 'ws-dev',
    projectId: 'p-saas',
    title: 'Dashboard Data Flow',
    description: 'How workspace data moves from local storage and tabs towards a future sync service.',
    templateId: 'wb-architecture',
    elements: templateElements('wb-architecture'),
    createdBy: SEED_USER_IDS.daniel,
    updatedBy: SEED_USER_IDS.daniel,
    createdAt: hoursAgo(62),
    updatedAt: hoursAgo(6),
  },
  {
    id: 'wb-research-plan',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    title: 'Research Planning Board',
    description: 'Subjects, evidence and study sessions for the group research project.',
    templateId: 'wb-study-planning',
    elements: templateElements('wb-study-planning'),
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(80),
    updatedAt: hoursAgo(25),
  },
  {
    id: 'wb-weekly',
    workspaceId: 'ws-personal',
    projectId: 'p-career',
    title: 'Weekly Planning',
    description: 'A light plan for the week: one focus and one small win each day.',
    templateId: 'wb-weekly-planning',
    elements: templateElements('wb-weekly-planning'),
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(50),
    updatedAt: hoursAgo(8),
  },
]

function templateMindMap(templateId: string) {
  const template = MINDMAP_TEMPLATES.find((item) => item.id === templateId)
  if (!template) throw new Error(`Missing mind map template: ${templateId}`)
  return template.build()
}

const SITE_MINDMAP = templateMindMap('mm-website')
const LEARNING_MINDMAP = templateMindMap('mm-learning')
const RESEARCH_MINDMAP = templateMindMap('mm-problem-solving')

const MINDMAPS: MindMap[] = [
  {
    id: 'mm-site',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    title: 'Website Architecture',
    description: 'Routes, page sections, content model and performance budget for the new site.',
    rootId: SITE_MINDMAP.rootId,
    nodes: SITE_MINDMAP.nodes,
    templateId: 'mm-website',
    createdBy: SEED_USER_IDS.daniel,
    updatedBy: SEED_USER_IDS.daniel,
    createdAt: hoursAgo(70),
    updatedAt: hoursAgo(23),
  },
  {
    id: 'mm-research-plan',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    title: 'Research Plan',
    description: 'A calm problem-solving sequence for the group research project.',
    rootId: RESEARCH_MINDMAP.rootId,
    nodes: RESEARCH_MINDMAP.nodes,
    templateId: 'mm-problem-solving',
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(72),
    updatedAt: hoursAgo(28),
  },
  {
    id: 'mm-learning',
    workspaceId: 'ws-personal',
    projectId: 'p-learning',
    title: 'Frontend Learning Roadmap',
    description: 'A practical path from browser fundamentals to a portfolio-ready frontend skill set.',
    rootId: LEARNING_MINDMAP.rootId,
    nodes: LEARNING_MINDMAP.nodes,
    templateId: 'mm-learning',
    createdBy: SEED_USER_IDS.alex,
    updatedBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(120),
    updatedAt: hoursAgo(30),
  },
]

const EVENTS: CalendarEvent[] = [
  {
    id: 'ev-design-critique',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    title: 'Homepage design critique',
    description: 'Review the desktop and mobile hero before engineering handoff.',
    type: 'meeting',
    start: at(1, 11),
    end: at(1, 11, 45),
    location: 'Studio A · Video call',
    createdBy: SEED_USER_IDS.sarah,
    createdAt: hoursAgo(40),
    updatedAt: hoursAgo(40),
  },
  {
    id: 'ev-sprint-demo',
    workspaceId: 'ws-dev',
    projectId: 'p-saas',
    title: 'SaaS dashboard demo',
    description: 'Show the workspace selector and chart card states to the team.',
    type: 'meeting',
    start: at(3, 15),
    end: at(3, 15, 45),
    location: 'Team room',
    createdBy: SEED_USER_IDS.emma,
    createdAt: hoursAgo(38),
    updatedAt: hoursAgo(38),
  },
  {
    id: 'ev-mobile-kickoff',
    workspaceId: 'ws-dev',
    projectId: 'p-mobile',
    title: 'Mobile discovery kickoff',
    description: 'Agree on the MVP scope and the riskiest assumptions.',
    type: 'meeting',
    start: at(5, 10),
    end: at(5, 11),
    location: 'Video call',
    createdBy: SEED_USER_IDS.emma,
    createdAt: hoursAgo(30),
    updatedAt: hoursAgo(30),
  },
  {
    id: 'ev-supervisor',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    title: 'Supervisor check-in',
    description: 'Share the literature review outline and ask about the methodology table.',
    type: 'meeting',
    start: at(2, 14),
    end: at(2, 14, 30),
    location: 'Faculty office 2.14',
    createdBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(28),
    updatedAt: hoursAgo(28),
  },
  {
    id: 'ev-db-lab',
    workspaceId: 'ws-uni',
    projectId: 'p-db',
    title: 'Database lab session',
    description: 'Bring the normalised schema and the first three queries.',
    type: 'event',
    start: at(4, 9),
    end: at(4, 10, 30),
    location: 'Computer lab B',
    createdBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(22),
    updatedAt: hoursAgo(22),
  },
  {
    id: 'ev-writing-block',
    workspaceId: 'ws-personal',
    projectId: 'p-career',
    title: 'Portfolio writing block',
    description: 'One hour on the architecture case study. No notifications, no browsing.',
    type: 'reminder',
    start: at(1, 9, 30),
    end: at(1, 10, 30),
    createdBy: SEED_USER_IDS.alex,
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(18),
  },
]

const ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.sarah,
    verb: 'updated the document',
    entityType: 'document',
    entityId: 'doc-design-system',
    entityTitle: 'Design System Notes',
    createdAt: minutesAgo(68),
  },
  {
    id: 'act-2',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.sarah,
    verb: 'added an idea to',
    entityType: 'whiteboard',
    entityId: 'wb-homepage',
    entityTitle: 'Homepage Brainstorm',
    createdAt: hoursAgo(2),
  },
  {
    id: 'act-3',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.alex,
    verb: 'updated the document',
    entityType: 'document',
    entityId: 'doc-web-brief',
    entityTitle: 'Website Redesign Brief',
    createdAt: hoursAgo(3),
  },
  {
    id: 'act-4',
    workspaceId: 'ws-dev',
    projectId: 'p-saas',
    actorId: SEED_USER_IDS.ryan,
    verb: 'updated the document',
    entityType: 'document',
    entityId: 'doc-analytics-api',
    entityTitle: 'Analytics API Notes',
    createdAt: hoursAgo(5),
  },
  {
    id: 'act-5',
    workspaceId: 'ws-personal',
    projectId: 'p-career',
    actorId: SEED_USER_IDS.alex,
    verb: 'commented on',
    entityType: 'document',
    entityId: 'doc-interview',
    entityTitle: 'Interview Preparation',
    createdAt: hoursAgo(7),
  },
  {
    id: 'act-6',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.daniel,
    verb: 'moved a task to In Progress',
    entityType: 'task',
    entityId: 't-web-4',
    entityTitle: 'Build responsive navigation shell',
    createdAt: hoursAgo(8),
  },
  {
    id: 'act-7',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    actorId: SEED_USER_IDS.emma,
    verb: 'added a comment to',
    entityType: 'task',
    entityId: 't-research-2',
    entityTitle: 'Annotate five credible sources',
    createdAt: hoursAgo(11),
  },
  {
    id: 'act-8',
    workspaceId: 'ws-dev',
    projectId: 'p-saas',
    actorId: SEED_USER_IDS.alex,
    verb: 'completed a task',
    entityType: 'task',
    entityId: 't-saas-9',
    entityTitle: 'Set up project brief and success metrics',
    createdAt: hoursAgo(24),
  },
  {
    id: 'act-9',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.sarah,
    verb: 'completed a task',
    entityType: 'task',
    entityId: 't-web-2',
    entityTitle: 'Define the new visual direction',
    createdAt: hoursAgo(47),
  },
  {
    id: 'act-10',
    workspaceId: 'ws-uni',
    projectId: 'p-research',
    actorId: SEED_USER_IDS.alex,
    verb: 'completed a task',
    entityType: 'task',
    entityId: 't-research-1',
    entityTitle: 'Choose research question and scope',
    createdAt: hoursAgo(50),
  },
  {
    id: 'act-11',
    workspaceId: 'ws-dev',
    projectId: 'p-web',
    actorId: SEED_USER_IDS.daniel,
    verb: 'created the mind map',
    entityType: 'mindmap',
    entityId: 'mm-site',
    entityTitle: 'Website Architecture',
    createdAt: hoursAgo(70),
  },
  {
    id: 'act-12',
    workspaceId: 'ws-dev',
    projectId: 'p-mobile',
    actorId: SEED_USER_IDS.emma,
    verb: 'updated the project',
    entityType: 'project',
    entityId: 'p-mobile',
    entityTitle: 'Mobile App',
    createdAt: hoursAgo(76),
  },
  {
    id: 'act-13',
    workspaceId: 'ws-personal',
    projectId: 'p-career',
    actorId: SEED_USER_IDS.alex,
    verb: 'completed a task',
    entityType: 'task',
    entityId: 't-career-1',
    entityTitle: 'Update GitHub profile and pinned repositories',
    createdAt: hoursAgo(73),
  },
]

const NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-alex-1',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-dev',
    type: 'mention',
    title: 'Emma mentioned you',
    message: '“Could you check whether the supporting line feels specific enough?” on Write homepage headline and product story.',
    link: '/app/projects/p-web/board?task=t-web-5',
    createdAt: hoursAgo(6),
    read: false,
  },
  {
    id: 'n-alex-2',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-dev',
    type: 'deadline',
    title: 'A task is due today',
    message: 'Write homepage headline and product story is due today at 5:00 PM.',
    link: '/app/projects/p-web/board?task=t-web-5',
    createdAt: hoursAgo(8),
    read: false,
    dedupeKey: `deadline:t-web-5:${format(localDate(0), 'yyyy-MM-dd')}`,
  },
  {
    id: 'n-alex-3',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-dev',
    type: 'document',
    title: 'Design System Notes was updated',
    message: 'Sarah refreshed the colour roles and type scale.',
    link: '/app/documents/doc-design-system',
    createdAt: minutesAgo(68),
    read: false,
  },
  {
    id: 'n-alex-4',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-dev',
    type: 'comment',
    title: 'Daniel commented on a task',
    message: '“Desktop and mobile navigation are in. I am checking focus order next…”',
    link: '/app/projects/p-web/board?task=t-web-4',
    createdAt: hoursAgo(7),
    read: true,
  },
  {
    id: 'n-alex-5',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-dev',
    type: 'completion',
    title: 'Sarah completed a task',
    message: 'Define the new visual direction moved to Completed.',
    link: '/app/projects/p-web/board?task=t-web-2',
    createdAt: hoursAgo(47),
    read: true,
  },
  {
    id: 'n-alex-6',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-uni',
    type: 'deadline',
    title: 'A task is overdue',
    message: 'Annotate five credible sources was due yesterday.',
    link: '/app/projects/p-research/board?task=t-research-2',
    createdAt: hoursAgo(14),
    read: false,
    dedupeKey: `overdue:t-research-2:${format(localDate(-1), 'yyyy-MM-dd')}`,
  },
  {
    id: 'n-sarah-1',
    userId: SEED_USER_IDS.sarah,
    workspaceId: 'ws-dev',
    type: 'mention',
    title: 'Alex mentioned you',
    message: '“Let us keep the sidebar dark so the app still has a clear anchor.” on Define the new visual direction.',
    link: '/app/projects/p-web/board?task=t-web-2',
    createdAt: hoursAgo(49),
    read: false,
  },
  {
    id: 'n-sarah-2',
    userId: SEED_USER_IDS.sarah,
    workspaceId: 'ws-dev',
    type: 'deadline',
    title: 'A task is due tomorrow',
    message: 'Design homepage hero and social proof is due tomorrow at 5:00 PM.',
    link: '/app/projects/p-web/board?task=t-web-3',
    createdAt: hoursAgo(10),
    read: false,
  },
  {
    id: 'n-sarah-3',
    userId: SEED_USER_IDS.sarah,
    workspaceId: 'ws-dev',
    type: 'comment',
    title: 'Emma left a comment',
    message: '“Can the proof point use real product outcomes…?” on Design homepage hero and social proof.',
    link: '/app/projects/p-web/board?task=t-web-3',
    createdAt: hoursAgo(21),
    read: true,
  },
  {
    id: 'n-daniel-1',
    userId: SEED_USER_IDS.daniel,
    workspaceId: 'ws-dev',
    type: 'mention',
    title: 'Emma mentioned you',
    message: '“Could you confirm what happens when a project has no completed tasks yet?” on Wire workspace selector to metrics.',
    link: '/app/projects/p-saas/board?task=t-saas-5',
    createdAt: hoursAgo(9),
    read: false,
  },
  {
    id: 'n-daniel-2',
    userId: SEED_USER_IDS.daniel,
    workspaceId: 'ws-dev',
    type: 'assignment',
    title: 'A task was assigned to you',
    message: 'Build reusable chart card components is on your list.',
    link: '/app/projects/p-saas/board?task=t-saas-3',
    createdAt: hoursAgo(14),
    read: false,
  },
  {
    id: 'n-daniel-3',
    userId: SEED_USER_IDS.daniel,
    workspaceId: 'ws-dev',
    type: 'deadline',
    title: 'A task is due today',
    message: 'Wire workspace selector to metrics is due today at 5:00 PM.',
    link: '/app/projects/p-saas/board?task=t-saas-5',
    createdAt: hoursAgo(8),
    read: true,
  },
  {
    id: 'n-emma-1',
    userId: SEED_USER_IDS.emma,
    workspaceId: 'ws-dev',
    type: 'document',
    title: 'Mobile Scope was updated',
    message: 'Emma refreshed the open questions table.',
    link: '/app/documents/doc-mobile-scope',
    createdAt: hoursAgo(20),
    read: false,
  },
  {
    id: 'n-emma-2',
    userId: SEED_USER_IDS.emma,
    workspaceId: 'ws-dev',
    type: 'assignment',
    title: 'A task was assigned to you',
    message: 'Define MVP scope and offline behaviour needs your attention.',
    link: '/app/projects/p-mobile/board?task=t-mobile-2',
    createdAt: hoursAgo(34),
    read: true,
  },
  {
    id: 'n-ryan-1',
    userId: SEED_USER_IDS.ryan,
    workspaceId: 'ws-dev',
    type: 'assignment',
    title: 'A task was assigned to you',
    message: 'Define API contract for weekly summaries is ready to pick up.',
    link: '/app/projects/p-saas/board?task=t-saas-6',
    createdAt: hoursAgo(16),
    read: false,
  },
]

function recentCompletionDays(count: number, userId: string, workspaceId: string, projectId: string, startDaysAgo: number): FocusSession[] {
  const sessions: FocusSession[] = []
  for (let index = 0; index < count; index += 1) {
    const daysAgo = Math.floor(index / 2)
    const durationMinutes = index % 3 === 0 ? 45 : 25
    const completed = dayAt(startDaysAgo + daysAgo, index % 2 === 0 ? 11 : 16, 20)
    const start = new Date(completed.getTime() - durationMinutes * 60 * 1000)
    sessions.push({
      id: `fs-${userId}-${workspaceId}-${projectId}-${index + 1}`,
      userId,
      workspaceId,
      projectId,
      taskId: null,
      mode: 'focus',
      durationMinutes,
      startedAt: start.toISOString(),
      completedAt: completed.toISOString(),
    })
  }
  return sessions
}

function addTodaySessions(sessions: FocusSession[], userId: string, workspaceId: string, projectId: string, count: number): void {
  for (let index = 0; index < count; index += 1) {
    const completed = new Date(Date.now() - (index + 1) * 95 * 60 * 1000)
    const start = new Date(completed.getTime() - 25 * 60 * 1000)
    // Avoid colliding with a seeded future timestamp if the test runs just after midnight.
    if (completed.getTime() > Date.now()) continue
    sessions.push({
      id: `fs-${userId}-today-${index + 1}`,
      userId,
      workspaceId,
      projectId,
      taskId: null,
      mode: 'focus',
      durationMinutes: 25,
      startedAt: start.toISOString(),
      completedAt: completed.toISOString(),
    })
  }
}

const FOCUS_SESSIONS: FocusSession[] = [
  ...recentCompletionDays(4, SEED_USER_IDS.alex, 'ws-dev', 'p-web', 1),
  ...recentCompletionDays(4, SEED_USER_IDS.alex, 'ws-personal', 'p-career', 5),
  ...recentCompletionDays(4, SEED_USER_IDS.sarah, 'ws-dev', 'p-web', 2),
  ...recentCompletionDays(3, SEED_USER_IDS.daniel, 'ws-dev', 'p-saas', 2),
  ...recentCompletionDays(2, SEED_USER_IDS.emma, 'ws-dev', 'p-mobile', 3),
  ...recentCompletionDays(2, SEED_USER_IDS.ryan, 'ws-dev', 'p-saas', 4),
]
addTodaySessions(FOCUS_SESSIONS, SEED_USER_IDS.alex, 'ws-dev', 'p-web', 2)
addTodaySessions(FOCUS_SESSIONS, SEED_USER_IDS.sarah, 'ws-dev', 'p-web', 1)
addTodaySessions(FOCUS_SESSIONS, SEED_USER_IDS.daniel, 'ws-dev', 'p-saas', 1)

function completionKeysForDays(days: number[], today = new Date()): string[] {
  return days.map((daysAgo) => format(subDays(today, daysAgo), 'yyyy-MM-dd'))
}

const HABITS: Habit[] = [
  {
    id: 'habit-read',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-personal',
    name: 'Read 20 pages',
    color: '#1b7a67',
    frequency: 'daily',
    createdAt: at(-24, 9),
    completions: completionKeysForDays([0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 15, 16, 18, 19, 21]),
  },
  {
    id: 'habit-stretch',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-personal',
    name: 'Morning stretch',
    color: '#3558c7',
    frequency: 'weekdays',
    createdAt: at(-20, 9),
    completions: completionKeysForDays([0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18]),
  },
  {
    id: 'habit-deep-work',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-personal',
    name: 'Deep work sessions',
    color: '#b07a18',
    frequency: 'weekly',
    goalPerWeek: 4,
    createdAt: at(-30, 9),
    completions: completionKeysForDays([0, 1, 2, 4, 7, 8, 10, 11, 14, 15, 17, 18, 21, 22, 24]),
  },
  {
    id: 'habit-water',
    userId: SEED_USER_IDS.alex,
    workspaceId: 'ws-personal',
    name: 'Drink 2L of water',
    color: '#2f7d9a',
    frequency: 'daily',
    createdAt: at(-10, 9),
    completions: completionKeysForDays([1, 2, 4, 5, 7]),
  },
  {
    id: 'habit-figma',
    userId: SEED_USER_IDS.sarah,
    workspaceId: 'ws-dev',
    name: 'Sketch before opening Figma',
    color: '#b64b6b',
    frequency: 'weekdays',
    createdAt: at(-16, 9),
    completions: completionKeysForDays([0, 1, 2, 3, 6, 7, 8, 9]),
  },
  {
    id: 'habit-inspiration',
    userId: SEED_USER_IDS.sarah,
    workspaceId: 'ws-dev',
    name: 'Collect one visual reference',
    color: '#7b4d8e',
    frequency: 'daily',
    createdAt: at(-14, 9),
    completions: completionKeysForDays([0, 1, 2, 4, 5, 6]),
  },
  {
    id: 'habit-code-review',
    userId: SEED_USER_IDS.daniel,
    workspaceId: 'ws-dev',
    name: 'Read one pull request deeply',
    color: '#1b7a67',
    frequency: 'weekdays',
    createdAt: at(-18, 9),
    completions: completionKeysForDays([0, 1, 2, 5, 6, 7, 8]),
  },
  {
    id: 'habit-notes',
    userId: SEED_USER_IDS.daniel,
    workspaceId: 'ws-dev',
    name: 'Write a daily learning note',
    color: '#3558c7',
    frequency: 'weekly',
    goalPerWeek: 3,
    createdAt: at(-18, 9),
    completions: completionKeysForDays([0, 2, 4, 6, 8, 9, 11]),
  },
  {
    id: 'habit-walk',
    userId: SEED_USER_IDS.emma,
    workspaceId: 'ws-dev',
    name: 'Afternoon walk',
    color: '#b07a18',
    frequency: 'daily',
    createdAt: at(-12, 9),
    completions: completionKeysForDays([0, 1, 3, 4]),
  },
  {
    id: 'habit-reading',
    userId: SEED_USER_IDS.ryan,
    workspaceId: 'ws-dev',
    name: 'Read a backend article',
    color: '#7b4d8e',
    frequency: 'weekdays',
    createdAt: at(-10, 9),
    completions: completionKeysForDays([1, 2, 3, 6, 7]),
  },
]

const CAPTURES: QuickCapture[] = [
  {
    id: 'cap-1',
    workspaceId: 'ws-dev',
    userId: SEED_USER_IDS.alex,
    type: 'idea',
    title: 'Friday progress digest',
    body: 'A short, optional weekly digest that shows what moved and what needs a decision — never a wall of notifications.',
    createdAt: hoursAgo(5),
    status: 'inbox',
  },
  {
    id: 'cap-2',
    workspaceId: 'ws-dev',
    userId: SEED_USER_IDS.alex,
    type: 'note',
    title: 'Ask Daniel about chart empty states',
    body: 'Check whether the zero baseline still communicates “no data yet” clearly on the completion chart.',
    createdAt: hoursAgo(11),
    status: 'inbox',
  },
  {
    id: 'cap-3',
    workspaceId: 'ws-personal',
    userId: SEED_USER_IDS.alex,
    type: 'reminder',
    title: 'Renew library books',
    body: 'Two research books are due back on Friday.',
    dueDate: at(2, 18),
    createdAt: hoursAgo(20),
    status: 'inbox',
  },
]

export function createSeedData(): AppData {
  return {
    schemaVersion: 1,
    users: structuredClone(USERS),
    workspaces: structuredClone(WORKSPACES),
    projects: structuredClone(PROJECTS),
    tasks: structuredClone(TASKS),
    documents: structuredClone(DOCUMENTS),
    whiteboards: structuredClone(WHITEBOARDS),
    mindMaps: structuredClone(MINDMAPS),
    notifications: structuredClone(NOTIFICATIONS),
    activities: structuredClone(ACTIVITIES),
    events: structuredClone(EVENTS),
    habits: structuredClone(HABITS),
    focusSessions: structuredClone(FOCUS_SESSIONS),
    captures: structuredClone(CAPTURES),
  }
}

