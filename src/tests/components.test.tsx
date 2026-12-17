import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSeedData } from '@/data/seed'
import { DEFAULT_PREFERENCES } from '@/lib/domain/constants'
import { CommentsPanel } from '@/components/shared/CommentsPanel'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Button } from '@/components/ui/button'
import { TaskFormModal } from '@/features/tasks/TaskFormModal'
import { useWorkNestStore } from '@/store/worknestStore'

function resetStore() {
  useWorkNestStore.setState({
    data: createSeedData(),
    hydrated: true,
    currentUserId: 'u-alex',
    activeWorkspaceId: 'ws-dev',
    preferencesByUser: { 'u-alex': { ...DEFAULT_PREFERENCES, notifications: { ...DEFAULT_PREFERENCES.notifications } } },
  })
}

describe('UI primitives', () => {
  it('renders button variants and blocks clicks while loading', async () => {
    const onClick = vi.fn()
    render(
      <Button isLoading onClick={onClick}>
        Saving
      </Button>,
    )
    const button = screen.getByRole('button', { name: /saving/i })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('opens a confirmation dialog and calls onConfirm', async () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={vi.fn()}
        title="Delete this task?"
        description="It will be removed."
        confirmLabel="Delete task"
        destructive
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Delete this task?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})

describe('CommentsPanel', () => {
  const users = new Map(createSeedData().users.map((user) => [user.id, user]))
  const members = ['u-alex', 'u-sarah', 'u-daniel'].map((id) => users.get(id)!)

  it('adds a top-level comment with the typed text', async () => {
    const onAdd = vi.fn()
    render(
      <CommentsPanel
        comments={[]}
        currentUserId="u-alex"
        users={users}
        members={members}
        onAdd={onAdd}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleResolve={vi.fn()}
      />,
    )
    const textarea = screen.getByLabelText('Add a comment')
    await userEvent.type(textarea, 'Looks good to me')
    await userEvent.click(screen.getByRole('button', { name: /comment/i }))
    expect(onAdd).toHaveBeenCalledWith('Looks good to me', null)
    expect(textarea).toHaveValue('')
  })

  it('supports replying, resolving and editing own comments', async () => {
    const onAdd = vi.fn()
    const onEdit = vi.fn()
    const onToggleResolve = vi.fn()
    const comments = [
      { id: 'c1', authorId: 'u-sarah', body: 'Could we tighten this?', createdAt: new Date().toISOString(), parentId: null, resolved: false },
      { id: 'c2', authorId: 'u-alex', body: 'Done — updated the draft.', createdAt: new Date().toISOString(), parentId: 'c1', resolved: false },
    ]
    render(
      <CommentsPanel
        comments={comments}
        currentUserId="u-alex"
        users={users}
        members={members}
        onAdd={onAdd}
        onEdit={onEdit}
        onDelete={vi.fn()}
        onToggleResolve={onToggleResolve}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /resolve/i }))
    expect(onToggleResolve).toHaveBeenCalledWith('c1')

    await userEvent.click(screen.getByRole('button', { name: /^reply$/i }))
    await userEvent.type(screen.getByLabelText(/reply to sarah/i), 'On it now')
    await userEvent.click(screen.getByRole('button', { name: /send reply/i }))
    expect(onAdd).toHaveBeenCalledWith('On it now', 'c1')

    await userEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    const editBox = screen.getByLabelText('Edit comment')
    fireEvent.change(editBox, { target: { value: 'Updated reply' } })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))
    expect(onEdit).toHaveBeenCalledWith('c2', 'Updated reply')
  })
})

describe('TaskFormModal', () => {
  beforeEach(resetStore)

  it('validates the title and creates a real task through the form', async () => {
    const onOpenChange = vi.fn()
    const onCreated = vi.fn()
    render(<TaskFormModal open onOpenChange={onOpenChange} projectId="p-web" defaultStatus="in-progress" onCreated={onCreated} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Create task' }))
    expect(screen.getByText(/give the task a clear title/i)).toBeInTheDocument()
    expect(onCreated).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText(/title/i), 'Draft release announcement')
    await userEvent.type(screen.getByLabelText(/^labels/i), 'copy, launch')
    await userEvent.click(screen.getByRole('button', { name: 'Create task' }))

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    const taskId = onCreated.mock.calls[0][0] as string
    const task = useWorkNestStore.getState().data.tasks.find((item) => item.id === taskId)!
    expect(task.title).toBe('Draft release announcement')
    expect(task.status).toBe('in-progress')
    expect(task.labels).toEqual(['copy', 'launch'])
    expect(task.assigneeIds).toContain('u-alex')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
