import type { BoardElement, WhiteboardTemplate } from '@/types/domain'
import {
  createPen,
  createSegment,
  createShape,
  createSticky,
  createTextElement,
} from '@/lib/domain/board'
import { STICKY_COLORS } from '@/lib/domain/constants'

const C = {
  butter: STICKY_COLORS[0].value,
  peach: STICKY_COLORS[1].value,
  rose: STICKY_COLORS[2].value,
  lilac: STICKY_COLORS[3].value,
  sky: STICKY_COLORS[4].value,
  mint: STICKY_COLORS[5].value,
  paper: STICKY_COLORS[6].value,
}

const INK = '#18221e'
const TEAL = '#1b7a67'
const COBALT = '#3558c7'
const EMBER = '#bd5631'
const PLUM = '#7b4d8e'

function connect(from: BoardElement, to: BoardElement, color = TEAL): BoardElement {
  const segment = createSegment(
    'arrow',
    { x: from.x + from.width / 2, y: from.y + from.height / 2 },
    { x: to.x + to.width / 2, y: to.y + to.height / 2 },
    { stroke: color, strokeWidth: 2.5 },
  )
  return { ...segment, fromId: from.id, toId: to.id }
}

function buildBrainstorming(): BoardElement[] {
  const title = createTextElement(80, 34, 'How might we make teamwork feel lighter?', COBALT)
  title.width = 700
  title.height = 78
  title.fontSize = 28
  const prompt = createSticky(80, 120, 'Start with the messy version. Quantity first, polish later.', C.paper)
  const ideaA = createSticky(340, 130, 'One shared home for tasks, notes and sketches', C.mint)
  const ideaB = createSticky(600, 116, 'Fewer status meetings — more visible progress', C.sky)
  const ideaC = createSticky(310, 330, 'Capture ideas in five seconds, organise them later', C.butter)
  const ideaD = createSticky(560, 350, 'Quiet focus hours protected by the whole team', C.rose)
  const ideaE = createSticky(820, 260, 'Celebrate finished work, not busywork', C.lilac)
  const cluster = createShape('ellipse', 280, 90, 520, 420, {
    stroke: COBALT,
    fill: 'transparent',
    strokeWidth: 1.5,
    rotation: -2,
  })
  const underline = createPen(
    [
      { x: 84, y: 86 },
      { x: 180, y: 82 },
      { x: 300, y: 88 },
      { x: 400, y: 84 },
      { x: 520, y: 87 },
    ],
    COBALT,
    2,
  )
  return [
    cluster,
    title,
    underline,
    prompt,
    ideaA,
    ideaB,
    ideaC,
    ideaD,
    ideaE,
    connect(prompt, ideaA, COBALT),
    connect(ideaA, ideaC, COBALT),
    connect(ideaB, ideaE, COBALT),
  ]
}

function buildMindMap(): BoardElement[] {
  const center = createShape('ellipse', 390, 280, 220, 110, {
    text: 'WorkNest',
    stroke: TEAL,
    fill: C.mint,
    strokeWidth: 2.5,
    fontSize: 22,
  })
  const branch1 = createSticky(60, 120, 'Plan\nProjects, priorities and clear outcomes', C.sky)
  const branch2 = createSticky(90, 420, 'Make\nDocs, boards and diagrams in one place', C.butter)
  const branch3 = createSticky(690, 100, 'Focus\nTimers, habits and a realistic day', C.rose)
  const branch4 = createSticky(730, 430, 'Share\nComments, presence and lightweight updates', C.lilac)
  const tiny1 = createSticky(-50, 10, 'Templates that turn a blank page into a starting point', C.paper)
  const tiny2 = createSticky(650, 620, 'Async by default, live when it helps', C.paper)
  return [
    branch1,
    branch2,
    branch3,
    branch4,
    tiny1,
    tiny2,
    center,
    connect(center, branch1, TEAL),
    connect(center, branch2, TEAL),
    connect(center, branch3, TEAL),
    connect(center, branch4, TEAL),
    connect(branch1, tiny1, '#98a09b'),
    connect(branch4, tiny2, '#98a09b'),
  ]
}

