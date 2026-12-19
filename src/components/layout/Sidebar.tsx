import { useMemo } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Boxes,
  CalendarDays,
  Check,
  ChevronsUpDown,
  Compass,
  FileText,
  Flame,
  FolderKanban,
  History,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Presentation,
  Settings,
  Sparkles,
  Sun,
  Timer,
  UserCog,
  X,
} from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu'
import { Logo, LogoMark } from '@/components/ui/logo'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { useActiveWorkspace, useCurrentUser, usePreferences, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

const primaryNav = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/my-day', label: 'My Day', icon: Sun },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/documents', label: 'Documents', icon: FileText },
  { to: '/app/whiteboards', label: 'Whiteboards', icon: Presentation },
  { to: '/app/mindmaps', label: 'Mind maps', icon: Network },
]

const flowNav = [
  { to: '/app/focus', label: 'Focus', icon: Timer },
  { to: '/app/habits', label: 'Habits & goals', icon: Flame },
  { to: '/app/templates', label: 'Templates', icon: LayoutTemplate },
]

const manageNav = [
  { to: '/app/workspaces', label: 'Workspaces', icon: Boxes },
  { to: '/app/activity', label: 'Activity', icon: History },
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/about', label: 'Technical overview', icon: Compass },
]

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  collapsed,
  onNavigate,
}: {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
  collapsed: boolean
  onNavigate?: () => void
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-2.5 rounded-[9px] px-2.5 text-[0.82rem] font-semibold transition-colors',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-sidebar-raised text-sidebar-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]'
            : 'text-sidebar-muted hover:bg-sidebar-raised/60 hover:text-sidebar-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span className="absolute -left-2 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#8ee0c8]" aria-hidden="true" />
          ) : null}
          <Icon className={cn('size-[17px] shrink-0', isActive ? 'text-[#9be8d4]' : 'text-sidebar-muted')} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed ? <span className="truncate">{label}</span> : null}
        </>
      )}
    </NavLink>
  )
}

