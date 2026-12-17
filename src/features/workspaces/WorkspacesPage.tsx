import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, FolderKanban, Plus, Users } from 'lucide-react'
import { AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { WorkspaceFormModal } from '@/features/workspaces/WorkspaceFormModal'
import { useCurrentUser, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { formatRelativeTime } from '@/lib/utils'

export default function WorkspacesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentUser = useCurrentUser()
  const users = useUserMap()
  const data = useWorkNestStore((state) => state.data)
  const activeWorkspaceId = useWorkNestStore((state) => state.activeWorkspaceId)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const workspaces = useMemo(() => {
    if (!currentUser) return []
    return data.workspaces.filter((workspace) => workspace.members.some((member) => member.userId === currentUser.id))
  }, [data.workspaces, currentUser])

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Workspaces"
        description="Each workspace keeps its own projects, tasks, documents, boards, mind maps and activity. Switch context without mixing work."
        meta={
          <>
            <span>{workspaces.length} workspace{workspaces.length === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>Owner and admin controls in workspace overview</span>
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            New workspace
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((workspace) => {
          const member = workspace.members.find((item) => item.userId === currentUser?.id)
          const members = workspace.members.map((item) => users.get(item.userId)).filter((user): user is NonNullable<typeof user> => Boolean(user))
          const projects = data.projects.filter((project) => project.workspaceId === workspace.id)
          const activeProjects = projects.filter((project) => project.status === 'active' || project.status === 'at-risk').length
          const tasks = data.tasks.filter((task) => task.workspaceId === workspace.id)
          const isActive = workspace.id === activeWorkspaceId
          return (
            <article key={workspace.id} className="surface-card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <WorkspaceGlyph icon={workspace.icon} color={workspace.color} size="lg" />
                <div className="flex flex-wrap justify-end gap-1.5">
                  {isActive ? (
                    <Badge tone="accent">
                      <Check className="size-3" aria-hidden="true" />
                      Active
                    </Badge>
                  ) : null}
                  <Badge tone="outline">{member?.role ?? 'Guest'}</Badge>
                </div>
              </div>
              <h2 className="mt-3.5 text-[1.05rem] font-extrabold tracking-[-0.025em] text-ink">{workspace.name}</h2>
              <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-xs leading-relaxed text-faint">{workspace.description}</p>

              <dl className="mt-4 grid grid-cols-3 gap-2 rounded-[12px] bg-surface px-3 py-3 text-center">
                <div>
                  <dt className="text-[0.62rem] font-semibold text-faint">Projects</dt>
                  <dd className="mt-0.5 text-lg font-extrabold tracking-[-0.03em] text-ink tabular">{projects.length}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold text-faint">Active</dt>
                  <dd className="mt-0.5 text-lg font-extrabold tracking-[-0.03em] text-accent-ink tabular">{activeProjects}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold text-faint">Tasks</dt>
                  <dd className="mt-0.5 text-lg font-extrabold tracking-[-0.03em] text-ink tabular">{tasks.length}</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3">
                <AvatarStack users={members} max={4} size="sm" />
                <span className="text-[0.68rem] text-faint">Updated {formatRelativeTime(workspace.updatedAt)}</span>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-line pt-4">
                {isActive ? (
                  <Button asChild variant="secondary" size="sm" className="flex-1">
                    <Link to="/app">
                      Open dashboard
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setActiveWorkspace(workspace.id)
                      navigate('/app')
                    }}
                  >
                    Switch here
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link to={`/app/workspaces/${workspace.id}`}>Overview</Link>
                </Button>
              </div>
            </article>
          )
        })}
      </div>

      <section className="surface-card flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent-ink">
            <FolderKanban className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink">Need a fresh start?</h2>
            <p className="mt-0.5 max-w-[62ch] text-xs leading-relaxed text-faint">
              Create a blank workspace or start from a template such as a software sprint, university assignment, website launch, UX study or personal weekly planner.
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />
          New workspace
        </Button>
      </section>

      <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-faint">
        <Users className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
        Demo profiles share the same local browser data. A workspace role controls what the interface lets a profile manage;
        this is not production authorisation or secure multi-user access control.
      </div>

      <WorkspaceFormModal open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => navigate(`/app/workspaces/${id}`)} />
    </div>
  )
}
