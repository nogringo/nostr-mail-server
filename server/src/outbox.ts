import type { NostrEvent } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import { parseEmailAddress } from './address.js'
import { AUTH_TAG_BYTES, type BlobStore, decryptBlob } from './blossom.js'
import { deliveryReport, type FailedRecipient } from './bounce.js'
import type { DeliveryResult, MailTransport } from './delivery.js'
import { signMessage } from './dkim.js'
import { MAX_INLINE_MIME_BYTES, sendServerEmail } from './inbound.js'
import { type Language, MESSAGES, type Phrase, pickLanguage } from './language.js'
import { announceRequest } from './notices.js'
import {
  checkAuthor,
  checkBlocked,
  checkSender,
  NotMember,
  type OutboundEmail,
  openOutboundWrap,
  outboundEmailOf,
  Refusal,
  unwrapOutbound,
} from './outbound.js'
import { NO_PUSH, type PushNotifier } from './push.js'
import { QuotaKeeper } from './quotas.js'
import type { RelayNetwork } from './relays.js'
import type { SettingsStore } from './settings.js'
import { inTurn } from './turn.js'
import type { Domain, DomainRepository, OutboundMessage, RecipientOutcome } from './types.js'

export const GIFT_WRAP_KIND = 1059
const MAX_CLOCK_SKEW_SECONDS = 3600
const TICK_MS = 30_000
const PRUNE_MS = 60 * 60_000
// The emails being sent at once, each held in memory meanwhile, and those of one sender among them: a mail server that
// drags on only holds back the mail of those who write to it.
const MAX_ATTEMPTS = 10
const MAX_ATTEMPTS_PER_SENDER = 3
const RETRY_DELAYS_MINUTES = [5, 15, 30, 60, 120, 240, 480]
// RFC 5321 4.5.4.1: a sender gives up after four or five days.
const GIVE_UP_MS = 4 * 24 * 3600_000
// NIP-59 dates a wrap up to two days back, then it has as long as an email to get through.
export const MAX_WRAP_AGE_SECONDS = 2 * 24 * 3600 + GIVE_UP_MS / 1000
// Longer than a wrap may be old, plus the clock skew, so a wrap sent again is still known and not sent twice.
const KEEP_MS = 7 * 24 * 3600_000
// A client may upload a blob well before its wrap gets through, one past its hourly quota for instance.
const UNCLAIMED_BLOB_MS = 24 * 3600_000
// A refusal waits no longer for the profile of the sender, then goes in English. The lookup goes on for the next one.
const LANGUAGE_WAIT_MS = 2000
const STOP_MS = 30_000

// The wrap is not taken for now: the client sends it again later.
export class RateLimited extends Refusal {}

export interface OutboxLogger {
  info(details: object, message: string): void
  error(details: object, message: string): void
}

// Sends the mail clients gift wrap to the domain keys. A wrap is checked and
// queued as it arrives, then delivered over SMTP and retried while the
// recipient's server defers it.
export class Outbox {
  // Wraps being checked, with their answer.
  private readonly handling = new Map<string, Promise<string | null>>()
  private timer: NodeJS.Timeout | undefined
  private prunedAt = 0
  // The emails being sent, by wrap.
  private readonly attempts = new Map<string, { sender: string | null; done: Promise<void> }>()
  private readonly startInTurn = inTurn()
  private readonly queueInTurn = inTurn()
  private stopped = false

  constructor(
    private readonly repo: DomainRepository,
    private readonly relays: RelayNetwork,
    private readonly blobs: BlobStore,
    private readonly transport: MailTransport,
    private readonly settings: SettingsStore,
    // The name the server greets the recipients' servers with.
    private readonly mxHost: string,
    private readonly logger: OutboxLogger,
    private readonly admins: string[] = [],
    private readonly quotas = new QuotaKeeper(repo, settings, admins),
    private readonly notify: PushNotifier = NO_PUSH,
  ) {}

