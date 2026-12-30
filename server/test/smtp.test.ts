import { createDecipheriv } from 'node:crypto'
import { type AddressInfo, connect } from 'node:net'
import { dkimSign } from 'mailauth'
import nodemailer from 'nodemailer'
import { npubEncode } from 'nostr-tools/nip19'
import type { NostrEvent } from 'nostr-tools/pure'
import type { SMTPServerSession } from 'smtp-server'
import { afterEach, expect, test, vi } from 'vitest'
import { generateDkimKeyPair } from '../src/dkim.js'
import type { DnsblCheck } from '../src/dnsbl.js'
import { MAX_INLINE_RUMOR_BYTES } from '../src/inbound.js'
import { generateKeyPair } from '../src/nostr.js'
import type { PushNotice, PushNotifier } from '../src/push.js'
import { createSmtpServer, type SmtpLogger } from '../src/smtp.js'
import type { SpamCheck, SpamEnvelope, SpamVerdict } from '../src/spam.js'
import type { TlsCredentials } from '../src/tls.js'
import {
  connectDomain,
  FakeAuthDns,
  FakeBlobStore,
  FakeRelayNetwork,
  jsonBytes,
  MemoryDomainRepository,
  openWrap,
  readFixtureTls,
  replyReader,
  type Signer,
  STRFRY_MAX_EVENT_BYTES,
  settingsStore,
  signer,
} from './helpers.js'

const MAX_RECEIVED_MESSAGE_BYTES = 256 * 1024
const DOMAIN_SERVER = 'https://blossom.example.org'
const SERVER_BLOSSOM = 'https://blossom.server.example'

const MESSAGE = [
  'From: Alice <alice@sender.example>',
  'To: bob@example.com',
  'Subject: Hello',
  'Message-ID: <1@sender.example>',
  '',
  'Hi Bob',
  '',
].join('\r\n')

const cleanups: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

async function setup({
  tls,
  admins = [signer()],
  dnsbl,
  spamCheck,
  notify,
  logger,
  network = new FakeRelayNetwork(),
}: {
  tls?: TlsCredentials
  admins?: Signer[]
  dnsbl?: DnsblCheck
  spamCheck?: SpamCheck
  notify?: PushNotifier
  logger?: SmtpLogger
  network?: FakeRelayNetwork
} = {}) {
  const repo = new MemoryDomainRepository()
  const blobs = new FakeBlobStore()
  const authDns = new FakeAuthDns()
  const serverKey = generateKeyPair()
  const settings = settingsStore(repo, {
    maxReceivedMessageBytes: MAX_RECEIVED_MESSAGE_BYTES,
    blossomServers: [SERVER_BLOSSOM],
  })
  const server = createSmtpServer(
    repo,
    network,
    blobs,
    authDns.resolve,
    settings,
    {
      mxHost: 'mx.example.org',
      adminPubkeys: admins.map((admin) => admin.pubkey),
      serverPrivateKey: serverKey.privateKey,
    },
    { tls, dnsbl, spamCheck, notify, logger },
  )
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.server.address() as AddressInfo).port
  const transport = nodemailer.createTransport({ host: '127.0.0.1', port, secure: false, ignoreTLS: true })
  cleanups.push(async () => {
    transport.close()
    await new Promise<void>((resolve) => server.close(resolve))
  })

  const domain = await connectDomain(repo, 'example.com')
  const bob = signer()
  await repo.putAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob.pubkey], createdBy: bob.pubkey })
  network.inboxRelays.set(bob.pubkey, ['wss://inbox.bob.example/'])

  const send = (to: string[], raw: string | Buffer = MESSAGE) =>
    transport.sendMail({ envelope: { from: 'alice@sender.example', to }, raw })

  return { repo, network, blobs, authDns, port, serverKey, admin: admins[0], domain, bob, send, settings, server }
}

test('a message to a declared address is gift wrapped to its pubkey and published', async () => {
  const { network, domain, bob, send } = await setup()

  const info = await send(['Bob@Example.com'])

  expect(info.rejected).toEqual([])
  expect(network.published).toHaveLength(1)
  const [{ relays, event, authPubkey }] = network.published
  expect(relays).toEqual(['wss://inbox.bob.example/'])
  expect(event.kind).toBe(1059)
  expect(event.tags).toEqual([['p', bob.pubkey]])
  expect(authPubkey).toBe(domain.bridgePubkey)

  const { seal, rumor } = openWrap(event, bob.sk)
  expect(seal.pubkey).toBe(domain.bridgePubkey)
  expect(rumor.pubkey).toBe(domain.bridgePubkey)
  expect(rumor.kind).toBe(1301)
  expect(rumor.tags).toEqual([
    ['email-id', expect.stringMatching(/^[0-9a-f]{64}$/)],
    ['mail-from', 'alice@sender.example'],
    ['from', 'alice@sender.example'],
    ['subject', 'Hello'],
  ])
  expect(rumor.content).toMatch(
    /^Return-Path: <alice@sender\.example>\r\nReceived-SPF:[\s\S]+?\r\nAuthentication-Results: mx\.example\.org;[\s\S]+?\r\nReceived: from .+\r\n\tby mx\.example\.org with ESMTP id \w+;\r\n\t.+ \+0000\r\n/,
  )
  expect(rumor.content.endsWith(MESSAGE)).toBe(true)
})

test('a private address is delivered like a public one', async () => {
  const { repo, network, admin, bob, send } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [bob.pubkey],
    createdBy: admin.pubkey,
    private: true,
  })

  const info = await send(['shop@example.com'])

  expect(info.rejected).toEqual([])
  expect(openWrap(network.published[0].event, bob.sk).rumor.kind).toBe(1301)
})

test('a disabled address takes the mail and drops it, answered like a delivery', async () => {
  const { repo, network, admin, bob, send } = await setup()
  // No inbox relays: a disabled address does not need any.
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [carol.pubkey],
    createdBy: admin.pubkey,
    enabled: false,
  })

  const dropped = await send(['shop@example.com'])
  const mixed = await send(['shop@example.com', 'bob@example.com'])

  expect(dropped.rejected).toEqual([])
  expect(dropped.response).toMatch(/Delivered over Nostr/)
  expect(mixed.response).toMatch(/Delivered over Nostr/)
  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([bob.pubkey])
})

test('an address counts the mail delivered to it, and the mail it drops while disabled', async () => {
  const { repo, admin, bob, send } = await setup()

  await send(['bob@example.com'])
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'bob',
    pubkeys: [bob.pubkey],
    createdBy: admin.pubkey,
    enabled: false,
  })
  await send(['bob@example.com'])
  await send(['bob@example.com'])

  expect(await repo.findAddress('example.com', 'bob')).toMatchObject({
    receivedCount: 1,
    blockedCount: 2,
    sentCount: 0,
  })
})

