import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarClock, CheckCircle2, FileText, Lightbulb, ListTodo, Sparkles, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import type { QuickCaptureType } from '@/types/domain'
import { Button } from '@/components/ui/button'
import { Checkbox, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Field, Input, Textarea, describedBy } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useActiveWorkspace, useCurrentUser, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { describeParsedTask, parseQuickTask } from '@/lib/domain/naturalLanguage'
import { formatShortDate, fromDateInputValue } from '@/lib/utils'

const EXAMPLE = 'Finish React assignment tomorrow high priority'

const TYPE_COPY: Record<QuickCaptureType, { label: string; placeholder: string; titlePlaceholder: string; bodyPlaceholder: string }> = {
  task: {
    label: 'Task',
    placeholder: 'e.g. Finish React assignment tomorrow high priority',
    titlePlaceholder: 'What needs doing?',
    bodyPlaceholder: 'Add context, links or a definition of done…',
  },
  idea: {
    label: 'Idea',
    titlePlaceholder: 'Name the idea',
    placeholder: 'Name the idea',
    bodyPlaceholder: 'What sparked it? What could it become?',
  },
  note: {
    label: 'Note',
    titlePlaceholder: 'What is this about?',
    placeholder: 'What is this about?',
    bodyPlaceholder: 'Write the thought before it slips away…',
  },
  reminder: {
    label: 'Reminder',
    titlePlaceholder: 'Remind me to…',
    placeholder: 'Remind me to…',
    bodyPlaceholder: 'A little extra context for future-you…',
  },
}

