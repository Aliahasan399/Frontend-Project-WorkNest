import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  Check,
  CloudOff,
  FolderKanban,
  LayoutGrid,
  LockKeyhole,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Input, describedBy } from '@/components/ui/input'
import { Logo, LogoMark } from '@/components/ui/logo'
import { Spinner } from '@/components/ui/feedback'
import { useWorkNestStore } from '@/store/worknestStore'
import { cn } from '@/lib/utils'
import type { User } from '@/types/domain'

type StartMode = 'existing' | 'create' | 'join'

const DEMO_PROFILE_IDS = ['u-alex', 'u-sarah', 'u-daniel', 'u-guest']

function WelcomeArtboard() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]" aria-hidden="true">
      <div className="relative rounded-[24px] border border-[color:rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.06)] p-2.5 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.6)] backdrop-blur-[2px]">
        <div className="grid h-[318px] grid-cols-[104px_1fr] overflow-hidden rounded-[17px] bg-canvas text-ink">
          <div className="flex flex-col gap-1 bg-sidebar p-3">
            <LogoMark className="mb-4 size-7 rounded-[9px]" />
            {['Dashboard', 'My Day', 'Projects', 'Docs', 'Boards'].map((item, index) => (
              <div
                key={item}
                className={cn(
                  'flex items-center gap-1.5 rounded-[7px] px-1.5 py-1.5 text-[0.56rem] font-semibold',
                  index === 2 ? 'bg-sidebar-raised text-sidebar-ink' : 'text-sidebar-muted',
                )}
              >
                <span className={cn('size-1.5 rounded-full', index === 2 ? 'bg-[#8ee0c8]' : 'bg-sidebar-muted/50')} />
                {item}
              </div>
            ))}
            <div className="mt-auto flex items-center gap-1.5 rounded-[8px] bg-sidebar-raised p-1.5">
              <span className="size-4 rounded-full bg-[#3558c7]" />
              <span className="h-1.5 w-10 rounded-full bg-sidebar-muted/40" />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2.5 p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="h-1.5 w-16 rounded-full bg-line" />
                <div className="mt-1.5 h-2.5 w-28 rounded-full bg-ink/80" />
              </div>
              <div className="flex -space-x-1.5">
                {['#3558c7', '#b64b6b', '#1b7a67'].map((color) => (
                  <span key={color} className="size-5 rounded-full border-2 border-canvas" style={{ backgroundColor: color }} />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['12', 'Active tasks', 'bg-accent-soft text-accent-ink'],
                ['68%', 'On track', 'bg-info-soft text-info'],
                ['5', 'Due this week', 'bg-warning-soft text-warning'],
              ].map(([value, label, tone]) => (
                <div key={label} className="rounded-[10px] border border-line bg-raised px-2.5 py-2">
                  <span className={cn('inline-flex rounded-full px-1.5 py-0.5 text-[0.5rem] font-bold', tone)}>{label}</span>
                  <div className="mt-1.5 text-[1rem] font-extrabold tracking-[-0.04em]">{value}</div>
                </div>
              ))}
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_0.85fr] gap-2.5">
              <div className="rounded-[12px] border border-line bg-raised p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.58rem] font-bold">Website Redesign</span>
                  <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[0.48rem] font-bold text-accent-ink">Active</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {[
                    ['To Do', 2, 'bg-info/20'],
                    ['In Progress', 2, 'bg-accent/20'],
                    ['Done', 3, 'bg-success/20'],
                  ].map(([column, count, tone]) => (
                    <div key={String(column)} className="rounded-[8px] bg-canvas p-1.5">
                      <div className="flex items-center justify-between text-[0.45rem] font-bold text-faint">
                        <span>{column}</span>
                        <span>{count}</span>
                      </div>
                      <div className={cn('mt-1.5 h-7 rounded-[5px] border border-line bg-raised p-1', tone)}>
                        <div className="h-1 w-3/4 rounded-full bg-ink/20" />
                        <div className="mt-1 h-1 w-1/2 rounded-full bg-ink/10" />
                      </div>
                      <div className="mt-1 h-7 rounded-[5px] border border-line bg-raised p-1">
                        <div className="h-1 w-2/3 rounded-full bg-ink/20" />
                        <div className="mt-1 h-1 w-2/5 rounded-full bg-ink/10" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full w-[58%] rounded-full bg-accent" />
                  </div>
                  <span className="text-[0.5rem] font-bold text-faint">58%</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex-1 rounded-[12px] border border-line bg-raised p-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="flex size-5 items-center justify-center rounded-[6px] bg-accent-soft text-accent-ink">
                      <Sparkles className="size-2.5" />
                    </span>
                    <span className="text-[0.55rem] font-bold">Whiteboard</span>
                  </div>
                  <div className="relative mt-2 h-[62px]">
                    <div className="absolute left-0 top-1 size-12 rotate-[-5deg] rounded-[5px] bg-[#f7e3a1] p-1.5 shadow-sm">
                      <div className="h-1 w-4/5 rounded-full bg-ink/25" />
                      <div className="mt-1 h-1 w-3/5 rounded-full bg-ink/15" />
                    </div>
                    <div className="absolute right-1 top-0 size-11 rotate-[4deg] rounded-[5px] bg-[#b9dcf5] p-1.5 shadow-sm">
                      <div className="h-1 w-3/4 rounded-full bg-ink/25" />
                      <div className="mt-1 h-1 w-1/2 rounded-full bg-ink/15" />
                    </div>
                    <div className="absolute bottom-0 left-5 size-11 rotate-[2deg] rounded-[5px] bg-[#b9e6cf] p-1.5 shadow-sm">
                      <div className="h-1 w-4/5 rounded-full bg-ink/25" />
                      <div className="mt-1 h-1 w-2/3 rounded-full bg-ink/15" />
                    </div>
                    <svg className="absolute inset-0 size-full" viewBox="0 0 150 62" fill="none">
                      <path d="M49 26c10-8 20-7 30-12" stroke="#1b7a67" strokeWidth="1.5" strokeDasharray="3 3" />
                      <path d="M103 23c-4 10-16 12-26 17" stroke="#1b7a67" strokeWidth="1.5" strokeDasharray="3 3" />
                    </svg>
                  </div>
                </div>
                <div className="rounded-[12px] border border-line bg-sidebar p-2.5 text-sidebar-ink">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.5rem] font-bold uppercase tracking-[0.1em] text-sidebar-muted">Focus</span>
                    <span className="size-1.5 rounded-full bg-[#8ee0c8]" />
                  </div>
                  <div className="mt-1 text-[1.05rem] font-extrabold tracking-[-0.03em] tabular">18:42</div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sidebar-raised">
                    <div className="h-full w-2/3 rounded-full bg-[#8ee0c8]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -right-3 -top-4 hidden rotate-[3deg] items-center gap-2 rounded-[12px] border border-[color:rgba(255,255,255,0.14)] bg-sidebar-raised/95 px-3 py-2 text-[0.7rem] font-semibold text-sidebar-ink shadow-xl sm:flex">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#8ee0c8] opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-[#8ee0c8]" />
        </span>
        2 tabs synced locally
      </div>
      <div className="absolute -bottom-5 -left-4 hidden w-[192px] rotate-[-3deg] rounded-[13px] border border-sidebar-line bg-sidebar-raised/95 p-3 text-sidebar-ink shadow-2xl sm:block">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-[7px] bg-[#f7e3a1] text-ink">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.68rem] font-bold">Homepage headline approved</p>
            <p className="text-[0.6rem] text-sidebar-muted">Emma moved it to Completed</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function WelcomePage() {
  const navigate = useNavigate()
  const hydrated = useWorkNestStore((state) => state.hydrated)
  const users = useWorkNestStore((state) => state.data.users)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const signIn = useWorkNestStore((state) => state.signIn)
  const createWorkspace = useWorkNestStore((state) => state.createWorkspace)
  const resetDemoData = useWorkNestStore((state) => state.resetDemoData)

  const [profileId, setProfileId] = useState('u-alex')
  const [mode, setMode] = useState<StartMode>('existing')
  const [workspaceName, setWorkspaceName] = useState('My Studio')
  const [guidedTour, setGuidedTour] = useState(true)
  const [nameError, setNameError] = useState<string | null>(null)
  const [isEntering, setIsEntering] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  const profiles = DEMO_PROFILE_IDS.map((id) => users.find((user) => user.id === id)).filter(
    (user): user is User => Boolean(user),
  )
  const selectedProfile = profiles.find((user) => user.id === profileId) ?? null
  const isGuest = Boolean(selectedProfile?.isGuest)
  const currentUser = users.find((user) => user.id === currentUserId) ?? null

  if (!hydrated) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-4">
          <Logo />
          <Spinner label="Opening your workspace" />
          <p className="text-sm text-faint">Opening your workspace…</p>
        </div>
      </main>
    )
  }

  const handleEnter = () => {
    if (!profileId) return
    setNameError(null)
    const effectiveMode: StartMode = isGuest && mode === 'create' ? 'join' : mode
    if (effectiveMode === 'create' && workspaceName.trim().length < 2) {
      setNameError('Give your sample workspace a name with at least 2 characters.')
      return
    }
    setIsEntering(true)
    const signedIn = signIn(profileId, {
      workspaceId: effectiveMode === 'create' ? 'ws-dev' : effectiveMode === 'join' ? 'ws-dev' : undefined,
      startWithTour: guidedTour,
    })
    if (!signedIn) {
      setIsEntering(false)
      toast.error('That demo profile is not available. Reset the sample data and try again.')
      return
    }
    if (effectiveMode === 'create') {
      const newWorkspaceId = createWorkspace({
        name: workspaceName.trim(),
        description: 'A fresh sample workspace seeded from the software development sprint template.',
        color: '#1b7a67',
        icon: 'rocket',
        templateId: 'tpl-dev-sprint',
      })
      if (!newWorkspaceId) {
        setIsEntering(false)
        toast.error('Could not create the sample workspace.')
        return
      }
      toast.success(`${workspaceName.trim()} is ready`)
    } else if (effectiveMode === 'join') {
      toast.success(
        profileId === 'u-guest'
          ? 'Joined the Development Team workspace as a guest'
          : 'Opened the Development Team workspace',
      )
    } else {
      toast.success(`Welcome, ${selectedProfile?.name.split(' ')[0] ?? 'there'}`)
    }
    navigate('/app')
  }

  const handleReset = async () => {
    await resetDemoData()
    setResetOpen(false)
    toast.success('Sample workspace restored')
  }

  return (
    <main className="min-h-dvh bg-canvas text-ink">
      <div className="grid min-h-dvh lg:grid-cols-[1.04fr_0.96fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar px-10 py-9 text-sidebar-ink lg:flex xl:px-14 xl:py-11">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.5) 1px, transparent 0)',
              backgroundSize: '26px 26px',
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-32 top-1/4 size-[420px] rounded-full bg-[#1b7a67] opacity-35 blur-[110px]"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-4">
            <Logo inverted />
            <span className="rounded-full border border-sidebar-line bg-sidebar-raised/70 px-3 py-1 text-[0.68rem] font-semibold text-sidebar-muted">
              Portfolio demo · local-first
            </span>
          </div>

          <div className="relative my-8 max-w-[580px]">
            <h1 className="font-display text-[2.9rem] font-semibold leading-[1.04] tracking-[-0.035em] text-sidebar-ink xl:text-[3.5rem]">
              One workspace.
              <br />
              Every idea.
              <br />
              <span className="italic text-[#8ee0c8]">Better teamwork.</span>
            </h1>
            <p className="mt-5 max-w-[48ch] text-pretty text-[0.95rem] leading-relaxed text-sidebar-muted">
              Plan projects, write docs, sketch ideas and protect your focus in one calm place — built to feel alive
              before you connect a single backend.
            </p>
            <div className="mt-9">
              <WelcomeArtboard />
            </div>
          </div>

          <div className="relative grid grid-cols-3 gap-4 border-t border-sidebar-line pt-6 text-[0.72rem] text-sidebar-muted">
            <div className="flex items-start gap-2.5">
              <CloudOff className="mt-0.5 size-4 shrink-0 text-[#8ee0c8]" aria-hidden="true" />
              <span>
                <strong className="block font-bold text-sidebar-ink">Offline-first</strong>
                Saves in IndexedDB
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 size-4 shrink-0 text-[#8ee0c8]" aria-hidden="true" />
              <span>
                <strong className="block font-bold text-sidebar-ink">Honest sync</strong>
                Real across browser tabs
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-[#8ee0c8]" aria-hidden="true" />
              <span>
                <strong className="block font-bold text-sidebar-ink">No cloud needed</strong>
                Demo mode, clearly labeled
              </span>
            </div>
          </div>
        </section>

        <section className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 sm:py-9 lg:px-12 xl:px-16">
          <div className="flex items-center justify-between gap-3">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div className="ml-auto flex items-center gap-2">
              {currentUser ? (
                <Button variant="secondary" size="sm" onClick={() => navigate('/app')}>
                  Continue as {currentUser.name.split(' ')[0]}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
              <Button variant="ghost" size="sm" onClick={() => setResetOpen(true)}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset demo data
              </Button>
            </div>
          </div>

          <div className="mx-auto my-auto w-full max-w-[600px] py-8 lg:py-10">
            <div className="flex items-center gap-2">
              <Badge tone="accent">Demo entry</Badge>
              <span className="text-xs font-medium text-faint">No password · No cloud account</span>
            </div>
            <h2 className="mt-4 text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em] sm:text-[2rem]">
              Pick a profile. Step into a workspace.
            </h2>
            <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-faint">
              WorkNest is a frontend-only portfolio project. These demo profiles help you experience every corner of the
              workspace without pretending to be secure authentication.
            </p>

            <div className="mt-7">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-[0.8rem] font-bold text-ink-soft">1. Who are you working as?</h3>
                <span className="text-[0.7rem] font-medium text-faint">Demo profiles</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Demo profile">
                {profiles.map((profile) => {
                  const active = profileId === profile.id
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setProfileId(profile.id)
                        if (profile.isGuest) setMode('join')
                      }}
                      className={cn(
                        'group flex items-center gap-3 rounded-[14px] border bg-raised p-3 text-left transition-[border-color,box-shadow,background-color] duration-150',
                        active
                          ? 'border-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--wn-accent)_14%,transparent)]'
                          : 'border-line hover:border-line-strong hover:bg-surface',
                      )}
                    >
                      <Avatar name={profile.name} color={profile.color} initials={profile.initials} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-ink">{profile.name}</span>
                          {profile.isGuest ? <Badge tone="neutral">Guest</Badge> : null}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-faint">{profile.jobTitle}</span>
                      </span>
                      <span
                        className={cn(
                          'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                          active ? 'border-accent bg-accent text-accent-contrast' : 'border-line-strong text-transparent',
                        )}
                        aria-hidden="true"
                      >
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="mb-2.5 text-[0.8rem] font-bold text-ink-soft">2. How do you want to begin?</h3>
              <div className="space-y-2" role="radiogroup" aria-label="Starting workspace">
                {(
                  [
                    {
                      id: 'existing',
                      icon: LayoutGrid,
                      title: isGuest ? 'Join Development Team as a guest' : 'Use the sample workspaces',
                      description: 'Development Team, University Project and Personal Workspace are already alive with work.',
                    },
                    {
                      id: 'create',
                      icon: Plus,
                      title: 'Create a sample workspace',
                      description: 'Start fresh with a sprint project, tasks, notes, a whiteboard and a mind map.',
                      disabled: isGuest,
                    },
                    {
                      id: 'join',
                      icon: FolderKanban,
                      title: 'Join a sample workspace',
                      description: 'Step straight into Development Team and pick up the projects already in motion.',
                    },
                  ] as Array<{
                    id: StartMode
                    icon: typeof Plus
                    title: string
                    description: string
                    disabled?: boolean
                  }>
                ).map((option) => {
                  const active = (isGuest && option.id === 'create' ? 'join' : mode) === option.id
                  const Icon = option.icon
                  return (
                    <div key={option.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={option.disabled}
                        onClick={() => setMode(option.id)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-[13px] border p-3 text-left transition-colors',
                          active ? 'border-accent bg-accent-soft/60' : 'border-line bg-raised hover:border-line-strong',
                          option.disabled && 'cursor-not-allowed opacity-50',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]',
                            active ? 'bg-accent text-accent-contrast' : 'bg-muted text-faint',
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.84rem] font-bold text-ink">{option.title}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-faint">
                            {option.disabled ? 'Guests can explore the existing sample workspace.' : option.description}
                          </span>
                        </span>
                      </button>
                      <AnimatePresence initial={false}>
                        {option.id === 'create' && active && !isGuest ? (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="px-3 pb-1 pt-2.5">
                              <Field label="Workspace name" htmlFor="sample-workspace-name" error={nameError}>
                                <Input
                                  id="sample-workspace-name"
                                  value={workspaceName}
                                  onChange={(event) => {
                                    setWorkspaceName(event.target.value)
                                    if (nameError) setNameError(null)
                                  }}
                                  maxLength={60}
                                  placeholder="My Studio"
                                  aria-invalid={Boolean(nameError)}
                                  aria-describedby={describedBy('sample-workspace-name', nameError)}
                                />
                              </Field>
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-line bg-surface px-3.5 py-3">
              <Checkbox
                id="guided-tour"
                checked={guidedTour}
                onCheckedChange={setGuidedTour}
                ariaLabel="Show the guided tour after entering"
              />
              <label htmlFor="guided-tour" className="cursor-pointer text-xs leading-relaxed text-ink-soft">
                <span className="font-bold text-ink">Show me around first</span>
                <span className="block text-faint">A short four-step tour of the workspace. You can skip it anytime.</span>
              </label>
            </div>

            <Button size="lg" className="mt-5 w-full" onClick={handleEnter} isLoading={isEntering}>
              {isEntering ? 'Preparing your workspace…' : `Enter as ${selectedProfile?.name ?? '…'}`}
              {!isEntering ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
            </Button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-faint">
              <LockKeyhole className="size-3.5" aria-hidden="true" />
              Demo data stays in this browser. Browser storage is not secure cloud storage.
            </p>
          </div>

          <p className="mt-4 text-center text-[0.68rem] text-faint lg:text-left">
            WorkNest · Built with React, TypeScript, Vite and IndexedDB · Local mode
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all demo data?"
        description="This replaces every workspace, task, document, board, habit and setting stored in this browser with the original sample workspace."
        confirmLabel="Reset sample workspace"
        onConfirm={() => {
          void handleReset()
        }}
        destructive
      >
        <p>Export anything you want to keep first. This cannot be undone.</p>
      </ConfirmDialog>
    </main>
  )
}
