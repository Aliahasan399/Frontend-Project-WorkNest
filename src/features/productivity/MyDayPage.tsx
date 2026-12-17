import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  CalendarCheck2,
  CheckCircle2,
  Inbox,
  Lightbulb,
  ListTodo,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Wand2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { QuickCapture } from '@/types/domain'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { PageHeader } from '@/components/layout/PageHeader'
import { MyDayList } from '@/features/productivity/MyDayList'
import { useActiveWorkspace, useCurrentUser, useUserMap, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { getTodayFocusMinutes } from '@/lib/domain/focus'
import { describeParsedTask, parseQuickTask } from '@/lib/domain/naturalLanguage'
import { getMyDaySuggestions, getMyDayTasks } from '@/lib/domain/tasks'
import { cn, dayKey, formatRelativeTime, formatShortDate, isTaskOverdue } from '@/lib/utils'

const CAPTURE_ICON: Record<QuickCapture['type'], typeof ListTodo> = {
  task: ListTodo,
  idea: Lightbulb,
  note: StickyNote,
  reminder: CalendarCheck2,
}

const CAPTURE_STYLE: Record<QuickCapture['type'], string> = {
  task: 'bg-accent-soft text-accent-ink',
  idea: 'bg-warning-soft text-warning',
  note: 'bg-info-soft text-info',
  reminder: 'bg-danger-soft text-danger',
}

export default function MyDayPage() {
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const users = useUserMap()
  const data = useWorkNestStore((state) => state.data)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const createTask = useWorkNestStore((state) => state.createTask)
  const createProject = useWorkNestStore((state) => state.createProject)
  const addTaskToMyDay = useWorkNestStore((state) => state.addTaskToMyDay)
  const convertCaptureToTask = useWorkNestStore((state) => state.convertCaptureToTask)
  const archiveCapture = useWorkNestStore((state) => state.archiveCapture)
  const deleteCapture = useWorkNestStore((state) => state.deleteCapture)
  const updateCapture = useWorkNestStore((state) => state.updateCapture)
  const openTask = useUiStore((state) => state.openTask)

  const [quickText, setQuickText] = useState('')
  const [quickError, setQuickError] = useState<string | null>(null)
  const [captureEdit, setCaptureEdit] = useState<{ id: string; title: string; body: string } | null>(null)

  const workspaceTasks = useMemo(
    () => (activeWorkspace ? data.tasks.filter((task) => task.workspaceId === activeWorkspace.id) : []),
    [data.tasks, activeWorkspace],
  )
  const myDayTasks = useMemo(
    () => (currentUserId ? getMyDayTasks(workspaceTasks, currentUserId) : []),
    [workspaceTasks, currentUserId],
  )
  const suggestions = useMemo(
    () => (currentUserId ? getMyDaySuggestions(workspaceTasks, currentUserId, 5) : []),
    [workspaceTasks, currentUserId],
  )
  const focusMinutes = currentUserId ? getTodayFocusMinutes(data.focusSessions, currentUserId) : 0
  const captures = useMemo(
    () =>
      data.captures
        .filter((capture) => capture.userId === currentUserId && capture.workspaceId === activeWorkspace?.id && capture.status === 'inbox')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [data.captures, currentUserId, activeWorkspace?.id],
  )
  const todayKey = dayKey(new Date())
  const completedToday = useMemo(
    () =>
      workspaceTasks
        .filter((task) => task.status === 'done' && task.completedAt && dayKey(task.completedAt) === todayKey)
        .sort((a, b) => new Date(b.completedAt ?? 0).getTime() - new Date(a.completedAt ?? 0).getTime()),
    [workspaceTasks, todayKey],
  )
  const todayEvents = useMemo(
    () =>
      data.events
        .filter((event) => event.workspaceId === activeWorkspace?.id && dayKey(event.start) === todayKey)
        .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()),
    [data.events, activeWorkspace?.id, todayKey],
  )
  const todayDeadlines = useMemo(
    () =>
      workspaceTasks
        .filter((task) => task.status !== 'done' && task.dueDate && (dayKey(task.dueDate) === todayKey || isTaskOverdue(task)))
        .sort((a, b) => new Date(a.dueDate ?? 0).getTime() - new Date(b.dueDate ?? 0).getTime())
        .slice(0, 4),
    [workspaceTasks, todayKey],
  )

  const parsed = useMemo(() => parseQuickTask(quickText), [quickText])
  const overdueOnMyDay = myDayTasks.filter((task) => isTaskOverdue(task)).length

  const handleQuickAdd = (event: FormEvent) => {
    event.preventDefault()
    if (!activeWorkspace || !currentUserId) return
    if (!quickText.trim()) {
      setQuickError('Write a task first — a few words is enough.')
      return
    }
    let targetProjectId = projects.find((project) => project.status !== 'completed')?.id
    if (!targetProjectId) {
      targetProjectId =
        createProject({ name: 'Inbox', description: 'Captured work waiting to be organised.', color: '#5a6675', priority: 'medium', status: 'planning' }) ?? undefined
    }
    if (!targetProjectId) {
      setQuickError('Could not create a project for this task.')
      return
    }
    const id = createTask({
      projectId: targetProjectId,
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
    toast.success('Added to My Day', { description: describeParsedTask(parsed) })
    setQuickText('')
    setQuickError(null)
  }

  const handleConvertCapture = (capture: QuickCapture) => {
    const taskId = convertCaptureToTask(capture.id)
    if (!taskId) {
      toast.error('Could not convert this capture into a task.')
      return
    }
    toast.success('Converted to a task', {
      description: capture.title,
      action: { label: 'Open task', onClick: () => openTask(taskId) },
    })
  }

  if (!activeWorkspace || !currentUser) return null

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="My Day"
        description="A realistic plan for today: the tasks that matter, a quick way to capture more, and space to notice what already moved."
        meta={
          <>
            <Badge tone="accent">{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</Badge>
            <span>{activeWorkspace.name}</span>
          </>
        }
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/app/focus">Start a focus session</Link>
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
        <div className="min-w-0 space-y-5">
          <section className="surface-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-[0.98rem] font-bold text-ink">
                  <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-warning-soft text-warning">
                    <Sparkles className="size-4" aria-hidden="true" />
                  </span>
                  Capture a task for today
                </h2>
                <p className="mt-0.5 text-xs text-faint">Type naturally. Dates and priorities are parsed locally with clear rules, not an AI model.</p>
              </div>
              <span className="text-xs font-semibold text-faint tabular">{myDayTasks.length} on your list</span>
            </div>
            <form onSubmit={handleQuickAdd} noValidate className="mt-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="min-w-0 flex-1">
                  <label htmlFor="myday-quick-add" className="sr-only">
                    Add a task to My Day
                  </label>
                  <Input
                    id="myday-quick-add"
                    value={quickText}
                    onChange={(event) => {
                      setQuickText(event.target.value)
                      if (quickError) setQuickError(null)
                    }}
                    placeholder="e.g. Finish React assignment tomorrow high priority"
                    aria-invalid={Boolean(quickError)}
                    aria-describedby={quickError ? 'myday-quick-add-error' : 'myday-parse-preview'}
                    className="h-11 text-[0.92rem]"
                  />
                </div>
                <Button type="submit" className="h-11 shrink-0">
                  <Plus className="size-4" aria-hidden="true" />
                  Add to My Day
                </Button>
              </div>
              {quickError ? (
                <span id="myday-quick-add-error" className="wn-field-error">
                  {quickError}
                </span>
              ) : (
                <div id="myday-parse-preview" className="mt-2.5 flex flex-wrap items-start gap-x-3 gap-y-1.5 rounded-[11px] bg-surface px-3.5 py-2.5 text-[0.72rem] text-faint" aria-live="polite">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-accent-ink">
                    <Wand2 className="size-3.5" aria-hidden="true" />
                    Local parser
                  </span>
                  {quickText.trim() ? (
                    <>
                      <span>
                        Title: <strong className="font-semibold text-ink-soft">{parsed.title}</strong>
                      </span>
                      <span>
                        Priority: <strong className="font-semibold capitalize text-ink-soft">{parsed.priority}</strong>
                      </span>
                      <span>
                        Due: <strong className="font-semibold text-ink-soft">{parsed.dueDate ? formatShortDate(parsed.dueDate) : 'not set'}</strong>
                      </span>
                    </>
                  ) : (
                    <span>Try “Submit literature review Friday high priority” or “Review PR in 2 days”. Unrecognised words stay in the title.</span>
                  )}
                </div>
              )}
            </form>
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Today's priorities">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[0.98rem] font-bold text-ink">Today’s priorities</h2>
                <p className="mt-0.5 text-xs text-faint">Complete, prioritise, reschedule, reorder or remove tasks. Drag the handle or use Space + arrow keys.</p>
              </div>
              {overdueOnMyDay > 0 ? <Badge tone="danger">{overdueOnMyDay} overdue</Badge> : null}
            </div>
            <MyDayList
              workspaceId={activeWorkspace.id}
              emptyAction={
                <Button variant="secondary" size="sm" onClick={() => document.getElementById('myday-quick-add')?.focus()}>
                  Add your first task
                </Button>
              }
            />
          </section>

          {suggestions.length > 0 ? (
            <section className="surface-card p-4 sm:p-5" aria-label="Suggested tasks">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-[0.95rem] font-bold text-ink">Worth pulling into today</h2>
                  <p className="mt-0.5 text-xs text-faint">Assigned to you, due soon or high priority — not yet on My Day.</p>
                </div>
              </div>
              <ul className="mt-3.5 space-y-2">
                {suggestions.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 rounded-[12px] border border-line bg-raised px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => openTask(task.id)} className="block max-w-full truncate text-left text-[0.84rem] font-bold text-ink hover:text-accent-ink">
                        {task.title}
                      </button>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[0.68rem] text-faint">
                        <span>{projects.find((project) => project.id === task.projectId)?.name ?? 'Project'}</span>
                        <span>·</span>
                        <span className={isTaskOverdue(task) ? 'font-semibold text-danger' : ''}>{task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}</span>
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        if (addTaskToMyDay(task.id)) toast.success('Added to My Day')
                      }}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-5">
          <section className="surface-card p-4 sm:p-5" aria-label="Today at a glance">
            <h2 className="text-[0.95rem] font-bold text-ink">Today at a glance</h2>
            <dl className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="rounded-[11px] bg-surface px-3 py-2.5">
                <dt className="text-[0.64rem] font-semibold text-faint">On My Day</dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{myDayTasks.length}</dd>
              </div>
              <div className="rounded-[11px] bg-surface px-3 py-2.5">
                <dt className="text-[0.64rem] font-semibold text-faint">Completed</dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-success tabular">{completedToday.length}</dd>
              </div>
              <div className="rounded-[11px] bg-surface px-3 py-2.5">
                <dt className="text-[0.64rem] font-semibold text-faint">Focused</dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{focusMinutes}<span className="ml-0.5 text-[0.66rem] font-semibold text-faint">m</span></dd>
              </div>
            </dl>
            <div className="mt-4 space-y-2">
              <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-faint">Scheduled & due today</h3>
              {todayEvents.length === 0 && todayDeadlines.length === 0 ? (
                <p className="rounded-[10px] bg-surface px-3 py-2.5 text-xs text-faint">Nothing scheduled. Keep the space open or block time for a focus session.</p>
              ) : (
                <>
                  {todayEvents.map((event) => (
                    <div key={event.id} className="flex items-center gap-2.5 rounded-[10px] bg-surface px-3 py-2 text-xs">
                      <span className="font-bold text-info tabular">{new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(event.start))}</span>
                      <span className="truncate font-semibold text-ink-soft">{event.title}</span>
                    </div>
                  ))}
                  {todayDeadlines.map((task) => (
                    <button key={task.id} type="button" onClick={() => openTask(task.id)} className="flex w-full items-center gap-2.5 rounded-[10px] bg-surface px-3 py-2 text-left text-xs transition-colors hover:bg-muted">
                      <CalendarCheck2 className={cn('size-3.5 shrink-0', isTaskOverdue(task) ? 'text-danger' : 'text-warning')} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate font-semibold text-ink-soft">{task.title}</span>
                      <span className={cn('shrink-0 text-[0.66rem] font-semibold', isTaskOverdue(task) ? 'text-danger' : 'text-faint')}>
                        {isTaskOverdue(task) ? 'Overdue' : 'Due today'}
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Captured inbox">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
                  <Inbox className="size-4 text-accent" aria-hidden="true" />
                  Captured inbox
                </h2>
                <p className="mt-0.5 text-xs text-faint">Ideas, notes and reminders from Quick Capture.</p>
              </div>
              <Badge tone="neutral">{captures.length}</Badge>
            </div>
            {captures.length === 0 ? (
              <p className="mt-3.5 rounded-[11px] border border-dashed border-line-strong px-3.5 py-4 text-xs leading-relaxed text-faint">
                Your inbox is empty. Use Quick Capture anywhere to park an idea, note or reminder without breaking focus.
              </p>
            ) : (
              <ul className="mt-3.5 space-y-2.5">
                {captures.map((capture) => {
                  const Icon = CAPTURE_ICON[capture.type]
                  const editing = captureEdit?.id === capture.id
                  return (
                    <li key={capture.id} className="rounded-[12px] border border-line bg-raised p-3.5">
                      <div className="flex items-start gap-2.5">
                        <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]', CAPTURE_STYLE[capture.type])}>
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          {editing ? (
                            <div className="space-y-2">
                              <Input
                                value={captureEdit.title}
                                onChange={(event) => setCaptureEdit({ ...captureEdit, title: event.target.value })}
                                aria-label="Capture title"
                                className="h-8 text-xs"
                              />
                              <Textarea
                                value={captureEdit.body}
                                onChange={(event) => setCaptureEdit({ ...captureEdit, body: event.target.value })}
                                aria-label="Capture details"
                                className="min-h-[60px] text-xs"
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="xs"
                                  onClick={() => {
                                    if (!captureEdit.title.trim()) return
                                    updateCapture(capture.id, { title: captureEdit.title, body: captureEdit.body })
                                    setCaptureEdit(null)
                                    toast.success('Capture updated')
                                  }}
                                >
                                  Save
                                </Button>
                                <Button variant="ghost" size="xs" onClick={() => setCaptureEdit(null)}>
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[0.84rem] font-bold text-ink">{capture.title}</h3>
                                <Badge tone="outline">{capture.type}</Badge>
                              </div>
                              {capture.body ? <p className="mt-1 whitespace-pre-wrap text-pretty text-xs leading-relaxed text-faint">{capture.body}</p> : null}
                              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.66rem] text-faint">
                                <span>Captured {formatRelativeTime(capture.createdAt)}</span>
                                {capture.dueDate ? <span>· Due {formatShortDate(capture.dueDate)}</span> : null}
                              </p>
                              <div className="mt-2.5 flex flex-wrap gap-1">
                                <Button variant="secondary" size="xs" onClick={() => handleConvertCapture(capture)}>
                                  <ListTodo className="size-3.5" aria-hidden="true" />
                                  Turn into task
                                </Button>
                                <Button variant="ghost" size="xs" onClick={() => setCaptureEdit({ id: capture.id, title: capture.title, body: capture.body })}>
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    archiveCapture(capture.id)
                                    toast.success('Moved to archive')
                                  }}
                                >
                                  <Archive className="size-3.5" aria-hidden="true" />
                                  Archive
                                </Button>
                                <Button
                                  variant="danger-ghost"
                                  size="xs"
                                  onClick={() => {
                                    deleteCapture(capture.id)
                                    toast.success('Capture deleted')
                                  }}
                                  aria-label={`Delete capture ${capture.title}`}
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            {captures.some((capture) => capture.type === 'note') ? null : (
              <p className="mt-3 text-[0.68rem] leading-relaxed text-faint">
                Personal notes land here when you capture a Note. Use the Quick Capture button in the top bar.
              </p>
            )}
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Completed today">
            <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              Completed today
            </h2>
            {completedToday.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-faint">Nothing marked complete yet today. Finishing one small task is a good place to start.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {completedToday.slice(0, 6).map((task) => {
                  const completer = users.get(task.assigneeIds[0] ?? '')
                  return (
                    <li key={task.id} className="flex items-center gap-2.5 text-xs">
                      <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                      </span>
                      <button type="button" onClick={() => openTask(task.id)} className="min-w-0 flex-1 truncate text-left font-semibold text-ink-soft hover:text-ink">
                        {task.title}
                      </button>
                      {completer ? <Avatar name={completer.name} color={completer.color} initials={completer.initials} size="xs" /> : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
