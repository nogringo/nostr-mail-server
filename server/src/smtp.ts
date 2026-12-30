import type { DNSResolver } from 'mailauth'
import { hexToBytes } from 'nostr-tools/utils'
import {
  SMTPServer,
  type SMTPServerAddress,
  type SMTPServerDataStream,
  type SMTPServerEnvelope,
  type SMTPServerSession,
} from 'smtp-server'
import {
  ABUSE_LOCAL_PART,
  catchAddress,
  catchAllTarget,
  findMailbox,
  POSTMASTER_LOCAL_PART,
  parseEmailAddress,
} from './address.js'
import { authenticateMessage, dmarcRejection, removeForgedResults, summarize } from './authentication.js'
import { type BlobStore, type EncryptedBlob, encryptBlob } from './blossom.js'
import { type DnsblCheck, isPublicAddress, NO_DNSBL } from './dnsbl.js'
import { emailIdOf, fitsInline, type InboundEmail, wrapInboundEmail } from './inbound.js'
import { decodedField, removeFields, toUtf8 } from './mime.js'
import { NO_PUSH, type PushNotifier, summarizeEmail } from './push.js'
import { QuotaKeeper } from './quotas.js'
import { type Inbox, type RelayNetwork, refusedForGood } from './relays.js'
import { blocksSender, senderNames } from './senders.js'
import type { SettingsStore } from './settings.js'
import { NO_SPAM_CHECK, type SpamCheck, type SpamResult } from './spam.js'
import type { TlsCredentials } from './tls.js'
import type { AppConfig, Domain, DomainRepository, MailCount } from './types.js'

const MAX_RECIPIENTS = 50
// A public address opens this many connections at once at most. Private ones, a proxy on the host for
// instance, are not counted.
const MAX_CONNECTIONS_PER_ADDRESS = 20
// As Postfix's smtpd_hard_error_limit: a client that names so many recipients it cannot have is let go, so that
// it cannot try addresses one after the other on one connection.
const MAX_REFUSED_RECIPIENTS = 20
// RFC 5321 4.5.3.2.7: a server waits 5 minutes for the next command. The timer
// also runs while a message is delivered after DATA, uploads included.
const SOCKET_TIMEOUT_MS = 5 * 60 * 1000
// How long the server that stops waits for the messages it is receiving. The senders of the others try again.
const CLOSE_TIMEOUT_MS = 10_000
// The From and Subject an abuse report is listed with on the site.
const MAX_LISTED_CHARS = 300
// Rspamd's own field, which clients file mail by: one the sender wrote is dropped once the filter checked.
const SPAM_FIELD = 'X-Spam'
// The messages some recipients miss, remembered until the sender tries again. Past the limit, the oldest go.
const MAX_UNFINISHED = 10_000

// The key that writes the mail to Nostr, and the Blossom servers it lists.
interface Writer {
  key: Uint8Array
  blossomServers: string[]
}

interface Target {
  writer: Writer
  pubkey: string
}

type Recipient = Target & Inbox

// A stored address counts its mail, and drops the mail of the senders it blocks.
interface StoredAddress {
  domain: string
  localPart: string
  blockedSenders: string[]
}

interface Found {
  targets: Target[]
  // The key the catch-all creates the address for once a message to it is delivered.
  caughtFor?: string
  address?: StoredAddress
}

// What one recipient of the transaction stands for: the keys it reaches, none for a disabled address.
interface Delivery {
  pubkeys: string[]
  address?: StoredAddress
  // A complaint, which the server keeps whether or not it reaches a key.
  kept: boolean
}

interface CaughtAddress {
  domain: string
  localPart: string
  pubkey: string
}

// What the recipients named since MAIL FROM add up to.
interface Transaction {
  recipients: Recipient[]
  deliveries: Delivery[]
  // The domains whose abuse@ is named.
  abuseDomains: Set<string>
  // Mail to abuse@ or postmaster@ gets through the blocklists and the spam filter.
  roleMail: boolean
  caughtAddresses: CaughtAddress[]
}

