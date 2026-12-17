import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { FilePlus2, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { DOCUMENT_TEMPLATES } from '@/data/documentTemplates'
import { useActiveWorkspace, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

export function DocumentCreateModal({
  open,
  onOpenChange,
  defaultProjectId = null,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultProjectId?: string | null
  onCreated?: (documentId: string) => void
}) {
  const activeWorkspace = useActiveWorkspace()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const createDocument = useWorkNestStore((state) => state.createDocument)

  const [title, setTitle] = useState('')
  const [folder, setFolder] = useState('General')
  const [projectId, setProjectId] = useState<string>('none')
  const [templateId, setTemplateId] = useState<string>('blank')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setFolder('General')
    setProjectId(defaultProjectId ?? 'none')
    setTemplateId('blank')
    setError(null)
  }, [open, defaultProjectId])

  const projectOptions = useMemo(
    () => [
      { value: 'none', label: 'No project (workspace document)' },
      ...projects.map((project) => ({ value: project.id, label: project.name })),
    ],
    [projects],
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!activeWorkspace) return
    const selectedTemplate = DOCUMENT_TEMPLATES.find((item) => item.id === templateId)
    const finalTitle = title.trim() || selectedTemplate?.name || 'Untitled document'
    if (title.trim().length > 160) {
      setError('Keep the title under 160 characters.')
      return
    }
    const id = createDocument({
      title: finalTitle,
      folder: folder.trim() || selectedTemplate?.category || 'General',
      projectId: projectId === 'none' ? null : projectId,
      templateId: templateId === 'blank' ? undefined : templateId,
    })
    if (!id) {
      setError('The document could not be created. Please try again.')
      return
    }
    toast.success('Document ready', { description: selectedTemplate ? `Started from ${selectedTemplate.name}` : finalTitle })
    onOpenChange(false)
    onCreated?.(id)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New document"
      description="Start blank or choose a structured template. You can change the title, folder and project at any time."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-document-form">
            <FilePlus2 className="size-4" aria-hidden="true" />
            Create document
          </Button>
        </>
      }
    >
      <form id="create-document-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="new-doc-title" error={error} hint="Optional when using a template.">
            <Input
              id="new-doc-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) setError(null)
              }}
              placeholder="e.g. Sprint planning notes"
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy('new-doc-title', error, 'hint')}
              maxLength={160}
              autoFocus
            />
          </Field>
          <Field label="Folder" htmlFor="new-doc-folder">
            <Input
              id="new-doc-folder"
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              placeholder="General"
              maxLength={80}
            />
          </Field>
        </div>
        <div>
          <label className="wn-label" htmlFor="new-doc-project">
            Project
          </label>
          <SimpleSelect
            value={projectId}
            onValueChange={setProjectId}
            options={projectOptions}
            ariaLabel="Project for the document"
          />
        </div>

        <fieldset>
          <legend className="wn-label">Template</legend>
          <div className="grid max-h-[330px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTemplateId('blank')}
              aria-pressed={templateId === 'blank'}
              className={cn(
                'flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors',
                templateId === 'blank' ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
              )}
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-muted text-faint">
                <FileText className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xs font-bold text-ink">Blank document</span>
                <span className="mt-0.5 block text-[0.7rem] leading-relaxed text-faint">A clean page with just a title.</span>
              </span>
            </button>
            {DOCUMENT_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  setTemplateId(template.id)
                  if (!title.trim()) setTitle(template.name)
                  if (folder === 'General') setFolder(template.category)
                }}
                aria-pressed={templateId === template.id}
                className={cn(
                  'flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors',
                  templateId === template.id ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                <span
                  className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white"
                  style={{ backgroundColor: template.accent }}
                  aria-hidden="true"
                >
                  <FileText className="size-4" />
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
