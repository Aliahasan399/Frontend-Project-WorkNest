import type { CollaborationMode, CollaborationStatus, PeerPresence } from '@/types/domain'
import { createId } from '@/lib/utils'
import type { CollaborationHandlers, CollaborationProvider } from '@/lib/collaboration/provider'

type MessageKind = 'hello' | 'presence' | 'leave' | 'request-snapshot' | 'snapshot'

interface Envelope {
  kind: MessageKind
  from: string
  to?: string
  sentAt: number
  presence?: PeerPresence
  data?: unknown
}

const HEARTBEAT_MS = 4000
const PEER_TTL_MS = 14000

/**
 * Real local-tab collaboration over BroadcastChannel. Messages never leave the
 * browser: "connected" means another same-origin tab is reachable on this channel.
 */
export class LocalBroadcastProvider implements CollaborationProvider {
  readonly mode: CollaborationMode = 'local'
  readonly peerId = createId('peer')
  readonly channelName: string

  private channel: BroadcastChannel | null = null
  private handlers: CollaborationHandlers | null = null
  private statusValue: CollaborationStatus = 'connecting'
  private peers = new Map<string, PeerPresence>()
  private currentPresence: PeerPresence | null = null
  private heartbeat: number | null = null
  private hasRequestedInitialSnapshot = false
  private lastSnapshot: unknown = null

  constructor(room = 'default') {
    this.channelName = `worknest.collab.v1:${room}`
  }

  get status(): CollaborationStatus {
    return this.statusValue
  }

  connect(handlers: CollaborationHandlers): void {
    if (typeof window === 'undefined') return
    this.disconnect()
    this.handlers = handlers

    if (typeof BroadcastChannel === 'undefined') {
      this.setStatus('local-only')
      return
    }

    try {
      this.channel = new BroadcastChannel(this.channelName)
      this.channel.onmessage = (event: MessageEvent<Envelope>) => this.handleMessage(event.data)
      this.channel.onmessageerror = () => this.setStatus('error')
      this.setStatus('connected')
      this.post({ kind: 'hello', from: this.peerId, sentAt: Date.now() })
      this.heartbeat = window.setInterval(() => this.tick(), HEARTBEAT_MS)
    } catch {
      this.channel = null
      this.setStatus('local-only')
    }
  }

  disconnect(): void {
    if (this.heartbeat !== null) {
      window.clearInterval(this.heartbeat)
      this.heartbeat = null
    }
    if (this.channel) {
      this.post({ kind: 'leave', from: this.peerId, sentAt: Date.now() })
      this.channel.onmessage = null
      this.channel.close()
      this.channel = null
    }
    this.peers.clear()
    this.handlers = null
    this.hasRequestedInitialSnapshot = false
    this.lastSnapshot = null
    this.currentPresence = null
  }

  publishSnapshot(data: import('@/types/domain').AppData): void {
    this.lastSnapshot = data
    this.post({ kind: 'snapshot', from: this.peerId, sentAt: Date.now(), data })
  }

  publishPresence(presence: Omit<PeerPresence, 'lastSeen' | 'peerId'>): void {
    this.currentPresence = { ...presence, peerId: this.peerId, lastSeen: Date.now() }
    this.post({
      kind: 'presence',
      from: this.peerId,
      sentAt: Date.now(),
      presence: this.currentPresence,
    })
  }

  requestSnapshot(peerId?: string): void {
    this.post({ kind: 'request-snapshot', from: this.peerId, to: peerId, sentAt: Date.now() })
  }

  private setStatus(next: CollaborationStatus): void {
    this.statusValue = next
    this.handlers?.onStatus(next)
  }

  private post(message: Envelope): void {
    try {
      this.channel?.postMessage(message)
    } catch {
      this.setStatus('error')
    }
  }

  private emitPeers(): void {
    this.handlers?.onPeers([...this.peers.values()].sort((a, b) => a.peerId.localeCompare(b.peerId)))
  }

  private handleMessage(message: Envelope): void {
    if (!message || typeof message.from !== 'string' || message.from === this.peerId) return
    if (message.to && message.to !== this.peerId) return

    switch (message.kind) {
      case 'hello': {
        // Existing tabs answer with presence; the new tab then asks one peer for a snapshot.
        if (this.currentPresence) {
          this.post({
            kind: 'presence',
            from: this.peerId,
            to: message.from,
            sentAt: Date.now(),
            presence: this.currentPresence,
          })
        }
        break
      }
      case 'presence': {
        if (!message.presence) return
        const peer: PeerPresence = { ...message.presence, peerId: message.from, lastSeen: Date.now() }
        this.peers.set(message.from, peer)
        this.emitPeers()
        // Only a tab that has just announced itself should ask for an initial snapshot, and it
        // asks only in response to a presence message addressed to it. Existing tabs already
        // hold the live state and must never overwrite themselves from a newly opened tab.
        if (message.to === this.peerId && !this.hasRequestedInitialSnapshot) {
          this.hasRequestedInitialSnapshot = true
          this.requestSnapshot(message.from)
        }
        break
      }
      case 'request-snapshot': {
        const snapshot = this.lastSnapshot ?? this.handlers?.getSnapshot() ?? null
        if (snapshot) {
          this.lastSnapshot = snapshot
          this.post({
            kind: 'snapshot',
            from: this.peerId,
            to: message.from,
            sentAt: Date.now(),
            data: snapshot,
          })
        }
        break
      }
      case 'snapshot': {
        this.hasRequestedInitialSnapshot = true
        if (message.data !== undefined) this.handlers?.onSnapshot(message.data)
        break
      }
      case 'leave': {
        if (this.peers.delete(message.from)) this.emitPeers()
        break
      }
      default:
        break
    }
  }

  private tick(): void {
    if (this.currentPresence) {
      this.currentPresence = { ...this.currentPresence, lastSeen: Date.now() }
      this.post({
        kind: 'presence',
        from: this.peerId,
        sentAt: Date.now(),
        presence: this.currentPresence,
      })
    }
    const cutoff = Date.now() - PEER_TTL_MS
    let changed = false
    for (const [peerId, peer] of this.peers) {
      if (peer.lastSeen < cutoff) {
        this.peers.delete(peerId)
        changed = true
      }
    }
    if (changed) this.emitPeers()
  }
}
