import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { isReservedLocalPart, isSharedWith, normalizeDotAtom, normalizeLocalPart, randomLocalPart } from '../address.js'
import { normalizeDomain } from '../domain.js'
import { speaksForDomain } from '../names.js'
import { parsePubkey } from '../nostr.js'
import type { QuotaKeeper } from '../quotas.js'
import { MAX_BLOCKED_SENDERS, normalizeSender } from '../senders.js'
import type { Address, DeletedAddress, Domain, DomainRepository } from '../types.js'
import { authenticate, authenticateAdmin } from './auth.js'

// A random name is free but for a chance in hundreds of millions.
const RANDOM_NAME_TRIES = 5
// Each mail to an address is wrapped once per pubkey.
const MAX_PUBKEYS = 50

type AddressBody = { pubkeys?: unknown; private?: unknown; enabled?: unknown } | undefined

type DomainRequest = FastifyRequest<{ Params: { domain: string }; Body: AddressBody }>

type AddressRequest = FastifyRequest<{ Params: { domain: string; localPart: string }; Body: AddressBody }>

type SenderRequest = FastifyRequest<{ Params: { domain: string; localPart: string; sender: string } }>

// The addresses of the domains, managed with NIP-98 by the admins, and each one by the key that created it too.
// Each one points a local part at pubkeys. NIP-05 then serves the pubkey of an address with one, unless it is
// private or disabled.
// Only an admin picks the pubkeys: the other keys create addresses for themselves, on the domains shared with them.
// A disabled address takes its mail and drops it.
// A deleted address is kept aside, and nothing creates it again until an admin allows it.
// A new address counts in the quotas of the key that creates it, and of the IP address it comes from.
// Whoever manages an address blocks senders on it: their mail is taken and dropped too.
export function registerAddressRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  { admins, quotas }: { admins: string[]; quotas: QuotaKeeper },
): void {
  // Why the key creates no address now, or null.
  async function refuseCreation(pubkey: string, ip: string): Promise<{ status: number; error: string } | null> {
    if (await repo.isBlockedKey(pubkey)) return { status: 403, error: 'key_blocked' }

    const error = await quotas.refuseAddress(pubkey, ip)
    return error && { status: 429, error }
  }

  // Counts the address the key creates, unless it may not create one now or its name was taken meanwhile.
  function createWithinQuotas(
    pubkey: string,
    ip: string,
    create: () => Promise<Address | null>,
  ): Promise<{ address: Address | null } | { status: number; error: string }> {
    return quotas.createInTurn(async () => {
      const refusal = await refuseCreation(pubkey, ip)
      if (refusal) return refusal

      const address = await create()
      if (address) await quotas.recordAddress(pubkey, ip)
      return { address }
    })
  }

  // Null after sending why the caller does not manage the addresses of the domain.
  async function findAdminDomain(request: DomainRequest, reply: FastifyReply): Promise<Domain | null> {
    if (authenticateAdmin(request, reply, admins) === null) return null
    return findDomain(repo, request, reply)
  }

  // An address the caller manages, or null after sending why there is none.
  async function findManagedAddress(
    request: AddressRequest | SenderRequest,
    reply: FastifyReply,
  ): Promise<Address | null> {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return null

    const name = normalizeDomain(request.params.domain)
    const localPart = normalizeDotAtom(request.params.localPart)
    const address = name && localPart ? await repo.findAddress(name, localPart) : null
    if (address && (address.createdBy === pubkey || admins.includes(pubkey))) return address

    reply.code(404).send({ error: 'address_not_found' })
    return null
  }

  app.get('/domains/:domain/addresses', async (request: DomainRequest, reply) => {
    const domain = await findAdminDomain(request, reply)
    if (!domain) return reply

    const [addresses, deleted] = await Promise.all([
      repo.listAddresses(domain.domain),
      repo.listDeletedAddresses(domain.domain),
    ])
    return reply.send({
      addresses: addresses.map(presentAddress),
      deletedAddresses: deleted.map(presentDeletedAddress),
    })
  })

  app.put('/domains/:domain/addresses/:localPart', async (request: AddressRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findDomain(repo, request, reply)
    if (!domain) return reply
    const isAdmin = admins.includes(pubkey)

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart) return reply.code(400).send({ error: 'invalid_local_part' })
    if (isReservedLocalPart(localPart)) return reply.code(400).send({ error: 'reserved_local_part' })

    const existing = await repo.findAddress(domain.domain, localPart)
    const isManager = isAdmin || existing?.createdBy === pubkey
    const current = isManager && existing ? existing.pubkeys : [pubkey]
    if (!isManager && speaksForDomain(localPart, domain.domain)) {
      return reply.code(400).send({ error: 'reserved_local_part' })
    }
    // Only NIP-05 names are created by hand, but those the catch-all created are managed too.
    if (!(isManager && existing) && !normalizeLocalPart(localPart)) {
      return reply.code(400).send({ error: 'invalid_local_part' })
    }
    if (!isManager && localPart.length < (quotas.of(pubkey).minNameLength ?? 0)) {
      return reply.code(400).send({ error: 'local_part_too_short' })
    }

    const targets = parseTargets(request.body, current, isAdmin)
    if ('error' in targets) return reply.code(400).send(targets)
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    if (!isManager && !(await isSharedWith(repo, domain, pubkey))) {
      return reply.code(403).send({ error: 'domain_not_shared' })
    }
    if (!isManager && existing) return reply.code(409).send({ error: 'address_taken' })
    if (!existing && (await repo.isDeletedAddress(domain.domain, localPart))) {
      return reply.code(409).send({ error: 'address_deleted' })
    }

    const input = { domain: domain.domain, localPart, createdBy: pubkey, ...targets, ...settings }
    const put = () => (isAdmin ? repo.putAddress(input) : repo.putCreatedAddress(input))
    const result = existing ? { address: await put() } : await createWithinQuotas(pubkey, request.ip, put)
    if ('error' in result) return reply.code(result.status).send({ error: result.error })
    if (!result.address) return reply.code(409).send({ error: 'address_taken' })
    return reply.code(existing ? 200 : 201).send({ address: presentAddress(result.address) })
  })

  app.post('/domains/:domain/addresses', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findDomain(repo, request, reply)
    if (!domain) return reply
    const isAdmin = admins.includes(pubkey)
    if (!isAdmin && !(await isSharedWith(repo, domain, pubkey))) {
      return reply.code(403).send({ error: 'domain_not_shared' })
    }

    const targets = parseTargets(request.body, [pubkey], isAdmin)
    if ('error' in targets) return reply.code(400).send(targets)
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    const result = await createWithinQuotas(pubkey, request.ip, async () =>
      repo.putCreatedAddress({
        domain: domain.domain,
        localPart: await freeLocalPart(repo, domain.domain),
        createdBy: pubkey,
        ...targets,
        ...settings,
      }),
    )
    if ('error' in result) return reply.code(result.status).send({ error: result.error })
    if (!result.address) throw new Error('A free random name was taken')
    return reply.code(201).send({ address: presentAddress(result.address) })
  })

  app.put('/domains/:domain/addresses/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findManagedAddress(request, reply)
    return address ? blockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/domains/:domain/addresses/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findManagedAddress(request, reply)
    return address ? unblockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/domains/:domain/addresses/:localPart', async (request: AddressRequest, reply) => {
    const address = await findManagedAddress(request, reply)
    if (!address) return reply

    // Unless an admin took the address over meanwhile.
    if (!(await repo.deleteAddress(address.domain, address.localPart, address.createdBy))) {
      return reply.code(404).send({ error: 'address_not_found' })
    }
    return reply.code(204).send()
  })

  app.delete('/domains/:domain/deleted-addresses/:localPart', async (request: AddressRequest, reply) => {
    const domain = await findAdminDomain(request, reply)
    if (!domain) return reply

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart || !(await repo.allowDeletedAddresses(domain.domain, localPart))) {
      return reply.code(404).send({ error: 'deleted_address_not_found' })
    }

    return reply.code(204).send()
  })

  app.delete('/domains/:domain/deleted-addresses', async (request: DomainRequest, reply) => {
    const domain = await findAdminDomain(request, reply)
    if (!domain) return reply

    await repo.allowDeletedAddresses(domain.domain)
    return reply.code(204).send()
  })
}