test('mail from a sender an address blocks is taken and dropped, and still reaches the other recipients', async () => {
  const { repo, network, admin, send } = await setup()
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'carol',
    pubkeys: [carol.pubkey],
    createdBy: admin.pubkey,
  })
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])
  await repo.blockSender('example.com', 'bob', 'alice@sender.example')

  const dropped = await send(['bob@example.com'])
  const mixed = await send(['bob@example.com', 'carol@example.com'])

  expect(dropped.response).toMatch(/Delivered over Nostr/)
  expect(mixed.rejected).toEqual([])
  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([carol.pubkey])
  expect(await repo.findAddress('example.com', 'bob')).toMatchObject({ receivedCount: 0, blockedCount: 2 })
  expect(await repo.findAddress('example.com', 'carol')).toMatchObject({ receivedCount: 1, blockedCount: 0 })
})

test('a blocked domain covers its subdomains, and a sender is known by its From field and its envelope', async () => {
  const { repo, network, send } = await setup()
  const fromSubdomain = MESSAGE.replace('alice@sender.example', 'news@mail.list.example')

  await repo.blockSender('example.com', 'bob', 'list.example')
  await send(['bob@example.com'], fromSubdomain)
  await repo.unblockSender('example.com', 'bob', 'list.example')
  await repo.blockSender('example.com', 'bob', 'sender.example')
  await send(['bob@example.com'], fromSubdomain)
  await repo.unblockSender('example.com', 'bob', 'sender.example')
  await send(['bob@example.com'], fromSubdomain)

  expect(network.published).toHaveLength(1)
  expect(await repo.findAddress('example.com', 'bob')).toMatchObject({ receivedCount: 1, blockedCount: 2 })
})

test('a key behind an address that blocks the sender still gets the mail through another address', async () => {
  const { repo, network, admin, bob, send } = await setup()
  await repo.putAddress({ domain: 'example.com', localPart: 'shop', pubkeys: [bob.pubkey], createdBy: admin.pubkey })
  await repo.blockSender('example.com', 'bob', 'sender.example')

  await send(['bob@example.com', 'shop@example.com', 'shop@example.com'])

  expect(network.published).toHaveLength(1)
  expect(await repo.findAddress('example.com', 'shop')).toMatchObject({ receivedCount: 1, blockedCount: 0 })
  expect(await repo.findAddress('example.com', 'bob')).toMatchObject({ receivedCount: 0, blockedCount: 1 })
})

test('any npub address of a shared domain is delivered without being declared', async () => {
  const { repo, network, send } = await setup()
  await repo.setShared('example.com', 'everyone')
  const carol = signer()
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])

  await send([`${npubEncode(carol.pubkey)}@example.com`])

  expect(openWrap(network.published[0].event, carol.sk).rumor.kind).toBe(1301)
})

test('a domain shared with the allowlist delivers to the npub addresses of its keys and refuses the others', async () => {
  const { repo, network, send } = await setup()
  await repo.setShared('example.com', 'allowlist')
  const [carol, stranger] = [signer(), signer()]
  for (const key of [carol, stranger]) network.inboxRelays.set(key.pubkey, ['wss://inbox.example/'])
  repo.listedKeys.add(carol.pubkey)

  await expect(send([`${npubEncode(stranger.pubkey)}@example.com`])).rejects.toMatchObject({ responseCode: 550 })
  await send([`${npubEncode(carol.pubkey)}@example.com`])

  expect(network.published.map(({ event }) => event.tags)).toEqual([[['p', carol.pubkey]]])
})

test('a domain that is not shared refuses the npubs without a public address, admins and private ones included', async () => {
  const { repo, network, admin, bob, send } = await setup()
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [carol.pubkey],
    createdBy: admin.pubkey,
    private: true,
  })
  await repo.setCatchAll('example.com', admin.pubkey)
  for (const key of [signer(), admin, carol]) {
    network.inboxRelays.set(key.pubkey, ['wss://inbox.example/'])
    await expect(send([`${npubEncode(key.pubkey)}@example.com`])).rejects.toMatchObject({ responseCode: 550 })
  }

  await send([`${npubEncode(bob.pubkey)}@example.com`])

  expect(network.published.map(({ event }) => event.tags)).toEqual([[['p', bob.pubkey]]])
})

test('a catch-all domain creates the address it does not know for the key of its catch-all, private', async () => {
  const { repo, network, bob, send } = await setup()
  await repo.setCatchAll('example.com', bob.pubkey)

  const info = await send(['Bob+News@example.com', 'shop@example.com'])

  expect(info.rejected).toEqual([])
  expect(await repo.findAddress('example.com', 'bob+news')).toMatchObject({
    pubkeys: [bob.pubkey],
    createdBy: bob.pubkey,
    private: true,
    receivedCount: 1,
  })
  expect((await repo.findAddress('example.com', 'shop'))?.pubkeys).toEqual([bob.pubkey])
  expect(network.published).toHaveLength(1)
  expect(openWrap(network.published[0].event, bob.sk).rumor.kind).toBe(1301)
})

test('a catch-all creates no address past the quota of its domain', async () => {
  const { repo, bob, send, settings } = await setup()
  await repo.setCatchAll('example.com', bob.pubkey)
  await settings.update({ quotas: { addressesPerHour: 1 } })

  await send(['shop@example.com'])
  await expect(send(['news@example.com'])).rejects.toMatchObject({ responseCode: 550 })

  expect(await repo.findAddress('example.com', 'news')).toBeNull()
  expect(repo.quotaUsage.map(({ quota, subject }) => [quota, subject])).toEqual([['addressesPerHour', 'example.com']])
})

test('a catch-all creates the address once a message to it is delivered, not when it is only named', async () => {
  const { repo, network, authDns, port, bob, send } = await setup()
  await repo.setCatchAll('example.com', bob.pubkey)

  const named = await converse(port, [
    'EHLO client.example',
    'MAIL FROM:<alice@sender.example>',
    'RCPT TO:<shop@example.com>',
    'QUIT',
  ])
  network.down.add('wss://inbox.bob.example/')
  await expect(send(['news@example.com'])).rejects.toMatchObject({ responseCode: 451 })
  network.down.clear()
  forgedSender(authDns, 'v=DMARC1; p=reject')
  await expect(send(['promo@example.com'])).rejects.toMatchObject({ responseCode: 550 })

  expect(named[3]).toMatch(/^250 /)
  expect((await repo.listAddresses('example.com')).map((address) => address.localPart)).toEqual(['bob'])
  expect(repo.quotaUsage).toEqual([])
})

