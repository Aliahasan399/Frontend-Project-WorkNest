import type {
  BoardElement,
  CalendarEvent,
  Comment,
  Document,
  MindMap,
  Project,
  ProjectStatus,
  Subtask,
  Task,
  TaskHistoryEntry,
  Whiteboard,
  Workspace,
  WorkspaceIcon,
  WorkspaceMember,
  WorkspaceRole,
} from '@/types/domain'
import { getWorkspaceTemplate } from '@/data/workspaceTemplates'
import { parseWorkspaceBundle, type WorkspaceBundle } from '@/lib/validation/schemas'
import { cloneElementsForCopy, appendTemplateProject, getActor, recordActivity } from '@/store/mutators'
import { createId, nowIso } from '@/lib/utils'
import { loadSession, saveSession } from '@/lib/persistence/localState'
import type { StoreSlice } from '@/store/types'

export interface CreateWorkspaceInput {
  name: string
  description?: string
  color: string
  icon: WorkspaceIcon
  templateId?: string | null
}

export interface CreateProjectInput {
  name: string
  description?: string
  color: string
  priority: Project['priority']
  status?: ProjectStatus
  dueDate?: string | null
  memberIds?: string[]
  templateId?: string
  workspaceId?: string
}

export type ProjectPatch = Partial<
  Pick<Project, 'name' | 'description' | 'color' | 'priority' | 'status' | 'dueDate' | 'startDate' | 'memberIds'>
>

export type WorkspacePatch = Partial<Pick<Workspace, 'name' | 'description' | 'color' | 'icon'>>

export interface ProjectSnapshot {
  project: Project
  tasks: Task[]
  documents: Document[]
  whiteboards: Whiteboard[]
  mindMaps: MindMap[]
  events: CalendarEvent[]
}

export interface WorkspaceSlice {
  createWorkspace: (input: CreateWorkspaceInput) => string | null
  createWorkspaceFromTemplate: (templateId: string, name?: string) => string | null
  updateWorkspace: (workspaceId: string, patch: WorkspacePatch) => void
  deleteWorkspace: (workspaceId: string) => boolean
  addWorkspaceMember: (workspaceId: string, userId: string, role?: WorkspaceRole) => boolean
  updateWorkspaceMemberRole: (workspaceId: string, userId: string, role: WorkspaceRole) => void
  removeWorkspaceMember: (workspaceId: string, userId: string) => boolean
  createProject: (input: CreateProjectInput) => string | null
  createProjectFromTemplate: (templateId: string, workspaceId?: string) => string | null
  updateProject: (projectId: string, patch: ProjectPatch) => void
  deleteProject: (projectId: string) => ProjectSnapshot | null
  restoreProject: (snapshot: ProjectSnapshot) => void
  importWorkspaceBundle: (input: unknown) => string | null
}

function rememberActiveWorkspace(workspaceId: string): void {
  const session = loadSession()
  if (session) saveSession({ ...session, activeWorkspaceId: workspaceId })
}

