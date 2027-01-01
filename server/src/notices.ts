import { randomBytes } from 'node:crypto'
import { npubEncode } from 'nostr-tools/nip19'
import { findMailbox, POSTMASTER_LOCAL_PART, parseEmailAddress } from './address.js'
import { sendServerEmail } from './inbound.js'
import { type Language, MESSAGES } from './language.js'
import { base64Lines, encodeWords, rfc5322Date } from './mime.js'
import type { PushNotifier } from './push.js'
import type { RelayNetwork } from './relays.js'
import type { SettingsStore } from './settings.js'
import type { DomainRepository, MembershipRequest } from './types.js'

type NewMember = Pick<MembershipRequest, 'pubkey' | 'triedFrom'>

type NewRequest = Pick<MembershipRequest, 'pubkey' | 'triedFrom' | 'message'>

interface NoticeLogger {
  info(details: object, message: string): void
  error(details: object, message: string): void
}

// Tells the admins, and the keys they set to be told too, that a key asks to become a member. Sent once: an email that
// no relay takes is lost, and the request still waits on the admin page.
export async function announceRequest(
  repo: DomainRepository,
  relays: RelayNetwork,
  {
    admins,
    settings,
    mxHost,
    notify,
  }: { admins: string[]; settings: SettingsStore; mxHost: string; notify: PushNotifier },
  request: NewRequest,
  log: NoticeLogger,
): Promise<void> {
  try {
    const found = await findOwnAddress(repo, request)
    const domain = found ? await repo.findDomain(found.domain) : (await repo.listDomains())[0]
    if (!domain) return

    const address = found && `${found.localPart}@${found.domain}`
    const told = [...new Set([...admins, ...settings.current.requestWatchers])]
    const reached = await Promise.all(
      told.map(async (pubkey) => {
        try {
          const write = (language: Language) => requestEmail(language, domain.domain, request, address, mxHost)
          return (await sendServerEmail(relays, domain, pubkey, write, notify)).length > 0
        } catch (error) {
          log.error({ error }, 'The email about a membership request could not be sent')
          return false
        }
      }),
    )
    log.info(
      { domain: domain.domain, keys: told.length, reached: reached.filter(Boolean).length },
      'Sent the emails about a membership request',
    )
  } catch (error) {
    log.error({ error }, 'The emails about a membership request could not be written')
  }
}

// An answer goes to the key that asks. Its message comes last, so that nothing it writes passes for the server's words.
function requestEmail(
  language: Language,
  domain: string,
  { pubkey, message }: NewRequest,
  address: string | null,
  mxHost: string,
): Buffer {
  const npub = npubEncode(pubkey)
  // In deploy/, the site answers on the MX host.
  const adminPage = `https://${mxHost}/admin#requests`
  const t = MESSAGES[language].membershipRequest
  return noticeEmail(domain, {
    language,
    to: `${POSTMASTER_LOCAL_PART}@${domain}`,
    replyTo: address ?? undefined,
    subject: t.subject(address ?? npub),
    text: [
      t.asks,
      npub,
      '',
      t.decide,
      adminPage,
      '',
      ...(address ? [t.reply(address), ''] : []),
      ...(message === null ? [t.noMessage] : [t.message, '', ...message.split(/\r?\n/)]),
    ],
  })
}

// Tells a key that asked to become a member that it is one. Sent once: an email that no relay takes is lost.
export async function welcomeMember(
  repo: DomainRepository,
  relays: RelayNetwork,
  notify: PushNotifier,
  member: NewMember,
  log: NoticeLogger,
): Promise<void> {
  try {
    const address = await findOwnAddress(repo, member, await repo.listReceiveOnlyDomains(member.pubkey))
    const domain = address && (await repo.findDomain(address.domain))
    if (!domain) return

    const to = `${address.localPart}@${address.domain}`
    const write = (language: Language) => {
      const t = MESSAGES[language].welcome
      return noticeEmail(domain.domain, {
        language,
        to,
        subject: t.subject,
        text: [t.member, '', t.sendFrom, to, '', t.sendAgain],
      })
    }
    const accepted = await sendServerEmail(relays, domain, member.pubkey, write, notify)
    log.info(
      { domain: domain.domain, relays: accepted.length },
      accepted.length ? 'Told a key it is a member' : 'No relay took the email to a new member',
    )
  } catch (error) {
    log.error({ error }, 'The email to a new member could not be sent')
  }
}

// The address the key tried to send from while it is still its own, else one it created, else its npub address, leaving
// out some domains.
async function findOwnAddress(
  repo: DomainRepository,
  { pubkey, triedFrom }: NewMember,
  except: string[] = [],
): Promise<{ localPart: string; domain: string } | null> {
  const tried = triedFrom ? parseEmailAddress(triedFrom) : null
  if (tried && !except.includes(tried.domain)) {
    const domain = await repo.findDomain(tried.domain)
    if (domain && (await findMailbox(repo, domain, tried.localPart))?.pubkeys.includes(pubkey)) return tried
  }

  const addresses = await repo.listKeyAddresses(pubkey)
  const created = addresses.find((address) => address.createdBy === pubkey && !except.includes(address.domain))
  if (created) return created

  const domain = (await repo.listSharedDomains(pubkey)).find((shared) => !except.includes(shared))
  return domain ? { localPart: npubEncode(pubkey), domain } : null
}

interface Notice {
  language: Language
  to: string
  replyTo?: string
  subject: string
  text: string[]
}

// From postmaster@, so that an answer reaches the admins unless it goes to `replyTo`. In base64, since what a key wrote
// can hold any character and lines of any length.
function noticeEmail(domain: string, { language, to, replyTo, subject, text }: Notice): Buffer {
  const lines = [
    `From: ${domain} <${POSTMASTER_LOCAL_PART}@${domain}>`,
    `To: <${to}>`,
    ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
    `Subject: ${encodeWords(subject)}`,
    `Date: ${rfc5322Date(new Date())}`,
    `Message-ID: <${randomBytes(16).toString('hex')}@${domain}>`,
    'Auto-Submitted: auto-generated',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    `Content-Language: ${language}`,
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(Buffer.from([...text, ''].join('\r\n'))),
    '',
  ]
  return Buffer.from(lines.join('\r\n'))
}
