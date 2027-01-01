import { randomInt } from 'node:crypto'
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { normalizeDomain } from './domain.js'
import { decodeKeyLocalPart } from './nostr.js'
import type { QuotaKeeper } from './quotas.js'
import type { Address, Domain, DomainRepository } from './types.js'

// NIP-05 names allow a-z0-9-_. and an unquoted email local part is
// dot-separated atoms of at most 64 characters.
const LOCAL_PART = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/
const DOT_ATOM = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i

// Where clients find the key to wrap the mail they send from a domain to.
export const SMTP_LOCAL_PART = '_smtp'
// RFC 2142: where complaints about a domain go.
export const ABUSE_LOCAL_PART = 'abuse'
// RFC 5321 4.5.1: every domain a server delivers mail for takes mail to its postmaster.
export const POSTMASTER_LOCAL_PART = 'postmaster'

// The RFC 2142 mailboxes and the names that speak for a domain: only the admins give them.
const ADMIN_LOCAL_PARTS = new Set([
  'info',
  'marketing',
  'sales',
  'support',
  ABUSE_LOCAL_PART,
  'noc',
  'security',
  POSTMASTER_LOCAL_PART,
  'hostmaster',
  'usenet',
  'news',
  'webmaster',
  'www',
  'uucp',
  'ftp',
  'admin',
  'administrator',
  'root',
  'mailer-daemon',
  'noreply',
  'no-reply',
])

export function normalizeLocalPart(value: string): string | null {
  const localPart = value.trim().toLowerCase()
  return localPart.length <= 64 && LOCAL_PART.test(localPart) ? localPart : null
}

// Any unquoted local part, like alice+shop, which a catch-all creates, or an admin by writing from it.
export function normalizeDotAtom(value: string): string | null {
  const localPart = value.trim().toLowerCase()
  return localPart.length <= 64 && DOT_ATOM.test(localPart) ? localPart : null
}

// A local part that writes a pubkey only ever stands for that key.
export function isReservedLocalPart(localPart: string): boolean {
  return localPart === SMTP_LOCAL_PART || localPart.startsWith('npub1') || decodeKeyLocalPart(localPart) !== null
}

export function isAdminLocalPart(localPart: string): boolean {
  return ADMIN_LOCAL_PARTS.has(localPart)
}

// alice+shop is an address of its own, not alice with a tag.
export function parseEmailAddress(value: string): { localPart: string; domain: string } | null {
  const at = value.lastIndexOf('@')
  if (at <= 0) return null

  const localPart = normalizeDotAtom(value.slice(0, at))
  const domain = normalizeDomain(value.slice(at + 1))
  return localPart && domain ? { localPart, domain } : null
}

// An npub address is not stored: it keeps no counts and blocks no sender.
type Mailbox = Pick<Address, 'pubkeys' | 'enabled' | 'blockedSenders'> & { stored: boolean }

// Whether the key creates addresses on the domain for itself, and has an npub address there.
export async function isSharedWith(repo: DomainRepository, { shared }: Domain, pubkey: string): Promise<boolean> {
  return shared === 'everyone' || (shared === 'allowlist' && (await repo.isListedKey(pubkey)))
}

// The pubkey of an npub address, which may write it in hex or base36 too: one the domain is shared with, or one that
// NIP-05 already shows there. Taking the admins or the keys of private addresses too would let anyone find them by trying npubs.
export async function findNpubPubkey(
  repo: DomainRepository,
  domain: Domain,
  localPart: string,
): Promise<string | null> {
  const pubkey = decodeKeyLocalPart(localPart)
  if (!pubkey) return null
  const receives = (await isSharedWith(repo, domain, pubkey)) || (await repo.hasPublicAddress(domain.domain, pubkey))
  return receives ? pubkey : null
}

// The pubkeys behind an address of a connected domain: a local part that writes a
// pubkey is that key, anything else has to be declared.
export async function findMailbox(repo: DomainRepository, domain: Domain, localPart: string): Promise<Mailbox | null> {
  const npubPubkey = await findNpubPubkey(repo, domain, localPart)
  if (npubPubkey) return { pubkeys: [npubPubkey], enabled: true, blockedSenders: [], stored: false }

  const address = await repo.findAddress(domain.domain, localPart)
  return address && { ...address, stored: true }
}

// SimpleLogin's word scheme: two words and three digits, like ribbon_forest042.
export function randomLocalPart(): string {
  const word = () => wordlist[randomInt(wordlist.length)]
  return `${word()}_${word()}${String(randomInt(1000)).padStart(3, '0')}`
}

// The key a catch-all domain takes an address it does not know for, or null when it takes none: a deleted
// address, or one past the quota of the domain. A shared domain catches nothing: its names are left for the keys
// that create them.
export async function catchAllTarget(
  repo: DomainRepository,
  quotas: QuotaKeeper,
  domain: Domain,
  localPart: string,
): Promise<string | null> {
  if (!domain.catchAllPubkey || domain.shared || isReservedLocalPart(localPart)) return null
  if (await repo.isDeletedAddress(domain.domain, localPart)) return null
  return (await quotas.refusesCaughtAddress(domain.domain)) ? null : domain.catchAllPubkey
}

// Creates a caught address, private, once a message to it is delivered: a sender that only names it in
// RCPT TO creates nothing, and so cannot use up the quota of the domain. Returns whether it created it.
export async function catchAddress(
  repo: DomainRepository,
  quotas: QuotaKeeper,
  { domain, localPart, pubkey }: { domain: string; localPart: string; pubkey: string },
): Promise<boolean> {
  return quotas.createInTurn(async () => {
    if (await quotas.refusesCaughtAddress(domain)) return false
    if (!(await repo.claimAddress(domain, localPart, pubkey))) return false

    await quotas.recordCaughtAddress(domain)
    return true
  })
}

// An address mail is relayed to: a dot-atom local part (RFC 5322 3.2.3) kept as
// written, and the domain in lowercase ASCII. Quoted local parts are not relayed.
export function normalizeRecipient(value: string): string | null {
  const at = value.lastIndexOf('@')
  const localPart = value.slice(0, at)
  const domain = normalizeDomain(value.slice(at + 1))
  if (at <= 0 || localPart.length > 64 || !DOT_ATOM.test(localPart) || !domain) return null

  return `${localPart}@${domain}`
}
