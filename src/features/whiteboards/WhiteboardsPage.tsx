import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Copy, MoreHorizontal, Plus, Presentation, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { PageHeader } from '@/components/layout/PageHeader'
import { WhiteboardCreateModal } from '@/features/whiteboards/WhiteboardCreateModal'
import { useActiveWorkspace, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn, formatRelativeTime } from '@/lib/utils'

export default function WhiteboardsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const boards = useWorkNestStore((state) => state.data.whiteboards)
  const projects = useWorkNestStore((state) => state.data.projects)
  const duplicateWhiteboard = useWorkNestStore((state) => state.duplicateWhiteboard)
  const deleteWhiteboard = useWorkNestStore((state) => state.deleteWhiteboard)
  const restoreWhiteboard = useWorkNestStore((state) => state.restoreWhiteboard)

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

  const workspaceBoards = useMemo(
    () =>
      boards
        .filter((board) => board.workspaceId === activeWorkspace?.id)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [boards, activeWorkspace?.id],
  )
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return term
      ? workspaceBoards.filter((board) => `${board.title} ${board.description}`.toLowerCase().includes(term))
      : workspaceBoards
  }, [workspaceBoards, query])

  const handleDelete = () => {
    if (!deleteTarget) return
    const removed = deleteWhiteboard(deleteTarget.id)
    setDeleteTarget(null)
    if (removed) toast.success('Whiteboard deleted', { action: { label: 'Undo', onClick: () => restoreWhiteboard(removed) } })
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Whiteboards"
        description="An infinite-style canvas for messy thinking: sticky notes, shapes, arrows, pen strokes and live cursors across browser tabs."
        meta={
          <>
            <Badge tone="accent">Real local tab sync</Badge>
            <span>{workspaceBoards.length} board{workspaceBoards.length === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{activeWorkspace?.name}</span>
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            New whiteboard
          </Button>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-[340px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search whiteboards…" aria-label="Search whiteboards" className="pl-9" />
        </div>
        <p className="text-xs leading-relaxed text-faint">
          Open a board in a second tab to see real-time local sync and live cursors. Demo participants are always labelled Preview.
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Presentation />}
          title={workspaceBoards.length === 0 ? 'No whiteboards in this workspace yet' : 'No boards match this search'}
          description={
            workspaceBoards.length === 0
              ? 'Start blank or choose from brainstorming, weekly planning, software architecture, user journey, retrospective and study planning templates.'
              : 'Try a different title or clear the search to see every board.'
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              New whiteboard
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((board) => {
            const project = projects.find((item) => item.id === board.projectId)
            const editor = users.get(board.updatedBy)
            const stickies = board.elements.filter((element) => element.type === 'sticky').slice(0, 3)
            return (
              <article key={board.id} className="surface-card group relative flex flex-col p-4">
                <Link to={`/app/whiteboards/${board.id}`} aria-label={`Open whiteboard: ${board.title}`} className="block rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--wn-focus)]">
                  <div className="dot-grid relative flex h-36 items-center justify-center overflow-hidden rounded-[12px] border border-line bg-[#f8f7f3]" aria-hidden="true">
                    {stickies.length > 0 ? (
                      stickies.map((sticky, index) => (
                        <span
                          key={sticky.id}
                          className="absolute size-16 rounded-[6px] p-2 shadow-sm"
                          style={{
                            backgroundColor: sticky.color ?? '#f7e3a1',
                            left: `${26 + index * 19}%`,
                            top: `${16 + (index % 2) * 30}%`,
                            transform: `rotate(${index % 2 === 0 ? -5 : 4}deg)`,
                          }}
                        >
                          <span className="block h-1.5 w-4/5 rounded-full bg-black/20" />
                          <span className="mt-1.5 block h-1.5 w-3/5 rounded-full bg-black/10" />
                        </span>
                      ))
                    ) : (
                      <span className="text-[0.7rem] font-semibold text-[#6b7771]">Blank canvas</span>
                    )}
                    {board.elements.some((element) => element.type === 'arrow') ? (
                      <span className="absolute bottom-4 left-1/2 h-0.5 w-16 -rotate-12 rounded-full bg-[#1b7a67]/50" aria-hidden="true" />
                    ) : null}
                  </div>
                </Link>
                <div className="mt-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/app/whiteboards/${board.id}`} className="block truncate text-[0.95rem] font-bold tracking-[-0.015em] text-ink transition-colors hover:text-accent-ink">
                      {board.title}
                    </Link>
                    <p className="mt-0.5 line-clamp-1 text-xs text-faint">{board.description || 'Interactive whiteboard'}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${board.title}`}>
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => {
                          const id = duplicateWhiteboard(board.id)
                          if (id) {
                            toast.success('Whiteboard duplicated')
                            navigate(`/app/whiteboards/${id}`)
                          }
                        }}
                      >
                        <Copy aria-hidden="true" />
                        Duplicate board
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem destructive onSelect={() => setDeleteTarget({ id: board.id, title: board.title, count: board.elements.length })}>
                        <Trash2 aria-hidden="true" />
                        Delete board
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.68rem] text-faint">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 font-semibold')}>
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: project?.color ?? 'var(--wn-faint)' }} aria-hidden="true" />
                    {project?.name ?? 'Workspace board'}
                  </span>
                  <span>{board.elements.length} elements</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[0.68rem] text-faint">
                    {editor ? <Avatar name={editor.name} color={editor.color} initials={editor.initials} size="xs" /> : null}
                    <span className="truncate">{editor?.name.split(' ')[0] ?? 'Someone'} · {formatRelativeTime(board.updatedAt)}</span>
                  </span>
                  <Button asChild variant="secondary" size="xs">
                    <Link to={`/app/whiteboards/${board.id}`}>Open board</Link>
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <WhiteboardCreateModal open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => navigate(`/app/whiteboards/${id}`)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this whiteboard?"
        description={deleteTarget ? `“${deleteTarget.title}” and its ${deleteTarget.count} elements will be removed. You can undo from the toast.` : undefined}
        confirmLabel="Delete whiteboard"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