function buildWeeklyPlanning(): BoardElement[] {
  const title = createTextElement(70, 30, 'My week, on purpose', INK)
  title.fontSize = 26
  const days: Array<[string, string, string]> = [
    ['Monday', 'Set the week’s one big outcome', C.sky],
    ['Tuesday', 'Deep work on the hardest task', C.mint],
    ['Wednesday', 'Review, unblock and communicate', C.butter],
    ['Thursday', 'Ship something visible', C.peach],
    ['Friday', 'Reflect, tidy up and plan lightly', C.lilac],
  ]
  const elements: BoardElement[] = [title]
  days.forEach(([day, focus, color], index) => {
    const x = 70 + index * 225
    const label = createTextElement(x, 112, day, INK)
    label.width = 190
    label.fontSize = 18
    label.height = 30
    const divider = createSegment('line', { x, y: 150 }, { x: x + 180, y: 150 }, { stroke: '#c9c4b8', strokeWidth: 2 })
    const note = createSticky(x, 176, focus, color)
    note.width = 180
    note.height = 150
    const small = createSticky(x, 360, index % 2 === 0 ? 'Add one small win' : 'Protect a quiet block', C.paper)
    small.width = 180
    small.height = 112
    elements.push(label, divider, note, small)
  })
  return elements
}

function buildSoftwareArchitecture(): BoardElement[] {
  const title = createTextElement(70, 24, 'Collaboration service — sketch', INK)
  title.fontSize = 26
  const browser = createShape('rect', 60, 290, 190, 92, {
    text: 'WorkNest web app',
    stroke: COBALT,
    fill: '#eef2fd',
    strokeWidth: 2.2,
    fontSize: 16,
  })
  const local = createShape('rect', 310, 130, 210, 92, {
    text: 'Local provider',
    stroke: TEAL,
    fill: '#e5f3ee',
    strokeWidth: 2.2,
    fontSize: 16,
  })
  const gateway = createShape('rect', 310, 300, 210, 92, {
    text: 'Remote sync gateway',
    stroke: '#98a09b',
    fill: '#f5f2ea',
    strokeWidth: 2,
    fontSize: 16,
  })
  const store = createShape('rect', 590, 120, 200, 90, {
    text: 'IndexedDB',
    stroke: PLUM,
    fill: '#f2e9f6',
    strokeWidth: 2.2,
    fontSize: 16,
  })
  const channel = createShape('rect', 590, 250, 200, 90, {
    text: 'BroadcastChannel',
    stroke: PLUM,
    fill: '#f2e9f6',
    strokeWidth: 2.2,
    fontSize: 16,
  })
  const remote = createShape('rect', 590, 400, 200, 90, {
    text: 'Yjs / WebSocket\n(future)',
    stroke: '#98a09b',
    fill: '#f5f2ea',
    strokeWidth: 2,
    fontSize: 16,
  })
  const note1 = createSticky(70, 100, 'Same browser tabs share data and presence instantly.', C.butter)
  const note2 = createSticky(840, 300, 'Remote sync sits behind the same provider contract.', C.sky)
  return [
    title,
    browser,
    local,
    gateway,
    store,
    channel,
    remote,
    note1,
    note2,
    connect(browser, local, COBALT),
    connect(local, store, TEAL),
    connect(local, channel, TEAL),
    connect(browser, gateway, '#98a09b'),
    connect(gateway, remote, '#98a09b'),
    connect(gateway, channel, '#98a09b'),
  ]
}

function buildUserJourney(): BoardElement[] {
  const title = createTextElement(70, 28, 'First-week experience', INK)
  title.fontSize = 26
  const stages: Array<[string, string, string]> = [
    ['Discover', 'A teammate shares a board', C.sky],
    ['Join', 'Open the link, no setup', C.mint],
    ['First value', 'Add a sticky and see it sync', C.butter],
    ['Habit', 'Return to My Day each morning', C.peach],
    ['Advocate', 'Invite the next project', C.rose],
  ]
  const elements: BoardElement[] = [title]
  stages.forEach(([stage, note, color], index) => {
    const x = 70 + index * 245
    const node = createShape('rect', x, 120, 190, 72, {
      text: stage,
      stroke: TEAL,
      fill: '#ffffff',
      strokeWidth: 2,
      fontSize: 17,
    })
    const sticky = createSticky(x, 260, note, color)
    sticky.width = 190
    sticky.height = 128
    const feeling = createTextElement(x, 430, ['Curious', 'Cautiously hopeful', 'Delighted', 'In control', 'Proud'][index], INK)
    feeling.width = 180
    feeling.fontSize = 15
    feeling.height = 26
    elements.push(node, sticky, feeling)
    if (index > 0) {
      const previous = elements.filter((el) => el.type === 'rect').at(-2)
      if (previous) elements.push(connect(previous, node, TEAL))
    }
  })
  elements.push(
    createSegment('line', { x: 70, y: 228 }, { x: 1230, y: 228 }, { stroke: '#c9c4b8', strokeWidth: 1.5 }),
  )
  return elements
}

