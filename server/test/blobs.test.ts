import { createHash, randomBytes } from 'node:crypto'
import { npubEncode } from 'nostr-tools/nip19'
import { finalizeEvent } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import { expect, test, vi } from 'vitest'
import { buildApp } from '../src/app.js'
import { encryptBlob } from '../src/blossom.js'
import type { DeliveryResult, MailTransport } from '../src/delivery.js'
import { registerBlossomRoutes } from '../src/handlers/blossom.js'
import { Outbox } from '../src/outbox.js'
import type { Domain } from '../src/types.js'
import {
  apiConfig,
  domainConfig,
  FakeBlobStore,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  outboundWrap,
  type Signer,
  sendingDomain,
  settingsStore,
  signer,
} from './helpers.js'

class FakeTransport implements MailTransport {
  readonly sent: string[] = []

  async deliver(_domain: string, _mailFrom: string, recipients: string[], message: Buffer) {
    this.sent.push(message.toString())
    return new Map<string, DeliveryResult>(
      recipients.map((recipient) => [recipient, { status: 'delivered', response: '250 OK' }]),
    )
  }
}

async function setup(maxBlobStorageBytes = 16 * 1024 * 1024) {
  const repo = new MemoryDomainRepository()
  const network = new FakeRelayNetwork()
  const settings = settingsStore(repo, { maxMessageBytes: 64 * 1024, maxBlobStorageBytes })
  const transport = new FakeTransport()
  const logger = { info: () => {}, error: () => {} }
  const outbox = new Outbox(repo, network, new FakeBlobStore(), transport, settings, domainConfig.mxHost, logger)
  const app = buildApp(repo, apiConfig, new FakeDns(), network, settings)
  registerBlossomRoutes(app, repo, { config: apiConfig, settings, outbox })
  await app.ready()
  return { repo, app, outbox, transport }
}

