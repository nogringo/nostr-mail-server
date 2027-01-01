import addressparser from 'nodemailer/lib/addressparser'
import { unwrapEvent } from 'nostr-tools/nip59'
import type { NostrEvent } from 'nostr-tools/pure'
import { findNpubPubkey, isReservedLocalPart, normalizeRecipient, parseEmailAddress } from './address.js'
import type { EncryptedBlob } from './blossom.js'
import { EMAIL_KIND } from './inbound.js'
import { MESSAGES, type Phrase } from './language.js'
import { isVouchedFor } from './members.js'
import { fieldValues } from './mime.js'
import { decodeKeyLocalPart, findTagValue } from './nostr.js'
import { sendsMail } from './records.js'
import type { Domain, DomainRepository } from './types.js'

export const MAX_OUTBOUND_RECIPIENTS = 50
const SHA256 = /^[0-9a-f]{64}$/

// Why a wrap addressed to a domain key is not sent, in English as its message. It is checked anew when it comes again.
export class Refusal extends Error {
  constructor(readonly text: Phrase) {
    super(text(MESSAGES.en))
  }
}

// The sender writes from its own address, and would send if somebody vouched for it.
export class NotMember extends Refusal {
  constructor(
    text: Phrase,
    readonly pubkey: string,
    readonly address: string,
  ) {
    super(text)
  }
}

// The MIME inline, or in a blob that a public email may leave in the clear.
export type OutboundBody =
  | { mime: string }
  | { blob: Pick<EncryptedBlob, 'sha256'> | Pick<EncryptedBlob, 'sha256' | 'key' | 'nonce'> }

export interface OutboundEmail {
  senderPubkey: string
  mailFrom: string
  recipients: string[]
  body: OutboundBody
}

// Nostr Mail core: a client sends mail for legacy recipients as a kind 1301
// rumor gift wrapped to the _smtp key of its own domain, the SMTP envelope in
// `mail-from` and `rcpt-to` tags.
export function openOutboundWrap(wrap: NostrEvent, domainKey: Uint8Array): OutboundEmail {
  return outboundEmailOf(unwrapOutbound(wrap, domainKey))
}

// The rumor, written by the sender: unwrapEvent checks that the seal's signer wrote it.
export function unwrapOutbound(wrap: NostrEvent, domainKey: Uint8Array): NostrEvent {
  try {
    return unwrapEvent(wrap, domainKey) as NostrEvent
  } catch {
    throw new Refusal((t) => t.refusals.unopenedWrap)
  }
}

export function outboundEmailOf(rumor: NostrEvent): OutboundEmail {
  if (rumor.kind !== EMAIL_KIND || typeof rumor.content !== 'string' || !isTagList(rumor.tags)) {
    throw new Refusal((t) => t.refusals.notAnEmail)
  }

  const mailFrom = findTagValue(rumor.tags, 'mail-from')
  if (!mailFrom) throw new Refusal((t) => t.refusals.noMailFrom)

  return { senderPubkey: rumor.pubkey, mailFrom, recipients: recipientsOf(rumor.tags), body: bodyOf(rumor) }
}

// The domain relays for the addresses it serves, once SPF and DKIM let it send.
export async function checkSender(
  repo: DomainRepository,
  domain: Domain,
  email: OutboundEmail,
  admins: string[],
): Promise<void> {
  if (!sendsMail(domain)) {
    throw new Refusal((t) => t.refusals.unsentDomain(domain.domain))
  }
  await checkBlocked(repo, email.senderPubkey)
  if (admins.includes(email.senderPubkey)) await claimFreeName(repo, domain, email)
  await checkAddress(repo, domain, email.mailFrom, email.senderPubkey, admins)
}

// An admin writes from any free name of the domain, which becomes its address: the replies reach it, and nobody else
// takes the name after it.
async function claimFreeName(repo: DomainRepository, domain: Domain, email: OutboundEmail): Promise<void> {
  const parsed = parseEmailAddress(email.mailFrom)
  if (parsed?.domain !== domain.domain || isReservedLocalPart(parsed.localPart)) return
  await repo.claimAddress(domain.domain, parsed.localPart, email.senderPubkey)
}

