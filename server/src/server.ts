import { setTimeout } from 'node:timers/promises'
import { refreshAllowlist } from './allowlist.js'
import { buildApp } from './app.js'
import { blossom } from './blossom.js'
import { loadConfig } from './config.js'
import { createSmtpTransport } from './delivery.js'
import { createAuthResolver, createDnsLookup, createExchangerLookup } from './dns.js'
import { createDnsblCheck } from './dnsbl.js'
import { registerBlossomRoutes } from './handlers/blossom.js'
import { registerRelayRoutes } from './handlers/relay.js'
import { listsTargets, publishEveryDomainLists } from './lists.js'
import { migrate } from './migrations.js'
import { generateKeyPair } from './nostr.js'
import { Outbox } from './outbox.js'
import { createPushNotifier, NO_PUSH, type PushNotifier } from './push.js'
import { QuotaKeeper } from './quotas.js'
import { NostrRelayNetwork } from './relays.js'
import { PgDomainRepository } from './repository.js'
import { SettingsStore } from './settings.js'
import { createSmtpServer } from './smtp.js'
import { createRspamdCheck, NO_SPAM_CHECK } from './spam.js'
import { readTls, reloadTls } from './tls.js'

// Longer than the SMTP server takes. Past it, a slow upload for instance is cut off.
const CLOSE_TIMEOUT_MS = 15_000
const ALLOWLIST_REFRESH_MS = 60 * 60_000

const config = loadConfig()
const migrations = await migrate(config.databaseUrl)
const repo = new PgDomainRepository(config.databaseUrl)
const serverKey = await repo.findOrCreateServerKey(generateKeyPair())
const settings = await SettingsStore.load(repo)
const relays = new NostrRelayNetwork(() => settings.current.indexerRelays)
const quotas = new QuotaKeeper(repo, settings, config.adminPubkeys)
const notify: PushNotifier = config.inboundNotifications
  ? createPushNotifier(config.inboundNotifications, { info: (details, message) => app.log.info(details, message) })
  : NO_PUSH
const app = buildApp(repo, config, createDnsLookup(config.dnsServers), relays, settings, {
  logger: true,
  quotas,
  notify,
})
const smtpLogger = app.log.child({ component: 'smtp' })
// Without the certificate files the server does not start: an orchestrator retries until they exist.
const tls = config.tls ? await readTls(config.tls) : undefined
const smtp = createSmtpServer(
  repo,
  relays,
  blossom,
  createAuthResolver(config.dnsServers),
  settings,
  { ...config, serverPrivateKey: serverKey.privateKey },
  {
    logger: smtpLogger,
    tls,
    quotas,
    dnsbl: createDnsblCheck(config.dnsServers, smtpLogger),
    spamCheck: config.rspamdUrl ? createRspamdCheck(config.rspamdUrl, smtpLogger) : NO_SPAM_CHECK,
    notify,
  },
)
const tlsReload = config.tls && tls ? reloadTls(smtp, config.tls, tls, smtpLogger) : null
// The address of this server should resolve back to MX_HOST, the name it greets with.
const transport = createSmtpTransport({
  heloName: config.mxHost,
  findExchangers: createExchangerLookup(config.dnsServers),
})
const outbox = new Outbox(
  repo,
  relays,
  blossom,
  transport,
  settings,
  config.mxHost,
  app.log.child({ component: 'outbox' }),
  config.adminPubkeys,
  quotas,
  notify,
)
registerRelayRoutes(app, repo, outbox)
registerBlossomRoutes(app, repo, { config, settings, outbox })

if (migrations.length) app.log.info({ migrations }, 'applied database migrations')
if (await settings.announce(config.relayUrl, config.blossomUrl)) {
  void publishEveryDomainLists(repo, relays, listsTargets(config, settings.current)).then(
    (failed) =>
      app.log.info({ failed }, 'Published the lists of the domain keys naming the server relay and Blossom server'),
    (error) => app.log.error({ error }, 'The lists of the domain keys could not be published'),
  )
}

const readAllowlist = () => void refreshAllowlist(repo, settings, app.log.child({ component: 'allowlist' }))
const allowlistTimer = setInterval(readAllowlist, ALLOWLIST_REFRESH_MS)
readAllowlist()

// Has to fit in the stop_grace_period of deploy/compose.yml, past which Docker kills the server.
const shutdown = async () => {
  tlsReload?.stop()
  clearInterval(allowlistTimer)
  // First, as mail still comes in meanwhile.
  await outbox.stop()
  const closed = Promise.all([new Promise<void>((resolve) => smtp.close(resolve)), app.close()])
  await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)])
  await repo.close()
  relays.close()
}

process.on('SIGINT', () => {
  shutdown().finally(() => process.exit(0))
})

process.on('SIGTERM', () => {
  shutdown().finally(() => process.exit(0))
})

await app.listen({ host: '0.0.0.0', port: config.port })
await new Promise<void>((resolve, reject) => {
  smtp.server.once('error', reject)
  smtp.listen(config.smtpPort, '0.0.0.0', resolve)
})
app.log.info({ port: config.smtpPort, serverPubkey: serverKey.pubkey }, 'SMTP server listening')
outbox.start()
