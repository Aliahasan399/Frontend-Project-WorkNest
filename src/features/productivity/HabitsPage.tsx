import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, ChevronDown, ChevronUp, Flame, MoreHorizontal, Pencil, Plus, Target, Trash2, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import type { Habit, HabitFrequency } from '@/types/domain'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, ProgressBar } from '@/components/ui/feedback'
import { Field, Input, describedBy } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { Modal } from '@/components/ui/modal'
import { SimpleSelect } from '@/components/ui/select'
import { PageHeader } from '@/components/layout/PageHeader'
import { useCurrentUser, usePreferences } from '@/hooks/useWorkspaceData'
import { useWorkNestStore } from '@/store/worknestStore'
import { HABIT_COLORS, HABIT_FREQUENCY_LABELS } from '@/lib/domain/constants'
import {
  getHabitCompletionRate,
  getHabitFrequencyLabel,
  getHabitHistory,
  getHabitStreak,
  getHabitWeekDays,
  getHabitWeeklyCount,
  habitDueToday,
} from '@/lib/domain/habits'
import { cn, dayKey } from '@/lib/utils'

const FREQUENCY_OPTIONS: Array<{ value: HabitFrequency; label: string }> = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays (Mon–Fri)' },
  { value: 'weekly', label: 'Weekly goal' },
]

