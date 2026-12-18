import { useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Timer,
  UserCog,
} from 'lucide-react'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu'
import { PresenceBadge } from '@/components/layout/PresenceBadge'
import { useActiveWorkspace, useCurrentUser, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useNow } from '@/hooks/useNow'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { formatClock, getRemainingSeconds } from '@/lib/domain/focus'
import { cn } from '@/lib/utils'

const SECTION_LABELS: Record<string, string> = {
  overview: 'Overview',
  board: 'Board',
  list: 'List',
  calendar: 'Calendar',
  docs: 'Documents',
  whiteboards: 'Whiteboards',
  mindmaps: 'Mind maps',
  activity: 'Activity',
  settings: 'Settings',
}

const STATIC_TITLES: Record<string, string> = {
  '/app': 'Dashboard',
  '/app/my-day': 'My Day',
  '/app/projects': 'Projects',
  '/app/calendar': 'Calendar',
  '/app/documents': 'Documents',
  '/app/whiteboards': 'Whiteboards',
  '/app/mindmaps': 'Mind maps',
  '/app/focus': 'Focus',
  '/app/habits': 'Habits & goals',
  '/app/templates': 'Templates',
  '/app/workspaces': 'Workspaces',
  '/app/activity': 'Activity',
  '/app/settings': 'Settings',
  '/app/about': 'Technical overview',
}

