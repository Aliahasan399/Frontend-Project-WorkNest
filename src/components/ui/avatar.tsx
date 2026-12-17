import type { CSSProperties } from 'react'
import type { User } from '@/types/domain'
import { getInitials, cn } from '@/lib/utils'

const sizeMap = {
  xs: 'size-6 text-[0.6rem]',
  sm: 'size-7 text-[0.68rem]',
  md: 'size-9 text-xs',
  lg: 'size-11 text-sm',
  xl: 'size-14 text-base',
}

export interface AvatarProps {
  name: string
  color: string
  initials?: string
  size?: keyof typeof sizeMap
  className?: string
  style?: CSSProperties
  title?: string
}

export function Avatar({ name, color, initials, size = 'md', className, style, title }: AvatarProps) {
  const label = initials || getInitials(name)
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-[-0.02em] text-white ring-2 ring-[var(--wn-raised)]',
        sizeMap[size],
        className,
      )}
      style={{ backgroundColor: color, ...style }}
      title={title ?? name}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {label}
    </span>
  )
}

export function UserAvatar({
  user,
  size = 'md',
  showStatus = false,
  className,
}: {
  user: User
  size?: keyof typeof sizeMap
  showStatus?: boolean
  className?: string
}) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)} title={`${user.name} · ${user.jobTitle}`}>
      <Avatar
        name={user.name}
        color={user.color}
        initials={user.initials}
        size={size}
        title={user.name}
      />
      {showStatus ? (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[var(--wn-raised)]',
            user.status === 'online' ? 'bg-success' : user.status === 'away' ? 'bg-warning' : 'bg-faint',
          )}
          aria-label={user.status}
        />
      ) : null}
    </span>
  )
}

export function AvatarStack({
  users,
  max = 4,
  size = 'sm',
  className,
}: {
  users: User[]
  max?: number
  size?: keyof typeof sizeMap
  className?: string
}) {
  const visible = users.slice(0, max)
  const remaining = users.length - visible.length
  return (
    <span className={cn('flex items-center', className)} aria-label={`${users.length} people`}>
      <span className="flex -space-x-2">
        {visible.map((user) => (
          <UserAvatar key={user.id} user={user} size={size} />
        ))}
      </span>
      {remaining > 0 ? (
        <span
          className={cn(
            'ml-1.5 inline-flex items-center justify-center rounded-full bg-muted font-semibold text-faint ring-2 ring-[var(--wn-raised)]',
            size === 'xs' ? 'size-6 text-[0.6rem]' : size === 'sm' ? 'size-7 text-[0.65rem]' : size === 'md' ? 'size-9 text-xs' : 'size-11 text-sm',
          )}
        >
          +{remaining}
        </span>
      ) : null}
    </span>
  )
}
