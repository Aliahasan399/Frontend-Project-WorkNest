import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { RotateCw } from 'lucide-react'
import type { BoardElement, BoardPoint, PeerPresence, Whiteboard } from '@/types/domain'
import {
  DEFAULT_ACCENT_STROKE,
  DEFAULT_SHAPE_STROKE,
  createPen,
  createSegment,
  createShape,
  createSticky,
  createTextElement,
  findAttachedElementId,
  getElementBounds,
  getElementCenter,
  getSelectionBounds,
  rectsIntersect,
  removeElementsAndConnectors,
  resolveSegment,
} from '@/lib/domain/board'
import { DemoCursors, type DemoParticipant } from '@/features/whiteboards/DemoCursors'
import type {
  BoardCommitOptions,
  CommitBoardElements,
  Viewport,
  WhiteboardCanvasHandle,
  WhiteboardTool,
} from '@/features/whiteboards/types'
import { clamp, roundTo } from '@/lib/utils'

const MIN_SCALE = 0.25
const MAX_SCALE = 3
const GRID_STEP = 8

type DraftState =
  | { kind: 'shape'; shape: 'rect' | 'ellipse'; start: BoardPoint; end: BoardPoint }
  | { kind: 'segment'; start: BoardPoint; end: BoardPoint; connector: boolean; fromId?: string }
  | { kind: 'pen'; points: BoardPoint[] }
  | { kind: 'marquee'; start: BoardPoint; end: BoardPoint }

type HandleDirection = 'nw' | 'ne' | 'se' | 'sw'

type Gesture =
  | { type: 'pan'; pointerId: number; startClient: BoardPoint; startViewport: Viewport }
  | { type: 'move'; pointerId: number; start: BoardPoint; ids: string[]; origin: Map<string, BoardPoint>; moved: boolean }
  | { type: 'resize'; pointerId: number; start: BoardPoint; handle: HandleDirection; initial: BoardElement; minWidth: number; minHeight: number }
  | { type: 'rotate'; pointerId: number; startAngle: number; initial: BoardElement; center: BoardPoint }
  | { type: 'shape'; pointerId: number; shape: 'rect' | 'ellipse'; start: BoardPoint }
  | { type: 'segment'; pointerId: number; start: BoardPoint; connector: boolean; fromId?: string }
  | { type: 'pen'; pointerId: number; points: BoardPoint[] }
  | { type: 'marquee'; pointerId: number; start: BoardPoint; baseSelection: string[]; additive: boolean }

export interface WhiteboardCanvasProps {
  board: Whiteboard
  elements: BoardElement[]
  tool: WhiteboardTool
  selectedIds: string[]
  onSelectedIdsChange: (ids: string[]) => void
  snapToGrid: boolean
  stickyColor: string
  onCommit: CommitBoardElements
  onCursorChange?: (cursor: BoardPoint | null) => void
  onEditingChange?: (editing: boolean) => void
  onZoomChange?: (scale: number) => void
  peers?: PeerPresence[]
  demoParticipants?: DemoParticipant[]
  showDemoPreview?: boolean
}

function isResizable(element: BoardElement): boolean {
  return element.type === 'sticky' || element.type === 'text' || element.type === 'rect' || element.type === 'ellipse'
}

function isTextEditable(element: BoardElement): boolean {
  return element.type === 'sticky' || element.type === 'text' || element.type === 'rect' || element.type === 'ellipse'
}

