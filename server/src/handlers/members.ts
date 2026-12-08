import type { FastifyInstance, FastifyRequest } from 'fastify'
import { invitesFrom } from '../members.js'
import { parsePubkey } from '../nostr.js'
import { announceRequest, welcomeMember } from '../notices.js'
import type { PushNotifier } from '../push.js'
import type { QuotaKeeper } from '../quotas.js'
import type { RelayNetwork } from '../relays.js'
import type { SettingsStore } from '../settings.js'
import type { DomainRepository } from '../types.js'
import { authenticate } from './auth.js'

const MAX_MESSAGE_LENGTH = 500

type MemberRequest = FastifyRequest<{ Params: { pubkey: string } }>

type JoinRequest = FastifyRequest<{ Body: { message?: unknown } | undefined }>

// The admins and the members bring new members in, the members within their quotas. Any other key with an
// address of its own, or that tried to send an email, asks the admins, once.
export function registerMemberRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  {
    admins,
    mxHost,
    quotas,
    relays,
    settings,
    notify,
  }: {
    admins: string[]
    mxHost: string
    quotas: QuotaKeeper
    relays: RelayNetwork
    settings: SettingsStore
    notify: PushNotifier
  },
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

    const asked = await repo.findRequest(pubkey)
    const member = await repo.addMember(pubkey, caller, limits.invitations)
    if (member === 'already_member') return reply.code(409).send({ error: member })
    if (member === 'invitation_limit') return reply.code(403).send({ error: member })
    // The relays may take seconds to answer.
    if (asked) void welcomeMember(repo, relays, notify, { pubkey, triedFrom: asked.triedFrom }, request.log)
    return reply.code(201).send({ member })
  })

  app.post('/members/requests', async (request: JoinRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    if (await repo.isBlockedKey(pubkey)) return reply.code(403).send({ error: 'key_blocked' })
    if (admins.includes(pubkey) || (await repo.findMember(pubkey))) {
      return reply.code(409).send({ error: 'already_member' })
    }
    const message = parseMessage(request.body?.message)
    if (!message) return reply.code(400).send({ error: 'invalid_message' })
    const existing = await repo.findRequest(pubkey)
    if (existing?.written) return reply.code(409).send({ error: 'already_requested' })
    const addresses = existing ? [] : await repo.listKeyAddresses(pubkey)
    if (!existing && !addresses.some((address) => address.createdBy === pubkey)) {
      return reply.code(403).send({ error: 'no_address' })
    }
    if (!quotas.takeRequest(pubkey, request.ip)) return reply.code(429).send({ error: 'request_ip_quota' })

    if (!(await repo.addRequest(pubkey, message))) return reply.code(409).send({ error: 'already_requested' })
    const asked = { pubkey, message, triedFrom: existing?.triedFrom ?? null }
    void announceRequest(repo, relays, { admins, settings, mxHost, notify }, asked, request.log)
    return reply.code(201).send({ request: await repo.findRequest(pubkey) })
  })
}

// Postgres stores no NUL in a text.
function parseMessage(value: unknown): string | null {
  const message = typeof value === 'string' ? value.trim() : ''
  return message && message.length <= MAX_MESSAGE_LENGTH && !message.includes('\0') ? message : null
}
