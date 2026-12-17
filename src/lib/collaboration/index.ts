import { LocalBroadcastProvider } from '@/lib/collaboration/localProvider'
import type { CollaborationProvider } from '@/lib/collaboration/provider'

let provider: CollaborationProvider | null = null

/** One provider per tab; `connect` is idempotent so strict-mode remounts do not duplicate listeners. */
export function getCollaborationProvider(): CollaborationProvider {
  if (!provider) provider = new LocalBroadcastProvider('primary')
  return provider
}

export function resetCollaborationProviderForTests(): void {
  provider?.disconnect()
  provider = null
}

export { LocalBroadcastProvider } from '@/lib/collaboration/localProvider'
export type {
  CollaborationHandlers,
  CollaborationProvider,
  RemoteProviderConfig,
} from '@/lib/collaboration/provider'
