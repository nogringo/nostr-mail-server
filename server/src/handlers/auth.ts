import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { sha256Hex, UsedTokens, verifyNip98 } from '../nip98.js'

const bodyHashes = new WeakMap<FastifyRequest, string>()
// One process serves the API, so the tokens it took are all here.
const usedTokens = new UsedTokens()

// NIP-98 signs the hash of the exact body, which the JSON parser keeps before parsing it.
export function hashJsonBodies(app: FastifyInstance): void {
  const parseJson = app.getDefaultJsonParser('error', 'error')
  app.removeContentTypeParser('application/json')
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    bodyHashes.set(request, sha256Hex(body))
    parseJson(request, body.toString('utf8'), done)
  })
}

// Returns the authenticated pubkey, or null after sending a 401 with the reason.
export function authenticate(request: FastifyRequest, reply: FastifyReply): string | null {
  const result = verifyNip98(
    {
      authorization: request.headers.authorization,
      method: request.method,
      host: request.headers.host ?? '',
      path: request.url,
      bodyHash: bodyHashes.get(request) ?? null,
      nowSeconds: Math.floor(Date.now() / 1000),
    },
    usedTokens,
  )

  if (!result.ok) {
    reply.header('www-authenticate', 'Nostr').code(401).send({ error: result.reason })
    return null
  }

  return result.pubkey
}

// Returns the authenticated pubkey when it is an admin, or null after sending a 401 or a 403.
export function authenticateAdmin(request: FastifyRequest, reply: FastifyReply, admins: string[]): string | null {
  const pubkey = authenticate(request, reply)
  if (pubkey === null) return null

  if (!admins.includes(pubkey)) {
    reply.code(403).send({ error: 'not_admin' })
    return null
  }

  return pubkey
}
