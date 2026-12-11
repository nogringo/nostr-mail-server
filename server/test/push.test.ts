import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { NostrEvent } from 'nostr-tools/pure'
import { afterEach, expect, test } from 'vitest'
import { createPushNotifier, type PushNotice, summarizeEmail } from '../src/push.js'

const WRAP: NostrEvent = {
  id: '1'.repeat(64),
  pubkey: '2'.repeat(64),
  created_at: 1_790_000_000,
  kind: 1059,
  tags: [['p', '3'.repeat(64)]],
  content: 'ciphertext',
  sig: '4'.repeat(128),
}

const NOTICE: PushNotice = {
  recipientPubkey: '3'.repeat(64),
  relays: ['wss://inbox.example/'],
  wrap: WRAP,
  email: { from: { address: 'alice@sender.example', name: 'Alice' }, subject: 'Hello' },
}

interface Received {
  url: string
  method: string
  headers: IncomingHttpHeaders
  body: string
}

const servers: ReturnType<typeof createServer>[] = []

afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise((resolve) => server.close(resolve))
})

// An nmail-api that answers every notification with this status.
async function nmailApi(status = 202) {
  const received: Received[] = []
  const server = createServer((request, response) => {
    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => {
      const { url = '', method = '', headers } = request
      received.push({ url, method, headers, body: Buffer.concat(chunks).toString() })
      response.writeHead(status, { 'content-type': 'application/json' }).end('{"status":"accepted"}')
    })
  })
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/inbound/notifications`
  return { url, received }
}

function logger() {
  const lines: { details: object; message: string }[] = []
  return { lines, info: (details: object, message: string) => lines.push({ details, message }) }
}

test('a notification goes to nmail-api with the bearer token and the wrap without its content and signature', async () => {
  const api = await nmailApi()
  const log = logger()

  await createPushNotifier({ url: api.url, token: 'secret' }, log)(NOTICE)

  const [{ url, method, headers, body }] = api.received
  expect([method, url]).toEqual(['POST', '/inbound/notifications'])
  expect(headers.authorization).toBe('Bearer secret')
  expect(headers['content-type']).toBe('application/json')
  expect(JSON.parse(body)).toEqual({
    recipientPubkey: '3'.repeat(64),
    relays: ['wss://inbox.example/'],
    event: { id: WRAP.id, pubkey: WRAP.pubkey, created_at: WRAP.created_at, kind: 1059, tags: WRAP.tags },
    email: { from: { address: 'alice@sender.example', name: 'Alice' }, subject: 'Hello' },
  })
  expect(log.lines).toEqual([])
})

test('a notification that fails is logged, never thrown', async () => {
  const refusing = await nmailApi(401)
  const closed = await nmailApi()
  await new Promise((resolve) => servers.pop()?.close(resolve))
  const log = logger()

  await createPushNotifier({ url: refusing.url, token: 'wrong' }, log)(NOTICE)
  await createPushNotifier({ url: closed.url, token: 'secret' }, log)(NOTICE)

  expect(log.lines).toEqual([
    { details: { wrapId: WRAP.id, reason: 'HTTP 401' }, message: 'A push notification failed' },
    {
      details: { wrapId: WRAP.id, reason: expect.stringContaining('ECONNREFUSED') },
      message: 'A push notification failed',
    },
  ])
})

const message = (header: string) => Buffer.from(`${header}\r\nTo: bob@example.com\r\n\r\nHi Bob\r\n`, 'utf8')

test('the summary is the first From address with its decoded name, and the decoded subject', () => {
  expect(
    summarizeEmail(
      message(
        'From: =?UTF-8?Q?Andr=C3=A9_Dupont?= <andre@sender.example>, bob@sender.example\r\nSubject: =?UTF-8?Q?Re=C3=A7u?=',
      ),
    ),
  ).toEqual({ from: { address: 'andre@sender.example', name: 'André Dupont' }, subject: 'Reçu' })
  expect(summarizeEmail(message('From: "Doe, John" <john@sender.example>\r\nSubject: Café'))).toEqual({
    from: { address: 'john@sender.example', name: 'Doe, John' },
    subject: 'Café',
  })
  expect(summarizeEmail(message('From: alice@sender.example\r\nSubject:  '))).toEqual({
    from: { address: 'alice@sender.example' },
  })
})

test('the summary leaves out a From without an address or longer than an address can be, and cuts a long subject', () => {
  const summary = summarizeEmail(message(`From: undisclosed-recipients:;\r\nSubject: ${'x'.repeat(400)}`))

  expect(summary).toEqual({ subject: 'x'.repeat(300) })
  expect(summarizeEmail(message('X-Mailer: test'))).toEqual({})
  expect(summarizeEmail(message(`From: ${'a'.repeat(64)}@${'b'.repeat(189)}.example`))).toEqual({})
})