function normalizeBox(start: BoardPoint, end: BoardPoint) {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

function absolutePath(element: BoardElement): string {
  const points = element.points ?? []
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${element.x + point.x} ${element.y + point.y}`)
    .join(' ')
}

function defaultSizeFor(type: BoardElement['type']): { width: number; height: number; minWidth: number; minHeight: number } {
  if (type === 'sticky') return { width: 120, height: 90, minWidth: 120, minHeight: 90 }
  if (type === 'text') return { width: 100, height: 40, minWidth: 90, minHeight: 36 }
  return { width: 40, height: 32, minWidth: 40, minHeight: 32 }
}

export const WhiteboardCanvas = forwardRef<WhiteboardCanvasHandle, WhiteboardCanvasProps>(function WhiteboardCanvas(
  {
    board,
    elements,
    tool,
    selectedIds,
    onSelectedIdsChange,
    snapToGrid,
    stickyColor,
    onCommit,
    onCursorChange,
    onEditingChange,
    onZoomChange,
    peers = [],
    demoParticipants = [],
    showDemoPreview = false,
  },
  ref,
) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const elementsRef = useRef(elements)
  elementsRef.current = elements
  const selectedIdsRef = useRef(selectedIds)
  selectedIdsRef.current = selectedIds
  const toolRef = useRef(tool)
  toolRef.current = tool
  const onCommitRef = useRef(onCommit)
  onCommitRef.current = onCommit
  const onSelectedRef = useRef(onSelectedIdsChange)
  onSelectedRef.current = onSelectedIdsChange
  const onCursorRef = useRef(onCursorChange)
  onCursorRef.current = onCursorChange
  const onEditingRef = useRef(onEditingChange)
  onEditingRef.current = onEditingChange
  const onZoomRef = useRef(onZoomChange)
  onZoomRef.current = onZoomChange

  const [viewport, setViewportState] = useState<Viewport>({ x: 48, y: 48, scale: 1 })
  const viewportRef = useRef(viewport)
  const applyViewport = useCallback((next: Viewport) => {
    const safe = { ...next, scale: clamp(next.scale, MIN_SCALE, MAX_SCALE) }
    viewportRef.current = safe
    setViewportState(safe)
  }, [])

  useEffect(() => {
    onZoomRef.current?.(viewport.scale)
  }, [viewport.scale])

  const [previewElements, setPreviewElements] = useState<BoardElement[] | null>(null)
  const previewRef = useRef<BoardElement[] | null>(null)
  const previewFrameRef = useRef<number | null>(null)
  const updatePreview = useCallback((next: BoardElement[] | null) => {
    previewRef.current = next
    if (next === null) {
      if (previewFrameRef.current !== null) {
        cancelAnimationFrame(previewFrameRef.current)
        previewFrameRef.current = null
      }
      setPreviewElements(null)
      return
    }
    if (previewFrameRef.current === null) {
      previewFrameRef.current = requestAnimationFrame(() => {
        previewFrameRef.current = null
        setPreviewElements(previewRef.current)
      })
    }
  }, [])
  const [draft, setDraft] = useState<DraftState | null>(null)
  const draftRef = useRef<DraftState | null>(null)
  const draftFrameRef = useRef<number | null>(null)
  const updateDraft = useCallback((next: DraftState | null) => {
    draftRef.current = next
    if (next === null) {
      if (draftFrameRef.current !== null) {
        cancelAnimationFrame(draftFrameRef.current)
        draftFrameRef.current = null
      }
      setDraft(null)
      return
    }
    if (draftFrameRef.current === null) {
      draftFrameRef.current = requestAnimationFrame(() => {
        draftFrameRef.current = null
        setDraft(draftRef.current)
      })
    }
  }, [])

  useEffect(
    () => () => {
      if (previewFrameRef.current !== null) cancelAnimationFrame(previewFrameRef.current)
      if (draftFrameRef.current !== null) cancelAnimationFrame(draftFrameRef.current)
    },
    [],
  )

  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  const editingRef = useRef<{ id: string; text: string } | null>(null)
  const setEditingState = useCallback((next: { id: string; text: string } | null) => {
    editingRef.current = next
    setEditing(next)
    onEditingRef.current?.(Boolean(next))
  }, [])

  const gestureRef = useRef<Gesture | null>(null)
  const pendingEditRef = useRef<BoardElement | null>(null)
  const spacePressedRef = useRef(false)
  const lastCursorSentRef = useRef(0)

  const displayElements = previewElements ?? elements

  const toWorld = useCallback((clientX: number, clientY: number, vp = viewportRef.current): BoardPoint => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: (clientX - rect.left - vp.x) / vp.scale, y: (clientY - rect.top - vp.y) / vp.scale }
  }, [])

  const zoomAtCenter = useCallback(
    (factor: number, anchor?: BoardPoint) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const current = viewportRef.current
      const width = rect?.width ?? 800
      const height = rect?.height ?? 600
      const point = anchor ?? { x: width / 2, y: height / 2 }
      const worldBefore = { x: (point.x - current.x) / current.scale, y: (point.y - current.y) / current.scale }
      const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
      applyViewport({
        x: point.x - worldBefore.x * nextScale,
        y: point.y - worldBefore.y * nextScale,
        scale: nextScale,
      })
    },
    [applyViewport],
  )

  const fitToScreen = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const bounds = getSelectionBounds(elementsRef.current, elementsRef.current)
    if (!bounds) {
      applyViewport({ x: 48, y: 48, scale: 1 })
      return
    }
    const padding = 80
    const scale = clamp(
      Math.min((rect.width - padding * 2) / Math.max(1, bounds.width), (rect.height - padding * 2) / Math.max(1, bounds.height), 1.2),
      MIN_SCALE,
      1.6,
    )
    applyViewport({
      scale,
      x: (rect.width - bounds.width * scale) / 2 - bounds.x * scale,
      y: (rect.height - bounds.height * scale) / 2 - bounds.y * scale,
    })
  }, [applyViewport])

  const resetZoom = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const current = viewportRef.current
    const width = rect?.width ?? 800
    const height = rect?.height ?? 600
    const centerWorld = { x: (width / 2 - current.x) / current.scale, y: (height / 2 - current.y) / current.scale }
    applyViewport({ scale: 1, x: width / 2 - centerWorld.x, y: height / 2 - centerWorld.y })
  }, [applyViewport])

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomAtCenter(1.18),
      zoomOut: () => zoomAtCenter(1 / 1.18),
      fitToScreen,
      resetZoom,
      getScale: () => viewportRef.current.scale,
    }),
    [fitToScreen, resetZoom, zoomAtCenter],
  )

  useEffect(() => {
    const frame = requestAnimationFrame(() => fitToScreen())
    return () => cancelAnimationFrame(frame)
  }, [fitToScreen])

  // Native wheel listener so pinch-zoom and two-finger pan can prevent page scroll.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const current = viewportRef.current
      if (event.ctrlKey || event.metaKey) {
        const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        const factor = Math.exp(-event.deltaY * 0.0024)
        zoomAtCenter(factor, anchor)
      } else {
        applyViewport({
          ...current,
          x: current.x - event.deltaX,
          y: current.y - event.deltaY,
        })
      }
    }
    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [applyViewport, zoomAtCenter])

  // Space temporarily switches to the hand tool, like design tools people already know.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !editingRef.current) {
        const target = event.target as HTMLElement | null
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
        spacePressedRef.current = true
      }
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') spacePressedRef.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  const beginEditing = useCallback(
    (element: BoardElement) => {
      onSelectedRef.current([element.id])
      setEditingState({ id: element.id, text: element.text ?? '' })
    },
    [setEditingState],
  )

  const commitEditing = useCallback(() => {
    const current = editingRef.current
    if (!current) return
    setEditingState(null)
    const target = elementsRef.current.find((element) => element.id === current.id)
    if (!target) return
    const nextText = current.text
    if (nextText !== (target.text ?? '')) {
      onCommitRef.current(
        elementsRef.current.map((element) => (element.id === target.id ? { ...element, text: nextText } : element)),
        { label: 'Edit text' },
      )
    }
  }, [setEditingState])

  const cancelEditing = useCallback(() => {
    setEditingState(null)
  }, [setEditingState])

  const startGesture = (event: ReactPointerEvent<HTMLDivElement>, gesture: Gesture) => {
    gestureRef.current = gesture
    try {
      canvasRef.current?.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is a nicety; gesture still works while the pointer stays over the canvas.
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const target = event.target as Element
    if (target.closest('[data-editing="true"]')) return

    // Finish any open editor before starting a new gesture.
    if (editingRef.current) commitEditing()

    const point = toWorld(event.clientX, event.clientY)
    const activeTool = toolRef.current
    const draggedHandle = target.closest('[data-handle]')?.getAttribute('data-handle') as string | null

    if (draggedHandle && activeTool === 'select' && selectedIdsRef.current.length === 1) {
      const initial = elementsRef.current.find((element) => element.id === selectedIdsRef.current[0])
      if (!initial) return
      if (draggedHandle === 'rotate') {
        const center = getElementCenter(initial)
        const startAngle = (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI
        startGesture(event, { type: 'rotate', pointerId: event.pointerId, startAngle, initial, center })
        return
      }
      if (isResizable(initial) && (initial.rotation ?? 0) === 0) {
        const sizes = defaultSizeFor(initial.type)
        startGesture(event, {
          type: 'resize',
          pointerId: event.pointerId,
          start: point,
          handle: draggedHandle as HandleDirection,
          initial,
          minWidth: sizes.minWidth,
          minHeight: sizes.minHeight,
        })
      }
      return
    }

    const attachedId = findAttachedElementId(target)
    const attached = attachedId ? elementsRef.current.find((element) => element.id === attachedId) : null

    if (activeTool === 'eraser') {
      if (attached) {
        onCommitRef.current(removeElementsAndConnectors(elementsRef.current, [attached.id]), { label: 'Erase element' })
        onSelectedRef.current(selectedIdsRef.current.filter((id) => id !== attached.id))
      }
      return
    }

    if (activeTool === 'hand' || spacePressedRef.current || event.button === 1) {
      startGesture(event, {
        type: 'pan',
        pointerId: event.pointerId,
        startClient: { x: event.clientX, y: event.clientY },
        startViewport: viewportRef.current,
      })
      return
    }

    if (activeTool === 'sticky') {
      const element = createSticky(roundTo(point.x - 94, GRID_STEP), roundTo(point.y - 69, GRID_STEP), '', stickyColor)
      onCommitRef.current([...elementsRef.current, element], { label: 'Add sticky note' })
      onSelectedRef.current([element.id])
      // Wait for pointerup before focusing the textarea, otherwise the click release blurs it immediately.
      pendingEditRef.current = element
      return
    }

    if (activeTool === 'text') {
      const element = createTextElement(roundTo(point.x, GRID_STEP), roundTo(point.y - 12, GRID_STEP), '')
      onCommitRef.current([...elementsRef.current, element], { label: 'Add text' })
      onSelectedRef.current([element.id])
      pendingEditRef.current = element
      return
    }

    if (activeTool === 'rect' || activeTool === 'ellipse') {
      startGesture(event, { type: 'shape', pointerId: event.pointerId, shape: activeTool, start: point })
      return
    }

    if (activeTool === 'arrow' || activeTool === 'line') {
      startGesture(event, { type: 'segment', pointerId: event.pointerId, start: point, connector: false })
      return
    }

    if (activeTool === 'connector') {
      const validSource = attached && isTextEditable(attached) ? attached.id : undefined
      startGesture(event, { type: 'segment', pointerId: event.pointerId, start: point, connector: true, fromId: validSource })
      return
    }

    if (activeTool === 'pen') {
      const points = [point]
      startGesture(event, { type: 'pen', pointerId: event.pointerId, points })
      updateDraft({ kind: 'pen', points })
      return
    }

    if (activeTool === 'select') {
      if (attached) {
        if (event.shiftKey) {
          const next = selectedIdsRef.current.includes(attached.id)
            ? selectedIdsRef.current.filter((id) => id !== attached.id)
            : [...selectedIdsRef.current, attached.id]
          onSelectedRef.current(next)
          return
        }
        const nextSelected = selectedIdsRef.current.includes(attached.id) ? selectedIdsRef.current : [attached.id]
        onSelectedRef.current(nextSelected)
        const origin = new Map<string, BoardPoint>()
        for (const element of elementsRef.current) {
          if (nextSelected.includes(element.id)) origin.set(element.id, { x: element.x, y: element.y })
        }
        startGesture(event, { type: 'move', pointerId: event.pointerId, start: point, ids: nextSelected, origin, moved: false })
        return
      }
      startGesture(event, {
        type: 'marquee',
        pointerId: event.pointerId,
        start: point,
        baseSelection: selectedIdsRef.current,
        additive: event.shiftKey,
      })
      updateDraft({ kind: 'marquee', start: point, end: point })
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const point = toWorld(event.clientX, event.clientY)
    const now = performance.now()
    if (now - lastCursorSentRef.current > 40) {
      lastCursorSentRef.current = now
      onCursorRef.current?.(point)
    }

    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const snap = snapToGrid

    switch (gesture.type) {
      case 'pan': {
        applyViewport({
          ...gesture.startViewport,
          x: gesture.startViewport.x + (event.clientX - gesture.startClient.x),
          y: gesture.startViewport.y + (event.clientY - gesture.startClient.y),
        })
        break
      }
      case 'move': {
        let dx = point.x - gesture.start.x
        let dy = point.y - gesture.start.y
        if (snap) {
          dx = roundTo(dx, GRID_STEP)
          dy = roundTo(dy, GRID_STEP)
        }
        if (!gesture.moved && Math.hypot(dx, dy) * viewportRef.current.scale < 3) break
        gesture.moved = true
        updatePreview(
          elementsRef.current.map((element) => {
            const origin = gesture.origin.get(element.id)
            return origin ? { ...element, x: origin.x + dx, y: origin.y + dy } : element
          }),
        )
        break
      }
      case 'resize': {
        const dx = point.x - gesture.start.x
        const dy = point.y - gesture.start.y
        const { initial, handle, minWidth, minHeight } = gesture
        let { x, y, width, height } = initial
        if (handle.includes('e')) width = Math.max(minWidth, initial.width + dx)
        if (handle.includes('w')) {
          width = Math.max(minWidth, initial.width - dx)
          x = initial.x + initial.width - width
        }
        if (handle.includes('s')) height = Math.max(minHeight, initial.height + dy)
        if (handle.includes('n')) {
          height = Math.max(minHeight, initial.height - dy)
          y = initial.y + initial.height - height
        }
        if (snap) {
          x = roundTo(x, GRID_STEP)
          y = roundTo(y, GRID_STEP)
          width = Math.max(minWidth, roundTo(width, GRID_STEP))
          height = Math.max(minHeight, roundTo(height, GRID_STEP))
        }
        updatePreview(
          elementsRef.current.map((element) =>
            element.id === initial.id ? { ...element, x, y, width: Math.round(width), height: Math.round(height) } : element,
          ),
        )
        break
      }
      case 'rotate': {
        const currentAngle = (Math.atan2(point.y - gesture.center.y, point.x - gesture.center.x) * 180) / Math.PI
        let rotation = (gesture.initial.rotation ?? 0) + (currentAngle - gesture.startAngle)
        if (event.shiftKey) rotation = roundTo(rotation, 15)
        rotation = Math.round(rotation * 10) / 10
        updatePreview(
          elementsRef.current.map((element) =>
            element.id === gesture.initial.id ? { ...element, rotation } : element,
          ),
        )
        break
      }
      case 'shape': {
        updateDraft({ kind: 'shape', shape: gesture.shape, start: gesture.start, end: point })
        break
      }
      case 'segment': {
        updateDraft({
          kind: 'segment',
          start: gesture.start,
          end: point,
          connector: gesture.connector,
          fromId: gesture.fromId,
        })
        break
      }
      case 'pen': {
        const last = gesture.points[gesture.points.length - 1]
        if (!last || Math.hypot(point.x - last.x, point.y - last.y) * viewportRef.current.scale > 2) {
          gesture.points.push(point)
          updateDraft({ kind: 'pen', points: [...gesture.points] })
        }
        break
      }
      case 'marquee': {
        updateDraft({ kind: 'marquee', start: gesture.start, end: point })
        break
      }
      default:
        break
    }
  }

  const finishGesture = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    gestureRef.current = null
    try {
      canvasRef.current?.releasePointerCapture(event.pointerId)
    } catch {
      // Capture may already be released.
    }
    const point = toWorld(event.clientX, event.clientY)
    const currentElements = elementsRef.current

    if (cancelled) {
      updatePreview(null)
      updateDraft(null)
      return
    }

    switch (gesture.type) {
      case 'move': {
        const preview = previewRef.current
        if (gesture.moved && preview) {
          onCommitRef.current(preview, { label: 'Move elements' })
        }
        break
      }
      case 'resize': {
        const preview = previewRef.current
        if (preview) onCommitRef.current(preview, { label: 'Resize element' })
        break
      }
      case 'rotate': {
        const preview = previewRef.current
        if (preview) onCommitRef.current(preview, { label: 'Rotate element' })
        break
      }
      case 'shape': {
        const size = defaultSizeFor(gesture.shape)
        const dx = point.x - gesture.start.x
        const dy = point.y - gesture.start.y
        const isClick = Math.abs(dx) * viewportRef.current.scale < 8 && Math.abs(dy) * viewportRef.current.scale < 8
        let x: number
        let y: number
        let width: number
        let height: number
        if (isClick) {
          width = 180
          height = 108
          x = gesture.start.x - width / 2
          y = gesture.start.y - height / 2
        } else {
          const box = normalizeBox(gesture.start, point)
          x = box.x
          y = box.y
          width = Math.max(size.minWidth, box.width)
          height = Math.max(size.minHeight, box.height)
        }
        if (snapToGrid) {
          x = roundTo(x, GRID_STEP)
          y = roundTo(y, GRID_STEP)
          width = roundTo(width, GRID_STEP)
          height = roundTo(height, GRID_STEP)
        }
        const element = createShape(gesture.shape, Math.round(x), Math.round(y), Math.round(width), Math.round(height), {
          stroke: DEFAULT_SHAPE_STROKE,
          fill: 'transparent',
          strokeWidth: 2,
        })
        onCommitRef.current([...currentElements, element], { label: 'Draw shape' })
        onSelectedRef.current([element.id])
        break
      }
      case 'segment': {
        const start = gesture.start
        const end = point
        const distance = Math.hypot(end.x - start.x, end.y - start.y) * viewportRef.current.scale
        let targetId: string | null = null
        if (gesture.connector && gesture.fromId) {
          const underPointer = document.elementFromPoint(event.clientX, event.clientY)
          const candidateId = findAttachedElementId(underPointer)
          const candidate = candidateId ? currentElements.find((element) => element.id === candidateId) : null
          if (candidate && candidate.id !== gesture.fromId && isTextEditable(candidate)) targetId = candidate.id
        }
        if (gesture.connector && gesture.fromId && targetId) {
          const source = currentElements.find((element) => element.id === gesture.fromId)
          const target = currentElements.find((element) => element.id === targetId)
          if (source && target) {
            const connector = createSegment('arrow', getElementCenter(source), getElementCenter(target), {
              stroke: DEFAULT_ACCENT_STROKE,
              strokeWidth: 2.5,
              fromId: source.id,
              toId: target.id,
            })
            onCommitRef.current([...currentElements, connector], { label: 'Connect elements' })
            onSelectedRef.current([connector.id])
            break
          }
        }
        if (distance > 10) {
          const type = gesture.connector ? 'arrow' : toolRef.current === 'line' ? 'line' : 'arrow'
          const segment = createSegment(type, start, end, {
            stroke: type === 'arrow' ? DEFAULT_ACCENT_STROKE : DEFAULT_SHAPE_STROKE,
            strokeWidth: 2.5,
          })
          onCommitRef.current([...currentElements, segment], { label: type === 'arrow' ? 'Draw arrow' : 'Draw line' })
          onSelectedRef.current([segment.id])
        }
        break
      }
      case 'pen': {
        if (gesture.points.length >= 2) {
          const element = createPen(gesture.points, DEFAULT_ACCENT_STROKE, 3)
          onCommitRef.current([...currentElements, element], { label: 'Draw with pen' })
          onSelectedRef.current([element.id])
        }
        break
      }
      case 'marquee': {
        const box = normalizeBox(gesture.start, point)
        if (box.width * viewportRef.current.scale < 4 && box.height * viewportRef.current.scale < 4) {
          if (!gesture.additive) onSelectedRef.current([])
        } else {
          const hits = currentElements
            .filter((element) => rectsIntersect(getElementBounds(element, currentElements), box))
            .map((element) => element.id)
          onSelectedRef.current(gesture.additive ? Array.from(new Set([...gesture.baseSelection, ...hits])) : hits)
        }
        break
      }
      case 'pan':
      default:
        break
    }

    updatePreview(null)
    updateDraft(null)
  }

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element
    if (target.closest('[data-editing="true"]')) return
    const id = findAttachedElementId(target)
    const element = id ? elementsRef.current.find((item) => item.id === id) : null
    if (element && isTextEditable(element)) {
      event.preventDefault()
      beginEditing(element)
    }
  }

  const handlePointerLeave = () => {
    if (!gestureRef.current) onCursorRef.current?.(null)
  }

  const selectionElements = useMemo(
    () => displayElements.filter((element) => selectedIds.includes(element.id)),
    [displayElements, selectedIds],
  )
  const selectionBox = useMemo(
    () => getSelectionBounds(selectionElements, displayElements),
    [selectionElements, displayElements],
  )
  const singleSelected = selectedElementsLength(selectionElements) ? selectionElements[0] : null
  const isEditing = Boolean(editing)
  const selectedRotated = Boolean(singleSelected?.rotation)

  const peerSelections = useMemo(() => {
    if (!peers.length) return []
    return peers.flatMap((peer) => {
      if (peer.boardId !== board.id || !peer.selectedIds?.length) return []
      const peerElements = displayElements.filter((element) => peer.selectedIds?.includes(element.id))
      if (peerElements.length === 0) return []
      const bounds = getSelectionBounds(peerElements, displayElements)
      return bounds ? [{ peer, bounds }] : []
    })
  }, [peers, board.id, displayElements])

  const cursorStyle =
    tool === 'hand'
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : tool === 'eraser'
          ? 'cell'
          : tool === 'sticky' || tool === 'text' || tool === 'pen'
            ? 'crosshair'
            : 'crosshair'

  return (
    <div
      ref={canvasRef}
      data-testid="whiteboard-canvas"
      className="relative h-full w-full touch-none select-none overflow-hidden"
      style={{
        cursor: cursorStyle,
        backgroundColor: '#f8f7f3',
        backgroundImage: 'radial-gradient(rgba(24,34,30,0.16) 1.1px, transparent 1.1px)',
        backgroundSize: `${24 * viewport.scale}px ${24 * viewport.scale}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => {
        const pending = pendingEditRef.current
        finishGesture(event)
        if (pending) {
          pendingEditRef.current = null
          beginEditing(pending)
        }
      }}
      onPointerCancel={(event) => {
        pendingEditRef.current = null
        finishGesture(event, true)
      }}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(event) => event.preventDefault()}
      role="region"
      aria-label={`Whiteboard canvas: ${board.title}`}
      aria-describedby="whiteboard-canvas-help"
    >
      <span id="whiteboard-canvas-help" className="sr-only">
        Use the board toolbar to choose a tool, then draw on the canvas. Selected elements can be moved, resized and
        edited from the floating toolbar.
      </span>
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})` }}
      >
        <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
          <defs>
            <marker id="wb-arrowhead" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
            </marker>
          </defs>
          {displayElements.map((element) => {
            const selected = selectedIds.includes(element.id)
            const cursor = tool === 'select' ? 'pointer' : tool === 'eraser' ? 'cell' : 'default'
            if (element.type === 'arrow' || element.type === 'line') {
              const { start, end } = resolveSegment(element, displayElements)
              const d = `M ${start.x} ${start.y} L ${end.x} ${end.y}`
              const stroke = element.stroke ?? DEFAULT_ACCENT_STROKE
              return (
                <g key={element.id} data-board-element-id={element.id} style={{ cursor, pointerEvents: 'auto' }}>
                  <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(18, (element.strokeWidth ?? 2.5) + 14)} strokeLinecap="round" />
                  <path
                    d={d}
                    fill="none"
                    stroke={selected ? 'var(--wn-accent)' : stroke}
                    strokeWidth={(element.strokeWidth ?? 2.5) + (selected ? 0.8 : 0)}
                    strokeLinecap="round"
                    markerEnd={element.type === 'arrow' ? 'url(#wb-arrowhead)' : undefined}
                    style={{ color: selected ? 'var(--wn-accent)' : stroke, pointerEvents: 'none' }}
                  />
                </g>
              )
            }
            if (element.type === 'pen' && element.points && element.points.length > 1) {
              const d = absolutePath(element)
              const stroke = element.stroke ?? DEFAULT_ACCENT_STROKE
              return (
                <g key={element.id} data-board-element-id={element.id} style={{ cursor, pointerEvents: 'auto' }}>
                  <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(18, (element.strokeWidth ?? 3) + 12)} strokeLinecap="round" strokeLinejoin="round" />
                  <path
                    d={d}
                    fill="none"
                    stroke={selected ? 'var(--wn-accent)' : stroke}
                    strokeWidth={(element.strokeWidth ?? 3) + (selected ? 0.8 : 0)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                </g>
              )
            }
            return null
          })}
        </svg>

        {displayElements.map((element) => {
          if (element.type === 'arrow' || element.type === 'line' || element.type === 'pen') return null
          const selected = selectedIds.includes(element.id)
          const rotation = element.rotation ?? 0
          const isElementEditing = editing?.id === element.id
          const commonStyle: React.CSSProperties = {
            position: 'absolute',
            left: element.x,
            top: element.y,
            width: element.width,
            height: element.height,
            transform: rotation ? `rotate(${rotation}deg)` : undefined,
            transformOrigin: 'center',
            cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'cell' : tool === 'hand' ? 'grab' : 'default',
            touchAction: 'none',
          }

          if (element.type === 'sticky') {
            return (
              <div
                key={element.id}
                data-board-element-id={element.id}
                style={{
                  ...commonStyle,
                  backgroundColor: element.color ?? '#f7e3a1',
                  borderRadius: 7,
                  boxShadow: selected ? '0 0 0 2px var(--wn-accent), 0 10px 22px -12px rgba(24,34,30,0.35)' : '0 8px 16px -10px rgba(24,34,30,0.28), 0 1px 0 rgba(255,255,255,0.5) inset',
                  padding: 16,
                  color: '#18221e',
                }}
                className="overflow-hidden"
              >
                {isElementEditing ? (
                  <EditableText
                    value={editing?.text ?? ''}
                    onChange={(text) => setEditingState({ id: element.id, text })}
                    onBlur={commitEditing}
                    onCancel={cancelEditing}
                    style={{ fontSize: 15, lineHeight: 1.38, color: '#18221e' }}
                  />
                ) : (
                  <div className="h-full w-full overflow-hidden whitespace-pre-wrap break-words text-[15px] font-medium leading-[1.38]">
                    {element.text || <span className="italic text-black/30">Double-click to write…</span>}
                  </div>
                )}
              </div>
            )
          }

          if (element.type === 'text') {
            return (
              <div
                key={element.id}
                data-board-element-id={element.id}
                style={{
                  ...commonStyle,
                  color: element.color ?? '#18221e',
                  fontSize: element.fontSize ?? 20,
                  fontWeight: 700,
                  lineHeight: 1.28,
                  padding: 4,
                  borderRadius: 8,
                  boxShadow: selected ? '0 0 0 2px var(--wn-accent)' : undefined,
                }}
                className="overflow-hidden"
              >
                {isElementEditing ? (
                  <EditableText
                    value={editing?.text ?? ''}
                    onChange={(text) => setEditingState({ id: element.id, text })}
                    onBlur={commitEditing}
                    onCancel={cancelEditing}
                    style={{ fontSize: element.fontSize ?? 20, fontWeight: 700, lineHeight: 1.28, color: element.color ?? '#18221e' }}
                  />
                ) : (
                  <div className="h-full w-full overflow-hidden whitespace-pre-wrap break-words">
                    {element.text || <span className="font-medium italic text-black/30">Type something…</span>}
                  </div>
                )}
              </div>
            )
          }

          // rect and ellipse are DOM shapes so they remain crisp at every zoom level.
          return (
            <div
              key={element.id}
              data-board-element-id={element.id}
              style={{
                ...commonStyle,
                borderRadius: element.type === 'ellipse' ? '50%' : 12,
                border: `${element.strokeWidth ?? 2}px solid ${element.stroke ?? DEFAULT_SHAPE_STROKE}`,
                backgroundColor: element.fill && element.fill !== 'transparent' ? element.fill : 'transparent',
                boxShadow: selected ? '0 0 0 2px var(--wn-accent), 0 0 0 5px color-mix(in srgb, var(--wn-accent) 18%, transparent)' : undefined,
                color: element.color ?? '#18221e',
                fontSize: element.fontSize ?? 16,
                fontWeight: 700,
                lineHeight: 1.3,
              }}
              className="flex items-center justify-center overflow-hidden p-2 text-center"
            >
              {isElementEditing ? (
                <EditableText
                  value={editing?.text ?? ''}
                  onChange={(text) => setEditingState({ id: element.id, text })}
                  onBlur={commitEditing}
                  onCancel={cancelEditing}
                  style={{ fontSize: element.fontSize ?? 16, fontWeight: 700, lineHeight: 1.3, color: element.color ?? '#18221e', textAlign: 'center' }}
                />
              ) : (
                <span className="whitespace-pre-wrap break-words">{element.text}</span>
              )}
            </div>
          )
        })}

        {/* Peer selection outlines: real connected tabs, drawn in that peer's colour. */}
        {peerSelections.map(({ peer, bounds }) => (
          <div
            key={`peer-selection-${peer.peerId}`}
            className="pointer-events-none absolute rounded-[8px] border-2 border-dashed"
            style={{ left: bounds.x - 6, top: bounds.y - 6, width: bounds.width + 12, height: bounds.height + 12, borderColor: peer.userColor }}
          >
            <span
              className="absolute -top-6 left-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
              style={{ backgroundColor: peer.userColor }}
            >
              {peer.userName.split(' ')[0]} · live tab
            </span>
          </div>
        ))}

        {/* Local selection box and handles. */}
        {selectionBox && tool === 'select' && !isEditing ? (
          <div
            className="pointer-events-none absolute rounded-[6px] border-2 border-[var(--wn-accent)]"
            style={{
              left: selectionBox.x - 6,
              top: selectionBox.y - 6,
              width: selectionBox.width + 12,
              height: selectionBox.height + 12,
            }}
          >
            {singleSelected && isTextEditable(singleSelected) && !selectedRotated ? (
              <>
                {(['nw', 'ne', 'se', 'sw'] as HandleDirection[]).map((handle) => {
                  const cornerStyle: React.CSSProperties =
                    handle === 'nw'
                      ? { left: -6, top: -6, cursor: 'nwse-resize' }
                      : handle === 'ne'
                        ? { right: -6, top: -6, cursor: 'nesw-resize' }
                        : handle === 'se'
                          ? { right: -6, bottom: -6, cursor: 'nwse-resize' }
                          : { left: -6, bottom: -6, cursor: 'nesw-resize' }
                  return (
                    <span
                      key={handle}
                      data-handle={handle}
                      role="button"
                      tabIndex={-1}
                      aria-label={`Resize from ${handle} corner`}
                      className="pointer-events-auto absolute size-3 rounded-[3px] border-2 border-[var(--wn-accent)] bg-white shadow-sm"
                      style={cornerStyle}
                    />
                  )
                })}
              </>
            ) : null}
            {singleSelected && isTextEditable(singleSelected) ? (
              <span
                data-handle="rotate"
                role="button"
                tabIndex={-1}
                aria-label="Rotate element"
                className="pointer-events-auto absolute left-1/2 flex size-6 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border-2 border-[var(--wn-accent)] bg-white text-[var(--wn-accent-ink)] shadow-sm active:cursor-grabbing"
                style={{ top: -34 }}
                title="Drag to rotate (hold Shift to snap to 15°)"
              >
                <RotateCw className="size-3" aria-hidden="true" />
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Draft previews while drawing. */}
        {draft?.kind === 'shape' ? (
          <div
            className="pointer-events-none absolute border-2 border-dashed"
            style={{
              left: Math.min(draft.start.x, draft.end.x),
              top: Math.min(draft.start.y, draft.end.y),
              width: Math.abs(draft.end.x - draft.start.x),
              height: Math.abs(draft.end.y - draft.start.y),
              borderRadius: draft.shape === 'ellipse' ? '50%' : 12,
              borderColor: DEFAULT_SHAPE_STROKE,
              backgroundColor: 'rgba(27,122,103,0.06)',
            }}
          />
        ) : null}
        {draft?.kind === 'segment' ? (
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
            <line
              x1={draft.start.x}
              y1={draft.start.y}
              x2={draft.end.x}
              y2={draft.end.y}
              stroke={draft.connector ? 'var(--wn-accent)' : DEFAULT_ACCENT_STROKE}
              strokeWidth={2.5}
              strokeDasharray={draft.connector ? '6 5' : undefined}
              strokeLinecap="round"
            />
          </svg>
        ) : null}
        {draft?.kind === 'pen' ? (
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
            <path
              d={draft.points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')}
              fill="none"
              stroke={DEFAULT_ACCENT_STROKE}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
        {draft?.kind === 'marquee' ? (
          <div
            className="pointer-events-none absolute rounded-[4px] border border-[var(--wn-accent)] bg-[color-mix(in_srgb,var(--wn-accent)_10%,transparent)]"
            style={normalizeBox(draft.start, draft.end)}
          />
        ) : null}
      </div>

      {/* Real connected tabs' cursors, in screen space. */}
      {peers
        .filter((peer) => peer.boardId === board.id && peer.cursor)
        .map((peer) => {
          const cursor = peer.cursor!
          return (
            <div
              key={`cursor-${peer.peerId}`}
              className="pointer-events-none absolute z-30"
              style={{ left: cursor.x * viewport.scale + viewport.x, top: cursor.y * viewport.scale + viewport.y }}
              aria-hidden="true"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" style={{ color: peer.userColor }}>
                <path d="M2 2 L15 8.2 L9.3 10 L7 15.6 Z" fill="currentColor" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
              </svg>
              <span className="ml-3 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold text-white shadow-sm" style={{ backgroundColor: peer.userColor }}>
                {peer.userName.split(' ')[0]}
                <span className="font-semibold opacity-80">live tab</span>
              </span>
            </div>
          )
        })}

      <DemoCursors participants={demoParticipants} containerRef={canvasRef} enabled={showDemoPreview} />

      {elements.length === 0 && tool !== 'hand' ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="max-w-[330px] rounded-[16px] border border-[rgba(24,34,30,0.12)] bg-[rgba(252,251,247,0.86)] px-6 py-5 text-center shadow-sm backdrop-blur-sm">
            <p className="text-sm font-extrabold tracking-[-0.015em] text-[#18221e]">A blank canvas, ready when you are</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5f6b65]">
              Pick the sticky note tool (<kbd className="rounded border border-black/10 bg-white px-1 text-[0.65rem]">S</kbd>) and click anywhere. Pan with the hand tool or Space + drag; zoom with Ctrl/⌘ + scroll.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
})

function selectedElementsLength(elements: BoardElement[]): number {
  return elements.length
}

function EditableText({
  value,
  onChange,
  onBlur,
  onCancel,
  style,
}: {
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  onCancel: () => void
  style: React.CSSProperties
}) {
  return (
    <textarea
      data-editing="true"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onCancel()
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key !== 'Escape') event.stopPropagation()
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
      autoFocus
      onFocus={(event) => {
        const length = event.currentTarget.value.length
        event.currentTarget.setSelectionRange(length, length)
      }}
      placeholder="Write something…"
      aria-label="Edit element text"
      className="h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-inherit outline-none placeholder:text-black/30"
      style={{ ...style, fontFamily: 'inherit' }}
    />
  )
}

export type { BoardCommitOptions, CommitBoardElements, Viewport, WhiteboardTool }
