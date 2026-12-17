import type { AppData } from '@/types/domain'
import type { WorkspaceBundle } from '@/lib/validation/schemas'
import { downloadTextFile, slugify } from '@/lib/utils'

export function createWorkspaceBundle(data: AppData, workspaceId: string): WorkspaceBundle | null {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) return null
  return {
    format: 'worknest.workspace',
    version: 1,
    exportedAt: new Date().toISOString(),
    workspace,
    projects: data.projects.filter((project) => project.workspaceId === workspaceId),
    tasks: data.tasks.filter((task) => task.workspaceId === workspaceId),
    documents: data.documents.filter((document) => document.workspaceId === workspaceId),
    whiteboards: data.whiteboards.filter((board) => board.workspaceId === workspaceId),
    mindMaps: data.mindMaps.filter((map) => map.workspaceId === workspaceId),
    events: data.events.filter((event) => event.workspaceId === workspaceId),
  }
}

export function exportWorkspaceBundle(data: AppData, workspaceId: string): WorkspaceBundle | null {
  const bundle = createWorkspaceBundle(data, workspaceId)
  if (!bundle) return null
  downloadTextFile(
    `${slugify(bundle.workspace.name) || 'worknest-workspace'}-workspace.json`,
    JSON.stringify(bundle, null, 2),
    'application/json;charset=utf-8',
  )
  return bundle
}
