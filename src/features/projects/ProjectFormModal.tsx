import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { FolderPlus, LayoutTemplate } from 'lucide-react'
import { toast } from 'sonner'
import type { Priority, ProjectStatus } from '@/types/domain'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { WORKSPACE_TEMPLATES } from '@/data/workspaceTemplates'
import { useActiveWorkspace, useCurrentUser } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { PRIORITY_META, PRIORITY_ORDER, PROJECT_COLORS, PROJECT_STATUS_META, PROJECT_STATUS_ORDER } from '@/lib/domain/constants'
import { cn, fromDateInputValue } from '@/lib/utils'

const priorityOptions = PRIORITY_ORDER.map((priority) => ({ value: priority, label: `${PRIORITY_META[priority].label} priority` }))
const statusOptions = PROJECT_STATUS_ORDER.map((status) => ({ value: status, label: PROJECT_STATUS_META[status].label }))

export function ProjectFormModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (projectId: string) => void
}) {
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const users = useWorkNestStore((state) => state.data.users)
  const createProject = useWorkNestStore((state) => state.createProject)
  const createProjectFromTemplate = useWorkNestStore((state) => state.createProjectFromTemplate)

  const members = useMemo(() => {
    if (!activeWorkspace) return []
    return activeWorkspace.members
      .map((member) => users.find((user) => user.id === member.userId))
      .filter((user): user is NonNullable<typeof user> => Boolean(user))
  }, [activeWorkspace, users])

  const [templateId, setTemplateId] = useState('none')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(PROJECT_COLORS[0])
  const [priority, setPriority] = useState<Priority>('medium')
  const [status, setStatus] = useState<ProjectStatus>('planning')
  const [dueDate, setDueDate] = useState('')
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTemplateId('none')
    setName('')
    setDescription('')
    setColor(PROJECT_COLORS[0])
    setPriority('medium')
    setStatus('planning')
    setDueDate('')
    setMemberIds(currentUser ? [currentUser.id] : [])
    setError(null)
  }, [open, currentUser])

  const template = WORKSPACE_TEMPLATES.find((item) => item.id === templateId)
  const templateOptions = [
    { value: 'none', label: 'Blank project' },
    ...WORKSPACE_TEMPLATES.map((item) => ({ value: item.id, label: `${item.name} · template` })),
  ]

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!activeWorkspace) return
    if (template) {
      const projectId = createProjectFromTemplate(template.id)
      if (!projectId) {
        setError('The template project could not be created. Please try again.')
        return
      }
      toast.success(`${template.name} project created`, { description: 'Tasks, notes, board, mind map and events are ready.' })
      onOpenChange(false)
      onCreated?.(projectId)
      return
    }
    if (name.trim().length < 2) {
      setError('Give the project a name with at least 2 characters.')
      return
    }
    const projectId = createProject({
      name,
      description,
      color,
      priority,
      status,
      dueDate: fromDateInputValue(dueDate),
      memberIds,
    })
    if (!projectId) {
      setError('The project could not be created. Please try again.')
      return
    }
    toast.success(`${name.trim()} created`)
    onOpenChange(false)
    onCreated?.(projectId)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create a project"
      description={activeWorkspace ? `New projects live inside ${activeWorkspace.name}.` : 'Choose a workspace first.'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-project-form">
            <FolderPlus className="size-4" aria-hidden="true" />
            {template ? 'Create from template' : 'Create project'}
          </Button>
        </>
      }
    >
      <form id="create-project-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label className="wn-label" htmlFor="project-template">
            Start from
          </label>
          <SimpleSelect value={templateId} onValueChange={setTemplateId} options={templateOptions} ariaLabel="Project template" />
          <p className="mt-1.5 text-[0.7rem] leading-relaxed text-faint">
            A template creates real tasks, a document, a whiteboard, a mind map and calendar events in one step.
          </p>
        </div>

        {template ? (
          <div className="rounded-[14px] border border-[color-mix(in_srgb,var(--wn-accent)_24%,var(--wn-line))] bg-accent-soft/60 p-4">
            <div className="flex items-start gap-3">
              <span
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-[11px] text-white"
                style={{ backgroundColor: template.color }}
                aria-hidden="true"
              >
                <LayoutTemplate className="size-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-ink">{template.project.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{template.project.description}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[0.68rem] font-semibold text-accent-ink">
              <span className="rounded-full bg-raised px-2 py-1">{template.project.tasks.length} tasks</span>
              {template.project.document ? <span className="rounded-full bg-raised px-2 py-1">1 document</span> : null}
              {template.project.whiteboardTemplateId ? <span className="rounded-full bg-raised px-2 py-1">1 whiteboard</span> : null}
              {template.project.mindMapTemplateId ? <span className="rounded-full bg-raised px-2 py-1">1 mind map</span> : null}
              {template.project.events?.length ? <span className="rounded-full bg-raised px-2 py-1">{template.project.events.length} events</span> : null}
            </div>
            {error ? <p className="wn-field-error">{error}</p> : null}
          </div>
        ) : (
          <>
            <Field label="Project name" htmlFor="new-project-name" error={error} required>
              <Input
                id="new-project-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g. Customer portal refresh"
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy('new-project-name', error)}
                maxLength={100}
                autoFocus
              />
            </Field>
            <Field label="Description" htmlFor="new-project-description" hint="What outcome is this project trying to create?">
              <Textarea
                id="new-project-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A short description that helps the team understand the goal…"
                className="min-h-[76px]"
                maxLength={1000}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="wn-label" htmlFor="new-project-priority">
                  Priority
                </label>
                <SimpleSelect value={priority} onValueChange={(value) => setPriority(value as Priority)} options={priorityOptions} ariaLabel="Project priority" />
              </div>
              <div>
                <label className="wn-label" htmlFor="new-project-status">
                  Status
                </label>
                <SimpleSelect value={status} onValueChange={(value) => setStatus(value as ProjectStatus)} options={statusOptions} ariaLabel="Project status" />
              </div>
              <Field label="Target date" htmlFor="new-project-due">
                <Input id="new-project-due" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </Field>
              <fieldset>
                <legend className="wn-label">Colour</legend>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PROJECT_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={cn(
                        'size-7 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-105',
                        color === swatch && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]',
                      )}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Use project colour ${swatch}`}
                      aria-pressed={color === swatch}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
            <fieldset>
              <legend className="wn-label">Project members</legend>
              <div className="flex flex-wrap gap-2">
                {members.map((member) => {
                  const selected = memberIds.includes(member.id)
                  return (
                    <label
                      key={member.id}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-xs font-semibold transition-colors',
                        selected ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-ink-soft hover:border-line-strong',
                      )}
                    >
                      <Checkbox
                        checked={selected}
                        onCheckedChange={(checked) =>
                          setMemberIds((current) => (checked ? [...current, member.id] : current.filter((id) => id !== member.id)))
                        }
                        ariaLabel={`Include ${member.name} in the project`}
                        className="size-4"
                      />
                      <Avatar name={member.name} color={member.color} initials={member.initials} size="xs" className="ring-0" />
                      {member.name.split(' ')[0]}
                    </label>
                  )
                })}
              </div>
              {error ? <p className="wn-field-error">{error}</p> : null}
            </fieldset>
          </>
        )}
      </form>
    </Modal>
  )
}
