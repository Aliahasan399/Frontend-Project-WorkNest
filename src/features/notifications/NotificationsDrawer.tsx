import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AtSign,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  FileText,
  MessageSquare,
  Settings,
  Timer,
  Trash2,
  UserPlus,
} from 'lucide-react'
import type { AppNotification, NotificationType } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/controls'
import { EmptyState } from '@/components/ui/feedback'
import { Modal } from '@/components/ui/modal'
import { useActiveWorkspace, useCurrentUser } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn, formatRelativeTime } from '@/lib/utils'

const TYPE_ICON: Record<NotificationType, typeof Bell> = {
  mention: AtSign,
  assignment: UserPlus,
  deadline: CalendarClock,
  document: FileText,
  comment: MessageSquare,
  completion: CheckCircle2,
  focus: Timer,
  system: Bell,
}

const TYPE_STYLE: Record<NotificationType, string> = {
  mention: 'bg-accent-soft text-accent-ink',
  assignment: 'bg-info-soft text-info',
  deadline: 'bg-warning-soft text-warning',
  document: 'bg-muted text-ink-soft',
  comment: 'bg-accent-soft text-accent-ink',
  completion: 'bg-success-soft text-success',
  focus: 'bg-success-soft text-success',
  system: 'bg-muted text-faint',
}

type Filter = 'all' | 'unread' | 'mentions'

export function NotificationsDrawer() {
  const navigate = useNavigate()
  const open = useUiStore((state) => state.notificationsOpen)
  const setOpen = useUiStore((state) => state.setNotificationsOpen)
  const currentUser = useCurrentUser()
  const activeWorkspace = useActiveWorkspace()
  const notifications = useWorkNestStore((state) => state.data.notifications)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  const markNotificationRead = useWorkNestStore((state) => state.markNotificationRead)
  const markAllNotificationsRead = useWorkNestStore((state) => state.markAllNotificationsRead)
  const clearNotification = useWorkNestStore((state) => state.clearNotification)
  const clearReadNotifications = useWorkNestStore((state) => state.clearReadNotifications)
  const setActiveWorkspace = useWorkNestStore((state) => state.setActiveWorkspace)

  const [filter, setFilter] = useState<Filter>('all')

  const mine = useMemo(
    () =>
      notifications
        .filter((notification) => notification.userId === currentUser?.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [notifications, currentUser?.id],
  )
  const unread = mine.filter((notification) => !notification.read)
  const mentions = mine.filter((notification) => notification.type === 'mention')
  const filtered = filter === 'unread' ? unread : filter === 'mentions' ? mentions : mine

  const handleOpen = (notification: AppNotification) => {
    markNotificationRead(notification.id, true)
    setOpen(false)
    if (notification.workspaceId !== activeWorkspace?.id) {
      const targetWorkspace = workspaces.find((workspace) =>
        workspace.members.some((member) => member.userId === currentUser?.id && workspace.id === notification.workspaceId),
      )
      if (targetWorkspace) setActiveWorkspace(targetWorkspace.id)
    }
    if (notification.link) navigate(notification.link)
  }

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      side="right"
      size="lg"
      title="Notifications"
      description="Mentions, deadlines, comments and updates addressed to you. Demo activity is generated locally."
      bodyClassName="px-5 py-4 sm:px-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Filter notifications"
          value={filter}
          onValueChange={setFilter}
          options={[
            {
              value: 'all',
              label: (
                <>
                  All
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.62rem] font-bold text-faint">{mine.length}</span>
                </>
              ),
            },
            {
              value: 'unread',
              label: (
                <>
                  Unread
                  <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[0.62rem] font-bold text-accent-ink">{unread.length}</span>
                </>
              ),
            },
            {
              value: 'mentions',
              label: (
                <>
                  Mentions
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.62rem] font-bold text-faint">{mentions.length}</span>
                </>
              ),
            },
          ]}
        />
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={markAllNotificationsRead} disabled={unread.length === 0}>
            <CheckCheck className="size-3.5" aria-hidden="true" />
            Mark all read
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearReadNotifications}
            disabled={!mine.some((notification) => notification.read)}
            title="Remove notifications you have already read"
          >
            Clear read
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title={filter === 'unread' ? 'You are all caught up' : filter === 'mentions' ? 'No mentions yet' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'New mentions, assignments and deadline reminders will appear here.'
              : filter === 'mentions'
                ? 'When a teammate @mentions you in a comment, it will show up here.'
                : 'Assign a task, leave a comment with @mention, or complete a focus session to see local notifications.'
          }
        />
      ) : (
        <ul className="space-y-2">
          {filtered.map((notification) => {
            const Icon = TYPE_ICON[notification.type] ?? Bell
            const workspace = workspaces.find((item) => item.id === notification.workspaceId)
            return (
              <li
                key={notification.id}
                className={cn(
                  'group relative flex items-start gap-3 rounded-[14px] border px-3.5 py-3.5 transition-colors',
                  notification.read ? 'border-line bg-surface' : 'border-[color-mix(in_srgb,var(--wn-accent)_24%,var(--wn-line))] bg-raised',
                )}
              >
                <span className={cn('mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]', TYPE_STYLE[notification.type])}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleOpen(notification)}
                    className="block w-full text-left outline-none focus-visible:rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]"
                  >
                    <span className="flex items-start gap-2">
                      <span className={cn('text-[0.85rem] leading-snug', notification.read ? 'font-semibold text-ink-soft' : 'font-bold text-ink')}>
                        {notification.title}
                      </span>
                      {!notification.read ? (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />
                      ) : null}
                    </span>
                    <span className="mt-1 block text-pretty text-xs leading-relaxed text-faint">{notification.message}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[0.68rem] font-medium text-faint">{formatRelativeTime(notification.createdAt)}</span>
                      {workspace ? <Badge tone="outline">{workspace.name}</Badge> : null}
                      {notification.link ? (
                        <span className="text-[0.68rem] font-semibold text-accent-ink opacity-0 transition-opacity group-hover:opacity-100">
                          Open →
                        </span>
                      ) : null}
                    </span>
                  </button>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => markNotificationRead(notification.id, !notification.read)}
                    className="inline-flex size-7 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-muted hover:text-ink"
                    aria-label={notification.read ? `Mark “${notification.title}” as unread` : `Mark “${notification.title}” as read`}
                    title={notification.read ? 'Mark unread' : 'Mark read'}
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => clearNotification(notification.id)}
                    className="inline-flex size-7 items-center justify-center rounded-[8px] text-faint transition-colors hover:bg-danger-soft hover:text-danger"
                    aria-label={`Clear notification “${notification.title}”`}
                    title="Clear notification"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3.5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold text-ink">Notification preferences</p>
          <p className="mt-0.5 text-[0.72rem] leading-relaxed text-faint">
            Choose which updates appear in-app, and optionally allow browser notifications on this device.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOpen(false)
              navigate('/app/settings?tab=notifications')
            }}
          >
            <Settings className="size-3.5" aria-hidden="true" />
            Manage
          </Button>
        </div>
      </div>
    </Modal>
  )
}
