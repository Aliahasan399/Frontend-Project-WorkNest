import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bell,
  Check,
  CloudOff,
  Database,
  Download,
  HardDrive,
  Monitor,
  Moon,
  Palette,
  Pencil,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AccentColor, DateFormat, Density, ThemeMode, WeekStart, WorkspaceRole } from '@/types/domain'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Input, describedBy } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { PageHeader } from '@/components/layout/PageHeader'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { WorkspaceFormModal } from '@/features/workspaces/WorkspaceFormModal'
import { useActiveWorkspace, useCurrentUser, usePreferences, useUserMap } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import {
  ACCENT_OPTIONS,
  DENSITY_OPTIONS,
  THEME_OPTIONS,
  WORKSPACE_COLORS,
} from '@/lib/domain/constants'
import { exportWorkspaceBundle } from '@/lib/export/workspaceBundle'
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '@/lib/notifications/browser'
import {
  deleteStoredCopy,
  getStoredCopy,
  listStoredCopies,
  type StoredCopyInfo,
} from '@/lib/persistence/db'
import { parseWorkspaceBundle } from '@/lib/validation/schemas'
import { cn, downloadTextFile, formatDateTime, formatRelativeTime, getInitials } from '@/lib/utils'

type SettingsTab = 'profile' | 'appearance' | 'productivity' | 'notifications' | 'workspace' | 'data'
const TAB_IDS: SettingsTab[] = ['profile', 'appearance', 'productivity', 'notifications', 'workspace', 'data']

const THEME_ICON: Record<ThemeMode, typeof Sun> = { light: Sun, dark: Moon, system: Monitor }
const DATE_FORMAT_OPTIONS: Array<{ value: DateFormat; label: string }> = [
  { value: 'MMM d, yyyy', label: 'Dec 17, 2026' },
  { value: 'dd/MM/yyyy', label: '17/12/2026' },
  { value: 'MM/dd/yyyy', label: '12/17/2026' },
  { value: 'yyyy-MM-dd', label: '2026-12-17' },
]

function SettingsCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="surface-card p-5 sm:p-6">
      <h2 className="text-[0.98rem] font-bold tracking-[-0.015em] text-ink">{title}</h2>
      {description ? <p className="mt-1 max-w-[66ch] text-xs leading-relaxed text-faint">{description}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function ProfileSettings() {
  const currentUser = useCurrentUser()
  const activeWorkspace = useActiveWorkspace()
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const updateProfile = useWorkNestStore((state) => state.updateProfile)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)

  const [name, setName] = useState(currentUser?.name ?? '')
  const [jobTitle, setJobTitle] = useState(currentUser?.jobTitle ?? '')
  const [status, setStatus] = useState(currentUser?.status ?? 'online')
  const [color, setColor] = useState(currentUser?.color ?? '#3558c7')
  const [error, setError] = useState<string | null>(null)

  if (!currentUser) return null
  const guest = Boolean(currentUser.isGuest)
  const myWorkspaces = workspaces.filter((workspace) => workspace.members.some((member) => member.userId === currentUser.id))

  const handleSave = (event: FormEvent) => {
    event.preventDefault()
    if (guest) return
    if (name.trim().length < 2) {
      setError('Use at least 2 characters for your display name.')
      return
    }
    updateProfile({ name, jobTitle, status: status as 'online' | 'away' | 'offline', color })
    setError(null)
    toast.success('Profile updated')
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={handleSave} noValidate className="surface-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-[0.98rem] font-bold text-ink">Personal profile</h2>
          <p className="mt-1 text-xs leading-relaxed text-faint">
            Demo profiles are local identities, not secure accounts. Changes update the name and avatar shown across this browser.
          </p>
        </div>
        {guest ? (
          <p className="rounded-[11px] border border-line bg-surface px-3.5 py-3 text-xs leading-relaxed text-faint">
            You are signed in as Guest Explorer. Guest profile details are read-only in this demo; switch to Alex, Sarah or Daniel to edit a profile.
          </p>
        ) : null}
        <Field label="Display name" htmlFor="profile-name" error={error} required>
          <Input
            id="profile-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            disabled={guest}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('profile-name', error)}
            maxLength={80}
          />
        </Field>
        <Field label="Role / headline" htmlFor="profile-title" hint="Shown under your name in member lists and comments.">
          <Input id="profile-title" value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} disabled={guest} maxLength={100} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="profile-status">
              Availability
            </label>
            <SimpleSelect
              value={status}
              onValueChange={(value) => setStatus(value as typeof status)}
              options={[
                { value: 'online', label: 'Online' },
                { value: 'away', label: 'Away' },
                { value: 'offline', label: 'Offline' },
              ]}
              ariaLabel="Availability status"
            />
          </div>
          <div>
            <label className="wn-label" htmlFor="profile-workspace">
              Preferred workspace
            </label>
            <SimpleSelect
              value={activeWorkspace?.id ?? myWorkspaces[0]?.id ?? ''}
              onValueChange={(value) => {
                setActiveWorkspace(value)
                toast.success('Preferred workspace updated')
              }}
              options={myWorkspaces.map((workspace) => ({ value: workspace.id, label: workspace.name }))}
              ariaLabel="Preferred workspace"
            />
          </div>
        </div>
        <fieldset>
          <legend className="wn-label">Avatar colour</legend>
          <div className="flex flex-wrap items-center gap-2">
            {WORKSPACE_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                disabled={guest}
                onClick={() => setColor(swatch)}
                className={cn(
                  'size-8 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-105 disabled:opacity-50',
                  color === swatch && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]',
                )}
                style={{ backgroundColor: swatch }}
                aria-label={`Use avatar colour ${swatch}`}
                aria-pressed={color === swatch}
              />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <span className="text-[0.68rem] text-faint">Email: {currentUser.email} · Demo only</span>
          <Button type="submit" disabled={guest}>
            Save profile
          </Button>
        </div>
      </form>

      <div className="space-y-5">
        <section className="surface-card p-5">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.09em] text-faint">Preview</p>
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={name || currentUser.name} color={color} initials={getInitials(name || currentUser.name)} size="xl" />
            <div className="min-w-0">
              <p className="truncate text-[0.95rem] font-bold text-ink">{name || currentUser.name}</p>
              <p className="truncate text-xs text-faint">{jobTitle || currentUser.jobTitle}</p>
              <Badge tone={status === 'online' ? 'success' : status === 'away' ? 'warning' : 'neutral'} className="mt-1.5 capitalize">
                {status}
              </Badge>
            </div>
          </div>
        </section>
        <section className="rounded-[16px] border border-line bg-surface p-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-faint">
              WorkNest does not implement real authentication. Choosing a demo profile is a local convenience for exploring
              multiple roles. Treat everything stored in this browser as readable by anyone with access to this device profile.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

