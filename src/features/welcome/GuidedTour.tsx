import { useState } from 'react'
import { ArrowLeft, ArrowRight, Command, FolderKanban, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'

const STEPS = [
  {
    icon: Sparkles,
    title: 'Welcome to WorkNest',
    body: 'Everything here reads from one shared workspace: tasks on the board update the dashboard, calendar, My Day and project progress automatically.',
    hint: 'Start on the Dashboard to see what needs attention today.',
  },
  {
    icon: FolderKanban,
    title: 'One workspace, many projects',
    body: 'Use the switcher at the top of the sidebar to move between Development Team, University Project and Personal Workspace. Each has its own projects, docs, boards and activity.',
    hint: 'Open a project to explore Overview, Board, List, Calendar, Documents, Whiteboards and Mind maps.',
  },
  {
    icon: Plus,
    title: 'Capture quickly, stay in flow',
    body: 'Use Capture for tasks, ideas, notes and reminders. Type natural language like “Finish React assignment tomorrow high priority” and WorkNest parses the date and priority locally — no AI service involved.',
    hint: 'Press Ctrl/⌘ + K anywhere to search or jump to any project, task, document or board.',
  },
  {
    icon: Command,
    title: 'Local-first, honest collaboration',
    body: 'Changes save in this browser with IndexedDB. Open a second tab of WorkNest to see real sync, presence and whiteboard cursors through BroadcastChannel. Demo participants are always labeled as simulated previews.',
    hint: 'You are ready. Your sample workspace is populated with realistic work to explore.',
  },
]

export function GuidedTour() {
  const [step, setStep] = useState(0)
  const markGuidedTourDone = useWorkNestStore((state) => state.markGuidedTourDone)
  const active = STEPS[step]
  const Icon = active.icon
  const isLast = step === STEPS.length - 1

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) markGuidedTourDone()
      }}
      title={active.title}
      description={`Quick tour · Step ${step + 1} of ${STEPS.length}`}
      size="md"
      footer={
        <>
          <Button variant="ghost" className="mr-auto" onClick={markGuidedTourDone}>
            Skip tour
          </Button>
          <Button variant="secondary" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>
          <Button
            onClick={() => {
              if (isLast) markGuidedTourDone()
              else setStep((value) => Math.min(STEPS.length - 1, value + 1))
            }}
          >
            {isLast ? 'Start exploring' : 'Next'}
            {!isLast ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
          </Button>
        </>
      }
    >
      <div className="rounded-[16px] border border-line bg-canvas p-5 sm:p-6">
        <span className="inline-flex size-12 items-center justify-center rounded-[14px] bg-accent-soft text-accent-ink">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-4 text-[0.92rem] leading-relaxed text-ink-soft">{active.body}</p>
        <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-line bg-raised px-3.5 py-3 text-xs leading-relaxed text-faint">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          {active.hint}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-1.5" aria-label={`Tour progress: step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((item, index) => (
          <button
            key={item.title}
            type="button"
            onClick={() => setStep(index)}
            className={cn(
              'h-1.5 rounded-full transition-all',
              index === step ? 'w-6 bg-accent' : 'w-1.5 bg-line-strong hover:bg-faint',
            )}
            aria-label={`Go to tour step ${index + 1}: ${item.title}`}
            aria-current={index === step ? 'step' : undefined}
          />
        ))}
      </div>
    </Modal>
  )
}
