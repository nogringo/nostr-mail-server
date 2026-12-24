import { normalizeAllowlistUrl } from './allowlist.js'
import { normalizeBlossomUrl } from './blossom.js'
import { normalizeHostname } from './domain.js'
import { normalizeRelayUrl, parsePubkey } from './nostr.js'
import { parseQuotas } from './quotas.js'
import type { DomainRepository, Quotas, ServerSettings, StoredSettings } from './types.js'

// RFC 5321 4.5.3.1.7: a server accepts messages of 64K octets at least.
const SMALLEST_SIZE_LIMIT = 64 * 1024
const LARGEST_SIZE_LIMIT = 1024 * 1024 * 1024
const LARGEST_STORAGE_LIMIT = 1024 * LARGEST_SIZE_LIMIT
const DNS_NAME = /^(?=.{1,200}$)[a-z0-9_-]+(\.[a-z0-9_-]+)+$/
const MAX_DNSBL_ZONES = 5
const MAX_REQUEST_WATCHERS = 10

const SIZE_SETTINGS = [
  ['maxReceivedMessageBytes', LARGEST_SIZE_LIMIT, 'invalid_max_received_message_bytes'],
  ['maxSentMessageBytes', LARGEST_SIZE_LIMIT, 'invalid_max_sent_message_bytes'],
  ['maxBlobStorageBytes', LARGEST_STORAGE_LIMIT, 'invalid_max_blob_storage_bytes'],
] as const

const URL_SETTINGS = [
  ['blossomServers', normalizeBlossomUrl, 'invalid_blossom_servers'],
  ['indexerRelays', normalizeRelayUrl, 'invalid_indexer_relays'],
] as const

// The quotas left out keep their value.
export type SettingsChanges = Partial<Omit<ServerSettings, 'quotas'>> & { quotas?: Partial<Quotas> }

// The settings the admins change from /admin, kept in memory: every change goes through `update`.
export class SettingsStore {
  constructor(
    private readonly repo: DomainRepository,
    private stored: StoredSettings,
  ) {}

  static async load(repo: DomainRepository): Promise<SettingsStore> {
    return new SettingsStore(repo, await repo.findSettings())
  }

  get current(): ServerSettings {
    const { domainRelay: _, domainBlossomServer: __, ...settings } = this.stored
    return settings
  }

  async update(changes: SettingsChanges): Promise<ServerSettings> {
    await this.store({ ...this.stored, ...changes, quotas: { ...this.stored.quotas, ...changes.quotas } })
    return this.current
  }

  // Makes the server's relay and Blossom server the ones the domain keys announce. Returns whether they
  // announced others.
  async announce(relay: string, blossomServer: string): Promise<boolean> {
    if (this.stored.domainRelay === relay && this.stored.domainBlossomServer === blossomServer) return false

    await this.store({ ...this.stored, domainRelay: relay, domainBlossomServer: blossomServer })
    return true
  }

  private async store(stored: StoredSettings): Promise<void> {
    await this.repo.updateSettings(stored)
    this.stored = stored
  }
}

// Returns the changes an admin asked for, or the error code of the first invalid one.
export function parseSettingsChanges(body: unknown): { changes: SettingsChanges } | { error: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { error: 'invalid_settings' }

  const input = body as Record<string, unknown>
  const changes: SettingsChanges = {}
  for (const [name, largest, error] of SIZE_SETTINGS) {
    if (!(name in input)) continue

    const bytes = input[name]
    if (typeof bytes !== 'number' || !Number.isInteger(bytes) || bytes < SMALLEST_SIZE_LIMIT || bytes > largest) {
      return { error }
    }
    changes[name] = bytes
  }
  for (const [name, normalize, error] of URL_SETTINGS) {
    if (!(name in input)) continue

    const value = input[name]
    const urls = Array.isArray(value) ? value.map((url) => (typeof url === 'string' ? normalize(url) : null)) : []
    if (!urls.length || urls.includes(null)) return { error }
    changes[name] = [...new Set(urls as string[])]
  }
  if ('dnsblZones' in input) {
    const zones = parseZones(input.dnsblZones)
    if (!zones) return { error: 'invalid_dnsbl_zones' }
    changes.dnsblZones = zones
  }
  if ('requestWatchers' in input) {
    const watchers = parseWatchers(input.requestWatchers)
    if (!watchers) return { error: 'invalid_request_watchers' }
    changes.requestWatchers = watchers
  }
  if ('allowlistUrl' in input) {
    const { allowlistUrl } = input
    const url = typeof allowlistUrl === 'string' ? normalizeAllowlistUrl(allowlistUrl) : null
    if (!url && allowlistUrl !== null) return { error: 'invalid_allowlist_url' }
    changes.allowlistUrl = url
  }
  if ('quotas' in input) {
    const quotas = parseQuotas(input.quotas)
    if (!quotas) return { error: 'invalid_quotas' }
    changes.quotas = quotas
  }

  return { changes }
}

// Each zone is queried for every client, so they are few. None turns the blocklists off.
function parseZones(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null

  const zones = value.map((zone) => (typeof zone === 'string' ? normalizeHostname(zone) : ''))
  if (zones.some((zone) => !DNS_NAME.test(zone))) return null

  const unique = [...new Set(zones)]
  return unique.length <= MAX_DNSBL_ZONES ? unique : null
}

// Each one gets its own email about every request, so they are few. None tells the admins only.
function parseWatchers(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null

  const watchers = [...new Set(value.map(parsePubkey))]
  return watchers.length <= MAX_REQUEST_WATCHERS && !watchers.includes(null) ? (watchers as string[]) : null
}
