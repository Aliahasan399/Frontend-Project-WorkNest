import { create } from 'zustand'
import type { QuickCaptureType } from '@/types/domain'

interface UiState {
  commandOpen: boolean
  quickCaptureOpen: boolean
  quickCaptureType: QuickCaptureType
  notificationsOpen: boolean
  mobileNavOpen: boolean
  taskDetailId: string | null
  openCommand: () => void
  closeCommand: () => void
  setCommandOpen: (open: boolean) => void
  openQuickCapture: (type?: QuickCaptureType) => void
  closeQuickCapture: () => void
  setQuickCaptureOpen: (open: boolean) => void
  openNotifications: () => void
  setNotificationsOpen: (open: boolean) => void
  setMobileNavOpen: (open: boolean) => void
  openTask: (taskId: string) => void
  closeTask: () => void
}

/** Ephemeral UI state only: overlays and panels never enter IndexedDB. */
export const useUiStore = create<UiState>((set) => ({
  commandOpen: false,
  quickCaptureOpen: false,
  quickCaptureType: 'task',
  notificationsOpen: false,
  mobileNavOpen: false,
  taskDetailId: null,
  openCommand: () => set({ commandOpen: true }),
  closeCommand: () => set({ commandOpen: false }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  openQuickCapture: (type = 'task') => set({ quickCaptureOpen: true, quickCaptureType: type }),
  closeQuickCapture: () => set({ quickCaptureOpen: false }),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
  openNotifications: () => set({ notificationsOpen: true }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  openTask: (taskId) => set({ taskDetailId: taskId }),
  closeTask: () => set({ taskDetailId: null }),
}))
