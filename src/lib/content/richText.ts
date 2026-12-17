import type { JSONContent } from '@tiptap/core'

export interface TaskListItem {
  text: string
  checked?: boolean
}

export interface RichTextBlock {
  type:
    | 'paragraph'
    | 'heading'
    | 'bulletList'
    | 'orderedList'
    | 'taskList'
    | 'blockquote'
    | 'codeBlock'
    | 'table'
    | 'horizontalRule'
  text?: string
  level?: 1 | 2 | 3
  items?: Array<string | TaskListItem>
  rows?: string[][]
  language?: string
}

const ALLOWED_LINK_PROTOCOLS = ['http:', 'https:', 'mailto:']

export function isSafeHref(href: string | null | undefined): boolean {
  if (!href) return false
  const trimmed = href.trim()
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true
  try {
    const url = new URL(trimmed)
    return ALLOWED_LINK_PROTOCOLS.includes(url.protocol)
  } catch {
    return false
  }
}

export function textNode(text: string, marks?: JSONContent['marks']): JSONContent {
  return marks ? { type: 'text', text, marks } : { type: 'text', text }
}

export function paragraph(text = ''): JSONContent {
  return text ? { type: 'paragraph', content: [textNode(text)] } : { type: 'paragraph' }
}

export function heading(level: 1 | 2 | 3, text: string): JSONContent {
  return { type: 'heading', attrs: { level }, content: [textNode(text)] }
}

export function bulletList(items: string[]): JSONContent {
  return {
    type: 'bulletList',
    content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
  }
}

export function orderedList(items: string[]): JSONContent {
  return {
    type: 'orderedList',
    attrs: { start: 1 },
    content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
  }
}

export function taskList(items: TaskListItem[]): JSONContent {
  return {
    type: 'taskList',
    content: items.map((item) => ({
      type: 'taskItem',
      attrs: { checked: item.checked ?? false },
      content: [paragraph(item.text)],
    })),
  }
}

export function blockquote(text: string): JSONContent {
  return { type: 'blockquote', content: [paragraph(text)] }
}

export function codeBlock(code: string, language = 'typescript'): JSONContent {
  return {
    type: 'codeBlock',
    attrs: { language },
    content: code ? [textNode(code)] : undefined,
  }
}

export function table(rows: string[][]): JSONContent {
  if (rows.length === 0) return paragraph()
  const [header, ...body] = rows
  return {
    type: 'table',
    content: [
      {
        type: 'tableRow',
        content: header.map((cell) => ({
          type: 'tableHeader',
          attrs: { colspan: 1, rowspan: 1, colwidth: null },
          content: [paragraph(cell)],
        })),
      },
      ...body.map((row) => ({
        type: 'tableRow',
        content: row.map((cell) => ({
          type: 'tableCell',
          attrs: { colspan: 1, rowspan: 1, colwidth: null },
          content: [paragraph(cell)],
        })),
      })),
    ],
  }
}

export function buildDocument(...blocks: RichTextBlock[]): JSONContent {
  return {
    type: 'doc',
    content: blocks.map((block) => {
      switch (block.type) {
        case 'heading':
          return heading(block.level ?? 2, block.text ?? '')
        case 'bulletList':
          return bulletList((block.items ?? []).map((item) => (typeof item === 'string' ? item : item.text)))
        case 'orderedList':
          return orderedList((block.items ?? []).map((item) => (typeof item === 'string' ? item : item.text)))
        case 'taskList':
          return taskList(
            (block.items ?? []).map((item) =>
              typeof item === 'string' ? { text: item, checked: false } : item,
            ),
          )
        case 'blockquote':
          return blockquote(block.text ?? '')
        case 'codeBlock':
          return codeBlock(block.text ?? '', block.language)
        case 'table':
          return table(block.rows ?? [])
        case 'horizontalRule':
          return { type: 'horizontalRule' }
        case 'paragraph':
        default:
          return paragraph(block.text ?? '')
      }
    }),
  }
}

