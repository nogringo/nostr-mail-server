import addressparser from 'nodemailer/lib/addressparser'
import { parseEmailAddress } from './address.js'
import { normalizeDomain } from './domain.js'
import { fieldValues } from './mime.js'

// The senders one address blocks at most.
export const MAX_BLOCKED_SENDERS = 500

// A sender to block: an address, or a domain that stands for its subdomains too.
export function normalizeSender(value: string): string | null {
  if (!value.includes('@')) return normalizeDomain(value)

  const parsed = parseEmailAddress(value.trim())
  return parsed && `${parsed.localPart}@${parsed.domain}`
}

// What a message is from, as a blocked sender would name it: the addresses of its From field and of its
// envelope, and their domains with the domains above them.
export function senderNames(message: Buffer, mailFrom: string): string[] {
  const fromField = fieldValues(message, 'from').flatMap((value) => addressparser(value, { flatten: true }))
  const names = new Set<string>()
  for (const address of [...fromField.map((entry) => entry.address), mailFrom]) {
    const parsed = address ? parseEmailAddress(address) : null
    if (!parsed) continue

    names.add(`${parsed.localPart}@${parsed.domain}`)
    const labels = parsed.domain.split('.')
    for (let start = 0; start < labels.length - 1; start++) names.add(labels.slice(start).join('.'))
  }
  return [...names]
}

export function blocksSender(blockedSenders: string[], names: string[]): boolean {
  return names.some((name) => blockedSenders.includes(name))
}
