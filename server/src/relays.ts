import type { Filter } from 'nostr-tools/filter'
import { SimplePool } from 'nostr-tools/pool'
import { finalizeEvent, type NostrEvent } from 'nostr-tools/pure'
import { normalizeBlossomUrl } from './blossom.js'
import { normalizeRelayUrl } from './nostr.js'

export const METADATA_KIND = 0
export const FOLLOW_LIST_KIND = 3
export const RELAY_LIST_KIND = 10002
export const DM_RELAY_LIST_KIND = 10050
export const BLOSSOM_SERVER_LIST_KIND = 10063
// Inbox servers BUD.
export const BLOSSOM_INBOX_LIST_KIND = 11708
const QUERY_TIMEOUT_MS = 5000
const PUBLISH_TIMEOUT_MS = 10000
// A list is written by whoever holds the recipient key: cap how many relays or
// servers one recipient makes us contact.
const MAX_URLS = 8
// Bounds what the inbox cache holds for one key.
const MAX_LANGUAGES = 8
const LANGUAGE_TAG = /^[a-z]{2,8}(-[a-z\d]{1,8})*$/i
const INBOX_KEPT_MS = 5 * 60_000
// A key without inbox relays may publish them any moment, its first mail waiting for them.
const EMPTY_INBOX_KEPT_MS = 60_000
const INBOX_CACHE_LIMIT = 10_000
// Relays cap the authors of a filter and the events of an answer.
const AUTHORS_PER_QUERY = 100
// A relay writes its reasons, which go to the logs.
const MAX_REASON_CHARS = 200
// NIP-01 prefixes. Not `invalid:`, which may be about the random date of a wrap: the next attempt has another.
const LASTING_REFUSAL = /^(restricted|blocked):/

// Where a pubkey receives: its DM relays (kind 10050), else its NIP-65 read
// relays (kind 10002), and the Blossom servers that take the blobs sent to it,
// its inbox servers (kind 11708) or else its own (kind 10063).
export interface Inbox {
  relays: string[]
  blossomServers: string[]
  inboxServers: string[]
  // NIP-24: the languages of its profile (kind 0), in order of preference.
  languages: string[]
}

export interface Refusal {
  relay: string
  // What the relay answered, or why it could not be reached.
  reason: string
}

export interface PublishResult {
  accepted: string[]
  refused: Refusal[]
}

export interface RelayNetwork {
  // Lists the pubkey does not publish come back empty.
  findInbox(pubkey: string): Promise<Inbox>
  // How many of these followers follow each pubkey, or null when no follow list was found.
  countFollowers(pubkeys: string[], followers: string[]): Promise<Map<string, number> | null>
  // `authKey` answers NIP-42 challenges.
  publish(relays: string[], event: NostrEvent, authKey: Uint8Array): Promise<PublishResult>
}

export class NostrRelayNetwork implements RelayNetwork {
  private readonly pool = new SimplePool()
  private readonly cachedInbox = cachedInboxLookup((pubkey) => this.lookUpInbox(pubkey))

  // The indexer relays are read on every lookup, as an admin may change them.
  constructor(private readonly indexerRelays: () => string[]) {}

  findInbox(pubkey: string): Promise<Inbox> {
    return this.cachedInbox(pubkey)
  }

  private async lookUpInbox(pubkey: string): Promise<Inbox> {
    const lists = await this.query(this.indexerRelays(), {
      kinds: [METADATA_KIND, RELAY_LIST_KIND, DM_RELAY_LIST_KIND, BLOSSOM_SERVER_LIST_KIND, BLOSSOM_INBOX_LIST_KIND],
      authors: [pubkey],
    })

    // NIP-65: a pubkey publishes its lists on its write relays.
    const relayList = latest(lists, RELAY_LIST_KIND, pubkey)
    if (relayList) {
      const fromWriteRelays = await this.query(writeRelaysOf(relayList), {
        kinds: [METADATA_KIND, DM_RELAY_LIST_KIND, BLOSSOM_SERVER_LIST_KIND, BLOSSOM_INBOX_LIST_KIND],
        authors: [pubkey],
      })
      lists.push(...fromWriteRelays)
    }

    return inboxOf(lists, pubkey)
  }

  async countFollowers(pubkeys: string[], followers: string[]): Promise<Map<string, number> | null> {
    const batches: string[][] = []
    for (let start = 0; start < followers.length; start += AUTHORS_PER_QUERY) {
      batches.push(followers.slice(start, start + AUTHORS_PER_QUERY))
    }
    const lists = await Promise.all(
      batches.map((authors) => this.query(this.indexerRelays(), { kinds: [FOLLOW_LIST_KIND], authors })),
    )
    return followersIn(lists.flat(), pubkeys, followers)
  }

  async publish(relays: string[], event: NostrEvent, authKey: Uint8Array): Promise<PublishResult> {
    const results = await Promise.allSettled(
      this.pool.publish(relays, event, {
        maxWait: PUBLISH_TIMEOUT_MS,
        onauth: async (template) => finalizeEvent(template, authKey),
      }),
    )
    return {
      accepted: relays.filter((_, index) => results[index].status === 'fulfilled'),
      refused: relays.flatMap((relay, index) => {
        const result = results[index]
        return result.status === 'rejected' ? [{ relay, reason: reasonOf(result.reason) }] : []
      }),
    }
  }

