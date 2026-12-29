import { decrypt, encrypt, getConversationKey } from 'nostr-tools/nip44'
import { type EventTemplate, finalizeEvent, generateSecretKey, getPublicKey, type NostrEvent } from 'nostr-tools/pure'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

interface Request {
  id: string
  method: string
  params: string[]
}

const relay = vi.hoisted(() => {
  const state = {
    sockets: new Set<FakeSocket>(),
    onEvent: (_event: { pubkey: string }) => {},
  }

  // A relay that hands every event to the bunker, and every answer to the page.
  class FakeSocket {
    static OPEN = 1
    readyState = 1
    subscription = ''
    onopen: (() => void) | null = null
    onclose: ((event: object) => void) | null = null
    onmessage: ((message: { data: string }) => void) | null = null

    constructor() {
      state.sockets.add(this)
      queueMicrotask(() => this.onopen?.())
    }

    send(data: string): void {
      const [type, value] = JSON.parse(data)
      if (type === 'REQ') this.subscription = value
      if (type !== 'EVENT') return
      this.receive(['OK', value.id, true, ''])
      state.onEvent(value)
    }

    receive(message: unknown[]): void {
      queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(message) }))
    }

    close(): void {
      state.sockets.delete(this)
      this.readyState = 3
      this.onclose?.({})
    }
  }

  // nostr-tools keeps the WebSocket it finds when it is imported.
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket
  return state
})

import { bunkerWait, cancelBunkerRequests } from '../src/lib/bunker'
import { listAccounts, restoreSession, signInWithBunker } from '../src/lib/signer'

const HOUR_MS = 3_600_000
const TEMPLATE: EventTemplate = { kind: 27235, tags: [], content: '', created_at: 1 }
const secretKey = generateSecretKey()
const pubkey = getPublicKey(secretKey)
const input = `bunker://${pubkey}?relay=wss://relay.example&secret=once`

let requests: (Request & { client: string })[] = []

function answer(request: Request & { client: string }, response: { result?: string; error?: string }): void {
  const content = encrypt(
    JSON.stringify({ id: request.id, ...response }),
    getConversationKey(secretKey, request.client),
  )
  const event = finalizeEvent({ kind: 24133, tags: [['p', request.client]], content, created_at: 1 }, secretKey)
  for (const socket of relay.sockets) socket.receive(['EVENT', socket.subscription, event])
}

function approve(request: Request & { client: string }): void {
  if (request.method === 'connect') answer(request, { result: 'ack' })
  if (request.method === 'get_public_key') answer(request, { result: pubkey })
  if (request.method === 'sign_event') {
    answer(request, { result: JSON.stringify(finalizeEvent(JSON.parse(request.params[0]), secretKey)) })
  }
}

function collect(event: { pubkey: string }): Request & { client: string } {
  const { content } = event as NostrEvent
  const request = JSON.parse(decrypt(content, getConversationKey(secretKey, event.pubkey)))
  return { ...request, client: event.pubkey }
}

async function nextRequest(): Promise<Request & { client: string }> {
  await vi.waitFor(() => expect(requests).not.toHaveLength(0))
  return requests.shift() as Request & { client: string }
}

function holdRequests(): void {
  relay.onEvent = (event) => requests.push(collect(event))
}

async function signedIn() {
  relay.onEvent = (event) => approve(collect(event))
  const signer = await signInWithBunker(input, new AbortController().signal)
  holdRequests()
  return signer
}

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  } as unknown as Storage
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('sessionStorage', memoryStorage())
  requests = []
  holdRequests()
})

afterEach(() => {
  for (const socket of relay.sockets) socket.close()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('waits for a bunker as long as its user reads the request', async () => {
  const signingIn = signInWithBunker(input, new AbortController().signal)
  for (const method of ['connect', 'get_public_key']) {
    const request = await nextRequest()
    expect(request.method).toBe(method)
    await vi.advanceTimersByTimeAsync(HOUR_MS)
    expect(bunkerWait()).toEqual({ authUrl: null })
    approve(request)
  }
  const signer = await signingIn
  expect(signer.pubkey).toBe(pubkey)
  expect(bunkerWait()).toBeNull()

  const signing = signer.signEvent(TEMPLATE)
  const request = await nextRequest()
  await vi.advanceTimersByTimeAsync(HOUR_MS)
  approve(request)
  expect((await signing).pubkey).toBe(pubkey)
  expect(bunkerWait()).toBeNull()
})

test('cancels what it waits for, and signs again afterwards', async () => {
  const signer = await signedIn()
  const signing = [signer.signEvent(TEMPLATE), signer.signEvent(TEMPLATE)]
  const refused = Promise.all(signing.map((request) => expect(request).rejects.toThrow('bunker_canceled')))
  await nextRequest()
  await nextRequest()

  cancelBunkerRequests()
  await refused
  expect(bunkerWait()).toBeNull()

  const again = signer.signEvent(TEMPLATE)
  approve(await nextRequest())
  expect((await again).pubkey).toBe(pubkey)
})

test('leaving the sign-in form drops the sign-in, even approved later', async () => {
  const abort = new AbortController()
  const refused = expect(signInWithBunker(input, abort.signal)).rejects.toThrow('bunker_canceled')
  const request = await nextRequest()

  abort.abort()
  approve(request)
  await refused
  expect(bunkerWait()).toBeNull()
  expect(listAccounts()).toEqual([])
})

test('stops waiting when the account is closed or the relays drop the connection', async () => {
  const signer = await signedIn()
  const dropped = expect(signer.signEvent(TEMPLATE)).rejects.toThrow('bunker_unreachable')
  await nextRequest()
  for (const socket of relay.sockets) socket.close()
  await dropped

  const closed = expect(signer.signEvent(TEMPLATE)).rejects.toThrow('bunker_unreachable')
  await nextRequest()
  await signer.close()
  await closed
  expect(bunkerWait()).toBeNull()
})

test('shows the approval page of a bunker to a restored session, and keeps the words of a refusal', async () => {
  await (await signedIn()).close()
  const signer = await restoreSession()

  const signing = signer?.signEvent(TEMPLATE)
  const request = await nextRequest()
  answer(request, { result: 'auth_url', error: 'https://bunker.example/approve' })
  await vi.waitFor(() => expect(bunkerWait()).toEqual({ authUrl: 'https://bunker.example/approve' }))
  await vi.advanceTimersByTimeAsync(HOUR_MS)

  answer(request, { error: 'not today' })
  await expect(signing).rejects.toThrow('not today')
  expect(bunkerWait()).toBeNull()
})
