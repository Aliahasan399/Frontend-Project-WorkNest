import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import type { Workspace, WorkspaceIcon } from '@/types/domain'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { WORKSPACE_COLORS, WORKSPACE_ICON_OPTIONS } from '@/lib/domain/constants'
import { WORKSPACE_TEMPLATES } from '@/data/workspaceTemplates'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

export function WorkspaceFormModal({
  open,
  onOpenChange,
  workspace,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspace?: Workspace | null
  onCreated?: (workspaceId: string) => void
}) {
  const createWorkspace = useWorkNestStore((state) => state.createWorkspace)
  const updateWorkspace = useWorkNestStore((state) => state.updateWorkspace)
  const editing = Boolean(workspace)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(WORKSPACE_COLORS[0])
  const [icon, setIcon] = useState<WorkspaceIcon>('briefcase')
  const [templateId, setTemplateId] = useState('none')
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(workspace?.name ?? '')
    setDescription(workspace?.description ?? '')
    setColor(workspace?.color ?? WORKSPACE_COLORS[0])
    setIcon(workspace?.icon ?? 'briefcase')
    setTemplateId('none')
    setNameError(null)
  }, [open, workspace])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setNameError('Use at least 2 characters for the workspace name.')
      return
    }
    if (editing && workspace) {
      updateWorkspace(workspace.id, { name: trimmed, description, color, icon })
      toast.success('Workspace updated')
      onOpenChange(false)
      return
    }
    let workspaceId: string | null
    if (templateId !== 'none') {
      workspaceId = useWorkNestStore.getState().createWorkspaceFromTemplate(templateId, trimmed)
      if (workspaceId) {
        useWorkNestStore.getState().updateWorkspace(workspaceId, { description, color, icon })
      }
    } else {
      workspaceId = createWorkspace({ name: trimmed, description, color, icon })
    }
    if (!workspaceId) {
      setNameError('The workspace could not be created. Please try again.')
      return
    }
    toast.success(`${trimmed} is ready`)
    onOpenChange(false)
    if (!onCreated) useWorkNestStore.getState().setActiveWorkspace(workspaceId)
    onCreated?.(workspaceId)
  }

  const templateOptions = [
    { value: 'none', label: 'Blank workspace' },
    ...WORKSPACE_TEMPLATES.map((template) => ({ value: template.id, label: template.name })),
  ]

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit workspace' : 'Create a workspace'}
      description={
        editing
          ? 'Update how this workspace appears to its members. Existing projects and notes stay untouched.'
          : 'A workspace keeps its own projects, tasks, documents, boards, mind maps and activity.'
      }
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="workspace-form">
            {editing ? 'Save workspace' : 'Create workspace'}
          </Button>
        </>
      }
    >
      <form id="workspace-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {!editing ? (
          <div>
            <label className="wn-label" htmlFor="workspace-template">
              Start from
            </label>
            <SimpleSelect
              value={templateId}
              onValueChange={(value) => {
                setTemplateId(value)
                const template = WORKSPACE_TEMPLATES.find((item) => item.id === value)
                if (template) {
                  if (!name.trim()) setName('')
                  setDescription(template.description)
                  setColor(template.color)
                  setIcon(template.icon)
                }
              }}
              options={templateOptions}
              ariaLabel="Workspace template"
            />
            <p className="mt-1.5 text-[0.7rem] leading-relaxed text-faint">
              Templates add a real project with tasks, a document, a whiteboard, a mind map and calendar events. You can edit or delete anything afterwards.
            </p>
          </div>
        ) : null}

        <Field label="Name" htmlFor="workspace-name" error={nameError} required>
          <Input
            id="workspace-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (nameError) setNameError(null)
            }}
            placeholder="e.g. Design Studio"
            aria-invalid={Boolean(nameError)}
            aria-describedby={describedBy('workspace-name', nameError)}
            maxLength={80}
            autoFocus
          />
        </Field>

        <Field label="Description" htmlFor="workspace-description" hint="A short sentence describing what lives here.">
          <Textarea
            id="workspace-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What kind of work belongs in this workspace?"
            className="min-h-[76px]"
            maxLength={400}
          />
        </Field>

        <fieldset>
          <legend className="wn-label">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                className={cn(
                  'size-8 rounded-full border-2 border-raised shadow-sm transition-transform hover:scale-105',
                  color === swatch && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]',
                )}
                style={{ backgroundColor: swatch }}
                aria-label={`Use colour ${swatch}`}
                aria-pressed={color === swatch}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="wn-label">Icon</legend>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_ICON_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setIcon(option.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  icon === option.id ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-raised text-faint hover:border-line-strong hover:text-ink',
                )}
                aria-pressed={icon === option.id}
              >
                <WorkspaceGlyph icon={option.id} color={color} size="sm" className="size-6 rounded-[7px] shadow-none [&_svg]:size-3" />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