export function Topbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useCurrentUser()
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen)
  const openCommand = useUiStore((state) => state.openCommand)
  const openQuickCapture = useUiStore((state) => state.openQuickCapture)
  const openNotifications = useUiStore((state) => state.openNotifications)
  const notifications = useWorkNestStore((state) => state.data.notifications)
  const users = useWorkNestStore((state) => state.data.users)
  const signOut = useWorkNestStore((state) => state.signOut)
  const timer = useWorkNestStore((state) => state.timer)
  const now = useNow(1000, Boolean(timer?.isRunning))

  const unreadCount = useMemo(
    () => notifications.filter((notification) => notification.userId === currentUser?.id && !notification.read).length,
    [notifications, currentUser?.id],
  )

  const { title, parent } = useMemo(() => {
    const path = location.pathname
    const projectMatch = path.match(/^\/app\/projects\/([^/]+)(?:\/([^/]+))?/)
    if (projectMatch) {
      const project = projects.find((item) => item.id === projectMatch[1])
      if (project) {
        return { title: project.name, parent: SECTION_LABELS[projectMatch[2] ?? 'overview'] ?? 'Overview' }
      }
    }
    const docMatch = path.match(/^\/app\/documents\/([^/]+)/)
    if (docMatch) return { title: 'Document editor', parent: 'Documents' }
    const boardMatch = path.match(/^\/app\/whiteboards\/([^/]+)/)
    if (boardMatch) return { title: 'Whiteboard', parent: 'Whiteboards' }
    const mapMatch = path.match(/^\/app\/mindmaps\/([^/]+)/)
    if (mapMatch) return { title: 'Mind map', parent: 'Mind maps' }
    const workspaceMatch = path.match(/^\/app\/workspaces\/([^/]+)/)
    if (workspaceMatch) return { title: 'Workspace overview', parent: 'Workspaces' }
    return { title: STATIC_TITLES[path] ?? 'WorkNest', parent: null }
  }, [location.pathname, projects])

  const timerRunning = Boolean(timer?.isRunning)
  const remaining = timer ? getRemainingSeconds(timer, now) : 0
  const timerActive = Boolean(timer && (timerRunning || timer.remainingSeconds < timer.durationSeconds))
  const showTimer = timerActive && location.pathname !== '/app/focus'
  const shortcutLabel = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

  const onlineDemoUsers = users.filter((user) => user.id !== currentUser?.id && !user.isGuest && user.status !== 'offline')

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-[color-mix(in_srgb,var(--wn-canvas)_90%,transparent)] px-3 backdrop-blur-md sm:gap-3 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-ink-soft transition-colors hover:bg-muted lg:hidden"
        aria-label="Open navigation menu"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1 lg:flex-none">
        <div className="flex items-center gap-1.5 text-[0.68rem] font-semibold text-faint">
          <span className="hidden truncate sm:inline">{activeWorkspace?.name ?? 'WorkNest'}</span>
          {parent ? (
            <>
              <ChevronRight className="hidden size-3 sm:block" aria-hidden="true" />
              <span className="truncate">{parent}</span>
            </>
          ) : null}
        </div>
        <p className="truncate text-sm font-bold tracking-[-0.015em] text-ink">{title}</p>
      </div>

      <button
        type="button"
        onClick={openCommand}
        className="group hidden h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-line bg-raised px-3 text-left text-sm text-faint shadow-[0_1px_0_rgba(0,0,0,0.02)] transition-colors hover:border-line-strong hover:text-ink-soft sm:flex lg:ml-4 lg:max-w-[360px] xl:max-w-[420px]"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <span className="sr-only">Open search and command palette: </span>
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden truncate md:inline">Search or jump to…</span>
        <span className="ml-auto hidden items-center gap-0.5 md:flex">
          <kbd className="kbd">{shortcutLabel === '⌘K' ? '⌘' : 'Ctrl'}</kbd>
          <kbd className="kbd">K</kbd>
        </span>
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        {onlineDemoUsers.length > 0 ? (
          <span className="hidden xl:flex" title="Demo preview participants (simulated, not connected tabs)">
            <AvatarStack users={onlineDemoUsers} max={3} size="xs" />
          </span>
        ) : null}

        <span className="hidden sm:inline-flex">
          <PresenceBadge compact />
        </span>

        <button
          type="button"
          onClick={openCommand}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-ink-soft transition-colors hover:bg-muted sm:hidden"
          aria-label="Open search and command palette"
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search className="size-[18px]" aria-hidden="true" />
        </button>

        {showTimer && timer ? (
          <Link
            to="/app/focus"
            className={cn(
              'hidden h-9 items-center gap-2 rounded-[10px] border px-2.5 text-xs font-bold transition-colors sm:inline-flex',
              timer.mode === 'focus'
                ? 'border-[color-mix(in_srgb,var(--wn-accent)_28%,var(--wn-line))] bg-accent-soft text-accent-ink hover:bg-accent-soft/80'
                : 'border-line bg-success-soft text-success',
            )}
            aria-keyshortcuts="Control+K Meta+K"
          >
            <span className="sr-only">Open focus timer: </span>
            <Timer className="size-3.5" aria-hidden="true" />
            <span className="tabular">{formatClock(remaining)}</span>
            {!timerRunning ? <span className="rounded bg-black/10 px-1 py-0.5 text-[0.58rem]">paused</span> : null}
            <span className="sr-only"> remaining</span>
          </Link>
        ) : null}

        <Button variant="secondary" size="sm" className="hidden sm:inline-flex" onClick={() => openQuickCapture('task')}>
          <Plus className="size-4" aria-hidden="true" />
          Capture
        </Button>

        <button
          type="button"
          onClick={() => openQuickCapture('task')}
          className="inline-flex size-9 items-center justify-center rounded-[10px] text-ink-soft transition-colors hover:bg-muted sm:hidden"
          aria-label="Quick capture"
        >
          <Plus className="size-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={openNotifications}
          className="relative inline-flex size-9 items-center justify-center rounded-[10px] text-ink-soft transition-colors hover:bg-muted"
          aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        >
          <Bell className="size-[18px]" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="absolute right-1 top-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[0.58rem] font-bold leading-4 text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
        </button>

        {currentUser ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] p-0.5 pr-1 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-[var(--wn-focus)]"
              >
                <Avatar name={currentUser.name} color={currentUser.color} initials={currentUser.initials} size="sm" />
                <span className="sr-only">Open profile menu</span>
                <ChevronDown className="hidden size-3.5 text-faint sm:block" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[236px]">
              <DropdownMenuLabel>
                {currentUser.name}
                <span className="mt-0.5 block text-[0.7rem] font-medium normal-case tracking-normal text-faint">
                  {currentUser.email}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link to="/app/settings">
                  <UserCog aria-hidden="true" />
                  Profile & settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/app/workspaces">
                  <Settings aria-hidden="true" />
                  Manage workspaces
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  signOut()
                  navigate('/')
                }}
              >
                <LogOut aria-hidden="true" />
                Switch demo profile
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  )
}
