import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpRight,
  ArrowUpToLine,
  ChevronDown,
  Circle,
  Copy,
  Download,
  Eraser,
  Grid3X3,
  Hand,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Pencil,
  Redo2,
  RotateCcw,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { toast } from 'sonner'
import type { BoardElement, BoardPoint, Whiteboard } from '@/types/domain'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, Spinner } from '@/components/ui/feedback'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu'
import { SimpleSelect } from '@/components/ui/select'
import { WhiteboardCanvas } from '@/features/whiteboards/WhiteboardCanvas'
import type { DemoParticipant } from '@/features/whiteboards/DemoCursors'
import type { BoardCommitOptions, WhiteboardCanvasHandle, WhiteboardTool } from '@/features/whiteboards/types'
import { getCollaborationProvider } from '@/lib/collaboration'
import { useActiveWorkspace, useCurrentUser, usePreferences } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import {
  DEFAULT_ACCENT_STROKE,
  DEFAULT_SHAPE_STROKE,
  DEFAULT_STICKY_COLOR,
  areBoardElementsEqual,
  cloneElements,
  getElementBounds,
  removeElementsAndConnectors,
} from '@/lib/domain/board'
import { SHAPE_COLORS, STICKY_COLORS } from '@/lib/domain/constants'
import {
  exportWhiteboardJson,
  exportWhiteboardPng,
  exportWhiteboardSvg,
  parseWhiteboardImport,
} from '@/lib/export/whiteboard'
import { cn, isEditableTarget, truncate } from '@/lib/utils'

const TOOLS: Array<{ id: WhiteboardTool; label: string; shortcut: string; icon: typeof MousePointer2 }> = [
  { id: 'select', label: 'Select & move', shortcut: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Pan the canvas', shortcut: 'H', icon: Hand },
  { id: 'sticky', label: 'Sticky note', shortcut: 'S', icon: StickyNote },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: Square },
  { id: 'ellipse', label: 'Circle', shortcut: 'O', icon: Circle },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: ArrowUpRight },
  { id: 'connector', label: 'Connector — drag between elements', shortcut: 'C', icon: Link2 },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'pen', label: 'Pen', shortcut: 'P', icon: Pencil },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
]

const SHORTCUT_TO_TOOL: Record<string, WhiteboardTool> = {
  v: 'select',
  h: 'hand',
  s: 'sticky',
  t: 'text',
  r: 'rect',
  o: 'ellipse',
  a: 'arrow',
  c: 'connector',
  l: 'line',
  p: 'pen',
  e: 'eraser',
}

const STROKE_WIDTH_OPTIONS = [
  { value: '1.5', label: 'Thin · 1.5 px' },
  { value: '2.5', label: 'Medium · 2.5 px' },
  { value: '4', label: 'Bold · 4 px' },
  { value: '6', label: 'Heavy · 6 px' },
]
const FONT_SIZE_OPTIONS = [
  { value: '16', label: '16 px' },
  { value: '20', label: '20 px' },
  { value: '24', label: '24 px' },
  { value: '32', label: '32 px' },
  { value: '40', label: '40 px' },
]
const FILL_OPTIONS = ['transparent', '#ffffff', '#eef2fd', '#e5f3ee', '#faefd9', '#f9e4e1', '#f2e9f6']

type AlignAction = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom'

export default function WhiteboardEditorPage() {
  const { boardId } = useParams<{ boardId: string }>()
  const boards = useWorkNestStore((state) => state.data.whiteboards)
  const board = boards.find((item) => item.id === boardId)
  if (!board) {
    return (
      <EmptyState
        icon={<StickyNote />}
        title="Whiteboard not found"
        description="This board may have been deleted or belongs to another workspace. Open the whiteboard library to pick another one."
        action={
          <Button asChild>
            <Link to="/app/whiteboards">Back to whiteboards</Link>
          </Button>
        }
        className="mt-10"
      />
    )
  }
  return <WhiteboardEditor key={board.id} board={board} />
}

