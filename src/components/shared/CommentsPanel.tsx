import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, CornerDownRight, MessageSquareReply, Pencil, RotateCcw, Send, Trash2 } from 'lucide-react'
import type { Comment, User } from '@/types/domain'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { cn, formatRelativeTime } from '@/lib/utils'

interface CommentsPanelProps {
  comments: Comment[]
  currentUserId: string
  users: Map<string, User>
  members: User[]
  onAdd: (body: string, parentId?: string | null) => void
  onEdit: (commentId: string, body: string) => void
  onDelete: (commentId: string) => void
  onToggleResolve: (commentId: string) => void
  placeholder?: string
  emptyMessage?: string
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function MentionText({ body, members }: { body: string; members: User[] }) {
  const pattern = useMemo(() => {
    const tokens = members
      .flatMap((member) => [member.name, member.name.split(' ')[0]])
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
    if (tokens.length === 0) return null
    // `split` handles every occurrence even without the global flag, so `test` is side-effect free.
    return new RegExp(`(@(?:${tokens.join('|')}))\\b`, 'i')
  }, [members])

  if (!pattern) return <>{body}</>
  const parts = body.split(pattern)
  return (
    <>
      {parts.map((part, index) => {
        return pattern.test(part) ? (
          <span key={`${part}-${index}`} className="rounded-[4px] bg-accent-soft px-1 py-0.5 font-semibold text-accent-ink">
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        )
      })}
    </>
  )
}

function CommentItem({
  comment,
  comments,
  currentUserId,
  users,
  members,
  onAdd,
  onEdit,
  onDelete,
  onToggleResolve,
  depth = 0,
}: CommentItemProps) {
  const author = users.get(comment.authorId)
  const own = comment.authorId === currentUserId
  const [replying, setReplying] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(comment.body)
  const replies = comments.filter((item) => item.parentId === comment.id)

  const submitReply = (event: FormEvent) => {
    event.preventDefault()
    if (!replyText.trim()) return
    onAdd(replyText.trim(), comment.id)
    setReplyText('')
    setReplying(false)
  }

  const submitEdit = (event: FormEvent) => {
    event.preventDefault()
    if (!editText.trim()) return
    onEdit(comment.id, editText.trim())
    setEditing(false)
  }

  return (
    <li className={cn(depth > 0 && 'ml-5 border-l-2 border-line pl-3.5 sm:ml-7')}>
      <article className={cn('rounded-[13px] border border-line bg-raised p-3.5', comment.resolved && 'bg-surface opacity-80')}>
        <div className="flex items-start gap-2.5">
          <Avatar
            name={author?.name ?? 'Unknown member'}
            color={author?.color ?? '#6f7973'}
            initials={author?.initials}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[0.8rem] font-bold text-ink">{author?.name ?? 'Unknown member'}</span>
              <span className="text-[0.68rem] text-faint">{formatRelativeTime(comment.createdAt)}</span>
              {comment.updatedAt ? <span className="text-[0.66rem] text-faint">(edited)</span> : null}
              {comment.resolved ? (
                <Badge tone="success" className="ml-auto">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Resolved
                </Badge>
              ) : null}
            </div>

            {editing ? (
              <form onSubmit={submitEdit} className="mt-2.5 space-y-2">
                <Textarea
                  value={editText}
                  onChange={(event) => setEditText(event.target.value)}
                  className="min-h-[78px] text-sm"
                  aria-label="Edit comment"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button type="submit" size="xs" disabled={!editText.trim()}>
                    Save changes
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setEditing(false)
                      setEditText(comment.body)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <p className="mt-1.5 whitespace-pre-wrap break-words text-[0.84rem] leading-relaxed text-ink-soft">
                <MentionText body={comment.body} members={members} />
              </p>
            )}

            {!editing ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                {!comment.resolved && depth === 0 ? (
                  <Button variant="ghost" size="xs" onClick={() => setReplying((value) => !value)}>
                    <MessageSquareReply className="size-3.5" aria-hidden="true" />
                    Reply
                  </Button>
                ) : null}
                {depth === 0 ? (
                  <Button variant="ghost" size="xs" onClick={() => onToggleResolve(comment.id)}>
                    {comment.resolved ? (
                      <>
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        Reopen
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Resolve
                      </>
                    )}
                  </Button>
                ) : null}
                {own ? (
                  <>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setEditText(comment.body)
                        setEditing(true)
                      }}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button variant="danger-ghost" size="xs" onClick={() => onDelete(comment.id)}>
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </article>

      {replies.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              comments={comments}
              currentUserId={currentUserId}
              users={users}
              members={members}
              onAdd={onAdd}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggleResolve={onToggleResolve}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}

      {replying ? (
        <form onSubmit={submitReply} className="ml-5 mt-2 rounded-[13px] border border-line bg-surface p-3 sm:ml-7">
          <label htmlFor={`reply-${comment.id}`} className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
            <CornerDownRight className="size-3.5" aria-hidden="true" />
            Reply to {author?.name.split(' ')[0] ?? 'comment'}
          </label>
          <Textarea
            id={`reply-${comment.id}`}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            className="mt-2 min-h-[68px] text-sm"
            placeholder="Write a reply…"
            autoFocus
          />
          <div className="mt-2 flex gap-2">
            <Button type="submit" size="xs" disabled={!replyText.trim()}>
              <Send className="size-3.5" aria-hidden="true" />
              Send reply
            </Button>
            <Button type="button" variant="ghost" size="xs" onClick={() => setReplying(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  )
}

interface CommentItemProps extends Omit<CommentsPanelProps, 'placeholder' | 'emptyMessage'> {
  comment: Comment
  depth?: number
}

export function CommentsPanel({
  comments,
  currentUserId,
  users,
  members,
  onAdd,
  onEdit,
  onDelete,
  onToggleResolve,
  placeholder = 'Add a comment… use @ to mention a teammate',
  emptyMessage = 'No comments yet. Start the conversation with context, a question or a decision.',
}: CommentsPanelProps) {
  const [body, setBody] = useState('')
  const [showResolved, setShowResolved] = useState(false)
  const topLevel = useMemo(() => comments.filter((comment) => !comment.parentId), [comments])
  const unresolved = topLevel.filter((comment) => !comment.resolved)
  const resolved = topLevel.filter((comment) => comment.resolved)

  const mentionMember = (member: User) => {
    const token = `@${member.name}`
    setBody((value) => `${value.trimEnd()}${value.trim() ? ' ' : ''}${token} `)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!body.trim()) return
    onAdd(body.trim(), null)
    setBody('')
  }

  return (
    <div className="space-y-4">
      {unresolved.length === 0 && resolved.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line-strong px-4 py-5 text-center text-xs leading-relaxed text-faint">
          {emptyMessage}
        </p>
      ) : null}

      {unresolved.length > 0 ? (
        <ul className="space-y-2.5">
          {unresolved.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              comments={comments}
              currentUserId={currentUserId}
              users={users}
              members={members}
              onAdd={onAdd}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggleResolve={onToggleResolve}
            />
          ))}
        </ul>
      ) : null}

      {resolved.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setShowResolved((value) => !value)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-faint transition-colors hover:text-ink"
            aria-expanded={showResolved}
          >
            <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
            {resolved.length} resolved thread{resolved.length === 1 ? '' : 's'}
            <span aria-hidden="true">{showResolved ? '−' : '+'}</span>
          </button>
          {showResolved ? (
            <ul className="mt-2.5 space-y-2.5">
              {resolved.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  comments={comments}
                  currentUserId={currentUserId}
                  users={users}
                  members={members}
                  onAdd={onAdd}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onToggleResolve={onToggleResolve}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={submit} className="rounded-[13px] border border-line bg-surface p-3">
        <label htmlFor="comment-composer" className="sr-only">
          Add a comment
        </label>
        <Textarea
          id="comment-composer"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={placeholder}
          className="min-h-[76px] border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:shadow-none focus-visible:outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
          <span className="mr-1 text-[0.68rem] font-semibold text-faint">Mention</span>
          {members.slice(0, 4).map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() => mentionMember(member)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-raised py-0.5 pl-0.5 pr-2 text-[0.68rem] font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink"
            >
              <Avatar name={member.name} color={member.color} initials={member.initials} size="xs" className="ring-0" />
              {member.name.split(' ')[0]}
            </button>
          ))}
          <Button type="submit" size="sm" className="ml-auto" disabled={!body.trim()}>
            {body.trim() ? <Send className="size-3.5" aria-hidden="true" /> : null}
            Comment
          </Button>
        </div>
      </form>
    </div>
  )
}
