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

const PATH = '/domains/example.com/catch-all'

async function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await connectDomain(repo, 'example.com')
  return { repo, app, admin }
}

test('an admin gives the catch-all to any key, as an npub or hex, and turns it off', async () => {
  const { repo, app, admin } = await setup()
  const alice = signer().pubkey

  const on = await request(app, admin, 'PUT', PATH, { pubkey: npubEncode(alice) })
  expect(on.statusCode).toBe(200)
  expect(on.json().domain.catchAllPubkey).toBe(alice)
  expect((await repo.findDomain('example.com'))?.catchAllPubkey).toBe(alice)

  const moved = await request(app, admin, 'PUT', PATH, { pubkey: admin.pubkey })
  expect(moved.json().domain.catchAllPubkey).toBe(admin.pubkey)

  const off = await request(app, admin, 'PUT', PATH, { pubkey: null })
  expect(off.json().domain.catchAllPubkey).toBeNull()

  await app.close()
})

test('only an admin sets the catch-all, to a valid key', async () => {
  const { repo, app, admin } = await setup()
  const alice = signer()

  for (const body of [{ pubkey: 'alice' }, { pubkey: true }, {}]) {
    const invalid = await request(app, admin, 'PUT', PATH, body)
    expect(invalid.statusCode).toBe(400)
    expect(invalid.json()).toEqual({ error: 'invalid_pubkey' })
  }
  const other = await request(app, alice, 'PUT', PATH, { pubkey: alice.pubkey })

  expect(other.statusCode).toBe(403)
  expect(other.json()).toEqual({ error: 'not_admin' })
  expect((await repo.findDomain('example.com'))?.catchAllPubkey).toBeNull()

  await app.close()
})

test('a domain is shared or catch-all, not both', async () => {
  const { app, admin } = await setup()
  const { pubkey } = admin

  await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: 'everyone' })
  const catchAll = await request(app, admin, 'PUT', PATH, { pubkey })
  await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: null })
  await request(app, admin, 'PUT', PATH, { pubkey })
  const shared = await request(app, admin, 'PUT', '/domains/example.com/shared', { shared: 'everyone' })

  expect(catchAll.statusCode).toBe(409)
  expect(catchAll.json()).toEqual({ error: 'domain_shared' })
  expect(shared.statusCode).toBe(409)
  expect(shared.json()).toEqual({ error: 'domain_catch_all' })

  await app.close()
})
