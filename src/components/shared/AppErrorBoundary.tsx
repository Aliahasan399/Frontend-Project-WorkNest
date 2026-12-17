import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

/** Keeps a rendering error from turning the whole app into a blank screen. */
export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected interface error occurred.',
    }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // A single structured log makes debugging a production crash possible without leaking user data.
    console.error('WorkNest interface error', error.name, info.componentStack?.split('\n').slice(0, 6).join('\n'))
  }

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-10 text-ink">
        <section className="surface-card w-full max-w-[520px] p-7 sm:p-9" role="alert">
          <span className="inline-flex size-12 items-center justify-center rounded-[14px] bg-danger-soft text-danger">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-[-0.03em]">WorkNest hit a rough edge</h1>
          <p className="mt-2 text-sm leading-relaxed text-faint">
            Your saved workspace is still in this browser. Reload the page to try again. If the problem repeats, open the
            welcome screen and restore the sample workspace.
          </p>
          <pre className="mt-4 max-h-28 overflow-auto rounded-[10px] bg-muted px-3 py-2.5 text-xs text-ink-soft">
            {this.state.message}
          </pre>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => window.location.reload()}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Reload WorkNest
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                window.location.href = '/'
              }}
            >
              Back to welcome
            </Button>
          </div>
        </section>
      </main>
    )
  }
}