  start(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS)
    void this.tick()
  }

  // Waits a while for the emails being sent: one cut off before its outcome is written down may go out twice.
  async stop(): Promise<void> {
    clearInterval(this.timer)
    this.stopped = true
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, STOP_MS).unref())
    await Promise.race([this.deliverDue(), timeout])
  }

  async tick(): Promise<void> {
    try {
      await this.startDue()
      if (Date.now() - this.prunedAt >= PRUNE_MS) {
        await this.repo.pruneOutboundMessages(new Date(Date.now() - KEEP_MS))
        await this.repo.pruneBlobs(new Date(Date.now() - UNCLAIMED_BLOB_MS))
        this.prunedAt = Date.now()
      }
    } catch (error) {
      this.logger.error({ error }, 'The outbox could not run')
    }
  }

  // Returns the NIP-01 message the wrap is refused with, in the language of the sender, or null once it is queued or
  // was queued before. A copy that comes while the wrap is checked gets the same answer. The IP address is the client's.
  receive(wrap: NostrEvent, bridgePubkey: string, ip?: string): Promise<string | null> {
    const handling = this.handling.get(wrap.id)
    if (handling) return handling

    const answer = this.queue(wrap, bridgePubkey, ip).finally(() => this.handling.delete(wrap.id))
    this.handling.set(wrap.id, answer)
    return answer
  }

  // An email waiting for the blob that just came goes out at once.
  async blobUploaded(sha256: string): Promise<void> {
    if (await this.repo.wakeBlobRecipients(sha256)) await this.startDue()
  }

  // Sends what is due, and waits until no email is being sent.
  async deliverDue(): Promise<void> {
    await this.startDue()
    while (this.attempts.size) await Promise.all([...this.attempts.values()].map((attempt) => attempt.done))
  }

  // Starts the emails that are due while there is a place for them. In turn, or two calls would start the same ones.
  private startDue(): Promise<void> {
    return this.startInTurn(async () => {
      while (!this.stopped && this.attempts.size < MAX_ATTEMPTS) {
        const due = await this.repo.listDueOutboundMessages(MAX_ATTEMPTS - this.attempts.size, {
          wrapIds: [...this.attempts.keys()],
          senders: this.busySenders(),
        })
        if (!due.length || this.stopped) return

        for (const message of due) {
          const sender = message.senderPubkey
          if (sender && this.busySenders().includes(sender)) continue
          this.attempts.set(message.wrapId, { sender, done: this.run(message) })
        }
      }
    })
  }

  private busySenders(): string[] {
    const counts = new Map<string, number>()
    for (const { sender } of this.attempts.values()) {
      if (sender) counts.set(sender, (counts.get(sender) ?? 0) + 1)
    }
    return [...counts].filter(([, count]) => count >= MAX_ATTEMPTS_PER_SENDER).map(([sender]) => sender)
  }

  // The place goes to the next email, unless the outcome could not be written down: this one is still due then, and
  // would go out again at once.
  private async run(message: OutboundMessage): Promise<void> {
    try {
      await this.attempt(message).finally(() => this.attempts.delete(message.wrapId))
      await this.startDue()
    } catch (error) {
      this.logger.error({ wrapId: message.wrapId, error }, 'The outbox could not deliver')
    }
  }

  private async queue(wrap: NostrEvent, bridgePubkey: string, ip?: string): Promise<string | null> {
    if (await this.repo.hasOutboundMessage(wrap.id)) return null
    const domain = await this.repo.findDomainByBridgePubkey(bridgePubkey)
    if (!domain) return null

    let sender: string | undefined
    try {
      const rumor = unwrapOutbound(wrap, hexToBytes(domain.bridgePrivateKey))
      sender = rumor.pubkey
      const email = outboundEmailOf(rumor)
      await checkSender(this.repo, domain, email, this.admins)
      // In turn, or several emails sent together would each fit in what is left of the quotas.
      await this.queueInTurn(() => this.queueWithinQuotas(wrap, domain, email, ip))
    } catch (error) {
      if (!(error instanceof Refusal)) throw error

      const reason = error instanceof NotMember ? await this.askAdmins(error, ip) : error.text
      this.logger.info({ wrapId: wrap.id, domain: domain.domain, reason: reason(MESSAGES.en) }, 'Refused an email')
      const language = sender ? await this.languageOf(sender) : 'en'
      return `${error instanceof RateLimited ? 'rate-limited' : 'blocked'}: ${reason(MESSAGES[language])}`
    }

    void this.startDue().catch((error) => this.logger.error({ error }, 'The outbox could not deliver'))
    return null
  }

  // Trying to send asks the admins to make the sender a member, once. Returns the refusal, which says so while they
  // have not answered.
  private async askAdmins({ text, pubkey, address }: NotMember, ip: string | undefined): Promise<Phrase> {
    let request = await this.repo.findRequest(pubkey)
    if (!request && ip && this.quotas.takeRequest(pubkey, ip)) {
      if (await this.repo.addAttempt(pubkey, address)) {
        const { admins, settings, mxHost, notify } = this
        const asked = { pubkey, message: null, triedFrom: address }
        void announceRequest(this.repo, this.relays, { admins, settings, mxHost, notify }, asked, this.logger)
      }
      request = await this.repo.findRequest(pubkey)
    }
    if (!request || request.refused) return text

    const asked: Phrase = (t) => t.refusals.adminsAsked(text(t))
    if (request.written) return asked
    // In deploy/, the site answers on the MX host.
    const dashboard = `https://${this.mxHost}/dashboard`
    return (t) => t.refusals.tellAdmins(asked(t), dashboard)
  }

  private async languageOf(pubkey: string): Promise<Language> {
    const languages = this.relays.findInbox(pubkey).then(
      (inbox) => inbox.languages,
      () => [],
    )
    const timeout = new Promise<string[]>((resolve) => setTimeout(resolve, LANGUAGE_WAIT_MS, []).unref())
    return pickLanguage(await Promise.race([languages, timeout]))
  }

  private async queueWithinQuotas(wrap: NostrEvent, domain: Domain, email: OutboundEmail, ip?: string): Promise<void> {
    const { senderPubkey, recipients } = email
    const quota = await this.quotas.exceededRecipients(senderPubkey, recipients.length)
    if (quota !== null) {
      throw new Refusal((t) => t.refusals.keyQuota(quota))
    }
    this.checkIpQuota(email, ip)

    await this.repo.addOutboundMessage({
      wrapId: wrap.id,
      bridgePubkey: domain.bridgePubkey,
      wrap,
      senderPubkey,
      recipients,
      blobSha256: 'blob' in email.body ? email.body.blob.sha256 : undefined,
    })
    await this.quotas.recordRecipients(senderPubkey, recipients.length)
    if (ip) this.quotas.recordIpRecipients(ip, recipients.length)
    const sender = parseEmailAddress(email.mailFrom)
    if (sender) await this.repo.countMail(domain.domain, sender.localPart, 'sent')
    this.logger.info({ wrapId: wrap.id, domain: domain.domain, recipients: recipients.length }, 'Queued an email')
  }

  // A mail that could never fit in the hourly quota is refused, one that fits later waits.
  private checkIpQuota(email: OutboundEmail, ip: string | undefined): void {
    const recipients = email.recipients.length
    const quota = ip ? this.quotas.exceededIpRecipients(email.senderPubkey, ip, recipients) : null
    if (quota === null) return

    const limit: Phrase = (t) => t.refusals.ipQuota(quota)
    if (recipients > quota) throw new Refusal(limit)
    throw new RateLimited((t) => t.refusals.tryLater(limit(t)))
  }

  private async attempt(message: OutboundMessage): Promise<void> {
    const addresses = message.recipients.map((recipient) => recipient.address)
    const domain = await this.repo.findDomainByBridgePubkey(message.bridgePubkey)

    let email: OutboundEmail | undefined
    let mime: Buffer | undefined
    let results: Map<string, DeliveryResult>
    try {
      if (!domain) throw new Refusal((t) => t.refusals.domainGone)
      email = openOutboundWrap(message.wrap, hexToBytes(domain.bridgePrivateKey))
      await checkBlocked(this.repo, email.senderPubkey)
      mime = await this.loadMime(domain, email)
      await checkAuthor(this.repo, domain, email.senderPubkey, mime, this.admins)
      results = await this.send(email.mailFrom, addresses, await signMessage(mime, domain))
    } catch (error) {
      const result: DeliveryResult =
        error instanceof Refusal
          ? { status: 'failed', response: error.message }
          : { status: 'deferred', response: (error as Error).message }
      results = new Map(addresses.map((address) => [address, result]))
    }

    const outcomes = new Map<string, RecipientOutcome>()
    for (const { address, attempts } of message.recipients) {
      const result = results.get(address) ?? { status: 'deferred', response: 'Not attempted' }
      outcomes.set(address, outcomeOf(result, attempts, message.receivedAt))
    }
    await this.repo.recordOutcomes(message.wrapId, outcomes)

    const counts = { delivered: 0, pending: 0, failed: 0 }
    for (const outcome of outcomes.values()) counts[outcome.status]++
    const responses = [...new Set([...outcomes.values()].filter(isUndelivered).map((outcome) => outcome.response))]
    this.logger.info(
      { wrapId: message.wrapId, domain: domain?.domain, ...counts, ...(responses.length ? { responses } : {}) },
      'Attempted an email',
    )

    const failed = [...outcomes]
      .filter(([, outcome]) => outcome.status === 'failed')
      .map(([address, { response }]) => ({ address, response }))
    if (domain && email && failed.length) {
      await this.bounce(domain, email, { failed, original: mime, arrivalDate: new Date(message.receivedAt) })
    }
  }

  // The sender gets the report in an email from the domain key, once: one that no relay takes is lost.
  private async bounce(
    domain: Domain,
    email: OutboundEmail,
    { failed, original, arrivalDate }: { failed: FailedRecipient[]; original?: Buffer; arrivalDate: Date },
  ): Promise<void> {
    try {
      const write = (language: Language) =>
        deliveryReport({
          domain: domain.domain,
          reportingMta: this.mxHost,
          mailFrom: email.mailFrom,
          arrivalDate,
          failed,
          original,
          maxBytes: MAX_INLINE_MIME_BYTES,
          language,
        })
      const accepted = await sendServerEmail(this.relays, domain, email.senderPubkey, write)
      this.logger.info(
        { domain: domain.domain, recipients: failed.length, relays: accepted.length },
        accepted.length ? 'Returned a delivery report to the sender' : 'No relay took the delivery report',
      )
    } catch (error) {
      this.logger.error({ domain: domain.domain, error }, 'The delivery report could not be written')
    }
  }

  // The blob is on the server when the client read the domain's current lists.
  // Otherwise it is looked for on the servers the client uploads to: those the
  // domain key announced before, then the sender's own.
  private async loadMime(domain: Domain, email: OutboundEmail): Promise<Buffer> {
    if ('mime' in email.body) return toCrlf(Buffer.from(email.body.mime))

    const { blob } = email.body
    const { sha256 } = blob
    const settings = this.settings.current
    const maxBytes = settings.maxSentMessageBytes + AUTH_TAG_BYTES
    const servers = [...new Set([...domain.blossomServers, ...settings.blossomServers])]
    let bytes = (await this.repo.findBlob(sha256))?.data ?? (await this.blobs.download(servers, sha256, maxBytes))
    if (!bytes) {
      const { blossomServers } = await this.relays.findInbox(email.senderPubkey)
      const others = blossomServers.filter((server) => !servers.includes(server))
      bytes = await this.blobs.download(others, sha256, maxBytes)
    }
    if (!bytes) throw new Error('The email blob is on no Blossom server')
    if (!('key' in blob)) return toCrlf(bytes)

    try {
      return toCrlf(decryptBlob(bytes, blob.key, blob.nonce))
    } catch {
      throw new Refusal((t) => t.refusals.undecryptableBlob)
    }
  }

  private async send(mailFrom: string, recipients: string[], message: Buffer): Promise<Map<string, DeliveryResult>> {
    const byDomain = new Map<string, string[]>()
    for (const recipient of recipients) {
      const domain = recipient.slice(recipient.lastIndexOf('@') + 1)
      byDomain.set(domain, [...(byDomain.get(domain) ?? []), recipient])
    }
    const results = await Promise.all(
      [...byDomain].map(([domain, group]) => this.transport.deliver(domain, mailFrom, group, message)),
    )
    return new Map(results.flatMap((result) => [...result]))
  }
}

