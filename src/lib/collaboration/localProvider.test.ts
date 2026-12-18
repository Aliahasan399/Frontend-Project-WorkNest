import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocalBroadcastProvider } from '@/lib/collaboration/localProvider'
import type { AppData, PeerPresence } from '@/types/domain'

class FakeBroadcastChannel {
  static channels = new Map<string, Set<FakeBroadcastChannel>>()
  name: string
  onmessage: ((event: MessageEvent) => void) | null = null
  onmessageerror: (() => void) | null = null
  closed = false

  constructor(name: string) {
    this.name = name
    const set = FakeBroadcastChannel.channels.get(name) ?? new Set<FakeBroadcastChannel>()
    set.add(this)
    FakeBroadcastChannel.channels.set(name, set)
  }

  postMessage(data: unknown): void {
    if (this.closed) return
    const peers = FakeBroadcastChannel.channels.get(this.name) ?? new Set<FakeBroadcastChannel>()
    for (const peer of peers) {
      if (peer === this || peer.closed) continue
      peer.onmessage?.({ data: structuredClone(data) } as MessageEvent)
    }
  }

  close(): void {
    this.closed = true
    FakeBroadcastChannel.channels.get(this.name)?.delete(this)
  }
}

const presence = (userId: string, userName: string): Omit<PeerPresence, 'lastSeen' | 'peerId'> => ({
  userId,
  userName,
  userColor: '#1b7a67',
  page: '/app',
  boardId: null,
  cursor: null,
  selectedIds: [],
})

describe('LocalBroadcastProvider', () => {
  const originalBroadcastChannel = globalThis.BroadcastChannel
  const providers: LocalBroadcastProvider[] = []

  beforeEach(() => {
    FakeBroadcastChannel.channels.clear()
    globalThis.BroadcastChannel = FakeBroadcastChannel as unknown as typeof BroadcastChannel
  })

  afterEach(() => {
    for (const provider of providers.splice(0)) provider.disconnect()
    globalThis.BroadcastChannel = originalBroadcastChannel
    vi.useRealTimers()
  })

  function createProvider(room = 'test') {
    const provider = new LocalBroadcastProvider(room)
    providers.push(provider)
    return provider
  }

  it('connects tabs, exchanges presence, delivers a requested snapshot and removes a peer on leave', () => {
    const snapshot = { schemaVersion: 1, marker: 'snapshot-from-a' } as unknown as AppData
    const aPeers: PeerPresence[][] = []
    const bPeers: PeerPresence[][] = []
    const bSnapshots: unknown[] = []

    const a = createProvider()
    a.connect({
      getSnapshot: () => snapshot,
      onSnapshot: () => undefined,
      onPeers: (peers) => aPeers.push(peers),
      onStatus: () => undefined,
    })
    expect(a.status).toBe('connected')
    a.publishPresence(presence('u-alex', 'Alex Morgan'))

    const b = createProvider()
    b.connect({
      getSnapshot: () => snapshot,
      onSnapshot: (data) => bSnapshots.push(data),
      onPeers: (peers) => bPeers.push(peers),
      onStatus: () => undefined,
    })

    // The hello response triggers a presence message, then the new tab requests one snapshot.
    expect(bPeers.at(-1)?.map((peer) => peer.userId)).toEqual(['u-alex'])
    expect(bSnapshots).toEqual([snapshot])

    b.publishPresence(presence('u-sarah', 'Sarah Chen'))
    expect(aPeers.at(-1)?.map((peer) => peer.userId)).toEqual(['u-sarah'])

    b.disconnect()
    expect(aPeers.at(-1)).toEqual([])
  })

  it('expires peers whose heartbeat stops without a leave message', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-18T10:00:00.000Z'))
    const aPeers: PeerPresence[][] = []
    const a = createProvider()
    a.connect({
      getSnapshot: () => null,
      onSnapshot: () => undefined,
      onPeers: (peers) => aPeers.push(peers),
      onStatus: () => undefined,
    })
    a.publishPresence(presence('u-alex', 'Alex Morgan'))
    // Simulate a peer that only sends a presence message once and then disappears silently.
    const rawPeer = new FakeBroadcastChannel(a.channelName)
    rawPeer.postMessage({
      kind: 'presence',
      from: 'peer-silent',
      sentAt: Date.now(),
      presence: { ...presence('u-sam', 'Sam Silent'), peerId: 'peer-silent', lastSeen: Date.now() },
    })
    expect(aPeers.at(-1)?.map((peer) => peer.peerId)).toEqual(['peer-silent'])

    vi.advanceTimersByTime(16_500)
    expect(aPeers.at(-1)).toEqual([])
    rawPeer.close()
  })

  it('degrades to local-only mode when BroadcastChannel is unavailable', () => {
    globalThis.BroadcastChannel = undefined as unknown as typeof BroadcastChannel
    const statuses: string[] = []
    const provider = createProvider('unsupported')
    provider.connect({
      getSnapshot: () => null,
      onSnapshot: () => undefined,
      onPeers: () => undefined,
      onStatus: (status) => statuses.push(status),
    })
    expect(provider.status).toBe('local-only')
    expect(statuses).toEqual(['local-only'])
    provider.publishPresence(presence('u-alex', 'Alex Morgan'))
    provider.publishSnapshot({ schemaVersion: 1 } as never)
  })
})
