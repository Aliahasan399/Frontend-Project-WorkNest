import type {
  AppData,
  CollaborationMode,
  CollaborationStatus,
  PeerPresence,
} from '@/types/domain'

export interface CollaborationHandlers {
  /** Returns the tab's current snapshot so a newly opened tab can catch up. */
  getSnapshot: () => AppData | null
  onSnapshot: (data: unknown) => void
  onPeers: (peers: PeerPresence[]) => void
  onStatus: (status: CollaborationStatus) => void
}

/**
 * Transport boundary for workspace collaboration.
 *
 * LocalBroadcastProvider is the only shipped implementation: it syncs same-origin
 * browser tabs over BroadcastChannel. A future remote provider (WebSocket,
 * Hocuspocus, Yjs network provider, Supabase Realtime, etc.) can implement this
 * same contract without touching UI components or the domain store.
 */
export interface CollaborationProvider {
  readonly mode: CollaborationMode
  readonly status: CollaborationStatus
  connect: (handlers: CollaborationHandlers) => void
  disconnect: () => void
  publishSnapshot: (data: AppData) => void
  publishPresence: (presence: Omit<PeerPresence, 'lastSeen' | 'peerId'>) => void
  requestSnapshot: (peerId?: string) => void
}

export interface RemoteProviderConfig {
  url: string
  room: string
  /** Tokens must come from a trusted backend or short-lived auth exchange, never a client bundle. */
  getAuthToken: () => Promise<string>
}