function buildRetrospective(): BoardElement[] {
  const title = createTextElement(70, 28, 'Sprint retrospective', INK)
  title.fontSize = 26
  const columns: Array<[string, string, string[]]> = [
    ['Keep', TEAL, ['Pairing on tricky bugs', 'Short daily check-ins', 'Demo at the end']],
    ['Stop', EMBER, ['Last-minute scope changes', 'Silent blockers', 'Meetings without notes']],
    ['Try', COBALT, ['Design critique on Tuesday', 'One no-meeting afternoon', 'Write decisions down']],
  ]
  const elements: BoardElement[] = [title]
  columns.forEach(([headingText, color, notes], columnIndex) => {
    const x = 70 + columnIndex * 360
    const headingNode = createTextElement(x, 110, headingText, color)
    headingNode.fontSize = 22
    headingNode.width = 180
    headingNode.height = 32
    const frame = createShape('rect', x - 16, 96, 312, 470, {
      stroke: color,
      fill: 'transparent',
      strokeWidth: 1.5,
      rotation: 0,
    })
    elements.push(frame, headingNode)
    notes.forEach((note, noteIndex) => {
      const sticky = createSticky(x + (noteIndex % 2) * 18, 166 + noteIndex * 124, note, C.paper)
      sticky.width = 220
      sticky.height = 104
      elements.push(sticky)
    })
  })
  return elements
}

function buildStudyPlanning(): BoardElement[] {
  const title = createTextElement(70, 28, 'Study plan — two focused weeks', INK)
  title.fontSize = 26
  const subjects: Array<[string, string, string]> = [
    ['Data structures', 'Graphs, heaps and revision cards', C.mint],
    ['Databases', 'Normalisation + query practice', C.sky],
    ['Networks', 'Subnetting drills twice a week', C.butter],
    ['Project', 'Ship the literature review draft', C.peach],
  ]
  const elements: BoardElement[] = [title]
  subjects.forEach(([subject, note, color], index) => {
    const y = 110 + index * 130
    const label = createShape('rect', 70, y, 200, 82, {
      text: subject,
      stroke: COBALT,
      fill: '#ffffff',
      strokeWidth: 2,
      fontSize: 16,
    })
    const sticky = createSticky(340, y - 10, note, color)
    sticky.height = 104
    sticky.width = 220
    const time = createTextElement(620, y + 24, `${index % 2 === 0 ? 'Mon / Wed' : 'Tue / Thu'} · 45 min`, INK)
    time.fontSize = 15
    time.width = 220
    time.height = 28
    elements.push(label, sticky, time, connect(label, sticky, COBALT))
  })
  const marginNote = createSticky(880, 120, 'Friday: review mistakes, not just notes.', C.lilac)
  elements.push(marginNote)
  return elements
}

export const WHITEBOARD_TEMPLATES: WhiteboardTemplate[] = [
  {
    id: 'wb-brainstorm',
    name: 'Brainstorming',
    description: 'A loose cluster of prompts and ideas for divergent thinking.',
    category: 'Brainstorming',
    accent: '#3558c7',
    build: buildBrainstorming,
  },
  {
    id: 'wb-mind-map',
    name: 'Mind map starter',
    description: 'A central theme with four branches and room to expand.',
    category: 'Brainstorming',
    accent: '#1b7a67',
    build: buildMindMap,
  },
  {
    id: 'wb-weekly-planning',
    name: 'Weekly planning',
    description: 'Five day columns with one focus and one small win per day.',
    category: 'Personal productivity',
    accent: '#8f5f10',
    build: buildWeeklyPlanning,
  },
  {
    id: 'wb-architecture',
    name: 'Software architecture',
    description: 'Sketch the data flow from browser storage to a future sync service.',
    category: 'Software development',
    accent: '#7b4d8e',
    build: buildSoftwareArchitecture,
  },
  {
    id: 'wb-user-journey',
    name: 'User journey',
    description: 'Map stages, user notes and feelings across the first week.',
    category: 'Team collaboration',
    accent: '#2f7d9a',
    build: buildUserJourney,
  },
  {
    id: 'wb-retro',
    name: 'Project retrospective',
    description: 'Keep, stop and try columns ready for a team retro.',
    category: 'Project management',
    accent: '#bd5631',
    build: buildRetrospective,
  },
  {
    id: 'wb-study-planning',
    name: 'Study planning',
    description: 'Break subjects into topics, sessions and a weekly review.',
    category: 'Education',
    accent: '#1b7a67',
    build: buildStudyPlanning,
  },
]

export function getWhiteboardTemplate(id: string): WhiteboardTemplate | undefined {
  return WHITEBOARD_TEMPLATES.find((template) => template.id === id)
}