// Where the mail of an address goes: the pubkeys an admin names, each an npub or hex. Left out, an address keeps
// its own, and a new one gets the caller's, the only one another key may name.
function parseTargets(
  body: AddressBody,
  current: string[],
  isAdmin: boolean,
): { pubkeys: string[] } | { error: 'invalid_pubkeys' | 'too_many_pubkeys' } {
  const value = body?.pubkeys
  if (value === undefined) return { pubkeys: current }

  const parsed = Array.isArray(value) ? value.map(parsePubkey) : []
  if (!parsed.length || parsed.includes(null)) return { error: 'invalid_pubkeys' }

  const pubkeys = [...new Set(parsed as string[])]
  if (!isAdmin && pubkeys.join() !== current.join()) return { error: 'invalid_pubkeys' }
  return pubkeys.length > MAX_PUBKEYS ? { error: 'too_many_pubkeys' } : { pubkeys }
}

// Left out, an address is public and enabled.
function parseSettings(body: AddressBody): { private: boolean; enabled: boolean } | { error: string } {
  const isPrivate = body?.private ?? false
  if (typeof isPrivate !== 'boolean') return { error: 'invalid_private' }
  const enabled = body?.enabled ?? true
  if (typeof enabled !== 'boolean') return { error: 'invalid_enabled' }
  return { private: isPrivate, enabled }
}