test('a catch-all does not take a disabled address back', async () => {
  const { repo, network, bob, send } = await setup()
  await repo.setCatchAll('example.com', bob.pubkey)
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [bob.pubkey],
    createdBy: bob.pubkey,
    enabled: false,
  })

  await send(['shop@example.com'])

  expect(network.published).toEqual([])
  expect((await repo.findAddress('example.com', 'shop'))?.enabled).toBe(false)
})

test('a catch-all creates no deleted, reserved or shared address', async () => {
  const { repo, bob, send } = await setup()
  await repo.setCatchAll('example.com', bob.pubkey)
  await repo.putAddress({ domain: 'example.com', localPart: 'shop', pubkeys: [bob.pubkey], createdBy: bob.pubkey })
  await repo.deleteAddress('example.com', 'shop')

  for (const address of ['shop@example.com', '_smtp@example.com', 'npub1typo@example.com']) {
    await expect(send([address]), address).rejects.toMatchObject({ responseCode: 550 })
  }
  await repo.setShared('example.com', 'everyone')
  await expect(send(['zoe@example.com'])).rejects.toMatchObject({ responseCode: 550 })
  expect((await repo.listAddresses('example.com')).map((address) => address.localPart)).toEqual(['bob'])
})

test.each([
  'nobody@example.com',
  'bob+news@example.com',
  '_smtp@example.com',
  'bob@unknown.example',
  'bob@removed.example',
  'abuse@unknown.example',
  'postmaster@unknown.example',
  'postmaster@removed.example',
])('%s is refused with 550', async (address) => {
  const { repo, send } = await setup()
  await connectDomain(repo, 'removed.example')
  await repo.deleteDomain('removed.example')

  await expect(send([address])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 550 })
})

test('the known recipients still get the message when others are refused', async () => {
  const { network, send } = await setup()

  const info = await send(['bob@example.com', 'nobody@example.com'])

  expect(info.accepted).toEqual(['bob@example.com'])
  expect(info.rejected).toEqual(['nobody@example.com'])
  expect(network.published).toHaveLength(1)
})

test('abuse@ of a domain removed since reaches the admins under the server key', async () => {
  const { repo, network, blobs, admin, serverKey, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])
  await repo.deleteDomain('example.com')

  await send(['abuse@example.com'], largeMessage(MAX_INLINE_RUMOR_BYTES))

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey])
  expect(openWrap(network.published[0].event, admin.sk).seal.pubkey).toBe(serverKey.pubkey)
  expect(network.published[0].authPubkey).toBe(serverKey.pubkey)
  expect([...blobs.uploads[0].servers.keys()]).toContain(SERVER_BLOSSOM)
  expect(blobs.uploads[0].authPubkey).toBe(serverKey.pubkey)
  expect(repo.abuseReports.map(({ report }) => report.domain)).toEqual(['example.com'])
  await expect(send(['bob@example.com'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 550 })
})

test('abuse@ of the server itself reaches the admins under the server key', async () => {
  const { repo, network, admin, serverKey, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['abuse@MX.example.org'])

  expect(openWrap(network.published[0].event, admin.sk).seal.pubkey).toBe(serverKey.pubkey)
  expect(repo.abuseReports.map(({ report }) => report.domain)).toEqual(['mx.example.org'])
  await expect(send(['bob@mx.example.org'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 550 })
})

test('a recipient without inbox relays is deferred with 450, and the key is logged', async () => {
  const info = vi.fn()
  const { network, bob, send } = await setup({ logger: { info, error() {} } })
  network.inboxRelays.delete(bob.pubkey)

  await expect(send(['bob@example.com'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 450 })
  expect(info).toHaveBeenCalledWith(
    { session: expect.any(String), pubkeys: [bob.pubkey] },
    'Deferred an email to keys without inbox relays',
  )
})

test('a message to an address with several pubkeys is wrapped to each of them', async () => {
  const { repo, network, admin, bob, send } = await setup()
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'team',
    pubkeys: [bob.pubkey, carol.pubkey],
    createdBy: admin.pubkey,
  })
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])

  const info = await send(['team@example.com'])

  expect(info.rejected).toEqual([])
  expect(network.published.map((entry) => entry.relays)).toEqual([
    ['wss://inbox.bob.example/'],
    ['wss://inbox.carol.example/'],
  ])
  expect(openWrap(network.published[0].event, bob.sk).rumor.kind).toBe(1301)
  expect(openWrap(network.published[1].event, carol.sk).rumor.kind).toBe(1301)
})

test('an address with several pubkeys reaches those with inbox relays, and is deferred while none has any', async () => {
  const { repo, network, admin, bob, send } = await setup()
  const team = { domain: 'example.com', createdBy: admin.pubkey }
  await repo.putAddress({ ...team, localPart: 'team', pubkeys: [signer().pubkey, bob.pubkey] })
  await repo.putAddress({ ...team, localPart: 'new', pubkeys: [signer().pubkey, signer().pubkey] })

  await send(['team@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([bob.pubkey])
  await expect(send(['new@example.com'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 450 })
})

test('the message is deferred with 451 when no relay takes it', async () => {
  const { network, send } = await setup()
  network.down.add('wss://inbox.bob.example/')

  await expect(send(['bob@example.com'])).rejects.toMatchObject({ code: 'EMESSAGE', responseCode: 451 })
})

test('the message is refused with 550 when every relay refuses it for good, and the reasons are logged', async () => {
  const info = vi.fn()
  const { network, bob, send } = await setup({ logger: { info, error: vi.fn() } })
  const [paid, closed] = ['wss://paid.example/', 'wss://closed.example/']
  network.inboxRelays.set(bob.pubkey, [paid, closed])
  network.refusing.set(paid, 'restricted: pay for access')
  network.refusing.set(closed, 'blocked: not on the list')

  await expect(send(['bob@example.com'])).rejects.toMatchObject({
    code: 'EMESSAGE',
    responseCode: 550,
    response: '550 5.2.1 The Nostr relays of a recipient refuse its mail',
  })
  expect(info).toHaveBeenCalledWith(
    expect.objectContaining({
      pubkey: bob.pubkey,
      refused: [
        { relay: paid, reason: 'restricted: pay for access' },
        { relay: closed, reason: 'blocked: not on the list' },
      ],
    }),
    'No relay of a recipient key took an email',
  )
})

test('the message is deferred with 451 while one relay may still take it', async () => {
  const { network, bob, send } = await setup()
  const [paid, other] = ['wss://paid.example/', 'wss://other.example/']
  network.inboxRelays.set(bob.pubkey, [paid, other])
  network.refusing.set(paid, 'restricted: pay for access')

  network.down.add(other)
  await expect(send(['bob@example.com'])).rejects.toMatchObject({ responseCode: 451 })

  network.down.clear()
  network.refusing.set(other, 'rate-limited: slow down')
  await expect(send(['bob@example.com'])).rejects.toMatchObject({ responseCode: 451 })

  network.refusing.delete(other)
  await send(['bob@example.com'])
})

test('relays that refuse for good fail an address only when they are those of all its keys', async () => {
  const { repo, network, admin, bob, send } = await setup()
  const carol = signer()
  const byAdmin = { domain: 'example.com', createdBy: admin.pubkey }
  await repo.putAddress({ ...byAdmin, localPart: 'carol', pubkeys: [carol.pubkey] })
  await repo.putAddress({ ...byAdmin, localPart: 'team', pubkeys: [carol.pubkey, bob.pubkey] })
  network.inboxRelays.set(carol.pubkey, ['wss://paid.example/'])
  network.refusing.set('wss://paid.example/', 'restricted: pay for access')

  await send(['team@example.com'])
  await expect(send(['bob@example.com', 'carol@example.com'])).rejects.toMatchObject({ responseCode: 550 })
})

test('a retry goes to the recipients that miss the message, and notifies nobody twice', async () => {
  const network = new FakeRelayNetwork()
  const push = pushes(network)
  const { repo, blobs, bob, send } = await setup({ network, notify: push.notify })
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'carol',
    pubkeys: [carol.pubkey],
    createdBy: carol.pubkey,
  })
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])
  network.down.add('wss://inbox.carol.example/')
  const both = ['bob@example.com', 'carol@example.com']
  const raw = largeMessage(MAX_INLINE_RUMOR_BYTES)

  await expect(send(both, raw)).rejects.toMatchObject({ responseCode: 451 })
  await expect(send(both, raw)).rejects.toMatchObject({ responseCode: 451 })
  await send(['bob@example.com'], raw)
  network.down.clear()
  await send(both, raw)

  expect(network.published.map(({ event }) => event.tags[0][1])).toEqual([
    bob.pubkey,
    carol.pubkey,
    carol.pubkey,
    carol.pubkey,
  ])
  expect(push.notices.map(({ notice }) => notice.recipientPubkey)).toEqual([bob.pubkey, carol.pubkey])
  expect(blobs.uploads).toHaveLength(3)
  expect((await repo.findAddress('example.com', 'carol'))?.receivedCount).toBe(1)
})

