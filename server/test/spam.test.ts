import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, expect, test } from 'vitest'
import { createRspamdCheck, type SpamEnvelope } from '../src/spam.js'

const ENVELOPE: SpamEnvelope = {
  ip: '203.0.113.7',
  helo: 'client.example',
  hostname: 'mail.sender.example',
  mailFrom: 'alice@sender.example',
  recipients: ['bob@example.com', 'carol@example.com'],
  queueId: 'abc123',
}

interface Received {
  url: string
  method: string
  headers: IncomingHttpHeaders
  rawHeaders: string[]
  body: string
}

const servers: ReturnType<typeof createServer>[] = []

afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise((resolve) => server.close(resolve))
})

// A Rspamd worker that answers each request with the next reply.
async function rspamd(...replies: { status?: number; body: string }[]) {
  const received: Received[] = []
  const server = createServer((request, response) => {
    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => {
      const { url = '', method = '', headers, rawHeaders } = request
      received.push({ url, method, headers, rawHeaders, body: Buffer.concat(chunks).toString() })
      const reply = replies.shift() ?? { body: '{}' }
      response.writeHead(reply.status ?? 200, { 'content-type': 'application/json' }).end(reply.body)
    })
  })
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return { url, received }
}

const silent = { info() {} }

test('the message and its envelope go to /checkv2, one Rcpt field per recipient', async () => {
  const worker = await rspamd({ body: JSON.stringify({ action: 'no action', score: -0.5 }) })

  const result = await createRspamdCheck(worker.url, silent)(Buffer.from('Subject: Hi\r\n\r\nHello\r\n'), ENVELOPE)

  expect(result).toEqual({ verdict: 'ham', score: -0.5 })
  const [{ url, method, headers, rawHeaders, body }] = worker.received
  expect([method, url]).toEqual(['POST', '/checkv2'])
  expect(headers).toMatchObject({
    ip: '203.0.113.7',
    helo: 'client.example',
    hostname: 'mail.sender.example',
    from: 'alice@sender.example',
    'queue-id': 'abc123',
  })
  expect(rawHeaders.filter((_, index) => rawHeaders[index - 1] === 'Rcpt')).toEqual([
    'bob@example.com',
    'carol@example.com',
  ])
  expect(body).toBe('Subject: Hi\r\n\r\nHello\r\n')
})

test.each([
  ['no action', 'ham'],
  ['greylist', 'ham'],
  ['add header', 'spam'],
  ['rewrite subject', 'spam'],
  ['soft reject', 'defer'],
  ['reject', 'reject'],
])('the action %j is the verdict %j', async (action, verdict) => {
  const worker = await rspamd({ body: JSON.stringify({ action, score: 7 }) })

  expect(await createRspamdCheck(worker.url, silent)(Buffer.from('x'), ENVELOPE)).toEqual({ verdict, score: 7 })
})

test('an empty sender, an unknown host name and characters a field cannot hold are left out', async () => {
  const worker = await rspamd({ body: JSON.stringify({ action: 'no action', score: 0 }) })

  await createRspamdCheck(worker.url, silent)(Buffer.from('x'), {
    ...ENVELOPE,
    helo: 'bad\r\nInjected: yes',
    hostname: null,
    mailFrom: '',
  })

  const [{ headers }] = worker.received
  expect(headers.helo).toBe('badInjected:yes')
  expect(headers).not.toHaveProperty('hostname')
  expect(headers).not.toHaveProperty('from')
  expect(headers).not.toHaveProperty('injected')
})

test('a filter that fails or answers what it should not checks nothing', async () => {
  const logs: string[] = []
  const logger = { info: (details: object) => logs.push(JSON.stringify(details)) }
  const worker = await rspamd({ status: 500, body: '{}' }, { body: 'not json' }, { body: '{"action":"discard"}' })
  const check = createRspamdCheck(worker.url, logger)

  expect(await check(Buffer.from('x'), ENVELOPE)).toBeNull()
  expect(await check(Buffer.from('x'), ENVELOPE)).toBeNull()
  expect(await check(Buffer.from('x'), ENVELOPE)).toBeNull()
  expect(await createRspamdCheck('http://127.0.0.1:1', logger)(Buffer.from('x'), ENVELOPE)).toBeNull()
  expect(logs).toHaveLength(4)
})
