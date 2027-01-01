import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { nsecEncode } from 'nostr-tools/nip19'
import { hexToBytes } from 'nostr-tools/utils'
import { generateDkimKeyPair } from '../dkim.js'
import { normalizeDomain } from '../domain.js'
import { listsTargets, publishDomainLists } from '../lists.js'
import { generateKeyPair, parseNsec, parsePubkey } from '../nostr.js'
import { checkRecords, expectedRecords } from '../records.js'
import type { RelayNetwork } from '../relays.js'
import type { SettingsStore } from '../settings.js'
import type {
  ApiConfig,
  Creating,
  DnsLookup,
  Domain,
  DomainConfig,
  DomainRepository,
  Nip05Lookup,
  Sending,
  SharedWith,
} from '../types.js'
import { authenticateAdmin } from './auth.js'

const SHARED_WITH: unknown[] = ['allowlist', 'everyone', null] satisfies (SharedWith | null)[]
const CREATING: unknown[] = ['users', 'admins'] satisfies Creating[]
const SENDING: unknown[] = ['members', 'admins'] satisfies Sending[]

interface DomainParams {
  domain: string
}

type DomainRequest = FastifyRequest<{ Params: DomainParams }>

type KeyRequest = FastifyRequest<{ Params: DomainParams; Body: { nsec?: unknown } | undefined }>

type Nip05Request = FastifyRequest<{ Params: DomainParams; Body: { nip05?: unknown } | undefined }>

type SharedRequest = FastifyRequest<{ Params: DomainParams; Body: { shared?: unknown } | undefined }>

type CreatingRequest = FastifyRequest<{ Params: DomainParams; Body: { creating?: unknown } | undefined }>

type SendingRequest = FastifyRequest<{ Params: DomainParams; Body: { sending?: unknown } | undefined }>

type CatchAllRequest = FastifyRequest<{ Params: DomainParams; Body: { pubkey?: unknown } | undefined }>

