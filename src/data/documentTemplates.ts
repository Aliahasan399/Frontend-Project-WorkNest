import type { JSONContent } from '@tiptap/core'
import { buildDocument, type RichTextBlock } from '@/lib/content/richText'

export interface DocumentTemplate {
  id: string
  name: string
  description: string
  category: string
  accent: string
  build: () => JSONContent
}

const meetingNotes = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Meeting notes' },
    { type: 'paragraph', text: 'Use this page to keep decisions, context and follow-ups in one place.' },
    { type: 'heading', level: 3, text: 'Details' },
    { type: 'taskList', items: [{ text: 'Date: ' }, { text: 'Attendees: ' }, { text: 'Facilitator: ' }] },
    { type: 'heading', level: 3, text: 'Context' },
    { type: 'paragraph', text: 'What are we here to decide or unblock?' },
    { type: 'heading', level: 3, text: 'Discussion' },
    { type: 'bulletList', items: ['Key point one', 'Key point two', 'Open question'] },
    { type: 'heading', level: 3, text: 'Decisions' },
    { type: 'blockquote', text: 'Write the decision in a sentence someone can act on next week.' },
    { type: 'heading', level: 3, text: 'Follow-ups' },
    { type: 'taskList', items: [{ text: 'Assign an owner to each next step' }] },
  )

const projectRequirements = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Project requirements' },
    { type: 'paragraph', text: 'A shared definition of the problem, the people it serves and what done looks like.' },
    { type: 'heading', level: 3, text: 'Problem statement' },
    { type: 'paragraph', text: 'Describe the current experience and why it falls short.' },
    { type: 'heading', level: 3, text: 'Goals' },
    { type: 'bulletList', items: ['Primary outcome', 'Secondary outcome'] },
    { type: 'heading', level: 3, text: 'Non-goals' },
    { type: 'bulletList', items: ['What are we deliberately leaving out of this release?'] },
    { type: 'heading', level: 3, text: 'User stories' },
    { type: 'taskList', items: [{ text: 'As a user, I can… so that…' }] },
    { type: 'heading', level: 3, text: 'Acceptance criteria' },
    { type: 'taskList', items: [{ text: 'The primary flow works on desktop and mobile' }, { text: 'Empty and error states are useful' }] },
    { type: 'heading', level: 3, text: 'Open questions' },
    { type: 'table', rows: [['Question', 'Owner', 'Needed by'], ['', '', ''], ['', '', '']] },
  )

const technicalDocs = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Technical documentation' },
    { type: 'paragraph', text: 'Explain how this part of the system works and what a new maintainer needs to know.' },
    { type: 'heading', level: 3, text: 'Overview' },
    { type: 'paragraph', text: 'What does this module own, and what does it explicitly not own?' },
    { type: 'heading', level: 3, text: 'Getting started' },
    { type: 'codeBlock', language: 'bash', text: 'npm install\nnpm run dev' },
    { type: 'heading', level: 3, text: 'Configuration' },
    { type: 'table', rows: [['Option', 'Default', 'Purpose'], ['', '', ''], ['', '', '']] },
    { type: 'heading', level: 3, text: 'Architecture notes' },
    { type: 'bulletList', items: ['Key module and its responsibility', 'Important data flow', 'Failure modes and recovery'] },
    { type: 'heading', level: 3, text: 'Operational notes' },
    { type: 'blockquote', text: 'Document the non-obvious constraint future-you will forget.' },
  )

const studyNotes = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Study notes' },
    { type: 'paragraph', text: 'Turn passive reading into questions, examples and a short recall check.' },
    { type: 'heading', level: 3, text: 'Big idea' },
    { type: 'paragraph', text: 'Summarise the topic in two or three sentences.' },
    { type: 'heading', level: 3, text: 'Key concepts' },
    { type: 'bulletList', items: ['Concept + a plain-language definition', 'Why it matters', 'A concrete example'] },
    { type: 'heading', level: 3, text: 'Worked example' },
    { type: 'codeBlock', language: 'text', text: 'Walk through one example step by step.' },
    { type: 'heading', level: 3, text: 'Recall check' },
    { type: 'taskList', items: [{ text: 'Explain the idea without looking at the notes' }, { text: 'Solve one practice question' }, { text: 'Write down what is still fuzzy' }] },
  )

const dailyJournal = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Daily journal' },
    { type: 'paragraph', text: 'A short, honest check-in. Three lines are enough.' },
    { type: 'heading', level: 3, text: 'One thing that matters today' },
    { type: 'paragraph', text: 'Write the outcome you would be glad to finish.' },
    { type: 'heading', level: 3, text: 'Notes from the day' },
    { type: 'taskList', items: [{ text: 'What moved forward?' }, { text: 'What got in the way?' }] },
    { type: 'heading', level: 3, text: 'Gratitude / win' },
    { type: 'blockquote', text: 'Notice one thing that went better than expected.' },
    { type: 'heading', level: 3, text: 'Tomorrow' },
    { type: 'paragraph', text: 'Leave a small, clear starting point for tomorrow morning.' },
  )

