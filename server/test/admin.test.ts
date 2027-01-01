import { npubEncode } from 'nostr-tools/nip19'
import { expect, test, vi } from 'vitest'
import { buildApp } from '../src/app.js'
import {
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  sendingDomain,
  settingsStore,
  signer,
  testSettings,
} from './helpers.js'

const LIST_URL = 'https://lists.example.com/keys.txt'

function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const dns = new FakeDns()
  const network = new FakeRelayNetwork()
  const lists = new Map<string, string[]>()
  const readAllowlist = async (url: string) => {
    const pubkeys = lists.get(url)
    if (!pubkeys) throw new Error('HTTP 404')
    return pubkeys
  }
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, dns, network, settingsStore(repo), { readAllowlist })
  return { repo, app, admin, dns, network, lists }
}

test('GET /admin/domains lists every domain with its records and its address count', async () => {
  const { repo, app, admin } = setup()
  const bob = signer().pubkey
  await connectDomain(repo, 'unchecked.example')
  const domain = await sendingDomain(repo, 'example.com', bob)
  await repo.putAddress({ domain: 'example.com', localPart: 'zoe', pubkeys: [bob], createdBy: bob })

  const response = await request(app, admin, 'GET', '/admin/domains')

  expect(response.statusCode).toBe(200)
  expect(response.json().blockedKeys).toEqual([])
  expect(response.json().settings).toEqual(testSettings)
  const [example, unchecked] = response.json().domains
  expect(example).toEqual({
    domain: 'example.com',
    bridgePubkey: domain.bridgePubkey,
    checkedAt: domain.checkedAt,
    blossomServers: testSettings.blossomServers,
    nip05: 'server',
    shared: null,
    creating: 'users',
    sending: 'members',
    catchAllPubkey: null,
    createdAt: domain.createdAt,
    addressCount: 2,
    records: expect.arrayContaining([expect.objectContaining({ id: 'spf', check: { status: 'ok', found: [] } })]),
  })
  expect(unchecked).toMatchObject({ domain: 'unchecked.example', checkedAt: null, addressCount: 0 })
  expect(unchecked.records[0].check).toBeNull()

  await app.close()
})

test('GET /admin/domains checks the DNS records of the server itself', async () => {
  const { app, admin, dns } = setup()
  dns.addressRecords.set('mx.example.org', ['192.0.2.10'])
  dns.ptrRecords.set('192.0.2.10', ['vps-123.provider.example'])

  const response = await request(app, admin, 'GET', '/admin/domains')

  expect(response.statusCode).toBe(200)
  expect(response.json().serverRecords).toEqual([
    {
      id: 'host',
      type: 'A',
      name: 'mx.example.org',
      value: '192.0.2.10',
      check: { status: 'ok', found: ['192.0.2.10'] },
    },
    {
      id: 'ptr',
      type: 'PTR',
      name: '192.0.2.10',
      value: 'mx.example.org',
      check: { status: 'mismatch', found: ['vps-123.provider.example'] },
    },
    {
      id: 'spf',
      type: 'TXT',
      name: '_spf.example.org',
      value: 'v=spf1 ip4:192.0.2.10 -all',
      check: { status: 'missing', found: [] },
    },
    {
      id: 'nostr',
      type: 'A',
      name: 'nostr.mx.example.org',
      value: '192.0.2.10',
      check: { status: 'missing', found: [] },
    },
  ])

  await app.close()
})

test('the private keys are never returned to an admin', async () => {
  const { repo, app, admin } = setup()
  const stored = await connectDomain(repo, 'example.com')

  const response = await request(app, admin, 'GET', '/admin/domains')

  expect(response.body).not.toContain(stored.dkimPrivateKey)
  expect(response.body).not.toContain(stored.bridgePrivateKey)

  await app.close()
})

test('a key that is not an admin gets 403', async () => {
  const { app } = setup()

  const response = await request(app, signer(), 'GET', '/admin/domains')

  expect(response.statusCode).toBe(403)
  expect(response.json()).toEqual({ error: 'not_admin' })

  await app.close()
})

test('without ADMIN_PUBKEYS nobody is an admin', async () => {
  const repo = new MemoryDomainRepository()
  const app = buildApp(repo, apiConfig, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))

  const response = await request(app, signer(), 'GET', '/admin/domains')

  expect(response.statusCode).toBe(403)

  await app.close()
})

test('an unsigned request gets 401', async () => {
  const { app } = setup()

  const response = await app.inject({ method: 'GET', url: '/admin/domains' })

  expect(response.statusCode).toBe(401)
  expect(response.json()).toEqual({ error: 'missing_auth' })

  await app.close()
})

test('an admin blocks a key, by npub or hex, then unblocks it', async () => {
  const { repo, app, admin } = setup()
  const alice = signer()

  const created = await request(app, admin, 'PUT', `/admin/blocked-keys/${npubEncode(alice.pubkey)}`)
  const again = await request(app, admin, 'PUT', `/admin/blocked-keys/${alice.pubkey}`)
  const overview = await request(app, admin, 'GET', '/admin/domains')

  expect(created.statusCode).toBe(201)
  expect(created.json()).toEqual({ blockedKey: { pubkey: alice.pubkey, blockedAt: expect.any(String) } })
  expect(again.statusCode).toBe(200)
  expect(again.json()).toEqual(created.json())
  expect(overview.json().blockedKeys).toEqual([created.json().blockedKey])

  const removed = await request(app, admin, 'DELETE', `/admin/blocked-keys/${npubEncode(alice.pubkey)}`)
  const removedAgain = await request(app, admin, 'DELETE', `/admin/blocked-keys/${alice.pubkey}`)

  expect(removed.statusCode).toBe(204)
  expect(removedAgain.statusCode).toBe(404)
  expect(removedAgain.json()).toEqual({ error: 'blocked_key_not_found' })
  expect(await repo.isBlockedKey(alice.pubkey)).toBe(false)

  await app.close()
})

