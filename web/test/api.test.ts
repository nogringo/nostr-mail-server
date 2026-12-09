import { hashPayload, unpackEventFromToken } from 'nostr-tools/nip98'
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import { expect, test } from 'vitest'
import { createApi } from '../src/lib/api'
import type { Signer } from '../src/lib/signer'

const ORIGIN = 'https://app.example.org'

function localSigner(): Signer {
  const secretKey = generateSecretKey()
  return {
    pubkey: getPublicKey(secretKey),
    signEvent: async (event) => finalizeEvent(event, secretKey),
    close: async () => {},
  }
}

function recordingApi(response: () => Response) {
  const requests: { url: string; init: RequestInit }[] = []
  const api = createApi(localSigner(), ORIGIN, async (url, init) => {
    requests.push({ url, init })
    return response()
  })
  return { api, requests }
}

test('signs each request with NIP-98 for its URL and method', async () => {
  const { api, requests } = recordingApi(() => Response.json({ domain: { domain: 'example.com' } }, { status: 201 }))

  const domain = await api.checkDomain('example.com')

  expect(domain).toEqual({ domain: 'example.com' })
  const [{ url, init }] = requests
  expect(url).toBe(`${ORIGIN}/domains/example.com/check`)
  expect(init.method).toBe('POST')
  const authorization = (init.headers as Record<string, string>).authorization
  expect(authorization).toMatch(/^Nostr /)
  const event = await unpackEventFromToken(authorization)
  expect(event.kind).toBe(27235)
  expect(event.tags).toEqual([
    ['u', url],
    ['method', 'POST'],
  ])
})

test('turns an error answer into an ApiError with its code', async () => {
  const { api } = recordingApi(() => Response.json({ error: 'invalid_domain' }, { status: 400 }))

  await expect(api.connectDomain('nope')).rejects.toMatchObject({ code: 'invalid_domain', status: 400 })
})

test('accepts the empty answer of a removal', async () => {
  const { api, requests } = recordingApi(() => new Response(null, { status: 204 }))

  await api.removeDomain('example.com')

  expect(requests[0].init.method).toBe('DELETE')
})

test('creates and removes an address on a shared domain, without naming a key', async () => {
  const { api, requests } = recordingApi(() => Response.json({ address: { address: 'alice@example.com' } }))

  await api.putAddress('example.com', 'alice', { private: true, enabled: false })

  expect(requests[0].url).toBe(`${ORIGIN}/domains/example.com/addresses/alice`)
  expect(requests[0].init.body).toBe(JSON.stringify({ private: true, enabled: false }))

  const removal = recordingApi(() => new Response(null, { status: 204 }))
  await removal.api.removeAddress('example.com', 'alice')

  expect(removal.requests[0].url).toBe(`${ORIGIN}/domains/example.com/addresses/alice`)
  expect(removal.requests[0].init.method).toBe('DELETE')
})

test('asks the server for an address with a random name, on its own domain or a shared one', async () => {
  const { api, requests } = recordingApi(() => Response.json({ address: { localPart: 'ribbon_forest042' } }))

  await api.addRandomAddress('example.com', { pubkeys: ['npub1alice'], private: true })
  await api.addRandomAddress('shared.example', {})

  expect(requests.map(({ url, init }) => [init.method, url, init.body])).toEqual([
    ['POST', `${ORIGIN}/domains/example.com/addresses`, '{"pubkeys":["npub1alice"],"private":true}'],
    ['POST', `${ORIGIN}/domains/shared.example/addresses`, '{}'],
  ])
})

test('blocks and unblocks a sender on an address, its @ encoded in the path', async () => {
  const { api, requests } = recordingApi(() =>
    requests.length === 1 ? Response.json({ address: { blockedSenders: [] } }) : new Response(null, { status: 204 }),
  )

  await api.blockSender('example.com', 'shop', 'spam@sender.example')
  await api.unblockSender('example.com', 'shop', 'spam@sender.example')

  expect(requests.map(({ url, init }) => [init.method, url])).toEqual([
    ['PUT', `${ORIGIN}/domains/example.com/addresses/shop/blocked-senders/spam%40sender.example`],
    ['DELETE', `${ORIGIN}/domains/example.com/addresses/shop/blocked-senders/spam%40sender.example`],
  ])
})

