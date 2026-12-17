import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  Clock3,
  FileText,
  Flame,
  FolderKanban,
  ListChecks,
  Plus,
  Sparkles,
  Sun,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { ProjectCard } from '@/features/projects/ProjectCard'
import { MyDayList } from '@/features/productivity/MyDayList'
import { useActiveWorkspace, useCurrentUser, useUserMap, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { getCompletionTrend, getMostProductiveDay, getStatusDistribution, type CompletionDatum } from '@/lib/domain/analytics'
import { CALENDAR_EVENT_META } from '@/lib/domain/constants'
import { getFocusStreak, getTodayFocusMinutes } from '@/lib/domain/focus'
import { parseQuickTask } from '@/lib/domain/naturalLanguage'
import { getMyDayTasks, getUpcomingDeadlines, getWorkspaceStats } from '@/lib/domain/tasks'
import { cn, formatRelativeTime, formatShortDate } from '@/lib/utils'

const STATUS_COLOR: Record<string, string> = {
  backlog: 'var(--wn-faint)',
  todo: 'var(--wn-info)',
  'in-progress': 'var(--wn-accent)',
  review: 'var(--wn-warning)',
  done: 'var(--wn-success)',
}

function ChartTooltipContent({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value?: number | string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-[10px] border border-line bg-raised px-3 py-2 text-xs shadow-float">
      <p className="font-bold text-ink">{label}</p>
      <p className="mt-0.5 text-faint">{payload[0]?.value ?? 0} task{payload[0]?.value === 1 ? '' : 's'} completed</p>
    </div>
  )
}

export default function DashboardPage() {
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const users = useUserMap()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const data = useWorkNestStore((state) => state.data)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const createTask = useWorkNestStore((state) => state.createTask)
  const createProject = useWorkNestStore((state) => state.createProject)
  const openQuickCapture = useUiStore((state) => state.openQuickCapture)

  const [quickTask, setQuickTask] = useState('')
  const [quickError, setQuickError] = useState<string | null>(null)

  const workspaceTasks = useMemo(
    () => (activeWorkspace ? data.tasks.filter((task) => task.workspaceId === activeWorkspace.id) : []),
    [data.tasks, activeWorkspace],
  )
  const workspaceDocuments = useMemo(
    () =>
      data.documents
        .filter((document) => document.workspaceId === activeWorkspace?.id)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [data.documents, activeWorkspace?.id],
  )
  const workspaceActivities = useMemo(
    () =>
      data.activities
        .filter((activity) => activity.workspaceId === activeWorkspace?.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [data.activities, activeWorkspace?.id],
  )
  const projectIds = useMemo(() => new Set(projects.map((project) => project.id)), [projects])
  const activeProjectsCount = projects.filter((project) => project.status === 'active' || project.status === 'at-risk').length
  const stats = useMemo(() => getWorkspaceStats(workspaceTasks, activeProjectsCount), [workspaceTasks, activeProjectsCount])
  const myDayTasks = useMemo(
    () => (currentUserId ? getMyDayTasks(workspaceTasks, currentUserId) : []),
    [workspaceTasks, currentUserId],
  )
  const trend = useMemo(() => getCompletionTrend(workspaceTasks, 7), [workspaceTasks])
  const statusDistribution = useMemo(() => getStatusDistribution(workspaceTasks), [workspaceTasks])
  const bestDay = useMemo(() => getMostProductiveDay(trend), [trend])
  const completedThisWeek = trend.reduce((total, day) => total + day.completed, 0)

  const upcoming = useMemo(() => {
    const deadlines = getUpcomingDeadlines(workspaceTasks, projects, projectIds, 14, true).map((deadline) => ({
      id: deadline.id,
      title: deadline.title,
      date: deadline.date,
      kind: deadline.kind,
      projectName: deadline.projectName,
      link: deadline.link,
      tone: deadline.kind === 'project' ? 'project' : 'task',
      eventType: null as string | null,
    }))
    const now = Date.now() - 12 * 60 * 60 * 1000
    const horizon = Date.now() + 14 * 24 * 60 * 60 * 1000
    const events = data.events
      .filter((event) => {
        if (event.workspaceId !== activeWorkspace?.id) return false
        const time = new Date(event.start).getTime()
        return time >= now && time <= horizon
      })
      .map((event) => ({
        id: `event-${event.id}`,
        title: event.title,
        date: event.start,
        kind: 'event' as const,
        projectName: data.projects.find((project) => project.id === event.projectId)?.name ?? activeWorkspace?.name ?? '',
        link: '/app/calendar',
        tone: 'event',
        eventType: event.type as string | null,
      }))
    return [...deadlines, ...events]
      .filter((item, index, all) => all.findIndex((other) => other.title === item.title && other.date === item.date) === index)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 5)
  }, [workspaceTasks, projects, projectIds, data.events, data.projects, activeWorkspace])

  const focusMinutesToday = currentUserId && activeWorkspace ? getTodayFocusMinutes(data.focusSessions, currentUserId) : 0
  const focusStreak = currentUserId ? getFocusStreak(data.focusSessions, currentUserId) : 0

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  const firstName = currentUser?.name.split(' ')[0] ?? 'there'
  const productivityMessage =
    stats.overdueTasks > 0
      ? `${stats.overdueTasks} overdue task${stats.overdueTasks === 1 ? ' needs' : 's need'} a nudge. Start there, then build momentum.`
      : myDayTasks.length > 0
        ? `${myDayTasks.length} task${myDayTasks.length === 1 ? ' is' : 's are'} on your My Day list. One focused block can change the shape of today.`
        : 'Your day has room. Pick one meaningful task and give it your full attention.'

  const handleQuickTask = (event: FormEvent) => {
    event.preventDefault()
    if (!activeWorkspace || !currentUserId) return
    if (!quickTask.trim()) {
      setQuickError('Describe the task in a few words.')
      return
    }
    const parsed = parseQuickTask(quickTask)
    let projectId = projects.find((project) => project.status !== 'completed')?.id
    if (!projectId) {
      projectId =
        createProject({
          name: 'Inbox',
          description: 'Captured work waiting to be organised.',
          color: '#5a6675',
          priority: 'medium',
          status: 'planning',
        }) ?? undefined
    }
    if (!projectId) {
      setQuickError('Could not create a project for this task.')
      return
    }
    const id = createTask({
      projectId,
      title: parsed.title,
      priority: parsed.priority,
      dueDate: parsed.dueDate,
      assigneeIds: [currentUserId],
      isInMyDay: true,
      labels: ['my-day'],
    })
    if (!id) {
      setQuickError('The task could not be saved. Please try again.')
      return
    }
    setQuickTask('')
    setQuickError(null)
    toast.success('Added to My Day', {
      description: `${parsed.title}${parsed.dueDate ? ` · due ${formatShortDate(parsed.dueDate)}` : ''} · ${parsed.priority} priority`,
    })
  }

  if (!activeWorkspace || !currentUser) return null

  const topProjects = projects.slice(0, 3)

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="relative overflow-hidden rounded-[22px] border border-sidebar-line bg-sidebar p-6 text-sidebar-ink shadow-card sm:p-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.55) 1px, transparent 0)', backgroundSize: '24px 24px' }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute -right-16 -top-24 size-[300px] rounded-full bg-[#1b7a67] opacity-40 blur-[90px]" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-[660px]">
            <div className="flex flex-wrap items-center gap-2 text-[0.72rem] font-semibold text-sidebar-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-line bg-sidebar-raised/70 px-2.5 py-1">
                <CalendarDays className="size-3" aria-hidden="true" />
                {todayLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleDot className="size-3 text-[#8ee0c8]" aria-hidden="true" />
                {activeWorkspace.name}
              </span>
            </div>
            <h1 className="mt-4 font-display text-[2.1rem] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[2.55rem]">
              {greeting}, {firstName}.
            </h1>
            <p className="mt-2.5 max-w-[56ch] text-pretty text-sm leading-relaxed text-sidebar-muted">{productivityMessage}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild className="border-0 bg-[#f3c878] text-[#14211d] hover:bg-[#f7d99f]">
                <Link to="/app/my-day">
                  Open My Day
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                variant="secondary"
                className="border-[rgba(255,255,255,0.14)] bg-[rgba(255,255,255,0.07)] text-sidebar-ink hover:bg-[rgba(255,255,255,0.13)]"
                onClick={() => openQuickCapture('task')}
              >
                <Plus className="size-4" aria-hidden="true" />
                Quick capture
              </Button>
              <Button
                asChild
                variant="ghost"
                className="text-sidebar-muted hover:bg-[rgba(255,255,255,0.08)] hover:text-sidebar-ink"
              >
                <Link to="/app/focus">
                  <Timer className="size-4" aria-hidden="true" />
                  Focus
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:w-[360px]">
            <div className="rounded-[14px] border border-sidebar-line bg-sidebar-raised/65 px-3.5 py-3 backdrop-blur-sm">
              <span className="flex items-center gap-1.5 text-[0.66rem] font-semibold text-sidebar-muted">
                <Timer className="size-3.5 text-[#8ee0c8]" aria-hidden="true" />
                Focused today
              </span>
              <p className="mt-1.5 text-xl font-extrabold tracking-[-0.03em] tabular">{focusMinutesToday}<span className="ml-1 text-[0.68rem] font-semibold text-sidebar-muted">min</span></p>
            </div>
            <div className="rounded-[14px] border border-sidebar-line bg-sidebar-raised/65 px-3.5 py-3 backdrop-blur-sm">
              <span className="flex items-center gap-1.5 text-[0.66rem] font-semibold text-sidebar-muted">
                <Flame className="size-3.5 text-[#f3c878]" aria-hidden="true" />
                Focus streak
              </span>
              <p className="mt-1.5 text-xl font-extrabold tracking-[-0.03em] tabular">{focusStreak}<span className="ml-1 text-[0.68rem] font-semibold text-sidebar-muted">day{focusStreak === 1 ? '' : 's'}</span></p>
            </div>
            <div className="col-span-2 rounded-[14px] border border-sidebar-line bg-sidebar-raised/65 px-3.5 py-3 backdrop-blur-sm sm:col-span-1">
              <span className="flex items-center gap-1.5 text-[0.66rem] font-semibold text-sidebar-muted">
                <Sparkles className="size-3.5 text-[#8ee0c8]" aria-hidden="true" />
                Today’s pulse
              </span>
              <p className="mt-1.5 text-xl font-extrabold tracking-[-0.03em] tabular">{stats.completionRate}<span className="ml-0.5 text-sm">%</span></p>
            </div>
          </div>
        </div>
      </section>

      <section className="surface-card overflow-hidden" aria-label="Daily overview">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[0.95rem] font-bold tracking-[-0.015em] text-ink">Daily overview</h2>
            <p className="mt-0.5 text-xs text-faint">Calculated live from {workspaceTasks.length} tasks across {projects.length} projects in {activeWorkspace.name}.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-muted sm:block">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${stats.completionRate}%` }} />
            </div>
            <span className="text-xs font-bold text-ink-soft tabular">{stats.completionRate}% complete</span>
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
          {[
            { label: 'Total tasks', value: stats.totalTasks, icon: ListChecks, tone: 'text-ink-soft', hint: 'Across this workspace' },
            { label: 'Completed', value: stats.completedTasks, icon: CheckCircle2, tone: 'text-success', hint: 'Done tasks' },
            { label: 'Pending', value: stats.pendingTasks, icon: Clock3, tone: 'text-info', hint: 'Still in motion' },
            { label: 'Overdue', value: stats.overdueTasks, icon: AlertCircle, tone: stats.overdueTasks > 0 ? 'text-danger' : 'text-faint', hint: 'Past due date' },
            { label: 'Due in 7 days', value: stats.upcomingTasks, icon: CalendarClock, tone: 'text-warning', hint: 'Next seven days' },
            { label: 'Active projects', value: stats.activeProjects, icon: FolderKanban, tone: 'text-accent-ink', hint: `${projects.length} total projects` },
          ].map((metric) => {
            const Icon = metric.icon
            return (
              <div key={metric.label} className="px-4 py-4 sm:px-5">
                <dt className="flex items-center gap-2 text-[0.72rem] font-semibold text-faint">
                  <Icon className={cn('size-4', metric.tone)} aria-hidden="true" />
                  {metric.label}
                </dt>
                <dd className="mt-2 flex items-baseline gap-2">
                  <span className={cn('text-[1.55rem] font-extrabold leading-none tracking-[-0.04em] tabular', metric.label === 'Overdue' && stats.overdueTasks > 0 ? 'text-danger' : 'text-ink')}>
                    {metric.value}
                  </span>
                  <span className="text-[0.66rem] text-faint">{metric.hint}</span>
                </dd>
              </div>
            )
          })}
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(330px,0.85fr)]">
        <div className="min-w-0 space-y-5">
          <section className="surface-card p-4 sm:p-5" aria-label="My Day">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[0.98rem] font-bold tracking-[-0.015em] text-ink">
                  <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-accent-soft text-accent-ink" aria-hidden="true">
                    <Sun className="size-4" />
                  </span>
                  My Day
                </h2>
                <p className="mt-0.5 text-xs text-faint">Your priorities for today. Complete, reorder or reschedule them without leaving the dashboard.</p>
              </div>
              <Button asChild variant="ghost" size="sm" className="self-start">
                <Link to="/app/my-day">
                  Open planner
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <form onSubmit={handleQuickTask} className="mt-4" noValidate>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="min-w-0 flex-1">
                  <label htmlFor="dashboard-quick-task" className="sr-only">
                    Add a task to My Day
                  </label>
                  <Input
                    id="dashboard-quick-task"
                    value={quickTask}
                    onChange={(event) => {
                      setQuickTask(event.target.value)
                      if (quickError) setQuickError(null)
                    }}
                    placeholder="Add a task — try “Review PR tomorrow high priority”"
                    aria-invalid={Boolean(quickError)}
                    aria-describedby={quickError ? 'dashboard-quick-task-error' : undefined}
                  />
                </div>
                <Button type="submit" variant="secondary" className="shrink-0">
                  <Plus className="size-4" aria-hidden="true" />
                  Add to My Day
                </Button>
              </div>
              {quickError ? (
                <span id="dashboard-quick-task-error" className="wn-field-error">
                  {quickError}
                </span>
              ) : (
                <p className="mt-1.5 text-[0.68rem] text-faint">Dates and priorities are parsed locally. New tasks land in your first project.</p>
              )}
            </form>

            <div className="mt-4">
              <MyDayList
                workspaceId={activeWorkspace.id}
                emptyAction={
                  <Button asChild variant="secondary" size="sm">
                    <Link to="/app/my-day">Pick tasks in the planner</Link>
                  </Button>
                }
              />
            </div>
          </section>

          <section aria-label="Project overview">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[0.98rem] font-bold tracking-[-0.015em] text-ink">Project pulse</h2>
                <p className="mt-0.5 text-xs text-faint">Progress is calculated from real task status, never typed in by hand.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/projects">
                  All projects
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {topProjects.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {topProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} tasks={workspaceTasks} users={users} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FolderKanban />}
                title="No projects yet"
                description="Create a project to give tasks, docs, boards and deadlines a home."
                action={
                  <Button asChild>
                    <Link to="/app/projects?new=1">Create a project</Link>
                  </Button>
                }
              />
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <section className="surface-card p-4 sm:p-5" aria-label="Upcoming schedule">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold tracking-[-0.015em] text-ink">Upcoming schedule</h2>
                <p className="mt-0.5 text-xs text-faint">Deadlines and events for the next two weeks.</p>
              </div>
              <Button asChild variant="ghost" size="icon-sm" aria-label="Open calendar">
                <Link to="/app/calendar">
                  <CalendarDays className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {upcoming.length > 0 ? (
              <ul className="mt-4 space-y-1.5">
                {upcoming.map((item) => {
                  const date = new Date(item.date)
                  const eventMeta = item.eventType ? CALENDAR_EVENT_META[item.eventType as keyof typeof CALENDAR_EVENT_META] : null
                  const overdue = item.kind !== 'event' && date.getTime() < Date.now() - 24 * 60 * 60 * 1000
                  return (
                    <li key={item.id}>
                      <Link
                        to={item.link}
                        className="group flex items-center gap-3 rounded-[11px] px-2 py-2 transition-colors hover:bg-muted/70"
                      >
                        <span className={cn('flex size-10 shrink-0 flex-col items-center justify-center rounded-[10px] border text-center', overdue ? 'border-[color-mix(in_srgb,var(--wn-danger)_25%,var(--wn-line))] bg-danger-soft' : 'border-line bg-surface')}>
                          <span className={cn('text-[0.56rem] font-bold uppercase tracking-[0.06em]', overdue ? 'text-danger' : 'text-faint')}>
                            {date.toLocaleString('en-US', { month: 'short' })}
                          </span>
                          <span className={cn('text-sm font-extrabold leading-none tabular', overdue ? 'text-danger' : 'text-ink')}>{date.getDate()}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.82rem] font-bold text-ink transition-colors group-hover:text-accent-ink">{item.title}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.68rem] text-faint">
                            <span className="truncate">{item.projectName}</span>
                            {item.kind === 'event' && eventMeta ? (
                              <Badge tone="outline" className="border-0 px-1.5 py-0.5 text-[0.6rem]">
                                {eventMeta.label}
                              </Badge>
                            ) : overdue ? (
                              <span className="font-semibold text-danger">Overdue</span>
                            ) : (
                              <span>{formatShortDate(item.date)}</span>
                            )}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-[11px] border border-dashed border-line-strong px-3.5 py-4 text-xs leading-relaxed text-faint">
                Nothing due in the next two weeks. Add an event on the calendar or give a task a deadline.
              </p>
            )}
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Productivity insights">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-[0.95rem] font-bold tracking-[-0.015em] text-ink">
                  <TrendingUp className="size-4 text-accent" aria-hidden="true" />
                  Productivity insights
                </h2>
                <p className="mt-0.5 text-xs text-faint">Task completions over the last seven days.</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold leading-none tracking-[-0.04em] text-ink tabular">{completedThisWeek}</p>
                <p className="mt-1 text-[0.65rem] font-semibold text-faint">completed</p>
              </div>
            </div>

            <div className="mt-3 h-[168px] w-full" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--wn-line)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--wn-faint)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--wn-faint)', fontSize: 11 }} />
                  <ChartTooltip cursor={{ fill: 'var(--wn-muted)' }} content={<ChartTooltipContent />} />
                  <Bar dataKey="completed" fill="var(--wn-accent)" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="sr-only">
              {trend.map((day) => `${day.label}: ${day.completed} completed`).join('; ')}.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[11px] bg-surface px-3 py-2.5">
                <p className="text-[0.66rem] font-semibold text-faint">Strongest day</p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {bestDay && bestDay.completed > 0 ? `${bestDay.label} · ${bestDay.completed} done` : 'No completions yet'}
                </p>
              </div>
              <div className="rounded-[11px] bg-surface px-3 py-2.5">
                <p className="text-[0.66rem] font-semibold text-faint">Weekly average</p>
                <p className="mt-0.5 text-sm font-bold text-ink tabular">
                  {(completedThisWeek / Math.max(1, trend.length)).toFixed(1)} tasks / day
                </p>
              </div>
            </div>

            {workspaceTasks.length > 0 ? (
              <div className="mt-4">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Task status: ${statusDistribution.map((item) => `${item.label} ${item.value}`).join(', ')}`}>
                  {statusDistribution.map((item) =>
                    item.value > 0 ? (
                      <span key={item.status} style={{ width: `${item.percent}%`, backgroundColor: STATUS_COLOR[item.status] }} />
                    ) : null,
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
                  {statusDistribution.map((item) => (
                    <span key={item.status} className="inline-flex items-center gap-1.5 text-[0.68rem] text-faint">
                      <span className="size-2 rounded-full" style={{ backgroundColor: STATUS_COLOR[item.status] }} aria-hidden="true" />
                      {item.label}
                      <strong className="font-bold text-ink-soft tabular">{item.value}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Activity timeline">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold tracking-[-0.015em] text-ink">Recent activity</h2>
                <p className="mt-0.5 text-xs text-faint">What changed across {activeWorkspace.name}.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/activity">View all</Link>
              </Button>
            </div>
            {workspaceActivities.length > 0 ? (
              <ol className="mt-4 space-y-3.5">
                {workspaceActivities.slice(0, 5).map((activity) => {
                  const actor = users.get(activity.actorId)
                  return (
                    <li key={activity.id} className="flex items-start gap-2.5">
                      <Avatar name={actor?.name ?? 'Someone'} color={actor?.color ?? '#6f7973'} initials={actor?.initials} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-pretty text-xs leading-relaxed text-faint">
                          <strong className="font-bold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {activity.verb}{' '}
                          <span className="font-semibold text-ink">{activity.entityTitle}</span>
                        </p>
                        <p className="mt-0.5 text-[0.66rem] text-faint">{formatRelativeTime(activity.createdAt)}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="mt-4 text-xs text-faint">Activity will appear as you work in this workspace.</p>
            )}
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Recent documents">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold tracking-[-0.015em] text-ink">Documents to update</h2>
                <p className="mt-0.5 text-xs text-faint">Recently edited notes and briefs in this workspace.</p>
              </div>
              <Button asChild variant="ghost" size="icon-sm" aria-label="Open all documents">
                <Link to="/app/documents">
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {workspaceDocuments.length > 0 ? (
              <ul className="mt-3 space-y-1">
                {workspaceDocuments.slice(0, 3).map((document) => {
                  const editor = users.get(document.updatedBy)
                  return (
                    <li key={document.id}>
                      <Link to={`/app/documents/${document.id}`} className="group flex items-center gap-3 rounded-[10px] px-2 py-2 transition-colors hover:bg-muted/70">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-muted text-faint">
                          <FileText className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-ink transition-colors group-hover:text-accent-ink">{document.title}</span>
                          <span className="mt-0.5 block truncate text-[0.68rem] text-faint">
                            {document.folder} · {editor?.name.split(' ')[0] ?? 'Someone'} updated {formatRelativeTime(document.updatedAt)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-faint">No documents yet. Create one from the Documents page or a project.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

// Re-export the chart datum type for consumers that import dashboard helpers in tests.
export type { CompletionDatum }