function AppearanceSettings() {
  const preferences = usePreferences()
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  return (
    <div className="space-y-5">
      <SettingsCard title="Theme" description="Choose a light or dark interface, or follow the operating system. Changes apply immediately and persist in this browser.">
        <div className="grid gap-3 sm:grid-cols-3">
          {THEME_OPTIONS.map((option) => {
            const Icon = THEME_ICON[option.id]
            const active = preferences.theme === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => updatePreferences({ theme: option.id })}
                aria-pressed={active}
                className={cn(
                  'relative flex items-center gap-3 rounded-[13px] border p-3.5 text-left transition-colors',
                  active ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                <span className={cn('inline-flex size-9 items-center justify-center rounded-[10px]', active ? 'bg-accent text-accent-contrast' : 'bg-muted text-faint')}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-ink">{option.label}</span>
                {active ? <Check className="ml-auto size-4 text-accent" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
      </SettingsCard>

      <SettingsCard title="Accent colour" description="One accent used for primary actions, selection and progress. It works with both themes.">
        <div className="flex flex-wrap gap-2.5">
          {ACCENT_OPTIONS.map((accent) => {
            const active = preferences.accent === accent.id
            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => updatePreferences({ accent: accent.id as AccentColor })}
                aria-pressed={active}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-xs font-semibold transition-colors',
                  active ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                )}
              >
                <span className="inline-flex size-6 items-center justify-center rounded-full text-white" style={{ backgroundColor: accent.swatch }}>
                  {active ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : null}
                </span>
                {accent.label}
              </button>
            )
          })}
        </div>
      </SettingsCard>

      <SettingsCard title="Density" description="Compact reduces card padding and row heights so more work fits on screen.">
        <div className="grid gap-3 sm:grid-cols-2">
          {DENSITY_OPTIONS.map((option) => {
            const active = preferences.density === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => updatePreferences({ density: option.id as Density })}
                aria-pressed={active}
                className={cn(
                  'flex items-start gap-3 rounded-[13px] border p-3.5 text-left transition-colors',
                  active ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                <span className={cn('mt-0.5 inline-flex size-5 items-center justify-center rounded-[6px] border', active ? 'border-accent bg-accent text-accent-contrast' : 'border-line-strong text-transparent')}>
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-faint">{option.description}</span>
                </span>
              </button>
            )
          })}
        </div>
      </SettingsCard>
    </div>
  )
}

function ProductivitySettings() {
  const preferences = usePreferences()
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  const resetPreferences = useWorkNestStore((state) => state.resetPreferences)
  return (
    <div className="space-y-5">
      <SettingsCard title="Focus timer defaults" description="Used for new focus sessions. You can also change a single session directly on the Focus page.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Focus length" htmlFor="pref-focus-minutes" hint="1–180 minutes">
            <Input
              id="pref-focus-minutes"
              type="number"
              min={1}
              max={180}
              value={preferences.defaultFocusMinutes}
              onChange={(event) => {
                const value = Math.min(180, Math.max(1, Number(event.target.value) || 25))
                updatePreferences({ defaultFocusMinutes: value })
              }}
            />
          </Field>
          <Field label="Short break" htmlFor="pref-short-break" hint="1–60 minutes">
            <Input
              id="pref-short-break"
              type="number"
              min={1}
              max={60}
              value={preferences.shortBreakMinutes}
              onChange={(event) => updatePreferences({ shortBreakMinutes: Math.min(60, Math.max(1, Number(event.target.value) || 5)) })}
            />
          </Field>
          <Field label="Long break" htmlFor="pref-long-break" hint="1–120 minutes">
            <Input
              id="pref-long-break"
              type="number"
              min={1}
              max={120}
              value={preferences.longBreakMinutes}
              onChange={(event) => updatePreferences({ longBreakMinutes: Math.min(120, Math.max(1, Number(event.target.value) || 15)) })}
            />
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard title="Calendar & dates" description="Controls how weeks and dates are displayed across the calendar, deadlines and metadata.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="pref-week-start">
              Week starts on
            </label>
            <SimpleSelect
              value={String(preferences.weekStartsOn)}
              onValueChange={(value) => updatePreferences({ weekStartsOn: Number(value) as WeekStart })}
              options={[
                { value: '1', label: 'Monday' },
                { value: '0', label: 'Sunday' },
              ]}
              ariaLabel="Week start day"
            />
          </div>
          <div>
            <label className="wn-label" htmlFor="pref-date-format">
              Date format
            </label>
            <SimpleSelect
              value={preferences.dateFormat}
              onValueChange={(value) => updatePreferences({ dateFormat: value as DateFormat })}
              options={DATE_FORMAT_OPTIONS}
              ariaLabel="Date format"
            />
          </div>
        </div>
      </SettingsCard>

      <section className="surface-card flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[0.95rem] font-bold text-ink">Reset preferences</h2>
          <p className="mt-0.5 text-xs text-faint">Restores theme, density, focus lengths, calendar and notification preferences to defaults. Domain data is untouched.</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            resetPreferences()
            toast.success('Preferences reset to defaults')
          }}
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Reset preferences
        </Button>
      </section>
    </div>
  )
}

