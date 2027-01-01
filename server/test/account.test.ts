import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import { NO_QUOTAS } from '../src/quotas.js'
import {
  API_HOST,
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  SENDING,
  sendingDomain,
  settingsStore,
  signer,
} from './helpers.js'

async function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, addressesPerHour: 10 } })
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settings)
  await sendingDomain(repo, 'example.com')
  return { repo, app, admin, alice: signer() }
}

const names = (addresses: { address: string }[]) => addresses.map(({ address }) => address)

test('a key sees the shared domains, the addresses it created and its quotas', async () => {
  const { repo, app, alice } = await setup()
  await connectDomain(repo, 'closed.example')
  await repo.setShared('example.com', 'everyone')
  await request(app, alice, 'PUT', '/domains/example.com/addresses/zoe')
  await request(app, alice, 'PUT', '/domains/example.com/addresses/alice')
  await request(app, signer(), 'PUT', '/domains/example.com/addresses/bob')

  const response = await request(app, alice, 'GET', '/account')

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({
    admin: false,
    blocked: false,
    sends: false,
    membership: null,
    request: null,
    sharedDomains: ['example.com'],
    npubOnlyDomains: [],
    receiveOnlyDomains: [],
    addresses: [
      expect.objectContaining({ address: 'alice@example.com', pubkeys: [alice.pubkey] }),
      expect.objectContaining({ address: 'zoe@example.com' }),
    ],
    givenAddresses: [],
    quotas: { ...NO_QUOTAS, addressesPerHour: 10 },
  })

  await app.close()
})

test('a key sees the addresses an admin gave it by name only', async () => {
  const { app, admin, alice } = await setup()
  const bob = signer()
  await request(app, admin, 'PUT', '/domains/example.com/addresses/team', { pubkeys: [alice.pubkey, bob.pubkey] })

  const response = await request(app, alice, 'GET', '/account')

  expect(response.json()).toMatchObject({ addresses: [], givenAddresses: ['team@example.com'] })
  expect(response.body).not.toContain(bob.pubkey)

  await app.close()
})

test('a key sees on which of its shared domains it creates no address', async () => {
  const { repo, app, admin, alice } = await setup()
  await connectDomain(repo, 'closed.example')
  for (const domain of ['example.com', 'closed.example']) await repo.setCreating(domain, 'admins')
  await repo.setShared('example.com', 'everyone')
  const account = async (key: typeof alice) => (await request(app, key, 'GET', '/account')).json()

  expect(await account(alice)).toMatchObject({ sharedDomains: ['example.com'], npubOnlyDomains: ['example.com'] })
  expect(await account(admin)).toMatchObject({ sharedDomains: ['example.com'], npubOnlyDomains: [] })

  await app.close()
})

test('a key sees which of its domains only receive, and no other', async () => {
  const { repo, app, admin, alice } = await setup()
  for (const domain of ['private.example', 'old.example', 'caught.example']) await sendingDomain(repo, domain)
  for (const { domain } of await repo.listDomains()) await repo.setSending(domain, 'admins')
  await repo.setShared('example.com', 'everyone')
  await repo.setCatchAll('caught.example', alice.pubkey)
  for (const domain of ['old.example', 'caught.example']) await repo.claimAddress(domain, 'alice', alice.pubkey)
  const receiveOnly = async (key: typeof alice) =>
    (await request(app, key, 'GET', '/account')).json().receiveOnlyDomains

  expect(await receiveOnly(alice)).toEqual(['example.com', 'old.example'])
  expect(await receiveOnly(admin)).toEqual([])

  await app.close()
})

test('a domain only receives until its SPF and DKIM records are found', async () => {
  const { repo, app, alice } = await setup()
  await connectDomain(repo, 'new.example')
  for (const domain of ['example.com', 'new.example']) await repo.setShared(domain, 'everyone')
  const receiveOnly = async () => (await request(app, alice, 'GET', '/account')).json().receiveOnlyDomains

  expect(await receiveOnly()).toEqual(['new.example'])
  await repo.recordChecks('new.example', SENDING)
  expect(await receiveOnly()).toEqual([])

  await app.close()
})

test('an admin manages every address that delivers to it, whoever created it, without quotas', async () => {
  const { app, repo, admin } = await setup()
  const team = { pubkeys: [admin.pubkey, signer().pubkey], createdBy: signer().pubkey }
  await repo.putAddress({ domain: 'example.com', localPart: 'team', ...team })
  await request(app, admin, 'PUT', '/domains/example.com/addresses/bob', { pubkeys: [signer().pubkey] })

  const account = (await request(app, admin, 'GET', '/account')).json()

  expect(account).toMatchObject({ admin: true, givenAddresses: [], quotas: NO_QUOTAS })
  expect(names(account.addresses)).toEqual(['team@example.com'])

  await app.close()
})

test('an admin, a member and a key of the allowlist see that they send, until they are blocked', async () => {
  const { repo, app, admin, alice } = await setup()
  const bob = signer()
  await repo.addMember(alice.pubkey, admin.pubkey, null)
  repo.listedKeys.add(bob.pubkey)
  const account = async (key: typeof alice) => (await request(app, key, 'GET', '/account')).json()

  expect(await account(admin)).toMatchObject({ sends: true })
  expect(await account(alice)).toMatchObject({ sends: true, membership: { invited: [] } })
  expect(await account(bob)).toMatchObject({ sends: true, membership: null })
  await repo.blockKey(bob.pubkey)
  expect(await account(bob)).toMatchObject({ sends: false, blocked: true })

  await app.close()
})

test('an unsigned request gets 401', async () => {
  const { app } = await setup()

  const response = await app.inject({ method: 'GET', url: '/account', headers: { host: API_HOST } })

  expect(response.statusCode).toBe(401)
  expect(response.headers['www-authenticate']).toBe('Nostr')
  expect(response.json()).toEqual({ error: 'missing_auth' })

  await app.close()
})
