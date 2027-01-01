import { npubEncode } from 'nostr-tools/nip19'
import { createRumor, createSeal, createWrap, wrapEvent } from 'nostr-tools/nip59'
import { hexToBytes } from 'nostr-tools/utils'
import { expect, test } from 'vitest'
import { checkAuthor, checkSender, MAX_OUTBOUND_RECIPIENTS, openOutboundWrap, Refusal } from '../src/outbound.js'
import type { Domain, SharedWith } from '../src/types.js'
import { MemoryDomainRepository, newDomain, outboundWrap, SENDING, signer } from './helpers.js'

const ADMIN = signer().pubkey

async function setup() {
  const repo = new MemoryDomainRepository()
  const alice = signer()
  const domain = { ...(await repo.createDomain(newDomain('example.com'))), checks: SENDING }
  await repo.putAddress({ domain: 'example.com', localPart: 'alice', pubkeys: [alice.pubkey], createdBy: ADMIN })
  return { repo, alice, domain }
}

const keyOf = (domain: Domain) => hexToBytes(domain.bridgePrivateKey)

const email = (senderPubkey: string, mailFrom: string) => ({
  senderPubkey,
  mailFrom,
  recipients: [],
  body: { mime: '' },
})

test('a client wrap gives the sender, the envelope and the MIME', async () => {
  const { domain, alice } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, {
    rcptTo: ['bob@Remote.Example', 'BOB@remote.example', 'carol+news@other.example'],
  })

  const email = openOutboundWrap(wrap, keyOf(domain))

  expect(email.senderPubkey).toBe(alice.pubkey)
  expect(email.mailFrom).toBe('alice@example.com')
  expect(email.recipients).toEqual(['BOB@remote.example', 'carol+news@other.example'])
  expect(email.body).toEqual({ mime: expect.stringContaining('Hello Bob') })
})

test('a large email points to its blob', async () => {
  const { domain, alice } = await setup()
  const sha256 = 'a'.repeat(64)
  const wrap = outboundWrap(alice, domain.bridgePubkey, {
    content: '',
    tags: [
      ['x', sha256],
      ['encryption-algorithm', 'aes-gcm'],
      ['decryption-key', 'a2V5'],
      ['decryption-nonce', 'bm9uY2U='],
    ],
  })

  expect(openOutboundWrap(wrap, keyOf(domain)).body).toEqual({
    blob: { sha256, key: 'a2V5', nonce: 'bm9uY2U=' },
  })
})

test('a public email may point to a blob in the clear', async () => {
  const { domain, alice } = await setup()
  const sha256 = 'a'.repeat(64)
  const wrap = outboundWrap(alice, domain.bridgePubkey, { content: '', tags: [['x', sha256]] })

  expect(openOutboundWrap(wrap, keyOf(domain)).body).toEqual({ blob: { sha256 } })
})

test.each([
  ['an empty email', { content: '' }],
  [
    'a blob without its key',
    {
      content: '',
      tags: [
        ['x', 'a'.repeat(64)],
        ['encryption-algorithm', 'aes-gcm'],
      ],
    },
  ],
  [
    'a blob encrypted otherwise',
    {
      content: '',
      tags: [
        ['x', 'a'.repeat(64)],
        ['encryption-algorithm', 'chacha20'],
      ],
    },
  ],
  ['a blob by an invalid hash', { content: '', tags: [['x', 'abc']] }],
  ['no rcpt-to', { rcptTo: [] }],
  ['a recipient without a domain', { rcptTo: ['bob@'] }],
  ['a recipient that breaks the envelope', { rcptTo: ['bob>@remote.example'] }],
  ['a quoted local part', { rcptTo: ['"bob smith"@remote.example'] }],
  [
    'too many recipients',
    { rcptTo: Array.from({ length: MAX_OUTBOUND_RECIPIENTS + 1 }, (_, index) => `r${index}@remote.example`) },
  ],
])('a wrap with %s is refused', async (_, options) => {
  const { domain, alice } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, options)

  expect(() => openOutboundWrap(wrap, keyOf(domain))).toThrow(Refusal)
})

test('a wrap without mail-from, of another kind or for another key is refused', async () => {
  const { domain, alice } = await setup()
  const rcptTo = ['rcpt-to', 'bob@remote.example']
  const wraps = [
    wrapEvent({ kind: 1301, tags: [rcptTo], content: 'Hi' }, alice.sk, domain.bridgePubkey),
    wrapEvent(
      { kind: 14, tags: [['mail-from', 'a@example.com'], rcptTo], content: 'Hi' },
      alice.sk,
      domain.bridgePubkey,
    ),
    outboundWrap(alice, signer().pubkey),
  ]

  for (const wrap of wraps) expect(() => openOutboundWrap(wrap, keyOf(domain))).toThrow(Refusal)
})