function outcomeOf(result: DeliveryResult, attempts: number, receivedAt: string): RecipientOutcome {
  // Postgres stores no NUL in a text.
  const response = result.response.replaceAll('\0', '')
  if (result.status !== 'deferred') return { status: result.status, response }
  if (Date.now() - Date.parse(receivedAt) >= GIVE_UP_MS) {
    return { status: 'failed', response: `Gave up after 4 days: ${response}` }
  }

  const delay = RETRY_DELAYS_MINUTES[Math.min(attempts, RETRY_DELAYS_MINUTES.length - 1)]
  return { status: 'pending', response, nextAttemptAt: new Date(Date.now() + delay * 60_000) }
}

function isUndelivered(outcome: RecipientOutcome): boolean {
  return outcome.status !== 'delivered'
}

// SMTP and DKIM work on CRLF lines, clients often write LF.
function toCrlf(message: Buffer): Buffer {
  return Buffer.from(message.toString('latin1').replace(/\r?\n/g, '\r\n'), 'latin1')
}

// Returns why the date of the wrap is refused, or null.
export function checkWrapDate(wrap: NostrEvent): string | null {
  if (wrap.created_at > now() + MAX_CLOCK_SKEW_SECONDS) return 'dated in the future'
  if (wrap.created_at < now() - MAX_WRAP_AGE_SECONDS) return 'dated too far back'
  return null
}

function now(): number {
  return Math.floor(Date.now() / 1000)
}
