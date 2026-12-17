import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { Extension } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  CheckSquare,
  Code,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react'
import type { JSONContent } from '@tiptap/core'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { isSafeHref } from '@/lib/content/richText'
import { cn } from '@/lib/utils'

export interface TiptapEditorProps {
  initialContent: JSONContent
  onChange: (content: JSONContent, plainText: string) => void
  documentTitle?: string
}

interface SlashCommand {
  id: string
  title: string
  subtitle: string
  aliases: string
  icon: typeof Heading1
  run: (editor: Editor) => void
}

const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: 'h1',
    title: 'Heading 1',
    subtitle: 'Large section title',
    aliases: 'h1 title heading',
    icon: Heading1,
    run: (editor) => editor.chain().focus().setHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    title: 'Heading 2',
    subtitle: 'Medium section heading',
    aliases: 'h2 heading',
    icon: Heading2,
    run: (editor) => editor.chain().focus().setHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    title: 'Heading 3',
    subtitle: 'Small section heading',
    aliases: 'h3 heading',
    icon: Heading3,
    run: (editor) => editor.chain().focus().setHeading({ level: 3 }).run(),
  },
  {
    id: 'paragraph',
    title: 'Paragraph',
    subtitle: 'Plain body text',
    aliases: 'p paragraph text body',
    icon: Pilcrow,
    run: (editor) => editor.chain().focus().setParagraph().run(),
  },
  {
    id: 'bullet',
    title: 'Bullet list',
    subtitle: 'Simple unordered list',
    aliases: 'ul bullet list',
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'ordered',
    title: 'Numbered list',
    subtitle: 'Ordered steps or priorities',
    aliases: 'ol numbered ordered list',
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'task',
    title: 'Checklist',
    subtitle: 'Track items with checkboxes',
    aliases: 'todo task checklist check',
    icon: CheckSquare,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'quote',
    title: 'Quote',
    subtitle: 'Highlight a decision or idea',
    aliases: 'quote blockquote callout',
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'code',
    title: 'Code block',
    subtitle: 'Monospace block with syntax context',
    aliases: 'code pre snippet',
    icon: Code2,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'table',
    title: 'Table',
    subtitle: 'Three columns with a header row',
    aliases: 'table grid rows columns',
    icon: Table2,
    run: (editor) => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'divider',
    title: 'Divider',
    subtitle: 'Horizontal rule between sections',
    aliases: 'divider hr horizontal rule line',
    icon: Minus,
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
]

/** Keeps Shift+Enter as a hard break; Mod+Enter is intentionally left to the browser/form. */
const HardBreakShortcut = Extension.create({
  name: 'worknestHardBreak',
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-x': () => this.editor.chain().focus().toggleStrike().run(),
    }
  },
})

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-muted hover:text-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4',
        active && 'bg-accent-soft text-accent-ink hover:bg-accent-soft hover:text-accent-ink',
      )}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
}

