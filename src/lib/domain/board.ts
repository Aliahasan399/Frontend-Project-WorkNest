import type { BoardElement, BoardElementType, BoardPoint } from '@/types/domain'
import { STICKY_COLORS } from '@/lib/domain/constants'
import { createId } from '@/lib/utils'

export const DEFAULT_STICKY_COLOR = STICKY_COLORS[0].value
export const DEFAULT_SHAPE_STROKE = '#3d4a44'
export const DEFAULT_ACCENT_STROKE = '#1b7a67'
export const DEFAULT_TEXT_COLOR = '#18221e'

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

export function createSticky(x: number, y: number, text = '', color = DEFAULT_STICKY_COLOR): BoardElement {
  return {
    id: createId('el'),
    type: 'sticky',
    x,
    y,
    width: 188,
    height: 138,
    text,
    color,
  }
}

export function createTextElement(x: number, y: number, text = '', color = DEFAULT_TEXT_COLOR): BoardElement {
  return {
    id: createId('el'),
    type: 'text',
    x,
    y,
    width: 220,
    height: 48,
    text,
    color,
    fontSize: 20,
  }
}

export function createShape(
  type: Extract<BoardElementType, 'rect' | 'ellipse'>,
  x: number,
  y: number,
  width = 180,
  height = 108,
  options: Partial<BoardElement> = {},
): BoardElement {
  return {
    id: createId('el'),
    type,
    x,
    y,
    width,
    height,
    text: '',
    stroke: DEFAULT_SHAPE_STROKE,
    fill: 'transparent',
    strokeWidth: 2,
    ...options,
  }
}

export function createSegment(
  type: Extract<BoardElementType, 'arrow' | 'line'>,
  start: BoardPoint,
  end: BoardPoint,
  options: Partial<BoardElement> = {},
): BoardElement {
  const dx = end.x - start.x
  const dy = end.y - start.y
  return {
    id: createId('el'),
    type,
    x: start.x,
    y: start.y,
    width: Math.abs(dx),
    height: Math.abs(dy),
    points: [
      { x: 0, y: 0 },
      { x: dx, y: dy },
    ],
    stroke: options.stroke ?? DEFAULT_ACCENT_STROKE,
    strokeWidth: options.strokeWidth ?? 2.5,
    ...options,
  }
}

export function createPen(points: BoardPoint[], color = DEFAULT_ACCENT_STROKE, strokeWidth = 3): BoardElement {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  return {
    id: createId('el'),
    type: 'pen',
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: points.map((point) => ({ x: point.x - minX, y: point.y - minY })),
    stroke: color,
    strokeWidth,
  }
}

export function getElementCenter(element: BoardElement): BoardPoint {
  return { x: element.x + element.width / 2, y: element.y + element.height / 2 }
}

function clipToBounds(point: BoardPoint, bounds: Bounds, pad = 2): BoardPoint {
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
  const dx = point.x - center.x
  const dy = point.y - center.y
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return center
  const halfW = Math.max(1, bounds.width / 2 + pad)
  const halfH = Math.max(1, bounds.height / 2 + pad)
  const scale = 1 / Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH)
  return { x: center.x + dx * scale, y: center.y + dy * scale }
}

/** Resolves free segments and attached connectors into absolute endpoints. */
export function resolveSegment(element: BoardElement, all: BoardElement[]): { start: BoardPoint; end: BoardPoint } {
  const fallbackStart = {
    x: element.x + (element.points?.[0]?.x ?? 0),
    y: element.y + (element.points?.[0]?.y ?? 0),
  }
  const fallbackEnd = {
    x: element.x + (element.points?.[1]?.x ?? element.width),
    y: element.y + (element.points?.[1]?.y ?? element.height),
  }
  const from = element.fromId ? all.find((item) => item.id === element.fromId) : undefined
  const to = element.toId ? all.find((item) => item.id === element.toId) : undefined
  if (!from && !to) return { start: fallbackStart, end: fallbackEnd }

  const fromCenter = from ? getElementCenter(from) : fallbackStart
  const toCenter = to ? getElementCenter(to) : fallbackEnd
  const startBounds = from ? getElementBounds(from, all) : null
  const endBounds = to ? getElementBounds(to, all) : null
  const start = startBounds ? clipToBounds(toCenter, startBounds, 3) : fallbackStart
  const end = endBounds ? clipToBounds(fromCenter, endBounds, 3) : fallbackEnd
  return { start, end }
}

export function getElementBounds(element: BoardElement, all: BoardElement[] = []): Bounds {
  if (element.type === 'arrow' || element.type === 'line') {
    const { start, end } = resolveSegment(element, all)
    return {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    }
  }
  if (element.type === 'pen' && element.points?.length) {
    const xs = element.points.map((point) => element.x + point.x)
    const ys = element.points.map((point) => element.y + point.y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const maxX = Math.max(...xs)
    const maxY = Math.max(...ys)
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  }
  return {
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
  }
}

export function getSelectionBounds(elements: BoardElement[], all: BoardElement[] = elements): Bounds | null {
  if (elements.length === 0) return null
  const boxes = elements.map((element) => getElementBounds(element, all))
  const minX = Math.min(...boxes.map((box) => box.x))
  const minY = Math.min(...boxes.map((box) => box.y))
  const maxX = Math.max(...boxes.map((box) => box.x + box.width))
  const maxY = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function rectsIntersect(a: Bounds, b: Bounds): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

export function moveElement(element: BoardElement, dx: number, dy: number): BoardElement {
  return { ...element, x: element.x + dx, y: element.y + dy }
}

export function cloneElements(
  elements: BoardElement[],
  selectedIds: string[],
  offset = 28,
  idFactory: (prefix: string) => string = createId,
): { created: BoardElement[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>()
  for (const id of selectedIds) idMap.set(id, idFactory('el'))
  const created = elements
    .filter((element) => selectedIds.includes(element.id))
    .map((element) => ({
      ...element,
      id: idMap.get(element.id) ?? createId('el'),
      x: element.x + offset,
      y: element.y + offset,
      fromId: element.fromId && idMap.has(element.fromId) ? idMap.get(element.fromId) : element.fromId,
      toId: element.toId && idMap.has(element.toId) ? idMap.get(element.toId) : element.toId,
      points: element.points?.map((point) => ({ ...point })),
    }))
  return { created, idMap }
}

export function removeElementsAndConnectors(elements: BoardElement[], ids: string[]): BoardElement[] {
  const idSet = new Set(ids)
  return elements.filter(
    (element) =>
      !idSet.has(element.id) &&
      !(element.fromId && idSet.has(element.fromId)) &&
      !(element.toId && idSet.has(element.toId)),
  )
}

export function nextElementIndex(elements: BoardElement[]): string[] {
  return elements.map((element) => element.id)
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    for (let index = 0; index < a.length; index += 1) {
      if (!valuesEqual(a[index], b[index])) return false
    }
    return true
  }
  const aKeys = Object.keys(a)
  const bKeys = Object.keys(b)
  if (aKeys.length !== bKeys.length) return false
  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false
    if (!valuesEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false
  }
  return true
}

/** Structural equality that short-circuits on identical element references. */
export function areBoardElementsEqual(a: BoardElement[], b: BoardElement[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) {
    if (!valuesEqual(a[index], b[index])) return false
  }
  return true
}

export function findAttachedElementId(target: Element | null): string | null {
  if (!(target instanceof Element)) return null
  const holder = target.closest('[data-board-element-id]')
  return holder?.getAttribute('data-board-element-id') ?? null
}
