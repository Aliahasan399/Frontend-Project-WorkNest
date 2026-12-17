import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  actions,
  meta,
  className,
  titleClassName,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  className?: string
  titleClassName?: string
}) {
  return (
    <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {meta ? <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-faint">{meta}</div> : null}
        <h1
          className={cn(
            'text-[1.65rem] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[1.9rem]',
            titleClassName,
          )}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[66ch] text-pretty text-sm leading-relaxed text-faint">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function SectionTitle({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[0.98rem] font-bold tracking-[-0.015em] text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-faint">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