test('a body in another charset reaches the rumor and the blob as UTF-8 text', async () => {
  const { network, blobs, bob, send } = await setup()
  const latin1 = (text: string) =>
    Buffer.from(`From: a@sender.example\r\nContent-Type: text/plain; charset=iso-8859-1\r\n\r\n${text}`, 'latin1')
  const decoded = (mime: string) => Buffer.from(mime.split('\r\n\r\n')[1], 'base64').toString('latin1')

  await send(['bob@example.com'], latin1('été\r\n'))
  await send(['bob@example.com'], latin1('été\r\n'.repeat(MAX_INLINE_RUMOR_BYTES / 4)))

  const [inline, large] = network.published.map(({ event }) => openWrap(event, bob.sk).rumor)
  expect(inline.content).toContain('\r\nContent-Transfer-Encoding: base64\r\n')
  expect(decoded(inline.content)).toBe('été\r\n')
  expect(decoded(decryptBlob(blobs.uploads[0].blob.bytes, large))).toBe('été\r\n'.repeat(MAX_INLINE_RUMOR_BYTES / 4))
})

test('each recipient gets a wrap sealed by the key of its own domain', async () => {
  const { repo, network, domain, bob, send } = await setup()
  const other = await connectDomain(repo, 'other.example')
  const dave = signer()
  await repo.putAddress({
    domain: 'other.example',
    localPart: 'dave',
    pubkeys: [dave.pubkey],
    createdBy: dave.pubkey,
  })
  network.inboxRelays.set(dave.pubkey, ['wss://inbox.dave.example/'])

  await send(['bob@example.com', 'dave@other.example'])

  const toBob = openWrap(
    network.published.find((entry) => entry.event.tags[0][1] === bob.pubkey)?.event ?? fail(),
    bob.sk,
  )
  const toDave = openWrap(
    network.published.find((entry) => entry.event.tags[0][1] === dave.pubkey)?.event ?? fail(),
    dave.sk,
  )
  expect(toBob.seal.pubkey).toBe(domain.bridgePubkey)
  expect(toDave.seal.pubkey).toBe(other.bridgePubkey)
  expect(toDave.rumor.tags[0]).toEqual(toBob.rumor.tags[0])
})

test('two addresses of the same pubkey get a single wrap', async () => {
  const { network, bob, send } = await setup()

  await send(['bob@example.com', `${npubEncode(bob.pubkey)}@example.com`])

  expect(network.published).toHaveLength(1)
})

test('abuse@ reaches every admin under the domain key', async () => {
  const [first, second] = [signer(), signer()]
  const { network, domain, send } = await setup({ admins: [first, second] })
  network.inboxRelays.set(first.pubkey, ['wss://inbox.first.example/'])
  network.inboxRelays.set(second.pubkey, ['wss://inbox.second.example/'])

  await send(['abuse@example.com'])

  expect(network.published.map((entry) => entry.relays)).toEqual([
    ['wss://inbox.first.example/'],
    ['wss://inbox.second.example/'],
  ])
  expect(openWrap(network.published[0].event, first.sk).seal.pubkey).toBe(domain.bridgePubkey)
  expect(openWrap(network.published[1].event, second.sk).rumor.kind).toBe(1301)
})

test('a declared abuse@ reaches its pubkey too, and each pubkey once', async () => {
  const { repo, network, admin, bob, send } = await setup()
  await repo.putAddress({ domain: 'example.com', localPart: 'abuse', pubkeys: [bob.pubkey], createdBy: admin.pubkey })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['abuse@example.com', 'bob@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([bob.pubkey, admin.pubkey])
})

test('a disabled abuse@ still reaches the admins, but not its own pubkey', async () => {
  const { repo, network, admin, bob, send } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'abuse',
    pubkeys: [bob.pubkey],
    createdBy: admin.pubkey,
    enabled: false,
  })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['abuse@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey])
})

