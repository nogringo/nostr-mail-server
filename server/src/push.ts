import libmime from 'libmime'
import addressparser from 'nodemailer/lib/addressparser'
import type { NostrEvent } from 'nostr-tools/pure'
import { decodedField, fieldValues } from './mime.js'
import type { InboundNotifications } from './types.js'

// The SMTP transaction waits for the notification.
const TIMEOUT_MS = 5000
// Longer than a notification shows, so that nmail-api cuts it with an ellipsis.
const MAX_SUBJECT_CHARS = 300
// RFC 5321 4.5.3.1.3. Also bounds what the tags add to an inline rumor.
const MAX_ADDRESS_CHARS = 254

export interface EmailSummary {
  from?: { address: string; name?: string }
  subject?: string
}

export interface PushNotice {
  recipientPubkey: string
  // The relays the wrap goes to, where the phone fetches it.
  relays: string[]
  wrap: NostrEvent
  email: EmailSummary
}

// Never throws: a notification that fails changes nothing for the mail.
export type PushNotifier = (notice: PushNotice) => Promise<void>

export const NO_PUSH: PushNotifier = async () => {}

export interface PushLogger {
  info(details: object, message: string): void
}

// nmail-api's inbound notification protocol, which pushes to the phones the recipient registered.
export function createPushNotifier({ url, token }: InboundNotifications, logger: PushLogger): PushNotifier {
  return async ({ recipientPubkey, relays, wrap, email }) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          recipientPubkey,
          relays,
          // The protocol takes a gift wrap without its content and signature.
          event: { id: wrap.id, pubkey: wrap.pubkey, created_at: wrap.created_at, kind: wrap.kind, tags: wrap.tags },
          email,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      await response.arrayBuffer()
      if (response.status !== 202) throw new Error(`HTTP ${response.status}`)
    } catch (error) {
      const { message, cause } = error as Error
      logger.info(
        { wrapId: wrap.id, reason: cause instanceof Error ? cause.message : message },
        'A push notification failed',
      )
    }
  }
}

// What the notification and the rumor's tags show: the first address of the From field, and the subject.
export function summarizeEmail(message: Buffer): EmailSummary {
  const [field = ''] = fieldValues(message, 'from')
  const [from] = addressparser(Buffer.from(field, 'latin1').toString('utf8'), { flatten: true })
  const address = from?.address && from.address.length <= MAX_ADDRESS_CHARS ? from.address : ''
  const name = from?.name && libmime.decodeWords(from.name).trim()
  const subject = decodedField(message, 'subject').trim().slice(0, MAX_SUBJECT_CHARS)
  return {
    ...(address ? { from: { address, ...(name ? { name } : {}) } } : {}),
    ...(subject ? { subject } : {}),
  }
}
