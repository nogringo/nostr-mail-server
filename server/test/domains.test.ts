import { npubEncode, nsecEncode } from 'nostr-tools/nip19'
import { getPublicKey, verifyEvent } from 'nostr-tools/pure'
import { bytesToHex, hexToBytes } from 'nostr-tools/utils'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import {
  API_HOST,
  apiConfig,
  authorization,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  fakeNip05,
  MemoryDomainRepository,
  type Nip05Answers,
  outboundWrap,
  request,
  settingsStore,
  signer,
  testSettings,
} from './helpers.js'

function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const dns = new FakeDns()
  const nip05: Nip05Answers = {}
  const network = new FakeRelayNetwork()
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, dns, network, settingsStore(repo), { nip05Lookup: fakeNip05(nip05) })
  return { repo, admin, dns, nip05, network, app }
}

function recordOf(body: { domain: { records: { id: string }[] } }, id: string) {
  return body.domain.records.find((record) => record.id === id)
}

test('PUT connects a domain, in service at once, and returns the records to publish', async () => {
  const { repo, app, admin } = setup()

  const response = await request(app, admin, 'PUT', '/domains/Example.com')

  expect(response.statusCode).toBe(201)
  const { domain } = response.json()
  expect(domain).toMatchObject({ domain: 'example.com', checkedAt: null, shared: null, catchAllPubkey: null })
  expect(domain.blossomServers).toEqual(testSettings.blossomServers)
  expect(domain.records.map((record: { id: string }) => record.id)).toEqual(['mx', 'nip05', 'spf', 'dkim', 'dmarc'])
  expect(domain.records.map((record: { check: unknown }) => record.check)).toEqual(Array(5).fill(null))

  const stored = await repo.findDomain('example.com')
  expect(recordOf(response.json(), 'dkim')).toMatchObject({ value: `v=DKIM1; k=rsa; p=${stored?.dkimPublicKey}` })
  expect(stored?.bridgePubkey).toBe(getPublicKey(Buffer.from(stored?.bridgePrivateKey ?? '', 'hex')))
  const nip05 = await app.inject({ method: 'GET', url: '/nip05/example.com?name=_smtp' })
  expect(nip05.json()).toEqual({ names: { _smtp: stored?.bridgePubkey } })

  await app.close()
})

test('the private keys are never returned with a domain', async () => {
  const { repo, app, admin } = setup()

  const created = await request(app, admin, 'PUT', '/domains/example.com')
  const read = await request(app, admin, 'GET', '/domains/example.com')
  const stored = await repo.findDomain('example.com')
  const dkimPrivateKey = stored?.dkimPrivateKey ?? ''

  expect(dkimPrivateKey).toMatch(/^-----BEGIN PRIVATE KEY-----/)
  expect(stored?.bridgePrivateKey).toMatch(/^[0-9a-f]{64}$/)
  for (const response of [created, read]) {
    expect(response.body).not.toContain('PRIVATE KEY')
    expect(response.body).not.toContain(dkimPrivateKey.split('\n')[1])
    expect(response.body).not.toContain(stored?.bridgePrivateKey)
  }

  await app.close()
})

test('PUT again, by any admin, returns the same domain with 200', async () => {
  const repo = new MemoryDomainRepository()
  const [alice, bob] = [signer(), signer()]
  const config = { ...apiConfig, adminPubkeys: [alice.pubkey, bob.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))

  const first = await request(app, alice, 'PUT', '/domains/example.com')
  const second = await request(app, bob, 'PUT', '/domains/example.com')

  expect(second.statusCode).toBe(200)
  expect(second.json()).toEqual(first.json())

  await app.close()
})

test('PUT rejects an invalid domain', async () => {
  const { app, admin } = setup()

  const response = await request(app, admin, 'PUT', '/domains/localhost')

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: 'invalid_domain' })

  await app.close()
})