test('abuse@ goes on to the pubkeys with inbox relays and is kept anyway', async () => {
  const [first, second] = [signer(), signer()]
  const { repo, network, send } = await setup({ admins: [first, second] })
  network.inboxRelays.set(second.pubkey, ['wss://inbox.second.example/'])

  await send(['abuse@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([second.pubkey])
  expect(repo.abuseReports).toHaveLength(1)
})

test.each([
  ['nobody it reaches has inbox relays', [signer()]],
  ['the server has no admin', []],
])('abuse@ is taken even when %s', async (_, admins) => {
  const { repo, network, send } = await setup({ admins })

  const info = await send(['abuse@example.com'])

  expect(info.response).toMatch(/Kept on this server/)
  expect(network.published).toEqual([])
  expect(repo.abuseReports).toHaveLength(1)
})

test('postmaster@ reaches the admins and the keys it is declared to', async () => {
  const { repo, network, admin, domain, bob, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['Postmaster@Example.com'])
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'postmaster',
    pubkeys: [bob.pubkey],
    createdBy: admin.pubkey,
  })
  await send(['postmaster@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey, bob.pubkey, admin.pubkey])
  expect(openWrap(network.published[0].event, admin.sk).seal.pubkey).toBe(domain.bridgePubkey)
  expect(repo.abuseReports).toEqual([])
})

test('a disabled postmaster@ still reaches the admins, but not its own pubkey', async () => {
  const { repo, network, admin, bob, send } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'postmaster',
    pubkeys: [bob.pubkey],
    createdBy: admin.pubkey,
    enabled: false,
  })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['postmaster@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey])
})

test('postmaster@ waits for inbox relays like other mail', async () => {
  const { send } = await setup()

  await expect(send(['postmaster@example.com'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 450 })
})

test.each(['postmaster@example.com', 'postmaster@mx.example.org'])(
  '%s is refused with 550 while the server has no admin',
  async (address) => {
    const { send } = await setup({ admins: [] })

    await expect(send([address])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 550 })
  },
)

test('postmaster@ of the server reaches the admins under the server key', async () => {
  const { network, admin, serverKey, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['postmaster@MX.example.org'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey])
  expect(openWrap(network.published[0].event, admin.sk).seal.pubkey).toBe(serverKey.pubkey)
})

test('a catch-all does not create postmaster@, which exists anyway', async () => {
  const { repo, network, admin, send } = await setup()
  await repo.setCatchAll('example.com', admin.pubkey)
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['postmaster@example.com'])

  expect(network.published.map((entry) => entry.event.tags[0][1])).toEqual([admin.pubkey])
  expect((await repo.listAddresses('example.com')).map((address) => address.localPart)).toEqual(['bob'])
})

test('a message to abuse@ is kept on the server with its From and Subject decoded', async () => {
  const { repo, network, admin, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])
  const raw = MESSAGE.replace('Subject: Hello', 'Subject: =?UTF-8?Q?Spam_re=C3=A7u?=')

  await send(['abuse@example.com'], raw)
  await send(['bob@example.com'])

  expect(repo.abuseReports).toHaveLength(1)
  const [{ report, message }] = repo.abuseReports
  expect(report).toMatchObject({
    domain: 'example.com',
    mailFrom: 'alice@sender.example',
    from: 'Alice <alice@sender.example>',
    subject: 'Spam reçu',
    size: message.length,
  })
  expect(message.toString()).toMatch(/^Return-Path: <alice@sender\.example>\r\n/)
  expect(message.toString().endsWith(raw)).toBe(true)
})

test('an abuse report is kept while the relays refuse it, and once when the sender retries', async () => {
  const { repo, network, admin, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])
  network.down.add('wss://inbox.admin.example/')

  await expect(send(['abuse@example.com'])).rejects.toMatchObject({ responseCode: 451 })
  expect(repo.abuseReports).toHaveLength(1)

  network.down.clear()
  await send(['abuse@example.com'])

  expect(repo.abuseReports).toHaveLength(1)
})

test('an abuse report is accepted when the relays refuse it for good', async () => {
  const { repo, network, admin, send } = await setup()
  network.inboxRelays.set(admin.pubkey, ['wss://paid.example/'])
  network.refusing.set('wss://paid.example/', 'restricted: pay for access')

  await send(['abuse@example.com'])

  expect(repo.abuseReports).toHaveLength(1)
})

test('a database failure defers the recipient with 451', async () => {
  const { repo, send } = await setup()
  repo.fail = true

  await expect(send(['bob@example.com'])).rejects.toMatchObject({ code: 'EENVELOPE', responseCode: 451 })
})

test('a message above the inline limit is stored on Blossom and referenced from the rumor, with its From and subject', async () => {
  const { network, blobs, domain, bob, send } = await setup()
  network.blossomServers.set(bob.pubkey, ['https://blossom.bob.example', DOMAIN_SERVER])
  const raw = largeMessage(MAX_INLINE_RUMOR_BYTES).replace('alice@sender.example>', 'alice@header.example>')

  await send(['bob@example.com'], raw)

  expect(blobs.uploads).toHaveLength(1)
  const [{ servers, blob, authPubkey }] = blobs.uploads
  expect(domain.blossomServers).toEqual([DOMAIN_SERVER])
  expect(servers).toEqual(
    new Map([
      ['https://blossom.bob.example', [bob.pubkey]],
      [DOMAIN_SERVER, [bob.pubkey]],
    ]),
  )
  expect(authPubkey).toBe(domain.bridgePubkey)

  const { rumor } = openWrap(network.published[0].event, bob.sk)
  expect(rumor.content).toBe('')
  expect(rumor.tags.slice(1)).toEqual([
    ['mail-from', 'alice@sender.example'],
    ['from', 'alice@header.example'],
    ['subject', 'Hello'],
    ['x', blob.sha256],
    ['encryption-algorithm', 'aes-gcm'],
    ['decryption-key', blob.key],
    ['decryption-nonce', blob.nonce],
  ])

  const mime = decryptBlob(blob.bytes, rumor)
  expect(mime).toMatch(/^Return-Path: <alice@sender\.example>\r\nReceived-SPF: /)
  expect(mime.endsWith(raw)).toBe(true)
})

test('every recipient references the same blob', async () => {
  const { repo, network, blobs, bob, send } = await setup()
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'carol',
    pubkeys: [carol.pubkey],
    createdBy: carol.pubkey,
  })
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])

  await send(['bob@example.com', 'carol@example.com'], largeMessage(MAX_INLINE_RUMOR_BYTES))

  expect(blobs.uploads).toHaveLength(1)
  const tagsOf = (secretKey: Uint8Array, pubkey: string) =>
    openWrap(network.published.find((entry) => entry.event.tags[0][1] === pubkey)?.event ?? fail(), secretKey).rumor
      .tags
  expect(tagsOf(carol.sk, carol.pubkey)).toEqual(tagsOf(bob.sk, bob.pubkey))
})

test('a blob goes to the inbox servers of each recipient, pinned for those that list them', async () => {
  const { repo, network, blobs, bob, send } = await setup()
  const carol = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'carol',
    pubkeys: [carol.pubkey],
    createdBy: carol.pubkey,
  })
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])
  network.blossomServers.set(bob.pubkey, ['https://blossom.bob.example'])
  network.inboxServers.set(bob.pubkey, ['https://inbox.shared.example'])
  network.inboxServers.set(carol.pubkey, ['https://inbox.shared.example', 'https://inbox.carol.example'])

  await send(['bob@example.com', 'carol@example.com'], largeMessage(MAX_INLINE_RUMOR_BYTES))

  expect(blobs.uploads).toHaveLength(1)
  expect(blobs.uploads[0].servers).toEqual(
    new Map([
      ['https://inbox.shared.example', [bob.pubkey, carol.pubkey]],
      ['https://inbox.carol.example', [carol.pubkey]],
      [DOMAIN_SERVER, []],
    ]),
  )
})

