import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Copy, FilePlus2, FileText, FolderOpen, MoreHorizontal, Search, Star, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { PageHeader } from '@/components/layout/PageHeader'
import { DocumentCreateModal } from '@/features/documents/DocumentCreateModal'
import { useActiveWorkspace, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { getDocumentStats } from '@/lib/content/richText'
import { cn, formatRelativeTime, truncate } from '@/lib/utils'

export default function DocumentsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const documents = useWorkNestStore((state) => state.data.documents)
  const projects = useWorkNestStore((state) => state.data.projects)
  const toggleFavorite = useWorkNestStore((state) => state.toggleDocumentFavorite)
  const duplicateDocument = useWorkNestStore((state) => state.duplicateDocument)
  const deleteDocument = useWorkNestStore((state) => state.deleteDocument)
  const restoreDocument = useWorkNestStore((state) => state.restoreDocument)

  const [createOpen, setCreateOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [folderFilter, setFolderFilter] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const workspaceDocs = useMemo(
    () =>
      documents
        .filter((document) => document.workspaceId === activeWorkspace?.id)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [documents, activeWorkspace?.id],
  )
  const folders = useMemo(() => Array.from(new Set(workspaceDocs.map((document) => document.folder))).sort(), [workspaceDocs])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return workspaceDocs.filter((document) => {
      if (folderFilter !== 'all' && document.folder !== folderFilter) return false
      if (favoritesOnly && !document.isFavorite) return false
      if (term && !`${document.title} ${document.plainText} ${document.folder}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [workspaceDocs, query, folderFilter, favoritesOnly])

  const handleDelete = () => {
    if (!deleteTarget) return
    const removed = deleteDocument(deleteTarget.id)
    setDeleteTarget(null)
    if (removed) {
      toast.success('Document deleted', {
        action: {
          label: 'Undo',
          onClick: () => restoreDocument(removed),
        },
      })
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Documents"
        description="A calm home for briefs, research notes, meeting decisions and technical documentation."
        meta={
          <>
            <Badge tone="accent">Rich text</Badge>
            <span>{workspaceDocs.length} document{workspaceDocs.length === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{folders.length} folder{folders.length === 1 ? '' : 's'}</span>
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <FilePlus2 className="size-4" aria-hidden="true" />
            New document
          </Button>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles and document text…"
            aria-label="Search documents"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="doc-folder-filter" className="sr-only">
            Filter by folder
          </label>
          <select
            id="doc-folder-filter"
            value={folderFilter}
            onChange={(event) => setFolderFilter(event.target.value)}
            className="wn-select-native w-auto min-w-[140px] py-1.5 text-xs font-semibold"
          >
            <option value="all">All folders</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFavoritesOnly((value) => !value)}
            aria-pressed={favoritesOnly}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition-colors',
              favoritesOnly ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:bg-muted',
            )}
          >
            <Star className={cn('size-3.5', favoritesOnly && 'fill-current')} aria-hidden="true" />
            Favorites
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={workspaceDocs.length === 0 ? 'No documents yet' : 'No documents match these filters'}
          description={
            workspaceDocs.length === 0
              ? 'Start with a blank page or a meeting notes, research or engineering design template.'
              : 'Clear the search or folder filter, or create a new document in this workspace.'
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <FilePlus2 className="size-4" aria-hidden="true" />
              New document
            </Button>
          }
        />
      ) : (
        <section className="surface-card overflow-hidden" aria-label="Documents list">
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_150px_130px_84px] gap-3 border-b border-line bg-surface px-5 py-2.5 text-[0.66rem] font-bold uppercase tracking-[0.09em] text-faint md:grid">
            <span>Document</span>
            <span>Folder</span>
            <span>Project</span>
            <span>Last edited</span>
            <span className="text-right">Actions</span>
          </div>
          <ul className="divide-y divide-line">
            {filtered.map((document) => {
              const editor = users.get(document.updatedBy)
              const project = projects.find((item) => item.id === document.projectId)
              const stats = getDocumentStats(document.plainText)
              return (
                <li key={document.id} className="group relative grid gap-3 px-4 py-4 transition-colors hover:bg-surface sm:px-5 md:grid-cols-[minmax(0,1fr)_150px_150px_130px_84px] md:items-center">
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(document.id)}
                      className={cn(
                        'mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] transition-colors',
                        document.isFavorite ? 'bg-warning-soft text-warning' : 'bg-muted text-faint hover:text-ink',
                      )}
                      aria-label={document.isFavorite ? `Remove ${document.title} from favorites` : `Add ${document.title} to favorites`}
                      aria-pressed={document.isFavorite}
                    >
                      <Star className={cn('size-4', document.isFavorite && 'fill-current')} aria-hidden="true" />
                    </button>
                    <div className="min-w-0">
                      <Link
                        to={`/app/documents/${document.id}`}
                        className="block truncate text-[0.9rem] font-bold text-ink outline-none transition-colors hover:text-accent-ink focus-visible:rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]"
                      >
                        {document.title}
                      </Link>
                      <p className="mt-1 line-clamp-1 text-xs text-faint">
                        {truncate(document.plainText.replace(/\s+/g, ' ').trim(), 110) || 'Empty document'}
                      </p>
                      <p className="mt-1 text-[0.68rem] text-faint tabular">
                        {stats.words} words · {stats.readMinutes} min read
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-faint md:block">
                    <FolderOpen className="size-3.5 md:hidden" aria-hidden="true" />
                    <Badge tone="neutral">{document.folder}</Badge>
                  </div>
                  <div className="truncate text-xs text-faint">
                    {project ? (
                      <Link to={`/app/projects/${project.id}/overview`} className="inline-flex items-center gap-1.5 font-semibold hover:text-ink">
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                        {project.name}
                      </Link>
                    ) : (
                      'Workspace'
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-faint">
                    {editor ? <Avatar name={editor.name} color={editor.color} initials={editor.initials} size="xs" /> : null}
                    <span>{formatRelativeTime(document.updatedAt)}</span>
                  </div>
                  <div className="absolute right-4 top-4 flex items-center gap-0.5 md:static md:justify-end">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${document.title}`}>
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => navigate(`/app/documents/${document.id}`)}>
                          <FileText aria-hidden="true" />
                          Open document
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            const newId = duplicateDocument(document.id)
                            if (newId) {
                              toast.success('Document duplicated')
                              navigate(`/app/documents/${newId}`)
                            }
                          }}
                        >
                          <Copy aria-hidden="true" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setDeleteTarget({ id: document.id, title: document.title })}>
                          <Trash2 aria-hidden="true" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <DocumentCreateModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(id) => navigate(`/app/documents/${id}`)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this document?"
        description={deleteTarget ? `“${deleteTarget.title}” and its comments will be removed from the workspace.` : undefined}
        confirmLabel="Delete document"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