function HabitFormModal({
  open,
  onOpenChange,
  habit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  habit?: Habit | null
}) {
  const createHabit = useWorkNestStore((state) => state.createHabit)
  const updateHabit = useWorkNestStore((state) => state.updateHabit)

  const [name, setName] = useState('')
  const [color, setColor] = useState(HABIT_COLORS[0])
  const [frequency, setFrequency] = useState<HabitFrequency>('daily')
  const [goalPerWeek, setGoalPerWeek] = useState(3)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(habit?.name ?? '')
    setColor(habit?.color ?? HABIT_COLORS[0])
    setFrequency(habit?.frequency ?? 'daily')
    setGoalPerWeek(habit?.goalPerWeek ?? 3)
    setError(null)
  }, [open, habit])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      setError('Give the habit a name with at least 2 characters.')
      return
    }
    if (habit) {
      updateHabit(habit.id, { name, color, frequency, goalPerWeek: frequency === 'weekly' ? goalPerWeek : undefined })
      toast.success('Habit updated')
    } else {
      const id = createHabit({ name, color, frequency, goalPerWeek: frequency === 'weekly' ? goalPerWeek : undefined })
      if (!id) {
        setError('The habit could not be saved. Please try again.')
        return
      }
      toast.success('Habit created')
    }
    onOpenChange(false)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={habit ? 'Edit habit' : 'Create a habit'}
      description="Small, repeatable actions are easier to keep than ambitious ones. Start with something you could do on a tired day."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="habit-form">
            {habit ? 'Save habit' : 'Create habit'}
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Habit name" htmlFor="habit-name" error={error} required>
          <Input
            id="habit-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. Read 20 pages"
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('habit-name', error)}
            maxLength={100}
            autoFocus
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="wn-label" htmlFor="habit-frequency">
              Frequency
            </label>
            <SimpleSelect
              value={frequency}
              onValueChange={(value) => setFrequency(value as HabitFrequency)}
              options={FREQUENCY_OPTIONS}
              ariaLabel="Habit frequency"
            />
          </div>
          {frequency === 'weekly' ? (
            <Field label="Goal per week" htmlFor="habit-goal" hint="How many days count as a completed week?">
              <Input
                id="habit-goal"
                type="number"
                min={1}
                max={7}
                value={goalPerWeek}
                onChange={(event) => setGoalPerWeek(Math.min(7, Math.max(1, Number(event.target.value) || 1)))}
              />
            </Field>
          ) : (
            <div className="rounded-[11px] border border-line bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-faint">
              {frequency === 'daily'
                ? 'Every calendar day counts. Missing a day resets the streak.'
                : 'Only Monday to Friday count. Weekends never break your streak.'}
            </div>
          )}
        </div>
        <fieldset>
          <legend className="wn-label">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {HABIT_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                className={cn(
                  'flex size-8 items-center justify-center rounded-full border-2 border-raised text-white shadow-sm transition-transform hover:scale-105',
                  color === swatch && 'ring-2 ring-[var(--wn-focus)] ring-offset-2 ring-offset-[var(--wn-surface)]',
                )}
                style={{ backgroundColor: swatch }}
                aria-label={`Use habit colour ${swatch}`}
                aria-pressed={color === swatch}
              >
                {color === swatch ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

function HabitCard({ habit, onEdit, onDelete }: { habit: Habit; onEdit: () => void; onDelete: () => void }) {
  const preferences = usePreferences()
  const toggleHabitCompletion = useWorkNestStore((state) => state.toggleHabitCompletion)
  const [showHistory, setShowHistory] = useState(false)

  const today = new Date()
  const todayKey = dayKey(today)
  const weekDays = getHabitWeekDays(habit, today, preferences.weekStartsOn)
  const streak = getHabitStreak(habit, today)
  const weeklyCount = getHabitWeeklyCount(habit, today, preferences.weekStartsOn)
  const weeklyGoal = Math.max(1, habit.goalPerWeek ?? 3)
  const completionRate = getHabitCompletionRate(habit, 28, today)
  const history = getHabitHistory(habit, 35, today)
  const doneToday = habit.completions.includes(todayKey)
  const dueToday = habitDueToday(habit, today)
  const streakUnit = habit.frequency === 'weekly' ? 'week' : 'day'

  return (
    <article className="surface-card flex flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] text-sm font-extrabold text-white" style={{ backgroundColor: habit.color }} aria-hidden="true">
          {habit.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[0.95rem] font-extrabold tracking-[-0.02em] text-ink">{habit.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{getHabitFrequencyLabel(habit)}</Badge>
            {dueToday && !doneToday ? <Badge tone="accent">Due today</Badge> : null}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for habit ${habit.name}`}>
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil aria-hidden="true" />
              Edit habit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={onDelete}>
              <Trash2 aria-hidden="true" />
              Delete habit
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3 rounded-[13px] bg-surface px-4 py-3">
        <div>
          <p className="flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.09em] text-faint">
            <Flame className="size-3.5" style={{ color: habit.color }} aria-hidden="true" />
            Current streak
          </p>
          <p className="mt-1 text-[1.6rem] font-extrabold leading-none tracking-[-0.04em] text-ink tabular">
            {streak}
            <span className="ml-1.5 text-xs font-semibold text-faint">{streakUnit}{streak === 1 ? '' : 's'}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[0.66rem] font-semibold text-faint">28-day consistency</p>
          <p className="mt-0.5 text-sm font-extrabold text-ink tabular">{completionRate}%</p>
        </div>
      </div>

      {habit.frequency === 'weekly' ? (
        <div className="mt-3.5">
          <div className="mb-1.5 flex items-center justify-between text-[0.7rem]">
            <span className="font-semibold text-ink-soft">This week</span>
            <span className="font-bold text-ink tabular">{weeklyCount} / {weeklyGoal} days</span>
          </div>
          <ProgressBar value={(weeklyCount / weeklyGoal) * 100} label={`${habit.name} weekly goal`} />
        </div>
      ) : null}

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-faint">This week</p>
          <Button
            variant={doneToday ? 'soft' : 'primary'}
            size="xs"
            onClick={() => {
              const completed = toggleHabitCompletion(habit.id, todayKey)
              if (completed) toast.success(`${habit.name} checked in`)
            }}
            disabled={!dueToday && false}
          >
            <Check className="size-3.5" aria-hidden="true" />
            {doneToday ? 'Done today' : 'Check in today'}
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day) => {
            const future = day.key > todayKey
            return (
              <button
                key={day.key}
                type="button"
                disabled={future || !day.scheduled}
                onClick={() => toggleHabitCompletion(habit.id, day.key)}
                aria-pressed={day.completed}
                title={`${day.key}${day.completed ? ' · completed' : ''}`}
                className={cn(
                  'flex h-[54px] flex-col items-center justify-center gap-1 rounded-[10px] border text-center transition-colors',
                  day.completed
                    ? 'border-transparent text-white shadow-sm'
                    : day.scheduled && !future
                      ? 'border-line bg-raised text-faint hover:border-line-strong hover:text-ink'
                      : 'border-dashed border-line bg-surface/50 text-faint/50',
                  day.isToday && !day.completed && 'border-accent text-ink',
                )}
                style={day.completed ? { backgroundColor: habit.color } : undefined}
              >
                <span className="text-[0.62rem] font-bold uppercase">{day.label}</span>
                <span className="text-xs font-extrabold tabular">{day.date.getDate()}</span>
                <span className="sr-only">
                  , {day.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}:{' '}
                  {day.completed ? 'completed' : 'not completed'}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[0.66rem] leading-relaxed text-faint">Click an earlier day to add or remove a check-in. Future days stay locked.</p>
      </div>

      <button
        type="button"
        onClick={() => setShowHistory((value) => !value)}
        aria-expanded={showHistory}
        className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-xs font-semibold text-faint transition-colors hover:bg-muted hover:text-ink"
      >
        {showHistory ? <ChevronUp className="size-3.5" aria-hidden="true" /> : <ChevronDown className="size-3.5" aria-hidden="true" />}
        {showHistory ? 'Hide 5-week history' : 'Show 5-week history'}
      </button>

      {showHistory ? (
        <div className="mt-2">
          <div className="grid grid-cols-7 gap-1">
            {history.map((day) => {
              const future = day.key > todayKey
              return (
                <button
                  key={day.key}
                  type="button"
                  disabled={future || !day.scheduled}
                  onClick={() => toggleHabitCompletion(habit.id, day.key)}
                  className={cn(
                    'aspect-square rounded-[5px] border transition-transform hover:scale-105 disabled:cursor-default disabled:hover:scale-100',
                    day.completed ? 'border-transparent' : day.scheduled && !future ? 'border-line bg-surface' : 'border-dashed border-line bg-surface/40',
                  )}
                  style={day.completed ? { backgroundColor: habit.color } : undefined}
                  title={`${day.key}: ${day.completed ? 'completed' : 'not completed'}`}
                  aria-label={`${day.key}: ${day.completed ? 'completed' : 'not completed'}`}
                />
              )
            })}
          </div>
          <p className="mt-2 text-[0.66rem] text-faint">Older weeks on the left, this week on the right.</p>
        </div>
      ) : null}
    </article>
  )
}

export default function HabitsPage() {
  const currentUser = useCurrentUser()
  const habits = useWorkNestStore((state) => state.data.habits)
  const deleteHabit = useWorkNestStore((state) => state.deleteHabit)
  const restoreHabit = useWorkNestStore((state) => state.restoreHabit)

  const [formOpen, setFormOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null)

  const myHabits = useMemo(
    () => habits.filter((habit) => habit.userId === currentUser?.id).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [habits, currentUser?.id],
  )
  const todayKey = dayKey(new Date())
  const checkedToday = myHabits.filter((habit) => habit.completions.includes(todayKey)).length
  const totalCompletions = myHabits.reduce((total, habit) => total + habit.completions.length, 0)
  const bestStreak = myHabits.reduce((best, habit) => Math.max(best, getHabitStreak(habit)), 0)

  const handleDelete = () => {
    if (!deleteTarget) return
    const removed = deleteHabit(deleteTarget.id)
    setDeleteTarget(null)
    if (removed) {
      toast.success('Habit deleted', { action: { label: 'Undo', onClick: () => restoreHabit(removed) } })
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Habits & goals"
        description="Keep the small things visible. Check in daily or weekly, watch your streak grow and review five weeks of consistency at a glance."
        meta={
          <>
            <Badge tone="accent">Personal to {currentUser?.name.split(' ')[0] ?? 'you'}</Badge>
            <span>Stored locally · no streak guilt</span>
          </>
        }
        actions={
          <Button
            onClick={() => {
              setEditingHabit(null)
              setFormOpen(true)
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            New habit
          </Button>
        }
      />

      {myHabits.length > 0 ? (
        <section className="surface-card grid grid-cols-2 divide-x divide-line sm:grid-cols-4" aria-label="Habit summary">
          {[
            { label: 'Active habits', value: myHabits.length, icon: Target, tone: 'text-accent-ink' },
            { label: 'Checked in today', value: `${checkedToday}/${myHabits.length}`, icon: Check, tone: 'text-success' },
            { label: 'Best current streak', value: `${bestStreak}`, icon: Flame, tone: 'text-warning' },
            { label: 'Total check-ins', value: totalCompletions, icon: TrendingUp, tone: 'text-info' },
          ].map((metric) => {
            const Icon = metric.icon
            return (
              <div key={metric.label} className="px-4 py-4 sm:px-5">
                <p className="flex items-center gap-2 text-[0.7rem] font-semibold text-faint">
                  <Icon className={cn('size-4', metric.tone)} aria-hidden="true" />
                  {metric.label}
                </p>
                <p className="mt-2 text-2xl font-extrabold leading-none tracking-[-0.04em] text-ink tabular">{metric.value}</p>
              </div>
            )
          })}
        </section>
      ) : null}

      {myHabits.length === 0 ? (
        <EmptyState
          icon={<Flame />}
          title="No habits yet"
          description="Start with one small routine you can repeat on a busy day — a five-minute stretch, a glass of water, one page before bed."
          action={
            <Button
              onClick={() => {
                setEditingHabit(null)
                setFormOpen(true)
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Create your first habit
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {myHabits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              onEdit={() => {
                setEditingHabit(habit)
                setFormOpen(true)
              }}
              onDelete={() => setDeleteTarget(habit)}
            />
          ))}
        </div>
      )}

      <HabitFormModal open={formOpen} onOpenChange={setFormOpen} habit={editingHabit} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this habit?"
        description={deleteTarget ? `“${deleteTarget.name}” and its ${deleteTarget.completions.length} check-in${deleteTarget.completions.length === 1 ? '' : 's'} will be removed.` : undefined}
        confirmLabel="Delete habit"
        destructive
        onConfirm={handleDelete}
      />
      <span className="hidden">{HABIT_FREQUENCY_LABELS.daily}</span>
    </div>
  )
}
