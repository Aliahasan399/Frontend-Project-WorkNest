import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CheckSquare,
  FilePlus2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Network,
  Plus,
  Presentation,
  Settings,
  Star,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Priority, Project, ProjectStatus } from '@/types/domain'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, RingProgress } from '@/components/ui/feedback'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { ProjectBoard } from '@/features/projects/ProjectBoard'
import { TaskListView } from '@/features/projects/TaskListView'
import { CalendarWorkspace } from '@/features/calendar/CalendarWorkspace'
import { DocumentCreateModal } from '@/features/documents/DocumentCreateModal'
import { WhiteboardCreateModal } from '@/features/whiteboards/WhiteboardCreateModal'
import { MindMapCreateModal } from '@/features/mindmaps/MindMapCreateModal'
import { TaskFormModal } from '@/features/tasks/TaskFormModal'
import { useUserMap } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import {
  PRIORITY_META,
  PRIORITY_ORDER,
  PROJECT_COLORS,
  PROJECT_STATUS_META,
  PROJECT_STATUS_ORDER,
} from '@/lib/domain/constants'
import { calculateProjectProgress, getProjectTasks, getSubtaskProgress } from '@/lib/domain/tasks'
import { cn, formatRelativeTime, formatShortDate, fromDateInputValue, toDateInputValue } from '@/lib/utils'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'board', label: 'Board', icon: FolderKanban },
  { id: 'list', label: 'List', icon: ListChecks },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'docs', label: 'Documents', icon: FileText },
  { id: 'whiteboards', label: 'Whiteboards', icon: Presentation },
  { id: 'mindmaps', label: 'Mind maps', icon: Network },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

type TabId = (typeof TABS)[number]['id']

