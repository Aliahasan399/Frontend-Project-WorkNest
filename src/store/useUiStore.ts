import { create } from 'zustand'
import type { QuickCaptureType } from '@/types/domain'

interface UiState {
  commandOpen: boolean
  /** Sticky once the palette has been opened so its lazy chunk stays mounted for closing animations. */
  commandMounted: boolean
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
  commandMounted: false,
  quickCaptureOpen: false,
  quickCaptureType: 'task',
  notificationsOpen: false,
  mobileNavOpen: false,
  taskDetailId: null,
  openCommand: () => set({ commandOpen: true, commandMounted: true }),
  closeCommand: () => set({ commandOpen: false }),
  setCommandOpen: (open) => set((state) => ({ commandOpen: open, commandMounted: state.commandMounted || open })),
  openQuickCapture: (type = 'task') => set({ quickCaptureOpen: true, quickCaptureType: type }),
  closeQuickCapture: () => set({ quickCaptureOpen: false }),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
  openNotifications: () => set({ notificationsOpen: true }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  openTask: (taskId) => set({ taskDetailId: taskId }),
  closeTask: () => set({ taskDetailId: null }),
}))
