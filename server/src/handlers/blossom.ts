import { createHash } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { type NostrEvent, verifyEvent } from 'nostr-tools/pure'
import { AUTH_KIND, AUTH_TAG_BYTES, collectLimited } from '../blossom.js'
import { normalizeHostname } from '../domain.js'
import { authorizationEvent } from '../nip98.js'
import { findTagValue } from '../nostr.js'
import type { Outbox } from '../outbox.js'
import type { SettingsStore } from '../settings.js'
import type { ApiConfig, DomainRepository } from '../types.js'

const SHA256 = /^[0-9a-f]{64}$/
// BUD-01 names a blob by its hash, an extension allowed.
const BLOB_PATH = /^([0-9a-f]{64})(\.[a-z0-9]+)?$/
const MAX_CLOCK_SKEW_SECONDS = 60
// An email reaches 50 recipients at most, so a sender never pins for more domain keys.
const MAX_PINNED_KEYS = 50

type BlobRequest = FastifyRequest<{ Params: { blob: string } }>

// The blob a token must name, or may name when `named` is false.
interface BlobScope {
  sha256: string
  named: boolean
}

// The Blossom server the domain keys announce as their inbox server (inbox
// servers BUD) and Blossom server (BUD-03), at the root of its own host:
// clients upload the blobs of the mail they send, which the outbox reads from
// here. Any key may upload, as clients often sign with a throwaway one, and pin
// the blob for itself or for domain keys of this server (blob pinning BUD). A
// blob is served to the keys that pin it alone, and goes once no email waits
// for it, or a day after its upload when no email took it.
export function registerBlossomRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  {
    config,
    settings,
    outbox,
  }: { config: Pick<ApiConfig, 'blossomUrl'>; settings: SettingsStore; outbox: Pick<Outbox, 'blobUploaded'> },
): void {
  const host = new URL(config.blossomUrl).hostname

  // A token for this verb, or null once the refusal is sent.
  function authorize(request: FastifyRequest, reply: FastifyReply, verb: string, blob?: BlobScope) {
    const auth = authorizationEvent(request.headers.authorization)
    if (!auth) {
      refuse(reply, 401, 'missing_auth', 'Sign the request with a kind 24242 event')
      return null
    }
    const invalid = checkAuth(auth, host, verb, blob)
    if (invalid) {
      refuse(reply, 401, 'invalid_auth', invalid)
      return null
    }
    return auth
  }

  // The keys a token pins the blob for: those of its p tags, or else its signer. Null when a p tag names a key
  // that is no domain key of this server.
  async function pinTargets(auth: NostrEvent): Promise<string[] | null> {
    const named = [...new Set(auth.tags.filter((tag) => tag[0] === 'p').map((tag) => tag[1] ?? ''))]
    if (!named.length) return [auth.pubkey]
    if (named.length > MAX_PINNED_KEYS) return null
    for (const pubkey of named) {
      if (!SHA256.test(pubkey) || !(await repo.findDomainByBridgePubkey(pubkey))) return null
    }
    return named
  }

  // Sends the refusal when a blob of this size cannot be stored now.
  async function refuseSize(request: FastifyRequest, reply: FastifyReply, size: number): Promise<boolean> {
    const { maxSentMessageBytes, maxBlobStorageBytes } = settings.current
    const maxBytes = maxSentMessageBytes + AUTH_TAG_BYTES
    if (size > maxBytes) {
      refuse(reply, 413, 'blob_too_large', `A blob is ${maxBytes} bytes at most`)
      return true
    }
    const stored = await repo.countBlobBytes()
    if (stored + size <= maxBlobStorageBytes) return false

    request.log.warn({ stored, size, maxBlobStorageBytes }, 'The blob storage is full')
    refuse(reply, 507, 'blob_storage_full', 'The server holds all the blobs it can for now')
    return true
  }

  // A key that does not pin a blob is answered as if the server did not hold it.
  async function findPinnedBlob(sha256: string, pubkey: string) {
    return (await repo.findPin(sha256, pubkey)) ? repo.findBlob(sha256) : null
  }

  function descriptor(sha256: string, size: number, uploaded: number) {
    return { url: `${config.blossomUrl}/${sha256}`, sha256, size, type: 'application/octet-stream', uploaded }
  }

  app.register(async (blossom) => {
    // Web clients upload from other origins.
    blossom.addHook('onSend', async (_request, reply) => {
      reply.header('access-control-allow-origin', '*')
    })
    // The body is read in the handler, to stop at the size limit.
    blossom.removeAllContentTypeParsers()
    blossom.addContentTypeParser('*', (_request, _payload, done) => done(null))

    // BUD-01 feature discovery.
    const preflight = (methods: string) => async (_request: FastifyRequest, reply: FastifyReply) =>
      reply
        .code(204)
        .header('allow', methods)
        .header('access-control-allow-methods', methods)
        .header('access-control-allow-headers', 'Authorization, *')
        .header('access-control-expose-headers', 'Allow')
        .header('access-control-max-age', '86400')
        .send()
    blossom.options('/upload', preflight('HEAD, PUT, OPTIONS'))
    blossom.options('/pin/:blob', preflight('GET, PUT, OPTIONS'))
    blossom.options('/:blob', preflight('GET, HEAD, DELETE, OPTIONS'))

    blossom.put('/upload', async (request, reply) => {
      const auth = authorize(request, reply, 'upload')
      if (!auth) return reply
      const pinFor = await pinTargets(auth)
      if (!pinFor) return refuseKeys(reply)

      const declared = Number(request.headers['content-length']) || 0
      if (await refuseSize(request, reply, declared)) return reply
      const maxBytes = settings.current.maxSentMessageBytes + AUTH_TAG_BYTES
      const data = await collectLimited(request.raw, maxBytes)
      if (!data) return refuse(reply, 413, 'blob_too_large', `A blob is ${maxBytes} bytes at most`)
      if (!data.length) return refuse(reply, 400, 'empty_blob', 'The blob is empty')
      // Checked again once the body is read: a chunked one declares no length.
      if (data.length > declared && (await refuseSize(request, reply, data.length))) return reply

      const sha256 = createHash('sha256').update(data).digest('hex')
      const hashes = auth.tags.filter((tag) => tag[0] === 'x').map((tag) => tag[1])
      if (hashes.length && !hashes.includes(sha256)) {
        return refuse(reply, 401, 'invalid_auth', 'The authorization is for another blob')
      }

      await repo.addBlob(sha256, data, pinFor)
      request.log.info({ sha256, size: data.length, pins: pinFor.length }, 'Stored a blob')
      void outbox.blobUploaded(sha256).catch((error) => request.log.error({ error }, 'The outbox could not deliver'))
      return reply.send(descriptor(sha256, data.length, Math.floor(Date.now() / 1000)))
    })

    // BUD-06: answers as the upload would, from the size and hash the client gives.
    blossom.head('/upload', async (request, reply) => {
      const sha256 = request.headers['x-sha-256']
      if (typeof sha256 !== 'string' || !SHA256.test(sha256)) {
        return refuse(reply, 400, 'invalid_sha256', 'Give the hash of the blob in X-SHA-256')
      }
      const auth = authorize(request, reply, 'upload', { sha256, named: true })
      if (!auth) return reply
      if (!(await pinTargets(auth))) return refuseKeys(reply)

      const length = request.headers['x-content-length']
      if (typeof length !== 'string') {
        return refuse(reply, 411, 'length_required', 'Give the size of the blob in X-Content-Length')
      }
      const size = Number(length)
      if (!Number.isSafeInteger(size) || size < 1) {
        return refuse(reply, 400, 'invalid_length', 'X-Content-Length is not the size of a blob')
      }
      if (await refuseSize(request, reply, size)) return reply
      return reply.code(200).send()
    })

    blossom.put('/pin/:blob', async (request: BlobRequest, reply) => {
      const sha256 = request.params.blob
      if (!SHA256.test(sha256)) return reply.callNotFound()
      const auth = authorize(request, reply, 'pin', { sha256, named: true })
      if (!auth) return reply
      const blob = await findPinnedBlob(sha256, auth.pubkey)
      if (!blob) return blobNotFound(reply)
      const pinFor = await pinTargets(auth)
      if (!pinFor) return refuseKeys(reply)

      await repo.pinBlob(sha256, pinFor)
      return reply.send(descriptor(sha256, blob.data.length, Math.floor(Date.parse(blob.uploadedAt) / 1000)))
    })

    blossom.get('/pin/:blob', { exposeHeadRoute: false }, async (request: BlobRequest, reply) => {
      const sha256 = request.params.blob
      if (!SHA256.test(sha256)) return reply.callNotFound()
      const auth = authorize(request, reply, 'pin', { sha256, named: true })
      if (!auth) return reply

      const pinned = await repo.findPin(sha256, auth.pubkey)
      if (!pinned) return refuse(reply, 404, 'pin_not_found', 'The signer does not pin this blob')
      return reply.send({ sha256, pinned: Math.floor(Date.parse(pinned) / 1000) })
    })

    // HEAD is answered from this route too.
    blossom.get('/:blob', async (request: BlobRequest, reply) => {
      const sha256 = BLOB_PATH.exec(request.params.blob)?.[1]
      if (!sha256) return reply.callNotFound()
      const auth = authorize(request, reply, 'get', { sha256, named: false })
      if (!auth) return reply

      const blob = await findPinnedBlob(sha256, auth.pubkey)
      if (!blob) return blobNotFound(reply)
      return reply
        .type('application/octet-stream')
        .header('cache-control', 'private')
        .header('x-content-type-options', 'nosniff')
        .send(blob.data)
    })

    // BUD-12: removes the signer's pin alone.
    blossom.delete('/:blob', async (request: BlobRequest, reply) => {
      const sha256 = BLOB_PATH.exec(request.params.blob)?.[1]
      if (!sha256) return reply.callNotFound()
      const auth = authorize(request, reply, 'delete', { sha256, named: true })
      if (!auth) return reply

      if (!(await repo.unpinBlob(sha256, auth.pubkey))) return blobNotFound(reply)
      request.log.info({ sha256 }, 'Removed the pin of a blob')
      return reply.code(204).send()
    })
  })
}

