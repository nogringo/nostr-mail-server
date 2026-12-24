import { expect, test } from 'vitest'
import { cachedDnsblCheck, reversedName } from '../src/dnsbl.js'

test('the name of an address is its octets or nibbles in reverse, and private addresses have none', () => {
  expect(reversedName('192.0.2.99')).toBe('99.2.0.192')
  // The example of RFC 5782 2.4.
  expect(reversedName('2001:db8:1:2:3:4:567:89ab')).toBe(
    'b.a.9.8.7.6.5.0.4.0.0.0.3.0.0.0.2.0.0.0.1.0.0.0.8.b.d.0.1.0.0.2',
  )
  expect(reversedName('2001:db8::1')).toBe(`1.${'0.'.repeat(23)}8.b.d.0.1.0.0.2`)
  for (const address of ['127.0.0.1', '10.1.2.3', '172.18.0.2', '192.168.1.1', '::1', 'fd00::1', 'nope']) {
    expect(reversedName(address), address).toBeNull()
  }
})

function blocklists(answers: Record<string, string[]>) {
  const queries: string[] = []
  const logs: string[] = []
  let now = 0
  const check = cachedDnsblCheck(
    async (name) => {
      queries.push(name)
      return answers[name] ?? []
    },
    { info: (_, message) => logs.push(message) },
    () => now,
  )
  return { check, queries, logs, later: (ms: number) => (now += ms) }
}

test('an address is listed by the first zone that answers for it, and the answer is kept a while', async () => {
  const { check, queries, later } = blocklists({ '99.2.0.192.second.example': ['127.0.0.2'] })

  expect(await check('192.0.2.99', ['first.example', 'second.example'])).toBe('second.example')
  expect(await check('192.0.2.99', ['first.example', 'second.example'])).toBe('second.example')
  expect(queries).toEqual(['99.2.0.192.first.example', '99.2.0.192.second.example'])

  later(16 * 60_000)
  await check('192.0.2.99', ['first.example', 'second.example'])
  expect(queries).toHaveLength(4)
})

test('a refused query lists nothing and is logged', async () => {
  const { check, logs } = blocklists({ '99.2.0.192.zen.spamhaus.org': ['127.255.255.254'] })

  expect(await check('192.0.2.99', ['zen.spamhaus.org'])).toBeNull()
  expect(logs).toEqual(['A blocklist refused the query'])
})

test('a query that fails lists nothing and is logged without the address, unless it is not listed', async () => {
  const logs: object[] = []
  const codes: Record<string, string> = { 'down.example': 'ETIMEOUT', 'clean.example': 'ENOTFOUND' }
  const check = cachedDnsblCheck(
    async (name) => {
      throw Object.assign(new Error(`queryA ${name}`), { code: codes[name.replace('99.2.0.192.', '')] })
    },
    { info: (details) => logs.push(details) },
  )

  expect(await check('192.0.2.99', ['down.example', 'clean.example'])).toBeNull()
  expect(logs).toEqual([{ zone: 'down.example', code: 'ETIMEOUT' }])
})

test('no zone, or a private address, makes no query', async () => {
  const { check, queries } = blocklists({})

  expect(await check('192.0.2.99', [])).toBeNull()
  expect(await check('10.0.0.1', ['zen.spamhaus.org'])).toBeNull()
  expect(queries).toEqual([])
})