test.each([
  ['PUT', ''],
  ['GET', ''],
  ['DELETE', ''],
  ['POST', '/check'],
  ['PUT', '/nip05'],
  ['PUT', '/shared'],
  ['PUT', '/creating'],
  ['PUT', '/sending'],
  ['PUT', '/catch-all'],
  ['GET', '/key'],
  ['PUT', '/key'],
] as const)('%s /domains/:domain%s is for the admins only, and needs a connected domain', async (method, route) => {
  const { repo, app, admin } = setup()
  const before = await connectDomain(repo, 'example.com')

  const refused = await request(app, signer(), method, `/domains/example.com${route}`)
  const refusedNew = await request(app, signer(), method, `/domains/new.example${route}`)

  for (const response of [refused, refusedNew]) {
    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: 'not_admin' })
  }
  expect([...repo.domains.values()]).toEqual([before])
  if (method !== 'PUT' || route !== '') {
    const unknown = await request(app, admin, method, `/domains/new.example${route}`)
    expect(unknown.statusCode).toBe(404)
    expect(unknown.json()).toEqual({ error: 'domain_not_found' })
  }

  await app.close()
})

test('check stores what the DNS records show, and publishes the lists of the domain key', async () => {
  const { repo, dns, network, app, admin } = setup()
  await request(app, admin, 'PUT', '/domains/example.com')
  expect(network.published).toHaveLength(0)
  dns.mxRecords.set('example.com', [{ exchange: apiConfig.mxHost, priority: 10 }])

  const response = await request(app, admin, 'POST', '/domains/example.com/check')

  expect(response.statusCode).toBe(200)
  expect(response.json().domain.checkedAt).toBeTypeOf('string')
  expect(recordOf(response.json(), 'mx')).toMatchObject({ check: { status: 'ok' } })
  expect(recordOf(response.json(), 'spf')).toMatchObject({ check: { status: 'missing', found: [] } })
  const stored = await repo.findDomain('example.com')
  expect(network.published.map(({ event }) => event.kind)).toEqual([10002, 10050, 10063, 11708])
  for (const { relays, event, authPubkey } of network.published) {
    expect(relays).toEqual(['wss://indexer.example.org/'])
    expect(event.pubkey).toBe(stored?.bridgePubkey)
    expect(verifyEvent(event)).toBe(true)
    expect(authPubkey).toBe(stored?.bridgePubkey)
  }
  expect(network.published[0].event.tags).toEqual([['r', apiConfig.relayUrl, 'read']])
  expect(network.published[1].event.tags).toEqual([['relay', apiConfig.relayUrl]])
  expect(network.published[2].event.tags).toEqual([['server', apiConfig.blossomUrl]])
  await app.close()
})

test('a check still succeeds when the lists cannot be published', async () => {
  const { network, app, admin } = setup()
  await request(app, admin, 'PUT', '/domains/example.com')
  network.down.add('wss://indexer.example.org/')

  const response = await request(app, admin, 'POST', '/domains/example.com/check')

  expect(response.statusCode).toBe(200)
  expect(response.json().domain.checkedAt).toBeTypeOf('string')
  await app.close()
})

test('NIP-05 served by the website of the domain has _smtp checked instead of the A record', async () => {
  const { repo, dns, nip05, app, admin } = setup()
  await request(app, admin, 'PUT', '/domains/example.com')
  const bridgePubkey = (await repo.findDomain('example.com'))?.bridgePubkey ?? ''
  dns.addressRecords.set('example.com', [apiConfig.publicIpv4])
  nip05['_smtp@example.com'] = { pubkey: bridgePubkey }

  const owner = await request(app, admin, 'PUT', '/domains/example.com/nip05', { nip05: 'owner' })

  expect(owner.statusCode).toBe(200)
  expect(owner.json().domain.nip05).toBe('owner')
  expect(recordOf(owner.json(), 'nip05')).toMatchObject({
    type: 'NIP-05',
    name: '_smtp@example.com',
    value: bridgePubkey,
    check: { status: 'ok', found: [bridgePubkey] },
  })

  const server = await request(app, admin, 'PUT', '/domains/example.com/nip05', { nip05: 'server' })

  expect(server.json().domain.nip05).toBe('server')
  expect(recordOf(server.json(), 'nip05')).toMatchObject({
    type: 'A',
    value: apiConfig.publicIpv4,
    check: { status: 'ok', found: [apiConfig.publicIpv4] },
  })

  await app.close()
})

test('the NIP-05 host is server or owner', async () => {
  const { repo, app, admin } = setup()
  await connectDomain(repo, 'example.com')

  const invalid = await request(app, admin, 'PUT', '/domains/example.com/nip05', { nip05: 'elsewhere' })

  expect(invalid.statusCode).toBe(400)
  expect(invalid.json()).toEqual({ error: 'invalid_nip05' })
  expect(await repo.findDomain('example.com')).toMatchObject({ nip05: 'server', checkedAt: null })

  await app.close()
})

