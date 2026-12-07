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

async function setup({ shared = true } = {}) {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await connectDomain(repo, 'example.com')
  await repo.setShared('example.com', shared)
  return { repo, app, admin, member: signer() }
}

test('an admin shares the domain and stops sharing it', async () => {
  const { repo, app, admin } = await setup({ shared: false })

  const shared = await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: true })
  expect(shared.statusCode).toBe(200)
  expect(shared.json().domain.shared).toBe(true)
  expect(await repo.listSharedDomains()).toEqual(['example.com'])

  const closed = await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: false })
  expect(closed.json().domain.shared).toBe(false)
  expect(await repo.listSharedDomains()).toEqual([])

  await app.close()
})

test('only an admin shares a domain, with a boolean', async () => {
  const { repo, app, admin, member } = await setup({ shared: false })

  const invalid = await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: 'yes' })
  const other = await request(app, member, 'PUT', '/domains/example.com/shared', { shared: true })

  expect(invalid.statusCode).toBe(400)
  expect(invalid.json()).toEqual({ error: 'invalid_shared' })
  expect(other.statusCode).toBe(403)
  expect(other.json()).toEqual({ error: 'not_admin' })
  expect((await repo.findDomain('example.com'))?.shared).toBe(false)

  await app.close()
})

test('a key creates an address for itself on a shared domain', async () => {
  const { repo, app, member } = await setup()

  const response = await request(app, member, 'PUT', '/domains/example.com/addresses/Alice', { private: true })

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    address: {
      domain: 'example.com',
      localPart: 'alice',
      address: 'alice@example.com',
      pubkeys: [member.pubkey],
      createdBy: member.pubkey,
      private: true,
      enabled: true,
      receivedCount: 0,
      blockedCount: 0,
      sentCount: 0,
      blockedSenders: [],
      createdAt: expect.any(String),
    },
  })
  expect(await repo.findAddress('example.com', 'alice')).toMatchObject({
    pubkeys: [member.pubkey],
    createdBy: member.pubkey,
  })

  await app.close()
})

test('a key creates no address on a domain that is not shared or not connected', async () => {
  const { repo, app, member } = await setup({ shared: false })

  const closed = await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  const unknown = await request(app, member, 'PUT', '/domains/unknown.example/addresses/alice')

  expect(closed.statusCode).toBe(403)
  expect(closed.json()).toEqual({ error: 'domain_not_shared' })
  expect(unknown.statusCode).toBe(404)
  expect(unknown.json()).toEqual({ error: 'domain_not_found' })
  expect(await repo.findAddress('example.com', 'alice')).toBeNull()

  await app.close()
})

test('a blocked key creates no address, and keeps managing those it has', async () => {
  const { repo, app, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  await repo.blockKey(member.pubkey)

  const named = await request(app, member, 'PUT', '/domains/example.com/addresses/alice2')
  const random = await request(app, member, 'POST', '/domains/example.com/addresses', {})
  const changed = await request(app, member, 'PUT', '/domains/example.com/addresses/alice', { private: true })

  for (const refused of [named, random]) {
    expect(refused.statusCode).toBe(403)
    expect(refused.json()).toEqual({ error: 'key_blocked' })
  }
  expect(changed.statusCode).toBe(200)

  await app.close()
})

test('a key that is no admin names no other key', async () => {
  const { repo, app, admin, member } = await setup()
  const path = '/domains/example.com/addresses/alice'

  const others = [[admin.pubkey], [member.pubkey, admin.pubkey], []]
  for (const pubkeys of others) {
    const response = await request(app, member, 'PUT', path, { pubkeys })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: 'invalid_pubkeys' })
  }
  expect(await repo.findAddress('example.com', 'alice')).toBeNull()
  const own = await request(app, member, 'PUT', path, { pubkeys: [npubEncode(member.pubkey)] })
  expect(own.json().address.pubkeys).toEqual([member.pubkey])

  await app.close()
})

