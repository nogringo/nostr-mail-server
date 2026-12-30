import type { AddressInfo } from 'node:net'
import websocket from '@fastify/websocket'
import Fastify from 'fastify'
import { finalizeEvent, type NostrEvent } from 'nostr-tools/pure'
import { expect, test } from 'vitest'
import { normalizeRelayUrl } from '../src/nostr.js'
import {
  blossomServersOf,
  cachedInboxLookup,
  dmRelaysOf,
  followersIn,
  type Inbox,
  inboxOf,
  languagesOf,
  latest,
  NostrRelayNetwork,
  readRelaysOf,
  refusedForGood,
  writeRelaysOf,
} from '../src/relays.js'
import { signer } from './helpers.js'

const alice = signer()

function list(kind: number, tags: string[][], createdAt = 1000, sk = alice.sk) {
  return finalizeEvent({ kind, tags, content: '', created_at: createdAt }, sk)
}

function profile(content: string, createdAt = 1000) {
  return finalizeEvent({ kind: 0, tags: [], content, created_at: createdAt }, alice.sk)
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

async function relay(answer: (message: string, send: (...message: unknown[]) => void) => void) {
  const app = Fastify()
  await app.register(websocket)
  app.get('/', { websocket: true }, (socket) => {
    socket.on('message', (data) => answer(String(data), (...message) => socket.send(JSON.stringify(message))))
  })
  await app.listen({ port: 0, host: '127.0.0.1' })
  return { url: `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}/`, close: () => app.close() }
}

function relayAnswering(accepted: boolean, reason: string) {
  return relay((message, send) => {
    const [type, event] = JSON.parse(message)
    if (type === 'EVENT') send('OK', event.id, accepted, reason)
  })
}

function relayHolding(event: NostrEvent, delayMs = 0) {
  return relay((message, send) => {
    const [type, subscription] = JSON.parse(message)
    if (type !== 'REQ') return
    setTimeout(() => {
      send('EVENT', subscription, event)
      send('EOSE', subscription)
    }, delayMs)
  })
}

test('publish returns the relays that took the event, and the reason of each other', async () => {
  const taking = await relayAnswering(true, '')
  const paid = await relayAnswering(false, 'restricted: pay for access')
  const stopped = await relayAnswering(true, '')
  await stopped.close()
  const network = new NostrRelayNetwork(() => [])

  const result = await network.publish([paid.url, taking.url, stopped.url], list(1059, []), alice.sk)
  network.close()
  await Promise.all([taking.close(), paid.close()])

  expect(result).toEqual({
    accepted: [taking.url],
    refused: [
      { relay: paid.url, reason: 'restricted: pay for access' },
      { relay: stopped.url, reason: expect.stringMatching(/^connection failure: /) },
    ],
  })
})

// nbd-wtf/nostr-tools#569
test('findInbox finds a list that a faster relay sends a forged copy of', async () => {
  const genuine = list(10050, [['relay', 'wss://inbox.example.com']])
  const forging = await relayHolding({ ...genuine, tags: [['relay', 'wss://evil.example.com']] })
  const honest = await relayHolding(genuine, 100)
  const network = new NostrRelayNetwork(() => [forging.url, honest.url])

  const { relays } = await network.findInbox(alice.pubkey)
  network.close()
  await Promise.all([forging.close(), honest.close()])

  expect(relays).toEqual(['wss://inbox.example.com/'])
})

test('refusedForGood wants a lasting reason from every relay', () => {
  const refusals = (...reasons: string[]) => reasons.map((reason) => ({ relay: 'wss://relay.example/', reason }))
  const [paid, blocked] = ['restricted: pay for access', 'blocked: not on the list']

  expect(refusedForGood({ accepted: [], refused: refusals(paid, blocked) })).toBe(true)
  expect(refusedForGood({ accepted: ['wss://other.example/'], refused: refusals(paid) })).toBe(false)
  expect(refusedForGood({ accepted: [], refused: [] })).toBe(false)
  for (const reason of [
    'rate-limited: slow down',
    'invalid: too old',
    'error: restricted: no',
    'publish timed out',
    '',
  ]) {
    expect(refusedForGood({ accepted: [], refused: refusals(paid, reason) }), reason).toBe(false)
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
    languages: [],
  })
  expect(inboxOf([relayList], alice.pubkey)).toEqual({
    relays: ['wss://read.example.com/'],
    blossomServers: [],
    inboxServers: [],
    languages: [],
  })
  expect(inboxOf([relayList, unusableDmList], alice.pubkey).relays).toEqual(['wss://read.example.com/'])
  expect(inboxOf([], alice.pubkey)).toEqual({ relays: [], blossomServers: [], inboxServers: [], languages: [] })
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

test('inboxOf takes the languages of the newest profile, in its order', () => {
  const old = profile(JSON.stringify({ name: 'alice', languages: ['en'] }), 1000)
  const current = profile(JSON.stringify({ name: 'alice', languages: ['fr-FR', 'en'] }), 2000)

  expect(inboxOf([current, old], alice.pubkey).languages).toEqual(['fr-FR', 'en'])
  expect(inboxOf([old], alice.pubkey).languages).toEqual(['en'])
})

test('languagesOf keeps the BCP 47 tags of a profile and nothing from a broken one', () => {
  const tags = ['es-AR', 'en-US', 'not a tag', 42, '', 'zh-Hant-TW', ...Array.from({ length: 10 }, () => 'de')]

  expect(languagesOf(profile(JSON.stringify({ languages: tags })))).toEqual([
    'es-AR',
    'en-US',
    'zh-Hant-TW',
    'de',
    'de',
    'de',
    'de',
    'de',
  ])
  for (const content of ['', '{', 'null', '42', '{"languages":"fr"}', '{"name":"alice"}']) {
    expect(languagesOf(profile(content)), content).toEqual([])
  }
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
    full: { relays: ['wss://inbox.example.org/'], blossomServers: [], inboxServers: [], languages: [] },
    empty: { relays: [], blossomServers: [], inboxServers: [], languages: [] },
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