function remapComments(comments: Comment[], actorId: string, validUserIds: Set<string>): { comments: Comment[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>()
  for (const comment of comments) idMap.set(comment.id, createId('c'))
  return {
    idMap,
    comments: comments.map((comment) => ({
      ...comment,
      id: idMap.get(comment.id) ?? createId('c'),
      authorId: validUserIds.has(comment.authorId) ? comment.authorId : actorId,
      parentId: comment.parentId ? (idMap.get(comment.parentId) ?? null) : null,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    })),
  }
}

export const createWorkspaceSlice: StoreSlice<WorkspaceSlice> = (set, get) => ({
  createWorkspace: (input) => {
    const name = input.name.trim()
    if (!name) return null
    const state = get()
    const actor = getActor(state)
    const template = input.templateId ? getWorkspaceTemplate(input.templateId) : undefined
    const workspaceId = createId('ws')
    const now = nowIso()

    set((draft) => {
      const workspace: Workspace = {
        id: workspaceId,
        name,
        description: input.description?.trim() ?? '',
        color: input.color,
        icon: input.icon,
        ownerId: actor.id,
        members: [{ userId: actor.id, role: 'Owner', joinedAt: now }],
        createdAt: now,
        updatedAt: now,
      }
      draft.data.workspaces.push(workspace)
      draft.activeWorkspaceId = workspaceId
      recordActivity(draft, {
        workspaceId,
        actorId: actor.id,
        verb: 'created the workspace',
        entityType: 'workspace',
        entityId: workspaceId,
        entityTitle: workspace.name,
      })
      if (template) {
        appendTemplateProject(draft, {
          workspaceId,
          template,
          actorId: actor.id,
          memberIds: [actor.id],
        })
      }
    })
    rememberActiveWorkspace(workspaceId)
    return workspaceId
  },

  createWorkspaceFromTemplate: (templateId, name) => {
    const template = getWorkspaceTemplate(templateId)
    if (!template) return null
    const state = get()
    const actor = getActor(state)
    const workspaceId = createId('ws')
    const now = nowIso()

    set((draft) => {
      const workspace: Workspace = {
        id: workspaceId,
        name: name?.trim() || template.name,
        description: template.description,
        color: template.color,
        icon: template.icon,
        ownerId: actor.id,
        members: [{ userId: actor.id, role: 'Owner', joinedAt: now }],
        createdAt: now,
        updatedAt: now,
      }
      draft.data.workspaces.push(workspace)
      draft.activeWorkspaceId = workspaceId
      recordActivity(draft, {
        workspaceId,
        actorId: actor.id,
        verb: 'created the workspace from the template',
        entityType: 'template',
        entityId: template.id,
        entityTitle: template.name,
      })
      appendTemplateProject(draft, {
        workspaceId,
        template,
        actorId: actor.id,
        memberIds: [actor.id],
      })
    })
    rememberActiveWorkspace(workspaceId)
    return workspaceId
  },

  updateWorkspace: (workspaceId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const workspace = draft.data.workspaces.find((item) => item.id === workspaceId)
      if (!workspace) return
      const previousName = workspace.name
      if (patch.name !== undefined) {
        const name = patch.name.trim()
        if (name) workspace.name = name
      }
      if (patch.description !== undefined) workspace.description = patch.description.trim()
      if (patch.color !== undefined) workspace.color = patch.color
      if (patch.icon !== undefined) workspace.icon = patch.icon
      workspace.updatedAt = nowIso()
      if (patch.name !== undefined && workspace.name !== previousName) {
        recordActivity(draft, {
          workspaceId,
          actorId: actor.id,
          verb: 'renamed the workspace to',
          entityType: 'workspace',
          entityId: workspaceId,
          entityTitle: workspace.name,
        })
      }
    })
  },

  deleteWorkspace: (workspaceId) => {
    const state = get()
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!workspace || state.data.workspaces.length <= 1) return false
    const actor = getActor(state)
    if (workspace.ownerId !== actor.id && !workspace.members.some((member) => member.userId === actor.id && member.role === 'Owner')) {
      return false
    }
    const remaining = state.data.workspaces.filter((item) => item.id !== workspaceId)
    const nextWorkspace =
      remaining.find((item) => item.members.some((member) => member.userId === actor.id)) ?? remaining[0]
    set((draft) => {
      draft.data.workspaces = draft.data.workspaces.filter((item) => item.id !== workspaceId)
      draft.data.projects = draft.data.projects.filter((item) => item.workspaceId !== workspaceId)
      draft.data.tasks = draft.data.tasks.filter((item) => item.workspaceId !== workspaceId)
      draft.data.documents = draft.data.documents.filter((item) => item.workspaceId !== workspaceId)
      draft.data.whiteboards = draft.data.whiteboards.filter((item) => item.workspaceId !== workspaceId)
      draft.data.mindMaps = draft.data.mindMaps.filter((item) => item.workspaceId !== workspaceId)
      draft.data.notifications = draft.data.notifications.filter((item) => item.workspaceId !== workspaceId)
      draft.data.activities = draft.data.activities.filter((item) => item.workspaceId !== workspaceId)
      draft.data.events = draft.data.events.filter((item) => item.workspaceId !== workspaceId)
      draft.data.habits = draft.data.habits.filter((item) => item.workspaceId !== workspaceId)
      draft.data.focusSessions = draft.data.focusSessions.filter(
        (item) => item.workspaceId !== workspaceId,
      )
      draft.data.captures = draft.data.captures.filter((item) => item.workspaceId !== workspaceId)
      if (draft.activeWorkspaceId === workspaceId) {
        draft.activeWorkspaceId = nextWorkspace?.id ?? remaining[0]?.id ?? null
      }
    })
    if (nextWorkspace) rememberActiveWorkspace(nextWorkspace.id)
    return true
  },

  addWorkspaceMember: (workspaceId, userId, role = 'Member') => {
    const state = get()
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    const user = state.data.users.find((item) => item.id === userId)
    if (!workspace || !user || workspace.members.some((member) => member.userId === userId)) return false
    const actor = getActor(state)
    set((draft) => {
      const target = draft.data.workspaces.find((item) => item.id === workspaceId)
      if (!target) return
      target.members.push({ userId, role, joinedAt: nowIso() })
      target.updatedAt = nowIso()
      recordActivity(draft, {
        workspaceId,
        actorId: actor.id,
        verb: 'added a member to',
        entityType: 'workspace',
        entityId: workspaceId,
        entityTitle: target.name,
      })
    })
    return true
  },

  updateWorkspaceMemberRole: (workspaceId, userId, role) => {
    set((draft) => {
      const workspace = draft.data.workspaces.find((item) => item.id === workspaceId)
      if (!workspace) return
      if (workspace.ownerId === userId && role !== 'Owner') return
      const member = workspace.members.find((item) => item.userId === userId)
      if (!member) return
      member.role = role
      workspace.updatedAt = nowIso()
    })
  },

  removeWorkspaceMember: (workspaceId, userId) => {
    const state = get()
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!workspace || workspace.ownerId === userId) return false
    const actor = getActor(state)
    if (actor.id === userId) return false
    set((draft) => {
      const target = draft.data.workspaces.find((item) => item.id === workspaceId)
      if (!target) return
      target.members = target.members.filter((member) => member.userId !== userId)
      target.updatedAt = nowIso()
      // Remove the person from project teams so assignment controls stay consistent.
      for (const project of draft.data.projects) {
        if (project.workspaceId === workspaceId) {
          project.memberIds = project.memberIds.filter((id) => id !== userId)
        }
      }
      recordActivity(draft, {
        workspaceId,
        actorId: actor.id,
        verb: 'removed a member from',
        entityType: 'workspace',
        entityId: workspaceId,
        entityTitle: target.name,
      })
    })
    return true
  },

  createProject: (input) => {
    const name = input.name.trim()
    const state = get()
    const actor = getActor(state)
    const workspaceId = input.workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!name || !workspace) return null
    const projectId = createId('p')
    const now = nowIso()
    const memberIds = (input.memberIds && input.memberIds.length > 0 ? input.memberIds : [actor.id]).filter(
      (userId) => workspace.members.some((member) => member.userId === userId),
    )
    if (!memberIds.includes(actor.id)) memberIds.unshift(actor.id)
    set((draft) => {
      draft.data.projects.push({
        id: projectId,
        workspaceId: workspace.id,
        name,
        description: input.description?.trim() ?? '',
        color: input.color,
        priority: input.priority,
        status: input.status ?? 'planning',
        dueDate: input.dueDate ?? null,
        startDate: now,
        memberIds,
        createdAt: now,
        updatedAt: now,
        templateId: input.templateId,
      })
      recordActivity(draft, {
        workspaceId: workspace.id,
        projectId,
        actorId: actor.id,
        verb: 'created the project',
        entityType: 'project',
        entityId: projectId,
        entityTitle: name,
      })
    })
    return projectId
  },

  createProjectFromTemplate: (templateId, workspaceId) => {
    const template = getWorkspaceTemplate(templateId)
    if (!template) return null
    const state = get()
    const actor = getActor(state)
    const targetWorkspaceId = workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === targetWorkspaceId)
    if (!workspace) return null
    const memberIds = workspace.members.map((member) => member.userId)
    let projectId: string | null = null
    set((draft) => {
      const result = appendTemplateProject(draft, {
        workspaceId: workspace.id,
        template,
        actorId: actor.id,
        memberIds,
      })
      projectId = result.projectId
      const target = draft.data.workspaces.find((item) => item.id === workspace.id)
      if (target) target.updatedAt = nowIso()
    })
    return projectId
  },

  updateProject: (projectId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const project = draft.data.projects.find((item) => item.id === projectId)
      if (!project) return
      const previousStatus = project.status
      const previousDue = project.dueDate
      const previousName = project.name
      if (patch.name !== undefined) {
        const nextName = patch.name.trim()
        if (nextName) project.name = nextName
      }
      if (patch.description !== undefined) project.description = patch.description.trim()
      if (patch.color !== undefined) project.color = patch.color
      if (patch.priority !== undefined) project.priority = patch.priority
      if (patch.status !== undefined) project.status = patch.status
      if (patch.dueDate !== undefined) project.dueDate = patch.dueDate
      if (patch.startDate !== undefined) project.startDate = patch.startDate
      if (patch.memberIds !== undefined) project.memberIds = patch.memberIds
      project.updatedAt = nowIso()

      if (patch.dueDate !== undefined && patch.dueDate !== previousDue) {
        recordActivity(draft, {
          workspaceId: project.workspaceId,
          projectId: project.id,
          actorId: actor.id,
          verb: 'changed the deadline for',
          entityType: 'project',
          entityId: project.id,
          entityTitle: project.name,
        })
      } else if (patch.status !== undefined && patch.status !== previousStatus) {
        recordActivity(draft, {
          workspaceId: project.workspaceId,
          projectId: project.id,
          actorId: actor.id,
          verb: 'moved the project to',
          entityType: 'project',
          entityId: project.id,
          entityTitle: `${project.name} · ${patch.status === 'at-risk' ? 'At risk' : patch.status[0].toUpperCase() + patch.status.slice(1)}`,
        })
      } else if (patch.name !== undefined && patch.name !== previousName) {
        recordActivity(draft, {
          workspaceId: project.workspaceId,
          projectId: project.id,
          actorId: actor.id,
          verb: 'renamed the project to',
          entityType: 'project',
          entityId: project.id,
          entityTitle: project.name,
        })
      }
    })
  },

  deleteProject: (projectId) => {
    const state = get()
    const project = state.data.projects.find((item) => item.id === projectId)
    if (!project) return null
    const snapshot: ProjectSnapshot = {
      project: structuredClone(project),
      tasks: structuredClone(state.data.tasks.filter((task) => task.projectId === projectId)),
      documents: structuredClone(state.data.documents.filter((document) => document.projectId === projectId)),
      whiteboards: structuredClone(state.data.whiteboards.filter((board) => board.projectId === projectId)),
      mindMaps: structuredClone(state.data.mindMaps.filter((map) => map.projectId === projectId)),
      events: structuredClone(state.data.events.filter((event) => event.projectId === projectId)),
    }
    const actor = getActor(state)
    set((draft) => {
      draft.data.projects = draft.data.projects.filter((item) => item.id !== projectId)
      draft.data.tasks = draft.data.tasks.filter((item) => item.projectId !== projectId)
      draft.data.documents = draft.data.documents.filter((item) => item.projectId !== projectId)
      draft.data.whiteboards = draft.data.whiteboards.filter((item) => item.projectId !== projectId)
      draft.data.mindMaps = draft.data.mindMaps.filter((item) => item.projectId !== projectId)
      draft.data.events = draft.data.events.filter((item) => item.projectId !== projectId)
      recordActivity(draft, {
        workspaceId: project.workspaceId,
        actorId: actor.id,
        verb: 'deleted the project',
        entityType: 'project',
        entityTitle: project.name,
      })
    })
    return snapshot
  },

  restoreProject: (snapshot) => {
    if (get().data.projects.some((project) => project.id === snapshot.project.id)) return
    const actor = getActor(get())
    set((draft) => {
      draft.data.projects.push(snapshot.project)
      draft.data.tasks.push(...snapshot.tasks)
      draft.data.documents.push(...snapshot.documents)
      draft.data.whiteboards.push(...snapshot.whiteboards)
      draft.data.mindMaps.push(...snapshot.mindMaps)
      draft.data.events.push(...snapshot.events)
      recordActivity(draft, {
        workspaceId: snapshot.project.workspaceId,
        projectId: snapshot.project.id,
        actorId: actor.id,
        verb: 'restored the project',
        entityType: 'project',
        entityId: snapshot.project.id,
        entityTitle: snapshot.project.name,
      })
    })
  },

  importWorkspaceBundle: (input) => {
    const parsed = parseWorkspaceBundle(input)
    if (!parsed.success || !parsed.data) return null
    const bundle: WorkspaceBundle = parsed.data
    const state = get()
    const actor = getActor(state)
    const validUserIds = new Set(state.data.users.map((user) => user.id))
    const now = nowIso()
    const newWorkspaceId = createId('ws')

    set((draft) => {
      const existingNames = new Set(draft.data.workspaces.map((workspace) => workspace.name.toLowerCase()))
      let baseName = bundle.workspace.name.trim() || 'Imported workspace'
      if (existingNames.has(baseName.toLowerCase())) baseName = `${baseName} (imported)`

      const importedMembers: WorkspaceMember[] = []
      const seenMembers = new Set<string>()
      for (const member of bundle.workspace.members) {
        if (!validUserIds.has(member.userId) || seenMembers.has(member.userId)) continue
        seenMembers.add(member.userId)
        importedMembers.push({
          userId: member.userId,
          role: member.userId === actor.id ? 'Owner' : member.role === 'Owner' ? 'Admin' : member.role,
          joinedAt: member.joinedAt,
        })
      }
      if (!seenMembers.has(actor.id)) {
        importedMembers.unshift({ userId: actor.id, role: 'Owner', joinedAt: now })
        seenMembers.add(actor.id)
      }

      const workspace: Workspace = {
        id: newWorkspaceId,
        name: baseName,
        description: bundle.workspace.description,
        color: bundle.workspace.color,
        icon: bundle.workspace.icon,
        ownerId: actor.id,
        members: importedMembers,
        createdAt: now,
        updatedAt: now,
      }
      draft.data.workspaces.push(workspace)

      const projectIdMap = new Map<string, string>()
      for (const project of bundle.projects) projectIdMap.set(project.id, createId('p'))
      const mappedProjects: Project[] = bundle.projects.map((project) => ({
        ...project,
        id: projectIdMap.get(project.id) ?? createId('p'),
        workspaceId: newWorkspaceId,
        memberIds: project.memberIds.filter((id) => importedMembers.some((member) => member.userId === id)),
      }))
      // Ensure the importing user belongs to every imported project team.
      for (const project of mappedProjects) {
        if (!project.memberIds.includes(actor.id)) project.memberIds.unshift(actor.id)
      }

      const taskIdMap = new Map<string, string>()
      for (const task of bundle.tasks) taskIdMap.set(task.id, createId('t'))
      const resourceIdMap = new Map<string, string>()
      for (const doc of bundle.documents) resourceIdMap.set(doc.id, createId('doc'))
      for (const board of bundle.whiteboards) resourceIdMap.set(board.id, createId('wb'))
      for (const map of bundle.mindMaps) resourceIdMap.set(map.id, createId('mm'))

      const mappedTasks: Task[] = bundle.tasks
        .filter((task) => projectIdMap.has(task.projectId))
        .map((task) => {
          const newTaskId = taskIdMap.get(task.id) ?? createId('t')
          const subtasks: Subtask[] = task.subtasks.map((subtask) => ({
            ...subtask,
            id: createId('s'),
          }))
          const remappedComments = remapComments(task.comments, actor.id, validUserIds)
          const history: TaskHistoryEntry[] = task.history.map((entry) => ({
            ...entry,
            id: createId('th'),
            actorId: validUserIds.has(entry.actorId) ? entry.actorId : actor.id,
          }))
          return {
            ...task,
            id: newTaskId,
            workspaceId: newWorkspaceId,
            projectId: projectIdMap.get(task.projectId) ?? task.projectId,
            assigneeIds: task.assigneeIds.filter((id) => seenMembers.has(id)),
            subtasks,
            comments: remappedComments.comments,
            history,
            attachments: task.attachments.map((attachment) => ({ ...attachment, id: createId('a') })),
            createdBy: validUserIds.has(task.createdBy) ? task.createdBy : actor.id,
          }
        })

      const mappedDocuments: Document[] = bundle.documents
        .filter((doc) => doc.projectId === null || projectIdMap.has(doc.projectId))
        .map((doc) => ({
          ...doc,
          id: resourceIdMap.get(doc.id) ?? createId('doc'),
          workspaceId: newWorkspaceId,
          projectId: doc.projectId ? (projectIdMap.get(doc.projectId) ?? null) : null,
          createdBy: validUserIds.has(doc.createdBy) ? doc.createdBy : actor.id,
          updatedBy: validUserIds.has(doc.updatedBy) ? doc.updatedBy : actor.id,
          comments: remapComments(doc.comments, actor.id, validUserIds).comments,
          content: structuredClone(doc.content),
        }))

      const mappedWhiteboards: Whiteboard[] = bundle.whiteboards
        .filter((board) => board.projectId === null || projectIdMap.has(board.projectId))
        .map((board) => ({
          ...board,
          id: resourceIdMap.get(board.id) ?? createId('wb'),
          workspaceId: newWorkspaceId,
          projectId: board.projectId ? (projectIdMap.get(board.projectId) ?? null) : null,
          createdBy: validUserIds.has(board.createdBy) ? board.createdBy : actor.id,
          updatedBy: validUserIds.has(board.updatedBy) ? board.updatedBy : actor.id,
          elements: cloneElementsForCopy(board.elements as BoardElement[]),
        }))

      const mappedMindMaps: MindMap[] = bundle.mindMaps
        .filter((map) => map.projectId === null || projectIdMap.has(map.projectId))
        .map((map) => {
          const nodeIdMap = new Map<string, string>()
          for (const node of map.nodes) nodeIdMap.set(node.id, createId('mm'))
          const nodes = map.nodes.map((node) => ({
            ...node,
            id: nodeIdMap.get(node.id) ?? createId('mm'),
            parentId: node.parentId ? (nodeIdMap.get(node.parentId) ?? null) : null,
          }))
          return {
            ...map,
            id: resourceIdMap.get(map.id) ?? createId('mm'),
            workspaceId: newWorkspaceId,
            projectId: map.projectId ? (projectIdMap.get(map.projectId) ?? null) : null,
            rootId: nodeIdMap.get(map.rootId) ?? nodes[0]?.id ?? createId('mm'),
            nodes,
            createdBy: validUserIds.has(map.createdBy) ? map.createdBy : actor.id,
            updatedBy: validUserIds.has(map.updatedBy) ? map.updatedBy : actor.id,
          }
        })

      const mappedEvents: CalendarEvent[] = bundle.events
        .filter((event) => event.projectId === null || projectIdMap.has(event.projectId))
        .map((event) => ({
          ...event,
          id: createId('ev'),
          workspaceId: newWorkspaceId,
          projectId: event.projectId ? (projectIdMap.get(event.projectId) ?? null) : null,
          createdBy: validUserIds.has(event.createdBy) ? event.createdBy : actor.id,
        }))

      draft.data.projects.push(...mappedProjects)
      draft.data.tasks.push(...mappedTasks)
      draft.data.documents.push(...mappedDocuments)
      draft.data.whiteboards.push(...mappedWhiteboards)
      draft.data.mindMaps.push(...mappedMindMaps)
      draft.data.events.push(...mappedEvents)
      draft.activeWorkspaceId = newWorkspaceId
      recordActivity(draft, {
        workspaceId: newWorkspaceId,
        actorId: actor.id,
        verb: 'imported the workspace from a backup of',
        entityType: 'workspace',
        entityId: newWorkspaceId,
        entityTitle: baseName,
      })
    })
    rememberActiveWorkspace(newWorkspaceId)
    return newWorkspaceId
  },
})
