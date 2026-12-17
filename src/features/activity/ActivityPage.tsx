import { useMemo, useState } from 'react'
import { Activity, Search } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/layout/PageHeader'
import { useActiveWorkspace, useUserMap, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn, formatRelativeTime } from '@/lib/utils'

const ENTITY_OPTIONS = [
  { value: 'all', label: 'Everything' },
  { value: 'task', label: 'Tasks' },
  { value: 'project', label: 'Projects' },
  { value: 'document', label: 'Documents' },
  { value: 'whiteboard', label: 'Whiteboards' },
  { value: 'mindmap', label: 'Mind maps' },
  { value: 'comment', label: 'Comments' },
  { value: 'calendar', label: 'Calendar' },
  { value: 'habit', label: 'Habits' },
  { value: 'focus', label: 'Focus' },
]

export default function ActivityPage() {
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const activities = useWorkNestStore((state) => state.data.activities)
  const [query, setQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  const filtered = useMemo(() => {
    if (!activeWorkspace) return []
    const term = query.trim().toLowerCase()
    return activities
      .filter((item) => item.workspaceId === activeWorkspace.id)
      .filter((item) => projectFilter === 'all' || item.projectId === projectFilter)
      .filter((item) => typeFilter === 'all' || item.entityType === typeFilter)
      .filter((item) => {
        if (!term) return true
        const actor = users.get(item.actorId)
        return `${item.verb} ${item.entityTitle} ${actor?.name ?? ''}`.toLowerCase().includes(term)
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [activities, activeWorkspace, projectFilter, typeFilter, query, users])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>()
    for (const item of filtered) {
      const key = format(parseISO(item.createdAt), 'yyyy-MM-dd')
      map.set(key, [...(map.get(key) ?? []), item])
    }
    return Array.from(map.entries())
  }, [filtered])

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Activity"
        description="A transparent log of what changed in this workspace: tasks, documents, boards, deadlines, comments and focus sessions."
        meta={
          <>
            <Badge tone="accent">{activeWorkspace?.name}</Badge>
            <span>{filtered.length} event{filtered.length === 1 ? '' : 's'}</span>
          </>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1 lg:max-w-[300px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search activity…" aria-label="Search activity" className="h-9 pl-9 text-xs" />
        </div>
        <div className="flex flex-wrap gap-2">
          <label htmlFor="activity-project" className="sr-only">
            Filter by project
          </label>
          <select id="activity-project" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} className="wn-select-native h-9 w-auto min-w-[150px] py-1.5 text-xs font-semibold">
            <option value="all">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <label htmlFor="activity-type" className="sr-only">
            Filter by type
          </label>
          <select id="activity-type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="wn-select-native h-9 w-auto min-w-[140px] py-1.5 text-xs font-semibold">
            {ENTITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {(query || projectFilter !== 'all' || typeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setProjectFilter('all')
                setTypeFilter('all')
              }}
              className="h-9 rounded-[10px] px-3 text-xs font-semibold text-faint hover:bg-muted hover:text-ink"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Activity />}
          title={activities.some((item) => item.workspaceId === activeWorkspace?.id) ? 'No activity matches these filters' : 'No activity in this workspace yet'}
          description="Create a task, update a document, draw on a whiteboard or finish a focus session and the log will fill in automatically."
          action={
            query || projectFilter !== 'all' || typeFilter !== 'all' ? (
              <button
                type="button"
                className="text-sm font-semibold text-accent-ink hover:underline"
                onClick={() => {
                  setQuery('')
                  setProjectFilter('all')
                  setTypeFilter('all')
                }}
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([dayKey, items]) => (
            <section key={dayKey} aria-label={format(parseISO(dayKey), 'MMMM d, yyyy')}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-faint">
                  {format(parseISO(dayKey), 'EEEE, MMMM d')}
                </h2>
                <span className="h-px flex-1 bg-line" aria-hidden="true" />
                <span className="text-[0.68rem] font-semibold text-faint">{items.length} event{items.length === 1 ? '' : 's'}</span>
              </div>
              <ol className="surface-card divide-y divide-line overflow-hidden">
                {items.map((item) => {
                  const actor = users.get(item.actorId)
                  const project = projects.find((candidate) => candidate.id === item.projectId)
                  return (
                    <li key={item.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                      <Avatar name={actor?.name ?? 'Someone'} color={actor?.color ?? '#6f7973'} initials={actor?.initials} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-pretty text-sm leading-relaxed text-faint">
                          <strong className="font-bold text-ink-soft">{actor?.name ?? 'Someone'}</strong> {item.verb}{' '}
                          <span className="font-semibold text-ink">{item.entityTitle}</span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.68rem] text-faint">
                          <span>{formatRelativeTime(item.createdAt)}</span>
                          {project ? (
                            <Badge tone="outline" className={cn('gap-1')}>
                              <span className="size-1.5 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                              {project.name}
                            </Badge>
                          ) : null}
                          <Badge tone="neutral">{item.entityType}</Badge>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