export function SidebarContent({
  collapsed,
  onNavigate,
  onClose,
}: {
  collapsed: boolean
  onNavigate?: () => void
  onClose?: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const currentUser = useCurrentUser()
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)
  const signOut = useWorkNestStore((state) => state.signOut)
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  const preferences = usePreferences()

  const availableWorkspaces = useMemo(() => {
    if (!currentUser) return []
    if (currentUser.isGuest) {
      return workspaces.filter((workspace) => workspace.members.some((member) => member.userId === currentUser.id))
    }
    return workspaces.filter((workspace) => workspace.members.some((member) => member.userId === currentUser.id))
  }, [workspaces, currentUser])

  const activeProjects = projects.slice(0, 5)

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-ink">
      <div className={cn('flex h-16 shrink-0 items-center border-b border-sidebar-line px-4', collapsed ? 'justify-center px-2' : 'justify-between')}>
        {collapsed ? (
          <Link to="/app" aria-label="WorkNest dashboard" onClick={onNavigate}>
            <LogoMark className="size-9" />
          </Link>
        ) : (
          <Link to="/app" onClick={onNavigate}>
            <Logo inverted />
            <span className="sr-only"> — open dashboard</span>
          </Link>
        )}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-[9px] text-sidebar-muted hover:bg-sidebar-raised hover:text-sidebar-ink"
            aria-label="Close navigation"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className={cn('shrink-0 px-3 pt-3', collapsed && 'px-2.5')}>
        {activeWorkspace && currentUser ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                title={collapsed ? activeWorkspace.name : undefined}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-[11px] border border-sidebar-line bg-sidebar-raised/70 p-2 text-left outline-none transition-colors hover:bg-sidebar-raised focus-visible:ring-2 focus-visible:ring-[#8ee0c8]',
                  collapsed && 'justify-center border-transparent bg-transparent p-0 hover:bg-transparent',
                )}
                aria-label={collapsed ? `Switch workspace. Current: ${activeWorkspace.name}` : undefined}
              >
                <WorkspaceGlyph icon={activeWorkspace.icon} color={activeWorkspace.color} size="sm" className="ring-1 ring-white/10" />
                {!collapsed ? (
                  <>
                    <span className="sr-only">Switch workspace. Current: </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.8rem] font-bold text-sidebar-ink">{activeWorkspace.name}</span>
                      <span className="block truncate text-[0.64rem] text-sidebar-muted">
                        {activeWorkspace.members.length} member{activeWorkspace.members.length === 1 ? '' : 's'}
                      </span>
                    </span>
                    <ChevronsUpDown className="size-3.5 shrink-0 text-sidebar-muted" aria-hidden="true" />
                  </>
                ) : null}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[260px]">
              <DropdownMenuLabel>Your workspaces</DropdownMenuLabel>
              {availableWorkspaces.map((workspace) => (
                <DropdownMenuItem
                  key={workspace.id}
                  onSelect={() => {
                    setActiveWorkspace(workspace.id)
                    navigate('/app')
                    onNavigate?.()
                  }}
                  className="gap-2.5"
                >
                  <WorkspaceGlyph icon={workspace.icon} color={workspace.color} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{workspace.name}</span>
                  {workspace.id === activeWorkspace.id ? <Check className="size-3.5 text-accent" aria-hidden="true" /> : null}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/app/workspaces?new=1" onClick={onNavigate}>
                  <Plus aria-hidden="true" />
                  New workspace
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to={`/app/workspaces/${activeWorkspace.id}`} onClick={onNavigate}>
                  <Settings aria-hidden="true" />
                  Workspace settings
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <nav className="no-scrollbar mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
        {!collapsed ? (
          <p className="mb-1.5 mt-3 px-2.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-sidebar-muted">Workspace</p>
        ) : (
          <div className="mx-auto my-3 h-px w-6 bg-sidebar-line" />
        )}
        <div className="space-y-0.5">
          {primaryNav.map((item) => (
            <NavItem key={item.to} {...item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>

        {activeProjects.length > 0 && !collapsed ? (
          <>
            <p className="mb-1.5 mt-5 px-2.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-sidebar-muted">
              Projects
            </p>
            <div className="space-y-0.5">
              {activeProjects.map((project) => {
                const active = location.pathname.startsWith(`/app/projects/${project.id}`)
                return (
                  <Link
                    key={project.id}
                    to={`/app/projects/${project.id}/overview`}
                    onClick={onNavigate}
                    className={cn(
                      'flex h-8 items-center gap-2.5 rounded-[9px] px-2.5 text-[0.79rem] font-medium transition-colors',
                      active ? 'bg-sidebar-raised/80 text-sidebar-ink' : 'text-sidebar-muted hover:bg-sidebar-raised/50 hover:text-sidebar-ink',
                    )}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                    <span className="truncate">{project.name}</span>
                  </Link>
                )
              })}
            </div>
          </>
        ) : null}

        {!collapsed ? (
          <p className="mb-1.5 mt-5 px-2.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-sidebar-muted">Flow</p>
        ) : (
          <div className="mx-auto my-3 h-px w-6 bg-sidebar-line" />
        )}
        <div className="space-y-0.5">
          {flowNav.map((item) => (
            <NavItem key={item.to} {...item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>

        {!collapsed ? (
          <p className="mb-1.5 mt-5 px-2.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-sidebar-muted">Manage</p>
        ) : (
          <div className="mx-auto my-3 h-px w-6 bg-sidebar-line" />
        )}
        <div className="space-y-0.5">
          {manageNav.map((item) => (
            <NavItem key={item.to} {...item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>

        {!collapsed ? (
          <div className="mt-5 hidden rounded-[12px] border border-sidebar-line bg-sidebar-raised/50 p-3 [@media(min-height:960px)]:block">
            <div className="flex items-center gap-2 text-[0.7rem] font-bold text-sidebar-ink">
              <Sparkles className="size-3.5 text-[#f3c878]" aria-hidden="true" />
              Local-first demo
            </div>
            <p className="mt-1.5 text-[0.68rem] leading-relaxed text-sidebar-muted">
              Saved in this browser. Open a second tab to see real local sync in action.
            </p>
          </div>
        ) : null}
      </nav>

      {currentUser ? (
        <div className={cn('shrink-0 border-t border-sidebar-line p-3', collapsed && 'px-2.5')}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-[11px] p-1.5 text-left outline-none transition-colors hover:bg-sidebar-raised focus-visible:ring-2 focus-visible:ring-[#8ee0c8]',
                  collapsed && 'justify-center',
                )}
                title={collapsed ? 'Account menu' : undefined}
              >
                <Avatar name={currentUser.name} color={currentUser.color} initials={currentUser.initials} size="sm" className="ring-sidebar" />
                {!collapsed ? (
                  <span className="min-w-0 flex-1">
                    <span className="sr-only">Account menu for </span>
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[0.78rem] font-bold text-sidebar-ink">{currentUser.name}</span>
                      {currentUser.isGuest ? <Badge tone="outline" className="border-sidebar-line text-sidebar-muted">Guest</Badge> : null}
                    </span>
                    <span className="block truncate text-[0.64rem] text-sidebar-muted">{currentUser.jobTitle}</span>
                  </span>
                ) : null}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-[230px]">
              <DropdownMenuLabel>Signed in as {currentUser.name.split(' ')[0]}</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link to="/app/settings" onClick={onNavigate}>
                  <UserCog aria-hidden="true" />
                  Profile & settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  updatePreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })
                }}
              >
                {preferences.sidebarCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
                {preferences.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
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
        </div>
      ) : null}
    </div>
  )
}

export function DesktopSidebar() {
  const preferences = usePreferences()
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  const collapsed = preferences.sidebarCollapsed
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-sidebar-line transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[78px]' : 'w-[264px]',
      )}
      aria-label="Sidebar"
    >
      <SidebarContent collapsed={collapsed} />
      <button
        type="button"
        onClick={() => updatePreferences({ sidebarCollapsed: !collapsed })}
        className="absolute -right-3 top-[72px] hidden size-6 items-center justify-center rounded-full border border-sidebar-line bg-sidebar text-sidebar-muted shadow-md transition-colors hover:text-sidebar-ink lg:inline-flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen className="size-3" aria-hidden="true" /> : <PanelLeftClose className="size-3" aria-hidden="true" />}
      </button>
    </aside>
  )
}
