import type { FastifyInstance } from 'fastify'
import { invitesFrom, isVouchedFor } from '../members.js'
import type { QuotaKeeper } from '../quotas.js'
import type { DomainRepository, Member, Quotas } from '../types.js'
import { presentAddress } from './addresses.js'
import { authenticate } from './auth.js'

// What any key sees of the server once signed in.
export function registerAccountRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  { admins, quotas }: { admins: string[]; quotas: QuotaKeeper },
): void {
  app.get('/account', async (request, reply) => {
    const pubkey = authenticate(request, reply)
    if (pubkey === null) return reply

    const [sharedDomains, npubOnly, receiveOnly, addresses, blocked, vouchedFor, member, joinRequest] =
      await Promise.all([
        repo.listSharedDomains(pubkey),
        repo.listNpubOnlyDomains(),
        repo.listReceiveOnlyDomains(pubkey),
        repo.listKeyAddresses(pubkey),
        repo.isBlockedKey(pubkey),
        isVouchedFor(repo, admins, pubkey),
        repo.findMember(pubkey),
        repo.findRequest(pubkey),
      ])
    const admin = admins.includes(pubkey)
    const limits = quotas.of(pubkey)
    const managed = addresses.filter((address) => admin || address.createdBy === pubkey)
    // Any other domain only the admins send from is not its business.
    const ownDomains = new Set([...sharedDomains, ...managed.map((address) => address.domain)])
    return reply.send({
      admin,
      blocked,
      sends: vouchedFor && !blocked,
      membership: member && !admin ? await presentMembership(repo, member, limits) : null,
      request: joinRequest,
      sharedDomains,
      npubOnlyDomains: admin ? [] : sharedDomains.filter((domain) => npubOnly.includes(domain)),
      receiveOnlyDomains: admin ? [] : receiveOnly.filter((domain) => ownDomains.has(domain)),
      addresses: managed.map(presentAddress),
      // Those an admin gave the key, by name only: their other keys are not its business.
      givenAddresses: addresses
        .filter((address) => !managed.includes(address))
        .map((address) => `${address.localPart}@${address.domain}`),
      quotas: limits,
    })
  })
}

async function presentMembership(repo: DomainRepository, member: Member, limits: Quotas) {
  const invited = await repo.listMembers(member.pubkey)
  return {
    joinedAt: member.joinedAt,
    invitesFrom: invitesFrom(member, limits).toISOString(),
    invited: invited.map(({ pubkey, joinedAt }) => ({ pubkey, joinedAt })),
  }
}
