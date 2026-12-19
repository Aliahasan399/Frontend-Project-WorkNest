import type { MindMapNode, MindMapTemplate } from '@/types/domain'
import { createId } from '@/lib/utils'

interface SeedNode {
  text: string
  description?: string
  color?: string
  children?: SeedNode[]
}

function buildTree(root: SeedNode): { rootId: string; nodes: MindMapNode[] } {
  const nodes: MindMapNode[] = []
  const rootId = createId('mm')
  const visit = (seed: SeedNode, parentId: string | null, isRoot = false) => {
    const id = isRoot ? rootId : createId('mm')
    nodes.push({
      id,
      parentId,
      text: seed.text,
      description: seed.description,
      color: seed.color ?? (isRoot ? '#1b7a67' : undefined),
    })
    for (const child of seed.children ?? []) visit(child, id)
  }
  visit(root, null, true)
  return { rootId, nodes }
}

const TEAL = '#1b7a67'
const COBALT = '#3558c7'
const EMBER = '#bd5631'
const PLUM = '#7b4d8e'
const AMBER = '#8f5f10'

const LEARNING_ROOT: SeedNode = {
  text: 'Frontend learning roadmap',
  description: 'A practical path from solid fundamentals to production-ready React engineering.',
  color: TEAL,
  children: [
    {
      text: 'Web foundations',
      description: 'Semantic HTML, modern CSS layout and the browser platform.',
      color: COBALT,
      children: [
        { text: 'Semantic HTML & a11y' },
        { text: 'Flexbox, grid, container queries' },
        { text: 'Fetch, events, storage APIs' },
      ],
    },
    {
      text: 'TypeScript',
      description: 'Types that make refactors safe without turning code into ceremony.',
      color: PLUM,
      children: [
        { text: 'Narrowing & generics' },
        { text: 'Discriminated unions' },
        { text: 'Modelling domain state' },
      ],
    },
    {
      text: 'React engineering',
      description: 'Components, state ownership, routing and rendering performance.',
      color: TEAL,
      children: [
        { text: 'Component composition' },
        { text: 'Derived state & selectors' },
        { text: 'Forms and async UI states' },
        { text: 'Profiling & code splitting' },
      ],
    },
    {
      text: 'Product craft',
      description: 'The details that make software feel considered.',
      color: AMBER,
      children: [
        { text: 'Interaction design' },
        { text: 'Accessibility reviews' },
        { text: 'Testing critical journeys' },
      ],
    },
    {
      text: 'Portfolio',
      color: EMBER,
      children: [
        { text: 'One deep case study' },
        { text: 'Readable commit history' },
        { text: 'Rehearse the architecture story' },
      ],
    },
  ],
}

const WEBSITE_ROOT: SeedNode = {
  text: 'Website architecture',
  description: 'How pages, data and shared UI fit together for a content-led product site.',
  color: COBALT,
  children: [
    {
      text: 'Routing',
      color: TEAL,
      children: [
        { text: 'Home & product tour' },
        { text: 'Pricing & FAQ' },
        { text: 'Docs / blog' },
        { text: '404 fallback' },
      ],
    },
    {
      text: 'Page sections',
      color: PLUM,
      children: [
        { text: 'Hero with real product visual' },
        { text: 'Social proof' },
        { text: 'Feature deep dives' },
        { text: 'Final call to action' },
      ],
    },
    {
      text: 'Content model',
      color: AMBER,
      children: [
        { text: 'Typed page schemas' },
        { text: 'Reusable blocks' },
        { text: 'SEO metadata' },
      ],
    },
    {
      text: 'Performance budget',
      color: EMBER,
      children: [
        { text: 'Optimised hero image' },
        { text: 'Lazy-load below-fold media' },
        { text: 'Measure Core Web Vitals' },
      ],
    },
  ],
}

const BUSINESS_ROOT: SeedNode = {
  text: 'Service business plan',
  description: 'A one-page plan for a small design and development studio.',
  color: EMBER,
  children: [
    {
      text: 'Problem',
      color: COBALT,
      children: [
        { text: 'Teams juggle five tools' },
        { text: 'Context disappears between them' },
      ],
    },
    {
      text: 'Offer',
      color: TEAL,
      children: [
        { text: 'Product strategy sprint' },
        { text: 'Design system setup' },
        { text: 'Frontend delivery' },
      ],
    },
    {
      text: 'Customers',
      color: PLUM,
      children: [
        { text: 'Seed-stage SaaS teams' },
        { text: 'Agencies with overflow work' },
        { text: 'Founders preparing a launch' },
      ],
    },
    {
      text: 'Economics',
      color: AMBER,
      children: [
        { text: 'Fixed-scope starter project' },
        { text: 'Monthly design partner retainer' },
        { text: 'Target: 12 billable days / month' },
      ],
    },
    {
      text: 'Growth',
      color: TEAL,
      children: [
        { text: 'Teardown articles' },
        { text: 'Referral partners' },
        { text: 'Open-source case studies' },
      ],
    },
  ],
}

