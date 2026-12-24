import Fastify, { type FastifyError, type FastifyRequest } from 'fastify'
import { type AllowlistReader, fetchAllowlist } from './allowlist.js'
import { registerAbuseRoutes } from './handlers/abuse.js'
import { registerAccountRoutes } from './handlers/account.js'
import { registerAddressRoutes } from './handlers/addresses.js'
import { registerAdminRoutes } from './handlers/admin.js'
import { hashJsonBodies } from './handlers/auth.js'
import { registerCertificateRoutes } from './handlers/certificates.js'
import { registerDomainRoutes } from './handlers/domains.js'
import { registerMemberRoutes } from './handlers/members.js'
import { registerNip05Routes } from './handlers/nip05.js'
import { fetchNip05 } from './nip05.js'
import { NO_PUSH, type PushNotifier } from './push.js'
import { QuotaKeeper } from './quotas.js'
import type { RelayNetwork } from './relays.js'
import type { SettingsStore } from './settings.js'
import type { ApiConfig, DnsLookup, DomainRepository, Nip05Lookup } from './types.js'

// A reverse proxy on the same host or a private network, such as Caddy in deploy/, names the client in
// X-Forwarded-For. A client reaching the server directly is never trusted with it.
const TRUSTED_PROXIES = 'loopback, linklocal, uniquelocal'

export function buildApp(
  repo: DomainRepository,
  config: ApiConfig,
  dns: DnsLookup,
  relays: RelayNetwork,
  settings: SettingsStore,
  {
    logger = false,
    nip05Lookup = fetchNip05,
    quotas = new QuotaKeeper(repo, settings, config.adminPubkeys),
    notify = NO_PUSH,
    readAllowlist = fetchAllowlist,
  }: {
    logger?: boolean
    nip05Lookup?: Nip05Lookup
    quotas?: QuotaKeeper
    notify?: PushNotifier
    readAllowlist?: AllowlistReader
  } = {},
) {
  const app = Fastify({
    // No client IP address in the logs, which would keep a history of who used the server.
    logger: logger && { serializers: { req: ({ method, url, host }: FastifyRequest) => ({ method, url, host }) } },
    trustProxy: TRUSTED_PROXIES,
  })

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.statusCode && error.statusCode < 500) return reply.send(error)

    request.log.error({ error }, 'Request failed')
    return reply.code(500).send({ error: 'internal_error' })
  })

  hashJsonBodies(app)
  app.get('/healthz', async () => 'ok')
  registerDomainRoutes(app, repo, { config, dns, nip05Lookup, relays, settings })
  registerAccountRoutes(app, repo, { admins: config.adminPubkeys, quotas })
  registerAddressRoutes(app, repo, { admins: config.adminPubkeys, quotas })
  const { adminPubkeys: admins, mxHost } = config
  registerMemberRoutes(app, repo, { admins, mxHost, quotas, relays, settings, notify })
  registerNip05Routes(app, repo)
  registerCertificateRoutes(app, repo)
  registerAdminRoutes(app, repo, { config, dns, relays, settings, readAllowlist })
  registerAbuseRoutes(app, repo, config.adminPubkeys)

  return app
}
