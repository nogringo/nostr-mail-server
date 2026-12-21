import { isIP } from 'node:net'
import type { SettingsStore } from './settings.js'
import { inTurn } from './turn.js'
import type { DomainRepository, PeriodQuota, QuotaName, Quotas } from './types.js'

const HOUR_MS = 3600_000
const DAY_MS = 24 * HOUR_MS

export const QUOTA_NAMES: QuotaName[] = [
  'minNameLength',
  'addressesPerHour',
  'recipientsPerDay',
  'addressesPerIpPerHour',
  'recipientsPerIpPerHour',
  'invitations',
  'daysBeforeInviting',
  'requestsPerIpPerHour',
]

export const NO_QUOTAS: Quotas = {
  minNameLength: null,
  addressesPerHour: null,
  recipientsPerDay: null,
  addressesPerIpPerHour: null,
  recipientsPerIpPerHour: null,
  invitations: null,
  daysBeforeInviting: null,
  requestsPerIpPerHour: null,
}

// Why a key creates no address for now.
export type AddressRefusal = 'address_rate_quota' | 'address_ip_quota'

// Applies the server's quotas to every key but the admins', and to the catch-all of every domain.
export class QuotaKeeper {
  // Checks, creates and records one address at a time, or several created together would each fit in what is left.
  readonly createInTurn = inTurn()
  private prunedAt = 0
  private readonly ipCreations = new IpCounter()
  private readonly ipRecipients = new IpCounter()
  private readonly ipRequests = new IpCounter()

  constructor(
    private readonly repo: DomainRepository,
    private readonly settings: SettingsStore,
    private readonly admins: string[],
  ) {}

  of(pubkey: string): Quotas {
    return this.admins.includes(pubkey) ? NO_QUOTAS : this.settings.current.quotas
  }

  // The IP address is the client's.
  async refuseAddress(pubkey: string, ip: string): Promise<AddressRefusal | null> {
    const { addressesPerHour, addressesPerIpPerHour } = this.of(pubkey)
    if (addressesPerHour !== null && (await this.used('addressesPerHour', pubkey, HOUR_MS)) >= addressesPerHour) {
      return 'address_rate_quota'
    }
    if (addressesPerIpPerHour !== null && this.ipCreations.count(ip) >= addressesPerIpPerHour) {
      return 'address_ip_quota'
    }
    return null
  }

  async recordAddress(pubkey: string, ip: string): Promise<void> {
    this.ipCreations.add(ip, 1)
    await this.record('addressesPerHour', pubkey, 1)
  }

  // Anyone who writes to the domain makes its catch-all create addresses, so its own count applies whoever gets
  // them, an admin included.
  async refusesCaughtAddress(domain: string): Promise<boolean> {
    const { addressesPerHour } = this.settings.current.quotas
    return addressesPerHour !== null && (await this.used('addressesPerHour', domain, HOUR_MS)) >= addressesPerHour
  }

  async recordCaughtAddress(domain: string): Promise<void> {
    await this.record('addressesPerHour', domain, 1)
  }

  // The daily quota a mail to this many recipients would take the sender over, or null.
  async exceededRecipients(sender: string, recipients: number): Promise<number | null> {
    const { recipientsPerDay } = this.of(sender)
    if (recipientsPerDay === null) return null

    const used = await this.used('recipientsPerDay', sender, DAY_MS)
    return used + recipients > recipientsPerDay ? recipientsPerDay : null
  }

  async recordRecipients(sender: string, recipients: number): Promise<void> {
    await this.record('recipientsPerDay', sender, recipients)
  }

  // The hourly quota a mail the sender sends from this IP address to this many recipients would go over, or null.
  exceededIpRecipients(sender: string, ip: string, recipients: number): number | null {
    const { recipientsPerIpPerHour } = this.of(sender)
    if (recipientsPerIpPerHour === null) return null
    return this.ipRecipients.count(ip) + recipients > recipientsPerIpPerHour ? recipientsPerIpPerHour : null
  }

  recordIpRecipients(ip: string, recipients: number): void {
    this.ipRecipients.add(ip, recipients)
  }

  // Whether a membership request may come from this IP address now. It is counted at once, so that several sent
  // together do not all get through.
  takeRequest(pubkey: string, ip: string): boolean {
    const { requestsPerIpPerHour } = this.of(pubkey)
    if (requestsPerIpPerHour !== null && this.ipRequests.count(ip) >= requestsPerIpPerHour) return false

    this.ipRequests.add(ip, 1)
    return true
  }

  private used(quota: PeriodQuota, subject: string, periodMs: number): Promise<number> {
    return this.repo.countQuotaUsage(quota, subject, new Date(Date.now() - periodMs))
  }

  // Counted even without a limit, so that a limit set later applies at once.
  private async record(quota: PeriodQuota, subject: string, amount: number): Promise<void> {
    await this.repo.addQuotaUsage(quota, subject, amount)
    if (Date.now() - this.prunedAt < HOUR_MS) return

    this.prunedAt = Date.now()
    await this.repo.pruneQuotaUsage(new Date(Date.now() - DAY_MS))
  }
}

// What was done from each IP subject over the last hour. Kept in memory only, so that no IP address is ever
// stored: a restart forgets it.
class IpCounter {
  private readonly uses = new Map<string, { at: number; amount: number }[]>()
  private prunedAt = 0

  count(ip: string): number {
    const since = Date.now() - HOUR_MS
    return (this.uses.get(ipSubject(ip)) ?? [])
      .filter((use) => use.at > since)
      .reduce((sum, use) => sum + use.amount, 0)
  }

  add(ip: string, amount: number): void {
    const now = Date.now()
    const subject = ipSubject(ip)
    const recent = (this.uses.get(subject) ?? []).filter((use) => use.at > now - HOUR_MS)
    this.uses.set(subject, [...recent, { at: now, amount }])
    if (now - this.prunedAt < HOUR_MS) return

    this.prunedAt = now
    for (const [stale, uses] of this.uses) {
      if (uses.every((use) => use.at <= now - HOUR_MS)) this.uses.delete(stale)
    }
  }
}

// What an IP address is counted as: the IPv4 address itself, or the /64 of an IPv6 address, the block one
// subscriber usually gets.
export function ipSubject(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  if (mapped) return mapped[1]
  if (isIP(ip) !== 6) return ip

  // An IPv4 address at the end stands for the last two groups.
  const groups = (part = '') =>
    part ? part.split(':').flatMap((group) => (group.includes('.') ? ['0', '0'] : [group])) : []
  const [head, tail] = ip.split('::')
  const start = groups(head)
  const end = groups(tail)
  const full = [...start, ...Array(8 - start.length - end.length).fill('0'), ...end]
  return `${full
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(':')}::/64`
}

// The quotas given, each a whole number or null for no limit, or null when one is unknown or invalid.
export function parseQuotas(value: unknown): Partial<Quotas> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null

  const quotas: Partial<Quotas> = {}
  for (const [name, limit] of Object.entries(value)) {
    if (!QUOTA_NAMES.includes(name as QuotaName)) return null
    if (limit !== null && !(Number.isSafeInteger(limit) && limit >= 0)) return null
    quotas[name as QuotaName] = limit
  }
  return quotas
}
