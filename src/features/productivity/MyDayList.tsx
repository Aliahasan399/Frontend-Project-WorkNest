import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CalendarDays, GripVertical, X } from 'lucide-react'
import type { Priority, Task } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { PRIORITY_META, PRIORITY_ORDER } from '@/lib/domain/constants'
import { getMyDayTasks, getSubtaskProgress } from '@/lib/domain/tasks'
import { cn, formatShortDate, fromDateInputValue, isTaskOverdue, toDateInputValue } from '@/lib/utils'

const priorityOptions = PRIORITY_ORDER.map((priority) => ({
  value: priority,
  label: PRIORITY_META[priority].label,
}))

function MyDayRow({
  task,
  projectName,
  projectColor,
  onOpen,
}: {
  task: Task
  projectName: string
  projectColor: string
  onOpen: (taskId: string) => void
}) {
  const updateTask = useWorkNestStore((state) => state.updateTask)
  const toggleTaskComplete = useWorkNestStore((state) => state.toggleTaskComplete)
  const removeTaskFromMyDay = useWorkNestStore((state) => state.removeTaskFromMyDay)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  })
  const overdue = isTaskOverdue(task)
  const subtasks = getSubtaskProgress(task)

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group flex flex-col gap-2.5 rounded-[13px] border bg-raised p-2.5 transition-[border-color,box-shadow] md:flex-row md:items-center md:gap-2.5 md:px-3',
        isDragging ? 'z-10 border-accent shadow-float' : 'border-line hover:border-line-strong',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2 md:items-center">
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        className="mt-0.5 inline-flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)] active:cursor-grabbing sm:mt-0"
        aria-label={`Reorder “${task.title}”. Press Space, use arrow keys, then Space to drop.`}
        title="Drag to reorder"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </button>

      <Checkbox
        checked={false}
        onCheckedChange={() => toggleTaskComplete(task.id)}
        ariaLabel={`Mark “${task.title}” complete`}
        className="mt-1 shrink-0 sm:mt-0"
      />

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          className="block max-w-full truncate text-left text-[0.86rem] font-bold text-ink outline-none transition-colors hover:text-accent-ink focus-visible:rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]"
        >
          {task.title}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.7rem] text-faint">
          <Link
            to={`/app/projects/${task.projectId}/overview`}
            className="inline-flex max-w-[180px] items-center gap-1.5 truncate font-semibold transition-colors hover:text-ink"
          >
            <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: projectColor }} aria-hidden="true" />
            <span className="truncate">{projectName}</span>
          </Link>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3" aria-hidden="true" />
            {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
          </span>
          {overdue ? <Badge tone="danger">Overdue</Badge> : null}
          {subtasks.total > 0 ? (
            <span className="tabular">
              {subtasks.done}/{subtasks.total} subtasks
            </span>
          ) : null}
        </div>
      </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5 md:shrink-0">
        <SimpleSelect
          value={task.priority}
          onValueChange={(value) => updateTask(task.id, { priority: value as Priority })}
          options={priorityOptions}
          ariaLabel={`Priority for ${task.title}`}
          className="h-8 w-[100px] px-2 text-xs"
        />
        <div className="relative">
          <Input
            type="date"
            value={toDateInputValue(task.dueDate)}
            onChange={(event) => updateTask(task.id, { dueDate: fromDateInputValue(event.target.value) })}
            aria-label={`Due date for ${task.title}`}
            className="h-8 w-[132px] px-2 py-1 text-xs"
          />
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => removeTaskFromMyDay(task.id)}
          aria-label={`Remove “${task.title}” from My Day`}
          title="Remove from My Day"
          className="text-faint hover:text-danger"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}

export function MyDayList({ workspaceId, emptyAction }: { workspaceId: string; emptyAction?: React.ReactNode }) {
  const tasks = useWorkNestStore((state) => state.data.tasks)
  const projects = useWorkNestStore((state) => state.data.projects)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const reorderMyDay = useWorkNestStore((state) => state.reorderMyDay)
  const openTask = useUiStore((state) => state.openTask)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const myDayTasks = useMemo(
    () => (currentUserId ? getMyDayTasks(tasks.filter((task) => task.workspaceId === workspaceId), currentUserId) : []),
    [tasks, workspaceId, currentUserId],
  )
  const projectMap = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects])

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = myDayTasks.findIndex((task) => task.id === active.id)
    const newIndex = myDayTasks.findIndex((task) => task.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const reordered = arrayMove(myDayTasks, oldIndex, newIndex)
    reorderMyDay(reordered.map((task) => task.id))
  }

  if (myDayTasks.length === 0) {
    return (
      <EmptyState
        compact
        icon={<CalendarDays />}
        title="Your My Day list is clear"
        description="Pin a task from any project or add one above. Tasks stay here until you complete or remove them."
        action={emptyAction}
      />
    )
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={myDayTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {myDayTasks.map((task) => {
            const project = projectMap.get(task.projectId)
            return (
              <MyDayRow
                key={task.id}
                task={task}
                projectName={project?.name ?? 'Unknown project'}
                projectColor={project?.color ?? '#6f7973'}
                onOpen={openTask}
              />
            )
          })}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
