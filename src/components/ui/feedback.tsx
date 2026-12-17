import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { clamp, cn } from '@/lib/utils'

export function ProgressBar({
  value,
  className,
  barClassName,
  label,
}: {
  value: number
  className?: string
  barClassName?: string
  label?: string
}) {
  const safe = clamp(Math.round(value), 0, 100)
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safe}
      aria-label={label ?? 'Progress'}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn('h-full rounded-full bg-accent transition-[width] duration-500 ease-out', barClassName)}
        style={{ width: `${safe}%` }}
      />
    </div>
  )
}

export function RingProgress({
  value,
  size = 92,
  stroke = 8,
  label,
  sublabel,
  className,
}: {
  value: number
  size?: number
  stroke?: number
  label?: string
  sublabel?: string
  className?: string
}) {
  const safe = clamp(value, 0, 100)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (safe / 100) * circumference
  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      role="img"
      aria-label={`${label ?? 'Progress'}: ${Math.round(safe)}%${sublabel ? `, ${sublabel}` : ''}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--wn-muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--wn-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-extrabold tracking-[-0.03em] text-ink tabular">{Math.round(safe)}%</span>
        {sublabel ? <span className="mt-0.5 text-[0.62rem] font-semibold text-faint">{sublabel}</span> : null}
      </span>
    </div>
  )
}

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn('inline-flex items-center justify-center text-faint', className)}>
      <Loader2 className="size-5 animate-spin" aria-hidden="true" />
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('wn-skeleton rounded-[10px]', className)} aria-hidden="true" />
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[16px] border border-dashed border-line-strong bg-surface/60 px-6 text-center',
        compact ? 'py-7' : 'py-12',
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 inline-flex size-11 items-center justify-center rounded-[13px] bg-accent-soft text-accent-ink [&_svg]:size-5">
          {icon}
        </div>
      ) : null}
      <h3 className="text-[0.95rem] font-bold tracking-[-0.01em] text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-[42ch] text-sm leading-relaxed text-faint">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function InlineError({
  title = 'Something went wrong',
  message,
  action,
  className,
}: {
  title?: string
  message: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-[14px] border border-[color-mix(in_srgb,var(--wn-danger)_30%,var(--wn-line))] bg-danger-soft px-4 py-3.5 text-sm text-ink sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div>
        <p className="font-bold text-danger">{title}</p>
        <p className="mt-0.5 text-ink-soft">{message}</p>
      </div>
      {action}
    </div>
  )
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} role="separator" />
}
