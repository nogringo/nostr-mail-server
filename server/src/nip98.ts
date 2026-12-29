import { createHash } from 'node:crypto'
import { type NostrEvent, verifyEvent } from 'nostr-tools/pure'
import { normalizeHost } from './domain.js'
import { asNostrEvent, findTagValue } from './nostr.js'

// NIP-98 HTTP Auth: the client base64-encodes a signed kind-27235 event and
// sends it as `Authorization: Nostr <base64>`. The event binds the request via
// its `u` (absolute URL), `method` and `payload` (body hash) tags and a fresh `created_at`.
export const NIP98_KIND = 27235
// The event is dated before its user reads the request and approves it, maybe on another device.
export const NIP98_MAX_AGE_SECONDS = 600
const MAX_CLOCK_SKEW_SECONDS = 60
const EMPTY_BODY_HASH = sha256Hex('')

export type Nip98Reason =
  | 'missing_auth'
  | 'invalid_token'
  | 'invalid_event'
  | 'invalid_signature'
  | 'stale_event'
  | 'method_mismatch'
  | 'url_mismatch'
  | 'payload_mismatch'
  | 'replayed_event'

export type Nip98Result = { ok: true; pubkey: string } | { ok: false; reason: Nip98Reason }

export interface Nip98Request {
  authorization: string | undefined
  method: string
  host: string
  // request.url: the path, possibly with a query string.
  path: string
  // The sha256 of the body, null without one.
  bodyHash: string | null
  nowSeconds: number
}

// A body is taken only with its hash signed, so a token cannot carry another body.
export function verifyNip98(request: Nip98Request, used: UsedTokens): Nip98Result {
  const token = readToken(request.authorization)
  if (!token) return fail('missing_auth')

  const event = decodeEvent(token)
  if (!event) return fail('invalid_token')
  if (event.kind !== NIP98_KIND) return fail('invalid_event')
  if (!verifyEvent(event)) return fail('invalid_signature')
  const age = request.nowSeconds - event.created_at
  if (age > NIP98_MAX_AGE_SECONDS || age < -MAX_CLOCK_SKEW_SECONDS) return fail('stale_event')

  const method = findTagValue(event.tags, 'method')
  if (!method || method.toUpperCase() !== request.method.toUpperCase()) return fail('method_mismatch')

  // The scheme is ignored as TLS is usually terminated by a proxy.
  const signed = parseUrl(findTagValue(event.tags, 'u'))
  if (!signed) return fail('url_mismatch')
  if (normalizeHost(signed.host) !== normalizeHost(request.host)) return fail('url_mismatch')
  if (signed.pathname !== pathname(request.path)) return fail('url_mismatch')

  const payload = findTagValue(event.tags, 'payload')?.toLowerCase()
  if ((request.bodyHash !== null || payload !== undefined) && payload !== (request.bodyHash ?? EMPTY_BODY_HASH)) {
    return fail('payload_mismatch')
  }
  if (!used.take(event, request.nowSeconds)) return fail('replayed_event')

  return { ok: true, pubkey: event.pubkey }
}

// The tokens taken while they are fresh, so that one that leaked, from a log or a proxy, cannot be sent again.
// Keyed by signature: two requests alike in the same second have one id, and two signatures from a signer
// that adds the BIP-340 randomness.
export class UsedTokens {
  private readonly expiries = new Map<string, number>()
  private prunedAt = 0

  // Returns false when the token was taken before.
  take(event: NostrEvent, nowSeconds: number): boolean {
    if (nowSeconds - this.prunedAt > NIP98_MAX_AGE_SECONDS) {
      for (const [sig, expiry] of this.expiries) {
        if (expiry < nowSeconds) this.expiries.delete(sig)
      }
      this.prunedAt = nowSeconds
    }
    if (this.expiries.has(event.sig)) return false

    this.expiries.set(event.sig, event.created_at + NIP98_MAX_AGE_SECONDS)
    return true
  }
}

export function sha256Hex(body: string | Buffer): string {
  return createHash('sha256').update(body).digest('hex')
}

// The event of an `Authorization: Nostr <base64>` header, which Blossom uses too.
export function authorizationEvent(authorization: string | undefined): NostrEvent | null {
  const token = readToken(authorization)
  return token ? decodeEvent(token) : null
}

function readToken(authorization: string | undefined): string | null {
  if (!authorization) return null

  const match = /^nostr\s+(.+)$/i.exec(authorization.trim())
  return match ? match[1].trim() : null
}

function decodeEvent(token: string): ReturnType<typeof asNostrEvent> {
  try {
    return asNostrEvent(JSON.parse(Buffer.from(token, 'base64').toString('utf8')))
  } catch {
    return null
  }
}

function parseUrl(value: string | undefined): URL | null {
  if (!value) return null

  try {
    return new URL(value)
  } catch {
    return null
  }
}

function pathname(path: string): string {
  const query = path.indexOf('?')
  return query === -1 ? path : path.slice(0, query)
}

function fail(reason: Nip98Reason): Nip98Result {
  return { ok: false, reason }
}
