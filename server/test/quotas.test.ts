import { expect, test, vi } from 'vitest'
import { catchAddress, catchAllTarget } from '../src/address.js'
import { buildApp } from '../src/app.js'
import { ipSubject, NO_QUOTAS, QuotaKeeper } from '../src/quotas.js'
import type { Quotas } from '../src/types.js'
import {
  API_HOST,
  type App,
  apiConfig,
  authorization,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  type Signer,
  settingsStore,
  signer,
} from './helpers.js'

async function setup(quotas: Partial<Quotas> = {}) {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, ...quotas } })
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settings)
  await connectDomain(repo, 'example.com')
  await repo.setShared('example.com', 'everyone')
  return { repo, app, admin, alice: signer() }
}

function put(app: App, user: Signer, localPart: string) {
  return request(app, user, 'PUT', `/domains/example.com/addresses/${localPart}`)
}

test('a key creates so many addresses an hour, deleted ones included, and an admin any number', async () => {
  const { repo, app, admin, alice } = await setup({ addressesPerHour: 2 })

  await put(app, alice, 'a')
  await request(app, alice, 'DELETE', '/domains/example.com/addresses/a')
  await put(app, alice, 'b')
  const over = await put(app, alice, 'c')
  const random = await request(app, alice, 'POST', '/domains/example.com/addresses', {})
  const changed = await put(app, alice, 'b')
  const byAdmin = [await put(app, admin, 'x'), await put(app, admin, 'y'), await put(app, admin, 'z')]
  for (const usage of repo.quotaUsage) usage.usedAt = new Date(Date.now() - 3601_000)
  const later = await put(app, alice, 'c')

  for (const refused of [over, random]) {
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toEqual({ error: 'address_rate_quota' })
  }
  expect(changed.statusCode).toBe(200)
  expect(byAdmin.map((response) => response.statusCode)).toEqual([201, 201, 201])
  expect(later.statusCode).toBe(201)
})

test('addresses created together stay within the quota of the key', async () => {
  const { repo, app, alice } = await setup({ addressesPerHour: 2 })

  const responses = await Promise.all(Array.from({ length: 20 }, (_, i) => put(app, alice, `name${i}`)))

  expect(responses.filter((response) => response.statusCode === 201)).toHaveLength(2)
  expect(responses.filter((response) => response.statusCode === 429)).toHaveLength(18)
  expect(await repo.listAddresses('example.com')).toHaveLength(2)
})

test('a key creates no name shorter than the minimum, but manages the one it has, and an admin gives any', async () => {
  const { repo, app, admin, alice } = await setup({ minNameLength: 6 })
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'al',
    pubkeys: [alice.pubkey],
    createdBy: alice.pubkey,
    private: false,
    enabled: true,
  })

  const short = await put(app, alice, 'alice')
  const long = await put(app, alice, 'alice2')
  const changed = await put(app, alice, 'al')
  const byAdmin = await put(app, admin, 'bob')

  expect(short.statusCode).toBe(400)
  expect(short.json()).toEqual({ error: 'local_part_too_short' })
  expect(await repo.findAddress('example.com', 'alice')).toBeNull()
  expect(long.statusCode).toBe(201)
  expect(changed.statusCode).toBe(200)
  expect(byAdmin.statusCode).toBe(201)
})

test('the catch-all of a domain creates so many addresses an hour, even for an admin', async () => {
  const { repo, admin } = await setup()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, addressesPerHour: 1 } })
  const quotas = new QuotaKeeper(repo, settings, [admin.pubkey])
  await repo.setShared('example.com', null)
  await repo.setCatchAll('example.com', admin.pubkey)
  await connectDomain(repo, 'other.example')
  await repo.setCatchAll('other.example', admin.pubkey)
  const target = async (name: string) => {
    const domain = await repo.findDomain(name)
    return domain && catchAllTarget(repo, quotas, domain, 'new')
  }
  const { pubkey } = admin

  expect(await target('example.com')).toBe(pubkey)
  expect(await catchAddress(repo, quotas, { domain: 'example.com', localPart: 'one', pubkey })).toBe(true)
  expect(await catchAddress(repo, quotas, { domain: 'example.com', localPart: 'two', pubkey })).toBe(false)

  expect(await target('example.com')).toBeNull()
  expect(await target('other.example')).toBe(pubkey)
  expect((await repo.listAddresses('example.com')).map(({ localPart }) => localPart)).toEqual(['one'])
})

test('addresses caught together stay within the quota of the domain', async () => {
  const { repo, admin } = await setup()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, addressesPerHour: 2 } })
  const quotas = new QuotaKeeper(repo, settings, [admin.pubkey])
  const { pubkey } = admin

  const caught = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      catchAddress(repo, quotas, { domain: 'example.com', localPart: `name${i}`, pubkey }),
    ),
  )

  expect(caught.filter(Boolean)).toHaveLength(2)
  expect(await repo.listAddresses('example.com')).toHaveLength(2)
})