function NotificationSettings() {
  const preferences = usePreferences()
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  const permission = getBrowserNotificationPermission()
  const [requesting, setRequesting] = useState(false)

  const toggle = (key: keyof typeof preferences.notifications, value: boolean) => {
    updatePreferences({ notifications: { ...preferences.notifications, [key]: value } })
  }

  const handleBrowserPush = async (checked: boolean) => {
    if (!checked) {
      toggle('browserPush', false)
      return
    }
    setRequesting(true)
    const result = await requestBrowserNotificationPermission()
    setRequesting(false)
    if (result === 'granted') {
      toggle('browserPush', true)
      toast.success('Browser notifications enabled', { description: 'Focus completions and reminders can now appear outside the tab.' })
    } else if (result === 'unsupported') {
      toast.error('Browser notifications are not supported in this browser', { description: 'In-app notifications still work normally.' })
    } else {
      toggle('browserPush', false)
      toast.error('Notification permission was not granted', { description: 'You can allow notifications in your browser site settings and try again.' })
    }
  }

  const rows: Array<{ key: 'assignments' | 'mentions' | 'comments' | 'deadlines'; title: string; description: string }> = [
    { key: 'assignments', title: 'Task assignments', description: 'When a task is assigned to you or moved onto your list.' },
    { key: 'mentions', title: 'Mentions', description: 'When someone writes @your-name in a task or document comment.' },
    { key: 'comments', title: 'Comments on your work', description: 'When a teammate comments on a task assigned to you or a document you edited.' },
    { key: 'deadlines', title: 'Deadline reminders', description: 'When an assigned task is due today, tomorrow, soon or overdue.' },
  ]

  return (
    <div className="space-y-5">
      <SettingsCard title="In-app notifications" description="These preferences are stored per demo profile in this browser. Turning a category off stops new notifications of that type; earlier notifications stay in your history.">
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.key} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-bold text-ink">{row.title}</p>
                <p className="mt-0.5 max-w-[58ch] text-xs leading-relaxed text-faint">{row.description}</p>
              </div>
              <Switch checked={preferences.notifications[row.key]} onCheckedChange={(checked) => toggle(row.key, checked)} ariaLabel={row.title} />
            </li>
          ))}
        </ul>
      </SettingsCard>

      <SettingsCard
        title="Browser notifications"
        description="Optional and off by default. WorkNest asks for permission only when you turn this on, and never sends data to a push service."
      >
        <div className="flex flex-col gap-3 rounded-[13px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-muted text-faint">
              {permission === 'unsupported' ? <CloudOff className="size-4" aria-hidden="true" /> : <Bell className="size-4" aria-hidden="true" />}
            </span>
            <div>
              <p className="text-sm font-bold text-ink">Allow browser notifications</p>
              <p className="mt-0.5 text-xs text-faint">
                Permission status: <strong className="font-semibold capitalize text-ink-soft">{permission}</strong>
                {preferences.notifications.browserPush ? ' · preference on' : ' · preference off'}
              </p>
            </div>
          </div>
          <Switch
            checked={preferences.notifications.browserPush}
            onCheckedChange={(checked) => void handleBrowserPush(checked)}
            disabled={permission === 'unsupported' || permission === 'denied' || requesting}
            ariaLabel="Allow browser notifications"
          />
        </div>
        {permission === 'denied' ? (
          <p className="mt-3 text-xs leading-relaxed text-faint">
            Permission is blocked for this site. Use your browser’s site settings to allow notifications, then return here.
          </p>
        ) : null}
        <p className="mt-3 text-[0.68rem] leading-relaxed text-faint">
          Browser notifications are best-effort: some browsers only deliver them while the tab is open, and a production
          build would normally use a service worker for reliable delivery. In-app notifications remain the source of truth.
        </p>
      </SettingsCard>
    </div>
  )
}

