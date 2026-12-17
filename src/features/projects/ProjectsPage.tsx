import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProjectCard } from '@/features/projects/ProjectCard'
import { ProjectFormModal } from '@/features/projects/ProjectFormModal'
import { useActiveWorkspace, useUserMap, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { PROJECT_STATUS_META, PROJECT_STATUS_ORDER } from '@/lib/domain/constants'
import { cn } from '@/lib/utils'

export default function ProjectsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const tasks = useWorkNestStore((state) => state.data.tasks)

  const [createOpen, setCreateOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sort, setSort] = useState<'updated' | 'due' | 'priority' | 'name'>('updated')

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return projects
      .filter((project) => {
        if (statusFilter !== 'all' && project.status !== statusFilter) return false
        if (term && !`${project.name} ${project.description}`.toLowerCase().includes(term)) return false
        return true
      })
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name)
        if (sort === 'due') {
          if (!a.dueDate && !b.dueDate) return 0
          if (!a.dueDate) return 1
          if (!b.dueDate) return -1
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
        }
        if (sort === 'priority') {
          const order = { urgent: 0, high: 1, medium: 2, low: 3 }
          return order[a.priority] - order[b.priority]
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
  }, [projects, query, statusFilter, sort])

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: projects.length }
    for (const status of PROJECT_STATUS_ORDER) counts[status] = projects.filter((project) => project.status === status).length
    return counts
  }, [projects])

  const activeCount = projects.filter((project) => project.status === 'active' || project.status === 'at-risk').length

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Projects"
        description="Every project shares one task collection with the dashboard, calendar and My Day — update a task once and every view follows."
        meta={
          <>
            <span>{activeWorkspace?.name}</span>
            <span aria-hidden="true">·</span>
            <span>{activeCount} active</span>
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            New project
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
          {(['all', ...PROJECT_STATUS_ORDER] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              aria-pressed={statusFilter === status}
              className={cn(
                'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[9px] px-2.5 text-xs font-semibold transition-colors',
                statusFilter === status ? 'bg-accent-soft text-accent-ink' : 'text-faint hover:bg-muted hover:text-ink',
              )}
            >
              {status === 'all' ? 'All' : PROJECT_STATUS_META[status].label}
              <span className="rounded-full bg-raised/80 px-1.5 py-0.5 text-[0.62rem] tabular">{statusCounts[status] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects…"
              aria-label="Search projects"
              className="h-9 pl-9 text-xs"
            />
          </div>
          <label htmlFor="project-sort" className="sr-only">
            Sort projects
          </label>
          <select
            id="project-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
            className="wn-select-native h-9 w-auto py-1.5 text-xs font-semibold"
          >
            <option value="updated">Recently updated</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title={projects.length === 0 ? 'This workspace has no projects yet' : 'No projects match these filters'}
          description={
            projects.length === 0
              ? 'Create a blank project or start from a sprint, launch plan, research study or another template.'
              : 'Try another status or search term. Clearing filters reveals all projects in this workspace.'
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New project
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} tasks={tasks} users={users} />
          ))}
        </div>
      )}

      <ProjectFormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(projectId) => navigate(`/app/projects/${projectId}/overview`)}
      />
    </div>
  )
}
