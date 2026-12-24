import Fastify from 'fastify'
import { DatabaseError } from 'pg'
import { expect, test } from 'vitest'
import { LOG_OPTIONS } from '../src/logs.js'

function setup() {
  const lines: string[] = []
  const app = Fastify({ logger: { ...LOG_OPTIONS, stream: { write: (line: string) => lines.push(line) } } })
  return { app, lines }
}

test('an error is logged with its message, its stack and its cause', () => {
  const { app, lines } = setup()
  const cause = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' })

  app.log.child({ component: 'outbox' }).error({ error: new TypeError('fetch failed', { cause }) }, 'It failed')

  expect(JSON.parse(lines[0])).toMatchObject({
    component: 'outbox',
    msg: 'It failed',
    error: {
      type: 'TypeError',
      message: 'fetch failed',
      stack: expect.stringContaining('logs.test.ts'),
      cause: { type: 'Error', code: 'ECONNREFUSED', message: 'connect ECONNREFUSED' },
    },
  })
})

test('a database error is logged without the values of the row', () => {
  const { app, lines } = setup()
  const error = Object.assign(new DatabaseError('duplicate key value violates "addresses_pkey"', 0, 'error'), {
    code: '23505',
    detail: 'Key (domain, local_part)=(example.com, alice) already exists.',
  })

  app.log.error({ error }, 'It failed')

  expect(JSON.parse(lines[0]).error).toMatchObject({ type: 'DatabaseError', code: '23505', message: error.message })
  expect(lines[0]).not.toContain('alice')
})

test('a request is logged without the address of the client', async () => {
  const { app, lines } = setup()

  await app.inject({ url: '/healthz', remoteAddress: '203.0.113.7' })

  expect(JSON.parse(lines[0]).req).toMatchObject({ method: 'GET', url: '/healthz' })
  expect(lines.join('')).not.toContain('203.0.113.7')
})
