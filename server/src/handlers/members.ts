import type { FastifyInstance, FastifyRequest } from 'fastify'
import { invitesFrom } from '../members.js'
import { parsePubkey } from '../nostr.js'
import type { QuotaKeeper } from '../quotas.js'
import type { DomainRepository } from '../types.js'
import { authenticate } from './auth.js'

type MemberRequest = FastifyRequest<{ Params: { pubkey: string } }>

// The admins and the members bring new members in, the members within their quotas.
export function registerMemberRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  { admins, quotas }: { admins: string[]; quotas: QuotaKeeper },
): void {
  // The path takes an npub or a hex key.
  app.put('/members/:pubkey', async (request: MemberRequest, reply) => {
    const caller = authenticate(request, reply)
    if (caller === null) return reply

    if (await repo.isBlockedKey(caller)) return reply.code(403).send({ error: 'key_blocked' })
    const limits = quotas.of(caller)
    if (!admins.includes(caller)) {
      const inviter = await repo.findMember(caller)
      if (!inviter) return reply.code(403).send({ error: 'not_member' })
      if (invitesFrom(inviter, limits) > new Date()) return reply.code(403).send({ error: 'invitation_too_early' })
    }

    const pubkey = parsePubkey(request.params.pubkey)
    if (!pubkey) return reply.code(400).send({ error: 'invalid_pubkey' })
    if (admins.includes(pubkey)) return reply.code(400).send({ error: 'admin_key' })
    if (await repo.isBlockedKey(pubkey)) return reply.code(403).send({ error: 'key_blocked' })

    const member = await repo.addMember(pubkey, caller, limits.invitations)
    if (member === 'already_member') return reply.code(409).send({ error: member })
    if (member === 'invitation_limit') return reply.code(403).send({ error: member })
    return reply.code(201).send({ member })
  })
}
