import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Star,
  Trash2,
} from 'lucide-react'
import type { JSONContent } from '@tiptap/core'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/menu'
import { SimpleSelect } from '@/components/ui/select'
import { CommentsPanel } from '@/components/shared/CommentsPanel'
import { TiptapEditor } from '@/features/documents/TiptapEditor'
import { useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import type { Document } from '@/types/domain'
import { getDocumentStats, richTextToMarkdown } from '@/lib/content/richText'
import {
  clearDocumentDraft,
  loadDocumentDraft,
  saveDocumentDraft,
} from '@/lib/persistence/localState'
import { getLoadedPersistenceDb, loadPersistenceDb } from '@/lib/persistence/dbClient'
import { cn, downloadTextFile, formatRelativeTime, slugify } from '@/lib/utils'

const TITLE_AUTOSAVE_MS = 500
const BODY_AUTOSAVE_MS = 650

function DocumentEditor({ document }: { document: Document }) {
  const navigate = useNavigate()
  const users = useUserMap()
  const documents = useWorkNestStore((state) => state.data.documents)
  const projects = useWorkNestStore((state) => state.data.projects)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const updateDocument = useWorkNestStore((state) => state.updateDocument)
  const deleteDocument = useWorkNestStore((state) => state.deleteDocument)
  const restoreDocument = useWorkNestStore((state) => state.restoreDocument)
  const duplicateDocument = useWorkNestStore((state) => state.duplicateDocument)
  const toggleFavorite = useWorkNestStore((state) => state.toggleDocumentFavorite)
  const addComment = useWorkNestStore((state) => state.addDocumentComment)
  const updateComment = useWorkNestStore((state) => state.updateDocumentComment)
  const deleteComment = useWorkNestStore((state) => state.deleteDocumentComment)
  const toggleResolved = useWorkNestStore((state) => state.toggleDocumentCommentResolved)

  const [initialDraft] = useState(() => {
    const journal = loadDocumentDraft(document.id, document.updatedAt)
    if (!journal) return null
    return {
      title: journal.title.trim() || document.title,
      content: journal.content ?? document.content,
      plainText: journal.plainText ?? document.plainText,
    }
  })
  const [titleDraft, setTitleDraft] = useState(initialDraft?.title ?? document.title)
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [stats, setStats] = useState(() => getDocumentStats(initialDraft?.plainText ?? document.plainText))

  const pendingRef = useRef<{ content: JSONContent; plainText: string } | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const titleTimerRef = useRef<number | null>(null)
  const titleDraftRef = useRef(initialDraft?.title ?? document.title)
  const savedTitleRef = useRef(document.title)
  const mountedRef = useRef(true)

  const workspace = workspaces.find((item) => item.id === document.workspaceId)
  const project = projects.find((item) => item.id === document.projectId)
  const editor = users.get(document.updatedBy)
  const members = useMemo(
    () =>
      (workspace?.members.map((member) => users.get(member.userId)) ?? []).filter(
        (user): user is NonNullable<typeof user> => Boolean(user),
      ),
    [workspace, users],
  )
  const folderOptions = useMemo(() => {
    const folders = new Set(documents.filter((item) => item.workspaceId === document.workspaceId).map((item) => item.folder))
    folders.add(document.folder)
    folders.add('General')
    return Array.from(folders)
      .sort()
      .map((folder) => ({ value: folder, label: folder }))
  }, [documents, document.workspaceId, document.folder])

  const persistTitle = useCallback(
    (options: { silent?: boolean; revertIfEmpty?: boolean } = {}) => {
      if (titleTimerRef.current !== null) {
        window.clearTimeout(titleTimerRef.current)
        titleTimerRef.current = null
      }
      const next = titleDraftRef.current.trim()
      if (!next) {
        if (options.revertIfEmpty) {
          titleDraftRef.current = savedTitleRef.current
          if (mountedRef.current) setTitleDraft(savedTitleRef.current)
        }
        return false
      }
      if (next === savedTitleRef.current) return false
      savedTitleRef.current = next
      updateDocument(document.id, { title: next }, { silent: options.silent })
      return true
    },
    [document.id, updateDocument],
  )

  const persistPending = useCallback(
    (updateIndicator = true) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      const pending = pendingRef.current
      if (pending) {
        pendingRef.current = null
        updateDocument(document.id, { content: pending.content, plainText: pending.plainText }, { silent: true })
      }
      if (updateIndicator && mountedRef.current) setSaveState('saved')
    },
    [document.id, updateDocument],
  )

  const flushAll = useCallback(
    (updateIndicator = true) => {
      persistTitle({ silent: true })
      persistPending(false)
      if (updateIndicator && mountedRef.current) setSaveState('saved')
    },
    [persistPending, persistTitle],
  )

  const handleEditorChange = useCallback(
    (content: JSONContent, plainText: string) => {
      pendingRef.current = { content, plainText }
      if (mountedRef.current) {
        setStats(getDocumentStats(plainText))
        setSaveState('saving')
      }
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = window.setTimeout(() => persistPending(true), BODY_AUTOSAVE_MS)
    },
    [persistPending],
  )

  // Flush the latest drafts when switching documents or leaving the editor, and
  // apply a journaled draft when IndexedDB did not get to commit before a reload.
  useEffect(() => {
    mountedRef.current = true
    if (initialDraft) {
      const patch: { title?: string; content: JSONContent; plainText: string } = {
        content: initialDraft.content,
        plainText: initialDraft.plainText,
      }
      const nextTitle = initialDraft.title.trim()
      if (nextTitle && nextTitle !== savedTitleRef.current) {
        savedTitleRef.current = nextTitle
        patch.title = nextTitle
      }
      updateDocument(document.id, patch, { silent: true })
      clearDocumentDraft(document.id)
    }
    return () => {
      mountedRef.current = false
      flushAll(false)
    }
  }, [document.id, flushAll, initialDraft, updateDocument])

  // A reload or tab close must not drop the last keystrokes that are still debounced.
  // A synchronous journal covers the case where the async IndexedDB put is interrupted,
  // and the snapshot is also saved directly because sibling pagehide listeners may run first.
  useEffect(() => {
    const flushBeforeExit = () => {
      const liveDocument = useWorkNestStore.getState().data.documents.find((item) => item.id === document.id)
      const pending = pendingRef.current
      saveDocumentDraft({
        documentId: document.id,
        baseUpdatedAt: liveDocument?.updatedAt ?? document.updatedAt,
        title: titleDraftRef.current,
        content: pending?.content ?? liveDocument?.content ?? document.content,
        plainText: pending?.plainText ?? liveDocument?.plainText ?? document.plainText,
      })
      flushAll(false)
      const snapshot = useWorkNestStore.getState()
      if (snapshot.currentUserId) {
        const loaded = getLoadedPersistenceDb()
        if (loaded) {
          void loaded.saveAppData(snapshot.data).catch(() => undefined)
        } else {
          void loadPersistenceDb()
            .then(({ saveAppData }) => saveAppData(snapshot.data))
            .catch(() => undefined)
        }
      }
    }
    const handleVisibility = () => {
      if (window.document.visibilityState === 'hidden') flushBeforeExit()
    }
    window.addEventListener('pagehide', flushBeforeExit)
    window.document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('pagehide', flushBeforeExit)
      window.document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [document, flushAll])

  const commitTitle = () => {
    persistTitle({ revertIfEmpty: true, silent: false })
    setSaveState('saved')
  }

  const exportContent = (kind: 'markdown' | 'json') => {
    const content = pendingRef.current?.content ?? document.content
    const title = titleDraftRef.current.trim() || document.title
    flushAll(true)
    const baseName = slugify(title) || 'worknest-document'
    if (kind === 'markdown') {
      const markdown = `# ${title}\n\n${richTextToMarkdown(content)}\n`
      downloadTextFile(`${baseName}.md`, markdown, 'text/markdown;charset=utf-8')
    } else {
      downloadTextFile(
        `${baseName}.json`,
        JSON.stringify({ format: 'worknest.document', version: 1, exportedAt: new Date().toISOString(), title, folder: document.folder, content }, null, 2),
        'application/json;charset=utf-8',
      )
    }
    toast.success(`Exported ${kind === 'markdown' ? 'Markdown' : 'JSON'}`)
  }

  const handleDelete = () => {
    flushAll(false)
    const removed = deleteDocument(document.id)
    setDeleteOpen(false)
    navigate('/app/documents')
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/app/documents">
            <ArrowLeft className="size-4" aria-hidden="true" />
            All documents
          </Link>
        </Button>
        <div className="flex items-center gap-2 text-xs font-medium text-faint" role="status" aria-live="polite">
          {saveState === 'saving' ? (
            <>
              <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
              Saving…
            </>
          ) : (
            <>
              <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
              Saved locally
            </>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
          <header className="border-b border-line px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.11em] text-faint">
                  Document · in {document.folder}
                </p>
                <input
                  value={titleDraft}
                  onChange={(event) => {
                    const nextTitle = event.target.value
                    titleDraftRef.current = nextTitle
                    setTitleDraft(nextTitle)
                    setSaveState('saving')
                    if (titleTimerRef.current !== null) window.clearTimeout(titleTimerRef.current)
                    titleTimerRef.current = window.setTimeout(() => {
                      titleTimerRef.current = null
                      persistTitle({ silent: true })
                      if (mountedRef.current && titleDraftRef.current.trim()) setSaveState('saved')
                    }, TITLE_AUTOSAVE_MS)
                  }}
                  onBlur={() => {
                    commitTitle()
                    setSaveState('saved')
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      event.currentTarget.blur()
                    }
                    if (event.key === 'Escape') {
                      if (titleTimerRef.current !== null) {
                        window.clearTimeout(titleTimerRef.current)
                        titleTimerRef.current = null
                      }
                      titleDraftRef.current = savedTitleRef.current
                      setTitleDraft(savedTitleRef.current)
                      setSaveState('saved')
                      event.currentTarget.blur()
                    }
                  }}
                  aria-label="Document title"
                  maxLength={160}
                  className="mt-2 w-full rounded-[8px] bg-transparent px-1 py-0.5 font-display text-[1.7rem] font-semibold leading-tight tracking-[-0.025em] text-ink outline-none transition-colors hover:bg-muted/50 focus:bg-raised focus:ring-2 focus:ring-[var(--wn-focus)] sm:text-[2.05rem]"
                />
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => toggleFavorite(document.id)}
                  aria-label={document.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  aria-pressed={document.isFavorite}
                  title={document.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  className={cn(document.isFavorite && 'bg-warning-soft text-warning hover:bg-warning-soft hover:text-warning')}
                >
                  <Star className={cn('size-4', document.isFavorite && 'fill-current')} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    flushAll(false)
                    const id = duplicateDocument(document.id)
                    if (id) {
                      toast.success('Document duplicated')
                      navigate(`/app/documents/${id}`)
                    }
                  }}
                  aria-label="Duplicate document"
                  title="Duplicate document"
                >
                  <Copy className="size-4" aria-hidden="true" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="sm">
                      <Download className="size-3.5" aria-hidden="true" />
                      Export
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => exportContent('markdown')}>
                      Export as Markdown (.md)
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => exportContent('json')}>
                      Export as JSON (.json)
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDeleteOpen(true)}
                  aria-label="Delete document"
                  title="Delete document"
                  className="text-faint hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.72rem] text-faint">
              <div className="w-[138px]">
                <SimpleSelect
                  value={document.folder}
                  onValueChange={(value) => updateDocument(document.id, { folder: value }, { silent: true })}
                  options={folderOptions}
                  ariaLabel="Move to folder"
                  className="h-8 text-xs"
                />
              </div>
              {project ? (
                <Link
                  to={`/app/projects/${project.id}/overview`}
                  className="inline-flex min-h-6 items-center gap-1.5 rounded-[4px] py-0.5 font-semibold transition-colors hover:text-ink"
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                  {project.name}
                </Link>
              ) : (
                <Badge tone="outline">Workspace document</Badge>
              )}
              <span className="inline-flex items-center gap-1.5">
                {editor ? <Avatar name={editor.name} color={editor.color} initials={editor.initials} size="xs" /> : null}
                {editor?.name.split(' ')[0] ?? 'Someone'} edited {formatRelativeTime(document.updatedAt)}
              </span>
              <span className="tabular">{stats.words} words</span>
              <span className="tabular">{stats.characters} characters</span>
              <span>{stats.readMinutes} min read</span>
            </div>
          </header>

          <div className="px-5 py-6 sm:px-8 sm:py-8">
            <TiptapEditor
              initialContent={initialDraft?.content ?? document.content}
              onChange={handleEditorChange}
              documentTitle={titleDraft || document.title}
            />
          </div>
        </article>

        <aside className="min-w-0" aria-label="Document comments">
          <div className="rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5 xl:sticky xl:top-[84px] xl:max-h-[calc(100dvh-108px)] xl:overflow-y-auto">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-[9px] bg-accent-soft text-accent-ink">
                <MessageSquare className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold tracking-[-0.015em] text-ink">Comments</h2>
                <p className="text-[0.68rem] text-faint">
                  {document.comments.length} thread{document.comments.length === 1 ? '' : 's'} on this document
                </p>
              </div>
            </div>
            <p className="mt-3 rounded-[10px] bg-muted/60 px-3 py-2.5 text-[0.7rem] leading-relaxed text-faint">
              Discuss context here without interrupting the draft. Use @ to mention a workspace member; they will see it in
              their notifications.
            </p>
            <div className="mt-4">
              {currentUserId ? (
                <CommentsPanel
                  comments={document.comments}
                  currentUserId={currentUserId}
                  users={users}
                  members={members}
                  onAdd={(body, parentId) => addComment(document.id, body, parentId)}
                  onEdit={(commentId, body) => updateComment(document.id, commentId, body)}
                  onDelete={(commentId) => deleteComment(document.id, commentId)}
                  onToggleResolve={(commentId) => toggleResolved(document.id, commentId)}
                  placeholder="Leave feedback or ask a question…"
                  emptyMessage="No comments on this document yet. Leave a question, a suggestion or a decision to revisit."
                />
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this document?"
        description={`“${document.title}” and its comments will be removed. You can undo immediately after deleting.`}
        confirmLabel="Delete document"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}

export default function DocumentEditorPage() {
  const { documentId } = useParams<{ documentId: string }>()
  const documents = useWorkNestStore((state) => state.data.documents)
  const document = documents.find((item) => item.id === documentId)

  if (!document) {
    return (
      <EmptyState
        icon={<FileText />}
        title="Document not found"
        description="This document may have been deleted or belongs to another workspace. Open the document library to find what you need."
        action={
          <Button asChild>
            <Link to="/app/documents">Back to documents</Link>
          </Button>
        }
        className="mt-10"
      />
    )
  }

  return <DocumentEditor key={document.id} document={document} />
}