function WorkspaceSettings() {
  const activeWorkspace = useActiveWorkspace()
  const users = useUserMap()
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)
  const currentUser = useCurrentUser()
  const [editOpen, setEditOpen] = useState(false)
  if (!activeWorkspace || !currentUser) return null
  const myWorkspaces = workspaces.filter((workspace) => workspace.members.some((member) => member.userId === currentUser.id))
  const members = activeWorkspace.members.map((member) => ({ member, user: users.get(member.userId) })).filter((item): item is { member: typeof activeWorkspace.members[number]; user: NonNullable<ReturnType<typeof users.get>> } => Boolean(item.user))
  return (
    <div className="space-y-5">
      <SettingsCard title="Active workspace" description="Switch the workspace you are currently viewing, or open its overview to edit details and manage members.">
        <div className="flex flex-col gap-4 rounded-[14px] border border-line bg-raised p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <WorkspaceGlyph icon={activeWorkspace.icon} color={activeWorkspace.color} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{activeWorkspace.name}</p>
              <p className="mt-0.5 line-clamp-1 text-xs text-faint">{activeWorkspace.description || 'No description'}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="size-3.5" aria-hidden="true" />
              Edit details
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={`/app/workspaces/${activeWorkspace.id}`}>Members & overview</Link>
            </Button>
          </div>
        </div>
        <div className="mt-4 max-w-[320px]">
          <label className="wn-label" htmlFor="settings-workspace-switch">
            Switch active workspace
          </label>
          <SimpleSelect
            value={activeWorkspace.id}
            onValueChange={(value) => {
              setActiveWorkspace(value)
              const target = workspaces.find((workspace) => workspace.id === value)
              if (target) toast.success(`Switched to ${target.name}`)
            }}
            options={myWorkspaces.map((workspace) => ({ value: workspace.id, label: workspace.name }))}
            ariaLabel="Switch active workspace"
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Members in this workspace" description="Roles are part of the demo experience. Add or remove people from the workspace overview.">
        <div className="flex flex-wrap items-center gap-3">
          <AvatarStack users={members.map((item) => item.user)} max={6} size="md" />
          <span className="text-xs text-faint">{members.length} member{members.length === 1 ? '' : 's'}</span>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {members.map(({ member, user }) => (
            <li key={member.userId} className="flex items-center gap-2.5 rounded-[11px] border border-line bg-raised px-3 py-2.5">
              <Avatar name={user.name} color={user.color} initials={user.initials} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-ink">{user.name}</p>
                <p className="truncate text-[0.66rem] text-faint">{user.jobTitle}</p>
              </div>
              <Badge tone="outline">{member.role as WorkspaceRole}</Badge>
            </li>
          ))}
        </ul>
      </SettingsCard>

      <WorkspaceFormModal open={editOpen} onOpenChange={setEditOpen} workspace={activeWorkspace} />
    </div>
  )
}

