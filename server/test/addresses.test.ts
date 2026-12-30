import { npubEncode } from 'nostr-tools/nip19'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import {
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  settingsStore,
  signer,
} from './helpers.js'

async function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await connectDomain(repo, 'example.com')
  return { repo, app, admin }
}

test('PUT creates an address from an npub and stores the hex pubkey', async () => {
  const { repo, app, admin } = await setup()
  const bob = signer()

  const response = await request(app, admin, 'PUT', '/domains/example.com/addresses/Bob', {
    pubkeys: [npubEncode(bob.pubkey)],
  })

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    address: {
      domain: 'example.com',
      localPart: 'bob',
      address: 'bob@example.com',
      pubkeys: [bob.pubkey],
      createdBy: admin.pubkey,
      private: false,
      enabled: true,
      receivedCount: 0,
      blockedCount: 0,
      sentCount: 0,
      blockedSenders: [],
      createdAt: expect.any(String),
    },
  })
  expect((await repo.findAddress('example.com', 'bob'))?.pubkeys).toEqual([bob.pubkey])

  await app.close()
})

test('PUT gives an address several pubkeys, each once, in the order given', async () => {
  const { repo, app, admin } = await setup()
  const bob = signer()

  const response = await request(app, admin, 'PUT', '/domains/example.com/addresses/team', {
    pubkeys: [npubEncode(bob.pubkey), admin.pubkey, bob.pubkey],
  })

  expect(response.statusCode).toBe(201)
  expect(response.json().address.pubkeys).toEqual([bob.pubkey, admin.pubkey])
  expect((await repo.findAddress('example.com', 'team'))?.pubkeys).toEqual([bob.pubkey, admin.pubkey])

  await app.close()
})

test('PUT makes an address private, then public again when private is left out', async () => {
  const { repo, app, admin } = await setup()
  const path = '/domains/example.com/addresses/shop'

  const hidden = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey], private: true })
  expect(hidden.statusCode).toBe(201)
  expect(hidden.json().address.private).toBe(true)
  expect((await repo.findAddress('example.com', 'shop'))?.private).toBe(true)

  const shown = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey] })
  expect(shown.statusCode).toBe(200)
  expect(shown.json().address.private).toBe(false)

  await app.close()
})

test.each(['yes', 1, {}])('PUT refuses private %j with invalid_private', async (value) => {
  const { repo, app, admin } = await setup()

  const response = await request(app, admin, 'PUT', '/domains/example.com/addresses/shop', {
    pubkeys: [admin.pubkey],
    private: value,
  })

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: 'invalid_private' })
  expect(await repo.findAddress('example.com', 'shop')).toBeNull()

  await app.close()
})

test('PUT disables an address, then enables it again when enabled is left out', async () => {
  const { repo, app, admin } = await setup()
  const path = '/domains/example.com/addresses/shop'

  const disabled = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey], private: true, enabled: false })
  expect(disabled.statusCode).toBe(201)
  expect(disabled.json().address).toMatchObject({ private: true, enabled: false })
  expect((await repo.findAddress('example.com', 'shop'))?.enabled).toBe(false)

  const enabled = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey], private: true })
  expect(enabled.statusCode).toBe(200)
  expect(enabled.json().address).toMatchObject({ private: true, enabled: true })

  await app.close()
})

test.each(['no', 0, {}])('PUT refuses enabled %j with invalid_enabled', async (value) => {
  const { repo, app, admin } = await setup()

  const response = await request(app, admin, 'PUT', '/domains/example.com/addresses/shop', {
    pubkeys: [admin.pubkey],
    enabled: value,
  })

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: 'invalid_enabled' })
  expect(await repo.findAddress('example.com', 'shop')).toBeNull()

  await app.close()
})

test('PUT on an existing address points it at the new pubkey with 200', async () => {
  const { app, admin } = await setup()
  const first = await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [signer().pubkey] })

  const carol = signer()
  const second = await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [carol.pubkey] })

  expect(second.statusCode).toBe(200)
  expect(second.json().address.pubkeys).toEqual([carol.pubkey])
  expect(second.json().address.createdAt).toBe(first.json().address.createdAt)

  await app.close()
})

