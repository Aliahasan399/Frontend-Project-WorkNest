import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useViewport,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type OnNodeDrag,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { toPng } from 'html-to-image'
import {
  ChevronDown,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Maximize2,
  Minus,
  MoreHorizontal,
  Network,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { MindMap, MindMapNode } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/feedback'
import { Field, Input, Textarea } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { SimpleSelect } from '@/components/ui/select'
import { useWorkNestStore } from '@/store/worknestStore'
import { SHAPE_COLORS } from '@/lib/domain/constants'
import { downloadTextFile, isEditableTarget, slugify, truncate } from '@/lib/utils'

const NODE_WIDTH = 214
const NODE_HEIGHT_ESTIMATE = 66
const H_GAP = 82
const V_GAP = 18

interface MindMapNodeData extends Record<string, unknown> {
  node: MindMapNode
  isRoot: boolean
  childCount: number
  hiddenChildCount: number
  onAddChild: (nodeId: string) => void
  onToggleCollapse: (nodeId: string) => void
}

type MindMapFlowNode = Node<MindMapNodeData, 'mindMap'>

function MindMapNodeCard({ data, selected }: NodeProps<MindMapFlowNode>) {
  const { node, isRoot, childCount, hiddenChildCount, onAddChild, onToggleCollapse } = data
  const { zoom } = useViewport()
  // At fit-to-screen zoom the node card is scaled down; keep the larger inspector
  // controls as the target and only show inline node actions once they are tappable.
  const showNodeActions = zoom >= 0.76
  const accent = node.color ?? '#1b7a67'
  return (
    <div
      className="group relative flex min-h-[62px] w-[214px] items-center gap-2.5 rounded-[13px] border-2 px-3 py-2.5 shadow-card transition-shadow"
      style={{
        borderColor: selected ? 'var(--wn-focus)' : accent,
        backgroundColor: isRoot ? accent : 'var(--wn-raised)',
        color: isRoot ? '#ffffff' : 'var(--wn-ink)',
        boxShadow: selected ? '0 0 0 4px color-mix(in srgb, var(--wn-focus) 20%, transparent)' : undefined,
      }}
      data-testid={`mindmap-node-${node.id}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="in"
        style={{ opacity: isRoot ? 0 : undefined, pointerEvents: isRoot ? 'none' : undefined, backgroundColor: accent }}
      />
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[0.62rem] font-extrabold"
        style={{
          backgroundColor: isRoot ? 'rgba(255,255,255,0.2)' : `color-mix(in srgb, ${accent} 16%, var(--wn-raised))`,
          color: isRoot ? '#ffffff' : accent,
        }}
        aria-hidden="true"
      >
        {childCount}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[0.8rem] font-bold leading-snug tracking-[-0.01em]">{node.text}</p>
        {node.description ? (
          <p className="mt-0.5 line-clamp-1 text-[0.66rem] leading-relaxed" style={{ color: isRoot ? 'rgba(255,255,255,0.92)' : 'var(--wn-faint)' }}>
            {node.description}
          </p>
        ) : null}
      </div>
      {showNodeActions ? (
        <div className="nodrag nopan flex shrink-0 flex-col gap-1">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onAddChild(node.id)
            }}
            onPointerDown={(event) => event.stopPropagation()}
            className="inline-flex size-8 items-center justify-center rounded-[8px] transition-colors"
            style={{
              backgroundColor: isRoot ? 'rgba(255,255,255,0.16)' : 'var(--wn-muted)',
              color: isRoot ? '#ffffff' : 'var(--wn-ink-soft)',
            }}
            aria-label={`Add child idea to ${node.text}`}
            title="Add child idea"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
          {childCount > 0 ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onToggleCollapse(node.id)
              }}
              onPointerDown={(event) => event.stopPropagation()}
              className="inline-flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-[8px] px-1 text-[0.62rem] font-bold transition-colors"
              style={{
                backgroundColor: isRoot ? 'rgba(255,255,255,0.16)' : 'var(--wn-muted)',
                color: isRoot ? '#ffffff' : 'var(--wn-ink-soft)',
              }}
              aria-label={node.collapsed ? `Expand ${hiddenChildCount} hidden branch${hiddenChildCount === 1 ? '' : 'es'} of ${node.text}` : `Collapse ${childCount} branch${childCount === 1 ? '' : 'es'} of ${node.text}`}
              title={node.collapsed ? `Expand ${hiddenChildCount} hidden node${hiddenChildCount === 1 ? '' : 's'}` : 'Collapse branches'}
            >
              {node.collapsed ? <ChevronRight className="size-3" aria-hidden="true" /> : <ChevronDown className="size-3" aria-hidden="true" />}
              {node.collapsed ? hiddenChildCount : childCount}
            </button>
          ) : null}
        </div>
      ) : null}
      <Handle type="source" position={Position.Right} id="out" style={{ backgroundColor: accent }} />
    </div>
  )
}

const NODE_TYPES = { mindMap: MindMapNodeCard }

interface LayoutResult {
  positions: Map<string, { x: number; y: number }>
  visibleIds: string[]
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null
}

function computeLayout(map: MindMap): LayoutResult {
  const byId = new Map(map.nodes.map((node) => [node.id, node]))
  const children = new Map<string, MindMapNode[]>()
  for (const node of map.nodes) {
    if (!node.parentId || !byId.has(node.parentId)) continue
    const list = children.get(node.parentId) ?? []
    list.push(node)
    children.set(node.parentId, list)
  }
  const positions = new Map<string, { x: number; y: number }>()
  const visibleIds: string[] = []
  let cursorY = 0

  const visit = (nodeId: string, depth: number): number => {
    const node = byId.get(nodeId)
    if (!node) return 0
    visibleIds.push(nodeId)
    const childNodes = node.collapsed ? [] : (children.get(nodeId) ?? []).filter((child) => byId.has(child.id))
    let y: number
    if (childNodes.length === 0) {
      y = cursorY
      cursorY += NODE_HEIGHT_ESTIMATE + V_GAP
    } else {
      const childYs = childNodes.map((child) => visit(child.id, depth + 1))
      y = (childYs[0] + childYs[childYs.length - 1]) / 2
    }
    const computed = { x: depth * (NODE_WIDTH + H_GAP), y }
    positions.set(nodeId, node.position ?? computed)
    return computed.y
  }

  if (byId.has(map.rootId)) visit(map.rootId, 0)

  let bounds: LayoutResult['bounds'] = null
  for (const id of visibleIds) {
    const p = positions.get(id)
    if (!p) continue
    if (!bounds) bounds = { minX: p.x, minY: p.y, maxX: p.x + NODE_WIDTH, maxY: p.y + NODE_HEIGHT_ESTIMATE }
    else {
      bounds.minX = Math.min(bounds.minX, p.x)
      bounds.minY = Math.min(bounds.minY, p.y)
      bounds.maxX = Math.max(bounds.maxX, p.x + NODE_WIDTH)
      bounds.maxY = Math.max(bounds.maxY, p.y + NODE_HEIGHT_ESTIMATE)
    }
  }
  return { positions, visibleIds, bounds }
}

function descendantsOf(map: MindMap, nodeId: string): Set<string> {
  const result = new Set<string>()
  const stack = map.nodes.filter((node) => node.parentId === nodeId).map((node) => node.id)
  while (stack.length > 0) {
    const current = stack.pop()!
    if (result.has(current)) continue
    result.add(current)
    for (const child of map.nodes) if (child.parentId === current) stack.push(child.id)
  }
  return result
}

export default function MindMapEditorPage() {
  const { mapId } = useParams<{ mapId: string }>()
  const maps = useWorkNestStore((state) => state.data.mindMaps)
  const map = maps.find((item) => item.id === mapId)
  if (!map) {
    return (
      <EmptyState
        icon={<Network />}
        title="Mind map not found"
        description="This diagram may have been deleted or belongs to another workspace."
        action={
          <Button asChild>
            <Link to="/app/mindmaps">Back to mind maps</Link>
          </Button>
        }
        className="mt-10"
      />
    )
  }
  return (
    <ReactFlowProvider>
      <MindMapEditor key={map.id} map={map} />
    </ReactFlowProvider>
  )
}

function MindMapEditor({ map }: { map: MindMap }) {
  const navigate = useNavigate()
  const { fitView, zoomIn, zoomOut } = useReactFlow()
  const updateMindMap = useWorkNestStore((state) => state.updateMindMap)
  const deleteMindMap = useWorkNestStore((state) => state.deleteMindMap)
  const restoreMindMap = useWorkNestStore((state) => state.restoreMindMap)
  const addMindMapNode = useWorkNestStore((state) => state.addMindMapNode)
  const updateMindMapNode = useWorkNestStore((state) => state.updateMindMapNode)
  const deleteMindMapNode = useWorkNestStore((state) => state.deleteMindMapNode)
  const reparentMindMapNode = useWorkNestStore((state) => state.reparentMindMapNode)
  const resetMindMapLayout = useWorkNestStore((state) => state.resetMindMapLayout)
  const projects = useWorkNestStore((state) => state.data.projects)
  const canvasRef = useRef<HTMLDivElement>(null)

  const [selectedNodeId, setSelectedNodeId] = useState<string>(map.rootId)
  const [titleDraft, setTitleDraft] = useState(map.title)
  const [descriptionDraft, setDescriptionDraft] = useState(map.description)
  const [nodeTextDraft, setNodeTextDraft] = useState('')
  const [nodeDescriptionDraft, setNodeDescriptionDraft] = useState('')
  const [deleteMapOpen, setDeleteMapOpen] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)

  const selectedNode = useMemo(() => map.nodes.find((node) => node.id === selectedNodeId) ?? map.nodes[0], [map.nodes, selectedNodeId])
  const selectedChildCount = useMemo(
    () => (selectedNode ? map.nodes.filter((node) => node.parentId === selectedNode.id).length : 0),
    [map.nodes, selectedNode],
  )
  const layout = useMemo(() => computeLayout(map), [map])
  const project = projects.find((item) => item.id === map.projectId)

  useEffect(() => {
    setTitleDraft(map.title)
    setDescriptionDraft(map.description)
  }, [map.title, map.description])

  useEffect(() => {
    if (!selectedNode) return
    setNodeTextDraft(selectedNode.text)
    setNodeDescriptionDraft(selectedNode.description ?? '')
  }, [selectedNode?.id, selectedNode?.text, selectedNode?.description]) // eslint-disable-line react-hooks/exhaustive-deps

  const [nodes, setNodes, onNodesChange] = useNodesState<MindMapFlowNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  useEffect(() => {
    const builtNodes: MindMapFlowNode[] = []
    for (const id of layout.visibleIds) {
      const node = map.nodes.find((item) => item.id === id)
      const position = layout.positions.get(id)
      if (!node || !position) continue
      const allChildren = map.nodes.filter((item) => item.parentId === id)
      builtNodes.push({
        id,
        type: 'mindMap',
        position,
        selected: id === selectedNodeId,
        data: {
          node,
          isRoot: id === map.rootId,
          childCount: allChildren.length,
          hiddenChildCount: allChildren.length,
          onAddChild: (parentId: string) => {
            const newId = useWorkNestStore.getState().addMindMapNode(map.id, parentId)
            if (newId) {
              setSelectedNodeId(newId)
              toast.success('Idea added — edit it in the inspector')
            }
          },
          onToggleCollapse: (targetId: string) => {
            const state = useWorkNestStore.getState()
            const current = state.data.mindMaps.find((item) => item.id === map.id)?.nodes.find((item) => item.id === targetId)
            if (!current) return
            state.updateMindMapNode(map.id, targetId, { collapsed: !current.collapsed })
            if (!current.collapsed) setSelectedNodeId((selected) => (selected === targetId ? selected : targetId))
          },
        },
      })
    }
    setNodes(builtNodes)

    const visible = new Set(layout.visibleIds)
    const nextEdges: Edge[] = map.nodes
      .filter((node) => node.parentId && visible.has(node.id) && visible.has(node.parentId))
      .map((node) => ({
        id: `${node.parentId}-${node.id}`,
        source: node.parentId as string,
        target: node.id,
        sourceHandle: 'out',
        targetHandle: 'in',
        type: 'smoothstep',
        style: { stroke: 'var(--wn-line-strong)', strokeWidth: 2 },
      }))
    setEdges(nextEdges)
  }, [map, layout, selectedNodeId, setNodes, setEdges])

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return
      if (connection.source === connection.target) return
      const ok = reparentMindMapNode(map.id, connection.source, connection.target)
      if (!ok) {
        toast.error('That connection would create a loop', { description: 'A branch cannot become a child of one of its own descendants.' })
      } else {
        toast.success('Branch connected', { description: `${truncate(map.nodes.find((node) => node.id === connection.source)?.text ?? 'Idea', 24)} is now under ${truncate(map.nodes.find((node) => node.id === connection.target)?.text ?? 'Idea', 24)}` })
      }
    },
    [map.id, map.nodes, reparentMindMapNode],
  )

  const handleNodeDragStop = useCallback<OnNodeDrag<MindMapFlowNode>>(
    (_event, node) => {
      updateMindMapNode(map.id, node.id, { position: { x: node.position.x, y: node.position.y } })
    },
    [map.id, updateMindMapNode],
  )

  const handleAddChild = (parentId: string) => {
    const newId = addMindMapNode(map.id, parentId)
    if (!newId) {
      toast.error('Could not add a node under that idea.')
      return
    }
    setSelectedNodeId(newId)
    toast.success('Idea added — edit it in the inspector')
  }

  const handleDeleteNode = () => {
    if (!selectedNode || selectedNode.id === map.rootId) return
    const parentId = selectedNode.parentId ?? map.rootId
    const ok = deleteMindMapNode(map.id, selectedNode.id)
    if (ok) {
      setSelectedNodeId(parentId)
      toast.success('Node deleted', { description: 'Its children moved up to the parent branch.' })
    }
  }

  const handleReparent = (newParentId: string) => {
    if (!selectedNode || selectedNode.id === map.rootId) return
    const ok = reparentMindMapNode(map.id, selectedNode.id, newParentId)
    if (!ok) toast.error('That move would create a loop or the parent no longer exists.')
  }

  const commitTitle = () => {
    const next = titleDraft.trim()
    if (!next) {
      setTitleDraft(map.title)
      return
    }
    if (next !== map.title) updateMindMap(map.id, { title: next })
  }

  const commitDescription = () => {
    if (descriptionDraft.trim() !== map.description) updateMindMap(map.id, { description: descriptionDraft })
  }

  const commitNodeText = () => {
    if (!selectedNode) return
    const next = nodeTextDraft.trim()
    if (!next) {
      setNodeTextDraft(selectedNode.text)
      return
    }
    if (next !== selectedNode.text) updateMindMapNode(map.id, selectedNode.id, { text: next })
  }

  const commitNodeDescription = () => {
    if (!selectedNode) return
    if (nodeDescriptionDraft.trim() !== (selectedNode.description ?? '')) {
      updateMindMapNode(map.id, selectedNode.id, { description: nodeDescriptionDraft })
    }
  }

  const handleExportJson = () => {
    downloadTextFile(
      `${slugify(map.title) || 'worknest-mindmap'}.json`,
      JSON.stringify({ format: 'worknest.mindmap', version: 1, exportedAt: new Date().toISOString(), title: map.title, description: map.description, rootId: map.rootId, nodes: map.nodes }, null, 2),
      'application/json;charset=utf-8',
    )
    toast.success('Mind map JSON exported')
  }

  const handleExportPng = async () => {
    if (!canvasRef.current) return
    setExportBusy(true)
    try {
      const dataUrl = await toPng(canvasRef.current, {
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--wn-surface').trim() || '#fcfbf7',
        pixelRatio: 2,
        filter: (node) => !(node instanceof HTMLElement && node.dataset.exportIgnore === 'true'),
      })
      const anchor = document.createElement('a')
      anchor.href = dataUrl
      anchor.download = `${slugify(map.title) || 'worknest-mindmap'}.png`
      anchor.click()
      toast.success('Mind map PNG exported')
    } catch {
      toast.error('PNG export failed in this browser', { description: 'Export JSON instead; all nodes and branches are preserved.' })
    } finally {
      setExportBusy(false)
    }
  }

  const handleDeleteMap = () => {
    const removed = deleteMindMap(map.id)
    setDeleteMapOpen(false)
    navigate('/app/mindmaps')
    if (removed) toast.success('Mind map deleted', { action: { label: 'Undo', onClick: () => restoreMindMap(removed) } })
  }

  // Delete key removes the selected branch when focus is not inside an input.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedNode && selectedNode.id !== map.rootId) {
        event.preventDefault()
        handleDeleteNode()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  const parentOptions = useMemo(() => {
    if (!selectedNode) return []
    const blocked = descendantsOf(map, selectedNode.id)
    blocked.add(selectedNode.id)
    return map.nodes
      .filter((node) => !blocked.has(node.id))
      .map((node) => ({ value: node.id, label: truncate(node.text, 34) }))
  }, [map, selectedNode])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button asChild variant="ghost" size="icon-sm" className="shrink-0">
            <Link to="/app/mindmaps" aria-label="Back to mind maps">
              <ChevronDown className="size-4 rotate-90" aria-hidden="true" />
            </Link>
          </Button>
          <div className="min-w-0">
            <input
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  setTitleDraft(map.title)
                  event.currentTarget.blur()
                }
              }}
              aria-label="Mind map title"
              maxLength={160}
              className="w-full max-w-[520px] rounded-[7px] bg-transparent px-1 py-0.5 text-[1.2rem] font-extrabold tracking-[-0.03em] text-ink outline-none transition-colors hover:bg-muted/60 focus:bg-raised focus:ring-2 focus:ring-[var(--wn-focus)] sm:text-[1.35rem]"
            />
            <div className="mt-0.5 flex flex-wrap items-center gap-2 px-1 text-[0.7rem] text-faint">
              {project ? (
                <Link to={`/app/projects/${project.id}/overview`} className="inline-flex min-h-6 items-center gap-1.5 rounded-[4px] py-0.5 font-semibold hover:text-ink">
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                  {project.name}
                </Link>
              ) : (
                <span>Workspace diagram</span>
              )}
              <span aria-hidden="true">·</span>
              <span>{map.nodes.length} nodes</span>
              <span aria-hidden="true">·</span>
              <span>{layout.visibleIds.length} visible</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" disabled={exportBusy}>
                {exportBusy ? 'Rendering…' : <Download className="size-3.5" aria-hidden="true" />}
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void handleExportPng()}>
                <ImageIcon aria-hidden="true" />
                Export as PNG
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportJson}>
                <Download aria-hidden="true" />
                Export as JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Mind map actions">
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => resetMindMapLayout(map.id)}>
                <RotateCcw aria-hidden="true" />
                Reset auto layout
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setDeleteMapOpen(true)}>
                <Trash2 aria-hidden="true" />
                Delete mind map
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-[18px] border border-line bg-surface shadow-card" aria-label="Mind map canvas">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => void zoomIn({ duration: 180 })} aria-label="Zoom in" title="Zoom in">
                <Plus className="size-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => void zoomOut({ duration: 180 })} aria-label="Zoom out" title="Zoom out">
                <Minus className="size-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void fitView({ padding: 0.2, duration: 300 })}>
                <Maximize2 className="size-3.5" aria-hidden="true" />
                Fit to screen
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden text-[0.68rem] text-faint sm:inline">Drag from a node’s right dot to another node’s left dot to connect</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleAddChild(selectedNode?.id ?? map.rootId)}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add child idea
              </Button>
            </div>
          </div>
          <div ref={canvasRef} className="h-[62dvh] min-h-[500px] w-full xl:h-[calc(100dvh-286px)]">
            <ReactFlow<MindMapFlowNode, Edge>
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={handleConnect}
              onNodeDragStop={handleNodeDragStop}
              onNodeClick={(_event, node) => setSelectedNodeId(node.id)}
              onPaneClick={() => setSelectedNodeId((current) => current || map.rootId)}
              fitView
              fitViewOptions={{ padding: 0.2, maxZoom: 1.1 }}
              minZoom={0.2}
              maxZoom={2}
              nodesConnectable
              deleteKeyCode={null}
              proOptions={{ hideAttribution: false }}
              aria-label={`Mind map: ${map.title}`}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="var(--wn-line-strong)" />
            </ReactFlow>
          </div>
        </section>

        <aside className="min-w-0 space-y-4" aria-label="Mind map inspector">
          <section className="surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[0.9rem] font-bold text-ink">Selected idea</h2>
                <p className="mt-0.5 text-[0.68rem] text-faint">
                  {selectedNode?.id === map.rootId ? 'Root node · always visible' : 'Changes update the diagram live'}
                </p>
              </div>
              {selectedNode ? (
                <span
                  className="size-4 shrink-0 rounded-full border border-line"
                  style={{ backgroundColor: selectedNode.color ?? '#1b7a67' }}
                  aria-hidden="true"
                />
              ) : null}
            </div>

            {selectedNode ? (
              <div className="mt-4 space-y-3.5">
                <Field label="Node text" htmlFor="mindmap-node-text" required>
                  <Input
                    id="mindmap-node-text"
                    value={nodeTextDraft}
                    onChange={(event) => setNodeTextDraft(event.target.value)}
                    onBlur={commitNodeText}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        event.currentTarget.blur()
                      }
                    }}
                    maxLength={120}
                  />
                </Field>
                <Field label="Description" htmlFor="mindmap-node-description" hint="Optional context shown under the node title.">
                  <Textarea
                    id="mindmap-node-description"
                    value={nodeDescriptionDraft}
                    onChange={(event) => setNodeDescriptionDraft(event.target.value)}
                    onBlur={commitNodeDescription}
                    className="min-h-[74px] text-xs"
                    maxLength={500}
                    placeholder="What does this branch mean? What should happen next?"
                  />
                </Field>
                <div>
                  <p className="wn-label">Node colour</p>
                  <div className="flex flex-wrap gap-2">
                    {SHAPE_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => updateMindMapNode(map.id, selectedNode.id, { color })}
                        className={`size-6 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-110 ${
                          (selectedNode.color ?? '#1b7a67') === color ? 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]' : ''
                        }`}
                        style={{ backgroundColor: color }}
                        aria-label={`Use node colour ${color}`}
                        aria-pressed={(selectedNode.color ?? '#1b7a67') === color}
                      />
                    ))}
                  </div>
                </div>

                {selectedNode.id !== map.rootId ? (
                  <div>
                    <label className="wn-label" htmlFor="mindmap-reparent">
                      Parent branch
                    </label>
                    <SimpleSelect
                      value={selectedNode.parentId ?? map.rootId}
                      onValueChange={handleReparent}
                      options={parentOptions}
                      ariaLabel="Move node under another branch"
                    />
                    <p className="mt-1.5 text-[0.66rem] leading-relaxed text-faint">
                      Descendants are hidden here so the tree can never loop. You can also drag between handles on the canvas.
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2 border-t border-line pt-3.5">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => handleAddChild(selectedNode.id)}>
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add child
                  </Button>
                  {selectedChildCount > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => updateMindMapNode(map.id, selectedNode.id, { collapsed: !selectedNode.collapsed })}
                      title={selectedNode.collapsed ? 'Show collapsed branches' : 'Hide child branches'}
                    >
                      {selectedNode.collapsed ? (
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                      )}
                      {selectedNode.collapsed ? 'Expand' : 'Collapse'}
                    </Button>
                  ) : null}
                  <Button
                    variant="danger-ghost"
                    size="sm"
                    disabled={selectedNode.id === map.rootId}
                    onClick={handleDeleteNode}
                    title={selectedNode.id === map.rootId ? 'The root idea cannot be deleted' : 'Delete selected branch'}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
                {selectedNode.id === map.rootId ? (
                  <p className="text-[0.66rem] leading-relaxed text-faint">The root idea cannot be deleted, but you can rename it or change its colour.</p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="surface-card p-4">
            <h2 className="text-[0.9rem] font-bold text-ink">About this map</h2>
            <div className="mt-3.5 space-y-3">
              <Field label="Description" htmlFor="mindmap-map-description">
                <Textarea
                  id="mindmap-map-description"
                  value={descriptionDraft}
                  onChange={(event) => setDescriptionDraft(event.target.value)}
                  onBlur={commitDescription}
                  className="min-h-[68px] text-xs"
                  maxLength={1000}
                  placeholder="What is this diagram for?"
                />
              </Field>
              <div className="flex items-center justify-between rounded-[10px] bg-surface px-3 py-2.5">
                <span className="text-xs text-faint">Manual node positions</span>
                <Button variant="ghost" size="xs" onClick={() => resetMindMapLayout(map.id)}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Reset layout
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="outline">Collapse branches from the inspector</Badge>
                <Badge tone="outline">Drag nodes to reposition</Badge>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteMapOpen}
        onOpenChange={setDeleteMapOpen}
        title="Delete this mind map?"
        description={`“${map.title}” and all ${map.nodes.length} nodes will be removed. The delete toast lets you undo.`}
        confirmLabel="Delete mind map"
        destructive
        onConfirm={handleDeleteMap}
      />
      <span className="sr-only">Use the inspector to rename, recolour, reparent, add or delete the selected idea.</span>
    </div>
  )
}
