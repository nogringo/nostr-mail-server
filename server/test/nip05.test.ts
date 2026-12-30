import { npubEncode } from 'nostr-tools/nip19'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import {
  type App,
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  settingsStore,
} from './helpers.js'

const PUBKEY = 'a'.repeat(64)
const STRANGER = 'c'.repeat(64)

async function setup() {
  const repo = new MemoryDomainRepository()
  const app = buildApp(repo, apiConfig, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await connectDomain(repo, 'example.com')
  await repo.putAddress({ domain: 'example.com', localPart: 'alice', pubkeys: [PUBKEY], createdBy: PUBKEY })
  return { repo, app }
}

function lookup(app: App, host: string, query: string) {
  return app.inject({ method: 'GET', url: `/.well-known/nostr.json${query}`, headers: { host } })
}

test('a declared address resolves on its domain, with CORS open', async () => {
  const { app } = await setup()

  const response = await lookup(app, 'Example.com:443', '?name=Alice')

  expect(response.statusCode).toBe(200)
  expect(response.headers['access-control-allow-origin']).toBe('*')
  expect(response.json()).toEqual({ names: { alice: PUBKEY } })

  await app.close()
})

test('an address with several pubkeys resolves to none of them, and to its pubkey once it has one', async () => {
  const { repo, app } = await setup()
  const team = { domain: 'example.com', localPart: 'team', createdBy: PUBKEY }
  await repo.putAddress({ ...team, pubkeys: [PUBKEY, 'b'.repeat(64)] })

  const several = await lookup(app, 'example.com', '?name=team')
  const relayed = await app.inject({ method: 'GET', url: '/nip05/example.com?name=team' })
  await repo.putAddress({ ...team, pubkeys: ['b'.repeat(64)] })
  const one = await lookup(app, 'example.com', '?name=team')

  expect(several.json()).toEqual({ names: {} })
  expect(relayed.json()).toEqual({ names: {} })
  expect(one.json()).toEqual({ names: { team: 'b'.repeat(64) } })

  await app.close()
})

test('_smtp resolves to the own key of each domain', async () => {
  const { repo, app } = await setup()
  const other = await connectDomain(repo, 'other.example')
  const example = await repo.findDomain('example.com')

  const first = await lookup(app, 'example.com', '?name=_smtp')
  const second = await lookup(app, 'other.example', '?name=_smtp')

  expect(first.json()).toEqual({ names: { _smtp: example?.bridgePubkey } })
  expect(second.json()).toEqual({ names: { _smtp: other.bridgePubkey } })
  expect(other.bridgePubkey).not.toBe(example?.bridgePubkey)

  await app.close()
})

test('any npub resolves on a shared domain, in hex and base36 too, without a stored address', async () => {
  const { repo, app } = await setup()
  await repo.setShared('example.com', 'everyone')

  for (const name of [npubEncode(STRANGER), STRANGER, BigInt(`0x${STRANGER}`).toString(36)]) {
    const response = await lookup(app, 'example.com', `?name=${name}`)
    expect(response.json(), name).toEqual({ names: { [name]: STRANGER } })
  }

  await app.close()
})

test('on a domain that is not shared, only the npub of a public address resolves', async () => {
  const { repo, app } = await setup()
  const name = npubEncode(STRANGER)
  const shop = { domain: 'example.com', localPart: 'shop', pubkeys: [STRANGER], createdBy: PUBKEY }
  const npubs = async (npub: string) => (await lookup(app, 'example.com', `?name=${npub}`)).json().names

  expect(await npubs(npubEncode(PUBKEY))).toEqual({ [npubEncode(PUBKEY)]: PUBKEY })
  expect(await npubs(name)).toEqual({})
  for (const hidden of [{ private: true }, { enabled: false }, { pubkeys: [STRANGER, PUBKEY] }]) {
    await repo.putAddress({ ...shop, ...hidden })
    expect(await npubs(name), JSON.stringify(hidden)).toEqual({})
  }
  await repo.putAddress(shop)
  expect(await npubs(name)).toEqual({ [name]: STRANGER })

  await app.close()
})

test.each([{ private: true }, { enabled: false }])('an address with %j does not show its pubkey', async (settings) => {
  const { repo, app } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [PUBKEY],
    createdBy: PUBKEY,
    ...settings,
  })

  const response = await lookup(app, 'example.com', '?name=shop')

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ names: {} })

  await app.close()
})

test('an unknown name returns no names', async () => {
  const { app } = await setup()

  for (const name of ['bob', 'a..b', 'npub1typo', STRANGER]) {
    const response = await lookup(app, 'example.com', `?name=${name}`)
    expect(response.statusCode, name).toBe(200)
    expect(response.json(), name).toEqual({ names: {} })
  }

  await app.close()
})

test('a domain that is not connected resolves nothing', async () => {
  const { repo, app } = await setup()
  await connectDomain(repo, 'removed.example')
  await repo.deleteDomain('removed.example')

  for (const host of ['removed.example', 'unknown.example', 'localhost']) {
    for (const name of ['_smtp', npubEncode(PUBKEY), 'alice']) {
      expect((await lookup(app, host, `?name=${name}`)).json(), `${name}@${host}`).toEqual({ names: {} })
    }
  }

  await app.close()
})

test('a domain relayed by its own website resolves on its path, whatever the Host', async () => {
  const { repo, app } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [PUBKEY],
    createdBy: PUBKEY,
    private: true,
  })
  const relayed = (path: string) => app.inject({ method: 'GET', url: path, headers: { host: 'mail.example.org' } })

  const alice = await relayed('/nip05/Example.com?name=alice')
  const shop = await relayed('/nip05/example.com?name=shop')
  const unknown = await relayed('/nip05/unknown.example?name=alice')
  const unnamed = await relayed('/nip05/example.com')

  expect(alice.statusCode).toBe(200)
  expect(alice.headers['access-control-allow-origin']).toBe('*')
  expect(alice.json()).toEqual({ names: { alice: PUBKEY } })
  expect(shop.json()).toEqual({ names: {} })
  expect(unknown.json()).toEqual({ names: {} })
  expect(unnamed.statusCode).toBe(400)

  await app.close()
})

test('the name is required', async () => {
  const { app } = await setup()

  const response = await lookup(app, 'example.com', '')

  expect(response.statusCode).toBe(400)
  expect(response.headers['access-control-allow-origin']).toBe('*')
  expect(response.json()).toEqual({ error: 'name_required' })

  await app.close()
})
