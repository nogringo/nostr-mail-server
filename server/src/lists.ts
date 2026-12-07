import { finalizeEvent, type NostrEvent } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import {
  BLOSSOM_INBOX_LIST_KIND,
  BLOSSOM_SERVER_LIST_KIND,
  DM_RELAY_LIST_KIND,
  RELAY_LIST_KIND,
  type RelayNetwork,
} from './relays.js'
import type { ApiConfig, Domain, DomainRepository, ServerSettings } from './types.js'

// What the domain keys announce, the server's relay and Blossom endpoint, and
// the indexers their lists go to.
export interface ListsTargets {
  relay: string
  blossomServer: string
  indexerRelays: string[]
}

export function listsTargets(
  config: Pick<ApiConfig, 'relayUrl' | 'blossomUrl'>,
  settings: ServerSettings,
): ListsTargets {
  return { relay: config.relayUrl, blossomServer: config.blossomUrl, indexerRelays: settings.indexerRelays }
}

// What clients read about a domain key: its relays (NIP-65), its DM relays
// (NIP-17) where they send the mail it relays, and its inbox servers (inbox
// servers BUD) where they upload the blobs of that mail, or its Blossom servers
// (BUD-03) for the clients that know no inbox server. The server's relay only
// takes mail, so it is a read relay alone.
export function domainLists(
  domainKey: Uint8Array,
  { relay, blossomServer }: Pick<ListsTargets, 'relay' | 'blossomServer'>,
  createdAt: number,
): NostrEvent[] {
  const lists: [number, string[]][] = [
    [RELAY_LIST_KIND, ['r', relay, 'read']],
    [DM_RELAY_LIST_KIND, ['relay', relay]],
    [BLOSSOM_SERVER_LIST_KIND, ['server', blossomServer]],
    [BLOSSOM_INBOX_LIST_KIND, ['server', blossomServer]],
  ]
  return lists.map(([kind, tag]) => finalizeEvent({ kind, created_at: createdAt, content: '', tags: [tag] }, domainKey))
}

// Publishes the lists on the indexers. Returns whether every list was accepted
// by at least one relay.
export async function publishDomainLists(
  network: RelayNetwork,
  domain: Pick<Domain, 'bridgePrivateKey'>,
  targets: ListsTargets,
): Promise<boolean> {
  const domainKey = hexToBytes(domain.bridgePrivateKey)
  const lists = domainLists(domainKey, targets, Math.floor(Date.now() / 1000))
  const accepted = await Promise.all(lists.map((list) => network.publish(targets.indexerRelays, list, domainKey)))
  return accepted.every((relays) => relays.length > 0)
}

// Every verified domain key publishes its lists again. Returns the domains whose lists did not go out.
export async function publishEveryDomainLists(
  repo: DomainRepository,
  network: RelayNetwork,
  targets: ListsTargets,
): Promise<string[]> {
  const failed: string[] = []
  for (const domain of await repo.listVerifiedDomains()) {
    if (!(await publishDomainLists(network, domain, targets))) failed.push(domain.domain)
  }
  return failed
}