test('GET lists the addresses of the domain', async () => {
  const { app, admin } = await setup()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/zoe', { pubkeys: [signer().pubkey] })
  await request(app, admin, 'PUT', '/domains/example.com/addresses/alice', { pubkeys: [admin.pubkey] })

  const response = await request(app, admin, 'GET', '/domains/example.com/addresses')

  expect(response.statusCode).toBe(200)
  expect(response.json().addresses.map((address: { address: string }) => address.address)).toEqual([
    'alice@example.com',
    'zoe@example.com',
  ])

  await app.close()
})

test('DELETE removes the address', async () => {
  const { app, admin } = await setup()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [signer().pubkey] })

  const deleted = await request(app, admin, 'DELETE', '/domains/example.com/addresses/bob')
  const again = await request(app, admin, 'DELETE', '/domains/example.com/addresses/bob')

  expect(deleted.statusCode).toBe(204)
  expect(again.statusCode).toBe(404)
  expect(again.json()).toEqual({ error: 'address_not_found' })

  await app.close()
})

test('a deleted address is listed and nothing creates it again until an admin allows it', async () => {
  const { app, admin } = await setup()
  const path = '/domains/example.com/addresses/bob'
  await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey] })
  await request(app, admin, 'DELETE', path)

  const listed = await request(app, admin, 'GET', '/domains/example.com/addresses')
  const refused = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey] })
  const allowed = await request(app, admin, 'DELETE', '/domains/example.com/deleted-addresses/bob')
  const again = await request(app, admin, 'DELETE', '/domains/example.com/deleted-addresses/bob')
  const created = await request(app, admin, 'PUT', path, { pubkeys: [admin.pubkey] })

  expect(listed.json()).toEqual({
    addresses: [],
    deletedAddresses: [
      { domain: 'example.com', localPart: 'bob', address: 'bob@example.com', deletedAt: expect.any(String) },
    ],
  })
  expect(refused.statusCode).toBe(409)
  expect(refused.json()).toEqual({ error: 'address_deleted' })
  expect(allowed.statusCode).toBe(204)
  expect(again.statusCode).toBe(404)
  expect(again.json()).toEqual({ error: 'deleted_address_not_found' })
  expect(created.statusCode).toBe(201)

  await app.close()
})

test('an admin allows every deleted address at once', async () => {
  const { repo, app, admin } = await setup()
  for (const localPart of ['alice', 'bob']) {
    await request(app, admin, 'PUT', `/domains/example.com/addresses/${localPart}`, { pubkeys: [admin.pubkey] })
    await request(app, admin, 'DELETE', `/domains/example.com/addresses/${localPart}`)
  }

  const response = await request(app, admin, 'DELETE', '/domains/example.com/deleted-addresses')

  expect(response.statusCode).toBe(204)
  expect(await repo.listDeletedAddresses('example.com')).toEqual([])

  await app.close()
})

test('an admin manages an address the catch-all created, whatever its local part', async () => {
  const { repo, app, admin } = await setup()
  for (const localPart of ['bob+news', 'a/b#c']) {
    await repo.createCatchAllAddress('example.com', localPart, admin.pubkey)
  }

  const shown = await request(app, admin, 'PUT', '/domains/example.com/addresses/bob%2Bnews', {
    pubkeys: [admin.pubkey],
  })
  const deleted = await request(app, admin, 'DELETE', '/domains/example.com/addresses/a%2Fb%23c')
  const allowed = await request(app, admin, 'DELETE', '/domains/example.com/deleted-addresses/a%2Fb%23c')

  expect(shown.statusCode).toBe(200)
  expect(shown.json().address).toMatchObject({ address: 'bob+news@example.com', private: false })
  expect([deleted.statusCode, allowed.statusCode]).toEqual([204, 204])

  await app.close()
})

test('only an admin lists the addresses of a domain and allows the deleted ones', async () => {
  const { repo, app, admin } = await setup()
  await repo.setShared('example.com', 'everyone')
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob')
  await request(app, admin, 'DELETE', '/domains/example.com/addresses/bob')

  const answers = [
    await request(app, signer(), 'GET', '/domains/example.com/addresses'),
    await request(app, signer(), 'DELETE', '/domains/example.com/deleted-addresses/bob'),
    await request(app, signer(), 'DELETE', '/domains/example.com/deleted-addresses'),
  ]
  const unknown = await request(app, admin, 'GET', '/domains/unknown.example/addresses')

  for (const answer of answers) {
    expect(answer.statusCode).toBe(403)
    expect(answer.json()).toEqual({ error: 'not_admin' })
  }
  expect(await repo.isDeletedAddress('example.com', 'bob')).toBe(true)
  expect(unknown.statusCode).toBe(404)
  expect(unknown.json()).toEqual({ error: 'domain_not_found' })

  await app.close()
})

