import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Network, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { MINDMAP_TEMPLATES } from '@/data/mindmapTemplates'
import { useActiveWorkspace, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

export function MindMapCreateModal({
  open,
  onOpenChange,
  defaultProjectId = null,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultProjectId?: string | null
  onCreated?: (mapId: string) => void
}) {
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const createMindMap = useWorkNestStore((state) => state.createMindMap)

  const [title, setTitle] = useState('')
  const [templateId, setTemplateId] = useState('blank')
  const [projectId, setProjectId] = useState('none')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setTemplateId('blank')
    setProjectId(defaultProjectId ?? 'none')
    setError(null)
  }, [open, defaultProjectId])

  const projectOptions = useMemo(
    () => [
      { value: 'none', label: 'No project (workspace diagram)' },
      ...projects.map((project) => ({ value: project.id, label: project.name })),
    ],
    [projects],
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!activeWorkspace) return
    const template = MINDMAP_TEMPLATES.find((item) => item.id === templateId)
    const id = createMindMap({
      title: title.trim() || template?.name || 'Untitled mind map',
      projectId: projectId === 'none' ? null : projectId,
      templateId: templateId === 'blank' ? undefined : templateId,
    })
    if (!id) {
      setError('The mind map could not be created. Please try again.')
      return
    }
    toast.success('Mind map ready', { description: template ? `Started from ${template.name}` : 'Blank starter with three branches' })
    onOpenChange(false)
    onCreated?.(id)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New mind map"
      description="Turn a complex idea into a tree you can explore, collapse and reorganise."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-mindmap-form">
            <Plus className="size-4" aria-hidden="true" />
            Create mind map
          </Button>
        </>
      }
    >
      <form id="create-mindmap-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="new-map-title" error={error} hint="Optional when using a template.">
            <Input
              id="new-map-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) setError(null)
              }}
              placeholder="e.g. Launch plan"
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy('new-map-title', error, 'hint')}
              maxLength={160}
              autoFocus
            />
          </Field>
          <div>
            <label className="wn-label" htmlFor="new-map-project">
              Project
            </label>
            <SimpleSelect value={projectId} onValueChange={setProjectId} options={projectOptions} ariaLabel="Project for the mind map" />
          </div>
        </div>

        <fieldset>
          <legend className="wn-label">Starting structure</legend>
          <div className="grid max-h-[340px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTemplateId('blank')}
              aria-pressed={templateId === 'blank'}
              className={cn(
                'flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors',
                templateId === 'blank' ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
              )}
            >
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-muted text-faint">
                <Network className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xs font-bold text-ink">Blank starter</span>
                <span className="mt-0.5 block text-[0.7rem] leading-relaxed text-faint">Central idea plus three branches to rename.</span>
              </span>
            </button>
            {MINDMAP_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  setTemplateId(template.id)
                  if (!title.trim()) setTitle(template.name)
                }}
                aria-pressed={templateId === template.id}
                className={cn(
                  'flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors',
                  templateId === template.id ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                <span
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-white"
                  style={{ backgroundColor: template.accent }}
                  aria-hidden="true"
                >
                  <Network className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink">
                    {template.name}
                    <span className="font-medium text-faint">· {template.category}</span>
                  </span>
                  <span className="mt-0.5 block text-[0.7rem] leading-relaxed text-faint">{template.description}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