test('a message under the inline limit does not touch Blossom', async () => {
  const { blobs, send } = await setup()

  await send(['bob@example.com'])

  expect(blobs.uploads).toHaveLength(0)
})

test('a message of many short lines goes to Blossom before relays refuse its wrap', async () => {
  const { network, blobs, send } = await setup()

  await send(['bob@example.com'], MESSAGE + 'yyy\r\n'.repeat(4800))

  expect(blobs.uploads).toHaveLength(1)
  expect(jsonBytes(network.published[0].event)).toBeLessThanOrEqual(STRFRY_MAX_EVENT_BYTES)
})

test('the message is deferred with 451 when no Blossom server stores it', async () => {
  const { network, blobs, send } = await setup()
  blobs.down.add(DOMAIN_SERVER)

  await expect(send(['bob@example.com'], largeMessage(MAX_INLINE_RUMOR_BYTES))).rejects.toMatchObject({
    code: 'EMESSAGE',
    responseCode: 451,
  })
  expect(network.published).toHaveLength(0)
})

test('a message over the size limit is refused with 552 after DATA', async () => {
  const { network, blobs, port } = await setup()
  const line = 'x'.repeat(76)
  const body = Array.from({ length: Math.ceil(MAX_RECEIVED_MESSAGE_BYTES / line.length) + 1 }, () => line).join('\r\n')

  const replies = await converse(port, [
    'EHLO client.example',
    'MAIL FROM:<alice@sender.example>',
    'RCPT TO:<bob@example.com>',
    'DATA',
    `Subject: Big\r\n\r\n${body}\r\n.`,
    'QUIT',
  ])

  expect(replies[4]).toMatch(/^354 /)
  expect(replies[5]).toMatch(/^552 /)
  expect(network.published).toHaveLength(0)
  expect(blobs.uploads).toHaveLength(0)
})

test('STARTTLS is offered only with a certificate', async () => {
  const plain = await setup()
  const secured = await setup({ tls: await readFixtureTls('a') })

  const [, plainEhlo] = await converse(plain.port, ['EHLO client.example', 'QUIT'])
  const [, securedEhlo] = await converse(secured.port, ['EHLO client.example', 'QUIT'])

  expect(plainEhlo).not.toMatch(/STARTTLS/)
  expect(securedEhlo).toMatch(/^250[- ]STARTTLS\r$/m)
})

test('a message sent over STARTTLS is delivered and traced as ESMTPS', async () => {
  const { network, bob, port } = await setup({ tls: await readFixtureTls('a') })
  const transport = nodemailer.createTransport({
    host: '127.0.0.1',
    port,
    secure: false,
    requireTLS: true,
    tls: { rejectUnauthorized: false },
  })
  cleanups.push(async () => transport.close())

  await transport.sendMail({ envelope: { from: 'alice@sender.example', to: ['bob@example.com'] }, raw: MESSAGE })

  const [{ event }] = network.published
  const { rumor } = openWrap(event, bob.sk)
  expect(rumor.content).toMatch(/\tby mx\.example\.org with ESMTPS id /)
})

test('SPF, DKIM and DMARC results are added above the Received line', async () => {
  const { network, authDns, bob, send } = await setup()
  const { raw } = await authenticSender(authDns, 'v=DMARC1; p=reject')

  await send(['bob@example.com'], raw)

  const { content } = openWrap(network.published[0].event, bob.sk).rumor
  expect(content).toMatch(/^Return-Path: <alice@sender\.example>\r\nReceived-SPF: pass /)
  const results = content.slice(content.indexOf('Authentication-Results: '), content.indexOf('Received: from'))
  expect(results).toMatch(/^Authentication-Results: mx\.example\.org;/)
  expect(results).toMatch(/dkim=pass header\.i=@sender\.example header\.s=mail/)
  expect(results).toMatch(/spf=pass .+ smtp\.mailfrom=alice@sender\.example/)
  expect(results).toMatch(/dmarc=pass \(p=REJECT/)
  expect(content.endsWith(raw)).toBe(true)
})

test('a message failing DMARC under p=reject is refused with 550', async () => {
  const { network, authDns, send } = await setup()
  forgedSender(authDns, 'v=DMARC1; p=reject')

  await expect(send(['bob@example.com'])).rejects.toMatchObject({
    code: 'EMESSAGE',
    responseCode: 550,
    response: expect.stringMatching(/^550 5\.7\.1 The DMARC policy of sender\.example rejects this message/),
  })
  expect(network.published).toHaveLength(0)
})

test('a message failing DMARC under p=reject while SPF times out is deferred with 451', async () => {
  const { network, authDns, send } = await setup()
  forgedSender(authDns, 'v=DMARC1; p=reject')
  authDns.timingOut.add('sender.example')

  await expect(send(['bob@example.com'])).rejects.toMatchObject({
    code: 'EMESSAGE',
    responseCode: 451,
    response: expect.stringMatching(/^451 4\.7\.0 The DMARC policy of sender\.example could not be checked/),
  })
  expect(network.published).toHaveLength(0)
})

test.each(['p=quarantine', 'p=none', 'p=reject; t=y'])(
  'a message failing DMARC under %s is delivered with its results',
  async (policy) => {
    const { network, authDns, bob, send } = await setup()
    forgedSender(authDns, `v=DMARC1; ${policy}`)

    await send(['bob@example.com'])

    const { content } = openWrap(network.published[0].event, bob.sk).rumor
    expect(content).toMatch(/spf=fail /)
    expect(content).toMatch(/dmarc=fail /)
  },
)

test('results that came with the message under the name of the server are removed', async () => {
  const { network, bob, send } = await setup()
  const forged = 'Authentication-Results: mx.example.org;\r\n dkim=pass header.d=bank.example\r\n'
  const relayed = 'Authentication-Results: relay.example; spf=pass smtp.mailfrom=sender.example\r\n'

  await send(['bob@example.com'], forged + relayed + MESSAGE)

  const { content } = openWrap(network.published[0].event, bob.sk).rumor
  expect(content.match(/^Authentication-Results: mx\.example\.org;/gm)).toHaveLength(1)
  expect(content).not.toContain('bank.example')
  expect(content.endsWith(relayed + MESSAGE)).toBe(true)
})

// sender.example lets 127.0.0.1 send and signs MESSAGE with its DKIM key.
async function authenticSender(authDns: FakeAuthDns, dmarc: string): Promise<{ raw: string }> {
  const { publicKey, privateKey } = await generateDkimKeyPair()
  authDns.txtRecords.set('sender.example', ['v=spf1 ip4:127.0.0.1 -all'])
  authDns.txtRecords.set('mail._domainkey.sender.example', [`v=DKIM1; k=rsa; p=${publicKey}`])
  authDns.txtRecords.set('_dmarc.sender.example', [dmarc])

  const { signatures } = await dkimSign(MESSAGE, {
    signatureData: [{ signingDomain: 'sender.example', selector: 'mail', privateKey }],
  })
  return { raw: signatures + MESSAGE }
}

// sender.example does not let 127.0.0.1 send and MESSAGE carries no signature.
function forgedSender(authDns: FakeAuthDns, dmarc: string): void {
  authDns.txtRecords.set('sender.example', ['v=spf1 ip4:192.0.2.1 -all'])
  authDns.txtRecords.set('_dmarc.sender.example', [dmarc])
}

function largeMessage(bytes: number): string {
  const line = 'y'.repeat(76)
  const lines = Array.from({ length: Math.ceil(bytes / line.length) }, () => line)
  return [MESSAGE.split('\r\n\r\n')[0], '', ...lines, ''].join('\r\n')
}

// The client side of Nostr Mail large MIME.
function decryptBlob(bytes: Buffer, rumor: NostrEvent): string {
  const tag = (name: string) => Buffer.from(rumor.tags.find((entry) => entry[0] === name)?.[1] ?? '', 'base64')
  const decipher = createDecipheriv('aes-256-gcm', tag('decryption-key'), tag('decryption-nonce'))
  decipher.setAuthTag(bytes.subarray(-16))
  return Buffer.concat([decipher.update(bytes.subarray(0, -16)), decipher.final()]).toString('utf8')
}

// Sends each command once the previous reply is complete and returns every reply, greeting first.
test('a client a blocklist lists is refused with 554, unless it writes to abuse@ or postmaster@', async () => {
  const listed: DnsblCheck = async (_, zones) => (zones.includes('bl.example') ? 'bl.example' : null)
  const { network, admin, send, settings } = await setup({ dnsbl: listed })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['bob@example.com'])
  await settings.update({ dnsblZones: ['bl.example'] })
  const refused = send(['bob@example.com'])

  await expect(refused).rejects.toMatchObject({
    responseCode: 554,
    response: expect.stringMatching(
      /^554 5\.7\.1 Service unavailable; client host \[127\.0\.0\.1\] blocked using bl\.example/,
    ),
  })
  expect((await send(['abuse@example.com'])).rejected).toEqual([])
  expect((await send(['postmaster@example.com'])).rejected).toEqual([])
  expect(network.published).toHaveLength(3)
})