test('every admin manages the addresses of every domain', async () => {
  const repo = new MemoryDomainRepository()
  const [alice, bob] = [signer(), signer()]
  const config = { ...apiConfig, adminPubkeys: [alice.pubkey, bob.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await request(app, alice, 'PUT', '/domains/example.com')
  await request(app, alice, 'PUT', '/domains/example.com/addresses/shop')

  const changed = await request(app, bob, 'PUT', '/domains/example.com/addresses/shop', { private: true })
  const deleted = await request(app, bob, 'DELETE', '/domains/example.com/addresses/shop')

  expect(changed.json().address).toMatchObject({ pubkeys: [alice.pubkey], createdBy: alice.pubkey, private: true })
  expect(deleted.statusCode).toBe(204)

  await app.close()
})

test('pubkeys left out, a new address gets the key of the admin, and an existing one keeps its own', async () => {
  const { app, admin } = await setup()
  const bob = signer()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [bob.pubkey] })

  const created = await request(app, admin, 'PUT', '/domains/example.com/addresses/me')
  const kept = await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { private: true })

  expect(created.json().address.pubkeys).toEqual([admin.pubkey])
  expect(kept.json().address).toMatchObject({ pubkeys: [bob.pubkey], private: true })

  await app.close()
})

test('an address takes at most 50 pubkeys', async () => {
  const { app, admin } = await setup()
  const pubkeys = Array.from({ length: 51 }, (_, index) => index.toString(16).padStart(64, '0'))
  const put = (count: number) =>
    request(app, admin, 'PUT', '/domains/example.com/addresses/team', { pubkeys: pubkeys.slice(0, count) })

  const over = await put(51)
  const most = await put(50)

  expect(over.statusCode).toBe(400)
  expect(over.json()).toEqual({ error: 'too_many_pubkeys' })
  expect(most.statusCode).toBe(201)

  await app.close()
})

test.each([
  { localPart: 'a..b', error: 'invalid_local_part' },
  { localPart: 'alice+tag', error: 'invalid_local_part' },
  { localPart: '_smtp', error: 'reserved_local_part' },
  { localPart: npubEncode('a'.repeat(64)), error: 'reserved_local_part' },
  { localPart: 'npub1typo', error: 'reserved_local_part' },
])('PUT refuses $localPart with $error', async ({ localPart, error }) => {
  const { app, admin } = await setup()

  const response = await request(app, admin, 'PUT', `/domains/example.com/addresses/${localPart}`, {
    pubkeys: [admin.pubkey],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error })

  await app.close()
})

test.each([
  { pubkeys: ['npub1typo'] },
  { pubkeys: ['abc'] },
  { pubkeys: [42] },
  { pubkeys: [] },
  { pubkeys: 'a'.repeat(64) },
])('PUT refuses the body %j with invalid_pubkeys', async (body) => {
  const { app, admin } = await setup()

  const response = await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', body)

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: 'invalid_pubkeys' })

  await app.close()
})

test('the addresses go away with the domain', async () => {
  const { repo, app, admin } = await setup()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [signer().pubkey] })

  await request(app, admin, 'DELETE', '/domains/example.com')

  expect(await repo.listAddresses('example.com')).toEqual([])

  await app.close()
})

test('POST creates an address with a random name, as PUT creates one', async () => {
  const { repo, app, admin } = await setup()
  const bob = signer()

  const response = await request(app, admin, 'POST', '/domains/example.com/addresses', {
    pubkeys: [npubEncode(bob.pubkey)],
    private: true,
  })

  expect(response.statusCode).toBe(201)
  const { address } = response.json()
  expect(address.localPart).toMatch(/^[a-z]+_[a-z]+\d{3}$/)
  expect(address).toMatchObject({ pubkeys: [bob.pubkey], createdBy: admin.pubkey, private: true, enabled: true })
  expect(await repo.findAddress('example.com', address.localPart)).not.toBeNull()
  expect(repo.quotaUsage.map(({ quota }) => quota)).toEqual(['addressesPerHour'])

  await app.close()
})

