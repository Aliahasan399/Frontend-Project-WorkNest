import { useMemo } from 'react'
import { useWorkNestStore } from '@/store/worknestStore'
import type { Project, User, UserPreferences, Workspace } from '@/types/domain'
import { DEFAULT_PREFERENCES } from '@/lib/domain/constants'

export function useCurrentUser(): User | null {
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const users = useWorkNestStore((state) => state.data.users)
  return useMemo(() => users.find((user) => user.id === currentUserId) ?? null, [users, currentUserId])
}

export function useActiveWorkspace(): Workspace | null {
  const activeWorkspaceId = useWorkNestStore((state) => state.activeWorkspaceId)
  const workspaces = useWorkNestStore((state) => state.data.workspaces)
  return useMemo(
    () => workspaces.find((workspace) => workspace.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  )
}

export function useUserMap(): Map<string, User> {
  const users = useWorkNestStore((state) => state.data.users)
  return useMemo(() => new Map(users.map((user) => [user.id, user])), [users])
}

export function useWorkspaceProjects(workspaceId: string | null | undefined): Project[] {
  const projects = useWorkNestStore((state) => state.data.projects)
  return useMemo(
    () => (workspaceId ? projects.filter((project) => project.workspaceId === workspaceId) : []),
    [projects, workspaceId],
  )
}

export function usePreferences(): UserPreferences {
  const currentUserId = useWorkNestStore((state) => state.currentUserId)
  const preferencesByUser = useWorkNestStore((state) => state.preferencesByUser)
  if (!currentUserId) return DEFAULT_PREFERENCES
  return preferencesByUser[currentUserId] ?? DEFAULT_PREFERENCES
}
