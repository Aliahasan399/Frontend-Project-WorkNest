import { describe, expect, it } from 'vitest'
import { createSeedData } from '@/data/seed'
import { parseAppData, parseWorkspaceBundle } from '@/lib/validation/schemas'
import { createWorkspaceBundle } from '@/lib/export/workspaceBundle'
import { buildDocument, richTextToMarkdown, richTextToPlainText, getDocumentStats, isSafeHref } from '@/lib/content/richText'
import { boardToSvg, createWhiteboardExport, parseWhiteboardImport } from '@/lib/export/whiteboard'

describe('validation schemas', () => {
  it('accepts the complete seeded workspace data', () => {
    const result = parseAppData(createSeedData())
    expect(result.success).toBe(true)
    expect(result.data?.tasks.length).toBeGreaterThan(30)
  })

  it('keeps every top-level fixture identifier unique across seed data', () => {
    const data = createSeedData()
    const ids = [
      ...data.users,
      ...data.workspaces,
      ...data.projects,
      ...data.tasks,
      ...data.documents,
      ...data.whiteboards,
      ...data.mindMaps,
      ...data.notifications,
      ...data.activities,
      ...data.events,
      ...data.habits,
      ...data.focusSessions,
      ...data.captures,
    ].map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('rejects invalid priorities, schemas and unsafe shapes', () => {
    const data = createSeedData() as unknown as { tasks: Array<Record<string, unknown>> }
    data.tasks[0].priority = 'whenever'
    expect(parseAppData(data).success).toBe(false)
    expect(parseAppData({ schemaVersion: 99 }).success).toBe(false)
    expect(parseAppData(null).success).toBe(false)
  })

  it('validates workspace bundles and rejects unrelated JSON', () => {
    const data = createSeedData()
    const bundle = createWorkspaceBundle(data, 'ws-dev')
    expect(bundle).not.toBeNull()
    expect(parseWorkspaceBundle(bundle).success).toBe(true)
    expect(parseWorkspaceBundle({ format: 'something-else', version: 1 }).success).toBe(false)
    expect(parseWorkspaceBundle({ ...bundle, tasks: [{ title: 'missing fields' }] }).success).toBe(false)
  })
})

describe('rich text helpers', () => {
  it('converts built content to plain text and markdown with structure', () => {
    const content = buildDocument(
      { type: 'heading', level: 2, text: 'Sprint notes' },
      { type: 'paragraph', text: 'A short summary.' },
      { type: 'taskList', items: [{ text: 'Ship it', checked: true }, { text: 'Write tests', checked: false }] },
      { type: 'codeBlock', language: 'ts', text: 'const x = 1' },
      { type: 'table', rows: [['Task', 'Owner'], ['Board', 'Alex']] },
    )
    expect(richTextToPlainText(content)).toContain('Sprint notes')
    const markdown = richTextToMarkdown(content)
    expect(markdown).toContain('## Sprint notes')
    expect(markdown).toContain('- [x] Ship it')
    expect(markdown).toContain('```ts')
    expect(markdown).toContain('| Task | Owner |')
    expect(getDocumentStats('one two three')).toEqual({ words: 3, characters: 13, readMinutes: 1 })
  })

  it('allows only safe href protocols', () => {
    expect(isSafeHref('https://example.com')).toBe(true)
    expect(isSafeHref('mailto:hi@example.com')).toBe(true)
    expect(isSafeHref('/app/projects')).toBe(true)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('data:text/html,<script>')).toBe(false)
    expect(isSafeHref('')).toBe(false)
  })
})

describe('whiteboard export & import', () => {
  it('builds a self-contained SVG containing elements and text', () => {
    const board = createSeedData().whiteboards.find((item) => item.id === 'wb-homepage')!
    const { svg, width, height } = boardToSvg(board.elements)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('<rect')
    // Text is wrapped into tspans for predictable SVG/PNG rendering.
    expect(svg).toContain('Start with')
    expect(svg).toContain('messy version.')
    expect(svg).toContain('One shared home for')
    expect(width).toBeGreaterThan(400)
    expect(height).toBeGreaterThan(300)
  })

  it('round-trips board JSON and rejects malformed imports', () => {
    const board = createSeedData().whiteboards[0]
    const exported = createWhiteboardExport(board)
    const parsed = parseWhiteboardImport(JSON.parse(JSON.stringify(exported)))
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.elements).toHaveLength(board.elements.length)
    expect(parseWhiteboardImport({ format: 'wrong', version: 1, elements: [] }).success).toBe(false)
    expect(parseWhiteboardImport({ format: 'worknest.whiteboard', version: 1, elements: [{ id: 'x', type: 'unknown' }] }).success).toBe(false)
  })
})
