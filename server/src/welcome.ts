import { randomBytes } from 'node:crypto'
import type { FastifyBaseLogger } from 'fastify'
import { npubEncode } from 'nostr-tools/nip19'
import { findMailbox, POSTMASTER_LOCAL_PART, parseEmailAddress } from './address.js'
import { sendServerEmail } from './inbound.js'
import { rfc5322Date } from './mime.js'
import type { RelayNetwork } from './relays.js'
import type { DomainRepository, MembershipRequest } from './types.js'

type NewMember = Pick<MembershipRequest, 'pubkey' | 'triedFrom'>

// Tells a key that asked to become a member that it is one. Sent once: an email that no relay takes is lost.
export async function welcomeMember(
  repo: DomainRepository,
  relays: RelayNetwork,
  member: NewMember,
  log: Pick<FastifyBaseLogger, 'info' | 'error'>,
): Promise<void> {
  try {
    const address = await findSendingAddress(repo, member)
    const domain = address && (await repo.findDomain(address.domain))
    if (!domain) return

    const email = welcomeEmail(domain.domain, `${address.localPart}@${address.domain}`)
    const accepted = await sendServerEmail(relays, domain, member.pubkey, email)
    log.info(
      { domain: domain.domain, relays: accepted.length },
      accepted.length ? 'Told a key it is a member' : 'No relay took the email to a new member',
    )
  } catch (error) {
    log.error({ error }, 'The email to a new member could not be sent')
  }
}

// The address the key tried to send from while it is still its own, else one it created, else its npub address.
async function findSendingAddress(
  repo: DomainRepository,
  { pubkey, triedFrom }: NewMember,
): Promise<{ localPart: string; domain: string } | null> {
  const tried = triedFrom ? parseEmailAddress(triedFrom) : null
  const triedDomain = tried && (await repo.findDomain(tried.domain))
  if (triedDomain && (await findMailbox(repo, triedDomain, tried.localPart))?.pubkeys.includes(pubkey)) return tried

  const created = (await repo.listKeyAddresses(pubkey)).find((address) => address.createdBy === pubkey)
  if (created) return created

  const [domain] = await repo.listSharedDomains()
  return domain ? { localPart: npubEncode(pubkey), domain } : null
}

// From postmaster@, so that an answer reaches the admins.
function welcomeEmail(domain: string, address: string): Buffer {
  const lines = [
    `From: ${domain} <${POSTMASTER_LOCAL_PART}@${domain}>`,
    `To: <${address}>`,
    'Subject: You can now send email',
    `Date: ${rfc5322Date(new Date())}`,
    `Message-ID: <${randomBytes(16).toString('hex')}@${domain}>`,
    'Auto-Submitted: auto-generated',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=us-ascii',
    '',
    'You are now a member of this server.',
    '',
    'You can send email from this address, and from the others you create here:',
    address,
    '',
    'If an email was refused before, send it again.',
    '',
  ]
  return Buffer.from(lines.join('\r\n'))
}
