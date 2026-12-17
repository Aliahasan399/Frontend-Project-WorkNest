import { z } from 'zod'
import type { BoardElement, BoardPoint, Whiteboard } from '@/types/domain'
import { getSelectionBounds, resolveSegment } from '@/lib/domain/board'
import { boardElementSchema } from '@/lib/validation/schemas'
import { downloadBlob, downloadTextFile, slugify } from '@/lib/utils'

export const whiteboardImportSchema = z.object({
  format: z.literal('worknest.whiteboard'),
  version: z.literal(1),
  title: z.string().max(160).optional(),
  description: z.string().max(1000).optional(),
  elements: z.array(boardElementSchema).max(3000),
})

export interface WhiteboardExportFile {
  format: 'worknest.whiteboard'
  version: 1
  exportedAt: string
  title: string
  description: string
  elements: BoardElement[]
}

export function createWhiteboardExport(board: Pick<Whiteboard, 'title' | 'description' | 'elements'>): WhiteboardExportFile {
  return {
    format: 'worknest.whiteboard',
    version: 1,
    exportedAt: new Date().toISOString(),
    title: board.title,
    description: board.description,
    elements: board.elements,
  }
}

export function exportWhiteboardJson(board: Pick<Whiteboard, 'title' | 'description' | 'elements'>): void {
  downloadTextFile(
    `${slugify(board.title) || 'worknest-board'}.json`,
    JSON.stringify(createWhiteboardExport(board), null, 2),
    'application/json;charset=utf-8',
  )
}

export function parseWhiteboardImport(input: unknown):
  | { success: true; data: z.infer<typeof whiteboardImportSchema> }
  | { success: false; error: string } {
  const parsed = whiteboardImportSchema.safeParse(input)
  if (parsed.success) return { success: true, data: parsed.data }
  const issue = parsed.error.issues[0]
  return { success: false, error: issue ? `${issue.path.join('.') || 'file'}: ${issue.message}` : 'Invalid whiteboard file.' }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (candidate.length > maxChars && current) {
        lines.push(current)
        current = word
      } else {
        current = candidate
      }
    }
    if (current) lines.push(current)
  }
  return lines
}

function textToSvg(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  fill: string,
  align: 'start' | 'middle' = 'start',
  bold = false,
): string {
  const maxChars = Math.max(6, Math.floor(width / (fontSize * 0.54)))
  const lines = wrapText(text, maxChars).slice(0, Math.max(1, Math.floor(height / (fontSize * 1.35))))
  if (lines.length === 0) return ''
  const lineHeight = fontSize * 1.34
  const totalHeight = lines.length * lineHeight
  const startY = align === 'middle' ? y + (height - totalHeight) / 2 + fontSize * 0.88 : y + fontSize
  const anchorX = align === 'middle' ? x + width / 2 : x
  const tspans = lines
    .map((line, index) => `<tspan x="${anchorX}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line || ' ')}</tspan>`)
    .join('')
  return `<text x="${anchorX}" y="${startY}" fill="${fill}" font-family="Manrope, Segoe UI, Arial, sans-serif" font-size="${fontSize}" font-weight="${bold ? 700 : 500}" text-anchor="${align}">${tspans}</text>`
}

function arrowHead(end: BoardPoint, start: BoardPoint, color: string): string {
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  const length = 12
  const width = 6.5
  const p1 = { x: end.x - length * Math.cos(angle) + width * Math.sin(angle), y: end.y - length * Math.sin(angle) - width * Math.cos(angle) }
  const p2 = { x: end.x - length * Math.cos(angle) - width * Math.sin(angle), y: end.y - length * Math.sin(angle) + width * Math.cos(angle) }
  return `<polygon points="${end.x},${end.y} ${p1.x},${p1.y} ${p2.x},${p2.y}" fill="${color}" />`
}

