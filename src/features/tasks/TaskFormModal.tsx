import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import type { Priority, TaskStatus } from '@/types/domain'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { useWorkNestStore } from '@/store/worknestStore'
import { PRIORITY_META, PRIORITY_ORDER, TASK_STATUS_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'
import { fromDateInputValue } from '@/lib/utils'

const statusOptions = TASK_STATUS_ORDER.map((status) => ({ value: status, label: TASK_STATUS_META[status].label }))
const priorityOptions = PRIORITY_ORDER.map((priority) => ({ value: priority, label: PRIORITY_META[priority].label }))

export function TaskFormModal({
  open,
  onOpenChange,
  projectId,
  defaultStatus = 'todo',
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  defaultStatus?: TaskStatus
  onCreated?: (taskId: string) => void
}) {
  const projects = useWorkNestStore((state) => state.data.projects)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const users = useWorkNestStore((state) => state.data.users)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const createTask = useWorkNestStore((state) => state.createTask)
  const project = projects.find((item) => item.id === projectId)
  const workspace = workspaces.find((item) => item.id === project?.workspaceId)
  const members = useMemo(
    () =>
      (workspace?.members.map((member) => users.find((user) => user.id === member.userId)) ?? []).filter(
        (user): user is NonNullable<typeof user> => Boolean(user),
      ),
    [workspace, users],
  )

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<TaskStatus>(defaultStatus)
  const [priority, setPriority] = useState<Priority>('medium')
  const [dueDate, setDueDate] = useState('')
  const [labels, setLabels] = useState('')
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setDescription('')
    setStatus(defaultStatus)
    setPriority('medium')
    setDueDate('')
    setLabels('')
    setAssigneeIds(currentUserId ? [currentUserId] : [])
    setError(null)
  }, [open, defaultStatus, currentUserId])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) {
      setError('Give the task a clear title so the team knows what done looks like.')
      return
    }
    const taskId = createTask({
      projectId,
      title,
      description,
      status,
      priority,
      dueDate: fromDateInputValue(dueDate),
      labels: labels.split(',').map((label) => label.trim()).filter(Boolean),
      assigneeIds,
    })
    if (!taskId) {
      setError('The task could not be created. Check that the project still exists.')
      return
    }
    toast.success('Task created')
    onOpenChange(false)
    onCreated?.(taskId)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create a task"
      description={project ? `Add work to ${project.name}. You can refine details at any time.` : 'Choose a project first.'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-task-form" disabled={!project}>
            Create task
          </Button>
        </>
      }
    >
      <form id="create-task-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Title" htmlFor="new-task-title" error={error} required>
          <Input
            id="new-task-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. Draft the checkout empty state"
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('new-task-title', error)}
            maxLength={200}
            autoFocus
          />
        </Field>
        <Field label="Description" htmlFor="new-task-description" hint="Optional. Explain context, constraints and what done looks like.">
          <Textarea
            id="new-task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add enough context for someone to pick this up without asking…"
            className="min-h-[92px]"
            maxLength={10000}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="new-task-status">
              Status
            </label>
            <SimpleSelect value={status} onValueChange={(value) => setStatus(value as TaskStatus)} options={statusOptions} ariaLabel="Task status" />
          </div>
          <div>
            <label className="wn-label" htmlFor="new-task-priority">
              Priority
            </label>
            <SimpleSelect value={priority} onValueChange={(value) => setPriority(value as Priority)} options={priorityOptions} ariaLabel="Task priority" />
          </div>
          <Field label="Due date" htmlFor="new-task-due">
            <Input id="new-task-due" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </Field>
          <Field label="Labels" htmlFor="new-task-labels" hint="Comma separated, e.g. design, copy">
            <Input
              id="new-task-labels"
              value={labels}
              onChange={(event) => setLabels(event.target.value)}
              placeholder="frontend, accessibility"
              maxLength={160}
            />
          </Field>
        </div>
        <fieldset>
          <legend className="wn-label">Assignees</legend>
          <div className="flex flex-wrap gap-2">
            {members.map((member) => {
              const selected = assigneeIds.includes(member.id)
              return (
                <label
                  key={member.id}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-xs font-semibold transition-colors ${
                    selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong'
                  }`}
                >
                  <Checkbox
                    checked={selected}
                    onCheckedChange={(checked) =>
                      setAssigneeIds((current) => (checked ? [...current, member.id] : current.filter((id) => id !== member.id)))
                    }
                    ariaLabel={`Assign task to ${member.name}`}
                    className="size-4"
                  />
                  <Avatar name={member.name} color={member.color} initials={member.initials} size="xs" className="ring-0" />
                  {member.name.split(' ')[0]}
                </label>
              )
            })}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