test('a private address tells a key that is no admin nothing about who gets its mail', async () => {
  const { app, admin, member } = await setup()
  const path = '/domains/example.com/addresses/secret'
  const bob = signer()
  await request(app, admin, 'PUT', path, { pubkeys: [bob.pubkey], private: true })

  const right = await request(app, member, 'PUT', path, { pubkeys: [bob.pubkey] })
  const wrong = await request(app, member, 'PUT', path, { pubkeys: [signer().pubkey] })
  const own = await request(app, member, 'PUT', path, { pubkeys: [member.pubkey] })

  expect([right.statusCode, wrong.statusCode, own.statusCode]).toEqual([400, 400, 409])
  expect(right.json()).toEqual(wrong.json())

  await app.close()
})

test('a key that does not manage an address the catch-all created does not learn that it exists', async () => {
  const { repo, app, admin, member } = await setup()
  await repo.createCatchAllAddress('example.com', 'you+news', admin.pubkey)
  const path = '/domains/example.com/addresses/you%2Bnews'

  const byMember = await request(app, member, 'PUT', path)
  const byAdmin = await request(app, admin, 'PUT', path)

  expect(byMember.json()).toEqual({ error: 'invalid_local_part' })
  expect(byAdmin.statusCode).toBe(200)

  await app.close()
})

test('the key of a catch-all manages the addresses it created', async () => {
  const { repo, app, member } = await setup({ shared: false })
  await repo.createCatchAllAddress('example.com', 'you+news', member.pubkey)
  const path = '/domains/example.com/addresses/you%2Bnews'

  const changed = await request(app, member, 'PUT', path, { private: true, enabled: false })
  const deleted = await request(app, member, 'DELETE', path)

  expect(changed.json().address).toMatchObject({ address: 'you+news@example.com', enabled: false })
  expect(deleted.statusCode).toBe(204)

  await app.close()
})

test('an address of an admin or of another key is taken', async () => {
  const { app, admin, member } = await setup()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [admin.pubkey] })
  await request(app, signer(), 'PUT', '/domains/example.com/addresses/carol')

  for (const localPart of ['bob', 'carol']) {
    const response = await request(app, member, 'PUT', `/domains/example.com/addresses/${localPart}`)
    expect(response.statusCode, localPart).toBe(409)
    expect(response.json()).toEqual({ error: 'address_taken' })
  }

  await app.close()
})

test.each(['abuse', 'postmaster', 'support', 'admin', 'no-reply', '_smtp', 'npub1typo'])(
  'a key that is no admin does not get %s',
  async (localPart) => {
    const { app, member } = await setup()

    const response = await request(app, member, 'PUT', `/domains/example.com/addresses/${localPart}`)

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: 'reserved_local_part' })

    await app.close()
  },
)

test('a key keeps managing its address once the domain is no longer shared, but creates no new one', async () => {
  const { repo, app, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  await repo.setShared('example.com', false)

  const hidden = await request(app, member, 'PUT', '/domains/example.com/addresses/alice', {
    private: true,
    enabled: false,
  })
  const created = await request(app, member, 'PUT', '/domains/example.com/addresses/alice2')

  expect(hidden.statusCode).toBe(200)
  expect(hidden.json().address).toMatchObject({ private: true, enabled: false })
  expect(created.statusCode).toBe(403)

  await app.close()
})

test('a key deletes only the addresses it created', async () => {
  const { repo, app, admin, member } = await setup()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [member.pubkey] })
  await request(app, signer(), 'PUT', '/domains/example.com/addresses/carol')
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')

  const others = await Promise.all(
    ['bob', 'carol'].map((localPart) => request(app, member, 'DELETE', `/domains/example.com/addresses/${localPart}`)),
  )
  const own = await request(app, member, 'DELETE', '/domains/example.com/addresses/alice')

  expect(others.map((response) => response.statusCode)).toEqual([404, 404])
  expect(own.statusCode).toBe(204)
  expect((await repo.listAddresses('example.com')).map((address) => address.localPart)).toEqual(['bob', 'carol'])

  await app.close()
})

