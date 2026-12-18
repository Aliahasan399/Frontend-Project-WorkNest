import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  CalendarDays,
  CheckCircle2,
  Copy,
  Filter,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Priority, Project, Task, TaskStatus, User } from '@/types/domain'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/menu'
import { Input } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { TaskFormModal } from '@/features/tasks/TaskFormModal'
import { useWorkNestStore } from '@/store/worknestStore'
import { useUiStore } from '@/store/useUiStore'
import { PRIORITY_META, PRIORITY_ORDER, TASK_STATUS_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'
import { filterTasks, getSubtaskProgress, sortTasks, type TaskFilters, type TaskSort } from '@/lib/domain/tasks'
import { cn, formatShortDate, isTaskOverdue, truncate } from '@/lib/utils'

const SORT_OPTIONS: Array<{ value: TaskSort; label: string }> = [
  { value: 'manual', label: 'Manual order' },
  { value: 'priority', label: 'Priority: high first' },
  { value: 'due-asc', label: 'Due date: earliest' },
  { value: 'title', label: 'Title: A–Z' },
  { value: 'updated', label: 'Recently updated' },
]

const DUE_LABELS: Record<NonNullable<TaskFilters['due']>, string> = {
  all: 'Any due date',
  overdue: 'Overdue',
  today: 'Due today',
  week: 'Due in 7 days',
  none: 'No due date',
}

function TaskCardContent({
  task,
  users,
  dragging = false,
  onOpen,
}: {
  task: Task
  users: Map<string, User>
  dragging?: boolean
  onOpen?: () => void
}) {
  const overdue = isTaskOverdue(task)
  const subtasks = getSubtaskProgress(task)
  const priorityMeta = PRIORITY_META[task.priority]
  const assignees = task.assigneeIds.map((id) => users.get(id)).filter((user): user is User => Boolean(user))

  return (
    <div
      className={cn(
        'rounded-[13px] border bg-raised p-3.5 shadow-[0_1px_2px_rgba(24,34,30,0.04)] transition-[border-color,box-shadow]',
        dragging ? 'rotate-[1.5deg] border-accent shadow-float' : 'border-line hover:border-line-strong hover:shadow-card',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.64rem] font-bold', priorityMeta.badge)}>
            <span className={cn('size-1.5 rounded-full', priorityMeta.dot)} aria-hidden="true" />
            {priorityMeta.label}
          </span>
          {task.labels.slice(0, 2).map((label) => (
            <span key={label} className="rounded-full bg-muted px-2 py-0.5 text-[0.62rem] font-semibold text-faint">
              {label}
            </span>
          ))}
          {task.labels.length > 2 ? <span className="text-[0.62rem] font-semibold text-faint">+{task.labels.length - 2}</span> : null}
        </div>
        {task.isInMyDay ? (
          <span title="On My Day" className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning">
            <Sun className="size-3" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open task: ${task.title}`}
          className={cn(
            "mt-2 block w-full rounded-[6px] text-left text-[0.86rem] font-bold leading-snug tracking-[-0.01em] text-ink outline-none transition-colors after:absolute after:inset-0 after:rounded-[13px] after:content-[''] hover:text-accent-ink focus-visible:after:ring-2 focus-visible:after:ring-[var(--wn-focus)]",
            task.status === 'done' && 'text-faint line-through decoration-1',
          )}
        >
          {task.title}
        </button>
      ) : (
        <h4 className={cn('mt-2 text-[0.86rem] font-bold leading-snug tracking-[-0.01em] text-ink', task.status === 'done' && 'text-faint line-through decoration-1')}>
          {task.title}
        </h4>
      )}
      {task.description ? <p className="mt-1 line-clamp-2 text-[0.72rem] leading-relaxed text-faint">{truncate(task.description, 140)}</p> : null}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-[0.68rem] font-medium text-faint">
          {task.dueDate ? (
            <span className={cn('inline-flex items-center gap-1', overdue && 'font-bold text-danger')}>
              <CalendarDays className="size-3" aria-hidden="true" />
              {formatShortDate(task.dueDate)}
            </span>
          ) : null}
          {subtasks.total > 0 ? (
            <span className={cn('inline-flex items-center gap-1 tabular', subtasks.done === subtasks.total && 'text-success')}>
              <CheckCircle2 className="size-3" aria-hidden="true" />
              {subtasks.done}/{subtasks.total}
            </span>
          ) : null}
          {task.comments.length > 0 ? (
            <span className="inline-flex items-center gap-1 tabular">
              <MessageSquare className="size-3" aria-hidden="true" />
              {task.comments.length}
            </span>
          ) : null}
        </div>
        {assignees.length > 0 ? <AvatarStack users={assignees} max={3} size="xs" /> : <span className="text-[0.64rem] text-faint">Unassigned</span>}
      </div>
    </div>
  )
}

function SortableTaskCard({
  task,
  users,
  projectId,
  dragDisabled,
  members,
}: {
  task: Task
  users: Map<string, User>
  projectId: string
  dragDisabled: boolean
  members: User[]
}) {
  const openTask = useUiStore((state) => state.openTask)
  const updateTask = useWorkNestStore((state) => state.updateTask)
  const toggleTaskComplete = useWorkNestStore((state) => state.toggleTaskComplete)
  const duplicateTask = useWorkNestStore((state) => state.duplicateTask)
  const deleteTask = useWorkNestStore((state) => state.deleteTask)
  const restoreTask = useWorkNestStore((state) => state.restoreTask)
  const addTaskToMyDay = useWorkNestStore((state) => state.addTaskToMyDay)
  const removeTaskFromMyDay = useWorkNestStore((state) => state.removeTaskFromMyDay)

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: dragDisabled,
    data: { type: 'task', status: task.status },
  })
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  return (
    <li ref={setNodeRef} style={style} className="list-none">
      <div className="group relative rounded-[13px]">
        <TaskCardContent task={task} users={users} onOpen={() => openTask(task.id)} />
        <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-[8px] bg-raised/90 opacity-0 shadow-sm backdrop-blur-sm transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          {!dragDisabled ? (
            <button
              ref={setActivatorNodeRef}
              type="button"
              {...attributes}
              {...listeners}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex size-7 cursor-grab touch-none items-center justify-center rounded-[7px] text-faint hover:bg-muted hover:text-ink active:cursor-grabbing"
              aria-label={`Drag “${task.title}” to another column or position`}
              title="Drag to move"
            >
              <GripVertical className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onClick={(event) => event.stopPropagation()}
                className="inline-flex size-7 items-center justify-center rounded-[7px] text-faint hover:bg-muted hover:text-ink"
                aria-label={`Actions for “${task.title}”`}
              >
                <MoreHorizontal className="size-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[220px]">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => toggleTaskComplete(task.id)}>
                <CheckCircle2 aria-hidden="true" />
                {task.status === 'done' ? 'Reopen task' : 'Mark complete'}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  if (task.isInMyDay) removeTaskFromMyDay(task.id)
                  else if (addTaskToMyDay(task.id)) toast.success('Added to My Day')
                }}
              >
                <Sun aria-hidden="true" />
                {task.isInMyDay ? 'Remove from My Day' : 'Add to My Day'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {TASK_STATUS_ORDER.filter((status) => status !== task.status).map((status) => (
                <DropdownMenuItem key={status} onSelect={() => updateTask(task.id, { status })}>
                  <span className={cn('size-2 rounded-full', TASK_STATUS_META[status].dot)} aria-hidden="true" />
                  {TASK_STATUS_META[status].label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  const newId = duplicateTask(task.id)
                  if (newId) toast.success('Task duplicated')
                }}
              >
                <Copy aria-hidden="true" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem
                destructive
                onSelect={() => {
                  const removed = deleteTask(task.id)
                  if (removed) {
                    toast.success('Task deleted', {
                      action: { label: 'Undo', onClick: () => restoreTask(removed) },
                    })
                  }
                }}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <span className="sr-only">{members.length} workspace members can be assigned from the task panel.</span>
      <span className="hidden">{projectId}</span>
    </li>
  )
}

function BoardColumn({
  status,
  tasks,
  projectId,
  users,
  dndDisabled,
  members,
  onAdd,
}: {
  status: TaskStatus
  tasks: Task[]
  projectId: string
  users: Map<string, User>
  dndDisabled: boolean
  members: User[]
  onAdd: (status: TaskStatus) => void
}) {
  const meta = TASK_STATUS_META[status]
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: dndDisabled })

  return (
    <section
      ref={setNodeRef}
      className={cn(
        'flex w-[286px] shrink-0 snap-start flex-col rounded-[16px] border bg-surface/75 p-2.5 transition-colors sm:w-[304px]',
        isOver ? 'border-accent bg-accent-soft/40' : 'border-line',
      )}
      aria-label={`${meta.label} column, ${tasks.length} task${tasks.length === 1 ? '' : 's'}`}
    >
      <header className="flex items-center gap-2 px-1.5 pb-2.5 pt-1">
        <span className={cn('size-2 rounded-full', meta.dot)} aria-hidden="true" />
        <h3 className="text-[0.82rem] font-bold text-ink">{meta.label}</h3>
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.64rem] font-bold text-faint tabular">{tasks.length}</span>
        <button
          type="button"
          onClick={() => onAdd(status)}
          className="ml-auto inline-flex size-7 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-muted hover:text-ink"
          aria-label={`Add task to ${meta.label}`}
          title={`Add task to ${meta.label}`}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </header>
      <p className="px-1.5 pb-2.5 text-[0.68rem] text-faint">{meta.hint}</p>

      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ul className="flex min-h-[72px] flex-1 flex-col gap-2">
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              users={users}
              projectId={projectId}
              dragDisabled={dndDisabled}
              members={members}
            />
          ))}
          {tasks.length === 0 ? (
            <li className="flex min-h-[72px] flex-1 items-center justify-center rounded-[12px] border border-dashed border-line-strong px-4 text-center text-[0.7rem] leading-relaxed text-faint">
              {dndDisabled ? 'No tasks match these filters.' : 'Drop a task here, or add one below.'}
            </li>
          ) : null}
        </ul>
      </SortableContext>

      <button
        type="button"
        onClick={() => onAdd(status)}
        className="mt-2.5 flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-line-strong text-[0.74rem] font-semibold text-faint transition-colors hover:border-accent hover:bg-accent-soft/50 hover:text-accent-ink"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        Add task
      </button>
    </section>
  )
}

export function ProjectBoard({ project, workspaceId }: { project: Project; workspaceId: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tasks = useWorkNestStore((state) => state.data.tasks)
  const users = useWorkNestStore((state) => state.data.users)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const moveTask = useWorkNestStore((state) => state.moveTask)
  const taskDetailId = useUiStore((state) => state.taskDetailId)
  const openTask = useUiStore((state) => state.openTask)

  const workspace = workspaces.find((item) => item.id === workspaceId)
  const userMap = useMemo(() => new Map(users.map((user) => [user.id, user])), [users])
  const members = useMemo(
    () =>
      (workspace?.members.map((member) => userMap.get(member.userId)) ?? []).filter(
        (user): user is User => Boolean(user),
      ),
    [workspace, userMap],
  )
  const projectTasks = useMemo(() => tasks.filter((task) => task.projectId === project.id), [tasks, project.id])

  const [query, setQuery] = useState('')
  const [assignees, setAssignees] = useState<string[]>([])
  const [priorities, setPriorities] = useState<Priority[]>([])
  const [due, setDue] = useState<NonNullable<TaskFilters['due']>>('all')
  const [labels, setLabels] = useState<string[]>([])
  const [sort, setSort] = useState<TaskSort>('manual')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [formState, setFormState] = useState<{ open: boolean; status: TaskStatus }>({ open: false, status: 'todo' })
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const urlTaskId = searchParams.get('task')
  useEffect(() => {
    if (urlTaskId && urlTaskId !== taskDetailId) openTask(urlTaskId)
  }, [urlTaskId, taskDetailId, openTask])

  useEffect(() => {
    if (!taskDetailId && urlTaskId) {
      const next = new URLSearchParams(searchParams)
      next.delete('task')
      setSearchParams(next, { replace: true })
    }
  }, [taskDetailId, urlTaskId, searchParams, setSearchParams])

  useEffect(() => {
    if (searchParams.get('new') === 'task') {
      setFormState({ open: true, status: 'todo' })
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const filters: TaskFilters = { query, assigneeIds: assignees, priorities, due, labels, projectId: project.id }
  const hasActiveFilters =
    query.trim().length > 0 || assignees.length > 0 || priorities.length > 0 || due !== 'all' || labels.length > 0
  const activeFilterCount =
    (query.trim() ? 1 : 0) + assignees.length + priorities.length + (due !== 'all' ? 1 : 0) + labels.length
  const dndDisabled = hasActiveFilters || sort !== 'manual'

  const visibleTasks = useMemo(() => {
    const filtered = filterTasks(projectTasks, filters)
    return sortTasks(filtered, dndDisabled ? 'manual' : sort)
  }, [projectTasks, query, assignees, priorities, due, labels, sort, dndDisabled]) // eslint-disable-line react-hooks/exhaustive-deps

  const columnTasks = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>()
    for (const status of TASK_STATUS_ORDER) {
      map.set(
        status,
        dndDisabled
          ? sortTasks(visibleTasks.filter((task) => task.status === status), sort)
          : visibleTasks.filter((task) => task.status === status).sort((a, b) => a.order - b.order),
      )
    }
    return map
  }, [visibleTasks, sort, dndDisabled])

  const allLabels = useMemo(
    () => Array.from(new Set(projectTasks.flatMap((task) => task.labels))).sort(),
    [projectTasks],
  )

  const findContainer = (id: string): TaskStatus | null => {
    if ((TASK_STATUS_ORDER as string[]).includes(id)) return id as TaskStatus
    return tasks.find((task) => task.id === id)?.status ?? null
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id))
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return
    const activeId = String(active.id)
    const overId = String(over.id)
    const activeStatus = findContainer(activeId)
    const overStatus = findContainer(overId)
    if (!activeStatus || !overStatus || activeStatus === overStatus) return
    const overList = projectTasks.filter((task) => task.status === overStatus && task.id !== activeId).sort((a, b) => a.order - b.order)
    const overIndex = (TASK_STATUS_ORDER as string[]).includes(overId) ? overList.length : overList.findIndex((task) => task.id === overId)
    moveTask(activeId, overStatus, overIndex >= 0 ? overIndex : overList.length)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTaskId(null)
    if (!over) return
    const activeId = String(active.id)
    const overId = String(over.id)
    const currentTask = useWorkNestStore.getState().data.tasks.find((task) => task.id === activeId)
    const overStatus = findContainer(overId)
    if (!currentTask || !overStatus) return
    const overList = useWorkNestStore
      .getState()
      .data.tasks.filter((task) => task.projectId === project.id && task.status === overStatus && task.id !== activeId)
      .sort((a, b) => a.order - b.order)
    const overIndex = (TASK_STATUS_ORDER as string[]).includes(overId) ? overList.length : overList.findIndex((task) => task.id === overId)
    moveTask(activeId, overStatus, overIndex >= 0 ? overIndex : overList.length)
  }

  const clearFilters = () => {
    setQuery('')
    setAssignees([])
    setPriorities([])
    setDue('all')
    setLabels([])
  }

  const activeTask = activeTaskId ? projectTasks.find((task) => task.id === activeTaskId) ?? null : null

  const toggleInList = <T,>(list: T[], value: T, setter: (next: T[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
  }

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-3 sm:p-3.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 xl:max-w-[280px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search this board…"
              aria-label="Search tasks on this board"
              className="h-9 pl-9 text-xs"
            />
          </div>

          <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm" className="h-9">
                <Filter className="size-3.5" aria-hidden="true" />
                Filters
                {activeFilterCount > 0 ? (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[0.62rem] font-bold leading-[18px] text-accent-contrast">
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[min(360px,calc(100vw-1.5rem))] p-0">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-ink">Filter tasks</p>
                  <p className="text-[0.68rem] text-faint">Filters apply to whatever board view you are using.</p>
                </div>
                <Button variant="ghost" size="xs" onClick={clearFilters} disabled={!hasActiveFilters}>
                  Clear all
                </Button>
              </div>
              <div className="max-h-[380px] space-y-4 overflow-y-auto p-4">
                <fieldset>
                  <legend className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-faint">Assignee</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((member) => {
                      const selected = assignees.includes(member.id)
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => toggleInList(assignees, member.id, setAssignees)}
                          aria-pressed={selected}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-xs font-semibold transition-colors',
                            selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                          )}
                        >
                          <Avatar name={member.name} color={member.color} initials={member.initials} size="xs" className="ring-0" />
                          {member.name.split(' ')[0]}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-faint">Priority</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_ORDER.map((priority) => {
                      const selected = priorities.includes(priority)
                      return (
                        <button
                          key={priority}
                          type="button"
                          onClick={() => toggleInList(priorities, priority, setPriorities)}
                          aria-pressed={selected}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                            selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                          )}
                        >
                          <span className={cn('size-1.5 rounded-full', PRIORITY_META[priority].dot)} aria-hidden="true" />
                          {PRIORITY_META[priority].label}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-faint">Due date</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(DUE_LABELS) as Array<NonNullable<TaskFilters['due']>>).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDue(option)}
                        aria-pressed={due === option}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                          due === option ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                        )}
                      >
                        {DUE_LABELS[option]}
                      </button>
                    ))}
                  </div>
                </fieldset>
                {allLabels.length > 0 ? (
                  <fieldset>
                    <legend className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-faint">Labels</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {allLabels.map((label) => {
                        const selected = labels.includes(label)
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={() => toggleInList(labels, label, setLabels)}
                            aria-pressed={selected}
                            className={cn(
                              'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                              selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                            )}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>

          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 text-faint">
              <X className="size-3.5" aria-hidden="true" />
              Clear
            </Button>
          ) : null}

          <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="size-3.5 text-faint" aria-hidden="true" />
            <div className="w-[158px]">
              <SimpleSelect
                value={sort}
                onValueChange={(value) => setSort(value as TaskSort)}
                options={SORT_OPTIONS}
                ariaLabel="Sort tasks"
                className="h-9 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 xl:justify-end">
          <span className="text-xs font-semibold text-faint tabular">
            {visibleTasks.length} of {projectTasks.length} task{projectTasks.length === 1 ? '' : 's'}
          </span>
          <Button size="sm" onClick={() => setFormState({ open: true, status: 'todo' })}>
            <Plus className="size-4" aria-hidden="true" />
            New task
          </Button>
        </div>
      </div>

      {dndDisabled ? (
        <p className="mt-3 flex items-start gap-2 rounded-[10px] bg-muted/60 px-3.5 py-2.5 text-xs leading-relaxed text-faint">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          Drag and drop is paused while filters are active or a non-manual sort is selected. Use the card menu to move a task, or clear filters and choose “Manual order”.
        </p>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveTaskId(null)}
      >
        <div className="no-scrollbar -mx-1 mt-4 flex snap-x gap-3 overflow-x-auto px-1 pb-3">
          {TASK_STATUS_ORDER.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              tasks={columnTasks.get(status) ?? []}
              projectId={project.id}
              users={userMap}
              dndDisabled={dndDisabled}
              members={members}
              onAdd={(nextStatus) => setFormState({ open: true, status: nextStatus })}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
          {activeTask ? (
            <div className="w-[280px] rotate-[1.5deg]">
              <TaskCardContent task={activeTask} users={userMap} dragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <TaskFormModal
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        projectId={project.id}
        defaultStatus={formState.status}
        onCreated={(taskId) => openTask(taskId)}
      />
    </div>
  )
}
