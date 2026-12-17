import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-accent-contrast shadow-sm hover:bg-accent-hover',
        secondary: 'border border-line bg-raised text-ink hover:bg-muted',
        outline: 'border border-line-strong bg-transparent text-ink hover:bg-muted',
        ghost: 'text-ink-soft hover:bg-muted hover:text-ink',
        soft: 'bg-accent-soft text-accent-ink hover:bg-[color-mix(in_srgb,var(--wn-accent)_20%,var(--wn-surface))]',
        danger: 'bg-danger text-white shadow-sm hover:bg-[color-mix(in_srgb,var(--wn-danger)_88%,black)]',
        'danger-ghost': 'text-danger hover:bg-danger-soft',
      },
      size: {
        xs: 'h-7 gap-1.5 rounded-[8px] px-2.5 text-xs',
        sm: 'h-8 gap-1.5 rounded-[9px] px-3 text-xs',
        md: 'h-10 px-4',
        lg: 'h-11 px-5 text-[0.95rem]',
        icon: 'h-9 w-9',
        'icon-sm': 'h-8 w-8 rounded-[9px]',
        'icon-xs': 'h-7 w-7 rounded-[8px]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  isLoading?: boolean
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  isLoading = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Slot>
    )
  }
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}
