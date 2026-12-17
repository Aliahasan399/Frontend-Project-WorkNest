import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import type { CalendarEvent, CalendarEventType } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox, Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { useActiveWorkspace, usePreferences, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { CALENDAR_EVENT_META } from '@/lib/domain/constants'
import {
  cn,
  formatWithPreference,
  parseLocalDateTime,
} from '@/lib/utils'

type CalendarView = 'month' | 'week' | 'day' | 'agenda'
type KindFilter = 'all' | 'deadlines' | 'events' | 'focus'

interface CalendarItem {
  id: string
  source: 'event' | 'task' | 'project' | 'focus'
  title: string
  start: Date
  end?: Date
  allDay: boolean
  type: CalendarEventType | 'focus'
  description?: string
  location?: string
  projectId: string | null
  link?: string
  taskId?: string
  eventId?: string
}

const VIEW_LABELS: Record<CalendarView, string> = {
  month: 'Month',
  week: 'Week',
  day: 'Day',
  agenda: 'Agenda',
}

const ITEM_STYLE: Record<CalendarItem['type'], string> = {
  meeting: 'bg-info-soft text-info',
  event: 'bg-accent-soft text-accent-ink',
  reminder: 'bg-warning-soft text-warning',
  deadline: 'bg-danger-soft text-danger',
  focus: 'bg-success-soft text-success',
}

const ITEM_BORDER: Record<CalendarItem['type'], string> = {
  meeting: 'border-info/25',
  event: 'border-accent/25',
  reminder: 'border-warning/25',
  deadline: 'border-danger/25',
  focus: 'border-success/25',
}

function itemTypeLabel(type: CalendarItem['type']): string {
  if (type === 'focus') return 'Focus session'
  return CALENDAR_EVENT_META[type].label
}

function EventFormModal({
  open,
  onOpenChange,
  event,
  defaultDate,
  lockedProjectId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  event?: CalendarEvent | null
  defaultDate?: Date
  lockedProjectId?: string
}) {
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const createEvent = useWorkNestStore((state) => state.createEvent)
  const updateEvent = useWorkNestStore((state) => state.updateEvent)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<CalendarEventType>('meeting')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('10:45')
  const [allDay, setAllDay] = useState(false)
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [projectId, setProjectId] = useState('none')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const base = event ? parseISO(event.start) : defaultDate ?? new Date()
    setTitle(event?.title ?? '')
    setType(event?.type ?? 'meeting')
    setDate(format(base, 'yyyy-MM-dd'))
    setStartTime(event && !event.allDay ? format(parseISO(event.start), 'HH:mm') : '10:00')
    setEndTime(event?.end && !event.allDay ? format(parseISO(event.end), 'HH:mm') : '10:45')
    setAllDay(Boolean(event?.allDay))
    setLocation(event?.location ?? '')
    setDescription(event?.description ?? '')
    setProjectId(event?.projectId ?? lockedProjectId ?? 'none')
    setError(null)
  }, [open, event, defaultDate, lockedProjectId])

  const handleSubmit = (submitEvent: FormEvent) => {
    submitEvent.preventDefault()
    if (!title.trim()) {
      setError('Give the event a short, clear title.')
      return
    }
    if (!date) {
      setError('Choose a date for this event.')
      return
    }
    const start = parseLocalDateTime(date, allDay ? '00:00' : startTime)
    const end = (allDay ? (type === 'reminder' ? undefined : parseLocalDateTime(date, '23:59')) : parseLocalDateTime(date, endTime)) ?? undefined
    if (!start) {
      setError('That start date is not valid.')
      return
    }
    if (end && new Date(end).getTime() <= new Date(start).getTime()) {
      setError('The end time must be after the start time.')
      return
    }
    const payload = {
      title,
      description,
      type,
      start,
      end,
      allDay,
      location,
      projectId: lockedProjectId ?? (projectId === 'none' ? null : projectId),
    }
    if (event) {
      updateEvent(event.id, payload)
      toast.success('Event updated')
    } else {
      const id = createEvent(payload)
      if (!id) {
        setError('The event could not be saved. Please try again.')
        return
      }
      toast.success('Event added to the calendar')
    }
    onOpenChange(false)
  }

  const projectOptions = [
    { value: 'none', label: 'No project' },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ]

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={event ? 'Edit event' : 'Add an event'}
      description="Events live in this workspace and appear alongside task deadlines and focus sessions."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="event-form">
            {event ? 'Save event' : 'Add event'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Title" htmlFor="event-title" error={error} required>
          <Input
            id="event-title"
            value={title}
            onChange={(changeEvent) => {
              setTitle(changeEvent.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. Design review"
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('event-title', error)}
            maxLength={160}
            autoFocus
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="event-type">
              Type
            </label>
            <SimpleSelect
              value={type}
              onValueChange={(value) => setType(value as CalendarEventType)}
              options={(Object.keys(CALENDAR_EVENT_META) as CalendarEventType[]).map((key) => ({ value: key, label: CALENDAR_EVENT_META[key].label }))}
              ariaLabel="Event type"
            />
          </div>
          <div>
            <label className="wn-label" htmlFor="event-project">
              Project
            </label>
            <SimpleSelect value={lockedProjectId ?? projectId} onValueChange={setProjectId} options={projectOptions} ariaLabel="Project" disabled={Boolean(lockedProjectId)} />
          </div>
          <Field label="Date" htmlFor="event-date" required>
            <Input id="event-date" type="date" value={date} onChange={(changeEvent) => setDate(changeEvent.target.value)} />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink-soft">
              <Checkbox checked={allDay} onCheckedChange={setAllDay} ariaLabel="All-day event" />
              All day
            </label>
          </div>
          {!allDay ? (
            <>
              <Field label="Starts" htmlFor="event-start">
                <Input id="event-start" type="time" value={startTime} onChange={(changeEvent) => setStartTime(changeEvent.target.value)} />
              </Field>
              <Field label="Ends" htmlFor="event-end">
                <Input id="event-end" type="time" value={endTime} onChange={(changeEvent) => setEndTime(changeEvent.target.value)} />
              </Field>
            </>
          ) : null}
        </div>
        <Field label="Location" htmlFor="event-location" hint="Optional — a room, link or meeting place.">
          <Input id="event-location" value={location} onChange={(changeEvent) => setLocation(changeEvent.target.value)} placeholder="Studio A · Video call" maxLength={120} />
        </Field>
        <Field label="Description" htmlFor="event-description">
          <Textarea
            id="event-description"
            value={description}
            onChange={(changeEvent) => setDescription(changeEvent.target.value)}
            placeholder="Agenda, context or what to bring…"
            className="min-h-[76px]"
            maxLength={2000}
          />
        </Field>
        {error ? <p className="wn-field-error">{error}</p> : null}
      </form>
    </Modal>
  )
}

export function CalendarWorkspace({ lockedProjectId }: { lockedProjectId?: string }) {
  const navigate = useNavigate()
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const preferences = usePreferences()
  const data = useWorkNestStore((state) => state.data)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const openTask = useUiStore((state) => state.openTask)
  const deleteEvent = useWorkNestStore((state) => state.deleteEvent)
  const restoreEvent = useWorkNestStore((state) => state.restoreEvent)

  const [view, setView] = useState<CalendarView>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [projectFilter, setProjectFilter] = useState(lockedProjectId ?? 'all')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null)
  const [formState, setFormState] = useState<{ open: boolean; event: CalendarEvent | null; defaultDate: Date }>({
    open: false,
    event: null,
    defaultDate: new Date(),
  })
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null)

  useEffect(() => {
    if (lockedProjectId) setProjectFilter(lockedProjectId)
  }, [lockedProjectId])

  const weekStartsOn = preferences.weekStartsOn

  const items = useMemo<CalendarItem[]>(() => {
    if (!activeWorkspace) return []
    const workspaceId = activeWorkspace.id
    const effectiveProject = lockedProjectId ?? projectFilter
    const matchesProject = (projectId: string | null) => effectiveProject === 'all' || projectId === effectiveProject
    const result: CalendarItem[] = []

    for (const event of data.events) {
      if (event.workspaceId !== workspaceId || !matchesProject(event.projectId)) continue
      result.push({
        id: `event:${event.id}`,
        source: 'event',
        title: event.title,
        start: parseISO(event.start),
        end: event.end ? parseISO(event.end) : undefined,
        allDay: Boolean(event.allDay),
        type: event.type,
        description: event.description,
        location: event.location,
        projectId: event.projectId,
        eventId: event.id,
      })
    }

    for (const task of data.tasks) {
      if (task.workspaceId !== workspaceId || task.status === 'done' || !task.dueDate || !matchesProject(task.projectId)) continue
      const due = parseISO(task.dueDate)
      if (Number.isNaN(due.getTime())) continue
      result.push({
        id: `task:${task.id}`,
        source: 'task',
        title: task.title,
        start: due,
        allDay: true,
        type: 'deadline',
        description: task.description,
        projectId: task.projectId,
        taskId: task.id,
        link: `/app/projects/${task.projectId}/board?task=${task.id}`,
      })
    }

    for (const project of projects) {
      if (!project.dueDate || (project.status !== 'completed' ? !matchesProject(project.id) : false)) continue
      if (!matchesProject(project.id)) continue
      const due = parseISO(project.dueDate)
      if (Number.isNaN(due.getTime())) continue
      result.push({
        id: `project:${project.id}`,
        source: 'project',
        title: `${project.name} deadline`,
        start: due,
        allDay: true,
        type: 'deadline',
        projectId: project.id,
        link: `/app/projects/${project.id}/overview`,
      })
    }

    for (const session of data.focusSessions) {
      if (session.workspaceId !== workspaceId || session.mode !== 'focus') continue
      if (currentUserId && session.userId !== currentUserId) continue
      if (session.projectId && !matchesProject(session.projectId)) continue
      if (!session.projectId && effectiveProject !== 'all') continue
      result.push({
        id: `focus:${session.id}`,
        source: 'focus',
        title: `Focus · ${session.durationMinutes} min`,
        start: parseISO(session.completedAt),
        allDay: false,
        type: 'focus',
        projectId: session.projectId,
        link: '/app/focus',
      })
    }

    return result.filter((item) => {
      if (kindFilter === 'all') return true
      if (kindFilter === 'deadlines') return item.source === 'task' || item.source === 'project' || (item.source === 'event' && item.type === 'deadline')
      if (kindFilter === 'events') return item.source === 'event' && item.type !== 'deadline'
      return item.source === 'focus'
    })
  }, [activeWorkspace, lockedProjectId, projectFilter, data.events, data.tasks, data.focusSessions, projects, kindFilter, currentUserId])

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
        return a.start.getTime() - b.start.getTime()
      }),
    [items],
  )

  const itemsOnDay = (day: Date) => sortedItems.filter((item) => isSameDay(item.start, day))

  const navigateDate = (direction: 1 | -1 | 0) => {
    if (direction === 0) {
      setCursor(new Date())
      return
    }
    if (view === 'month') setCursor((date) => (direction > 0 ? addMonths(date, 1) : subMonths(date, 1)))
    else if (view === 'week') setCursor((date) => (direction > 0 ? addWeeks(date, 1) : subWeeks(date, 1)))
    else if (view === 'day') setCursor((date) => (direction > 0 ? addDays(date, 1) : subDays(date, 1)))
    else setCursor((date) => (direction > 0 ? addDays(date, 30) : subDays(date, 30)))
  }

  const periodLabel = useMemo(() => {
    if (view === 'month') return format(cursor, 'MMMM yyyy')
    if (view === 'week') {
      const start = startOfWeek(cursor, { weekStartsOn })
      const end = endOfWeek(cursor, { weekStartsOn })
      return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`
    }
    if (view === 'day') return format(cursor, 'EEEE, MMMM d, yyyy')
    return 'Upcoming agenda'
  }, [view, cursor, weekStartsOn])

  const openAdd = (date?: Date) => {
    setFormState({ open: true, event: null, defaultDate: date ?? cursor })
  }

  const openEdit = (item: CalendarItem) => {
    const event = data.events.find((candidate) => candidate.id === item.eventId)
    if (!event) return
    setSelectedItem(null)
    setFormState({ open: true, event, defaultDate: parseISO(event.start) })
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    const removed = deleteEvent(deleteTarget.id)
    setDeleteTarget(null)
    setSelectedItem(null)
    if (removed) {
      toast.success('Event removed', {
        action: { label: 'Undo', onClick: () => restoreEvent(removed) },
      })
    }
  }

  const handleOpenItem = (item: CalendarItem) => {
    setSelectedItem(null)
    if (item.source === 'task' && item.taskId) {
      openTask(item.taskId)
      return
    }
    if (item.source === 'event' && item.eventId) {
      const event = data.events.find((candidate) => candidate.id === item.eventId)
      if (event) setFormState({ open: true, event, defaultDate: parseISO(event.start) })
      return
    }
    if (item.link) navigate(item.link)
  }

  const selectedEvent = selectedItem ? data.events.find((event) => event.id === selectedItem.eventId) ?? null : null
  const monthStart = startOfWeek(startOfMonth(cursor), { weekStartsOn })
  const monthEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn })
  const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const weekDays = eachDayOfInterval({
    start: startOfWeek(cursor, { weekStartsOn }),
    end: endOfWeek(cursor, { weekStartsOn }),
  })
  const weekdayLabels = weekDays.map((day) => format(day, 'EEE'))
  const agendaItems = sortedItems.filter((item) => item.start.getTime() >= startOfDay(subDays(new Date(), 1)).getTime())
  const projectOptions = [
    { value: 'all', label: 'All projects' },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ]

  const itemChip = (item: CalendarItem, compact = false) => (
    <button
      key={item.id}
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        setSelectedItem(item)
      }}
      className={cn(
        'block w-full truncate rounded-[6px] px-1.5 py-0.5 text-left text-[0.66rem] font-semibold transition-opacity hover:opacity-80',
        ITEM_STYLE[item.type],
        compact && 'px-1 py-[1px] text-[0.62rem]',
      )}
      title={`${item.allDay ? '' : `${format(item.start, 'h:mm a')} · `}${item.title}`}
    >
      {!item.allDay && !compact ? <span className="mr-1 opacity-70">{format(item.start, 'h:mm')}</span> : null}
      {item.title}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-3.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon-sm" onClick={() => navigateDate(-1)} aria-label={`Previous ${view}`}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigateDate(0)}>
              Today
            </Button>
            <Button variant="secondary" size="icon-sm" onClick={() => navigateDate(1)} aria-label={`Next ${view}`}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <h2 className="ml-1 text-[0.95rem] font-bold tracking-[-0.015em] text-ink">{periodLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={view} onValueChange={(value) => setView(value as CalendarView)}>
            <TabsList>
              {(Object.keys(VIEW_LABELS) as CalendarView[]).map((key) => (
                <TabsTrigger key={key} value={key}>
                  {VIEW_LABELS[key]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {!lockedProjectId ? (
            <div className="w-[150px]">
              <SimpleSelect value={projectFilter} onValueChange={setProjectFilter} options={projectOptions} ariaLabel="Filter calendar by project" className="h-9 text-xs" />
            </div>
          ) : null}
          <div className="w-[140px]">
            <SimpleSelect
              value={kindFilter}
              onValueChange={(value) => setKindFilter(value as KindFilter)}
              options={[
                { value: 'all', label: 'All types' },
                { value: 'deadlines', label: 'Deadlines' },
                { value: 'events', label: 'Events' },
                { value: 'focus', label: 'Focus' },
              ]}
              ariaLabel="Filter calendar by type"
              className="h-9 text-xs"
            />
          </div>
          <Button size="sm" onClick={() => openAdd()}>
            <Plus className="size-4" aria-hidden="true" />
            Add event
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[0.68rem] font-medium text-faint">
        {(['meeting', 'event', 'reminder', 'deadline'] as CalendarEventType[]).map((type) => (
          <span key={type} className="inline-flex items-center gap-1.5">
            <span className={cn('inline-block h-2.5 w-2.5 rounded-[3px]', ITEM_STYLE[type])} aria-hidden="true" />
            {CALENDAR_EVENT_META[type].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className={cn('inline-block h-2.5 w-2.5 rounded-[3px]', ITEM_STYLE.focus)} aria-hidden="true" />
          Focus session
        </span>
        <span className="ml-auto hidden text-faint sm:inline">Tip: double-click a day in month view to add an event.</span>
      </div>

      {view === 'month' ? (
        <div className="surface-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface">
            {weekdayLabels.map((label) => (
              <div key={label} className="px-2 py-2.5 text-center text-[0.66rem] font-bold uppercase tracking-[0.08em] text-faint">
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((day) => {
              const dayItems = itemsOnDay(day)
              const inMonth = isSameMonth(day, cursor)
              return (
                <div
                  key={day.toISOString()}
                  onDoubleClick={() => openAdd(day)}
                  className={cn(
                    'min-h-[112px] border-b border-r border-line p-1.5 sm:min-h-[128px] sm:p-2 [&:nth-child(7n)]:border-r-0',
                    !inMonth && 'bg-surface/50',
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setCursor(day)
                        setView('day')
                      }}
                      className={cn(
                        'inline-flex size-6 items-center justify-center rounded-full text-[0.72rem] font-bold transition-colors hover:bg-muted',
                        isToday(day) ? 'bg-accent text-accent-contrast hover:bg-accent-hover' : inMonth ? 'text-ink' : 'text-faint',
                      )}
                      aria-label={`Open day view for ${format(day, 'MMMM d, yyyy')}`}
                    >
                      {format(day, 'd')}
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dayItems.slice(0, 3).map((item) => itemChip(item))}
                    {dayItems.length > 3 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCursor(day)
                          setView('day')
                        }}
                        className="px-1 text-[0.64rem] font-bold text-faint hover:text-accent-ink"
                      >
                        +{dayItems.length - 3} more
                      </button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {view === 'week' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
          {weekDays.map((day, index) => {
            const dayItems = itemsOnDay(day)
            return (
              <section
                key={day.toISOString()}
                className={cn(
                  'min-h-[220px] rounded-[14px] border bg-surface p-3',
                  isToday(day) ? 'border-accent' : 'border-line',
                )}
                aria-label={`${format(day, 'EEEE, MMMM d')}, ${dayItems.length} items`}
              >
                <header className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-[0.66rem] font-bold uppercase tracking-[0.08em] text-faint">{weekdayLabels[index]}</p>
                    <p className={cn('mt-0.5 text-xl font-extrabold tracking-[-0.03em]', isToday(day) ? 'text-accent-ink' : 'text-ink')}>
                      {format(day, 'd')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAdd(day)}
                    className="inline-flex size-7 items-center justify-center rounded-[8px] text-faint hover:bg-muted hover:text-ink"
                    aria-label={`Add event on ${format(day, 'EEEE, MMMM d')}`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </header>
                {dayItems.length === 0 ? (
                  <p className="rounded-[10px] border border-dashed border-line px-3 py-4 text-center text-[0.68rem] text-faint">Open space</p>
                ) : (
                  <div className="space-y-1.5">
                    {dayItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className={cn('block w-full rounded-[9px] border px-2.5 py-2 text-left transition-opacity hover:opacity-85', ITEM_STYLE[item.type], ITEM_BORDER[item.type], 'border')}
                      >
                        <span className="block text-[0.66rem] font-bold opacity-75">{item.allDay ? 'All day' : format(item.start, 'h:mm a')}</span>
                        <span className="mt-0.5 block text-[0.76rem] font-bold leading-snug">{item.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : null}

      {view === 'day' ? (
        <section className="surface-card p-4 sm:p-5" aria-label={`Day view for ${format(cursor, 'MMMM d, yyyy')}`}>
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3.5">
            <div>
              <h3 className="text-lg font-extrabold tracking-[-0.02em] text-ink">{format(cursor, 'EEEE, MMMM d')}</h3>
              <p className="mt-0.5 text-xs text-faint">{itemsOnDay(cursor).length} item{itemsOnDay(cursor).length === 1 ? '' : 's'} scheduled</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => openAdd(cursor)}>
              <Plus className="size-3.5" aria-hidden="true" />
              Add on this day
            </Button>
          </div>
          {itemsOnDay(cursor).length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarDays />}
              title="Nothing scheduled for this day"
              description="Add a meeting, reminder or personal event — or leave the space open on purpose."
              action={
                <Button size="sm" variant="secondary" onClick={() => openAdd(cursor)}>
                  Add event
                </Button>
              }
              className="border-0 bg-transparent"
            />
          ) : (
            <ul className="space-y-2">
              {itemsOnDay(cursor).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="flex w-full items-start gap-3 rounded-[12px] border border-line bg-raised px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-surface"
                  >
                    <span className="w-[72px] shrink-0 pt-0.5 text-right text-xs font-bold text-faint tabular">
                      {item.allDay ? 'All day' : format(item.start, 'h:mm a')}
                    </span>
                    <span className={cn('mt-0.5 h-9 w-1 shrink-0 rounded-full', ITEM_STYLE[item.type].split(' ')[0])} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink">{item.title}</span>
                        <Badge tone="outline">{itemTypeLabel(item.type)}</Badge>
                      </span>
                      {item.location ? <span className="mt-1 flex items-center gap-1 text-xs text-faint"><MapPin className="size-3" aria-hidden="true" />{item.location}</span> : null}
                      {item.description ? <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-faint">{item.description}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {view === 'agenda' ? (
        <section className="surface-card p-4 sm:p-5" aria-label="Agenda">
          {agendaItems.length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarDays />}
              title="Your agenda is clear"
              description="Events, deadlines and focus sessions will appear here in chronological order."
              action={
                <Button size="sm" onClick={() => openAdd(new Date())}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add event
                </Button>
              }
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="space-y-5">
              {Array.from(new Set(agendaItems.map((item) => format(item.start, 'yyyy-MM-dd')))).map((dayKey) => {
                const day = parseISO(dayKey)
                const dayItems = agendaItems.filter((item) => format(item.start, 'yyyy-MM-dd') === dayKey)
                return (
                  <div key={dayKey} className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                    <div className="sm:text-right">
                      <p className="text-[0.66rem] font-bold uppercase tracking-[0.09em] text-faint">{format(day, 'EEE')}</p>
                      <p className={cn('mt-0.5 text-lg font-extrabold tracking-[-0.02em]', isToday(day) ? 'text-accent-ink' : 'text-ink')}>{format(day, 'MMM d')}</p>
                      {isToday(day) ? <Badge tone="accent">Today</Badge> : null}
                    </div>
                    <ul className="space-y-1.5">
                      {dayItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="flex w-full items-center gap-3 rounded-[11px] border border-line bg-raised px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-surface"
                          >
                            <span className="w-[64px] shrink-0 text-[0.7rem] font-bold text-faint tabular">{item.allDay ? 'All day' : format(item.start, 'h:mm a')}</span>
                            <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-[0.62rem] font-bold', ITEM_STYLE[item.type])}>
                              {item.title.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[0.84rem] font-bold text-ink">{item.title}</span>
                            <Badge tone="outline" className="hidden sm:inline-flex">{itemTypeLabel(item.type)}</Badge>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ) : null}

      <EventFormModal
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        event={formState.event}
        defaultDate={formState.defaultDate}
        lockedProjectId={lockedProjectId}
      />

      <Modal
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null)
        }}
        title={selectedItem?.title ?? 'Calendar item'}
        description={selectedItem ? itemTypeLabel(selectedItem.type) : undefined}
        size="sm"
        footer={
          selectedItem ? (
            <>
              {selectedEvent ? (
                <Button
                  variant="danger-ghost"
                  className="mr-auto"
                  onClick={() => setDeleteTarget(selectedEvent)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete
                </Button>
              ) : null}
              <Button variant="ghost" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
              {selectedItem.source === 'event' ? (
                <Button onClick={() => openEdit(selectedItem)}>
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit event
                </Button>
              ) : selectedItem.source === 'task' ? (
                <Button onClick={() => handleOpenItem(selectedItem)}>Open task</Button>
              ) : selectedItem.link ? (
                <Button onClick={() => handleOpenItem(selectedItem)}>
                  {selectedItem.source === 'project' ? 'Open project' : 'Open focus timer'}
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {selectedItem ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-[12px] bg-surface px-3.5 py-3">
              <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]', ITEM_STYLE[selectedItem.type])}>
                {selectedItem.type === 'focus' ? <Clock3 className="size-4" aria-hidden="true" /> : <CalendarDays className="size-4" aria-hidden="true" />}
              </span>
              <div>
                <p className="text-xs font-bold text-ink">
                  {formatWithPreference(selectedItem.start.toISOString(), preferences.dateFormat)}
                </p>
                <p className="mt-0.5 text-xs text-faint">
                  {selectedItem.allDay ? 'All day' : `${format(selectedItem.start, 'h:mm a')}${selectedItem.end ? ` – ${format(selectedItem.end, 'h:mm a')}` : ''}`}
                </p>
              </div>
            </div>
            {selectedItem.location ? (
              <p className="flex items-center gap-2 text-xs text-faint">
                <MapPin className="size-3.5" aria-hidden="true" />
                {selectedItem.location}
              </p>
            ) : null}
            {selectedItem.source === 'focus' ? (
              <p className="flex items-center gap-2 text-xs text-faint">
                <Clock3 className="size-3.5" aria-hidden="true" />
                Completed focus session from your local history.
              </p>
            ) : null}
            {selectedItem.source !== 'event' ? (
              <p className="flex items-center gap-2 text-xs text-faint">
                <Users className="size-3.5" aria-hidden="true" />
                {selectedItem.source === 'task'
                  ? 'Derived from a task deadline on the shared board.'
                  : selectedItem.source === 'project'
                    ? 'Derived from the project target date.'
                    : 'Recorded when you finished a focus timer.'}
              </p>
            ) : null}
            {selectedItem.description ? (
              <p className="whitespace-pre-wrap text-pretty text-sm leading-relaxed text-ink-soft">{selectedItem.description}</p>
            ) : (
              <p className="text-xs italic text-faint">No additional notes for this item.</p>
            )}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this event?"
        description={deleteTarget ? `“${deleteTarget.title}” will be removed from the workspace calendar.` : undefined}
        confirmLabel="Delete event"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