// A random name nobody holds, and that was never deleted.
async function freeLocalPart(repo: DomainRepository, domain: string): Promise<string> {
  for (let tries = 0; tries < RANDOM_NAME_TRIES; tries++) {
    const localPart = randomLocalPart()
    if (!(await repo.findAddress(domain, localPart)) && !(await repo.isDeletedAddress(domain, localPart))) {
      return localPart
    }
  }
  throw new Error('No free random name was found')
}

async function blockSender(repo: DomainRepository, address: Address, value: string, reply: FastifyReply) {
  const sender = normalizeSender(value)
  if (!sender) return reply.code(400).send({ error: 'invalid_sender' })
  if (!address.blockedSenders.includes(sender) && address.blockedSenders.length >= MAX_BLOCKED_SENDERS) {
    return reply.code(403).send({ error: 'blocked_senders_limit' })
  }

  await repo.blockSender(address.domain, address.localPart, sender)
  const blocked = await repo.findAddress(address.domain, address.localPart)
  if (!blocked) return reply.code(404).send({ error: 'address_not_found' })
  return reply.send({ address: presentAddress(blocked) })
}

async function unblockSender(repo: DomainRepository, address: Address, value: string, reply: FastifyReply) {
  const sender = normalizeSender(value)
  if (!sender || !(await repo.unblockSender(address.domain, address.localPart, sender))) {
    return reply.code(404).send({ error: 'blocked_sender_not_found' })
  }
  return reply.code(204).send()
}

// Null after sending that the domain is not connected.
async function findDomain(
  repo: DomainRepository,
  request: DomainRequest | AddressRequest,
  reply: FastifyReply,
): Promise<Domain | null> {
  const name = normalizeDomain(request.params.domain)
  const domain = name ? await repo.findDomain(name) : null
  if (!domain) reply.code(404).send({ error: 'domain_not_found' })
  return domain
}

export function presentAddress(address: Address) {
  return {
    domain: address.domain,
    localPart: address.localPart,
    address: `${address.localPart}@${address.domain}`,
    pubkeys: address.pubkeys,
    createdBy: address.createdBy,
    private: address.private,
    enabled: address.enabled,
    receivedCount: address.receivedCount,
    blockedCount: address.blockedCount,
    sentCount: address.sentCount,
    blockedSenders: address.blockedSenders,
    createdAt: address.createdAt,
  }
}

function presentDeletedAddress(deleted: DeletedAddress) {
  return {
    domain: deleted.domain,
    localPart: deleted.localPart,
    address: `${deleted.localPart}@${deleted.domain}`,
    deletedAt: deleted.deletedAt,
  }
}
