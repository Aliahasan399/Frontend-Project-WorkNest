import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-12 text-ink">
      <div className="w-full max-w-[560px]">
        <p className="text-center font-display text-[4rem] font-semibold leading-none text-accent-ink">404</p>
        <EmptyState
          icon={<Compass />}
          title="This page is not in the nest"
          description="The address may be mistyped, or the page moved. Head back to your workspace — your saved data is still there."
          action={
            <Button asChild>
              <Link to="/app">Back to WorkNest</Link>
            </Button>
          }
          className="mt-5"
        />
      </div>
    </main>
  )
}