function DataSettings() {
  const navigate = useNavigate()
  const activeWorkspace = useActiveWorkspace()
  const data = useWorkNestStore((state) => state.data)
  const storageStatus = useWorkNestStore((state) => state.storageStatus)
  const lastSavedAt = useWorkNestStore((state) => state.lastSavedAt)
  const collaborationStatus = useWorkNestStore((state) => state.collaborationStatus)
  const importWorkspaceBundle = useWorkNestStore((state) => state.importWorkspaceBundle)
  const resetDemoData = useWorkNestStore((state) => state.resetDemoData)
  const clearAllLocalData = useWorkNestStore((state) => state.clearAllLocalData)
  const hydrationError = useWorkNestStore((state) => state.hydrationError)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [copies, setCopies] = useState<StoredCopyInfo[]>([])
  const [copiesLoading, setCopiesLoading] = useState(true)

  const refreshCopies = useCallback(async () => {
    try {
      setCopies(await listStoredCopies())
    } catch {
      setCopies([])
    } finally {
      setCopiesLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshCopies()
  }, [refreshCopies])

  const handleDownloadCopy = async (copy: StoredCopyInfo) => {
    try {
      const record = await getStoredCopy(copy.key)
      if (!record) {
        toast.error('That copy is no longer available.')
        await refreshCopies()
        return
      }
      const stamp = copy.savedAt.replace(/[:.]/g, '-')
      downloadTextFile(
        `worknest-${copy.kind}-copy-${stamp}.json`,
        JSON.stringify(record.data, null, 2),
        'application/json;charset=utf-8',
      )
      toast.success(`${copy.kind === 'conflict' ? 'Conflict' : 'Recovery'} copy downloaded`)
    } catch {
      toast.error('Could not export that copy.')
    }
  }

  const handleDeleteCopy = async (copy: StoredCopyInfo) => {
    try {
      await deleteStoredCopy(copy.key)
      toast.success('Stored copy removed')
      await refreshCopies()
    } catch {
      toast.error('Could not remove that copy.')
    }
  }

  const counts = useMemo(
    () => [
      ['Workspaces', data.workspaces.length],
      ['Projects', data.projects.length],
      ['Tasks', data.tasks.length],
      ['Documents', data.documents.length],
      ['Whiteboards', data.whiteboards.length],
      ['Mind maps', data.mindMaps.length],
      ['Habits', data.habits.length],
      ['Focus sessions', data.focusSessions.length],
    ],
    [data],
  )

  const handleExport = () => {
    if (!activeWorkspace) return
    const bundle = exportWorkspaceBundle(useWorkNestStore.getState().data, activeWorkspace.id)
    if (!bundle) {
      toast.error('Could not export the active workspace.')
      return
    }
    toast.success('Workspace exported', { description: `${bundle.workspace.name} · ${bundle.projects.length} projects and ${bundle.tasks.length} tasks` })
  }

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError(null)
    try {
      const text = await file.text()
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        setImportError('That file is not valid JSON.')
        toast.error('Import failed', { description: 'That file is not valid JSON.' })
        return
      }
      const parsed = parseWorkspaceBundle(json)
      if (!parsed.success || !parsed.data) {
        const message = parsed.success ? 'Invalid workspace file.' : (parsed.error ?? 'Invalid workspace file.')
        setImportError(message)
        toast.error('Import failed validation', { description: `${message} Nothing was changed.` })
        return
      }
      const workspaceId = importWorkspaceBundle(parsed.data)
      if (!workspaceId) {
        setImportError('The workspace could not be imported.')
        toast.error('Import failed', { description: 'The workspace could not be imported. Nothing was changed.' })
        return
      }
      toast.success('Workspace imported', { description: `${parsed.data.workspace.name} is now the active workspace. IDs were regenerated to avoid collisions.` })
      navigate(`/app/workspaces/${workspaceId}`)
    } catch {
      setImportError('Could not read that file. Please try again with a WorkNest workspace export.')
      toast.error('Could not read that file')
    }
  }

  return (
    <div className="space-y-5">
      <SettingsCard title="Local storage" description="WorkNest is frontend-only. Workspaces, tasks, documents, boards, habits and settings are stored inside this browser profile — nothing is uploaded.">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {counts.map(([label, value]) => (
            <div key={String(label)} className="rounded-[11px] bg-surface px-3 py-3">
              <dt className="text-[0.64rem] font-semibold text-faint">{label}</dt>
              <dd className="mt-1 text-lg font-extrabold tracking-[-0.03em] text-ink tabular">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid gap-2 rounded-[13px] border border-line bg-surface p-4 text-xs sm:grid-cols-2">
          <p className="flex items-center gap-2 text-faint">
            <HardDrive className="size-3.5 shrink-0" aria-hidden="true" />
            Storage: <strong className="font-semibold text-ink-soft">{storageStatus === 'error' ? 'Error' : storageStatus === 'saving' ? 'Saving…' : 'IndexedDB saved'}</strong>
          </p>
          <p className="text-faint sm:text-right">Last saved: <strong className="font-semibold text-ink-soft">{lastSavedAt ? `${formatDateTime(lastSavedAt)} · ${formatRelativeTime(lastSavedAt)}` : 'No snapshot yet'}</strong></p>
          <p className="flex items-center gap-2 text-faint">
            <Database className="size-3.5 shrink-0" aria-hidden="true" />
            Sync mode: <strong className="font-semibold text-ink-soft">{collaborationStatus === 'connected' ? 'Local BroadcastChannel' : collaborationStatus === 'local-only' ? 'Local only (unsupported browser)' : 'Connecting…'}</strong>
          </p>
          <p className="text-faint sm:text-right">Remote sync: <strong className="font-semibold text-ink-soft">Not configured (future provider)</strong></p>
        </div>
      </SettingsCard>

      <SettingsCard title="Import & export" description="Export the active workspace as a validated JSON bundle and import it later or in another browser. Imported workspaces get fresh IDs so they never overwrite existing data.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={!activeWorkspace}>
            <Download className="size-4" aria-hidden="true" />
            Export active workspace JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            Import workspace JSON
          </Button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void handleImportFile(event)} aria-label="Import workspace JSON file" />
        </div>
        {importError ? (
          <p role="alert" className="mt-3 rounded-[10px] border border-[color-mix(in_srgb,var(--wn-danger)_30%,var(--wn-line))] bg-danger-soft px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft">
            <strong className="font-bold text-danger">Import problem:</strong> {importError} Your existing workspaces were not changed.
          </p>
        ) : (
          <p className="mt-3 text-[0.68rem] leading-relaxed text-faint">
            Imports are validated with a strict schema before touching state: unknown structures, oversized arrays, unsafe colours or invalid dates are rejected. Whiteboard JSON, SVG and PNG plus document exports live inside their editors.
          </p>
        )}
      </SettingsCard>

      <SettingsCard
        title="Recovery & conflict copies"
        description="Stored in this browser only. A recovery copy is kept when saved data fails validation; a conflict copy is kept when another tab syncs before your latest local edit is broadcast."
      >
        {hydrationError ? (
          <p role="status" className="mb-3 rounded-[10px] border border-[color-mix(in_srgb,var(--wn-warning)_35%,var(--wn-line))] bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft">
            <strong className="font-bold text-warning">Recovery note:</strong> {hydrationError}
          </p>
        ) : null}
        {copiesLoading ? (
          <p className="text-xs text-faint">Checking for stored copies…</p>
        ) : copies.length === 0 ? (
          <p className="text-xs leading-relaxed text-faint">
            No recovery or conflict copies are stored. That is normal when every save succeeds and only one tab edits at a time.
          </p>
        ) : (
          <ul className="space-y-2">
            {copies.map((copy) => (
              <li
                key={copy.key}
                className="flex flex-col gap-2.5 rounded-[11px] border border-line bg-surface px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink">
                    <Badge tone={copy.kind === 'conflict' ? 'warning' : 'outline'}>
                      {copy.kind === 'conflict' ? 'Conflict copy' : 'Recovery copy'}
                    </Badge>
                    <span>{formatDateTime(copy.savedAt)}</span>
                  </p>
                  <p className="mt-1 text-[0.68rem] text-faint">
                    {formatRelativeTime(copy.savedAt)} · {(copy.bytes / 1024).toFixed(1)} kB · schema v{copy.schemaVersion}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleDownloadCopy(copy)}
                    aria-label={`Download ${copy.kind} copy from ${formatDateTime(copy.savedAt)}`}
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    Download
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDeleteCopy(copy)}
                    aria-label={`Delete ${copy.kind} copy from ${formatDateTime(copy.savedAt)}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard title="Reset & clear" description="Destructive data actions always ask for confirmation and explain what will be lost.">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[13px] border border-line bg-surface p-4">
            <p className="text-sm font-bold text-ink">Restore sample workspace</p>
            <p className="mt-1 text-xs leading-relaxed text-faint">
              Replaces every workspace, task, document, board, habit and notification with the original seeded demo. Your selected demo profile and appearance preferences are kept.
            </p>
            <Button variant="secondary" size="sm" className="mt-3.5" onClick={() => setResetOpen(true)}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset demo data
            </Button>
          </div>
          <div className="rounded-[13px] border border-[color-mix(in_srgb,var(--wn-danger)_28%,var(--wn-line))] bg-danger-soft/40 p-4">
            <p className="text-sm font-bold text-danger">Clear all local data</p>
            <p className="mt-1 text-xs leading-relaxed text-faint">
              Deletes the IndexedDB snapshot, session, preferences and focus timer from this browser, then returns you to the welcome screen. This cannot be undone.
            </p>
            <Button variant="danger" size="sm" className="mt-3.5" onClick={() => setClearOpen(true)}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              Clear local data
            </Button>
          </div>
        </div>
      </SettingsCard>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all demo data?"
        description="Every workspace, task, document, whiteboard, mind map, habit, event and notification will be replaced by the original sample data. Export first if you want to keep your work."
        confirmLabel="Reset sample workspace"
        destructive
        onConfirm={() => {
          void resetDemoData().then(() => {
            setResetOpen(false)
            toast.success('Sample workspace restored')
          })
        }}
      />
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear all local WorkNest data?"
        description="This removes the IndexedDB snapshot, local session, preferences and focus timer from this browser. The app returns to the welcome screen and cannot recover your changes."
        confirmLabel="Clear everything"
        destructive
        onConfirm={() => {
          void clearAllLocalData().then(() => {
            setClearOpen(false)
            toast.success('Local data cleared')
            navigate('/')
          })
        }}
      />
    </div>
  )
}

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab: SettingsTab = TAB_IDS.includes(rawTab as SettingsTab) ? (rawTab as SettingsTab) : 'profile'

  const setTab = (tab: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Settings"
        description="Make WorkNest feel right for you. Everything here persists locally in this browser and many options apply immediately."
        meta={
          <>
            <Badge tone="accent">Local demo settings</Badge>
            <span>No account or cloud sync required</span>
          </>
        }
      />

      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList className="w-full justify-start sm:w-auto">
          <TabsTrigger value="profile">
            <UserRound aria-hidden="true" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette aria-hidden="true" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="productivity">
            <SlidersHorizontal aria-hidden="true" />
            Productivity
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell aria-hidden="true" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="workspace">
            <Users aria-hidden="true" />
            Workspace
          </TabsTrigger>
          <TabsTrigger value="data">
            <Database aria-hidden="true" />
            Data & privacy
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="mt-5">
          <ProfileSettings />
        </TabsContent>
        <TabsContent value="appearance" className="mt-5">
          <AppearanceSettings />
        </TabsContent>
        <TabsContent value="productivity" className="mt-5">
          <ProductivitySettings />
        </TabsContent>
        <TabsContent value="notifications" className="mt-5">
          <NotificationSettings />
        </TabsContent>
        <TabsContent value="workspace" className="mt-5">
          <WorkspaceSettings />
        </TabsContent>
        <TabsContent value="data" className="mt-5">
          <DataSettings />
        </TabsContent>
      </Tabs>
    </div>
  )
}