test('loads one domain by its name', async () => {
  const { api, requests } = recordingApi(() => Response.json({ domain: { domain: 'example.com' } }))

  expect(await api.getDomain('example.com')).toEqual({ domain: 'example.com' })

  expect(requests[0].url).toBe(`${ORIGIN}/domains/example.com`)
  expect(requests[0].init.method).toBe('GET')
})

test('sends a body as JSON and signs its hash', async () => {
  const address = {
    localPart: 'alice',
    address: 'alice@example.com',
    pubkeys: ['ab'.repeat(32)],
    private: true,
    enabled: true,
    createdAt: '',
  }
  const { api, requests } = recordingApi(() => Response.json({ address }, { status: 201 }))

  expect(await api.putAddress('example.com', 'alice', { pubkeys: ['npub1alice'], private: true })).toEqual(address)

  const [{ url, init }] = requests
  expect(url).toBe(`${ORIGIN}/domains/example.com/addresses/alice`)
  expect(init.body).toBe('{"pubkeys":["npub1alice"],"private":true}')
  const headers = init.headers as Record<string, string>
  expect(headers['content-type']).toBe('application/json')
  const event = await unpackEventFromToken(headers.authorization)
  expect(event.tags).toContainEqual(['payload', hashPayload({ pubkeys: ['npub1alice'], private: true })])
})

test('reads the nsec of the domain key and replaces it', async () => {
  const { api, requests } = recordingApi(() =>
    requests.length === 1 ? Response.json({ nsec: 'nsec1old' }) : Response.json({ domain: { domain: 'example.com' } }),
  )

  expect(await api.domainKey('example.com')).toBe('nsec1old')
  expect(await api.replaceDomainKey('example.com', 'nsec1new')).toEqual({ domain: 'example.com' })

  expect(requests.map(({ url, init }) => [init.method, url, init.body])).toEqual([
    ['GET', `${ORIGIN}/domains/example.com/key`, undefined],
    ['PUT', `${ORIGIN}/domains/example.com/key`, '{"nsec":"nsec1new"}'],
  ])
})

test('loads the overview of the server for an admin', async () => {
  const overview = {
    domains: [],
    members: [],
    blockedKeys: [],
    settings: {
      maxReceivedMessageBytes: 52428800,
      maxSentMessageBytes: 26214400,
      blossomServers: [],
      indexerRelays: [],
    },
    abuseReports: [],
    serverRecords: [],
  }
  const { api, requests } = recordingApi(() => Response.json(overview))

  expect(await api.adminOverview()).toEqual(overview)

  expect(requests[0].url).toBe(`${ORIGIN}/admin/domains`)
  expect(requests[0].init.method).toBe('GET')
})

test('blocks a key by its npub and unblocks it by its hex', async () => {
  const blockedKey = { pubkey: 'a'.repeat(64), blockedAt: '' }
  const { api, requests } = recordingApi(() =>
    requests.length === 1 ? Response.json({ blockedKey }, { status: 201 }) : new Response(null, { status: 204 }),
  )

  expect(await api.blockKey('npub1abc')).toEqual(blockedKey)
  await api.unblockKey(blockedKey.pubkey)

  expect(requests.map(({ url, init }) => [init.method, url])).toEqual([
    ['PUT', `${ORIGIN}/admin/blocked-keys/npub1abc`],
    ['DELETE', `${ORIGIN}/admin/blocked-keys/${'a'.repeat(64)}`],
  ])
})

