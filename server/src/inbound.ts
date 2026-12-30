import { createHash } from 'node:crypto'
import { createRumor, wrapEvent } from 'nostr-tools/nip59'
import type { NostrEvent } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import type { EncryptedBlob } from './blossom.js'
import { type Language, pickLanguage } from './language.js'
import { type EmailSummary, NO_PUSH, type PushNotifier, summarizeEmail } from './push.js'
import type { RelayNetwork } from './relays.js'
import type { Domain } from './types.js'

export const EMAIL_KIND = 1301
// Relays commonly refuse events over 65536 bytes (strfry's default `maxEventSize`). NIP-44 pads in steps: a rumor of
// up to this size, as JSON, gives a gift wrap of 55 KB, and one more byte gives 66 KB.
export const MAX_INLINE_RUMOR_BYTES = 28 * 1024

// The MIME itself, or the Blossom blob holding it once it is too large.
export type EmailBody = { mime: string } | { blob: Pick<EncryptedBlob, 'sha256' | 'key' | 'nonce'> }

export interface InboundEmail {
  mailFrom: string
  emailId: string
  summary: EmailSummary
  body: EmailBody
}

// Nostr Mail core: mail received over SMTP is written on the sender's behalf by
// the domain's _smtp key, with the envelope sender in `mail-from`. A complaint
// no domain key is left for is written by the server's own key.
export function wrapInboundEmail(email: InboundEmail, writerKey: Uint8Array, recipientPubkey: string): NostrEvent {
  return wrapEvent(rumorOf(email), writerKey, recipientPubkey)
}

// Whether the relays take the email with its MIME in the rumor.
export function fitsInline(email: Omit<InboundEmail, 'body'>, mime: Buffer, writerKey: Uint8Array): boolean {
  // The JSON is never shorter than the MIME, which may be too large to encode for nothing.
  if (mime.length > MAX_INLINE_RUMOR_BYTES) return false

  const rumor = createRumor(rumorOf({ ...email, body: { mime: mime.toString('utf8') } }), writerKey)
  return Buffer.byteLength(JSON.stringify(rumor)) <= MAX_INLINE_RUMOR_BYTES
}

// Sends a key an email the server writes itself, in the language of its profile, with the null reverse-path of
// automatic mail (RFC 5321 4.5.5). It always goes inline: `fits` tells whether a message is small enough. Returns the
// relays that took it.
export async function sendServerEmail(
  network: RelayNetwork,
  domain: Domain,
  recipientPubkey: string,
  write: (language: Language, fits: (message: Buffer) => boolean) => Buffer,
  notify: PushNotifier = NO_PUSH,
): Promise<string[]> {
  const { relays, languages } = await network.findInbox(recipientPubkey)
  const domainKey = hexToBytes(domain.bridgePrivateKey)
  const describe = (message: Buffer) => ({
    mailFrom: '',
    emailId: emailIdOf(message),
    summary: summarizeEmail(message),
  })
  const message = write(pickLanguage(languages), (draft) => fitsInline(describe(draft), draft, domainKey))
  const email = { ...describe(message), body: { mime: message.toString('utf8') } }
  const wrap = wrapInboundEmail(email, domainKey, recipientPubkey)
  // Before publishing, as for the mail received over SMTP.
  if (relays.length) await notify({ recipientPubkey, relays, wrap, email: email.summary })
  return (await network.publish(relays, wrap, domainKey)).accepted
}

function rumorOf(email: InboundEmail) {
  return {
    kind: EMAIL_KIND,
    tags: [
      ['email-id', email.emailId],
      ['mail-from', email.mailFrom],
      ...summaryTags(email.summary),
      ...blobTags(email.body),
    ],
    content: 'mime' in email.body ? email.body.mime : '',
  }
}

// Nostr Mail large MIME: lets a client list the email without fetching its blob.
function summaryTags({ from, subject }: EmailSummary): string[][] {
  return [...(from ? [['from', from.address]] : []), ...(subject ? [['subject', subject]] : [])]
}

// Nostr Mail large MIME: an empty content and these tags point to the blob.
function blobTags(body: EmailBody): string[][] {
  if (!('blob' in body)) return []

  return [
    ['x', body.blob.sha256],
    ['encryption-algorithm', 'aes-gcm'],
    ['decryption-key', body.blob.key],
    ['decryption-nonce', body.blob.nonce],
  ]
}

// Derived from the message, so a delivery the sender retries keeps its id.
export function emailIdOf(message: Buffer): string {
  return createHash('sha256').update(message).digest('hex')
}