  close(): void {
    this.pool.destroy()
  }

  private async query(relays: string[], filter: Filter): Promise<NostrEvent[]> {
    return relays.length ? this.pool.querySync(relays, filter, { maxWait: QUERY_TIMEOUT_MS }) : []
  }
}

function reasonOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, MAX_REASON_CHARS)
}

// Whether trying again is useless: every relay answered, and none will take the event later.
export function refusedForGood({ accepted, refused }: PublishResult): boolean {
  return !accepted.length && refused.length > 0 && refused.every(({ reason }) => LASTING_REFUSAL.test(reason))
}

// Each inbox is looked up once in a while, so that a sender naming the addresses of a key over and over, or
// random npub addresses, does not make the server query the relays each time.
export function cachedInboxLookup(
  lookUp: (pubkey: string) => Promise<Inbox>,
  now = Date.now,
): (pubkey: string) => Promise<Inbox> {
  const cache = new Map<string, { inbox: Promise<Inbox>; until: number }>()

  return (pubkey) => {
    const cached = cache.get(pubkey)
    if (cached && cached.until > now()) return cached.inbox

    const inbox = lookUp(pubkey)
    if (cache.size >= INBOX_CACHE_LIMIT) cache.clear()
    const entry = { inbox, until: now() + INBOX_KEPT_MS }
    cache.set(pubkey, entry)
    inbox.then(
      ({ relays }) => {
        if (!relays.length) entry.until = Math.min(entry.until, now() + EMPTY_INBOX_KEPT_MS)
      },
      () => cache.delete(pubkey),
    )
    return inbox
  }
}

// Relays may answer with events the filter did not ask for.
export function latest(events: NostrEvent[], kind: number, pubkey: string): NostrEvent | undefined {
  return events
    .filter((event) => event.kind === kind && event.pubkey === pubkey)
    .reduce<NostrEvent | undefined>(
      (best, event) => (!best || event.created_at > best.created_at ? event : best),
      undefined,
    )
}

export function followersIn(lists: NostrEvent[], pubkeys: string[], followers: string[]): Map<string, number> | null {
  const newest = new Map<string, NostrEvent>()
  for (const list of lists) {
    const known = newest.get(list.pubkey)
    if (list.kind === FOLLOW_LIST_KIND && (!known || list.created_at > known.created_at)) newest.set(list.pubkey, list)
  }

  const found = followers.flatMap((follower) => newest.get(follower) ?? [])
  if (!found.length) return null

  const counts = new Map(pubkeys.map((pubkey) => [pubkey, 0]))
  for (const { tags } of found) {
    for (const followed of new Set(tags.filter((tag) => tag[0] === 'p').map((tag) => tag[1]))) {
      const count = counts.get(followed)
      if (count !== undefined) counts.set(followed, count + 1)
    }
  }
  return counts
}

export function inboxOf(lists: NostrEvent[], pubkey: string): Inbox {
  const relayList = latest(lists, RELAY_LIST_KIND, pubkey)
  const dmList = latest(lists, DM_RELAY_LIST_KIND, pubkey)
  const serverList = latest(lists, BLOSSOM_SERVER_LIST_KIND, pubkey)
  const inboxList = latest(lists, BLOSSOM_INBOX_LIST_KIND, pubkey)
  const profile = latest(lists, METADATA_KIND, pubkey)
  const dmRelays = dmList ? dmRelaysOf(dmList) : []
  const readRelays = relayList ? readRelaysOf(relayList) : []
  const blossomServers = serverList ? blossomServersOf(serverList) : []
  const inboxServers = inboxList ? blossomServersOf(inboxList) : []
  return {
    relays: dmRelays.length ? dmRelays : readRelays,
    blossomServers,
    inboxServers: inboxServers.length ? inboxServers : blossomServers,
    languages: profile ? languagesOf(profile) : [],
  }
}

export function languagesOf(profile: NostrEvent): string[] {
  let languages: unknown
  try {
    languages = JSON.parse(profile.content).languages
  } catch {
    return []
  }
  if (!Array.isArray(languages)) return []
  return languages.filter((tag) => typeof tag === 'string' && LANGUAGE_TAG.test(tag)).slice(0, MAX_LANGUAGES)
}

export function dmRelaysOf(dmList: NostrEvent): string[] {
  return urlsOf(dmList, (tag) => tag[0] === 'relay', normalizeRelayUrl)
}

export function readRelaysOf(relayList: NostrEvent): string[] {
  return urlsOf(relayList, (tag) => tag[0] === 'r' && tag[2] !== 'write', normalizeRelayUrl)
}

export function writeRelaysOf(relayList: NostrEvent): string[] {
  return urlsOf(relayList, (tag) => tag[0] === 'r' && tag[2] !== 'read', normalizeRelayUrl)
}

export function blossomServersOf(serverList: NostrEvent): string[] {
  return urlsOf(serverList, (tag) => tag[0] === 'server', normalizeBlossomUrl)
}

function urlsOf(
  list: NostrEvent,
  keep: (tag: string[]) => boolean,
  normalize: (url: string) => string | null,
): string[] {
  const urls = list.tags
    .filter(keep)
    .map((tag) => (tag[1] ? normalize(tag[1]) : null))
    .filter((url) => url !== null)
  return [...new Set(urls)].slice(0, MAX_URLS)
}
