import { Suspense, lazy, useEffect, type CSSProperties } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { DesktopSidebar, SidebarContent } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { Skeleton } from '@/components/ui/feedback'
import { Modal } from '@/components/ui/modal'
import { GuidedTour } from '@/features/welcome/GuidedTour'
import { QuickCaptureModal } from '@/features/productivity/QuickCaptureModal'
import { NotificationsDrawer } from '@/features/notifications/NotificationsDrawer'
import { TaskDetailPanel } from '@/features/tasks/TaskDetailPanel'
import { usePreferences } from '@/hooks/useWorkspaceData'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'

// Fuse.js and the command palette's search index load only after the palette is first opened.
const CommandPalette = lazy(() =>
  import('@/features/search/CommandPalette').then((module) => ({ default: module.CommandPalette })),
)

function PageSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading page" role="status">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-[16px]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-80 rounded-[18px]" />
        <Skeleton className="h-80 rounded-[18px]" />
      </div>
    </div>
  )
}

export function AppShell() {
  const preferences = usePreferences()
  const mobileNavOpen = useUiStore((state) => state.mobileNavOpen)
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen)
  const openCommand = useUiStore((state) => state.openCommand)
  const commandMounted = useUiStore((state) => state.commandMounted)
  const guidedTourDone = useWorkNestStore((state) => state.guidedTourDone)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const storageStatus = useWorkNestStore((state) => state.storageStatus)
  const storageError = useWorkNestStore((state) => state.storageError)
  const sidebarWidth = preferences.sidebarCollapsed ? '78px' : '264px'

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openCommand()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [openCommand])

  return (
    <div className="min-h-dvh bg-canvas text-ink" style={{ '--sidebar-width': sidebarWidth } as CSSProperties}>
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-[10px] bg-accent px-4 py-2 text-sm font-bold text-accent-contrast focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <DesktopSidebar />
      <div className="min-h-dvh transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <Topbar />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1560px] px-4 pb-24 pt-5 outline-none sm:px-6 sm:pt-6 lg:px-8"
        >
          {storageStatus === 'error' ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-[14px] border border-[color-mix(in_srgb,var(--wn-danger)_30%,var(--wn-line))] bg-danger-soft px-4 py-3 text-sm text-ink"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <p className="font-bold text-danger">Changes are not saving to this browser</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  {storageError ?? 'Browser storage is unavailable.'} Your open tab still holds the latest state. Free up
                  space if needed, then make another edit to retry.
                </p>
              </div>
            </div>
          ) : null}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <Modal
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        side="left"
        size="sm"
        title="Navigation"
        hideHeader
        showClose={false}
        className="w-[min(86vw,304px)] border-sidebar-line bg-sidebar p-0 sm:max-w-[304px]"
        bodyClassName="p-0"
      >
        <SidebarContent
          collapsed={false}
          onNavigate={() => setMobileNavOpen(false)}
          onClose={() => setMobileNavOpen(false)}
        />
      </Modal>

      {commandMounted ? (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      ) : null}
      <QuickCaptureModal />
      <NotificationsDrawer />
      <TaskDetailPanel />
      {!guidedTourDone && currentUserId ? <GuidedTour /> : null}
    </div>
  )
}
