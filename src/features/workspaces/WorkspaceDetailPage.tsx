import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  FolderKanban,
  Pencil,
  Plus,
  Settings,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import type { WorkspaceRole } from '@/types/domain'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { SimpleSelect } from '@/components/ui/select'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { ProjectCard } from '@/features/projects/ProjectCard'
import { WorkspaceFormModal } from '@/features/workspaces/WorkspaceFormModal'
import { useActiveWorkspace, useCurrentUser, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { WORKSPACE_ROLE_ORDER } from '@/lib/domain/constants'
import { formatRelativeTime } from '@/lib/utils'

const ROLE_OPTIONS = WORKSPACE_ROLE_ORDER.map((role) => ({ value: role, label: role }))

export default function WorkspaceDetailPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const users = useUserMap()
  const data = useWorkNestStore((state) => state.data)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)
  const addWorkspaceMember = useWorkNestStore((state) => state.addWorkspaceMember)
  const updateWorkspaceMemberRole = useWorkNestStore((state) => state.updateWorkspaceMemberRole)
  const removeWorkspaceMember = useWorkNestStore((state) => state.removeWorkspaceMember)
  const deleteWorkspace = useWorkNestStore((state) => state.deleteWorkspace)

  const [editOpen, setEditOpen] = useState(false)
  const [addMemberId, setAddMemberId] = useState('none')
  const [addRole, setAddRole] = useState<WorkspaceRole>('Member')
  const [memberError, setMemberError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  const currentMember = workspace?.members.find((member) => member.userId === currentUser?.id)
  const canManage = Boolean(currentMember && (currentMember.role === 'Owner' || currentMember.role === 'Admin'))
  const isOwner = Boolean(workspace && currentUser && workspace.ownerId === currentUser.id)

  const projects = useMemo(() => data.projects.filter((project) => project.workspaceId === workspaceId), [data.projects, workspaceId])
  const tasks = useMemo(() => data.tasks.filter((task) => task.workspaceId === workspaceId), [data.tasks, workspaceId])
  const documents = useMemo(() => data.documents.filter((document) => document.workspaceId === workspaceId), [data.documents, workspaceId])
  const boards = useMemo(() => data.whiteboards.filter((board) => board.workspaceId === workspaceId), [data.whiteboards, workspaceId])
  const maps = useMemo(() => data.mindMaps.filter((map) => map.workspaceId === workspaceId), [data.mindMaps, workspaceId])
  const activities = useMemo(
    () =>
      data.activities
        .filter((activity) => activity.workspaceId === workspaceId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8),
    [data.activities, workspaceId],
  )

  if (!workspace || !currentMember) {
    return (
      <EmptyState
        icon={<FolderKanban />}
        title="Workspace not found"
        description="This workspace may have been removed, or your demo profile is not a member. Open your workspace list to continue."
        action={
          <Button asChild>
            <Link to="/app/workspaces">Back to workspaces</Link>
          </Button>
        }
        className="mt-10"
      />
    )
  }

  const members = workspace.members.map((member) => ({ member, user: users.get(member.userId) })).filter((item): item is { member: typeof workspace.members[number]; user: NonNullable<ReturnType<typeof users.get>> } => Boolean(item.user))
  const memberIds = new Set(workspace.members.map((member) => member.userId))
  const availableUsers = data.users.filter((user) => !memberIds.has(user.id))
  const addableOptions = [
    { value: 'none', label: availableUsers.length > 0 ? 'Choose a demo profile…' : 'Everyone is already here' },
    ...availableUsers.map((user) => ({ value: user.id, label: `${user.name} · ${user.jobTitle}` })),
  ]

  const handleAddMember = (event: FormEvent) => {
    event.preventDefault()
    if (addMemberId === 'none') {
      setMemberError('Choose a demo profile to add to this workspace.')
      return
    }
    const added = addWorkspaceMember(workspace.id, addMemberId, addRole)
    if (!added) {
      setMemberError('That person could not be added. They may already be a member.')
      return
    }
    const user = users.get(addMemberId)
    toast.success(`${user?.name ?? 'Member'} added as ${addRole}`)
    setAddMemberId('none')
    setAddRole('Member')
    setMemberError(null)
  }

  const handleDelete = () => {
    const deleted = deleteWorkspace(workspace.id)
    setDeleteOpen(false)
    if (deleted) {
      toast.success(`${workspace.name} deleted`)
      navigate('/app')
    } else {
      toast.error('This workspace could not be deleted. Keep at least one workspace and use its owner profile.')
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <Link to="/app/workspaces" className="inline-flex items-center gap-1.5 text-xs font-semibold text-faint transition-colors hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All workspaces
      </Link>

      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <WorkspaceGlyph icon={workspace.icon} color={workspace.color} size="lg" className="size-14 rounded-[16px] [&_svg]:size-6" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.55rem] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[1.8rem]">{workspace.name}</h1>
                {workspace.id === activeWorkspace?.id ? <Badge tone="accent">Active workspace</Badge> : null}
                <Badge tone="outline">Your role: {currentMember.role}</Badge>
              </div>
              <p className="mt-2 max-w-[68ch] text-pretty text-sm leading-relaxed text-faint">{workspace.description || 'No description yet.'}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-faint">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" aria-hidden="true" />
                  {workspace.members.length} member{workspace.members.length === 1 ? '' : 's'}
                </span>
                <span>Created {formatRelativeTime(workspace.createdAt)}</span>
                <span>Updated {formatRelativeTime(workspace.updatedAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {workspace.id !== activeWorkspace?.id ? (
              <Button
                onClick={() => {
                  setActiveWorkspace(workspace.id)
                  navigate('/app')
                }}
              >
                Switch to workspace
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link to="/app">Open dashboard</Link>
              </Button>
            )}
            {canManage ? (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" aria-hidden="true" />
                Edit workspace
              </Button>
            ) : null}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 sm:grid-cols-6">
          {[
            ['Projects', projects.length],
            ['Tasks', tasks.length],
            ['Documents', documents.length],
            ['Whiteboards', boards.length],
            ['Mind maps', maps.length],
            ['Members', workspace.members.length],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-[12px] bg-surface px-3 py-3">
              <dt className="text-[0.64rem] font-semibold text-faint">{label}</dt>
              <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
        <div className="min-w-0 space-y-5">
          <section aria-label="Workspace projects">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[0.98rem] font-bold text-ink">Projects in this workspace</h2>
                <p className="mt-0.5 text-xs text-faint">Each project has its own board, list, calendar, documents, whiteboards and mind maps.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/projects">All projects</Link>
              </Button>
            </div>
            {projects.length === 0 ? (
              <EmptyState
                icon={<FolderKanban />}
                title="No projects here yet"
                description="Create a project or use a template to fill this workspace with real work."
                action={
                  <Button asChild size="sm">
                    <Link to="/app/projects?new=1">New project</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {projects.map((project) => (
                  <ProjectCard key={project.id} project={project} tasks={tasks} users={users} />
                ))}
              </div>
            )}
          </section>

          <section className="surface-card p-5" aria-label="Workspace activity">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold text-ink">Recent workspace activity</h2>
                <p className="mt-0.5 text-xs text-faint">Scoped to {workspace.name} only.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/activity">View all</Link>
              </Button>
            </div>
            {activities.length === 0 ? (
              <p className="mt-4 text-xs text-faint">No activity yet. Create or edit something in this workspace to see it here.</p>
            ) : (
              <ol className="mt-4 space-y-3.5">
                {activities.map((activity) => {
                  const actor = users.get(activity.actorId)
                  return (
                    <li key={activity.id} className="flex items-start gap-2.5">
                      <Avatar name={actor?.name ?? 'Someone'} color={actor?.color ?? '#6f7973'} initials={actor?.initials} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-relaxed text-faint">
                          <strong className="font-bold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {activity.verb}{' '}
                          <span className="font-semibold text-ink">{activity.entityTitle}</span>
                        </p>
                        <p className="mt-0.5 text-[0.66rem] text-faint">{formatRelativeTime(activity.createdAt)}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <section className="surface-card p-5" aria-label="Workspace members">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold text-ink">Members</h2>
                <p className="mt-0.5 text-xs text-faint">Demo profiles with access to this workspace.</p>
              </div>
              <AvatarStack users={members.map((item) => item.user)} max={4} size="sm" />
            </div>

            <ul className="mt-4 space-y-2.5">
              {members.map(({ member, user }) => (
                <li key={member.userId} className="flex items-center gap-2.5 rounded-[11px] border border-line bg-raised px-3 py-2.5">
                  <Avatar name={user.name} color={user.color} initials={user.initials} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-bold text-ink">
                      {user.name}
                      {member.role === 'Owner' ? <Crown className="size-3 text-warning" aria-label="Workspace owner" /> : null}
                    </p>
                    <p className="truncate text-[0.66rem] text-faint">{user.jobTitle}</p>
                  </div>
                  {canManage && member.role !== 'Owner' && member.userId !== currentUser?.id ? (
                    <>
                      <div className="w-[104px]">
                        <SimpleSelect
                          value={member.role}
                          onValueChange={(value) => {
                            updateWorkspaceMemberRole(workspace.id, member.userId, value as WorkspaceRole)
                            toast.success(`${user.name.split(' ')[0]} is now ${value}`)
                          }}
                          options={ROLE_OPTIONS}
                          ariaLabel={`Role for ${user.name}`}
                          className="h-8 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (removeWorkspaceMember(workspace.id, member.userId)) toast.success(`${user.name} removed from ${workspace.name}`)
                          else toast.error('The workspace owner cannot be removed.')
                        }}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-danger-soft hover:text-danger"
                        aria-label={`Remove ${user.name} from workspace`}
                      >
                        <UserMinus className="size-3.5" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <Badge tone="outline">{member.role}</Badge>
                  )}
                </li>
              ))}
            </ul>

            {canManage ? (
              <form onSubmit={handleAddMember} className="mt-4 border-t border-line pt-4" noValidate>
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  Add a demo profile
                </p>
                <div className="space-y-2">
                  <SimpleSelect value={addMemberId} onValueChange={(value) => { setAddMemberId(value); setMemberError(null) }} options={addableOptions} ariaLabel="Demo profile to add" />
                  <div className="flex gap-2">
                    <div className="w-[112px]">
                      <SimpleSelect value={addRole} onValueChange={(value) => setAddRole(value as WorkspaceRole)} options={ROLE_OPTIONS.filter((option) => option.value !== 'Owner')} ariaLabel="Role for the new member" />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" className="flex-1" disabled={addableOptions.length === 1}>
                      <Plus className="size-3.5" aria-hidden="true" />
                      Add member
                    </Button>
                  </div>
                </div>
                {memberError ? <p className="wn-field-error">{memberError}</p> : null}
                <p className="mt-2 text-[0.66rem] leading-relaxed text-faint">Adding someone here lets them open this workspace when signed in as that demo profile. They are not notified outside this browser.</p>
              </form>
            ) : (
              <p className="mt-3 rounded-[10px] bg-surface px-3 py-2.5 text-[0.68rem] leading-relaxed text-faint">
                Only workspace owners and admins can change members or workspace settings in this demo.
              </p>
            )}
          </section>

          <section className="surface-card p-5">
            <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
              <Settings className="size-4 text-accent" aria-hidden="true" />
              Workspace details
            </h2>
            <dl className="mt-3.5 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Owner</dt>
                <dd className="font-semibold text-ink-soft">{users.get(workspace.ownerId)?.name ?? 'Unknown'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Type</dt>
                <dd className="font-semibold text-ink-soft">{workspace.isSample ? 'Sample workspace' : 'Custom workspace'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Workspace ID</dt>
                <dd className="max-w-[150px] truncate font-mono text-[0.68rem] text-faint">{workspace.id}</dd>
              </div>
            </dl>
            <Button asChild variant="ghost" size="sm" className="mt-3 w-full">
              <Link to="/app/settings?tab=data">Export or import workspace data</Link>
            </Button>
          </section>

          {isOwner && data.workspaces.length > 1 ? (
            <section className="rounded-[16px] border border-[color-mix(in_srgb,var(--wn-danger)_30%,var(--wn-line))] bg-danger-soft/50 p-5">
              <h2 className="text-[0.9rem] font-bold text-danger">Danger zone</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                Deleting this workspace removes its projects, tasks, documents, boards, mind maps, events, habits and activity from this browser. This cannot be undone.
              </p>
              <Button variant="danger" size="sm" className="mt-4" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" aria-hidden="true" />
                Delete workspace
              </Button>
            </section>
          ) : null}
        </div>
      </div>

      <WorkspaceFormModal open={editOpen} onOpenChange={setEditOpen} workspace={workspace} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${workspace.name}?`}
        description="Every project, task, document, whiteboard, mind map, event and activity in this workspace will be removed from this browser."
        confirmLabel="Delete workspace"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