function wrapMarks(text: string, node: JSONContent): string {
  let output = text
  const marks = node.marks ?? []
  for (const mark of marks) {
    if (mark.type === 'bold') output = `**${output}**`
    else if (mark.type === 'italic') output = `*${output}*`
    else if (mark.type === 'code') output = `\`${output}\``
    else if (mark.type === 'strike') output = `~~${output}~~`
    else if (mark.type === 'link' && typeof mark.attrs?.href === 'string' && isSafeHref(mark.attrs.href)) {
      output = `[${output}](${mark.attrs.href})`
    }
  }
  return output
}

function inlineText(node: JSONContent): string {
  if (node.type === 'text') return wrapMarks(node.text ?? '', node)
  if (node.type === 'hardBreak') return '  \n'
  return (node.content ?? []).map(inlineText).join('')
}

function renderBlock(node: JSONContent, depth = 0): string {
  switch (node.type) {
    case 'heading': {
      const level = Number(node.attrs?.level ?? 2)
      return `${'#'.repeat(Math.min(6, Math.max(1, level)))} ${(node.content ?? []).map(inlineText).join('')}`
    }
    case 'paragraph':
      return (node.content ?? []).map(inlineText).join('')
    case 'blockquote':
      return (node.content ?? [])
        .map((child) => renderBlock(child, depth + 1))
        .join('\n\n')
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n')
    case 'codeBlock':
      return `\`\`\`${typeof node.attrs?.language === 'string' ? node.attrs.language : ''}\n${(node.content ?? []).map((child) => child.text ?? '').join('')}\n\`\`\``
    case 'bulletList':
      return (node.content ?? [])
        .map((item) => {
          const inner = (item.content ?? [])
            .map((child) => renderBlock(child, depth + 1))
            .join('\n')
          return `${'  '.repeat(depth)}- ${inner}`
        })
        .join('\n')
    case 'orderedList':
      return (node.content ?? [])
        .map((item, index) => {
          const inner = (item.content ?? [])
            .map((child) => renderBlock(child, depth + 1))
            .join('\n')
          return `${'  '.repeat(depth)}${index + 1}. ${inner}`
        })
        .join('\n')
    case 'taskList':
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked)
          const inner = (item.content ?? [])
            .map((child) => renderBlock(child, depth + 1))
            .join('\n')
          return `${'  '.repeat(depth)}- [${checked ? 'x' : ' '}] ${inner}`
        })
        .join('\n')
    case 'table': {
      const rows = (node.content ?? []).map((row) =>
        (row.content ?? []).map((cell) =>
          (cell.content ?? []).map((child) => inlineText(child)).join(' ').replace(/\|/g, '\\|'),
        ),
      )
      if (rows.length === 0) return ''
      const header = `| ${rows[0].join(' | ')} |`
      const separator = `| ${rows[0].map(() => '---').join(' | ')} |`
      const body = rows.slice(1).map((row) => `| ${row.join(' | ')} |`)
      return [header, separator, ...body].join('\n')
    }
    case 'horizontalRule':
      return '---'
    case 'listItem':
    case 'taskItem':
      return (node.content ?? []).map((child) => renderBlock(child, depth)).join('\n')
    default:
      return (node.content ?? []).map((child) => renderBlock(child, depth)).join('')
  }
}

export function richTextToMarkdown(content: JSONContent | null | undefined): string {
  if (!content) return ''
  const blocks = content.type === 'doc' ? content.content ?? [] : [content]
  return blocks
    .map((block) => renderBlock(block))
    .filter((block) => block.trim().length > 0)
    .join('\n\n')
}

export function richTextToPlainText(content: JSONContent | null | undefined): string {
  if (!content) return ''
  if (content.type === 'text') return content.text ?? ''
  const separator =
    content.type === 'doc' ||
    content.type === 'paragraph' ||
    content.type === 'heading' ||
    content.type === 'listItem' ||
    content.type === 'taskItem' ||
    content.type === 'tableRow' ||
    content.type === 'blockquote' ||
    content.type === 'codeBlock'
      ? '\n'
      : ' '
  return (content.content ?? [])
    .map((child) => richTextToPlainText(child))
    .filter(Boolean)
    .join(separator)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function countCharacters(text: string): number {
  return text.length
}

export function getDocumentStats(plainText: string): { words: number; characters: number; readMinutes: number } {
  const words = countWords(plainText)
  return {
    words,
    characters: countCharacters(plainText),
    readMinutes: Math.max(1, Math.ceil(words / 220)),
  }
}
