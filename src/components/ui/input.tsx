import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('wn-input', className)} {...props} />
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('wn-textarea', className)} {...props} />
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string
  htmlFor: string
  error?: string | null
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label className="wn-label" htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <span id={`${htmlFor}-error`} className="wn-field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={`${htmlFor}-hint`} className="mt-1.5 block text-xs text-faint">
          {hint}
        </span>
      ) : null}
    </div>
  )
}

export function describedBy(htmlFor: string, error?: string | null, hint?: string): string | undefined {
  if (error) return `${htmlFor}-error`
  if (hint) return `${htmlFor}-hint`
  return undefined
}
