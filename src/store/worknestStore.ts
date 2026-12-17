import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { WorkNestStore } from '@/store/types'
import { createSessionSlice } from '@/store/slices/sessionSlice'
import { createWorkspaceSlice } from '@/store/slices/workspaceSlice'
import { createTaskSlice } from '@/store/slices/taskSlice'
import { createContentSlice } from '@/store/slices/contentSlice'
import { createProductivitySlice } from '@/store/slices/productivitySlice'

/**
 * Single application store built from focused slices. Components select only the
 * data they need; persistence and tab sync subscribe to `state.data` outside React.
 */
export const useWorkNestStore = create<WorkNestStore>()(
  immer((...args) => ({
    ...createSessionSlice(...args),
    ...createWorkspaceSlice(...args),
    ...createTaskSlice(...args),
    ...createContentSlice(...args),
    ...createProductivitySlice(...args),
  })),
)
