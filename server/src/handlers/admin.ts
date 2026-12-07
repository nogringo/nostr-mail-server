import type { FastifyInstance, FastifyRequest } from 'fastify'
import { listsTargets, publishEveryDomainLists } from '../lists.js'
import { branchLookup } from '../members.js'
import { parsePubkey } from '../nostr.js'
import { checkServerRecords } from '../records.js'
import type { RelayNetwork } from '../relays.js'
import { parseSettingsChanges, type SettingsStore } from '../settings.js'
import type { ApiConfig, DnsLookup, DomainRepository } from '../types.js'
import { authenticateAdmin } from './auth.js'
import { presentDomain } from './domains.js'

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
  }: { config: ApiConfig; dns: DnsLookup; relays: RelayNetwork; settings: SettingsStore },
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

  // Takes any of the settings; the others keep their value.
  app.patch('/admin/settings', async (request: SettingsRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const parsed = parseSettingsChanges(request.body)
    if ('error' in parsed) return reply.code(400).send({ error: parsed.error })

    const before = settings.current
    const after = await settings.update(parsed.changes)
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