// The domains of the server, which every admin manages. One is in service from the moment it is connected: its
// DNS records decide what reaches it.
export function registerDomainRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  {
    config,
    dns,
    nip05Lookup,
    relays,
    settings,
  }: {
    config: ApiConfig
    dns: DnsLookup
    nip05Lookup: Nip05Lookup
    relays: RelayNetwork
    settings: SettingsStore
  },
): void {
  async function publishLists(request: FastifyRequest, domain: Domain): Promise<void> {
    if (await publishDomainLists(relays, domain, listsTargets(config, settings.current))) return
    request.log.warn({ domain: domain.domain }, 'The lists of the domain key were not all published')
  }

  // Every check republishes the lists of the domain key, so checking again is how a failed publication is retried.
  async function check(request: FastifyRequest, domain: Domain): Promise<Domain | null> {
    const updated = await repo.recordChecks(domain.domain, await checkRecords(domain, config, dns, nip05Lookup))
    if (updated) await publishLists(request, updated)
    return updated
  }

  // Null after sending why the caller does not manage the domain.
  async function findManagedDomain(request: DomainRequest, reply: FastifyReply): Promise<Domain | null> {
    if (authenticateAdmin(request, reply, config.adminPubkeys) === null) return null

    const name = normalizeDomain(request.params.domain)
    const domain = name ? await repo.findDomain(name) : null
    if (!domain) reply.code(404).send({ error: 'domain_not_found' })
    return domain
  }

  // Another admin may remove the domain while a request changes it.
  function sendDomain(reply: FastifyReply, domain: Domain | null) {
    return domain
      ? reply.send({ domain: presentDomain(domain, config) })
      : reply.code(404).send({ error: 'domain_not_found' })
  }

  app.put('/domains/:domain', async (request: DomainRequest, reply) => {
    const admin = authenticateAdmin(request, reply, config.adminPubkeys)
    if (admin === null) return reply

    const name = normalizeDomain(request.params.domain)
    if (!name) return reply.code(400).send({ error: 'invalid_domain' })

    const existing = await repo.findDomain(name)
    if (existing) return sendDomain(reply, existing)

    const dkim = await generateDkimKeyPair()
    const bridge = generateKeyPair()
    const created = await repo.createDomain({
      domain: name,
      dkimSelector: config.dkimSelector,
      dkimPublicKey: dkim.publicKey,
      dkimPrivateKey: dkim.privateKey,
      bridgePubkey: bridge.pubkey,
      bridgePrivateKey: bridge.privateKey,
      blossomServers: settings.current.blossomServers,
    })
    request.log.info({ domain: name, admin }, 'Connected a domain')
    return sendDomain(reply.code(201), created)
  })

  app.get('/domains/:domain', async (request: DomainRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    return domain ? sendDomain(reply, domain) : reply
  })

  app.post('/domains/:domain/check', async (request: DomainRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    return domain ? sendDomain(reply, await check(request, domain)) : reply
  })

  // The NIP-05 check depends on who serves it, so a change checks the domain again.
  app.put('/domains/:domain/nip05', async (request: Nip05Request, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const nip05 = request.body?.nip05
    if (nip05 !== 'server' && nip05 !== 'owner') return reply.code(400).send({ error: 'invalid_nip05' })

    const changed = await repo.setNip05Host(domain.domain, nip05)
    return sendDomain(reply, changed && (await check(request, changed)))
  })

  app.put('/domains/:domain/shared', async (request: SharedRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const shared = request.body?.shared
    if (!isAudience(shared)) return reply.code(400).send({ error: 'invalid_shared' })
    if (shared && domain.catchAllPubkey) return reply.code(409).send({ error: 'domain_catch_all' })

    return sendDomain(reply, await repo.setShared(domain.domain, shared))
  })

  app.put('/domains/:domain/creating', async (request: CreatingRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const creating = request.body?.creating
    if (!isCreating(creating)) return reply.code(400).send({ error: 'invalid_creating' })

    return sendDomain(reply, await repo.setCreating(domain.domain, creating))
  })

  app.put('/domains/:domain/sending', async (request: SendingRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const sending = request.body?.sending
    if (!isSending(sending)) return reply.code(400).send({ error: 'invalid_sending' })

    return sendDomain(reply, await repo.setSending(domain.domain, sending))
  })

  // The catch-all would take for its key the names a shared domain leaves to the keys that create them.
  app.put('/domains/:domain/catch-all', async (request: CatchAllRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const value = request.body?.pubkey
    const pubkey = value === null ? null : parsePubkey(value)
    if (value !== null && !pubkey) return reply.code(400).send({ error: 'invalid_pubkey' })
    if (pubkey && domain.shared) return reply.code(409).send({ error: 'domain_shared' })

    return sendDomain(reply, await repo.setCatchAll(domain.domain, pubkey))
  })

  app.get('/domains/:domain/key', async (request: DomainRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    return reply.header('cache-control', 'no-store').send({ nsec: nsecEncode(hexToBytes(domain.bridgePrivateKey)) })
  })

  app.put('/domains/:domain/key', async (request: KeyRequest, reply) => {
    const domain = await findManagedDomain(request, reply)
    if (!domain) return reply

    const bridgeKey = parseNsec(request.body?.nsec)
    if (!bridgeKey) return reply.code(400).send({ error: 'invalid_nsec' })
    // The server reads every gift wrap sent to the domain key and replaces its lists.
    if (config.adminPubkeys.includes(bridgeKey.pubkey)) return reply.code(400).send({ error: 'admin_key' })
    if (bridgeKey.pubkey === domain.bridgePubkey) return sendDomain(reply, domain)
    if (await repo.findDomainByBridgePubkey(bridgeKey.pubkey)) return reply.code(409).send({ error: 'key_in_use' })

    const updated = await repo.replaceBridgeKey(domain.domain, bridgeKey)
    if (updated) await publishLists(request, updated)
    return sendDomain(reply, updated)
  })

  app.delete('/domains/:domain', async (request: DomainRequest, reply) => {
    const admin = authenticateAdmin(request, reply, config.adminPubkeys)
    if (admin === null) return reply

    const name = normalizeDomain(request.params.domain)
    if (!name || !(await repo.deleteDomain(name))) return reply.code(404).send({ error: 'domain_not_found' })

    request.log.info({ domain: name, admin }, 'Removed a domain')
    return reply.code(204).send()
  })
}

function isAudience(value: unknown): value is SharedWith | null {
  return SHARED_WITH.includes(value)
}

function isCreating(value: unknown): value is Creating {
  return CREATING.includes(value)
}

function isSending(value: unknown): value is Sending {
  return SENDING.includes(value)
}

// The private keys are left out: the nsec of the domain key has its own route.
export function presentDomain(domain: Domain, config: DomainConfig) {
  return {
    domain: domain.domain,
    bridgePubkey: domain.bridgePubkey,
    checkedAt: domain.checkedAt,
    blossomServers: domain.blossomServers,
    nip05: domain.nip05,
    shared: domain.shared,
    creating: domain.creating,
    sending: domain.sending,
    catchAllPubkey: domain.catchAllPubkey,
    createdAt: domain.createdAt,
    records: expectedRecords(domain, config).map((record) => ({
      ...record,
      check: domain.checks?.[record.id] ?? null,
    })),
  }
}
