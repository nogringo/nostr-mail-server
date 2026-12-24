import { BlockList, isIPv4, isIPv6 } from 'node:net'
import { createResolver } from './dns.js'

const LISTED_FOR_MS = 15 * 60_000
const CACHE_LIMIT = 10_000
// Spamhaus answers 127.255.255.x when it refuses the query, from a public resolver for instance: no listing.
const REFUSED_QUERY = /^127\.255\.255\.\d+$/
const LISTED_ANSWER = /^127\.\d+\.\d+\.\d+$/

const PRIVATE_RANGES = new BlockList()
PRIVATE_RANGES.addSubnet('10.0.0.0', 8)
PRIVATE_RANGES.addSubnet('127.0.0.0', 8)
PRIVATE_RANGES.addSubnet('169.254.0.0', 16)
PRIVATE_RANGES.addSubnet('172.16.0.0', 12)
PRIVATE_RANGES.addSubnet('192.168.0.0', 16)
PRIVATE_RANGES.addSubnet('::1', 128, 'ipv6')
PRIVATE_RANGES.addSubnet('fc00::', 7, 'ipv6')
PRIVATE_RANGES.addSubnet('fe80::', 10, 'ipv6')

export interface DnsblLogger {
  info(details: object, message: string): void
}

// Returns the zone that lists the address, or null.
export type DnsblCheck = (address: string, zones: string[]) => Promise<string | null>

export const NO_DNSBL: DnsblCheck = async () => null

export function createDnsblCheck(servers: string[], logger: DnsblLogger): DnsblCheck {
  const resolver = createResolver(servers)
  return cachedDnsblCheck((name) => resolver.resolve4(name), logger)
}

export function cachedDnsblCheck(
  resolve4: (name: string) => Promise<string[]>,
  logger: DnsblLogger,
  now = Date.now,
): DnsblCheck {
  const cache = new Map<string, { zone: string | null; until: number }>()

  // A query that fails lists nothing: a blocklist that is down lets mail through.
  async function query(name: string, zone: string): Promise<string[]> {
    try {
      return await resolve4(`${name}.${zone}`)
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException
      // Without the name, which is the address of the client in reverse.
      if (code !== 'ENOTFOUND' && code !== 'ENODATA') logger.info({ zone, code }, 'A blocklist query failed')
      return []
    }
  }

  return async (address, zones) => {
    const name = reversedName(address)
    if (!name || !zones.length) return null

    const key = `${address} ${zones.join(' ')}`
    const cached = cache.get(key)
    if (cached && cached.until > now()) return cached.zone

    let zone: string | null = null
    for (const candidate of zones) {
      const answers = await query(name, candidate)
      if (answers.some((answer) => REFUSED_QUERY.test(answer))) {
        logger.info({ zone: candidate, answers }, 'A blocklist refused the query')
      } else if (answers.some((answer) => LISTED_ANSWER.test(answer))) {
        zone = candidate
        break
      }
    }

    if (cache.size >= CACHE_LIMIT) cache.clear()
    cache.set(key, { zone, until: now() + LISTED_FOR_MS })
    return zone
  }
}

export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !PRIVATE_RANGES.check(address, 'ipv4')
  return isIPv6(address) && !PRIVATE_RANGES.check(address, 'ipv6')
}

// RFC 5782: the octets of an IPv4 address, or the nibbles of an IPv6 one, in reverse. Private addresses have
// no name, as no blocklist knows them.
export function reversedName(address: string): string | null {
  if (!isPublicAddress(address)) return null
  if (isIPv4(address)) return address.split('.').reverse().join('.')
  return expandIpv6(address).split('').reverse().join('.')
}

function expandIpv6(address: string): string {
  const [head, tail = ''] = address.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = address.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left
  return groups.map((group) => group.padStart(4, '0')).join('')
}
