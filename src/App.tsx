import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { ROUTER_BASENAME } from '@/lib/appPaths'
import { AppShell } from '@/components/layout/AppShell'
import { AppErrorBoundary } from '@/components/shared/AppErrorBoundary'
import { TooltipProvider } from '@/components/ui/menu'
import { Skeleton } from '@/components/ui/feedback'
import { RuntimeBridge } from '@/hooks/RuntimeBridge'
import { useWorkNestStore } from '@/store/worknestStore'
import WelcomePage from '@/features/welcome/WelcomePage'
import NotFoundPage from '@/features/welcome/NotFoundPage'

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const ProjectsPage = lazy(() => import('@/features/projects/ProjectsPage'))
const ProjectPage = lazy(() => import('@/features/projects/ProjectPage'))
const DocumentsPage = lazy(() => import('@/features/documents/DocumentsPage'))
const DocumentEditorPage = lazy(() => import('@/features/documents/DocumentEditorPage'))
const WhiteboardsPage = lazy(() => import('@/features/whiteboards/WhiteboardsPage'))
const WhiteboardEditorPage = lazy(() => import('@/features/whiteboards/WhiteboardEditorPage'))
const MindMapsPage = lazy(() => import('@/features/mindmaps/MindMapsPage'))
const MindMapEditorPage = lazy(() => import('@/features/mindmaps/MindMapEditorPage'))
const CalendarPage = lazy(() => import('@/features/calendar/CalendarPage'))
const MyDayPage = lazy(() => import('@/features/productivity/MyDayPage'))
const FocusPage = lazy(() => import('@/features/productivity/FocusPage'))
const HabitsPage = lazy(() => import('@/features/productivity/HabitsPage'))
const TemplatesPage = lazy(() => import('@/features/templates/TemplatesPage'))
const WorkspacesPage = lazy(() => import('@/features/workspaces/WorkspacesPage'))
const WorkspaceDetailPage = lazy(() => import('@/features/workspaces/WorkspaceDetailPage'))
const ActivityPage = lazy(() => import('@/features/activity/ActivityPage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))
const AboutPage = lazy(() => import('@/features/about/AboutPage'))

function RequireSession() {
  const hydrated = useWorkNestStore((state) => state.hydrated)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <Skeleton className="size-12 rounded-[14px]" />
        <Skeleton className="h-4 w-40" />
        <p className="text-xs text-faint">Opening your local workspace…</p>
      </div>
    )
  }
  if (!currentUserId) return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter basename={ROUTER_BASENAME}>
        <TooltipProvider delayDuration={280} skipDelayDuration={100}>
          <RuntimeBridge />
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/app" element={<RequireSession />}>
              <Route element={<AppShell />}>
                <Route index element={<DashboardPage />} />
                <Route
                  path="my-day"
                  element={
                    <Suspense fallback={<div className="h-64" />}>
                      <MyDayPage />
                    </Suspense>
                  }
                />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:projectId/:section?" element={<ProjectPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="documents" element={<DocumentsPage />} />
                <Route path="documents/:documentId" element={<DocumentEditorPage />} />
                <Route path="whiteboards" element={<WhiteboardsPage />} />
                <Route path="whiteboards/:boardId" element={<WhiteboardEditorPage />} />
                <Route path="mindmaps" element={<MindMapsPage />} />
                <Route path="mindmaps/:mapId" element={<MindMapEditorPage />} />
                <Route path="focus" element={<FocusPage />} />
                <Route path="habits" element={<HabitsPage />} />
                <Route path="templates" element={<TemplatesPage />} />
                <Route path="workspaces" element={<WorkspacesPage />} />
                <Route path="workspaces/:workspaceId" element={<WorkspaceDetailPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="*" element={<Navigate to="/app" replace />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <Toaster
            position="bottom-right"
            closeButton
            richColors={false}
            toastOptions={{
              style: {
                background: 'var(--wn-raised)',
                border: '1px solid var(--wn-line)',
                color: 'var(--wn-ink)',
                borderRadius: '14px',
                boxShadow: 'var(--wn-shadow-float)',
                fontSize: '13px',
              },
            }}
          />
        </TooltipProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  )
}