test('a rumor claiming another author than its seal is refused', async () => {
  const { domain, alice } = await setup()
  const victim = signer()
  const rumor = {
    ...createRumor({ kind: 1301, tags: [['mail-from', 'v@example.com']], content: 'Hi' }, alice.sk),
    pubkey: victim.pubkey,
  }
  const wrap = createWrap(createSeal(rumor, alice.sk, domain.bridgePubkey), domain.bridgePubkey)

  expect(() => openOutboundWrap(wrap, keyOf(domain))).toThrow(Refusal)
})

test('a sender writes from the addresses that deliver to its key, even disabled', async () => {
  const { repo, domain, alice } = await setup()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'shop',
    pubkeys: [alice.pubkey],
    createdBy: ADMIN,
    private: true,
    enabled: false,
  })
  const check = (mailFrom: string) => checkSender(repo, domain, email(alice.pubkey, mailFrom), [ADMIN])

  await expect(check('Alice@Example.com')).resolves.toBeUndefined()
  await expect(check('shop@example.com')).resolves.toBeUndefined()
  for (const address of ['alice+news@example.com', 'nobody@example.com', 'alice@other.example']) {
    await expect(check(address)).rejects.toThrow(`${address} is not an address of the sender`)
  }
})

test('a key sends from its npub address, in hex and base36 too, once it is a member, or an admin', async () => {
  const { repo, domain } = await setup()
  const bob = signer().pubkey
  const shared = { ...domain, shared: 'everyone' as const }

  for (const name of [npubEncode(bob), bob, BigInt(`0x${bob}`).toString(36)]) {
    const address = `${name}@example.com`
    const mime = Buffer.from(`From: ${address}\r\n\r\nHello\r\n`)
    const refusal = `${address} only receives mail until a member of this server invites its key`

    await expect(checkSender(repo, shared, email(bob, address), [ADMIN])).rejects.toThrow(refusal)
    await expect(checkAuthor(repo, shared, bob, mime, [ADMIN])).rejects.toThrow(refusal)
    await expect(checkSender(repo, shared, email(bob, address), [ADMIN, bob])).resolves.toBeUndefined()

    await repo.addMember(bob, ADMIN, null)
    await expect(checkSender(repo, shared, email(bob, address), [ADMIN])).resolves.toBeUndefined()
    await expect(checkAuthor(repo, shared, bob, mime, [ADMIN])).resolves.toBeUndefined()
    repo.members.delete(bob)
  }
})

test('a member sends from no npub address but its own, and only where that one receives', async () => {
  const { repo, domain, alice } = await setup()
  const bob = signer().pubkey
  await repo.addMember(alice.pubkey, ADMIN, null)
  await repo.addMember(bob, ADMIN, null)
  const check = (pubkey: string, named: string, shared: SharedWith | null) =>
    checkSender(repo, { ...domain, shared }, email(pubkey, `${npubEncode(named)}@example.com`), [ADMIN])

  await expect(check(bob, alice.pubkey, 'everyone')).rejects.toThrow('is not an address of the sender')
  await expect(check(bob, bob, null)).rejects.toThrow('does not exist: example.com is not open to everyone')
  // Alice has a public address there.
  await expect(check(alice.pubkey, alice.pubkey, null)).resolves.toBeUndefined()
})

test('on a domain shared with the allowlist, a key of the list sends from its npub address, and no other member', async () => {
  const { repo, domain } = await setup()
  const [listed, member] = [signer().pubkey, signer().pubkey]
  repo.listedKeys.add(listed)
  await repo.addMember(member, ADMIN, null)
  const check = (pubkey: string) =>
    checkSender(repo, { ...domain, shared: 'allowlist' }, email(pubkey, `${npubEncode(pubkey)}@example.com`), [ADMIN])

  await expect(check(listed)).resolves.toBeUndefined()
  await expect(check(member)).rejects.toThrow('does not exist: example.com is not open to everyone')
})

