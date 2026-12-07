import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  isOwnerLocalPart,
  isReservedLocalPart,
  normalizeDotAtom,
  normalizeLocalPart,
  randomLocalPart,
} from '../address.js'
import { normalizeDomain } from '../domain.js'
import { parsePubkey } from '../nostr.js'
import type { AddressRefusal, QuotaKeeper } from '../quotas.js'
import { MAX_BLOCKED_SENDERS, normalizeSender } from '../senders.js'
import type { Address, DeletedAddress, Domain, DomainRepository } from '../types.js'
import { authenticate } from './auth.js'

// A random name is free but for a chance in hundreds of millions.
const RANDOM_NAME_TRIES = 5

type AddressBody = { pubkeys?: unknown; private?: unknown; enabled?: unknown } | undefined

type DomainRequest = FastifyRequest<{ Params: { domain: string }; Body: AddressBody }>

type AddressRequest = FastifyRequest<{ Params: { domain: string; localPart: string }; Body: AddressBody }>

type SenderRequest = FastifyRequest<{ Params: { domain: string; localPart: string; sender: string } }>

// Addresses on a domain, managed with NIP-98 by its verified owner, and by the keys that created them while
// the domain was shared. Each one points a local part at pubkeys. NIP-05 then serves the pubkey of an address
// with one, unless it is private or disabled.
// Only the owner gives an address more than one, up to its quota: the other keys create addresses for themselves.
// A disabled address takes its mail and drops it.
// A deleted address is kept aside, and nothing creates it again until the owner allows it.
// A new address counts in the quotas of the key that creates it, and of the IP address it comes from.
// Whoever manages an address blocks senders on it: their mail is taken and dropped too.
export function registerAddressRoutes(app: FastifyInstance, repo: DomainRepository, quotas: QuotaKeeper): void {
  app.get('/domains/:domain/addresses', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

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

    const domain = await findAddressDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply
    const isOwner = domain.pubkey === pubkey

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart) return reply.code(400).send({ error: 'invalid_local_part' })
    if (isReservedLocalPart(localPart) || (!isOwner && isOwnerLocalPart(localPart))) {
      return reply.code(400).send({ error: 'reserved_local_part' })
    }

    const targets = parseTargets(request.body, domain, pubkey)
    if (!targets) return reply.code(400).send({ error: 'invalid_pubkeys' })
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    // Only NIP-05 names are created by hand. The owner manages the addresses the catch-all created too.
    const existing = await repo.findAddress(domain.domain, localPart)
    if (!(isOwner && existing) && !normalizeLocalPart(localPart)) {
      return reply.code(400).send({ error: 'invalid_local_part' })
    }
    if (!isOwner && existing && existing.createdBy !== pubkey) return reply.code(409).send({ error: 'address_taken' })
    if (!isOwner && !existing && !domain.shared) return reply.code(403).send({ error: 'domain_not_shared' })
    if (!existing && (await repo.isDeletedAddress(domain.domain, localPart))) {
      return reply.code(409).send({ error: 'address_deleted' })
    }
    const refusal = existing ? null : await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })
    // An address past a quota lowered since keeps its keys, and can lose some.
    if (targets.length > (existing?.pubkeys.length ?? 1) && quotas.refusesKeys(pubkey, targets.length)) {
      return reply.code(403).send({ error: 'keys_per_address_quota' })
    }

    const input = {
      domain: domain.domain,
      localPart,
      pubkeys: targets,
      ownerPubkey: domain.pubkey,
      createdBy: pubkey,
      ...settings,
    }
    const address = isOwner ? await repo.putAddress(input) : await repo.putCreatedAddress(input)
    if (!address) return reply.code(409).send({ error: 'address_taken' })

    if (!existing) await quotas.recordAddress(pubkey, request.ip)
    return reply.code(existing ? 200 : 201).send({ address: presentAddress(address) })
  })

  app.post('/domains/:domain/addresses', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findAddressDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply
    if (domain.pubkey !== pubkey && !domain.shared) return reply.code(403).send({ error: 'domain_not_shared' })

    const targets = parseTargets(request.body, domain, pubkey)
    if (!targets) return reply.code(400).send({ error: 'invalid_pubkeys' })
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    const refusal = await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })
    if (targets.length > 1 && quotas.refusesKeys(pubkey, targets.length)) {
      return reply.code(403).send({ error: 'keys_per_address_quota' })
    }

    const address = await repo.putCreatedAddress({
      domain: domain.domain,
      localPart: await freeLocalPart(repo, domain.domain),
      pubkeys: targets,
      ownerPubkey: domain.pubkey,
      createdBy: pubkey,
      ...settings,
    })
    if (!address) throw new Error('A free random name was taken')

    await quotas.recordAddress(pubkey, request.ip)
    return reply.code(201).send({ address: presentAddress(address) })
  })

  app.put('/domains/:domain/addresses/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findManagedAddress(repo, request, reply)
    return address ? blockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/domains/:domain/addresses/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findManagedAddress(repo, request, reply)
    return address ? unblockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/domains/:domain/addresses/:localPart', async (request: AddressRequest, reply) => {
    const address = await findManagedAddress(repo, request, reply)
    if (!address) return reply

    // Unless the owner took the address over meanwhile.
    if (!(await repo.deleteAddress(address.domain, address.localPart, address.createdBy))) {
      return reply.code(404).send({ error: 'address_not_found' })
    }
    return reply.code(204).send()
  })

  app.delete('/domains/:domain/deleted-addresses/:localPart', async (request: AddressRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart || !(await repo.allowDeletedAddresses(domain.domain, localPart))) {
      return reply.code(404).send({ error: 'deleted_address_not_found' })
    }

    return reply.code(204).send()
  })

  app.delete('/domains/:domain/deleted-addresses', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

    await repo.allowDeletedAddresses(domain.domain)
    return reply.code(204).send()
  })
}