/** Builds a self-contained SVG snapshot of the board for export and PNG rasterisation. */
export function boardToSvg(elements: BoardElement[], background = '#fcfbf7'): { svg: string; width: number; height: number } {
  const bounds = getSelectionBounds(elements, elements) ?? { x: 0, y: 0, width: 1000, height: 600 }
  const padding = 72
  const minX = bounds.x - padding
  const minY = bounds.y - padding
  const width = Math.max(320, Math.ceil(bounds.width + padding * 2))
  const height = Math.max(240, Math.ceil(bounds.height + padding * 2))
  const parts: string[] = []

  for (const element of elements) {
    const opacity = 1
    const rotation = element.rotation ?? 0
    const center = { x: element.x + element.width / 2, y: element.y + element.height / 2 }
    const rotateAttr = rotation ? ` transform="rotate(${rotation} ${center.x} ${center.y})"` : ''

    if (element.type === 'sticky') {
      const fill = element.color ?? '#f7e3a1'
      parts.push(
        `<g opacity="${opacity}"${rotateAttr}><rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" rx="8" fill="${fill}" /><rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" rx="8" fill="none" stroke="rgba(0,0,0,0.08)" />${textToSvg(
          element.text ?? '',
          element.x + 16,
          element.y + 12,
          element.width - 32,
          element.height - 24,
          15,
          '#18221e',
          'start',
          false,
        )}</g>`,
      )
    } else if (element.type === 'text') {
      parts.push(
        `<g${rotateAttr}>${textToSvg(element.text ?? '', element.x, element.y, element.width, element.height, element.fontSize ?? 20, element.color ?? '#18221e', 'start', true)}</g>`,
      )
    } else if (element.type === 'rect' || element.type === 'ellipse') {
      const fill = element.fill && element.fill !== 'transparent' ? element.fill : 'none'
      const stroke = element.stroke ?? '#3d4a44'
      const strokeWidth = element.strokeWidth ?? 2
      if (element.type === 'rect') {
        parts.push(
          `<g${rotateAttr}><rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />${textToSvg(
            element.text ?? '',
            element.x + 10,
            element.y + 6,
            element.width - 20,
            element.height - 12,
            element.fontSize ?? 16,
            element.color ?? '#18221e',
            'middle',
            true,
          )}</g>`,
        )
      } else {
        parts.push(
          `<g${rotateAttr}><ellipse cx="${center.x}" cy="${center.y}" rx="${Math.abs(element.width / 2)}" ry="${Math.abs(element.height / 2)}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />${textToSvg(
            element.text ?? '',
            element.x + 10,
            element.y + 6,
            element.width - 20,
            element.height - 12,
            element.fontSize ?? 16,
            element.color ?? '#18221e',
            'middle',
            true,
          )}</g>`,
        )
      }
    } else if (element.type === 'arrow' || element.type === 'line') {
      const { start, end } = resolveSegment(element, elements)
      const stroke = element.stroke ?? '#1b7a67'
      const strokeWidth = element.strokeWidth ?? 2.5
      parts.push(
        `<g><line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" />${
          element.type === 'arrow' ? arrowHead(end, start, stroke) : ''
        }</g>`,
      )
    } else if (element.type === 'pen' && element.points && element.points.length > 1) {
      const d = element.points
        .map((point, index) => `${index === 0 ? 'M' : 'L'} ${element.x + point.x} ${element.y + point.y}`)
        .join(' ')
      parts.push(
        `<path d="${d}" fill="none" stroke="${element.stroke ?? '#1b7a67'}" stroke-width="${element.strokeWidth ?? 3}" stroke-linecap="round" stroke-linejoin="round" />`,
      )
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}"><rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${background}" />${parts.join('')}</svg>`
  return { svg, width, height }
}

export function exportWhiteboardSvg(board: Pick<Whiteboard, 'title' | 'elements'>): void {
  const { svg } = boardToSvg(board.elements)
  downloadTextFile(`${slugify(board.title) || 'worknest-board'}.svg`, svg, 'image/svg+xml;charset=utf-8')
}

export async function exportWhiteboardPng(board: Pick<Whiteboard, 'title' | 'elements'>): Promise<void> {
  const { svg, width, height } = boardToSvg(board.elements)
  const scale = Math.min(2, 2800 / Math.max(width, height))
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Could not rasterise the whiteboard.'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available in this browser.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!pngBlob) throw new Error('The PNG could not be created.')
    downloadBlob(`${slugify(board.title) || 'worknest-board'}.png`, pngBlob)
  } finally {
    URL.revokeObjectURL(url)
  }
}