test('an admin reads the nsec of the domain key', async () => {
  const { repo, app, admin } = setup()
  const created = await request(app, admin, 'PUT', '/domains/example.com')

  const response = await request(app, admin, 'GET', '/domains/example.com/key')

  const stored = await repo.findDomain('example.com')
  expect(created.json().domain.bridgePubkey).toBe(stored?.bridgePubkey)
  expect(response.statusCode).toBe(200)
  expect(response.headers['cache-control']).toBe('no-store')
  expect(response.json()).toEqual({ nsec: nsecEncode(hexToBytes(stored?.bridgePrivateKey ?? '')) })

  await app.close()
})

test('an admin replaces the domain key with an nsec, whose lists are published at once', async () => {
  const { repo, network, app, admin } = setup()
  const domain = await connectDomain(repo, 'example.com')
  await repo.addOutboundMessage({
    wrapId: 'queued',
    bridgePubkey: domain.bridgePubkey,
    wrap: outboundWrap(signer(), domain.bridgePubkey),
    senderPubkey: signer().pubkey,
    recipients: ['bob@remote.example'],
  })
  const replacement = signer()

  const response = await request(app, admin, 'PUT', '/domains/example.com/key', { nsec: nsecEncode(replacement.sk) })

  expect(response.statusCode).toBe(200)
  expect(response.json().domain.bridgePubkey).toBe(replacement.pubkey)
  expect(await repo.findDomain('example.com')).toMatchObject({
    bridgePubkey: replacement.pubkey,
    bridgePrivateKey: bytesToHex(replacement.sk),
  })
  expect(repo.outbound.size).toBe(0)
  expect(network.published.map(({ event }) => [event.kind, event.pubkey])).toEqual([
    [10002, replacement.pubkey],
    [10050, replacement.pubkey],
    [10063, replacement.pubkey],
    [11708, replacement.pubkey],
  ])
  const nip05 = await app.inject({
    method: 'GET',
    url: '/.well-known/nostr.json?name=_smtp',
    headers: { host: 'example.com' },
  })
  expect(nip05.json().names._smtp).toBe(replacement.pubkey)

  await app.close()
})

test('the domain key cannot become a bad nsec, the key of an admin or of another domain', async () => {
  const { repo, app, admin } = setup()
  await request(app, admin, 'PUT', '/domains/example.com')
  const other = await connectDomain(repo, 'other.example')
  const before = await repo.findDomain('example.com')
  const put = (payload?: object) => request(app, admin, 'PUT', '/domains/example.com/key', payload)

  const answers = [
    await put(),
    await put({ nsec: 'nsec1nope' }),
    await put({ nsec: npubEncode(admin.pubkey) }),
    await put({ nsec: nsecEncode(admin.sk) }),
    await put({ nsec: nsecEncode(hexToBytes(other.bridgePrivateKey)) }),
  ]

  expect(answers.map((answer) => [answer.statusCode, answer.json().error])).toEqual([
    [400, 'invalid_nsec'],
    [400, 'invalid_nsec'],
    [400, 'invalid_nsec'],
    [400, 'admin_key'],
    [409, 'key_in_use'],
  ])
  expect(await repo.findDomain('example.com')).toEqual(before)

  await app.close()
})

test('giving the current key again changes nothing', async () => {
  const { repo, network, app, admin } = setup()
  const domain = await connectDomain(repo, 'example.com')
  const wrap = outboundWrap(signer(), domain.bridgePubkey)
  await repo.addOutboundMessage({
    wrapId: wrap.id,
    bridgePubkey: domain.bridgePubkey,
    wrap,
    senderPubkey: admin.pubkey,
    recipients: ['bob@remote.example'],
  })

  const same = await request(app, admin, 'PUT', '/domains/example.com/key', {
    nsec: nsecEncode(hexToBytes(domain.bridgePrivateKey)),
  })

  expect(same.statusCode).toBe(200)
  expect(same.json().domain.bridgePubkey).toBe(domain.bridgePubkey)
  expect(repo.outbound.has(wrap.id)).toBe(true)
  expect(network.published).toEqual([])
  expect(await repo.findDomain('example.com')).toEqual(domain)

  await app.close()
})

