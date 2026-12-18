import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, CirclePlus, Clock3, Copy, FileText, FolderKanban, Link2, ListChecks, MoreHorizontal, Paperclip, Plus, Sun, Trash2, UserRound, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Priority, TaskStatus } from '@/types/domain'
import { CommentsPanel } from '@/components/shared/CommentsPanel'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ProgressBar } from '@/components/ui/feedback'
import { Input, Textarea, describedBy } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/menu'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { useUserMap } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { PRIORITY_META, PRIORITY_ORDER, TASK_LABEL_SUGGESTIONS, TASK_STATUS_META, TASK_STATUS_ORDER } from '@/lib/domain/constants'
import { getSubtaskProgress } from '@/lib/domain/tasks'
import {
  formatBytes,
  formatDateTime,
  formatRelativeTime,
  formatShortDate,
  fromDateInputValue,
  toDateInputValue,
} from '@/lib/utils'

const statusOptions = TASK_STATUS_ORDER.map((status) => ({ value: status, label: TASK_STATUS_META[status].label }))
const priorityOptions = PRIORITY_ORDER.map((priority) => ({
  value: priority,
  label: PRIORITY_META[priority].label,
}))

function SectionLabel({ icon, children, aside }: { icon: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.07em] text-faint">
        <span className="text-faint [&_svg]:size-3.5">{icon}</span>
        {children}
      </h3>
      {aside}
    </div>
  )
}