test('POST refuses the body and the keys PUT refuses', async () => {
  const { repo, app, admin } = await setup()
  const path = '/domains/example.com/addresses'

  const noKeys = await request(app, admin, 'POST', path, { pubkeys: [] })
  const invalid = await request(app, admin, 'POST', path, { enabled: 'no' })
  const other = await request(app, signer(), 'POST', path, {})

  expect(noKeys.json()).toEqual({ error: 'invalid_pubkeys' })
  expect(invalid.json()).toEqual({ error: 'invalid_enabled' })
  expect(other.statusCode).toBe(403)
  expect(other.json()).toEqual({ error: 'domain_not_shared' })
  expect(await repo.listAddresses('example.com')).toEqual([])

  await app.close()
})

test('an admin blocks senders on an address, and unblocks them', async () => {
  const { repo, app, admin } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [admin.pubkey],
    createdBy: admin.pubkey,
  })
  const path = '/domains/example.com/addresses/shop/blocked-senders'

  const address = await request(app, admin, 'PUT', `${path}/${encodeURIComponent('Spam@Sender.Example')}`)
  const domain = await request(app, admin, 'PUT', `${path}/Promo.Example.`)
  const again = await request(app, admin, 'PUT', `${path}/promo.example`)
  const removed = await request(app, admin, 'DELETE', `${path}/${encodeURIComponent('spam@sender.example')}`)
  const missing = await request(app, admin, 'DELETE', `${path}/${encodeURIComponent('spam@sender.example')}`)

  expect(address.statusCode).toBe(200)
  expect(address.json().address.blockedSenders).toEqual(['spam@sender.example'])
  expect(domain.json().address.blockedSenders).toEqual(['promo.example', 'spam@sender.example'])
  expect(again.json().address.blockedSenders).toEqual(['promo.example', 'spam@sender.example'])
  expect(removed.statusCode).toBe(204)
  expect(missing.statusCode).toBe(404)
  expect(missing.json()).toEqual({ error: 'blocked_sender_not_found' })
  expect((await repo.findAddress('example.com', 'shop'))?.blockedSenders).toEqual(['promo.example'])

  await app.close()
})

test.each(['localhost', 'a@b', '@example.com', 'two@at@example.com', 'a b@example.com'])(
  'a blocked sender %j is refused with invalid_sender',
  async (sender) => {
    const { repo, app, admin } = await setup()
    await repo.putAddress({
      domain: 'example.com',
      localPart: 'shop',
      pubkeys: [admin.pubkey],
      createdBy: admin.pubkey,
    })

    const response = await request(
      app,
      admin,
      'PUT',
      `/domains/example.com/addresses/shop/blocked-senders/${encodeURIComponent(sender)}`,
    )

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: 'invalid_sender' })

    await app.close()
  },
)

test('senders are blocked on an address the key manages, up to a limit', async () => {
  const { repo, app, admin } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [admin.pubkey],
    createdBy: admin.pubkey,
  })
  const address = await repo.findAddress('example.com', 'shop')
  if (address) address.blockedSenders = Array.from({ length: 500 }, (_, index) => `sender${index}.example`)

  const other = await request(app, signer(), 'PUT', '/domains/example.com/addresses/shop/blocked-senders/x.example')
  const unknown = await request(app, admin, 'PUT', '/domains/example.com/addresses/none/blocked-senders/x.example')
  const full = await request(app, admin, 'PUT', '/domains/example.com/addresses/shop/blocked-senders/x.example')
  const known = await request(app, admin, 'PUT', '/domains/example.com/addresses/shop/blocked-senders/sender7.example')

  expect(other.statusCode).toBe(404)
  expect(unknown.statusCode).toBe(404)
  expect(unknown.json()).toEqual({ error: 'address_not_found' })
  expect(full.statusCode).toBe(403)
  expect(full.json()).toEqual({ error: 'blocked_senders_limit' })
  expect(known.statusCode).toBe(200)

  await app.close()
})
