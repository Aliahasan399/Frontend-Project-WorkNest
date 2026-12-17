import { Link } from 'react-router-dom'
import { CalendarDays, FolderKanban } from 'lucide-react'
import type { Project, Task, User } from '@/types/domain'
import { AvatarStack } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { PRIORITY_META, PROJECT_STATUS_META } from '@/lib/domain/constants'
import { calculateProjectProgress, getProjectTasks } from '@/lib/domain/tasks'
import { cn, formatShortDate, formatRelativeTime } from '@/lib/utils'

export function ProjectCard({
  project,
  tasks,
  users,
  className,
}: {
  project: Project
  tasks: Task[]
  users: Map<string, User>
  className?: string
}) {
  const projectTasks = getProjectTasks(tasks, project.id)
  const progress = calculateProjectProgress(projectTasks)
  const completed = projectTasks.filter((task) => task.status === 'done').length
  const members = project.memberIds.map((id) => users.get(id)).filter((user): user is User => Boolean(user))
  const statusMeta = PROJECT_STATUS_META[project.status]
  const priorityMeta = PRIORITY_META[project.priority]
  const lastActivity = projectTasks.reduce(
    (latest, task) => (new Date(task.updatedAt).getTime() > new Date(latest).getTime() ? task.updatedAt : latest),
    project.updatedAt,
  )
  const overdue =
    project.dueDate && project.status !== 'completed' && new Date(project.dueDate).getTime() < Date.now() - 24 * 60 * 60 * 1000

  return (
    <Link
      to={`/app/projects/${project.id}/overview`}
      className={cn(
        'surface-card group flex min-w-0 flex-col p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-float sm:p-5',
        className,
      )}
      aria-label={`Open project ${project.name}`}
    >
      <div className="flex items-start gap-3">
        <span
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] text-white shadow-sm"
          style={{ backgroundColor: project.color }}
          aria-hidden="true"
        >
          <FolderKanban className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[0.96rem] font-extrabold tracking-[-0.02em] text-ink transition-colors group-hover:text-accent-ink">
            {project.name}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone="outline" className={cn('border-0', statusMeta.badge)}>
              <span className={cn('size-1.5 rounded-full', statusMeta.dot)} aria-hidden="true" />
              {statusMeta.label}
            </Badge>
            <span className="inline-flex items-center gap-1 text-[0.66rem] font-semibold text-faint">
              <span className={cn('size-1.5 rounded-full', priorityMeta.dot)} aria-hidden="true" />
              {priorityMeta.label}
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[2.6em] text-xs leading-relaxed text-faint">{project.description}</p>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[0.7rem]">
          <span className="font-semibold text-ink-soft">
            {completed} of {projectTasks.length} tasks complete
          </span>
          <span className="font-extrabold text-ink tabular">{progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={`${project.name} progress`}>
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${progress}%`, backgroundColor: project.color }}
          />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
        <AvatarStack users={members} max={4} size="sm" />
        <div className="flex flex-col items-end gap-0.5 text-right">
          <span className={cn('inline-flex items-center gap-1 text-[0.7rem] font-semibold', overdue ? 'text-danger' : 'text-faint')}>
            <CalendarDays className="size-3" aria-hidden="true" />
            {project.dueDate ? formatShortDate(project.dueDate) : 'No deadline'}
          </span>
          <span className="text-[0.64rem] text-faint">Active {formatRelativeTime(lastActivity)}</span>
        </div>
      </div>
    </Link>
  )
}