const SDLC_ROOT: SeedNode = {
  text: 'Software development lifecycle',
  description: 'A lightweight rhythm for shipping useful increments without heavy ceremony.',
  color: PLUM,
  children: [
    {
      text: 'Discover',
      color: COBALT,
      children: [{ text: 'Interview users' }, { text: 'Define the problem' }, { text: 'Agree on success signals' }],
    },
    {
      text: 'Shape',
      color: TEAL,
      children: [{ text: 'User flows' }, { text: 'Technical spike' }, { text: 'Slice the first release' }],
    },
    {
      text: 'Build',
      color: TEAL,
      children: [{ text: 'Trunk-based commits' }, { text: 'Small pull requests' }, { text: 'Tests beside behaviour' }],
    },
    {
      text: 'Review',
      color: AMBER,
      children: [{ text: 'Design + accessibility pass' }, { text: 'Performance check' }, { text: 'Preview on real devices' }],
    },
    {
      text: 'Learn',
      color: EMBER,
      children: [{ text: 'Measure usage' }, { text: 'Retrospective notes' }, { text: 'Decide what to remove' }],
    },
  ],
}

const PROBLEM_ROOT: SeedNode = {
  text: 'Problem-solving framework',
  description: 'A calm sequence for turning a fuzzy problem into a decision you can defend.',
  color: TEAL,
  children: [
    {
      text: '1. Clarify',
      color: COBALT,
      children: [{ text: 'What is observed?' }, { text: 'Who is affected?' }, { text: 'What would better look like?' }],
    },
    {
      text: '2. Frame',
      color: PLUM,
      children: [{ text: 'List constraints' }, { text: 'Separate facts from assumptions' }, { text: 'Pick the key trade-off' }],
    },
    {
      text: '3. Explore',
      color: AMBER,
      children: [{ text: 'Generate three options' }, { text: 'Sketch the simplest test' }, { text: 'Look for reversible bets' }],
    },
    {
      text: '4. Decide',
      color: TEAL,
      children: [{ text: 'Choose and write down why' }, { text: 'Name what would change your mind' }],
    },
    {
      text: '5. Review',
      color: EMBER,
      children: [{ text: 'What happened?' }, { text: 'What did we learn?' }, { text: 'What changes next time?' }],
    },
  ],
}

export const MINDMAP_TEMPLATES: MindMapTemplate[] = [
  {
    id: 'mm-learning',
    name: 'Learning roadmap',
    description: 'A frontend study path from browser fundamentals to portfolio readiness.',
    category: 'Education',
    accent: TEAL,
    build: () => buildTree(LEARNING_ROOT),
  },
  {
    id: 'mm-website',
    name: 'Website architecture',
    description: 'Routes, sections, content model and a performance budget.',
    category: 'Software development',
    accent: COBALT,
    build: () => buildTree(WEBSITE_ROOT),
  },
  {
    id: 'mm-business',
    name: 'Business planning',
    description: 'Problem, offer, customer and economics on one page.',
    category: 'Project management',
    accent: EMBER,
    build: () => buildTree(BUSINESS_ROOT),
  },
  {
    id: 'mm-sdlc',
    name: 'Software development lifecycle',
    description: 'A practical rhythm from discovery through learning.',
    category: 'Software development',
    accent: PLUM,
    build: () => buildTree(SDLC_ROOT),
  },
  {
    id: 'mm-problem-solving',
    name: 'Problem-solving framework',
    description: 'Five steps for making and reviewing a well-reasoned decision.',
    category: 'Personal productivity',
    accent: TEAL,
    build: () => buildTree(PROBLEM_ROOT),
  },
]

export const BLANK_MINDMAP_NODES: SeedNode = {
  text: 'Central idea',
  description: 'Double-click a node or use the inspector to make it yours.',
  color: TEAL,
  children: [
    { text: 'First branch', children: [{ text: 'Add a detail' }] },
    { text: 'Second branch' },
    { text: 'Third branch' },
  ],
}

export function buildBlankMindMap(): { rootId: string; nodes: MindMapNode[] } {
  return buildTree(BLANK_MINDMAP_NODES)
}

export function getMindMapTemplate(id: string): MindMapTemplate | undefined {
  return MINDMAP_TEMPLATES.find((template) => template.id === id)
}
