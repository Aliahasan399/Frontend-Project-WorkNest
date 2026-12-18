import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MoreHorizontal, Network, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu'
import { PageHeader } from '@/components/layout/PageHeader'
import { MindMapCreateModal } from '@/features/mindmaps/MindMapCreateModal'
import { useActiveWorkspace, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { formatRelativeTime } from '@/lib/utils'

const BRANCH_COLORS = ['#1b7a67', '#3558c7', '#7b4d8e', '#bd5631', '#8f5f10']

export default function MindMapsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const maps = useWorkNestStore((state) => state.data.mindMaps)
  const projects = useWorkNestStore((state) => state.data.projects)
  const deleteMindMap = useWorkNestStore((state) => state.deleteMindMap)
  const restoreMindMap = useWorkNestStore((state) => state.restoreMindMap)

  const [createOpen, setCreateOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string; count: number } | null>(null)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const workspaceMaps = useMemo(
    () =>
      maps
        .filter((map) => map.workspaceId === activeWorkspace?.id)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [maps, activeWorkspace?.id],
  )
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return term ? workspaceMaps.filter((map) => `${map.title} ${map.description}`.toLowerCase().includes(term)) : workspaceMaps
  }, [workspaceMaps, query])

  const handleDelete = () => {
    if (!deleteTarget) return
    const removed = deleteMindMap(deleteTarget.id)
    setDeleteTarget(null)
    if (removed) toast.success('Mind map deleted', { action: { label: 'Undo', onClick: () => restoreMindMap(removed) } })
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Mind maps"
        description="Turn complex ideas into clear branches. Add child ideas, connect branches, collapse them and drag nodes wherever they make sense."
        meta={
          <>
            <Badge tone="accent">Interactive trees</Badge>
            <span>{workspaceMaps.length} map{workspaceMaps.length === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{activeWorkspace?.name}</span>
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            New mind map
          </Button>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-[340px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search mind maps…" aria-label="Search mind maps" className="pl-9" />
        </div>
        <p className="text-xs leading-relaxed text-faint">Export any map as PNG or JSON from its editor.</p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Network />}
          title={workspaceMaps.length === 0 ? 'No mind maps in this workspace yet' : 'No mind maps match this search'}
          description={
            workspaceMaps.length === 0
              ? 'Start with a blank structure or choose a learning roadmap, website architecture, business plan, development lifecycle or problem-solving framework.'
              : 'Try a different search term to find the diagram you need.'
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New mind map
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((map) => {
            const project = projects.find((item) => item.id === map.projectId)
            const editor = users.get(map.updatedBy)
            const root = map.nodes.find((node) => node.id === map.rootId)
            const branches = map.nodes.filter((node) => node.parentId === map.rootId).slice(0, 3)
            return (
              <article key={map.id} className="surface-card group flex flex-col p-4">
                <Link to={`/app/mindmaps/${map.id}`} className="block outline-none focus-visible:rounded-[12px] focus-visible:ring-2 focus-visible:ring-[var(--wn-focus)]">
                  <div className="dot-grid flex h-36 items-center justify-center gap-2 overflow-hidden rounded-[12px] border border-line bg-muted/50">
                    <span
                      className="flex h-11 max-w-[86px] items-center justify-center rounded-[10px] px-2 text-center text-[0.58rem] font-bold leading-tight text-white shadow-sm"
                      style={{ backgroundColor: root?.color ?? BRANCH_COLORS[0] }}
                    >
                      <span className="line-clamp-2">{root?.text ?? 'Central idea'}</span>
                    </span>
                    <span className="h-px w-6 bg-line-strong" aria-hidden="true" />
                    <span className="flex flex-col gap-1.5">
                      {(branches.length > 0 ? branches : [null, null, null]).map((branch, index) => (
                        <span
                          key={branch?.id ?? index}
                          className="flex h-6 max-w-[110px] items-center gap-1.5 rounded-[7px] border border-line bg-raised px-2 text-[0.56rem] font-semibold text-ink-soft shadow-sm"
                        >
                          <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: branch?.color ?? BRANCH_COLORS[(index + 1) % BRANCH_COLORS.length] }} aria-hidden="true" />
                          <span className="truncate">{branch?.text ?? 'Branch'}</span>
                        </span>
                      ))}
                    </span>
                  </div>
                </Link>
                <div className="mt-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/app/mindmaps/${map.id}`} className="block truncate text-[0.95rem] font-bold tracking-[-0.015em] text-ink transition-colors hover:text-accent-ink">
                      {map.title}
                    </Link>
                    <p className="mt-0.5 line-clamp-1 text-xs text-faint">{map.description || 'Interactive mind map'}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${map.title}`}>
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem destructive onSelect={() => setDeleteTarget({ id: map.id, title: map.title, count: map.nodes.length })}>
                        <Trash2 aria-hidden="true" />
                        Delete mind map
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.68rem] text-faint">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 font-semibold">
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: project?.color ?? 'var(--wn-faint)' }} aria-hidden="true" />
                    {project?.name ?? 'Workspace diagram'}
                  </span>
                  <span>{map.nodes.length} nodes</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[0.68rem] text-faint">
                    {editor ? <Avatar name={editor.name} color={editor.color} initials={editor.initials} size="xs" /> : null}
                    <span className="truncate">{editor?.name.split(' ')[0] ?? 'Someone'} · {formatRelativeTime(map.updatedAt)}</span>
                  </span>
                  <Button asChild variant="secondary" size="xs">
                    <Link to={`/app/mindmaps/${map.id}`}>Open map</Link>
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <MindMapCreateModal open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => navigate(`/app/mindmaps/${id}`)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this mind map?"
        description={deleteTarget ? `“${deleteTarget.title}” and its ${deleteTarget.count} nodes will be removed. Undo is available from the toast.` : undefined}
        confirmLabel="Delete mind map"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
