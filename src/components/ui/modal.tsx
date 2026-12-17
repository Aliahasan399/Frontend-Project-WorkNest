import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

const centerSizes: Record<ModalSize, string> = {
  sm: 'max-w-[420px]',
  md: 'max-w-[560px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[980px]',
  full: 'max-w-[min(1180px,calc(100vw-2rem))]',
}

const sideSizes: Record<ModalSize, string> = {
  sm: 'sm:max-w-[380px]',
  md: 'sm:max-w-[500px]',
  lg: 'sm:max-w-[620px]',
  xl: 'sm:max-w-[760px]',
  full: 'sm:max-w-[920px]',
}

export interface ModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: ModalSize
  side?: 'center' | 'right' | 'left'
  showClose?: boolean
  className?: string
  bodyClassName?: string
  hideHeader?: boolean
  /** Optional element id for tests or aria-controls. */
  contentId?: string
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  side = 'center',
  showClose = true,
  className,
  bodyClassName,
  hideHeader = false,
  contentId,
}: ModalProps) {
  const animationClass =
    side === 'center' ? 'wn-dialog' : side === 'right' ? 'wn-sheet-right' : 'wn-sheet-left'
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="wn-overlay fixed inset-0 z-[60] bg-[rgba(5,11,9,0.58)] backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          id={contentId}
          className={cn(
            'fixed z-[70] flex flex-col overflow-hidden border border-line bg-surface text-ink shadow-float outline-none',
            animationClass,
            side === 'center'
              ? cn(
                  'left-1/2 top-1/2 max-h-[min(88dvh,900px)] w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-[20px]',
                  centerSizes[size],
                )
              : cn(
                  'top-0 h-dvh w-full border-y-0',
                  side === 'right'
                    ? 'right-0 rounded-l-[20px] border-r-0 sm:w-[calc(100vw-2.5rem)]'
                    : 'left-0 rounded-r-[20px] border-l-0 sm:w-[calc(100vw-2.5rem)]',
                  sideSizes[size],
                ),
            className,
          )}
        >
          {hideHeader ? (
            <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          ) : (
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-[1.05rem] font-bold tracking-[-0.02em] text-ink">
                  {title}
                </DialogPrimitive.Title>
                {description ? (
                  <DialogPrimitive.Description className="mt-1 text-[0.82rem] leading-relaxed text-faint">
                    {description}
                  </DialogPrimitive.Description>
                ) : null}
              </div>
              {showClose ? (
                <DialogPrimitive.Close asChild>
                  <button
                    type="button"
                    className="-mr-1 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]"
                    aria-label="Close dialog"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </DialogPrimitive.Close>
              ) : null}
            </div>
          )}
          {hideHeader && showClose ? (
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="absolute right-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-muted hover:text-ink"
                aria-label="Close dialog"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          ) : null}
          <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', bodyClassName ?? 'px-5 py-5 sm:px-6')}>
            {children}
          </div>
          {footer ? (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-4 sm:px-6">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export const DialogPortal = DialogPrimitive.Portal
export const DialogOverlay = DialogPrimitive.Overlay
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

export const DialogContent = DialogPrimitive.Content