export async function checkBlocked(repo: DomainRepository, pubkey: string): Promise<void> {
  if (await repo.isBlockedKey(pubkey)) {
    throw new Refusal((t) => t.refusals.blockedKey)
  }
}

// DMARC aligns the From address with the domain's DKIM signature, so it has to
// be the sender's own on the domain too.
export async function checkAuthor(
  repo: DomainRepository,
  domain: Domain,
  senderPubkey: string,
  mime: Buffer,
  admins: string[],
): Promise<void> {
  const fields = fieldValues(mime, 'from')
  const addresses = fields.length === 1 ? addressparser(fields[0], { flatten: true }) : []
  if (addresses.length !== 1) {
    throw new Refusal((t) => t.refusals.oneFrom)
  }

  const [{ address }] = addresses
  await checkAddress(repo, domain, address, senderPubkey, admins)
}

// A sender writes from the addresses that deliver to its key, private and disabled ones included: those an admin gave
// it, and those it created and its npub address, where it has one, for an admin, or for a key somebody vouches for unless
// only the admins send from the domain.
async function checkAddress(
  repo: DomainRepository,
  domain: Domain,
  address: string,
  pubkey: string,
  admins: string[],
): Promise<void> {
  const parsed = parseEmailAddress(address)
  if (parsed?.domain === domain.domain) {
    const isNpub = (await findNpubPubkey(repo, domain, parsed.localPart)) === pubkey
    const stored = isNpub ? null : await repo.findAddress(domain.domain, parsed.localPart)
    if (isNpub || stored?.pubkeys.includes(pubkey)) {
      // Only an admin creates addresses for another key, and picks the key of a catch-all.
      const given = stored && (stored.createdBy !== pubkey || domain.catchAllPubkey === pubkey)
      if (given || admins.includes(pubkey)) return
      if (domain.sending === 'admins') throw new Refusal((t) => t.refusals.receiveOnly(address, domain.domain))
      if (await isVouchedFor(repo, admins, pubkey)) return
      throw new NotMember((t) => t.refusals.notMember(address), pubkey, `${parsed.localPart}@${parsed.domain}`)
    }
    if (decodeKeyLocalPart(parsed.localPart) === pubkey) {
      throw new Refusal((t) => t.refusals.noPublicAddress(address, domain.domain))
    }
  }
  throw new Refusal((t) => t.refusals.notSenderAddress(address))
}

function recipientsOf(tags: string[][]): string[] {
  const recipients = new Map<string, string>()
  for (const [name, value] of tags) {
    if (name !== 'rcpt-to') continue

    const recipient = normalizeRecipient(value ?? '')
    if (!recipient) {
      throw new Refusal((t) => t.refusals.notRelayable(value))
    }
    recipients.set(recipient.toLowerCase(), recipient)
  }

  if (!recipients.size) throw new Refusal((t) => t.refusals.noRcptTo)
  if (recipients.size > MAX_OUTBOUND_RECIPIENTS) {
    throw new Refusal((t) => t.refusals.tooManyRecipients(MAX_OUTBOUND_RECIPIENTS))
  }
  return [...recipients.values()]
}

// Nostr Mail large MIME: an empty content and tags pointing to the blob.
function bodyOf({ content, tags }: NostrEvent): OutboundBody {
  const sha256 = findTagValue(tags, 'x')
  if (!sha256) {
    if (!content) throw new Refusal((t) => t.refusals.empty)
    return { mime: content }
  }
  if (!SHA256.test(sha256)) {
    throw new Refusal((t) => t.refusals.invalidBlobHash)
  }

  const algorithm = findTagValue(tags, 'encryption-algorithm')
  const key = findTagValue(tags, 'decryption-key')
  const nonce = findTagValue(tags, 'decryption-nonce')
  if (algorithm === undefined && key === undefined && nonce === undefined) return { blob: { sha256 } }
  if (algorithm !== 'aes-gcm' || !key || !nonce) {
    throw new Refusal((t) => t.refusals.noBlobKey)
  }
  return { blob: { sha256, key, nonce } }
}

function isTagList(tags: unknown): tags is string[][] {
  return Array.isArray(tags) && tags.every((tag) => Array.isArray(tag) && tag.every((part) => typeof part === 'string'))
}