export function TiptapEditor({ initialContent, onChange, documentTitle }: TiptapEditorProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<Editor | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const [slash, setSlash] = useState<{ open: boolean; query: string; top: number; left: number }>({
    open: false,
    query: '',
    top: 0,
    left: 0,
  })
  const slashRef = useRef(slash)
  slashRef.current = slash
  const [slashIndex, setSlashIndex] = useState(0)
  const slashIndexRef = useRef(slashIndex)
  slashIndexRef.current = slashIndex

  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)

  const filteredCommands = useMemo(() => {
    const query = slash.query.trim().toLowerCase()
    if (!query) return SLASH_COMMANDS
    return SLASH_COMMANDS.filter((command) => `${command.title} ${command.aliases}`.toLowerCase().includes(query))
  }, [slash.query])
  const filteredRef = useRef(filteredCommands)
  filteredRef.current = filteredCommands

  const executeSlashRef = useRef<(commandId: string) => void>(() => undefined)
  executeSlashRef.current = (commandId: string) => {
    const editor = editorRef.current
    const command = SLASH_COMMANDS.find((item) => item.id === commandId)
    if (!editor || !command) return
    const { from, empty } = editor.state.selection
    if (empty) {
      const before = editor.state.doc.textBetween(Math.max(0, from - 40), from, '\n', '\n')
      const match = /(?:^|\s)\/([a-zA-Z0-9]*)$/.exec(before)
      if (match) {
        const start = from - match[1].length - 1
        editor.chain().focus().deleteRange({ from: start, to: from }).run()
      }
    }
    command.run(editor)
    setSlash({ open: false, query: '', top: 0, left: 0 })
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
          isAllowedUri: (url) => isSafeHref(url),
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder: 'Start writing, or type / for headings, lists, tables and more…' }),
      HardBreakShortcut,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'wn-prose min-h-[52vh] outline-none',
        'aria-label': documentTitle ? `Document content: ${documentTitle}` : 'Document content',
        spellcheck: 'true',
      },
      handleKeyDown: (view, event) => {
        const currentSlash = slashRef.current
        if (!currentSlash.open) return false
        const items = filteredRef.current
        if (event.key === 'Escape') {
          event.preventDefault()
          setSlash({ ...currentSlash, open: false })
          return true
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setSlashIndex(items.length > 0 ? (slashIndexRef.current + 1) % items.length : 0)
          return true
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          setSlashIndex(items.length > 0 ? (slashIndexRef.current - 1 + items.length) % items.length : 0)
          return true
        }
        if (event.key === 'Enter' && items.length > 0) {
          event.preventDefault()
          executeSlashRef.current(items[slashIndexRef.current]?.id ?? items[0].id)
          return true
        }
        void view
        return false
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChangeRef.current(currentEditor.getJSON(), currentEditor.getText())
      const { from } = currentEditor.state.selection
      const before = currentEditor.state.doc.textBetween(Math.max(0, from - 40), from, '\n', '\n')
      const match = /(?:^|\s)\/([a-zA-Z0-9]*)$/.exec(before)
      if (match && wrapperRef.current) {
        const coords = currentEditor.view.coordsAtPos(from)
        const rect = wrapperRef.current.getBoundingClientRect()
        setSlash({
          open: true,
          query: match[1],
          top: Math.max(12, coords.bottom - rect.top + 8),
          left: Math.max(8, Math.min(coords.left - rect.left, rect.width - 290)),
        })
        setSlashIndex(0)
      } else if (slashRef.current.open) {
        setSlash({ open: false, query: '', top: 0, left: 0 })
      }
    },
  })

  useEffect(() => {
    editorRef.current = editor ?? null
  }, [editor])

  if (!editor) {
    return (
      <div className="space-y-3" aria-label="Loading editor">
        <div className="h-10 w-full rounded-[10px] bg-muted" />
        <div className="h-5 w-2/3 rounded-full bg-muted" />
        <div className="h-4 w-full rounded-full bg-muted" />
        <div className="h-4 w-5/6 rounded-full bg-muted" />
      </div>
    )
  }

  const applyLink = () => {
    const raw = linkUrl.trim()
    if (!raw) {
      setLinkError('Enter a URL first.')
      return
    }
    const candidate = /^(https?:|mailto:|\/|#)/i.test(raw) ? raw : `https://${raw}`
    if (!isSafeHref(candidate)) {
      setLinkError('Only http, https, mailto and relative links are allowed.')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: candidate }).run()
    setLinkError(null)
    setLinkUrl('')
    setLinkOpen(false)
  }

  const openLinkPopover = (open: boolean) => {
    setLinkOpen(open)
    if (open) {
      const existing = editor.getAttributes('link').href as string | undefined
      setLinkUrl(existing ?? '')
      setLinkError(null)
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="sticky top-0 z-10 -mx-1 mb-5 flex flex-wrap items-center gap-0.5 rounded-[12px] border border-line bg-surface/95 px-1.5 py-1.5 backdrop-blur-sm">
        <ToolButton label="Undo (Ctrl+Z)" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
          <Undo2 />
        </ToolButton>
        <ToolButton label="Redo (Ctrl+Shift+Z)" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
          <Redo2 />
        </ToolButton>
        <Divider />
        <ToolButton label="Heading 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
          <Heading1 />
        </ToolButton>
        <ToolButton label="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          <Heading2 />
        </ToolButton>
        <ToolButton label="Heading 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <Heading3 />
        </ToolButton>
        <Divider />
        <ToolButton label="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold />
        </ToolButton>
        <ToolButton label="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic />
        </ToolButton>
        <ToolButton label="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <UnderlineIcon />
        </ToolButton>
        <ToolButton label="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <Strikethrough />
        </ToolButton>
        <ToolButton label="Inline code" active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()}>
          <Code />
        </ToolButton>
        <Divider />
        <ToolButton label="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List />
        </ToolButton>
        <ToolButton label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered />
        </ToolButton>
        <ToolButton label="Checklist" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()}>
          <CheckSquare />
        </ToolButton>
        <ToolButton label="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <Quote />
        </ToolButton>
        <ToolButton label="Code block" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
          <Code2 />
        </ToolButton>
        <Divider />
        <Popover open={linkOpen} onOpenChange={openLinkPopover}>
          <PopoverTrigger asChild>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              className={cn(
                'inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-muted hover:text-ink [&_svg]:size-4',
                editor.isActive('link') && 'bg-accent-soft text-accent-ink',
              )}
              title="Add link"
              aria-label="Add link"
              aria-pressed={editor.isActive('link')}
            >
              <Link2 />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[300px]">
            <label htmlFor="editor-link-url" className="wn-label">
              Link URL
            </label>
            <Input
              id="editor-link-url"
              value={linkUrl}
              onChange={(event) => {
                setLinkUrl(event.target.value)
                if (linkError) setLinkError(null)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  applyLink()
                }
              }}
              placeholder="https://example.com"
              aria-invalid={Boolean(linkError)}
              aria-describedby={linkError ? 'editor-link-error' : undefined}
              autoFocus
            />
            {linkError ? (
              <span id="editor-link-error" className="wn-field-error">
                {linkError}
              </span>
            ) : (
              <p className="mt-1.5 text-[0.68rem] text-faint">Only safe http, https, mailto and relative links are allowed.</p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" size="xs" onClick={() => setLinkOpen(false)}>
                Cancel
              </Button>
              <Button size="xs" onClick={applyLink}>
                Apply link
              </Button>
            </div>
          </PopoverContent>
        </Popover>
        {editor.isActive('link') ? (
          <ToolButton label="Remove link" onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}>
            <Unlink />
          </ToolButton>
        ) : null}
        <ToolButton
          label="Insert table"
          active={editor.isActive('table')}
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <Table2 />
        </ToolButton>
        <ToolButton label="Insert divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
          <Minus />
        </ToolButton>
        {editor.isActive('table') ? (
          <>
            <Divider />
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().addRowAfter().run()}
              className="inline-flex h-8 shrink-0 items-center rounded-[8px] px-2 text-[0.7rem] font-semibold text-faint hover:bg-muted hover:text-ink"
            >
              + Row
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              className="inline-flex h-8 shrink-0 items-center rounded-[8px] px-2 text-[0.7rem] font-semibold text-faint hover:bg-muted hover:text-ink"
            >
              + Col
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().deleteTable().run()}
              className="inline-flex h-8 shrink-0 items-center rounded-[8px] px-2 text-[0.7rem] font-semibold text-danger hover:bg-danger-soft"
            >
              Delete table
            </button>
          </>
        ) : null}
      </div>

      <EditorContent editor={editor} />

      {slash.open ? (
        <div
          role="listbox"
          aria-label="Insert block"
          className="wn-pop absolute z-30 w-[280px] max-h-[300px] overflow-y-auto rounded-[13px] border border-line bg-raised p-1.5 shadow-float"
          style={{ top: slash.top, left: slash.left }}
        >
          <p className="px-2.5 pb-1 pt-2 text-[0.62rem] font-bold uppercase tracking-[0.1em] text-faint">
            {slash.query ? `Blocks matching “${slash.query}”` : 'Insert a block'}
          </p>
          {filteredCommands.length === 0 ? (
            <p className="px-2.5 py-3 text-xs text-faint">No blocks match. Press Escape to keep typing.</p>
          ) : (
            filteredCommands.map((command, index) => {
              const Icon = command.icon
              return (
                <button
                  key={command.id}
                  type="button"
                  role="option"
                  aria-selected={index === slashIndex}
                  onMouseEnter={() => setSlashIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => executeSlashRef.current(command.id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left transition-colors',
                    index === slashIndex ? 'bg-accent-soft text-ink' : 'text-ink-soft hover:bg-muted',
                  )}
                >
                  <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] [&_svg]:size-4', index === slashIndex ? 'bg-accent text-accent-contrast' : 'bg-muted text-faint')}>
                    <Icon />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-ink">{command.title}</span>
                    <span className="block truncate text-[0.68rem] text-faint">{command.subtitle}</span>
                  </span>
                </button>
              )
            })
          )}
          <p className="mt-1 border-t border-line px-2.5 pb-1.5 pt-2 text-[0.64rem] text-faint">
            <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> move · <kbd className="kbd">↵</kbd> insert · <kbd className="kbd">Esc</kbd> close
          </p>
        </div>
      ) : null}

      {/* Hidden helper so screen readers understand the shortcut without cluttering the toolbar. */}
      <p className="mt-6 text-center text-[0.68rem] text-faint">
        Type <kbd className="kbd">/</kbd> on a new line to insert headings, lists, tables and more.
      </p>
      <Textarea className="hidden" aria-hidden="true" tabIndex={-1} readOnly value="" />
    </div>
  )
}