// BUD-11: a kind 24242 event for the verb, unexpired, scoped to this server
// when it names servers, and to the blob when it names blobs.
function checkAuth(event: NostrEvent, host: string, verb: string, blob?: BlobScope): string | null {
  const now = Math.floor(Date.now() / 1000)
  if (event.kind !== AUTH_KIND || !verifyEvent(event)) return 'The authorization is not a signed kind 24242 event'
  if (event.created_at > now + MAX_CLOCK_SKEW_SECONDS) return 'The authorization is dated in the future'
  if (!(Number(findTagValue(event.tags, 'expiration')) > now)) return 'The authorization has expired'
  if (findTagValue(event.tags, 't') !== verb) return `The authorization is not for the ${verb} verb`

  const servers = event.tags.filter((tag) => tag[0] === 'server').map((tag) => normalizeHostname(tag[1] ?? ''))
  if (servers.length && !servers.includes(host)) return 'The authorization is for another server'
  const hashes = event.tags.filter((tag) => tag[0] === 'x').map((tag) => tag[1])
  if (blob && (blob.named || hashes.length) && !hashes.includes(blob.sha256)) {
    return 'The authorization is for another blob'
  }
  return null
}

function blobNotFound(reply: FastifyReply) {
  return refuse(reply, 404, 'blob_not_found', 'No such blob')
}

function refuseKeys(reply: FastifyReply) {
  return refuse(reply, 403, 'pin_refused', 'This server keeps blobs for its own domain keys alone')
}

// BUD-01 gives the reason in X-Reason.
function refuse(reply: FastifyReply, status: number, error: string, reason: string) {
  return reply.code(status).header('x-reason', reason).send({ error })
}
