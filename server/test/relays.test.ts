import { finalizeEvent } from 'nostr-tools/pure'
import { expect, test } from 'vitest'
import { normalizeRelayUrl } from '../src/nostr.js'
import {
  blossomServersOf,
  cachedInboxLookup,
  dmRelaysOf,
  followersIn,
  type Inbox,
  inboxOf,
  latest,
  readRelaysOf,
  writeRelaysOf,
} from '../src/relays.js'
import { signer } from './helpers.js'

const alice = signer()

function list(kind: number, tags: string[][], createdAt = 1000, sk = alice.sk) {
  return finalizeEvent({ kind, tags, content: '', created_at: createdAt }, sk)
}

test('normalizeRelayUrl keeps public wss:// relays only', () => {
  expect(normalizeRelayUrl(' wss://Relay.Example.com ')).toBe('wss://relay.example.com/')
  for (const url of [
    'ws://relay.example.com',
    'https://relay.example.com',
    'wss://localhost',
    'wss://relay.localhost',
    'wss://127.0.0.1',
    'wss://[::1]',
    'wss://intranet',
    'not a url',
  ]) {
    expect(normalizeRelayUrl(url), url).toBeNull()
  }
})

test('latest returns the newest list of the kind written by the pubkey', () => {
  const old = list(10050, [['relay', 'wss://old.example']], 1000)
  const recent = list(10050, [['relay', 'wss://new.example']], 2000)
  const forged = list(10050, [['relay', 'wss://evil.example']], 3000, signer().sk)
  const other = list(10002, [['r', 'wss://outbox.example']], 4000)

  expect(latest([old, forged, recent, other], 10050, alice.pubkey)).toBe(recent)
  expect(latest([forged], 10050, alice.pubkey)).toBeUndefined()
})

test('followersIn counts each follower once, from its newest follow list', () => {
  const [bob, carol] = [signer(), signer()]
  const p = (...pubkeys: string[]) => pubkeys.map((pubkey) => ['p', pubkey])
  const lists = [
    list(3, p('x', 'x', 'y'), 2000),
    list(3, p('z'), 1000),
    list(3, p('x'), 1000, bob.sk),
    list(3, p('x', 'y', 'z'), 1000, signer().sk),
    list(10050, p('y'), 3000, bob.sk),
  ]

  const counts = followersIn(lists, ['x', 'y', 'z'], [alice.pubkey, bob.pubkey, carol.pubkey])

  expect([...(counts ?? [])]).toEqual([
    ['x', 2],
    ['y', 1],
    ['z', 0],
  ])
  expect(followersIn(lists, ['x'], [carol.pubkey])).toBeNull()
})

test('dmRelaysOf normalizes, filters, dedupes and caps the relays', () => {
  const dmList = list(10050, [
    ['relay', 'wss://Inbox.example.com/'],
    ['relay', 'wss://inbox.example.com'],
    ['relay', 'ws://plain.example.com'],
    ['relay', 'wss://127.0.0.1'],
    ['relay'],
    ...Array.from({ length: 10 }, (_, index) => ['relay', `wss://relay${index}.example.com`]),
  ])

  const relays = dmRelaysOf(dmList)

  expect(relays[0]).toBe('wss://inbox.example.com/')
  expect(relays).toHaveLength(8)
  expect(relays.some((relay) => relay.includes('plain') || relay.includes('127.0.0.1'))).toBe(false)
})

test('writeRelaysOf skips the read-only relays', () => {
  const relayList = list(10002, [
    ['r', 'wss://both.example.com'],
    ['r', 'wss://write.example.com', 'write'],
    ['r', 'wss://read.example.com', 'read'],
  ])

  expect(writeRelaysOf(relayList)).toEqual(['wss://both.example.com/', 'wss://write.example.com/'])
})

test('readRelaysOf skips the write-only relays', () => {
  const relayList = list(10002, [
    ['r', 'wss://both.example.com'],
    ['r', 'wss://write.example.com', 'write'],
    ['r', 'wss://read.example.com', 'read'],
  ])

  expect(readRelaysOf(relayList)).toEqual(['wss://both.example.com/', 'wss://read.example.com/'])
})

test('inboxOf prefers the DM relays and falls back on the NIP-65 read relays', () => {
  const relayList = list(10002, [['r', 'wss://read.example.com', 'read']])
  const dmList = list(10050, [['relay', 'wss://dm.example.com']])
  const unusableDmList = list(10050, [['relay', 'ws://plain.example.com']])
  const serverList = list(10063, [['server', 'https://blossom.example.com']])

  expect(inboxOf([relayList, dmList, serverList], alice.pubkey)).toEqual({
    relays: ['wss://dm.example.com/'],
    blossomServers: ['https://blossom.example.com'],
    inboxServers: ['https://blossom.example.com'],
  })
  expect(inboxOf([relayList], alice.pubkey)).toEqual({
    relays: ['wss://read.example.com/'],
    blossomServers: [],
    inboxServers: [],
  })
  expect(inboxOf([relayList, unusableDmList], alice.pubkey).relays).toEqual(['wss://read.example.com/'])
  expect(inboxOf([], alice.pubkey)).toEqual({ relays: [], blossomServers: [], inboxServers: [] })
})

test('inboxOf takes the inbox servers for the blobs sent to the key, and else its own Blossom servers', () => {
  const serverList = list(10063, [['server', 'https://blossom.example.com']])
  const inboxList = list(11708, [['server', 'https://inbox.example.com/']])
  const unusableInboxList = list(11708, [['server', 'http://plain.example.com']])

  expect(inboxOf([serverList, inboxList], alice.pubkey)).toMatchObject({
    blossomServers: ['https://blossom.example.com'],
    inboxServers: ['https://inbox.example.com'],
  })
  expect(inboxOf([inboxList], alice.pubkey)).toMatchObject({
    blossomServers: [],
    inboxServers: ['https://inbox.example.com'],
  })
  expect(inboxOf([serverList, unusableInboxList], alice.pubkey).inboxServers).toEqual(['https://blossom.example.com'])
})

test('blossomServersOf keeps public https:// servers', () => {
  const serverList = list(10063, [
    ['server', 'https://Blossom.Example.com/'],
    ['server', 'http://plain.example.com'],
    ['server', 'https://192.168.1.10'],
    ['server', 'https://cdn.example.org/blossom/'],
  ])

  expect(blossomServersOf(serverList)).toEqual(['https://blossom.example.com', 'https://cdn.example.org/blossom'])
})

test('an inbox is looked up once in five minutes, an empty one once a minute, and a failed lookup again', async () => {
  const inboxes: Record<string, Inbox> = {
    full: { relays: ['wss://inbox.example.org/'], blossomServers: [], inboxServers: [] },
    empty: { relays: [], blossomServers: [], inboxServers: [] },
  }
  const lookups: string[] = []
  let now = 0
  const findInbox = cachedInboxLookup(
    async (pubkey) => {
      lookups.push(pubkey)
      if (pubkey === 'failing') throw new Error('No relay answered')
      return inboxes[pubkey]
    },
    () => now,
  )

  await findInbox('full')
  await findInbox('empty')
  await expect(findInbox('failing')).rejects.toThrow()
  now += 2 * 60_000
  expect(await findInbox('full')).toEqual(inboxes.full)
  await findInbox('empty')
  await expect(findInbox('failing')).rejects.toThrow()
  now += 4 * 60_000
  await findInbox('full')

  expect(lookups).toEqual(['full', 'empty', 'failing', 'empty', 'failing', 'full'])
})