test('a key sends from an address it created once it is a member, or an admin', async () => {
  const { repo, domain } = await setup()
  const bob = signer().pubkey
  await repo.putCreatedAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob], createdBy: bob })
  const check = (admins: string[]) => checkSender(repo, domain, email(bob, 'bob@example.com'), admins)
  const refusal = 'bob@example.com only receives mail until a member of this server invites its key'

  await expect(check([ADMIN])).rejects.toThrow(refusal)
  await expect(
    checkAuthor(repo, domain, bob, Buffer.from('From: bob@example.com\r\n\r\nHello\r\n'), [ADMIN]),
  ).rejects.toThrow(refusal)
  await expect(check([ADMIN, bob])).resolves.toBeUndefined()

  await repo.addMember(bob, ADMIN, null)
  await expect(check([ADMIN])).resolves.toBeUndefined()
})

test('a key of the allowlist sends like a member, unless the admins refused or blocked it', async () => {
  const { repo, domain } = await setup()
  const bob = signer().pubkey
  const shared = { ...domain, shared: 'everyone' as const }
  repo.listedKeys.add(bob)
  await repo.putCreatedAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob], createdBy: bob })
  const check = (address: string) => checkSender(repo, shared, email(bob, address), [ADMIN])
  const refusal = 'bob@example.com only receives mail until a member of this server invites its key'

  await expect(check('bob@example.com')).resolves.toBeUndefined()
  await expect(check(`${npubEncode(bob)}@example.com`)).resolves.toBeUndefined()

  await repo.addAttempt(bob, 'bob@example.com')
  await expect(check('bob@example.com')).resolves.toBeUndefined()
  await repo.refuseRequest(bob)
  await expect(check('bob@example.com')).rejects.toThrow(refusal)
  await repo.addRequest(bob, 'I am Bob')
  await expect(check('bob@example.com')).rejects.toThrow(refusal)

  await repo.addMember(bob, ADMIN, null)
  await expect(check('bob@example.com')).resolves.toBeUndefined()
  await repo.blockKey(bob)
  await expect(check('bob@example.com')).rejects.toThrow('This key is blocked on this server')
})

test('where only the admins send, the others send from the addresses they were given and those of their catch-all alone', async () => {
  const { repo, domain, alice } = await setup()
  const [bob, listed] = [signer().pubkey, signer().pubkey]
  const closed = { ...domain, shared: 'everyone' as const, sending: 'admins' as const }
  await repo.addMember(alice.pubkey, ADMIN, null)
  await repo.addMember(bob, ADMIN, null)
  repo.listedKeys.add(listed)
  await repo.putCreatedAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob], createdBy: bob })
  const check = (pubkey: string, mailFrom: string, on: Domain = closed) =>
    checkSender(repo, on, email(pubkey, mailFrom), [ADMIN])

  for (const [pubkey, address] of [
    [bob, 'bob@example.com'],
    [bob, `${npubEncode(bob)}@example.com`],
    [listed, `${npubEncode(listed)}@example.com`],
    [signer().pubkey, 'bob@example.com'],
  ]) {
    await expect(check(pubkey, address)).rejects.toThrow(Refusal)
  }
  const refusal = 'bob@example.com only receives mail: only the admins send from example.com'
  await expect(check(bob, 'bob@example.com')).rejects.toThrow(refusal)
  await expect(
    checkAuthor(repo, closed, bob, Buffer.from('From: bob@example.com\r\n\r\nHello\r\n'), [ADMIN]),
  ).rejects.toThrow(refusal)

  await expect(check(alice.pubkey, 'alice@example.com')).resolves.toBeUndefined()
  await expect(check(ADMIN, 'hello@example.com')).resolves.toBeUndefined()
  await expect(check(ADMIN, `${npubEncode(ADMIN)}@example.com`)).resolves.toBeUndefined()
  await expect(check(bob, 'bob@example.com', { ...closed, shared: null, catchAllPubkey: bob })).resolves.toBeUndefined()
})

test('a blocked key sends nothing, whatever the address', async () => {
  const { repo, domain, alice } = await setup()
  await repo.blockKey(alice.pubkey)

  await expect(checkSender(repo, domain, email(alice.pubkey, 'alice@example.com'), [ADMIN])).rejects.toThrow(
    'This key is blocked on this server',
  )
})

test('each pubkey of an address with several writes from it', async () => {
  const { repo, domain, alice } = await setup()
  const bob = signer()
  const admin = signer()
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'team',
    pubkeys: [alice.pubkey, bob.pubkey],
    createdBy: admin.pubkey,
  })
  const check = (pubkey: string) => checkSender(repo, domain, email(pubkey, 'team@example.com'), [admin.pubkey])

  await expect(check(alice.pubkey)).resolves.toBeUndefined()
  await expect(check(bob.pubkey)).resolves.toBeUndefined()
  await expect(check(admin.pubkey)).rejects.toThrow(Refusal)
})