test('adds a member by its npub, and blocks one with everyone it brought in', async () => {
  const pubkey = 'a'.repeat(64)
  const member = { pubkey, invitedBy: 'b'.repeat(64), joinedAt: '' }
  const blockedKeys = [{ pubkey, blockedAt: '' }]
  const { api, requests } = recordingApi(() => Response.json({ member, blockedKeys }))

  expect(await api.addMember('npub1abc')).toEqual(member)
  expect(await api.blockBranch(pubkey)).toEqual(blockedKeys)

  expect(requests.map(({ url, init }) => [init.method, url])).toEqual([
    ['PUT', `${ORIGIN}/members/npub1abc`],
    ['PUT', `${ORIGIN}/admin/blocked-keys/${pubkey}/branch`],
  ])
})

test('asks to become a member, and refuses a request', async () => {
  const request = { requestedAt: '', refused: false, written: true }
  const { api, requests } = recordingApi(() =>
    requests.length === 1 ? Response.json({ request }, { status: 201 }) : new Response(null, { status: 204 }),
  )

  expect(await api.requestMembership('Hello')).toEqual(request)
  await api.refuseRequest('a'.repeat(64))

  expect(requests.map(({ url, init }) => [init.method, url, init.body])).toEqual([
    ['POST', `${ORIGIN}/members/requests`, '{"message":"Hello"}'],
    ['DELETE', `${ORIGIN}/admin/requests/${'a'.repeat(64)}`, undefined],
  ])
})

test('sends only the settings that change', async () => {
  const settings = {
    maxSentMessageBytes: 1,
    blossomServers: [],
    indexerRelays: [],
  }
  const { api, requests } = recordingApi(() => Response.json({ settings }))

  expect(await api.updateSettings({ maxSentMessageBytes: 1 })).toEqual(settings)

  expect(requests.map(({ url, init }) => [init.method, url, init.body])).toEqual([
    ['PATCH', `${ORIGIN}/admin/settings`, '{"maxSentMessageBytes":1}'],
  ])
})

test('reads the message of an abuse report as it was received', async () => {
  const message = 'Subject: Spam\r\n\r\nHello\r\n'
  const { api, requests } = recordingApi(() => new Response(message, { headers: { 'content-type': 'message/rfc822' } }))

  expect(await (await api.abuseMessage(4)).text()).toBe(message)
  expect(requests.map((request) => request.url)).toEqual([`${ORIGIN}/admin/abuse-reports/4`])
})

test('turns an error answer to a message read into an ApiError', async () => {
  const { api } = recordingApi(() => Response.json({ error: 'abuse_report_not_found' }, { status: 404 }))

  await expect(api.abuseMessage(9)).rejects.toMatchObject({ code: 'abuse_report_not_found', status: 404 })
})

test('deletes an abuse report', async () => {
  const { api, requests } = recordingApi(() => new Response(null, { status: 204 }))

  await api.deleteAbuseReport(4)

  expect(requests.map(({ url, init }) => [init.method, url])).toEqual([['DELETE', `${ORIGIN}/admin/abuse-reports/4`]])
})

test('gives the catch-all to a key and turns it off', async () => {
  const { api, requests } = recordingApi(() => Response.json({ domain: { domain: 'example.com' } }))

  await api.setCatchAll('example.com', 'npub1abc')
  await api.setCatchAll('example.com', null)

  expect(requests.map(({ url, init }) => [init.method, url, init.body])).toEqual([
    ['PUT', `${ORIGIN}/domains/example.com/catch-all`, '{"pubkey":"npub1abc"}'],
    ['PUT', `${ORIGIN}/domains/example.com/catch-all`, '{"pubkey":null}'],
  ])
})

test('lets deleted addresses be created again', async () => {
  const { api, requests } = recordingApi(() => new Response(null, { status: 204 }))

  await api.allowDeletedAddresses('example.com', 'you+news')
  await api.allowDeletedAddresses('example.com')

  expect(requests.map(({ url, init }) => [init.method, url])).toEqual([
    ['DELETE', `${ORIGIN}/domains/example.com/deleted-addresses/you%2Bnews`],
    ['DELETE', `${ORIGIN}/domains/example.com/deleted-addresses`],
  ])
})