// Gives each subject its verdict, and keeps what it was asked.
function spamFilter(verdicts: Record<string, SpamVerdict | null>) {
  const checked: SpamEnvelope[] = []
  const check: SpamCheck = async (message, envelope) => {
    checked.push(envelope)
    const subject = /^Subject: (.*)$/m.exec(message.toString())?.[1] ?? ''
    const verdict = subject.trim() in verdicts ? verdicts[subject.trim()] : 'ham'
    return verdict && { verdict, score: 1 }
  }
  return { check, checked }
}

const withSubject = (subject: string, raw = MESSAGE) => raw.replace('Subject: Hello', `Subject: ${subject}`)

test('the spam filter refuses spam with 550, defers with 451, and marks the suspicious mail', async () => {
  const filter = spamFilter({ Rejected: 'reject', Later: 'defer', Suspicious: 'spam' })
  const { network, bob, send } = await setup({ spamCheck: filter.check })

  await expect(send(['bob@example.com'], withSubject('Rejected'))).rejects.toMatchObject({
    responseCode: 550,
    response: expect.stringMatching(/^550 5\.7\.1 /),
  })
  await expect(send(['bob@example.com'], withSubject('Later'))).rejects.toMatchObject({ responseCode: 451 })
  await send(['bob@example.com'], withSubject('Suspicious'))
  await send(['bob@example.com'])

  const [marked, clean] = network.published.map((entry) => openWrap(entry.event, bob.sk).rumor.content)
  expect(marked).toMatch(/\r\nX-Spam: Yes\r\nReceived: from /)
  expect(clean).not.toMatch(/X-Spam/)
  expect(filter.checked[0]).toMatchObject({
    ip: '127.0.0.1',
    mailFrom: 'alice@sender.example',
    recipients: ['bob@example.com'],
    queueId: expect.any(String),
  })
})

test('an X-Spam field that came with the message is dropped once the filter checked it', async () => {
  const filter = spamFilter({ Unchecked: null })
  const { network, bob, send } = await setup({ spamCheck: filter.check })
  const forged = (subject: string) => `X-Spam: No\r\n${withSubject(subject)}`

  await send(['bob@example.com'], forged('Checked'))
  await send(['bob@example.com'], forged('Unchecked'))

  const [checked, unchecked] = network.published.map((entry) => openWrap(entry.event, bob.sk).rumor.content)
  expect(checked).not.toMatch(/X-Spam/)
  expect(unchecked).toMatch(/\r\nX-Spam: No\r\n/)
})

test('a complaint to abuse@ gets through the spam filter, marked as spam, with the other recipients', async () => {
  const filter = spamFilter({ Rejected: 'reject' })
  const { repo, network, admin, bob, send } = await setup({ spamCheck: filter.check })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['abuse@example.com', 'bob@example.com'], withSubject('Rejected'))

  expect(network.published).toHaveLength(2)
  expect(openWrap(network.published[1].event, bob.sk).rumor.content).toMatch(/\r\nX-Spam: Yes\r\n/)
  expect(repo.abuseReports).toHaveLength(1)
})

// Keeps each notice with whether its wrap was published already.
function pushes(network: FakeRelayNetwork) {
  const notices: { notice: PushNotice; publishedFirst: boolean }[] = []
  const notify: PushNotifier = async (notice) => {
    notices.push({ notice, publishedFirst: network.published.some(({ event }) => event.id === notice.wrap.id) })
  }
  return { notices, notify }
}

test('each recipient is notified of its wrap before the wrap is published', async () => {
  const network = new FakeRelayNetwork()
  const push = pushes(network)
  const { repo, admin, bob, send } = await setup({ network, notify: push.notify })
  const carol = signer()
  network.inboxRelays.set(carol.pubkey, ['wss://inbox.carol.example/'])
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'team',
    pubkeys: [bob.pubkey, carol.pubkey],
    createdBy: admin.pubkey,
  })

  await send(['team@example.com'])

  expect(network.published).toHaveLength(2)
  expect(push.notices).toHaveLength(2)
  for (const { notice, publishedFirst } of push.notices) {
    const published = network.published.find(({ event }) => event.id === notice.wrap.id) ?? fail()
    expect(publishedFirst).toBe(false)
    expect(notice.relays).toEqual(published.relays)
    expect(published.event.tags).toEqual([['p', notice.recipientPubkey]])
    expect(notice.email).toEqual({ from: { address: 'alice@sender.example', name: 'Alice' }, subject: 'Hello' })
  }
  expect(push.notices.map(({ notice }) => notice.recipientPubkey).sort()).toEqual([bob.pubkey, carol.pubkey].sort())
})