function WhiteboardEditor({ board }: { board: Whiteboard }) {
  const navigate = useNavigate()
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const preferences = usePreferences()
  const data = useWorkNestStore((state) => state.data)
  const peers = useWorkNestStore((state) => state.peers)
  const storageStatus = useWorkNestStore((state) => state.storageStatus)
  const collaborationStatus = useWorkNestStore((state) => state.collaborationStatus)
  const updateWhiteboard = useWorkNestStore((state) => state.updateWhiteboard)
  const duplicateWhiteboard = useWorkNestStore((state) => state.duplicateWhiteboard)
  const deleteWhiteboard = useWorkNestStore((state) => state.deleteWhiteboard)
  const restoreWhiteboard = useWorkNestStore((state) => state.restoreWhiteboard)

  const project = data.projects.find((item) => item.id === board.projectId)
  const workspace = data.workspaces.find((item) => item.id === board.workspaceId)
  const provider = getCollaborationProvider()

  const canvasRef = useRef<WhiteboardCanvasHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const clipboardRef = useRef<BoardElement[]>([])
  const pasteCountRef = useRef(0)
  const lastCursorRef = useRef<BoardPoint | null>(null)

  const [tool, setTool] = useState<WhiteboardTool>('select')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const selectedIdsRef = useRef<string[]>([])
  useEffect(() => {
    selectedIdsRef.current = selectedIds
  }, [selectedIds])
  const [stickyColor, setStickyColor] = useState(DEFAULT_STICKY_COLOR)
  const [snapToGrid, setSnapToGrid] = useState(true)
  const [undoStack, setUndoStack] = useState<BoardElement[][]>([])
  const [redoStack, setRedoStack] = useState<BoardElement[][]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [zoomScale, setZoomScale] = useState(1)
  const [titleDraft, setTitleDraft] = useState(board.title)
  const [exportBusy, setExportBusy] = useState<'png' | 'svg' | 'json' | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const elements = board.elements
  const elementsRef = useRef<BoardElement[]>([])
  useEffect(() => {
    elementsRef.current = elements
  }, [elements])
  const selectedElements = useMemo(() => elements.filter((element) => selectedIds.includes(element.id)), [elements, selectedIds])
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null

  const demoParticipants = useMemo<DemoParticipant[]>(() => {
    if (!workspace) return []
    return workspace.members
      .filter((member) => member.userId !== currentUser?.id)
      .map((member) => data.users.find((user) => user.id === member.userId))
      .filter((user): user is NonNullable<typeof user> => Boolean(user) && !user!.isGuest)
      .slice(0, 2)
      .map((user) => ({ id: user.id, name: user.name, color: user.color, initials: user.initials }))
  }, [workspace, data.users, currentUser?.id])

  const commitElements = useCallback(
    (next: BoardElement[], _options?: BoardCommitOptions) => {
      const current = useWorkNestStore.getState().data.whiteboards.find((item) => item.id === board.id)?.elements ?? []
      if (areBoardElementsEqual(current, next)) return
      setUndoStack((stack) => [...stack.slice(-49), structuredClone(current)])
      setRedoStack([])
      updateWhiteboard(board.id, { elements: next }, { silent: true })
      void _options
    },
    [board.id, updateWhiteboard],
  )

  const undo = useCallback(() => {
    if (undoStack.length === 0) return
    const previous = undoStack[undoStack.length - 1]
    const current = elementsRef.current
    setUndoStack(undoStack.slice(0, -1))
    setRedoStack([...redoStack.slice(-49), structuredClone(current)])
    updateWhiteboard(board.id, { elements: previous }, { silent: true })
    setSelectedIds([])
  }, [undoStack, redoStack, board.id, updateWhiteboard])

  const redo = useCallback(() => {
    if (redoStack.length === 0) return
    const next = redoStack[redoStack.length - 1]
    const current = elementsRef.current
    setRedoStack(redoStack.slice(0, -1))
    setUndoStack([...undoStack.slice(-49), structuredClone(current)])
    updateWhiteboard(board.id, { elements: next }, { silent: true })
    setSelectedIds([])
  }, [redoStack, undoStack, board.id, updateWhiteboard])

  // Presence: the canvas reports cursor world coordinates; selection changes republish presence.
  const publishPresence = useCallback(
    (cursor: BoardPoint | null | undefined) => {
      const state = useWorkNestStore.getState()
      const user = state.data.users.find((candidate) => candidate.id === state.currentUserId)
      if (!user) return
      const nextCursor = cursor === undefined ? lastCursorRef.current : cursor
      lastCursorRef.current = nextCursor
      provider.publishPresence({
        userId: user.id,
        userName: user.name,
        userColor: user.color,
        page: `/app/whiteboards/${board.id}`,
        boardId: board.id,
        cursor: nextCursor,
        selectedIds: selectedIdsRef.current,
      })
    },
    [board.id, provider],
  )

  useEffect(() => {
    publishPresence(undefined)
  }, [publishPresence, selectedIds])

  const handleCursorChange = useCallback(
    (cursor: BoardPoint | null) => {
      publishPresence(cursor)
    },
    [publishPresence],
  )

  const deleteSelection = useCallback(() => {
    if (selectedIdsRef.current.length === 0) return
    commitElements(removeElementsAndConnectors(elementsRef.current, selectedIdsRef.current))
    setSelectedIds([])
  }, [commitElements])

  const duplicateSelection = useCallback(() => {
    const ids = selectedIdsRef.current
    if (ids.length === 0) return
    const { created } = cloneElements(elementsRef.current, ids, 28)
    commitElements([...elementsRef.current, ...created])
    setSelectedIds(created.map((element) => element.id))
  }, [commitElements])

  const copySelection = useCallback(() => {
    const ids = selectedIdsRef.current
    if (ids.length === 0) return
    clipboardRef.current = structuredClone(elementsRef.current.filter((element) => ids.includes(element.id)))
    pasteCountRef.current = 0
  }, [])

  const pasteClipboard = useCallback(() => {
    if (clipboardRef.current.length === 0) return
    pasteCountRef.current += 1
    const { created } = cloneElements(clipboardRef.current, clipboardRef.current.map((element) => element.id), 28 * pasteCountRef.current)
    commitElements([...elementsRef.current, ...created])
    setSelectedIds(created.map((element) => element.id))
  }, [commitElements])

  // Keyboard shortcuts. Inputs and the text editor keep their own keys.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target) || isEditing) return
      if (event.defaultPrevented) return
      const key = event.key.toLowerCase()
      const mod = event.metaKey || event.ctrlKey

      if (mod) {
        if (key === 'z') {
          event.preventDefault()
          if (event.shiftKey) redo()
          else undo()
        } else if (key === 'y') {
          event.preventDefault()
          redo()
        } else if (key === 'd') {
          event.preventDefault()
          duplicateSelection()
        } else if (key === 'a') {
          event.preventDefault()
          setSelectedIds(elementsRef.current.map((element) => element.id))
        } else if (key === 'c') {
          copySelection()
        } else if (key === 'v') {
          event.preventDefault()
          pasteClipboard()
        }
        return
      }

      if (event.altKey) return
      if (key === 'delete' || key === 'backspace') {
        if (selectedIdsRef.current.length > 0) {
          event.preventDefault()
          deleteSelection()
        }
      } else if (key === 'escape') {
        setSelectedIds([])
        setTool('select')
      } else if (SHORTCUT_TO_TOOL[key] && !event.shiftKey) {
        setTool(SHORTCUT_TO_TOOL[key])
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [copySelection, deleteSelection, duplicateSelection, isEditing, pasteClipboard, redo, undo])

  const updateSelected = (mutate: (element: BoardElement) => BoardElement) => {
    commitElements(elements.map((element) => (selectedIds.includes(element.id) ? mutate(element) : element)))
  }

  const alignSelection = (action: AlignAction) => {
    if (selectedElements.length < 2) return
    const boxes = selectedElements.map((element) => ({ id: element.id, box: getElementBounds(element, elements) }))
    const minX = Math.min(...boxes.map((item) => item.box.x))
    const maxRight = Math.max(...boxes.map((item) => item.box.x + item.box.width))
    const minY = Math.min(...boxes.map((item) => item.box.y))
    const maxBottom = Math.max(...boxes.map((item) => item.box.y + item.box.height))
    const map = new Map(boxes.map((item) => [item.id, item.box]))
    commitElements(
      elements.map((element) => {
        const box = map.get(element.id)
        if (!box) return element
        let dx = 0
        let dy = 0
        if (action === 'left') dx = minX - box.x
        if (action === 'right') dx = maxRight - (box.x + box.width)
        if (action === 'hcenter') dx = (minX + maxRight) / 2 - (box.x + box.width / 2)
        if (action === 'top') dy = minY - box.y
        if (action === 'bottom') dy = maxBottom - (box.y + box.height)
        if (action === 'vcenter') dy = (minY + maxBottom) / 2 - (box.y + box.height / 2)
        return { ...element, x: Math.round(element.x + dx), y: Math.round(element.y + dy) }
      }),
    )
  }

  const reorderSelection = (action: 'forward' | 'backward' | 'front' | 'back') => {
    if (selectedIds.length === 0) return
    const selectedSet = new Set(selectedIds)
    const next = [...elements]
    if (action === 'front') {
      const selected = next.filter((element) => selectedSet.has(element.id))
      const rest = next.filter((element) => !selectedSet.has(element.id))
      commitElements([...rest, ...selected])
    } else if (action === 'back') {
      const selected = next.filter((element) => selectedSet.has(element.id))
      const rest = next.filter((element) => !selectedSet.has(element.id))
      commitElements([...selected, ...rest])
    } else if (action === 'forward') {
      for (let index = next.length - 2; index >= 0; index -= 1) {
        if (selectedSet.has(next[index].id) && !selectedSet.has(next[index + 1].id)) {
          ;[next[index], next[index + 1]] = [next[index + 1], next[index]]
        }
      }
      commitElements(next)
    } else {
      for (let index = 1; index < next.length; index += 1) {
        if (selectedSet.has(next[index].id) && !selectedSet.has(next[index - 1].id)) {
          ;[next[index], next[index - 1]] = [next[index - 1], next[index]]
        }
      }
      commitElements(next)
    }
  }

  const commitTitle = () => {
    const next = titleDraft.trim()
    if (!next) {
      setTitleDraft(board.title)
      return
    }
    if (next !== board.title) updateWhiteboard(board.id, { title: next })
  }

  const handleExport = async (kind: 'png' | 'svg' | 'json') => {
    if (kind === 'json') {
      exportWhiteboardJson(board)
      toast.success('Whiteboard JSON exported')
      return
    }
    if (kind === 'svg') {
      exportWhiteboardSvg(board)
      toast.success('Whiteboard SVG exported')
      return
    }
    setExportBusy('png')
    try {
      await exportWhiteboardPng(board)
      toast.success('Whiteboard PNG exported')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not export the PNG.')
    } finally {
      setExportBusy(null)
    }
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      let parsedJson: unknown
      try {
        parsedJson = JSON.parse(text)
      } catch {
        toast.error('That file is not valid JSON.')
        return
      }
      const parsed = parseWhiteboardImport(parsedJson)
      if (!parsed.success) {
        toast.error('Board import failed', { description: parsed.error })
        return
      }
      commitElements(parsed.data.elements as BoardElement[], { label: 'Import board' })
      setSelectedIds([])
      toast.success('Whiteboard imported', { description: `${parsed.data.elements.length} elements loaded. Undo is available.` })
    } catch {
      toast.error('Could not read that file. Try exporting the board JSON again.')
    }
  }

  const handleDuplicateBoard = () => {
    const id = duplicateWhiteboard(board.id)
    if (id) {
      toast.success('Whiteboard duplicated')
      navigate(`/app/whiteboards/${id}`)
    }
  }

  const handleDeleteBoard = () => {
    const removed = deleteWhiteboard(board.id)
    setDeleteOpen(false)
    navigate('/app/whiteboards')
    if (removed) {
      toast.success('Whiteboard deleted', { action: { label: 'Undo', onClick: () => restoreWhiteboard(removed) } })
    }
  }

  const livePeers = peers.filter((peer) => peer.boardId === board.id)
  const peerCountLabel = livePeers.length === 0 ? 'No other tabs on this board' : `${livePeers.length} live tab${livePeers.length === 1 ? '' : 's'} here`
  const strokeColor = singleSelected?.stroke ?? (singleSelected?.type === 'pen' || singleSelected?.type === 'arrow' || singleSelected?.type === 'line' ? DEFAULT_ACCENT_STROKE : DEFAULT_SHAPE_STROKE)

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Button asChild variant="ghost" size="icon-sm" className="shrink-0">
            <Link to="/app/whiteboards" aria-label="Back to whiteboards">
              <ChevronDown className="size-4 rotate-90" aria-hidden="true" />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <input
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  setTitleDraft(board.title)
                  event.currentTarget.blur()
                }
              }}
              aria-label="Whiteboard title"
              maxLength={160}
              className="w-full max-w-[520px] rounded-[7px] bg-transparent px-1 py-0.5 text-[1.2rem] font-extrabold tracking-[-0.03em] text-ink outline-none transition-colors hover:bg-muted/60 focus:bg-raised focus:ring-2 focus:ring-[var(--wn-focus)] sm:text-[1.35rem]"
            />
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-1 text-[0.7rem] text-faint">
              {project ? (
                <Link to={`/app/projects/${project.id}/overview`} className="inline-flex min-h-6 items-center gap-1.5 rounded-[4px] py-0.5 font-semibold hover:text-ink">
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                  {project.name}
                </Link>
              ) : (
                <span>{activeWorkspace?.name}</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className={cn('size-1.5 rounded-full', storageStatus === 'error' ? 'bg-danger' : storageStatus === 'saving' ? 'bg-warning' : 'bg-success')} aria-hidden="true" />
                {storageStatus === 'saving' ? 'Saving locally…' : storageStatus === 'error' ? 'Local save failed' : 'Saved locally'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{collaborationStatus === 'connected' ? 'Local sync active' : collaborationStatus === 'local-only' ? 'Local-only mode' : 'Connecting…'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5" title={peerCountLabel}>
            {currentUser ? <Avatar name={currentUser.name} color={currentUser.color} initials={currentUser.initials} size="xs" title={`${currentUser.name} · this tab`} /> : null}
            {livePeers.slice(0, 3).map((peer) => (
              <Avatar key={peer.peerId} name={peer.userName} color={peer.userColor} size="xs" title={`${peer.userName} · live tab`} />
            ))}
            {preferences.showDemoPreview
              ? demoParticipants.map((participant) => (
                  <span key={participant.id} className="inline-flex items-center gap-1" title={`${participant.name} · simulated preview`}>
                    <Avatar name={participant.name} color={participant.color} initials={participant.initials} size="xs" className="ring-1 ring-dashed ring-faint" />
                    <span className="hidden text-[0.6rem] font-bold uppercase tracking-[0.06em] text-faint sm:inline">Preview</span>
                  </span>
                ))
              : null}
            <span className="ml-0.5 text-[0.66rem] font-semibold text-faint">
              {livePeers.length > 0 ? `${livePeers.length} live` : 'Local mode'}
            </span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Board actions">
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={handleDuplicateBoard}>
                <Copy aria-hidden="true" />
                Duplicate board
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setDeleteOpen(true)}>
                <Trash2 aria-hidden="true" />
                Delete board
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="surface-card flex flex-wrap items-center gap-1.5 rounded-[14px] p-2" role="toolbar" aria-label="Whiteboard tools">
        <div className="flex flex-wrap items-center gap-0.5">
          {TOOLS.map((item) => {
            const Icon = item.icon
            const active = tool === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                title={`${item.label} (${item.shortcut})`}
                aria-label={`${item.label} (${item.shortcut})`}
                aria-pressed={active}
                className={cn(
                  'inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] transition-colors [&_svg]:size-[17px]',
                  active ? 'bg-accent text-accent-contrast shadow-sm' : 'text-faint hover:bg-muted hover:text-ink',
                )}
              >
                <Icon aria-hidden="true" />
              </button>
            )
          })}
        </div>

        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <div className="flex items-center gap-0.5">
          <button type="button" onClick={undo} disabled={undoStack.length === 0} title="Undo (Ctrl/⌘ Z)" aria-label="Undo" className="inline-flex size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink disabled:pointer-events-none disabled:opacity-35">
            <Undo2 className="size-[17px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={redo} disabled={redoStack.length === 0} title="Redo (Ctrl/⌘ Shift Z)" aria-label="Redo" className="inline-flex size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink disabled:pointer-events-none disabled:opacity-35">
            <Redo2 className="size-[17px]" aria-hidden="true" />
          </button>
        </div>

        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setSnapToGrid((value) => !value)}
          aria-pressed={snapToGrid}
          title="Snap movement and resizing to an 8px grid"
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-xs font-semibold transition-colors',
            snapToGrid ? 'bg-accent-soft text-accent-ink' : 'text-faint hover:bg-muted hover:text-ink',
          )}
        >
          <Grid3X3 className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">Snap</span>
        </button>

        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => canvasRef.current?.zoomOut()} title="Zoom out" aria-label="Zoom out" className="inline-flex size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink">
            <ZoomOut className="size-[17px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => canvasRef.current?.resetZoom()} title="Reset zoom to 100%" className="inline-flex h-9 min-w-[54px] items-center justify-center rounded-[9px] px-2 text-xs font-bold text-ink-soft tabular transition-colors hover:bg-muted">
            {Math.round(zoomScale * 100)}%
            <span className="sr-only"> zoom, reset to 100%</span>
          </button>
          <button type="button" onClick={() => canvasRef.current?.zoomIn()} title="Zoom in" aria-label="Zoom in" className="inline-flex size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink">
            <ZoomIn className="size-[17px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => canvasRef.current?.fitToScreen()} title="Fit board to screen" aria-label="Fit board to screen" className="inline-flex size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink">
            <Maximize2 className="size-[16px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => canvasRef.current?.resetZoom()} title="Reset view" aria-label="Reset view" className="hidden size-9 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink sm:inline-flex">
            <RotateCcw className="size-[16px]" aria-hidden="true" />
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5 pl-1">
          <input ref={fileInputRef} type="file" accept="application/json,.json" className="sr-only" onChange={handleImportFile} aria-label="Import board JSON" />
          <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Import</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" disabled={exportBusy !== null}>
                {exportBusy ? <Spinner className="[&_svg]:size-3.5" label="Exporting" /> : <Download className="size-3.5" aria-hidden="true" />}
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void handleExport('png')}>
                <ImageIcon aria-hidden="true" />
                Export as PNG
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void handleExport('svg')}>
                <Download aria-hidden="true" />
                Export as SVG
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void handleExport('json')}>
                <Download aria-hidden="true" />
                Export board JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="relative h-[68dvh] min-h-[520px] overflow-hidden rounded-[18px] border border-line shadow-card xl:h-[calc(100dvh-256px)]">
        <WhiteboardCanvas
          ref={canvasRef}
          board={board}
          elements={elements}
          tool={tool}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          snapToGrid={snapToGrid}
          stickyColor={stickyColor}
          onCommit={commitElements}
          onCursorChange={handleCursorChange}
          onEditingChange={setIsEditing}
          onZoomChange={setZoomScale}
          peers={peers}
          demoParticipants={demoParticipants}
          showDemoPreview={preferences.showDemoPreview}
        />

        {selectedElements.length > 0 && !isEditing ? (
          <aside
            className="absolute right-3 top-3 z-40 max-h-[calc(100%-24px)] w-[214px] overflow-y-auto rounded-[14px] border border-line bg-raised/95 p-3 shadow-float backdrop-blur-sm sm:w-[236px]"
            aria-label="Selection properties"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[0.78rem] font-bold text-ink">
                  {selectedElements.length === 1 ? selectionTitle(singleSelected) : `${selectedElements.length} elements`}
                </p>
                <p className="mt-0.5 text-[0.64rem] text-faint">
                  {selectedElements.length === 1 ? 'Double-click text to edit' : 'Move, align or style together'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-faint hover:bg-muted hover:text-ink"
                aria-label="Deselect"
                title="Deselect (Esc)"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="mt-3 space-y-3.5">
              {singleSelected?.type === 'sticky' ? (
                <div>
                  <p className="wn-label !mb-1.5 !text-[0.68rem]">Note colour</p>
                  <div className="flex flex-wrap gap-1.5">
                    {STICKY_COLORS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => {
                          setStickyColor(color.value)
                          updateSelected((element) => ({ ...element, color: color.value }))
                        }}
                        className={cn(
                          'size-6 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-110',
                          singleSelected.color === color.value && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-raised)]',
                        )}
                        style={{ backgroundColor: color.value }}
                        aria-label={`Use ${color.name} sticky colour`}
                        title={color.name}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {singleSelected && (singleSelected.type === 'text' || singleSelected.type === 'rect' || singleSelected.type === 'ellipse') ? (
                <>
                  {singleSelected.type === 'text' || singleSelected.type === 'rect' || singleSelected.type === 'ellipse' ? (
                    <div>
                      <p className="wn-label !mb-1.5 !text-[0.68rem]">Text colour</p>
                      <div className="flex flex-wrap gap-1.5">
                        {SHAPE_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => updateSelected((element) => ({ ...element, color }))}
                            className={cn(
                              'size-5 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-110',
                              (singleSelected.color ?? '#18221e') === color && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-raised)]',
                            )}
                            style={{ backgroundColor: color }}
                            aria-label={`Use text colour ${color}`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {singleSelected.type === 'rect' || singleSelected.type === 'ellipse' ? (
                    <>
                      <div>
                        <p className="wn-label !mb-1.5 !text-[0.68rem]">Fill</p>
                        <div className="flex flex-wrap gap-1.5">
                          {FILL_OPTIONS.map((fill) => (
                            <button
                              key={fill}
                              type="button"
                              onClick={() => updateSelected((element) => ({ ...element, fill }))}
                              className={cn(
                                'relative size-6 overflow-hidden rounded-[7px] border border-line shadow-sm transition-transform hover:scale-105',
                                (singleSelected.fill ?? 'transparent') === fill && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-raised)]',
                              )}
                              style={{ backgroundColor: fill === 'transparent' ? '#ffffff' : fill }}
                              aria-label={fill === 'transparent' ? 'Transparent fill' : `Use fill ${fill}`}
                              title={fill === 'transparent' ? 'Transparent' : fill}
                            >
                              {fill === 'transparent' ? <span className="absolute inset-0 bg-[linear-gradient(135deg,transparent_45%,#bf4a43_45%,#bf4a43_55%,transparent_55%)]" /> : null}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="wn-label !mb-1.5 !text-[0.68rem]">Outline</p>
                        <div className="flex flex-wrap gap-1.5">
                          {SHAPE_COLORS.map((color) => (
                            <button
                              key={color}
                              type="button"
                              onClick={() => updateSelected((element) => ({ ...element, stroke: color }))}
                              className={cn(
                                'size-5 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-110',
                                strokeColor === color && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-raised)]',
                              )}
                              style={{ backgroundColor: color }}
                              aria-label={`Use outline colour ${color}`}
                            />
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                  <div>
                    <p className="wn-label !mb-1.5 !text-[0.68rem]">Font size</p>
                    <SimpleSelect
                      value={String(singleSelected.fontSize ?? (singleSelected.type === 'text' ? 20 : 16))}
                      onValueChange={(value) => updateSelected((element) => ({ ...element, fontSize: Number(value) }))}
                      options={FONT_SIZE_OPTIONS}
                      ariaLabel="Font size"
                      className="h-8 text-xs"
                    />
                  </div>
                </>
              ) : null}

              {singleSelected && (singleSelected.type === 'rect' || singleSelected.type === 'ellipse' || singleSelected.type === 'arrow' || singleSelected.type === 'line' || singleSelected.type === 'pen') ? (
                <>
                  {singleSelected.type === 'arrow' || singleSelected.type === 'line' || singleSelected.type === 'pen' ? (
                    <div>
                      <p className="wn-label !mb-1.5 !text-[0.68rem]">Stroke colour</p>
                      <div className="flex flex-wrap gap-1.5">
                        {SHAPE_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => updateSelected((element) => ({ ...element, stroke: color }))}
                            className={cn(
                              'size-5 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-110',
                              strokeColor === color && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-raised)]',
                            )}
                            style={{ backgroundColor: color }}
                            aria-label={`Use stroke colour ${color}`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div>
                    <p className="wn-label !mb-1.5 !text-[0.68rem]">Stroke width</p>
                    <SimpleSelect
                      value={String(singleSelected.strokeWidth ?? 2.5)}
                      onValueChange={(value) => updateSelected((element) => ({ ...element, strokeWidth: Number(value) }))}
                      options={STROKE_WIDTH_OPTIONS}
                      ariaLabel="Stroke width"
                      className="h-8 text-xs"
                    />
                  </div>
                  {singleSelected.type === 'arrow' && (singleSelected.fromId || singleSelected.toId) ? (
                    <p className="rounded-[9px] bg-surface px-2.5 py-2 text-[0.66rem] leading-relaxed text-faint">
                      Connected {serviceEndpoint(singleSelected.fromId, elements)} →{' '}
                      {serviceEndpoint(singleSelected.toId, elements)}. Move either element and the arrow follows.
                    </p>
                  ) : null}
                </>
              ) : null}

              {selectedElements.length > 1 ? (
                <div>
                  <p className="wn-label !mb-1.5 !text-[0.68rem]">Align</p>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['left', 'Left'],
                        ['hcenter', 'Centre H'],
                        ['right', 'Right'],
                        ['top', 'Top'],
                        ['vcenter', 'Middle V'],
                        ['bottom', 'Bottom'],
                      ] as Array<[AlignAction, string]>
                    ).map(([action, label]) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => alignSelection(action)}
                        className="rounded-[7px] border border-line bg-surface px-1.5 py-1.5 text-[0.64rem] font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent-ink"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {singleSelected && (singleSelected.rotation ?? 0) !== 0 && selectedElements.length === 1 ? (
                <button
                  type="button"
                  onClick={() => updateSelected((element) => ({ ...element, rotation: 0 }))}
                  className="w-full rounded-[8px] border border-line px-2.5 py-1.5 text-[0.68rem] font-semibold text-faint hover:border-line-strong hover:text-ink"
                >
                  Reset rotation ({singleSelected.rotation}°)
                </button>
              ) : null}

              <div>
                <p className="wn-label !mb-1.5 !text-[0.68rem]">Order</p>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ['back', ArrowDownToLine, 'Send to back'],
                      ['backward', ArrowDown, 'Send backward'],
                      ['forward', ArrowUp, 'Bring forward'],
                      ['front', ArrowUpToLine, 'Bring to front'],
                    ] as const
                  ).map(([action, Icon, label]) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() => reorderSelection(action)}
                      className="inline-flex h-8 items-center justify-center rounded-[8px] border border-line bg-surface text-faint transition-colors hover:border-line-strong hover:text-ink"
                      aria-label={label}
                      title={label}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-1.5 border-t border-line pt-3">
                <Button variant="secondary" size="sm" className="flex-1" onClick={duplicateSelection}>
                  <Copy className="size-3.5" aria-hidden="true" />
                  Duplicate
                </Button>
                <Button variant="danger-ghost" size="sm" onClick={deleteSelection} aria-label="Delete selected elements">
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </aside>
        ) : null}

        {selectedElements.length === 0 && !isEditing ? (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden max-w-[330px] items-center gap-2 rounded-[10px] border border-[rgba(24,34,30,0.1)] bg-[rgba(252,251,247,0.9)] px-3 py-2 text-[0.68rem] font-medium text-[#54615b] shadow-sm backdrop-blur-sm md:flex">
            <StickyNote className="size-3.5 shrink-0" aria-hidden="true" />
            {tool === 'select'
              ? 'Click to select · drag empty space to multi-select · Shift-click adds · double-click text to edit'
              : tool === 'connector'
                ? 'Drag from one element onto another to connect them. Arrows follow both elements.'
                : 'Drag on the canvas to draw. Hold Space to pan, Ctrl/⌘ + scroll to zoom.'}
          </div>
        ) : null}
      </div>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[0.68rem] leading-relaxed text-faint">
        <span>{board.elements.length} element{board.elements.length === 1 ? '' : 's'}</span>
        <span aria-hidden="true">·</span>
        <span>Real tab sync over BroadcastChannel</span>
        <span aria-hidden="true">·</span>
        <span>Preview cursors are simulated and never edit your board</span>
      </p>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this whiteboard?"
        description={`“${board.title}” and its ${board.elements.length} elements will be removed. You can undo immediately after deleting.`}
        confirmLabel="Delete whiteboard"
        destructive
        onConfirm={handleDeleteBoard}
      />
    </div>
  )
}

function selectionTitle(element: BoardElement | null): string {
  if (!element) return 'Selection'
  if (element.type === 'sticky') return 'Sticky note'
  if (element.type === 'text') return 'Text'
  if (element.type === 'rect') return 'Rectangle'
  if (element.type === 'ellipse') return 'Circle'
  if (element.type === 'arrow') return element.fromId || element.toId ? 'Connector' : 'Arrow'
  if (element.type === 'line') return 'Line'
  return 'Pen stroke'
}

function serviceEndpoint(elementId: string | null | undefined, elements: BoardElement[]): string {
  if (!elementId) return 'a free point'
  const element = elements.find((item) => item.id === elementId)
  if (!element) return 'a removed element'
  return truncate(selectionTitle(element) + (element.text ? ` “${element.text}”` : ''), 26)
}
