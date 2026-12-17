import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--wn-accent)] text-[var(--wn-accent-contrast)] shadow-sm',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="size-[22px]" fill="none">
        <path
          d="M5.5 11.6 16 6l10.5 5.6v8.8L16 26 5.5 20.4v-8.8Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="m10.5 14.3 5.5 2.9 5.5-2.9v5.2L16 22.4l-5.5-2.9v-5.2Z" fill="currentColor" opacity=".9" />
        <circle cx="16" cy="11.3" r="1.9" fill="currentColor" />
      </svg>
    </span>
  )
}

export function Logo({
  compact = false,
  inverted = false,
  className,
}: {
  compact?: boolean
  inverted?: boolean
  className?: string
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2.5', className)}>
      <LogoMark className={compact ? 'size-9' : 'size-10'} />
      {!compact ? (
        <span className="min-w-0 leading-none">
          <span
            className={cn(
              'block text-[1.06rem] font-extrabold tracking-[-0.035em]',
              inverted ? 'text-[var(--wn-sidebar-ink)]' : 'text-ink',
            )}
          >
            WorkNest
          </span>
          <span
            className={cn(
              'mt-1 block text-[0.62rem] font-bold uppercase tracking-[0.15em]',
              inverted ? 'text-[var(--wn-sidebar-muted)]' : 'text-faint',
            )}
          >
            Collaborative workspace
          </span>
        </span>
      ) : null}
    </span>
  )
}
