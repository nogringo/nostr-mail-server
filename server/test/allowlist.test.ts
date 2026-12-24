import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { npubEncode } from 'nostr-tools/nip19'
import { afterEach, expect, test } from 'vitest'
import { fetchAllowlist, refreshAllowlist } from '../src/allowlist.js'
import { MemoryDomainRepository, settingsStore, signer } from './helpers.js'

const LIST_URL = 'https://lists.example.com/keys.txt'
const [ALICE, BOB] = [signer().pubkey, signer().pubkey]

const servers: ReturnType<typeof createServer>[] = []

afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise((resolve) => server.close(resolve))
})

async function serve(body: string, status = 200): Promise<string> {
  const server = createServer((_, response) => response.writeHead(status).end(body))
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/keys.txt`
}

function logger() {
  const lines: [string, object][] = []
  const log = (details: object, message: string) => lines.push([message, details])
  return { lines, info: log, error: log }
}

test('a list names one key per line, in hex or npub, each counted once', async () => {
  const url = await serve(`# Friends\r\n${ALICE}\r\n${npubEncode(BOB)}\n\n${ALICE}\n${ALICE} a friend\n`)

  expect(await fetchAllowlist(url)).toEqual([ALICE, BOB])
})

test.each([
  ['a page that names no key', `<html>${ALICE}</html>`, 200, 'The list names no key'],
  ['an empty file', '', 200, 'The list names no key'],
  ['a missing file', ALICE, 404, 'HTTP 404'],
  ['a file too large', `${ALICE}\n`.repeat(260_000), 200, 'The list is empty or too large'],
])('%s is no list', async (_, body, status, error) => {
  await expect(fetchAllowlist(await serve(body, status))).rejects.toThrow(error)
})

test('a refresh takes the keys the list has now, and keeps them while it cannot be read', async () => {
  const repo = new MemoryDomainRepository()
  const settings = settingsStore(repo, { allowlistUrl: LIST_URL })
  const log = logger()
  repo.listedKeys.add(ALICE)

  await refreshAllowlist(repo, settings, log, async () => [BOB])
  expect([...repo.listedKeys]).toEqual([BOB])
  await refreshAllowlist(repo, settings, log, async () => {
    throw new TypeError('fetch failed', { cause: new Error('connect ECONNREFUSED') })
  })
  expect([...repo.listedKeys]).toEqual([BOB])

  expect(log.lines).toEqual([
    ['Read the allowlist', { allowlistUrl: LIST_URL, keys: 1 }],
    ['The allowlist could not be read', { allowlistUrl: LIST_URL, reason: 'connect ECONNREFUSED' }],
  ])
})

test('a refresh reads nothing without an allowlist, and drops what it read of one the admins left', async () => {
  const repo = new MemoryDomainRepository()
  const settings = settingsStore(repo)
  const log = logger()

  await refreshAllowlist(repo, settings, log, async () => [ALICE])
  expect(log.lines).toEqual([])

  await settings.update({ allowlistUrl: LIST_URL })
  await refreshAllowlist(repo, settings, log, async () => {
    await settings.update({ allowlistUrl: null })
    return [ALICE]
  })
  expect(repo.listedKeys.size).toBe(0)
})
