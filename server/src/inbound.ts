import { createHash } from 'node:crypto'
import { wrapEvent } from 'nostr-tools/nip59'
import type { NostrEvent } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import type { EncryptedBlob } from './blossom.js'
import { type Language, pickLanguage } from './language.js'
import { type EmailSummary, NO_PUSH, type PushNotifier, summarizeEmail } from './push.js'
import type { RelayNetwork } from './relays.js'
import type { Domain } from './types.js'

export const EMAIL_KIND = 1301
// NIP-44 caps a plaintext at 65535 bytes and NIP-59 encrypts twice, so Nostr
// Mail keeps MIME inline below 32 KB and moves larger messages to Blossom.
export const MAX_INLINE_MIME_BYTES = 32 * 1024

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
  return wrapEvent(
    {
      kind: EMAIL_KIND,
      tags: [
        ['email-id', email.emailId],
        ['mail-from', email.mailFrom],
        ...summaryTags(email.summary),
        ...blobTags(email.body),
      ],
      content: 'mime' in email.body ? email.body.mime : '',
    },
    writerKey,
    recipientPubkey,
  )
}

// Sends a key an email the server writes itself, in the language of its profile, small enough to go inline, with the
// null reverse-path of automatic mail (RFC 5321 4.5.5). Returns the relays that took it.
export async function sendServerEmail(
  network: RelayNetwork,
  domain: Domain,
  recipientPubkey: string,
  write: (language: Language) => Buffer,
  notify: PushNotifier = NO_PUSH,
): Promise<string[]> {
  const { relays, languages } = await network.findInbox(recipientPubkey)
  const message = write(pickLanguage(languages))
  const domainKey = hexToBytes(domain.bridgePrivateKey)
  const summary = summarizeEmail(message)
  const email = { mailFrom: '', emailId: emailIdOf(message), summary, body: { mime: message.toString('utf8') } }
  const wrap = wrapInboundEmail(email, domainKey, recipientPubkey)
  // Before publishing, as for the mail received over SMTP.
  if (relays.length) await notify({ recipientPubkey, relays, wrap, email: summary })
  return (await network.publish(relays, wrap, domainKey)).accepted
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
