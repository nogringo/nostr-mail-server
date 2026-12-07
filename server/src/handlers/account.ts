import type { FastifyInstance } from 'fastify'
import type { QuotaKeeper } from '../quotas.js'
import type { DomainRepository } from '../types.js'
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

    const [sharedDomains, addresses] = await Promise.all([repo.listSharedDomains(), repo.listKeyAddresses(pubkey)])
    const admin = admins.includes(pubkey)
    const managed = addresses.filter((address) => admin || address.createdBy === pubkey)
    return reply.send({
      admin,
      sharedDomains,
      addresses: managed.map(presentAddress),
      // Those an admin gave the key, by name only: their other keys are not its business.
      givenAddresses: addresses
        .filter((address) => !managed.includes(address))
        .map((address) => `${address.localPart}@${address.domain}`),
      quotas: quotas.of(pubkey),
    })
  })
}