test('nobody creates again an address deleted from a shared domain', async () => {
  const { app, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  await request(app, member, 'DELETE', '/domains/example.com/addresses/alice')

  const own = await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  const other = await request(app, signer(), 'PUT', '/domains/example.com/addresses/alice')

  expect([own.statusCode, other.statusCode]).toEqual([409, 409])
  expect(own.json()).toEqual({ error: 'address_deleted' })

  await app.close()
})

test('an admin manages the addresses others created, and takes over the one it points elsewhere', async () => {
  const { repo, app, admin, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')
  await request(app, member, 'PUT', '/domains/example.com/addresses/zoe')

  const listed = await request(app, admin, 'GET', '/domains/example.com/addresses')
  expect(listed.json().addresses.map((address: { createdBy: string }) => address.createdBy)).toEqual([
    member.pubkey,
    member.pubkey,
  ])

  await request(app, admin, 'PUT', '/domains/example.com/addresses/alice', { pubkeys: [member.pubkey], private: true })
  expect(await repo.findAddress('example.com', 'alice')).toMatchObject({ private: true, createdBy: member.pubkey })

  await request(app, admin, 'PUT', '/domains/example.com/addresses/alice', { pubkeys: [npubEncode(admin.pubkey)] })
  expect(await repo.findAddress('example.com', 'alice')).toMatchObject({
    pubkeys: [admin.pubkey],
    createdBy: admin.pubkey,
  })

  expect((await request(app, admin, 'DELETE', '/domains/example.com/addresses/zoe')).statusCode).toBe(204)
  expect((await request(app, member, 'GET', '/account')).json().addresses).toEqual([])

  await app.close()
})

test('an address created on a shared domain resolves in NIP-05 and goes away with the domain', async () => {
  const { repo, app, admin, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice')

  const nip05 = await app.inject({ method: 'GET', url: '/nip05/example.com?name=alice' })
  expect(nip05.json()).toEqual({ names: { alice: member.pubkey } })

  await request(app, admin, 'DELETE', '/domains/example.com')
  expect(await repo.findAddress('example.com', 'alice')).toBeNull()

  await app.close()
})

test('a key creates an address with a random name on a shared domain only', async () => {
  const { repo, app, member } = await setup()

  const created = await request(app, member, 'POST', '/domains/example.com/addresses', { private: true })
  await repo.setShared('example.com', false)
  const closed = await request(app, member, 'POST', '/domains/example.com/addresses', {})
  const unknown = await request(app, member, 'POST', '/domains/other.example/addresses', {})

  expect(created.statusCode).toBe(201)
  const { address } = created.json()
  expect(address.localPart).toMatch(/^[a-z]+_[a-z]+\d{3}$/)
  expect(address).toMatchObject({ pubkeys: [member.pubkey], createdBy: member.pubkey, private: true })
  expect(closed.statusCode).toBe(403)
  expect(unknown.json()).toEqual({ error: 'domain_not_found' })

  await app.close()
})

test('a key blocks senders on the addresses it created, and an admin does too', async () => {
  const { repo, app, admin, member } = await setup()
  await request(app, member, 'PUT', '/domains/example.com/addresses/alice', {})

  const blocked = await request(app, member, 'PUT', '/domains/example.com/addresses/alice/blocked-senders/spam.example')
  const byAdmin = await request(app, admin, 'PUT', '/domains/example.com/addresses/alice/blocked-senders/x.example')
  const byOther = await request(app, signer(), 'PUT', '/domains/example.com/addresses/alice/blocked-senders/y.example')
  const unblocked = await request(
    app,
    member,
    'DELETE',
    '/domains/example.com/addresses/alice/blocked-senders/x.example',
  )

  expect(blocked.json().address.blockedSenders).toEqual(['spam.example'])
  expect(byAdmin.json().address.blockedSenders).toEqual(['spam.example', 'x.example'])
  expect(byOther.statusCode).toBe(404)
  expect(unblocked.statusCode).toBe(204)
  expect((await repo.findAddress('example.com', 'alice'))?.blockedSenders).toEqual(['spam.example'])

  await app.close()
})
