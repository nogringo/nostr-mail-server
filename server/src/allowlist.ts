import { readLimited } from './blossom.js'
import { isPublicHostname } from './domain.js'
import { parsePubkey } from './nostr.js'
import type { SettingsStore } from './settings.js'
import type { DomainRepository } from './types.js'

const READ_TIMEOUT_MS = 15_000
// About 250,000 keys in hex.
const MAX_LIST_BYTES = 16 * 1024 * 1024

// Returns the keys of the list, one at least, or throws.
export type AllowlistReader = (url: string) => Promise<string[]>

export interface AllowlistLogger {
  info(details: object, message: string): void
  error(details: object, message: string): void
}

export function normalizeAllowlistUrl(value: string): string | null {
  const url = URL.parse(value.trim())
  return url?.protocol === 'https:' && isPublicHostname(url.hostname) ? url.href : null
}

export const fetchAllowlist: AllowlistReader = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const body = await readLimited(response, MAX_LIST_BYTES)
  if (!body) throw new Error('The list is empty or too large')
  const pubkeys = parseAllowlist(body.toString('utf8'))
  if (!pubkeys.length) throw new Error('The list names no key')
  return pubkeys
}

// One key per line, in hex or npub. Any other line is left out.
export function parseAllowlist(text: string): string[] {
  const pubkeys = text
    .split('\n')
    .map(parsePubkey)
    .filter((pubkey) => pubkey !== null)
  return [...new Set(pubkeys)]
}

// The keys read last stay while the list cannot be read.
export async function refreshAllowlist(
  repo: DomainRepository,
  settings: SettingsStore,
  logger: AllowlistLogger,
  read: AllowlistReader = fetchAllowlist,
): Promise<void> {
  const { allowlistUrl } = settings.current
  if (!allowlistUrl) return

  try {
    const pubkeys = await read(allowlistUrl)
    await repo.replaceListedKeys(allowlistUrl, pubkeys)
    logger.info({ allowlistUrl, keys: pubkeys.length }, 'Read the allowlist')
  } catch (error) {
    const { message, cause } = error as Error
    const reason = cause instanceof Error ? cause.message : message
    logger.error({ allowlistUrl, reason }, 'The allowlist could not be read')
  }
}