test('DELETE removes the domain, which stays known as once served', async () => {
  const { repo, app, admin } = setup()
  await request(app, admin, 'PUT', '/domains/example.com')

  const deleted = await request(app, admin, 'DELETE', '/domains/example.com')
  const again = await request(app, admin, 'DELETE', '/domains/example.com')

  expect(deleted.statusCode).toBe(204)
  expect(again.statusCode).toBe(404)
  expect(await repo.findDomain('example.com')).toBeNull()
  expect(await repo.hasServedDomain('example.com')).toBe(true)

  await app.close()
})

test('requests without NIP-98 auth are refused', async () => {
  const { app } = setup()

  const response = await app.inject({ method: 'GET', url: '/domains/example.com', headers: { host: API_HOST } })

  expect(response.statusCode).toBe(401)
  expect(response.headers['www-authenticate']).toBe('Nostr')
  expect(response.json()).toEqual({ error: 'missing_auth' })

  await app.close()
})

const alice = signer()

test.each([
  {
    name: 'signed for another path',
    reason: 'url_mismatch',
    token: () => authorization(alice.sk, { method: 'PUT', path: '/domains/other.com' }),
  },
  {
    name: 'signed for another host',
    reason: 'url_mismatch',
    token: () => authorization(alice.sk, { method: 'PUT', path: '/domains/example.com', host: 'evil.example' }),
  },
  {
    name: 'signed for another method',
    reason: 'method_mismatch',
    token: () => authorization(alice.sk, { method: 'DELETE', path: '/domains/example.com' }),
  },
  {
    name: 'too old',
    reason: 'stale_event',
    token: () =>
      authorization(alice.sk, {
        method: 'PUT',
        path: '/domains/example.com',
        createdAt: Math.floor(Date.now() / 1000) - 660,
      }),
  },
  {
    name: 'dated in the future',
    reason: 'stale_event',
    token: () =>
      authorization(alice.sk, {
        method: 'PUT',
        path: '/domains/example.com',
        createdAt: Math.floor(Date.now() / 1000) + 120,
      }),
  },
  {
    name: 'not a kind 27235 event',
    reason: 'invalid_event',
    token: () => authorization(alice.sk, { method: 'PUT', path: '/domains/example.com', kind: 1 }),
  },
  { name: 'not a base64 event', reason: 'invalid_token', token: () => 'Nostr not-base64-json' },
])('a token $name is refused with $reason', async ({ reason, token }) => {
  const { app } = setup()

  const response = await app.inject({
    method: 'PUT',
    url: '/domains/example.com',
    headers: { host: API_HOST, authorization: token() },
  })

  expect(response.statusCode).toBe(401)
  expect(response.json()).toEqual({ error: reason })

  await app.close()
})

test.each([
  { name: 'without its hash', signed: undefined, sent: { nip05: 'server' } },
  { name: 'with the hash of another body', signed: { nip05: 'website' }, sent: { nip05: 'server' } },
  { name: 'missing while its hash is signed', signed: { nip05: 'server' }, sent: undefined },
])('a body $name is refused with payload_mismatch', async ({ signed, sent }) => {
  const { app } = setup()
  const path = '/domains/example.com/nip05'

  const response = await app.inject({
    method: 'PUT',
    url: path,
    headers: { host: API_HOST, authorization: authorization(alice.sk, { method: 'PUT', path, payload: signed }) },
    payload: sent,
  })

  expect(response.statusCode).toBe(401)
  expect(response.json()).toEqual({ error: 'payload_mismatch' })

  await app.close()
})

test('a token is taken once', async () => {
  const { app } = setup()
  const headers = { host: API_HOST, authorization: authorization(alice.sk, { method: 'GET', path: '/account' }) }

  const first = await app.inject({ method: 'GET', url: '/account', headers })
  const again = await app.inject({ method: 'GET', url: '/account', headers })
  const fresh = await request(app, alice, 'GET', '/account')

  expect(first.statusCode).toBe(200)
  expect(again.statusCode).toBe(401)
  expect(again.json()).toEqual({ error: 'replayed_event' })
  expect(fresh.statusCode).toBe(200)

  await app.close()
})

test('a repository failure returns 500 without leaking the error', async () => {
  const { repo, app } = setup()
  repo.fail = true

  const response = await request(app, signer(), 'GET', '/account')

  expect(response.statusCode).toBe(500)
  expect(response.json()).toEqual({ error: 'internal_error' })

  await app.close()
})
