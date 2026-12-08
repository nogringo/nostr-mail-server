import { npubEncode } from 'nostr-tools/nip19'
import { expect, test } from 'vitest'
import {
  isAdminLocalPart,
  isReservedLocalPart,
  normalizeDotAtom,
  normalizeLocalPart,
  parseEmailAddress,
} from '../src/address.js'

const PUBKEY = 'a'.repeat(64)
const NPUB = npubEncode(PUBKEY)
const BASE36 = BigInt(`0x${PUBKEY}`).toString(36)

test('normalizeLocalPart lowercases and keeps NIP-05 characters', () => {
  expect(normalizeLocalPart(' Alice ')).toBe('alice')
  expect(normalizeLocalPart('first.last')).toBe('first.last')
  expect(normalizeLocalPart('a-b_c')).toBe('a-b_c')
  expect(normalizeLocalPart('_')).toBe('_')
  expect(normalizeLocalPart(NPUB)).toBe(NPUB)
})

test.each(['', 'a..b', '.alice', 'alice.', 'a b', 'alice+tag', 'élodie', 'a@b', 'a'.repeat(65)])(
  'normalizeLocalPart rejects %j',
  (value) => {
    expect(normalizeLocalPart(value)).toBeNull()
  },
)

test('normalizeDotAtom lowercases any unquoted local part', () => {
  expect(normalizeDotAtom(' Alice+Shop ')).toBe('alice+shop')
  expect(normalizeDotAtom("o'brien/news#1=x")).toBe("o'brien/news#1=x")
})

test.each(['', 'a..b', '.alice', 'a b', '"alice"', 'élodie', 'a@b', 'a'.repeat(65)])(
  'normalizeDotAtom rejects %j',
  (value) => {
    expect(normalizeDotAtom(value)).toBeNull()
  },
)

test('_smtp and the local parts that write a pubkey are reserved', () => {
  for (const name of ['_smtp', NPUB, 'npub1typo', PUBKEY, BASE36]) {
    expect(isReservedLocalPart(name), name).toBe(true)
  }
  for (const name of ['alice', '_', 'smtp', 'a'.repeat(63), 'a'.repeat(47), 'z'.repeat(50), `0${'a'.repeat(48)}`]) {
    expect(isReservedLocalPart(name), name).toBe(false)
  }
})

test('the RFC 2142 mailboxes and the names that speak for a domain are left to the admins', () => {
  for (const name of ['abuse', 'postmaster', 'hostmaster', 'webmaster', 'support', 'admin', 'root', 'noreply']) {
    expect(isAdminLocalPart(name), name).toBe(true)
  }
  for (const name of ['alice', 'abuse.team', 'supporter']) {
    expect(isAdminLocalPart(name), name).toBe(false)
  }
})

test('parseEmailAddress splits and normalizes an address', () => {
  expect(parseEmailAddress('Bob@Example.COM')).toEqual({ localPart: 'bob', domain: 'example.com' })
  expect(parseEmailAddress('bob@bücher.de')).toEqual({ localPart: 'bob', domain: 'xn--bcher-kva.de' })
})

test('parseEmailAddress keeps a plus as part of the address', () => {
  expect(parseEmailAddress('Bob+News@example.com')).toEqual({ localPart: 'bob+news', domain: 'example.com' })
})

test.each([
  '',
  'bob',
  '@example.com',
  'bob@',
  'bob@localhost',
  'a..b@example.com',
  'bob+a b@example.com',
  `${'a'.repeat(60)}+news@example.com`,
])('parseEmailAddress rejects %j', (value) => {
  expect(parseEmailAddress(value)).toBeNull()
})
