import type { StateCreator } from 'zustand'
import type { SessionSlice } from '@/store/slices/sessionSlice'
import type { WorkspaceSlice } from '@/store/slices/workspaceSlice'
import type { TaskSlice } from '@/store/slices/taskSlice'
import type { ContentSlice } from '@/store/slices/contentSlice'
import type { ProductivitySlice } from '@/store/slices/productivitySlice'

export type WorkNestStore = SessionSlice & WorkspaceSlice & TaskSlice & ContentSlice & ProductivitySlice

export type StoreSlice<T> = StateCreator<WorkNestStore, [['zustand/immer', never]], [], T>
