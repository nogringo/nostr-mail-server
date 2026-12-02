import type { DNSResolver } from 'mailauth'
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
  catchesAddress,
  findMailbox,
  POSTMASTER_LOCAL_PART,
  parseEmailAddress,
} from './address.js'
import { authenticateMessage, dmarcRejection, removeForgedResults, summarize } from './authentication.js'
import { type BlobStore, type EncryptedBlob, encryptBlob } from './blossom.js'
import { DomainSigners } from './bunker.js'
import { type DnsblCheck, isPublicAddress, NO_DNSBL } from './dnsbl.js'
import {
  emailIdOf,
  type InboundEmail,
  MAX_BUNKER_INLINE_MIME_BYTES,
  MAX_INLINE_MIME_BYTES,
  wrapInboundEmail,
} from './inbound.js'
import { decodedField, removeFields } from './mime.js'
import { NO_PUSH, type PushNotifier, summarizeEmail } from './push.js'
import { QuotaKeeper } from './quotas.js'
import type { Inbox, RelayNetwork } from './relays.js'
import { blocksSender, senderNames } from './senders.js'
import type { SettingsStore } from './settings.js'
import { type KeySigner, localSigner, SignerRefusal, SignerUnavailable } from './signer.js'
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
// The From and Subject an abuse report is listed with on the site.
const MAX_LISTED_CHARS = 300
// Rspamd's own field, which clients file mail by: one the sender wrote is dropped once the filter checked.
const SPAM_FIELD = 'X-Spam'

// The key that writes the mail to Nostr, and the Blossom servers it lists.
interface Writer {
  signer: KeySigner
  blossomServers: string[]
  maxInlineMimeBytes: number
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
  // The catch-all domain that creates the address once a message to it is delivered.
  catchingDomain?: Domain
  address?: StoredAddress
}

// What one recipient of the transaction stands for: the keys it reaches, none for a disabled address.
interface Delivery {
  pubkeys: string[]
  address?: StoredAddress
}

