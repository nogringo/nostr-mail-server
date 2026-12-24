import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { AllowlistReader } from '../allowlist.js'
import { listsTargets, publishEveryDomainLists } from '../lists.js'
import { branchLookup, rankRequests } from '../members.js'
import { parsePubkey } from '../nostr.js'
import { checkServerRecords } from '../records.js'
import type { RelayNetwork } from '../relays.js'
import { parseSettingsChanges, type SettingsStore } from '../settings.js'
import type { ApiConfig, DnsLookup, DomainRepository } from '../types.js'
import { authenticateAdmin } from './auth.js'
import { presentDomain } from './domains.js'

// The requests past these are the least followed ones.
const MAX_LISTED_REQUESTS = 100

type KeyRequest = FastifyRequest<{ Params: { pubkey: string } }>

type SettingsRequest = FastifyRequest<{ Body: unknown }>

// What the operator of the server sees and does, authenticated with NIP-98 by a key of ADMIN_PUBKEYS.
export function registerAdminRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  {
    config,
    dns,
    relays,
    settings,
    readAllowlist,
  }: {
    config: ApiConfig
    dns: DnsLookup
    relays: RelayNetwork
    settings: SettingsStore
    readAllowlist: AllowlistReader
  },
): void {
  const admins = config.adminPubkeys

  // The server's own records are checked live, so a reload shows a fix.
  app.get('/admin/domains', async (request, reply) => {
    if (authenticateAdmin(request, reply, admins) === null) return reply

    const [domains, members, blockedKeys, abuseReports, serverRecords] = await Promise.all([
      repo.listDomains(),
      repo.listMembers(),
      repo.listBlockedKeys(),
      repo.listAbuseReports(),
      checkServerRecords(config, dns),
    ])
    const branchOf = branchLookup(members, admins)
    return reply.send({
      domains: domains.map((domain) => ({ ...presentDomain(domain, config), addressCount: domain.addressCount })),
      members: members.map((member) => ({ ...member, broughtIn: branchOf(member.pubkey).length })),
      blockedKeys,
      settings: settings.current,
      abuseReports,
      serverRecords,
    })
  })

  // Apart from the overview, which would wait for the relays.
  app.get('/admin/requests', async (request, reply) => {
    if (authenticateAdmin(request, reply, admins) === null) return reply

    const requests = await repo.listRequests()
    if (!requests.length) return reply.send({ requests: [], total: 0 })

    const [members, blockedKeys] = await Promise.all([repo.listMembers(), repo.listBlockedKeys()])
    const blocked = new Set(blockedKeys.map(({ pubkey }) => pubkey))
    const trusted = new Set(
      [...admins, ...members.map(({ pubkey }) => pubkey)].filter((pubkey) => !blocked.has(pubkey)),
    )
    const followers = await relays.countFollowers(
      requests.map(({ pubkey }) => pubkey),
      [...trusted],
    )
    return reply.send({
      requests: rankRequests(requests, followers).slice(0, MAX_LISTED_REQUESTS),
      total: requests.length,
    })
  })

  // Accepting one is adding the member.
  app.delete('/admin/requests/:pubkey', async (request: KeyRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const pubkey = parsePubkey(request.params.pubkey)
    if (!pubkey || !(await repo.refuseRequest(pubkey))) return reply.code(404).send({ error: 'request_not_found' })

    request.log.info({ pubkey, admin }, 'Refused a membership request')
    return reply.code(204).send()
  })

  // Takes any of the settings; the others keep their value. An allowlist is read first, so that a wrong URL changes
  // nothing.
  app.patch('/admin/settings', async (request: SettingsRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const parsed = parseSettingsChanges(request.body)
    if ('error' in parsed) return reply.code(400).send({ error: parsed.error })

    const { allowlistUrl } = parsed.changes
    const listedKeys = allowlistUrl ? await readAllowlist(allowlistUrl).catch(() => null) : []
    if (!listedKeys) return reply.code(400).send({ error: 'unreadable_allowlist' })

    const before = settings.current
    const after = await settings.update(parsed.changes)
    if (allowlistUrl) await repo.replaceListedKeys(allowlistUrl, listedKeys)
    request.log.info({ changes: parsed.changes, admin }, 'Changed the settings of the server')

    if (!sameUrls(before.indexerRelays, after.indexerRelays)) {
      void publishEveryDomainLists(repo, relays, listsTargets(config, after)).then(
        (failed) => request.log.info({ failed }, 'Published the lists of the domain keys on the new indexers'),
        (error) => request.log.error({ error }, 'The lists of the domain keys could not be published'),
      )
    }
    return reply.send({ settings: after })
  })

  // The path takes an npub or a hex key.
  app.put('/admin/blocked-keys/:pubkey', async (request: KeyRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const pubkey = parsePubkey(request.params.pubkey)
    if (!pubkey) return reply.code(400).send({ error: 'invalid_pubkey' })
    if (admins.includes(pubkey)) return reply.code(400).send({ error: 'admin_key' })

    const existing = await repo.isBlockedKey(pubkey)
    const blockedKey = await repo.blockKey(pubkey)
    if (!existing) request.log.info({ pubkey, admin }, 'Blocked a key')
    return reply.code(existing ? 200 : 201).send({ blockedKey })
  })

  // Blocks the key and everyone it brought in. The key comes first, so that it invites nobody meanwhile.
  app.put('/admin/blocked-keys/:pubkey/branch', async (request: KeyRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const pubkey = parsePubkey(request.params.pubkey)
    if (!pubkey) return reply.code(400).send({ error: 'invalid_pubkey' })
    if (admins.includes(pubkey)) return reply.code(400).send({ error: 'admin_key' })

    const blockedKeys = [await repo.blockKey(pubkey)]
    const branch = branchLookup(await repo.listMembers(), admins)(pubkey)
    for (const member of branch) blockedKeys.push(await repo.blockKey(member))
    request.log.info({ pubkey, blocked: blockedKeys.length, admin }, 'Blocked a key and everyone it brought in')
    return reply.send({ blockedKeys })
  })

  app.delete('/admin/blocked-keys/:pubkey', async (request: KeyRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const pubkey = parsePubkey(request.params.pubkey)
    if (!pubkey || !(await repo.unblockKey(pubkey))) return reply.code(404).send({ error: 'blocked_key_not_found' })

    request.log.info({ pubkey, admin }, 'Unblocked a key')
    return reply.code(204).send()
  })
}

function sameUrls(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((url, index) => url === right[index])
}
