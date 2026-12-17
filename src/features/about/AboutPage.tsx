import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  CircleDashed,
  Database,
  GitBranch,
  Globe2,
  Layers3,
  Radio,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'

const LAYERS = [
  {
    icon: Layers3,
    title: 'Interface',
    subtitle: 'React features + shared primitives',
    body: 'Feature folders own pages and domain UI. Shared Radix/shadcn-style primitives handle focus, dialogs, menus and theming. Heavy modules (documents, whiteboards, mind maps, calendar, templates, settings) are route-level lazy loaded.',
  },
  {
    icon: Boxes,
    title: 'State',
    subtitle: 'Zustand + Immer slices',
    body: 'One store is split into session, workspace, task, content and productivity slices. The normalized AppData object is the single source of truth: project progress, My Day, calendar deadlines, charts and command search are all derived from it.',
  },
  {
    icon: Database,
    title: 'Persistence',
    subtitle: 'IndexedDB via Dexie + strict Zod validation',
    body: 'A persistence bridge subscribes to domain changes, debounces saves and records saved/saving/error status. Snapshots are validated when loaded. Corrupt snapshots are copied to a recovery key before sample data is restored, so data is never silently discarded.',
  },
  {
    icon: Radio,
    title: 'Local collaboration',
    subtitle: 'BroadcastChannel provider + presence',
    body: 'Each tab joins a local BroadcastChannel room. New tabs ask an existing tab for a snapshot; local edits broadcast debounced snapshots. Presence carries the active page, whiteboard cursor and selection. The UI separates live tabs from clearly labelled simulated Preview participants.',
  },
]

const STEPS = [
  ['01', 'User action', 'A task moves, a document autosaves, a whiteboard element is committed.'],
  ['02', 'Store slice', 'Immer updates one normalized collection and records activity/history. No view keeps its own copy.'],
  ['03', 'Persistence + transport', 'The bridge debounces an IndexedDB write and broadcasts the snapshot to same-origin tabs.'],
  ['04', 'Derived views', 'Dashboard, calendar, My Day, search, charts and project progress recompute from the same data.'],
]

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="How WorkNest is built"
        description="A frontend-only collaborative workspace designed like a real product: one domain model, one persistence boundary, honest local collaboration, and clean seams for a future backend."
        meta={
          <>
            <Badge tone="accent">Technical overview</Badge>
            <span>React 19 · TypeScript · Vite · Zustand · IndexedDB</span>
          </>
        }
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/app">
              Back to dashboard
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <section className="relative overflow-hidden rounded-[22px] border border-sidebar-line bg-sidebar p-6 text-sidebar-ink shadow-card sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.55) 1px, transparent 0)', backgroundSize: '24px 24px' }}
          aria-hidden="true"
        />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#8ee0c8]">The short version</p>
            <h2 className="mt-3 font-display text-[1.9rem] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[2.3rem]">
              One shared dataset. Many views. Clear boundaries where it matters.
            </h2>
            <p className="mt-4 max-w-[62ch] text-sm leading-relaxed text-sidebar-muted">
              WorkNest solves the everyday problem of work scattered across task apps, docs, whiteboards and timers. It is
              deliberately frontend-only: there is no Express server, database server or pretend authentication. What you see
              is real browser engineering — IndexedDB persistence, BroadcastChannel sync, accessible interactions and
              derived analytics from actual workspace state.
            </p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              ['State ownership', 'Zustand slices'],
              ['Durable storage', 'IndexedDB (Dexie)'],
              ['Same-browser sync', 'BroadcastChannel'],
              ['Rich text', 'Tiptap / ProseMirror'],
              ['Diagrams', 'React Flow'],
              ['Drag & drop', 'dnd-kit'],
              ['Validation', 'Zod + strict TS'],
              ['Testing', 'Vitest · Testing Library · Playwright'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[13px] border border-sidebar-line bg-sidebar-raised/65 px-3.5 py-3">
                <p className="text-[0.64rem] font-semibold text-sidebar-muted">{label}</p>
                <p className="mt-1 text-sm font-bold text-sidebar-ink">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        {LAYERS.map((layer) => {
          const Icon = layer.icon
          return (
            <section key={layer.title} className="surface-card p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-accent-soft text-accent-ink">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[1rem] font-extrabold tracking-[-0.02em] text-ink">{layer.title}</h2>
                  <p className="mt-0.5 text-xs font-semibold text-accent-ink">{layer.subtitle}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">{layer.body}</p>
            </section>
          )
        })}
      </div>

      <section className="surface-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[1rem] font-extrabold tracking-[-0.02em] text-ink">
          <Workflow className="size-4 text-accent" aria-hidden="true" />
          Following one change through the system
        </h2>
        <p className="mt-1 text-xs text-faint">For example: moving “Build responsive navigation shell” from To Do to In Progress.</p>
        <ol className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STEPS.map(([number, title, body]) => (
            <li key={number} className="rounded-[14px] border border-line bg-surface p-4">
              <span className="font-display text-2xl font-semibold text-accent-ink">{number}</span>
              <h3 className="mt-2 text-sm font-bold text-ink">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-faint">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
            <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
            Real in this build
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-faint">
            {[
              'Workspaces, projects, tasks, Kanban DnD, list/calendar views, comments and notifications',
              'Tiptap rich-text documents with autosave, slash menu, tables, checklists and export',
              'Interactive SVG/DOM whiteboard with undo/redo, resize, rotate, connectors, PNG/SVG/JSON export and import',
              'React Flow mind maps with reparenting, collapse/expand, colour, layout and export',
              'Pomodoro timer that survives navigation/reload, focus history, habits and daily planning',
              'IndexedDB persistence, multi-tab snapshot sync, presence cursors and conflict-aware local writes',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
            <CircleDashed className="size-4 text-warning" aria-hidden="true" />
            Honest limitations
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-faint">
            {[
              'Demo profiles are not authentication and browser storage is not encrypted cloud storage',
              'Sync works between tabs on this browser; there is no remote server or cross-device sync',
              'Workspace snapshot sync is last-write-wins; a CRDT or operation log is the next step for concurrent remote editing',
              'Task attachments store file names and sizes, not uploaded contents',
              'Browser notifications are opt-in and best-effort without a push service',
              'The natural-language task parser is transparent rules, not an AI model',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-ink">
            <GitBranch className="size-4 text-info" aria-hidden="true" />
            Designed to extend
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-faint">
            {[
              'CollaborationProvider interface: replace LocalBroadcastProvider with a WebSocket, Hocuspocus, Yjs network provider or hosted realtime service',
              'RemoteProviderConfig keeps auth tokens behind a trusted backend exchange — never in the client bundle',
              'Repository/service boundary around persistence makes a REST/GraphQL backend a contained change',
              'Optional AI provider interface can add summaries or task drafting server-side without faking intelligence in the browser',
              'Strict domain models and Zod import schemas keep future migrations safe',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-info" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="surface-card flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent-ink">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink">Frontend-only does not mean fake</h2>
            <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-faint">
              Every visible button does something, every statistic comes from real state, and every limitation is labelled.
              The result is a project you can explain confidently in a frontend or full-stack interview without hand-waving.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link to="/app/settings?tab=data">
              <Globe2 className="size-3.5" aria-hidden="true" />
              Data & export
            </Link>
          </Button>
          <Button asChild size="sm">
            <a href="https://github.com/Aliahasan399/Frontend-Project-WorkNest" target="_blank" rel="noreferrer">
              <Sparkles className="size-3.5" aria-hidden="true" />
              View repository
            </a>
          </Button>
        </div>
      </section>
    </div>
  )
}
