import { useMemo, useState } from 'react'
import { CalendarDays, ListChecks, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Priority, Project, Task, TaskStatus, User } from '@/types/domain'
import { AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { TaskFormModal } from '@/features/tasks/TaskFormModal'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { PRIORITY_META, PRIORITY_ORDER, TASK_STATUS_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'
import { groupTasks, sortTasks, type TaskSort } from '@/lib/domain/tasks'
import { cn, formatShortDate, isTaskOverdue } from '@/lib/utils'

const STATUS_OPTIONS = TASK_STATUS_ORDER.map((status) => ({ value: status, label: TASK_STATUS_META[status].label }))
const PRIORITY_OPTIONS = PRIORITY_ORDER.map((priority) => ({ value: priority, label: PRIORITY_META[priority].label }))
const SORT_OPTIONS = [
  { value: 'manual', label: 'Manual order' },
  { value: 'priority', label: 'Priority' },
  { value: 'due-asc', label: 'Due date' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'updated', label: 'Recently updated' },
]
const GROUP_OPTIONS = [
  { value: 'status', label: 'Group by status' },
  { value: 'priority', label: 'Group by priority' },
  { value: 'assignee', label: 'Group by assignee' },
]

function ListRow({
  task,
  users,
  onOpen,
}: {
  task: Task
  users: Map<string, User>
  onOpen: (taskId: string) => void
}) {
  const updateTask = useWorkNestStore((state) => state.updateTask)
  const toggleTaskComplete = useWorkNestStore((state) => state.toggleTaskComplete)
  const overdue = isTaskOverdue(task)
  const assignees = task.assigneeIds.map((id) => users.get(id)).filter((user): user is User => Boolean(user))

  return (
    <div className="grid gap-3 px-4 py-3.5 transition-colors hover:bg-surface md:grid-cols-[24px_minmax(0,1fr)_128px_108px_92px_104px] md:items-center md:px-5">
      <Checkbox
        checked={task.status === 'done'}
        onCheckedChange={() => {
          const status = toggleTaskComplete(task.id)
          if (status === 'done') toast.success('Task completed')
        }}
        ariaLabel={task.status === 'done' ? `Reopen ${task.title}` : `Complete ${task.title}`}
      />
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          className={cn(
            'block max-w-full truncate text-left text-[0.86rem] font-bold text-ink outline-none transition-colors hover:text-accent-ink focus-visible:rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]',
            task.status === 'done' && 'text-faint line-through decoration-1',
          )}
        >
          {task.title}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {task.labels.slice(0, 3).map((label) => (
            <span key={label} className="rounded-full bg-muted px-2 py-0.5 text-[0.62rem] font-semibold text-faint">
              {label}
            </span>
          ))}
          {task.subtasks.length > 0 ? (
            <span className="text-[0.66rem] text-faint tabular">
              {task.subtasks.filter((item) => item.completed).length}/{task.subtasks.length} subtasks
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2 md:contents">
        <SimpleSelect
          value={task.status}
          onValueChange={(value) => updateTask(task.id, { status: value as TaskStatus })}
          options={STATUS_OPTIONS}
          ariaLabel={`Status for ${task.title}`}
          className="h-8 w-[128px] px-2 text-xs"
        />
        <SimpleSelect
          value={task.priority}
          onValueChange={(value) => updateTask(task.id, { priority: value as Priority })}
          options={PRIORITY_OPTIONS}
          ariaLabel={`Priority for ${task.title}`}
          className="h-8 w-[108px] px-2 text-xs"
        />
      </div>
      <div className="flex items-center justify-between gap-2 md:contents">
        <div className="flex items-center gap-1.5">
          {assignees.length > 0 ? <AvatarStack users={assignees} max={2} size="xs" /> : <span className="text-[0.68rem] text-faint">Unassigned</span>}
        </div>
        <span className={cn('inline-flex items-center gap-1 text-[0.7rem] font-semibold', overdue ? 'text-danger' : 'text-faint')}>
          <CalendarDays className="size-3" aria-hidden="true" />
          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
        </span>
      </div>
    </div>
  )
}

export function TaskListView({ project, workspaceId }: { project: Project; workspaceId: string }) {
  const tasks = useWorkNestStore((state) => state.data.tasks)
  const users = useWorkNestStore((state) => state.data.users)
  const openTask = useUiStore((state) => state.openTask)
  const [query, setQuery] = useState('')
  const [groupBy, setGroupBy] = useState<'status' | 'priority' | 'assignee'>('status')
  const [sort, setSort] = useState<TaskSort>('manual')
  const [formOpen, setFormOpen] = useState(false)

  const userMap = useMemo(() => new Map(users.map((user) => [user.id, user])), [users])
  const projectTasks = useMemo(() => tasks.filter((task) => task.projectId === project.id), [tasks, project.id])
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    const matches = term
      ? projectTasks.filter((task) => `${task.title} ${task.description} ${task.labels.join(' ')}`.toLowerCase().includes(term))
      : projectTasks
    return sortTasks(matches, sort)
  }, [projectTasks, query, sort])

  const groups = useMemo(() => {
    const grouped = groupTasks(filtered, groupBy)
    return grouped
      .map((group) => ({
        ...group,
        label: groupBy === 'assignee' ? (group.key === 'unassigned' ? 'Unassigned' : userMap.get(group.key)?.name ?? 'Unknown member') : group.label,
      }))
      .filter((group) => group.tasks.length > 0)
  }, [filtered, groupBy, userMap])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[190px] flex-1 sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks in list view"
              className="h-9 pl-9 text-xs"
            />
          </div>
          <div className="w-[160px]">
            <SimpleSelect
              value={sort}
              onValueChange={(value) => setSort(value as TaskSort)}
              options={SORT_OPTIONS}
              ariaLabel="Sort tasks"
              className="h-9 text-xs"
            />
          </div>
          <div className="w-[158px]">
            <SimpleSelect
              value={groupBy}
              onValueChange={(value) => setGroupBy(value as typeof groupBy)}
              options={GROUP_OPTIONS}
              ariaLabel="Group tasks"
              className="h-9 text-xs"
            />
          </div>
          {query ? (
            <Button variant="ghost" size="sm" onClick={() => setQuery('')} className="h-9 text-faint">
              <X className="size-3.5" aria-hidden="true" />
              Clear
            </Button>
          ) : null}
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />
          New task
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={<ListChecks />}
          title={projectTasks.length === 0 ? 'No tasks in this project yet' : 'No tasks match this search'}
          description={
            projectTasks.length === 0
              ? 'Create the first task to start tracking progress and deadlines.'
              : 'Try a different word, or clear the search to see every task again.'
          }
          action={
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New task
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="hidden grid-cols-[24px_minmax(0,1fr)_128px_108px_92px_104px] gap-3 rounded-[12px] border border-line bg-surface px-5 py-2.5 text-[0.64rem] font-bold uppercase tracking-[0.09em] text-faint md:grid">
            <span />
            <span>Task</span>
            <span>Status</span>
            <span>Priority</span>
            <span>People</span>
            <span>Due</span>
          </div>
          {groups.map((group) => (
            <section key={group.key} className="surface-card overflow-hidden" aria-label={`${group.label} tasks`}>
              <header className="flex items-center gap-2.5 border-b border-line bg-surface px-4 py-3 sm:px-5">
                <h3 className="text-[0.82rem] font-bold text-ink">{group.label}</h3>
                <Badge tone="neutral">{group.tasks.length}</Badge>
              </header>
              <div className="divide-y divide-line">
                {group.tasks.map((task) => (
                  <ListRow key={task.id} task={task} users={userMap} onOpen={openTask} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <TaskFormModal open={formOpen} onOpenChange={setFormOpen} projectId={project.id} onCreated={openTask} />
      <span className="hidden">{workspaceId}</span>
    </div>
  )
}