function ProjectSettingsPanel({
  project,
  workspaceId,
  onDeleted,
}: {
  project: Project
  workspaceId: string
  onDeleted: () => void
}) {
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const users = useWorkNestStore((state) => state.data.users)
  const updateProject = useWorkNestStore((state) => state.updateProject)
  const deleteProject = useWorkNestStore((state) => state.deleteProject)
  const restoreProject = useWorkNestStore((state) => state.restoreProject)
  const workspace = workspaces.find((item) => item.id === workspaceId)
  const members = useMemo(
    () =>
      (workspace?.members.map((member) => users.find((user) => user.id === member.userId)) ?? []).filter(
        (user): user is NonNullable<typeof user> => Boolean(user),
      ),
    [workspace, users],
  )

  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const [color, setColor] = useState(project.color)
  const [priority, setPriority] = useState<Priority>(project.priority)
  const [status, setStatus] = useState<ProjectStatus>(project.status)
  const [dueDate, setDueDate] = useState(toDateInputValue(project.dueDate))
  const [memberIds, setMemberIds] = useState<string[]>(project.memberIds)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    setName(project.name)
    setDescription(project.description)
    setColor(project.color)
    setPriority(project.priority)
    setStatus(project.status)
    setDueDate(toDateInputValue(project.dueDate))
    setMemberIds(project.memberIds)
    setError(null)
  }, [project.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      setError('Use at least 2 characters for the project name.')
      return
    }
    updateProject(project.id, {
      name,
      description,
      color,
      priority,
      status,
      dueDate: fromDateInputValue(dueDate),
      memberIds,
    })
    setError(null)
    toast.success('Project updated')
  }

  const handleDelete = () => {
    const snapshot = deleteProject(project.id)
    setDeleteOpen(false)
    onDeleted()
    if (snapshot) {
      toast.success('Project deleted', {
        action: { label: 'Undo', onClick: () => restoreProject(snapshot) },
      })
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={handleSave} noValidate className="surface-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-[0.98rem] font-bold text-ink">Project settings</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-faint">Update the project details everyone sees across boards, calendars and dashboards.</p>
        </div>
        <Field label="Project name" htmlFor="project-settings-name" error={error} required>
          <Input
            id="project-settings-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('project-settings-name', error)}
            maxLength={100}
          />
        </Field>
        <Field label="Description" htmlFor="project-settings-description">
          <Textarea id="project-settings-description" value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-[96px]" maxLength={1000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="project-settings-priority">
              Priority
            </label>
            <SimpleSelect
              value={priority}
              onValueChange={(value) => setPriority(value as Priority)}
              options={PRIORITY_ORDER.map((item) => ({ value: item, label: `${PRIORITY_META[item].label} priority` }))}
              ariaLabel="Project priority"
            />
          </div>
          <div>
            <label className="wn-label" htmlFor="project-settings-status">
              Status
            </label>
            <SimpleSelect
              value={status}
              onValueChange={(value) => setStatus(value as ProjectStatus)}
              options={PROJECT_STATUS_ORDER.map((item) => ({ value: item, label: PROJECT_STATUS_META[item].label }))}
              ariaLabel="Project status"
            />
          </div>
          <Field label="Target date" htmlFor="project-settings-due" hint="Leave empty for no deadline.">
            <Input id="project-settings-due" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </Field>
          <fieldset>
            <legend className="wn-label">Colour</legend>
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {PROJECT_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={cn(
                    'size-7 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-105',
                    color === swatch && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]',
                  )}
                  style={{ backgroundColor: swatch }}
                  aria-label={`Use project colour ${swatch}`}
                  aria-pressed={color === swatch}
                />
              ))}
            </div>
          </fieldset>
        </div>
        <fieldset>
          <legend className="wn-label">Project members</legend>
          <div className="flex flex-wrap gap-2">
            {members.map((member) => {
              const selected = memberIds.includes(member.id)
              return (
                <label
                  key={member.id}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-xs font-semibold transition-colors',
                    selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                  )}
                >
                  <Checkbox
                    checked={selected}
                    onCheckedChange={(checked) =>
                      setMemberIds((current) => (checked ? [...current, member.id] : current.filter((id) => id !== member.id)))
                    }
                    ariaLabel={`Include ${member.name} in the project`}
                    className="size-4"
                  />
                  <Avatar name={member.name} color={member.color} initials={member.initials} size="xs" className="ring-0" />
                  {member.name}
                </label>
              )
            })}
          </div>
        </fieldset>
        <div className="flex justify-end pt-1">
          <Button type="submit">Save changes</Button>
        </div>
      </form>

      <div className="space-y-5">
        <section className="surface-card p-5">
          <h2 className="text-[0.9rem] font-bold text-ink">Project summary</h2>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Created</dt>
              <dd className="font-semibold text-ink-soft">{formatShortDate(project.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Last updated</dt>
              <dd className="font-semibold text-ink-soft">{formatRelativeTime(project.updatedAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Project ID</dt>
              <dd className="max-w-[150px] truncate font-mono text-[0.68rem] text-faint">{project.id}</dd>
            </div>
          </dl>
        </section>
        <section className="rounded-[16px] border border-[color-mix(in_srgb,var(--wn-danger)_30%,var(--wn-line))] bg-danger-soft/50 p-5">
          <h2 className="text-[0.9rem] font-bold text-danger">Danger zone</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            Deleting this project removes its tasks, documents, whiteboards, mind maps and events from this workspace. The
            delete toast lets you undo immediately.
          </p>
          <Button variant="danger" size="sm" className="mt-4" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
            Delete project
          </Button>
        </section>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this project?"
        description={`“${project.name}” and everything inside it will be removed from ${workspace?.name ?? 'the workspace'}.`}
        confirmLabel="Delete project"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}

export default function ProjectPage() {
  const navigate = useNavigate()
  const { projectId, section } = useParams<{ projectId: string; section?: string }>()
  const userMap = useUserMap()
  const data = useWorkNestStore((state) => state.data)
  const openTask = useUiStore((state) => state.openTask)
  const toggleTaskComplete = useWorkNestStore((state) => state.toggleTaskComplete)
  const toggleFavorite = useWorkNestStore((state) => state.toggleDocumentFavorite)

  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [docModalOpen, setDocModalOpen] = useState(false)
  const [boardModalOpen, setBoardModalOpen] = useState(false)
  const [mapModalOpen, setMapModalOpen] = useState(false)

  const project = data.projects.find((item) => item.id === projectId)
  const workspace = data.workspaces.find((item) => item.id === project?.workspaceId)
  const documents = useMemo(
    () => (project ? data.documents.filter((document) => document.projectId === project.id).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()) : []),
    [data.documents, project],
  )
  const boards = useMemo(
    () => (project ? data.whiteboards.filter((board) => board.projectId === project.id).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()) : []),
    [data.whiteboards, project],
  )
  const maps = useMemo(
    () => (project ? data.mindMaps.filter((map) => map.projectId === project.id).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()) : []),
    [data.mindMaps, project],
  )
  const activities = useMemo(
    () => (project ? data.activities.filter((activity) => activity.projectId === project.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) : []),
    [data.activities, project],
  )

  if (!project || !workspace) {
    return (
      <EmptyState
        icon={<FolderKanban />}
        title="Project not found"
        description="This project may have been deleted or belongs to another workspace. Switch workspace or open the project list."
        action={
          <Button asChild>
            <Link to="/app/projects">Back to projects</Link>
          </Button>
        }
        className="mt-10"
      />
    )
  }

  const validSections: TabId[] = TABS.map((tab) => tab.id)
  const normalized = section === 'documents' ? 'docs' : section
  if (section && !validSections.includes(normalized as TabId)) {
    return <Navigate to={`/app/projects/${project.id}/overview`} replace />
  }
  const activeTab = (normalized as TabId | undefined) ?? 'overview'

  const projectTasks = getProjectTasks(data.tasks, project.id)
  const progress = calculateProjectProgress(projectTasks)
  const statusMeta = PROJECT_STATUS_META[project.status]
  const members = project.memberIds.map((id) => userMap.get(id)).filter((user): user is NonNullable<typeof user> => Boolean(user))
  const nextTasks = projectTasks
    .filter((task) => task.status !== 'done')
    .sort((a, b) => {
      const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER
      const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER
      return aDue - bDue
    })
    .slice(0, 5)

  const projectActivity = activities.slice(0, 5)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
        <Link to="/app/projects" className="inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Projects
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/app/workspaces/${workspace.id}`} className="font-semibold transition-colors hover:text-ink">
          {workspace.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate text-ink-soft">{project.name}</span>
      </div>

      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-[14px] text-white shadow-sm"
              style={{ backgroundColor: project.color }}
              aria-hidden="true"
            >
              <FolderKanban className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.55rem] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[1.8rem]">{project.name}</h1>
                <Badge tone="outline" className={cn('border-0', statusMeta.badge)}>
                  <span className={cn('size-1.5 rounded-full', statusMeta.dot)} aria-hidden="true" />
                  {statusMeta.label}
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-faint">
                  <span className={cn('size-1.5 rounded-full', PRIORITY_META[project.priority].dot)} aria-hidden="true" />
                  {PRIORITY_META[project.priority].label} priority
                </span>
              </div>
              <p className="mt-2 max-w-[70ch] text-pretty text-sm leading-relaxed text-faint">{project.description || 'No description yet. Add one in project settings.'}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-faint">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  {project.dueDate ? `Due ${formatShortDate(project.dueDate)}` : 'No target date'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckSquare className="size-3.5" aria-hidden="true" />
                  {projectTasks.filter((task) => task.status === 'done').length} of {projectTasks.length} tasks complete
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" aria-hidden="true" />
                  {members.length} team member{members.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-2.5">
              <RingProgress value={progress} size={50} stroke={5.5} label={`${project.name} progress`} />
              <div>
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.08em] text-faint">Progress</p>
                <p className="mt-0.5 text-xs font-semibold text-ink-soft">{projectTasks.length - projectTasks.filter((task) => task.status === 'done').length} tasks left</p>
              </div>
            </div>
            <Button onClick={() => setTaskFormOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New task
            </Button>
          </div>
        </div>

        <nav className="no-scrollbar mt-5 flex items-center gap-1 overflow-x-auto border-t border-line pt-4" aria-label="Project sections">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.id}
                to={`/app/projects/${project.id}/${tab.id}`}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[9px] px-3 text-xs font-semibold transition-colors',
                    isActive || (tab.id === 'overview' && !section) ? 'bg-accent-soft text-accent-ink' : 'text-faint hover:bg-muted hover:text-ink',
                  )
                }
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {tab.label}
              </NavLink>
            )
          })}
        </nav>
      </section>

      {activeTab === 'overview' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
          <div className="min-w-0 space-y-5">
            <section className="surface-card p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[0.95rem] font-bold text-ink">Next up</h2>
                  <p className="mt-0.5 text-xs text-faint">Open tasks ordered by due date. Complete one right here.</p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/app/projects/${project.id}/board`}>Open board</Link>
                </Button>
              </div>
              {nextTasks.length === 0 ? (
                <p className="mt-4 rounded-[12px] border border-dashed border-line-strong px-4 py-5 text-center text-xs text-faint">
                  No open tasks. Create the next piece of work or move a project to completed.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {nextTasks.map((task) => {
                    const subtasks = getSubtaskProgress(task)
                    return (
                      <li key={task.id} className="flex items-start gap-3 rounded-[12px] border border-line bg-raised px-3.5 py-3">
                        <Checkbox
                          checked={false}
                          onCheckedChange={() => {
                            const status = toggleTaskComplete(task.id)
                            if (status === 'done') toast.success('Task completed')
                          }}
                          ariaLabel={`Complete ${task.title}`}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <button type="button" onClick={() => openTask(task.id)} className="block max-w-full truncate text-left text-[0.85rem] font-bold text-ink hover:text-accent-ink">
                            {task.title}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[0.68rem] text-faint">
                            <Badge tone="outline" className={cn('border-0', PRIORITY_META[task.priority].badge)}>{PRIORITY_META[task.priority].label}</Badge>
                            <span>{task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}</span>
                            {subtasks.total > 0 ? <span>{subtasks.done}/{subtasks.total} subtasks</span> : null}
                            {task.assigneeIds[0] && userMap.get(task.assigneeIds[0]) ? (
                              <span className="inline-flex items-center gap-1">
                                <Avatar name={userMap.get(task.assigneeIds[0])!.name} color={userMap.get(task.assigneeIds[0])!.color} initials={userMap.get(task.assigneeIds[0])!.initials} size="xs" className="ring-0" />
                                {userMap.get(task.assigneeIds[0])!.name.split(' ')[0]}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="surface-card p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[0.95rem] font-bold text-ink">Recent project activity</h2>
                  <p className="mt-0.5 text-xs text-faint">Changes recorded against this project.</p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/app/projects/${project.id}/activity`}>View all</Link>
                </Button>
              </div>
              {projectActivity.length === 0 ? (
                <p className="mt-4 text-xs text-faint">No project-specific activity yet. Create or update a task to get started.</p>
              ) : (
                <ol className="mt-4 space-y-3">
                  {projectActivity.map((item) => {
                    const actor = userMap.get(item.actorId)
                    return (
                      <li key={item.id} className="flex items-start gap-2.5">
                        <Avatar name={actor?.name ?? 'Someone'} color={actor?.color ?? '#6f7973'} initials={actor?.initials} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs leading-relaxed text-faint">
                            <strong className="font-bold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {item.verb}{' '}
                            <span className="font-semibold text-ink">{item.entityTitle}</span>
                          </p>
                          <p className="mt-0.5 text-[0.66rem] text-faint">{formatRelativeTime(item.createdAt)}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          </div>

          <div className="space-y-5">
            <section className="surface-card p-5">
              <h2 className="text-[0.95rem] font-bold text-ink">Project workspace</h2>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Documents', value: documents.length, icon: FileText, to: `/app/projects/${project.id}/docs` },
                  { label: 'Whiteboards', value: boards.length, icon: Presentation, to: `/app/projects/${project.id}/whiteboards` },
                  { label: 'Mind maps', value: maps.length, icon: Network, to: `/app/projects/${project.id}/mindmaps` },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <Link key={item.label} to={item.to} className="rounded-[12px] border border-line bg-raised p-3 transition-colors hover:border-line-strong hover:bg-surface">
                      <Icon className="size-4 text-accent-ink" aria-hidden="true" />
                      <p className="mt-2 text-xl font-extrabold leading-none tracking-[-0.03em] text-ink tabular">{item.value}</p>
                      <p className="mt-1 text-[0.68rem] font-semibold text-faint">{item.label}</p>
                    </Link>
                  )
                })}
              </div>
              <div className="mt-4 space-y-1.5">
                {documents.slice(0, 3).map((document) => (
                  <Link key={document.id} to={`/app/documents/${document.id}`} className="flex items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-xs transition-colors hover:bg-muted">
                    <FileText className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
                    <span className="truncate font-semibold text-ink-soft">{document.title}</span>
                    <span className="ml-auto shrink-0 text-[0.66rem] text-faint">{formatRelativeTime(document.updatedAt)}</span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="surface-card p-5">
              <h2 className="text-[0.95rem] font-bold text-ink">Team</h2>
              <div className="mt-3">
                <AvatarStack users={members} max={6} size="md" />
              </div>
              <ul className="mt-4 space-y-2.5">
                {members.map((member) => (
                  <li key={member.id} className="flex items-center gap-2.5">
                    <Avatar name={member.name} color={member.color} initials={member.initials} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">{member.name}</p>
                      <p className="truncate text-[0.66rem] text-faint">{member.jobTitle}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Button asChild variant="ghost" size="sm" className="mt-4 w-full">
                <Link to={`/app/projects/${project.id}/settings`}>Manage project settings</Link>
              </Button>
            </section>

            <section className="surface-card p-5">
              <h2 className="text-[0.95rem] font-bold text-ink">Deadlines</h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-faint">Target date</dt>
                  <dd className="font-semibold text-ink-soft">{project.dueDate ? formatShortDate(project.dueDate) : 'Not set'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-faint">Open tasks</dt>
                  <dd className="font-semibold text-ink-soft tabular">{nextTasks.length >= 5 ? '5+' : nextTasks.length}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-faint">Overdue</dt>
                  <dd className="font-semibold text-danger tabular">
                    {projectTasks.filter((task) => task.status !== 'done' && task.dueDate && new Date(task.dueDate).getTime() < Date.now() - 86400000).length}
                  </dd>
                </div>
              </dl>
              <Button asChild variant="secondary" size="sm" className="mt-4 w-full">
                <Link to={`/app/projects/${project.id}/calendar`}>
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  Open project calendar
                </Link>
              </Button>
            </section>
          </div>
        </div>
      ) : null}

      {activeTab === 'board' ? <ProjectBoard project={project} workspaceId={workspace.id} /> : null}
      {activeTab === 'list' ? <TaskListView project={project} workspaceId={workspace.id} /> : null}
      {activeTab === 'calendar' ? <CalendarWorkspace lockedProjectId={project.id} /> : null}

      {activeTab === 'docs' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[0.98rem] font-bold text-ink">Project documents</h2>
              <p className="mt-0.5 text-xs text-faint">Briefs, research and decisions connected to {project.name}.</p>
            </div>
            <Button size="sm" onClick={() => setDocModalOpen(true)}>
              <FilePlus2 className="size-4" aria-hidden="true" />
              New document
            </Button>
          </div>
          {documents.length === 0 ? (
            <EmptyState
              icon={<FileText />}
              title="No documents in this project yet"
              description="Start a brief, meeting notes or a design document. You can choose a template in the next step."
              action={
                <Button onClick={() => setDocModalOpen(true)}>
                  <FilePlus2 className="size-4" aria-hidden="true" />
                  New document
                </Button>
              }
            />
          ) : (
            <div className="surface-card divide-y divide-line overflow-hidden">
              {documents.map((document) => {
                const editor = userMap.get(document.updatedBy)
                return (
                  <div key={document.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(document.id)}
                      className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]', document.isFavorite ? 'bg-warning-soft text-warning' : 'bg-muted text-faint hover:text-ink')}
                      aria-label={document.isFavorite ? `Remove ${document.title} from favorites` : `Favorite ${document.title}`}
                    >
                      <Star className={cn('size-4', document.isFavorite && 'fill-current')} aria-hidden="true" />
                    </button>
                    <Link to={`/app/documents/${document.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink hover:text-accent-ink">{document.title}</span>
                      <span className="mt-0.5 block truncate text-[0.68rem] text-faint">
                        {document.folder} · {editor?.name.split(' ')[0] ?? 'Someone'} updated {formatRelativeTime(document.updatedAt)}
                      </span>
                    </Link>
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/app/documents/${document.id}`}>Open</Link>
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === 'whiteboards' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[0.98rem] font-bold text-ink">Project whiteboards</h2>
              <p className="mt-0.5 text-xs text-faint">Think visually with sticky notes, shapes, connectors and live tab cursors.</p>
            </div>
            <Button size="sm" onClick={() => setBoardModalOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New whiteboard
            </Button>
          </div>
          {boards.length === 0 ? (
            <EmptyState
              icon={<Presentation />}
              title="No whiteboards in this project yet"
              description="Start blank or choose from brainstorming, weekly planning, architecture and retrospective templates."
              action={
                <Button onClick={() => setBoardModalOpen(true)}>
                  <Plus className="size-4" aria-hidden="true" />
                  New whiteboard
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {boards.map((board) => {
                const stickies = board.elements.filter((element) => element.type === 'sticky').slice(0, 3)
                return (
                  <Link key={board.id} to={`/app/whiteboards/${board.id}`} className="surface-card group p-4 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-float">
                    <div className="dot-grid relative flex h-28 items-center justify-center overflow-hidden rounded-[12px] border border-line bg-muted/60">
                      {stickies.length > 0 ? (
                        stickies.map((sticky, index) => (
                          <span
                            key={sticky.id}
                            className="absolute size-14 rounded-[5px] p-1.5 shadow-sm"
                            style={{
                              backgroundColor: sticky.color ?? '#f7e3a1',
                              left: `${28 + index * 26}%`,
                              top: `${18 + (index % 2) * 28}%`,
                              transform: `rotate(${index % 2 === 0 ? -5 : 4}deg)`,
                            }}
                          >
                            <span className="block h-1 w-4/5 rounded-full bg-black/20" />
                            <span className="mt-1 block h-1 w-3/5 rounded-full bg-black/10" />
                          </span>
                        ))
                      ) : (
                        <Presentation className="size-7 text-faint" aria-hidden="true" />
                      )}
                    </div>
                    <h3 className="mt-3.5 truncate text-[0.9rem] font-bold text-ink transition-colors group-hover:text-accent-ink">{board.title}</h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-faint">{board.description || 'Interactive whiteboard'}</p>
                    <p className="mt-2 text-[0.68rem] font-semibold text-faint">{board.elements.length} elements · updated {formatRelativeTime(board.updatedAt)}</p>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === 'mindmaps' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[0.98rem] font-bold text-ink">Project mind maps</h2>
              <p className="mt-0.5 text-xs text-faint">Break down roadmaps, architecture and problem-solving frameworks into branches.</p>
            </div>
            <Button size="sm" onClick={() => setMapModalOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New mind map
            </Button>
          </div>
          {maps.length === 0 ? (
            <EmptyState
              icon={<Network />}
              title="No mind maps in this project yet"
              description="Start with a blank structure or a learning roadmap, architecture, business plan or lifecycle template."
              action={
                <Button onClick={() => setMapModalOpen(true)}>
                  <Plus className="size-4" aria-hidden="true" />
                  New mind map
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {maps.map((map) => (
                <Link key={map.id} to={`/app/mindmaps/${map.id}`} className="surface-card group p-4 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-float">
                  <div className="dot-grid flex h-28 items-center justify-center gap-2 overflow-hidden rounded-[12px] border border-line bg-muted/60">
                    <span className="size-10 rounded-[10px] bg-accent text-[0.58rem] font-bold text-accent-contrast shadow-sm" />
                    <span className="h-px w-4 bg-line-strong" />
                    <span className="flex flex-col gap-1.5">
                      <span className="h-4 w-14 rounded-[5px] bg-raised shadow-sm" />
                      <span className="h-4 w-14 rounded-[5px] bg-raised shadow-sm" />
                      <span className="h-4 w-14 rounded-[5px] bg-raised shadow-sm" />
                    </span>
                  </div>
                  <h3 className="mt-3.5 truncate text-[0.9rem] font-bold text-ink transition-colors group-hover:text-accent-ink">{map.title}</h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-faint">{map.description || 'Interactive mind map'}</p>
                  <p className="mt-2 text-[0.68rem] font-semibold text-faint">{map.nodes.length} nodes · updated {formatRelativeTime(map.updatedAt)}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === 'activity' ? (
        <section className="surface-card p-5">
          <h2 className="text-[0.98rem] font-bold text-ink">Project activity</h2>
          <p className="mt-0.5 text-xs text-faint">Every recorded change in {project.name}, newest first.</p>
          {activities.length === 0 ? (
            <p className="mt-5 text-sm text-faint">No activity recorded yet. Create or edit a task, document or whiteboard to see it here.</p>
          ) : (
            <ol className="mt-5 space-y-4">
              {activities.map((item) => {
                const actor = userMap.get(item.actorId)
                return (
                  <li key={item.id} className="flex items-start gap-3">
                    <Avatar name={actor?.name ?? 'Someone'} color={actor?.color ?? '#6f7973'} initials={actor?.initials} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-relaxed text-faint">
                        <strong className="font-bold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {item.verb}{' '}
                        <span className="font-semibold text-ink">{item.entityTitle}</span>
                      </p>
                      <p className="mt-0.5 text-[0.68rem] text-faint">{formatRelativeTime(item.createdAt)}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      ) : null}

      {activeTab === 'settings' ? (
        <ProjectSettingsPanel project={project} workspaceId={workspace.id} onDeleted={() => navigate('/app/projects')} />
      ) : null}

      <TaskFormModal open={taskFormOpen} onOpenChange={setTaskFormOpen} projectId={project.id} onCreated={openTask} />
      <DocumentCreateModal open={docModalOpen} onOpenChange={setDocModalOpen} defaultProjectId={project.id} onCreated={(id) => navigate(`/app/documents/${id}`)} />
      <WhiteboardCreateModal open={boardModalOpen} onOpenChange={setBoardModalOpen} defaultProjectId={project.id} onCreated={(id) => navigate(`/app/whiteboards/${id}`)} />
      <MindMapCreateModal open={mapModalOpen} onOpenChange={setMapModalOpen} defaultProjectId={project.id} onCreated={(id) => navigate(`/app/mindmaps/${id}`)} />
    </div>
  )
}