function sha256Of(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

function auth(tags: string[][], key: Signer = signer(), kind = 24242): string {
  const now = Math.floor(Date.now() / 1000)
  const event = finalizeEvent({ kind, created_at: now, content: 'Blossom', tags }, key.sk)
  return `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`
}

function expiration(): string[] {
  return ['expiration', String(Math.floor(Date.now() / 1000) + 300)]
}

function verbTags(verb: string, sha256?: string, extra: string[][] = []): string[][] {
  return [['t', verb], ...(sha256 ? [['x', sha256]] : []), expiration(), ...extra]
}

function freshTags(data: Buffer, extra: string[][] = []): string[][] {
  return verbTags('upload', sha256Of(data), extra)
}

function uploadAuth(tags: string[][], kind = 24242): string {
  return auth(tags, signer(), kind)
}

type App = Awaited<ReturnType<typeof setup>>['app']

function upload(app: App, data: Buffer, authorization?: string) {
  return app.inject({
    method: 'PUT',
    url: '/upload',
    headers: { 'content-type': 'application/octet-stream', ...(authorization ? { authorization } : {}) },
    payload: data,
  })
}

function read(app: App, url: string, key?: Signer, method: 'GET' | 'HEAD' = 'GET') {
  const sha256 = url.slice(1, 65)
  return app.inject({ method, url, headers: key ? { authorization: auth(verbTags('get', sha256), key) } : {} })
}

function domainKey(domain: Domain): Signer {
  return { sk: hexToBytes(domain.bridgePrivateKey ?? ''), pubkey: domain.bridgePubkey }
}

test('a signed upload is stored, pinned for its signer, and served to that signer alone', async () => {
  const { repo, app } = await setup()
  const uploader = signer()
  const data = randomBytes(2048)
  const sha256 = sha256Of(data)

  const stored = await upload(app, data, auth(freshTags(data), uploader))

  expect(stored.statusCode).toBe(200)
  expect(stored.json()).toEqual({
    url: `${apiConfig.blossomUrl}/${sha256}`,
    sha256,
    size: 2048,
    type: 'application/octet-stream',
    uploaded: expect.any(Number),
  })
  expect(stored.headers['access-control-allow-origin']).toBe('*')
  expect([...(repo.blobs.get(sha256)?.pins.keys() ?? [])]).toEqual([uploader.pubkey])
  for (const url of [`/${sha256}`, `/${sha256}.bin`]) {
    const served = await read(app, url, uploader)
    expect(served.statusCode).toBe(200)
    expect(served.rawPayload).toEqual(data)
    expect(served.headers['access-control-allow-origin']).toBe('*')
    expect(served.headers['cache-control']).toBe('private')
  }
  const head = await read(app, `/${sha256}`, uploader, 'HEAD')
  expect(head.statusCode).toBe(200)
  expect(head.headers['content-length']).toBe('2048')

  expect((await read(app, `/${sha256}`)).statusCode).toBe(401)
  const other = await read(app, `/${sha256}`, signer())
  expect(other.statusCode).toBe(404)
  expect(other.json()).toEqual({ error: 'blob_not_found' })
  const scoped = await app.inject({
    method: 'GET',
    url: `/${sha256}`,
    headers: { authorization: auth(verbTags('get', 'f'.repeat(64)), uploader) },
  })
  expect(scoped.statusCode).toBe(401)
  await app.close()
})

test('an upload takes a fresh kind 24242 event for an upload, to this server, of this blob', async () => {
  const { repo, app } = await setup()
  const data = randomBytes(64)
  const [t, x, expires] = freshTags(data)
  const past = String(Math.floor(Date.now() / 1000) - 1)

  const missing = await upload(app, data)
  expect(missing.statusCode).toBe(401)
  expect(missing.json()).toEqual({ error: 'missing_auth' })
  for (const authorization of [
    uploadAuth([t, x, expires], 27235),
    uploadAuth([t, x, ['expiration', past]]),
    uploadAuth([t, x]),
    uploadAuth([['t', 'delete'], x, expires]),
    uploadAuth([t, x, expires, ['server', 'cdn.example.com']]),
    uploadAuth([t, ['x', 'f'.repeat(64)], expires]),
  ]) {
    const refused = await upload(app, data, authorization)
    expect(refused.statusCode).toBe(401)
    expect(refused.json()).toEqual({ error: 'invalid_auth' })
    expect(refused.headers['x-reason']).toBeTypeOf('string')
  }
  expect(repo.blobs.size).toBe(0)

  const scoped = await upload(app, data, uploadAuth([t, expires, ['server', 'Nostr.MX.example.org']]))
  expect(scoped.statusCode).toBe(200)
  await app.close()
})

test('an upload with p tags pins the blob for domain keys of this server instead of its signer', async () => {
  const { repo, app } = await setup()
  const domain = await sendingDomain(repo, 'example.com', signer().pubkey)
  const sender = signer()
  const data = randomBytes(256)
  const sha256 = sha256Of(data)

  const refused = await upload(
    app,
    data,
    auth(
      freshTags(data, [
        ['p', domain.bridgePubkey],
        ['p', signer().pubkey],
      ]),
    ),
  )
  expect(refused.statusCode).toBe(403)
  expect(refused.json()).toEqual({ error: 'pin_refused' })
  expect(repo.blobs.size).toBe(0)

  const stored = await upload(app, data, auth(freshTags(data, [['p', domain.bridgePubkey]]), sender))

  expect(stored.statusCode).toBe(200)
  expect([...(repo.blobs.get(sha256)?.pins.keys() ?? [])]).toEqual([domain.bridgePubkey])
  expect((await read(app, `/${sha256}`, sender)).statusCode).toBe(404)
  expect((await read(app, `/${sha256}`, domainKey(domain))).rawPayload).toEqual(data)
  await app.close()
})

test('HEAD /upload answers as the upload would, before the blob is sent', async () => {
  const { repo, app } = await setup()
  const domain = await sendingDomain(repo, 'example.com', signer().pubkey)
  const sha256 = 'a'.repeat(64)
  const ask = (headers: Record<string, string>, tags = verbTags('upload', sha256)) =>
    app.inject({ method: 'HEAD', url: '/upload', headers: { authorization: auth(tags), ...headers } })

  expect((await ask({ 'x-sha-256': sha256, 'x-content-length': '1024' })).statusCode).toBe(200)
  const pinned = verbTags('upload', sha256, [['p', domain.bridgePubkey]])
  expect((await ask({ 'x-sha-256': sha256, 'x-content-length': '1024' }, pinned)).statusCode).toBe(200)
  const foreign = verbTags('upload', sha256, [['p', signer().pubkey]])
  expect((await ask({ 'x-sha-256': sha256, 'x-content-length': '1024' }, foreign)).statusCode).toBe(403)
  expect((await ask({ 'x-sha-256': sha256, 'x-content-length': '1024' }, verbTags('upload'))).statusCode).toBe(401)
  expect((await ask({ 'x-content-length': '1024' })).statusCode).toBe(400)
  expect((await ask({ 'x-sha-256': sha256 })).statusCode).toBe(411)
  expect((await ask({ 'x-sha-256': sha256, 'x-content-length': 'big' })).statusCode).toBe(400)
  const tooLarge = await ask({ 'x-sha-256': sha256, 'x-content-length': String(64 * 1024 + 17) })
  expect(tooLarge.statusCode).toBe(413)
  expect(tooLarge.headers['x-reason']).toBeTypeOf('string')
  await app.close()
})

test('a key that pins a blob pins it for domain keys, and reads its own pin', async () => {
  const { repo, app } = await setup()
  const first = await sendingDomain(repo, 'example.com', signer().pubkey)
  const second = await sendingDomain(repo, 'example.org', signer().pubkey)
  const sender = signer()
  const data = randomBytes(128)
  const sha256 = sha256Of(data)
  await upload(app, data, auth(freshTags(data), sender))
  const pin = (method: 'GET' | 'PUT', key: Signer, extra: string[][] = []) =>
    app.inject({ method, url: `/pin/${sha256}`, headers: { authorization: auth(verbTags('pin', sha256, extra), key) } })

  const own = await pin('GET', sender)
  expect(own.statusCode).toBe(200)
  expect(own.json()).toEqual({ sha256, pinned: expect.any(Number) })
  const stranger = signer()
  expect((await pin('GET', stranger)).statusCode).toBe(404)
  expect((await pin('PUT', stranger)).statusCode).toBe(404)
  expect((await pin('PUT', sender, [['p', signer().pubkey]])).statusCode).toBe(403)
  const missing = await app.inject({ method: 'PUT', url: `/pin/${sha256}` })
  expect(missing.statusCode).toBe(401)

  const pinned = await pin('PUT', sender, [
    ['p', first.bridgePubkey],
    ['p', second.bridgePubkey],
  ])

  expect(pinned.statusCode).toBe(200)
  expect(pinned.json()).toMatchObject({ sha256, size: 128, uploaded: expect.any(Number) })
  expect([...(repo.blobs.get(sha256)?.pins.keys() ?? [])]).toEqual([
    sender.pubkey,
    first.bridgePubkey,
    second.bridgePubkey,
  ])
  expect((await pin('PUT', sender)).statusCode).toBe(200)
  expect((await pin('GET', sender)).json()).toEqual(own.json())
  expect((await read(app, `/${sha256}`, domainKey(second))).rawPayload).toEqual(data)
  await app.close()
})

test('a delete removes the pin of its signer alone, and the blob goes with its last pin', async () => {
  const { repo, app } = await setup()
  const domain = await sendingDomain(repo, 'example.com', signer().pubkey)
  const sender = signer()
  const data = randomBytes(128)
  const sha256 = sha256Of(data)
  await upload(app, data, auth(freshTags(data), sender))
  await app.inject({
    method: 'PUT',
    url: `/pin/${sha256}`,
    headers: { authorization: auth(verbTags('pin', sha256, [['p', domain.bridgePubkey]]), sender) },
  })
  const remove = (key: Signer, tags = verbTags('delete', sha256)) =>
    app.inject({ method: 'DELETE', url: `/${sha256}`, headers: { authorization: auth(tags, key) } })

  expect((await remove(sender, verbTags('delete'))).statusCode).toBe(401)
  expect((await remove(signer())).statusCode).toBe(404)
  expect((await remove(sender)).statusCode).toBe(204)
  expect((await remove(sender)).statusCode).toBe(404)
  expect([...(repo.blobs.get(sha256)?.pins.keys() ?? [])]).toEqual([domain.bridgePubkey])

  expect((await remove(domainKey(domain))).statusCode).toBe(204)
  expect(repo.blobs.has(sha256)).toBe(false)
  await app.close()
})

test('a blob an email waits for stays once its last pin is removed', async () => {
  const { repo, app } = await setup()
  const domain = await sendingDomain(repo, 'example.com', signer().pubkey)
  const alice = signer()
  const data = randomBytes(128)
  const sha256 = sha256Of(data)
  await upload(app, data, auth(freshTags(data), alice))
  const wrap = outboundWrap(alice, domain.bridgePubkey, { content: '', tags: [['x', sha256]] })
  const { bridgePubkey } = domain
  await repo.addOutboundMessage({
    wrapId: wrap.id,
    bridgePubkey,
    wrap,
    recipients: ['bob@remote.example'],
    blobSha256: sha256,
  })

  const removed = await app.inject({
    method: 'DELETE',
    url: `/${sha256}`,
    headers: { authorization: auth(verbTags('delete', sha256), alice) },
  })

  expect(removed.statusCode).toBe(204)
  expect(repo.blobs.get(sha256)?.pins.size).toBe(0)
  await app.close()
})

test('a blob larger than the largest message is refused', async () => {
  const { repo, app } = await setup()
  const data = randomBytes(64 * 1024 + 17)

  const refused = await upload(app, data, uploadAuth(freshTags(data)))

  expect(refused.statusCode).toBe(413)
  expect(refused.json()).toEqual({ error: 'blob_too_large' })
  expect(repo.blobs.size).toBe(0)
  await app.close()
})

test('uploads are refused while the blobs held reach the largest storage, and taken again once some go', async () => {
  const { repo, app } = await setup(100 * 1024)
  const first = randomBytes(60 * 1024)
  const second = randomBytes(60 * 1024)
  expect((await upload(app, first, uploadAuth(freshTags(first)))).statusCode).toBe(200)

  const refused = await upload(app, second, uploadAuth(freshTags(second)))

  expect(refused.statusCode).toBe(507)
  expect(refused.json()).toEqual({ error: 'blob_storage_full' })
  expect(repo.blobs.size).toBe(1)

  await repo.pruneBlobs(new Date(Date.now() + 60_000))
  expect((await upload(app, second, uploadAuth(freshTags(second)))).statusCode).toBe(200)
  await app.close()
})

test('a browser may ask before a request, and learns the methods of each endpoint', async () => {
  const { app } = await setup()
  const sha256 = 'a'.repeat(64)

  for (const [url, methods] of [
    ['/upload', 'HEAD, PUT, OPTIONS'],
    [`/${sha256}`, 'GET, HEAD, DELETE, OPTIONS'],
    [`/pin/${sha256}`, 'GET, PUT, OPTIONS'],
  ]) {
    const preflight = await app.inject({ method: 'OPTIONS', url })
    expect(preflight.statusCode).toBe(204)
    expect(preflight.headers).toMatchObject({
      allow: methods,
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'Authorization, *',
      'access-control-allow-methods': methods,
      'access-control-expose-headers': 'Allow',
    })
  }
  const missing = await read(app, `/${sha256}`, signer())
  expect(missing.statusCode).toBe(404)
  expect(missing.json()).toEqual({ error: 'blob_not_found' })
  expect((await app.inject({ method: 'GET', url: '/favicon.ico' })).statusCode).toBe(404)
  expect((await app.inject({ method: 'GET', url: '/pin/nope' })).statusCode).toBe(404)
  await app.close()
})

test('an email waiting for its blob goes out as soon as the blob is uploaded', async () => {
  const { repo, app, outbox, transport } = await setup()
  const domain = await sendingDomain(repo, 'example.com', signer().pubkey)
  const alice = signer()
  const mailFrom = `${npubEncode(alice.pubkey)}@example.com`
  const blob = encryptBlob(Buffer.from(`From: ${mailFrom}\nSubject: Big\n\nA large email\n`))
  const wrap = outboundWrap(alice, domain.bridgePubkey, {
    content: '',
    tags: [
      ['x', blob.sha256],
      ['encryption-algorithm', 'aes-gcm'],
      ['decryption-key', blob.key],
      ['decryption-nonce', blob.nonce],
    ],
  })
  await outbox.receive(wrap, domain.bridgePubkey)
  await outbox.deliverDue()
  expect(transport.sent).toEqual([])

  await upload(app, blob.bytes, uploadAuth(freshTags(blob.bytes)))

  await vi.waitFor(() => expect(transport.sent).toHaveLength(1))
  expect(transport.sent[0]).toContain('A large email')
  await app.close()
})