const researchNotes = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Research notes' },
    { type: 'paragraph', text: 'Keep sources, observations and your own interpretation clearly separated.' },
    { type: 'heading', level: 3, text: 'Research question' },
    { type: 'paragraph', text: 'What specifically are we trying to learn?' },
    { type: 'heading', level: 3, text: 'Sources' },
    { type: 'orderedList', items: ['Author, year — title and where to find it'] },
    { type: 'heading', level: 3, text: 'Findings' },
    { type: 'table', rows: [['Finding', 'Source', 'Confidence'], ['', '', '']] },
    { type: 'heading', level: 3, text: 'Interpretation' },
    { type: 'blockquote', text: 'Separate what the source says from what you think it means.' },
    { type: 'heading', level: 3, text: 'Next steps' },
    { type: 'taskList', items: [{ text: 'Follow up on the biggest gap' }] },
  )

const interviewPrep = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Interview preparation' },
    { type: 'paragraph', text: 'Prepare stories and trade-offs, not memorised answers.' },
    { type: 'heading', level: 3, text: 'Role snapshot' },
    { type: 'bulletList', items: ['Team and product', 'Core responsibilities', 'What success looks like in the first 90 days'] },
    { type: 'heading', level: 3, text: 'Project stories' },
    { type: 'taskList', items: [{ text: 'Situation, decision, trade-off, result' }, { text: 'A bug I diagnosed and prevented from returning' }, { text: 'A disagreement about approach and how we resolved it' }] },
    { type: 'heading', level: 3, text: 'Frontend deep dives' },
    { type: 'bulletList', items: ['State ownership and derived state', 'Rendering performance in a large list', 'Keyboard and screen-reader support', 'Offline persistence and conflict trade-offs'] },
    { type: 'heading', level: 3, text: 'Questions to ask' },
    { type: 'orderedList', items: ['How does the team decide what not to build?', 'What does a thoughtful code review look like here?', 'Where is the biggest source of frontend friction today?'] },
  )

const designDoc = (): JSONContent =>
  buildDocument(
    { type: 'heading', level: 2, text: 'Software engineering design document' },
    { type: 'paragraph', text: 'A concise record of the problem, chosen approach and the trade-offs behind it.' },
    { type: 'heading', level: 3, text: 'Context' },
    { type: 'paragraph', text: 'What is true today, and why is a change worth making now?' },
    { type: 'heading', level: 3, text: 'Goals and non-goals' },
    { type: 'taskList', items: [{ text: 'Goal: ' }, { text: 'Non-goal: ' }] },
    { type: 'heading', level: 3, text: 'Proposed design' },
    { type: 'orderedList', items: ['Data model and source of truth', 'State transitions', 'Persistence and failure handling', 'UI boundaries and ownership'] },
    { type: 'heading', level: 3, text: 'Alternatives considered' },
    { type: 'table', rows: [['Option', 'Pros', 'Cons'], ['Chosen approach', '', ''], ['Alternative', '', '']] },
    { type: 'heading', level: 3, text: 'Risks and mitigations' },
    { type: 'bulletList', items: ['What could break at scale or on a slow device?', 'How will we detect it?', 'What is the rollback path?'] },
    { type: 'heading', level: 3, text: 'Decision' },
    { type: 'blockquote', text: 'State the decision and the date it was agreed.' },
  )

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'doc-meeting',
    name: 'Meeting notes',
    description: 'Context, discussion, decisions and follow-ups with owners.',
    category: 'Team collaboration',
    accent: '#2f7d9a',
    build: meetingNotes,
  },
  {
    id: 'doc-requirements',
    name: 'Project requirements',
    description: 'Problem, goals, stories and acceptance criteria.',
    category: 'Project management',
    accent: '#3558c7',
    build: projectRequirements,
  },
  {
    id: 'doc-technical',
    name: 'Technical documentation',
    description: 'A maintainable reference for a module or service.',
    category: 'Software development',
    accent: '#7b4d8e',
    build: technicalDocs,
  },
  {
    id: 'doc-study',
    name: 'Study notes',
    description: 'Big ideas, examples and an active recall check.',
    category: 'Education',
    accent: '#1b7a67',
    build: studyNotes,
  },
  {
    id: 'doc-journal',
    name: 'Daily journal',
    description: 'A short reflection and a clear start for tomorrow.',
    category: 'Personal productivity',
    accent: '#b07a18',
    build: dailyJournal,
  },
  {
    id: 'doc-research',
    name: 'Research notes',
    description: 'Sources, findings and interpretation kept separate.',
    category: 'Education',
    accent: '#bd5631',
    build: researchNotes,
  },
  {
    id: 'doc-interview',
    name: 'Interview preparation',
    description: 'Stories, technical talking points and questions to ask.',
    category: 'Personal productivity',
    accent: '#1b7a67',
    build: interviewPrep,
  },
  {
    id: 'doc-design',
    name: 'Engineering design document',
    description: 'A decision record with alternatives, risks and mitigations.',
    category: 'Software development',
    accent: '#3558c7',
    build: designDoc,
  },
]

export function getDocumentTemplate(id: string): DocumentTemplate | undefined {
  return DOCUMENT_TEMPLATES.find((template) => template.id === id)
}

export function blockSummary(blocks: RichTextBlock[]): JSONContent {
  return buildDocument(...blocks)
}