test('a key sends to so many recipients a day, and an admin to any number', async () => {
  const { repo, admin, alice } = await setup()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, recipientsPerDay: 3 } })
  const quotas = new QuotaKeeper(repo, settings, [admin.pubkey])

  await quotas.recordRecipients(alice.pubkey, 2)

  expect(await quotas.exceededRecipients(alice.pubkey, 1)).toBeNull()
  expect(await quotas.exceededRecipients(alice.pubkey, 2)).toBe(3)
  expect(await quotas.exceededRecipients(signer().pubkey, 3)).toBeNull()
  expect(await quotas.exceededRecipients(admin.pubkey, 100)).toBeNull()
})

// Caddy, on the Docker network, names the client.
function putFrom(app: App, user: Signer, path: string, client: string, peer = '172.18.0.2') {
  return app.inject({
    method: 'PUT',
    url: path,
    remoteAddress: peer,
    headers: {
      host: API_HOST,
      authorization: authorization(user.sk, { method: 'PUT', path }),
      'x-forwarded-for': client,
    },
  })
}

test('every key but the admins creates so many addresses an hour from one IP address', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const { app, admin, alice } = await setup({ addressesPerIpPerHour: 2 })
    const [bob, carol] = [signer(), signer()]

    await putFrom(app, alice, '/domains/example.com/addresses/alice', '203.0.113.7')
    await putFrom(app, bob, '/domains/example.com/addresses/bob', '203.0.113.7')
    const over = await putFrom(app, carol, '/domains/example.com/addresses/carol', '203.0.113.7')
    const elsewhere = await putFrom(app, carol, '/domains/example.com/addresses/carol', '198.51.100.4')
    const unlimited = await putFrom(app, admin, '/domains/example.com/addresses/operator', '203.0.113.7')
    vi.setSystemTime(Date.now() + 3601_000)
    const later = await putFrom(app, carol, '/domains/example.com/addresses/carol2', '203.0.113.7')

    expect(over.statusCode).toBe(429)
    expect(over.json()).toEqual({ error: 'address_ip_quota' })
    expect([elsewhere.statusCode, unlimited.statusCode, later.statusCode]).toEqual([201, 201, 201])
  } finally {
    vi.useRealTimers()
  }
})

test('addresses created together stay within the quota of the IP address', async () => {
  const { app } = await setup({ addressesPerIpPerHour: 2 })

  const responses = await Promise.all(
    Array.from({ length: 20 }, () => request(app, signer(), 'POST', '/domains/example.com/addresses')),
  )

  expect(responses.filter((response) => response.statusCode === 201)).toHaveLength(2)
  expect(responses.filter((response) => response.statusCode === 429)).toHaveLength(18)
})

test('a client reaching the server directly cannot name another IP address', async () => {
  const { app, alice } = await setup({ addressesPerIpPerHour: 1 })

  await putFrom(app, alice, '/domains/example.com/addresses/alice', '198.51.100.1', '203.0.113.9')
  const spoofed = await putFrom(app, alice, '/domains/example.com/addresses/alice2', '198.51.100.2', '203.0.113.9')

  expect(spoofed.json()).toEqual({ error: 'address_ip_quota' })
})

test('behind two proxies, the client is the one the first of them names', async () => {
  const { app, alice } = await setup({ addressesPerIpPerHour: 1 })

  await putFrom(app, alice, '/domains/example.com/addresses/alice', '203.0.113.7, 172.21.0.4')
  const other = await putFrom(app, alice, '/domains/example.com/addresses/alice2', '198.51.100.4, 172.21.0.4')
  const spoofed = await putFrom(
    app,
    alice,
    '/domains/example.com/addresses/alice3',
    '192.0.2.1, 203.0.113.7, 172.21.0.4',
  )

  expect(other.statusCode).toBe(201)
  expect(spoofed.json()).toEqual({ error: 'address_ip_quota' })
})

test.each([
  ['203.0.113.7', '203.0.113.7'],
  ['::ffff:203.0.113.7', '203.0.113.7'],
  ['2001:db8:a:b:1:2:3:4', '2001:db8:a:b::/64'],
  ['2001:0DB8:000a:b::99', '2001:db8:a:b::/64'],
  ['2001:db8::1', '2001:db8:0:0::/64'],
  ['::1', '0:0:0:0::/64'],
  ['64:ff9b::203.0.113.7', '64:ff9b:0:0::/64'],
  ['1::2:3:4:5:203.0.113.7', '1:0:2:3::/64'],
])('%s counts as %s', (ip, subject) => {
  expect(ipSubject(ip)).toBe(subject)
})

test('an admin changes some quotas of the server, and the others keep their value', async () => {
  const { app, admin } = await setup({ addressesPerHour: 10 })

  const raised = await request(app, admin, 'PATCH', '/admin/settings', { quotas: { recipientsPerDay: 500 } })
  const lifted = await request(app, admin, 'PATCH', '/admin/settings', { quotas: { addressesPerHour: null } })

  expect(raised.json().settings.quotas).toEqual({ ...NO_QUOTAS, addressesPerHour: 10, recipientsPerDay: 500 })
  expect(lifted.json().settings.quotas).toEqual({ ...NO_QUOTAS, recipientsPerDay: 500 })
})