test('mail marked as spam, or dropped, notifies nobody', async () => {
  const network = new FakeRelayNetwork()
  const push = pushes(network)
  const filter = spamFilter({ Suspicious: 'spam' })
  const { repo, bob, send } = await setup({ network, spamCheck: filter.check, notify: push.notify })

  await send(['bob@example.com'], withSubject('Suspicious'))
  await repo.blockSender('example.com', 'bob', 'sender.example')
  await send(['bob@example.com'])

  expect(network.published).toHaveLength(1)
  expect(openWrap(network.published[0].event, bob.sk).rumor.tags).toContainEqual(['subject', 'Suspicious'])
  expect(push.notices).toEqual([])
})

test('mail to postmaster@ gets through the spam filter, marked as spam', async () => {
  const filter = spamFilter({ Rejected: 'reject', Later: 'defer' })
  const { network, admin, send } = await setup({ spamCheck: filter.check })
  network.inboxRelays.set(admin.pubkey, ['wss://inbox.admin.example/'])

  await send(['postmaster@example.com'], withSubject('Rejected'))
  await send(['postmaster@example.com'], withSubject('Later'))

  const delivered = network.published.map((entry) => openWrap(entry.event, admin.sk).rumor.content)
  expect(delivered).toHaveLength(2)
  for (const content of delivered) expect(content).toMatch(/\r\nX-Spam: Yes\r\n/)
})

test('mail that reaches nobody is not given to the spam filter', async () => {
  const filter = spamFilter({})
  const { repo, send } = await setup({ spamCheck: filter.check })
  await repo.blockSender('example.com', 'bob', 'sender.example')

  await send(['bob@example.com'])

  expect(filter.checked).toEqual([])
})

test('a client that names too many recipients it cannot have is let go', async () => {
  const { port } = await setup()
  const unknown = Array.from({ length: 21 }, (_, index) => `RCPT TO:<nobody${index}@example.com>`)

  const replies = await converse(port, ['EHLO client.example', 'MAIL FROM:<alice@sender.example>', ...unknown])

  expect(replies.slice(3, 23).every((reply) => reply.startsWith('550 '))).toBe(true)
  expect(replies[23]).toMatch(/^421 4\.7\.0 Too many refused recipients/)
})

test('a public address opens twenty connections at once at most, a private one has no limit', async () => {
  const { server } = await setup()
  const open = (id: string, remoteAddress = '192.0.2.7') =>
    new Promise<Error | null | undefined>((resolve) =>
      server.onConnect({ id, remoteAddress } as SMTPServerSession, (error) => resolve(error)),
    )

  for (let index = 0; index < 20; index++) expect(await open(`a${index}`)).toBeFalsy()
  const over = await open('a20')
  server.onClose({ id: 'a0', remoteAddress: '192.0.2.7' } as SMTPServerSession, () => {})
  const after = await open('a21')
  const others = await Promise.all([
    open('b', '198.51.100.1'),
    ...Array.from({ length: 30 }, () => open('c', '172.18.0.2')),
  ])

  expect(over).toMatchObject({ responseCode: 421, message: expect.stringMatching(/^4\.7\.0 Too many connections/) })
  expect(after).toBeFalsy()
  expect(others.every((error) => !error)).toBe(true)
})

test('a new size limit applies from the next connection', async () => {
  const { network, port, settings } = await setup()
  await settings.update({ maxReceivedMessageBytes: 128 * 1024 })
  const body = 'x'
    .repeat(76)
    .concat('\r\n')
    .repeat(Math.ceil((160 * 1024) / 78))

  const replies = await converse(port, [
    'EHLO client.example',
    'MAIL FROM:<alice@sender.example>',
    'RCPT TO:<bob@example.com>',
    'DATA',
    `Subject: Big\r\n\r\n${body}.`,
    'QUIT',
  ])

  expect(replies[1]).toContain('SIZE 131072')
  expect(replies[5]).toMatch(/^552 5\.3\.4 Messages are limited to 131072 bytes/)
  expect(network.published).toHaveLength(0)
})

test('a connection cut during a transaction leaves the server running', async () => {
  const info = vi.fn()
  const { port, send } = await setup({ logger: { info, error() {} } })
  const socket = connect(port, '127.0.0.1')
  const reply = replyReader(socket)
  await reply()
  socket.write('EHLO client.example\r\n')
  await reply()
  socket.write('MAIL FROM:<alice@sender.example>\r\n')
  await reply()

  socket.resetAndDestroy()

  await vi.waitFor(() => expect(info).toHaveBeenCalledWith({ code: 'ECONNRESET' }, 'An SMTP connection failed'))
  expect((await send(['bob@example.com'])).rejected).toEqual([])
})

test('a TLS handshake that fails leaves the server running', async () => {
  const info = vi.fn()
  const { port, send } = await setup({ tls: await readFixtureTls('a'), logger: { info, error() {} } })
  const socket = connect(port, '127.0.0.1')
  const reply = replyReader(socket)
  await reply()
  socket.write('EHLO client.example\r\n')
  await reply()
  socket.write('STARTTLS\r\n')
  await reply()

  // A TLS record that holds no valid ClientHello.
  socket.write(Buffer.from('160300000401000000', 'hex'))

  const code = expect.stringMatching(/^ERR_SSL_/)
  await vi.waitFor(() => expect(info).toHaveBeenCalledWith({ code }, 'An SMTP connection failed'))
  expect((await send(['bob@example.com'])).rejected).toEqual([])
  socket.destroy()
})

async function converse(port: number, commands: string[]): Promise<string[]> {
  const socket = connect(port, '127.0.0.1')
  const reply = replyReader(socket)

  const replies = [await reply()]
  for (const command of commands) {
    socket.write(`${command}\r\n`)
    replies.push(await reply())
  }
  socket.end()
  return replies
}

function fail(): never {
  throw new Error('No wrap was published to this recipient')
}

test('a server that stops lets a client that says nothing go after 10 seconds', async () => {
  const { server, port } = await setup()
  const socket = connect(port, '127.0.0.1')
  const read = replyReader(socket)
  expect(await read()).toContain('220 ')

  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    const closed = new Promise<void>((resolve) => server.close(resolve))
    await vi.advanceTimersByTimeAsync(10_000)
    await closed
  } finally {
    vi.useRealTimers()
  }

  expect(await read()).toContain('421 ')
})
