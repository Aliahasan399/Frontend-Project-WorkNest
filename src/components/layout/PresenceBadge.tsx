import { useState } from 'react'
import { CloudOff, Radio, ShieldCheck, Signal, Users } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/controls'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { useCurrentUser, usePreferences } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn, formatRelativeTime } from '@/lib/utils'

function pageLabel(page: string): string {
  const path = page.split('?')[0]
  if (path === '/app') return 'Dashboard'
  const last = path.split('/').filter(Boolean).at(-1) ?? 'Workspace'
  if (last.length > 20) return 'Workspace page'
  return last
    .split('-')
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ')
}

export function PresenceBadge({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const currentUser = useCurrentUser()
  const preferences = usePreferences()
  const updatePreferences = useWorkNestStore((state) => state.updatePreferences)
  const collaborationStatus = useWorkNestStore((state) => state.collaborationStatus)
  const peers = useWorkNestStore((state) => state.peers)
  const users = useWorkNestStore((state) => state.data.users)
  const storageStatus = useWorkNestStore((state) => state.storageStatus)
  const lastSavedAt = useWorkNestStore((state) => state.lastSavedAt)

  const previewUsers = users.filter((user) => user.id !== currentUser?.id && !user.isGuest).slice(0, 3)
  const statusLabel =
    collaborationStatus === 'connected'
      ? 'Local sync'
      : collaborationStatus === 'local-only'
        ? 'Local only'
        : collaborationStatus === 'error'
          ? 'Sync issue'
          : 'Connecting'
  const statusTone = collaborationStatus === 'connected' ? 'success' : collaborationStatus === 'error' ? 'danger' : 'neutral'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-raised px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]',
            compact && 'px-2',
          )}
        >
          <span className="sr-only">Collaboration status: </span>
          <span className="relative flex size-2">
            {collaborationStatus === 'connected' ? (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-40" aria-hidden="true" />
            ) : null}
            <span
              className={cn(
                'relative inline-flex size-2 rounded-full',
                collaborationStatus === 'connected'
                  ? 'bg-success'
                  : collaborationStatus === 'error'
                    ? 'bg-danger'
                    : 'bg-faint',
              )}
              aria-hidden="true"
            />
          </span>
          <span className={cn(compact && 'hidden xl:inline')}>{statusLabel}</span>
          <span className="sr-only">
            . {peers.length} connected tab{peers.length === 1 ? '' : 's'} open.
          </span>
          {peers.length > 0 ? (
            <span aria-hidden="true" className="rounded-full bg-success-soft px-1.5 py-0.5 text-[0.62rem] font-bold text-success">
              {peers.length} tab{peers.length === 1 ? '' : 's'}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100vw-1.5rem))] p-0">
        <div className="border-b border-line px-4 pb-3.5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Signal className="size-4 text-accent" aria-hidden="true" />
              Local collaboration
            </h3>
            <Badge tone={statusTone}>{statusLabel}</Badge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-faint">
            This demo runs in local mode. Changes save to IndexedDB in this browser and sync between open WorkNest
            tabs over BroadcastChannel. Nothing is sent to a server.
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-[0.7rem] text-faint">
            {storageStatus === 'error' ? (
              <>
                <CloudOff className="size-3.5 text-danger" aria-hidden="true" />
                <span className="text-danger">Saving failed — check browser storage.</span>
              </>
            ) : (
              <>
                <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
                <span>
                  {storageStatus === 'saving' ? 'Saving to this browser…' : `Saved locally ${lastSavedAt ? formatRelativeTime(lastSavedAt) : 'just now'}`}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="border-b border-line px-4 py-3.5">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-xs font-bold text-ink-soft">
              <Radio className="size-3.5 text-success" aria-hidden="true" />
              Connected browser tabs
            </h4>
            <span className="text-[0.68rem] font-semibold text-faint">{peers.length} live</span>
          </div>
          {peers.length > 0 ? (
            <ul className="mt-2.5 space-y-2">
              {peers.map((peer) => (
                <li key={peer.peerId} className="flex items-center gap-2.5">
                  <Avatar name={peer.userName} color={peer.userColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{peer.userName}</p>
                    <p className="truncate text-[0.68rem] text-faint">{pageLabel(peer.page)}</p>
                  </div>
                  <Badge tone="success">Live tab</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-[10px] bg-muted/70 px-3 py-2.5 text-xs leading-relaxed text-faint">
              No other WorkNest tabs are open right now. Open this app in a second tab on the same browser to see live
              sync and presence.
            </p>
          )}
        </div>

        <div className="px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="flex items-center gap-2 text-xs font-bold text-ink-soft">
                <Users className="size-3.5 text-warning" aria-hidden="true" />
                Demo preview participants
                <Badge tone="warning">Simulated</Badge>
              </h4>
              <p className="mt-1.5 text-[0.72rem] leading-relaxed text-faint">
                Scripted avatars, cursors and activity samples. They are not real connected people and never change your
                data.
              </p>
            </div>
            <Switch
              checked={preferences.showDemoPreview}
              onCheckedChange={(checked) => updatePreferences({ showDemoPreview: checked })}
              ariaLabel="Show demo preview participants"
            />
          </div>
          {preferences.showDemoPreview ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {previewUsers.map((user) => (
                <span key={user.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2 text-[0.68rem] font-semibold text-ink-soft">
                  <Avatar name={user.name} color={user.color} initials={user.initials} size="xs" className="ring-0" />
                  {user.name.split(' ')[0]}
                  <span className="font-medium text-faint">preview</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