test('something that is not a key, or the key of an admin, is not blocked', async () => {
  const { repo, app, admin } = setup()

  const invalid = await request(app, admin, 'PUT', '/admin/blocked-keys/alice@example.com')
  const own = await request(app, admin, 'PUT', `/admin/blocked-keys/${admin.pubkey}`)

  expect(invalid.statusCode).toBe(400)
  expect(invalid.json()).toEqual({ error: 'invalid_pubkey' })
  expect(own.statusCode).toBe(400)
  expect(own.json()).toEqual({ error: 'admin_key' })
  expect(repo.blockedKeys.size).toBe(0)

  await app.close()
})

test('only an admin blocks and unblocks keys', async () => {
  const { repo, app } = setup()
  const alice = signer()
  const bob = signer()
  await repo.blockKey(alice.pubkey)

  const block = await request(app, alice, 'PUT', `/admin/blocked-keys/${bob.pubkey}`)
  const unblock = await request(app, alice, 'DELETE', `/admin/blocked-keys/${alice.pubkey}`)

  expect([block.statusCode, unblock.statusCode]).toEqual([403, 403])
  expect([...repo.blockedKeys.keys()]).toEqual([alice.pubkey])

  await app.close()
})

test('an admin changes some settings, the others keep their value', async () => {
  const { app, admin } = setup()

  const changed = await request(app, admin, 'PATCH', '/admin/settings', {
    maxSentMessageBytes: 10 * 1024 * 1024,
    blossomServers: ['https://Cdn.Example.com/blossom/'],
  })
  const overview = await request(app, admin, 'GET', '/admin/domains')

  expect(changed.statusCode).toBe(200)
  expect(changed.json()).toEqual({
    settings: {
      ...testSettings,
      maxSentMessageBytes: 10 * 1024 * 1024,
      blossomServers: ['https://cdn.example.com/blossom'],
    },
  })
  expect(overview.json().settings).toEqual(changed.json().settings)

  await app.close()
})

test('new indexers make every domain key publish its lists on them', async () => {
  const { repo, app, admin, network } = setup()
  const domain = await connectDomain(repo, 'example.com')

  await request(app, admin, 'PATCH', '/admin/settings', { maxSentMessageBytes: 2 * 1024 * 1024 })
  expect(network.published).toEqual([])

  await request(app, admin, 'PATCH', '/admin/settings', { indexerRelays: ['wss://new.example.org'] })
  await vi.waitFor(() => expect(network.published).toHaveLength(4))

  expect(network.published.map(({ event }) => event.pubkey)).toEqual(Array(4).fill(domain.bridgePubkey))
  expect(network.published[0].relays).toEqual(['wss://new.example.org/'])
  expect(network.published[1].event.tags).toEqual([['relay', apiConfig.relayUrl]])

  await app.close()
})

test('an invalid setting answers 400 and changes nothing', async () => {
  const { repo, app, admin } = setup()

  const response = await request(app, admin, 'PATCH', '/admin/settings', {
    maxSentMessageBytes: 2 * 1024 * 1024,
    indexerRelays: ['https://relay.example.com'],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: 'invalid_indexer_relays' })
  expect(repo.storedSettings.maxSentMessageBytes).toBe(testSettings.maxSentMessageBytes)

  await app.close()
})

test('the keys of an allowlist count as soon as an admin sets it, until it is turned off', async () => {
  const { repo, app, admin, lists } = setup()
  const alice = signer().pubkey
  lists.set(LIST_URL, [alice])

  const set = await request(app, admin, 'PATCH', '/admin/settings', { allowlistUrl: LIST_URL })
  expect(set.json().settings).toEqual({ ...testSettings, allowlistUrl: LIST_URL })
  expect(await repo.isListedKey(alice)).toBe(true)

  await request(app, admin, 'PATCH', '/admin/settings', { maxSentMessageBytes: 2 * 1024 * 1024 })
  expect(await repo.isListedKey(alice)).toBe(true)

  const off = await request(app, admin, 'PATCH', '/admin/settings', { allowlistUrl: null })
  expect(off.json().settings.allowlistUrl).toBeNull()
  expect(await repo.isListedKey(alice)).toBe(false)

  await app.close()
})

test('an allowlist that cannot be read answers 400 and changes nothing', async () => {
  const { repo, app, admin, lists } = setup()
  const alice = signer().pubkey
  lists.set(LIST_URL, [alice])
  await request(app, admin, 'PATCH', '/admin/settings', { allowlistUrl: LIST_URL })

  const response = await request(app, admin, 'PATCH', '/admin/settings', {
    allowlistUrl: 'https://lists.example.com/gone.txt',
    maxSentMessageBytes: 2 * 1024 * 1024,
  })

  expect([response.statusCode, response.json()]).toEqual([400, { error: 'unreadable_allowlist' }])
  expect(repo.storedSettings).toMatchObject({ ...testSettings, allowlistUrl: LIST_URL })
  expect(await repo.isListedKey(alice)).toBe(true)

  await app.close()
})

test('only an admin changes the settings', async () => {
  const { repo, app } = setup()

  const response = await request(app, signer(), 'PATCH', '/admin/settings', { maxSentMessageBytes: 2 * 1024 * 1024 })

  expect(response.statusCode).toBe(403)
  expect(repo.storedSettings.maxSentMessageBytes).toBe(testSettings.maxSentMessageBytes)

  await app.close()
})