export function TaskDetailPanel() {
  const taskDetailId = useUiStore((state) => state.taskDetailId)
  const closeTask = useUiStore((state) => state.closeTask)
  const openTask = useUiStore((state) => state.openTask)

  const tasks = useWorkNestStore((state) => state.data.tasks)
  const projects = useWorkNestStore((state) => state.data.projects)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const users = useUserMap()

  const updateTask = useWorkNestStore((state) => state.updateTask)
  const toggleTaskComplete = useWorkNestStore((state) => state.toggleTaskComplete)
  const deleteTask = useWorkNestStore((state) => state.deleteTask)
  const restoreTask = useWorkNestStore((state) => state.restoreTask)
  const duplicateTask = useWorkNestStore((state) => state.duplicateTask)
  const addSubtask = useWorkNestStore((state) => state.addSubtask)
  const toggleSubtask = useWorkNestStore((state) => state.toggleSubtask)
  const deleteSubtask = useWorkNestStore((state) => state.deleteSubtask)
  const addTaskComment = useWorkNestStore((state) => state.addTaskComment)
  const updateTaskComment = useWorkNestStore((state) => state.updateTaskComment)
  const deleteTaskComment = useWorkNestStore((state) => state.deleteTaskComment)
  const toggleTaskCommentResolved = useWorkNestStore((state) => state.toggleTaskCommentResolved)
  const addTaskAttachment = useWorkNestStore((state) => state.addTaskAttachment)
  const removeTaskAttachment = useWorkNestStore((state) => state.removeTaskAttachment)
  const addTaskToMyDay = useWorkNestStore((state) => state.addTaskToMyDay)
  const removeTaskFromMyDay = useWorkNestStore((state) => state.removeTaskFromMyDay)

  const task = useMemo(() => tasks.find((item) => item.id === taskDetailId) ?? null, [tasks, taskDetailId])
  const project = useMemo(() => projects.find((item) => item.id === task?.projectId) ?? null, [projects, task?.projectId])
  const workspace = useMemo(() => workspaces.find((item) => item.id === task?.workspaceId) ?? null, [workspaces, task?.workspaceId])
  const members = useMemo(() => {
    if (!workspace) return []
    return workspace.members.map((member) => users.get(member.userId)).filter((user): user is NonNullable<typeof user> => Boolean(user))
  }, [workspace, users])

  const [titleDraft, setTitleDraft] = useState('')
  const [descriptionDraft, setDescriptionDraft] = useState('')
  const [labelDraft, setLabelDraft] = useState('')
  const [subtaskDraft, setSubtaskDraft] = useState('')
  const [subtaskError, setSubtaskError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [assigneeOpen, setAssigneeOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const taskId = task?.id
  useEffect(() => {
    if (!taskId) return
    const current = useWorkNestStore.getState().data.tasks.find((item) => item.id === taskId)
    setTitleDraft(current?.title ?? '')
    setDescriptionDraft(current?.description ?? '')
    setLabelDraft('')
    setSubtaskDraft('')
    setSubtaskError(null)
    setAssigneeOpen(false)
  }, [taskId])

  useEffect(() => {
    if (taskDetailId && !task) closeTask()
  }, [taskDetailId, task, closeTask])

  if (!task) {
    return (
      <Modal open={false} onOpenChange={() => closeTask()} title="Task details" side="right" size="xl">
        <span />
      </Modal>
    )
  }

  const subtaskProgress = getSubtaskProgress(task)
  const subtaskPercent = subtaskProgress.total > 0 ? (subtaskProgress.done / subtaskProgress.total) * 100 : 0
  const link = `/app/projects/${task.projectId}/board?task=${task.id}`

  const commitTitle = () => {
    const next = titleDraft.trim()
    if (!next) {
      setTitleDraft(task.title)
      return
    }
    if (next !== task.title) updateTask(task.id, { title: next })
  }

  const commitDescription = () => {
    if (descriptionDraft.trim() !== task.description) {
      updateTask(task.id, { description: descriptionDraft })
    }
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    }
    if (event.key === 'Escape') {
      setTitleDraft(task.title)
      event.currentTarget.blur()
    }
  }

  const toggleAssignee = (userId: string) => {
    const next = task.assigneeIds.includes(userId)
      ? task.assigneeIds.filter((id) => id !== userId)
      : [...task.assigneeIds, userId]
    updateTask(task.id, { assigneeIds: next })
  }

  const addLabel = (raw: string) => {
    const label = raw.trim().toLowerCase().replace(/^#/, '')
    if (!label || task.labels.includes(label)) {
      setLabelDraft('')
      return
    }
    if (task.labels.length >= 12) {
      toast.info('A task can have up to 12 labels.')
      return
    }
    updateTask(task.id, { labels: [...task.labels, label] })
    setLabelDraft('')
  }

  const handleAddSubtask = (event: FormEvent) => {
    event.preventDefault()
    const title = subtaskDraft.trim()
    if (!title) {
      setSubtaskError('Enter a subtask first.')
      return
    }
    if (title.length > 160) {
      setSubtaskError('Keep subtasks under 160 characters.')
      return
    }
    addSubtask(task.id, title)
    setSubtaskDraft('')
    setSubtaskError(null)
  }

  const handleDelete = () => {
    const removed = deleteTask(task.id)
    setDeleteOpen(false)
    closeTask()
    if (removed) {
      toast.success('Task deleted', {
        action: {
          label: 'Undo',
          onClick: () => restoreTask(removed),
        },
      })
    }
  }

  const handleDuplicate = () => {
    const newId = duplicateTask(task.id)
    if (newId) {
      toast.success('Task duplicated')
      openTask(newId)
    }
  }

  const handleMyDay = () => {
    if (task.isInMyDay) {
      removeTaskFromMyDay(task.id)
      toast.success('Removed from My Day')
    } else if (addTaskToMyDay(task.id)) {
      toast.success('Added to My Day')
    } else {
      toast.info('Completed tasks stay out of My Day. Reopen the task first.')
    }
  }

  return (
    <>
      <Modal
        open
        onOpenChange={(open) => {
          if (!open) closeTask()
        }}
        title={task.title}
        side="right"
        size="xl"
        hideHeader
        showClose={false}
        bodyClassName="p-0"
      >
        <div className="sticky top-0 z-20 border-b border-line bg-surface/95 px-5 pb-4 pt-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-faint">
              {project ? (
                <Link
                  to={`/app/projects/${project.id}/overview`}
                  onClick={closeTask}
                  className="inline-flex min-w-0 items-center gap-1.5 truncate transition-colors hover:text-ink"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                  <span className="truncate">{project.name}</span>
                </Link>
              ) : null}
              <span aria-hidden="true">/</span>
              <span className="shrink-0">Task</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant={task.isInMyDay ? 'soft' : 'ghost'}
                size="sm"
                onClick={handleMyDay}
                aria-pressed={Boolean(task.isInMyDay)}
              >
                <Sun className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{task.isInMyDay ? 'In My Day' : 'Add to My Day'}</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="More task actions">
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={handleDuplicate}>
                    <Copy aria-hidden="true" />
                    Duplicate task
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigator.clipboard?.writeText(`${window.location.origin}${link}`).then(() => toast.success('Task link copied')).catch(() => toast.error('Could not copy the link'))}>
                    <Link2 aria-hidden="true" />
                    Copy task link
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onSelect={() => setDeleteOpen(true)}>
                    <Trash2 aria-hidden="true" />
                    Delete task
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon-sm" onClick={closeTask} aria-label="Close task details">
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-3">
            <div className="pt-1">
              <Checkbox
                checked={task.status === 'done'}
                onCheckedChange={() => {
                  const nextStatus = toggleTaskComplete(task.id)
                  if (nextStatus === 'done') toast.success('Task completed')
                }}
                ariaLabel={task.status === 'done' ? 'Reopen task' : 'Mark task complete'}
              />
            </div>
            <div className="min-w-0 flex-1">
              <input
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={handleTitleKeyDown}
                aria-label="Task title"
                maxLength={200}
                className={`w-full rounded-[8px] bg-transparent px-1.5 py-1 text-[1.22rem] font-extrabold leading-snug tracking-[-0.025em] text-ink outline-none transition-colors hover:bg-muted/60 focus:bg-raised focus:ring-2 focus:ring-[var(--wn-focus)] ${
                  task.status === 'done' ? 'text-faint line-through decoration-2' : ''
                }`}
              />
              <div className="mt-1 flex flex-wrap items-center gap-2 pl-1.5 text-[0.7rem] text-faint">
                <Badge tone={task.status === 'done' ? 'success' : 'accent'}>{TASK_STATUS_META[task.status].label}</Badge>
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="size-3" aria-hidden="true" />
                  Updated {formatRelativeTime(task.updatedAt)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-7 px-5 py-5 sm:px-6 sm:py-6">
          <section aria-label="Task properties">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="wn-label" htmlFor="task-detail-status">
                  Status
                </label>
                <SimpleSelect
                  value={task.status}
                  onValueChange={(value) => {
                    updateTask(task.id, { status: value as TaskStatus })
                    if (value === 'done') toast.success('Task completed')
                  }}
                  options={statusOptions}
                  ariaLabel="Task status"
                />
              </div>
              <div>
                <label className="wn-label" htmlFor="task-detail-priority">
                  Priority
                </label>
                <SimpleSelect
                  value={task.priority}
                  onValueChange={(value) => updateTask(task.id, { priority: value as Priority })}
                  options={priorityOptions}
                  ariaLabel="Task priority"
                />
              </div>
              <div>
                <label className="wn-label" htmlFor="task-detail-due">
                  Due date
                </label>
                <div className="flex gap-1.5">
                  <Input
                    id="task-detail-due"
                    type="date"
                    value={toDateInputValue(task.dueDate)}
                    onChange={(event) => updateTask(task.id, { dueDate: fromDateInputValue(event.target.value) })}
                    className="min-w-0"
                  />
                  {task.dueDate ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => updateTask(task.id, { dueDate: null })}
                      aria-label="Clear due date"
                      title="Clear due date"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <div>
                <span className="wn-label">Assignees</span>
                <Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex h-10 w-full items-center justify-between gap-2 rounded-[10px] border border-line-strong bg-raised px-3 text-left text-sm outline-none transition-colors hover:border-[color-mix(in_srgb,var(--wn-line-strong)_65%,var(--wn-ink))] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--wn-accent)_20%,transparent)]"
                    >
                      <span className="sr-only">Change assignees: </span>
                      {task.assigneeIds.length > 0 ? (
                        <span className="flex min-w-0 items-center gap-2">
                          <AvatarStack
                            users={task.assigneeIds.map((id) => users.get(id)).filter((user): user is NonNullable<typeof user> => Boolean(user))}
                            max={3}
                            size="sm"
                          />
                          <span className="truncate text-xs font-semibold text-ink-soft">
                            {task.assigneeIds.length === 1 ? users.get(task.assigneeIds[0])?.name : `${task.assigneeIds.length} assigned`}
                          </span>
                        </span>
                      ) : (
                        <span className="text-faint">Unassigned</span>
                      )}
                      <ChevronDown className="size-4 shrink-0 text-faint" aria-hidden="true" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[270px] p-2" align="start">
                    <p className="px-2 pb-1.5 pt-1 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-faint">
                      Workspace members
                    </p>
                    <div className="space-y-0.5">
                      {members.map((member) => {
                        const selected = task.assigneeIds.includes(member.id)
                        return (
                          <button
                            key={member.id}
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={selected}
                            onClick={() => toggleAssignee(member.id)}
                            className="flex w-full items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-left transition-colors hover:bg-muted"
                          >
                            <Avatar name={member.name} color={member.color} initials={member.initials} size="sm" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-bold text-ink">{member.name}</span>
                              <span className="block truncate text-[0.66rem] text-faint">{member.jobTitle}</span>
                            </span>
                            <span
                              className={`flex size-4 items-center justify-center rounded-[5px] border ${
                                selected ? 'border-accent bg-accent text-accent-contrast' : 'border-line-strong text-transparent'
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="size-3" strokeWidth={3} />
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="mt-4">
              <span className="wn-label">Labels</span>
              <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-line-strong bg-raised p-1.5">
                {task.labels.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pl-2.5 pr-1 text-[0.72rem] font-semibold text-ink-soft"
                  >
                    {label}
                    <button
                      type="button"
                      onClick={() => updateTask(task.id, { labels: task.labels.filter((item) => item !== label) })}
                      className="inline-flex size-5 items-center justify-center rounded-full text-faint hover:bg-line hover:text-ink"
                      aria-label={`Remove label ${label}`}
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  value={labelDraft}
                  onChange={(event) => setLabelDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ',') {
                      event.preventDefault()
                      addLabel(labelDraft)
                    }
                    if (event.key === 'Backspace' && !labelDraft && task.labels.length > 0) {
                      updateTask(task.id, { labels: task.labels.slice(0, -1) })
                    }
                  }}
                  onBlur={() => {
                    if (labelDraft.trim()) addLabel(labelDraft)
                  }}
                  placeholder={task.labels.length === 0 ? 'Add a label and press Enter…' : 'Add another…'}
                  aria-label="Add a label"
                  className="min-w-[130px] flex-1 bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-faint"
                  maxLength={30}
                />
              </div>
              {task.labels.length < 6 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TASK_LABEL_SUGGESTIONS.filter((suggestion) => !task.labels.includes(suggestion))
                    .slice(0, 5)
                    .map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => addLabel(suggestion)}
                        className="rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[0.68rem] font-semibold text-faint transition-colors hover:border-accent hover:text-accent-ink"
                      >
                        + {suggestion}
                      </button>
                    ))}
                </div>
              ) : null}
            </div>
          </section>

          <section aria-label="Description">
            <SectionLabel icon={<FileText />}>Description</SectionLabel>
            <Textarea
              value={descriptionDraft}
              onChange={(event) => setDescriptionDraft(event.target.value)}
              onBlur={commitDescription}
              placeholder="Add context, links and what done looks like…"
              className="min-h-[112px] text-sm leading-relaxed"
              aria-label="Task description"
            />
            <p className="mt-1.5 text-[0.7rem] text-faint">Saved when you click away. Everyone in the project can read it.</p>
          </section>

          <section aria-label="Subtasks">
            <SectionLabel
              icon={<ListChecks />}
              aside={
                subtaskProgress.total > 0 ? (
                  <span className="text-[0.72rem] font-bold text-faint tabular">
                    {subtaskProgress.done}/{subtaskProgress.total} done
                  </span>
                ) : null
              }
            >
              Subtasks
            </SectionLabel>
            {subtaskProgress.total > 0 ? (
              <ProgressBar value={subtaskPercent} className="mb-3" label="Subtask progress" barClassName={subtaskPercent === 100 ? 'bg-success' : undefined} />
            ) : null}
            {task.subtasks.length > 0 ? (
              <ul className="mb-3 space-y-1.5">
                {task.subtasks.map((subtask) => (
                  <li
                    key={subtask.id}
                    className="group flex items-center gap-2.5 rounded-[10px] border border-line bg-raised px-3 py-2"
                  >
                    <Checkbox
                      checked={subtask.completed}
                      onCheckedChange={() => toggleSubtask(task.id, subtask.id)}
                      ariaLabel={subtask.completed ? `Mark “${subtask.title}” incomplete` : `Complete “${subtask.title}”`}
                    />
                    <span className={`min-w-0 flex-1 text-sm ${subtask.completed ? 'text-faint line-through' : 'text-ink-soft'}`}>
                      {subtask.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteSubtask(task.id, subtask.id)}
                      className="inline-flex size-7 items-center justify-center rounded-[7px] text-faint opacity-60 transition-colors hover:bg-danger-soft hover:text-danger group-hover:opacity-100"
                      aria-label={`Delete subtask “${subtask.title}”`}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <form onSubmit={handleAddSubtask} noValidate>
              <div className="flex gap-2">
                <Input
                  value={subtaskDraft}
                  onChange={(event) => {
                    setSubtaskDraft(event.target.value)
                    if (subtaskError) setSubtaskError(null)
                  }}
                  placeholder="Break this task into a smaller step…"
                  aria-label="New subtask"
                  aria-invalid={Boolean(subtaskError)}
                  aria-describedby={describedBy('new-subtask', subtaskError)}
                  id="new-subtask"
                  maxLength={180}
                />
                <Button type="submit" variant="secondary" className="shrink-0">
                  <CirclePlus className="size-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
              {subtaskError ? (
                <span id="new-subtask-error" className="wn-field-error">
                  {subtaskError}
                </span>
              ) : null}
            </form>
          </section>

          <section aria-label="Attachments">
            <SectionLabel
              icon={<Paperclip />}
              aside={
                <Button variant="ghost" size="xs" onClick={() => fileInputRef.current?.click()}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add file
                </Button>
              }
            >
              Attachments
            </SectionLabel>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="sr-only"
              aria-label="Choose files to reference"
              onChange={(event) => {
                const files = event.target.files
                if (!files) return
                for (const file of Array.from(files)) {
                  addTaskAttachment(task.id, { name: file.name, size: file.size, mimeType: file.type })
                }
                if (files.length > 0) toast.success(`${files.length} local file reference${files.length === 1 ? '' : 's'} added`)
                event.target.value = ''
              }}
            />
            {task.attachments.length > 0 ? (
              <ul className="space-y-1.5">
                {task.attachments.map((attachment) => (
                  <li key={attachment.id} className="flex items-center gap-3 rounded-[10px] border border-line bg-raised px-3 py-2">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-muted text-faint">
                      <FileText className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-ink">{attachment.name}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.66rem] text-faint">
                        {formatBytes(attachment.size)}
                        <Badge tone={attachment.source === 'demo' ? 'neutral' : 'info'}>
                          {attachment.source === 'demo' ? 'Demo file' : 'Local reference'}
                        </Badge>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeTaskAttachment(task.id, attachment.id)}
                      className="inline-flex size-7 items-center justify-center rounded-[7px] text-faint transition-colors hover:bg-danger-soft hover:text-danger"
                      aria-label={`Remove attachment ${attachment.name}`}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[10px] border border-dashed border-line-strong px-3.5 py-3 text-xs leading-relaxed text-faint">
                No attachments yet. Drop in a reference to keep the task grounded.
              </p>
            )}
            <p className="mt-2 text-[0.68rem] leading-relaxed text-faint">
              This frontend-only demo stores file names and sizes, not file contents. Nothing is uploaded anywhere.
            </p>
          </section>

          <section aria-label="Comments">
            <SectionLabel icon={<UserRound />}>Comments ({task.comments.length})</SectionLabel>
            {currentUserId ? (
              <CommentsPanel
                comments={task.comments}
                currentUserId={currentUserId}
                users={users}
                members={members}
                onAdd={(body, parentId) => addTaskComment(task.id, body, parentId)}
                onEdit={(commentId, body) => updateTaskComment(task.id, commentId, body)}
                onDelete={(commentId) => deleteTaskComment(task.id, commentId)}
                onToggleResolve={(commentId) => toggleTaskCommentResolved(task.id, commentId)}
              />
            ) : null}
          </section>

          <section aria-label="Task activity">
            <SectionLabel icon={<Clock3 />}>Activity</SectionLabel>
            <ol className="space-y-3">
              {[...task.history].reverse().slice(0, 12).map((entry) => {
                const actor = users.get(entry.actorId)
                return (
                  <li key={entry.id} className="flex items-start gap-2.5 text-xs">
                    <Avatar
                      name={actor?.name ?? 'Someone'}
                      color={actor?.color ?? '#6f7973'}
                      initials={actor?.initials}
                      size="xs"
                    />
                    <p className="min-w-0 flex-1 leading-relaxed text-faint">
                      <strong className="font-semibold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {entry.message}
                    </p>
                    <time className="shrink-0 text-[0.66rem] text-faint" dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
                      {formatRelativeTime(entry.createdAt)}
                    </time>
                  </li>
                )
              })}
            </ol>
            <div className="mt-4 grid gap-1.5 rounded-[11px] bg-muted/60 px-3.5 py-3 text-[0.7rem] text-faint sm:grid-cols-2">
              <span>Created {formatDateTime(task.createdAt)}</span>
              <span className="sm:text-right">Last updated {formatDateTime(task.updatedAt)}</span>
              <span className="inline-flex items-center gap-1.5">
                <FolderKanban className="size-3" aria-hidden="true" />
                {project?.name ?? 'Unknown project'}
              </span>
              <span className="sm:text-right">Due {formatShortDate(task.dueDate)}</span>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this task?"
        description={`“${task.title}” and its subtasks, comments and attachment references will be removed from the project.`}
        confirmLabel="Delete task"
        destructive
        onConfirm={handleDelete}
      />
    </>
  )
}
