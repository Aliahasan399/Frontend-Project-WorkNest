import type { BoardElement } from '@/types/domain'

export type WhiteboardTool =
  | 'select'
  | 'hand'
  | 'sticky'
  | 'text'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'connector'
  | 'line'
  | 'pen'
  | 'eraser'

export interface Viewport {
  x: number
  y: number
  scale: number
}

export interface WhiteboardCanvasHandle {
  zoomIn: () => void
  zoomOut: () => void
  fitToScreen: () => void
  resetZoom: () => void
  getScale: () => number
}

export interface BoardCommitOptions {
  label?: string
}

export type CommitBoardElements = (next: BoardElement[], options?: BoardCommitOptions) => void