export function QuickCaptureModal() {
  const open = useUiStore((state) => state.quickCaptureOpen)
  const initialType = useUiStore((state) => state.quickCaptureType)
  const closeQuickCapture = useUiStore((state) => state.closeQuickCapture)
  const setOpen = useUiStore((state) => state.setQuickCaptureOpen)
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const createTask = useWorkNestStore((state) => state.createTask)
  const createProject = useWorkNestStore((state) => state.createProject)
  const createCapture = useWorkNestStore((state) => state.createCapture)

  const [type, setType] = useState<QuickCaptureType>('task')
  const [taskText, setTaskText] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [projectId, setProjectId] = useState<string>('')
  const [addToMyDay, setAddToMyDay] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setType(initialType)
    setTaskText('')
    setTitle('')
    setBody('')
    setDueDate('')
    setProjectId(projects[0]?.id ?? '')
    setAddToMyDay(true)
    setError(null)
  }, [open, initialType]) // eslint-disable-line react-hooks/exhaustive-deps

  const debouncedTaskText = useDebouncedValue(taskText, 100)
  const parsed = useMemo(() => parseQuickTask(debouncedTaskText), [debouncedTaskText])
  const copy = TYPE_COPY[type]

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!currentUser || !activeWorkspace) {
      setError('Your demo session is not ready yet. Reload and try again.')
      return
    }

    if (type === 'task') {
      if (!taskText.trim()) {
        setError('Describe the task first. A few words is enough.')
        return
      }
      const result = parseQuickTask(taskText)
      let targetProjectId = projectId
      if (!targetProjectId || !projects.some((project) => project.id === targetProjectId)) {
        targetProjectId =
          createProject({
            name: 'Inbox',
            description: 'Captured work waiting to be organised.',
            color: '#5a6675',
            priority: 'medium',
            status: 'planning',
          }) ?? ''
      }
      if (!targetProjectId) {
        setError('Could not find or create a project for this task.')
        return
      }
      const taskId = createTask({
        projectId: targetProjectId,
        title: result.title,
        priority: result.priority,
        dueDate: result.dueDate,
        assigneeIds: [currentUser.id],
        isInMyDay: addToMyDay,
        labels: ['captured'],
      })
      if (!taskId) {
        setError('The task could not be saved. Please try again.')
        return
      }
      const dueLabel = result.dueDate ? ` · due ${formatShortDate(result.dueDate)}` : ''
      toast.success('Task captured', { description: `${result.title} · ${result.priority} priority${dueLabel}` })
      closeQuickCapture()
      return
    }

    if (!title.trim()) {
      setError(type === 'idea' ? 'Give the idea a short name first.' : 'Add a short title first.')
      return
    }
    const captureId = createCapture({
      type,
      title,
      body,
      dueDate: type === 'reminder' && dueDate ? fromDateInputValue(dueDate, 9) : null,
    })
    if (!captureId) {
      setError('Could not save this capture. Please try again.')
      return
    }
    toast.success(`${copy.label} saved to your inbox`, {
      description: 'Find it on My Day to turn it into a task, archive it or delete it.',
    })
    closeQuickCapture()
  }

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Quick capture"
      description="Catch it now, organise it later. Everything is stored in this browser."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={closeQuickCapture}>
            Cancel
          </Button>
          <Button type="submit" form="quick-capture-form">
            {type === 'task' ? 'Create task' : `Save ${copy.label.toLowerCase()}`}
          </Button>
        </>
      }
    >
      <form id="quick-capture-form" onSubmit={handleSubmit} noValidate>
        <Tabs value={type} onValueChange={(value) => { setType(value as QuickCaptureType); setError(null) }}>
          <TabsList className="mb-4 w-full justify-between">
            <TabsTrigger value="task" className="flex-1">
              <ListTodo aria-hidden="true" />
              Task
            </TabsTrigger>
            <TabsTrigger value="idea" className="flex-1">
              <Lightbulb aria-hidden="true" />
              Idea
            </TabsTrigger>
            <TabsTrigger value="note" className="flex-1">
              <FileText aria-hidden="true" />
              Note
            </TabsTrigger>
            <TabsTrigger value="reminder" className="flex-1">
              <CalendarClock aria-hidden="true" />
              Reminder
            </TabsTrigger>
          </TabsList>

          <TabsContent value="task" className="space-y-4">
            <Field
              label="What needs doing?"
              htmlFor="capture-task-text"
              error={error}
              hint="Try: “Submit literature review Friday high priority” or “Review PR in 2 days”."
            >
              <Textarea
                id="capture-task-text"
                value={taskText}
                onChange={(event) => {
                  setTaskText(event.target.value)
                  if (error) setError(null)
                }}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    event.currentTarget.form?.requestSubmit()
                  }
                }}
                placeholder={copy.placeholder}
                className="min-h-[92px] text-[0.95rem]"
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy('capture-task-text', error, 'hint')}
                autoFocus
                maxLength={500}
              />
            </Field>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.7rem] font-semibold text-faint">Try an example</span>
              <button
                type="button"
                onClick={() => setTaskText(EXAMPLE)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[0.7rem] font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent-ink"
              >
                <Wand2 className="size-3" aria-hidden="true" />
                {EXAMPLE}
              </button>
            </div>

            {debouncedTaskText.trim() ? (
              <div className="rounded-[13px] border border-[color-mix(in_srgb,var(--wn-accent)_24%,var(--wn-line))] bg-accent-soft/70 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-accent-ink">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Parsed locally — rule-based, not AI
                </div>
                <dl className="mt-2.5 grid gap-2 text-xs sm:grid-cols-[0.8fr_1.2fr]">
                  <div>
                    <dt className="font-semibold text-faint">Task title</dt>
                    <dd className="mt-0.5 font-bold text-ink">{parsed.title}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-faint">Priority</dt>
                    <dd className="mt-0.5 font-bold capitalize text-ink">{parsed.priority}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-semibold text-faint">Due date</dt>
                    <dd className="mt-0.5 font-bold text-ink">
                      {parsed.dueDate ? formatShortDate(parsed.dueDate) + ' at 5:00 PM' : 'No date recognised — you can set one later'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2.5 border-t border-[color-mix(in_srgb,var(--wn-accent)_18%,transparent)] pt-2 text-[0.68rem] leading-relaxed text-accent-ink/85">
                  {describeParsedTask(parsed)}. Words not recognised as a date or priority stay in the title.
                </p>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="wn-label" htmlFor="capture-project">
                  Project
                </label>
                <Select value={projectId || 'none'} onValueChange={(value) => setProjectId(value === 'none' ? '' : value)}>
                  <SelectTrigger id="capture-project" aria-label="Project">
                    <SelectValue placeholder="Choose a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">Create an Inbox project automatically</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink-soft">
                  <Checkbox
                    checked={addToMyDay}
                    onCheckedChange={setAddToMyDay}
                    ariaLabel="Add this task to My Day"
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-bold text-ink">Add to My Day</span>
                    Assigned to you for today’s list.
                  </span>
                </label>
              </div>
            </div>
          </TabsContent>

          {(['idea', 'note', 'reminder'] as const).map((captureType) => (
            <TabsContent key={captureType} value={captureType} className="space-y-4">
              <Field label={`${TYPE_COPY[captureType].label} title`} htmlFor={`capture-${captureType}-title`} error={error} required>
                <Input
                  id={`capture-${captureType}-title`}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value)
                    if (error) setError(null)
                  }}
                  placeholder={TYPE_COPY[captureType].titlePlaceholder}
                  aria-invalid={Boolean(error)}
                  aria-describedby={describedBy(`capture-${captureType}-title`, error)}
                  maxLength={200}
                  autoFocus
                />
              </Field>
              <Field label="Details" htmlFor={`capture-${captureType}-body`}>
                <Textarea
                  id={`capture-${captureType}-body`}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder={TYPE_COPY[captureType].bodyPlaceholder}
                  className="min-h-[112px]"
                  maxLength={4000}
                />
              </Field>
              {captureType === 'reminder' ? (
                <Field label="Remind me on" htmlFor="capture-reminder-date" hint="Shown in your captured inbox and daily planner.">
                  <Input
                    id="capture-reminder-date"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </Field>
              ) : (
                <p className="flex items-start gap-2 rounded-[11px] border border-line bg-surface px-3.5 py-3 text-xs leading-relaxed text-faint">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                  {captureType === 'idea'
                    ? 'Ideas land in your inbox on My Day, where you can turn one into a real task or archive it.'
                    : 'Notes land in your inbox on My Day until you archive, delete or turn them into tasks.'}
                </p>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </form>
    </Modal>
  )
}
