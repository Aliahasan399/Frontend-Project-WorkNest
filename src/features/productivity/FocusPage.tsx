import { useEffect, useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts'
import { CheckCircle2, Clock3, Flame, Link2, Pause, Play, RotateCcw, SkipForward, Timer, Target } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/select'
import { PageHeader } from '@/components/layout/PageHeader'
import { useActiveWorkspace, useCurrentUser, usePreferences, useWorkspaceProjects } from '@/hooks/useWorkspaceData'
import { useNow } from '@/hooks/useNow'
import { useUiStore } from '@/store/useUiStore'
import { useWorkNestStore } from '@/store/worknestStore'
import { FOCUS_MODE_META } from '@/lib/domain/constants'
import {
  formatClock,
  getFocusSessionsForUser,
  getFocusStreak,
  getFocusTrend,
  getRemainingSeconds,
  getTodayFocusMinutes,
} from '@/lib/domain/focus'
import type { FocusMode } from '@/types/domain'
import { cn, formatRelativeTime, formatShortDate } from '@/lib/utils'

const MODES: FocusMode[] = ['focus', 'shortBreak', 'longBreak']

export default function FocusPage() {
  const activeWorkspace = useActiveWorkspace()
  const currentUser = useCurrentUser()
  const preferences = usePreferences()
  const projects = useWorkspaceProjects(activeWorkspace?.id)
  const data = useWorkNestStore((state) => state.data)
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const timer = useWorkNestStore((state) => state.timer)
  const setTimerMode = useWorkNestStore((state) => state.setTimerMode)
  const setTimerDuration = useWorkNestStore((state) => state.setTimerDuration)
  const linkTimerTask = useWorkNestStore((state) => state.linkTimerTask)
  const startTimer = useWorkNestStore((state) => state.startTimer)
  const pauseTimer = useWorkNestStore((state) => state.pauseTimer)
  const resumeTimer = useWorkNestStore((state) => state.resumeTimer)
  const resetTimer = useWorkNestStore((state) => state.resetTimer)
  const completeTimer = useWorkNestStore((state) => state.completeTimer)
  const openTask = useUiStore((state) => state.openTask)

  const now = useNow(500, Boolean(timer?.isRunning))

  useEffect(() => {
    if (!timer) setTimerMode('focus')
  }, [timer, setTimerMode])

  const userSessions = useMemo(
    () => (currentUserId ? getFocusSessionsForUser(data.focusSessions, currentUserId) : []),
    [data.focusSessions, currentUserId],
  )
  const trend = useMemo(
    () => (currentUserId ? getFocusTrend(data.focusSessions, currentUserId, 7) : []),
    [data.focusSessions, currentUserId],
  )
  const todayMinutes = currentUserId ? getTodayFocusMinutes(data.focusSessions, currentUserId) : 0
  const todaySessions = userSessions.filter((session) => session.mode === 'focus' && new Date(session.completedAt).toDateString() === new Date().toDateString())
  const weekMinutes = trend.reduce((total, day) => total + day.minutes, 0)
  const streak = currentUserId ? getFocusStreak(data.focusSessions, currentUserId) : 0

  const workspaceTasks = useMemo(
    () => (activeWorkspace ? data.tasks.filter((task) => task.workspaceId === activeWorkspace.id && task.status !== 'done') : []),
    [data.tasks, activeWorkspace],
  )
  const linkedTask = timer?.linkedTaskId ? data.tasks.find((task) => task.id === timer.linkedTaskId) ?? null : null

  if (!timer || !currentUser) {
    return (
      <div className="space-y-5">
        <PageHeader title="Focus" description="Protect a block of attention and let WorkNest keep time while you work." />
        <EmptyState icon={<Timer />} title="Timer is getting ready" description="Your focus timer is initialising. If this message stays, reload the page." />
      </div>
    )
  }

  const remaining = getRemainingSeconds(timer, now)
  const progress = timer.durationSeconds > 0 ? 1 - remaining / timer.durationSeconds : 0
  const size = 248
  const stroke = 12
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(1, Math.max(0, progress)))
  const modeMeta = FOCUS_MODE_META[timer.mode]
  // A pause during the first second still has remainingSeconds === durationSeconds,
  // so use the persisted start marker to distinguish a freshly paused session from idle.
  const isPaused =
    !timer.isRunning &&
    timer.remainingSeconds > 0 &&
    (timer.remainingSeconds < timer.durationSeconds || timer.sessionStartedAt !== null)
  const durationMinutes = Math.round(timer.durationSeconds / 60)
  const canEditDuration = !timer.isRunning && !isPaused

  const handlePrimary = () => {
    if (timer.isRunning) {
      pauseTimer()
    } else if (isPaused) {
      resumeTimer()
    } else {
      startTimer()
    }
  }

  const handleFinish = () => {
    const wasFocus = timer.mode === 'focus'
    const completed = completeTimer()
    if (completed === 'focus') {
      toast.success('Focus session logged', { description: 'Take a short break before the next round.' })
    } else if (wasFocus === false) {
      toast.success('Break complete', { description: 'Your next focus session is ready.' })
    }
  }

  const taskOptions = [
    { value: 'none', label: 'No linked task' },
    ...workspaceTasks.map((task) => ({ value: task.id, label: task.title })),
  ]

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Focus"
        description="A Pomodoro timer that keeps running while you move around WorkNest. State and history are stored in this browser."
        meta={
          <>
            <Badge tone="accent">25 / 5 / 15 defaults · custom durations</Badge>
            <span>{activeWorkspace?.name}</span>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="surface-card relative overflow-hidden p-5 sm:p-7" aria-label="Focus timer">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-accent-soft opacity-60 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col items-center">
            <div role="tablist" aria-label="Timer mode" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-[11px] border border-line bg-muted/70 p-1">
              {MODES.map((mode) => {
                const active = timer.mode === mode
                const minutes = mode === 'focus' ? preferences.defaultFocusMinutes : mode === 'shortBreak' ? preferences.shortBreakMinutes : preferences.longBreakMinutes
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={timer.isRunning}
                    onClick={() => setTimerMode(mode)}
                    className={cn(
                      'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed',
                      active ? 'bg-raised text-ink shadow-sm' : 'text-faint hover:text-ink',
                    )}
                  >
                    {FOCUS_MODE_META[mode].shortLabel}
                    <span className="text-[0.64rem] font-bold">{minutes}m</span>
                  </button>
                )
              })}
            </div>

            <div className="relative mt-6 flex size-[248px] items-center justify-center">
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--wn-muted)" strokeWidth={stroke} />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={timer.mode === 'focus' ? 'var(--wn-accent)' : 'var(--wn-success)'}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-[stroke-dashoffset] duration-500 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[0.68rem] font-bold uppercase tracking-[0.11em] text-faint">{modeMeta.label}</span>
                <span className="mt-1 text-[3.15rem] font-extrabold leading-none tracking-[-0.05em] text-ink tabular" aria-live="polite" aria-atomic="true">
                  {formatClock(remaining)}
                </span>
                <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-faint">
                  {timer.isRunning ? (
                    <>
                      <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
                      In session
                    </>
                  ) : isPaused ? (
                    'Paused — resume when ready'
                  ) : (
                    'Ready when you are'
                  )}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button size="lg" onClick={handlePrimary} className="min-w-[132px]">
                {timer.isRunning ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                {timer.isRunning ? 'Pause' : isPaused ? 'Resume' : timer.mode === 'focus' ? 'Start focus' : 'Start break'}
              </Button>
              <Button variant="secondary" size="lg" onClick={resetTimer} disabled={!timer.isRunning && !isPaused}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Reset
              </Button>
              <Button variant="ghost" size="lg" onClick={handleFinish} disabled={!timer.isRunning && !isPaused}>
                <SkipForward className="size-4" aria-hidden="true" />
                Finish now
              </Button>
            </div>

            <p className="mt-4 max-w-[46ch] text-center text-xs leading-relaxed text-faint">
              {timer.mode === 'focus'
                ? 'Work on one thing. Navigate anywhere — the timer keeps running and appears in the top bar.'
                : 'Step away from the screen. The next focus session will be waiting when the break finishes.'}
              “Finish now” logs the planned duration so you can move on early.
            </p>

            <div className="mt-6 grid w-full gap-4 rounded-[16px] border border-line bg-surface p-4 sm:grid-cols-2">
              <div>
                <label className="wn-label" htmlFor="focus-duration">
                  {timer.mode === 'focus' ? 'Focus length' : timer.mode === 'shortBreak' ? 'Short break length' : 'Long break length'}
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    id="focus-duration"
                    type="number"
                    min={1}
                    max={timer.mode === 'focus' ? 180 : timer.mode === 'shortBreak' ? 60 : 120}
                    value={durationMinutes}
                    disabled={!canEditDuration}
                    onChange={(event) => {
                      const value = Number(event.target.value)
                      if (Number.isFinite(value) && value > 0) setTimerDuration(value)
                    }}
                    className="h-9 w-[96px] text-sm"
                  />
                  <span className="text-xs text-faint">minutes {canEditDuration ? '' : '· reset to change'}</span>
                </div>
              </div>
              <div>
                <label className="wn-label" htmlFor="focus-task-link">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="size-3.5" aria-hidden="true" />
                    Link a task
                  </span>
                </label>
                <SimpleSelect
                  value={linkedTask?.id ?? 'none'}
                  onValueChange={(value) => linkTimerTask(value === 'none' ? null : value)}
                  options={taskOptions}
                  ariaLabel="Link a task to this focus session"
                  className="h-9 text-xs"
                />
                {linkedTask ? (
                  <button
                    type="button"
                    onClick={() => openTask(linkedTask.id)}
                    className="mt-2 block max-w-full truncate text-left text-[0.7rem] font-semibold text-accent-ink hover:underline"
                  >
                    Open “{linkedTask.title}” · {projects.find((project) => project.id === linkedTask.projectId)?.name}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <div className="min-w-0 space-y-5">
          <section className="surface-card p-4 sm:p-5" aria-label="Focus summary">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold text-ink">Your focus rhythm</h2>
                <p className="mt-0.5 text-xs text-faint">From completed sessions stored in this browser.</p>
              </div>
              <Target className="size-5 text-accent" aria-hidden="true" />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-surface px-3 py-3">
                <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold text-faint">
                  <Clock3 className="size-3" aria-hidden="true" />
                  Today
                </dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{todayMinutes}<span className="ml-0.5 text-[0.66rem] text-faint">min</span></dd>
                <dd className="mt-0.5 text-[0.64rem] text-faint">{todaySessions.length} session{todaySessions.length === 1 ? '' : 's'}</dd>
              </div>
              <div className="rounded-[12px] bg-surface px-3 py-3">
                <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold text-faint">
                  <Timer className="size-3" aria-hidden="true" />
                  Last 7 days
                </dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{weekMinutes}<span className="ml-0.5 text-[0.66rem] text-faint">min</span></dd>
                <dd className="mt-0.5 text-[0.64rem] text-faint">all focus sessions</dd>
              </div>
              <div className="rounded-[12px] bg-surface px-3 py-3">
                <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold text-faint">
                  <Flame className="size-3" aria-hidden="true" />
                  Streak
                </dt>
                <dd className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular">{streak}<span className="ml-0.5 text-[0.66rem] text-faint">day{streak === 1 ? '' : 's'}</span></dd>
                <dd className="mt-0.5 text-[0.64rem] text-faint">consecutive days</dd>
              </div>
            </dl>
            <div className="mt-3.5 h-[138px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 4, left: -30, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--wn-line)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--wn-faint)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--wn-faint)', fontSize: 11 }} />
                  <ChartTooltip
                    cursor={{ fill: 'var(--wn-muted)' }}
                    contentStyle={{ background: 'var(--wn-raised)', border: '1px solid var(--wn-line)', borderRadius: 12, fontSize: 12 }}
                    formatter={(value) => [`${Number(value)} min`, 'Focused']}
                  />
                  <Bar dataKey="minutes" fill="var(--wn-accent)" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="sr-only">{trend.map((day) => `${day.label}: ${day.minutes} minutes`).join('; ')}.</p>
          </section>

          <section className="surface-card p-4 sm:p-5" aria-label="Session history">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-bold text-ink">Session history</h2>
                <p className="mt-0.5 text-xs text-faint">Completed focus sessions, newest first.</p>
              </div>
              <Badge tone="neutral">{userSessions.length}</Badge>
            </div>
            {userSessions.length === 0 ? (
              <EmptyState compact icon={<CheckCircle2 />} title="No sessions yet" description="Start the timer above and finish one focus block to see it here." className="mt-3 border-0 bg-transparent" />
            ) : (
              <ul
                tabIndex={0}
                aria-label="Completed focus sessions"
                className="mt-3 max-h-[330px] space-y-1.5 overflow-y-auto rounded-[8px] pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wn-focus)]"
              >
                {userSessions.slice(0, 14).map((session) => {
                  const project = projects.find((item) => item.id === session.projectId)
                  const task = session.taskId ? data.tasks.find((item) => item.id === session.taskId) : null
                  return (
                    <li key={session.id} className="flex items-center gap-3 rounded-[11px] border border-line bg-raised px-3 py-2.5">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-success-soft text-success">
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink">
                          {session.mode === 'focus' ? `${session.durationMinutes} min focus` : `${session.durationMinutes} min break`}
                          {task ? ` · ${task.title}` : ''}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.66rem] text-faint">
                          <span>{formatShortDate(session.completedAt)} · {formatRelativeTime(session.completedAt)}</span>
                          {project ? <span>· {project.name}</span> : null}
                        </p>
                      </div>
                      {task ? (
                        <Avatar name={currentUser.name} color={currentUser.color} initials={currentUser.initials} size="xs" className="hidden sm:inline-flex" />
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
