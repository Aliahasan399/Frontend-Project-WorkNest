import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/layout/PageHeader'
import { CalendarWorkspace } from '@/features/calendar/CalendarWorkspace'
import { useActiveWorkspace } from '@/hooks/useWorkspaceData'

export default function CalendarPage() {
  const activeWorkspace = useActiveWorkspace()
  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Calendar"
        description="One schedule for meetings, reminders, project deadlines, task due dates and completed focus sessions."
        meta={
          <>
            <Badge tone="accent">Derived from live workspace data</Badge>
            <span>{activeWorkspace?.name}</span>
          </>
        }
      />
      <CalendarWorkspace />
    </div>
  )
}