type SmtpConfig = Pick<AppConfig, 'mxHost' | 'adminPubkeys'> & {
  // The server's own key, which writes the complaints no domain key is left for.
  serverPrivateKey: string
}

export interface SmtpLogger {
  info(details: object, message: string): void
  error(details: object, message: string): void
}

const silent: SmtpLogger = { info() {}, error() {} }

type SmtpError = Error & { responseCode?: number }

// Receives mail for the connected domains and publishes it to the recipients
// before answering DATA: there is no queue, a failure is retried by the sender.
export function createSmtpServer(
  repo: DomainRepository,
  relays: RelayNetwork,
  blobs: BlobStore,
  resolver: DNSResolver,
  settings: SettingsStore,
  { mxHost, adminPubkeys, serverPrivateKey }: SmtpConfig,
  {
    logger = silent,
    tls,
    quotas = new QuotaKeeper(repo, settings, adminPubkeys),
    dnsbl = NO_DNSBL,
    spamCheck = NO_SPAM_CHECK,
    notify = NO_PUSH,
  }: {
    logger?: SmtpLogger
    tls?: TlsCredentials
    quotas?: QuotaKeeper
    dnsbl?: DnsblCheck
    spamCheck?: SpamCheck
    notify?: PushNotifier
  } = {},
): SMTPServer {
  // Keyed by envelope, which the server replaces for every transaction.
  const transactions = new WeakMap<SMTPServerEnvelope, Transaction>()
  const refusedRecipients = new WeakMap<SMTPServerSession, number>()
  const connections = new Map<string, number>()
  const countedSessions = new Set<string>()
  // The keys an earlier attempt at a message was for, by email id, and whether it reached each of them.
  const unfinished = new Map<string, Map<string, boolean>>()

  function transactionOf({ envelope }: SMTPServerSession): Transaction {
    const current = transactions.get(envelope)
    if (current) return current

    const transaction: Transaction = {
      recipients: [],
      deliveries: [],
      abuseDomains: new Set(),
      roleMail: false,
      caughtAddresses: [],
    }
    transactions.set(envelope, transaction)
    return transaction
  }

  function serverWriter(): Writer {
    return { key: hexToBytes(serverPrivateKey), blossomServers: settings.current.blossomServers }
  }

  function domainWriter(domain: Domain): Writer {
    return { key: hexToBytes(domain.bridgePrivateKey), blossomServers: domain.blossomServers }
  }

  async function checkRecipient(address: SMTPServerAddress, session: SMTPServerSession): Promise<void> {
    const refused = refusedRecipients.get(session) ?? 0
    if (refused >= MAX_REFUSED_RECIPIENTS) throw smtpError(421, '4.7.0 Too many refused recipients, closing')

    try {
      await acceptRecipient(address, session)
    } catch (error) {
      refusedRecipients.set(session, refused + 1)
      throw error
    }
  }

  async function acceptRecipient(address: SMTPServerAddress, session: SMTPServerSession): Promise<void> {
    const transaction = transactionOf(session)
    const { recipients, deliveries } = transaction
    if (recipients.length >= MAX_RECIPIENTS) throw smtpError(452, '4.5.3 Too many recipients')

    const parsed = parseEmailAddress(address.address)
    const abuse = parsed?.localPart === ABUSE_LOCAL_PART
    const postmaster = parsed?.localPart === POSTMASTER_LOCAL_PART
    // A listed server reaches abuse@ and postmaster@ all the same, to complain or to ask to be delisted.
    const listedBy = abuse || postmaster ? null : await dnsbl(session.remoteAddress, settings.current.dnsblZones)
    if (listedBy) {
      throw smtpError(
        554,
        `5.7.1 Service unavailable; client host [${session.remoteAddress}] blocked using ${listedBy}`,
      )
    }
    const found = !parsed
      ? null
      : abuse
        ? await findComplaintTargets(parsed.domain)
        : postmaster
          ? await findPostmasterTargets(parsed.domain)
          : await findTargets(parsed.domain, parsed.localPart)
    if (!parsed || !found) throw smtpError(550, '5.1.1 No such user here')

    const { targets, caughtFor } = found

    const added = targets.filter((target) => !recipients.some((recipient) => recipient.pubkey === target.pubkey))
    const inboxes = await Promise.all(added.map((target) => relays.findInbox(target.pubkey)))
    // A complaint is kept on the server anyway, and mail to several keys goes on to those that can get it.
    const unreachable = inboxes.filter((inbox) => !inbox.relays.length).length
    if (!abuse && unreachable && unreachable === targets.length) {
      const pubkeys = targets.map((target) => target.pubkey)
      logger.info({ session: session.id, pubkeys }, 'Deferred an email to keys without inbox relays')
      throw smtpError(450, '4.2.0 The recipient has no Nostr inbox relays yet')
    }

    added.forEach((target, index) => {
      if (inboxes[index].relays.length) recipients.push({ ...target, ...inboxes[index] })
      else logger.info({ session: session.id, pubkey: target.pubkey }, 'A recipient key has no inbox relays')
    })
    if (abuse || postmaster) transaction.roleMail = true
    if (abuse) transaction.abuseDomains.add(parsed.domain)
    if (caughtFor) transaction.caughtAddresses.push({ ...parsed, pubkey: caughtFor })

    const stored = found.address
    const named = stored && deliveries.some((other) => other.address && sameAddress(other.address, stored))
    if (!named) deliveries.push({ pubkeys: targets.map((target) => target.pubkey), address: stored, kept: abuse })
  }

  async function findTargets(name: string, localPart: string): Promise<Found | null> {
    const domain = await repo.findDomain(name)
    if (!domain) return null

    const mailbox = await findMailbox(repo, domain, localPart)
    if (!mailbox) {
      const pubkey = await catchAllTarget(repo, quotas, domain, localPart)
      return pubkey ? { targets: [{ writer: domainWriter(domain), pubkey }], caughtFor: pubkey } : null
    }
    const address = mailbox.stored ? { domain: name, localPart, blockedSenders: mailbox.blockedSenders } : undefined
    // Accepted like the others, so the sender cannot tell the address is disabled.
    if (!mailbox.enabled) return { targets: [], address }
    return { targets: mailbox.pubkeys.map((pubkey) => ({ writer: domainWriter(domain), pubkey })), address }
  }

  // The server takes complaints about itself and about every domain it ever served, removed since or not.
  async function findComplaintTargets(name: string): Promise<Found | null> {
    const domain = await repo.findDomain(name)
    if (domain) return { targets: await roleTargets(domain, ABUSE_LOCAL_PART) }
    return name === mxHost || (await repo.hasServedDomain(name)) ? { targets: adminTargets() } : null
  }

  // Unlike a complaint, mail to postmaster@ is not kept, and it waits for inbox relays like other mail.
  async function findPostmasterTargets(name: string): Promise<Found | null> {
    const domain = await repo.findDomain(name)
    if (!domain && name !== mxHost) return null

    const targets = domain ? await roleTargets(domain, POSTMASTER_LOCAL_PART) : adminTargets()
    return targets.length ? { targets } : null
  }

  // A role address reaches the admins, whoever it is declared to. Once disabled, it stops reaching its own keys.
  async function roleTargets(domain: Domain, localPart: string): Promise<Target[]> {
    const declared = await repo.findAddress(domain.domain, localPart)
    const pubkeys = [...(declared?.enabled ? declared.pubkeys : []), ...adminPubkeys]
    return [...new Set(pubkeys)].map((pubkey) => ({ writer: domainWriter(domain), pubkey }))
  }

  function adminTargets(): Target[] {
    const writer = serverWriter()
    return adminPubkeys.map((pubkey) => ({ writer, pubkey }))
  }

  // An address that fails to be created only misses from the list: the message is delivered already.
  async function createCaughtAddresses(session: SMTPServerSession): Promise<void> {
    for (const caught of transactionOf(session).caughtAddresses) {
      try {
        if (await catchAddress(repo, quotas, caught)) await repo.countMail(caught.domain, caught.localPart, 'received')
      } catch (error) {
        logger.error({ session: session.id, error }, 'A caught address could not be created')
      }
    }
  }

  // A count that fails to go up only misses from the site: the message is handled already.
  async function countMail(session: SMTPServerSession, handled: Delivery[], count: MailCount): Promise<void> {
    for (const { address } of handled) {
      if (!address) continue
      try {
        await repo.countMail(address.domain, address.localPart, count)
      } catch (error) {
        logger.error({ session: session.id, error }, 'The mail of an address could not be counted')
      }
    }
  }

  // Mail to abuse@ or postmaster@ gets through whatever the filter says, marked as spam.
  async function checkSpam(message: Buffer, session: SMTPServerSession, mailFrom: string): Promise<SpamResult | null> {
    const result = await spamCheck(message, {
      ip: session.remoteAddress,
      helo: session.hostNameAppearsAs,
      hostname: session.clientHostname.startsWith('[') ? null : session.clientHostname,
      mailFrom,
      recipients: session.envelope.rcptTo.map((recipient) => recipient.address),
      queueId: session.id,
    })
    if (!result || transactionOf(session).roleMail) return result

    if (result.verdict === 'reject') {
      logger.info({ session: session.id, score: result.score }, 'Rejected an email as spam')
      throw smtpError(550, '5.7.1 This message looks like spam')
    }
    if (result.verdict === 'defer') {
      logger.info({ session: session.id, score: result.score }, 'Deferred an email the spam filter holds back')
      throw smtpError(451, '4.7.1 This message cannot be taken now, try again later')
    }
    return result
  }

  async function deliver(stream: SMTPServerDataStream, session: SMTPServerSession): Promise<string> {
    const message = await readMessage(stream)
    if (stream.sizeExceeded) {
      throw smtpError(552, `5.3.4 Messages are limited to ${settings.current.maxReceivedMessageBytes} bytes`)
    }

    const mailFrom = session.envelope.mailFrom ? session.envelope.mailFrom.address : ''
    const authentication = await authenticateMessage(
      message,
      { ip: session.remoteAddress, helo: session.hostNameAppearsAs, mailFrom },
      mxHost,
      resolver,
    )
    const rejection = dmarcRejection(authentication)
    if (rejection?.temporary) {
      throw smtpError(451, `4.7.0 The DMARC policy of ${rejection.domain} could not be checked, try again later`)
    }
    if (rejection) {
      logger.info({ session: session.id, domain: rejection.domain }, 'Rejected an email failing DMARC')
      throw smtpError(550, `5.7.1 The DMARC policy of ${rejection.domain} rejects this message`)
    }

    const { recipients, deliveries, abuseDomains } = transactionOf(session)
    const senders = senderNames(message, mailFrom)
    const blocked = deliveries.filter(
      ({ pubkeys, address }) => address && (!pubkeys.length || blocksSender(address.blockedSenders, senders)),
    )
    const delivered = deliveries.filter((delivery) => !blocked.includes(delivery))
    const reached = new Set(delivered.flatMap((delivery) => delivery.pubkeys))
    const targets = recipients.filter((recipient) => reached.has(recipient.pubkey))

    const filtered = targets.length || abuseDomains.size ? await checkSpam(message, session, mailFrom) : null
    const spam = filtered !== null && filtered.verdict !== 'ham'
    const results = authentication.headers + (spam ? `${SPAM_FIELD}: Yes\r\n` : '')
    const received = removeForgedResults(message, mxHost)
    const mime = Buffer.concat([
      Buffer.from(traceHeaders(session, mailFrom, mxHost, results)),
      filtered ? removeFields(received, SPAM_FIELD) : received,
    ])
    const emailId = emailIdOf(message)
    // Kept before going to Nostr, so the site has the report even while the relays fail.
    for (const domain of abuseDomains) {
      await repo.addAbuseReport({
        domain,
        emailId,
        mailFrom,
        from: decodedField(message, 'from').slice(0, MAX_LISTED_CHARS),
        subject: decodedField(message, 'subject').slice(0, MAX_LISTED_CHARS),
        message: mime,
      })
      logger.info({ session: session.id, domain, emailId }, 'Kept an abuse report')
    }
    if (!targets.length) {
      await countMail(session, blocked, 'blocked')
      // Only a complaint can reach nobody over Nostr: the copy above is then all there is.
      if (abuseDomains.size) return 'Kept on this server'

      logger.info({ session: session.id, emailId }, 'Dropped an email for a disabled address or a blocked sender')
      return 'Delivered over Nostr'
    }

    const earlier = unfinished.get(emailId) ?? new Map<string, boolean>()
    const missing = targets.filter((target) => !earlier.get(target.pubkey))
    const text = toUtf8(mime)
    const envelope = { mailFrom, emailId, summary: summarizeEmail(message) }
    const email: InboundEmail = {
      ...envelope,
      body:
        !missing.length || fitsInline(envelope, text, missing[0].writer.key)
          ? { mime: text.toString('utf8') }
          : { blob: await storeBlob(text, missing) },
    }

    const published = await Promise.all(
      missing.map(async ({ writer, pubkey, relays: inboxRelays }) => {
        const wrap = wrapInboundEmail(email, writer.key, pubkey)
        // Before publishing: nmail-api pushes once per wrap, and a relay that notifies too only says a message came.
        // Clients file spam away, so no phone rings for it.
        if (!spam && !earlier.has(pubkey))
          await notify({ recipientPubkey: pubkey, relays: inboxRelays, wrap, email: email.summary })
        const result = await relays.publish(inboxRelays, wrap, writer.key)
        const taken = result.accepted.length > 0
        if (!taken) {
          logger.info(
            { session: session.id, emailId, pubkey, refused: result.refused },
            'No relay of a recipient key took an email',
          )
        }
        return { pubkey, taken, retry: !taken && !refusedForGood(result) }
      }),
    )
    const takenBy = new Map([...earlier, ...published.map(({ pubkey, taken }) => [pubkey, taken] as const)])
    const retry = published.some((attempt) => attempt.retry)
    // As for the keys without inbox relays, one key of an address is enough.
    const refused = delivered.some(({ pubkeys, kept }) => !kept && !pubkeys.some((pubkey) => takenBy.get(pubkey)))
    if (retry || refused) {
      rememberUnfinished(emailId, takenBy)
      throw retry
        ? smtpError(451, '4.4.0 The recipient relays did not take the message, try again later')
        : smtpError(550, '5.2.1 The Nostr relays of a recipient refuse its mail')
    }
    await countMail(session, blocked, 'blocked')
    await countMail(session, delivered, 'received')
    await createCaughtAddresses(session)

    logger.info(
      {
        session: session.id,
        emailId: email.emailId,
        recipients: targets.filter(({ pubkey }) => takenBy.get(pubkey)).length,
        bytes: mime.length,
        ...summarize(authentication),
      },
      'Delivered an email',
    )
    return 'Delivered over Nostr'
  }

  // Kept in memory only: after a restart, the next attempt goes to every recipient again.
  function rememberUnfinished(emailId: string, reached: Map<string, boolean>): void {
    unfinished.delete(emailId)
    unfinished.set(emailId, reached)
    const [oldest] = unfinished.keys()
    if (unfinished.size > MAX_UNFINISHED) unfinished.delete(oldest)
  }

  // One blob for every recipient, on the inbox servers of each (inbox servers
  // BUD), pinned for the recipients that list them, and on the servers of the
  // keys that write the rumors, where clients that know no inbox server look.
  async function storeBlob(mime: Buffer, targets: Recipient[]): Promise<EncryptedBlob> {
    const blob = encryptBlob(mime)
    const servers = new Map<string, string[]>()
    for (const { pubkey, inboxServers } of targets) {
      for (const server of inboxServers) {
        const pinFor = servers.get(server) ?? []
        if (!pinFor.includes(pubkey)) servers.set(server, [...pinFor, pubkey])
      }
    }
    for (const server of targets.flatMap((target) => target.writer.blossomServers)) {
      if (!servers.has(server)) servers.set(server, [])
    }
    // Any writing key can sign the upload: clients find the blob by its hash.
    const stored = await blobs.upload(servers, blob, targets[0].writer.key)
    if (!stored.length) throw smtpError(451, '4.4.0 No Blossom server took the message, try again later')

    return blob
  }

  // An unexpected failure is answered as temporary so the sender retries.
  function respond<T>(
    session: SMTPServerSession,
    work: Promise<T>,
    callback: (error?: Error | null, value?: T) => void,
  ): void {
    work.then(
      (value) => callback(null, value),
      (error: SmtpError) => {
        if (error.responseCode) return callback(error)

        logger.error({ session: session.id, error }, 'SMTP command failed')
        callback(smtpError(451, '4.3.0 Temporary failure, try again later'))
      },
    )
  }

  const server = new SMTPServer({
    name: mxHost,
    banner: 'Nostr Mail',
    size: settings.current.maxReceivedMessageBytes,
    // AUTH is for submission servers, and STARTTLS is offered only with a certificate.
    disabledCommands: tls ? ['AUTH'] : ['AUTH', 'STARTTLS'],
    ...tls,
    socketTimeout: SOCKET_TIMEOUT_MS,
    closeTimeout: CLOSE_TIMEOUT_MS,
    logger: false,
    // The server reads its size limit on EHLO, MAIL FROM and DATA: a new limit applies from the next connection.
    onConnect: (session, callback) => {
      server.options.size = settings.current.maxReceivedMessageBytes
      const address = session.remoteAddress
      if (!isPublicAddress(address)) return callback()

      const open = connections.get(address) ?? 0
      if (open >= MAX_CONNECTIONS_PER_ADDRESS) {
        return callback(smtpError(421, '4.7.0 Too many connections from your address, try again later'))
      }
      connections.set(address, open + 1)
      countedSessions.add(session.id)
      callback()
    },
    onClose: (session) => {
      if (!countedSessions.delete(session.id)) return

      const open = (connections.get(session.remoteAddress) ?? 1) - 1
      if (open > 0) connections.set(session.remoteAddress, open)
      else connections.delete(session.remoteAddress)
    },
    onRcptTo: (address, session, callback) => respond(session, checkRecipient(address, session), callback),
    onData: (stream, session, callback) => respond(session, deliver(stream, session), callback),
  })
  // A connection cut during a transaction or a failed STARTTLS ends up here, and would stop the process unheard.
  server.on('error', (error: NodeJS.ErrnoException) => {
    logger.info({ code: error.code }, 'An SMTP connection failed')
  })
  return server
}

// The whole message is read even past the limit, as the client sends it anyway.
async function readMessage(stream: SMTPServerDataStream): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    if (!stream.sizeExceeded) chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

// RFC 5321 4.4: the server that delivers the message adds Return-Path and a Received line.
// RFC 7208 9.1 and RFC 8601 5: the results of the checks go on top of that Received line.
function traceHeaders(session: SMTPServerSession, mailFrom: string, mxHost: string, results: string): string {
  const date = new Date().toUTCString().replace('GMT', '+0000')
  return (
    `Return-Path: <${mailFrom}>\r\n` +
    results +
    `Received: from ${session.hostNameAppearsAs} (${session.clientHostname} [${session.remoteAddress}])\r\n` +
    `\tby ${mxHost} with ${session.transmissionType} id ${session.id};\r\n` +
    `\t${date}\r\n`
  )
}

function sameAddress(left: StoredAddress, right: StoredAddress): boolean {
  return left.domain === right.domain && left.localPart === right.localPart
}

function smtpError(responseCode: number, message: string): SmtpError {
  return Object.assign(new Error(message), { responseCode })
}
