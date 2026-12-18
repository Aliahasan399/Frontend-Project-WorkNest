import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Fuse from 'fuse.js'
import {
  Activity,
  CalendarDays,
  Compass,
  FilePlus2,
  FileText,
  Flame,
  FolderKanban,
  FolderPlus,
  LayoutDashboard,
  LayoutTemplate,
  Network,
  Plus,
  Presentation,
  Search,
  Settings,
  Sun,
  Timer,
  UserRound,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { Modal } from '@/components/ui/modal'
import { useActiveWorkspace, useCurrentUser } from '@/hooks/useWorkspaceData'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { TASK_STATUS_META } from '@/lib/domain/constants'
import { cn, formatShortDate, truncate } from '@/lib/utils'

type ResultGroup = 'Actions' | 'Projects' | 'Tasks' | 'Documents' | 'Whiteboards' | 'Mind maps'

interface CommandItem {
  id: string
  group: ResultGroup
  title: string
  subtitle: string
  icon: ReactNode
  keywords: string
  run: () => void
}

function Highlight({ text, query }: { text: string; query: string }) {
  const term = query.trim()
  if (!term) return <>{text}</>
  const index = text.toLowerCase().indexOf(term.toLowerCase())
  if (index < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-[3px] bg-accent-soft px-0.5 text-accent-ink">{text.slice(index, index + term.length)}</mark>
      {text.slice(index + term.length)}
    </>
  )
}

export function CommandPalette() {
  const navigate = useNavigate()
  const open = useUiStore((state) => state.commandOpen)
  const setOpen = useUiStore((state) => state.setCommandOpen)
  const closeCommand = useUiStore((state) => state.closeCommand)
  const openTask = useUiStore((state) => state.openTask)
  const openQuickCapture = useUiStore((state) => state.openQuickCapture)
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const data = useWorkNestStore((state) => state.data)
  const startTimer = useWorkNestStore((state) => state.startTimer)

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, 90)
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeOptionRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  const items = useMemo<CommandItem[]>(() => {
    if (!activeWorkspace || !currentUser) return []
    const workspaceId = activeWorkspace.id
    const projectName = (projectId: string | null) =>
      data.projects.find((project) => project.id === projectId)?.name ?? 'No project'
    const result: CommandItem[] = []

    const go = (path: string) => () => {
      closeCommand()
      navigate(path)
    }

    const actions: Array<[string, string, ReactNode, () => void]> = [
      ['Go to Dashboard', 'Today, projects and activity at a glance', <LayoutDashboard key="i" />, go('/app')],
      ['Go to My Day', 'Your personal priorities for today', <Sun key="i" />, go('/app/my-day')],
      ['Go to Calendar', 'Month, week, day and agenda views', <CalendarDays key="i" />, go('/app/calendar')],
      ['Open Focus timer', 'Start or view a focused work session', <Timer key="i" />, () => {
        const timer = useWorkNestStore.getState().timer
        if (timer && !timer.isRunning) startTimer()
        closeCommand()
        navigate('/app/focus')
      }],
      ['Go to Habits & goals', 'Keep small routines visible', <Flame key="i" />, go('/app/habits')],
      ['Browse templates', 'Start from a proven structure', <LayoutTemplate key="i" />, go('/app/templates')],
      ['Manage workspaces', 'Switch, create or edit a workspace', <FolderPlus key="i" />, go('/app/workspaces')],
      ['Open Activity', 'Everything that changed recently', <Activity key="i" />, go('/app/activity')],
      ['Open Settings', 'Profile, appearance, productivity and data', <Settings key="i" />, go('/app/settings')],
      ['Create a task', 'Quick capture a task with natural language', <Plus key="i" />, () => {
        closeCommand()
        openQuickCapture('task')
      }],
      ['Create a document', 'Start a blank doc or use a template', <FilePlus2 key="i" />, go('/app/documents?new=1')],
      ['Create a project', 'Set up a new project in this workspace', <FolderKanban key="i" />, go('/app/projects?new=1')],
      ['Technical overview', 'How WorkNest is engineered', <Compass key="i" />, go('/app/about')],
      ['Open my profile', 'Update your demo profile', <UserRound key="i" />, go('/app/settings?tab=profile')],
    ]
    for (const [title, subtitle, icon, run] of actions) {
      result.push({
        id: `action:${title}`,
        group: 'Actions',
        title,
        subtitle,
        icon,
        keywords: `${title} ${subtitle}`,
        run,
      })
    }

    for (const project of data.projects.filter((item) => item.workspaceId === workspaceId)) {
      result.push({
        id: `project:${project.id}`,
        group: 'Projects',
        title: project.name,
        subtitle: truncate(project.description, 80),
        icon: <FolderKanban />,
        keywords: `${project.name} ${project.description} project`,
        run: go(`/app/projects/${project.id}/overview`),
      })
    }

    for (const task of data.tasks.filter((item) => item.workspaceId === workspaceId)) {
      result.push({
        id: `task:${task.id}`,
        group: 'Tasks',
        title: task.title,
        subtitle: `${projectName(task.projectId)} · ${TASK_STATUS_META[task.status].label} · ${formatShortDate(task.dueDate, 'No due date')}`,
        icon: <span className={cn('size-2 rounded-full', TASK_STATUS_META[task.status].dot)} />,
        keywords: `${task.title} ${task.description} ${task.labels.join(' ')} task`,
        run: () => {
          closeCommand()
          openTask(task.id)
        },
      })
    }

    for (const document of data.documents.filter((item) => item.workspaceId === workspaceId)) {
      result.push({
        id: `doc:${document.id}`,
        group: 'Documents',
        title: document.title,
        subtitle: `${document.folder} · ${projectName(document.projectId)}`,
        icon: <FileText />,
        keywords: `${document.title} ${document.folder} ${document.plainText.slice(0, 600)} document`,
        run: go(`/app/documents/${document.id}`),
      })
    }

    for (const board of data.whiteboards.filter((item) => item.workspaceId === workspaceId)) {
      result.push({
        id: `board:${board.id}`,
        group: 'Whiteboards',
        title: board.title,
        subtitle: `${board.elements.length} elements · ${projectName(board.projectId)}`,
        icon: <Presentation />,
        keywords: `${board.title} ${board.description} whiteboard board`,
        run: go(`/app/whiteboards/${board.id}`),
      })
    }

    for (const map of data.mindMaps.filter((item) => item.workspaceId === workspaceId)) {
      result.push({
        id: `map:${map.id}`,
        group: 'Mind maps',
        title: map.title,
        subtitle: `${map.nodes.length} nodes · ${projectName(map.projectId)}`,
        icon: <Network />,
        keywords: `${map.title} ${map.description} mind map diagram`,
        run: go(`/app/mindmaps/${map.id}`),
      })
    }

    return result
  }, [activeWorkspace, currentUser, data, closeCommand, navigate, openQuickCapture, openTask, startTimer])

  const fuse = useMemo(
    () =>
      new Fuse(items, {
        keys: [
          { name: 'title', weight: 0.6 },
          { name: 'keywords', weight: 0.3 },
          { name: 'subtitle', weight: 0.1 },
        ],
        threshold: 0.38,
        ignoreLocation: true,
        minMatchCharLength: 2,
      }),
    [items],
  )

  const visibleItems = useMemo(() => {
    const term = debouncedQuery.trim().toLowerCase()
    if (!term) {
      return [...items.filter((item) => item.group === 'Actions'), ...items.filter((item) => item.group !== 'Actions').slice(0, 9)].slice(0, 18)
    }
    // Boost exact and prefix title matches so typing a command or project name and pressing Enter
    // selects the obvious target instead of an incidental full-text match.
    const score = (item: CommandItem): number => {
      const title = item.title.toLowerCase()
      let value = 0
      if (title === term) value += 100
      else if (title.startsWith(term)) value += 70
      else if (title.includes(term)) value += 45
      if (item.group === 'Actions') value += 8
      return value
    }
    return fuse
      .search(term)
      .map((result) => result.item)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 20)
  }, [debouncedQuery, fuse, items])

  useEffect(() => {
    setActiveIndex(0)
  }, [debouncedQuery])

  // When results change, activeIndex may briefly point past the new list before the reset
  // effect runs; clamping during render keeps Enter/ARIA correct in that frame.
  const activeOptionIndex = activeIndex >= 0 && activeIndex < visibleItems.length ? activeIndex : 0

  useEffect(() => {
    activeOptionRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeOptionIndex])

  const runItem = (item: CommandItem) => {
    item.run()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (visibleItems.length > 0) {
        setActiveIndex((index) => (Math.min(Math.max(index, 0), visibleItems.length - 1) + 1) % visibleItems.length)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (visibleItems.length > 0) {
        setActiveIndex((index) => (Math.max(Math.min(index, visibleItems.length), 0) - 1 + visibleItems.length) % visibleItems.length)
      }
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = visibleItems[activeOptionIndex]
      if (item) runItem(item)
    }
  }

  const groupOrder = visibleItems.reduce<ResultGroup[]>((order, item) => {
    if (!order.includes(item.group)) order.push(item.group)
    return order
  }, [])
  const itemIndex = new Map(visibleItems.map((item, index) => [item.id, index]))

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Search and commands"
      hideHeader
      showClose={false}
      size="md"
      className="top-[10vh] translate-y-0 items-start rounded-[18px] sm:top-[12vh]"
      bodyClassName="p-0"
    >
      <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
        <Search className="size-[18px] shrink-0 text-faint" aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search projects, tasks, docs, boards or run a command…"
          className="min-w-0 flex-1 bg-transparent text-[0.95rem] text-ink outline-none placeholder:text-faint"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-results"
          aria-autocomplete="list"
          aria-activedescendant={visibleItems[activeOptionIndex] ? `command-option-${visibleItems[activeOptionIndex].id.replace(/[^a-zA-Z0-9_-]/g, '-')}` : undefined}
          aria-label="Search or run a command"
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            className="inline-flex size-7 items-center justify-center rounded-[8px] text-faint hover:bg-muted hover:text-ink"
            aria-label="Clear search"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
        <kbd className="kbd hidden sm:inline-flex">Esc</kbd>
      </div>

      <div id="command-results" role="listbox" aria-label="Search results" className="max-h-[min(58vh,520px)] overflow-y-auto p-2">
        {visibleItems.length === 0 ? (
          <EmptyState
            compact
            icon={<Search />}
            title={`No matches for “${debouncedQuery.trim()}”`}
            description="Try a project name, task title, document, whiteboard, mind map or an action like “create task”."
            className="border-0 bg-transparent"
          />
        ) : (
          groupOrder.map((group) => {
            const groupItems = visibleItems.filter((item) => item.group === group)
            if (groupItems.length === 0) return null
            return (
              <div key={group} className="mb-1.5 last:mb-0">
                <p className="px-2.5 pb-1 pt-2 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-faint">
                  {group}
                  {debouncedQuery.trim() ? '' : group === 'Actions' ? ' · quick actions' : ' · in this workspace'}
                </p>
                <div className="space-y-0.5">
                  {groupItems.map((item) => {
                    const index = itemIndex.get(item.id) ?? 0
                    const active = index === activeOptionIndex
                    const optionId = `command-option-${item.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`
                    return (
                      <button
                        key={item.id}
                        id={optionId}
                        ref={active ? activeOptionRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => runItem(item)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors',
                          active ? 'bg-accent-soft text-ink' : 'text-ink-soft hover:bg-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'flex size-8 shrink-0 items-center justify-center rounded-[9px] [&_svg]:size-4',
                            active ? 'bg-accent text-accent-contrast' : 'bg-muted text-faint',
                          )}
                        >
                          {item.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.84rem] font-bold text-ink">
                            <Highlight text={item.title} query={debouncedQuery} />
                          </span>
                          <span className="mt-0.5 block truncate text-[0.7rem] text-faint">
                            <Highlight text={item.subtitle} query={debouncedQuery} />
                          </span>
                        </span>
                        {item.group !== 'Actions' ? (
                          <Badge tone="outline" className="hidden sm:inline-flex">
                            {item.group === 'Projects' ? 'Project' : item.group === 'Tasks' ? 'Task' : item.group === 'Documents' ? 'Doc' : item.group === 'Whiteboards' ? 'Board' : 'Map'}
                          </Badge>
                        ) : null}
                        {active ? <span className="hidden text-[0.62rem] font-bold text-accent-ink sm:inline">↵</span> : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-2.5 text-[0.68rem] text-faint">
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd>
            navigate
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd">↵</kbd>
            open
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <kbd className="kbd">Esc</kbd>
            close
          </span>
        </span>
        <span>Searching inside {activeWorkspace?.name ?? 'your workspace'} only</span>
      </div>
    </Modal>
  )
}
