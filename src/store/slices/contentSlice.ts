import type { JSONContent } from '@tiptap/core'
import type { BoardElement, Document, MindMap, MindMapNode, Whiteboard } from '@/types/domain'
import { buildDocument, richTextToPlainText } from '@/lib/content/richText'
import { getDocumentTemplate } from '@/data/documentTemplates'
import { getWhiteboardTemplate } from '@/data/whiteboardTemplates'
import { buildBlankMindMap, getMindMapTemplate } from '@/data/mindmapTemplates'
import { cloneElementsForCopy, createComment, getActor, notifyCommentAudience, recordActivity } from '@/store/mutators'
import { createId, nowIso } from '@/lib/utils'
import type { StoreSlice } from '@/store/types'

export interface CreateDocumentInput {
  title?: string
  folder?: string
  projectId?: string | null
  workspaceId?: string
  templateId?: string
  content?: JSONContent
}

export type DocumentPatch = Partial<
  Pick<Document, 'title' | 'content' | 'plainText' | 'folder' | 'projectId' | 'isFavorite'>
>

export interface CreateWhiteboardInput {
  title?: string
  description?: string
  projectId?: string | null
  workspaceId?: string
  templateId?: string
}

export type WhiteboardPatch = Partial<Pick<Whiteboard, 'title' | 'description' | 'elements' | 'projectId'>>

export interface CreateMindMapInput {
  title?: string
  description?: string
  projectId?: string | null
  workspaceId?: string
  templateId?: string
}

export type MindMapPatch = Partial<Pick<MindMap, 'title' | 'description' | 'projectId'>>
export type MindMapNodePatch = Partial<Pick<MindMapNode, 'text' | 'description' | 'color' | 'collapsed' | 'position'>>

export interface ContentSlice {
  createDocument: (input?: CreateDocumentInput) => string | null
  updateDocument: (documentId: string, patch: DocumentPatch, options?: { silent?: boolean }) => void
  duplicateDocument: (documentId: string) => string | null
  deleteDocument: (documentId: string) => Document | null
  restoreDocument: (document: Document) => void
  toggleDocumentFavorite: (documentId: string) => void
  addDocumentComment: (documentId: string, body: string, parentId?: string | null) => string | null
  updateDocumentComment: (documentId: string, commentId: string, body: string) => boolean
  deleteDocumentComment: (documentId: string, commentId: string) => boolean
  toggleDocumentCommentResolved: (documentId: string, commentId: string) => void

  createWhiteboard: (input?: CreateWhiteboardInput) => string | null
  updateWhiteboard: (boardId: string, patch: WhiteboardPatch, options?: { silent?: boolean }) => void
  duplicateWhiteboard: (boardId: string) => string | null
  deleteWhiteboard: (boardId: string) => Whiteboard | null
  restoreWhiteboard: (board: Whiteboard) => void

  createMindMap: (input?: CreateMindMapInput) => string | null
  updateMindMap: (mapId: string, patch: MindMapPatch) => void
  deleteMindMap: (mapId: string) => MindMap | null
  restoreMindMap: (map: MindMap) => void
  addMindMapNode: (mapId: string, parentId: string, text?: string) => string | null
  updateMindMapNode: (mapId: string, nodeId: string, patch: MindMapNodePatch) => void
  deleteMindMapNode: (mapId: string, nodeId: string) => boolean
  reparentMindMapNode: (mapId: string, nodeId: string, newParentId: string) => boolean
  resetMindMapLayout: (mapId: string) => void
}

