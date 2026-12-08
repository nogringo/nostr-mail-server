import { decode } from 'nostr-tools/nip19'
import { generateSecretKey, getPublicKey, type NostrEvent } from 'nostr-tools/pure'
import { bytesToHex, normalizeURL } from 'nostr-tools/utils'
import { isPublicHostname } from './domain.js'
import type { KeyPair } from './types.js'

const HEX_PUBKEY = /^[0-9a-f]{64}$/
// Without leading zeros. Only a key mined for them is shorter.
const BASE36_PUBKEY = /^[1-9a-z][0-9a-z]{47,49}$/

export function asNostrEvent(value: unknown): NostrEvent | null {
  if (!value || typeof value !== 'object') return null

  const event = value as Record<string, unknown>
  if (typeof event.id !== 'string') return null
  if (typeof event.pubkey !== 'string') return null
  if (typeof event.created_at !== 'number') return null
  if (typeof event.kind !== 'number') return null
  if (typeof event.content !== 'string') return null
  if (typeof event.sig !== 'string') return null
  if (!Array.isArray(event.tags) || !event.tags.every(isStringArray)) return null

  return event as unknown as NostrEvent
}

export function findTagValue(tags: string[][], name: string): string | undefined {
  for (const tag of tags) {
    if (tag[0] === name) return tag[1]
  }

  return undefined
}

// Reads a pubkey given as 64 hex characters or as an npub, and returns it in hex.
export function parsePubkey(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const key = value.trim().toLowerCase()
  return HEX_PUBKEY.test(key) ? key : decodeNpub(key)
}

export function decodeNpub(value: string): string | null {
  if (!value.startsWith('npub1')) return null

  try {
    const decoded = decode(value)
    return decoded.type === 'npub' && HEX_PUBKEY.test(decoded.data) ? decoded.data : null
  } catch {
    return null
  }
}

// The pubkey a local part stands for, in the three forms Nostr Mail clients write it: npub, hex or base36.
export function decodeKeyLocalPart(localPart: string): string | null {
  return HEX_PUBKEY.test(localPart) ? localPart : (decodeNpub(localPart) ?? decodeBase36(localPart))
}

function decodeBase36(value: string): string | null {
  if (!BASE36_PUBKEY.test(value)) return null

  let key = 0n
  for (const digit of value) key = key * 36n + BigInt(Number.parseInt(digit, 36))
  const hex = key.toString(16).padStart(64, '0')
  return HEX_PUBKEY.test(hex) ? hex : null
}

// Reads a secret key given as an nsec, and returns it with its pubkey in hex.
export function parseNsec(value: unknown): KeyPair | null {
  if (typeof value !== 'string') return null

  const key = value.trim().toLowerCase()
  if (!key.startsWith('nsec1')) return null

  try {
    const decoded = decode(key)
    if (decoded.type !== 'nsec') return null
    return { pubkey: getPublicKey(decoded.data), privateKey: bytesToHex(decoded.data) }
  } catch {
    return null
  }
}

export function generateKeyPair(): KeyPair {
  const secretKey = generateSecretKey()
  return { pubkey: getPublicKey(secretKey), privateKey: Buffer.from(secretKey).toString('hex') }
}

export function normalizeRelayUrl(value: string): string | null {
  const url = URL.parse(value.trim())
  return url?.protocol === 'wss:' && isPublicHostname(url.hostname) ? normalizeURL(url.href) : null
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}
