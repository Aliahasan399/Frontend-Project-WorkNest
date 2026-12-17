import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, CheckSquare, FileText, LayoutTemplate, Network, Plus, Presentation, Search, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import type { WorkspaceTemplate } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { PageHeader } from '@/components/layout/PageHeader'
import { WorkspaceGlyph } from '@/components/shared/WorkspaceGlyph'
import { WORKSPACE_TEMPLATES, getWorkspaceTemplate } from '@/data/workspaceTemplates'
import { useActiveWorkspace } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

const CATEGORIES = [
  'All',
  'Project management',
  'Education',
  'Software development',
  'Brainstorming',
  'Personal productivity',
  'Team collaboration',
] as const

export default function TemplatesPage() {
  const navigate = useNavigate()
  const activeWorkspace = useActiveWorkspace()
  const createProjectFromTemplate = useWorkNestStore((state) => state.createProjectFromTemplate)
  const createWorkspaceFromTemplate = useWorkNestStore((state) => state.createWorkspaceFromTemplate)

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All')
  const [query, setQuery] = useState('')
  const [previewId, setPreviewId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return WORKSPACE_TEMPLATES.filter((template) => {
      if (category !== 'All' && template.category !== category) return false
      if (!term) return true
      return `${template.name} ${template.tagline} ${template.description} ${template.tags.join(' ')}`.toLowerCase().includes(term)
    })
  }, [category, query])

  const preview = previewId ? getWorkspaceTemplate(previewId) ?? null : null

  const applyTemplateAsProject = (template: WorkspaceTemplate) => {
    const projectId = createProjectFromTemplate(template.id)
    if (!projectId) {
      toast.error('Could not create a project from this template in the current workspace.')
      return
    }
    setPreviewId(null)
    toast.success(`${template.project.name} created`, { description: 'Tasks, notes, board, mind map and events are ready.' })
    navigate(`/app/projects/${projectId}/overview`)
  }

  const createWorkspace = (template: WorkspaceTemplate) => {
    const workspaceId = createWorkspaceFromTemplate(template.id)
    if (!workspaceId) {
      toast.error('Could not create the workspace from this template.')
      return
    }
    setPreviewId(null)
    toast.success(`${template.name} workspace created`)
    navigate(`/app/workspaces/${workspaceId}`)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Templates"
        description="Skip the blank page. Every template creates real, editable projects, tasks, notes, boards and events â€” nothing is a static mockup."
        meta={
          <>
            <Badge tone="accent">{WORKSPACE_TEMPLATES.length} workspace templates</Badge>
            <span>Preview before you create</span>
          </>
        }
      />

      <div className="surface-card space-y-3 p-3.5">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={cn(
                'inline-flex h-8 shrink-0 items-center rounded-[9px] px-3 text-xs font-semibold transition-colors',
                category === item ? 'bg-accent-soft text-accent-ink' : 'text-faint hover:bg-muted hover:text-ink',
              )}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="relative max-w-[380px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search templates, tags or use casesâ€¦" aria-label="Search templates" className="pl-9" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<LayoutTemplate />}
          title="No templates match these filters"
          description="Try another category or clear the search. New projects and workspaces can always start blank too."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setCategory('All')
                setQuery('')
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((template) => (
            <article key={template.id} className="surface-card flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <WorkspaceGlyph icon={template.icon} color={template.color} size="lg" />
                <div className="flex flex-wrap justify-end gap-1.5">
                  {template.featured ? (
                    <Badge tone="warning">
                      <Sparkles className="size-3" aria-hidden="true" />
                      Featured
                    </Badge>
                  ) : null}
                  <Badge tone="outline">{template.category}</Badge>
                </div>
              </div>
              <h2 className="mt-3.5 text-[1.02rem] font-extrabold tracking-[-0.025em] text-ink">{template.name}</h2>
              <p className="mt-1 text-xs font-semibold text-accent-ink">{template.tagline}</p>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-faint">{template.description}</p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {template.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-[0.65rem] font-semibold text-faint">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-[11px] bg-surface px-2 py-2.5 text-center">
                {[
                  ['Tasks', template.project.tasks.length],
                  ['Docs', template.project.document ? 1 : 0],
                  ['Boards', template.project.whiteboardTemplateId ? 1 : 0],
                  ['Maps', template.project.mindMapTemplateId ? 1 : 0],
                ].map(([label, count]) => (
                  <div key={String(label)}>
                    <p className="text-sm font-extrabold text-ink tabular">{count}</p>
                    <p className="text-[0.6rem] font-semibold uppercase tracking-[0.06em] text-faint">{label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-line pt-4">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => setPreviewId(template.id)}>
                  Preview
                </Button>
                <Button size="sm" className="flex-1" onClick={() => applyTemplateAsProject(template)}>
                  Use as project
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) setPreviewId(null)
        }}
        title={preview?.name ?? 'Template preview'}
        description={preview?.tagline}
        size="lg"
        footer={
          preview ? (
            <>
              <Button variant="ghost" className="mr-auto" onClick={() => setPreviewId(null)}>
                Close
              </Button>
              <Button variant="secondary" onClick={() => createWorkspace(preview)}>
                <LayoutTemplate className="size-4" aria-hidden="true" />
                Create workspace from template
              </Button>
              <Button onClick={() => applyTemplateAsProject(preview)}>
                <Plus className="size-4" aria-hidden="true" />
                Use in {activeWorkspace?.name ?? 'workspace'}
              </Button>
            </>
          ) : null
        }
      >
        {preview ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-[14px] border border-line bg-surface p-4">
              <WorkspaceGlyph icon={preview.icon} color={preview.color} size="lg" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-ink">{preview.project.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-faint">{preview.project.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="outline">Due {preview.project.dueInDays} days after creation</Badge>
                  <Badge tone="outline">{preview.project.priority} priority</Badge>
                </div>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-[0.82rem] font-bold text-ink">
                <CheckSquare className="size-4 text-accent" aria-hidden="true" />
                Tasks included ({preview.project.tasks.length})
              </h3>
              <ul className="mt-2.5 divide-y divide-line overflow-hidden rounded-[12px] border border-line bg-raised">
                {preview.project.tasks.map((task) => (
                  <li key={task.title} className="flex items-start gap-2.5 px-3.5 py-2.5">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', task.status === 'done' ? 'bg-success' : task.status === 'in-progress' ? 'bg-accent' : task.status === 'review' ? 'bg-warning' : task.status === 'todo' ? 'bg-info' : 'bg-faint')} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">{task.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-[0.68rem] text-faint">{task.description}</p>
                    </div>
                    <Badge tone="outline" className="capitalize">{task.priority}</Badge>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[12px] border border-line bg-surface p-3.5">
                <FileText className="size-4 text-accent-ink" aria-hidden="true" />
                <p className="mt-2 text-xs font-bold text-ink">{preview.project.document ? preview.project.document.title : 'No document'}</p>
                <p className="mt-0.5 text-[0.68rem] text-faint">{preview.project.document ? 'Editable rich-text document with template structure' : 'Add your own docs later'}</p>
              </div>
              <div className="rounded-[12px] border border-line bg-surface p-3.5">
                <Presentation className="size-4 text-accent-ink" aria-hidden="true" />
                <p className="mt-2 text-xs font-bold text-ink">{preview.project.whiteboardTemplateId ? 'Whiteboard canvas' : 'No whiteboard'}</p>
                <p className="mt-0.5 text-[0.68rem] text-faint">{preview.project.whiteboardTemplateId ? 'Pre-built stickies, shapes and connectors' : 'Start one from the project'}</p>
              </div>
              <div className="rounded-[12px] border border-line bg-surface p-3.5">
                <Network className="size-4 text-accent-ink" aria-hidden="true" />
                <p className="mt-2 text-xs font-bold text-ink">{preview.project.mindMapTemplateId ? 'Mind map' : 'No mind map'}</p>
                <p className="mt-0.5 text-[0.68rem] text-faint">{preview.project.mindMapTemplateId ? 'Structured branches ready to edit' : 'Create one in the project'}</p>
              </div>
            </div>

            {preview.project.events?.length ? (
              <div>
                <h3 className="flex items-center gap-2 text-[0.82rem] font-bold text-ink">
                  <BookOpen className="size-4 text-accent" aria-hidden="true" />
                  Calendar events included
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {preview.project.events.map((event) => (
                    <li key={event.title} className="rounded-[10px] border border-line bg-raised px-3 py-2 text-xs">
                      <span className="font-bold text-ink">{event.title}</span>
                      <span className="mt-0.5 block text-[0.66rem] text-faint">
                        {event.inDays === 0 ? 'On day one' : `In ${event.inDays} days`} Â· {event.durationMinutes} min Â· {event.type}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="rounded-[11px] bg-surface px-3.5 py-3 text-xs leading-relaxed text-faint">
              <strong className="font-semibold text-ink-soft">Use as project</strong> adds this project to {activeWorkspace?.name}.{' '}
              <strong className="font-semibold text-ink-soft">Create workspace</strong> gives it a private workspace with its own projects, notes, boards and activity, and switches you there.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