// Where the mail of an address goes: the pubkeys the owner of the domain names, or the caller's own on a domain
// of another key, named or not.
function parseTargets(body: AddressBody, domain: Domain, pubkey: string): string[] | null {
  if (domain.pubkey === pubkey) return parsePubkeys(body?.pubkeys)
  if (body?.pubkeys === undefined) return [pubkey]

  const targets = parsePubkeys(body.pubkeys)
  return targets?.length === 1 && targets[0] === pubkey ? targets : null
}

// One pubkey or more, each an npub or hex, without repeats.
function parsePubkeys(value: unknown): string[] | null {
  const pubkeys = Array.isArray(value) ? value.map(parsePubkey) : []
  if (!pubkeys.length || pubkeys.includes(null)) return null
  return [...new Set(pubkeys as string[])]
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

// An address of the caller's domain, or one the caller created on a domain of another key, whatever became of
// the domain since. Null after sending why it is not managed.
async function findManagedAddress(
  repo: DomainRepository,
  request: AddressRequest | SenderRequest,
  reply: FastifyReply,
): Promise<Address | null> {
  const pubkey = authenticate(request, reply)
  if (pubkey === null) return null

  const name = normalizeDomain(request.params.domain)
  const localPart = normalizeDotAtom(request.params.localPart)
  const address = name && localPart ? await repo.findAddress(name, localPart) : null
  if (address?.createdBy === pubkey && address.ownerPubkey !== pubkey) return address

  if (!(await findOwnedDomain(repo, request.params.domain, pubkey, reply))) return null
  if (!address) reply.code(404).send({ error: 'address_not_found' })
  return address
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

// The hourly quotas free up on their own.
function refusalStatus(refusal: AddressRefusal): number {
  return refusal === 'address_quota' ? 403 : 429
}

// The domain in service the caller puts an address on, its own or one of another key, or null after sending why
// there is none.
async function findAddressDomain(
  repo: DomainRepository,
  value: string,
  pubkey: string,
  reply: FastifyReply,
): Promise<Domain | null> {
  const name = normalizeDomain(value)
  const domain = name ? await repo.findVerifiedDomain(name) : null
  return domain ?? findOwnedDomain(repo, value, pubkey, reply)
}

// Returns the caller's verified domain, or null after sending why it cannot be managed.
async function findOwnedDomain(
  repo: DomainRepository,
  value: string,
  pubkey: string,
  reply: FastifyReply,
): Promise<Domain | null> {
  const name = normalizeDomain(value)
  const domain = name ? await repo.findDomain(name, pubkey) : null

  if (!domain) {
    reply.code(404).send({ error: 'domain_not_found' })
    return null
  }
  if (!domain.verifiedAt) {
    reply.code(409).send({ error: 'domain_not_verified' })
    return null
  }
  if (await repo.findSuspension(domain.domain)) {
    reply.code(403).send({ error: 'domain_suspended' })
    return null
  }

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