test('an admin sends from any free name of the domain, which becomes its private address', async () => {
  const { repo, domain, alice } = await setup()
  const shared = { ...domain, shared: 'everyone' as const }
  const check = (mailFrom: string) => checkSender(repo, shared, email(ADMIN, mailFrom), [ADMIN])

  await expect(check('Hello@Example.com')).resolves.toBeUndefined()
  await expect(check('hello+press@example.com')).resolves.toBeUndefined()
  for (const localPart of ['hello', 'hello+press']) {
    expect(await repo.findAddress('example.com', localPart)).toMatchObject({
      pubkeys: [ADMIN],
      createdBy: ADMIN,
      private: true,
      enabled: true,
    })
  }

  await repo.putAddress({ domain: 'example.com', localPart: 'old', pubkeys: [ADMIN], createdBy: ADMIN })
  await repo.deleteAddress('example.com', 'old')
  const others = ['alice', 'old', '_smtp', npubEncode(alice.pubkey), alice.pubkey]
  for (const address of [...others.map((localPart) => `${localPart}@example.com`), 'hello@other.example']) {
    await expect(check(address)).rejects.toThrow(`${address} is not an address of the sender`)
  }
  expect((await repo.findAddress('example.com', 'alice'))?.pubkeys).toEqual([alice.pubkey])
  expect(await repo.findAddress('example.com', '_smtp')).toBeNull()
})

test('an email that may not go creates no address', async () => {
  const { repo, domain, alice } = await setup()
  const mail = email(ADMIN, 'hello@example.com')

  await expect(checkSender(repo, { ...domain, checks: null }, mail, [ADMIN])).rejects.toThrow('does not send mail')
  await expect(checkSender(repo, domain, { ...mail, senderPubkey: alice.pubkey }, [ADMIN])).rejects.toThrow(Refusal)
  await repo.blockKey(ADMIN)
  await expect(checkSender(repo, domain, mail, [ADMIN])).rejects.toThrow('This key is blocked on this server')
  expect(await repo.findAddress('example.com', 'hello')).toBeNull()
})

test('the key of the catch-all sends from the addresses created for it, even with a plus, while it is on', async () => {
  const { repo, domain, alice } = await setup()
  await repo.claimAddress('example.com', 'alice+news', alice.pubkey)
  const check = (catchAllPubkey: string | null) =>
    checkSender(repo, { ...domain, catchAllPubkey }, email(alice.pubkey, 'Alice+News@example.com'), [ADMIN])

  await expect(check(alice.pubkey)).resolves.toBeUndefined()
  await expect(check(null)).rejects.toThrow('Alice+News@example.com only receives mail')
})

test('a domain sends nothing until its SPF and DKIM records are found', async () => {
  const { repo, domain, alice } = await setup()
  const missing = { status: 'missing' as const, found: [] }

  for (const checks of [null, { ...SENDING, dkim: missing }, { ...SENDING, spf: missing }]) {
    await expect(
      checkSender(repo, { ...domain, checks }, email(alice.pubkey, 'alice@example.com'), [ADMIN]),
    ).rejects.toThrow('does not send mail until its SPF and DKIM records are found')
  }
})

test('the From field has to be one address of the sender', async () => {
  const { repo, domain, alice } = await setup()
  const check = (header: string) =>
    checkAuthor(
      repo,
      domain,
      alice.pubkey,
      Buffer.from(`${header}\r\nSubject: Hi\r\n\r\nFrom: nobody@example.com\r\n`),
      [ADMIN],
    )

  await expect(check('From: "Alice A." <alice@example.com>')).resolves.toBeUndefined()
  await expect(check('from:\r\n Alice\r\n <alice@example.com>')).resolves.toBeUndefined()
  await expect(check('From: Alice <boss@example.com>')).rejects.toThrow(
    'boss@example.com is not an address of the sender',
  )
  // GHSA-8c8m-p3m8-cjg8: a nested comment is no address.
  await expect(check('From: (a (b) alice@example.com) boss@example.com')).rejects.toThrow(
    'boss@example.com is not an address of the sender',
  )
  await expect(check('From: alice@example.com, boss@example.com')).rejects.toThrow(Refusal)
  await expect(check('From: alice@example.com\r\nFrom: alice@example.com')).rejects.toThrow(Refusal)
  await expect(check('Sender: x@example.com')).rejects.toThrow(Refusal)
})