export const createContentSlice: StoreSlice<ContentSlice> = (set, get) => ({
  createDocument: (input = {}) => {
    const state = get()
    const actor = getActor(state)
    const workspaceId = input.workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!workspace) return null
    const template = input.templateId ? getDocumentTemplate(input.templateId) : undefined
    const projectExists = input.projectId
      ? state.data.projects.some((project) => project.id === input.projectId && project.workspaceId === workspace.id)
      : false
    const content = template?.build() ?? input.content ?? buildDocument({ type: 'paragraph', text: '' })
    const plainText = richTextToPlainText(content)
    const documentId = createId('doc')
    const now = nowIso()
    const title = input.title?.trim() || template?.name || 'Untitled document'

    set((draft) => {
      draft.data.documents.push({
        id: documentId,
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        title,
        content,
        plainText,
        folder: input.folder?.trim() || template?.category || 'General',
        isFavorite: false,
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now,
        comments: [],
      })
      recordActivity(draft, {
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        actorId: actor.id,
        verb: 'created a document',
        entityType: 'document',
        entityId: documentId,
        entityTitle: title,
      })
    })
    return documentId
  },

  updateDocument: (documentId, patch, options = {}) => {
    const state = get()
    const actor = getActor(state)
    set((draft) => {
      const document = draft.data.documents.find((item) => item.id === documentId)
      if (!document) return
      let contentChanged = false
      let titleChanged = false
      const previousTitle = document.title
      if (patch.title !== undefined) {
        const nextTitle = patch.title.trim()
        if (nextTitle && nextTitle !== document.title) {
          document.title = nextTitle
          titleChanged = true
        }
      }
      if (patch.content !== undefined) {
        document.content = patch.content
        document.plainText = patch.plainText ?? richTextToPlainText(patch.content)
        contentChanged = true
      } else if (patch.plainText !== undefined) {
        document.plainText = patch.plainText
      }
      if (patch.folder !== undefined) {
        const folder = patch.folder.trim()
        if (folder) document.folder = folder
      }
      if (patch.projectId !== undefined) {
        const validProject = patch.projectId
          ? draft.data.projects.some(
              (project) => project.id === patch.projectId && project.workspaceId === document.workspaceId,
            )
          : false
        document.projectId = validProject ? (patch.projectId ?? null) : null
      }
      if (patch.isFavorite !== undefined) document.isFavorite = patch.isFavorite
      document.updatedBy = actor.id
      document.updatedAt = nowIso()

      if (!options.silent && (contentChanged || titleChanged)) {
        recordActivity(draft, {
          workspaceId: document.workspaceId,
          projectId: document.projectId,
          actorId: actor.id,
          verb: titleChanged && !contentChanged ? 'renamed a document to' : 'updated the document',
          entityType: 'document',
          entityId: document.id,
          entityTitle: titleChanged && !contentChanged ? document.title : titleChanged ? `${previousTitle} → ${document.title}` : document.title,
        })
      }
    })
  },

  duplicateDocument: (documentId) => {
    const state = get()
    const original = state.data.documents.find((item) => item.id === documentId)
    if (!original) return null
    const actor = getActor(state)
    const newId = createId('doc')
    const now = nowIso()
    set((draft) => {
      draft.data.documents.push({
        ...structuredClone(original),
        id: newId,
        title: `${original.title} (copy)`,
        isFavorite: false,
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now,
        comments: [],
      })
      recordActivity(draft, {
        workspaceId: original.workspaceId,
        projectId: original.projectId,
        actorId: actor.id,
        verb: 'duplicated the document',
        entityType: 'document',
        entityId: newId,
        entityTitle: `${original.title} (copy)`,
      })
    })
    return newId
  },

  deleteDocument: (documentId) => {
    const state = get()
    const document = state.data.documents.find((item) => item.id === documentId)
    if (!document) return null
    const actor = getActor(state)
    set((draft) => {
      draft.data.documents = draft.data.documents.filter((item) => item.id !== documentId)
      recordActivity(draft, {
        workspaceId: document.workspaceId,
        projectId: document.projectId,
        actorId: actor.id,
        verb: 'deleted the document',
        entityType: 'document',
        entityTitle: document.title,
      })
    })
    return structuredClone(document)
  },

  restoreDocument: (document) => {
    const state = get()
    if (state.data.documents.some((item) => item.id === document.id)) return
    if (!state.data.workspaces.some((item) => item.id === document.workspaceId)) return
    const actor = getActor(state)
    set((draft) => {
      draft.data.documents.push(structuredClone(document))
      recordActivity(draft, {
        workspaceId: document.workspaceId,
        projectId: document.projectId,
        actorId: actor.id,
        verb: 'restored the document',
        entityType: 'document',
        entityId: document.id,
        entityTitle: document.title,
      })
    })
  },

  toggleDocumentFavorite: (documentId) => {
    set((draft) => {
      const document = draft.data.documents.find((item) => item.id === documentId)
      if (document) document.isFavorite = !document.isFavorite
    })
  },

  addDocumentComment: (documentId, body, parentId = null) => {
    const text = body.trim()
    if (!text) return null
    const state = get()
    const document = state.data.documents.find((item) => item.id === documentId)
    if (!document) return null
    const actor = getActor(state)
    const commentId = createId('c')
    set((draft) => {
      const target = draft.data.documents.find((item) => item.id === documentId)
      if (!target) return
      const parent = parentId ? target.comments.find((comment) => comment.id === parentId) : null
      target.comments.push({
        ...createComment(draft, text, parent ? parent.id : null),
        id: commentId,
      })
      target.updatedAt = nowIso()
      recordActivity(draft, {
        workspaceId: target.workspaceId,
        projectId: target.projectId,
        actorId: actor.id,
        verb: 'commented on',
        entityType: 'document',
        entityId: target.id,
        entityTitle: target.title,
      })
      notifyCommentAudience(draft, {
        workspaceId: target.workspaceId,
        body: text,
        link: `/app/documents/${target.id}`,
        entityTitle: target.title,
        documentOwnerId: target.updatedBy,
      })
    })
    return commentId
  },

  updateDocumentComment: (documentId, commentId, body) => {
    const text = body.trim()
    if (!text) return false
    const actor = getActor(get())
    let updated = false
    set((draft) => {
      const document = draft.data.documents.find((item) => item.id === documentId)
      const comment = document?.comments.find((item) => item.id === commentId)
      if (!document || !comment || comment.authorId !== actor.id) return
      comment.body = text
      comment.updatedAt = nowIso()
      updated = true
    })
    return updated
  },

  deleteDocumentComment: (documentId, commentId) => {
    const actor = getActor(get())
    let deleted = false
    set((draft) => {
      const document = draft.data.documents.find((item) => item.id === documentId)
      const comment = document?.comments.find((item) => item.id === commentId)
      if (!document || !comment || comment.authorId !== actor.id) return
      document.comments = document.comments.filter((item) => item.id !== commentId && item.parentId !== commentId)
      deleted = true
    })
    return deleted
  },

  toggleDocumentCommentResolved: (documentId, commentId) => {
    set((draft) => {
      const document = draft.data.documents.find((item) => item.id === documentId)
      const comment = document?.comments.find((item) => item.id === commentId)
      if (!comment) return
      comment.resolved = !comment.resolved
    })
  },

  createWhiteboard: (input = {}) => {
    const state = get()
    const actor = getActor(state)
    const workspaceId = input.workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!workspace) return null
    const template = input.templateId ? getWhiteboardTemplate(input.templateId) : undefined
    const projectExists = input.projectId
      ? state.data.projects.some((project) => project.id === input.projectId && project.workspaceId === workspace.id)
      : false
    const boardId = createId('wb')
    const now = nowIso()
    const title = input.title?.trim() || template?.name || 'Untitled whiteboard'

    set((draft) => {
      draft.data.whiteboards.push({
        id: boardId,
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        title,
        description: input.description?.trim() || template?.description || '',
        templateId: template?.id,
        elements: template ? template.build() : [],
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      recordActivity(draft, {
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        actorId: actor.id,
        verb: 'created the whiteboard',
        entityType: 'whiteboard',
        entityId: boardId,
        entityTitle: title,
      })
    })
    return boardId
  },

  updateWhiteboard: (boardId, patch, options = {}) => {
    const state = get()
    const actor = getActor(state)
    set((draft) => {
      const board = draft.data.whiteboards.find((item) => item.id === boardId)
      if (!board) return
      const previousTitle = board.title
      let titleChanged = false
      if (patch.title !== undefined) {
        const title = patch.title.trim()
        if (title && title !== board.title) {
          board.title = title
          titleChanged = true
        }
      }
      if (patch.description !== undefined) board.description = patch.description.trim()
      if (patch.elements !== undefined) board.elements = patch.elements
      if (patch.projectId !== undefined) {
        const valid = patch.projectId
          ? draft.data.projects.some(
              (project) => project.id === patch.projectId && project.workspaceId === board.workspaceId,
            )
          : false
        board.projectId = valid ? (patch.projectId ?? null) : null
      }
      board.updatedBy = actor.id
      board.updatedAt = nowIso()
      if (!options.silent && titleChanged) {
        recordActivity(draft, {
          workspaceId: board.workspaceId,
          projectId: board.projectId,
          actorId: actor.id,
          verb: 'renamed a whiteboard from',
          entityType: 'whiteboard',
          entityId: board.id,
          entityTitle: `${previousTitle} to ${board.title}`,
        })
      } else if (!options.silent) {
        recordActivity(draft, {
          workspaceId: board.workspaceId,
          projectId: board.projectId,
          actorId: actor.id,
          verb: 'updated the whiteboard',
          entityType: 'whiteboard',
          entityId: board.id,
          entityTitle: board.title,
        })
      }
    })
  },

  duplicateWhiteboard: (boardId) => {
    const state = get()
    const original = state.data.whiteboards.find((item) => item.id === boardId)
    if (!original) return null
    const actor = getActor(state)
    const newId = createId('wb')
    const now = nowIso()
    set((draft) => {
      draft.data.whiteboards.push({
        ...structuredClone(original),
        id: newId,
        title: `${original.title} (copy)`,
        elements: cloneElementsForCopy(original.elements as BoardElement[]),
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      recordActivity(draft, {
        workspaceId: original.workspaceId,
        projectId: original.projectId,
        actorId: actor.id,
        verb: 'duplicated the whiteboard',
        entityType: 'whiteboard',
        entityId: newId,
        entityTitle: `${original.title} (copy)`,
      })
    })
    return newId
  },

  deleteWhiteboard: (boardId) => {
    const state = get()
    const board = state.data.whiteboards.find((item) => item.id === boardId)
    if (!board) return null
    const actor = getActor(state)
    set((draft) => {
      draft.data.whiteboards = draft.data.whiteboards.filter((item) => item.id !== boardId)
      recordActivity(draft, {
        workspaceId: board.workspaceId,
        projectId: board.projectId,
        actorId: actor.id,
        verb: 'deleted the whiteboard',
        entityType: 'whiteboard',
        entityTitle: board.title,
      })
    })
    return structuredClone(board)
  },

  restoreWhiteboard: (board) => {
    const state = get()
    if (state.data.whiteboards.some((item) => item.id === board.id)) return
    if (!state.data.workspaces.some((item) => item.id === board.workspaceId)) return
    const actor = getActor(state)
    set((draft) => {
      draft.data.whiteboards.push(structuredClone(board))
      recordActivity(draft, {
        workspaceId: board.workspaceId,
        projectId: board.projectId,
        actorId: actor.id,
        verb: 'restored the whiteboard',
        entityType: 'whiteboard',
        entityId: board.id,
        entityTitle: board.title,
      })
    })
  },

  createMindMap: (input = {}) => {
    const state = get()
    const actor = getActor(state)
    const workspaceId = input.workspaceId ?? state.activeWorkspaceId
    const workspace = state.data.workspaces.find((item) => item.id === workspaceId)
    if (!workspace) return null
    const template = input.templateId ? getMindMapTemplate(input.templateId) : undefined
    const built = template ? template.build() : buildBlankMindMap()
    const projectExists = input.projectId
      ? state.data.projects.some((project) => project.id === input.projectId && project.workspaceId === workspace.id)
      : false
    const mapId = createId('mm')
    const now = nowIso()
    const title = input.title?.trim() || template?.name || 'Untitled mind map'
    set((draft) => {
      draft.data.mindMaps.push({
        id: mapId,
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        title,
        description: input.description?.trim() || template?.description || '',
        rootId: built.rootId,
        nodes: built.nodes,
        templateId: template?.id,
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      recordActivity(draft, {
        workspaceId: workspace.id,
        projectId: projectExists ? (input.projectId ?? null) : null,
        actorId: actor.id,
        verb: 'created the mind map',
        entityType: 'mindmap',
        entityId: mapId,
        entityTitle: title,
      })
    })
    return mapId
  },

  updateMindMap: (mapId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const map = draft.data.mindMaps.find((item) => item.id === mapId)
      if (!map) return
      const previousTitle = map.title
      let renamed = false
      if (patch.title !== undefined) {
        const title = patch.title.trim()
        if (title && title !== map.title) {
          map.title = title
          renamed = true
        }
      }
      if (patch.description !== undefined) map.description = patch.description.trim()
      if (patch.projectId !== undefined) {
        const valid = patch.projectId
          ? draft.data.projects.some(
              (project) => project.id === patch.projectId && project.workspaceId === map.workspaceId,
            )
          : false
        map.projectId = valid ? (patch.projectId ?? null) : null
      }
      map.updatedBy = actor.id
      map.updatedAt = nowIso()
      if (renamed) {
        recordActivity(draft, {
          workspaceId: map.workspaceId,
          projectId: map.projectId,
          actorId: actor.id,
          verb: 'renamed a mind map from',
          entityType: 'mindmap',
          entityId: map.id,
          entityTitle: `${previousTitle} to ${map.title}`,
        })
      }
    })
  },

  deleteMindMap: (mapId) => {
    const state = get()
    const map = state.data.mindMaps.find((item) => item.id === mapId)
    if (!map) return null
    const actor = getActor(state)
    set((draft) => {
      draft.data.mindMaps = draft.data.mindMaps.filter((item) => item.id !== mapId)
      recordActivity(draft, {
        workspaceId: map.workspaceId,
        projectId: map.projectId,
        actorId: actor.id,
        verb: 'deleted the mind map',
        entityType: 'mindmap',
        entityTitle: map.title,
      })
    })
    return structuredClone(map)
  },

  restoreMindMap: (map) => {
    const state = get()
    if (state.data.mindMaps.some((item) => item.id === map.id)) return
    if (!state.data.workspaces.some((item) => item.id === map.workspaceId)) return
    const actor = getActor(state)
    set((draft) => {
      draft.data.mindMaps.push(structuredClone(map))
      recordActivity(draft, {
        workspaceId: map.workspaceId,
        projectId: map.projectId,
        actorId: actor.id,
        verb: 'restored the mind map',
        entityType: 'mindmap',
        entityId: map.id,
        entityTitle: map.title,
      })
    })
  },

  addMindMapNode: (mapId, parentId, text = 'New idea') => {
    const state = get()
    const map = state.data.mindMaps.find((item) => item.id === mapId)
    if (!map || !map.nodes.some((node) => node.id === parentId)) return null
    const actor = getActor(state)
    const nodeId = createId('mm')
    set((draft) => {
      const target = draft.data.mindMaps.find((item) => item.id === mapId)
      if (!target) return
      target.nodes.push({ id: nodeId, parentId, text: text.trim() || 'New idea' })
      const parent = target.nodes.find((node) => node.id === parentId)
      if (parent) parent.collapsed = false
      target.updatedBy = actor.id
      target.updatedAt = nowIso()
    })
    return nodeId
  },

  updateMindMapNode: (mapId, nodeId, patch) => {
    const actor = getActor(get())
    set((draft) => {
      const map = draft.data.mindMaps.find((item) => item.id === mapId)
      const node = map?.nodes.find((item) => item.id === nodeId)
      if (!map || !node) return
      if (patch.text !== undefined) {
        const next = patch.text.trim()
        if (next) node.text = next.slice(0, 300)
      }
      if (patch.description !== undefined) node.description = patch.description.trim().slice(0, 2000)
      if (patch.color !== undefined) node.color = patch.color
      if (patch.collapsed !== undefined) node.collapsed = patch.collapsed
      if (patch.position !== undefined) node.position = patch.position
      map.updatedBy = actor.id
      map.updatedAt = nowIso()
    })
  },

  deleteMindMapNode: (mapId, nodeId) => {
    const state = get()
    const map = state.data.mindMaps.find((item) => item.id === mapId)
    const node = map?.nodes.find((item) => item.id === nodeId)
    if (!map || !node || nodeId === map.rootId) return false
    const actor = getActor(state)
    set((draft) => {
      const target = draft.data.mindMaps.find((item) => item.id === mapId)
      if (!target) return
      const removing = target.nodes.find((item) => item.id === nodeId)
      if (!removing) return
      const newParentId = removing.parentId
      for (const child of target.nodes) {
        if (child.parentId === nodeId) {
          child.parentId = newParentId
          delete child.position
        }
      }
      target.nodes = target.nodes.filter((item) => item.id !== nodeId)
      target.updatedBy = actor.id
      target.updatedAt = nowIso()
    })
    return true
  },

  reparentMindMapNode: (mapId, nodeId, newParentId) => {
    const state = get()
    const map = state.data.mindMaps.find((item) => item.id === mapId)
    if (!map || nodeId === map.rootId || nodeId === newParentId) return false
    const node = map.nodes.find((item) => item.id === nodeId)
    const newParent = map.nodes.find((item) => item.id === newParentId)
    if (!node || !newParent) return false
    // Walk up from the proposed parent to make sure we are not creating a cycle.
    let cursor: MindMapNode | undefined = newParent
    const visited = new Set<string>()
    while (cursor) {
      if (cursor.id === nodeId) return false
      if (visited.has(cursor.id)) break
      visited.add(cursor.id)
      cursor = cursor.parentId ? map.nodes.find((item) => item.id === cursor?.parentId) : undefined
    }
    const actor = getActor(state)
    set((draft) => {
      const target = draft.data.mindMaps.find((item) => item.id === mapId)
      const targetNode = target?.nodes.find((item) => item.id === nodeId)
      const parent = target?.nodes.find((item) => item.id === newParentId)
      if (!target || !targetNode || !parent) return
      targetNode.parentId = newParentId
      parent.collapsed = false
      target.updatedBy = actor.id
      target.updatedAt = nowIso()
    })
    return true
  },

  resetMindMapLayout: (mapId) => {
    const actor = getActor(get())
    set((draft) => {
      const map = draft.data.mindMaps.find((item) => item.id === mapId)
      if (!map) return
      for (const node of map.nodes) delete node.position
      map.updatedBy = actor.id
      map.updatedAt = nowIso()
    })
  },
})