interface CaughtAddress {
  domain: Domain
  localPart: string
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

// Receives mail for the verified domains and publishes it to the recipients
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
    signers = new DomainSigners(),
    quotas = new QuotaKeeper(repo, settings, adminPubkeys),
    dnsbl = NO_DNSBL,
    spamCheck = NO_SPAM_CHECK,
    notify = NO_PUSH,
  }: {
    logger?: SmtpLogger
    tls?: TlsCredentials
    signers?: DomainSigners
    quotas?: QuotaKeeper
    dnsbl?: DnsblCheck
    spamCheck?: SpamCheck
    notify?: PushNotifier
  } = {},
): SMTPServer {
  // Keyed by envelope, which the server replaces for every transaction.
  const recipients = new WeakMap<SMTPServerEnvelope, Recipient[]>()
  const deliveries = new WeakMap<SMTPServerEnvelope, Delivery[]>()
  const abuseDomains = new WeakMap<SMTPServerEnvelope, Set<string>>()
  // Transactions that name abuse@ or postmaster@, which get through the blocklists and the spam filter.
  const roleMail = new WeakSet<SMTPServerEnvelope>()
  const caughtAddresses = new WeakMap<SMTPServerEnvelope, CaughtAddress[]>()
  const refusedRecipients = new WeakMap<SMTPServerSession, number>()
  const connections = new Map<string, number>()
  const countedSessions = new Set<string>()
  const serverSigner = localSigner(serverPrivateKey)

  function serverWriter(): Writer {
    return {
      signer: serverSigner,
      blossomServers: settings.current.blossomServers,
      maxInlineMimeBytes: MAX_INLINE_MIME_BYTES,
    }
  }

  function domainWriter(domain: Domain): Writer {
    return {
      signer: signers.forDomain(domain),
      blossomServers: domain.blossomServers,
      maxInlineMimeBytes: domain.bridgeBunker ? MAX_BUNKER_INLINE_MIME_BYTES : MAX_INLINE_MIME_BYTES,
    }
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
    const accepted = recipients.get(session.envelope) ?? []
    if (accepted.length >= MAX_RECIPIENTS) throw smtpError(452, '4.5.3 Too many recipients')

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

    const { targets, catchingDomain } = found

    const added = targets.filter((target) => !accepted.some((recipient) => recipient.pubkey === target.pubkey))
    const inboxes = await Promise.all(added.map((target) => relays.findInbox(target.pubkey)))
    // A complaint is kept on the server anyway, and mail to several keys goes on to those that can get it.
    const unreachable = inboxes.filter((inbox) => !inbox.relays.length).length
    if (!abuse && unreachable && unreachable === targets.length) {
      throw smtpError(450, '4.2.0 The recipient has no Nostr inbox relays yet')
    }

    added.forEach((target, index) => {
      if (inboxes[index].relays.length) accepted.push({ ...target, ...inboxes[index] })
      else logger.info({ session: session.id, pubkey: target.pubkey }, 'A recipient key has no inbox relays')
    })
    recipients.set(session.envelope, accepted)
    if (abuse || postmaster) roleMail.add(session.envelope)
    if (abuse) {
      abuseDomains.set(session.envelope, (abuseDomains.get(session.envelope) ?? new Set()).add(parsed.domain))
    }
    if (catchingDomain) {
      const caught = caughtAddresses.get(session.envelope) ?? []
      caughtAddresses.set(session.envelope, [...caught, { domain: catchingDomain, localPart: parsed.localPart }])
    }

    const listed = deliveries.get(session.envelope) ?? []
    const stored = found.address
    const named = stored && listed.some((other) => other.address && sameAddress(other.address, stored))
    if (!named) {
      deliveries.set(session.envelope, [
        ...listed,
        { pubkeys: targets.map((target) => target.pubkey), address: stored },
      ])
    }
  }

  async function findTargets(name: string, localPart: string): Promise<Found | null> {
    const domain = await repo.findVerifiedDomain(name)
    if (!domain) return null

    const mailbox = await findMailbox(repo, name, localPart)
    if (!mailbox) {
      if (!(await catchesAddress(repo, quotas, domain, localPart))) return null
      return { targets: [{ writer: domainWriter(domain), pubkey: domain.pubkey }], catchingDomain: domain }
    }
    const address = mailbox.stored ? { domain: name, localPart, blockedSenders: mailbox.blockedSenders } : undefined
    // Accepted like the others, so the sender cannot tell the address is disabled.
    if (!mailbox.enabled) return { targets: [], address }
    return { targets: mailbox.pubkeys.map((pubkey) => ({ writer: domainWriter(domain), pubkey })), address }
  }

  // A complaint reaches the admins, and the owner of the domain while it has one,
  // whoever abuse@ is declared to. The server takes complaints about itself and
  // about every domain it sent mail for, suspended or released since.
  async function findComplaintTargets(name: string): Promise<Found | null> {
    const owned = await repo.findOwnedDomain(name)
    if (owned) return { targets: await roleTargets(owned, ABUSE_LOCAL_PART, adminPubkeys) }
    if (name !== mxHost && !(await repo.hasServedDomain(name)) && !(await repo.findSuspension(name))) return null

    return { targets: adminTargets() }
  }

  // postmaster@ of a domain in service reaches its owner, whoever it is declared to, and postmaster@MX_HOST
  // reaches the admins. Unlike a complaint, it is not kept, and it waits for inbox relays like other mail.
  async function findPostmasterTargets(name: string): Promise<Found | null> {
    if (name === mxHost) return adminPubkeys.length ? { targets: adminTargets() } : null

    const domain = await repo.findVerifiedDomain(name)
    return domain && { targets: await roleTargets(domain, POSTMASTER_LOCAL_PART, []) }
  }

  // A role address declared and disabled stops reaching its own keys, never the owner.
  async function roleTargets(domain: Domain, localPart: string, others: string[]): Promise<Target[]> {
    const declared = await repo.findAddress(domain.domain, localPart)
    const pubkeys = [...(declared?.enabled ? declared.pubkeys : []), domain.pubkey, ...others]
    return [...new Set(pubkeys)].map((pubkey) => ({ writer: domainWriter(domain), pubkey }))
  }

  function adminTargets(): Target[] {
    const writer = serverWriter()
    return adminPubkeys.map((pubkey) => ({ writer, pubkey }))
  }

  // An address that fails to be created only misses from the list: the message is delivered already.
  async function createCaughtAddresses(session: SMTPServerSession): Promise<void> {
    for (const { domain, localPart } of caughtAddresses.get(session.envelope) ?? []) {
      try {
        if (await catchAddress(repo, quotas, domain, localPart)) {
          await repo.countMail(domain.domain, localPart, 'received')
        }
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
    if (!result || roleMail.has(session.envelope)) return result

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
      throw smtpError(552, `5.3.4 Messages are limited to ${settings.current.maxMessageBytes} bytes`)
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

    const accepted = recipients.get(session.envelope) ?? []
    const named = deliveries.get(session.envelope) ?? []
    const senders = senderNames(message, mailFrom)
    const blocked = named.filter(
      ({ pubkeys, address }) => address && (!pubkeys.length || blocksSender(address.blockedSenders, senders)),
    )
    const delivered = named.filter((delivery) => !blocked.includes(delivery))
    const reached = new Set(delivered.flatMap((delivery) => delivery.pubkeys))
    const targets = accepted.filter((recipient) => reached.has(recipient.pubkey))

    const filtered =
      targets.length || abuseDomains.has(session.envelope) ? await checkSpam(message, session, mailFrom) : null
    const spam = filtered !== null && filtered.verdict !== 'ham'
    const results = authentication.headers + (spam ? `${SPAM_FIELD}: Yes\r\n` : '')
    const received = removeForgedResults(message, mxHost)
    const mime = Buffer.concat([
      Buffer.from(traceHeaders(session, mailFrom, mxHost, results)),
      filtered ? removeFields(received, SPAM_FIELD) : received,
    ])
    const emailId = emailIdOf(message)
    // Kept before going to Nostr, so the site has the report even while the relays fail.
    for (const domain of abuseDomains.get(session.envelope) ?? []) {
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
      if (abuseDomains.has(session.envelope)) return 'Kept on this server'

      logger.info({ session: session.id, emailId }, 'Dropped an email for a disabled address or a blocked sender')
      return 'Delivered over Nostr'
    }

    const maxInlineBytes = Math.min(...targets.map((target) => target.writer.maxInlineMimeBytes))
    const email: InboundEmail = {
      mailFrom,
      emailId,
      body: mime.length < maxInlineBytes ? { mime: mime.toString('utf8') } : { blob: await storeBlob(mime, targets) },
    }

    // Clients file spam away, so no phone rings for it.
    const summary = spam ? null : summarizeEmail(message)
    let published: boolean[]
    try {
      published = await Promise.all(
        targets.map(async ({ writer, pubkey, relays: inboxRelays }) => {
          const wrap = await wrapInboundEmail(email, writer.signer, pubkey)
          // Before publishing: nmail-api pushes once per wrap, and a relay that notifies too only says a message came.
          if (summary) await notify({ recipientPubkey: pubkey, relays: inboxRelays, wrap, email: summary })
          const accepted = await relays.publish(inboxRelays, wrap, writer.signer)
          return accepted.length > 0
        }),
      )
    } catch (error) {
      if (!(error instanceof SignerUnavailable || error instanceof SignerRefusal)) throw error
      logger.info({ session: session.id, reason: error.message }, 'The bunker of a domain key did not write an email')
      throw smtpError(451, '4.4.0 The key of the recipient domain is not available, try again later')
    }

    if (published.includes(false)) {
      throw smtpError(451, '4.4.0 The recipient relays did not take the message, try again later')
    }
    await countMail(session, blocked, 'blocked')
    await countMail(session, delivered, 'received')
    await createCaughtAddresses(session)

    logger.info(
      {
        session: session.id,
        emailId: email.emailId,
        recipients: targets.length,
        bytes: mime.length,
        ...summarize(authentication),
      },
      'Delivered an email',
    )
    return 'Delivered over Nostr'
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
    const stored = await blobs.upload(servers, blob, targets[0].writer.signer)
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
    size: settings.current.maxMessageBytes,
    // AUTH is for submission servers, and STARTTLS is offered only with a certificate.
    disabledCommands: tls ? ['AUTH'] : ['AUTH', 'STARTTLS'],
    ...tls,
    socketTimeout: SOCKET_TIMEOUT_MS,
    logger: false,
    // The server reads its size limit on EHLO, MAIL FROM and DATA: a new limit applies from the next connection.
    onConnect: (session, callback) => {
      server.options.size = settings.current.maxMessageBytes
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
