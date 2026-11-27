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

// Addresses on a domain, managed with NIP-98 by its verified owner, and on a
// shared domain by the keys that created them. Each one points a local part at
// pubkeys. NIP-05 then serves the pubkey of an address with one, unless it is private or disabled.
// Only the owner gives an address more than one, up to its quota.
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

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart) return reply.code(400).send({ error: 'invalid_local_part' })
    if (isReservedLocalPart(localPart)) return reply.code(400).send({ error: 'reserved_local_part' })

    const targets = parsePubkeys(request.body?.pubkeys)
    if (!targets) return reply.code(400).send({ error: 'invalid_pubkeys' })
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    // The owner creates NIP-05 names only, and manages the addresses the catch-all created too.
    const existing = await repo.findAddress(domain.domain, localPart)
    if (!existing && !normalizeLocalPart(localPart)) return reply.code(400).send({ error: 'invalid_local_part' })
    if (!existing && (await repo.isDeletedAddress(domain.domain, localPart))) {
      return reply.code(409).send({ error: 'address_deleted' })
    }
    const refusal = existing ? null : await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })
    // An address past a quota lowered since keeps its keys, and can lose some.
    if (targets.length > (existing?.pubkeys.length ?? 1) && (await quotas.refusesKeys(pubkey, targets.length))) {
      return reply.code(403).send({ error: 'keys_per_address_quota' })
    }

    const address = await repo.putAddress({
      domain: domain.domain,
      localPart,
      pubkeys: targets,
      ownerPubkey: pubkey,
      ...settings,
    })
    if (!existing) await quotas.recordAddress(pubkey, request.ip)
    return reply.code(existing ? 200 : 201).send({ address: presentAddress(address) })
  })

  app.post('/domains/:domain/addresses', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

    const targets = parsePubkeys(request.body?.pubkeys)
    if (!targets) return reply.code(400).send({ error: 'invalid_pubkeys' })
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    const refusal = await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })
    if (targets.length > 1 && (await quotas.refusesKeys(pubkey, targets.length))) {
      return reply.code(403).send({ error: 'keys_per_address_quota' })
    }

    const address = await repo.putAddress({
      domain: domain.domain,
      localPart: await freeLocalPart(repo, domain.domain),
      pubkeys: targets,
      ownerPubkey: pubkey,
      ...settings,
    })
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
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
    if (domain === null) return reply

    const localPart = normalizeDotAtom(request.params.localPart)
    if (!localPart || !(await repo.deleteAddress(domain.domain, localPart))) {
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

  // Any key creates addresses for itself on a shared domain, and keeps managing them once it is no
  // longer shared.
  app.put('/addresses/:domain/:localPart', async (request: AddressRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const localPart = normalizeLocalPart(request.params.localPart)
    if (!localPart) return reply.code(400).send({ error: 'invalid_local_part' })
    if (isReservedLocalPart(localPart) || isOwnerLocalPart(localPart)) {
      return reply.code(400).send({ error: 'reserved_local_part' })
    }
    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    const name = normalizeDomain(request.params.domain)
    const domain = name ? await repo.findVerifiedDomain(name) : null
    const existing = domain && (await repo.findAddress(domain.domain, localPart))
    if (existing && existing.createdBy !== pubkey) return reply.code(409).send({ error: 'address_taken' })
    if (!domain || (!existing && !domain.shared)) return reply.code(403).send({ error: 'domain_not_shared' })
    if (!existing && (await repo.isDeletedAddress(domain.domain, localPart))) {
      return reply.code(409).send({ error: 'address_deleted' })
    }
    const refusal = existing ? null : await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })

    const address = await repo.putCreatedAddress({
      domain: domain.domain,
      localPart,
      pubkeys: [pubkey],
      ownerPubkey: domain.pubkey,
      createdBy: pubkey,
      ...settings,
    })
    if (!address) return reply.code(409).send({ error: 'address_taken' })

    if (!existing) await quotas.recordAddress(pubkey, request.ip)
    return reply.code(existing ? 200 : 201).send({ address: presentAddress(address) })
  })

  app.post('/addresses/:domain', async (request: DomainRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const settings = parseSettings(request.body)
    if ('error' in settings) return reply.code(400).send(settings)

    const name = normalizeDomain(request.params.domain)
    const domain = name ? await repo.findVerifiedDomain(name) : null
    if (!domain?.shared) return reply.code(403).send({ error: 'domain_not_shared' })
    const refusal = await quotas.refuseAddress(pubkey, request.ip)
    if (refusal) return reply.code(refusalStatus(refusal)).send({ error: refusal })

    const address = await repo.putCreatedAddress({
      domain: domain.domain,
      localPart: await freeLocalPart(repo, domain.domain),
      pubkeys: [pubkey],
      ownerPubkey: domain.pubkey,
      createdBy: pubkey,
      ...settings,
    })
    if (!address) throw new Error('A free random name was taken')

    await quotas.recordAddress(pubkey, request.ip)
    return reply.code(201).send({ address: presentAddress(address) })
  })

  app.put('/addresses/:domain/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findCreatedAddress(repo, request, reply)
    return address ? blockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/addresses/:domain/:localPart/blocked-senders/:sender', async (request: SenderRequest, reply) => {
    const address = await findCreatedAddress(repo, request, reply)
    return address ? unblockSender(repo, address, request.params.sender, reply) : reply
  })

  app.delete('/addresses/:domain/:localPart', async (request: AddressRequest, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const name = normalizeDomain(request.params.domain)
    const localPart = normalizeLocalPart(request.params.localPart)
    if (!name || !localPart || !(await repo.deleteAddress(name, localPart, pubkey))) {
      return reply.code(404).send({ error: 'address_not_found' })
    }

    return reply.code(204).send()
  })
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

// An address of the caller's domain, or null after sending why it is not managed.
async function findManagedAddress(
  repo: DomainRepository,
  request: SenderRequest,
  reply: FastifyReply,
): Promise<Address | null> {
  const pubkey = authenticate(request, reply)
  if (pubkey === null) return null

  const domain = await findOwnedDomain(repo, request.params.domain, pubkey, reply)
  if (domain === null) return null

  const localPart = normalizeDotAtom(request.params.localPart)
  const address = localPart && (await repo.findAddress(domain.domain, localPart))
  if (!address) reply.code(404).send({ error: 'address_not_found' })
  return address || null
}

// An address the caller created on a domain of another key, or null after sending why it is not managed.
async function findCreatedAddress(
  repo: DomainRepository,
  request: SenderRequest,
  reply: FastifyReply,
): Promise<Address | null> {
  const pubkey = authenticate(request, reply)
  if (pubkey === null) return null

  const name = normalizeDomain(request.params.domain)
  const localPart = normalizeLocalPart(request.params.localPart)
  const address = name && localPart ? await repo.findAddress(name, localPart) : null
  if (address?.createdBy === pubkey) return address

  reply.code(404).send({ error: 'address_not_found' })
  return null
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
